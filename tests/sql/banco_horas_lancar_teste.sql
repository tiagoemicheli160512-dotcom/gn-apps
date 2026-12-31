-- Teste da migração 20261231220000 num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<a migração> -f banco_horas_lancar_teste.sql <banco vazio em UTF8>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
grant usage on schema public to anon;
create table gn_banco_horas (id bigserial primary key, loja text, mes text, registros jsonb default '[]', created_at timestamptz default now(), updated_at timestamptz default now(), unique (loja, mes));
grant select, insert, update on gn_banco_horas to anon; grant usage on sequence gn_banco_horas_id_seq to anon;
\i :mig
\i :mig
insert into gn_banco_horas (loja, mes, registros) values
  ('A', 'CONFIG', '{"periodo_inicio":"2026-09-26"}'),
  ('A', '2026-12', '[{"nome":"JOSÉ  da-Silva","horas":2,"obs":"velho"},{"nome":"Bia","horas":-1,"obs":"","semBanco":"FERIAS"}]'),
  ('B', '2026-12', '[{"nome":"Bia","horas":9,"obs":""}]');
set role anon;
do $$
declare r jsonb; m jsonb;
  function_ok boolean := true;
begin
  -- troca só a linha da pessoa, mesmo escrita com outro acento, espaço ou hífen; o resto fica igual
  r := gn_banco_lancar('A', '2026-12', '{"nome":"jose da silva","horas":-3.5,"obs":"novo"}');
  assert (r->>'aplicou')::boolean and jsonb_array_length(r->'registros') = 2, r::text;
  assert r->'registros'->0->>'horas' = '-3.5' and r->'registros'->0->>'obs' = 'novo' and r->'registros'->0->>'em' is not null, r::text;
  assert r->'registros'->1 = '{"nome":"Bia","horas":-1,"obs":"","semBanco":"FERIAS"}', r::text;
  -- pessoa nova entra no fim; mês novo é criado
  r := gn_banco_lancar('A', '2026-12', '{"nome":" Caio ","horas":4}');
  assert jsonb_array_length(r->'registros') = 3 and r->'registros'->2->>'nome' = 'Caio', r::text;
  r := gn_banco_lancar('A', '2027-01', '{"nome":"Caio","horas":0,"semBanco":"FERIAS"}');
  assert jsonb_array_length(r->'registros') = 1 and r->'registros'->0->>'semBanco' = 'FERIAS', r::text;
  -- guardado há 1 hora não cobre o que foi lançado agora; o mesmo envio repetido não dobra
  r := gn_banco_lancar('A', '2026-12', '{"nome":"Caio","horas":1}', 3600000);
  assert not (r->>'aplicou')::boolean and r->'registros'->2->>'horas' = '4', r::text;
  r := gn_banco_lancar('A', '2026-12', '{"nome":"Caio","horas":5}'); r := gn_banco_lancar('A', '2026-12', '{"nome":"Caio","horas":5}');
  assert jsonb_array_length(r->'registros') = 3 and r->'registros'->2->>'horas' = '5', r::text;
  -- guardado há 1 hora cobre registro antigo, sem hora
  r := gn_banco_lancar('A', '2026-12', '{"nome":"Bia","horas":2}', 3600000);
  assert (r->>'aplicou')::boolean and r->'registros'->1->>'horas' = '2' and r->'registros'->1->'semBanco' is null, r::text;
  -- outra loja e a CONFIG não mudam
  assert (select registros from gn_banco_horas where loja = 'B') = '[{"nome":"Bia","horas":9,"obs":""}]';
  assert (select registros from gn_banco_horas where mes = 'CONFIG') = '{"periodo_inicio":"2026-09-26"}';
  -- recusas
  foreach m in array array['["A","CONFIG",{"nome":"X","horas":1}]','["A","2026-13",{"nome":"X","horas":1}]','["A","2026-12",{"nome":" ","horas":1}]','["A","2026-12",{"nome":"X","horas":"1"}]','["A","2026-12",{"nome":"X"}]','["","2026-12",{"nome":"X","horas":1}]','["A","2026-12",{"nome":"X","horas":7450}]']::jsonb[] loop
    begin perform gn_banco_lancar(m->>0, m->>1, m->2); function_ok := false; exception when sqlstate '22023' then null; end;
    assert function_ok, 'devia recusar ' || m::text;
  end loop;
  assert (select count(*) from gn_banco_horas) = 4;
end $$;
select 'TUDO OK';
