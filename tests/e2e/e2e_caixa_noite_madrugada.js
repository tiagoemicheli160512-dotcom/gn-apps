// Caixa da NOITE aberto depois da meia-noite (20/12/2026, Norte Shopping): o caixa da noite
// de sábado foi aberto 00:39 de domingo, ficou com a data de domingo e a venda de sábado
// apareceu no domingo. Agora, antes das 4h (CX_VIRADA_H):
//  · escolher NOITE com a data ainda em "hoje" troca a data pra ontem e mostra o aviso;
//  · voltar a data pra hoje mostra o alerta, e o "Abrir caixa" pergunta (OK = ontem);
//  · DIA de madrugada e NOITE depois das 4h não mudam nada; data escolhida à mão (outra) fica.
// Contraprova: ARQ_CAIXA=public/_base_caixa.html (origin/main) falha — abria em 20/12.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CAIXA = process.env.ARQ_CAIXA ? require('path').resolve(process.env.ARQ_CAIXA) : CAMINHOS.pub('gn-caixa.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

async function abrir(browser, quando) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, quando);
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const posts = [];
  await ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_caixa_fechamento/.test(u) && req.method() === 'POST') { const b = JSON.parse(req.postData() || '{}'); posts.push(b); return json([b]); }
    return json([]);
  });
  await CAMINHOS.caixaComCracha(ctx);   // abrir o caixa grava pela função com crachá (22/12/2026)
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + CAIXA);
  await page.waitForFunction(() => typeof selTurno === 'function' && typeof abrirCaixa === 'function', null, { timeout: 30000 });
  await page.evaluate(() => {
    S.user = { id: 9, nome: 'Felix', cargo: 'gerente', loja: 'NORTE SHOPPING', permissoes: { caixa: true } };
    S.loja = 'NORTE SHOPPING';
    window.entrarApp = () => {}; window.carregarFilhos = async () => {};
    $('telaTurno').classList.remove('hidden');
    $('turnoData').value = hoje();
  });
  return { ctx, page, posts, erros };
}
const estado = page => page.evaluate(() => {
  const av = document.getElementById('turnoDataAviso');
  return { data: $('turnoData').value, aviso: av && av.style.display !== 'none' ? av.textContent : '' };
});

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});

  // ── 00:39 de domingo 20/12 ──────────────────────────────────────────────────
  let t = await abrir(browser, '2026-12-20T00:39:00-03:00');
  await t.page.evaluate(() => selTurno('NOITE'));
  let e = await estado(t.page);
  check('00:39, NOITE: a data vira 19/12 sozinha', e.data === '2026-12-19', e);
  check('00:39, NOITE: aviso diz que o caixa fica no dia 19/12', /meia-noite/.test(e.aviso) && /19\/12/.test(e.aviso), e);
  await t.page.evaluate(() => abrirCaixa());
  await t.page.waitForTimeout(300);
  check('abrir caixa grava data 19/12', t.posts.length === 1 && t.posts[0].data === '2026-12-19' && t.posts[0].turno === 'NOITE', t.posts);

  // voltou a data pra hoje: alerta + pergunta; OK = ontem
  await t.page.evaluate(() => { $('turnoData').value = '2026-12-20'; _turnoDataAviso(); });
  e = await estado(t.page);
  check('data de volta pra 20/12: alerta de dia errado', /Atenção/.test(e.aviso) && /19\/12/.test(e.aviso), e);
  let dialogo = '';
  t.page.once('dialog', d => { dialogo = d.message(); d.accept(); });
  await t.page.evaluate(() => abrirCaixa());
  await t.page.waitForTimeout(300);
  check('Abrir com 20/12 pergunta; OK abre em 19/12', /19\/12/.test(dialogo) && t.posts[1] && t.posts[1].data === '2026-12-19', { dialogo, posts: t.posts });
  await t.page.evaluate(() => { $('turnoData').value = '2026-12-20'; _turnoDataAviso(); });
  t.page.once('dialog', d => d.dismiss());
  await t.page.evaluate(() => abrirCaixa());
  await t.page.waitForTimeout(300);
  check('Cancelar mantém 20/12 (quem quer, consegue)', t.posts[2] && t.posts[2].data === '2026-12-20', t.posts);

  // data escolhida à mão (outra) não é trocada
  await t.page.evaluate(() => { $('turnoData').value = '2026-12-15'; selTurno('NOITE'); });
  e = await estado(t.page);
  check('data escolhida à mão (15/12) fica, sem aviso', e.data === '2026-12-15' && !e.aviso, e);

  // DIA de madrugada não muda
  await t.page.evaluate(() => { $('turnoData').value = hoje(); selTurno('DIA'); });
  e = await estado(t.page);
  check('00:39, DIA: fica 20/12, sem aviso', e.data === '2026-12-20' && !e.aviso, e);
  check('sem erro de página (madrugada)', t.erros.length === 0, t.erros);
  await t.ctx.close();

  // ── 03:59 ainda é a noite anterior; 04:00 já é o dia ─────────────────────────
  t = await abrir(browser, '2026-12-20T03:59:00-03:00');
  await t.page.evaluate(() => selTurno('NOITE'));
  check('03:59, NOITE: 19/12', (await estado(t.page)).data === '2026-12-19');
  await t.ctx.close();
  t = await abrir(browser, '2026-12-20T04:00:00-03:00');
  await t.page.evaluate(() => selTurno('NOITE'));
  e = await estado(t.page);
  check('04:00, NOITE: 20/12, sem aviso', e.data === '2026-12-20' && !e.aviso, e);
  await t.ctx.close();

  // ── 18:00, NOITE normal + virada de mês (01/01 00:20 → 31/12) ───────────────
  t = await abrir(browser, '2026-12-20T18:00:00-03:00');
  await t.page.evaluate(() => selTurno('NOITE'));
  await t.page.evaluate(() => abrirCaixa());
  await t.page.waitForTimeout(300);
  check('18:00, NOITE: abre em 20/12 sem perguntar', t.posts.length === 1 && t.posts[0].data === '2026-12-20', t.posts);
  await t.ctx.close();
  t = await abrir(browser, '2027-01-01T00:20:00-03:00');
  await t.page.evaluate(() => selTurno('NOITE'));
  check('réveillon 00:20, NOITE: 31/12/2026', (await estado(t.page)).data === '2026-12-31');
  await t.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
