-- Fechar tabelas abertas (19/12/2026), PARTE 2 dos Gastos da Manutenção: fecha gn_manut_gastos
-- para a chave pública. Só aplicar DEPOIS que o app Manutenção novo (que usa
-- gn_manut_gastos_listar / gn_manut_gasto_gravar / gn_manut_gasto_excluir) estiver no ar,
-- com o ok do Tiago.
-- O mestre continua mexendo em tudo pelo painel do Supabase (papel postgres).
-- Desfazer: alter table public.gn_manut_gastos disable row level security;
--           grant all on public.gn_manut_gastos to anon, authenticated;
alter table public.gn_manut_gastos enable row level security;
revoke all on public.gn_manut_gastos from anon, authenticated;
