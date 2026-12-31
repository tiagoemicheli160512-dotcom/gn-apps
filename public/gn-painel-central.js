/* ── Painel de Gestão no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ────────────────────
   Pedido do Tiago (31/12/2026): "você me sugere também para o módulo do computador versões
   novas". Ele viu 3 prévias (menu ao lado, tudo em cima, central com avisos) e escolheu a
   CENTRAL COM AVISOS. Só layout: contas, permissões, relatórios (WhatsApp, PDF) e travas iguais.

   O que muda, com o Painel aberto ("Todas as lojas") numa tela de 1100 px ou mais:
     - a barra lateral de 224 px vira uma coluna de botões grandes (ícone + nome), com Buscar,
       notificações, tema e senha, que no computador não tinham botão nenhum;
     - o topo encolhe para uma linha; os 4 números ficam lado a lado; a venda dia a dia fica
       sempre aberta e as lojas viram cartões, 5 por linha;
     - "Precisa de você hoje" e as linhas do acompanhamento (#painel-topo) ficam presos à
       direita, sempre à vista. No "Aba a aba" a direita sai: a tabela precisa da largura;
     - Buscar (/ ou Ctrl+K): loja, app ou aba. Usa os botões e funções de sempre, então só
       aparece o que a pessoa já podia abrir;
     - abre no tema escuro enquanto o aparelho não tiver escolha própria (gn_tema). Trocar no
       botão grava a escolha de sempre, que vale para todos os apps.
   É CSS em cima do HTML de sempre + UM agrupamento: a cada desenho, .vg-p-hoje e #painel-topo
   mudam para o <aside class="vg pc-lado"> dentro do MESMO .dash-wrap. Ids e funções iguais.

   Onde NÃO vale: abaixo de 1100 px, loja específica, e gn_painel_pc = 'antigo' (o botão "Antigo"
   da coluna grava isso; na barra antiga aparece "Layout 2027" para voltar). 'antigo'
   também é o padrão das suítes (tests/_env.js). Teste: tests/e2e/e2e_painel_central.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_painel_pc';            // 'antigo' desliga
  var CHAVE_VIU = 'gn_painel_pc_viu';    // a última tela foi a central: abre já no escuro, sem piscar
  var MEDIA = '(min-width: 1100px)';
  var temaMeu = false, rolagemLado = 0, sel = 0;

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function semTema() { return !ler('gn_tema') && !ler('gn_chk_tema'); }

  var css = `
  .pc-acoes,.pc-voltar,.pc-busca{display:none}
  @media ${MEDIA}{
    .pc-voltar{display:block}
    body.pc-on{--pc-sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--pc-lado:310px}
    :root[data-tema="escuro"] body.pc-on{--pc-sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25)}
    body.pc-on.home-active{padding-left:96px}
    body.pc-on.pc-com-lado.home-active{padding-right:var(--pc-lado)}

    /* coluna de botões */
    body.pc-on.home-active #sidebar-nav{width:96px;align-items:stretch;border-right-color:var(--b2);overflow:hidden}
    body.pc-on .sbn-brand{padding:12px 0 8px;text-align:center;border:0}
    body.pc-on .sbn-gestao,body.pc-on .sbn-info,body.pc-on .sbn-section,body.pc-on .sbn-footer{display:none}
    body.pc-on #sb-modules{padding:0 6px 8px;scrollbar-width:thin}
    body.pc-on .sbn-mod{flex-direction:column;justify-content:center;text-align:center;gap:2px;min-height:52px;padding:4px 2px;border-radius:14px;font-size:12.5px;line-height:1.12;font-weight:700;color:var(--t2)}
    body.pc-on .sbn-mod-icon{font-size:19px;width:auto;line-height:1.2}
    body.pc-on .sbn-mod:hover{background:color-mix(in srgb,var(--cor) 24%,var(--s2));color:var(--t1)}
    body.pc-on .pc-acoes{display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:8px 6px 10px;border-top:1px solid var(--b2);flex:none}
    .pc-acoes button{position:relative;min-height:36px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);border-radius:12px;font:700 15px inherit;font-family:inherit;cursor:pointer;padding:0;box-shadow:var(--pc-sobe)}
    .pc-acoes .larga{grid-column:1/-1;font-size:12.5px}
    .pc-acoes .texto{font-size:12px}
    .pc-acoes button:active{transform:translateY(2px)}
    .pc-acoes i{position:absolute;top:1px;right:1px;background:#dc2626;color:#fff;font:800 11px/1.5 inherit;font-family:inherit;font-style:normal;border-radius:999px;padding:0 5px}
    body.pc-on button:focus-visible,body.pc-on [tabindex]:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}

    /* topo numa linha */
    body.pc-on .hero{margin:14px 18px 12px;padding:12px 18px;border-radius:20px}
    body.pc-on .hero-saudacao,body.pc-on .hero-blob,body.pc-on #hero-loja-chip{display:none!important}
    body.pc-on .hero-inner{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px}
    body.pc-on .hero-row{margin:0;flex:none}
    body.pc-on .hero-loja-name{font-size:24px}
    body.pc-on .hero-date{margin:0;font-size:14px;color:var(--t2);flex:1}
    body.pc-on #hero-apps-btn{margin-left:0!important}
    body.pc-on .hero-sel-btn{font-size:13px;padding:8px 14px;box-shadow:var(--pc-sobe)}
    body.pc-on #health-chips{margin:0!important}
    body.pc-on #acessos-hoje{margin:0!important;flex:1 1 100%}
    /* o Painel vem antes do Foco nas lojas; a grade de apps e o suporte seguem no fim */
    body.pc-on #dash-section{order:1}
    body.pc-on #foco-dia-home-card{order:2}
    body.pc-on #foco-dia-home-card > *{margin-left:18px!important;margin-right:18px!important}
    body.pc-on #mod-list,body.pc-on #suporte-tecnico{order:3}
    body.pc-on .mod-list{max-width:none;padding:8px 18px 20px}

    /* centro */
    body.pc-on .dash-wrap{padding:0 18px 18px}
    /* título à direita da chave Visão geral / Aba a aba: uma linha em vez de duas */
    body.pc-on .dash-titulo{float:right;max-width:55%;min-height:42px;padding:0!important;margin:0!important;border:0!important;text-align:right}
    body.pc-on .dash-wrap > .vg,body.pc-on .dash-wrap > .vg-chave ~ *{clear:both}
    body.pc-on .dash-titulo-ico{display:none!important}
    body.pc-on .dash-titulo div div{font-size:13px!important;letter-spacing:0!important;text-transform:none!important;color:var(--t2)!important}
    body.pc-on .vg-chave{display:inline-flex;border-radius:999px;margin:0 0 14px}
    body.pc-on .vg-chave button{flex:none;border-radius:999px;font-size:14px;padding:8px 18px}
    body.pc-on .vg-chave button.on{box-shadow:var(--pc-sobe)}
    body.pc-on .vg:not(.pc-lado){display:flex;flex-direction:column;gap:14px}
    body.pc-on .vg .vg-sec{font-size:15px;letter-spacing:0;text-transform:none;color:var(--t1);margin:0 0 8px}
    body.pc-on .vg-p-lojas{order:2}
    body.pc-on .vg > .vg-ir{display:none}
    body.pc-on .vg-per .vg-per-t{border-radius:999px;padding:3px}
    body.pc-on .vg-per .vg-per-t button{border-radius:999px;font-size:14px;padding:7px 16px}
    body.pc-on .vg-per .vg-per-l{font-size:14px}
    body.pc-on .vg-kpis{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
    body.pc-on .vg-kpi{border-radius:18px;padding:13px 15px;box-shadow:var(--pc-sobe)}
    body.pc-on .vg-kpi .l{font-size:14px;color:var(--t2)}
    body.pc-on .vg-kpi .v{font-size:29px;letter-spacing:-.8px}
    body.pc-on .vg-kpi .s{font-size:13px}
    body.pc-on .vg-rec{margin:0;border:0;background:none;box-shadow:none;padding:0 0 8px;font-size:15px;pointer-events:none}
    body.pc-on .vg-rec .seta{display:none}
    body.pc-on .vg-rec + .vg-card{margin-top:0}
    body.pc-on .vg-card{border-radius:18px;padding:14px;box-shadow:var(--pc-sobe)}
    body.pc-on .vg-barras{height:clamp(150px,24vh,250px);gap:10px}
    body.pc-on .vg-barra .n,body.pc-on .vg-barra .x{font-size:13px}
    body.pc-on .vg-nota,body.pc-on .vg-mais{font-size:13px;color:var(--t3)}
    /* lojas em cartões: 5 por linha, a cor da loja em cima, a barra da meta embaixo */
    body.pc-on .vg-p-lojas > .vg-card{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;background:none;border:0;box-shadow:none;padding:0}
    body.pc-on .vg-p-lojas .vg-nota{grid-column:1/-1;margin:0}
    body.pc-on .vg-loja,body.pc-on .vg-loja:first-child{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:3px;background:var(--s2);border:1px solid var(--b2);border-radius:16px;padding:13px 13px 12px;box-shadow:var(--pc-sobe);overflow:hidden}
    body.pc-on .vg-loja:hover,body.pc-on .vg-kpi.toca:hover{border-color:var(--b3);background:var(--s4)}
    body.pc-on .vg-loja:active,body.pc-on .vg-kpi.toca:active{transform:translateY(2px)}
    body.pc-on .vg-loja .nm{font-size:14px}
    body.pc-on .vg-loja .nm i{position:absolute;left:0;right:0;top:0;width:auto;height:5px;border-radius:0}
    body.pc-on .vg-loja .pc{order:1;text-align:left;font-size:24px;letter-spacing:-.6px;line-height:1.15}
    body.pc-on .vg-loja .pc small{font-size:13.5px;letter-spacing:0;color:var(--t2)}
    body.pc-on .vg-loja .tr{order:2;height:8px;margin-top:5px}
    body.pc-on .vg-vendas-em{font-size:14px;margin-top:12px}
    body.pc-on .vg-vendas-em span{flex:none}
    body.pc-on .vg-vendas-em button{flex:none;font-size:14px;padding:8px 18px;box-shadow:var(--pc-sobe)}

    /* avisos, sempre à direita */
    body.pc-on .pc-lado{position:fixed;top:0;right:0;bottom:0;width:var(--pc-lado);overflow-y:auto;overscroll-behavior:contain;background:var(--s2);border-left:1px solid var(--b2);padding:18px 16px 24px;z-index:40;scrollbar-width:thin}
    body.pc-on .pc-lado .vg-sec,body.pc-on .pc-lado #painel-topo::before{font-size:19px;font-weight:850;color:var(--t1);margin:0 0 10px}
    body.pc-on .pc-lado #painel-topo::before{content:"Acompanhamento";display:block;margin-top:22px}
    body.pc-on .pc-lado #painel-topo:not(:has(.pt-lista > .pt-row))::before{display:none}
    body.pc-on .pc-lado .vg-av{border-radius:16px}
    body.pc-on .pc-lado .vg-av .t{font-size:14.5px}
    body.pc-on .pc-lado .vg-av .d{font-size:13px}
    body.pc-on .pc-lado .vg-ok{font-size:14px}
    body.pc-on .pc-lado .pt-lista{margin-bottom:0!important}
    body.pc-on .pc-lado .pt-row b{white-space:normal!important;font-size:13.5px!important}
    body.pc-on .pc-lado .pt-row b + span{white-space:normal!important;font-size:12.5px!important}

    /* aba a aba: mesmos botões, com cara de botão e letra que se lê */
    body.pc-on .dash-grupos{gap:8px!important}
    body.pc-on .dash-grupo{font-size:14px!important;letter-spacing:0!important;border-radius:16px!important;min-height:42px}
    body.pc-on .dash-tab{font-size:13.5px!important;border-radius:999px!important;padding:8px 15px!important}
    body.pc-on .dash-tab:not(.on),body.pc-on .dash-grupo:not(.on){box-shadow:var(--pc-sobe)}
    body.pc-on .dash-tab:active,body.pc-on .dash-grupo:active{transform:translateY(2px)}

    /* busca */
    .pc-busca.open{display:flex;position:fixed;inset:0;z-index:500;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .pc-busca > div{width:min(620px,100%);max-height:78vh;background:var(--s2);color:var(--t1);border:1px solid var(--b2);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
    .pc-busca input{width:100%;min-height:48px;border:2px solid var(--b3);border-radius:14px;background:var(--s1);color:var(--t1);font:700 17px inherit;font-family:inherit;padding:0 14px}
    .pc-res{overflow-y:auto;display:grid;gap:2px}
    .pc-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--t1);font:700 15px inherit;font-family:inherit;text-align:left;cursor:pointer}
    .pc-res button em{font-style:normal;width:24px;text-align:center;flex:none}
    .pc-res button em i{display:inline-block;width:12px;height:12px;border-radius:50%}
    .pc-res button span{flex:1}
    .pc-res button small{font-size:13px;font-weight:600;color:var(--t3)}
    .pc-res button.on,.pc-res button:hover{background:color-mix(in srgb,var(--cor) 28%,var(--s2))}
    .pc-res p{margin:0;padding:12px;font-size:14px;color:var(--t3)}
  }
  /* notebook pequeno: direita mais estreita, 4 lojas por linha e números menores */
  @media (min-width:1100px) and (max-width:1279px){
    body.pc-on{--pc-lado:270px}
    body.pc-on .vg-kpi{padding:12px}
    body.pc-on .vg-kpi .v{font-size:23px}
    body.pc-on .vg-p-lojas > .vg-card{grid-template-columns:repeat(4,minmax(0,1fr))}
  }
  @media (min-width:1700px){
    body.pc-on{--pc-lado:380px}
    body.pc-on .vg-kpi .v{font-size:36px}
    body.pc-on .vg-loja .pc{font-size:29px}
  }
  @media print{ body.pc-on{padding:0!important} body.pc-on .pc-lado{position:static;width:auto} }
  `;
  function injetarCss() {
    if (document.getElementById('gn-painel-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }
  injetarCss();

  function painelVisivel() {
    var ds = document.getElementById('dash-section'), hs = document.getElementById('home-screen');
    return !!(ds && hs && ds.style.display !== 'none' && hs.style.display !== 'none' && ds.querySelector('.dash-wrap'));
  }
  // A visão geral pergunta isto ANTES de o HTML novo existir (gn-painel-geral.js: dia a dia aberto).
  function escolhido() { return ler(CHAVE) !== 'antigo' && larga(); }
  window._pcLigado = escolhido;

  // ── Tema: escuro só enquanto o aparelho não tem escolha. Não grava nada. ─────────────
  function tema(ligado) {
    if (!window.gnTema) return;
    if (ligado && semTema()) { if (window.gnTema.atual() !== 'escuro') { window.gnTema.aplicar('escuro'); } temaMeu = true; }
    else if (temaMeu) { temaMeu = false; if (semTema()) window.gnTema.aplicar('claro'); }
  }
  // Quem estava na central da última vez já abre escuro, sem a tela clara piscar antes.
  if (escolhido() && ler(CHAVE_VIU) === '1' && semTema()) { document.documentElement.setAttribute('data-tema', 'escuro'); temaMeu = true; }

  // ── Coluna de botões ────────────────────────────────────────────────────────────────
  function coluna() {
    var nav = document.getElementById('sidebar-nav'); if (!nav) return;
    var ac = nav.querySelector('.pc-acoes');
    if (!ac) {
      ac = document.createElement('div'); ac.className = 'pc-acoes';
      ac.innerHTML = '<button type="button" class="larga" data-pc="buscar" title="Buscar loja, app ou aba (tecla /)">🔍 Buscar</button>' +
        '<button type="button" data-pc="sino" title="Notificações" aria-label="Notificações">🔔</button>' +
        '<button type="button" data-botao-tema data-pc="tema" aria-label="Trocar o tema claro ou escuro">🌙</button>' +
        '<button type="button" data-pc="senha" title="Trocar login e senha" aria-label="Trocar login e senha">🔑</button>' +
        '<button type="button" data-pc="atualizar" title="Atualizar o app" aria-label="Atualizar o app">↻</button>' +
        '<button type="button" class="texto" data-pc="antigo" title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo">Antigo</button>' +
        '<button type="button" class="texto" data-pc="sair">Sair</button>';
      nav.appendChild(ac);
      ac.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pc]'); if (!b) return;
        var o = b.getAttribute('data-pc');
        if (o === 'buscar') abrirBusca();
        else if (o === 'sino') window._abrirNotificacoes();
        else if (o === 'tema') window.gnTrocarTema();
        else if (o === 'senha') window.abrirTrocarSenha();
        else if (o === 'atualizar') window.forcarAtualizacao();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else if (o === 'sair') window.doLogout();
      });
      if (window.gnTema) window.gnTema.aplicar(window.gnTema.atual());   // ☀️ ou 🌙 no botão novo
    }
    // O mesmo número do sino do cabeçalho, que no computador fica escondido.
    var bd = document.getElementById('hdr-bell-badge'), sino = ac.querySelector('[data-pc="sino"]');
    var n = bd && bd.style.display !== 'none' ? bd.textContent.trim() : '';
    var h = '🔔' + (n ? '<i>' + esc(n) + '</i>' : '');
    if (sino.innerHTML !== h) sino.innerHTML = h;
  }
  // Na barra antiga, o caminho de volta. Só para quem escolheu o antigo e está no Painel.
  function voltar(mostrar) {
    var pe = document.querySelector('#sidebar-nav .sbn-footer'); if (!pe) return;
    var b = pe.querySelector('.pc-voltar');
    if (!mostrar) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'sbn-sair pc-voltar'; b.style.marginBottom = '6px'; b.textContent = '✨ Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); redesenhar(); });
    pe.insertBefore(b, pe.firstChild);
  }
  function redesenhar() { fecharBusca(); try { window.renderDashboard(); } catch (e) { aplicar(); } try { window.scrollTo({ top: 0 }); } catch (e) {} }

  // ── Busca ───────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function partes(r) { var i = String(r).indexOf(' '); return i > 0 ? [r.slice(0, i), r.slice(i + 1)] : ['', r]; }
  function itens() {
    var out = [];
    try {
      LOJAS_LISTA.forEach(function (k) { out.push({ e: '<i style="background:' + esc((typeof COR_LOJA !== 'undefined' && COR_LOJA[k]) || '#999') + '"></i>', n: LOJA_DISPLAY[k] || k, t: 'loja', f: function () { window._vgIr({ loja: k }); } }); });
    } catch (e) {}
    [].forEach.call(document.querySelectorAll('#sb-modules .sbn-mod'), function (b) {
      var ic = b.querySelector('.sbn-mod-icon'), e = ic ? ic.textContent : '';
      out.push({ e: esc(e), n: b.textContent.slice(e.length).trim(), t: 'app', f: function () { b.click(); } });
    });
    try {
      DASH_GRUPOS.forEach(function (g) { g.abas.forEach(function (a) { var p = partes(a[1]); out.push({ e: esc(p[0]), n: p[1], t: 'aba de ' + partes(g.rot)[1], f: function () { window._vgIr({ aba: a[0] }); } }); }); });
    } catch (e) {}
    return out;
  }
  function achados() { var q = limpa((document.getElementById('pc-q') || {}).value || '').trim(); return itens().filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; }); }
  function listar() {
    var r = document.getElementById('pc-res'); if (!r) return;
    var a = achados(); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '"><em>' + x.e + '</em><span>' + esc(x.n) + '</span><small>' + esc(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = document.getElementById('pc-busca');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'pc-busca'; ov.className = 'pc-busca';
      ov.addEventListener('click', function (e) {
        if (e.target === ov) return fecharBusca();
        var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i'));
      });
      ov.addEventListener('input', function () { sel = 0; listar(); });
      document.body.appendChild(ov);
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="pc-q" type="search" autocomplete="off" placeholder="Loja, app ou aba" aria-label="Loja, app ou aba"><div class="pc-res" id="pc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar();
    document.getElementById('pc-q').focus();
  }
  function buscaAberta() { var ov = document.getElementById('pc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = document.getElementById('pc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }
  // Trava, alerta urgente, login ou folha por cima do Painel: o teclado não passa por baixo deles.
  function painelNaFrente() {
    var pts = [[.5, .5], [.3, .35], [.6, .75]];
    return pts.every(function (p) { var el = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !el || el === document.body || el === document.documentElement || !!el.closest('#home-screen'); });
  }

  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'pc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('pc-on')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) {
      if (!painelNaFrente()) return;
      e.preventDefault(); abrirBusca();
    } else if ((e.key === 'Enter' || e.key === ' ') && t && t.hasAttribute && t.hasAttribute('data-pc-tecla')) { e.preventDefault(); t.click(); }
  }

  // ── A cada desenho do Painel ────────────────────────────────────────────────────────
  function aplicar() {
    var vis = painelVisivel(), liga = vis && escolhido();
    var wrap = document.querySelector('#dash-section .dash-wrap');
    var geral = !!(liga && wrap && wrap.classList.contains('vg-geral') && wrap.querySelector('.vg-p-hoje'));
    document.body.classList.toggle('pc-on', liga);
    document.body.classList.toggle('pc-com-lado', geral);
    if (vis || !document.getElementById('login-screen') || document.getElementById('login-screen').style.display === 'none') gravar(CHAVE_VIU, liga ? '1' : null);
    tema(liga);
    voltar(vis && larga() && !liga);
    if (!liga) {
      fecharBusca();
      // Estreitou ou desligou sem redesenho: o que estava à direita volta para o lugar de sempre.
      var velho = wrap && wrap.querySelector(':scope > .pc-lado');
      if (velho) { var vg = wrap.querySelector(':scope > .vg:not(.pc-lado)'), hoje = velho.querySelector('.vg-p-hoje'), tp = velho.querySelector('#painel-topo');
        if (vg && hoje) vg.insertBefore(hoje, vg.firstChild); if (tp) wrap.insertBefore(tp, velho); velho.remove(); }
      return;
    }
    coluna();
    if (!geral) return;
    var lado = wrap.querySelector(':scope > .pc-lado');
    if (!lado) {
      lado = document.createElement('aside'); lado.className = 'vg pc-lado'; lado.setAttribute('aria-label', 'Precisa de você e acompanhamento');
      wrap.insertBefore(lado, document.getElementById('painel-topo'));
      lado.appendChild(wrap.querySelector('.vg-p-hoje'));
      lado.appendChild(document.getElementById('painel-topo'));
      // No lugar de sempre ele fica escondido na visão geral, e o resumo das linhas (innerText) saía colado.
      if (typeof _painelTopoOrganizar === 'function') _painelTopoOrganizar();
      lado.scrollTop = rolagemLado;
      lado.addEventListener('scroll', function () { rolagemLado = lado.scrollTop; }, { passive: true });
    }
    [].forEach.call(wrap.querySelectorAll('.vg-loja,.vg-kpi.toca,.vg-av,.vg-mais'), function (el) {
      if (el.hasAttribute('data-pc-tecla')) return;
      el.setAttribute('data-pc-tecla', ''); el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
    });
  }
  window._painelCentralAplicar = aplicar;
  function seguro() {
    try { aplicar(); }
    catch (e) { window.gnLogError && window.gnLogError('painel:central', e); document.body.classList.remove('pc-on', 'pc-com-lado'); }
  }

  function iniciar() {
    // Liga no fim de cada desenho: renderDashboard e showHome terminam chamando o menu de baixo.
    var orig = window._painelMenuAtualizar;
    if (typeof orig === 'function' && !orig.__pc) {
      var novo = function () { var r = orig.apply(this, arguments); seguro(); return r; };
      novo.__pc = true; novo.__pi = orig.__pi;
      window._painelMenuAtualizar = novo;
    }
    document.addEventListener('keydown', tecla);
    try { window.matchMedia(MEDIA).addEventListener('change', function () { if (painelVisivel()) { try { window.renderDashboard(); } catch (e) { seguro(); } } else seguro(); }); } catch (e) {}
  }
  // Sair: a tela de entrada não passa pelo desenho do Painel. Sem isto ela ficava com a folga da direita e no
  // escuro. Espera a página: showLoginScreen nasce no script principal, depois deste arquivo.
  function ligarEntrada() {
    var entrada = window.showLoginScreen;
    if (typeof entrada !== 'function' || entrada.__pc) return;
    var nova = function () { var r = entrada.apply(this, arguments); seguro(); return r; };
    nova.__pc = true; window.showLoginScreen = nova;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligarEntrada); else ligarEntrada();
  if (typeof window._painelMenuAtualizar === 'function') iniciar();
  else window.addEventListener('DOMContentLoaded', iniciar);
})();
