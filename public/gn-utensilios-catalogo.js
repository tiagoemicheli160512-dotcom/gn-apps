/* ── Catálogo de utensílios da rede ─────────────────────────────────────────────────────
   "Consegue levantar todos os itens já criados. E criar uma lista só do que já tem,
    unificando?" … "Pode fazer os utensílios e mergear" (05/12/2026)

   Montado com o que as 11 lojas já tinham no controle (382 linhas → 116 peças). Os nomes
   seguem a contagem oficial da Nova América (05/12/26) quando ela tinha a peça.

   Pra que serve: o Check-list (aba Utensílios) sugere estes nomes e traduz o apelido antigo
   (a = chaves que a peça tinha em alguma loja — "xote" vira "Copo de shot"). Peça fora desta
   lista e que a loja ainda não tem só a supervisão cria: sem essa trava o mesmo copo volta
   a ganhar três nomes em poucas semanas, e o Painel deixa de comparar loja com loja.

   ACRESCENTAR peça: uma linha nova, na categoria certa. MUDAR o nome de uma peça que já está
   em uso NÃO se faz só aqui: o saldo de cada loja é guardado pela chave do nome, então o
   nome antigo tem que ser renomeado nas lojas junto (e entrar em "a" desta linha). */
(function () {
  var C = [
    // Talheres
    { c: "Talheres", n: "Colher grande", a: ["colher sopa"] },
    { c: "Talheres", n: "Colher pequena" },
    { c: "Talheres", n: "Colher sobremesa", a: ["colher de sobremesa"] },
    { c: "Talheres", n: "Colher sobremesa executivo" },
    { c: "Talheres", n: "Faca", a: ["faca de mesa","faca refeicao","facas"] },
    { c: "Talheres", n: "Garfo", a: ["garfo de mesa","garfos"] },
    { c: "Talheres", n: "Garfo pequeno" },
    // Pratos
    { c: "Pratos", n: "Casquinha de siri", a: ["casquinha de sisi","prato casquinha de siri"] },
    { c: "Pratos", n: "Chapa reinado", a: ["chapa"] },
    { c: "Pratos", n: "Louça do acarajé", a: ["prato acaraje","prato do acaraje"] },
    { c: "Pratos", n: "Pires", a: ["pires cafe","piris"] },
    { c: "Pratos", n: "Prato churrasco" },
    { c: "Pratos", n: "Prato executivo", a: ["prato do executivo","pratos do executivo","pratos executivo"] },
    { c: "Pratos", n: "Prato quadrado grande", a: ["prato quadrados grandes"] },
    { c: "Pratos", n: "Prato quadrado petisco", a: ["prato quadrado pequeno","prato pequeno quadrado","prato quadrado sobremesa","prato quadrado sobremesa pequeno","prato sobremesa quadrado","prato quadrados pequenos"] },
    { c: "Pratos", n: "Prato retangular grande", a: ["prato retangular"] },
    { c: "Pratos", n: "Prato salão", a: ["prato de mesa","pratos salao","pratos de mesa","prato redondo grande","prato grande","pratos grande","prato refeicao."] },
    { c: "Pratos", n: "Prato sobremesa", a: ["prato de sobremesa","prato sobremesa.","prato pequeno sobremesa","prato pequeno","pratos pequenos","prato pequeno redondo","prato redondo pequeno","pratinho redondo pequeno"] },
    // Travessas e potes
    { c: "Travessas e potes", n: "Barquinha" },
    { c: "Travessas e potes", n: "Cumbuca arroz" },
    { c: "Travessas e potes", n: "Cumbuca de feijão média" },
    { c: "Travessas e potes", n: "Galheteiro", a: ["galheteiros"] },
    { c: "Travessas e potes", n: "Molheira" },
    { c: "Travessas e potes", n: "Pote de feijão P2", a: ["tigela branca de feijao p/2","pote branco p/2","guarnicao feijao p/2"] },
    { c: "Travessas e potes", n: "Pote de feijão P4", a: ["tigela branca de feijao p/4","pote branco p/4","guarnicao feijao p/4"] },
    { c: "Travessas e potes", n: "Pote de molho do gigante" },
    { c: "Travessas e potes", n: "Pote de plástico", a: ["potes de plastico"] },
    { c: "Travessas e potes", n: "Pote redondo marrom" },
    { c: "Travessas e potes", n: "Ramequinho de feijão do executivo", a: ["ramequim de feijao do executivo"] },
    { c: "Travessas e potes", n: "Ramequinho de molho", a: ["ramequim de molho","ramequinho molho"] },
    { c: "Travessas e potes", n: "Ramequinho grande" },
    { c: "Travessas e potes", n: "Ramequinho médio" },
    { c: "Travessas e potes", n: "Ramequinho para melado" },
    { c: "Travessas e potes", n: "Ramequinho vinagrete" },
    { c: "Travessas e potes", n: "Tigela grande" },
    { c: "Travessas e potes", n: "Tigela média" },
    { c: "Travessas e potes", n: "Tigela pequena" },
    { c: "Travessas e potes", n: "Travessa de baião P2", a: ["travessa baiao p/2","travessa de baiao pra 2","travessa para baiao - 2"] },
    { c: "Travessas e potes", n: "Travessa de baião P4", a: ["travessa baiao p/4","travessa de baiao pra 4","travessa para baiao - 4","travessa de baiao p 4","tigela de baiao p/4"] },
    { c: "Travessas e potes", n: "Travessa de barro grande", a: ["travessa barros grande"] },
    { c: "Travessas e potes", n: "Travessa de barro média", a: ["travessa barros media"] },
    { c: "Travessas e potes", n: "Travessa de barro pequena", a: ["travessa barro pequena"] },
    { c: "Travessas e potes", n: "Travessa de cuscuz" },
    { c: "Travessas e potes", n: "Travessa de sobremesa" },
    { c: "Travessas e potes", n: "Travessa do xique-xique", a: ["travessa do xique xique"] },
    { c: "Travessas e potes", n: "Travessa mandacaru", a: ["travessa marrom","travessa marrom."] },
    { c: "Travessas e potes", n: "Travessa misto P2", a: ["travessa misto p/2"] },
    { c: "Travessas e potes", n: "Travessa misto P4", a: ["travessa misto p/4"] },
    { c: "Travessas e potes", n: "Travessa retangular de arroz" },
    { c: "Travessas e potes", n: "Travessa retangular de batata", a: ["migue","travessa migue","guarnicao migue"] },
    // Copos e canecas
    { c: "Copos e canecas", n: "Caneca azul do queijo reinado", a: ["caneca azul p/ queijo reinado","caneca azul"] },
    { c: "Copos e canecas", n: "Caneca de chopp", a: ["caneca chopp"] },
    { c: "Copos e canecas", n: "Caneca vaca atolada" },
    { c: "Copos e canecas", n: "Copo americano", a: ["copo amaricano"] },
    { c: "Copos e canecas", n: "Copo de álcool da manteiga de garrafa", a: ["copo de colocar alcool pra manteiga de garrafa"] },
    { c: "Copos e canecas", n: "Copo de caipirinha", a: ["copo caipirinha","caipirinha","copo caipirinha/atolado"] },
    { c: "Copos e canecas", n: "Copo de cerveja", a: ["copo cerveja"] },
    { c: "Copos e canecas", n: "Copo de chopp", a: ["copo de chop","copo chopp"] },
    { c: "Copos e canecas", n: "Copo de shot", a: ["copo shot","copinho de shot","xote"] },
    { c: "Copos e canecas", n: "Copo de suco", a: ["copo suco","copo para suco"] },
    { c: "Copos e canecas", n: "Copo de suco grande", a: ["copo grande p/ suco."] },
    { c: "Copos e canecas", n: "Copo Ilhabela" },
    { c: "Copos e canecas", n: "Copo refrigerante", a: ["copo para agua e refri","copo para agua","copo de refrigerante","copo refri","copo pequeno refrig.","copa agua /refri"] },
    { c: "Copos e canecas", n: "Xícara de café", a: ["xicara para cafe","xicara cafe","xicara","chicara de cafe"] },
    // Taças
    { c: "Taças", n: "Taça da cocada", a: ["taca cocada","taca de cocada","taca sobremesa cocada"] },
    { c: "Taças", n: "Taça de champanhe", a: ["taca champanhe"] },
    { c: "Taças", n: "Taça de gin", a: ["taca gim"] },
    { c: "Taças", n: "Taça de vinho", a: ["taca vinho"] },
    { c: "Taças", n: "Taça sertanegin", a: ["taca sertanegin / flor de mandacaru"] },
    // Panelas
    { c: "Panelas", n: "Caldeireta", a: ["caldereta"] },
    { c: "Panelas", n: "Escorredor de arroz médio" },
    { c: "Panelas", n: "Forma de pudim grande" },
    { c: "Panelas", n: "Forma de pudim pequena" },
    { c: "Panelas", n: "Forma redonda" },
    { c: "Panelas", n: "Frigideira" },
    { c: "Panelas", n: "Panela de barro (nata) grande", a: ["panela barro g","panela barro grande nata"] },
    { c: "Panelas", n: "Panela de barro (nata) média", a: ["panela barro m","panela barro media nata"] },
    { c: "Panelas", n: "Panela de barro (nata) pequena", a: ["panela barro p","panela barro pequena nata"] },
    { c: "Panelas", n: "Panela de barro da feijoada", a: ["panela feijoada","panela fejoada"] },
    { c: "Panelas", n: "Panela grande de pressão" },
    { c: "Panelas", n: "Panela grande para torresmo" },
    { c: "Panelas", n: "Panela média para arroz" },
    { c: "Panelas", n: "Panela pergaminho grande", a: ["pergaminho grande"] },
    { c: "Panelas", n: "Panela pergaminho média", a: ["pergaminho medio"] },
    { c: "Panelas", n: "Panela pergaminho pequena", a: ["pergaminho pequeno","perganinho pequeno"] },
    { c: "Panelas", n: "Panelinha de alumínio grande", a: ["panelinha aluminio grande"] },
    { c: "Panelas", n: "Panelinha de alumínio média", a: ["panelinha aluminio media"] },
    { c: "Panelas", n: "Panelinha de alumínio pequena", a: ["panelinha pequena"] },
    // Cozinha e bar
    { c: "Cozinha e bar", n: "Bandeja de alumínio grande" },
    { c: "Cozinha e bar", n: "Bandeja de alumínio pequena" },
    { c: "Cozinha e bar", n: "Bandeja de garçom inox", a: ["bandeja garcom inox","bandeja inox garcom"] },
    { c: "Cozinha e bar", n: "Bandeja de garçom preta", a: ["bandeja preta garcom"] },
    { c: "Cozinha e bar", n: "Bandeja de plástico" },
    { c: "Cozinha e bar", n: "Colher bailarina" },
    { c: "Cozinha e bar", n: "Colher de mexer baião" },
    { c: "Cozinha e bar", n: "Colher escumadeira para arroz" },
    { c: "Cozinha e bar", n: "Concha" },
    { c: "Cozinha e bar", n: "Concha de arroz", a: ["concha arroz"] },
    { c: "Cozinha e bar", n: "Concha grande de cozinha", a: ["concha grande cozinha"] },
    { c: "Cozinha e bar", n: "Concha para feijoada", a: ["concha para nata/ feijoada"] },
    { c: "Cozinha e bar", n: "Coqueteleira", a: ["coqueteleiras"] },
    { c: "Cozinha e bar", n: "Espátula" },
    { c: "Cozinha e bar", n: "Espremedor de limão" },
    { c: "Cozinha e bar", n: "Facão" },
    { c: "Cozinha e bar", n: "Guardanapeira", a: ["quardanapeira"] },
    { c: "Cozinha e bar", n: "Lixeira grande" },
    { c: "Cozinha e bar", n: "Lixeira pequena" },
    { c: "Cozinha e bar", n: "Macerador de caipirinha" },
    { c: "Cozinha e bar", n: "Pazinha de sorvete", a: ["pazinha sorvete"] },
    { c: "Cozinha e bar", n: "Pegador", a: ["pegardor para carnes","pegagor"] },
    { c: "Cozinha e bar", n: "Pegador de gelo" },
    { c: "Cozinha e bar", n: "Porta-talheres", a: ["porta talheres"] },
    { c: "Cozinha e bar", n: "Tábua da chapa", a: ["tabuas grande chapa","tabua chapa","tabua para chapa","tauba chapa"] },
    { c: "Cozinha e bar", n: "Tábua de hambúrguer", a: ["tabua hamburguer","tabua para hamburguer"] },
    { c: "Cozinha e bar", n: "Tábua de pizza", a: ["tabua para pizza","madeira de servir pizza"] },
    { c: "Cozinha e bar", n: "Tábua para cozinha" },
  ];
  function chave(nome) {
    return String(nome == null ? "" : nome)
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);
  }
  var porChave = {}, porApelido = {};
  C.forEach(function (p) {
    porChave[chave(p.n)] = p;
    (p.a || []).forEach(function (a) { porApelido[a] = p; });
  });
  // Devolve a peça do catálogo para um nome digitado: { nome, chave, apelido } ou null.
  // apelido=true quando o que foi digitado é um nome antigo que a peça tinha em alguma loja.
  function resolver(nome) {
    var k = chave(nome);
    if (!k) return null;
    var p = porChave[k];
    if (p) return { nome: p.n, chave: k, apelido: false, categoria: p.c };
    p = porApelido[k];
    if (p) return { nome: p.n, chave: chave(p.n), apelido: true, categoria: p.c };
    return null;
  }
  window.gnUtensCatalogo = {
    pecas: C,
    nomes: function () { return C.map(function (p) { return p.n; }); },
    resolver: resolver,
    chave: chave
  };
})();
