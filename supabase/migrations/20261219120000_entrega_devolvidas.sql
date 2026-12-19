-- Devoluções a fornecedores por loja (Painel › Atenção, 19/12/2026). Só leitura.
-- Das 220 devoluções registradas até 19/12, ~5 eram devolução de verdade; o resto era
-- "não veio" / "não estava na nota" / "item foi recebido" — usado como atalho pra tirar o item
-- da Entrega. suspeitas = observação que descreve falta, nota ou recebimento.
create or replace function public.gn_entrega_devolvidas(p_dias integer default 14)
returns table(loja_slug text, devolvidos integer, valor numeric, suspeitas integer, valor_suspeitas numeric,
              sem_obs integer, exemplos text[], ultimo timestamptz)
language sql stable security definer set search_path = public as $$
  with dv as (
    select distinct on (e.value->>'provisao_id') (e.value->>'provisao_id') pid, e.value->>'obs' obs, e.value->>'insumo' ins
      from gn_lojas l,
           jsonb_each(coalesce(l.all_data->'devolucoesAll', '{}'::jsonb)) k,
           jsonb_array_elements(case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end) e
     where e.value->>'provisao_id' is not null
  ), p as (
    select p.id::text pid, p.loja_slug, coalesce(p.valor_previsto, 0) valor, p.atualizado_em, c.produto
      from gn_provisoes p left join gn_catalogo c on c.id = p.catalogo_id
     where p.status = 'DEVOLVIDO'
       and p.atualizado_em >= now() - make_interval(days => greatest(1, least(coalesce(p_dias, 14), 90)))
       and p.loja_slug is not null and p.loja_slug <> 'maglia'
  ), j as (
    select p.*, d.obs, d.ins,
           coalesce(d.obs, '') ~* '(n[aã]o.{0,12}(veio|chegou|entreg|vai|estava|consta|inclus|presente|realizad)|nota|recebid|duplic|falta|corte)' as susp
      from p left join dv d on d.pid = p.pid
  )
  select j.loja_slug, count(*)::int, round(sum(j.valor)::numeric, 2),
         count(*) filter (where susp)::int, round(coalesce(sum(j.valor) filter (where susp), 0)::numeric, 2),
         count(*) filter (where coalesce(trim(j.obs), '') = '')::int,
         (array_agg(coalesce(j.produto, j.ins, '—') || coalesce(' — ' || nullif(trim(j.obs), ''), '')
                    order by j.susp desc, j.atualizado_em desc))[1:3],
         max(j.atualizado_em)
    from j group by j.loja_slug;
$$;
grant execute on function public.gn_entrega_devolvidas(integer) to anon, authenticated;
