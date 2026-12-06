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
    const page = await ctx.newPage(); await page.addInitScript(() => { window.__rel = []; window.open = (u) => { window.__rel.push({ wpp: u }); return null; }; }); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    await page.evaluate(() => {
      session = { id: 1, nome: 'Renata', cargo: 'supervisor', loja: 'GERAL', permissoes: { master: false } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _setDashTab('estoque');
    });
    await page.evaluate(() => { window.gnRelatorioPDF = (o) => window.__rel.push({ pdf: o }); window.gnRelatorioPDFCompartilhar = (o) => window.__rel.push({ pdfwpp: o }); });
    try {
      await page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return n && /Semana de 07\/12/.test(n.innerText); }, null, { timeout: 15000 });
    } catch (e) { return { ctx, page, erros, velho: true }; }
    if (!(await page.$('[data-est-vista="rel"]'))) return { ctx, page, erros, velho: true };
    await page.click('[data-est-vista="rel"]');
    await page.waitForSelector('.rel-previa, .rel-vazio', { timeout: 15000 });
    return { ctx, page, erros };
  };
  const tx = (p, sel) => p.evaluate((s) => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\s+/g, ' '), sel || '#estoque-painel');
  const espera = (p, re) => p.waitForFunction((r) => { const n = document.querySelector('.rel-previa, .rel-vazio'); return n && new RegExp(r).test(document.querySelector('.rel-periodo') ? document.querySelector('.rel-periodo').innerText + ' ' + n.innerText : n.innerText); }, re, { timeout: 15000 });
  const previa = (p) => tx(p, '.rel-previa');
  const ultimo = (p) => p.evaluate(() => { const r = window.__rel.pop(); window.__rel = []; return r; });

  const a = await abrir(360);
  if (a.velho) { console.log('FALHOU: não há a vista 🖨 Relatórios neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  const p = a.page;
  check('🖨 Relatórios abre na semana atual (07/12, ainda sem contagem que fecha)', /Semana de 07\/12 a 13\/12\/2026/.test(await tx(p, '.rel-periodo')) && /Divergência: — — sai com a contagem que fecha/.test(await previa(p)), await previa(p));
  check('semana aberta: lojas por consumo, sem lista de "sem fechamento"', /Lojas \(sem contagem que fecha ainda — por consumo\): 1\. /.test(await previa(p)) && !/sem fechamento/.test(await previa(p)), await previa(p));
  check('não dá pra avançar pro futuro (› desabilitado)', await p.$eval('[data-rel-nav="1"]', b => b.disabled));
  await p.click('[data-rel-nav="-1"]'); await espera(p, '30/11');
  let t = await previa(p);
  check('semana 30/11 (rede): estoque R$ 702 em 2 lojas, consumo R$ 66 × entradas dos mesmos itens R$ 72, perdas R$ 9', /Estoque \(contagem mais recente\): R\$ 702 · 2 loja\(s\)/.test(t) && /Consumo teórico: R\$ 66 × entradas dos mesmos itens: R\$ 72/.test(t) && /Entradas \(todos os itens com custo\): R\$ 72 · Perdas \(avarias\): R\$ 9/.test(t), t);
  check('divergência −R$ 53 (2 fechamentos), igual ao 📊 Painel', /Divergência: −R\$ 53 \(2 fechamento\(s\) de loja-semana\)/.test(t), t);
  check('ranking de lojas: maior falta primeiro (Guarulhos −28, Bangu −25), as sem contagem no fim', /Lojas \(maior falta primeiro\): 1\. Guarulhos: divergência −R\$ 28 · consumo R\$ 12 × entradas R\$ 0/.test(t) && /2\. Bangu: divergência −R\$ 25 · consumo R\$ 54 × entradas R\$ 72/.test(t) && /3\. \S+.*: sem a contagem que abre/.test(t), t);
  check('top consumo e maior falta iguais ao Painel (Coca R$ 48 / −R$ 43)', /1\. coca cola LT 350ml cx c\/ 12 — R\$ 48/.test(t) && /Maior falta: 1\. coca cola LT 350ml cx c\/ 12 — −R\$ 43/.test(t), t);
  check('Maglia fora', !/Maglia/i.test(t) && !/Maglia/i.test(await tx(p, '.rel-loja')));
  await p.click('[data-rel-acao="pdf"]'); let r = await ultimo(p);
  check('📄 PDF: a coluna de entradas da tabela de lojas é a dos mesmos itens (explicada no rodapé)', r && /<th>Entradas\*<\/th>/.test(r.pdf.html) && /\*Entradas dos mesmos itens que o consumo calcula/.test(r.pdf.html) && r.pdf.kpis[1].sub === 'entradas dos mesmos itens R$ 72');
  check('📄 PDF: título "Estoque — Rede", 3 KPIs e tabela de lojas com situação (Bangu ✅ pronta pra fechar)', r && r.pdf && r.pdf.titulo === 'Estoque — Rede' && r.pdf.kpis.length === 3 && r.pdf.kpis[2].valor === '−R$ 53' && /Lojas — maior falta primeiro/.test(r.pdf.html) && /Bangu.*✅ pronta pra fechar/.test(r.pdf.html), r && r.pdf && { k: r.pdf.kpis });
  await p.click('[data-rel-acao="wpp"]'); r = await ultimo(p);
  check('📲 WhatsApp: abre wa.me com o mesmo texto da prévia', r && /^https:\/\/wa\.me\/\?text=/.test(r.wpp) && /Divergência: −R\$ 53/.test(decodeURIComponent(r.wpp.split('text=')[1])));
  await p.click('[data-rel-acao="pdfwpp"]'); r = await ultimo(p);
  check('📄📲 PDF no Whats: manda o mesmo PDF pro compartilhar', r && r.pdfwpp && r.pdfwpp.titulo === 'Estoque — Rede');

  await p.selectOption('.rel-loja', 'bangu'); await espera(p, 'Estoque — Bangu');
  t = await previa(p);
  check('por loja (Bangu 30/11): estoque R$ 542, divergência −R$ 25, sem ranking de lojas', /Estoque — Bangu/.test(t) && /R\$ 542/.test(t) && /Divergência: −R\$ 25/.test(t) && !/Lojas \(maior falta/.test(t), t);
  await p.click('[data-rel-acao="pdf"]'); r = await ultimo(p);
  check('PDF da loja traz o item por item com Dif. R$ (Coca −R$ 25 após contado) e os pendentes', r && /Item por item/.test(r.pdf.html) && /<th>Dif\. R\$<\/th>/.test(r.pdf.html) && /Pendentes — o motor não calcula/.test(r.pdf.html), r && r.pdf && r.pdf.html.slice(0, 300));

  // ── 📋 Fichas (mesma semana 30/11, rede) ──
  await p.selectOption('.rel-loja', ''); await p.waitForFunction(() => /Estoque — Rede/.test((document.querySelector('.rel-previa') || {}).innerText || ''));
  await p.click('[data-rel-qual="fichas"]'); await espera(p, 'Fichas — Rede');
  t = await previa(p);
  check('📋 Fichas (rede, 30/11): 92% dos vendidos com ficha (45 de 49) e 80% dos itens calculados — igual ao 📊 Painel', /Vendidos com ficha: 92% \(45 de 49\)/.test(t) && /Itens do estoque calculados: 80% \(4 de 5, somando as lojas\)/.test(t), t);
  check('lista os vendidos sem ficha com quantidade e lojas (SUCO NATURAL — 4 · 1 loja)', /Vendidos SEM ficha — não descontam nada do estoque: 1\. SUCO NATURAL — 4 · 1 loja\(s\)/.test(t), t);
  check('ingrediente de ficha sem vínculo (SAL) e item que o motor não calcula (Maionese: conversão a confirmar)', /sem vínculo com o catálogo .*SAL/.test(t) && /Maionese Balde — conversão a confirmar/.test(t), t);
  check('loja sem a contagem que abre é dita (Campo Grande)', /Sem a contagem que abre \(fora daqui\):.*Campo Grande/.test(t), t);
  await p.click('[data-rel-acao="pdf"]'); r = await ultimo(p);
  check('📄 PDF de fichas: título, KPIs (92% · 1 sem ficha · 80%) e as seções (lojas, sem ficha, sem vínculo, pendentes, não contados)', r && r.pdf && r.pdf.titulo === 'Fichas — Rede' && r.pdf.kpis.map(k => k.valor).join('|') === '92%|1|80%' && /Lojas — mais vendido sem ficha primeiro/.test(r.pdf.html) && /Vendidos sem ficha \(1\)/.test(r.pdf.html) && /sem vínculo com o catálogo \(1\)/.test(r.pdf.html) && /Itens que o motor não calcula \(1\)/.test(r.pdf.html) && /Cebola/.test(r.pdf.html), r && r.pdf && { k: r.pdf.kpis });
  await p.click('[data-rel-acao="pdfwpp"]'); r = await ultimo(p);
  check('📄📲 PDF de fichas no Whats e 📲 texto também saem do relatório de fichas', r && r.pdfwpp && r.pdfwpp.titulo === 'Fichas — Rede');
  await p.selectOption('.rel-loja', 'guarulhos'); await espera(p, 'Fichas — Guarulhos');
  t = await previa(p);
  check('por loja (Guarulhos): todos os vendidos com ficha, sem coluna de lojas', /Vendidos com ficha: 100% \(3 de 3\)/.test(t) && /Todos os vendidos têm ficha\./.test(t) && !/loja\(s\)/.test(t.split('Todos')[1] || ''), t);
  await p.click('[data-rel-qual="estoque"]'); await espera(p, 'Estoque — Guarulhos');
  check('voltar pra 📦 Estoque mantém loja e período', /Estoque — Guarulhos/.test(await previa(p)) && /30\/11/.test(await tx(p, '.rel-periodo')));
  await p.selectOption('.rel-loja', ''); await p.click('[data-rel-tipo="mes"]'); await espera(p, 'Dez/2026');
  t = await previa(p);
  check('Mês Dez/2026 = só a semana que começa em dezembro (07/12); 30/11 fica no mês de novembro', /Dez\/2026/.test(await tx(p, '.rel-periodo')) && /^📦 \*Estoque — Rede\* Dez\/2026 \(só a semana de 07\/12\) Estoque/.test(t), t.slice(0, 200));
  await p.click('[data-rel-nav="-1"]'); await espera(p, 'Nov/2026');
  t = await previa(p);
  check('Mês Nov/2026 começa no motor (30/11): mesma conta da semana 30/11', /Divergência: −R\$ 53/.test(t) && /Consumo teórico: R\$ 66/.test(t), t.slice(0, 300));
  await p.click('[data-rel-tipo="tri"]'); await espera(p, 'Dez/2026–Fev/2027');
  check('Trimestre segue a regra do Painel: Dez–Fev (Set–Nov antes)', /Dez\/2026–Fev\/2027/.test(await tx(p, '.rel-periodo')));
  await p.click('[data-rel-nav="-1"]'); await espera(p, 'Set–Nov/2026');
  t = await previa(p);
  check('Set–Nov/2026 tem só a semana 30/11 do motor (antes não há vendas completas)', /Divergência: −R\$ 53/.test(t), t.slice(0, 200));
  await p.click('[data-rel-tipo="livre"]'); await p.waitForSelector('.rel-de');
  await p.fill('.rel-de', '2026-11-30'); await p.dispatchEvent('.rel-de', 'change');
  await p.waitForSelector('.rel-de'); await p.fill('.rel-ate', '2026-12-08'); await p.dispatchEvent('.rel-ate', 'change');
  await espera(p, 'Semana a semana');
  t = await previa(p);
  check('Livre 30/11–08/12: 2 semanas, semana a semana (30/11 −R$ 53 com 2/11 fechadas; 07/12 —)', /\(2 semanas que começam no período\)/.test(t) && /30\/11: entradas R\$ 72 · consumo R\$ 66 · divergência −R\$ 53 \(2\/11 fechadas\)/.test(t) && /07\/12: .*divergência — \(0\/11 fechadas\)/.test(t), t);
  check('no período, estoque = a contagem mais recente (não a soma das semanas)', !/R\$ 1\.404/.test(t));
  await p.fill('.rel-de', '2026-10-01'); await p.dispatchEvent('.rel-de', 'change');
  await p.fill('.rel-ate', '2026-11-20'); await p.dispatchEvent('.rel-ate', 'change');
  await espera(p, 'Nenhuma semana');
  await p.fill('.rel-de', '2026-12-14'); await p.dispatchEvent('.rel-de', 'change');
  await p.fill('.rel-ate', '2026-12-20'); await p.dispatchEvent('.rel-ate', 'change');
  await espera(p, 'primeira começa');
  check('datas: início depois do fim puxa o fim (campos mostram o que vale)', JSON.stringify(await p.evaluate(() => [document.querySelector('.rel-de').value, document.querySelector('.rel-ate').value])) === '["2026-12-14","2026-12-20"]');
  check('período que ainda não começou diz quando começa (14/12)', /Nenhuma semana do motor nesse período ainda — a primeira começa em 14\/12/.test(await tx(p, '.rel-vazio')));
  await p.fill('.rel-de', '2026-10-01'); await p.dispatchEvent('.rel-de', 'change');
  await p.fill('.rel-ate', '2026-11-20'); await p.dispatchEvent('.rel-ate', 'change');
  await espera(p, 'motor começa');
  check('período antes do motor diz isso, sem números inventados', /Nenhuma semana do motor nesse período \(o motor começa na semana de 30\/11\)/.test(await tx(p, '.rel-vazio')));
  check('360 px: a página não rola pro lado', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  check('nenhum erro de JavaScript', a.erros.length === 0, a.erros);
  await a.ctx.close();

  const d = await abrir(390, true);
  check('tema escuro: relatório desenha sem erro', d.erros.length === 0 && !!(await d.page.$('.rel-previa')), d.erros);
  await d.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
