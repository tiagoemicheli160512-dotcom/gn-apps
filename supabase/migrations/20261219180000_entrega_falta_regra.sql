-- Falta (❌ não chegou + devolução antiga) por loja, antes × depois da regra nova da devolução
-- (19/12/2026: só item recebido pode voltar). Antes, "não veio" também saía como devolução
-- (provisão DEVOLVIDO, sem recebimento); depois, só como "não chegou". Painel › Atenção compara
-- a taxa de cada loja com ela mesma. Só leitura. Maglia fora.
create or replace function public.gn_entrega_falta_regra(p_corte date default '2026-12-19', p_antes integer default 28)
returns table(loja_slug text, antes_base integer, antes_falta integer, antes_devol integer,
              depois_base integer, depois_falta integer, depois_valor numeric, devol_novas integer, quem text)
language sql stable security definer set search_path to 'public'
as $function$
  with c as (
    select (p_corte::timestamp at time zone 'America/Sao_Paulo') t1,
           ((p_corte - greatest(7, least(coalesce(p_antes, 28), 90)))::timestamp at time zone 'America/Sao_Paulo') t0
  ), r as (
    select p.loja_slug, r.validado_em >= c.t1 dep,
           coalesce(r.qtd_recebida, 0) = 0 and r.observacao ilike 'NÃO CHEGOU%' nc,
           coalesce(p.valor_previsto, 0) valor, r.validado_por
      from gn_provisoes p join gn_recebimentos r on r.provisao_id = p.id, c
     where r.validado_em >= c.t0 and p.loja_slug is not null and p.loja_slug <> 'maglia'
  ), d as (
    select p.loja_slug, p.atualizado_em >= c.t1 dep, coalesce(p.valor_previsto, 0) valor
      from gn_provisoes p, c
     where p.status = 'DEVOLVIDO' and p.atualizado_em >= c.t0 and p.loja_slug is not null and p.loja_slug <> 'maglia'
  ), nv as (
    select pv.loja_slug, count(*)::int n
      from gn_lojas l,
           jsonb_each(coalesce(l.all_data->'devolucoesAll', '{}'::jsonb)) k,
           jsonb_array_elements(case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end) e,
           gn_provisoes pv, c
     where (e.value->>'recebida')::boolean is true and coalesce(e.value->>'status', '') <> 'cancelado'
       and pv.id::text = e.value->>'provisao_id' and (e.value->>'ts')::timestamptz >= c.t1
     group by pv.loja_slug
  ), lojas as (select loja_slug from r union select loja_slug from d)
  select l.loja_slug,
         ((select count(*) from r where r.loja_slug = l.loja_slug and not r.dep) + (select count(*) from d where d.loja_slug = l.loja_slug and not d.dep))::int,
         ((select count(*) from r where r.loja_slug = l.loja_slug and not r.dep and r.nc) + (select count(*) from d where d.loja_slug = l.loja_slug and not d.dep))::int,
         (select count(*) from d where d.loja_slug = l.loja_slug and not d.dep)::int,
         ((select count(*) from r where r.loja_slug = l.loja_slug and r.dep) + (select count(*) from d where d.loja_slug = l.loja_slug and d.dep))::int,
         ((select count(*) from r where r.loja_slug = l.loja_slug and r.dep and r.nc) + (select count(*) from d where d.loja_slug = l.loja_slug and d.dep))::int,
         round(((select coalesce(sum(valor), 0) from r where r.loja_slug = l.loja_slug and r.dep and r.nc) + (select coalesce(sum(valor), 0) from d where d.loja_slug = l.loja_slug and d.dep))::numeric, 2),
         coalesce((select n from nv where nv.loja_slug = l.loja_slug), 0),
         (select string_agg(distinct r.validado_por, ', ') from r where r.loja_slug = l.loja_slug and r.dep and r.nc and r.validado_por is not null)
    from lojas l;
$function$;
grant execute on function public.gn_entrega_falta_regra(date, integer) to anon, authenticated;
