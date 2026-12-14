// DIAGNÓSTICO (não mergear): o init do Check-list roda na linha ~3914, antes de
// `let _autoSaveFalhou` (~7195). Mede se o caminho síncrono até autoSave() estoura TDZ.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };

async function cenario(browser, nome, itens) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.addInitScript(dados => {
    try { Object.keys(dados).forEach(k => localStorage.setItem(k, dados[k])); } catch (e) {}
    window.__leiturasSemana = 0;
    const orig = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) { if (String(k).indexOf('gn_chk4_week_') === 0) window.__leiturasSemana++; return orig.call(this, k); };
  }, itens);
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message)));
  await page.goto('file://' + CHK);
  await page.waitForTimeout(4000);
  const r = await page.evaluate(() => ({
    leituras: window.__leiturasSemana,
    sync: (document.getElementById('sync-label') || {}).textContent,
    data: (typeof state !== 'undefined' && state) ? state.data : null,
    login: (() => { const l = document.getElementById('login-screen'); return l ? getComputedStyle(l).display : 'sem'; })(),
    loja: typeof LOJA !== 'undefined' ? LOJA : null,
  }));
  console.log('CENARIO ' + nome + ': ' + JSON.stringify({ ...r, erros }));
  await ctx.close();
  return { ...r, erros };
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const agora = Date.now();
  const user = { id: 9, nome: 'Gerente Bangu', cargo: 'gerente', loja: 'BANGU', lojaDisplay: 'BANGU' };
  const sess = { ...user, permissoes: { checklist: true }, ts: agora };
  const a = await cenario(browser, 'A sessão do Painel (ponte)', { gn_chk_page_ver: '122', gn_session_v1: JSON.stringify(sess) });
  const b = await cenario(browser, 'B só login do próprio Check-list', { gn_chk_page_ver: '122', gn_chk_user_Bangu: JSON.stringify(user) });
  const c = await cenario(browser, 'C sessão do Painel vencida + login do Check-list', { gn_chk_page_ver: '122', gn_session_v1: JSON.stringify({ ...sess, ts: agora - 13 * 3600e3 }), gn_chk_user_Bangu: JSON.stringify(user) });
  check('A: sem erro de JS', a.erros.length === 0, a.erros);
  check('A: init roda uma vez só', a.leituras === 1, a.leituras);
  check('B: sem erro de JS', b.erros.length === 0, b.erros);
  check('B: carregou (Conectado)', /Conectado/.test(b.sync || ''), b.sync);
  check('C: sem erro de JS', c.erros.length === 0, c.erros);
  check('C: carregou (Conectado)', /Conectado/.test(c.sync || ''), c.sync);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
