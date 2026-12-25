-- Limite de senha errada (25/12/2026): 10 erros do mesmo nome em 15 minutos = espera. Aplicar
-- DEPOIS de o app com o aviso (gn-lojas-config.js, GN429) estar no ar.
create index if not exists gn_login_tentativas_nome_idx on public.gn_login_tentativas (lower(btrim(nome)), criado_em desc);
create index if not exists gn_login_acessos_nome_idx on public.gn_login_acessos (lower(btrim(nome)), criado_em desc);

create or replace function public._gn_login_limite(p_nome text) returns void
language plpgsql stable security definer set search_path to 'public' as $f$
declare v_k text := lower(btrim(p_nome)); v_desde timestamptz; v_n int; v_primeira timestamptz;
begin
  -- Acerto ou senha nova zera a conta.
  v_desde := greatest(now() - interval '15 minutes',
    (select max(a.criado_em) from gn_login_acessos a where lower(btrim(a.nome)) = v_k),
    (select max(u.senha_alterada_em) from gn_usuarios u where u.ativo and lower(btrim(u.nome)) = v_k));
  select count(*), min(criado_em) into v_n, v_primeira from (
    select t.criado_em from gn_login_tentativas t
     where lower(btrim(t.nome)) = v_k and t.motivo = 'senha_incorreta' and t.criado_em > v_desde
     order by t.criado_em desc limit 10) x;
  if v_n >= 10 then
    raise exception 'Muitas senhas erradas para este nome. Espere % minuto(s) ou peça uma senha nova ao mestre.',
      greatest(1, ceil(extract(epoch from v_primeira + interval '15 minutes' - now()) / 60)::int) using errcode = 'GN429';
  end if;
end $f$;
revoke execute on function public._gn_login_limite(text) from public, anon, authenticated;

-- As duas portas de login ganham só a linha da conferência; o resto é o de sempre.
do $do$
declare r record; v_def text;
begin
  for r in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('verificar_login', 'gn_sessao_abrir') loop
    v_def := pg_get_functiondef(r.oid);
    if v_def like '%_gn_login_limite%' then continue; end if;
    v_def := regexp_replace(v_def, E'\\nbegin\\n', E'\nbegin\n  perform _gn_login_limite(p_nome);\n');
    if v_def not like '%_gn_login_limite%' then raise exception 'não achei onde conferir'; end if;
    execute v_def;
  end loop;
end $do$;

-- Autorização do mestre: a recusa desfaz a transação, então o erro é contado numa sequence
-- (setval não é desfeito): janela de 15 min × 1000 + erros. 20 na janela = espera.
create sequence if not exists public.gn_autoriza_erros_seq;
revoke all on sequence public.gn_autoriza_erros_seq from public, anon, authenticated;
create or replace function public._gn_estoque_autorizador(p_nome text, p_senha text) returns text
language plpgsql security definer set search_path to 'public' as $function$
declare v_nome text; v_jan bigint := floor(extract(epoch from clock_timestamp()) / 900)::bigint * 1000; v_ult bigint;
begin
  select last_value into v_ult from gn_autoriza_erros_seq;
  if v_ult >= v_jan + 20 then
    raise exception 'Muitas senhas erradas. Espere 15 minutos e tente de novo.' using errcode = 'GN429';
  end if;
  with c as materialized (
    select u.nome, u.senha_hash from gn_usuarios u
     where lower(u.nome) = lower(btrim(p_nome)) and u.ativo = true and lower(u.cargo) = 'mestre'
  )
  select c.nome into v_nome from c
   where c.senha_hash = extensions.crypt(p_senha, c.senha_hash)
   limit 1;
  if v_nome is null then
    if exists (select 1 from gn_usuarios u where lower(u.nome) = lower(btrim(p_nome)) and u.ativo and lower(u.cargo) = 'mestre') then
      begin perform setval('gn_autoriza_erros_seq', greatest(v_ult, v_jan) + 1); exception when others then null; end;
    end if;
    raise exception 'Nome ou senha inválidos, ou sem permissão (só mestre).';
  end if;
  return v_nome;
end $function$;

-- Dizia a qualquer um se nome + senha existem. A conferência agora é do gn_usuario_salvar.
revoke execute on function public.existe_login_duplicado(text, text, integer) from public, anon, authenticated;
