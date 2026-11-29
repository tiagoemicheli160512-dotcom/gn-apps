// Acompanhamento › falta em R$ (29/11/2026, etapa "CMV teórico × real"). A ficha técnica do
// app só tem as 4 carnes, o chopp e a Coca — um CMV teórico completo não sai sem inventar. O
// que sai é o preço da FALTA que o acompanhamento já mede, pelo custo do catálogo.
// Cobra: carne kg × custo/kg; chopp canecas × (barril ÷ 128); Coca un × (caixa ÷ und); sobra
// não vira R$; item sem custo fica de fora e é apontado; a grade e o relatório mostram o total.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => !!window.gnAcomp, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  if (!(await page.evaluate(() => typeof window.gnAcomp.valorFalta === 'function'))) { console.log('FALHOU: a falta em R$ não existe neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  // valorFalta chama a celula interna do módulo; pra testar a conta sem montar a semana inteira,
  // monta dados que a celula real entende: carnes com 'dias' e chopp com janelas.
  const v = await page.evaluate(() => {
    const A = window.gnAcomp;
    const dia = (dif, status) => ({ dif, status });
    const p = { k: 'BANGU', nome: 'Bangu',
      carnes: { carne_sol: { dias: [dia(-5, 'falta')] }, picanha: { dias: [dia(3, 'sobra')] }, carne_seca: { dias: [dia(-2, 'falta')] }, camarao: { dias: [dia(0.4, 'ok')] } },
      chopp: { fechada: { CLARO: { status: 'perda', dif: -0.5 }, VINHO: { status: 'ok' } } },
      coca: { 37: { ini: 10, saida: 30, vendido: 10, diasVend: 7 }, 36: { ini: 5, saida: 20, vendido: 20, diasVend: 7 } } };
    const custos = { carne: { carne_sol: 46, picanha: 76.99 }, caneca: { CLARO: 633 / 128 }, coca: { 37: 39.35 / 12 } };
    const res = { custos, porLoja: { BANGU: p }, vigente: false, iniISO: '2026-11-23', fimISO: '2026-11-29', erros: [] };
    const out = A.valorFalta(res, p);
    return { out };
  });
  // carne de sol 5 × 46 = 230; picanha é sobra (0); carne seca sem custo → apontada; chopp ½ barril = 64 canecas × 4,9453 = 316,5; Coca lata 20 × 3,279 = 65,58 (a KS bate)
  check('carne: 5 kg de carne de sol × R$ 46 = R$ 230; sobra de picanha não vira R$', Math.abs(v.out.carnes - 230) < 0.01, v.out);
  check('chopp: ½ barril (64 canecas) × R$ 633 ÷ 128 = R$ 316,50', Math.abs(v.out.chopp - 316.5) < 0.01, v.out);
  check('Coca lata: 20 un × R$ 39,35 ÷ 12 = R$ 65,58 (a KS que bateu não entra)', Math.abs(v.out.coca - 65.583) < 0.01, v.out);
  check('total = carnes + chopp + Coca', Math.abs(v.out.total - (230 + 316.5 + 65.5833)) < 0.01, v.out.total);
  check('carne seca com falta mas sem custo no catálogo fica de fora e é apontada', JSON.stringify(v.out.semCusto) === '["Carne seca"]', v.out.semCusto);
  const semCustos = await page.evaluate(() => window.gnAcomp.valorFalta({ custos: null, porLoja: {} }, { k: 'X' }).total);
  check('sem custos carregados, nada vira R$ (e não quebra)', semCustos === 0, semCustos);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
