-- Prato cancelado × carne (29/12/2026, pedido do dono): qual prato foi cancelado, se chegou a ficar pronto,
-- e o prato que voltou ou foi refeito sem cancelamento no sistema (gn_caixa_refeito). Só acrescenta.
alter table public.gn_caixa_cancelamento
  add column if not exists itens jsonb check (itens is null or jsonb_typeof(itens) = 'array'),   -- [{id, nome, q}]; [] = não era comida; nulo = não respondido
  add column if not exists ficou_pronto boolean;

create table if not exists public.gn_caixa_refeito (
  id uuid primary key default gen_random_uuid(),
  fechamento_id uuid not null references public.gn_caixa_fechamento(id) on delete cascade,
  itens jsonb not null check (jsonb_typeof(itens) = 'array' and jsonb_array_length(itens) between 1 and 30),
  motivo text not null check (length(motivo) between 3 and 300),
  registrado_por text,
  criado_em timestamptz not null default now()
);
create index if not exists gn_caixa_refeito_fech on public.gn_caixa_refeito (fechamento_id);
-- Leitura como as outras tabelas do caixa; gravação só pela gn_caixa_gravar, com crachá.
alter table public.gn_caixa_refeito enable row level security;
drop policy if exists gn_caixa_refeito_ler on public.gn_caixa_refeito;
create policy gn_caixa_refeito_ler on public.gn_caixa_refeito for select to anon, authenticated using (true);
revoke all on public.gn_caixa_refeito from anon, authenticated;
grant select on public.gn_caixa_refeito to anon, authenticated;

-- As duas funções que têm a lista das tabelas do caixa ganham mais um nome; o resto delas não muda.
do $$
declare f regprocedure; d text;
begin
  foreach f in array array['public.gn_caixa_gravar(uuid,text,text,uuid,jsonb)'::regprocedure, 'public._gn_hist_ligar(boolean)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position('gn_caixa_refeito' in d) = 0 then
      if position('''gn_caixa_cancelamento'', ' in d) = 0 then raise exception 'lista não encontrada em %', f; end if;
      execute replace(d, '''gn_caixa_cancelamento'', ', '''gn_caixa_cancelamento'', ''gn_caixa_refeito'', ');
    end if;
  end loop;
end $$;
drop trigger if exists gn_historico on public.gn_caixa_refeito;
create trigger gn_historico after update or delete on public.gn_caixa_refeito for each row execute function public._gn_hist_trg();
notify pgrst, 'reload schema';
