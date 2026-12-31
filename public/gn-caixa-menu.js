/* ── Caixa: MENU DE BAIXO (layout 2027) ─────────────────────────────────────────────────
   Pedido do Tiago (20/12/2026): entre 3 prévias do Caixa (menu embaixo, passo a passo,
   painel do caixa), escolheu a "Menu embaixo" — o mesmo jeito da Home (gn-home-menu.js),
   do Painel (gn-painel-menu.js) e do Check-list (gn-checklist-menu.js).

   O que muda, só no celular (< 768 px) e com um caixa aberto na tela (#app):
     • a tira de abas do topo some e entra um menu fixo no pé com 5 botões:
       💵 Recebido · 📤 Saídas · ⚠️ Sem 10% · 🔒 Fechar · ☰ Mais (Suprimento, Histórico, Guia);
     • o botão Fechar mostra quantas coisas faltam para fechar (selo vermelho);
     • a aba Fechar abre com um cartão "N coisas faltam para fechar" (ou "Pronto para
       fechar"), com um botão Ir em cada pendência, que leva ao campo ou à aba certa;
     • os blocos da aba Fechar viram cartões; os três que só RESUMEM (Entradas, Saídas e
       Resumo do Dia) ficam recolhidos e abrem com um toque — a não ser que tenham um aviso
       (⚠️ de diferença com o RH), aí ficam abertos. Bloco com campo para digitar fica sempre
       aberto: nenhum campo obrigatório some da tela;
     • a aba Recebido ganha o total recebido em número grande no topo.

   Nada é apagado nem copiado. Os botões chamam o irPara() de sempre. A lista do que falta
   é LIDA do Pré-fechamento de sempre (#preFecharCheck, renderPreFechamento), e quem decide se
   o caixa fecha continua sendo o fecharCaixa() — travas, senhas de cancelamento e
   transferência, "dia sem…", reabrir com gerente, permissões e relatórios (WhatsApp, PDF,
   impressão, Check-list) ficam exatamente iguais.

   Onde NÃO vale: computador (≥ 768 px, lá é a barra lateral), telas de login/turno/home
   do caixa, e quando o aparelho tem gn_cx_menu = 'todas' — é o padrão das suítes
   (tests/_env.js), que foram escritas com a tira de abas à vista.
   Teste: tests/e2e/e2e_caixa_menu.js. */
