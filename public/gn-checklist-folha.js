/* ── Check-list: a informação abre por cima, com voltar ──────────────────────────────────
   Pedido do Tiago (26/12/2026), depois da Home, do Painel, do RH, da Manutenção e dos Pedidos.
   A folha é a comum (gn-folha.js); aqui só o que abre nela, no celular:
     • Caixa: os dias do mês;  • Fichas: a ficha;  • cada parte do Guia;
     • Utensílios › Esperando: o lançamento (o incompleto segue aberto na lista: é de preencher).
   As janelas que já abriam por cima (relatório, banco de horas, calculadora das carnes, senha,
   tipo de visita, documento, motivo da exclusão, validar a 5x2) fecham com o voltar do celular.
   Ficam no lugar os grupos da aba Dados e as listas de marcar. As telas de trava não entram aqui:
   o voltar não pode fechar trava.
   Desliga: gn_ck_folha = 'antigo' (padrão das suítes). Teste: tests/e2e/e2e_checklist_folha.js. */
(function () {
  'use strict';
  if (!window.gnFolha) return;
  var txt = gnFolha.txt;
  function id(i) { return document.getElementById(i); }
  function iniciar() {
    if (window.gnChecklistFolha) return;
    var F = window.gnChecklistFolha = gnFolha.ligar({
      id: 'ck-folha', chave: 'gn_ck_folha', raiz: ':is(#tab-caixa,#tab-fichas,#tab-guia,#tab-utensilios)', z: 150,
      cores: { bg: 'var(--s1)', card: 'var(--s2)', borda: 'var(--b2)', txt: 'var(--t1)', mut: 'var(--t2)' },
      vista: function () { return _activeTab + '|' + LOJA; },
      desenhos: ['renderResumoMensalCaixa', 'renderFichasTab', 'renderGuia', '_utensPartesPronto'],
      toques: [['toggleCaixaMesExpandido', 'mes', 'mes']],
      tipos: {
        mes: {
          vale: function (k, c) { return !c.classList.contains('aberto'); }, por: function () {},
          tit: function () { return [txt(id('caixa-mes-label')), 'Caixa, dia a dia']; }
        },
        ficha: { tit: function (c) {
          var f = (_fichasCache || []).filter(function (x) { return String(x.num) === c.getAttribute('data-k'); })[0];
          return f ? [_fichaTitulo(f), f.codigo + ' · ' + f.insumos.length + (f.insumos.length === 1 ? ' item' : ' itens')] : ['Ficha', ''];
        } },
        guia: { tit: function (c) { return [txt(c.querySelector('summary')).replace(/^\d+\s*/, ''), 'Guia do app']; } },
        ut: {
          por: function (k, v) { window._utensPartesAbrir(k, v); }, refaz: function () { window._utensPartesDesenhar(); },
          tit: function (c) { return [txt(c.querySelector('.rf-cab b')), txt(c.querySelector('.rf-cab small'))]; }
        }
      },
      css: '#ck-folha .gav > details{background:none!important;border:0!important;border-radius:0!important;overflow:visible!important}' +
        '#ck-folha .gav > [data-rf] > .rf-det{padding:0!important}#ck-folha .cx-mes-dias{max-height:none;overflow:visible}'
    });
    var classe = function (i, c, fechar) { var e = id(i); if (e) gnFolha.janela(i, e, function () { return e.classList.contains(c); }, fechar, F.ligado); };
    var estilo = function (i, fechar) { var e = id(i); if (e) gnFolha.janela(i, e, function () { return e.style.display !== 'none'; }, fechar, F.ligado); };
    classe('rel-modal', 'open', function () { closeRelModal(); });
    classe('sup-lock', 'visible', function () { closeSupervisorLock(); });
    classe('visita-tipo-modal', 'visible', function () { fecharSeletorTipoVisita(); });
    estilo('bh-modal', function () { fecharModalBancoHoras(); });
    estilo('calc-carne-modal', function () { closeCalcCarne(); });
    ['_doc-lightbox', 'sim5x2-valida'].forEach(function (i) { gnFolha.avulsa(i, function () { var e = id(i); if (e) e.remove(); }, F.ligado); });
    gnFolha.avulsa('gn-hor', function () { var e = document.querySelector('#gn-hor [data-hor-cancelar]'); if (e) e.click(); }, F.ligado);
    gnFolha.avulsa('gn-antigo', function () { var e = document.querySelector('#gn-antigo [data-novo]'); if (e) e.click(); }, F.ligado);
    gnFolha.avulsa('manut-excluir-ov', function () { var e = id('mxm-cancelar'); if (e) e.click(); }, F.ligado);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
