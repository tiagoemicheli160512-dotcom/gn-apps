-- Teste da migração 20261229010000_alerta_diario.sql num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK". Dados inventados.
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<migração> -f alerta_diario_teste.sql <banco vazio>.
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create table gn_usuarios (nome text, cargo text, loja text);
insert into gn_usuarios values ('Chefe', 'mestre', 'GERAL'), ('Ger', 'gerente', 'RANCHO'), ('Est', 'estoquista', 'RANCHO');
create function _gn_sessao_usuario(t uuid) returns gn_usuarios language sql stable as $$ select * from gn_usuarios where nome = case right(t::text, 1) when 'a' then 'Chefe' when 'b' then 'Ger' else 'Est' end $$;
create function _gn_conf_lojas() returns table (uk text, chk text, slug text) language sql stable as $$ values ('RANCHO', 'Rancho', 'nova_iguacu'), ('BANGU', 'Bangu', 'bangu') $$;
create function _gn_conf_num(t text) returns numeric language sql immutable as $$ select case when replace(t, ',', '.') ~ '^-?\d+(\.\d+)?$' then replace(t, ',', '.')::numeric end $$;
create function _gn_conf_mestre(t uuid) returns text language plpgsql stable as $$ declare u gn_usuarios := _gn_sessao_usuario(t); begin if u.cargo <> 'mestre' then raise exception 'nao' using errcode = '42501'; end if; return u.nome; end $$;
create table gn_chk_auditoria (loja text, usuario text, acao text, detalhes jsonb);
create table checklist_carnes (id serial, semana_inicio date, semana_fim date, loja text, carnes jsonb, unique (semana_inicio, loja));
\ir :mig
-- Relógio de mentira: hoje = quarta 30/12/2026 (Brasília).
create schema rel; create function rel.now() returns timestamptz language sql stable as $$ select coalesce(nullif(current_setting('t.agora', true), ''), '2026-12-30 15:00+00')::timestamptz $$;
alter function _gn_alerta_diario_loja(uuid, date) set search_path = rel, public, pg_catalog;
insert into checklist_carnes (semana_inicio, semana_fim, loja, carnes) values ('2026-12-28', '2027-01-03', 'Rancho', '{"carne_sol":{"inicial":100,"ter":"90","qua":"60,5","ent_ter":"20"},"picanha":{"inicial":30,"qua":25}}');
create function falha(p text) returns text language plpgsql as $$ begin execute p; return 'passou'; exception when others then return sqlerrm; end $$;
do $$ declare b uuid := '00000000-0000-0000-0000-00000000000b'; r jsonb; c jsonb; it jsonb := '[{"k":"carne_sol","dif":-20}]'; m text; begin
  if gn_alerta_diario_respondido('carnes', '2026-12-30', 'RANCHO') then raise exception 'nasceu respondido'; end if;
  perform gn_alerta_diario_visto(b, 'carnes', '2026-12-30', it);
  if gn_alerta_diario_respondido('carnes', '2026-12-30', 'RANCHO') then raise exception 'ver virou resposta'; end if;
  -- quem não pode, dia que não vale, resposta vazia, número absurdo: nada muda
  foreach m in array array[
    $q$select gn_alerta_carnes_responder('00000000-0000-0000-0000-00000000000c', '2026-12-30', '[]', 'x', 'explicado', null)$q$,
    $q$select gn_alerta_carnes_responder('00000000-0000-0000-0000-00000000000a', '2026-12-30', '[]', 'x', 'explicado', null)$q$,
    $q$select gn_alerta_carnes_responder('00000000-0000-0000-0000-00000000000b', '2026-12-31', '[]', 'x', 'explicado', null)$q$,
    $q$select gn_alerta_carnes_responder('00000000-0000-0000-0000-00000000000b', '2026-12-27', '[]', 'x', 'explicado', null)$q$,
    $q$select gn_alerta_carnes_responder('00000000-0000-0000-0000-00000000000b', '2026-12-30', '[]', 'x', 'ok', '{}')$q$,
    $q$select gn_alerta_carnes_responder('00000000-0000-0000-0000-00000000000b', '2026-12-30', '[]', 'x', null, '{"carne_sol":-1}')$q$,
    $q$select gn_alerta_carnes_responder('00000000-0000-0000-0000-00000000000b', '2026-12-30', '[]', 'x', null, '{"carne_sol":2700}')$q$,
    $q$select gn_alerta_carnes_responder('00000000-0000-0000-0000-00000000000b', '2026-12-30', '[]', 'x', null, '{"inicial":5}')$q$,
    $q$select gn_alerta_diario_listar('00000000-0000-0000-0000-00000000000b', 'carnes', '2026-12-28', '2026-12-31')$q$] loop
    if falha(m) = 'passou' then raise exception 'deixou passar: %', m; end if;
  end loop;
  if (select carnes -> 'carne_sol' ->> 'qua' from checklist_carnes) <> '60,5' then raise exception 'recusa mexeu na contagem'; end if;
  -- recontagem: vale na contagem do dia, guarda a antiga, não toca o resto
  r := gn_alerta_carnes_responder(b, '2026-12-30', it, 'Contei errado, aqui está o certo', null, '{"carne_sol":80.5}');
  select carnes into c from checklist_carnes;
  if r ->> 'aplicado' <> 'true' or c -> 'carne_sol' ->> 'qua' <> '80.5' or c -> 'carne_sol' ->> 'ter' <> '90' or c -> 'carne_sol' ->> 'quaRecPor' <> 'Ger' or c -> 'picanha' ->> 'qua' <> '25' then raise exception 'recontagem: % %', r, c; end if;
  if (select antes ->> 'carne_sol' from gn_alerta_diario) <> '60,5' then raise exception 'perdeu o antigo'; end if;
  -- reenvio (internet voltou) não aplica de novo
  r := gn_alerta_carnes_responder(b, '2026-12-30', it, 'outra', null, '{"carne_sol":10}');
  if r ->> 'ja' <> 'true' or (select carnes -> 'carne_sol' ->> 'qua' from checklist_carnes) <> '80.5' or (select count(*) from gn_chk_auditoria) <> 1 then raise exception 'reenvio aplicou'; end if;
  -- não tinha contado: grava num campo que não existia
  perform gn_alerta_carnes_responder(b, '2026-12-29', '[]', 'Contar agora', null, '{"camarao":12}');
  if (select carnes -> 'camarao' ->> 'ter' from checklist_carnes) <> '12' then raise exception 'contar agora'; end if;
  -- segunda: guarda o número, não mexe na contagem que abre a semana
  r := gn_alerta_carnes_responder(b, '2026-12-28', '[]', 'Contei errado', null, '{"carne_sol":95}');
  if r ->> 'aplicado' <> 'false' or (select carnes -> 'carne_sol' ? 'seg' from checklist_carnes) or (select carnes -> 'carne_sol' ->> 'inicial' from checklist_carnes) <> '100' then raise exception 'segunda mexeu'; end if;
  if jsonb_array_length(gn_alerta_diario_listar('00000000-0000-0000-0000-00000000000a', 'carnes', '2026-12-28', '2026-12-31')) <> 3 then raise exception 'lista'; end if;
  if has_table_privilege('anon', 'gn_alerta_diario', 'select') or has_table_privilege('anon', 'gn_alerta_diario', 'insert') or has_function_privilege('anon', '_gn_alerta_diario_loja(uuid,date)', 'execute') then raise exception 'aberto'; end if;
  raise notice 'TUDO OK';
end $$;
