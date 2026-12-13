-- "Dia sem delivery" no fechamento de caixa (gn-caixa.html, 13/12/2026).
-- Mesmo desenho de sem_nota10_por/em: nome conferido por senha (verificar_login) e hora.
-- Só acrescenta duas colunas que aceitam vazio; nenhum dado existente muda.
alter table public.gn_caixa_fechamento
  add column if not exists sem_delivery_por text,
  add column if not exists sem_delivery_em timestamptz;
