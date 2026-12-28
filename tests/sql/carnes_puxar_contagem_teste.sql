-- Teste da migração 20261228170000_carnes_puxar_contagem.sql num Postgres descartável (NUNCA no banco da
-- rede). Aplica a migração duas vezes e termina com "TUDO OK". Dados inventados.
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<caminho da migração> -f carnes_puxar_contagem_teste.sql <banco vazio>
create role anon; create role authenticated;
create table gn_catalogo (id uuid primary key, item_id int, origem_item_id int);
create table gn_contagens_pedido (catalogo_id uuid, loja_slug text, atual numeric, data_contagem date, unique (catalogo_id, loja_slug, data_contagem));
create table checklist_carnes (id bigserial primary key, semana_inicio date, semana_fim date, loja text, carnes jsonb default '{}', rev bigint default 0, unique (semana_inicio, loja));
alter table gn_contagens_pedido enable row level security; alter table checklist_carnes enable row level security;
create policy a on gn_contagens_pedido for all to anon using (true) with check (true);
grant select, insert, update on gn_contagens_pedido, gn_catalogo to anon;
insert into gn_catalogo values ('00000000-0000-0000-0000-000000000207',207,null),('00000000-0000-0000-0000-000000001237',1237,237),('00000000-0000-0000-0000-000000000001',1,null);
\i :mig
\i :mig
create function conta(i text, l text, v numeric, d date) returns void language sql as $$
  insert into gn_contagens_pedido values (('00000000-0000-0000-0000-00000000' || i)::uuid, l, v, d)
  on conflict (catalogo_id, loja_slug, data_contagem) do update set atual = excluded.atual $$;
create function campo(l text, s date, c text) returns text language sql security definer as $$
  select carnes #>> string_to_array(c, '.') from checklist_carnes where loja = l and semana_inicio = s $$;
create function espera(o text, v text, e text) returns void language plpgsql as $$
begin if v is distinct from e then raise exception 'FALHOU %: veio %, esperado %', o, v, e; end if; raise notice 'OK: %', o; end $$;
insert into checklist_carnes (semana_inicio, semana_fim, loja, carnes) values
  ('2026-12-21','2026-12-27','Rancho','{"carne_sol":{"inicial":50,"ter":40,"contagem_final":""},"picanha":{"inicial":9}}'),
  ('2026-12-21','2026-12-27','Caxias','{"carne_sol":{"contagem_final":77,"contagem_finalMestreEm":"x"}}'),
  ('2026-12-28','2027-01-03','Caxias','{"carne_sol":{"inicial":"33.5"}}');
set role anon;
select conta('0207','nova_iguacu',12.5,'2026-12-28'), conta('0001','nova_iguacu',99,'2026-12-28');
reset role;
select espera('abre a semana, sem ninguém abrir tela', campo('Rancho','2026-12-28','carne_sol.inicial'), '12.5'),
       espera('diz de que dia veio', campo('Rancho','2026-12-28','carne_sol.inicialDe'), '2026-12-28'),
       espera('fecha a semana anterior', campo('Rancho','2026-12-21','carne_sol.contagem_final'), '12.5'),
       espera('não mexe no resto da linha', campo('Rancho','2026-12-21','carne_sol.ter') || campo('Rancho','2026-12-21','picanha.inicial'), '409'),
       espera('item que não é carne não entra', (select count(*)::text from checklist_carnes c, jsonb_object_keys(c.carnes) where loja='Rancho' and semana_inicio='2026-12-28'), '1');
select conta('0207','nova_iguacu',13,'2026-12-28');
select espera('contagem corrigida acompanha', campo('Rancho','2026-12-28','carne_sol.inicial') || '/' || campo('Rancho','2026-12-21','carne_sol.contagem_final'), '13/13');
update checklist_carnes set carnes = jsonb_set(carnes, '{carne_sol,inicial}', '20') where loja='Rancho' and semana_inicio='2026-12-28';
select conta('0207','nova_iguacu',14,'2026-12-28');
select espera('número mexido à mão fica', campo('Rancho','2026-12-28','carne_sol.inicial'), '20');
select conta('0207','caxias',77,'2026-12-28'), conta('0207','caxias',10,'2026-12-28');
select espera('o que já estava preenchido e o do mestre ficam', campo('Caxias','2026-12-28','carne_sol.inicial') || '/' || campo('Caxias','2026-12-21','carne_sol.contagem_final'), '33.5/77');
select conta('0207','nova_iguacu',99,'2026-12-29');
select espera('terça não troca a segunda', campo('Rancho','2026-12-21','carne_sol.contagem_final'), '14');
select conta('1237','itaquera',0,'2026-12-29'), conta('1237','guarulhos',5,'2026-12-31'), conta('0207','maglia',5,'2026-12-28');
select espera('SP, terça sem segunda, zero contado', campo('Itaquera','2026-12-28','camarao.inicial') || campo('Itaquera','2026-12-28','camarao.inicialDe'), '02026-12-29'),
       espera('não inventa a semana anterior; quinta e Maglia fora', (select count(*)::text from checklist_carnes), '5');
alter table checklist_carnes rename to sumiu;
set role anon; select conta('0207','bangu',8,'2026-12-28'); reset role;
select espera('com erro nas carnes, a contagem é gravada igual', (select atual::text from gn_contagens_pedido where loja_slug='bangu'), '8'),
       espera('chave pública não chama a função', has_function_privilege('anon','_gn_carnes_puxar(text,uuid,date,numeric,numeric)','execute')::text, 'false');
\echo TUDO OK
