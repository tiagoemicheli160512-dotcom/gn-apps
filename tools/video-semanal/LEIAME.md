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
