-- Teste da migração 20261231120000 num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<a migração> -f comissoes_gravar_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
grant usage on schema public to anon;
create table gn_comissoes (loja text primary key, all_data jsonb, updated_at timestamptz, updated_by text, rev bigint default 0);
create function gn_rev_mais_um() returns trigger language plpgsql as $$ begin new.rev := coalesce(old.rev, 0) + 1; return new; end $$;
create trigger gn_rev before update on gn_comissoes for each row execute function gn_rev_mais_um();
alter table gn_comissoes enable row level security;
create policy l on gn_comissoes for select using (true);
create policy g on gn_comissoes for update using (true);
grant select, update on gn_comissoes to anon;
\i :mig
\i :mig
insert into gn_comissoes values ('A', '{"50":{"f":1,"g":2},"51":{"f":2},"52":{"f":3},"folgas_conf":{"51":1}}', null, 'antes', 7), ('B', '{"50":1}', null, 'x', 1), ('N', null, null, null, 0);
set role anon;
do $$
declare r jsonb; l gn_comissoes;
begin
  r := gn_comissoes_gravar('A', 7, '{"51":{"f":9},"53":{"f":4}}', '{52}', 'Ana');
  if r <> '{"ok":true,"rev":8}' then raise exception 'gravou: %', r; end if;
  select * into l from gn_comissoes where loja = 'A';
  if l.all_data <> '{"50":{"f":1,"g":2},"51":{"f":9},"53":{"f":4},"folgas_conf":{"51":1}}' or l.updated_by <> 'Ana' or l.updated_at is null then raise exception 'linha: %', l; end if;
  -- alguém gravou antes: nada muda
  r := gn_comissoes_gravar('A', 7, '{"51":{"f":0}}', '{50}', 'Bia');
  if r <> '{"ok":false,"rev":null}' or (select all_data->'51'->>'f' from gn_comissoes where loja = 'A') <> '9' or not (select all_data ? '50' from gn_comissoes where loja = 'A') then raise exception 'conflito: %', r; end if;
  if (gn_comissoes_gravar('ZZ', 1, '{}'))->>'ok' <> 'false' then raise exception 'loja que não existe'; end if;
  if (select all_data from gn_comissoes where loja = 'B') <> '{"50":1}' then raise exception 'mexeu em outra loja'; end if;
  if (gn_comissoes_gravar('N', 0, '{"1":{"a":1}}'))->>'ok' <> 'true' or (select all_data from gn_comissoes where loja = 'N') <> '{"1":{"a":1}}' then raise exception 'linha vazia'; end if;
  begin perform gn_comissoes_gravar('B', null, '{}'); raise exception 'aceitou sem rev'; exception when invalid_parameter_value then null; end;
  begin perform gn_comissoes_gravar('B', 1, '[1]'); raise exception 'aceitou lista'; exception when invalid_parameter_value then null; end;
  begin perform gn_comissoes_gravar('B', 1, null); raise exception 'aceitou nulo'; exception when invalid_parameter_value then null; end;
end $$;
select 'TUDO OK' as resultado;
