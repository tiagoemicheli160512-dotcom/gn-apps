// Usuários › abas do app Pedidos (10/12/2026). A tela só conhecia 8 das abas do Pedidos:
// abrir e salvar o Eduardo ou o Oseas sem mexer em nada apagava Edu/Oseas/Carnes/Trios/
// Terceiros/Barris da lista deles. E a 🚨 Urgente é liberada por pessoa (Eduardo) — precisa
// sobreviver ao salvar, e nunca aparecer marcada sozinha pra quem tem "todas as abas".
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_USUARIOS || CAMINHOS.pub('gn-usuarios.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext();
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  await page.goto('file://' + ARQ);
  await CAMINHOS.esperarApp(page, ['ABAS_CONFIG', 'APP_KEYS'], ['renderizarPermissoes', 'coletarPermissoes']);
  // Abre e salva sem tocar em nada: devolve o que foi gravado em pedidos_abas.
  const ida = (perm) => page.evaluate((perm) => { renderizarPermissoes(perm); return coletarPermissoes().pedidos_abas ?? null; }, perm);
  const base = { pedidos: 'admin' };
  const EDU = ['pedido', 'edu', 'catalogo', 'fornecedores', 'provisoes', 'entrega', 'fichas', 'faltas-dia', 'carnes', 'trios', 'terceiros', 'barris'];
  const OSEAS = ['oseas', 'catalogo', 'fornecedores', 'provisoes', 'entrega', 'fichas', 'faltas-dia', 'carnes', 'trios', 'terceiros', 'producao', 'barris'];
  const ord = a => (a || []).slice().sort().join(',');

  const e = await ida(Object.assign({}, base, { pedidos_abas: EDU }));
  check('Eduardo (lista real de hoje): salvar sem mexer mantém as 12 abas, Edu/Carnes/Trios/Terceiros/Barris inclusas', ord(e) === ord(EDU), e);
  const o = await ida(Object.assign({}, base, { pedidos_abas: OSEAS }));
  check('Oseas (lista real de hoje): salvar sem mexer mantém as 12 abas', ord(o) === ord(OSEAS), o);
  const eu = await ida(Object.assign({}, base, { pedidos_abas: EDU.concat('urgente') }));
  check('Eduardo com 🚨 Urgente liberada: salvar mantém o "urgente"', ord(eu) === ord(EDU.concat('urgente')), eu);
  const todas = await page.evaluate(() => { renderizarPermissoes({ pedidos: 'admin' }); return { urg: document.getElementById('aba-pedidos-urgente').checked, out: coletarPermissoes().pedidos_abas ?? null }; });
  check('quem tem "todas as abas" (lista nula): 🚨 Urgente aparece DESMARCADA e salvar continua nulo', todas.urg === false && todas.out === null, todas);
  const marcou = await page.evaluate(() => { renderizarPermissoes({ pedidos: 'admin' }); document.getElementById('aba-pedidos-urgente').checked = true; return coletarPermissoes().pedidos_abas ?? null; });
  check('marcar 🚨 Urgente pra quem tem todas: grava a lista inteira + urgente', Array.isArray(marcou) && marcou.includes('urgente') && marcou.includes('edu') && marcou.length === 18, marcou);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
