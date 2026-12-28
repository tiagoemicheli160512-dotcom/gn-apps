-- Teste da migração 20261228130000_nota_foto.sql num Postgres descartável (NUNCA no banco da rede:
-- cria usuários e tabelas de mentira). Cria a base, aplica a migração duas vezes e termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<caminho da migração> -f nota_foto_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema storage; grant usage on schema storage, public to anon;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (bucket_id text, name text);
alter table storage.objects enable row level security; grant select, insert on storage.objects to anon;
create table gn_usuarios (id int primary key, nome text, cargo text, ativo boolean default true);
create table gn_sessoes (token uuid, usuario_id int, criado_em timestamptz default now(), expira_em timestamptz default now() + interval '1 day', ultimo_uso timestamptz, revogado_em timestamptz);
insert into gn_usuarios values (1, 'Mestre', 'mestre'), (2, 'Estoquista', 'estoquista'), (3, 'Outro', 'gerente');
insert into gn_sessoes (token, usuario_id) select ('00000000-0000-0000-0000-00000000000' || i)::uuid, i from generate_series(1, 3) i;
create function _gn_sessao_usuario(p_token uuid) returns gn_usuarios language plpgsql security definer as $$ declare u gn_usuarios; begin
  select g.* into u from gn_sessoes s join gn_usuarios g on g.id = s.usuario_id where s.token = p_token and s.revogado_em is null and s.expira_em > now();
  if u.id is null then raise exception 'x' using errcode = '28000'; end if; return u; end $$;
\i :mig
\i :mig
set role anon;
do $$
declare m uuid := '00000000-0000-0000-0000-000000000001'; e uuid := '00000000-0000-0000-0000-000000000002'; g uuid := '00000000-0000-0000-0000-000000000003';
  f uuid := gen_random_uuid(); s uuid := gen_random_uuid(); a text; n int; r record;
begin
  begin perform gn_nota_foto_registrar(gen_random_uuid(), f, 'bangu', 'F', '1', 1, now(), 'x'); raise exception 'X'; exception when invalid_authorization_specification then null; end;
  begin insert into storage.objects values ('gn-notas', 'bangu/inventado.jpg'); raise exception 'X'; exception when insufficient_privilege then null; end;
  begin perform * from gn_notas_fotos; raise exception 'X'; exception when insufficient_privilege then null; end;
  begin perform _gn_nota_foto_pode_ver(m); raise exception 'X'; exception when insufficient_privilege then null; end;
  raise notice 'OK: sem crachá não registra, nome inventado não entra, tabela fechada';
  a := gn_nota_foto_registrar(e, f, 'bangu', 'FRIGORIFICO', '1234567', 10, now() + interval '9 days', 'Estoquista');
  if a <> 'bangu/' || f || '.jpg' or gn_nota_foto_registrar(e, f, 'bangu', 'FRIGORIFICO', '1234567', 10, now(), 'Estoquista') <> a then raise exception 'nome %', a; end if;
  begin perform gn_nota_foto_registrar(g, f, 'bangu', 'F', '1', 1, now(), 'x'); raise exception 'X'; exception when raise_exception then if sqlerrm = 'X' then raise; end if; end;
  insert into storage.objects values ('gn-notas', a);
  if gn_nota_foto_registrar(e, s, 'bangu', 'F', '77777', 5, now(), 'Estoquista', 'Câmera com defeito') is not null then raise exception 'sem foto deu nome'; end if;
  begin insert into storage.objects values ('gn-notas', 'bangu/' || s || '.jpg'); raise exception 'X'; exception when insufficient_privilege then null; end;
  raise notice 'OK: registra, repete sem dobrar, outra pessoa não reabre, sem foto não ganha nome';
  select count(*) into n from storage.objects; if n <> 0 then raise exception 'viu sem crachá'; end if;
  perform set_config('request.headers', json_build_object('x-gn-cracha', e)::text, true);
  select count(*) into n from storage.objects; if n <> 0 then raise exception 'estoquista viu'; end if;
  perform set_config('request.headers', '{"x-gn-cracha":"lixo"}', true);
  select count(*) into n from storage.objects; if n <> 0 then raise exception 'lixo viu'; end if;
  perform set_config('request.headers', json_build_object('x-gn-cracha', m)::text, true);
  select count(*) into n from storage.objects; if n <> 1 then raise exception 'mestre não viu'; end if;
  begin perform * from gn_notas_fotos_listar(e, current_date - 1); raise exception 'X'; exception when invalid_authorization_specification then null; end;
  select count(*) c, count(arquivo) q, count(motivo) t, bool_and(tirada_em <= now()) ok into r from gn_notas_fotos_listar(m, current_date - 1);
  if r.c <> 2 or r.q <> 1 or r.t <> 1 or not r.ok then raise exception 'lista %', r; end if;
  raise notice 'OK: só o crachá de quem tem o Painel vê a foto e a lista';
end $$;
reset role;
update gn_notas_fotos set libera_ate = now() - interval '1 minute';
do $$ begin if gn_nota_foto_aceita((select loja_slug || '/' || id || '.jpg' from gn_notas_fotos where motivo is null)) then raise exception 'passou da hora'; end if; end $$;
\echo TUDO OK
