// Nota digitada à mão em CAIXA e barril que já vem em litros (25/12/2026). Antes o total saía preço da caixa × unidades
// (12 ovos a R$ 170 = R$ 2.040) e 10 barris da Ambev entravam como 25.000 litros. Também: contagens além de 1.000 linhas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const BRF = 'CHOPP BRAHMA CLARO BARRIL KEG 50L';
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
    const cad = _insumosCadastrados; _insumosCadastrados = () => [...new Set([...cad(), 'COXAO MOLE RESF', 'CARNE DE SOL', 'BARRIL CHOPP BRAHMA', 'BARRIL CHOPP DE VINHO', 'OVOS', 'COCA-COLA LATA'])];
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

  const VINC = { [BRF]: 'BARRIL CHOPP BRAHMA', 'CHOPP VINHO 50L': 'BARRIL CHOPP DE VINHO', 'COCA LATA': 'COCA-COLA LATA' };
  await page.evaluate(() => { fatoresConversao['BARRIL CHOPP BRAHMA'] = 50; fatoresConversao['BARRIL CHOPP DE VINHO'] = 50; fatoresConversao['COCA-COLA LATA'] = 12; });
  await abrir(xml([{ u: 'L', q: 500, v: 10.27 }]), VINC);
  let txt = await page.innerText('#modalMatchNF');
  check('Ambev em litros: a tela não anuncia 25.000', !/25000/.test(txt), txt.slice(0, 300));
  let r = await gravar();
  check('Ambev, 500 litros a R$ 10,27: entram 500, a R$ 10,27', r.e.length === 1 && r.e[0].q === 500 && r.e[0].c === 10.27 && r.est['BARRIL CHOPP BRAHMA'] === 500, r);
  await abrir(xml([{ x: 'CHOPP VINHO 50L', u: 'UN', q: 2, v: 437 }]), VINC); r = await gravar();
  check('chopp de vinho, 2 barris a R$ 437: 100 litros, total R$ 874', r.e[0].q === 100 && Math.abs(r.e[0].q * r.e[0].c - 874) < 0.01, r);
  await abrir(xml([{ x: 'COCA LATA', u: 'UN', q: 5, v: 39.35 }]), VINC); r = await gravar();
  check('lata em caixa de 12: segue multiplicando, total igual ao da nota', r.e[0].q === 60 && Math.abs(r.e[0].q * r.e[0].c - 196.75) < 0.01, r);

  // À mão, pela linha de verdade do formulário.
  const manual = (un, f, q, c) => page.evaluate(([un, f, q, c]) => {
    entradasAll = {}; window.__t = []; document.querySelectorAll('.__m').forEach(x => x.remove());
    ['entDataNF', 'entNF', 'entFornecedor', 'entItens'].forEach(i => { const e = document.getElementById(i); if (e) e.remove(); });
    document.body.insertAdjacentHTML('beforeend', '<div class="__m"><input id="entDataNF" value="2026-12-08"><input id="entNF" value="777888"><input id="entFornecedor" value="CEASA"><input class="ent-venc-input" value="2026-12-29"><div id="entItens"></div></div>');
    addLinhaEntrada();
    const l = document.querySelector('.__m [data-ent-row]'), p = (s, v) => { const e = l.querySelector(s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
    p('.ent-insumo', 'OVOS'); l.querySelector('.ent-un-btn[data-un="' + un + '"]').click();
    if (f) p('.ent-fator', f); p('.ent-qtd', q); p('.ent-custo', c);
    const rot = l.querySelector('.ent-custo-label').textContent, tot = (l.querySelector('.ent-total-linha') || {}).textContent || '';
    try { salvarNota(); } catch (e) { window.__t.push('ERRO ' + e.message); }
    return { rot, tot, e: Object.values(entradasAll).flat().map(e => ({ q: e.qtd, c: e.custoUnit, f: e.fator })), t: window.__t };
  }, [un, f, q, c]);
  r = await manual('CX', 12, 1, 170);
  check('à mão em caixa: o campo pede o preço da CAIXA', /CAIXA/.test(r.rot), r);
  check('…a linha mostra R$ 170,00 para conferir com a nota', /170,00/.test(r.tot), r);
  check('…1 caixa de 12 a R$ 170: 12 no estoque e R$ 170 no total', r.e.length === 1 && r.e[0].q === 12 && Math.abs(r.e[0].q * r.e[0].c - 170) < 0.01, r);
  r = await manual('UN', 0, 12, 14.5);
  check('à mão em unidade: igual a sempre (12 × 14,50)', r.e.length === 1 && r.e[0].q === 12 && r.e[0].c === 14.5 && /174,00/.test(r.tot), r);
  r = await manual('KG', 0, 2.5, 8);
  check('à mão em quilo: igual a sempre', r.e.length === 1 && r.e[0].q === 2.5 && r.e[0].c === 8, r);

  // Loja com 1.500 contagens e o item antigo na linha 1.400: o banco devolve no máximo 1.000 por pedido.
  r = await page.evaluate(async () => {
    const todas = Array.from({ length: 1500 }, (_, i) => ({ id: i, catalogo_id: i === 1400 ? 999 : i % 50, atual: i, data_contagem: '2026-12-01' })), pedidos = [];
    _carregarCatalogo = async () => {};
    sbRequest = async u => { pedidos.push(u); const o = +(u.match(/offset=(\d+)/) || [0, 0])[1]; return todas.slice(o, o + 1000); };
    const a = await _buscarContagensRecentes(), b = await _buscarEstAntPorCatalogo('2026-12-07');
    return { a: (a[999] || {}).atual, b: b[999], n: pedidos.length, ordem: pedidos.every(u => /order=data_contagem\.desc,id/.test(u)) };
  });
  check('contagens: acha o item que está depois da linha 1.000', r.a === 1400 && r.b === 1400, r);
  check('…em 2 páginas cada, com ordem que não repete linha', r.n === 4 && r.ordem, r);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
