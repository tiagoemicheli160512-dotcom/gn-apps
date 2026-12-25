-- Lembrete das 22h30 do Check-list. Num Postgres DESCARTÁVEL: foco_base.sql, lembrete_chk_base.sql,
-- as migrações 20261223200000 (sem as 2 linhas create extension), 20261223210000 e 20261223220000, e este arquivo.
\set ON_ERROR_STOP on
create function falha(q text) returns text language plpgsql as $$ begin execute q; return 'PASSOU'; exception when others then return sqlerrm; end $$;
create function ck(n text, b boolean) returns void language plpgsql as $$ begin if b is distinct from true then raise exception 'FALHOU: %', n; end if; raise notice 'ok %', n; end $$;
create function sub(e text) returns jsonb language sql as $$ select jsonb_build_object('endpoint', e, 'keys', jsonb_build_object('p256dh', repeat('A', 87), 'auth', repeat('B', 22))) $$;
create function tk(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
insert into gn_usuarios values (6,'Rê','gerente','RANCHO',true),(7,'Sá','sub_gerente','SÃO GONÇALO',true),(8,'Gê','gerente','NOVA AMERICA',true);
insert into gn_sessoes values (tk(6),6,now()+interval '1 day',null,null),(tk(7),7,now()+interval '1 day',null,null),(tk(8),8,now()+interval '1 day',null,null);
grant execute on function falha(text), ck(text,boolean), sub(text), tk(int) to anon, service_role;
\set f '''https://fcm.googleapis.com/fcm/send/'''

-- 0) sem chave de envio ninguém se inscreve; a função cria a chave e só ela lê a parte privada
set role anon;
select ck('sem chave: pública vazia e ninguém entra', gn_push_chave_publica() is null and falha('select gn_push_lembrete_inscrever(tk(1), sub(''https://fcm.googleapis.com/x''), ''PUB'')') like 'Chave%');
select ck('anon não lê nem grava a chave', falha('select * from gn_push_chave') like 'permission denied%' and falha('insert into gn_push_chave values (1,''a'',''b'')') like 'permission denied%');
set role service_role;
insert into gn_push_chave (id, publica, privada) values (1,'PUB','PRIV');
select ck('uma chave só, e a função não troca', falha('insert into gn_push_chave values (1,''a'',''b'')') like 'duplicate%' and falha('insert into gn_push_chave values (2,''a'',''b'')') like '%check%' and falha('update gn_push_chave set publica=''x''') like 'permission denied%' and (select privada='PRIV' from gn_push_chave));
set role anon; select ck('o app só vê a pública', gn_push_chave_publica()='PUB'); reset role;
-- 1) a chave pública não lê nem grava nada, nem dispara
set role anon;
select ck('anon não lê aparelhos', falha('select * from gn_push_lembrete_aparelhos') like 'permission denied%'), ck('anon não lê fila', falha('select * from gn_push_fila') like 'permission denied%'),
       ck('anon não grava', falha('insert into gn_push_lembrete_aparelhos values (''x'',''{}'',1)') like 'permission denied%'),
       ck('anon não dispara', falha('select gn_chk_lembrete_disparar()') like 'permission denied%'), ck('anon não monta fila', falha('select _gn_chk_lembrete_fila(now())') like 'permission denied%');
-- 2) inscrição
select ck('gerente inscreve', gn_push_lembrete_inscrever(tk(1), sub(:f||'ana'), 'PUB')), ck('sub inscreve', gn_push_lembrete_inscrever(tk(2), sub(:f||'bia'), 'PUB')),
       ck('Bangu, São Gonçalo, Rancho e Nova América', gn_push_lembrete_inscrever(tk(4), sub(:f||'cris'), 'PUB') and gn_push_lembrete_inscrever(tk(7), sub('https://web.push.apple.com/sa'), 'PUB') and gn_push_lembrete_inscrever(tk(6), sub(:f||'re'), 'PUB') and gn_push_lembrete_inscrever(tk(8), sub(:f||'ge'), 'PUB'));
select ck('chave antiga: recusa', falha('select gn_push_lembrete_inscrever(tk(1), sub(''https://fcm.googleapis.com/x''), ''VELHA'')') like 'Chave%'),
       ck('mestre registra (teste), caixa não', gn_push_lembrete_inscrever(tk(3), sub(:f||'dono'), 'PUB') and not gn_push_lembrete_inscrever(tk(5), sub(:f||'ze'), 'PUB')),
       ck('crachá vencido ou inventado: recusa', falha('select gn_push_lembrete_inscrever(tk(9), sub(''https://fcm.googleapis.com/x''), ''PUB'')') like 'Sessão expirada%' and falha('select gn_push_lembrete_inscrever(gen_random_uuid(), sub(''https://fcm.googleapis.com/x''), ''PUB'')') like 'Sessão expirada%'),
       ck('endereço fora dos serviços de push: recusa', falha('select gn_push_lembrete_inscrever(tk(1), sub(''https://exemplo.com/x''), ''PUB'')') like 'Inscrição%' and falha('select gn_push_lembrete_inscrever(tk(1), sub(''http://fcm.googleapis.com/x''), ''PUB'')') like 'Inscrição%' and falha('select gn_push_lembrete_inscrever(tk(1), sub(''https://fcm.googleapis.com.mau.com/x''), ''PUB'')') like 'Inscrição%' and falha('select gn_push_lembrete_inscrever(tk(1), null, ''PUB'')') like 'Inscrição%');
