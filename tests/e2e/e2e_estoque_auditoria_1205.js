// Auditoria do Estoque › Semana (05/12/2026). "Pode usar ×24 e fazer os itens 1, 2 e 3."
//   1. Entrega que passou do dia sem confirmação → card "🚚 N itens de entrega sem confirmar" na Home
//      da loja (em "Precisa de você hoje"), no dia seguinte, sem travar. Urgente na segunda
//      (dia da contagem) e quando a entrega já atravessou uma contagem. Maglia fora; falha de
//      rede não acusa.
//   2. Stella long neck: o fator 24 do Vendidos baixava 24 garrafas por garrafa vendida. Com o
//      catálogo no preço da caixa, fator 1 baixa 1 (a conta do motor é a mesma do Vendidos).
//   3. O copo de refrigerante do executivo sai da garrafa de 2 L, comum ou zero ("era sim o de
//      2l"): Guaraná 2 L comum + zero viram UMA linha (contagem e entrada somadas) e o
//      executivo baixa dela. Fica também o mecanismo "fora_estoque" do vínculo (insumo que só
//      entra no custo): não baixa estoque no controle semanal e a tela diz o que ficou de fora.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || process.env.ARQ || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 700)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (relogio, provs, falhar) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, relogio);
    const pedidos = [];
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      if (/gn_provisoes/.test(u) && /status=eq\.AGUARDANDO/.test(u)) {
        pedidos.push(u);
        if (falhar) return r.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
        const hoje = (u.match(/data_entrega=lt\.([\d-]+)/) || [])[1], de = (u.match(/data_entrega=gte\.([\d-]+)/) || [])[1];
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify((provs || []).filter(p => (!de || p.data_entrega >= de) && (!hoje || p.data_entrega < hoje))) });
      }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await page.waitForFunction(() => { try { return !!window.gnEstoque && typeof _renderContagemSegundaHome === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
      catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
    }
    return { ctx, page, erros, pedidos };
  };

  // ── 3 e 2: motor ─────────────────────────────────────────────────────────────────────
  const m = await abrir('2026-12-04T10:00:00', []);
  const temFn = await m.page.evaluate(() => typeof _renderEntregasConfHome === 'function');
  if (!temFn) { console.log('FALHOU: o card de entregas sem confirmar não existe neste arquivo (contraprova esperada — é novo)'); }
  const rodar = fora => m.page.evaluate((fora) => {
    // 06/12/2026: guaraná conta em LITROS — 2 L (cx 6 = 12 L, garrafa = 2 L) e 3 L (garrafa = 3 L).
    const conv = [{ item_id: 17, base: 'l', por_und_catalogo: 12, por_und_contagem: 2, status: 'confirmado' }, { item_id: 20, base: 'l', por_und_catalogo: 12, por_und_contagem: 2, status: 'confirmado' },
      { item_id: 18, base: 'l', por_und_catalogo: 18, por_und_contagem: 3, status: 'confirmado' }, { item_id: 21, base: 'l', por_und_catalogo: 12, por_und_contagem: 3, status: 'confirmado' },
      { item_id: 510, base: 'l', por_und_catalogo: 12, por_und_contagem: 3, status: 'confirmado' }, { item_id: 511, base: 'l', por_und_catalogo: 12, por_und_contagem: 2, status: 'confirmado' },
      { item_id: 512, base: 'un', por_und_catalogo: 24, por_und_contagem: 1, status: 'confirmado' },
      { item_id: 207, base: 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmado' }];
    const catPorId = { u17: { item: 17, und: 'CX', upc: 6, regiao: 'RJ' }, u20: { item: 20, und: 'CX', upc: 6, regiao: 'RJ' }, u18: { item: 18, und: 'CX', upc: 6, regiao: 'RJ' }, u510: { item: 510, und: 'CX', upc: 4, regiao: 'RJ' }, u511: { item: 511, und: 'CX', upc: 6, regiao: 'RJ' }, u512: { item: 512, und: 'CX', upc: 24, regiao: 'RJ' }, u207: { item: 207, und: 'KG', upc: 0, regiao: 'RJ' } };
    const catBase = { 17: { produto: 'Guaraná 2l cx c/ 6 unds', und: 'CX', und_por_caixa: 6, custo: null, regiao: 'RJ' }, 18: { produto: 'Guaraná 3l cx c/ 4 unds', und: 'CX', und_por_caixa: 6, custo: 42.72, regiao: 'RJ' }, 20: { produto: 'Guaraná zero 2l cx c/ 6 unds', und: 'CX', und_por_caixa: 6, custo: 50, regiao: 'RJ' }, 510: { produto: 'PEPSI NORMAL 3L', und: 'CX', und_por_caixa: 4, custo: 41.32, regiao: 'RJ' }, 511: { produto: 'PEPSI ZERO 2L', und: 'CX', und_por_caixa: 6, custo: 44.28, regiao: 'RJ' }, 512: { produto: 'ESTELLA PURE GOLD LN', und: 'CX', und_por_caixa: 24, custo: 152.16, regiao: 'RJ' }, 207: { produto: 'Carne de Sol', und: 'KG', custo: 50, regiao: 'RJ' } };
    const cat = { 20: { item_id: 20, produto: catBase[20].produto, und: 'CX', und_por_caixa: 6, custo: 50 }, 512: { item_id: 512, produto: catBase[512].produto, und: 'CX', und_por_caixa: 24, custo: 152.16 }, 207: { item_id: 207, produto: 'Carne de Sol', und: 'KG', custo: 50 } };
    const fichas = { 61: { num: 61, nome: 'NHOQUE EXE', ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.2, und: 'KG' }, { insumo: 'REFRIGERANTE', qtd: 0.3, und: 'L' }] } };
    const vinc = { 'CARNE DE SOL': { tipo: 'catalogo', item_id: 207, fator: 1, status: 'confirmado' },
      'REFRIGERANTE': { tipo: 'catalogo', item_id: 20, fator: 0.5, status: 'confirmado', fora_estoque: fora } };
    const fd = { fichas, cat, vinc };
    const cad = [{ id: 'exe_nhoque', grupo: 'cardapio', nome: 'NHOQUE EXE', ativo: true, ficha_num: 61, custo_fator: 1 },
      { id: 'beb_stella_pure_gold', grupo: 'bebida', nome: 'STELLA PURE GOLD LN', ativo: true, custo_item_id: 512, custo_fator: 1 }];
    const e = { loja: { slug: 'bangu', userKey: 'BANGU' }, A: { data: '2026-11-30' }, F: null, ate: '2026-12-03', conv, catPorId, catBase, catReg: catBase, fd, cad,
      contA: [{ catalogo_id: 'u17', atual: 4 }, { catalogo_id: 'u20', atual: 12 }, { catalogo_id: 'u18', atual: 2 }, { catalogo_id: 'u510', atual: 2 }, { catalogo_id: 'u511', atual: 1 }, { catalogo_id: 'u512', atual: 30 }, { catalogo_id: 'u207', atual: 20 }], contF: [], rec: [{ catalogo_id: 'u17', qtd: 1, ts: '2026-12-02T15:00:00Z' }], pend: [],
      vend: [{ data: '2026-12-01', itens: { exe_nhoque: { q: 40 }, beb_stella_pure_gold: { q: 13 } } }], avarias: [], transf: [], ajustes: [], rod: [] };
    const res = gnEstoque.calcularSemana(e), it = id => res.itens.find(i => i.item_id === id) || null;
    // O mesmo insumo, no caminho do custo/CMV (sem out.est), continua consumindo o item.
    const o = { itens: {}, base: {}, nao: {}, semFicha: {} }; gnEstoque.expandirFicha(fd, 61, 40, o);
    const g = it(20), s = it(512), c = it(207);
    return { g: g && { cons: g.cons, teo: g.teo, ini: g.ini, ent: g.ent, produto: g.produto }, tem17: !!it(17) || !!it(18) || !!it(510) || !!it(511), s: s && { cons: s.cons, teo: s.teo }, c: c && { cons: c.cons }, fora: res.foraEstoque || null, custo20: o.itens[20] || 0 };
  }, fora);
  const r = await rodar(false), rf = await rodar(true);
  check('Guaraná + Pepsi 2 L / 3 L numa linha só, em litros (nenhuma linha separada)', r.g && /Guaraná \+ Pepsi 2 L \/ 3 L/.test(r.g.produto) && !r.tem17, r);
  check('…com a contagem somada em litros (guaraná 4 × 2 + 12 × 2 + 2 × 3 + Pepsi 2 × 3 + 1 × 2 = 46 L) e a entrada do comum (1 cx = 12 L)', r.g && r.g.ini === 46 && r.g.ent === 12, r.g);
  check('…e o executivo baixa o copo de 300 ml: 40 × 0,3 = 12 L (teórico 46 + 12 − 12 = 46)', r.g && Math.abs(r.g.cons - 12) < 1e-9 && Math.abs(r.g.teo - 46) < 1e-9, r.g);
  check('…o resto da ficha baixa normal (carne de sol 40 × 0,2 = 8 kg) e nada fica "só no custo"', r.c && Math.abs(r.c.cons - 8) < 1e-9 && !Object.keys(r.fora || {}).length, r);
  check('mecanismo fora_estoque: o insumo marcado não baixa estoque (consumo 0) e a semana diz o que ficou de fora (12)', rf.g && rf.g.cons === 0 && rf.fora && Math.abs((rf.fora.REFRIGERANTE || 0) - 12) < 1e-9, rf);
  check('…mas no caminho do custo (CMV) continua contando: 6 garrafas', Math.abs(rf.custo20 - 6) < 1e-9, rf.custo20);
  check('Stella long neck com fator 1: 13 vendidas baixam 13 (não 312)', r.s && r.s.cons === 13 && r.s.teo === 17, r.s);
  check('nenhum erro de JavaScript (motor)', m.erros.length === 0, m.erros);
  await m.ctx.close();

  // ── 1: card na Home ──────────────────────────────────────────────────────────────────
  const PROVS = [
    { fornecedor: 'HUMBERTO', data_entrega: '2026-12-01', data_entrega_fim: null },
    { fornecedor: 'HUMBERTO', data_entrega: '2026-12-02', data_entrega_fim: null },
    { fornecedor: 'COCA COLA', data_entrega: '2026-12-03', data_entrega_fim: null },
    { fornecedor: 'AMBEV', data_entrega: '2026-12-03', data_entrega_fim: '2026-12-06' },   // período ainda aberto: não venceu
    { fornecedor: 'PMG', data_entrega: '2026-12-04', data_entrega_fim: null },              // hoje: não venceu
  ];
  const card = async (relogio, loja, provs, falhar) => {
    const c = await abrir(relogio, provs, falhar);
    const out = await c.page.evaluate(async (lj) => {
      if (typeof _renderEntregasConfHome !== 'function') return { txt: '', info: '', falta: true };
      await _renderEntregasConfHome(true, { loja: lj }, false);
      const el = document.getElementById('entregas-conf-home-card');
      const precisa = document.getElementById('home-org-acao') || document.body;
      return { txt: el ? el.innerText.replace(/\s+/g, ' ') : '', info: el ? el.dataset.homeInfo || '' : '', onclick: (el && el.querySelector('.entregas-conf-card') || {}).getAttribute ? el.querySelector('.entregas-conf-card').getAttribute('onclick') : '', larg: document.documentElement.scrollWidth };
    }, loja);
    out.pedidos = c.pedidos; out.erros = c.erros; await c.ctx.close(); return out;
  };
  const sex = await card('2026-12-04T09:00:00', 'BANGU', PROVS);
  check('sexta 04/12: 3 entregas vencidas (o período ainda aberto e a de hoje ficam fora)', /3 itens de entrega sem confirmar/.test(sex.txt) && /"n":3/.test(sex.info), sex);
  check('diz o porquê (o estoque só conta o confirmado; sobra que não existe) e lista os fornecedores', /só conta o que foi confirmado/.test(sex.txt) && /HUMBERTO \(2\)/.test(sex.txt) && /COCA COLA \(1\)/.test(sex.txt) && !/AMBEV|PMG/.test(sex.txt), sex.txt);
  check('vai pra "Precisa de você", não urgente no meio da semana', /"urgente":false/.test(sex.info) && /🚚/.test(sex.info), sex.info);
  check('tocar abre a aba Entrega do app Lojas', /gn-lojas\.html\?tab=entrega/.test(sex.onclick || ''), sex.onclick);
  check('a consulta é da loja, só AGUARDANDO, desde 30/11 e antes de hoje', sex.pedidos.some(u => /loja_slug=eq\.bangu/.test(u) && /data_entrega=gte\.2026-11-30/.test(u) && /data_entrega=lt\.2026-12-04/.test(u) && /exclusao_solicitada_em=is\.null/.test(u)), sex.pedidos);
  check('cabe em 390 px', sex.larg <= 390, sex.larg);
  const seg = await card('2026-12-07T09:00:00', 'BANGU', PROVS);
  check('segunda 07/12 (dia da contagem): urgente, e avisa quantas já passaram por uma contagem', /"urgente":true/.test(seg.info) && /5 itens de entrega sem confirmar/.test(seg.txt) && /5 já passaram por uma contagem/.test(seg.txt), seg);
  const ter = await card('2026-12-08T09:00:00', 'BANGU', [{ fornecedor: 'HUMBERTO', data_entrega: '2026-12-07', data_entrega_fim: null }]);
  check('terça com entrega só desta semana: aparece, sem urgência', /1 item de entrega sem confirmar/.test(ter.txt) && /"urgente":false/.test(ter.info), ter);
  const vazio = await card('2026-12-04T09:00:00', 'BANGU', []);
  check('nada vencido: o card some', vazio.txt === '', vazio);
  const mag = await card('2026-12-04T09:00:00', 'MAGLIA', PROVS);
  check('Maglia: não aparece (pedido não citou a Maglia)', mag.txt === '' && !mag.pedidos.length, mag);
  const caiu = await card('2026-12-04T09:00:00', 'BANGU', PROVS, true);
  check('consulta falhou: não acusa nada', caiu.txt === '', caiu);
  check('nenhum erro de JavaScript (Home)', [sex, seg, ter, vazio, mag, caiu].every(x => !x.erros.length), [sex, seg, ter, vazio, mag, caiu].map(x => x.erros));

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
