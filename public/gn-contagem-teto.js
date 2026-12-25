/* ── Contagem: número que não tinha como ser (24/12/2026) ────────────────────────────────
   Pedido do dono: "Número, eles precisam ser cada vez mais precisos". Medido nas semanas de
   30/11 a 14/12: em dezenas de linhas a loja contou MAIS do que podia ter, somando a contagem
   anterior com tudo o que entrou depois dela. Causas: contado duas vezes, vírgula ou unidade
   trocada, contagem anterior a menos, entrega que chegou e ninguém confirmou.
   Repassado nas contagens reais de 07, 14 e 21/12 (8 lojas do Rio), com o que o app sabia na hora:
   de 3 a 5 avisos por contagem, de uns 230 itens contados.

   Teto do item (na unidade em que a loja conta):
     contagem anterior a esta semana + recebido pela Entrega desde o dia dela + o que ainda está
     esperando confirmação na Entrega
   Venda, avaria e devolução NÃO entram: só baixariam o teto. O aviso é só pro impossível, não
   pro improvável.

   SÓ AVISO, na prévia de Urgência/Finalizar do Lojas › Pedido. Nada trava, nada muda o que é
   enviado, e a prévia não espera por ele: se a internet falhar ou este arquivo não carregar, a
   loja envia como sempre.

   O aviso NÃO mostra o teto nem a contagem anterior, de propósito: com o número antigo na tela a
   loja "ajustaria" a contagem em vez de contar de novo (mesma razão do Est.ant oculto na grade).

   Não avisa quando não dá pra ter certeza:
     · São Paulo (a Entrega ainda não é confirmada no app) e Maglia;
     · item sem contagem anterior, ou com zero nela (o zero antigo pode ser "não contei");
     · item sem conversão conferida, de compra por fora, ou sem controle (gn_estoque_conversao);
     · item que a loja não recebeu pela Entrega nos últimos 45 dias (entra por outro caminho);
     · transferência recebida desde a contagem anterior com nome parecido;
     · passou por pouco: até 10% ou menos de R$ 50.

   ITENS CAROS SEM CONTAGEM (só no Finalizar, também só aviso): item que a loja recebe quase toda
   semana (2+ semanas nas últimas 4, R$ 150 ou mais por semana em média), que ela costuma contar
   (2+ contagens nos 21 dias antes) e que está sem número nesta. Sem a contagem dele, a semana do
   item não fecha. Repassado em 07, 14 e 21/12: cerca de 1 aviso por contagem, e pega o queijo coalho
   da Nova América e o barril de chopp de Caxias em 14/12. Hortifruti sai sozinho: ninguém conta. */
