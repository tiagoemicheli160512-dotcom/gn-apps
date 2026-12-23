/* ── 📉 Estoque mínimo por loja (23/12/2026) ─────────────────────────────────────────────
   Pedido do dono: "margem de segurança de cada produto, levando em consideração a saída média
   por semana, prazo de entrega, rupturas" e um aviso por loja. Prévia aprovada por ele.
   Só leitura: rpc gn_estoque_minimo_dados traz 7 contagens de segunda e o que entrou entre elas.

   Saída da semana = contagem + entradas (Entrega ± transferência − devolução) − contagem seguinte.
     Vale a MEDIANA das 6 semanas; saída negativa é erro de contagem/entrega e sai da conta.
   Mínimo = o que vende da segunda até o dia da entrega (ritmo da venda por dia da semana, não
     semana ÷ 7: seg a qua é ~25%) + margem (um dia a mais de venda, ou a oscilação do item).
   Dia da entrega = 8 de cada 10 entregas do fornecedor já previstas (rpc). 7+ dias = pedido da
     semana anterior, que chega no começo desta: vale o resto da divisão por 7.
   Item com menos de 4 semanas válidas, 2+ negativas ou comprado por fora fica SEM mínimo.
   Só RJ por enquanto (SP não confirma Entrega); Maglia e inativa fora. Só aviso, nada trava. */
