-- Teste da migração 20261229001500_conferencia_cadeias.sql num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<migração> -f conferencia_teste.sql <banco vazio>. Dados inventados.
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create table gn_usuarios (nome text, cargo text);
insert into gn_usuarios values ('Chefe', 'mestre'), ('Gerente', 'gerente');
create function _gn_sessao_usuario(t uuid) returns gn_usuarios language sql stable as $$ select * from gn_usuarios where nome = case t when '00000000-0000-0000-0000-00000000000a' then 'Chefe' else 'Gerente' end $$;
create table gn_lojas_status (loja_slug text, ativa boolean); insert into gn_lojas_status values ('campo_grande', false);
create table gn_chk_auditoria (loja text, usuario text, acao text, detalhes jsonb, criado_em timestamptz default now());
create table gn_caixa_fechamento (id uuid primary key default gen_random_uuid(), loja text, data date, status text, repique numeric, total_sistema numeric);
create table gn_caixa_comprovante (fechamento_id uuid, bandeira text, valor numeric);
create table checklist_diario (id serial, loja text, data_operacao date, venda_salao numeric, venda_delivery numeric, repique numeric);
create table gn_comissoes (loja text, all_data jsonb);
create table gn_repique_calendario (ano int, mes int, dia int, sem_idx smallint, dia_idx smallint);
create table gn_lojas (loja text, all_data jsonb);
create table gn_catalogo (id uuid primary key default gen_random_uuid(), item_id int, origem_item_id int, produto text);
create table gn_provisoes (id uuid primary key default gen_random_uuid(), catalogo_id uuid, loja_slug text, status text);
create table gn_recebimentos (provisao_id uuid, qtd_recebida numeric, valor_recebido numeric, nota_numero text, nota_valor numeric, validado_em timestamptz, chegou_em date);
create table gn_nf_liberacoes_nota (loja_slug text, numero text);
create table checklist_carnes (loja text, semana_inicio date, carnes jsonb);
\ir :mig
insert into gn_repique_calendario select extract(year from d), extract(month from d), extract(day from d), 49 + (d::date - date '2026-12-14') / 7, (d::date - date '2026-12-14') % 7 from generate_series(date '2026-12-14', date '2027-01-03', '1 day') d;
create function cx(p_loja text, p_dia date, p_tot numeric, p_del numeric, p_rep numeric, p_sis numeric, p_status text default 'FECHADO') returns void language sql as $$
  with f as (insert into gn_caixa_fechamento (loja, data, status, repique, total_sistema) values (p_loja, p_dia, p_status, p_rep, p_sis) returning id)
  insert into gn_caixa_comprovante select id, b, v from f, (values ('Pix', p_tot - p_del), ('Online', p_del)) x(b, v) $$;
create function rc(p_slug text, p_item int, p_q numeric, p_v numeric, p_nf text, p_nv numeric, p_em text) returns void language sql as $$
  with p as (insert into gn_provisoes (catalogo_id, loja_slug, status) select id, p_slug, 'RECEBIDO_OK' from gn_catalogo where item_id = p_item returning id)
  insert into gn_recebimentos select id, p_q, p_v, p_nf, p_nv, p_em::timestamptz, null from p $$;
create function pega() returns text language sql as $$ select coalesce(string_agg(loja || ':' || tipo || ':' || ref || ':' || peso, ', ' order by id), '') from gn_conferencia where resolvido_em is null $$;
insert into gn_catalogo (item_id, produto) values (207, 'Carne de Sol'), (209, 'Carne Seca'), (50, 'Batata'), (51, 'Tomate');
insert into gn_comissoes values ('BANGU', '{"50":{"brutos":[0,0,0,0,"100",0,0]}}');

