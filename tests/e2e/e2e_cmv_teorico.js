// Painel › 💰 DRE › 🍽️ CMV teórico (30/11/2026). "Com o lançamento a partir de segunda de tudo,
// vamos ter o CMV teórico e real. Só precisa onde vai aparecer essa visão do consumo por prato."
// Cobra a conta (custo = vendido × ficha/catálogo × fator; teórico sobre o faturamento SÓ dos
// dias lançados; real da DRE pesado pelo faturamento do mês; item sem custo à parte, nunca
// zero escondido) e a tela: período do Painel, Rede e loja, por loja / prato / insumo,
// pendências com correção só pro mestre (grava ficha/catálogo/fator/preço do item).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const CAT = [
  { item_id: 500, produto: 'Massa de pastel', und: 'KG', custo: 20, und_por_caixa: null },
  { item_id: 207, produto: 'Carne de Sol', und: 'KG', custo: 50, und_por_caixa: null },
  { item_id: 16, produto: 'Guaraná cx LT cx c/ 12 unds', und: 'CX', custo: 36, und_por_caixa: 12 },
];
const FICHAS = [
  { num: 13, nome: 'PASTEL DE CUPIM', tipo: 'prato', status: 'confirmada', cardapio: [], ingredientes: [{ insumo: 'MASSA', qtd: 0.1, und: 'KG', custo_caderno: 1 }] },
  { num: 78, nome: 'CARNE DE SOL DO GIGANTE - 2 PESSOAS', tipo: 'prato', status: 'confirmada', cardapio: [], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.4, und: 'KG', custo_caderno: 16 }, { insumo: 'MASSA', qtd: 0.05, und: 'KG', custo_caderno: 1 }] },
  { num: 164, nome: 'FICHA ARROZ', tipo: 'producao', status: 'confirmada', rendimento: 5, cardapio: [], ingredientes: [] },
];
const VINC = [{ insumo: 'MASSA', tipo: 'catalogo', item_id: 500, fator: 1, status: 'auto' }, { insumo: 'CARNE DE SOL', tipo: 'catalogo', item_id: 207, fator: 1, status: 'auto' }];
const CAD = [
  { id: 'p_cs2', grupo: 'prato', nome: 'CARNE DE SOL GIG P2', gramas: { carne_sol: 400 }, ativo: true, ficha_num: 78, custo_fator: 1, preco: 136.99 },
  { id: 'card2_pastel_de_cupim', grupo: 'cardapio', categoria: 'PASTÉIS', nome: 'PASTEL DE CUPIM', gramas: {}, ativo: true, ficha_num: 13, custo_fator: 1, preco: 15.99, desde: '2026-11-30' },
  { id: 'card2_arroz_branco', grupo: 'cardapio', categoria: 'GUARNIÇÕES', nome: 'ARROZ BRANCO', gramas: {}, ativo: true, ficha_num: 164, custo_fator: null, preco: 15.99, custo_obs: 'sem custo: falta a porção', desde: '2026-11-30' },
  { id: 'beb_guarana', grupo: 'bebida', categoria: 'BEBIDAS', nome: 'GUARANÁ ANTARCTICA LATA', gramas: {}, ativo: true, custo_item_id: 16, custo_fator: 1, preco: 8.99, desde: '2026-11-30' },
];
// pastel: 0,1 kg × R$ 20 = R$ 2 · carne de sol P2: 0,4 × 50 + 0,05 × 20 = R$ 21 · guaraná: 36 ÷ 12 = R$ 3 · arroz: sem custo.
const DIARIO = [
  { loja: 'BANGU', data: '2026-11-30', itens: { p_cs2: { q: 2, grupo: 'prato' }, card2_pastel_de_cupim: { q: 10, grupo: 'cardapio' }, beb_guarana: { q: 5, grupo: 'bebida' }, card2_arroz_branco: { q: 4, grupo: 'cardapio' } } },
  { loja: 'BANGU', data: '2026-12-01', itens: { card2_pastel_de_cupim: { q: 5, grupo: 'cardapio' } } },
  { loja: 'CAXIAS', data: '2026-11-30', itens: { beb_guarana: { q: 10, grupo: 'bebida' } } },
  { loja: 'BANGU', data: '2026-11-29', itens: { p_cs2: { q: 50, grupo: 'prato' } } },   // antes do início: não entra
];
// Bangu: 30/11 = 2×21 + 10×2 + 5×3 = 77 · 01/12 = 10 → 87, sobre 300 + 200 (02/12 sem lançamento não conta).
const CHK = [
  { loja: 'Bangu', data_operacao: '2026-11-30', venda_salao: 250, venda_delivery: 50 }, { loja: 'Bangu', data_operacao: '2026-12-01', venda_salao: 200, venda_delivery: 0 },
  { loja: 'Bangu', data_operacao: '2026-12-02', venda_salao: 9999, venda_delivery: 0 }, { loja: 'Caxias', data_operacao: '2026-11-30', venda_salao: 300, venda_delivery: 0 },
  { loja: 'Bangu', data_operacao: '2026-11-10', venda_salao: 9700, venda_delivery: 0 },
];
const DRE = { pct: {}, real: { 'BANGU|2026-11': { cmv_pct: 31 } } };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (mestre) => {
    const ctx = await browser.newContext({ viewport: { width: 380, height: 900 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-02T15:00:00');
    const patches = [];
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (q.method() === 'PATCH' && /gn_vendidos_itens/.test(u)) { patches.push({ u, b: JSON.parse(q.postData()) }); return r.fulfill({ status: 204, body: '' }); }
      if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
      if (/gn_fichas_vinculos/.test(u)) return j(VINC);
      if (/gn_catalogo/.test(u)) return j(CAT);
      if (/gn_vendidos_itens/.test(u)) return j(CAD);
      if (/gn_vendidos_diario/.test(u)) { const de = (u.match(/data=gte\.([\d-]+)/) || [])[1], ate = (u.match(/data=lte\.([\d-]+)/) || [])[1]; return j(DIARIO.filter(x => (!de || x.data >= de) && (!ate || x.data <= ate))); }
      if (/checklist_diario/.test(u) && /cmvteo|venda_delivery/.test(u)) { const de = (u.match(/data_operacao=gte\.([\d-]+)/) || [])[1], ate = (u.match(/data_operacao=lte\.([\d-]+)/) || [])[1]; return j(CHK.filter(x => (!de || x.data_operacao >= de) && (!ate || x.data_operacao <= ate))); }
      if (/gn_lojas\?loja=eq\.DRE_CONFIG/.test(u)) return j([{ all_data: DRE }]);
      return j([]);
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    if (!(await page.evaluate(() => !!window.gnCmvTeorico && DASH_GRUPOS.some(g => g.abas.some(a => a[0] === 'cmvteo'))))) return { ctx, falta: true };
    await page.evaluate((mestre) => {
      session = { id: 1, nome: mestre ? 'Tiago' : 'Renata', cargo: mestre ? 'mestre' : 'supervisor', loja: 'GERAL', permissoes: { master: mestre } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _dashPer = 'sem'; _dashWoff = 0; _setDashTab('cmvteo');
    }, mestre);
    await page.waitForFunction(() => { const n = document.getElementById('cmvteo-painel'); return n && /CMV teórico ×/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
    return { ctx, page, erros, patches };
  };
  const txt = p => p.evaluate(() => document.getElementById('cmvteo-painel').innerText.replace(/\s+/g, ' '));
  const a = await abrir(true);
  if (a.falta) { console.log('FALHOU: a aba CMV teórico não existe neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }

  // 1. A conta, direto.
  const k = await a.page.evaluate(async ({ CAD, DIARIO, CHK }) => {
    const d = await gnFichas.carregar();
    const fatDia = {}; CHK.forEach(r => { const u = { Bangu: 'BANGU', Caxias: 'CAXIAS' }[r.loja]; (fatDia[u] = fatDia[u] || {})[r.data_operacao] = r.venda_salao + r.venda_delivery; });
    const sem = gnCmvTeorico.calcular({ cad: CAD, rows: DIARIO, d, lojas: ['BANGU', 'CAXIAS', 'CAMPO GRANDE'], ini: '2026-11-30', fim: '2026-12-06', fatDia, real: {}, mesesInteiros: false });
    const mes = gnCmvTeorico.calcular({ cad: CAD, rows: DIARIO, d, lojas: ['BANGU'], ini: '2026-11-01', fim: '2026-11-30', fatDia, real: { BANGU: { '2026-11': 31 } }, mesesInteiros: true });
    const r2 = x => x == null ? null : Math.round(x * 100) / 100;
    return { b: sem.porLoja.BANGU, c: sem.porLoja.CAXIAS, cg: sem.porLoja['CAMPO GRANDE'], rede: sem.rede, pr: sem.pratos.map(p => [p.id, p.qtd, r2(p.unit), r2(p.custo)]), ins: sem.insumos.map(i => [i.insumo, r2(i.qtd), r2(i.custo)]),
      pend: sem.pend.map(x => [x.c.id, x.semCusto, x.vendido]), mes: { teo: r2(mes.porLoja.BANGU.teo), real: r2(mes.porLoja.BANGU.real), dif: r2(mes.porLoja.BANGU.dif), dias: mes.porLoja.BANGU.nDias } };
  }, { CAD, DIARIO, CHK });
  check('custo por item (do maior custo total pro menor): guaraná do catálogo (caixa ÷ 12) R$ 3; carne de sol P2 pela ficha R$ 21; pastel R$ 2; arroz sem custo', JSON.stringify(k.pr) === JSON.stringify([['beb_guarana', 15, 3, 45], ['p_cs2', 2, 21, 42], ['card2_pastel_de_cupim', 15, 2, 30], ['card2_arroz_branco', 4, null, 0]]), k.pr);
  check('Bangu: custo R$ 87 (antes de 30/11 não entra) sobre R$ 500 dos dias lançados (02/12 sem lançamento fica fora) = 17,4%', Math.round(k.b.custo * 100) / 100 === 87 && k.b.fat === 500 && Math.abs(k.b.teo - 17.4) < 0.001 && k.b.nDias === 2, k.b);
  check('item sem custo não vira zero escondido: 4 arroz vendidos contam à parte', k.b.semCustoQtd === 4 && k.pend.some(p => p[0] === 'card2_arroz_branco' && p[1] && p[2] === 4), { b: k.b.semCustoQtd, pend: k.pend });
  check('rede: Bangu + Caxias (R$ 117 sobre R$ 800); loja sem lançamento não pesa', Math.round(k.rede.custo) === 117 && k.rede.fat === 800 && k.cg.nDias === 0 && k.rede.lojasCom === 2, k.rede);
  check('consumo por insumo: massa 1,6 kg (15 pastéis × 0,1 + 2 × 0,05), carne de sol 0,8 kg, guaraná 15 un', JSON.stringify(k.ins) === JSON.stringify([['Guaraná cx LT cx c/ 12 unds', 15, 45], ['CARNE DE SOL', 0.8, 40], ['MASSA', 1.6, 32]]), k.ins);
  const zero = await a.page.evaluate(async () => { const d = await gnFichas.carregar(); return gnCmvTeorico.custoItem({ id: 'x', ficha_num: 164, custo_fator: 1 }, d); });
  check('ficha com custo zero (no caderno vinha #DIV/0!) é "sem custo", não prato de graça', zero === null, zero);
  check('semana: o real não sai (fecha no mês)', k.b.real === null && k.rede.real === null);
  check('mês de novembro: teórico de Bangu 25,67% (só 30/11, R$ 77 ÷ R$ 300) contra real 31% da DRE → +5,33 pp', k.mes.teo === 25.67 && k.mes.real === 31 && k.mes.dif === 5.33 && k.mes.dias === 1, k.mes);

  // 2. A tela (semana de 30/11, período do Painel).
  const t1 = await txt(a.page);
  check('aba no grupo DRE ao lado de DRE e Fichas (Custo e CMV e Estoque depois)', await a.page.evaluate(() => JSON.stringify(_dashGrupoDe('cmvteo').abas.map(x => x[0]))) === '["dre","fichas","cmvteo","custo","estoque"]');
  check('o Painel mostra o seletor de período (Dia/Semana/Mês…) nessa aba', await a.page.evaluate(() => !!document.querySelector('#dash-section .period-row')));
  check('KPIs da rede: custo R$ 117 · teórico 14,6% · real fecha no mês', /R\$ 117/.test(t1) && /14,6%/.test(t1) && /fecha no mês/.test(t1), t1.slice(0, 500));
  check('avisa os dias sem lançamento e os vendidos sem custo', /dias? sem lançamento/.test(t1) && /4 unidades vendidas sem custo/.test(t1), t1.slice(0, 800));
  check('no celular (380 px) a página não rola pro lado (as tabelas rolam dentro delas)', await a.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  await a.page.click('[data-cmv-vista="lojas"]');
  const tl = await txt(a.page);
  check('por loja: Bangu 2/2 dias, 17,4%; Caxias 1/2 (só os dias que já deviam estar lançados)', /Bangu 2\/2 R\$ 87 17,4%/.test(tl) && /Caxias 1\/2 R\$ 30 10,0%/.test(tl), tl.slice(0, 900));
  await a.page.click('[data-cmv-vista="pratos"]');
  const tp = await txt(a.page);
  check('por prato: do maior custo pro menor, com o CMV do item (guaraná 3 ÷ 8,99 = 33,4%)', tp.indexOf('GUARANÁ') < tp.indexOf('CARNE DE SOL GIG') && tp.indexOf('CARNE DE SOL GIG') < tp.indexOf('PASTEL DE CUPIM') && /33,4%/.test(tp) && /ARROZ BRANCO sem custo/.test(tp), tp.slice(0, 900));
  await a.page.click('[data-cmv-escopo="BANGU"]');
  const tb = await txt(a.page);
  check('escolhendo Bangu: os números são só dela (R$ 87 · 17,4%)', /R\$ 87/.test(tb) && /17,4%/.test(tb) && !/Por loja/.test(tb), tb.slice(0, 600));
  await a.page.click('[data-cmv-escopo="REDE"]');
  await a.page.click('[data-cmv-vista="insumos"]');
  const ti = await txt(a.page);
  check('consumo por insumo na tela: massa 1,6 kg', /MASSA 1,6 kg R\$ 32/.test(ti), ti.slice(0, 700));
  await a.page.click('[data-cmv-vista="pend"]');
  check('pendências: o mestre vê os campos pra corrigir', await a.page.evaluate(() => !!document.querySelector('.cmv-pend[data-id="card2_arroz_branco"] [data-cmv-salvar]')));
  await a.page.fill('.cmv-pend[data-id="card2_arroz_branco"] .cmv-x', '0,04');
  await a.page.click('.cmv-pend[data-id="card2_arroz_branco"] [data-cmv-salvar]');
  for (let i = 0; i < 50 && !a.patches.length; i++) await a.page.waitForTimeout(100);
  const pt = a.patches[0] || {};
  check('salvar grava ficha 164 × fator 0,04 no item (e limpa a pendência)', /id=eq\.card2_arroz_branco/.test(pt.u || '') && pt.b && pt.b.ficha_num === 164 && pt.b.custo_fator === 0.04 && pt.b.custo_obs === null && pt.b.atualizado_por === 'Tiago', pt);
  // Mês de novembro pelo seletor do Painel: o real aparece.
  await a.page.evaluate(() => { _dashPer = 'mes'; _dashMoff = -1; renderDashboard(); });
  await a.page.waitForFunction(() => { const n = document.getElementById('cmvteo-painel'); return n && /DRE ·/.test(n.innerText); }, null, { timeout: 10000 }).catch(() => {});
  const tm = await txt(a.page);
  check('mudando o período do Painel pra novembro: real da DRE aparece (Bangu 31%, Caxias sem DRE → rede sem real)', /falta lançar na DRE/.test(tm) || /31,0%/.test(tm), tm.slice(0, 600));
  check('nenhum erro de JavaScript (mestre)', a.erros.length === 0, a.erros);
  await a.ctx.close();

  const s = await abrir(false);
  await s.page.click('[data-cmv-vista="pend"]');
  check('quem não é mestre vê as pendências, mas sem os campos de correção', await s.page.evaluate(() => !!document.querySelector('.cmv-pend') && !document.querySelector('[data-cmv-salvar]')));
  check('nenhum erro de JavaScript (supervisor)', s.erros.length === 0, s.erros);
  await s.ctx.close();
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
