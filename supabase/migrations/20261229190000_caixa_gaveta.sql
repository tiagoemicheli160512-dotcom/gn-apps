-- Sobra ou falta de dinheiro na gaveta, gravada ao fechar o caixa (29/12/2026, pedido do Tiago).
-- dif_caixa = contado − (dinheiro lançado − saídas); positivo = sobra. dif_motivo só quando passa do limite.
-- Só acrescenta: a gravação é a de sempre (gn_caixa_gravar aceita coluna nova).
alter table public.gn_caixa_fechamento add column if not exists dif_caixa numeric;
alter table public.gn_caixa_fechamento add column if not exists dif_motivo text;
notify pgrst, 'reload schema';
