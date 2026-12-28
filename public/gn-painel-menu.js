/* ── Painel de Gestão: MENU DE BAIXO (Painel A, layout 2027) ────────────────────────────
   Pedido do Tiago (18/12/2026): "uns 3 layouts ... porque vai entrar 2027, queria trazer uma
   novidade". Ele viu 3 prévias, escolheu o Painel A ("menu embaixo"), pediu as cores de hoje e
   "os botões mais com cara de botão, acho muito quadrado". Regra dele: "Só quero a mudança
   mesmo no layout" — relatórios por WhatsApp, PDF e o resto continuam iguais.

   O que muda: no celular, com o Painel aberto (mestre/supervisão em "Todas as lojas"), um
   menu fixo no pé da tela com 5 botões. Cada botão mostra uma parte da MESMA tela de antes:
     🏠 Hoje  — o topo (Todas as lojas, chips), o Foco nas lojas, "Precisa de você hoje" e as
               linhas do acompanhamento (alertas, pendências, venda faltando, fechamento da
               semana, ciência do mês, férias, visitas);
     📊 Rede  — período, os 4 números e a venda dia a dia;
     🏪 Lojas — lojas contra a meta (+ atalho "vendas por loja em cards, tabela ou gráfico");
     🗂 Abas  — o Painel aba a aba, exatamente como era (gn_painel_modo = 'abas');
     ▦ Apps   — a grade de apps e o suporte técnico.
   Nada é apagado nem copiado: é tudo CSS em cima do HTML de sempre (#home-screen[data-pa]).
   Hoje/Rede/Lojas/Apps são a visão geral (gn_painel_modo = 'geral'); Abas é o aba a aba.
   Quem chama _vgModo/_vgIr (tocar num aviso leva pra aba certa) continua funcionando: o menu
   lê o modo a cada desenho e acende "Abas" sozinho.

   Onde NÃO vale: computador (≥768 px tem a barra lateral; a tela fica como antes) e loja
   específica (o menu some). gn_painel_aba = 'todas' desliga o menu e mostra tudo como antes —
   é o que as suítes usam (tests/_env.js), pra medir o Painel de sempre sem o menu na frente.
   Teste: tests/e2e/e2e_painel_menu.js. */
