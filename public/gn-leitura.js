/* gn-leitura.js: o que dizer quando uma lista NÃO foi lida (02/01/2027).
   Pedido do dono, depois do botão Atualizar da Página Inicial: no Lojas e no Pedidos a internet caía, a
   leitura falhava calada e a tela dizia "nenhuma entrega", "nenhuma falta". Vazio de quem não leu é "não sei".
   Só guarda a hora de cada leitura e escreve o aviso; quem lê e quem desenha continua sendo cada tela.
   Lojas: carregarEntregas, carregarNotasEntrega, carregarBarris, abrirConferenciaSync.
   Pedidos: _telaAbrir (Faltas, Histórico, Produção, Terceiros, Avarias, Carnes, Trios, Provisões, Entrega, Barris). */
(function () {
  'use strict';
  var L = {};
  function hora(d) { return (d || new Date()).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function de(ch) { return L[ch] || { em: null, falhou: false }; }
  function ok(ch) { L[ch] = { em: new Date(), falhou: false }; }
  function falhou(ch) { L[ch] = { em: de(ch).em, falhou: true }; }
  /* acao = o que o botão chama. em = hora da lista que continua na tela (sem ela, não há lista). */
  function html(em, acao) {
    return '<div class="gn-leitura-aviso" role="status" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;'
      + 'background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.45);border-radius:12px;padding:11px 12px;margin:10px 0">'
      + '<div style="flex:1;min-width:170px;font-size:13px;line-height:1.4"><b>⚠️ Não deu para atualizar.</b> '
      + (em ? 'Confira a internet. Esta lista é das ' + hora(em) + '.' : 'Confira a internet. Ainda não sei o que tem aqui.') + '</div>'
      + '<button type="button" onclick="' + acao + '" style="background:rgba(245,158,11,.22);border:1px solid rgba(245,158,11,.6);'
      + 'border-radius:9px;padding:9px 13px;font-size:13px;font-weight:800;color:inherit;cursor:pointer">Tentar de novo</button></div>';
  }
  function aviso(ch, acao) { var l = de(ch); return l.falhou ? html(l.em, acao) : ''; }
  window.gnLeitura = { hora: hora, de: de, ok: ok, falhou: falhou, lido: function (ch) { return !!de(ch).em; }, html: html, aviso: aviso };
})();
