// Lojas › Entrega: preço da nota, e Painel › Estoque › 💵 Preço da nota (29/12/2026, pedido do dono).
// Caso real: tilápia pedida a R$ 38,90 e cobrada a R$ 37,90 na nota. Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || C.pub('gn-lojas.html'), HOME = process.env.ARQ_HOME || C.pub('gn-home.html'), FOTOS = process.env.FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
const prov = (id, forn, produto, und, cx, q, v, x) => Object.assign({ id, loja_slug: 'pedreira', catalogo_id: 'c-' + id, fornecedor: forn, status: 'AGUARDANDO', data_entrega: '2026-12-29', data_entrega_fim: null, qtd_prevista: q, valor_previsto: v, gn_catalogo: { produto, und, und_por_caixa: cx, item_id: 9000 }, gn_pedidos: { data_pedido: '2026-12-28', regiao: 'RJ' } }, x);
const PEND = [prov('til', 'PEIXE', 'FILE TILAPIA', 'KG', null, 40, 1556), prov('agua', 'COCA COLA', 'AGUA COM GAS CX C/ 12', 'CX', 12, 8, 114.96), prov('sol', 'PEIXE', 'CARNE DE SOL', 'KG', null, 100, 4599, { gn_catalogo: { produto: 'CARNE DE SOL', und: 'KG', und_por_caixa: null, item_id: 207 } }), prov('ter', 'PEIXE', 'ITEM DE TRES', 'UND', null, 3, 100), prov('sem', 'PEIXE', 'SEM VALOR', 'UND', null, 2, 0)];

