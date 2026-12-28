/* ── Custo e CMV por item (04/12/2026) ────────────────────────────────────────────────
   "Dentro dos pratos da nossa ficha, pelo valor que pagamos no produto atualmente, que puxamos
    direto do cadastro do catálogo, tem como fazer um relatório do custo dos pratos e bebidas,
    com indicação de piores e melhores?" … "Poderia ter esse painel no Painel de Gestão."
   Onde: Painel › 💰 DRE › 🏷️ Custo e CMV.
   A conta é a MESMA do CMV teórico (gnCmvTeorico.custoItem): custo de hoje de 1 unidade
   vendida = ficha × preço atual do catálogo × fator, ou, na revenda, preço do catálogo ×
   fator. CMV do item = esse custo ÷ preço de venda do cadastro do Vendidos. Muda sozinho
   quando o catálogo é atualizado — nada aqui guarda custo.
   O período do Painel só entra no PESO: quanto vendeu (ponderar o CMV do grupo e achar
   onde o custo acima do ideal mais pesa em R$). O ranking em si não depende de venda.
   Nada vira zero escondido: item sem custo, sem preço ou cortesia fica à parte, nomeado.
   Maglia fora (não lança Vendidos), como no CMV teórico. */
(function () {
  'use strict';
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
  var INICIO = '2026-11-30';          // primeiro dia com o cardápio inteiro lançado no Vendidos
  var ALTO = 35, MOSTRA = 15;                      // acima disso o item é destacado
  var GRUPOS = [['prato', 'Pratos'], ['drink', 'Drinks e sucos'], ['revenda', 'Revenda']];

  function get(url, ctx) { return window.gnFetchJson(SB_URL + '/rest/v1/' + url, H, 'custo:' + ctx, null, { gnJunto: true }); }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return v == null ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function brl0(v) { return v == null ? '—' : 'R$ ' + Math.round(v).toLocaleString('pt-BR'); }
  function pct(v) { return v == null ? '—' : v.toFixed(1).replace('.', ',') + '%'; }
  function ideal() { return (window.gnFichas && window.gnFichas.CMV_IDEAL) || 29; }
  // Prato = cozinha (prato do dia a dia e cardápio). Bebida com ficha = drink/suco feito na
  // casa; bebida ligada direto ao catálogo (lata, long neck, chopp, dose) = revenda.
  function grupoDe(c, u) {
    if (c.grupo === 'prato' || c.grupo === 'cardapio') return 'prato';
    return (u ? u.fonte === 'ficha' : !!c.ficha_num) ? 'drink' : 'revenda';
  }

  // A conta inteira, sem tela (o teste chama direto).
  // e = { cad (gn_vendidos_itens), rows (gn_vendidos_diario), d (gnFichas.carregar), lojas, ini, fim }
  function calcular(e) {
    var IDEAL = ideal(), lojas = {}, q = {}, qLoja = {}, venda = {}, cadPor = {};
    (e.lojas || []).forEach(function (l) { lojas[l] = 1; });
    (e.cad || []).forEach(function (c) { cadPor[c.id] = c; });
    var ini = e.ini < INICIO ? INICIO : e.ini;
    // Venda de cada dia com o preço DAQUELE dia (cardápio novo, 17/12/2026: preco_hist).
    var precoEm = function (c, iso, loja) { return window.gnFichas && window.gnFichas.precoEm ? window.gnFichas.precoEm(c, iso, loja) : num(c.preco); };
    var precoFim = function (c) { return window.gnFichas && window.gnFichas.precoMedio ? window.gnFichas.precoMedio(c, e.fim, qLoja[c.id]) : precoEm(c, e.fim); };
    (e.rows || []).forEach(function (r) {
      if (!lojas[r.loja] || r.data < ini || r.data > e.fim) return;
      Object.keys(r.itens || {}).forEach(function (id) {
        var n = Number((r.itens[id] || {}).q) || 0; if (!n) return;
        q[id] = (q[id] || 0) + n; (qLoja[id] = qLoja[id] || {})[r.loja] = (qLoja[id][r.loja] || 0) + n;
        var p = cadPor[id] ? precoEm(cadPor[id], String(r.data).slice(0, 10), r.loja) : null;
        if (p != null) venda[id] = (venda[id] || 0) + p * n;
      });
    });
    var R = { itens: [], semPreco: [], semCusto: [], cortesia: [], grupos: {}, comVenda: e.fim >= INICIO };
    (e.cad || []).forEach(function (c) {
      // Item que saiu do cardápio (ativo=false com `ate`) continua no período em que vendia.
      // Prato novo que só parte das lojas já tem (por_loja) entra também.
      if (c.ativo === false && !(c.ate && String(c.ate).slice(0, 10) >= ini) && !Object.keys(c.por_loja || {}).length) return;
      var u = window.gnCmvTeorico.custoItem(c, e.d), preco = precoFim(c), x = { id: c.id, nome: c.nome, g: grupoDe(c, u), q: q[c.id] || 0, preco: preco };
      if (!u) { R.semCusto.push(x); return; }
      x.unit = u.unit;
      if (preco == null) { R.semPreco.push(x); return; }
      if (preco < 1) { R.cortesia.push(x); return; }      // cortesia lançada a R$ 0,01
      x.cmv = u.unit / preco * 100;
      x.venda = venda[c.id] != null ? venda[c.id] : preco * x.q;
      x.acima = u.unit * x.q - IDEAL / 100 * x.venda;      // R$ além do ideal no período
      // Custo parcial: parte ainda é preço de abril ou tem ingrediente sem preço nenhum.
      x.parcial = !!u.abril || (u.linhas || []).some(function (l) { return l.fonte === 'sem'; });
      x.top = (u.linhas || []).filter(function (l) { return l.valor > 0; }).sort(function (a, z) { return z.valor - a.valor; }).slice(0, 3)
        .map(function (l) { return { insumo: l.insumo, valor: l.valor * (u.fator || 1) }; });
      if (u.fonte === 'catalogo' && u.cat) x.top = [{ insumo: u.cat.produto, valor: u.unit }];
      R.itens.push(x);
    });
    GRUPOS.concat([['geral', 'Geral']]).forEach(function (gr) {
      var L = R.itens.filter(function (x) { return gr[0] === 'geral' || x.g === gr[0]; });
      var custo = L.reduce(function (s, x) { return s + x.unit * x.q; }, 0), venda = L.reduce(function (s, x) { return s + x.venda; }, 0);
      R.grupos[gr[0]] = { n: L.length, altos: L.filter(function (x) { return x.cmv > ALTO; }).length, venda: venda, cmv: venda > 0 ? custo / venda * 100 : null };
    });
    var porQ = function (a, z) { return (z.q - a.q) || String(a.nome).localeCompare(z.nome); };
    R.semPreco.sort(porQ); R.semCusto.sort(porQ); R.cortesia.sort(porQ);
    return R;
  }

  // ── Tela ────────────────────────────────────────────────────────────────────────────
  var C = { ok: 'var(--txt-green,#15803d)', warn: 'var(--txt-amber,#b45309)', bad: 'var(--txt-red,#b91c1c)', mut: 'var(--t3,#64748b)', t1: 'var(--t1,#111)', t2: 'var(--t2,#334155)', b1: 'var(--b1,rgba(0,0,0,.1))', fill: 'var(--fill-sutil,rgba(0,0,0,.04))', bar: '#93c5fd', hot: '#f97316' };
  var _est = new WeakMap();

  function carregar(opts) {
    var P = opts.periodo(), lojas = opts.lojas();
    var ini = P.ini < INICIO ? INICIO : P.ini, comVenda = P.fim >= INICIO;
    return Promise.all([
      get('gn_vendidos_itens?select=*&order=grupo.asc,ordem.asc,nome.asc', 'cadastro'),
      comVenda ? get('gn_vendidos_diario?data=gte.' + ini + '&data=lte.' + P.fim + '&select=loja,data,itens', 'diario') : Promise.resolve([]),
      window.gnFichas.carregar(),
    ]).then(function (r) {
      if (!r[0] || !r[1] || !r[2] || r[2].erro) return { P: P, erro: true };
      return { P: P, res: calcular({ cad: r[0], rows: r[1], d: r[2], lojas: lojas, ini: P.ini, fim: P.fim }) };
    });
  }

  // Alerta do Painel › ⚠ Atenção (04/12/2026): prato ou drink (revenda não) com CMV acima de
  // ALTO que vendeu nos últimos JANELA dias. Janela fixa, não o período do Painel: no "Dia"
  // de manhã cedo nada vendeu ainda e o alerta sumiria sem o problema ter sumido.
  var JANELA = 28;
  function isoLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function acimaDoLimite(res) {
    return res.itens.filter(function (x) { return x.g !== 'revenda' && x.cmv > ALTO && x.q > 0; })
      .sort(function (a, z) { return (z.acima - a.acima) || (z.cmv - a.cmv); });
  }
  function carregarAlertas(lojas, hoje) {
    var fim = hoje || new Date(), i = new Date(fim.getTime()); i.setDate(i.getDate() - (JANELA - 1));
    var P = { ini: isoLocal(i), fim: isoLocal(fim) };
    if (P.ini < INICIO) P.ini = INICIO;
    if (P.fim < INICIO) return Promise.resolve({ ini: P.ini, fim: P.fim, itens: [] });
    return carregar({ periodo: function () { return P; }, lojas: function () { return lojas; } })
      .then(function (r) { return r.erro ? null : { ini: P.ini, fim: P.fim, itens: acimaDoLimite(r.res) }; });
  }

  function render(el, opts) {
    var st = _est.get(el) || { g: 'prato', ordem: 'pior', chave: null };
    st.opts = opts || st.opts; _est.set(el, st);
    var P = st.opts.periodo();
    if (st.dados && st.chave === P.ini + '|' + P.fim) { desenhar(el); return Promise.resolve(st.dados); }
    el.innerHTML = '<div style="padding:16px;text-align:center;font-size:12px;color:' + C.mut + '">Calculando o custo de cada item…</div>';
    return carregar(st.opts).then(function (dados) { st.dados = dados; st.chave = P.ini + '|' + P.fim; desenhar(el); return dados; })
      .catch(function (e) { window.gnLogError && window.gnLogError('custo:render', e); st.dados = { P: P, erro: true }; desenhar(el); });
  }

  function chip(on, attr, txt) {
    return '<button type="button" ' + attr + ' style="border:1px solid ' + (on ? 'var(--accent,#2563eb)' : C.b1) + ';background:' + (on ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (on ? '#fff' : C.t2) + ';border-radius:999px;padding:5px 11px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">' + txt + '</button>';
  }
  function kpi(rot, G, comVenda) {
    var cor = G.cmv == null ? C.t1 : G.cmv > ALTO ? C.bad : G.cmv > ideal() ? C.warn : C.ok;
    return '<div class="cu-kpi" style="flex:1 1 120px;min-width:0;background:' + C.fill + ';border-radius:10px;padding:8px 10px"><div style="font-size:10px;font-weight:700;color:' + C.mut + '">' + rot + '</div>' +
      '<div style="font-size:18px;font-weight:800;color:' + cor + ';margin-top:2px;white-space:nowrap">' + (comVenda ? pct(G.cmv) : '—') + '</div>' +
      '<div style="font-size:10px;color:' + C.mut + ';margin-top:1px">' + G.altos + ' de ' + G.n + ' acima de ' + ALTO + '%</div></div>';
  }
  function linha(x, IDEAL) {
    var MAX = 70, w = Math.min(x.cmv, MAX) / MAX * 100, alto = x.cmv > ALTO;
    return '<div class="cu-item" data-id="' + esc(x.id) + '" style="padding:8px 0;border-bottom:1px solid ' + C.b1 + '">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><div style="font-size:12px;font-weight:700;color:' + C.t1 + ';min-width:0;overflow-wrap:anywhere">' + esc(x.nome) +
      (x.parcial ? ' <span title="parte do custo é preço de abril ou tem ingrediente sem preço" style="font-size:10px;font-weight:700;color:' + C.warn + '">⚠ custo parcial</span>' : '') + '</div>' +
      '<div class="cu-cmv" style="font-size:13px;font-weight:800;white-space:nowrap;color:' + (alto ? C.bad : C.t1) + '">' + pct(x.cmv) + '</div></div>' +
      '<div style="position:relative;height:8px;background:' + C.fill + ';border-radius:3px;margin:5px 0 4px"><div style="position:absolute;left:0;top:0;bottom:0;width:' + w.toFixed(1) + '%;border-radius:3px;background:' + (alto ? C.hot : C.bar) + '"></div>' +
      '<div title="ideal ' + IDEAL + '%" style="position:absolute;top:-3px;bottom:-3px;width:2px;left:' + (IDEAL / MAX * 100).toFixed(1) + '%;background:' + C.t1 + '"></div></div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';display:flex;flex-wrap:wrap;gap:1px 10px"><span style="white-space:nowrap">custo ' + brl(x.unit) + '</span><span style="white-space:nowrap">preço ' + brl(x.preco) + '</span><span style="white-space:nowrap">' + x.q + ' vendido' + (x.q === 1 ? '' : 's') + '</span>' +
      (x.top.length ? '<span>' + x.top.map(function (t) { return esc(String(t.insumo).toLowerCase()) + ' ' + brl(t.valor); }).join(' · ') + '</span>' : '') + '</div></div>';
  }
  function mini(tit, sub, lista, val, det) {
    return '<div class="cu-bloco" style="background:' + C.fill + ';border-radius:10px;padding:10px 12px;margin-bottom:10px"><div style="font-size:12px;font-weight:800;color:' + C.t1 + '">' + tit + '</div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';margin:1px 0 4px;line-height:1.4">' + sub + '</div>' +
      (lista.length ? lista.map(function (x) {
        return '<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-top:1px solid ' + C.b1 + '"><div style="min-width:0"><div style="font-size:11.5px;font-weight:700;color:' + C.t1 + ';overflow-wrap:anywhere">' + esc(x.nome) + '</div><div style="font-size:10px;color:' + C.mut + '">' + det(x) + '</div></div>' +
          '<div style="font-size:12px;font-weight:800;white-space:nowrap;color:' + C.t1 + '">' + val(x) + '</div></div>';
      }).join('') : '<div style="font-size:11px;color:' + C.mut + '">Nada no período.</div>') + '</div>';
  }

  // Relatório (08/12/2026): CMV de cada grupo, onde o custo mais pesa, piores, melhores e o
  // ranking inteiro (todos os grupos), no período do Painel.
  function relatorio(el) {
    var st = _est.get(el), D = st && st.dados;
    if (!D || D.erro || !D.res) return null;
    var R = D.res, G = R.grupos, IDEAL = ideal(), E = window.gnPdfEsc || esc, per = (D.P && D.P.label) || '';
    var tdp = 'padding:5px 7px;border-bottom:1px solid #eee;font-size:8.5pt;text-align:right;white-space:nowrap', tdl = tdp.replace('text-align:right', 'text-align:left') + ';white-space:normal';
    var cozinha = R.itens.filter(function (x) { return x.g !== 'revenda'; });
    var minQ = cozinha.some(function (x) { return x.q >= 10; }) ? 10 : 1;
    var peso = R.itens.filter(function (x) { return x.acima > 0; }).sort(function (a, z) { return z.acima - a.acima; }).slice(0, 10);
    var piores = cozinha.slice().sort(function (a, z) { return z.cmv - a.cmv; }).slice(0, 10);
    var melhores = cozinha.filter(function (x) { return x.q >= minQ; }).sort(function (a, z) { return a.cmv - z.cmv; }).slice(0, 10);
    var gTxt = function (k) { return R.comVenda ? pct(G[k].cmv) : '—'; };
    var T = ['🏷️ *Custo e CMV por item*', per + ' · ideal ' + IDEAL + '%', '',
      'CMV geral: ' + gTxt('geral') + ' · ' + GRUPOS.map(function (g) { return g[1] + ' ' + gTxt(g[0]); }).join(' · '),
      G.geral.altos + ' de ' + G.geral.n + ' itens acima de ' + ALTO + '%'];
    if (peso.length) { T.push('', 'Onde o custo mais pesa (R$ além do ideal):'); peso.forEach(function (x, i) { T.push('  ' + (i + 1) + '. ' + x.nome + ' — ' + brl0(x.acima) + ' (CMV ' + pct(x.cmv) + ', ' + x.q + ' vend.)'); }); }
    if (piores.length) { T.push('', 'Piores pratos e drinks:'); piores.forEach(function (x, i) { T.push('  ' + (i + 1) + '. ' + x.nome + ' — ' + pct(x.cmv) + ' (custo ' + brl(x.unit) + ', preço ' + brl(x.preco) + ')'); }); }
    if (melhores.length) { T.push('', 'Melhores que vendem:'); melhores.forEach(function (x, i) { T.push('  ' + (i + 1) + '. ' + x.nome + ' — ' + pct(x.cmv)); }); }
    if (R.semPreco.length || R.semCusto.length) T.push('', 'Fora do ranking: ' + R.semPreco.length + ' sem preço de venda, ' + R.semCusto.length + ' sem custo.');
    var tab = function (tit, arr, extra) {
      return arr.length ? '<h2 class="sec">' + tit + '</h2><table><thead><tr><th style="text-align:left">#</th><th style="text-align:left">Item</th><th>Custo</th><th>Preço</th><th>CMV</th><th>Vendidos</th>' + (extra ? '<th>Além do ideal</th>' : '') + '</tr></thead><tbody>' +
        arr.map(function (x, i) { return '<tr><td style="' + tdl + '">' + (i + 1) + '</td><td style="' + tdl + '">' + E(x.nome) + (x.parcial ? ' <span style="color:#b45309">⚠ parcial</span>' : '') + '</td><td style="' + tdp + '">' + brl(x.unit) + '</td><td style="' + tdp + '">' + brl(x.preco) + '</td><td style="' + tdp + ';font-weight:700;color:' + (x.cmv > ALTO ? '#b91c1c' : '#1A1D23') + '">' + pct(x.cmv) + '</td><td style="' + tdp + '">' + x.q + '</td>' + (extra ? '<td style="' + tdp + '">' + (x.acima > 0 ? brl0(x.acima) : '—') + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table>' : '';
    };
    var html = '<h2 class="sec">CMV por grupo (pesado pelo que vendeu)</h2><table><thead><tr><th style="text-align:left">Grupo</th><th>Itens</th><th>Acima de ' + ALTO + '%</th><th>Venda</th><th>CMV</th></tr></thead><tbody>' +
      GRUPOS.concat([['geral', 'Geral']]).map(function (g) { var x = G[g[0]]; return '<tr><td style="' + tdl + ';font-weight:700">' + g[1] + '</td><td style="' + tdp + '">' + x.n + '</td><td style="' + tdp + '">' + x.altos + '</td><td style="' + tdp + '">' + (R.comVenda ? brl0(x.venda) : '—') + '</td><td style="' + tdp + ';font-weight:700">' + (R.comVenda ? pct(x.cmv) : '—') + '</td></tr>'; }).join('') + '</tbody></table>';
    html += tab('Onde o custo mais pesa', peso, true) + tab('Piores pratos e drinks', piores) + tab('Melhores que vendem', melhores);
    GRUPOS.forEach(function (g) { html += tab('Ranking — ' + g[1] + ' (pior CMV primeiro)', R.itens.filter(function (x) { return x.g === g[0]; }).sort(function (a, z) { return z.cmv - a.cmv; }), true); });
    if (R.semPreco.length || R.semCusto.length) html += '<h2 class="sec">Fora do ranking</h2><div class="det">' + (R.semPreco.length ? '<b>Sem preço de venda:</b> ' + R.semPreco.map(function (x) { return E(x.nome); }).join(' · ') + '<br>' : '') + (R.semCusto.length ? '<b>Sem custo:</b> ' + R.semCusto.map(function (x) { return E(x.nome); }).join(' · ') : '') + '</div>';
    html += '<div class="det">Custo de hoje = ficha × preço atual do catálogo (revenda: preço do catálogo × fator). CMV = custo ÷ preço de venda. Além do ideal = (custo − ' + IDEAL + '% do preço) × vendidos no período.</div>';
    return { titulo: 'Custo e CMV por item', tituloDoc: 'Custo e CMV por item — ' + per, subtitulo: per + ' · gerado em ' + (window.gnPdfAgora ? window.gnPdfAgora() : ''), texto: T.join('\n'), html: html,
      kpis: [{ label: 'CMV geral', valor: gTxt('geral'), sub: 'ideal ' + IDEAL + '%' }, { label: 'Pratos', valor: gTxt('prato'), sub: G.prato.altos + ' acima de ' + ALTO + '%' }, { label: 'Drinks e sucos', valor: gTxt('drink'), sub: 'revenda ' + gTxt('revenda') }] };
  }

  function desenhar(el) {
    var st = _est.get(el), D = st.dados || {}, IDEAL = ideal();
    var cab = '<div style="font-size:13px;font-weight:800;color:' + C.t1 + '">🏷️ Custo e CMV por item</div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';margin:2px 0 8px;line-height:1.45">Custo de hoje de cada prato e bebida (ficha × preço atual do catálogo, que a Compras atualiza) ÷ preço de venda. Muda sozinho quando o catálogo muda. O período do Painel só decide o peso: quanto vendeu. Ideal: ' + IDEAL + '%.</div>';
    if (D.erro) { el.innerHTML = cab + '<div style="font-size:12px;color:' + C.bad + '">Não deu pra carregar agora. Troque de aba e volte.</div>'; return; }
    var R = D.res, G = R.grupos, html = cab;
    if (!R.comVenda) html += '<div style="font-size:10.5px;color:' + C.warn + ';margin-bottom:6px">⏳ O Vendidos tem o cardápio inteiro a partir de 30/11 — neste período não há venda pra pesar. O ranking abaixo vale do mesmo jeito.</div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px">' + kpi('Geral', G.geral, R.comVenda) + GRUPOS.map(function (g) { return kpi(g[1], G[g[0]], R.comVenda); }).join('') + '</div>' +
      '<div style="font-size:10px;color:' + C.mut + ';margin-bottom:8px">CMV de cada grupo pesado pelo que vendeu' + (R.comVenda && G.geral.venda ? ' (' + brl0(G.geral.venda) + ' em itens lançados no período)' : '') + '.</div>';
    // Destaques primeiro: é o que se lê de relance
    var cozinha = R.itens.filter(function (x) { return x.g !== 'revenda'; });
    var minQ = cozinha.some(function (x) { return x.q >= 10; }) ? 10 : 1;
    html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:0 10px;margin-bottom:4px">' +
      mini('Onde o custo mais pesa', 'R$ além do ideal no período = (custo − ' + IDEAL + '% do preço) × vendidos. Volume pesa mais que percentual.',
        R.itens.filter(function (x) { return x.acima > 0; }).sort(function (a, z) { return z.acima - a.acima; }).slice(0, 5),
        function (x) { return brl0(x.acima); }, function (x) { return 'CMV ' + pct(x.cmv) + ' · ' + x.q + ' vendidos'; }) +
      mini('Melhores que vendem', 'Menor CMV entre pratos e drinks com ' + (minQ > 1 ? 'pelo menos ' + minQ + ' vendidos' : 'alguma venda') + ' no período.',
        cozinha.filter(function (x) { return x.q >= minQ; }).sort(function (a, z) { return a.cmv - z.cmv; }).slice(0, 5),
        function (x) { return pct(x.cmv); }, function (x) { return brl(x.unit) + ' de custo · ' + x.q + ' vendidos' + (x.parcial ? ' · ⚠ custo parcial' : ''); }) +
      mini('Piores pratos e drinks', 'Maior CMV, sem contar a revenda.',
        cozinha.slice().sort(function (a, z) { return z.cmv - a.cmv; }).slice(0, 5),
        function (x) { return pct(x.cmv); }, function (x) { return brl(x.unit) + ' de custo · preço ' + brl(x.preco); }) + '</div>';
    // Ranking (os 15 primeiros; o resto no botão — no celular a lista inteira empurrava tudo pra baixo)
    var lista = R.itens.filter(function (x) { return x.g === st.g; });
    lista.sort(st.ordem === 'melhor' ? function (a, z) { return a.cmv - z.cmv; } : st.ordem === 'peso' ? function (a, z) { return (z.acima - a.acima) || (z.cmv - a.cmv); } : function (a, z) { return z.cmv - a.cmv; });
    html += '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px">' + GRUPOS.map(function (g) { return chip(st.g === g[0], 'data-cu-g="' + g[0] + '"', g[1] + ' (' + G[g[0]].n + ')'); }).join('') + '</div>' +
      '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px">' + chip(st.ordem === 'pior', 'data-cu-o="pior"', 'Pior CMV primeiro') + chip(st.ordem === 'melhor', 'data-cu-o="melhor"', 'Melhor CMV primeiro') + chip(st.ordem === 'peso', 'data-cu-o="peso"', 'Mais R$ acima do ideal') + '</div>' +
      '<div style="font-size:10px;color:' + C.mut + ';margin-bottom:2px"><span style="display:inline-block;width:10px;height:8px;border-radius:2px;background:' + C.hot + '"></span> acima de ' + ALTO + '% · <span style="display:inline-block;width:10px;height:8px;border-radius:2px;background:' + C.bar + '"></span> até ' + ALTO + '% · <b style="color:' + C.t1 + '">|</b> ideal ' + IDEAL + '%</div>' +
      '<div class="cu-rank" style="border-top:1px solid ' + C.b1 + ';margin-bottom:12px">' + (lista.length ? (st.todos ? lista : lista.slice(0, MOSTRA)).map(function (x) { return linha(x, IDEAL); }).join('') +
        (lista.length > MOSTRA ? '<button type="button" data-cu-todos style="display:block;width:100%;margin-top:6px;padding:7px;border-radius:8px;border:1px solid ' + C.b1 + ';background:transparent;color:' + C.t1 + ';font-size:12px;font-weight:700;cursor:pointer">' + (st.todos ? 'Mostrar só os ' + MOSTRA + ' primeiros' : 'Ver todos os ' + lista.length) + '</button>' : '') : '<div style="font-size:12px;color:' + C.mut + ';padding:8px 0">Nenhum item com custo e preço neste grupo.</div>') + '</div>';
    // De fora
    var fora = function (tit, sub, L, det) {
      if (!L.length) return '';
      return '<details class="cu-fora" style="border-top:1px solid ' + C.b1 + ';padding:7px 0"><summary style="cursor:pointer;font-size:12px;font-weight:700;color:' + C.t1 + '">' + tit + ' (' + L.length + ')</summary>' +
        '<div style="font-size:10.5px;color:' + C.mut + ';margin:3px 0 4px">' + sub + '</div>' +
        L.map(function (x) { return '<div style="display:flex;justify-content:space-between;gap:8px;font-size:11.5px;padding:3px 0"><span style="min-width:0;overflow-wrap:anywhere">' + esc(x.nome) + (det ? ' <span style="color:' + C.mut + '">' + det(x) + '</span>' : '') + '</span><span style="white-space:nowrap;color:' + C.mut + '">' + x.q + ' vend.</span></div>'; }).join('') + '</details>';
    };
    html += '<div style="font-size:12px;font-weight:800;color:' + C.t1 + ';margin-top:4px">Fora do ranking</div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:2px">Sem esses dados não dá pra calcular o CMV. Os mais vendidos primeiro.</div>' +
      fora('Sem preço de venda', 'O custo existe; falta o preço no cadastro do Vendidos. O mestre cadastra em 🍽️ CMV teórico › Pendências.', R.semPreco, function (x) { return '· custo ' + brl(x.unit); }) +
      fora('Sem custo', 'Sem ficha, ficha com custo zero ou bebida fora do catálogo. Corrige em 🍽️ CMV teórico › Pendências ou nas 📒 Fichas.', R.semCusto) +
      fora('Cortesias', 'Lançadas a R$ 0,01 — não têm CMV.', R.cortesia, function (x) { return '· custo ' + brl(x.unit); });
    el.innerHTML = html;
    el.querySelectorAll('[data-cu-g]').forEach(function (b) { b.onclick = function () { st.g = b.getAttribute('data-cu-g'); st.todos = false; desenhar(el); }; });
    el.querySelectorAll('[data-cu-todos]').forEach(function (b) { b.onclick = function () { st.todos = !st.todos; desenhar(el); }; });
    el.querySelectorAll('[data-cu-o]').forEach(function (b) { b.onclick = function () { st.ordem = b.getAttribute('data-cu-o'); desenhar(el); }; });
  }

  window.gnCustoPratos = { INICIO: INICIO, relatorio: relatorio, ALTO: ALTO, JANELA: JANELA, calcular: calcular, acimaDoLimite: acimaDoLimite, carregarAlertas: carregarAlertas, render: render, recarregar: function (el) { var st = _est.get(el); if (st) { st.dados = null; return render(el, st.opts); } } };
})();
