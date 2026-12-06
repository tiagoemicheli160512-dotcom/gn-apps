-- Histórico de preço do catálogo (gn_catalogo.custo).
-- O fechamento do Estoque inteligente valoriza a semana pelo preço que valia
-- NAQUELA semana — antes usava o custo atual, e uma atualização de Compras na
-- terça reescrevia o valor do desperdício da semana já fechada.
-- Cada mudança de custo grava uma linha (desde = momento da mudança). O preço
-- de uma data é a última linha com desde <= data. A semente grava o custo
-- vigente com desde = 2000-01-01 (não há registro do que valia antes).

create table if not exists public.gn_catalogo_custo_hist (
  id bigserial primary key,
  catalogo_id uuid not null,
  item_id integer,
  regiao text,
  custo numeric,
  desde timestamptz not null default now(),
  origem text not null default 'trigger'
);
create index if not exists gn_catalogo_custo_hist_cat_desde
  on public.gn_catalogo_custo_hist (catalogo_id, desde desc);

alter table public.gn_catalogo_custo_hist enable row level security;
drop policy if exists gn_catalogo_custo_hist_ler on public.gn_catalogo_custo_hist;
create policy gn_catalogo_custo_hist_ler on public.gn_catalogo_custo_hist
  for select using (true);

create or replace function public.gn_catalogo_custo_hist_registrar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.custo is distinct from old.custo then
    insert into gn_catalogo_custo_hist (catalogo_id, item_id, regiao, custo, desde, origem)
    values (new.id, new.item_id, new.regiao, new.custo, now(), lower(tg_op));
  end if;
  return new;
end $$;

drop trigger if exists gn_catalogo_custo_hist_trg on public.gn_catalogo;
create trigger gn_catalogo_custo_hist_trg
  after insert or update of custo on public.gn_catalogo
  for each row execute function public.gn_catalogo_custo_hist_registrar();

insert into public.gn_catalogo_custo_hist (catalogo_id, item_id, regiao, custo, desde, origem)
select c.id, c.item_id, c.regiao, c.custo, '2000-01-01T00:00:00Z', 'semente'
from public.gn_catalogo c
where not exists (select 1 from public.gn_catalogo_custo_hist h where h.catalogo_id = c.id);
