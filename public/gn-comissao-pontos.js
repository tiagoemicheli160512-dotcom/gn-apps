// ── Painel › Equipe › 🎯 Pontos: simulador de comissão por pontos ──────────────────────
// Pedido do dono (29/12/2026): "somente no painel de gestão (…) sem ligar a nada na loja, só ficasse mesmo como um
// simulador". Só o cargo mestre vê. SÓ LÊ: usa as gorjetas que o Painel já carregou e a calcSemana() de verdade
// (por gnExtraPool.poolDaLoja, com o mesmo saldo do app Gorjetas). Nada vai para o banco; os pontos que ele escolhe
// ficam só no aparelho (gn_pontos_sim), e as propostas guardadas com nome também (gn_pontos_prop, desde 30/12/2026).
(function () {
  'use strict';
  var N_SEM = 4, CHAVE = 'gn_pontos_sim', CHAVE_PROP = 'gn_pontos_prop', MAX_PROP = 10, TELA = 'tela', SOMA = 'soma', SEM_SETOR = 'Sem setor';
  // Garçom, gerente, cozinha e ASG vieram do dono; os outros são sugestão.
  var INI = { 'Gerente': 10, 'Sub Gerente': 8, 'Salão': 10, 'Chefe de Cozinha': 8, 'Cozinha': 5, 'Ajudante de Cozinha': 5, 'Copa / Bar': 5, 'Caixa': 5, 'Estoque': 5, 'ASG': 2 };
  var SUG = ['Sub Gerente', 'Chefe de Cozinha', 'Ajudante de Cozinha', 'Copa / Bar', 'Caixa', 'Estoque'], PADRAO = 5;
  var ROT = { 'Salão': 'Salão (garçom)', 'Sub Gerente': 'Subgerente' };
  var LIMITES = [10, 15, 20, 30, 0];

  // ── Conta (pura) ──
  var num = function (v) { return parseFloat(v) || 0; };
  var cent = function (v) { return Math.round(v * 100) / 100; };
  function pts(P, s) { return P[s] == null ? PADRAO : P[s]; }
  // Uma loja: as últimas semanas fechadas em que houve comissão. `linhas` = poolDaLoja().
  function semanasDaLoja(linhas, ate) {
    var hoje = {}, out = [];
    // Quem mudou de nome na Escala conta uma vez só, com o nome mais novo.
    for (var i = ate; i > ate - N_SEM; i--) ((linhas[i] && linhas[i].calc.funcCalc) || []).forEach(function (f) {
      var n = f.nome.trim(), atual = hoje[n] || n;
      (f._nomesAnteriores || []).forEach(function (a) { a = String((a && a.nome) || a || '').trim(); if (a && a !== atual && !hoje[a]) hoje[a] = atual; });
    });
    for (i = Math.max(0, ate - N_SEM + 1); i <= ate; i++) {
      var c = linhas[i] && linhas[i].calc; if (!c) continue;
      var fs = c.funcCalc, mx = Math.max.apply(null, fs.map(function (f) { return f.cota; }).concat(0));
      var liq = cent(fs.reduce(function (t, f) { return t + f.liquido; }, 0));
      if (!(mx > 0) || !(liq > 0)) continue;
      var nomes = {}, doDia = {}; fs.forEach(function (f) { doDia[f.nome.trim()] = 1; });
      out.push({ i: i, liq: liq, retido: cent(c.retido), p: fs.map(function (f) {
        var q = function (s) { return f.dias.filter(function (d) { return d === s; }).length; }, n = f.nome.trim();
        if (hoje[n] && !doDia[hoje[n]]) n = hoje[n];
        nomes[n] = (nomes[n] || 0) + 1; if (nomes[n] > 1) n += ' (' + nomes[n] + ')';
        var fa = q('FALTA'), m = fa ? fa + (fa > 1 ? ' faltas' : ' falta') : q('SUSPENSÃO') ? 'suspensão' : q('ATESTADO') ? 'atestado' : '';
        return { n: n, s: String(f.setor || '').trim() || SEM_SETOR, f: f.cota / mx, h: cent(f.liquido), m: m || (f.tipo === 'JOVEM APRENDIZ' ? 'jovem aprendiz' : '') };
      }).filter(function (x) { return x.f > 0 || /falta|suspens|atestado/.test(x.m); }) });   // quem não trabalhou nem faltou na semana fica fora
    }
    return out;
  }
  // Divide em centavos, sem sobrar nem faltar.
  function dividir(w, P, liq) {
    var p = w.p.map(function (x) { return pts(P, x.s) * x.f; }), T = p.reduce(function (a, b) { return a + b; }, 0), c = Math.round(liq * 100);
    if (!T) return { T: 0, vp: 0, r: p.map(function () { return 0; }), pts: p };
    var e = p.map(function (x) { return c * x / T; }), r = e.map(Math.floor), falta = c - r.reduce(function (a, b) { return a + b; }, 0);
    e.map(function (x, i) { return [x - r[i], i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, falta).forEach(function (z) { r[z[1]]++; });
    return { T: T, vp: liq / T, r: r.map(function (x) { return x / 100; }), pts: p };
  }
  // Quem não faltou: o que leva hoje (hj) e a soma do valor do ponto (som).
  function quadro(ws, P, val) {
    var T = 0, L = 0, som = 0, hj = 0, set = {};
    ws.forEach(function (w) {
      var liq = val != null ? val : w.liq, d = dividir(w, P, liq); T += d.T; L += liq; som += d.vp;
      hj += Math.max.apply(null, w.p.map(function (x) { return x.h; })) * liq / w.liq;
      w.p.forEach(function (x) { (set[x.s] = set[x.s] || {})[x.n] = 1; });
    });
    return { T: T, L: L, vp: T ? L / T : 0, som: som, hj: hj, set: set };
  }
  function pessoas(ws, P, val) {
    var m = {};
    ws.forEach(function (w) {
      var liq = val != null ? val : w.liq, k = liq / w.liq, d = dividir(w, P, liq);
      w.p.forEach(function (x, i) { var o = m[x.n] = m[x.n] || { n: x.n, s: x.s, h: 0, v: 0, pts: 0, m: [] }; o.s = x.s; o.h += x.h * k; o.v += d.r[i]; o.pts += d.pts[i]; if (x.m && o.m.indexOf(x.m) < 0) o.m.push(x.m); });
    });
    return Object.keys(m).map(function (n) { return m[n]; });
  }
  // Quem mais cai e quem mais sobe, por setor.
  function extremos(lojas, P) {
    var e = [];
    lojas.forEach(function (l) { var q = quadro(l.d, P); Object.keys(q.set).forEach(function (s) { e.push({ v: q.som * pts(P, s) / q.hj - 1, s: s, k: l.k }); }); });
    e.sort(function (a, b) { return a.v - b.v; });
    return { cai: e[0], sobe: e[e.length - 1] };
  }
  // Parte dos pontos escolhidos (B) e sobe, de meio em meio ponto, só o setor que passa do limite, sem inverter a ordem.
  function limitar(lojas, B, n, setores) {
    var P = {}; setores.forEach(function (s) { P[s] = pts(B, s); });
    if (n) for (var k = 0; k < 2000; k++) {
      var cai = {}, algum = false;
      lojas.forEach(function (l) { var q = quadro(l.d, P); Object.keys(q.set).forEach(function (s) { if (q.som * pts(P, s) / q.hj - 1 < -n / 100 - 1e-9) { cai[s] = 1; algum = true; } }); });
      if (!algum) break;
      Object.keys(cai).forEach(function (s) { P[s] = pts(P, s) + .5; });
      setores.forEach(function (s) { P[s] = Math.max.apply(null, setores.filter(function (t) { return pts(B, t) <= pts(B, s); }).map(function (t) { return P[t]; })); });
    }
    return P;
  }

  // ── Estado ──
  var E = { loja: '', com: '', sem: SOMA, val: null, P: null, B: null, lim: 0, esc: 'todas', ab: {}, base: null, fonte: null, props: null, nome: '', cA: '', cB: '' };
  function ehMestre() { try { return String((session && session.cargo) || '').toLowerCase() === 'mestre'; } catch (e) { return false; } }
  function guardar() { try { localStorage.setItem(CHAVE, JSON.stringify({ loja: E.loja, com: E.com, P: E.P, B: E.B, lim: E.lim, esc: E.esc })); } catch (e) {} }
  function limpo(o) { var r = Object.assign({}, INI); Object.keys(o || {}).forEach(function (s) { if (o[s] != null && isFinite(o[s]) && o[s] >= 0 && o[s] <= 100) r[s] = +o[s]; }); return r; }
  // Propostas: [{ id, n: nome, P: pontos }], da mais antiga para a mais nova. Sempre relidas: outra aba do app pode ter guardado.
  function lerProps() {
    var g = null; try { g = JSON.parse(localStorage.getItem(CHAVE_PROP) || '[]'); } catch (e) { return E.props || []; }
    return (Array.isArray(g) ? g : []).filter(function (x) { return x && x.id && x.n && x.P; }).map(function (x) { return { id: String(x.id), n: String(x.n), P: limpo(x.P) }; });
  }
  function gravarProps(l) {
    try { localStorage.setItem(CHAVE_PROP, JSON.stringify(l)); } catch (e) { alert('Não deu para guardar: a memória deste aparelho está cheia. As propostas de antes continuam.'); return false; }
    E.props = l; return true;
  }
  var iguaisP = function (a, b) { return base().setores.every(function (s) { return pts(a, s) === pts(b, s); }); };
  var props = function () { return E.props || (E.props = lerProps()); };
  function sugerido() { for (var i = 0; i < 26; i++) { var n = 'Proposta ' + String.fromCharCode(65 + i); if (!props().some(function (x) { return x.n.toLowerCase() === n.toLowerCase(); })) return n; } return 'Proposta'; }
  var umaProp = function (id) { return id === TELA ? { id: TELA, n: 'Na tela agora', P: E.P } : props().filter(function (x) { return x.id === id; })[0]; };
  // As duas que se comparam. Sem escolha: as duas últimas guardadas, ou a tela com a única que existe.
  function par() {
    var l = props(); if (!l.length) return null;
    if (!umaProp(E.cB)) E.cB = l[l.length - 1].id;
    if (!umaProp(E.cA) || E.cA === E.cB) E.cA = l.length > 1 ? l.filter(function (x) { return x.id !== E.cB; }).pop().id : E.cB === TELA ? l[0].id : TELA;
    return [umaProp(E.cA), umaProp(E.cB)];
  }
  function comparacao() {
    var p = par(); if (!p) return null;
    var ws = semanas(achar(E.loja)), q = p.map(function (x) { return quadro(ws, x.P, E.val); });
    return { p: p, q: q, igual: iguaisP(p[0].P, p[1].P),
      set: base().setores.filter(function (s) { return q[0].set[s]; }).map(function (s) { return { s: s, c: p.map(function (x, i) { var v = q[i].som * pts(x.P, s); return { p: pts(x.P, s), v: v, pc: v / q[i].hj - 1 }; }) }; }),
      menos: p.map(function (x) { return pessoas(ws, x.P, E.val).filter(function (y) { return y.h - y.v >= .5; }).length; }),
      cai: p.map(function (x) { return extremos(base().L, x.P).cai; }) };
  }
  function lembrar() {
    if (E.P) return;
    var g = null; try { g = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) {}
    E.P = limpo(g && g.P); E.B = limpo(g && (g.B || g.P));
    if (g) { E.loja = g.loja || ''; E.com = g.com || ''; E.lim = LIMITES.indexOf(g.lim) >= 0 ? g.lim : 0; E.esc = g.esc === 'esta' ? 'esta' : 'todas'; }
  }
  function hojeIdx() { var h = new Date(); h = new Date(h.getFullYear(), h.getMonth(), h.getDate(), 12); return Math.floor(Math.round((h - new Date(2026, 0, 5, 12)) / 864e5) / 7); }
  function rotSem(i) { var a = new Date(2026, 0, 5 + i * 7), b = new Date(2026, 0, 11 + i * 7), z = function (d) { return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); }; return z(a) + ' a ' + z(b); }
  function base() {
    if (E.base && E.fonte === _dashComissoesAll && E.base.ate === hojeIdx() - 1 && E.base.lista === LOJAS_LISTA.join()) return E.base;
    var ate = hojeIdx() - 1, com = {}, L = [], fora = [];
    _dashComissoesAll.forEach(function (r) { var k = _COM_KEY_TO_LOJA[r.loja]; if (k && r.all_data) com[k] = r.all_data; });
    LOJAS_LISTA.filter(function (k) { return k !== 'MAGLIA'; }).forEach(function (k) {
      var d = com[k] ? semanasDaLoja(window.gnExtraPool.poolDaLoja(com[k], ate), ate) : [];
      if (d.length) L.push({ k: k, n: LOJA_DISPLAY[k] || k, d: d }); else fora.push(LOJA_DISPLAY[k] || k);
    });
    L.sort(function (a, b) { return a.n.localeCompare(b.n); });
    var st = Object.keys(INI); L.forEach(function (l) { l.d.forEach(function (w) { w.p.forEach(function (x) { if (st.indexOf(x.s) < 0) st.push(x.s); }); }); });
    E.fonte = _dashComissoesAll; E.base = { ate: ate, lista: LOJAS_LISTA.join(), L: L, fora: fora, setores: st };
    return E.base;
  }
  var achar = function (k) { return base().L.filter(function (l) { return l.k === k; })[0]; };
  function acertar() {
    var L = base().L, porHoje = L.slice().sort(function (a, b) { return quadro(a.d, INI).hj / a.d.length - quadro(b.d, INI).hj / b.d.length; });
    if (!achar(E.loja)) E.loja = porHoje[0].k;
    if (!achar(E.com) || E.com === E.loja) { var o = porHoje.filter(function (l) { return l.k !== E.loja; }); E.com = o.length ? o[o.length - 1].k : ''; }
    if (E.sem !== SOMA && !achar(E.loja).d.some(function (w) { return w.i === E.sem; })) { E.sem = SOMA; E.val = null; }
  }
  var semanas = function (l) { return E.sem === SOMA ? l.d : l.d.filter(function (w) { return w.i === E.sem; }); };
  var noLimite = function () { return E.esc === 'esta' ? [achar(E.loja)] : base().L; };

  // ── Tela ──
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var R = function (n) { return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var R0 = function (n) { return 'R$ ' + Math.round(n).toLocaleString('pt-BR'); };
  var N = function (n) { return n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); };
  var nomeSet = function (s) { return esc(ROT[s] || s); };
  var $ = function (i) { return document.getElementById('pts-' + i); };
  function ler(t) { t = String(t).replace(/[^\d.,]/g, ''); if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return parseFloat(t) || 0; }
  function dif(d) { return Math.abs(d) < .5 ? '<span>igual</span>' : '<span class="' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '+ ' : '− ') + R(Math.abs(d)) + '</span>'; }
  function pc(v) { var n = Math.round(v * 100); return n === 0 ? '<span>igual</span>' : '<span class="' + (n > 0 ? 'up' : 'dn') + '">' + (n > 0 ? '+ ' : '− ') + Math.abs(n) + '%</span>'; }
  function tri(h, v) { return '<div class="v"><div><small>Hoje</small>' + R(h) + '</div><div><small>Por pontos</small>' + R(v) + '</div><div><small>Diferença</small>' + dif(v - h) + '</div></div>'; }

  var CSS = '<style>#pts{color:var(--t1);font-size:15px;line-height:1.45}#pts *{box-sizing:border-box}#pts h3{font-size:16px;margin:24px 0 4px}#pts p{margin:0 0 10px;color:var(--t2);font-size:14px}' +
    '#pts label{display:block;font-size:13.5px;font-weight:700;color:var(--t2);margin:12px 0 5px}#pts select,#pts input{width:100%;min-height:46px;border:1.5px solid var(--b1);border-radius:10px;background:var(--s1);color:var(--t1);font-family:inherit;font-weight:700;font-size:16px;padding:8px 12px}' +
    '#pts .ponto,#pts .lista{background:var(--s1);border:1px solid var(--b1);border-radius:14px}#pts .ponto{border:1.5px solid var(--cor,#CA8A04);padding:14px 16px;margin-top:16px}#pts .ponto b{display:block;font-size:32px;line-height:1.15;font-variant-numeric:tabular-nums}#pts .sub,#pts .ponto span{color:var(--t2);font-size:13.5px}' +
    '#pts .lista{overflow:hidden}#pts .st{padding:12px 14px;border-top:1px solid var(--b1)}#pts .st:first-child{border-top:0}#pts .a{display:flex;align-items:center;gap:10px}#pts .a>div:first-child{flex:1;min-width:0}#pts .nm{font-weight:800}' +
    '#pts .pt{display:flex;align-items:center;gap:4px}#pts .pt button{width:44px;height:44px;border-radius:10px;border:1.5px solid var(--b1);background:var(--s2);color:var(--t1);font-size:22px;font-weight:700;line-height:1;cursor:pointer}#pts .pt input{width:62px;min-height:44px;text-align:center;padding:4px;font-size:18px}' +
    '#pts .v{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:9px;font-variant-numeric:tabular-nums}#pts .v div{font-size:14.5px;font-weight:700}#pts small{display:block;font-size:12.6px;font-weight:500;color:var(--t2)}#pts .up{color:var(--txt-green)}#pts .dn{color:var(--txt-red)}' +
    '#pts .bt{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#pts .bt button{flex:1;min-width:92px;min-height:44px;border-radius:10px;border:1.5px solid var(--b1);background:var(--s1);color:var(--t1);font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}#pts .bt.dois button{min-width:140px}#pts .bt button[aria-pressed=true]{background:var(--t1);border-color:var(--t1);color:var(--s1)}' +
    '#pts .res{margin-top:10px;font-weight:700}#pts table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}#pts th,#pts td{text-align:right;padding:10px 12px;border-top:1px solid var(--b1);font-size:14px;font-weight:700}#pts th{color:var(--t2);border-top:0}#pts th:first-child,#pts td:first-child{text-align:left;font-weight:600}' +
    '#pts details{border-top:1px solid var(--b1)}#pts details:first-child{border-top:0}#pts summary{padding:13px 14px;font-weight:800;min-height:46px;cursor:pointer}#pts summary span{font-weight:500;color:var(--t2);font-size:13.5px}#pts .tot{background:var(--s2)}#pts ul{margin:6px 0 0;padding-left:20px;color:var(--t2);font-size:14px}#pts li{margin-bottom:6px}' +
    '#pts .lj{display:flex;width:100%;gap:10px;align-items:center;justify-content:space-between;text-align:left;background:none;border:0;border-top:1px solid var(--b1);padding:11px 14px;min-height:56px;color:var(--t1);font-family:inherit;font-size:14px;cursor:pointer}#pts .lj:first-child{border-top:0}#pts .lj[aria-current=true]{background:var(--s2)}#pts .lj>span:last-child{text-align:right;font-weight:700;flex-shrink:0}' +
    '#pts .quebra,#pts .cmp th{overflow-wrap:anywhere}#pts .par{display:grid;grid-template-columns:1fr 1fr;gap:10px}#pts .par>div{min-width:0}#pts .cmp{table-layout:fixed}#pts .cmp th,#pts .cmp td{padding:10px 8px;vertical-align:top}#pts button:disabled{opacity:.5;cursor:default}' +
    '#pts .aviso{background:var(--s2);border-radius:10px;padding:10px 12px;font-size:14px;color:var(--t2)}#pts :focus-visible{outline:3px solid var(--cor,#CA8A04);outline-offset:2px}</style>';

  var partes = {
    prop: function () {
      var l = props(); if (!l.length) return '<p style="margin-top:10px">Nenhuma guardada ainda. Acerte os pontos em cima, dê um nome e guarde.</p>';
      var h = '<div class="lista" style="margin-top:12px">' + l.map(function (x) {
        var on = iguaisP(x.P, E.P);
        return '<div class="st" data-id="' + esc(x.id) + '"><div class="nm quebra">' + esc(x.n) + (on ? ' <span class="up">· na tela agora</span>' : '') + '</div><div class="sub">' + base().setores.filter(function (s) { return quadro(achar(E.loja).d, x.P).set[s]; }).map(function (s) { return nomeSet(s) + ' ' + N(pts(x.P, s)); }).join(' · ') + '</div>' +
          '<div class="bt dois"><button type="button" onclick="gnPontos.usar(this)"' + (on ? ' disabled' : '') + '>Usar estes pontos</button><button type="button" onclick="gnPontos.apagar(this)">Apagar</button></div></div>'; }).join('') + '</div>';
      var c = comparacao(), sel = function (k, rot) { return '<div><label for="pts-' + k + '">' + rot + '</label><select id="pts-' + k + '" onchange="gnPontos.escolher(\'' + k + '\',this.value)">' + [umaProp(TELA)].concat(l).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === E[k] ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') + '</select></div>'; };
      var lin = function (t, f) { return '<tr><td>' + t + '</td><td>' + f(0) + '</td><td>' + f(1) + '</td></tr>'; };
      return h + '<div class="par">' + sel('cA', 'Comparar') + sel('cB', 'com') + '</div>' + (c.igual ? '<p style="margin-top:10px">As duas estão com os mesmos pontos.</p>' : '') +
        '<div class="lista" style="margin-top:10px"><table class="cmp"><tr><th>' + esc(achar(E.loja).n) + '</th>' + c.p.map(function (x) { return '<th>' + esc(x.n) + '</th>'; }).join('') + '</tr>' +
        lin('1 ponto vale', function (i) { return R(c.q[i].vp); }) +
        c.set.map(function (x) { return lin(nomeSet(x.s), function (i) { return R0(x.c[i].v) + '<small>' + N(x.c[i].p) + (x.c[i].p === 1 ? ' ponto' : ' pontos') + '</small><small>' + pc(x.c[i].pc) + '</small>'; }); }).join('') +
        lin('Recebem menos que hoje', function (i) { return c.menos[i] + (c.menos[i] === 1 ? ' pessoa' : ' pessoas'); }) +
        lin('Maior queda em todas as lojas', function (i) { return pc(c.cai[i].v) + '<small>' + nomeSet(c.cai[i].s) + ', ' + esc(achar(c.cai[i].k).n) + '</small>'; }) + '</table></div>' +
        '<p style="margin-top:8px">Hoje, cada pessoa sem falta recebe ' + R(c.q[0].hj) + ' (' + esc(periodo()) + ').</p>' +
        '<div class="bt dois"><button type="button" onclick="gnPontos.wppComparacao()">📲 Mandar a comparação</button><button type="button" onclick="gnPontos.pdfComparacao()">📄 Comparação em PDF</button></div>';
    },
    ponto: function () {
      var q = quadro(semanas(achar(E.loja)), E.P, E.val);
      return '<span>1 ponto vale</span><b>' + R(q.vp) + '</b><span>' + R(q.L) + ' ÷ ' + N(q.T) + ' pontos' + (E.sem === SOMA && achar(E.loja).d.length > 1 ? ' (média das ' + achar(E.loja).d.length + ' semanas)' : '') + '</span>';
    },
    limite: function () {
      var x = extremos(noLimite(), E.P), onde = function (e) { return E.esc === 'todas' ? ' (' + esc(achar(e.k).n) + ')' : ''; };
      var b = function (f, v, on, t) { return '<button type="button" onclick="gnPontos.' + f + '(' + v + ')" aria-pressed="' + on + '">' + t + '</button>'; };
      return '<div class="bt dois">' + b('escopo', "'todas'", E.esc === 'todas', 'Em todas as lojas') + b('escopo', "'esta'", E.esc === 'esta', 'Só nesta loja') + '</div><div class="bt lim">' +
        LIMITES.map(function (n) { return b('limite', n, E.lim === n, n ? 'Até ' + n + '%' : 'Sem limite'); }).join('') + '</div><div class="res">' +
        (x.cai.v > -.005 && x.sobe.v < .005 ? 'Todos os setores recebem igual a hoje.' : '<div>Quem mais cai: ' + nomeSet(x.cai.s) + ', ' + pc(x.cai.v) + onde(x.cai) + '</div><div>Quem mais sobe: ' + nomeSet(x.sobe.s) + ', ' + pc(x.sobe.v) + onde(x.sobe) + '</div>') + '</div>';
    },
    lojas: function () {
      return base().L.map(function (l) {
        var q = quadro(l.d, E.P), x = extremos([l], E.P);
        return '<button type="button" class="lj" data-loja="' + esc(l.k) + '" aria-current="' + (l.k === E.loja) + '" onclick="gnPontos.loja(this.dataset.loja)"><span><b>' + esc(l.n) + '</b><small>1 ponto ' + R(q.vp) + ' · hoje ' + R0(q.hj) + ' por pessoa' + (l.d.length < N_SEM ? ' · só ' + l.d.length + ' semana' + (l.d.length > 1 ? 's' : '') : '') + '</small></span><span>' +
          pc(x.cai.v) + '<small>' + nomeSet(x.cai.s) + '</small></span></button>';
      }).join('');
    },
    lado: function () {
      var ls = [achar(E.loja), achar(E.com)].filter(Boolean), qs = ls.map(function (l) { var w = semanas(l); return w.length ? quadro(w, E.P, l.k === E.loja ? E.val : null) : null; });
      var lin = function (t, f) { return '<tr><td>' + t + '</td>' + qs.map(function (q) { return '<td>' + (q ? f(q) : '<span class="sub">sem dado</span>') + '</td>'; }).join('') + '</tr>'; };
      return '<table><tr><th></th>' + ls.map(function (l) { return '<th>' + esc(l.n) + '</th>'; }).join('') + '</tr>' + lin('1 ponto vale', function (q) { return R(q.vp); }) + lin('Hoje, todos', function (q) { return R0(q.hj); }) +
        base().setores.filter(function (s) { return qs.some(function (q) { return q && q.set[s]; }); }).map(function (s) {
          return lin(nomeSet(s) + '<small>' + N(pts(E.P, s)) + ' pontos</small>', function (q) { return q.set[s] ? R0(q.som * pts(E.P, s)) + '<small>' + pc(q.som * pts(E.P, s) / q.hj - 1) + '</small>' : '<span class="sub">não tem</span>'; });
        }).join('') + '</table>';
    },
    pessoas: function () {
      var ps = pessoas(semanas(achar(E.loja)), E.P, E.val), g = ps.filter(function (x) { return x.v - x.h >= .5; }).length, p = ps.filter(function (x) { return x.h - x.v >= .5; }).length;
      var soma = function (c) { return ps.reduce(function (t, x) { return t + x[c]; }, 0); };
      return '<p>' + (g || p ? g + (g === 1 ? ' pessoa recebe' : ' pessoas recebem') + ' mais e ' + p + (p === 1 ? ' recebe' : ' recebem') + ' menos do que hoje.' : 'Todo mundo recebe igual a hoje.') + '</p><div class="lista">' +
        base().setores.map(function (s) {
          var l = ps.filter(function (x) { return x.s === s; }).sort(function (a, b) { return b.v - a.v; });
          return l.length ? '<details data-s="' + esc(s) + '" ontoggle="gnPontos.abriu(this)"' + (E.ab[s] ? ' open' : '') + '><summary>' + nomeSet(s) + ' <span>· ' + l.length + (l.length > 1 ? ' pessoas' : ' pessoa') + '</span></summary>' + l.map(function (x) {
            return '<div class="st"><div class="nm">' + esc(x.n) + '</div><div class="sub">' + N(x.pts) + ' pontos' + (x.m.length ? ' · ' + x.m.join(', ') : '') + '</div>' + tri(x.h, x.v) + '</div>'; }).join('') + '</details>' : '';
        }).join('') + '<div class="st tot"><div class="nm">Total pago</div>' + tri(semanas(achar(E.loja)).reduce(function (t, w) { return t + (E.val != null ? E.val : w.liq); }, 0), soma('v')) + '</div></div>';
    }
  };
  function setorHtml(s) {
    var ws = semanas(achar(E.loja)), q = quadro(ws, E.P, E.val), n = q.set[s] ? Object.keys(q.set[s]).length : 0;
    if (!n) return '';
    return '<div class="st" data-s="' + esc(s) + '"><div class="a"><div><div class="nm">' + nomeSet(s) + '</div><div class="sub">' + n + (n > 1 ? ' pessoas' : ' pessoa') + ((SUG.indexOf(s) >= 0 || INI[s] == null) && pts(E.P, s) === (INI[s] == null ? PADRAO : INI[s]) ? ' · pontos sugeridos' : '') + '</div></div>' +
      '<div class="pt"><button type="button" onclick="gnPontos.passo(this,-1)" aria-label="Tirar 1 ponto de ' + nomeSet(s) + '">−</button><input inputmode="decimal" autocomplete="off" aria-label="Pontos de ' + nomeSet(s) + '" value="' + String(pts(E.P, s)).replace('.', ',') + '" oninput="gnPontos.digitou(this)" onblur="gnPontos.saiu()"><button type="button" onclick="gnPontos.passo(this,1)" aria-label="Somar 1 ponto em ' + nomeSet(s) + '">+</button></div></div><div class="r">' + tri(q.hj, q.som * pts(E.P, s)) + '</div></div>';
  }
  // Refaz só os resultados; o campo em que a pessoa está digitando não é tocado.
  function atualizar() {
    guardar();
    Object.keys(partes).forEach(function (k) { var el = $(k); if (el) el.innerHTML = partes[k](); });
    var cx = $('setores'); if (!cx) return;
    if (!cx.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') { var foco = cx.contains(document.activeElement) ? [document.activeElement.closest('.st').dataset.s, document.activeElement.getAttribute('aria-label')] : null;
      cx.innerHTML = base().setores.map(setorHtml).join('');
      if (foco) Array.prototype.forEach.call(cx.querySelectorAll('button'), function (b) { if (b.getAttribute('aria-label') === foco[1]) b.focus({ preventScroll: true }); });
      return; }
    var q = quadro(semanas(achar(E.loja)), E.P, E.val);
    Array.prototype.forEach.call(cx.querySelectorAll('.st'), function (st) { st.querySelector('.r').innerHTML = tri(q.hj, q.som * pts(E.P, st.dataset.s)); });
  }
  function painel() {
    if (!ehMestre()) return '<div style="padding:16px;color:var(--t2);font-size:14px">Este simulador é só para o cargo mestre.</div>';
    if (!_dashComissoesAll || !window.gnExtraPool) return _skelPanel(4);
    lembrar();
    var B = base();
    if (!B.L.length) return '<div style="padding:16px;color:var(--t2);font-size:14px">Não deu para ler as gorjetas das lojas agora. Toque em atualizar e tente de novo.</div>';
    acertar();
    var l = achar(E.loja), op = function (v, t, on) { return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    var w = E.sem === SOMA ? null : semanas(l)[0], guardou = l.d.filter(function (x) { return x.retido > .5; });
    return CSS + _reportBtnsRowHtml('Pontos') + '<div id="pts"><div class="aviso">🎯 Só simulação. Nada aqui muda as lojas nem o app Gorjetas.</div>' +
      '<label for="pts-loja">Loja</label><select id="pts-loja" onchange="gnPontos.loja(this.value)">' + B.L.map(function (x) { return op(x.k, x.n, x.k === E.loja); }).join('') + '</select>' +
      '<label for="pts-sem">Semana</label><select id="pts-sem" onchange="gnPontos.semana(this.value)">' + op(SOMA, l.d.length > 1 ? 'As ' + l.d.length + ' semanas somadas' : 'A semana fechada', E.sem === SOMA) + l.d.slice().reverse().map(function (x) { return op(x.i, rotSem(x.i), x.i === E.sem); }).join('') + '</select>' +
      (w ? '<label for="pts-val">Valor líquido a distribuir (R$)</label><input id="pts-val" inputmode="decimal" autocomplete="off" value="' + R(E.val != null ? E.val : w.liq).slice(3) + '" oninput="gnPontos.valor(this.value)">' : '') +
      '<div class="ponto" id="pts-ponto">' + partes.ponto() + '</div>' +
      '<h3>Pontos de cada setor</h3><p>Mude os pontos e veja na hora. O valor é de uma pessoa sem falta.</p><div class="lista" id="pts-setores">' + B.setores.map(setorHtml).join('') + '</div>' +
      '<div class="bt dois"><button type="button" onclick="gnPontos.iniciais()">Voltar aos pontos iniciais</button><button type="button" onclick="gnPontos.iguais()">Todos iguais (como é hoje)</button></div>' +
      '<h3>Balizador</h3><p>Hoje todos ganham igual. Escolha o máximo que um setor pode cair e o simulador sobe só os pontos de quem cairia mais que isso, nas últimas ' + N_SEM + ' semanas fechadas.</p><div id="pts-limite">' + partes.limite() + '</div>' +
      '<h3>Propostas guardadas</h3><p>Guarde os pontos que estão na tela com um nome, para testar outros sem perder estes.</p><label for="pts-nome">Nome da proposta</label><input id="pts-nome" autocomplete="off" maxlength="30" placeholder="' + esc(sugerido()) + '" value="' + esc(E.nome) + '" oninput="gnPontos.nome(this.value)" onkeydown="if(event.key===\'Enter\')gnPontos.guardarProp()">' +
      '<div class="bt"><button type="button" id="pts-guardar" onclick="gnPontos.guardarProp()">Guardar estes pontos</button></div><div id="pts-prop">' + partes.prop() + '</div>' +
      '<h3>Loja com loja</h3>' + (E.com ? '<label for="pts-com">Comparar com</label><select id="pts-com" onchange="gnPontos.comparar(this.value)">' + B.L.filter(function (x) { return x.k !== E.loja; }).map(function (x) { return op(x.k, x.n, x.k === E.com); }).join('') + '</select>' : '') +
      '<div class="lista" id="pts-lado" style="margin-top:10px">' + partes.lado() + '</div>' +
      '<h3>Todas as lojas</h3><p>Com estes pontos, o setor que mais cai em cada loja. Toque para abrir a loja.</p><div class="lista" id="pts-lojas">' + partes.lojas() + '</div>' + (B.fora.length ? '<p style="margin-top:8px">Sem semana fechada para simular: ' + esc(B.fora.join(', ')) + '.</p>' : '') +
      '<h3>Quanto cada pessoa recebe</h3><div id="pts-pessoas">' + partes.pessoas() + '</div>' +
      '<h3>Como a conta é feita</h3><ul><li>O valor é o líquido da semana no Gorjetas, já sem os 10% e sem a taxa da administração.</li><li>Divide pelo total de pontos de todo mundo. O resultado é o valor de 1 ponto.</li>' +
      '<li>Falta, atestado e férias pesam igual a hoje. Quem perderia metade da comissão fica com metade dos pontos.</li><li>Jovem aprendiz entra no setor dele, com a parte que já recebe hoje. Horista entra só com os dias que trabalhou, como hoje.</li>' +
      '<li>Seus pontos e as propostas ficam guardados só neste aparelho.</li>' + guardou.map(function (x) { return '<li>' + esc(l.n) + ' deixou ' + R(x.retido) + ' guardados na semana de ' + rotSem(x.i) + '. Esse valor só entra na conta da semana em que for pago.</li>'; }).join('') + '</ul></div>';
  }

  // ── WhatsApp e PDF: o que está na tela, por setor. SEM o nome das pessoas, porque sai do app. ──
  var sinal = function (v) { var n = Math.round(v * 100); return n === 0 ? 'igual' : (n > 0 ? '+' : '−') + Math.abs(n) + '%'; };
  function periodo() { var l = achar(E.loja); return E.sem !== SOMA ? 'semana de ' + rotSem(E.sem) : l.d.length > 1 ? l.d.length + ' semanas, ' + rotSem(l.d[0].i).split(' a ')[0] + ' a ' + rotSem(l.d[l.d.length - 1].i).split(' a ')[1] : rotSem(l.d[0].i); }
  function rel() {
    if (!ehMestre() || !_dashComissoesAll || !base().L.length) { alert('Aguarde os dados carregarem.'); return null; }
    acertar();
    var l = achar(E.loja), ws = semanas(l), q = quadro(ws, E.P, E.val);
    var per = periodo();
    return { l: l, q: q, per: per, val: E.val != null,
      set: base().setores.filter(function (s) { return q.set[s]; }).map(function (s) { var n = Object.keys(q.set[s]).length, v = q.som * pts(E.P, s); return { n: ROT[s] || s, p: N(pts(E.P, s)), g: n + (n > 1 ? ' pessoas' : ' pessoa'), v: v, d: v - q.hj, pc: v / q.hj - 1 }; }),
      lojas: base().L.map(function (x) { var y = quadro(x.d, E.P), e = extremos([x], E.P); return { n: x.n, vp: y.vp, hj: y.hj, cai: e.cai, sobe: e.sobe }; }) };
  }
  function texto() {
    var r = rel(); if (!r) return null;
    return '🎯 *SIMULAÇÃO: COMISSÃO POR PONTOS*\n' + r.l.n + ' · ' + r.per + '\n_É só simulação. Hoje todos recebem igual._\n\n1 ponto vale: *' + R(r.q.vp) + '*\n' + (r.val ? 'Valor simulado a distribuir: ' : 'Valor a distribuir: ') + R(r.q.L) + '\nHoje, cada pessoa sem falta: *' + R(r.q.hj) + '*\n\n*Por setor, pessoa sem falta*\n' +
      r.set.map(function (s) { return s.n + ' (' + s.p + ' pontos, ' + s.g + '): *' + R(s.v) + '* · ' + sinal(s.pc); }).join('\n') +
      '\n\n*Todas as lojas, últimas semanas fechadas*\n' + r.lojas.map(function (x) { return x.n + ': hoje ' + R0(x.hj) + ' · ' + (ROT[x.cai.s] || x.cai.s) + ' ' + sinal(x.cai.v) + ' · ' + (ROT[x.sobe.s] || x.sobe.s) + ' ' + sinal(x.sobe.v); }).join('\n');
  }
  window.gerarWppPontos = function () { var t = texto(); if (t) window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); };
  window.gerarPDFPontos = function () {
    var r = rel(); if (!r) return;
    var e = window.gnPdfEsc, cor = function (v) { return v > .005 ? 'verde' : v < -.005 ? 'verm' : null; };
    window.gnRelatorioPDF({ titulo: 'Simulação: comissão por pontos · ' + r.l.n + ' · ' + r.per,
      kpis: [{ label: '1 ponto vale', valor: R(r.q.vp) }, { label: r.val ? 'Valor simulado' : 'A distribuir', valor: R(r.q.L) }, { label: 'Hoje, por pessoa', valor: R(r.q.hj) }],
      html: window.gnPdfCartoes(r.set.map(function (s) { return { titulo: e(s.n), valor: sinal(s.pc), cor: cor(s.pc), sub: s.p + ' pontos · ' + s.g, linhas: [['Hoje', R(r.q.hj)], ['Por pontos', R(s.v)], ['Diferença', (s.d < -.5 ? '− ' : s.d >= .5 ? '+ ' : '') + R(Math.abs(s.d))]] }; }), { leg: 'É só simulação: hoje todos recebem igual. Valores de uma pessoa sem falta em ' + e(r.l.n) + '.' }) +
        '<div style="height:14px"></div>' + window.gnPdfCartoes(r.lojas.map(function (x) { return { titulo: e(x.n), valor: sinal(x.cai.v), cor: cor(x.cai.v), sub: 'quem mais cai: ' + e(ROT[x.cai.s] || x.cai.s), linhas: [['1 ponto vale', R(x.vp)], ['Hoje, por pessoa', R(x.hj)], ['Sobe: ' + e(ROT[x.sobe.s] || x.sobe.s), sinal(x.sobe.v)]] }; }), { leg: '&nbsp;<br>Todas as lojas com estes pontos, nas últimas semanas fechadas' }) });
  };
  window.enviarPDFPontosWpp = function () { return _pdfWppComo(window.gerarPDFPontos); };

  function textoComparacao() {
    if (!rel()) return null; var c = comparacao(); if (!c) return null;
    return '🎯 *SIMULAÇÃO: DUAS PROPOSTAS DE PONTOS*\n' + achar(E.loja).n + ' · ' + periodo() + '\n_É só simulação. Hoje todos recebem igual._\n\nHoje, cada pessoa sem falta: *' + R(c.q[0].hj) + '*\n' + (E.val != null ? 'Valor simulado a distribuir: ' + R(c.q[0].L) + '\n' : '') +
      c.p.map(function (x, i) { return '\n*' + x.n.replace(/[*_~`]/g, '') + '*\n1 ponto vale ' + R(c.q[i].vp) + '\n' + c.set.map(function (s) { return (ROT[s.s] || s.s) + ' (' + N(s.c[i].p) + (s.c[i].p === 1 ? ' ponto' : ' pontos') + '): *' + R(s.c[i].v) + '* · ' + sinal(s.c[i].pc); }).join('\n') +
        '\nRecebem menos que hoje: ' + c.menos[i] + (c.menos[i] === 1 ? ' pessoa' : ' pessoas') + '\nMaior queda em todas as lojas: ' + sinal(c.cai[i].v) + ' (' + (ROT[c.cai[i].s] || c.cai[i].s) + ', ' + achar(c.cai[i].k).n + ')'; }).join('\n');
  }
  function pdfComparacao() {
    if (!rel()) return; var c = comparacao(), e = window.gnPdfEsc; if (!c) return;
    window.gnRelatorioPDF({ titulo: 'Simulação: duas propostas de pontos · ' + achar(E.loja).n + ' · ' + periodo(),
      kpis: [{ label: 'Hoje, por pessoa', valor: R(c.q[0].hj) }, { label: E.val != null ? 'Valor simulado' : 'A distribuir', valor: R(c.q[0].L) }],
      html: window.gnPdfCartoes(c.p.map(function (x, i) { return { titulo: e(x.n), valor: R(c.q[i].vp), sub: '1 ponto vale', linhas: [['Recebem menos que hoje', c.menos[i] + (c.menos[i] === 1 ? ' pessoa' : ' pessoas')], ['Maior queda em todas as lojas', sinal(c.cai[i].v)], [e(ROT[c.cai[i].s] || c.cai[i].s) + ', ' + e(achar(c.cai[i].k).n), '']] }; })) + '<div style="height:14px"></div>' +
        window.gnPdfCartoes(c.set.map(function (s) { return { titulo: e(ROT[s.s] || s.s), linhas: c.p.map(function (x, i) { var y = s.c[i]; return [e(x.n) + ' (' + N(y.p) + ')', R(y.v), '<span style="color:' + (y.pc > .005 ? '#15803d' : y.pc < -.005 ? '#b91c1c' : '#555') + '">' + sinal(y.pc) + '</span>']; }) }; }),
          { leg: '&nbsp;<br>Por setor, pessoa sem falta. Entre parênteses, os pontos; a porcentagem é contra o que se paga hoje. É só simulação.' }) });
  }

  // ── Toques ──
  function mao() { E.B = Object.assign({}, E.P); E.lim = 0; }
  function refazLimite() { E.P = limitar(noLimite(), E.B, E.lim, base().setores); }
  var setorDe = function (el) { return el.closest('.st').dataset.s; };
  window.gnPontos = {
    painel: painel, texto: texto, ehMestre: ehMestre, estado: E,
    puro: { semanasDaLoja: semanasDaLoja, dividir: dividir, quadro: quadro, pessoas: pessoas, limitar: limitar, extremos: extremos },
    loja: function (k) { E.loja = k; E.val = null; if (E.lim && E.esc === 'esta') { acertar(); refazLimite(); } guardar(); renderDashboard(); },
    comparar: function (k) { E.com = k; atualizar(); },
    semana: function (v) { E.sem = v === SOMA ? SOMA : +v; E.val = null; renderDashboard(); },
    valor: function (t) { var v = ler(t); E.val = v > 0 ? v : null; atualizar(); },
    passo: function (el, d) { var s = setorDe(el); E.P[s] = Math.max(0, Math.min(100, pts(E.P, s) + d)); mao(); atualizar(); },
    digitou: function (el) { E.P[setorDe(el)] = Math.min(100, ler(String(el.value).replace('.', ','))); mao(); atualizar(); },
    saiu: function () { setTimeout(atualizar, 250); },   // depois do toque: redesenhar no meio dele perdia o clique
    limite: function (n) { E.lim = n; refazLimite(); atualizar(); },
    escopo: function (e) { E.esc = e; if (E.lim) refazLimite(); atualizar(); },
    iniciais: function () { E.P = Object.assign({}, INI); mao(); atualizar(); },
    iguais: function () { base().setores.forEach(function (s) { E.P[s] = 10; }); mao(); atualizar(); },
    nome: function (t) { E.nome = t; },
    guardarProp: function () {
      E.props = lerProps();
      var n = E.nome.trim().replace(/\s+/g, ' ').slice(0, 30) || sugerido(), l = props().slice(), i = l.findIndex(function (x) { return x.n.toLowerCase() === n.toLowerCase(); });
      if (i >= 0 && !confirm('Já existe "' + l[i].n + '". Trocar os pontos dela pelos que estão na tela?')) return;
      if (i < 0 && l.length >= MAX_PROP) { alert('São no máximo ' + MAX_PROP + ' propostas. Apague uma para guardar outra.'); return; }
      var x = { id: i >= 0 ? l[i].id : 'p' + Date.now() + Math.floor(Math.random() * 1e4), n: i >= 0 ? l[i].n : n, P: {} };
      base().setores.forEach(function (s) { x.P[s] = pts(E.P, s); });
      if (i >= 0) l[i] = x; else l.push(x);
      if (!gravarProps(l)) return;
      E.nome = ''; if (i < 0) E.cA = E.cB = '';
      var el = $('nome'); if (el) { el.value = ''; el.placeholder = sugerido(); }
      atualizar();
    },
    usar: function (el) { var x = umaProp(el.closest('.st').dataset.id); if (!x) return; E.P = Object.assign({}, x.P); mao(); atualizar(); },
    apagar: function (el) {
      E.props = lerProps(); var id = el.closest('.st').dataset.id, x = umaProp(id); if (!x) { atualizar(); return; }
      if (!confirm('Apagar "' + x.n + '"? Os pontos que estão na tela não mudam.')) return;
      if (gravarProps(props().filter(function (y) { return y.id !== id; }))) { var c = $('nome'); if (c) c.placeholder = sugerido(); atualizar(); }
    },
    escolher: function (k, v) { var o = k === 'cA' ? 'cB' : 'cA'; if (E[o] === v) E[o] = E[k]; E[k] = v; atualizar(); },
    wppComparacao: function () { var t = textoComparacao(); if (t) window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); }, pdfComparacao: pdfComparacao,
    abriu: function (el) { E.ab[el.dataset.s] = el.open; }
  };
})();
