/* ── Manutenção: MENU DE BAIXO (layout 2027) ───────────────────────────────────────────
   Pedido do Tiago (22/12/2026): entre 3 prévias do app Manutenção (menu embaixo, fila por
   urgência, painel por tipo), escolheu a "Menu embaixo" — o mesmo jeito do Caixa, do
   Check-list, das Gorjetas e do Lojas.

   O que muda, só no celular (< 768 px) e com o app aberto (#app à vista):
     • a fila de 13 botões do pé (Guia, um por tipo, Visitas, Gastos, Relatórios,
       Auditoria e, para o mestre, Registrar), que corria para o lado, some e entra um menu
       de 5: 🛠️ Chamados · 📍 Visitas · 💰 Gastos · 📊 Relatórios · ☰ Mais;
     • o Mais abre uma folha com Auditoria, Guia e (mestre) Registrar;
     • em Chamados, um número grande no topo (chamados pendentes da loja/período escolhidos,
       com quantos urgentes) e os tipos viram filtros com o número de pendentes de cada um:
       "Todos" mais só os tipos que têm algo pendente (e o tipo aberto, mesmo com zero).
       O celular abre em "Todos".

   Nada é apagado nem copiado. Os botões chamam o setFiltro() de sempre e a lista embaixo
   é a de sempre (renderLista, com os mesmos cartões, fotos, prazos e botões). "Todos" é o
   mesmo filtro sem o tipo (S.filtro = 'Todos', tratado em renderLista). Quem vê qual loja
   continua igual (getItensFiltradosPorLojaEPeriodo).

   Onde NÃO vale: computador (≥ 768 px, lá é a barra lateral), tela de login, e quando o
   aparelho tem gn_mn_menu = 'antigo' — é o padrão das suítes (tests/_env.js), que foram
   escritas com a fila de botões à vista.
   Teste: tests/e2e/e2e_manutencao_menu.js. */
