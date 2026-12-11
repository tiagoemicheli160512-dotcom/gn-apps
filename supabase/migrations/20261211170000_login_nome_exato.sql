-- Login: nome conferido EXATO (sem diferenciar maiúscula), não por padrão ILIKE.
--
-- Até aqui as três funções que conferem nome + senha usavam `u.nome ILIKE p_nome`. ILIKE
-- trata % e _ como curinga: digitar "%" no nome casava com QUALQUER usuário, então bastava
-- acertar a senha de alguém (55 de 77 senhas tinham até 4 caracteres em 11/12/2026) para
-- entrar como essa pessoa — e, em _gn_estoque_autorizador, para autorizar como mestre.
-- existe_login_duplicado ainda deixava testar senhas sem registro nenhum.
-- Conferido em 11/12/2026: nenhum nome cadastrado tem %, _ ou \, e nenhuma tentativa de
-- login usou curinga (gn_login_tentativas).
--
-- lower(a) = lower(b) dá o mesmo resultado do ILIKE sem curinga (mesma regra de maiúscula),
-- então nenhum login que funciona hoje deixa de funcionar. Cada função mantém o btrim que
-- já tinha (só _gn_estoque_autorizador apara espaços). Nada muda nas telas.

CREATE OR REPLACE FUNCTION public._gn_estoque_autorizador(p_nome text, p_senha text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_nome text;
begin
  select u.nome into v_nome from gn_usuarios u
   where lower(u.nome) = lower(btrim(p_nome)) and u.senha = p_senha and u.ativo = true and lower(u.cargo) = 'mestre'
   limit 1;
  if v_nome is null then raise exception 'Nome ou senha inválidos, ou sem permissão (só mestre).'; end if;
  return v_nome;
end $function$;

CREATE OR REPLACE FUNCTION public.existe_login_duplicado(p_nome text, p_senha text, p_excluir_id integer DEFAULT NULL::integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_senha text;
BEGIN
  v_senha := NULLIF(p_senha, '');
  IF v_senha IS NULL AND p_excluir_id IS NOT NULL THEN
    SELECT senha INTO v_senha FROM gn_usuarios WHERE id = p_excluir_id;
  END IF;
  IF v_senha IS NULL THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM gn_usuarios u
    WHERE lower(u.nome) = lower(p_nome) AND u.senha = v_senha AND u.ativo = true
      AND (p_excluir_id IS NULL OR u.id <> p_excluir_id)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.verificar_login(p_nome text, p_senha text, p_app text DEFAULT NULL::text)
 RETURNS TABLE(id integer, nome text, cargo text, loja text, permissoes jsonb, senha_alterada_em timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ativo boolean;
  v_ok boolean;
BEGIN
  RETURN QUERY
    SELECT u.id, u.nome, u.cargo, u.loja, u.permissoes, u.senha_alterada_em
    FROM gn_usuarios u
    WHERE lower(u.nome) = lower(p_nome) AND u.senha = p_senha AND u.ativo = true;

  -- FOUND lido na hora: o INSERT abaixo mexe nele.
  v_ok := FOUND;

  IF v_ok THEN
    BEGIN
      INSERT INTO gn_login_acessos (usuario_id, nome, cargo, loja, app)
      SELECT u.id, u.nome, u.cargo, u.loja, p_app
        FROM gn_usuarios u
       WHERE lower(u.nome) = lower(p_nome) AND u.senha = p_senha AND u.ativo = true;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    RETURN;
  END IF;

  SELECT bool_or(u.ativo) INTO v_ativo
  FROM gn_usuarios u WHERE lower(u.nome) = lower(p_nome);

  INSERT INTO gn_login_tentativas (nome, motivo, app)
  VALUES (
    p_nome,
    CASE
      WHEN v_ativo IS NULL THEN 'usuario_nao_encontrado'
      WHEN NOT v_ativo THEN 'usuario_inativo'
      ELSE 'senha_incorreta'
    END,
    p_app
  );
END;
$function$;
