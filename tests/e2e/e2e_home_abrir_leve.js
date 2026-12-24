/* ⚡ Home: abrir mais leve (24/12/2026).
   A Home saía com no-store: ~2 MB (uns 575 KB comprimidos) baixados de novo a cada toque em
   "← Home", mesmo sem nada ter mudado. Agora sai com no-cache: o aparelho guarda e PERGUNTA
   ao servidor se mudou (304, sem corpo). O risco é o aparelho ficar na versão velha, então
   quase tudo aqui mede isso: versão nova chega na abertura seguinte, no VOLTAR do celular,
   com a página congelada na memória (bfcache) e ao reabrir o navegador.
   Servidor http de verdade com ETag, lendo os cabeçalhos do vercel.json. Sem context.route:
   ele desliga o cache do navegador e o teste mediria outra coisa. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const CAMINHOS = require('../_env');
let ok = 0, falhou = 0;
const check = (n, c, x) => { if (c) { ok++; console.log('  ok  ' + n); } else { falhou++; console.log('  FALHOU  ' + n + (x === undefined ? '' : '  → ' + JSON.stringify(x))); } };
const PUB = path.join(CAMINHOS.RAIZ, 'public');
const vercel = JSON.parse(fs.readFileSync(path.join(CAMINHOS.RAIZ, 'vercel.json'), 'utf8'));

// Como o Vercel: todas as regras que casam valem, na ordem, e a última ganha na mesma chave.
function cabecalhos(p) {
  const h = {};
  vercel.headers.forEach(r => {
    const re = new RegExp('^' + r.source.replace(/[.]/g, '\\.').replace('/:path*', '/.*') + '$');
    if (re.test(p)) r.headers.forEach(x => { h[x.key.toLowerCase()] = x.value; });
  });
  return h;
}

(async () => {
  // ── 1. Regras do vercel.json ─────────────────────────────────────────────────
  const cc = p => cabecalhos(p)['cache-control'] || '';
  check('vercel: a Home pode ficar guardada, perguntando antes', cc('/gn-home.html') === 'no-cache', cc('/gn-home.html'));
  ['/gn-lojas.html', '/gn-checklist.html', '/gn-pedidos.html', '/gn-caixa.html', '/gn-rh.html', '/gn-avaliacoes.html', '/gn-comissoes.html', '/gn-manutencao.html', '/reset.html', '/sw.js', '/gn-versao.json', '/manifest.json']
    .forEach(p => check('vercel: ' + p + ' continua como era', cc(p) === 'no-cache, no-store, must-revalidate', cc(p)));

  // ── 2. Servidor ──────────────────────────────────────────────────────────────
  const st = { selo: 'V1', pedidos: [] };
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]);
    if (p === '/outra.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<title>outra</title><a href="/gn-home.html" id="h">home</a>'); }
    const f = path.join(PUB, p);
    if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    let b = fs.readFileSync(f);
    if (p === '/gn-home.html') b = Buffer.from(b.toString('utf8').replace('<title>', '<meta name="selo" content="' + st.selo + '"><title>'));
    const etag = '"' + crypto.createHash('md5').update(b).digest('hex') + '"';
    const h = Object.assign({ 'cache-control': 'public, max-age=0, must-revalidate' }, cabecalhos(p), { etag });
    const igual = q.headers['if-none-match'] === etag;
    let corpo = 0;
    if (igual) { r.writeHead(304, h); r.end(); }
    else {
      const z = zlib.gzipSync(b); corpo = z.length;
      h['content-type'] = p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
      h['content-encoding'] = 'gzip'; h['content-length'] = corpo;
      r.writeHead(200, h); r.end(z);
    }
    st.pedidos.push({ p, status: igual ? 304 : 200, corpo });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const O = 'http://127.0.0.1:' + srv.address().port;
  const H = O + '/gn-home.html';
  const home = () => st.pedidos.filter(x => x.p === '/gn-home.html');

  async function abrir(perfil) {
    const op = {
      viewport: { width: 390, height: 800 }, serviceWorkers: 'block',
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    };
    if (CAMINHOS.CHROMIUM) op.executablePath = CAMINHOS.CHROMIUM;
    return chromium.launchPersistentContext(perfil, op);
  }
  const perfil = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gn-leve-'));
  const selo = pg => pg.evaluate(() => (document.querySelector('meta[name=selo]') || {}).content);
  const ir = (pg, u) => pg.goto(u, { waitUntil: 'load' });
  // O voltar pode recarregar no meio: espera a página assentar.
  async function voltar(pg) {
    await pg.evaluate(() => { setTimeout(() => history.back(), 0); });
    await pg.waitForURL(H + '*', { timeout: 15000, waitUntil: 'commit' });
    await pg.waitForTimeout(1500);
    await pg.waitForLoadState('load');
  }

  // ── 3. Peso e versão nova na abertura normal ─────────────────────────────────
  {
    const c = await abrir(perfil()); const pg = await c.newPage();
    const erros = []; pg.on('pageerror', e => erros.push(String(e)));
    await ir(pg, H); await pg.waitForTimeout(500);
    const primeira = home()[0];
    check('1ª abertura baixa a Home inteira', primeira && primeira.status === 200 && primeira.corpo > 200000, primeira);
    check('1ª abertura não recarrega sozinha', home().length === 1, home());
    await ir(pg, O + '/outra.html'); st.pedidos.length = 0;
    await Promise.all([pg.waitForNavigation({ waitUntil: 'load' }), pg.click('#h')]);
    check('2ª abertura: pergunta ao servidor e não baixa de novo (304)', home().length === 1 && home()[0].status === 304 && home()[0].corpo === 0, home());
    check('2ª abertura: a Home está inteira na tela', await pg.evaluate(() => document.title === 'GN Gestão' && typeof _bootPrimeiraTela === 'function'));
    await ir(pg, O + '/outra.html'); st.selo = 'V2'; st.pedidos.length = 0;
    await Promise.all([pg.waitForNavigation({ waitUntil: 'load' }), pg.click('#h')]);
    check('versão nova publicada chega na abertura seguinte', await selo(pg) === 'V2' && home()[0].status === 200, [await selo(pg), home()]);
    st.selo = 'V3'; await pg.reload({ waitUntil: 'load' });
    check('atualizar a página traz a versão nova', await selo(pg) === 'V3', await selo(pg));
    check('a Home não quebrou ao abrir', !erros.some(e => /gn_home_voltou|getEntriesByType|reload/.test(e)), erros);
    await c.close();
  }

  // ── 4. VOLTAR do celular ─────────────────────────────────────────────────────
  {
    const nome = 'voltar';
    const c = await abrir(perfil()); const pg = await c.newPage();
    st.selo = 'A1'; await ir(pg, H); await pg.evaluate(() => { window.__velha = 1; });
    await ir(pg, O + '/outra.html'); st.selo = 'A2'; st.pedidos.length = 0;
    await voltar(pg);
    check(nome + ': mostra a versão nova', await selo(pg) === 'A2', await selo(pg));
    check(nome + ': a página de antes não continua viva', await pg.evaluate(() => !window.__velha));
    const n1 = home().length; await pg.waitForTimeout(1500);
    check(nome + ': recarrega uma vez e para', n1 >= 1 && n1 <= 2 && home().length === n1, home());
    await ir(pg, O + '/outra.html'); st.selo = 'A3';
    await voltar(pg);
    check(nome + ': o segundo voltar também traz a nova', await selo(pg) === 'A3', await selo(pg));
    await ir(pg, O + '/outra.html'); st.pedidos.length = 0;
    await voltar(pg);
    check(nome + ': sem nada novo, não baixa de novo', home().every(x => x.status === 304) && home().length >= 1, home());
    await c.close();
  }

  // ── 5. Navegador fechado e reaberto com a aba de antes ───────────────────────
  {
    const d = perfil(); st.selo = 'R1';
    let c = await abrir(d); let pg = await c.newPage(); await ir(pg, H); await c.close();
    st.selo = 'R2';
    c = await abrir(d); pg = await c.newPage(); await ir(pg, H);
    check('navegador reaberto: a Home vem na versão nova', await selo(pg) === 'R2', await selo(pg));
    await c.close();
  }

  // ── 6. Nunca entra em laço, mesmo num navegador que sempre diz "voltei" ──────
  {
    const c = await abrir(perfil()); const pg = await c.newPage();
    await pg.addInitScript(() => {
      const o = performance.getEntriesByType.bind(performance);
      performance.getEntriesByType = t => t === 'navigation' ? [{ type: 'back_forward' }] : o(t);
    });
    st.pedidos.length = 0;
    await pg.goto(H, { waitUntil: 'commit' }).catch(() => {}); await pg.waitForTimeout(3000);
    check('sem laço: no máximo uma recarga', home().length === 2, home().length);
    await c.close();
    const c2 = await abrir(perfil()); const p2 = await c2.newPage();
    await p2.addInitScript(() => {
      performance.getEntriesByType = () => [{ type: 'back_forward' }];
      Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('bloqueado'); } });
    });
    st.pedidos.length = 0; await p2.goto(H, { waitUntil: 'commit' }).catch(() => {}); await p2.waitForTimeout(2000);
    check('sem sessionStorage: não recarrega', home().length === 1, home().length);
    await c2.close();
  }

  // ── 6b. Rede de segurança e aviso do navegador ───────────────────────────────
  {
    // Navegador que devolve a cópia sem perguntar e NÃO avisa que foi um voltar.
    const c = await abrir(perfil()); const pg = await c.newPage();
    await pg.addInitScript(() => {
      const o = performance.getEntriesByType.bind(performance);
      performance.getEntriesByType = t => t !== 'navigation' ? o(t) : o(t).map(n => ({ type: 'navigate', get transferSize() { return n.transferSize; }, get encodedBodySize() { return n.encodedBodySize; } }));
    });
    st.selo = 'S1'; await ir(pg, H); await ir(pg, O + '/outra.html'); st.selo = 'S2'; st.pedidos.length = 0;
    await voltar(pg); await pg.waitForTimeout(1500);
    check('cópia usada sem perguntar, sem aviso: a nova chega assim mesmo', await selo(pg) === 'S2' && home().length === 1, [await selo(pg), home().length]);
    // Página que volta congelada da memória: o navegador avisa com pageshow persisted.
    st.selo = 'S3'; st.pedidos.length = 0;
    await Promise.all([pg.waitForNavigation({ waitUntil: 'load' }), pg.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); })]);
    check('página congelada na memória: recarrega e mostra a nova', await selo(pg) === 'S3' && home().length === 1, [await selo(pg), home().length]);
    await c.close();
  }

  // ── 7. Lugar do bloco ────────────────────────────────────────────────────────
  const html = fs.readFileSync(path.join(PUB, 'gn-home.html'), 'utf8');
  const i = html.indexOf('gn_home_voltou'), j = html.indexOf('__gnTeste.iniciar'), k = html.search(/<script[^>]+src=/);
  check('o bloco vem depois do Testar travas e antes dos outros scripts', j > 0 && i > j && i < k, [j, i, k]);

  srv.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
