// Pedido do dono (13/12/2026): "Fazer as travas" — quantidade absurda de carne na Entrega.
//
// Caso real: Norte Shopping, carne seca, semana de 05/10 — pedido de 20 kg conferido como
// 22.700 kg (era 22,7). Só nas 4 carnes da aba Carnes (item 207, 209, 392, 237, ou a cópia
// de SP via origem_item_id). Normal = o pedido. Mais de 3× pede confirmação; mais de 10× a
// loja não confirma e só mestre/compras passam, com a marca no recebimento. Maglia fora.
//
// Roda o fluxo de verdade (confirmarEntrega → fila → rpc) interceptando o que iria ao banco.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 300) : '')); c ? ok++ : falhou++; };

const HOJE = '2026-12-13';

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try {
      await page.waitForFunction(() => { try {
        return typeof confirmarEntrega === 'function' && typeof _epQtdCarneAbsurda === 'function'
            && typeof _epCarregarPrecoRef === 'function' && typeof _epFilaPendente !== 'undefined';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) { console.log('FALHOU: o app Lojas não carregou (ou falta o código novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  // Carne seca pedida 20 kg a R$ 32,60 = R$ 652.
  const PROV = (extra) => Object.assign({
    id: 'prov-1', pedido_id: 'ped-1', pedido_item_id: 'pi-1', catalogo_id: 'cat-seca', loja_slug: 'bangu',
    fornecedor: 'DESCARTAVEIS RIO', fornecedor_entregue: null, parcial_origem: null,
    data_entrega: '2026-12-08', data_entrega_fim: null,
    qtd_prevista: 20, valor_previsto: 652, status: 'AGUARDANDO',
    gn_catalogo: { produto: 'Carne Seca', und: 'KG', item_id: 209, origem_item_id: null },
  }, extra || {});

  const preparar = (provs, opts) => page.evaluate(({ provs, opts }) => {
    loja = opts.loja || 'BANGU';
    usuarioAtual = { nome: 'Luiz', cargo: opts.cargo || 'estoquista' };
    provisoesEntrega = provs;
    _epNotaPorForn = {};
    _epFilaPendente = {};
    _epConfirmadosSessao = {};
    _epPrecoRef = {};
    window.__gravado = [];
    window.__alert = null; window.__confirmTxt = [];
    window.__ref = opts.ref || {};
    window.__refFalha = !!opts.refFalha;
    sbRequest = async (rota, opt) => {
      const corpo = opt && opt.body ? JSON.parse(opt.body) : null;
      window.__gravado.push({ rota, corpo });
      if (rota === 'rpc/gn_entrega_preco_ref') { if (window.__refFalha) throw new Error('rede caiu'); return window.__ref; }
      if (rota === 'rpc/gn_entrega_confirmar') return 'ok';
      return [];
    };
    _epFilaSalvar = () => {};
    render = () => {};
    showToast = (t) => { window.__toast = t; };
    carregarEntregas = async () => {};
    alert = (t) => { window.__alert = t; };
    confirm = (t) => { window.__confirmTxt.push(t); return opts.confirmar !== false; };
    _epNotaSet('DESCARTAVEIS RIO', '123456', 99999);
    provs.forEach(p => {
      ['ep_qtd_', 'ep_val_'].forEach(pre => {
        let el = document.getElementById(pre + p.id);
        if (!el) { el = document.createElement('input'); el.id = pre + p.id; document.body.appendChild(el); }
        el.value = pre === 'ep_qtd_' ? String(opts.qtd != null ? opts.qtd : p.qtd_prevista) : String(opts.val != null ? opts.val : p.valor_previsto);
      });
      let cb = document.getElementById('ep_parc_' + p.id);
      if (!cb) { cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'ep_parc_' + p.id; document.body.appendChild(cb); }
      cb.checked = false;
    });
    return true;
  }, { provs, opts: opts || {} });

  const rodar = () => page.evaluate(async () => { await _epCarregarPrecoRef(); confirmarEntrega('prov-1'); await _epProcessarFila(); });
  const estado = () => page.evaluate(() => ({
    alert: window.__alert, confirms: window.__confirmTxt,
    rec: (window.__gravado.find(x => x.rota === 'rpc/gn_entrega_confirmar') || {}).corpo || null,
    refCall: (window.__gravado.find(x => x.rota === 'rpc/gn_entrega_preco_ref') || {}).corpo || null,
  }));
  const REDE = { 'cat-seca': [32.6, 40], 'cat-div': [0.25, 40] };

  // 1. Quantidade normal passa sem pergunta extra além do tem-certeza.
  await preparar([PROV()], { ref: REDE, qtd: 22.7, val: 740 });
  await rodar();
  let s = await estado();
  check('22,7 kg de 20 pedidos: grava, sem recusa', !s.alert && s.rec && Number(s.rec.p_qtd_recebida) === 22.7, JSON.stringify(s));
  check('22,7 kg: só o tem-certeza de sempre', s.confirms.length === 1 && /Confirmar recebimento/.test(s.confirms[0]), JSON.stringify(s.confirms));
  check('22,7 kg: não grava observação de quantidade', s.rec && !/QTD FORA/.test(s.rec.p_obs || ''), s.rec && s.rec.p_obs);

  // 2. Caso real: 22.700 kg (valor certo, R$ 725,05) — a loja não consegue confirmar.
  await preparar([PROV()], { ref: REDE, qtd: 22700, val: 725.05 });
  await rodar();
  s = await estado();
  check('22.700 kg de 20 pedidos: loja é barrada e nada é gravado', !!s.alert && !s.rec, JSON.stringify(s));
  check('a mensagem diz o digitado, o pedido e quantas vezes', s.alert && /22\.700,00 KG/.test(s.alert) && /20,00 KG/.test(s.alert) && /1\.135× mais/.test(s.alert), s.alert);
  check('a mensagem fala da vírgula e manda chamar mestre/compras', s.alert && /vírgula/.test(s.alert) && /mestre ou compras/.test(s.alert), s.alert);
  check('barrada antes do tem-certeza', s.confirms.length === 0, JSON.stringify(s.confirms));

  // 3. Entre 3× e 10×: pergunta; confirmando, grava com a marca.
  await preparar([PROV()], { ref: REDE, qtd: 80, val: 2608 });
  await rodar();
  s = await estado();
  check('80 kg de 20 (4×): pergunta antes ("confirma assim mesmo")', !s.alert && s.confirms.length >= 2 && /4,0× mais/.test(s.confirms[0]) && /OK confirma assim mesmo/.test(s.confirms[0]), JSON.stringify(s.confirms));
  check('80 kg confirmado: grava e marca quem conferiu', s.rec && Number(s.rec.p_qtd_recebida) === 80 && /QTD FORA DO NORMAL CONFERIDA POR LUIZ: 80,00 \(pedido 20,00\)/.test(s.rec.p_obs || ''), s.rec && s.rec.p_obs);

  await preparar([PROV()], { ref: REDE, qtd: 80, val: 2608, confirmar: false });
  await rodar();
  s = await estado();
  check('80 kg e a loja cancela na pergunta: não grava', !s.rec && s.confirms.length === 1, JSON.stringify(s));

  // 4. Exatamente 3×: ainda passa direto.
  await preparar([PROV()], { ref: REDE, qtd: 60, val: 1956 });
  await rodar();
  s = await estado();
  check('60 kg de 20 (3×): passa sem pergunta extra', !s.alert && s.rec && s.confirms.length === 1, JSON.stringify(s.confirms));

  // 5. Mestre/compras passam do 10× com confirmação e marca.
  await preparar([PROV()], { ref: REDE, qtd: 22700, val: 740000, cargo: 'mestre' });
  await rodar();
  s = await estado();
  check('mestre com 22.700 kg: não barra direto, pergunta', !s.alert && /22\.700,00 KG/.test(s.confirms[0] || '') && /OK confirma assim mesmo/.test(s.confirms[0] || ''), JSON.stringify(s.confirms));
  check('mestre confirmando: grava com a marca', s.rec && /QTD FORA DO NORMAL CONFERIDA POR LUIZ/.test(s.rec.p_obs || ''), s.rec && s.rec.p_obs);

  // 6. Só carne: um item comum 20× o pedido não passa por esta trava (a do preço cuida;
  //    aqui o pedido vem sem valor pra ela não entrar na conta).
  await preparar([PROV({ catalogo_id: 'cat-tom', qtd_prevista: 1, valor_previsto: 0,
    gn_catalogo: { produto: 'Tomate cx c/ 20 kg', und: 'KG', item_id: 95, origem_item_id: null } })], { ref: {}, qtd: 20, val: 105 });
  await rodar();
  s = await estado();
  check('tomate 20 de 1: não é carne, não barra por quantidade', !s.alert && s.rec && !/QTD FORA/.test(s.rec.p_obs || ''), JSON.stringify(s));

  // 7. Carne de SP (cópia do catálogo, origem_item_id) também confere.
  await preparar([PROV({ catalogo_id: 'cat-pic-sp', loja_slug: 'itaquera',
    gn_catalogo: { produto: 'PICANHA (SP)', und: 'KG', item_id: 9392, origem_item_id: 392 } })], { ref: {}, qtd: 400, val: 652, loja: 'ITAQUERA' });
  await rodar();
  s = await estado();
  check('picanha de SP (origem 392) 20× o pedido: barrada', !!s.alert && !s.rec, JSON.stringify(s));

  // 8. Entrega parcial nunca é "a mais".
  await preparar([PROV()], { ref: REDE, qtd: 10, val: 326 });
  await page.evaluate(() => { document.getElementById('ep_parc_prov-1').checked = true; });
  await rodar();
  s = await estado();
  check('entrega parcial (10 de 20): sem pergunta de quantidade', !s.alert && s.rec && !/QTD FORA/.test(s.rec.p_obs || ''), JSON.stringify(s));

  // 9. Maglia fora.
  await preparar([PROV({ loja_slug: 'maglia' })], { ref: {}, qtd: 22700, val: 725.05, loja: 'MAGLIA' });
  await rodar();
  s = await estado();
  check('Maglia: não confere quantidade', !(s.alert && /Quantidade fora/.test(s.alert)), JSON.stringify(s));

  // 10. Pedido sem quantidade prevista: não confere.
  await preparar([PROV({ qtd_prevista: 0, valor_previsto: 0 })], { ref: {}, qtd: 500, val: 100 });
  await rodar();
  s = await estado();
  check('pedido com previsto 0: não confere quantidade', !(s.alert && /Quantidade fora/.test(s.alert)), JSON.stringify(s));

  check('sem erro de JavaScript na página', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
