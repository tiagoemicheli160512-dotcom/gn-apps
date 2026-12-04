// "Pedreira fez transferência entre lojas, mesmo que seja pra pagar por pix, que não gera
//  avarias, não pode ficar como avarias. Avarias é pra desperdício de verdade." (04/12/2026)
// Caso real: Pedreira, 04/12, CARNE SECA 17,1 kg pra MAGLIA pago em PIX (saída pra terceiro) —
// gravado na mesma lista das avarias, aparecia como avaria no app Lojas e no Painel › Estoque.
//
// Cobra:
//  · Painel › Estoque (motor da semana): a saída pra terceiro sai do estoque como SAÍDA (junto
//    das transferências enviadas), não como avaria/perda; empréstimo quitado em PIX não baixa
//    de novo (o estoque já andou pela transferência); avaria cancelada não conta; desperdício
//    de verdade continua avaria;
//  · app Lojas › Avarias: a lista, o total pendente e os avisos de avaria pendente mostram só
//    desperdício; a saída pra terceiro aparece em Transferências (com o 🗑️ de cancelar);
//  · app Lojas: saldo do item não tira de novo o empréstimo quitado em PIX;
//  · Home da loja › Fechamento da semana: avaria em R$ só de desperdício.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
const HOME = process.env.ARQ_HOME || process.env.ARQ || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

