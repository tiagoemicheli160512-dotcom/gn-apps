-- Teste da migração 20261213210000_foco_registros.sql num Postgres descartável (não no banco
-- da rede). Precisa antes: gn_usuarios, gn_sessoes, _gn_sessao_usuario e os papéis anon /
-- authenticated (ver tests/sql/foco_base.sql). Cada bloco levanta exceção se o resultado
-- não for o esperado; termina com "TUDO OK".
do $$
declare r jsonb; n int; t_ana uuid := '00000000-0000-0000-0000-000000000001'; t_bia uuid := '00000000-0000-0000-0000-000000000002';
  t_dono uuid := '00000000-0000-0000-0000-000000000003'; t_cris uuid := '00000000-0000-0000-0000-000000000004';
  t_ze uuid := '00000000-0000-0000-0000-000000000005'; t_vencido uuid := '00000000-0000-0000-0000-000000000009';
  hoje date := (now() at time zone 'America/Sao_Paulo')::date; ok boolean;
begin
  -- viu: 1 por pessoa por dia, mesmo chamando 3 vezes
  perform gn_foco_registrar(t_ana, 'viu', 's10', null, null);
  perform gn_foco_registrar(t_ana, 'viu', 's10', null, null);
  perform gn_foco_registrar(t_ana, 'viu', 's10', null, null);
  perform gn_foco_registrar(t_bia, 'viu', 's10', null, null);
  select count(*) into n from gn_foco_registros where tipo = 'viu' and loja = 'PEDREIRA';
  if n <> 2 then raise exception 'viu deveria ter 2 linhas, tem %', n; end if;
  raise notice 'OK: viu grava 1 linha por pessoa por dia';

  -- mestre e caixa não gravam, mas não dão erro
  r := gn_foco_registrar(t_dono, 'viu', 's10', null, null);
  if (r->>'gravou')::boolean then raise exception 'mestre não devia gravar'; end if;
  r := gn_foco_registrar(t_ze, 'viu', 'ok', null, null);
  if (r->>'gravou')::boolean then raise exception 'caixa não devia gravar'; end if;
  select count(*) into n from gn_foco_registros where nome in ('Dono', 'Zé');
  if n <> 0 then raise exception 'mestre/caixa gravaram % linhas', n; end if;
  raise notice 'OK: mestre e caixa não contam como a loja';

  -- aula: abrir e depois responder atualiza a mesma linha
  perform gn_foco_registrar(t_ana, 'aula', 's10', 'dez', null);
  perform gn_foco_registrar(t_ana, 'aula', 's10', 'dez', true);
  perform gn_foco_registrar(t_ana, 'aula', 's10', 'dez', null);   -- reabrir não apaga o acerto
  select count(*), bool_and(acertou) into n, ok from gn_foco_registros where tipo = 'aula' and nome = 'Ana';
  if n <> 1 or ok is not true then raise exception 'aula: n=% acertou=%', n, ok; end if;
  raise notice 'OK: aula grava 1 linha e guarda o acerto';

  -- vou_fazer: 1 por loja por dia; o segundo troca e fica o nome dele
  perform gn_foco_registrar(t_ana, 'vou_fazer', 's10', 's10_reuniao', null);
  perform gn_foco_registrar(t_bia, 'vou_fazer', 's10', 's10_conversa', null);
  select count(*) into n from gn_foco_registros where tipo = 'vou_fazer' and loja = 'PEDREIRA';
  if n <> 1 then raise exception 'vou_fazer deveria ter 1 linha, tem %', n; end if;
  if (select nome || '/' || ref from gn_foco_registros where tipo = 'vou_fazer' and loja = 'PEDREIRA') <> 'Bia/s10_conversa' then
    raise exception 'vou_fazer não trocou para a escolha da Bia';
  end if;
  raise notice 'OK: vou_fazer é 1 por loja por dia e guarda quem escolheu por último';

  -- vou_fazer sem ação ou para tema sem assunto: erro
  begin perform gn_foco_registrar(t_ana, 'vou_fazer', 's10', '', null); raise exception 'devia falhar sem ação';
  exception when raise_exception then if sqlerrm not like 'Escolha%' then raise; end if; end;
  begin perform gn_foco_registrar(t_ana, 'vou_fazer', 'ok', 'x', null); raise exception 'devia falhar com tema ok';
  exception when raise_exception then if sqlerrm not like 'Escolha%' then raise; end if; end;
  begin perform gn_foco_registrar(t_ana, 'apagar', null, null, null); raise exception 'devia falhar tipo inválido';
  exception when raise_exception then if sqlerrm not like 'Registro%' then raise; end if; end;
  raise notice 'OK: escolha vazia, tema sem assunto e tipo estranho são recusados';

  -- crachá vencido: erro 28000 (a Home pede a senha de novo)
  begin perform gn_foco_registrar(t_vencido, 'viu', 's10', null, null); raise exception 'crachá vencido devia falhar';
  exception when sqlstate '28000' then null; end;
  raise notice 'OK: crachá vencido é recusado';

  -- listar: gerente vê só a própria loja; mestre vê todas; caixa não vê
  perform gn_foco_registrar(t_cris, 'viu', 'cancel', null, null);
  select count(*) into n from gn_foco_listar(t_ana, hoje - 7, hoje) where loja <> 'PEDREIRA';
  if n <> 0 then raise exception 'gerente viu % linhas de outra loja', n; end if;
  select count(distinct loja) into n from gn_foco_listar(t_dono, hoje - 7, hoje);
  if n <> 2 then raise exception 'mestre devia ver 2 lojas, viu %', n; end if;
  begin perform * from gn_foco_listar(t_ze, hoje - 7, hoje); raise exception 'caixa não devia listar';
  exception when sqlstate '42501' then null; end;
  begin perform * from gn_foco_listar(t_dono, hoje - 90, hoje); raise exception 'período longo devia falhar';
  exception when raise_exception then if sqlerrm not like 'Período%' then raise; end if; end;
  raise notice 'OK: listar respeita a loja de cada um e o período';
end $$;

-- A tabela fica fechada para a chave pública; as funções abertas.
do $$ begin
  if has_table_privilege('anon', 'public.gn_foco_registros', 'SELECT') or has_table_privilege('anon', 'public.gn_foco_registros', 'INSERT') then
    raise exception 'anon não pode ler nem gravar a tabela direto';
  end if;
  if not has_function_privilege('anon', 'public.gn_foco_registrar(uuid,text,text,text,boolean)', 'EXECUTE')
     or not has_function_privilege('anon', 'public.gn_foco_listar(uuid,date,date)', 'EXECUTE') then
    raise exception 'anon precisa executar as funções';
  end if;
  raise notice 'OK: tabela fechada para a chave pública, funções liberadas';
  raise notice 'TUDO OK';
end $$;
