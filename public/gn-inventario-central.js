/* ── Inventário no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ───────────────────────────
   Pedido do Tiago (01/01/2027). Só layout: quantidade, transferência, manutenção, exclusão, fila, auditoria, WhatsApp e PDF são os
   de sempre. A coluna, a lateral e a busca são as comuns (gn-central.js). Aqui:
     - abre no Patrimônio, com todos os setores juntos, um item por linha, busca e chave de setor (como no celular). Cada linha É o
       cartão do renderPatrimonio / renderInventario: a função de sempre roda uma vez por setor e as linhas são arrumadas por CSS;
     - quatro números no alto e o "+ Novo item" no cabeçalho (o mesmo onFabClick);
     - trocar de loja não tira a pessoa da tela em que está; voltar de um formulário devolve a lista onde estava;
     - à direita, "Precisa de você": o que falta confirmar, o que está na manutenção, abaixo do mínimo, zerado, e quando cada loja
       mexeu pela última vez (leitura só de loja e data).
   Desliga: abaixo de 1100 px, login, gn_iv_pc = 'antigo' (padrão em tests/_env.js). Teste: tests/e2e/e2e_inventario_central.js. */
(function () {
  'use strict';
  if (!window.gnCentral || window._ivCentral) return;
  var esc = gnCentral.esc, por = gnCentral.por;
  var TITULO = { patrimonio: 'Patrimônio', inventario: 'Inventário', marketing: 'Marketing', relatorio: 'Relatório', auditoria: 'Auditoria' };
  var filtro = 'Todos', texto = '', trocando = false, lista = true, rolagem = 0, mexida = null, mexidaEm = 0;
  function id(i) { return document.getElementById(i); }
  function n(q, um, varios) { return q.toLocaleString('pt-BR') + ' ' + (q === 1 ? um : varios); }
  function qtd(i) { return Number(i.quantidade) || 0; }
  function soma(l) { return l.reduce(function (t, i) { return t + qtd(i); }, 0); }
  function limpa(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function fora() { return !!(S.view !== 'list' || S.saidaCtx || S.histCtx || S.entradaCtx || S.patTransferCtx || S.patManutCtx); }
  function doTab(t) { return ((S.data || {})[t === 'patrimonio' ? 'patrimonio' : 'items']) || []; }
  function emLista() { return S.lido && !fora() && (S.tab === 'patrimonio' || S.tab === 'inventario'); }
  function baixos() { return doTab('inventario').filter(function (i) { return i.minimo > 0 && i.quantidade < i.minimo; }); }   // a mesma conta do selo da aba
  function outro(k) { return _lojaDisplay(k); }

  // ── A lista: os cartões de sempre, setor por setor ──
  function setores(l) {
    var s = SETORES.map(function (x) { return x.key; });
    l.forEach(function (i) { if (s.indexOf(i.setor) < 0) s.push(i.setor); });
    return s.filter(function (k) { return l.some(function (i) { return i.setor === k; }); });
  }
  function cartoes(orig, k) {
    var t = document.createElement('div'), s0 = S.setor, b0 = S.invBusca;
    try { S.setor = k; S.invBusca = ''; orig(t); } finally { S.setor = s0; S.invBusca = b0; }
    return [].slice.call(t.querySelectorAll('.icard')).sort(function (a, b) { return nome(a).localeCompare(nome(b), 'pt-BR'); });
  }
  function nome(c) { return c.querySelector('.icard-nome').textContent; }
  function desenhar(orig, c) {
    var l = doTab(S.tab), tem = setores(l);
    if (filtro !== 'Todos') { if (S.setor !== filtro) filtro = S.setor; if (tem.indexOf(filtro) < 0) filtro = 'Todos'; }   // item novo noutro setor: a chave acompanha
    c.innerHTML = '<div id="ivc-pend">' + (S.tab === 'patrimonio' ? _transferPendHtml('patrimonio') + _manutPendHtml() : '') + '</div>' +
      '<div class="ivc-fer"><input id="ivc-busca" type="search" placeholder="Buscar item" aria-label="Buscar item" autocomplete="off">' +
      '<div class="ivc-set" role="group" aria-label="Setor">' + (tem.length > 1 ? ['Todos'].concat(tem) : []).map(function (k) {
        return '<button type="button" data-ivc-setor="' + esc(k) + '" aria-pressed="' + (k === filtro) + '" class="' + (k === filtro ? 'on' : '') + '">' + (k === 'Todos' ? '' : setorIcon(k) + ' ') + esc(k) + ' <b></b></button>'; }).join('') + '</div></div>' +
      '<div id="ivc-lista"></div>';
    var alvo = c.querySelector('#ivc-lista');
    tem.filter(function (k) { return filtro === 'Todos' || k === filtro; }).forEach(function (k) {
      var s = document.createElement('section'); s.setAttribute('data-ivc-grupo', k);
      s.innerHTML = '<h2>' + setorIcon(k) + ' ' + esc(k) + ' <small></small></h2><div class="ivc-grupo"></div>';
      cartoes(orig, k).forEach(function (x) { s.lastChild.appendChild(x); });
      alvo.appendChild(s);
    });
    var p = document.createElement('p'); p.id = 'ivc-vazio'; alvo.appendChild(p);
    var b = c.querySelector('#ivc-busca'); b.value = texto;
    b.addEventListener('input', function () { texto = b.value; filtrar(); });
    c.querySelector('.ivc-set').addEventListener('click', function (e) {
      var x = e.target.closest('button'); if (!x) return;
      filtro = x.getAttribute('data-ivc-setor'); if (filtro !== 'Todos') S.setor = filtro; window.render();
    });
    filtrar(); contas();
  }
  // Todas as palavras, em qualquer ordem, sem acento: a mesma regra da busca do celular.
  function filtrar() {
    var ps = limpa(texto).split(/\s+/).filter(Boolean), v = 0;
    document.querySelectorAll('#ivc-lista section').forEach(function (s) {
      var a = 0;
      s.querySelectorAll('.icard').forEach(function (c) { var t = limpa(nome(c)), sim = ps.every(function (p) { return t.indexOf(p) >= 0; }); c.hidden = !sim; if (sim) a++; });
      s.hidden = !a; v += a;
    });
    var p = id('ivc-vazio'); if (!p) return;
    p.hidden = v > 0;
    p.textContent = doTab(S.tab).length ? 'Nenhum item com esse nome aqui.' : 'Nenhum item lançado nesta loja. Use “+ Novo item” para começar.';
  }
  // Números que mudam com o + e o −, sem redesenhar a lista.
  function contas() {
    if (!emLista()) return;
    var l = doTab(S.tab);
    document.querySelectorAll('#ivc-lista section').forEach(function (s) {
      var g = l.filter(function (i) { return i.setor === s.getAttribute('data-ivc-grupo'); });
      por(s.querySelector('h2 small'), n(g.length, 'tipo', 'tipos') + ', ' + n(soma(g), 'peça', 'peças'));
      s.querySelectorAll('.qty-input').forEach(function (q) { var i = g.filter(function (x) { return 'pat-q-' + x.id === q.id; })[0]; if (i) q.classList.toggle('ivc-zero', !qtd(i)); });
    });
    document.querySelectorAll('.ivc-set button').forEach(function (b) { var k = b.getAttribute('data-ivc-setor'); por(b.querySelector('b'), String(k === 'Todos' ? l.length : l.filter(function (i) { return i.setor === k; }).length)); });
  }

  // ── No alto ──
  function topo() {
    var el = id('ivc-topo'), h1 = id('ivc-tit'), nv = id('ivc-novo');
    if (!el) {
      el = document.createElement('div'); el.id = 'ivc-topo'; id('app-content').parentNode.insertBefore(el, id('app-content'));
      h1 = document.createElement('h1'); h1.id = 'ivc-tit'; var cab = document.querySelector('#app .hdr > div'); cab.insertBefore(h1, cab.firstChild);
      nv = document.createElement('button'); nv.id = 'ivc-novo'; nv.type = 'button'; nv.textContent = '+ Novo item'; nv.addEventListener('click', function () { onFabClick(); }); document.querySelector('#app .hdr-right').appendChild(nv);
    }
    if (h1.textContent !== TITULO[S.tab]) h1.textContent = TITULO[S.tab];
    nv.hidden = id('fab').classList.contains('hidden');
    if (!S.lido || fora() || !/patrimonio|inventario|marketing/.test(S.tab)) { por(el, ''); return; }
    function num(v, l, cor) { return '<div><b' + (cor && v ? ' style="color:var(' + cor + ')"' : '') + '>' + v.toLocaleString('pt-BR') + '</b><span>' + l + '</span></div>'; }
    function sai(x) { x = (x || []).length; return num(x, x === 1 ? 'saída registrada' : 'saídas registradas'); }
    var h, l = doTab(S.tab);
    if (S.tab === 'patrimonio') h = num(l.length, l.length === 1 ? 'tipo de item' : 'tipos de item') + num(soma(l), 'peças') + num(_patPendentesDestino('patrimonio').length, 'para receber', '--erro') + num(_manutPendentes().length, 'na manutenção', '--warn');
    else if (S.tab === 'inventario') h = num(l.length, l.length === 1 ? 'tipo de item' : 'tipos de item') + num(soma(l), 'peças') + num(baixos().length, 'abaixo do mínimo', '--erro') + sai(S.data.saidas);
    else { var m = allMktList(), t = m.map(function (x) { return S.data.mkt[x.id] || 0; }); h = num(m.length, 'tipos de material') + num(t.reduce(function (a, b) { return a + b; }, 0), 'peças') + num(_patPendentesDestino('mkt').length, 'para receber', '--erro') + sai(S.data.mktSaidas); }
    por(el, '<div class="ivc-nums">' + h + '</div>');
    contas();
  }

  // ── À direita ──
  function linha(cor, tit, sub, dado, num, on) { return '<button type="button" ' + dado + ' class="' + (sub ? '' : 'uma') + (on ? ' on' : '') + '"><i class="' + cor + '"></i><b>' + esc(tit) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '<span>' + (num == null ? '›' : num) + '</span></button>'; }
  function peca(t) { return t.item_nome + ', ' + t.quantidade; }
  function lado() {
    var h = '<h2>Precisa de você</h2>';
    if (!S.lido) h += '<p class="al">' + (S.fonte === 'carregando' ? 'Carregando a loja…' : 'Sem a lista desta loja, nada pode ser lançado.') + '</p>';
    else {
      var a = '';
      ['patrimonio', 'mkt'].forEach(function (t) {
        a += _patPendentesDestino(t).map(function (x) { return linha('r', 'Confirmar que chegou: ' + peca(x), 'de ' + outro(x.origem), 'data-ivc-pend="' + esc(x.id) + '" data-ivc-aba="' + t + '"'); }).join('');
      });
      ['patrimonio', 'mkt'].forEach(function (t) {
        a += _patPendentesOrigem(t).map(function (x) { return linha('a', peca(x), 'esperando ' + outro(x.destino) + ' confirmar', 'data-ivc-pend="' + esc(x.id) + '" data-ivc-aba="' + t + '"'); }).join('');
      });
      a += _manutPendentes().map(function (x) { return linha('z', peca(x), 'na manutenção, ' + x.local, 'data-ivc-pend="' + esc(x.id) + '" data-ivc-aba="patrimonio"'); }).join('');
      a += baixos().slice(0, 6).map(function (x) { return linha('a', x.nome, 'tem ' + qtd(x) + ', o mínimo é ' + x.minimo, 'data-ivc-item="' + esc(x.id) + '" data-ivc-aba="inventario"'); }).join('');
      h += a || '<p class="al v">Nada esperando confirmação nesta loja.</p>';
      var z = doTab('patrimonio').filter(function (i) { return !qtd(i); });
      if (z.length) h += '<h3>Com zero peças (' + z.length + ')</h3>' + z.slice(0, 5).map(function (x) { return linha('', x.nome, x.setor, 'data-ivc-item="' + esc(x.id) + '" data-ivc-aba="patrimonio"'); }).join('') + (z.length > 5 ? '<p>E mais ' + (z.length - 5) + ' na lista.</p>' : '');
    }
    var m = mexida || {};
    function quando(k) { return !mexida ? '' : m[k] ? 'mexido em ' + new Date(m[k]).toLocaleDateString('pt-BR') : 'nada lançado ainda'; }
    if (S.lojaForcada) { if (mexida) h += '<h3>Esta loja</h3><p>' + (m[S.lojaAtiva] ? 'Última mudança: ' + new Date(m[S.lojaAtiva]).toLocaleDateString('pt-BR') : 'Nada lançado ainda') + '.</p>'; }
    else h += '<h3>Lojas</h3>' + (window.GN_LOJAS || []).filter(function (l) { return !l.inativa || l.userKey === S.lojaAtiva; }).map(function (l) { return linha(!mexida ? '' : m[l.userKey] ? 'v' : 'a', l.display, quando(l.userKey), 'data-ivc-loja="' + esc(l.userKey) + '"', null, l.userKey === S.lojaAtiva); }).join('');
    return h;
  }
  // Só loja e data de cada uma: a tela não baixa o inventário das outras.
  async function lerMexida() {
    if (!S.usuario || Date.now() - mexidaEm < 60000) return;
    mexidaEm = Date.now();
    try {
      var r = await sb('gn_inventario_cloud?select=loja,atualizado_em' + (S.lojaForcada ? '&loja=eq.' + encodeURIComponent(S.lojaForcada) : ''));
      var m = {}; r.forEach(function (x) { m[x.loja] = x.atualizado_em; }); mexida = m; C.atualizar();
    } catch (e) { mexidaEm = 0; }
  }

  // Leva até o item ou o aviso: abre a aba, rola e destaca.
  function destacar(el) { if (!el) return; el.scrollIntoView({ block: 'center' }); el.classList.add('ivc-aqui'); setTimeout(function () { el.classList.remove('ivc-aqui'); }, 2200); }
  function abrirAba(t) { t = t === 'mkt' ? 'marketing' : t; if (S.tab !== t || fora() || filtro !== 'Todos' || texto) setTab(t); }
  function doItem(k) { return [].filter.call(document.querySelectorAll('#ivc-lista .icard'), function (c) { return c.innerHTML.indexOf("'" + esc(k).replace(/"/g, '&quot;') + "'") >= 0; })[0]; }
  function clique(b) {
    var a = function (k) { return b.getAttribute('data-ivc-' + k); };
    if (a('loja')) return changeLojaAtiva(a('loja'));
    abrirAba(a('aba'));
    if (a('item')) destacar(doItem(a('item')));
    else destacar([].filter.call(document.querySelectorAll('#app-content .form-card'), function (c) { return c.innerHTML.indexOf("'" + a('pend') + "'") >= 0; })[0]);
  }

  var css = `
  #ivc-topo,#ivc-tit,#ivc-novo{display:none}
  @media @PC{
    :root[data-acabamento="metal"]:not([data-tema="escuro"]) body.cen-on #app{--ok:#0A5226;--warn:#713600;--erro:#8C1212}
    body.cen-on #app{min-height:100vh;padding-bottom:40px}
    body.cen-on .hdr{background:var(--bg);border-bottom:1px solid var(--lin);padding:10px var(--lat);min-height:66px}
    body.cen-on .hdr :is(.hdr-title,.hdr-user,.btn-logout:not([onclick*="Sync"])){display:none!important}
    body.cen-on #ivc-tit{display:block;font-size:23px;font-weight:850;letter-spacing:-.5px;line-height:1.2;margin:0}
    body.cen-on .hdr-sub{font-size:13.5px;margin:0}
    body.cen-on .hdr-right{gap:10px}
    body.cen-on #selLoja{font-size:14.5px;min-height:42px;max-width:220px;border-radius:21px;padding:0 14px;background:var(--card)!important;color:var(--txt)!important;box-shadow:var(--sobe)}
    body.cen-on #selLoja option{color:var(--txt)!important;background:var(--card)}
    body.cen-on #cloud-badge{font-size:13px!important;padding:5px 11px!important}
    body.cen-on #cloud-badge:empty{display:none}
    body.cen-on .hdr .btn-logout{opacity:1;min-height:42px;border-radius:21px!important;padding:0 15px!important;font-size:14px!important;font-weight:700;background:var(--card)!important;color:var(--txt)!important;border:1px solid var(--lin)!important;box-shadow:var(--sobe)}
    body.cen-on #ivc-novo:not([hidden]){display:block;min-height:42px;border:0;border-radius:21px;padding:0 18px;background:var(--forte);color:#fff;font-family:inherit;font-size:14.5px;font-weight:800;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.28)}
    body.cen-on #ivc-novo:active{transform:translateY(2px);box-shadow:none}
    :root[data-acabamento="metal"] body.cen-on #ivc-novo{background:var(--laranja);color:var(--dq-sobre,#fff)}
    body.cen-on #fab{display:none!important}
    body.cen-on #app :is(.content,.chips-wrap){padding:16px var(--lat) 0}

    /* números */
    body.cen-on #ivc-topo:not(:empty){display:block;padding:16px var(--lat) 0}
    .ivc-nums{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
    .ivc-nums > div{background:var(--card);border:1px solid var(--lin);border-radius:18px;box-shadow:var(--sobe);padding:12px 16px}
    .ivc-nums b{display:block;font-size:31px;font-weight:850;line-height:1.1;letter-spacing:-.6px;font-variant-numeric:tabular-nums}
    .ivc-nums span{font-size:14px;color:var(--mut)}

    /* busca e setores */
    .ivc-fer{display:grid;gap:10px;padding:14px var(--lat) 0}
    body.cen-on #ivc-busca{width:100%;min-height:46px;border-radius:23px;border:1px solid var(--lin);background:var(--card);color:var(--txt);font-family:inherit;font-size:15.5px;padding:0 19px;box-shadow:var(--sobe)}
    .ivc-set{display:flex;flex-wrap:wrap;gap:7px}
    .ivc-set:empty{display:none}
    .ivc-set button{min-height:38px;border:1px solid var(--lin);background:var(--card);color:var(--txt);border-radius:999px;padding:0 14px;font-family:inherit;font-weight:700;font-size:14px;box-shadow:var(--sobe);cursor:pointer}
    .ivc-set button:hover{border-color:var(--b3)}
    .ivc-set button:active{transform:translateY(2px)}
    .ivc-set button.on{background:var(--forte);border-color:var(--forte);color:#fff}
    :root[data-acabamento="metal"] .ivc-set button.on{background:var(--laranja);border-color:var(--laranja);color:var(--dq-sobre,#fff)}

    /* um item por linha */
    #ivc-lista{padding:0 var(--lat)}
    #ivc-lista h2{font-size:16px;font-weight:800;margin:18px 2px 8px}
    #ivc-lista h2 small{font-size:13.5px;font-weight:600;color:var(--mut);margin-left:6px}
    .ivc-grupo{background:var(--card);border:1px solid var(--lin);border-radius:18px;box-shadow:var(--sobe);overflow:hidden}
    #ivc-vazio{background:var(--card);border:1px solid var(--lin);border-radius:18px;padding:30px;text-align:center;font-size:15.5px;color:var(--mut);margin:18px 0 0}
    #ivc-lista [hidden],#ivc-vazio[hidden]{display:none!important}
    body.cen-on #ivc-lista .icard{display:flex;align-items:center;gap:14px;margin:0;border:0;border-top:1px solid var(--lin);border-radius:0;box-shadow:none;padding:9px 14px 9px 16px;background:none}
    body.cen-on #ivc-lista .icard:hover{background:color-mix(in srgb,var(--laranja) 6%,var(--card))}
    #ivc-lista .ivc-grupo{border-top-width:0}
    #ivc-lista .icard-head{flex:1;min-width:0;padding:0}
    #ivc-lista .icard-icon{display:none}
    #ivc-lista .icard-nome{white-space:normal;overflow:visible;font-size:15px;line-height:1.3;overflow-wrap:anywhere}
    #ivc-lista .icard-meta{font-size:13px}
    body.cen-on[data-cen=patrimonio] #ivc-lista .icard-meta{display:none}   /* o setor já é o título do grupo */
    #ivc-lista .icard-qty{font-size:22px;color:var(--txt);min-width:44px;text-align:right}
    #ivc-lista .icard-actions{padding:0;flex-wrap:nowrap}
    #ivc-lista .mkt-controls{padding:0!important;flex-wrap:nowrap;gap:8px}
    #ivc-lista .qty-wrap{flex:none;width:156px}
    body.cen-on .qty-btn{width:38px;height:38px;border-radius:50%;border-color:var(--lin);flex:none}
    body.cen-on .qty-input{min-height:38px;border-radius:12px;border-color:var(--lin);font-size:16.5px;padding:0 4px;color-scheme:var(--esq);-moz-appearance:textfield}
    body.cen-on .qty-input::-webkit-inner-spin-button{appearance:none}
    body.cen-on .qty-input.ivc-zero{color:var(--erro)}
    body.cen-on .btn-sm{min-height:38px;border-radius:19px;padding:0 14px;font-size:13.5px;white-space:nowrap;border:1px solid var(--lin);background:var(--card2);color:var(--txt)}
    body.cen-on .btn-sm:hover{border-color:var(--b3)}
    body.cen-on .btn-sm.dan{background:none;border-color:transparent;padding:0 9px;color:var(--erro)}
    body.cen-on :is(#ivc-pend,.content) .btn-sm.pri{background:var(--forte);border-color:var(--forte);color:#fff}
    :root[data-acabamento="metal"] body.cen-on :is(#ivc-pend,.content) .btn-sm.pri{background:var(--laranja);border-color:var(--laranja);color:var(--dq-sobre,#fff)}
    body.cen-on .ivc-aqui{outline:3px solid var(--laranja);outline-offset:-3px}

    /* o que falta confirmar: cartões lado a lado */
    body.cen-on #ivc-pend:not(:empty),body.cen-on[data-cen=marketing] #app-content > .content:nth-last-child(2){display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;padding:16px var(--lat) 0!important}
    body.cen-on #ivc-pend > .content{display:contents}
    body.cen-on #app .content > .form-card{margin:0;border-radius:18px;border:1px solid var(--lin);box-shadow:var(--sobe);padding:16px}
    body.cen-on #app .content > .form-card > [style*="font-size:13px"]{font-size:16px!important}
    body.cen-on #app .form-card .btn-sm.dan{border-color:color-mix(in srgb,var(--erro) 45%,transparent);padding:0 14px}

    /* marketing */
    body.cen-on[data-cen=marketing] #app-content > .content:last-child{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    body.cen-on .mkt-card{margin:0;border-radius:18px;border-color:var(--lin);box-shadow:var(--sobe)}
    body.cen-on .mkt-card .mkt-head{padding:14px 16px 10px!important}
    body.cen-on .mkt-nome{font-size:16px}body.cen-on .mkt-sub{font-size:13.5px}
    body.cen-on .mkt-qty{font-size:30px;color:var(--txt)}
    body.cen-on .mkt-card .mkt-controls{padding:0 16px 14px}
    body.cen-on .mkt-card .qty-wrap{flex:1 1 100%;max-width:220px}
    body.cen-on .mkt-card .mkt-controls{gap:10px 8px}

    /* relatório */
    body.cen-on[data-cen=relatorio] #app-content > .content{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;align-items:start}
    body.cen-on[data-cen=relatorio] .content > *{grid-column:1/-1;margin:0!important}
    body.cen-on[data-cen=relatorio] .content > :first-child{text-align:left!important;padding:0!important;color:var(--txt)!important}
    body.cen-on[data-cen=relatorio] .content > .wpp-btn{grid-column:span 2;order:-1;min-height:48px;font-size:14.5px;border-radius:24px;background:#15803D!important;box-shadow:0 3px 0 rgba(0,0,0,.25);padding:0 12px}
    body.cen-on[data-cen=relatorio] .content > .wpp-btn[style*="--zap2"]{background:#17683F!important}
    body.cen-on[data-cen=relatorio] .content > .wpp-btn[style*="--pdf"]{background:#A32E23!important}
    body.cen-on[data-cen=relatorio] .content > .wpp-btn span{display:none}
    body.cen-on[data-cen=relatorio] .content > .relat-card{border-radius:18px;border-color:var(--lin);box-shadow:var(--sobe);padding:16px 18px}
    body.cen-on .relat-title{font-size:16.5px;color:var(--txt)}
    body.cen-on :is(.relat-name){font-size:14.5px;min-width:0;overflow-wrap:anywhere;padding-right:12px}
    body.cen-on :is(.relat-val,.relat-total){font-size:15.5px}
    body.cen-on :is(.relat-val,.relat-total span){color:var(--txt)!important}
    body.cen-on .relat-row{border-bottom:0;border-top:1px solid var(--lin);break-inside:avoid}
    body.cen-on .relat-total{border-color:var(--b3)}
    body.cen-on .relat-card:has(.relat-row){column-count:2;column-gap:34px}
    body.cen-on .relat-card:has(.relat-row) > :is(.relat-title,.relat-total){column-span:all}
    /* comparativo: o nome da loja quebra de linha; item e Total ficam à vista se a tabela rolar */
    body.cen-on .relat-card table{font-variant-numeric:tabular-nums;min-width:0!important}
    body.cen-on .relat-card td{font-size:14.5px!important;padding:8px 5px!important}
    body.cen-on .relat-card th{font-size:12.5px!important;line-height:1.2;white-space:normal!important;vertical-align:bottom;padding:6px 4px!important;letter-spacing:-.2px}
    body.cen-on .relat-card :is(td,th):is(:first-child,:last-child){position:sticky;background:var(--card);z-index:1}
    body.cen-on .relat-card :is(td,th):first-child{left:0;min-width:120px;overflow-wrap:anywhere}
    body.cen-on .relat-card :is(td,th):last-child{right:0;padding-left:10px!important}
    body.cen-on .relat-card td[style*="#1A1D23"]{color:var(--txt)!important}
    body.cen-on .relat-card td[style*="rgba(0,0,0"]{color:var(--mut)!important;font-weight:500!important}
    body.cen-on .relat-card td:last-child{color:var(--txt)!important}
    body.cen-on .relat-card tr{border-color:var(--lin)!important}
    body.cen-on[data-cen=relatorio] #app-content > div:first-child:not(.content){padding:16px var(--lat) 0!important}
    body.cen-on[data-cen=relatorio] #app-content > div:first-child:not(.content) [style*="font-size:11px"]{font-size:14.5px!important;color:var(--txt)!important}
    body.cen-on #app .chips-wrap{padding:0!important;flex-wrap:wrap;overflow:visible;position:static;border:0;gap:7px}
    body.cen-on #app .chip{font-size:13.5px;min-height:36px;padding:0 13px;border-color:var(--lin);background:var(--card);color:var(--txt)!important;box-shadow:var(--sobe)}
    body.cen-on #app .chip.sel{background:color-mix(in srgb,var(--lc,var(--laranja)) 22%,var(--card))!important;border-color:color-mix(in srgb,var(--lc,var(--laranja)) 60%,transparent)!important}

    /* formulários e histórico */
    body.cen-on .back-hdr{position:static;background:none;border:0;padding:16px var(--lat) 0;gap:14px}
    body.cen-on .back-btn{min-height:40px;border-radius:20px;padding:0 17px;font-size:14px;background:var(--card);border-color:var(--lin);color:var(--txt);box-shadow:var(--sobe)}
    body.cen-on .back-title{font-size:17px;color:var(--txt)}
    body.cen-on .back-hdr + .content{max-width:calc(700px + 2 * var(--lat))}
    body.cen-on .back-hdr + .content > .form-card{padding:20px}
    body.cen-on #app .back-hdr + .content > .form-card > [style*="font-size:12px"]{font-size:14.5px!important}
    body.cen-on .form-title{font-size:18px;color:var(--txt)!important}
    body.cen-on .form-field{margin-bottom:14px}
    body.cen-on .form-label{font-size:13.5px;text-transform:none;letter-spacing:0}
    body.cen-on :is(.form-input,.inv-busca){font-size:15.5px;min-height:46px;border-radius:12px;border-color:var(--lin);width:100%}
    body.cen-on .form-row{gap:12px}
    body.cen-on .form-btn{min-height:48px;font-size:15px;border-radius:24px}
    body.cen-on .form-btn.sec{color:var(--txt)}
    body.cen-on .form-btn.pri{background:var(--forte)!important}
    body.cen-on .form-btn.pri[style*="--ok"]{background:#15803D!important;color:#fff}
    :root[data-acabamento="metal"] body.cen-on .form-btn.pri:not([style*="--ok"]){background:var(--laranja)!important}
    body.cen-on .hist-item{padding:12px 16px;border-color:var(--lin)}
    body.cen-on :is(.hist-date,.hist-user){font-size:13px}body.cen-on .hist-date{min-width:80px}
    body.cen-on .hist-obs{font-size:14.5px}body.cen-on .hist-qty{font-size:16px}
    body.cen-on .hist-del{opacity:1;min-width:36px;min-height:36px;font-size:16px}

    /* auditoria: duas colunas; as cores fixas das ações clareiam no escuro */
    body.cen-on[data-cen=auditoria] .form-card{column-count:2;column-gap:0;padding:0 0 6px!important}
    body.cen-on[data-cen=auditoria] .form-card > :first-child{column-span:all;padding:14px 16px 8px!important}
    body.cen-on[data-cen=auditoria] .form-card > :first-child > div{text-transform:none!important;letter-spacing:0!important;font-size:15px!important;color:var(--txt)!important}
    body.cen-on[data-cen=auditoria] .hist-item{break-inside:avoid}
    body.cen-on[data-cen=auditoria] .hist-item > [style*="#16A34A"]{color:var(--ok)!important}
    body.cen-on[data-cen=auditoria] .hist-item > [style*="#DC2626"]{color:var(--erro)!important}
    body.cen-on[data-cen=auditoria] .hist-item > [style*="#D97706"]{color:var(--warn)!important}
    body.cen-on[data-cen=auditoria] .hist-item > [style*="#2563EB"]{color:var(--txt)!important}
    body.cen-on .empty-state{font-size:16px}body.cen-on .empty-hint{font-size:14px}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){
    body.cen-on #ivc-lista .btn-sm{padding:0 10px}
    body.cen-on #ivc-lista .icard{gap:10px}
    body.cen-on[data-cen=relatorio] .content > .wpp-btn{font-size:13.5px}
    body.cen-on #ivc-lista .qty-wrap{width:140px}
    body.cen-on[data-cen=inventario] #ivc-lista .icard{flex-wrap:wrap}
  }
  `;

  var C = window._ivCentral = gnCentral.ligar({
    nome: 'inventario', chave: 'gn_iv_pc', css: css, dica: 'Tela, loja ou item',
    aberto: function () { var a = id('app'); return !!a && !a.classList.contains('hidden') && !!S.usuario && !!S.data; },
    vez: function () { return S.tab; },
    partes: function () {
      return [['patrimonio', '🏛️', 'Patrimônio', S.lido ? _patPendentesDestino('patrimonio').length : 0], ['inventario', '📦', 'Inventário', S.lido ? baixos().length : 0],
        ['marketing', '📣', 'Marketing', S.lido ? _patPendentesDestino('mkt').length : 0], ['relatorio', '📊', 'Relatório']].filter(function (p) { return !_abaVazia(p[0]); });
    },
    minis: function () { return [['auditoria', '📜 Auditoria']]; },
    ir: function (k) { if (k === 'sair') doLogout(); else setTab(k); },
    lado: lado, clique: clique,
    desenho: function () { topo(); lerMexida(); },
    busca: function (q) {
      var l = [];
      if (!S.lojaForcada) l = (window.GN_LOJAS || []).map(function (x) { return { e: '🏪', n: x.display, t: 'loja', f: function () { changeLojaAtiva(x.userKey); } }; });
      if (q.length > 1) ['patrimonio', 'inventario'].forEach(function (t) { l = l.concat(doTab(t).map(function (i) { return { e: setorIcon(i.setor), n: i.nome, t: i.setor + ', ' + qtd(i), f: function () { abrirAba(t); destacar(doItem(i.id)); } }; })); });
      return l;
    },
    // Formulário aberto fica como está: o HTML é o mesmo nos dois layouts.
    aoMudar: function () { if (C.pronta && S.usuario && S.data && !fora()) window.render(); }
  });
  C.pronta = true;

  ['renderPatrimonio', 'renderInventario'].forEach(function (f) {
    var orig = window[f];
    window[f] = function (c) { return C.ligado() && c === id('app-content') ? desenhar(orig, c) : orig(c); };
  });
  var render0 = window.render;
  window.render = function () {
    var on = C.ligado(), agora = !fora(), y = window.scrollY;
    if (on && S.view !== 'list' && S.view !== 'edit') texto = '';        // item novo não nasce escondido pela busca
    if (on && lista && !agora) rolagem = y;
    var r = render0.apply(this, arguments);
    C.atualizar();                                                       // antes de rolar: os números do alto mudam a altura
    if (on && lista !== agora) window.scrollTo(0, agora ? rolagem : 0);
    lista = agora; return r;
  };
  var setTab0 = window.setTab;
  window.setTab = function (t) {
    if (trocando && C.ligado()) t = S.tab;                               // trocar de loja não muda de tela
    texto = ''; filtro = 'Todos'; rolagem = 0;
    return setTab0.call(this, t);
  };
  var loja0 = window.changeLojaAtiva;
  window.changeLojaAtiva = function (v) { trocando = true; try { return loja0.call(this, v); } finally { trocando = false; } };
  var save0 = window.saveData;
  window.saveData = function () { var r = save0.apply(this, arguments); C.atualizar(); return r; };
  var aplicar0 = window._invAplicar;
  window._invAplicar = function (l) { if (mexida) mexida[l] = nowISO(); var r = aplicar0.apply(this, arguments); C.atualizar(); return r; };   // acabou de gravar na nuvem

  if (C.quer()) S.tab = 'patrimonio';
  function iniciar() {
    new MutationObserver(C.atualizar).observe(id('app'), { attributes: true, attributeFilter: ['class'] });
    C.atualizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
