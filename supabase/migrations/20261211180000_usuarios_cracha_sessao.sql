-- Permissões do banco, parte 1 de 3 (11/12/2026): crachá de sessão + funções que gravam
-- usuário conferindo o crachá. SÓ BANCO, e nada usa isso ainda: as telas continuam
-- gravando direto em gn_usuarios até a parte 2 trocar cada uma. A parte 3 tira da chave
-- pública a gravação direta. A chave pública não muda.
--
-- Por quê: hoje qualquer um com a chave pública (que está em todas as páginas) consegue
-- PATCH em gn_usuarios — trocar senha, cargo ou permissões de qualquer pessoa, ou criar um
-- mestre. O app confere o cargo só na tela; o banco não confere nada.
--
-- Crachá: gn_sessao_abrir(nome, senha) confere como o login e devolve um token (uuid
-- aleatório, 30 dias). As funções de gravação recebem o token, descobrem QUEM está
-- pedindo e aplicam as mesmas regras das telas de hoje:
--   • gn_usuario_salvar          — criar/editar/ativar/bloquear: só cargo mestre
--                                  (app Usuários e a aba Usuários do Lojas já são só mestre)
--   • gn_usuario_minha_conta     — o próprio nome/senha (Home › Trocar login/senha)
--   • gn_usuario_escala_vincular — o próprio vínculo com a escala (Presença)
--   • gn_usuario_mover_loja      — Xadrez do Painel: mestre ou supervisor
--                                  (_podeVerPainelGestao em gn-home.html)
-- Toda gravação fica em gn_usuarios_auditoria (quem, em quem, quais campos — nunca a senha).

create table if not exists public.gn_sessoes (
  token        uuid primary key default gen_random_uuid(),
  usuario_id   integer not null references public.gn_usuarios(id) on delete cascade,
  app          text,
  criado_em    timestamptz not null default now(),
  expira_em    timestamptz not null default now() + interval '30 days',
  ultimo_uso   timestamptz,
  revogado_em  timestamptz
);
create index if not exists gn_sessoes_usuario_idx on public.gn_sessoes (usuario_id);
alter table public.gn_sessoes enable row level security;
revoke all on public.gn_sessoes from anon, authenticated;

create table if not exists public.gn_usuarios_auditoria (
  id          bigint generated always as identity primary key,
  criado_em   timestamptz not null default now(),
  por_id      integer,
  por_nome    text,
  alvo_id     integer,
  acao        text not null,
  campos      text[]
);
alter table public.gn_usuarios_auditoria enable row level security;
revoke all on public.gn_usuarios_auditoria from anon, authenticated;

-- Abre a sessão: mesma conferência do verificar_login (nome exato sem diferenciar
-- maiúscula, senha, ativo). Erro de senha entra em gn_login_tentativas como no login.
create or replace function public.gn_sessao_abrir(p_nome text, p_senha text, p_app text default null)
 returns table(token uuid, id integer, nome text, cargo text, loja text, permissoes jsonb, senha_alterada_em timestamptz)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_ativo boolean;
