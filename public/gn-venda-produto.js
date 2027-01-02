/* 🔎 Venda por produto (31/12/2026) — DRE › 📦 Estoque. Só leitura.
   Pedido do dono: escolher um ou mais produtos e o período (semana, mês, trimestre ou datas) e ver quanto
   saiu: o total somado em cima e cada tipo embaixo, por loja, salão e delivery, contra o período anterior.
   Fonte: gn_vendidos_diario, o que a gerência lança. `q` já inclui o delivery (`qd`): não somar os dois.
   Pede ao banco só os produtos escolhidos, nunca a linha inteira do dia (uns 80 itens).
   Dia sem lançamento NÃO é venda zero: aparece como "sem lançamento", loja a loja.
   Preço é o daquele dia, naquela loja (gnFichas.precoEm). Maglia fora: não lança Vendidos. */
(function () {
  'use strict';
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  // INICIO: 1º dia de vendidos. CARDAPIO: dia em que o cardápio inteiro entrou na lista (item com `desde`
  // até aqui já vendia antes, só não era lançado; `desde` posterior = produto novo, antes era zero mesmo).
  var R = { INICIO: '2026-11-23', CARDAPIO: '2026-11-30', MAX_ITENS: 30, MAX_DIAS: 400, PAGINA: 1000 };
  var SINONIMO = { LANCHINHO: 'hamburguer burger sanduiche lanche', FEIJUCA: 'feijoada buffet', 'PASTÉIS': 'pastel', SOBREMESAS: 'sobremesa doce', EXECUTIVO: 'executivo', 'GUARNIÇÕES': 'guarnicao acompanhamento', PETISCOS: 'petisco' };
  var GRUPO = { prato: 'pratos', cardapio: 'pratos', coca: 'refrigerante', chopp: 'chope', bebida: 'bebidas' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dt(s) { return new Date(s + 'T12:00:00'); }
  function mais(s, n) { var d = dt(s); d.setDate(d.getDate() + n); return iso(d); }
  function dif(a, b) { return Math.round((dt(b) - dt(a)) / 864e5); }
  function dm(s) { return s.slice(8, 10) + '/' + s.slice(5, 7); }
  function dma(s) { return dm(s) + '/' + s.slice(0, 4); }
  function faixa(a, b) { return a === b ? dm(a) : a.slice(0, 7) === b.slice(0, 7) ? a.slice(8, 10) + ' a ' + dm(b) : dm(a) + ' a ' + dm(b); }
  function seg(s) { var d = dt(s); return mais(s, -((d.getDay() + 6) % 7)); }
  function nq(v) { return Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
  function rs(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function nome(c) { return String(c.nome || '').replace(/\s+/g, ' ').trim(); }
  function pl(n, um, muitos) { return nq(n) + ' ' + (n === 1 ? um : muitos); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\bde 2\b/g, 'de dois').trim(); }
  var DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  // Procura: cada palavra digitada tem que estar no nome ou no tipo. "Hambúrguer" acha os lanchinhos.
  function buscar(cad, txt) {
    var w = norm(txt).split(' ').filter(Boolean); if (!w.length) return [];
    return (cad || []).filter(function (c) {
      var t = ' ' + norm(nome(c) + ' ' + (c.categoria || '') + ' ' + (SINONIMO[c.categoria] || '') + ' ' + (GRUPO[c.grupo] || ''));
      return w.every(function (x) { return t.indexOf(' ' + x) >= 0 || (x.length > 4 && x.slice(-1) === 's' && t.indexOf(' ' + x.slice(0, -1)) >= 0) || (/eres$/.test(x) && t.indexOf(' ' + x.slice(0, -2)) >= 0); });
    });
  }

  // Período pedido, até ontem (o dia de hoje ainda não foi lançado), e o anterior com os MESMOS dias corridos.
  function periodo(p, hoje) {
    var ini, fim, antI, antF, rot, y, m, a, b, on = mais(hoje, -1);
    if (p.tipo === 'semana') { ini = mais(seg(hoje), 7 * p.off); fim = mais(ini, 6); antI = mais(ini, -7); antF = mais(ini, -1); rot = 'Semana de ' + faixa(ini, fim); }
    else if (p.tipo === 'livre') { a = p.ini; b = p.fim; if (!a || !b) return null; if (a > b) { ini = b; fim = a; } else { ini = a; fim = b; } antF = mais(ini, -1); antI = mais(ini, -(dif(ini, fim) + 1)); rot = faixa(ini, fim); }
    else {
      var n = p.tipo === 'mes' ? 1 : 3, d = dt(hoje); y = d.getFullYear(); m = d.getMonth();
      if (n === 3) m -= (m + 1) % 3;                                       // trimestres do BI: dez-fev, mar-mai, jun-ago, set-nov
      a = new Date(y, m + n * p.off, 1, 12); ini = iso(a); fim = iso(new Date(a.getFullYear(), a.getMonth() + n, 0, 12));
      antI = iso(new Date(a.getFullYear(), a.getMonth() - n, 1, 12)); antF = mais(ini, -1); b = dt(fim);
      rot = n === 1 ? MES[a.getMonth()] + ' de ' + a.getFullYear() : MES[a.getMonth()] + ' a ' + MES[b.getMonth()] + ' de ' + b.getFullYear();
      rot = rot.charAt(0).toUpperCase() + rot.slice(1);
    }
    var ate = fim > on ? on : fim, aberto = ate < fim;
    if (aberto && ate >= ini) { var c = mais(antI, dif(ini, ate)); if (c < antF) antF = c; }
    return { rot: rot, ini: ini, fim: fim, ate: ate, aberto: aberto, antI: antI, antF: antF, vazio: ate < ini };
  }

  // Soma um pedaço de dias. rows: [{ loja, data, q0, d0, q1, … }] na ordem de `sel`. Pura.
  // e = { sel (itens do cadastro), rows, lojas (GN_LOJAS sem Maglia), loja ('' = todas), ini, fim, fech }
  function somar(e) {
    var o = { q: 0, d: 0, rs: 0, semPreco: 0, porItem: {}, porLoja: [], porDia: {}, lanc: 0, faltam: 0, semLista: 0, fechado: {} }, L = {};
    var ini = e.ini < R.INICIO ? R.INICIO : e.ini;
    e.sel.forEach(function (c) { o.porItem[c.id] = { id: c.id, nome: nome(c), q: 0, d: 0, rs: 0, semPreco: 0 }; });
    e.lojas.forEach(function (l) { if (!e.loja || e.loja === l.userKey) L[l.userKey] = { loja: l, q: 0, d: 0, rs: 0, itens: {}, dias: {}, lanc: 0, faltam: [] }; });
    (e.rows || []).forEach(function (r) {
      var x = L[r.loja], dia = String(r.data).slice(0, 10); if (!x || dia < ini || dia > e.fim || x.dias[dia]) return;
      x.dias[dia] = 1; x.lanc++; o.lanc++; if (!(dia in o.porDia)) o.porDia[dia] = 0;
      e.sel.forEach(function (c, k) {
        if (r['q' + k] == null) { if (!c.desde || String(c.desde).slice(0, 10) <= R.CARDAPIO) o.semLista++; return; }
        var q = Number(r['q' + k]) || 0, d = Math.min(q, Number(r['d' + k]) || 0); if (!q) return;
        var p = window.gnFichas && window.gnFichas.precoEm ? window.gnFichas.precoEm(c, dia, r.loja) : Number(c.preco) || null, i = o.porItem[c.id], v = p == null ? 0 : p * q;
        [o, x, i].forEach(function (z) { z.q += q; z.d += d; z.rs += v; });
        if (p == null) { o.semPreco += q; i.semPreco += q; }
        x.itens[c.id] = (x.itens[c.id] || 0) + q; o.porDia[dia] += q;
      });
    });
    Object.keys(L).forEach(function (k) {
      var x = L[k];
      if (!x.loja.inativa) for (var s = ini; s <= e.fim; s = mais(s, 1)) if (!x.dias[s] && !(window.gnLojaFechadaEm && window.gnLojaFechadaEm(e.fech, s, k))) x.faltam.push(s);
      o.faltam += x.faltam.length;
      if (!x.loja.inativa || x.q || e.loja) o.porLoja.push(x);
    });
    // Dia em que nenhuma das lojas escolhidas abriu (Natal): é "fechado", não falta de lançamento.
    var ab = Object.keys(L).filter(function (k) { return !L[k].loja.inativa; });
    if (ab.length && window.gnLojaFechadaEm) for (var z = ini; z <= e.fim; z = mais(z, 1)) if (!(z in o.porDia) && ab.every(function (k) { return window.gnLojaFechadaEm(e.fech, z, k); })) o.fechado[z] = 1;
    o.nFechado = Object.keys(o.fechado).length;
    o.porLoja.sort(function (a, b) { return b.q - a.q || a.loja.display.localeCompare(b.loja.display); });
    o.itens = e.sel.map(function (c) { return o.porItem[c.id]; }).sort(function (a, b) { return b.q - a.q || a.nome.localeCompare(b.nome); });
    return o;
  }
  // Até 10 dias: dia a dia. Até 4 meses: semana. Mais que isso: mês.
  function evolucao(porDia, ini, fim, fechado) {
    var n = dif(ini, fim) + 1, m = n <= 10 ? 'dia' : n <= 125 ? 'semana' : 'mes', out = [], s = ini < R.INICIO ? R.INICIO : ini;
    while (s <= fim) {
      var f = m === 'dia' ? s : m === 'semana' ? mais(seg(s), 6) : iso(new Date(+s.slice(0, 4), +s.slice(5, 7), 0, 12)); if (f > fim) f = fim;
      var q = 0, tem = false; for (var x = s; x <= f; x = mais(x, 1)) if (x in porDia) { tem = true; q += porDia[x]; }
      out.push({ rot: m === 'dia' ? DIA[dt(s).getDay()].slice(0, 3) + ' ' + dm(s) : m === 'mes' ? MES[+s.slice(5, 7) - 1] : faixa(s, f), q: q, tem: tem, fechado: !tem && m === 'dia' && !!(fechado || {})[s] }); s = mais(f, 1);
    }
    return { modo: m, linhas: out };
  }
  // O resultado inteiro. e.antes = linhas do período anterior (ou null se a leitura falhou).
  function calcular(e) {
    var P = e.P, base = { sel: e.sel, lojas: e.lojas, loja: e.loja, fech: e.fech };
    var A = somar(Object.assign({ rows: e.rows, ini: P.ini, fim: P.ate }, base)), D = { P: P, A: A, ev: evolucao(A.porDia, P.ini, P.ate, A.fechado) };
    var com = R.INICIO; e.sel.forEach(function (c) { var d = c.desde && String(c.desde).slice(0, 10); if (d && d <= R.CARDAPIO && d > com) com = d; });
    D.comeca = P.ini < com ? com : null;                                  // o período pede dias de antes do lançamento existir
    if (P.antI >= com && !D.comeca && e.antes) {
      var B = somar(Object.assign({ rows: e.antes, ini: P.antI, fim: P.antF }, base));
      if (B.lanc && !B.semLista) D.B = B;
    }
    if (D.B) D.pct = D.B.q ? (A.q / D.B.q - 1) * 100 : null;
    D.melhor = null; Object.keys(A.porDia).sort().forEach(function (d) { if (A.porDia[d] > (D.melhor ? D.melhor.q : 0)) D.melhor = { dia: d, q: A.porDia[d] }; });
    D.zerados = Object.keys(A.porDia).filter(function (d) { return !A.porDia[d]; }).length; D.dias = Object.keys(A.porDia).length;
    return D;
  }
  function valEv(e) { return e.tem ? nq(e.q) : e.fechado ? 'fechado' : 'sem lançamento'; }
  function difTxt(D) {
    if (!D.B) return '';
    var s = D.pct == null ? '' : ' (' + (D.pct >= 0 ? '+' : '−') + nq(Math.abs(Math.round(D.pct * 10) / 10)) + '%)';
    return 'Antes, ' + faixa(D.P.antI, D.P.antF) + ': ' + nq(D.B.q) + s;
  }

  // ── Leitura ────────────────────────────────────────────────────────────────
  function get(rota) { return window.gnFetchJson(SB_URL + '/rest/v1/' + rota, { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, 'vendaproduto', null); }
  function linhas(sel, ini, fim) {
    var cols = encodeURIComponent('loja,data,' + sel.map(function (c, k) { return 'q' + k + ':itens->' + c.id + '->>q,d' + k + ':itens->' + c.id + '->>qd'; }).join(',')), out = [];
    function pag(n) {
      return get('gn_vendidos_diario?select=' + cols + '&data=gte.' + ini + '&data=lte.' + fim + '&order=data,loja&limit=' + R.PAGINA + '&offset=' + n * R.PAGINA)
        .then(function (r) { if (!Array.isArray(r)) return null; out = out.concat(r); return r.length < R.PAGINA ? out : pag(n + 1); });
    }
    return fim < ini ? Promise.resolve([]) : pag(0);
  }
  function cadastro() {
    return get('gn_vendidos_itens?select=id,grupo,categoria,nome,preco,preco_hist,por_loja,ativo,ate,desde,ordem&order=grupo,ordem,nome').then(function (r) {
      return Array.isArray(r) ? r.filter(function (c) { return /^[a-z0-9_]+$/i.test(c.id) && (c.ativo !== false || c.ate || Object.keys(c.por_loja || {}).length); }) : null;
    });
  }

  // ── Mensagem e PDF ─────────────────────────────────────────────────────────
  function titulo(st) { return st.nome ? st.nome.charAt(0).toUpperCase() + st.nome.slice(1) : st.sel.length === 1 ? nome(st.sel[0]) : st.sel.length + ' produtos'; }
  function onde(st, lojas) { var l = lojas.filter(function (x) { return x.userKey === st.loja; })[0]; return l ? l.display : 'Todas as lojas'; }
  function destaques(st, D) {
    var o = [], A = D.A; if (!A.q) return o;
    if (A.itens.length > 1 && A.itens[0].q > A.itens[1].q) o.push(A.itens[0].nome + ' é o que mais sai: ' + Math.round(A.itens[0].q / A.q * 100) + '% do total');
    if (!st.loja && A.porLoja.length > 1 && A.porLoja[0].q > A.porLoja[1].q) o.push('Loja que mais vendeu: ' + A.porLoja[0].loja.display + ', com ' + nq(A.porLoja[0].q));
    if (D.melhor && D.dias > 1) o.push('Melhor dia: ' + DIA[dt(D.melhor.dia).getDay()] + ', ' + dm(D.melhor.dia) + ', com ' + nq(D.melhor.q));
    if (st.loja && D.zerados) o.push('Em ' + D.zerados + ' dos ' + D.dias + ' dias lançados não saiu nenhum');
    return o;
  }
  function avisos(st, D) {
    var o = [], A = D.A;
    if (D.comeca) o.push('Os lançamentos ' + (st.sel.length === 1 ? 'deste produto' : 'destes produtos') + ' começam em ' + dma(D.comeca) + '. Antes disso não há número.');
    if (A.faltam) o.push(A.porLoja.filter(function (x) { return x.faltam.length; }).map(function (x) { return x.loja.display + ': ' + (x.faltam.length <= 4 ? x.faltam.map(dm).join(', ') : x.faltam.length + ' dias'); }).join(' · ') + ' sem lançamento. Não é venda zero.');
    if (A.semPreco) o.push(nq(A.semPreco) + (A.semPreco === 1 ? ' vendido está' : ' vendidos estão') + ' sem preço no cadastro e fora do valor em R$: ' + A.itens.filter(function (i) { return i.semPreco; }).map(function (i) { return i.nome; }).join(', ') + '.');
    if (D.B && D.B.nFechado !== A.nFechado) o.push('Dias de loja fechada: ' + A.nFechado + ' neste período e ' + D.B.nFechado + ' no anterior. Isso pesa na comparação.');
    if (D.B && D.B.faltam) o.push('No período anterior faltam ' + pl(D.B.faltam, 'lançamento', 'lançamentos') + ' de loja: a comparação fica aproximada.');
    return o;
  }
  function texto(st, D, lojas) {
    var A = D.A, l = ['🍽️ *' + titulo(st) + ' | ' + onde(st, lojas) + '*', 'Vendas de ' + faixa(D.comeca && D.comeca <= D.P.ate ? D.comeca : D.P.ini, D.P.ate), '', '*Total: ' + nq(A.q) + '* (' + rs(A.rs) + ')', 'Salão: ' + nq(A.q - A.d) + ' | Delivery: ' + nq(A.d)];
    if (D.B) l.push(difTxt(D));
    var lista = function (t, v) { if (v.length) l.push('', '*' + t + '*'); v.forEach(function (x) { l.push('• ' + x); }); };
    if (A.itens.length > 1) lista('Por produto', A.itens.map(function (i) { return i.nome + ': *' + nq(i.q) + '*' + (i.rs ? ' (' + rs(i.rs) + ')' : ''); }));
    if (!st.loja) lista('Por loja', A.porLoja.map(function (x) { return x.loja.display + ': *' + (x.lanc ? nq(x.q) : 'sem lançamento') + '*'; }));
    if (D.ev.linhas.length > 1) lista(D.ev.modo === 'dia' ? 'Por dia' : D.ev.modo === 'mes' ? 'Por mês' : 'Por semana', D.ev.linhas.map(function (e) { return e.rot + ': ' + valEv(e); }));
    lista('Destaques', destaques(st, D)); lista('Atenção', avisos(st, D));
    l.push('', 'Fonte: vendidos lançados pelas lojas no app.');
    return l.join('\n');
  }
  function pdf(st, D, lojas) {
    var A = D.A, th = 'padding:6px;border-bottom:2px solid #d1d5db;font-size:12px;text-align:', td = 'padding:6px;border-bottom:1px solid #e5e7eb;font-size:12px;text-align:';
    var tab = function (cab, ls) { return '<table style="width:100%;border-collapse:collapse;margin:0 0 14px"><thead><tr>' + cab.map(function (c, k) { return '<th style="' + th + (k ? 'right' : 'left') + '">' + c + '</th>'; }).join('') + '</tr></thead><tbody>' + ls.map(function (r) { return '<tr>' + r.map(function (c, k) { return '<td style="' + td + (k ? 'right' : 'left') + '">' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'; };
    var d = destaques(st, D), a = avisos(st, D), li = function (t, v) { return v.length ? '<p style="font-size:12px;margin:0 0 10px"><b>' + t + '</b><br>' + v.map(function (x) { return '• ' + esc(x); }).join('<br>') + '</p>' : ''; };
    return { titulo: '🍽️ ' + esc(titulo(st)), tituloDoc: 'Venda por produto', subtitulo: esc(onde(st, lojas)) + ' · ' + faixa(D.P.ini, D.P.ate),
      kpis: [{ label: 'Total', valor: nq(A.q) }, { label: 'Valor', valor: rs(A.rs) }, { label: 'Salão', valor: nq(A.q - A.d) }, { label: 'Delivery', valor: nq(A.d) }],
      html: (D.B ? '<p style="font-size:12px">' + esc(difTxt(D)) + '</p>' : '') + tab(['Produto', 'Qtd', 'Delivery', 'Valor'], A.itens.map(function (i) { return [i.nome, nq(i.q), nq(i.d), i.semPreco ? 'sem preço' : rs(i.rs)]; })) +
        (st.loja ? '' : tab(['Loja', 'Qtd', 'Delivery', 'Valor'], A.porLoja.map(function (x) { return x.lanc ? [x.loja.display, nq(x.q), nq(x.d), rs(x.rs)] : [x.loja.display, 'sem lançamento', '', '']; }))) +
        (D.ev.linhas.length > 1 ? tab([D.ev.modo === 'dia' ? 'Dia' : D.ev.modo === 'mes' ? 'Mês' : 'Semana', 'Qtd'], D.ev.linhas.map(function (e) { return [e.rot, valEv(e)]; })) : '') + li('Destaques', d) + li('Atenção', a) };
  }

  // ── Tela ───────────────────────────────────────────────────────────────────
  var mem = null;     // a escolha continua se a pessoa troca de aba e volta
  // A mesma pesquisa abre em dois lugares (Vendidos e Estoque), com uma escolha só. `dono` é a tela que está em
  // dia com a escolha; ao voltar para a outra, reabrir() redesenha. Quem está em dia não perde o que digita.
  var dono = null;
  function soltar(el) { if (dono === el) dono = null; }
  function reabrir(el) { return dono === el ? Promise.resolve() : painel(el); }
  function hojeIso() { return iso(new Date()); }
  function novo() { return { sel: [], nome: '', b: '', loja: '', p: { tipo: 'semana', off: dt(hojeIso()).getDay() === 1 ? -1 : 0, ini: '', fim: '' }, D: null, msg: '', vez: 0 }; }
  function lojasVP() { return (window.GN_LOJAS || []).filter(function (l) { return l.userKey !== 'MAGLIA'; }); }
  var CAMPO = 'width:100%;box-sizing:border-box;min-height:44px;font-size:16px;border:1px solid var(--b1,rgba(0,0,0,.15));border-radius:12px;padding:0 12px;background:var(--s2,#fff);color:var(--t1,#111)';
  function bt(on, at, t) { return '<button type="button" ' + at + ' style="min-height:44px;border:1px solid var(--b1,rgba(0,0,0,.15));border-radius:22px;padding:0 14px;font-size:13px;font-weight:700;cursor:pointer;max-width:100%;background:' + (on ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (on ? '#fff' : 'var(--t2,#334155)') + '">' + t + '</button>'; }
  function tit(t) { return '<div style="font-size:13px;font-weight:800;color:var(--t1,#111);margin:18px 0 6px">' + t + '</div>'; }

  function painel(el) {
    dono = el;
    var st = mem && mem.dia === hojeIso() ? mem : (mem = Object.assign(novo(), { dia: hojeIso() }));
    if (st.cad) { quadro(el, st); return Promise.resolve(); }
    el.innerHTML = '<div class="vp-msg" style="padding:16px;font-size:13px;color:var(--t3,#64748b)">Carregando os produtos…</div>';
    return cadastro().then(function (c) {
      if (!el.isConnected) { if (c) st.cad = c; soltar(el); return; }
      if (!c) { el.querySelector('.vp-msg').textContent = 'Não deu para carregar os produtos agora. Troque de aba e volte.'; soltar(el); return; }
      st.cad = c; quadro(el, st);
    });
  }
  function quadro(el, st) {
    el.innerHTML = '<div style="font-size:16px;font-weight:800;color:var(--t1,#111)">Quanto vendeu de cada produto</div>' +
      '<div style="font-size:12px;line-height:1.5;color:var(--t2,#334155);margin:3px 0 10px">Escolha um ou mais produtos. Vale o que as lojas lançam em Vendidos.</div>' +
      '<div class="vp-sel" style="display:flex;flex-wrap:wrap;gap:6px"></div>' +
      '<input class="vp-busca" type="search" placeholder="Buscar: baião, hambúrguer, cabrinha…" aria-label="Buscar produto" style="' + CAMPO + ';margin-top:8px"><div class="vp-achou"></div>' +
      tit('Período') + '<div class="vp-per"></div>' + tit('Loja') + '<select class="vp-loja" aria-label="Loja" style="' + CAMPO + '"><option value="">Todas as lojas</option>' + lojasVP().map(function (l) { return '<option value="' + esc(l.userKey) + '"' + (st.loja === l.userKey ? ' selected' : '') + '>' + esc(l.display) + (l.inativa ? ' (inativa)' : '') + '</option>'; }).join('') + '</select><div class="vp-res" aria-live="polite"></div>';
    var bus = el.querySelector('.vp-busca'); bus.value = st.b;
    bus.oninput = function () { st.b = bus.value; achou(el, st); };
    el.querySelector('.vp-loja').onchange = function () { st.loja = this.value; if (st.rows) { conta(st); resultado(el, st); } };
    escolhidos(el, st); achou(el, st); per(el, st);
    if (st.D) resultado(el, st); else ler(el, st);
  }
  function mudouSel(el, st, nm) { st.nome = nm || ''; escolhidos(el, st); achou(el, st); ler(el, st); }
  function escolhidos(el, st) {
    var c = el.querySelector('.vp-sel');
    c.innerHTML = st.sel.map(function (i) { return bt(true, 'data-vp-tira="' + esc(i.id) + '" aria-label="Tirar ' + esc(nome(i)) + '"', esc(nome(i)) + ' ✕'); }).join('') + (st.sel.length > 1 ? bt(false, 'data-vp-limpar', 'Limpar') : '');
    c.querySelectorAll('[data-vp-tira]').forEach(function (b) { b.onclick = function () { st.sel = st.sel.filter(function (i) { return i.id !== b.getAttribute('data-vp-tira'); }); mudouSel(el, st); }; });
    var l = c.querySelector('[data-vp-limpar]'); if (l) l.onclick = function () { st.sel = []; mudouSel(el, st); };
  }
  function achou(el, st) {
    var c = el.querySelector('.vp-achou'), a = buscar(st.cad, st.b), tem = {}; st.sel.forEach(function (i) { tem[i.id] = 1; });
    var falta = a.filter(function (i) { return !tem[i.id]; }), cabe = st.sel.length + falta.length <= R.MAX_ITENS;
    c.innerHTML = !st.b.trim() ? '' : !a.length ? '<div class="vp-nada" style="padding:10px 0;font-size:12px;color:var(--t3,#64748b)">Nenhum produto com esse nome.</div>' :
      (falta.length > 1 && cabe ? '<div style="margin:8px 0 2px">' + bt(false, 'data-vp-todos', 'Marcar os ' + falta.length) + '</div>' : falta.length > 1 ? '<div style="margin:8px 0 2px;font-size:12px;color:var(--t3,#64748b)">São muitos de uma vez (o limite é ' + R.MAX_ITENS + '). Escolha um a um ou escreva mais do nome.</div>' : '') +
      '<div style="max-height:290px;overflow:auto;margin-top:4px">' + a.map(function (i) {
        return '<button type="button" class="vp-item" data-vp-item="' + esc(i.id) + '" aria-pressed="' + !!tem[i.id] + '" style="display:flex;gap:10px;align-items:center;width:100%;min-height:44px;text-align:left;background:none;border:0;border-top:1px solid var(--b1,rgba(0,0,0,.1));padding:8px 2px;font-size:13px;font-weight:700;color:var(--t1,#111);cursor:pointer"><span aria-hidden="true">' + (tem[i.id] ? '☑' : '☐') + '</span><span style="min-width:0;overflow-wrap:anywhere">' + esc(nome(i)) + (i.ativo === false && i.ate ? ' <span style="font-weight:400;color:var(--t3,#64748b)">saiu em ' + dm(String(i.ate)) + '</span>' : '') + '</span></button>';
      }).join('') + '</div>';
    c.querySelectorAll('[data-vp-item]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-vp-item');
        if (tem[id]) st.sel = st.sel.filter(function (i) { return i.id !== id; });
        else if (st.sel.length < R.MAX_ITENS) st.sel = st.sel.concat(st.cad.filter(function (i) { return i.id === id; }));
        var rol = c.lastElementChild.scrollTop; mudouSel(el, st); if (c.lastElementChild) c.lastElementChild.scrollTop = rol;
      };
    });
    var t = c.querySelector('[data-vp-todos]');
    if (t) t.onclick = function () { var nm = st.sel.length ? '' : st.b.trim(); st.sel = st.sel.concat(falta); st.b = ''; el.querySelector('.vp-busca').value = ''; mudouSel(el, st, nm); };
  }
  function per(el, st) {
    var c = el.querySelector('.vp-per'), P = periodo(st.p, hojeIso()), livre = st.p.tipo === 'livre';
    c.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:6px">' + [['semana', 'Semana'], ['mes', 'Mês'], ['tri', 'Trimestre'], ['livre', 'Escolher datas']].map(function (x) { return bt(st.p.tipo === x[0], 'data-vp-per="' + x[0] + '"', x[1]); }).join('') + '</div>' +
      (livre ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><label style="font-size:12px;color:var(--t2,#334155);min-width:0">De<input type="date" class="vp-de" value="' + esc(st.p.ini) + '" min="' + R.INICIO + '" max="' + mais(hojeIso(), -1) + '" style="' + CAMPO + '"></label><label style="font-size:12px;color:var(--t2,#334155);min-width:0">Até<input type="date" class="vp-ate" value="' + esc(st.p.fim) + '" min="' + R.INICIO + '" max="' + mais(hojeIso(), -1) + '" style="' + CAMPO + '"></label></div>'
        : '<div style="display:flex;align-items:center;gap:8px;margin-top:8px">' + bt(false, 'data-vp-nav="-1" aria-label="Período anterior"', '‹') + '<b class="vp-rot" style="flex:1;text-align:center;font-size:14px;color:var(--t1,#111)">' + esc(P.rot) + '</b>' + bt(false, 'data-vp-nav="1" aria-label="Próximo período"' + (st.p.off >= 0 ? ' disabled' : ''), st.p.off >= 0 ? '<span style="opacity:.3">›</span>' : '›') + '</div>');
    c.querySelectorAll('[data-vp-per]').forEach(function (b) {
      b.onclick = function () {
        var t = b.getAttribute('data-vp-per');
        if (t === 'livre' && P && !P.vazio) { st.p.ini = P.ini < R.INICIO ? R.INICIO : P.ini; st.p.fim = P.ate; }
        st.p.tipo = t; st.p.off = t === 'semana' && dt(hojeIso()).getDay() === 1 ? -1 : 0; per(el, st); ler(el, st);
      };
    });
    c.querySelectorAll('[data-vp-nav]').forEach(function (b) { b.onclick = function () { var n = st.p.off + (+b.getAttribute('data-vp-nav')); if (n > 0) return; st.p.off = n; per(el, st); ler(el, st); }; });
    if (livre) ['de', 'ate'].forEach(function (k) { c.querySelector('.vp-' + k).onchange = function () { st.p[k === 'de' ? 'ini' : 'fim'] = this.value; ler(el, st); }; });
  }
  function conta(st) { st.D = calcular({ sel: st.sel, rows: st.rows, antes: st.antes, lojas: lojasVP(), loja: st.loja, P: st.P, fech: st.fech }); }
  function ler(el, st) {
    var P = periodo(st.p, hojeIso()), vez = ++st.vez, sel = st.sel; st.D = null; st.rows = null; st.msg = '';
    if (!sel.length) st.msg = 'Escolha um produto para ver a venda.';
    else if (!P) st.msg = 'Escolha as duas datas.';
    else if (P.vazio) st.msg = 'Este período ainda não tem dia lançado.';
    else if (P.ate < R.INICIO) st.msg = 'Os vendidos começaram a ser lançados em ' + dma(R.INICIO) + '. Antes disso não há número.';
    else if (dif(P.ini, P.fim) >= R.MAX_DIAS) st.msg = 'Escolha até ' + R.MAX_DIAS + ' dias.';
    if (st.msg) { resultado(el, st); return Promise.resolve(); }
    st.msg = 'Buscando…'; resultado(el, st);
    return Promise.all([linhas(sel, P.ini, P.ate), P.antI >= R.INICIO ? linhas(sel, P.antI, P.antF) : null, get('gn_lojas_fechadas?select=data,loja_slug&data=gte.' + (P.antI < P.ini ? P.antI : P.ini) + '&data=lte.' + P.ate)]).then(function (r) {
      if (vez !== st.vez) return;                                         // já pediu outra coisa: esta resposta não vale
      if (!r[0] || !r[2]) { st.msg = 'Não deu para buscar agora. Confira a internet e tente de novo.'; st.erro = true; }
      else { st.msg = ''; st.P = P; st.rows = r[0]; st.antes = r[1]; st.fech = r[2]; conta(st); }
      if (el.isConnected) resultado(el, st); else soltar(el);             // saiu da aba no meio da busca
    });
  }
  function barra(rot, v, max, dir, x) {
    return '<div class="vp-l" ' + (x || '') + ' style="padding:8px 0;border-top:1px solid var(--b1,rgba(0,0,0,.1))"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><span style="min-width:0;overflow-wrap:anywhere;font-size:13px;font-weight:700;color:var(--t1,#111)">' + rot + '</span><span style="white-space:nowrap;font-size:14px;font-weight:800;color:var(--t1,#111)">' + v + '</span></div>' +
      (max == null ? '' : '<div style="height:6px;border-radius:3px;background:var(--fill-sutil,rgba(0,0,0,.06));margin-top:4px"><div style="height:6px;border-radius:3px;width:' + max.toFixed(1) + '%;background:var(--accent,#2563eb)"></div></div>') + (dir ? '<div style="font-size:12px;color:var(--t3,#64748b);margin-top:3px">' + dir + '</div>' : '') + '</div>';
  }
  function resultado(el, st) {
    var c = el.querySelector('.vp-res'), D = st.D; if (!c) return;
    if (!D) {
      c.innerHTML = '<div class="vp-msg" style="padding:18px 0;font-size:13px;color:var(--t3,#64748b)">' + esc(st.msg) + (st.erro ? '<div style="margin-top:10px">' + bt(false, 'data-vp-denovo', 'Tentar de novo') + '</div>' : '') + '</div>';
      var n = c.querySelector('[data-vp-denovo]'); st.erro = false; if (n) n.onclick = function () { ler(el, st); }; return;
    }
    var A = D.A, mI = Math.max.apply(null, A.itens.map(function (i) { return i.q; }).concat(1)), mL = Math.max.apply(null, A.porLoja.map(function (x) { return x.q; }).concat(1)), mE = Math.max.apply(null, D.ev.linhas.map(function (e) { return e.q; }).concat(1)), av = avisos(st, D), ds = destaques(st, D);
    var nm = {}; A.itens.forEach(function (i) { nm[i.id] = i.nome; });
    c.innerHTML = '<div class="vp-total" style="background:var(--fill-sutil,rgba(0,0,0,.04));border-radius:14px;padding:14px;margin-top:14px"><div style="font-size:13px;font-weight:700;color:var(--t2,#334155);overflow-wrap:anywhere">' + esc(titulo(st)) + ' · ' + esc(onde(st, lojasVP())) + ' · ' + faixa(D.P.ini, D.P.ate) + '</div>' +
      '<div class="vp-n" style="font-size:38px;font-weight:800;line-height:1.15;color:var(--t1,#111)">' + (A.lanc ? nq(A.q) : '—') + '</div><div style="font-size:14px;font-weight:700;color:var(--t1,#111)">' + rs(A.rs) + '</div>' +
      '<div style="font-size:13px;color:var(--t2,#334155);margin-top:4px">Salão ' + nq(A.q - A.d) + ' · Delivery ' + nq(A.d) + '</div>' + (D.B ? '<div class="vp-antes" style="font-size:13px;color:var(--t2,#334155);margin-top:4px">' + esc(difTxt(D)) + '</div>' : '<div class="vp-antes" style="font-size:12px;color:var(--t3,#64748b);margin-top:4px">Sem período anterior completo para comparar.</div>') + '</div>' +
      (av.length ? '<div class="vp-aviso" style="font-size:12px;line-height:1.5;color:var(--txt-amber,#b45309);margin-top:8px;overflow-wrap:anywhere">' + av.map(esc).join('<br>') + '</div>' : '') +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">' + bt(false, 'data-vp-wpp', '📲 WhatsApp') + bt(false, 'data-vp-pdf', '📄 PDF') + (window.gnRelatorioPDFCompartilhar ? bt(false, 'data-vp-pdfw', '📄📲 PDF no WhatsApp') : '') + '</div>' +
      (A.itens.length > 1 ? tit('Por produto') + '<div class="vp-prod">' + A.itens.map(function (i) { return barra(esc(i.nome), nq(i.q), i.q / mI * 100, (i.semPreco ? 'sem preço' : rs(i.rs)) + ' · delivery ' + nq(i.d)); }).join('') + '</div>' : '') +
      (st.loja ? '' : tit('Por loja') + '<div class="vp-lojas">' + A.porLoja.map(function (x) {
        var it = Object.keys(x.itens).sort(function (a, b) { return x.itens[b] - x.itens[a]; });
        return barra(esc(x.loja.display), x.lanc ? nq(x.q) : 'sem lançamento', x.q / mL * 100, (x.lanc ? rs(x.rs) + ' · delivery ' + nq(x.d) : '') + (A.itens.length > 1 && it.length ? '<br>' + it.slice(0, 4).map(function (i) { return esc(nm[i]) + ' ' + nq(x.itens[i]); }).join(' · ') + (it.length > 4 ? ' · e mais ' + (it.length - 4) : '') : ''), 'data-vp-l="' + esc(x.loja.userKey) + '"');
      }).join('') + '</div>') +
      (D.ev.linhas.length > 1 ? tit(D.ev.modo === 'dia' ? 'Por dia' : D.ev.modo === 'mes' ? 'Por mês' : 'Por semana') + '<div class="vp-ev">' + D.ev.linhas.map(function (e) { return barra(e.rot, valEv(e), e.q / mE * 100); }).join('') + '</div>' : '') +
      (ds.length ? tit('Destaques') + '<div class="vp-dest" style="font-size:13px;line-height:1.6;color:var(--t2,#334155)">' + ds.map(function (x) { return '• ' + esc(x); }).join('<br>') + '</div>' : '');
    c.querySelector('[data-vp-wpp]').onclick = function () { window.open('https://wa.me/?text=' + encodeURIComponent(texto(st, D, lojasVP())), '_blank'); };
    c.querySelector('[data-vp-pdf]').onclick = function () { window.gnRelatorioPDF(pdf(st, D, lojasVP())); };
    var w = c.querySelector('[data-vp-pdfw]'); if (w) w.onclick = function () { window.gnRelatorioPDFCompartilhar(pdf(st, D, lojasVP())); };
  }
  window.gnVendaProduto = { REGRA: R, buscar: buscar, periodo: periodo, calcular: calcular, evolucao: evolucao, texto: texto, pdf: pdf, painel: painel, reabrir: reabrir, _limpar: function () { mem = null; } };
})();
