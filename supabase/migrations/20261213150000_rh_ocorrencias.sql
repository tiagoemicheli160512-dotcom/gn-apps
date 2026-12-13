-- 👥 RH da loja, parte 2 (13/12/2026): ocorrência por funcionário — atraso e o que a gerência
-- fez (conversa, advertência verbal/escrita, suspensão, elogio). Pedido do dono: "funcionário
-- que chega atrasado [...] o que a gerente tem agido". Aprovado em 13/12 ("Pode seguir para as
-- próximas etapas. E publicar.").
--
-- Só ACRESCENTA: uma tabela nova e três funções. Nenhuma tabela existente muda.
-- A tabela é fechada para a chave pública (RLS sem política + revoke): só se lê e grava pelas
-- funções, que conferem o crachá de sessão (_gn_sessao_usuario, migração 20261211180000):
--   • gerente e sub-gerente: só a própria loja (gn_usuarios.loja);
--   • supervisor e mestre: qualquer loja.
-- Apagar é marcar apagado_em (nunca some): quem registrou, no mesmo dia, ou mestre/supervisor.
-- Texto livre com limite de 500 caracteres. A tela pede para não escrever motivo de saúde.

create table if not exists public.gn_rh_ocorrencias (
  id               bigint generated always as identity primary key,
  loja             text not null,              -- userKey da loja (BANGU, NORTE SHOPPING…)
  funcionario      text not null,              -- nome como está na Escala
  data             date not null,
  tipo             text not null check (tipo in ('atraso','conversa','advertencia_verbal','advertencia_escrita','suspensao','elogio')),
  minutos          integer check (minutos is null or (minutos between 1 and 600)),
  texto            text not null default '' check (char_length(texto) <= 500),
  criado_em        timestamptz not null default now(),
  criado_por_id    integer,
  criado_por_nome  text,
  apagado_em       timestamptz,
  apagado_por_nome text
);
create index if not exists gn_rh_ocorrencias_loja_data_idx on public.gn_rh_ocorrencias (loja, data);
alter table public.gn_rh_ocorrencias enable row level security;
revoke all on public.gn_rh_ocorrencias from anon, authenticated;

-- Quem pode mexer na loja: devolve o usuário ou levanta 42501.
create or replace function public._gn_rh_pode(p_token uuid, p_loja text)
 returns public.gn_usuarios
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_cargo text;
begin
  v_u := _gn_sessao_usuario(p_token);
  v_cargo := lower(coalesce(v_u.cargo, ''));
  if v_cargo in ('mestre', 'supervisor') then return v_u; end if;
  if v_cargo in ('gerente', 'sub_gerente') and upper(btrim(v_u.loja)) = upper(btrim(p_loja)) then return v_u; end if;
  raise exception 'Sem acesso ao RH desta loja.' using errcode = '42501';
end $function$;
revoke all on function public._gn_rh_pode(uuid, text) from public, anon, authenticated;

create or replace function public.gn_rh_ocorrencias_listar(p_token uuid, p_loja text, p_desde date)
 returns table(id bigint, funcionario text, data date, tipo text, minutos integer, texto text,
               criado_em timestamptz, criado_por_nome text, pode_apagar boolean)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_rh_pode(p_token, p_loja);
  return query
    select o.id, o.funcionario, o.data, o.tipo, o.minutos, o.texto, o.criado_em, o.criado_por_nome,
           (lower(v_u.cargo) in ('mestre','supervisor')
             or (o.criado_por_id = v_u.id and o.criado_em > now() - interval '24 hours')) as pode_apagar
      from gn_rh_ocorrencias o
     where upper(o.loja) = upper(btrim(p_loja)) and o.apagado_em is null
       and o.data >= coalesce(p_desde, current_date - 90)
     order by o.data desc, o.id desc
     limit 1000;
end $function$;

create or replace function public.gn_rh_ocorrencia_salvar(p_token uuid, p_loja text, p_funcionario text,
  p_data date, p_tipo text, p_minutos integer, p_texto text)
 returns bigint
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_id bigint; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  v_u := _gn_rh_pode(p_token, p_loja);
  if coalesce(btrim(p_funcionario), '') = '' or char_length(p_funcionario) > 120 then
    raise exception 'Escolha o funcionário.';
  end if;
  if p_data is null or p_data > v_hoje or p_data < v_hoje - 60 then
    raise exception 'A data tem que ser de hoje ou dos últimos 60 dias.';
  end if;
  if p_tipo = 'atraso' and (p_minutos is null or p_minutos < 1) then
    raise exception 'Diga quantos minutos de atraso.';
  end if;
  if p_tipo <> 'atraso' and coalesce(btrim(p_texto), '') = '' then
    raise exception 'Escreva o que aconteceu e o que foi feito.';
  end if;
  insert into gn_rh_ocorrencias (loja, funcionario, data, tipo, minutos, texto, criado_por_id, criado_por_nome)
  values (upper(btrim(p_loja)), btrim(p_funcionario), p_data, p_tipo,
          case when p_tipo = 'atraso' then p_minutos else null end,
          left(coalesce(btrim(p_texto), ''), 500), v_u.id, v_u.nome)
  returning gn_rh_ocorrencias.id into v_id;
  return v_id;
end $function$;

create or replace function public.gn_rh_ocorrencia_apagar(p_token uuid, p_id bigint)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_o gn_rh_ocorrencias;
begin
  select * into v_o from gn_rh_ocorrencias where id = p_id and apagado_em is null;
  if v_o.id is null then raise exception 'Ocorrência não encontrada.'; end if;
  v_u := _gn_rh_pode(p_token, v_o.loja);
  if not (lower(v_u.cargo) in ('mestre','supervisor')
          or (v_o.criado_por_id = v_u.id and v_o.criado_em > now() - interval '24 hours')) then
    raise exception 'Só quem registrou (no mesmo dia) ou a supervisão pode apagar.' using errcode = '42501';
  end if;
  update gn_rh_ocorrencias set apagado_em = now(), apagado_por_nome = v_u.nome where id = p_id;
  return true;
end $function$;

revoke all on function public.gn_rh_ocorrencias_listar(uuid, text, date) from public;
revoke all on function public.gn_rh_ocorrencia_salvar(uuid, text, text, date, text, integer, text) from public;
revoke all on function public.gn_rh_ocorrencia_apagar(uuid, bigint) from public;
grant execute on function public.gn_rh_ocorrencias_listar(uuid, text, date) to anon, authenticated;
grant execute on function public.gn_rh_ocorrencia_salvar(uuid, text, text, date, text, integer, text) to anon, authenticated;
grant execute on function public.gn_rh_ocorrencia_apagar(uuid, bigint) to anon, authenticated;
