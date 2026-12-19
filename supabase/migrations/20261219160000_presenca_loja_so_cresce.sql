-- Fechar tabelas abertas, grupo 8 (19/12/2026): gn_presenca_loja.
-- Pedido do Tiago (18/12): "pode fechar", uma por vez, com o ok dele antes de cada uma.
--
-- Registro de "Você está na loja?" (gn-presenca.js grava com POST e confere se já confirmou;
-- a Home lê). Nenhum app altera nem apaga. A chave pública continua gravando e lendo;
-- deixa de poder alterar e apagar, então uma confirmação de presença não some nem muda depois.
-- Sem mudança nos apps.
--
-- O mestre continua mexendo em tudo pelo painel do Supabase (papel postgres).
-- Desfazer: grant update, delete, truncate on public.gn_presenca_loja to anon, authenticated;

revoke update, delete, truncate, references, trigger on public.gn_presenca_loja from anon, authenticated;