do $$ declare r text; t text; begin
  -- Caixa certinho: nada
  perform cx('BANGU', '2026-12-25', 1000, 200, 100, 1030);
  insert into checklist_diario (loja, data_operacao, venda_salao, venda_delivery, repique) values ('Bangu', '2026-12-25', 700, 200, 100);
  perform _gn_conf_rodar('2026-12-28'); if pega() <> '' then raise exception 'certo virou caso: %', pega(); end if;
  -- sistema acima de 50; aberto não entra; Maglia e inativa fora
  update gn_caixa_fechamento set total_sistema = 900;
  perform cx('CAXIAS', '2026-12-25', 500, 0, 0, 100, 'ABERTO'); perform cx('MAGLIA', '2026-12-25', 500, 0, 0, 100); perform cx('CAMPO GRANDE', '2026-12-25', 500, 0, 0, 100);
  perform _gn_conf_rodar('2026-12-28'); if pega() <> 'BANGU:sistema:2026-12-25:100.00' then raise exception 'sistema: %', pega(); end if;
  -- "está certo" fica escondido até o valor mudar
  if not gn_conferencia_ok('00000000-0000-0000-0000-00000000000a', 'BANGU|caixa|sistema|2026-12-25', true) then raise exception 'ok'; end if;
  perform _gn_conf_rodar('2026-12-28'); if (select ok_por from gn_conferencia) is distinct from 'Chefe' then raise exception 'ok sumiu'; end if;
  update gn_caixa_fechamento set total_sistema = 800 where loja = 'BANGU'; perform _gn_conf_rodar('2026-12-28');
  if (select ok_por from gn_conferencia) is not null then raise exception 'ok devia cair quando o valor muda'; end if;
  -- resolvido some; voltou, abre de novo
  update gn_caixa_fechamento set total_sistema = 1000 where loja = 'BANGU'; perform _gn_conf_rodar('2026-12-28');
  if pega() <> '' or (select count(*) from gn_conferencia where resolvido_em is not null) <> 1 then raise exception 'não resolveu: %', pega(); end if;
  -- repique diferente nas Gorjetas; venda do salão e delivery trocados no Check-list
  update gn_comissoes set all_data = '{"50":{"brutos":[0,0,0,0,94.51,0,0]}}'; update checklist_diario set venda_salao = 900, venda_delivery = 0;
  perform _gn_conf_rodar('2026-12-28'); if pega() <> 'BANGU:checklist:2026-12-25:200.00, BANGU:gorjetas:2026-12-25:5.49' then raise exception 'pontas: %', pega(); end if;
  update gn_comissoes set all_data = '{"50":{"brutos":[0,0,0,0,100,0,0]}}'; update checklist_diario set venda_salao = 700, venda_delivery = 200;

  -- Nota: dobro só quando o valor da nota confirma
  insert into gn_lojas values ('CAXIAS', '{"entradasAll":{"CAXIAS|2026-12-21":[{"nf":"0777","qtd":45,"custoUnit":"10","insumo":"Batata","dataNF":"2026-12-22"},{"nf":"888","qtd":1,"custoUnit":100,"insumo":"Tomate"},{"nf":"999","qtd":2,"custoUnit":50,"insumo":"Tomate"}]}}');
  perform rc('caxias', 50, 45, 450, '777', 450, '2026-12-23 12:00-03'); perform rc('caxias', 50, 45, 450, '000777', 450, '2026-12-23 12:05-03');
  perform rc('caxias', 51, 1, 400, '888', 100, '2026-12-23 12:00-03');
  perform rc('caxias', 51, 1, 50, '999', 100, '2026-12-23 12:00-03'); perform rc('caxias', 51, 1, 50, '999', 100, '2026-12-23 12:01-03');   -- repetido, mas o total bate com a nota
  perform rc('caxias', 51, 1, 70, '123456', 70, '2026-12-23 12:00-03'); perform rc('caxias', 51, 1, 70, '123456', 70, '2026-12-24 12:00-03');  -- número inventado não prova nada
  perform _gn_conf_rodar('2026-12-28'); if pega() <> 'CAXIAS:dobro:777:450.00, CAXIAS:maior:888:300.00' then raise exception 'notas: %', pega(); end if;
  insert into gn_nf_liberacoes_nota values ('caxias', '0888'); perform _gn_conf_rodar('2026-12-28');
  if pega() <> 'CAXIAS:dobro:777:450.00' then raise exception 'nota liberada: %', pega(); end if;
  delete from gn_recebimentos where nota_numero in ('777', '000777');

  -- Carnes: semana fechada; peso quebrado repetido na mesma nota conta uma vez, redondo conta dois
  perform rc('pedreira', 207, 99.301, 1, '3706', null, '2026-12-22 12:00-03'); perform rc('pedreira', 207, 99.301, 1, '3706', null, '2026-12-22 12:00-03');
  perform rc('pedreira', 209, 20, 1, '3707', null, '2026-12-22 12:00-03'); perform rc('pedreira', 209, 20, 1, '3707', null, '2026-12-22 12:00-03');
  insert into checklist_carnes values ('Pedreira', '2026-12-21', '{"carne_sol":{"ent_ter":"99,301","inicial":50},"carne_seca":{"ent_ter":20}}'), ('Pedreira', '2026-12-28', '{"carne_sol":{"ent_seg":500}}');
  perform _gn_conf_rodar('2026-12-28'); if pega() <> 'PEDREIRA:carnes:2026-12-21 carne_seca:900.00' then raise exception 'carnes: %', pega(); end if;

  -- caso antigo continua sendo conferido depois de 14 dias, e resolve
  perform _gn_conf_rodar('2027-01-20'); if pega() not like '%2026-12-21 carne_seca%' then raise exception 'caso antigo sumiu: %', pega(); end if;
  update checklist_carnes set carnes = '{"carne_sol":{"ent_ter":99.301},"carne_seca":{"ent_ter":40}}' where semana_inicio = '2026-12-21'; update checklist_carnes set carnes = '{}' where semana_inicio = '2026-12-28';
  perform _gn_conf_rodar('2027-01-20'); if pega() <> '' then raise exception 'antigo não resolveu: %', pega(); end if;

  -- só mestre
  begin perform gn_conferencia_listar('00000000-0000-0000-0000-00000000000b'); raise exception 'gerente leu'; exception when insufficient_privilege then null; end;
  begin perform gn_conferencia_ok('00000000-0000-0000-0000-00000000000b', 'x', true); raise exception 'gerente gravou'; exception when insufficient_privilege then null; end;
  if gn_conferencia_agora('00000000-0000-0000-0000-00000000000a')->'rodada'->>'em' is null then raise exception 'agora'; end if;
  if (select count(*) from gn_chk_auditoria) <> 1 then raise exception 'auditoria'; end if;
end $$;
set role anon;
do $$ begin
  begin perform 1 from gn_conferencia; raise exception 'anon leu a tabela'; exception when insufficient_privilege then null; end;
  begin perform _gn_conf_rodar(); raise exception 'anon rodou'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'TUDO OK';
