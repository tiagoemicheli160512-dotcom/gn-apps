-- Leitura leve do app Manutenção (25/12/2026). Só lê: último Check-list com itens de cada loja, desde quando cada
-- item está aberto e o que foi resolvido nos últimos p_dias. Já aplicada no banco.
create or replace function public.gn_manut_chamados(p_loja text default null, p_dias int default 120)
returns jsonb language sql stable set search_path to 'public' as $fn$
with dias as (
  select loja, data_operacao d, manutencao, row_number() over (partition by loja order by data_operacao) rn,
         row_number() over (partition by loja order by data_operacao desc) rd
    from checklist_diario
   where (p_loja is null or loja = p_loja) and jsonb_typeof(manutencao) = 'array'
     and exists (select 1 from jsonb_array_elements(manutencao) e where e <> 'null'::jsonb)
), it as (
  select x.loja, x.d, x.rn, x.rd, m, coalesce(m->>'setor','') s, coalesce(m->>'tipo','') t,
         lower(btrim(coalesce(m->>'descricao',''), E' \t\n\r')) q, (m->>'status') is not distinct from 'Resolvido' res
    from dias x, jsonb_array_elements(x.manutencao) m where m <> 'null'::jsonb
), oc as (
  select loja, s, t, q, d, rn, rd, count(*) filter (where not res) ab, count(*) filter (where res) re,
         (array_agg(m) filter (where res))[1] m
    from it group by 1,2,3,4,5,6,7
), g as (
  select *, rn - row_number() over (partition by loja, s, t, q order by rn) grp from oc where re > 0
), corrida as (
  select loja, s, t, q, grp, min(d) res, max(d) fim, min(rd) rd, max(re) n, (array_agg(m order by d))[1] m
    from g group by 1,2,3,4,5
), quebra as (
  select loja, s, t, q, d from oc where re > 0 and ab = 0
), ult as (
  select * from dias where rd = 1 and d >= (now() at time zone 'America/Sao_Paulo')::date - 31
), atuais as (
  select distinct i.loja, i.s, i.t, i.q from it i join ult u on u.loja = i.loja where i.rd = 1
)
select jsonb_build_object(
 'rows', coalesce((select jsonb_agg(jsonb_build_object('loja', loja, 'data_operacao', d, 'manutencao', manutencao)) from ult), '[]'),
 'inicios', coalesce((select jsonb_agg(jsonb_build_object('loja', a.loja, 'setor', a.s, 'tipo', a.t, 'desc', a.q,
     'ini', (select min(o.d) from oc o where (o.loja,o.s,o.t,o.q) = (a.loja,a.s,a.t,a.q) and o.ab > 0
               and o.d > coalesce((select max(k.d) from quebra k where (k.loja,k.s,k.t,k.q) = (a.loja,a.s,a.t,a.q)
                    and k.d < (select max(z.d) from oc z where (z.loja,z.s,z.t,z.q) = (a.loja,a.s,a.t,a.q) and z.ab > 0)), date '2000-01-01')),
     'res', (select c.res from corrida c where (c.loja,c.s,c.t,c.q) = (a.loja,a.s,a.t,a.q) and c.rd = 1))) from atuais a), '[]'),
 'resolvidos', coalesce((select jsonb_agg(jsonb_build_object('loja', c.loja, 'setor', c.m->>'setor', 'tipo', c.m->>'tipo',
     'descricao', c.m->>'descricao', 'prioridade', c.m->>'prioridade', 'qtd', c.m->>'qtd', 'situacao', c.m->>'situacao', 'motivo', c.m->>'motivo',
     'n', c.n, 'res', c.res,
     'ini', coalesce((select min(o.d) from oc o where (o.loja,o.s,o.t,o.q) = (c.loja,c.s,c.t,c.q) and o.ab > 0 and o.d <= c.res
               and o.d > coalesce((select max(k.d) from quebra k where (k.loja,k.s,k.t,k.q) = (c.loja,c.s,c.t,c.q) and k.d < c.res), date '2000-01-01')), c.res)))
     from corrida c where c.res >= (now() at time zone 'America/Sao_Paulo')::date - p_dias
      and not (c.rd = 1 and exists (select 1 from ult u where u.loja = c.loja))), '[]'))
$fn$;
grant execute on function public.gn_manut_chamados(text, int) to anon, authenticated;
