-- gn_nf_semana_notas_situacao: o nota a nota da trava por semana, com o casamento feito no banco
-- (14/12/2026). A trava dos OUTROS apps (gn-nf-acesso.js) só mostrava "recebido × lançado" — a
-- gerente da Norte Shopping disse "já lancei tudo" com 18 notas da semana 07/12 sem lançar
-- (Ambev, Coca, JBS…). Esses apps não têm as Entradas carregadas, então o casamento sai daqui.
-- Mesma separação de _nfSemanaDetalhe (gn-lojas.html): por número digitado na Entrega (só
-- dígitos, sem zero à esquerda, traço/barra separam notas, 3+ dígitos):
--   'certa'      = existe nas Entradas da loja com dataNF dentro da semana;
--   'outra'      = existe só com data de outra semana (data_nf = a menor dessas datas);
--   'falta'      = não existe nas Entradas;
--   'sem_numero' = chegou sem número de nota (numero nulo).
-- Campo com duas notas ("123-456"): o valor da linha é dividido entre elas, pra soma bater com o
-- recebido. Nota liberada pelo mestre (gn_nf_liberacoes_nota) sai da lista. Só leitura.
create or replace function public.gn_nf_semana_notas_situacao(p_loja text, p_slug text, p_semana date)
returns table(fornecedor text, numero text, nota_digitada text, valor numeric, recebido_em date, situacao text, data_nf date)
language sql stable
as $$
  with rec as (select * from gn_nf_semana_notas(p_slug, p_semana)),
  ent as (
    select ltrim(t, '0') as num, left(coalesce(e->>'dataNF', ''), 10) as dnf
      from gn_lojas l
      cross join lateral jsonb_each(coalesce(l.all_data->'entradasAll', '{}'::jsonb)) b(k, v)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(b.v) = 'array' then b.v else '[]'::jsonb end) e
      cross join lateral regexp_split_to_table(regexp_replace(coalesce(e->>'nf', ''), '[.,[:space:]]', '', 'g'), '\D+') t
     where upper(l.loja) = upper(p_loja) and length(ltrim(t, '0')) >= 3
  ),
  tok as (
    select r.fornecedor, ltrim(t, '0') as num, r.nota_digitada, r.valor, r.recebido_em,
           count(*) over (partition by r.fornecedor, r.nota_digitada, r.recebido_em) as qtd
      from rec r
      cross join lateral regexp_split_to_table(regexp_replace(r.nota_digitada, '[.,[:space:]]', '', 'g'), '\D+') t
     where r.nota_digitada is not null and length(ltrim(t, '0')) >= 3
  )
  select x.fornecedor, x.num, x.nota_digitada, round(x.valor / x.qtd, 2), x.recebido_em,
         case when exists (select 1 from ent where ent.num = x.num and ent.dnf between p_semana::text and (p_semana + 6)::text) then 'certa'
              when exists (select 1 from ent where ent.num = x.num) then 'outra'
              else 'falta' end,
         (select min(nullif(ent.dnf, ''))::date from ent where ent.num = x.num and ent.dnf ~ '^\d{4}-\d{2}-\d{2}$'
             and not (ent.dnf between p_semana::text and (p_semana + 6)::text))
    from tok x
   where not exists (select 1 from gn_nf_liberacoes_nota lb where lb.loja_slug = p_slug and lb.numero = x.num)
  union all
  select r.fornecedor, null, r.nota_digitada, r.valor, r.recebido_em, 'sem_numero', null
    from rec r
   where r.nota_digitada is null
      or not exists (select 1 from regexp_split_to_table(regexp_replace(r.nota_digitada, '[.,[:space:]]', '', 'g'), '\D+') t
                      where length(ltrim(t, '0')) >= 3)
   order by 6, 5, 1;
$$;
grant execute on function public.gn_nf_semana_notas_situacao(text, text, date) to anon, authenticated;
