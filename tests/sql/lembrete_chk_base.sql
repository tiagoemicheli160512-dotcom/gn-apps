-- Rodar depois de foco_base.sql e antes da migração do lembrete, num Postgres DESCARTÁVEL: as
-- tabelas que ela lê e dublês de pg_cron / pg_net (nada sai da máquina; os envios ficam em net._posts).
create schema cron; create schema net; create role service_role bypassrls;
create table cron._jobs (nome text, hora text, cmd text);
create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ insert into cron._jobs values (a,b,c); select 1::bigint $$;
create function cron.unschedule(a text) returns boolean language plpgsql as $$ begin delete from cron._jobs where nome=a; if not found then raise exception 'could not find valid entry for job'; end if; return true; end $$;
create table net._posts (url text, body jsonb);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds integer default 5000) returns bigint language sql as $$ insert into net._posts values (url, body); select 1::bigint $$;
create table checklist_diario (id bigserial, data_operacao date, loja text, dia_fechado_em timestamptz);
create table gn_presenca_loja (usuario_id integer, nome text, loja text, data date, escala_entrada text, escala_saida text);
create table gn_lojas_fechadas (data date, loja_slug text);
create table gn_lojas_status (loja_slug text, ativa boolean);
