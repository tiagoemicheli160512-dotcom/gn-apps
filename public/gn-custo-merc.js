/* gn-custo-merc.js — 💲 Preços da mercadoria (08/12/2026)
   "Ter um relatório dos custos da mercadoria, onde desse pra comparar semana a semana, e no
   mês, pra ter a visão do que mais aumentou e o que diminuiu o preço. Ajuda pra saber o que
   mais pesou."

   Fonte: o que cada loja RECEBEU na Entrega (rpc gn_custo_merc: item × loja × semana × mês,
   com qtd e valor; preço absurdo — erro de unidade × caixa — vem à parte em `fora`).

   A conta de preço é da LOJA CONTRA ELA MESMA. Pra cada item × loja que comprou nos dois
   períodos: preço antes = valor ÷ qtd do período anterior, preço agora = o do atual, e o
   impacto é (preço agora − preço antes) × a quantidade comprada AGORA — "quanto a mais (ou a
   menos) eu paguei pelo que comprei por causa do preço". Comparar a média da rede direto
   misturaria Rio com SP (embalagem e preço diferentes) e loja que comprou mais com a que
   comprou menos: sobe a "média" sem preço nenhum ter mudado.

   O gasto total muda por dois motivos, e o relatório separa: PREÇO (a conta acima) e
   QUANTIDADE/MIX (o resto: comprou mais, comprou outra coisa, item novo ou que saiu).
   Maglia fora (a rpc já não traz). */
