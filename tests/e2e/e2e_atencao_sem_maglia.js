// Painel › Atenção sem os avisos fixos da Maglia (18/12/2026).
// A Maglia não usa o Check-list no app (nenhum registro em 90 dias): "sem checklist hoje" e
// "sem faturamento no período" apareciam pra ela o tempo todo. Mesmo CHIPS_FORA dos chips do
// topo e da Visão geral (decisão do dono, 17/12). As outras lojas continuam cobradas igual.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-18T15:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof _computeAlertas === 'function' && Array.isArray(LOJAS_LISTA) && LOJAS_LISTA.includes('MAGLIA'); } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  const r = await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    const f = {}; LOJAS_LISTA.forEach(k => f[k] = 1000); f.MAGLIA = 0; f.BANGU = 0;
    _dashFat = f; _dashFatPrev = Object.assign({}, f); _dashMetas = {};
    _dashChk = new Set(LOJAS_LISTA.filter(k => k !== 'MAGLIA' && k !== 'BANGU'));
    _dashManut = {}; _dashManutParada = {}; _dashXmlPendentes = new Set();
    const A = _computeAlertas();
    const de = k => A.filter(a => a.loja === k).map(a => a.msg);
    return { maglia: de('MAGLIA'), bangu: de('BANGU'), caxias: de('CAXIAS') };
  });
  check('Maglia: sem "sem checklist hoje"', !r.maglia.some(m => /sem checklist hoje/.test(m)), r.maglia);
  check('Maglia: sem "sem faturamento no período"', !r.maglia.some(m => /sem faturamento no período/.test(m)), r.maglia);
  check('Bangu continua cobrada: "sem checklist hoje"', r.bangu.some(m => /Bangu sem checklist hoje/.test(m)), r.bangu);
  check('Bangu continua cobrada: "sem faturamento no período"', r.bangu.some(m => /Bangu sem faturamento no período/.test(m)), r.bangu);
  check('loja em dia não ganha nenhum dos dois', !r.caxias.some(m => /sem checklist hoje|sem faturamento/.test(m)), r.caxias);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
