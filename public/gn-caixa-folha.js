/* ── Caixa: a informação abre por cima, com voltar ───────────────────────────────────────
   Pedido do Tiago (26/12/2026), o último app da fila (Home, Painel, RH, Manutenção, Pedidos,
   Check-list, Gorjetas e Lojas vieram antes). A folha é a comum (gn-folha.js). No celular:
     • Fechar: Entradas, Saídas e Resumo do Dia, os três que só mostram números;  • cada parte do Guia;
     • as janelas (bandeira, conferir, reabrir, excluir, divergência, histórico do mês, Mais) fecham com o
       voltar do celular, pelo mesmo caminho do Cancelar. O conferir volta primeiro para o lançar.
   O que é de preencher segue no lugar, e resumo com aviso ⚠️ do RH também. Nenhuma conta nem gravação aqui;
   as telas de trava não entram: o voltar não fecha trava.
   Desliga: gn_cx_folha = 'antigo' (padrão das suítes). Teste: tests/e2e/e2e_caixa_folha.js. */
(function () {
  'use strict';
  if (!window.gnFolha || window.gnCaixaFolha) return;
  var txt = gnFolha.txt;
  function id(i) { return document.getElementById(i); }
  function some(e) { return !e || e.classList.contains('hidden'); }
  var F = window.gnCaixaFolha = gnFolha.ligar({
    id: 'cx-folha', chave: 'gn_cx_folha', raiz: ':is(#pane-fechar,#pane-guia)', z: 170,   // acima do menu (150), abaixo das janelas (200)
    cores: { bg: 'var(--graf)', card: 'var(--graf2)', borda: 'var(--linha)', txt: 'var(--txt)', mut: 'var(--mut)' },
    vista: function () { var a = document.querySelector('#app > .tabs .tab.on'); return (some(id('app')) ? 'fora' : a && a.getAttribute('data-p')) + '|' + (S.fech ? S.fech.id : ''); },
    desenhos: ['renderFechar', 'renderGuia', 'irPara', 'entrarApp', 'voltarHome', 'voltarTurno', 'irParaTurno'],
    tipos: {
      res: {
        vale: function (k, c) { return !c.classList.contains('cxm-aberta'); },
        por: function (k, v, c) { if (c) c.classList.toggle('cxm-aberta', v); if (!v) setTimeout(function () { window._cxMenuAtualizar && _cxMenuAtualizar(); }, 0); },
        tit: function (c, k) { return [k, S.fech ? String(S.fech.data || '').split('-').reverse().slice(0, 2).join('/') + ' · ' + (S.fech.turno || '') : '']; }
      },
      guia: { tit: function (c) { return [txt(c.querySelector('summary')).replace(/^\d+\s*/, ''), 'Guia do app']; } }
    },
    css: '#cx-folha .gav > [data-rf]{background:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding:0!important;overflow:visible!important}' +
      '#cx-folha .gav > [data-rf] > .rf-det{padding-left:0!important;padding-right:0!important}#cx-folha .rl .v{white-space:nowrap}'
  });
  [['modalBand', function () { fecharModal(); }], ['modalReabrirAuth', function () { fecharModalReabrir(); }], ['modalExcluirAuth', function () { fecharModalExcluir(); }],
    ['modalResolverDiverg', function () { fecharModalResolverDiverg(); }], ['modalHistoricoMes', function () { fecharHistoricoMes(); }],
    ['paneConferir', function () { voltarDoConferir(); }]].forEach(function (j) {
    gnFolha.janela(j[0], id(j[0]), function () { return !some(id(j[0])) && (j[0] !== 'paneConferir' || !some(id('modalBand'))); }, j[1], F.ligado);
  });
  gnFolha.avulsa('cxGaveta', function () { var e = document.querySelector('#cxGaveta [data-g=voltar]'); if (e) e.click(); }, F.ligado);
  var mais = function (e) { gnFolha.janela('cxm-veu', e, function () { return e.classList.contains('on'); }, function () { e.classList.remove('on'); }, F.ligado); };
  if (id('cxm-veu')) mais(id('cxm-veu')); else { var o = new MutationObserver(function () { var e = id('cxm-veu'); if (e) { o.disconnect(); mais(e); } }); o.observe(document.body, { childList: true }); }
})();
