// Estoque inteligente — Etapa C: o motor da semana (03/12/2026).
// Respostas do dono: "conta antes de abrir" (as vendas do dia da contagem já são da semana
// nova); contagem na terça só quando a segunda é feriado — "o estoquista não trabalha" — e aí
// a venda de segunda fica na semana que fecha; entrega sem conferência só aparece ("não, porque
// a venda já aconteceu"); cobrar a contagem de segunda de quem não fez ("pode").
// Cobra:
//   · a conta: inicial + entradas ± transferências − avarias − vendas × ficha (descendo pela
//     sub-ficha até a matéria-prima), na unidade-base da conversão; diferença = contado − teórico;
//   · a janela: do dia da contagem que abre (inclusive) ao da que fecha (exclusive);
//   · o que não dá pra calcular NÃO vira número: conversão a confirmar, item que a loja não
//     conta, venda sem ficha, ingrediente sem vínculo — tudo listado à parte;
//   · terça depois de segunda-feriado não é atraso (Finados, 02/11/2026);
//   · a tela (Painel › 📦 Estoque › 🧮 Semana) e a cobrança no card da Home.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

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
  { loja: 'BANGU', av: { BANGU: [{ id: 'a1', ts: '2026-12-03T20:00:00Z', qtd: 3, insumo: 'COCA-COLA LATA' }, { id: 'a2', ts: '2026-12-03T20:00:00Z', qtd: 1, insumo: 'CARNE ALMOCO FUNCIONARIOS' },
    // Lançados HOJE (08/12, semana de 07/12 aberta até 07/12): não entram na conta, ficam listados.
    { id: 'a3', ts: '2026-12-08T12:05:00Z', qtd: 2, insumo: 'COCA-COLA LATA' },
    { id: 'st1', ts: '2026-12-08T12:20:00Z', qtd: 17.1, insumo: 'CARNE SECA', unidade: 'KG', tipo: 'saida_terceiro', terceiro: 'MAGLIA', status: 'pendente' },
    { id: 'cx', ts: '2026-12-08T12:30:00Z', qtd: 5, insumo: 'COCA-COLA LATA', status: 'cancelado' }] }, tr: {} },
  { loja: 'CAXIAS', av: {}, tr: { 'CAXIAS|2026-11-30': [{ id: 't1', data: '2026-12-04T15:00:00Z', qtd: 6, insumo: 'COCA-COLA LATA', origem: 'CAXIAS', destino: 'BANGU', confirmadoOrigem: true, confirmadoDestino: false }] } },
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (relogio) => {
    const ctx = await browser.newContext({ viewport: { width: 380, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, relogio);
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      const eq = (campo) => (u.match(new RegExp(campo + '=eq\\.([^&]+)')) || [])[1];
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
    return { ctx, page, erros };
  };

  const a = await abrir('2026-12-08T10:00:00');
  if (!(await a.page.evaluate(() => typeof gnEstoque.carregarSemana === 'function'))) {
    console.log('FALHOU: o motor da semana não existe neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  // 1. A conta, direto no motor (carregarSemana com o banco simulado).
  const S = await a.page.evaluate(async () => {
    const s = await gnEstoque.carregarSemana('2026-11-30');
    const b = s.lojas.find(x => x.loja.lojaSlug === 'bangu'), g = s.lojas.find(x => x.loja.lojaSlug === 'guarulhos'), cg = s.lojas.find(x => x.loja.lojaSlug === 'campo_grande');
    const it = id => { const i = b.res.itens.find(x => x.item_id === id); return i ? { ini: i.ini, ent: i.ent, trIn: i.trIn, av: i.av, cons: +i.cons.toFixed(4), teo: +i.teo.toFixed(4), fim: i.fim, dif: i.dif == null ? null : +i.dif.toFixed(4), calc: i.calculado, nc: !!i.naoContado, mot: Object.keys(i.motivos), entPend: i.entPend } : null; };
    return { A: b.A, F: b.F, coca: it(37), arroz: it(179), limao: it(93), maio: it(270), cebola: it(80), det: it(300), dias: b.res.diasVenda, semFicha: b.res.semFicha.map(x => x.nome + ':' + x.q),
      nao: b.res.naoCalc, trSemConf: b.res.trSemConf, gA: g.A, gCoca: g.res.itens.find(x => x.item_id === 37), gDias: g.res.diasVenda, cg: cg.motivo,
      antes: await gnEstoque.carregarSemana('2026-11-23') };
  });
  check('Bangu: abre na contagem de seg 30/11 e fecha na de seg 07/12', S.A.data === '2026-11-30' && S.F && S.F.data === '2026-12-07', { A: S.A, F: S.F });
  check('Coca: 100 contadas + 24 (2 cx conferidas na quarta) + 6 transferidas de Caxias − 3 avarias − 12 vendidas = 115 teórico', S.coca && S.coca.ini === 100 && S.coca.ent === 24 && S.coca.trIn === 6 && S.coca.av === 3 && S.coca.cons === 12 && S.coca.teo === 115, S.coca);
  check('Coca: contou 110 na segunda seguinte → diferença −5', S.coca && S.coca.fim === 110 && S.coca.dif === -5, S.coca);
  check('a caixa conferida no dia 07/12 e as vendas de 07/12 são da semana nova (não entram)', S.coca && S.coca.ent === 24 && S.dias.join() === '2026-11-30,2026-12-01', { ent: S.coca && S.coca.ent, dias: S.dias });
  check('arroz desce pela sub-ficha: 30 pratos × 0,2 kg pronto = 6 kg pronto = 3 kg de arroz cru (rende 5 com 2,5)', S.arroz && S.arroz.cons === 3 && S.arroz.teo === 47 && S.arroz.dif === -2, S.arroz);
  check('limão: 30 × 0,05 = 1,5 kg; entrega sem conferência marcada no item (não entra na conta)', S.limao && S.limao.cons === 1.5 && S.limao.teo === 8.5 && S.limao.entPend === 1 && S.limao.ent === 0, S.limao);
  check('conversão a confirmar (maionese): NÃO calcula — pendente com o motivo', S.maio && !S.maio.calc && S.maio.mot.includes('convConfirmar'), S.maio);
  check('cebola: a ficha usa, a loja não conta na segunda → "não contado", com o consumo (0,6 kg), sem diferença inventada', S.cebola && S.cebola.nc && !S.cebola.calc && Math.abs(S.cebola.cons - 0.6) < 1e-9, S.cebola);
  check('utilidade (detergente, sem controle) fica fora do motor', S.det === null, S.det);
  check('venda sem ficha (suco) e ingrediente sem vínculo (sal) aparecem à parte', S.semFicha.join() === 'SUCO NATURAL:4' && Math.abs((S.nao.vendas.SAL || 0) - 0.3) < 1e-9, { semFicha: S.semFicha, nao: S.nao });
  check('avaria com nome sem vínculo ("carne almoço funcionários") não vira número — fica listada', 'CARNE ALMOCO FUNCIONARIOS' in S.nao.avarias, S.nao.avarias);
  check('transferência sem a confirmação das duas lojas entra (foi registrada) e é contada como aviso', S.trSemConf === 1, S.trSemConf);
  check('Guarulhos contou na terça 01/12 (segunda não foi feriado): atrasada, e a venda de segunda 30/11 fica na semana anterior', S.gA.data === '2026-12-01' && S.gA.atrasada && S.gDias.join() === '2026-12-01' && S.gCoca && S.gCoca.cons === 3, { A: S.gA, dias: S.gDias, cons: S.gCoca && S.gCoca.cons });
  check('Campo Grande sem contagem: a semana não abre (sem número)', /sem a contagem/.test(S.cg || ''), S.cg);
  check('semana antes de 30/11 (vendas só de carne/Coca/chopp): o motor não calcula', S.antes && S.antes.antes === true, S.antes);

  // 2. Terça depois de segunda-feriado (Finados, seg 02/11/2026) não é atraso.
  const fer = await a.page.evaluate(() => gnEstoque.contagemOficial([{ loja_slug: 'bangu', data_contagem: '2026-11-03', itens: 230 }, { loja_slug: 'caxias', data_contagem: '2026-11-11', itens: 230 }], '2026-11-02').bangu);
  check('terça 03/11 depois de Finados (seg 02/11): contagem da semana, sem atraso, com o feriado', fer && fer.data === '2026-11-03' && !fer.atrasada && fer.feriado === 'Finados', fer);

  // 3. A tela: Painel › 📦 Estoque abre na 🧮 Semana.
  await a.page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _setDashTab('estoque');
  });
  // Abre na semana de HOJE (08/12, ainda sem a contagem que fecha); vai pra 🧮 Semana e volta uma (‹) pra 30/11.
  await a.page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return n && /Semana de 07\/12/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
  await a.page.click('[data-est-vista="semana"]');   // desde a Etapa G o Estoque abre no 📊 Painel
  await a.page.waitForFunction(() => /Itens calc/.test(document.getElementById('estoque-painel').innerText), null, { timeout: 15000 });
  await a.page.click('[data-sem-nav="-7"]');
  await a.page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return /Semana de 30\/11/.test(n.innerText) && /Itens calc/.test(n.innerText); }, null, { timeout: 15000 });
  const tx = () => a.page.evaluate(() => document.getElementById('estoque-painel').innerText.replace(/\s+/g, ' '));
  let t = await tx();
  check('Semana 30/11: Bangu ✓ seg 30/11 → 07/12, 2/7 dias com vendas; Guarulhos ⚠ ter; Campo Grande ✗ sem contagem', /Bangu ✓ seg 30\/11 → 07\/12 2\/7/.test(t) && /Guarulhos ⚠ ter 01\/12/.test(t) && /Campo Grande ✗ sem a contagem/.test(t), t.slice(0, 900));
  await a.page.click('[data-sem-loja="bangu"]');
  t = await tx();
  // 04/12/2026: "colocar em ordem alfabética os itens" — antes era maior diferença primeiro.
  check('detalhe de Bangu: Coca 100 / 24 / +6 / −3 / 12 / 115 / 110 / −5,0, em ordem alfabética (Arroz antes da coca)', /coca cola LT 350ml cx c\/ 12 un 100,0 24,0 \+6,0 −3,0 12,0 115,0 110,0 -5,0/.test(t) && t.indexOf('Arroz') < t.indexOf('coca cola'), t.slice(0, 900));
  const lin = await a.page.evaluate(() => [...document.querySelectorAll('#estoque-painel tr.est-lin')].map(tr => ({ nome: tr.cells[0].innerText.trim(), zebra: tr.classList.contains('est-zebra'), bg: getComputedStyle(tr).backgroundColor })));
  const nomes = lin.map(x => x.nome.toLowerCase());
  check('a tabela de calculados está em ordem alfabética', lin.length >= 2 && nomes.every((n, i) => !i || nomes[i - 1].localeCompare(n, 'pt-BR', { sensitivity: 'base' }) <= 0), JSON.stringify(nomes));
  check('uma linha sim, outra não, num tom mais forte (zebrado)', lin.length >= 2 && lin.every((x, i) => x.zebra === (i % 2 === 1)) && lin[1].bg !== lin[0].bg && lin[1].bg !== 'rgba(0, 0, 0, 0)', JSON.stringify(lin));
  check('detalhe lista pendentes (maionese: conversão a confirmar), não contados (cebola) e venda sem ficha (suco)', /Maionese Balde<?\/?b?>?: conversão a confirmar|Maionese Balde: conversão a confirmar/.test(t) && /não conta na segunda \(1\).*Cebola/.test(t) && /SUCO NATURAL \(4\)/.test(t), t.slice(900, 2200));
  check('sem dias de venda faltando aparece em vermelho no detalhe (02/12 a 06/12 sem Vendidos)', /sem Vendidos em 02\/12, 03\/12, 04\/12, 05\/12, 06\/12/.test(t), t.slice(0, 400));
  check('semana fechada (30/11) não mostra a caixa "Lançado hoje"', !/Lançado hoje/.test(t), t.slice(0, 600));
  check('no celular (380 px) a página não rola pro lado', await a.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  // 04/12/2026: "linha lançado hoje" — a semana aberta vai até ontem; o que foi registrado hoje
  // aparece à parte, pra ninguém achar que sumiu, e não mexe no teórico.
  const sh = await a.page.evaluate(async () => {
    const s = await gnEstoque.carregarSemana('2026-12-07'), b = s.lojas.find(x => x.loja.lojaSlug === 'bangu');
    const coca = b.res.itens.find(x => x.item_id === 37);
    return { ate: b.res.fimVendas, dep: (b.res.lancadoDepois || []).map(d => d.tipo + '|' + d.nome + '|' + d.qtd), av: coca ? coca.av : null };
  });
  check('semana aberta 07/12 (hoje 08/12): o lançado hoje fica fora da conta (Coca sem avaria)', sh.ate === '2026-12-07' && sh.av === 0, sh);
  check('…e vai pra lista "lançado hoje": avaria da Coca 2 e saída pra Maglia 17,1 (a cancelada não)', sh.dep.join(' ; ') === 'Avaria|COCA-COLA LATA|2 ; Saída pra terceiro (MAGLIA)|CARNE SECA|17.1', sh);
  await a.page.click('[data-sem-volta]');
  await a.page.click('[data-sem-nav="7"]');
  await a.page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return /Semana de 07\/12/.test(n.innerText) && /Itens calc|Bangu/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
  await a.page.click('[data-sem-loja="bangu"]');
  const th = await tx();
  check('detalhe da semana aberta mostra "🕒 Lançado hoje — entra na conta amanhã (2)" com os dois lançamentos', /🕒 Lançado hoje — entra na conta amanhã \(2\)/.test(th) && /09:05 Avaria: COCA-COLA LATA 2/.test(th) && /09:20 Saída pra terceiro \(MAGLIA\): CARNE SECA 17,1 kg/.test(th) && /O teórico vai até 07\/12/.test(th), th.slice(0, 900));
  check('nenhum erro de JavaScript (Painel)', a.erros.length === 0, a.erros);
  await a.ctx.close();

  // 4. Cobrança no card da Home (loja Bangu).
  const card = async (relogio, resumo) => {
    const c = await abrir(relogio);
    if (resumo) await c.page.evaluate(r => { window.__resumo = r; }, resumo);
    const r = await c.page.evaluate(async () => {
      if (window.__resumo) { const f = window.gnFetchJson; window.gnFetchJson = (u, h, ctx, d) => /gn_contagens_resumo/.test(u) ? Promise.resolve(window.__resumo) : f(u, h, ctx, d); }
      await _renderContagemSegundaHome(true, { loja: 'BANGU' }, false);
      const el = document.getElementById('contagem-segunda-home-card');
      return { txt: el.innerText.replace(/\s+/g, ' '), info: el.dataset.homeInfo || '' };
    });
    await c.ctx.close(); return r;
  };
  const ter = await card('2026-12-01T09:00:00', []);
  check('terça 01/12 sem contagem (segunda não foi feriado): card urgente "Contagem de segunda atrasada"', /Contagem de segunda atrasada/.test(ter.txt) && /"urgente":true/.test(ter.info), ter);
  const terOk = await card('2026-12-01T09:00:00', [{ loja_slug: 'bangu', data_contagem: '2026-11-30', itens: 235 }]);
  check('terça com a contagem de segunda feita: o card some', terOk.txt === '', terOk);
  const finados = await card('2026-11-02T09:00:00', []);
  check('segunda 02/11 (Finados): "a contagem fica pra terça", sem cobrança', /fica pra terça/.test(finados.txt) && /"urgente":false/.test(finados.info), finados);
  const terFer = await card('2026-11-03T09:00:00', []);
  check('terça 03/11 depois de Finados, ainda sem contar: só lembrete (não urgente)', /segunda foi feriado/.test(terFer.txt) && /"urgente":false/.test(terFer.info), terFer);
  const seg = await card('2026-11-30T08:00:00', []);
  check('segunda normal: o lembrete de sempre', /Contagem de hoje \(segunda-feira\)/.test(seg.txt), seg);

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
