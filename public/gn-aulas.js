/* ── Aulas curtas (12/12/2026) ───────────────────────────────────────────────────────────
   "Quero dar dicas diárias de onde agir na loja… e ter umas aulas de como melhorar. Até sobre
   atendimento, no caso da perda de 10%." — pedido do dono. Fase 1: seis aulas de atendimento
   e salão, ligadas ao "🎯 Foco de hoje" da Home (gn-foco-dia.js).

   Cada aula cabe em 2 minutos no celular: algumas telas curtas e uma pergunta no fim. O texto
   mora aqui, no código, e não no banco: aula não muda todo dia, e assim nenhuma tabela nova
   fica aberta à chave pública só por causa delas.

   Regras do texto (pra quem for acrescentar aula):
   - frase curta, palavra do dia a dia, nada de "KPI", "ticket médio", "upsell";
   - o que fazer, em passos que dá pra seguir no turno de hoje;
   - nenhum número inventado ("pesquisas mostram que…"): o número que importa é o da própria
     loja, e esse quem mostra é o Foco de hoje;
   - a pergunta do fim tem uma resposta certa e o porquê de cada opção.                      */
(function (root) {
  'use strict';

  const AULAS = [
    {
      id: 'chegada',
      titulo: 'Os 3 primeiros minutos na mesa',
      temas: ['s10', 'venda'],
      telas: [
        { titulo: 'Por que importa',
          texto: 'A mesa decide nos primeiros minutos se vai gostar do atendimento. Quem foi bem recebido tem mais paciência quando algo demora, reclama menos e paga os 10% sem pensar duas vezes.' },
        { titulo: 'Como fazer',
          itens: [
            'Cumprimente a mesa em até 1 minuto, mesmo que não dê para atender agora: "Boa noite! Já venho atender vocês."',
            'Entregue o cardápio e ofereça a bebida já na primeira visita.',
            'Diga o seu nome. O cliente lembra de quem cuidou dele.',
          ] },
        { titulo: 'Erros comuns',
          itens: [
            'Deixar a mesa esperando sem nem um olhar.',
            'Perguntar "já escolheram?" antes de entregar o cardápio.',
            'Atender olhando para o celular ou para outra mesa.',
          ] },
      ],
      pergunta: {
        texto: 'Uma mesa acabou de sentar e você está ocupado com outra. O que fazer?',
        opcoes: [
          { t: 'Terminar a outra mesa e só depois ir lá.', certo: false,
            porque: 'A mesa nova fica sem saber se foi vista. Um minuto sem ninguém parece muito mais.' },
          { t: 'Passar na mesa, cumprimentar e avisar que já volta.', certo: true,
            porque: 'Isso. Dez segundos bastam para a mesa saber que está sendo cuidada.' },
          { t: 'Pedir para outro garçom ir, sem avisar a mesa.', certo: false,
            porque: 'Pode funcionar, mas a mesa continua sem retorno até alguém chegar. Avise primeiro.' },
        ],
      },
    },
    {
      id: 'dez',
      titulo: 'Como apresentar os 10%',
      temas: ['s10'],
      telas: [
        { titulo: 'Por que importa',
          texto: 'Os 10% são opcionais para o cliente. Ele paga quando sente que foi bem atendido e quando a conta chega com naturalidade. Cada mesa que sai sem os 10% é dinheiro a menos na comissão da equipe.' },
        { titulo: 'Como fazer',
          itens: [
            'Traga a conta já com os 10%, que é o padrão da casa.',
            'Confira a conta antes de levar. Conta errada é o caminho mais curto para o cliente tirar os 10%.',
            'Entregue na mão e diga o total com calma.',
          ] },
        { titulo: 'O que dizer',
          itens: [
            'Se perguntarem: "A conta já vem com os 10% de serviço, que vão para a equipe. Fiquem à vontade."',
            'Nunca pergunte "o senhor quer pagar os 10%?". A pergunta convida o não.',
            'Nunca diga que é obrigatório. Não é, e o cliente sabe.',
          ] },
        { titulo: 'Quando o cliente recusa',
          texto: 'Tire sem discutir e agradeça. Pergunte com sinceridade se algo não foi bom e conte o motivo para o gerente: é assim que a loja aprende. Depois, lance a nota sem 10% no caixa, com a mesa e o seu nome.' },
      ],
      pergunta: {
        texto: 'O cliente diz que não vai pagar os 10%. O que fazer?',
        opcoes: [
          { t: 'Insistir, dizendo que é obrigatório.', certo: false,
            porque: 'Não é obrigatório. Insistir só deixa a última lembrança da visita ruim.' },
          { t: 'Tirar, agradecer e perguntar se algo não foi bom.', certo: true,
            porque: 'Isso. A resposta dele mostra o que corrigir, e a mesa sai sem constrangimento.' },
          { t: 'Tirar e reclamar com o colega perto da mesa.', certo: false,
            porque: 'O cliente percebe. Ele não volta, e conta para os outros.' },
        ],
      },
    },
    {
      id: 'reclamacao',
      titulo: 'Reclamação: resolver antes da conta',
      temas: ['s10', 'cancel'],
      telas: [
        { titulo: 'Por que importa',
          texto: 'Cliente que reclama e é bem atendido costuma voltar. Quem sai calado e insatisfeito tira os 10%, não volta e ainda fala mal. Resolver na hora sai muito mais barato do que resolver na conta.' },
        { titulo: 'Como fazer',
          itens: [
            'Ouça até o fim, sem interromper e sem se justificar.',
            'Peça desculpas pelo problema, sem culpar a cozinha nem o colega.',
            'Ofereça uma solução concreta: trocar, refazer ou chamar o gerente.',
            'Volte na mesa depois para conferir se ficou tudo certo.',
          ] },
        { titulo: 'Quando chamar o gerente',
          itens: [
            'Prato devolvido.',
            'Cliente irritado ou falando alto.',
            'Qualquer cortesia ou desconto: quem decide é o gerente.',
          ] },
      ],
      pergunta: {
        texto: 'O cliente diz que a carne chegou fria. Qual a primeira coisa a fazer?',
        opcoes: [
          { t: 'Explicar que a cozinha está cheia hoje.', certo: false,
            porque: 'O cliente não quer saber o motivo. Ele quer a carne quente.' },
          { t: 'Pedir desculpas e oferecer trocar na hora.', certo: true,
            porque: 'Isso. Desculpa e solução juntas, e depois volte na mesa para conferir.' },
          { t: 'Dizer que vai ver e não voltar mais.', certo: false,
            porque: 'Esse é o caminho mais certo para a mesa sair sem os 10%.' },
        ],
      },
    },
    {
      id: 'espera',
      titulo: 'Tempo de espera: avisar e voltar na mesa',
      temas: ['cancel', 's10'],
      telas: [
        { titulo: 'Por que importa',
          texto: 'Boa parte do "cliente desistiu" é espera sem aviso. O cliente aceita esperar quando sabe quanto vai demorar. O que irrita é não saber.' },
        { titulo: 'Como fazer',
          itens: [
            'Ao anotar, diga o tempo dos pratos que demoram mais: "Esse leva uns 25 minutos."',
            'Ofereça uma entrada ou uma bebida para a espera.',
            'Se passar do tempo que você disse, vá até a mesa antes de o cliente chamar e explique o que está acontecendo.',
          ] },
        { titulo: 'Erros comuns',
          itens: [
            'Dizer "já está saindo" sem saber.',
            'Evitar olhar para a mesa que está esperando.',
            'Deixar o cliente descobrir sozinho que o prato acabou.',
          ] },
        { titulo: 'Para o gerente',
          texto: 'No horário de pico, deixe uma pessoa de olho na saída dos pratos. Quando um prato passar do tempo, ela avisa o garçom da mesa.' },
      ],
      pergunta: {
        texto: 'O prato passou 10 minutos do tempo que você disse. O que fazer?',
        opcoes: [
          { t: 'Esperar o cliente chamar.', certo: false,
            porque: 'Quando ele chamar, já vai estar irritado. Chegue antes.' },
          { t: 'Ir até a mesa, explicar e dar uma nova previsão.', certo: true,
            porque: 'Isso. Informação acalma, e a mesa sente que alguém está cuidando dela.' },
          { t: 'Dizer que já está saindo, mesmo sem saber.', certo: false,
            porque: 'Se não sair, a próxima promessa já não vale nada.' },
        ],
      },
    },
    {
      id: 'sugestiva',
      titulo: 'Venda sugestiva',
      temas: ['venda'],
      telas: [
        { titulo: 'Por que importa',
          texto: 'Oferecer a coisa certa na hora certa aumenta a conta sem empurrar nada. E conta maior também quer dizer mais 10% para a equipe.' },
        { titulo: 'Como fazer',
          itens: [
            'Sugira um item, em vez de perguntar "mais alguma coisa?".',
            'Escolha a hora: bebida ao sentar, entrada enquanto escolhem, sobremesa e café ao recolher os pratos.',
            'Fale do que você conhece e gosta. Sugestão sincera vende mais.',
          ] },
        { titulo: 'Frases que funcionam',
          itens: [
            '"Enquanto vocês escolhem, que tal uma porção de pastel?"',
            '"Mais um chopp gelado?", quando o copo estiver no fim.',
            '"Para fechar, o pudim de hoje está muito bom."',
          ] },
        { titulo: 'O limite',
          texto: 'Um "não, obrigado" encerra a sugestão. Insistir estraga a visita e custa os 10%.' },
      ],
      pergunta: {
        texto: 'Qual frase vende mais sobremesa?',
        opcoes: [
          { t: '"Vai querer sobremesa?"', certo: false,
            porque: 'Pergunta solta é fácil de responder com um não.' },
          { t: '"O pudim de hoje está muito bom, querem experimentar?"', certo: true,
            porque: 'Isso. Um item só, com um motivo para pedir.' },
          { t: 'Não falar nada e esperar o cliente pedir.', certo: false,
            porque: 'Muita gente quer sobremesa e só pede se alguém lembrar.' },
        ],
      },
    },
    {
      id: 'pedido',
      titulo: 'Pedido certo e produto em falta',
      temas: ['cancel'],
      telas: [
        { titulo: 'Por que importa',
          texto: 'Erro de lançamento, troca de pedido e produto em falta viram cancelamento, prato parado e cliente irritado. Quase sempre dá para evitar antes de lançar.' },
        { titulo: 'Antes de abrir',
          texto: 'Na reunião antes do turno, o gerente diz o que está em falta e o que está acabando. Assim todos avisam o cliente antes do pedido, e não depois que a cozinha devolve.' },
        { titulo: 'Na mesa',
          itens: [
            'Confirme os detalhes: ponto da carne, acompanhamento, inteira ou meia.',
            'Repita o pedido para o cliente antes de lançar.',
            'Confira a mesa e os itens na tela antes de enviar.',
          ] },
        { titulo: 'Se precisar cancelar',
          texto: 'Escolha o motivo de verdade. É com o motivo que a loja descobre o que corrigir. "Outro" sem explicação não ensina nada.' },
      ],
      pergunta: {
        texto: 'Qual o melhor momento para avisar que um prato acabou?',
        opcoes: [
          { t: 'Quando a cozinha devolver o pedido.', certo: false,
            porque: 'Aí o cliente já escolheu, esperou e vai ter que escolher de novo.' },
          { t: 'Ao entregar o cardápio, antes do pedido.', certo: true,
            porque: 'Isso. O cliente escolhe uma vez só e ninguém precisa cancelar nada.' },
          { t: 'Só se o cliente pedir aquele prato.', certo: false,
            porque: 'Funciona às vezes, mas quem já tinha decidido pelo prato fica frustrado.' },
        ],
      },
    },
  ];

  const porId = {};
  AULAS.forEach(a => { porId[a.id] = a; });

  root.gnAulas = { lista: AULAS, porId };
})(typeof window !== 'undefined' ? window : globalThis);
