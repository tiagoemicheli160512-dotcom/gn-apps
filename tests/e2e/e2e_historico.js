// 🕓 Painel › Operação › Histórico (28/12/2026): o que mudou ou foi apagado. O que o banco anota e o
// corte "só mestre" são provados em tests/sql/historico_teste.sql; aqui, a tela. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 700)); };
const L = (id, em, tabela, loja, mudou, o) => ({ id, em, tabela, loja, op: 'U', quem: null, aparelho: '7f3a1c Android', ctx: null, produto: null, perda: true, mudou, ...o });
const LINHAS = [
  L(90, '2026-12-29T19:42:00Z', 'gn_contagens_pedido', 'bangu', [{ p: 'atual', a: 48, d: 0 }, { p: 'atual_cx', a: 4, d: 0 }], { produto: 'Coca lata' }),
  L(89, '2026-12-29T19:41:20Z', 'gn_contagens_pedido', 'bangu', [{ p: 'atual', a: 10, d: 0 }], { produto: 'Guaraná' }),
  L(88, '2026-12-29T17:10:00Z', 'gn_caixa_comprovante', 'RANCHO', [{ p: '', a: { id: 'x', bandeira: 'Visa <b>', valor: 189.9, fechamento_id: 'f' }, d: null }], { op: 'D', ctx: { data: '2026-12-28', turno: 'NOITE' }, aparelho: 'b21e90 Computador' }),
  L(87, '2026-12-29T14:05:00Z', 'gn_recebimentos', 'caxias', [{ p: 'qtd_recebida', a: 22.7, d: 2.7 }, { p: 'observacao', a: null, d: 'ok' }], { produto: 'Carne seca', ctx: { fornecedor: 'JBS' } }),
  L(86, '2026-12-29T13:00:00Z', 'gn_lojas', 'NORTE SHOPPING', [{ p: 'all_data › entradasAll › NORTE SHOPPING|2026-12-28 › Batata · nota 8393 #1798_0_k', a: { id: '1798_0_k', nf: '8393', qtd: 45, insumo: 'Batata', custoUnit: 9.45 }, d: null }, { p: 'all_data › pedidoAll › NORTE SHOPPING|2026-12-28 › 7 › cx', a: 5, d: 0 }, { p: 'all_data › pedidoAll › NORTE SHOPPING|2026-12-28 › 7 › _contado', a: 1, d: 0 }], { quem: 'Ana', ctx: { app: 'gn-lojas' } }),
  L(85, '2026-12-29T02:30:00Z', 'gn_comissoes', 'NORTE', [{ p: 'all_data › 51 › funcs › Bia #4 › dias › 3º', a: 'FOLGA', d: '' }], { aparelho: null }),
];
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const larg of [390, 320]) {
    const T = larg + 'px: ', pedidos = []; let falha = false, demora = 0, cheio = false;
    const ctx = await browser.newContext({ viewport: { width: larg, height: 860 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-29T17:00:00');
    const manda = (r, s, b) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
    await ctx.route('**/rest/v1/**', r => manda(r, 200, []));
    await ctx.route('**/rest/v1/gn_catalogo?select=item_id,produto*', r => manda(r, 200, [{ item_id: 7, produto: 'Paio' }]));
    await ctx.route('**/rest/v1/rpc/gn_historico_listar', async r => {
      const b = JSON.parse(r.request().postData()); pedidos.push(b); const minhaDemora = demora;
      if (minhaDemora) await new Promise(z => setTimeout(z, minhaDemora));
      if (falha) return manda(r, 500, { message: 'fora' });
      if (cheio) { const n = b.p_antes || 1000; return manda(r, 200, n <= 900 ? [] : Array.from({ length: 100 }, (_, i) => L(n - 1 - i, '2026-12-29T1' + (i % 8) + ':00:00Z', 'gn_vendidos_diario', 'BANGU', [{ p: 'itens › x › q', a: 9, d: 0 }]))); }
      manda(r, 200, LINHAS.filter(x => (!b.p_lojas || b.p_lojas.includes(x.loja)) && (!b.p_tabelas || b.p_tabelas.includes(x.tabela))));
    });
    const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + (process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html')));
    await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashTab', 'DASH_GRUPOS', 'masterLoja'], ['renderDashboard', '_setDashTab', '_buildHistoricoPanel']);
    const espera = ms => new Promise(z => setTimeout(z, ms || 200)), txt = () => page.evaluate(() => (document.querySelector('#dash-section .gh') || {}).innerText || '');
    const entra = (cargo, cracha) => page.evaluate(({ cargo, cracha }) => {
      session = { id: 1, nome: 'P', cargo, loja: 'GERAL', permissoes: { master: cargo === 'mestre' } }; masterLoja = null;
      if (cracha) localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 't1', usuario_id: 1 })); else localStorage.removeItem('gn_cracha_v1');
      const l = document.getElementById('login-screen'); if (l) l.style.display = 'none';
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _dashFat = {}; _dashFatPrev = {}; _dashPer = 'sem'; window.gnHistorico._zerar(); _setDashTab('historico');
    }, { cargo, cracha });

    await entra('supervisor', true); await espera();
    check(T + 'supervisor não vê e nada é pedido ao banco', /Só o mestre/.test(await txt()) && pedidos.length === 0, await txt());
    await entra('mestre', false); await espera();
    check(T + 'sem crachá: pede a senha por botão, sem abrir sozinho', /Confirme a sua senha/.test(await txt()) && pedidos.length === 0, await txt());

    await entra('mestre', true); await espera(400); let s = await txt();
    check(T + 'abre em "pode ser perda" de hoje, no horário de Brasília', pedidos.length === 1 && pedidos[0].p_so_perda === true && pedidos[0].p_de === '2026-12-29T00:00:00-03:00' && pedidos[0].p_ate === '2026-12-30T00:00:00-03:00', pedidos);
    check(T + 'contagem zerada: produto, era 48, virou zero, 16h42', /Coca lata/.test(s) && /48\s*era/.test(s) && /virou zero/.test(s) && /16h42/.test(s), s);
    check(T + 'dois envios seguidos do mesmo aparelho viram um cartão', await page.locator('.gh-c').count() === 5 && /Guaraná/.test(s), await page.locator('.gh-c').count());
    check(T + 'comprovante apagado: bandeira, valor em reais, loja pelo nome e turno', /Caixa · Nova Iguaçu · noite de 28\/12/.test(s) && /Apagado/.test(s) && /R\$\s*189,90/.test(s) && /Visa <b>/.test(s), s);
    check(T + 'queda grande diz quanto; o que não é perda fica fora', /caiu 88%/.test(s) && !/observação/.test(s), s);
    check(T + 'nota apagada diz item e número; contagem do Lojas acha o produto', /Batata · nota 8393/.test(s) && /nº da nota 8393,/.test(s) && /Paio/.test(s) && !/contado, /.test(s) && /por Ana · no app Lojas · aparelho/.test(s), s);
    check(T + 'madrugada de 29 em UTC é 28/12 aqui; escala mostra pessoa e dia', /Ontem/.test(s) && /Bia/.test(s) && /quarta/.test(s) && /feito direto no banco/.test(s), s);
    check(T + 'cabe na tela', await page.evaluate(() => { const g = document.querySelector('.gh'); return g.scrollWidth <= g.clientWidth && [...g.querySelectorAll('button,select,input')].every(e => e.getBoundingClientRect().height >= 44); }));
    if (larg === 390 && process.env.FOTO) await page.locator('#dash-section .gh').screenshot({ path: process.env.FOTO });

    await page.locator('[data-gh="modo"][data-v="0"]').click(); await espera(300); s = await txt();
    check(T + '"Tudo" traz também o que não é perda', pedidos.at(-1).p_so_perda === false && /observação/.test(s), s);
    await page.locator('[data-ghs="loja"]').selectOption('RANCHO'); await espera(300);
    check(T + 'filtro de loja manda todos os nomes dela', ['RANCHO', 'Rancho', 'nova_iguacu'].every(x => pedidos.at(-1).p_lojas.includes(x)) && await page.locator('.gh-c').count() === 1, pedidos.at(-1));
    await page.locator('[data-ghs="loja"]').selectOption(''); await page.locator('[data-ghs="tab"]').selectOption('entrega'); await espera(300);
    check(T + 'filtro de assunto', pedidos.at(-1).p_tabelas.join() === 'gn_provisoes,gn_recebimentos,gn_horti_conferencia', pedidos.at(-1));
    await page.locator('[data-ghs="tab"]').selectOption(''); await page.locator('#gh-txt').fill(' batata '); await page.locator('#gh-txt').press('Enter'); await espera(300);
    check(T + 'busca: Enter procura e o texto fica no campo', pedidos.at(-1).p_texto === 'batata' && await page.locator('#gh-txt').inputValue() === ' batata ', pedidos.at(-1));
    await page.locator('[data-ghs="dia"]').selectOption('data'); await espera(200); await page.locator('[data-ghs="data"]').fill('2026-12-28'); await espera(300);
    check(T + 'escolher o dia', pedidos.at(-1).p_de === '2026-12-28T00:00:00-03:00' && pedidos.at(-1).p_ate === '2026-12-29T00:00:00-03:00', pedidos.at(-1));

    demora = 500; await page.locator('[data-ghs="loja"]').selectOption('BANGU'); await espera(60); demora = 0; await page.locator('[data-ghs="loja"]').selectOption('CAXIAS'); await espera(800); s = await txt();
    check(T + 'resposta atrasada do filtro anterior não troca a tela', /Carne seca/.test(s) && !/Coca lata/.test(s), s);
    falha = true; await page.locator('[data-ghs="loja"]').selectOption(''); await espera(300);
    check(T + 'banco fora: diz que não carregou, não diz "nada"', /Não deu para carregar/.test(await txt()) && !/Nenhuma mudança/.test(await txt()), await txt());
    falha = false; await page.locator('[data-gh="denovo"]').click(); await espera(300); check(T + 'tentar de novo carrega', /Coca lata/.test(await txt()));
    cheio = true; await page.locator('[data-ghs="dia"]').selectOption('7'); await espera(300); await page.locator('[data-gh="mais"]').click(); await espera(300);
    check(T + '"Buscar mais antigos" continua de onde parou e some no fim', pedidos.at(-1).p_antes === 900 && await page.locator('[data-gh="mais"]').count() === 0, pedidos.at(-1));
    cheio = false;
    check(T + 'aba está em Operação e sem a barra de período', await page.evaluate(() => _dashGrupoDe('historico').g === 'operacao' && !document.querySelector('#dash-section .period-label')));
    check(T + 'sem erro de página', erros.length === 0, erros); await ctx.close();
  }
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('ERRO', e); process.exit(1); });
