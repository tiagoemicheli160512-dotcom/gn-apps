-- Fechar tabelas abertas (20/12/2026): Visitas da Manutenção passam a GRAVAR por funções que
-- conferem o crachá de sessão (_gn_sessao_usuario), como os Gastos. Pedido do Tiago (18/12):
-- "pode fechar", uma por vez, com o ok dele antes de cada uma.
--
-- PARTE 1 (esta migração): só ACRESCENTA as funções. A tabela gn_manut_visitas continua como
-- está, então o app de hoje segue funcionando até o app novo ser publicado.
-- PARTE 2 (outra migração, depois do app novo no ar): tira da chave pública o direito de
-- incluir, alterar e apagar. A LEITURA continua aberta nesta fase, porque a Home e o
-- Check-list leem as visitas de hoje sem pedir senha.
--
-- Usa _gn_manut_usuario e _gn_manut_master (migração manut_gastos_cracha). Regras da tela
-- (gn-manutencao.html), as mesmas de hoje:
--   • master (mestre/supervisor/administrador/compras, loja GERAL ou permissão master):
--     registra visita em qualquer loja, mexe em qualquer visita e pode excluir;
--   • os outros: só registram e mexem em visitas da própria loja, e não excluem.
-- A hora de chegada e a data vêm do aparelho (o app captura antes de gravar, para a hora
-- não mudar com rede lenta), como hoje. Quem gravou (criado_por) vem do crachá.

create or replace function public.gn_manut_visita_iniciar(p_token uuid, p_loja text, p_data date,
  p_oficial text, p_hora_chegada text, p_obs text)
 returns setof public.gn_manut_visitas
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_loja text; v_oficial text;
begin
  v_u := _gn_manut_usuario(p_token);
  if _gn_manut_master(v_u) then
    v_loja := btrim(coalesce(p_loja, ''));
  else
    v_loja := btrim(coalesce(v_u.loja, ''));   -- quem não é master só registra na própria loja
  end if;
  if v_loja = '' then raise exception 'Selecione a loja'; end if;
  v_oficial := coalesce(nullif(btrim(coalesce(p_oficial, '')), ''), v_u.nome);
  -- A trava "uma visita aberta por loja+oficial+dia" (índice único) continua valendo: se já
  -- houver, o erro 23505 volta para o app, que recarrega e mostra a visita aberta.
  return query
    insert into gn_manut_visitas (loja, data, oficial, hora_chegada, hora_saida, obs, criado_por, criado_em)
    values (v_loja, coalesce(p_data, (now() at time zone 'America/Sao_Paulo')::date), v_oficial,
            nullif(btrim(coalesce(p_hora_chegada, '')), ''), null,
            nullif(btrim(coalesce(p_obs, '')), ''), v_u.nome, now())
    returning *;
end $function$;

-- Atualiza só os campos que o app mexe depois da chegada: saída, observação e localização.
-- p_campos é um objeto com qualquer um destes nomes; os que não vierem ficam como estão.
create or replace function public.gn_manut_visita_atualizar(p_token uuid, p_id uuid, p_campos jsonb)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_v gn_manut_visitas; c jsonb := coalesce(p_campos, '{}'::jsonb);
begin
  v_u := _gn_manut_usuario(p_token);
  select * into v_v from gn_manut_visitas where id = p_id;
  if not found then return false; end if;
  if not _gn_manut_master(v_u)
     and upper(btrim(coalesce(v_v.loja, ''))) <> upper(btrim(coalesce(v_u.loja, ''))) then
    raise exception 'Só dá para mexer nas visitas da sua loja.' using errcode = '42501';
  end if;
  update gn_manut_visitas set
    hora_saida     = case when c ? 'hora_saida'     then nullif(btrim(coalesce(c->>'hora_saida', '')), '') else hora_saida end,
    obs            = case when c ? 'obs'            then nullif(btrim(coalesce(c->>'obs', '')), '') else obs end,
    lat            = case when c ? 'lat'            then (c->>'lat')::double precision else lat end,
    lon            = case when c ? 'lon'            then (c->>'lon')::double precision else lon end,
    endereco       = case when c ? 'endereco'       then nullif(c->>'endereco', '') else endereco end,
    saida_lat      = case when c ? 'saida_lat'      then (c->>'saida_lat')::double precision else saida_lat end,
    saida_lon      = case when c ? 'saida_lon'      then (c->>'saida_lon')::double precision else saida_lon end,
    saida_endereco = case when c ? 'saida_endereco' then nullif(c->>'saida_endereco', '') else saida_endereco end
  where id = p_id;
  return found;
end $function$;

create or replace function public.gn_manut_visita_excluir(p_token uuid, p_id uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_manut_usuario(p_token);
  if not _gn_manut_master(v_u) then
    raise exception 'Só a supervisão pode excluir visitas.' using errcode = '42501';
  end if;
  delete from gn_manut_visitas where id = p_id;
  return found;
end $function$;

revoke all on function public.gn_manut_visita_iniciar(uuid, text, date, text, text, text) from public;
revoke all on function public.gn_manut_visita_atualizar(uuid, uuid, jsonb) from public;
revoke all on function public.gn_manut_visita_excluir(uuid, uuid) from public;
grant execute on function public.gn_manut_visita_iniciar(uuid, text, date, text, text, text) to anon, authenticated;
grant execute on function public.gn_manut_visita_atualizar(uuid, uuid, jsonb) to anon, authenticated;
grant execute on function public.gn_manut_visita_excluir(uuid, uuid) to anon, authenticated;
