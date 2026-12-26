/* ── RH: a INFORMAÇÃO abre por cima, com voltar ─────────────────────────────────────────
   Pedido do Tiago (25/12/2026): os botões que abrem informação "igual fizemos no da home das
   lojas em números que abre a informação e tem a opção de voltar (…) em todos do app". Depois
   do Painel (gn-painel-folha.js) e da Home (gn-home-folha.js), o RH.

   É a mesma folha: sobe do pé da tela, título em cima, ‹ › passam para o vizinho e ✕, toque
   fora, Esc e o voltar do celular fecham. Abre nela (TIPOS): a loja em Operações, o setor em
   RH / BH, as despesas da loja, a pessoa e o Arquivo no Dossiê, os boletos já vencidos e cada
   parte do Guia. O cartão é o próprio, vivo: o estado é o de sempre (S.*), quem desenha é o
   render de sempre, e a folha pega o cartão depois de cada desenho. No lugar dele fica um
   retrato fechado, só para a página não pular atrás.

   As janelas que já abriam por cima (conferência do caixa, documentos, foto) não mudam de
   cara; só passam a fechar com o voltar do celular, que antes SAÍA do RH.

   Onde NÃO vale: computador (≥768 px) e gn_rh_folha = 'antigo' — o padrão das suítes
   (tests/_env.js): abre no lugar, como antes. Teste: tests/e2e/e2e_rh_folha.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_rh_folha';               // 'antigo' desliga
  var aberta = null;                       // { t: tipo, k: chave, tab }
  var lugar = null;                        // retrato fechado no lugar do cartão
  var yLista = 0;

  // Medidas iguais às do #home-num, com as cores do RH. Fica abaixo do #modal-bg (200): a foto e a conferência abrem por cima dela.
  var css = `
  #rh-folha{position:fixed;inset:0;z-index:150;background:var(--veu);display:none;align-items:flex-end;justify-content:center}
  #rh-folha.on{display:flex}
  #rh-folha .fl{background:var(--bg);width:100%;max-width:560px;box-sizing:border-box;border-radius:22px 22px 0 0;max-height:88vh;max-height:88dvh;display:flex;flex-direction:column;overflow:hidden}
  #rh-folha .pega{flex:none;width:44px;height:5px;border-radius:3px;background:var(--border);margin:12px auto 0}
  #rh-folha .cab{flex:none;display:flex;align-items:center;gap:7px;padding:10px 16px 12px}
  #rh-folha .cab .tit{flex:1;min-width:0;text-align:center}
  #rh-folha .cab b{display:block;font-size:17px;line-height:1.2;color:var(--text);overflow-wrap:anywhere}
  #rh-folha .cab small{display:block;font-size:12px;color:var(--muted);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #rh-folha .cab button{flex:none;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid var(--border);background:var(--surf);color:var(--text);font-size:19px;line-height:1;font-family:inherit;cursor:pointer;box-shadow:0 2px 0 var(--border)}
  #rh-folha .cab button:disabled{opacity:.3;cursor:default}
  #rh-folha.so .cab [data-rhf="-1"]{visibility:hidden}
  #rh-folha.so .cab [data-rhf="1"]{display:none}
  #rh-folha .gav{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 14px calc(18px + env(safe-area-inset-bottom,0px))}
  #rh-folha .gav > [data-rf]{margin:0!important}
  #rh-folha .gav > [data-rf] > summary,#rh-folha .gav > [data-rf] > .rf-cab,#rh-folha .gav > [data-rf] > .rf-botao{display:none!important}
  #rh-folha .gav > [data-rf] > .rf-det{border-top:0!important}
  #rh-folha .gav > [data-rf="arq"]{border-top:0!important;padding-top:0!important}
  #rh-folha .gav > [data-rf="doss"] > .doss-hdr{pointer-events:none;justify-content:center}
  #rh-folha .gav > [data-rf="doss"] > .doss-hdr > :first-child,#rh-folha .gav > [data-rf="doss"] > .doss-hdr > :last-child > :last-child{display:none}
  #rh-folha .gav .loja-metrics{grid-template-columns:repeat(3,1fr)}
  #rh-folha .gav .doss-stats{grid-template-columns:repeat(3,1fr);border-top:0}
  #rh-folha .gav > [data-rf="doss"] > .doss-hdr:not(:has(> :last-child > :nth-child(2))){display:none}
  #rh-folha .gav > [data-rf="doss"] input[type="date"]{min-width:0}
  #rh-folha .gav > [data-rf="doss"] .doss-exp > div{min-width:0}
  #rh-folha .gav > [data-rf="doss"] .doss-exp > div > div{min-width:0}
  #rh-folha .gav > [data-rf="desp"]{padding:10px 12px}
  #rh-folha .gav > [data-rf="setor"]{background:var(--surf)}
  #rh-folha .gav > [data-rf="setor"] > .rf-det > div{font-size:14px!important;padding:6px 0!important}
  #rh-folha .gav .guia-acc-body{padding-top:14px}
  .rf-lugar{pointer-events:none}
  `;
  (function () {
    if (document.getElementById('gn-rh-folha-css')) return;
    var st = document.createElement('style'); st.id = 'gn-rh-folha-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function el(id) { return document.getElementById(id); }
  function txt(e) { return e ? e.textContent.replace(/[▲▼▾▸]/g, '').replace(/\s+/g, ' ').trim() : ''; }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function ligado() { var v = null; try { v = localStorage.getItem(CHAVE); } catch (e) {} return v !== 'antigo' && celular(); }
  function gaveta() { var f = el('rh-folha'); return f ? f.querySelector('.gav') : null; }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }

  // ── O voltar do celular. Cada janela aberta por cima é uma entrada no histórico, com o número
  // dela (gnRh). Ao voltar, fecha o que estiver acima do número em que se caiu. Quando quem voltou
  // foi o próprio app (✕, Salvar), nada mais se fecha: o history.back() demora, e uma janela aberta
  // nesse intervalo perdia a entrada dela e o voltar seguinte saía do RH.
  var camadas = [], voltando = 0, tVolta = null;
  function camadaAbrir(nome, fechar) {
    if (camadas.some(function (c) { return c.nome === nome; })) return;
    camadas.push({ nome: nome, fechar: fechar });
    try { history.pushState({ gnRh: camadas.length }, ''); } catch (e) {}
  }
  function camadaFechar(nome) {
    var i = camadas.map(function (c) { return c.nome; }).indexOf(nome); if (i < 0) return;
    camadas.splice(i, 1);
    voltando++; clearTimeout(tVolta); tVolta = setTimeout(function () { voltando = 0; }, 800);
    try { history.back(); } catch (e) {}
  }
  window.addEventListener('popstate', function (e) {
    var n = (e.state && e.state.gnRh) || 0;
    if (voltando) { voltando--; for (; n < camadas.length; n++) history.pushState({ gnRh: n + 1 }, ''); return; }
    while (camadas.length > n) { var c = camadas.pop(); try { c.fechar(); } catch (x) { falhou(x); } }
  });

  // ── O que abre. por(k, v): o estado de sempre; refaz: o desenho de sempre; tit: título e linha de baixo.
  function detalhes() { return { por: function (k, v) { var c = cartao(k); if (c) c.open = v; }, refaz: null }; }
  function com(o, tit) { o.tit = tit; return o; }
  var TIPOS = {
    op: com(detalhes(), function (c) { return [txt(c.querySelector('.loja-name')), S.opMode === 'mes' ? 'No mês' : S.opMode === 'sem' ? 'Na semana' : 'No dia']; }),
    guia: com(detalhes(), function (c) { return [txt(c.querySelector('summary')).replace(/^\S+\s/, ''), 'Guia do app']; }),
    setor: {
      por: function (k, v) { if (v) S.rhSetorExpandido.add(k); else S.rhSetorExpandido.delete(k); }, refaz: function () { renderRH(); },
      tit: function (c, k) {
        var i = k.indexOf('|'), l = LOJAS_COM_TESTE.filter(function (x) { return x.comKey === k.slice(0, i); })[0], d = c.querySelector('.rf-det');
        return [k.slice(i + 1), (l ? l.display + ' · ' : '') + plural(d ? d.children.length : 0, 'pessoa', 'pessoas')];
      }
    },
    desp: {
      por: function (k, v) { if (!S.despAberta) S.despAberta = new Set(); if (v) S.despAberta.add(k); else S.despAberta.delete(k); }, refaz: function () { renderDespesas(); },
      tit: function (c) { var s = c.querySelector('.rf-cab').children; return [txt(s[0]), txt(s[1])]; }
    },
    doss: {
      por: function (k, v) { S.dossExpanded = v ? k : null; }, refaz: function () { renderDossie(); },
      tit: function (c) { return [txt(c.querySelector('.doss-nome')), txt(c.querySelector('.doss-meta'))]; }
    },
    arq: {
      por: function (k, v) { S.dossArquivoAberto = v; }, refaz: function () { renderDossie(); },
      tit: function (c) { return ['Funcionários encerrados', plural(c.querySelector('.rf-det').children.length, 'pessoa', 'pessoas')]; }
    },
    venc: {
      por: function (k, v) { if (!v) S.vencPassados = 0; else if (!S.vencPassados) S.vencPassados = 50; }, refaz: function () { renderVencimentos(); },
      tit: function () { return ['Já venceram', 'Do mais novo para o mais antigo']; }
    }
  };

  function cartoes(t) { return [].filter.call(document.querySelectorAll('#content [data-rf="' + t + '"]'), function (c) { return !c.classList.contains('rf-lugar'); }); }
  function cartao(k) {
    var g = gaveta(), c = g && g.firstElementChild;
    if (c && aberta && c.getAttribute('data-k') === k && c.getAttribute('data-rf') === aberta.t) return c;
    return aberta ? cartoes(aberta.t).filter(function (x) { return x.getAttribute('data-k') === k; })[0] || null : null;
  }
  // As chaves na ordem da tela: o retrato conta no lugar do cartão que está na folha.
  function chaves() { return aberta ? [].map.call(document.querySelectorAll('#content [data-rf="' + aberta.t + '"]'), function (c) { return c.getAttribute('data-k'); }) : []; }
  function vizinha(d) { var ks = chaves(), i = ks.indexOf(aberta.k); return i < 0 ? null : (ks[i + d] || null); }

  function criar() {
    var f = el('rh-folha'); if (f) return f;
    f = document.createElement('div'); f.id = 'rh-folha';
    f.innerHTML = '<div class="fl" role="dialog" aria-modal="true" aria-label="Detalhe"><div class="pega"></div>' +
      '<div class="cab"><button type="button" data-rhf="-1" aria-label="Anterior">‹</button><button type="button" data-rhf="1" aria-label="Próximo">›</button>' +
      '<div class="tit"></div><button type="button" data-rhf="x" aria-label="Fechar">✕</button></div><div class="gav"></div></div>';
    f.addEventListener('click', function (e) {
      if (e.target === f) return fechar();
      var b = e.target.closest('[data-rhf]'); if (!b) return;
      if (b.getAttribute('data-rhf') === 'x') fechar(); else mover(Number(b.getAttribute('data-rhf')));
    });
    document.body.appendChild(f);
    return f;
  }

  // Leva para a folha o cartão que o desenho acabou de fazer.
  function encaixar() {
    var c = cartoes(aberta.t).filter(function (x) { return x.getAttribute('data-k') === aberta.k; })[0];
    if (!c) return false;
    lugar = c.cloneNode(true); lugar.classList.add('rf-lugar'); lugar.setAttribute('aria-hidden', 'true'); lugar.inert = true;
    if (lugar.open) lugar.open = false;
    [].forEach.call(lugar.querySelectorAll('.rf-det'), function (d) { d.remove(); });
    [lugar].concat([].slice.call(lugar.querySelectorAll('[id]'))).forEach(function (x) { x.removeAttribute('id'); });
    c.parentNode.insertBefore(lugar, c);
    var g = gaveta(); g.innerHTML = ''; g.appendChild(c);
    var t = TIPOS[aberta.t].tit(c, aberta.k), f = el('rh-folha'), tit = f.querySelector('.tit');
    tit.innerHTML = '<b></b><small></small>'; tit.firstChild.textContent = t[0]; tit.lastChild.textContent = t[1] || '';
    f.classList.toggle('so', chaves().length < 2);
    f.querySelector('[data-rhf="-1"]').disabled = !vizinha(-1); f.querySelector('[data-rhf="1"]').disabled = !vizinha(1);
    return true;
  }
  // Tira o cartão da folha, fechado, e devolve ao lugar dele (se a tela não foi refeita).
  function devolver() {
    var g = gaveta(), c = g.firstElementChild;
    TIPOS[aberta.t].por(aberta.k, false);
    if (c && lugar && lugar.isConnected) {
      [].forEach.call(c.querySelectorAll(':scope > .rf-det'), function (d) { d.remove(); });
      lugar.parentNode.replaceChild(c, lugar);
    }
    g.innerHTML = ''; lugar = null;
  }
  function por(k) {
    var T = TIPOS[aberta.t]; aberta.k = k;
    T.por(k, true);
    if (T.refaz) T.refaz(); else encaixar();
    return !!gaveta().firstElementChild;
  }
  function abrir(t, k) {
    if (aberta) return false;
    criar(); yLista = el('content').scrollTop;
    aberta = { t: t, k: k, tab: S.tab };
    if (!por(k)) { TIPOS[t].por(k, false); aberta = null; return false; }
    el('rh-folha').classList.add('on'); gaveta().scrollTop = 0; el('content').scrollTop = yLista;
    camadaAbrir('folha', fechou);
    return true;
  }
  function mover(d) {
    var k = vizinha(d); if (!k) return;
    soltarFoco(); devolver(); por(k);
    gaveta().scrollTop = 0; el('content').scrollTop = yLista;
  }
  // Data digitada no Dossiê grava ao sair do campo: sai dele antes de o campo ir embora.
  function soltarFoco() { var a = document.activeElement, g = gaveta(); if (a && g && g.contains(a)) a.blur(); }
  function fechar() { if (!aberta) return; fechou(); camadaFechar('folha'); }
  function fechou() {
    if (!aberta) return;
    soltarFoco();
    var T = TIPOS[aberta.t], mesma = S.tab === aberta.tab;
    devolver(); aberta = null;
    el('rh-folha').classList.remove('on');
    if (T.refaz && mesma) T.refaz();
    el('content').scrollTop = yLista;
  }
  window.gnRhFolha = { aberta: function () { return aberta && aberta.t + ':' + aberta.k; }, fechar: fechar };
  function falhou(e) { window.gnLogError && window.gnLogError('rh:folha', e); }

  function embrulhar(nome, f) { var o = window[nome]; if (typeof o === 'function') window[nome] = f(o); }
  function iniciar() {
    if (window.renderRH && window.renderRH.__rhf) return;
    try { if (history.state && history.state.gnRh) history.replaceState(null, ''); } catch (e) {}
    // Cada desenho da tela com a folha aberta: pega de novo o cartão, sem perder a rolagem. Se ele
    // não existe mais (mudou a loja, a aba ou a busca), a folha fecha.
    ['renderOperacoes', 'renderRH', 'renderDespesas', 'renderDossie', 'renderVencimentos', 'renderGuia'].forEach(function (n) {
      embrulhar(n, function (o) {
        var f = function () {
          var g = aberta && gaveta(), y = g ? g.scrollTop : 0, r = o.apply(this, arguments);
          try {
            if (aberta) {
              if (S.tab === aberta.tab && !TIPOS[aberta.t].refaz) { var c = cartoes(aberta.t).filter(function (x) { return x.getAttribute('data-k') === aberta.k; })[0]; if (c) c.open = true; }
              if (S.tab === aberta.tab && encaixar()) { gaveta().scrollTop = y; el('content').scrollTop = yLista; }
              else if (el('rh-folha').classList.contains('on')) { gaveta().innerHTML = ''; fechar(); }
            }
          } catch (e) { falhou(e); }
          return r;
        };
        f.__rhf = true; return f;
      });
    });
    // O toque de sempre, agora por cima. Dentro da folha (mudar de estado lá), segue o caminho antigo.
    [['toggleRhSetor', 'setor'], ['despToggleLoja', 'desp'], ['toggleDossExpand', 'doss'], ['toggleDossArquivo', 'arq'], ['vencVerPassados', 'venc']].forEach(function (p) {
      embrulhar(p[0], function (o) {
        return function (a) {
          try { if (ligado() && !aberta && abrir(p[1], p[1] === 'arq' || p[1] === 'venc' ? p[1] : a)) return; } catch (e) { falhou(e); }
          return o.apply(this, arguments);
        };
      });
    });
    document.addEventListener('click', function (e) {
      var s = e.target.closest && e.target.closest('#content details[data-rf] > summary'); if (!s) return;
      try { var c = s.parentNode; if (ligado() && !aberta && abrir(c.getAttribute('data-rf'), c.getAttribute('data-k'))) e.preventDefault(); } catch (x) { falhou(x); }
    });
    // Janelas que já abriam por cima: o voltar do celular fecha a janela, não o app.
    var fecharModalSempre = window.fecharModal;
    embrulhar('abrirModal', function (o) { return function () { var r = o.apply(this, arguments); if (ligado()) camadaAbrir('modal', fecharModalSempre); return r; }; });
    embrulhar('fecharModal', function (o) { return function () { var r = o.apply(this, arguments); camadaFechar('modal'); return r; }; });
    // Foto da despesa e período do relatório saem da página por vários caminhos: quem avisa é a própria saída.
    [['despVerFoto', '_desp-foto'], ['abrirRelPeriodo', 'rel-per-modal']].forEach(function (p) {
      embrulhar(p[0], function (o) {
        return function () {
          var r = o.apply(this, arguments), ov = el(p[1]);
          if (ov && ligado()) {
            camadaAbrir(p[1], function () { var x = el(p[1]); if (x) x.remove(); });
            var ob = new MutationObserver(function () { if (!el(p[1])) { ob.disconnect(); camadaFechar(p[1]); } });
            ob.observe(document.body, { childList: true });
          }
          return r;
        };
      });
    });
    document.addEventListener('keydown', function (e) { var t = camadas[camadas.length - 1]; if (e.key === 'Escape' && aberta && t && t.nome === 'folha') fechar(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
