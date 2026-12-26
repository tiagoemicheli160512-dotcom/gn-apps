/* ── CMV teórico × real (30/11/2026) ───────────────────────────────────────────────────
   "Com o lançamento a partir de segunda de tudo, vamos ter o CMV teórico e real. Só precisa
    onde vai aparecer essa visão do consumo por prato dos itens."
   Onde: Painel › 💰 DRE › 🍽️ CMV teórico (ao lado da DRE e das Fichas).
   A conta, sem inventar nada:
     · custo teórico de cada item vendido = quantidade lançada no Vendidos × custo de HOJE
       da ficha (gn-fichas.js: catálogo do Pedido, sub-ficha, ou abril marcado) × fator; ou,
       pra bebida, preço por unidade do catálogo × fator (dose, taça, barril → caneca);
     · CMV teórico % = custo teórico ÷ faturamento DOS MESMOS DIAS lançados (dia sem
       lançamento não entra nem no custo nem no faturamento — senão o teórico sai baixo);
     · CMV real % = o da DRE (digitado por mês); no período de meses inteiros, a média dos
       meses pesada pelo faturamento. Semana ou dia: o real só fecha no mês.
   Item sem custo (sem ficha, guarnição sem a porção, bebida fora do catálogo) NÃO vira
   zero escondido: conta à parte, em "Pendências", com a quantidade vendida.
   Começa com as vendas de 30/11/2026 (antes disso o lançamento só tinha carne, Coca e chopp).
   Maglia fora (não lança Vendidos). */
