// Painel › Estoque › 🧾 Entrega × Nota (24/12/2026): peso confirmado na Entrega contra o peso da
// mesma nota nas Entradas, nas 5 compradas em KG. Só leitura. Casos reais de dez/2026.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

const CAT = [
  { id: 'u-sol', item_id: 207, origem_item_id: null, produto: 'Carne de Sol', und: 'KG', regiao: 'RJ', custo: 46, ativo: true },
  { id: 'u-pic', item_id: 392, origem_item_id: null, produto: 'Picanha', und: 'KG', regiao: 'RJ', custo: 80, ativo: true },
  { id: 'u-coa', item_id: 202, origem_item_id: null, produto: 'Queijo coalho', und: 'KG', regiao: 'RJ', custo: 33, ativo: true },
];
const rec = (id, loja, cat, q, v, qp, vp, nf, em) => ({ id, qtd_recebida: q, valor_recebido: v, validado_em: em, nota_numero: nf, gn_provisoes: { loja_slug: loja, catalogo_id: cat, qtd_prevista: qp, valor_previsto: vp, parcial_origem: null } });
const REC = [
  rec(1, 'norte_shopping', 'u-sol', 320, 4599, 100, 4599, '3702971', '2026-12-16T19:52:00Z'),
  rec(2, 'norte_shopping', 'u-sol', 220.4, 10252.18, 100, 4599, '3702971', '2026-12-21T19:37:00Z'),
  rec(3, 'bangu', 'u-sol', 199.301, 4633.75, 100, 4599, '3706846', '2026-12-22T23:08:45Z'),
  rec(4, 'bangu', 'u-sol', 199.301, 4599, 100, 4599, '3706846', '2026-12-22T23:08:58Z'),
  rec(5, 'bangu', 'u-pic', 100.89, 8061.11, 100, 7999, '3703431', '2026-12-16T17:00:00Z'),      // número trocado: a nota é 1249381
  rec(6, 'caxias', 'u-sol', 221.5, 10087.43, 200, 9198, '3697629', '2026-12-16T18:00:00Z'),        // duas notas, digitou uma
  rec(7, 'pedreira', 'u-coa', 80, 2640, 80, 2640, '7100', '2026-12-22T20:00:00Z'),                 // peso redondo
  rec(8, 'pedreira', 'u-sol', 100, 4599, 100, 4599, '3706920', '2026-12-22T14:00:00Z'),            // sem nota lançada, normal
  rec(9, 'boulevard', 'u-sol', 55.833, 2596.23, 60, 2759.4, '3703194', '2026-12-16T20:00:00Z'),
];
const ENT = {
  'NORTE SHOPPING': [['COXAO MOLE RESF', 96.945, '3702971', '2026-12-16']],
  BANGU: [['PICANHA MATURATA / PICANHA DO CHEFF', 100.89, '1249381', '2026-12-15'], ['SORVETE DE QUEIJO COALHO 10L', 1, '17837', '2026-12-16']],
  CAXIAS: [['COXAO MOLE RESF', 173.924, '3697629', '2026-12-16'], ['COXAO MOLE RESF', 47.578, '10793904', '2026-12-15']],
  PEDREIRA: [['QUEIJO COALHO', 93.8, '7100', '2026-12-22']],
  BOULEVARD: [['CARNE DE SOL', 55.9, '3703194', '2026-12-16']],
};

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 360, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-24T10:00:00');
  const escritas = []; let quebrar = false;
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), u = decodeURIComponent(q.url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/gn_entrega_preco_ref/.test(u)) return j({ 'u-sol': [43, 190], 'u-pic': [77, 160], 'u-coa': [35.5, 170] });
    if (/rpc\/gn_estoque_entradas_lojas/.test(u) && q.method() === 'POST') {
      const l = JSON.parse(q.postData()).p_loja;
      if (quebrar && l === 'NORTE SHOPPING') return r.fulfill({ status: 500, body: '{}' });
      return j((ENT[l] || []).map((e, i) => ({ id: l + i, insumo: e[0], qtd: e[1], fator: null, nf: e[2], data_nf: e[3] })));
    }
    if (q.method() !== 'GET' && !/rpc\//.test(u)) escritas.push(q.method() + ' ' + u);
    if (/offset=([1-9])/.test(u)) return j([]);
    if (/gn_recebimentos/.test(u) && /nota_numero/.test(u)) return j(REC);
    if (/gn_catalogo/.test(u)) return j(CAT);
    if (/gn_estoque_conversao/.test(u)) return j([{ item_id: 207, base: 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'auto' }]);
    return j([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnEntregaPeso; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) { console.log('FALHOU: Home não carregou (ou falta o código novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } } }

  // Regra pura.
  const P = await page.evaluate(() => { const G = window.gnEntregaPeso; return {
    nomes: ['COXAO MOLE RESF', 'CAMARÃO SEM CABEÇA 61/70', 'QUEIJO COALHO', 'PICANHA MATU. DE SOL PROD', 'SORVETE DE QUEIJO COALHO 10L', 'XIQUE DE CAMARÃO 200G', 'CAMARAO SUJO', 'COALHO DE JAQUETA (5 UNDI)'].map(G.itemDaNota),
    semRef: G.pesoValor(100, 4599, []), perto: G.pesoValor(100, 4599, [43]), umaBate: G.pesoValor(20, 862, [33, 43]), longe: !!G.pesoValor(320, 4599, [43, 45.99]),
    tk: G.tokens('1249482,3701153').concat(G.tokens('2.956.666'), G.tokens('12')) }; });
  check('nome da nota → item (sorvete, xique e camarão sujo ficam fora)', JSON.stringify(P.nomes) === '[207,237,202,392,null,null,null,null]', P.nomes);
  check('peso × valor: sem referência não avisa; basta bater com uma', P.semRef === null && P.perto === null && P.umaBate === null && P.longe, P);
  check('número da nota igual ao dos outros lugares', JSON.stringify(P.tk) === '["1249482","3701153","2956666"]', P.tk);

  await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _setDashTab('estoque');
  });
  await page.waitForSelector('[data-est-vista="peso"]', { timeout: 20000 });
  await page.click('[data-est-vista="peso"]');
  await page.waitForSelector('.enp-resto', { timeout: 15000 });
  const ler = () => page.evaluate(() => ({ itens: [...document.querySelectorAll('.enp-item')].map(n => n.dataset.sit + '|' + n.dataset.loja + '|' + n.innerText.replace(/\s+/g, ' ')), resto: (document.querySelector('.enp-resto') || {}).innerText || '', tudo: document.querySelector('.est-peso').innerText }));
  let L = await ler();
  check('Norte: 443,5 kg a mais, com a conta e o valor', /^diferente\|norte_shopping/.test(L.itens[0]) && /443,5 kg a mais/.test(L.itens[0]) && /320 kg \+ 220,4 kg × Nota 96,9 kg/.test(L.itens[0]) && /R\$ 19\.069/.test(L.itens[0]), L.itens);
  check('Pedreira: peso redondo aparece como a menos', L.itens.some(t => /^diferente\|pedreira/.test(t) && /13,8 kg a menos/.test(t)), L.itens);
  check('Bangu: estranho antes de a nota ser lançada, com o motivo', L.itens.some(t => /^so_entrega\|bangu/.test(t) && /Conferir a nota de papel/.test(t) && /já tinha 199,3 kg/.test(t)), L.itens);
  check('só esses três: número trocado e duas notas fecham pelo peso', L.itens.length === 3, L.itens);
  check('resto resumido: 3 batendo, 1 sem nota lançada', /3 batendo/.test(L.resto) && /mesmo número \(1\): Pedreira 1/.test(L.resto), L.resto);
  check('cabe em 360 px', await page.evaluate(() => { const n = document.querySelector('.est-peso'); return n.scrollWidth <= n.clientWidth + 1; }));

  // Falha numa loja: fica fora e a tela diz qual.
  quebrar = true; await page.click('[data-enp-dias="30"]');
  await page.waitForFunction(() => /Não deu pra ler as notas/.test(document.querySelector('.est-peso').innerText), null, { timeout: 15000 });
  L = await ler();
  check('loja que falhou é avisada e não vira erro falso', /Norte Shopping/.test(L.tudo) && !L.itens.some(t => /norte_shopping/.test(t)), L);
  check('nada foi gravado', escritas.length === 0, escritas);
  check('sem erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
