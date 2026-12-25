/* ── Lojas › Pedido: CONTAGEM EM LISTA (layout 2027, item 5 da varredura de 25/12/2026) ─────
   Prévia aprovada pelo dono: um produto por linha, campo grande, "Zero" separado de vazio,
   verde no que já foi contado, quantos faltam em cada categoria e "Só o que falta".

   É só outra tela para os MESMOS números. Cada campo grava pelo setPedidoVal() de sempre
   (mesmo pedidoAll, mesmo autoSave, mesma fila de envio); quem envia continua sendo a ⚡ Urgência
   e o ✅ Finalizar da aba Pedido, com os avisos e senhas deles. Fechar aqui volta pra lá.

   Quem vê o botão: todas as lojas a partir de REGRA.desde (decisão do dono, 25/12/2026), menos
   as de REGRA.fora; o mestre vê sempre. Deu problema numa loja: põe o nome dela em `fora` e o botão
   some; o que foi contado fica, porque é o mesmo dado.
   Teste: tests/e2e/e2e_contagem_lista.js. */
(function () {
  'use strict';
  if (window.gnContagemLista) return;

  var REGRA = { desde: '2027-01-04', fora: ['MAGLIA'] };   // nomes como em LOJAS do gn-lojas.html
  var E = null;      // { chave, grupo, falta, busca } enquanto a tela está aberta
  var _ultimo = null;

  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); }

  // ── Regras puras ──────────────────────────────────────────────────────────────────
  // Texto digitado → número. '' = vazio (ninguém contou). null = não dá pra entender: não grava
  // nada, em vez de gravar errado ("1.234,5" virando 1,2345). Um separador só é sempre decimal,
  // ponto ou vírgula, igual ao campo de hoje.
  function ler(t) {
    t = String(t == null ? '' : t).trim();
    if (t === '') return '';
    if (!/^\d*[.,]?\d*$/.test(t) || !/\d/.test(t)) return null;
    return Math.round(parseFloat(t.replace(',', '.').replace(/^\./, '0.')) * 1000) / 1000;
  }
  function mostra(v) { var n = parseFloat(v); return isFinite(n) ? String(n).replace('.', ',') : ''; }
  function temNumero(e) { e = e || {}; return ['cx', 'und', 'atual'].some(function (f) { return parseFloat(e[f]) > 0; }); }
  // "Zero" dito aqui. Só vale sem número: se depois alguém digitar 5, o 5 manda.
  function zerado(e) { return !!(e && e._zero && !temNumero(e)); }
  function contado(e) { return temNumero(e) || zerado(e); }
  function duasMedidas(p) { return p.und === 'CX' || p.und === 'BB'; }
  function liberado(l, cargo, dia) { return cargo === 'mestre' || !!(l && REGRA.fora.indexOf(String(l).toUpperCase()) < 0 && dia >= REGRA.desde); }

  // ── O que a tela lê do app ─────────────────────────────────────────────────────────
  function trava() { return !!(_urgPendente && _urgAplicavel()); }
  function itens() {
    var todos = getProdutosPedidoOrdenados();
    if (!trava()) return todos;
    var urg = new Set(_urgItensLoja().map(String));
    return todos.filter(function (p) { return _urgEhUrgente(p, urg); });
  }
  function podeAbrir() {
    try {
      if (!usuarioAtual || !loja || tab !== 'pedido') return false;
      if (_envioSemana && _envioSemana.final_em) return false;   // semana fechada: reabre primeiro
      return liberado(loja, usuarioAtual.cargo, wkKey(new Date()));
    } catch (e) { return false; }
  }
  function resumo() {
    var ped = getPedido(), g = {}, ordem = [], tot = 0, feitos = 0;
    itens().forEach(function (p) {
      var k = _urgGrupoDe(p);
      if (!g[k]) { g[k] = { grupo: k, total: 0, faltam: 0 }; ordem.push(k); }
      g[k].total++; tot++;
      if (contado(ped[p.item])) feitos++; else g[k].faltam++;
    });
    return { tot: tot, feitos: feitos, grupos: ordem.sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).map(function (k) { return g[k]; }) };
  }

  // ── Gravação: sempre pelo setPedidoVal do app ───────────────────────────────────────
  function marcarZero(item, sim) {
    var e = getPedido()[item];
    if (e) { if (sim) e._zero = true; else delete e._zero; }
  }
  function gravar(item, campo, v) {
    var e = getPedido()[item] || {}, outro = campo === 'cx' ? 'und' : 'cx';
    // `atual` é o campo antigo do cx: a tela de hoje mostra ele quando não há cx. Mexeu no cx, vale o cx.
    if (campo === 'cx' && e.atual != null) delete e.atual;
    // O app cria a linha com os dois campos em 0. Esse 0 ninguém contou: sai, senão apagar o único
    // número digitado deixaria o item como "contado: zero".
    marcarZero(item, false);
    if (!(parseFloat(e[outro]) > 0)) setPedidoVal(item, outro, '');
    if (v === 0 && !(parseFloat(e[outro]) > 0)) return zerar(item);
    setPedidoVal(item, campo, v);
  }
  function zerar(item) {
    var e = getPedido()[item]; if (e && e.atual != null) delete e.atual;
    setPedidoVal(item, 'cx', 0); setPedidoVal(item, 'und', 0);
    marcarZero(item, true); autoSave();
  }
  function desfazerZero(item) {
    marcarZero(item, false);
    setPedidoVal(item, 'cx', ''); setPedidoVal(item, 'und', '');
  }

  // ── Desenho ───────────────────────────────────────────────────────────────────────
  var CSS = '#gnl{position:fixed;inset:0;z-index:55;display:flex;flex-direction:column;background:var(--s1,#F1F2F5);color:var(--t1);font-size:16px}' +
    '#gnl *{box-sizing:border-box;min-width:0}' +
    '#gnl .top{background:#C2470A;color:#fff;padding:calc(8px + env(safe-area-inset-top,0px)) 10px 10px}' +
    '#gnl .top>div:first-child{display:flex;align-items:center;gap:8px}' +
    '#gnl .top strong{font-size:18px;flex:1;line-height:1.15}#gnl .top small{display:block;font-size:13px;font-weight:600}' +
    '#gnl .top button{width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.5);background:rgba(0,0,0,.14);color:#fff;font-size:19px;flex:none}' +
    '#gnl .bar{height:7px;border-radius:9px;background:rgba(255,255,255,.32);margin-top:8px;overflow:hidden}#gnl .bar i{display:block;height:100%;background:#fff}' +
    '#gnl .bus{padding:8px 10px 0}#gnl .bus input{width:100%;height:44px;border-radius:12px;border:1.5px solid var(--t4);background:var(--s2);color:var(--t1);font-family:inherit;font-weight:600;font-size:16px;line-height:1.2;padding:0 12px}' +
    '#gnl .cats{display:flex;gap:8px;overflow-x:auto;padding:9px 10px;flex:none;scrollbar-width:none}' +
    '#gnl .cats button,#gnl .pe button{font-family:inherit;font-weight:700;font-size:14px;line-height:1.1;min-height:44px;border-radius:22px;border:1px solid var(--t4);background:var(--s2);color:var(--t1);padding:0 14px;white-space:nowrap;flex:none}' +
    '#gnl .cats button[aria-pressed=true],#gnl .pe button[aria-pressed=true],#gnl .pe .vai{background:#C2470A;border-color:#C2470A;color:#fff}' +
    '#gnl .list{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;background:var(--s2)}' +
    '#gnl .it{display:grid;grid-template-columns:minmax(0,1fr) 64px 64px 46px;gap:6px;align-items:end;padding:7px 10px;border-bottom:1px solid var(--linha,rgba(128,128,128,.25));border-left:5px solid transparent}' +
    '#gnl .it.um{grid-template-columns:minmax(0,1fr) 72px 46px}' +
    '#gnl .it.ok{background:color-mix(in srgb,#16A34A 13%,transparent);border-left-color:#16A34A}#gnl .it.ruim{border-left-color:#DC2626}' +
    '#gnl .n{font-size:14px;font-weight:700;line-height:1.25;align-self:center;overflow-wrap:anywhere}#gnl .n em{display:none;font-style:normal;color:var(--txt-red,#B91C1C);font-size:13px}#gnl .it.ruim .n em{display:block}' +
    '#gnl .it label{display:block;text-align:center;font-size:13px;font-weight:600;color:var(--t2);line-height:1.15}' +
    '#gnl .it input{width:100%;height:44px;text-align:center;font-family:inherit;font-weight:800;font-size:18px;line-height:1.2;border:1.5px solid var(--t4);border-radius:10px;background:var(--s1);color:var(--t1);padding:0 2px}' +
    '#gnl .z{height:44px;padding:0;border-radius:10px;border:1.5px solid var(--t4);background:var(--s1);color:var(--t1);font-family:inherit;font-weight:700;font-size:13px;line-height:1.2}' +
    '#gnl .z[aria-pressed=true]{background:#15803D;border-color:#15803D;color:#fff}#gnl .z:disabled{border-color:transparent;background:none;color:#16A34A;font-size:18px}' +
    '#gnl .vz{padding:44px 20px;text-align:center;color:var(--t2)}' +
    '#gnl .pe{display:flex;gap:8px;padding:9px 10px calc(9px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--linha,rgba(128,128,128,.25))}' +
    '#gnl .pe button{flex:1 1 0;padding:0 6px;white-space:normal}#gnl .pe .som{flex:0 0 52px;font-size:19px}' +
    '#gnl :focus-visible{outline:3px solid #2563EB;outline-offset:1px}' +
    'body.gnl-on{overflow:hidden}';

  function $(s) { var r = document.getElementById('gnl'); return r && r.querySelector(s); }
  function visiveis() {
    var ped = getPedido(), b = semAcento(E.busca).trim();
    return itens().filter(function (p) {
      if (b) { if (semAcento(p.produto).indexOf(b) < 0) return false; }
      else if (_urgGrupoDe(p) !== E.grupo) return false;
      return !E.falta || !contado(ped[p.item]);
    });
  }
  function linha(p) {
    var e = getPedido()[p.item] || {}, dois = duasMedidas(p), z = zerado(e), n = temNumero(e), id = 'gnl-' + p.item;
    var cx = parseFloat(e.cx != null ? e.cx : e.atual), un = parseFloat(e.und);
    var campo = function (c, rot, v) {
      return '<div><label for="' + h(id + c) + '">' + h(rot) + '</label><input id="' + h(id + c) + '" data-c="' + c + '" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="' +
        (z ? (c === 'cx' ? '0' : '') : v > 0 ? mostra(v) : '') + '"></div>';
    };
    return '<div class="it' + (dois ? '' : ' um') + (n || z ? ' ok' : '') + '" data-i="' + h(p.item) + '"><span class="n">' + h(p.produto) + '<em>Confira o número</em></span>' +
      (dois ? campo('cx', p.und.toLowerCase(), cx) + campo('und', 'un', un) : campo('cx', (p.und || 'UN').toLowerCase(), cx)) +
      '<button type="button" class="z" aria-pressed="' + z + '"' + (n ? ' disabled' : '') + ' aria-label="' + h((n ? 'Contado: ' : 'Zero, acabou: ') + p.produto) + '">' + (n ? '✓' : 'Zero') + '</button></div>';
  }
  function proxima(r) {
    var i = r.grupos.findIndex(function (g) { return g.grupo === E.grupo; });
    for (var k = 1; k < r.grupos.length; k++) { var g = r.grupos[(i + k) % r.grupos.length]; if (g.faltam) return g.grupo; }
    return null;
  }
  function numeros() {
    var r = resumo(), cats = $('.cats'), rol = cats.scrollLeft, prox = proxima(r);
    $('.top small').textContent = lojaDisp(loja) + ' · ' + r.feitos + ' de ' + r.tot + (trava() ? ' da urgência' : ' itens');
    $('.bar i').style.width = (r.tot ? 100 * r.feitos / r.tot : 0) + '%';
    cats.innerHTML = r.grupos.map(function (g) {
      return '<button type="button" data-g="' + h(g.grupo) + '" aria-pressed="' + (!E.busca && g.grupo === E.grupo) + '">' + h(g.grupo) + ' ' + (g.faltam || '✓') + '</button>';
    }).join('');
    cats.scrollLeft = rol;
    var b = $('.vai'); b.textContent = prox ? 'Próxima categoria' : 'Voltar ao Pedido'; b.dataset.p = prox || '';
  }
  function lista(topo) {
    var v = visiveis(), l = $('.list');
    l.innerHTML = v.map(linha).join('') || '<div class="vz">' + (E.busca ? 'Nenhum produto com esse nome' + (E.falta ? ' sem contagem.' : '.') : E.falta ? 'Tudo contado nesta categoria.' : 'Nenhum item aqui.') + '</div>';
    $('.fal').setAttribute('aria-pressed', !!E.falta);
    if (topo) l.scrollTop = 0;
  }
  function linhaRefeita(row) {
    var p = itens().find(function (x) { return String(x.item) === row.dataset.i; }); if (!p) return;
    var t = document.createElement('div'); t.innerHTML = linha(p); row.replaceWith(t.firstChild);
  }
  function trocar(g) {
    E.grupo = g; E.busca = ''; $('.bus').hidden = true; $('.bus input').value = '';
    numeros(); lista(true);
    centrar();
  }

  function centrar() { var b = $('.cats [aria-pressed=true]'); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }

  function digitou(inp) {
    var row = inp.closest('.it'), item = row.dataset.i, v = ler(inp.value);
    row.classList.toggle('ruim', v === null);
    gravar(item, inp.dataset.c, v === null ? '' : v);
    var e = getPedido()[item], n = temNumero(e), z = row.querySelector('.z');
    row.classList.toggle('ok', v !== null && contado(e));
    z.disabled = n; z.textContent = n ? '✓' : 'Zero'; z.setAttribute('aria-pressed', zerado(e));
    numeros();
  }

  function abrir() {
    if (!podeAbrir()) return;
    fechar(true);
    if (!document.getElementById('gnl-css')) { var s = document.createElement('style'); s.id = 'gnl-css'; s.textContent = CSS; document.head.appendChild(s); }
    var r = resumo(), g = (trava() ? window._urgGrupo : window._pedidoGrupo);
    var alvo = r.grupos.find(function (x) { return x.grupo === g; }) || r.grupos.find(function (x) { return x.faltam; }) || r.grupos[0];
    if (!alvo) { showToast('A lista de itens ainda está carregando. Tente de novo.', 'warn', 3000); return; }
    E = { chave: lojaKey(), trava: trava(), grupo: alvo.grupo, falta: false, busca: '' }; _ultimo = null;
    var d = document.createElement('div'); d.id = 'gnl'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Contagem em lista');
    d.innerHTML = '<div class="top"><div><button type="button" class="x" aria-label="Voltar ao Pedido">←</button><strong>Contagem<small></small></strong><button type="button" class="lupa" aria-label="Buscar produto">🔍</button></div><div class="bar"><i></i></div></div>' +
      '<div class="bus" hidden><input type="text" placeholder="Buscar em todas as categorias" aria-label="Buscar produto" autocomplete="off"></div><div class="cats"></div><div class="list"></div>' +
      '<div class="pe"><button type="button" class="fal" aria-pressed="false">Só o que falta</button><button type="button" class="som" aria-label="Somar parcelas no campo escolhido">🧮</button><button type="button" class="vai"></button></div>';
    document.body.appendChild(d); document.body.classList.add('gnl-on');
    d.addEventListener('input', function (ev) {
      if (ev.target.closest('.bus')) { E.busca = ev.target.value; numeros(); lista(true); return; }
      if (ev.target.dataset.c) digitou(ev.target);
    });
    d.addEventListener('focusin', function (ev) { if (ev.target.dataset.c) { _ultimo = ev.target.id; if (ev.target.value) ev.target.select(); } });
    d.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || !ev.target.dataset.c) return;
      ev.preventDefault();
      var a = Array.prototype.slice.call(d.querySelectorAll('.list input')), n = a[a.indexOf(ev.target) + 1];
      if (n) n.focus(); else ev.target.blur();
    });
    d.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (b.classList.contains('x')) return fechar();
      if (b.classList.contains('lupa')) {
        var c = $('.bus'); c.hidden = !c.hidden; E.busca = ''; c.firstChild.value = '';
        numeros(); lista(true); if (!c.hidden) c.firstChild.focus(); return;
      }
      if (b.dataset.g) return trocar(b.dataset.g);
      if (b.classList.contains('fal')) { E.falta = !E.falta; return lista(true); }
      if (b.classList.contains('vai')) return b.dataset.p ? trocar(b.dataset.p) : fechar();
      if (b.classList.contains('som')) {
        var alvo = _ultimo && document.getElementById(_ultimo);
        if (!alvo) { showToast('Toque primeiro no campo do produto e depois em 🧮.', 'warn', 3000); return; }
        return calcOpen(alvo);
      }
      if (b.classList.contains('z')) {
        var row = b.closest('.it'), it = row.dataset.i;
        if (temNumero(getPedido()[it])) return;
        if (zerado(getPedido()[it])) desfazerZero(it); else zerar(it);
        linhaRefeita(row); numeros();
      }
    });
    numeros(); lista(true); centrar();
  }
  function fechar(quieto) {
    var d = document.getElementById('gnl'); if (d) d.remove();
    document.body.classList.remove('gnl-on'); E = null;
    if (!quieto && d) render();   // a aba Pedido mostra o que acabou de ser contado
  }

  // Chegou coisa de outro aparelho, trocou a loja ou a semana, a urgência saiu, a sessão acabou.
  function acompanhar() {
    if (!E) return;
    if (!podeAbrir() || lojaKey() !== E.chave || trava() !== E.trava) return fechar(true);
    // Só refaz as linhas à vista cujo número mudou, e nunca a que está sendo digitada.
    var foco = document.activeElement, ped = getPedido();
    Array.prototype.forEach.call(document.querySelectorAll('#gnl .it'), function (row) {
      if (row.contains(foco) || row.classList.contains('ruim')) return;
      var e = ped[row.dataset.i] || {}, cx = row.querySelector('[data-c=cx]'), un = row.querySelector('[data-c=und]');
      var vcx = parseFloat(e.cx != null ? e.cx : e.atual) || 0, vun = parseFloat(e.und) || 0;
      if ((ler(cx.value) || 0) !== vcx || (un && (ler(un.value) || 0) !== vun) || row.classList.contains('ok') !== contado(e)) linhaRefeita(row);
    });
    numeros();
  }

  // Botão na aba Pedido (chamado de dentro do render).
  function botao() {
    if (!podeAbrir()) return '';
    var r = resumo(); if (!r.tot) return '';
    return '<button type="button" onclick="gnContagemLista.abrir()" style="width:100%;margin-top:10px;min-height:56px;background:#C2470A;border:none;border-radius:14px;padding:10px 14px;color:#fff;font-family:inherit;text-align:left;display:flex;align-items:center;gap:12px;box-shadow:0 3px 10px rgba(194,71,10,.35);cursor:pointer">' +
      '<span style="font-size:24px">📋</span><span style="flex:1;min-width:0"><b style="display:block;font-size:16px">Contar em lista</b><span style="font-size:13px">' +
      (r.feitos === r.tot ? 'tudo contado' : 'faltam ' + (r.tot - r.feitos) + ' de ' + r.tot) + (trava() ? ' da urgência' : '') + '</span></span><span style="font-size:22px">›</span></button>';
  }

  function ligar() {
    if (typeof window.render !== 'function') return setTimeout(ligar, 150);
    var antes = window.render;
    window.render = function () { var r = antes.apply(this, arguments); try { acompanhar(); } catch (e) { window.gnLogError && window.gnLogError('contagemLista', e); } return r; };
  }
  window.gnContagemLista = { abrir: abrir, fechar: fechar, botao: botao, ler: ler, contado: contado, zerado: zerado, liberado: liberado, REGRA: REGRA };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();
