// Toda gravação leva o nome de quem está logado (28/12/2026), num cabeçalho que só o 🕓 Histórico lê.
// Roda em TODOS os apps: o nome vai, o que é gravado não muda, e leitura/foto/sem login vão como antes.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c) console.log('      ' + JSON.stringify(x)); };
const APPS = ['gn-caixa', 'gn-pedidos', 'gn-lojas', 'gn-checklist', 'gn-comissoes', 'gn-comissoes-mestra', 'gn-rh', 'gn-home', 'gn-manutencao', 'gn-avaliacoes', 'gn-inventario', 'gn-usuarios'];
const ler = h => h ? Buffer.from(h, 'base64').toString('utf8') : null;
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const app of APPS) {
    const ctx = await browser.newContext(), vistos = [];
    await ctx.route('**/*', async r => {
      const q = r.request(), u = q.url(); if (u.startsWith('file:')) return r.continue();
      if (u.includes('teste_quem')) vistos.push({ m: q.method(), h: (await q.allHeaders())['x-gn-quem'], ct: (await q.allHeaders())['content-type'], b: q.postData(), u });
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '[]' });
    });
    const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(e.message));
    await page.goto('file://' + CAMINHOS.pub(app + '.html'), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.fetch && window.fetch.gnOriginal || window.GN_SB_URL, null, { timeout: 20000 });
    const r = await page.evaluate(async () => {
      const U = window.GN_SB_URL, B = U + '/rest/v1/teste_quem', pre = localStorage.getItem.bind(localStorage), S = JSON.stringify({ id: 1, nome: 'José Ação', ts: Date.now() });
      const opts = { method: 'PATCH', headers: { apikey: 'k', 'Content-Type': 'application/json' }, body: '{"a":1}' }, antes = JSON.stringify(opts);
      const poe = () => { localStorage.setItem('gn_session_v1', S); localStorage.setItem('gn_manut_v1', S); };
      poe(); await fetch(B + '?n=1', opts);
      poe(); await fetch(B + '?n=2', { method: 'POST', headers: new Headers({ 'Content-Type': 'application/json' }), body: '[2]' });
      poe(); await fetch(B + '?n=3', { method: 'DELETE', headers: [['apikey', 'k']] });
      poe(); await fetch(B + '?n=4');
      poe(); await fetch(U + '/storage/v1/object/teste_quem?n=5', { method: 'POST', body: 'x' });
      poe(); await fetch('https://exemplo.com/teste_quem?n=6', { method: 'POST', body: 'x' });
      localStorage.removeItem('gn_session_v1'); localStorage.removeItem('gn_manut_v1'); await fetch(B + '?n=7', { method: 'POST', body: '7' });
      localStorage.setItem('gn_session_v1', '{quebrado'); localStorage.setItem('gn_manut_v1', '{quebrado'); await fetch(B + '?n=8', { method: 'POST', body: '8' });
      return { intacto: JSON.stringify(opts) === antes };
    });
    const v = n => vistos.find(x => x.u.includes('n=' + n)) || {}, certo = 'José Ação|' + app;
    check(app + ': as três formas de gravar levam nome e app', [1, 2, 3].every(n => ler(v(n).h) === certo), [1, 2, 3].map(n => ler(v(n).h)));
    check(app + ': o que é gravado não muda', v(1).b === '{"a":1}' && v(1).ct === 'application/json' && v(2).b === '[2]' && v(2).ct === 'application/json' && r.intacto, [v(1), v(2)]);
    check(app + ': leitura, foto e outro site vão sem nome', [4, 5, 6].every(n => v(n).m && !v(n).h), [4, 5, 6].map(v));
    check(app + ': sem login ou sessão quebrada, grava do mesmo jeito', [7, 8].every(n => v(n).b === String(n) && !v(n).h), [v(7), v(8)]);
    await ctx.close();
  }
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('ERRO', e); process.exit(1); });
