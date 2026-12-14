// O Check-list abre carregando UMA vez e sem erro, venha do Painel ou do próprio login.
//
// Caso (achado no CI em 14/12/2026): o init era chamado no meio do <script>, antes de
// centenas de `let` de topo. O caminho até autoSave() batia em `_autoSaveFalhou` ainda no
// temporal dead zone:
//   • vindo do Painel, o erro era engolido e o init rodava duas vezes;
//   • com o login do próprio Check-list (sessão do Painel vencida), o init parava no meio
//     e a tela ficava em "Conectando...", sem carregar o dia.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const fs = require('fs');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); c ? ok++ : falhou++; };

// A versão da página vai junto, senão a primeira abertura se recarrega com ?v=N (e o
// recarregar sob file:// pode perder o armazenamento — ver levarArmazenamento no _env).
const V = (fs.readFileSync(CHK, 'utf8').match(/var V=(\d+);/) || [])[1] || '0';

async function abrir(browser, itens) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.addInitScript(dados => {
    try { Object.keys(dados).forEach(k => localStorage.setItem(k, dados[k])); } catch (e) {}
    // Conta quantas vezes o init lê a cópia da semana — é a primeira coisa que ele faz.
    window.__inits = 0;
    const orig = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) { if (String(k).indexOf('gn_chk4_week_') === 0) window.__inits++; return orig.call(this, k); };
  }, { gn_chk_page_ver: V, ...itens });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message)));
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => /Conectado/.test((document.getElementById('sync-label') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => ({
    inits: window.__inits,
    sync: (document.getElementById('sync-label') || {}).textContent,
    loja: typeof LOJA !== 'undefined' ? LOJA : null,
  }));
  await ctx.close();
  return { ...r, erros };
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const agora = Date.now();
  const user = { id: 9, nome: 'Gerente Bangu', cargo: 'gerente', loja: 'BANGU', lojaDisplay: 'Bangu' };
  const sess = { ...user, permissoes: { checklist: true }, ts: agora };

  const a = await abrir(browser, { gn_session_v1: JSON.stringify(sess) });
  check('vindo do Painel: abre na loja (Bangu) e conecta', a.loja === 'Bangu' && /Conectado/.test(a.sync || ''), a);
  check('vindo do Painel: carrega UMA vez (antes carregava duas)', a.inits === 1, a.inits);
  check('vindo do Painel: nenhum erro de JS', a.erros.length === 0, a.erros);

  const b = await abrir(browser, { gn_chk_user_Bangu: JSON.stringify(user) });
  check('só com o login do Check-list: abre na loja e conecta (antes ficava em "Conectando...")', b.loja === 'Bangu' && /Conectado/.test(b.sync || ''), b);
  check('só com o login do Check-list: carrega uma vez', b.inits === 1, b.inits);
  check('só com o login do Check-list: nenhum erro de JS', b.erros.length === 0, b.erros);

  const c = await abrir(browser, { gn_session_v1: JSON.stringify({ ...sess, ts: agora - 13 * 3600e3 }), gn_chk_user_Bangu: JSON.stringify(user) });
  check('sessão do Painel vencida (13 h) + login do Check-list: abre e conecta', c.loja === 'Bangu' && /Conectado/.test(c.sync || ''), c);
  check('sessão do Painel vencida: nenhum erro de JS', c.erros.length === 0, c.erros);

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
