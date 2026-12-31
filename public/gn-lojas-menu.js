/* ── Lojas: MENU DE BAIXO DE 5 (layout 2027) ────────────────────────────────────────────
   Pedido do Tiago (22/12/2026): entre 3 prévias do app Lojas (menu embaixo, rotina da
   semana, painel com botões), escolheu a "Menu embaixo" — o mesmo jeito do Caixa,
   Check-list e Gorjetas.

   O que muda, só no celular (< 768 px) e com alguém logado:
     • a fila de botões do pé (#nav), que corria para o lado com 11 abas, some e entra um
       menu de 5 botões fixos: 🏠 Início · 📋 Pedido · ✅ Entrega · 🧾 Notas · ☰ Mais;
     • o Mais abre uma folha com as outras abas (Entradas, Estoque, Hortifruti, Vínculos,
       Transferências, Barris, Avarias, Guia e, para o mestre, as abas só dele);
     • o pontinho de aviso de cada aba (dot-*) continua aparecendo, com a MESMA cor de hoje
       (âmbar no Pedido = já tem item preenchido; verde, roxo, vermelho...), no botão dela ou no Mais.

   Nada é apagado nem copiado. Os botões chamam o goTab() de sempre — e é ele quem decide
   as travas (nota fiscal, entrega vencida, empréstimo, barris). Quem vê cada aba continua
   sendo o mesmo de hoje: o menu só mostra a aba cujo botão do #nav está visível (permissão
   lojas_abas, fluxo antigo só do mestre, Fichas/Gestão só mestre/compras). O estoquista
   (lojas_abas pedido/entrega) vê Pedido, Entrega e Mais (com o Guia).

   Onde NÃO vale: computador (≥ 768 px), tela de login, e quando o aparelho tem
   gn_lj_menu = 'antigo' — é o padrão das suítes (tests/_env.js).
   Teste: tests/e2e/e2e_lojas_menu.js. */
