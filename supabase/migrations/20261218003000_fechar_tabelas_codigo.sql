-- Fechar tabelas abertas, grupo 1 de N: tabelas de código (18/12/2026).
-- Pedido do Tiago: "pode fechar" as tabelas que a chave pública pode apagar ou mudar,
-- uma por vez, com o ok dele antes de cada uma.
--
-- gn_apps (0 linhas), gn_apps_chunks (1) e gn_html_chunks (1) guardavam HTML servido pelas
-- Edge Functions gn-<loja>. Essas funções leem com a chave de serviço, que não depende de
-- RLS nem destas permissões. Nenhum app do repositório usa as três, e nenhuma chamada da
-- API pública tocou nelas nas últimas 24h (conferido em 18/12/2026).
--
-- O mestre continua mexendo em tudo pelo painel do Supabase (papel postgres).
-- Desfazer: alter table ... disable row level security; grant all on ... to anon, authenticated;

alter table public.gn_apps        enable row level security;
alter table public.gn_apps_chunks enable row level security;
alter table public.gn_html_chunks enable row level security;

revoke all on public.gn_apps        from anon, authenticated;
revoke all on public.gn_apps_chunks from anon, authenticated;
revoke all on public.gn_html_chunks from anon, authenticated;
