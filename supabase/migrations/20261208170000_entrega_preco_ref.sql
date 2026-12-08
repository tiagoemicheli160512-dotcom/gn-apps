-- Entrega recusa preço absurdo (08/12/2026). "Pode fazer sobre recusar o preço muito além."
--
-- Erro de unidade × caixa na Entrega (valor da caixa digitado num item em UND, ou o preço de
-- uma unidade digitado como total) entra direto no CMV e no estoque em R$. Em 08/12 eram 374
-- linhas e R$ 439 mil fora de 1/3–3× a mediana do item (ver gn_custo_merc).
--
-- Esta função dá a REFERÊNCIA de preço por item do catálogo pra Entrega conferir na hora de
-- confirmar: mediana de valor ÷ qtd do que a rede recebeu nos últimos 180 dias, e quantas
-- compras entraram nela. O app só usa a mediana com 3 compras ou mais, e só recusa quando o
-- preço digitado fica fora de 1/3–3× da mediana E do preço do catálogo (o pedido) — assim uma
-- troca de embalagem já refletida no catálogo não trava a loja.
-- Maglia fora (regra do grupo).
create or replace function public.gn_entrega_preco_ref(p_catalogo_ids uuid[])
returns jsonb
language sql stable
as $$
  select coalesce(jsonb_object_agg(catalogo_id, jsonb_build_array(round(m::numeric, 4), n)), '{}'::jsonb)
    from (
      select p.catalogo_id,
             percentile_cont(0.5) within group (order by r.valor_recebido / r.qtd_recebida) as m,
             count(*) as n
        from gn_provisoes p
        join gn_recebimentos r on r.provisao_id = p.id
       where p.catalogo_id = any (p_catalogo_ids)
         and r.qtd_recebida > 0 and r.valor_recebido > 0
         and p.loja_slug is not null and p.loja_slug <> 'maglia'
         and coalesce(r.chegou_em, p.data_entrega) >= current_date - 180
       group by 1
    ) t;
$$;

grant execute on function public.gn_entrega_preco_ref(uuid[]) to anon, authenticated;
