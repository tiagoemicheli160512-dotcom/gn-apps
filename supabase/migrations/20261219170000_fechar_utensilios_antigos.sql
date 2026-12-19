-- Fechar tabelas abertas, grupo 9 (19/12/2026): gn_utensilios_catalogo e gn_utensilios_contagem.
-- Pedido do Tiago (18/12): "pode fechar", uma por vez, com o ok dele antes de cada uma.
--
-- Eram do módulo "Utensílios" do app Manutenção, que saiu em 22/11/2026 (a aba não aparece
-- mais e o link antigo cai na primeira aba). Nenhum outro app nem função usa. Guardam 1 item
-- de catálogo e nenhuma contagem; os dados ficam guardados. O controle de utensílios por loja
-- é o do Check-list (gn_lojas.all_data.utensilios_saldo), que não muda.
--
-- O mestre continua mexendo em tudo pelo painel do Supabase (papel postgres).
-- Desfazer: alter table ... disable row level security; grant all on ... to anon, authenticated;

alter table public.gn_utensilios_catalogo enable row level security;
alter table public.gn_utensilios_contagem enable row level security;
revoke all on public.gn_utensilios_catalogo from anon, authenticated;
revoke all on public.gn_utensilios_contagem from anon, authenticated;
