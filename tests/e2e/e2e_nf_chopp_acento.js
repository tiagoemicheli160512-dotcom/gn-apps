// Nomes do estoque que se dividiam em dois (20/12/2026, pedido do dono: "corrigir o chopp e o acento").
// 1. Chopp: a nota da Ambev traz o preço colado no nome ("CHOPP BRAHMA CLARO BARRIL KEG 50L
//    13,0611"). Cada preço novo virava um nome novo (17 vínculos manuais só disso; Norte e Nova
//    América com o barril em 5 nomes). A importação do XML corta o preço (_nfLimparDesc) e o
//    vínculo de sempre ("…KEG 50L" → BARRIL CHOPP BRAHMA) pega.
// 2. Acento/espaço: PIMENTAO × PIMENTÃO VERDE (Bangu, Campo Grande), 3 grafias de ABÓBORA
//    SERGIPANA, TOMATE  CARMEM com espaço duplo. Ao gravar a entrada (manual ou XML) fica a
//    grafia que já existe: a do cadastro, senão a mais lançada NESTA loja (_nomeCanonicoInsumo).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const PRECO = 'CHOPP BRAHMA CLARO BARRIL KEG 50L          13,0611';
const xml = (itens) => `<?xml version="1.0" encoding="UTF-8"?><nfeProc><NFe><infNFe><ide><nNF>4455667</nNF><dhEmi>2026-12-01T10:00:00-03:00</dhEmi></ide>
<emit><xNome>AMBEV S.A.</xNome></emit>${itens.map((x, i) => `<det nItem="${i + 1}"><prod><xProd>${x}</xProd><qCom>2.0000</qCom><uCom>UN</uCom><vUnCom>650.00</vUnCom></prod></det>`).join('')}
<cobr><dup><dVenc>2026-12-20</dVenc></dup></cobr></infNFe></NFe></nfeProc>`;

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-02T10:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof abrirImportXMLNF === 'function' && typeof addEntrada === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }
  await page.evaluate(() => {
    loja = 'BANGU'; usuarioAtual = { nome: 'Neto', cargo: 'gerente', loja }; abasPermitidas = null;
    semana = getMonday(new Date());
    _entregasVencidasAtivas = []; _notaFiscalPendenciasAtivas = []; _barrisSemPendente = false;
    autoSave = () => {}; _atualizarTravaNotaFiscal = async () => {}; _sugerirEntregaCarne = () => {}; _syncUlPedidoAposNota = () => {};
    sbRequest = async () => []; sbPushMasterConfig = () => {}; confirm = () => true;
  });

  // ── Funções puras ──
  const p = await page.evaluate(() => typeof _nfLimparDesc !== 'function' ? {} : ({
    chopp: _nfLimparDesc('CHOPP BRAHMA CLARO BARRIL KEG 50L          13,0611'),
    chopp2: _nfLimparDesc('CHOPP BRAHMA CLARO BARRIL KEG 50L  12,66  '),
    melado: _nfLimparDesc('MELADO DE CANA 1,400LT'),
    knorr: _nfLimparDesc('CALDO DE CARNE KNORR 1,01K N.FORM'),
    umEspaco: _nfLimparDesc('OLEO MISTO BB 5,01'),
    semPreco: _nfLimparDesc('  GUARANA CHP ANTARCTICA LATA 350ML  '),
  }));
  check('preço no fim do nome do chopp sai', p.chopp === 'CHOPP BRAHMA CLARO BARRIL KEG 50L' && p.chopp2 === 'CHOPP BRAHMA CLARO BARRIL KEG 50L', p);
  check('número que é do produto fica (MELADO 1,400LT, KNORR 1,01K, "BB 5,01" com 1 espaço)',
    p.melado === 'MELADO DE CANA 1,400LT' && p.knorr === 'CALDO DE CARNE KNORR 1,01K N.FORM' && p.umEspaco === 'OLEO MISTO BB 5,01', p);
  check('nome sem preço só perde os espaços das pontas', p.semPreco === 'GUARANA CHP ANTARCTICA LATA 350ML', p);

  // ── XML do chopp: entra pelo vínculo de sempre ──
  await page.evaluate(() => {
    entradasAll = {}; estIniAll = {};
    nfMapeamentos = { 'CHOPP BRAHMA CLARO BARRIL KEG 50L': 'BARRIL CHOPP BRAHMA' };
    entradasAll['BANGU|2026-11-23'] = [
      { id: '1', insumo: 'ZZ XPTO CACA', qtd: 1, custoUnit: 1 }, { id: '2', insumo: 'ZZ XPTO CACA', qtd: 1, custoUnit: 1 },
      { id: '3', insumo: 'ZZ XPTÓ CAÇA', qtd: 1, custoUnit: 1 }];
    entradasAll['CAXIAS|2026-11-23'] = Array.from({ length: 5 }, (_, i) => ({ id: 'c' + i, insumo: 'ZZ CEBOLINHA ÇÃO', qtd: 1, custoUnit: 1 }));
  });
  const importar = async (itens) => {
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => abrirImportXMLNF())]);
    await fc.setFiles({ name: 'nota.xml', mimeType: 'text/xml', buffer: Buffer.from(xml(itens), 'latin1') });
    await page.waitForSelector('#modalMatchNF', { timeout: 10000 });
    return page.evaluate(() => document.getElementById('modalMatchNF').innerText);
  };
  let txt = await importar([PRECO, 'ZZ XPTÓ ÇAÇÁ']);
  check('modal mostra o nome da nota sem o preço', txt.includes('CHOPP BRAHMA CLARO BARRIL KEG 50L') && !/13,0611/.test(txt), txt.slice(0, 400));
  check('…e a linha do chopp já vem vinculada ao BARRIL CHOPP BRAHMA', /BARRIL CHOPP BRAHMA/.test(txt), txt.slice(0, 400));
  const g = await page.evaluate(() => {
    document.querySelectorAll('#modalMatchNF input[id^=nfChk_]').forEach(c => { c.checked = true; });
    confirmarMatchNF();
    const k = Object.keys(entradasAll).find(x => x.startsWith('BANGU|2026-11-30'));
    return (entradasAll[k] || []).map(e => ({ insumo: e.insumo, nfDesc: e.nfDesc }));
  });
  check('chopp gravado como BARRIL CHOPP BRAHMA, com o nome da nota sem o preço',
    g.some(e => e.insumo === 'BARRIL CHOPP BRAHMA' && e.nfDesc === 'CHOPP BRAHMA CLARO BARRIL KEG 50L'), g);
  // (nome sem item no catálogo: com item, a sugestão do catálogo já leva pro nome cadastrado)
  check('XML "ZZ XPTÓ ÇAÇÁ" (sem vínculo) entra com a grafia mais lançada na Bangu', g.some(e => e.insumo === 'ZZ XPTO CACA') && g.length === 2, g);

  // ── Toucinho (31/12/2026): vem em KG; um ×160 gravado numa loja se espalhou e 2 kg viravam 320 ──
  await page.evaluate(() => { entradasAll = {}; estIniAll = {}; Object.assign(nfMapeamentos, { 'TOUCINHO C PELE TRAD RESF SEM OSSO': 'TOUCINHO FRESCO CX 20 KG', 'AGUA POUSO ALTO GAS': 'AGUA COM GAS' });
    Object.assign(fatoresConversao, { 'TOUCINHO FRESCO CX 20 KG': 160, TOUCINHO: 160, 'AGUA COM GAS': 12 }); });
  await importar(['TOUCINHO C PELE TRAD RESF SEM OSSO', 'AGUA POUSO ALTO GAS']);
  const tc = await page.evaluate(() => {
    document.querySelectorAll('#modalMatchNF input[id^=nfChk_]').forEach(c => { c.checked = true; }); confirmarMatchNF();
    const k = 'BANGU|2026-11-30', a = n => (entradasAll[k] || []).find(e => e.insumo === n) || {}, t = a('TOUCINHO FRESCO CX 20 KG'), g = a('AGUA COM GAS');
    return [t.qtd, t.custoUnit, (estIniAll[k] || {})['TOUCINHO FRESCO CX 20 KG'], g.qtd, getFator('TOUCINHO')];
  });
  check('toucinho entra nos quilos da nota mesmo com ×160 no aparelho; água em caixa continua ×12', JSON.stringify(tc) === '[2,650,2,24,1]', tc);

  // ── Lançamento à mão (addEntrada) ──
  const a = await page.evaluate(() => {
    const cad = _insumosCadastrados().find(n => /[ÁÉÍÓÚÂÊÔÃÕÇ]/.test(n));
    const sem = cad.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const add = n => { addEntrada(n, '2026-12-01', '1', 'FEIRA', 1, 1); const arr = entradasAll[lojaKey()]; return arr[arr.length - 1].insumo; };
    return { cad, deCad: add(sem), duplo: add('Tomate  Carmem'), outraLoja: add('zz cebolinha cao'), novo: add('Coentro Fresco') };
  });
  check('à mão, sem acento: fica a grafia do cadastro (' + a.cad + ')', a.deCad === a.cad, a);
  check('espaço duplo vira um só (TOMATE CARMEM)', a.duplo === 'TOMATE CARMEM', a);
  check('grafia de OUTRA loja não conta (Caxias)', a.outraLoja === 'ZZ CEBOLINHA CAO', a);
  check('nome novo continua como foi digitado (maiúsculo)', a.novo === 'COENTRO FRESCO', a);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
