# Vídeo do fechamento da semana

Vertical 1080×1920, narrado, com os números do Painel de Gestão. Só lê o banco. Nenhum nome de funcionário.
Quem manda para a equipe é o Tiago: o vídeo é entregue só para ele.

## Quando
- Segunda a partir das 17h, se as lojas já fecharam a semana. Senão, tenta às 20h.
- Terça de manhã é a última: sai mesmo faltando loja, dizendo quem e o quê.
- Loja fechou quando tem contagem final das 4 carnes, caixa fechado, venda e vendidos em todos os dias abertos, e
  couvert (ou "banda não veio") em todo dia com banda.

## Como
```
cd tools/video-semanal
export NODE_PATH=$(npm root -g):$(git rev-parse --show-toplevel)/node_modules
NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt node dados.js <pasta>/dados.json
# escrever <pasta>/recados.json (abaixo)
node gerar.js <pasta>/dados.json <pasta>/recados.json <pasta>/prev --so-imagens   # olhar as telas e o roteiro.txt
node gerar.js <pasta>/dados.json <pasta>/recados.json <pasta>/saida               # ~2 min
```
Precisa de `edge-tts` (`pip install edge-tts`), `ffmpeg` e do Playwright. A pasta de trabalho fica **fora** do repositório: ele é público e
não pode guardar número real.

`recados.json` é o que muda a cada semana: `abertura`, `comparacao`, `carnes`, `carnesFora` (motivo de quem ficou sem resultado),
`semana` (até 4, cada um com `tela` e `fala`) e `fecho`. Escrever olhando os dados, nunca copiar o da semana passada. Na fala, número por extenso.

## Conferir antes de entregar
- `falhas` e `erros` vazios; venda da rede = soma das lojas = soma dos dias (o `gerar.js` recusa se não bater ou se algo sair da tela).
- Olhar todas as telas e ler o roteiro inteiro. Loja sem resultado tem que dizer por quê.
- Dizer na entrega o que ficou de fora.

## Cenas (`ORDEM` em `gerar.js`)
capa, venda, comparação (só dias abertos nas duas semanas), metas, o que mais saiu, bandas, carnes, bloqueios, 10%, cancelamentos, notas,
destaques, recados. As contas são as funções das próprias abas (`_carnesRanking`, `_triosAgregar`, `_bloqRankingsDe`…): nada é recalculado aqui.

## Fechamento do mês e do trimestre (diretoria)

Só depois de o CMV, o DP e a água, gás e luz de **todos** os meses do período estarem no BI (o `dados-bi.js` para e diz o que falta).
1. `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt node dados-bi.js mes -1 <pasta>/dados.json` (ou `tri -1`; `-1` = o último que fechou).
2. Escrever `<pasta>/recados.json`: `abertura`, `venda`, `cmv`, `folha`, `luz`, `pessoas` (frases opcionais), `agir` (3 ou 4 itens `{tela, fala}`) e `fecho`. `folhaTela` = aviso escrito
   nas telas da folha (ex.: a parcela do 13º entrou neste mês: perguntar antes de dizer que a folha piorou).
3. `node gerar-bi.js <pasta>/dados.json <pasta>/recados.json <pasta>/video --so-imagens`, olhar cada tela e o `roteiro.txt`; depois sem o `--so-imagens`.

Trimestre é o da rede (dez–fev, mar–mai, jun–ago, set–nov). Mês contra mês é pela **semana típica**: o total engana quando um mês tem mais domingos.
Loja encerrada entra no total e fica fora dos rankings. Os números reais e os recados nunca entram no repositório.
