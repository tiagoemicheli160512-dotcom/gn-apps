-- Caixa: quem marcou como FECHADO e quando (antes só ficava quem abriu). Escritas pelo app ao fechar.
alter table public.gn_caixa_fechamento add column if not exists fechado_por text, add column if not exists fechado_em timestamptz;
