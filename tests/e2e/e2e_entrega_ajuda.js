// Pedido do dono (19/12/2026): a confirmação da Entrega é a trava que mais fecha os apps —
// "criar uma ajuda pras lojas, sem deixar de bloquear". Duas ajudas, a trava não muda:
//
// 1. Home da loja, card "🚚 itens de entrega sem confirmar": contagem regressiva até a trava
//    (prazo = sexta da semana seguinte à data prevista; liga na virada pra sábado).
//    Seg–qua "⏳ N itens travam o app no sábado DD/MM", quinta "⚠️ AMANHÃ…", sexta "⏰ HOJE
//    é o último dia", depois "🔒 já passaram do prazo". Quinta e sexta ficam urgentes.
// 2. Lojas › Entrega: "✅ Chegou tudo certo — N itens da entrega de DD/MM" por fornecedor ×
//    data prevista (2+ itens). Uma nota (pedida uma vez), uma pergunta de "chegou antes da
//    contagem" quando é de semana passada, um "tem certeza" — e cada item grava igual ao
//    Confirmar dele (mesma fila, mesmo rpc). Fica de fora e continua um a um: barril
//    (validade), parcial marcada, quantidade zerada, carne ou preço fora do normal.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + JSON.stringify(extra).slice(0, 500) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});

  // ── 1. Home: contagem regressiva ─────────────────────────────────────────────────────
  // 16/12 (qua) → prazo sexta 25/12. 09/12 (qua) → prazo 18/12 (já vencido a partir de 19/12).
  const abrirHome = async (relogio, provs) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, relogio);
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      if (/gn_provisoes/.test(u) && /status=eq\.AGUARDANDO/.test(u)) {
        const lt = (u.match(/data_entrega=lt\.([\d-]+)/) || [])[1];
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(provs.filter(p => !lt || p.data_entrega < lt)) });
      }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await page.waitForFunction(() => { try { return typeof _renderEntregasConfHome === 'function' && !!window.gnEntregaAcesso; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
      catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
    }
    const out = await page.evaluate(async () => {
      await _renderEntregasConfHome(true, { loja: 'BOULEVARD' }, false);
      const el = document.getElementById('entregas-conf-home-card');
      const c = el && el.querySelector('.entregas-contagem');
      return { txt: el ? el.innerText.replace(/\s+/g, ' ') : '', cont: c ? c.innerText.replace(/\s+/g, ' ') : '', info: el ? el.dataset.homeInfo || '' : '',
        larg: document.documentElement.scrollWidth, pura: typeof _entregaContagem === 'function' ? _entregaContagem([
          { data_entrega: '2026-12-16' }, { data_entrega: '2026-12-17', data_entrega_fim: '2026-12-21' }, { data_entrega: '2026-12-09', exclusao_solicitada_em: 'x' }], '2026-12-22') : null };
    });
    out.erros = erros; await ctx.close(); return out;
  };
  const P = [
    { fornecedor: 'IEV', data_entrega: '2026-12-16', data_entrega_fim: null },
    { fornecedor: 'IEV', data_entrega: '2026-12-16', data_entrega_fim: null },
    { fornecedor: 'KIPOLPA', data_entrega: '2026-12-17', data_entrega_fim: null },
  ];
  let h = await abrirHome('2026-12-22T09:00:00', P);
  check('pura: 2 com prazo 25/12 (o período até 21/12 vence 01/01) e a com exclusão pedida fica fora',
    h.pura && h.pura.travando === 0 && h.pura.prazo === '2026-12-25' && h.pura.n === 1 && h.pura.dias === 3, h.pura);
  check('terça 22/12: "⏳ 3 itens travam o app no sábado 26/12 … até sexta 25/12 (faltam 3 dias)"',
    /⏳ 3 itens travam o app no sábado 26\/12/.test(h.cont) && /até sexta 25\/12/.test(h.cont) && /faltam 3 dias/.test(h.cont), h.cont);
  check('terça: a contagem vem logo abaixo do título e o resto do card continua', /🚚 3 itens de entrega sem confirmar/.test(h.txt) && /só conta o que foi confirmado/.test(h.txt), h.txt);
  check('cabe em 390 px', h.larg <= 390, h.larg);
  h = await abrirHome('2026-12-24T09:00:00', P);
  check('quinta 24/12: "⚠️ AMANHÃ (sexta 25/12) é o último dia" e urgente', /AMANHÃ \(sexta 25\/12\) é o último dia: 3 itens travam o app na virada pra sábado/.test(h.cont) && /"urgente":true/.test(h.info) && /último dia amanhã/.test(h.info), [h.cont, h.info]);
  h = await abrirHome('2026-12-25T09:00:00', P);
  check('sexta 25/12: "⏰ HOJE é o último dia … à meia-noite" e urgente', /HOJE é o último dia: 3 itens travam o app à meia-noite/.test(h.cont) && /"urgente":true/.test(h.info) && /trava hoje à meia-noite/.test(h.info), [h.cont, h.info]);
  h = await abrirHome('2026-12-26T09:00:00', P.concat([{ fornecedor: 'COCA', data_entrega: '2026-12-23', data_entrega_fim: null }]));
  check('sábado 26/12: "🔒 3 itens já passaram do prazo" (a de 23/12 ainda não conta)', /🔒 3 itens já passaram do prazo/.test(h.cont) && /já travando/.test(h.info), [h.cont, h.info]);
  h = await abrirHome('2026-12-22T09:00:00', [{ fornecedor: 'IEV', data_entrega: '2026-12-16', data_entrega_fim: null }]);
  check('1 item: singular ("1 item trava … se não for confirmado")', /⏳ 1 item trava o app no sábado 26\/12 se não for confirmado/.test(h.cont), h.cont);
  check('sem erro de JavaScript na Home', h.erros.length === 0, h.erros);

  // ── 2. Lojas: ✅ Chegou tudo certo ────────────────────────────────────────────────────
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-17T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try {
      await page.waitForFunction(() => { try { return typeof confirmarEntrega === 'function' && typeof _epFilaPendente !== 'undefined' && typeof provisoesEntrega !== 'undefined'; } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) { console.log('FALHOU: o app Lojas não carregou'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  const BARRIL = 'd8d457b1-0fb9-4c58-952b-27c175700f1f';
  const prov = (id, extra) => Object.assign({ id, pedido_id: 'ped-1', catalogo_id: 'cat-' + id, loja_slug: 'boulevard', fornecedor: 'IEV',
    fornecedor_entregue: null, parcial_origem: null, data_entrega: '2026-12-16', data_entrega_fim: null, qtd_prevista: 2, valor_previsto: 100,
    status: 'AGUARDANDO', gn_catalogo: { produto: 'Item ' + id, und: 'UND', item_id: 1 }, gn_pedidos: { data_pedido: '2026-12-14', regiao: 'RJ' } }, extra || {});
  const montar = (provs, opts) => page.evaluate(({ provs, opts }) => {
    loja = 'BOULEVARD'; tab = 'entrega';
    usuarioAtual = { nome: 'Rafa', cargo: 'gerente' };
    provisoesEntrega = provs; provisoesHistorico = [];
    _epNotaPorForn = {}; _epFilaPendente = {}; _epConfirmadosSessao = {}; _epPrecoRef = {};
    window.__rpc = []; window.__confirm = []; window.__alert = null;
    sbRequest = async (rota, opt) => { const corpo = opt && opt.body ? JSON.parse(opt.body) : null; if (rota === 'rpc/gn_entrega_confirmar') { window.__rpc.push(corpo); return 'ok'; } return []; };
    _epFilaSalvar = () => {}; carregarEntregas = async () => {}; autoSave = () => {};
    showToast = (t) => { window.__toast = t; };
    alert = (t) => { window.__alert = t; };
    confirm = (t) => { window.__confirm.push(t); return opts.confirmar !== false; };
    if (opts.nota) _epNotaSet('IEV', '58263', 600);
    try { render(); } catch (e) { return 'render: ' + e.message; }
    document.querySelectorAll('.ep-grupo').forEach(g => g.classList.add('aberto'));
    return 'ok';
  }, { provs, opts: opts || {} });
  const estado = () => page.evaluate(() => ({ rpc: window.__rpc, confirm: window.__confirm, alert: window.__alert, toast: window.__toast,
    fila: (_epFilaPendente.BOULEVARD || []).length, sessao: Object.keys(_epConfirmadosSessao) }));
  const esperarFila = () => page.waitForFunction(() => !(_epFilaPendente.BOULEVARD || []).length, null, { timeout: 5000 }).catch(() => {});

  // 2a. Botão por fornecedor × data, só com 2+ itens.
  const PROVS = [prov('a'), prov('b'), prov('c'), prov('d', { data_entrega: '2026-12-17' }), prov('k', { fornecedor: 'KIPOLPA' })];
  let m = await montar(PROVS, { nota: true });
  let botoes = await page.evaluate(() => [...document.querySelectorAll('.ep-lote-btn')].map(b => b.dataset.forn + '|' + b.dataset.data + '|' + b.innerText.trim()));
  check('render sem erro', m === 'ok', m);
  check('um botão só: IEV 16/12 com 3 itens (o de 17/12 e o Kipolpa têm 1 item)', botoes.length === 1 && /^IEV\|2026-12-16\|✅ Chegou tudo certo — 3 itens da entrega de 16\/12/.test(botoes[0]), botoes);
  check('o botão fica dentro do grupo do fornecedor, antes dos itens', await page.evaluate(() => { const b = document.querySelector('.ep-lote'); return !!b && b.parentElement.classList.contains('ep-grupo-body') && b === b.parentElement.firstElementChild; }));

  // 2a'. O histórico (recebidos) não ganha o botão.
  await page.evaluate(() => { provisoesHistorico = [{ id: 'h1', fornecedor: 'IEV', status: 'RECEBIDO_OK', data_entrega: '2026-12-10', qtd_prevista: 1, valor_previsto: 10, atualizado_em: '2026-12-11T12:00:00Z', gn_catalogo: { produto: 'H1', und: 'UND' }, gn_recebimentos: [{ qtd_recebida: 1, valor_recebido: 10 }] },
    { id: 'h2', fornecedor: 'IEV', status: 'RECEBIDO_OK', data_entrega: '2026-12-10', qtd_prevista: 1, valor_previsto: 10, atualizado_em: '2026-12-11T12:00:00Z', gn_catalogo: { produto: 'H2', und: 'UND' }, gn_recebimentos: [{ qtd_recebida: 1, valor_recebido: 10 }] }]; render(); });
  botoes = await page.evaluate(() => [...document.querySelectorAll('.ep-lote-btn')].map(b => b.dataset.data));
  check('recebimentos confirmados (histórico) não ganham o botão', botoes.length === 1 && botoes[0] === '2026-12-16', botoes);
  await page.evaluate(() => { provisoesHistorico = []; render(); document.querySelectorAll('.ep-grupo').forEach(g => g.classList.add('aberto')); });

  // 2b. Com nota: um "tem certeza", 3 gravações com a nota; o item editado vai como divergência.
  await page.evaluate(() => { document.getElementById('ep_qtd_b').value = '1'; document.getElementById('ep_val_b').value = '50'; });
  await page.evaluate(s => document.querySelector(s).click(), '.ep-lote-btn');
  await esperarFila();
  let s = await estado();
  check('um "tem certeza" só, com fornecedor, data, itens, total e a nota', s.confirm.length === 1 && /Confirmar que chegou TUDO de IEV \(entrega de 16\/12\)/.test(s.confirm[0]) && /3 itens · R\$ 250,00/.test(s.confirm[0]) && /Nota: 58263/.test(s.confirm[0]), s.confirm);
  check('avisa que 1 vai como divergência', /1 com quantidade diferente do pedido — vai como divergência/.test(s.confirm[0] || ''), s.confirm);
  check('grava os 3 pelo mesmo rpc do Confirmar, com a nota em cada um', s.rpc.length === 3 && s.rpc.every(c => c.p_nota_numero === '58263' && Number(c.p_nota_valor) === 600 && c.p_validado_por === 'Rafa') && s.rpc.map(c => c.p_prov).sort().join() === 'a,b,c', s.rpc);
  check('status certo: a e c RECEBIDO_OK, b DIVERGENCIA (1 de 2, R$ 50)', (() => { const by = {}; s.rpc.forEach(c => by[c.p_prov] = c); return by.a && by.a.p_status === 'RECEBIDO_OK' && by.c.p_status === 'RECEBIDO_OK' && by.b.p_status === 'DIVERGENCIA' && Number(by.b.p_qtd_recebida) === 1 && Number(by.b.p_valor_recebido) === 50 && Number(by.b.p_diferenca) === -1; })(), s.rpc);
  check('mesma semana: não pergunta da contagem (sem chegou_em)', s.rpc.every(c => !('p_chegou_em' in c)) && !(await page.$('#modalChegadaEntrega')), s.rpc);
  check('d (17/12) e Kipolpa ficam pendentes', !s.rpc.some(c => c.p_prov === 'd' || c.p_prov === 'k'));

  // 2c. Cancelar no "tem certeza": nada grava.
  await montar(PROVS, { nota: true, confirmar: false });
  await page.evaluate(s => document.querySelector(s).click(), '.ep-lote-btn');
  s = await estado();
  check('cancelou: nada vai pra fila nem pro banco', s.rpc.length === 0 && s.fila === 0 && s.sessao.length === 0, s);

  // 2d. Barril, parcial, zerado e preço absurdo ficam de fora e aparecem na pergunta.
  const PROVS2 = [prov('a'), prov('b'), prov('bar', { catalogo_id: BARRIL, gn_catalogo: { produto: 'Chopp Claro', und: 'BARRIL' } }),
    prov('par'), prov('zer'), prov('car', { valor_previsto: 0, gn_catalogo: { produto: 'Picanha', und: 'KG', item_id: 392 } })];
  await montar(PROVS2, { nota: true });
  await page.evaluate(() => { document.getElementById('ep_parc_par').checked = true; document.getElementById('ep_qtd_zer').value = '0'; document.getElementById('ep_qtd_car').value = '50'; });
  await page.evaluate(s => document.querySelector(s).click(), '.ep-lote-btn');
  await esperarFila();
  s = await estado();
  check('só a e b vão juntos', s.rpc.map(c => c.p_prov).sort().join() === 'a,b', s.rpc.map(c => c.p_prov));
  check('a pergunta lista o que fica pra confirmar um a um e por quê', /Ficam pra confirmar um a um/.test(s.confirm[0] || '') && /Chopp Claro — barril/.test(s.confirm[0]) && /Item par — entrega parcial/.test(s.confirm[0]) && /Item zer — quantidade zerada/.test(s.confirm[0]) && /Picanha — quantidade de carne fora do normal/.test(s.confirm[0]), s.confirm);

  // 2e. Sem nota: pede a nota uma vez e, ao salvar, segue pro lote (não pro item).
  await montar(PROVS, { nota: false });
  // O Salvar confere antes se o número já foi usado (gn-nota-foto.js): espera a resposta.
  const salvarNota = async () => { await page.evaluate(() => _salvarNotaEntrega()); await page.waitForFunction(() => !((document.getElementById('modalNotaEntrega') || { dataset: {} }).dataset.esperando)); };
  await page.evaluate(s => document.querySelector(s).click(), '.ep-lote-btn');
  const temModal = !!(await page.$('#modalNotaEntrega'));
  await page.evaluate(([s, v]) => { document.querySelector(s).value = v; }, ['#notaEntregaNumero', '777123']);
  await page.evaluate(([s, v]) => { document.querySelector(s).value = v; }, ['#notaEntregaValor', '300']);
  await salvarNota();
  await esperarFila();
  s = await estado();
  check('sem nota: abre o modal da nota', temModal);
  check('salvou a nota: vem o "tem certeza" do lote (não o de um item) e grava os 3 com a nota nova', s.confirm.length === 1 && /TUDO de IEV/.test(s.confirm[0]) && s.rpc.length === 3 && s.rpc.every(c => c.p_nota_numero === '777123'), s);

  // 2f. Desistiu do lote no modal da nota: o Confirmar de um item volta a ser só dele.
  await montar(PROVS, { nota: false });
  await page.evaluate(s => document.querySelector(s).click(), '.ep-lote-btn');
  await page.evaluate(() => { const m = document.getElementById('modalNotaEntrega'); if (m) m.remove(); iniciarConfirmacaoEntrega('a'); });
  await page.evaluate(([s, v]) => { document.querySelector(s).value = v; }, ['#notaEntregaNumero', '888123']);
  await page.evaluate(([s, v]) => { document.querySelector(s).value = v; }, ['#notaEntregaValor', '100']);
  await salvarNota();
  await esperarFila();
  s = await estado();
  check('depois de desistir do lote, o Confirmar do item confirma só ele', s.rpc.length === 1 && s.rpc[0].p_prov === 'a' && /Confirmar recebimento de "Item a"/.test(s.confirm[0] || ''), s);

  // 2g. Entrega de semana passada (hoje 22/12, entrega 16/12): uma pergunta só, vale pra todos.
  await CAMINHOS.fixarRelogio(ctx, '2026-12-22T14:00:00').catch(() => {});
  await page.evaluate(() => { _epNotaHoje = () => '2026-12-22'; });
  await montar([prov('a'), prov('b')], { nota: true });
  await page.evaluate(s => document.querySelector(s).click(), '.ep-lote-btn');
  const perg = await page.evaluate(() => { const m = document.getElementById('modalChegadaEntrega'); return m ? m.innerText.replace(/\s+/g, ' ') : ''; });
  check('pergunta "chegou antes da contagem?" uma vez, pelo lote', /Chegou antes da contagem de segunda/.test(perg) && /2 itens de IEV/.test(perg), perg);
  await page.evaluate(s => document.querySelector(s).click(), '#modalChegadaEntrega button[data-acao="antes"]');
  await esperarFila();
  s = await estado();
  check('"antes": os 2 gravam chegou_em 16/12 e o tem-certeza diz isso', s.rpc.length === 2 && s.rpc.every(c => c.p_chegou_em === '2026-12-16') && /Chegou antes da contagem/.test(s.confirm[0] || ''), s);

  check('sem erro de JavaScript no Lojas', erros.length === 0, erros);
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); });
