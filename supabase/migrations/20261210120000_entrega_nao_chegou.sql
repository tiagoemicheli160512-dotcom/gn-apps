-- "Não chegou" fora do normal (10/12/2026). "Tem que cobrar Itaquera sim."
--
-- A trava de Entrega se resolve marcando cada item: chegou, chegou em parte ou ❌ não chegou —
-- e "não chegou" encerra na hora. Em 30/11 a Itaquera saiu da trava marcando 105 itens (≈ R$ 20
-- mil: Coca, Humberto 500 kg, PMG…) como "não chegou" em 16 minutos; nos 30 dias até 10/12 foram
-- 107 de 107 (100%). No resto da rede o "não chegou" fica entre 0% e 3,7%.
--
-- Esta função dá, por loja, quantos itens a loja respondeu na Entrega nos últimos p_dias dias
-- (pela hora em que respondeu) e quantos foram "não chegou" (qtd 0 e observação "NÃO CHEGOU"),
-- com o valor previsto deles e quem marcou. O Painel › Atenção acusa a loja fora do normal.
-- Maglia fora (regra do grupo). Só leitura.
create or replace function public.gn_entrega_nao_chegou(p_dias int default 14)
returns table (loja_slug text, respondidos int, nao_chegou int, valor numeric, quem text, ultimo timestamptz)
language sql stable
as $$
  select p.loja_slug,
         count(*)::int,
         count(*) filter (where nc)::int,
         round(coalesce(sum(p.valor_previsto) filter (where nc), 0)::numeric, 2),
         string_agg(distinct r.validado_por, ', ') filter (where nc and r.validado_por is not null),
         max(r.validado_em) filter (where nc)
    from gn_provisoes p
    join gn_recebimentos r on r.provisao_id = p.id
    cross join lateral (select coalesce(r.qtd_recebida, 0) = 0 and r.observacao ilike 'NÃO CHEGOU%' as nc) x
   where r.validado_em >= now() - make_interval(days => greatest(1, least(coalesce(p_dias, 14), 90)))
     and p.loja_slug is not null and p.loja_slug <> 'maglia'
   group by p.loja_slug;
$$;

grant execute on function public.gn_entrega_nao_chegou(int) to anon, authenticated;
