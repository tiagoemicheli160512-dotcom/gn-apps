// "Pode fazer direto das fichas. Só considerar os pratos ativos. Pois teve uma mudança dos
//  pratos, que fizemos recentemente." (04/12/2026)
//
// O "pelos vendidos" do controle de carnes (Painel › Carnes e Acompanhamento) passa a sair das
// fichas técnicas, não da gramatura gravada no lançamento. Cobra:
//   · prato com ficha: a carne da ficha (in natura, com a salga do vínculo) volta pro peso do
//     controle (× 1 − perda da salga) — 150 g de CARNE DE SOL PROD é 150 g, não a gramatura;
//   · cardápio completo conta (antes só o grupo "prato" contava);
//   · item INATIVO no cadastro não conta, mesmo lançado;
//   · item ativo sem ficha usa a gramatura do cadastro e é listado;
//   · Coca/chopp e o resto dos totais ficam como estavam; delivery é separado igual;
//   · sem fichas/cadastro carregados, vale a gramatura gravada (não zera nada);
//   · Painel e Acompanhamento dão o MESMO número.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || process.env.ARQ || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };
const perto = (a, b) => Math.abs((+a || 0) - b) < 0.0005;

const FD = {
  fichas: {
    10: { num: 10, nome: 'EXECUTIVO CARNE DE SOL', ingredientes: [{ insumo: 'CARNE DE SOL PROD', qtd: 0.15, und: 'kg' }, { insumo: 'ARROZ', qtd: 0.1, und: 'kg' }] },
    20: { num: 20, nome: 'GIGANTE NORDESTINO', ingredientes: [{ insumo: 'CARNE SECA PROD', qtd: 0.3, und: 'kg' }, { insumo: 'PICANHA INATURA', qtd: 0.2, und: 'kg' }] },
  },
  vinc: {
    'CARNE DE SOL PROD': { insumo: 'CARNE DE SOL PROD', tipo: 'catalogo', item_id: 207, fator: 1.0638, status: 'confirmado' },
    'CARNE SECA PROD': { insumo: 'CARNE SECA PROD', tipo: 'catalogo', item_id: 209, fator: 1.4286, status: 'confirmado' },
    'PICANHA INATURA': { insumo: 'PICANHA INATURA', tipo: 'catalogo', item_id: 392, fator: 1, status: 'auto' },
  },
  cat: {},
};
const CAD = [
  { id: 'exe_sol', grupo: 'prato', nome: 'Executivo carne de sol', ativo: true, ficha_num: 10, custo_fator: 1, gramas: { carne_sol: 150 } },
  { id: 'card_gigante', grupo: 'cardapio', nome: 'Gigante Nordestino', ativo: true, ficha_num: 20, custo_fator: 1, gramas: {} },
  { id: 'velho_sol', grupo: 'prato', nome: 'Prato antigo', ativo: false, ficha_num: null, custo_fator: null, gramas: { carne_sol: 400 } },
  { id: 'picanha_p2', grupo: 'prato', nome: 'Picanha de sol P2', ativo: true, ficha_num: null, custo_fator: null, gramas: { picanha: 250 } },
  { id: 'coca_lata', grupo: 'coca', nome: 'Coca lata', ativo: true },
];
// Lançamento de segunda 19/10 (foto antiga: 180 g no executivo, o velho com 400 g).
const ITENS = {
  exe_sol: { q: 10, qd: 4, grupo: 'prato', gramas: { carne_sol: 180 } },
  card_gigante: { q: 2, grupo: 'cardapio', gramas: {} },
  velho_sol: { q: 5, grupo: 'prato', gramas: { carne_sol: 400 } },
  picanha_p2: { q: 4, grupo: 'prato', gramas: { picanha: 250 } },
  coca_lata: { q: 30, qd: 6, grupo: 'coca' },
};
const TOTAIS = { carne_sol: 3.8, picanha: 1, carne_seca: 0, camarao: 0, coca_un: 30, chopp_l_claro: 12, chopp_l_vinho: 0,
  delivery: { carne_sol: 0.72, picanha: 0, carne_seca: 0, camarao: 0, coca_un: 6 } };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-10-26T15:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try {
      await page.waitForFunction(() => { try { return typeof _buildCarnesPanel === 'function' && window.gnCarnesDiario && window.gnEstoque && window.gnAcomp; } catch (e) { return false; } }, null, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  const fn = await page.evaluate(() => typeof (window.gnCarnesDiario || {}).totaisPelasFichas === 'function');
  check('existe a conta pelas fichas no módulo comum de carnes', fn);
  if (!fn) { console.log(`\n${ok} OK, ${falhou + 1} falhou`); await browser.close(); process.exit(1); }

  const t = await page.evaluate(({ TOTAIS, ITENS, CAD, FD }) => window.gnCarnesDiario.totaisPelasFichas(TOTAIS, ITENS, CAD, FD), { TOTAIS, ITENS, CAD, FD });
  // Carne de sol: 10 × 0,150 (ficha) = 1,5 kg. A gramatura gravada (180 g) e o prato inativo (5 × 400 g) ficam de fora.
  check('carne de sol pela ficha: 10 executivos × 150 g = 1,5 kg (não os 180 g gravados)', perto(t.carne_sol, 1.5), JSON.stringify(t));
  check('o prato INATIVO (5 × 400 g) não conta, mesmo lançado', t.carne_sol < 2, JSON.stringify(t));
  check('cardápio completo conta: 2 Gigante × 300 g de carne seca = 0,6 kg', perto(t.carne_seca, 0.6), JSON.stringify(t));
  check('e a picanha da ficha do Gigante (2 × 200 g) soma com a do prato sem ficha (4 × 250 g) = 1,4 kg', perto(t.picanha, 1.4), JSON.stringify(t));
  check('item ativo sem ficha é listado (usa a gramatura do cadastro)', JSON.stringify(t.semFicha) === JSON.stringify(['Picanha de sol P2']), JSON.stringify(t.semFicha));
  check('delivery separado pela ficha: 4 × 150 g = 0,6 kg', perto(t.delivery && t.delivery.carne_sol, 0.6), JSON.stringify(t.delivery));
  check('Coca e chopp ficam como estavam', t.coca_un === 30 && t.chopp_l_claro === 12 && t.delivery.coca_un === 6, JSON.stringify(t));
  check('marca a fonte "fichas"', t.fonte === 'fichas', t.fonte);
  const intacto = await page.evaluate(({ TOTAIS }) => JSON.stringify(TOTAIS), { TOTAIS });
  check('não altera os totais gravados (devolve um objeto novo)', JSON.parse(intacto).carne_sol === 3.8, intacto);

  const semBase = await page.evaluate(({ TOTAIS, ITENS, CAD }) => [
    window.gnCarnesDiario.totaisPelasFichas(TOTAIS, ITENS, CAD, { erro: true }),
    window.gnCarnesDiario.totaisPelasFichas(TOTAIS, ITENS, [], { fichas: { 1: {} }, vinc: {}, cat: {} }),
    window.gnCarnesDiario.totaisPelasFichas(TOTAIS, null, CAD, { fichas: { 1: {} }, vinc: {}, cat: {} })], { TOTAIS, ITENS, CAD });
  check('sem fichas, sem cadastro ou sem itens: vale a gramatura gravada (não zera)', semBase.every(x => x.carne_sol === 3.8), JSON.stringify(semBase.map(x => x.carne_sol)));

  // ══ Painel › Carnes e Acompanhamento, com a mesma base ═══════════════════════════
  const VEND = [{ loja: 'BANGU', data: '2026-10-19', totais: TOTAIS, itens: ITENS }];
  const r = await page.evaluate(async ({ VEND, CAD, FD }) => {
    const origBase = window.gnCarnesDiario.baseFichas;
    window.gnCarnesDiario.baseFichas = () => Promise.resolve({ cad: CAD, fd: FD });
    const orig = window.gnFetchJson, urls = [];
    window.gnFetchJson = async (url) => { urls.push(url); return /gn_vendidos_diario/.test(url) ? VEND : []; };
    try {
      _carnesGerLoaded = false; _carnesGerData = null; _carnesGerOff = 0; _carnesRelatorioLojasFiltro = [];
      await _loadCarnesGerencia();
      const painel = ((_carnesGerData.porLoja.BANGU || {}).vendDia || [])[0] || {};
      const ac = await window.gnAcomp.carregar({ off: -1, lojas: ['BANGU'] });
      const acomp = (((ac.porLoja || {}).BANGU || {}).vendDia || [])[0] || {};
      return { painel: painel.carne_sol, acomp: acomp.carne_sol, seca: painel.carne_seca, urlItens: urls.some(u => /gn_vendidos_diario/.test(u) && /itens/.test(u)) };
    } finally { window.gnFetchJson = orig; window.gnCarnesDiario.baseFichas = origBase; _carnesGerOff = 0; }
  }, { VEND, CAD, FD });
  check('o Painel busca os itens do lançamento (pra refazer a conta pela ficha)', r.urlItens, JSON.stringify(r));
  check('Painel › Carnes: "pelos vendidos" de Bangu sai da ficha (1,5 kg de carne de sol)', perto(r.painel, 1.5), JSON.stringify(r));
  check('e já conta o Gigante do cardápio (0,6 kg de carne seca)', perto(r.seca, 0.6), JSON.stringify(r));
  check('Acompanhamento dá o mesmo número do Painel', perto(r.acomp, 1.5), JSON.stringify(r));
  check('a legenda da aba diz que é pela ficha técnica dos pratos ativos',
    await page.evaluate(() => /pratos ativos lançados pela gerência × ficha técnica/.test(_buildCarnesPanel())));

  check('nenhum erro de JavaScript na página', !erros.length, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
