// Estoque inteligente — Etapa G: o painel visual "📊 Painel" (mockup "Controle Inteligente de
// Estoque"), 03/12/2026. Tudo sai do motor da 🧮 Semana — nenhuma conta nova.
// Cobra, com o mesmo banco simulado do motor (+ Guarulhos contando 40 latas em 08/12):
//   · KPIs da rede: estoque 702 (Bangu 542 + Guarulhos 160), entradas 72, consumo 66, perdas 9,
//     divergência −53 (Bangu −25 + Guarulhos −28), cobertura 92% das vendas / 80% dos itens;
//   · consumo × entradas pelos MESMOS itens; divergência por loja; perdas; top 5; fechamento
//     loja a loja; movimentações (quantos lançamentos);
//   · loja sem contagem fica fora dos números e é dita; Maglia não aparece;
//   · toque na loja abre o item por item; 360 px sem rolar de lado; tema escuro sem erro.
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
      session = { id: 1, nome: 'Renata', cargo: 'supervisor', loja: 'GERAL', permissoes: { master: false } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _setDashTab('estoque');
    });
    try {
      await page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return n && /Semana de 07\/12/.test(n.innerText) && /Movimentações da semana|Itens calc/.test(n.innerText); }, null, { timeout: 15000 });
    } catch (e) { return { ctx, page, erros, velho: true }; }
    if (!(await page.$('[data-est-vista="painel"]'))) return { ctx, page, erros, velho: true };
    await page.click('[data-sem-nav="-7"]');
    await page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return /Semana de 30\/11/.test(n.innerText) && /Movimentações da semana/.test(n.innerText); }, null, { timeout: 15000 });
    return { ctx, page, erros };
  };
  const tx = (p, sel) => p.evaluate((s) => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\s+/g, ' '), sel || '#estoque-painel');

  const a = await abrir(360);
  if (a.velho) { console.log('FALHOU: não há o 📊 Painel neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  const abaAtiva = await a.page.evaluate(() => { const b = document.querySelector('[data-est-vista="painel"]'); return b && /rgb\(37, 99, 235\)|accent/.test(getComputedStyle(b).backgroundColor + b.getAttribute('style')); });
  check('📦 Estoque abre no 📊 Painel (primeira aba)', abaAtiva);
  const k = await tx(a.page, '.pn-kpis');
  check('KPIs: estoque R$ 702 (Bangu 542 + Guarulhos 160) em 2 de 11 lojas, entradas R$ 72, consumo R$ 66, perdas R$ 9', /Estoque R\$ 702 2 de 11 lojas/.test(k) && /Entradas R\$ 72 /.test(k) && /Consumo teórico R\$ 66 /.test(k) && /Perdas \(avarias\) R\$ 9 /.test(k), k);
  check('divergência da rede −R$ 53 (Bangu −25, Guarulhos −28), 2 lojas fechadas', /Divergência −R\$ 53 2 loja\(s\) fechada\(s\)/.test(k), k);
  check('cobertura: 92% das vendas com ficha (45 de 49) · 80% dos itens calculados (4 de 5)', /Cobertura das fichas 92% das vendas têm ficha · 80% dos itens calculados/.test(k), k);
  const t = await tx(a.page);
  check('lojas sem a contagem ficam fora dos números e são ditas (Campo Grande entre elas)', /Fora dos números \(sem a contagem que abre\):.*Campo Grande/.test(t), t.slice(0, 600));
  check('Maglia não aparece', !/Maglia/i.test(t));
  const ce = await tx(a.page, '.pn-ce');
  check('Consumo × Entradas pelos mesmos itens: Bangu R$ 54 × R$ 72; Guarulhos R$ 12 × R$ 0 (com legenda)', /Consumo teórico Entradas/.test(ce) && /Bangu R\$ 54 R\$ 72/.test(ce) && /Guarulhos R\$ 12 R\$ 0/.test(ce), ce);
  const dv = await tx(a.page, '.pn-div');
  check('Divergência por loja: Bangu −R$ 25, Guarulhos −R$ 28', /Bangu .*−R\$ 25/.test(dv) && /Guarulhos .*−R\$ 28/.test(dv), dv);
  const pe = await tx(a.page, '.pn-perdas');
  check('Perdas: Bangu R$ 9 em 2 avarias (a sem vínculo conta lançamento, não valor)', /Bangu R\$ 9 · 2/.test(pe), pe);
  const tp = await tx(a.page, '.pn-top');
  check('Top consumo: 1º Coca R$ 48 (15 latas), 2º arroz R$ 12, 3º limão R$ 6', /1?\s*coca cola LT 350ml cx c\/ 12 R\$ 48 15,0 un.*Arroz Branco Tipo 1 fardo R\$ 12.*Limão saco 15 kg R\$ 6/.test(tp), tp);
  check('Top falta: 1º Coca −R$ 43, 2º arroz −R$ 8, 3º limão −R$ 2', /maior falta \(R\$\) coca cola LT 350ml cx c\/ 12 −R\$ 43 Arroz Branco Tipo 1 fardo −R\$ 8 Limão saco 15 kg −R\$ 2/.test(tp), tp);
  const fc = await tx(a.page, '.pn-fech');
  check('Fechamento: Bangu ✅ pronta (07/12) com 5 dias sem Vendidos; Guarulhos ✅ pronta (08/12); Caxias ✗', /Bangu ✅ pronta pra fechar \(contagem de 07\/12\) · 5 dia\(s\) sem Vendidos/.test(fc) && /Guarulhos ✅ pronta pra fechar \(contagem de 08\/12\)/.test(fc) && /Caxias ✗ sem a contagem/.test(fc), fc);
  const mv = await tx(a.page, '.pn-mov');
  check('Movimentações de Bangu: 1 entrega conferida, 1 sem conferência, 1 transferência, 2 avarias, 0 ajuste', /Bangu 1 1 1 2 0/.test(mv), mv);
  check('360 px: a página não rola pro lado', await a.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  await a.page.click('.pn-div [data-pn-loja="bangu"]');
  await a.page.waitForFunction(() => /Abriu na contagem de 30\/11/.test(document.getElementById('estoque-painel').innerText), null, { timeout: 10000 });
  check('tocar na loja abre o item por item dela na 🧮 Semana', /Bangu Abriu na contagem de 30\/11/.test(await tx(a.page)));
  check('nenhum erro de JavaScript', a.erros.length === 0, a.erros);
  await a.ctx.close();

  const d = await abrir(390, true);
  const cor = await d.page.evaluate(() => getComputedStyle(document.querySelector('.est-g')).getPropertyValue('--es1').trim());
  check('tema escuro: painel desenha, com a cor de série do escuro (#3b82f6) e sem erro', cor === '#3b82f6' && d.erros.length === 0, { cor, erros: d.erros });
  await d.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