const AV = (sem) => [
  { id: 'st1', ts: '2026-12-04T12:20:42.365Z', semana: sem, insumo: 'CARNE SECA', qtd: 17.1, unidade: 'KG', status: 'pendente', custoUnit: 0, valorTotal: 0, tipo: 'saida_terceiro', terceiro: 'MAGLIA', pagamento: 'PIX' },
  { id: 'td1', ts: '2026-12-03T13:38:01.469Z', semana: sem, insumo: 'MARGARINA', qtd: 2, unidade: 'UN', status: 'pendente', custoUnit: 0, valorTotal: 0, tipo: 'transferencia_dinheiro', transferOrigemLoja: 'NOVA AMERICA', transferDestinoLoja: 'PEDREIRA' },
  { id: 'cx1', ts: '2026-12-02T10:00:00Z', semana: sem, insumo: 'CARNE SECA', qtd: 3, unidade: 'KG', status: 'cancelado', custoUnit: 0, valorTotal: 0 },
  { id: 'av1', ts: '2026-12-01T10:37:54.214Z', semana: sem, insumo: 'AIPIM NATURA', qtd: 3.72, unidade: 'KG', status: 'pendente', custoUnit: 0, valorTotal: 0 },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });

  // ══ Painel › Estoque: motor da semana ═══════════════════════════════════════════
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-04T15:00:00');
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await page.waitForFunction(() => !!(window.gnEstoque && window.gnEstoque.calcularSemana), null, { timeout: 20000 }); break; }
      catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
    }
    const r = await page.evaluate((av) => {
      const fd = { fichas: {}, cat: {}, vinc: {
        'CARNE SECA': { tipo: 'catalogo', item_id: 209, fator: 1, status: 'confirmado' },
        'MARGARINA': { tipo: 'catalogo', item_id: 300, fator: 1, status: 'confirmado' },
        'AIPIM NATURA': { tipo: 'catalogo', item_id: 10, fator: 1, status: 'confirmado' } } };
      const cb = { 209: { produto: 'Carne seca', und: 'KG', custo: 40, regiao: 'RJ' }, 300: { produto: 'Margarina', und: 'UN', custo: 100, regiao: 'RJ' }, 10: { produto: 'Aipim', und: 'KG', custo: 5, regiao: 'RJ' } };
      const e = {
        loja: { slug: 'pedreira', userKey: 'PEDREIRA' }, A: { data: '2026-11-30' }, F: { data: '2026-12-07' }, ate: '2026-12-06',
        conv: [209, 300, 10].map(id => ({ item_id: id, base: id === 300 ? 'un' : 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmado' })),
        catPorId: { u209: { item: 209, und: 'KG', upc: 0, regiao: 'RJ' }, u300: { item: 300, und: 'UN', upc: 0, regiao: 'RJ' }, u10: { item: 10, und: 'KG', upc: 0, regiao: 'RJ' } },
        catBase: cb, catReg: cb, fd, cad: [],
        contA: [{ catalogo_id: 'u209', atual: 50 }, { catalogo_id: 'u300', atual: 10 }, { catalogo_id: 'u10', atual: 20 }],
        contF: [{ catalogo_id: 'u209', atual: 32.9 }, { catalogo_id: 'u300', atual: 12 }, { catalogo_id: 'u10', atual: 16.28 }],
        rec: [], pend: [], vend: [], ajustes: [], rod: [],
        // O empréstimo de margarina (2) chegou pela transferência; depois foi quitado em PIX.
        transf: [{ data: '2026-12-01', qtd: 2, insumo: 'MARGARINA', origem: 'NOVA AMERICA', destino: 'PEDREIRA', confirmadoOrigem: true, confirmadoDestino: true }],
        avarias: av,
      };
      const res = window.gnEstoque.calcularSemana(e);
      const L = id => { const x = res.itens.filter(i => i.item_id === id)[0] || {}; return { av: x.av, trOut: x.trOut, trIn: x.trIn, teo: x.teo, dif: x.dif, v: x.v }; };
      return { seca: L(209), marg: L(300), aipim: L(10), resumo: res.resumo };
    }, AV('2026-11-30'));
    check('Estoque: carne seca pra Maglia (PIX) NÃO é avaria', r.seca.av === 0, r.seca);
    check('…mas sai do estoque, como saída (junto das transferências enviadas): 17,1', Math.abs((r.seca.trOut || 0) - 17.1) < 1e-9, r.seca);
    check('…e a semana fecha sem diferença falsa (50 − 17,1 = 32,9 contado)', Math.abs(r.seca.teo - 32.9) < 1e-9 && Math.abs(r.seca.dif) < 1e-9, r.seca);
    check('avaria cancelada (3 kg de carne seca) não conta', r.seca.av === 0 && Math.abs(r.seca.teo - 32.9) < 1e-9, r.seca);
    check('empréstimo quitado em PIX não baixa de novo: margarina 10 + 2 recebidas = 12, sem avaria', r.marg.av === 0 && r.marg.trOut === 0 && r.marg.teo === 12, r.marg);
    check('desperdício de verdade continua avaria (aipim 3,72)', Math.abs(r.aipim.av - 3.72) < 1e-9, r.aipim);
    check('perdas em R$ (avarias) = só o aipim: 3,72 × R$ 5 = R$ 18,60', Math.abs(r.resumo.vAv - 18.6) < 1e-6, r.resumo);
    check('Painel sem erro de JavaScript', !erros.length, erros);
    await ctx.close();
  }

  // ══ app Lojas ════════════════════════════════════════════════════════════════════
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    page.on('dialog', d => d.accept());
    for (let t = 1; ; t++) {
      await page.goto('file://' + LOJAS);
      try { await page.waitForFunction(() => { try { return typeof registrarAvaria === 'function' && typeof avariasAll === 'object'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
      catch (e) { if (t >= 4) { console.log('FALHOU: o app Lojas não carregou'); process.exit(1); } }
    }
    const tela = async (aba) => page.evaluate((aba) => {
      loja = 'PEDREIRA'; usuarioAtual = { nome: 'Pedreira', cargo: 'gerente' }; autoSave = () => {};
      const sem = wkKey(semana);
      avariasAll = { PEDREIRA: window.__AV(sem) };
      tab = aba; render();
      const t = document.body.textContent;
      const h = [...document.querySelectorAll('.card-header')].find(x => /Histórico de Avarias/.test(x.textContent));
      return { t, hist: h ? h.parentElement.textContent : '', dot: !(document.getElementById('dot-avarias') || { classList: { contains: () => true } }).classList.contains('hidden'),
        lixo: [...document.querySelectorAll('.st-cancelar')].length };
    }, aba);
    await page.evaluate((src) => { window.__AV = eval(src); }, AV.toString());
    const av = await tela('avarias');
    const hist = av.hist;
    check('Lojas › Avarias: a carne seca pra Maglia (PIX) não aparece no histórico de avarias', !/CARNE SECA|MAGLIA/.test(hist), hist.slice(0, 400));
    check('…nem o empréstimo quitado em PIX (margarina)', !/MARGARINA/.test(hist), hist.slice(0, 400));
    check('…e o desperdício de verdade continua (aipim)', /AIPIM NATURA/.test(hist), hist.slice(0, 400));
    const tr = await tela('transf');
    check('Lojas › Transferências: a saída pra Maglia aparece em "Saídas para Terceiros — pendentes"', /Saídas para Terceiros/.test(tr.t) && /CARNE SECA/.test(tr.t) && /MAGLIA/.test(tr.t), tr.t.slice(0, 300));
    check('…com o 🗑️ pra cancelar (antes só existia na lista de avarias)', tr.lixo === 1, tr);
    const so = await page.evaluate(() => {
      loja = 'PEDREIRA'; const sem = wkKey(semana);
      avariasAll = { PEDREIRA: window.__AV(sem).filter(a => a.tipo) };
      render();
      return !(document.getElementById('dot-avarias') || { classList: { contains: () => true } }).classList.contains('hidden');
    });
    check('aviso de avaria pendente não acende só por saída pra terceiro / empréstimo em PIX', so === false, so);
    const cancel = await page.evaluate(() => {
      loja = 'PEDREIRA'; const sem = wkKey(semana); autoSave = () => {};
      avariasAll = { PEDREIRA: window.__AV(sem) }; tab = 'transf'; render();
      const b = document.querySelector('.st-cancelar'); if (b) b.click();
      return (avariasAll.PEDREIRA || []).map(a => a.id);
    });
    check('cancelar a saída pra terceiro pela aba Transferências tira o registro', !cancel.includes('st1') && cancel.includes('av1'), cancel);
    check('Lojas sem erro de JavaScript', !erros.length, erros);
    await ctx.close();
  }

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
