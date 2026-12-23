// Lembrete das 23h do Check-list (23/12/2026) — a parte do aparelho e a do Vercel. A conta de quem
// recebe mora no banco e tem teste próprio: tests/sql/lembrete_chk_teste.sql. Cobra:
//  - a Home inscreve o celular do gerente/sub logado, com o crachá, uma vez por dia; mestre, caixa e
//    Maglia não; sem permissão ou sem crachá não faz nada e NÃO abre quadro de senha nem pede permissão;
//  - outra pessoa no aparelho: ele sai do lembrete; erro do banco não quebra a Home e tenta de novo;
//  - não grava em gn_push_subscriptions (avisos gerais ficam como estão);
//  - a faixa 🔔 diz para a gerência o que o aviso faz; para os outros, o texto de antes;
//  - /api/gn-push-lote: só POST com número de lote válido; sem a chave de envio não consome o lote;
//    manda o texto do banco, devolve o código de cada aparelho, e nunca chama o envio para lote vazio.
// NADA é enviado a celular nenhum: navegador, banco e web-push são dublês.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const path = require('path');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };

async function api() {
  const wpPath = require.resolve('web-push', { paths: [CAMINHOS.RAIZ] });
  const enviados = []; let resposta = () => ({ statusCode: 201 });
  require.cache[wpPath] = { id: wpPath, filename: wpPath, loaded: true, exports: { setVapidDetails() {}, sendNotification: async (s, p, o) => { enviados.push({ s, p: JSON.parse(p), o }); return resposta(s); } } };
  const h = require(path.join(CAMINHOS.RAIZ, 'api', 'gn-push-lote.js'));
  const chamadas = []; let linhas = []; let quebra = false;
  const fetchAntes = global.fetch;
  global.fetch = async (u, o) => { const fn = u.split('/rpc/')[1]; chamadas.push({ fn, b: JSON.parse(o.body) }); if (quebra) return { ok: false, status: 500 }; return { ok: true, json: async () => fn === 'gn_push_lote_pegar' ? linhas : 1 }; };
  const chama = async (method, body) => { const r = { st: 200, j: null }; const res = { status(c) { r.st = c; return res; }, json(j) { r.j = j; return res; }, end() { return res; } }; await h({ method, body }, res); return r; };
  const L = '3f2b7c1e-5a4d-4e6f-8a9b-0c1d2e3f4a5b';
  const erroAntes = console.error; console.error = () => {};
  delete process.env.VAPID_PRIVATE_KEY;
  check('API: GET é recusado', (await chama('GET')).st === 405);
  let r = [await chama('POST', {}), await chama('POST', { lote: 'x' }), await chama('POST', { lote: { a: 1 } }), await chama('POST', '{quebrado'), await chama('POST', { title: 'oi', body: 'texto livre' })];
  check('API: sem número de lote válido não faz nada (nem com texto pronto)', r.every(x => x.st === 400) && !chamadas.length && !enviados.length, r);
  r = await chama('POST', { lote: L });
  check('API: sem a chave de envio, para antes de pegar o lote', r.st === 500 && !chamadas.length, { r, chamadas });
  process.env.VAPID_PRIVATE_KEY = 'x';
  r = await chama('POST', JSON.stringify({ lote: L }));
  check('API: lote vazio não chama o envio', r.st === 200 && r.j.total === 0 && !enviados.length && chamadas.length === 1, r);
  const sub = n => ({ endpoint: 'https://fcm.googleapis.com/' + n, keys: { p256dh: 'a', auth: 'b' } });
  linhas = [1, 2, 3].map(n => ({ id: n, subscription: sub(n), titulo: 'T' + n, corpo: 'C' + n, url: '/gn-checklist.html', tag: 'gn-chk23' }));
  resposta = s => { if (/2$/.test(s.endpoint)) throw Object.assign(new Error('foi'), { statusCode: 410 }); if (/3$/.test(s.endpoint)) throw new Error('rede'); return { statusCode: 201 }; };
  chamadas.length = 0; r = await chama('POST', { lote: L });
  check('API: manda o texto do banco no formato que o sw.js lê', enviados.length === 3 && enviados[0].p.title === 'T1' && enviados[0].p.body === 'C1' && enviados[0].p.tag === 'gn-chk23' && enviados[0].p.data.url === '/gn-checklist.html', enviados[0]);
  check('API: aviso vale 2 horas (celular desligado não recebe de manhã)', enviados[0].o.TTL === 7200, enviados[0].o);
  check('API: devolve o código de cada aparelho, e um que falha não derruba os outros', JSON.stringify(chamadas[1]) === JSON.stringify({ fn: 'gn_push_lote_resultado', b: { p_lote: L, p_itens: [{ id: 1, codigo: 201 }, { id: 2, codigo: 410 }, { id: 3, codigo: 0 }] } }) && r.j.enviados === 1, { c: chamadas[1], r });
  quebra = true; const n0 = enviados.length; r = await chama('POST', { lote: L });
  check('API: banco fora não manda nada e responde erro', r.st === 500 && enviados.length === n0, r);
  global.fetch = fetchAntes; console.error = erroAntes; delete process.env.VAPID_PRIVATE_KEY;
}

