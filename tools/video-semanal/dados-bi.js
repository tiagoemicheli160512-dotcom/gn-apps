// Dados do fechamento do MÊS ou do TRIMESTRE, das mesmas funções do BI (Painel › BI). Só leitura: nada além de GET sai daqui.
// Uso: node dados-bi.js mes|tri <deslocamento: -1 = o que fechou por último> saida.json
const path = require('path'), REPO = path.join(__dirname, '..', '..'), C = require(REPO + '/tests/_env'), { chromium } = require('playwright'), fs = require('fs');
const [, , PER, OFF, SAIDA] = process.argv;
if (!/^(mes|tri)$/.test(PER || '') || !SAIDA) { console.error('uso: node dados-bi.js mes|tri -1 saida.json'); process.exit(1); }
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {}), ctx = await b.newContext({ viewport: { width: 1300, height: 900 } }), falhas = [], erros = [];
  await ctx.route('**/*', async r => { const q = r.request(), u = q.url(), h = q.headers();
    if (/^(file|data|blob):/.test(u)) return r.continue();
    if (/\/rest\/v1\//.test(u) && q.method() === 'GET') {
      const hh = { apikey: h.apikey || '', Authorization: h.authorization || '' }; for (const k of ['range', 'prefer', 'accept']) if (h[k]) hh[k] = h[k];
      for (let i = 0; i < 3; i++) try { const x = await fetch(u, { headers: hh }), t = await x.text(); if (x.status >= 400) falhas.push(x.status + ' ' + u.slice(40, 140));
        return r.fulfill({ status: x.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: t }).catch(() => {}); } catch (e) { if (i === 2) falhas.push('rede ' + u.slice(40, 140)); } }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }).catch(() => {}); });
  const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message));
  await p.goto('file://' + REPO + '/public/gn-home.html');
  await C.esperarApp(p, ['LOJAS_LISTA', '_dashFat'], ['_biGCarregar', '_biGestaoDados', '_biGestaoTexto', '_biDre', '_dreCarregar', '_biGestaoBancoCouvert', '_biGestaoAux']);
  const r = await p.evaluate(async ([per, off]) => {
    LOJAS_LISTA = LOJAS_TODAS.slice(); _biGPer = per; _biGOff = off; _biEscopo = 'REDE';
    if (!await _dreCarregar(true)) throw new Error('CMV e DP não carregaram');
    await _biGCarregar();
    const G = _biGestaoDados(); if (!G) throw new Error('vendas não carregaram');
    if (G.R.parcial) throw new Error('o período ainda não fechou: ' + G.R.rot);
    const { R, D, c, cp, lojas } = G, v = x => (parseFloat(x.venda_salao) || 0) + (parseFloat(x.venda_delivery) || 0);
    const meses = []; for (let m = R.de.slice(0, 7); m <= R.ate.slice(0, 7); m = _biGMesSeguinte(m)) meses.push(m);
    const evo = meses.slice(); while (evo.length < 3) { const [y, m] = evo[0].split('-').map(Number), a = m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0'); if (a + '-01' < BI_G_PRIMEIRO_DADO) break; evo.unshift(a); }
    // Venda por mês e "semana típica" (média de cada dia da semana, somada): mês com 5 domingos não parece melhor só por isso.
    const fat = {}, dow = {};
    D.vendas.forEach(x => { const k = _normLoja(x.loja), d = String(x.data_operacao).slice(0, 10), m = d.slice(0, 7), q = v(x); if (!lojas.includes(k) || !evo.includes(m) || q <= 0) return;
      (fat[k] = fat[k] || {})[m] = (fat[k][m] || 0) + q; const w = new Date(d + 'T12:00:00').getDay(), o = ((dow[k] = dow[k] || {})[m] = dow[k][m] || {}); (o[w] = o[w] || []).push(q); });
    const tip = (k, m) => { const o = (dow[k] || {})[m] || {}, ds = Object.keys(o); return ds.length < 7 ? null : ds.reduce((t, w) => t + o[w].reduce((a, z) => a + z, 0) / o[w].length, 0); };
    const dias = (k, m) => Object.values((dow[k] || {})[m] || {}).reduce((t, a) => t + a.length, 0);
    const dre = (ls, ms) => { const pl = {}; ls.forEach(l => { pl[l] = { mesesRange: ms, fatMes: fat[l] || {} }; }); return Object.fromEntries(_biDre(pl, ls).map(x => [x.c.k, { ideal: x.ideal, pct: x.real && x.real.pct, rs: x.real && x.real.rs }])); };
    const falta = []; lojas.forEach(l => meses.forEach(m => { const x = _dreRealizado(l, m); if (!((fat[l] || {})[m] > 0)) return; DRE_CAMPOS.forEach(f => { if (!_dreTem(x[f.k])) falta.push(LOJA_DISPLAY[l] + ' ' + m + ' ' + f.label); }); }));
    const aux = _biGestaoAux(G), pag = BI_PAG.map(x => [x.rot, c.pag[x.k]]).concat([['Outros', c.pagOutros]]).filter(x => x[1] > 0), cDe = aux.ini.canc && aux.ini.canc > R.de ? aux.ini.canc : R.de;
    return { per, R, meses, evo, falta, prev: cp ? { total: cp.total, op: cp.opEsc } : null, total: c.total, dias: c.dias, salao: c.salao, deliv: c.deliv, dow: c.dowMedia, pag, op: c.opEsc, cancDe: cDe, cancFat: aux.fatEntre(null, cDe, R.ate),
      rede: { fat: Object.fromEntries(evo.map(m => [m, lojas.reduce((t, l) => t + ((fat[l] || {})[m] || 0), 0)])), tip: Object.fromEntries(evo.map(m => [m, lojas.reduce((t, l) => t + (tip(l, m) || 0), 0)])), dre: dre(lojas, meses), dreMes: Object.fromEntries(evo.map(m => [m, dre(lojas, [m])])) },
      lojas: lojas.filter(l => c.porLoja[l] > 0).map(l => { const bc = _biGestaoBancoCouvert(G, l); return { k: l, nome: LOJA_DISPLAY[l] || l, inativa: !!((window.GN_LOJAS || []).find(x => x.userKey === l) || {}).inativa, fat: c.porLoja[l], mes: (fat[l] || {}), tip: Object.fromEntries(evo.map(m => [m, tip(l, m)])), dias: Object.fromEntries(evo.map(m => [m, dias(l, m)])),
        dre: dre([l], meses), dreMes: Object.fromEntries(evo.map(m => [m, dre([l], [m])])), op: c.op[l], cancPct: (f => f > 0 ? c.op[l].cancValor / f * 100 : null)(aux.fatEntre(l, cDe, R.ate)), s10Ini: D.caixa.filter(f => _normLoja(f.loja) === l && String(f.data) >= R.de && [].concat(f.gn_caixa_gorjeta || []).length).map(f => String(f.data).slice(0, 10)).sort()[0] || null, couvert: bc.couvert, banco: bc.banco }; }),
      texto: _biGestaoTexto(false).msg, semLer: Object.keys(D).filter(k => /^erro/.test(k) && D[k]) };
  }, [PER, +OFF || -1]);
  await b.close();
  if (falhas.length || r.semLer.length) throw new Error('leitura incompleta: ' + falhas.concat(r.semLer).join(' | '));
  if (r.falta.length) throw new Error('falta lançar no BI: ' + r.falta.join(', '));
  if (Math.abs(r.lojas.reduce((t, l) => t + l.fat, 0) - r.total) > 1) throw new Error('soma das lojas diferente do total');
  fs.writeFileSync(SAIDA, JSON.stringify(r, null, 1)); const f = x => x == null ? '-' : x.toFixed(1);
  console.log(r.R.rot, 'total', Math.round(r.total), 'meses', r.evo.join(' '), 'erros de tela', erros.length);
  console.log('rede', JSON.stringify(r.rede)); r.lojas.forEach(l => console.log(l.nome, l.inativa ? '(inativa)' : '', Math.round(l.fat), 'típica', r.evo.map(m => f(l.tip[m] / 1000)).join('/'), 'dias', r.evo.map(m => l.dias[m]).join('/'), 'CMV', f(l.dre.cmv.pct), r.evo.map(m => f(l.dreMes[m].cmv.pct)).join('/'), 'DP', f(l.dre.folha.pct), r.evo.map(m => f(l.dreMes[m].folha.pct)).join('/'), 'util', f(l.dre.utilidades.pct), 's10%', f(l.op.s10Dez * 1000 / l.fat), 'canc', f(l.cancPct)));
})().catch(e => { console.error('PAROU:', e.message); process.exit(1); });
