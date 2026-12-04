// "Pra dar baixa, é juntar o valor em estoque de todas e dar baixa a cada uma vendida, só pra
//  ter uma noção." (04/12/2026)
// Embalagens de papelão (P R05, M R07, G R06, multiuso R29) são contadas separadas na segunda,
// mas o Estoque › Semana mostra UMA linha com a soma, e cada EMBALAGEM lançada no Vendidos
// baixa 1 dessa soma. Cobra:
//   · uma linha só, com o nome do grupo (nenhuma linha por tamanho);
//   · contagem inicial, entrada, avaria e contagem final somadas;
//   · cada embalagem vendida baixa 1 (o item não tem preço no catálogo — antes ficava
//     "unidade ?" e não calculava);
//   · diferença da semana fechada = contado − teórico, na soma;
//   · ajuste lançado num tamanho entra na linha do grupo;
//   · outros itens não mudam.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || process.env.ARQ || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 600)); };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-04T10:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await page.waitForFunction(() => !!(window.gnEstoque && window.gnEstoque.calcularSemana), null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }

  const r = await page.evaluate(() => {
    const EMB = [[339, 'Embalagem papelão P ( R 05 ) fardo c/ 100 unds'], [340, 'Embalagem papelão M ( R 07 ) fardo com 100 unds'], [341, 'Embalagem papelão G ( R 06 ) fardo c/ 100 unds'], [343, 'Embalagem papelão multiuso G ( hamburguer R 29 ) fardo c/ 100 unds']];
    const conv = EMB.map(([id]) => ({ item_id: id, base: 'un', por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmado' }))
      .concat([{ item_id: 36, base: 'un', por_und_catalogo: 24, por_und_contagem: 1, status: 'confirmado' }]);
    const catPorId = {}, catBase = {}, cat = {};
    EMB.forEach(([id, p]) => { catPorId['u' + id] = { item: id, und: 'UND', upc: 0, regiao: 'RJ' }; catBase[id] = { produto: p, und: 'UND', custo: null, regiao: 'RJ' }; cat[id] = { item_id: id, produto: p, und: 'UND', custo: null }; });
    catPorId.uCoca = { item: 36, und: 'CX', upc: 24, regiao: 'RJ' }; catBase[36] = { produto: 'coca cola KS 290ml cx c/ 24 unds', und: 'CX', custo: 54.57, und_por_caixa: 24, regiao: 'RJ' };
    cat[36] = { item_id: 36, produto: 'coca cola KS 290ml cx c/ 24 unds', und: 'CX', custo: 54.57, und_por_caixa: 24 };
    const cad = [
      { id: 'card2_embalagem', grupo: 'cardapio', nome: 'EMBALAGEM', ativo: true, custo_item_id: 340, custo_fator: 1 },
      { id: 'coca_ks', grupo: 'coca', nome: 'COCA COLA KS 290ML', ativo: true, custo_item_id: 36, custo_fator: 1 },
    ];
    const fd = { fichas: {}, cat, vinc: { 'EMBALAGEM P': { tipo: 'catalogo', item_id: 339, fator: 1, status: 'confirmado' } } };
    const e = {
      loja: { slug: 'bangu', userKey: 'BANGU' }, A: { data: '2026-11-30' }, F: { data: '2026-12-07' }, ate: '2026-12-06',
      conv, catPorId, catBase, catReg: catBase, fd, cad,
      // Segunda 30/11: P 100, M 200, G 50, multiuso 30 = 380.
      contA: [{ catalogo_id: 'u339', atual: 100 }, { catalogo_id: 'u340', atual: 200 }, { catalogo_id: 'u341', atual: 50 }, { catalogo_id: 'u343', atual: 30 }, { catalogo_id: 'uCoca', atual: 48 }],
      // Segunda 07/12: P 60, M 150, G 40, multiuso 20 = 270.
      contF: [{ catalogo_id: 'u339', atual: 60 }, { catalogo_id: 'u340', atual: 150 }, { catalogo_id: 'u341', atual: 40 }, { catalogo_id: 'u343', atual: 20 }, { catalogo_id: 'uCoca', atual: 30 }],
      // Entrada: fardo de 100 da G.
      rec: [{ catalogo_id: 'u341', qtd: 100, ts: '2026-12-02T15:00:00Z' }], pend: [],
      // Vendidos: 120 + 85 embalagens = 205; 18 coca KS.
      vend: [{ data: '2026-12-01', itens: { card2_embalagem: { q: 120 }, coca_ks: { q: 10 } } }, { data: '2026-12-03', itens: { card2_embalagem: { q: 85 }, coca_ks: { q: 8 } } }],
      // Avaria: 4 da P.
      avarias: [{ ts: '2026-12-02T18:00:00Z', qtd: 4, insumo: 'EMBALAGEM P' }], transf: [],
      // Ajuste autorizado na multiuso: +2.
      ajustes: [{ id: 'aj1', item_id: 343, qtd: 2, motivo: 'contagem refeita', autorizado_por: 'Tiago', criado_em: '2026-12-05T12:00:00Z' }],
      rod: [],
    };
    const res = window.gnEstoque.calcularSemana(e);
    return res.itens.map(i => ({ id: i.item_id, produto: i.produto, ini: i.ini, ent: i.ent, av: i.av, aj: i.aj, cons: i.cons, teo: i.teo, fim: i.fim, dif: i.dif, calculado: i.calculado, coberto: i.coberto, motivos: i.motivos, ajustes: (i.ajustes || []).length }));
  });

  const emb = r.filter(i => /embalag/i.test(i.produto));
  const L = emb[0] || {};
  check('uma linha só pras embalagens (nenhuma por tamanho)', emb.length === 1 && ![339, 341, 343].some(id => r.some(i => i.id === id)), JSON.stringify(r.map(i => [i.id, i.produto])));
  check('a linha diz que é a soma dos tamanhos', /P R05.*M R07.*G R06.*multiuso R29.*somadas/.test(L.produto || ''), L.produto);
  check('contagem inicial somada: 100 + 200 + 50 + 30 = 380', L.ini === 380, JSON.stringify(L));
  check('entrada do fardo de G entra na soma (100)', L.ent === 100, JSON.stringify(L));
  check('avaria da P entra na soma (4)', L.av === 4, JSON.stringify(L));
  check('ajuste lançado na multiuso entra na linha do grupo (+2)', L.aj === 2 && L.ajustes === 1, JSON.stringify(L));
  check('cada embalagem vendida baixa 1: 120 + 85 = 205', L.cons === 205, JSON.stringify(L));
  check('fica calculada (sem preço no catálogo não trava mais por "unidade ?")', L.calculado === true && L.coberto === true && !Object.keys(L.motivos || {}).length, JSON.stringify(L));
  // Teórico: 380 + 100 − 4 + 2 − 205 = 273. Contado: 60 + 150 + 40 + 20 = 270. Diferença −3.
  check('teórico 380 + 100 − 4 + 2 − 205 = 273', L.teo === 273, JSON.stringify(L));
  check('semana fechada: contado 270 (soma da segunda) e diferença −3', L.fim === 270 && L.dif === -3, JSON.stringify(L));
  const coca = r.filter(i => i.id === 36)[0] || {};
  check('outros itens seguem iguais (coca KS: 48 − 18 = 30, diferença 0)', coca.ini === 48 && coca.cons === 18 && coca.fim === 30 && coca.dif === 0, JSON.stringify(coca));

  check('nenhum erro de JavaScript', !erros.length, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
