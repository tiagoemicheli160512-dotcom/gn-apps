// Calculadora de pesagem (Check-list › Carnes › 🧮).
// Pedido do Tiago (31/12/2026): "Corrigir a calculadora". Os atalhos de peso estavam escritos como
// molde de JavaScript (${[0.5,1,…].map(…)}) dentro do HTML comum: aparecia o código no lugar dos botões.
// Cobra, no celular (320, 360 e 412 px) e no computador (1366 px), por toque de verdade nos botões:
//  - os 7 atalhos aparecem, cabem na largura e nenhum pedaço de código sobra na tela;
//  - cada atalho soma o peso dele; digitar + "+" e Enter seguem somando; ✕ tira só a pesagem tocada;
//  - "Usar este total" grava no campo da aba aberta, da carne escolhida, com 3 casas, uma gravação só;
//  - Limpar zera; na aba Entrada a loja continua sem abrir a calculadora.
// Contraprova: com o arquivo do origin/main (ARQ_CHK=public/_base_chk.html) falha nos atalhos.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 500)); };

async function abrir(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, isMobile: !!o.cel, hasTouch: !!o.cel, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
  await ctx.addInitScript(o => { try {
    localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1');
    // O layout que as lojas usam hoje, no celular e no computador (o _env deixa no antigo).
    const ja = 'ja' + location.search; /* uma vez por endereço: ver e2e_chk_rotina.js */ if (!sessionStorage.getItem(ja)) { sessionStorage.setItem(ja, '1'); localStorage.removeItem('gn_cl_pc'); localStorage.removeItem('gn_cl_menu'); }
  } catch (e) {} }, o);
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/cdn.tailwindcss.com/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + CHK);
    try { await CAMINHOS.esperarApp(page, ['state', 'stateWeek', 'CARNES_DEF', 'calcState', '_pendenciasEssenciaisAtivas'], ['switchTab', 'initAllStates', 'openCalcCarne', 'renderCarnes']); break; }
    catch (e) { if (t >= 3) throw new Error('o Check-list não carregou'); }
  }
  await page.evaluate(() => {
    try { hideLogin(); } catch (e) {}
    LOJA = 'Caxias'; state.data = '2026-12-30'; usuarioLogado = { id: 7, nome: 'Teste', cargo: 'gerente', loja: 'Caxias' };
    window.__salvou = 0; autoSave = () => { window.__salvou++; }; _debouncedSaveAll = () => {};
    document.querySelectorAll('body > div').forEach(d => { const cs = getComputedStyle(d); if (cs.position === 'fixed' && parseInt(cs.zIndex) >= 900 && d.id !== 'toast') d.style.display = 'none'; });
    _pendenciasEssenciaisAtivas = [];
    initAllStates(); restoreUI(); switchTab('carnes', null);
    carneTabAtiva = 'contagem'; renderCarnes(); window.__salvou = 0;
  });
  return { ctx, page, erros };
}
const ATALHOS = [0.5, 1, 1.5, 2, 2.5, 3, 5];
const ler = page => page.evaluate(() => {
  const m = document.getElementById('calc-carne-modal'), bs = [...m.querySelectorAll('button[onclick*="calc-input"]')];
  return { aberto: m.style.display === 'flex', txt: m.innerText.replace(/\s+/g, ' '), total: document.getElementById('calc-total-display').textContent,
    n: document.getElementById('calc-parcelas-count').textContent,
    atalhos: bs.map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), l: Math.round(r.width), a: Math.round(r.height), y: Math.round(r.top), cabe: r.left >= 0 && r.right <= innerWidth }; }),
    sobra: m.scrollWidth - innerWidth };
});

