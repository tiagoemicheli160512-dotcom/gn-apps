-- Rendimento do caderno (abril) guardado ao lado do rendimento corrigido.
-- As fichas de produção somavam o peso CRU como rendimento (5 kg de arroz → "5,85 kg"),
-- mas os pratos pedem o peso PRONTO (0,2 kg de arroz no prato). Corrigir só o
-- `rendimento` acerta o estoque (gnEstoque.expandirFicha divide por ele), mas o custo de
-- subficha com custo_caderno (gnFichas.custoFicha) usa a proporção de abril — então ele
-- multiplica por rendimento_caderno / rendimento pra continuar batendo com o estoque.
-- Nulo = o rendimento nunca foi corrigido (fator 1).
alter table public.gn_fichas_tecnicas add column if not exists rendimento_caderno numeric;
comment on column public.gn_fichas_tecnicas.rendimento_caderno is
  'Rendimento original do caderno (peso cru somado), guardado quando o rendimento foi corrigido pro peso pronto. Nulo = nunca corrigido.';
