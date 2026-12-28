// 25/12/2026 — Pedidos: menu de baixo de 5 no celular (gn-pedidos-menu.js), prévia aprovada pelo dono.
// Cobra: toques de verdade levam às MESMAS 20 abas da fila de antes; permissão, Urgente e número
// das faltas iguais; o que estava sendo digitado é gravado no pedido certo ao trocar para a
// Hortifruti; nada passa da largura em 320/360/412; computador e 'antigo' ficam como antes.
// Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const TODAS = ['pedido', 'edu', 'oseas', 'matheus', 'hortifruti', 'urgente', 'catalogo', 'fornecedores', 'provisoes', 'entrega', 'barris', 'fichas', 'faltas-dia', 'carnes', 'trios', 'producao', 'terceiros', 'avarias', 'historico', 'guia'];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  async function abrir({ w = 360, cel = true, sess = { cargo: 'mestre', permissoes: { master: true, pedidos: true } }, menu = 'novo' } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 760 }, isMobile: cel, hasTouch: cel });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-22T15:00:00');
    const gravou = [];
    await ctx.route('**/rest/v1/**', r => { const q = r.request(); if (q.method() !== 'GET') gravou.push([q.method(), decodeURIComponent(q.url()), q.postData()]);
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    await ctx.addInitScript(([s, m]) => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', ts: Date.now(), ...s })); localStorage.setItem('gn_pd_menu', m); }, [sess, menu]);
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + PEDIDOS);
    await page.waitForFunction(() => { try { return typeof setTab === 'function' && getComputedStyle(document.getElementById('app')).display !== 'none' && !!S.tab; } catch (e) { return false; } }, null, { timeout: 25000 }).catch(() => {});
    await page.addStyleTag({ content: 'body>*:not(#app):not(#pdm-menu):not(#pdm-veu):not(#splash):not(.modal-bg):not(#toast){display:none!important}' });
    await page.waitForTimeout(700);
    return { ctx, page, erros, gravou };
  }
  const ir = async (page, k) => { const b = page.locator(`#pdm-menu [data-pdm="${k}"], #pdm-grupo.on [data-pdm="${k}"], #pdm-veu.on [data-pdm="${k}"]`).first(); await b.tap({ timeout: 4000 }); await page.waitForTimeout(150); };
  const menu = page => page.evaluate(() => ({ fila: getComputedStyle(document.querySelector('#app .nav')).display, itens: [...document.querySelectorAll('#pdm-menu button')].map(b => b.dataset.pdm),
    aceso: [...document.querySelectorAll('#pdm-menu button.on')].map(b => b.dataset.pdm), grupo: (document.getElementById('pdm-grupo') || { classList: { contains: () => false } }).classList.contains('on') ? [...document.querySelectorAll('#pdm-grupo button')].map(b => b.dataset.pdm) : [],
    mais: [...document.querySelectorAll('#pdm-veu button')].map(b => b.dataset.pdm), aba: S.tab, vis: getComputedStyle(document.getElementById('pdm-menu') || document.body).display }));

  let a = await abrir();
  if (!(await a.page.$('#pdm-menu'))) { console.log('FALHOU: o menu de baixo não existe neste arquivo (contraprova esperada)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  let m = await menu(a.page);
  check('a fila que corria some e entram 5 botões, com Pedido aceso', m.fila === 'none' && m.itens.join() === '_pedido,entrega,provisoes,faltas-dia,_mais' && m.aceso.join() === '_pedido', m);
  check('no topo, os seis pedidos', m.grupo.join() === 'pedido,edu,oseas,matheus,hortifruti,urgente', m.grupo);
  const alcanca = [...m.itens.filter(k => k[0] !== '_'), ...m.grupo, ...m.mais].sort().join();
  const naFila = await a.page.evaluate(() => [...document.querySelectorAll('#app .nav .nav-btn')].map(b => b.dataset.tab).sort().join());
  check('as mesmas abas da fila de antes, nenhuma a menos e nenhuma repetida', alcanca === naFila && naFila === [...TODAS].sort().join(), { alcanca, naFila });

  const errada = [];
  for (const k of TODAS) {
    if (m.grupo.includes(k)) { await ir(a.page, '_pedido'); await ir(a.page, k); }
    else if (m.itens.includes(k)) await ir(a.page, k);
    else { await ir(a.page, '_mais'); await ir(a.page, k); }
    const r = await menu(a.page); const quer = m.grupo.includes(k) ? '_pedido' : m.itens.includes(k) ? k : '_mais';
    if (r.aba !== k || r.aceso.join() !== quer) errada.push([k, r.aba, r.aceso]);
  }
  check('tocando, cada uma das 20 abre e acende o botão certo', !errada.length, errada);
  check('fora dos pedidos a chave do topo some e o Mais fecha sozinho', await a.page.evaluate(() => !document.getElementById('pdm-grupo').classList.contains('on') && !document.getElementById('pdm-veu').classList.contains('on')));
  await ir(a.page, '_pedido'); await ir(a.page, 'matheus'); await ir(a.page, 'entrega'); await ir(a.page, '_pedido');
  check('"Pedido" volta para o último em que a pessoa estava (Matheus)', (await menu(a.page)).aba === 'matheus');
  await ir(a.page, '_mais'); await a.page.touchscreen.tap(180, 20); await a.page.waitForTimeout(100);
  check('tocar fora fecha o Mais sem trocar de aba', await a.page.evaluate(() => !document.getElementById('pdm-veu').classList.contains('on') && S.tab === 'matheus'));

  await a.page.evaluate(() => { const b = document.getElementById('nav-faltas-badge'); b.textContent = '3'; b.style.display = 'block'; });
  await a.page.waitForTimeout(120);
  check('o número das faltas aparece no menu e some quando zera', await a.page.evaluate(async () => {
    const n = () => (document.querySelector('#pdm-menu [data-pdm="faltas-dia"] .pdm-n') || {}).textContent; const antes = n();
    document.getElementById('nav-faltas-badge').style.display = 'none'; await new Promise(r => setTimeout(r, 120)); return antes === '3' && n() === undefined; }));

  // Digitou e, antes de gravar, tocou na Hortifruti: vai para o pedido semanal, não para o avulso.
  await ir(a.page, 'pedido'); await a.page.waitForTimeout(900);
  await a.page.evaluate(() => { S.catalogo = [{ id: 'c1', produto: 'Item A', fornecedor: 'FORN A', grupo: 'BEBIDAS', ativo: true, custo: 10 }]; S.lojas = [{ slug_pedido: 'bangu', nome_display: 'Bangu' }];
    S.lojaAtiva = 'bangu'; S.pedidoAtual = { id: 'semanal-1', status: 'RASCUNHO' }; S.pedidoItens = {}; });
  a.gravou.length = 0;
  await a.page.evaluate(() => { qtdChanged('c1', 'bangu', 10, '7', true); window._pdMenuIr('hortifruti'); });
  await a.page.waitForTimeout(1200);
  const it = a.gravou.filter(g => /gn_pedido_itens/.test(g[1]));
  check('número digitado na hora da troca é gravado no pedido da semana', it.length >= 1 && it.every(g => /semanal-1/.test(g[1] + (g[2] || ''))) && it.some(g => /7/.test(g[2] || '')), a.gravou);
  check('sem erro na tela', !a.erros.length, a.erros);
  await a.ctx.close();

  // Permissões
  let b = await abrir({ sess: { cargo: 'estoquista', permissoes: { pedidos: true, pedidos_abas: ['producao'] } } });
  m = await menu(b.page);
  check('quem só tem Produção vê Produção e o Guia, sem Pedido', m.itens.join() === 'producao,_mais' && m.mais.join() === 'guia' && !m.grupo.length && m.aba === 'producao', m);
  await b.ctx.close();
  b = await abrir({ sess: { cargo: 'estoquista', permissoes: { pedidos: true, pedidos_abas: ['oseas', 'catalogo', 'entrega', 'terceiros'] } } });
  m = await menu(b.page);
  check('com um pedido só, sem chave no topo; abas dele nos lugares livres (Terceiros traz Avarias)', !m.grupo.length && m.itens.join() === '_pedido,entrega,catalogo,terceiros,_mais' && m.mais.join() === 'avarias,guia', m);
  await b.ctx.close();
  b = await abrir({ sess: { cargo: 'supervisor', permissoes: { pedidos: true } } });
  m = await menu(b.page);
  check('supervisor não ganha a Urgente', m.grupo.length === 5 && !m.grupo.includes('urgente'), m.grupo);
  await b.ctx.close();

  // Tamanhos
  for (const w of [320, 360, 412]) {
    b = await abrir({ w }); await ir(b.page, '_mais');
    const r = await b.page.evaluate(() => { const fora = [...document.querySelectorAll('#pdm-menu button,#pdm-grupo button,#pdm-veu button')].filter(e => { const q = e.getBoundingClientRect(); return q.right > innerWidth + 1 || q.left < -1 || q.height < 44 || e.scrollWidth > e.clientWidth + 1; }).map(e => e.innerText);
      return { fora, larg: document.documentElement.scrollWidth, w: innerWidth, pe: Math.round(document.getElementById('pdm-menu').getBoundingClientRect().bottom), h: innerHeight }; });
    check(`${w} px: tudo cabe, botões de 44 px ou mais, menu na borda de baixo`, !r.fora.length && r.larg <= r.w && r.w === w && r.pe === r.h, r);
    await b.ctx.close();
  }
  b = await abrir({ w: 1280, cel: false });
  check('computador: sem menu novo, como antes', await b.page.evaluate(() => !document.body.classList.contains('pdm-on') && !document.getElementById('pdm-menu')));
  await b.ctx.close();
  b = await abrir({ menu: 'antigo' });
  check("'antigo' no aparelho: a fila de antes continua", await b.page.evaluate(() => !document.body.classList.contains('pdm-on') && getComputedStyle(document.querySelector('#app .nav')).display === 'flex'));
  await b.ctx.close();
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
