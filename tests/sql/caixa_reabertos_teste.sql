-- Teste de 20261229200000_caixa_reabertos.sql num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<migração> -f caixa_reabertos_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create table gn_usuarios (nome text, cargo text);
insert into gn_usuarios values ('Chefe', 'mestre'), ('Gerente', 'gerente');
create function _gn_sessao_usuario(t uuid) returns gn_usuarios language sql stable as $$ select * from gn_usuarios where nome = case t when '00000000-0000-0000-0000-00000000000a' then 'Chefe' when '00000000-0000-0000-0000-00000000000b' then 'Gerente' end $$;
create table gn_caixa_fechamento (id uuid primary key, loja text, data date, turno text, status text, total_sistema numeric);
create table gn_caixa_comprovante (id uuid default gen_random_uuid(), fechamento_id uuid, valor numeric);
create table gn_historico (id bigserial, em timestamptz, tabela text, chave text, loja text, op text, quem text, ctx jsonb, mudou jsonb);
\i :mig
\i :mig
create function reabre(f text, q interval) returns void language sql as $$ insert into gn_historico (em, tabela, chave, op, quem, mudou) values (now() - q, 'gn_caixa_fechamento', f, 'U', 'Rita', '[{"p":"gerente","a":null,"d":"Rita"},{"p":"status","a":"FECHADO","d":"ABERTO"}]') $$;
create function apaga(f text, q interval, criado interval, v numeric, t text default 'gn_caixa_comprovante') returns void language sql as $$
  insert into gn_historico (em, tabela, chave, op, quem, ctx, mudou) values (now() - q, t, gen_random_uuid()::text, 'D', 'Ana', jsonb_build_object('fechamento_id', f), jsonb_build_array(jsonb_build_object('p', '', 'a', jsonb_build_object('valor', v, 'criado_em', now() - criado), 'd', null))) $$;
do $$
declare a text := '00000000-0000-0000-0000-000000000001'; b text := '00000000-0000-0000-0000-000000000002'; c text := '00000000-0000-0000-0000-000000000003'; r record; n int; m uuid := '00000000-0000-0000-0000-00000000000a'; t uuid;
begin
  insert into gn_caixa_fechamento values (a::uuid, 'BANGU', '2026-12-28', 'NOITE', 'ABERTO', 500), (b::uuid, 'CAXIAS', '2026-12-28', 'DIA', 'FECHADO', 100), (c::uuid, 'BOULEVARD', '2026-12-28', 'DIA', 'FECHADO', 100);
  insert into gn_caixa_comprovante (fechamento_id, valor) values (a::uuid, 80), (a::uuid, 20.5);
  perform reabre(a, '5 hours'); perform reabre(a, '1 hour');
  for i in 1..5 loop perform apaga(a, '4 hours', '20 hours', 100.1); end loop;
  perform apaga(a, '3 hours', '20 hours', 30, 'gn_caixa_despesa');
  perform apaga(a, '2 hours', '3 hours', 999);        -- relançado e apagado de novo: fora
  perform apaga(a, '6 hours', '20 hours', 999);       -- antes de reabrir: fora
  perform reabre(b, '5 hours'); for i in 1..4 loop perform apaga(b, '4 hours', '20 hours', 10); end loop;   -- só 4
  for i in 1..9 loop perform apaga(c, '4 hours', '20 hours', 10); end loop;                                  -- nunca foi fechado
  select count(*) into n from gn_caixa_reabertos(m); if n <> 1 then raise exception 'quantos: %', n; end if;
  select * into r from gn_caixa_reabertos(m);
  if (r.loja, r.n, r.comprovantes, r.despesas, r.agora, r.sistema, r.reaberto_por, r.apagado_por) is distinct from ('BANGU'::text, 6, 500.5, 30::numeric, 100.5, 500::numeric, 'Rita'::text, 'Ana'::text) then raise exception 'conta: %', r; end if;
  select count(*) into n from gn_caixa_reabertos(m, 7, 4); if n <> 2 then raise exception 'mínimo'; end if;
  update gn_historico set em = em - interval '8 days'; select count(*) into n from gn_caixa_reabertos(m); if n <> 0 then raise exception 'janela'; end if;
  foreach t in array array['00000000-0000-0000-0000-00000000000b', null]::uuid[] loop
    begin perform * from gn_caixa_reabertos(t); raise exception 'entrou'; exception when insufficient_privilege then null; end;
  end loop;
end $$;
select 'TUDO OK';
