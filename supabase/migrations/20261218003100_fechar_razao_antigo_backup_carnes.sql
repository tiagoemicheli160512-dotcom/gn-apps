-- Fechar tabelas abertas, grupo 2 (18/12/2026, "Fechar" do Tiago): Razão antigo e cópia de carnes.
-- razao_months (9), razao_categories (1), razao_fixed_items (1): sobra do Razão antigo dentro do
-- banco do GN (o Razão novo usa outro projeto Supabase). checklist_carnes_backup_pre_flatten (63):
-- cópia de segurança antiga do Check-list. Nenhum app do repositório usa as quatro; nenhuma chamada
-- da API pública em 24h. O mestre segue vendo tudo pelo painel.
-- Desfazer: disable row level security + grant all to anon, authenticated.
alter table public.razao_months enable row level security;
alter table public.razao_categories enable row level security;
alter table public.razao_fixed_items enable row level security;
alter table public.checklist_carnes_backup_pre_flatten enable row level security;
revoke all on public.razao_months from anon, authenticated;
revoke all on public.razao_categories from anon, authenticated;
revoke all on public.razao_fixed_items from anon, authenticated;
revoke all on public.checklist_carnes_backup_pre_flatten from anon, authenticated;
