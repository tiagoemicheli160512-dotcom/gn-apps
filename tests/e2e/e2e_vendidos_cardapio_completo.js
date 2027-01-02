// Vendidos: cardápio completo no lançamento, a partir de 30/11/2026.
// "Pode incluir todos os pratos a partir de segunda pra ser lançado pela gerência, inclusive
//  bebidas. O que preciso é que o módulo das carnes continua igual. Sem acrescentar outros itens."
// Cobra: os grupos novos (demais pratos, por categoria, e bebidas) só aparecem nos dias a partir
// do `desde` do item; têm o campo do delivery; a busca acha o item sem perder o que já foi
// digitado; o lançamento grava as quantidades deles; e as contas de carne, Coca e chopp
// (calcTotais — o que o módulo de carnes, o Painel e o estoque da Coca leem) saem IDÊNTICAS
// com ou sem os itens novos. O cadastro de carnes do Painel continua só com prato, Coca e chopp.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const CADASTRO = [
  { id: 'p_cs2', grupo: 'prato', nome: 'Carne de sol GIG P2', gramas: { carne_sol: 400 }, ativo: true, ordem: 1 },
  { id: 'coca_lata', grupo: 'coca', nome: 'Coca-Cola lata 350 ml', gramas: {}, ativo: true, ordem: 1, item_estoque: 37 },
  { id: 'chopp_claro_350', grupo: 'chopp', nome: 'Chopp claro 350 ml', gramas: {}, ml: 350, chopp_tipo: 'CLARO', ativo: true, ordem: 1 },
  { id: 'card2_pastel_de_cupim', grupo: 'cardapio', categoria: 'PASTÉIS', nome: 'PASTEL DE CUPIM', gramas: {}, ativo: true, ordem: 1, ficha_num: 13, desde: '2026-11-30' },
  { id: 'card2_arroz_branco', grupo: 'cardapio', categoria: 'GUARNIÇÕES', nome: 'ARROZ BRANCO', gramas: {}, ativo: true, ordem: 2, ficha_num: 164, desde: '2026-11-30' },
  { id: 'card2_cartola', grupo: 'cardapio', categoria: 'SOBREMESAS', nome: 'CARTOLA', gramas: {}, ativo: true, ordem: 3, ficha_num: 115, desde: '2026-11-30' },
  { id: 'beb_guarana_antarctica_lata', grupo: 'bebida', categoria: 'BEBIDAS', nome: 'GUARANÁ ANTARCTICA LATA', gramas: {}, ativo: true, ordem: 1, custo_item_id: 16, custo_fator: 1, desde: '2026-11-30' },
];

