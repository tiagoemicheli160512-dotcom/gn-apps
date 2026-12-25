-- Teste da migração 20261225160000_alerta_video.sql num Postgres descartável (NUNCA no banco da rede:
-- cria usuários e tabelas de mentira). Este arquivo cria a base, aplica a migração e termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<caminho da migração> -f alerta_video_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema storage; grant usage on schema storage, public to anon;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (bucket_id text, name text);
alter table storage.objects enable row level security; grant insert on storage.objects to anon;
create table gn_usuarios (id int, nome text, cargo text);
create table gn_alertas_urgentes (id bigserial, loja text, criado_por text, criado_em timestamptz default now(), motivo text, cargos text[]);
create function _gn_alerta_painel(p uuid) returns gn_usuarios language plpgsql as $$ declare u gn_usuarios; begin
  if p <> '00000000-0000-0000-0000-000000000001' then raise exception 'Só mestre' using errcode = '42501'; end if;
  u.nome := 'Mestre'; return u; end $$;
create function gn_alerta_urgente_enviar(p_token uuid, p_lojas text[], p_motivo text, p_cargos text[]) returns integer language sql as 'select 0';
\i :mig
\i :mig
set role anon;
do $$
declare m uuid := '00000000-0000-0000-0000-000000000001'; o uuid := '00000000-0000-0000-0000-000000000002'; a text; n int;
begin
  begin perform gn_alerta_video_novo(o); raise exception 'X'; exception when insufficient_privilege then null; end;
  begin insert into storage.objects values ('gn-videos', 'alertas/inventado.mp4'); raise exception 'X'; exception when insufficient_privilege then null; end;
  raise notice 'OK: sem crachá de mestre não há nome, e nome inventado não entra';
  begin perform * from gn_alertas_videos; raise exception 'X'; exception when insufficient_privilege then null; end;
  a := gn_alerta_video_novo(m);
  if a !~ '^alertas/[0-9a-f-]{36}\.mp4$' then raise exception 'nome %', a; end if;
  begin perform gn_alerta_urgente_enviar(m, array['BANGU'], 'x', null, a); raise exception 'X'; exception when raise_exception then if sqlerrm = 'X' then raise; end if; end;
  raise notice 'OK: alerta com vídeo que não subiu é recusado';
  insert into storage.objects values ('gn-videos', a);
  n := gn_alerta_urgente_enviar(m, array['BANGU','CAXIAS','BANGU'], 'veja', array['gerente'], a);
  if n <> 2 then raise exception 'n %', n; end if;
  n := gn_alerta_urgente_enviar(p_token => m, p_lojas => array['BANGU'], p_motivo => 'sem video', p_cargos => null);
  if n <> 1 then raise exception 'n %', n; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from gn_alertas_urgentes where video is not null and motivo = 'veja') <> 2 then raise exception 'video'; end if;
  if (select count(*) from gn_alertas_urgentes where video is null) <> 1 then raise exception 'sem video'; end if;
  update gn_alertas_videos set criado_em = now() - interval '2 hours';
  if gn_alerta_video_aceita((select arquivo from gn_alertas_videos)) then raise exception 'vencido'; end if;
  raise notice 'OK: com e sem vídeo, e o nome vence em 1 hora';
  raise notice 'TUDO OK';
end $$;