(function () {
  'use strict';
  if (window.__gnCaixaMenu) return;
  window.__gnCaixaMenu = true;

  var CHAVE = 'gn_cx_menu';   // 'todas' desliga
  var MENU = [['receb', '💵', 'Recebido'], ['saidas', '📤', 'Saídas'], ['dez', '⚠️', 'Sem 10%'], ['fechar', '🔒', 'Fechar'], ['mais', '☰', 'Mais']];
  var MAIS = [['supr', '📦', 'Suprimento', 'fundo de caixa e notas'], ['hist', '📅', 'Histórico', 'últimos 30 turnos'], ['guia', '📖', 'Guia do app', 'passo a passo']];
  // Blocos da aba Fechar que só resumem números (sem campo pra digitar): recolhem.
  var RESUMOS = ['Entradas', 'Saídas', 'Resumo do Dia'];
  // Linha do Pré-fechamento → para onde o "Ir" leva. [começo do texto, aba | #id do campo]
  var DESTINOS = [
    ['Lançamentos', 'receb'], ['Valor encontrado', '#valorEncontrado'], ['Repique', '#repiqueInput'],
    ['Total do sistema', '#totalSistema'], ['Foto do caixa', '#fotoSistemaBox'], ['Fotos dos comprovantes', 'saidas'],
    ['Cancelamentos', '#secCancel'], ['Transferências', '#secTransf'], ['Notas sem 10%', 'dez'],
    ['Delivery', '#semDeliveryBox'], ['Sistema por bandeira', '#secConfBandeiras'], ['Justificativa', 'saidas'], ['Feijoada', '#secBuffet'], ['Rodízio', '#secBuffet'], ['Cover da banda', '#secCover']];

  var css = `
  #cxm-menu,#cxm-falta,#cxm-hero,#cxm-veu,#cxm-espaco{display:none}
  @media (max-width:767px){
    body.cxm-on #app > .tabs{display:none!important}
    /* O menu é fixo e ocupa a largura da "tela" que o Chrome do Android calcula — e essa
       tela cresce até a largura da PÁGINA quando algo passa do celular. O cabeçalho do Caixa
       passa (botões em linha única, ~450-465 px), então o menu ficava largo como a página e o
       Fechar/Mais saíam pro lado (Tiago, 21/12/2026). Com o menu ligado, o cabeçalho quebra
       em duas linhas e nada passa da largura; os botões são os mesmos. */
    html.cxm-on,body.cxm-on{overflow-x:hidden;max-width:100%}
    body.cxm-on .app-header{flex-wrap:wrap;row-gap:6px}
    body.cxm-on .app-header .hdr-btns{flex-wrap:wrap;flex-shrink:1;min-width:0;gap:5px;justify-content:flex-end}
    body.cxm-on .app-header .hdr-btn{padding:6px 9px}
    body.cxm-on #cxm-espaco{display:block;height:calc(80px + env(safe-area-inset-bottom,0px))}
    body.cxm-on #cxm-menu{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:150;
      background:var(--graf2,#fff);border-top:1px solid var(--linha,#E1E4E9);box-shadow:0 -4px 16px rgba(0,0,0,.06);
      padding:7px 4px calc(8px + env(safe-area-inset-bottom,0px))}
    #cxm-menu button{border:none;background:none;font-family:inherit;color:var(--mut);display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11px;font-weight:800;min-height:54px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0}
    #cxm-menu button b{width:52px;height:32px;border-radius:16px;display:grid;place-items:center;font-size:18px;line-height:1;transition:background .15s,transform .08s}
    #cxm-menu button.on{color:var(--txt)}
    #cxm-menu button.on b{background:color-mix(in srgb,var(--laranja,#E8580A) 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--laranja,#E8580A) 50%,transparent)}
    #cxm-menu button:active b{transform:scale(.93)}
    #cxm-menu button i{position:absolute;top:-2px;right:calc(50% - 30px);background:#ef4444;color:#fff;font-style:normal;font-size:10px;font-weight:800;
      border-radius:999px;padding:1px 5px;min-width:16px;text-align:center}
    body.cxm-on #toast{bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    body.cxm-on #gn-deploy-update-banner{bottom:calc(92px + env(safe-area-inset-bottom,0px))!important}

    /* "Mais": folha de baixo */
    body.cxm-on #cxm-veu.on{display:flex;position:fixed;inset:0;z-index:160;background:rgba(0,0,0,.45);align-items:flex-end;justify-content:center}
    #cxm-veu .cxm-folha{background:var(--graf,#F5F6F8);width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:8px 14px calc(18px + env(safe-area-inset-bottom,0px))}
    #cxm-veu .cxm-pega{width:44px;height:5px;border-radius:3px;background:var(--linha,#E1E4E9);margin:4px auto 10px}
    #cxm-veu h3{margin:0 2px 10px;font-size:16px;color:var(--txt)}
    #cxm-veu button{display:flex;align-items:center;gap:12px;width:100%;border:1px solid var(--linha,#E1E4E9);background:var(--graf2,#fff);color:var(--txt);
      border-radius:16px;padding:12px 14px;margin-bottom:8px;font-family:inherit;text-align:left;cursor:pointer;min-height:56px;box-shadow:0 2px 0 rgba(0,0,0,.06)}
    #cxm-veu button .e{font-size:20px}
    #cxm-veu button .t{flex:1}
    #cxm-veu button .t b{display:block;font-size:14.5px}
    #cxm-veu button .t span{display:block;font-size:12px;color:var(--mut)}

    /* Recebido: total grande no topo */
    body.cxm-on #cxm-hero{display:block;text-align:center;background:var(--graf2,#fff);border:1px solid var(--linha,#E1E4E9);border-radius:18px;padding:14px 12px 12px;margin-bottom:12px}
    #cxm-hero .n{font-size:34px;font-weight:900;line-height:1.05;color:var(--txt);font-variant-numeric:tabular-nums}
    #cxm-hero .l{font-size:13.5px;font-weight:800;color:var(--txt);margin-top:4px}
    #cxm-hero .s{font-size:12px;color:var(--mut);margin-top:2px}

    /* Fechar: o que falta, no topo */
    body.cxm-on #cxm-falta.tem{display:block;background:var(--graf2,#fff);border:1px solid var(--linha,#E1E4E9);border-radius:18px;margin-bottom:14px;overflow:hidden}
    #cxm-falta .cxm-h{text-align:center;padding:14px 12px 10px}
    #cxm-falta .n{font-size:42px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
    #cxm-falta .n.am{color:#B45309}
    #cxm-falta .n.vd{color:var(--ok,#16A34A)}
    :root[data-tema="escuro"] #cxm-falta .n.am{color:#FBBF24}
    #cxm-falta .l{font-size:14.5px;font-weight:800;color:var(--txt);margin-top:5px}
    #cxm-falta .s{font-size:12px;color:var(--mut);margin-top:2px}
    #cxm-falta button{display:flex;align-items:center;gap:10px;width:100%;border:none;border-top:1px solid var(--linha,#E1E4E9);background:none;color:var(--txt);
      padding:11px 14px;font-family:inherit;font-size:13.5px;font-weight:700;text-align:left;cursor:pointer;min-height:46px}
    #cxm-falta button span{flex:1}
    #cxm-falta button em{font-style:normal;font-size:12.5px;font-weight:800;border-radius:999px;padding:5px 12px;background:#FFF4DD;color:#B45309}
    :root[data-tema="escuro"] #cxm-falta button em{background:#33280F;color:#FBBF24}

    /* Fechar: blocos como cartões */
    body.cxm-on #pane-fechar > .secao{background:var(--graf2,#fff);border:1px solid var(--linha,#E1E4E9);border-radius:16px;padding:12px 12px 6px;margin-bottom:12px}
    body.cxm-on #pane-fechar > .secao.cxm-rec > h3{display:flex;align-items:center;gap:8px;cursor:pointer;margin:0 0 6px;min-height:30px;user-select:none}
    body.cxm-on #pane-fechar > .secao.cxm-rec > h3 .cxm-v{margin-left:auto;font-size:12px;letter-spacing:0;text-transform:none;color:var(--txt);font-weight:800}
    body.cxm-on #pane-fechar > .secao.cxm-rec > h3 .cxm-s{font-size:12px;color:var(--mut)}
    body.cxm-on #pane-fechar > .secao.cxm-rec:not(.cxm-aberta) > :not(h3){display:none!important}
    body.cxm-on #pane-fechar > .secao.cxm-rec:not(.cxm-aberta){padding-bottom:8px}
    body.cxm-on .cxm-pisca{animation:cxmPisca 1.2s ease-out 1}
  }
  @keyframes cxmPisca{0%{box-shadow:0 0 0 3px #E8580A}100%{box-shadow:0 0 0 0 transparent}}
  @media (prefers-reduced-motion:reduce){ #cxm-menu button b{transition:none} body.cxm-on .cxm-pisca{animation:none} }
  `;
  (function () {
    if (document.getElementById('gn-caixa-menu-css')) return;
    var st = document.createElement('style'); st.id = 'gn-caixa-menu-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function caixaNaTela() { var a = document.getElementById('app'); return !!a && !a.classList.contains('hidden'); }
  function ligado() { return ler(CHAVE) !== 'todas' && celular() && caixaNaTela(); }
  // Só mexe na classe quando muda (cada escrita no class do <body> conta como troca).
  function classe(e, nome, sim) { if (e && e.classList.contains(nome) !== !!sim) e.classList.toggle(nome, !!sim); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function html(e, h) { if (e && e.innerHTML !== h) e.innerHTML = h; }
  function abaAtiva() { var t = document.querySelector('#app > .tabs .tab.on'); return t ? t.getAttribute('data-p') : 'receb'; }
  function dinheiro(v) { try { return money(v); } catch (e) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); } }

  // Linhas do Pré-fechamento de sempre: [{txt, ok}]. "Caixa fechado" não é pendência — é o fim.
  function linhasPre() {
    var box = document.getElementById('preFecharCheck');
    if (!box) return [];
    var out = [];
    box.querySelectorAll('div').forEach(function (d) {
      if (!/display:\s*flex/.test(d.getAttribute('style') || '')) return;
      var sp = d.querySelectorAll('span');
      if (sp.length < 2) return;
      out.push({ txt: sp[sp.length - 1].textContent.trim(), ok: sp[0].textContent.trim() === '✓' });
    });
    return out;
  }
  function pendencias() { return linhasPre().filter(function (l) { return !l.ok && l.txt !== 'Caixa fechado'; }); }
  function fechado() { var l = linhasPre().filter(function (x) { return x.txt === 'Caixa fechado'; })[0]; return !!(l && l.ok); }
  function destino(txt) { for (var i = 0; i < DESTINOS.length; i++) if (txt.indexOf(DESTINOS[i][0]) === 0) return DESTINOS[i][1]; return '#preFecharCheck'; }

  function el(id, tag, pai, antes) {
    var e = document.getElementById(id);
    if (!e && pai) { e = document.createElement(tag); e.id = id; pai.insertBefore(e, antes || null); }
    return e;
  }

  function desenharFalta(box) {
    var linhas = linhasPre();
    if (!linhas.length) { classe(box, 'tem', false); html(box, ''); return; }   // consulta: o Pré-fechamento some, este também
    classe(box, 'tem', true);
    var p = pendencias(), tot = linhas.length - 1;
    var h;
    if (fechado()) h = '<div class="cxm-h"><div class="n vd">✓</div><div class="l">Caixa fechado</div><div class="s">Reabrir pede usuário e senha de gerente</div></div>';
    else if (!p.length) h = '<div class="cxm-h"><div class="n vd">✓</div><div class="l">Pronto para fechar</div><div class="s">' + tot + ' de ' + tot + ' conferidos · o botão de fechar está no fim</div></div>';
    else h = '<div class="cxm-h"><div class="n am">' + p.length + '</div><div class="l">' + (p.length === 1 ? 'coisa falta' : 'coisas faltam') + ' para fechar</div><div class="s">' +
      (tot - p.length) + ' de ' + tot + ' prontos</div></div>' +
      p.map(function (l) { return '<button type="button" data-cxm-ir="' + esc(destino(l.txt)) + '"><span>' + esc(l.txt) + '</span><em>Ir</em></button>'; }).join('');
    html(box, h);
  }

  function desenharHero(box) {
    var tot = 0, formas = 0;
    try { tot = totEntradas(); } catch (e) {}
    try { var vistos = {}; S.comprovantes.forEach(function (c) { if (Number(c.valor)) vistos[c.bandeira] = 1; }); formas = Object.keys(vistos).length; } catch (e) {}
    html(box, '<div class="n">' + esc(dinheiro(tot)) + '</div><div class="l">Recebido no turno</div><div class="s">' +
      (formas ? formas + (formas === 1 ? ' forma de pagamento' : ' formas de pagamento') : 'toque numa forma de pagamento para lançar') + '</div>');
  }

  // Entradas, Saídas e Resumo do Dia: recolhidos, com o número do bloco no título.
  var abertos = {};
  function prepararResumos() {
    var pane = document.getElementById('pane-fechar'); if (!pane) return;
    Array.prototype.forEach.call(pane.children, function (s) {
      if (!s.classList || !s.classList.contains('secao') || s.classList.contains('rf-lugar')) return;   // rf-lugar: retrato do que está na folha
      var h3 = s.querySelector(':scope > h3'); if (!h3) return;
      var nome = (h3.getAttribute('data-cxm-nome') || h3.textContent).trim();
      if (RESUMOS.indexOf(nome) < 0) return;
      if (!h3.getAttribute('data-cxm-nome')) {
        h3.setAttribute('data-cxm-nome', nome); h3.setAttribute('role', 'button'); h3.setAttribute('tabindex', '0');
        // Celular: abre por cima, com voltar (gn-caixa-folha.js).
        h3.classList.add('rf-cab'); s.setAttribute('data-rf', 'res'); s.setAttribute('data-k', nome);
        var det = s.querySelector(':scope > div'); if (det) det.classList.add('rf-det');
        h3.addEventListener('click', function () { if (window.gnCaixaFolha && gnCaixaFolha.ligado() && gnCaixaFolha.abrir('res', nome)) return; abertos[nome] = !s.classList.contains('cxm-aberta'); atualizar(); });
        h3.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h3.click(); } });
      }
      classe(s, 'cxm-rec', true);
      var corpo = s.querySelector(':scope > div');
      var aviso = !!(corpo && /⚠️/.test(corpo.textContent));
      var aberta = aviso || !!abertos[nome];
      classe(s, 'cxm-aberta', aberta);
      h3.setAttribute('aria-expanded', aberta ? 'true' : 'false');
      // número do bloco: a última linha (TOTAL…) ou a primeira (Venda do Dia)
      var linhas = corpo ? corpo.querySelectorAll('.rl') : [];
      var alvo = nome === 'Resumo do Dia' ? linhas[0] : linhas[linhas.length - 1];
      var v = alvo ? (alvo.querySelector('.v') || alvo.lastElementChild) : null;
      var h = esc(nome) + '<span class="cxm-v">' + (v ? esc(v.textContent.trim()) : '') + '</span><span class="cxm-s">' + (aberta ? '▴' : '▾') + '</span>';
      html(h3, h);
    });
  }
  function soltarResumos() {
    var pane = document.getElementById('pane-fechar'); if (!pane) return;
    pane.querySelectorAll(':scope > .secao.cxm-rec').forEach(function (s) {
      var h3 = s.querySelector(':scope > h3');
      if (h3 && h3.getAttribute('data-cxm-nome')) html(h3, esc(h3.getAttribute('data-cxm-nome')));
    });
  }

  function atualizar() {
    var body = document.body; if (!body) return;
    var menu = el('cxm-menu', 'nav', body, null);
    if (menu && !menu.dataset.pronto) {
      menu.dataset.pronto = '1'; menu.setAttribute('aria-label', 'Partes do caixa');
      menu.addEventListener('click', function (e) { var b = e.target.closest('button[data-cxm]'); if (b) window._cxMenuIr(b.getAttribute('data-cxm')); });
    }
    var veu = el('cxm-veu', 'div', body, null);
    if (veu && !veu.dataset.pronto) {
      veu.dataset.pronto = '1';
      veu.innerHTML = '<div class="cxm-folha" role="dialog" aria-label="Mais"><div class="cxm-pega"></div><h3>Mais</h3>' +
        MAIS.map(function (m) { return '<button type="button" data-cxm-mais="' + m[0] + '"><span class="e">' + m[1] + '</span><span class="t"><b>' + m[2] + '</b><span>' + m[3] + '</span></span><span>›</span></button>'; }).join('') + '</div>';
      veu.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-cxm-mais]');
        if (b) { fecharMais(); window._cxMenuIr(b.getAttribute('data-cxm-mais')); return; }
        if (e.target === veu) fecharMais();
      });
    }
    var receb = document.getElementById('pane-receb');
    var hero = receb ? el('cxm-hero', 'div', receb, receb.firstChild) : null;
    var fech = document.getElementById('pane-fechar');
    var falta = fech ? el('cxm-falta', 'div', fech, fech.firstChild) : null;
    if (falta && !falta.dataset.pronto) {
      falta.dataset.pronto = '1';
      falta.addEventListener('click', function (e) { var b = e.target.closest('button[data-cxm-ir]'); if (b) irPendencia(b.getAttribute('data-cxm-ir')); });
    }
    var app = document.getElementById('app');
    if (app) el('cxm-espaco', 'div', app, null);

    if (!ligado()) {
      if (body.classList.contains('cxm-on')) soltarResumos();
      classe(body, 'cxm-on', false);
      classe(document.documentElement, 'cxm-on', false);
      html(menu, '');
      if (veu) classe(veu, 'on', false);
      return;
    }
    classe(body, 'cxm-on', true);
    classe(document.documentElement, 'cxm-on', true);
    preparar();
    var ativa = abaAtiva();
    var parte = ['supr', 'hist', 'guia'].indexOf(ativa) >= 0 ? 'mais' : ativa;
    var n = 0, fz = false;
    try { if (!S.modoConsulta) { n = pendencias().length; fz = fechado(); } } catch (e) {}
    html(menu, MENU.map(function (m) {
      var sel = parte === m[0];
      return '<button type="button" data-cxm="' + m[0] + '" class="' + (sel ? 'on' : '') + '"' + (sel ? ' aria-current="page"' : '') +
        '><b>' + m[1] + '</b>' + m[2] + (m[0] === 'fechar' && n > 0 && !fz ? '<i>' + n + '</i>' : '') + '</button>';
    }).join(''));
    if (hero) desenharHero(hero);
    if (falta) desenharFalta(falta);
    prepararResumos();
  }

  // O Pré-fechamento só é montado quando a aba Fechar abre (renderFechar, que também põe o
  // repique no campo). Pro selo do botão Fechar já valer desde a abertura do caixa, monta uma
  // vez por caixa, com a aba ainda escondida — é só desenho, não grava nada.
  var preparado = null, preparando = false;
  function preparar() {
    if (preparando) return;
    try {
      if (!S.fech || S.modoConsulta || preparado === S.fech.id) return;
      var pre = document.getElementById('preFecharCheck');
      if (pre && pre.innerHTML.trim()) { preparado = S.fech.id; return; }
      if (typeof renderFechar !== 'function') return;
      preparando = true; preparado = S.fech.id;
      renderFechar();
    } catch (e) {} finally { preparando = false; }
  }

  function abrirMais() { var v = document.getElementById('cxm-veu'); if (v) classe(v, 'on', true); }
  function fecharMais() { var v = document.getElementById('cxm-veu'); if (v) classe(v, 'on', false); }

  function irPendencia(alvo) {
    if (alvo.charAt(0) !== '#') { window._cxMenuIr(alvo); return; }
    var e = document.querySelector(alvo); if (!e) return;
    if (abaAtiva() !== 'fechar') window._cxMenuIr('fechar');
    try { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { try { e.scrollIntoView(); } catch (_) {} }
    var foco = /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) ? e : null;
    if (foco) { try { foco.focus({ preventScroll: true }); } catch (x) {} }
    e.classList.remove('cxm-pisca'); void e.offsetWidth; e.classList.add('cxm-pisca');
  }

  window._cxMenuIr = function (parte) {
    if (parte === 'mais') { abrirMais(); return; }
    if (typeof window.irPara === 'function') window.irPara(parte);
    atualizar();
  };
  window._cxMenuAtualizar = atualizar;
  window._cxFalta = { linhas: linhasPre, pendencias: pendencias, fechado: fechado, destino: destino };   // a central do computador lê a mesma lista (gn-caixa-central.js)
  window._cxMenuParte = function () { return document.body.classList.contains('cxm-on') ? abaAtiva() : 'todas'; };

  // Toda troca de aba (menu, tira, barra lateral, Guia, links do próprio app) passa por irPara;
  // todo redesenho dos números, por renderTudo / renderPreFechamento.
  function embrulhar(nome) {
    var orig = window[nome];
    if (typeof orig !== 'function' || orig.__cxm) return;
    var novo = function () { var r = orig.apply(this, arguments); try { atualizar(); } catch (e) {} return r; };
    novo.__cxm = true;
    window[nome] = novo;
  }
  function embrulharTudo() { embrulhar('irPara'); embrulhar('renderTudo'); embrulhar('renderPreFechamento'); }

  function iniciar() {
    embrulharTudo();
    atualizar();
    // O Pré-fechamento só é redesenhado no renderFechar; ao digitar repique, valor encontrado
    // ou total do sistema, redesenha ele (é só a lista, não grava nada) pra contagem acompanhar.
    var fech = document.getElementById('pane-fechar');
    if (fech && !fech.__cxm) {
      fech.__cxm = true;
      var redesenhar = function (e) {
        if (!document.body.classList.contains('cxm-on')) return;
        if (!e.target || !/^(valorEncontrado|repiqueInput|totalSistema)$/.test(e.target.id)) return;
        try { if (S.fech && typeof window.renderPreFechamento === 'function') window.renderPreFechamento(); } catch (x) {}
      };
      fech.addEventListener('input', redesenhar);
      fech.addEventListener('change', redesenhar);
    }
    var pre = document.getElementById('preFecharCheck');
    if (pre && window.MutationObserver && !pre.__cxm) {
      pre.__cxm = true;
      new MutationObserver(function () { atualizar(); }).observe(pre, { childList: true, subtree: true, characterData: true });
    }
    var app = document.getElementById('app');
    if (app && window.MutationObserver && !app.__cxm) {
      app.__cxm = true;
      new MutationObserver(function () { atualizar(); }).observe(app, { attributes: true, attributeFilter: ['class'] });
    }
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', atualizar); } catch (e) { window.addEventListener('resize', atualizar); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.addEventListener('load', function () { embrulharTudo(); atualizar(); });
  setTimeout(function () { embrulharTudo(); atualizar(); }, 1500);
})();
