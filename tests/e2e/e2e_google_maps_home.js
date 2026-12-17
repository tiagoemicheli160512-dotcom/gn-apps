// ⭐ Avaliações no Google na Home da loja (17/12/2026). Pedido do dono: ver as avaliações do
// Google de cada loja na Home. Escolha dele: "Só o link do Google Maps" (a nota dentro do app
// exigiria ativar o faturamento do Google).
//
// O que esta suíte cobra:
//  - gerente/sub da loja e mestre olhando uma loja veem o quadradinho "Google" em "Como a loja
//    está"; outros cargos e o mestre em "Todas as lojas" não veem;
//  - tocar abre o Google Maps com a busca DA loja certa, em aba nova, sem abrir gaveta;
//  - toda loja ativa da rede tem busca cadastrada; Campo Grande (inativa) não;
//  - os outros quadradinhos continuam abrindo a gaveta normalmente.
//
// Contraprova: no origin/main não existe _renderGoogleHome nem gn-google-nota.js — a suíte
// para no primeiro passo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-17T10:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'masterLoja'], ['_homeTile', '_homeOrganizar', '_renderGoogleHome', '_homeTileToggle']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta o código novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  await page.evaluate(() => {
    document.getElementById('home-screen').style.display = 'block';
    ['BANGU', 'CAXIAS', 'SÃO GONÇALO', 'CAMPO GRANDE'].forEach(l => { if (!LOJAS_LISTA.includes(l)) LOJAS_LISTA.push(l); });
    window._abertos = [];
    window.open = (u, alvo) => { window._abertos.push({ u, alvo }); return { opener: 1 }; };
  });
  check('gn-google-nota.js carregou', await page.evaluate(() => !!window.gnGoogleNota));

  const render = (sess, isMaster, mLoja) => page.evaluate(async ({ sess, isMaster, mLoja }) => {
    masterLoja = mLoja || null; window._abertos = [];
    _renderGoogleHome(true, sess, isMaster);
    _homeOrganizar();
    await new Promise(r => setTimeout(r, 30));
    const t = document.querySelector('#home-sec-resultado .home-tile[data-tile="google"]');
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : null;
  }, { sess, isMaster, mLoja });
  const tocar = () => page.evaluate(async () => {
    document.querySelector('#home-sec-resultado .home-tile[data-tile="google"]').click();
    await new Promise(r => setTimeout(r, 30));
    const card = document.getElementById('google-home-card');
    return { abertos: window._abertos.slice(), gaveta: _homeTileAberto, cardVisivel: !!card && card.style.display !== 'none' && !!card.closest('.home-tiles-gaveta') };
  });

  // 1. Gerente de Bangu.
  let tile = await render({ id: 7, nome: 'Ana', loja: 'BANGU', cargo: 'gerente' }, false);
  check('gerente vê o quadradinho "Google · Avaliações"', /Google/.test(tile || '') && /Avaliações/.test(tile || '') && /Google Maps/.test(tile || ''), tile);
  let r = await tocar();
  check('tocar abre UMA aba nova', r.abertos.length === 1 && r.abertos[0].alvo === '_blank', JSON.stringify(r.abertos));
  const u = r.abertos[0] && new URL(r.abertos[0].u);
  check('o link é do Google Maps', !!u && u.protocol === 'https:' && u.hostname === 'www.google.com' && u.pathname === '/maps/search/' && u.searchParams.get('api') === '1', r.abertos[0] && r.abertos[0].u);
  check('a busca é da loja certa (Bangu)', !!u && /Gigante Nordestino Bangu/.test(u.searchParams.get('query') || ''), u && u.searchParams.get('query'));
  check('tocar não abre gaveta', r.gaveta === null && !r.cardVisivel, JSON.stringify(r));

  // 2. Sub de São Gonçalo (acento no nome).
  tile = await render({ id: 8, nome: 'Bia', loja: 'SÃO GONÇALO', cargo: 'sub_gerente' }, false);
  r = await tocar();
  check('sub de São Gonçalo abre a busca de São Gonçalo', r.abertos[0] && /S%C3%A3o%20Gon%C3%A7alo/.test(r.abertos[0].u), r.abertos[0] && r.abertos[0].u);

  // 3. Quem não vê.
  check('cozinheiro não vê', (await render({ id: 9, nome: 'Zé', loja: 'BANGU', cargo: 'cozinheiro' }, false)) === null);
  check('mestre em "Todas as lojas" não vê', (await render({ id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre' }, true, null)) === null);
  check('Campo Grande (inativa, sem busca) não ganha quadradinho', (await render({ id: 2, nome: 'Cris', loja: 'CAMPO GRANDE', cargo: 'gerente' }, false)) === null);

  // 4. Mestre olhando Caxias.
  tile = await render({ id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre' }, true, 'CAXIAS');
  r = await tocar();
  check('mestre olhando Caxias abre Caxias', !!tile && r.abertos[0] && /Caxias/.test(decodeURIComponent(r.abertos[0].u)), r.abertos[0] && r.abertos[0].u);

  // 5. Todas as lojas ativas têm busca; nenhuma busca repetida.
  const cobre = await page.evaluate(() => {
    const ativas = (window.GN_LOJAS || []).filter(l => l.lojaSlug !== 'campo_grande').map(l => l.userKey);
    const falta = ativas.filter(k => !window.gnGoogleNota.link(k));
    const qs = Object.values(window.gnGoogleNota._busca);
    return { falta, repetidas: qs.length - new Set(qs).size, n: ativas.length };
  });
  check(`as ${cobre.n} lojas ativas têm busca`, cobre.falta.length === 0, JSON.stringify(cobre.falta));
  check('nenhuma busca repetida', cobre.repetidas === 0);

  check('nenhum erro de página', erros.length === 0, erros.join(' | '));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