(function () {
  'use strict';
  var SB_URL = window.GN_SB_URL || 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  var MIN_PCT_RS = 100;   // ranking em % só com item de gasto ≥ R$ 100 no período (senão 1 caixa de R$ 8 vira "+60%")
  var MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  var TRI_ANCORA = 2026 * 12 + 8;   // Set/2026 abre trimestre, igual ao Painel e ao Estoque

  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDias(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function semanaIni(s) { var d = new Date(s + 'T12:00:00'), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); }
  function dm(s) { return s.slice(8, 10) + '/' + s.slice(5, 7); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rs(v) { return v == null ? '—' : (v < -0.5 ? '−' : v > 0.5 ? '+' : '') + 'R$ ' + Math.abs(Math.round(v)).toLocaleString('pt-BR'); }
  function rsAbs(v) { return v == null ? '—' : 'R$ ' + Math.round(v).toLocaleString('pt-BR'); }
  function rs2(v) { return v == null ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pc(v) { return v == null || !isFinite(v) ? '—' : (v > 0.0005 ? '+' : v < -0.0005 ? '−' : '') + Math.abs(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'; }
  function mesAbs(abs) { return Math.floor(abs / 12) + '-' + String(abs % 12 + 1).padStart(2, '0'); }
  function ultimoDia(mes) { var y = +mes.slice(0, 4), m = +mes.slice(5, 7); return iso(new Date(y, m, 0)); }

  // ── Períodos ──────────────────────────────────────────────────────────────────────
  // r = { tipo: 'semana'|'mes'|'tri'|'livre', off, de, ate }. Devolve o período atual (B) e o
  // anterior do mesmo tamanho (A). Semana e Livre contam por SEMANA (segunda); Mês e
  // Trimestre por MÊS do dia da compra (a semana que atravessa o mês divide).
  function periodos(r, hoje) {
    var atual = semanaIni(hoje), B, A;
    if (r.tipo === 'mes' || r.tipo === 'tri') {
      var h = new Date(hoje + 'T12:00:00'), abs = h.getFullYear() * 12 + h.getMonth(), n = r.tipo === 'mes' ? 1 : 3;
      var ini = r.tipo === 'mes' ? abs + (r.off || 0) : TRI_ANCORA + (Math.floor((abs - TRI_ANCORA) / 3) + (r.off || 0)) * 3;
      var lab = function (i0) { var a = mesAbs(i0), b = mesAbs(i0 + n - 1); return n === 1 ? MESES[+a.slice(5) - 1] + '/' + a.slice(0, 4) : MESES[+a.slice(5) - 1] + (a.slice(0, 4) !== b.slice(0, 4) ? '/' + a.slice(0, 4) : '') + '–' + MESES[+b.slice(5) - 1] + '/' + b.slice(0, 4); };
      B = { campo: 'mes', de: mesAbs(ini), ate: mesAbs(ini + n - 1), label: lab(ini) };
      A = { campo: 'mes', de: mesAbs(ini - n), ate: mesAbs(ini - 1), label: lab(ini - n) };
      B.dDe = B.de + '-01'; B.dAte = ultimoDia(B.ate); A.dDe = A.de + '-01'; A.dAte = ultimoDia(A.ate);
    } else if (r.tipo === 'livre') {
      var de = semanaIni(r.de || addDias(atual, -21)), ate = semanaIni(r.ate || hoje);
      if (ate < de) { var t = de; de = ate; ate = t; }
      var nS = Math.round((new Date(ate + 'T12:00:00') - new Date(de + 'T12:00:00')) / 864e5 / 7) + 1;
      B = { campo: 'sem', de: de, ate: ate, dDe: de, dAte: addDias(ate, 6) };
      A = { campo: 'sem', de: addDias(de, -7 * nS), ate: addDias(de, -7), dDe: addDias(de, -7 * nS), dAte: addDias(de, -1) };
      B.label = 'Semanas de ' + dm(B.de) + ' a ' + dm(B.dAte) + '/' + B.dAte.slice(0, 4);
      A.label = dm(A.de) + ' a ' + dm(A.dAte);
    } else {
      var w = addDias(atual, 7 * (r.off || 0));
      B = { campo: 'sem', de: w, ate: w, dDe: w, dAte: addDias(w, 6), label: 'Semana de ' + dm(w) + ' a ' + dm(addDias(w, 6)) + '/' + addDias(w, 6).slice(0, 4) };
      A = { campo: 'sem', de: addDias(w, -7), ate: addDias(w, -7), dDe: addDias(w, -7), dAte: addDias(w, -1), label: 'semana de ' + dm(addDias(w, -7)) };
    }
    // Semanas (segundas) dentro do atual — a série "semana a semana".
    var semanas = [];
    for (var s = semanaIni(B.dDe) < B.dDe ? addDias(semanaIni(B.dDe), 7) : B.dDe; s <= B.dAte && s <= atual; s = addDias(s, 7)) semanas.push(s);
    if (!semanas.length && B.campo === 'sem') semanas.push(B.de);
    var busca = { de: semanaIni(A.dDe), ate: B.dAte > hoje ? hoje : B.dAte };
    if (semanas.length && addDias(semanas[semanas.length - 1], 6) > busca.ate) busca.ate = addDias(semanas[semanas.length - 1], 6) > hoje ? hoje : addDias(semanas[semanas.length - 1], 6);
    return { A: A, B: B, semanas: semanas, busca: busca, emCurso: B.dAte >= hoje && B.dDe <= hoje, futuro: B.dDe > hoje };
  }

  // ── Dados ─────────────────────────────────────────────────────────────────────────
  var _cache = {};
  function carregar(de, ate) {
    var k = de + '|' + ate;
    if (_cache[k]) return _cache[k];
    _cache[k] = fetch(SB_URL + '/rest/v1/rpc/gn_custo_merc', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, body: JSON.stringify({ p_de: de, p_ate: ate }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.message) || ('HTTP ' + r.status)); return preparar(j); }); })
      .catch(function (e) { delete _cache[k]; throw e; });
    return _cache[k];
  }
  // [item, loja, sem, mes, q, v, n] → objetos; itens → mapa.
  function preparar(j) {
    var itens = {};
    (j.itens || []).forEach(function (a) { itens[a[0]] = { item: a[0], nome: a[1], und: a[2] || '', grupo: a[3] || 'OUTROS' }; });
    return {
      de: j.de, ate: j.ate, itens: itens,
      linhas: (j.linhas || []).map(function (a) { return { item: a[0], loja: a[1], sem: String(a[2]).slice(0, 10), mes: a[3], q: +a[4] || 0, v: +a[5] || 0, n: +a[6] || 0 }; }),
      fora: (j.fora || []).map(function (a) { return { d: String(a[0]).slice(0, 10), item: a[1], loja: a[2], q: +a[3], v: +a[4], pu: +a[5], med: +a[6] }; }),
    };
  }

  function lojaInfo() {
    var m = {};
    (window.GN_LOJAS || []).forEach(function (l) { if (l.lojaSlug) m[l.lojaSlug] = { nome: l.display, regiao: l.regiao === 'SP' ? 'SP' : 'RJ' }; });
    return m;
  }

  // ── Comparação ────────────────────────────────────────────────────────────────────
  // D = dados preparados; A/B = períodos ({campo, de, ate}); f = { loja, grupo }.
  function comparar(D, A, B, f) {
    f = f || {};
    var LI = lojaInfo();
    var dentro = function (l, P) { var x = l[P.campo]; return x >= P.de && x <= P.ate; };
    var passa = function (l) { return (!f.loja || l.loja === f.loja) && (!f.grupo || ((D.itens[l.item] || {}).grupo || 'OUTROS') === f.grupo); };
    var a = {}, b = {}, gastoA = 0, gastoB = 0;
    D.linhas.forEach(function (l) {
      if (!passa(l)) return;
      var k = l.item + '|' + l.loja;
      if (dentro(l, A)) { var o = a[k] = a[k] || { q: 0, v: 0 }; o.q += l.q; o.v += l.v; gastoA += l.v; }
      if (dentro(l, B)) { var p = b[k] = b[k] || { item: l.item, loja: l.loja, q: 0, v: 0 }; p.q += l.q; p.v += l.v; gastoB += l.v; }
    });
    var porItem = {}, porLoja = {}, porGrupo = {}, base = 0, agora = 0, gastoNovo = 0;
    Object.keys(b).forEach(function (k) {
      var x = b[k], y = a[k], it = D.itens[x.item] || { nome: 'Item ' + x.item, und: '', grupo: 'OUTROS' };
      var g = porGrupo[it.grupo] = porGrupo[it.grupo] || { grupo: it.grupo, gasto: 0, base: 0, agora: 0 };
      g.gasto += x.v;
      var o = porItem[x.item] = porItem[x.item] || { item: x.item, nome: it.nome, und: it.und, grupo: it.grupo, gasto: 0, qB: 0, base: 0, agora: 0, q: 0, lojas: {}, regioes: {}, comparado: false };
      o.gasto += x.v; o.qB += x.q;
      if (!y || !(y.q > 0)) { gastoNovo += x.v; return; }
      var pA = y.v / y.q, bs = pA * x.q;
      o.base += bs; o.agora += x.v; o.q += x.q; o.comparado = true; o.lojas[x.loja] = 1; o.regioes[(LI[x.loja] || {}).regiao || 'RJ'] = 1;
      g.base += bs; g.agora += x.v; base += bs; agora += x.v;
      var pl = porLoja[x.loja] = porLoja[x.loja] || { loja: x.loja, nome: (LI[x.loja] || {}).nome || x.loja, gasto: 0, base: 0, agora: 0 };
      pl.base += bs; pl.agora += x.v;
    });
    Object.keys(b).forEach(function (k) { var x = b[k], pl = porLoja[x.loja] = porLoja[x.loja] || { loja: x.loja, nome: (LI[x.loja] || {}).nome || x.loja, gasto: 0, base: 0, agora: 0 }; pl.gasto += x.v; });
    var fim = function (o) { o.impacto = o.agora - o.base; o.pct = o.base > 0 ? o.agora / o.base - 1 : null; return o; };
    var itens = Object.keys(porItem).map(function (k) {
      var o = fim(porItem[k]);
      o.nLojas = Object.keys(o.lojas).length;
      // Preço antes/agora só quando as lojas comparadas são da mesma região (RJ e SP têm
      // embalagem e preço diferentes — a média junta não é preço de nada).
      var regs = Object.keys(o.regioes);
      if (o.comparado && regs.length === 1 && o.q > 0) { o.pA = o.base / o.q; o.pB = o.agora / o.q; o.regiao = regs[0]; }
      return o;
    });
    var comp = itens.filter(function (o) { return o.comparado; });
    var sobe = comp.filter(function (o) { return o.impacto > 0.5; }).sort(function (x, z) { return z.impacto - x.impacto; });
    var desce = comp.filter(function (o) { return o.impacto < -0.5; }).sort(function (x, z) { return x.impacto - z.impacto; });
    var relev = comp.filter(function (o) { return o.agora >= MIN_PCT_RS && o.pct != null; });
    return {
      gastoA: gastoA, gastoB: gastoB, base: base, agora: agora, impacto: agora - base, pct: base > 0 ? agora / base - 1 : null,
      efeitoQtd: (gastoB - gastoA) - (agora - base), gastoNovo: gastoNovo, cobertura: gastoB > 0 ? agora / gastoB : null,
      itens: itens, nComp: comp.length, nItens: itens.length, sobe: sobe, desce: desce,
      altaPct: relev.filter(function (o) { return o.pct > 0.0005; }).sort(function (x, z) { return z.pct - x.pct; }),
      quedaPct: relev.filter(function (o) { return o.pct < -0.0005; }).sort(function (x, z) { return x.pct - z.pct; }),
      grupos: Object.keys(porGrupo).map(function (k) { return fim(porGrupo[k]); }).sort(function (x, z) { return z.impacto - x.impacto; }),
      lojas: Object.keys(porLoja).map(function (k) { return fim(porLoja[k]); }).sort(function (x, z) { return (z.pct == null ? -9 : z.pct) - (x.pct == null ? -9 : x.pct); }),
    };
  }

  // Série semana a semana do período: cada semana contra a anterior.
  function serie(D, semanas, f) {
    return semanas.map(function (w) {
      var c = comparar(D, { campo: 'sem', de: addDias(w, -7), ate: addDias(w, -7) }, { campo: 'sem', de: w, ate: w }, f);
      return { sem: w, gasto: c.gastoB, impacto: c.impacto, pct: c.pct, nComp: c.nComp, topSobe: c.sobe[0] || null, topDesce: c.desce[0] || null };
    });
  }

  // Preço absurdo (erro de digitação) no período atual.
  function foraDoPeriodo(D, B, f) {
    f = f || {};
    return D.fora.filter(function (x) {
      return x.d >= B.dDe && x.d <= B.dAte && (!f.loja || x.loja === f.loja) && (!f.grupo || ((D.itens[x.item] || {}).grupo || 'OUTROS') === f.grupo);
    });
  }

  // ── Relatório (WhatsApp + PDF) ────────────────────────────────────────────────────
  function montar(D, P, f) {
    f = f || {};
    var LI = lojaInfo(), c = comparar(D, P.A, P.B, f), S = P.semanas.length > 1 || P.B.campo === 'mes' ? serie(D, P.semanas, f) : [], F = foraDoPeriodo(D, P.B, f);
    var nomeL = f.loja ? ((LI[f.loja] || {}).nome || f.loja) : 'Rede', nomeG = f.grupo ? ' · ' + f.grupo : '';
    var preco = function (o) { return o.pA != null ? rs2(o.pA) + ' → ' + rs2(o.pB) + (o.und ? '/' + o.und : '') : ''; };
    var titulo = 'Preços da mercadoria — ' + nomeL + nomeG;
    var sub = P.B.label + ' × ' + P.A.label + (P.emCurso ? ' · em curso' : '') + ' · gerado em ' + (window.gnPdfAgora ? window.gnPdfAgora() : '');
    var T = ['💲 *Preços da mercadoria — ' + nomeL + nomeG + '*', P.B.label + ' × ' + P.A.label + (P.emCurso ? ' (em curso — só o que já chegou)' : ''), ''];
    if (!c.gastoB) T.push('Nenhuma entrega conferida no período.');
    else {
      T.push('Comprado: ' + rsAbs(c.gastoB) + ' (antes ' + rsAbs(c.gastoA) + ', ' + rs(c.gastoB - c.gastoA) + ')');
      T.push('• Efeito PREÇO: ' + rs(c.impacto) + ' (' + pc(c.pct) + ' no que dá pra comparar)');
      T.push('• Quantidade/mix: ' + rs(c.efeitoQtd));
      T.push('Comparável: ' + Math.round(100 * (c.cobertura || 0)) + '% do comprado (' + c.nComp + ' itens que a loja comprou nos dois períodos).');
      if (c.sobe.length) { T.push('', '⬆️ *Subiu e mais pesou:*'); c.sobe.slice(0, 10).forEach(function (o, i) { T.push('  ' + (i + 1) + '. ' + o.nome + ' — ' + rs(o.impacto) + ' (' + pc(o.pct) + ')' + (preco(o) ? ' · ' + preco(o) : '')); }); }
      if (c.desce.length) { T.push('', '⬇️ *Caiu (economia):*'); c.desce.slice(0, 10).forEach(function (o, i) { T.push('  ' + (i + 1) + '. ' + o.nome + ' — ' + rs(o.impacto) + ' (' + pc(o.pct) + ')' + (preco(o) ? ' · ' + preco(o) : '')); }); }
      if (c.altaPct.length) { T.push('', '📈 Maiores altas em % (gasto ≥ R$ ' + MIN_PCT_RS + '):'); T.push('  ' + c.altaPct.slice(0, 8).map(function (o) { return o.nome + ' ' + pc(o.pct); }).join(' · ')); }
      if (c.quedaPct.length) { T.push('', '📉 Maiores quedas em %:'); T.push('  ' + c.quedaPct.slice(0, 8).map(function (o) { return o.nome + ' ' + pc(o.pct); }).join(' · ')); }
      if (!f.grupo && c.grupos.length > 1) { T.push('', 'Por grupo (efeito preço):'); c.grupos.filter(function (g) { return g.base > 0; }).forEach(function (g) { T.push('  ' + g.grupo + ': ' + rs(g.impacto) + ' (' + pc(g.pct) + ')'); }); }
      if (!f.loja && c.lojas.length > 1) { T.push('', 'Por loja (efeito preço):'); c.lojas.filter(function (l) { return l.base > 0; }).forEach(function (l) { T.push('  ' + l.nome + ': ' + pc(l.pct) + ' (' + rs(l.impacto) + ')'); }); }
    }
    if (S.length) { T.push('', 'Semana a semana (cada uma × a anterior):'); S.forEach(function (s) { T.push('  ' + dm(s.sem) + ': ' + (s.gasto ? 'preço ' + pc(s.pct) + ' (' + rs(s.impacto) + ')' + (s.topSobe ? ' · mais subiu: ' + s.topSobe.nome : '') : 'sem entregas')); }); }
    if (F.length) { T.push('', '⚠️ Fora da conta — preço absurdo na Entrega (' + F.length + '), provável unidade × caixa:'); F.slice(0, 8).forEach(function (x) { T.push('  ' + dm(x.d) + ' ' + ((LI[x.loja] || {}).nome || x.loja) + ' — ' + ((D.itens[x.item] || {}).nome || x.item) + ': ' + rs2(x.pu) + ' (normal ' + rs2(x.med) + ')'); }); }
    T.push('', 'Preço = o que a loja recebeu na Entrega ÷ quantidade, cada loja contra ela mesma. Efeito preço = (preço agora − antes) × o que comprou agora.');

    // PDF
    var E = window.gnPdfEsc || esc, tdp = 'padding:5px 7px;border-bottom:1px solid #eee;font-size:8.5pt;text-align:right;white-space:nowrap', tdl = tdp.replace('text-align:right', 'text-align:left') + ';white-space:normal';
    var cor = function (v) { return v == null ? '#888' : v > 0.5 ? '#b91c1c' : v < -0.5 ? '#15803d' : '#888'; };
    var html = '';
    var tabItens = function (tit, arr) {
      return arr.length ? '<h2 class="sec">' + tit + '</h2><table><thead><tr><th style="text-align:left">#</th><th style="text-align:left">Item</th><th>Efeito R$</th><th>%</th><th>Preço antes → agora</th><th>Comprado</th>' + (f.loja ? '' : '<th>Lojas</th>') + '</tr></thead><tbody>' +
        arr.map(function (o, i) { return '<tr><td style="' + tdl + '">' + (i + 1) + '</td><td style="' + tdl + '">' + E(o.nome) + ' <span style="color:#888">' + E(o.grupo) + '</span></td><td style="' + tdp + ';color:' + cor(o.impacto) + ';font-weight:700">' + rs(o.impacto) + '</td><td style="' + tdp + ';color:' + cor(o.impacto) + '">' + pc(o.pct) + '</td><td style="' + tdp + '">' + (preco(o) ? E(preco(o)) : '<span style="color:#888">RJ+SP</span>') + '</td><td style="' + tdp + '">' + rsAbs(o.agora) + '</td>' + (f.loja ? '' : '<td style="' + tdp + '">' + o.nLojas + '</td>') + '</tr>'; }).join('') + '</tbody></table>' : '';
    };
    html += tabItens('⬆️ Subiu e mais pesou', c.sobe.slice(0, 15));
    html += tabItens('⬇️ Caiu — economia', c.desce.slice(0, 15));
    if (S.length) html += '<h2 class="sec">Semana a semana (cada semana × a anterior)</h2><table><thead><tr><th style="text-align:left">Semana</th><th>Comprado</th><th>Efeito preço</th><th>%</th><th style="text-align:left">Mais subiu</th><th style="text-align:left">Mais caiu</th></tr></thead><tbody>' +
      S.map(function (s) { return '<tr><td style="' + tdl + '">' + dm(s.sem) + '</td><td style="' + tdp + '">' + rsAbs(s.gasto) + '</td><td style="' + tdp + ';color:' + cor(s.impacto) + ';font-weight:700">' + (s.gasto ? rs(s.impacto) : '—') + '</td><td style="' + tdp + '">' + pc(s.pct) + '</td><td style="' + tdl + '">' + (s.topSobe ? E(s.topSobe.nome) + ' ' + rs(s.topSobe.impacto) : '—') + '</td><td style="' + tdl + '">' + (s.topDesce ? E(s.topDesce.nome) + ' ' + rs(s.topDesce.impacto) : '—') + '</td></tr>'; }).join('') + '</tbody></table>';
    if (!f.grupo && c.grupos.length > 1) html += '<h2 class="sec">Por grupo</h2><table><thead><tr><th style="text-align:left">Grupo</th><th>Comprado</th><th>Efeito preço</th><th>%</th></tr></thead><tbody>' +
      c.grupos.map(function (g) { return '<tr><td style="' + tdl + '">' + E(g.grupo) + '</td><td style="' + tdp + '">' + rsAbs(g.gasto) + '</td><td style="' + tdp + ';color:' + cor(g.impacto) + ';font-weight:700">' + (g.base ? rs(g.impacto) : '—') + '</td><td style="' + tdp + '">' + pc(g.pct) + '</td></tr>'; }).join('') + '</tbody></table>';
    if (!f.loja && c.lojas.length > 1) html += '<h2 class="sec">Por loja — maior alta primeiro</h2><table><thead><tr><th style="text-align:left">Loja</th><th>Comprado</th><th>Efeito preço</th><th>%</th></tr></thead><tbody>' +
      c.lojas.map(function (l) { return '<tr><td style="' + tdl + ';font-weight:700">' + E(l.nome) + '</td><td style="' + tdp + '">' + rsAbs(l.gasto) + '</td><td style="' + tdp + ';color:' + cor(l.impacto) + ';font-weight:700">' + (l.base ? rs(l.impacto) : '—') + '</td><td style="' + tdp + '">' + pc(l.pct) + '</td></tr>'; }).join('') + '</tbody></table>';
    if (F.length) html += '<h2 class="sec">⚠️ Fora da conta — preço absurdo na Entrega (' + F.length + ')</h2><div class="det">Preço fora de 1/3 a 3× o normal do item (mediana de 180 dias). Quase sempre é quantidade em unidade com valor de caixa (ou o contrário). Confira na Entrega da loja.</div><table><thead><tr><th style="text-align:left">Dia</th><th style="text-align:left">Loja</th><th style="text-align:left">Item</th><th>Qtd</th><th>Valor</th><th>Preço</th><th>Normal</th></tr></thead><tbody>' +
      F.slice(0, 40).map(function (x) { return '<tr><td style="' + tdl + '">' + dm(x.d) + '</td><td style="' + tdl + '">' + E((LI[x.loja] || {}).nome || x.loja) + '</td><td style="' + tdl + '">' + E((D.itens[x.item] || {}).nome || x.item) + '</td><td style="' + tdp + '">' + x.q.toLocaleString('pt-BR') + '</td><td style="' + tdp + '">' + rs2(x.v) + '</td><td style="' + tdp + ';color:#b91c1c;font-weight:700">' + rs2(x.pu) + '</td><td style="' + tdp + '">' + rs2(x.med) + '</td></tr>'; }).join('') + '</tbody></table>';
    html += '<div class="det">Preço = valor recebido na Entrega ÷ quantidade, na unidade do catálogo, sempre da loja contra ela mesma (RJ e SP não se misturam). Efeito preço = (preço agora − preço antes) × quantidade comprada agora. Quantidade/mix = o resto da diferença do gasto (comprou mais ou menos, item novo ou que saiu). Comparável: ' + Math.round(100 * (c.cobertura || 0)) + '% do comprado — o resto é item que a loja não comprou no período anterior. ' + (P.B.campo === 'mes' ? 'Mês = dia em que a mercadoria chegou.' : 'Semana = segunda a domingo, pelo dia em que chegou.') + '</div>';
    return { titulo: titulo, tituloDoc: titulo + ' — ' + P.B.label, subtitulo: sub, texto: T.join('\n'), html: html, cmp: c, serie: S, fora: F,
      kpis: [{ label: 'Efeito preço', valor: rs(c.impacto), sub: pc(c.pct) + ' no comparável' }, { label: 'Comprado', valor: rsAbs(c.gastoB), sub: 'antes ' + rsAbs(c.gastoA) }, { label: 'Quantidade/mix', valor: rs(c.efeitoQtd), sub: 'o resto da diferença' }] };
  }

  // ── Tela (dentro de Estoque › 🖨 Relatórios) ──────────────────────────────────────
  var C = { up: 'var(--txt-red,#b91c1c)', down: 'var(--txt-green,#15803d)', mut: 'var(--t3,#64748b)', t1: 'var(--t1,#111)', t2: 'var(--t2,#334155)', b1: 'var(--b1,rgba(0,0,0,.1))' };
  function corT(v) { return v == null ? C.mut : v > 0.5 ? C.up : v < -0.5 ? C.down : C.mut; }
  function tela(R, f) {
    var c = R.cmp, th = 'text-align:right;padding:4px 5px;font-size:10px;color:' + C.mut + ';font-weight:700;border-bottom:1px solid ' + C.b1 + ';white-space:nowrap', td = 'text-align:right;padding:4px 5px;font-size:11px;border-bottom:1px solid ' + C.b1 + ';white-space:nowrap';
    var thl = th.replace('text-align:right', 'text-align:left'), tdl = td.replace('text-align:right', 'text-align:left') + ';white-space:normal';
    var kpi = function (l, v, s, cor) { return '<div style="border:1px solid ' + C.b1 + ';border-radius:9px;padding:7px 6px;text-align:center;min-width:0"><div style="font-size:9.5px;color:' + C.mut + ';font-weight:700;text-transform:uppercase">' + l + '</div><div style="font-size:14px;font-weight:800;color:' + (cor || C.t1) + '">' + v + '</div><div style="font-size:9.5px;color:' + C.mut + '">' + s + '</div></div>'; };
    var h = '<div class="cm-kpis" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:8px">' +
      kpi('Efeito preço', rs(c.impacto), pc(c.pct), corT(c.impacto)) + kpi('Comprado', rsAbs(c.gastoB), 'antes ' + rsAbs(c.gastoA)) + kpi('Qtd/mix', rs(c.efeitoQtd), 'resto da diferença') + '</div>';
    if (!c.gastoB) return h + '<div class="cm-vazio" style="font-size:12px;color:' + C.mut + '">Nenhuma entrega conferida nesse período' + (f && f.loja ? ' nessa loja' : '') + '.</div>';
    h += '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:8px;line-height:1.45">Comparável: <b>' + Math.round(100 * (c.cobertura || 0)) + '%</b> do comprado (' + c.nComp + ' de ' + c.nItens + ' itens — a loja comprou nos dois períodos). Vermelho = pagou mais; verde = pagou menos.</div>';
    var lista = function (cls, tit, arr) {
      if (!arr.length) return '';
      return '<div class="' + cls + '" style="margin-bottom:10px"><div style="font-size:12px;font-weight:800;color:' + C.t1 + ';margin-bottom:4px">' + tit + '</div><div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%"><tr><th style="' + thl + '">Item</th><th style="' + th + '">Efeito</th><th style="' + th + '">%</th><th style="' + th + '">Antes → agora</th></tr>' +
        arr.map(function (o) { return '<tr class="cm-item" data-item="' + o.item + '"><td style="' + tdl + '">' + esc(o.nome) + '</td><td style="' + td + ';color:' + corT(o.impacto) + ';font-weight:700">' + rs(o.impacto) + '</td><td style="' + td + ';color:' + corT(o.impacto) + '">' + pc(o.pct) + '</td><td style="' + td + ';color:' + C.t2 + '">' + (o.pA != null ? rs2(o.pA) + ' → ' + rs2(o.pB) + (o.und ? '<span style="color:' + C.mut + '">/' + esc(o.und) + '</span>' : '') : '<span style="color:' + C.mut + '">RJ+SP</span>') + '</td></tr>'; }).join('') + '</table></div></div>';
    };
    h += lista('cm-sobe', '⬆️ Subiu e mais pesou', c.sobe.slice(0, 10));
    h += lista('cm-desce', '⬇️ Caiu — economia', c.desce.slice(0, 10));
    if (R.serie.length) h += '<div class="cm-serie" style="margin-bottom:10px"><div style="font-size:12px;font-weight:800;color:' + C.t1 + ';margin-bottom:4px">Semana a semana <span style="font-weight:600;color:' + C.mut + ';font-size:10.5px">(cada semana × a anterior)</span></div><table style="border-collapse:collapse;width:100%"><tr><th style="' + thl + '">Semana</th><th style="' + th + '">Comprado</th><th style="' + th + '">Efeito</th><th style="' + th + '">%</th><th style="' + thl + '">Mais subiu</th></tr>' +
      R.serie.map(function (s) { return '<tr><td style="' + tdl + '">' + dm(s.sem) + '</td><td style="' + td + '">' + rsAbs(s.gasto) + '</td><td style="' + td + ';color:' + corT(s.impacto) + ';font-weight:700">' + (s.gasto ? rs(s.impacto) : '—') + '</td><td style="' + td + '">' + pc(s.pct) + '</td><td style="' + tdl + ';font-size:10.5px">' + (s.topSobe ? esc(s.topSobe.nome) : '—') + '</td></tr>'; }).join('') + '</table></div>';
    if (!(f && f.grupo) && c.grupos.length > 1) h += '<div class="cm-grupos" style="margin-bottom:10px"><div style="font-size:12px;font-weight:800;color:' + C.t1 + ';margin-bottom:4px">Por grupo</div><table style="border-collapse:collapse;width:100%"><tr><th style="' + thl + '">Grupo</th><th style="' + th + '">Comprado</th><th style="' + th + '">Efeito</th><th style="' + th + '">%</th></tr>' +
      c.grupos.map(function (g) { return '<tr><td style="' + tdl + '">' + esc(g.grupo) + '</td><td style="' + td + '">' + rsAbs(g.gasto) + '</td><td style="' + td + ';color:' + corT(g.impacto) + ';font-weight:700">' + (g.base ? rs(g.impacto) : '—') + '</td><td style="' + td + '">' + pc(g.pct) + '</td></tr>'; }).join('') + '</table></div>';
    if (!(f && f.loja) && c.lojas.length > 1) h += '<div class="cm-lojas" style="margin-bottom:10px"><div style="font-size:12px;font-weight:800;color:' + C.t1 + ';margin-bottom:4px">Por loja <span style="font-weight:600;color:' + C.mut + ';font-size:10.5px">(maior alta primeiro)</span></div><table style="border-collapse:collapse;width:100%"><tr><th style="' + thl + '">Loja</th><th style="' + th + '">Comprado</th><th style="' + th + '">Efeito</th><th style="' + th + '">%</th></tr>' +
      c.lojas.map(function (l) { return '<tr><td style="' + tdl + ';font-weight:700">' + esc(l.nome) + '</td><td style="' + td + '">' + rsAbs(l.gasto) + '</td><td style="' + td + ';color:' + corT(l.impacto) + ';font-weight:700">' + (l.base ? rs(l.impacto) : '—') + '</td><td style="' + td + '">' + pc(l.pct) + '</td></tr>'; }).join('') + '</table></div>';
    if (R.fora.length) {
      var LI = lojaInfo();
      h += '<div class="cm-fora" style="margin-bottom:8px;border:1px solid rgba(180,83,9,.35);border-radius:9px;padding:7px 8px"><div style="font-size:11.5px;font-weight:800;color:var(--txt-amber,#b45309)">⚠️ Fora da conta: ' + R.fora.length + ' entrega(s) com preço absurdo</div><div style="font-size:10.5px;color:' + C.mut + ';margin:2px 0 4px">Fora de 1/3 a 3× o preço normal do item — quase sempre quantidade em unidade com valor de caixa. Confira na Entrega.</div>' +
        R.fora.slice(0, 8).map(function (x) { return '<div style="font-size:10.5px;color:' + C.t2 + '">' + dm(x.d) + ' · ' + esc((LI[x.loja] || {}).nome || x.loja) + ' · ' + esc(x.nome || '') + ': <b>' + rs2(x.pu) + '</b> (normal ' + rs2(x.med) + ')</div>'; }).join('') + (R.fora.length > 8 ? '<div style="font-size:10px;color:' + C.mut + '">… e mais ' + (R.fora.length - 8) + ' no PDF.</div>' : '') + '</div>';
    }
    return h;
  }

  window.gnCustoMerc = { periodos: periodos, carregar: carregar, preparar: preparar, comparar: comparar, serie: serie, foraDoPeriodo: foraDoPeriodo, montar: function (D, P, f) {
    var R = montar(D, P, f); R.fora.forEach(function (x) { x.nome = (D.itens[x.item] || {}).nome || String(x.item); }); return R;
  }, tela: tela, _cache: _cache, MIN_PCT_RS: MIN_PCT_RS };
})();
