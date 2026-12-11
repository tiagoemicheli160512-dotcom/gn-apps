// 11/12/2026 — o Edu abriu a 2ª rodada ("Novo Pedido"), não lançou nada e achou que "já tinha
// começado". Agora a aba mostra um aviso fixo: quais fornecedores estão com a rodada aberta e,
// de cada um, quantos itens já têm quantidade — atualizado ao digitar, sem redesenhar a tela.
//
// Cobra: sem rodada, sem aviso; rodada vazia diz "nenhum item lançado ainda"; digitar move o
// fornecedor pra "com quantidade (N itens)"; na aba Edu a rodada do Matheus não aparece (a não ser
// que ele escolha o fornecedor no seletor); Matheus vê a dele; Hortifruti/Urgente sem aviso.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-11T16:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + PEDIDOS);
  await page.waitForFunction(() => { try { return typeof renderPedido === 'function' && typeof S === 'object' && S !== null; } catch (e) { return false; } }, null, { timeout: 25000 });
  await page.waitForTimeout(3500);   // o carregamento inicial ainda redesenha por uns segundos

  const r = await page.evaluate(async () => {
    const aviso = () => { const el = document.querySelector('#content .aviso-rodada'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };
    const assentar = () => new Promise(res => setTimeout(res, 1200));
    S.regiao = 'RJ'; S.hortifrutiAtivo = S.pedUrgAtivo = S.oseasAtivo = S.matheusAtivo = false;
    S.catalogo = [
      { id: 'c-ambev', produto: 'Brahma 600', fornecedor: 'AMBEV', grupo: 'BEBIDAS', ativo: true, custo: 10 },
      { id: 'c-ambev2', produto: 'Guaraná', fornecedor: 'AMBEV', grupo: 'BEBIDAS', ativo: true, custo: 5 },
      { id: 'c-dug', produto: 'Chopp Vinho', fornecedor: 'DUGOMES', grupo: 'BEBIDAS', ativo: true, custo: 400 },
      { id: 'c-coca', produto: 'Coca 2L', fornecedor: 'COCA COLA', grupo: 'BEBIDAS', ativo: true, custo: 8 },
    ];
    S.fornecedores = [{ nome: 'AMBEV' }, { nome: 'DUGOMES' }, { nome: 'COCA COLA' }];
    S.lojas = [{ slug_pedido: 'bangu', nome_display: 'Bangu' }, { slug_pedido: 'caxias', nome_display: 'Caxias' }];
    S.lojaAtiva = 'bangu'; S.todosModo = false;
    S.pedidoAtual = { id: 'ped-1', status: 'CONFIRMADO' };
    S.pedidoItens = {};
    S.fornecedoresConfirmados = new Set(['AMBEV', 'DUGOMES', 'COCA COLA']);
    S.fornecedoresReabertos = new Set();
    S.tab = 'edu'; S.fornFiltro = '';
    const out = {};
    renderContent(); await assentar();
    out.semRodada = aviso();
    S.fornecedoresReabertos = new Set(['AMBEV', 'DUGOMES', 'COCA COLA']);
    renderContent(); await assentar();
    out.vazia = aviso();
    const filho = document.getElementById('content').firstElementChild;
    qtdChanged('c-ambev', 'bangu', 10, '4', true);
    qtdChanged('c-ambev2', 'bangu', 5, '2', true);
    await new Promise(res => setTimeout(res, 500));
    S.lojaAtiva = 'caxias';
    qtdChanged('c-ambev', 'caxias', 10, '1', true);
    await new Promise(res => setTimeout(res, 500));
    out.digitou = aviso();
    out.semRedesenhar = document.getElementById('content').firstElementChild === filho;
    S.lojaAtiva = 'bangu';
    // Edu escolhe a COCA no seletor: ela entra no aviso
    S.fornFiltro = 'COCA COLA'; renderContent(); await assentar();
    out.eduFiltroCoca = aviso();
    S.fornFiltro = '';
    // Matheus vê a dele (COCA), não a do Edu
    S.tab = 'matheus'; renderContent(); await assentar();
    out.matheus = aviso();
    // Pedido geral: todas
    S.tab = 'pedido'; renderContent(); await assentar();
    out.geral = aviso();
    // confirmou tudo: some
    S.fornecedoresReabertos = new Set(); S.tab = 'edu'; renderContent(); await assentar();
    out.confirmou = aviso();
    // Hortifruti / Urgente: nada
    S.fornecedoresReabertos = new Set(['AMBEV']);
    out.horti = (S.hortifrutiAtivo = true, _rodadaAbertaAvisoHtml()); S.hortifrutiAtivo = false;
    out.urg = (S.pedUrgAtivo = true, _rodadaAbertaAvisoHtml()); S.pedUrgAtivo = false;
    return out;
  });
  check('sem 2ª rodada: sem aviso', r.semRodada === '', r.semRodada);
  check('rodada aberta e vazia: diz que nada foi lançado', /2ª rodada aberta — 2 fornecedores, nenhum item lançado ainda/.test(r.vazia) && /Sem nada lançado: AMBEV · DUGOMES/.test(r.vazia), r.vazia);
  check('…e explica que abrir não lança nada', /Abrir a rodada não lança nada/.test(r.vazia), r.vazia);
  check('aba Edu: a rodada da COCA (Matheus) não aparece', !/COCA/.test(r.vazia), r.vazia);
  check('digitou: AMBEV passa pra "com quantidade" contando item × loja', /Com quantidade: AMBEV \(3 itens\)/.test(r.digitou) && /Sem nada lançado: DUGOMES/.test(r.digitou) && !/nenhum item lançado/.test(r.digitou), r.digitou);
  check('…lembra que só vai pras lojas depois do ✓ Confirmar', /nada disso vai pra Entrega/.test(r.digitou), r.digitou);
  check('…sem redesenhar a tela', r.semRedesenhar === true);
  check('Edu escolheu COCA no seletor: ela entra no aviso', /COCA COLA/.test(r.eduFiltroCoca), r.eduFiltroCoca);
  check('aba Matheus: só a COCA', /1 fornecedor/.test(r.matheus) && /COCA COLA/.test(r.matheus) && !/AMBEV|DUGOMES/.test(r.matheus), r.matheus);
  check('Pedido geral: as 3', /3 fornecedores/.test(r.geral), r.geral);
  check('confirmou (nenhuma reaberta): aviso some', r.confirmou === '', r.confirmou);
  check('Hortifruti e Urgente: sem aviso', r.horti === '' && r.urg === '', r);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
