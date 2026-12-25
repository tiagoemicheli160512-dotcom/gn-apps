-- Cardápio novo loja por loja (23/12/2026). Rodar num Postgres DESCARTÁVEL, nunca no banco da rede:
-- psql -f cardapio_por_loja_teste.sql   (cria a base mínima e aplica as duas migrações)
\set ON_ERROR_STOP on
do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create table gn_vendidos_itens (id text primary key, grupo text, nome text, categoria text, ficha_num int, custo_fator numeric, preco numeric, gramas jsonb default '{}', ativo boolean default true, ordem int, desde date, atualizado_por text, atualizado_em timestamptz);
create table gn_fichas_tecnicas (num int primary key, cardapio jsonb default '[]', motivos jsonb default '[]');
create table gn_backup_ajustes (id bigserial, motivo text, dados jsonb); create table gn_chk_auditoria (id bigserial, loja text, usuario text, acao text, detalhes jsonb);
create table gn_lojas_status (loja_slug text, ativa boolean); insert into gn_lojas_status values ('campo_grande', false);
create function _gn_estoque_autorizador(a text, b text) returns text language plpgsql as $$ begin if b <> 'certa' then raise exception 'Nome ou senha inválidos'; end if; return a; end $$;
\ir ../../supabase/migrations/20261217100000_cardapio_versoes.sql
\ir ../../supabase/migrations/20261223160000_cardapio_por_loja.sql
create function falha(q text) returns text language plpgsql as $$ begin execute q; return 'PASSOU'; exception when others then return sqlerrm; end $$;
create function ck(n text, b boolean) returns void language plpgsql as $$ begin if b is distinct from true then raise exception 'FALHOU: %', n; end if; raise notice 'ok %', n; end $$;
insert into gn_vendidos_itens (id, nome, preco, ficha_num) values ('a','A',100,1),('s','S',47.99,2),('z','Z',5,9);
insert into gn_fichas_tecnicas values (1,'[{"item":"A","preco":100}]','[]'),(2,'[{"item":"S","preco":47.99}]','[]'),(3,'[]','[]');
insert into gn_cardapio_versoes (nome, itens) values ('T','[{"acao":"preco","id":"a","nome":"A","de":100,"para":125,"ficha_num":1},{"acao":"novo","id":"n","nome":"N","para":40,"ficha_num":3},{"acao":"sai","id":"s","nome":"S","ficha_num":2}]');
create function h(n int) returns date language sql as $$ select (now() at time zone 'America/Sao_Paulo')::date - n $$;
create temp table antes as select * from gn_vendidos_itens;
select ck('assinatura antiga (rede inteira) não existe mais', falha('select gn_cardapio_ativar(1,''T'',''certa'',h(0))') like '%does not exist%'),
 ck('senha errada', falha('select gn_cardapio_ativar(1,''T'',''x'',h(0),''BANGU'')') like 'Nome ou senha%'),
 ck('Maglia não', falha('select gn_cardapio_ativar(1,''T'',''certa'',h(0),''MAGLIA'')') like 'Escolha uma loja%'),
 ck('inativa não', falha('select gn_cardapio_ativar(1,''T'',''certa'',h(0),''CAMPO GRANDE'')') like 'Escolha uma loja%'),
 ck('sem loja não', falha('select gn_cardapio_ativar(1,''T'',''certa'',h(0),null)') like 'Escolha uma loja%'),
 ck('futuro não', falha('select gn_cardapio_ativar(1,''T'',''certa'',h(-1),''BANGU'')') like 'O início%'), ck('8 dias não', falha('select gn_cardapio_ativar(1,''T'',''certa'',h(8),''BANGU'')') like 'O início%');
