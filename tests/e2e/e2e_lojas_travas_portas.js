// Travas de dentro do Lojas com duas ativas juntas (12/12/2026, Itaquera): NF pendente +
// entrega com prazo vencido. "Lançar Nota" caía na trava de Entrega e "Ir para Entrega" na de
// NF — laço, a loja não lançava nada. Agora uma trava não fecha a aba que é porta da outra e o
// aviso de uma não cobre a aba onde a pessoa resolve a outra. As outras abas seguem fechadas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-12T10:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof goTab === 'function' && typeof _renderTravaEntregas === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }
  const r = await page.evaluate(() => {
    loja = 'ITAQUERA'; usuarioAtual = { nome: 'Ana', cargo: 'gerente', loja }; abasPermitidas = null;
    _barrisSemPendente = false; _emprestVencidosAtivos = [];
    const nf = [{ fornecedor: 'Semana de 30/11 a 06/12', semIni: '2026-11-30', valorPrevisto: 3417.2, lancado: 0, itens: 14 }];
    const ent = [{ fornecedor: 'MASSA CARNEIRO', item: 'X' }, { fornecedor: 'FAMA', item: 'Y' }];
    const vis = id => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; };
    const estado = () => ({ tab, nf: vis('nota-fiscal-trava-overlay'), ent: vis('entrega-prazo-overlay') });
    const out = {};
    // Soft: as duas travas ao mesmo tempo.
    _notaFiscalPendenciasAtivas = nf; _entregasVencidasAtivas = ent;
    tab = 'home'; render(); _renderTravaNotaFiscal(); _renderTravaEntregas();
    out.inicio = estado();
    document.querySelector('#nota-fiscal-trava-overlay button').click();     // 🧾 Lançar Nota
    out.lancarNota = estado();
    goTab('pedido'); out.pedido = estado();
    goTab('entrega'); out.entrega = estado();                                   // a outra porta
    goTab('entradas'); out.voltaEntradas = estado();
    goTab('estoque'); out.estoque = estado();
    // Resolveu a NF: só a de Entrega segue, e volta a cobrir as Entradas.
    _notaFiscalPendenciasAtivas = []; goTab('entradas'); out.soEntrega = estado();
    // Modo hard da NF (tela cheia nas Entradas) + entrega vencida: o aviso de entrega não cobre a
    // tela de lançar nota; e quem for pra Entrega não é puxado de volta.
    _notaFiscalPendenciasAtivas = nf.map(p => Object.assign({}, p, { hard: true })); _entregasVencidasAtivas = ent;
    tab = 'home'; render(); _renderTravaNotaFiscal(); _renderTravaEntregas();
    out.hard = estado();
    goTab('entrega'); out.hardEntrega = estado();
    goTab('pedido'); out.hardPedido = estado();
    // Só NF (comportamento antigo intacto): Entrega e Pedido fechados.
    _entregasVencidasAtivas = []; _notaFiscalPendenciasAtivas = nf; _aplicarModoTelaCheiaNotaFiscal(false);
    tab = 'entradas'; render(); goTab('entrega'); out.soNf = estado();
    return out;
  });
  check('as duas travas ativas: abre o aviso de NF', r.inicio.nf, r.inicio);
  check('"Lançar Nota" leva pras Entradas e nenhum aviso cobre a tela', r.lancarNota.tab === 'entradas' && !r.lancarNota.nf && !r.lancarNota.ent, r.lancarNota);
  check('aba fora das portas (Pedido) continua fechada', r.pedido.tab === 'entradas' && (r.pedido.nf || r.pedido.ent), r.pedido);
  check('dá pra ir pra Entrega (porta da outra trava) e nada cobre', r.entrega.tab === 'entrega' && !r.entrega.nf && !r.entrega.ent, r.entrega);
  check('e voltar pras Entradas', r.voltaEntradas.tab === 'entradas' && !r.voltaEntradas.nf && !r.voltaEntradas.ent, r.voltaEntradas);
  check('Estoque segue fechado', r.estoque.tab === 'entradas', r.estoque);
  check('NF resolvida: a trava de Entrega volta a cobrir as Entradas', r.soEntrega.tab === 'entrega' || r.soEntrega.ent, r.soEntrega);
  check('NF em modo tela cheia: o aviso de Entrega não cobre a tela de lançar nota', r.hard.tab === 'entradas' && !r.hard.ent, r.hard);
  check('NF em tela cheia: dá pra ir resolver a Entrega sem ser puxado de volta', r.hardEntrega.tab === 'entrega' && !r.hardEntrega.ent, r.hardEntrega);
  check('NF em tela cheia: Pedido continua fechado', r.hardPedido.tab !== 'pedido', r.hardPedido);
  check('só NF (sem entrega vencida): Entrega fechada, como antes', r.soNf.tab === 'entradas' && r.soNf.nf, r.soNf);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close(); process.exit(falhou ? 1 : 0);
})();
