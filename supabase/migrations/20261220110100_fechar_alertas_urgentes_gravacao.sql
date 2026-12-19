-- Fechar tabelas abertas (20/12/2026), PARTE 2 dos Alertas urgentes: só depois do app novo no
-- ar (a Home grava pelas funções gn_alerta_*). Tira da chave pública (anon) e de
-- authenticated o direito de incluir, alterar e apagar em gn_alertas_urgentes e
-- gn_alertas_leitura. A leitura continua aberta: a Home das lojas confere os alertas a cada
-- 15 segundos sem pedir senha. As funções são do dono das tabelas (postgres) e continuam
-- gravando.
-- Para desfazer: grant insert, update, delete on public.gn_alertas_urgentes, public.gn_alertas_leitura to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.gn_alertas_urgentes from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.gn_alertas_leitura from anon, authenticated;
