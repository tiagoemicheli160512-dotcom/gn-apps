// Pacote com N peças do peso do nome (10/12/2026). As fichas dos lanches passaram a baixar a
// carne de hambúrguer comprada pronta (CARNE HAMBURGUER 120G (6) = 6 × 120 g), igual ao Boi
// Bumbá. O preço por kg lia só o "120G" e tratava o pacote de R$ 31,90 como 120 g: cada
// hambúrguer de 120 g custava o pacote inteiro no CMV.
// Cobra: preço por kg das duas carnes (pacote ÷ peso total); o que não tem "(N)" logo depois
// do peso, ou não é PCT, segue igual; custo da ficha que usa 1 hambúrguer ≈ 1/6 do pacote.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const CAT = [
  { item_id: 409, produto: 'CARNE HAMBURGUER 120G (6)', und: 'PCT', custo: 31.9, und_por_caixa: null },
  { item_id: 410, produto: 'CARNE HAMBURGUER 40G (12)', und: 'PCT', custo: 31.9, und_por_caixa: null },
  { item_id: 411, produto: 'PÃO HAMBURGUER GRANDE (6)', und: 'PCT', custo: 8, und_por_caixa: null },
  { item_id: 421, produto: 'MOLHO DO GIGANTE 500G', und: 'PT', custo: 7, und_por_caixa: null },
];
const FICHAS = [
  { num: 106, nome: 'CABRA BÃO', tipo: 'prato', status: 'confirmada', motivos: [], cardapio: [{ item: 'CABRA BÃO', preco: 43.99, cat: 'LANCHINHO' }],
    ingredientes: [{ insumo: 'CARNE DE HAMBURGUER 120G PROD', qtd: 1, und: 'Unid', custo_caderno: 5 }], historico: [] },
  { num: 107, nome: 'CABRINHA DA PESTE', tipo: 'prato', status: 'confirmada', motivos: [], cardapio: [{ item: 'CABRINHA DA PESTE', preco: 39.99, cat: 'LANCHINHO' }],
    ingredientes: [{ insumo: 'CARNE DE HAMBURGUER 40G PROD', qtd: 2, und: 'unid', custo_caderno: 5 }], historico: [] },
];
const VINC = [
  { insumo: 'CARNE DE HAMBURGUER 120G PROD', tipo: 'catalogo', item_id: 409, fator: 0.12, status: 'confirmado' },
  { insumo: 'CARNE DE HAMBURGUER 40G PROD', tipo: 'catalogo', item_id: 410, fator: 0.04, status: 'confirmado' },
];
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 360, height: 900 } });
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url(), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
    if (/gn_fichas_vinculos/.test(u)) return j(VINC);
    if (/gn_catalogo/.test(u)) return j(CAT);
    return j([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  const r = await page.evaluate(async (CAT) => {
    const P = x => { const p = gnFichas.precoUnit(x); return p && [Math.round(p.preco * 1000) / 1000, p.base]; };
    const d = await gnFichas.carregar();
    const c = n => Math.round(gnFichas.custoFicha(d, n).total * 100) / 100;
    return {
      carnes: CAT.slice(0, 2).map(P), outros: CAT.slice(2).map(P),
      und: P({ produto: 'BOLINHO 500G (2)', und: 'UND', custo: 10 }),
      longe: P({ produto: 'TORTA 500G CORTADA (8)', und: 'PCT', custo: 40 }),
      um: P({ produto: 'QUEIJO 200G (1)', und: 'PCT', custo: 9 }),
      un: P({ produto: 'PAO 50G (10 UN)', und: 'PCT', custo: 5 }),
      cabra: c(106), cabrinha: c(107),
    };
  }, CAT);
  check('preço por kg do pacote de peças: 120G (6) = R$ 31,90 ÷ 0,72 kg; 40G (12) = ÷ 0,48 kg', JSON.stringify(r.carnes) === JSON.stringify([[44.306, 'kg'], [66.458, 'kg']]), r.carnes);
  check('sem peso no nome segue por pacote; pote de 500 g segue por kg', JSON.stringify(r.outros) === JSON.stringify([[8, 'pct'], [14, 'kg']]), r.outros);
  check('"(N)" só vale em PCT e logo depois do peso; "(1)" não muda nada; "(10 UN)" multiplica', JSON.stringify([r.und, r.longe, r.um, r.un]) === JSON.stringify([[20, 'kg'], [80, 'kg'], [45, 'kg'], [10, 'kg']]), [r.und, r.longe, r.um, r.un]);
  check('Cabra Bão: 1 hambúrguer de 120 g custa 1/6 do pacote (R$ 5,32), não o pacote', r.cabra === 5.32, r.cabra);
  check('Cabrinha da Peste: 2 de 40 g = 2/12 do pacote (R$ 5,32)', r.cabrinha === 5.32, r.cabrinha);
  check('sem erro de JS', erros.length === 0, erros);
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
