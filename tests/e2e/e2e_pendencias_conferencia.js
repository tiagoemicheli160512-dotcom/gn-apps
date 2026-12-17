// Pendências da loja (Home): a CONFERÊNCIA do caixa é do RH, não da loja (17/12/2026,
// varredura pedida pelo Tiago). O item "N fechamentos de caixa sem conferência" prendia as
// 10 lojas em "Precisa de você hoje" o tempo todo (Norte: 44 de 44), cobrando da gerência um
// trabalho que não é dela. A loja continua sendo cobrada da DIVERGÊNCIA, que é dela.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 300)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-17T15:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + HOME);
  await page.waitForFunction(() => { try { return typeof _renderPendenciasLojaHome === 'function'; } catch (e) { return false; } }, { timeout: 25000 });

  const ver = (sess, master) => page.evaluate(async ([sess, master]) => {
    // 3 caixas antigos sem conferência + 1 conferido com divergência que a loja não verificou.
    const caixa = [{ id: 1, data: '2026-12-01', turno: 'NOITE' }, { id: 2, data: '2026-12-02', turno: 'NOITE' },
                   { id: 3, data: '2026-12-03', turno: 'NOITE' }, { id: 4, data: '2026-12-04', turno: 'NOITE' }];
    const fixtures = {
      'pendLoja:caixa': caixa, 'pendLoja:com': [], 'pendLoja:bh': [],
      'pendLoja:lojas': [{ all_data: { caixa_conferencias: { 4: { conferido_por: 'RH', tem_divergencia: true } } } }],
      'pendLoja:chk': [], 'pendLoja:provAg': [], 'pendLoja:provHist': [],
    };
    window.gnFetchJson = async (u, h, c, fb) => (c in fixtures ? fixtures[c] : fb);
    masterLoja = master ? LOJAS_LISTA[0] : null;
    await _renderPendenciasLojaHome(true, sess, master);
    return (document.getElementById('pendencias-loja-home-card').textContent || '').replace(/\s+/g, ' ');
  }, [sess, master]);

  const g = await ver({ id: 5, nome: 'Fernando', cargo: 'gerente', loja: await page.evaluate(() => LOJAS_LISTA[0]), permissoes: {} }, false);
  check('gerente da loja NÃO recebe "sem conferência" (é do RH)', !/sem conferência/.test(g), g);
  check('…mas continua recebendo a divergência, que é dele', /1 fechamento de caixa com divergência/.test(g), g);
  const sub = await ver({ id: 6, nome: 'Carol', cargo: 'sub_gerente', loja: await page.evaluate(() => LOJAS_LISTA[0]), permissoes: {} }, false);
  check('sub-gerente também não', !/sem conferência/.test(sub), sub);
  const sup = await ver({ id: 7, nome: 'Anderson', cargo: 'supervisor', loja: 'GERAL', permissoes: {} }, true);
  check('supervisor (rede) abrindo a loja continua vendo os 3 sem conferência', /3 fechamentos de caixa sem conferência/.test(sup), sup);
  check('sem erro de JavaScript', erros.filter(e => !/createClient/.test(e)).length === 0, erros.join(' | '));

  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); console.log('\n0 ok, 1 falhou'); process.exit(1); });
