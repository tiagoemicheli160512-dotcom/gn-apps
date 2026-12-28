/* ── Gorjetas e Gorjetas Mestra: a informação abre por cima, com voltar ──────────────────
   Pedido do Tiago (26/12/2026), depois da Home, do Painel, do RH, da Manutenção, dos Pedidos e do
   Check-list. A folha é a comum (gn-folha.js); aqui só o que abre nela, no celular:
     • Gorjetas: a pessoa em Equipe, a semana em Saldo Pool e cada parte do Guia;
     • Mestra: a pessoa em Loja Detalhe, a loja em Frequência e o mês em Alertas.
   O que já vem aberto na tela (semana escolhida, mês atual, pessoa recém-adicionada) segue no lugar,
   e o nome da pessoa continua sendo corrigido na lista. A folha "Mais" e a pergunta de troca de
   semana fecham com o voltar do celular. Nenhuma conta e nenhuma gravação mora aqui.
   Desliga: gn_gj_folha = 'antigo' (padrão das suítes). Teste: tests/e2e/e2e_gorjeta_folha.js. */
(function () {
  'use strict';
  if (!window.gnFolha) return;
  var txt = gnFolha.txt;
  function q(c, s) { return c.querySelector('.rf-cab ' + s); }
  function fechado(k, c) { return !c.classList.contains('aberto'); }
  function iniciar() {
    if (window.gnGorjetaFolha) return;
    var mestra = typeof window.renderLojaDetalhe === 'function';
    var pessoa = {
      vale: function (k, c) { return !c.querySelector('.fc-body.open'); },
      por: function (k, v, c) { state.expanded[k] = v; if (c) c.querySelector('.fc-body').classList.toggle('open', v); },
      tit: function (c, k) {
        var campo = q(c, '.fc-nome'), liq = txt(q(c, '.fc-liq'));
        return [(campo ? campo.value : txt(q(c, '.fc-nome-text'))) || 'Sem nome', liq ? 'Líquido ' + liq : ''];
      }
    };
    var grupo = function (tit) { return { vale: fechado, por: function (k, v) { state.expanded[k] = v; }, refaz: function () { render(); }, tit: tit }; };
    var F = window.gnGorjetaFolha = gnFolha.ligar({
      id: 'gj-folha', chave: 'gn_gj_folha', raiz: '#content', rolagem: '#content', classe: 'gjs', z: 150,
      cores: { card: 'var(--bg2)', borda: 'var(--bd2)', mut: 'var(--gy)' },
      vista: function () { return [state.tab, mestra ? state.lojaAtiva : LOJA, state.semIdx, state.anoRel || ''].join('|'); },
      desenhos: mestra ? ['renderLojaDetalhe', 'renderFrequencia', 'renderAlertas', 'render'] : ['renderFuncs', 'renderSaldo', 'renderGuia', 'render'],
      toques: mestra ? [['toggleExpand', function (k) { return k.indexOf('fq_') === 0 ? 'loja' : k.indexOf('al_') === 0 ? 'mes' : 'func'; }]] : [['toggleFunc', 'func']],
      tipos: mestra ? {
        func: pessoa,
        loja: grupo(function (c) { var s = c.querySelectorAll('.rf-cab span'); return [txt(c.querySelector('.rf-cab > div')), [].slice.call(s, 0, -1).map(txt).join(' · ')]; }),
        mes: grupo(function (c) { var s = c.querySelectorAll('.rf-cab span'), n = parseInt(txt(s[1]), 10) || 0; return [txt(s[0]), n + (n === 1 ? ' alerta' : ' alertas')]; })
      } : {
        func: pessoa,
        sem: { vale: fechado, por: function (k, v) { window._gjSaldoAbrir(k, v); }, refaz: function () { render(); },
          tit: function (c) { return [txt(q(c, 'b')), 'Conta da semana']; } },
        guia: { tit: function (c) { return [txt(c.querySelector('summary')).replace(/^\d+\s*/, ''), 'Guia do app']; } }
      },
      css: '#gj-folha .gav > [data-rf]{background:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding:0!important}' +
        '#gj-folha .gav > .guia-acc > .rf-det{padding:0}#gj-folha .fc-tipo,#gj-folha .dias-g{padding-left:0;padding-right:0}#gj-folha .fc-body{padding-left:0;padding-right:0}' +
        '#gj-folha .fc-tipo,#gj-folha .fc-res{background:none}#gj-folha .fc-res{padding-left:0;padding-right:0}#gj-folha .btn-del-func{margin:12px 0 0;width:100%}' +
        // As sete colunas da loja (Frequência) cabem na folha sem correr para o lado.
        '#gj-folha .fq .rf-det > div{min-width:0!important}#gj-folha .fq .rf-det > div > div{padding-left:0!important;padding-right:0!important}'
    });
    if (mestra) return;
    // Marcar o dia troca só os números da lista. Com a pessoa na folha, refaz tudo: o líquido e o
    // rateio dela aparecem lá, e antes ficavam os de antes da mudança.
    var dia = window.updDia;
    window.updDia = function () { var r = dia.apply(this, arguments); if (F.aberta()) renderFuncs(document.getElementById('content'), CAL[state.semIdx]); return r; };
    // Os dois nascem no primeiro uso.
    var falta = {
      'gjm-veu': [function (e) { return e.classList.contains('on'); }, function (e) { e.classList.remove('on'); }],
      avisoTrocaSemana: [function (e) { return e.style.display !== 'none'; }, function () { cancelarTrocaSemana(); }]
    };
    var ver = function () {
      Object.keys(falta).forEach(function (i) {
        var e = document.getElementById(i), p = falta[i]; if (!e) return; delete falta[i];
        gnFolha.janela(i, e, function () { return p[0](e); }, function () { p[1](e); }, F.ligado);
      });
      if (!Object.keys(falta).length && ob) ob.disconnect();
    };
    var ob = new MutationObserver(ver); ob.observe(document.body, { childList: true }); ver();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
