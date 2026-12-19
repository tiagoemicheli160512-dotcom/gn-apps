-- Fechar tabelas abertas, grupo 6 (19/12/2026): as 4 tabelas do app Comandas.
-- Escolha do Tiago: "Fechar as 4". O app Comandas (gn-comandas.html) aparece no menu da Home,
-- mas só guardam 7 registros, todos da Bangu entre 10/08 e 22/08/2026 (4 comandas, 2 preços,
-- 1 mapa de mesas; nenhum item lançado), e a API pública não tocou nelas nas últimas 24h
-- (conferido em 19/12/2026). Nenhuma função do banco usa. Os 7 registros ficam guardados.
-- Efeito combinado: quem abrir o Comandas não consegue mais ler nem salvar até o app ser
-- ajustado para usar funções com crachá.
--
-- O mestre continua mexendo em tudo pelo painel do Supabase (papel postgres).
-- Desfazer: alter table ... disable row level security; grant all on ... to anon, authenticated;

alter table public.gn_comandas              enable row level security;
alter table public.gn_comanda_itens         enable row level security;
alter table public.gn_comanda_precos        enable row level security;
alter table public.gn_comandas_mesas_layout enable row level security;

revoke all on public.gn_comandas              from anon, authenticated;
revoke all on public.gn_comanda_itens         from anon, authenticated;
revoke all on public.gn_comanda_precos        from anon, authenticated;
revoke all on public.gn_comandas_mesas_layout from anon, authenticated;
