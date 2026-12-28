-- Quem lançou o cover do dia (Caixa ou Check-list). Só acrescenta a coluna.
alter table public.gn_trios_agenda add column if not exists couver_lancado_por text;
