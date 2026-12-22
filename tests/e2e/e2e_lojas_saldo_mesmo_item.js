// Saldo do empréstimo/saída (22/12/2026): a loja conta "CARNE DE SOL" e a nota entra como
// "COXAO MOLE RESF". O saldo tem que somar as duas; o resto (sujo, sorvete, unidade) não.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra)); };
const perto = (a, b) => Math.abs(a - b) < 0.001;

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  page.on('dialog', d => d.accept());
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof saldoDisponivelInsumo === 'function' && typeof addTransferencia === 'function'; } catch (e) { return false; } });
  await page.waitForTimeout(500);

  const CAM = 'CAMARÃO LIMPO DRENADO 61X70 CRU, S/ VICERA IQF  CX 20 KG';
  const montar = () => page.evaluate(CAM => {
    loja = 'BANGU'; LOJAS.includes('BANGU');
    [entradasAll, transferAll, avariasAll, estIniAll, nfMapeamentos].forEach(o => Object.keys(o).forEach(k => delete o[k]));
    nfMapeamentos['PICANHA GRILL CONG. (DO CHEF)'] = 'PICANHA MATU. DE SOL PROD';
    const c = q => ({ qtd: q, data: '2026-12-21' });
    _contagemPedidoSaldo = { 'CARNE DE SOL': c(80), 'QUEIJO COALHO FARDO C/ 46 KG': c(40), [CAM]: c(30),
      'PICANHA MATURATA / PICANHA DO CHEFF': c(50), 'CARNE SECA': c(20) };
    const e = (insumo, qtd, dataNF = '2026-12-22') => ({ insumo, qtd, dataNF });
    entradasAll['BANGU|2026-12-21'] = [
      e('COXAO MOLE RESF', 100.5), e('Carne de Sol', 10), e('COXAO MOLE RESF', 999, '2026-12-20'),
      e('QUEIJO COALHO', 25), e('SORVETE DE QUEIJO COALHO 10L', 3), e('COALHO DE JAQUETA (5 UNDI)', 7),
      e('CAMARÃO SEM CABEÇA 61/70', 12), e('CAMARAO SUJO', 5), e('XIQUE DE CAMARÃO 200G', 9),
      e('PICANHA MATU. DE SOL PROD', 40), e('CARNE SECA', 6), e('COXÃO DURO RESF', 8)];
    entradasAll['CAXIAS|2026-12-21'] = [e('COXAO MOLE RESF', 500)];
  }, CAM);
  const S = n => page.evaluate(n => saldoDisponivelInsumo(n), n);

  await montar();
  let s = await S('CARNE DE SOL');
  check('carne de sol soma a nota "COXAO MOLE RESF" de depois da contagem', s.ok && perto(s.saldo, 190.5), s);
  check('queijo coalho Fardo soma a nota "QUEIJO COALHO", sem sorvete nem jaqueta', perto((await S('QUEIJO COALHO FARDO C/ 46 KG')).saldo, 65));
  check('camarão limpo soma o "SEM CABEÇA", sem o sujo nem o xique', perto((await S(CAM)).saldo, 42));
  check('picanha soma a "MATU. DE SOL PROD"', perto((await S('PICANHA MATURATA / PICANHA DO CHEFF')).saldo, 90));
  check('carne seca continua igual (coxão duro não entra)', perto((await S('CARNE SECA')).saldo, 26));
  s = await S('COXAO MOLE RESF');
  check('consultar pelo nome da nota dá o mesmo saldo', s.ok && perto(s.saldo, 190.5), s);
  const nomes = await page.evaluate(() => ['coxao mole resf', 'QUEIJO COALHO', 'PICANHA GRILL CONG. (DO CHEF)', 'CARNE SECA'].map(_nomeUnicoInsumo));
  check('o nome digitado vira o nome da contagem', nomes.join('|') === 'CARNE DE SOL|QUEIJO COALHO FARDO C/ 46 KG|PICANHA MATURATA / PICANHA DO CHEFF|CARNE SECA', nomes);

  const saiu = await page.evaluate(() => {
    sbPush = async () => {}; sbPushLoja = async () => {};
    const nao = addTransferencia('CAXIAS', 'CARNE DE SOL', 'KG', 190.6, 1, '');
    const sim = addTransferencia('CAXIAS', _nomeUnicoInsumo('COXAO MOLE RESF'), 'KG', 150, 1, '');
    return { nao, sim, nome: ((transferAll[lojaKey()] || [])[0] || {}).insumo };
  });
  check('empréstimo acima do saldo é recusado', saiu.nao === false, saiu);
  check('empréstimo que só cabe com a nota passa, gravado com o nome da contagem', saiu.sim === true && saiu.nome === 'CARNE DE SOL', saiu);
  // Transferência usa a data de agora: a contagem do exemplo pode estar no futuro do relógio.
  await page.evaluate(() => { transferAll[lojaKey()].forEach(t => { t.data = '2026-12-22T12:00:00Z'; });
    avariasAll['BANGU'] = [{ ts: '2026-12-22T12:00:00Z', insumo: 'COXAO MOLE RESF', qtd: 0.5, status: 'pendente' }]; });
  check('depois, o saldo desconta o empréstimo e a avaria (uma vez só)', perto((await S('CARNE DE SOL')).saldo, 40), await S('CARNE DE SOL'));

  await page.evaluate(() => { _contagemPedidoSaldo = {}; estIniAll[lojaKey()] = { 'COXAO MOLE RESF': 7 }; });
  s = await S('COXAO MOLE RESF');
  check('sem contagem no Pedido: comportamento antigo', !s.ok && s.saldo === 7, s);
  await page.evaluate(() => { _contagemPedidoSaldo = null; });
  check('contagem ainda não carregada: não quebra', (await S('COXAO MOLE RESF')).ok === false);
  check('sem erro na página', !erros.length, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
