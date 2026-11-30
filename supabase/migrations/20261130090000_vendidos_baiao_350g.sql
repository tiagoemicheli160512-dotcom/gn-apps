-- "O baião é só a guarnição de baião, de 350 g, não leva carne de sol." (30/11/2026)
-- BAIAO PARA UM (350G) estava ligado à ficha 052 (Baião para um), que é o combo executivo
-- (com refrigerante e sorvete). O certo é 350 g do lote da ficha 165 (Ficha de baião de
-- dois, rende 1,535 kg): fator 0,35 ÷ 1,535 = 0,228. Aplicado pela API; este é o registro.
update gn_vendidos_itens set ficha_num = 165, custo_fator = 0.228, custo_obs = null, categoria = 'GUARNIÇÕES'
 where id = 'card2_baiao_para_um_350g';
-- "A guarnição leva 400 g": GUARNICAO BAIAO DE 2 = 400 g do lote da ficha 165 (0,4 ÷ 1,535 = 0,2606).
update gn_vendidos_itens set ficha_num = 165, custo_fator = 0.2606, custo_obs = null, categoria = 'GUARNIÇÕES'
 where id = 'card2_guarnicao_baiao_de_2';
