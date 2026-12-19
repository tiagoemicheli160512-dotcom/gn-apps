-- Fechar tabelas abertas (20/12/2026): os Alertas urgentes da Home ("🚨 Alertar lojas", que
-- BLOQUEIAM o app das lojas até cada pessoa confirmar a leitura) passam a gravar por funções
-- que conferem o crachá de sessão (_gn_sessao_usuario). Hoje qualquer um com a chave pública
-- consegue mandar um alerta para todas as lojas, ou dar um alerta por lido. Pedido do Tiago
-- (18/12): "pode fechar", uma por vez, com o ok dele antes de cada uma.
--
-- PARTE 1 (esta migração): só ACRESCENTA as funções. As tabelas gn_alertas_urgentes e
-- gn_alertas_leitura continuam como estão, então o app de hoje segue funcionando até o app
-- novo ser publicado.
-- PARTE 2 (outra migração, depois do app novo no ar): tira da chave pública incluir, alterar
-- e apagar nas duas tabelas. A LEITURA continua aberta (a Home das lojas confere os alertas
-- a cada 15 segundos sem pedir senha).
--
-- Regras, as mesmas da Home de hoje (gn-home.html):
--   • mandar, corrigir o texto e encerrar direto: só quem vê o Painel de Gestão
--     (_podeVerPainelGestao: cargo mestre ou supervisor);
--   • confirmar a leitura: qualquer pessoa logada; grava a leitura com o nome, cargo e loja
--     do crachá (não mais do que o aparelho manda) e encerra o alerta quando todos os
--     destinatários ativos da loja (dos cargos marcados, ou todos) tiverem lido — a mesma
--     conta que a Home fazia (_fecharAlertaSeTodosLeram), agora no banco.

create or replace function public._gn_alerta_painel(p_token uuid)
 returns public.gn_usuarios
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_sessao_usuario(p_token);
  if lower(coalesce(v_u.cargo, '')) not in ('mestre', 'supervisor') then
    raise exception 'Só mestre ou supervisor mandam alerta urgente.' using errcode = '42501';
  end if;
  return v_u;
end $function$;
revoke all on function public._gn_alerta_painel(uuid) from public, anon, authenticated;

-- Manda o mesmo alerta para uma ou várias lojas. p_cargos vazio/nulo = toda a loja.
create or replace function public.gn_alerta_urgente_enviar(p_token uuid, p_lojas text[], p_motivo text, p_cargos text[])
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_n integer;
begin
  v_u := _gn_alerta_painel(p_token);
  insert into gn_alertas_urgentes (loja, criado_por, motivo, cargos)
  select l, v_u.nome, nullif(btrim(coalesce(p_motivo, '')), ''),
         case when coalesce(array_length(p_cargos, 1), 0) = 0 then null else p_cargos end
    from (select distinct btrim(x) l from unnest(coalesce(p_lojas, '{}'::text[])) x) s
   where l <> '';
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'Selecione pelo menos uma loja.'; end if;
  return v_n;
end $function$;

create or replace function public.gn_alerta_urgente_motivo(p_token uuid, p_id bigint, p_motivo text)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_alerta_painel(p_token);
  update gn_alertas_urgentes set motivo = nullif(btrim(coalesce(p_motivo, '')), '') where id = p_id;
  return found;
end $function$;

create or replace function public.gn_alerta_urgente_resolver(p_token uuid, p_id bigint)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_alerta_painel(p_token);
  update gn_alertas_urgentes set resolvido = true, resolvido_por = v_u.nome, resolvido_em = now()
   where id = p_id and not resolvido;
  return found;
end $function$;

-- Confirma a leitura de quem está logado. Devolve true quando o alerta ficou encerrado
-- (todos os destinatários leram), false quando ainda falta alguém.
create or replace function public.gn_alerta_leitura_confirmar(p_token uuid, p_alerta_id bigint)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_a gn_alertas_urgentes; v_faltam integer; v_alvo integer;
begin
  v_u := _gn_sessao_usuario(p_token);
  select * into v_a from gn_alertas_urgentes where id = p_alerta_id;
  if not found then return false; end if;
  insert into gn_alertas_leitura (alerta_id, usuario, cargo, loja)
  values (p_alerta_id, v_u.nome, v_u.cargo, v_u.loja)
  on conflict (alerta_id, usuario) do update set cargo = excluded.cargo, loja = excluded.loja;
  if v_a.resolvido then return true; end if;
  -- Mesma conta da Home: destinatários = ativos da loja do alerta (dos cargos marcados, ou
  -- todos), comparando por NOME com quem leu. Ninguém cadastrado nos cargos alvo: encerra.
  select count(*), count(*) filter (where not exists (
           select 1 from gn_alertas_leitura l where l.alerta_id = p_alerta_id and l.usuario = u.nome))
    into v_alvo, v_faltam
    from gn_usuarios u
   where u.loja = v_a.loja and u.ativo = true
     and (coalesce(array_length(v_a.cargos, 1), 0) = 0 or u.cargo = any (v_a.cargos));
  if v_alvo = 0 or v_faltam = 0 then
    update gn_alertas_urgentes set resolvido = true, resolvido_por = v_u.nome, resolvido_em = now()
     where id = p_alerta_id and not resolvido;
    return true;
  end if;
  return false;
end $function$;

revoke all on function public.gn_alerta_urgente_enviar(uuid, text[], text, text[]) from public;
revoke all on function public.gn_alerta_urgente_motivo(uuid, bigint, text) from public;
revoke all on function public.gn_alerta_urgente_resolver(uuid, bigint) from public;
revoke all on function public.gn_alerta_leitura_confirmar(uuid, bigint) from public;
grant execute on function public.gn_alerta_urgente_enviar(uuid, text[], text, text[]) to anon, authenticated;
grant execute on function public.gn_alerta_urgente_motivo(uuid, bigint, text) to anon, authenticated;
grant execute on function public.gn_alerta_urgente_resolver(uuid, bigint) to anon, authenticated;
grant execute on function public.gn_alerta_leitura_confirmar(uuid, bigint) to anon, authenticated;
