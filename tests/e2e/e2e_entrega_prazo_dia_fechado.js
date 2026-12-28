// 25/12/2026 — o último dia pra confirmar a entrega (sexta da semana seguinte) caía no Natal, com as
// lojas fechadas: no sábado a loja abria já travada. Dia fechado → vale o próximo dia aberto, igual
// na trava dos apps, no Lojas e na contagem da Home. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const ARQ = { 'gn-pedidos.html': process.env.ARQ_PEDIDOS, 'gn-home.html': process.env.ARQ_HOME, 'gn-lojas.html': process.env.ARQ_LOJAS };
const PROV = [
  { id: 1, fornecedor: 'JBS', data_entrega: '2026-12-18', data_entrega_fim: null, valor_previsto: 100, exclusao_solicitada_em: null },
  { id: 2, fornecedor: 'IEV', data_entrega: '2026-12-16', data_entrega_fim: null, valor_previsto: 50, exclusao_solicitada_em: null },
  { id: 3, fornecedor: 'COCA', data_entrega: '2026-12-21', data_entrega_fim: null, valor_previsto: 70, exclusao_solicitada_em: null },
];
const TODAS = [{ data: '2026-12-25', loja_slug: '*' }, { data: '2027-01-01', loja_slug: '*' }];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  async function abrir(arq, quando, { fechadas = TODAS, loja = 'BOULEVARD', demora = 0, prov = PROV } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, quando);
    await ctx.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await ctx.route('**/rest/v1/**', async r => {
      const u = decodeURIComponent(r.request().url()); let b = [];
      if (/\/gn_provisoes\?/.test(u) && /status=eq\.AGUARDANDO/.test(u)) { const lt = (u.match(/data_entrega=lt\.([\d-]+)/) || [])[1]; b = prov.filter(p => !lt || p.data_entrega < lt); }
      if (/\/gn_lojas_fechadas\?/.test(u)) { if (demora) await new Promise(z => setTimeout(z, demora)); b = fechadas; }
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
    });
    await ctx.addInitScript(l => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Teste', cargo: 'gerente', loja: l, permissoes: {}, ts: Date.now() })); } catch (e) {} }, loja);
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(arq + ': ' + e));
    await page.goto('file://' + (ARQ[arq] || CAMINHOS.pub(arq)));
    return { ctx, page };
  }
  const trava = async (quando, o) => {
    const { ctx, page } = await abrir('gn-pedidos.html', quando, o);
    await page.waitForFunction(() => !!window.gnEntregaAcesso, null, { timeout: 20000 });
    await page.waitForTimeout(2200 + ((o && o.demora) || 0));
    const t = await page.evaluate(() => { const e = document.getElementById('gn-entrega-bloqueio'); return e ? e.textContent.replace(/\s+/g, ' ') : ''; });
    await ctx.close(); return t;
  };
  const casos = await Promise.all([
    trava('2026-12-26T10:00:00'), trava('2026-12-26T10:00:00', { demora: 1200 }), trava('2026-12-27T10:00:00'),
  ]);
  check('sábado 26/12, dia seguinte ao Natal: a loja NÃO abre travada', casos[0] === '', casos[0]);
  check('…nem com a lista de dias fechados demorando a chegar', casos[1] === '', casos[1]);
  check('domingo 27/12: trava com os 2 itens, e o prazo escrito é 26/12', /2 itens de pedido passaram do prazo/.test(casos[2]) && /prazo era 26\/12/.test(casos[2]) && !/COCA/.test(casos[2]), casos[2]);
  const casos2 = await Promise.all([
    trava('2026-12-26T10:00:00', { fechadas: [] }), trava('2026-12-26T10:00:00', { fechadas: [{ data: '2026-12-25', loja_slug: 'bangu' }] }),
    trava('2027-01-02T10:00:00', { prov: PROV.slice(2) }), trava('2027-01-03T10:00:00', { prov: PROV.slice(2) }),
  ]);
  check('sem dia fechado, a regra de sempre: sábado já travado, prazo 25/12', /prazo era 25\/12/.test(casos2[0]), casos2[0]);
  check('fechada só outra loja: esta segue a sexta', /prazo era 25\/12/.test(casos2[1]), casos2[1]);
  check('Ano Novo igual: 02/01 livre, 03/01 trava', casos2[2] === '' && /prazo era 02\/01/.test(casos2[3]), casos2.slice(2));

  // ── Lojas: mesma conta ──
  let a = await abrir('gn-lojas.html', '2026-12-26T10:00:00');
  await a.page.waitForFunction(() => { try { return typeof _calcularEntregasVencidas === 'function' && !!window.gnEntregaAcesso; } catch (e) { return false; } }, null, { timeout: 25000 });
  const L = await a.page.evaluate(async PROV => {
    loja = 'BOULEVARD'; usuarioAtual = { nome: 'T', cargo: 'gerente' }; abasPermitidas = null; sbRequest = async () => PROV;
    const venc = (await _calcularEntregasVencidas()).length;
    const datas = ['2026-11-30', '2026-12-09', '2026-12-16', '2026-12-20', '2026-12-21', '2026-12-28', '2027-01-04'];
    const iguais = datas.map(d => [d, _entregaPrazoSexta({ data_entrega: d }), gnEntregaAcesso.prazoSexta({ data_entrega: d }, 'BOULEVARD')]);
    return { venc, iguais, no27: _entregaPrazoVencido(PROV[0], '2026-12-27'), no26: _entregaPrazoVencido(PROV[0], '2026-12-26') };
  }, PROV);
  check('Lojas em 26/12: nada vencido; em 27/12 vence', L.venc === 0 && !L.no26 && L.no27, L);
  check('Lojas e trava dos apps dão a mesma data, e só as semanas do Natal e do Ano Novo mudam',
    L.iguais.every(x => x[1] === x[2]) && L.iguais.map(x => x[1]).join() === '2026-12-11,2026-12-18,2026-12-26,2026-12-26,2027-01-02,2027-01-08,2027-01-15', L.iguais);
  await a.ctx.close();

  // ── Home: contagem ──
  const home = async quando => {
    const x = await abrir('gn-home.html', quando);
    await x.page.waitForFunction(() => { try { return typeof _renderEntregasConfHome === 'function' && !!window.gnEntregaAcesso; } catch (e) { return false; } }, null, { timeout: 25000 });
    const t = await x.page.evaluate(async () => { await _renderEntregasConfHome(true, { loja: 'BOULEVARD' }, false); const c = document.querySelector('#entregas-conf-home-card .entregas-contagem'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
    await x.ctx.close(); return t;
  };
  const h = await Promise.all(['2026-12-22T09:00:00', '2026-12-25T09:00:00', '2026-12-26T09:00:00', '2026-12-27T09:00:00'].map(home));
  check('Home, terça 22/12: trava no domingo 27/12, até sábado 26/12', /2 itens travam o app no domingo 27\/12/.test(h[0]) && /até sábado 26\/12 \(faltam 4 dias\)/.test(h[0]), h[0]);
  check('Home, no Natal: amanhã (sábado 26/12) é o último dia', /AMANHÃ \(sábado 26\/12\) é o último dia: 2 itens travam o app na virada pra domingo/.test(h[1]), h[1]);
  check('Home, sábado 26/12: hoje é o último dia', /HOJE é o último dia: 2 itens/.test(h[2]), h[2]);
  check('Home, domingo 27/12: já passaram do prazo', /🔒 2 itens já passaram do prazo/.test(h[3]), h[3]);
  check('nenhum erro de JavaScript', !erros.length, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
