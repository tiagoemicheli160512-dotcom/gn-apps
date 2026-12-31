-- Teste da migração 20261228220000_historico_lancamentos.sql num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<as três migrações do histórico, juntas (20261228220000, 20261228230000 e 20261231130000)> -f historico_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
grant usage on schema public to anon;
create table gn_usuarios (nome text, cargo text);
insert into gn_usuarios values ('Chefe', 'mestre'), ('Gerente', 'gerente');
create function _gn_sessao_usuario(t uuid) returns gn_usuarios language sql stable as $$ select * from gn_usuarios where nome = case t when '00000000-0000-0000-0000-00000000000a' then 'Chefe' else 'Gerente' end $$;
create table gn_catalogo (id uuid primary key, produto text);
insert into gn_catalogo values ('00000000-0000-0000-0000-000000000001', 'Coca lata');
create table gn_lojas (loja text primary key, all_data jsonb, log jsonb, updated_at timestamptz, updated_by text, rev bigint default 0);
create table gn_provisoes (id uuid primary key default gen_random_uuid(), catalogo_id uuid, loja_slug text, fornecedor text, status text);
create table gn_recebimentos (id uuid primary key default gen_random_uuid(), provisao_id uuid, qtd_recebida numeric);
create table gn_caixa_fechamento (id uuid primary key default gen_random_uuid(), loja text, data date, turno text, repique numeric, foto_sistema text);
create table gn_caixa_comprovante (id uuid primary key default gen_random_uuid(), fechamento_id uuid, bandeira text, valor numeric);
create table gn_vendidos_diario (loja text, data date, itens jsonb, atualizado_em timestamptz, primary key (loja, data));
grant all on gn_lojas, gn_caixa_comprovante to anon;
\i :mig
\i :mig
select _gn_hist_ligar(true);
select _gn_hist_ligar(true);
do $$
declare d jsonb; n int; h record; f uuid; p uuid; r uuid; c uuid;
begin
  -- a diferença
  if _gn_hist_dif('{"a":1,"b":{"c":2}}', '{"b":{"c":3},"a":1}') <> '[{"p":"b › c","a":2,"d":3}]' then raise exception 'objeto'; end if;
  if _gn_hist_dif('{"e":[{"id":1,"q":1},{"id":2,"q":5}]}', '{"e":[{"id":2,"q":6},{"id":1,"q":1},{"id":3,"q":9}]}') @> '[{"p":"e ›  #2 › q","a":5,"d":6},{"p":"e ›  #3","a":null,"d":{"id":3,"q":9}}]' is not true then raise exception 'lista com id'; end if;
  if jsonb_array_length(_gn_hist_dif('[{"id":1},{"id":2}]', '[{"id":2},{"id":1}]')) <> 0 then raise exception 'ordem não é mudança'; end if;
  if _gn_hist_dif('["a","b","b"]', '["b","a"]') <> '[{"p":"","a":"b","d":null}]' then raise exception 'lista simples'; end if;
  if _gn_hist_dif('{"dias":["P","F","P"]}', '{"dias":["P","P","P"]}') <> '[{"p":"dias › 2º","a":"F","d":"P"}]' then raise exception 'dia da semana'; end if;
  if jsonb_array_length(_gn_hist_dif('[{"id":1,"q":1},{"id":1,"q":2}]', '[{"id":1,"q":1}]')) <> 1 then raise exception 'id repetido'; end if;
  if _gn_hist_dif('{"a":null}', '{}') <> '[{"p":"a","a":null,"d":null}]' then raise exception 'nulo'; end if;

  if _gn_hist_dif('[{"id":1,"insumo":"Coca","nf":"77","qtd":5}]', '[{"id":1,"insumo":"Coca","nf":"77","qtd":6}]')->0->>'p' <> ' › Coca · nota 77 #1 › qtd' then raise exception 'nome do item'; end if;
  -- o que pode ser perda
  for h in select * from (values ('x', '5', '0', true), ('x', '5', '5.5', false), ('x', '100', '40', true), ('x', '100', '60', false), ('x', '"ana"', '""', true), ('x', '"ana"', '"bia"', false), ('x', 'true', 'null', false),
      ('x', '0', 'null', false), ('x', '"0.000"', '0', false), ('x', '{"q":1}', 'null', true), ('x › _contado', '5', '0', false), ('all_data › estIniAll › PAIO', '100', '10', false), ('all_data › estIniAll › PAIO', '100', '0', true), ('x', '"12"', '"3"', true)) v(p, a, b, e) loop
    if _gn_hist_perda('t', jsonb_build_array(jsonb_build_object('p', h.p, 'a', h.a::jsonb, 'd', h.b::jsonb))) <> h.e then raise exception 'perda: %', h; end if;
  end loop;

  -- linha grande: só o pedaço que mudou, com quem
  perform set_config('request.headers', '{"user-agent":"Android"}', true);
  insert into gn_lojas values ('BANGU', '{"entradasAll":{"BANGU|2026-12-28":[{"id":10,"nf":"123","qtd":5},{"id":11,"nf":"124","qtd":2}]},"minAll":{"x":1}}', '[]', now(), 'Ana', 1);
  select count(*) into n from gn_historico; if n <> 0 then raise exception 'linha nova não é anotada'; end if;
  update gn_lojas set all_data = jsonb_set(all_data, '{entradasAll,BANGU|2026-12-28}', '[{"id":10,"nf":"123","qtd":5}]'), updated_by = 'Bia', rev = 2;
  select * into h from gn_historico order by id desc limit 1;
  if h.quem <> 'Bia' or h.loja <> 'BANGU' or h.mudou->0->'a'->>'nf' <> '124' or jsonb_array_length(h.mudou) <> 1 then raise exception 'nota apagada: %', h; end if;
  -- quem salvou: o nome que o app manda vale mais; cabeçalho quebrado não atrapalha; direto no banco, ninguém
  perform set_config('request.headers', json_build_object('user-agent', 'Android', 'x-gn-quem', encode(convert_to('José Ação|gn-lojas', 'UTF8'), 'base64'))::text, true);
  update gn_lojas set all_data = jsonb_set(all_data, '{x}', '1');
  select * into h from gn_historico order by id desc limit 1;
  if h.quem <> 'José Ação' or h.ctx->>'app' <> 'gn-lojas' then raise exception 'quem: %', h; end if;
  perform set_config('request.headers', '{"user-agent":"Android","x-gn-quem":"%%%"}', true);
  update gn_lojas set all_data = jsonb_set(all_data, '{x}', '2');
  select * into h from gn_historico order by id desc limit 1;
  if h.quem <> 'Bia' or h.mudou->0->>'d' <> '2' then raise exception 'cabeçalho quebrado: %', h; end if;
  perform set_config('request.headers', '', true);
  update gn_lojas set all_data = all_data - 'x';
  select * into h from gn_historico order by id desc limit 1;
  if h.quem is not null then raise exception 'direto no banco: %', h; end if;
  perform set_config('request.headers', '{"user-agent":"Android"}', true);
  delete from gn_historico where mudou->0->>'p' = 'x' or mudou->0->>'p' = 'all_data › x';
  update gn_lojas set rev = 3, updated_at = now(), updated_by = 'Caio', log = '[1]';
  select count(*) into n from gn_historico; if n <> 1 then raise exception 'gravação igual foi anotada'; end if;

  -- filhos do caixa e da entrega ganham loja, dia e produto
  insert into gn_caixa_fechamento (loja, data, turno, repique, foto_sistema) values ('BANGU', '2026-12-27', 'NOITE', 100, repeat('x', 9000)) returning id into f;
  insert into gn_caixa_comprovante (fechamento_id, bandeira, valor) values (f, 'Visa', 50.5) returning id into c;
  delete from gn_caixa_comprovante where id = c;
  select * into h from gn_historico order by id desc limit 1;
  if h.op <> 'D' or h.loja <> 'BANGU' or h.ctx->>'turno' <> 'NOITE' or (h.mudou->0->'a'->>'valor')::numeric <> 50.5 then raise exception 'comprovante apagado: %', h; end if;
  update gn_caixa_fechamento set foto_sistema = repeat('y', 9000), repique = 0;
  select * into h from gn_historico order by id desc limit 1;
  if h.mudou::text like '%yyyy%' or not h.mudou @> '[{"p":"repique","a":100,"d":0}]' then raise exception 'foto no histórico: %', left(h.mudou::text, 200); end if;
  insert into gn_provisoes (catalogo_id, loja_slug, fornecedor, status) values ('00000000-0000-0000-0000-000000000001', 'bangu', 'COCA', 'AGUARDANDO') returning id into p;
  insert into gn_recebimentos (provisao_id, qtd_recebida) values (p, 10) returning id into r;
  update gn_recebimentos set qtd_recebida = 100 where id = r;
  insert into gn_vendidos_diario values ('BANGU', '2026-12-27', '[{"n":"Baião","q":5}]', now());
  update gn_vendidos_diario set itens = '[{"n":"Baião","q":50}]';
  select * into h from gn_historico order by id desc limit 1; if h.chave <> 'BANGU|2026-12-27' then raise exception 'chave dos vendidos: %', h.chave; end if;

  -- quem lê
  begin perform * from gn_historico_listar('00000000-0000-0000-0000-00000000000b', now() - interval '1 day', now() + interval '1 day'); raise exception 'gerente leu';
  exception when insufficient_privilege then null; end;
  select count(*) into n from gn_historico_listar('00000000-0000-0000-0000-00000000000a', now() - interval '1 day', now() + interval '1 day', array['BANGU', 'bangu'], null, 'coca');
  if n <> 1 then raise exception 'busca pelo produto: %', n; end if;

  select count(*) into n from gn_historico_listar('00000000-0000-0000-0000-00000000000a', now() - interval '1 day', now() + interval '1 day', p_so_perda => true);
  if n <> 3 then raise exception 'só perda: %', n; end if;

  -- NUNCA impede a gravação
  alter table gn_historico rename to gn_historico_x;
  update gn_caixa_fechamento set repique = 77; select repique into n from gn_caixa_fechamento; if n <> 77 then raise exception 'histórico impediu'; end if;
  alter table gn_historico_x rename to gn_historico;

  -- limpeza e desligar
  update gn_historico set em = now() - interval '91 days' where op = 'D';
  if _gn_hist_limpar() <> 1 then raise exception 'limpeza'; end if;
  select count(*) into n from gn_historico; perform _gn_hist_ligar(false); update gn_caixa_fechamento set repique = 1;
  if (select count(*) from gn_historico) <> n then raise exception 'desligado e anotou'; end if;
  perform _gn_hist_ligar(true);
end $$;
-- a loja (chave pública) grava, é anotada com o aparelho, e não lê nem apaga o histórico
select set_config('request.headers', '{"cf-connecting-ip":"1.2.3.4","user-agent":"Android"}', false);
set role anon;
update gn_lojas set all_data = all_data || '{"minAll":{"x":2}}';
do $$ begin
  begin perform 1 from gn_historico; raise exception 'chave pública leu'; exception when insufficient_privilege then null; end;
  begin delete from gn_historico; raise exception 'chave pública apagou'; exception when insufficient_privilege then null; end;
  begin perform _gn_hist_ligar(false); raise exception 'chave pública desligou'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ declare h record; begin select * into h from gn_historico order by id desc limit 1;
  if h.aparelho not like '% Android' or h.aparelho like '%1.2.3.4%' then raise exception 'aparelho: %', h.aparelho; end if; end $$;
select 'TUDO OK';
