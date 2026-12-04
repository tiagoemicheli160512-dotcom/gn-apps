// Estoque inteligente — Etapa B, a base (03/12/2026). "Primeiro audite. Depois apresente o
// diagnóstico. Só então inicie a implementação por etapas." A Etapa B deixa a base confiável:
// a contagem de segunda que JÁ existe é a da semana (seg; ter/qua = atrasada; contagem avulsa
// pequena não conta), entregas sem conferência à vista, conversão de embalagem pra kg/L/un
// (caixa: pedido em caixas, contagem em unidades) e nomes de avarias/transferências ligados ao
// catálogo. O que está pendente o motor não usa (converter devolve null).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const CONV = [
  { item_id: 37, base: 'un', por_und_catalogo: 12, por_und_contagem: 1, status: 'auto', obs: null },
  { item_id: 93, base: 'kg', por_und_catalogo: 15, por_und_contagem: 15, status: 'auto', obs: null },
  { item_id: 270, base: 'un', por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmar', obs: 'BB sem peso/volume no nome: quanto pesa 1 bb?' },
  { item_id: 300, base: 'un', por_und_catalogo: 1, por_und_contagem: 1, status: 'sem_controle', obs: 'utilidade' },
];
const CAT = [
  { item_id: 37, origem_item_id: null, produto: 'coca cola LT 350ml cx c/ 12 unds', und: 'CX', und_por_caixa: 12, grupo: 'BEBIDAS', regiao: 'RJ', custo: 39.35 },
  { item_id: 93, origem_item_id: null, produto: 'Limão saco 15 kg', und: 'SC', und_por_caixa: null, grupo: 'PERECÍVEIS', regiao: 'RJ', custo: 130 },
  { item_id: 270, origem_item_id: null, produto: 'Maionese Balde', und: 'BB', und_por_caixa: null, grupo: 'MERCEARIA', regiao: 'RJ', custo: 60 },
  { item_id: 300, origem_item_id: null, produto: 'Detergente 5 l', und: 'UND', und_por_caixa: null, grupo: 'UTILIDADES', regiao: 'RJ', custo: 20 },
];
const VINC = [
  { insumo: 'LIMÃO', tipo: 'catalogo', item_id: 93, ficha: null, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'COCA-COLA LATA', tipo: 'catalogo', item_id: 37, ficha: null, fator: 1, status: 'auto', origens: ['avaria'] },
  { insumo: 'CARNE ALMOCO FUNCIONARIOS', tipo: 'nenhum', item_id: null, ficha: null, fator: 1, status: 'sem_vinculo', obs: 'diga qual carne', origens: ['avaria'] },
  { insumo: 'DOCE DE GOIABADA', tipo: 'catalogo', item_id: 270, ficha: null, fator: 1, status: 'conferir', origens: ['avaria', 'transferencia'] },
];
// Semana 30/11: Bangu na segunda (235); Guarulhos na terça (223) com uma avulsa de 45 na
// segunda; Campo Grande sem contagem (só 4 itens de carne na quarta). Semana 23/11: todas seg.
const RESUMO = [
  { loja_slug: 'bangu', data_contagem: '2026-11-30', itens: 235 }, { loja_slug: 'bangu', data_contagem: '2026-12-01', itens: 7 },
  { loja_slug: 'guarulhos', data_contagem: '2026-11-30', itens: 45 }, { loja_slug: 'guarulhos', data_contagem: '2026-12-01', itens: 223 },
  { loja_slug: 'campo_grande', data_contagem: '2026-12-02', itens: 4 },
  { loja_slug: 'bangu', data_contagem: '2026-11-23', itens: 239 }, { loja_slug: 'guarulhos', data_contagem: '2026-11-24', itens: 226 }, { loja_slug: 'campo_grande', data_contagem: '2026-11-23', itens: 241 },
];
const PEND = [{ loja_slug: 'bangu', semana: '2026-11-23', status: 'AGUARDANDO', n: 23, valor: 8070.49 }, { loja_slug: 'bangu', semana: '2026-11-23', status: 'SEM_CONFIRMACAO', n: 2, valor: 100 }];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (mestre) => {
    const ctx = await browser.newContext({ viewport: { width: 380, height: 900 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-03T10:00:00');
    const rpcs = [];
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), j = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/rpc\/gn_estoque_conversao_salvar/.test(u)) { const b = JSON.parse(q.postData()); rpcs.push(['conv', b]); return j(Object.assign({}, CONV.find(c => c.item_id === b.p_item_id), b.p_dados)); }
      if (/rpc\/gn_ficha_vinculo_salvar/.test(u)) { const b = JSON.parse(q.postData()); rpcs.push(['nome', b]); return j(Object.assign({ insumo: b.p_insumo }, b.p_dados)); }
      if (/gn_estoque_conversao/.test(u)) return j(CONV);
      if (/gn_catalogo/.test(u)) return j(CAT);
      if (/gn_fichas_vinculos/.test(u)) return j(VINC);
      if (/gn_contagens_resumo/.test(u)) return j(RESUMO);
      if (/gn_entregas_pendentes_resumo/.test(u)) return j(PEND);
      return j([]);
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    if (!(await page.evaluate(() => !!window.gnEstoque && DASH_GRUPOS.some(g => g.abas.some(a => a[0] === 'estoque'))))) return { ctx, falta: true };
    await page.evaluate((mestre) => {
      session = { id: 1, nome: mestre ? 'Tiago' : 'Renata', cargo: mestre ? 'mestre' : 'supervisor', loja: 'GERAL', permissoes: { master: mestre } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _setDashTab('estoque');
    }, mestre);
    await page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return n && /📦 Estoque/.test(n.innerText) && !/Carregando/.test(n.innerText); }, null, { timeout: 15000 });
    return { ctx, page, erros, rpcs };
  };
  const txt = p => p.evaluate(() => document.getElementById('estoque-painel').innerText.replace(/\s+/g, ' '));
  const a = await abrir(true);
  if (a.falta) { console.log('FALHOU: a aba Estoque não existe neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }

  // 1. Regras, direto.
  const k = await a.page.evaluate(RESUMO => {
    const o = gnEstoque.contagemOficial(RESUMO, '2026-11-30');
    const c = { 37: { por_und_catalogo: 12, por_und_contagem: 1, status: 'auto' }, 270: { por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmar' } };
    return { o, seg: gnEstoque.semanaIni('2026-12-03'), segDom: gnEstoque.semanaIni('2026-12-06'),
      cxPed: gnEstoque.converter(3, c[37], 'catalogo'), cxCont: gnEstoque.converter(91, c[37], 'contagem'), conf: gnEstoque.converter(2, c[270], 'catalogo') };
  }, RESUMO);
  check('semana de segunda a domingo (qui 03/12 e dom 06/12 → seg 30/11)', k.seg === '2026-11-30' && k.segDom === '2026-11-30', k);
  check('Bangu contou na segunda (235 itens): é a contagem da semana', k.o.bangu && k.o.bangu.data === '2026-11-30' && k.o.bangu.dia === 'seg' && !k.o.bangu.atrasada, k.o.bangu);
  check('Guarulhos: a avulsa de 45 na segunda não vale; a da semana é a de terça (223), marcada atrasada', k.o.guarulhos && k.o.guarulhos.data === '2026-12-01' && k.o.guarulhos.atrasada, k.o.guarulhos);
  check('Campo Grande só com 4 itens de carne na quarta: sem contagem da semana', !k.o.campo_grande, k.o.campo_grande);
  check('caixa: 3 cx no pedido = 36 un; 91 contadas = 91 un', k.cxPed === 36 && k.cxCont === 91, k);
  check('conversão a confirmar não é usada (null — o motor não chuta)', k.conf === null, k.conf);

  // 2. Tela.
  check('aba no grupo DRE, sem o seletor de período (a semana é a unidade)', await a.page.evaluate(() => JSON.stringify(_dashGrupoDe('estoque').abas.map(x => x[0])) === '["dre","fichas","cmvteo","custo","estoque"]' && !document.querySelector('#dash-section .period-row')));
  // Desde a Etapa C a aba abre na 🧮 Semana; a contagem é a vista ao lado.
  await a.page.click('[data-est-vista="contagem"]');
  let t = await txt(a.page);
  check('contagem da semana por loja: Bangu ✓ seg 30/11 · Guarulhos ⚠ ter 01/12 · Campo Grande ✗ sem', /Bangu.*✓ seg 30\/11/.test(t) && /Guarulhos.*⚠ ter 01\/12/.test(t) && /Campo Grande.*✗ sem/.test(t), t.slice(0, 900));
  check('no celular (380 px) a página não rola pro lado', await a.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  await a.page.click('[data-est-vista="entregas"]');
  t = await txt(a.page);
  check('entregas sem conferência: Bangu, semana 23/11, 25 · R$ 8.170', /Bangu.*25 · R\$ 8\.170/.test(t), t.slice(0, 700));
  await a.page.click('[data-est-vista="conv"]');
  t = await txt(a.page);
  check('conversões: abre nas "a confirmar", com o motivo (Maionese Balde)', /Maionese Balde/.test(t) && /quanto pesa 1 bb/.test(t) && !/Limão saco/.test(t), t.slice(0, 600));
  await a.page.click('[data-est-filtro="todas"]');
  t = await txt(a.page);
  check('"Todas": caixa mostra 1 cx = 12 un e 1 contada = 1 un; saco 15 kg = 15 kg', /1 cx = 12 un · 1 contada = 1 un/.test(t) && /1 sc = 15 kg · 1 contada = 15 kg/.test(t), t.slice(0, 900));
  await a.page.click('[data-est-filtro="confirmar"]');
  await a.page.fill('.est-conv[data-item="270"] .cv-c', '3,5'); await a.page.fill('.est-conv[data-item="270"] .cv-n', '3,5');
  await a.page.selectOption('.est-conv[data-item="270"] .cv-b', 'kg');
  await a.page.click('[data-conv-salvar="270"]');
  for (let i = 0; i < 40 && !a.rpcs.length; i++) await a.page.waitForTimeout(100);
  const r1 = (a.rpcs[0] || [])[1] || {};
  check('salvar a conversão grava base kg, 3,5 / 3,5, confirmada, com quem', r1.p_item_id === 270 && r1.p_dados && r1.p_dados.base === 'kg' && r1.p_dados.por_und_catalogo === 3.5 && r1.p_dados.status === 'confirmado' && r1.p_por === 'Tiago', r1);
  await a.page.click('[data-est-vista="nomes"]');
  t = await txt(a.page);
  check('nomes: só os de avaria/transferência, pendentes primeiro (sem vínculo antes de conferir)', t.indexOf('CARNE ALMOCO FUNCIONARIOS') >= 0 && t.indexOf('CARNE ALMOCO') < t.indexOf('DOCE DE GOIABADA') && !/LIMÃO →/.test(t), t.slice(0, 700));
  await a.page.fill('.est-nome[data-insumo="DOCE DE GOIABADA"] .nm-cat', '93 · Limão saco 15 kg');
  await a.page.fill('.est-nome[data-insumo="DOCE DE GOIABADA"] .nm-fator', '0,5');
  await a.page.click('[data-nome-salvar="DOCE DE GOIABADA"]');
  for (let i = 0; i < 40 && a.rpcs.length < 2; i++) await a.page.waitForTimeout(100);
  const r2 = (a.rpcs[1] || [])[1] || {};
  check('ligar um nome grava pelo mesmo vínculo das fichas (item 93, fator 0,5, confirmado)', r2.p_insumo === 'DOCE DE GOIABADA' && r2.p_dados && r2.p_dados.tipo === 'catalogo' && r2.p_dados.item_id === 93 && r2.p_dados.fator === 0.5 && r2.p_dados.status === 'confirmado', r2);
  check('nenhum erro de JavaScript (mestre)', a.erros.length === 0, a.erros);
  await a.ctx.close();

  const s = await abrir(false);
  await s.page.click('[data-est-vista="conv"]');
  check('quem não é mestre vê a base, sem os campos de correção', await s.page.evaluate(() => !!document.querySelector('.est-conv') && !document.querySelector('[data-conv-salvar]')));
  check('nenhum erro de JavaScript (supervisor)', s.erros.length === 0, s.erros);
  await s.ctx.close();
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
