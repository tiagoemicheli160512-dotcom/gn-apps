-- App Lojas aberto por quem é de UMA loja (gerente, sub, estoquista): a linha dela inteira e, das outras,
-- só o que o app usa (transferências, avarias, configurações e o estoque desta semana, da passada e das futuras).
-- Só leitura. A chave pública já lê gn_lojas; esta função não mostra nada a mais.
create or replace function public.gn_lojas_leve(p_loja text, p_desde date, p_lojas text[] default null)
returns table (loja text, all_data jsonb, updated_at timestamptz, rev bigint)
language sql stable security invoker set search_path = public
as $$
  select l.loja,
    coalesce((
      select jsonb_object_agg(e.key,
        case when e.key = 'estIniAll' and l.loja <> p_loja and jsonb_typeof(e.value) = 'object' then
          coalesce((select jsonb_object_agg(s.key, s.value) from jsonb_each(e.value) s
                    where split_part(s.key, '|', 2) = '' or split_part(s.key, '|', 2) >= p_desde::text), '{}'::jsonb)
        else e.value end)
      from jsonb_each(case when jsonb_typeof(l.all_data) = 'object' then l.all_data else '{}'::jsonb end) e
      where l.loja = 'MASTER_CONFIG'
         or e.key in ('estIniAll', 'transferAll', 'avariasAll', 'urgenciaTemplate', 'urgenciaGlobal', 'fatoresConversao',
                      'mapeamentoPedido', 'pedidoCustom', 'pedidoRemovidos', 'pedidoRestaurados', 'minAll')
         or (l.loja = p_loja and e.key in ('vendasAll', 'contAll', 'entradasAll', 'pedidoAll', 'pedidoConfs', 'devolucoesAll'))
    ), '{}'::jsonb),
    l.updated_at, l.rev::bigint
  from gn_lojas l
  where p_lojas is null or l.loja = any (p_lojas)
  order by l.updated_at;
$$;
revoke all on function public.gn_lojas_leve(text, date, text[]) from public;
grant execute on function public.gn_lojas_leve(text, date, text[]) to anon, authenticated, service_role;