async function abrir(browser, data, libera) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-01T09:00:00');
  const banco = { posts: [] };
  await ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_vendidos_itens/.test(u)) return json(CADASTRO);
    if (/gn_vendidos_diario/.test(u) && req.method() === 'GET') return json([]);
    if (/gn_vendidos_diario/.test(u) && req.method() === 'POST') { banco.posts.push(JSON.parse(req.postData())); return json([], 201); }
    if (/rpc\/verificar_login/.test(u)) return json([{ nome: 'Rayanne', cargo: 'sub_gerente', loja: 'NORTE SHOPPING' }]);
    return json([]);
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => !!window.gnVendidos, null, { timeout: 30000 });
  await page.evaluate(([d, lib]) => { const o = document.getElementById('gn-vend-overlay'); if (o) o.remove();
    gnVendidos.abrirLancamento('NORTE SHOPPING', d, { nome: 'Rayanne', loja: 'NORTE SHOPPING', cargo: 'sub_gerente' }, null, lib); }, [data, libera || null]);
  await page.waitForSelector('.gv-q', { timeout: 8000 });
  return { ctx, page, erros, banco };
}
const campos = page => page.evaluate(() => ({
  q: [...document.querySelectorAll('.gv-q')].map(i => i.dataset.id), qd: [...document.querySelectorAll('.gv-qd')].map(i => i.dataset.id),
  busca: !!document.getElementById('gv-busca'), cats: [...document.querySelectorAll('.gv-cat')].map(x => x.textContent.trim()),
  secoes: [...document.querySelectorAll('.gv-sec')].map(s => s.dataset.grupo),
  nomes: [...document.querySelectorAll('.gv-linha')].map(l => l.querySelector('div div').firstChild.textContent.trim()) }));

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const erros = [];
  const api = await (async () => { const a = await abrir(browser, '2026-11-30'); const r = await a.page.evaluate(() => ({ g: gnVendidos.GRUPOS.map(g => g.key), ex: (gnVendidos.GRUPOS_EXTRA || []).map(g => g.key) })); await a.ctx.close(); return r; })();
  check('o cadastro de carnes do Painel continua com prato, Coca e chopp (os grupos novos ficam à parte)', api.g.join() === 'prato,coca,chopp' && api.ex.join() === 'cardapio,bebida', api);

  // Dia antes do início (29/11, lançado atrasado com liberação): só o de sempre.
  const antes = await abrir(browser, '2026-11-29', { liberado_por: 'Supervisor' });
  const ca = await campos(antes.page);
  check('29/11 (antes do início): o formulário é o de sempre — por grupo, sem itens novos e sem busca', ca.q.join() === 'p_cs2,coca_lata,chopp_claro_350' && ca.secoes.join() === 'prato,coca,chopp' && !ca.busca, ca);
  erros.push(...antes.erros); await antes.ctx.close();

  // A partir de 30/11: tudo.
  const a = await abrir(browser, '2026-11-30');
  const c = await campos(a.page);
  // 30/11/2026: "colocar na ordem alfabética, pois o relatório sai assim — facilita pra digitar".
  check('30/11: uma lista só, de A a Z, com carnes, pratos e bebidas misturados (como o relatório)', c.secoes.join() === 'todos' &&
    c.q.join() === 'card2_arroz_branco,p_cs2,card2_cartola,chopp_claro_350,coca_lata,beb_guarana_antarctica_lata,card2_pastel_de_cupim', c);
  check('acento e maiúscula não bagunçam a ordem (ARROZ, Carne, CARTOLA, Chopp, Coca, GUARANÁ, PASTEL)', c.nomes.join('|') === 'ARROZ BRANCO|Carne de sol GIG P2|CARTOLA|Chopp claro 350 ml|Coca-Cola lata 350 ml|GUARANÁ ANTARCTICA LATA|PASTEL DE CUPIM', c.nomes);
  check('pratos novos e bebidas têm o campo do delivery; chopp continua sem', ['card2_pastel_de_cupim', 'card2_arroz_branco', 'beb_guarana_antarctica_lata', 'p_cs2', 'coca_lata'].every(x => c.qd.includes(x)) && !c.qd.includes('chopp_claro_350'), c.qd);
  check('com a lista longa, aparece a busca', c.busca);

  const f = (cls, id, v) => a.page.fill(`.${cls}[data-id="${id}"]`, v);
  await f('gv-q', 'p_cs2', '10'); await f('gv-qd', 'p_cs2', '4'); await f('gv-q', 'coca_lata', '30');
  await f('gv-q', 'chopp_claro_350', '20');
  await f('gv-q', 'card2_pastel_de_cupim', '7'); await f('gv-qd', 'card2_pastel_de_cupim', '3');
  await f('gv-q', 'beb_guarana_antarctica_lata', '15');
  // Busca: filtra, e o que foi digitado continua lá.
  await a.page.fill('#gv-busca', 'carto');
  const b1 = await a.page.evaluate(() => ({ vis: [...document.querySelectorAll('.gv-linha')].filter(l => l.style.display !== 'none').map(l => l.querySelector('.gv-q').dataset.id),
    secVis: [...document.querySelectorAll('.gv-sec')].filter(s => s.style.display !== 'none').map(s => s.dataset.grupo) }));
  check('buscar "carto" deixa só a Cartola', b1.vis.join() === 'card2_cartola' && b1.secVis.join() === 'todos', b1);
  const lado = () => a.page.evaluate(() => [...document.querySelectorAll('.gv-linha')].filter(l => l.offsetParent).every(l => { const n = l.firstElementChild.getBoundingClientRect(), c = l.querySelector('input').getBoundingClientRect(); return getComputedStyle(l).display === 'flex' && c.left >= n.right - 1 && c.top < n.bottom; }));
  check('com a busca, os campos continuam ao lado do nome', await lado());
  await a.page.fill('.gv-q[data-id="card2_cartola"]', '2');
  await a.page.fill('#gv-busca', '');
  const b2 = await a.page.evaluate(() => ({ n: [...document.querySelectorAll('.gv-linha')].filter(l => l.style.display !== 'none').length, cupim: document.querySelector('.gv-q[data-id="card2_pastel_de_cupim"]').value }));
  check('limpando a busca volta tudo, e o que foi digitado antes continua (pastel de cupim 7)', b2.n === 7 && b2.cupim === '7', b2);
  check('e sem a busca também', await lado());

  const tot = await a.page.evaluate(() => document.getElementById('gv-tot').innerText.replace(/\s+/g, ' '));
  check('a conta ao vivo das carnes não muda com os itens novos (carne de sol 5,6 kg · Coca 30 · chopp 7 L)', /Carne de Sol: 5,6 kg/.test(tot) && /Coca-Cola: 30 un/.test(tot) && /Chopp claro: 7,0 L/.test(tot), tot);

  await a.page.click('#gv-seguir'); await a.page.waitForSelector('#gv-nome');
  await a.page.fill('#gv-nome', 'Rayanne'); await a.page.fill('#gv-senha', '1'); await a.page.click('#gv-ok');
  for (let i = 0; i < 100 && !a.banco.posts.length; i++) await a.page.waitForTimeout(100);
  const p = a.banco.posts[0] || {}, it = p.itens || {};
  check('o lançamento grava os itens novos (pastel de cupim 10 = 7 + 3 no delivery; guaraná 15; cartola 2)', it.card2_pastel_de_cupim && it.card2_pastel_de_cupim.q === 10 && it.card2_pastel_de_cupim.qd === 3 && it.beb_guarana_antarctica_lata.q === 15 && it.card2_cartola.q === 2, it);
  check('item novo sem venda vai com zero (arroz) — em branco conta como zero, como sempre', it.card2_arroz_branco && it.card2_arroz_branco.q === 0, it.card2_arroz_branco);
  // A prova de que o módulo de carnes não muda: os totais gravados = os totais SÓ dos itens antigos.
  const igual = await a.page.evaluate(itens => {
    const antigos = {}; Object.keys(itens).forEach(k => { if (['prato', 'coca', 'chopp'].includes(itens[k].grupo)) antigos[k] = itens[k]; });
    return JSON.stringify(gnVendidos.calcTotais(itens)) === JSON.stringify(gnVendidos.calcTotais(antigos)) ? null : { com: gnVendidos.calcTotais(itens), sem: gnVendidos.calcTotais(antigos) };
  }, it);
  check('totais de carne, Coca e chopp gravados são idênticos com ou sem os itens novos', igual === null && p.totais && p.totais.carne_sol === 5.6 && p.totais.coca_un === 30 && p.totais.chopp_l_claro === 7, igual || p.totais);
  erros.push(...a.erros); await a.ctx.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
