/* ── Check-list: MENU DE BAIXO (layout 2027) ────────────────────────────────────────────
   Pedido do Tiago (19/12/2026): entre 3 prévias do Check-list, escolheu a "Menu embaixo" —
   o mesmo jeito da Página Inicial (gn-home-menu.js) e do Painel (gn-painel-menu.js).

   O que muda: no celular (< 768 px), a tira de 19 abas do topo some e entra um menu fixo
   no pé com 4 botões:
     ☀️ Hoje     — só o que é do dia (pedido do Tiago, 26/12/2026): data, O que falta hoje, progresso numa linha,
                   faturamento, foto da gorjeta e banda. Equipe e Loja moram no botão Equipe, que avisa quando há pendência;
     ✅ Rotina   — Abertura, Check-list e Fechamento, com uma chave de três no topo e a hora de cada uma;
     🧰 Operação — grade com Carnes, Vendidos, Insumos, Utensílios, Manutenção, Caixa,
                   Fichas e Banco;
     👥 Equipe   — grade com Equipe (cartões da semana, onde se marca a folga), Escala,
                   Férias, Banda, Histórico, Gestão, Simular 5x2, Loja e Guia.

   UMA PARTE DE CADA VEZ (pedido do Tiago, 23/12/2026: "quando eu clicar em equipe aparecer
   só a equipe"). Metade das abas (Escala, Férias, Banda, Histórico, Gestão, Simular, Guia,
   Vendidos, Caixa, Fichas, Banco) mora FORA do .page-content, e a grade só escondia as de
   dentro: com a Escala aberta, tocar em Equipe punha a grade em cima e a Escala continuava
   inteira embaixo. E Equipe › Equipe / Loja abriam a aba Dados toda, rolada até o grupo.
   Agora a grade esconde qualquer aba, Equipe e Loja mostram só o grupo delas, e um botão no
   topo volta pra grade. É só CSS (classe no <body>): os campos continuam na página, com o
   que foi digitado, e quem grava é o mesmo código de sempre. Um caminho que não é do menu
   (trava, "Resolver", "Marcar a folga") e pede a aba Dados continua abrindo ela inteira.

   Nada é apagado nem copiado. Os botões chamam o switchTab() de sempre, então as TRAVAS
   (pendências essenciais, "folga primeiro", validade, utensílios…), as permissões por aba
   (permissoes.checklist_abas), a regra da Maglia (ABAS_FORA_MAGLIA) e os relatórios
   continuam exatamente iguais: uma aba que a tira escondia, a grade também esconde (ela lê
   o display do botão da tira). As travas ficam no <body>, por cima de tudo (z-index 9000),
   e o menu fica embaixo delas (z-index 80).

   Onde NÃO vale: computador (≥ 768 px, lá é a barra lateral) e quando o aparelho tem
   gn_cl_menu = 'todas' — é o padrão das suítes (tests/_env.js), que foram escritas com a
   tira de abas à vista. Teste: tests/e2e/e2e_checklist_menu.js. */
