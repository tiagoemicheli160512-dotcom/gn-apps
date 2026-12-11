-- Senhas embaralhadas, fase A de 2 (11/12/2026). Reversível: nada é apagado.
--
-- Hoje gn_usuarios.senha guarda a senha como texto legível. Quem vê o banco (painel,
-- backup, uma consulta com a chave de serviço) lê a senha de todo mundo.
--
-- Fase A (esta): cria senha_hash (bcrypt, pgcrypto) para todos e passa o login a conferir
-- pelo hash. O texto legível continua guardado, só como reserva para desfazer.
--   • um gatilho mantém senha_hash em dia sempre que alguém grava uma senha, venha de
--     onde vier (telas pelas funções do crachá, painel do Supabase);
--   • verificar_login, gn_sessao_abrir, _gn_estoque_autorizador e existe_login_duplicado
--     conferem pelo hash;
--   • a chave pública não lê senha_hash (não tem leitura nessa coluna).
-- Fase B (depois, com ok do Tiago): o gatilho passa a apagar o texto legível logo depois
-- de embaralhar, e as senhas atuais em texto são apagadas. Essa sim não tem volta.
--
-- Para desfazer a fase A: recriar as quatro funções com "u.senha = p_senha" (versões em
-- 20261211170000_login_nome_exato.sql e 20261211180000_usuarios_cracha_sessao.sql).

alter table public.gn_usuarios add column if not exists senha_hash text;

-- Gatilho: embaralha sempre que uma senha nova é gravada. Não mexe no hash quando a
-- senha não muda (editar nome/cargo/loja não refaz o hash).
create or replace function public._gn_usuarios_senha_hash()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if new.senha is not null
     and (tg_op = 'INSERT' or new.senha is distinct from old.senha or new.senha_hash is null) then
    new.senha_hash := extensions.crypt(new.senha, extensions.gen_salt('bf', 8));
  end if;
  return new;
end $function$;
revoke execute on function public._gn_usuarios_senha_hash() from public, anon, authenticated;

drop trigger if exists gn_usuarios_senha_hash on public.gn_usuarios;
create trigger gn_usuarios_senha_hash
  before insert or update on public.gn_usuarios
  for each row execute function public._gn_usuarios_senha_hash();

-- Embaralha as senhas que já existem.
update public.gn_usuarios
   set senha_hash = extensions.crypt(senha, extensions.gen_salt('bf', 8))
 where senha is not null and senha_hash is null;

-- Login: primeiro separa os usuários pelo nome (barato) e só depois confere o hash
-- (caro de propósito). O MATERIALIZED garante essa ordem: sem ele o banco poderia
-- calcular o hash para a tabela inteira a cada login.
create or replace function public.verificar_login(p_nome text, p_senha text, p_app text default null::text)
 returns table(id integer, nome text, cargo text, loja text, permissoes jsonb, senha_alterada_em timestamp with time zone)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_ativo boolean;
  v_ok boolean;
  v_ids integer[];
begin
  with c as materialized (
    select u.id, u.senha_hash from gn_usuarios u
     where lower(u.nome) = lower(p_nome) and u.ativo = true
  )
  select array_agg(c.id) into v_ids from c
   where c.senha_hash = extensions.crypt(p_senha, c.senha_hash);

  return query
    select u.id, u.nome, u.cargo, u.loja, u.permissoes, u.senha_alterada_em
      from gn_usuarios u where u.id = any(coalesce(v_ids, '{}'));

  -- FOUND lido na hora: o INSERT abaixo mexe nele.
  v_ok := found;

  if v_ok then
    begin
      insert into gn_login_acessos (usuario_id, nome, cargo, loja, app)
      select u.id, u.nome, u.cargo, u.loja, p_app
        from gn_usuarios u where u.id = any(v_ids);
    exception when others then null;
    end;
    return;
  end if;

  select bool_or(u.ativo) into v_ativo
  from gn_usuarios u where lower(u.nome) = lower(p_nome);

  insert into gn_login_tentativas (nome, motivo, app)
  values (
    p_nome,
    case
      when v_ativo is null then 'usuario_nao_encontrado'
      when not v_ativo then 'usuario_inativo'
      else 'senha_incorreta'
    end,
    p_app
  );
end;
$function$;

create or replace function public.gn_sessao_abrir(p_nome text, p_senha text, p_app text default null::text)
 returns table(token uuid, id integer, nome text, cargo text, loja text, permissoes jsonb, senha_alterada_em timestamp with time zone)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_ativo boolean; v_ids integer[];
begin
  with c as materialized (
    select g.id, g.senha_hash from gn_usuarios g
     where lower(g.nome) = lower(p_nome) and g.ativo = true
  )
  select array_agg(c.id) into v_ids from c
   where c.senha_hash = extensions.crypt(p_senha, c.senha_hash);

  return query
    with u as (
      select g.id, g.nome, g.cargo, g.loja, g.permissoes, g.senha_alterada_em
        from gn_usuarios g where g.id = any(coalesce(v_ids, '{}'))
    ), s as (
      insert into gn_sessoes (usuario_id, app) select u.id, p_app from u
      returning gn_sessoes.token, gn_sessoes.usuario_id
    )
    select s.token, u.id, u.nome, u.cargo, u.loja, u.permissoes, u.senha_alterada_em
      from u join s on s.usuario_id = u.id;
  if found then return; end if;

  select bool_or(g.ativo) into v_ativo from gn_usuarios g where lower(g.nome) = lower(p_nome);
  insert into gn_login_tentativas (nome, motivo, app)
  values (p_nome,
          case when v_ativo is null then 'usuario_nao_encontrado'
               when not v_ativo then 'usuario_inativo'
               else 'senha_incorreta' end,
          coalesce(p_app, 'sessao'));
end $function$;

create or replace function public._gn_estoque_autorizador(p_nome text, p_senha text)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_nome text;
begin
  with c as materialized (
    select u.nome, u.senha_hash from gn_usuarios u
     where lower(u.nome) = lower(btrim(p_nome)) and u.ativo = true and lower(u.cargo) = 'mestre'
  )
  select c.nome into v_nome from c
   where c.senha_hash = extensions.crypt(p_senha, c.senha_hash)
   limit 1;
  if v_nome is null then raise exception 'Nome ou senha inválidos, ou sem permissão (só mestre).'; end if;
  return v_nome;
end $function$;

-- Duplicado = outro usuário ativo com o mesmo nome e a mesma senha (o login ficaria
-- ambíguo). Com senha nova informada, confere pelo hash. Editando sem trocar a senha,
-- usa o texto legível enquanto ele existir (até a fase B).
create or replace function public.existe_login_duplicado(p_nome text, p_senha text, p_excluir_id integer default null::integer)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_senha text;
begin
  v_senha := nullif(p_senha, '');
  if v_senha is null and p_excluir_id is not null then
    select senha into v_senha from gn_usuarios where id = p_excluir_id;
  end if;
  if v_senha is null then
    return false;
  end if;
  return exists (
    with c as materialized (
      select u.senha_hash from gn_usuarios u
       where lower(u.nome) = lower(p_nome) and u.ativo = true
         and (p_excluir_id is null or u.id <> p_excluir_id)
    )
    select 1 from c where c.senha_hash = extensions.crypt(v_senha, c.senha_hash)
  );
end;
$function$;