async function roda(browser, nome, o) {
  const { ctx, page, erros } = await abrir(browser, o);
  const tocar = s => o.cel ? page.tap(s) : page.click(s);
  await tocar('button[onclick="openCalcCarne()"]'); await page.waitForTimeout(400);
  let e = await ler(page);
  check(nome + ': abre com os 7 atalhos, na ordem', e.aberto && e.atalhos.map(b => b.t).join() === ATALHOS.join(), e);
  check(nome + ': nenhum pedaço de código na tela', !/\$\{|=>|`|\.map|\.join/.test(e.txt), e.txt);
  check(nome + ': os atalhos cabem na largura e dão para tocar', e.atalhos.length === 7 && e.sobra <= 0 && e.atalhos.every(b => b.cabe && b.l >= 40 && b.a >= 44), e);
  if (e.atalhos.length !== 7) { await ctx.close(); return; }
  const linhas = {}; e.atalhos.forEach(b => { linhas[b.y] = (linhas[b.y] || 0) + 1; });
  check(nome + ': nenhum atalho sobra sozinho numa linha', Object.values(linhas).every(n => n >= 2), linhas);
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO + '-' + o.w + '.png' });
  let soma = 0;
  for (let i = 0; i < 7; i++) {
    await page.locator('#calc-carne-modal button[onclick*="calc-input"]').nth(i)[o.cel ? 'tap' : 'click']();
    soma += ATALHOS[i]; e = await ler(page);
    if (e.total !== soma.toFixed(3) + ' kg') check(nome + ': atalho ' + ATALHOS[i] + ' soma o peso dele', false, { e, soma });
  }
  check(nome + ': cada atalho soma o peso dele, uma vez', e.total === '15.500 kg' && e.n === '7 pesagens', e);
  await page.fill('#calc-input', '2.345'); await tocar('button[onclick="calcAddParcela()"]');
  await page.fill('#calc-input', '1.1'); await page.press('#calc-input', 'Enter'); e = await ler(page);
  check(nome + ': digitar com + e com Enter segue somando', e.total === '18.945 kg' && e.n === '9 pesagens', e);
  await page.locator('#calc-parcelas button').nth(6)[o.cel ? 'tap' : 'click'](); e = await ler(page);
  check(nome + ': ✕ tira só a pesagem tocada (5 kg)', e.total === '13.945 kg' && e.n === '8 pesagens', e);
  const antes = await page.evaluate(() => JSON.stringify(stateWeek.carnes));
  await page.locator('#calc-tipo-btns button').nth(1)[o.cel ? 'tap' : 'click']();
  await tocar('button[onclick="calcUsarTotal()"]'); await page.waitForTimeout(80);
  const g = await page.evaluate(() => ({ k: CARNES_DEF[1].key, v: stateWeek.carnes[CARNES_DEF[1].key].contagem_final, s: window.__salvou, todas: JSON.stringify(stateWeek.carnes), aberto: document.getElementById('calc-carne-modal').style.display }));
  const esperado = JSON.parse(antes); esperado[g.k] = Object.assign({}, esperado[g.k], { contagem_final: '13.945' });
  const iguais = Object.keys(esperado).every(k => JSON.stringify(Object.entries(esperado[k]).sort()) === JSON.stringify(Object.entries(JSON.parse(g.todas)[k] || {}).sort()));
  check(nome + ': usar o total grava só na carne e no campo certos, e fecha', g.v === '13.945' && iguais && g.s === 1 && g.aberto === 'none', { g, antes });
  await page.evaluate(() => openCalcCarne());
  await page.locator('#calc-carne-modal button[onclick*="calc-input"]').nth(1)[o.cel ? 'tap' : 'click'](); e = await ler(page);
  check(nome + ': uma pesagem só fica no singular', e.n === '1 pesagem' && e.total === '1.000 kg', e);
  await tocar('button[onclick="calcLimpar()"]'); e = await ler(page);
  check(nome + ': Limpar zera', e.total === '0.000 kg' && e.n === '0 pesagens', e);
  await page.evaluate(() => { closeCalcCarne(); carneTabAtiva = 'entradas'; renderCarnes(); openCalcCarne(); });
  check(nome + ': na aba Entrada a loja continua sem abrir', !(await ler(page)).aberto);
  check(nome + ': sem erro na página', !erros.length, erros);
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  try {
    await roda(browser, 'celular 360', { w: 360, h: 740, cel: true });
    await roda(browser, 'celular 412', { w: 412, h: 860, cel: true });
    await roda(browser, 'celular 320', { w: 320, h: 640, cel: true });
    await roda(browser, 'computador', { w: 1366, h: 768 });
  } catch (e) { check('a suíte rodou até o fim', false, String(e.stack || e)); }
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