(function () {
  'use strict';
  if (window.__gnManutMenu) return;
  window.__gnManutMenu = true;

  var CHAVE = 'gn_mn_menu';   // 'antigo' desliga
  var MENU = [['Chamados', '🛠️', 'Chamados'], ['Visitas', '📍', 'Visitas'], ['Gastos', '💰', 'Gastos'], ['Relatórios', '📊', 'Relatórios'], ['mais', '☰', 'Mais']];
  if (window._mnEnxuto && _mnEnxuto()) MENU = MENU.filter(function (m) { return m[0] !== 'Gastos'; });   // nunca teve registro (02/01/2027)
  var MAIS = [['Auditoria', '📜', 'Auditoria', 'histórico de alterações'], ['Guia', '📖', 'Guia', 'passo a passo do app'],
    ['Registrar', '📋', 'Registrar', 'lançar um chamado oficial', true]];
  var FORA_CHAMADOS = ['Visitas', 'Gastos', 'Relatórios', 'Auditoria', 'Guia', 'Registrar', 'Utensílios'];

  var css = `
  #mnm-menu,#mnm-veu,.mnm-topo{display:none}
  @media (max-width:767px){
    body.mnm-on #botNav{display:none!important}
    html.mnm-on,body.mnm-on{overflow-x:hidden;max-width:100%}
    body.mnm-on #mnm-menu{display:grid;grid-template-columns:repeat(${MENU.length},minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:31;
      width:100%;box-sizing:border-box;background:var(--card);border-top:1px solid var(--card2);box-shadow:0 -4px 16px rgba(0,0,0,.06);
      padding:7px 4px calc(8px + env(safe-area-inset-bottom,0px))}
    #mnm-menu button{border:none;background:none;font-family:inherit;color:var(--mut);display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11px;font-weight:800;min-height:54px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0;min-width:0}
    #mnm-menu button b{width:52px;max-width:100%;height:32px;border-radius:16px;display:grid;place-items:center;font-size:18px;line-height:1;transition:background .15s,transform .08s}
    #mnm-menu button.on{color:var(--txt)}
    #mnm-menu button.on b{background:color-mix(in srgb,var(--laranja,#E8580A) 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--laranja,#E8580A) 50%,transparent)}
    #mnm-menu button:active b{transform:scale(.93)}
    #mnm-menu button i{position:absolute;top:-2px;right:calc(50% - 30px);background:#DC2626;color:#fff;font-style:normal;font-size:10px;font-weight:800;
      border-radius:999px;padding:1px 5px;min-width:16px;text-align:center}
    body.mnm-on .items{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    body.mnm-on #toast{bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    /* Faixas presas no pé por outros arquivos (venda de 2026, versão nova) sobem acima do menu. */
    body.mnm-on #gn-vendahist-faixa{bottom:calc(80px + env(safe-area-inset-bottom,0px))!important}
    body.mnm-on #gn-deploy-update-banner{bottom:calc(86px + env(safe-area-inset-bottom,0px))!important}

    body.mnm-on #mnm-veu.on{display:flex;position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);align-items:flex-end;justify-content:center}
    #mnm-veu .mnm-folha{background:var(--bg);width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:8px 14px calc(18px + env(safe-area-inset-bottom,0px));max-height:85vh;overflow-y:auto;box-sizing:border-box}
    #mnm-veu .mnm-pega{width:44px;height:5px;border-radius:3px;background:var(--card2);margin:4px auto 10px}
    #mnm-veu h3{margin:0 2px 10px;font-size:16px;color:var(--txt)}
    #mnm-veu button{display:flex;align-items:center;gap:12px;width:100%;border:1px solid var(--card2);background:var(--card);color:var(--txt);
      border-radius:16px;padding:12px 14px;margin-bottom:8px;font-family:inherit;text-align:left;cursor:pointer;min-height:56px;box-shadow:0 2px 0 rgba(0,0,0,.06)}
    #mnm-veu button.on{border-color:var(--laranja)}
    #mnm-veu button .e{font-size:20px}
    #mnm-veu button .t{flex:1;min-width:0}
    #mnm-veu button .t b{display:block;font-size:14.5px}
    #mnm-veu button .t span{display:block;font-size:12px;color:var(--mut)}

    body.mnm-on .mnm-topo{display:block;margin:0 0 4px}
    .mnm-hero{text-align:center;background:var(--card);border:1px solid var(--card2);border-radius:18px;padding:14px 12px 12px}
    .mnm-hero .n{font-size:34px;font-weight:900;line-height:1.05;color:var(--laranja);font-variant-numeric:tabular-nums}
    .mnm-hero .n.ok{color:var(--ok,#16A34A)}
    .mnm-hero .l{font-size:13.5px;font-weight:800;color:var(--txt);margin-top:4px}
    .mnm-hero .s{font-size:12px;color:var(--mut);margin-top:2px}
    .mnm-hero .s b{color:var(--erro)}
    .mnm-tipos{display:flex;flex-wrap:wrap;gap:6px;padding:10px 0 2px}
    .mnm-tipos button{border:1px solid var(--card2);background:var(--card);color:var(--txt);border-radius:999px;padding:7px 12px;font-size:12.5px;font-weight:800;
      font-family:inherit;cursor:pointer;min-height:36px;box-shadow:0 2px 0 rgba(0,0,0,.06)}
    .mnm-tipos button.on{background:var(--laranja);border-color:var(--laranja);color:#fff}
  }
  @media (prefers-reduced-motion:reduce){ #mnm-menu button b{transition:none} }
  `;
  (function () {
    if (document.getElementById('gn-manut-menu-css')) return;
    var st = document.createElement('style'); st.id = 'gn-manut-menu-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function appNaTela() { var a = document.getElementById('app'); return !!a && !a.classList.contains('hidden') && a.style.display !== 'none'; }
  function quer() { return ler(CHAVE) !== 'antigo' && celular(); }
  function ligado() { return quer() && appNaTela(); }
  function classe(e, nome, sim) { if (e && e.classList.contains(nome) !== !!sim) e.classList.toggle(nome, !!sim); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function html(e, h) { if (e && e.innerHTML !== h) e.innerHTML = h; }
  function filtro() { try { return S.filtro; } catch (e) { return ''; } }
  function mestre() { try { return !!isMaster(); } catch (e) { return false; } }
  function emChamados() { return FORA_CHAMADOS.indexOf(filtro()) < 0; }
  function curto(k) { return k === 'Utensílio / Louça' ? 'Louça' : k === 'Ar Condicionado' ? 'Ar Cond.' : k === 'Fogão/Fritadeira' ? 'Fogão' : k; }

  // Pendentes da loja escolhida, de qualquer data (getItensChamados) — a mesma base da lista (só leitura).
  function contas() {
    try {
      var base = (typeof getItensChamados === 'function' ? getItensChamados() : getItensFiltradosPorLojaEPeriodo()).filter(function (m) { return m.status !== 'Resolvido'; });
      var porTipo = {};
      base.forEach(function (m) { var t = m.tipo || 'Estrutura'; porTipo[t] = (porTipo[t] || 0) + 1; });
      var urg = base.filter(function (m) { return m.prioridade === 'Urgente'; }).length;
      return { total: base.length, urg: urg, porTipo: porTipo, sep: typeof _separadoTxt === 'function' ? _separadoTxt(base) : '', atraso: window._mnLista ? window._mnLista.atraso(base) : 0, lista: !!(window._mnLista && window._mnLista.ligado()) };
    } catch (e) { return null; }
  }

  function topoHtml(c) {
    if (!c) return '';
    var f = filtro();
    var hero = c.total
      ? '<div class="n">' + c.total + '</div><div class="l">' + (c.total === 1 ? 'chamado pendente' : 'chamados pendentes') + '</div><div class="s">' +
        (c.urg ? '<b>' + c.urg + (c.urg === 1 ? ' urgente' : ' urgentes') + '</b>' : 'nenhum urgente') + (c.lista ? (c.atraso ? ' · <b>' + c.atraso + ' fora do prazo</b>' : ' · todos no prazo') : c.sep ? ' · ' + esc(c.sep) : '') + '</div>'
      : '<div class="n ok">0</div><div class="l">chamados pendentes</div><div class="s">nada esperando conserto</div>';
    var tipos = [];
    try { tipos = TIPOS.filter(function (t) { return c.porTipo[t.key] || t.key === f; }); } catch (e) {}
    var chips = '<button type="button" data-mnm-tipo="Todos" class="' + (f === 'Todos' ? 'on' : '') + '">Todos ' + c.total + '</button>' +
      tipos.map(function (t) {
        return '<button type="button" data-mnm-tipo="' + esc(t.key) + '" class="' + (f === t.key ? 'on' : '') + '">' + t.icon + ' ' + esc(curto(t.key)) + ' ' + (c.porTipo[t.key] || 0) + '</button>';
      }).join('');
    return '<div class="mnm-topo" id="mnm-topo"><div class="mnm-hero">' + hero + '</div><div class="mnm-tipos">' + chips + '</div></div>';
  }

  function garantir() {
    var menu = document.getElementById('mnm-menu');
    if (!menu) {
      menu = document.createElement('nav'); menu.id = 'mnm-menu'; menu.setAttribute('aria-label', 'Menu do app Manutenção');
      document.body.appendChild(menu);
      menu.addEventListener('click', function (e) { var b = e.target.closest('button[data-mnm]'); if (b) window._mnMenuIr(b.getAttribute('data-mnm')); });
    }
    var veu = document.getElementById('mnm-veu');
    if (!veu) {
      veu = document.createElement('div'); veu.id = 'mnm-veu';
      document.body.appendChild(veu);
      veu.addEventListener('click', function (e) {
        var l = e.target.closest('button[data-mnm-lista]');
        if (l) { fecharMais(); window._mnListaTrocar(l.getAttribute('data-mnm-lista')); atualizar(); return; }
        var b = e.target.closest('button[data-mnm-mais]');
        if (b) { fecharMais(); window._mnMenuIr(b.getAttribute('data-mnm-mais')); return; }
        if (e.target === veu) fecharMais();
      });
    }
    var lista = document.getElementById('lista');
    if (lista && !lista.__mnm) {
      lista.__mnm = true;
      lista.addEventListener('click', function (e) { var b = e.target.closest('button[data-mnm-tipo]'); if (b) window._mnMenuIr(b.getAttribute('data-mnm-tipo')); });
    }
    return menu;
  }

  function atualizar() {
    var on = ligado();
    classe(document.documentElement, 'mnm-on', on);
    classe(document.body, 'mnm-on', on);
    if (!on) { fecharMais(); return; }
    var menu = garantir();
    var f = filtro(), c = contas();
    var naMais = MAIS.some(function (m) { return m[0] === f; });
    html(menu, MENU.map(function (m) {
      var ativo = m[0] === 'Chamados' ? emChamados() : (m[0] === f || (m[0] === 'mais' && naMais));
      var selo = m[0] === 'Chamados' && c && c.urg ? '<i>' + c.urg + '</i>' : '';
      return '<button type="button" data-mnm="' + m[0] + '" class="' + (ativo ? 'on' : '') + '"' + (ativo ? ' aria-current="page"' : '') + '><b>' + m[1] + '</b>' + m[2] + selo + '</button>';
    }).join(''));
    html(document.getElementById('mnm-veu'), '<div class="mnm-folha" role="dialog" aria-label="Mais"><div class="mnm-pega"></div><h3>Mais</h3>' +
      MAIS.filter(function (m) { return !m[4] || mestre(); }).map(function (m) {
        return '<button type="button" data-mnm-mais="' + m[0] + '" class="' + (m[0] === f ? 'on' : '') + '"><span class="e">' + m[1] + '</span><span class="t"><b>' + esc(m[2]) + '</b><span>' + esc(m[3]) + '</span></span><span>›</span></button>';
      }).join('') + (window._mnLista && ler('gn_mn_folha') !== 'antigo' ? '<button type="button" data-mnm-lista="' + (c && c.lista ? 'antigo' : 'novo') + '"><span class="e">↩️</span><span class="t"><b>' + (c && c.lista ? 'Voltar ao jeito antigo da lista' : 'Usar a lista nova') + '</b><span>só neste celular</span></span></button>' : '') + '</div>');
  }

  // Número grande + filtros por tipo no topo da lista de chamados.
  function topo() {
    var lista = document.getElementById('lista');
    var velho = document.getElementById('mnm-topo');
    if (!ligado() || !emChamados() || !lista || (window._mnNaoLeu && window._mnNaoLeu())) { if (velho) velho.remove(); return; }
    var h = topoHtml(contas());
    if (velho && velho.parentNode === lista) { if (velho.outerHTML !== h) velho.outerHTML = h; }
    else { if (velho) velho.remove(); if (h) lista.insertAdjacentHTML('afterbegin', h); }
  }

  function abrirMais() { var v = document.getElementById('mnm-veu'); if (v) classe(v, 'on', true); }
  function fecharMais() { var v = document.getElementById('mnm-veu'); if (v) classe(v, 'on', false); }

  window._mnMenuIr = function (k) {
    if (k === 'mais') { abrirMais(); return; }
    if (k === 'Chamados') k = emChamados() ? filtro() : 'Todos';
    try { setFiltro(k); } catch (e) {}
    try { window.scrollTo(0, 0); } catch (e) {}
  };
  window._mnMenuParte = function () { return document.body.classList.contains('mnm-on') ? (emChamados() ? 'Chamados' : filtro()) : 'antigo'; };
  // Usado pelo renderBotNav do app: no celular com o menu, "Todos" é um filtro de verdade.
  window.gnManutMenuQuerTodos = function () { return quer(); };

  // Redesenhos passam pelo renderBotNav/renderLista de sempre; o menu e o topo vêm logo depois.
  function embrulhar() {
    ['renderBotNav', 'renderLista'].forEach(function (nome) {
      var orig = window[nome];
      if (typeof orig !== 'function' || orig.__mnm) return;
      var novo = function () { var r = orig.apply(this, arguments); try { atualizar(); topo(); } catch (e) {} return r; };
      novo.__mnm = true;
      window[nome] = novo;
    });
  }
  var comecou = false;
  function iniciar() {
    embrulhar();
    // O celular abre em "Todos" (uma vez, antes da primeira lista).
    if (!comecou) { comecou = true; try { if (quer() && S.filtro === 'Estrutura' && !(S.itens || []).length) S.filtro = 'Todos'; } catch (e) {} }
    var app = document.getElementById('app');
    if (app && window.MutationObserver && !app.__mnm) {
      app.__mnm = true;
      new MutationObserver(function () { atualizar(); topo(); }).observe(app, { attributes: true, attributeFilter: ['class', 'style'] });
    }
    var mudou = function () {
      // Celular → computador com "Todos" aberto: a barra lateral não tem "Todos", volta ao primeiro tipo.
      try { if (!quer() && S.filtro === 'Todos') { setFiltro(TIPOS[0].key); return; } } catch (e) {}
      atualizar(); topo();
    };
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', mudou); } catch (e) { window.addEventListener('resize', mudou); }
    atualizar(); topo();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.addEventListener('load', function () { embrulhar(); atualizar(); topo(); });
})();
