// Dados do fechamento da semana passada, tirados das MESMAS funções do Painel. Só leitura: gravação e função do banco não saem.
const path = require('path'), REPO = path.join(__dirname, '..', '..'), C = require(REPO + '/tests/_env'), { chromium } = require('playwright'), fs = require('fs');
const LEITURA = ['gn_nf_semana'];   // funções do banco que só leem
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {}), ctx = await b.newContext({ viewport: { width: 1300, height: 900 } });
  let falhas = [];
  await ctx.route('**/*', async r => { const q = r.request(), u = q.url();
    if (/^(file|data|blob):/.test(u)) return r.continue();
    const rpc = (u.match(/\/rpc\/(\w+)/) || [])[1], h = q.headers();
    if (/\/rest\/v1\//.test(u) && (q.method() === 'GET' || LEITURA.includes(rpc))) {
      const hh = { apikey: h.apikey || '', Authorization: h.authorization || '' }; for (const k of ['range', 'prefer', 'content-type', 'accept']) if (h[k]) hh[k] = h[k];
      for (let i = 0; i < 3; i++) try { const x = await fetch(u, { method: q.method(), headers: hh, body: q.method() === 'GET' ? undefined : q.postData() }); const t = await x.text();
        if (x.status >= 400) falhas.push(x.status + ' ' + u.slice(40, 140)); const o = { 'access-control-allow-origin': '*' }; const cr = x.headers.get('content-range'); if (cr) o['content-range'] = cr;
        return r.fulfill({ status: x.status, contentType: 'application/json', headers: o, body: t }).catch(() => {}); } catch (e) { if (i === 2) falhas.push('rede ' + u.slice(40, 140)); }
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }).catch(() => {}); });
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.goto('file://' + REPO + '/public/gn-home.html');
  await C.esperarApp(p, ['LOJAS_LISTA', '_dashFat'], ['renderDashboard', '_loadDashAll', '_sem10MacroDados', '_carnesRanking', '_cancelMacroDados']);
  const r = await p.evaluate(async () => {
    session = { id: 1, nome: 'Dono', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    LOJAS_LISTA = LOJAS_TODAS.slice(); _dashPer = 'sem'; _dashWoff = -1; await _syncMetas(); await _loadDashAll();
    const carnes = await _carnesBuscarSemana(0), rk = _carnesRanking(carnes.porLoja || carnes), s = _sem10MacroDados(), c = _cancelMacroDados(), nome = k => LOJA_DISPLAY[k] || k;
    const cons = _lojasFatConsolidado(), at = _dashRangeOf(-1), an = _dashRangeOf(-2);
    await gnLojasFechadasPronto();
    const H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
    const cd = await gnFetchJson(`${SB_URL}/rest/v1/checklist_diario?data_operacao=gte.${an.from}&data_operacao=lte.${at.to}&select=loja,data_operacao,venda_salao,venda_delivery`, H, 'video', null);
    const num = v => typeof v === 'number' ? v : (parseFloat(String(v == null ? 0 : v).replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || 0);
    const vendas = (cd || []).map(r => [_normLoja(r.loja), r.data_operacao, r.venda_salao, r.venda_delivery]).filter(r => cons.includes(r[0]));
    const itens = await gnFetchJson(`${SB_URL}/rest/v1/gn_vendidos_diario?data=gte.${at.from}&data=lte.${at.to}&select=loja,data,itens`, H, 'video', null);
    const soma = {}; (itens || []).filter(r => cons.includes(_normLoja(r.loja))).forEach(r => Object.values(typeof r.itens === 'string' ? JSON.parse(r.itens) : r.itens || {}).forEach(i => { const q = +i.q || 0; if (!q || /EMBALAGEM/i.test(i.nome)) return; const o = soma[i.nome] = soma[i.nome] || { nome: i.nome, grupo: i.grupo, q: 0 }; o.q += q; }));
    const nfR = await (await fetch(`${SB_URL}/rest/v1/rpc/gn_nf_semana`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_semana: at.from }) })).json();
    const nf = LOJAS_LISTA.filter(k => cons.includes(k)).map(k => { const slug = (GN_LOJAS.find(l => l.userKey === k) || {}).lojaSlug, rec = +(nfR.find(x => x.tipo === 'rec' && x.chave === slug) || {}).valor || 0, lan = +(nfR.find(x => x.tipo === 'nf' && _normLoja(x.chave) === k) || {}).valor || 0; return { nome: nome(k), slug, rec, lan }; });
    const vendDias = {}; (itens || []).forEach(r => { const k = _normLoja(r.loja); vendDias[k] = (vendDias[k] || 0) + 1; });
    _triosPer = 'sem'; _triosGerOff = 0; await _loadTriosGerencia();
    const tg = _triosGerData, tr = tg.chaves.filter(k => cons.includes(k)).map(k => ({ k, s: tg.porSemana[k + '|' + tg.iniISO] })).filter(x => x.s), ct = {};
    const agenda = await gnFetchJson(`${SB_URL}/rest/v1/gn_trios_agenda?data=gte.${at.from}&data=lte.${at.to}&select=data,loja,couver_qtd,couver_valor`, H, 'video', null);
    (agenda || []).forEach(r => { const k = _triosChaveDaLinha(r), c = k + '|' + String(r.data).slice(0, 10); ct[c] = (ct[c] || 0) + (+r.couver_qtd || 0); });
    const bandas = { ini: tg.iniISO, lojas: tr.map(({ k, s }) => ({ nome: nome(k), couver: s.couver, cache: s.cacheDevido, saldo: s.saldo, status: s.status, sem: s.diasSemCouver, naoVeio: s.diasSemShow, dias: s.dias.map(d => [d.dia, d.couver, d.cacheDevido, ct[k + '|' + d.dia] || 0]) })) };
    const bp = _bloqPeriodos(), br = await gnFetchJson(`${SB_URL}/rest/v1/gn_travas_registro?dia=gte.${bp.ini}&dia=lte.${bp.fim}&select=loja,tipo,dia,hard,detalhe,primeiro_em,ultimo_visto_em,resolvido_em&order=dia.asc&limit=1000`, H, 'video', null);
    if (br.length >= 1000) throw new Error('travas: passou de 1.000 linhas');
    const bloq = _bloqRankingsDe(bp, br, Date.now()).map(x => ({ nome: x.nome, casos: x.casos, antes: x.antes, delta: x.delta, tipos: Object.values(x.tipos).sort((a, b) => b.casos - a.casos).map(t => [_bloqRotulo(t.tipo), t.casos]) }));
    const ini4 = carnes.iniISO || carnes.ini || null;
    return { range: _dashRangeOf(-1), ant: _dashRangeOf(-2), lojas: LOJAS_LISTA.map(k => ({ k, nome: nome(k), fat: _dashFat[k] || 0, prev: _dashFatPrev[k] || 0, meta: _dashMetaDe(k), cons: cons.includes(k) })),
      diaLoja: _dashFatDiaLoja, dia: _dashFatDia,
      sem10: { valor: s.valor, dez: s.dez, qtd: s.qtd, lojas: s.lojas.map(l => ({ nome: l.nome, valor: l.valor, dez: l.dez, n: l.itens.length })), sem: s.semNota.map(x => [x.nome, x.estado]) },
      cancel: { lojas: c.lojas.map(l => ({ nome: l.nome, valor: l.valor, n: l.itens.length, semFoto: l.semFoto, motivos: l.itens.map(i => [i.motivo_categoria || '', i.valor]) })), chaves: Object.keys(c), itemEx: Object.keys((c.lojas[0] || { itens: [{}] }).itens[0]) },
      vendas, ini4, itens: Object.values(soma).sort((a, b) => b.q - a.q).slice(0, 60), nf, vendDias, bandas, bloq, fechados: at.dates.concat(an.dates).filter(d => gnLojaFechada(d, 'BANGU')), carnes: { modo: rk.modo, rede: rk.rede, ranq: rk.ranq.map(x => ({ nome: x.nome, pct: x.desvio && x.desvio.pct, mais: x.desvio && x.desvio.mais, menos: x.desvio && x.desvio.menos })), fora: rk.fora.map(x => [x.nome, x.motivo]) } };
  });
  r.falhas = falhas; r.erros = erros; fs.writeFileSync(process.argv[2] || 'dados.json', JSON.stringify(r, null, 1));
  console.log(JSON.stringify({ range: r.range.from + ' ' + r.range.to, falhas, erros })); console.log(r.lojas.map(l => [l.nome, Math.round(l.fat), Math.round(l.prev), Math.round(l.meta), l.cons].join(' ')).join('\n'));
  console.log(JSON.stringify(r.dia), JSON.stringify(r.sem10).slice(0, 1200)); console.log(JSON.stringify(r.nf), JSON.stringify(r.vendDias), r.itens.slice(0, 5).map(i => i.nome + ' ' + i.q).join('; ')); console.log(JSON.stringify(r.bandas)); console.log(JSON.stringify(r.bloq)); console.log('VENDAS', r.vendas.length, r.ini4, r.fechados, JSON.stringify(r.vendas.slice(0, 3))); console.log(r.cancel.chaves, r.cancel.itemEx, r.cancel.lojas.map(l => [l.nome, l.n, l.valor.toFixed(2), l.semFoto].join(' ')).join(' | ')); console.log(JSON.stringify(r.carnes).slice(0, 2200));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
