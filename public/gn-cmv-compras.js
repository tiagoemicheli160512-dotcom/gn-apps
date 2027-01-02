/* 🧾 Compras ÷ venda por loja (Painel › DRE › 🍽️ CMV, desde 01/01/2027). Só leitura.
   Veio da Gorjetas Mestra (aba Dinheiro), onde não era o lugar: pente fino pedido pelo dono.
   A conta é a mesma de lá e da aba Gestão do Check-list: compras das notas lançadas no Lojas › Entradas,
   pela data da nota, ÷ venda do Check-list (salão + delivery) dos mesmos dias. Não é o CMV da DRE: nota
   lançada com atraso ou estoque para duas semanas mexe muito numa semana curta. Maglia fora da rede.
   Teste: tests/e2e/e2e_painel_abas_juntas.js */
(function () {
  'use strict';
  var SB_URL = window.GN_SB_URL || 'https://ncxttwvpafajnilpjbol.supabase.co', IDEAL = 28, TETO = 35;
  var notas = null, mem = {}, vez = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rs(v) { return 'R$ ' + Math.round(v || 0).toLocaleString('pt-BR'); }
  function pc(v) { return v == null ? '—' : v.toFixed(1).replace('.', ',') + '%'; }
  function cor(v) { return v == null ? 'var(--t3)' : v > TETO ? 'var(--txt-red,#b91c1c)' : v > IDEAL ? 'var(--txt-amber,#b45309)' : 'var(--txt-green,#15803d)'; }

  // Puras. rows = linhas do gn_lojas com entradasAll. Só as chaves da própria loja: a linha de São
  // Gonçalo guarda uma cópia antiga das notas da Caxias.
  function lerNotas(rows) {
    var l = [];
    (rows || []).forEach(function (row) {
      var todas = (row.all_data && row.all_data.entradasAll) || {};
      Object.keys(todas).forEach(function (k) {
        if (k.split('|')[0] !== row.loja || !Array.isArray(todas[k])) return;
        todas[k].forEach(function (e) { var v = (parseFloat(e.qtd) || 0) * (parseFloat(e.custoUnit) || 0); if (v > 0) l.push({ loja: row.loja, d: String(e.dataNF || '').slice(0, 10), v: v }); });
      });
    });
    return l;
  }
  function calcular(vendas, lista, lojas, ini, fim) {
    var por = {}; lojas.forEach(function (k) { por[k] = { k: k, v: 0, c: 0 }; });
    (vendas || []).forEach(function (r) { var o = por[r.loja]; if (o) o.v += r.v; });
    (lista || []).forEach(function (e) { var o = por[e.loja]; if (o && e.d >= ini && e.d <= fim) o.c += e.v; });
    var ls = lojas.map(function (k) { var o = por[k]; o.pct = o.v > 0 ? o.c / o.v * 100 : null; return o; }).filter(function (o) { return o.v > 0 || o.c > 0; })
      .sort(function (a, z) { return (z.pct == null ? -1 : z.pct) - (a.pct == null ? -1 : a.pct); });
    var v = ls.reduce(function (s, o) { return s + o.v; }, 0), c = ls.reduce(function (s, o) { return s + o.c; }, 0);
    return { lojas: ls, v: v, c: c, pct: v > 0 ? c / v * 100 : null };
  }

  function tela(R, nome, label) {
    if (!R.v && !R.c) return '<div style="padding:16px;font-size:13px;color:var(--t3)">Sem venda nem nota lançada em ' + esc(label) + '.</div>';
    var barra = function (p) { return '<div style="height:6px;border-radius:3px;background:var(--fill-sutil,rgba(0,0,0,.06));overflow:hidden;margin-top:5px"><div style="height:100%;width:' + Math.min(100, (p || 0) * 2) + '%;background:' + cor(p) + ';border-radius:3px"></div></div>'; };
    var cx = 'background:var(--s2);border-radius:18px;box-shadow:inset 0 0 0 1px var(--b2);';
    return '<div class="cc-rede" style="' + cx + 'padding:14px 16px;margin-bottom:12px"><div style="font-size:13px;font-weight:700;color:var(--t2)">Compras sobre a venda, todas as lojas</div>' +
      '<div style="font-size:34px;font-weight:900;letter-spacing:-1px;line-height:1.15;color:' + cor(R.pct) + '">' + pc(R.pct) + '</div>' +
      '<div style="font-size:12px;font-weight:600;color:var(--t3)">' + rs(R.c) + ' em notas ÷ ' + rs(R.v) + ' de venda · ' + esc(label) + '</div>' + barra(R.pct) +
      '<div style="font-size:12px;color:var(--t3);margin-top:8px;line-height:1.45">Até ' + IDEAL + '% está bom, acima de ' + TETO + '% pede atenção. Conta a nota pela data dela, então uma semana sozinha engana: compare o mês.</div></div>' +
      '<div style="font-size:13px;font-weight:800;color:var(--t2);margin:4px 2px 6px">Lojas, da maior para a menor</div><div class="cc-lojas" style="' + cx + 'padding:2px 14px">' +
      R.lojas.map(function (o, i) {
        return '<div style="display:flex;align-items:center;gap:12px;padding:9px 0;' + (i ? 'border-top:1px solid var(--b2)' : '') + '"><div style="flex:1;min-width:0"><div style="font-size:14.5px;font-weight:800;color:var(--t1)">' + esc(nome(o.k)) + '</div>' +
          '<div style="font-size:12px;font-weight:600;color:var(--t3)">comprou ' + rs(o.c) + ' · vendeu ' + rs(o.v) + '</div>' + barra(o.pct) + '</div><div style="font-size:16px;font-weight:900;color:' + cor(o.pct) + ';white-space:nowrap">' + (o.pct == null ? 'sem venda' : pc(o.pct)) + '</div></div>';
      }).join('') + '</div>';
  }

  // op: periodo() = {ini, fim, label}, lojas() = chaves de usuário, chkDe(k) = chave do Check-list, nome(k).
  function render(el, op) {
    var P = op.periodo(), k = P.ini + '|' + P.fim, eu = ++vez, agora = Date.now(), H = op.H;
    if (mem[k] && agora - mem[k].em < 300000) { el.innerHTML = tela(mem[k].R, op.nome, P.label); return Promise.resolve(mem[k].R); }
    el.innerHTML = '<div style="padding:16px;text-align:center;font-size:13px;color:var(--t3)">Somando as notas e as vendas…</div>';
    var lerN = notas && agora - notas.em < 300000 ? Promise.resolve(notas.l)
      : window.gnFetchJson(SB_URL + '/rest/v1/gn_lojas?select=loja,' + window.gnCampos('entradasAll'), H, 'cmvcompras:notas', null).then(function (r) { if (!Array.isArray(r)) return null; notas = { em: Date.now(), l: lerNotas(window.gnComAllData(r)) }; return notas.l; });
    // O banco devolve no máximo 1.000 linhas por vez, e um trimestre das 11 lojas passa disso.
    var lerV = (function pagina(de, tudo) {
      return window.gnFetchJson(SB_URL + '/rest/v1/checklist_diario?data_operacao=gte.' + P.ini + '&data_operacao=lte.' + P.fim + '&select=loja,venda_salao,venda_delivery&order=data_operacao,loja&limit=1000&offset=' + de, H, 'cmvcompras:venda', null)
        .then(function (r) { if (!Array.isArray(r)) return null; tudo = tudo.concat(r); return r.length < 1000 ? tudo : pagina(de + 1000, tudo); });
    })(0, []);
    return Promise.all([lerN, lerV]).catch(function (e) { window.gnLogError && window.gnLogError('cmvcompras', e); return [null, null]; }).then(function (r) {
      if (eu !== vez) return null;
      // Leitura que falhou nunca vira zero.
      if (!r[0] || !Array.isArray(r[1])) { el.innerHTML = '<div style="padding:16px;font-size:13px;color:var(--txt-red,#b91c1c)">Não deu para carregar agora. Troque de aba e volte.</div>'; return null; }
      var deChk = {}; op.lojas().forEach(function (u) { deChk[op.chkDe(u)] = u; });
      var R = calcular(r[1].map(function (x) { return { loja: deChk[x.loja], v: (parseFloat(x.venda_salao) || 0) + (parseFloat(x.venda_delivery) || 0) }; }), r[0], op.lojas(), P.ini, P.fim);
      mem[k] = { em: Date.now(), R: R }; el.innerHTML = tela(R, op.nome, P.label); return R;
    });
  }
  window.gnCmvCompras = { lerNotas: lerNotas, calcular: calcular, render: render, _limpar: function () { notas = null; mem = {}; } };
})();
