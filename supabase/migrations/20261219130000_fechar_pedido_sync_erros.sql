-- Fechar tabelas abertas, grupo 5 (19/12/2026): gn_pedido_sync_erros.
-- Pedido do Tiago (18/12): "pode fechar", uma por vez, com o ok dele antes de cada uma.
--
-- Registro que o app Lojas grava quando um item da urgência não chega ao app Estoque
-- (POST com Prefer: return=minimal, gn-lojas.html). Nenhum app nem função lê a tabela.
-- Então a chave pública continua podendo GRAVAR registro novo, mas deixa de poder ler,
-- alterar ou apagar. Sem mudança nos apps.
--
-- O mestre continua lendo e mexendo em tudo pelo painel do Supabase (papel postgres).
-- Desfazer: grant select, update, delete, truncate on public.gn_pedido_sync_erros to anon, authenticated;

revoke select, update, delete, truncate, references, trigger on public.gn_pedido_sync_erros from anon, authenticated;
