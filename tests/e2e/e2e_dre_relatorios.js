// Relatórios das abas do grupo 💰 DRE (08/12/2026, "Queria também a opção de relatórios dessas
// abas"). DRE, 📒 Fichas, 🍽️ CMV teórico e 🏷️ Custo e CMV ganham a barra "Relatório:"
// (📲 WhatsApp · 📄 PDF · 📄📲 PDF no Whats), gerada do que está na tela. O 📦 Estoque já tinha
// a sua (🖨 Relatórios, agora com 💲 Preços — ver e2e_custo_merc.js).
// Mesmo banco simulado do e2e_custo_pratos.js.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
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
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
    if (/gn_fichas_vinculos/.test(u)) return j(VINC);
    if (/gn_catalogo/.test(u)) return j(CAT);
    if (/gn_vendidos_itens/.test(u)) return j(CAD);
    if (/gn_vendidos_diario/.test(u)) { const de = (u.match(/data=gte\.([\d-]+)/) || [])[1], ate = (u.match(/data=lte\.([\d-]+)/) || [])[1]; return j(DIARIO.filter(x => (!de || x.data >= de) && (!ate || x.data <= ate))); }
    return j([]);
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.__rel = []; window.open = (u) => { window.__rel.push({ wpp: u }); return null; }; window.alert = (m) => window.__rel.push({ alerta: m }); });
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnCustoPratos && !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  if (!(await page.evaluate(() => typeof _dreRelBarra === 'function'))) { console.log('FALHOU: as abas da DRE não têm relatório neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    window.gnRelatorioPDF = (o) => window.__rel.push({ pdf: o }); window.gnRelatorioPDFCompartilhar = (o) => window.__rel.push({ pdfwpp: o });
    _dashPer = 'sem'; _dashWoff = 0;
  });
  const clicar = async (tab, ac) => { await page.evaluate(() => { window.__rel = []; }); await page.click(`.dre-rel-barra[data-tab="${tab}"] [data-dre-rel="${ac}"]`); return page.evaluate(() => window.__rel.pop() || {}); };

  // ── DRE ──────────────────────────────────────────────────────────────────────
  await page.evaluate(() => {
    _dreRedeComp = '2026-11';
    _dreAllData = { pct: {}, real: { 'BANGU|2026-11': { cmv_pct: 30, folha_pct: 20, agua: 1000, gas: 500, luz: 500, _por: 'Tiago' }, 'CAXIAS|2026-11': { cmv_pct: 27 } } };
    _dreRedeFat = { BANGU: 100000, CAXIAS: 50000 };
    _dreRedeCarregar = async () => {};   // sem ir ao banco: os números acima são o mês
    _setDashTab('dre');
  });
  await page.waitForSelector('.dre-rel-barra[data-tab="dre"]', { timeout: 10000 });
  let r = await clicar('dre', 'pdf'), op = r.pdf || {};
  const h = (op.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  check('DRE › 📄 PDF: "DRE da rede — Novembro/2026", 2 de 11 lançadas', /DRE da rede — Nov/i.test(op.titulo || '') && /2 de 11 lojas lançadas/.test(op.subtitulo || ''), { t: op.titulo, s: op.subtitulo });
  check('…Bangu: CMV 30,00% / 29,00% e +R$ 1.000 além do teto; água+gás+luz 2,00% / 4,00% e −R$ 2.000', /Bangu R\$ 100\.000 30,00% \/ 29,00% \+R\$ 1\.000 20,00% \/ 24,00% −R\$ 4\.000 2,00% \/ 4,00% −R\$ 2\.000/.test(h), h.slice(0, 700));
  check('…rede pesada pelo faturamento: CMV (30%×100k + 27%×50k) ÷ 150k = 29,00%', /Rede R\$ 150\.000 29,00%/.test(h) && op.kpis && op.kpis[0].valor === '29,00%', { h: h.slice(-500), k: op.kpis });
  r = await clicar('dre', 'wpp'); const wDre = decodeURIComponent(r.wpp || '');
  check('DRE › 📲 WhatsApp: resumo da rede e quem não lançou', /DRE da rede/.test(wDre) && /• Bangu: CMV 30,00% 🔴/.test(wDre) && /⬜ Nova Iguaçu: não lançado/.test(wDre), wDre.slice(0, 500));

  // ── Fichas ───────────────────────────────────────────────────────────────────
  await page.evaluate(() => _setDashTab('fichas'));
  await page.waitForSelector('#fichas-painel .fichas-filtro', { timeout: 15000 });
  await page.click('#fichas-painel .fichas-filtro[data-f="todas"]');
  r = await clicar('fichas', 'pdf'); op = r.pdf || {};
  check('Fichas › 📄 PDF da lista do filtro: "Fichas técnicas — Todas", com custo de hoje (carne de sol P2 R$ 21,00)', op.titulo === 'Fichas técnicas — Todas' && /CARNE DE SOL P2/.test(op.html || '') && /R\$ 21,00/.test(op.html || ''), { t: op.titulo });
  await page.click('#fichas-painel .fichas-cab[data-num="78"]');
  r = await clicar('fichas', 'pdf'); op = r.pdf || {};
  check('…com uma ficha aberta, o PDF é dela: ingrediente por ingrediente (carne de sol R$ 20,00 pelo catálogo)', op.titulo === 'Ficha 078 — CARNE DE SOL P2' && /Ingredientes/.test(op.html || '') && /CARNE DE SOL<\/td>.*R\$ 20,00.*catálogo/.test(op.html || ''), { t: op.titulo, h: (op.html || '').slice(0, 400) });
  r = await clicar('fichas', 'pdfwpp');
  check('Fichas › 📄📲 PDF no Whats chama o compartilhar', !!(r.pdfwpp && r.pdfwpp.titulo === 'Ficha 078 — CARNE DE SOL P2'), r);

  // ── CMV teórico ──────────────────────────────────────────────────────────────
  await page.evaluate(() => _setDashTab('cmvteo'));
  await page.waitForFunction(() => { const n = document.getElementById('cmvteo-painel'); return n && /CMV teórico × real/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
  r = await clicar('cmvteo', 'pdf'); op = r.pdf || {};
  check('CMV teórico › 📄 PDF: rede, por loja, por item e pendências', op.titulo === 'CMV teórico × real — Rede' && ['Por loja', 'Por item', 'Pendências'].every(s => (op.html || '').includes(s)) && /PRATO CARO/.test(op.html || ''), { t: op.titulo });
  r = await clicar('cmvteo', 'wpp'); const wTeo = decodeURIComponent(r.wpp || '');
  check('CMV teórico › 📲 WhatsApp: custo teórico e o que mais pesa', /Custo teórico: R\$/.test(wTeo) && /O que mais pesa no custo:/.test(wTeo), wTeo.slice(0, 400));

  // ── Custo e CMV ──────────────────────────────────────────────────────────────
  await page.evaluate(() => _setDashTab('custo'));
  await page.waitForFunction(() => { const n = document.getElementById('custo-painel'); return n && /Custo e CMV por item/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
  r = await clicar('custo', 'pdf'); op = r.pdf || {};
  check('Custo e CMV › 📄 PDF: CMV geral 24,2%, onde mais pesa (prato caro R$ 42) e o ranking de cada grupo', (op.kpis || [])[0] && op.kpis[0].valor === '24,2%' && /Onde o custo mais pesa/.test(op.html || '') && /PRATO CARO.*R\$ 42/.test(op.html || '') && /Ranking — Revenda/.test(op.html || ''), { k: op.kpis });
  r = await clicar('custo', 'wpp'); const wCu = decodeURIComponent(r.wpp || '');
  check('Custo e CMV › 📲 WhatsApp: CMV por grupo e os piores', /CMV geral: 24,2%/.test(wCu) && /Piores pratos e drinks:/.test(wCu), wCu.slice(0, 400));

  // Estoque tem o próprio 🖨 Relatórios — sem a barra duplicada.
  await page.evaluate(() => _setDashTab('estoque'));
  await page.waitForTimeout(300);
  check('📦 Estoque não ganha a barra (já tem 🖨 Relatórios)', !(await page.$('.dre-rel-barra')));
  check('360–380 px sem rolar de lado', await page.evaluate(() => document.documentElement.scrollWidth <= 382));
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
