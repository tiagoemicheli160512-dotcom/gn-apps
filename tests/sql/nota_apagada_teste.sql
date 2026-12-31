-- Teste da migração 20261231160000 num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<a migração> -f nota_apagada_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
grant usage on schema public to anon;
create table gn_lojas (loja text primary key, all_data jsonb, rev bigint default 0);
create function gn_rev_mais_um() returns trigger language plpgsql as $$ begin new.rev := coalesce(old.rev, 0) + 1; return new; end $$;
create trigger gn_rev before update on gn_lojas for each row execute function gn_rev_mais_um();
grant select, insert, update on gn_lojas to anon;
\i :mig
\i :mig
set role anon;
do $$
declare velho jsonb := '{"entradasAll":{"A|1":[{"id":"x1","q":1},{"id":"x2","q":2},{"q":9}],"A|2":[{"id":"x1","q":5}]},"estIniAll":{"A|1":{"ARROZ":3}},"outro":1}'; r jsonb;
begin
  insert into gn_lojas values ('A', velho);
  if (select all_data from gn_lojas) <> velho then raise exception 'sem marca não pode mexer'; end if;
  -- apagou x1 na semana 1
  update gn_lojas set all_data = velho || '{"entradasApagadas":{"x1":{"k":"A|1","em":"e","por":"Ana"}}}';
  select all_data into r from gn_lojas;
  if r->'entradasAll'->'A|1' <> '[{"id":"x2","q":2},{"q":9}]' or r->'entradasAll'->'A|2' <> '[{"id":"x1","q":5}]' or r->'estIniAll' <> velho->'estIniAll' or r->>'outro' <> '1' then raise exception 'apagou: %', r; end if;
  -- celular velho regrava a cópia antiga, sem conhecer a marca
  update gn_lojas set all_data = velho || '{"outro":2}';
  select all_data into r from gn_lojas;
  if r->'entradasAll'->'A|1' @> '[{"id":"x1"}]' or r->>'outro' <> '2' or not (r->'entradasApagadas' ? 'x1') then raise exception 'voltou: %', r; end if;
  -- tudo apagado = lista vazia; marca estranha ou linha vazia não impedem a gravação
  update gn_lojas set all_data = '{"entradasAll":{"A|1":[{"id":"x1"}]},"entradasApagadas":{"x1":{"k":"A|1"},"z":7,"w":{"k":"não há"}}}';
  if (select all_data->'entradasAll'->'A|1' from gn_lojas) <> '[]' then raise exception 'lista vazia'; end if;
  update gn_lojas set all_data = '{"entradasAll":5,"entradasApagadas":[1]}';
  if (select all_data->>'entradasAll' from gn_lojas) <> '5' then raise exception 'estranha'; end if;
  insert into gn_lojas values ('B', null); update gn_lojas set all_data = null where loja = 'B'; update gn_lojas set all_data = null where loja = 'A';
  if (select rev from gn_lojas where loja = 'A') <> 5 then raise exception 'rev'; end if;
end $$;
select 'TUDO OK' as resultado;
