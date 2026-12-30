/* 🩺 Painel › Equipe › Faltas × 5x2: a escala 5x2 (desde 14/12/2026) mudou as faltas e os atestados? (30/12/2026)
   Pedido do dono: "comparativo após a entrada da escala 5x2 (…) se estamos tendo mais atestado e menos faltas" e
   "colocar isso no painel de gestão, pra acompanhar semana a semana e gerar relatórios".

   Só leitura: tudo sai da ESCALA que o Painel já baixa (_dashComissoesAll). ANTES = as 8 semanas de 19/10 a 13/12/2026,
   sempre as mesmas. DEPOIS = semanas FECHADAS desde 14/12 (todas, as 4 últimas ou só a última). Regras:
   - Conta por 100 dias de trabalho: na 5x2 a pessoa trabalha menos dias, e comparar só o total favoreceria o depois.
   - "Caiu" ou "subiu" só quando a taxa muda 15% E o número de pessoas muda 10% (REGRA). Uma pessoa afastada por um mês
     muda os dias da loja sem mudar a equipe.
   - Loja que não marcou nenhuma falta nem atestado nas 8 semanas de antes não tem base e fica fora do total: é falta de
     lançamento, não equipe perfeita (Itaquera).
   - Dia de loja fechada não conta. Falta marcada nesse dia é avisada, porque falta corta comissão.
   - Semana sem escala salva não vira zero. Maglia e loja inativa fora. WhatsApp e PDF saem SEM NOME (atestado é saúde).
   Teste: tests/e2e/e2e_painel_5x2.js. */
