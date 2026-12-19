-- Fechar tabelas abertas, grupo 7 (19/12/2026): gn_escala_correcao.
-- Pedido do Tiago (18/12): "pode fechar", uma por vez, com o ok dele antes de cada uma.
--
-- Registro das correções de horário que a gerência faz ao confirmar presença
-- (gn-presenca.js grava com POST; a Home lê). Nenhum app altera nem apaga.
-- A chave pública continua gravando e lendo; deixa de poder alterar e apagar,
-- então uma correção feita não some nem muda depois. Sem mudança nos apps.
--
-- O mestre continua mexendo em tudo pelo painel do Supabase (papel postgres).
-- Desfazer: grant update, delete, truncate on public.gn_escala_correcao to anon, authenticated;

revoke update, delete, truncate, references, trigger on public.gn_escala_correcao from anon, authenticated;
