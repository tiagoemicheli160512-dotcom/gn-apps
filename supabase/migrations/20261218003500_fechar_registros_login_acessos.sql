-- Fechar tabelas abertas, grupo 3 (18/12/2026, "Fechar" do Tiago): registros de login e acessos.
-- gn_login_tentativas: só verificar_login e gn_sessao_abrir gravam (SECURITY DEFINER); nenhum app lê.
-- gn_acessos: os apps só gravam (POST) e leem (GET); tirar da chave pública alterar e apagar.
-- Desfazer: disable row level security / grant all ... to anon, authenticated.
alter table public.gn_login_tentativas enable row level security;
revoke all on public.gn_login_tentativas from anon, authenticated;
revoke update, delete, truncate on public.gn_acessos from anon, authenticated;
