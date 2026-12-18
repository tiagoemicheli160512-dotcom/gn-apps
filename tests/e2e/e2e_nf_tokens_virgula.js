// Número de nota com vírgula/ponto entre duas notas (18/12/2026).
// "058263,058264,058265" (Norte Shopping, AMBEV, 16/12) virava um número só e nunca casava com as
// Entradas — a partir de 21/12 isso travaria a loja. Agrupamento de milhar ("000.004.554", "4,555")
// continua sendo um número só. A regra é a mesma no Lojas (_nfNumTokens), no gn-nf-acesso.js
// (gnNfSemana.tokens) e no banco (gn_nf_tokens) — conferida contra o banco em 18/12: só 3 campos
// mudam em toda a base (Nova América 977994.977995.977996, Norte 1249482,3701153 e o da AMBEV).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

// Mesmos casos e respostas do gn_nf_tokens no banco (18/12/2026).
const CASOS = [
  ['058263,058264,058265', ['58263', '58264', '58265']],
  ['1249482,3701153', ['1249482', '3701153']],
  ['977994.977995.977996', ['977994', '977995', '977996']],
  ['000.004.554', ['4554']],
  ['000,035,174', ['35174']],
  ['4,555', ['4555']],
  ['2.956.666', ['2956666']],
  ['000.0005.0026', ['50026']],
  ['123 456', ['123456']],
  ['945491 - 9454927 - 945493', ['945491', '9454927', '945493']],
  ['002.647.242-002.647.235', ['2647242', '2647235']],
  ['3687953-1241005', ['3687953', '1241005']],
  ['788958 / 788959', ['788958', '788959']],
  ['12.345.678/0001-90', ['12345678']],
  ['NF 12345', ['12345']],
  ['000001', []], ['', []], [null, []], [' ,. ', []],
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof _nfNumTokens === 'function' && window.gnNfSemana && typeof gnNfSemana.tokens === 'function'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }
  const r = await page.evaluate((casos) => casos.map(([txt]) => ({ lojas: _nfNumTokens(txt), acesso: gnNfSemana.tokens(txt) })), CASOS);
  CASOS.forEach(([txt, esperado], i) => {
    check(`Lojas: ${JSON.stringify(txt)} → ${JSON.stringify(esperado)}`, JSON.stringify(r[i].lojas) === JSON.stringify(esperado), r[i].lojas);
    check(`trava dos outros apps igual ao Lojas: ${JSON.stringify(txt)}`, JSON.stringify(r[i].acesso) === JSON.stringify(esperado), r[i].acesso);
  });
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