(function () {
  'use strict';
  var CARO_MIN = 150, CARO_DIAS = 28, CARO_SEMANAS = 2, CARO_CONTAGENS = 2;
  var TOL = 1.10, VALOR_MIN = 50, MAX_LINHAS = 8, DIAS_RECEB = 45, ESPERA_MS = 6000, LIMITE_MS = 20000;

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function chave(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function addDias(s, n) { var d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  // Dia no horário de Brasília. Data pura ('AAAA-MM-DD') já é o dia.
  function diaBR(ts) {
    if (!ts) return null; ts = String(ts);
    if (ts.length === 10) return ts;
    var t = new Date(ts); return isNaN(t) ? null : new Date(t.getTime() - 3 * 3600000).toISOString().slice(0, 10);
  }
  function valeNaLoja(userKey, regiao) { return !!userKey && regiao === 'RJ' && chave(userKey) !== 'MAGLIA'; }

  // Nome da transferência é digitado/escolhido por insumo, não por catálogo. Na dúvida, parecido:
  // basta a primeira palavra com 4+ letras ser a mesma.
  function primeira(s) { return (chave(s).split(/[^A-Z0-9]+/).filter(function (p) { return p.length >= 4; })[0]) || chave(s); }

  // itens: [{ item, catalogoId, produto, destino, und, cx, avulso, fator, custo }] — só os contados.
  // base:  { ant: {catalogoId: {atual, data}}, receb: [{catalogo_id, qtd, dia}], pend: [{catalogo_id, qtd}],
  //          conv: {item_id: linha de gn_estoque_conversao} }
  // transf: [{ insumo, data }] recebidas pela loja.
  // → [{ item, produto, qtd, teto, sobra, valor }] do maior valor pro menor.
  function avaliar(itens, base, transf) {
    if (!base || !base.ant || !base.conv) return [];
    var rec = {}, pen = {};
    (base.receb || []).forEach(function (r) { (rec[r.catalogo_id] = rec[r.catalogo_id] || []).push(r); });
    (base.pend || []).forEach(function (r) { pen[r.catalogo_id] = (pen[r.catalogo_id] || 0) + num(r.qtd); });
    var out = [];
    (itens || []).forEach(function (it) {
      var cx = num(it.cx), av = num(it.avulso), qtd = cx * (num(it.fator) || 1) + av;
      var a = base.ant[it.catalogoId], cv = base.conv[it.item];
      if (!(qtd > 0) || !a || !(num(a.atual) > 0) || !cv) return;
      if (cv.status === 'confirmar' || cv.status === 'sem_controle' || cv.entrada_lojas) return;
      var pc = num(cv.por_und_catalogo), pt = num(cv.por_und_contagem);
      if (!(pc > 0) || !(pt > 0) || !rec[it.catalogoId]) return;
      var f = pc / pt;   // 1 unidade do catálogo (o que a Entrega recebe) = f unidades contadas
      var teto = num(a.atual) + num(pen[it.catalogoId]) * f;
      rec[it.catalogoId].forEach(function (r) { if (r.dia >= a.data) teto += num(r.qtd) * f; });
      var sobra = qtd - teto, valor = sobra * num(it.custo) / f;
      if (qtd <= teto * TOL + 1e-6 || valor < VALOR_MIN) return;
      var p1 = primeira(it.produto), p2 = primeira(it.destino);
      if ((transf || []).some(function (t) { var d = diaBR(t && t.data), p = primeira(t && t.insumo); return d && d >= a.data && (p === p1 || p === p2); })) return;
      out.push({ item: it.item, produto: it.produto, und: it.und, cx: cx, avulso: av, qtd: qtd, teto: teto, sobra: sobra, valor: valor });
    });
    return out.sort(function (x, y) { return y.valor - x.valor; });
  }

  // itens: TODOS os do pedido, com `contado` (número digitado, inclusive zero). segunda = 1º dia da
  // semana da contagem. → [{ item, produto, porSemana }] do que mais pesa pro que menos pesa.
  function carosSemContagem(itens, base, segunda) {
    if (!base || !base.nCont || !base.receb) return [];
    var de = addDias(segunda, -CARO_DIAS), rec = {};
    base.receb.forEach(function (r) {
      if (!r.dia || r.dia < de || r.dia >= segunda) return;
      var o = rec[r.catalogo_id] = rec[r.catalogo_id] || { qtd: 0, sem: {} };
      o.qtd += num(r.qtd);
      o.sem[Math.floor((Date.parse(r.dia + 'T12:00:00Z') - Date.parse(de + 'T12:00:00Z')) / 604800000)] = 1;
    });
    var vistos = {}, contado = {};
    (itens || []).forEach(function (it) { if (it.contado) contado[it.catalogoId] = 1; });
    return (itens || []).map(function (it) {
      var id = it.catalogoId, r = rec[id];
      if (!id || !r || contado[id] || vistos[id] || (base.jaContado || {})[id]) return null;
      vistos[id] = 1;
      var v = r.qtd * num(it.custo) / (CARO_DIAS / 7);
      if (v < CARO_MIN || Object.keys(r.sem).length < CARO_SEMANAS || (base.nCont[id] || 0) < CARO_CONTAGENS) return null;
      return { item: it.item, produto: it.produto, porSemana: v };
    }).filter(Boolean).sort(function (x, y) { return y.porSemana - x.porSemana; });
  }

  // ── Busca (só leitura). `adiantar` roda quando a loja começa a digitar a contagem, e o que ele
  // trouxe só é usado se a busca da prévia falhar ou demorar: quem confirmou uma entrega agora
  // há pouco e reabriu a prévia tem que ver o número novo. ──
  var _guardado = null;
  function chaveDe(o) { return o.loja_slug + '|' + o.segunda + '|' + o.hoje; }
  function adiantar(o) {
    try {
      var k = chaveDe(o); if (_guardado && _guardado.k === k) return;
      _guardado = { k: k, base: null };
      carregar(o).catch(function () { if (_guardado && _guardado.k === k && !_guardado.base) _guardado = null; });
    } catch (e) {}
  }
  function carregar(o) {   // { loja_slug, segunda, hoje, pedir(path) → Promise<linhas> }
    var slug = encodeURIComponent(o.loja_slug);
    var todas = function (path) {   // o banco devolve no máximo 1000 por vez
      var out = [], ir = function (de) { return o.pedir(path + '&limit=1000&offset=' + de).then(function (r) { if (!Array.isArray(r)) throw new Error('sem resposta'); out = out.concat(r); return r.length === 1000 ? ir(de + 1000) : out; }); };
      return ir(0);
    };
    return Promise.all([
      todas('gn_contagens_pedido?loja_slug=eq.' + slug + '&data_contagem=lt.' + o.segunda + '&data_contagem=gte.' + addDias(o.segunda, -21) + '&select=catalogo_id,atual,data_contagem&order=data_contagem.desc,id.asc'),
      todas('gn_recebimentos?select=qtd_recebida,validado_em,chegou_em,gn_provisoes!inner(loja_slug,catalogo_id)&gn_provisoes.loja_slug=eq.' + slug + '&validado_em=gte.' + addDias(o.hoje, -DIAS_RECEB) + '&order=id.asc'),
      todas('gn_provisoes?loja_slug=eq.' + slug + '&status=in.(AGUARDANDO,SEM_CONFIRMACAO)&data_entrega=gte.' + addDias(o.segunda, -21) + '&data_entrega=lte.' + o.hoje + '&select=catalogo_id,qtd_prevista&order=id.asc'),
      todas('gn_estoque_conversao?select=item_id,por_und_catalogo,por_und_contagem,status,entrada_lojas&order=item_id.asc'),
      // O que esta loja já contou nesta semana (o envio da Urgência e o do Finalizar são separados).
      todas('gn_contagens_pedido?loja_slug=eq.' + slug + '&data_contagem=gte.' + o.segunda + '&select=catalogo_id&order=catalogo_id.asc'),
    ]).then(function (r) {
      var ant = {}, conv = {}, nCont = {}, ja = {}, dias = {};
      r[0].forEach(function (c) {
        var k = c.catalogo_id + '|' + String(c.data_contagem).slice(0, 10); if (dias[k]) return;
        dias[k] = 1; nCont[c.catalogo_id] = (nCont[c.catalogo_id] || 0) + 1;
      });
      r[4].forEach(function (c) { ja[c.catalogo_id] = 1; });
      r[0].forEach(function (c) { if (!(c.catalogo_id in ant)) ant[c.catalogo_id] = { atual: num(c.atual), data: String(c.data_contagem).slice(0, 10) }; });
      r[3].forEach(function (c) { conv[c.item_id] = c; });
      var base = {
        ant: ant, conv: conv, nCont: nCont, jaContado: ja,
        receb: r[1].map(function (x) {
          // Os dois dias contam (chegou × confirmou): vale o mais novo, que só aumenta o teto.
          var v = diaBR(x.validado_em), c = diaBR(x.chegou_em);
          return { catalogo_id: (x.gn_provisoes || {}).catalogo_id, qtd: x.qtd_recebida, dia: c && c > v ? c : v };
        }),
        pend: r[2].map(function (x) { return { catalogo_id: x.catalogo_id, qtd: x.qtd_prevista }; }),
      };
      _guardado = { k: chaveDe(o), base: base };
      return base;
    });
  }
  function esperar(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function buscar(o) {
    var velho = function () { return _guardado && _guardado.k === chaveDe(o) ? _guardado.base : null; };
    var novo = carregar(o).catch(function (e) { var v = velho(); if (v) return v; throw e; });
    return Promise.race([
      novo,
      esperar(ESPERA_MS).then(function () { return velho() || novo; }),
      esperar(LIMITE_MS).then(function () { throw new Error('demorou'); }),
    ]);
  }

  function fmt(n) { return Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 3 }); }
  function contou(x) {
    var u = String(x.und || 'UN').toUpperCase();
    return [x.cx > 0 ? fmt(x.cx) + ' ' + u : '', x.avulso > 0 ? fmt(x.avulso) + ' UN' : ''].filter(Boolean).join(' + ');
  }
  function html(lista) {
    if (!lista || !lista.length) return '';
    var ver = lista.slice(0, MAX_LINHAS), resto = lista.length - ver.length, um = lista.length === 1;
    return '<div id="gnTetoAviso" style="margin:12px 16px 0;background:var(--fill-sutil2);border:1px solid #D97706;border-radius:12px;padding:10px 12px">'
      + '<div style="font-size:12px;font-weight:800;color:var(--txt-amber);margin-bottom:4px">⚠️ ' + (um ? '1 item contado' : lista.length + ' itens contados') + ' acima do que a loja podia ter</div>'
      + '<div style="font-size:11px;color:var(--t2);line-height:1.4;margin-bottom:8px">Conte de novo ' + (um ? 'este item' : 'estes itens') + ' antes de enviar. Veja se não foi contado duas vezes, se a vírgula e a unidade estão certas e se alguma entrega que chegou ficou sem confirmar. Se estiver certo, pode enviar.</div>'
      + '<div style="display:flex;flex-direction:column;gap:6px;max-height:24vh;overflow-y:auto">'
      + ver.map(function (x) {
        return '<div class="gn-teto-linha" style="display:flex;align-items:center;gap:8px;background:var(--s2);border:1px solid #FDE68A;border-radius:8px;padding:7px 10px">'
          + '<div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:700;color:var(--t1);overflow-wrap:anywhere">' + esc(x.produto) + '</div>'
          + '<div style="font-size:11px;color:var(--t2)">Contado: <b>' + esc(contou(x)) + '</b></div></div>'
          + '<button type="button" onclick="gnContagemTeto.corrigir(\'' + esc(String(x.item).replace(/[^\w-]/g, '')) + '\')" style="flex-shrink:0;background:var(--fill-sutil2);border:1px solid #D97706;border-radius:9px;padding:9px 11px;color:var(--txt-amber);font-weight:700;font-size:12px">Corrigir</button>'
          + '</div>';
      }).join('')
      + '</div>' + (resto > 0 ? '<div style="font-size:11px;color:var(--t2);margin-top:6px">E mais ' + resto + ' de valor menor.</div>' : '') + '</div>';
  }

  function htmlCaros(lista) {
    if (!lista || !lista.length) return '';
    var ver = lista.slice(0, MAX_LINHAS), resto = lista.length - ver.length, um = lista.length === 1;
    return '<div id="gnCarosAviso" style="margin:12px 16px 0;background:var(--fill-sutil2);border:1px solid #D97706;border-radius:12px;padding:10px 12px">'
      + '<div style="font-size:12px;font-weight:800;color:var(--txt-amber);margin-bottom:4px">💰 ' + (um ? '1 item caro' : lista.length + ' itens caros') + ' sem contagem</div>'
      + '<div style="font-size:11px;color:var(--t2);line-height:1.4;margin-bottom:8px">Conte ' + (um ? 'este item' : 'estes itens') + ' antes de finalizar. Se acabou, digite 0.</div>'
      + '<div style="display:flex;flex-direction:column;gap:6px;max-height:24vh;overflow-y:auto">'
      + ver.map(function (x) {
        return '<div class="gn-caro-linha" style="display:flex;align-items:center;gap:8px;background:var(--s2);border:1px solid #FDE68A;border-radius:8px;padding:7px 10px">'
          + '<div style="flex:1;min-width:0;font-size:12px;font-weight:700;color:var(--t1);overflow-wrap:anywhere">' + esc(x.produto) + '</div>'
          + '<button type="button" onclick="gnContagemTeto.corrigir(\'' + esc(String(x.item).replace(/[^\w-]/g, '')) + '\')" style="flex-shrink:0;background:var(--fill-sutil2);border:1px solid #D97706;color:var(--txt-amber);border-radius:9px;padding:9px 12px;font-size:12px;font-weight:800;font-family:inherit;min-height:38px">Contar</button>'
          + '</div>';
      }).join('')
      + '</div>' + (resto > 0 ? '<div style="font-size:11px;color:var(--t2);margin-top:6px">E mais ' + resto + ' de valor menor.</div>' : '') + '</div>';
  }

  // O item que subiu pro aviso dos caros sai da lista de baixo ("ficaram sem contagem essa semana"),
  // pra não aparecer duas vezes.
  function tirarRepetidos(modal, lista) {
    var bloco = modal.querySelector('[data-zerados]'); if (!bloco) return;
    var tem = {}; lista.forEach(function (x) { tem[String(x.item)] = 1; });
    var linhas = Array.prototype.slice.call(bloco.querySelectorAll('.zerado-loja-row')), n = 0;
    linhas.forEach(function (l) { if (tem[l.getAttribute('data-item')]) l.style.display = 'none'; else n++; });
    var q = bloco.querySelector('[data-zerados-n]'); if (q) q.textContent = n;
    if (!n) bloco.style.display = 'none';
  }

  // Com o aviso a prévia fica mais alta que um celular pequeno: a caixa passa a rolar e os botões
  // ficam presos embaixo. Sem aviso, a prévia é a de sempre.
  function caber(modal) {
    var cx = modal.firstElementChild, pe = cx && cx.lastElementChild; if (!pe) return;
    cx.style.maxHeight = '96vh'; cx.style.overflowY = 'auto'; cx.scrollTop = 0;
    Array.prototype.forEach.call(cx.children, function (f) { f.style.flexShrink = '0'; });
    pe.style.position = 'sticky'; pe.style.bottom = '0'; pe.style.background = 'var(--s2)'; pe.style.zIndex = '1';
  }

  // Põe o aviso dentro da prévia já aberta. o: { modal, modo, itens(), todos(), transf(), loja_slug, segunda, hoje, pedir }
  // A prévia pode ter sido fechada (ou reaberta) enquanto a busca corria: só escreve na mesma.
  function naPrevia(o) {
    try {
      var alvo = o.modal && o.modal.querySelector('[data-gn-teto]'); if (!alvo) return Promise.resolve([]);
      return buscar(o).then(function (base) {
        var lista = avaliar(o.itens(), base, o.transf());
        if (alvo.isConnected) {
          var caros = [];
          try { if (o.modo === 'final' && o.todos) caros = carosSemContagem(o.todos(), base, o.segunda); } catch (e) { caros = []; }
          alvo.innerHTML = htmlCaros(caros.slice()) + html(lista);
          if (caros.length) tirarRepetidos(o.modal, caros.slice(0, MAX_LINHAS));
          if (lista.length || caros.length) caber(o.modal);
        }
        return lista;
      }).catch(function () { return []; });
    } catch (e) { return Promise.resolve([]); }
  }

  // Fecha a prévia e leva até o item na lista.
  function corrigir(item) {
    var m = document.getElementById('_pedidoPreviaModal'); if (m) m.remove();
    var acha = function () { var e = document.querySelector('[data-pid="' + item + '"]'); return e && e.getClientRects().length ? e : null; };
    // A lista mostra uma categoria por vez: item de outra categoria só existe na tela depois de
    // trocar (quem sabe trocar é o Lojas).
    var el = acha();
    if (!el && window._pedidoMostrarItem) { try { window._pedidoMostrarItem(item); } catch (e) {} el = acha(); }
    if (!el) { if (window.showToast) window.showToast('Procure o item na busca da aba Pedido.', 'warn', 4000); return; }
    el.scrollIntoView({ behavior: 'auto', block: 'center' });
    var c = el.querySelector('input[type="number"]'); if (c) { try { c.focus({ preventScroll: true }); c.select(); } catch (e) {} }
  }

  window.gnContagemTeto = { avaliar: avaliar, carosSemContagem: carosSemContagem, htmlCaros: htmlCaros, adiantar: adiantar, html: html, naPrevia: naPrevia, corrigir: corrigir, valeNaLoja: valeNaLoja, diaBR: diaBR, _limpar: function () { _guardado = null; } };
})();
