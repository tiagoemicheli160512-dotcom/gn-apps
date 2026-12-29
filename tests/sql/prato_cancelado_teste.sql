-- Teste da migração 20261229140000_prato_cancelado.sql num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso, num banco vazio: caixa_base.sql, depois supabase/migrations/20261222200000_caixa_cracha.sql e então este arquivo com
--   psql -v ON_ERROR_STOP=1 -v mig=<caminho da migração> -f tests/sql/prato_cancelado_teste.sql
-- Só os nomes que a migração usa do histórico (a função de verdade tem teste próprio).
create function _gn_hist_trg() returns trigger language plpgsql as $$ begin return null; end $$;
create function _gn_hist_ligar(p_ligar boolean) returns integer language plpgsql as $$ declare t text; n int := 0;
begin foreach t in array array['gn_caixa_suprimento', 'gn_caixa_cancelamento', 'gn_caixa_transferencia'] loop n := n + 1; end loop; return n; end $$;
\i :mig
\i :mig
create function vale(p_ok boolean, p_nome text) returns void language plpgsql as $$ begin if p_ok is not true then raise exception 'FALHOU: %', p_nome; end if; raise notice 'OK: %', p_nome; end $$;
create function falha(p_sql text, p_code text, p_nome text) returns void language plpgsql as $$ declare v text; begin begin execute p_sql; exception when others then v := sqlstate; end; if v is distinct from p_code then raise exception 'FALHOU: % (esperado %, veio %)', p_nome, p_code, coalesce(v, 'passou'); end if; raise notice 'OK: %', p_nome; end $$;
select vale(_gn_hist_ligar(true) = 4, 'rodar duas vezes põe a tabela na lista do histórico uma vez só');
set role anon;
do $$
declare ana uuid := '00000000-0000-0000-0000-000000000001'; bia uuid := '00000000-0000-0000-0000-000000000002';
  f uuid := gen_random_uuid(); x uuid := gen_random_uuid(); r jsonb; it jsonb := '[{"id": "p1", "nome": "Baião P2", "q": 2}]'; g text := 'select gn_caixa_gravar(%L, %L, %L, %L, %L)';
begin
  perform gn_caixa_gravar(ana, 'gn_caixa_fechamento', 'POST', null, jsonb_build_object('id', f, 'loja', 'BANGU', 'data', '2030-02-01', 'turno', 'NOITE'));
  r := gn_caixa_gravar(ana, 'gn_caixa_cancelamento', 'POST', null, jsonb_build_object('fechamento_id', f, 'valor', 10, 'motivo', 'cliente desistiu', 'autorizado_por', 'Bia', 'itens', it, 'ficou_pronto', true));
  perform vale(r->0->'itens' = it and (r->0->>'ficou_pronto')::boolean, 'cancelamento guarda o prato e se ficou pronto');
  r := gn_caixa_gravar(ana, 'gn_caixa_cancelamento', 'POST', null, jsonb_build_object('fechamento_id', f, 'valor', 10, 'motivo', 'cliente desistiu', 'autorizado_por', 'Bia'));
  perform vale(r->0->>'itens' is null, 'cancelamento sem o prato (aparelho com a versão antiga) continua gravando');
  r := gn_caixa_gravar(ana, 'gn_caixa_refeito', 'POST', null, jsonb_build_object('id', x, 'fechamento_id', f, 'itens', it, 'motivo', 'Caiu ou queimou', 'registrado_por', 'Ana'));
  r := gn_caixa_gravar(ana, 'gn_caixa_refeito', 'POST', null, jsonb_build_object('id', x, 'fechamento_id', f, 'itens', it, 'motivo', 'Caiu ou queimou', 'registrado_por', 'Ana'));
  perform vale((select count(*) from gn_caixa_refeito) = 1 and r->0->>'id' = x::text, 'reenvio do prato refeito não duplica');
  perform falha(format(g, ana, 'gn_caixa_refeito', 'POST', null, jsonb_build_object('fechamento_id', f, 'itens', '[]'::jsonb, 'motivo', 'Outro')), '23514', 'refeito sem prato é recusado');
  perform falha(format(g, bia, 'gn_caixa_refeito', 'DELETE', x, null), '42501', 'outra loja não apaga');
  perform falha(format('insert into gn_caixa_refeito (fechamento_id, itens, motivo) values (%L, %L, %L)', f, it, 'direto'), '42501', 'gravação direta pela chave pública é recusada');
  perform falha('delete from gn_caixa_refeito', '42501', 'exclusão direta também');
  perform gn_caixa_gravar(ana, 'gn_caixa_refeito', 'DELETE', x, null);
  perform vale((select count(*) from gn_caixa_refeito) = 0, 'a própria loja apaga');
end $$;
\echo TUDO OK
