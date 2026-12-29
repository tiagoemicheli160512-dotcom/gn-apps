-- Teste das migrações 20261222200000 (funções) e 20261222200100 (fecha a gravação direta) do Caixa.
-- Só em Postgres descartável, depois de tests/sql/caixa_base.sql (instruções lá). Roda como anon,
-- que é quem o app é no banco. Levanta exceção se algo não for o esperado; termina em "TUDO OK".
-- Tudo dentro de uma transação desfeita no fim: pode rodar de novo.
\if :{?fechado} \else \set fechado 0 \endif
begin;
set local gn.fechado = :'fechado';
create schema teste_cx;
grant usage on schema teste_cx to anon;

create function teste_cx.falha(p_sql text, p_code text, p_nome text) returns void language plpgsql as $$
declare v text;
begin
  begin execute p_sql; exception when others then v := sqlstate; end;
  if v is distinct from p_code then raise exception 'FALHOU: % (esperado %, veio %)', p_nome, p_code, coalesce(v, 'passou'); end if;
  raise notice 'OK: %', p_nome;
end $$;
create function teste_cx.vale(p_ok boolean, p_nome text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALHOU: %', p_nome; end if;
  raise notice 'OK: %', p_nome;
end $$;

set local role anon;
do $$
declare
  ana uuid := '00000000-0000-0000-0000-000000000001'; bia uuid := '00000000-0000-0000-0000-000000000002';
  dono uuid := '00000000-0000-0000-0000-000000000003'; sup uuid := '00000000-0000-0000-0000-000000000004';
  ze uuid := '00000000-0000-0000-0000-000000000005'; rita uuid := '00000000-0000-0000-0000-000000000006';
  sem uuid := '00000000-0000-0000-0000-000000000007'; semloja uuid := '00000000-0000-0000-0000-000000000008';
  saiu uuid := '00000000-0000-0000-0000-000000000009'; vencido uuid := '00000000-0000-0000-0000-0000000000aa';
  f uuid := gen_random_uuid(); f2 uuid := gen_random_uuid(); c uuid := gen_random_uuid(); d uuid := gen_random_uuid();
  r jsonb; n int; t text; g text := 'select gn_caixa_gravar(%L, %L, %L, %L, %L)';
begin
  -- abrir
  r := gn_caixa_gravar(ana, 'gn_caixa_fechamento', 'POST', null, jsonb_build_object('id', f, 'loja', 'BANGU', 'data', '2030-01-05', 'turno', 'NOITE', 'operador', 'Ana', 'status', 'ABERTO', 'criado_em', now()));
  perform teste_cx.vale(r->0->>'id' = f::text and (r->0->>'suprimento_inicial')::numeric = 700 and r->0->>'data' = '2030-01-05', 'abre o caixa e devolve a linha com os padrões do banco');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_fechamento', 'POST', null, jsonb_build_object('id', gen_random_uuid(), 'loja', 'BANGU', 'data', '2030-01-05', 'turno', 'NOITE')), '23505', 'mesmo dia e turno duas vezes é recusado');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_fechamento', 'POST', null, jsonb_build_object('loja', 'CAXIAS', 'data', '2030-01-05', 'turno', 'DIA')), '42501', 'caixa de Bangu não abre caixa em Caxias');
  perform gn_caixa_gravar(bia, 'gn_caixa_fechamento', 'POST', null, jsonb_build_object('id', f2, 'loja', 'SÃO GONÇALO', 'data', '2030-01-05', 'turno', 'NOITE'));
  perform teste_cx.vale(true, 'loja com acento e espaço abre');

  -- lançar nas 6 tabelas filhas
  r := gn_caixa_gravar(ana, 'gn_caixa_comprovante', 'POST', null, jsonb_build_object('id', c, 'fechamento_id', f, 'bandeira', 'Pix', 'valor', 110.5));
  perform teste_cx.vale(jsonb_array_length(r) = 1 and (r->0->>'valor')::numeric = 110.5 and r->0->>'criado_em' is not null, 'lança comprovante');
  r := gn_caixa_gravar(ana, 'gn_caixa_comprovante', 'POST', null, jsonb_build_object('id', c, 'fechamento_id', f, 'bandeira', 'Pix', 'valor', 110.5));
  select count(*) into n from gn_caixa_comprovante where fechamento_id = f;
  perform teste_cx.vale(n = 1 and r->0->>'id' = c::text, 'reenvio do mesmo lançamento não duplica e devolve o gravado');
  perform teste_cx.falha(format(g, bia, 'gn_caixa_comprovante', 'POST', null, jsonb_build_object('id', c, 'fechamento_id', f2, 'bandeira', 'Pix', 'valor', 1)), '23505', 'id repetido de outro caixa não vaza a linha');
  perform gn_caixa_gravar(ana, 'gn_caixa_despesa', 'POST', null, jsonb_build_object('id', d, 'fechamento_id', f, 'categoria', 'outros', 'nome', null, 'valor', 30, 'justificativa', null));
  -- como o app manda desde 25/12/2026 (PR 1535): tipo 'nota', id do aparelho; sem tipo a nota nunca salvou
  r := gn_caixa_gravar(ana, 'gn_caixa_suprimento', 'POST', null, jsonb_build_object('id', gen_random_uuid(), 'fechamento_id', f, 'tipo', 'nota', 'descricao', null, 'valor', 50));
  perform teste_cx.vale(r->0->>'tipo' = 'nota' and (r->0->>'valor')::numeric = 50, 'nota do suprimento salva');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_suprimento', 'POST', null, jsonb_build_object('fechamento_id', f, 'valor', 5)), '23502', 'nota do suprimento sem tipo é recusada, como na tabela');
  perform gn_caixa_gravar(ana, 'gn_caixa_gorjeta', 'POST', null, jsonb_build_object('fechamento_id', f, 'mesa', '12', 'garcom', 'JOÃO', 'valor', 80));
  perform gn_caixa_gravar(ana, 'gn_caixa_cancelamento', 'POST', null, jsonb_build_object('fechamento_id', f, 'valor', 20, 'motivo', 'cliente desistiu', 'motivo_categoria', 'Cliente', 'autorizado_por', 'Bia'));
  perform gn_caixa_gravar(ana, 'gn_caixa_transferencia', 'POST', null, jsonb_build_object('fechamento_id', f, 'mesa_origem', '1', 'mesa_destino', '2', 'motivo', 'juntou mesas', 'autorizado_por', 'Bia'));
  select (select count(*) from gn_caixa_despesa where fechamento_id = f and paga_dinheiro) + (select count(*) from gn_caixa_suprimento where fechamento_id = f)
       + (select count(*) from gn_caixa_gorjeta where fechamento_id = f) + (select count(*) from gn_caixa_cancelamento where fechamento_id = f)
       + (select count(*) from gn_caixa_transferencia where fechamento_id = f) into n;
  perform teste_cx.vale(n = 5, 'lança saída, suprimento, nota sem 10%, cancelamento e transferência');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_comprovante', 'POST', null, jsonb_build_object('fechamento_id', gen_random_uuid(), 'bandeira', 'Pix', 'valor', 1)), '23503', 'lançar em caixa que não existe é recusado');

  -- corrigir
  r := gn_caixa_gravar(ana, 'gn_caixa_fechamento', 'PATCH', f, '{"total_real": 1500.25, "repique": 40, "status": "FECHADO", "conferencia_loja": {"Pix": 110.5}, "feijoada_inteira": 2}');
  perform teste_cx.vale(r->0->>'status' = 'FECHADO' and (r->0->>'total_real')::numeric = 1500.25 and r->0->'conferencia_loja'->>'Pix' = '110.5' and r->0->>'operador' = 'Ana', 'fecha o caixa e mantém o que não foi mandado');
  r := gn_caixa_gravar(ana, 'gn_caixa_fechamento', 'PATCH', f, '{"total_real": null, "obs_gerente": null}');
  perform teste_cx.vale(r->0->'total_real' = 'null'::jsonb and (r->0->>'repique')::numeric = 40, 'campo vazio apaga só aquele campo');
  perform gn_caixa_gravar(ana, 'gn_caixa_comprovante', 'PATCH', c, jsonb_build_object('conferido_em', now(), 'conferido_por', 'Ana'));
  perform gn_caixa_gravar(ana, 'gn_caixa_despesa', 'PATCH', d, '{"foto": "https://x/f.jpg"}');
  select foto into t from gn_caixa_despesa where id = d;
  perform teste_cx.vale(t = 'https://x/f.jpg', 'grava a foto da saída');
  perform teste_cx.vale(gn_caixa_gravar(ana, 'gn_caixa_comprovante', 'PATCH', gen_random_uuid(), '{"valor": 1}') = '[]'::jsonb, 'corrigir o que já não existe devolve lista vazia');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_fechamento', 'PATCH', f, '{"loja": "CAXIAS"}'), '22023', 'a loja do caixa não muda pelo app');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_fechamento', 'PATCH', f, '{"data": "2030-01-06"}'), '22023', 'a data do caixa não muda pelo app');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_comprovante', 'PATCH', c, jsonb_build_object('fechamento_id', f2)), '22023', 'lançamento não muda de caixa');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_comprovante', 'PATCH', c, '{"valor = 0; drop table gn_caixa_gorjeta; --": 1}'), '42703', 'nome de campo inventado é recusado');
  perform teste_cx.falha(format(g, ana, 'gn_caixa_fechamento', 'PATCH', f, '{"feijoada_inteira": -1}'), '23514', 'as travas da tabela continuam valendo');

  -- quem pode
  perform teste_cx.falha(format(g, bia, 'gn_caixa_fechamento', 'PATCH', f, '{"total_real": 1}'), '42501', 'gerente de outra loja não corrige o caixa');
  perform teste_cx.falha(format(g, bia, 'gn_caixa_comprovante', 'DELETE', c, null), '42501', 'gerente de outra loja não apaga lançamento');
  perform teste_cx.falha(format(g, bia, 'gn_caixa_comprovante', 'POST', null, jsonb_build_object('fechamento_id', f, 'bandeira', 'Pix', 'valor', 1)), '42501', 'gerente de outra loja não lança');
  perform teste_cx.falha(format(g, ze, 'gn_caixa_comprovante', 'DELETE', c, null), '42501', 'sem permissão de caixa não grava');
  perform teste_cx.falha(format(g, sem, 'gn_caixa_comprovante', 'DELETE', c, null), '42501', 'sem a chave de permissão não grava');
  perform teste_cx.falha(format(g, semloja, 'gn_caixa_comprovante', 'DELETE', c, null), '42501', 'usuário sem loja não grava');
  perform teste_cx.falha(format(g, saiu, 'gn_caixa_comprovante', 'DELETE', c, null), '28000', 'usuário desativado não grava');
  perform teste_cx.falha(format(g, vencido, 'gn_caixa_comprovante', 'DELETE', c, null), '28000', 'crachá vencido pede a senha de novo');
  perform teste_cx.falha(format(g, gen_random_uuid(), 'gn_caixa_comprovante', 'DELETE', c, null), '28000', 'crachá inventado não grava');
  perform teste_cx.falha(format('select gn_caixa_gravar(null, %L, %L, %L, null)', 'gn_caixa_comprovante', 'DELETE', c), '28000', 'sem crachá não grava');
  perform teste_cx.falha(format(g, dono, 'gn_usuarios', 'DELETE', c, null), '22023', 'só as 7 tabelas do caixa');
  perform teste_cx.falha(format(g, dono, 'gn_caixa_comprovante', 'TRUNCATE', c, null), '22023', 'só lançar, corrigir e apagar');
  perform teste_cx.falha('select _gn_caixa_usuario(''00000000-0000-0000-0000-000000000003'')', '42501', 'a função interna não abre pela chave pública');
  r := gn_caixa_gravar(sup, 'gn_caixa_fechamento', 'PATCH', f, '{"obs_gerente": "conferido pela supervisão"}');
  perform teste_cx.vale(r->0->>'obs_gerente' = 'conferido pela supervisão', 'supervisão corrige o caixa de qualquer loja');

  -- reabrir, apagar, excluir
  perform teste_cx.falha(format(g, dono, 'gn_caixa_fechamento', 'DELETE', f, null), 'P0001', 'caixa fechado não é excluído');
  r := gn_caixa_gravar(ana, 'gn_caixa_fechamento', 'PATCH', f, '{"status": "ABERTO", "gerente": "Bia"}');
  perform teste_cx.vale(r->0->>'status' = 'ABERTO' and r->0->>'gerente' = 'Bia', 'reabre o caixa');
  perform gn_caixa_gravar(ana, 'gn_caixa_comprovante', 'DELETE', c, null);
  perform teste_cx.vale(not exists (select 1 from gn_caixa_comprovante where id = c), 'apaga o lançamento');
  perform teste_cx.vale(gn_caixa_gravar(ana, 'gn_caixa_comprovante', 'DELETE', c, null) = '[]'::jsonb, 'apagar duas vezes não dá erro');

  -- RH
  perform gn_caixa_gravar(dono, 'gn_caixa_fechamento', 'PATCH', f, '{"foto_sistema": "https://x/s.jpg"}');
  perform teste_cx.falha(format('select gn_rh_caixa_fotos_limpar(%L, %L)', ana, f), '42501', 'o caixa da loja não limpa fotos pelo RH');
  r := gn_rh_caixa_fotos_limpar(rita, f);
  perform teste_cx.vale(r->>'foto_sistema' = 'https://x/s.jpg' and r->'despesas' = '["https://x/f.jpg"]'::jsonb, 'RH tira os links e recebe a lista do que apagar');
  perform teste_cx.vale((select foto_sistema is null from gn_caixa_fechamento where id = f) and (select foto is null from gn_caixa_despesa where id = d), 'os links saíram do banco');
  r := gn_rh_caixa_fotos_limpar(rita, f);
  perform teste_cx.vale(r->'foto_sistema' = 'null'::jsonb and r->'despesas' = '[]'::jsonb, 'segunda vez não devolve nada para apagar');
  perform teste_cx.falha(format(g, rita, 'gn_caixa_fechamento', 'PATCH', f, '{"total_real": 1}'), '42501', 'RH não mexe nos valores do caixa');

  -- gravação direta
  if current_setting('gn.fechado') = '1' then
    perform teste_cx.falha(format('insert into gn_caixa_comprovante (fechamento_id, bandeira, valor) values (%L, %L, 1)', f, 'Pix'), '42501', 'FECHADO: chave pública não lança');
    perform teste_cx.falha(format('update gn_caixa_fechamento set total_real = 1 where id = %L', f), '42501', 'FECHADO: chave pública não corrige');
    foreach t in array array['fechamento', 'comprovante', 'despesa', 'suprimento', 'gorjeta', 'cancelamento', 'transferencia'] loop
      perform teste_cx.falha(format('delete from gn_caixa_%s', t), '42501', 'FECHADO: chave pública não apaga ' || t);
      perform teste_cx.falha(format('truncate gn_caixa_%s cascade', t), '42501', 'FECHADO: chave pública não esvazia ' || t);
    end loop;
  else
    insert into gn_caixa_comprovante (fechamento_id, bandeira, valor) values (f, 'Pix', 1);
    perform teste_cx.vale(true, 'ABERTO: o app de hoje segue gravando direto');
  end if;
  select count(*) into n from gn_caixa_fechamento where id in (f, f2);
  perform teste_cx.vale(n = 2, 'a leitura continua aberta');
  perform gn_caixa_gravar(dono, 'gn_caixa_fechamento', 'DELETE', f, null);
  perform teste_cx.vale(not exists (select 1 from gn_caixa_despesa where fechamento_id = f), 'excluir o caixa aberto leva os lançamentos junto');
end $$;
reset role;
do $$ begin raise notice 'TUDO OK'; end $$;
rollback;
