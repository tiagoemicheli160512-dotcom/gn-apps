/* ⚖️ Ficha × real (25/12/2026) — DRE › 📦 Estoque. Só leitura: mostra, não corrige ficha nenhuma.
   Varredura de 25/12: ~40% da diferença do estoque do Rio vinha de 23 itens que erram quase sempre pro
   mesmo lado, em várias lojas. Isso não é perda de uma loja: é ficha, preparo ou refeição da equipe.
   Conta: gasto real (contagem + entradas − contagem seguinte) ÷ o que as fichas dizem, nas 4 últimas
   semanas fechadas. Tudo sai do gnEstoque.carregarSemana — nenhuma regra de estoque mora aqui.
   Vale a MEDIANA das lojas: um pote digitado errado (Norte, 44 sorvetes) não vira "o normal". */
(function () {
  'use strict';
  // 15 pares loja × semana, 4 lojas, 78% pro mesmo lado, 15% de diferença e R$ 100 por semana.
  var R = { SEMANAS: 4, PARES: 15, LOJAS: 4, LADO: .78, DIF: .15, RS: 100, CURVA: 6, CURVA_RS: 300, PARECIDO: 1.6 };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dm(s) { return s.slice(8, 10) + '/' + s.slice(5, 7); }
  function menos(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function quant(a, p) { a = a.slice().sort(function (x, y) { return x - y; }); var i = (a.length - 1) * p, b = Math.floor(i); return a[b] + (a[Math.min(b + 1, a.length - 1)] - a[b]) * (i - b); }
  function nf(v, c) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: c == null ? 1 : c }); }
  function rs(v) { return 'R$ ' + Math.round(v).toLocaleString('pt-BR'); }
  function vezes(v) { return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: v < 10 ? 1 : 0, maximumFractionDigits: v < 1 ? 2 : 1 }) + '×'; }
  function med(v, base) { return base === 'kg' ? (v < 1 ? nf(v * 1000, 0) + ' g' : nf(v, 2) + ' kg') : base === 'l' ? (v < 1 ? nf(v * 1000, 0) + ' ml' : nf(v, 2) + ' L') : nf(v, 2) + ' un'; }

  // semanas = retornos do gnEstoque.carregarSemana. Pura.
  function calcular(semanas) {
    var it = {}, usadas = [];
    (semanas || []).forEach(function (S) {
      if (!S || S.erro) return; var teve = false;
      S.lojas.forEach(function (x) {
        if (!x.res || !x.F || x.loja.regiao !== 'RJ' || x.loja.userKey === 'MAGLIA') return;
        teve = true;
        x.res.itens.forEach(function (i) {
          if (!i.calculado || !i.coberto || i.dif == null || !(i.cons > 0)) return;
          var o = it[i.item_id] = it[i.item_id] || { item_id: +i.item_id, nome: i.produto, base: i.base, pares: [] };
          if (i.custo != null) o.custo = i.custo;
          o.pares.push({ loja: x.loja.display, sem: S.ini, cons: i.cons, real: i.cons - i.dif, dif: i.dif });
        });
      });
      if (teve) usadas.push(S.ini);
    });
    var nS = usadas.length, todos = [];
    Object.keys(it).forEach(function (id) {
      var o = it[id], l = {}, mais = 0, conta = 0;
      o.pares.forEach(function (p) {
        var a = l[p.loja] = l[p.loja] || { loja: p.loja, cons: 0, real: 0 }; a.cons += p.cons; a.real += p.real;
        if (Math.abs(p.dif) > .02 * p.cons) { conta++; if (p.dif < 0) mais++; }
      });
      o.lojas = Object.keys(l).map(function (k) { l[k].razao = Math.max(0, l[k].real / l[k].cons); return l[k]; }).sort(function (a, b) { return b.razao - a.razao; });
      var rz = o.lojas.map(function (a) { return a.razao; });
      o.razao = quant(rz, .5); o.mais = o.razao > 1; o.n = conta; o.nLado = o.mais ? mais : conta - mais;
      o.consSem = o.pares.reduce(function (s, p) { return s + p.cons; }, 0) / Math.max(1, nS);
      o.rs = o.custo == null ? null : o.consSem * Math.abs(o.razao - 1) * o.custo;   // R$ por semana, na rede
      // Lojas parecidas entre si (a do 3º quarto até 1,6× a do 1º) apontam pra ficha; espalhadas, pra loja.
      o.parecido = quant(rz, .75) <= R.PARECIDO * Math.max(quant(rz, .25), .01);
      var md = quant(o.pares.map(function (p) { return Math.abs(p.dif); }), .5);
      o.curva = o.pares.filter(function (p) { return Math.abs(p.dif) > R.CURVA * md && o.custo != null && Math.abs(p.dif) * o.custo >= R.CURVA_RS; });
      o.sempre = conta >= R.PARES && o.lojas.length >= R.LOJAS && o.nLado / conta >= R.LADO && Math.abs(o.razao - 1) >= R.DIF && o.rs != null && o.rs >= R.RS;
      todos.push(o);
    });
    var sel = todos.filter(function (o) { return o.sempre; }).sort(function (a, b) { return b.rs - a.rs; });
    return { semanas: usadas.sort(), itens: sel, avaliados: todos.length, rs: sel.reduce(function (s, o) { return s + o.rs; }, 0) };
  }

  // Os pratos que mais puxam o item, pelas fichas de hoje: [{nome, q, un (por prato), parte}].
  function pratos(semanas, item) {
    var E = window.gnEstoque, por = {}, tot = 0;
    (semanas || []).forEach(function (S) {
      if (!S || !S.vend || !S.fd) return; var cad = {}; (S.cad || []).forEach(function (c) { cad[c.id] = c; });
      var ok = {}; S.lojas.forEach(function (x) { if (x.res && x.F && x.loja.regiao === 'RJ') ok[x.loja.userKey] = [x.A.data, x.F.data]; });
      S.vend.forEach(function (d) {
        var w = ok[d.loja], dia = String(d.data).slice(0, 10); if (!w || dia < w[0] || dia >= w[1]) return;
        Object.keys(d.itens || {}).forEach(function (id) {
          var q = Number((d.itens[id] || {}).q) || 0; if (!q || !cad[id]) return;
          if (!por[id]) { var out = { itens: {}, base: {}, nao: {}, semFicha: {} }; try { E.consumoVenda(S.fd, cad[id], 1, out); } catch (e) {} por[id] = { nome: cad[id].nome, q: 0, un: +out.itens[item] || 0 }; }
          por[id].q += q;
        });
      });
    });
    var l = Object.keys(por).map(function (k) { return por[k]; }).filter(function (p) { return p.un > 0; });
    l.forEach(function (p) { tot += p.q * p.un; }); l.forEach(function (p) { p.parte = p.q * p.un / tot; });
    return l.sort(function (a, b) { return b.parte - a.parte; });
  }

  function causas(o) {
    var t = o.mais ? 'Gasta mais que a ficha: porção maior que a escrita, perda no preparo, refeição da equipe, ou um prato que usa o item e não tem na ficha.'
      : 'Gasta menos que a ficha: a ficha pede mais do que vai no prato, ou entrou mercadoria que ninguém confirmou na Entrega.';
    return t + ' ' + (o.parecido ? '<b>As lojas estão parecidas entre si: comece pela ficha.</b>' : '<b>Varia muito de loja pra loja: antes de mexer na ficha, veja a contagem e o preparo das pontas.</b>');
  }

  // ── Tela ──────────────────────────────────────────────────────────────────────────────
  var mem = null;   // { dia, semanas } — uma busca por dia aberto
  function carregar(prontas, aviso) {
    var E = window.gnEstoque, hoje = new Date(); hoje = E.semanaIni(hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0'));
    if (mem && mem.dia === hoje) return Promise.resolve(mem.semanas);
    var ini = []; for (var k = 1; k <= R.SEMANAS; k++) ini.push(menos(hoje, 7 * k));
    var out = [], ruim = false;
    // Uma semana por vez: são dezenas de leituras em cada, e o banco é o mesmo das lojas.
    return ini.reduce(function (p, s, n) {
      return p.then(function () {
        aviso && aviso(n + 1, ini.length);
        return (prontas && prontas[s] && !prontas[s].erro ? Promise.resolve(prontas[s]) : E.carregarSemana(s)).then(function (S) { if (S && !S.erro) out.push(S); else if (!S || !S.antes) ruim = true; }, function () { ruim = true; });
      });
    }, Promise.resolve()).then(function () { if (!out.length) return null; out.faltou = ruim; if (!ruim) mem = { dia: hoje, semanas: out }; return out; });
  }
  function texto(D) {
    return '⚖️ *Ficha × real: itens que erram sempre pro mesmo lado*\nSemanas de ' + D.semanas.map(dm).join(', ') + ' · lojas do Rio\n' +
      [[true, 'Gasta MAIS que a ficha'], [false, 'Gasta MENOS que a ficha']].map(function (g) {
        var l = D.itens.filter(function (o) { return o.mais === g[0]; });
        return l.length ? '\n*' + g[1] + '*\n' + l.map(function (o) { return '• ' + o.nome + ': ' + vezes(o.razao) + ' (' + rs(o.rs) + '/semana)'; }).join('\n') + '\n' : '';
      }).join('');
  }
  function pdf(D) {
    var td = 'padding:5px 6px;border-bottom:1px solid #e5e7eb;font-size:12px';
    return { titulo: '⚖️ Ficha × real', tituloDoc: 'Ficha x real', subtitulo: 'Lojas do Rio · semanas de ' + D.semanas.map(dm).join(', '),
      kpis: [{ label: 'Itens', valor: String(D.itens.length) }, { label: 'Diferença por semana', valor: rs(D.rs) }],
      html: '<table style="width:100%;border-collapse:collapse"><tr><th style="' + td + ';text-align:left">Item</th><th style="' + td + '">Real ÷ ficha</th><th style="' + td + '">R$/semana</th><th style="' + td + '">Lojas</th></tr>' +
        D.itens.map(function (o) { return '<tr><td style="' + td + '">' + esc(o.nome) + '</td><td style="' + td + ';text-align:center;font-weight:700">' + vezes(o.razao) + '</td><td style="' + td + ';text-align:center">' + rs(o.rs) + '</td><td style="' + td + ';text-align:center">' + (o.parecido ? 'parecidas' : 'variam') + '</td></tr>'; }).join('') + '</table>' };
  }
  function detalhe(o, semanas) {
    var top = Math.max(1.2, Math.min(6, o.lojas[0].razao)), cor = o.mais ? '#CA8A04' : '#2563eb', ps = pratos(semanas, o.item_id), p5 = ps.slice(0, 5), p = ps[0];
    var tit = function (t) { return '<div style="font-weight:800;color:var(--t1,#111);margin:12px 0 4px">' + t + '</div>'; };
    return causas(o) + tit('Cada loja (1× = igual à ficha)') + '<div style="position:relative">' +
      o.lojas.map(function (l) { return '<div class="fr-loja" style="display:grid;grid-template-columns:104px minmax(0,1fr) 44px;gap:8px;align-items:center;min-height:24px"><span>' + esc(l.loja) + '</span><span style="position:relative;height:12px;border-radius:3px;background:rgba(127,127,127,.14)"><i style="display:block;height:12px;border-radius:3px;background:' + cor + ';width:' + Math.min(100, l.razao / top * 100) + '%"></i><i style="position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--t1,#111);left:' + 100 / top + '%"></i></span><b style="text-align:right">' + vezes(l.razao) + '</b></div>'; }).join('') + '</div>' +
      (o.curva.length ? tit('Confira estes números antes') + o.curva.map(function (c) { return '• ' + esc(c.loja) + ', semana de ' + dm(c.sem) + ': ' + (c.dif < 0 ? 'faltaram ' : 'sobraram ') + med(Math.abs(c.dif), o.base); }).join('<br>') : '') +
      (p5.length ? tit('Pratos que mais puxam este item') + p5.map(function (x) { return '<div class="fr-prato" style="display:flex;justify-content:space-between;gap:10px"><span style="min-width:0;overflow-wrap:anywhere">' + esc(x.nome) + ' <span style="color:var(--t3,#64748b)">' + med(x.un, o.base) + ' por venda</span></span><b>' + nf(x.parte * 100, 0) + '%</b></div>'; }).join('') +
        '<div class="fr-seria" style="margin-top:10px">Se fosse só a ficha, o ' + esc(p.nome) + ' teria <b>' + med(p.un * o.razao, o.base) + '</b> por venda, e não ' + med(p.un, o.base) + '. Pese um prato antes de mudar em 📒 Fichas.</div>' : '');
  }
  function painel(el, op) {
    var st = { f: 'todos', b: '' };
    var msg = function (t, c) { el.innerHTML = '<div class="fr-msg" style="padding:16px;font-size:12px;color:' + (c || 'var(--t3,#64748b)') + '">' + t + '</div>'; };
    msg('Comparando o gasto com as fichas…');
    return carregar(op && op.prontas, function (n, t) { if (el.isConnected) msg('Comparando o gasto com as fichas… semana ' + n + ' de ' + t); }).then(function (S) {
      if (!el.isConnected) return;
      if (!S) { msg('Não deu pra carregar agora. Troque de aba e volte.', 'var(--txt-red,#b91c1c)'); return; }
      desenhar(el, st, calcular(S), S);
    }).catch(function (e) { window.gnLogError && window.gnLogError('estoque:fichareal', e); msg('Não deu pra carregar agora. Troque de aba e volte.', 'var(--txt-red,#b91c1c)'); });
  }
  function desenhar(el, st, D, S) {
    var n = function (m) { return D.itens.filter(function (o) { return o.mais === m; }).length; };
    var bt = function (on, at, t) { return '<button type="button" ' + at + ' style="min-height:40px;border:1px solid var(--b1,rgba(0,0,0,.15));border-radius:20px;padding:0 13px;font-size:12px;font-weight:700;cursor:pointer;background:' + (on ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (on ? '#fff' : 'var(--t2,#334155)') + '">' + t + '</button>'; };
    el.innerHTML = '<div class="fr-tit" style="font-size:16px;font-weight:800;color:var(--t1,#111)">' + (D.itens.length === 1 ? '1 item erra' : D.itens.length + ' itens erram') + ' sempre pro mesmo lado</div>' +
      '<div style="font-size:12px;line-height:1.5;color:var(--t2,#334155);margin:3px 0 10px">O que as lojas do Rio gastaram de verdade ÷ o que as fichas dizem, nas semanas de ' + D.semanas.map(dm).join(', ') + '. Somados, ' + rs(D.rs) + ' por semana que o Estoque mostra como falta ou sobra. Nada aqui muda ficha nenhuma.' + (S.faltou ? ' <b style="color:var(--txt-red,#b91c1c)">Uma semana não carregou; a conta usa as outras.</b>' : '') + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">' + [['todos', 'Todos (' + D.itens.length + ')'], ['mais', 'Gasta mais (' + n(true) + ')'], ['menos', 'Gasta menos (' + n(false) + ')']].map(function (x) { return bt(st.f === x[0], 'data-fr-f="' + x[0] + '" aria-pressed="' + (st.f === x[0]) + '"', x[1]); }).join('') +
      (D.itens.length ? bt(false, 'data-fr-wpp', '📲 WhatsApp') + (window.gnRelatorioPDF ? bt(false, 'data-fr-pdf', '📄 PDF') : '') : '') + '</div>' +
      '<input class="fr-busca" type="search" placeholder="Buscar item" aria-label="Buscar item" value="' + esc(st.b) + '" style="width:100%;box-sizing:border-box;min-height:44px;font-size:16px;border:1px solid var(--b1,rgba(0,0,0,.15));border-radius:12px;padding:0 12px;background:var(--s2,#fff);color:var(--t1,#111)"><div class="fr-lista"></div>';
    var lista = function () {
      var b = st.b.trim().toLowerCase(), l = D.itens.filter(function (o) { return (st.f === 'todos' || o.mais === (st.f === 'mais')) && o.nome.toLowerCase().indexOf(b) >= 0; });
      var c = el.querySelector('.fr-lista');
      c.innerHTML = !l.length ? '<div style="padding:16px 0;font-size:12px;color:var(--t3,#64748b)">Nenhum item.</div>' : l.map(function (o) {
        return '<details class="fr-item" data-fr-item="' + o.item_id + '" style="border-top:1px solid var(--b1,rgba(0,0,0,.1))"><summary style="list-style:none;cursor:pointer;padding:10px 0;min-height:44px;display:flex;justify-content:space-between;gap:12px;align-items:center">' +
          '<span style="min-width:0"><span style="display:block;font-size:13px;font-weight:800;color:var(--t1,#111);overflow-wrap:anywhere">' + esc(o.nome) + '</span><span style="font-size:12px;color:var(--t3,#64748b)">' + rs(o.rs) + ' por semana · ' + o.nLado + ' de ' + o.n + ' contagens' + (o.parecido ? '' : ' · varia por loja') + '</span></span>' +
          '<span style="text-align:right;white-space:nowrap"><b style="display:block;font-size:18px;color:var(--t1,#111)">' + vezes(o.razao) + '</b><span style="font-size:11px;color:var(--t3,#64748b)">' + (o.mais ? 'gasta mais' : 'gasta menos') + '</span></span></summary>' +
          '<div class="fr-det" style="background:var(--fill-sutil,rgba(0,0,0,.04));border-radius:12px;padding:12px;margin-bottom:12px;font-size:12px;line-height:1.5;color:var(--t2,#334155)"></div></details>';
      }).join('');
      c.querySelectorAll('details').forEach(function (d) { d.ontoggle = function () { var x = d.querySelector('.fr-det'); if (d.open && !x.innerHTML) x.innerHTML = detalhe(D.itens.filter(function (o) { return o.item_id === +d.getAttribute('data-fr-item'); })[0], S); }; });
    };
    lista();
    el.querySelector('.fr-busca').oninput = function () { st.b = this.value; lista(); };
    el.querySelectorAll('[data-fr-f]').forEach(function (b) { b.onclick = function () { st.f = b.getAttribute('data-fr-f'); desenhar(el, st, D, S); }; });
    var w = el.querySelector('[data-fr-wpp]'); if (w) w.onclick = function () { window.open('https://wa.me/?text=' + encodeURIComponent(texto(D)), '_blank'); };
    var p = el.querySelector('[data-fr-pdf]'); if (p) p.onclick = function () { window.gnRelatorioPDF(pdf(D)); };
  }
  window.gnFichaReal = { REGRA: R, calcular: calcular, pratos: pratos, texto: texto, pdf: pdf, painel: painel, _limpar: function () { mem = null; } };
})();
