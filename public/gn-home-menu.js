/* ── Home da loja: MENU DE BAIXO (Home B, layout 2027) ──────────────────────────────────
   Pedido do Tiago (18/12/2026): escolheu a "Home B · menu embaixo" entre 3 prévias, com as
   cores de hoje (a cor de cada loja no topo) e "os botões mais com cara de botão". Regra dele:
   "Só quero a mudança mesmo no layout" — relatórios, travas e o resto continuam iguais.

   O que muda: no celular, na Home de uma loja (gerente, sub-gerente, ou mestre/supervisão
   olhando uma loja), um menu fixo no pé com 4 botões. Cada um mostra uma parte da MESMA tela:
     ☀️ Hoje    — o topo, "Precisa de você hoje" (com o Pra fazer hoje), o Foco de hoje, os
                  recados e o "Em dia" (tudo o que não é das outras partes fica aqui);
     📈 Números — "Como a loja está" (os quadradinhos) e "Fechamentos";
     👥 Equipe  — "Equipe e agenda";
     ▦ Apps     — a grade de apps e o suporte técnico.
   No topo, no lugar da fachada desenhada, um círculo "falta N hoje" (os itens do Pra fazer
   hoje que faltam, o mesmo número do card; o arco mostra a parte feita). Nada é apagado nem copiado: é CSS em cima do HTML de sempre (#home-screen[data-hb]).
   As travas (gate-obrigatorio, gate-ciente-mes) e os avisos em tela cheia ficam no <body>,
   fora disso, e continuam aparecendo por cima de tudo.

   Onde NÃO vale: computador (≥768 px), Todas as lojas (lá é o menu do Painel,
   gn-painel-menu.js) e cargos que não são gerência. gn_home_aba = 'todas' desliga o menu — é
   o padrão das suítes (tests/_env.js). Teste: tests/e2e/e2e_home_menu.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_home_aba';              // 'hoje' | 'numeros' | 'equipe' | 'apps' | 'todas'
  var ABAS = [['hoje', '☀️', 'Hoje'], ['numeros', '📈', 'Números'], ['equipe', '👥', 'Equipe'], ['apps', '▦', 'Apps']];
  var CARGOS = ['gerente', 'sub_gerente'];

  var css = `
  .hb-menu{display:none}
  #hb-anel{display:none}
  @media (max-width:767px){
    body.hb-on{padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))}
    body.hb-on .hb-menu{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:85;
      background:var(--chrome-bg2,#fff);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-top:1px solid var(--b2);
      padding:7px 6px calc(7px + env(safe-area-inset-bottom,0px))}
    .hb-menu button{border:none;background:none;font-family:inherit;color:var(--t3);display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11px;font-weight:800;min-height:52px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0}
    .hb-menu button b{width:58px;height:32px;border-radius:16px;display:grid;place-items:center;font-size:19px;line-height:1;transition:background .15s,transform .08s}
    .hb-menu button.on{color:var(--t1)}
    .hb-menu button.on b{background:color-mix(in srgb,var(--cor) 30%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--cor) 55%,transparent)}
    .hb-menu button:active b{transform:scale(.93)}
    .hb-menu button i{position:absolute;top:-2px;right:calc(50% - 31px);background:#ef4444;color:#fff;font-style:normal;font-size:10px;font-weight:800;
      border-radius:999px;padding:1px 5px;min-width:16px;text-align:center}

    body.hb-on #hero-apps-btn{display:none!important}
    body.hb-on.hb-anel-on .hero-ilustra{display:none!important}
    body.hb-on.hb-anel-on #hb-anel{display:block}
    #hb-anel{width:74px;height:74px;position:relative;flex-shrink:0}
    #hb-anel svg{width:100%;height:100%;transform:rotate(-90deg)}
    #hb-anel div{position:absolute;inset:0;display:grid;place-items:center;text-align:center;line-height:1.05}
    #hb-anel div b{font-size:18px;font-weight:900;color:var(--t1)}
    #hb-anel div small{display:block;font-size:9.5px;font-weight:700;color:var(--t2)}

    /* O que cada botão mostra. Hoje: tudo o que não é das outras partes (o que for novo cai aqui). */
    /* Os cards dos números (HOME_TILE_IDS) que não viraram quadradinho (sem dado ainda) ficam no
       lugar de sempre: também são de "Números". */
    #home-screen[data-hb="hoje"] > #home-sec-resultado,#home-screen[data-hb="hoje"] > #home-sec-fech,#home-screen[data-hb="hoje"] > #home-sec-equipe,
    #home-screen[data-hb="hoje"] > #vendas-rede-home-card,#home-screen[data-hb="hoje"] > #venda-mes-home-card,#home-screen[data-hb="hoje"] > #cancel-rede-home-card,#home-screen[data-hb="hoje"] > #sem10-rede-home-card,#home-screen[data-hb="hoje"] > #couver-home-card,#home-screen[data-hb="hoje"] > #banco-home-card,#home-screen[data-hb="hoje"] > #ocorr-rede-home-card,#home-screen[data-hb="hoje"] > #acomp-home-loja,#home-screen[data-hb="hoje"] > #google-home-card,#home-screen[data-hb="hoje"] > #anual-home-card,
    #home-screen[data-hb="hoje"] > #mod-list,#home-screen[data-hb="hoje"] > #suporte-tecnico{display:none!important}
    #home-screen[data-hb="numeros"] > :not(.app-hdr):not(#hero):not(#home-sec-resultado):not(#home-sec-fech):not(#vendas-rede-home-card):not(#venda-mes-home-card):not(#cancel-rede-home-card):not(#sem10-rede-home-card):not(#couver-home-card):not(#banco-home-card):not(#ocorr-rede-home-card):not(#acomp-home-loja):not(#google-home-card):not(#anual-home-card):not(.hb-menu):not(#home-folha):not(.hb-vazio),
    #home-screen[data-hb="equipe"] > :not(.app-hdr):not(#hero):not(#home-sec-equipe):not(.hb-menu):not(#home-folha):not(.hb-vazio),
    #home-screen[data-hb="apps"] > :not(.app-hdr):not(#hero):not(#mod-list):not(#suporte-tecnico):not(.hb-menu):not(#home-folha):not(.hb-vazio){display:none!important}
    .hb-vazio{display:none}
    #home-screen[data-hb] > .hb-vazio.on{display:block!important;margin:6px 16px 14px;padding:22px 16px;border-radius:18px;border:1px dashed var(--b2);
      text-align:center;font-size:13px;color:var(--t3)}

    /* Botões com cara de botão (Tiago: "acho muito quadrado"): redondos, em relevo. */
    body.hb-on{--hb-sobe:0 3px 0 rgba(0,0,0,.10),0 5px 12px rgba(0,0,0,.07)}
    :root[data-tema="escuro"] body.hb-on{--hb-sobe:0 3px 0 rgba(0,0,0,.55),0 5px 12px rgba(0,0,0,.35)}
    body.hb-on .hero-sel-btn{box-shadow:var(--hb-sobe);padding:8px 14px;font-size:12px}
    body.hb-on .hero-sel-btn:active,body.hb-on .home-tile:active{transform:translateY(2px)}
    body.hb-on .home-tile{border-radius:18px!important;box-shadow:var(--hb-sobe)!important}
    #home-screen[data-hb="apps"] .mod-row{background:none!important;border:none!important;box-shadow:none!important;padding:6px 2px}
    #home-screen[data-hb="apps"] .mod-icon-box{width:58px;height:58px;border-radius:50%!important;font-size:25px;box-shadow:var(--hb-sobe);background:var(--s2)!important;
      border:1px solid var(--b2)!important;display:grid;place-items:center}
    #home-screen[data-hb="apps"] .mod-row:active .mod-icon-box{transform:translateY(2px)}
  }
  @media (prefers-reduced-motion:reduce){ .hb-menu button b{transition:none} }
  `;
  (function () {
    if (document.getElementById('gn-home-menu-css')) return;
    var st = document.createElement('style'); st.id = 'gn-home-menu-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function abaAtual() {
    var t = ler(CHAVE);
    if (t === 'todas') return 'todas';
    return (t === 'numeros' || t === 'equipe' || t === 'apps') ? t : 'hoje';
  }
  window._homeMenuAba = abaAtual;

  // Home de UMA loja, de quem cuida dela: gerência, ou mestre/supervisão olhando a loja.
  function homeDeLoja() {
    var hs = document.getElementById('home-screen'), ds = document.getElementById('dash-section');
    if (!hs || hs.style.display === 'none') return false;
    if (ds && ds.style.display !== 'none') return false;
    var s = null; try { s = session; } catch (e) {}
    if (!s) return false;
    var ml = null; try { ml = masterLoja; } catch (e) {}
    var mestre = s.loja === 'GERAL' || !!(s.permissoes || {}).master;
    if (mestre) return !!ml;
    return CARGOS.indexOf(String(s.cargo || '').toLowerCase()) >= 0;
  }

  function el(id, tag, cls, pai, antes) {
    var e = document.getElementById(id);
    if (!e && pai) { e = document.createElement(tag); e.id = id; if (cls) e.className = cls; pai.insertBefore(e, antes || null); }
    return e;
  }

  // Parte vazia (ex.: o cargo não vê "Equipe e agenda") não fica em branco.
  var VAZIO = {
    numeros: ['home-sec-resultado', 'home-sec-fech', 'Os números da loja aparecem aqui assim que carregarem.'],
    equipe: ['home-sec-equipe', null, 'Nada de equipe e agenda pra hoje.']
  };
  function visivel(id) { var e = id && document.getElementById(id); return !!(e && e.style.display !== 'none' && e.innerHTML.trim() !== ''); }

  window._homeMenuAtualizar = function () {
    var hs = document.getElementById('home-screen');
    if (!hs) return;
    var aba = abaAtual();
    var ligado = aba !== 'todas' && homeDeLoja();
    var menu = el('hb-menu', 'nav', 'hb-menu', hs, null);
    if (menu && !menu.dataset.pronto) {
      menu.dataset.pronto = '1'; menu.setAttribute('aria-label', 'Partes da Home da loja');
      menu.addEventListener('click', function (e) { var b = e.target.closest('button[data-hb]'); if (b) window._homeMenuIr(b.getAttribute('data-hb')); });
    }
    var vazio = el('hb-vazio', 'div', 'hb-vazio', hs, document.getElementById('mod-list'));
    if (!ligado) {
      hs.removeAttribute('data-hb');
      document.body.classList.remove('hb-on', 'hb-anel-on');
      if (menu) menu.innerHTML = '';
      if (vazio) vazio.classList.remove('on');
      return;
    }
    hs.setAttribute('data-hb', aba);
    document.body.classList.add('hb-on');

    // "Precisa de você hoje": a mesma contagem do título da seção.
    var acao = document.getElementById('home-sec-acao');
    var n = acao && acao.style.display !== 'none' ? (parseInt(acao.dataset.n, 10) || 0) : 0;
    var html = ABAS.map(function (a) {
      var badge = a[0] === 'hoje' && n > 0 ? '<i>' + n + '</i>' : '';
      return '<button type="button" data-hb="' + a[0] + '" class="' + (aba === a[0] ? 'on' : '') + '"' + (aba === a[0] ? ' aria-current="page"' : '') +
        '><b>' + a[1] + '</b>' + a[2] + badge + '</button>';
    }).join('');
    if (menu.innerHTML !== html) menu.innerHTML = html;

    var vz = VAZIO[aba];
    if (vazio) {
      var mostra = !!vz && !visivel(vz[0]) && !visivel(vz[1]);
      vazio.classList.toggle('on', mostra);
      if (mostra && vazio.textContent !== vz[2]) vazio.textContent = vz[2];
    }

    // Círculo "falta N hoje" no topo, no lugar da fachada (os itens do Pra fazer hoje).
    var r = window._praHojeResumo;
    var sauda = document.querySelector('#hero .hero-saudacao');
    if (r && r.total > 0 && sauda) {
      var anel = el('hb-anel', 'div', '', sauda, null);
      // Tiago (18/12): "1/2" confundia com o 1 do card "Pra fazer hoje" (que conta o que falta)
      // e parecia ser da gerência ao lado. Agora o número é o que FALTA, igual ao card; o arco
      // continua mostrando a parte feita.
      var falta = r.total - r.feitos;
      var R = 31, C = 2 * Math.PI * R, p = r.feitos / r.total;
      var svg = '<svg viewBox="0 0 74 74" aria-hidden="true"><circle cx="37" cy="37" r="' + R + '" fill="none" stroke="rgba(127,127,127,.25)" stroke-width="8"/>' +
        '<circle cx="37" cy="37" r="' + R + '" fill="none" stroke="var(--cor)" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + (C * p).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg>' +
        '<div><span>' + (falta ? '<b>' + falta + '</b><small>' + (falta > 1 ? 'faltam' : 'falta') + ' hoje</small>' : '<b>✓</b><small>tudo feito</small>') + '</span></div>';
      if (anel.innerHTML !== svg) anel.innerHTML = svg;
      anel.setAttribute('aria-label', falta ? (falta + ' de ' + r.total + ' itens do Pra fazer hoje ' + (falta > 1 ? 'faltam' : 'falta')) : 'Pra fazer hoje: tudo feito');
      document.body.classList.add('hb-anel-on');
    } else {
      document.body.classList.remove('hb-anel-on');
    }
  };

  window._homeMenuIr = function (aba) {
    if (!ABAS.some(function (a) { return a[0] === aba; })) return;
    gravar(CHAVE, aba);
    window._homeMenuAtualizar();
    try { window.scrollTo({ top: 0 }); } catch (e) {}
  };
})();
