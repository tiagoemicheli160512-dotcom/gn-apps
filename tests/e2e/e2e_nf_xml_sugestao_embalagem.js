// Sugestão do item pelo nome da nota (XML/NF, Lojas › Entradas) olha a embalagem (20/12/2026).
// "REFRI GUARANA LT 350ML CX C/12" sugeria GUARANA 2L: o _nfTokens joga fora LT/350ML/CX e
// sobrava só GUARANA. Agora LT sozinho é LATA, e lata × garrafa de 1 L+ ou volume diferente em
// mais de 30% não casam (_nfSimilarItem). Peso não entra (nota = pacote, catálogo = caixa).
// Conferido contra os 331 vínculos manuais (MASTER_CONFIG.nfMapeamentos): 3 erradas somem, 2
// viram a certa, 1 certa fica sem sugestão (melado 1,4 L × 1 L) — detalhe no CLAUDE.md.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const ITENS = [
  { nome: 'GUARANA 2L', produto: 'GUARANÁ 2L CX C/ 6 UNDS', cid: 1 },
  { nome: 'GUARANA 3L', produto: 'GUARANÁ 3L CX C/ 4 UNDS', cid: 2 },
  { nome: 'GUARANA ANTARCTICA LATA', produto: 'GUARANÁ CX LT CX C/ 12 UNDS', cid: 3 },
  { nome: 'AGUA TONICA LATA', produto: 'AGUA TONICA CX C/ 12 UND', cid: 4 },
  { nome: 'COCA-COLA LATA', produto: 'COCA COLA LT 350ML CX C/ 12 UNDS', cid: 5 },
  { nome: 'COCA COLA 2L', produto: 'COCA COLA 2L CX C/ 6 UNDS', cid: 6 },
  { nome: 'STELLA ARTOIS 550ML', produto: 'STELLA ARTOIS 550ML CX C/ 12', cid: 7 },
  { nome: 'ARROZ BRANCO TIPO 1 FARDO C/ 30 KG', produto: 'ARROZ BRANCO TIPO 1 FARDO C/ 30 KG', cid: 8 },
];
// [descrição da nota, item esperado (null = nenhuma sugestão), item que NÃO pode aparecer]
const CASOS = [
  ['REFRI GUARANA LT 350ML CX C/12', 'GUARANA ANTARCTICA LATA', 'GUARANA 2L'],
  ['GUARANA CHP ANTARCTICA LATA 350ML SH C/12 NPAL', 'GUARANA ANTARCTICA LATA', 'GUARANA 2L'],
  ['AGUA TONICA LATA 350ML', 'AGUA TONICA LATA', null],
  ['COCA COLA LATA 350ML CX 12UN', 'COCA-COLA LATA', 'COCA COLA 2L'],
  ['COCA COLA PET 2L CX C/6', 'COCA COLA 2L', 'COCA-COLA LATA'],
  // Só GUARANA em comum com "GUARANA 3L": fica sem sugestão (antes sugeria a LATA). Um bônus por
  // volume igual foi medido e piorou (COCA ZERO lata passava a sugerir a Coca normal).
  ['GUARANA ANTARCTICA PET 3L', null, 'GUARANA ANTARCTICA LATA'],
  ['STELLA ARTOIS 600 ML', 'STELLA ARTOIS 550ML', null],
  ['ARROZ BRANCO 5KG TIPO 1', 'ARROZ BRANCO TIPO 1 FARDO C/ 30 KG', null],
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof _sugerirItensCatalogo === 'function' && typeof _itensCatalogoLoja === 'function'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }
  const r = await page.evaluate(({ itens, casos }) => {
    _itensCatalogoLoja = () => itens.map(i => Object.assign({}, i));
    const linhas = casos.map(([desc], i) => ({ chave: 'l' + i, desc, qtd: 0, nf: '' }));
    const out = _sugerirItensCatalogo(linhas, {});
    // Pela nota: a única entrega da nota 555 é a lata; a linha da nota é garrafa de 2 L com a mesma
    // quantidade — no máximo "talvez", nunca vínculo automático.
    const pelaNota = _sugerirItensCatalogo([{ chave: 'n', desc: 'GUARANA ANTARCTICA PET 2L', qtd: 6, nf: '555' }], { '555': [{ cid: 3, qtd: 6 }] }).n || null;
    const forn = _nfSimilar('RIO DE JANEIRO REFRESCOS LTDA', 'RIO DE JANEIRO REFRESCOS');
    return { sug: linhas.map(l => out[l.chave] || null), pelaNota, forn };
  }, { itens: ITENS, casos: CASOS });
  CASOS.forEach(([desc, esperado, proibido], i) => {
    const s = r.sug[i], nome = s && s.nome;
    check(`"${desc}" → ${esperado || 'sem sugestão'}`, (nome || null) === esperado, s);
    if (proibido) check(`"${desc}" não sugere ${proibido}`, nome !== proibido, s);
  });
  check('pela nota: garrafa 2L × lata recebida não vira vínculo automático', !r.pelaNota || r.pelaNota.origem !== 'nota', r.pelaNota);
  check('fornecedor continua comparado como antes (_nfSimilar)', Math.abs(r.forn - 0.8571) < 0.01, r.forn);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
