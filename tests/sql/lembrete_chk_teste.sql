-- Lembrete das 23h do Check-list. Num Postgres DESCARTÁVEL: foco_base.sql, lembrete_chk_base.sql,
-- a migração 20261223200000 (sem as 2 linhas create extension) e este arquivo.
\set ON_ERROR_STOP on
create function falha(q text) returns text language plpgsql as $$ begin execute q; return 'PASSOU'; exception when others then return sqlerrm; end $$;
create function ck(n text, b boolean) returns void language plpgsql as $$ begin if b is distinct from true then raise exception 'FALHOU: %', n; end if; raise notice 'ok %', n; end $$;
create function sub(e text) returns jsonb language sql as $$ select jsonb_build_object('endpoint', e, 'keys', jsonb_build_object('p256dh', repeat('A', 87), 'auth', repeat('B', 22))) $$;
create function tk(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
insert into gn_usuarios values (6,'Rê','gerente','RANCHO',true),(7,'Sá','sub_gerente','SÃO GONÇALO',true),(8,'Gê','gerente','NOVA AMERICA',true);
insert into gn_sessoes values (tk(6),6,now()+interval '1 day',null,null),(tk(7),7,now()+interval '1 day',null,null),(tk(8),8,now()+interval '1 day',null,null);
grant execute on function falha(text), ck(text,boolean), sub(text), tk(int) to anon;
\set f '''https://fcm.googleapis.com/fcm/send/'''

-- 1) a chave pública não lê nem grava nada, nem dispara
set role anon;
select ck('anon não lê aparelhos', falha('select * from gn_push_lembrete_aparelhos') like 'permission denied%'), ck('anon não lê fila', falha('select * from gn_push_fila') like 'permission denied%'),
       ck('anon não grava', falha('insert into gn_push_lembrete_aparelhos values (''x'',''{}'',1)') like 'permission denied%'),
       ck('anon não dispara', falha('select gn_chk_lembrete_disparar()') like 'permission denied%'), ck('anon não monta fila', falha('select _gn_chk_lembrete_fila(now())') like 'permission denied%');
-- 2) inscrição
select ck('gerente inscreve', gn_push_lembrete_inscrever(tk(1), sub(:f||'ana'))), ck('sub inscreve', gn_push_lembrete_inscrever(tk(2), sub(:f||'bia'))),
       ck('Bangu, São Gonçalo, Rancho e Nova América', gn_push_lembrete_inscrever(tk(4), sub(:f||'cris')) and gn_push_lembrete_inscrever(tk(7), sub('https://web.push.apple.com/sa')) and gn_push_lembrete_inscrever(tk(6), sub(:f||'re')) and gn_push_lembrete_inscrever(tk(8), sub(:f||'ge')));
select ck('mestre e caixa não entram', not gn_push_lembrete_inscrever(tk(3), sub(:f||'dono')) and not gn_push_lembrete_inscrever(tk(5), sub(:f||'ze'))),
       ck('crachá vencido ou inventado: recusa', falha('select gn_push_lembrete_inscrever(tk(9), sub(''https://fcm.googleapis.com/x''))') like 'Sessão expirada%' and falha('select gn_push_lembrete_inscrever(gen_random_uuid(), sub(''https://fcm.googleapis.com/x''))') like 'Sessão expirada%'),
       ck('endereço fora dos serviços de push: recusa', falha('select gn_push_lembrete_inscrever(tk(1), sub(''https://exemplo.com/x''))') like 'Inscrição%' and falha('select gn_push_lembrete_inscrever(tk(1), sub(''http://fcm.googleapis.com/x''))') like 'Inscrição%' and falha('select gn_push_lembrete_inscrever(tk(1), sub(''https://fcm.googleapis.com.mau.com/x''))') like 'Inscrição%' and falha('select gn_push_lembrete_inscrever(tk(1), null)') like 'Inscrição%');
reset role;
select ck('6 aparelhos', count(*)=6) from gn_push_lembrete_aparelhos;
-- caixa entra no aparelho da Bia: ele deixa de receber o lembrete dela; depois a Bia volta
select gn_push_lembrete_inscrever(tk(5), sub(:f||'bia')); select ck('troca de pessoa no aparelho tira a anterior', not exists (select 1 from gn_push_lembrete_aparelhos where endpoint like '%bia')); select gn_push_lembrete_inscrever(tk(2), sub(:f||'bia'));
do $$ begin for i in 1..7 loop perform gn_push_lembrete_inscrever(tk(4), sub('https://fcm.googleapis.com/c'||i)); end loop; end $$;
select ck('no máximo 5 por pessoa', count(*)=5) from gn_push_lembrete_aparelhos where usuario_id=4;
delete from gn_push_lembrete_aparelhos where usuario_id=4; select gn_push_lembrete_inscrever(tk(4), sub(:f||'cris'));

