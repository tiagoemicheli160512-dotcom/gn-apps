/* ── AJUDA: o que aparece (02/01/2027, pedido do dono) ───────────────────────────────────
   APPS = os ícones. ASSUNTOS = um assunto por linha: os passos por escrito e, quando há, o vídeo curto.
   O "Guia completo" de cada app NÃO mora aqui: sai do próprio app no build (scripts/gn-ajuda-guias.js).

   Regras: nome do botão igual ao da tela; um passo por linha; nada de número de loja nem nome de funcionário.
   video: arquivo em /ajuda/ (com o .jpg da capa de mesmo nome). dur: segundos. dia: aparece em "Todo dia".
   Mudou a tela de um app? Procure o assunto aqui e confira os passos e o vídeo.
   Quem vê cada app: a mesma regra da grade da Home (permissão do cadastro), só para a lista ficar curta. */
(function (raiz) {
  'use strict';
  var GER = ['gerente', 'sub gerente', 'sub-gerente', 'subgerente', 'supervisor', 'mestre'];
  var APPS = [
    { id: 'inicio', nome: 'Página inicial', icone: '🏠', guia: true, url: 'gn-home.html', abrir: 'a página inicial', livre: true,
      sobre: 'Por aqui você entra em todos os apps e vê o que a loja precisa resolver hoje.' },
    { id: 'caixa', nome: 'Caixa', icone: '💵', guia: true, url: 'gn-caixa.html', perm: 'caixa', cargos: ['gerente', 'mestre', 'admin'],
      sobre: 'Abre o turno, lança recebidos e saídas e fecha o caixa do dia.' },
    { id: 'checklist', nome: 'Check-list', icone: '✅', guia: true, url: 'gn-checklist.html', perm: 'checklist',
      sobre: 'A rotina da loja: abertura, fechamento, vendidos, carnes, escala, banda e manutenção.' },
    { id: 'lojas', nome: 'Lojas', icone: '🏪', guia: true, url: 'gn-lojas.html', perm: 'lojas',
      sobre: 'O estoque da loja: pedido da semana, entrega, notas, avarias e transferências.' },
    { id: 'gorjetas', nome: 'Gorjetas', icone: '💰', guia: true, url: 'gn-comissoes.html', perm: 'comissoes',
      sobre: 'A gorjeta de cada dia, a presença da equipe e quanto cada um recebe na semana.' },
    { id: 'avaliacoes', nome: 'Avaliações', icone: '⭐', url: 'gn-avaliacoes.html', perm: 'avaliacoes',
      sobre: 'A avaliação de desempenho de cada pessoa da equipe.' },
    { id: 'rhloja', nome: 'RH da loja', icone: '👥', cargos: GER, soCargo: true, url: 'gn-home.html', abrir: 'a página inicial',
      sobre: 'Faltas, atestados, avaliações e elogios da equipe, pessoa por pessoa.' },
    { id: 'inventario', nome: 'Inventário', icone: '📦', url: 'gn-inventario.html', perm: 'inventario', cargos: ['gerente', 'supervisor', 'mestre', 'admin', 'administrador'],
      sobre: 'Os bens da loja: móveis, equipamentos e material de marketing, com transferência entre lojas.' },
    { id: 'painel', nome: 'Painel', icone: '📊', grupo: 'gestao', guia: true, url: 'gn-home.html', cargos: ['supervisor', 'mestre'], soCargo: true,
      sobre: 'A rede inteira: venda, avisos, travas e as abas de cada assunto.' },
    { id: 'pedidos', nome: 'Pedidos', icone: '🛒', grupo: 'gestao', guia: true, url: 'gn-pedidos.html', perm: 'pedidos',
      sobre: 'O pedido da semana de todas as lojas, por fornecedor.' },
    { id: 'manutencao', nome: 'Manutenção', icone: '🔧', grupo: 'gestao', guia: true, url: 'gn-manutencao.html', abrir: 'a Manutenção', perm: 'manutencao',
      sobre: 'Os chamados de conserto de cada loja, do pedido até a loja confirmar.' },
    { id: 'rh', nome: 'RH / Financeiro', icone: '🧾', grupo: 'gestao', guia: true, url: 'gn-rh.html', perm: 'rh',
      sobre: 'A conferência dos caixas e os números de pessoal de todas as lojas.' }
  ];
  function podeVer(a, sess) {
    if (!sess || a.livre) return !!a.livre || a.grupo !== 'gestao';      // sem login: só o que é das lojas
    var p = sess.permissoes || {}, cargo = String(sess.cargo || '').toLowerCase(), mestre = sess.loja === 'GERAL' || !!p.master;
    if (a.cargos && a.cargos.indexOf(cargo) >= 0) return true;
    if (a.soCargo) return false;
    return mestre ? p[a.perm] !== false : !!p[a.perm];
  }
  var ASSUNTOS = [
    { id: 'in-home', app: 'inicio', titulo: 'Conhecer a página inicial', video: 'in-home.mp4', dur: 46, busca: 'home menu hoje numeros equipe apps pendencias',
      passos: ['Comece por <b>Hoje</b>: é o que precisa de você. Toque na linha para resolver.', '<b>Números</b> mostra venda, meta do dia, cancelamento e as contas sem os 10%.', '<b>Equipe</b> mostra a escala de hoje, as visitas e as datas que vêm por aí.', '<b>Apps</b> tem todos os aplicativos. Toque no botão para abrir: não precisa entrar com a senha de novo.'],
      dica: 'Número vermelho é pendência esperando por você.' },
    { id: 'in-senha', app: 'inicio', titulo: 'Trocar a minha senha', busca: 'login senha chave vencida 90 dias',
      passos: ['Na página inicial, toque na chave <b>🔑</b>, no alto.', 'Confira o seu nome.', 'Digite a <b>nova senha</b>, com 6 caracteres ou mais, e repita em <b>Confirmar senha</b>.', 'Toque em <b>Salvar</b>.'],
      dica: 'A senha é só sua. Não passe para ninguém, porque o que for feito com ela fica no seu nome.' },
    { id: 'caixa-lancar', app: 'caixa', dia: true, titulo: 'Lançar recebidos e saídas', video: 'caixa-lancar.mp4', dur: 64, busca: 'recebido bandeira visa pix dinheiro despesa comprovante foto 10% sem dez',
      passos: ['Em <b>Recebido</b>, toque na forma de pagamento.', 'Digite o valor do comprovante e toque em <b>Lançar</b>. Um por um.', 'Errou? Em <b>Lançamentos</b>, apague no X vermelho e lance de novo.', 'Pagou algo com o dinheiro do caixa? Toque em <b>Saídas</b> e escolha a categoria.', 'Diga quem recebeu e o valor, e lance.', 'Toque na <b>câmera</b> da saída e fotografe o comprovante.', 'Mesa que não pagou os 10%: em <b>Sem 10%</b>, coloque garçom, mesa e valor da conta.'],
      dica: 'A internet caiu? Lance igual. O app guarda e envia depois.' },
    { id: 'caixa-fechar', app: 'caixa', dia: true, titulo: 'Fechar o caixa', video: 'caixa-fechar.mp4', dur: 85, busca: 'fechamento repique bandeira total sistema foto cancelamento transferencia',
      passos: ['Com o caixa aberto, toque em <b>Fechar</b>, no menu de baixo.', 'Veja quantas coisas faltam e toque em <b>Continuar</b>.', 'Digite o <b>Repique</b>. Não teve? Digite 0. Toque em <b>Próximo</b>.', 'Informe o <b>Rodízio</b> e a feijoada, se a loja serviu.',
        'Conte a gaveta e digite o <b>Valor em caixa</b>.', 'Digite o <b>Total do sistema</b>.', 'Toque em <b>Tirar Foto</b> e fotografe o fechamento do sistema.', 'Em <b>Sistema por bandeira</b>, copie o valor de cada uma. Zero também vale.',
        'Responda <b>Cancelamentos</b> e <b>Transferências de mesa</b>: não houve, a gerência assina; houve, lance com a foto.', 'Com tudo pronto, toque em <b>Marcar caixa como FECHADO</b>.'],
      dica: 'Toda saída precisa da foto do comprovante. Sem ela, o caixa não fecha.' },
    { id: 'chk-rotina', app: 'checklist', dia: true, titulo: 'A rotina do dia', video: 'chk-rotina.mp4', dur: 55, busca: 'abertura fechamento checklist validade problema foto item',
      passos: ['O Check-list abre em <b>Hoje</b>, com o que ainda falta. Toque em <b>Rotina</b>.', 'A Rotina tem três partes: <b>Abertura</b>, <b>Check-list</b> e <b>Fechamento</b>.', 'Conferiu? Toque no círculo do item. Salva sozinho.', 'Achou problema? Toque nos <b>três pontinhos</b>, em <b>Problema</b>, e escreva o que houve.', 'Item de validade só fecha com a <b>foto</b> do setor e a <b>lista</b> de produtos.', 'À noite, faça o <b>Fechamento</b> do mesmo jeito.'],
      dica: 'Marque na hora em que conferir, e não tudo no fim do dia.' },
    { id: 'chk-vendidos', app: 'checklist', dia: true, titulo: 'Lançar os vendidos', video: 'chk-vendidos.mp4', dur: 60, busca: 'pratos vendidos relatorio delivery ifood 99 carne coca chopp 11h',
      passos: ['Toque em <b>Operação</b> e em <b>Vendidos</b>.', 'No dia que está pendente, toque em <b>Lançar</b>.', 'Copie a quantidade de cada item: <b>salão</b> na primeira coluna, <b>delivery</b> (iFood e 99 juntos) na segunda.', 'Lista grande? Escreva o nome na <b>busca</b>. O que já foi digitado continua guardado.', 'Confira o total de carne, Coca e chopp, e toque em <b>Assinar</b>.', 'Gerente ou sub coloca nome e senha, e toca em <b>Confirmar</b>.'],
      dica: 'É todo dia, até as 11h. Em branco conta como zero.' },
    { id: 'chk-escala', app: 'checklist', dia: true, titulo: 'Escala, folga e falta', video: 'chk-escala.mp4', dur: 44, busca: 'equipe ferias atestado horario semana quem trabalha hoje',
      passos: ['Toque em <b>Equipe</b>, no menu de baixo, e no botão <b>Equipe</b>.', 'Cada pessoa tem um quadradinho por dia. Toque no nome.', 'Toque no dia e escolha: folga, falta, atestado, férias. Salva sozinho.', 'Para ver quem trabalha, volte e toque em <b>Escala</b>.', 'Em <b>Semanal</b> aparece a semana inteira de todo mundo.'],
      dica: 'A gorjeta da semana usa esta mesma escala. Marque a falta no mesmo dia.' },
    { id: 'chk-folgas', app: 'checklist', titulo: 'Confirmar folgas de domingo', video: 'chk-folgas.mp4', dur: 51, busca: 'folga domingo trava obrigatoria troca autorizacao 5h',
      passos: ['No domingo, a partir das 5h, a tela abre sozinha com o número de trocas que faltam.', 'Cada cartão diz de que dia tirar a folga e para que dia passar.', 'Está de acordo? Toque em <b>Fazer esta troca</b>. Uma por uma.', 'Outro dia fica melhor? Toque em <b>Escolher outro dia</b>.', 'A pessoa precisa trabalhar no domingo? A supervisão autoriza com a senha.', 'Chegou em zero? Toque em <b>Confirmar folgas</b>, com nome e senha de gerente ou sub.'],
      dica: 'Uma pessoa confirma e libera para toda a gerência. Depois, avise a equipe da folga nova.' },
    { id: 'chk-utensilios', app: 'checklist', titulo: 'Quebrou ou sumiu uma peça', video: 'chk-utensilios.mp4', dur: 44, busca: 'copo prato louca quebra perda saldo contar reposicao',
      passos: ['Toque em <b>Operação</b> e em <b>Utensílios</b>.', 'Toque em <b>Quebrou</b>. Serve também para peça que sumiu.', 'Escolha a peça e a quantidade.', 'Diga o <b>motivo</b> e <b>onde</b> foi.', 'Toque em <b>Registrar quebra</b>. Desconta do saldo sozinho.', 'Chegou peça nova? <b>Chegou</b>. Fez contagem? <b>Contar</b>.'],
      dica: 'Semana sem nenhuma quebra? A gerência confirma isso no app.' },
    { id: 'chk-conserto', app: 'checklist', titulo: 'Pedir um conserto', video: 'chk-conserto.mp4', dur: 43, busca: 'manutencao chamado quebrado ar porta freezer urgente foto',
      passos: ['Toque em <b>Operação</b> e em <b>Manutenção</b>.', 'Toque em <b>Registrar</b>.', 'Escreva <b>o que aconteceu e onde</b>, com pelo menos 10 letras.', 'Confira setor, tipo e prioridade. <b>Urgente</b> só quando atrapalha a loja de funcionar.', 'Mande uma foto, se puder, e toque em <b>Salvar problema</b>.', 'Consertaram? Toque em <b>Resolver</b>.'],
      dica: 'Copo ou prato quebrado não é aqui: é em Utensílios.' },
    { id: 'lj-contagem', app: 'lojas', titulo: 'Contar o estoque', video: 'lj-contagem.mp4', dur: 52, busca: 'contagem pedido segunda zero caixa avulso finalizar compras lista',
      passos: ['Em <b>Pedido</b>, toque em <b>Contar em lista</b>.', 'Digite quanto tem de cada produto. A linha fica verde quando está contada.', 'Acabou? Toque em <b>Zero</b>. Não deixe em branco.', 'Produto de caixa tem dois campos: <b>caixas fechadas</b> e <b>unidades soltas</b>.', 'Toque em <b>Próxima categoria</b> e vá até o fim.', 'Volte ao Pedido e toque em <b>Finalizar</b>.'],
      dica: 'Só depois de Finalizar o Compras recebe a contagem.' },
    { id: 'lj-entrega', app: 'lojas', dia: true, titulo: 'Receber a mercadoria', video: 'lj-entrega.mp4', dur: 58, busca: 'entrega fornecedor nota valor parcial recebimento balanca',
      passos: ['Toque em <b>Entrega</b>. A bolinha avisa que tem mercadoria para receber.', 'Toque no fornecedor que chegou.', 'Pese e conte. Veio diferente? Corrija a quantidade e o preço, como estão na nota.', 'Veio só uma parte? Marque <b>Entrega parcial</b>.', 'Toque em <b>Confirmar recebimento</b>.', 'Digite o <b>número</b> e o <b>valor</b> da nota e toque em <b>Salvar e confirmar</b>.'],
      dica: 'Depois, lance a nota em Mais › Entradas, para entrar no estoque.' },
    { id: 'lj-sem-nota', app: 'lojas', titulo: 'Chegou sem nota fiscal', video: 'lj-sem-nota.mp4', dur: 51, busca: 'sem nota entradas estoque numero em branco motivo boleto',
      passos: ['Em <b>Entrega</b>, confira a quantidade e toque em <b>Confirmar recebimento</b>.', 'Marque <b>Chegou sem nota fiscal</b>, escolha o motivo e confirme.', 'Vá em <b>Mais</b> e em <b>Entradas</b>.', 'Coloque a data, o fornecedor e o vencimento. Deixe o <b>número em branco</b>.', 'Lance o item e toque em <b>Salvar nota fiscal</b>.', 'A nota chegou depois? No mesmo lançamento, toque em <b>Colocar o número da nota</b>.'],
      dica: 'Não lance de novo quando a nota chegar: isso dobra o estoque.' },
    { id: 'lj-numero', app: 'lojas', titulo: 'Corrigir o número da nota', video: 'lj-numero.mp4', dur: 46, busca: 'numero nota errado corrigir colocar entradas senha',
      passos: ['Vá em <b>Mais</b> e em <b>Entradas</b>.', 'Ache a nota. Toque em <b>Corrigir número</b> ou em <b>Colocar o número da nota</b>.', 'Marque os itens desta nota e veja se a soma bate com o papel.', 'Digite o número como está impresso e toque em <b>Salvar número</b>.', 'Gerente ou sub confirma com nome e senha.'],
      dica: 'Muda só o número. Quantidade, valor e estoque ficam iguais.' },
    { id: 'gj-semana', app: 'gorjetas', titulo: 'A gorjeta da semana', video: 'gj-semana.mp4', dur: 50, busca: 'bruto rateio pool falta cota whatsapp comissao',
      passos: ['Em <b>Caixa</b>, confira o bruto de cada dia. Ponto vermelho é dia sem valor.', 'Em <b>Equipe</b>, veja a conta até o líquido e quanto cada um recebe. Toque no nome para ver os dias.', 'Uma falta corta a cota pela metade. Duas faltas zeram.', 'Em <b>Pool</b>, decida se a sobra é distribuída ou guardada.', 'Ficou dinheiro guardado da semana passada? O app pergunta se ele <b>vai para a equipe</b> ou se <b>foi usado</b>.', 'Em <b>Mais</b> › <b>WhatsApp</b>, o texto para a equipe sai pronto.'],
      dica: 'Falta e folga se corrigem no Check-list, em Equipe.' },
    { id: 'av-equipe', app: 'avaliacoes', titulo: 'Avaliar a equipe', video: 'av-equipe.mp4', dur: 58, busca: 'avaliacao desempenho nota 90 dias prazo autoavaliacao',
      passos: ['O alto mostra quantas pessoas estão em dia e o prazo.', 'Ao lado do nome, toque em <b>Avaliar</b>.', 'Escolha o cargo, escreva quem avalia e toque em <b>Começar</b>.', 'Em cada pergunta, toque na frase que mais parece com a pessoa.', 'Na <b>autoavaliação</b>, quem responde é o funcionário. Dá para pular.', 'Escreva o que ficou combinado e toque em <b>Finalizar</b>.'],
      dica: 'Cada avaliação vale por 90 dias. Parou no meio? O que foi respondido fica guardado.' },
    { id: 'rh-registrar', app: 'rhloja', titulo: 'Registrar conversa, atraso ou elogio', video: 'rh-registrar.mp4', dur: 45, busca: 'ocorrencia advertencia falta atestado elogio ficha funcionario',
      passos: ['Na página inicial, em <b>Apps</b>, toque em <b>RH da loja</b>.', 'No alto está quem pede atenção nas últimas 8 semanas, e por quê.', 'Ao lado do nome, toque em <b>Registrar</b> e escolha o tipo.', 'Escreva o que aconteceu e o que foi combinado.', 'Toque em <b>Salvar</b>. Fica na ficha da pessoa, com data e seu nome.'],
      dica: 'Nunca escreva motivo de saúde. E registre os elogios também.' },
    { id: 'iv-patrimonio', app: 'inventario', titulo: 'Conferir os bens da loja', busca: 'patrimonio item quantidade transferir mesa cadeira freezer',
      passos: ['O app abre no <b>Patrimônio</b>, com um item por linha. Use a busca para achar.', 'Toque no item para abrir.', 'Mudou a quantidade? Use <b>−</b> e <b>+</b>, e toque em <b>Pronto</b>.', 'Foi para outra loja? Toque em <b>Transferir</b> e escolha o destino.', 'Foi para o conserto? Toque em <b>Manutenção</b>.', 'Não está na lista? Toque em <b>+ Novo item</b>.'],
      dica: 'No computador é igual: um item por linha, com a busca no alto.' },
    { id: 'pd-pedido', app: 'pedidos', titulo: 'O pedido da semana', video: 'pd-pedido.mp4', dur: 49, busca: 'compras fornecedor confirmar provisao quantidade reverter',
      passos: ['Em <b>Pedido</b>, confira a região e a semana.', 'Escolha a loja, ou toque em <b>Todos</b> para ver lado a lado.', 'Digite a quantidade de cada produto. O rascunho salva sozinho.', 'Abra a aba com o seu nome e toque em <b>Confirmar</b>.', 'Deixe marcado só quem vai ser confirmado agora e toque em <b>Confirmar Selecionados</b>.', 'Em <b>Provisões</b>, veja o que cada loja vai receber e mande o texto ao fornecedor.'],
      dica: 'Enquanto não confirmar, é só rascunho: o pedido não sai.' },
    { id: 'mn-chamado', app: 'manutencao', titulo: 'Acompanhar os chamados', video: 'mn-chamado.mp4', dur: 44, busca: 'conserto urgente prazo andamento resolvido',
      passos: ['O número grande mostra quantos chamados esperam, quantos são urgentes e quantos passaram do prazo.', 'Urgente vem primeiro. À direita, há quantos dias está aberto.', 'Quer ver só um tipo? Toque no botão dele. <b>Todos</b> volta.', 'Toque no chamado. Alguém já está cuidando? <b>Em andamento</b>.', 'Consertou? <b>Resolvido</b>, duas vezes, porque a foto é apagada.'],
      dica: 'Só marque como resolvido depois de ver pronto.' }
  ];
  raiz.gnAjuda = { apps: APPS, assuntos: ASSUNTOS, podeVer: podeVer };
})(window);