async function lojas(b, o) {
  const ctx = await b.newContext({ viewport: { width: o.w, height: 900 }, hasTouch: !!o.toque, isMobile: !!o.toque, serviceWorkers: 'block', timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
  await C.fixarRelogio(ctx, '2026-12-29T14:00:00-03:00');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  if (o.semArquivo) await ctx.route('**/gn-entrega-preco.js', r => r.abort());
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
  const dial = { msgs: [], sim: true }; p.on('dialog', d => { dial.msgs.push(d.message()); return dial.sim ? d.accept() : d.dismiss(); });
  await p.goto('file://' + LOJAS);
  await p.waitForFunction(() => { try { return typeof confirmarEntrega === 'function' && typeof provisoesEntrega !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.waitForTimeout(300);
  await p.evaluate(({ PEND, lj }) => {
    window.__pend = PEND; window.__rpc = [];
    usuarioAtual = { nome: 'Renata', cargo: 'gerente', loja: lj, id: 1, validado: true }; loja = lj;
    sbRequest = async (rota, opt) => { await 0; const c = opt && opt.body ? JSON.parse(opt.body) : null;
      if (rota === 'rpc/gn_entrega_confirmar') { window.__rpc.push(c); window.__pend = window.__pend.filter(x => x.id !== c.p_prov); return 'ok'; }
      if (/^gn_provisoes\?.*status=eq\.AGUARDANDO/.test(rota)) return JSON.parse(JSON.stringify(window.__pend)); return []; };
    autoSave = () => {}; showToast = () => {}; const lo = document.getElementById('loginOverlay'); if (lo) lo.remove();
    _epNotaSet('PEIXE', '3640873', 7000); _epNotaSet('COCA COLA', '58263', 400); render(); goTab('entrega');
  }, { PEND: o.maglia ? PEND.map(x => Object.assign({}, x, { loja_slug: 'maglia' })) : PEND, lj: o.maglia ? 'MAGLIA' : 'PEDREIRA' });
  await p.waitForSelector('#ep_qtd_til', { state: 'attached', timeout: 8000 });
  await p.evaluate(() => { ['PEIXE', 'COCA_COLA'].forEach(f => { const e = document.getElementById('ep_pend_' + f); if (e && !e.classList.contains('aberto')) toggleEpGrupo('ep_pend_' + f); }); });
  const v = id => p.evaluate(id => ['qtd', 'pre', 'val'].map(k => (document.getElementById('ep_' + k + '_' + id) || {}).value).join('|'), id);
  const aviso = id => p.evaluate(id => { const e = document.getElementById('ep_prav_' + id); return e ? (e.dataset.tipo || '') + '|' + e.innerText.replace(/\s+/g, ' ').trim() : null; }, id);
  const poe = (c, t) => p.fill('#' + c, t);
  const conf = async id => { const n = await p.evaluate(() => window.__rpc.length); await p.evaluate(id => iniciarConfirmacaoEntrega(id), id); await p.waitForFunction(n => window.__rpc.length > n, n, { timeout: 2500 }).catch(() => {}); return p.evaluate(n => window.__rpc[n] || null, n); };
  return { ctx, p, erros, dial, v, aviso, poe, conf };
}

async function tela(b, w, toque) {
  const L = w + ' px: ', a = await lojas(b, { w, toque }), { p, v, aviso, poe, conf, dial } = a;
  check(L + 'começa com o pedido e sem aviso', await v('til') === '40|38,90|1556' && await aviso('til') === '|' && await v('agua') === '8|14,37|114.96', [await v('til'), await v('agua')]);
  check(L + 'item sem valor no pedido: tela de antes', await v('sem') === '2||', await v('sem'));
  await poe('ep_pre_til', '37,90');
  check(L + 'preço da nota muda o total', await v('til') === '40|37,90|1516' && /^barato\|R\$ 1,00 mais barato por kg.*38,90.*R\$ 40,00/.test(await aviso('til')), [await v('til'), await aviso('til')]);
  await poe('ep_qtd_til', '38.5'); check(L + 'peso muda o total, com o preço digitado', await v('til') === '38.5|37,90|1459.15', await v('til'));
  await poe('ep_qtd_til', '40'); await poe('ep_val_til', '1476'); check(L + 'total digitado ajusta o preço', await v('til') === '40|36,90|1476', await v('til'));
  await poe('ep_qtd_til', '41'); check(L + 'total digitado não é apagado pela quantidade', await v('til') === '41|36,00|1476', await v('til'));
  await poe('ep_qtd_ter', '6'); check(L + 'só a quantidade: preço do pedido inteiro, sem perder centavo', await v('ter') === '6|33,33|200' && await aviso('ter') === '|', [await v('ter'), await aviso('ter')]);
  await poe('ep_qtd_ter', '3'); check(L + 'voltou a quantidade: volta o total do pedido', await v('ter') === '3|33,33|100', await v('ter'));
  await poe('ep_pre_agua', '1,89'); check(L + 'preço de uma garrafa na caixa: percebe', /^unidade\|.*1,89.*caixa com 12/.test(await aviso('agua')), await aviso('agua'));
  await p.locator('[data-ep-usar="agua"]').click(); check(L + 'botão põe o preço da caixa', await v('agua') === '8|22,68|181.44' && /^caro\|/.test(await aviso('agua')), [await v('agua'), await aviso('agua')]);
  await poe('ep_pre_agua', '2273'); check(L + 'vírgula esquecida: avisa', /^longe\|.*vírgula/.test(await aviso('agua')), await aviso('agua'));
  dial.msgs = []; check(L + 'e a trava de preço absurdo segura no Confirmar', await conf('agua') === null && /Preço fora do normal/.test(dial.msgs[0] || ''), dial.msgs);
  await poe('ep_pre_agua', ''); check(L + 'preço vazio: total vazio e aviso', await v('agua') === '8||' && /^falta/.test(await aviso('agua')), [await v('agua'), await aviso('agua')]);
  dial.sim = false; dial.msgs = []; await conf('agua'); check(L + 'confirmar sem preço diz que fica com valor zero', /valor zero/.test(dial.msgs.join()), dial.msgs); dial.sim = true;
  await poe('ep_pre_agua', '22,73'); check(L + 'Coca e Ambev: lembrete do imposto; os outros não', await p.locator('.ep-preco-imposto').count() === 1);
  // Redesenhar não perde nada.
  const antes = [await v('til'), await v('agua'), await aviso('agua')]; await p.evaluate(() => { document.activeElement.blur(); return carregarEntregas(true); }); await p.waitForTimeout(200);
  check(L + 'a lista recarregou: números e aviso continuam', JSON.stringify([await v('til'), await v('agua'), await aviso('agua')]) === JSON.stringify(antes), [antes, await v('til'), await v('agua'), await aviso('agua')]);
  await poe('ep_qtd_agua', '10'); check(L + 'e a regra continua: total acompanha o preço digitado', await v('agua') === '10|22,73|227.3', await v('agua')); await poe('ep_qtd_agua', '8');
  if (FOTOS) { await p.locator('#ep_pre_agua').scrollIntoViewIfNeeded(); await p.screenshot({ path: FOTOS + '/entrega_' + w + '.png' }); }
  check(L + 'nada passa da largura', await p.evaluate(() => [...document.querySelectorAll('[id^="ep_pre_"],[id^="ep_val_"]')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.left >= 0 && r.right <= innerWidth + 1); })));
  // Gravação.
  await poe('ep_qtd_til', '40'); await poe('ep_pre_til', '37,90'); dial.msgs = []; let g = await conf('til');
  check(L + 'grava 40 kg e R$ 1.516, com a nota; o "tem certeza" mostra os dois preços', g && +g.p_qtd_recebida === 40 && +g.p_valor_recebido === 1516 && /37,90 por kg \(pedido R\$ 38,90\)/.test(dial.msgs.join()), [g, dial.msgs]);
  check(L + 'nada escreve no Catálogo', await p.evaluate(() => window.__rpc.every(x => !/custo/.test(JSON.stringify(x)))));
  // Peso errado: 320 kg com o pedido de 100. O total acompanha; quem denuncia é a nota.
  await p.evaluate(() => { _epNotaSet('PEIXE', '3702971', 4459); }); await poe('ep_qtd_sol', '220'); dial.msgs = []; dial.sim = false; g = await conf('sol');
  check(L + 'item maior que a nota inteira: pergunta, e Cancelar volta', g === null && /mais que a nota inteira/.test(dial.msgs[0] || '') && /10\.117,80/.test(dial.msgs[0]), dial.msgs);
  dial.sim = true; g = await conf('sol'); check(L + 'conferido, grava e fica escrito', g && +g.p_qtd_recebida === 220 && /MAIOR QUE A NOTA CONFERIDO POR RENATA/.test(JSON.stringify(g)), g);
  // Parcial: parte do que chegou, no preço da nota.
  await p.evaluate(() => { _epNotaSet('PEIXE', '3702971', 4459); }); await poe('ep_qtd_ter', '1'); await p.locator('#ep_parc_ter').check(); g = await conf('ter');
  check(L + 'entrega parcial grava só a parte', g && +g.p_qtd_recebida === 1 && Math.abs(+g.p_valor_recebido - 33.33) < 0.01, g);
  check(L + 'sem erro de página', !a.erros.length, a.erros); await a.ctx.close();
}

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  await Promise.all([tela(b, 320, true), tela(b, 390, true), tela(b, 1200, false)]);
  for (const [n, o] of [['Maglia', { w: 390, maglia: true }], ['sem o arquivo', { w: 390, semArquivo: true }]]) {
    const a = await lojas(b, o); await a.poe('ep_qtd_til', '30');
    check(n + ': tela de antes, sem o campo novo', await a.v('til') === '30||1556' && await a.p.evaluate(() => /Valor Recebido/i.test(document.getElementById('ep_val_til').parentNode.textContent)) && !a.erros.length, [await a.v('til'), a.erros]); await a.ctx.close();
  }

  // Painel.
  const ctx = await b.newContext({ viewport: { width: 360, height: 900 }, timezoneId: 'America/Sao_Paulo' }); await C.fixarRelogio(ctx, '2026-12-29T14:00:00-03:00');
  const rec = (id, loja, cat, q, v, qp, vp, custo, em) => ({ id, qtd_recebida: q, valor_recebido: v, validado_em: em || '2026-12-22T15:00:00Z', gn_provisoes: { loja_slug: loja, catalogo_id: cat, fornecedor: 'FORN <b>', qtd_prevista: qp, valor_previsto: vp, gn_catalogo: { produto: 'ITEM ' + cat, und: cat === 'agua' ? 'CX' : 'KG', und_por_caixa: cat === 'agua' ? 12 : null, custo } } });
  const REC = [rec(1, 'bangu', 'til', 40, 1516, 40, 1556, 38.9), rec(2, 'caxias', 'til', 20, 758, 20, 778, 38.9), rec(3, 'pedreira', 'til', 20, 778, 20, 778, 38.9),
    rec(4, 'bangu', 'agua', 8, 181.84, 8, 114.96, 14.37), rec(5, 'boulevard', 'agua', 10, 227.3, 10, 143.7, 14.37), rec(6, 'bangu', 'agua', 8, 160, 8, 114.96, 14.37, '2026-12-16T15:00:00Z'),
    rec(7, 'bangu', 'acertado', 10, 200, 10, 150, 20), rec(8, 'caxias', 'acertado', 10, 200, 10, 150, 20),   // o Catálogo já foi corrigido
    rec(9, 'caxias', 'uma', 10, 120, 10, 100, 10), rec(10, 'bangu', 'caixa', 1, 500, 1, 10, 10), rec(12, 'bangu', 'pouco', 10, 101, 10, 100, 10), rec(13, 'caxias', 'pouco', 10, 101, 10, 100, 10), rec(11, 'maglia', 'til', 1, 30, 1, 38.9, 38.9)];
  let quebra = false; const esc = [];
  await ctx.route('**/rest/v1/**', r => { const q = r.request(), u = decodeURIComponent(q.url()), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (q.method() !== 'GET' && !/rpc\//.test(u)) esc.push(u);
    if (/gn_recebimentos/.test(u) && /fornecedor,qtd_prevista/.test(u)) return quebra ? r.fulfill({ status: 500, body: '{}' }) : j(/offset=0/.test(u) ? REC : []);
    if (/offset=([1-9])/.test(u)) return j([]);
    if (/gn_catalogo/.test(u)) return j([{ id: 'x', item_id: 207, produto: 'Carne', und: 'KG', regiao: 'RJ', custo: 46, ativo: true }]);
    if (/gn_estoque_conversao/.test(u)) return j([{ item_id: 207, base: 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'auto' }]); return j([]); });
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
  await p.goto('file://' + HOME); await p.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnEntregaPreco; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.evaluate(() => { session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block'; window.__w = []; window.open = u => { window.__w.push(decodeURIComponent(u)); }; _setDashTab('estoque'); });
  await p.locator('[data-est-vista="preconota"]').click(); await p.waitForSelector('.est-preconota .epp-item');
  const t = await p.evaluate(() => { const e = document.querySelector('.est-preconota'), x = s => [...e.querySelectorAll(s)].map(n => n.textContent.replace(/\s+/g, ' ').trim()); return { fora: x('.epp-fora')[0], varias: [...e.querySelectorAll('.epp-item')].filter(n => !n.closest('details')).map(n => n.dataset.cat).join(), pouco: [...e.querySelectorAll('.epp-pouco .epp-item')].map(n => n.dataset.cat).join(), uma: [...e.querySelectorAll('.epp-uma .epp-item')].map(n => n.dataset.cat).join(), til: x('[data-cat="til"]')[0], agua: x('[data-cat="agua"]')[0], lojas: x('.epp-lojas [data-loja]'), larg: document.documentElement.scrollWidth }; });
  check('painel: duas lojas ou mais em cima, uma só recolhida; corrigido no Catálogo sai', t.varias === 'agua,til' && t.uma === 'uma' && t.pouco === 'pouco', t);
  check('painel: tilápia baixou 2,6%, sem contar quem só confirmou', /38,90 → R\$ 37,90Baixou 2,6%\. Bangu, Caxias\./.test(t.til), t.til);
  check('painel: vale o último preço de cada loja', /por caixa com 12.*14,37 → R\$ 22,73Subiu 58,2%/.test(t.agua), t.agua);
  check('painel: unidade × caixa fica fora e é dito', /^1 recebimento /.test(t.fora || ''), t.fora);
  check('painel: quem digita o preço, sem Maglia, do menor para o maior', t.lojas.length === 4 && /^Pedreira0 de 1 \(0%\)/.test(t.lojas[0]) && !/Maglia/.test(t.lojas.join()), t.lojas);
  await p.locator('[data-epp-wpp]').click(); const w = await p.evaluate(() => window.__w[0]);
  const muitos = await p.evaluate(() => { const L = []; for (let i = 0; i < 13; i++) ['a', 'b'].forEach(l => L.push({ loja: l, cat: 'k' + i, produto: 'k' + i, und: 'KG', forn: 'F', custo: 10, qtd: 10 + i, valor: 12 * (10 + i), prev: 1, valorPrev: 10, ts: 1 })); const R = gnEntregaPreco.montar(L); return [R.varias.length, R.varias[0].cat, R.varias[0].pct]; });
  check('painel: o que mais pesa em dinheiro vem primeiro', muitos[0] === 13 && muitos[1] === 'k12' && Math.round(muitos[2]) === 20, muitos);
  check('painel: mensagem com os itens de duas lojas ou mais', /ITEM til \(FORN <b>\): Catálogo R\$ 38,90, nota R\$ 37,90/.test(w) && !/ITEM uma/.test(w), w);
  check('painel: cabe em 360 px, só lê e sem erro', t.larg <= 360 && !esc.length && !erros.length, [t.larg, esc, erros]);
  if (FOTOS) await p.locator('.est-preconota').screenshot({ path: FOTOS + '/painel.png' });
  quebra = true; await p.locator('[data-epp-dias="30"]').click(); await p.waitForFunction(() => /Não deu pra carregar/.test(document.querySelector('.est-preconota').textContent)); check('painel: falha de leitura aparece escrita', await p.locator('.epp-item').count() === 0);
  await b.close(); console.log(`\n${ok} ok, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); console.log(`\n${ok} ok, ${falhou + 1} falhou`); process.exit(1); });
