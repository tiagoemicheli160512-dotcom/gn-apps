// Painel › 💰 DRE › 🏷️ Custo e CMV (04/12/2026). "Pelo valor que pagamos no produto atualmente,
// que puxamos direto do cadastro do catálogo, um relatório do custo dos pratos e bebidas, com
// indicação de piores e melhores" — "poderia ter esse painel no Painel de Gestão".
// Cobra: custo de hoje (ficha × catálogo × fator; revenda pelo catálogo) ÷ preço = CMV do item;
// grupos Pratos / Drinks e sucos / Revenda pesados pelo que vendeu no período (Maglia e dia
// antes de 30/11 fora); ordem pior/melhor/R$ acima do ideal; destaques; sem preço, sem custo
// e cortesia à parte (nunca zero escondido); custo muda com o catálogo; cabe em 380 px.
// E o CMV teórico passa a cobrar o preço que falta nas Pendências.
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
  { num: 78, nome: 'CARNE DE SOL P2', tipo: 'prato', status: 'confirmada', cardapio: [], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.4, und: 'KG', custo_caderno: 16 }, { insumo: 'MASSA', qtd: 0.05, und: 'KG', custo_caderno: 1 }] },
  { num: 79, nome: 'PRATO CARO', tipo: 'prato', status: 'confirmada', cardapio: [], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.4, und: 'KG', custo_caderno: 1 }] },
  { num: 80, nome: 'PRATO PARCIAL', tipo: 'prato', status: 'confirmada', cardapio: [], ingredientes: [{ insumo: 'TEMPERO ANTIGO', qtd: 1, und: 'UNID', custo_caderno: 3 }, { insumo: 'MASSA', qtd: 0.1, und: 'KG', custo_caderno: 1 }] },
  { num: 81, nome: 'CAIPIRINHA', tipo: 'prato', status: 'confirmada', cardapio: [], ingredientes: [{ insumo: 'MASSA', qtd: 0.1, und: 'KG', custo_caderno: 1 }] },
  { num: 164, nome: 'FICHA ARROZ', tipo: 'producao', status: 'confirmada', rendimento: 5, cardapio: [], ingredientes: [] },
];
const VINC = [{ insumo: 'MASSA', tipo: 'catalogo', item_id: 500, fator: 1, status: 'auto' }, { insumo: 'CARNE DE SOL', tipo: 'catalogo', item_id: 207, fator: 1, status: 'auto' }];
const CAD = [
  { id: 'p_cs2', grupo: 'prato', nome: 'CARNE DE SOL GIG P2', ativo: true, ficha_num: 78, custo_fator: 1, preco: 136.99 },      // 21,00 → 15,3%
  { id: 'card_pastel', grupo: 'cardapio', nome: 'PASTEL DE CUPIM', ativo: true, ficha_num: 13, custo_fator: 1, preco: 15.99 },    // 2,00 → 12,5%
  { id: 'p_caro', grupo: 'prato', nome: 'PRATO CARO', ativo: true, ficha_num: 79, custo_fator: 1, preco: 40 },                     // 20,00 → 50%
  { id: 'p_parc', grupo: 'prato', nome: 'PRATO PARCIAL', ativo: true, ficha_num: 80, custo_fator: 1, preco: 20 },                  // 3 abril + 2 → 25%
  { id: 'card_arroz', grupo: 'cardapio', nome: 'ARROZ BRANCO', ativo: true, ficha_num: 164, custo_fator: null, preco: 15.99 },     // sem custo
  { id: 'p_exe', grupo: 'prato', nome: 'PASTEL EXECUTIVO', ativo: true, ficha_num: 13, custo_fator: 1, preco: null },              // sem preço
  { id: 'card_cortesia', grupo: 'cardapio', nome: 'CORTESIA PASTEL', ativo: true, ficha_num: 13, custo_fator: 1, preco: 0.01 },    // cortesia
  { id: 'beb_caipi', grupo: 'bebida', nome: 'CAIPIRINHA', ativo: true, ficha_num: 81, custo_fator: 1, preco: 20 },                 // drink 2,00 → 10%
  { id: 'beb_guarana', grupo: 'bebida', nome: 'GUARANÁ LATA', ativo: true, custo_item_id: 16, custo_fator: 1, preco: 8.99 },       // revenda 3,00 → 33,4%
  { id: 'p_velho', grupo: 'prato', nome: 'PRATO DESATIVADO', ativo: false, ficha_num: 79, custo_fator: 1, preco: 1 },
];
let EXTRA = [];   // muitos pratos: só no fim, pra cobrar o corte em 15
const DIARIO = [
  { loja: 'BANGU', data: '2026-11-30', itens: { p_cs2: { q: 2 }, card_pastel: { q: 10 }, beb_guarana: { q: 5 }, card_arroz: { q: 4 }, p_caro: { q: 3 } } },
  { loja: 'BANGU', data: '2026-12-01', itens: { card_pastel: { q: 5 }, p_exe: { q: 6 }, beb_caipi: { q: 4 } } },
  { loja: 'CAXIAS', data: '2026-11-30', itens: { beb_guarana: { q: 10 }, p_caro: { q: 2 }, p_parc: { q: 1 } } },
  { loja: 'MAGLIA', data: '2026-11-30', itens: { p_caro: { q: 100 } } },                 // Maglia: fora
  { loja: 'BANGU', data: '2026-11-29', itens: { p_caro: { q: 50 } } },                   // antes do início: fora
];
// Pratos: custo 2×21 + 15×2 + 5×20 + 1×5 = 177 sobre 2×136,99 + 15×15,99 + 5×40 + 1×20 = 733,83 → 24,1%.
// Geral: 177 + 4×2 + 15×3 = 230 sobre 733,83 + 80 + 134,85 = 948,68 → 24,2%. Revenda 33,4%. Drinks 10,0%.
// Acima do ideal (29%): prato caro (20 − 11,60) × 5 = 42; guaraná (3 − 2,6071) × 15 ≈ 5,89.

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 380, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-02T15:00:00');
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
    if (/gn_fichas_vinculos/.test(u)) return j(VINC);
    if (/gn_catalogo/.test(u)) return j(CAT);
    if (/gn_vendidos_itens/.test(u)) return j(CAD.concat(EXTRA));
    if (/gn_vendidos_diario/.test(u)) { const de = (u.match(/data=gte\.([\d-]+)/) || [])[1], ate = (u.match(/data=lte\.([\d-]+)/) || [])[1]; return j(DIARIO.filter(x => (!de || x.data >= de) && (!ate || x.data <= ate))); }
    return j([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  const existe = await page.evaluate(() => !!window.gnCustoPratos && DASH_GRUPOS.some(g => g.abas.some(a => a[0] === 'custo')));
  check('aba 🏷️ Custo e CMV existe no grupo DRE', existe && await page.evaluate(() => _dashGrupoDe('custo').g === 'dre'));
  if (!existe) { console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(1); }

  // 1. A conta, direto.
  const k = await page.evaluate(async ({ CAD, DIARIO }) => {
    const d = await gnFichas.carregar();
    const R = gnCustoPratos.calcular({ cad: CAD, rows: DIARIO, d, lojas: ['BANGU', 'CAXIAS'], ini: '2026-11-30', fim: '2026-12-06' });
    const por = {}; R.itens.forEach(x => { por[x.id] = x; });
    // Catálogo mais caro → custo sobe sozinho (nada guardado).
    const d2 = JSON.parse(JSON.stringify(d)); d2._memo = {}; d2.cat[500].custo = 40;
    const R2 = gnCustoPratos.calcular({ cad: CAD, rows: DIARIO, d: d2, lojas: ['BANGU', 'CAXIAS'], ini: '2026-11-30', fim: '2026-12-06' });
    const pendTeo = gnCmvTeorico.calcular({ cad: CAD, rows: DIARIO, d, lojas: ['BANGU', 'CAXIAS'], ini: '2026-11-30', fim: '2026-12-06', fatDia: {}, real: {} }).pend;
    return { por, G: R.grupos, semPreco: R.semPreco, semCusto: R.semCusto.map(x => x.id), cortesia: R.cortesia.map(x => x.id), pastel2: R2.itens.find(x => x.id === 'card_pastel').unit,
      pendExe: pendTeo.filter(x => x.c.id === 'p_exe').map(x => ({ semPreco: x.semPreco, semCusto: x.semCusto })) };
  }, { CAD, DIARIO });
  const r1 = v => Math.round(v * 10) / 10;
  check('custo de hoje × preço = CMV do item (carne de sol P2 21,00 → 15,3%; prato caro 50%)', Math.abs(k.por.p_cs2.unit - 21) < 1e-6 && r1(k.por.p_cs2.cmv) === 15.3 && r1(k.por.p_caro.cmv) === 50, k.por.p_cs2);
  check('revenda pelo catálogo (guaraná 36 ÷ 12 = 3,00 → 33,4%) e drink com ficha (caipirinha 10%)', Math.abs(k.por.beb_guarana.unit - 3) < 1e-6 && k.por.beb_guarana.g === 'revenda' && k.por.beb_caipi.g === 'drink' && r1(k.por.beb_caipi.cmv) === 10, [k.por.beb_guarana, k.por.beb_caipi]);
  check('quantidade do período sem Maglia e sem dia antes de 30/11 (prato caro: 5, não 155)', k.por.p_caro.q === 5 && k.por.card_pastel.q === 15, k.por.p_caro.q);
  check('grupos pesados pelo que vendeu: pratos 24,1% · drinks 10,0% · revenda 33,4% · geral 24,2%', r1(k.G.prato.cmv) === 24.1 && r1(k.G.drink.cmv) === 10 && r1(k.G.revenda.cmv) === 33.4 && r1(k.G.geral.cmv) === 24.2, k.G);
  check('acima de 35% contado por grupo (pratos: 1 de 4)', k.G.prato.altos === 1 && k.G.prato.n === 4, k.G.prato);
  check('R$ além do ideal: prato caro (20 − 11,60) × 5 = 42,00', Math.abs(k.por.p_caro.acima - 42) < 1e-6 && k.por.card_pastel.acima < 0, k.por.p_caro.acima);
  check('custo parcial marcado quando parte é preço de abril', k.por.p_parc.parcial === true && k.por.p_cs2.parcial === false);
  check('sem preço, sem custo e cortesia à parte — nunca zero escondido; desativado some', k.semPreco.map(x => x.id).join() === 'p_exe' && k.semPreco[0].q === 6 && Math.abs(k.semPreco[0].unit - 2) < 1e-6 &&
    k.semCusto.join() === 'card_arroz' && k.cortesia.join() === 'card_cortesia' && !k.por.p_velho, k);
  check('preço do catálogo muda → custo muda sozinho (massa 20 → 40: pastel 2,00 → 4,00)', Math.abs(k.pastel2 - 4) < 1e-6, k.pastel2);
  check('CMV teórico › Pendências passa a cobrar o preço que falta (executivo sem preço)', k.pendExe.length === 1 && k.pendExe[0].semPreco === true && k.pendExe[0].semCusto === false, k.pendExe);

  // 2. A tela, no Painel.
  await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _dashPer = 'sem'; _dashWoff = 0; _setDashTab('custo');
  });
  await page.waitForFunction(() => { const n = document.getElementById('custo-painel'); return n && /Custo e CMV por item/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
  const tela = () => page.evaluate(() => {
    const n = document.getElementById('custo-painel');
    return { txt: n.innerText.replace(/\s+/g, ' '), kpis: [...n.querySelectorAll('.cu-kpi')].map(x => x.innerText.replace(/\s+/g, ' ')), rank: [...n.querySelectorAll('.cu-rank .cu-item')].map(x => x.dataset.id),
      blocos: [...n.querySelectorAll('.cu-bloco')].map(x => x.innerText.replace(/\s+/g, ' ')), fora: [...n.querySelectorAll('.cu-fora')].map(x => x.innerText.replace(/\s+/g, ' ')), largura: document.documentElement.scrollWidth };
  });
  let t = await tela();
  check('KPIs na tela: Geral 24,2% · Pratos 24,1% · Drinks 10,0% · Revenda 33,4%', /Geral 24,2%/.test(t.kpis[0]) && /Pratos 24,1%/.test(t.kpis[1]) && /Drinks e sucos 10,0%/.test(t.kpis[2]) && /Revenda 33,4%/.test(t.kpis[3]), t.kpis);
  check('abre em Pratos, pior CMV primeiro (prato caro, parcial, carne de sol, pastel)', t.rank.join() === 'p_caro,p_parc,p_cs2,card_pastel', t.rank);
  check('linha mostra custo, preço, vendidos e o que mais pesa', /PRATO CARO.*50,0%.*custo R\$ 20,00.*preço R\$ 40,00.*5 vendidos.*carne de sol R\$ 20,00/.test(t.txt), t.txt.slice(0, 900));
  check('custo parcial avisado na linha', /PRATO PARCIAL ⚠ custo parcial/.test(t.txt));
  await page.click('#custo-painel [data-cu-o="melhor"]'); t = await tela();
  check('Melhor CMV primeiro inverte (pastel 12,5% na frente)', t.rank[0] === 'card_pastel' && t.rank[t.rank.length - 1] === 'p_caro', t.rank);
  await page.click('#custo-painel [data-cu-g="revenda"]'); t = await tela();
  check('Revenda mostra só a revenda (guaraná)', t.rank.join() === 'beb_guarana', t.rank);
  await page.click('#custo-painel [data-cu-g="drink"]'); await page.click('#custo-painel [data-cu-o="peso"]'); t = await tela();
  check('Drinks e sucos mostra a caipirinha', t.rank.join() === 'beb_caipi', t.rank);
  check('Onde o custo mais pesa: prato caro R$ 42 na frente, guaraná R$ 6 depois', /^Onde o custo mais pesa .*PRATO CARO CMV 50,0% · 5 vendidos R\$ 42 GUARANÁ LATA CMV 33,4% · 15 vendidos R\$ 6$/.test(t.blocos[0]), t.blocos[0]);
  check('Melhores que vendem: pastel na frente, sem revenda nem quem vendeu pouco (caipirinha 4 < 10)', /^Melhores que vendem .*PASTEL DE CUPIM/.test(t.blocos[1]) && !/GUARANÁ|CAIPIRINHA/.test(t.blocos[1]), t.blocos[1]);
  check('Piores pratos e drinks: prato caro na frente', /^Piores pratos e drinks .*?PRATO CARO/.test(t.blocos[2]), t.blocos[2]);
  check('fora do ranking nomeado: sem preço (executivo, custo e vendidos), sem custo (arroz), cortesia', /Sem preço de venda \(1\)/.test(t.fora[0]) && /Sem custo \(1\)/.test(t.fora[1]) && /Cortesias \(1\)/.test(t.fora[2]), t.fora);
  await page.evaluate(() => document.querySelectorAll('#custo-painel .cu-fora').forEach(d => { d.open = true; })); t = await tela();
  check('executivo sem preço mostra o custo e quanto vendeu', /PASTEL EXECUTIVO · custo R\$ 2,00 6 vend\./.test(t.fora[0]), t.fora[0]);
  check('cabe em 380 px sem rolar de lado', t.largura <= 380, t.largura);
  check('destaques vêm antes do ranking (lê-se de relance no celular)', await page.evaluate(() => { const n = document.getElementById('custo-painel'), b = n.querySelector('.cu-bloco'), r = n.querySelector('.cu-rank'); return !!(b && r && (b.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING)); }));
  check('com poucos itens não aparece o botão "Ver todos"', await page.evaluate(() => !document.querySelector('#custo-painel [data-cu-todos]')));
  // Período antes do Vendidos completo: ranking continua, peso some com aviso.
  await page.evaluate(() => { _dashWoff = -3; _setDashTab('custo'); });
  // O Painel redesenha a aba: o nó some por um instante e volta "Calculando…" — esperar sem quebrar nesse meio.
  await page.waitForFunction(() => { const n = document.getElementById('custo-painel'); return !!n && n.isConnected && /não há venda pra pesar/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 20000 });
  t = await tela();
  check('período antes de 30/11: avisa e o ranking segue', /não há venda pra pesar/.test(t.txt) && t.rank.length > 0 && /Pratos —/.test(t.kpis[1]), t.kpis);
  // Muitos pratos: mostra 15 e o botão abre o resto; trocar de grupo volta pros 15.
  EXTRA = Array.from({ length: 20 }, (_, i) => ({ id: 'p_x' + i, grupo: 'prato', nome: 'PRATO EXTRA ' + i, ativo: true, ficha_num: 13, custo_fator: 1, preco: 10 + i }));
  await page.evaluate(() => { _dashWoff = 0; gnCustoPratos.recarregar(document.getElementById('custo-painel')); });
  await page.waitForFunction(() => { const n = document.getElementById('custo-painel'); return !!n && n.isConnected && /Pratos \(24\)/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 20000 });
  await page.click('#custo-painel [data-cu-g="prato"]');
  t = await tela();
  check('muitos pratos: mostra os 15 primeiros e o botão "Ver todos os 24"', t.rank.length === 15 && /Ver todos os 24/.test(t.txt), [t.rank.length, t.txt.slice(-300)]);
  await page.click('#custo-painel [data-cu-todos]'); t = await tela();
  check('"Ver todos" abre a lista inteira (24) e oferece voltar', t.rank.length === 24 && /Mostrar só os 15 primeiros/.test(t.txt), t.rank.length);
  await page.click('#custo-painel [data-cu-g="drink"]'); await page.click('#custo-painel [data-cu-g="prato"]'); t = await tela();
  check('trocar de grupo volta pros 15', t.rank.length === 15, t.rank.length);
  check('sem erro de script', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
