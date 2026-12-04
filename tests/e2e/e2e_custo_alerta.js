// Painel › ⚠ Atenção: prato ou drink com CMV acima de 35% (04/12/2026). "Pode fazer o alerta
// de 35%" — o preço do catálogo sobe, o custo da ficha sobe junto (nada guardado) e o item
// passa do limite sem ninguém abrir a aba Custo e CMV.
// Cobra: só prato e drink (revenda fora) que venderam nos últimos 28 dias (janela fixa, não o
// período do Painel; nunca antes de 30/11); Maglia fora da contagem; grupo próprio no feed;
// não toca o sino; vermelho a partir de 45%; o alerta aparece quando o catálogo sobe; consulta
// falhou → nenhum alerta; cabe em 380 px.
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
  { num: 79, nome: 'PRATO CARO', tipo: 'prato', status: 'confirmada', cardapio: [], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.4, und: 'KG', custo_caderno: 1 }] },
  { num: 82, nome: 'DRINK DE CARNE', tipo: 'prato', status: 'confirmada', cardapio: [], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.2, und: 'KG', custo_caderno: 1 }] },
];
const VINC = [{ insumo: 'MASSA', tipo: 'catalogo', item_id: 500, fator: 1, status: 'auto' }, { insumo: 'CARNE DE SOL', tipo: 'catalogo', item_id: 207, fator: 1, status: 'auto' }];
const CAD = [
  { id: 'card_pastel', grupo: 'cardapio', nome: 'PASTEL DE CUPIM', ativo: true, ficha_num: 13, custo_fator: 1, preco: 15.99 },   // 2,00 → 12,5%
  { id: 'p_caro', grupo: 'prato', nome: 'PRATO CARO', ativo: true, ficha_num: 79, custo_fator: 1, preco: 40 },                    // 20,00 → 50%
  { id: 'p_limite', grupo: 'prato', nome: 'PRATO NO LIMITE', ativo: true, ficha_num: 79, custo_fator: 1, preco: 60 },             // 20,00 → 33,3%
  { id: 'p_parado', grupo: 'prato', nome: 'PRATO SEM VENDA', ativo: true, ficha_num: 79, custo_fator: 1, preco: 30 },             // 66,7%, não vendeu
  { id: 'beb_drink', grupo: 'bebida', nome: 'DRINK DE CARNE', ativo: true, ficha_num: 82, custo_fator: 1, preco: 25 },            // drink 10,00 → 40%
  { id: 'beb_guarana', grupo: 'bebida', nome: 'GUARANÁ LATA', ativo: true, custo_item_id: 16, custo_fator: 1, preco: 5 },         // revenda 3,00 → 60%
];
const DIARIO = [
  { loja: 'BANGU', data: '2026-11-30', itens: { card_pastel: { q: 10 }, p_caro: { q: 3 }, beb_guarana: { q: 5 }, p_limite: { q: 4 } } },
  { loja: 'CAXIAS', data: '2026-12-01', itens: { p_caro: { q: 2 }, beb_drink: { q: 2 } } },
  { loja: 'MAGLIA', data: '2026-11-30', itens: { p_caro: { q: 100 }, p_parado: { q: 9 } } },   // Maglia: fora
  { loja: 'BANGU', data: '2026-11-29', itens: { p_parado: { q: 50 } } },                      // antes do início: fora
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 380, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-02T15:00:00');
  let pedidoDiario = null, falhar = false;
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (falhar && /gn_vendidos/.test(u)) return r.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
    if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
    if (/gn_fichas_vinculos/.test(u)) return j(VINC);
    if (/gn_catalogo/.test(u)) return j(CAT);
    if (/gn_vendidos_itens/.test(u)) return j(CAD);
    if (/gn_vendidos_diario/.test(u)) { pedidoDiario = u; const de = (u.match(/data=gte\.([\d-]+)/) || [])[1], ate = (u.match(/data=lte\.([\d-]+)/) || [])[1]; return j(DIARIO.filter(x => (!de || x.data >= de) && (!ate || x.data <= ate))); }
    return j([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof _computeAlertas === 'function' && !!window.gnCustoPratos; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  if (!(await page.evaluate(() => typeof window.gnCustoPratos.carregarAlertas === 'function' && typeof _custoAltoAlertas === 'function'))) {
    console.log('FALHOU: o alerta de 35% não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  // O carregamento do Painel liga o alerta (não só a função existir).
  const ligado = await page.evaluate(async () => { _dashCustoAlto = null; await _loadDashAll(); return _dashCustoAlto && _dashCustoAlto.itens.map(x => x.id + ':' + x.q); });
  check('o carregamento do Painel já traz o alerta, com as lojas da rede (Maglia fora: 5, não 105)', Array.isArray(ligado) && ligado.join() === 'p_caro:5,beb_drink:2', ligado);

  const r = await page.evaluate(async () => {
    _dashCustoAlto = await gnCustoPratos.carregarAlertas(_dreRedeLojas());
    _dashFat = {}; _dashFatPrev = {};
    const todos = _computeAlertas(), cu = todos.filter(a => a.tipo === 'custo');
    const el = document.createElement('div'); el.id = 'teste-feed'; el.innerHTML = _buildAlertsFeed(); document.body.appendChild(el);
    const grupo = el.querySelector('#att-loja-CMV35');
    return { ini: _dashCustoAlto.ini, fim: _dashCustoAlto.fim, cu: cu.map(a => ({ sev: a.sev, cor: a.cor, msg: a.msg, sub: a.sub, loja: a.loja })),
      urg: _alertasUrgentes(todos).filter(a => a.tipo === 'custo').length,
      grupo: grupo ? grupo.innerText.replace(/\s+/g, ' ') : null, larg: document.documentElement.scrollWidth };
  });
  check('janela: últimos 28 dias, nunca antes de 30/11 (início do cadastro completo)', r.ini === '2026-11-30' && r.fim === '2026-12-02' && /data=gte\.2026-11-30/.test(pedidoDiario) && /data=lte\.2026-12-02/.test(pedidoDiario), { ini: r.ini, fim: r.fim, pedidoDiario });
  check('dois alertas: o prato a 50% e o drink a 40%', r.cu.length === 2, r.cu.map(a => a.msg));
  const caro = r.cu[0] || {}, drink = r.cu[1] || {};
  check('prato a 50% vem primeiro, com CMV, custo, preço e vendas (Maglia e 29/11 fora: 5, não 105)', /^PRATO CARO com CMV de 50,0%$/.test(caro.msg) && /Custo R\$ 20,00 · preço R\$ 40,00 · 5 vendidos desde 30\/11/.test(caro.sub), caro);
  check('diz quanto passou do ideal e o insumo que mais pesa', /além do ideal/.test(caro.sub) && /pesa: carne de sol R\$ 20,00/.test(caro.sub), caro.sub);
  check('aponta onde rever (💰 DRE › 🏷️ Custo e CMV)', /rever em 💰 DRE › 🏷️ Custo e CMV/.test(caro.sub), caro.sub);
  check('45% ou mais: vermelho; abaixo disso: laranja', caro.cor === '#ef4444' && drink.cor === '#f97316', [caro.cor, drink.cor]);
  check('drink com ficha entra e vem marcado "(drink)"', /^DRINK DE CARNE com CMV de 40,0% \(drink\)$/.test(drink.msg) && /2 vendidos/.test(drink.sub), drink);
  const msgs = r.cu.map(a => a.msg).join(' | ');
  check('fora: abaixo de 35% (33,3%), sem venda na janela, revenda (lata a 60%)', !/LIMITE|SEM VENDA|GUARANÁ|PASTEL/.test(msgs), msgs);
  check('não toca o sino (não é urgente)', r.urg === 0 && r.cu.every(a => a.sev > 1), r.cu.map(a => a.sev));
  check('grupo próprio no feed ⚠ Atenção, com nome e os itens', !!r.grupo && /Custo × preço \(CMV acima de 35%\)/.test(r.grupo) && /2 alertas/.test(r.grupo) && /PRATO CARO com CMV de 50,0%/.test(r.grupo), r.grupo);
  check('cabe em 380 px (sem rolagem de lado)', r.larg <= 380, r.larg);

  // Catálogo sobe: carne 50 → 55 leva o prato do limite (33,3%) a 36,7% — o alerta aparece sozinho.
  CAT[1].custo = 55;
  const sobe = await page.evaluate(async () => { _dashCustoAlto = await gnCustoPratos.carregarAlertas(_dreRedeLojas()); return _computeAlertas().filter(a => a.tipo === 'custo').map(a => a.msg); });
  check('preço do catálogo subiu → o prato que estava em 33,3% passa a alertar (36,7%)', sobe.some(m => /^PRATO NO LIMITE com CMV de 36,7%$/.test(m)) && sobe.length === 3, sobe);
  CAT[1].custo = 50;

  // Consulta falhou: nenhum alerta, nenhum erro.
  falhar = true;
  const semDado = await page.evaluate(async () => { _dashCustoAlto = await gnCustoPratos.carregarAlertas(_dreRedeLojas()); return { d: _dashCustoAlto, n: _computeAlertas().filter(a => a.tipo === 'custo').length }; });
  check('consulta falhou → nenhum alerta de custo (nunca acusa sem dado)', semDado.d === null && semDado.n === 0, semDado);
  falhar = false;

  // Antes de 30/11 não há venda lançada por item: nenhum alerta, sem consultar.
  const antes = await page.evaluate(async () => gnCustoPratos.carregarAlertas(['BANGU'], new Date(2026, 10, 20, 12)));
  check('data antes de 30/11 → lista vazia, sem erro', antes && antes.itens.length === 0, antes);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
