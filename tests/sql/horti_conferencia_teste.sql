-- Teste da migração 20261229170000_horti_conferencia.sql num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
--   psql -v ON_ERROR_STOP=1 -v mig=<caminho da migração> -f tests/sql/horti_conferencia_teste.sql
create role anon; create role authenticated;
create table gn_pedidos (id uuid primary key, data_pedido date, regiao text);
create table gn_catalogo (id uuid primary key, produto text, und text);
create table gn_pedido_itens (pedido_id uuid, catalogo_id uuid, loja_slug text, qtd_pedida numeric);
create table gn_alertas_compras (id bigserial primary key, loja text, tipo text, qtd_itens int, detalhes text, criado_por text, constraint gn_alertas_compras_tipo_check check (tipo in ('urgencia', 'finalizado', 'hortifruti')));
create function _gn_hist_trg() returns trigger language plpgsql as $$ begin return null; end $$;
create function _gn_hist_ligar(p_ligar boolean) returns integer language plpgsql as $$ declare t text; n int := 0;
begin foreach t in array array['gn_provisoes', 'gn_recebimentos', 'gn_vendidos_diario'] loop n := n + 1; end loop; return n; end $$;
\i :mig
\i :mig
create function vale(p_ok boolean, p_nome text) returns void language plpgsql as $$ begin if p_ok is not true then raise exception 'FALHOU: %', p_nome; end if; raise notice 'OK: %', p_nome; end $$;
select vale(_gn_hist_ligar(true) = 4, 'rodar duas vezes põe a tabela na lista do histórico uma vez só');
grant select on gn_alertas_compras to anon;
insert into gn_pedidos values ('00000000-0000-0000-0000-0000000000a1', current_date - 1, 'HORTIFRUTI'), ('00000000-0000-0000-0000-0000000000a2', current_date - 40, 'HORTIFRUTI'), ('00000000-0000-0000-0000-0000000000a3', current_date, 'RJ');
insert into gn_catalogo values ('00000000-0000-0000-0000-0000000000c1', 'Tomate', 'KG'), ('00000000-0000-0000-0000-0000000000c2', 'Limão', 'SC'), ('00000000-0000-0000-0000-0000000000c3', 'Kiwi', 'KG');
insert into gn_pedido_itens select '00000000-0000-0000-0000-0000000000a1', id, 'bangu', 20 from gn_catalogo where produto <> 'Kiwi';
set role anon;
do $$
declare a1 uuid := '00000000-0000-0000-0000-0000000000a1'; r jsonb; t0 timestamptz := now() - interval '2 hours'; recusou boolean := false;
  c1 text := '00000000-0000-0000-0000-0000000000c1'; c2 text := '00000000-0000-0000-0000-0000000000c2'; c3 text := '00000000-0000-0000-0000-0000000000c3'; it jsonb; it2 jsonb;
begin
  it := jsonb_build_array(jsonb_build_object('c', c1, 'p', 20, 'q', 15, 'v', 'd', 'm', 'Veio a menos'), jsonb_build_object('c', c2, 'p', 2, 'q', 0, 'v', 'n'), jsonb_build_object('c', c3, 'p', 1, 'q', 1, 'v', 's'));
  r := gn_horti_conferir(a1, 'bangu', 'BANGU', it, 'Ana', t0);
  perform vale((r->>'diferentes')::int = 2 and (select jsonb_array_length(itens) = 2 from gn_horti_conferencia), 'grava só o que está no pedido da loja');
  perform vale((select tipo = 'horti_conf' and detalhes like '%Limão: não veio; Tomate: veio 15 de 20 KG (veio a menos)' from gn_alertas_compras), 'avisa o Compras com o que veio diferente');
  r := gn_horti_conferir(a1, 'bangu', 'BANGU', it, 'Ana', t0);
  perform vale(not (r->>'mudou')::boolean and (select count(*) from gn_alertas_compras) = 1, 'reenvio igual não duplica nem avisa de novo');
  it2 := jsonb_build_array(jsonb_build_object('c', c1, 'p', 20, 'q', 20, 'v', 's'), jsonb_build_object('c', c2, 'p', 2, 'q', 2, 'v', 's'));
  r := gn_horti_conferir(a1, 'bangu', 'BANGU', it2, 'Bia', t0 + interval '1 hour');
  perform vale((select por = 'Bia' from gn_horti_conferencia) and (select count(*) from gn_alertas_compras) = 1, 'correção vale, e tudo certo não gera aviso');
  r := gn_horti_conferir(a1, 'bangu', 'BANGU', it, 'Ana', t0);
  perform vale((select por = 'Bia' from gn_horti_conferencia), 'envio velho que chegou depois não cobre o novo');
  perform vale(gn_horti_conferir(a1, 'caxias', 'CAXIAS', it, 'Ana', now()) ? 'erro', 'loja que não pediu é recusada');
  perform vale(gn_horti_conferir('00000000-0000-0000-0000-0000000000a2', 'bangu', 'BANGU', it, 'Ana', now()) ? 'erro', 'pedido antigo é recusado');
  perform vale(gn_horti_conferir('00000000-0000-0000-0000-0000000000a3', 'bangu', 'BANGU', it, 'Ana', now()) ? 'erro', 'pedido que não é hortifruti é recusado');
  perform vale(gn_horti_conferir(a1, 'bangu', 'BANGU', jsonb_build_array(jsonb_build_object('c', c1, 'q', -1, 'v', 'd')), 'Ana', now()) ? 'erro', 'quantidade negativa é recusada');
  begin insert into gn_horti_conferencia (pedido_id, loja_slug, itens, conferido_em) values (a1, 'caxias', it, now()); exception when insufficient_privilege then recusou := true; end;
  perform vale(recusou, 'gravação direta pela chave pública é recusada');
end $$;
\echo TUDO OK
