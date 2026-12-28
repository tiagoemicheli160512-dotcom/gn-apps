/* ── Pedidos: MENU DE BAIXO DE 5 (layout 2027) ──────────────────────────────────────────
   Só no celular (< 768 px) e com alguém logado: a fila de 20 botões do pé (.nav), que corria
   para o lado, some e entram:
     • um menu fixo: 📋 Pedido · 🚚 Entrega · 🧾 Provisões · ⚠️ Faltas · ☰ Mais;
     • dentro do Pedido, uma chave no topo com os pedidos (Geral, Edu, Oseas, Matheus,
       Hortifruti, Urgente);
     • o Mais abre uma folha com as outras abas, separadas em Compras, Estoque e Controles.

   Nada é apagado nem copiado: todo toque chama o setTab() de sempre (permissão, gravação do
   que estava sendo digitado, pedido avulso da Hortifruti e da Urgente). Quem vê cada aba é o
   mesmo de hoje: a aba só aparece se o botão dela na .nav estiver visível. Quem não tem as
   abas principais vê no lugar delas as que tem.

   Onde NÃO vale: computador, login, e aparelho com gn_pd_menu = 'antigo' (padrão das suítes,
   tests/_env.js). Teste: tests/e2e/e2e_pedidos_menu.js. */
(function () {
  'use strict';
  if (window.__gnPedidosMenu) return;
  window.__gnPedidosMenu = true;

  var CHAVE = 'gn_pd_menu';
  var GRUPO = [['pedido', '📋', 'Geral'], ['edu', '👤', 'Edu'], ['oseas', '👤', 'Oseas'], ['matheus', '👤', 'Matheus'],
    ['hortifruti', '🥬', 'Hortifruti'], ['urgente', '🚨', 'Urgente']];
  var OUTRAS = [['entrega', '🚚', 'Entrega', 'o que chegou nas lojas', ''], ['provisoes', '🧾', 'Provisões', 'o que está para chegar', ''],
    ['faltas-dia', '⚠️', 'Faltas', 'itens em falta nas lojas', ''],
    ['catalogo', '📦', 'Catálogo', 'produtos e preços', 'Compras'], ['fornecedores', '🏭', 'Fornecedores', 'cadastro e contatos', 'Compras'],
    ['fichas', '📚', 'Fichas', 'fichas técnicas', 'Compras'], ['historico', '📜', 'Histórico', 'pedidos anteriores', 'Compras'],
    ['barris', '🍺', 'Barris', 'cheios e vazios', 'Estoque'], ['producao', '🏭', 'Produção', 'o que a produção manda', 'Estoque'],
    ['terceiros', '🤝', 'Terceiros', 'saídas para terceiros', 'Estoque'], ['avarias', '⚠️', 'Avarias', 'perdas das lojas', 'Estoque'],
    ['carnes', '🥩', 'Carnes', 'controle das 4 carnes', 'Controles'], ['trios', '🎵', 'Trios', 'bandas e trios', 'Controles'],
    ['guia', '📖', 'Guia', 'passo a passo do app', 'Controles']];

  var css = `
  #pdm-menu,#pdm-veu,#pdm-grupo{display:none}
  @media (max-width:767px){
    body.pdm-on .nav{display:none!important}
    html.pdm-on,body.pdm-on{overflow-x:hidden;max-width:100%}
    body.pdm-on #pdm-menu{display:grid;grid-template-columns:repeat(var(--pdm-n,5),minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:100;
      background:#EEF1F4;border-top:1px solid rgba(232,88,10,.25);box-shadow:0 -4px 16px rgba(0,0,0,.06);
      padding:7px 4px calc(8px + env(safe-area-inset-bottom,0px))}
    #pdm-menu button{border:none;background:none;font-family:inherit;color:#4a4e58;display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11.5px;font-weight:800;min-height:54px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0;min-width:0}
    #pdm-menu button b{width:52px;max-width:100%;height:32px;border-radius:16px;display:grid;place-items:center;font-size:18px;line-height:1;transition:background .15s,transform .08s}
    #pdm-menu button.on{color:#1A1D23}
    #pdm-menu button.on b{background:color-mix(in srgb,#E8580A 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,#E8580A 50%,transparent)}
    #pdm-menu button:active b{transform:scale(.93)}
    .pdm-n{position:absolute;top:0;right:calc(50% - 30px);min-width:18px;height:18px;border-radius:9px;background:#dc2626;color:#fff;font-size:11px;font-weight:800;
      font-style:normal;line-height:18px;text-align:center;padding:0 4px;box-shadow:0 0 0 2px #EEF1F4}
    body.pdm-on .content{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    body.pdm-on #toast{bottom:calc(100px + env(safe-area-inset-bottom,0px))}
    body.pdm-on #gn-vendahist-faixa{bottom:calc(80px + env(safe-area-inset-bottom,0px))!important}
    body.pdm-on #gn-deploy-update-banner{bottom:calc(86px + env(safe-area-inset-bottom,0px))!important}

    body.pdm-on #pdm-grupo.on{display:grid;grid-template-columns:repeat(var(--pdm-g,3),minmax(0,1fr));gap:6px;padding:10px 12px 0}
    #pdm-grupo button{min-height:44px;border-radius:14px;border:1px solid rgba(0,0,0,.12);background:#fff;color:#1A1D23;font-family:inherit;font-size:13px;
      font-weight:700;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.06);padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #pdm-grupo button:active{transform:translateY(2px);box-shadow:none}
    #pdm-grupo button.on{background:#E8580A;border-color:#E8580A;color:#1A1D23;font-weight:800}

    body.pdm-on #pdm-veu.on{display:flex;position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);align-items:flex-end;justify-content:center}
    #pdm-veu .pdm-folha{background:#F1F2F5;width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:8px 14px calc(18px + env(safe-area-inset-bottom,0px));
      max-height:85vh;overflow-y:auto;box-sizing:border-box}
    #pdm-veu .pdm-pega{width:44px;height:5px;border-radius:3px;background:rgba(0,0,0,.15);margin:4px auto 10px}
    #pdm-veu h3{margin:12px 2px 8px;font-size:13px;color:#4a4e58}
    #pdm-veu .pdm-grade{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    #pdm-veu button{display:flex;align-items:center;gap:10px;border:1px solid rgba(0,0,0,.1);background:#fff;color:#1A1D23;border-radius:16px;padding:10px 12px;
      font-family:inherit;text-align:left;cursor:pointer;min-height:58px;box-shadow:0 2px 0 rgba(0,0,0,.06);position:relative;min-width:0}
    #pdm-veu button.on{border-color:#E8580A;box-shadow:inset 0 0 0 1px #E8580A}
    #pdm-veu .e{font-size:20px;flex-shrink:0}
    #pdm-veu .t{min-width:0}
    #pdm-veu .t b{display:block;font-size:14px}
    #pdm-veu .t span{display:block;font-size:12px;color:#4a4e58;line-height:1.25}
  }
  @media (max-width:345px){ #pdm-veu button{padding:10px 8px;gap:7px} #pdm-veu .t b{font-size:13px} #pdm-grupo button{font-size:12.5px;padding:0 2px} }
  @media (prefers-reduced-motion:reduce){ #pdm-menu button b{transition:none} }
  `;
  (function () {
    var st = document.createElement('style'); st.id = 'gn-pedidos-menu-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function nav() { return document.querySelector('#app .nav'); }
  function logado() { var a = document.getElementById('app'); try { return !!a && getComputedStyle(a).display !== 'none' && !!nav(); } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && celular() && logado(); }
  function classe(e, nome, sim) { if (e && e.classList.contains(nome) !== !!sim) e.classList.toggle(nome, !!sim); }
  function html(e, h) { if (e && e.__pdmHtml !== h) { e.__pdmHtml = h; e.innerHTML = h; } }
  function abaAtual() { try { return S.tab; } catch (e) { return 'pedido'; } }
  function botao(k) { return document.querySelector('#app .nav .nav-btn[data-tab="' + k + '"]'); }
  function visivel(k) { var b = botao(k); return !!b && b.style.display !== 'none'; }
  function numero(k) {
    if (k !== 'faltas-dia') return '';
    var b = document.getElementById('nav-faltas-badge');
    return b && b.style.display !== 'none' && b.textContent.trim() ? '<i class="pdm-n">' + b.textContent.replace(/[^0-9+]/g, '') + '</i>' : '';
  }

  // Os 4 lugares do menu: o grupo Pedido (se a pessoa tem algum) e as principais; quem não
  // tem uma delas ganha, na ordem, a próxima aba que tem.
  function montar() {
    var grupo = GRUPO.filter(function (g) { return visivel(g[0]); });
    var outras = OUTRAS.filter(function (o) { return visivel(o[0]); });
    var lugares = grupo.length ? 3 : 4;
    var fixos = outras.filter(function (o) { return o[0] !== 'guia'; }).slice(0, lugares);
    var resto = outras.filter(function (o) { return fixos.indexOf(o) < 0; });
    return { grupo: grupo, fixos: fixos, resto: resto };
  }

  function criar(tag, id, depoisDe) {
    var e = document.getElementById(id);
    if (e) return e;
    e = document.createElement(tag); e.id = id;
    if (depoisDe) depoisDe.parentNode.insertBefore(e, depoisDe); else document.body.appendChild(e);
    e.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-pdm]');
      if (b) window._pdMenuIr(b.getAttribute('data-pdm'));
      else if (id === 'pdm-veu' && ev.target === e) fecharMais();
    });
    return e;
  }

  var ultimoPedido = null;
  function atualizar() {
    var on = ligado();
    classe(document.documentElement, 'pdm-on', on);
    classe(document.body, 'pdm-on', on);
    if (!on) { fecharMais(); return; }
    var menu = criar('nav', 'pdm-menu'), veu = criar('div', 'pdm-veu');
    var faixa = criar('div', 'pdm-grupo', document.getElementById('content'));
    menu.setAttribute('aria-label', 'Menu do app Pedidos');
    var aba = abaAtual(), m = montar();
    var noGrupo = m.grupo.some(function (g) { return g[0] === aba; });
    if (noGrupo) ultimoPedido = aba;
    var noMais = m.resto.some(function (o) { return o[0] === aba; });
    var itens = [];
    if (m.grupo.length) itens.push(['_pedido', '📋', 'Pedido', noGrupo]);
    m.fixos.forEach(function (o) { itens.push([o[0], o[1], o[2], o[0] === aba]); });
    if (m.resto.length) itens.push(['_mais', '☰', 'Mais', noMais]);
    menu.style.setProperty('--pdm-n', String(itens.length));
    html(menu, itens.map(function (i) {
      return '<button type="button" data-pdm="' + i[0] + '"' + (i[3] ? ' class="on" aria-current="page"' : '') + '><b>' + i[1] + '</b>' + i[2] + numero(i[0]) + '</button>';
    }).join(''));
    classe(faixa, 'on', noGrupo && m.grupo.length > 1);
    faixa.style.setProperty('--pdm-g', String(Math.min(3, m.grupo.length)));
    html(faixa, m.grupo.map(function (g) {
      return '<button type="button" data-pdm="' + g[0] + '"' + (g[0] === aba ? ' class="on" aria-pressed="true"' : '') + '>' + g[1] + ' ' + g[2] + '</button>';
    }).join(''));
    var grupos = [];
    m.resto.forEach(function (o) { var t = o[4] || 'Compras'; if (grupos.indexOf(t) < 0) grupos.push(t); });
    html(veu, '<div class="pdm-folha" role="dialog" aria-label="Mais abas"><div class="pdm-pega"></div>' + grupos.map(function (t) {
      return '<h3>' + t + '</h3><div class="pdm-grade">' + m.resto.filter(function (o) { return (o[4] || 'Compras') === t; }).map(function (o) {
        return '<button type="button" data-pdm="' + o[0] + '"' + (o[0] === aba ? ' class="on"' : '') + '><span class="e">' + o[1] + '</span><span class="t"><b>' + o[2] + '</b><span>' + o[3] + '</span></span>' + numero(o[0]) + '</button>';
      }).join('') + '</div>';
    }).join('') + '</div>');
  }
  function fecharMais() { classe(document.getElementById('pdm-veu'), 'on', false); }

  window._pdMenuIr = function (k) {
    if (k === '_mais') { classe(document.getElementById('pdm-veu'), 'on', true); return; }
    fecharMais();
    // Pedido volta para o último pedido em que a pessoa estava; já nele, sobe a tela.
    if (k === '_pedido') { var g = montar().grupo.map(function (x) { return x[0]; }); k = g.indexOf(ultimoPedido) >= 0 ? ultimoPedido : g[0]; }
    if (k !== abaAtual()) { try { setTab(k); } catch (e) {} }
    try { window.scrollTo(0, 0); document.getElementById('content').scrollTop = 0; } catch (e) {}
    atualizar();
  };

  // O setTab() marca o botão da aba na .nav, as permissões escondem botões e o número das
  // faltas muda sozinho: basta observar a .nav (e o #app, que aparece depois do login).
  var agendado = false;
  function depois() { if (agendado) return; agendado = true; setTimeout(function () { agendado = false; try { atualizar(); } catch (e) {} }, 30); }
  function iniciar() {
    var n = nav(), a = document.getElementById('app');
    if (window.MutationObserver) {
      if (n) new MutationObserver(depois).observe(n, { attributes: true, subtree: true, childList: true, characterData: true, attributeFilter: ['class', 'style'] });
      if (a) new MutationObserver(depois).observe(a, { attributes: true, attributeFilter: ['class', 'style'] });
    }
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', depois); } catch (e) { window.addEventListener('resize', depois); }
    atualizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
