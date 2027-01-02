-- Teste da migração 20270102180000_nota_codigo.sql num Postgres descartável (NUNCA no banco da rede).
-- Uso: psql -v ON_ERROR_STOP=1 -v base=<20261228130000_nota_foto.sql> -v mig=<20270102180000_nota_codigo.sql> -f nota_codigo_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema storage; grant usage on schema storage, public to anon;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (bucket_id text, name text);
alter table storage.objects enable row level security; grant select, insert on storage.objects to anon;
create table gn_usuarios (id int primary key, nome text, cargo text, ativo boolean default true);
create table gn_sessoes (token uuid, usuario_id int, criado_em timestamptz default now(), expira_em timestamptz default now() + interval '1 day', ultimo_uso timestamptz, revogado_em timestamptz);
insert into gn_usuarios values (1, 'Mestre', 'mestre'), (2, 'Estoquista', 'estoquista');
insert into gn_sessoes (token, usuario_id) select ('00000000-0000-0000-0000-00000000000' || i)::uuid, i from generate_series(1, 2) i;
create function _gn_sessao_usuario(p_token uuid) returns gn_usuarios language plpgsql security definer as $$ declare u gn_usuarios; begin
  select g.* into u from gn_sessoes s join gn_usuarios g on g.id = s.usuario_id where s.token = p_token and s.revogado_em is null and s.expira_em > now();
  if u.id is null then raise exception 'x' using errcode = '28000'; end if; return u; end $$;
\i :base
-- uma foto de antes da mudança tem que continuar lá
select gn_nota_foto_registrar('00000000-0000-0000-0000-000000000002', gen_random_uuid(), 'bangu', 'FRIGO', '111222', 1, now(), 'Estoquista');
\i :mig
\i :mig
-- chave válida inventada: completa o dígito de 43 algarismos
create function pg_temp.fecha(c text) returns text language sql as $$ select c || d from generate_series(0, 9) d where _gn_nota_chave_ok(c || d) $$;
do $$
declare m uuid := '00000000-0000-0000-0000-000000000001'; e uuid := '00000000-0000-0000-0000-000000000002'; k text; n int; r record; i int;
begin
  for i in 1..200 loop   -- sempre há exatamente um dígito que fecha
    select count(*) into n from pg_temp.fecha(lpad((random() * 1e15)::bigint::text, 43, '3326011122233300018155001'));
    if n <> 1 then raise exception 'dígito: % opções', n; end if;
  end loop;
  if _gn_nota_chave_ok('123') or _gn_nota_chave_ok(null) or _gn_nota_chave_ok(repeat('a', 44)) then raise exception 'aceitou lixo'; end if;
  raise notice 'OK: o dígito confere';
  -- app antigo: sem p_chave, pelo nome dos parâmetros
  perform gn_nota_foto_registrar(p_token => e, p_id => gen_random_uuid(), p_loja => 'bangu', p_fornecedor => 'FRIGO', p_nota => '5', p_valor => 1, p_tirada => now(), p_por => 'x', p_motivo => null);
  for i in 1..3 loop
    k := pg_temp.fecha('3327011122233300018155001' || lpad((2481630 + i)::text, 9, '0') || '112345678');
    perform gn_nota_foto_registrar(e, gen_random_uuid(), 'bangu', 'FRIGO', (2481630 + i)::text, 1, now(), 'x', null, k);
    perform gn_nota_foto_registrar(e, gen_random_uuid(), 'caxias', 'FRIGO', (2481630 + i)::text, 1, now(), 'x', null, k);
  end loop;
  perform gn_nota_foto_registrar(e, gen_random_uuid(), 'bangu', 'FRIGO', '9', 1, now(), 'x', null, repeat('9', 44));
  select count(*) filter (where chave is not null) c, count(*) t into r from gn_notas_fotos;
  if r.c <> 6 or r.t <> 9 then raise exception 'guardou %', r; end if;
  raise notice 'OK: guarda a chave certa, recusa a errada, app antigo e foto antiga continuam';
  select * into r from gn_nota_cnpj_fornecedores('11222333000181');
  if r.fornecedor <> 'FRIGO' or r.notas <> 3 then raise exception 'cnpj %', r; end if;
  select count(*) into n from gn_nota_cnpj_fornecedores('%'); if n <> 0 then raise exception 'cnpj lixo'; end if;
  select count(*) into n from gn_notas_fotos_listar(m, current_date - 1) l where l.chave is not null; if n <> 6 then raise exception 'lista %', n; end if;
  begin perform * from gn_notas_fotos_listar(e, current_date - 1); raise exception 'X'; exception when invalid_authorization_specification then null; end;
  raise notice 'OK: fornecedor pelo CNPJ (a mesma nota conta uma vez) e a lista só para quem tem o Painel';
end $$;
set role anon;
do $$ begin
  begin perform * from gn_notas_fotos; raise exception 'X'; exception when insufficient_privilege then null; end;
  begin perform _gn_nota_chave_ok('1'); raise exception 'X'; exception when insufficient_privilege then null; end;
  perform * from gn_nota_cnpj_fornecedores('11222333000181');
end $$;
\echo TUDO OK
