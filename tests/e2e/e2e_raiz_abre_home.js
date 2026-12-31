/* A raiz do site abre a Home (31/12/2026).
   gn-apps.vercel.app mostrava uma tela de entrada antiga (src/pages/Dashboard.js), que mandava a
   senha no ENDEREÇO da consulta ao banco (fica no registro de acessos) e nem aceitava mais o login.
   Mede: raiz e endereço que não existe chegam à Home, uma vez só, sem laço; o "voltar" não prende;
   quem já entrou continua dentro; sem JavaScript também vai; e senha nenhuma sai em endereço.
   Servidor http que imita o Vercel: arquivo primeiro, depois o rewrite do vercel.json.
   Contraprova: com o public/index.html e o src/ de antes, falha. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const C = require('../_env');
let ok = 0, falhou = 0;
const check = (n, c, x) => { if (c) { ok++; console.log('  ok  ' + n); } else { falhou++; console.log('  FALHOU  ' + n + (x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); } };
const PUB = path.join(C.RAIZ, 'public');
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
const vercel = JSON.parse(fs.readFileSync(path.join(C.RAIZ, 'vercel.json'), 'utf8'));
const SENHA = 'Zx9-senha-de-teste';

(async () => {
  // ── 1. Nenhum código manda senha no endereço ─────────────────────────────────
  const lista = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => { const p = path.join(d, f.name); return f.isDirectory() ? lista(p) : /\.(js|html)$/.test(f.name) && !/^_/.test(f.name) ? [p] : []; });
  const comSenha = ['public', 'src', 'api'].flatMap(d => lista(path.join(C.RAIZ, d))).filter(p => /[?&](p_)?senha=/.test(fs.readFileSync(p, 'utf8')) || /\.eq\(\s*['"]senha['"]/.test(fs.readFileSync(p, 'utf8')));
  check('nenhuma tela manda senha no endereço da consulta', comSenha.length === 0, comSenha.map(p => path.relative(C.RAIZ, p)));
  check('o vercel.json continua mandando endereço que não existe para o index.html', vercel.rewrites.some(r => r.destination === '/index.html'), vercel.rewrites);
  check('o atalho instalado abre a Home direto', JSON.parse(fs.readFileSync(path.join(PUB, 'manifest.json'), 'utf8')).start_url === '/gn-home.html');

  // ── 2. Servidor ──────────────────────────────────────────────────────────────
  const st = { paginas: [], semHome: false };
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]);
    if (/^(document|iframe)$/.test(q.headers['sec-fetch-dest'] || '')) st.paginas.push(p);
    let f = path.join(PUB, p);
    const existe = f.startsWith(PUB) && fs.existsSync(f) && !fs.statSync(f).isDirectory() && !(st.semHome && p === '/gn-home.html');
    if (!existe) f = path.join(PUB, 'index.html');
    r.writeHead(200, { 'content-type': TIPO[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const O = 'http://127.0.0.1:' + srv.address().port, H = O + '/gn-home.html';
  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});

  async function celular(op) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 800 }, timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }, op || {}));
    ctx.banco = [];
    await ctx.route(u => u.origin !== O, r => {
      const q = r.request();
      if (!/supabase\.co/.test(q.url())) return r.abort();
      ctx.banco.push({ url: q.url(), metodo: q.method(), corpo: q.postData() || '' });
      r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
    });
    return ctx;
  }
  const naHome = async pg => { await pg.waitForURL(H, { timeout: 15000 }).catch(() => {}); await pg.waitForFunction(() => typeof _bootPrimeiraTela === 'function', null, { timeout: 15000 }).catch(() => {}); return pg.url() === H; };
  const visivel = (pg, id) => pg.evaluate(i => { const e = document.getElementById(i); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; }, id);

  // ── 3. Todo endereço antigo chega à Home, uma vez só ─────────────────────────
  for (const p of ['/', '/index.html', '/?v=123', '/?loja=Bangu&from=portal#x', '/entrar', '/GN_Pedidos.html', '/gn-home', '/pasta/antiga']) {
    const ctx = await celular(), pg = await ctx.newPage(); st.paginas = [];
    await pg.goto(O + p, { waitUntil: 'commit' });
    check(p + ' abre a Home', await naHome(pg), pg.url());
    await pg.waitForTimeout(700);
    check(p + ' sem laço: uma página de passagem e uma Home', st.paginas.length === 2 && st.paginas[1] === '/gn-home.html' && pg.url() === H, st.paginas);
    check(p + ' mostra a entrada da Home', await visivel(pg, 'login-screen') && !(await pg.$('#inp-senha-r')));
    await ctx.close();
  }

  // ── 4. Senha digitada na Home não vai no endereço ────────────────────────────
  {
    const ctx = await celular(), pg = await ctx.newPage();
    await pg.goto(O + '/', { waitUntil: 'commit' }); await naHome(pg);
    if (await pg.$('#inp-nome')) {
      await pg.fill('#inp-nome', 'Pessoa Teste'); await pg.fill('#inp-senha', SENHA);
      await pg.evaluate(() => doLogin()); await pg.waitForTimeout(500);
    }
    const foi = ctx.banco.filter(b => b.corpo.includes(SENHA));
    check('a entrada da Home manda a senha no corpo do pedido', foi.length >= 1 && foi.every(b => b.metodo === 'POST' && /rpc\/verificar_login$/.test(b.url)), foi.map(b => b.url));
    check('e nunca no endereço', !ctx.banco.some(b => decodeURIComponent(b.url).includes(SENHA)));
    await ctx.close();
  }

  // ── 5. Quem já entrou continua dentro ────────────────────────────────────────
  {
    const ctx = await celular(), pg = await ctx.newPage();
    await ctx.addInitScript(() => { if (!localStorage.getItem('gn_session_v1')) localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Pessoa Teste', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true }, ts: Date.now() })); });
    await pg.goto(O + '/', { waitUntil: 'commit' });
    check('com login feito: a raiz abre a Home', await naHome(pg), pg.url());
    await pg.waitForTimeout(800);
    check('com login feito: não pede senha de novo', await visivel(pg, 'home-screen') && !(await visivel(pg, 'login-screen')));
    check('com login feito: a sessão é a mesma', await pg.evaluate(() => (JSON.parse(localStorage.getItem('gn_session_v1')) || {}).nome) === 'Pessoa Teste');
    await ctx.close();
  }

  // ── 6. "Voltar" do celular não prende na passagem ────────────────────────────
  {
    const ctx = await celular(), pg = await ctx.newPage();
    await pg.goto(O + '/manifest.json'); await pg.evaluate(u => { location.href = u; }, O + '/');
    await naHome(pg); st.paginas = [];
    await pg.evaluate(() => { setTimeout(() => history.back(), 0); }); await pg.waitForTimeout(1500);
    check('o voltar sai para a página de antes, não para a raiz', pg.url() === O + '/manifest.json', [pg.url(), st.paginas]);
    await ctx.close();
  }

  // ── 7. Home faltando no servidor: para e mostra o caminho, sem laço ──────────
  {
    const ctx = await celular(), pg = await ctx.newPage(); st.semHome = true; st.paginas = [];
    await pg.goto(O + '/', { waitUntil: 'commit' }); await pg.waitForTimeout(2000);
    check('Home fora do ar: não fica recarregando', st.paginas.length === 2, st.paginas.length);
    check('Home fora do ar: sobra o botão para tentar', !!(await pg.$('a[href="/gn-home.html"]')));
    st.semHome = false; await ctx.close();
  }

  // ── 8. Sem JavaScript e com o aviso do celular instalado ─────────────────────
  {
    const ctx = await celular({ javaScriptEnabled: false }), pg = await ctx.newPage();
    await pg.goto(O + '/', { waitUntil: 'commit' }); await pg.waitForURL(H, { timeout: 8000 }).catch(() => {});
    check('sem JavaScript também vai para a Home', pg.url() === H, pg.url());
    await ctx.close();
    const c2 = await celular({ serviceWorkers: 'allow' }), p2 = await c2.newPage();
    await p2.goto(H); const sw = await p2.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 10000))]));
    await p2.reload(); const manda = await p2.evaluate(() => !!navigator.serviceWorker.controller);
    await p2.goto(O + '/', { waitUntil: 'commit' });
    check('com o sw.js no comando a raiz abre a Home', sw && manda && await naHome(p2), [sw, manda, p2.url()]);
    await c2.close();
  }

  // ── 9. Os outros apps abrem no lugar deles ───────────────────────────────────
  for (const a of ['/gn-lojas.html', '/gn-caixa.html', '/gn-checklist.html', '/gn-pedidos.html', '/gn-usuarios.html']) {
    const ctx = await celular(), pg = await ctx.newPage();
    await pg.goto(O + a, { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(600);
    check(a + ' não é desviado', new URL(pg.url()).pathname === a, pg.url());
    await ctx.close();
  }

  await browser.close(); srv.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
