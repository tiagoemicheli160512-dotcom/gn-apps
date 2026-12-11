// 11/12/2026 — depois do "Novo Pedido" (2ª rodada) o ✓ Confirmar sumia (nada pendente) e
// digitar quantidade não fazia ele voltar: só reaparecia quando a tela redesenhava (trocar de
// loja, filtro). Foi o que confundiu o Edu ("não parece que começou").
//
// Cobra: com os fornecedores da aba confirmados e reabertos sem quantidade, não há botão;
// digitar (ou o +) faz o botão aparecer na hora, sem redesenhar; zerar tira de novo; na aba
// Pedido geral também.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-11T16:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + PEDIDOS);
  await page.waitForFunction(() => { try { return typeof renderPedido === 'function' && typeof S === 'object' && S !== null; } catch (e) { return false; } }, null, { timeout: 25000 });
  // O carregamento inicial ainda redesenha a tela por uns segundos — espera ele terminar, senão
  // um redesenho dele mascara o bug (o botão "aparece" por causa do redesenho, não da digitação).
  await page.waitForTimeout(3500);

  const r = await page.evaluate(async () => {
    const botao = () => [...document.querySelectorAll('#content button')].find(b => /confirmarPedido\(\)/.test(b.getAttribute('onclick') || ''));
    S.regiao = 'RJ'; S.hortifrutiAtivo = S.pedUrgAtivo = S.oseasAtivo = S.matheusAtivo = false;
    S.catalogo = [
      { id: 'c-ambev', produto: 'Brahma 600', fornecedor: 'AMBEV', grupo: 'BEBIDAS', ativo: true, custo: 10 },
      { id: 'c-dug', produto: 'Chopp Vinho', fornecedor: 'DUGOMES', grupo: 'BEBIDAS', ativo: true, custo: 400 },
    ];
    S.fornecedores = [{ nome: 'AMBEV' }, { nome: 'DUGOMES' }];
    S.lojas = [{ slug_pedido: 'bangu', nome_display: 'Bangu' }];
    S.lojaAtiva = 'bangu'; S.todosModo = false;
    S.pedidoAtual = { id: 'ped-1', status: 'CONFIRMADO' };
    S.pedidoItens = {};
    S.fornecedoresConfirmados = new Set(['AMBEV', 'DUGOMES']); S.fornecedoresReabertos = new Set(['AMBEV', 'DUGOMES']);
    S.tab = 'edu'; S.fornFiltro = '';
    renderContent();
    // o próprio render dispara carregamentos (venda da semana anterior, total do comprador) que
    // redesenham uma vez quando chegam — no app real isso acontece antes de a pessoa digitar
    const assentar = () => new Promise(res => setTimeout(res, 1200));
    await assentar();
    const out = { antes: !!botao() };
    const r0 = document.getElementById('content');
    r0.__marca = 1;   // se renderizar de novo, o conteúdo é trocado, mas o #content fica — marca os filhos
    const filho = r0.firstElementChild; filho.__marca = 1;
    qtdChanged('c-ambev', 'bangu', 10, '4', true);
    await new Promise(res => setTimeout(res, 400));
    const b = botao();
    out.depois = !!b; out.texto = b ? b.textContent.trim() : '';
    out.semRedesenhar = r0.firstElementChild === filho;
    // faixa laranja da loja no topo e contagem de itens da barra acompanham a digitação
    qtdChanged('c-dug', 'bangu', 400, '1', true);
    await new Promise(res => setTimeout(res, 400));
    out.faixa = document.getElementById('header-loja-ativa-info').textContent;
    out.faixaVisivel = document.getElementById('header-loja-ativa').style.display;
    out.barraItens = (document.getElementById('hdr-itens') || {}).textContent;
    out.hdrTotal = (document.getElementById('hdr-total') || {}).textContent;
    qtdChanged('c-dug', 'bangu', 400, '0', true);
    await new Promise(res => setTimeout(res, 400));
    qtdChanged('c-ambev', 'bangu', 10, '0', true);
    await new Promise(res => setTimeout(res, 400));
    out.zerado = !!botao();
    await ajustarQtd('c-dug', 'bangu', 400, 1);
    await new Promise(res => setTimeout(res, 300));
    out.mais = !!botao();
    // Pedido geral
    S.tab = 'pedido'; S.pedidoItens = {}; S.fornecedoresConfirmados = new Set(['AMBEV']); S.fornecedoresReabertos = new Set(['AMBEV']);
    renderContent();
    await assentar();
    out.geralAntes = !!botao();
    qtdChanged('c-ambev', 'bangu', 10, '2', true);
    await new Promise(res => setTimeout(res, 400));
    out.geralDepois = !!botao();
    return out;
  });
  check('2ª rodada sem quantidade: sem ✓ Confirmar', r.antes === false, r);
  check('digitou a quantidade: o ✓ Confirmar aparece na hora', r.depois === true, r);
  check('…mostrando quantos fornecedores faltam', /✓ Confirmar \(1 pend\.\)/.test(r.texto), r.texto);
  check('…sem redesenhar a tela (não perde a rolagem nem o campo)', r.semRedesenhar === true);
  check('faixa da loja no topo acompanha a digitação (2 itens · R$ 440,00)', r.faixaVisivel === 'flex' && /^2 itens · R\$ 440,00$/.test(r.faixa), r);
  check('…igual ao total da barra', /R\$ 440,00/.test(r.hdrTotal || ''), r.hdrTotal);
  check('contagem de itens da barra acompanha', r.barraItens === '2 itens', r.barraItens);
  check('zerou de novo: o botão some', r.zerado === false, r);
  check('com o + também aparece', r.mais === true, r);
  check('aba Pedido geral: mesma coisa', r.geralAntes === false && r.geralDepois === true, r);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
