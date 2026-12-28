-- Rodar dentro de uma transação que é desfeita. Falha = exceção. Usuários de mentira.
do $t$
declare a int; b int; ta uuid; ta2 uuid; tb uuid; e text; n int;
begin
  insert into gn_usuarios (nome, cargo, loja, permissoes, ativo, senha, senha_alterada_em) values ('ZZ Teste Um','mestre','GERAL','{}',true,'segredo1', now()-interval '1 day') returning id into a;
  insert into gn_usuarios (nome, cargo, loja, permissoes, ativo, senha, senha_alterada_em) values ('ZZ Teste Dois','caixa','BANGU','{}',true,'segredo2', now()-interval '1 day') returning id into b;
  select token into ta from gn_sessao_abrir('ZZ Teste Um','segredo1','t'); select token into ta2 from gn_sessao_abrir('ZZ Teste Um','segredo1','t');
  select token into tb from gn_sessao_abrir('zz teste dois','segredo2','t');
  if ta is null or tb is null then raise exception 'login certo não abriu'; end if;
  -- não bloqueia nem rebaixa a si mesmo
  begin perform gn_usuario_salvar(ta, a, '{"ativo":false}'); raise exception 'X1'; exception when sqlstate '22023' then null; end;
  begin perform gn_usuario_salvar(ta, a, '{"cargo":"caixa"}'); raise exception 'X2'; exception when sqlstate '22023' then null; end;
  begin perform gn_usuario_salvar(tb, a, '{"ativo":false}'); raise exception 'X3'; exception when sqlstate '42501' then null; end;
  -- nome + senha repetidos; nome repetido sem senha nova
  begin perform gn_usuario_salvar(ta, b, '{"nome":"zz teste um","senha":"segredo1"}'); raise exception 'X4'; exception when sqlstate '22023' then null; end;
  begin perform gn_usuario_salvar(ta, b, '{"nome":"ZZ Teste Um"}'); raise exception 'X5'; exception when sqlstate '22023' then null; end;
  -- editar sem senha não derruba; senha nova derruba
  perform gn_usuario_salvar(ta, b, '{"nome":"ZZ Teste Dois","loja":"CAXIAS"}');
  if (select revogado_em from gn_sessoes where token = tb) is not null then raise exception 'X6'; end if;
  perform gn_usuario_salvar(ta, b, '{"senha":"outrasenha"}');
  if (select revogado_em from gn_sessoes where token = tb) is null then raise exception 'X7'; end if;
  -- quem troca a própria senha fica com o crachá em uso e perde os outros
  perform gn_usuario_minha_conta(ta, 'ZZ Teste Um', 'novasenha1');
  if (select revogado_em from gn_sessoes where token = ta) is not null or (select revogado_em from gn_sessoes where token = ta2) is null then raise exception 'X8'; end if;
  -- bloquear derruba
  select token into tb from gn_sessao_abrir('ZZ Teste Dois','outrasenha','t');
  perform gn_usuario_salvar(ta, b, '{"ativo":false}');
  if (select revogado_em from gn_sessoes where token = tb) is null then raise exception 'X9'; end if;
  perform gn_usuario_salvar(ta, b, '{"ativo":true}');
  -- limite: 9 erros entra, 10 espera (certa também), acerto e senha nova zeram, 15 min libera
  delete from gn_login_acessos where usuario_id in (a, b);
  update gn_usuarios set senha_alterada_em = now()-interval '1 day' where id in (a, b);
  insert into gn_login_tentativas (nome, motivo, app, criado_em) select 'zz teste dois ', 'senha_incorreta', 't', now()-interval '5 min' from generate_series(1,9);
  select count(*) into n from verificar_login('ZZ Teste Dois','outrasenha','t'); if n <> 1 then raise exception 'X10'; end if;
  delete from gn_login_acessos where usuario_id = b;
  insert into gn_login_tentativas (nome, motivo, app, criado_em) values ('ZZ TESTE DOIS','senha_incorreta','t', now()-interval '4 min');
  begin perform verificar_login('ZZ Teste Dois','outrasenha','t'); raise exception 'X11'; exception when sqlstate 'GN429' then get stacked diagnostics e = message_text; if e not like '%Espere 10 minuto%' then raise exception 'X12 %', e; end if; end;
  begin perform gn_sessao_abrir('ZZ Teste Dois','outrasenha','t'); raise exception 'X13'; exception when sqlstate 'GN429' then null; end;
  select count(*) into n from verificar_login('ZZ Teste Um','novasenha1','t'); if n <> 1 then raise exception 'X14 outro nome travou'; end if;
  insert into gn_login_acessos (usuario_id, nome, criado_em) values (b, 'ZZ Teste Dois', now()-interval '1 min');
  select count(*) into n from verificar_login('ZZ Teste Dois','outrasenha','t'); if n <> 1 then raise exception 'X15'; end if;
  delete from gn_login_acessos where usuario_id = b; update gn_usuarios set senha_alterada_em = now() where id = b;
  select count(*) into n from verificar_login('ZZ Teste Dois','outrasenha','t'); if n <> 1 then raise exception 'X16'; end if;
  delete from gn_login_acessos where usuario_id = b; update gn_usuarios set senha_alterada_em = now()-interval '1 day' where id = b;
  update gn_login_tentativas set criado_em = now()-interval '16 min' where lower(btrim(nome)) = 'zz teste dois';
  select count(*) into n from verificar_login('ZZ Teste Dois','outrasenha','t'); if n <> 1 then raise exception 'X17'; end if;
  -- autorização do mestre
  if _gn_estoque_autorizador('zz teste um','novasenha1') <> 'ZZ Teste Um' then raise exception 'X18'; end if;
  for i in 1..20 loop begin perform _gn_estoque_autorizador('ZZ Teste Um','errada'); raise exception 'X19'; exception when sqlstate 'P0001' then if sqlerrm = 'X19' then raise; end if; end; end loop;
  begin perform _gn_estoque_autorizador('ZZ Teste Um','novasenha1'); raise exception 'X20'; exception when sqlstate 'GN429' then null; end;
  if has_function_privilege('anon','public.existe_login_duplicado(text,text,integer)','execute') or has_function_privilege('anon','public._gn_login_repetido(text,text,integer)','execute') then raise exception 'X21'; end if;
  raise exception 'TUDO CERTO';
end $t$;
