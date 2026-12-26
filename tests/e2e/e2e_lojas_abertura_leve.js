// App Lojas: abertura leve (26/12/2026). Quem é de uma loja só baixava o histórico de todas (≈16 MB). Agora vem a
// linha dela inteira e, das outras, só o que o app usa (rpc gn_lojas_leve). Mestre e compras continuam com tudo.
// Nuvem de mentira com a mesma regra da função do banco; tudo inventado.
const C = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || C.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const copia = o => JSON.parse(JSON.stringify(o));
const SEMPRE = ['estIniAll', 'transferAll', 'avariasAll', 'urgenciaTemplate', 'urgenciaGlobal', 'fatoresConversao', 'mapeamentoPedido', 'pedidoCustom', 'pedidoRemovidos', 'pedidoRestaurados', 'minAll'];
const DELA = ['vendasAll', 'contAll', 'entradasAll', 'pedidoAll', 'pedidoConfs', 'devolucoesAll'];
(async () => {
  const seg = '2026-12-14', velha = '2026-10-05';
  const T1 = { id: 't1', data: '2026-12-15T12:00:00Z', origem: 'CAXIAS', destino: 'BANGU', insumo: 'ARROZ', qtd: 2, quitado: false };
  const T2 = { id: 't2', data: '2026-10-06T12:00:00Z', origem: 'BANGU', destino: 'CAXIAS', insumo: 'OLEO', qtd: 1, quitado: false };
  const lin = all_data => ({ all_data, rev: 1, updated_at: '2026-12-01T00:00:00Z' });
  const base = () => ({
    BANGU: lin({ estIniAll: { ['BANGU|' + seg]: { ARROZ: 10, OLEO: 4 } }, entradasAll: { ['BANGU|' + seg]: [{ id: 'b1', insumo: 'ARROZ', qtd: 1 }], ['BANGU|' + velha]: [{ id: 'b0', insumo: 'OLEO', qtd: 1 }] },
      pedidoAll: { ['BANGU|' + velha]: { 7: { und: 3 } } }, transferAll: { ['BANGU|' + seg]: [T1] }, utensilios_saldo: { copo: 3 } }),
    CAXIAS: lin({ estIniAll: { ['CAXIAS|' + seg]: { ARROZ: 50, FEIJAO: 9 }, ['CAXIAS|' + velha]: { ARROZ: 1 } }, entradasAll: { ['CAXIAS|' + seg]: [{ id: 'c1', insumo: 'FEIJAO', qtd: 2 }] },
      pedidoAll: { ['CAXIAS|' + seg]: { 5: { und: 8 } } }, contAll: { ['CAXIAS|' + seg]: { ARROZ: 48 } }, minAll: { CAXIAS: { ARROZ: 6 } }, transferAll: { ['CAXIAS|' + seg]: [T1], ['CAXIAS|' + velha]: [T2] }, avariasAll: { CAXIAS: [{ id: 'av1', insumo: 'X' }] } }),
    MASTER_CONFIG: lin({ fichasCustom: {}, nfMapeamentos: { 'ARROZ X': 'ARROZ' } }),
    URGENCIA_CONFIG: lin({ urgenciaGlobal: [] }), DOCS_Bangu: lin({ alvara: 'x' }),
  });
  const browser = await chromium.launch({ executablePath: C.CHROMIUM });
  const abre = async (nuvem, o) => {
    const log = [], ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-12-16T14:00:00');
    if (o.sess) await ctx.addInitScript(([s]) => { if (location.protocol === 'about:') return; localStorage.setItem('gn_session_v1', JSON.stringify({ ...s, ts: Date.now() })); sessionStorage.setItem('gn_usuario', JSON.stringify({ ...s, validado: true })); sessionStorage.setItem('gn_loja_sessao', LOJ(s.loja)); function LOJ(l) { return l === 'GERAL' ? 'BANGU' : l; } }, [o.sess]);
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = new URL(q.url()), m = q.method(), json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/gn_usuarios_publico/.test(u.pathname) && o.sess) return json([{ ...o.sess, ativo: true }]);
      if (/rpc\/gn_lojas_leve$/.test(u.pathname)) {
        if (o.semFuncao) { log.push({ t: 'LEVE404' }); return r.fulfill({ status: 404, body: '{}' }); }
        const b = JSON.parse(q.postData()); log.push({ t: 'LEVE', loja: b.p_loja, so: b.p_lojas, desde: b.p_desde }); const foto = JSON.parse(JSON.stringify(nuvem)); if (o.lento) await new Promise(k => setTimeout(k, o.lento));   // a resposta é de quando o banco leu
        return json(Object.keys(foto).filter(n => !b.p_lojas || b.p_lojas.includes(n)).map(n => { const a = {}, d = foto[n].all_data;
          Object.keys(d).forEach(k => { if (n === 'MASTER_CONFIG' || SEMPRE.includes(k) || (n === b.p_loja && DELA.includes(k))) a[k] = k === 'estIniAll' && n !== b.p_loja ? Object.fromEntries(Object.entries(d[k]).filter(([c]) => c.split('|')[1] >= b.p_desde)) : d[k]; });
          return { loja: n, all_data: a, updated_at: foto[n].updated_at, rev: foto[n].rev }; }));
      }
      if (/gn_provisoes$/.test(u.pathname) && o.entrega && /AGUARDANDO/.test(u.search)) { await new Promise(k => setTimeout(k, 1500));   // chega depois da puxada
        return json([{ id: 'p1', loja_slug: 'bangu', status: 'AGUARDANDO', data_entrega: '2026-12-10', fornecedor: 'FORN TESTE', qtd_prevista: 1, gn_catalogo: { produto: 'ITEM TESTE', und: 'CX' }, gn_pedidos: { data_pedido: '2026-12-08', regiao: 'RJ' } }]); }
      if (!/\/gn_lojas$/.test(u.pathname)) return json([]);
      const p = u.searchParams, eq = (p.get('loja') || '').match(/^eq\.(.*)$/), den = (p.get('loja') || '').match(/^in\.\((.*)\)$/), sel = (p.get('select') || 'loja,all_data').split(',');
      if (m === 'PATCH') {
        const l = nuvem[eq[1]], cond = (p.get('rev') || '').match(/^eq\.(\d+)$/); log.push({ t: 'PATCH', loja: eq[1] }); if (!l) return json([]);
        if (cond && +cond[1] !== l.rev) return json([]);
        Object.assign(l, { all_data: JSON.parse(q.postData()).all_data, rev: l.rev + 1 }); return json([{ rev: l.rev }]);
      }
      if (m !== 'GET') return json([]);
      const nomes = eq ? [eq[1]] : den ? den[1].split(',').map(x => x.replace(/"/g, '')) : Object.keys(nuvem);
      if (sel.includes('all_data') && !eq && (den || !p.get('loja'))) log.push({ t: den ? 'PARTE' : 'TUDO', so: den ? nomes : u.search });
      return json(nomes.filter(n => nuvem[n]).map(n => Object.fromEntries(sel.map(c => [c, c === 'loja' ? n : nuvem[n][c]]))));
    });
    const p = await ctx.newPage(); p.erros = []; p.log = log; await p.goto('about:blank'); p.on('pageerror', e => p.erros.push(String(e))); p.on('dialog', d => d.accept().catch(() => {}));
    await p.goto('file://' + LOJAS);
    await p.waitForFunction(() => { try { return sbStatus === 'online' && Object.keys(_sbRevVisto).length > 0; } catch (e) { return false; } }, null, { timeout: 30000 });
    await p.evaluate(() => { clearInterval(sbPollTimer); window.__calmo = async () => { for (let i = 0; i < 6; i++) { await _forcarSyncPendente(); await new Promise(k => setTimeout(k, 30)); } }; return __calmo(); });
    return p;
  };
  const ger = { id: 1, nome: 'Ger', cargo: 'gerente', loja: 'BANGU', permissoes: { lojas: true } }, mes = { id: 2, nome: 'Mes', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
  const conta = (p, t) => p.log.filter(x => x.t === t).length;
  const estado = p => p.evaluate(() => { const de = (m, l) => Object.fromEntries(Object.entries(m).filter(([k]) => k.startsWith(l + '|')).sort());
    return { meu: ['estIniAll', 'vendasAll', 'contAll', 'entradasAll', 'pedidoAll', 'pedidoConfs'].map(n => de(eval(n), 'BANGU')), t: Object.fromEntries(Object.entries(transferAll).sort()), est: de(estIniAll, 'CAXIAS'), av: avariasAll, nf: nfMapeamentos, saldo: [getEmprestimosAbertos().enviados.map(x => x.id), getEmprestimosAbertos().recebidos.map(x => x.id)] }; });

  const N1 = base(), g = await abre(N1, { sess: ger });
  check('gerente: abre só com a leitura leve, da loja dele', conta(g, 'LEVE') === 1 && !conta(g, 'TUDO') && g.log.find(x => x.t === 'LEVE').loja === 'BANGU' && g.log.find(x => x.t === 'LEVE').desde === '2026-12-07', g.log);
  check('…e não recebe notas e pedidos das outras lojas', await g.evaluate(() => !Object.keys(entradasAll).concat(Object.keys(pedidoAll)).some(k => k.startsWith('CAXIAS'))));
  const N2 = base(), velho = await abre(N2, { sess: ger, semFuncao: true });
  check('função fora do ar: cai na leitura completa de sempre', conta(velho, 'LEVE404') >= 1 && conta(velho, 'TUDO') === 1, velho.log);
  const e1 = await estado(g), e2 = await estado(velho);
  check('tudo o que é da loja, as transferências, o estoque recente das outras e as avarias: igual à leitura completa', JSON.stringify(e1) === JSON.stringify(e2) && e1.saldo[1].join() === 't1' && e1.saldo[0].join() === 't2', { e1, e2 });
  check('a nuvem não muda só por abrir (outras lojas)', JSON.stringify(N1.CAXIAS) === JSON.stringify(base().CAXIAS));

  // Puxada automática
  await g.evaluate(async () => { for (let i = 0; i < 3; i++) { await sbPull(true); await __calmo(); } });   // assenta
  g.log.length = 0; await g.evaluate(async () => { await sbPull(true); await sbPull(true); await __calmo(); });
  check('tela parada: não baixa nada nem regrava', !conta(g, 'LEVE') && !conta(g, 'TUDO') && !conta(g, 'PATCH'), g.log);
  N1.CAXIAS.all_data.estIniAll['CAXIAS|' + seg].ARROZ = 47; N1.CAXIAS.rev++; N1.DOCS_Bangu.rev++;
  await g.evaluate(async () => { await sbPull(true); await __calmo(); });
  const lv = g.log.filter(x => x.t === 'LEVE');
  check('outra loja mudou: relê só ela, também de leve', lv.length === 1 && lv[0].so.sort().join() === 'CAXIAS,DOCS_Bangu' && !conta(g, 'TUDO') && await g.evaluate(k => estIniAll[k].ARROZ, 'CAXIAS|' + seg) === 47, g.log);

  // Empréstimo: as duas pontas do estoque, com a outra loja lançando ao mesmo tempo
  await g.evaluate(k => { entradasAll[k] = [{ id: 'fantasma' }]; pedidoAll[k] = { 5: { und: 1 } }; contAll[k] = { ARROZ: 1 }; minAll.CAXIAS = { ARROZ: 0 }; }, 'CAXIAS|' + seg);   // sobra velha no aparelho
  N1.CAXIAS.all_data.entradasAll['CAXIAS|' + seg].push({ id: 'c2', insumo: 'SAL', qtd: 1 }); N1.CAXIAS.all_data.estIniAll['CAXIAS|' + seg].ARROZ = 45; N1.CAXIAS.rev++;
  await g.evaluate(async () => { saldoDisponivelInsumo = () => ({ ok: true, saldo: 10 }); addTransferencia('CAXIAS', 'ARROZ', 'UN', 3, 1, 'teste'); await new Promise(k => setTimeout(k, 400)); await __calmo(); });
  const cx = N1.CAXIAS.all_data, bg = N1.BANGU.all_data;
  check('empréstimo: sai de Bangu (10 − 3) e entra na Caxias sobre o valor novo de lá (45 + 3)', bg.estIniAll['BANGU|' + seg].ARROZ === 7 && cx.estIniAll['CAXIAS|' + seg].ARROZ === 48 && cx.estIniAll['CAXIAS|' + seg].FEIJAO === 9, { b: bg.estIniAll, c: cx.estIniAll });
  check('…com o registro nas duas lojas', bg.transferAll['BANGU|' + seg].length === 2 && cx.transferAll['CAXIAS|' + seg].length === 2 && cx.transferAll['CAXIAS|' + velha].length === 1);
  check('…e sem levar sobra velha pra linha da outra loja', cx.entradasAll['CAXIAS|' + seg].map(x => x.id).join() === 'c1,c2' && cx.pedidoAll['CAXIAS|' + seg][5].und === 8 && cx.contAll['CAXIAS|' + seg].ARROZ === 48 && cx.minAll.CAXIAS.ARROZ === 6 && cx.estIniAll['CAXIAS|' + velha].ARROZ === 1, cx);
  check('o que outro app guarda na linha continua lá', bg.utensilios_saldo.copo === 3 && bg.pedidoAll['BANGU|' + velha][7].und === 3);
  const idT = await g.evaluate(() => getTransfPorLoja().enviadas.find(t => t.motivo === 'teste').id);
  await g.evaluate(async id => { window.confirm = () => true; delTransferencia(id); await new Promise(k => setTimeout(k, 400)); await __calmo(); }, idT);
  check('cancelar devolve nas duas pontas', N1.BANGU.all_data.estIniAll['BANGU|' + seg].ARROZ === 10 && N1.CAXIAS.all_data.estIniAll['CAXIAS|' + seg].ARROZ === 45 && N1.CAXIAS.all_data.transferAll['CAXIAS|' + seg].length === 1, { b: N1.BANGU.all_data.estIniAll, c: N1.CAXIAS.all_data.estIniAll });

  // Entrou outra pessoa sem recarregar a página
  g.log.length = 0;
  await g.evaluate(async () => { lojaForcada = null; loja = 'CAXIAS'; await sbPull(true); await __calmo(); });
  check('entrou um mestre na mesma tela: passa a ler tudo', conta(g, 'TUDO') === 1 && await g.evaluate(k => (entradasAll[k] || []).some(x => x.id === 'c1'), 'CAXIAS|' + seg), g.log);
  const N3 = base(), h = await abre(N3, { sess: ger }); h.log.length = 0;
  await h.evaluate(async () => { lojaForcada = loja = 'CAXIAS'; await sbPull(true); await __calmo(); });
  check('entrou gente de outra loja: relê com a linha dela inteira', h.log.some(x => x.t === 'LEVE' && x.loja === 'CAXIAS' && !x.so) && await h.evaluate(k => pedidoAll[k][5].und, 'CAXIAS|' + seg) === 8, h.log);

  const at = await abre(base(), { sess: ger, entrega: true }); await at.waitForTimeout(2200);
  check('entregas que chegam depois da puxada aparecem na tela inicial', await at.evaluate(() => tab === 'home' && /Entregas Atrasadas \(1\)/.test(document.getElementById('content').innerText)));

  // Contagem de segunda: dois celulares da mesma loja, internet lenta, leitura chegando no meio da digitação
  const N4 = base(), kP = 'BANGU|' + seg, oa = { sess: ger }, ob = { sess: { ...ger, id: 3, nome: 'Est', cargo: 'estoquista' } };
  const a1 = await abre(N4, oa), a2 = await abre(N4, ob); oa.lento = ob.lento = 1200;
  N4.CAXIAS.rev++; N4.BANGU.rev++;
  const digita = (p, itens) => p.evaluate(async itens => { const pux = sbPull(true); for (const [i, v] of itens) { setPedidoVal(i, 'und', v); await new Promise(k => setTimeout(k, 90)); } await pux; await __calmo(); }, itens);
  await Promise.all([digita(a1, [101, 102, 103, 104, 105, 106, 107, 108, 109, 110].map(i => [i, i - 90])), digita(a2, [201, 202, 203, 204, 205, 206, 207, 208, 209, 210].map(i => [i, i - 190]))]);
  oa.lento = ob.lento = 0; for (let i = 0; i < 3; i++) for (const p of [a1, a2]) await p.evaluate(async () => { await sbPull(true); await __calmo(); });
  const conf = x => [101, 102, 103, 104, 105, 106, 107, 108, 109, 110].every(i => x && x[i] && +x[i].und === i - 90) && [201, 202, 203, 204, 205, 206, 207, 208, 209, 210].every(i => x && x[i] && +x[i].und === i - 190);
  const ct = [N4.BANGU.all_data.pedidoAll[kP], await a1.evaluate(k => pedidoAll[k], kP), await a2.evaluate(k => pedidoAll[k], kP)];
  check('contagem nos dois celulares: os 20 números na nuvem e nos dois aparelhos', ct.every(conf), ct);
  await a1.reload(); await a1.waitForFunction(() => { try { return sbStatus === 'online' && Object.keys(_sbRevVisto).length > 0; } catch (e) { return false; } });
  check('…fechou e abriu o app: a contagem continua inteira', conf(await a1.evaluate(k => pedidoAll[k], kP)) && await a1.evaluate(k => pedidoAll[k][7].und, 'BANGU|' + velha) === 3);

  const m = await abre(base(), { sess: mes });
  check('mestre: abre com todas as lojas, como antes', conta(m, 'TUDO') === 1 && !conta(m, 'LEVE'), m.log);
  check('…e trocar de loja mostra a outra na hora', await m.evaluate(k => { changeLoja('CAXIAS'); return loja === 'CAXIAS' && entradasAll[k].length === 1 && pedidoAll[k][5].und === 8; }, 'CAXIAS|' + seg));
  const err = [g, velho, h, m, at, a1, a2].flatMap(x => x.erros); check('sem erro de JavaScript', !err.length, err);
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte rodou até o fim', e); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
