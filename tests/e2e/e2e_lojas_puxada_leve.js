// App Lojas: puxada automática leve (23/12/2026). A cada 20 s cada aparelho baixava o all_data
// de todas as lojas (≈15 MB) e regravava a própria linha sem nada ter mudado. Agora lê só o
// `rev` de cada linha, baixa as que mudaram e não regrava o que está igual.
// Dois aparelhos de verdade (duas páginas) contra a mesma nuvem de mentira.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const copia = o => JSON.parse(JSON.stringify(o));
// jsonb devolve as chaves em outra ordem: a nuvem de mentira também.
const jsonb = o => Array.isArray(o) ? o.map(jsonb) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map(k => [k, jsonb(o[k])])) : o;

(async () => {
  const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const seg = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const N = 'NORTE SHOPPING', kN = N + '|' + seg, kB = 'BANGU|' + seg, kC = 'CAXIAS|' + seg;
  const linha = all_data => ({ all_data, rev: 1, updated_at: '2026-12-01T00:00:00Z' });
  const nuvem = {
    [N]: linha({ estIniAll: { [kN]: { ARROZ: 10 } }, entradasAll: { [kN]: [{ id: 'n1', insumo: 'ARROZ', qtd: 1 }] }, utensilios_saldo: { copo: 3 } }),
    BANGU: linha({ estIniAll: { [kB]: { ARROZ: 5 } } }),
    CAXIAS: linha({ entradasAll: { [kC]: [{ id: 'c-certa', insumo: 'FEIJAO', qtd: 2 }] }, pedidoConfs: { [kC]: [{ id: 'conf1', itens: [] }] } }),
    'SÃO GONÇALO': linha({ entradasAll: { [kC]: [{ id: 'c-velha', insumo: 'FEIJAO', qtd: 9 }] } }),
    MASTER_CONFIG: linha({ fichasCustom: {}, nfMapeamentos: {} }),
  };
  let relogio = 0, log = [], fora = false;
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const aparelho = async nome => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = new URL(q.url()), m = q.method();
      const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (!/\/gn_lojas$/.test(u.pathname)) return json([]);
      const p = u.searchParams, eq = (p.get('loja') || '').match(/^eq\.(.*)$/), dentro = (p.get('loja') || '').match(/^in\.\((.*)\)$/);
      const sel = (p.get('select') || 'loja,all_data').split(',');
      if (fora) return r.fulfill({ status: 503, body: 'fora' });
      if (m === 'PATCH') {
        const l = nuvem[eq[1]], cond = (p.get('rev') || '').match(/^eq\.(\d+)$/);
        log.push({ nome, t: 'PATCH', loja: eq[1] });
        if (cond && +cond[1] !== l.rev) return json([]);
        Object.assign(l, { all_data: jsonb(JSON.parse(q.postData()).all_data), rev: l.rev + 1, updated_at: new Date(Date.UTC(2026, 11, 2) + ++relogio * 1000).toISOString() });
        return cond ? json([{ rev: l.rev }]) : r.fulfill({ status: 204, body: '' });
      }
      if (m !== 'GET') return json([]);
      const nomes = eq ? [eq[1]] : dentro ? JSON.parse('[' + dentro[1] + ']') : Object.keys(nuvem);
      if (sel.includes('all_data') && !eq) log.push({ nome, t: dentro ? 'PARTE' : 'TUDO', lojas: nomes });
      if (!sel.includes('all_data') && sel.includes('rev') && !eq) log.push({ nome, t: 'REV' });
      if (!eq && !sel.includes('loja')) return json([]);
      return json(nomes.filter(n => nuvem[n]).map(n => { const o = {}; sel.forEach(c => { o[c] = c === 'loja' ? n : nuvem[n][c]; }); return o; }));
    });
    const page = await ctx.newPage(); page.erros = []; page.on('pageerror', e => page.erros.push(String(e.message || e)));
    await page.goto('file://' + LOJAS);
    await page.waitForFunction(() => { try { return typeof sbPull === 'function' && sbStatus === 'online'; } catch (e) { return false; } }, null, { timeout: 30000 });
    await page.evaluate(async n => {
      if (sbPollTimer) clearInterval(sbPollTimer);
      render = () => {}; _renderNoFundo = () => {};
      await _forcarSyncPendente();
      loja = n; usuarioAtual = { nome: 'Loja', cargo: 'gerente' }; semana = getMonday(new Date());
      window.__calmo = async () => { for (let i = 0; i < 6; i++) { await _forcarSyncPendente(); await new Promise(ok => setTimeout(ok, 30)); } };
      await sbPull(false); await __calmo();
    }, N);
    return page;
  };
  const poll = p => p.evaluate(async () => { await sbPull(true); await __calmo(); });
  const conta = t => log.filter(x => x.t === t).length;

  const A = await aparelho('A');
  check('a abertura baixa todas as lojas, como antes', conta('TUDO') >= 1);
  const abriu = await A.evaluate(ks => ks.map(k => JSON.stringify(entradasAll[k] || estIniAll[k])), [kN, kB, kC]);
  check('…e o estoque e as notas chegam', /n1/.test(abriu[0]) && /5/.test(abriu[1]), abriu);
  check('cópia antiga da Caxias na linha de São Gonçalo não cobre a da própria Caxias', /c-certa/.test(abriu[2]) && !/c-velha/.test(abriu[2]), abriu[2]);
  check('…nem sobe misturada pra linha da Caxias na nuvem', !JSON.stringify(nuvem.CAXIAS.all_data).includes('c-velha'), nuvem.CAXIAS.all_data);
  check('abrir o app não apaga o histórico de confirmações de pedido da nuvem', JSON.stringify(nuvem.CAXIAS.all_data.pedidoConfs || {}).includes('conf1'), nuvem.CAXIAS.all_data.pedidoConfs);
  const B = await aparelho('B');
  for (let i = 0; i < 3; i++) { await poll(A); await poll(B); }      // assenta

  log = []; const revs = copia(Object.fromEntries(Object.keys(nuvem).map(k => [k, nuvem[k].rev])));
  for (let i = 0; i < 5; i++) { await poll(A); await poll(B); }
  check('tela parada (10 puxadas em 2 aparelhos): só o rev, nenhuma loja baixada', conta('REV') === 10 && !conta('TUDO') && !conta('PARTE'), log);
  check('…e ninguém regrava a linha da loja', !conta('PATCH') && Object.keys(nuvem).every(k => nuvem[k].rev === revs[k]), log);

  // Outra loja muda
  log = []; nuvem.BANGU.all_data.estIniAll[kB].ARROZ = 7; nuvem.BANGU.rev++; nuvem.BANGU.updated_at = '2026-12-20T00:00:00Z';
  await poll(A);
  const parte = log.filter(x => x.t === 'PARTE');
  check('outra loja mudou: baixa só ela', parte.length === 1 && parte[0].lojas.join() === 'BANGU' && !conta('TUDO'), log);
  check('…e o valor novo aparece aqui', await A.evaluate(k => estIniAll[k].ARROZ, kB) === 7);

  // São Gonçalo grava de novo: a cópia velha da Caxias não pode voltar
  nuvem['SÃO GONÇALO'].rev++; await poll(A);
  check('São Gonçalo gravou: as notas da Caxias não voltam pra cópia velha', await A.evaluate(k => entradasAll[k][0].id, kC) === 'c-certa');

  // Aparelho A lança, B recebe (nota e estoque)
  await A.evaluate(async k => { entradasAll[k].push({ id: 'n2', insumo: 'ARROZ', qtd: 4 }); estIniAll[k].ARROZ += 4; autoSave(); await __calmo(); }, kN);
  check('lançamento sobe pra nuvem', nuvem[N].all_data.estIniAll[kN].ARROZ === 14 && nuvem[N].all_data.entradasAll[kN].length === 2, nuvem[N].all_data);
  await poll(B);
  const emB = await B.evaluate(k => ({ e: estIniAll[k].ARROZ, n: entradasAll[k].map(x => x.id) }), kN);
  check('o outro aparelho da mesma loja recebe', emB.e === 14 && emB.n.join() === 'n1,n2', emB);
  // Os dois lançam antes de se verem
  await A.evaluate(k => { entradasAll[k].push({ id: 'a3', qtd: 1 }); estIniAll[k].ARROZ += 1; autoSave(); }, kN);
  await B.evaluate(k => { entradasAll[k].push({ id: 'b3', qtd: 2 }); estIniAll[k].ARROZ += 2; autoSave(); }, kN);
  await Promise.all([A.evaluate(() => __calmo()), B.evaluate(() => __calmo())]);
  for (let i = 0; i < 3; i++) { await poll(A); await poll(B); }
  const ver = p => p.evaluate(k => estIniAll[k].ARROZ + ':' + entradasAll[k].map(x => x.id).sort().join(), kN);
  const fim = [await ver(A), await ver(B)], naNuvem = nuvem[N].all_data.estIniAll[kN].ARROZ + ':' + nuvem[N].all_data.entradasAll[kN].map(x => x.id).sort().join();
  check('os dois lançando juntos: tudo nos dois aparelhos e na nuvem (14+1+2)', fim.concat(naNuvem).every(x => x === '17:a3,b3,n1,n2'), { fim, naNuvem });
  check('o que outro app guarda na linha continua lá', nuvem[N].all_data.utensilios_saldo.copo === 3);
  log = []; for (let i = 0; i < 4; i++) { await poll(A); await poll(B); }
  check('depois disso assenta: ninguém fica regravando o outro', !conta('PATCH') && !conta('PARTE'), log);

  // Apagar nota também é mudança
  await A.evaluate(async k => { entradasAll[k] = entradasAll[k].filter(x => x.id !== 'n2'); _pendingDelIds.entradasAll.add('n2'); autoSave(); await __calmo(); }, kN);
  await poll(B);
  check('nota apagada some da nuvem e do outro aparelho', !nuvem[N].all_data.entradasAll[kN].some(x => x.id === 'n2') && !(await ver(B)).includes('n2'), await ver(B));

  // …e não volta por um aparelho que ainda tem a cópia de antes (31/12/2026: celular aberto há horas regravou a nota)
  const marca = nuvem[N].all_data.entradasApagadas || {};
  check('apagada: fica marcada na linha da loja, com a semana e quem apagou', marca.n2 && marca.n2.k === kN && marca.n2.por === 'Loja' && !!marca.n2.em, marca);
  const estAntes = nuvem[N].all_data.estIniAll[kN].ARROZ;
  await B.evaluate(async k => { entradasAll[k] = entradasAll[k].concat({ id: 'n2', insumo: 'ARROZ', qtd: 4 }); entradasAll[k].push({ id: 'b9', qtd: 1 }); autoSave(); await __calmo(); }, kN);
  check('aparelho com a cópia velha lança outra coisa: a nova sobe, a apagada não volta', nuvem[N].all_data.entradasAll[kN].some(x => x.id === 'b9') && !nuvem[N].all_data.entradasAll[kN].some(x => x.id === 'n2') && !(await ver(B)).includes('n2'), nuvem[N].all_data.entradasAll[kN]);
  check('…e o estoque não muda', nuvem[N].all_data.estIniAll[kN].ARROZ === estAntes);
  await poll(A); check('…nem no outro aparelho', (await ver(A)).includes('b9') && !(await ver(A)).includes('n2'), await ver(A));
  check('loja que nunca apagou nota: a linha não ganha o campo', !('entradasApagadas' in nuvem.BANGU.all_data) && !('entradasApagadas' in nuvem.CAXIAS.all_data));
  log = []; for (let i = 0; i < 3; i++) { await poll(A); await poll(B); } check('com marca na linha: ninguém fica regravando', !conta('PATCH'), log);
  // Emprestar mexe na linha de outra loja: a marca dela também vale
  nuvem.CAXIAS.all_data.entradasApagadas = { 'c-certa': { k: kC, em: new Date().toISOString(), por: 'X' }, antiga: { k: kC, em: '2026-01-01T00:00:00Z' } }; nuvem.CAXIAS.rev++;
  await A.evaluate(() => sbPushLoja('CAXIAS'));
  check('envio para a linha de outra loja respeita a marca dela e larga a marca antiga', !nuvem.CAXIAS.all_data.entradasAll[kC].length && nuvem.CAXIAS.all_data.entradasApagadas['c-certa'] && !nuvem.CAXIAS.all_data.entradasApagadas.antiga, nuvem.CAXIAS.all_data);

  // Queda do banco no meio
  fora = true; await poll(A);
  await A.evaluate(async k => { estIniAll[k].ARROZ += 3; autoSave(); await __calmo(); }, kN);
  nuvem.BANGU.all_data.estIniAll[kB].ARROZ = 8; nuvem.BANGU.rev++;
  fora = false; await A.evaluate(() => __calmo()); await poll(A); await poll(A);
  const volta = await A.evaluate(([a, b]) => [estIniAll[a].ARROZ, estIniAll[b].ARROZ], [kN, kB]);
  check('banco fora do ar e de volta: o lançado sobe e a novidade chega', volta[0] === 20 && nuvem[N].all_data.estIniAll[kN].ARROZ === 20 && volta[1] === 8, { volta, n: nuvem[N].all_data.estIniAll });

  // Edição pendente: a linha própria não é aplicada e volta na puxada seguinte
  nuvem[N].all_data.entradasAll[kN].push({ id: 'outro', qtd: 1 }); nuvem[N].rev++;
  await A.evaluate(async () => { const f = sbPush; sbPush = () => Promise.resolve(); sbEditVersion++; await sbPull(true); sbPush = f; });
  const durante = await ver(A); await A.evaluate(() => __calmo()); await poll(A);
  check('com edição pendente não atropela, e a novidade não se perde', !durante.includes('outro') && (await ver(A)).includes('outro'), { durante, depois: await ver(A) });

  log = []; await A.evaluate(async () => { await sbPull(false); });
  check('botão Sincronizar baixa tudo', conta('TUDO') === 1, log);
  check('sem erro de JavaScript', !A.erros.length && !B.erros.length, A.erros.concat(B.erros));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