(function () {
  'use strict';
  if (window.__gnChecklistMenu) return;
  window.__gnChecklistMenu = true;

  var CHAVE = 'gn_cl_menu';   // 'todas' desliga
  var MENU = [['hoje', '☀️', 'Hoje'], ['rotina', '✅', 'Rotina'], ['operacao', '🧰', 'Operação'], ['equipe', '👥', 'Equipe']];
  var ROTINA = [['abertura', '🌅', 'Abertura'], ['checklist', '✅', 'Check-list'], ['fechamento', '🌙', 'Fechamento']];
  // [aba, ícone, nome, linha de baixo]. 'equipe' e 'loja' abrem um grupo da aba Dados.
  var OPER = [['carnes', '🥩', 'Carnes', 'contagem do dia'], ['vendas', '🧾', 'Vendidos', 'pratos vendidos'],
    ['faltas', '🍎', 'Insumos', 'faltas do dia'], ['utensilios', '🍽️', 'Utensílios', 'quebras e contagem'],
    ['manutencao', '🔧', 'Manutenção', 'consertos e reposição'], ['caixa', '💵', 'Caixa', 'livro caixa do mês'],
    ['fichas', '📋', 'Fichas', 'fichas técnicas'], ['banco', '⏱', 'Banco', 'banco de horas']];
  var GEST = [['equipe', '👥', 'Equipe', 'status da semana e folgas'], ['escala', '📅', 'Escala', 'escala da semana'],
    ['ferias', '🏖', 'Férias', 'férias da equipe'], ['banda', '🎸', 'Banda', 'agenda e couvert'],
    ['historico', '📅', 'Histórico', 'dias anteriores'], ['gestao', '📊', 'Gestão', 'resumo da semana'],
    ['sim5x2', '🧪', 'Simular 5x2', 'rascunho da escala'], ['loja', '🗂', 'Loja', 'documentos e meta'],
    ['guia', '📖', 'Guia', 'passo a passo do app']];
  var GRUPO_DADOS = { equipe: 'dados-grupo-equipe', loja: 'dados-grupo-loja' };

  var css = `
  .clm-menu,#clm-seg,#clm-grade,#clm-espaco,#clm-voltar,#clm-prog{display:none}
  @media (max-width:767px){
    body.clm-on .chk-header .tabs-wrap,body.clm-on #tabsCollapsedBar,body.clm-on #tabs-recentes{display:none!important}
    body.clm-on #clm-espaco{display:block;height:calc(88px + env(safe-area-inset-bottom,0px))}
    body.clm-on .clm-menu{display:grid;grid-template-columns:repeat(var(--clm-n,4),minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:80;
      background:var(--s1,#fff);border-top:1px solid var(--b2,rgba(0,0,0,.12));box-shadow:0 -4px 16px rgba(0,0,0,.06);
      padding:7px 6px calc(8px + env(safe-area-inset-bottom,0px))}
    .clm-menu button{border:none;background:none;font-family:inherit;color:var(--t3);display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11.5px;font-weight:800;min-height:54px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0}
    .clm-menu button b{width:58px;height:32px;border-radius:16px;display:grid;place-items:center;font-size:19px;line-height:1;transition:background .15s,transform .08s}
    .clm-menu button.on{color:var(--t1)}
    .clm-menu button.on b{background:color-mix(in srgb,var(--gn,#E8580A) 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--gn,#E8580A) 50%,transparent)}
    .clm-menu button:active b{transform:scale(.93)}
    .clm-menu button i{position:absolute;top:-2px;right:calc(50% - 32px);background:#ef4444;color:#fff;font-style:normal;font-size:10px;font-weight:800;
      border-radius:999px;padding:1px 5px;min-width:16px;text-align:center}
    body.clm-on #gn-deploy-update-banner{bottom:calc(92px + env(safe-area-inset-bottom,0px))!important}

    /* Rotina: chave de três no topo */
    body.clm-on.clm-rotina #clm-seg{display:grid;grid-template-columns:repeat(var(--clm-sn,3),minmax(0,1fr));gap:4px;background:var(--s2);border-radius:999px;
      padding:4px;margin:0 0 12px;box-shadow:inset 0 0 0 1px var(--b2,rgba(0,0,0,.12))}
    #clm-seg button{border:none;background:none;border-radius:999px;min-height:44px;font-family:inherit;font-weight:800;font-size:12.5px;color:var(--t2);
      line-height:1.15;cursor:pointer;padding:4px 2px}
    #clm-seg button small{display:block;font-size:10.5px;font-weight:700;color:var(--t3)}
    #clm-seg button.on{background:var(--s1,#fff);color:var(--t1);box-shadow:0 1px 0 rgba(0,0,0,.08),0 0 0 1px var(--b2,rgba(0,0,0,.12))}
    #clm-seg button.ok small{color:#15803d}
    #clm-seg button em{display:block;font-style:normal;line-height:1.25}

    /* Operação / Equipe: grade de botões no lugar das abas */
    body.clm-on.clm-grade-on #clm-grade{display:block}
    body.clm-on.clm-grade-on .tab-content{display:none!important}
    #clm-grade .clm-tit{font-size:13px;font-weight:800;color:var(--t2);margin:2px 2px 10px}
    #clm-grade .clm-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    #clm-grade button{border:1px solid var(--b2,rgba(0,0,0,.12));text-align:left;background:var(--s1,#fff);border-radius:18px;padding:12px 12px 11px;
      min-height:92px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;position:relative;cursor:pointer;font-family:inherit;color:var(--t1);
      box-shadow:0 3px 0 rgba(0,0,0,.08),0 5px 12px rgba(0,0,0,.05)}
    :root[data-tema="escuro"] #clm-grade button{box-shadow:0 3px 0 rgba(0,0,0,.55),0 5px 12px rgba(0,0,0,.3)}
    #clm-grade button:active{transform:translateY(2px)}
    #clm-grade button .e{font-size:22px;line-height:1}
    #clm-grade button .nm{display:block;font-size:13.5px;font-weight:800}
    #clm-grade button .q{display:block;font-size:11.5px;color:var(--t3);font-weight:600}
    #clm-grade button.alerta{border-color:rgba(185,28,28,.35)}
    #clm-grade button.alerta .q{color:#b91c1c;font-weight:800}
    /* Uma parte de cada vez: só o grupo escolhido da aba Dados, e o botão de voltar */
    body.clm-on.clm-so-equipe #tab-dados > *:not(#dados-grupo-equipe),
    body.clm-on.clm-so-loja #tab-dados > *:not(#dados-grupo-loja){display:none!important}
    body.clm-on.clm-so-equipe #dados-grupo-equipe > summary,body.clm-on.clm-so-loja #dados-grupo-loja > summary{pointer-events:none}
    body.clm-on.clm-so-equipe #dados-grupo-equipe .dados-grupo-seta,body.clm-on.clm-so-loja #dados-grupo-loja .dados-grupo-seta{display:none}
    body.clm-on.clm-parte #clm-voltar{display:inline-flex}
    #clm-voltar{align-items:center;gap:6px;border:1px solid var(--b2,rgba(0,0,0,.12));background:var(--s1,#fff);color:var(--t1);border-radius:999px;
      min-height:44px;padding:0 18px 0 14px;margin:0 0 12px;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;
      box-shadow:0 2px 0 rgba(0,0,0,.08)}
    :root[data-tema="escuro"] #clm-voltar{box-shadow:0 2px 0 rgba(0,0,0,.55)}
    #clm-voltar:active{transform:translateY(1px)}
    /* Hoje: só o que é do dia. Equipe e Loja moram no botão Equipe; o progresso vira uma linha. */
    body.clm-on.clm-hoje #dados-grupo-equipe,body.clm-on.clm-hoje #dados-grupo-loja,body.clm-on.clm-hoje #tab-dados > .dados-prog{display:none!important}
    body.clm-on.clm-hoje #clm-prog{display:flex}
    #clm-prog{align-items:center;gap:10px;width:100%;min-height:48px;box-sizing:border-box;border:1px solid var(--b2,rgba(0,0,0,.12));background:var(--s1,#fff);color:var(--t1);
      border-radius:14px;padding:8px 14px;margin:0 0 14px;font-family:inherit;font-size:12.5px;font-weight:800;text-align:left;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.08)}
    :root[data-tema="escuro"] #clm-prog{box-shadow:0 2px 0 rgba(0,0,0,.55)}
    #clm-prog span{flex:1;height:8px;border-radius:4px;background:var(--s3,rgba(0,0,0,.1));overflow:hidden}
    #clm-prog span i{display:block;height:100%;background:var(--gn,#E8580A);border-radius:4px}
    #clm-prog.ok span i{background:#16a34a}
    /* Aba de fora do .page-content: sem o vão de 80 px que sobrava antes dela */
    body.clm-on.clm-fora .page-content{padding-bottom:0}
    #clm-grade .clm-nota{font-size:11.5px;color:var(--t3);margin:10px 2px 0;line-height:1.4}
  }
  @media (prefers-reduced-motion:reduce){ .clm-menu button b{transition:none} }
  `;
  (function () {
    if (document.getElementById('gn-checklist-menu-css')) return;
    var st = document.createElement('style'); st.id = 'gn-checklist-menu-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  // No computador, com a central (gn-checklist-central.js), o menu fica ligado sem aparecer: é ele que sabe a parte aberta.
  function noPc() { return !!(window._chkCentral && window._chkCentral.ligado()); }
  function ligado() { return (ler(CHAVE) !== 'todas' && celular()) || noPc(); }
  function abaAtiva() { try { return _activeTab; } catch (e) { return 'dados'; } }
  // Só mexe na classe quando muda: classList.remove/toggle reescrevem o atributo class mesmo
  // sem mudança, e cada escrita no <body> conta como uma troca (e2e_colapso_abas mede isso).
  function classe(e, nome, sim) { if (e && e.classList.contains(nome) !== !!sim) e.classList.toggle(nome, !!sim); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // O botão da tira de abas de cada aba: é ele que diz se a aba existe pra esta sessão
  // (aplicarPermissaoAbas e aplicarRestricaoAbasMaglia escondem o botão).
  function botaoDaAba(tab) {
    var bs = document.querySelectorAll('.tabs-wrap .tab-btn');
    for (var i = 0; i < bs.length; i++) {
      var m = (bs[i].getAttribute('onclick') || '').match(/switchTab\('([^']+)'/);
      if (m && m[1] === tab) return bs[i];
    }
    return null;
  }
  function abaVisivel(tab) {
    if (GRUPO_DADOS[tab]) tab = 'dados';
    var b = botaoDaAba(tab);
    if (!b || b.style.display === 'none') return false;
    if (!document.getElementById('tab-' + tab)) return false;
    // O Guia fica sempre à mão, como na tira (aplicarPermissaoAbas não esconde o Guia).
    try { if (tab !== 'guia' && typeof _temAcessoAbaChecklist === 'function' && !_temAcessoAbaChecklist(tab)) return false; } catch (e) {}
    return true;
  }

  // Mesma conta do updateSummary(): marcado ou não conforme conta como feito.
  function contaFase(f) {
    var mapa = null;
    try { mapa = f === 'abertura' ? SETORES_ABERTURA : f === 'checklist' ? SETORES_CHECKLIST : SETORES_FECHAMENTO; } catch (e) { return null; }
    var st = null; try { st = state; } catch (e) { return null; }
    var feito = 0, total = 0;
    Object.keys(mapa).forEach(function (s) {
      total += mapa[s].items.length;
      var lista = (st[f] && st[f][s]) || {};
      Object.keys(lista).forEach(function (k) { var v = lista[k]; if (v && (v.checked || v.naoConforme)) feito++; });
    });
    return { feito: Math.min(feito, total), total: total };
  }
  function faseDeAgora() {
    var vis = ROTINA.filter(function (r) { return abaVisivel(r[0]); });
    for (var i = 0; i < vis.length; i++) { var c = contaFase(vis[i][0]); if (c && c.feito < c.total) return { aba: vis[i][0], falta: c.total - c.feito }; }
    return vis.length ? { aba: vis[vis.length - 1][0], falta: 0 } : null;
  }
  // Só conserto em Manutenção; a louça é de Utensílios (_manutContagem, gn-checklist.html).
  function manutConta() { try { return _manutContagem(); } catch (e) { return { conserto: 0, confirmar: 0, louca: 0 }; } }
  function faltasDoDia() { try { return (state.faltas || []).length; } catch (e) { return 0; } }

  // O que pede atenção nos dois blocos que saíram do Hoje: aparece no botão Equipe e na grade.
  function avisosEquipe() {
    var r = { cad: 0, docs: 0, docTxt: '' };
    try { var c = document.getElementById('cadastro-incompleto-card'); if (c && c.innerHTML.trim()) r.cad = _cadastroFuncIncompletos(comissoesWD.funcs).length; } catch (e) {}
    try {
      var b = document.getElementById('docs-alerta-badge'), t = b && b.style.display !== 'none' ? b.textContent.trim() : '';
      if (t) { r.docs = parseInt((/\d+/.exec(t) || [1])[0], 10); r.docTxt = t.replace(/^\D+/, ''); }
    } catch (e) {}
    return r;
  }

  var inteira = false;   // a aba Dados foi pedida por uma trava ou atalho: mostra tudo
  var grade = null;      // 'operacao' | 'equipe' quando a grade está na tela
  var vistaEquipe = false; // aba Dados aberta pelo botão Equipe (grupo da equipe/loja)
  var grupoSo = '';        // 'equipe' | 'loja': qual grupo da aba Dados está sozinho na tela
  var grupoAberto = false; // como o grupo estava antes de ser aberto pelo menu
  var peloMenu = false;    // a troca de aba em curso veio do menu
  function classeSo(g) { return 'clm-so-' + g; }
  // Fecha a vista de um grupo só. Voltando pra aba Dados pelo menu (Hoje) ou indo pra outra
  // aba, o grupo fica como estava; quem chegou por outro caminho (trava) encontra ele aberto.
  function sairDoGrupo(devolver) {
    if (!grupoSo) return;
    var d = document.getElementById(GRUPO_DADOS[grupoSo]);
    if (devolver && d && !grupoAberto) d.open = false;
    grupoSo = ''; vistaEquipe = false;
  }
  // Campo com algo digitado: confirma antes de esconder. No iPhone tocar num botão não tira
  // o foco do campo, e o que grava no "change" só gravaria no próximo toque.
  function confirmarDigitado() {
    try { var a = document.activeElement; if (a && a.matches('input,textarea,select') && a.closest('.tab-content')) a.blur(); } catch (e) {}
  }

  function parteDaAba(tab) {
    if (ROTINA.some(function (r) { return r[0] === tab; })) return 'rotina';
    if (OPER.some(function (r) { return r[0] === tab; })) return 'operacao';
    if (GEST.some(function (r) { return r[0] === tab; })) return 'equipe';
    if (tab === 'dados') return vistaEquipe ? 'equipe' : 'hoje';
    return 'hoje';
  }

  function el(id, tag, pai, antes) {
    var e = document.getElementById(id);
    if (!e && pai) { e = document.createElement(tag); e.id = id; pai.insertBefore(e, antes || null); }
    return e;
  }

  function desenharGrade(qual) {
    var g = document.getElementById('clm-grade'); if (!g) return;
    var lista = (qual === 'operacao' ? OPER : GEST).filter(function (r) { return abaVisivel(r[0]); });
    var mc = manutConta(), mp = mc.conserto, fl = faltasDoDia(), av = avisosEquipe();
    var html = '<div class="clm-tit">' + (qual === 'operacao' ? 'Operação da loja' : 'Equipe e gestão') + '</div><div class="clm-g">' +
      lista.map(function (r) {
        var q = r[3], cls = '';
        if (r[0] === 'manutencao' && mp > 0) { q = mp + (mp === 1 ? ' pendente' : ' pendentes'); cls = 'alerta'; }
        else if (r[0] === 'manutencao' && mc.confirmar > 0) q = mc.confirmar + ' para confirmar';
        if (r[0] === 'equipe' && av.cad > 0) { q = av.cad + (av.cad === 1 ? ' cadastro incompleto' : ' cadastros incompletos'); cls = 'alerta'; }
        if (r[0] === 'loja' && av.docs > 0) { q = 'documento: ' + av.docTxt; cls = 'alerta'; }
        if (r[0] === 'utensilios' && mc.louca > 0) q = mc.louca + ' esperando';
        if (r[0] === 'faltas' && fl > 0) { q = fl + (fl === 1 ? ' falta lançada' : ' faltas lançadas'); }
        return '<button type="button" data-clm-aba="' + r[0] + '" class="' + cls + '"><span class="e">' + r[1] + '</span><span><span class="nm">' + esc(r[2]) +
          '</span><span class="q">' + esc(q) + '</span></span></button>';
      }).join('') + '</div>' + (lista.length ? '' : '<div class="clm-nota">Nenhuma parte liberada para o seu acesso aqui.</div>');
    if (g.innerHTML !== html) g.innerHTML = html;
  }

  function atualizar() { desenhar(); if (window._chkCentral) window._chkCentral.aplicar(); }
  function desenhar() {
    var ok = ligado();
    var body = document.body;
    if (!body) return;
    var pc = document.querySelector('.page-content');
    var app = document.getElementById('app');
    var menu = el('clm-menu', 'nav', body, null);
    if (menu && !menu.dataset.pronto) {
      menu.dataset.pronto = '1'; menu.className = 'clm-menu'; menu.setAttribute('aria-label', 'Partes do Check-list');
      menu.addEventListener('click', function (e) { var b = e.target.closest('button[data-clm]'); if (b) window._chkMenuIr(b.getAttribute('data-clm')); });
    }
    var seg = pc ? el('clm-seg', 'div', pc, pc.firstChild) : null;
    if (seg && !seg.dataset.pronto) {
      seg.dataset.pronto = '1'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Abertura, Check-list e Fechamento');
      seg.addEventListener('click', function (e) { var b = e.target.closest('button[data-clm-fase]'); if (b) irAba(b.getAttribute('data-clm-fase')); });
    }
    var gr = pc ? el('clm-grade', 'div', pc, seg ? seg.nextSibling : pc.firstChild) : null;
    if (gr && !gr.dataset.pronto) {
      gr.dataset.pronto = '1';
      gr.addEventListener('click', function (e) { var b = e.target.closest('button[data-clm-aba]'); if (b) irAba(b.getAttribute('data-clm-aba')); });
    }
    // Botão de voltar pra grade: fica no topo de qualquer parte de Operação ou Equipe.
    var volta = pc ? el('clm-voltar', 'button', pc, seg ? seg.nextSibling : pc.firstChild) : null;
    if (volta && !volta.dataset.pronto) {
      volta.dataset.pronto = '1'; volta.type = 'button'; volta.textContent = '‹ Voltar';
      volta.addEventListener('click', function () { var p = volta.dataset.parte; if (p) window._chkMenuIr(p); });
    }
    // Espaço do menu no fim da página: depois da última aba, porque várias ficam fora do #app
    // (dentro dele, o espaço sobrava em cima da Escala e o fim dela ficava atrás do menu).
    var fim = document.getElementById('tab-guia');
    if (fim && fim.parentNode) el('clm-espaco', 'div', fim.parentNode, fim.nextSibling); else if (app) el('clm-espaco', 'div', app, null);

    if (!ok) {
      classe(body, 'clm-on', false); classe(body, 'clm-rotina', false); classe(body, 'clm-grade-on', false);
      ['clm-so-equipe', 'clm-so-loja', 'clm-parte', 'clm-fora', 'clm-hoje'].forEach(function (c) { classe(body, c, false); });
      if (menu && menu.innerHTML) menu.innerHTML = '';
      grade = null; sairDoGrupo(true);
      return;
    }
    classe(body, 'clm-on', true);
    if (noPc()) grade = null;   // lá as abas da parte ficam no topo, sem grade
    var ativa = abaAtiva();
    var parte = grade || parteDaAba(ativa);
    classe(body, 'clm-grade-on', !!grade);
    classe(body, 'clm-rotina', !grade && parte === 'rotina');
    if (grade) desenharGrade(grade);
    Object.keys(GRUPO_DADOS).forEach(function (g) { classe(body, classeSo(g), !grade && ativa === 'dados' && grupoSo === g); });
    classe(body, 'clm-hoje', !grade && ativa === 'dados' && !grupoSo && !inteira);
    var prog = document.querySelector('#tab-dados > .dados-prog');
    prog = prog ? el('clm-prog', 'button', prog.parentNode, prog) : null;
    if (prog) {
      if (!prog.dataset.pronto) { prog.dataset.pronto = '1'; prog.type = 'button'; prog.addEventListener('click', function () { window._chkMenuIr('rotina'); }); }
      var pf = 0, pt = 0; ROTINA.forEach(function (r) { var c = contaFase(r[0]); if (c && abaVisivel(r[0])) { pf += c.feito; pt += c.total; } });
      var ph = '📋 Progresso <span><i style="width:' + (pt ? Math.round(pf * 100 / pt) : 0) + '%"></i></span>' + pf + ' de ' + pt + ' ›';
      if (prog.dataset.h !== ph) { prog.dataset.h = ph; prog.innerHTML = ph; }
      classe(prog, 'ok', pt > 0 && pf >= pt);
      prog.hidden = !pt;
    }
    var naParte = !grade && (parte === 'operacao' || parte === 'equipe');
    classe(body, 'clm-parte', naParte);
    var tela = document.getElementById('tab-' + ativa);
    classe(body, 'clm-fora', !grade && !!tela && !!pc && !pc.contains(tela));
    if (volta && naParte && volta.dataset.parte !== parte) {
      volta.dataset.parte = parte;
      volta.setAttribute('aria-label', 'Voltar para ' + (parte === 'operacao' ? 'Operação' : 'Equipe'));
    }

    // Menu: some o botão que não tem nenhuma aba liberada pra esta sessão.
    var agora = faseDeAgora();
    var mp = manutConta().conserto, av = avisosEquipe();
    var itens = MENU.filter(function (m) {
      if (m[0] === 'hoje') return abaVisivel('dados');
      if (m[0] === 'rotina') return ROTINA.some(function (r) { return abaVisivel(r[0]); });
      return (m[0] === 'operacao' ? OPER : GEST).some(function (r) { return abaVisivel(r[0]); });
    });
    menu.style.setProperty('--clm-n', String(itens.length || 1));
    var html = itens.map(function (m) {
      var n = m[0] === 'rotina' && agora ? agora.falta : m[0] === 'operacao' && abaVisivel('manutencao') ? mp : m[0] === 'equipe' && abaVisivel('dados') ? av.cad + av.docs : 0;
      return '<button type="button" data-clm="' + m[0] + '" class="' + (parte === m[0] ? 'on' : '') + '"' + (parte === m[0] ? ' aria-current="page"' : '') +
        '><b>' + m[1] + '</b>' + m[2] + (n > 0 ? '<i>' + n + '</i>' : '') + '</button>';
    }).join('');
    if (menu.innerHTML !== html) menu.innerHTML = html;

    if (seg) {
      var vis = ROTINA.filter(function (r) { return abaVisivel(r[0]); });
      seg.style.setProperty('--clm-sn', String(vis.length || 1));
      var sh = vis.map(function (r) {
        var c = contaFase(r[0]) || { feito: 0, total: 0 };
        var hora = ''; try { hora = _selo(r[0]); } catch (e) {}   // começou / concluiu, a mesma conta do resumo do dia
        var cls = (ativa === r[0] ? 'on' : '') + (c.total && c.feito >= c.total ? ' ok' : '');
        return '<button type="button" data-clm-fase="' + r[0] + '" class="' + cls.trim() + '">' + r[1] + ' ' + r[2] + '<small>' + c.feito + '/' + c.total + '</small>' + (hora ? '<em>' + hora + '</em>' : '') + '</button>';
      }).join('');
      if (seg.__h !== sh) { seg.__h = sh; seg.innerHTML = sh; }
    }
  }

  function topo() { try { window.scrollTo({ top: 0 }); } catch (e) { try { window.scrollTo(0, 0); } catch (_) {} } }

  function trocar(tab) { peloMenu = true; try { window.switchTab(tab, botaoDaAba(tab)); } finally { peloMenu = false; } }

  // Abre uma aba pelo switchTab de sempre (é ele que aplica as travas).
  function irAba(tab) {
    var grupo = GRUPO_DADOS[tab];
    var alvo = grupo ? 'dados' : tab;
    confirmarDigitado();
    trocar(alvo);
    if (abaAtiva() !== alvo) { atualizar(); return; }   // travou (pendência aberta): a trava já está na tela; fica como estava
    if (grupo) {
      var d = document.getElementById(grupo);
      if (d) { grupoAberto = d.open; d.open = true; grupoSo = tab; vistaEquipe = true; }
    }
    atualizar();
    topo();
  }

  window._chkMenuIr = function (parte) {
    confirmarDigitado();
    if (parte === 'hoje') { inteira = false; trocar('dados'); topo(); atualizar(); return; }
    if (parte === 'rotina') {
      var ativa = abaAtiva();
      var f = ROTINA.some(function (r) { return r[0] === ativa; }) && !grade ? ativa : (faseDeAgora() || {}).aba;
      if (f) irAba(f);
      atualizar(); return;
    }
    if (parte === 'operacao' || parte === 'equipe') { grade = parte; topo(); atualizar(); }
  };
  window._chkMenuAtualizar = atualizar;
  // O que a central do computador usa: as mesmas partes, permissões, números e troca de aba.
  window._chkMenu = {
    abas: { rotina: ROTINA, operacao: OPER, equipe: GEST }, visivel: abaVisivel, ir: irAba,
    avisos: function () { var a = avisosEquipe(), m = manutConta(); return { manutencao: m.conserto, utensilios: m.louca, faltas: faltasDoDia(), equipe: a.cad, loja: a.docs }; },
    numeros: function () { var a = avisosEquipe(), f = faseDeAgora(); return { rotina: f ? f.falta : 0, operacao: abaVisivel('manutencao') ? manutConta().conserto : 0, equipe: abaVisivel('dados') ? a.cad + a.docs : 0 }; }
  };
  window._chkMenuParte = function () { return document.body.classList.contains('clm-on') ? (grade || parteDaAba(abaAtiva())) : 'todas'; };

  // Toda troca de aba (do menu, da trava, de um link "Resolver", do Guia) passa por aqui.
  function embrulhar() {
    var orig = window.switchTab;
    if (typeof orig !== 'function' || orig.__clm) return typeof orig === 'function';
    var novo = function (tab) {
      var r = orig.apply(this, arguments);
      if (abaAtiva() === tab) { grade = null; if (!peloMenu) inteira = tab === 'dados'; else if (tab !== 'dados') inteira = false; sairDoGrupo(peloMenu || tab !== 'dados'); }
      atualizar();
      return r;
    };
    novo.__clm = true;
    window.switchTab = novo;
    // Dia aberto pelo Histórico não é trava: mostra o Hoje enxuto.
    var doHist = window.loadDayFromHistory;
    if (typeof doHist === 'function') window.loadDayFromHistory = function () { var r = doHist.apply(this, arguments); inteira = false; atualizar(); return r; };
    // Rolar até um cartão da aba Dados que não é do grupo na tela: mostra a aba inteira antes,
    // senão a rolagem iria até algo escondido.
    var abrirPara = window._dadosGrupoAbrirPara;
    if (typeof abrirPara === 'function') window._dadosGrupoAbrirPara = function (alvo) {
      try {
        if (grupoSo && alvo.closest('#tab-dados') && !alvo.closest('#' + GRUPO_DADOS[grupoSo])) { sairDoGrupo(false); atualizar(); }
      } catch (e) {}
      try { if (!grupoSo && !inteira && alvo.closest('#dados-grupo-equipe,#dados-grupo-loja')) { inteira = true; atualizar(); } } catch (e) {}
      return abrirPara.apply(this, arguments);
    };
    return true;
  }

  function iniciar() {
    embrulhar();
    atualizar();
    // O resumo do dia (updateSummary) é redesenhado a cada item marcado: aproveita pra
    // atualizar os números do menu e da chave da Rotina.
    var resumo = document.getElementById('checklist-summary');
    if (resumo && window.MutationObserver && !resumo.__clm) {
      resumo.__clm = true;
      new MutationObserver(function () { atualizar(); }).observe(resumo, { childList: true, subtree: true, characterData: true });
    }
    // Os avisos da Equipe e da Loja chegam depois (rede): atualiza o número do botão.
    if (window.MutationObserver) ['dados-res-equipe', 'dados-res-loja'].forEach(function (i) {
      var e = document.getElementById(i); if (e) new MutationObserver(function () { atualizar(); }).observe(e, { childList: true, subtree: true, characterData: true });
    });
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', atualizar); } catch (e) { window.addEventListener('resize', atualizar); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  // A sessão e as permissões chegam depois (login, aplicarPermissaoAbas): confere de novo.
  window.addEventListener('load', function () { embrulhar(); atualizar(); });
  setTimeout(atualizar, 1500);
  setTimeout(atualizar, 5000);
})();
