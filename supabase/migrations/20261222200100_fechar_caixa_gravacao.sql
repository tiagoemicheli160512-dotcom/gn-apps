-- Fechar tabelas abertas (22/12/2026), PARTE 2 do Caixa: SÓ DEPOIS do app novo no ar (Caixa e RH
-- gravam pelas funções gn_caixa_gravar e gn_rh_caixa_fotos_limpar) e com o ok do Tiago.
-- Antes de aplicar, conferir nos registros da API que ninguém mais grava direto nas 7 tabelas
-- (POST/PATCH/DELETE em /rest/v1/gn_caixa_*): gravação direta = aparelho com o app antigo aberto.
--
-- Tira da chave pública (anon) e de authenticated o direito de incluir, alterar e apagar. A
-- LEITURA continua aberta: Home, Painel, Lojas, Check-list, Pedidos, RH e o aviso diário leem
-- essas tabelas sem crachá. O dono (painel do Supabase) e as funções continuam gravando.
--
-- Para desfazer:
--   grant insert, update, delete on public.gn_caixa_fechamento, public.gn_caixa_comprovante,
--     public.gn_caixa_despesa, public.gn_caixa_suprimento, public.gn_caixa_gorjeta,
--     public.gn_caixa_cancelamento, public.gn_caixa_transferencia to anon, authenticated;
set local lock_timeout = '3s';
revoke insert, update, delete, truncate, references, trigger on
  public.gn_caixa_fechamento, public.gn_caixa_comprovante, public.gn_caixa_despesa,
  public.gn_caixa_suprimento, public.gn_caixa_gorjeta, public.gn_caixa_cancelamento,
  public.gn_caixa_transferencia
from anon, authenticated;