reset role;
select ck('7 aparelhos', count(*)=7) from gn_push_lembrete_aparelhos;
-- caixa entra no aparelho da Bia: ele deixa de receber o lembrete dela; depois a Bia volta
select gn_push_lembrete_inscrever(tk(5), sub(:f||'bia'), 'PUB'); select ck('troca de pessoa no aparelho tira a anterior', not exists (select 1 from gn_push_lembrete_aparelhos where endpoint like '%bia')); select gn_push_lembrete_inscrever(tk(2), sub(:f||'bia'), 'PUB');
do $$ begin for i in 1..7 loop perform gn_push_lembrete_inscrever(tk(4), sub('https://fcm.googleapis.com/c'||i), 'PUB'); end loop; end $$;
select ck('no máximo 5 por pessoa', count(*)=5) from gn_push_lembrete_aparelhos where usuario_id=4;
delete from gn_push_lembrete_aparelhos where usuario_id=4; select gn_push_lembrete_inscrever(tk(4), sub(:f||'cris'), 'PUB');

-- 3) a fila de 23/12 às 22h30 de Brasília (01h30 UTC do dia 24)
\set h '''2026-12-24 01:30:05+00''::timestamptz'
insert into checklist_diario (data_operacao, loja, dia_fechado_em) values ('2026-12-23','Pedreira',null),('2026-12-23','Bangu','2026-12-24 01:20+00'),('2026-12-23','São Gonçalo',null),('2026-12-23','Rancho',null),('2026-12-23','Nova América',null),('2026-12-22','Bangu',null),('2026-12-24','Bangu',null),('2026-12-23','Maglia',null);
insert into gn_presenca_loja values (1,'Ana','PEDREIRA','2026-12-23','14:00','23:00'),(4,'Cris','BANGU','2026-12-23','14:00','23:00'),(7,'Sá','SÃO GONÇALO','2026-12-23','16:00','00:24'),(6,'Rê','RANCHO','2026-12-23','14:00','23:00'),(8,'Gê','NOVA AMERICA','2026-12-23','14:00','23:00'),(2,'Bia','PEDREIRA','2026-12-22','14:00','23:00'),(3,'Dono','PEDREIRA','2026-12-23','08:00','23:59');
insert into gn_lojas_fechadas values ('2026-12-23','nova_iguacu'),('2026-12-25','*');
insert into gn_lojas_status values ('nova_america', false);
select ck('antes das 22h30 e depois da meia-noite não faz nada', _gn_chk_lembrete_fila('2026-12-24 01:29:59+00') is null and _gn_chk_lembrete_fila('2026-12-24 03:00:00+00') is null and _gn_chk_lembrete_fila('2026-12-23 14:00+00') is null);
-- quem já saiu, quem ainda não entrou e quem não tem horário na escala não recebe
create function turno(e text, s text, h timestamptz) returns text[] language plpgsql as $$ declare v text[]; begin
  update gn_presenca_loja set escala_entrada=e, escala_saida=s where nome='Ana' and data='2026-12-23'; delete from gn_push_fila; perform _gn_chk_lembrete_fila(h);
  select array_agg(nome order by nome) into v from gn_push_fila; delete from gn_push_fila; update gn_presenca_loja set escala_entrada='14:00', escala_saida='23:00' where nome='Ana' and data='2026-12-23'; return v; end $$;
select ck('turno '||coalesce(e,'-')||' a '||coalesce(sa,'-'), (turno(e, sa, :h) = array['Ana','Sá']) = recebe and turno(e, sa, :h) @> array['Sá'])
  from (values ('08:00','17:00',false),('09:36','17:24',false),('14:00','22:00',false),('14:00','22:29',false),('14:00','22:30',true),('14:00','23:00',true),('16:00','00:00',true),('18:00','02:00',true),('23:00','07:00',false),(null,null,false),('','',false),('14:00','folga',false),('00:00','00:00',false),('14:00','14:00',false),('8:00','23:59',true)) t(e,sa,recebe);
begin; select _gn_chk_lembrete_fila(:h) lote \gset
commit;
select ck('só quem está no turno, em loja aberta com o Check-list aberto (mestre nunca)', array_agg(nome order by nome) = array['Ana','Sá']) from gn_push_fila;   -- Bia de folga, Bangu fechou, Rancho fechada no dia, Nova América inativa
select ck('texto', titulo='📋 Check-list ainda aberto: São Gonçalo' and corpo like '%(23/12)%' and url='/gn-checklist.html') from gn_push_fila where nome='Sá';
-- 4) só a função de envio busca e devolve
set role anon;
select ck('anon não pega lote nem grava resultado', falha('select gn_push_lote_pegar(gen_random_uuid())') like 'permission denied%' and falha('select gn_push_lote_resultado(gen_random_uuid(), ''[]'')') like 'permission denied%');
set role service_role;
select ck('lote errado não vê nada', gn_push_lote_pegar(gen_random_uuid())='[]' and gn_push_lote_pegar(null)='[]');
select gn_push_lote_pegar(:'lote') pego \gset
select ck('pega os 2, com aparelho e texto', jsonb_array_length(:'pego')=2 and :'pego'::jsonb->0->'subscription'->>'endpoint' like 'https://%' and :'pego'::jsonb->0->>'tag'='gn-chk23');
select ck('cada linha sai uma vez só', gn_push_lote_pegar(:'lote')='[]');
reset role;
select id ida from gn_push_fila where nome='Ana' \gset
select id ids from gn_push_fila where nome='Sá' \gset
set role service_role;
select ck('resultado com lote errado não muda nada', gn_push_lote_resultado(gen_random_uuid(), jsonb_build_array(jsonb_build_object('id', :ida, 'codigo', 201)))=0);
select ck('resultado', gn_push_lote_resultado(:'lote', jsonb_build_array(jsonb_build_object('id', :ida, 'codigo', 201), jsonb_build_object('id', :ids, 'codigo', 500)))=2);
reset role;
-- 5) 22h40: só o que falhou, uma vez
begin; select ck('22h40 repete só o que falhou', (select _gn_chk_lembrete_fila('2026-12-24 01:40+00')) is not null); commit;
select ck('Ana não recebe de novo', (select status='enviado' and tentativas=1 from gn_push_fila where nome='Ana') and (select status='pendente' from gn_push_fila where nome='Sá') and (select count(*)=2 from gn_push_fila));
select lote l2 from gn_push_fila where nome='Sá' \gset
select ck('pega 1', jsonb_array_length(gn_push_lote_pegar(:'l2'))=1), ck('aparelho que não existe mais', gn_push_lote_resultado(:'l2', jsonb_build_array(jsonb_build_object('id', :ids, 'codigo', 410)))=1);
select ck('sai da lista', not exists (select 1 from gn_push_lembrete_aparelhos where usuario_id=7) and (select count(*)=6 from gn_push_lembrete_aparelhos));
begin; select ck('terceira vez: ninguém', _gn_chk_lembrete_fila('2026-12-24 01:50+00') is null); commit;
-- fechou entre as 22h30 e as 22h40: não repete
update gn_push_fila set status='falhou', codigo=500, tentativas=1 where nome='Ana'; update checklist_diario set dia_fechado_em=now() where loja='Pedreira';
begin; select ck('fechou no meio: não repete', _gn_chk_lembrete_fila('2026-12-24 01:40+00') is null); commit;
-- 6) Natal: ninguém
insert into checklist_diario (data_operacao, loja) values ('2026-12-25','Pedreira'); insert into gn_presenca_loja values (1,'Ana','PEDREIRA','2026-12-25','14:00','23:00');
begin; select ck('loja fechada em toda a rede: ninguém', _gn_chk_lembrete_fila('2026-12-26 01:35+00') is null); commit;
-- 7) lote velho não vale; agendamento e disparo
update gn_push_fila set status='pendente', atualizado_em=now()-interval '16 minutes', lote=tk(1) where nome='Ana'; select ck('lote com mais de 15 min não vale', gn_push_lote_pegar(tk(1))='[]');
select ck('agendado só 22h30 e 22h40 de Brasília', count(*)=1 and bool_and(nome='gn-chk-lembrete-2230' and hora='30,40 1 * * *' and cmd='select public.gn_chk_lembrete_disparar()')) from cron._jobs;
do $$ declare v uuid := gn_chk_lembrete_disparar(); begin perform ck('disparo fora de hora não chama ninguém', (now() at time zone 'America/Sao_Paulo')::time >= '22:30' or (v is null and not exists (select 1 from net._posts))); end $$;
-- com gente na fila, o disparo chama o endereço certo só com o número do lote
create or replace function _gn_chk_lembrete_fila(p_agora timestamptz) returns uuid language sql as $$ select tk(2) $$;
select gn_chk_lembrete_disparar(); select ck('chama a função só com o lote', url='https://ncxttwvpafajnilpjbol.supabase.co/functions/v1/gn-push-lote' and body=jsonb_build_object('lote', tk(2))) from net._posts;
\echo TUDO CERTO
