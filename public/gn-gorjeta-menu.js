/* ── Gorjetas: MENU DE BAIXO (layout 2027) ──────────────────────────────────────────────
   Pedido do Tiago (22/12/2026): entre 3 prévias do app Gorjetas (menu embaixo, passo a
   passo, painel da semana), escolheu a "Menu embaixo" — o mesmo jeito do Caixa
   (gn-caixa-menu.js), do Check-list e da Home.

   O que muda, só no celular (< 768 px) e com o app aberto (#app à vista):
     • a tira de 11 abas do topo some e entra um menu no pé com 5 botões:
       💵 Caixa (aba Semana) · 👥 Equipe (Funcionários) · 🎯 Pool · 📄 Relatório · ☰ Mais;
     • o Mais abre uma folha com as outras abas (Resumo Mensal, WhatsApp, Saldo Pool,
       Dados, Log, Auditoria e Guia);
     • Caixa, Equipe e Pool ganham um número grande no topo (bruto da semana, líquido da
       equipe, pool de rateio); o Caixa ganha um selo "!" quando há dia já passado da
       semana atual sem bruto lançado.

     • Pool e Saldo Pool ganham a troca de semana (‹ S51 ›), que só existia no Caixa
       (pedido do Tiago, 23/12/2026: no celular não achava a semana passada no Pool). Ela
       fica FORA do #content, presa em cima: sair do campo "Valor a distribuir" redesenha o
       Pool, e um botão lá dentro sumiria no meio do toque. Usa o setSemIdx() de sempre,
       com a mesma pergunta ao sair da semana atual e a mesma faixa vermelha.

   Nada é apagado nem copiado. Os botões chamam o setTab() de sempre, e as telas embaixo
   do número grande são as de sempre (renderSemana, renderFuncs, renderPool...), com os
   mesmos campos, travas, cálculos (calcSemana) e relatórios. Quem vê cada aba continua
   sendo o abasPermitidas: aba proibida não aparece no menu nem no Mais.

   Onde NÃO vale: computador (≥ 768 px, lá é a barra lateral), tela de login, e quando o
   aparelho tem gn_gj_menu = 'antigo' — é o padrão das suítes (tests/_env.js), que foram
   escritas com a tira de abas à vista.
   Teste: tests/e2e/e2e_gorjeta_menu.js. */
