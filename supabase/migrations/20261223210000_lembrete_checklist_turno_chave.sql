-- Lembrete do Check-list: só para quem está no turno, às 22h30, e com chave de envio própria (23/12/2026).
--
-- Tiago: "nem sempre a pessoa está no horário de trabalho, pode chegar os avisos sem a pessoa estar
-- trabalhando". A regra de 20261223200000 olhava só a presença do dia: de 09 a 22/12, 138 das 253
-- presenças da gerência eram de quem sai antes das 22h30. Agora vale o horário da escala gravado na
-- presença (entrada já passou, saída ainda não; saída menor que a entrada = vira a noite). Sem
-- horário na escala, não avisa. E sai às 22h30 (antes de a maioria ir embora, às 23h), com 22h40 só
-- para o que falhou.
--
-- Chave: o Vercel nunca teve a VAPID_PRIVATE_KEY, então nada saía. Quem envia passa a ser a Edge
-- Function gn-push-lote, que cria o par sozinha na primeira chamada e guarda aqui, em gn_push_chave,
-- fechada: só ela lê a privada. O app pergunta a pública ao banco (gn_push_chave_publica).
-- Os avisos gerais das 9h e 19h (api/gn-push.js) NÃO usam esta chave e continuam desligados.
--
-- Desligar na hora: select cron.unschedule('gn-chk-lembrete-2230');

create table public.gn_push_chave (
  id        integer primary key default 1 check (id = 1),
  publica   text not null,
  privada   text not null,
  criado_em timestamptz not null default now()
);
alter table public.gn_push_chave enable row level security;
revoke all on public.gn_push_chave from public, anon, authenticated;
grant select, insert on public.gn_push_chave to service_role;

create or replace function public.gn_push_chave_publica()
 returns text
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$ select publica from gn_push_chave $function$;

-- 'HH:MM' em minutos; qualquer outra coisa vira null (e null não avisa ninguém).
create or replace function public._gn_hm(p text)
 returns integer
 language sql
 immutable
as $function$
  select case when btrim(p) ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$'
              then split_part(btrim(p), ':', 1)::int * 60 + split_part(btrim(p), ':', 2)::int end
$function$;

-- Inscrições feitas até aqui usaram a chave antiga, que não envia: saem, e a Home refaz sozinha.
delete from public.gn_push_lembrete_aparelhos;

-- Agora exige que o aparelho tenha sido inscrito com a chave de hoje. O mestre também pode inscrever
-- o celular dele, para teste: quem recebe o lembrete continua sendo só gerente e sub (na fila).
drop function public.gn_push_lembrete_inscrever(uuid, jsonb);
create or replace function public.gn_push_lembrete_inscrever(p_token uuid, p_subscription jsonb, p_chave text)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_e text := p_subscription->>'endpoint';
begin
  v_u := _gn_sessao_usuario(p_token);
  if not (lower(coalesce(v_u.cargo, '')) = 'mestre'
          or (lower(coalesce(v_u.cargo, '')) in ('gerente', 'sub_gerente') and upper(btrim(coalesce(v_u.loja, ''))) not in ('', 'GERAL', 'MAGLIA'))) then
    -- outra pessoa entrou neste aparelho: ele deixa de receber o lembrete do gerente anterior
    if v_e is not null then delete from gn_push_lembrete_aparelhos where endpoint = v_e; end if;
    return false;
  end if;
  if p_chave is distinct from (select publica from gn_push_chave) then raise exception 'Chave de aviso antiga: recarregue o app.'; end if;
  -- Só os serviços de push dos navegadores: a função de envio vai chamar este endereço.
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

-- A fila, igual a antes, mais o turno. De 22h30 até meia-noite de Brasília.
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
  v_min   integer := extract(hour from v_local) * 60 + extract(minute from v_local);
begin
  if v_min < 22 * 60 + 30 then return null; end if;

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
   where exists (select 1 from gn_presenca_loja p
                  where p.data = v_data and p.usuario_id = u.id
                    and _gn_hm(p.escala_entrada) <= v_min
                    and _gn_hm(p.escala_saida) + case when _gn_hm(p.escala_saida) <= _gn_hm(p.escala_entrada) then 1440 else 0 end >= v_min)
  on conflict (tipo, data, endpoint) do nothing;
  if v_n = 0 then get diagnostics v_n = row_count; end if;

  return case when v_n > 0 then v_lote end;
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
      url := 'https://ncxttwvpafajnilpjbol.supabase.co/functions/v1/gn-push-lote',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('lote', v_lote),
      timeout_milliseconds := 30000);
  end if;
  return v_lote;
end $function$;

-- Quem pega o lote e devolve o resultado é só a Edge Function: a chave pública do app não precisa mais.
revoke all on function public.gn_push_lote_pegar(uuid) from public, anon, authenticated;
revoke all on function public.gn_push_lote_resultado(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.gn_push_lote_pegar(uuid) to service_role;
grant execute on function public.gn_push_lote_resultado(uuid, jsonb) to service_role;
revoke all on function public._gn_hm(text) from public, anon, authenticated;
revoke all on function public.gn_push_chave_publica() from public;
grant execute on function public.gn_push_chave_publica() to anon, authenticated;
revoke all on function public.gn_push_lembrete_inscrever(uuid, jsonb, text) from public;
grant execute on function public.gn_push_lembrete_inscrever(uuid, jsonb, text) to anon, authenticated;

-- 22h30 e 22h40 de Brasília (o banco marca hora em UTC).
select cron.unschedule('gn-chk-lembrete-23h');
select cron.schedule('gn-chk-lembrete-2230', '30,40 1 * * *', 'select public.gn_chk_lembrete_disparar()');
