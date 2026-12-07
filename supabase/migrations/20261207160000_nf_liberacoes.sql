-- Liberação manual da trava de NF por loja e semana (07/12/2026).
-- "Norte Shopping tá travado porque as NF estão menores que as entradas confirmadas. Vou
-- precisar liberar." A trava (gn_nf_semana: NF lançada abaixo da metade do recebido) fica
-- igual; a semana liberada aqui simplesmente sai da cobrança — gn_nf_semana deixa de devolver
-- o 'rec' daquela loja naquela semana, e as três telas que leem a RPC (trava dos apps em
-- gn-nf-acesso.js, trava do Lojas e Painel › Atenção) tratam recebido 0 como "nada a cobrar".
-- Assim libera sem deploy e sem inventar valor de nota. Quem, quando e por quê ficam aqui.
-- Escrita só por quem tem acesso ao banco (sem policy de insert pro anon).
create table if not exists public.gn_nf_liberacoes (
  loja_slug    text not null,
  semana       date not null,           -- segunda-feira da semana liberada
  motivo       text not null,
  liberado_por text not null,
  criado_em    timestamptz not null default now(),
  primary key (loja_slug, semana)
);
alter table public.gn_nf_liberacoes enable row level security;
drop policy if exists gn_nf_liberacoes_ler on public.gn_nf_liberacoes;
create policy gn_nf_liberacoes_ler on public.gn_nf_liberacoes for select to anon, authenticated using (true);

create or replace function public.gn_nf_semana(p_semana date)
returns table(tipo text, chave text, n integer, valor numeric)
language sql stable
as $$
  select 'rec'::text, p.loja_slug, count(*)::int, round(sum(coalesce(r.valor_recebido, p.valor_previsto, 0))::numeric, 2)
    from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id
   where (r.validado_em at time zone 'America/Sao_Paulo')::date between p_semana and p_semana + 6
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
