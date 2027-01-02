# gn-apps — Gigante Nordestino

Suite de apps HTML/JS independentes (`public/*.html`) pra gestão de uma rede de restaurantes.

## Lojas — regra de escopo (Maglia)

A rede tem duas categorias de loja:

- **As 11 lojas originais**: Bangu, Caxias, São Gonçalo, Norte Shopping, Boulevard, Nova
  Iguaçu, Pedreira, Nova América, Campo Grande, Itaquera, Guarulhos.
- **Maglia**: 12ª loja, operação independente mas gerida pelo grupo. Cadastrada em
  `public/gn-lojas-config.js` (`GN_LOJAS`), a fonte canônica de lojas usada pela maioria
  dos apps.

**Regra combinada com o usuário**: qualquer mudança pedida só deve afetar a Maglia quando
o pedido citar "Maglia" explicitamente pelo nome. Sem essa menção, a mudança é só pras 11
lojas originais — não assumir que "todas as lojas"/"as lojas" no pedido inclui a Maglia por
padrão.

Na prática, como a Maglia está em `GN_LOJAS`, ela entra automaticamente em qualquer
listagem/loop que itere essa fonte central — então pedidos que não mencionam Maglia às
vezes exigem excluí-la explicitamente do que está sendo feito (ver
`LOJA_FORA_CONSOLIDADO`/`_lojasFatConsolidado()` em `gn-home.html` — consolidado de
faturamento exclui a Maglia por padrão) ou, se o pedido for sobre um recurso que a Maglia
não usa, escondê-lo só pra ela (ver `ABAS_FORA_MAGLIA`/`aplicarRestricaoAbasMaglia()` em
`gn-checklist.html` — abas Banda e Carnes escondidas só pra Maglia).

Diferenças já confirmadas da Maglia em relação às 11 lojas:
- Cardápio: compartilhado com as demais (fichas técnicas continuam globais) — decisão
  consciente do usuário pra não mudar a arquitetura de fichas.
- Gorjetas: cada loja já calcula pool de rateio isolado, nenhuma mudança necessária.
- Faturamento: nunca soma no consolidado/Faturamento Total do Painel de Gestão — só
  aparece individualmente (ranking, tabela, card próprio, linha do relatório).
- Cor de identidade: verde (`#059669`).
- Abas do app Check-list: não usa Banda nem Carnes.

## Loja inativa — status, não exclusão

Loja que encerrou a operação é **inativada**, nunca apagada (Painel › Trocar loja › 🏬 Ativar /
inativar loja; só com nome + senha de um usuário cargo mestre, conferidos no banco pela RPC
`gn_loja_status_definir`). O status mora em `gn_lojas_status` (sem linha = ativa) e é lido por
`gn-lojas-config.js`, que marca `inativa: true` na entrada de `GN_LOJAS` — a loja **continua**
em `GN_LOJAS`, então nome, cor e todo o histórico seguem legíveis.

- Tudo que **cobra, compara ou conta** lojas (pendência, atraso, acompanhamento, ranking,
  consolidado, metas de visita) usa só as que operam: `gnLojasOperando()` / `!l.inativa`. No
  Painel isso já vem de `LOJAS_TODAS`/`LOJAS_LISTA`. Lista nova que itere `GN_LOJAS` pra cobrar
  alguma coisa precisa do mesmo filtro.
- O que é **histórico/soma do que aconteceu** (ex.: total já pedido da semana em Pedidos) NÃO
  filtra — senão some dado real.
- Usuário da loja inativa (sessão com a loja dela) vê o bloqueio de tela inteira
  (`gnBloqueioLojaInativa`) em todos os apps; mestre/supervisão (GERAL) seguem entrando e abrem
  a loja pelo grupo "Inativas · só histórico" do seletor.

## Calendário de semanas — regra que não se quebra

A comissão fecha por semana. O índice da semana é a **chave** de `gn_comissoes.all_data`, e
essa chave **não guarda ano**: 2026 ocupa os índices 0–51, 2027 os 52–103.

**Ao acrescentar um ano, só ANEXE no fim de `public/gn-comissoes-calendario.js`.** Mexer na
ordem ou regerar o arquivo só com o ano novo faz o índice 37 (hoje 21/09/2026) passar a
significar uma semana de outro ano — e todo o histórico de escala, faltas, férias e repique
é reinterpretado de uma vez, sem erro nenhum aparecendo na tela.

A regra de cada ano: semana ISO, segunda a domingo, numerada pelo número ISO do próprio ano,
omitindo a semana 1 quando a segunda dela cai no ano anterior. A última semana atravessa o
réveillon de propósito (28/12–03/01) e é paga como uma semana só.

Os dias trazem o ano (`y`) e cada semana o ano da sua segunda (`ano`); nunca monte a data de
um dia a partir de dia+mês chutando o ano. Quem consome: `gn-checklist.html`, `gn-home.html`,
`gn-caixa.html`, `gn-avaliacoes-pesos.js`, e o `_buildCAL()` **próprio** de
`gn-comissoes.html` (que ancora em 05/01/2026 e anda de 7 em 7 dias — tem que continuar
dando o mesmo índice). No banco, `gn_repique_calendario` espelha esse calendário e é
conferida por md5 contra o arquivo.

**Virada do ano (25/12/2026, pedido do dono: "muito importante", tudo continuar 100% em 2027).** Todo total por mês
ou por ano é de **um ano só**: semana pertence ao ano da sua segunda. Agrupar `CAL` só por `month` junta junho de 2026
com o de 2027 — no Gorjetas e na Mestra use `_mesesDoAno(_anoRel())`. Data de um dia = `day.y`, nunca `sem.year`.
- Gorjetas: leitura ou envio de uma loja não vale depois que trocaram de loja (`loja` capturada no começo); trocar com
  edição por gravar espera gravar (`_abrirLoja`, marca `envioPendente`). A Mestra abre sempre na semana vigente.
- Mestra: CMV = venda do Check-list × notas das Entradas (igual à Gestão); lojas do Check-list casam por `CHK_TO_MESTRA`.
- Check-list › Gestão: mês e data de antes do app vêm de `gn_venda_historico`; data especial compara pelo **nome**
  (`_gestaoDataAnoAnt`); CMV só com as notas da própria loja (`_gestaoEntradasDaLoja`); repique não é venda.
- **Fim de 2027**: acrescentar 2028 no calendário (arquivo + `gn_repique_calendario`) e nas listas de feriados.
Teste: `e2e_virada_2027.js`.

## Nota de entrada mora na semana da data dela

`gn_lojas.all_data.entradasAll` é guardado por `LOJA|segunda` — e essa segunda é a da
**`dataNF`**, não a da semana aberta na tela (desde 05/12/2026, `_confirmarSemanaDaNota` em
`gn-lojas.html`). Cargo de loja só vê a semana atual, então antes a nota atrasada caía na
semana corrente e virava entrada fantasma (Carnes do Check-list, picanha da Boulevard).

- Quem lê nota decide pela data: `gn_nf_semana`, `_carregarCarnesAutoLojas` (ignora nota com
  data fora da semana) e o próprio bucket.
- A nota lançada **nesta** semana com data de outra continua visível e cobrável aqui: o id
  começa por `Date.now()` e `_notasLancadasAquiEmOutraSemana()` (Lojas) usa isso.
- Cobrança de "nota da semana" é por **valor da semana fechada** (`gn_nf_semana`: recebido na
  Entrega × NF lançada, corte na metade) — trava do Lojas, Painel › Atenção e card da loja na
  Home. Nunca casar fornecedor por nome: o do Pedido é curto ("COCA COLA") e o da nota é a
  razão social ("RIO DE JANEIRO REFRESCOS LTDA.") — foi o que gerou aviso falso em massa.
- **Recebido entra na semana em que chegou** (desde 12/12/2026, `gn_nf_semana`): `chegou_em` ou,
  sem ele, a **menor** data entre a confirmação (`validado_em`) e a entrega prevista
  (`gn_provisoes.data_entrega`) — não mais o dia do clique. Itaquera travou na semana 30/11 com os
  petiscos de 24/11 marcados "não chegou" em 30/11 e corrigidos em 11/12: nenhuma nota com a data
  certa cobria a semana cobrada. Medido em 141 confirmações fora da semana: depois da prevista, a
  nota cai na semana prevista 56× contra 30× na da confirmação; antes da prevista, 26× na da
  confirmação contra 0×. A entrega que de fato chegou atrasada fica na semana prevista (a metade
  absorve). Itaquera 23/11 e 30/11 liberadas (mesmos petiscos).
- **A trava mostra nota a nota** (desde 12/12/2026 — Itaquera "lançou e não aparece": as notas
  estavam com data da semana atual). `rpc gn_nf_semana_notas(p_slug, p_semana)` dá o que compõe o
  recebido daquela semana por fornecedor × número digitado na Entrega (mesma semana e liberações do
  `gn_nf_semana` — manter os dois iguais; a soma bate com o `rec`). `_nfSemanaDetalhe` (pura, sobre
  `entradasAll`) separa: lançada com data da semana, **lançada com data de outra semana** (⚠️ diz a
  data e pra qual semana foi — corrigir a Data NF), não lançada e o que chegou **sem número** de nota.
  Aparece na trava e num card no topo das Entradas (`#nfSemanaCobrada`, a trava some lá por ser a
  porta). Falha de rede = sem detalhe, a trava não muda. Teste: `e2e_nf_semana_errada.js`.
  **Nos outros apps também** (desde 14/12/2026 — Norte Shopping "já lançou tudo" e voltou a travar: a tela
  do `gn-nf-acesso.js` só dizia recebido × lançado). `rpc gn_nf_semana_notas_situacao(p_loja, p_slug,
  p_semana)` faz a mesma separação no banco (certa / outra com `data_nf` / falta / sem_numero; nota liberada
  pelo mestre fica fora); a trava busca só pras semanas pendentes (`calcular(..., {comNotas: true})` — o card
  da Home não). Mostra até 10 não lançadas. Campo com duas notas ("123-456") divide o valor entre elas
  (nos dois lados), senão o total dobrava. Teste: `e2e_nf_acesso_nota_a_nota.js`.
- Trava (desde 05/12/2026): toda semana fechada pendente **desde 21/12** (era 23/11; o dono mudou em 26/12/2026: nota antiga não trava
  ninguém) continua cobrada, não só a última. Data em dois lugares: `DESDE` (`gn-nf-acesso.js`) e `NF_TRAVA_SEMANA_DESDE` (Lojas).
  Corrigir valor de nota já lançada baixa o total da semana e pode travar a loja: conferir o `gn_nf_semana` de antes e depois (Nova Iguaçu, 26/12). No Lojas é leve (só Entradas) pra quem tem a aba; nos **outros** apps
  (`gn-nf-acesso.js`, carregado junto do `gn-semlanc-acesso.js`) fecha tudo pra gerente e sub
  até lançar. Motivo: na Caxias quem abre o Lojas é a estoquista (sem Entradas) e a trava de
  dentro do Lojas nunca pegava ninguém. Script novo que cobre lojas precisa entrar nos dois.
- **Liberação manual** (desde 07/12/2026): linha em `gn_nf_liberacoes (loja_slug, semana)` tira
  o recebido daquela loja/semana de dentro do `gn_nf_semana` — a semana some da cobrança em
  todos os apps de uma vez, sem mexer em nota nem em Entrega. Só por SQL, com motivo e auditoria
  `LIBERAR_TRAVA_NF` em `gn_chk_auditoria`. Primeira: Norte Shopping 23/11 (JBS 1240966 e 3686711
  recebidas e nunca lançadas — a trava estava certa; liberada pra não parar a loja).
- **Nota por nota** (desde 07/12/2026, **só aviso**, não trava): `gn_nf_notas_faltando(p_lojas
  {userKey: slug})` lista cada número digitado na Entrega (`gn_recebimentos.nota_numero`) que
  não existe no `nf` de nenhuma nota das Entradas da loja. Só dígitos, sem zero à esquerda;
  ponto, vírgula e espaço são do número quando agrupam de 3 em 3, mas separam notas entre
  números de 4+ dígitos ("058263,058264", desde 18/12/2026); traço e barra separam duas notas;
  menos de 3 dígitos não é nota. A regra mora em `gn_nf_tokens` (banco), `_nfNumTokens` (Lojas)
  e `gnNfSemana.tokens` — mudar nos três juntos. Teste: `e2e_nf_tokens_virgula.js`. Aparece em Lojas › Entradas (some na hora o que já foi lançado no aparelho) e no
  Painel › Atenção (recebida há 2 dias ou mais). Motivo: a regra por valor deixava passar
  nota lançada com valor errado cobrindo as que faltavam (Nova Iguaçu: 3 de 41 lançadas, sem
  trava). A Entrega recusa "000001"/"1" — sem nota é "Chegou sem nota".
  **Nota de conferência / nota manual** (desde 17/12/2026, dono: "só pra não travar"): não é NF e
  nunca casa com as Entradas, então vai como "Chegou sem nota fiscal" com motivo próprio
  (`EP_DOC_NAO_FISCAL`): `nota_numero` vazio, número do documento só na observação (`DOC: …`).
  Fica fora da cobrança e da trava nota a nota. Teste: `e2e_entrega_nota_nao_fiscal.js`.
- **Nota por nota vira trava a partir de 21/12/2026** (`gnNfSemana.NOTAS_COMECA`, decisão do
  dono): nota digitada na Entrega e sem lançar há **mais de 7 dias** (`NOTAS_DIAS`) fecha os
  outros apps pra gerente/sub (`gn-nf-acesso.js`, `notasAtrasadas`) e, no Lojas, entra na
  trava leve (`_calcularNotasFiscaisPendentes` embrulha a de semana). Antes de 21/12 é só aviso.
  Cada nota libera sozinha quando o número aparece nas Entradas.
  **Só nota nova trava** (17/12/2026, decisão do dono: "Só notas novas"): a trava só conta nota
  **recebida** a partir de `NOTAS_RECEBIDAS_DESDE` (= 21/12; `gnNfSemana.notaCobravel`, nos dois
  lugares: `gn-nf-acesso.js` e `_calcularNotasFiscaisPendentes` do Lojas). As de antes (270 em 10
  lojas, com "1234", CNPJ e dígito trocado no meio) continuam só no aviso e no Painel › Atenção.
  **Número repetido** (28/12/2026, pedido do dono): para o recebido a partir de 04/01/2027 o prazo conta das entregas novas, não da
  primeira vez que o número apareceu ("1212" toda semana ficava com data de novembro e nunca travava), e a liberação do mestre vale só
  para o que chegou até o dia dela. Só no banco; antes de 04/01, tudo igual. Teste: `tests/sql/nf_numero_repetido_teste.sql`.
- **A lista das Entradas separa pelo prazo** (29/12/2026, pedido do dono; `_nfFaltandoPartes`, Lojas): 🔒 Travando agora, ⏳ No prazo (diz o dia em
  que trava) e 📁 Antigas (antes de 21/12, fechada; a Boulevard tinha 123 em cima das 8 que contam). A recebida por último em cima; título e soma só
  das que contam. Só organiza, a trava não mudou. Teste: `e2e_nf_faltando_prazo.js`.
- **Valor diferente** (só aviso, nunca trava): `gn_nf_notas_faltando(..., p_incluir_valor
  true)` devolve também `situacao='valor'` — nota lançada (número único no campo) cujo total
  fica fora de 70–130% e a mais de R$ 50 tanto da soma quanto do maior valor da Entrega (a
  mesma NF pode vir dividida em dois fornecedores na Entrega). Lojas › Entradas (`#nfValor`,
  recalcula com as Entradas do aparelho) e Painel › Atenção (⚖️).
- **Liberar nota a nota**: `gn_nf_nota_liberar(nome, senha, slug, numero, motivo)` — só
  mestre (`_gn_estoque_autorizador`), grava `gn_nf_liberacoes_nota` e auditoria
  `LIBERAR_NOTA_NF`; a nota some do aviso, do valor e da trava. Botão 🔓 em Lojas › Entradas
  (mestre) e no modal "🧾 Ver notas / liberar" do Painel › Atenção.

## Corrigir o número de uma nota já lançada (desde 28/12/2026)

Lojas › Entradas, na nota já lançada: **✏️ Corrigir número** (ou "Colocar o número da nota", se está "SEM NOTA"/"S/N").
`public/gn-lojas-nf-numero.js`. Muda **só o `nf`**: quantidade, custo, datas, vencimento, semana e `estIniAll` não mudam. Antes
só apagando (×) e lançando de novo (Caxias, NF 480 lançada como "SEM NOTA" em duas partes).
- Lançamentos diferentes no mesmo grupo: a pessoa marca quais são da nota. Pede nome e senha da gestão, igual ao ×.
- Número já lançado na loja pergunta; mesmo item com a mesma quantidade já nessa nota = só com a senha do mestre.
- Registro: `nfHist` no lançamento (de, para, por, em) e `gn_chk_auditoria` `CORRIGIR_NUMERO_NF`.
- **Dois aparelhos**: a união por id dava sempre a versão local; `_mergeEntradasPorId` faz o número seguir o `nfHist` mais
  novo, senão um celular desatualizado devolvia o número velho. Quem gravar `entradasAll` usa essa, não a genérica.
- Maglia fora (não citada). Teste: `e2e_lojas_corrigir_numero_nf.js`.

## Sugestão do item no XML olha a embalagem (desde 20/12/2026)

No modal do XML/NF (Lojas › Entradas), a sugestão pelo nome usava só as palavras que sobravam
depois de jogar fora unidade e embalagem: "REFRI GUARANA LT 350ML CX C/12" virava só GUARANA e
sugeria GUARANA 2L. Agora os itens comparam por `_nfSimilarItem` (`gn-lojas.html`): "LT" sozinho
(sem número antes) é LATA; lata × garrafa de 1 L ou mais e volume diferente em mais de 30%
(`_NF_EMB_TOL`) zeram. **Peso não entra** (nota = pacote, catálogo = caixa: arroz 5 kg × fardo
30 kg). Vale pro nome e pro par da nota (a garrafa não vira vínculo automático com a lata da
Entrega). Fornecedor continua no `_nfSimilar`. Medido nos 331 vínculos manuais
(`MASTER_CONFIG.nfMapeamentos`), 11 mudam: 3 erradas somem (polpinha de caju → cajuína, vinho
4,6 L → garrafa 750 ml, óleo 5 L → 18 L), 2 viram a certa (copo 100 ml, saco 40 L), 3 trocam entre
nomes duplicados da mesma Coca lata, e 3 ficam sem sugestão — só o melado (1,4 L × 1 L) era certo;
pote 60 ml → 500 ml e Guaraná PET 2,5 L → lata são vínculos que cruzam embalagem. Um bônus por volume igual foi testado e piorou (29 → 47 erradas). Teste:
`e2e_nf_xml_sugestao_embalagem.js`.

**Nome da nota com preço e nome com/sem acento** (20/12/2026, pedido do dono): a nota da Ambev traz o
preço colado no nome do barril ("CHOPP BRAHMA CLARO BARRIL KEG 50L          13,0611") e cada preço
virava um nome novo (17 vínculos só disso; Norte e Nova América com o barril em 5 nomes). O XML
passa por `_nfLimparDesc` (corta número com decimal depois de 2+ espaços no fim; "MELADO 1,400LT"
fica). E toda entrada gravada (`addEntrada` e `confirmarMatchNF`) passa por `_nomeCanonicoInsumo`:
mesmo nome sem acento/espaço sobrando = a grafia do cadastro, senão a mais lançada **nesta** loja
(PIMENTAO × PIMENTÃO VERDE, TOMATE  CARMEM). Só vale pro que entra daqui pra frente — os
lançamentos antigos com grafia dupla continuam como estão. Teste: `e2e_nf_chopp_acento.js`.

## Saldo: nome contado × nome da nota (desde 22/12/2026)

O saldo do empréstimo e da saída pra terceiro (`saldoDisponivelInsumo`, Lojas) é contagem do Pedido +
o que se moveu depois, e casava só por nome igual: a loja conta "CARNE DE SOL" e a nota entra como
"COXAO MOLE RESF" (~1.800 kg na semana de 14/12 fora da conta). `SALDO_MESMO_ITEM` junta os nomes só na
conta, sem renomear histórico (decisão do dono): carne de sol, queijo coalho Fardo, camarão limpo
61x70 e picanha. O nome digitado vira o da contagem (`_nomeUnicoInsumo`). Só entra na lista item em
que contagem e nota são em KG. Limite: nota lançada em CAIXA (coxão mole da BRF) entra como kg — o
saldo fica menor que o real. Teste: `e2e_lojas_saldo_mesmo_item.js`.

## Lojas: envio e puxada não atropelam o que a loja lança (desde 23/12/2026)

Cada envio do Lojas regrava 1–2 MB (`gn_lojas.all_data`) e leva segundos. O que era lançado nesse
intervalo se perdia sem aviso (achado por um teste de avaria que falhava às vezes: a avaria ficava,
o desconto do estoque não). Regras em `gn-lojas.html`:
- na resposta do envio, `_aplicarEstEnviado(merged, foto)` soma o que mudou em `estIniAll` desde a foto
  (`_fotoEst`); nunca `Object.assign(estIniAll, merged)`. O baseline fica no que a nuvem recebeu;
- **um envio por vez em cada loja** (`_sbUmPorVez`): dois juntos (trocar de app com o envio no ar)
  aplicavam a mesma diferença duas vezes. `_sbPushAgora(loja)` usa a loja do pedido, não a da tela;
- puxada (`sbPull`) que saiu antes de um envio com edição confirmar não vale pros campos da própria loja
  (voltava a contagem digitada), nem mexe no estoque de loja com envio no ar. O envio que a própria
  puxada agenda não conta (`_sbVersaoDaPuxada`).
Teste: `e2e_lojas_estoque_durante_envio.js` (nuvem de mentira com demora).

**Puxada leve** (23/12/2026, dia em que o banco reiniciou 3 vezes — causa não provada): a cada 20 s cada
aparelho baixava as linhas de todas as lojas (~15 MB) e regravava a própria. Agora (`_sbLinhasPraPuxar`):
- abertura e botão Sincronizar baixam tudo; a puxada automática lê só `loja,rev` e baixa o que mudou.
  O `rev` só conta como visto (`_sbRevVisto`) quando a linha foi aplicada inteira — com edição pendente
  ou envio no ar ela volta na próxima. Coluna `rev` faltando = baixa tudo;
- envio igual ao que está na nuvem não grava (`_sbNadaMudou`; ordem das chaves não conta);
- dado de loja só vem da linha da própria loja (`_sbCopiaDeOutra`): a de São Gonçalo guarda semanas
  antigas da Caxias, que cobriam as certas;
- `pedidoConfs` agora é mesclado no envio, como o resto (abrir o app apagava o histórico da nuvem).
Teste: `e2e_lojas_puxada_leve.js` (dois aparelhos, nuvem de mentira).

**Nota apagada não volta** (31/12/2026, pedido do dono): a repetida de São Gonçalo voltou por um celular com a cópia antiga. A marca fica em
`gn_lojas.all_data.entradasApagadas` (`{ id: { k: 'LOJA|semana', em, por } }`, 120 dias): o app a põe no envio (`_entradasApagadas`) e o banco tira
o marcado em toda gravação (gatilho `gn_entradas_apagadas`), também de app em versão velha. **Apagar lançamento por SQL = pôr a marca junto.**
Restaurar = tirar a marca antes. Só Entradas; o estoque não é mexido. Testes: `e2e_lojas_puxada_leve.js` e `tests/sql/nota_apagada_teste.sql`.

**Abertura leve** (26/12/2026): quem é de uma loja só (`_sbLojaLeve`: `lojaForcada`) lê por `rpc gn_lojas_leve(p_loja, p_desde, p_lojas)` a linha da loja
inteira e, das outras, só transferências, avarias, mínimos, configurações e o estoque da semana passada em diante: 15,9 MB → 2 MB. Função fora do ar = leitura
completa. Mestre, compras e supervisão trocam de loja e continuam com tudo.
- Campo novo de `gn_lojas` lido no `sbPull` = acrescentar na lista da função, senão chega vazio para a loja, sem erro.
- Nesse modo `sbPushLoja` (outra ponta do empréstimo) só grava estoque, transferências e avarias da outra loja: o resto dela aqui pode estar velho.
- O que chega depois da puxada precisa redesenhar a própria tela (`carregarEntregas` na inicial). Teste: `e2e_lojas_abertura_leve.js`.

## Nota repetida só com a senha do mestre (desde 22/12/2026)

O aviso "Esta nota já foi lançada" não segurou: a Norte lançou 11 notas 2 ou 3 vezes (14 cópias,
R$ 26,4 mil a mais no estoque, na NF da semana e nos Boletos do RH — removidas com backup 108,
auditoria `NF_COPIA_REMOVIDA`). Agora, item já lançado na mesma nota (mesmo nome da nota no XML, ou
mesmo insumo e mesma quantidade — `_nfItemJaNaNota`, `gn-lojas.html`) só entra com senha de cargo
**mestre** (`_nfRepetidaAutorizar`; supervisão não libera), no XML e no manual. A entrada ganha
`repetidaPor` e vai pra auditoria `NOTA_REPETIDA_LIBERADA`. Nota em duas partes (itens que faltam) e
mesmo número com itens diferentes seguem como antes. Teste: `e2e_nf_repetida.js`.

**Carne da BRF em caixa**: o XML traz o coxão mole em CX e entrava "2 kg" por 2 caixas. As 10 notas
de 25/11 a 12/12 foram corrigidas pelo valor ÷ R$ 43,90/kg (backup 107, `NF_PESO_CORRIGIDO`; Bangu,
Nova América e 2 de Guarulhos só pelo preço). **O app pede os quilos** (`NF_CARNE_KG`,
`gn-lojas.html`): em carne de sol/coxão mole, carne seca, picanha, camarão e queijo coalho, preço da
linha acima do teto por quilo (90/90/160/140/80) = veio em caixa — decide o preço, não a unidade
escrita (set–dez/2026: máximo R$ 86/kg). O peso vem do XML (`uTrib` em KG → `qTrib`; senão `pesoL`, só
em nota de 1 item) ou é digitado; só grava se valor ÷ peso ficar entre teto/5 e o teto. A entrada
ganha `pesoDe` ("2 CX"). À mão, preço acima do teto é recusado. Preço da carne passar do teto =
subir o número na lista. Teste: `e2e_nf_carne_peso.js`.

## Feriado trabalhado (estoque)

No feriado (nacional, ou estadual/municipal da loja — `gnFeriadosLocais`) o app fecha pro
**estoquista** (`gnEscalaAcesso._feriadoDoDia`, folga automática). Quando o estoque trabalha
mesmo assim, o mestre marca em Painel › Trocar loja › **🎌 Feriado trabalhado (estoque)**:
data, lojas (ou todas = `'*'`), motivo e senha mestra → `gn_feriado_trabalhado_definir`, tabela
`gn_feriados_trabalhados (data, loja_slug)`, auditoria `FERIADO_TRABALHADO` /
`FERIADO_TRABALHADO_REMOVER`. `gnFeriadoTrabalhado(iso, loja)` (gn-lojas-config.js) lê o banco
(cópia em `gn_feriados_trab_v1`) e a lista fixa `GN_FERIADOS_TRABALHADOS`; antes de barrar por
feriado, a trava busca o banco de novo. Só tira a folga do estoquista: o feriado continua data
especial em vendas/provisão. Primeiro caso: 08/12/2026 (N. Sra. da Conceição, Rio e Guarulhos).

## Loja fechada no dia (desde 20/12/2026)

Pedido do dono: 25/12/2026 e 01/01/2027 com as lojas fechadas, "só o mestre faz a
justificativa" e "liberar todas as travas, pra não ficar nada travado dia posterior". O mestre
marca em Painel › Trocar loja › **🚫 Loja fechada no dia** (`abrirLojaFechada`, `gn-home.html`;
também nas Ferramentas do seletor novo): data (até 60 dias pra trás), lojas ou todas (`'*'` = as
11, **Maglia só por nome**), justificativa e senha mestra → `rpc gn_loja_fechada_definir`
(`_gn_estoque_autorizador`), tabela `gn_lojas_fechadas (data, loja_slug)`, auditoria
`LOJA_FECHADA` / `LOJA_FECHADA_REMOVER`. Leitura: `gnLojaFechada(iso, loja)` /
`gnLojaFechadaEm(rows, …)` em `gn-lojas-config.js` (cópia `gn_lojas_fechadas_v1`); antes de travar,
`await gnLojasFechadasPronto()` relê o banco (reaproveita leitura de < 3 s, espera no máx. 4 s).
O dia fechado não é cobrado em: Caixa (`_diaCaixaPendente`; caixa ABERTO nesse dia continua
cobrando), Home caixa de ontem, Check-list (`_carneGapNoDia`, `_bandaGapNoDia`, `_escalaGapNoDia`,
`_checarChecklistPrazo` via `_chkLojaFechadaNoDia`), vendidos e desperdício (`calcularPendencias`),
presença (`_gnPresChecar`), chips do topo e "sem checklist hoje" da Visão geral. Travas de semana
(NF, entrega, folga, avaliações…) não mudam. Trava nova que cobre um **dia** tem que perguntar
`gnLojaFechada`. Teste: `e2e_loja_fechada.js`.

**"Ontem" é o último dia em que a loja abriu** (24/12/2026, pedido do dono: "se faltou alguma
informação [do dia 24], tem que cobrar normalmente. O que não pode ser cobrado é o do dia 25 e do
dia 1º"). Antes, no dia seguinte ao fechado ninguém cobrava a véspera de trabalho. Regra única em
`gn-lojas-config.js`: `gnUltimoDiaAberto(iso, loja)` (o dia aberto antes de `iso`) e
`gnProximoDiaAberto(iso, loja)`; sem dia fechado devolvem ontem e amanhã, então dia comum não muda.
Cobrança nova do **dia anterior** usa `gnUltimoDiaAberto`, nunca "hoje − 1". Quem usa: caixa na Home
(`_verificarBloqueioCaixaOntem`), "Pra hoje", card de cancelamentos, chips (`_chipsCxDias`, o dia é
**por loja**), pendências do Painel (`_computePendenciasEssenciais`), aba Vendidos do Painel,
carne/banda/escala do Check-list (`_chkDiaAlvo`; o bloqueio total de "dois dias" conta dois dias
**de trabalho** seguidos). Prazo dos vendidos (`gnVendidos.prazoDe(dia, loja)`): 11h do próximo dia
aberto; **sem a loja** no segundo argumento, é o de sempre (D+1). O texto diz "ontem" só quando é
ontem mesmo; senão, a data. Falha de rede na leitura das carnes não trava (`error` do supabase-js
não é lançado). Teste: `e2e_dia_fechado_cobra_vespera.js`.

## Alerta urgente que cita uma loja (desde 21/12/2026)

O recado "pessoal da Itaquera, não existe caixa de 20/12" saiu pelo Painel pras 10 lojas (o modal
de alerta abre com todas marcadas) — apagado das outras 9 no banco com backup e auditoria
`ALERTA_URGENTE_REMOVIDO`. Agora `_confirmarEnvioAlertaLojas` (`gn-home.html`) pergunta antes quando
o texto cita loja(s) pelo nome e há outras marcadas: OK = só as citadas; Cancelar → "mandar pra
todas mesmo assim?" (Cancelar de novo = não envia). Regra pura `_alertaLojasCitadas(texto,
chaves)`: sem acento, palavra inteira, nome/chkKey/userKey e apelidos `ALERTA_LOJA_APELIDOS`
("Norte" = Norte Shopping, "Rancho" = Nova Iguaçu); "Nova" sozinho não casa. Teste:
`e2e_alerta_loja_citada.js`.

**🎬 Vídeo no alerta** (desde 25/12/2026, pedido do dono; `gn-alerta-video.js`): opcional, MP4 H.264 até
30 MB, um por alerta. "Li e entendi" só libera com 90% assistido (pular não conta). **O vídeo nunca pode
prender a loja**: não abriu, ou 20 s parado depois do play, libera e avisa. Sobe ANTES de gravar o alerta;
não subiu = nenhum alerta sai. Armazenamento `gn-videos`: só aceita o nome dado por `gn_alerta_video_novo`
(crachá de mestre/supervisor, vale 1 hora) e pelo app ninguém apaga. `gn_alertas_urgentes.video` guarda só
o nome. O alerta aparece só na Home: caixa e estoquista não veem. Testes: `e2e_alerta_video.js` e
`tests/sql/alerta_video_teste.sql`.

**Um cartão por recado** (desde 26/12/2026, pedido do dono): o envio para 10 lojas grava 10 linhas; `_alertasRecados()` (`gn-home.html`)
junta de novo (mesmo texto, autor e vídeo em até 10 min) e o cartão do Painel mostra só as lojas e os nomes da gerência que faltam. ✏️ corrige
todas as lojas do envio. "N alertas em aberto" da Visão geral conta recado, não linha.
- Lê **todos** os abertos (`_buscarAlertasUrgentes`); eram as 50 linhas mais novas e os antigos sumiam. Loja inativa fora.
- **Estoquista lê no app Lojas** (`gn-alerta-lojas.js`, 26/12/2026): nunca passa pela Página Inicial e nenhum tinha confirmado um alerta. Só recado
  de `GN_ALERTA_LOJAS_DESDE` (25/12) em diante. Não abre com alguém digitando; sem internet não prende (guarda em `gn_alerta_lido_pend` e sobe
  depois); não leu o banco = não mostra. Vale só para o cargo estoquista: gerência continua lendo na Página Inicial.
- **Caixa lê no app Caixa** (mesmo arquivo, `data-app="caixa"`): na escolha do dia e turno abre na hora; com um caixa aberto na tela, só depois de 2 min
  sem toque e nunca com janela aberta; vídeo não prende o botão. Login dividido por duas pessoas confirma pelas duas.
Testes: `e2e_alertas_juntos.js`, `e2e_alerta_lojas.js`, `e2e_alerta_caixa.js`.

## 🎉 Cartões especiais (desde 24/12/2026)

Pedido do dono: um cartão em tela cheia, como o alerta vermelho, para Natal, Ano Novo, Mães, Pais, Crianças
etc. Botão **🎉 Cartão** ao lado do "🚨 Alertar lojas", só mestre (`gn-cartao-painel.js`): texto, prévia,
quem recebe (Maglia vem desmarcada), datas, imagem 1080×1920 para o WhatsApp, quem viu e "Tirar do ar".
- `gn-cartao.js` fica nos 13 apps, logo depois do `gn-travas-registro.js` (caixa e estoquista não passam pela
  Home). App novo tem que carregar também. **Nunca trava, nunca pede senha**, não abre com alguém digitando.
- Período padrão = véspera e dia (24–25/12, 31/12–01/01); cada pessoa vê **uma vez por dia**.
- Data nova = entrada em `TEMAS` + cena em `cenaDe` + `dataNo`. `ef` = neve, fogos, petalas ou confete.
- Tabelas `gn_cartoes` / `gn_cartoes_vistos` fechadas; só pelas funções `gn_cartao_*` / `gn_cartoes_*`.
Teste: `e2e_cartao_especial.js`.

## 🕓 Histórico de lançamentos (desde 29/12/2026)

Pedido do dono: "não correr o risco de ficar apagando informação, pra o cara não achar que colocou e depois sumiu". O **banco** anota
sozinho o que mudou ou foi apagado em 16 tabelas (`gn_historico`, 90 dias): o que era, o que virou, quando e o aparelho. Tela: Painel ›
Operação › 🕓 Histórico (`gn-historico.js`), só mestre, só leitura (`rpc gn_historico_listar`, com crachá).
- Trigger `gn_historico` (`_gn_hist_trg`). **Nunca impede a gravação**: erro nela vira aviso. Ligar/desligar tudo: `select _gn_hist_ligar(true|false)`.
  Tabela nova com lançamento de loja: pôr o nome na lista dessa função e ligar de novo, e em `ASSUNTO` na tela.
- Em `gn_comissoes` e `gn_lojas` separa antes as chaves de cima que mudaram (31/12/2026): montar a linha inteira custava 3× a própria gravação.
- Linha nova não é anotada (ela é a prova). Nas linhas grandes só vai o pedaço que mudou, com o caminho. Foto nunca entra.
- "Pode ser perda" (`_gn_hist_perda`) = apagado, vazio, zero ou metade para menos. É para conferir, não é acusação: correção também aparece.
- **Quem salvou**: `gn-lojas-config.js` embrulha o `fetch` e põe o nome logado e o app no cabeçalho `x-gn-quem` de toda gravação em
  `/rest/v1/`. Não ponha nome em cada tela; app novo só precisa carregar esse arquivo. O nome é informado pelo aparelho, não é prova de senha,
  e na fila sem internet é o de quem estava logado na hora do **reenvio**. Aparelho = código curto (o endereço não é guardado).
Testes: `e2e_historico.js`, `e2e_quem_salvou.js` e `tests/sql/historico_teste.sql`.

## Internet lenta: nada dobra, nada some (Caixa e Pedidos, desde 23/12/2026)

Nova Iguaçu, 04/11: 7 comprovantes em dobro (R$ 3.987,28; removidos, backup 112) — a internet caiu
depois de o banco gravar e a fila mandou de novo. Regras:
- **Caixa**: o `id` do lançamento nasce no aparelho (`uuid()`, vai no POST). `_cxInserir` trata "id já
  existe" como gravado. Lançamento novo tem que passar por `_cxInserir`/`_cxPor`/`_pfGuardar`; nunca POST
  sem `id`. Um reenvio por vez, relendo a fila item a item; pendente continua na tela
  (`_pfJuntarPendentes`); a leitura de 30 s que saiu antes de uma gravação é jogada fora
  (`_cxGravacoes`). Cancelamento e transferência seguem sem fila (`_cxMesmaTentativa`). A anotação por
  bandeira relê o banco e troca só a dela.
- **Pedidos**: `_pedEnviar` = um envio por vez em cada item × loja, sempre com o último número; a fila
  passa por ele. `carregarItensPedido` mantém o que foi digitado durante a leitura.
Testes: `e2e_caixa_internet_lenta.js`, `e2e_pedido_internet_lenta.js`.

## Linha inteira só se grava com o `rev` que foi lido (desde 23/12/2026)

`gn_lojas`, `gn_comissoes`, `checklist_diario` e `checklist_carnes` guardam tudo da loja numa linha só.
Ler → mudar → gravar inteira apagava o que outro app gravasse no meio (repique do Caixa, falta, nota,
carne), sem aviso. A coluna `rev` sobe 1 a cada UPDATE (trigger `gn_rev`): o app manda
`&rev=eq.<lido>`; voltou vazio = alguém gravou → relê, mescla de novo, tenta outra vez (até 8).
- **Código novo que grava `all_data` usa `gnAllDataMudar`** (ou `gnLinhaMudar`), em `gn-lojas-config.js`:
  `mudar(allData)` roda de novo a cada tentativa, sem efeito fora dela. Nunca PATCH da linha inteira a
  partir de cópia da tela. Quem lê antes e grava depois (férias, Efetivar 5x2) junta por `gnMesclar3`
  (`patchComissoesAllData`; mesmo campo dos dois lados = vale o daqui).
- Gorjetas: `_syncNowExec` em laço e recarga que saiu antes de um envio é jogada fora (`_enviosOk`).
  Check-list: `saveAll` em laço (`_gravarLinhaSeAtual`, `_carnesGravar`). Lojas: `_patchSeAtual`.
- Sem conversão (só mestre mexe): `EQUIPE_CONFIG`, `XADREZ_CONFIG`, linha da DRE,
  `URGENCIA`. A coluna tem que existir ANTES de o app subir (SELECT de coluna que não existe derruba tudo).
Testes: `e2e_gravar_sem_apagar.js`, `e2e_chk_internet_lenta.js`, `e2e_gorjetas_internet_lenta.js`.

**Tela que não leu o dia não apaga o banco** (31/12/2026, Norte Shopping: venda de R$ 5.711,64 virou zero e as 5 validades desmarcaram). O
Check-list abriu com a rede travada, `loadSupabaseDay` desistiu em 30 s e o `saveAll` de 30 s gravou a tela em branco. Vazio de quem não
leu é "não sei": sem retrato (`_chkTemRetrato`), `saveAll` compara com o dia em branco (`_chkBaseEmBranco`) e só sobe o que a loja lançou.
- Campo novo em `CHK_COLS_REBASE` precisa do valor inicial em `state`, de onde sai o dia em branco.
- `checklist_carnes.fat` (`_fatPraGravar`): dia aberto = a venda gravada no dia; nos outros, zero daqui não troca a venda do banco.
Teste: `e2e_chk_abrir_internet_cai.js`.

**Escala: vai só a semana que mudou** (31/12/2026, pedido do dono): cada toque reenviava o `all_data` inteiro de `gn_comissoes` (Bangu 2,9 MB,
porque já tem 2027) e, em 3 dos 4 reinícios do banco de 28 a 30/12, foi essa gravação a primeira a travar (indício forte, não prova). Agora
`gnComissoesGravar` (`gn-lojas-config.js`) compara com o que foi **lido** e manda só as chaves de cima mudadas (~40 KB) por
`rpc gn_comissoes_gravar`, com a mesma trava do `rev`. Usam: Gorjetas, Check-list e `gnAllDataMudar` com `tabela:'gn_comissoes'`.
- `antes` tem que ser o texto que veio do banco: objeto que a tela já mexeu faz a mudança parecer enviada e ela se perde. O retrato guardado
  depois do envio é o que **foi**, não o que está na tela.
- Nada mudou = nada é enviado. Função fora do ar (404) = linha inteira, como antes. Teste que simula gravação da escala precisa responder à função.
Testes: `e2e_escala_so_o_que_mudou.js` e `tests/sql/comissoes_gravar_teste.sql`.

## Caixa — o Salvar não zera o repique (desde 25/12/2026)

No computador, abrir um caixa e tocar em 💾 Salvar antes da aba Fechar gravava repique 0 (o campo só era preenchido lá);
o 0 seguia pro Check-list e, pela RPC, por cima das Gorjetas. São Gonçalo (6 dias) e Nova Iguaçu 05/12 devolvidos
(backup 116, `REPIQUE_DEVOLVIDO`).
- `entrarApp` preenche sempre Repique, Valor encontrado e Total do sistema (vazio também: o do caixa anterior sobrava).
- **Campo vazio não é zero**: `salvarFechamentoParcial` só manda `repique` com algo escrito. Zero em caixa que tinha
  repique, ou com venda de R$ 1.500+, pergunta; sem essa confirmação a RPC das Gorjetas não é chamada com 0.
- `fechado_por` / `fechado_em`: quem fechou e quando (aparece nos históricos). `operador` é quem abriu.
- Históricos: "venda do mês" é a do Check-list. Lista que pode passar de 1.000 linhas usa `_sbTudo` (o banco corta em
  1.000 sem avisar).
Teste: `e2e_caixa_salvar_repique.js`.

## O banco corta em 1.000 linhas, sem avisar (desde 25/12/2026)

RH › Financeiro com "Todas" recebia 1.000 de ~2.250 comprovantes da semana: 50 de 73 caixas saíam com valor incompleto
(também nos relatórios de mês e 3 meses). As conferências gravadas não foram afetadas.
- Leitura que pode passar de 1.000 linhas busca em páginas, com ordem por `id`: `_dbTudo` (RH), `_sbTudo` (Caixa),
  `_biGPaginado` (Painel). Consulta nova de comprovante, provisão, contagem ou vendido: contar as linhas antes.
- No RH, página que falha = nada na tela: aviso `#fin-incompleto` e a conferência não abre. Nunca mostrar a parte que veio.
- Check-list: foto sem texto no item é "📷 Com foto"; "Problema anotado" só com texto (`_probBtnRotulo`).
Teste: `e2e_rh_mais_de_mil.js`.

