// Estoque inteligente — Etapa I: 🔎 Conferência loja a loja (03/12/2026). A validação com os
// dados reais achou erros que nenhuma conta pega sozinha (guardanapo contado por unidade e
// vendido em caixa de 2 mil = R$ 3,2 mi de "estoque"; fardo onde as outras lojas contam 1;
// entregas com quantidade 0). A conferência repete isso toda semana e só APONTA:
//   · contagem ≥ 6× a mediana das outras lojas (com ≥ 4 lojas contando e valendo ≥ R$ 300);
//   · item que é mais de 25% do estoque da loja (conversão suspeita);
//   · teórico negativo que pesa (≥ R$ 20), até 5;
//   · entregas conferidas todas com quantidade 0;
//   · ≥ 5% dos vendidos sem ficha, com os mais vendidos.
// Semana fechada (🔒) fica fora. Aparece no 📊 Painel, na loja e no aviso do fechamento, que
// continua liberado (não bloqueia).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

// Catálogo (uuid do pedido → item). Coca: caixa c/ 12, contada em latas. Arroz: saco 25 kg.
const CAT = [
  { id: 'u-coca', item_id: 37, origem_item_id: null, produto: 'coca cola LT 350ml cx c/ 12', und: 'CX', und_por_caixa: 12, regiao: 'RJ', custo: 36, ativo: true },
  { id: 'u-arroz', item_id: 179, origem_item_id: null, produto: 'Arroz Branco Tipo 1 fardo', und: 'SC', und_por_caixa: null, regiao: 'RJ', custo: 100, ativo: true },
  { id: 'u-limao', item_id: 93, origem_item_id: null, produto: 'Limão saco 15 kg', und: 'SC', und_por_caixa: null, regiao: 'RJ', custo: 60, ativo: true },
  { id: 'u-maio', item_id: 270, origem_item_id: null, produto: 'Maionese Balde', und: 'BB', und_por_caixa: null, regiao: 'RJ', custo: 60, ativo: true },
  { id: 'u-cebola', item_id: 80, origem_item_id: null, produto: 'Cebola saco 20 kg', und: 'SC', und_por_caixa: null, regiao: 'RJ', custo: 80, ativo: true },
  { id: 'u-det', item_id: 300, origem_item_id: null, produto: 'Detergente 5 l', und: 'UND', und_por_caixa: null, regiao: 'RJ', custo: 20, ativo: true },
];
const CONV = [
  { item_id: 37, base: 'un', por_und_catalogo: 12, por_und_contagem: 1, status: 'auto' },
  { item_id: 179, base: 'kg', por_und_catalogo: 25, por_und_contagem: 1, status: 'auto' },
  { item_id: 93, base: 'kg', por_und_catalogo: 15, por_und_contagem: 1, status: 'auto' },
  { item_id: 270, base: 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmar', obs: 'balde de quantos kg?' },
  { item_id: 80, base: 'kg', por_und_catalogo: 20, por_und_contagem: 1, status: 'auto' },
  { item_id: 300, base: 'un', por_und_catalogo: 1, por_und_contagem: 1, status: 'sem_controle' },
];
// Ficha 1 (prato): 0,2 kg de arroz pronto (sub-ficha 164, rende 5 kg com 2,5 kg de arroz cru),
// 0,05 kg de limão, 0,02 kg de cebola, 0,01 de sal (sem vínculo).
const FICHAS = [
  { num: 1, nome: 'PRATO X', tipo: 'prato', rendimento: null, ingredientes: [
    { insumo: 'ARROZ PRONTO', qtd: 0.2, und: 'kg' }, { insumo: 'LIMÃO', qtd: 0.05, und: 'kg' }, { insumo: 'CEBOLA', qtd: 0.02, und: 'kg' }, { insumo: 'SAL', qtd: 0.01, und: 'kg' }] },
  { num: 164, nome: 'ARROZ BRANCO', tipo: 'producao', rendimento: 5, ingredientes: [{ insumo: 'ARROZ CRU', qtd: 2.5, und: 'kg' }] },
];
const VINC = [
  { insumo: 'ARROZ PRONTO', tipo: 'subficha', ficha: 164, item_id: null, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'ARROZ CRU', tipo: 'catalogo', item_id: 179, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'LIMÃO', tipo: 'catalogo', item_id: 93, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'CEBOLA', tipo: 'catalogo', item_id: 80, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'COCA-COLA LATA', tipo: 'catalogo', item_id: 37, fator: 1, status: 'auto', origens: ['avaria', 'transferencia'] },
];
const CAD = [
  { id: 'card_prato_x', grupo: 'cardapio', nome: 'PRATO X', ficha_num: 1, custo_fator: 1, ativo: true },
  { id: 'coca_lata', grupo: 'coca', nome: 'Coca-Cola lata', custo_item_id: 37, custo_fator: 1, ativo: true },
  { id: 'beb_suco', grupo: 'bebida', nome: 'SUCO NATURAL', ativo: true },
];
// Semana 30/11 (Bangu conta na segunda) → fecha na contagem de 07/12.
const RESUMO = [
  { loja_slug: 'bangu', data_contagem: '2026-11-30', itens: 235 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', itens: 230 },
  { loja_slug: 'guarulhos', data_contagem: '2026-12-01', itens: 223 }, { loja_slug: 'guarulhos', data_contagem: '2026-12-08', itens: 220 },
];
const CONT = [
  { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-coca', atual: 100 }, { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-arroz', atual: 50 },
  { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-limao', atual: 10 }, { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-maio', atual: 4 },
  { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-det', atual: 9 },
  { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-coca', atual: 110 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-arroz', atual: 45 },
  { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-limao', atual: 8 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-maio', atual: 3 },
];
// 2 cx de Coca conferidas na quarta 02/12 (= 24 latas); 1 cx no dia 07/12 (é da semana nova).
const REC = [
  { qtd_recebida: 2, validado_em: '2026-12-02T14:00:00+00:00', gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
  { qtd_recebida: 1, validado_em: '2026-12-07T15:00:00+00:00', gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
];
const PROV = [{ loja_slug: 'bangu', catalogo_id: 'u-limao', status: 'AGUARDANDO', data_entrega: '2026-12-03' }];
// Vendas: prato 10 (30/11) + 20 (01/12); Coca 12; suco sem ficha; 07/12 é da semana nova.
const VEND = [
  { loja: 'BANGU', data: '2026-11-30', itens: { card_prato_x: { q: 10 }, coca_lata: { q: 5 }, beb_suco: { q: 4 } } },
  { loja: 'BANGU', data: '2026-12-01', itens: { card_prato_x: { q: 20 }, coca_lata: { q: 7 } } },
  { loja: 'BANGU', data: '2026-12-07', itens: { card_prato_x: { q: 99 }, coca_lata: { q: 99 } } },
  { loja: 'GUARULHOS', data: '2026-11-30', itens: { coca_lata: { q: 50 } } },
  { loja: 'GUARULHOS', data: '2026-12-01', itens: { coca_lata: { q: 3 } } },
];
const LOJAS_ROWS = [
  { loja: 'BANGU', av: { BANGU: [{ id: 'a1', ts: '2026-12-03T20:00:00Z', qtd: 3, insumo: 'COCA-COLA LATA' }, { id: 'a2', ts: '2026-12-03T20:00:00Z', qtd: 1, insumo: 'CARNE ALMOCO FUNCIONARIOS' }] }, tr: {} },
  { loja: 'CAXIAS', av: {}, tr: { 'CAXIAS|2026-11-30': [{ id: 't1', data: '2026-12-04T15:00:00Z', qtd: 6, insumo: 'COCA-COLA LATA', origem: 'CAXIAS', destino: 'BANGU', confirmadoOrigem: true, confirmadoDestino: false }] } },
];
// Guarulhos (SP): Coca pelo item de SP (mesma caixa de 12, R$ 48) e contagem de 50 latas.
CAT.push({ id: 'u-coca-sp', item_id: 937, origem_item_id: 37, produto: 'coca cola LT 350ml cx c/ 12 SP', und: 'CX', und_por_caixa: 12, regiao: 'SP', custo: 48, ativo: true });
CONT.push({ loja_slug: 'guarulhos', data_contagem: '2026-12-01', catalogo_id: 'u-coca-sp', atual: 50 });
CONT.push({ loja_slug: 'guarulhos', data_contagem: '2026-12-08', catalogo_id: 'u-coca-sp', atual: 40 });

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (largura, escuro) => {
    const ctx = await browser.newContext({ viewport: { width: largura, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-08T10:00:00');
    if (escuro) await ctx.addInitScript(() => { try { localStorage.setItem('gn_tema', 'escuro'); } catch (e) {} });
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      const eq = (campo) => (u.match(new RegExp(campo + '=eq\\.([^&]+)')) || [])[1];
      if (q.method() !== 'GET') return r.fulfill({ status: 403, body: '{}' });
      if (/offset=([1-9])/.test(u)) return j([]);
      if (/gn_contagens_resumo/.test(u)) { const s = eq('loja_slug'); return j(RESUMO.filter(x => !s || x.loja_slug === s)); }
      if (/gn_contagens_pedido/.test(u)) { const s = eq('loja_slug'), ds = ((u.match(/data_contagem=in\.\(([^)]+)\)/) || [])[1] || '').split(','); return j(CONT.filter(x => x.loja_slug === s && ds.includes(x.data_contagem))); }
      if (/gn_estoque_conversao/.test(u)) return j(CONV);
      if (/gn_catalogo/.test(u)) return j(CAT);
      if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
      if (/gn_fichas_vinculos/.test(u)) return j(VINC);
      if (/gn_vendidos_itens/.test(u)) return j(CAD);
      if (/gn_vendidos_diario/.test(u)) return j(VEND);
      if (/gn_lojas\?/.test(u)) return j(LOJAS_ROWS);
      if (/gn_recebimentos/.test(u)) { const s = eq('gn_provisoes.loja_slug'); /* chegou_em: busca das confirmadas depois que chegaram antes da contagem — nenhum recebimento daqui tem */ return j(/chegou_em=/.test(u) ? REC.filter(x => x.chegou_em && x.gn_provisoes.loja_slug === s) : REC.filter(x => x.gn_provisoes.loja_slug === s)); }
      if (/gn_provisoes/.test(u)) { const s = eq('loja_slug'); return j(PROV.filter(x => x.loja_slug === s)); }
      return j([]);
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    await page.evaluate(() => {
      session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _setDashTab('estoque');
    });
    try {
      await page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return n && /Semana de 07\/12/.test(n.innerText) && /Movimentações da semana|Itens calc/.test(n.innerText); }, null, { timeout: 15000 });
    } catch (e) { return { ctx, page, erros, velho: true }; }
    if (!(await page.evaluate(() => !!(window.gnEstoque && window.gnEstoque.conferir)))) return { ctx, page, erros, velho: true };
    await page.click('[data-sem-nav="-7"]');
    await page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return /Semana de 30\/11/.test(n.innerText) && /Movimentações da semana/.test(n.innerText); }, null, { timeout: 15000 });
    return { ctx, page, erros };
  };
  const tx = (p, sel) => p.evaluate((s) => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\s+/g, ' '), sel || '#estoque-painel');


  const a = await abrir(360);
  if (a.velho) { console.log('FALHOU: não há a 🔎 Conferência neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  const p = a.page;
  // ── Regras, numa semana montada à mão (6 lojas) ──
  const R = await p.evaluate(() => {
    const it = (id, produto, o) => Object.assign({ item_id: id, produto, base: 'un', contA: true, contF: false, ini: 0, fim: 0, ent: 0, cons: 0, teo: 0, custo: 3, calculado: true, coberto: true }, o, { v: { ini: (o.ini || 0) * (o.custo === undefined ? 3 : (o.custo || 0)) } });
    const loja = (slug, itens, res, extra) => Object.assign({ loja: { lojaSlug: slug, display: slug }, res: Object.assign({ fechada: false, itens, semFicha: [], resumo: Object.assign({ vEstoqueA: itens.reduce((s, i) => s + (i.v.ini || 0), 0), nEnt: 0, vEnt: 0, nVendido: 100, vendSemFicha: 0 }, res) }) }, extra);
    const coca = (q) => it(1, 'Coca lata', { ini: q });
    const S = { lojas: [
      loja('a', [coca(20), it(2, 'Guardanapo', { ini: 4000, custo: 139 })]),
      loja('b', [coca(20), it(3, 'Bacon', { ini: 2, cons: 12, teo: -10, custo: 5, base: 'kg' }), it(4, 'Sal', { ini: 1, cons: 2, teo: -1, custo: 5, base: 'kg' })]),
      loja('c', [coca(22)], { nEnt: 3, vEnt: 0 }),
      loja('d', [coca(18)], { vendSemFicha: 10, nVendido: 100 }, {}),
      loja('e', [coca(300)]),
      loja('f', [coca(25), it(5, 'Corona', { ini: 900 })], { vendSemFicha: 2, nVendido: 100 }),
      loja('g', [coca(999)], {}, { fechamento: { fechado_por: 'Tiago' } }),
    ] };
    S.lojas[3].res.semFicha = [{ nome: 'POLPAS', q: 7 }, { nome: 'SUCO', q: 3 }];
    const c = window.gnEstoque.conferir(S), o = {};
    Object.keys(c).forEach(k => o[k] = c[k].map(x => x.tipo + '|' + x.txt.replace(/<[^>]+>/g, '')));
    return o;
  });
  const tem = (k, re) => (R[k] || []).some(t => re.test(t));
  check('contagem 15× a das outras lojas (300 latas vs ~20, R$ 900) é apontada, com o valor', tem('e', /^contagem\|Coca lata: 300,0 un na contagem que abre — as outras lojas contam ~20,0 \(vale R\$ 900\)/), R.e);
  check('contagem normal não é apontada (lojas a–d e f com 18–25 latas)', !['a', 'b', 'c', 'd', 'f'].some(k => tem(k, /Coca/)), R);
  check('item sem 4 outras lojas contando não vira "fora do padrão" (Corona só na f)', !tem('f', /Corona/), R.f);
  check('item que é mais de 25% do estoque da loja é apontado pra conferir a conversão (guardanapo R$ 556.000)', tem('a', /^domina\|Guardanapo vale R\$ 556\.000 = 100% do estoque da loja \(4\.000,0 un × R\$ 139,00\)/), R.a);
  check('teórico negativo que pesa (Bacon −10 kg × R$ 5 = R$ 50) aparece; o miúdo (Sal −1 kg = R$ 5) não', tem('b', /^negativo\|Bacon: teórico -10,0 kg — vendeu 12,0 com 2,0 contado/) && !tem('b', /Sal/), R.b);
  check('entregas conferidas todas com quantidade 0 são apontadas', tem('c', /^entregas\|3 entrega\(s\) conferida\(s\) na semana, todas com quantidade 0/), R.c);
  check('10% dos vendidos sem ficha é apontado, com os mais vendidos; 2% não', tem('d', /^semFicha\|10 de 100 vendidos \(10%\) sem ficha .*POLPAS \(7\), SUCO \(3\)/) && !tem('f', /semFicha/), { d: R.d, f: R.f });
  check('semana já fechada (🔒) não entra na conferência nem como referência', !('g' in R) && !tem('e', /~[0-9]{3}/), R);

  // ── Na tela, com a semana de 30/11 do cenário do Painel (Bangu tem 4 de 46 vendidos sem ficha) ──
  const fch = await tx(p, '.pn-fech');
  check('📊 Painel: o fechamento da Bangu mostra "🔎 1 na conferência"', /Bangu ✅ pronta pra fechar.*🔎 1 na conferência/.test(fch), fch);
  await p.locator('.pn-fech [data-pn-loja="bangu"]').click();
  await p.waitForSelector('.est-conf', { timeout: 15000 });
  const cf = await tx(p, '.est-conf');
  check('na loja: quadro 🔎 Conferência com o ponto (4 de 46 vendidos = 9% sem ficha: suco)', /🔎 Conferência — 1 ponto\(s\) pra olhar antes de fechar/.test(cf) && /4 de 46 vendidos \(9%\) sem ficha — não descontam nada do estoque: SUCO NATURAL \(4\)/.test(cf), cf);
  const av = await tx(p, '.est-fech-aviso');
  check('no 🔒 Fechar a semana, o aviso lembra a conferência (sem bloquear o botão)', /1 ponto\(s\) da 🔎 Conferência/.test(av) && !!(await p.$('[data-fech-salvar="bangu"]:not([disabled])')), av);
  check('360 px: a página não rola pro lado', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  check('nenhum erro de JavaScript', a.erros.length === 0, a.erros);
  await a.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
