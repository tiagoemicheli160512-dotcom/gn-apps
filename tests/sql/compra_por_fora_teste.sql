-- Teste da migração 20261228210000_compra_por_fora.sql num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<caminho da migração> -f compra_por_fora_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
grant usage on schema public to anon;
create table gn_catalogo (id uuid primary key, produto text, und text, custo numeric, ativo boolean default true, regiao text);
create table gn_pedidos (id uuid primary key default gen_random_uuid(), data_pedido date not null default current_date, comprador text not null default 'X', regiao text not null, status text not null, observacao text, semana_inicio date);
create table gn_provisoes (id uuid primary key default gen_random_uuid(), pedido_id uuid not null references gn_pedidos on delete cascade, catalogo_id uuid not null references gn_catalogo, loja_slug text not null, fornecedor text not null, fornecedor_entregue text, data_entrega date, qtd_prevista numeric, valor_previsto numeric, status text);
create table gn_recebimentos (id uuid primary key default gen_random_uuid(), provisao_id uuid not null references gn_provisoes on delete cascade, qtd_recebida numeric, valor_recebido numeric, diferenca_qtd numeric, observacao text, validado_por text, validado_em timestamptz, nota_numero text, nota_valor numeric, chegou_em date);
create table gn_chk_auditoria (loja text, usuario text, acao text, detalhes jsonb, criado_em timestamptz default now());
create table gn_backup_ajustes (motivo text, dados jsonb);
create table gn_lojas (loja text, all_data jsonb);
create table tentou (nome text);
create function verificar_login(p_nome text, p_senha text, p_app text default null) returns table (id int, nome text, cargo text, loja text, permissoes jsonb, senha_alterada_em timestamptz) language plpgsql as $$
begin if p_senha <> 'certa' then insert into tentou values (p_nome); return; end if;
 return query select * from (values (1, 'Gerente', 'gerente', 'BANGU', null::jsonb, null::timestamptz), (2, 'Sub', 'sub_gerente', 'BANGU', null, null), (3, 'Estoque', 'estoquista', 'BANGU', null, null), (4, 'Outra', 'gerente', 'CAXIAS', null, null), (5, 'Chefe', 'mestre', 'GERAL', null, null)) v where v.column2 = p_nome; end $$;
create function _gn_estoque_autorizador(p_nome text, p_senha text) returns text language plpgsql as $$ begin if p_nome = 'Chefe' and p_senha = 'certa' then return 'Chefe'; end if; raise exception 'só mestre'; end $$;
insert into gn_catalogo values ('00000000-0000-0000-0000-000000000001', 'Coca lata', 'CX', 39, true, 'RJ'), ('00000000-0000-0000-0000-000000000002', 'Flocão', 'PCT', 5, true, 'RJ'),
 ('00000000-0000-0000-0000-000000000003', 'Coca lata', 'CX', 39, true, 'SP'), ('00000000-0000-0000-0000-000000000004', 'Velho', 'CX', 1, false, 'RJ'), ('00000000-0000-0000-0000-000000000005', 'Sem preço', 'KG', null, true, 'RJ');
\i :mig
\i :mig
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r jsonb; n int; x record; h date := (now() at time zone 'America/Sao_Paulo')::date;
  i1 jsonb := '[{"catalogo_id":"00000000-0000-0000-0000-000000000001","qtd":10,"valor":469}]';
  i2 jsonb := '[{"catalogo_id":"00000000-0000-0000-0000-000000000001","qtd":2,"valor":80},{"catalogo_id":"00000000-0000-0000-0000-000000000002","qtd":4,"valor":24}]';