## Caixa — cover da banda (desde 28/12/2026)

Pedido do dono: o caixa já não fechava sem o cover, mas mandava lançar no Check-list, onde o cargo caixa não entra. Agora
responde na aba Fechar (`gn-caixa-cover.js`, `#secCover`), em dia com banda na agenda. "Tocou" = só a quantidade (× `GN_COVER_VALOR`);
"Não veio", ou desfazer um "não veio", = senha de gerente ou sub (mexe no cachê).
- **É o mesmo registro** (`gn_trios_agenda`), não há cópia. Um número por dia, na primeira banda que tocou, as outras em 0.
  `couver_lancado_por` = quem lançou. O que falta sai de `trioPendencias` (pura), a mesma do fechamento.
- Só mostra salvo com a linha devolvida pelo banco; sem fila. Relê antes de gravar. É só registro, não soma no caixa. Maglia fora.
- Quantidade fora do normal (`foraDoNormal`: 90 dias da loja, mesmo dia da semana) **só pergunta**.
- Check-list › Banda lê nome, cachê e cover da agenda (`_bandaTabComAgenda`); `checklist_diario.banda` só vale para o consumo.
  Antes a tabela mostrava 0 quando ninguém reabria o dia (17 dias de loja de outubro a dezembro).
Teste: `e2e_caixa_cover.js`.

**Agenda vazia não cobra cover**: `gn-painel-bandas.js` (28/12/2026) avisa no Painel › Hoje, de quinta a domingo, as lojas sem banda
cadastrada no dia em que costumam ter (4+ das últimas 8 semanas). Só lê; "Não vai ter" é por aparelho e por semana. A agenda é
importada uma vez por mês no Pedidos › Trios / Bandas. Teste: `e2e_painel_bandas.js`.

## 🍽️ Carne nos pratos cancelados ou refeitos (desde 29/12/2026)

Pedido do dono: saber quais pratos cancelados levam carne e quantos quilos. Medido antes: na Nova América os cancelamentos **lançados**
de 4 semanas somam no máximo 2,3 kg; a diferença de uma semana foi 94 kg. Por isso existe também o prato que voltou sem cancelar.
- **Caixa** (`gn-caixa-prato.js`): o cancelamento diz o prato, a quantidade e se chegou a ficar pronto (`itens`, `ficou_pronto`; `itens`
  `[]` = não era comida, nulo = não respondido). É obrigatório para lançar; sem o cardápio (internet) lança como antes.
- **"Prato voltou ou foi refeito"** (`gn_caixa_refeito`, só pela `gn_caixa_gravar`): sem valor, sem senha, não mexe no caixa nem impede fechar.
- **Acompanhamento** (Home da loja e Painel, `gn-carne-cancelada.js`): coluna "Cancelado" por dia, quanto da falta explica, lista, WhatsApp e PDF.
  Quilos pela ficha (`gnCarnesDiario.kgPorUnidade`), só do que ficou pronto. **A diferença do controle não muda**: é a mesma em todas as telas.
- No Caixa não aparece quilo: a gramatura do cadastro (`gn_vendidos_itens.gramas`) difere da ficha em alguns pratos. Maglia fora.
Testes: `e2e_caixa_prato.js`, `e2e_carne_cancelada.js` e `tests/sql/prato_cancelado_teste.sql`.

## Caixa — valor do sistema por bandeira é obrigatório (caixas a partir de 26/12/2026)

Pedido do dono (23/12), pra sempre dar pra confrontar com o sistema: bandeira com lançamento no app e
sem "No sistema" na Conferência por Bandeira não deixa fechar (`confBandeirasFaltando`; data em
`GN_CONF_BANDEIRA_DESDE`, `gn-lojas-config.js`). **0 digitado é resposta** (vazio não é). Diferença é
mostrada, não impede fechar. Maglia fora. Em dezembro só 38 de 233 caixas tinham todas; nas 98
completas desde 01/11, a soma bateu com o Total do Sistema em 91. Teste: `e2e_caixa_sistema_por_bandeira.js`.

**Aviso no Painel › Atenção** (💳, 23/12/2026, só aviso): `rpc gn_caixa_bandeiras_dif(p_dias)` dá, por caixa
fechado dos últimos 14 dias, as bandeiras em que o app ≠ sistema e o saldo do caixa (app − sistema, só
as bandeiras com os dois valores). `_bandAgrupar` separa **troca** (saldo < R$ 5: valor na bandeira errada,
o total fecha) de diferença de verdade; esta é urgente a partir de R$ 50. Até R$ 5 por bandeira não
conta. Botão abre bandeira por bandeira. Teste: `e2e_painel_bandeiras_dif.js`.

## Caixa — suprimento é só registro (25/12/2026)

"Ele não soma em nada no caixa" (Tiago). Fundo e "Notas no suprimento" não entram em conta, trava,
fechamento, Check-list nem Gorjetas. As notas nunca salvavam: `gn_caixa_suprimento.tipo` é obrigatória e
o app não mandava; a nota recusada segurava a fila daquele caixa. `_cxInserir` põe `tipo: 'nota'` (vale
também pra nota já presa na fila). Na conferência do RH a nota é só leitura: nunca virar campo
"Conferido", que seria obrigatório e podia dar divergência. Teste: `e2e_caixa_suprimento.js`.

## Caixa — sobra ou falta de dinheiro pergunta ao fechar (desde 29/12/2026)

Pedido do dono, depois de a Nova América sobrar R$ 168,56 em 28/12: venda em dinheiro lançada como Visa Débito; o total batia, porque um erro
cobria o outro. `public/gn-caixa-gaveta.js`: a partir de **R$ 20** (`REGRA.limite`; de 604 caixas, 10 passaram) o fechamento mostra a conta, aponta
onde pode estar o erro (`pistas`, pura: Dinheiro do sistema × app, saída ou lançamento do mesmo valor) e pede o motivo. **Não trava.** Maglia fora.
- Conta única: contado − (dinheiro lançado − saídas); positivo = sobra. O fundo não entra. Grava `dif_caixa` e `dif_motivo` em `gn_caixa_fechamento`.
- Painel › Precisa de você hoje (`gn-painel-gaveta.js`, só lê, 7 dias): loja, valor, motivo e quem fechou. "Já conferi" é por aparelho.
- "Sobra/Falta" saía trocado no resumo impresso e no WhatsApp, e o Histórico comparava o dinheiro com a venda total: corrigidos.
- Suíte que fecha caixa com diferença tem que responder a pergunta (`#cxGaveta`).
Testes: `e2e_caixa_gaveta.js` e `e2e_painel_gaveta.js`.

## Painel — caixa reaberto com lançamentos apagados (desde 29/12/2026)

`gn-painel-reaberto.js`, em "Precisa de você hoje", **só avisa**: 5+ comprovantes ou despesas que já estavam no caixa apagados depois de reabrir, 7 dias.
- A conta é do banco: `rpc gn_caixa_reabertos` sobre o `gn_historico` (só mestre, com crachá). O que foi relançado e apagado de novo não conta.
- Sem crachá, uma nota oferece "confirme sua senha"; nunca pede sozinho. "Já conferi" é por aparelho e volta com mais 5 apagados. Maglia fora.
Testes: `e2e_painel_reaberto.js` e `tests/sql/caixa_reabertos_teste.sql`.

## Caixa — dois dias num caixa só (desde 18/12/2026)

Quando a loja lança o movimento de dois dias num caixa só, o dia sem caixa travaria o Caixa
(`_diaCaixaPendente`) e a Home (bloqueio do caixa de ontem) pra sempre. A exceção mora em
`gn_lojas.all_data.caixa_dias_juntos` (`{ "AAAA-MM-DD": { com, por, em, motivo } }`, na linha do
**comKey**) e só vale se o caixa `com` estiver FECHADO. O mestre marca/remove em Painel › Trocar
loja › **📎 Caixa: dois dias num caixa só** (`abrirCaixaDiasJuntos`, `gn-home.html`) com senha
mestra → `rpc gn_caixa_dias_juntos_definir(nome, senha, p_loja = chave do caixa/userKey, p_com_key,
p_dia, p_com, motivo, p_remover)`: dia já passado e desde 01/09/2026, caixa que absorveu a até 3
dias, fechado e sem turno aberto, dia sem caixa fechado; backup em `gn_backup_ajustes`, auditoria
`CAIXA_DIAS_JUNTOS` / `_REMOVER`, `jsonb_set` no banco (não reescreve o resto do `all_data`). A
tela compara o total do caixa que absorveu com a média dos dias fechados das 2 semanas antes
(`_cxjAvaliar`: 1,5×+ "bate com dois dias", menos é só atenção). Casos: Nova América 16+17/09,
Boulevard 16+17/12. Maglia fora. Teste: `e2e_caixa_dias_juntos.js`.

## Caixa grava com crachá (preparado em 22/12/2026)

As 7 tabelas do caixa (`gn_caixa_fechamento`, `_comprovante`, `_despesa`, `_suprimento`, `_gorjeta`,
`_cancelamento`, `_transferencia`) gravam por `rpc gn_caixa_gravar(p_token, p_tabela, p_acao, p_id,
p_dados)` (migração `20261222200000`), que confere o crachá, a permissão "caixa" e a loja (quem é de
uma loja só mexe na dela). No app nada muda nas telas: `sb()` do `gn-caixa.html` desvia toda
gravação nessas tabelas (`_CX_GRAVA` → `_cxGravar`). **Gravação nova tem que ter a forma
`sb('gn_caixa_x', POST)` ou `sb('gn_caixa_x?id=eq.<id>', PATCH/DELETE)`**, senão vai direto e o banco
recusa depois de fechado. Coluna nova funciona sem mexer na função. O `id` do lançamento nasce no
aparelho e vai junto pra fila offline: reenvio não duplica. Sem crachá, pede a senha uma vez; enquanto
a gravação direta estiver aberta no banco, senha cancelada ou recusa inesperada caem no caminho antigo
(a loja não para). O RH tira os links das fotos ao confirmar a conferência por `gn_rh_caixa_fotos_limpar`
e só apaga os arquivos que a função devolver. A parte 2 (`20261222200100`) tira a gravação da chave
pública e só entra depois do app no ar e com o ok do dono; a leitura continua aberta. Correção pelo
painel do Supabase continua livre. A fila de 30 s (`_cxFundo`) não pede de novo a senha que a pessoa
cancelou; o botão Salvar pede. Dentro do Testar travas (`__gnTesteLigado`) não usa crachá nem pede senha.
Testes: `e2e_caixa_cracha.js`, `tests/sql/caixa_cracha_teste.sql`.

## Caixa da NOITE depois da meia-noite (desde 20/12/2026)

Norte Shopping abriu o caixa da noite de sábado às 00:39 de domingo, com a data de domingo: a
venda de sábado foi pro Check-list (e o repique pras Gorjetas) de domingo. Corrigido no banco
(backup 94, auditoria `CAIXA_DATA_CORRIGIDA` / `VENDA_DIA_CORRIGIDA`). No `gn-caixa.html`, antes
das 4h (`CX_VIRADA_H`, a mesma virada dos chips da Home), escolher **NOITE** com a data ainda em
hoje troca pra ontem (`_cxNoiteDiaAnterior`) e mostra o aviso `#turnoDataAviso`; voltar pra hoje
mostra alerta e o "Abrir caixa" pergunta (OK = ontem, Cancelar = mantém). DIA e data escolhida à
mão não mudam. Teste: `e2e_caixa_noite_madrugada.js`.

## Manutenção que saiu da lista não conta (desde 18/12/2026)

