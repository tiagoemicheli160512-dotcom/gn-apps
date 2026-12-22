// Carne que vem em CAIXA na nota (22/12/2026): a BRF manda o coxão mole em CX e a nota entrava
// "2 kg" por 2 caixas — 10 notas, 26 "kg" que eram 636. O app lê o peso do XML (quantidade
// tributável em KG ou peso líquido) ou pede os quilos; sem peso que feche com o valor, não grava.
// Números reais: Norte Shopping NF 10793322, 2 caixas, R$ 2.079,02, 47,358 kg (R$ 43,90/kg).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const BRF = 'COXAO MOLE CG BASSI ANGUS SADIA';
const det = o => `<det><prod><xProd>${(o.x || BRF).replace(/&/g, "&amp;")}</xProd><uCom>${o.u || 'CX'}</uCom><qCom>${o.q || 2}</qCom><vUnCom>${o.v || 1039.51}</vUnCom><uTrib>${o.ut || 'CX'}</uTrib><qTrib>${o.qt || o.q || 2}</qTrib></prod></det>`;
const xml = (dets, pesoL) => `<?xml version="1.0"?><nfeProc><NFe><infNFe><ide><nNF>10793322</nNF><dhEmi>2026-12-08T08:00:00-03:00</dhEmi></ide><emit><xNome>BRF S.A.</xNome></emit>${dets.map(det).join('')}<transp><vol><qVol>2</qVol>${pesoL ? `<pesoL>${pesoL}</pesoL>` : ''}</vol></transp><cobr><dup><dVenc>2026-12-29</dVenc></dup></cobr></infNFe></NFe></nfeProc>`;

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-09T10:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  await page.goto('file://' + LOJAS);
  await page.waitForFunction(() => { try { return typeof abrirImportXMLNF === 'function' && typeof salvarNota === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await page.evaluate(() => {
    loja = 'NORTE SHOPPING'; usuarioAtual = { nome: 'Rosa', cargo: 'gerente', loja }; abasPermitidas = null; semana = getMonday(new Date());
    document.querySelectorAll('#loginOverlay').forEach(x => x.remove());
    _entregasVencidasAtivas = []; _notaFiscalPendenciasAtivas = []; _barrisSemPendente = false;
    autoSave = () => {}; _atualizarTravaNotaFiscal = async () => {}; _sugerirEntregaCarne = () => {}; _syncUlPedidoAposNota = () => {};
    sbRequest = async () => []; sbPushMasterConfig = () => {}; confirm = () => true; render = () => {};
    window.__t = []; showToast = m => window.__t.push(String(m));
    const cad = _insumosCadastrados; _insumosCadastrados = () => [...new Set([...cad(), 'COXAO MOLE RESF', 'CARNE DE SOL', 'QUEIJO COALHO', 'SABAO TESTE'])];
  });
  const abrir = async (conteudo, vinculo) => {
    await page.evaluate(v => { document.querySelectorAll('#modalMatchNF').forEach(m => m.remove()); entradasAll = {}; estIniAll = {}; window.__t = [];
      Object.keys(nfMapeamentos).forEach(k => delete nfMapeamentos[k]); Object.assign(nfMapeamentos, v || {}); }, vinculo);
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => abrirImportXMLNF())]);
    await fc.setFiles({ name: 'nota.xml', mimeType: 'text/xml', buffer: Buffer.from(conteudo, 'latin1') });
    await page.waitForSelector('#modalMatchNF'); await page.waitForTimeout(150);
    return ver();
  };
  const ver = () => page.evaluate(() => [...document.querySelectorAll('.nf-peso')].map(b => ({ v: b.style.display !== 'none', txt: b.querySelector('.nf-peso-txt').innerText, val: b.querySelector('.nf-peso-inp').value })));
  const gravar = async () => {
    await page.click('#modalMatchNF button:has-text("Confirmar e Adicionar")');
    return page.evaluate(() => ({ e: Object.values(entradasAll).flat().map(e => ({ i: e.insumo, q: e.qtd, c: e.custoUnit, p: e.pesoDe })), est: Object.values(estIniAll)[0] || {}, aberto: !!document.getElementById('modalMatchNF'), t: window.__t.slice() }));
  };
  const VINC = { [BRF]: 'COXAO MOLE RESF' };
  const certo = r => r.e.length === 1 && r.e[0].q === 47.358 && Math.abs(r.e[0].c - 43.9) < 0.01 && Math.abs(r.e[0].q * r.e[0].c - 2079.02) < 0.01 && r.est[r.e[0].i] === 47.358 && !r.aberto;

  let v = await abrir(xml([{ ut: 'KG', qt: 47.358 }]), VINC);
  check('XML com a quantidade em KG: já vem com 47,358 e R$ 43,90 por quilo', v[0].v && v[0].val === '47,358' && /43,90 por quilo/.test(v[0].txt) && /lido do XML/.test(v[0].txt), v);
  let r = await gravar();
  check('…grava 47,358 kg, com o total da nota igual', certo(r) && r.e[0].p === '2 CX', r);
  v = await abrir(xml([{}], 47.358), VINC);
  check('sem KG no item, nota de 1 item: usa o peso líquido da nota', v[0].v && v[0].val === '47,358', v);
  v = await abrir(xml([{}, { x: 'SABAO TESTE', u: 'UN', v: 5 }], 60), VINC);
  check('nota com 2 itens: não chuta pelo peso total, pede os quilos; o outro item não pede', v[0].v && v[0].val === '' && /Digite o peso/.test(v[0].txt) && !v[1].v, v);

  v = await abrir(xml([{}]), VINC);
  r = await gravar();
  check('sem o peso: não grava, tela aberta e avisa', r.e.length === 0 && r.aberto && r.t.some(t => /Digite o peso em quilos/.test(t)), r);
  await page.fill('.nf-peso-inp', '4,7'); r = await gravar(); v = await ver();
  check('peso que não bate com o valor (4,7 kg): não grava e mostra o preço que daria', r.e.length === 0 && r.aberto && /442,34 por quilo/.test(v[0].txt), { r, v });
  await page.fill('.nf-peso-inp', '473,58'); r = await gravar();
  check('vírgula no lugar errado (473,58): também não grava', r.e.length === 0 && r.aberto, r);
  await page.fill('.nf-peso-inp', '47,358'); r = await gravar();
  check('peso certo digitado: grava em quilos', certo(r), r);

  await abrir(xml([{}]), VINC); await page.uncheck('#nfChk_0'); r = await gravar();
  check('item desmarcado: não cobra o peso', !r.t.some(t => /Digite o peso/.test(t)), r);
  v = await abrir(xml([{}]));
  check('nota nova sem vínculo: também pede, pelo nome', v[0].v, v);
  await page.fill('.nf-sug-inp', 'SABAO TESTE'); v = await ver();
  check('…escolheu outro item na linha: o campo some', !v[0].v, v);
  await page.fill('.nf-sug-inp', 'CARNE DE SOL'); await page.fill('.nf-peso-inp', '47,358'); r = await gravar();
  check('…escolheu CARNE DE SOL: volta a pedir e grava em quilos nela', r.e.length === 1 && r.e[0].i === 'CARNE DE SOL' && r.e[0].q === 47.358, r);

  // Preços reais por quilo (set a dez/2026): nada muda.
  for (const [x, i, u, q, p] of [['COXAO MOLE BOVINO RESFRIADO FRIBOI 1953', 'COXAO MOLE RESF', 'KG', 220.477, 46.5], ['PICANHA BOVINO RESFRIADO DO CHEF', 'PICANHA MATURATA / PICANHA DO CHEFF', 'KG', 50.785, 85.5], ['CAMARAO 61/70 P&D CX 12KG', 'CAMARÃO SEM CABEÇA 61/70', 'KG', 36, 67.5], ['QUEIJO COALHO 3KG - 003', 'QUEIJO COALHO', 'UN', 92.55, 36]]) {
    v = await abrir(xml([{ x, u, q, v: p }]), { [x]: i }); r = await gravar();
    check(`${i} já em quilos (R$ ${p}): não pergunta e grava igual`, !v[0].v && r.e.length === 1 && r.e[0].q === q && r.e[0].c === p && !r.e[0].p, { v, r });
  }

  const manual = (q, c) => page.evaluate(([q, c]) => {
    entradasAll = {}; window.__t = []; document.querySelectorAll('.__m').forEach(x => x.remove());
    document.body.insertAdjacentHTML('beforeend', `<div class="__m"><input id="entDataNF" value="2026-12-08"><input id="entNF" value="777888"><input id="entFornecedor" value="BRF"><input class="ent-venc-input" value="2026-12-29"><div id="entItens"><div><input class="ent-insumo" value="COXAO MOLE RESF"><input class="ent-unidade" value="UN"><input class="ent-qtd" value="${q}"><input class="ent-custo" value="${c}"></div></div></div>`);
    try { salvarNota(); } catch (e) { window.__t.push('ERRO ' + e.message); }
    return { n: Object.values(entradasAll).flat().length, t: window.__t };
  }, [q, c]);
  r = await manual(2, 1039.51);
  check('à mão, 2 a R$ 1.039,51: não grava e manda lançar em quilos', r.n === 0 && r.t.some(t => /lançada em quilos/.test(t)), r);
  r = await manual(47.358, 43.9);
  check('à mão, já em quilos: grava', r.n === 1, r);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