begin
  return query
    with u as (
      select g.id, g.nome, g.cargo, g.loja, g.permissoes, g.senha_alterada_em
        from gn_usuarios g
       where lower(g.nome) = lower(p_nome) and g.senha = p_senha and g.ativo = true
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

-- Quem está pedindo. Interna: não é chamável pela chave pública.
create or replace function public._gn_sessao_usuario(p_token uuid)
 returns public.gn_usuarios
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios;
begin
  select g.* into v_u
    from gn_sessoes s join gn_usuarios g on g.id = s.usuario_id
   where s.token = p_token and s.revogado_em is null and s.expira_em > now() and g.ativo = true;
  if v_u.id is null then
    raise exception 'Sessão expirada — entre de novo no app.' using errcode = '28000';
  end if;
  update gn_sessoes set ultimo_uso = now() where token = p_token;
  return v_u;
end $function$;
revoke all on function public._gn_sessao_usuario(uuid) from public, anon, authenticated;

-- Criar (p_id nulo) ou editar usuário. Só mestre. Em edição, só mexe nos campos que vierem
-- em p_dados (nome, cargo, loja, permissoes, ativo, senha). Nunca devolve a senha.
create or replace function public.gn_usuario_salvar(p_token uuid, p_id integer, p_dados jsonb)
 returns table(id integer, nome text, cargo text, loja text, ativo boolean, criado_em timestamptz,
               atualizado_em timestamptz, permissoes jsonb, senha_alterada_em timestamptz)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_quem gn_usuarios;
  v_id integer;
  v_campos text[];
  v_senha text := nullif(p_dados->>'senha', '');
begin
  v_quem := _gn_sessao_usuario(p_token);
  if lower(v_quem.cargo) <> 'mestre' then
    raise exception 'Só mestre pode alterar usuários.' using errcode = '42501';
  end if;
  select coalesce(array_agg(k order by k), '{}') into v_campos
    from jsonb_object_keys(coalesce(p_dados, '{}'::jsonb)) k
   where k in ('nome','cargo','loja','permissoes','ativo','senha');

  if p_id is null then
    if v_senha is null then raise exception 'Senha obrigatória para usuário novo.'; end if;
    insert into gn_usuarios (nome, cargo, loja, permissoes, ativo, senha, criado_em, atualizado_em, senha_alterada_em)
    values (btrim(p_dados->>'nome'), p_dados->>'cargo', p_dados->>'loja',
            coalesce(p_dados->'permissoes', '{}'::jsonb),
            coalesce((p_dados->>'ativo')::boolean, true),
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

-- O próprio nome e/ou a própria senha (Home › Trocar login/senha). Vazio = não mexe.
create or replace function public.gn_usuario_minha_conta(p_token uuid, p_nome text, p_senha text)
 returns table(id integer, nome text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_quem gn_usuarios; v_campos text[] := '{}';
begin
  v_quem := _gn_sessao_usuario(p_token);
  if nullif(btrim(p_nome), '') is not null then v_campos := array_append(v_campos, 'nome'); end if;
  if nullif(p_senha, '') is not null then v_campos := array_append(v_campos, 'senha'); end if;
  update gn_usuarios g set
    nome = coalesce(nullif(btrim(p_nome), ''), g.nome),
    senha = coalesce(nullif(p_senha, ''), g.senha),
    senha_alterada_em = case when nullif(p_senha, '') is not null then now() else g.senha_alterada_em end,
    atualizado_em = now()
  where g.id = v_quem.id;
  insert into gn_usuarios_auditoria (por_id, por_nome, alvo_id, acao, campos)
  values (v_quem.id, v_quem.nome, v_quem.id, 'minha_conta', v_campos);
  return query select g.id, g.nome from gn_usuarios g where g.id = v_quem.id;
end $function$;

-- O próprio vínculo com a escala (Presença).
create or replace function public.gn_usuario_escala_vincular(p_token uuid, p_escala_nome text)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_quem gn_usuarios;
begin
  v_quem := _gn_sessao_usuario(p_token);
  update gn_usuarios set escala_nome = p_escala_nome, escala_nome_em = now() where id = v_quem.id;
  insert into gn_usuarios_auditoria (por_id, por_nome, alvo_id, acao, campos)
  values (v_quem.id, v_quem.nome, v_quem.id, 'escala_vincular', array['escala_nome']);
  return true;
end $function$;

-- Xadrez de gerência: muda a loja de uma pessoa. Mestre ou supervisor.
create or replace function public.gn_usuario_mover_loja(p_token uuid, p_usuario_id integer, p_loja text)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_quem gn_usuarios; v_id integer;
begin
  v_quem := _gn_sessao_usuario(p_token);
  if lower(v_quem.cargo) not in ('mestre', 'supervisor') then
    raise exception 'Só mestre ou supervisor movem pessoas entre lojas.' using errcode = '42501';
  end if;
  update gn_usuarios set loja = p_loja where id = p_usuario_id returning id into v_id;
  if v_id is null then raise exception 'Usuário não encontrado.'; end if;
  insert into gn_usuarios_auditoria (por_id, por_nome, alvo_id, acao, campos)
  values (v_quem.id, v_quem.nome, v_id, 'mover_loja', array['loja']);
  return true;
end $function$;
