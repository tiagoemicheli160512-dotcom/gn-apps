-- 25/12/2026 — varredura de desempenho e de números.
--
-- 1. gn_nf_semana MAIS LEVE, MESMO RESULTADO. Era metade do tempo do banco (5.582 chamadas, 1.185 s de
--    2.334 s em dia e meio): abria o all_data inteiro de cada loja três vezes (o filtro e as duas
--    semanas) e também o das linhas de validade, documentos, sugestões etc., que nunca têm nota.
--    Agora separa as notas uma vez só. A parte 'rec' é a mesma, letra por letra.
--    Desfazer: recriar com o corpo anterior (join direto em gn_lojas com all_data ? 'entradasAll').
create or replace function public.gn_nf_semana(p_semana date)
 returns table(tipo text, chave text, n integer, valor numeric)
 language sql
 stable
as $function$
  with notas as materialized (
    select g.loja, g.all_data->'entradasAll' as ea
      from gn_lojas g
     where g.loja !~ '^(VALIDADES|VENDAS|DOCS|RELMES|SUGESTAO)_'
  )
  select 'rec'::text, p.loja_slug, count(*)::int, round(sum(coalesce(r.valor_recebido, p.valor_previsto, 0))::numeric, 2)
    from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id
   where r.validado_em >= (p_semana::timestamp at time zone 'America/Sao_Paulo')
     and coalesce(r.chegou_em,
                  least((r.validado_em at time zone 'America/Sao_Paulo')::date,
                        coalesce(p.data_entrega, (r.validado_em at time zone 'America/Sao_Paulo')::date)))
         between p_semana and p_semana + 6
     and coalesce(r.qtd_recebida, 0) > 0
     and not exists (select 1 from gn_nf_liberacoes lb where lb.loja_slug = p.loja_slug and lb.semana = p_semana)
   group by p.loja_slug
  union all
  select 'nf'::text, l.loja, count(x.*)::int,
         coalesce(round(sum(coalesce((x.e->>'qtd')::numeric, 0) * coalesce((x.e->>'custoUnit')::numeric, 0)), 2), 0)
    from notas l
    left join lateral (
      select e from jsonb_array_elements(coalesce(l.ea->(l.loja || '|' || p_semana::text), '[]'::jsonb)) e
      union all
      select e from jsonb_array_elements(coalesce(l.ea->(l.loja || '|' || (p_semana + 7)::text), '[]'::jsonb)) e
       where left(coalesce(e->>'dataNF', ''), 10) between p_semana::text and (p_semana + 6)::text
    ) x on true
   where l.ea is not null
   group by l.loja;
$function$;

-- 2. O que é normal vender, pro aviso do 🧾 Vendidos (gn-vendidos.js). Só leitura. Pra uma loja e um
--    dia: quantos dos 28 dias anteriores têm lançamento e, por item, as duas maiores quantidades.
--    Vem pronto do banco porque 28 dias de vendidos passam de 600 KB no celular da loja.
--    Desfazer: drop function public.gn_vendidos_normal(text, date);
create or replace function public.gn_vendidos_normal(p_loja text, p_dia date)
 returns jsonb
 language sql
 stable
 set search_path to 'public'
as $function$
  with d as (
    select data, itens from gn_vendidos_diario
     where loja = p_loja and data < p_dia and data >= p_dia - 28 and jsonb_typeof(itens) = 'object'
  ), q as (
    select e.key as id, (e.value->>'q')::numeric as q,
           row_number() over (partition by e.key order by (e.value->>'q')::numeric desc) as pos
      from d, jsonb_each(d.itens) e
     where jsonb_typeof(e.value->'q') = 'number' and (e.value->>'q')::numeric > 0
  ), m as (
    select id, max(q) filter (where pos = 1) as a, coalesce(max(q) filter (where pos = 2), 0) as b
      from q where pos <= 2 group by id
  )
  select jsonb_build_object('dias', (select count(*) from d),
                            'itens', coalesce((select jsonb_object_agg(id, jsonb_build_array(a, b)) from m), '{}'::jsonb));
$function$;
grant execute on function public.gn_vendidos_normal(text, date) to anon, authenticated;
