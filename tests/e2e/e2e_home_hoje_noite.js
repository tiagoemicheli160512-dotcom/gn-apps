// "Hoje" na Home depois das 21h (18/12/2026).
// toISOString() é UTC: das 21h à meia-noite (Brasília) ele já dá o dia seguinte. A grade "Dia a
// Dia · Semana Atual" do Painel pintava amanhã como hoje (e hoje como passado), o calendário de
// visitas abria no dia seguinte e o documento do RH saía com a data de amanhã.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  // Quinta 17/12/2026, 22h30 em Brasília = sexta 18/12, 01h30 em UTC.
  await CAMINHOS.fixarRelogio(ctx, '2026-12-17T22:30:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'session'], ['_buildDiaGrid', '_weekRange']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const r = await page.evaluate(() => {
    _dashPer = 'sem'; _dashWoff = 0; _dashFatDia = {}; _dashComDia = [];
    const box = document.createElement('div'); box.innerHTML = _buildDiaGrid();
    const ths = [...box.querySelectorAll('thead th')].slice(1).map(th => th.innerText.replace(/\s+/g, ' ').trim());
    const tds = [...box.querySelectorAll('tbody tr')[0].querySelectorAll('td')].slice(1);
    const hojeCol = tds.findIndex(td => /250,\s*204,\s*21/.test(td.getAttribute('style') || ''));
    const futuras = tds.map((td, i) => /opacity:\s*\.35/.test(td.getAttribute('style') || '') ? i : -1).filter(i => i >= 0);
    return { ths, hojeCol, futuras, docData: _docRH.data, utc: new Date().toISOString() };
  });
  check('o relógio do teste está depois das 21h (UTC já é o dia seguinte)', /^2026-12-18T01:30/.test(r.utc), r.utc);
  check('Dia a dia: a coluna de hoje é a quinta 17/12', r.hojeCol >= 0 && /Qui\s*17\/12/.test(r.ths[r.hojeCol]), JSON.stringify(r));
  check('Dia a dia: só sexta, sábado e domingo ficam como futuro', JSON.stringify(r.futuras) === JSON.stringify([4, 5, 6]), JSON.stringify(r.futuras));
  check('documento do RH abre com a data de hoje (17/12), não de amanhã', r.docData === '2026-12-17', r.docData);
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
