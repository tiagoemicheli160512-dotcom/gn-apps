-- gn_usuarios_publico é só para ler; quem grava é gn_usuario_salvar, com crachá (25/12/2026).
revoke insert, update, delete, truncate, references, trigger on public.gn_usuarios_publico from public, anon, authenticated;
