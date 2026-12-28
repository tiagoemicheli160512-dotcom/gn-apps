// "Pode tirar o CMV teórico antigo do Check-list." (04/12/2026)
// O Check-list › Gestão tinha um "CMV teórico (fichas)" que lia a cópia antiga das fichas
// (fichas-seed.js + fichasCustom de abril) e as vendas por prato do checklist_diario — que
// não têm lançamento desde setembro. O teórico de verdade mora no Painel › CMV teórico × real.
// Cobra: Gestão mensal e diária mostram só o CMV de compras (com o valor certo), nada de
// "Teórico"/"Consumo Teórico", e o app não carrega mais a cópia antiga das fichas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const fs = require('fs');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

const DIAS = [{ data_operacao: '2026-12-01', venda_salao: 9000, venda_delivery: 1000, repique: 0, dinheiro_caixa: 0, despesas: [], checklist_pct: 0, vendas: { '324': 3 } }];
// Compras de 01/12: 2 × R$ 1.500 = R$ 3.000 → 30% de R$ 10.000.
const LOJA_ROW = { all_data: { entradasAll: { 'NORTE SHOPPING|2026-11-30': [{ dataNF: '2026-12-01', qtd: 2, custoUnit: 1500, insumo: 'CARNE DE SOL' }] } } };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-04T15:00:00');
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  const pedidos = [];
  await ctx.route('**/fichas-seed.js', r => { pedidos.push('fichas-seed.js'); return r.continue(); });
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()); const obj = String(r.request().headers()['accept'] || '').includes('pgrst.object');
    if (/MASTER_CONFIG/.test(u)) pedidos.push('MASTER_CONFIG');
    if (/checklist_diario/.test(u) && /data_operacao=(gte\.2026-12-01|eq\.2026-12-01)/.test(u)) return r.fulfill({ status: 200, contentType: obj ? 'application/vnd.pgrst.object+json' : 'application/json', body: JSON.stringify(obj ? DIAS[0] : DIAS) });
    if (/\/gn_lojas\?/.test(u) && !/MASTER_CONFIG/.test(u)) return r.fulfill({ status: 200, contentType: obj ? 'application/vnd.pgrst.object+json' : 'application/json', body: JSON.stringify(obj ? LOJA_ROW : [LOJA_ROW]) });
    if (obj) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { checklist: true, master: true }, ts: Date.now() }));
  });
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => { try { return typeof renderGestao === 'function' && typeof switchTab === 'function'; } catch (e) { return false; } }, null, { timeout: 30000 });
  const tela = (view) => page.evaluate(async (view) => {
    LOJA = 'Norte Shopping';
    document.querySelectorAll('body *').forEach(e => { if (getComputedStyle(e).position === 'fixed' && !e.closest('#tab-gestao')) e.style.display = 'none'; });
    switchTab('gestao', document.querySelector('[onclick*="switchTab(\'gestao\'"]'));
    _gestaoView = view; _gestaoMes = 11; _gestaoAno = 2026; _gestaoDataDia = '2026-12-01';
    await renderGestao();
    return document.getElementById('tab-gestao').textContent.replace(/\s+/g, ' ');
  }, view);

  const mes = await tela('mensal');
  // A rota responde a mesma linha pras duas consultas do mês (as vendas e as compras dobram juntas);
  // o que importa é a razão compras ÷ faturamento: 30%.
  check('Gestão mensal: CMV de compras continua (30,0% do faturamento)', /Compras\s*30\.0%\s*R\$\s?[\d.]+,\d\d/.test(mes), mes.slice(0, 500));
  check('Gestão mensal: sem o "Teórico (fichas)" antigo', !/Teórico/i.test(mes), mes.slice(0, 500));
  check('Gestão mensal: sem o aviso "compras acima/abaixo do teórico"', !/do teórico/.test(mes), mes.slice(0, 500));
  const dia = await tela('diario');
  check('Gestão diária: CMV do dia (compras) continua (30.0%)', /CMV do Dia \(compras\)\s*30\.0%/.test(dia), dia.slice(0, 500));
  check('Gestão diária: sem "Consumo Teórico (fichas)" nem "CMV do Dia (teórico)"', !/Teórico|teórico\)/.test(dia), dia.slice(0, 500));
  check('o app não carrega mais a cópia antiga das fichas (fichas-seed.js / MASTER_CONFIG)', !pedidos.length, pedidos);
  check('guia da aba Gestão não promete mais o CMV teórico daqui', await page.evaluate(() => !/CMV teórico \(pratos vendidos/.test(document.documentElement.innerHTML)));

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
