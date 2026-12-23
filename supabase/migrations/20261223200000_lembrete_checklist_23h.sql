-- Lembrete das 23h do Check-list (23/12/2026). Pedido do Tiago: "avisa no celular o gerente que
-- ainda está com o Check-list aberto". Na semana de 16 a 22/12, 35 dos 70 dias ficaram abertos.
--
-- Caminho: pg_cron (23h e 23h10 de Brasília) → gn_chk_lembrete_disparar() monta a fila → pg_net
-- chama /api/gn-push-lote no Vercel só com o número do lote → o Vercel (que tem a chave de envio)
-- busca o lote, manda e devolve o resultado.
--
-- Quem recebe: gerente e sub da loja com o Check-list do dia aberto que CONFIRMARAM PRESENÇA hoje
-- (gn_presenca_loja) — quem está de folga não é incomodado — e que têm aparelho inscrito.
-- Fora: dia sem Check-list começado, loja fechada no dia, loja inativa e Maglia.
--
-- Só ACRESCENTA: 2 tabelas novas (fechadas à chave pública), funções novas e um agendamento. Não
-- toca em checklist_diario nem em gn_push_subscriptions (os avisos gerais das 9h e 19h continuam
-- indo só para quem já recebia).
-- Desligar na hora: select cron.unschedule('gn-chk-lembrete-23h');

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table public.gn_push_lembrete_aparelhos (
  endpoint      text primary key,
  subscription  jsonb not null,
  usuario_id    integer not null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index on public.gn_push_lembrete_aparelhos (usuario_id);

create table public.gn_push_fila (
  id            bigint generated always as identity primary key,
  lote          uuid not null,
  tipo          text not null,
  data          date not null,
  loja          text not null,
  usuario_id    integer not null,
  nome          text not null,
  endpoint      text not null,
  titulo        text not null,
  corpo         text not null,
  url           text not null default '/gn-home.html',
  status        text not null default 'pendente' check (status in ('pendente', 'enviando', 'enviado', 'falhou')),
  tentativas    integer not null default 0,
  codigo        integer,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (tipo, data, endpoint)          -- nunca dois lembretes do mesmo dia no mesmo aparelho
);
create index on public.gn_push_fila (lote);

alter table public.gn_push_lembrete_aparelhos enable row level security;
alter table public.gn_push_fila enable row level security;
revoke all on public.gn_push_lembrete_aparelhos, public.gn_push_fila from public, anon, authenticated;

-- A Home inscreve o aparelho do gerente logado, com o crachá de sessão. Devolve true se ficou
-- inscrito; outros cargos não entram. O aparelho fica com quem entrou por último nele.
create or replace function public.gn_push_lembrete_inscrever(p_token uuid, p_subscription jsonb)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_e text := p_subscription->>'endpoint';
begin
  v_u := _gn_sessao_usuario(p_token);
  if lower(coalesce(v_u.cargo, '')) not in ('gerente', 'sub_gerente') or upper(btrim(coalesce(v_u.loja, ''))) in ('', 'GERAL', 'MAGLIA') then
    -- outra pessoa entrou neste aparelho: ele deixa de receber o lembrete do gerente anterior
    if v_e is not null then delete from gn_push_lembrete_aparelhos where endpoint = v_e; end if;
    return false;
  end if;
  -- Só os serviços de push dos navegadores: o Vercel vai chamar este endereço.
  if v_e is null or length(v_e) > 1000 or v_e !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
     or length(coalesce(p_subscription#>>'{keys,p256dh}', '')) not between 20 and 200
     or length(coalesce(p_subscription#>>'{keys,auth}', '')) not between 8 and 100 then
    raise exception 'Inscrição de aviso inválida.';
  end if;
  insert into gn_push_lembrete_aparelhos (endpoint, subscription, usuario_id)
  values (v_e, jsonb_build_object('endpoint', v_e, 'keys', jsonb_build_object('p256dh', p_subscription#>>'{keys,p256dh}', 'auth', p_subscription#>>'{keys,auth}')), v_u.id)
  on conflict (endpoint) do update set subscription = excluded.subscription, usuario_id = excluded.usuario_id, atualizado_em = now();
  -- No máximo 5 aparelhos por pessoa: os mais antigos saem.
  delete from gn_push_lembrete_aparelhos a where a.usuario_id = v_u.id and a.endpoint in (
    select endpoint from gn_push_lembrete_aparelhos where usuario_id = v_u.id order by atualizado_em desc, endpoint offset 5);
  return true;
end $function$;

-- Monta a fila do dia e devolve o lote (null = ninguém para avisar). Só entre 23h e meia-noite de
-- Brasília. Chamar de novo não repete quem já recebeu: só tenta outra vez, uma única vez, o que
-- ficou pelo caminho e cuja loja continua aberta.
create or replace function public._gn_chk_lembrete_fila(p_agora timestamptz)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_local timestamp := p_agora at time zone 'America/Sao_Paulo';
  v_data  date := v_local::date;
  v_lote  uuid := gen_random_uuid();
  v_n     integer;
begin
  if extract(hour from v_local) <> 23 then return null; end if;

  create temp table if not exists _chk_abertas (loja text primary key, nome text) on commit drop;
  truncate _chk_abertas;
  insert into _chk_abertas (loja, nome)
  select distinct on (l.loja) l.loja, l.nome
    from (select upper(replace(btrim(c.loja), 'América', 'America')) loja, btrim(c.loja) nome
            from checklist_diario c
           where c.data_operacao = v_data and c.dia_fechado_em is null) l
   -- slug de gn-lojas-config.js: nome sem acento e com _, menos a Rancho, que é nova_iguacu
   cross join lateral (select case when l.loja = 'RANCHO' then 'nova_iguacu'
           else replace(translate(lower(l.loja), 'ãáâàéêíóôõúç', 'aaaaeeiooouc'), ' ', '_') end slug) s
   where l.loja <> 'MAGLIA'
     and not exists (select 1 from gn_lojas_fechadas f where f.data = v_data and f.loja_slug in ('*', s.slug))
     and not exists (select 1 from gn_lojas_status t where t.loja_slug = s.slug and t.ativa = false);

  update gn_push_fila f set lote = v_lote, status = 'pendente', atualizado_em = now()
   where f.tipo = 'chk23' and f.data = v_data and f.status <> 'enviado' and f.tentativas < 2
     and coalesce(f.codigo, 0) not in (404, 410)
     and exists (select 1 from _chk_abertas a where a.loja = f.loja);
  get diagnostics v_n = row_count;

  insert into gn_push_fila (lote, tipo, data, loja, usuario_id, nome, endpoint, titulo, corpo, url)
  select v_lote, 'chk23', v_data, a.loja, u.id, u.nome, i.endpoint,
         '📋 Check-list ainda aberto: ' || a.nome,
         'O Check-list de hoje (' || to_char(v_data, 'DD/MM') || ') não foi fechado. Toque para abrir e fechar antes de sair.',
         '/gn-checklist.html'
    from _chk_abertas a
    join gn_usuarios u on upper(btrim(u.loja)) = a.loja and u.ativo and lower(u.cargo) in ('gerente', 'sub_gerente')
    join gn_push_lembrete_aparelhos i on i.usuario_id = u.id
   where exists (select 1 from gn_presenca_loja p where p.data = v_data and p.usuario_id = u.id)
  on conflict (tipo, data, endpoint) do nothing;
  if v_n = 0 then get diagnostics v_n = row_count; end if;

  return case when v_n > 0 then v_lote end;
end $function$;

-- O Vercel busca o lote. O número do lote é sorteado e só vale por 15 minutos: sem ele, a chave
-- pública não vê nada. Cada linha sai uma vez só.
create or replace function public.gn_push_lote_pegar(p_lote uuid)
 returns jsonb
 language sql
 security definer
 set search_path to 'public'
as $function$
  with pegos as (
    update gn_push_fila f set status = 'enviando', tentativas = tentativas + 1, atualizado_em = now()
     where f.lote = p_lote and f.status = 'pendente' and f.atualizado_em > now() - interval '15 minutes'
    returning f.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'subscription', i.subscription,
           'titulo', p.titulo, 'corpo', p.corpo, 'url', p.url, 'tag', 'gn-' || p.tipo)), '[]'::jsonb)
    from pegos p join gn_push_lembrete_aparelhos i on i.endpoint = p.endpoint;
$function$;

-- Resultado do envio: [{id, codigo}]. 2xx = enviado; 404/410 = aparelho que não existe mais, sai.
create or replace function public.gn_push_lote_resultado(p_lote uuid, p_itens jsonb)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_n integer;
begin
  update gn_push_fila f set codigo = r.codigo, atualizado_em = now(),
         status = case when r.codigo between 200 and 299 then 'enviado' else 'falhou' end
    from jsonb_to_recordset(coalesce(p_itens, '[]'::jsonb)) r(id bigint, codigo integer)
   where f.id = r.id and f.lote = p_lote and f.status = 'enviando';
  get diagnostics v_n = row_count;
  delete from gn_push_lembrete_aparelhos a using gn_push_fila f
   where f.lote = p_lote and f.endpoint = a.endpoint and f.codigo in (404, 410);
  return v_n;
end $function$;

create or replace function public.gn_chk_lembrete_disparar()
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_lote uuid;
begin
  delete from gn_push_fila where criado_em < now() - interval '60 days';
  v_lote := _gn_chk_lembrete_fila(now());
  if v_lote is not null then
    perform net.http_post(
      url := 'https://gn-apps.vercel.app/api/gn-push-lote',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('lote', v_lote),
      timeout_milliseconds := 30000);
  end if;
  return v_lote;
end $function$;

revoke all on function public._gn_chk_lembrete_fila(timestamptz) from public, anon, authenticated;
revoke all on function public.gn_chk_lembrete_disparar() from public, anon, authenticated;
revoke all on function public.gn_push_lembrete_inscrever(uuid, jsonb) from public;
revoke all on function public.gn_push_lote_pegar(uuid) from public;
revoke all on function public.gn_push_lote_resultado(uuid, jsonb) from public;
grant execute on function public.gn_push_lembrete_inscrever(uuid, jsonb) to anon, authenticated;
grant execute on function public.gn_push_lote_pegar(uuid) to anon, authenticated;
grant execute on function public.gn_push_lote_resultado(uuid, jsonb) to anon, authenticated;

-- 23h e 23h10 de Brasília (o banco marca hora em UTC). A segunda é só rede de segurança.
select cron.schedule('gn-chk-lembrete-23h', '0,10 2 * * *', 'select public.gn_chk_lembrete_disparar()');