(function () {
  'use strict';
  var REGRA = { ini: '2026-12-14', antes: 8, taxa: .15, gente: .10, dias: 1.5, longo: 7, cedo: 4 };
  var TRAB = ['PRESENTE', 'MEIO TURNO', 'JOVEM APRENDIZ', 'JUSTIFICATIVA', 'SUSPENSÃO', 'FALTA', 'ATESTADO'];
  var S = { per: 'tudo', aberta: null, fech: null, lendo: false, erro: false };
  var esc = function (s) { return window.escapeHtml(String(s === null || s === undefined ? '' : s)); };
  var iso = function (d) { return d.y + '-' + ('0' + d.m).slice(-2) + '-' + ('0' + d.d).slice(-2); };
  var dm = function (s) { return s.slice(8, 10) + '/' + s.slice(5, 7); };
  var N = function (v) { return v === null ? '–' : (Math.round(v * 10) / 10).toLocaleString('pt-BR'); };
  var pl = function (n, um, v) { return n + ' ' + (n === 1 ? um : v); };
  var ROT = { A: 'Atestado', F: 'Falta' };

  // ── A conta (pura) ──
  // Uma semana de uma loja; null = a escala da semana não foi salva.
  function semanaDe(all, idx, dias, fechado) {
    var w = (all || {})[String(idx)], fs = w && Array.isArray(w.funcs) ? w.funcs.filter(function (f) { return f && f.nome && String(f.nome).trim() && !f.arquivado && Array.isArray(f.dias); }) : [];
    if (!fs.length) return null;
    var r = { idx: idx, esc: 0, F: 0, A: 0, pF: 0, pA: 0, duas: 0, conta2: 0, fechF: [], pes: [] };
    fs.forEach(function (f) {
      var p = { nome: String(f.nome).trim().replace(/\s+/g, ' '), F: 0, A: 0, W: 0, dias: { F: [], A: [], W: [] } }, folgas = 0, cheia = true;
      for (var i = 0; i < 7; i++) {
        var v = f.dias[i] || 'PRESENTE', fe = fechado(dias[i]);
        if (v === 'FOLGA') folgas++; else if (TRAB.indexOf(v) < 0) cheia = false;
        if (fe) { if (v === 'FALTA') r.fechF.push({ nome: p.nome, dia: dias[i] }); continue; }
        if (TRAB.indexOf(v) < 0) continue;
        r.esc++;
        var t = v === 'FALTA' ? 'F' : v === 'ATESTADO' ? 'A' : 'W';
        p[t]++; p.dias[t].push(dias[i]); if (t !== 'W') r[t]++;
      }
      if (p.F) r.pF++; if (p.A) r.pA++;
      if (cheia && !window.gnForaDo5x2(f)) { r.conta2++; if (folgas >= 2) r.duas++; }
      r.pes.push(p);
    });
    return r;
  }
  // Maior sequência do mesmo tipo sem nenhum dia trabalhado no meio (folga não interrompe).
  function sequencia(p, t) {
    var o = p.dias[t === 'F' ? 'A' : 'F'].concat(p.dias.W), m = {}, max = 0, n = 0;
    p.dias[t].forEach(function (d) { m[d] = 1; }); o.forEach(function (d) { if (!m[d]) m[d] = 2; });
    Object.keys(m).sort().forEach(function (d) { n = m[d] === 1 ? n + 1 : 0; if (n > max) max = n; });
    return max;
  }
  function resumo(ws) {
    var r = { n: ws.length, esc: 0, F: 0, A: 0, pF: 0, pA: 0 };
    ws.forEach(function (w) { ['esc', 'F', 'A', 'pF', 'pA'].forEach(function (k) { r[k] += w[k]; }); });
    return r;
  }
  // {antes, depois: dias por semana, pessoas por semana e taxa; v: 'caiu' | 'subiu' | 'igual' | 'sem'}
  function comparar(a, d, t) {
    var f = function (r) { return r.n && r.esc ? { dias: r[t] / r.n, gente: r['p' + t] / r.n, taxa: 100 * r[t] / r.esc } : null; };
    var x = f(a), y = f(d), o = { antes: x, depois: y, v: 'sem' };
    if (!x || !y) return o;
    var mudou = function (s) {
      var tx = x.taxa ? s * (y.taxa - x.taxa) / x.taxa >= REGRA.taxa : s > 0 && y.taxa > 0, g = x.gente ? s * (y.gente - x.gente) / x.gente >= REGRA.gente : s > 0 && y.gente > 0;
      return tx && g && s * (y.dias - x.dias) >= REGRA.dias;
    };
    o.v = mudou(-1) ? 'caiu' : mudou(1) ? 'subiu' : 'igual';
    return o;
  }
  // cal = calendário das semanas; per = 'tudo' | 'quatro' | 'uma'.
  function montar(rows, lojas, cal, hoje, per, fechado) {
    var ini = cal.findIndex(function (s) { return iso(s.days[0]) === REGRA.ini; }), fim = ini - 1;
    while (cal[fim + 1] && iso(cal[fim + 1].days[6]) < hoje) fim++;
    var de = per === 'uma' ? fim : per === 'quatro' ? Math.max(ini, fim - 3) : ini, faixa = function (a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; };
    var iA = faixa(ini - REGRA.antes, ini - 1), iD = faixa(Math.max(ini, de), fim), iT = faixa(ini, fim);
    var ls = lojas.map(function (l) {
      var row = rows.filter(function (r) { return r.loja === l.comKey; })[0], all = row && row.all_data, w = {};
      iA.concat(iT).forEach(function (i) { w[i] = semanaDe(all, i, cal[i].days.map(iso), function (d) { return !!fechado(d, l); }); });
      var pega = function (is) { return is.map(function (i) { return w[i]; }).filter(Boolean); };
      var a = resumo(pega(iA)), d = resumo(pega(iD)), x = { l: l, sem: w, antes: a, depois: d, semBase: a.F + a.A === 0, faltando: iD.filter(function (i) { return !w[i]; }) };
      x.F = comparar(a, d, 'F'); x.A = comparar(a, d, 'A');
      var ult = w[fim]; x.duas = ult && ult.conta2 ? ult.duas / ult.conta2 : null;
      x.zerou = !x.semBase && !!ult && ult.F + ult.A === 0 && (a.F + a.A) / a.n >= 3;
      x.fechF = pega(iD).reduce(function (o, s) { return o.concat(s.fechF); }, []);
      var gente = function (is) { return window.gnOcorPessoas.juntar(pega(is).reduce(function (o, s) { return o.concat(s.pes); }, []), all, ['F', 'A', 'W']); };
      x.pessoas = gente(iD).filter(function (p) { return p.F || p.A; }).sort(function (p, q) { return (q.F + q.A) - (p.F + p.A) || (p.nome < q.nome ? -1 : 1); });
      // Casos longos: olha a linha do tempo inteira, senão quem emenda antes e depois passaria despercebido.
      var longo = function (is) { var o = { F: 0, A: 0 }; gente(iA.concat(iT)).forEach(function (p) { ['F', 'A'].forEach(function (t) { if (sequencia(p, t) < REGRA.longo) return; var ds = {}; is.forEach(function (i) { cal[i].days.forEach(function (z) { ds[iso(z)] = 1; }); }); o[t] += p.dias[t].filter(function (z) { return ds[z]; }).length; }); }); return o; };
      x.longoA = longo(iA); x.longoD = longo(iD);
      return x;
    });
    var com = ls.filter(function (x) { return !x.semBase; }), T = { sem: {} };
    iA.concat(iT).forEach(function (i) {
      var ws = com.map(function (x) { return x.sem[i]; }).filter(Boolean); if (!ws.length) return;
      T.sem[i] = resumo(ws); T.sem[i].lojas = ws.length;
    });
    var soma = function (is) { var o = { n: 0, esc: 0, F: 0, A: 0, pF: 0, pA: 0 }; is.forEach(function (i) { var s = T.sem[i]; if (!s) return; o.n++; ['esc', 'F', 'A', 'pF', 'pA'].forEach(function (k) { o[k] += s[k]; }); }); return o; };
    T.antes = soma(iA); T.depois = soma(iD); T.F = comparar(T.antes, T.depois, 'F'); T.A = comparar(T.antes, T.depois, 'A');
    var lg = function (k, t, n) { return n ? com.reduce(function (s, x) { return s + x[k][t]; }, 0) / n : 0; };
    T.longo = { F: [lg('longoA', 'F', T.antes.n), lg('longoD', 'F', T.depois.n)], A: [lg('longoA', 'A', T.antes.n), lg('longoD', 'A', T.depois.n)] };
    com.sort(function (a, b) { var k = function (x) { return x.A.depois ? x.A.depois.dias + x.F.depois.dias : -1; }; return k(b) - k(a) || (a.l.display < b.l.display ? -1 : 1); });
    return { lojas: com, semBase: ls.filter(function (x) { return x.semBase; }), tot: T, iA: iA, iD: iD, iT: iT, cal: cal, n: iT.length };
  }

  // ── Dados ──
  function buscarFechadas() {
    if (S.lendo || S.fech || S.erro) return; S.lendo = true;
    // A cópia dos apps só vai 60 dias para trás; aqui o 25/12 tem que continuar valendo o ano todo.
    window.gnFetchJson(SB_URL + '/rest/v1/gn_lojas_fechadas?select=data,loja_slug,motivo&order=data', { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, '5x2:fechadas', null)
      .catch(function () { return null; }).then(function (r) { S.lendo = false; if (Array.isArray(r)) S.fech = r; else S.erro = true; if (_dashTab === 'efeito5x2') renderDashboard(); });
  }
  function atual() {
    if (!_dashComissoesAll || !window.gnOcorPessoas) return null;
    buscarFechadas(); if (!S.fech) return null;
    var lojas = LOJAS_LISTA.map(function (k) { return GN_LOJAS.filter(function (l) { return l.userKey === k; })[0]; }).filter(function (l) { return l && l.userKey !== 'MAGLIA' && !l.inativa; });
    return montar(_dashComissoesAll, lojas, COMISSOES_CAL, _dashIsoLocal(new Date()), S.per, function (d, l) { return window.gnLojaFechadaEm(S.fech, d, l.userKey); });
  }
  function perTxt(d) { return dm(iso(d.cal[d.iD[0]].days[0])) + ' a ' + dm(iso(d.cal[d.iD[d.iD.length - 1]].days[6])); }
  function antesTxt(d) { return dm(iso(d.cal[d.iA[0]].days[0])) + ' a ' + dm(iso(d.cal[d.iA[d.iA.length - 1]].days[6])); }
  var VER = { caiu: 'caiu', subiu: 'subiu', igual: 'praticamente igual', sem: 'sem dados' };
  var CURTO = { caiu: 'caiu', subiu: 'subiu', igual: 'igual', sem: 'sem dados' };   // nas linhas por loja, que são estreitas
  var COR = { caiu: 'var(--txt-green)', subiu: 'var(--txt-red)', igual: 'var(--t1)', sem: 'var(--t3)' };
  function frase(T) {
    if (T.A.v === T.F.v) return T.A.v === 'igual' ? 'Atestado e falta estão praticamente iguais' : 'Atestado e falta ' + (T.A.v === 'caiu' ? 'caíram' : 'subiram');
    return 'Atestado ' + VER[T.A.v] + ' e falta ' + VER[T.F.v];
  }

  // ── A tela ──
  function barras(d, sem, t) {
    var is = d.iA.concat(d.iT.slice(-8)), max = Math.max.apply(null, [1].concat(is.map(function (i) { return sem[i] ? sem[i][t] : 0; }))), pula = is.length > 11;
    return '<div class="fx-bar let-fixa" role="img" aria-label="' + ROT[t] + ', dias por semana" style="display:flex;align-items:flex-end;gap:3px;height:104px">' + is.map(function (i, k) {
      var s = sem[i], v = s ? s[t] : null, dep = i >= d.iT[0];
      return '<div class="let-fixa" style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%' + (i === d.iT[0] ? ';border-left:2px dashed var(--t3);padding-left:3px' : '') + '">' +
        '<span class="let-fixa" style="font-size:11px;font-weight:' + (dep ? 800 : 600) + ';color:' + (dep ? 'var(--t1)' : 'var(--t3)') + '">' + (v === null ? '–' : v) + '</span>' +
        '<div style="width:100%;max-width:22px;height:' + (v ? Math.max(3, Math.round(62 * v / max)) : 1) + 'px;border-radius:4px 4px 0 0;background:' + (dep ? 'var(--txt-blue,#2563eb)' : 'var(--t4)') + '"></div>' +
        '<span class="let-fixa" style="font-size:9.5px;line-height:16px;height:16px;white-space:nowrap;color:var(--t3)">' + (pula && k % 2 ? '' : dm(iso(d.cal[i].days[0]))) + '</span></div>';
    }).join('') + '</div>';
  }
  function linhaCmp(x, t) {
    var c = x[t], p = function (o, k) { return o ? N(o[k]) : '–'; };
    return '<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--t2);padding:3px 0"><span>' + ROT[t] + '</span><span style="font-variant-numeric:tabular-nums">' + p(c.antes, 'dias') + ' → <b style="color:var(--t1)">' + p(c.depois, 'dias') + '</b> <span style="color:' + COR[c.v] + ';font-weight:' + (c.v === 'igual' ? 500 : 700) + '">' + CURTO[c.v] + '</span></span></div>';
  }
  function avisos(x, d) {
    var a = [];
    if (x.faltando.length) a.push('Sem a escala salva em ' + x.faltando.map(function (i) { return dm(iso(d.cal[i].days[0])); }).join(', '));
    if (x.duas !== null && x.duas < .8) a.push('Só ' + Math.round(100 * x.duas) + '% da equipe com 2 folgas na última semana');
    if (x.zerou) a.push('Nenhuma falta nem atestado na última semana: confirmar se foi isso mesmo');
    if (x.fechF.length) a.push(pl(x.fechF.length, 'falta marcada', 'faltas marcadas') + ' com a loja fechada: conferir');
    return a;
  }
  function detalhe(x, d) {
    var h = '<div class="fx-det" style="margin-top:8px;border-top:1px solid var(--b1);padding-top:8px" onclick="event.stopPropagation()">';
    ['A', 'F'].forEach(function (t) { h += '<div style="font-size:12px;font-weight:800;color:var(--t1);margin:6px 0 2px">' + ROT[t] + ', dias por semana</div>' + barras(d, x.sem, t); });
    avisos(x, d).forEach(function (a) { h += '<div style="font-size:12px;font-weight:700;color:var(--txt-amber);margin-top:6px">' + esc(a) + '</div>'; });
    x.fechF.forEach(function (p) { h += '<div style="font-size:12px;color:var(--t2)">' + esc(p.nome) + ', ' + dm(p.dia) + '</div>'; });
    h += '<div style="font-size:12px;font-weight:800;color:var(--t1);margin:10px 0 2px">Quem, de ' + perTxt(d) + '</div>' + (x.pessoas.length ? x.pessoas.map(function (p) {
      var s = []; if (p.A) s.push(pl(p.A, 'dia de atestado', 'dias de atestado')); if (p.F) s.push(pl(p.F, 'falta', 'faltas'));
      return '<div class="fx-pes" style="padding:6px 0;border-bottom:1px solid var(--b1);font-size:12px;color:var(--t2);overflow-wrap:anywhere"><b style="color:var(--t1)">' + esc(p.nome) + '</b><br>' + s.join(' e ') + '</div>';
    }).join('') : '<div style="font-size:12px;color:var(--t3)">Ninguém.</div>');
    return h + '</div>';
  }
  function painel() {
    var b = 'min-height:44px;border:1px solid var(--b2);border-radius:10px;background:var(--fill-sutil);color:var(--t1);font-weight:800;font-family:inherit;font-size:13px;cursor:pointer;';
    if (S.erro) return '<div style="font-size:13px;color:var(--t2);padding:12px">Não deu para ler os dias de loja fechada agora, e sem eles a conta sairia errada.<br><button type="button" onclick="gn5x2.denovo()" style="' + b + 'padding:0 14px;margin-top:10px">Tentar de novo</button></div>';
    var d = atual(); if (!d) return _skelPanel(4);
    if (!d.n) return '<div style="font-size:13px;color:var(--t2);padding:12px">Ainda não há semana fechada depois de 14/12/2026.</div>';
    var T = d.tot, h = '<div style="display:flex;gap:6px;margin-bottom:10px">' + [['tudo', 'Desde 14/12'], ['quatro', '4 últimas'], ['uma', 'Só a última']].map(function (p) {
      var on = S.per === p[0]; return '<button type="button" class="fx-per" data-p="' + p[0] + '" aria-pressed="' + on + '" onclick="gn5x2.periodo(\'' + p[0] + '\')" style="' + b + 'flex:1;min-width:0;padding:0 4px' + (on ? ';background:var(--t1);color:var(--s1)' : '') + '">' + p[1] + '</button>'; }).join('') + '</div>';
    if (!T.antes.n || !T.depois.n) return h + '<div style="font-size:13px;color:var(--t2);padding:12px">Sem escala salva para comparar neste período.</div>';
    h += '<div class="fx-frase" style="font-size:17px;font-weight:800;color:var(--t1);line-height:1.3">' + frase(T) + '</div><div style="font-size:12px;color:var(--t3);margin:2px 0 10px">' + perTxt(d) + ', contra as 8 semanas antes da 5x2 (' + antesTxt(d) + ')</div>';
    if (d.n < REGRA.cedo) h += '<div class="fx-cedo" style="font-size:12px;font-weight:700;color:var(--txt-amber);margin-bottom:10px">Ainda é cedo para concluir: ' + pl(d.n, 'semana fechada', 'semanas fechadas') + ' de 5x2. Com 4 dá para confiar mais.</div>';
    ['A', 'F'].forEach(function (t) {
      var c = T[t], g = T.longo[t];
      h += '<div class="fx-card" data-t="' + t + '" style="background:var(--s2);border:1px solid var(--b1);border-radius:12px;padding:12px 14px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b style="font-size:14px;color:var(--t1)">' + ROT[t] + '</b><span style="font-size:13px;font-weight:800;color:' + COR[c.v] + '">' + VER[c.v] + '</span></div>' +
        '<div style="font-size:22px;font-weight:800;color:var(--t1);font-variant-numeric:tabular-nums">' + N(c.antes.dias) + ' → ' + N(c.depois.dias) + ' <span style="font-size:12px;font-weight:600;color:var(--t3)">dias por semana</span></div>' +
        '<div style="font-size:12px;color:var(--t2);line-height:1.5">Pessoas por semana: ' + N(c.antes.gente) + ' → ' + N(c.depois.gente) + '<br>A cada 100 dias de trabalho: ' + N(c.antes.taxa) + ' → ' + N(c.depois.taxa) + (g[0] || g[1] ? '<br>Sem os casos longos: ' + N(c.antes.dias - g[0]) + ' → ' + N(c.depois.dias - g[1]) : '') + '</div>' + barras(d, T.sem, t) + '</div>';
    });
    h += '<div style="font-size:11px;color:var(--t3);margin:0 2px 10px">Cinza: antes da 5x2. Azul: depois. Cada barra é uma semana, pela segunda-feira.</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px"><button type="button" onclick="gn5x2.wpp()" style="' + b + '">📲 WhatsApp</button><button type="button" onclick="gerarPDF5x2()" style="' + b + '">📄 PDF</button><button type="button" onclick="enviarPDF5x2Wpp()" style="' + b + 'grid-column:1/-1">📄📲 PDF no WhatsApp</button></div>' +
      '<div style="font-size:13px;font-weight:800;color:var(--t1);margin:0 2px 6px">Loja por loja, dias por semana</div>';
    d.lojas.forEach(function (x) {
      var on = S.aberta === x.l.userKey, av = avisos(x, d), pior = x.A.v === 'subiu' || x.F.v === 'subiu', bom = x.A.v === 'caiu' || x.F.v === 'caiu';
      h += '<div class="fx-loja" data-loja="' + esc(x.l.userKey) + '" data-sub="' + (x.A.depois ? 'atestado ' + N(x.A.antes.dias) + ' → ' + N(x.A.depois.dias) + ' · falta ' + N(x.F.antes.dias) + ' → ' + N(x.F.depois.dias) : 'sem escala salva') + '" onclick="_fxToggle(\'' + esc(x.l.userKey) + '\')" style="cursor:pointer;background:var(--s2);border:1px solid var(--b1);border-left:3px solid ' + (pior ? 'var(--txt-red)' : bom ? 'var(--txt-green)' : 'var(--t3)') + ';border-radius:12px;padding:10px 14px;margin-bottom:6px"><div class="fx-cab"><div style="display:flex;justify-content:space-between"><b class="fx-nome" style="font-size:13px;color:var(--t1)">' + esc(x.l.display) + '</b><span style="color:var(--t4)">' + (on ? '▾' : '›') + '</span></div>' +
        linhaCmp(x, 'A') + linhaCmp(x, 'F') + (av.length ? '<div class="fx-av" style="font-size:11px;font-weight:700;color:var(--txt-amber)">' + av.map(esc).join('<br>') + '</div>' : '') + '</div>' + (on ? detalhe(x, d) : '') + '</div>';
    });
    if (d.semBase.length) h += '<div class="fx-sembase" style="font-size:12px;color:var(--t2);background:var(--fill-sutil);border-radius:12px;padding:10px 14px;margin-bottom:6px"><b>Fora da conta: ' + esc(d.semBase.map(function (x) { return x.l.display; }).join(', ')) + '.</b> Nenhuma falta nem atestado marcado nas 8 semanas de antes, então não há com o que comparar.</div>';
    return h + '<div style="font-size:11px;color:var(--t3);line-height:1.5;margin:10px 2px">Sai da Escala de cada loja, só semanas fechadas. Loja que não marca a falta aparece como se não tivesse. "Caiu" ou "subiu" exige mudança nos dias e no número de pessoas. Caso longo é quem ficou ' + REGRA.longo + ' dias ou mais seguidos sem trabalhar.</div>';
  }

  // ── Relatórios (sem nome de pessoa) ──
  function obs(d) {
    var o = [];
    if (d.n < REGRA.cedo) o.push('Ainda é cedo para concluir: ' + pl(d.n, 'semana fechada', 'semanas fechadas') + ' de 5x2.');
    var por = {}, ordem = [];                          // o mesmo aviso em várias lojas sai numa linha só
    d.lojas.forEach(function (x) { avisos(x, d).forEach(function (a) { if (!por[a]) { por[a] = []; ordem.push(a); } por[a].push(x.l.display); }); });
    ordem.forEach(function (a) { o.push(por[a].join(', ').replace(/, ([^,]*)$/, ' e $1') + ': ' + a.charAt(0).toLowerCase() + a.slice(1) + '.'); });
    if (d.semBase.length) o.push('Fora da conta, sem nenhuma falta nem atestado marcado antes: ' + d.semBase.map(function (x) { return x.l.display; }).join(', ') + '.');
    return o;
  }
  function pronto() { var d = atual(); return d && d.n && d.tot.antes.n && d.tot.depois.n ? d : null; }
  function texto(d) {
    var T = d.tot, L = ['🩺 *Faltas e atestados na escala 5x2*', perTxt(d) + ', contra ' + antesTxt(d), '', '*' + frase(T) + '.*', ''];
    ['A', 'F'].forEach(function (t) { var c = T[t]; L.push('*' + ROT[t] + '*: ' + N(c.antes.dias) + ' → ' + N(c.depois.dias) + ' dias por semana (' + VER[c.v] + ')', 'Pessoas por semana: ' + N(c.antes.gente) + ' → ' + N(c.depois.gente)); });
    L.push('', '*Por loja, dias por semana*');
    d.lojas.forEach(function (x) { var p = function (c) { return N(c.antes ? c.antes.dias : null) + ' → ' + N(c.depois ? c.depois.dias : null) + (c.v === 'subiu' ? ' 🔴' : c.v === 'caiu' ? ' 🟢' : ''); }; L.push('• *' + x.l.display + '*: atestado ' + p(x.A) + ' | falta ' + p(x.F)); });
    var o = obs(d); if (o.length) L.push('', '*Atenção*'); o.forEach(function (x) { L.push('• ' + x); });
    return L.join('\n');
  }
  window.gerarPDF5x2 = function () {
    var d = pronto(); if (!d) return; var e = window.gnPdfEsc, T = d.tot, c = { caiu: '#15803d', subiu: '#b91c1c', igual: '#555', sem: '#999' };
    var par = function (x) { return N(x.antes ? x.antes.dias : null) + ' → ' + N(x.depois ? x.depois.dias : null); }, tag = function (v) { return '<span style="color:' + c[v] + '">' + CURTO[v] + '</span>'; };
    var is = d.iA.concat(d.iT), td = 'style="padding:4px 8px;border-bottom:1px solid #eee;text-align:right"', tl = 'style="padding:4px 8px;border-bottom:1px solid #eee;text-align:left"';
    window.gnRelatorioPDF({ titulo: 'Faltas e atestados na escala 5x2', tituloDoc: 'Faltas e atestados na 5x2 ' + perTxt(d).replace(/\//g, '-'), subtitulo: perTxt(d) + ' contra ' + antesTxt(d),
      kpis: [{ label: 'Atestado, dias por semana', valor: par(T.A), sub: VER[T.A.v] }, { label: 'Falta, dias por semana', valor: par(T.F), sub: VER[T.F.v] }, { label: 'Semanas de 5x2', valor: String(d.iD.length), sub: d.n < REGRA.cedo ? 'ainda é cedo' : 'fechadas' }],
      html: '<p style="font-size:13pt;font-weight:700;margin-bottom:12px">' + frase(T) + '.</p>' + window.gnPdfCartoes(d.lojas.map(function (x) { return { titulo: e(x.l.display), linhas: [['Atestado', par(x.A), tag(x.A.v)], ['Falta', par(x.F), tag(x.F.v)]] }; }), { leg: 'Dias por semana, antes e depois da 5x2' }) +
        '<h2 style="font-size:12pt;margin:16px 0 6px">Semana a semana</h2><table style="width:100%;border-collapse:collapse;font-size:10pt"><tr><th ' + tl + '>Semana de</th><th ' + td + '>Atestado</th><th ' + td + '>Pessoas</th><th ' + td + '>Falta</th><th ' + td + '>Pessoas</th></tr>' +
        is.map(function (i) { var s = T.sem[i], v = function (k) { return s ? s[k] : '–'; }; return '<tr' + (i >= d.iT[0] ? ' style="font-weight:700"' : '') + '><td ' + tl + '>' + dm(iso(d.cal[i].days[0])) + (i >= d.iT[0] ? ' (5x2)' : '') + '</td><td ' + td + '>' + v('A') + '</td><td ' + td + '>' + v('pA') + '</td><td ' + td + '>' + v('F') + '</td><td ' + td + '>' + v('pF') + '</td></tr>'; }).join('') + '</table>' +
        (obs(d).length ? '<h2 style="font-size:12pt;margin:16px 0 6px">Atenção</h2>' + obs(d).map(function (o) { return '<p style="font-size:10pt;margin-bottom:4px">• ' + e(o) + '</p>'; }).join('') : '') });
  };
  window.enviarPDF5x2Wpp = function () { return _pdfWppComo(window.gerarPDF5x2); };
  window._fxToggle = function (k) { S.aberta = S.aberta === k ? null : k; renderDashboard(); };
  window.gn5x2 = {
    painel: painel, montar: montar, atual: atual, texto: texto, estado: S, REGRA: REGRA,
    periodo: function (p) { S.per = p; renderDashboard(); },
    denovo: function () { S.erro = false; renderDashboard(); },
    wpp: function () { var d = pronto(); if (d) window.open('https://wa.me/?text=' + encodeURIComponent(texto(d)), '_blank'); }
  };
})();