São Gonçalo "tem 5 em aberto, o app marca 11": a Home contava o último status gravado de cada
item em 30 dias, e o item **excluído** (✕) ou com o texto reescrito continuava "Pendente" — e
"parado há mais de 5 dias". Regra única, na Home (`_manutPendentesDaLoja`, cards "Pra fazer
hoje"/"Pendências" e Painel `_manutRedeResumo`) e no app Manutenção (`_manutItensAtuais`) —
mudar nos dois juntos:
1. vale o Check-list **mais novo que tem itens** (lista vazia não prova nada: Norte 22→0→22,
   5 dias vazios em 45 na rede; antes o app Manutenção zerava a loja nesses dias);
2. cada item dele conta sozinho (5× "copo refrigerante" = 5; a Home juntava pelo texto e dava
   Nova América 18 em vez de 31);
3. sai o que foi excluído (auditoria `EXCLUIR_MANUTENCAO`, setor + descrição) **depois** do dia
   dessa lista e não foi relançado depois (`criado_em`) — loja que exclui tudo e fica vazia.
A data de abertura vem da 1ª vez que o **texto** apareceu (o `id` do item muda entre os dias:
95 de 126 em 18/12). Em 18/12 Home e app batem em todas as lojas (São Gonçalo 4, Nova América
31). Testes: `e2e_manut_saiu_da_lista.js` (Home), `e2e_manut_app_lista_atual.js` (app).

**✕ pede motivo** (18/12/2026, pedido do dono): no Check-list o ✕ só aparece no item **já
resolvido** — que sai sozinho da lista no dia seguinte —, e excluir apagava o registro da resolução
(São Gonçalo: resolvia e excluía). `removeManutencao(id, motivo)` abre `_manutExcluirPerguntar`:
avisa que o resolvido sai sozinho, motivo obrigatório (`MANUT_EXCLUIR_MOTIVOS` ou "Outro" escrito),
"Manter na lista" desiste; o motivo e o status vão na auditoria `EXCLUIR_MANUTENCAO` e no histórico.
Com `motivo` já passado não pergunta. Teste: `e2e_manut_excluir_motivo.js`.

## Pendência da véspera sempre vem pro dia novo; conserto não é louça (desde 23/12/2026)

Nova América, 01/11: à 00h13 lançaram louça quebrada no dia novo e 10 consertos em aberto sumiram
sem baixa — a herança só rodava com a lista de hoje **vazia**. Agora (`_herdarPendenciasVespera`,
`gn-checklist.html`, na abertura e na virada do dia) o que decide é se hoje **já herdou**: algum item
de hoje com a mesma origem (`_chaveOrigChk`) de um item da lista anterior → não mexe; senão soma o que
estava aberto (`_pendenciasQueFaltam`, pura). Vale pra manutenção e insumos em falta. Excluído/recebido
depois daquela lista (auditoria `EXCLUIR_MANUTENCAO` / `RECEBER_INSUMO`) não volta, um por um; sem
ler a auditoria, não mexe em dia já começado (tenta na próxima abertura). Véspera com manutenção
vazia: vale a mais nova com itens entre os 7 registros anteriores.
Contagem: aviso do topo e menu de baixo usam `_manutContagem()` — conserto (com o oficial do RH),
a confirmar e louça **separados**; antes diziam "34 de manutenção" com a aba vazia (eram utensílios).
Dos 10 consertos antigos, 9 voltaram pra lista em 23/12 (a loja confirmou; backup 109). Teste: `e2e_chk_pendencia_vespera.js`.

**Registro oficial exige descrição** (23/12/2026): app Manutenção › Registrar não salva sem descrição
de 10+ letras (`_ofDescValidar`, mesma regra do `_manutDescFalta` do Check-list). Um "Estrutura" de
06/08 sem descrição nem setor deixou a Nova América com um "confirmar" sem saber de quê. Teste:
`e2e_manut_oficial_descricao.js`.

## Visita: chegada longe da loja (desde 18/12/2026)

Anderson abriu a visita em Bangu estando na Nova América (GPS em Del Castilho, 20 km) e a foto
ficou na loja errada — corrigido à mão no banco. Agora a chegada presencial confere o GPS contra
o ponto da loja (`GN_LOJAS_GPS` + `gnVisitaLocalConferir` em `gn-lojas-config.js`; ponto = mediana
das chegadas já registradas, 186 de 197 a menos de 1 km). Mais de **1 km** (`GN_VISITA_LONGE_M`)
pergunta **antes da foto**: na Home (`_visLocalLongeConfirmar`) oferece a loja onde o GPS está
(só quando há uma; Pedreira e Maglia dividem o endereço, aí só "manter ou não") e depois "manter
mesmo assim"; no Check-list (loja fixa) avisa e deixa desistir. Mantida, a obs ganha "chegada a X
da loja (confirmado)". Não pergunta: GPS com precisão pior que 1 km, sem GPS, remoto, Viagem SP.
Loja nova precisa do ponto em `GN_LOJAS_GPS` (sem ponto, não confere). Teste: `e2e_visita_gps_longe.js`.

**📌 Resumo das visitas só com a rota do supervisor** (19/12/2026, pedido do dono): o Resumo (lojas
há mais de 7 dias sem visita presencial) usa `LOJAS_LISTA` — supervisor com rota
(`permissoes.lojas_supervisor`) vê só as lojas dele; mestre, e supervisor/administrador sem rota,
veem todas. A visita de outro supervisor à loja da rota conta (a pergunta é se alguém foi —
confirmado pelo dono). A 🗺️ Cobertura segue a mesma rota (o ranking de supervisores continua só
pro mestre). Teste: `e2e_visitas_resumo_rota.js`.

**Visitas em 3 abas com cards das lojas** (19/12/2026, escolhido pelo dono na prévia): o modal
abre em **📌 Agora** e tem menu embaixo (`#visitas-sup-menu`, `VIS_GRUPOS`): Agora (número de
lojas há mais de 7 dias sem visita presencial + os cards delas, visita presencial aberta sem saída
de dia anterior, visita combinada desta semana que passou sem ninguém ir à loja, próximas
planejadas), **🏪 Lojas** (um card por loja — `_visLojasInfo`: dias = mesma conta do Resumo, semanas
do mês = meta da Provisão; tocar abre a ficha `#vs-ficha`; Cobertura e Provisão ficam ali como 🗺️ Lista
e 🗓 Semanas) e **👤 Pessoas** (números de 30 dias por supervisor + Relatório, Calendário e Ranking,
sem mudança no que cada um faz). As telas antigas continuam com o mesmo nome em `_visSupView`
('resumo' segue existindo, dentro de Agora). Supervisor: só a rota, só os próprios planos e visitas
abertas, sem nome de colega. Busca própria (`_visAgoraData`, com `hora_saida`), refeita a cada vez
que Agora/Lojas abre. Teste: `e2e_visitas_tres_abas.js`.

**Calendário: o dia abre por cima** (desde 22/12/2026, pedido do dono): tocar no dia abre a folha
`#vs-dia` (`_visDiaFolha`, no `<body>`, como a ficha da loja) em vez de ir pro fim da aba. Conteúdo e
gravações são os de sempre (`_visCalDetalheHtml`); quem manda é `_visCalDiaSel`, e a folha é refeita
em todo `_renderVisitasSupContent` sem perder a rolagem. Dia livre de hoje em diante já vem com as
lojas abertas; folga/férias/viagem logo abaixo; ‹ › andam dentro do mês. Teste:
`e2e_visitas_dia_folha.js`.

**🚫 Loja fechada nas Visitas** (28/12/2026, pedido do dono: 25/12 e 01/01 "parecia que foi folga ou
simplesmente não teve visita"): sai de `gn_lojas_fechadas` por `_visFechadaEm(iso, loja)` /
`_visFechadasDoDia(iso)` (`gn-home.html`), **nunca** como valor novo em `gn_chk_visitas.loja` (os filtros
excluem folga/férias/viagem pelo nome; o que escapar vira loja visitada). Plano em dia fechado sem visita
presencial (`_visPlanoFechado`) não é perdido nem entra no % de planos cumpridos: Calendário, dia, Agora,
Semanas, Relatório, WhatsApp, PDF, Atenção (14 dias), Visitas do Dia e cartão da Home da loja. Visita real no
dia fechado conta como sempre; os "dias sem visita" não mudaram. Marcar continua só do mestre, com senha: o botão do dia
abre `abrirLojaFechada(data)`. As Visitas leem a tabela inteira (`_visFechadasCarregar`), porque a cópia dos apps
só vai 60 dias pra trás. Conta nova sobre plano de visita tem que usar `_visPlanoFechado`. Teste:
`e2e_visitas_loja_fechada.js`.

**📅 Quadrado do calendário das Visitas no celular** (28/12/2026): são ~40 px por dia, e a letra maior do celular
cortava loja, hora e folga. Texto novo no quadrado leva `class="vq"` (quebra de linha, letra pela largura da tela)
e nome de loja passa por `_visNomeQuadro` (hífen invisível nas palavras longas; teste que lê o quadrado tira o
`\u00AD`). Só no celular; o computador não muda. Teste: `e2e_visitas_calendario_celular.js`.

**⏳ Prazo no ranking das visitas** (28/12/2026, pedido do dono: "não aparece qual é o prazo que falta para bater os 90 dias"):
loja "em formação" mostra "Falta 1 até 12/02 · restam 46 dias" no Painel › Visitas › Ranking e no card da Home da loja
(`_vckPrazoFormacao`, `gn-home.html`). A conta do ranking **não** mudou (janela móvel, `data >= hoje − 90`): 1ª visita avaliada + 90 é
o último dia em que ela conta; passou, a contagem segue da visita seguinte. Âmbar com 15 dias ou menos (`VCK_PRAZO_PERTO`). "Hoje" é a
data do aparelho, a mesma da consulta: mudar uma é mudar a outra. Conta também o check-list fechado no app Check-list antes de
14/11/2026 (Norte Shopping 14/10). Cada check-list finalizado conta 1 "visita", mesmo dois na mesma ida à loja (regra antiga).
**Validade da posição** (29/12/2026, "Mostrar a validade"): quem já tem 3 visitas mostra "Vale até 12/01 · restam 14 dias"
(`_vckValidadePosicao`): a data da **3ª mais recente** (`l.segura`) + 90, o último dia com 3 visitas na janela. Com 4 ou mais não é o
vencimento da mais antiga. No Painel aparece em todas as lojas com posição; na Home, cada loja vê só a sua.
Teste: `e2e_visita_ranking_prazo.js`.

## Notas do Google na Home e no Painel (desde 22/12/2026)

Pedido do dono: ele recebe todo dia no WhatsApp um resumo das notas do Google (escrito por uma IA) e
queria colar no Painel e ver no quadradinho "Google" da Home de cada loja. Só mestre cola, em
Painel › Operação › **⭐ Google** (`gn-google-painel.js`): lê (`gn-google-leitor.js`, função pura),
mostra a conferência e salva por `gn_google_notas_salvar`; Desfazer volta o lote inteiro
(`gn_google_notas_desfazer`). Loja que não veio fica com a última nota **e a data dela**; no mesmo
dia, colar de novo troca só as que vieram. Loja não reconhecida ou sem nota trava o Salvar.
- **"Só mestre"**: crítica (até 3 estrelas) que fala da gerência ou cita alguém pelo nome já vem
  marcada (`delicado`), e dá pra mudar uma a uma. Quem corta é o **banco**
  (`gn_google_notas_listar`): a loja e a supervisão recebem só `ocultas` (quantas ficaram de fora). O recado
  geral também é só de mestre.
- Home (`_renderGoogleHome`): com nota de até 7 dias o quadradinho mostra nota + data e abre a
  gaveta; sem nota, sem crachá (nunca pede senha) ou com o banco fora, é só o link do Maps, como antes.
- O texto colado **não** é guardado (regras do Google limitam copiar conteúdo do Maps), nem nome de
  cliente. Maglia aparece, mas fora da média. "Nova Iguaçu" sozinho no texto = Rancho.
- O repositório é público: **não** pôr resumo real nas suítes. Testes: `e2e_google_notas_leitor.js`,
  `e2e_google_notas_painel.js`, `tests/sql/google_notas_teste.sql`.

## Horário do funcionário — base e diário divergem de propósito

Cada funcionário tem dois campos de horário no cadastro da escala, e eles **não** são a
mesma informação:

- `horario` — o **horário base** do contrato, texto livre (`"15:00-22:00"`).
- `horario_dias` — o grid **por dia**, segunda a domingo, mesmo índice de `dias` e das
  folgas (`[{entrada, saida}, …]`). É o que a pessoa realmente faz naquele dia.

A rede usa **banco de horas**: a base é a referência e o diário é o que vale, então os dois
divergem em vários dias de propósito — é assim que a hora a mais ou a menos entra no banco.
Divergência aqui **não é erro de cadastro**, e nenhuma tela deve "corrigir" um pelo outro.

Quem mostra horário usa o do **dia**; quando aquele dia não foi preenchido e sobra só a
base, a tela tem que dizer que é base (ver `_sim5x2HorarioDoDia` em `gn-checklist.html`).
Mostrar a base como se fosse o dia é o erro que o banco de horas torna provável.

## "Já trabalhou nesta loja?" ao cadastrar (Check-list › Equipe, desde 28/12/2026)

João Lucas (Boulevard) foi excluído e cadastrado de novo: virou novo no RH e perdeu admissão e férias. Agora nome parecido com o de quem saiu da
escala (26 semanas) abre uma pergunta. **Só pergunta, nunca trava**; Esc, voltar, sem internet ou sem o arquivo = cadastro novo, como sempre. Maglia fora.
- Comparação e janela em `public/gn-chk-antigo.js` (`procurar`, `parecido`, puras); gravação em `_antigoVerificar` / `_antigoDevolver`. O nome mais curto
  tem que caber inteiro no outro; só o primeiro nome vale se a exclusão tem até 60 dias. Contrato encerrado (`arquivado`) não pergunta.
- "É a mesma pessoa" devolve o cadastro (`_comissoesHerdarFunc`), tira a marca de excluído desta semana e das futuras e não abre admissão no RH;
  setor, turno e horário já escritos agora ficam. Auditoria `CADASTRO_DEVOLVIDO`.
- **A marca `_removidoNome` vale mesmo com outra pessoa na vaga** (Check-list, Home e presença, mudar nos três): o "+ Adicionar" reaproveita a vaga de
  quem saiu, e o excluído voltava sozinho para a escala.
Teste: `e2e_chk_antigo.js`.

## Horário mudado no Check-list: "só esta semana" ou "em diante" (desde 31/12/2026)

Bangu: mudava o horário na Equipe e na segunda-feira voltava o antigo. O Efetivar 5x2 grava as semanas seguintes (e o `rev5x2.hd`, de onde nasce a
semana nova) com o horário do plano, e a Equipe só muda a semana aberta. Agora o cartão pergunta (`gn-chk-horario.js`, `_horAdiante`).
- Quem grava as outras semanas é o banco: `rpc gn_escala_horario_adiante` (a Escala de Bangu tem 2,9 MB). Só vai o horário por dia da semana.
- **A folga nunca muda de dia** (cuidado pedido pelo dono): entra só no dia trabalhado de cada semana; o do domingo fica no `rev5x2.hd` para a semana
  em que a pessoa trabalha domingo. Férias, falta, atestado e meio turno ficam. Nome repetido na semana = não mexe.
- Corrigir na presença continua valendo só o dia. Semana passada e Maglia não perguntam. Auditoria `HORARIO_EM_DIANTE`.
Testes: `e2e_chk_horario_adiante.js` e `tests/sql/escala_horario_adiante_teste.sql`.

## Horário do estoque: seg–sex 08h–17h24 (desde 18/12/2026)

Decisão do dono: o estoquista folga **sábado e domingo** (não entra no app) e de segunda a sexta
o acesso é das 08h às **17h24** (antes: até 17h, e sábado 08h–12h). Mora em dois lugares que têm
que andar juntos: `_horarioEstoque`/`ESTOQUE_JANELA` em `gn-escala-acesso.js` (todos os apps,
motivo `estoque_fim_de_semana`) e `_podeAcessarHorarioParaCargo`/`LOJAS_HORARIO_FIM_MIN` no login
do `gn-lojas.html`. Feriado continua folga (com o "feriado trabalhado" por cima). Testes:
`e2e_estoque_horario.js`, `e2e_lojas_horario_estoque.js`.

## 2 folgas por semana pra equipe toda (desde 21/12/2026)

Pedido do dono (18/12): "tem que ter duas folgas por semana agora pra todos". A partir da semana
de **21/12/2026** (`DUAS_FOLGAS_DESDE`, `gn-escala-acesso.js`) gerente e sub (com ou sem vínculo)
travam em todos os apps se **qualquer pessoa** da escala da semana da loja tem menos de 2 FOLGA
(`_equipeSemDuasFolgas`; motivo continua `sem_folga`, com `equipe: [{nome, folgas}]` — porta,
"Corrigir a escala agora" e "folga primeiro" do Check-list seguem iguais). Banco de horas não é
folga. Fora da conta: horista e jovem aprendiz (`gnForaDo5x2`, abaixo), dia HORISTA/JOVEM APRENDIZ/férias/afastamento/atestado/suspensão/"não
trabalhado", férias da aba Dados dentro da semana, encerramento, arquivado, escala incompleta.
Semana atual sem escala salva: vale a mais nova das últimas 6 (Itaquera parou de salvar na 47/48).
Antes de 21/12 vale a regra antiga (a própria escala, 1 folga). Maglia, GERAL e inativa fora.
Em 18/12 travariam Itaquera (31/31), Nova Iguaçu (23/23) e Pedreira (5). Teste:
`e2e_escala_duas_folgas.js`. Índice: 21/12/2026 é a semana **50** (âncora 05/01/2026).

**Horista e jovem aprendiz não entram no 5x2** (28/12/2026, pedido do dono; a Pedreira não conseguia efetivar porque o
horista tinha 3 folgas). Regra única: `gnForaDo5x2(f)` no `gn-lojas-config.js` (tipo HORISTA ou JOVEM APRENDIZ, ou setor
"Horista"). Vale na trava das 2 folgas, na conferência de domingo, na pergunta do "Folgou" e no Simulador 5x2. No
simulador eles aparecem à parte (`#sim5x2-fora`), só pra leitura: os dias de cada semana vêm da Escala daquela semana
(`_sim5x2SincFora`, a cada desenho; cenário antigo sem `tipo` pega o tipo da Escala), contam na cobertura do dia, não gastam
cota de folga, e o **Efetivar não toca na linha deles** (dias, horário e `rev5x2` ficam). Mudar os dias deles é em Dados ›
Equipe. Regra nova de folga tem que perguntar `gnForaDo5x2`. O ☀️ Domingos do Painel segue mostrando o aprendiz que trabalhou
domingo, de propósito. Teste: `e2e_sim5x2_fora.js`.

**A folga se marca na aba Dados** (18/12/2026): o seletor do dia fica no cartão de cada funcionário
em Check-list › 📊 Dados › 👥 Equipe; a aba Escala **só mostra**. O "Marcar a folga / Corrigir a
escala agora" abria a Escala e quem ia pra Dados via a trava voltar em 4 s (não dava pra corrigir).
Agora abre Dados com a Equipe aberta, e Dados, Escala e Simular 5x2 ficam livres no caminho da
folga (`ABAS_FOLGA` em `gn-escala-acesso.js`, `_folgaPrimeiro` no Check-list). Teste:
`e2e_escala_sem_folga.js`.

## Tela "App bloqueado — passou 1 dia sem resolver" (Check-list, desde 24/12/2026)

Boulevard, no computador: com horário de ontem faltando, o "Resolver" das pendências de baixo não abria nada e
cada clique refazia a tela (campos viravam "Carregando…" e o digitado sumia). Regras em
`_renderPendenciasEssenciaisLockEscalado`:
- mesma pendência, dia e semana (`_pendEscaladoChave`) = os campos ficam; mudou a lista = refaz e devolve o
  digitado pelo `data-pend-campo` (campo novo de formulário hard leva um, com o nome da pessoa, nunca a posição);
- as de baixo ficam sem botão até a de cima sair; resolvida, o app volta pra **hoje** antes de liberar
  (`_pendEscaladoVoltarPraHoje`; antes ficava no dia de ontem e o check-list seria marcado no dia errado).
- **"Folgou"** ao lado de cada nome (`_escalaHardFolgou`): marca FOLGA no dia pelo mesmo `updComissoesDia` da Equipe,
  sem horário (antes a loja inventava um). Com 2+ folgas já na semana, pergunta antes (folga trocada); não trava.
  Folga e presente pagam igual na gorjeta; **falta** não, por isso a tela avisa que falta não é folga. Auditoria
  `FOLGA_NO_BLOQUEIO`.
Testes: `e2e_chk_bloqueio_nao_recarrega.js`, `e2e_chk_bloqueio_folgou.js`.

## Tentativas de login com falha (app Usuários)

`gn_login_tentativas` é fechada pra chave pública (18/12/2026); a tela lê por `rpc
gn_login_tentativas_listar(p_token)` com o crachá, só mestre, 30 dias. Repetições do mesmo nome, motivo,
app e dia viram uma linha com "N vezes". Não reabrir a tabela. Teste: `e2e_login_acessos.js`.

## Permissão de abas (app Usuários)

`permissoes.<app>_abas` = lista (só essas abas) ou ausente (todas). O bloco de cada app no
Usuários (`ABAS_CONFIG`) tem que listar **todas** as abas que o app confere — aba sem caixinha
some de quem tiver qualquer restrição. Lojas: 16 abas (a lista de `renderNav` em
`gn-lojas.html`; `LOJAS_TABS_CONFIG` do próprio Lojas é a mesma); Hortifruti/Notas vêm com
Pedido/Entrega (`_abasComDerivadas`) e aparecem travadas, sem ser gravadas à parte. O "GN
Estoque" (`permissoes.estoque`/`estoque_abas`) não é lido por app nenhum — o app de estoque
é o GN Lojas (que no celular se chama "GN Estoque"); o bloco de abas dele saiu em 10/12/2026.

## Mestre vê as travas da loja ao entrar (só leitura, desde 10/12/2026)

As travas liberam mestre/supervisão, então o mestre nunca via o que a loja estava enfrentando.
`gnTravasMestre` (no `gn-travas-registro.js`, carregado em 13 apps) mostra **só pro cargo mestre**,
ao abrir uma loja (`gn_last_loja`), as travas abertas **hoje** em `gn_travas_registro` (resolvido_em
nulo): rótulo, se fecha o app, desde quando e quando foi vista travando. Não trava nada e não grava
nada. Aparece a cada troca de loja; ao abrir um app, só se a mesma loja não foi mostrada há 20 min
(sessionStorage `gn_travas_mestre_v1`). OK fecha e deixa a pílula 🔒 N. GERAL, Maglia e inativa fora.
Limite: o registro só sabe o que os apps avaliaram quando alguém **da loja** abriu um app hoje — loja
que ninguém abriu aparece "nenhuma trava registrada hoje".

## Portas de saída entre travas (desde 11/12/2026)

Cada trava deixa aberto o app onde ela se resolve (a **porta**): validade e utensílios → Check-list;
nota fiscal e entrega → Lojas; validação da semana → Página Inicial (e Lojas/Check-list pela pendência);
escala sem folga → Check-list. Com duas ativas uma fechava a porta da outra e a loja ficava num laço
(Itaquera, 11/12: Molho Gigante vencido + NF de 30/11 — Check-list → Lojas → Check-list). Regra: uma
trava **não cobre o app que é a porta de outra trava ativa agora**; os outros apps seguem fechados.
Cada `gn-*-acesso.js` se registra em `window.gnTravasPortas[nome](app, sess)` e, antes de mostrar a
tela, pergunta `gnPortaDeOutraTrava(nome, sess, app)`. Trava nova com porta: registrar igual, e o
script tem que ser carregado também no app da porta (por isso o `gn-entrega-acesso.js` entrou no
Lojas — lá ele só se registra). Toda tela de trava tem **"Sair da conta"** (`data-gn-sair`): o mestre
entrou com o login do gerente pra ver a trava e não tinha como sair. Teste: `e2e_travas_portas.js`.
**Dentro do Lojas vale o mesmo** (desde 12/12/2026 — Itaquera com NF de 30/11 + 69 entregas vencidas:
"Lançar Nota" caía na trava de Entrega e "Ir para Entrega" na de NF). `_lojasPortasAtivas()` junta as
abas que resolvem cada trava ativa (Entradas, Entrega, Empréstimos, Pedido/barris); o `goTab` deixa
ir pra qualquer uma delas e o aviso de uma trava não cobre a aba-porta de outra. Na NF em tela cheia
(hard) dá pra sair só pra Entrega, se houver entrega vencida. Teste: `e2e_lojas_travas_portas.js`.

## O Caixa não trava gerente e sub (desde 19/12/2026)

Bangu e Nova Iguaçu não fecharam o caixa de 18/12: a trava de **Entrega** (prazo = sexta) liga à
meia-noite, no meio do fechamento da noite, e cobriu o Caixa. Decisão do dono: "não travar o
fechamento do caixa, só o app pra gerência e sub, pra outras coisas" — e **todas** as travas.
`gnCaixaLivreDeTravas(sess)` (`gn-travas-registro.js`): no `gn-caixa`, cargo gerente/sub → livre.
Cada `gn-*-acesso.js` e o `gn-venda-hist.js` perguntam isso no começo do `mostrar` (desperdício:
antes de abrir a lista). A trava continua sendo avaliada e **registrada** (ranking de bloqueios) e
os outros apps seguem fechados. Outros cargos no Caixa: como antes. Trava nova que feche apps tem
que fazer a mesma pergunta. Testes: `e2e_caixa_sem_trava.js`, `e2e_travas_portas.js`.

## Trava da folga: nome da escala mudou (desde 17/12/2026)

`gn-escala-acesso.js` acha a pessoa pelo vínculo (`permissoes.escala_nome`). Vale a **semana
mais nova que tem escala** (herança só quando a semana atual não tem registro); dentro dela:
nome exato → `_nomesAnteriores` → chave folgada (sem pontuação/espaço, depois sem o
"- cargo"), sempre **única** na semana. Não achou: libera. Antes procurava a pessoa semana a
semana e, com o nome mudado, usava a folga de uma semana velha (Kelvin, Caxias, domingo
20/12). O `id` da vaga não serve (não é estável entre semanas). Teste:
`e2e_escala_nome_mudou.js`.

## Folgas da próxima semana — conferência obrigatória de domingo (desde 23/12/2026)

`public/gn-folgas-domingo.js`, carregado nos 13 apps logo depois do `gn-escala-acesso.js`. Pedido do dono:
"quando chegar domingo de manhã, ele já vai abrir esse card [...] como se fosse uma trava" e "precisa ser bem
explícito, mostrando qual eles vão precisar trocar".
- **Quando**: domingo a partir das 5h, gerente/sub têm que confirmar as folgas da semana seguinte; sem
  confirmar, segue travado de segunda em diante. Uma confirmação (gerente OU sub, com a própria senha) libera
  a loja. Semana de 28/12/2026 só avisa ("Deixar para depois", dias 27 e 28/12); trava da de 04/01/2027 em
  diante (`TRAVA_DESDE`). Fora: caixa/estoquista, supervisor/mestre, GERAL, Maglia, loja inativa, app Caixa.
  Supervisor/mestre libera o dia com senha (`LIBERAR_FOLGAS_HOJE` na auditoria).
- **Onde**: a tela completa abre no Check-list (porta `gnTravasPortas.folgas`); os outros apps mostram só o botão
  até lá. Sai da frente enquanto `gnEscalaAcesso.marcandoFolga()`; fica por baixo da trava da folga (z-index).
- **Gravação**: folgas em `all_data[idx].funcs[].dias` + a confirmação em `all_data.folgas_conf[idx]`
  (**chave de topo de propósito**: o `mergeWD` do Gorjetas remonta a semana e apagaria campo desconhecido lá
  dentro), num PATCH só, com o `rev`. Se a escala da semana mudou enquanto a pessoa conferia, não grava e
  mostra de novo. Auditoria `CONFIRMAR_FOLGAS` com quem trocou de que dia pra que dia.
- **Regra** (`propor`): mulher não trabalha 2 domingos seguidos, homem folga 1 a cada 4; quem nunca revezou
  começa em duas turmas (metade das mulheres, 1/4 dos homens, no máximo metade do setor); 2 folgas, no máximo
  6 dias seguidos (a lei; acima disso é troca obrigatória) e a proposta procura até 5 (Abrasel): com exatamente 6 é
  só sugestão e não segura a confirmação, nunca um dia sem ninguém da gerência; quem já está certo não é mexido; `rev5x2` vale. Quem está sem
  `sexo` no cadastro é perguntado antes.
- **Troca de domingo autorizada** (27/12/2026, pedido do dono: funcionária trocou o domingo por problema pessoal e a tela
  barrava pelos 15 dias): "Trocar com autorização" no cartão pede quem folga no lugar (mesmo setor), motivo e senha de
  **supervisor ou mestre**. Libera só o domingo; 2 folgas, 6 dias seguidos e gerência continuam valendo. Fica em
  `folgas_conf[idx].excecoes` e na auditoria `TROCA_DOMINGO_AUTORIZADA` (só depois de a gerência confirmar). No domingo
  seguinte a pessoa folga sem falta (`excAnt`) e não dá pra autorizar de novo. "Daqui para frente" (mulher com `rev5x2`
  alternado) troca a turma das duas nas semanas já criadas (`trocarTurma`; folga futura mexida à mão fica).
  A senha não afasta o art. 386 da CLT: a tela avisa do pagamento em dobro. Teste: `e2e_folgas_troca_autorizada.js`.
- **Domingo tirado sem senha pede o motivo** (27/12/2026, ok do dono; **só avisa, nunca trava**): tirar a folga do domingo na
  Equipe (`_domingoPedirMotivo`) ou em "Mudar os dias" de quem passa do limite (mulher 2 seguidos, homem 4) pergunta o
  motivo. "Agora não" fica "Não informado". Auditoria `DOMINGO_SEM_FOLGA`, legível em Histórico › Auditoria (a troca
  autorizada também). Domingo passado, Maglia, estoque, horista e sem rede: não pergunta. Teste: `e2e_folgas_domingo_motivo.js`.
- **Painel › Equipe › ☀️ Domingos** (27/12/2026, `gn-painel-domingos.js`, só leitura): todas as lojas, domingo a domingo. **Quem** sai
  da Escala (só domingo trabalhado conta: mulher 2+ seguidos, homem 4+), o **motivo** sai da auditoria; sem nenhuma = "Sem registro".
  Loja sem a escala da semana salva aparece como tal, nunca zero. Quem está sem `sexo` fica fora e é contado à parte. Teste: `e2e_painel_domingos.js`.
- Teste: `e2e_folgas_domingo.js` (servido por http, por causa do localStorage no reload).

## 🧪 Testar travas — mestre vê como o gerente, sem gravar (desde 24/12/2026)

As travas liberam o mestre, então ele não via a tela que a loja vê. `gn-testar-travas.html` (só mestre; botão em
Trocar loja › Ferramentas do mestre e no quadro 🔒 da loja) abre o app **de verdade** num iframe como o gerente
ou sub da loja, no dia e hora escolhidos, com dados reais.
- **Nada é gravado** (`gn-teste-modo.js`): localStorage/sessionStorage viram cópia em memória, o relógio anda pro
  dia escolhido e o fetch só deixa sair leitura. Função do banco só passa se estiver em `SO_LEITURA` (as que são
  STABLE/IMMUTABLE no Postgres); o resto recebe resposta de mentira. `verificar_login` aceita qualquer senha;
  nome com "supervisor" entra como supervisor.
- **Acesso** (25/12/2026): o do cadastro da pessoa escolhida (`permissoes`, sem `master`); sem cadastro ligado à
  Escala, o de uma gerência comum. O app escolhido sempre abre; se a pessoa não tem esse acesso, a faixa avisa.
  Antes a sessão ia sem acesso e Lojas, Pedidos, Caixa, Avaliações e Manutenção paravam no login.
- **Todo app novo** (`public/gn-*.html`) precisa do trecho `window.name==='gn-teste'` como 1º script do `<head>`;
  fora do quadro ele não faz nada. Página sem ele é fechada pelo teste. RPC nova só de leitura: criar como STABLE e
  pôr em `SO_LEITURA`, senão a tela aparece vazia no teste. **Menos a que confere o crachá**: ela renova
  `gn_sessoes.ultimo_uso`, então é VOLATILE (como STABLE a API devolve 405; Histórico e Conferência não abriam, 29/12/2026).
- Trava nova: dá pra testar aqui antes da data dela. Teste: `e2e_testar_travas.js`.

## Relatórios PDF no celular (desde 11/12/2026)

`gnRelatorioHtml` (gn-lojas-config.js) põe `<meta viewport width=620>` (`GN_PDF_CEL_LARGURA`) em
todo relatório: sem isso o celular montava a 980px e a letra saía miúda no print que vai pros
grupos. Tabela mais larga que 620 não é cortada — o script do fim da página alarga até caber (o
Chrome do celular para em ~1650px). Computador, impressão e o arquivo PDF (iframe de 794px)
ignoram. `opts.viewport` troca a largura.

Os relatórios que o dono manda nos grupos saem em **cartões por loja, 2 por linha**
(`gnPdfCartoes`, gn-lojas-config.js), pra caber em ~1 tela: 🔒 Bloqueios, 🎵 Trios (o texto que
repetia o ranking saiu), 🧾 Cancelamento e ⏱ Banco de horas (resumo na 1ª tela — o print — e o
detalhe completo embaixo, `_pdfDetalheTexto`), 💸 Sem 10% e 👷 Extra (**só o total por loja**,
decisão do dono: nota a nota / lançamento a lançamento ficam na tela e no WhatsApp). O BI
(Relatório de Gestão) segue em texto: é análise corrida, ~1,7 tela. O WhatsApp de todos não mudou.
Teste: `e2e_pdf_celular.js` (e `e2e_pdf_visual.js`).

## 📈 Efeito das travas (Painel › Operação, desde 10/12/2026)

Cada loja contra **ela mesma**: as 4 semanas antes da trava × as semanas **fechadas** depois (até
8). Datas em `EFT_TRAVAS` (`gn-home.html`): Entrega 16/11, NF 23/11. Fonte: `rpc
gn_efeito_travas(p_de, p_ate)` (semana a semana: `ent` = itens/respondidos/no prazo/"não chegou"
pela data prevista; `rec`/`nf` = as linhas do `gn_nf_semana`) + `gn_travas_registro` (horas dos
últimos 28 dias, mesma conta da aba 🔒 Bloqueios). Só leitura. Conta pura em `_eftCalcular`.

- NF: lançado conta até o recebido em cada semana; semana entra depois de fechada.
- Entrega: semana entra depois do prazo (sexta da semana seguinte). "Não chegou" é o contrapeso:
  10+ respondidos e 25%+ "não chegou" depois da trava = **suspeito** (regra do Atenção).
- Não diz "a trava melhorou X%" (dezembro mexe em tudo): mostra o número e a data da trava.
  Loja que não mudou e segue abaixo de 80% de NF ganha aviso (São Gonçalo, 10/12: passa no corte
  de 50% sem lançar tudo). Carnes/caixa/validade não têm "antes" (registro começou em 26/11).
- **Nota por nota** (trava 21/12): `rpc gn_efeito_notas(p_lojas {userKey: slug}, p_de, p_ate)` — por
  loja × semana do 1º recebimento: notas digitadas na Entrega (separação do `gn_nf_notas_faltando`,
  sem as liberadas), quantas existem nas Entradas e quantas foram lançadas em **até 7 dias** (a hora
  sai do `id` da entrada, que começa por `Date.now()`). Semana conta depois de fechada + 7 dias, então
  o bloco só aparece em **04/01/2027**; até lá fica em "📅 Programado" com a base (10/12: 56%).
- **Travas do registro** (carnes, caixa, validade, abertura…; entrega/NF fora — `EFT_REG_FORA`):
  dias-loja travados, base `EFT_REG_BASE` 30/11–27/12 × as 4 últimas semanas fechadas. Entra sozinho
  em **25/01/2027** (`_eftRegEntra`). Menos é melhor. Puras: `_eftNotas`, `_eftRegistro`.
- Trava nova que mude comportamento medível: acrescentar a data em `EFT_TRAVAS` e a série no rpc
  (ou um rpc próprio, como o das notas). Sem semana fechada depois, ela vai pro "📅 Programado".
- Nova Iguaçu é `RANCHO` no `gn_lojas`; a linha `SÃO GONÇALO` guarda uma cópia antiga das notas
  da Caxias (`CAXIAS|…`), igual à da Caxias e ignorada por toda conta — não é dado perdido.

## Caixa — "dia sem delivery" (desde 13/12/2026)

No Fechar do `gn-caixa.html`, caixa sem comprovante IFOOD/Online não fecha sem resposta: ou lança o
delivery (o "Pagamento online" do sistema vai na bandeira **Online**), ou um gerente assina "dia sem
delivery" (nome + senha, `gn-caixa:sem-delivery`, colunas `sem_delivery_por/em` em
`gn_caixa_fechamento`). Mesmo desenho do "dia sem nota sem 10%". Regras em `gn-lojas-config.js`
(`gnSemDeliveryExigido`): Maglia fora; `GN_DELIVERY_SO_NOITE` (Norte Shopping) não pergunta no caixa
do DIA, porque lá o delivery do dia inteiro vai no caixa da noite; caixa com data anterior a
`GN_SEM_DELIVERY_DESDE` não é cobrado. Motivo: Norte 10 e 11/12 com "Pagamento online" no sistema
(R$ 219,81 e R$ 999,14) e nada lançado — corrigidos no banco em 13/12 com cópia em
`gn_backup.viagem_norte_20261213`. Teste: `e2e_caixa_sem_delivery.js`.

## ⭐ Avaliações a cada 90 dias — lembrete e trava (desde 17/12/2026)

`gn-aval-acesso.js` (carregado junto do `gn-venda-hist.js` nos 13 apps). Conta **por funcionário
da equipe atual** (Escala da semana corrente em `gn_comissoes`, índice ancorado em 05/01/2026 — se a
semana ainda não tem nomes, usa até 2 anteriores) contra as avaliações **finalizadas** de
`gn_avaliacoes_colab`:
- em dia = última avaliação há até 90 dias; vencido = passou de 90 dias, ou nunca avaliado com mais
  de 90 dias de casa (`inicio_contrato`); novato (nunca avaliado, menos de 90 dias) fica fora da conta;
  afastado/férias a semana toda e quem tem desligamento ficam fora da equipe.
- Nome casa pelo atual ou por `_nomesAnteriores` (a Escala renomeia: "Débora- garçonete" → "Débora
  FARIA- garçonete"); sem isso, pelo começo do nome quando só uma pessoa começa assim.
- **Prazo** = vencimento + 30 dias, nunca antes de `PRAZO_MIN` 16/01/2027 (pedido do dono em 17/12:
  "prazo a partir de hoje de 1 mês").
- **Home** (`_renderAvaliacoesAvisoHome` → `gnAvalAcesso.cardHtml`): alguém vencido → card com X/N em
  dia, prazo e quem falta. Tudo em dia → nada. (Substituiu o "Começar as avaliações"/progresso da rede.)
  Prazo vencido com 50%+ em dia: o card diz que o prazo passou e que está liberado (não "se não fizer, trava").
- **Trava** (gerente e sub, todos os apps): alguém passou do prazo **e** menos de 50% da equipe em
  dia. Libera sozinha com 50%. Porta = app Avaliações (`gnTravasPortas.avaliacoes`). Ranking de
  bloqueios `aval_acesso` / tipo `avaliacoes`. Falha aberto (sem rede, sem Escala); Maglia, GERAL,
  inativa e supervisão/mestre fora. Gerente sem `permissoes.avaliacoes` não tem como resolver sozinho.
- Em 17/12 só São Gonçalo estava em dia (93%); as outras 10 estavam entre 0% e 40%.
  Teste: `e2e_aval_ciclo.js`.

## 🥩 Alerta diário das carnes (desde 28/12/2026)

Pedido do dono: conferir contagem × vendidos dia a dia e "aparecer um alerta, igual o que eu envio", porque aba a loja não abre. `gn-carne-alerta.js`
(Página Inicial e Check-list); a conta é a do `gnAcomp`, lá só se decide quem passou do limite (`REGRA.limite`: 5 kg na sol, 3 nas outras).
- **Em teste: `REGRA.lojasDesde` vazio = só o mestre vê**, em Painel › Operação › 🥩 Carnes do dia. Ligar nas lojas = pôr a data, com ok do dono.
- Loja (gerente e sub, das 11h30 em diante, um por dia): "li e entendi" não basta, tem que recontar ou explicar. **Nunca diz quanto deveria ter**, e o
  acompanhamento da loja esconde o de hoje (`daLoja` → `esconder`). Falha de leitura não cobra; sem rede guarda e sobe; erro do banco dá "Responder depois".
- Ontem saiu do limite e hoje voltou = contagem de ontem errada, não avisa. Chegou carne = pede para conferir a entrega, não fala em falta.
- Recontagem grava em `checklist_carnes` pela função `gn_alerta_carnes_responder`, com o antigo guardado. A marca `<dia>RecEm` faz o Check-list aberto em
  outro aparelho aceitar o número novo. Segunda-feira não aplica: aquela contagem só o mestre corrige.
- `gn_alerta_diario` tem a coluna `assunto`: outro item diário (o dono quer expandir) entra com assunto novo e a sua função de resposta.
Testes: `e2e_carne_alerta.js` e `tests/sql/alerta_diario_teste.sql`.

## 🔎 Conferência das cadeias (desde 28/12/2026)

Pedido do dono: "o número tem que estar exato em todas as cadeias". Toda noite às 4h50 o `pg_cron` roda `_gn_conf_rodar()` e guarda em
`gn_conferencia` **só o que não bate**; o mestre lê em Painel › Operação › 🔎 Conferência (`gn-conferencia.js`, só desenho). **Só avisa.**
- Caixa: comprovantes × Check-list × Gorjetas (ao centavo) e × total do sistema (mais de R$ 50); só dia com todos os caixas fechados.
- Mercadoria: "em dobro" só quando o total **sem** o repetido bate com o valor da nota (repetir item não prova nada: Norte 021018 estava
  certa); "maior" = 30% + R$ 50 acima do lançado. Nota liberada pelo mestre fica fora; número inventado (1234…) não serve de prova.
- Carnes: aba × Entrega, só semana fechada, mais de 0,5 kg. O dia da entrega é `chegou_em` ou a confirmação, igual à aba.
- Resolveu, some sozinho; sem resolver há mais de 7 dias vai para o topo. "Está certo" esconde até o valor mudar (`CONFERENCIA_ESTA_CERTO`).
- Contagem × estoque não entra. Maglia e inativa fora. Começa em 14/12/2026.
Testes: `e2e_conferencia.js` e `tests/sql/conferencia_teste.sql`.

## Semana com dia fechado também fecha (desde 28/12/2026)

A semana do Natal ficou sem resultado nas carnes: o fechamento exigia 7 dias de vendidos. Dia marcado em **🚫 Loja fechada no dia** vale venda
zero já respondida: espera-se 7 − `gnDiasFechadosNaSemana(diasISO, loja, temLanc)` (`gn-lojas-config.js`), por loja. Dia **aberto** sem lançar
continua segurando. Vale nas Carnes (tela, ranking, WhatsApp e PDF), Acompanhamento, Coca, Chopp, 🧮 Estoque e nos "N de 7 dias".
Conta nova que feche semana pergunta a essa função, nunca `=== 7`.
**Salga no fechamento** (mesmo dia, ok do dono): `_carnesVendidos` tira da saída a perda da carne que chegou (`PERDA_SALGA`: sol 6%, seca 30%),
porque o vendido já vem em peso depois da salga. "Início + compras − contagem" e o kg por R$ mil continuam em peso cru. Teste: `e2e_semana_dia_fechado.js`.

## 📖 Cardápio novo — rascunho e botão Começar, loja por loja (desde 17/12/2026)

Cardápio novo (PDF interno v11: 47 preços, 11 pratos novos, 3 saem — Acarajé do Gigante, Deu
Cupim P/2, Pastel de Cupim) fica como **rascunho** em `gn_cardapio_versoes` (`itens`: `preco
{de, para}` / `novo {grupo, categoria, ficha_num, gramas, ordem}` / `sai`). Nada muda nas lojas
até o mestre apertar **✅ Começar numa loja** em Painel › 📒 Fichas (`gn-cardapio-novo.js`,
card em cima da lista), no dia em que começa (início = hoje ou até 7 dias pra trás, nunca futuro).

- **Loja por loja** (desde 23/12/2026, pedido do dono: "não vão virar todas as lojas ao mesmo tempo"):
  o mestre escolhe a loja e só ela vira, com a data dela; ↩ Desfazer também é por loja. A linha de
  `gn_vendidos_itens` continua sendo o cardápio **antigo** enquanto faltar loja; a loja que virou tem
  entrada em `por_loja {userKey: {versao, acao, inicio, preco?, fim?}}` (e em `gn_cardapio_versoes.lojas`,
  status `parcial`). Prato novo nasce `ativo=false` — não marcar "ativo" no cadastro, abriria pra todas.
  Quando a **última** das lojas que operam vira (11 menos inativas, sem Maglia —
  `_gn_cardapio_lojas()`), a base e as fichas passam pro novo e as entradas ganham `fim`. Quem lê
  preço ou item do Vendidos passa a loja: `gnFichas.precoEm(c, dia, loja)`,
  `gnVendidos.itensDoDia(cad, dia, loja)`; rede dividida = `precoMedio` (pesado pela venda). Filtro por
  `ativo` precisa aceitar `por_loja`. Preço nas 📒 Fichas só muda com a última loja. Teste SQL:
  `tests/sql/cardapio_por_loja_teste.sql`.
- `rpc gn_cardapio_ativar(p_id, nome, senha, p_inicio, p_loja)` (só mestre; o que segue é a virada da base, na última loja): backup em `gn_backup_ajustes`,
  o preço antigo vai pro `gn_vendidos_itens.preco_hist [{ate, preco}]` (`ate` = véspera), cria os
  novos com `desde` = início, os que saem ficam `ativo=false` + `ate` = véspera (nunca apagados);
  fichas: preço do `cardapio`, novas ligadas, as que saem ficam com `cardapio` vazio e motivo.
  Auditoria `CARDAPIO_NOVO_ATIVAR`. **↩ Desfazer** (`gn_cardapio_desfazer`, `CARDAPIO_NOVO_DESFAZER`)
  volta do backup; prato novo vira inativo (o que vendeu fica).
- **Preço por data**: `gnFichas.precoEm(c, iso)`. 🏷️ Custo e CMV soma a venda de cada dia com o
  preço daquele dia (e mantém o prato que saiu no período em que vendia); CMV teórico usa o preço do
  fim do período. Vendidos (`itensDoDia`) mostra o prato que saiu até o `ate` e carrega
  `ativo or ate` — editar um dia antigo não perde o item.
- **Custo é sempre o de hoje** (catálogo do Pedido, semana a semana — decisão do dono). O custo do
  PDF (`custo_caderno` + `custo_ref:'08/12'`) só vale pro ingrediente sem vínculo no catálogo e
  aparece como "custo do PDF 08/12". Fichas novas 196–208 (aba `CARDAPIO DEZ/2026`) começam
  **a confirmar**: as de 4 queijos parecem copiadas do Mandacaru, JILÓ sem preço, categoria
  provisória NOVIDADES, gramas da Carnes provisórias nos 4 queijos.
- Teste: `e2e_cardapio_novo.js`.

## 📒 Fichas com a cara do PDF (desde 24/12/2026)

Pedido do dono: DRE › 📒 Fichas abrir "igual o PDF". `gn-fichas.js`: abre no **Cardápio** por categoria (nome,
preço, CMV); tocar abre a ficha sozinha na tela (preço, custo, CMV, lucro; ingrediente · quantidade ·
preço cheio · custo no prato); sub-ficha em vermelho abre a receita. Voltar (botão ou celular) anda um
passo (`aoAbrir`/`voltar`, `_registrarTelaSobreposta`). Só mestre corrige.
- **A tela fala g/kg/ml/L/un, o banco guarda como sempre** (0,25 + `KG`): `mede` mostra, `lerQtd` grava. Linha
  não tocada volta idêntica. `unidadeDe` deduz a unidade que o caderno não tinha ("conferir a unidade",
  179 ingredientes em 42 fichas); some ao gravar a unidade ou em "Salvar e confirmar".
- `custo_caderno` é o custo da quantidade **antiga**. Corrigida a quantidade, a antiga fica em `qtd_caderno` e
  `custoFicha` faz a proporção — antes, corrigir sub-ficha ou item sem preço no catálogo não mudava o custo.
- Ficha com ingrediente sem quantidade não tem CMV ("incompleta"; Linguiça Croc mostrava 0,0%).
- **Rendimento na mesma correção** (receita de produção; 24/12/2026): `rendimento_und` preenchido = confirmado
  pelo mestre → custo no prato = quantidade × receita ÷ rendimento, a conta do estoque. Nulo = proporção do
  caderno, como antes (nada muda sozinho). Só grava se mexeu ou apertou "✓ Está certo"; a tela mostra antes
  os pratos que mudam. Uso em outra unidade (1 pct × kg) fica no caderno. O anterior vai pra
  `rendimento_caderno`. Os rendimentos de 11/12 (farofa de ovos, vatapá, arroz, rabada…) são média de mercado.
  **Média de mercado = sugestão** (`REND_REF`/`rendMercado`): só com fonte conferida (10 receitas) e só entra em "Usar
  esta média" (o histórico marca). Sem fonte, a tela diz que não achou — não inventar fator.
Teste: `e2e_fichas_como_pdf.js`.

## Observações das abas do Check-list (desde 17/12/2026)

`obs_abertura` / `obs_checklist` / `obs_fechamento` não existiam em `checklist_diario`: o update
falhava calado e a observação nunca ficava no banco (~2.755 recusas por dia). As colunas foram
criadas com o ok do dono. Para dois aparelhos não se apagarem (o parado regravava a cada 30 s),
`saveAll` só sobe a observação que **este** aparelho mudou desde o último retrato do servidor
(`_chkObsMudancas` / `_chkObsBase`); na carga, a do servidor só troca a daqui quando a daqui não
foi mexida (`_chkObsAntesDaCarga` / `_chkObsDepoisDaCarga`). Sem retrato, nunca sobe o vazio.
Continuam fora de `CHK_COLS_REBASE` e do SELECT de `saveAll`. Teste: `e2e_chk_obs_dois_aparelhos.js`.

## Lembrete das 22h30 do Check-list (push, desde 23/12/2026)

Às 22h30 (e 22h40, só o que falhou) o `pg_cron` do banco (`gn-chk-lembrete-2230`) monta a fila e chama
a Edge Function `gn-push-lote` só com o número do lote. Recebe **gerente/sub da loja com o Check-list
do dia aberto, que confirmou presença hoje e está dentro do horário da escala** (`escala_entrada` /
`escala_saida` de `gn_presenca_loja`; saída menor que a entrada = vira a noite; sem horário, não
avisa; `00:00` a `00:00` é sem horário), com aparelho em `gn_push_lembrete_aparelhos`. O dono pediu: ninguém é avisado fora do turno.
Fora: Maglia, loja inativa, loja fechada no dia, dia sem Check-list começado. O aviso vale 30 min.
Migrações `20261223200000`, `20261223210000` e `20261223220000`; tabelas fechadas à chave pública.

**Chave de envio:** a Edge Function cria o par sozinha e guarda em `gn_push_chave` (só `service_role`
lê; a privada nunca vai para código, resposta nem conversa). O app pergunta a pública por
`gn_push_chave_publica()`. Os avisos gerais das 9h e 19h (`api/gn-push.js`) usam outra chave, que o
Vercel não tem: **não saem, e é para continuar assim** até o dono decidir (iriam para todos os
aparelhos de `gn_push_subscriptions`, inclusive de quem está de folga).

A Home inscreve o aparelho sozinha quando já há permissão (`public/gn-push-lembrete.js`, com crachá,
1× por dia) ou no "Ativar" da faixa 🔔. O mestre registra o celular só para teste; não entra na fila.
Histórico de envio: `gn_push_fila` (60 dias). Desligar: `select cron.unschedule('gn-chk-lembrete-2230')`.
Não alcança: permissão bloqueada, iPhone sem o app na tela de início, celular desligado às 22h30.
Testes: `e2e_lembrete_chk_inscricao.js` e `tests/sql/lembrete_chk_teste.sql`.

## Fotos de despesa apagadas na conferência (desde 17/12/2026)

Confirmar a conferência no RH (`_limparFotosCaixaConferido`) apaga a foto da despesa e, desde
17/12, tira o link em `gn_caixa_despesa.foto` antes (só apaga o arquivo se o link saiu). Em RH ›
Despesas a despesa de caixa **conferido** sem foto é "foto apagada na conferência"
(`fotoApagada`, `_despConferidos` lê `gn_lojas.all_data.caixa_conferencias`) e não conta como
"sem foto". Falha ao ler as conferências: volta ao "sem foto". Teste: `e2e_rh_desp_foto_conferida.js`.

## Workflow de PR

Commits vão pra branch `claude/repository-migrations-7xps6s`, PR em draft até o usuário
pedir "mergear" explicitamente (webhooks de deploy do Vercel não contam como aprovação).
Após um PR mergear, reiniciar a branch a partir de `origin/main` antes do próximo commit.

## Simulador 5x2 → Efetivar (escrita na escala)

A aba Simular 5x2 (`gn-checklist.html`) era só rascunho. Desde 07/12/2026 ela tem **uma**
escrita em `gn_comissoes`: o "✅ Efetivar", com nome + senha de **gerente da loja ou mestre**
(sub-gerente não), conferidos por `verificar_login`. As regras (puras, testáveis) moram em
`gn-lojas-config.js`: `gnSim5x2Pontos`, `gnSim5x2AplicarSemana`, `gnSim5x2RevezarDomingos`, `gnSim5x2DomingoMes`
e `gnSim5x2DiasSeguidos`.

- Ponto **grave** bloqueia o botão: folgas ≠ 2, dia sem horário, mais de 10h líquidas no dia,
  menos de 11h entre um dia e o seguinte (domingo → segunda conta), gente na Escala que não
  está na simulação. **Atenção** só avisa: fora das 42h, domingo de direito no mês, sexo em branco.
- **Planejamento mensal** (`_sim5x2.semanas`, 4 ou 5 semanas; `_sim5x2.folgas` é sempre a
  semana da aba ativa). O domingo só fecha no mês: `gnSim5x2RevezarDomingos` alterna as
  mulheres em 2 grupos (domingo sim, domingo não) e espalha os homens (1 por mês);
  `gnSim5x2DomingoMes` confere. Grave do mês: mais de 6 dias seguidos de trabalho
  atravessando semanas (`gnSim5x2DiasSeguidos`). "📅 Mês (RH)" imprime a folha do mês.
- Grava cada semana do mês com o **seu** plano, a partir da escolhida (atual ou futura, nunca
  passada), criando a que faltar. Só troca PRESENTE/FOLGA e o horário; férias, afastamento,
  atestado, falta e banco ficam.
- **Depois do plano o revezamento continua sozinho** (desde 10/12/2026 — antes toda semana
  seguinte repetia a ÚLTIMA aba e o domingo congelava). Cada pessoa leva `rev5x2 {ini, seq,
  hd}` na Escala; `gnSim5x2CicloSemana` dá a aba da semana: mulher alterna domingo sim/não
  (mesmo com plano de 5), homem 1 domingo a cada 4 semanas (`GN_SIM5X2_CICLO_HOMEM`), o resto
  repete as abas. Semana que já existe é gravada pelo ciclo no Efetivar; semana que nasce
  depois herda pelo ciclo (`gnSim5x2HerdarRevezamento` no `getComissoesFuncsHerdados`/fusão
  do Check-list e no `getFuncsHerdados` do Gorjetas). Troca à mão na Escala vale só pra
  aquela semana. Desfazer devolve o `rev5x2` de antes. Grave novo: a virada do plano pro
  automático (`gnSim5x2Continuar`, 3× o plano) com mais de 6 dias seguidos. Efetivações de
  antes de 10/12 não têm `rev5x2` (congelam até efetivar de novo).
- A 5x2 atravessa as semanas porque a FOLGA é herdada. Por isso o Gorjetas
  (`getFuncsHerdados`) passou a herdar FOLGA/NT/AFASTAMENTO igual ao Check-list — zerar tudo
  pra PRESENTE apagaria a escala efetivada.
- `sexo` agora é herdado e recuperado do histórico (`COMISSOES_CAMPOS_CADASTRO`): antes
  sumia toda segunda, e é ele que faz a conta da folga de domingo.
- **Pessoa do plano × vaga da semana: `gnSim5x2Casar`** (id + nome → só nome → só id quando o
  nome do plano não existe na semana). O `id` da vaga NÃO é estável entre semanas: semana
  gravada vazia é completada pela herança e renumera as vagas (Boulevard: Jonatan 25 na 48, 26
  da 51 em diante). Casar só por id dava a folga de outra pessoa.
- **↩ Desfazer**: a efetivação grava em `detalhes.desfazer` (v2) só o que mudou, por pessoa e
  sem repetir (`gnSim5x2Mudancas`/`gnSim5x2PacoteDesfazer`; Bangu 52 semanas = 67 KB). Desfazer
  (gerente/mestre, `DESFAZER_ESCALA_5X2`) só vale pra **última** ação da loja, nunca mexe em
  semana que já passou, e só devolve o "antes" onde a Escala ainda tem o que a efetivação
  gravou — falta/férias/horário mexidos depois ficam (contados como conflito). O pacote não
  desce ao abrir o simulador, só na hora de desfazer.
- Horário por setor ("Aplicar a todos", `gnSim5x2HorarioSetor`) limpa os ajustes por dia.
  Painel "📋 Escala 5x2 nas lojas" (mestre/supervisão): última ação de cada loja que opera,
  sem a Maglia.
- **Avisos na tela** (desde 10/12/2026 — Nova América efetivou certo pra 14/12 e achou que não
  salvou; Norte Shopping abriu 4 vezes e nunca gravou): motivo do bloqueio colado no botão
  (`#sim5x2-bloqueio`, até 3 graves); "Salvar" sem nome destaca o campo e diz que nada foi salvo;
  salvar diz que é **rascunho** e que a Escala não mudou; efetivar pra semana futura avisa que a
  atual não mudou (`_sim5x2AvisoSemanaAtual`).
- **Dias seguidos atravessando as semanas** (desde 11/12/2026 — Nova América montou o mês aba por
  aba e não viu 12 pessoas com 7 a 10 dias seguidos na virada). A conta (`_sim5x2Seguidos`) começa
  na semana da **Escala antes do plano** (`_sim5x2Antes`: quem não está PRESENTE/horista/etc.
  descansou; ela não se mexe aqui, só cobra a sequência que entra no plano — `desde` em
  `gnSim5x2DiasSeguidos`), passa pelo plano e pela continuação automática
  (`gnSim5x2SequenciaCompleta`). Mais de 6 = grave (bloqueia o Efetivar), também com 1 semana só.
  A grade mostra `N→` (dias que a pessoa chega trabalhando) e borda vermelha do 7º dia em diante;
  a aba ganha ⚠. `gnSim5x2QuebrarSeguidos` acha a troca: UMA folga de UMA semana do plano pra
  outro dia da mesma semana (2 folgas mantidas), **nunca** mexe/joga folga no domingo; prefere a
  que resolve, depois o dia mais perto, depois o mais fraco de venda. Botão "Aplicar" por pessoa e
  "🔧 Corrigir" (até 3 voltas). A transição 6x1 → 5x2 também cai aqui: folga só na segunda e o
  plano folgando no fim da semana dá 7+ (é irregular, não falso positivo). Teste:
  `e2e_sim5x2_seguidos.js` (fixture `sim5x2_nova_america_1112.json` = só índices das folgas).
- **🔧 Corrigir olha a cobertura do setor** (desde 11/12/2026, **só aviso**): entre as trocas que
  resolvem os dias seguidos, `gnSim5x2QuebrarSeguidos(..., funcs)` prefere a que não deixa o setor
  sem ninguém no dia e, depois, a que não cria um dia mais fraco que o mais fraco do setor na semana
  (`gnSim5x2Cobertura`; setor de 1 pessoa não conta). Sem outra saída, troca mesmo assim e avisa:
  texto no botão "Aplicar", linha amarela no quadro do 🔧 e ponto de **atenção** (`_sim5x2.cobertura`,
  tipo `cobertura`) — nunca grave, o Efetivar continua liberado. O aviso some quando a semana é mexida
  à mão ou refeita pela Sem 1. No caso real da Nova América (11/12) nenhuma das 12 trocas apertava
  setor: o critério não mudou nada lá.
- **Setor sem ninguém por folga à mão** (desde 11/12/2026, **só aviso**): `gnSim5x2SetoresVazios(funcs,
  semanas)` acha, em cada semana do plano, o dia em que **todos** de um setor de 2+ pessoas folgam
  (setor de 1 pessoa e sem setor ficam fora). Vira ponto de **atenção** `setor_vazio`, um por setor
  com os dias e as semanas; o que o 🔧 já avisou (`_sim5x2.cobertura` com `vazio`) não repete. Em
  11/12: 4 de 17 cenários reais (ASG, Copa/Bar, Sub Gerente).
- **☀ Revezar e "acompanhar a Sem 1" espalham o setor** (desde 11/12/2026 — antes juntavam folga:
  turma de domingo distribuída na loja inteira e folga de semana completada com "o dia mais fraco",
  o mesmo pra todos). A turma da mulher e a semana de domingo do homem saem de
  `_gnSim5x2EscolherTurma` (menos gente do setor ali; empate → equilíbrio da loja, como antes), e
  `gnSim5x2EspalharSetor` troca a folga de dia de semana que esvazia o setor pro próximo dia fraco
  em que ele não esvazia. Não toca domingo, a Sem 1 do acompanhar nem o dia que a gerente já deixou
  vazio na Sem 1; só aceita a troca que não piora os dias seguidos. Real (11/12, Revezar): Bangu 7→0,
  Boulevard 8→0, Caxias 3→0, Nova América 4→0, S. Gonçalo 1→0. O que sobra no acompanhar é domingo
  de 2 mulheres do mesmo setor que trabalham o domingo na Sem 1 (a lei obriga as duas a folgar o
  seguinte) — só a gerente resolve, na Sem 1; o aviso `setor_vazio` mostra.
- **Quadro "📌 O que o Efetivar grava"** (`#sim5x2-padrao`, `_sim5x2PadraoHtml`, desde 10/12/2026 —
  o dono achava que só a 1ª semana era gravada e as outras viravam cópia): lista cada aba com a
  data da semana e se é igual à Sem 1, diz que depois do plano a Escala repete a **última** aba
  e que mexer na Sem 1 refaz as outras (menos as ✋).
- **As abas acompanham a Sem 1** (desde 11/12/2026 — Nova América "fez a primeira semana e colocou
  no automático": as abas 2–4 tinham ficado com a sugestão antiga e a virada deu 7–10 dias seguidos;
  acompanhando a Sem 1 dela, 0). Mexer na Sem 1 refaz as outras por `gnSim5x2SeguirSem1` (a Sem 1
  fica exata; domingo de cada um parte dela: mulher alterna, homem sem domingo na 1ª ganha um nas
  seguintes). Aba mexida à mão (ou pela troca do 🔧) entra em `_sim5x2.editadas` (✋), para de
  acompanhar e ganha "↺ Voltar a acompanhar a Sem 1". `editadas` vai no cenário salvo; cenário
  antigo infere por `gnSim5x2Editadas` (aba que não bate com o cálculo = mexida) — nada muda
  sozinho ao abrir. ☀ Revezar / Sugerir / Zerar limpam as ✋.

## Preços da mercadoria (Estoque › 🖨 Relatórios › 💲 Preços)

Desde 08/12/2026. Fonte: o que a loja **recebeu na Entrega** (`rpc gn_custo_merc(p_de, p_ate)`:
item × loja × semana × mês, qtd e valor). `valor_recebido` é o **total** da linha (qtd × preço
da caixa), então preço = valor ÷ qtd na unidade do catálogo. O `gn_catalogo_custo_hist` só
começou em 07/12 — a Entrega tem desde agosto.

- Comparação é **da loja contra ela mesma** (`gnCustoMerc.comparar`): efeito preço =
  (preço agora − preço antes) × qtd comprada agora. Nunca comparar a média da rede: mistura RJ
  com SP e quem comprou mais com quem comprou menos (a Coca "sobe" sem preço mudar). O resto
  da diferença do gasto é **quantidade/mix**. Preço antes → agora só aparece quando as lojas do
  item são da mesma região.
- Semana × semana anterior, Mês × mês anterior (pelo dia em que chegou), Trimestre, Livre;
  série semana a semana dentro do mês; filtro de loja e grupo; PDF / WhatsApp.
- Preço fora de 1/3–3× a mediana de 180 dias do item = erro de unidade × caixa: fica **fora da
  conta** e aparece à parte (em 08/12: 374 de 15,7 mil linhas, R$ 439 mil). Maglia fora.
- Itaquera nunca recebe pela Entrega (marca tudo "não chegou" — ver abaixo) e Guarulhos quase
  não recebe pelo app — SP fica sem comparação até isso mudar.
- **"Chegou sem nota" em fornecedor que sempre manda nota** (desde 12/12/2026, só aviso): `rpc
  gn_entrega_forn_nota(p_dias)` dá, por fornecedor, entregas (loja × dia, rede sem Maglia) e em
  quantas o número da nota foi digitado. Com 10+ entregas e 95%+ com nota (`EP_NOTA_HABITO_*` em
  `gn-lojas.html`; em 12/12: 30 de 50 fornecedores — Coca 81/82), marcar "Chegou sem nota" mostra o
  histórico no modal e pede confirmação ao salvar; confirmado, a observação ganha `FORNECEDOR
  COSTUMA MANDAR NOTA — SEM NOTA CONFIRMADO`. Transferência e troca não perguntam. Falha de rede =
  sem aviso. Motivo: Itaquera 07/12, Coca e Casa Nordestina sem número. Teste:
  `e2e_entrega_sem_nota_habito.js`.
- **A Entrega recusa preço absurdo** (desde 08/12/2026, `_epPrecoAbsurdo` em `gn-lojas.html`):
  preço por unidade (valor ÷ qtd) fora de 1/3–3× de **todas** as referências que existem — a
  mediana da rede em 180 dias (`rpc gn_entrega_preco_ref`, só com 3+ compras) e o preço do
  pedido (`valor_previsto ÷ qtd_prevista`). Bater com uma basta: troca de embalagem já acertada
  no catálogo não trava a loja. Sem referência ou valor 0, não confere. Mestre/compras confirmam
  mesmo assim e o recebimento ganha `PREÇO FORA DO NORMAL CONFERIDO POR …`. Só no app (o banco
  não recusa: a fila offline reenviaria pra sempre). Maglia fora. Nos 30 dias antes pegaria 13
  de 3.548 recebimentos, todos erro.
- **A Entrega confere a quantidade das 4 carnes** (desde 13/12/2026, `_epQtdCarneAbsurda` em
  `gn-lojas.html`): carne de sol, carne seca, picanha e camarão (item 207/209/392/237, ou a cópia
  de SP pelo `origem_item_id`) conferidos com mais de 3× o pedido pedem confirmação; mais de 10×
  a loja não confirma, só mestre/compras, e o recebimento ganha `QTD FORA DO NORMAL CONFERIDA POR
  …`. Vem antes da trava de preço. Outros itens não: a unidade do pedido nem sempre é a da
  conferência (tomate pedido "1" e conferido 20 kg). Entrega parcial e Maglia fora. Caso real:
  Norte Shopping 05/10, carne seca 22.700 kg conferidos de 20 pedidos (era 22,7) — o Painel
  contava. Teste: `e2e_entrega_carne_qtd_absurda.js`.

**Contagem de carne fora do normal no Check-list** (desde 13/12/2026, `_carneConferirContagem` em
`gn-checklist.html`): contagem do dia, início e contagem de 2ª conferidos quando o número sai do
campo (onchange). Normal = o maior entre a **mediana** das maiores contagens das últimas 8 semanas
da loja naquela carne (mediana pra erro antigo não virar normal; uma consulta por loja/semana) e o
que a semana permite (maior contagem já lançada + entradas). Mais de 3× pergunta (cancelar apaga o
número); mais de 10× a loja não salva, só supervisão/mestre, com auditoria
`CARNE_CONTAGEM_FORA_DO_NORMAL`. Sem referência nenhuma, não confere. Contra o histórico (5.762
contagens até 12/12): 4 barradas, todas erro (Rancho 39.050 kg de camarão), e 6 perguntas. Teste:
`e2e_carnes_contagem_fora.js`.

**Carne entra na semana em que CHEGOU** (desde 24/12/2026): São Gonçalo confirmou 100 + 41,7 kg (mesma
nota) na quinta 24/12 e a aba Carnes só somou 41,7: os 100 eram de pedido marcado pra 18/12 e foram pra
semana passada. A semana é `chegou_em` (a loja respondeu "antes da contagem") ou o dia da confirmação,
**nunca a data marcada no pedido**. A conta mora só em `gn-lojas-config.js` (`gnCarneChegada`,
`gnCarneEntradasSemana`, `gnCarneAplicarEntradas`), usada no Check-list, no Lojas › Entrega, no Painel e no
acompanhamento; consulta de `gn_provisoes` pra isso usa `gnCarneJanela`, não a semana. Confirmação de antes
de `GN_CARNE_CHEGADA_DESDE` (08/12) segue a regra velha. Nota cuja entrega já contou em outra semana não entra
de novo; mesma nota com o mesmo peso quebrado em dois pedidos conta uma vez (Bangu, 199,301 kg em dobro).
Teste: `e2e_carne_semana_chegada.js`.

**A contagem de segunda entra sozinha nas Carnes** (28/12/2026, pedido do dono): quem copiava era a tela do Check-list, só quando alguém
abria. Agora é o banco (gatilho `gn_carnes_puxar` em `gn_contagens_pedido`, função `_gn_carnes_puxar`), na hora do envio, com a mesma regra de
`_carregarCarnesAutoLojas` — mudar nos dois juntos. Só campo vazio, ou o que ainda é o número da contagem que a loja corrigiu; erro ali nunca
impede a contagem. Loja nova: pôr o slug na função. Teste: `tests/sql/carnes_puxar_contagem_teste.sql`.

**Relatório da loja na 🧮 Semana** (desde 10/12/2026, `montarRelLoja`/`vRelLoja` em `gn-estoque.js`):
ao abrir uma loja, "🖨 Relatório desta loja" — 📦 só saldo ou 📋 completo, filtro por categoria
(`gn_catalogo.grupo`: PETISCOS, BEBIDAS…), WhatsApp/PDF, agrupado por categoria. Saldo = contado
(semana fechada) ou teórico até ontem (aberta). Item que nenhuma ficha baixa não ganha saldo
teórico (seria contagem + entradas sem venda): sai à parte com a contagem; item sem conversão
confiável sai sem número, só com o motivo. Em 10/12, 11 dos 18 petiscos da Bangu não tinham
baixa: as fichas usam a sub-ficha de produção ("BOLINHO ACARAJE PROD", "VATAPA PROD"…) e não o
item comprado pronto (ACARAJÉ 500G).

**Petisco pronto = vínculo no item comprado** (dono, 10/12/2026: "a loja recebe tudo pronto"):
o "…PROD" da ficha aponta pro item do catálogo, igual ao Boi Bumbá (`gn_fichas_vinculos`,
auditoria `VINCULO_PETISCO_PRONTO`): acarajé ×0,5 (1 unid = pacote de 500 g), vatapá ×1 (kg),
chip ×0,08, coalho de jaqueta e macaxeira arrepiada ×2 (0,5 da ficha = 1 pacote), carne de
hambúrguer 120g ×0,12 e 40g ×0,04 (kg). Fator conferido pelo custo do caderno (bate com o preço
do catálogo). `precoUnit` lê "120G (6)" como 6 × 120 g (só PCT, "(N)" logo após o peso) — antes o
pacote inteiro custava como 120 g. Fichas acertadas com o dono no mesmo dia (`FICHA_PETISCO_PRONTO`):
Xique Xique de Camarão leva 1 XIQUE DE CAMARÃO 200G no lugar de camarão cru + panko + parmesão;
MOLHO FERRUGEM (ml ≈ g) 150 no Deu Cupim 2p, 300 no 4p, 50 no Cabra Bão e Rei do Cangaço (Cabrinha
não leva); Loucura do Gigante = 1 pacote (2UND) = 1 porção de 2 bolinhos, R$ 5 (CMV ~12%, conta-se
em pacotes). Massa de Aipim (bolinho do rodízio) sai da lista — fica sem baixa.

As abas DRE, 📒 Fichas, 🍽️ CMV teórico e 🏷️ Custo e CMV têm a barra "Relatório:" (`_dreRelBarra`
/ `_DRE_REL` em `gn-home.html`; cada módulo exporta `relatorio(el)` e gera do que está na tela).

## 📉 Estoque mínimo por loja (desde 23/12/2026)

Pedido do dono: margem de segurança por item (saída da semana, dia da entrega, ruptura) com aviso por
loja. **Só aviso**: não trava, não mexe no Pedido, nada é gravado. `public/gn-estoque-minimo.js`
(conta pura `calcular`) + `rpc gn_estoque_minimo_dados(p_lojas {userKey: slug}, p_hoje)` (7 contagens
oficiais e o que entrou entre elas: Entrega ± transferência − devolução, na unidade da conversão).

- Saída da semana = contagem + entradas − contagem seguinte; vale a **mediana** de 6 semanas. Menos de 4
  semanas válidas, 2+ negativas ou `entrada_lojas` = **sem base** (não inventa mínimo).
- Mínimo = saída × fatia da semana que vende de segunda até o dia da entrega (8 em 10 entregas do
  fornecedor; 7+ dias = pedido da semana anterior → resto por 7) + margem (1 dia de venda ou a oscilação,
  o maior). A fatia vem dos vendidos das 4 últimas semanas **completas** (a aberta distorce).
- "Tem" = contagem + o que entrou depois; o que vendeu desde a contagem **não** é descontado (a tela diz).
  0,01 digitado = zerado. Papelões e guaraná+Pepsi somados (`JUNTOS`, igual ao `AGRUPADOS` do gn-estoque.js).
- Onde: Home da loja (linha em "Precisa de você hoje"), Painel › Atenção (só loja com item zerado ou que
  não dura até a entrega; não toca o sino) e DRE › 📦 Estoque › **📉 Mínimo** (ranking, busca, WhatsApp).
- Só RJ que opera; SP fica fora até a Entrega ser confirmada no app; Maglia fora. Contagem com 9+ dias
  não acusa. Limite: em semana de data especial a venda passa da mediana (seg 21/12/2026: ~2× a normal).
  Teste: `e2e_estoque_minimo.js`.

## ⚖️ Ficha × real (Estoque, desde 25/12/2026)

DRE › 📦 Estoque › **⚖️ Ficha × real** (`public/gn-ficha-real.js`), **só leitura**: itens que as lojas do Rio gastam
sempre a mais ou a menos do que as fichas dizem, nas 4 últimas semanas fechadas. Isso é ficha, preparo ou
refeição da equipe, não perda de uma loja.
- Nenhuma conta de estoque mora lá: usa `gnEstoque.carregarSemana` (que devolve também `vend`, `cad`, `fd`),
  uma semana por vez. Real ÷ ficha = **mediana das lojas** (média era puxada por erro de digitação).
- Entra na lista: 15+ pares loja × semana, 4+ lojas, 78% pro mesmo lado, 15%+ e R$ 100+ por semana (`REGRA`).
- "Teria X g por venda" é a conta se a causa fosse só a ficha: pesar antes de mudar. SP e Maglia fora.
Teste: `e2e_ficha_real.js`.

## 🏆 Gorjetas Mestra só com gorjeta (desde 01/01/2027)

Dono: "tem informações que nem competem a ele". `MS_ENXUTO` (gn-comissoes-mestra.html) tira caixa do dia, check-list, manutenções,
CMV de compras e datas especiais, e **não baixa** mais nada disso. Onde ficam: chips do alto do Painel, app Manutenção, DRE › CMV ›
Compras por loja, Vendas › Comparativo. "Dinheiro" virou **Mês**. Faltas ficam: mexem no rateio. Não recolocar.
`gn_ms_enxuto = 'antigo'` traz de volta (padrão das suítes antigas). Teste: `e2e_mestra_enxuta.js`.

## 🗂 Abas do Painel que eram o mesmo assunto (desde 01/01/2027)

Pente fino do dono. `DASH_IRMAS` (gn-home.html): **🍽️ CMV** = Esperado × real (`cmvteo`) + Por prato (`custo`) + Compras por loja
(`cmvcompras`, `public/gn-cmv-compras.js`); **🔒 Bloqueios** = Quem travou + O que melhorou (`efeito`). Os ids antigos continuam valendo em
`_setDashTab`; `_abaMae(id)` diz a aba que acende. Aba nova com irmã: uma linha em `DASH_IRMAS`.
- Compras por loja veio da Gorjetas Mestra: notas do Lojas › Entradas (data da nota, só as chaves da própria loja) ÷ venda do Check-list.
- Vendidos: Coca × estoque da semana fechada e chopp × barris ficam só no 📊 Acompanhamento; o saldo da Coca da semana em andamento continua lá.
  O relatório (WhatsApp/PDF) dos Vendidos não mudou.
- `gn_painel_enxuto = 'antigo'` volta às abas separadas (padrão das suítes antigas). Teste: `e2e_painel_abas_juntas.js`.

## 📦 Estoque com 5 botões (desde 01/01/2027)

Pente fino do dono ("funcional e direto, sem repetição"). Eram 12 botões e a mesma semana em três deles. Agora, no celular e no
computador: **🧮 Semana** (Painel + Semana + Contagem + Relatório), **📉 Mínimo**, **🧾 Notas** (Sem confirmar, Peso, Preço da nota, Preço no mês),
**📒 Fichas** (Ficha × real, O que falta) e **⚙️ Cadastro** (Conversões, Nomes). Código: "Menu de 5" em `public/gn-estoque.js`.
- Nenhuma conta nova: `vSemana5` usa `carregarSemana`, e as linhas que abrem reaproveitam pedaços do `vPainel`/`vSemana`/`vContagem`.
- Abre na **semana passada** (a em andamento ainda não tem falta). Selo de Notas = o número da tela: esta semana e a passada.
- Perdas: avaria de uma loja acima de R$ 1.000 e de 25% do consumo dela pede "confira" (Bangu, 26/12: 700 "barris" de chopp).
- **🔎 Venda por produto** foi para Operação › 🧾 Vendidos; desde 02/01/2027 a Semana tem um botão que a abre ali mesmo (ver abaixo). `gn_est_menu = 'antigo'` volta aos 12 botões (padrão das suítes antigas).
Teste: `e2e_estoque_menu5.js`.

## 🔎 Venda por produto (Estoque, desde 31/12/2026)

Operação › 🧾 Vendidos › **🔎 Venda por produto**, e pelo botão em DRE › 📦 Estoque › Semana (`public/gn-venda-produto.js`), pedido do dono, **só leitura**: um ou mais produtos por semana, mês,
trimestre (o do BI: dez–fev) ou datas; total somado em cima e cada tipo embaixo, por loja, salão × delivery, contra os mesmos dias do período anterior.
- Pede ao banco **só os produtos escolhidos** (`itens->id->>q`), nunca a linha inteira do dia; páginas de 1.000. `q` já inclui o delivery.
- Dia sem lançamento nunca vira zero; dia fechado aparece como "fechado". Preço = o do dia, naquela loja (`gnFichas.precoEm`). Maglia fora.
- Item com `desde` até 30/11/2026 já vendia antes e só não era lançado: antes disso não há número nem comparação. `desde` depois = produto novo.
- Busca por apelido da categoria ("hambúrguer" acha os LANCHINHO): `SINONIMO`. O texto do WhatsApp é o formato aprovado pelo dono em 30/12.
- **Botão no Estoque** (02/01/2027; o dono procurou lá e não achou): é a MESMA pesquisa, com uma escolha só para os dois lugares. Nó que volta
  para a tela chama `gnVendaProduto.reabrir(el)`, que só redesenha se a escolha mudou no outro. Não criar segunda cópia.
Teste: `e2e_venda_produto.js`, `e2e_estoque_botao_venda.js`.

## 👷 Extra › ⚖️ Caixa × Pool (desde 23/12/2026)

Pedido do dono: semana a semana, o extra pago pelo **caixa** × o pago pelo **pool** das gorjetas × o que
foi **rateado** à equipe (a comissão de quem faltou). `public/gn-extra-pool.js`, chave no topo da aba
Extra do Painel; só leitura, 4/8/12 semanas fechadas + a atual (fora dos totais), Maglia fora.
- Pool = `calcSemana()` com a mesma cadeia de saldo do Gorjetas (igual em todas as semanas das 10 lojas
  em 23/12); extra = `gnDespesaEhExtra`. Usa `_dashComissoesAll`, não baixa as gorjetas de novo.
- **Cabia no rateio** = menor entre extra do caixa e rateado, por loja × semana. `saidaEhExtra`: o motivo
  da saída é livre; consumo, premiação, falta de caixa, erro, comissão e vazio = outra saída.
- 26/10 a 20/12: caixa R$ 53.968, pool R$ 2.200, rateado R$ 43.292, cabia R$ 29.006.
Teste: `e2e_extra_caixa_pool.js` (compara com o próprio app Gorjetas).

## 🚨 Pedido urgente (app Pedidos, desde 10/12/2026)

O Matheus pede na segunda alguns itens pra chegar na terça, e o pedido principal só sai na terça
depois da conferência. Esse pedido era feito por fora do app — sem provisão, a loja não confirmava
na Entrega e a mercadoria virava sobra na contagem. Agora é a aba **🚨 Urgente** do Pedidos:

- Pedido **separado** do semanal, mesmo esquema da Hortifruti: `gn_pedidos.regiao` = `URGENTE`
  (Rio) / `URGENTE_SP`, **um por dia** (`data_pedido`), `semana_inicio` = segunda do dia. Quem lê
  o semanal (`carregarPedidoAtual`, Lojas, "Já pedido") filtra `RJ`/`SP` e não o enxerga.
- Só **compras e mestre** (`PED_URG_CARGOS`, `_podePedUrg`) veem a aba e criam o pedido — e,
  por pessoa, quem tem `'urgente'` em `permissoes.pedidos_abas` (Eduardo, liberado pelo dono em
  10/12/2026). Lista nula ("todas as abas") não libera quem não é compras/mestre. No app Usuários
  a 🚨 Urgente é aba "explícita" (só fica marcada se estiver na lista); a tela agora conhece
  todas as abas do Pedidos — antes salvar o Eduardo/Oseas por lá apagava Edu/Carnes/Trios/etc.
- Confirmar pergunta a data de entrega (padrão **amanhã**, editável) e grava todas as provisões
  com ela. A loja confirma na Entrega normalmente — o fornecedor e o item ganham "🚨" lá.
- **Somar ao principal = mostrar junto, sem mover** (decisão do dono): o pedido principal mostra
  `🚨 Urg: N` por item e loja (`S.pedUrgSemana`, provisões não canceladas dos urgentes da semana).
  Nada é descontado sozinho do rascunho das lojas. O Prov.ant da semana seguinte já soma tudo.
- Não confundir com a ⚡ urgência das lojas (`urgenciaGlobal`/`urgencia_em`): aquela é a lista de
  itens de giro que a loja manda antes de fechar o pedido da semana, dentro do semanal.
- Trocar de aba grava antes a quantidade ainda no debounce (`_flushQtdTimersPendentes` no
  `setTab`) — senão ela cairia no pedido que a tela passou a mostrar.

## Aba Edu do Pedidos — todos os fornecedores (desde 11/12/2026)

A aba Edu abre com **todos** os fornecedores do semanal (Hortifruti fora — tem aba própria):
`_fornecedorNoEscopoAtivo` devolve true pro Edu. `EDU_FORNECEDORES` continua sendo "os dele"
(AMBEV, NOGMIX - JBS, FAFS, Saudali/Ciacarne, Dugomes, Frescato, Top Alto — JBS saiu e os 3
últimos vieram do Matheus em 11/12/2026, decisão do dono) e serve pra:
- atalho do seletor **"⭐ Só os do Edu"** (`EDU_FILTRO`; não vaza pra Pedido/Matheus, que
  compartilham `S.fornFiltro` — `_fornFiltroAtivo`/`_passaFiltroForn`);
- **"Novo Pedido"** (`_fornecedoresDaAbaAtiva`): o fornecedor escolhido no seletor; sem escolha,
  só os dele — nunca zera o que o Matheus ainda está lançando;
- **Confirmar**: a janela lista todos os pendentes, mas só vêm marcados os dele (ou o escolhido)
  — `_confirmarMarcadoDeInicio`;
- card de total da semana e filtro "edu" das Provisões.
Matheus = o que não é do Edu nem do Oseas. Teste: `e2e_pedido_edu_todos_forn.js`.
O ✓ Confirmar (`#ped-btn-confirmar`, `_atualizarBtnConfirmar`) é recalculado a cada quantidade
salva, sem redesenhar a tela — antes, depois do "Novo Pedido" ele só voltava trocando de loja/filtro
(11/12/2026). Idem a faixa laranja da loja no topo e a contagem de itens da barra (`renderTotalLoja`).
Teste: `e2e_pedido_btn_confirmar.js`.
Aviso **"🔓 2ª rodada aberta"** (`#ped-rodada-aviso`, `_rodadaAbertaAvisoHtml`, desde 11/12/2026 — o Edu
abriu, não lançou nada e achou que tinha começado): fornecedores reabertos da aba, quantos itens
(item × loja) cada um já tem e quais estão sem nada; atualiza junto do ✓ Confirmar. Na aba Edu só os
dele + o do seletor + onde ele já lançou (a rodada do Matheus não aparece). Teste: `e2e_pedido_rodada_aviso.js`.

## Vendidos: rascunho no aparelho (desde 24/12/2026)

Pedido do dono: "Segurança de dados, pra que não se perca com a falta de internet ou internet oscilando".
São uns 80 itens por dia e, até assinar, tudo ficava só na tela. `gn-vendidos.js` grava a cada tecla em
`gn_vend_rasc_<loja>_<dia>` (salão, delivery, hora, quem estava logado e `base`, o lançamento que estava no
banco); abrir o dia traz de volta com aviso azul; assinar ou descartar apaga; sai sozinho com 7 dias.
- **Rascunho não é lançamento**: a trava das 11h, a liberação e a senha são as de sempre; senha nunca é guardada.
- **Antes de gravar, confere o banco de novo**: outra pessoa lançou no meio-tempo = nada é gravado por cima
  sem a pessoa escolher "Usar o rascunho"; mesmas quantidades = a resposta tinha se perdido, só fecha.
- No formulário, 25 s sem resposta (`LIMITE_MS`) conta como sem internet, em vez de prender em "Salvando...".
- A limpeza por versão do Lojas não toca em `gn_vend_rasc_` (lista fechada, ver "Limpeza por versão do Lojas"). Teste: `e2e_vendidos_rascunho.js`.

## Vendidos: quantidade fora do normal (desde 25/12/2026)

Bangu 16/12: 685 Baiões com Legumes num dia (o maior outro dia: 1). `q` já inclui o delivery (`qd`): não somar os dois. Ao tocar em Assinar, `gn-vendidos.js`
mostra "Confira este número" (`foraDoNormal`, pura; `_telaConfira`). **Só pergunta, nunca impede.**
- Régua = a própria loja: `rpc gn_vendidos_normal(p_loja userKey, p_dia)` dá, dos 28 dias antes, os dois maiores
  dias de cada item. Avisa com 4× o maior dia, a partir de 20; item que não vendia, a partir de 50. Maior dia que
  já era um erro não vira régua (vale o segundo). Menos de 14 dias lançados ou EMBALAGEM: não compara.
- Chega em segundo plano; sem resposta, assina como antes. Conferido o mesmo número, não pergunta de novo.
Teste: `e2e_vendidos_fora_normal.js`.

## Contagem: número que não tinha como ser (desde 24/12/2026)

Pedido do dono: "Número, eles precisam ser cada vez mais precisos". Na prévia de Urgência/Finalizar (Lojas ›
Pedido) aparece "N itens contados acima do que a loja podia ter". Regra em `gn-contagem-teto.js`
(`gnContagemTeto`, `avaliar` é pura), ligada por `_tetoContagem` no `gn-lojas.html`:
- Teto = última contagem antes desta semana + recebido pela Entrega desde o dia dela + o que espera confirmação.
  Venda, avaria e devolução não entram: o aviso é do impossível, não do improvável.
- **Só avisa.** A prévia abre na hora e não espera a conferência; o que é enviado não muda; falha de rede, demora
  ou arquivo ausente = prévia de sempre. Não transformar em trava sem pedido do dono.
- **Não mostra o teto nem a contagem anterior**, de propósito (mesma razão do Est.ant oculto): a loja copiaria.
- Fora: SP (Entrega não confirmada no app), Maglia, item sem contagem anterior ou com zero, sem conversão
  conferida, sem controle, compra por fora, sem recebimento em 45 dias, com transferência recebida de nome
  parecido, até 10% acima ou menos de R$ 50.
- `adiantar` busca quando a loja digita o primeiro número (uma vez); a prévia busca de novo e só usa o guardado se
  a internet falhar ou passar de 6 s. "Corrigir" abre a categoria do item (`_pedidoMostrarItem`).
- Teste: `e2e_contagem_teto.js`.

## Contagem: a que horas contaram e itens caros (24/12/2026)

Na mesma prévia (Lojas › Pedido), **só pergunta e só avisa**; sem resposta, sem internet ou sem os arquivos o
envio é o de sempre:
- **Hora** (`gn-contagem-hora.js`): seg a qua, 100+ itens, todas menos a Maglia: "Ontem, ao fechar" ou "Hoje,
  às __". Fica no aparelho (`gn_cont_hora_<slug>|<dia>`) e sobe pela função `gn_contagem_hora_salvar` (tabela
  `gn_contagem_hora`, migração `20261224230000`; uma linha por loja e dia, gravação direta fechada).
- O 🧮 Estoque (`tsRecebimento`) usa essa hora no lugar de `criado_em`, que é a do ENVIO: entrega conferida
  entre a contagem e o envio é da semana nova. `chegou_em` continua mandando; sem resposta, regra de sempre.
- **Itens caros** (`carosSemContagem` em `gn-contagem-teto.js`, só no Finalizar, RJ): recebido em 2+ das
  últimas 4 semanas, R$ 150+ por semana, contado 2+ vezes nos 21 dias antes e sem número agora. Zero digitado é
  contagem. Trava só com pedido do dono, depois de uma semana avisando.
- Testes: `e2e_contagem_hora_caros.js` e `tests/sql/contagem_hora_teste.sql`.

## Contagem em lista (Lojas › Pedido, desde 25/12/2026)

Tela "📋 Contar em lista" (`public/gn-contagem-lista.js`), prévia aprovada pelo dono: um produto por linha, "Zero"
separado de vazio, quantos faltam por categoria, "Só o que falta", busca e 🧮. **É outra tela para os mesmos
números**: grava por `setPedidoVal`, não envia nada (Urgência e Finalizar continuam na aba Pedido) e a tela de sempre
segue inteira embaixo.
- Quem vê: todas as lojas a partir de 04/01/2027 (`REGRA.desde`), menos a Maglia (`REGRA.fora`); o mestre já vê. Problema
  numa loja: nome dela em `REGRA.fora`.
  Some com a semana finalizada; com a urgência de pé, mostra só os itens dela.
- "Zero" grava 0 contado + `_zero` na linha do `pedidoAll`; `_pedidoZeroDito` tira o item das cobranças "falta contar" e
  "ficou sem contagem". O zero da tela de sempre continua cobrado, porque lá apagar o campo também vira 0.
- Número com dois separadores ("1.234,5") não é gravado: a linha pede para conferir.
Teste: `e2e_contagem_lista.js` (compara o que vai pro Compras nas duas telas).

## Abrir sem internet: Home e Lojas (desde 29/12/2026)

"Vamos seguir a etapa do app sem Internet." Sem rede, a Home e o Lojas abrem de uma cópia guardada no
aparelho. **Com internet nada muda**: página e scripts continuam vindo sempre do servidor, e é por isso
que versão nova chega sozinha. Não trocar isso por "cópia primeiro" para abrir mais rápido.

- **`scripts/gn-versao.js`** (prebuild) gera também `/gn-offline.json`: por app, a impressão da versão e o
  sha-256 da página e de cada script. `OFFLINE.ligado = false` ali apaga as cópias e desliga em todos os aparelhos.
- **`public/sw.js`** guarda e abre. Só troca a cópia quando TODOS os arquivos conferem com a lista: no meio de
  uma publicação fica a anterior. A página da cópia sai com `window.GN_SEM_REDE` e pede os scripts com
  `?gnoff=app|versão`, então nunca mistura versões. Abre a cópia quando a rede falha, o servidor dá 5xx ou
  não responde em 8 s. Cópia não conferida há mais de 3 dias não abre. As outras páginas nem passam pelo sw.js (`offRotas`).
- **`public/gn-sem-rede.js`** pede a cópia 12 s depois de abrir com internet e mostra a faixa "Sem internet".
  Quando a rede volta, a página recarrega do servidor pelo `gnVersaoNova.voltouRede()`: 15 s sem ninguém mexer,
  nunca com campo digitado, gravação ou fila pendente; antes disso, a faixa "A internet voltou".
- Não mudar `caches.delete` para apagar chave `gn-off|…` na Home (login do gerente limpa os caches antigos).
- **O que não muda sem internet:** entrar com senha precisa de rede (a sessão guardada vale as mesmas 12 h);
  a trava da contagem de barris continua fechada se a semana ainda não foi confirmada neste aparelho; as travas
  que dependem do banco (nota, entrega) só aparecem quando a rede volta.
- **Pôr mais um app:** nome em `OFF_APPS` (sw.js) e `OFFLINE.apps` (gn-versao.js) e o `gn-sem-rede.js` na página,
  mas só depois de provar que ele não perde o digitado nem grava vazio ao abrir sem dados. Check-list e Pedidos
  ainda baixam biblioteca de fora e não abririam.

Teste: `tests/e2e/e2e_abrir_sem_internet.js`.

## Lojas: digitado sem internet volta depois de fechar o app (desde 29/12/2026)

Pedido do dono: "a segurança de dados, para que não se perca com a falta de internet". Reproduzido: contar sem internet,
fechar o Lojas e abrir de novo com internet apagava o digitado, porque o reenvio só existia com o app aberto.
`public/gn-lojas-pendente.js` (`gnPend`) guarda por loja, em `gn_lj_pend_<LOJA>`, só a **diferença** que a nuvem não confirmou
(`pedidoAll`, `contAll`, `vendasAll`, `estIniAll`, `minAll`, entradas, empréstimos, avarias, devoluções e removidos).
- Na 1ª leitura da nuvem em cada abertura, a nuvem entra inteira e a diferença por cima (`antes`/`depois` no `sbPull`).
- `sbPush` não envia antes dessa 1ª leitura: a cópia do aparelho pode ser de dias atrás e cobria número novo.
- Mesmo campo mudado em dois aparelhos: fica o da nuvem e a loja vê os dois números (`#gnPendChoque`).
- Estoque soma a diferença; se a nuvem já está igual ao daqui, não soma de novo (resposta do envio perdida).
- Vale 8 dias. Campo novo que o `sbPush` passar a enviar precisa entrar nas listas do topo do arquivo.
- Não cobre a linha da OUTRA loja num empréstimo feito sem internet (`sbPushLoja`): segue como era.
Teste: `e2e_lojas_digitado_sem_internet.js`.

## Contagem: número impossível e fila que não se repete (desde 29/12/2026)

Bangu, 28/12: um envio com número grande demais foi recusado 420 vezes em 34 minutos, calado. Em `gn-lojas.html`:
- `_pedNumImpossivel` (100 mil num campo ou 1 milhão no total) avisa ao digitar e não deixa a prévia abrir nem enviar.
- `_pedGravarLinhas`: recusa pelo **valor** (código 22/23 do Postgres) divide a lista até achar a linha ruim; o resto é gravado e a
  loja é avisada uma vez. Só falta de internet fica na fila.
- Lote da fila = `{ em, itens }`: é gravado com o **dia do envio**, não o do reenvio, e o item que foi mandado de novo no mesmo dia
  sai dela (`_pedSyncFilaSuperar`), senão o número velho cobria o novo.
Teste: `e2e_lojas_fila_contagem.js`.

## Entrega: peso × valor, nota repetida e Entrega × Nota (desde 24/12/2026)

Pedido do dono: "Número, eles precisam ser cada vez mais precisos". Nas semanas de 30/11 a 14/12,
quase metade da falta do estoque do Rio era peso ou quantidade digitados errado na Entrega. A regra mora só em `gn-entrega-peso.js` (`gnEntregaPeso`), usada nos dois lados:
- **Lojas › Entrega, só aviso, nunca trava** (`_epPesoAviso`, depois da pergunta da chegada): OK confirma e
  grava `PESO X VALOR CONFERIDO POR…` / `NOTA REPETIDA CONFERIDA POR…` na observação; Cancelar volta.
  Peso × valor só nas 5 compradas em KG (207, 209, 392, 237, 202): preço por kg a mais de 15% da rede **e**
  do pedido (11 de 290 desde 01/11, todos com erro). Nota repetida: mesma loja, item e número em 14 dias e
  quantidade diferente da do pedido; nas carnes também se foi noutro dia (menos restante de parcial); nos
  outros itens só com a mesma quantidade, porque há loja que repete número inventado. Uma nota com dois
  pedidos, cada um com o seu peso, é normal. No "Chegou tudo certo" o suspeito fica pra confirmar sozinho.
  Sem o arquivo, a Entrega confirma como antes. Maglia fora.
  **Nota repetida pergunta "é a mesma carne?"** (27/12/2026, `_epRepetidaPerguntar`): com OK/Cancelar a Caxias somou
  180 kg em dobro. **Mesma** fecha o pedido com 0 (`MESMA MERCADORIA: já entrou em…`, que não é "NÃO CHEGOU" e não
  conta contra o fornecedor); **chegaram mais** segue e grava `NOTA REPETIDA CONFERIDA POR…`; **outra nota** corrige o
  número. Nada vem marcado; barril não tem a opção de fechar com 0 (as validades já foram gravadas).
  **Unidades no lugar de caixas** (25/12/2026, `unidadePorCaixa`): conferido 3×+ o pedido e múltiplo exato de
  `gn_catalogo.und_por_caixa` (4+). Stella: pedido 1 CX, conferido 24. Desde 01/09, 2 casos, os dois erro.
- **Painel › Estoque › 🧾 Entrega × Nota**, só leitura e sem tabela nova: soma por número de nota o que foi
  confirmado e o que está nas Entradas (diferença acima de 5% e 2 kg). Número trocado ou duas notas numa
  entrega só fecham **pelo peso** com a nota que sobrou, a até 5 dias (`comparar`): sem isso, Caxias 09/12 e
  Norte 10/12 davam erro falso. Peso estranho aparece mesmo antes de a nota ser lançada.
Testes: `e2e_entrega_peso_aviso.js`, `e2e_entrega_nota_painel.js`.

## 🥬 Conferir o hortifruti (Lojas › Hortifruti, desde 29/12/2026)

Pedido do dono: a loja pede o hortifruti ela mesma e não tinha onde conferir. O pedido só aparecia no dia do envio e, depois, só na
Entrega e se o Compras confirmasse (8 de 17 pedidos de nov/dez nunca foram). `public/gn-horti-conferir.js`, nos dois apps. **Só registra e
avisa, não trava.** Maglia fora.
- Lojas: o pedido (de `DESDE`, 28/12, em diante; 12 dias) fica à mão até conferir: Certo, Diferente (quanto + motivo; "estragado" = quanto deu
  para usar) ou Não veio. Aviso no Início e na Entrega a partir do dia seguinte. Rascunho, fila e último pedido lido ficam no aparelho.
- Grava só por `gn_horti_conferir` (tabela `gn_horti_conferencia`, uma linha por pedido × loja): envio velho não cobre o novo. Não é
  recebimento: estoque, nota e preço continuam vindo da **Entrega**, que abre com a quantidade conferida quando o pedido é confirmado.
- Pedidos: painel "O que veio" na aba Hortifruti, sino (`horti_conf`) e, em todas as abas (compras, mestre, administrador), faixa do pedido que
  passou do dia sem confirmar ou da loja que mandou **depois** de confirmado (Nova Iguaçu, 14/12: 11 itens nunca viraram entrega).
Testes: `e2e_horti_conferir.js` e `tests/sql/horti_conferencia_teste.sql`.

## Preço da nota na Entrega (desde 29/12/2026)

Pedido do dono (tilápia pedida a R$ 38,90, nota a R$ 37,90). `public/gn-entrega-preco.js`: em cada item, quantidade, **preço da nota** e total ligados.
Mudou quantidade ou preço, o total acompanha; digitou o total, o preço se ajusta e a quantidade não apaga o total.
- Nada novo no banco: pedido em `gn_provisoes.valor_previsto`, o que chegou em `gn_recebimentos.valor_recebido`. **O Catálogo nunca muda sozinho.**
- Só avisa; preço e quantidade absurdos continuam travando no Confirmar. Como o total agora acompanha o peso, quem denuncia peso errado é a
  nota: item que passa de 15% do valor da nota inteira pergunta (`passaDaNota`, em `_epPesoAviso`) e sai do "Chegou tudo certo".
- Painel › Estoque › 💵 Preço da nota: último preço de cada loja (só de quem digitou diferente do pedido) × Catálogo de **hoje**; acertou o Catálogo,
  o item sai. Embaixo, quantos itens cada loja confirma com preço diferente. Maglia fora. Sem o arquivo, a tela é a de antes.
Teste: `e2e_entrega_preco_nota.js`.

## Nome do item na nota à mão e número de pedido do Vitor (Lojas, desde 29/12/2026)

- **Nome parecido** (`public/gn-lojas-nome-item.js`): na nota lançada à mão, "KIWI" ou "BATATA INGLESA" mostra o nome do cadastro
  ("KIWI KG", "BATATA INGLESA SACO 25 KG") em botões. Só sugere; no toque, item comprado em KG já fica em KG (`EM_KG`: os que a lista fixa
  ainda diz SC ou CX). Nome da nota sem palavra em comum com o cadastro = `APELIDOS`.
- **Nome do produto na nota** (campo opcional, 31/12/2026): nome de fornecedor ali é recusado com aviso e não vira vínculo (`ehFornecedor`). "VITOR" tinha
  virado couve e trocava qualquer item por ela, em todas as lojas.
- **Vitor**: o papel da entrega é o pedido (0025849); a nota fiscal é outra, da VERDE MESA PRIME, com 4 números (1423). Digitado o do
  pedido, a loja lança a nota certa e trava do mesmo jeito (Boulevard, 29/12: 0002834 era a 1423; números trocados na Entrega, backup 146).
  `pareceDePedido` (`gn-nota-foto.js`, 5 a 8 algarismos, só Rio, Maglia fora) **só avisa**. A série da nota chegando a 10000 = rever a regra.
Teste: `e2e_nome_item_e_pedido_vitor.js`.

## Foto da nota e número já usado (Lojas › Entrega, desde 28/12/2026)

Pedido do dono depois das divergências de carne (Nova Iguaçu 23/12: a nota tinha 110 kg e a Entrega 100, com o número de uma
nota de novembro). Tudo em `public/gn-nota-foto.js`, dentro da tela "Nota fiscal da entrega"; sem o arquivo, a Entrega é a de sempre.
- **Número já usado: só aviso.** Mesmo número em outro dia (2 a 120 dias antes; número de até 4 dígitos, só no mesmo fornecedor).
  O segundo toque em Salvar segue, e a observação ganha `NÚMERO DE NOTA JÁ USADO EM…, CONFERIDO`. Em 2+ dias é quase sempre inventado
  ("1234"): a frase ensina a marcar nota manual. De 23/11 a 28/12, 66 de 1.158 notas repetiram.
- **Foto obrigatória desde 02/01/2027** (`REGRA.desde`), uma por nota, de **todos os itens** (`REGRA.tudoDesde`; o dono antecipou de 11/01 para
  testar com as lojas e ir corrigindo; era só carne). Para dar um passo atrás: pôr as duas datas para frente. Trocou o número = foto nova.
- **O número entra sozinho** (`public/gn-nota-codigo.js`): lê o código de barras da foto original, antes de encolher. A chave tem 44 algarismos e um
  dígito que confere os outros; a que não fecha nunca vira número. Traz número, CNPJ e mês, **não** traz valor nem dia. Não leu = "Foto do código" (a foto
  da folha fica) ou digitar. Duas notas = duas fotos, cada uma guardada com o número dela.
  Digitado ≠ foto, nota de 2+ meses atrás e CNPJ que sempre veio de outro fornecedor (`gn_nota_cnpj_fornecedores`, aprende com as fotos) **só avisam**.
  Leitor: `public/zxing-3.1.10` (zxing-wasm, MIT), baixado só quando a tela da nota abre; versão nova = pasta nova (o aparelho guarda por um ano).
  A chave fica em `gn_notas_fotos.chave`. Testes: `e2e_nota_codigo.js` e `tests/sql/nota_codigo_teste.sql`.
- **Nunca prende**: "Não consigo tirar a foto" pede o motivo (`SEM FOTO DA NOTA: …`); sem internet a entrega confirma e a foto espera no
  IndexedDB `gn_nota_foto` (nunca no localStorage: encheria o espaço das filas). Precisa do crachá para subir.
- **Foto fechada** (CNPJ e preço): armazenamento `gn-notas`, tabela `gn_notas_fotos`. Só abre com o crachá de mestre, supervisor,
  administrador ou compras (e a loja, só as dela) no cabeçalho `x-gn-cracha`, e **sempre com `?v=` sorteado**: a rede guarda cópia por endereço sem olhar o crachá.
- Painel › Estoque › 🧾 Entrega × Nota mostra a foto no que não bate, as notas com número diferente da foto e quem confirmou sem foto. O app não lê o peso da foto.
Testes: `e2e_nota_foto.js` e `tests/sql/nota_foto_teste.sql`.

## Lançar a nota direto da lista (Lojas › Notas, desde 02/01/2027)

Pedido do dono. `public/gn-nota-lancar.js`: **Lançar** em cada nota que falta enche o formulário de sempre com número, fornecedor e itens confirmados na
Entrega. **Só preenche e pergunta**: quem grava é o `salvarNota`, com as mesmas travas. Maglia fora.
- Data e vencimento ficam em branco de propósito (data errada põe a nota na semana errada). Soma dos itens × valor da nota aparece e pergunta no Salvar.
- KG, CX e UND seguem a compra (`gn_catalogo`); saco, fardo e pote, a unidade que a loja já usa. Campo com duas notas avisa para tirar os itens da outra.
- `render` é embrulhado: a tela se redesenha e o digitado volta; trocou de loja ou o número apareceu nas Entradas, encerra.
- XML de outra nota pergunta (`xmlConfere`): pelo número e pela chave lida na foto. Vale também no botão de sempre.
- Foto: gerente, sub e estoquista veem **só a da própria loja** (`gn_notas_fotos_loja`, `gn_nota_foto_ve_loja`, pelo crachá). Não pede senha sozinho.
- Painel › Entrega × Nota: "📊 Como as lojas estão fotografando" (número lido, digitado, sem foto).
Testes: `e2e_nota_lancar.js` e `tests/sql/nota_foto_loja_teste.sql`.

## 🛒 Comprei por fora (Lojas › Entrega, desde 28/12/2026)

Pedido do dono (Nova América comprou Coca no atacado e só dava para lançar em Notas: o estoque mostrou sobra). `public/gn-compra-fora.js`:
lança uma vez e vale para o estoque e para a nota. Maglia fora.
- Grava `rpc gn_compra_fora_lancar`: assina **gerente ou sub da loja** (ou mestre, supervisor, administrador, compras) com nome e senha. Cria pedido
  `regiao = 'POR_FORA'` com `semana_inicio` nulo (por isso não entra no Prov.ant nem no pedido da semana), provisão já recebida e recebimento:
  estoque, mínimo, teto da contagem, carnes e preços já leem dali. O id nasce no aparelho: repetir não dobra.
- Notas: `_compraForaNotas` (`gn-lojas.html`) põe a entrada com `porFora` = id, sem vencimento. `gn_estoque_entradas_lojas` ignora `porFora`
  (o recebimento já contou). Compra sem nota entra como S/N, para não gerar cobrança da semana.
- Chegou no dia da contagem: pergunta se já tinham contado; se não, vale a véspera.
- Foto da nota obrigatória, com "Não consigo tirar a foto" + motivo; sem nota, motivo escrito. Preço fora de 1/3 a 3× do normal não passa.
- Painel › Atenção (🛒, 7 dias): lista com foto, motivo e quanto custou a mais. Remover é só mestre (backup e auditoria); a nota se apaga em Notas.
Testes: `e2e_compra_por_fora.js` e `tests/sql/compra_por_fora_teste.sql`.

## Entrega sem confirmar — trava em todos os apps (desde 14/12/2026)

A trava de Entrega (item AGUARDANDO passou da **sexta da semana seguinte** à data prevista,
desde 16/11; `_entregaPrazoVencido` em `gn-lojas.html`) era só dentro do Lojas. A Itaquera
quase não abre o Lojas e saiu da trava em 30/11 marcando 105 itens "não chegou" em 16 minutos.
Agora `gn-entrega-acesso.js` (carregado junto do `gn-nf-acesso.js`, menos no Lojas) fecha os
**outros** apps pra gerente e sub com a **mesma regra**, a partir de `COMECA` (14/12). Resolve
confirmando no Lojas › Entrega. Falha aberto; Maglia e loja inativa fora; registra no ranking
de bloqueios (`entrega_acesso`, tipo `entrega`). O card de entregas da Home avisa a data.

- **Prazo em dia de loja fechada passa pro próximo dia aberto** (25/12/2026): a sexta de 25/12 e a de 01/01 são dia sem
  ninguém na loja; o prazo vai pra 26/12 e 02/01 (`prazoSexta(p, loja)` e `_entregaPrazoSexta`, mudar nos dois juntos; a
  Home usa o primeiro). Só essas semanas mudam. Teste: `e2e_entrega_prazo_dia_fechado.js`.
- **"Não chegou" fora do normal** (só aviso): `rpc gn_entrega_nao_chegou(p_dias)` dá, por loja,
  itens respondidos × "não chegou" (qtd 0 e obs `NÃO CHEGOU…`), valor e quem marcou. Painel ›
  Atenção (❌) acusa 10+ itens e 25%+ em 14 dias, comparando com o resto da rede (que fica entre
  0% e 8%). Em 10/12: só Itaquera, 107 de 107 (R$ 20 mil).
- **Devolução usada como "não chegou"** (desde 19/12/2026, só aviso): Lojas › Entrega › ↩️ Devoluções
  marca a provisão `DEVOLVIDO` — não entra no estoque, sai da cobrança de nota e do aviso acima. Das 220
  devoluções até 19/12, ~5 eram de verdade (chegou e voltou); o resto era "não veio", "não estava na nota",
  até "item foi recebido" (atalho, porque o ❌ Não chegou só aparece na segunda seguinte). `rpc
  gn_entrega_devolvidas(p_dias)`: por loja, devolvidos, valor e `suspeitas` (observação de falta/nota/
  recebido, lida de `gn_lojas.all_data.devolucoesAll` pelo `provisao_id`). Painel › Atenção (↩️,
  `_devolAlertas`): 1+ suspeita = aviso forte; sem suspeita, só com 3+ devoluções (`DEVOL_MIN`) em 14
  dias, informativo. Em 19/12: São Gonçalo 14/14, Bangu 6/9, Nova América 6/8 suspeitas; Norte 4 de
  verdade. Teste: `e2e_painel_devolucao.js`. Vídeo pras lojas: devolução só o que chegou e voltou.
  **Só item recebido pode voltar** (desde 19/12/2026, pedido do dono): o ↩️ lista fornecedor e item de
  `provisoesHistorico` (RECEBIDO_OK/DIVERGENCIA, janela da aba; mestre/compras ampliam), quantidade até o
  recebido menos o que já voltou (`_devRecebidos`). Não marca mais a provisão `DEVOLVIDO` (o recebimento e
  a cobrança de nota ficam); a devolução grava `catalogo_id`, `und`, `valor` proporcional e `recebida: true`,
  e o 🧮 Estoque (`gn-estoque.js`, `e.dev`) desconta da entrada. Devolução antiga (sem `recebida`) segue
  como era: não desconta e, cancelada, devolve a provisão pra AGUARDANDO. Por isso o `rpc
  gn_entrega_devolvidas` só vê as antigas — o mau uso deixou de ser possível. Compra por fora (só nas
  Entradas, sem Entrega) não tem devolução pelo app. Teste: `e2e_lojas_devolucao_recebido.js`.
  **❌ "Não chegou" subiu depois da regra** (desde 19/12/2026, só aviso, pedido do dono): o "não veio" que
  saía como devolução agora sai como Não chegou, então a conta é a **falta** (não chegou + devolução antiga)
  de cada loja contra ela mesma — `rpc gn_entrega_falta_regra(p_corte 19/12, p_antes 28)`: 28 dias antes ×
  desde o corte, e quantas devoluções já seguem a regra nova. Painel › Atenção (`_devQuedaAlertas`, conta
  pura `_devqAvaliar`): só a partir de 7 dias do corte (**26/12**); 5+ itens, base 20+, taxa ≥ 2× e ≥ +8
  pontos (`DEVQ_*`; com corte falso em 05/12, +5 pontos acusava 3 lojas só pela variação de dezembro, +8
  só a Boulevard 2% → 11%). Não repete loja que já tem o ❌ de 25%. Teste: `e2e_painel_devolucao_queda.js`.
- **Ajuda pra confirmar, a trava não muda** (desde 19/12/2026, pedido do dono: "criar uma ajuda pras lojas
  sem deixar de bloquear"). (1) Home, card 🚚 (`_entregaContagem` pura + `_entregaContagemHtml`): contagem
  regressiva até a trava — seg–qua "⏳ N itens travam o app no sábado", quinta "⚠️ AMANHÃ é o último dia",
  sexta "⏰ HOJE… à meia-noite" (as duas urgentes), depois "🔒 já passaram do prazo". Usa o `prazoSexta` do
  `gn-entrega-acesso.js` (mesma regra da trava). (2) Lojas › Entrega, "✅ Chegou tudo certo — N itens da entrega
  de DD/MM" (`confirmarFornecedorTudo`, por fornecedor × data prevista, 2+ itens): nota pedida uma vez
  (`_epLotePendente`), uma pergunta de "chegou antes da contagem" pro lote, um "tem certeza", e cada item vai pela
  mesma fila do Confirmar (`_epEnfileirar`) com a qtd/valor dos campos. Fica de fora (um a um): barril, parcial
  marcada, qtd zerada, carne ou preço fora do normal. Em 19/12 cobria 197 de 240 itens pendentes (43 toques).
  Teste: `e2e_entrega_ajuda.js`.

## 📅 Comparativo 2027 e vendas de 2026 (desde 12/12/2026)

Painel › Vendas › **📅 Comparativo 2027** (`_buildComparativo27Panel`, conta pura `_c27Calcular` em
`gn-home.html`): cada mês e cada data especial de 2027 contra o mesmo de 2026, com a **projeção =
2026 × (1 + % da loja)** — o % é do mestre, por loja (`gn_comparativo_pct`, rpc
`gn_comparativo_pct_salvar`, auditoria `COMPARATIVO_PCT`; sem linha = 0%). Rede = consolidado (sem
Maglia, sem inativa — Campo Grande inativa desde 10/12 fica fora dos dois anos). Mês/data com loja
sem número de 2026 sai com ⚠N. 2027 só é comparado com mês fechado. Próxima data em destaque.

- **De onde vem 2026**: o Check-list (`rpc gn_venda_mensal`, `gn_venda_dias`, `gn_venda_inicio` = 1º
  dia de cada loja; a venda dia a dia só começa em jul/ago de 2026). Antes desse 1º dia, a loja lança
  em `gn_venda_historico (loja=chkKey, tipo 'mes'|'data', ref 2026-MM|2026-MM-DD, valor, fechada)`
  pelo `rpc gn_venda_hist_salvar` (auditoria `VENDA_HISTORICO_2026`). Lançado pela loja **vale mais**
  que o Check-list parcial do mês. "Não abriu" = `fechada` (0, conta como respondido).
- **Datas** (`gnVendaHist.datasAno`, `gn-venda-hist.js`): feriados nacionais + Páscoa e as que dependem
  dela (calculadas — Meeus) + Mães/Pais (2º domingo) + Namorados, Véspera, Natal, Réveillon + locais
  (`gnFeriadosLocais`). 2027 casa com 2026 pela `chave` (nome). As listas fixas dos apps tinham
  Carnaval e Sexta Santa de 2027 errados (02/03 e 16/04 → 09/02 e 26/03): corrigidas em 12/12.
- **Trava** (`gn-venda-hist.js`, carregado junto do `gn-entrega-acesso.js` nos 13 apps): exigido =
  todo mês de 2026 que começa antes do 1º dia da loja + toda data antes dele. Até **20/12** só faixa
  embaixo ("Lançar agora"); a partir de **21/12** fecha os apps pra gerente e sub com o formulário na
  própria tela (sem porta: resolve ali). Respeita a porta das outras travas (vira faixa). Mestre,
  supervisão, outros cargos, Maglia, GERAL e inativa fora; falha aberto; ranking `venda_hist`.
  Mestre lança/corrige pela loja no Painel (✏️). Teste: `e2e_venda_hist.js`.
- **Lembrete na Home** (desde 12/12/2026, `_dataEspCompHtml` no card "📅 Datas Especiais Próximas"):
  a 15 dias ou menos (`DATA_ESP_COMP_DIAS`) da data, a linha dela mostra a venda da mesma data no
  ano anterior (casada pela `chave`; lançado pela loja vale mais que o Check-list) e a 🎯 meta =
  × (1 + % do mestre daquele ano). Sem número do ano anterior, sem nada; sem % definido, só a venda.
  Só com loja aberta (não GERAL, não Maglia). **No dia seguinte** à data, o card mostra o resultado
  (`_dataEspResultadoHtml`): quanto fez (Check-list do dia), % sobre o ano anterior e ✅ meta batida /
  ❌ quanto faltou. Venda do dia ainda não lançada: nada (tenta de novo em 10 min). Teste:
  `e2e_data_esp_lembrete.js`.
- **Relatório** (desde 12/12/2026, 📲 WhatsApp / 📄 PDF / 📄📲 PDF no Whats no topo da aba): sai com o
  recorte da tela (Rede ou a loja do seletor) — `_c27Visao` (mesma conta do painel),
  `_c27RelatorioTexto`, `gerarPDFC27`. Próxima data, mês a mês, datas especiais e, na Rede, cartões
  por loja (% e quanto falta lançar). ⚠ marca 2026 incompleto; o total de 2027 avisa "% inflado"
  quando um mês fechado compara com 2026 que falta loja.

## 📅 Ano × ano passado na Home da loja (desde 18/12/2026)

Quadradinho "Ano × ano passado" em "📈 Como a loja está", logo depois do Google (pedido do dono:
"ao lado do card das avaliações"). Contas puras em `public/gn-ano-ano.js` (`gnAnoAno.calcular`);
busca e lugar em `_renderAnualHome` (`gn-home.html`). Mesma plateia do Google (gerente/sub na
loja, mestre olhando uma loja); Maglia e GERAL fora; loja inativa fora. Só lê, guarda 10 min.

- Mesmos números do Comparativo 2027: venda = salão + delivery do Check-list; antes do 1º dia
  da loja vale o que ela lançou em `gn_venda_historico` (vence o Check-list parcial do mês).
- **Mês em andamento**: 1..D (D = último dia com venda lançada) contra os **mesmos dias da
  semana** do ano anterior (364 dias antes). Domingo vende ~4× uma terça; dia 1–17 × dia 1–17
  oscilava dezenas de % só pelo domingo a mais. Data de dia fixo dentro de um período e fora do
  outro (Natal) vira aviso. Ano anterior só com o total do mês → estimado pelo peso do dia da
  semana da loja nas últimas 12 semanas (sem datas especiais), e o card diz "estimado".
- Mês fechado compara o mês inteiro. Datas que mudam de mês entre os anos (Páscoa, Corpus
  Christi) aparecem na linha do mês.
- Datas especiais do mês e do próximo: `gnVendaHist.datasAno` (não mexer nela por causa deste
  card: ela define o que a trava de 2026 exige), com quanto vendeu no ano anterior e "N× um dia
  médio do mês". Notas só de exibição (Carnaval = feriadão; 12/10 = Dia das Crianças) em `NOTA`.
- Sem ano anterior no sistema (dez/2026: não existe 2025) mostra "jan/27" e a próxima data.
- Teste: `e2e_ano_ano_home.js`.

## Vídeo de passo a passo — sempre com narração (decisão do dono, 12/12/2026)

Todo vídeo de passo a passo que vai pros grupos sai **narrado** em português, além das legendas.
Como foi feito o primeiro (vendas de 2026): Playwright grava o app (celular 400×800, `recordVideo`,
rotas `**/rest/v1/**` com dados de exemplo e as outras travas desligadas), uma legenda fixa no topo por
passo; a voz sai do `edge-tts` (`pt-BR-FranciscaNeural`; precisa do CA do proxy
`/root/.ccr/ca-bundle.crt` no `ssl`/`certifi`, senão dá erro de certificado). Cada passo espera a fala
inteira (+0,45 s) e grava o instante em que começou; o ffmpeg põe cada fala no seu instante
(`adelay` + `amix` + `alimiter`) e corta o carregamento do começo. Valores digitados são sempre de
exemplo e não vão pro banco.

## 🎬 Vídeo do fechamento da semana (desde 29/12/2026)

Toda semana, narrado, com os números do Painel: `tools/video-semanal/` (passo a passo no `LEIAME.md`). Usa as funções das próprias abas, só lê, e não
publica nada no app. Número real nunca entra no repositório. Mudou o nome de uma função do Painel que o `dados.js` usa = mudar lá também.

## Painel de Gestão — Visão geral × Aba a aba (12/12/2026)

O Painel (Todas as lojas) abre na **📊 Visão geral** (`public/gn-painel-geral.js`). Desde
17/12/2026 (pedido do dono: "está com muitas informações") **cada assunto aparece uma vez**:
"Precisa de você hoje" primeiro (só o que é de hoje — alerta, trava, venda faltando, manutenção
parada, checklist —, no máximo 3, o resto abre no lugar), depois 4 números (venda, meta, 10% não
cobrado com a loja que mais perdeu, carnes com quem ficou fora do ranking), lojas × meta e a
venda dia a dia recolhida numa linha. Não volte a pôr um assunto como número E como aviso. É **só leitura** e usa as mesmas funções das abas
(`_sem10MacroDados`, `_carnesRanking`); a única busca própria é a semana passada das carnes
(`_carnesBuscarSemana(0)`, 1× por dia), porque a aba Carnes só carrega quando é aberta. **🗂 Aba a aba** é o Painel de sempre, o mesmo HTML —
a visão geral só esconde ele com `.vg-geral` no `.dash-wrap`. A escolha fica no aparelho
(`localStorage gn_painel_modo`). Se a visão geral estourar, vira aviso e o Painel aparece aba
a aba. Venda da rede e % da meta usam `_lojasFatConsolidado()` (sem Maglia); a Maglia aparece
só na lista de lojas. As suítes começam em "aba a aba" (ver `tests/_env.js`); a da visão
geral é `e2e_painel_visao_geral.js`.

## Painel — cancelamento alto em "Precisa de você hoje" (desde 23/12/2026)

`public/gn-painel-cancel.js`. Avisa quando uma loja tem **um cancelamento acima de R$ 1.000** (hoje ou
nos 7 dias antes) ou quando **a semana dá o dobro da média**: soma dos 7 dias até ontem contra a soma
dos 28 dias anteriores ÷ 4 (loja com caixa em menos de 21 desses 28 dias não é comparada). Uma linha
só, com a foto do cupom, qualquer que seja o número de lojas; o toque abre a lista. "Já conferi" é por
aparelho (`localStorage gn_painel_canc_visto`), sem gravar no banco. Consulta própria (35 dias, no
máximo 1 a cada 10 min), porque `_dashCancelPer` segue o período navegado. Maglia fora
(`gnCancelamentoLiberado`). Falha de leitura aparece escrita, não vira "nada pedindo você". Teste:
`e2e_painel_cancel_alto.js`.

## Painel — recado sem confirmar há mais de 2 dias (desde 23/12/2026)

`public/gn-painel-recados.js`. Recado = alerta urgente (`gn_alertas_urgentes`) não encerrado, mandado
há mais de 48h (até 60 dias) e sem a leitura de alguém da **gerência** destinatária. Caixa e estoquista
não contam: não passam pela Home, onde se confirma, e deixariam as 10 lojas na linha para sempre. A
linha entra **no lugar** de "N alertas urgentes em aberto" e diz o nome de quem falta; o toque abre a
lista. Consulta própria (o `_dashAlertasUrgentes` só traz os 50 últimos). Teste:
`e2e_painel_recado_atrasado.js`.

## Painel de Gestão — menu de baixo (Painel A, layout 2027, desde 18/12/2026)

O dono escolheu o "Painel A · menu embaixo" entre 3 prévias, com as cores de hoje e botões
"com cara de botão" (redondos, em relevo, afundam ao tocar). Regra dele: **só layout** —
relatórios por WhatsApp, PDF e o resto continuam iguais. Código em `public/gn-painel-menu.js`.
- No celular (<768 px), com o Painel aberto (Todas as lojas), um menu fixo no pé: 🏠 Hoje
  (topo, Foco nas lojas, "Precisa de você hoje", linhas do acompanhamento), 📊 Rede (período,
  4 números, dia a dia), 🏪 Lojas (lojas × meta + "Vendas por loja em Cards / Tabela /
  Gráfico", que abre Vendas › Faturamento na vista escolhida), 🗂 Abas (o aba a aba de
  sempre) e ▦ Apps (grade e suporte). É **só CSS** em cima do mesmo HTML
  (`#home-screen[data-pa]`): nada some, nada é copiado. As partes da visão geral têm classe
  própria (`.vg-p-hoje`, `.vg-p-rede`, `.vg-p-lojas` em `gn-painel-geral.js`).
- Escolha no aparelho: `localStorage gn_painel_aba`. Abas = `gn_painel_modo` 'abas'; as outras
  = 'geral'. O modo manda: quem chega no aba a aba por um aviso (`_vgIr`) vê "Abas" acesa.
- Sem menu: computador (barra lateral), loja específica, e `gn_painel_aba = 'todas'` — que é
  o padrão das suítes (`tests/_env.js`), pra medirem a tela inteira sem o menu na frente.
- Teste: `e2e_painel_menu.js` (inclui: botões de relatório iguais com e sem o menu).

## Home da loja — menu de baixo (Home B, layout 2027)

Mesma escolha do dono do Painel A, pra Home da loja: "Home B · menu embaixo", cores de hoje
(a cor de cada loja no topo), botões redondos em relevo, **só layout**. Código em
`public/gn-home-menu.js`.
- No celular (<768 px), na Home de uma loja (gerente, sub-gerente, ou mestre/supervisão olhando
  uma loja), um menu fixo no pé: ☀️ Hoje (tudo o que não é das outras partes: Precisa de você,
  Foco, recados, Em dia — card novo cai aqui por padrão), 📈 Números (`#home-sec-resultado`,
  `#home-sec-fech` e os cards de `HOME_TILE_IDS` que não viraram quadradinho), 👥 Equipe
  (`#home-sec-equipe`) e ▦ Apps (grade e suporte). Só CSS em `#home-screen[data-hb]`.
- O botão Hoje mostra `#home-sec-acao.dataset.n`; o topo troca a fachada por um círculo "N/M
  pra hoje" (`window._praHojeResumo`, gravado em `_renderPraHojeHome`).
- Travas em tela cheia ficam no `<body>`, fora do filtro. Sem menu: computador, Todas as
  lojas (lá é o menu do Painel), outros cargos e `gn_home_aba = 'todas'` (padrão das suítes).
- Teste: `e2e_home_menu.js`.

**O número abre por cima** (desde 22/12/2026, pedido do dono): tocar num quadradinho de "📈 Como a
loja está" abre a folha `#home-num` (celular e computador) em vez de abrir depois de todos. É a mesma
`.home-tiles-gaveta` com os cards vivos, dentro da seção; `_homeNumFolha` refaz só o título (não perde
rolagem nem foco). ✕, toque fora, Esc e o voltar do celular fecham por `_registrarTelaSobreposta(el,
fechar)`. ‹ › passam ao número vizinho sem fechar (`_homeTileMover`: só os que a senha vê, sem o
Google, que segue direto pro Maps). Teste: `e2e_home_numero_folha.js`.

**Toda a informação abre por cima** (26/12/2026, pedido do dono: "igual em números (…) em todos do app"): `public/gn-home-folha.js`,
só no celular. Linhas de "Precisa de você hoje", "Em dia", Resultado do mês, Escala de hoje, Ocorrências da semana passada e Datas
especiais abrem na folha `#home-folha`, igual à `#home-num`. O card é o vivo, mora na folha enquanto ela está aberta:
`_homeOrganizar` pergunta (`gnHomeFolha.tem`/`lugar`) antes de mexer nele. A trava da ciência do mês leva o card emprestado: a
folha devolve antes. Ficam no lugar os de preencher (Fechamento da semana, Advertência/Suspensão/Demissão) e o computador.
Card de grupo novo: entrada em `GRUPO`. `gn_home_folha = 'antigo'` desliga (padrão das suítes). Teste: `e2e_home_folha.js`.

**O RH também** (26/12/2026, mesmo pedido): `public/gn-rh-folha.js`, só no celular. Loja em Operações, setor em RH / BH, despesas da
loja, pessoa e Arquivo no Dossiê, boletos vencidos e Guia abrem na folha `#rh-folha`. O cartão tem `data-rf` (tipo) e `data-k` (chave), a
parte que abre tem `.rf-det`; o estado é o de sempre (`S.*`) e a folha pega o cartão depois de cada `render*`. Lista nova: esses atributos
+ entrada em `TIPOS` + o nome da função do toque. Conferência, foto e período do relatório fecham com o voltar do celular, que antes saía do RH
(`camadaAbrir`/`camadaFechar`): janela nova por cima passa por lá. `gn_rh_folha = 'antigo'` desliga. Teste: `e2e_rh_folha.js`.

**RH no celular: menu de 5 e uma linha por pessoa** (01/01/2027, prévia aprovada, "Montar as quatro em ordem"): `public/gn-rh-celular.js`, abaixo de 768 px.
Operações, Financeiro, Despesas, Equipe e Mais no lugar da fila de 14; as abas de cada parte ficam no alto. Equipe abre o RH / BH em três vistas
(Banco, Escala, Setores) sem buscar de novo. **Só desenho**: lê o que cada `render*` escreveu e arruma; conta, permissão e relatório são os de sempre.
- Quem vê cada aba é o botão dela na `.nav-bottom` antiga, que fica no HTML, escondida: **aba nova = botão lá e entrada em `PARTES`**. Os selos também vêm de lá.
- As listas leem as tabelas pelo título da coluna (`Total`, `Seg` a `Dom`) e pelos quadros do Dossiê: mudou uma coluna? Mude lá também.
- Carrega **antes** do `gn-rh-folha.js`, para o ‹ › seguir a ordem da lista. `gn_rh_menu = 'antigo'` (padrão das suítes) desliga; em "Mais" há o botão. Teste: `e2e_rh_celular.js`.

**A folha agora é uma peça comum** (26/12/2026): `public/gn-folha.js` (`gnFolha.ligar`, instruções no topo do arquivo). App novo com
"abre por cima" usa ela + um arquivo curto com o que abre; não copiar a do RH. **Manutenção** (`gn-manutencao-folha.js`): loja em Chamados
(com mais de uma loja na lista), Resolvidos e Guia; a foto e o "Mais" fecham com o voltar. O status escolhido e não salvo sobrevive à
recarga de 2 em 2 minutos. `gn_mn_folha = 'antigo'` desliga. Teste: `e2e_manutencao_folha.js`.
**Pedidos** (`gn-pedidos-folha.js`): loja ou fornecedor em Provisões, loja na Entrega e nos Barris, e o Guia; os grupos das abas de pedido ficam no
lugar (lá se digita quantidade). `gn_pd_folha = 'antigo'` desliga. Teste: `e2e_pedidos_folha.js`. Na Entrega, item se procura por `_provPorId`:
`S.provisoes` só existe depois de abrir as Provisões.
**Check-list** (`gn-checklist-folha.js`): dias do mês do Caixa, ficha, parte do Guia e o lançamento em Utensílios › Esperando (o incompleto fica aberto na
lista: é de preencher). Janelas que já abriam por cima fecham com o voltar (`gnFolha.janela`; as que o app cria e tira do `<body>`, `gnFolha.avulsa`).
**Tela de trava nunca entra aí**: o voltar não pode fechar trava. `gn_ck_folha = 'antigo'` desliga. Teste: `e2e_checklist_folha.js`.
**Gorjetas e Mestra** (`gn-gorjeta-folha.js`): pessoa, semana do Saldo Pool e Guia; na Mestra, pessoa, loja da Frequência e mês dos Alertas. O que já vem
aberto fica no lugar. A guarda "não redesenhar com alguém digitando" (`gnAdiarSeDigitando`) vale também para o campo que está na folha (em `gn-folha.js`).
`gn_gj_folha = 'antigo'` desliga. Teste: `e2e_gorjeta_folha.js`.
**Lojas** (`gn-lojas-folha.js`): fornecedor da Entrega (a confirmar e já recebido), nota e Guia. As janelas do app, a contagem em lista e o "Mais"
fecham com o voltar, pelo caminho do Cancelar de cada uma; trava, carne obrigatória e login nunca. Janela nova no `<body>`: pôr o id na lista.
`gn_lj_folha = 'antigo'` desliga. **Digitado na Entrega não volta ao previsto** (`_epDigitado`/`_epDevolverDigitado`, vale no computador também):
confirmar um item, ou a lista recarregar, apagava em silêncio a quantidade já digitada nos outros. Teste: `e2e_lojas_folha.js`.
**Caixa** (`gn-caixa-folha.js`): os três resumos do Fechar (Entradas, Saídas, Resumo do Dia) e o Guia; o resto é de preencher e fica no lugar. As
janelas fecham com o voltar (do conferir volta para o lançar). `gn_cx_folha = 'antigo'` desliga. Teste: `e2e_caixa_folha.js`.

## Check-list — menu de baixo (layout 2027, escolhido em 19/12/2026)

Entre 3 prévias (menu embaixo, passo a passo, grade de botões) o dono escolheu o **menu
embaixo**, igual à Home e ao Painel. `public/gn-checklist-menu.js`: no celular (< 768 px) a tira
de 19 abas some e entra um menu fixo com **Hoje** (aba Dados), **Rotina** (Abertura/Check-list/
Fechamento com uma chave de três no topo e o feito/total), **Operação** e **Equipe** (grades de
botões que abrem as abas de sempre). Não apaga nem copia nada: todo toque passa pelo
`switchTab()` de sempre (o módulo o embrulha só pra redesenhar o menu), então **travas,
"folga primeiro", permissões por aba e a regra da Maglia continuam iguais** — a grade só mostra a
aba cujo botão da tira está visível. Equipe › Equipe e Equipe › Loja abrem a aba Dados com o grupo
aberto, e só ele na tela.

**Uma parte de cada vez** (23/12/2026, pedido do dono: "quando eu clicar em equipe aparecer só a
equipe"). 11 abas (Escala, Férias, Banda, Histórico, Gestão, Simular, Guia, Vendidos, Caixa, Fichas,
Banco) moram FORA do `.page-content`; a grade só escondia as de dentro, e a última aberta ficava
inteira embaixo dela. Agora a grade esconde toda `.tab-content`, Equipe e Loja escondem o resto da
aba Dados (`body.clm-so-equipe` / `clm-so-loja`), e `#clm-voltar` volta pra grade. É só CSS no
`<body>`: a classe `active`, os campos e a gravação não mudam. `switchTab('dados')` que não veio do
menu (trava, "Resolver", "Marcar a folga") abre a aba inteira. Antes de esconder, o campo em foco leva
`blur()` — no iPhone o toque no botão não tira o foco, e o que grava no `change`/`blur` ficaria pra
depois. Teste: `tests/e2e/e2e_checklist_uma_parte.js` (tela e gravação de cada parte, com e sem rede).
Números do menu: Rotina = itens que faltam da primeira fase incompleta (mesma conta do
`updateSummary`), Operação = manutenção não resolvida de `state.manutencao`. Computador e
`gn_cl_menu = 'todas'` (padrão das suítes, `tests/_env.js`) ficam com a tira de antes. Teste:
`tests/e2e/e2e_checklist_menu.js`.

**Hoje só com o que é do dia** (26/12/2026, pedido do dono; prévia aprovada): saem Equipe e Loja (moram em 👥 Equipe, que ganha o número de cadastros incompletos +
documentos vencidos ou perto de vencer, com o motivo na grade) e o Progresso vira a linha `#clm-prog`. A hora de começo e conclusão de cada fase (`_selo`) foi
para a chave da Rotina. É CSS (`body.clm-hoje`): nada saiu do HTML. `switchTab('dados')` de fora do menu (trava, "Resolver", "Marcar a folga") e a rolagem até um
cartão de Equipe ou Loja abrem a aba **inteira** (`inteira`) — não tirar, senão a trava leva a um bloco escondido. Teste: `e2e_checklist_uma_parte.js`.

## Check-list › Equipe no celular: ficha por pessoa (desde 31/12/2026)

Pedido do dono (os horários passavam da borda), prévia aprovada. `public/gn-chk-equipe.js`: uma linha por pessoa (hoje e a semana), busca, e a ficha por
cima (`gn-folha.js`, `#ce-folha`) em Semana, Cadastro e Papéis. **Só desenho**: o cartão é o do `renderComissoesFuncs`; os dias viram linhas por CSS
(`.cf-sem`, `.cf-ps-d`, `.cf-hd-d`) e cada pedaço ganha `data-p`. Campo novo no cartão cai em Cadastro sozinho.
- Trava ou "Resolver" que põe `comissoesExpanded[i]` abre no lugar, com tudo à vista. A semana continua a da data do Hoje. Trocar a situação não redesenha.
- Computador e `gn_ck_equipe = 'antigo'` (padrão das suítes) ficam como antes. Teste: `e2e_chk_equipe_ficha.js`.

## Check-list › Escala e Banco no celular (desde 31/12/2026)

Mesmo pedido e mesma prévia da Equipe. **Só desenham**; computador e `gn_ck_escala` / `gn_ck_banco = 'antigo'` (padrão das suítes) ficam como antes.
- **Escala** (`public/gn-chk-escala.js`): dia por função com quantas pessoas em cada dia, semana com os 7 dias na largura da tela, mês uma pessoa por vez.
  ‹ › olha outra semana **sem** trocar a data do Check-list e sem gravar; semana que ainda não existe aparece como previsão. Sem horário do dia, mostra
  o do contrato e diz que é o do contrato. O Relatório continua sendo o da semana aberta.
- **Banco** (`public/gn-chk-banco.js`): quantos passam de 8 h, lista do maior saldo para o menor, pessoa mês a mês na folha `#bk-folha`, com o Lançar horas
  de sempre. A tabela fica no HTML: "Carregando" e "Falha ao carregar" são escritos nela, e só com tabela de verdade (`body.bk-tem`) a lista aparece.
Testes: `e2e_chk_escala_celular.js` e `e2e_chk_banco_celular.js`.

## Check-list › Rotina no celular: uma linha por item (desde 01/01/2027)

Pedido do dono, prévia aprovada ("Montar as quatro em ordem"). `public/gn-chk-rotina.js`: em Abertura, Check-list e Fechamento, a linha inteira marca,
um setor aberto por vez, com barra; Foto, Problema e Não conforme nos três pontos. Em dezembro de 2026, 160 de 22.268 itens tinham problema ou não conforme.
- **Só desenho**: as linhas são as do `renderSetorItems`, com os mesmos ids. O arquivo embrulha `renderSetorItems`, `renderCheckGroup`, `updateBadge`,
  `toggleSetor`, `toggleCheck` e `_valRedesenhar`: a função de sempre roda primeiro. Mudou o nome de uma delas? Mude lá também.
- O que já foi registrado (problema, foto, não conforme) nunca fica escondido. Setor completo não fecha sozinho: oferece o próximo.
- Validade: a mesma trava; o painel abre pelo botão da linha e sozinho quando falta algo. Desmarcar item com problema ou foto pergunta antes.
- Só celular com o menu de baixo. `gn_ck_rotina = 'antigo'` (padrão das suítes) fica como antes; o botão no fim da lista troca. Teste: `e2e_chk_rotina.js`.

## Check-list › Equipe, Escala e Banco no computador (desde 31/12/2026)

Prévia aprovada pelo dono, dentro da central 2027 do Check-list (`gn-checklist-central.js`, `body.cpc-on`). `public/gn-chk-pc.js` guarda só o que as três
dividem (quando vale, linha da semana, cabeçalho dos dias); cada tela continua no arquivo dela. Lista à esquerda, ficha ou dia **preso à direita**.
- `gnFolha.ligar({ lado, pode })`: com `lado()` a folha fica presa (`var(--lado)`), sem fundo nem histórico, e tocar noutro cartão troca. É a mesma ficha e
  a mesma gravação do celular. `pode()` falso = não troca (Banco com horas digitadas e não salvas).
- A linha da pessoa aberta é um retrato: o que muda na ficha chama `refazerRetrato`. Equipe vem por função, alfabética em cada uma.
- A Escala não grava; clicar na pessoa abre a ficha em Equipe. O Lançar horas é o `#bh-modal` de sempre, encostado embaixo à direita.
- "Antigo" na coluna, tela abaixo de 1100 px ou `gn_ck_* = 'antigo'` = como antes. Teste: `e2e_chk_pc.js`.
- **Horário sempre inteiro** ("08:00", "00:00") em Equipe e Escala, no celular e no computador. Encurtar deixava a meia-noite como "0" (dono, 31/12/2026:
  "números do horário cortado"). `_calcHorasSemanais` conta quem sai depois da meia-noite; antes o dia sumia do total da semana.

## Banco de horas: cada lançamento vai sozinho (desde 31/12/2026)

Pedido do dono. O app regravava o mês inteiro com a cópia da tela (dois aparelhos no mesmo mês apagavam o lançamento um do outro) e, sem internet, dizia
"Salvo localmente" guardando só na memória. Agora `public/gn-banco-fila.js` (`gnBhFila`), no celular e no computador:
- Grava por `rpc gn_banco_lancar(p_loja, p_mes, p_reg, p_idade_ms)`, que troca só a linha da pessoa. **Nunca voltar ao upsert do mês inteiro.** Quem lança
  usa `_salvarBancoHorasFunc`, que devolve `ok`, `antigo`, `fila`, `recusado` ou `falhou` (não é mais true/false: usar `_bhSalvou` e `_bhAvisoSalvar`).
- O lançamento fica em `gn_bh_pend_<loja>` até o banco responder; `sobrepor` o mantém na tela e na trava. Vai a idade, não a hora do celular: o guardado não
  cobre um mais novo de outro aparelho (campo `em` do registro). Recusado pelo valor sai da fila, com aviso.
- A linha CONFIG (ciclo e salários) segue por `_bhConfigGravar`.
Testes: `e2e_banco_fila.js` e `tests/sql/banco_horas_lancar_teste.sql`.

### Check-list no computador — central com avisos (31/12/2026)

`public/gn-checklist-central.js` (no `<head>`, depois do `gn-tema.js`): em telas de 1100 px ou mais, o mesmo layout do
Painel e da Home da loja. Coluna Home/Hoje/Rotina/Operação/Equipe/Buscar, abas da parte em botões no topo, "O que falta
hoje" preso à direita, e em Abertura/Check-list/Fechamento o **item da vez** (Feito, Problema, Não conforme, Pular)
com a lista inteira embaixo, uma linha por item. **É só layout**: o item da vez clica na caixinha e nos botões da própria linha,
então `toggleCheck`, trava da validade, hora de começo e gravação são os de sempre. Não criar caminho de marcação próprio.

Quem sabe a parte aberta, a permissão e a trava é o `gn-checklist-menu.js`: no computador ele fica ligado sem aparecer
(`noPc()`), e a central lê `window._chkMenu`. Aba nova entra em `ROTINA`/`OPER`/`GEST` lá e aparece nos dois. Único elemento que
muda de lugar: `#falta-hoje-card` (volta em `devolver()`: antigo, tela estreita, impressão). A tecla
Enter não marca nada (o Tiago mandou tirar, 31/12/2026): não religar. Escuro só enquanto o aparelho não tem `gn_tema`; como o escuro
virou padrão ali, `FUNDOS` e `TINTAS` trocam as cores fixas (pastel e letra escura) que não se liam, nas abas, na trava de pendências e no banco de horas.
Desliga: `gn_cl_pc = 'antigo'` (botão "Antigo"; padrão das suítes). Teste: `tests/e2e/e2e_checklist_central.js`.

## Caixa — menu de baixo (layout 2027, escolhido em 20/12/2026)

Entre 3 prévias (menu embaixo, passo a passo, painel do caixa) o dono escolheu o **menu
embaixo**, igual à Home, ao Painel e ao Check-list. `public/gn-caixa-menu.js`: no celular
(< 768 px), com um caixa aberto (`#app` visível), a tira de abas some e entra um menu fixo com
**Recebido**, **Saídas**, **Sem 10%**, **Fechar** (selo com o número do que falta) e **Mais**
(Suprimento, Histórico, Guia). Todo toque usa o `irPara()` de sempre (o módulo embrulha
`irPara`, `renderTudo` e `renderPreFechamento` só pra redesenhar). A aba Fechar abre com o cartão
"N coisas faltam para fechar" (com **Ir** em cada uma), LIDO do `#preFecharCheck` de sempre;
quem decide se fecha continua sendo o `fecharCaixa()` — travas, senhas, "dia sem…", reabrir com
gerente e relatórios iguais. Entradas, Saídas e Resumo do Dia ficam recolhidos (abrem com um
toque; com aviso ⚠️ do RH ficam abertos); bloco com campo pra digitar nunca recolhe. Pro selo
valer desde a abertura, o módulo chama `renderFechar()` uma vez por caixa com a aba escondida
(só desenho). Recebido ganha o total grande no topo. Com o menu ligado o cabeçalho quebra em duas linhas e
`html/body` não rolam pro lado: no Android a "tela" do menu fixo crescia com a página (o
cabeçalho passa de 390 px) e o Fechar ia pra fora (21/12/2026; teste em 320/360/412 com isMobile).
Computador, telas fora do caixa e
`gn_cx_menu = 'todas'` (padrão das suítes, `tests/_env.js`) ficam como antes. Teste:
`tests/e2e/e2e_caixa_menu.js`.

## Painel — seletor de lojas em cartões com número (layout 2027, escolhido em 20/12/2026)

Entre 3 prévias (cartões com número, lista com busca, botões grandes) o dono escolheu os
**cartões com número**. `public/gn-painel-seletor.js` embrulha `renderLojaPickerGrid` (e
`openLojaPicker`, só pra recolher de novo inativas e ferramentas): no celular (< 768 px), depois
da grade de sempre ser montada, desenha por cima, no mesmo `#picker-grid`, a folha "Escolher
loja" (✕ no topo, "Fechar" fixo embaixo — é o `.pick-cancel` de sempre): "Todas as lojas"
amarelo com o % da rede, um cartão por loja separado em Rio de Janeiro e São Paulo (ordem de
`GN_LOJAS`), inativas e ferramentas do mestre recolhidas. O número e a cor são os da parte
Lojas × meta (`_dashFat` ÷ `_dashMetaDe`, cor por `_dashRitmoDe`) — **só leitura do que o Painel
carregou**, nenhuma consulta nova; sem venda carregada ou para quem não passa em
`_podeVerPainelGestao`, o cartão mostra só o nome. Único aviso: "💵 caixa de ontem aberto", das
mesmas lojas do chip "💵 cx" (`_renderHealthChips` guarda `window._chipsSemCx = {dia, lojas}`; vale
só se `dia` for o `cxDia` de agora). Quem vê o quê não muda: rota do supervisor, Loja Teste só sem
rota, inativas da rota, ferramentas só mestre, mesmos `onclick`. Maglia "sem meta", fora do %
da rede. Computador e `gn_painel_sel = 'antigo'` (padrão das suítes, `tests/_env.js`) ficam com a
grade de sempre. Teste: `tests/e2e/e2e_painel_seletor.js`.

## Check-list › Utensílios em três partes (layout 2027, escolhido em 20/12/2026)

Entre 3 prévias (três partes no topo, painel de números, lista por peça) o dono escolheu as
**três partes no topo**. `public/gn-utens-partes.js` embrulha `renderUtensilios` (e
`_utensQuebrasCarregar`, pra redesenhar quando as quebras chegam): no celular (< 768 px), dentro
da aba Utensílios, os três botões viram três círculos (💥 Quebrou, 📦 Chegou, 📋 Contar; o do
formulário aberto fica marcado), o parágrafo de explicação sai e uma chave separa **Esperando**
(número grande de peças esperando reposição, um só aviso de "não descontada", uma linha curta por
lançamento que abre logo abaixo o MESMO cartão de sempre — `_utensItemHtml`; incompleto já vem
aberto; a ordem é completar, confirmar, resto), **Saldo** (do menor pro maior, busca, "corrigir" só
pra supervisão, `corrigirSaldoUtensilio`) e **Quebras** (`_utensQuebrasResumo`, 30 dias, barra por
peça). Formulários, gravação, trava do mínimo, Maglia sem "Chegou peça", badge, Manutenção e Painel
iguais. Computador e `gn_ut_partes = 'antigo'` (padrão das suítes, `tests/_env.js`) ficam como
antes. Teste: `tests/e2e/e2e_utens_partes.js`.

## Avaliações › Equipe primeiro (layout 2027, escolhido em 20/12/2026)

No celular (< 768 px) o app Avaliações abre na equipe, não na lista de avaliações
(public/gn-aval-equipe.js + `_avEquipeTela` no gn-avaliacoes.html). Topo: "X de N em dia",
barra até os 50% que liberam os apps e o prazo. Chave Falta avaliar / Em dia / Fichas. Cada
pessoa que falta tem **Avaliar** (formulário de sempre já com o nome) ou **Continuar** (quando
há rascunho dela).
- A conta é a MESMA da trava e do card da Home: `gnAvalAcesso.calcular` (equipe da Escala da
  semana corrente ou até 2 anteriores × avaliações finalizadas). Nada novo é gravado.
- Fica como antes: computador (≥ 768 px; de 1100 px em diante vale a central, ver "Avaliações no computador"), `gn_av_equipe = 'antigo'` (padrão das suítes em
  tests/_env.js), Maglia, GERAL, loja inativa, "Todas as lojas" do mestre, sem Escala ou erro
  de rede.
- **Uma pergunta por vez e ficha da pessoa** (26/12/2026, opção A da prévia): `gn-aval-tela.js`, ligado e desligado junto com a
  equipe primeiro. Tocar na resposta grava e passa para a próxima; o resumo deixa mudar uma só; "Fichas" fica no lugar de
  "Feitas" e "Relatórios". Só desenha: nota, gravação (`avMudar`) e textos são os de sempre, e a etapa continua em `secao`
  (`qDe`/`posDe`), para virar o celular sem perder o lugar. O voltar do celular anda uma tela. Faixa presa no pé sobe quando há
  botão embaixo. Teste: `e2e_aval_uma_pergunta.js`.
- Teste: tests/e2e/e2e_aval_equipe.js. Prévia: https://claude.ai/artifact/LejVwcvSqjau6qQP78PAYL

## Painel — "🗂 Abas" com índice de abas (layout 2027, escolhido em 20/12/2026)

Entre 3 prévias (índice de abas, grupos fixos, busca e atalhos) o dono escolheu o **índice de
abas**, com uma condição: os cards das lojas do Faturamento continuam com o "ver detalhado" de
antes (este módulo não mexe em conteúdo de aba nenhuma). `public/gn-painel-abas.js`: no celular
(< 768 px), com o menu de baixo do Painel em **🗂 Abas** (`#home-screen[data-pa="abas"]`), os 5
grupos e a fila de abas (`.dash-grupos`, `.dash-secoes`, `.dash-tabs-wrap`) saem da vista — ficam
no HTML — e entra uma barra presa abaixo do cabeçalho (`.pi-barra`, `--pi-top` = altura do
`.app-hdr`) com a aba atual e **Trocar ▾**, que abre a folha com todas as abas de `DASH_GRUPOS`
(Operação com as duas partes de sempre). Todo toque usa o `_setDashTab()` de sempre: carregamentos,
permissões, período e relatórios iguais. Embaixo da barra, as últimas abas usadas no aparelho
(`localStorage gn_painel_recentes`, até 4). As linhas do acompanhamento (`#painel-topo`, as mesmas
do 🏠 Hoje) viram uma linha "📋 Acompanhamento · N" que abre no lugar. Liga no fim de cada
`renderDashboard` embrulhando `_painelMenuAtualizar`. Computador, Hoje/Rede/Lojas, menu desligado
e `gn_painel_idx = 'antigo'` (padrão das suítes, `tests/_env.js`) ficam como antes. Aba nova em
`DASH_GRUPOS` entra na folha sozinha. Teste: `tests/e2e/e2e_painel_indice_abas.js`.

**O alto do "🗂 Abas" em duas linhas** (01/01/2027, prévia aprovada, "Montar as quatro em ordem"): `public/gn-painel-topo.js`. Loja, Trocar loja e chips
numa linha; Acompanhamento no botão 📋 N; recentes dentro do "Trocar"; WhatsApp, PDF e lojas do relatório num botão "📄 Relatório", que toca nos botões e
caixas de sempre (acha os botões pelo texto e as caixas pelo título "Relatório de (marque..."); explicação comprida em `--t4` vira "ⓘ Como ler estes números" e
em `--t3` mostra duas linhas. Aviso (⚠, 🔒, "Não deu", "Não carregou") nunca encolhe: **não escreva aviso em cinza sem um desses**. Só celular, só em Abas.
`gn_painel_alto = 'antigo'` (padrão das suítes) desliga. Teste: `e2e_painel_alto.js`, que passa por todas as abas em 320, 390 e 412 px.

## Painel — linha do Acompanhamento abre por cima (desde 25/12/2026)

Pedido do dono: os botões que abrem informação devem funcionar "igual fizemos no da home das lojas em números". `public/gn-painel-folha.js`:
no celular, em 🏠 Hoje e 🗂 Abas, tocar numa linha do `#painel-topo` abre a folha `#pt-folha`, com a cara e o comportamento do `#home-num`
(‹ › linha vizinha; ✕, toque fora, Esc e o voltar do celular por `_registrarTelaSobreposta`). O cartão é o vivo: mora na folha enquanto ela
está aberta (`.pt-lugar` guarda o lugar, `data-pt-card` diz de qual linha ele é) e `_painelTopoOrganizar`, embrulhada, o devolve e traz de
volta a cada redesenho, sem fechar nem perder a rolagem. Card novo no `#painel-topo` entra sozinho. Computador, menu desligado e
`gn_painel_folha = 'antigo'` (padrão das suítes) abrem no lugar. Teste: `e2e_painel_folha.js`.

A mesma folha serve as abas com uma linha por loja que abria no lugar (`LISTAS`: Bloqueios, Divergências, Nota, Ocorrências, Utensílios,
Sem 10%, Cancelamentos, Transferências, Avarias): os `_xxxToggle` são embrulhados, o estado é o mesmo do Painel (`_bloqAberta`, `_plAbertas`…)
e o detalhe é o vivo (`.pt-det` enquanto está na folha). "Abrir todas" segue no lugar, e tocar numa loja já aberta assim fecha no lugar.
Lista nova: a linha precisa de classe própria e `data-loja`, o detalhe de classe própria, e uma entrada em `LISTAS`. Teste: `e2e_painel_folha_lojas.js`.

## Manutenção › Menu de baixo de 5 (layout 2027, escolhido em 22/12/2026)
- `public/gn-manutencao-menu.js`, carregado no fim de `gn-manutencao.html`. Só celular (< 768 px) com `#app` à vista; `gn_mn_menu = 'antigo'` desliga (padrão das suítes).
- **Uma linha por chamado** (`public/gn-manutencao-lista.js`, 01/01/2027, prévia aprovada, "Montar as quatro em ordem"): loja, período e busca numa linha; urgente primeiro,
  depois o mais antigo; a ficha abre por cima (tipo `ch` na folha) com os três status, um toque grava pelo `salvarStatus` de sempre, que lê o `<select>` da ficha. Resolvido pede
  dois toques: ele **apaga a foto**, e por isso não há "desfazer". Embrulha `_pendGroupsHtml`, `renderFiltros`, `renderBotNav` e `verificarNovos`; carrega entre o menu e a folha.
  Precisa dos dois. `gn_mn_lista = 'antigo'` (padrão das suítes) desliga; em "Mais" há o botão. Teste: `e2e_manutencao_lista.js`.
- Esconde o `#botNav` (fila de 13 que corria para o lado) e põe `#mnm-menu` fixo: Chamados · Visitas · Gastos · Relatórios · Mais (Auditoria, Guia e, mestre, Registrar). Botões chamam `setFiltro()`.
- Chamados: número grande (pendentes da loja/período de `getItensFiltradosPorLojaEPeriodo`, com urgentes) e os tipos como filtros (só os que têm pendente). O celular abre em `S.filtro = 'Todos'`, que `renderLista` trata como "todos os tipos"; fora do menu (`gnManutMenuQuerTodos`) `renderBotNav` volta ao 1º tipo.
- Chamado não resolvido entra em qualquer período (`getItensChamados`, usado por `renderLista` e `renderBotNav`, celular e computador; pedido de 22/12/2026). Resolvidos, Relatórios e WhatsApp seguem `getItensFiltradosPorLojaEPeriodo`.
- Teste: `tests/e2e/e2e_manutencao_menu.js` (toque de verdade, 320/360 px, chamados inventados).

## Lojas › Menu de baixo de 5 (layout 2027, escolhido em 22/12/2026)
- `public/gn-lojas-menu.js`, carregado no `<head>` de `gn-lojas.html`. Só celular (< 768 px) com `usuarioAtual`; `gn_lj_menu = 'antigo'` desliga (padrão das suítes).
- Esconde o `#nav` (fila que corria para o lado) e põe `#ljm-menu` fixo: Início · Pedido · Entrega · Notas · Mais (folha). Botões chamam `goTab()` (travas iguais). Uma aba só aparece se o botão dela no `#nav` estiver visível (permissão, fluxo antigo, Fichas/Gestão); Avarias segue `abasPermitidas`. Pontinhos `dot-*` repetidos no botão ou no Mais.
- A limpeza de versão nova do Lojas não toca em `gn_lj_menu` (lista fechada, ver "Limpeza por versão do Lojas").
- Teste: `tests/e2e/e2e_lojas_menu.js` (toque de verdade, 320/360 px, estoquista igual à fila de sempre; esconde `#loginOverlay` porque a sessão do teste não é validada).

## Pedidos › Menu de baixo de 5 (layout 2027, escolhido em 25/12/2026)
- `public/gn-pedidos-menu.js`, no fim de `gn-pedidos.html`. Só celular (< 768 px) com alguém logado; `gn_pd_menu = 'antigo'` desliga (padrão das suítes).
- Some a fila de 20 (`.nav`, continua no HTML) e entra `#pdm-menu`: Pedido · Entrega · Provisões · Faltas · Mais. `#pdm-grupo`, no topo, troca entre Geral, Edu, Oseas, Matheus, Hortifruti e Urgente; "Pedido" volta para o último deles.
- Todo toque chama o `setTab()` de sempre (grava o que está no debounce e guarda o pedido avulso). A aba só aparece se o botão dela na `.nav` estiver visível; quem não tem as principais vê no lugar as que tem. Aba nova: botão na `.nav` **e** linha em `GRUPO`/`OUTRAS`.
- Teste: `tests/e2e/e2e_pedidos_menu.js`.

## Pedidos e Lojas › O alto do Pedido em linhas, no celular (lista de melhorias, 01/01/2027)

- `public/gn-topo-linhas.js`: no Pedidos embrulha `renderPedido`, no Lojas embrulha `render`. Só celular (< 768 px); `gn_topo_linhas = 'antigo'` desliga (padrão das suítes).
- Cada cartão do alto vira uma linha com o dado que interessa e abre no lugar. A **ordem não muda**: venda da semana anterior e feriados ficam no alto (decisão dele, 31/12/2026).
- Cartão novo no Pedidos continua aberto inteiro até entrar na lista `CARTOES`. Nunca pôr nela: trava, rodada aberta e "Semana passada ficou sem confirmar".
- Salvar, Confirmar e Provisões à vista; os outros botões em "⋯ Mais" (os mesmos botões). No Lojas, filtro ligado (Vazios/Preench) não se esconde; a faixa de Urgência e o Finalizar não mudam.
- **Hortifruti sem confirmar** (`#hc-faixas`, fora do `#content`, em todas as abas): uma linha só, `#tl-horti`, com os dias, em âmbar (recolhido ainda é aviso). Pedido dele com foto, 01/01/2027. Quais aparecem e o botão continuam no `gn-horti-conferir.js`; no computador é o `#pdc-horti`.
- Teste: `tests/e2e/e2e_topo_linhas.js` (contraprova com `ARQ_PEDIDOS`).

## Gorjetas › Menu de baixo (layout 2027, escolhido em 22/12/2026)
- `public/gn-gorjeta-menu.js`, carregado no fim de `gn-comissoes.html`. Só celular (< 768 px) com o app à vista; `gn_gj_menu = 'antigo'` desliga (padrão das suítes em `tests/_env.js`).
- **`#app` preso na parte visível** (`position:fixed`, 24/12/2026): com `height:100vh` o Android às vezes contava a faixa escondida e o menu ficava abaixo da borda. Menu ou app de tela cheia nunca com altura em `100vh`: `fixed` ou `100dvh`.
- Tira de 11 abas some; menu no pé (filho de `#app`, não fixo): Caixa (semana) · Equipe (funcs) · Pool · Relatório · Mais (folha com Resumo Mensal, WhatsApp, Saldo Pool, Dados, Log, Auditoria, Guia). Botões chamam `setTab()`; aba fora de `abasPermitidas` não aparece.
- Número grande no topo de Caixa/Equipe/Pool, lido de `getWD` + `calcSemana` (só leitura). Selo "!" no Caixa quando dia já passado da semana atual está sem bruto.
- **Troca de semana no Pool e no Saldo Pool** (23/12/2026, pedido do dono): barra `#gjm-semana` (‹ seletor ›) entre o cabeçalho e o `#content`, **fora** dele — sair do "Valor a distribuir" redesenha o Pool e um botão lá dentro sumiria no meio do toque. Chama o `setSemIdx()` de sempre (mesma pergunta e mesma faixa); o embrulho do `setSemIdx` grava antes o campo aberto (na semana em que foi digitado) e o do `render` devolve o que estava digitado na saída do Saldo Pool (antes a sincronização apagava; vale também no computador, e lá o botão de registrar não tira o foco do campo, senão o redesenho adiado trocava o botão no meio do clique e o clique se perdia). Aba nova: `SEMANA_EM`. Teste: `tests/e2e/e2e_gorjeta_semana_pool.js`.
- **Saldo Pool como "Conta da semana"** (23/12/2026, escolhida entre 3 prévias): `public/gn-gorjeta-saldo.js`, carregado antes do menu, troca só o desenho do `renderSaldo` no celular (`gn_gj_saldo = 'antigo'` desliga, padrão das suítes). Veio + entrou = tinha para ratear; menos equipe e saídas = sobrou, e para onde foi. Selo "atual" na semana vigente; futuras só se escolhidas ou com saída; as 8 últimas e "Ver semanas anteriores". **Nenhuma conta mora lá**: lê `calcSemana`, `_saldoPoolPorSemana` e `_saidaMaxima`; grava por `confirmarSaida`/`removeSaida` com os mesmos ids. Teste: `tests/e2e/e2e_gorjeta_saldo_conta.js`. Prévia: https://claude.ai/artifact/QSFDq69Xke89pVsrRXA4XC
- Embrulha `window.render`; telas, cálculos, travas e relatórios iguais. Faixas presas no pé (`#gn-vendahist-faixa`, `#gn-deploy-update-banner`) sobem para cima do menu.
- Teste: `tests/e2e/e2e_gorjeta_menu.js` (toque de verdade, 320/360 px; esconde `#gate-presenca` e as travas).

## Ajuda (desde 02/01/2027)

Pedido do dono: ícone próprio na Home, "igual a gente tem os ícones de loja, checklist", com os vídeos refeitos na versão nova e um tutorial por app.
Entre "por app" e "por momento do dia", escolheu **por app**. `public/gn-ajuda.html` (tela) + `public/gn-ajuda-conteudo.js` (apps e assuntos).
- **Guia completo** de cada app não é cópia: `scripts/gn-ajuda-guias.js` tira o `GUIA_SECOES` de cada app no prebuild (`public/ajuda/guia-<app>.js`, fora do git).
  Mudou o guia do app, mudou a Ajuda. Sem o arquivo gerado, a tela só não mostra essa parte.
- **Vídeo** em `public/ajuda/<id>.mp4` com a capa `<id>.jpg`. `preload="none"`: nada baixa antes do toque. Até 3 MB cada. Repositório público: só dados inventados.
- Mudou a tela de um app? Conferir os `passos` do assunto e o vídeo.
- Cada pessoa vê os apps que tem (`podeVer`, a mesma regra da grade da Home). Não lê nem grava no banco.
- O Guia da Home saiu da grade e continua em `gn-home.html?guia=1`, aberto por Ajuda › Painel › Modo iniciante.
Teste: `tests/e2e/e2e_ajuda.js`.

### O vídeo dentro da trava (desde 02/01/2027)
Pedido do dono: quem está travado "não sabe como resolver"; mostrar ali "o que ela precisa fazer para poder destravar".
- Cada tela de trava tem um botão (`window.gnTravaVideoHtml(tipo, estilo)`) que abre por cima dela a folha de `public/gn-trava-video.js`:
  vídeo, passos e os outros casos. Fechou, volta para a mesma trava. **Só mostra**: não lê, não grava e não libera nada.
- O mapa trava → assunto da Ajuda é `GN_TRAVAS_RESOLVER`, em `gn-travas-registro.js` (`v: 1` = o primeiro assunto tem vídeo). **Trava nova = uma linha
  ali** + o botão na tela dela; a suíte reprova a que faltar. Conteúdo e vídeo só baixam no toque; sem internet o botão avisa.
- Sem botão de propósito: venda de 2026 (a trava já é o formulário) e escala por folga, férias ou fora do horário (não há o que a pessoa resolver).
Teste: `tests/e2e/e2e_travas_video.js`.

## Gorjetas › Equipe: a conta do líquido (desde 02/01/2027)

Nova América anotou a **base de 90%** no livro e achou que a comissão tinha mudado com o layout: o app mostra o **líquido**. No alto da aba Equipe,
`_contaLiquido(calc)` (`gn-comissoes.html`, só mostra): base + saldo da semana anterior − o que fica para a próxima − ADM = líquido. Linha zerada
não aparece, e a última é a soma dos líquidos dos cartões. Muda junto com a presença (`updDia`). Teste: `e2e_gorjeta_conta_liquido.js`.

## Gorjetas: saldo guardado, vai para a equipe ou foi usado? (desde 02/01/2027)

Nova América segurou R$ 1.541,96 para uma restituição (Distribuir NÃO) sem lançar a saída; na semana seguinte, que nasce em SIM, o app somou
na comissão sozinho. `public/gn-gorjeta-pergunta.js`: a semana que recebe saldo pergunta (atual e última fechada; quem tem a aba Pool; só com
Distribuir SIM sem valor). **Não trava e não muda a `calcSemana`**: sem resposta, vai para a equipe e a faixa fica.
- "Foi usado" grava a saída na semana **anterior**, igual ao Saldo Pool; `cabe` impede que o mesmo dinheiro saia duas vezes.
- "Vai para a equipe" grava `saldoResp` na semana. Campo novo do bloco de distribuição precisa entrar em `_metaWD` **e** no retorno do `mergeWD`, senão some.
- "Continua guardado" só abre o Pool (São Gonçalo segura toda semana). Sobra de menos de R$ 50 não pergunta (Boulevard).
- Mudar SIM/NÃO vai para a auditoria (`ALTERAR_DISTRIBUIR`). Só pergunta depois de ler o banco. Maglia fora. `gn_gj_pergunta = 'antigo'` (padrão das suítes) desliga.
Teste: `e2e_gorjeta_pergunta_saldo.js`.

## Gorjetas Mestra › Menu de baixo (layout 2027, prévia aprovada em 26/12/2026)
- `public/gn-mestra-menu.js`. Só celular (< 768 px) com o app à vista; `gn_ms_menu = 'antigo'` desliga (padrão das suítes em `tests/_env.js`).
- Rede (consolidado) · Lojas (ranking) · Equipe (frequência) · Dinheiro (`financeiro` e `resumo`, com a chave CMV / Mês) · Mais (Alertas, WhatsApp, Auditoria). Aba nova em
  `TABS_MESTRA` precisa entrar em `MENU`, `MAIS` ou `PAI`, senão ninguém chega nela no celular.
- A fila de lojas saiu do topo: a loja abre pela lista e o ‹ (ou o voltar do celular) devolve ao mesmo ponto. Inativas, Maglia e a de teste, que só existiam na fila, ficam no
  fim de Lojas. No WhatsApp › Loja Detalhe a fila volta. A semana fica presa em cima; Auditoria de 20 em 20.
- Só desenho: embrulha `render`, `setTab`, `setLoja` e `setWhaTipo`; nenhuma conta mora lá. Teste: `e2e_mestra_menu.js`.

## RH da loja › Atenção primeiro (layout 2027, escolhido em 22/12/2026)

No celular (< 768 px) a folha do 👥 RH da loja abre em "N pessoas pedem atenção" + quantas sem
nada registrado pela gerência (`htmlAtencao` em public/gn-rh-loja.js), e numa chave Atenção /
Equipe / Números (`gnRhLoja.parte`, estado em `E.parte`). Cada pessoa que pede atenção tem o
motivo numa linha e **Registrar** à vista (`gnRhLoja.registrar`: sem crachá, pede a senha uma vez
pelo `liberarOcorrencias` de sempre; depois abre o `formNovo` dentro da ficha). Equipe = busca
(`gnRhLoja.buscar`, redesenha só a lista) + as fichas de sempre. Números = os 4 totais grandes.
- Regra de "pede atenção", fichas, formulário, funções do banco, relatórios e quem vê: iguais.
- Fica como antes: computador (≥ 768 px), visão da rede e `gn_rh_atencao = 'antigo'` (padrão das
  suítes em tests/_env.js).
- Teste: tests/e2e/e2e_rh_atencao.js (página em branco + módulo, toques reais, 320/360 px).
  Prévia: https://claude.ai/artifact/NF577ZpNaKYEytHhu2Z6qJ

## Meta no ritmo do período (desde 17/12/2026)

Período em andamento: o "esperado até aqui" é `_dashRitmoDe(k)` / `_dashRitmoRede()`
(`gn-home.html`) — a fatia que os MESMOS dias fechados deram no período anterior
(`_dashFatPrev` ÷ `_dashFatPrevCheio`). Segunda a quarta é ~20% da venda da semana, então
dias corridos ÷ dias do período deixava a rede vermelha até domingo. Período fechado = 1;
loja sem venda no anterior usa o ritmo da rede; sem comparação, dias corridos. Usam isso:
Visão geral ("Da meta" e Lojas × meta, cada loja contra o próprio ritmo), Atenção "🎯 em N%
da meta" (meta do PERÍODO, `_dashMetaDe`; avisa abaixo de 60% do esperado) e o "x/N no ritmo
da meta" do Aba a aba. Teste: `e2e_meta_ritmo.js`.

**🎯 Meta do mês na Home da loja** (24/12/2026, pedido do dono): em "Venda do mês" (`_metaMesLoja` /
`_metaMesHtml`), a mesma meta mensal da aba Metas (`gn_metas_lojas`) e o mesmo ritmo do Painel (a parte
que os mesmos dias venderam no mês passado; sem mês passado suficiente, dias corridos, dito na tela).
Conta até o último dia lançado; "por dia" não conta `gnLojaFechada`. Sem meta, sem quadro. Teste:
`e2e_home_meta_mes.js`.

## Topo da Home (Todas as lojas): "lojas ok" e "💵 cx" (desde 17/12/2026)

Pedido do dono ("Corrigir os chips"): os dois chips ficavam "⛔ 0/N" o dia todo, porque
cobravam o caixa de **hoje**, que só fecha à noite (mediana 19h, a maioria 20h–0h, alguns até
2h). Regra agora (`_chipsDatas` / `_chipsLojasOk` em `gn-home.html`, puras):
- **Caixa**: cobra o do **dia anterior**; o dia vira às 4h (`CHIPS_VIRADA_H`). Só de quem
  abriu naquele dia (tem checklist dele) — loja fechada no Natal não tem caixa pra fechar. Sem
  conseguir ler o checklist de ontem, cobra de todas. O chip "💵 N sem caixa de DD/MM" só
  aparece com caixa em aberto.
- **Checklist de hoje**: só a partir das 12h (`CHIPS_CHK_DESDE_H`; medido: 95% abrem até 12h).
- **Maglia fora** desses dois chips (`CHIPS_FORA`): não usa Caixa nem Check-list no app, e com
  ela o chip nunca ficava verde.
Teste: `e2e_chips_lojas_ok.js`.
- **Leitura que falhou não é "caixa aberto"** (31/12/2026): o topo diz "não conferido" e não cobra ninguém. O seletor de lojas confere o caixa ao abrir
  (`_chipsCxConferir`) e ignora lista com mais de 1 minuto (`_chipsSemCx.em`): com uma loja aberta ela ficava parada. Teste: `e2e_painel_seletor.js`.
- **Visão geral, "N lojas sem checklist hoje"**: também sem a Maglia (mesmo `CHIPS_FORA`, decisão
  do dono em 17/12/2026). O toque abre a lista própria (`_chipDetail.vgChk`); desde 25/12/2026 o KPI
  "CHK Hoje" do Aba a aba, a lista `dashChk` e a Atenção também (`_chkLojasHoje`: sem Maglia e sem loja fechada no dia).
  Teste: `e2e_painel_visao_geral.js`.

## Limpeza por versão do Lojas (desde 24/12/2026)

Todos os apps dividem o mesmo `localStorage`. A limpeza do `gn-lojas.html` (roda se `APP_VERSION`
mudou **e na primeira abertura do Lojas num aparelho**) apagava toda chave `gn_` fora de uma lista
de exceções: ia junto a fila do Caixa (`gn_cx_pend_*`), a do Pedidos (`gn_ped_pend_*`), a da Entrega,
rascunhos e o crachá. Agora só apaga a lista fechada `PODE_APAGAR` (marcas "já conferi" das travas,
que se refazem sozinhas). Chave nova nasce protegida; nunca pôr fila, rascunho, sessão ou escolha
na lista. Teste: `e2e_lojas_limpeza_versao.js`.
- "Apagar os dados salvos neste celular" (`resetarDadosLocais`) é outra coisa: é a pessoa que pede e
  apaga tudo, inclusive filas.

## Avaliações: dois aparelhos na mesma loja (desde 24/12/2026)

`gn_avaliacoes_colab` guarda a lista inteira da loja numa linha. O app mandava a lista toda por cima
sem olhar a nuvem: um aparelho apagava o do outro, abrir a tela já regravava, e o feito sem internet
sumia ao reabrir. Agora, em `gn-avaliacoes.html` (bloco NUVEM), sem mudança no banco:
- Mudança = anotação em `gn_aval_pend_<loja>` (só os campos mexidos; `avMudar`/`avExcluir`). Sai só
  quando a nuvem confirma. **Nunca gravar a lista direto**: toda mudança passa por essas duas.
- Envio (`avSincronizar`): lê, aplica só as anotações (`avAplicar`, pura) e grava com PATCH
  `updated_at=eq.<lido>`; 0 linhas = alguém gravou no meio, lê e refaz. Abrir a tela só lê.
- Mesma avaliação nos dois: campos e respostas diferentes se somam; no mesmo campo vale o último.
  Rascunho não desfaz finalização do outro; excluir não apaga rascunho que o outro finalizou.
- Falhou o envio: `#av-sem-rede` avisa; tenta a cada 10 s, ao voltar a rede e ao reabrir o app.
- Teste: `e2e_aval_dois_aparelhos.js`.

## Home: abrir mais leve (24/12/2026)

- `/gn-home.html` sai com `Cache-Control: no-cache` (regra própria no `vercel.json`, DEPOIS da regra geral
  de `.html`; a última ganha). O aparelho guarda a página e pergunta ao servidor se mudou: sem mudança,
  resposta 304 sem corpo, em vez de ~575 KB comprimidos a cada "← Home".
- Os outros apps continuam `no-store`. Antes de passar outro para `no-cache`, leve o bloco `gn_home_voltou`
  junto: no VOLTAR do celular e na aba reaberta o navegador usa a cópia SEM perguntar e o aparelho fica na
  versão velha (reproduzido no teste). No Lojas, ver antes o `pagehide` que envia a fila com o estado da memória.
- Não tire o bloco `gn_home_voltou` nem o mude de lugar enquanto a regra for `no-cache`.
- Teste: `tests/e2e/e2e_home_abrir_leve.js` (servidor http com ETag lendo o `vercel.json`; não use
  `context.route` nele, que desliga o cache do navegador).
- **Um download por leitura igual** (25/12/2026): a abertura baixava a linha da escala 6 vezes e a do Lojas 8. Cartão que
  só MOSTRA lê com `gnFetchJson(..., { gnJunto: true })` ou `gnFetchJunto(url, opts)` (`gn-lojas-config.js`): junta pedidos
  **idênticos** ainda no ar há menos de 5 s. Não é cache; quem lê para gravar (`rev`) continua com `fetch`, e trava/cobrança também
  (depois de lançar, não pode reusar a leitura de antes). Mesma URL, na
  mesma ordem de parâmetros, senão não junta. Teste: `e2e_verificacao_natal.js`.
- Fusão da escala com a semana anterior (`_escalaHomeMesclarFuncsFaltantes`, `_gnEscMesclarFuncsFaltantes` e a do Check-list):
  confere o nome antigo **dos dois lados**; só de um, quem voltou ao nome antigo aparecia duas vezes (Bangu, 25/12).

## Vínculo da nota: só mestre e compras mudam (desde 25/12/2026)

Pedido do dono. O vínculo (`nfMapeamentos`) vale pra rede toda. Em Lojas › Vínculos, gerente, sub, supervisão e
administrador só consultam; mudar ou apagar é de cargo **mestre ou compras** (`_podeMudarVinculo`).
- A loja continua criando o vínculo de item **novo** e corrigindo a **própria** nota. Se já existe vínculo pra outro
  item (`_vinculoTravado`), a correção vale só naquele lançamento (`itemDaLoja`; `_reaplicarVinculosEntradas` pula).
  Com senha de mestre/compras muda o vínculo; vínculo pra item fora do cadastro não trava.
- Caminho novo que mude vínculo passa por `_criarVinculoNF`. `salvarVinculos` grava só as linhas mexidas e marca o
  apagado em `nfMapeamentosRemovidos` (sem a marca, outro aparelho trazia de volta).
Teste: `e2e_lojas_vinculos_restrito.js`.

## Leitura do all_data: só o campo que a tela usa (desde 25/12/2026)

O Painel e o Pedidos baixavam os 16 MB de `gn_lojas` de todas as lojas pra usar um campo. Tela que só **mostra** pede
`select=${gnCampos('avariasAll', …)}` e passa a resposta por `gnComAllData` (`gn-lojas-config.js`), que devolve
`{ loja, all_data: {…} }` como antes. Consulta nova não pede `all_data` inteiro sem precisar.
- Painel: `lojasOfRows` / `_dashLojasAll` só têm os campos da lista do `dash:lojasOfRows`; usou outro, acrescente lá,
  senão ele chega vazio sem erro.
- Quem **grava** `all_data` precisa da linha inteira (`gnAllDataMudar`).
- `sbPushMasterConfig` do Lojas relê a linha e junta só o que mudou no aparelho (`gnMesclar3` contra `_mcBase`); antes um
  celular parado desfazia o vínculo corrigido pelo Compras.
Teste: `e2e_leituras_menores.js`.

## Releitura de linha grande: pergunta o `rev` antes de baixar (desde 26/12/2026)

`gnFetchJson(url, H, ctx, fallback, { gnRev: true })` (`gnLinhasLer`, `gn-lojas-config.js`): em `gn_lojas` e `gn_comissoes`, a 1ª leitura baixa e guarda
na memória da página; as seguintes perguntam só `loja,rev` e baixam a loja que mudou. **Não é cache por tempo**: o dado é o do banco agora; sem rede =
falha de sempre. No Check-list é `fetchComissoesAllData`. Só serve em tabela com `rev`. Medido (Bangu, sem compactar): Home 17,2 → 9,2 MB, Caixa 3,5 → 0,7.
- Home: a linha da loja vem por `_homeLinhaLoja`, só com `HOME_LOJA_CAMPOS`; usou outro campo, acrescente lá, senão chega vazio sem erro.
- Presença lê 3 semanas da Escala (`_presEscala`), não a linha inteira. RH: `_rhEscalaDaLoja`.
- Check-list › Loja › "Mais e menos vendidos" lê `gn_vendidos_diario` (`checklist_diario.vendas` não é preenchido desde 11/08).
- Mestra: o status cobra o caixa do último dia aberto (`_cxDiaM`, vira às 4h), como o topo da Home; conserto e louça separados.
Teste: `e2e_leituras_repetidas.js`.

## Documentos da loja (alvará, incêndio, dedetização…)

Preenchidos em Check-list › Equipe › Loja, gravados em `gn_lojas` na linha `DOCS_` + **chkKey** ("DOCS_Bangu", nunca o comKey "DOCS_BANGU": por isso
o cartão da Página Inicial ficou vazio em todas as lojas até 26/12/2026). Aviso de 10 dias antes; dias contados de data a data. `updated_at` dessa linha não
muda ao salvar: para saber se mexeram, use o `rev`. Teste: `e2e_home_documentos.js`.

## Pedidos: aviso de entregas atrasadas (desde 25/12/2026)

Pedido do dono: a **Maglia** (não confirma entrega pelo app) e **loja inativa** (Campo Grande) ficam fora do aviso
"N entregas atrasadas" (faixa das Provisões, número da aba e mensagem do WhatsApp): `_atrasadaCobravel`, `gn-pedidos.html`.
Só o aviso: a lista de Provisões continua com tudo e nada é apagado. O corte é pelo status, então loja reativada volta
sozinha, também se o status chegar depois da tela (`gn-lojas-status`). Teste: `e2e_pedidos_atrasadas_lojas.js`.

## Letras maiores no celular — todos os apps (desde 25/12/2026; Caixa, Pedidos, Gorjetas, RH e os outros em 26/12)

Prévia antes/depois aprovada pelo dono. `public/gn-letras.js`, último script do `<head>` de cada app (menos o
Comandas, escondido): abaixo de 768 px, letra de até 12,5 px sobe pela `TABELA` (9 → 11,5; 10 → 12; 11 → 12,5). Só CSS; computador, impressão e PDF não
mudam. **Continue escrevendo o tamanho de sempre** (`font-size:10px`): o arquivo troca sozinho, no elemento e no `<style>`.
- Tabela ou linha apertada, em que crescer cobriria ou cortaria outro texto: `class="let-fixa"` (dia a dia do
  Faturamento, ranking das carnes, pessoas do Banco, gerência no topo; Check-list: grade da Escala, lista do Banco; Lojas: ×40, categorias do Pedido). Nome cortado com "…" de 11 px ou mais já fica como está.
- `class="let-cab"` = cabeçalho do app: não cresce nem pelo `<style>` (nome da pessoa e botões já disputam a linha). App novo: pôr
  no cabeçalho. `class="let-quebra"` = nome que quebra em duas linhas no celular em vez de cortar com "…".
- Desligar num aparelho: `localStorage gn_letras = 'antigo'`.
Testes: `e2e_home_letras.js`, `e2e_letras_chk_lojas.js`, `e2e_letras_outros_apps.js`.

## Nota à mão em CAIXA, barril em litros e leituras inteiras (Lojas, desde 25/12/2026)

- **Nota à mão com unidade CX**: o campo é o **preço da caixa, como está na nota**; `salvarNota` divide pelas unidades e
  a linha mostra "Este item: R$ …". Antes pedia "por UN dentro da CX", a loja punha o da caixa e o total saía multiplicado
  (87 lançamentos, R$ 473 mil no lugar de R$ 22 mil; 12 cartelas de ovos = R$ 24 mil). Corrigidos no banco (backup 118,
  `NOTA_VALOR_CORRIGIDO`); 4 itens da Itaquera (NF 646363, 283853, 1164030, 121976) esperam a loja confirmar.
  Mesmo dia (backup 120): Bangu 20/07 tinha a quantidade somada ao preço (1 + 422,40 = 423,4), R$ 693 mil → R$ 18 mil na
  semana; cebola de Bangu e Coca da Boulevard (20/07) com preço de saco/caixa.
- **Barril** (`_nfFatorItem`): a nota da Ambev já vem em litros; preço abaixo de `NF_BARRIL_LITRO_MAX` não multiplica por 50.
  A do chopp de vinho vem em barris e multiplica. 71 notas corrigidas (500 L no lugar de 25.000; o dinheiro não muda).
- **Toucinho** (`FATOR_NUNCA`, 31/12/2026): é comprado e contado em quilo; um ×160 gravado numa loja se espalhou para todas (os fatores de todas as
  linhas se juntam) e 100 kg viravam 16.000. 11 notas corrigidas (`TOUCINHO_QTD_CORRIGIDA`; o dinheiro não mudou). Teste: `e2e_nf_chopp_acento.js`.
- Leituras de contagem e de recebidos passam por `_sbRequestTudo` (páginas de 1.000, ordem com desempate por `id`).
- 185 recebimentos dobrados de jul/ago removidos (backup 119, `RECEBIMENTO_DOBRADO_REMOVIDO`): inflavam o 💲 Preços.
Teste: `e2e_lojas_preco_da_caixa.js`.

## Pedidos: item repetido em outro fornecedor e loja inativa (desde 25/12/2026)

- Trocar o fornecedor do item no Catálogo depois de confirmar fazia o mesmo item sair de novo no fornecedor novo (15/12: 41
  itens em dobro no Rio, 34 confirmados dos dois). Ao confirmar, `_jaPedidoComOutroFornecedor` procura no mesmo pedido o
  item × loja já pedido em **outro** fornecedor: OK deixa de fora; dá para pedir de novo de propósito. Não chegou (0) e
  devolvido não contam. O fornecedor de cada item é relido do Catálogo antes (`_atualizarFornecedorDoCatalogo`).
  8 recebimentos que não estavam na nota da ARCO zerados (backup 122, `RECEBIMENTO_REPETIDO_ZERADO`).
- `S.lojas` = só quem opera (mais a inativa na semana em que pediu); **nome** de loja se procura em `_todasLojas()`.
- Leitura paginada sempre com `.order('id')`.
Teste: `e2e_pedido_repetido_outro_forn.js`.

## Gorjetas e Mestra: varredura (desde 25/12/2026)

- **Restaurar e limpar são só do mestre** (aba Dados). Restaurar recusa backup de outra loja, troca só as semanas do
  arquivo e nunca o repique. Limpar baixa a nuvem **antes** de trocar a cópia do aparelho. Nunca zerar `state.allData` e
  deixar o app sincronizar: a primeira edição gravava a semana sem equipe no banco.
- **Dinheiro**: `parseBRL("1.500")` = 1500. No Caixa, "1500.50" = 1500,50 e vírgula com 3 casas pergunta
  (`_centavosConferir`): Itaquera 11/10/2026 tem repique 3,16 que deve ser 3.155 (esperando a loja confirmar).
- Campo de valor tocado sem mudar não grava (`_mesmoValor`): marcava o dia como digitado e cobria o repique do Caixa.
- Falta corta por **semana** (1 = 50%, 2+ = zero), não por mês: o texto de alertas diz o efeito semana a semana.
- Totais por mês abrem no mês da semana aberta (`state.mesIdx = null`, `_mesSel`).
- Recarga automática lê só o `rev` e baixa a loja que mudou (`_revVisto`; na Mestra `_revM`). Eram ~11 MB a cada 30 s.
- Mestra: `LOJAS_LIST` sem Maglia e sem inativa; folga e banco de horas não contam como presença; manutenção usa
  `gnManutPendentes` (`gn-lojas-config.js`), a **mesma** da Home e do Painel, igual à do app Manutenção.
Teste: `e2e_gorjetas_varredura.js`.

## Página Inicial e Painel: varredura (desde 25/12/2026)

Pedido do dono: "Pode corrigir tudo do Painel".
- **Bolinhas dos apps** (`loadBadges`): com uma loja aberta, Manutenção e Pedidos contam só a loja (`soDela`); a cópia
  `gn_faltas_hoje` é o total da rede e só serve em "Todas as lojas". O número é o primeiro do texto do `setBadge`: escrever na
  frente só o que é pendência (Utensílios = peças zeradas).
- **🎯 Meta de hoje** (`_metaHojeLoja`, pura): meta do mês × peso do dia da semana ÷ soma dos pesos dos dias abertos do mês. Peso =
  mediana das vendas daquele dia da semana (este mês e o passado). Meta batida ou sem meta = o que o dia costuma vender;
  loja fechada = sem meta. Não sobe quando a loja atrasa: quem diz isso é o "por dia" da meta do mês.
- CMV teórico: dias esperados = até ontem, sem loja fechada (`diasEsp`). Comparativo: a próxima data pula a que tem tudo
  fechado e diz (`_c27Prox`). Dia a Dia sem "R$" na célula. Xadrez e "sem faturamento" não cobram a Maglia.
- Leituras: `_fetchComDia` pede só `brutos` da semana; o acompanhamento de uma loja lê só os vendidos dela.
Teste: `e2e_painel_varredura.js`.

## RH: varredura (desde 25/12/2026)

- **Boletos**: nota parcelada divide o valor pelas datas (`carregarVencimentos`); antes cada data levava a nota inteira (R$ 2,2 mi a
  mais). O app não registra pagamento, então nada é chamado de "a pagar": conta de hoje em diante, e o vencido fica recolhido.
- **Banco de horas**: `_rhBhContexto` mostra um período de 6 meses por vez, o atual por padrão, como no Check-list (decisão do dono de
  06/11: nenhum período soma mês de outro). O encerrado fica no botão ao lado, com aviso por 45 dias. `_rhBhPorFunc` junta a mesma pessoa
  escrita de dois jeitos ou renomeada. Esperando uma loja confirmar: as horas parecem digitadas em horas.minutos (6.48 =
  6h48) e RH, Check-list e Home leem como decimal; mudar nos três juntos.
- **Semana que não chegou não conta**: a Escala tem 2027 planejado. Dossiê e admissões param na semana vigente; `getWDComFallback` usa a
  mais nova até ela. Nunca pegar "a última chave" do `all_data`.
- Escala de várias lojas se lê por semana: `_rhEscalaSemanas([idx], campo)`, com o número **entre aspas** (sem elas o banco devolve vazio).
- **Admissão repetida** (28/12/2026): a loja completa o nome e é a mesma admissão — `_admRenomeada` atualiza a linha de `gn_admissoes` (nome antigo no
  cadastro + mesmo primeiro nome ou mesma data de início; linha descartada não conta). Teste: `e2e_rh_admissao_repetida.js`. Funcionário antigo excluído
  e recriado vira "admissão nova" (João Lucas, Boulevard): devolver a data de início certa ao cadastro **e** tirar as marcas `_removidoNome` das semanas futuras.
- `_rhLojasComMovimento`: inativa e Maglia só entram em lista de cobrança com movimento no período.
Teste: `e2e_rh_varredura.js`.

## Avaliações: varredura (desde 25/12/2026)

Pedido do dono: "Pode corrigir tudo do Avaliações". Em 25/12 havia 30 fechadas com pergunta sem resposta (ficaram como estão).
- **Só fecha completa** (`gnAvalOQueFalta`, `gn-avaliacoes-pesos.js`): nome, cargo, data que não seja futura e as 12 respostas. Finalizar
  leva ao passo que falta.
- **Fechada é registro**: não volta a rascunho, nome e data travados, corrigir não refaz a conta de faltas. **Avaliar de novo**
  cria outra e guarda a anterior (São Gonçalo trocava a data da antiga e perdia a nota).
- **Regra antiga × atual da nota não se misturam** (`gnAvalRegraAtual`, desde 10/10): ranking e por cargo só na atual, com a última
  de cada pessoa (`gnAvalUltimas`), sem Maglia e sem inativa; relatório da loja põe as antigas à parte; evolução não compara.
- Faixa sempre por `gnAvalFaixa`, nunca pela porcentagem (também no Dossiê do RH).
- "Todas as lojas" abre no ranking (`semLoja`); tocar abre a loja. Nomes = equipe da semana atual, a mesma da trava; semana
  futura da Escala não vale. Leituras da Escala só por `fetchEscala` (semanas e `funcs`), nunca a linha inteira.
- `gnAvalContarFaltas` segue `_nomesAnteriores`. O que já está carimbado não muda.
- Layout: número puro em `style` não vira px neste arquivo; escreva `"12px"`. Consertar as telas antigas só com prévia aprovada.
Teste: `e2e_aval_varredura.js`.

## Manutenção: varredura (desde 25/12/2026)

- A lista vem de `rpc gn_manut_chamados(p_loja, p_dias)`: último Check-list com itens de cada loja, desde quando cada item está
  aberto e o que foi resolvido em 120 dias (0,1 MB no lugar de 1,7 MB). Função fora do ar = lê o Check-list como antes.
  Abertura = `criado_em` do item; sem ele, a 1ª vez do texto depois da última vez que foi resolvido. A **quantidade** continua
  a mesma regra da Home (`_manutItensAtuais` / `gnManutPendentes`).
- Relatório, WhatsApp e PDF: **todos os abertos**, de qualquer data; o período vale para os resolvidos, pelo dia da resolução (`_res`).
- **WhatsApp** (28/12/2026): `gn-manutencao-wpp.js`. Mensagem de 13 mil letras chegava cortada. Manutenção e Utensílios são assuntos
  separados, loja por loja; o que passa de 3.500 letras (ou 7.500 no endereço) vira partes numeradas numa folha com um "Mandar" cada.
  Cabendo tudo (uma loja), vai direto. Peça igual da loja soma. Campo novo do chamado: pôr em `linhasConserto`/`linhasLouca` (e no
  PDF). Teste: `e2e_manut_wpp.js`.
- **PDF** (28/12/2026): `gn-manutencao-pdf.js`. Um arquivo: quantos por loja, Parte 1 Manutenção, Parte 2 Utensílios (página nova com
  todas as lojas). Uma tabela por loja, com o nome no `thead` (repete na página seguinte); linha não quebra. Ordem e soma da peça
  igual vêm de `gnManutWpp.regras`: mudar lá muda nos dois. Teste: `e2e_manut_pdf.js`.
- Conserto e louça sempre separados (`_separadoTxt`). Loja inativa fora do total; escolhendo a loja, aparece.
- `S.usuario.loja` é a chave do Check-list (`_comLojaChk`): o login traz "BANGU" e gerente via o app vazio. O banco grava visita
  de gerente como "BANGU": consulta de visita usa `_lojaIn`.
- Novidade (sirene) se mede pelo texto (`_chavesPend`): o `id` do item muda todo dia. Auditoria guarda a loja do chamado.
Teste: `e2e_manut_varredura.js`.

## Usuários: varredura (desde 25/12/2026)

- **`gn_usuarios_publico` é só leitura.** View nova sobre tabela fechada: tirar INSERT/UPDATE/DELETE de anon e authenticated.
- **Limite de senha errada**: 10 erros do mesmo nome em 15 min → `verificar_login` e `gn_sessao_abrir` recusam com o código
  `GN429` (também a senha certa); acerto ou senha nova do mestre zera. Senha do mestre nas autorizações: 20 erros na janela
  (contados na sequence `gn_autoriza_erros_seq`, porque a recusa desfaz a transação). O aviso mora só em `gn-lojas-config.js`.
- Trocar a senha ou bloquear derruba os crachás (trigger); o aparelho que trocou continua. Não encerra a tela já aberta (12 h).
- Nome + senha repetidos: quem confere é `gn_usuario_salvar`, com crachá. Não recriar pergunta aberta sobre senha.
- Na tela: bloquear pergunta e nunca vale para si mesmo; fechar com algo mudado pergunta; "Visualização" saiu (nenhum app
  respeitava). Permissão sem campo na tela fica (`_permissoesForaDaTela`). Aba nova em app entra em `ABAS_CONFIG`.
- Gorjetas Mestra: a permissão "Gorjetas Mestra" basta para quem é GERAL, pela Home ou pelo login dela.
Testes: `e2e_usuarios_varredura.js` e `tests/sql/usuarios_seguranca_teste.sql`.

## Inventário: varredura (desde 26/12/2026)

Só o Patrimônio é usado (5 lojas, setembro). A linha `gn_inventario_cloud` guarda a loja inteira.
- **Nunca gravar a tela por cima**: leitura que falhava abria vazia e o primeiro toque apagava a loja. `saveData` guarda a mudança em
  `gn_inv_pend_<loja>` e `_invSinc` soma na nuvem (`gnMesclar3` + `rev`). Sem ler e sem cópia no aparelho, a tela não deixa lançar.
- Transferência: aviso para a outra loja vai por fila (`_invRecado`); confirmar e cancelar olham a nuvem na hora (`_invDireto`).
- Item se acha pelo `id`, nunca pela posição. + e − viram um registro `AJUSTAR_QTD`; a auditoria também tem fila.
- Catálogo de patrimônio: nome único no banco (maiúscula e espaço não contam); 13 repetidos unidos.
- **Comandas** saiu da Página Inicial e do Usuários: tabelas fechadas desde 19/12. Para voltar, precisa ler o cardápio por loja.
- No celular os botões do item quebram de linha (a linha tinha 650 px em tela de 360 e o + ficava fora).
Teste: `e2e_inventario_varredura.js`.

**Relatório: um item por linha** (31/12/2026): a mesma mesa no Salão e no Estoque saía em duas linhas iguais, sem o setor. `_relPatLinhas` soma pelo nome e
diz onde está ("53 (Salão 51 · Estoque 2)"), na tela, no WhatsApp e no PDF; na comparação entre lojas a chave é só o nome. Teste: `e2e_inventario_relatorio.js`.

**Patrimônio em lista no celular** (26/12/2026, opção A da prévia): `public/gn-inventario-lista.js`. O app abre no Patrimônio, todos os
setores juntos, uma linha por item, com busca; tocar abre por cima − número +, Transferir, Manutenção e Excluir. Só desenha: embrulha
`renderPatrimonio`, `render`, `setTab` e `changeLojaAtiva` e chama as funções de sempre. O voltar do celular fecha a folha e os
formulários. Computador e `gn_inv_lista = 'antigo'` (padrão das suítes) ficam como antes. Teste: `e2e_inventario_lista.js`.

## Painel › Ocorrências: quem são as pessoas (desde 27/12/2026)

Pedido do dono. O quadradinho de cada tipo mostra dias + pessoas e abre `#op-folha` (`public/gn-ocor-pessoas.js`), só daquele tipo, por
loja, com nome e datas; relatórios de lá seguem a loja escolhida. Nenhuma conta mora lá: vem de `_ocorDaLoja` / `_raioxDaLoja`.
- Quem mudou de nome na Escala conta uma vez (`juntar`, por `_nomesAnteriores`; os dois nomes na mesma semana = duas pessoas).
- **Atestado sai sem nome** no WhatsApp e no PDF; com nome, só no botão próprio. Relatório novo de ocorrência segue a regra.
- 7+ faltas seguidas (folga não interrompe) pedem conferência: pode ser quem saiu e continuou na escala.
- A folha mora no `<body>`: o menu de baixo esconde os filhos novos do `#home-screen`.
Teste: `e2e_ocor_pessoas.js`.

## 🚷 3 faltas seguidas (desde 27/12/2026)

Pedido do dono, prévia aprovada: 33 faltas seguidas de uma pessoa (Pedreira) só apareceram num relatório de trimestre.
`public/gn-painel-faltas.js`, **só avisa e só lê**: quem falta AGORA há 3 dias de trabalho ou mais, em "Precisa de você hoje" do Painel
(com "Perguntar à loja" no WhatsApp e "Já estou cuidando", por aparelho, que volta com +3 faltas) e da Página Inicial da loja
(gerente e sub; mestre olhando a loja).
- Anda para trás a partir de ontem. Folga, não trabalhado, banco de horas e loja fechada não somam nem interrompem; presente,
  atestado, suspensão e férias encerram. Horista, Maglia, inativa, quem saiu da escala e falta de mais de 7 dias atrás ficam fora.
- Só lê semana **salva**. Dia que a loja não mexe fica PRESENTE: loja que não marca falta não aparece no aviso.
Teste: `e2e_faltas_seguidas.js`.

## 🩺 Faltas × 5x2 (Painel › Equipe, desde 30/12/2026)

Pedido do dono: saber se a escala 5x2 (14/12/2026) trouxe mais atestado e menos falta, semana a semana e com relatório. `public/gn-painel-5x2.js`, **só lê** a
Escala que o Painel já baixou. Antes = 8 semanas fixas (19/10 a 13/12); depois = semanas fechadas (todas, 4 últimas ou a última).
- Compara por 100 dias de trabalho: na 5x2 se trabalha menos dias. "Caiu"/"subiu" exige 15% na taxa **e** 10% nas pessoas (`REGRA`): um caso longo
  sozinho não muda o resultado. Com menos de 4 semanas a tela diz que é cedo.
- Loja que não marcou nada antes fica fora do total (Itaquera). Semana sem escala salva não é zero. Dia de loja fechada não conta, e falta marcada nele é avisada.
- Lê `gn_lojas_fechadas` inteira (a cópia dos apps só vai 60 dias); sem ela não mostra a conta. WhatsApp e PDF **sem nome**. Maglia fora.
Teste: `e2e_painel_5x2.js`.

## 🎯 Pontos: simulador de comissão por pontos (Painel › Equipe, desde 29/12/2026)

Pedido do dono: "sem ligar a nada na loja, só ficasse mesmo como um simulador". `public/gn-comissao-pontos.js`. **Só o cargo mestre vê a aba** (o
`abas` do grupo Equipe é um `get`), só lê e não fala com o banco: usa `_dashComissoesAll` e a `calcSemana` do Gorjetas por `gnExtraPool.poolDaLoja`
(`calc`). Os pontos ficam no aparelho (`gn_pontos_sim`). Nenhuma regra daqui vale nas lojas.
- WhatsApp e PDF saem por setor, **sem nome de pessoa** (`rel()`).
- **Propostas guardadas** (30/12/2026): até 10, com nome, em `gn_pontos_prop` (só no aparelho); duas lado a lado na loja aberta, com WhatsApp e PDF próprios.
- 4 últimas semanas fechadas. Valor do ponto = líquido da semana ÷ pontos de todos; falta e meia cota pesam na proporção de hoje (`cota` ÷ maior cota).
- Pontos de garçom, gerente, cozinha e ASG são do dono; os outros setores (`SUG`) e setor novo (5) são sugestão, e a tela diz.
- Balizador (`limitar`): sobe de meio em meio ponto só o setor que cairia mais que o limite, sem inverter a ordem dos setores.
Teste: `e2e_painel_pontos.js`.

## Painel — modo iniciante (desde 28/12/2026)

Pedido do dono: treinar alguém novo sem a pessoa se perder nas 35 abas; prévia aprovada ("Gostei, pode construir"). `public/gn-painel-iniciante.js`,
**desligado por padrão**: liga no ❔ Guia (quem abre o Painel, no celular) e desliga no fim de Abas › Ver tudo. Vale por aparelho
(`localStorage gn_painel_iniciante = '1'`). Desligado, em computador (≥ 768 px) ou com uma loja aberta, o Painel fica como sempre.
- Ligado: menu com Hoje, Abas e Apps; no Hoje, o roteiro de 5 passos do dia (`gn_painel_ini_dia`, recomeça a cada dia) e "Precisa de você hoje".
  Cada passo abre a **aba de verdade** (`_setDashTab`, período pelo `_setPer`), com uma frase, "Olhe primeiro" e o que fazer. Só lê; nenhuma conta das abas mudou.
- "Olhe primeiro" aponta até 2 lojas que se destacam: travada agora, sem ninguém da gerência confirmado, queda 5 pontos maior que a da rede,
  cancelado ≥ R$ 100, 10% ≥ R$ 50 e acima da média. Maglia fora. Dado que não carregou aparece como "Não deu para conferir", nunca como tudo certo.
- Venda e caixa olham o último dia aberto (`gnUltimoDiaAberto`). Período trocado pela pessoa apaga a indicação.
- **Aba nova em `DASH_GRUPOS`** entra sozinha em "Ver tudo", mas precisa de uma frase em `FRASES` (a suíte cobra).
Teste: `e2e_painel_iniciante.js`.

## Painel no computador — central com avisos (layout 2027, escolhido em 31/12/2026)

Pedido do dono: versões 2027 também para o computador. Entre 3 prévias (menu ao lado, tudo em cima, central com avisos) ele escolheu a **C, central com avisos**. `public/gn-painel-central.js`, só com o Painel aberto ("Todas as lojas") em tela de **1100 px ou mais**:

- a barra de 224 px vira coluna de 96 px (os mesmos `#sb-modules`), com Buscar, sino, tema, senha, atualizar, Antigo e Sair (no computador o cabeçalho com esses botões é escondido, então eles não existiam);
- 4 números numa linha, venda dia a dia sempre aberta (`window._pcLigado()` em `gn-painel-geral.js`), lojas em cartões (5 por linha; 4 abaixo de 1280 px);
- na Visão geral, `.vg-p-hoje` e `#painel-topo` **mudam de lugar** (não são cópia) para o `<aside class="vg pc-lado">` fixo à direita. No Aba a aba a direita sai, porque a tabela precisa da largura. Depois da mudança chama `_painelTopoOrganizar()`: no lugar de sempre o `#painel-topo` fica escondido na Visão geral e o `innerText` dele sai sem quebra de linha;
- Buscar (`/`, Ctrl+K): lojas, módulos de `#sb-modules` e `DASH_GRUPOS`, pelos caminhos de sempre (`_vgIr`, clique no botão). Não abre digitando nem com trava/folha por cima (`painelNaFrente`);
- escuro **só enquanto o aparelho não tem `gn_tema`**, sem gravar nada; a escolha da pessoa manda.

Liga embrulhando `_painelMenuAtualizar` (fim de `renderDashboard` e `showHome`). Erro na montagem volta ao layout de sempre. `gn_painel_pc = 'antigo'` (botão "Antigo", e padrão das suítes) desliga; "✨ Layout 2027" na barra antiga religa. Celular e < 1100 px: iguais. Contas, permissões, travas e relatórios não mudaram. Teste: `e2e_painel_central.js` (55; `GN_FOTOS=pasta` guarda as telas).

**Home da loja, mesma central e mesma chave** (gerente, sub, ou mestre/supervisão olhando uma loja; outros cargos ficam como antes). Os quadradinhos de `#home-sec-resultado` em linha, a venda dos últimos 14 dias (`#pc-vendas`, lê `window._homeVendaDias`, que `_renderVendaMesHome` guarda do que já buscou: **nenhuma consulta nova**; Maglia e quem não tem o cartão ficam sem gráfico), Fechamentos e Equipe lado a lado. À direita, `#home-sec-acao` e `#home-sec-ok` mudam para `#pc-lado-loja` (um marcador `[data-pc-lugar]` guarda o lugar; `devolverLoja()` desfaz ao estreitar, ao escolher Antigo e ao sair). "Pra fazer hoje" abre uma vez por entrada. O texto quando não há aviso é neutro de propósito ("O que precisar de você aparece aqui"): os cartões chegam aos poucos, e dizer "nada pendente" antes da hora seria mentira. As travas ficam no `<body>`, por cima de tudo. Como o escuro passou a ser o padrão no computador, textos com cor fixa escura nas travas viraram `var(--t2)`. Teste: `e2e_home_central.js` (41).

## Pedidos: só grava quando o número muda (desde 28/12/2026)

O `onblur` do campo de quantidade gravava mesmo sem ninguém digitar: andar pela lista regravava item por item (~20 mil gravações
em 28/12 num pedido de 1.441 linhas; o banco reiniciou no meio, causa não provada). `_pedJaGravado` (`gn-pedidos.html`) compara
com o que está na tela **e** com `it.noBanco` (o que o banco confirmou, na leitura ou na resposta do envio).
- Item na fila ou com envio no ar nunca é pulado. "Novo Pedido" zera a tela e o banco sem mexer em `noBanco`: por isso as duas
  comparações. Caminho novo que troque `S.pedidoItens[...]` tem que levar `noBanco` junto.
- Zero em item sem linha não cria linha. Preço do catálogo que mudou ainda grava, uma vez.
- Passar pela tela velha não desfaz mais o número lançado em outro aparelho.
Teste: `e2e_pedido_so_grava_se_mudou.js`.

## Raiz do site abre a Home (31/12/2026)

`gn-apps.vercel.app/` e todo endereço que não existe caem no `public/index.html` (rewrite do `vercel.json`), que só faz
`location.replace('/gn-home.html')`. Ali morava uma entrada antiga (`src/pages/Dashboard.js`, apagada) que mandava a senha no
endereço da consulta e por isso a deixava no registro de acessos do banco. Senha vai sempre por POST na `rpc/verificar_login`.
- Não tire a exceção de `/gn-home.html` no script: se a Home faltar no servidor, é o index.html que vem no lugar dela e vira laço.
- Não troque por redirecionamento permanente (308): o aparelho guarda e não dá para desfazer.
- `src/index.js` vazio existe só porque o `react-scripts build` exige.
Teste: `e2e_raiz_abre_home.js`.

## Lojas no computador — central com avisos (layout 2027, 31/12/2026)

`public/gn-lojas-central.js` (depois do `gn-lojas-menu.js`, no `<head>`): em telas de 1100 px ou mais, o mesmo layout do Painel, da Home da
loja e do Check-list. Coluna à esquerda (Início, Pedido, Entrega, Estoque, Barris, Gestão para mestre e compras, Buscar, Guia), as outras abas
de cada parte em botões no topo e "Precisa de você" preso à direita. **É só layout**: o conteúdo de cada aba é o de sempre, letra por letra (a
suíte compara), e a aparência muda por CSS em `body.ljc-on[data-ljc=<aba>]`. Os botões chamam `goTab()`, que decide as travas.

- Quem vê cada aba e a cor de cada aviso vêm de `window._ljMenu` (`gn-lojas-menu.js`), que lê os botões do `#nav`. Aba nova entra em `MAIS` lá e
  em `PARTES` na central.
- Os avisos da direita usam as funções do Início (`getEntregasAtrasadas`, `getAvisosNotaFiscal`, `getAlertasEstoque`, `getAlertasRuptura`,
  `getEmprestimosAbertos`, `_barrilCriticidade`): **nenhuma consulta nova**, e só da aba que a pessoa pode abrir. Sem aviso, o texto é neutro
  de propósito (os dados chegam aos poucos). No Início os cartões de aviso do app mudam para `#ljc-avisos`; um comentário guarda o lugar e
  `devolver()` desfaz (Antigo, tela estreita, impressão). Mudar a largura não chama `render()`: apagaria o que está digitado.
- Cor escrita à mão no app segue o tema por `TINTAS` (fica de fora quem tem fundo próprio). Escuro só enquanto o aparelho não tem `gn_tema`.
- Nota fiscal desde ontem (`_aplicarModoTelaCheiaNotaFiscal`): com o `#header` escondido, `ljc-cheia` tira também a coluna, a direita e a busca.
- `body` com altura livre na central: com `height:100%` o cabeçalho preso ia embora depois de uma tela de rolagem (no antigo ainda vai).

Desliga: `gn_lj_pc = 'antigo'` (botão "Antigo"; padrão das suítes). Teste: `tests/e2e/e2e_lojas_central.js`.

## Pedidos no computador — central com avisos (layout 2027, 31/12/2026)

`public/gn-pedidos-central.js` (fim do `gn-pedidos.html`): em telas de 1100 px ou mais, o mesmo layout do Painel,
da Home da loja, do Check-list e do Lojas. Coluna com Pedido, Entrega, Estoque, Catálogo e Controle, as 20 abas em botões no topo e "Precisa
de você" preso à direita. **É só layout**: o conteúdo de cada aba é o de sempre, letra por letra (a suíte compara), e a aparência muda por CSS
em `body.pdc-on[data-pdc=<aba>]`. Os botões chamam `setTab()`; quem vê cada aba é o botão dela na `.nav`.

- Aba nova: botão na `.nav`, uma linha em `ABAS` e outra em `PARTES`.
- Avisos da direita: sino (`_alertasComprasCache`), `S.provisoesAtrasadas`, faltas (`#nav-faltas-badge`), `_avisoFornSemConfirmarHtml()` e
  `_fornecedoresSemDiaEntrega()`. **Nenhuma consulta nova**, e só da aba que a pessoa pode abrir.
- Nas abas de pedido, os cartões que vinham antes da lista (total do Edu/Oseas, envio das lojas, sem confirmar, contagem de carne)
  mudam para `#pdc-avisos`, na ordem de `ORDEM`, achados pelo começo do texto: **mudou o título do cartão, mude lá**. Um comentário guarda o
  lugar e `devolver()` desfaz (Antigo, tela estreita, impressão). `#pdc-lado` fica depois do `#app` por causa do `getElementById`.
- **Venda da semana anterior e Datas Especiais ficam no alto da parte principal** (`#pdc-topo`), não na direita: pedido do dono em 31/12/2026, "fica
  mais fácil para quem vai fazer o pedido verificar quanto que vendeu na semana". Não levar de volta para a direita. Ali cada dia sai com o valor
  inteiro (`data-v`, posto pelo `_vendaSemanaAntCardHtml`); no celular e no Antigo continua "16,5k".
- Dois avisos do hortifruti ou mais (`#hc-faixas`) viram uma linha com o número, que abre (`#pdc-horti`); com um só, o aviso fica direto. Quais
  aparecem e o que o botão faz continuam no `gn-horti-conferir.js`.
- **Tema escuro**: a paleta são as variáveis do app (`--bg`, `--card`, `--text`…). Na central (sem escolha, abre escura), em
  `:root[data-tema="escuro"] body.pdc-on`; **no celular e até 1099 px**, desde 01/01/2027, em `public/gn-pedidos-cores.js`, só para quem
  escolheu no 🌙 do topo (sem escolha, claro como sempre). Cor escrita à mão segue por `TINTAS`, lista única em `gnPedidosTintas()`.
  No Antigo do computador o `data-tema` e o metal saem da tela (a escolha continua guardada).

Desliga: `gn_pd_pc = 'antigo'` (botão "Antigo"; padrão das suítes). Teste: `tests/e2e/e2e_pedidos_central.js`.

## Tons de metal no Painel e na Home (2027, desde 31/12/2026)

Pedido do dono, com duas imagens: metal escuro e metal claro como opção de cor, ao lado do claro e do escuro. `public/gn-metal.js`, no `<head>`
logo depois do `gn-tema.js` (que não mudou), no `gn-home.html`, no `gn-lojas.html`, no `gn-checklist.html` e no `gn-rh.html`. Os outros apps entram um de cada vez, com o ok dele.

- Metal **não é tema novo**: é `data-acabamento="metal"` por cima do claro ou do escuro (`gn_acabamento` = `metal`; `gn_tema` continua só
  `claro`/`escuro`). App sem o `gn-metal.js` abre no claro ou escuro de sempre. Toda regra da tela começa por `[data-acabamento="metal"]`: quem
  não escolheu não vê diferença (a suíte compara ponto a ponto). Regra nova sem esse começo quebra essa promessa.
- **Cor da loja**: ele escolheu manter `--cor` nos botões, gráficos e topo, em vez do laranja das imagens. Não trocar por laranja.
- Brilho (degradê cônico, sem imagem) só em cartão de número grande e no topo; lista, tabela, aviso e campo são lisos. Relatório e impressão sem metal.
- Cor de texto escrita à mão (`style="color:#…"`) vai para o tom legível por `TINTAS`; fica de fora quem tem fundo próprio ou está dentro de quem tem.
- O botão 🌙 abre a escolha dos 4 tons (captura do clique em `[data-botao-tema]`). `gnTrocarTema()` continua trocando claro/escuro.
- App novo no metal: incluir o arquivo, dar valor aos tokens próprios dele nos dois metais e somar o nome em `ONDE`.
- **Lojas** (depois do Painel e da Home): `<script src="gn-metal.js" data-app="lojas">`. O que é só de um app mora em `SO_DO_APP[app]` e entra só nele.
  Lojas não tem `--cor`: o destaque segue sendo `--gn` (laranja), e o topo mostra a cor da loja por baixo da camada de metal (`.hero::before`; o medidor de contraste não enxerga essa camada).
- **Check-list**: `data-app="checklist"`. Tem tokens próprios (`--green`, `--blue`, `--purple`...), com valor para o metal claro; na coluna e no menu escuros eles voltam a ser claros.
  Brilho só em `.dados-prog`, `.dados-hoje` e nos três números do topo; item da rotina é liso.
- **RH**: `data-app="rh"`. Usa nomes próprios (`--bg`, `--surf`, `--muted`, `--accent`...), que ganham valor nos dois metais; o destaque é o azul dele (`--cor`), porque é app da rede, sem loja.
  "Cor da loja" ali fica azul. Brilho só em `.stat`. Dados de teste em `tests/fixtures/rh_dados.js` (também do `e2e_rh_central.js`).
- **Manutenção**: `data-app="manutencao"`. Manutenção e Inventário têm as mesmas classes e nomes de cor: as regras das duas moram em `IRMAOS`. Brilho no número de pendentes,
  no resumo dos Relatórios e nos totais de Gastos e Visitas. Aviso cor-de-rosa tem fundo claro nos dois metais, então a letra dele é escura nos dois.
  "Cor da loja" vem de `gnTema.loja(nome)` (aceita qualquer nome de `GN_LOJAS`; "Todas" volta para o laranja). App novo no metal entra também em `ONDE`, o texto da janela.
  A prova é a mesma para todo app novo: `tests/fixtures/metal_app.js`; cada `e2e_metal_<app>.js` diz só como abrir e quais telas tem.
- **Inventário**: `data-app="inventario"`. Brilho só nos cartões do Marketing (número grande); lista do Patrimônio, item e relatório são lisos.
- **Avaliações**: `data-app="avaliacoes"`. Quase tudo é `style` com `var()`: `--ok`, `--erro`... valem como letra, e onde `--ok` é fundo a regra troca para `#15803D`.
  Brilho no placar "N de N em dia" e na nota da ficha. O menu de baixo ganhou a classe `av-nav`.
- **Usuários**: `data-app="usuarios"`. Só o mestre usa; sem cor de loja. Brilho em Total, Ativos e Bloqueados. A bolinha da pessoa guarda a cor do cargo mesmo com a cor única.
- **Gorjetas Mestra**: `data-app="mestra"`. Sem cor de loja (é a rede toda). Brilho nos 4 números e no cartão de cada loja.
- **Gorjetas**: `data-app="gorjetas"`, mesma folha da Mestra (`GORJETAS`). A central do computador põe as cores em `body.gjc-on`; por isso o metal também escreve lá. Cor nova na central entra nos dois lugares.
- **Pedidos**: `data-app="pedidos"`. Os tokens vão em `body:is(.pdc-on,:not(.pdc-on))` para ganhar da central, que entra depois. O que os metais dividem com o escuro
  no celular mora em `gn-pedidos-cores.js`. Brilho em `.pedido-bar`, `.loja-total` e `.trio-resumo`. A faixa do hortifruti é creme em todos os tons. Região (RJ/SP), "Obrigar" e a trava
  do hortifruti guardam a cor mesmo com a cor única: são aviso (pedido na região errada vira entrega no lugar errado). O 🌙 do topo sai quando o 💾 Salvar aparece.
- **Caixa**: `data-app="caixa"`. Os tokens (`--graf`, `--graf2`, `--linha`...) vão também em `body.cxc`, para ganhar da central. Brilho no total do turno (`#cxm-hero`) e nos totais
  `.dez-box`; bandeira e lista são lisas. Diferença, falta, Excluir e Reabrir guardam a cor mesmo com a cor única. Enviar WhatsApp é verde; no computador os outros três relatórios seguem neutros.
  No `gn-caixa.html` só entraram o `<script>` e `_cxCorLoja()`. Dados de teste em `tests/fixtures/caixa_dados.js`.
- **Comandas** ficou de fora: o app saiu da Página Inicial em dez/2026.
- **Botões e números numa cor só** (pedido dele, 31/12/2026: "todos os botões na mesma cor, exemplo laranja, ou a cor da loja"): `data-destaque` = `laranja` | `loja`,
  guardado em `gn_destaque`; sem escolha nada muda. Só vale nos metais e a escolha fica na mesma janela dos tons. Tokens `--dq` (a cor), `--dq-txt` (letra e número),
  `--dq-cheio`/`--dq-sobre` (botão cheio e a letra dele), legíveis a 4,5:1 com a cor de qualquer loja. Número em vermelho/verde/âmbar de aviso, faixa de alerta e botão
  de apagar **não** entram: a cor deles é informação. Por isso `--txt-orange` não muda; laranja que é marca usa `--mt-marca`. No Lojas a cor da loja chega por `--cor-loja` (`render()`).
- **Luz em volta do botão** (pedido dele, 01/01/2027, com a foto do "+ Adicionar": "fazer esse efeito onde tem"): bloco `LUZ` do `gn-metal.js`, só nos metais, na cor do próprio botão
  (`--luz`). Ganha: ação principal e escolha marcada. Não ganha: apagar, bloquear, aviso, o + e o − de lista e botão em fila que corre para o lado (a fila corta a luz).
  Botão novo cheio: pôr a classe na lista do `LUZ`. `metal_cor.js` mede em todas as telas se a luz está inteira e na cor do botão.
- **Dia da escala em cor viva** (pedido dele, 01/01/2027): `.ce-st`, `.es-7`, `.p3-r` e `.dia-sel` cheios nos metais, letra a 4,5:1. Uma cor por situação, a mesma nos três
  lugares: verde trabalha, verde-oliva meio turno, azul folga, dourado férias, roxo banco de horas, vermelho falta, laranja atestado, vinho suspensão. Na grade a situação é lida do `title`.
- **Luz nos cards de loja do Painel** (`.store-card.has-data`, aba Faturamento, só nos metais, 01/01/2027): na cor da loja (`--gi-cor`); sem dados ou fora da seleção do relatório não acende. Teste: `e2e_painel_cards_luz.js`.
- **Detalhes iguais em todos os apps** (bloco `DETALHES` e `WPP` do gn-metal.js, só nos metais, 01/01/2027): etiqueta do que pede ação é cheia (vermelho urgente, vencido ou falta; amarelo pendente; azul em andamento) e a do que já está resolvido fica suave; a Escala do RH usa as cores do Check-list (pelo `title`); aviso claro vira escuro com borda viva só no metal escuro; WhatsApp é verde cheio (ou a cor única). Etiqueta nova: use as classes que o app já tem. Teste: `e2e_detalhes_cor.js`. Teste: `e2e_chk_escala_viva.js`.
Testes: `e2e_metal_home.js`, `e2e_metal_lojas.js`, `e2e_metal_checklist.js`, `e2e_metal_rh.js`, `e2e_metal_manutencao.js`, `e2e_metal_inventario.js`, `e2e_metal_avaliacoes.js`, `e2e_metal_usuarios.js`, `e2e_metal_pedidos.js` (e `e2e_pedidos_escuro.js`, o escuro do celular), `e2e_metal_caixa.js` e o que elas dividem em `tests/fixtures/metal_cor.js` (`GN_FOTOS=pasta` guarda as telas).

## RH no computador — central com avisos (layout 2027, 31/12/2026)

`public/gn-rh-central.js` (fim do `gn-rh.html`): em telas de 1100 px ou mais, o mesmo layout do Painel, da Home da loja, do Check-list, do Lojas
e do Pedidos. Coluna com Operações, Financeiro, Equipe e Mestra, as 13 abas em botões no topo e "Precisa de você" preso à direita. **É só
layout**: o conteúdo de cada aba é o de sempre, letra por letra (a suíte compara), e a aparência muda por CSS em `body.rhc-on[data-rhc=<aba>]`.
Os botões chamam `setTab()`; quem vê cada aba é o botão dela na `.nav-bottom`.

- Aba nova: botão na `.nav-bottom`, uma linha em `ABAS` e outra em `PARTES`.
- Avisos da direita: `S.avariasData`, `S.admissoes`, `S.vencimentosData`, `S.caixaSemana`/`S.caixaConferencias`. **Nenhuma consulta nova**:
  Boletos e Fechamentos só são lidos quando a aba deles abre, e a direita diz isso em vez de parecer que está tudo em dia.
- `#content` continua sendo quem rola. Nas listas em grade ele precisa de `grid-auto-rows:max-content`: cartão com `overflow:hidden` encolhia e
  ficava um em cima do outro (a suíte mede sobreposição).
- `--acc` não existia no RH: na janela de período dos relatórios o período escolhido ficava branco no branco, também no celular. Agora é o `--accent`.

Desliga: `gn_rh_pc = 'antigo'` (botão "Antigo"; padrão das suítes). Teste: `tests/e2e/e2e_rh_central.js`.

## Caixa no computador — central com avisos (layout 2027, 31/12/2026)

`public/gn-caixa-central.js` (fim do `gn-caixa.html`): em telas de 1100 px ou mais, o mesmo layout dos outros apps no computador. **É só layout**:
contas, travas, senhas, gravação, `fecharCaixa()`, WhatsApp, PDF e impressão são os de sempre. A suíte faz um turno inteiro nos dois layouts e
compara cada gravação, os três relatórios e o conteúdo das abas, letra por letra. **O módulo não troca nenhuma função do app**: só escuta
(MutationObserver) e chama `irPara`, `renderFechar` e `renderPreFechamento`.

- `body.cxc` = central ligada (também na tela de caixas, turno e trava); `body.cxc-on` = com um caixa aberto (coluna e direita).
- **"Falta para fechar"** é LIDA do `#preFecharCheck`, por `window._cxFalta` (`gn-caixa-menu.js`, a mesma lista e os mesmos destinos do celular).
  Pendência nova: linha no `renderPreFechamento` e em `DESTINOS`. Com a aba Fechar escondida o app não redesenhava essa lista; a central redesenha
  a cada lançamento (só desenho), senão a direita ficaria velha.
- "N bandeiras não batem" é só aviso (o `fecharCaixa` exige o valor do sistema preenchido, não que ele bata): fica separado, acima da lista, e não
  entra no número do que falta.
- **Fechar em duas colunas**: `arrumar()` leva as MESMAS seções para `#cxc-g-esq`, `-dir`, `-res`, `-pe` e `-rel`, e devolve a ordem de sempre
  quando a central sai. Seção nova que não estiver em `GRUPOS` aparece embaixo, na largura toda. Não usar `#pane-fechar > x` em código novo.
- Erro dentro da central volta sozinho ao layout antigo e registra `caixa:central`: o caixa nunca para por causa do layout.
- Entrar e sair do campo Repique grava o valor que está nele (já era assim): o toque em "Repique informado" põe o cursor lá.
- "Salvar observação" estava com letra branca em fundo claro no tema claro, em todos os aparelhos: agora usa `--txt`.

Desliga: `gn_cx_pc = 'antigo'` (botão "Antigo"; padrão das suítes). Teste: `tests/e2e/e2e_caixa_central.js`.

## Caixa › Fechar no celular em linhas (desde 01/01/2027)

Pedido do Tiago (prévia aprovada: "Pode fazer. Com opção de usar como era"). `public/gn-caixa-linhas.js`: cada bloco da aba Fechar vira uma linha que abre no lugar.

- É só desenho: mesmos campos, ids, funções e gravações. O que falta vem de `window._cxFalta`; quem fecha é o `fecharCaixa()`. Erro no desenho volta sozinho à tela de sempre.
- A ordem da tela é `order` do CSS: nenhum bloco muda de lugar no HTML, fora a foto do sistema e o `#semDeliveryBox`, que ganham linha própria (`#cxl-foto`, `#cxl-del`) e voltam ao desligar.
- **Bloco novo na aba Fechar**: pôr em `GRUPOS`, senão aparece solto no fim. Pendência nova sem bloco vira linha sozinha, pelo `DESTINOS` do `gn-caixa-menu.js`.
- Campo que recebe foco ou rolagem por código precisa da linha aberta: `_cxLinhas.abrir('cx')`. Já cobertos: `_confirmarRepique`, `_confirmarTotalSistema`, a pergunta da gaveta e `gnCaixaCover.ir`.
- Carrega ANTES de `gn-caixa-central.js`: ao virar para o computador, devolve os blocos antes de a central arrumar a tela.
- Só celular com o menu de baixo, fora da consulta. `gn_cx_linhas = 'antigo'` desliga (padrão das suítes); no fim da tela, "Usar o Fechar como era" faz isso. Teste: `tests/e2e/e2e_caixa_linhas.js`.

## Gorjetas no computador — central com avisos (layout 2027, 31/12/2026)

`public/gn-gorjeta-central.js` (fim do `gn-comissoes.html`): em telas de 1100 px ou mais, o mesmo layout dos outros apps no computador. **É só layout**:
`calcSemana`, `getWD`, gravação, travas, permissões, WhatsApp, PDF e impressão são os de sempre. A suíte faz os mesmos lançamentos nos dois layouts
e compara cada gravação, os cinco relatórios e o conteúdo das 11 abas, letra por letra. **O módulo não troca nenhuma função do app**: só escuta
(MutationObserver, `change`, `focusout`) e chama `setTab`, `setSemIdx` e `abasPermitidas`.

- `body.gjc-on` = central ligada; `data-gjc` = aba aberta. Só entra com a loja aberta (login e escolha de loja ficam como são).
- **Equipe**: uma linha por pessoa com os sete dias, feita por CSS (`display:contents` no `.fc-hdr`, `.fc-body` e `.dias-g`, colunas em `--eq`).
  Os `select` de presença já existiam no HTML com a pessoa fechada; a central só os mostra. Tipo, conta, rateio e excluir continuam atrás da seta.
  Campo novo no `.fc-body` nasce escondido na linha fechada: dar o lugar dele na grade.
- **Troca de semana no topo** (`#gjc-sem`): passa pelo `setSemIdx` de sempre, com a mesma pergunta ao sair da semana atual. Antes de trocar, tira o
  foco do campo aberto, senão o valor digitado iria para a outra semana.
- Direita: bruto, base 90%, pool, líquido e retido vêm de `getWD` + `calcSemana` (só leitura) e só aparecem para quem tem a aba. "Precisa de você"
  não cobra dia em que a loja fechou (`gnLojaFechada`).
- Saldo Pool esconde por CSS as semanas que ainda não chegaram, menos a escolhida; no HTML elas continuam.
- Erro dentro da central volta sozinho ao layout antigo.

Desliga: `gn_gj_pc = 'antigo'` (botão "Antigo"; padrão das suítes). Teste: `tests/e2e/e2e_gorjeta_central.js`.

## Gorjetas Mestra no computador — central com avisos (layout 2027, 01/01/2027)

`public/gn-mestra-central.js` (fim do `gn-comissoes-mestra.html`): em telas de 1100 px ou mais, o mesmo layout dos outros apps. **É só layout**: a suíte
compara o conteúdo das 9 abas e os 4 textos do WhatsApp com os do layout antigo, letra por letra. Não troca função do app: escuta e chama `setTab`, `setLoja`, `setSemIdx`.

- `body.gjc-on` e os ids `gjc-*` são os **mesmos da central do Gorjetas, de propósito**: a folha dos tons de metal (`GORJETAS`, em `gn-metal.js`) vale nas duas. São páginas diferentes, não se encontram.
- Uma linha por pessoa em "Uma loja": CSS com `display:contents` e colunas em `--eq`. `#msc-dias` (nomes dos dias) é a única coisa que entra no `#content`.
- A fila de lojas (`#loja-bar`) só aparece em "Uma loja" e no WhatsApp de uma loja (`body.msc-fila`).
- Direita: soma das lojas de `LOJAS_LIST` com `calcSemana`. "Precisa de você" não cobra dia que não chegou nem dia em que a loja fechou (`gnLojaFechada`).
- Erro dentro da central volta sozinho ao layout antigo. Desliga: `gn_ms_pc = 'antigo'` (botão "Antigo"; padrão das suítes). Teste: `tests/e2e/e2e_mestra_central.js`.

## Avaliações no computador — central com avisos (layout 2027, 31/12/2026)

`public/gn-avaliacoes-central.js` (no `<head>` do `gn-avaliacoes.html`, depois do `gn-aval-tela.js`): em telas de 1100 px ou mais, o mesmo
layout dos outros apps. **É só layout**: a avaliação feita aqui chega ao banco igual à do layout antigo (a suíte compara). No computador de
antes o botão "Anterior" ficava em parte embaixo do menu lateral e os números das respostas sumiam.

- Diferente dos outros: o React deste app refaz o `#root` inteiro a cada toque. Por isso a central não observa a tela: o `App` chama
  `gnAvalCentral.moldura(dados)` em todo desenho (coluna e direita moram **fora** do `#root`, para não perder a rolagem) e desenha o centro com
  `lista()`, `relatorio()` e `ranking()`, que recebem tudo pronto. Devolveram `null` (erro) = seguem as telas de sempre.
- Avaliar e ficha são as telas do celular (`gn-aval-tela.js`, aprovadas em 26/12), ligadas por `telaNova`; à direita, as 12 perguntas.
- Direita: quem falta (mesma conta da trava, `gnAvalEquipe.montar`), quem vence em 30 dias, novatos; no ranking, loja parada há mais de 90 dias.
- Desliga: < 1100 px, login, `gn_av_pc = 'antigo'` (padrão em tests/_env.js). Escuro por padrão sem gravar escolha. Número em `style` não vira px
  neste arquivo: tamanho mora no CSS da central. Teste: `e2e_avaliacoes_central.js`.

## Manutenção no computador — central com avisos (layout 2027, 01/01/2027)

Dois arquivos no fim do `gn-manutencao.html`: `public/gn-central.js` (a **parte comum**: coluna, direita, busca, Antigo, tema, impressão, volta sozinha
se der erro) e `public/gn-manutencao-central.js` (o que é da Manutenção). App novo no computador usa a parte comum, não copia as anteriores. **É só
layout**: o HTML das 14 telas é o de sempre (a suíte compara letra por letra com o layout antigo) e as gravações também.

- `body.cen-on` = ligada; `data-cen` = parte aberta. Liga a 1100 px ou mais com `#app` à vista. `renderLista` e `renderBotNav` são embrulhadas só para redesenhar.
- Chamados abre em `S.filtro = 'Todos'` (o mesmo do celular; `gnManutMenuQuerTodos` também responde por ela). Antigo ou menos de 1100 px volta ao 1º tipo.
- "Passaram do prazo" usa a `SLA_CONFIG` do selo do cartão: mudou a regra em `_itemCardHtml`, mudar em `prazo()`.
- Cada chamado vira uma linha por CSS em cima do `_itemCardHtml`. Pedaço novo no cartão: dar o lugar dele na grade (`.ibody`, `.ihead`, `.iactions`).
- Direita: urgentes, depois o que passou do prazo crítico (louça fica à parte), resolvido sem a loja confirmar, abertos por loja (só mestre).
- A faixa "N itens pendentes" ao abrir não aparece na central (o número já é o primeiro da tela); a de chamado **novo** continua.
- Os metais: `#cen-col` entra na lista da coluna escura em `IRMAOS` (`gn-metal.js`).

Desliga: `gn_mn_pc = 'antigo'` (botão "Antigo"; padrão das suítes). Teste: `tests/e2e/e2e_manutencao_central.js`; medidas comuns em `tests/_central.js`.

## Inventário no computador — central com avisos (layout 2027, 01/01/2027)

`public/gn-inventario-central.js`, em cima da parte comum (`gn-central.js`). **É só layout**: cada linha da lista é o cartão do `renderPatrimonio` /
`renderInventario` (a função de sempre roda uma vez por setor, fora da tela, e os `.icard` são postos em ordem alfabética); a suíte compara letra por letra.

- Abre no Patrimônio, com todos os setores juntos, busca e chave de setor (como no celular). Setor que não está em `SETORES` vai no fim, não some.
- `+` e `−` não redesenham a lista: `saveData` é embrulhada e `contas()` acerta os números do alto e de cada setor.
- "+ Novo item" (cabeçalho) chama o `onFabClick` e aparece quando o `#fab` apareceria. Trocar de loja não muda de aba (`changeLojaAtiva` embrulhada).
- Direita: para confirmar, esperando outra loja, na manutenção, abaixo do mínimo, zerados e a data da última mudança de cada loja (lê só `loja,atualizado_em`).
- Comparativo: item e Total presos dos lados quando as 12 lojas não cabem.

Desliga: `gn_iv_pc = 'antigo'` (botão "Antigo"; padrão das suítes), < 1100 px, login. Teste: `tests/e2e/e2e_inventario_central.js`.

## Acertos pequenos no celular (desde 01/01/2027)

Lista aprovada pelo dono ("podemos seguir com o 5, dos pequenos ajustes"). Só o que se vê; nenhuma conta mudou.
- **Pedidos**: data de entrega sempre por `_dmEnt` (29/12, também no WhatsApp), nunca `${p.data_entrega}` direto. Catálogo sem etiqueta "null" e com os botões dentro da tela.
- **Gorjetas e Mestra › Mês** (`.rtbl`): nome preso à esquerda e Total à direita; as semanas correm no meio. Linha nova com fundo próprio: dar `--f` da mesma cor.
- **Check-list › Gestão › dia a dia** (`.ges-dias`): no celular somem o "R$" e os centavos de cada linha (`.ges-so`); o texto continua no HTML.
- **Avaliações › Ranking**: o React deste app não põe `px` em número; medida nova vai como texto ("12px").
- `medidas` em `tests/fixtures/metal_app.js`: conferência de tela no celular, com os dados da suíte de metal do app.

## 📒 Fichas de Pedidos e Lojas = a ficha oficial, só para ler (desde 02/01/2027)

Os dois apps editavam uma cópia antiga das fichas (`fichasCustom`) que nenhuma conta usa: quem corrigia ali achava que tinha mudado o custo.
`public/gn-fichas-ver.js` mostra a MESMA tela do Painel › DRE › 📒 Fichas (`gn-fichas.js`, baixado só ao abrir a aba), sem editar.
Custo e CMV só para mestre, compras e financeiro (`opts.semCusto` no gn-fichas.js para os outros). Corrigir é no Painel. Não recolocar formulário aqui.
Lojas › Gestão perdeu a auditoria e o de-para da cópia antiga. Dados antigos seguem no banco.
`gn_fichas_oficial = 'antigo'` traz de volta (padrão das suítes antigas). Teste: `e2e_fichas_oficial.js`.

## 🏪 Lojas sem as telas antigas (desde 02/01/2027)

`LJ_ENXUTO` (gn-lojas.html): Vendas, Contagem e Relatório somem também para o mestre (última venda lançada na semana de 29/06/2026,
última contagem na de 10/08/2026; `_fluxoAntigoVisivel()` é a porta única). "⚙️ Mínimos", o número "Alertas" e o filtro "Com alerta"
só aparecem em loja com mínimo manual preenchido (hoje nenhuma): o mínimo que vale é o 📉 Mínimo do Painel › Estoque. Não recolocar.
Dados no banco intactos. `gn_lj_enxuto = 'antigo'` traz de volta (padrão das suítes antigas). Teste: `e2e_lojas_enxuto.js`.

## 📅 Lojas: topo em duas linhas para quem troca de loja (desde 02/01/2027)

Até 640 px, mestre, compras e supervisão (`!lojaForcada`) têm o seletor de loja no topo e não cabia tudo numa linha: a data da semana saía
por cima das setas e o 🔄 ficava fora da tela. Classe `lj-duas-linhas` no `#header` (`render()`): loja e botões em cima, semana embaixo.
Quem é de uma loja só e as telas maiores não mudam. Teste: `e2e_lojas_cabecalho_mestre.js`.

## 🕘 Gorjetas: um histórico só (desde 02/01/2027)

`public/gn-gorjeta-historico.js`: Log e Auditoria viraram a aba **Histórico** (id `log`; `auditoria` redireciona). Importantes = `gn_comissoes_auditoria`;
Tudo soma as edições do aparelho, com a "Atualização" sem detalhe junta por pessoa, semana e dia. Quem só tinha uma das duas no cadastro vê só ela
(`ajustar()` mexe no `abasPermitidas` depois de lido). O que se grava não mudou. Falha de leitura avisa (antes parecia "nenhum registro").
`gn_gj_historico = 'antigo'` traz de volta (padrão das suítes antigas). Teste: `e2e_gorjeta_historico.js`.

## 🔧📦 Manutenção sem Gastos e Inventário sem abas vazias (desde 02/01/2027)

- Manutenção: `_mnEnxuto()` tira a aba **Gastos** (menu, fila, central, guia). `gn_manut_gastos` nunca teve registro; despesa da loja é no Caixa,
  vista no RH › Despesas. Tela, tabela e funções ficam. `gn_mn_enxuto = 'antigo'` traz de volta.
- Inventário: `_abaVazia(t)` esconde **Inventário** e **Marketing** na loja que não tem nada lançado neles (Marketing hoje só em Norte Shopping e Caxias);
  recebimento para confirmar nunca fica escondido; "Mostrar", no pé do Patrimônio, abre as duas. `gn_iv_enxuto = 'antigo'` traz de volta.
Padrão das suítes antigas = 'antigo'. Teste: `e2e_manut_inv_enxutos.js`.

## 📊 Check-list › Gestão sem o ano passado (desde 02/01/2027)

`_gestaoSemAno()` tira a comparação com o ano anterior (cartões, duas colunas da tabela, datas especiais) e nem baixa esses dias: ela mora na
Home › 📅 Ano × ano passado (`gn-ano-ano.js`), que compara os mesmos dias da semana; aqui era dia contra dia e os números brigavam. Semanal e relatório iguais.
Corrigido junto: duas cargas ao mesmo tempo dobravam a venda do mês (os mapas são zerados de novo depois da espera).
`gn_ck_gestao = 'antigo'` traz de volta (padrão das suítes antigas). Teste: `e2e_checklist_gestao_sem_ano.js`.

## ↻ Atualizar da Página Inicial e do Painel (desde 02/01/2027)

Pedido do dono: "era para puxar todas as informações sempre, 100%. Só que às vezes não acontece". O botão refazia só uma parte (para o gerente, nenhum
cartão) e voltava ao normal sem dizer se a internet falhou. Agora `public/gn-home-atualizar.js` recarrega a página e volta na mesma loja, aba, período e altura.
- Confere a internet antes: sem ela, nada muda na tela. No fim diz "Atualizado às HH:MM" ou quantas partes não vieram; nunca "atualizado" com falha.
- Pergunta se há coisa digitada, gravação no ar ou notas do Google lidas e não salvas (`perde`). Tela nova que guarda algo só na memória: pôr ali.
- Resposta guardada por minutos sai junto (`GUARDADOS`): cache novo de trava entra nessa lista. Nunca pôr fila ou rascunho nela.
- Não escrever no botão: no celular ele é só o ícone, e a palavra de volta cortava o nome da pessoa.
Teste: `e2e_home_atualizar.js`.

## ↻ Atualizar do Lojas e do Pedidos: não leu não é "nenhum" (desde 02/01/2027)

Sem internet, a leitura falhava calada e a tela dizia "nenhuma entrega", "nenhuma falta"; no Pedidos, a queda no meio zerava o pedido da semana na tela.
`public/gn-leitura.js` (`gnLeitura`): hora de cada leitura e o aviso "Não deu para atualizar" com Tentar de novo. A lista que já estava fica, com a hora dela.
- Lojas: chave = lista + loja (`_leuCh`). Trocar de loja limpa entregas e barris, e a resposta atrasada da loja anterior é jogada fora.
- Pedidos: tela que lê o banco abre com `_telaAbrir(chave, acao)` e usa `vale()` depois de cada espera (senão a resposta atrasada entra por cima de outra aba),
  `falhou()` e `pronta()`. A chave leva aba + filtros. supabase-js **não lança erro** de rede: sempre ler `error`, e `_fetchTodasPaginas` só avisa pelo `status`.
- `carregarItensPedido` devolve false e mantém o que estava (`_pid`). Confirmar fornecedor para se não conseguiu ler o pedido ou quem já foi confirmado.
Teste: `e2e_atualizar_lojas_pedidos.js`.

## ↻ Atualizar do RH, da Manutenção e do Caixa: não leu não é zero (desde 02/01/2027)

Sem internet, o RH mostrava R$ 0,00 e "sem dados", e caixa já conferido voltava em branco (finalizar gravava por cima). Mesmo `gn-leitura.js`.
- **RH**: aba que lê o banco entra em `RH_LEITURA` (quem lê, quem desenha, `par` = escolha da pessoa, `dados` = o que a leitura troca em `S`). Falhou: `S` volta
  inteiro e o aviso fica (`_rhAviso`). Recarregar é sempre `renderContent()`, nunca `carregarX(); renderX()`. Resposta do supabase-js passa por `_lido(r)`.
  Finalizar conferência relê o banco: outra pessoa conferiu antes = não grava.
- **Manutenção**: o 🔄 (`atualizarAgora`) relê também Visitas e Auditoria. Registro oficial ou lista de excluídos que falha = a carga inteira falha.
- **Caixa**: `S._naoLidos` = cancelamentos, transferências ou pratos refeitos que não vieram; o caixa abre, avisa e tenta sozinho. Enquanto isso não assina "dia sem…",
  não fecha nem manda relatório (`_cxLeuTudo`). Reabrir caixa sem ler a conferência do RH não passa (`_caixaJaConferido`).
Teste: `e2e_atualizar_rh_manut_caixa.js`.