begin
  -- quem assina
  for x in select * from (values ('Gerente', 'errada'), ('Estoque', 'certa'), ('Outra', 'certa')) v(n, s) loop
    if gn_compra_fora_lancar(x.n, x.s, a, 'BANGU', 'bangu', 'Atacado', '48213', null, null, 'Faltou', h, i1)->>'erro' is null then raise exception 'assinou %', x.n; end if;
  end loop;
  if (select count(*) from tentou) <> 1 then raise exception 'a senha errada não ficou registrada'; end if;
  raise notice 'OK: só gerente/sub da loja; senha errada fica registrada';
  -- conferências
  for x in select * from (values ('nota curta', '12', null, i1, h), ('sem nota sem motivo', null, 'x', i1, h), ('futuro', '48213', null, i1, h + 1), ('velho', '48213', null, i1, h - 30), ('vazio', '48213', null, '[]'::jsonb, h),
    ('inativo', '48213', null, '[{"catalogo_id":"00000000-0000-0000-0000-000000000004","qtd":1,"valor":1}]'::jsonb, h), ('de SP', '48213', null, '[{"catalogo_id":"00000000-0000-0000-0000-000000000003","qtd":1,"valor":1}]'::jsonb, h),
    ('zero', '48213', null, '[{"catalogo_id":"00000000-0000-0000-0000-000000000001","qtd":0,"valor":1}]'::jsonb, h), ('repetido', '48213', null, i1 || i1, h)) v(q, nf, sem, it, d) loop
    if gn_compra_fora_lancar('Gerente', 'certa', a, 'BANGU', 'bangu', 'Atacado', x.nf, x.sem, null, 'Faltou', x.d, x.it)->>'erro' is null then raise exception 'passou: %', x.q; end if;
  end loop;
  if exists (select 1 from gn_pedidos) or exists (select 1 from gn_compras_fora) then raise exception 'recusada gravou'; end if;
  raise notice 'OK: nota, data, item inativo, de outra região, zero e repetido são recusados sem gravar nada';
  -- grava, repete
  r := gn_compra_fora_lancar('Gerente', 'certa', a, 'BANGU', 'bangu', 'Atacado', '48.213', null, null, 'Faltou', h - 1, i2);
  if not (r->>'ok')::boolean then raise exception '%', r; end if;
  r := gn_compra_fora_lancar('Sub', 'certa', a, 'BANGU', 'bangu', 'Atacado', '48.213', null, null, 'Faltou', h - 1, i2);
  if not (r->>'ja_gravada')::boolean then raise exception 'repetiu %', r; end if;
  select count(*) n, sum(r2.valor_recebido) v, min(r2.chegou_em) c, max(r2.nota_valor) nv, bool_and(p.status = 'RECEBIDO_OK' and p.fornecedor = 'COMPRA POR FORA' and p.fornecedor_entregue = 'ATACADO') ok
    into x from gn_provisoes p join gn_recebimentos r2 on r2.provisao_id = p.id where p.loja_slug = 'bangu';
  if x.n <> 2 or x.v <> 104 or x.c <> h - 1 or x.nv <> 104 or not x.ok then raise exception 'recebimento %', x; end if;
  if (select semana_inicio from gn_pedidos where id = a) is not null or (select normal from gn_compras_fora where id = a) <> 98 then raise exception 'pedido/normal'; end if;
  raise notice 'OK: grava pedido, provisão recebida e recebimento; repetir não dobra; preço normal';
  -- mesma nota e item de novo
  r := gn_compra_fora_lancar('Gerente', 'certa', b, 'BANGU', 'bangu', 'Atacado', '048213', null, null, 'Faltou', h, i1);
  if r->>'erro' !~ 'já entrou no estoque' then raise exception 'dobrou a nota %', r; end if;
  -- sem nota, item sem preço de catálogo
  r := gn_compra_fora_lancar('Chefe', 'certa', b, 'BANGU', 'bangu', 'Feira', '', 'Feira não dá nota', null, 'Outro: feira', h, '[{"catalogo_id":"00000000-0000-0000-0000-000000000005","qtd":3.5,"valor":70}]');
  if not (r->>'ok')::boolean then raise exception '%', r; end if;
  select r2.nota_numero, r2.nota_valor, r2.observacao into x from gn_recebimentos r2 join gn_provisoes p on p.id = r2.provisao_id where p.pedido_id = b;
  if x.nota_numero is not null or x.nota_valor is not null or x.observacao <> 'SEM NOTA: Feira não dá nota · COMPRA POR FORA: Outro: feira' then raise exception 'sem nota %', x; end if;
  if (select normal from gn_compras_fora where id = b) is not null then raise exception 'inventou preço normal'; end if;
  raise notice 'OK: mesma nota não entra duas vezes; compra sem nota fica marcada';
  if (select count(*) from gn_compras_fora_listar(7)) <> 2 or (select jsonb_array_length(itens) from gn_compras_fora_listar(7) l where l.id = a) <> 2 then raise exception 'lista'; end if;
  -- remover
  begin perform gn_compra_fora_remover('Gerente', 'certa', a, 'lancei errado'); raise exception 'X'; exception when raise_exception then if sqlerrm = 'X' then raise; end if; end;
  perform gn_compra_fora_remover('Chefe', 'certa', a, 'lancei errado');
  if exists (select 1 from gn_provisoes where pedido_id = a) or (select count(*) from gn_compras_fora_listar(7)) <> 1 or (select jsonb_array_length(dados->'recebimentos') from gn_backup_ajustes) <> 2 then raise exception 'remover'; end if;
  raise notice 'OK: só o mestre remove, com cópia guardada';
  insert into gn_lojas values ('BANGU', jsonb_build_object('entradasAll', jsonb_build_object('BANGU|' || date_trunc('week', h)::date, jsonb_build_array(
    jsonb_build_object('id', '1', 'insumo', 'FLOCAO', 'qtd', 5, 'dataNF', h, 'nf', '1'), jsonb_build_object('id', '2', 'insumo', 'FLOCAO', 'qtd', 4, 'dataNF', h, 'nf', '2', 'porFora', a)))));
  select count(*) into n from gn_estoque_entradas_lojas('BANGU', h, h);
  if n <> 1 then raise exception 'flocão em dobro %', n; end if;
  raise notice 'OK: item que entra pelas Notas não conta duas vezes';
end $$;
set role anon;
do $$ begin
  begin perform * from gn_compras_fora; raise exception 'X'; exception when insufficient_privilege then null; end;
  perform * from gn_compras_fora_listar(7);
end $$;
\echo TUDO OK
