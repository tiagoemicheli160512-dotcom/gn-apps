/* ── PRÉVIA — 3 modelos de layout do Painel de Gestão ────────────────────────────────
   Os três modelos vestem o MESMO Painel de verdade (mesmas abas, mesmos cartões, mesmos
   botões): muda só a arrumação e o visual. Faixa no topo troca entre Atual / 1 / 2 / 3.
   A escolha fica neste aparelho (localStorage), só nesta prévia.                     */
(function () {
  'use strict';
  var CHAVE = 'gn_previa_modelo';
  var MODELOS = [
    ['atual', 'Atual'],
    ['m1', '1 · Menu fixo'],
    ['m2', '2 · Resumo'],
    ['m3', '3 · GN escuro']
  ];
  var DESCR = {
    atual: 'Como está hoje.',
    m1: 'Os 5 grupos viram uma barra fixa embaixo (como app de celular) e as abas + período ficam presos no topo ao rolar.',
    m2: 'O número do período em destaque, avisos em quadrados e as lojas em lista de ranking.',
    m3: 'Cores do GN (grafite, laranja, dourado), tudo mais compacto: as lojas viram linhas de tabela.'
  };

  var css = `
  /* faixa da prévia */
  #previa-faixa{position:fixed;left:0;right:0;top:0;z-index:100000;background:#0D0D1A;color:#fff;font:600 11px system-ui,sans-serif;padding:6px 6px 7px;box-shadow:0 2px 8px rgba(0,0,0,.35)}
  #previa-faixa .pf-l{display:flex;gap:4px}
  #previa-faixa button{flex:1;min-width:0;border:1px solid rgba(255,255,255,.18);background:transparent;color:#fff;border-radius:8px;padding:7px 2px;font:700 11px system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #previa-faixa button.on{background:#E8580A;border-color:#E8580A}
  #previa-faixa .pf-d{margin-top:5px;font-weight:500;opacity:.8;font-size:10.5px;line-height:1.3;text-align:center}
  body{padding-top:var(--pf-h,62px)!important}
  .app-hdr{top:var(--pf-h,62px)!important}

  /* ═══ MODELO 1 · MENU FIXO ═══════════════════════════════════════════════════════ */
  html[data-painel="m1"] body{padding-bottom:78px!important}
  html[data-painel="m1"] #dash-section .dash-grupos{position:fixed!important;left:0;right:0;bottom:0;z-index:9000;margin:0!important;
    padding:6px 6px calc(6px + env(safe-area-inset-bottom));gap:2px!important;background:var(--chrome-bg2);backdrop-filter:blur(14px);
    border-top:1px solid var(--b2);box-shadow:0 -4px 18px rgba(0,0,0,.08)}
  html[data-painel="m1"] #dash-section .dash-grupo{display:flex!important;flex-direction:column;align-items:center;gap:2px;
    background:transparent!important;border:none!important;color:var(--t3)!important;padding:5px 0 4px!important;font-size:10px!important;border-radius:12px!important}
  html[data-painel="m1"] #dash-section .dash-grupo .dg-ico{font-size:19px;line-height:1.1}
  html[data-painel="m1"] #dash-section .dash-grupo.on{color:var(--t1)!important;background:color-mix(in srgb,var(--cor) 30%,transparent)!important}
  html[data-painel="m1"] #dash-section .pv-fixa{position:sticky;top:calc(var(--pf-h,62px) + var(--hdr-h,52px));z-index:50;
    margin:0 -14px 12px;padding:8px 14px 2px;background:var(--chrome-bg2);backdrop-filter:blur(14px);border-bottom:1px solid var(--b1)}
  html[data-painel="m1"] #dash-section .pv-fixa .period-row{margin-bottom:6px}
  html[data-painel="m1"] #dash-section .pv-fixa .dash-tabs-wrap{margin-bottom:6px}
  html[data-painel="m1"] #dash-section .pv-fixa .dash-secoes{margin-bottom:4px!important}
  html[data-painel="m1"] #dash-section .pv-fixa .dash-secao{display:flex;align-items:center;gap:6px;margin-bottom:5px!important}
  html[data-painel="m1"] #dash-section .pv-fixa .dash-secao > div:first-child{flex:0 0 58px;margin:0!important;font-size:8.5px!important;line-height:1.15;white-space:normal}
  html[data-painel="m1"] #dash-section .pv-fixa .dash-secao > div:last-child{flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
  html[data-painel="m1"] #dash-section .pv-fixa .dash-secao > div:last-child::-webkit-scrollbar{display:none}
  html[data-painel="m1"] #dash-section .pv-fixa .dash-secao .dash-tab{flex-shrink:0}

  /* ═══ MODELO 2 · RESUMO EM DESTAQUE ══════════════════════════════════════════════ */
  html[data-painel="m2"] #dash-section .kpi-row{grid-template-columns:1fr 1fr!important}
  html[data-painel="m2"] #dash-section .kpi-row > .kpi-tile:first-child{grid-column:1/-1;border:none!important;border-radius:20px!important;padding:18px 18px 16px!important;
    background:linear-gradient(135deg,#FDE68A,#FACC15 55%,#F59E0B)!important;box-shadow:0 6px 20px rgba(202,138,4,.25)!important}
  html[data-painel="m2"] #dash-section .kpi-row > .kpi-tile:first-child .kpi-tile-lbl{color:#422006!important;font-size:11px!important}
  html[data-painel="m2"] #dash-section .kpi-row > .kpi-tile:first-child .kpi-tile-val{font-size:34px!important;line-height:1.05;color:#1A1D23!important;letter-spacing:-.5px}
  html[data-painel="m2"] #dash-section .kpi-row > .kpi-tile:first-child .kpi-tile-sub{color:#422006!important;font-size:11.5px!important}
  html[data-painel="m2"] #dash-section .kpi-row > .kpi-tile:first-child .kpi-tile-sub b{color:#14532d!important}
  html[data-painel="m2"] #dash-section .kpi-row > div:not(.kpi-tile){grid-column:auto!important}
  html[data-painel="m2"] #dash-section .kpi-tile{border-left:none!important;border-radius:16px!important}
  html[data-painel="m2"] #dash-section .kpi-tile-val{font-size:22px!important}
  html[data-painel="m2"] #painel-topo .pt-lista{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;background:none!important;border:none!important;box-shadow:none!important}
  html[data-painel="m2"] #painel-topo .pt-row{border:1px solid var(--b2)!important;border-radius:16px!important;background:var(--s2)!important;min-height:74px;align-items:flex-start!important;
    box-shadow:0 1px 3px rgba(0,0,0,.06)}
  html[data-painel="m2"] #painel-topo .pt-row{min-width:0;overflow:hidden}
  html[data-painel="m2"] #painel-topo .pt-row > div:first-child{border-top:none!important;height:100%;align-items:flex-start!important}
  html[data-painel="m2"] #painel-topo .pt-row b{white-space:normal!important;line-height:1.25}
  html[data-painel="m2"] #painel-topo .pt-row > div:first-child > span + span{display:none}
  html[data-painel="m2"] #painel-topo .pt-row:first-child,html[data-painel="m2"] #painel-topo .pt-row:has(> :nth-child(2)){grid-column:1/-1;min-height:0}
  html[data-painel="m2"] #painel-topo .pt-row:has(> :nth-child(2)) > div:first-child > span + span{display:inline}
  html[data-painel="m2"] #dash-section .dash-grupos{gap:8px!important;margin-bottom:12px!important}
  html[data-painel="m2"] #dash-section .dash-grupo{display:flex!important;flex-direction:column;align-items:center;gap:4px;padding:12px 0 10px!important;border-radius:16px!important;
    font-size:10.5px!important;background:var(--s2)!important;box-shadow:0 1px 3px rgba(0,0,0,.07)}
  html[data-painel="m2"] #dash-section .dash-grupo .dg-ico{font-size:22px;line-height:1}
  html[data-painel="m2"] #dash-section .dash-grupo.on{background:var(--cor)!important}
  html[data-painel="m2"] #dash-section .store-grid{grid-template-columns:1fr!important;gap:0!important;background:var(--s2);border:1px solid var(--b2);border-radius:16px;overflow:hidden;
    box-shadow:0 1px 3px rgba(0,0,0,.06)}
  html[data-painel="m2"] #dash-section .store-card{display:grid!important;grid-template-columns:minmax(0,1fr) auto 22px;column-gap:8px;row-gap:4px;align-items:center;
    background:var(--s2)!important;border:none!important;border-bottom:1px solid var(--b1)!important;border-left:4px solid var(--gi-cor,#999)!important;border-radius:0!important;box-shadow:none!important;padding:10px 10px 9px 12px!important}
  html[data-painel="m2"] #dash-section .store-card > button:first-child{position:static!important;grid-column:3;grid-row:1}
  html[data-painel="m2"] #dash-section .store-card > .sc-nome{grid-column:1;grid-row:1;padding-right:0!important;font-size:13px!important;margin:0!important}
  html[data-painel="m2"] #dash-section .store-card > :nth-child(3){grid-column:2;grid-row:1;align-items:center!important}
  html[data-painel="m2"] #dash-section .store-card > :nth-child(3) .sc-val{font-size:16px!important;white-space:nowrap}
  html[data-painel="m2"] #dash-section .store-card > :nth-child(3) svg{display:none}
  html[data-painel="m2"] #dash-section .store-card > :nth-child(4){grid-column:1/-1;grid-row:2;margin-top:0!important}
  html[data-painel="m2"] #dash-section .store-card > :nth-child(5){grid-column:1;grid-row:3;margin-top:0!important}
  html[data-painel="m2"] #dash-section .store-card > .sc-det-btn{grid-column:2/4;grid-row:3;margin-top:0!important;border-top:none!important;padding:0!important;text-align:right!important;width:auto!important}
  html[data-painel="m2"] #dash-section .store-card > :nth-child(n+7){grid-column:1/-1}

  /* ═══ MODELO 3 · GN ESCURO, COMPACTO ═════════════════════════════════════════════ */
  html[data-painel="m3"] #dash-section{--s1:#0D0D1A;--s2:#16162A;--s3:#1D1D36;--s4:#23233F;--fill-sutil:rgba(255,255,255,.05);--fill-sutil2:rgba(255,255,255,.09);
    --t1:#F4F4F8;--t2:#C9C9D6;--t3:#9393A8;--t4:#74748C;--b1:rgba(255,255,255,.06);--b2:rgba(255,255,255,.11);--b3:rgba(255,255,255,.2);
    --cor:#E8580A;--txt-amber:#F5D98A;--txt-green:#6EE7A8;--txt-red:#FCA5A5;--txt-blue:#93B4FF;--txt-orange:#FB923C;
    background:#0D0D1A;color:var(--t1);margin-top:-6px;padding-top:4px;border-radius:22px 22px 0 0}
  html[data-painel="m3"] #dash-section *{border-color:rgba(255,255,255,.09)}
  html[data-painel="m3"] #dash-section .dash-titulo div:first-child{color:#F5D98A!important}
  html[data-painel="m3"] #dash-section .dash-titulo-ico{background:rgba(232,88,10,.15)!important;border-color:rgba(232,88,10,.35)!important}
  html[data-painel="m3"] #painel-topo .pt-lista{background:#16162A!important;border:1px solid rgba(255,255,255,.08)!important;box-shadow:none!important}
  html[data-painel="m3"] #painel-topo .pt-row > div:first-child{padding:8px 12px 8px 10px!important;border-top-color:rgba(255,255,255,.06)!important}
  html[data-painel="m3"] #painel-topo .pt-row > div:first-child > span:first-child{display:flex!important;align-items:baseline;gap:8px}
  html[data-painel="m3"] #painel-topo .pt-row > div:first-child > span:first-child > b{display:inline!important;flex-shrink:0;font-size:12px!important}
  html[data-painel="m3"] #painel-topo .pt-row > div:first-child > span:first-child > span{flex:1;min-width:0;color:#9393A8!important}
  html[data-painel="m3"] #dash-section .dash-grupos{gap:0!important;border-bottom:1px solid rgba(255,255,255,.1);margin-bottom:10px!important}
  html[data-painel="m3"] #dash-section .dash-grupo{background:transparent!important;border:none!important;border-bottom:3px solid transparent!important;border-radius:0!important;
    color:#9393A8!important;padding:10px 0 8px!important;font-size:10.5px!important}
  html[data-painel="m3"] #dash-section .dash-grupo.on{color:#fff!important;border-bottom-color:#E8580A!important}
  html[data-painel="m3"] #dash-section .dash-tab{background:transparent!important;border:1px solid rgba(255,255,255,.14)!important;color:#C9C9D6!important;padding:6px 11px!important}
  html[data-painel="m3"] #dash-section .dash-tab.on{background:#E8580A!important;border-color:#E8580A!important;color:#fff!important;box-shadow:none!important}
  html[data-painel="m3"] #dash-section .dash-tabs-seta span{background:#23233F!important;color:#fff!important}
  html[data-painel="m3"] #dash-section .period-toggle button.on{background:#E8580A!important;color:#fff!important}
  html[data-painel="m3"] #dash-section .kpi-row{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important}
  html[data-painel="m3"] #dash-section .kpi-row > div{grid-column:auto!important}
  html[data-painel="m3"] #dash-section .kpi-tile{background:#16162A!important;border:1px solid rgba(255,255,255,.08)!important;border-top:3px solid #E8580A!important;border-left:1px solid rgba(255,255,255,.08)!important;padding:9px 9px!important;height:100%}
  html[data-painel="m3"] #dash-section .kpi-tile-val{font-family:Consolas,'SF Mono',Menlo,monospace!important;font-size:17px!important;color:#F5D98A!important}
  html[data-painel="m3"] #dash-section .kpi-tile-sub{font-size:9.5px!important}
  html[data-painel="m3"] #dash-section .cons-card,html[data-painel="m3"] #dash-section .view-tog{background:#16162A!important;box-shadow:none!important}
  html[data-painel="m3"] #dash-section .view-tog button.on{background:#E8580A!important;color:#fff!important}
  html[data-painel="m3"] #dash-section table td,html[data-painel="m3"] #dash-section table th{color:#C9C9D6}
  html[data-painel="m3"] #dash-section .store-grid{grid-template-columns:1fr!important;gap:0!important;border:1px solid rgba(255,255,255,.08);border-radius:12px;overflow:hidden}
  html[data-painel="m3"] #dash-section .store-card{display:grid!important;grid-template-columns:minmax(0,1.25fr) auto minmax(0,1fr) auto;column-gap:8px;align-items:center;
    background:#16162A!important;border:none!important;border-bottom:1px solid rgba(255,255,255,.06)!important;border-radius:0!important;box-shadow:none!important;padding:8px 10px!important}
  html[data-painel="m3"] #dash-section .store-card:nth-child(even){background:#12122A!important}
  html[data-painel="m3"] #dash-section .store-card > button:first-child{position:static!important;grid-column:4;grid-row:1;width:16px!important;height:16px!important;background:transparent!important;border-color:#74748C!important}
  html[data-painel="m3"] #dash-section .store-card > .sc-nome{grid-column:1;grid-row:1;padding-right:0!important;font-size:12px!important;color:#F4F4F8!important}
  html[data-painel="m3"] #dash-section .store-card > :nth-child(3){grid-column:2;grid-row:1}
  html[data-painel="m3"] #dash-section .store-card > :nth-child(3) svg{display:none}
  html[data-painel="m3"] #dash-section .store-card > :nth-child(3) .sc-val{font-family:Consolas,'SF Mono',Menlo,monospace!important;font-size:13px!important;color:#F5D98A!important;white-space:nowrap}
  html[data-painel="m3"] #dash-section .store-card > :nth-child(4){grid-column:3;grid-row:1;margin-top:0!important}
  html[data-painel="m3"] #dash-section .store-card > :nth-child(5){grid-column:1/3;grid-row:2;margin-top:2px!important}
  html[data-painel="m3"] #dash-section .store-card > .sc-det-btn{grid-column:3/5;grid-row:2;margin-top:2px!important;border-top:none!important;padding:0!important;text-align:right!important;color:#9393A8!important;font-size:9.5px!important}
  html[data-painel="m3"] #dash-section .store-card > :nth-child(n+7){grid-column:1/-1}
  html[data-painel="m3"] #dash-section .rank-badge{background:rgba(232,88,10,.18)!important;color:#FB923C!important}
  html[data-painel="m3"] #dash-section .sc-bar{background:rgba(255,255,255,.08)!important}
  `;
  var st = document.createElement('style');
  st.id = 'previa-modelos-css';
  st.textContent = css;
  document.head.appendChild(st);

  var faixa = document.createElement('div');
  faixa.id = 'previa-faixa';
  faixa.innerHTML = '<div class="pf-l">' + MODELOS.map(function (m) {
    return '<button type="button" data-m="' + m[0] + '">' + m[1] + '</button>';
  }).join('') + '</div><div class="pf-d"></div>';
  document.body.appendChild(faixa);

  function medir() {
    document.documentElement.style.setProperty('--pf-h', faixa.offsetHeight + 'px');
    var h = document.querySelector('.app-hdr');
    if (h) document.documentElement.style.setProperty('--hdr-h', h.offsetHeight + 'px');
  }

  function atual() { try { return localStorage.getItem(CHAVE) || 'atual'; } catch (e) { return 'atual'; } }

  function arrumar() {
    var m = atual();
    var wrap = document.querySelector('#dash-section .dash-wrap');
    if (!wrap) return;
    if (m === 'm1') {
      // abas (ou seções da Operação) + período num bloco só, preso no topo ao rolar
      var fixa = document.createElement('div');
      fixa.className = 'pv-fixa';
      var g = wrap.querySelector('.dash-grupos');
      var partes = wrap.querySelectorAll(':scope > .dash-secoes, :scope > .dash-tabs-wrap, :scope > .period-row');
      if (g && partes.length) {
        g.parentNode.insertBefore(fixa, g.nextSibling);
        partes.forEach(function (p) { fixa.appendChild(p); });
      }
    }
  }

  function aplicar(m, rolar) {
    try { localStorage.setItem(CHAVE, m); } catch (e) {}
    document.documentElement.setAttribute('data-painel', m);
    faixa.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); });
    faixa.querySelector('.pf-d').textContent = DESCR[m] + ' Dados de exemplo, nada é gravado.';
    medir();
    if (typeof window.renderDashboard === 'function') { try { window.renderDashboard(); } catch (e) {} }
    if (rolar) {
      var ds = document.getElementById('dash-section');
      if (ds) window.scrollTo({ top: ds.getBoundingClientRect().top + window.scrollY - (faixa.offsetHeight + 56), behavior: 'smooth' });
    }
  }

  faixa.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-m]');
    if (b) aplicar(b.getAttribute('data-m'), true);
  });

  // Toque num grupo da barra de baixo (modelo 1): volta pro começo do Painel, senão a aba
  // nova abre fora da tela.
  document.addEventListener('click', function (e) {
    if (atual() !== 'm1') return;
    if (!e.target.closest('#dash-section .dash-grupo')) return;
    setTimeout(function () {
      // logo abaixo dos avisos do topo, onde começam as abas do grupo
      var topo = document.getElementById('painel-topo');
      var fixa = document.querySelector('#dash-section .pv-fixa');
      if (!topo || !fixa) return;
      var hdr = document.querySelector('.app-hdr');
      var alto = faixa.offsetHeight + (hdr ? hdr.offsetHeight : 52);
      var y = topo.getBoundingClientRect().bottom + window.scrollY - alto;
      if (window.scrollY > y) window.scrollTo({ top: y, behavior: 'smooth' });
    }, 30);
  }, true);

  function embrulhar() {
    var orig = window.renderDashboard;
    if (typeof orig !== 'function' || orig.__previa) return false;
    var novo = function () { var r = orig.apply(this, arguments); try { arrumar(); } catch (e) {} return r; };
    novo.__previa = true;
    window.renderDashboard = novo;
    return true;
  }
  embrulhar();
  window.addEventListener('resize', medir);
  aplicar(atual(), false);
  setTimeout(medir, 600);
})();
