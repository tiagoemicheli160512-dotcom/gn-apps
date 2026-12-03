-- Status operacional da loja (ativa / INATIVA). Inativar NÃO apaga nem altera nenhum dado
-- histórico: só registra aqui o status, e os apps deixam de cobrar pendências da loja.
-- Sem linha nesta tabela = loja ativa (é o estado de todas hoje).
create table if not exists public.gn_lojas_status (
  loja_slug     text primary key,
  ativa         boolean not null default true,
  desde         date not null default current_date,
  motivo        text,
  alterado_por  text,
  alterado_em   timestamptz not null default now(),
  historico     jsonb not null default '[]'::jsonb
);
alter table public.gn_lojas_status enable row level security;
drop policy if exists gn_lojas_status_ler on public.gn_lojas_status;
create policy gn_lojas_status_ler on public.gn_lojas_status for select using (true);
revoke insert, update, delete on public.gn_lojas_status from anon, authenticated;
grant select on public.gn_lojas_status to anon, authenticated;

-- Inativa ou reativa uma loja. Exige nome + senha de um usuário ativo com cargo mestre
-- (a mesma conferência do ajuste/fechamento de estoque). Cada troca entra no histórico.
create or replace function public.gn_loja_status_definir(
  p_nome text, p_senha text, p_loja text, p_ativa boolean, p_motivo text default null)
returns public.gn_lojas_status
language plpgsql security definer set search_path to 'public'
as $$
declare v_quem text; v_row public.gn_lojas_status; v_atual boolean;
begin
  v_quem := public._gn_estoque_autorizador(p_nome, p_senha);
  if p_loja is null or p_loja !~ '^[a-z_]{3,40}$' then raise exception 'Loja inválida.'; end if;
  if p_ativa is null then raise exception 'Informe se a loja fica ativa ou inativa.'; end if;
  if not p_ativa and length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Escreva o motivo da inativação.';
  end if;
  select ativa into v_atual from gn_lojas_status where loja_slug = p_loja;
  if coalesce(v_atual, true) = p_ativa then
    raise exception '%', case when p_ativa then 'A loja já está ativa.' else 'A loja já está inativa.' end;
  end if;
  insert into gn_lojas_status as s (loja_slug, ativa, desde, motivo, alterado_por, alterado_em, historico)
  values (p_loja, p_ativa, current_date, nullif(btrim(coalesce(p_motivo, '')), ''), v_quem, now(),
          jsonb_build_array(jsonb_build_object('ativa', p_ativa, 'em', now(), 'por', v_quem, 'motivo', nullif(btrim(coalesce(p_motivo, '')), ''))))
  on conflict (loja_slug) do update set
    ativa = excluded.ativa, desde = excluded.desde, motivo = excluded.motivo,
    alterado_por = excluded.alterado_por, alterado_em = excluded.alterado_em,
    historico = s.historico || excluded.historico
  returning * into v_row;
  return v_row;
end $$;
revoke all on function public.gn_loja_status_definir(text, text, text, boolean, text) from public;
grant execute on function public.gn_loja_status_definir(text, text, text, boolean, text) to anon, authenticated;
