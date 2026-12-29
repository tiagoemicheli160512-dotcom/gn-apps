// ── Painel › 👷 Extra › ⚖️ Caixa × Pool ───────────────────────────────────────────────
// Pedido do dono (23/12/2026): semana a semana, o extra que a loja pagou do próprio caixa contra
// o que saiu do pool das gorjetas pra extra e o que o pool rateou pra equipe — porque a comissão
// de quem faltou, que podia pagar o extra que cobriu a falta, estava indo pro rateio.
//
// Só lê. O pool é a calcSemana() de gn-lojas-config.js, a mesma conta do app Gorjetas; o extra é o
// gnDespesaEhExtra, a mesma regra da aba. Nenhuma das duas é reescrita aqui.
(function () {
  'use strict';
  var FALTAS = ['FALTA', 'SUSPENSÃO', 'ATESTADO', 'JUSTIFICATIVA'];
  var num = function (v) { return parseFloat(v) || 0; };
  var tem = function (v) { return Math.abs(v) >= 0.005; };
  var semAcento = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };

  // A saída do pool tem motivo livre. Aqui é "outra saída" o que diz ser outra coisa (consumo de
  // cliente, premiação, falta de caixa, conta, erro, repor comissão) ou não diz nada; o resto é
  // extra: as lojas escrevem o setor ou o nome de quem veio ("Recepção", "Jéssica · Asg").
  var RX_EXTRA = /(^|[^a-z0-9])(extras?|dobras?|falta func[a-z]*|cobertura)([^a-z0-9]|$)/;
  var RX_OUTRA = /consumo|cortesia|premia|corrida|falta de caixa|quebra de caixa|conta |erro|repor|reposicao|comiss|vale|uniforme|saida do pool|10%/;
  function saidaEhExtra(s) {
    var t = semAcento([s && s.motivo, s && s.obs].filter(Boolean).join(' ')).trim();
    if (!t) return false;
    return RX_EXTRA.test(t) || !RX_OUTRA.test(t);
  }
  function saidasDe(wd) {
    if (Array.isArray(wd.saidas) && wd.saidas.length) return wd.saidas;
    return num(wd.saldoSaida) > 0 ? [{ valor: num(wd.saldoSaida), motivo: wd.motivo || '' }] : [];
  }

  // Semana sem `funcs` herda os nomes da anterior, como no getWD() do Gorjetas.
  function funcsDe(all, i) {
    var wd = all[String(i)];
    if (wd && Array.isArray(wd.funcs)) return wd.funcs;
    for (var j = i - 1; j >= 0; j--) {
      var a = all[String(j)];
      if (!a || !Array.isArray(a.funcs) || !a.funcs.some(function (f) { return f && f.nome && f.nome.trim(); })) continue;
      return a.funcs.filter(function (f) { return f && f.nome && f.nome.trim() && !f.arquivado; }).map(function (f) {
        var dias = [0, 1, 2, 3, 4, 5, 6].map(function (d) {
          var s = (f.dias || [])[d];
          return s === 'FOLGA' || s === 'NÃO TRABALHADO' || s === 'AFASTAMENTO' ? s : 'PRESENTE';
        });
        return Object.assign({}, f, { dias: dias, turnos: Array(7).fill(null) });
      });
    }
    return [];
  }
  // O pool da loja, semana a semana (0..ate). Pura.
  function poolDaLoja(all, ate) {
    var out = [], saldo = 0;
    for (var i = 0; i <= ate; i++) {
      var reg = all[String(i)];
      var wd = reg ? Object.assign({}, reg) : { dist: 'SIM', vDist: 0 };
      wd.semIdx = i;
      wd.brutos = Array.isArray(wd.brutos) ? wd.brutos : Array(7).fill(0);
      wd.funcs = funcsDe(all, i).filter(Boolean).map(function (f) {
        return Object.assign({}, f, { nome: f.nome || '', dias: Array.isArray(f.dias) ? f.dias : Array(7).fill('PRESENTE') });
      });
      var c = window.gnExtraPoolCalc(wd, saldo);
      var saidas = saidasDe(wd).map(function (s) { return { valor: num(s.valor), motivo: s.motivo || '', obs: s.obs || '', data: s.data || '', extra: saidaEhExtra(s) }; });
      var soma = function (ex) { return saidas.reduce(function (t, s) { return t + (s.extra === ex ? s.valor : 0); }, 0); };
      // Do pool da semana, o que não é falta: a meia cota do Jovem Aprendiz e o meio turno.
      var outros = 0, dias = 0, quem = {};
      c.funcCalc.forEach(function (f) {
        var fator = f.fatorDia;
        c.dias.forEach(function (d, k) {
          if (window.GN_DIA_PAGA.indexOf(f.dias[k]) >= 0) outros += d.cotaUnit * (1 - window.gnFatorDoDia(f, k, fator)) * f.mult;
          if (FALTAS.indexOf(f.dias[k]) >= 0) { dias++; quem[f.nome.trim()] = (quem[f.nome.trim()] || 0) + 1; }
        });
      });
      out.push({ i: i, pool: c.poolRateio, deFaltas: Math.max(0, c.poolRateio - outros), rateado: c.funcCalc.reduce(function (t, f) { return t + f.rateio; }, 0),
        saidas: saidas, poolExtra: soma(true), poolOutras: soma(false), faltas: dias, quem: quem, retido: c.retido, calc: c });
      saldo = c.retido - saidas.reduce(function (t, s) { return t + s.valor; }, 0);
    }
    return out;
  }
  // calcSemana é `function` global do gn-lojas-config.js; embrulhada só pra ser trocável em teste.
  window.gnExtraPoolCalc = function (wd, s) { return calcSemana(wd, s); };

  // Junta os dois lados. `caixa` = [{loja, sem, valor, nome, data, just}]. Pura.
  function comparar(lojas, comissoes, caixa, semanas) {
    var ate = Math.max.apply(null, semanas), r = {};
    lojas.forEach(function (k) {
      var all = comissoes[k], pool = all ? poolDaLoja(all, ate) : null;
      r[k] = semanas.map(function (i) {
        var lanc = caixa.filter(function (x) { return x.loja === k && x.sem === i; });
        var cx = lanc.reduce(function (t, x) { return t + x.valor; }, 0), p = pool && pool[i];
        return { i: i, semPool: !p, caixa: cx, lanc: lanc, pool: p ? p.pool : 0, deFaltas: p ? p.deFaltas : 0, rateado: p ? p.rateado : 0,
          poolExtra: p ? p.poolExtra : 0, poolOutras: p ? p.poolOutras : 0, saidas: p ? p.saidas : [], faltas: p ? p.faltas : 0, quem: p ? p.quem : {},
          cabia: p ? Math.min(cx, p.rateado) : 0 };
      });
    });
    return r;
  }
  var CAMPOS = ['caixa', 'pool', 'deFaltas', 'rateado', 'poolExtra', 'poolOutras', 'faltas', 'cabia'];
  function somar(linhas) {
    var t = {}; CAMPOS.forEach(function (c) { t[c] = linhas.reduce(function (s, l) { return s + l[c]; }, 0); });
    t.n = linhas.reduce(function (s, l) { return s + (l.lanc ? l.lanc.length : 0); }, 0);
    return t;
  }

  // ── Tela ──
  var E = { vista: 'mes', nSem: 8, loja: '', aberta: null, dados: null, carregando: false, seq: 0 };
  var esc = function (s) { return window.escapeHtml ? window.escapeHtml(String(s)) : String(s); };
  var brl = function (v) { return _fmtBRL(v); };
  var nomeLoja = function (k) { return LOJA_DISPLAY[k] || k; };
  var DOIS = function (n) { return String(n).padStart(2, '0'); };
  function hojeIdx() {
    var h = new Date(); h = new Date(h.getFullYear(), h.getMonth(), h.getDate(), 12);
    return Math.floor(Math.round((h - new Date(2026, 0, 5, 12)) / 864e5) / 7);
  }
  function segunda(i) { return new Date(2026, 0, 5 + i * 7, 12); }
  function iso(d) { return d.getFullYear() + '-' + DOIS(d.getMonth() + 1) + '-' + DOIS(d.getDate()); }
  function dm(d) { return DOIS(d.getDate()) + '/' + DOIS(d.getMonth() + 1); }
  function rot(i) { var a = segunda(i), b = segunda(i); b.setDate(b.getDate() + 6); return dm(a) + ' a ' + dm(b); }
  function idxDaData(s) { return Math.floor(Math.round((new Date(s + 'T12:00:00') - new Date(2026, 0, 5, 12)) / 864e5) / 7); }

  async function carregar() {
    var seq = ++E.seq, atual = hojeIdx(), semanas = [];
    for (var i = Math.max(0, atual - E.nSem); i <= atual; i++) semanas.push(i);
    E.carregando = true; E.dados = null; E.aberta = null;
    var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, partes = [];
    // De 4 em 4 semanas: a resposta do banco tem teto de linhas.
    for (var p = 0; p < semanas.length; p += 4) {
      var de = segunda(semanas[p]), ate = segunda(semanas[Math.min(p + 3, semanas.length - 1)]); ate.setDate(ate.getDate() + 6);
      partes.push(window.gnFetchJson(SB_URL + '/rest/v1/gn_caixa_fechamento?data=gte.' + iso(de) + '&data=lte.' + iso(ate) +
        '&select=loja,data,gn_caixa_despesa!inner(categoria,valor,nome,justificativa)&gn_caixa_despesa.categoria=in.(funcionario_extra,outros)&order=data.asc', H, 'extraPool', null));
    }
    var lidas = await Promise.all(partes);
    if (seq !== E.seq) return;
    E.carregando = false;
    // As gorjetas de todas as lojas já vieram no carregamento do Painel: nada é baixado de novo.
    var com = {};
    (_dashComissoesAll || []).forEach(function (r) { var k = _COM_KEY_TO_LOJA[r.loja]; if (k && r.all_data) com[k] = r.all_data; });
    if (lidas.some(function (x) { return !x; }) || !Object.keys(com).length) { E.dados = { erro: true }; renderDashboard(); return; }
    var caixa = [];
    lidas.forEach(function (rows) { rows.forEach(function (f) {
      [].concat(f.gn_caixa_despesa || []).forEach(function (d) {
        if (window.gnDespesaEhExtra(d)) caixa.push({ loja: _normLoja(f.loja), sem: idxDaData(f.data), data: f.data, valor: num(d.valor), nome: (d.nome || '').trim(), just: (d.justificativa || '').trim() });
      });
    }); });
    var lojas = LOJAS_LISTA.filter(function (k) { return k !== LOJA_FORA_EXTRA_GERENCIA; })
      .sort(function (a, b) { return nomeLoja(a).localeCompare(nomeLoja(b)); });
    if (E.loja && lojas.indexOf(E.loja) < 0) E.loja = '';
    E.dados = { atual: atual, semanas: semanas, lojas: lojas, r: comparar(lojas, com, caixa, semanas) };
    renderDashboard();
  }

  function linhasDaVista() {
    var D = E.dados, ks = E.loja ? [E.loja] : D.lojas;
    return D.semanas.map(function (i, n) {
      var t = somar(ks.map(function (k) { return D.r[k][n]; }));
      t.i = i; t.ks = ks; t.n0 = n; return t;
    });
  }
  function porLoja() {
    var D = E.dados;
    return D.lojas.map(function (k) { var t = somar(D.r[k].filter(function (l) { return l.i < D.atual; })); t.k = k; t.semPool = D.r[k].some(function (l) { return l.semPool; }); return t; })
      .sort(function (a, b) { return b.cabia - a.cabia || b.caixa - a.caixa; });
  }

  function toggle() {
    var b = function (v, t) {
      var on = E.vista === v;
      return '<button onclick="gnExtraPool.vista(\'' + v + '\')" aria-pressed="' + on + '" style="flex:1;min-height:42px;border-radius:10px;border:1px solid ' + (on ? '#CA8A04' : 'var(--b1)') + ';background:' + (on ? 'rgba(202,138,4,.14)' : 'var(--s2)') + ';color:var(--t1);font-size:12px;font-weight:800;cursor:pointer;font-family:inherit">' + t + '</button>';
    };
    return '<div style="display:flex;gap:8px;margin-bottom:12px">' + b('mes', '👷 Extra do mês') + b('pool', '⚖️ Caixa × Pool') + '</div>';
  }
  function caixinha(t, v, sub, cor) {
    return '<div style="flex:1 1 130px;min-width:0"><div style="font-size:10px;font-weight:800;color:var(--t3)">' + t + '</div><div style="font-size:17px;font-weight:800;color:' + (cor || 'var(--t1)') + ';font-variant-numeric:tabular-nums;margin-top:2px">' + v + '</div>' + (sub ? '<div style="font-size:10px;color:var(--t3);line-height:1.35;margin-top:1px">' + sub + '</div>' : '') + '</div>';
  }
  function barra(rotulo, v, max, cor) {
    return '<div style="display:grid;grid-template-columns:96px 1fr 84px;gap:8px;align-items:center;font-size:11px;color:var(--t2);margin-top:4px"><span>' + rotulo + '</span><span style="height:8px;border-radius:4px;background:var(--fill-sutil)"><span style="display:block;height:8px;border-radius:4px;background:' + cor + ';width:' + (max > 0 ? Math.max(v > 0 ? 2 : 0, v / max * 100).toFixed(1) : 0) + '%"></span></span><b style="font-variant-numeric:tabular-nums;color:var(--t1);text-align:right;white-space:nowrap">' + brl(v) + '</b></div>';
  }
  function detalhe(l) {
    var D = E.dados;
    var sub = 'font-size:11px;color:var(--t2);line-height:1.5;padding:5px 0;border-top:1px solid var(--b1)';
    if (!E.loja) return l.ks.map(function (k) { return { k: k, x: D.r[k][l.n0] }; })
      .sort(function (a, b) { return b.x.cabia - a.x.cabia || b.x.caixa - a.x.caixa; }).map(function (o) {
        return '<div style="' + sub + '"><b style="color:var(--t1)">' + esc(nomeLoja(o.k)) + '</b> · caixa ' + brl(o.x.caixa) + ' · pool pagou ' + brl(o.x.poolExtra) + ' · rateou ' + brl(o.x.rateado) + ' · ' + o.x.faltas + ' dia' + (o.x.faltas === 1 ? '' : 's') + ' de falta</div>';
      }).join('');
    var x = D.r[E.loja][l.n0], quem = Object.keys(x.quem).sort(function (a, b) { return x.quem[b] - x.quem[a]; });
    var tit = function (t) { return '<div style="font-size:10px;font-weight:800;color:var(--t3);margin-top:8px">' + t + '</div>'; };
    return tit('Pago no caixa') + (x.lanc.length ? x.lanc.map(function (c) { return '<div style="' + sub + '">' + dm(new Date(c.data + 'T12:00:00')) + ' · <b>' + (c.nome ? esc(c.nome) : 'sem nome') + '</b> · ' + brl(c.valor) + (c.just ? '<br>' + esc(c.just) : '') + '</div>'; }).join('') : '<div style="' + sub + '">nenhum extra</div>') +
      tit('Saídas do pool') + (x.saidas.length ? x.saidas.map(function (s) { return '<div style="' + sub + '">' + (s.extra ? 'Extra' : 'Outra saída') + ' · <b>' + brl(s.valor) + '</b> · ' + esc([s.motivo, s.obs, s.data].filter(Boolean).join(' · ') || 'sem motivo') + '</div>'; }).join('') : '<div style="' + sub + '">nenhuma</div>') +
      tit('Quem faltou') + '<div style="' + sub + '">' + (quem.length ? quem.map(function (n) { return esc(n) + ' (' + x.quem[n] + ')'; }).join(', ') : 'ninguém marcado na escala') + '</div>' +
      (tem(x.pool) ? '<div style="' + sub + '">Do pool desta semana (' + brl(x.pool) + '), ' + brl(x.deFaltas) + ' veio de falta, atestado ou suspensão.</div>' : '');
  }
  function semanaHtml(l) {
    var andamento = l.i === E.dados.atual, ab = E.aberta === l.i, max = Math.max(l.caixa, l.poolExtra, l.rateado);
    return '<div style="background:var(--s1);border:1px solid var(--b1);border-radius:11px;padding:11px 12px;margin-bottom:8px">' +
      '<button onclick="gnExtraPool.abrir(' + l.i + ')" aria-expanded="' + ab + '" style="display:flex;width:100%;min-height:32px;justify-content:space-between;align-items:center;gap:8px;background:none;border:0;padding:0;font-family:inherit;color:var(--t1);cursor:pointer;text-align:left"><b style="font-size:13px">' + rot(l.i) + (andamento ? ' · em andamento' : '') + '</b><span style="font-size:11px;color:var(--t3)">' + l.faltas + ' dia' + (l.faltas === 1 ? '' : 's') + ' de falta ' + (ab ? '▴' : '▾') + '</span></button>' +
      barra('Caixa pagou', l.caixa, max, '#DC2626') + barra('Pool pagou', l.poolExtra, max, '#16A34A') + barra('Rateou à equipe', l.rateado, max, '#CA8A04') +
      (tem(l.cabia) && !andamento ? '<div style="font-size:11.5px;color:var(--t1);margin-top:7px"><b>' + brl(l.cabia) + '</b> do caixa cabia no que foi rateado</div>' : '') +
      (ab ? detalhe(l) : '') + '</div>';
  }
  function painel() {
    if (!E.dados && !E.carregando) setTimeout(function () { if (!E.dados && !E.carregando) carregar(); }, 0);
    var botoes = _reportBtnsRowHtml('ExtraPool');
    if (!E.dados) return botoes + _skelPanel(5);
    if (E.dados.erro) return '<div style="font-size:12px;color:var(--t2);padding:14px">Não deu pra carregar o comparativo agora. <button onclick="gnExtraPool.recarregar()" style="min-height:40px;padding:0 14px;border-radius:10px;border:1px solid var(--b1);background:var(--s2);color:var(--t1);font-weight:700;font-family:inherit">Tentar de novo</button></div>';
    var D = E.dados, L = linhasDaVista(), T = somar2(L), ks = porLoja();
    var estilo = 'flex:1;min-width:0;min-height:42px;border-radius:10px;border:1px solid var(--b1);background:var(--s2);color:var(--t1);font-size:13px;font-weight:700;padding:0 10px;font-family:inherit';
    var filtros = '<div style="display:flex;gap:8px;margin-bottom:10px"><select aria-label="Loja" onchange="gnExtraPool.loja(this.value)" style="' + estilo + '"><option value="">Todas as lojas</option>' + D.lojas.map(function (k) { return '<option value="' + esc(k) + '"' + (k === E.loja ? ' selected' : '') + '>' + esc(nomeLoja(k)) + '</option>'; }).join('') +
      '</select><select aria-label="Período" onchange="gnExtraPool.semanas(+this.value)" style="' + estilo + '">' + [4, 8, 12].map(function (n) { return '<option value="' + n + '"' + (n === E.nSem ? ' selected' : '') + '>' + n + ' semanas fechadas</option>'; }).join('') + '</select></div>';
    var resumo = '<div style="background:var(--s2);border:1px solid var(--b1);border-radius:12px;padding:12px 14px;margin-bottom:10px"><div style="display:flex;gap:12px;flex-wrap:wrap">' +
      caixinha('Extra pago pelo caixa', brl(T.caixa), T.n + ' lançamento' + (T.n === 1 ? '' : 's'), 'var(--txt-red)') +
      caixinha('Extra pago pelo pool', brl(T.poolExtra), tem(T.poolOutras) ? 'mais ' + brl(T.poolOutras) + ' em outras saídas' : '', 'var(--txt-green)') +
      caixinha('Rateado à equipe', brl(T.rateado), T.faltas + ' dias de falta, atestado ou suspensão') +
      caixinha('Cabia no rateio', brl(T.cabia), 'do que o caixa pagou') + '</div>' +
      '<div style="font-size:11px;color:var(--t2);margin-top:10px;line-height:1.5"><b>Cabia no rateio</b> é o extra do caixa que o dinheiro rateado na mesma semana, na mesma loja, daria para pagar. O dinheiro do rateio vem quase todo da comissão de quem faltou. A semana em andamento fica fora destes totais.</div></div>';
    var lojas = E.loja ? '' : '<div style="font-size:12px;font-weight:800;color:var(--t1);margin:14px 0 6px">Por loja <span style="font-weight:600;color:var(--t3)">· quanto do caixa cabia no rateio</span></div>' + ks.map(function (t) {
      return '<button onclick="gnExtraPool.loja(\'' + esc(t.k) + '\')" style="display:block;width:100%;text-align:left;background:var(--s1);border:1px solid var(--b1);border-left:3px solid ' + (COR_LOJA[t.k] || '#E8580A') + ';border-radius:11px;padding:10px 12px;margin-bottom:8px;font-family:inherit;color:var(--t2);font-size:11px;line-height:1.5;cursor:pointer"><span style="display:flex;justify-content:space-between;gap:8px;font-size:13px;color:var(--t1)"><b>' + esc(nomeLoja(t.k)) + '</b><b style="font-variant-numeric:tabular-nums">' + brl(t.cabia) + '</b></span>' +
        (t.semPool ? 'sem gorjetas carregadas' : 'caixa ' + brl(t.caixa) + ' · pool pagou ' + brl(t.poolExtra) + ' · rateou ' + brl(t.rateado) + ' · ' + t.faltas + ' dias de falta') +
        (!t.semPool && tem(t.caixa) && !t.faltas ? '<br><b style="color:var(--txt-amber)">⚠ Pagou extra e não marcou nenhuma falta na escala</b>' : '') + '</button>';
    }).join('');
    return botoes + filtros + resumo + (E.loja ? '<button onclick="gnExtraPool.loja(\'\')" style="min-height:40px;margin-bottom:8px;padding:0 14px;border-radius:10px;border:1px solid var(--b1);background:var(--s2);color:var(--t1);font-size:12px;font-weight:700;font-family:inherit">‹ Todas as lojas</button>' : '') +
      '<div style="font-size:12px;font-weight:800;color:var(--t1);margin:6px 0">Semana a semana</div>' + L.slice().reverse().map(semanaHtml).join('') + lojas;
  }
  function somar2(L) {
    var f = L.filter(function (l) { return l.i < E.dados.atual; }), t = somar(f);
    t.n = f.reduce(function (s, l) { return s + l.n; }, 0); return t;
  }

  // ── Relatórios: o recorte da tela ──
  function rel() {
    if (!E.dados || E.dados.erro) { alert('Aguarde os dados carregarem.'); return null; }
    var L = linhasDaVista().filter(function (l) { return l.i < E.dados.atual; });
    return { L: L, T: somar2(L), ks: E.loja ? [] : porLoja(), onde: E.loja ? nomeLoja(E.loja) : 'Todas as lojas', per: rot(L[0].i).split(' a ')[0] + ' a ' + rot(L[L.length - 1].i).split(' a ')[1] };
  }
  function texto() {
    var r = rel(); if (!r) return null;
    return '⚖️ *EXTRA: CAIXA × POOL*\n' + r.onde + ' · ' + r.per + '\n\nCaixa pagou: *' + brl(r.T.caixa) + '*\nPool pagou: *' + brl(r.T.poolExtra) + '*\nRateado à equipe: *' + brl(r.T.rateado) + '*\nDias de falta: ' + r.T.faltas + '\nDo caixa, cabia no rateio: *' + brl(r.T.cabia) + '*\n\n*Semana a semana*\n' +
      r.L.map(function (l) { return rot(l.i) + ': caixa ' + brl(l.caixa) + ' · pool ' + brl(l.poolExtra) + ' · rateio ' + brl(l.rateado); }).join('\n') +
      (r.ks.length ? '\n\n*Por loja*\n' + r.ks.map(function (t) { return nomeLoja(t.k) + ': caixa ' + brl(t.caixa) + ' · pool ' + brl(t.poolExtra) + ' · rateio ' + brl(t.rateado) + ' · cabia ' + brl(t.cabia); }).join('\n') : '');
  }
  window.gerarWppExtraPool = function () { var t = texto(); if (t) window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); };
  window.gerarPDFExtraPool = function () {
    var r = rel(); if (!r) return;
    var card = function (titulo, t) { return { titulo: titulo, valor: brl(t.cabia), sub: 'cabia no rateio', linhas: [['Caixa pagou', brl(t.caixa)], ['Pool pagou', brl(t.poolExtra)], ['Rateado à equipe', brl(t.rateado)], ['Dias de falta', String(t.faltas)]] }; };
    window.gnRelatorioPDF({ titulo: 'Extra: caixa × pool · ' + r.onde + ' · ' + r.per,
      kpis: [{ label: 'Caixa pagou', valor: brl(r.T.caixa) }, { label: 'Pool pagou', valor: brl(r.T.poolExtra) }, { label: 'Rateado à equipe', valor: brl(r.T.rateado) }, { label: 'Cabia no rateio', valor: brl(r.T.cabia) }],
      html: (r.ks.length ? window.gnPdfCartoes(r.ks.map(function (t) { return card(window.gnPdfEsc(nomeLoja(t.k)), t); }), { leg: 'Por loja' }) : '') +
        window.gnPdfCartoes(r.L.map(function (l) { return card(rot(l.i), l); }), { leg: 'Semana a semana' }) });
  };
  window.enviarPDFExtraPoolWpp = function () { return _pdfWppComo(window.gerarPDFExtraPool); };

  window.gnExtraPool = {
    saidaEhExtra: saidaEhExtra, poolDaLoja: poolDaLoja, comparar: comparar, somar: somar, texto: texto, estado: E, carregar: carregar,
    toggle: toggle, painel: painel, ehPool: function () { return E.vista === 'pool'; },
    vista: function (v) { E.vista = v; if (v === 'mes' && !_extraGerLoaded) _loadExtraGerencia(); renderDashboard(); },
    loja: function (k) { E.loja = k; E.aberta = null; renderDashboard(); },
    semanas: function (n) { E.nSem = n; carregar(); renderDashboard(); },
    abrir: function (i) { E.aberta = E.aberta === i ? null : i; renderDashboard(); },
    recarregar: function () { carregar(); renderDashboard(); }
  };
})();