(function () {
  'use strict';
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
  var INICIO = '2026-11-30';

  function get(url, ctx) { return window.gnFetchJson(SB_URL + '/rest/v1/' + url, H, 'cmvteo:' + ctx, null, { gnJunto: true }); }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return v == null ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function brl0(v) { return v == null ? '—' : 'R$ ' + Math.round(v).toLocaleString('pt-BR'); }
  function pct(v) { return v == null ? '—' : v.toFixed(1).replace('.', ',') + '%'; }
  function qtdTxt(v) { return Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 3 : 1 }); }
  function nomeLoja(k) { var l = (window.GN_LOJAS || []).filter(function (x) { return x.userKey === k; })[0]; return (l && l.display) || k; }

  // Custo de UMA unidade vendida do item, hoje. null = sem custo (vai pra Pendências).
  function custoItem(c, d) {
    if (!c || !d) return null;
    var fator = num(c.custo_fator);
    if (c.ficha_num && fator != null && d.fichas[c.ficha_num]) {
      var r = window.gnFichas.custoFicha(d, c.ficha_num);
      // Ficha com custo zero (no caderno vinha #DIV/0!) não é prato de graça: é sem custo.
      if (!(r.total > 0)) return null;
      return { unit: r.total * fator, abril: r.antigo > 0, fonte: 'ficha', linhas: r.linhas, fator: fator };
    }
    if (c.custo_item_id && fator != null && d.cat[c.custo_item_id]) {
      var p = window.gnFichas.precoUnit(d.cat[c.custo_item_id]);
      if (p) return { unit: p.preco * fator, abril: false, fonte: 'catalogo', cat: d.cat[c.custo_item_id], base: p.base, fator: fator };
    }
    return null;
  }

  function isoDe(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function isoHoje() { return isoDe(new Date()); }

  // A conta inteira, sem tela (o teste chama direto).
  // e = { cad, rows (gn_vendidos_diario: loja, data, itens), d (gnFichas.carregar), lojas,
  //       ini, fim, fatDia: {loja: {iso: R$}}, real: {loja: {'AAAA-MM': pct}}, mesesInteiros }
  function calcular(e) {
    var cadPor = {}; (e.cad || []).forEach(function (c) { cadPor[c.id] = c; });
    var ini = e.ini < INICIO ? INICIO : e.ini, fim = e.fim;
    var porLoja = {}, pratos = {}, insumos = {}, semCusto = {};
    (e.lojas || []).forEach(function (l) { porLoja[l] = { loja: l, dias: {}, custo: 0, fat: 0, abril: 0, semCustoQtd: 0, real: null }; });
    var cache = {};
    var unit = function (id) { if (!(id in cache)) cache[id] = custoItem(cadPor[id], e.d); return cache[id]; };
    (e.rows || []).forEach(function (r) {
      var dia = String(r.data).slice(0, 10), L = porLoja[r.loja];
      if (!L || dia < ini || dia > fim) return;
      L.dias[dia] = true;
      Object.keys(r.itens || {}).forEach(function (id) {
        var it = r.itens[id] || {}, q = Number(it.q) || 0; if (!q) return;
        var c = cadPor[id] || { id: id, nome: it.nome, grupo: it.grupo }, u = unit(id);
        var P = pratos[id] = pratos[id] || { id: id, nome: c.nome || it.nome, grupo: c.grupo, categoria: c.categoria, qtd: 0, custo: 0, unit: u ? u.unit : null, c: c, abril: !!(u && u.abril), porLoja: {} };
        P.qtd += q; P.porLoja[r.loja] = (P.porLoja[r.loja] || 0) + q;
        if (!u) { L.semCustoQtd += q; semCusto[id] = c; return; }
        var v = u.unit * q; P.custo += v; L.custo += v; if (u.abril) L.abril += v;
        if (u.fonte === 'ficha') (u.linhas || []).forEach(function (ln) {
          if (ln.valor == null && ln.qtd == null) return;
          var k = String(ln.insumo || '').toUpperCase() + '|' + (ln.und || '');
          var I = insumos[k] = insumos[k] || { insumo: ln.insumo, und: ln.und || '', qtd: 0, custo: 0, pratos: {} };
          I.qtd += (ln.qtd || 0) * u.fator * q; I.custo += (ln.valor || 0) * u.fator * q; I.pratos[P.nome] = true;
        });
        else {
          var k2 = 'CAT:' + u.cat.item_id;
          var I2 = insumos[k2] = insumos[k2] || { insumo: u.cat.produto, und: u.base, qtd: 0, custo: 0, pratos: {} };
          I2.qtd += u.fator * q; I2.custo += v; I2.pratos[P.nome] = true;
        }
      });
    });
    // Faturamento só dos dias que a loja lançou; CMV real dos meses (pesado pelo faturamento).
    var rede = { custo: 0, fat: 0, abril: 0, semCustoQtd: 0, realPeso: 0, realSoma: 0, realOk: true, dias: 0, lojasCom: 0 };
    Object.keys(porLoja).forEach(function (l) {
      var L = porLoja[l], fd = (e.fatDia || {})[l] || {};
      Object.keys(L.dias).forEach(function (dia) { L.fat += Number(fd[dia]) || 0; });
      L.nDias = Object.keys(L.dias).length;
      L.teo = L.fat > 0 ? L.custo / L.fat * 100 : null;
      if (e.mesesInteiros) {
        var meses = {}; Object.keys(fd).forEach(function (dia) { if (dia >= e.ini && dia <= e.fim) { var m = dia.slice(0, 7); meses[m] = (meses[m] || 0) + (Number(fd[dia]) || 0); } });
        var soma = 0, peso = 0, ok = Object.keys(meses).length > 0;
        Object.keys(meses).forEach(function (m) { var p = num(((e.real || {})[l] || {})[m]); if (p == null) ok = false; else { soma += p * meses[m]; peso += meses[m]; } });
        L.real = ok && peso ? soma / peso : null;
        if (L.real != null) { rede.realSoma += soma; rede.realPeso += peso; } else if (L.nDias) rede.realOk = false;
      }
      L.dif = L.real != null && L.teo != null ? L.real - L.teo : null;
      rede.custo += L.custo; rede.fat += L.fat; rede.abril += L.abril; rede.semCustoQtd += L.semCustoQtd; rede.dias += L.nDias; if (L.nDias) rede.lojasCom++;
    });
    rede.teo = rede.fat > 0 ? rede.custo / rede.fat * 100 : null;
    rede.real = e.mesesInteiros && rede.realOk && rede.realPeso ? rede.realSoma / rede.realPeso : null;
    rede.dif = rede.real != null && rede.teo != null ? rede.real - rede.teo : null;
    var listaP = Object.keys(pratos).map(function (k) { var P = pratos[k]; P.preco = window.gnFichas.precoMedio ? window.gnFichas.precoMedio(P.c, fim, P.porLoja) : num(P.c.preco); delete P.c; P.cmv = P.unit != null && P.preco ? P.unit / P.preco * 100 : null; return P; })
      .sort(function (a, z) { return (z.custo - a.custo) || (z.qtd - a.qtd); });
    var listaI = Object.keys(insumos).map(function (k) { var I = insumos[k]; I.nPratos = Object.keys(I.pratos).length; return I; })
      .sort(function (a, z) { return z.custo - a.custo; });
    // 04/12/2026: item com custo mas SEM preço de venda (executivos, PFs) também é pendência —
    // sem o preço não tem CMV, e o campo de preço pra corrigir mora aqui.
    var pend = (e.cad || []).filter(function (c) { return (c.ativo || Object.keys(c.por_loja || {}).length > 0) && (c.grupo === 'cardapio' || c.grupo === 'bebida' || c.ficha_num || c.custo_item_id || c.custo_obs) && (!custoItem(c, e.d) || num(c.preco) == null || /^confirmar/.test(c.custo_obs || '')); })
      .map(function (c) { var u = custoItem(c, e.d); return { c: c, semCusto: !u, semPreco: !!u && num(c.preco) == null, vendido: (pratos[c.id] || {}).qtd || 0 }; })
      .sort(function (a, z) { return (z.vendido - a.vendido) || (Number(z.semCusto) - Number(a.semCusto)) || String(a.c.nome).localeCompare(z.c.nome); });
    // Dias que já deviam estar lançados, por loja: até ontem (o de hoje só é cobrado amanhã às 11h), sem os de loja
    // fechada, mais o que ela já lançou. Antes contava a semana inteira: "36 dias sem lançamento" numa quinta (25/12/2026).
    var hoje = e.hoje || isoHoje(), devidos = [];
    for (var dv = new Date(ini + 'T12:00:00'); dv <= new Date(fim + 'T12:00:00'); dv.setDate(dv.getDate() + 1)) { var di = isoDe(dv); if (di < hoje) devidos.push(di); }
    rede.diasEsp = 0;
    Object.keys(porLoja).forEach(function (l) {
      var L = porLoja[l], ds = devidos.filter(function (d) { return !L.dias[d] && !(window.gnLojaFechada && window.gnLojaFechada(d, l)); });
      L.diasEsp = L.nDias + ds.length; rede.diasEsp += L.diasEsp;
    });
    var dPer = 0; for (var dd = new Date(ini + 'T12:00:00'); dd <= new Date(fim + 'T12:00:00'); dd.setDate(dd.getDate() + 1)) dPer++;
    return { porLoja: porLoja, rede: rede, pratos: listaP, insumos: listaI, pend: pend, diasPeriodo: Math.max(0, dPer), ini: ini, fim: fim, antesDoInicio: fim < INICIO };
  }

  // ── Tela ────────────────────────────────────────────────────────────────────────────
  var C = { ok: 'var(--txt-green,#15803d)', warn: 'var(--txt-amber,#b45309)', bad: 'var(--txt-red,#b91c1c)', mut: 'var(--t3,#64748b)', t1: 'var(--t1,#111)', t2: 'var(--t2,#334155)', b1: 'var(--b1,rgba(0,0,0,.1))', fill: 'var(--fill-sutil,rgba(0,0,0,.04))' };
  var th = 'text-align:right;padding:5px 6px;font-size:10px;color:' + C.mut + ';font-weight:700;border-bottom:1px solid ' + C.b1 + ';white-space:nowrap';
  var td = 'text-align:right;padding:5px 6px;font-size:11.5px;border-bottom:1px solid ' + C.b1 + ';white-space:nowrap';
  var _est = new WeakMap();

  function carregar(opts) {
    var P = opts.periodo(), lojas = opts.lojas();
    var ini = P.ini < INICIO ? INICIO : P.ini;
    if (P.fim < INICIO) return Promise.resolve({ P: P, lojas: lojas, vazio: true });
    return Promise.all([
      get('gn_vendidos_itens?select=*&order=grupo.asc,ordem.asc,nome.asc', 'cadastro'),
      get('gn_vendidos_diario?data=gte.' + ini + '&data=lte.' + P.fim + '&select=loja,data,itens', 'diario'),
      window.gnFichas.carregar(),
      opts.faturamento(P.ini, P.fim),
      opts.cmvReal ? opts.cmvReal(lojas, P.meses || []) : Promise.resolve({}),
    ]).then(function (r) {
      if (!r[0] || !r[1] || !r[2] || r[2].erro || !r[3]) return { P: P, lojas: lojas, erro: true };
      return { P: P, lojas: lojas, cad: r[0], d: r[2], res: calcular({ cad: r[0], rows: r[1], d: r[2], lojas: lojas, ini: P.ini, fim: P.fim, fatDia: r[3], real: r[4] || {}, mesesInteiros: !!P.mesesInteiros }) };
    });
  }

  function render(el, opts) {
    var st = _est.get(el) || { escopo: 'REDE', vista: 'pratos', chave: null };
    st.opts = opts || st.opts; _est.set(el, st);
    var P = st.opts.periodo();
    if (st.dados && st.chave === P.ini + '|' + P.fim) { desenhar(el); return Promise.resolve(st.dados); }
    el.innerHTML = '<div style="padding:16px;text-align:center;font-size:12px;color:' + C.mut + '">Calculando o CMV teórico…</div>';
    return carregar(st.opts).then(function (dados) { st.dados = dados; st.chave = P.ini + '|' + P.fim; desenhar(el); return dados; })
      .catch(function (e) { window.gnLogError && window.gnLogError('cmvteo:render', e); st.dados = { P: P, erro: true }; desenhar(el); });
  }

  function kpi(rot, val, sub, cor) {
    return '<div style="flex:1 1 120px;min-width:0;background:' + C.fill + ';border-radius:10px;padding:8px 10px"><div style="font-size:9.5px;font-weight:800;color:' + C.mut + ';text-transform:uppercase;letter-spacing:.3px">' + rot + '</div>' +
      '<div style="font-size:17px;font-weight:800;color:' + (cor || C.t1) + ';margin-top:2px">' + val + '</div>' + (sub ? '<div style="font-size:10px;color:' + C.mut + ';margin-top:1px">' + sub + '</div>' : '') + '</div>';
  }
  function chip(on, attr, txt) {
    return '<button type="button" ' + attr + ' style="border:1px solid ' + (on ? 'var(--accent,#2563eb)' : C.b1) + ';background:' + (on ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (on ? '#fff' : C.t2) + ';border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">' + txt + '</button>';
  }

  function desenhar(el) {
    var st = _est.get(el), D = st.dados || {};
    var cab = '<div style="font-size:13px;font-weight:800;color:' + C.t1 + '">🍽️ CMV teórico × real</div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';margin:2px 0 8px;line-height:1.45">Teórico = o que foi lançado no Vendidos × o custo de hoje da ficha (ou do catálogo, nas bebidas), sobre o faturamento dos mesmos dias. Real = o CMV da DRE do mês. A diferença é o que saiu além das fichas: perda, porção maior, desvio, ou ficha errada.</div>';
    if (D.erro) { el.innerHTML = cab + '<div style="font-size:12px;color:' + C.bad + '">Não deu pra carregar agora. Troque de aba e volte.</div>'; return; }
    if (D.vazio || (D.res && D.res.antesDoInicio)) { el.innerHTML = cab + '<div style="background:' + C.fill + ';border-radius:10px;padding:10px 12px;font-size:12px;color:' + C.t2 + '">⏳ Começa com as vendas de <b>segunda, 30/11</b> — o primeiro lançamento com o cardápio inteiro é até <b>01/12 às 11h</b>. Escolha um período a partir daí.</div>'; return; }
    var R = D.res, lojas = D.lojas;
    var esc0 = st.escopo !== 'REDE' && R.porLoja[st.escopo] ? R.porLoja[st.escopo] : null, S = esc0 || R.rede;
    var nDias = esc0 ? esc0.nDias : R.rede.dias, diasEsp = S.diasEsp;
    var html = cab;
    html += '<div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:4px;margin-bottom:8px">' + chip(st.escopo === 'REDE', 'data-cmv-escopo="REDE"', 'Rede') +
      lojas.map(function (l) { return chip(st.escopo === l, 'data-cmv-escopo="' + esc(l) + '"', esc(nomeLoja(l))); }).join('') + '</div>';
    var realSub = D.P.mesesInteiros ? (S.real == null ? 'falta lançar na DRE' : 'DRE · ' + esc(D.P.label || '')) : 'fecha no mês (escolha Mês)';
    var dif = S.dif, difCor = dif == null ? C.t1 : (dif > 2 ? C.bad : dif > 0.5 ? C.warn : C.ok);
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">' +
      kpi('Custo teórico', brl0(S.custo), nDias + ' de ' + diasEsp + ' dia' + (diasEsp === 1 ? '' : 's') + ' lançado' + (nDias === 1 ? '' : 's')) +
      kpi('CMV teórico', pct(S.teo), 'sobre ' + brl0(S.fat) + ' dos dias lançados') +
      kpi('CMV real', pct(S.real), realSub) +
      kpi('Diferença', dif == null ? '—' : (dif > 0 ? '+' : '') + dif.toFixed(1).replace('.', ',') + ' pp', dif == null ? '' : '≈ ' + brl0(dif / 100 * S.fat) + ' no período', difCor) + '</div>';
    var avisos = [];
    if (nDias < diasEsp) avisos.push('⚠ ' + (diasEsp - nDias) + ' dia' + (diasEsp - nDias === 1 ? '' : 's') + ' sem lançamento — ficam fora do custo e do faturamento.');
    if (S.semCustoQtd) avisos.push('⚠ ' + qtdTxt(S.semCustoQtd) + ' unidade' + (S.semCustoQtd === 1 ? '' : 's') + ' vendida' + (S.semCustoQtd === 1 ? '' : 's') + ' sem custo (ver Pendências) — o teórico está abaixo do que seria.');
    if (S.abril > 0) avisos.push('ℹ️ ' + brl0(S.abril) + ' do custo ainda é preço de abril (ingrediente sem vínculo com o catálogo).');
    if (avisos.length) html += '<div style="font-size:10.5px;color:' + C.warn + ';line-height:1.5;margin-bottom:8px">' + avisos.join('<br>') + '</div>';
    var vistas = [['pratos', 'Por prato'], ['insumos', 'Consumo por insumo'], ['pend', 'Pendências' + (R.pend.length ? ' (' + R.pend.length + ')' : '')]];
    if (!esc0) vistas.unshift(['lojas', 'Por loja']);
    if (!vistas.some(function (v) { return v[0] === st.vista; })) st.vista = 'pratos';
    html += '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px">' + vistas.map(function (v) { return chip(st.vista === v[0], 'data-cmv-vista="' + v[0] + '"', v[1]); }).join('') + '</div>';
    html += '<div class="cmv-corpo">' + corpo(st, R, esc0) + '</div>';
    el.innerHTML = html;
    el.querySelectorAll('[data-cmv-escopo]').forEach(function (b) { b.onclick = function () { st.escopo = b.getAttribute('data-cmv-escopo'); desenhar(el); }; });
    el.querySelectorAll('[data-cmv-vista]').forEach(function (b) { b.onclick = function () { st.vista = b.getAttribute('data-cmv-vista'); desenhar(el); }; });
    el.querySelectorAll('[data-cmv-salvar]').forEach(function (b) { b.onclick = function () { salvarVinculo(el, b); }; });
  }

  // Relatório (08/12/2026): o que está na tela — rede ou a loja escolhida, no período do
  // Painel: os números, por loja, os itens que mais pesam, o consumo por insumo e as pendências.
  function relatorio(el) {
    var st = _est.get(el), D = st && st.dados;
    if (!D || D.erro || D.vazio || !D.res || D.res.antesDoInicio) return null;
    var R = D.res, L = st.escopo !== 'REDE' && R.porLoja[st.escopo] ? R.porLoja[st.escopo] : null, S = L || R.rede;
    var E = window.gnPdfEsc || esc, nome = L ? nomeLoja(L.loja) : 'Rede', per = (D.P && D.P.label) || (R.ini + ' a ' + R.fim);
    var tdp = 'padding:5px 7px;border-bottom:1px solid #eee;font-size:8.5pt;text-align:right;white-space:nowrap', tdl = tdp.replace('text-align:right', 'text-align:left') + ';white-space:normal';
    var nDias = L ? L.nDias : R.rede.dias, diasEsp = S.diasEsp;
    var difTxt = S.dif == null ? '—' : (S.dif > 0 ? '+' : '') + S.dif.toFixed(1).replace('.', ',') + ' pp';
    var ps = R.pratos.map(function (p) { if (!L) return p; var q = p.porLoja[L.loja] || 0; return q ? Object.assign({}, p, { qtd: q, custo: p.unit != null ? p.unit * q : 0 }) : null; }).filter(Boolean)
      .sort(function (a, z) { return (z.custo - a.custo) || (z.qtd - a.qtd); });
    var tot = ps.reduce(function (s0, p) { return s0 + p.custo; }, 0);
    var T = ['🍽️ *CMV teórico × real — ' + nome + '*', per, '',
      'Custo teórico: ' + brl0(S.custo) + ' (' + nDias + ' de ' + diasEsp + ' dias lançados)',
      'CMV teórico: ' + pct(S.teo) + ' sobre ' + brl0(S.fat),
      'CMV real: ' + pct(S.real) + (D.P && D.P.mesesInteiros ? '' : ' (fecha no mês)'),
      'Diferença: ' + difTxt + (S.dif == null ? '' : ' ≈ ' + brl0(S.dif / 100 * S.fat))];
    if (S.semCustoQtd) T.push('⚠ ' + qtdTxt(S.semCustoQtd) + ' vendido(s) sem custo — o teórico está abaixo do que seria.');
    if (!L) { T.push('', 'Por loja:'); Object.keys(R.porLoja).map(function (k) { return R.porLoja[k]; }).sort(function (a, z) { return (z.dif == null ? -99 : z.dif) - (a.dif == null ? -99 : a.dif) || ((z.teo || 0) - (a.teo || 0)); })
      .forEach(function (x) { T.push('  ' + nomeLoja(x.loja) + ': teórico ' + pct(x.teo) + ' · real ' + pct(x.real) + (x.dif == null ? '' : ' · dif. ' + (x.dif > 0 ? '+' : '') + x.dif.toFixed(1).replace('.', ',') + ' pp') + ' (' + x.nDias + '/' + x.diasEsp + ' dias)'); }); }
    if (ps.length) { T.push('', 'O que mais pesa no custo:'); ps.slice(0, 10).forEach(function (p, i) { T.push('  ' + (i + 1) + '. ' + p.nome + ' — ' + (p.unit == null ? 'sem custo' : brl0(p.custo)) + ' (' + qtdTxt(p.qtd) + ' vend.' + (p.cmv != null ? ', CMV ' + pct(p.cmv) : '') + ')'); }); }
    var pendV = R.pend.filter(function (x) { return x.vendido; });
    if (pendV.length) { T.push('', 'Pendências vendidas (' + pendV.length + '):'); T.push('  ' + pendV.slice(0, 12).map(function (x) { return x.c.nome + ' (' + qtdTxt(x.vendido) + ')'; }).join(' · ')); }
    var cor = function (v) { return v == null ? '#1A1D23' : v > 2 ? '#b91c1c' : v > 0.5 ? '#b45309' : '#15803d'; };
    var html = '';
    if (!L) html += '<h2 class="sec">Por loja</h2><table><thead><tr><th style="text-align:left">Loja</th><th>Dias</th><th>Custo teórico</th><th>Faturamento</th><th>Teórico</th><th>Real</th><th>Dif.</th></tr></thead><tbody>' +
      Object.keys(R.porLoja).map(function (k) { return R.porLoja[k]; }).sort(function (a, z) { return (z.dif == null ? -99 : z.dif) - (a.dif == null ? -99 : a.dif) || ((z.teo || 0) - (a.teo || 0)); })
        .map(function (x) { return '<tr><td style="' + tdl + ';font-weight:700">' + E(nomeLoja(x.loja)) + '</td><td style="' + tdp + '">' + x.nDias + '/' + x.diasEsp + '</td><td style="' + tdp + '">' + brl0(x.custo) + '</td><td style="' + tdp + '">' + brl0(x.fat) + '</td><td style="' + tdp + '">' + pct(x.teo) + '</td><td style="' + tdp + '">' + pct(x.real) + '</td><td style="' + tdp + ';font-weight:700;color:' + cor(x.dif) + '">' + (x.dif == null ? '—' : (x.dif > 0 ? '+' : '') + x.dif.toFixed(1).replace('.', ',') + ' pp') + '</td></tr>'; }).join('') + '</tbody></table>';
    if (ps.length) html += '<h2 class="sec">Por item — do que mais pesa no custo</h2><table><thead><tr><th style="text-align:left">Item</th><th>Qtd</th><th>Custo un.</th><th>Custo total</th><th>% do custo</th><th>CMV item</th></tr></thead><tbody>' +
      ps.slice(0, 60).map(function (p) { return '<tr><td style="' + tdl + '">' + E(p.nome) + (p.unit == null ? ' <span style="color:#b91c1c">sem custo</span>' : p.abril ? ' <span style="color:#b45309">parte abril</span>' : '') + '</td><td style="' + tdp + '">' + qtdTxt(p.qtd) + '</td><td style="' + tdp + '">' + brl(p.unit) + '</td><td style="' + tdp + ';font-weight:700">' + (p.unit == null ? '—' : brl0(p.custo)) + '</td><td style="' + tdp + '">' + (tot && p.unit != null ? pct(p.custo / tot * 100) : '—') + '</td><td style="' + tdp + ';color:' + (p.cmv > 35 ? '#b91c1c' : '#1A1D23') + '">' + pct(p.cmv) + '</td></tr>'; }).join('') + '</tbody></table>' + (ps.length > 60 ? '<div class="det">… e mais ' + (ps.length - 60) + ' itens.</div>' : '');
    if (!L && R.insumos.length) html += '<h2 class="sec">Consumo teórico por insumo (os 30 de maior custo)</h2><table><thead><tr><th style="text-align:left">Insumo</th><th>Consumo</th><th>Custo</th><th>Itens</th></tr></thead><tbody>' +
      R.insumos.slice(0, 30).map(function (i) { return '<tr><td style="' + tdl + '">' + E(i.insumo) + '</td><td style="' + tdp + '">' + qtdTxt(i.qtd) + ' ' + E(String(i.und || '').toLowerCase()) + '</td><td style="' + tdp + ';font-weight:700">' + brl0(i.custo) + '</td><td style="' + tdp + '">' + i.nPratos + '</td></tr>'; }).join('') + '</tbody></table>';
    if (R.pend.length) html += '<h2 class="sec">Pendências (' + R.pend.length + ')</h2><div class="det">' + R.pend.slice(0, 40).map(function (x) { return E(x.c.nome) + (x.vendido ? ' (' + qtdTxt(x.vendido) + ' vend.)' : '') + ' — ' + (x.semCusto ? 'sem custo' : x.semPreco ? 'sem preço' : 'conferir'); }).join(' · ') + (R.pend.length > 40 ? ' … e mais ' + (R.pend.length - 40) : '') + '</div>';
    html += '<div class="det">Teórico = vendido no Vendidos × custo de hoje da ficha (ou do catálogo, nas bebidas) ÷ faturamento dos mesmos dias. Real = CMV da DRE do mês. Dia sem lançamento fica fora do custo e do faturamento.</div>';
    return { titulo: 'CMV teórico × real — ' + nome, tituloDoc: 'CMV teórico — ' + nome + ' — ' + per, subtitulo: per + ' · gerado em ' + (window.gnPdfAgora ? window.gnPdfAgora() : ''), texto: T.join('\n'), html: html,
      kpis: [{ label: 'CMV teórico', valor: pct(S.teo), sub: brl0(S.custo) + ' de custo' }, { label: 'CMV real', valor: pct(S.real), sub: D.P && D.P.mesesInteiros ? 'DRE' : 'fecha no mês' }, { label: 'Diferença', valor: difTxt, sub: nDias + ' de ' + diasEsp + ' dias lançados' }] };
  }

  function corpo(st, R, L) {
    var wrap = function (t) { return '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%">' + t + '</table></div>'; };
    if (st.vista === 'lojas') {
      var ls = Object.keys(R.porLoja).map(function (k) { return R.porLoja[k]; }).sort(function (a, z) { return (z.dif == null ? -99 : z.dif) - (a.dif == null ? -99 : a.dif) || ((z.teo || 0) - (a.teo || 0)); });
      return wrap('<tr><th style="' + th + ';text-align:left">Loja</th><th style="' + th + '">Dias</th><th style="' + th + '">Custo teórico</th><th style="' + th + '">Teórico</th><th style="' + th + '">Real</th><th style="' + th + '">Dif.</th></tr>' +
        ls.map(function (x) {
          var cor = x.dif == null ? C.t1 : x.dif > 2 ? C.bad : x.dif > 0.5 ? C.warn : C.ok;
          return '<tr><td style="' + td + ';text-align:left;font-weight:700">' + esc(nomeLoja(x.loja)) + '</td><td style="' + td + ';color:' + (x.nDias < x.diasEsp ? C.warn : C.t2) + '">' + x.nDias + '/' + x.diasEsp + '</td><td style="' + td + '">' + brl0(x.custo) + '</td><td style="' + td + '">' + pct(x.teo) + '</td><td style="' + td + '">' + pct(x.real) + '</td><td style="' + td + ';font-weight:800;color:' + cor + '">' + (x.dif == null ? '—' : (x.dif > 0 ? '+' : '') + x.dif.toFixed(1).replace('.', ',')) + '</td></tr>';
        }).join(''));
    }
    if (st.vista === 'pratos') {
      var ps = R.pratos.map(function (p) { if (!L) return p; var q = p.porLoja[L.loja] || 0; return q ? Object.assign({}, p, { qtd: q, custo: p.unit != null ? p.unit * q : 0 }) : null; }).filter(Boolean)
        .sort(function (a, z) { return (z.custo - a.custo) || (z.qtd - a.qtd); });
      if (!ps.length) return '<div style="font-size:12px;color:' + C.mut + '">Nada lançado no período.</div>';
      var tot = ps.reduce(function (s, p) { return s + p.custo; }, 0);
      return '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:4px">Do que mais pesa no custo pro que menos. CMV do item = custo da ficha ÷ preço do cardápio.</div>' +
        wrap('<tr><th style="' + th + ';text-align:left">Item</th><th style="' + th + '">Qtd</th><th style="' + th + '">Custo un.</th><th style="' + th + '">Custo total</th><th style="' + th + '">% do custo</th><th style="' + th + '">CMV item</th></tr>' +
        ps.map(function (p) {
          var cor = p.cmv == null ? C.t1 : p.cmv > 35 ? C.bad : p.cmv > 30 ? C.warn : C.ok;
          return '<tr><td style="' + td + ';text-align:left;white-space:normal;min-width:140px"><b>' + esc(p.nome) + '</b>' + (p.unit == null ? ' <span style="color:' + C.bad + ';font-size:10px">sem custo</span>' : p.abril ? ' <span style="color:' + C.warn + ';font-size:10px">parte abril</span>' : '') + '</td>' +
            '<td style="' + td + '">' + qtdTxt(p.qtd) + '</td><td style="' + td + '">' + brl(p.unit) + '</td><td style="' + td + ';font-weight:700">' + (p.unit == null ? '—' : brl0(p.custo)) + '</td><td style="' + td + '">' + (tot && p.unit != null ? pct(p.custo / tot * 100) : '—') + '</td><td style="' + td + ';font-weight:800;color:' + cor + '">' + pct(p.cmv) + '</td></tr>';
        }).join(''));
    }
    if (st.vista === 'insumos') {
      if (L) return '<div style="font-size:12px;color:' + C.mut + '">O consumo por insumo é da rede — escolha <b>Rede</b>.</div>';
      if (!R.insumos.length) return '<div style="font-size:12px;color:' + C.mut + '">Nada lançado no período.</div>';
      return '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:4px">Quanto de cada insumo as vendas lançadas consumiram, pelas fichas (sub-fichas de produção aparecem como uma linha — "base do risoto", "arroz"…). Bom pra bater com o que a Compras entregou.</div>' +
        wrap('<tr><th style="' + th + ';text-align:left">Insumo</th><th style="' + th + '">Consumo teórico</th><th style="' + th + '">Custo</th><th style="' + th + '">Em quantos itens</th></tr>' +
        R.insumos.map(function (i) {
          return '<tr><td style="' + td + ';text-align:left;white-space:normal;min-width:140px">' + esc(i.insumo) + '</td><td style="' + td + '">' + qtdTxt(i.qtd) + ' ' + esc(String(i.und || '').toLowerCase()) + '</td><td style="' + td + ';font-weight:700">' + brl0(i.custo) + '</td><td style="' + td + '">' + i.nPratos + '</td></tr>';
        }).join(''));
    }
    // Pendências
    if (!R.pend.length) return '<div style="font-size:12px;color:' + C.ok + '">✓ Todo item do lançamento tem custo.</div>';
    var pode = st.opts.podeEditar && st.opts.podeEditar();
    return '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">Itens sem custo (não entram no teórico) e ligações a conferir. Os vendidos no período primeiro. ' +
      (pode ? 'Ficha = número da ficha técnica; catálogo = item do Pedido; fator = quanto do item vai em 1 vendido (guarnição: porção ÷ rendimento do lote; dose 50 ml de 700 ml = 0,0714).' : 'Só o mestre corrige.') + '</div>' +
      R.pend.map(function (x) {
        var c = x.c;
        var ed = pode ? '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;align-items:center">' +
          '<label style="font-size:10px;color:' + C.mut + '">ficha <input class="cmv-f" value="' + esc(c.ficha_num || '') + '" inputmode="numeric" style="width:52px"></label>' +
          '<label style="font-size:10px;color:' + C.mut + '">catálogo <input class="cmv-c" value="' + esc(c.custo_item_id || '') + '" inputmode="numeric" style="width:52px"></label>' +
          '<label style="font-size:10px;color:' + C.mut + '">fator <input class="cmv-x" value="' + esc(c.custo_fator == null ? '' : String(c.custo_fator).replace('.', ',')) + '" inputmode="decimal" style="width:62px"></label>' +
          '<label style="font-size:10px;color:' + C.mut + '">preço <input class="cmv-p" value="' + esc(c.preco == null ? '' : String(c.preco).replace('.', ',')) + '" inputmode="decimal" style="width:62px"></label>' +
          '<button type="button" data-cmv-salvar="' + esc(c.id) + '" style="border:0;background:var(--accent,#2563eb);color:#fff;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer">Salvar</button></div>' : '';
        return '<div class="cmv-pend" data-id="' + esc(c.id) + '" style="border-top:1px solid ' + C.b1 + ';padding:7px 0">' +
          '<div style="font-size:12px;font-weight:700;color:' + C.t1 + '">' + esc(c.nome) + (x.vendido ? ' <span style="font-weight:600;color:' + C.t2 + '">· ' + qtdTxt(x.vendido) + ' vendido' + (x.vendido === 1 ? '' : 's') + '</span>' : '') + '</div>' +
          '<div style="font-size:10.5px;color:' + (x.semCusto ? C.bad : C.warn) + '">' + (x.semCusto ? 'Sem custo' : x.semPreco ? 'Sem preço de venda — sem ele não tem CMV' : 'Conferir') + (c.custo_obs ? ' — ' + esc(String(c.custo_obs).replace(/^(confirmar|sem custo|sem ficha)(: )?/, '')) : x.semCusto && c.ficha_num ? ' — a ficha ' + String(c.ficha_num).padStart(3, '0') + ' está com custo zero: confira os ingredientes dela em Fichas' : '') + '</div>' + ed + '</div>';
      }).join('');
  }

  function salvarVinculo(el, btn) {
    var st = _est.get(el), id = btn.getAttribute('data-cmv-salvar'), box = btn.closest('.cmv-pend');
    var v = function (cls) { return num(box.querySelector(cls).value); };
    var corpo = { ficha_num: v('.cmv-f'), custo_item_id: v('.cmv-c'), custo_fator: v('.cmv-x'), preco: v('.cmv-p'), custo_obs: null,
      atualizado_por: (st.opts.quem && st.opts.quem()) || null, atualizado_em: new Date().toISOString() };
    if (corpo.ficha_num == null && corpo.custo_item_id == null) { alert('Informe a ficha ou o item do catálogo.'); return; }
    if (corpo.custo_fator == null || corpo.custo_fator <= 0) { alert('Informe o fator (quanto do item vai em 1 vendido; prato inteiro = 1).'); return; }
    btn.disabled = true; btn.textContent = 'Salvando…';
    fetch(SB_URL + '/rest/v1/gn_vendidos_itens?id=eq.' + encodeURIComponent(id), { method: 'PATCH',
      headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, H), body: JSON.stringify(corpo) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); st.dados = null; return render(el, st.opts); })
      .catch(function (e) { window.gnLogError && window.gnLogError('cmvteo:salvar', e); btn.disabled = false; btn.textContent = 'Salvar'; alert('Não gravou (conexão). Tente de novo.'); });
  }

  window.gnCmvTeorico = { INICIO: INICIO, relatorio: relatorio, calcular: calcular, custoItem: custoItem, render: render, recarregar: function (el) { var st = _est.get(el); if (st) { st.dados = null; return render(el, st.opts); } } };
})();