(function () {
  'use strict';
  if (window.__gnGorjetaMenu) return;
  window.__gnGorjetaMenu = true;

  var CHAVE = 'gn_gj_menu';   // 'antigo' desliga
  var MENU = [['semana', '💵', 'Caixa'], ['funcs', '👥', 'Equipe'], ['pool', '🎯', 'Pool'], ['relatorio', '📄', 'Relatório'], ['mais', '☰', 'Mais']];
  var MAIS = [['resumo', '📅', 'Resumo Mensal', 'semanas do mês somadas'], ['whatsapp', '📲', 'WhatsApp', 'texto pronto para mandar'],
    ['saldo', '🏦', 'Saldo Pool', 'o que ficou retido'], ['backup', '💾', 'Dados', 'cópia e restauração'],
    ['log', '📋', 'Log', 'o que foi mexido'], ['auditoria', '📜', 'Auditoria', 'histórico de alterações'], ['guia', '❓', 'Guia', 'passo a passo do app']];

  // Log e Auditoria numa aba só (gn-gorjeta-historico.js)
  if (window.gnGorjHist && gnGorjHist.ligado()) MAIS = MAIS.map(function (m) { return m[0] === 'log' ? ['log', '🕘', 'Histórico', 'quem fez o quê'] : m; });

  var SEMANA_EM = ['pool', 'saldo'];   // abas com a troca de semana no topo

  var css = `
  #gjm-menu,#gjm-veu{display:none}
  @media (max-width:767px){
    body.gjm-on #tab-bar{display:none!important}
    html.gjm-on,body.gjm-on{overflow-x:hidden;max-width:100%}
    /* #app preso na parte VISÍVEL da tela, como os menus dos outros apps. Com o height:100vh de
       gn-comissoes.html o Android às vezes conta a faixa escondida (barra do navegador/do sistema)
       e o menu ficava abaixo da borda, sem os ícones (24/12/2026). */
    body.gjm-on #app{position:fixed;top:0;right:0;bottom:0;left:0;height:auto}
    body.gjm-on .header{flex-wrap:wrap;row-gap:6px}
    body.gjm-on #gjm-menu{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));flex-shrink:0;width:100%;box-sizing:border-box;
      background:var(--bg2);border-top:1px solid var(--bd);box-shadow:0 -4px 16px rgba(0,0,0,.06);
      padding:7px 4px calc(8px + env(safe-area-inset-bottom,0px))}
    #gjm-menu button{border:none;background:none;font-family:inherit;color:var(--gy2);display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11px;font-weight:800;min-height:54px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0;min-width:0}
    #gjm-menu button b{width:52px;max-width:100%;height:32px;border-radius:16px;display:grid;place-items:center;font-size:18px;line-height:1;transition:background .15s,transform .08s}
    #gjm-menu button.on{color:var(--txt)}
    #gjm-menu button.on b{background:color-mix(in srgb,var(--or,#E8580A) 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--or,#E8580A) 50%,transparent)}
    #gjm-menu button:active b{transform:scale(.93)}
    #gjm-menu button i{position:absolute;top:-2px;right:calc(50% - 30px);background:#ef4444;color:#fff;font-style:normal;font-size:10px;font-weight:800;
      border-radius:999px;padding:1px 5px;min-width:16px;text-align:center}
    body.gjm-on #toast{bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    /* Faixas presas no pé da tela por outros arquivos (venda de 2026 pro comparativo, versão nova)
       sobem para cima do menu, senão cobrem os botões. */
    body.gjm-on #gn-vendahist-faixa{bottom:calc(80px + env(safe-area-inset-bottom,0px))!important}
    body.gjm-on #gn-deploy-update-banner{bottom:calc(86px + env(safe-area-inset-bottom,0px))!important}
    /* A pergunta "Sair da semana atual?" fica por cima dessas faixas, que tapavam o aviso dela. */
    body.gjm-on .sem-overlay{z-index:2147483001}

    body.gjm-on #gjm-veu.on{display:flex;position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);align-items:flex-end;justify-content:center}
    #gjm-veu .gjm-folha{background:var(--bg);width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:8px 14px calc(18px + env(safe-area-inset-bottom,0px));max-height:85vh;overflow-y:auto;box-sizing:border-box}
    #gjm-veu .gjm-pega{width:44px;height:5px;border-radius:3px;background:var(--bd2);margin:4px auto 10px}
    #gjm-veu h3{margin:0 2px 10px;font-size:16px;color:var(--txt)}
    #gjm-veu button{display:flex;align-items:center;gap:12px;width:100%;border:1px solid var(--bd);background:var(--bg2);color:var(--txt);
      border-radius:16px;padding:12px 14px;margin-bottom:8px;font-family:inherit;text-align:left;cursor:pointer;min-height:56px;box-shadow:0 2px 0 rgba(0,0,0,.06)}
    #gjm-veu button.on{border-color:var(--or)}
    #gjm-veu button .e{font-size:20px}
    #gjm-veu button .t{flex:1;min-width:0}
    #gjm-veu button .t b{display:block;font-size:14.5px}
    #gjm-veu button .t span{display:block;font-size:12px;color:var(--gy)}

    body.gjm-on #gjm-semana{margin:0;padding:10px 14px;flex-shrink:0;background:var(--bg)}
    #gjm-semana select{min-width:0;min-height:44px;font-family:inherit;font-size:14px;text-align:center;text-align-last:center;text-overflow:ellipsis}
    #gjm-semana button{min-width:48px;min-height:44px;font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
    #gjm-semana button:disabled{opacity:.35}

    .gjm-hero{text-align:center;background:var(--bg2);border:1px solid var(--bd);border-radius:18px;padding:14px 12px 12px;margin:14px 14px 0}
    .gjm-hero .n{font-size:34px;font-weight:900;line-height:1.05;color:var(--txt);font-variant-numeric:tabular-nums}
    .gjm-hero .n.or{color:var(--t-laranja)}
    .gjm-hero .n.gr{color:var(--gr)}
    .gjm-hero .l{font-size:13.5px;font-weight:800;color:var(--txt);margin-top:4px}
    .gjm-hero .s{font-size:12px;color:var(--gy);margin-top:2px}
    .gjm-hero .s b.rd{color:var(--rd)}
    .gjm-hero .s b.am{color:var(--t-warn)}
  }
  @media (prefers-reduced-motion:reduce){ #gjm-menu button b{transition:none} }
  `;
  (function () {
    if (document.getElementById('gn-gorjeta-menu-css')) return;
    var st = document.createElement('style'); st.id = 'gn-gorjeta-menu-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function appNaTela() { var a = document.getElementById('app'); return !!a && a.style.display !== 'none'; }
  function ligado() { return ler(CHAVE) !== 'antigo' && celular() && appNaTela(); }
  function classe(e, nome, sim) { if (e && e.classList.contains(nome) !== !!sim) e.classList.toggle(nome, !!sim); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function html(e, h) { if (e && e.innerHTML !== h) e.innerHTML = h; }
  function brl(v) { try { return fmtBRL(v); } catch (e) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); } }
  function abaAtual() { try { return state.tab; } catch (e) { return 'semana'; } }
  function permitida(t) { try { if (t === 'auditoria' && window.gnGorjHist && gnGorjHist.ligado()) return false; return t === 'guia' || t === 'mais' || !abasPermitidas || abasPermitidas.indexOf(t) >= 0; } catch (e) { return true; } }

  // Números da semana na tela — só leitura (getWD não grava; calcSemana é conta pura).
  function numeros() {
    try {
      var idx = state.semIdx, sem = CAL[idx] || CAL[0];
      var wd = getWD(idx), saldo = getSaldoAntes(idx), c = calcSemana(wd, saldo);
      var bruto = 0, dias = 0;
      (wd.brutos || []).forEach(function (v) { var n = parseFloat(v) || 0; bruto += n; if (n > 0) dias++; });
      var liq = 0, eleg = 0, nomes = 0, falta = 0;
      (c.funcCalc || []).forEach(function (f) { if (!f.nome) return; nomes++; liq += Number(f.liquido) || 0; if (f.elegivel) eleg++; if ((f.nFS || 0) > 0) falta++; });
      // Dias da semana ATUAL que já passaram (até ontem) e ficaram sem bruto.
      var passados = 0;
      if (typeof calcSemIdxAtual === 'function' && idx === calcSemIdxAtual()) {
        var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
        sem.days.forEach(function (d) {
          var dt = new Date(d.y || sem.year, d.m - 1, d.d);   // d.y: na semana do réveillon, janeiro é do ano seguinte
          if (!(dt < hoje)) return;
          // Loja fechada no dia (Natal, Ano Novo): não tem bruto a lançar.
          var iso = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
          if (window.gnLojaFechada && window.gnLojaFechada(iso, LOJA)) return;
          passados++;
        });
      }
      return { bruto: bruto, dias: dias, base: c.baseTotal, pool: c.poolRateio, dist: wd.dist, pct: c.pct, liq: liq, eleg: eleg, nomes: nomes, falta: falta, faltando: Math.max(0, passados - dias) };
    } catch (e) { return null; }
  }

  function heroHtml(aba, n) {
    if (!n) return '';
    if (aba === 'semana') return '<div class="gjm-hero" id="gjm-hero"><div class="n or">' + brl(n.bruto) + '</div><div class="l">bruto da semana</div><div class="s">' +
      n.dias + ' de 7 dias lançados · ' + brl(n.base) + ' na base (90%)' + (n.faltando ? ' · <b class="am">' + n.faltando + (n.faltando === 1 ? ' dia passado sem bruto' : ' dias passados sem bruto') + '</b>' : '') + '</div></div>';
    if (aba === 'funcs') return '<div class="gjm-hero" id="gjm-hero"><div class="n gr">' + brl(n.liq) + '</div><div class="l">líquido da equipe</div><div class="s">' +
      n.eleg + ' de ' + n.nomes + ' no rateio' + (n.falta ? ' · <b class="rd">' + n.falta + ' com falta</b>' : '') + '</div></div>';
    if (aba === 'pool') return '<div class="gjm-hero" id="gjm-hero"><div class="n or">' + brl(n.pool) + '</div><div class="l">pool de rateio</div><div class="s">' +
      (n.dist === 'NÃO' ? '<b class="am">Distribuir: NÃO, fica retido</b>' : 'Distribuir: SIM') + ' · ' + Math.round((n.pct || 0) * 100) + '% distribuído</div></div>';
    return '';
  }

  // Troca de semana no topo (Pool e Saldo Pool). Só navega: quem muda a semana é o setSemIdx().
  function barraSemana(aba) {
    var el = document.getElementById('gjm-semana'), ct = document.getElementById('content');
    if (SEMANA_EM.indexOf(aba) < 0 || !ct || !ct.parentNode) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'gjm-semana'; el.className = 'wnav';
      el.innerHTML = '<button type="button" data-gjm-sem="-1" aria-label="Semana anterior">‹</button>' +
        '<select aria-label="Semana"></select><button type="button" data-gjm-sem="1" aria-label="Próxima semana">›</button>';
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-gjm-sem]'); if (b) setSemIdx(state.semIdx + Number(b.getAttribute('data-gjm-sem')));
      });
      el.querySelector('select').addEventListener('change', function () { setSemIdx(Number(this.value)); });
    }
    // Sempre acima da faixa "não está na semana atual", para não pular de lugar quando ela aparece.
    var antes = document.getElementById('avisoSemanaFora') || ct;
    if (el.nextElementSibling !== antes) ct.parentNode.insertBefore(el, antes);
    var sel = el.querySelector('select'), atual = String(calcSemIdxAtual());
    if (el.getAttribute('data-atual') !== atual) {
      var anos = [], porAno = {};
      CAL.forEach(function (w, i) {
        if (!porAno[w.year]) { porAno[w.year] = ''; anos.push(w.year); }
        porAno[w.year] += '<option value="' + i + '">S' + String(w.num).padStart(2, '0') + ' · ' + esc(w.header) + (String(i) === atual ? ' · atual' : '') + '</option>';
      });
      sel.innerHTML = anos.map(function (a) { return '<optgroup label="' + a + '">' + porAno[a] + '</optgroup>'; }).join('');
      el.setAttribute('data-atual', atual);
    }
    // Cancelar a pergunta deixa o seletor na semana recusada: aqui ele volta para a da tela.
    if (sel.value !== String(state.semIdx)) sel.value = String(state.semIdx);
    el.querySelector('[data-gjm-sem="-1"]').disabled = state.semIdx <= 0;
    el.querySelector('[data-gjm-sem="1"]').disabled = state.semIdx >= CAL.length - 1;
  }

  // Antes de mudar de semana, o campo em edição é gravado na semana em que foi digitado. Sem
  // isto, no aparelho em que o toque no botão não tira o foco (iPhone), o redesenho tirava o
  // campo da tela já com a semana nova e o valor ia para a semana errada.
  function gravarCampoAberto() {
    var a = document.activeElement, ct = document.getElementById('content');
    if (a && ct && ct.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)) a.blur();
  }
  // Saldo Pool: valor, motivo e obs. da saída só gravam no "+ Registrar saída", e qualquer
  // redesenho (troca de semana, sincronização de 25 s que esperava a pessoa sair do campo)
  // apagava o que estava digitado. Cada campo tem o número da própria semana no id, então volta
  // para o mesmo lugar. Registrar a saída limpa o formulário pelo renderSaldo(), que não passa aqui.
  // Vale também no computador e com o menu desligado: não muda o desenho, só não perde o digitado.
  var lojaDesenhada = null;
  function guardarSaidas() {
    if (abaAtual() !== 'saldo' || lojaDesenhada !== LOJA) return null;
    return Array.prototype.filter.call(document.querySelectorAll('#content .saida-form input[id],#gj-folha .saida-form input[id]'), function (i) { return i.value; })
      .map(function (i) { return [i.id, i.value]; });
  }
  function devolverSaidas(l) {
    if (l && abaAtual() === 'saldo') l.forEach(function (x) { var i = document.getElementById(x[0]); if (i && !i.value) i.value = x[1]; });
  }
  function embrulharTroca() {
    var orig = window.setSemIdx;
    if (typeof orig !== 'function' || orig.__gjm) return;
    var novo = function () {
      if (!ligado()) return orig.apply(this, arguments);
      gravarCampoAberto();
      var antes = state.semIdx;
      var r = orig.apply(this, arguments);
      if (state.semIdx !== antes && abaAtual() === 'pool') document.getElementById('content').scrollTop = 0;
      return r;
    };
    novo.__gjm = true;
    window.setSemIdx = novo;
  }

  function garantirMenu() {
    var app = document.getElementById('app'); if (!app) return null;
    var menu = document.getElementById('gjm-menu');
    if (!menu) {
      menu = document.createElement('nav'); menu.id = 'gjm-menu'; menu.setAttribute('aria-label', 'Menu do app Gorjetas');
      app.appendChild(menu);
      menu.addEventListener('click', function (e) { var b = e.target.closest('button[data-gjm]'); if (b) window._gjMenuIr(b.getAttribute('data-gjm')); });
    }
    var veu = document.getElementById('gjm-veu');
    if (!veu) {
      veu = document.createElement('div'); veu.id = 'gjm-veu';
      document.body.appendChild(veu);
      veu.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-gjm-mais]');
        if (b) { fecharMais(); window._gjMenuIr(b.getAttribute('data-gjm-mais')); return; }
        if (e.target === veu) fecharMais();
      });
    }
    return menu;
  }

  function atualizar() {
    var on = ligado();
    classe(document.documentElement, 'gjm-on', on);
    classe(document.body, 'gjm-on', on);
    var velho = document.getElementById('gjm-hero');
    if (!on) { if (velho) velho.remove(); barraSemana(''); fecharMais(); return; }
    var menu = garantirMenu(); if (!menu) return;
    var aba = abaAtual(), n = numeros();
    barraSemana(aba);
    var naMais = MAIS.some(function (m) { return m[0] === aba; });
    html(menu, MENU.filter(function (m) { return permitida(m[0]); }).map(function (m) {
      var on2 = m[0] === aba || (m[0] === 'mais' && naMais);
      var selo = m[0] === 'semana' && n && n.faltando ? '<i>!</i>' : '';
      return '<button type="button" data-gjm="' + m[0] + '" class="' + (on2 ? 'on' : '') + '"' + (on2 ? ' aria-current="page"' : '') + '><b>' + m[1] + '</b>' + m[2] + selo + '</button>';
    }).join(''));
    var veu = document.getElementById('gjm-veu');
    html(veu, '<div class="gjm-folha" role="dialog" aria-label="Mais abas"><div class="gjm-pega"></div><h3>Mais</h3>' +
      MAIS.filter(function (m) { return permitida(m[0]); }).map(function (m) {
        return '<button type="button" data-gjm-mais="' + m[0] + '" class="' + (m[0] === aba ? 'on' : '') + '"><span class="e">' + m[1] + '</span><span class="t"><b>' + esc(m[2]) + '</b><span>' + esc(m[3]) + '</span></span><span>›</span></button>';
      }).join('') + '</div>');
    // Número grande no topo da tela (Caixa, Equipe e Pool).
    var ct = document.getElementById('content');
    var h = heroHtml(aba, n);
    if (!h) { if (velho) velho.remove(); return; }
    if (velho && velho.parentNode === ct) { if (velho.outerHTML !== h) velho.outerHTML = h; }
    else { if (velho) velho.remove(); if (ct) ct.insertAdjacentHTML('afterbegin', h); }
  }

  function abrirMais() { var v = document.getElementById('gjm-veu'); if (v) classe(v, 'on', true); }
  function fecharMais() { var v = document.getElementById('gjm-veu'); if (v) classe(v, 'on', false); }

  window._gjMenuIr = function (aba) {
    if (aba === 'mais') { abrirMais(); return; }
    try { setTab(aba); } catch (e) {}
    var ct = document.getElementById('content'); if (ct) ct.scrollTop = 0;
  };
  window._gjMenuAtualizar = atualizar;
  window._gjMenuParte = function () { return document.body.classList.contains('gjm-on') ? abaAtual() : 'antigo'; };

  // Todo redesenho passa pelo render() de sempre; o menu vem logo depois.
  function embrulhar() {
    embrulharTroca();
    var orig = window.render;
    if (typeof orig !== 'function' || orig.__gjm) return;
    var novo = function () {
      var digitado = null; try { digitado = guardarSaidas(); } catch (e) {}
      var r = orig.apply(this, arguments);
      try { devolverSaidas(digitado); lojaDesenhada = LOJA; atualizar(); } catch (e) {}
      return r;
    };
    novo.__gjm = true;
    window.render = novo;
  }
  function iniciar() {
    embrulhar();
    var app = document.getElementById('app');
    if (app && window.MutationObserver && !app.__gjm) {
      app.__gjm = true;
      new MutationObserver(function () { atualizar(); }).observe(app, { attributes: true, attributeFilter: ['style'] });
    }
    // Campos do Caixa e do Pool mudam números sem passar pelo render (updBruto atualiza no lugar).
    var ct = document.getElementById('content');
    if (ct && !ct.__gjm) {
      ct.__gjm = true;
      ct.addEventListener('focusout', function () { setTimeout(function () { try { if (ligado() && abaAtual() !== 'funcs') atualizar(); } catch (e) {} }, 0); });
    }
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', atualizar); } catch (e) { window.addEventListener('resize', atualizar); }
    atualizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.addEventListener('load', function () { embrulhar(); atualizar(); });
})();