-- 3) a fila de 23/12 às 23h de Brasília (02h UTC do dia 24)
\set h '''2026-12-24 02:00:05+00''::timestamptz'
insert into checklist_diario (data_operacao, loja, dia_fechado_em) values ('2026-12-23','Pedreira',null),('2026-12-23','Bangu','2026-12-24 01:30+00'),('2026-12-23','São Gonçalo',null),('2026-12-23','Rancho',null),('2026-12-23','Nova América',null),('2026-12-22','Bangu',null),('2026-12-24','Bangu',null),('2026-12-23','Maglia',null);
insert into gn_presenca_loja values (1,'Ana','PEDREIRA','2026-12-23'),(4,'Cris','BANGU','2026-12-23'),(7,'Sá','SÃO GONÇALO','2026-12-23'),(6,'Rê','RANCHO','2026-12-23'),(8,'Gê','NOVA AMERICA','2026-12-23'),(2,'Bia','PEDREIRA','2026-12-22');
insert into gn_lojas_fechadas values ('2026-12-23','nova_iguacu'),('2026-12-25','*');
insert into gn_lojas_status values ('nova_america', false);
select ck('fora das 23h não faz nada', _gn_chk_lembrete_fila('2026-12-24 01:59:59+00') is null and _gn_chk_lembrete_fila('2026-12-24 03:00:00+00') is null and _gn_chk_lembrete_fila('2026-12-23 14:00+00') is null);
begin; select _gn_chk_lembrete_fila(:h) lote \gset
commit;
select ck('só quem está de serviço, em loja aberta com o Check-list aberto', array_agg(nome order by nome) = array['Ana','Sá']) from gn_push_fila;   -- Bia de folga, Bangu fechou, Rancho fechada no dia, Nova América inativa
select ck('texto', titulo='📋 Check-list ainda aberto: São Gonçalo' and corpo like '%(23/12)%' and url='/gn-checklist.html') from gn_push_fila where nome='Sá';
-- 4) o Vercel busca, manda e devolve
set role anon;
select ck('lote errado não vê nada', gn_push_lote_pegar(gen_random_uuid())='[]' and gn_push_lote_pegar(null)='[]');
select gn_push_lote_pegar(:'lote') pego \gset
select ck('pega os 2, com aparelho e texto', jsonb_array_length(:'pego')=2 and :'pego'::jsonb->0->'subscription'->>'endpoint' like 'https://%' and :'pego'::jsonb->0->>'tag'='gn-chk23');
select ck('cada linha sai uma vez só', gn_push_lote_pegar(:'lote')='[]');
reset role;
select id ida from gn_push_fila where nome='Ana' \gset
select id ids from gn_push_fila where nome='Sá' \gset
set role anon;
select ck('resultado com lote errado não muda nada', gn_push_lote_resultado(gen_random_uuid(), jsonb_build_array(jsonb_build_object('id', :ida, 'codigo', 201)))=0);
select ck('resultado', gn_push_lote_resultado(:'lote', jsonb_build_array(jsonb_build_object('id', :ida, 'codigo', 201), jsonb_build_object('id', :ids, 'codigo', 500)))=2);
reset role;
-- 5) 23h10: só o que falhou, uma vez
begin; select ck('23h10 repete só o que falhou', (select _gn_chk_lembrete_fila('2026-12-24 02:10+00')) is not null); commit;
select ck('Ana não recebe de novo', (select status='enviado' and tentativas=1 from gn_push_fila where nome='Ana') and (select status='pendente' from gn_push_fila where nome='Sá') and (select count(*)=2 from gn_push_fila));
select lote l2 from gn_push_fila where nome='Sá' \gset
select ck('pega 1', jsonb_array_length(gn_push_lote_pegar(:'l2'))=1), ck('aparelho que não existe mais', gn_push_lote_resultado(:'l2', jsonb_build_array(jsonb_build_object('id', :ids, 'codigo', 410)))=1);
select ck('sai da lista', not exists (select 1 from gn_push_lembrete_aparelhos where usuario_id=7) and (select count(*)=5 from gn_push_lembrete_aparelhos));
begin; select ck('terceira vez: ninguém', _gn_chk_lembrete_fila('2026-12-24 02:20+00') is null); commit;
-- fechou entre as 23h e as 23h10: não repete
update gn_push_fila set status='falhou', codigo=500, tentativas=1 where nome='Ana'; update checklist_diario set dia_fechado_em=now() where loja='Pedreira';
begin; select ck('fechou no meio: não repete', _gn_chk_lembrete_fila('2026-12-24 02:10+00') is null); commit;
-- 6) Natal: ninguém
insert into checklist_diario (data_operacao, loja) values ('2026-12-25','Pedreira'); insert into gn_presenca_loja values (1,'Ana','PEDREIRA','2026-12-25');
begin; select ck('loja fechada em toda a rede: ninguém', _gn_chk_lembrete_fila('2026-12-26 02:00+00') is null); commit;
-- 7) lote velho não vale; agendamento e disparo
update gn_push_fila set status='pendente', atualizado_em=now()-interval '16 minutes', lote=tk(1) where nome='Ana'; select ck('lote com mais de 15 min não vale', gn_push_lote_pegar(tk(1))='[]');
select ck('agendado 23h e 23h10 de Brasília', count(*)=1) from cron._jobs where hora='0,10 2 * * *' and cmd='select public.gn_chk_lembrete_disparar()';
do $$ declare v uuid := gn_chk_lembrete_disparar(); begin perform ck('disparo fora de hora não chama o Vercel', extract(hour from now() at time zone 'America/Sao_Paulo')=23 or (v is null and not exists (select 1 from net._posts))); end $$;
-- com gente na fila, o disparo chama o endereço certo só com o número do lote
create or replace function _gn_chk_lembrete_fila(p_agora timestamptz) returns uuid language sql as $$ select tk(2) $$;
select gn_chk_lembrete_disparar(); select ck('chama o Vercel só com o lote', url='https://gn-apps.vercel.app/api/gn-push-lote' and body=jsonb_build_object('lote', tk(2))) from net._posts;
\echo TUDO CERTO
