/* ── Inventário no celular: PATRIMÔNIO EM LISTA COM BUSCA ─────────────────────────────────
   Pedido do Tiago (26/12/2026), opção A da prévia
   https://claude.ai/artifact/388VnyaRZMCgigE7erbR8o

   No celular (< 768 px) o app abre no Patrimônio, uma linha por item, todos os setores juntos,
   com busca e a chave de setor. Tocar no item abre por cima − número +, Transferir, Manutenção
   e Excluir: mudar a quantidade leva um toque a mais e evita erro de dedo na lista.

   Só desenha. Quantidade, transferência, manutenção, exclusão, novo item, fila e auditoria são
   as funções de sempre do gn-inventario.html (patAdj, patSetQty, openTransferPatrimonio…).
   Desliga: computador e gn_inv_lista = 'antigo' (padrão das suítes, tests/_env.js).
   Teste: tests/e2e/e2e_inventario_lista.js. */
(function () {
  'use strict';
  if (window.gnInvLista || typeof window.renderPatrimonio !== 'function') return;

  var filtro = 'Todos', busca = '', aberto = null, trocando = false, setorVisto = S.setor;
  function ligado() {
    try { if (localStorage.getItem('gn_inv_lista') === 'antigo') return false; } catch (e) {}
    return window.matchMedia('(max-width: 767px)').matches;
  }
  function limpa(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function qtd(i) { return Number(i.quantidade) || 0; }
  // Regra pura da lista: setor escolhido e todas as palavras da busca, em qualquer ordem.
  function filtrar(itens, setor, texto) {
    var ps = limpa(texto).split(' ').filter(Boolean);
    return (itens || []).filter(function (i) { var n = limpa(i.nome); return (setor === 'Todos' || i.setor === setor) && ps.every(function (p) { return n.indexOf(p) >= 0; }); })
      .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
  }

  var CSS = [
    'body.inl-on #fab{display:none!important}',
    'body.inl-cel .bot-nav #tab-pat{order:-1}',
    '.inl{padding:12px 14px 150px;font-size:14px;line-height:1.4}.inl button,.inl input,#inl-folha button,#inl-folha input{font-family:inherit;color:inherit}',
    '.inl-bus{width:100%;height:48px;border-radius:24px;border:1px solid var(--bd);background:var(--card);padding:0 18px;font-size:16px;margin-bottom:10px;outline-color:var(--laranja)}',
    '.inl-chips{display:flex;gap:7px;overflow-x:auto;margin:0 -14px 8px;padding:0 14px 4px;scrollbar-width:none}.inl-chips::-webkit-scrollbar{display:none}',
    '.inl-chips button{flex:none;min-height:44px;border-radius:22px;padding:0 15px;background:var(--card);border:1px solid var(--bd);font-weight:700;font-size:14px;cursor:pointer}.inl-chips .on{background:var(--laranja);border-color:var(--laranja);color:#fff}',
    '.inl-tot{color:var(--mut);font-size:13px;margin:2px 4px 8px}',
    '.inl-card{background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:2px 14px}',
    '.inl-lin{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--bd);padding:10px 0;min-height:56px;cursor:pointer}',
    '.inl-lin:last-child{border-bottom:0}.inl-lin span{flex:1;min-width:0}.inl-lin b{display:block;font-size:15px;overflow-wrap:anywhere}.inl-lin small{font-size:13px;color:var(--mut)}',
    '.inl-lin strong{font-size:21px;font-weight:900;font-variant-numeric:tabular-nums}.inl-lin.zero strong{color:var(--erro)}',
    '.inl-vazio{text-align:center;color:var(--mut);padding:26px 10px}',
    '.inl-pe{position:fixed;left:0;right:0;z-index:29;padding:10px 14px;background:linear-gradient(transparent,var(--bg) 30%)}',
    '.inl-bt{width:100%;min-height:50px;border-radius:25px;border:0;font-weight:800;font-size:15px;padding:0 12px;cursor:pointer;background:var(--laranja);color:#fff!important;box-shadow:0 3px 0 color-mix(in srgb,var(--laranja) 70%,#000)}',
    '.inl-bt:active{transform:translateY(3px);box-shadow:none}.inl-bt.cz{background:var(--card2);color:var(--txt)!important;box-shadow:0 3px 0 var(--bd)}',
    '#inl-folha{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.5);display:flex;align-items:flex-end}',
    '#inl-folha>div{width:100%;max-height:92%;overflow-y:auto;background:var(--card);color:var(--txt);border-radius:26px 26px 0 0;padding:18px 16px calc(20px + env(safe-area-inset-bottom,0px))}',
    '#inl-folha h2{font-size:19px;line-height:1.25;margin:0;overflow-wrap:anywhere}.inl-mu{color:var(--mut);font-size:14px}',
    '.inl-mm{display:flex;align-items:center;justify-content:center;gap:16px;margin:16px 0}.inl-mm button{width:58px;height:58px;flex:none;border-radius:50%;border:0;background:var(--card2);font-size:28px;font-weight:800;line-height:1;box-shadow:0 3px 0 var(--bd);cursor:pointer}',
    '.inl-mm input{width:130px;min-width:0;text-align:center;font-size:44px;font-weight:900;line-height:1.1;border:0;background:none;padding:0;-moz-appearance:textfield}.inl-mm input::-webkit-inner-spin-button{appearance:none}',
    '.inl-dois{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}',
    '.inl-exc{display:block;margin:12px auto 0;min-height:44px;padding:0 18px;border:0;background:none;color:var(--erro)!important;font-weight:700;font-size:14px;cursor:pointer}',
    'body:has(.inl-pe) #gn-vendahist-faixa,body:has(.inl-pe) #gn-deploy-update-banner{bottom:136px!important}',
    // …e a página ganha espaço no fim, para a faixa não tapar o último item.
    'body:has(#gn-vendahist-faixa) .inl,body:has(#gn-deploy-update-banner) .inl{padding-bottom:280px}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'inl-css'; st.textContent = CSS; document.head.appendChild(st);

  function listaHtml() {
    var todos = S.data.patrimonio || [], v = filtrar(todos, filtro, busca);
    var pecas = v.reduce(function (n, i) { return n + qtd(i); }, 0);
    return '<div class="inl-tot" id="inl-tot">' + v.length + (v.length === 1 ? ' tipo de item' : ' tipos de item') + ', ' + pecas + (pecas === 1 ? ' peça' : ' peças') + '</div>' +
      (v.length ? '<div class="inl-card">' + v.map(function (i) {
        return '<button class="inl-lin' + (qtd(i) ? '' : ' zero') + '" data-inl="' + esc(i.id) + '"><span><b>' + esc(i.nome) + '</b><small>' + esc(i.setor) + '</small></span><strong>' + qtd(i) + '</strong></button>'; }).join('') + '</div>'
        : '<div class="inl-card inl-vazio">' + (todos.length ? 'Nenhum item com esse nome aqui.' : 'Nenhum item lançado nesta loja. Toque em “Novo item” para começar.') + '</div>');
  }

  var original = window.renderPatrimonio;
  window.renderPatrimonio = function (c) {
    if (!ligado()) return original(c);
    var itens = S.data.patrimonio || [];
    // Item novo troca o setor do app: a chave acompanha, para ele aparecer na lista.
    if (S.setor !== setorVisto) { setorVisto = S.setor; if (filtro !== 'Todos') filtro = S.setor; }
    var tem = SETORES.filter(function (s) { return itens.some(function (i) { return i.setor === s.key; }); }).map(function (s) { return s.key; });
    if (filtro !== 'Todos' && tem.indexOf(filtro) < 0) filtro = 'Todos';
    c.innerHTML = _transferPendHtml('patrimonio') + _manutPendHtml() + '<div class="inl" id="inl">' +
      '<input class="inl-bus" id="inl-busca" type="search" placeholder="Buscar item" aria-label="Buscar item">' +
      (tem.length > 1 ? '<div class="inl-chips">' + ['Todos'].concat(tem).map(function (s) { return '<button data-inl-setor="' + esc(s) + '" class="' + (s === filtro ? 'on' : '') + '" aria-pressed="' + (s === filtro) + '">' + esc(s) + '</button>'; }).join('') + '</div>' : '') +
      '<div id="inl-lista">' + listaHtml() + '</div></div>' +
      '<div class="inl-pe" id="inl-pe"><button class="inl-bt" id="inl-novo">+ Novo item</button></div>';
    var b = document.getElementById('inl-busca'); b.value = busca;
    b.oninput = function () { busca = b.value; document.getElementById('inl-lista').innerHTML = listaHtml(); };
    document.getElementById('inl').onclick = function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.dataset.inlSetor) { filtro = t.dataset.inlSetor; if (filtro !== 'Todos') { S.setor = setorVisto = filtro; } window.render(); }
      else if (t.dataset.inl) { aberto = t.dataset.inl; folha(); }
    };
    document.getElementById('inl-novo').onclick = onFabClick;
  };

  // ── Item por cima ────────────────────────────────────────────────────────────────────────
  function fechar() {
    var a = document.activeElement; if (a && a.closest && a.closest('#inl-folha')) a.blur();   // número digitado grava antes
    aberto = null; folha();
    var l = document.getElementById('inl-lista'); if (l && S.data) l.innerHTML = listaHtml();
  }
  function folha() {
    var el = document.getElementById('inl-folha');
    var it = aberto && S.lido && ligado() && S.tab === 'patrimonio' && !fora() ? _itemPat(aberto) : null;
    if (!it) { if (!fora()) aberto = null; if (el) el.remove(); historico(); return; }
    if (el && el.dataset.id === String(it.id)) {      // chegou coisa da nuvem: só o número muda, a folha fica
      var q = document.getElementById('pat-q-' + it.id); if (q && q !== document.activeElement) q.value = qtd(it);
      historico(); return;
    }
    if (el) el.remove();
    el = document.createElement('div'); el.id = 'inl-folha'; el.dataset.id = it.id;
    el.innerHTML = '<div role="dialog" aria-modal="true" aria-labelledby="inl-tit"><h2 id="inl-tit">' + esc(it.nome) + '</h2><div class="inl-mu">' + esc(it.setor) + '</div>' +
      '<div class="inl-mm"><button data-f="menos" aria-label="Menos um">−</button><input type="number" inputmode="numeric" min="0" id="pat-q-' + esc(it.id) + '" value="' + qtd(it) + '" aria-label="Quantidade"><button data-f="mais" aria-label="Mais um">+</button></div>' +
      '<div class="inl-dois"><button class="inl-bt cz" data-f="transferir">Transferir</button><button class="inl-bt cz" data-f="manutencao">Manutenção</button></div>' +
      '<button class="inl-bt" data-f="pronto">Pronto</button><button class="inl-exc" data-f="excluir">Excluir este item</button></div>';
    var id = it.id;
    el.querySelector('input').onchange = function () { patSetQty(id, this.value); };
    var desde = performance.now();
    el.onclick = function (e) {
      if (performance.now() - desde < 350) return;    // toque duplo na linha não aperta um botão daqui
      if (e.target === el) return fechar();
      var b = e.target.closest('button'), f = b && b.dataset.f; if (!f) return;
      if (f === 'menos') patAdj(id, -1);
      else if (f === 'mais') patAdj(id, 1);
      else if (f === 'pronto') fechar();
      else if (f === 'excluir') delPatrimonioItem(id);
      else { fechar(); (f === 'transferir' ? openTransferPatrimonio : openManutencaoPatrimonio)(id); }
    };
    document.body.appendChild(el); historico();
  }

  // ── Voltar do celular: fecha a folha ou o formulário em vez de sair do app ────────────────
  var marca = false; try { marca = !!(history.state && history.state.gnInv); } catch (e) {}
  function fora() { return !!(S.view !== 'list' || S.saidaCtx || S.histCtx || S.entradaCtx || S.patTransferCtx || S.patManutCtx); }
  function historico() {
    if (!marca && S.usuario && ligado() && (aberto || fora())) { try { history.pushState({ gnInv: 1 }, ''); marca = true; } catch (e) {} }
  }
  window.addEventListener('popstate', function () {
    if (!marca) return;
    marca = false;
    if (ligado() && S.usuario && fora()) cancelView();
    else if (aberto) fechar();
    else history.back();                              // sobra de uma folha já fechada: segue para trás
  });

  // ── Encaixe no app ───────────────────────────────────────────────────────────────────────
  function pe() {
    var on = ligado(); document.body.classList.toggle('inl-cel', on);
    var p = document.getElementById('inl-pe'), nav = document.querySelector('.bot-nav');
    document.body.classList.toggle('inl-on', !!p);
    if (p && nav) p.style.bottom = nav.offsetHeight + 'px';
  }
  var renderAntes = window.render;
  window.render = function () { var r = renderAntes.apply(this, arguments); pe(); folha(); return r; };
  var setTabAntes = window.setTab;
  window.setTab = function (t) {
    if (trocando && ligado()) t = S.tab;                // trocar de loja não tira a pessoa do Patrimônio
    aberto = null; busca = ''; filtro = 'Todos';
    var r = setTabAntes.call(this, t); setorVisto = S.setor; return r;
  };
  var lojaAntes = window.changeLojaAtiva;
  window.changeLojaAtiva = function (v) { trocando = true; try { return lojaAntes.call(this, v); } finally { trocando = false; } };
  window.addEventListener('resize', function () { if (S.usuario && S.data && (ligado() !== document.body.classList.contains('inl-cel'))) window.render(); });
  if (ligado()) { S.tab = 'patrimonio'; pe(); }

  window.gnInvLista = { filtrar: filtrar, ligado: ligado };
})();
