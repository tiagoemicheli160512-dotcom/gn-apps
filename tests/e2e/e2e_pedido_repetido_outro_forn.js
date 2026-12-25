// Item pedido em dobro quando o produto troca de fornecedor no Catálogo depois de confirmado (15/12/2026: bacon na
// NOGMIX às 17:25, na NUTRIMAX às 17:59 — 41 itens em dobro no Rio). E loja inativa fora das listas do Pedidos.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-15T17:59:00');   // terça, como no caso real
  const gravadas = []; let banco = [], catBanco = [], falhaProv = false; const urls = [];
  await ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    if (/gn_provisoes/.test(u) && req.method() === 'POST') { const b = JSON.parse(req.postData() || '[]'); gravadas.push(...(Array.isArray(b) ? b : [b])); return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' }); }
    urls.push(u);
    const j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_provisoes\?.*gn_recebimentos/.test(u)) return falhaProv ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"fora"}' }) : j(banco);
    if (/gn_catalogo\?select=id,fornecedor,custo/.test(u)) return j(catBanco);
    return j([]);
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  let respostas = [], perguntas = [];
  page.on('dialog', d => { perguntas.push(d.message()); const r = respostas.shift(); r === false ? d.dismiss() : d.accept(); });
  await page.goto('file://' + PEDIDOS);
  await page.waitForFunction(() => { try { return typeof _confirmarFornecedoresSelecionados === 'function' && typeof S === 'object' && S !== null; } catch (e) { return false; } }, null, { timeout: 25000 });

  const ja = (cid, loja, forn, qtd, rec) => ({ id: cid + loja, catalogo_id: cid, loja_slug: loja, fornecedor: forn, qtd_prevista: qtd, status: 'AGUARDANDO', gn_recebimentos: rec === undefined ? null : { qtd_recebida: rec } });
  const confirmar = async (resp, noBanco, catalogo) => {
    respostas = [true, true, ...resp]; perguntas = []; gravadas.length = 0; banco = noBanco; catBanco = catalogo || [];
    await page.evaluate(() => {
      S.regiao = 'RJ'; S.hortifrutiAtivo = false; S.pedidoAtual = { id: 'ped-1', status: 'RASCUNHO' };
      S.fornecedores = [{ nome: 'NUTRIMAX', dias_entrega: ['SEG'] }, { nome: 'NOGMIX MATHEUS', dias_entrega: ['SEG'] }];
      S.catalogo = [{ id: 'bacon', produto: 'Bacon', fornecedor: 'NUTRIMAX', custo: 17, ativo: true }, { id: 'arroz', produto: 'Arroz', fornecedor: 'NUTRIMAX', custo: 5, ativo: true }];
      S.lojasTodas = S.lojas = [{ slug_pedido: 'bangu', nome_display: 'Bangu' }, { slug_pedido: 'caxias', nome_display: 'Caxias' }];
      S.pedidoItens = { bacon: { bangu: { id: 'i1', qtd: 20 }, caxias: { id: 'i2', qtd: 20 } }, arroz: { bangu: { id: 'i3', qtd: 30 } } };
      S.fornecedoresConfirmados = new Set(); S.fornecedoresReabertos = new Set(); S.fornecedoresRevertidos = {};
      window._flushQtdTimersPendentes = async () => {}; window._pendentesDosFornecedores = () => 0; window.carregarItensPedido = async () => {}; window.renderPedido = () => {};
      let box = document.getElementById('_t'); if (!box) { box = document.createElement('div'); box.id = '_t'; document.body.appendChild(box); }
      box.innerHTML = '<input type="checkbox" class="confirmForn-chk" value="NUTRIMAX" checked>';
    });
    await page.evaluate(() => _confirmarFornecedoresSelecionados()); await page.waitForTimeout(200);
    return { p: perguntas.slice(2), g: gravadas.map(x => x.catalogo_id + '/' + x.loja_slug).sort(), conf: await page.evaluate(() => [...S.fornecedoresConfirmados]) };
  };
  const dobro = [ja('bacon', 'bangu', 'NOGMIX MATHEUS', 20), ja('bacon', 'caxias', 'NOGMIX MATHEUS', 20, 20)];
  let r = await confirmar([true], dobro);
  check('caso real: avisa que o bacon já saiu na NOGMIX, com loja e quantidade', r.p.length === 1 && /2 item\(ns\) JÁ FORAM PEDIDOS/.test(r.p[0]) && /Bacon — Bangu: já saiu 20 na NOGMIX MATHEUS/.test(r.p[0]), r);
  check('…OK: o repetido fica de fora e o arroz sai', r.g.join() === 'arroz/bangu' && r.conf.includes('NUTRIMAX'), r);
  r = await confirmar([false, true], dobro);
  check('Cancelar + OK: pede de novo de propósito', r.g.length === 3 && r.p.length === 2, r);
  r = await confirmar([false, false], dobro);
  check('Cancelar + Cancelar: não confirma nada', r.g.length === 0 && !r.conf.includes('NUTRIMAX'), r);
  r = await confirmar([], [ja('bacon', 'bangu', 'NOGMIX MATHEUS', 20, 0)]);
  check('não chegou do fornecedor antigo (0): pedir em outro é o certo, não pergunta', r.p.length === 0 && r.g.length === 3, r);
  r = await confirmar([], [ja('bacon', 'bangu', 'NUTRIMAX', 20)]);
  check('mesmo fornecedor (2ª rodada): não pergunta', r.p.length === 0 && r.g.length === 3, r);
  r = await confirmar([], []);
  check('sem nada antes: igual a sempre', r.p.length === 0 && r.g.length === 3, r);
  r = await confirmar([], [], [{ id: 'bacon', fornecedor: 'NOGMIX MATHEUS', custo: 18 }, { id: 'arroz', fornecedor: 'NUTRIMAX', custo: 5 }]);
  check('tela velha: o item que já mudou de fornecedor no Catálogo não sai no antigo', r.g.join() === 'arroz/bangu', r);
  falhaProv = true; r = await confirmar([true, true], []); falhaProv = false;
  check('sem conseguir conferir: não grava e não marca como confirmado', r.g.length === 0 && !r.conf.includes('NUTRIMAX'), r);

  // Loja inativa
  const lojas = (itens, inativa) => page.evaluate(([itens, inativa]) => {
    GN_LOJAS.forEach(l => { l.inativa = inativa && gnLojaPorChave('campo_grande') === l; });
    S.lojasTodas = [{ slug_pedido: 'campo_grande', nome_display: 'Campo Grande' }, { slug_pedido: 'bangu', nome_display: 'Bangu' }];
    S.pedidoItens = itens; S.lojaAtiva = 'campo_grande'; window.dispatchEvent(new Event('gn-lojas-status'));
    return { l: S.lojas.map(x => x.slug_pedido).join(), ativa: S.lojaAtiva, nome: _todasLojas().find(x => x.slug_pedido === 'campo_grande').nome_display };
  }, [itens, inativa]);
  r = await lojas({}, true);
  check('Campo Grande inativa: sai das listas, a loja aberta passa a ser outra e o nome continua', r.l === 'bangu' && r.ativa === 'bangu' && r.nome === 'Campo Grande', r);
  r = await lojas({ x: { campo_grande: { qtd: 5 } } }, true);
  check('semana antiga em que ela pediu: continua, o total não muda', r.l === 'campo_grande,bangu', r);
  r = await lojas({}, false);
  check('reativada: volta sozinha', r.l === 'campo_grande,bangu', r);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
