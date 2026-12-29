-- Função que confere o crachá renova gn_sessoes.ultimo_uso. Marcada STABLE, a API a chama em
-- transação só de leitura e o UPDATE é recusado (erro 405): as telas Histórico e Conferência não abriam.
alter function public.gn_historico_listar(uuid, timestamptz, timestamptz, text[], text[], text, bigint, boolean) volatile;
alter function public.gn_conferencia_listar(uuid) volatile;
alter function public.gn_alerta_diario_listar(uuid, text, date, date) volatile;
alter function public._gn_conf_mestre(uuid) volatile;
alter function public._gn_alerta_diario_loja(uuid, date) volatile;
