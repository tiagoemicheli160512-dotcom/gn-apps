// Pedidos no celular com tema escuro (public/gn-pedidos-cores.js, 01/01/2027). Pedido do Tiago: "Montar cores no Pedidos".
// Antes o escuro existia só na central do computador. Cobra, no celular e em tela até 1099 px:
//  - sem escolher, a tela é a clara de sempre: as regras novas não mudam nenhum ponto;
//  - quem escolheu escuro ou metal lê tudo o que se lia no claro: 20 abas com grupos abertos, janelas, folhas e aviso;
//  - o botão 🌙 cabe sem o cabeçalho ganhar altura e dá o lugar ao 💾 Salvar; imprimir sai claro; trocar de cor não grava nada;
//  - no "Antigo" do computador continua a tela clara, mesmo com escuro ou metal escolhido.
// Contraprova: ARQ_PEDIDOS=<versão anterior> falha. Dados inventados (tests/fixtures/pedidos_dados.js).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { busca } = require('../fixtures/pedidos_dados');
const PISO = process.env.GN_PISO || '3.0';   // 4.5 para olhar mais de perto
const MEDIDOR = eval('(' + require('../fixtures/medidor_contraste').MEDIDOR.toString().replace('r < 3.0', 'r < ' + PISO) + ')');
const ARQ = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html'), FOTOS = process.env.GN_FOTOS;
const LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
const ABAS = ['pedido', 'edu', 'oseas', 'matheus', 'hortifruti', 'urgente', 'catalogo', 'fornecedores', 'provisoes', 'entrega', 'barris', 'fichas', 'faltas-dia', 'carnes', 'trios', 'producao', 'terceiros', 'avarias', 'historico', 'guia'];
const JANELAS = [['pedido', 'confirmarPedido()'], ['pedido', 'abrirModalNovoPedidoLojas()'], ['pedido', '_abrirPainelAlertasCompras()'], ['pedido', 'abrirModalLojasRelatorioPedido()'], ['catalogo', 'editarProduto("c2")'], ['catalogo', 'modalNovoProduto()'], ['fornecedores', 'modalNovoFornecedor()'], ['fornecedores', '_abrirPendenciaDiasEntrega(true)'], ['entrega', 'modalValidar(S.entregasPendentes[0].id)'], ['entrega', 'modalEditarEntrega(S.entregasPendentes[0].id)'], ['trios', '_triosNovoModal()']];
const TONS = ['escuro', 'metal-claro', 'metal-escuro'];
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 1800))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  async function abrir(w, guarda = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, isMobile: w < 768, hasTouch: w < 768, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00'); const gravou = [], erros = [];
    await ctx.route(/^https?:/, r => /supabase/.test(r.request().url()) && /jsdelivr/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }) : r.abort());
    await ctx.route('**/rest/v1/**', r => { const q = r.request(), u = decodeURIComponent(q.url()); if (!/GET|HEAD/.test(q.method()) && !/rpc\//.test(u)) gravou.push(q.method() + ' ' + u);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(busca(u, q.method(), q.postData()) || []) }); });
    await ctx.addInitScript(g => { localStorage.setItem('gn_aviso_guia_v1', '1'); sessionStorage.setItem('gn_pedidos_dias_entrega_adiado', '1');
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true, pedidos: true }, ts: Date.now() }));
      ['gn_pd_menu', 'gn_pd_folha', 'gn_pd_pc', 'gn_tema', 'gn_acabamento'].forEach(k => localStorage.removeItem(k)); Object.keys(g).forEach(k => localStorage.setItem(k, g[k])); }, guarda);
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => d.dismiss());
    await page.goto('file://' + ARQ);
    await page.waitForFunction(() => { try { return document.getElementById('app').classList.contains('ativo') && S.catalogo.length > 0 && !!document.querySelector('#content .pedido-bar'); } catch (e) { return false; } }, null, { timeout: 25000 });
    await page.addStyleTag({ content: 'body>*:not(#app):not(#pdm-menu):not(#pdm-veu):not(.modal-bg):not(#toast):not(#pd-folha):not(#gn-tons){display:none!important}*{transition:none!important;animation:none!important;caret-color:transparent!important}' });
    await page.waitForTimeout(500); await page.evaluate(() => document.getElementById('modal-bg').classList.remove('ativo'));
    return { ctx, page, erros, gravou };
  }
  const ir = (page, k, todas) => page.evaluate(async ([k, t]) => { S.todosModo = !!t; const r = setTab(k); if (r && r.then) await r; scrollTo(0, 0); await new Promise(r => setTimeout(r, 120)); }, [k, todas]);
  const abreGrupos = page => page.evaluate(() => { [...document.querySelectorAll('#content .grupo-header')].slice(0, 8).forEach(e => { if (e.isConnected && !e.closest('.aberto')) e.click(); }); document.querySelectorAll('#content details').forEach(d => { d.open = true; }); });
  const tema = page => page.evaluate(() => [document.documentElement.getAttribute('data-tema') || 'claro', document.documentElement.getAttribute('data-acabamento') || '', getComputedStyle(document.body).backgroundColor]);

  if (!/gn-pedidos-cores/.test(require('fs').readFileSync(ARQ, 'utf8'))) { console.log('FALHOU: este arquivo não tem o escuro do celular (contraprova esperada)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }

  await Promise.all([360, 1000].map(async w => {
    const n = w + ' px: ', { ctx, page, erros, gravou } = await abrir(w);
    check(n + 'sem escolher, abre claro e sem gravar escolha', (await tema(page)).join() === 'claro,,rgb(245, 246, 248)' && await page.evaluate(() => !localStorage.getItem('gn_tema')), await tema(page));
    const muda = []; const semBotao = await page.addStyleTag({ content: '#pdc-tema{display:none!important}' });   // o botão é a única novidade do claro
    for (const k of ['pedido', 'provisoes', 'catalogo', 'trios']) {
      await ir(page, k); const foto = () => page.screenshot();
      const a = await foto(); await page.evaluate(() => { document.getElementById('gn-pedidos-cores-css').media = 'print'; }); const b = await foto(); await page.evaluate(() => { document.getElementById('gn-pedidos-cores-css').media = ''; });
      const d = await page.evaluate(async ([x, y]) => { const f = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
        const X = await f(x), Y = await f(y); let m = 0; for (let i = Math.ceil(document.querySelector('.header').getBoundingClientRect().bottom) * innerWidth * 4; i < X.length; i += 4) if (Math.abs(X[i] - Y[i]) > 12) m++; return m; }, [a.toString('base64'), b.toString('base64')]);
      if (d) muda.push(k + ': ' + d);
    }
    check(n + 'no claro as regras novas não mudam nenhum ponto abaixo do cabeçalho', !muda.length, muda);

    await semBotao.evaluate(e => e.remove());
    const ruim = []; let medidas = 0;
    const mede = async onde => { await page.evaluate(() => gnTema.escolher('claro')); const antes = new Set((await page.evaluate(MEDIDOR)).map(x => x.txt));
      for (const t of TONS) { await page.evaluate(t => gnTema.escolher(t), t); medidas++; (await page.evaluate(MEDIDOR)).filter(x => /[\p{L}\p{N}]/u.test(x.txt) && !antes.has(x.txt)).forEach(x => ruim.push(onde + ' ' + t + ': ' + x.txt + ' ' + x.cor + ' em ' + x.fundo + ' ' + x.r));
        if (FOTOS && w < 768 && t === 'escuro') await page.screenshot({ path: `${FOTOS}/pd-escuro-${onde.replace(/\W+/g, '_')}-${w}.png` }); } };
    for (const k of ABAS) { await ir(page, k); await abreGrupos(page); await page.waitForTimeout(60); await mede(k); await page.evaluate(() => { const f = window.gnPedidosFolha; if (f && f.fechar) f.fechar(); }); }
    await ir(page, 'pedido', true); await abreGrupos(page); await mede('todas as lojas');
    const nao = [];
    for (const [k, f] of JANELAS) { await ir(page, k); await page.evaluate(f => { try { Promise.resolve(eval(f)).catch(() => {}); } catch (e) {} }, f); await page.waitForTimeout(200);
      if (!(await page.evaluate(() => document.getElementById('modal-bg').classList.contains('ativo')))) { nao.push(f); continue; } await mede(f); await page.evaluate(() => document.getElementById('modal-bg').classList.remove('ativo')); }
    check(n + 'as janelas do teste abriram', !nao.length, nao);
    if (w < 768) {
      await ir(page, 'pedido'); await page.tap('#pdm-menu [data-pdm="_mais"]'); await page.waitForTimeout(200); await mede('folha Mais'); await page.evaluate(() => { const v = document.getElementById('pdm-veu'); v.classList.remove('on'); });
      await ir(page, 'provisoes'); await page.tap('#prov_loja_bangu > .grupo-header'); await page.waitForTimeout(250);
      check(n + 'a folha da loja abriu', await page.evaluate(() => { const f = document.getElementById('pd-folha'); return !!f && f.classList.contains('on'); })); await mede('folha da loja');
    }
    await page.evaluate(() => { const t = document.getElementById('toast'); t.textContent = 'Pedido salvo'; t.style.cssText += ';opacity:1;display:block;visibility:visible'; t.classList.add('show', 'visivel', 'ok'); document.getElementById('offline-banner').style.display = ''; }); await mede('aviso');
    check(n + `tudo o que se lê no claro se lê no escuro e nos metais (${medidas} telas medidas)`, !ruim.length, ruim);
    check(n + 'trocar de cor e andar pelas abas não grava nada', !gravou.length, gravou); check(n + 'nenhum erro na tela', !erros.length, erros);
    const papel = []; for (const t of TONS) { await page.evaluate(t => { gnTema.escolher(t); dispatchEvent(new Event('beforeprint')); }, t); await page.emulateMedia({ media: 'print' });
      papel.push(await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('#content')).color, document.documentElement.hasAttribute('data-acabamento')].join()));
      await page.emulateMedia({ media: null }); await page.evaluate(() => dispatchEvent(new Event('afterprint'))); }
    check(n + 'imprimir sai claro em todos os tons, e o tom volta depois', papel.every(x => x === 'rgb(245, 246, 248),rgb(26, 29, 35),false') && (await tema(page)).slice(0, 2).join() === 'escuro,metal', [papel, await tema(page)]);
    await ctx.close();
  }));

  await Promise.all([320, 360, 390, 412].map(async w => { const { ctx, page } = await abrir(w, { gn_tema: 'escuro' });
    const r = await page.evaluate(() => { const h = () => document.querySelector('.header').getBoundingClientRect().height, b = document.getElementById('pdc-tema'), q = b.getBoundingClientRect(), com = h(), rol = document.documentElement.scrollWidth - innerWidth, qt = document.querySelectorAll('#pdc-tema').length; b.style.display = 'none'; const sem = h(); b.style.display = '';
      const logo = document.querySelector('.header-logo'), c = document.createRange(); c.selectNodeContents(document.getElementById('header-titulo')); const tit = c.getBoundingClientRect();
      document.getElementById('btn-salvar-pedidos').style.display = ''; return { com, sem, rol, qt, larg: q.width, alt: q.height, encosta: tit.right > q.left + 1 && tit.bottom > q.top + 1, salvar: getComputedStyle(b).display, tema: document.documentElement.getAttribute('data-tema'), fundo: getComputedStyle(document.body).backgroundColor }; });
    check(w + ' px: já abre no escuro, e o botão de cor cabe sem o cabeçalho crescer', r.tema === 'escuro' && r.fundo === 'rgb(20, 23, 28)' && r.com <= r.sem && r.rol <= 0 && r.qt === 1 && r.larg >= 26 && r.alt >= 24 && !r.encosta, r);
    check(w + ' px: com o 💾 Salvar à vista, ele dá o lugar', r.salvar === 'none', r.salvar); await ctx.close(); }));

  for (const g of [{ gn_tema: 'escuro' }, { gn_tema: 'escuro', gn_acabamento: 'metal' }]) { const { ctx, page } = await abrir(1366, { ...g, gn_pd_pc: 'antigo' }); const t = await tema(page);
    check(`1366 px no Antigo, com ${g.gn_acabamento ? 'metal' : 'escuro'} escolhido: continua a tela clara, sem perder a escolha`, t.join() === 'claro,,rgb(245, 246, 248)' && await page.evaluate(g => Object.keys(g).every(k => localStorage.getItem(k) === g[k]), g), t);
    if (g.gn_acabamento) { await page.setViewportSize({ width: 1000, height: 800 }); await page.waitForTimeout(400); const u = await tema(page); check('e ao estreitar a janela o metal escolhido volta', u[0] === 'escuro' && u[1] === 'metal', u); }
    await ctx.close(); }
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: erro na suíte ' + (e.stack || e)); process.exit(1); });
