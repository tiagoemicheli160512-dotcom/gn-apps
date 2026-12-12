-- gn_nf_semana: o recebido entra na semana em que a mercadoria CHEGOU, não na do clique (12/12/2026).
-- Itaquera travou em 12/12 com "Semana de 30/11 a 06/12 — recebido R$ 3.417,20, NF R$ 0": eram
-- 14 itens de PETISCOS entregues em 24/11, marcados "não chegou" em 30/11 e corrigidos pra
-- "chegou" em 11/12. A semana saía de validado_em (30/11), a nota é de 24/11 → nenhuma nota com a
-- data certa cobria a semana cobrada. Toda confirmação atrasada caía na semana errada.
--
-- Semana do recebido = chegou_em (a loja disse "chegou antes da contagem") ou, sem ele, a data
-- MENOR entre a confirmação e a entrega prevista (gn_provisoes.data_entrega). Medido nas notas
-- digitadas na Entrega desde set/2026, quando as duas semanas diferem (141 casos):
--   confirmada depois da prevista (104): nota na semana da prevista 56 × da confirmação 30;
--   confirmada antes da prevista (37):   nota na semana da confirmação 26 × da prevista 0.
-- A menor das duas acerta os dois lados. Sobra a entrega que chegou de fato atrasada (~30 de
-- 104): fica na semana prevista — e a regra de metade do recebido absorve.
-- Simulação 23/11, 30/11 e 07/12: nenhuma loja ganha trava, menos Itaquera 23/11 (os mesmos
-- R$ 3.417 dos petiscos, liberada junto, abaixo). Campo Grande (inativa) sai de 30/11.
create or replace function public.gn_nf_semana(p_semana date)
returns table(tipo text, chave text, n integer, valor numeric)
language sql stable
as $$
  select 'rec'::text, p.loja_slug, count(*)::int, round(sum(coalesce(r.valor_recebido, p.valor_previsto, 0))::numeric, 2)
    from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id
   -- Pré-filtro (índice): a data escolhida nunca passa da confirmação, então confirmação ≥ semana.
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
    from gn_lojas l
    left join lateral (
      select e from jsonb_array_elements(coalesce(l.all_data->'entradasAll'->(l.loja || '|' || p_semana::text), '[]'::jsonb)) e
      union all
      select e from jsonb_array_elements(coalesce(l.all_data->'entradasAll'->(l.loja || '|' || (p_semana + 7)::text), '[]'::jsonb)) e
       where left(coalesce(e->>'dataNF', ''), 10) between p_semana::text and (p_semana + 6)::text
    ) x on true
   where l.all_data ? 'entradasAll'
   group by l.loja;
$$;
grant execute on function public.gn_nf_semana(date) to anon, authenticated;

-- Itaquera 23/11: os mesmos petiscos de 24/11 que motivaram a liberação de 30/11 (feita em 12/12,
-- antes desta correção) agora caem aqui. Liberada pelo mesmo motivo.
insert into public.gn_nf_liberacoes (loja_slug, semana, motivo, liberado_por)
values ('itaquera', '2026-11-23',
  'Mesmo recebido da liberação de 30/11 (14 itens PETISCOS entregues em 24/11, R$ 3.417,20, corrigidos de "não chegou" pra "chegou" em 11/12). Com a regra pela data da entrega (12/12) passou a cair nesta semana.',
  'Tiago (via Claude)')
on conflict (loja_slug, semana) do nothing;
