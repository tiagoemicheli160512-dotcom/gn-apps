-- Notas do Google (22/12/2026). Rodar num Postgres DESCARTÁVEL, nunca no banco da rede:
-- psql -f foco_base.sql; psql -f ../../supabase/migrations/20261222220000_google_notas.sql; psql -f google_notas_teste.sql
\set ON_ERROR_STOP on
insert into gn_usuarios values (6,'Sup','supervisor','GERAL',true); insert into gn_sessoes values ('00000000-0000-0000-0000-000000000006',6,now()+interval '1 day',null,null);
create function falha(q text) returns text language plpgsql as $$ begin execute q; return 'PASSOU'; exception when others then return sqlerrm; end $$;
create function ck(n text, b boolean) returns void language plpgsql as $$ begin if b is distinct from true then raise exception 'FALHOU: %', n; end if; raise notice 'ok %', n; end $$;
grant execute on all functions in schema public to anon; revoke execute on function _gn_sessao_usuario(uuid) from public, anon;
set role anon;
select ck('anon não lê', falha('select * from gn_google_notas') like 'permission denied%'), ck('anon não grava', falha('insert into gn_google_resumos values (current_date,''x'',''x'')') like 'permission denied%'), ck('anon não lê hist', falha('select * from gn_google_notas_hist') like 'permission denied%');
\set hoje '(now() at time zone ''America/Sao_Paulo'')::date'
create temp table l as select gn_google_notas_salvar('00000000-0000-0000-0000-000000000003', :hoje, '[{"loja":"PEDREIRA","nota":4.3,"total":540,"novas":2,"pontos":[{"e":1,"data":null,"texto":"gerente gritou","so":true},{"e":5,"texto":"ótimo","so":false}]},{"loja":"BANGU","nota":4.6,"total":1649,"novas":0}]', 'recado') a;
do $$ declare t text; begin foreach t in array array['1','2','4','5','6','9'] loop perform ck('não grava '||t, falha(format('select gn_google_notas_salvar(''00000000-0000-0000-0000-00000000000%s'', current_date-1, ''[{"loja":"BANGU","nota":1}]'')', t)) <> 'PASSOU'); end loop; end $$;
select ck('gerente só a dela, sem o oculto', r->'notas' @> '[{"loja":"PEDREIRA","ocultas":1}]' and jsonb_array_length(r->'notas')=1 and r::text not like '%gritou%' and r::text not like '%recado%') from gn_google_notas_listar('00000000-0000-0000-0000-000000000001', :hoje-10, :hoje) r;
select ck('supervisor: 2 lojas, sem o oculto', jsonb_array_length(r->'notas')=2 and r::text not like '%gritou%' and r::text not like '%recado%') from gn_google_notas_listar('00000000-0000-0000-0000-000000000006', :hoje-10, :hoje) r;
select ck('mestre vê tudo', r::text like '%gritou%' and r::text like '%recado%') from gn_google_notas_listar('00000000-0000-0000-0000-000000000003', :hoje-10, :hoje) r;
select ck('caixa não lê', falha('select gn_google_notas_listar(''00000000-0000-0000-0000-000000000005'', current_date-1, current_date)') like 'Sem acesso%');
create temp table l2 as select gn_google_notas_salvar('00000000-0000-0000-0000-000000000003', :hoje, '[{"loja":"BANGU","nota":4.5}]') a;
select ck('repetir no dia troca só a que veio', r->'notas' @> '[{"loja":"BANGU","nota":4.5},{"loja":"PEDREIRA","nota":4.3}]' and jsonb_array_length(r->'notas')=2 and r::text like '%recado%') from gn_google_notas_listar('00000000-0000-0000-0000-000000000003', :hoje, :hoje) r;
select ck('desfazer o antigo é recusado', falha(format('select gn_google_notas_desfazer(''00000000-0000-0000-0000-000000000003'', %L)', a)) like 'Já houve%') from l;
select ck('gerente não desfaz', falha(format('select gn_google_notas_desfazer(''00000000-0000-0000-0000-000000000001'', %L)', a)) like 'Só mestre%') from l2;
select ck('desfaz volta 4,6', gn_google_notas_desfazer('00000000-0000-0000-0000-000000000003', a)=1) from l2;
select ck('voltou', r->'notas' @> '[{"loja":"BANGU","nota":4.6,"total":1649}]') from gn_google_notas_listar('00000000-0000-0000-0000-000000000003', :hoje, :hoje) r;
select ck('desfaz o primeiro apaga tudo', gn_google_notas_desfazer('00000000-0000-0000-0000-000000000003', a)=3) from l;
select ck('vazio', r='{"notas":[],"gerais":[]}'::jsonb) from gn_google_notas_listar('00000000-0000-0000-0000-000000000003', :hoje, :hoje) r;
select ck('tudo ou nada', falha('select gn_google_notas_salvar(''00000000-0000-0000-0000-000000000003'', current_date-1, ''[{"loja":"BANGU","nota":4},{"loja":"XX","nota":4}]'')') like 'Loja desconhecida%' and (gn_google_notas_listar('00000000-0000-0000-0000-000000000003', :hoje-3, :hoje)->'notas')='[]');
select ck('nota 7', falha('select gn_google_notas_salvar(''00000000-0000-0000-0000-000000000003'', current_date-1, ''[{"loja":"BANGU","nota":7}]'')')<>'PASSOU'), ck('futuro', falha('select gn_google_notas_salvar(''00000000-0000-0000-0000-000000000003'', current_date+2, ''[{"loja":"BANGU","nota":4}]'')') like 'Dia%');
select ck('Maglia e São Gonçalo gravam', falha('select gn_google_notas_salvar(''00000000-0000-0000-0000-000000000003'', current_date-1, ''[{"loja":"MAGLIA","nota":4.6},{"loja":"SÃO GONÇALO","nota":4.3}]'')')='PASSOU');
