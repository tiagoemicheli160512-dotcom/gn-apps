-- Escala / Gorjetas: gravar só a semana que mudou (31/12/2026).
-- Cada toque reenviava o all_data inteiro da loja (Bangu: 2,9 MB, semanas até o fim de 2027). Em 3 dos 4
-- reinícios do banco de 28 a 30/12 foi essa gravação a primeira a travar. Agora vão só as chaves mudadas.
-- Mesma permissão de antes (security invoker: vale a política da tabela) e mesma trava pelo `rev`:
-- { ok:true, rev } gravou; { ok:false } alguém gravou antes (ou a loja não existe) e nada foi mudado.
create or replace function public.gn_comissoes_gravar(p_loja text, p_rev bigint, p_mudou jsonb, p_tirar text[] default '{}', p_por text default null)
returns jsonb language plpgsql volatile security invoker set search_path to 'public' as $$
declare v bigint;
begin
  if p_rev is null or jsonb_typeof(p_mudou) is distinct from 'object' then raise exception 'dados inválidos' using errcode = '22023'; end if;
  update gn_comissoes set all_data = (coalesce(all_data, '{}') - coalesce(p_tirar, '{}')) || p_mudou,
         updated_at = now(), updated_by = coalesce(p_por, updated_by)
   where loja = p_loja and rev = p_rev returning rev into v;
  return jsonb_build_object('ok', v is not null, 'rev', v);
end $$;
grant execute on function public.gn_comissoes_gravar(text, bigint, jsonb, text[], text) to anon, authenticated;
notify pgrst, 'reload schema';
