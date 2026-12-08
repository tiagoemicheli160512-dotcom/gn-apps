-- Preço da mercadoria semana a semana e mês a mês (08/12/2026). "Ter um relatório dos custos
-- da mercadoria, onde desse pra comparar semana a semana, e no mês, pra ter a visão do que
-- mais aumentou e o que diminuiu o preço. Ajuda pra saber o que mais pesou."
--
-- Fonte: o que a loja RECEBEU na Entrega (gn_recebimentos × gn_provisoes). valor_recebido é o
-- TOTAL da linha (qtd × preço da caixa do catálogo), então preço = valor ÷ qtd, na unidade do
-- catálogo daquele item/região. O histórico de custo do catálogo (gn_catalogo_custo_hist) só
-- começou em 07/12 — a Entrega tem desde agosto.
--
-- Data da compra: chegou_em (dia que chegou), senão a data_entrega prevista.
-- Item: o do Rio (SP aponta pra ele por origem_item_id), pra rede ter um nome só por item —
-- mas a COMPARAÇÃO de preço é feita no app por loja (cada loja contra ela mesma), então a
-- diferença de preço/embalagem entre RJ e SP nunca vira "aumento".
--
-- Preço absurdo = erro de digitação (unidade × caixa): fora de 1/3 a 3× a mediana dos últimos
-- 180 dias daquele item do catálogo (Pote 500 ml a R$ 239 o pacote com mediana de R$ 19;
-- queijo coalho a R$ 355/kg). Em 08/12/2026 eram 374 de 15.757 linhas e R$ 439 mil. Essas
-- linhas NÃO entram na conta e voltam em `fora` pra serem mostradas à parte.
--
-- Agrupa por item × loja × semana (segunda) × mês: o app junta por semana ou por mês sem
-- precisar das linhas soltas (uma semana que atravessa o mês vira duas linhas).
-- Maglia fora (regra do grupo: só entra quando o pedido diz Maglia).
create or replace function public.gn_custo_merc(p_de date, p_ate date)
returns jsonb
language sql stable
as $$
  with base as (
    select coalesce(r.chegou_em, p.data_entrega) as d, p.catalogo_id,
           coalesce(c.origem_item_id, c.item_id) as item, p.loja_slug,
           r.qtd_recebida as q, r.valor_recebido as v
      from gn_provisoes p
      join gn_catalogo c on c.id = p.catalogo_id
      join gn_recebimentos r on r.provisao_id = p.id
     where coalesce(r.chegou_em, p.data_entrega) between least(p_de, p_ate - 180) and p_ate
       and r.qtd_recebida > 0 and r.valor_recebido > 0
       and p.loja_slug is not null and p.loja_slug <> 'maglia'
       and p_ate - p_de between 0 and 400
  ),
  med as (
    select catalogo_id, (percentile_cont(0.5) within group (order by v / q))::numeric as m
      from base where d between p_ate - 180 and p_ate group by 1
  ),
  per as (
    select b.*, coalesce(md.m, b.v / b.q) as m from base b left join med md using (catalogo_id) where b.d >= p_de
  ),
  ok as (
    select * from per where v / q between m / 3 and m * 3
  ),
  fora as (
    select * from per where not (v / q between m / 3 and m * 3)
  ),
  nomes as (
    select distinct on (c.item_id) c.item_id, c.produto, c.und, coalesce(nullif(c.grupo, ''), 'OUTROS') as grupo
      from gn_catalogo c
     where c.origem_item_id is null
     order by c.item_id, (c.regiao = 'RJ') desc, c.ativo desc
  ),
  lin as (
    select item, loja_slug, date_trunc('week', d)::date as sem, to_char(d, 'YYYY-MM') as mes,
           sum(q) as q, sum(v) as v, count(*) as n
      from ok group by 1, 2, 3, 4
  )
  select jsonb_build_object(
    'de', p_de, 'ate', p_ate,
    'itens', coalesce((select jsonb_agg(jsonb_build_array(n.item_id, n.produto, n.und, n.grupo))
                         from nomes n where n.item_id in (select item from per)), '[]'::jsonb),
    'linhas', coalesce((select jsonb_agg(jsonb_build_array(item, loja_slug, sem, mes, round(q, 3), round(v, 2), n)) from lin), '[]'::jsonb),
    'fora', coalesce((select jsonb_agg(jsonb_build_array(d, item, loja_slug, round(q, 3), round(v, 2), round(v / q, 2), round(m, 2)) order by v desc)
                        from fora), '[]'::jsonb)
  );
$$;

grant execute on function public.gn_custo_merc(date, date) to anon, authenticated;