(async () => {
  await api();
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  let rpc = [], outros = [], resp = { status: 200, body: 'true' };
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (/gn_push_lembrete_inscrever/.test(u)) { rpc.push(JSON.parse(r.request().postData())); return r.fulfill({ status: resp.status, contentType: 'application/json', body: resp.body }); }
    if (/gn_push_subscriptions/.test(u)) outros.push(u);
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(() => {
    // dublês do navegador: nada fala com o serviço de push de verdade
    window.__perm = 'granted'; window.__pediu = 0; window.__sub = null; window.__inscr = 0;
    const N = function () {}; Object.defineProperty(N, 'permission', { get: () => window.__perm }); N.requestPermission = async () => { window.__pediu++; window.__perm = window.__resp || 'granted'; return window.__perm; };
    Object.defineProperty(window, 'Notification', { value: N, configurable: true });
    window.PushManager = window.PushManager || function () {};
    const novo = k => ({ options: { applicationServerKey: k.buffer || k }, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { window.__sub = null; window.__desfez = (window.__desfez || 0) + 1; } });
    window.__novo = novo;
    const reg = { active: { postMessage() {} }, update() {}, pushManager: { getSubscription: async () => window.__sub, subscribe: async o => { window.__inscr++; return (window.__sub = novo(o.applicationServerKey)); } } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), register: async () => { throw new Error('sem sw no teste'); }, addEventListener() {} }, configurable: true });
  });
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA'], ['gnPushLembrete', '_gnIniciarAlertas']); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou (ou falta a inscrição do lembrete)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const entra = (o, cracha) => page.evaluate(([o, cracha]) => {
    const s = Object.assign({ id: 7, nome: 'Renata', loja: 'CAXIAS', cargo: 'gerente', permissoes: {} }, o);
    if (cracha === false) localStorage.removeItem(window.GN_CRACHA_KEY); else localStorage.setItem(window.GN_CRACHA_KEY, JSON.stringify({ token: 'tk-' + s.id, usuario_id: s.id }));
    window.__s = s; return window.gnPushLembrete(s);
  }, [o, cracha]);
  const zera = () => page.evaluate(() => { localStorage.removeItem('gn_push_lembrete_v1'); window.__sub = null; window.__inscr = 0; window.__perm = 'granted'; }).then(() => { rpc = []; });

  let r = await entra({});
  check('gerente com permissão e crachá: inscreve com o crachá e a inscrição do aparelho', r === 'inscrito' && rpc.length === 1 && rpc[0].p_token === 'tk-7' && rpc[0].p_subscription.endpoint.includes('fcm') && rpc[0].p_subscription.keys.auth === 'A', { r, rpc });
  r = await entra({});
  check('de novo no mesmo dia: não repete', r === 'já feito hoje' && rpc.length === 1, r);
  await zera(); r = await entra({ id: 8, cargo: 'sub_gerente' });
  check('sub-gerente também', r === 'inscrito' && rpc.length === 1, r);
  resp = { status: 200, body: 'false' };
  r = await entra({ id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre' });
  check('entrou outra pessoa no aparelho: ele sai do lembrete', r === 'saiu' && rpc.length === 2 && rpc[1].p_token === 'tk-1' && await page.evaluate(() => localStorage.getItem('gn_push_lembrete_v1')) === '{}', { r, rpc });
  resp = { status: 200, body: 'true' };
  await zera();
  const fora = [await entra({ cargo: 'mestre', loja: 'GERAL' }), await entra({ cargo: 'caixa' }), await entra({ loja: 'MAGLIA' }), await entra({ cargo: 'supervisor', loja: 'GERAL' })];
  check('mestre, supervisão, caixa e Maglia não são inscritos', fora.every(x => x === 'não é gerência') && !rpc.length, fora);
  r = await entra({}, false);
  check('sem crachá: não inscreve e não abre o quadro de senha', r === 'sem crachá' && !rpc.length && !await page.evaluate(() => !!document.getElementById('gn-cracha-senha')), r);
  const perms = []; for (const p of ['default', 'denied']) { await page.evaluate(p => { window.__perm = p; }, p); perms.push(await entra({})); }
  check('sem permissão ou bloqueado: não faz nada e não pede sozinho', perms.every(x => x === 'sem permissão') && !rpc.length && await page.evaluate(() => window.__pediu) === 0, perms);
  await zera(); resp = { status: 500, body: '{}' };
  r = await entra({});
  check('banco recusou: não dá por feito', r === 'falhou' && await page.evaluate(() => !JSON.parse(localStorage.getItem('gn_push_lembrete_v1') || '{}').dia), r);
  resp = { status: 200, body: 'true' }; r = await entra({});
  check('e tenta de novo na próxima, sem criar outra inscrição no aparelho', r === 'inscrito' && await page.evaluate(() => window.__inscr) === 1, r);
  await zera(); await page.evaluate(() => { window.__sub = window.__novo(new Uint8Array([1, 2, 3])); });
  r = await entra({});
  check('inscrição antiga feita com outra chave é refeita', r === 'inscrito' && await page.evaluate(() => window.__desfez === 1 && window.__inscr === 1), r);

  // a faixa 🔔 da Home
  const faixa = await page.evaluate(() => {
    window.__perm = 'default'; const b = document.getElementById('notif-banner'), t = document.getElementById('notif-banner-txt');
    session = { id: 1, nome: 'T', loja: 'GERAL', cargo: 'mestre', permissoes: {} }; _gnIniciarAlertas(); const outro = t.textContent;
    session = Object.assign({}, window.__s, { cargo: 'gerente', loja: 'CAXIAS' }); _gnIniciarAlertas(); return { outro, ger: t.textContent, vis: b.style.display };
  });
  check('a faixa explica o lembrete para a gerência; para os outros fica o texto de antes', /às 23h/.test(faixa.ger) && faixa.outro === 'Ative alertas de pendências, faltas e entregas' && faixa.vis === 'flex', faixa);
  await zera(); await page.evaluate(() => { window.__perm = 'default'; localStorage.setItem(window.GN_CRACHA_KEY, JSON.stringify({ token: 'tk-7', usuario_id: session.id })); return _gnPedirPermissao(); });
  await page.waitForTimeout(150);
  check('tocar em Ativar pede a permissão e já inscreve', rpc.length === 1 && await page.evaluate(() => window.__pediu) === 1 && await page.evaluate(() => document.getElementById('notif-banner').style.display) === 'none', rpc);
  check('nada foi gravado na lista dos avisos gerais', outros.length === 0, outros);
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
