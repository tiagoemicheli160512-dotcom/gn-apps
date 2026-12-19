-- Fechar tabelas abertas (20/12/2026), PARTE 2 das Visitas da Manutenção: só depois do app novo
-- no ar (que grava pelas funções gn_manut_visita_*). Tira da chave pública (anon) e de
-- authenticated o direito de incluir, alterar e apagar em gn_manut_visitas. A leitura
-- continua aberta: a Home e o Check-list leem as visitas de hoje sem pedir senha.
-- As funções são do dono da tabela (postgres) e continuam gravando.
-- Para desfazer: grant insert, update, delete on public.gn_manut_visitas to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.gn_manut_visitas from anon, authenticated;