(function () {
  'use strict';
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var RITMO = [.077, .084, .089, .093, .161, .237, .259];   // seg..dom, 8 lojas do Rio, dez/2026
  var MIN_SEM = 4, MAX_NEG = 1, DIA_PADRAO = 3, FORN_MIN = 8, VELHA = 9;
  var JUNTOS = [{ nome: 'Embalagens de papelão (somadas)', principal: 340, ids: [339, 340, 341, 343] },
    { nome: 'Guaraná + Pepsi 2 L / 3 L (somados)', principal: 20, ids: [17, 18, 20, 21, 510, 511] }];   // mesmos do gn-estoque.js (AGRUPADOS)
  var ORDEM = { zero: 0, curto: 1, margem: 2, perto: 3, ok: 4 };
  var ROT = { zero: 'Zerado', curto: 'Não dura até a entrega', margem: 'Entrou na margem', perto: 'Perto do mínimo', ok: 'Tranquilo' };
  var COR = { zero: 'var(--txt-red,#b91c1c)', curto: 'var(--txt-red,#b91c1c)', margem: 'var(--txt-amber,#b45309)', perto: 'var(--t2,#334155)', ok: 'var(--txt-green,#15803d)' };
  var DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function dm(s) { s = String(s || ''); return s.slice(8, 10) + '/' + s.slice(5, 7); }
  function dif(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
  function mediana(a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length; return !n ? null : n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; }
  function fq(v) { var a = Math.abs(v); return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: a >= 10 ? 0 : a >= 1 ? 1 : 2 }); }
  function un(b) { return b === 'l' ? 'L' : b || 'un'; }
  function plural(n, s, p) { return n + ' ' + (n === 1 ? s : p); }

  // Fatia da semana que vende de segunda até o dia k (inclusive).
  function ritmoDe(d) {
    var r = Array.isArray(d.ritmo) && d.ritmo.length === 7 ? d.ritmo.map(Number) : RITMO, t = r.reduce(function (s, x) { return s + x; }, 0);
    return t > 0 && r.every(function (x) { return x > 0; }) ? r.map(function (x) { return x / t; }) : RITMO;
  }
  // Pura. d = resposta do rpc. → { hoje, lojas: { userKey: { contagem, velha, itens: [], n: {...} } } }
  function calcular(d) {
    var fr = ritmoDe(d), out = { hoje: d.hoje, lojas: {} };
    Object.keys(d.lojas || {}).forEach(function (uk) {
      var L = d.lojas[uk], dts = L.dts || [], por = {};
      (L.it || []).forEach(function (r) {
        var g = JUNTOS.filter(function (j) { return j.ids.indexOf(+r[0]) >= 0; })[0], id = g ? g.principal : +r[0], o = por[id];
        if (!o) { por[id] = { id: id, junto: g, eu: +r[0], q: r[1].slice(), e: r[2].slice(), pend: r[3] == null ? null : +r[3], pendDia: r[4] || null }; return; }
        r[1].forEach(function (v, i) { if (v != null) o.q[i] = (o.q[i] == null ? 0 : +o.q[i]) + +v; });
        r[2].forEach(function (v, i) { o.e[i] = +o.e[i] + +v; });
        if (r[3] != null) { o.pend = (o.pend || 0) + +r[3]; if (!o.pendDia || r[4] < o.pendDia) o.pendDia = r[4]; }
      });
      var itens = Object.keys(por).map(function (id) {
        var o = por[id], c = d.cat[id] || d.cat[o.eu]; if (!c) return null;
        var uc = +c[4] || 1, neg = 0, val = [], sem = [];
        for (var i = 0; i < 6; i++) {
          if (o.q[i] == null || o.q[i + 1] == null) { sem.push(null); continue; }
          var s = +o.q[i] + +o.e[i] - +o.q[i + 1]; sem.push(s);
          if (s < -Math.max(.02 * o.q[i], uc * .5)) neg++; else val.push(Math.max(0, s));
        }
        var x = { id: +id, nome: o.junto ? o.junto.nome : c[0], forn: c[1] || '', grupo: c[2] || '', base: c[3], semanas: sem, dts: dts, saida: mediana(val), validas: val.length, neg: neg,
          tinha: o.q[6] == null ? null : +o.q[6], entrou: +o.e[6] || 0, pend: o.pend, pendDia: o.pendDia };
        if (x.tinha != null && x.tinha < .05 * uc) x.tinha = 0;   // a loja digita 0,01 quando acabou
        if (x.tinha == null) { x.tipo = 'nao_contou'; return x; }
        if (c[5] || val.length < MIN_SEM || neg > MAX_NEG) { x.tipo = 'sem_base'; x.porque = c[5] ? 'comprado por fora' : neg > MAX_NEG ? 'a conta não fecha em ' + neg + ' semanas' : 'só ' + plural(val.length, 'semana válida', 'semanas válidas'); return x; }
        if (!(x.saida >= .25 * uc)) { x.tipo = 'parado'; return x; }
        x.tipo = 'ok';
        var f = (d.forn || {})[x.forn]; x.estimado = !f || f[1] < FORN_MIN; x.anterior = !x.estimado && f[0] >= 7;
        x.dia = x.estimado ? DIA_PADRAO : f[0] % 7;
        var fatia = 0; for (var k = 0; k <= x.dia; k++) fatia += fr[k];
        var osc = Math.min(x.saida, 1.4826 * mediana(val.map(function (v) { return Math.abs(v - x.saida); })));
        x.ate = x.saida * fatia;
        var bruto = x.ate + Math.max(x.saida * fr[(x.dia + 1) % 7], 1.28 * osc * Math.sqrt(fatia));
        var passo = c[3] === 'un' || uc !== 1 ? uc : bruto >= 10 ? 1 : .5;
        x.min = Math.max(passo, Math.ceil(bruto / passo - 1e-6) * passo);
        // Contagem de segunda + o que entrou depois (o consumo da semana não é descontado).
        x.tem = Math.max(0, x.tinha + x.entrou); x.falta = Math.max(0, x.min - x.tem);
        x.nivel = x.tem <= 0 ? 'zero' : x.tem < x.ate ? 'curto' : x.tem < x.min - 1e-9 ? 'margem' : x.tem < x.min * 1.2 ? 'perto' : 'ok';
        return x;
      }).filter(Boolean);
      itens.sort(function (a, b) { return (ORDEM[a.nivel] - ORDEM[b.nivel]) || (a.tem / a.min - b.tem / b.min) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
      var n = function (t) { return itens.filter(function (x) { return x.nivel === t; }).length; }, tp = function (t) { return itens.filter(function (x) { return x.tipo === t; }).length; };
      var R = { contagem: dts[6] || null, itens: itens, zero: n('zero'), curto: n('curto'), margem: n('margem'), perto: n('perto'), comMinimo: tp('ok'), semBase: tp('sem_base'), parado: tp('parado'), naoContou: tp('nao_contou') };
      R.abaixo = R.zero + R.curto + R.margem; R.velha = !R.contagem || dif(R.contagem, d.hoje) >= VELHA;
      R.semPedido = itens.filter(function (x) { return ORDEM[x.nivel] < 3 && !x.pend; }).length;
      R.semConfirmar = itens.filter(function (x) { return ORDEM[x.nivel] < 3 && x.pend && x.pendDia < d.hoje; }).length;
      out.lojas[uk] = R;
    });
    return out;
  }
  function abaixo(R) { return R.itens.filter(function (x) { return ORDEM[x.nivel] < 3; }); }
  function situacao(x, hoje) {
    if (ORDEM[x.nivel] >= 3) return '';
    if (!x.pend) return 'Sem entrega a caminho no sistema';
    return (x.pendDia < hoje ? 'Entrega sem confirmar: ' : 'A caminho: ') + fq(x.pend) + ' ' + un(x.base) + ', previsto ' + dm(x.pendDia);
  }

  // ── Busca (guarda 10 min por conjunto de lojas; falha não guarda) ─────────────────────
  var cache = {};
  function lojasRJ() { return (window.GN_LOJAS || []).filter(function (l) { return l.lojaSlug && l.regiao === 'RJ' && l.userKey !== 'MAGLIA' && !l.inativa; }); }
  function carregar(chaves) {
    var p = {}; lojasRJ().forEach(function (l) { if (!chaves || chaves.indexOf(l.userKey) >= 0) p[l.userKey] = l.lojaSlug; });
    var k = Object.keys(p).sort().join('|'); if (!k) return Promise.resolve(null);
    if (cache[k] && Date.now() - cache[k].em < 600000) return cache[k].p;
    var key = window.GN_SB_KEY || (typeof SB_KEY !== 'undefined' ? SB_KEY : '');
    var o = cache[k] = { em: Date.now() };
    o.p = window.gnFetchJson(SB_URL + '/rest/v1/rpc/gn_estoque_minimo_dados', { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, 'estoque:minimo', null, { method: 'POST', body: JSON.stringify({ p_lojas: p }) })
      .then(function (d) { if (!d || !d.lojas) { delete cache[k]; return null; } return calcular(d); }, function () { delete cache[k]; return null; });
    return o.p;
  }

  // ── Pedaços de tela ───────────────────────────────────────────────────────────────────
  function linha(x, hoje) {
    var u = un(x.base), top = Math.max.apply(null, x.semanas.map(function (v) { return v || 0; }).concat([.01])), s = situacao(x, hoje);
    return '<details class="em-item" style="border-top:1px solid var(--b1,rgba(0,0,0,.1))"><summary style="list-style:none;cursor:pointer;padding:10px 0;min-height:44px">' +
      '<span style="display:flex;justify-content:space-between;gap:10px;font-size:13px;font-weight:800;color:var(--t1,#111)"><span style="min-width:0;overflow-wrap:anywhere">' + esc(x.nome) + '</span>' + (x.falta > 0 ? '<span style="white-space:nowrap">' + (x.falta < 2 ? 'falta ' : 'faltam ') + fq(x.falta) + ' ' + u + '</span>' : '') + '</span>' +
      '<span style="display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--t3,#64748b);margin-top:2px"><span style="min-width:0">Tem ' + fq(x.tem) + ' · mínimo ' + fq(x.min) + ' ' + u + (s ? '<br>' + esc(s) : '') + '</span><b style="text-align:right;color:' + COR[x.nivel] + '">' + ROT[x.nivel] + '</b></span></summary>' +
      '<div style="background:var(--fill-sutil,rgba(0,0,0,.04));border-radius:12px;padding:12px;margin-bottom:12px;font-size:12px;line-height:1.5;color:var(--t2,#334155)">Saída por semana (' + u + '):' +
      '<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;height:92px;margin:4px 0 8px;text-align:center;font-size:11px">' + x.semanas.map(function (v, i) {
        return '<div style="display:flex;flex-direction:column;justify-content:flex-end"><span>' + (v == null ? '–' : fq(v)) + '</span><i style="display:block;min-height:2px;border-radius:3px 3px 0 0;background:#CA8A04;height:' + Math.round(Math.max(0, v || 0) / top * 50) + 'px"></i><span style="color:var(--t3,#64748b)">' + (x.dts[i] ? dm(x.dts[i]) : '–') + '</span></div>'; }).join('') + '</div>' +
      'Contagem: <b>' + fq(x.tinha) + ' ' + u + '</b>' + (x.entrou ? ', depois ' + (x.entrou > 0 ? 'entraram ' : 'saíram para outra loja ou fornecedor ') + fq(Math.abs(x.entrou)) + ' ' + u : '') + '. Semana normal: <b>' + fq(x.saida) + ' ' + u + '</b>.<br>' +
      esc(x.forn || 'Fornecedor') + ' entrega até <b>' + DIAS[x.dia] + '</b>' + (x.estimado ? ' (estimado: poucas entregas no histórico)' : x.anterior ? ' (é o pedido da semana anterior)' : '') + '. Até lá saem ' + fq(x.ate) + ' ' + u + '; com a margem, o mínimo é <b>' + fq(x.min) + ' ' + u + '</b>.</div></details>';
  }
  function resumo(R) {
    return [R.zero ? plural(R.zero, 'zerado', 'zerados') : '', R.curto ? plural(R.curto, 'não dura até a entrega', 'não duram até a entrega') : '', R.margem ? plural(R.margem, 'entrou na margem', 'entraram na margem') : ''].filter(Boolean).join(' · ');
  }
  function texto(nome, R, hoje) {
    return '📉 *Estoque abaixo do mínimo: ' + nome + '*\nContagem de ' + dm(R.contagem) + ' + o que entrou até ' + dm(hoje) + '\n' + plural(R.abaixo, 'item', 'itens') + (R.abaixo ? ': ' + resumo(R) : '') + '\n' +
      ['zero', 'curto', 'margem'].map(function (t) { var l = R.itens.filter(function (x) { return x.nivel === t; }); return !l.length ? '' : '\n*' + ROT[t] + '*\n' + l.map(function (x) { return '• ' + x.nome + ': tem ' + fq(x.tem) + ', mínimo ' + fq(x.min) + ' ' + un(x.base) + '. ' + situacao(x, hoje); }).join('\n') + '\n'; }).join('');
  }
  // Card da Home da loja (dentro de "Precisa de você hoje").
  function cardHtml(R, hoje) {
    var l = abaixo(R), h = l.slice(0, 8).map(function (x) { return linha(x, hoje); }).join(''), r = l.slice(8);
    return '<div class="em-card" style="background:var(--s2,#fff);border:1px solid var(--b1,rgba(0,0,0,.1));border-radius:18px;padding:14px 16px;margin:0 14px 14px">' +
      '<div style="font-size:14px;font-weight:800;color:var(--t1,#111)">📉 ' + plural(R.abaixo, 'item abaixo do mínimo', 'itens abaixo do mínimo') + '</div>' +
      '<div style="font-size:12px;line-height:1.5;color:var(--t2,#334155);margin:3px 0 8px">' + resumo(R) + '. Contagem de ' + dm(R.contagem) + ' mais o que entrou depois.' +
      (R.semConfirmar ? ' <b>' + plural(R.semConfirmar, 'tem entrega que já passou do dia: se chegou, confirme no Lojas › Entrega.', 'têm entrega que já passou do dia: se chegou, confirme no Lojas › Entrega.') + '</b>' : '') +
      (R.semPedido ? ' ' + plural(R.semPedido, 'está sem entrega a caminho: avise o compras.', 'estão sem entrega a caminho: avise o compras.') : '') + '</div>' +
      (R.semConfirmar ? '<button type="button" onclick="navTo(\'gn-lojas.html?tab=entrega\')" style="width:100%;min-height:44px;border:0;border-radius:12px;background:#CA8A04;color:#fff;font-size:13px;font-weight:800;margin-bottom:8px;cursor:pointer">Abrir a Entrega</button>' : '') + h +
      (r.length ? '<details class="em-mais"><summary style="cursor:pointer;min-height:44px;padding:12px 0;font-size:13px;font-weight:800;color:var(--t1,#111);border-top:1px solid var(--b1,rgba(0,0,0,.1))">Ver mais ' + r.length + '</summary>' + r.map(function (x) { return linha(x, hoje); }).join('') + '</details>' : '') + '</div>';
  }

  // ── Painel › DRE › Estoque › 📉 Mínimo ────────────────────────────────────────────────
  var ultima = null;   // a vista é redesenhada junto com o Estoque: a loja escolhida fica
  function painel(el) {
    var st = { loja: ultima, f: 'abaixo', b: '' };
    el.innerHTML = '<div style="padding:16px;font-size:12px;color:var(--t3,#64748b)">Calculando o mínimo de cada loja…</div>';
    return carregar(null).then(function (D) {
      if (!D) { el.innerHTML = '<div style="padding:16px;font-size:12px;color:var(--txt-red,#b91c1c)">Não deu pra carregar agora. Troque de aba e volte.</div>'; return; }
      desenhar(el, st, D);
    });
  }
  function desenhar(el, st, D) {
    var ls = lojasRJ().filter(function (l) { return D.lojas[l.userKey]; }).sort(function (a, b) { return D.lojas[b.userKey].abaixo - D.lojas[a.userKey].abaixo; });
    if (!ls.length) { el.innerHTML = '<div style="padding:16px;font-size:12px">Nenhuma loja com contagem.</div>'; return; }
    if (!st.loja || !D.lojas[st.loja]) st.loja = ls[0].userKey;
    ultima = st.loja;
    var top = Math.max(1, D.lojas[ls[0].userKey].abaixo), R = D.lojas[st.loja], nome = ls.filter(function (l) { return l.userKey === st.loja; })[0].display;
    var barra = function (n, c) { return n ? '<i style="display:block;background:' + c + ';width:' + n / top * 100 + '%"></i>' : ''; };
    var bt = function (on, at, t) { return '<button type="button" ' + at + ' aria-pressed="' + on + '" style="min-height:40px;border:1px solid var(--b1,rgba(0,0,0,.15));border-radius:20px;padding:0 13px;font-size:12px;font-weight:700;cursor:pointer;background:' + (on ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (on ? '#fff' : 'var(--t2,#334155)') + '">' + t + '</button>'; };
    el.innerHTML = '<div style="font-size:12px;line-height:1.5;color:var(--t3,#64748b);margin-bottom:8px">Mínimo = o que vende da segunda até a entrega chegar + margem. Compara com a contagem mais o que entrou depois; o que vendeu desde a contagem não é descontado. Em semana de data especial (Natal, Mães) sai mais que o normal. São Paulo fica fora até a Entrega ser confirmada no app.</div>' +
      '<div class="em-rank">' + ls.map(function (l) { var x = D.lojas[l.userKey]; return '<button type="button" data-em-loja="' + esc(l.userKey) + '" aria-pressed="' + (l.userKey === st.loja) + '" style="display:grid;grid-template-columns:110px minmax(0,1fr) 34px;gap:9px;align-items:center;width:100%;min-height:44px;border:0;border-bottom:1px solid var(--b1,rgba(0,0,0,.1));background:' + (l.userKey === st.loja ? 'rgba(250,204,21,.28)' : 'none') + ';padding:5px 7px;text-align:left;font-size:13px;font-weight:700;color:var(--t1,#111);cursor:pointer"><span>' + esc(l.display) + '</span><span style="display:flex;gap:2px;height:14px;border-radius:4px;overflow:hidden">' + barra(x.zero, '#a3141c') + barra(x.curto, '#e5564b') + barra(x.margem, '#f0963a') + '</span><b style="text-align:right;font-size:16px">' + x.abaixo + '</b></button>'; }).join('') + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:4px 14px;font-size:11px;color:var(--t2,#334155);margin:8px 0 16px">' + [['#a3141c', 'Zerado'], ['#e5564b', 'Não dura até a entrega'], ['#f0963a', 'Entrou na margem']].map(function (c) { return '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;background:' + c[0] + '"></i>' + c[1] + '</span>'; }).join('') + '</div>' +
      '<div class="em-loja-tit" style="font-size:16px;font-weight:800;color:var(--t1,#111)">' + esc(nome) + ': ' + plural(R.abaixo, 'item abaixo', 'itens abaixo') + '</div>' +
      '<div style="font-size:12px;line-height:1.5;color:var(--t3,#64748b);margin:2px 0 8px">Contagem de ' + dm(R.contagem) + (R.velha ? ' <b style="color:var(--txt-red,#b91c1c)">(antiga: falta a desta semana)</b>' : '') + '. ' + R.comMinimo + ' com mínimo, ' + R.semBase + ' sem base, ' + R.parado + ' quase não saem' + (R.naoContou ? ', ' + R.naoContou + ' sem contagem' : '') + '.</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">' + [['abaixo', 'Abaixo (' + R.abaixo + ')'], ['perto', 'Perto (' + R.perto + ')'], ['todos', 'Todos (' + R.comMinimo + ')'], ['sem', 'Sem base (' + R.semBase + ')']].map(function (x) { return bt(st.f === x[0], 'data-em-f="' + x[0] + '"', x[1]); }).join('') + bt(false, 'data-em-wpp', '📲 WhatsApp') + '</div>' +
      '<input class="em-busca" type="search" placeholder="Buscar item ou fornecedor" aria-label="Buscar item ou fornecedor" value="' + esc(st.b) + '" style="width:100%;box-sizing:border-box;min-height:44px;font-size:16px;border:1px solid var(--b1,rgba(0,0,0,.15));border-radius:12px;padding:0 12px;background:var(--s2,#fff);color:var(--t1,#111)"><div class="em-lista"></div>';
    var lista = function () {
      var b = st.b.trim().toLowerCase(), l = R.itens.filter(function (x) { return (st.f === 'sem' ? x.tipo === 'sem_base' : x.tipo === 'ok' && (st.f === 'todos' || (st.f === 'perto' ? x.nivel === 'perto' : ORDEM[x.nivel] < 3))) && (x.nome + ' ' + x.forn).toLowerCase().indexOf(b) >= 0; });
      el.querySelector('.em-lista').innerHTML = !l.length ? '<div style="padding:16px 0;font-size:12px;color:var(--t3,#64748b)">Nenhum item.</div>' : l.map(function (x) { return st.f === 'sem' ? '<div class="em-item" style="border-top:1px solid var(--b1,rgba(0,0,0,.1));padding:10px 0;font-size:13px;font-weight:700;color:var(--t1,#111)">' + esc(x.nome) + '<div style="font-size:12px;font-weight:400;color:var(--t3,#64748b)">Sem mínimo: ' + esc(x.porque) + '</div></div>' : linha(x, D.hoje); }).join('');
    };
    lista();
    el.querySelector('.em-busca').oninput = function () { st.b = this.value; lista(); };
    el.querySelectorAll('[data-em-loja]').forEach(function (b) { b.onclick = function () { st.loja = b.getAttribute('data-em-loja'); st.f = 'abaixo'; st.b = ''; desenhar(el, st, D); el.querySelector('.em-loja-tit').scrollIntoView({ block: 'center' }); }; });
    el.querySelectorAll('[data-em-f]').forEach(function (b) { b.onclick = function () { st.f = b.getAttribute('data-em-f'); desenhar(el, st, D); }; });
    el.querySelector('[data-em-wpp]').onclick = function () { window.open('https://wa.me/?text=' + encodeURIComponent(texto(nome, R, D.hoje)), '_blank'); };
  }
  window.gnEstoqueMinimo = { calcular: calcular, carregar: carregar, lojas: lojasRJ, abaixo: abaixo, resumo: resumo, cardHtml: cardHtml, texto: texto, painel: painel, abrirLoja: function (k) { ultima = k; }, _limpar: function () { cache = {}; } };
})();
