-- Usuários (25/12/2026): quem troca a senha derruba os acessos antigos; ninguém bloqueia a si
-- mesmo; nome + senha repetidos são conferidos aqui dentro, só para quem tem crachá.
create or replace function public._gn_usuarios_derruba_sessoes() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.senha_hash is distinct from old.senha_hash or (old.ativo and not new.ativo) then
    update gn_sessoes set revogado_em = now()
     where usuario_id = new.id and revogado_em is null
       and token::text is distinct from nullif(current_setting('gn.token_atual', true), '');
  end if;
  return null;
end $f$;
revoke execute on function public._gn_usuarios_derruba_sessoes() from public, anon, authenticated;
drop trigger if exists gn_usuarios_derruba_sessoes on public.gn_usuarios;
create trigger gn_usuarios_derruba_sessoes after update on public.gn_usuarios
  for each row execute function public._gn_usuarios_derruba_sessoes();

create or replace function public._gn_login_repetido(p_nome text, p_senha text, p_fora integer) returns boolean
language sql stable security definer set search_path to 'public' as $f$
  with c as materialized (
    select senha_hash from gn_usuarios
     where lower(btrim(nome)) = lower(btrim(p_nome)) and ativo and id is distinct from p_fora)
  select exists (select 1 from c where senha_hash = extensions.crypt(p_senha, senha_hash));
$f$;
revoke execute on function public._gn_login_repetido(text, text, integer) from public, anon, authenticated;

create or replace function public.gn_usuario_salvar(p_token uuid, p_id integer, p_dados jsonb)
 returns table(id integer, nome text, cargo text, loja text, ativo boolean, criado_em timestamptz, atualizado_em timestamptz, permissoes jsonb, senha_alterada_em timestamptz)
 language plpgsql security definer set search_path to 'public' as $function$
declare
  v_quem gn_usuarios; v_velho gn_usuarios; v_id integer; v_campos text[]; v_nome text;
  v_senha text := nullif(p_dados->>'senha', '');