select ck('Bangu vira, faltam 9', gn_cardapio_ativar(1,'T','certa',h(5),'BANGU') @> '{"precos":1,"novos":1,"saem":1,"faltam":9,"todas":false}');
select ck('base intacta: preço, ativo e ate', (select (preco, ativo) = (100::numeric, true) and preco_hist = '[]' from gn_vendidos_itens where id='a') and (select ativo and ate is null from gn_vendidos_itens where id='s'));
select ck('só Bangu tem a entrada, com o preço', por_loja = jsonb_build_object('BANGU', jsonb_build_object('versao',1,'acao','preco','inicio',h(5),'preco',125))) from gn_vendidos_itens where id='a';
select ck('prato novo nasce inativo na base', ativo = false and ate is null and desde is null and por_loja ? 'BANGU' and preco = 40) from gn_vendidos_itens where id='n';
select ck('fichas intactas na transição', cardapio = '[{"item":"A","preco":100}]') from gn_fichas_tecnicas where num=1;
select ck('repetir a loja é recusado', falha('select gn_cardapio_ativar(1,''T'',''certa'',h(0),''BANGU'')') like 'Esta loja já%');
select ck('Caxias vira', gn_cardapio_ativar(1,'T','certa',h(3),'CAXIAS') @> '{"faltam":8}');
select ck('desfaz só Bangu', gn_cardapio_desfazer(1,'T','certa','BANGU') @> '{"devolvidos":3}');
select ck('Caxias continua', (select bool_and(por_loja ? 'CAXIAS' and not por_loja ? 'BANGU') from gn_vendidos_itens where id in ('a','n','s')) and (select status='parcial' and lojas ? 'CAXIAS' and not lojas ? 'BANGU' from gn_cardapio_versoes));
select ck('desfazer loja que não virou', falha('select gn_cardapio_desfazer(1,''T'',''certa'',''ITAQUERA'')') like 'Esta loja não%');
create temp table meio as select id, preco, preco_hist, ativo, ate, desde, por_loja from gn_vendidos_itens;
do $$ declare k text; r jsonb; begin foreach k in array array['BANGU','SÃO GONÇALO','NORTE SHOPPING','BOULEVARD','RANCHO','PEDREIRA','NOVA AMERICA','ITAQUERA','GUARULHOS'] loop r := gn_cardapio_ativar(1,'T','certa', case when k='GUARULHOS' then h(1) else h(2) end, k); perform ck(k||' vira', (r->>'todas')::boolean = (k='GUARULHOS')); end loop; end $$;
select ck('última: base = novo, histórico até a véspera', preco=125 and preco_hist = jsonb_build_array(jsonb_build_object('ate',h(2),'preco',100)) and por_loja->'CAXIAS'->>'fim' = h(2)::text) from gn_vendidos_itens where id='a';
select ck('última: novo ativo', ativo and desde=h(3)) from gn_vendidos_itens where id='n'; select ck('última: o que sai', not ativo and ate=h(2)) from gn_vendidos_itens where id='s';
select ck('fichas viram', (select cardapio->0->>'preco'='125' from gn_fichas_tecnicas where num=1) and (select cardapio='[]' and motivos::text like '%Saiu%' from gn_fichas_tecnicas where num=2) and (select jsonb_array_length(cardapio)=1 from gn_fichas_tecnicas where num=3));
select ck('status ativa', status='ativa' and inicio=h(1)) from gn_cardapio_versoes; select ck('ativar de novo recusado', falha('select gn_cardapio_ativar(1,''T'',''certa'',h(0),''BANGU'')') like '%todas as lojas%');
select ck('desfaz Guarulhos depois de todas', gn_cardapio_desfazer(1,'T','certa','GUARULHOS') @> '{"ok":true}');
select ck('base volta ao antigo e as outras seguem no novo, sem fim', i.preco=m.preco and i.preco_hist=m.preco_hist and i.ativo=m.ativo and i.ate is not distinct from m.ate and i.desde is not distinct from m.desde and not i.por_loja ? 'GUARULHOS' and i.por_loja->'CAXIAS' = m.por_loja->'CAXIAS' and i.por_loja ? 'BANGU') from gn_vendidos_itens i join meio m using (id) where id in ('a','n','s');
select ck('fichas voltam', cardapio='[{"item":"A","preco":100}]') from gn_fichas_tecnicas where num=1;
do $$ declare k text; begin for k in select jsonb_object_keys(lojas) from gn_cardapio_versoes loop perform gn_cardapio_desfazer(1,'T','certa',k); end loop; end $$;
select ck('tudo desfeito = como era', (select status='desfeita' and lojas='{}' from gn_cardapio_versoes) and (select bool_and(i.preco=a.preco and i.ativo=a.ativo and i.por_loja='{}') from gn_vendidos_itens i join antes a using(id)) and (select not ativo and por_loja='{}' from gn_vendidos_itens where id='n'));
select ck('dá pra começar de novo', gn_cardapio_ativar(1,'T','certa',h(0),'BANGU') @> '{"faltam":9}'); select ck('item de fora intacto', preco=5 and por_loja='{}') from gn_vendidos_itens where id='z';
