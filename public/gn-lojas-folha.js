/* ── Lojas: a informação abre por cima, com voltar ───────────────────────────────────────
   Pedido do Tiago (26/12/2026), depois da Home, do Painel, do RH, da Manutenção, dos Pedidos, do
   Check-list e do Gorjetas. A folha é a comum (gn-folha.js); aqui só o que abre nela, no celular:
     • Entrega: o fornecedor a confirmar e o fornecedor já recebido;  • Notas: os itens da nota;
     • cada parte do Guia.
   As janelas que já abriam por cima, a contagem em lista e o "Mais" fecham com o voltar do celular,
   pelo mesmo caminho do Cancelar de cada uma. A da nota em XML pergunta antes (tem trabalho dentro).
   As telas de trava, a contagem de carne obrigatória e o login não entram: o voltar não fecha trava.
   Desliga: gn_lj_folha = 'antigo' (padrão das suítes). Teste: tests/e2e/e2e_lojas_folha.js. */
(function () {
  'use strict';
  if (!window.gnFolha) return;
  var txt = gnFolha.txt;
  function id(i) { return document.getElementById(i); }
  function iniciar() {
    if (window.gnLojasFolha) return;
    // O corpo do fornecedor já está no HTML: abrir é só a classe, sem redesenhar.
    var forn = {
      vale: function (k, c) { return !c.classList.contains('aberto'); },
      por: function (k, v, c) { if (v) _epGruposAbertos.add(k); else _epGruposAbertos.delete(k); if (c) c.classList.toggle('aberto', v); },
      tit: function (c) { return [txt(c.querySelector('.ep-grupo-nome')), [].map.call(c.querySelectorAll('.rf-cab .ep-badges > span'), txt).join(' · ')]; }
    };
    var F = window.gnLojasFolha = gnFolha.ligar({
      id: 'lj-folha', chave: 'gn_lj_folha', raiz: '#content', z: 45,   // abaixo das janelas do app (de 50 para cima)
      cores: { bg: 'var(--s1)', card: 'var(--s2)', borda: 'var(--b2)', txt: 'var(--t1)', mut: 'var(--t2)' },
      vista: function () { return tab + '|' + loja; },
      desenhos: ['render'],
      toques: [['toggleEpGrupo', function (k) { return /^ep_hist_/.test(k) ? 'hist' : 'forn'; }], ['toggleNotaEntrega', 'nota']],
      tipos: {
        forn: forn, hist: forn,
        nota: {
          vale: function (k) { return !_epNotasAbertas.has(k); },
          por: function (k, v) { if (v) _epNotasAbertas.add(k); else _epNotasAbertas.delete(k); }, refaz: function () { render(); },
          tit: function (c) { return [txt(c.querySelector('.nt-num')), txt(c.querySelector('.nt-forn')) + ' · ' + txt(c.querySelector('.nt-val'))]; }
        },
        guia: { tit: function (c) { return [txt(c.querySelector('summary')).replace(/^\d+\s*/, ''), 'Guia do app']; } }
      },
      css: '#lj-folha .gav > [data-rf]{border:0!important;border-radius:0!important;background:none!important;overflow:visible!important;box-shadow:none!important}' +
        '#lj-folha .gav > [data-rf] > .rf-det{padding-left:0!important;padding-right:0!important;background:none}' +
        '.rf-lugar .nt-seta{transform:rotate(180deg)}.ep-nota-folha{display:none}#lj-folha .ep-nota-folha{display:block;padding:0 0 8px}'
    });
    // Janelas criadas no <body>: o voltar faz o que o Cancelar delas faz.
    function tirar(i) { return function () { var e = id(i); if (e) e.remove(); }; }
    ['modalMinimos', 'modalContatos', 'modalMapa', 'modalFator', 'modalRevForn', 'modalEntregaCarneNF', 'modalNovoProduto', 'confSyncModal', '_relValorModal',
      '_relEstVigModal', 'avisoZeradosHortiModal', '_pedidoPreviaModal', 'avarAssinaModal', 'modalFinalizarBarril', 'modalEditarValidadeBarril', 'modalNotaEntrega',
      'modalBarrilValidade', 'modalChegadaEntrega', 'modalNotaRepetida', 'modalTrocaForn', 'modalNfNumero'].forEach(function (i) { gnFolha.avulsa(i, tirar(i), F.ligado); });
    gnFolha.avulsa('modalConfBarris', function () { tirar('modalConfBarris')(); render(); }, F.ligado);
    gnFolha.avulsa('modalBarrisResposta', function () { _barrisRespAdiar(); }, F.ligado);
    gnFolha.avulsa('modalQRScan', function () { fecharScanQR(); }, F.ligado);
    if (window.gnNotaFoto) gnFolha.avulsa('nf-zoom', gnNotaFoto.fecharZoom, F.ligado);
    if (window.gnCompraFora) gnFolha.avulsa('modalCompraFora', gnCompraFora.fechar, F.ligado);
    gnFolha.avulsa('gnl', function () { gnContagemLista.fechar(); }, F.ligado);
    gnFolha.avulsa('modalMatchNF', function () { if (confirm('Sair sem lançar esta nota?\n\nO que você ligou nesta tela se perde.')) tirar('modalMatchNF')(); }, F.ligado);
    // Janelas fixas do HTML.
    var estilo = function (i, fechar) { var e = id(i); if (e) gnFolha.janela(i, e, function () { return e.style.display !== 'none'; }, fechar, F.ligado); };
    estilo('masterLockModal', function () { fecharMasterModal(); });
    estilo('correcaoModal', function () { fecharCorrecaoModal(); });
    var v = id('ljm-veu'), mais = function (e) { gnFolha.janela('ljm-veu', e, function () { return e.classList.contains('on'); }, function () { e.classList.remove('on'); }, F.ligado); };
    if (v) mais(v); else { var o = new MutationObserver(function () { var e = id('ljm-veu'); if (e) { o.disconnect(); mais(e); } }); o.observe(document.body, { childList: true }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
