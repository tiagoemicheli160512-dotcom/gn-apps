-- Senha com pelo menos 6 caracteres (pedido do Tiago em 17/12/2026).
--
-- • Senha nova (criada ou trocada pelo mestre no app Usuários / aba Usuários do Lojas,
--   ou pela própria pessoa em Home › Trocar login e senha) precisa ter 6 ou mais
--   caracteres. O banco recusa a curta, além de as telas avisarem antes.
-- • Quem já tem senha curta continua entrando normalmente. Ao abrir os apps, vê um aviso
--   para trocar até 18/01/2027 (o prazo fica nas telas). Depois do prazo, nada é
--   bloqueado automaticamente: isso fica para o Tiago decidir.
-- • A marca senha_curta também é criada na fase B das senhas (20261214120000), que precisa
--   dela antes de apagar o texto. As duas migrações aceitam rodar em qualquer ordem.
-- • A chave pública não lê senha_curta: só a própria pessoa descobre, pelo crachá
--   (gn_minha_senha_curta), que a senha dela é curta.

alter table public.gn_usuarios add column if not exists senha_curta boolean not null default false;
update public.gn_usuarios set senha_curta = (length(senha) < 6) where senha is not null;

create or replace function public._gn_usuarios_senha_curta()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if new.senha is not null then
    new.senha_curta := length(new.senha) < 6;
  end if;
  return new;
end $function$;
revoke execute on function public._gn_usuarios_senha_curta() from public, anon, authenticated;
drop trigger if exists gn_usuarios_senha_curta on public.gn_usuarios;
create trigger gn_usuarios_senha_curta
  before insert or update on public.gn_usuarios
  for each row execute function public._gn_usuarios_senha_curta();

-- A própria pessoa pergunta, com o crachá, se a senha dela é curta (para o aviso).
create or replace function public.gn_minha_senha_curta(p_token uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_quem gn_usuarios;
begin
  v_quem := _gn_sessao_usuario(p_token);
  return coalesce(v_quem.senha_curta, false);
end $function$;
revoke execute on function public.gn_minha_senha_curta(uuid) from public;
grant execute on function public.gn_minha_senha_curta(uuid) to anon, authenticated;

create or replace function public.gn_usuario_salvar(p_token uuid, p_id integer, p_dados jsonb)
 returns table(id integer, nome text, cargo text, loja text, ativo boolean, criado_em timestamp with time zone, atualizado_em timestamp with time zone, permissoes jsonb, senha_alterada_em timestamp with time zone)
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
  if v_senha is not null and length(v_senha) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres.' using errcode = '22023';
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

create or replace function public.gn_usuario_minha_conta(p_token uuid, p_nome text, p_senha text)
 returns table(id integer, nome text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_quem gn_usuarios; v_campos text[] := '{}';
begin
  v_quem := _gn_sessao_usuario(p_token);
  if nullif(p_senha, '') is not null and length(p_senha) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres.' using errcode = '22023';
  end if;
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
