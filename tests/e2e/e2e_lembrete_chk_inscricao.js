// Lembrete das 22h30 do Check-list (23/12/2026) — a parte do aparelho e a do envio. A conta de quem
// recebe mora no banco e tem teste próprio: tests/sql/lembrete_chk_teste.sql. Cobra:
//  - a Home inscreve o celular do gerente/sub logado, com o crachá, uma vez por dia; mestre só
//    para teste; caixa e Maglia não; sem permissão ou sem crachá não faz nada e NÃO abre quadro de senha nem pede permissão;
//  - outra pessoa no aparelho: ele sai do lembrete; erro do banco não quebra a Home e tenta de novo;
//  - não grava em gn_push_subscriptions (avisos gerais ficam como estão);
//  - a faixa 🔔 diz para a gerência o que o aviso faz; para os outros, o texto de antes;
//  - Edge Function gn-push-lote: só POST com lote válido; cria a chave uma vez e nunca mostra a
//    privada; sem chave não consome o lote; manda o texto do banco, devolve o código de cada aparelho, e nunca chama o envio para lote vazio.
// NADA é enviado a celular nenhum: navegador, banco e web-push são dublês.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const path = require('path');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };

// A Edge Function roda em Deno: aqui o mesmo arquivo roda no Node, com banco e envio dublês e a
// criptografia (web-push) DE VERDADE.
async function api() {
  const webpush = require(require.resolve('web-push', { paths: [CAMINHOS.RAIZ] }));
  const crypto = require('crypto');
  const src = require('fs').readFileSync(path.join(CAMINHOS.RAIZ, 'supabase', 'functions', 'gn-push-lote', 'index.ts'), 'utf8');
  check('função: a chave privada não está escrita no código', !/privada\s*[:=]\s*["'`]/.test(src) && !/["'`][A-Za-z0-9_-]{43}["'`]/.test(src));
  const enviados = [], chamadas = []; let linhas = [], quebra = '', guardada = null, corrida = null, resposta = () => ({ status: 201 });
  const sb = {
    from: t => ({
      select: () => ({ maybeSingle: async () => quebra === 'chave' ? { error: { code: '57014' } } : { data: guardada } }),
      insert: async o => { chamadas.push({ fn: 'grava ' + t }); if (corrida) { guardada = corrida; return { error: { code: '23505' } }; } guardada = { publica: o.publica, privada: o.privada }; return { error: null }; },
    }),
    rpc: async (fn, b) => { chamadas.push({ fn, b }); if (quebra === 'rpc') return { error: { code: 'X' } }; return { data: fn === 'gn_push_lote_pegar' ? linhas : 1 }; },
  };
  let h; const logs = [];
  new Function('webpush', 'createClient', 'Deno', 'fetch', 'crypto', 'console', src.replace(/^import .*$/gm, ''))(
    webpush, () => sb, { serve: f => { h = f; }, env: { get: k => k } },
    async (u, o) => { enviados.push({ u, o }); return resposta(u); }, crypto.webcrypto, { error: (...a) => logs.push(a.join(' ')) });
  const chama = async (method, corpo) => { const r = await h(new Request('https://x.test/', { method, body: method === 'GET' ? undefined : corpo })); return { st: r.status, j: await r.json() }; };
  const L = '3f2b7c1e-5a4d-4e6f-8a9b-0c1d2e3f4a5b', pede = JSON.stringify({ lote: L });
  check('função: GET é recusado', (await chama('GET')).st === 405);
  let r = []; for (const c of ['{}', '{"lote":"x"}', '{"lote":{"a":1}}', '{quebrado', '{"title":"oi","body":"texto livre"}', 'null']) r.push(await chama('POST', c));
  check('função: sem número de lote válido não faz nada (nem com texto pronto)', r.every(x => x.st === 400) && !chamadas.length && !enviados.length, r);
  quebra = 'chave'; r = await chama('POST', pede);
  check('função: sem conseguir a chave, para antes de pegar o lote', r.st === 500 && !chamadas.length, { r, chamadas });
  quebra = ''; r = await chama('POST', '{"acao":"chave"}');
  let valida = false; try { webpush.setVapidDetails('https://gn-apps.vercel.app', guardada.publica, guardada.privada); const e = crypto.createECDH('prime256v1'); e.setPrivateKey(Buffer.from(guardada.privada, 'base64url')); valida = e.getPublicKey().toString('base64url') === guardada.publica; } catch (e) { valida = String(e); }
  check('função: cria um par de chaves válido e devolve só a pública', r.st === 200 && valida === true && JSON.stringify(r.j) === JSON.stringify({ publica: guardada.publica }), { r, valida });
  const antes = guardada; r = await chama('POST', '{"acao":"chave"}');
  check('função: chamar de novo não troca a chave', guardada === antes && chamadas.filter(c => /^grava/.test(c.fn)).length === 1 && r.j.publica === antes.publica);
  guardada = null; corrida = antes; r = await chama('POST', '{"acao":"chave"}'); corrida = null;
  check('função: duas criando juntas, vale a primeira que gravou', r.j.publica === antes.publica, r);
  chamadas.length = 0; r = await chama('POST', pede);
  check('função: lote vazio não chama o envio', r.st === 200 && r.j.total === 0 && !enviados.length && chamadas.length === 1, r);
  const cel = crypto.createECDH('prime256v1'); cel.generateKeys(); const auth = crypto.randomBytes(16);
  const sub = n => ({ endpoint: 'https://fcm.googleapis.com/' + n, keys: { p256dh: cel.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } });
  linhas = [1, 2, 3].map(n => ({ id: n, subscription: sub(n), titulo: 'T' + n, corpo: 'C' + n, url: '/gn-checklist.html', tag: 'gn-chk23' }));
  resposta = u => { if (/3$/.test(u)) throw new Error('rede'); return { status: /2$/.test(u) ? 410 : 201 }; };
  chamadas.length = 0; r = await chama('POST', pede);
  // abre a mensagem como o celular abriria (RFC 8291)
  const abre = buf => { const sal = buf.subarray(0, 16), t = buf[20], pub = buf.subarray(21, 21 + t), corpo = buf.subarray(21 + t);
    const hk = (s, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, n));
    const ikm = hk(auth, cel.computeSecret(pub), Buffer.concat([Buffer.from('WebPush: info\0'), cel.getPublicKey(), pub]), 32);
    const d = crypto.createDecipheriv('aes-128-gcm', hk(sal, ikm, 'Content-Encoding: aes128gcm\0', 16), hk(sal, ikm, 'Content-Encoding: nonce\0', 12));
    d.setAuthTag(corpo.subarray(-16)); const x = Buffer.concat([d.update(corpo.subarray(0, -16)), d.final()]); return JSON.parse(x.subarray(0, x.lastIndexOf(2)).toString()); };
  let m = null; try { m = abre(Buffer.from(enviados[0].o.body)); } catch (e) { m = String(e); }
  check('função: o celular abre o aviso com o texto do banco, no formato que o sw.js lê', enviados.length === 3 && JSON.stringify(m) === JSON.stringify({ title: 'T1', body: 'C1', tag: 'gn-chk23', data: { url: '/gn-checklist.html' } }), m);
  const cab = enviados[0].o.headers;
  check('função: assina com a chave guardada e o aviso vale 30 minutos', String(cab.Authorization).endsWith('k=' + antes.publica) && Number(cab.TTL) === 1800 && enviados[0].o.method === 'POST', cab);
  check('função: devolve o código de cada aparelho, e um que falha não derruba os outros', JSON.stringify(chamadas[1]) === JSON.stringify({ fn: 'gn_push_lote_resultado', b: { p_lote: L, p_itens: [{ id: 1, codigo: 201 }, { id: 2, codigo: 410 }, { id: 3, codigo: 0 }] } }) && r.j.enviados === 1, { c: chamadas[1], r });
  quebra = 'rpc'; const n0 = enviados.length; r = await chama('POST', pede);
  check('função: banco fora não manda nada e responde erro', r.st === 500 && enviados.length === n0, r);
  check('função: a chave privada não aparece em registro nem resposta', !logs.join().includes(antes.privada) && !JSON.stringify(r).includes(antes.privada));
}

(async () => {
  await api();
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const PUB = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url');
  let rpc = [], outros = [], resp = { status: 200, body: 'true' }, chave = JSON.stringify(PUB);
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (/gn_push_lembrete_inscrever/.test(u)) { rpc.push(JSON.parse(r.request().postData())); return r.fulfill({ status: resp.status, contentType: 'application/json', body: resp.body }); }
    if (/gn_push_chave_publica/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: chave });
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
  const zera = () => page.evaluate(() => { localStorage.removeItem('gn_push_lembrete_v2'); window.__sub = null; window.__inscr = 0; window.__perm = 'granted'; }).then(() => { rpc = []; });

  let r = await entra({});
  check('gerente com permissão e crachá: inscreve com o crachá e a inscrição do aparelho', r === 'inscrito' && rpc.length === 1 && rpc[0].p_token === 'tk-7' && rpc[0].p_subscription.endpoint.includes('fcm') && rpc[0].p_subscription.keys.auth === 'A' && rpc[0].p_chave === PUB, { r, rpc });
  check('o aparelho é inscrito com a chave que o banco informou', await page.evaluate(() => { const k = new Uint8Array(window.__sub.options.applicationServerKey); return k.length === 65 && k[0] === 4 && k[64] === 7; }));
  r = await entra({});
  check('de novo no mesmo dia: não repete', r === 'já feito hoje' && rpc.length === 1, r);
  await zera(); r = await entra({ id: 8, cargo: 'sub_gerente' });
  check('sub-gerente também', r === 'inscrito' && rpc.length === 1, r);
  resp = { status: 200, body: 'false' };
  r = await entra({ id: 1, nome: 'Zé', cargo: 'caixa' });
  check('entrou outra pessoa no aparelho: ele sai do lembrete', r === 'saiu' && rpc.length === 2 && rpc[1].p_token === 'tk-1' && await page.evaluate(() => localStorage.getItem('gn_push_lembrete_v2')) === '{}', { r, rpc });
  resp = { status: 200, body: 'true' };
  await zera();
  const fora = [await entra({ cargo: 'caixa' }), await entra({ loja: 'MAGLIA' }), await entra({ cargo: 'supervisor', loja: 'GERAL' })];
  check('supervisão, caixa e Maglia não são inscritos', fora.every(x => x === 'não é gerência') && !rpc.length, fora);
  r = await entra({ id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL' });
  check('mestre registra o celular, para teste', r === 'inscrito' && rpc.length === 1, r);
  await zera(); chave = 'null'; r = await entra({});
  check('sem chave no banco: não mexe no aparelho e tenta na próxima', r === 'sem chave' && !rpc.length && await page.evaluate(() => window.__inscr === 0 && !JSON.parse(localStorage.getItem('gn_push_lembrete_v2') || '{}').dia), r);
  chave = JSON.stringify(PUB); await zera();
  r = await entra({}, false);
  check('sem crachá: não inscreve e não abre o quadro de senha', r === 'sem crachá' && !rpc.length && !await page.evaluate(() => !!document.getElementById('gn-cracha-senha')), r);
  const perms = []; for (const p of ['default', 'denied']) { await page.evaluate(p => { window.__perm = p; }, p); perms.push(await entra({})); }
  check('sem permissão ou bloqueado: não faz nada e não pede sozinho', perms.every(x => x === 'sem permissão') && !rpc.length && await page.evaluate(() => window.__pediu) === 0, perms);
  await zera(); resp = { status: 500, body: '{}' };
  r = await entra({});
  check('banco recusou: não dá por feito', r === 'falhou' && await page.evaluate(() => !JSON.parse(localStorage.getItem('gn_push_lembrete_v2') || '{}').dia), r);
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
  check('a faixa explica o lembrete para a gerência; para os outros fica o texto de antes', /às 22h30, no seu turno/.test(faixa.ger) && faixa.outro === 'Ative alertas de pendências, faltas e entregas' && faixa.vis === 'flex', faixa);
  await zera(); await page.evaluate(() => { window.__perm = 'default'; localStorage.setItem(window.GN_CRACHA_KEY, JSON.stringify({ token: 'tk-7', usuario_id: session.id })); return _gnPedirPermissao(); });
  await page.waitForTimeout(150);
  check('tocar em Ativar pede a permissão e já inscreve', rpc.length === 1 && await page.evaluate(() => window.__pediu) === 1 && await page.evaluate(() => document.getElementById('notif-banner').style.display) === 'none', rpc);
  check('nada foi gravado na lista dos avisos gerais', outros.length === 0, outros);
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
