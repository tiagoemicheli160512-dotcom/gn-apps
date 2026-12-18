-- Número de nota: vírgula/ponto/espaço entre números de 4+ dígitos separa notas (18/12/2026).
-- Antes "058263,058264,058265" virava um número só (58263058264058265), que nunca casava com as
-- Entradas — e, a partir de 21/12, travaria a loja. Separador de milhar ("000.004.554", "4,555")
-- tem grupos de 3 dígitos, então continua sendo um número só. Mesma regra do _nfNumTokens
-- (gn-lojas.html) e do gn-nf-acesso.js. Traço, barra e letra continuam separando como antes.
create or replace function public.gn_nf_tokens(p text)
 returns setof text
 language sql
 immutable
as $function$
  select ltrim(u.n, '0')
    from regexp_split_to_table(coalesce(p, ''), '[^0-9.,[:space:]]+') with ordinality s(seg, i)
    cross join lateral (select array_remove(regexp_split_to_array(s.seg, '[.,[:space:]]+'), '') as partes) a
    cross join lateral unnest(
      case when cardinality(a.partes) > 1 and (select bool_and(length(x) >= 4) from unnest(a.partes) x)
           then a.partes else array[array_to_string(a.partes, '')] end) with ordinality u(n, j)
   where length(ltrim(u.n, '0')) >= 3
   order by s.i, u.j
$function$;

CREATE OR REPLACE FUNCTION public.gn_nf_notas_faltando(p_lojas jsonb, p_desde date DEFAULT '2026-11-23'::date, p_incluir_valor boolean DEFAULT false)
 RETURNS TABLE(loja text, loja_slug text, fornecedor text, numero text, nota_digitada text, nota_valor numeric, recebido numeric, itens integer, recebido_em date, situacao text, lancado numeric)
 LANGUAGE sql
 STABLE
AS $function$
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
  rec as (
    select m.loja, p.loja_slug,
           coalesce(nullif(trim(p.fornecedor_entregue), ''), p.fornecedor) as fornecedor,
           trim(r.nota_numero) as nota_digitada,
           max(r.nota_valor) as nota_valor,
           round(sum(coalesce(r.valor_recebido, p.valor_previsto, 0))::numeric, 2) as recebido,
           count(*)::int as itens,
           min((r.validado_em at time zone 'America/Sao_Paulo')::date) as recebido_em
      from gn_recebimentos r
      join gn_provisoes p on p.id = r.provisao_id
      join mapa m on m.slug = p.loja_slug
     where r.validado_em >= (p_desde::timestamp at time zone 'America/Sao_Paulo')
       and coalesce(r.qtd_recebida, 0) > 0
       and coalesce(trim(r.nota_numero), '') <> ''
     group by 1, 2, 3, 4
  ),
  por_numero as (
    select rec.*, t as num,
           (select count(*) from gn_nf_tokens(rec.nota_digitada))::int as partes
      from rec
      cross join lateral gn_nf_tokens(rec.nota_digitada) t
     where not exists (select 1 from gn_nf_liberacoes_nota lb where lb.loja_slug = rec.loja_slug and lb.numero = t)
  )
  , com_soma as (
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

CREATE OR REPLACE FUNCTION public.gn_efeito_notas(p_lojas jsonb, p_de date, p_ate date)
 RETURNS TABLE(chave text, semana date, n1 integer, n2 integer, n3 integer)
 LANGUAGE sql
 STABLE
AS $function$
  with mapa as (
    select key as loja, value as slug from jsonb_each_text(coalesce(p_lojas, '{}'::jsonb))
  ), lanc as (
    select m.slug, t as num,
           min(case when e->>'id' ~ '^\d{13}' then to_timestamp(substr(e->>'id', 1, 13)::bigint / 1000.0) end) as em
      from mapa m
      join gn_lojas l on l.loja = m.loja
      cross join lateral jsonb_each(coalesce(l.all_data->'entradasAll', '{}'::jsonb)) b(k, v)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(b.v) = 'array' then b.v else '[]'::jsonb end) e
      cross join lateral gn_nf_tokens(e->>'nf') t
     group by 1, 2
  ), rec as (
    select p.loja_slug as slug, t as num, min(r.validado_em) as rec_em
      from gn_recebimentos r
      join gn_provisoes p on p.id = r.provisao_id
      join mapa m on m.slug = p.loja_slug
      cross join lateral gn_nf_tokens(trim(r.nota_numero)) t
     where r.validado_em >= (date_trunc('week', p_de)::date::timestamp at time zone 'America/Sao_Paulo')
       and r.validado_em < ((date_trunc('week', p_ate)::date + 7)::timestamp at time zone 'America/Sao_Paulo')
       and coalesce(r.qtd_recebida, 0) > 0
       and coalesce(trim(r.nota_numero), '') <> ''
       and not exists (select 1 from gn_nf_liberacoes_nota lb where lb.loja_slug = p.loja_slug and lb.numero = t)
     group by 1, 2
  )
  select rec.slug, date_trunc('week', rec.rec_em at time zone 'America/Sao_Paulo')::date,
         count(*)::int,
         count(la.num)::int,
         count(*) filter (where la.em is not null and la.em <= rec.rec_em + interval '7 days')::int
    from rec left join lanc la on la.slug = rec.slug and la.num = rec.num
   group by 1, 2;
$function$;

CREATE OR REPLACE FUNCTION public.gn_nf_semana_notas_situacao(p_loja text, p_slug text, p_semana date)
 RETURNS TABLE(fornecedor text, numero text, nota_digitada text, valor numeric, recebido_em date, situacao text, data_nf date)
 LANGUAGE sql
 STABLE
AS $function$
  with rec as (select * from gn_nf_semana_notas(p_slug, p_semana)),
  ent as (
    select t as num, left(coalesce(e->>'dataNF', ''), 10) as dnf
      from gn_lojas l
      cross join lateral jsonb_each(coalesce(l.all_data->'entradasAll', '{}'::jsonb)) b(k, v)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(b.v) = 'array' then b.v else '[]'::jsonb end) e
      cross join lateral gn_nf_tokens(e->>'nf') t
     where upper(l.loja) = upper(p_loja)
  ),
  tok as (
    select r.fornecedor, t as num, r.nota_digitada, r.valor, r.recebido_em,
           count(*) over (partition by r.fornecedor, r.nota_digitada, r.recebido_em) as qtd
      from rec r
      cross join lateral gn_nf_tokens(r.nota_digitada) t
     where r.nota_digitada is not null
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
      or not exists (select 1 from gn_nf_tokens(r.nota_digitada))
   order by 6, 5, 1;
$function$;
