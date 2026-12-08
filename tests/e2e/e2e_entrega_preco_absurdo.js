// Pedido do dono (08/12/2026): "Pode fazer sobre recusar o preço muito além."
//
// A Entrega recusa, na hora de confirmar, o preço por unidade (valor ÷ qtd) fora de 1/3–3×
// do normal: mediana da rede nos últimos 180 dias (rpc gn_entrega_preco_ref, mínimo de 3
// compras) e o preço do pedido (valor_previsto ÷ qtd_prevista). Recusa só quando fica fora de
// TODAS as referências que existem. Mestre/compras podem confirmar mesmo assim, e fica escrito
// no recebimento. Maglia fora.
//
// Roda o fluxo de verdade (confirmarEntrega → fila → rpc) interceptando o que iria ao banco.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 300) : '')); c ? ok++ : falhou++; };

const HOJE = '2026-12-08';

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
        return typeof confirmarEntrega === 'function' && typeof _epPrecoAbsurdo === 'function'
            && typeof _epCarregarPrecoRef === 'function' && typeof _epFilaPendente !== 'undefined';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) { console.log('FALHOU: o app Lojas não carregou (ou falta o código novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  // Divisória pequena, pacote com 100, pedida em UND: 200 un a R$ 0,25 = R$ 50.
  const PROV = (extra) => Object.assign({
    id: 'prov-1', pedido_id: 'ped-1', pedido_item_id: 'pi-1', catalogo_id: 'cat-div', loja_slug: 'bangu',
    fornecedor: 'DESCARTAVEIS RIO', fornecedor_entregue: null, parcial_origem: null,
    data_entrega: '2026-12-08', data_entrega_fim: null,
    qtd_prevista: 200, valor_previsto: 50, status: 'AGUARDANDO',
    gn_catalogo: { produto: 'DIVISORIAS PEQUENAS PCT C/ 100 UNDS', und: 'UND' },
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
    _epNotaSet('DESCARTAVEIS RIO', '123456', 50);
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
  const REDE = { 'cat-div': [0.25, 40] };

  // 1. Preço normal passa sem pergunta extra.
  await preparar([PROV()], { ref: REDE });
  await rodar();
  let s = await estado();
  check('pede a referência ao banco com o catalogo_id das entregas pendentes',
    s.refCall && JSON.stringify(s.refCall.p_catalogo_ids) === '["cat-div"]', JSON.stringify(s.refCall));
  check('preço normal (R$ 0,25/UND): confirma, sem recusa', !s.alert && s.rec && Number(s.rec.p_valor_recebido) === 50, JSON.stringify(s));
  check('preço normal: não grava observação de preço', s.rec && !/PREÇO FORA/.test(s.rec.p_obs || ''), s.rec && s.rec.p_obs);

  // 2. Valor do pacote digitado como unidade: 2 un × R$ 58,50 → recusa (caso real da Bangu).
  await preparar([PROV({ qtd_prevista: 2, valor_previsto: 0.5 })], { ref: REDE, qtd: 2, val: 117 });
  await rodar();
  s = await estado();
  check('R$ 58,50/UND com normal R$ 0,25: recusa e não grava nada', !!s.alert && !s.rec, JSON.stringify(s));
  check('a mensagem diz o preço digitado, o normal e quantas vezes', s.alert && /R\$ 58,50 por UND/.test(s.alert) && /0,25/.test(s.alert) && /234,0× acima/.test(s.alert), s.alert);
  check('a mensagem explica unidade × caixa e manda chamar mestre/compras', s.alert && /unidade × caixa/.test(s.alert) && /mestre ou compras/.test(s.alert), s.alert);
  check('recusa antes do "tem certeza" (não chega a perguntar)', s.confirms.length === 0, JSON.stringify(s.confirms));

  // 3. Total digitado como preço de 1 unidade (muito abaixo) também recusa.
  await preparar([PROV()], { ref: REDE, qtd: 200, val: 0.25 });
  await rodar();
  s = await estado();
  check('R$ 0,00125/UND (total digitado como unitário): recusa, "abaixo"', !!s.alert && /abaixo/.test(s.alert) && !s.rec, s.alert);

  // 4. Dentro de 3×: passa (aumento real de preço não é barrado).
  await preparar([PROV()], { ref: REDE, val: 140 });
  await rodar();
  s = await estado();
  check('2,8× o normal (R$ 0,70/UND): ainda passa', !s.alert && s.rec && Number(s.rec.p_valor_recebido) === 140, JSON.stringify(s));

  // 5. Catálogo já trocou de embalagem: fora da mediana, mas bate com o pedido → passa.
  await preparar([PROV({ qtd_prevista: 2, valor_previsto: 50 })], { ref: REDE, qtd: 2, val: 52 });
  await rodar();
  s = await estado();
  check('fora da mediana mas igual ao preço do pedido: passa (troca de embalagem não trava)', !s.alert && s.rec, JSON.stringify(s));

  // 6. Mediana com menos de 3 compras não vale; sobra o pedido.
  await preparar([PROV()], { ref: { 'cat-div': [50, 2] }, val: 50 });
  await rodar();
  s = await estado();
  check('mediana com 2 compras é ignorada (vale o pedido): passa', !s.alert && s.rec, JSON.stringify(s));

  // 7. Sem referência nenhuma (sem histórico, pedido sem valor): não confere.
  await preparar([PROV({ valor_previsto: 0 })], { ref: {}, val: 9999 });
  await rodar();
  s = await estado();
  check('sem histórico e sem preço no pedido: não recusa', !s.alert && s.rec, JSON.stringify(s));

  // 8. Banco fora do ar: confere só pelo pedido.
  await preparar([PROV()], { refFalha: true, val: 5000 });
  await rodar();
  s = await estado();
  check('referência não carregou: ainda recusa pelo preço do pedido', !!s.alert && !s.rec && /Preço do pedido/.test(s.alert), JSON.stringify(s));

  // 9. Valor zero (Itaquera) não é conferido.
  await preparar([PROV()], { ref: REDE, val: 0 });
  await rodar();
  s = await estado();
  check('valor zero: não confere preço', !s.alert, s.alert);

  // 10. Mestre/compras: pergunta e, confirmando, grava com a marca.
  await preparar([PROV({ qtd_prevista: 2, valor_previsto: 0.5 })], { ref: REDE, qtd: 2, val: 117, cargo: 'compras' });
  await rodar();
  s = await estado();
  check('compras: não recusa direto, pergunta "confirma assim mesmo"', !s.alert && s.confirms.length >= 1 && /OK confirma assim mesmo/.test(s.confirms[0]), JSON.stringify(s.confirms));
  check("compras: grava e marca no recebimento quem conferiu", s.rec && /PREÇO FORA DO NORMAL CONFERIDO POR LUIZ: R\$ 58,50 \(normal R\$ 0,25\)/.test(s.rec.p_obs || ''), s.rec && s.rec.p_obs);

  await preparar([PROV({ qtd_prevista: 2, valor_previsto: 0.5 })], { ref: REDE, qtd: 2, val: 117, cargo: 'mestre', confirmar: false });
  await rodar();
  s = await estado();
  check('mestre que cancela: não grava', !s.rec, JSON.stringify(s));

  // 11. Maglia fora.
  await preparar([PROV({ loja_slug: 'maglia', qtd_prevista: 2, valor_previsto: 0.5 })], { ref: REDE, qtd: 2, val: 117, loja: 'MAGLIA' });
  await rodar();
  s = await estado();
  check('Maglia: não confere preço', !s.alert && s.rec, JSON.stringify(s));

  // 12. Não repete a busca de item já carregado.
  const n = await page.evaluate(async () => {
    window.__gravado = [];
    _epPrecoRef = { 'cat-div': [0.25, 40] };
    await _epCarregarPrecoRef();
    return window.__gravado.filter(x => x.rota === 'rpc/gn_entrega_preco_ref').length;
  });
  check('item com referência já carregada não volta ao banco', n === 0, n);

  check('sem erro de JavaScript na página', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