(function () {
  'use strict';
  if (window.__gnLojasMenu) return;
  window.__gnLojasMenu = true;

  var CHAVE = 'gn_lj_menu';   // 'antigo' desliga
  var MENU = [['home', '🏠', 'Início'], ['pedido', '📋', 'Pedido'], ['entrega', '✅', 'Entrega'], ['notas', '🧾', 'Notas'], ['mais', '☰', 'Mais']];
  var MAIS = [['entradas', '📦', 'Entradas', 'notas fiscais e recebimentos'], ['estoque', '🛒', 'Estoque', 'saldo e mínimos'],
    ['hortifruti', '🥬', 'Hortifruti', 'pedido de hortifruti'], ['vinculos', '🔗', 'Vínculos', 'item da nota ↔ insumo'],
    ['transf', '⇄', 'Transferências', 'entre lojas'], ['barris', '🍺', 'Barris', 'contagem e validade'],
    ['avarias', '⚠️', 'Avarias', 'peças com problema'], ['guia', '📖', 'Guia', 'passo a passo do app'],
    ['fichas', '📚', 'Fichas', 'só mestre e compras'], ['vendas', '💰', 'Vendas', 'fluxo antigo, só mestre'],
    ['contagem', '🔢', 'Contagem', 'fluxo antigo, só mestre'], ['relatorio', '📊', 'Relatório', 'fluxo antigo, só mestre'],
    ['gestao', '⚙️', 'Gestão', 'só mestre e compras']];

  var css = `
  #ljm-menu,#ljm-veu{display:none}
  @media (max-width:767px){
    body.ljm-on #nav{display:none!important}
    html.ljm-on,body.ljm-on{overflow-x:hidden;max-width:100%}
    body.ljm-on #ljm-menu{display:grid;grid-template-columns:repeat(var(--ljm-n,5),minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:30;
      background:var(--s2);border-top:1px solid rgba(232,88,10,.25);box-shadow:0 -4px 16px rgba(0,0,0,.06);
      padding:7px 4px calc(8px + env(safe-area-inset-bottom,0px))}
    #ljm-menu button{border:none;background:none;font-family:inherit;color:var(--t3);display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11px;font-weight:800;min-height:54px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0;min-width:0}
    #ljm-menu button b{width:52px;max-width:100%;height:32px;border-radius:16px;display:grid;place-items:center;font-size:18px;line-height:1;transition:background .15s,transform .08s}
    #ljm-menu button.on{color:var(--t1)}
    #ljm-menu button.on b{background:color-mix(in srgb,#E8580A 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,#E8580A 50%,transparent)}
    #ljm-menu button:active b{transform:scale(.93)}
    #ljm-menu button i{position:absolute;top:2px;right:calc(50% - 26px);width:9px;height:9px;border-radius:50%;box-shadow:0 0 0 2px var(--s2)}
    body.ljm-on #content{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    body.ljm-on #gn-vendahist-faixa{bottom:calc(80px + env(safe-area-inset-bottom,0px))!important}
    body.ljm-on #gn-deploy-update-banner{bottom:calc(86px + env(safe-area-inset-bottom,0px))!important}

    body.ljm-on #ljm-veu.on{display:flex;position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);align-items:flex-end;justify-content:center}
    #ljm-veu .ljm-folha{background:var(--s1,#F1F2F5);width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:8px 14px calc(18px + env(safe-area-inset-bottom,0px));max-height:85vh;overflow-y:auto;box-sizing:border-box}
    #ljm-veu .ljm-pega{width:44px;height:5px;border-radius:3px;background:rgba(0,0,0,.15);margin:4px auto 10px}
    #ljm-veu h3{margin:0 2px 10px;font-size:16px;color:var(--t1)}
    #ljm-veu button{display:flex;align-items:center;gap:12px;width:100%;border:1px solid rgba(0,0,0,.1);background:var(--s2);color:var(--t1);
      border-radius:16px;padding:12px 14px;margin-bottom:8px;font-family:inherit;text-align:left;cursor:pointer;min-height:56px;box-shadow:0 2px 0 rgba(0,0,0,.06);position:relative}
    #ljm-veu button.on{border-color:#E8580A}
    #ljm-veu button .e{font-size:20px;width:26px;text-align:center}
    #ljm-veu button .t{flex:1;min-width:0}
    #ljm-veu button .t b{display:block;font-size:14.5px}
    #ljm-veu button .t span{display:block;font-size:12px;color:var(--t3)}
    #ljm-veu button i{width:9px;height:9px;border-radius:50%}
  }
  @media (prefers-reduced-motion:reduce){ #ljm-menu button b{transition:none} }
  `;
  (function () {
    if (document.getElementById('gn-lojas-menu-css')) return;
    var st = document.createElement('style'); st.id = 'gn-lojas-menu-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function logado() { try { return !!usuarioAtual && !!document.getElementById('nav'); } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && celular() && logado(); }
  function classe(e, nome, sim) { if (e && e.classList.contains(nome) !== !!sim) e.classList.toggle(nome, !!sim); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function html(e, h) { if (e && e.innerHTML !== h) e.innerHTML = h; }
  function abaAtual() { try { return tab; } catch (e) { return 'home'; } }
  // A aba aparece no menu só se o botão dela no #nav de sempre estiver visível — é lá que o
  // app aplica permissão, fluxo antigo e Fichas/Gestão. Avarias não tem botão no #nav (abre
  // pelo Início); segue só a permissão.
  function visivel(k) {
    if (k === 'mais' || k === 'guia') return true;
    if (k === 'avarias') { try { return !abasPermitidas || abasPermitidas.indexOf('avarias') >= 0; } catch (e) { return true; } }
    var b = document.getElementById('nav-' + k);
    if (!b) return false;
    if (b.style.display === 'none' || b.classList.contains('hidden')) return false;
    try { return getComputedStyle(b).display !== 'none'; } catch (e) { return true; }
  }
  function temAviso(k) { var d = document.getElementById('dot-' + k); return !!d && !d.classList.contains('hidden'); }
  // Cada pontinho do #nav tem a cor do que ele quer dizer, e nem todo é pendência: o do Pedido
  // (âmbar) acende quando já há item preenchido; Hortifruti é verde; Estoque e Barris vermelhos.
  // O menu repete a MESMA cor. No Mais vale a do aviso mais forte entre as abas de dentro.
  var PESO = { '#dc2626': 0, '#d97706': 1, '#8b5cf6': 2, '#16a34a': 3 };
  function corAviso(k) { var d = document.getElementById('dot-' + k); return d ? (d.style.background || d.style.backgroundColor || '#ef4444') : '#ef4444'; }
  function hex(c) { var m = String(c).match(/rgb\((\d+),\s*(\d+),\s*(\d+)/); return m ? '#' + [m[1], m[2], m[3]].map(function (n) { return ('0' + (+n).toString(16)).slice(-2); }).join('') : String(c).toLowerCase(); }
  function peso(c) { var h = hex(c); return h in PESO ? PESO[h] : 0; }
  function bolinha(cor) { return '<i style="background:' + esc(cor) + '"></i>'; }

  function garantir() {
    var menu = document.getElementById('ljm-menu');
    if (!menu) {
      menu = document.createElement('nav'); menu.id = 'ljm-menu'; menu.setAttribute('aria-label', 'Menu do app Lojas');
      document.body.appendChild(menu);
      menu.addEventListener('click', function (e) { var b = e.target.closest('button[data-ljm]'); if (b) window._ljMenuIr(b.getAttribute('data-ljm')); });
    }
    var veu = document.getElementById('ljm-veu');
    if (!veu) {
      veu = document.createElement('div'); veu.id = 'ljm-veu';
      document.body.appendChild(veu);
      veu.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-ljm-mais]');
        if (b) { fecharMais(); window._ljMenuIr(b.getAttribute('data-ljm-mais')); return; }
        if (e.target === veu) fecharMais();
      });
    }
    return menu;
  }

  function atualizar() {
    var on = ligado();
    classe(document.documentElement, 'ljm-on', on);
    classe(document.body, 'ljm-on', on);
    if (!on) { fecharMais(); return; }
    var menu = garantir();
    var aba = abaAtual();
    var mais = MAIS.filter(function (m) { return visivel(m[0]); });
    var naMais = mais.some(function (m) { return m[0] === aba; });
    var coresMais = mais.filter(function (m) { return temAviso(m[0]); }).map(function (m) { return corAviso(m[0]); })
      .sort(function (a, b) { return peso(a) - peso(b); });
    var itens = MENU.filter(function (m) { return visivel(m[0]); });
    menu.style.setProperty('--ljm-n', String(itens.length));
    html(menu, itens.map(function (m) {
      var on2 = m[0] === aba || (m[0] === 'mais' && naMais);
      var dot = m[0] === 'mais' ? (coresMais.length ? bolinha(coresMais[0]) : '') : (temAviso(m[0]) ? bolinha(corAviso(m[0])) : '');
      return '<button type="button" data-ljm="' + m[0] + '" class="' + (on2 ? 'on' : '') + '"' + (on2 ? ' aria-current="page"' : '') + '><b>' + m[1] + '</b>' + m[2] + dot + '</button>';
    }).join(''));
    html(document.getElementById('ljm-veu'), '<div class="ljm-folha" role="dialog" aria-label="Mais abas"><div class="ljm-pega"></div><h3>Mais</h3>' +
      mais.map(function (m) {
        return '<button type="button" data-ljm-mais="' + m[0] + '" class="' + (m[0] === aba ? 'on' : '') + '"><span class="e">' + m[1] + '</span><span class="t"><b>' + esc(m[2]) + '</b><span>' + esc(m[3]) + '</span></span>' + (temAviso(m[0]) ? bolinha(corAviso(m[0])) : '') + '<span>›</span></button>';
      }).join('') + '</div>');
  }

  function abrirMais() { var v = document.getElementById('ljm-veu'); if (v) classe(v, 'on', true); }
  function fecharMais() { var v = document.getElementById('ljm-veu'); if (v) classe(v, 'on', false); }

  window._ljMenuIr = function (aba) {
    if (aba === 'mais') { abrirMais(); return; }
    try { goTab(aba); } catch (e) {}
    try { window.scrollTo(0, 0); } catch (e) {}
    atualizar();
  };
  window._ljMenuAtualizar = atualizar;
  // O computador (gn-lojas-central.js) usa a mesma lista de abas, a mesma permissão e as mesmas cores de aviso.
  window._ljMenu = { visivel: visivel, temAviso: temAviso, corAviso: corAviso, peso: peso, logado: logado, menu: MENU, mais: MAIS };
  window._ljMenuParte = function () { return document.body.classList.contains('ljm-on') ? abaAtual() : 'antigo'; };

  // O render() de sempre redesenha a aba, liga/desliga botões do #nav e acende os pontinhos;
  // o menu vem logo depois. Os pontinhos também mudam por fora do render (carregamentos em
  // segundo plano), então o #nav é observado.
  function embrulhar() {
    var orig = window.render;
    if (typeof orig !== 'function' || orig.__ljm) return;
    var novo = function () { var r = orig.apply(this, arguments); try { atualizar(); } catch (e) {} return r; };
    novo.__ljm = true;
    window.render = novo;
  }
  var agendado = false;
  function depois() { if (agendado) return; agendado = true; setTimeout(function () { agendado = false; try { atualizar(); } catch (e) {} }, 50); }
  function iniciar() {
    embrulhar();
    var nav = document.getElementById('nav');
    if (nav && window.MutationObserver && !nav.__ljm) {
      nav.__ljm = true;
      new MutationObserver(depois).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
    }
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', atualizar); } catch (e) { window.addEventListener('resize', atualizar); }
    atualizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.addEventListener('load', function () { embrulhar(); atualizar(); });
})();
