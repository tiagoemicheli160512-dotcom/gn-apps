-- Número de nota inventado e repetido também conta o prazo (pedido do dono, 28/12/2026).
-- A trava nota a nota conta 7 dias desde o recebimento. O agrupamento por fornecedor × número usava a
-- PRIMEIRA vez que o número apareceu: quem digita "1212" toda semana ficava com data de novembro, que
-- é só aviso, e nunca travava (Nova América: 62 itens, R$ 11.206,92 sem nota). E liberar um "1234" uma
-- vez deixava esse número livre para sempre.
-- Para o que for recebido A PARTIR DE 04/01/2027 (antes disso, tudo igual):
--   · conta desde a primeira entrega de 04/01 em diante, separada das antigas;
--   · a liberação do mestre vale para o que chegou até o dia em que ele liberou.
-- Mesma assinatura e mesmas colunas: nenhum app muda. Desfazer: recriar com 20261218013000.
create or replace function public.gn_nf_notas_faltando(p_lojas jsonb, p_desde date default '2026-11-23'::date, p_incluir_valor boolean default false)
 returns table(loja text, loja_slug text, fornecedor text, numero text, nota_digitada text, nota_valor numeric, recebido numeric, itens integer, recebido_em date, situacao text, lancado numeric)
 language sql stable
as $function$
  with mapa as (
    select key as loja, value as slug from jsonb_each_text(coalesce(p_lojas, '{}'::jsonb))
  ),
  lancadas as (
    select m.slug, t as num,
           sum(coalesce((e->>'qtd')::numeric, 0) * coalesce((e->>'custoUnit')::numeric, 0)) as valor
      from mapa m
      join gn_lojas l on l.loja = m.loja
      cross join lateral jsonb_each(coalesce(l.all_data->'entradasAll', '{}'::jsonb)) b(k, v)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(b.v) = 'array' then b.v else '[]'::jsonb end) e
      cross join lateral gn_nf_tokens(e->>'nf') t
     group by 1, 2
  ),
  linhas as (
    select m.loja, p.loja_slug,
           coalesce(nullif(trim(p.fornecedor_entregue), ''), p.fornecedor) as fornecedor,
           trim(r.nota_numero) as nota_digitada, r.nota_valor,
           coalesce(r.valor_recebido, p.valor_previsto, 0) as valor,
           (r.validado_em at time zone 'America/Sao_Paulo')::date as dia
      from gn_recebimentos r
      join gn_provisoes p on p.id = r.provisao_id
      join mapa m on m.slug = p.loja_slug
     where r.validado_em >= (p_desde::timestamp at time zone 'America/Sao_Paulo')
       and coalesce(r.qtd_recebida, 0) > 0
       and coalesce(trim(r.nota_numero), '') <> ''
  ),
  por_numero as (
    select x.loja, x.loja_slug, x.fornecedor, x.nota_digitada, t as num,
           (select count(*) from gn_nf_tokens(x.nota_digitada))::int as partes,
           max(x.nota_valor) as nota_valor, round(sum(x.valor)::numeric, 2) as recebido,
           count(*)::int as itens, min(x.dia) as recebido_em
      from linhas x
      cross join lateral gn_nf_tokens(x.nota_digitada) t
     where not exists (select 1 from gn_nf_liberacoes_nota lb
                        where lb.loja_slug = x.loja_slug and lb.numero = t
                          and (x.dia < date '2027-01-04' or x.dia <= (lb.criado_em at time zone 'America/Sao_Paulo')::date))
     group by x.loja, x.loja_slug, x.fornecedor, x.nota_digitada, t, x.dia >= date '2027-01-04'
  ),
  com_soma as (
    select x.*, sum(coalesce(x.nota_valor, 0)) over (partition by x.loja_slug, x.num) as nv_soma,
                max(coalesce(x.nota_valor, 0)) over (partition by x.loja_slug, x.num) as nv_max
      from por_numero x
  )
  select x.loja, x.loja_slug, x.fornecedor, x.num, x.nota_digitada, x.nota_valor, x.recebido, x.itens, x.recebido_em,
         case when la.num is null then 'falta' else 'valor' end, round(la.valor, 2)
    from com_soma x
    left join lancadas la on la.slug = x.loja_slug and la.num = x.num
   where la.num is null
      or (p_incluir_valor and x.partes = 1 and coalesce(x.nota_valor, 0) > 0
          and not (la.valor between x.nv_soma * 0.7 and x.nv_soma * 1.3)
          and not (la.valor between x.nv_max * 0.7 and x.nv_max * 1.3)
          and abs(la.valor - x.nv_soma) > 50 and abs(la.valor - x.nv_max) > 50)
   order by x.loja, x.recebido_em, x.fornecedor;
$function$;
