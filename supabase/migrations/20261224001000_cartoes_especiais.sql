-- Cartões especiais (Natal, Ano Novo, Mães, Pais, Crianças…): o mestre envia e o cartão abre em tela
-- cheia, uma vez por pessoa, em qualquer app. Só ACRESCENTA (tabelas e funções novas).
create table if not exists public.gn_cartoes (
  id bigint generated always as identity primary key,
  tema text not null, titulo text not null, mensagem text not null, assinatura text,
  lojas text[] not null, de date not null, ate date not null,
  criado_por text not null, criado_em timestamptz not null default now(),
  encerrado_por text, encerrado_em timestamptz,
  check (ate >= de)
);
create table if not exists public.gn_cartoes_vistos (
  cartao_id bigint not null references public.gn_cartoes(id) on delete cascade,
  usuario_id text not null, usuario text not null, loja text, visto_em timestamptz not null default now(),
  primary key (cartao_id, usuario_id)
);
alter table public.gn_cartoes enable row level security;
alter table public.gn_cartoes_vistos enable row level security;
revoke all on public.gn_cartoes, public.gn_cartoes_vistos from anon, authenticated;

create or replace function public._gn_cartao_mestre(p_token uuid) returns public.gn_usuarios
 language plpgsql security definer set search_path to 'public' as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_sessao_usuario(p_token);
  if lower(coalesce(v_u.cargo, '')) <> 'mestre' then
    raise exception 'Só o mestre envia cartão.' using errcode = '42501';
  end if;
  return v_u;
end $function$;
revoke all on function public._gn_cartao_mestre(uuid) from public, anon, authenticated;

create or replace function public.gn_cartao_enviar(p_token uuid, p_tema text, p_titulo text, p_mensagem text, p_assinatura text, p_lojas text[], p_de date, p_ate date)
 returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare v_u gn_usuarios; v_id bigint; v_l text[]; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  v_u := _gn_cartao_mestre(p_token);
  select array_agg(distinct btrim(x)) into v_l from unnest(coalesce(p_lojas, '{}'::text[])) x where btrim(x) <> '';
  if v_l is null then raise exception 'Escolha quem recebe o cartão.'; end if;
  if btrim(coalesce(p_titulo, '')) = '' or btrim(coalesce(p_mensagem, '')) = '' then raise exception 'Escreva o título e a mensagem.'; end if;
  if length(p_titulo) > 40 or length(p_mensagem) > 420 or length(coalesce(p_assinatura, '')) > 60 then raise exception 'Texto grande demais para o cartão.'; end if;
  if p_de is null or p_ate is null or p_ate < p_de or p_ate < v_hoje or p_ate - p_de > 31 then raise exception 'Confira as datas do cartão.'; end if;
  insert into gn_cartoes (tema, titulo, mensagem, assinatura, lojas, de, ate, criado_por)
  values (coalesce(nullif(btrim(p_tema), ''), 'livre'), btrim(p_titulo), btrim(p_mensagem), nullif(btrim(coalesce(p_assinatura, '')), ''), v_l, p_de, p_ate, v_u.nome)
  returning id into v_id;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes)
  values ('GERAL', v_u.nome, 'CARTAO_ENVIADO', jsonb_build_object('id', v_id, 'titulo', p_titulo, 'lojas', v_l, 'de', p_de, 'ate', p_ate));
  return v_id;
end $function$;

create or replace function public.gn_cartao_encerrar(p_token uuid, p_id bigint)
 returns boolean language plpgsql security definer set search_path to 'public' as $function$
declare v_u gn_usuarios; v_ok boolean;
begin
  v_u := _gn_cartao_mestre(p_token);
  update gn_cartoes set encerrado_por = v_u.nome, encerrado_em = now() where id = p_id and encerrado_em is null;
  v_ok := found;
  if v_ok then
    insert into gn_chk_auditoria (loja, usuario, acao, detalhes) values ('GERAL', v_u.nome, 'CARTAO_ENCERRADO', jsonb_build_object('id', p_id));
  end if;
  return v_ok;
end $function$;

-- O que está no ar hoje (qualquer app lê; não tem dado de pessoa).
create or replace function public.gn_cartoes_ativos()
 returns table (id bigint, tema text, titulo text, mensagem text, assinatura text, lojas text[], ate date)
 language sql stable security definer set search_path to 'public' as $function$
  select c.id, c.tema, c.titulo, c.mensagem, c.assinatura, c.lojas, c.ate from gn_cartoes c
   where c.encerrado_em is null and (now() at time zone 'America/Sao_Paulo')::date between c.de and c.ate
   order by c.id
$function$;

create or replace function public.gn_cartao_visto(p_token uuid, p_id bigint)
 returns boolean language plpgsql security definer set search_path to 'public' as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_sessao_usuario(p_token);
  if not exists (select 1 from gn_cartoes where id = p_id) then return false; end if;
  insert into gn_cartoes_vistos (cartao_id, usuario_id, usuario, loja) values (p_id, v_u.id::text, v_u.nome, v_u.loja)
  on conflict do nothing;
  return true;
end $function$;

-- Os que EU já vi (outro aparelho não mostra de novo).
create or replace function public.gn_cartoes_meus_vistos(p_token uuid)
 returns setof bigint language plpgsql security definer set search_path to 'public' as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_sessao_usuario(p_token);
  return query select v.cartao_id from gn_cartoes_vistos v where v.usuario_id = v_u.id::text;
end $function$;

create or replace function public.gn_cartoes_listar(p_token uuid)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
begin
  perform _gn_cartao_mestre(p_token);
  return coalesce((select jsonb_agg(x order by (x->>'id')::bigint desc) from (
    select to_jsonb(c) || jsonb_build_object(
      'viram', coalesce((select jsonb_agg(jsonb_build_object('nome', v.usuario, 'loja', v.loja) order by v.loja, v.usuario) from gn_cartoes_vistos v where v.cartao_id = c.id), '[]'),
      'faltam', coalesce((select jsonb_agg(jsonb_build_object('nome', u.nome, 'loja', u.loja) order by u.loja, u.nome) from gn_usuarios u
         where u.ativo and u.loja = any (c.lojas) and not exists (select 1 from gn_cartoes_vistos v where v.cartao_id = c.id and v.usuario_id = u.id::text)), '[]')) x
      from (select * from gn_cartoes order by id desc limit 20) c) s), '[]'::jsonb);
end $function$;

revoke all on function public.gn_cartao_enviar(uuid,text,text,text,text,text[],date,date), public.gn_cartao_encerrar(uuid,bigint), public.gn_cartoes_ativos(), public.gn_cartao_visto(uuid,bigint), public.gn_cartoes_meus_vistos(uuid), public.gn_cartoes_listar(uuid) from public;
grant execute on function public.gn_cartao_enviar(uuid,text,text,text,text,text[],date,date), public.gn_cartao_encerrar(uuid,bigint), public.gn_cartoes_ativos(), public.gn_cartao_visto(uuid,bigint), public.gn_cartoes_meus_vistos(uuid), public.gn_cartoes_listar(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
