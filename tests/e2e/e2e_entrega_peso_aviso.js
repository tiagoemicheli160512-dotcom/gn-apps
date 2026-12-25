// Pedido do dono (24/12/2026): números do estoque mais precisos, "Começar pela Entrega".
// Aviso (nunca trava) na confirmação da Entrega quando o peso não bate com o valor ou quando a
// mesma nota já foi confirmada no mesmo item. Regra em gn-entrega-peso.js; casos reais de dez/2026:
//   · Bangu 22/12: carne de sol 199,301 kg com o valor de 100 kg, confirmada 2× em 13 segundos;
//   · Norte 16/12 e 21/12: 320 kg e depois 220,4 kg na mesma nota;
//   · Nova Iguaçu 16/12: 100 + 60 kg na mesma nota, cada um igual ao pedido = normal, sem aviso.
// Roda o fluxo de verdade (confirmarEntrega → fila → rpc) interceptando o que iria ao banco.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-22T20:10:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try {
      await page.waitForFunction(() => { try { return typeof confirmarEntrega === 'function' && typeof _epPesoAviso === 'function' && !!window.gnEntregaPeso; } catch (e) { return false; } }, null, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) { console.log('FALHOU: o app Lojas não carregou (ou falta o código novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  const FORN = 'DESCARTAVEIS RIO', NF = '3706846';
  const PROV = (extra) => Object.assign({
    id: 'prov-1', pedido_id: 'ped-1', pedido_item_id: 'pi-1', catalogo_id: 'cat-sol', loja_slug: 'bangu',
    fornecedor: FORN, fornecedor_entregue: null, parcial_origem: null, data_entrega: '2026-12-22', data_entrega_fim: null,
    qtd_prevista: 100, valor_previsto: 4599, status: 'AGUARDANDO',
    gn_catalogo: { produto: 'Carne de Sol', und: 'KG', item_id: 207, origem_item_id: null },
  }, extra || {});
  const HIST = (o) => ({ id: o.id || 'velha', loja_slug: o.loja || 'bangu', catalogo_id: o.cat || 'cat-sol', status: 'RECEBIDO_OK', gn_recebimentos: [{ qtd_recebida: o.q, valor_recebido: 1, nota_numero: o.nf || NF, validado_em: o.em }] });

  const preparar = (provs, opts) => page.evaluate(({ provs, opts, FORN, NF }) => {
    loja = opts.loja || 'BANGU';
    usuarioAtual = { nome: 'Luiz', cargo: 'estoquista' };
    provisoesEntrega = provs; provisoesHistorico = opts.hist || [];
    _epNotaPorForn = {}; _epFilaPendente = {}; _epConfirmadosSessao = {}; _epPrecoRef = {};
    if (!opts.manterSessao) _epConfirmadasAqui = [];
    window.__gravado = []; window.__alert = null; window.__confirmTxt = []; window.__resp = (opts.respostas || []).slice();
    sbRequest = async (rota, opt) => {
      window.__gravado.push({ rota, corpo: opt && opt.body ? JSON.parse(opt.body) : null });
      if (rota === 'rpc/gn_entrega_preco_ref') return { 'cat-sol': [43, 190], 'cat-seca': [33.3, 92], 'cat-ceb': [125, 60] };
      if (rota === 'rpc/gn_entrega_confirmar') return 'ok';
      return [];
    };
    _epFilaSalvar = () => {}; render = () => {}; showToast = () => {}; carregarEntregas = async () => {};
    alert = (t) => { window.__alert = t; };
    confirm = (t) => { window.__confirmTxt.push(t); return window.__resp.length ? window.__resp.shift() : true; };
    _epNotaSet(FORN, opts.nf || NF, 50);
    provs.forEach((p, i) => {
      const q = (opts.qtd || [])[i], v = (opts.val || [])[i];
      [['ep_qtd_', q != null ? q : p.qtd_prevista], ['ep_val_', v != null ? v : p.valor_previsto]].forEach(([pre, val]) => {
        let el = document.getElementById(pre + p.id);
        if (!el) { el = document.createElement('input'); el.id = pre + p.id; document.body.appendChild(el); }
        el.value = String(val);
      });
      let cb = document.getElementById('ep_parc_' + p.id);
      if (!cb) { cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'ep_parc_' + p.id; document.body.appendChild(cb); }
      cb.checked = !!opts.parcial;
    });
  }, { provs, opts: opts || {}, FORN, NF });
  const rodar = (id) => page.evaluate(async (id) => { await _epCarregarPrecoRef(); confirmarEntrega(id); await _epProcessarFila(); }, id || 'prov-1');
  const estado = () => page.evaluate(() => ({ alert: window.__alert, confirms: window.__confirmTxt, recs: window.__gravado.filter(x => x.rota === 'rpc/gn_entrega_confirmar').map(x => x.corpo) }));
  const avisou = s => /Confira na nota/.test(s.confirms[0] || '');

  // 1. Peso e valor certos: nada muda (uma pergunta só, a de sempre).
  await preparar([PROV()], { qtd: [98.2], val: [4566.3] }); await rodar(); let s = await estado();
  check('98,2 kg por R$ 4.566: só o "tem certeza" de sempre', s.confirms.length === 1 && /Confirmar recebimento/.test(s.confirms[0]) && s.recs.length === 1, JSON.stringify(s));
  check('sem marca no recebimento', s.recs[0] && !/PESO X VALOR|NOTA REPETIDA/.test(s.recs[0].p_obs || ''), JSON.stringify(s.recs));

  // 2. Bangu 22/12: 199,301 kg com o valor do pedido de 100 kg.
  await preparar([PROV()], { qtd: [199.301] }); await rodar(); s = await estado();
  check('199,3 kg com o valor de 100 kg: avisa antes', avisou(s) && /O peso não bate com o valor/.test(s.confirms[0]) && s.confirms.length === 2, JSON.stringify(s.confirms));
  check('o aviso diz o preço por kg, o normal e os dois acertos possíveis', /R\$ 23,08 por KG/.test(s.confirms[0]) && /O normal é R\$ 43,00/.test(s.confirms[0]) && /R\$ 8\.569,94/.test(s.confirms[0]) && /106,95 KG/.test(s.confirms[0]), s.confirms[0]);
  check('é aviso, não trava: OK confirma e fica escrito', !s.alert && s.recs.length === 1 && Number(s.recs[0].p_qtd_recebida) === 199.301 && /PESO X VALOR CONFERIDO POR LUIZ/.test(s.recs[0].p_obs || ''), JSON.stringify(s));

  // 3. Cancelar no aviso volta pra corrigir: nada gravado.
  await preparar([PROV()], { qtd: [199.301], respostas: [false] }); await rodar(); s = await estado();
  check('Cancelar no aviso: não grava nada', s.confirms.length === 1 && s.recs.length === 0, JSON.stringify(s));

  // 4. A segunda confirmação da mesma nota, no mesmo aparelho, segundos depois.
  const dois = [PROV(), PROV({ id: 'prov-2', pedido_id: 'ped-2' })];
  await preparar(dois, { qtd: [199.301, 199.301], val: [9100, 9100] });
  await rodar('prov-1'); await rodar('prov-2'); s = await estado();
  check('mesma nota e peso no segundo pedido: avisa que já foi confirmada', s.confirms.length === 3 && /Esta nota já foi confirmada neste item/.test(s.confirms[1]) && /199,301|199,30/.test(s.confirms[1]) && /em 22\/12/.test(s.confirms[1]), JSON.stringify(s.confirms));
  check('a primeira não avisou de nota repetida', !/já foi confirmada/.test(s.confirms[0]), s.confirms[0]);
  check('o segundo recebimento leva a marca', s.recs.length === 2 && /NOTA REPETIDA CONFERIDA POR LUIZ: já tinha 199,30/.test(s.recs[1].p_obs || ''), JSON.stringify(s.recs[1]));

  // 5. Uma nota, dois pedidos, cada um com o seu peso: normal, sem aviso.
  await preparar([PROV(), PROV({ id: 'prov-2', qtd_prevista: 60, valor_previsto: 2759.4 })], {});
  await rodar('prov-1'); await rodar('prov-2'); s = await estado();
  check('100 e 60 kg iguais aos pedidos na mesma nota: sem aviso', s.confirms.length === 2 && s.confirms.every(t => /Confirmar recebimento/.test(t)) && s.recs.length === 2, JSON.stringify(s.confirms));

  // 6. Carne com a nota confirmada noutro dia avisa mesmo com o peso do pedido (Pedreira 14/12).
  await preparar([PROV()], { hist: [HIST({ q: 160, em: '2026-12-16T15:00:00Z' })] }); await rodar(); s = await estado();
  check('nota de 6 dias atrás na mesma carne: avisa', avisou(s) && /160,00 KG confirmados em 16\/12/.test(s.confirms[0]), JSON.stringify(s.confirms));
  await preparar([PROV()], { hist: [HIST({ q: 160, em: '2026-12-01T15:00:00Z' })] }); await rodar(); s = await estado();
  check('nota de mais de 14 dias: não avisa', s.confirms.length === 1, JSON.stringify(s.confirms));
  await preparar([PROV()], { hist: [HIST({ q: 160, em: '2026-12-16T15:00:00Z', loja: 'caxias' }), HIST({ id: 'v2', q: 20, cat: 'cat-seca', em: '2026-12-16T15:00:00Z' }), HIST({ id: 'v3', q: 160, nf: '999111', em: '2026-12-16T15:00:00Z' })] }); await rodar(); s = await estado();
  check('outra loja, outro item ou outra nota: não avisa', s.confirms.length === 1, JSON.stringify(s.confirms));
  await preparar([PROV({ parcial_origem: 'prov-0' })], { hist: [HIST({ id: 'prov-0', q: 60, em: '2026-12-20T15:00:00Z' })] }); await rodar(); s = await estado();
  check('restante de entrega parcial com a mesma nota: não avisa', !s.confirms.some(t => /já foi confirmada/.test(t)) && s.recs.length === 1, JSON.stringify(s.confirms));

  // 7. Item comum: preço não entra; nota repetida só com a MESMA quantidade e diferente do pedido.
  const CEB = (o) => PROV(Object.assign({ catalogo_id: 'cat-ceb', qtd_prevista: 10, valor_previsto: 1250, gn_catalogo: { produto: 'Cebola saco 20 kg', und: 'SC', item_id: 101, origem_item_id: null } }, o));
  await preparar([CEB()], { qtd: [10], val: [750], hist: [HIST({ q: 6, cat: 'cat-ceb', em: '2026-12-15T15:00:00Z' })] }); await rodar(); s = await estado();
  check('cebola com preço 40% menor e número de nota que se repete: não avisa', s.confirms.length === 1, JSON.stringify(s.confirms));
  await preparar([CEB()], { qtd: [6], val: [750], hist: [HIST({ q: 6, cat: 'cat-ceb', em: '2026-12-15T15:00:00Z' })] }); await rodar(); s = await estado();
  check('cebola: 6 de novo na mesma nota, com pedido de 10: avisa', avisou(s) && /já foi confirmada/.test(s.confirms[0]), JSON.stringify(s.confirms));

  // 7b. Unidades no lugar de caixas (25/12/2026): Stella Pure Gold, pedido 1 CX, conferido 24.
  const STE = (o, c) => PROV(Object.assign({ catalogo_id: 'cat-ste', qtd_prevista: 1, valor_previsto: 6.34, gn_catalogo: Object.assign({ produto: 'ESTELLA PURE GOLD LN', und: 'CX', und_por_caixa: 24, item_id: 512, origem_item_id: null }, c) }, o));
  await preparar([STE()], { qtd: [24], val: [146.03] }); await rodar(); s = await estado();
  check('24 CX no lugar de 24 unidades: avisa e diz quanto pôr', avisou(s) && /Parece quantidade em unidades/.test(s.confirms[0]) && /ponha 1 na quantidade/.test(s.confirms[0]) && /576,00 unidades/.test(s.confirms[0]), s.confirms[0]);
  check('OK confirma assim mesmo e fica escrito', !s.alert && s.recs.length === 1 && /CAIXA X UNIDADE CONFERIDA POR LUIZ/.test(s.recs[0].p_obs || ''), JSON.stringify(s.recs));
  await preparar([STE()], { qtd: [24], val: [146.03], respostas: [false] }); await rodar(); s = await estado();
  check('Cancelar no aviso de caixa: nada gravado', s.recs.length === 0 && s.confirms.length === 1, JSON.stringify(s));
  for (const [nome, o, c, q] of [['1 caixa', {}, {}, 1], ['30 caixas pedidas e recebidas', { qtd_prevista: 30, valor_previsto: 190 }, {}, 30], ['24 pedidas, 24 recebidas', { qtd_prevista: 24, valor_previsto: 152 }, {}, 24], ['pediu 2, vieram 8 de caixa com 6 (Guaraná Jesus)', { qtd_prevista: 2, valor_previsto: 12.6 }, { und_por_caixa: 6 }, 8], ['item sem unidades por caixa', {}, { und_por_caixa: null }, 24]]) {
    await preparar([STE(o, c)], { qtd: [q], val: [q * 6.2] }); await rodar(); s = await estado();
    check('caixa × unidade, ' + nome + ': não avisa', s.recs.length === 1 && !avisou(s), JSON.stringify(s.confirms));
  }
  await preparar([STE(), PROV({ id: 'prov-2', catalogo_id: 'cat-x', qtd_prevista: 2, valor_previsto: 20, gn_catalogo: { produto: 'Copo', und: 'CX', und_por_caixa: 10, item_id: 900, origem_item_id: null } })], { qtd: [24, 2], val: [146.03, 20] });
  await page.evaluate(async (f) => { confirmarFornecedorTudo(f, '2026-12-22'); await _epProcessarFila(); }, FORN); s = await estado();
  check('lote: a caixa suspeita fica pra confirmar sozinha', /ESTELLA PURE GOLD LN — quantidade parece em unidades/.test(s.confirms[0] || '') && s.recs.length === 1 && s.recs[0].p_prov === 'prov-2', JSON.stringify(s));
  // O app pede unidades por caixa ao carregar a Entrega (sem isso a regra fica muda).
  check('a leitura da Entrega traz und_por_caixa', /status=eq\.AGUARDANDO&select=\*,gn_catalogo\([^)]*und_por_caixa/.test(require('fs').readFileSync(LOJAS, 'utf8')));

  // 8. "Chegou tudo certo": o suspeito fica pra confirmar um a um, o resto vai.
  await preparar([PROV(), PROV({ id: 'prov-2', catalogo_id: 'cat-seca', qtd_prevista: 20, valor_previsto: 698, gn_catalogo: { produto: 'Carne Seca', und: 'KG', item_id: 209, origem_item_id: null } })], { qtd: [199.301, 20] });
  await page.evaluate(async (f) => { await _epCarregarPrecoRef(); confirmarFornecedorTudo(f, '2026-12-22'); await _epProcessarFila(); }, FORN); s = await estado();
  check('lote: carne de sol suspeita fica de fora, com o motivo', s.confirms.length === 1 && /um a um:\n• Carne de Sol — peso não bate com o valor/.test(s.confirms[0]), JSON.stringify(s.confirms));
  check('lote: os outros itens são gravados', s.recs.length === 1 && s.recs[0].p_prov === 'prov-2', JSON.stringify(s.recs));

  // 9. Entrega de semana passada: a pergunta da chegada chama a confirmação de novo; um aviso só.
  await preparar([PROV({ data_entrega: '2026-12-18' })], { qtd: [199.301] }); await rodar();
  await page.click('#modalChegadaEntrega [data-acao="depois"]'); await page.waitForTimeout(150); s = await estado();
  check('com a pergunta da chegada, o aviso aparece uma vez', s.confirms.filter(t => /Confira na nota/.test(t)).length === 1 && s.recs.length === 1, JSON.stringify(s));

  // 10. Maglia fora; e sem o arquivo da regra a Entrega confirma como antes.
  await preparar([PROV({ loja_slug: 'maglia' })], { qtd: [199.301], loja: 'MAGLIA' }); await rodar(); s = await estado();
  check('Maglia: sem aviso', !s.confirms.some(t => /Confira na nota/.test(t)), JSON.stringify(s.confirms));
  await preparar([PROV()], { qtd: [199.301] });
  await page.evaluate(() => { window.__g = window.gnEntregaPeso; window.gnEntregaPeso = undefined; }); await rodar(); s = await estado();
  await page.evaluate(() => { window.gnEntregaPeso = window.__g; });
  check('sem gn-entrega-peso.js: confirma como antes', s.confirms.length === 1 && s.recs.length === 1, JSON.stringify(s));

  check('sem erro de JavaScript na página', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
