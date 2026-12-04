// "Pode mudar, pra gerência ver igual." (04/12/2026)
// O resumo ao vivo do lançamento do Vendidos (o que a gerência vê ao digitar) passa a sair das
// fichas técnicas, igual ao "pelos vendidos" do Painel › Carnes e do Acompanhamento.
// Cobra:
//   · no Check-list (que não carrega fichas/estoque), os módulos vêm sob demanda e o resumo
//     vira "PELAS FICHAS TÉCNICAS" com o kg da ficha (não o da gramatura);
//   · o número é o mesmo da conta comum (gnCarnesDiario.totaisPelasFichas);
//   · cardápio completo conta; item ativo sem ficha aparece listado;
//   · sem fichas, continua "PELA GRAMATURA" (não some nada).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const CADASTRO = [
  { id: 'exe_sol', grupo: 'prato', nome: 'Executivo carne de sol', gramas: { carne_sol: 180 }, ativo: true, ordem: 1, ficha_num: 10, custo_fator: 1 },
  { id: 'picanha_p2', grupo: 'prato', nome: 'Picanha de sol P2', gramas: { picanha: 250 }, ativo: true, ordem: 2 },
  { id: 'coca_lata', grupo: 'coca', nome: 'Coca-Cola lata 350 ml', gramas: {}, ativo: true, ordem: 1, item_estoque: 37 },
  { id: 'card_gigante', grupo: 'cardapio', categoria: 'PRATOS', nome: 'GIGANTE NORDESTINO', gramas: {}, ativo: true, ordem: 1, ficha_num: 20, custo_fator: 1, desde: '2026-11-30' },
];
const FICHAS = [
  { num: 10, nome: 'EXECUTIVO CARNE DE SOL', rendimento: null, ingredientes: [{ insumo: 'CARNE DE SOL PROD', qtd: 0.15, und: 'kg' }] },
  { num: 20, nome: 'GIGANTE NORDESTINO', rendimento: null, ingredientes: [{ insumo: 'CARNE SECA PROD', qtd: 0.3, und: 'kg' }] },
];
const VINC = [
  { insumo: 'CARNE DE SOL PROD', tipo: 'catalogo', item_id: 207, fator: 1.0638, status: 'confirmado' },
  { insumo: 'CARNE SECA PROD', tipo: 'catalogo', item_id: 209, fator: 1.4286, status: 'confirmado' },
];

async function abrir(browser, comFichas) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-01T09:00:00');
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url());
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_vendidos_itens/.test(u)) return json(CADASTRO);
    if (/gn_fichas_tecnicas/.test(u)) return json(comFichas ? FICHAS : []);
    if (/gn_fichas_vinculos/.test(u)) return json(comFichas ? VINC : []);
    return json([]);
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => !!window.gnVendidos, null, { timeout: 30000 });
  const antes = await page.evaluate(() => ({ fichas: !!window.gnFichas, estoque: !!window.gnEstoque }));
  await page.evaluate(() => { const o = document.getElementById('gn-vend-overlay'); if (o) o.remove();
    gnVendidos.abrirLancamento('NORTE SHOPPING', '2026-11-30', { nome: 'Rayanne', loja: 'NORTE SHOPPING', cargo: 'sub_gerente' }, null, null); });
  await page.waitForSelector('.gv-q', { timeout: 8000 });
  return { ctx, page, erros, antes };
}

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const a = await abrir(browser, true);
  check('o Check-list não carrega fichas/estoque de cara (vêm só quando o formulário abre)', !a.antes.fichas && !a.antes.estoque, a.antes);
  await a.page.fill('.gv-q[data-id="exe_sol"]', '10');
  await a.page.fill('.gv-qd[data-id="exe_sol"]', '4');
  await a.page.fill('.gv-q[data-id="card_gigante"]', '2');
  await a.page.fill('.gv-q[data-id="picanha_p2"]', '4');
  await a.page.fill('.gv-q[data-id="coca_lata"]', '30');
  await a.page.waitForFunction(() => /PELAS FICHAS/.test((document.getElementById('gv-tot') || {}).innerText || ''), null, { timeout: 10000 }).catch(() => {});
  const tot = await a.page.evaluate(() => document.getElementById('gv-tot').innerText.replace(/\s+/g, ' '));
  check('o resumo diz que é pelas fichas técnicas', /PELAS FICHAS TÉCNICAS/.test(tot), tot);
  // Salão 10 + delivery 4 = 14 executivos.
  check('carne de sol pela ficha: 14 × 150 g = 2,1 kg (não os 2,5 kg da gramatura de 180 g)', /Carne de Sol: 2,1 kg/.test(tot) && !/2,5 kg/.test(tot), tot);
  check('o Gigante do cardápio conta: 2 × 300 g = 0,6 kg de carne seca', /Carne Seca: 0,6 kg/.test(tot), tot);
  check('delivery pela ficha: 4 × 150 g = 0,6 kg', /delivery: .*Carne de Sol 0,6 kg/i.test(tot), tot);
  check('item sem ficha listado (vai pela gramatura)', /Sem ficha \(vai pela gramatura\): Picanha de sol P2/.test(tot) && /Picanha: 1,0 kg/.test(tot), tot);
  check('Coca segue igual', /Coca-Cola: 30 un/.test(tot), tot);
  const igual = await a.page.evaluate(() => {
    const l = {}; document.querySelectorAll('.gv-q').forEach(i => { if (i.value) l[i.dataset.id] = +i.value; });
    const ld = {}; document.querySelectorAll('.gv-qd').forEach(i => { if (i.value) ld[i.dataset.id] = +i.value; });
    return gnCarnesDiario.baseFichas().then(b => { const cad = b.cad, it = gnVendidos.montarItens(cad, l, ld);
      return gnCarnesDiario.totaisPelasFichas(gnVendidos.calcTotais(it), it, cad, b.fd).carne_sol; });
  });
  check('é o mesmo número da conta comum do Painel/Acompanhamento', Math.abs(igual - 2.1) < 1e-9, igual);
  check('sem erro de JavaScript', !a.erros.length, a.erros);
  await a.ctx.close();

  const b = await abrir(browser, false);
  await b.page.fill('.gv-q[data-id="exe_sol"]', '10');
  await b.page.waitForTimeout(800);
  const tot2 = await b.page.evaluate(() => document.getElementById('gv-tot').innerText.replace(/\s+/g, ' '));
  check('sem fichas no banco: continua "PELA GRAMATURA" com o valor de sempre (1,8 kg)', /PELA GRAMATURA/.test(tot2) && /Carne de Sol: 1,8 kg/.test(tot2), tot2);
  check('sem erro de JavaScript (sem fichas)', !b.erros.length, b.erros);
  await b.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