begin
  v_quem := _gn_sessao_usuario(p_token);
  if lower(v_quem.cargo) <> 'mestre' then
    raise exception 'Só mestre pode alterar usuários.' using errcode = '42501';
  end if;
  if v_senha is not null and length(v_senha) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres.' using errcode = '22023';
  end if;
  if p_id = v_quem.id and ((p_dados ? 'ativo' and not (p_dados->>'ativo')::boolean)
     or (p_dados ? 'cargo' and lower(p_dados->>'cargo') <> 'mestre')) then
    raise exception 'Você não pode bloquear nem tirar o cargo de mestre de si mesmo. Peça a outro mestre.' using errcode = '22023';
  end if;
  select g.* into v_velho from gn_usuarios g where g.id = p_id;
  v_nome := btrim(coalesce(p_dados->>'nome', v_velho.nome));
  if v_senha is not null then
    if _gn_login_repetido(v_nome, v_senha, p_id) then
      raise exception 'Já existe outro usuário ativo com esse nome e essa senha. Troque o nome ou a senha.' using errcode = '22023';
    end if;
  elsif p_id is not null and lower(v_nome) <> lower(btrim(v_velho.nome)) and exists (
      select 1 from gn_usuarios g where g.ativo and g.id <> p_id and lower(btrim(g.nome)) = lower(v_nome)) then
    raise exception 'Já existe outro usuário ativo com esse nome. Digite também uma senha nova para este.' using errcode = '22023';
  end if;
  perform set_config('gn.token_atual', p_token::text, true);
  select coalesce(array_agg(k order by k), '{}') into v_campos
    from jsonb_object_keys(coalesce(p_dados, '{}'::jsonb)) k
   where k in ('nome','cargo','loja','permissoes','ativo','senha');
  if p_id is null then
    if v_senha is null then raise exception 'Senha obrigatória para usuário novo.'; end if;
    insert into gn_usuarios (nome, cargo, loja, permissoes, ativo, senha, criado_em, atualizado_em, senha_alterada_em)
    values (btrim(p_dados->>'nome'), p_dados->>'cargo', p_dados->>'loja',
            coalesce(p_dados->'permissoes', '{}'::jsonb), coalesce((p_dados->>'ativo')::boolean, true),
            v_senha, now(), now(), now())
    returning gn_usuarios.id into v_id;
    insert into gn_usuarios_auditoria (por_id, por_nome, alvo_id, acao, campos)
    values (v_quem.id, v_quem.nome, v_id, 'criar', v_campos);
  else
    update gn_usuarios g set
      nome       = case when p_dados ? 'nome'       then btrim(p_dados->>'nome') else g.nome end,
      cargo      = case when p_dados ? 'cargo'      then p_dados->>'cargo' else g.cargo end,
      loja       = case when p_dados ? 'loja'       then p_dados->>'loja' else g.loja end,
      permissoes = case when p_dados ? 'permissoes' then coalesce(p_dados->'permissoes', '{}'::jsonb) else g.permissoes end,
      ativo      = case when p_dados ? 'ativo'      then (p_dados->>'ativo')::boolean else g.ativo end,
      senha      = coalesce(v_senha, g.senha),
      senha_alterada_em = case when v_senha is not null then now() else g.senha_alterada_em end,
      atualizado_em = now()
    where g.id = p_id
    returning g.id into v_id;
    if v_id is null then raise exception 'Usuário não encontrado.'; end if;
    insert into gn_usuarios_auditoria (por_id, por_nome, alvo_id, acao, campos)
    values (v_quem.id, v_quem.nome, v_id, 'editar', v_campos);
  end if;
  return query
    select g.id, g.nome, g.cargo, g.loja, g.ativo, g.criado_em, g.atualizado_em, g.permissoes, g.senha_alterada_em
      from gn_usuarios g where g.id = v_id;
end $function$;

create or replace function public.gn_usuario_minha_conta(p_token uuid, p_nome text, p_senha text)
 returns table(id integer, nome text)
 language plpgsql security definer set search_path to 'public' as $function$
declare v_quem gn_usuarios; v_campos text[] := '{}'; v_nome text;
begin
  v_quem := _gn_sessao_usuario(p_token);
  if nullif(p_senha, '') is not null and length(p_senha) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres.' using errcode = '22023';
  end if;
  v_nome := coalesce(nullif(btrim(p_nome), ''), v_quem.nome);
  if nullif(p_senha, '') is not null then
    if _gn_login_repetido(v_nome, p_senha, v_quem.id) then
      raise exception 'Escolha outra senha.' using errcode = '22023';
    end if;
  elsif lower(v_nome) <> lower(btrim(v_quem.nome)) and exists (
      select 1 from gn_usuarios g where g.ativo and g.id <> v_quem.id and lower(btrim(g.nome)) = lower(v_nome)) then
    raise exception 'Já existe alguém com esse nome. Troque também a senha.' using errcode = '22023';
  end if;
  perform set_config('gn.token_atual', p_token::text, true);
  if nullif(btrim(p_nome), '') is not null then v_campos := array_append(v_campos, 'nome'); end if;
  if nullif(p_senha, '') is not null then v_campos := array_append(v_campos, 'senha'); end if;
  update gn_usuarios g set
    nome = v_nome,
    senha = coalesce(nullif(p_senha, ''), g.senha),
    senha_alterada_em = case when nullif(p_senha, '') is not null then now() else g.senha_alterada_em end,
    atualizado_em = now()
  where g.id = v_quem.id;
  insert into gn_usuarios_auditoria (por_id, por_nome, alvo_id, acao, campos)
  values (v_quem.id, v_quem.nome, v_quem.id, 'minha_conta', v_campos);
  return query select g.id, g.nome from gn_usuarios g where g.id = v_quem.id;
end $function$;