(function () {
  'use strict';
  var CHAVE_ABA = 'gn_painel_aba';        // 'hoje' | 'rede' | 'lojas' | 'abas' | 'apps' | 'todas'
  var CHAVE_MODO = 'gn_painel_modo';      // o da visão geral (gn-painel-geral.js)
  var ABAS = [
    ['hoje', '🏠', 'Hoje'], ['rede', '📊', 'Rede'], ['lojas', '🏪', 'Lojas'], ['abas', '🗂', 'Abas'], ['apps', '▦', 'Apps']
  ];

  var css = `
  .pa-menu{display:none}
  @media (max-width:767px){
    body.pa-on{padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))}
    body.pa-on .pa-menu{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:85;
      background:var(--chrome-bg2,#fff);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-top:1px solid var(--b2);
      padding:7px 6px calc(7px + env(safe-area-inset-bottom,0px))}
    .pa-menu button{border:none;background:none;font-family:inherit;color:var(--t3);display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11px;font-weight:800;min-height:52px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0}
    .pa-menu button b{width:56px;height:32px;border-radius:16px;display:grid;place-items:center;font-size:19px;line-height:1;transition:background .15s,transform .08s}
    .pa-menu button.on{color:var(--t1)}
    .pa-menu button.on b{background:color-mix(in srgb,var(--cor) 45%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--cor) 70%,transparent)}
    .pa-menu button:active b{transform:scale(.93)}
    .pa-menu button i{position:absolute;top:-2px;right:calc(50% - 30px);background:#ef4444;color:#fff;font-style:normal;font-size:10px;font-weight:800;
      border-radius:999px;padding:1px 5px;min-width:16px;text-align:center}

    /* O que cada botão mostra. Hoje: tudo o que não é das outras partes. */
    body.pa-on #hero-apps-btn{display:none!important}
    body.pa-on .vg-chave{display:none!important}
    body.pa-on .vg-ir{display:none!important}
    #home-screen[data-pa="hoje"] #mod-list,#home-screen[data-pa="hoje"] #suporte-tecnico{display:none!important}
    #home-screen[data-pa="hoje"] .vg-p:not(.vg-p-hoje){display:none!important}
    #home-screen[data-pa="hoje"] .dash-wrap.vg-geral > #painel-topo{display:block!important}
    #home-screen[data-pa="hoje"] #painel-topo::before{content:"Acompanhamento";display:block;font-size:11px;font-weight:800;letter-spacing:.6px;
      text-transform:uppercase;color:var(--t2);margin:18px 2px 8px}
    #home-screen[data-pa="rede"] > :not(.app-hdr):not(#hero):not(#dash-section):not(.pa-menu):not(#pt-folha),
    #home-screen[data-pa="lojas"] > :not(.app-hdr):not(#hero):not(#dash-section):not(.pa-menu):not(#pt-folha),
    #home-screen[data-pa="abas"] > :not(.app-hdr):not(#hero):not(#dash-section):not(.pa-menu):not(#pt-folha),
    #home-screen[data-pa="apps"] > :not(.app-hdr):not(#hero):not(#mod-list):not(#suporte-tecnico):not(.pa-menu):not(#pt-folha){display:none!important}
    #home-screen[data-pa="rede"] .vg-p:not(.vg-p-rede){display:none!important}
    #home-screen[data-pa="lojas"] .vg-p:not(.vg-p-lojas){display:none!important}
    #home-screen[data-pa="rede"] .vg-p .vg-sec,#home-screen[data-pa="lojas"] .vg-p .vg-sec{margin-top:4px}
    #home-screen[data-pa="apps"] #mod-list{margin-top:6px}

    /* Botões com cara de botão (Tiago: "acho muito quadrado"): redondos, em relevo, afundam ao
       tocar. Só no Painel com o menu — a Home da loja fica como está. */
    body.pa-on{--pa-sobe:0 3px 0 rgba(0,0,0,.10),0 5px 12px rgba(0,0,0,.07)}
    :root[data-tema="escuro"] body.pa-on{--pa-sobe:0 3px 0 rgba(0,0,0,.55),0 5px 12px rgba(0,0,0,.35)}
    body.pa-on .hero-sel-btn{box-shadow:var(--pa-sobe);padding:8px 14px;font-size:12px}
    body.pa-on .vg-per .vg-per-t{border-radius:999px;padding:3px;gap:2px}
    body.pa-on .vg-per .vg-per-t button{border-radius:999px;padding:8px 14px;font-size:12px}
    body.pa-on .vg-per .vg-per-t button.on,body.pa-on .dash-tab.on,body.pa-on .dash-grupo.on,body.pa-on .view-tog button.on{
      box-shadow:0 3px 0 color-mix(in srgb,var(--cor) 60%,#000),0 5px 12px rgba(0,0,0,.14)!important}
    body.pa-on .dash-tab,body.pa-on .view-tog button{border-radius:999px!important;padding:9px 15px!important;font-size:11.5px!important}
    body.pa-on .dash-tab:not(.on),body.pa-on .view-tog button:not(.on),body.pa-on .dash-grupo:not(.on){background:var(--s2)!important;box-shadow:var(--pa-sobe)!important}
    body.pa-on .dash-grupo{border-radius:16px!important}
    body.pa-on .period-toggle{border-radius:999px!important;padding:3px!important;gap:2px}
    body.pa-on .period-toggle button{border-radius:999px!important}
    body.pa-on .period-toggle button.on{box-shadow:0 3px 0 color-mix(in srgb,var(--cor) 60%,#000),0 5px 12px rgba(0,0,0,.14)!important}
    body.pa-on .period-toggle button:active{transform:translateY(2px)}
    body.pa-on .dash-tab:active,body.pa-on .dash-grupo:active,body.pa-on .view-tog button:active,body.pa-on .vg-per-t button:active,
    body.pa-on .vg-vendas-em button:active,body.pa-on .hero-sel-btn:active{transform:translateY(2px)}
    body.pa-on .vg-kpi,body.pa-on .vg-card,body.pa-on .vg-rec{border-radius:20px;box-shadow:var(--pa-sobe)}
    body.pa-on .vg-kpi.toca:active,body.pa-on .vg-rec:active,body.pa-on .vg-av:active{transform:translateY(2px)}
    body.pa-on .vg-av{border-radius:18px}
    body.pa-on .vg-av .seta,body.pa-on .vg-rec .seta{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--s2);
      border:1px solid var(--b2);box-shadow:var(--pa-sobe);color:var(--t2);flex-shrink:0;padding-bottom:2px}
    body.pa-on .vg-vendas-em button{box-shadow:var(--pa-sobe)}
    body.pa-on .pt-lista{border-radius:20px!important}
    body.pa-on .pt-row > div > span:last-child{width:32px;height:32px;border-radius:50%;display:grid!important;place-items:center;background:var(--s2);
      border:1px solid var(--b2);box-shadow:var(--pa-sobe);color:var(--t2)!important}
    #home-screen[data-pa="apps"] .mod-row{background:none!important;border:none!important;box-shadow:none!important;padding:6px 2px}
    #home-screen[data-pa="apps"] .mod-icon-box{width:58px;height:58px;border-radius:50%!important;font-size:25px;box-shadow:var(--pa-sobe);background:var(--s2)!important;
      border:1px solid var(--b2)!important;display:grid;place-items:center}
    #home-screen[data-pa="apps"] .mod-row:active .mod-icon-box{transform:translateY(2px)}
  }
  @media (prefers-reduced-motion:reduce){ .pa-menu button b{transition:none} }
  `;
  function injetarCss() {
    if (document.getElementById('gn-painel-menu-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-menu-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }
  injetarCss();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // Qual parte está aberta. O modo da visão geral manda: quem foi pro aba a aba (por um
  // aviso, por exemplo) está em "Abas"; quem voltou pra visão geral não fica preso em "Abas".
  function abaAtual() {
    var t = ler(CHAVE_ABA);
    if (t === 'todas') return 'todas';
    var m = ler(CHAVE_MODO) === 'abas' ? 'abas' : 'geral';
    if (m === 'abas') return 'abas';
    return (t === 'rede' || t === 'lojas' || t === 'apps') ? t : 'hoje';
  }
  window._painelMenuAba = abaAtual;

  function painelVisivel() {
    var ds = document.getElementById('dash-section');
    var hs = document.getElementById('home-screen');
    return !!(ds && hs && ds.style.display !== 'none' && hs.style.display !== 'none');
  }

  function menuEl() {
    var hs = document.getElementById('home-screen');
    if (!hs) return null;
    var m = document.getElementById('pa-menu');
    if (!m) {
      m = document.createElement('nav');
      m.id = 'pa-menu'; m.className = 'pa-menu'; m.setAttribute('aria-label', 'Partes do Painel');
      m.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-pa]');
        if (b) window._painelMenuIr(b.getAttribute('data-pa'));
      });
      hs.appendChild(m);
    }
    return m;
  }

  window._painelMenuAtualizar = function () {
    var hs = document.getElementById('home-screen');
    if (!hs) return;
    var aba = abaAtual();
    var ligado = aba !== 'todas' && painelVisivel();
    var m = menuEl();
    if (!ligado) {
      hs.removeAttribute('data-pa');
      document.body.classList.remove('pa-on');
      if (m) m.innerHTML = '';
      return;
    }
    hs.setAttribute('data-pa', aba);
    document.body.classList.add('pa-on');
    var n = typeof window._vgNumAvisos === 'number' ? window._vgNumAvisos : 0;
    var html = ABAS.map(function (a) {
      var badge = a[0] === 'hoje' && n > 0 ? '<i>' + n + '</i>' : '';
      return '<button type="button" data-pa="' + a[0] + '" class="' + (aba === a[0] ? 'on' : '') + '"' + (aba === a[0] ? ' aria-current="page"' : '') +
        '><b>' + a[1] + '</b>' + a[2] + badge + '</button>';
    }).join('');
    if (m.innerHTML !== html) m.innerHTML = html;
  };

  window._painelMenuIr = function (aba) {
    if (!ABAS.some(function (a) { return a[0] === aba; })) return;
    gravar(CHAVE_ABA, aba);
    gravar(CHAVE_MODO, aba === 'abas' ? 'abas' : 'geral');
    try { renderDashboard(); } catch (e) { window._painelMenuAtualizar(); }
    try { window.scrollTo({ top: 0 }); } catch (e) {}
  };
})();
