-- Senhas embaralhadas, fase B de 2 (14/12/2026). SEM VOLTA: apaga as senhas em texto legível.
--
-- Desde a fase A (11/12, 16:03) o login, o crachá e o autorizador do mestre conferem
-- só pelo hash (senha_hash, bcrypt). O texto legível ficou guardado como reserva.
-- Conferido antes desta fase: o hash confere com o texto legível em todos os usuários,
-- e nos dias seguintes à fase A os logins seguiram normais.
--
-- Esta fase:
--   • deixa a coluna senha aceitar vazio;
--   • o gatilho passa a apagar o texto legível logo depois de embaralhar: qualquer senha
--     gravada daqui em diante (telas pelas funções do crachá, painel do Supabase) vira
--     só hash, sem mudar nenhuma tela;
--   • apaga as senhas em texto que já existem.
-- O que muda para o Tiago: ninguém mais consegue ver a senha de ninguém, nem pelo painel.
-- Quem esquecer recebe uma senha nova definida pelo mestre (app Usuários).
-- existe_login_duplicado: editando sem trocar a senha, não há mais texto para comparar,
-- então a checagem só acontece quando uma senha nova é digitada (já tratado na fase A).

alter table public.gn_usuarios alter column senha drop not null;

create or replace function public._gn_usuarios_senha_hash()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if new.senha is not null
     and (tg_op = 'INSERT' or new.senha is distinct from old.senha or new.senha_hash is null) then
    new.senha_hash := extensions.crypt(new.senha, extensions.gen_salt('bf', 8));
  end if;
  -- Fase B: o texto legível nunca fica guardado.
  if new.senha is not null and new.senha_hash is not null then
    new.senha := null;
  end if;
  return new;
end $function$;

-- Segurança extra: só apaga o texto de quem já tem hash conferido com ele.
update public.gn_usuarios
   set senha = null
 where senha is not null
   and senha_hash is not null
   and senha_hash = extensions.crypt(senha, senha_hash);
