-- Teste da migração 20270102210000_nota_foto_loja.sql num Postgres descartável (NUNCA no banco da rede).
-- Uso: psql -v ON_ERROR_STOP=1 -v base=<20261228130000> -v cod=<20270102180000> -v mig=<20270102210000> -f nota_foto_loja_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema storage; grant usage on schema storage, public to anon;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (bucket_id text, name text);
alter table storage.objects enable row level security; grant select, insert on storage.objects to anon;
create table gn_usuarios (id int primary key, nome text, cargo text, loja text, ativo boolean default true);
create table gn_sessoes (token uuid, usuario_id int, criado_em timestamptz default now(), expira_em timestamptz default now() + interval '1 day', ultimo_uso timestamptz, revogado_em timestamptz);
insert into gn_usuarios values (1, 'Mestre', 'mestre', 'GERAL'), (2, 'Gerente', 'gerente', 'BANGU'), (3, 'Sub', 'sub_gerente', 'CAXIAS'), (4, 'Estoque', 'estoquista', 'BANGU'),
  (5, 'Caixa', 'caixa', 'BANGU'), (6, 'Garcom', 'garcom', 'BANGU'), (7, 'Maglia', 'gerente', 'MAGLIA'), (8, 'Saiu', 'gerente', 'BANGU'), (9, 'Vencido', 'gerente', 'BANGU');
update gn_usuarios set ativo = false where id = 8;
insert into gn_sessoes (token, usuario_id) select ('00000000-0000-0000-0000-00000000000' || i)::uuid, i from generate_series(1, 9) i;
update gn_sessoes set expira_em = now() - interval '1 minute' where usuario_id = 9;
create function _gn_sessao_usuario(p_token uuid) returns gn_usuarios language plpgsql security definer as $$ declare u gn_usuarios; begin
  select g.* into u from gn_sessoes s join gn_usuarios g on g.id = s.usuario_id where s.token = p_token and s.revogado_em is null and s.expira_em > now();
  if u.id is null then raise exception 'x' using errcode = '28000'; end if; return u; end $$;
create function _gn_conf_lojas() returns table (uk text, slug text, chk text, com text) language sql stable as $$ values ('BANGU','bangu','Bangu','BANGU'), ('CAXIAS','caxias','Caxias','CAXIAS') $$;
\i :base
\i :cod
\i :mig
\i :mig
insert into gn_notas_fotos (id, loja_slug, fornecedor, nota_numero, por, usuario_id, tirada_em, libera_ate) values
  ('10000000-0000-0000-0000-000000000001', 'bangu', 'F', '111222', 'x', '4', now(), now()), ('10000000-0000-0000-0000-000000000002', 'caxias', 'F', '333444', 'x', '3', now(), now());
insert into storage.objects values ('gn-notas', 'bangu/10000000-0000-0000-0000-000000000001.jpg'), ('gn-notas', 'caxias/10000000-0000-0000-0000-000000000002.jpg'), ('outro', 'bangu/x.jpg');
create function pg_temp.ve(i int) returns text language plpgsql as $$ declare r text; begin
  perform set_config('request.headers', case when i = 0 then '{}' else '{"x-gn-cracha":"00000000-0000-0000-0000-00000000000' || i || '"}' end, true);
  set local role anon; select string_agg(split_part(name, '/', 1), ',' order by name) into r from storage.objects; reset role; return coalesce(r, '-'); end $$;
create function pg_temp.lista(i int, s text) returns text language plpgsql as $$ declare r text; begin
  set local role anon; select string_agg(nota_numero, ',') into r from gn_notas_fotos_loja(('00000000-0000-0000-0000-00000000000' || i)::uuid, s); reset role; return coalesce(r, '-');
  exception when insufficient_privilege then return 'NAO'; end $$;
do $$
declare x record;
begin
  for x in select * from (values (0,'-'),(1,'bangu,caxias'),(2,'bangu'),(3,'caxias'),(4,'bangu'),(5,'-'),(6,'-'),(7,'-'),(8,'-'),(9,'-')) v(i, esp) loop
    if pg_temp.ve(x.i) <> x.esp then raise exception 'foto, usuario %: % em vez de %', x.i, pg_temp.ve(x.i), x.esp; end if; end loop;
  raise notice 'OK: cada loja abre só a foto dela; caixa, garçom, bloqueado, vencido e sem crachá, nenhuma';
  for x in select * from (values (1,'bangu','111222'),(1,'caxias','333444'),(2,'bangu','111222'),(2,'caxias','NAO'),(3,'bangu','NAO'),(4,'bangu','111222'),(5,'bangu','NAO'),(7,'bangu','NAO'),(8,'bangu','NAO'),(9,'bangu','NAO'),(2,null,'NAO')) v(i, s, esp) loop
    if pg_temp.lista(x.i, x.s) <> x.esp then raise exception 'lista, usuario % em %: %', x.i, x.s, pg_temp.lista(x.i, x.s); end if; end loop;
  raise notice 'OK: a lista segue a mesma regra';
end $$;
