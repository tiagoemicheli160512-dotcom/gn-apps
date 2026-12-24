-- Fechar tabelas abertas, grupo 4 (19/12/2026): gn_entregas.
-- Pedido do Tiago (18/12): "pode fechar", uma por vez, com o ok dele antes de cada uma.
--
-- gn_entregas está vazia desde que foi criada (0 linhas, 0 gravações), nenhum app do
-- repositório nem função do banco usa, e nenhuma chamada da API pública tocou nela nas
-- últimas 24h (conferido em 19/12/2026). As entregas reais moram em gn_recebimentos; a view
-- gn_entregas_pendentes_resumo (app Estoque) não depende desta tabela.
--
-- O mestre continua mexendo em tudo pelo painel do Supabase (papel postgres).
-- Desfazer: alter table public.gn_entregas disable row level security;
--           grant all on public.gn_entregas to anon, authenticated;

alter table public.gn_entregas enable row level security;
revoke all on public.gn_entregas from anon, authenticated;
