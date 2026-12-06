// Estoque inteligente — preço da semana, dia de chegada e rendimento pronto (06/12/2026).
// Pedido do dono: "as fichas técnicas corretas com os valores praticados por semana, e a
// contagem da segunda na semana seguinte, que fecha a semana anterior… Cada erro de soma vai
// dar erro tanto pra mais tanto pra menos."
// Cobra:
//   · semana encerrada é valorizada pelo preço que valia NELA (gn_catalogo_custo_hist, última
//     mudança antes da segunda W1) — a atualização de terça do Compras não reescreve o R$;
//     semana aberta usa o preço atual;
//   · recebimento confirmado depois da contagem de segunda, mas que a loja disse ter chegado
//     antes (gn_recebimentos.chegou_em), entra na semana que fechou — e sai da nova; o
//     confirmado sem resposta continua pelo validado_em;
//   · custo de subficha com custo_caderno acompanha o rendimento corrigido pro peso pronto
//     (rendimento_caderno / rendimento) — igual ao que o estoque baixa;
//   · recebimento conferido no DIA de uma contagem e ANTES dela (criado_em da contagem do item)
//     estava na prateleira quando contaram: é do dia anterior (06/12: "pode fazer pelo horário");
//   · Lojas › Entrega: entrega marcada pra semana anterior pergunta "chegou antes da contagem
//     de segunda?" e manda p_chegou_em pra rpc; da semana atual não pergunta.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const CAT = [
  { id: 'u-coca', item_id: 37, origem_item_id: null, produto: 'coca cola LT 350ml cx c/ 12', und: 'CX', und_por_caixa: 12, regiao: 'RJ', custo: 36, ativo: true },
  { id: 'u-arroz', item_id: 179, origem_item_id: null, produto: 'Arroz Branco Tipo 1 fardo', und: 'SC', und_por_caixa: null, regiao: 'RJ', custo: 100, ativo: true },
];
// Arroz: R$ 80 a semana toda; o Compras subiu pra R$ 100 na terça 08/12 (10h de Brasília).
const HIST = [
  { catalogo_id: 'u-arroz', custo: 80, desde: '2000-01-01T00:00:00+00:00' },
  { catalogo_id: 'u-coca', custo: 36, desde: '2000-01-01T00:00:00+00:00' },
  { catalogo_id: 'u-arroz', custo: 100, desde: '2026-12-08T13:00:00+00:00' },
];
const CONV = [
  { item_id: 37, base: 'un', por_und_catalogo: 12, por_und_contagem: 1, status: 'auto' },
  { item_id: 179, base: 'kg', por_und_catalogo: 25, por_und_contagem: 1, status: 'auto' },
];
const RESUMO = [{ loja_slug: 'bangu', data_contagem: '2026-11-30', itens: 235 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', itens: 230 }];
// Contagens: 30/11 às 10h e 07/12 às 10h30 (Brasília).
const CONT = [
  { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-coca', atual: 100, criado_em: '2026-11-30T13:00:00+00:00' }, { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-arroz', atual: 50, criado_em: '2026-11-30T13:00:00+00:00' },
  { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-coca', atual: 200, criado_em: '2026-12-07T13:30:00+00:00' }, { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-arroz', atual: 50, criado_em: '2026-12-07T13:30:00+00:00' },
];
// Coca (caixas de 12):
//  a) 2 cx conferidas na quarta 02/12 → semana 30/11;
//  b) 1 cx conferida seg 07/12, sem resposta (chegou depois da contagem) → semana 07/12;
//  c) 3 cx conferidas seg 07/12, "chegou antes da contagem" (sábado 05/12) → semana 30/11;
//  d) 4 cx conferidas ter 08/12, "chegou antes da contagem" (domingo 06/12) → semana 30/11;
//  e) 5 cx conferidas seg 07/12 às 9h, ANTES da contagem das 10h30 → semana 30/11;
//  f) 2 cx conferidas seg 30/11 às 8h, antes da contagem das 10h → semana 23/11 (fora da 30/11).
const REC = [
  { id: 'ra', qtd_recebida: 2, validado_em: '2026-12-02T14:00:00+00:00', chegou_em: null, gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
  { id: 'rb', qtd_recebida: 1, validado_em: '2026-12-07T15:00:00+00:00', chegou_em: null, gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
  { id: 'rc', qtd_recebida: 3, validado_em: '2026-12-07T13:00:00+00:00', chegou_em: '2026-12-05', gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
  { id: 'rd', qtd_recebida: 4, validado_em: '2026-12-08T12:00:00+00:00', chegou_em: '2026-12-06', gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
  { id: 're', qtd_recebida: 5, validado_em: '2026-12-07T12:00:00+00:00', chegou_em: null, gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
  { id: 'rf', qtd_recebida: 2, validado_em: '2026-11-30T11:00:00+00:00', chegou_em: null, gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
];
// Filtros do PostgREST que o motor usa nos recebimentos — o banco simulado aplica de verdade.
const filtra = (rows, u) => {
  const fs = [...u.matchAll(/[?&](validado_em|chegou_em)=(gte|lt|lte)\.([^&]+)/g)].map(m => ({ c: m[1], op: m[2], v: m[3] }));
  return rows.filter(r => fs.every(f => {
    const x = r[f.c]; if (x == null) return false;
    const a = f.c === 'chegou_em' ? x : new Date(x).getTime(), b = f.c === 'chegou_em' ? f.v : new Date(/[zZ]|[+-]\d\d:\d\d$/.test(f.v) ? f.v : f.v + 'Z').getTime();
    return f.op === 'gte' ? a >= b : f.op === 'lt' ? a < b : a <= b;
  }));
};

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 380, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-08T10:00:00');
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    const eq = (campo) => (u.match(new RegExp(campo + '=eq\\.([^&]+)')) || [])[1];
    if (/offset=([1-9])/.test(u)) return j([]);
    if (/gn_contagens_resumo/.test(u)) return j(RESUMO);
    if (/gn_contagens_pedido/.test(u)) { const s = eq('loja_slug'), ds = ((u.match(/data_contagem=in\.\(([^)]+)\)/) || [])[1] || '').split(','); return j(CONT.filter(x => x.loja_slug === s && ds.includes(x.data_contagem))); }
    if (/gn_estoque_conversao/.test(u)) return j(CONV);
    if (/gn_catalogo_custo_hist/.test(u)) { const lt = (u.match(/desde=lt\.([^&]+)/) || [])[1]; return j(HIST.filter(h => !lt || new Date(h.desde) < new Date(lt)).sort((a, z) => new Date(z.desde) - new Date(a.desde))); }
    if (/gn_catalogo/.test(u)) return j(CAT);
    if (/gn_recebimentos/.test(u)) { const s = eq('gn_provisoes.loja_slug'); return j(filtra(REC.filter(x => x.gn_provisoes.loja_slug === s), u)); }
    return j([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return !!window.gnEstoque && !!window.gnFichas && typeof gnEstoque.carregarSemana === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }

  const S = await page.evaluate(async () => {
    const um = async ini => { const s = await gnEstoque.carregarSemana(ini), b = s.lojas.find(x => x.loja.lojaSlug === 'bangu'); const it = id => b.res.itens.find(x => x.item_id === id) || {}; return { coca: it(37), arroz: it(179), dep: (b.res.lancadoDepois || []).map(d => d.tipo + '|' + d.qtd) }; };
    const a = await um('2026-11-30'), n = await um('2026-12-07');
    return { a: { cocaEnt: a.coca.ent, arrozCusto: a.arroz.custo, arrozVfim: a.arroz.v && a.arroz.v.fim }, n: { cocaEnt: n.coca.ent, arrozCusto: n.arroz.custo, dep: n.dep } };
  });
  check('semana 30/11 (encerrada): arroz valorizado a R$ 80 o fardo (3,20/kg), não pelos R$ 100 de terça', S.a.arrozCusto === 3.2 && S.a.arrozVfim === 160, S.a);
  check('semana 07/12 (aberta): arroz pelo preço atual (R$ 100 → 4,00/kg)', S.n.arrozCusto === 4, S.n);
  check('semana 30/11: Coca recebe 2 cx da quarta + 3 cx (chegou sáb 05/12) + 4 cx (chegou dom 06/12, conferida na terça) + 5 cx (conferida seg 9h, antes da contagem das 10h30) = 168 latas', S.a.cocaEnt === 168, S.a);
  check('…e as 2 cx conferidas seg 30/11 às 8h, antes da contagem que abriu, NÃO entram (já estavam na contagem)', S.a.cocaEnt !== 192, S.a);
  check('semana 07/12: só a 1 cx conferida depois da contagem (12 latas) — as que chegaram antes saíram daqui', S.n.cocaEnt === 12, S.n);
  check('…e as 4 cx conferidas hoje com chegada no domingo não aparecem como "lançado hoje" da semana nova', !S.n.dep.some(d => /Entrega/.test(d)), S.n.dep);

  // Custo da subficha (cc) acompanha o rendimento pronto.
  const F = await page.evaluate(() => {
    const d = {
      fichas: {
        164: { num: 164, nome: 'FICHA ARROZ', tipo: 'producao', rendimento: 13.35, rendimento_caderno: 5.85, ingredientes: [{ insumo: 'ARROZ BRANCO', qtd: 5, und: 'KG', custo_caderno: 18 }] },
        1: { num: 1, nome: 'PRATO CC', ingredientes: [{ insumo: 'FICHA DO ARROZ', qtd: 0.2, und: 'kg', custo_caderno: 18 * 0.2 / 5.85 }] },
        2: { num: 2, nome: 'PRATO SEM CC', ingredientes: [{ insumo: 'FICHA DO ARROZ', qtd: 0.2, und: 'kg', custo_caderno: null }] },
        165: { num: 165, nome: 'SEM CORRECAO', rendimento: 5.85, ingredientes: [{ insumo: 'ARROZ BRANCO', qtd: 5, und: 'KG', custo_caderno: 18 }] },
        3: { num: 3, nome: 'PRATO ANTIGO', ingredientes: [{ insumo: 'FICHA VELHA', qtd: 0.2, und: 'kg', custo_caderno: 18 * 0.2 / 5.85 }] },
      },
      vinc: { 'ARROZ BRANCO': { tipo: 'catalogo', item_id: 179, fator: 1, status: 'auto' }, 'FICHA DO ARROZ': { tipo: 'subficha', ficha: 164, fator: 1 }, 'FICHA VELHA': { tipo: 'subficha', ficha: 165, fator: 1 } },
      cat: { 179: { item_id: 179, produto: 'Arroz kg', und: 'KG', custo: 4 } },
    };
    const c = n => +gnFichas.custoFicha(d, n).total.toFixed(6);
    return { lote: c(164), cc: c(1), q: c(2), antigo: c(3) };
  });
  check('lote do arroz (5 kg × R$ 4) = R$ 20', F.lote === 20, F);
  check('prato com custo de abril: 0,2 kg pronto de um lote de 13,35 kg = R$ 0,2996 (igual ao caminho pela quantidade)', Math.abs(F.cc - 20 * 0.2 / 13.35) < 1e-6 && Math.abs(F.cc - F.q) < 1e-6, F);
  check('ficha sem rendimento corrigido continua como antes (0,2 / 5,85 do lote)', Math.abs(F.antigo - 20 * 0.2 / 5.85) < 1e-6, F);
  check('nenhum erro de JavaScript (Painel)', erros.length === 0, erros);
  await ctx.close();

  // Lojas › Entrega: a pergunta.
  const c2 = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(c2, '2026-12-07T14:00:00');   // segunda, depois da contagem
  await c2.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await c2.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const p2 = await c2.newPage(); const erros2 = []; p2.on('pageerror', e => erros2.push(String(e.message)));
  for (let t = 1; ; t++) {
    await p2.goto('file://' + LOJAS);
    try { await p2.waitForFunction(() => { try { return typeof confirmarEntrega === 'function' && typeof _epProcessarFila === 'function'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }
  const prov = (id, data) => ({ id, pedido_id: 'ped', catalogo_id: 'cat-coca', loja_slug: 'bangu', fornecedor: 'COCA COLA', data_entrega: data, qtd_prevista: 5, valor_previsto: 180, status: 'AGUARDANDO', gn_catalogo: { produto: 'Coca lata cx', und: 'CX' } });
  await p2.evaluate(provs => {
    loja = 'BANGU'; usuarioAtual = { nome: 'Júlia', cargo: 'estoquista' };
    provisoesEntrega = provs; _epNotaPorForn = {}; _epFilaPendente = {}; _epConfirmadosSessao = {};
    window.__rpc = []; window.__confirm = [];
    sbRequest = async (rota, opt) => { if (rota === 'rpc/gn_entrega_confirmar') { window.__rpc.push(JSON.parse(opt.body)); return 'ok'; } return []; };
    _epFilaSalvar = () => {}; render = () => {}; _renderNoFundo = () => {}; showToast = () => {}; carregarEntregas = async () => {}; _lancarCarneEntregaNoChecklist = () => {};
    confirm = m => { window.__confirm.push(m); return true; };
    _epNotaSet('COCA COLA', '777', 900);
    provs.forEach(p => ['ep_qtd_', 'ep_val_'].forEach(pre => { const el = document.createElement('input'); el.id = pre + p.id; el.value = pre === 'ep_qtd_' ? '5' : '180'; document.body.appendChild(el); }));
  }, [prov('p-sab', '2026-12-05'), prov('p-velha', '2026-11-25'), prov('p-depois', '2026-12-04'), prov('p-hoje', '2026-12-07'), prov('p-cancela', '2026-12-03')]);

  const fluxo = (id, acao) => p2.evaluate(async ({ id, acao }) => {
    window.__rpc = []; window.__confirm = [];
    confirmarEntrega(id);
    const m = document.getElementById('modalChegadaEntrega'), txt = m ? m.innerText.replace(/\s+/g, ' ') : '';
    if (m && acao) m.querySelector('button[data-acao="' + acao + '"]').click();
    await new Promise(r => setTimeout(r, 50));
    await _epProcessarFila();
    const item = window.__rpc.find(b => b.p_prov === id);
    return { modal: !!m, txt, confirmou: window.__confirm.length, confTxt: window.__confirm[0] || '', enviado: !!item, chegou: item ? (item.p_chegou_em === undefined ? 'ausente' : item.p_chegou_em) : null, aberto: !!document.getElementById('modalChegadaEntrega') };
  }, { id, acao });

  let r = await fluxo('p-sab', 'antes');
  check('entrega de sábado 05/12 confirmada na segunda: pergunta "Chegou antes da contagem de segunda?" (05/12 e 07/12 na tela)', r.modal && /Chegou antes da contagem de segunda\?/.test(r.txt) && /05\/12/.test(r.txt) && /07\/12/.test(r.txt), r);
  check('"Sim, chegou antes" → rpc recebe p_chegou_em = 2026-12-05 e o "tem certeza" diz que entra na semana de 30/11', r.enviado && r.chegou === '2026-12-05' && /semana de 30\/11/.test(r.confTxt) && !r.aberto, r);
  r = await fluxo('p-velha', 'antes');
  check('entrega marcada pra semanas atrás (25/11) e "chegou antes" → vale o domingo 06/12 (semana que a contagem de hoje fechou)', r.enviado && r.chegou === '2026-12-06', r);
  r = await fluxo('p-depois', 'depois');
  check('"Não, chegou depois" → sem p_chegou_em (vale o dia de hoje)', r.enviado && r.chegou === 'ausente' && /desta semana/.test(r.confTxt), r);
  r = await fluxo('p-hoje', null);
  check('entrega marcada pra esta semana (07/12): não pergunta, confirma direto', !r.modal && r.enviado && r.chegou === 'ausente', r);
  r = await fluxo('p-cancela', 'cancelar');
  check('Cancelar na pergunta: nada é confirmado nem enviado', r.modal && !r.enviado && r.confirmou === 0, r);
  check('nenhum erro de JavaScript (Lojas)', erros2.length === 0, erros2);

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
