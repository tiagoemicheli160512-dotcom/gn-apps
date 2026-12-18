// Senha com pelo menos 6 caracteres (pedido do Tiago, 17/12/2026).
//   • Home › Trocar login e senha: senha nova curta é recusada na tela, sem chamar o banco;
//     com 6 ou mais, grava pela função do crachá.
//   • Aviso para quem já tem senha curta: aparece quando o banco diz que é curta, com o prazo;
//     "Trocar agora" abre a troca; no mesmo dia não aparece de novo; sem crachá no aparelho
//     não pergunta nada; com senha boa não mostra nada.
//   • Login de quem tem senha curta continua entrando e vê o aviso.
//   • App Usuários: o mestre não consegue salvar uma senha curta.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const USU = process.env.ARQ_USU || CAMINHOS.pub('gn-usuarios.html');
let ok = 0, falhou = 0;
const check = (nome, cond, extra) => {
  if (cond) { ok++; console.log('  ok   ' + nome); }
  else { falhou++; console.log('  FALHOU ' + nome + (extra !== undefined ? '  →  ' + extra : '')); }
};

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });

  // ── Home ────────────────────────────────────────────────────────────────────────
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const req = { minhaConta: [], curta: [], abrir: [] };
  let senhaCurta = true;
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), url = q.url();
    const json = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    const corpo = () => JSON.parse(q.postData() || '{}');
    if (/rpc\/verificar_login/.test(url)) return json([{ id: 7, nome: 'Carol', cargo: 'supervisor', loja: 'GERAL', permissoes: {}, senha_alterada_em: new Date().toISOString() }]);
    if (/rpc\/gn_sessao_abrir/.test(url)) { req.abrir.push(corpo()); return json([{ token: 'cracha-7', id: 7, nome: 'Carol', cargo: 'supervisor', loja: 'GERAL', permissoes: {}, senha_alterada_em: null }]); }
    if (/rpc\/gn_minha_senha_curta/.test(url)) { req.curta.push(corpo()); return json(senhaCurta); }
    if (/rpc\/gn_usuario_minha_conta/.test(url)) { const b = corpo(); req.minhaConta.push(b); return json([{ id: 7, nome: b.p_nome }]); }
    return json([]);
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.goto('file://' + HOME);
  await CAMINHOS.esperarApp(page, ['session', '_senhaForcada'], ['salvarTrocarSenha', 'gnAvisoSenhaCurta', 'doLogin']);
  await page.evaluate(() => { window.showHome = () => {}; });
  const aviso = () => page.locator('#gn-senha-curta-aviso');
  const zerar = () => { req.minhaConta.length = 0; req.curta.length = 0; req.abrir.length = 0; };
  const entrarComCracha = () => page.evaluate(() => {
    session = { id: 7, nome: 'Carol', cargo: 'supervisor', loja: 'GERAL', permissoes: {}, ts: Date.now() };
    localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 'cracha-7', usuario_id: 7, ts: Date.now() }));
    Object.keys(localStorage).filter(k => k.indexOf('gn_senha_curta_aviso_') === 0).forEach(k => localStorage.removeItem(k));
  });

  // 1. Trocar senha: curta é recusada na tela
  await entrarComCracha(); zerar();
  const trocar = (s) => page.evaluate((s) => {
    abrirTrocarSenha(false);
    document.getElementById('ts-nome').value = 'Carol';
    document.getElementById('ts-senha').value = s;
    document.getElementById('ts-conf').value = s;
    return salvarTrocarSenha();
  }, s);
  await trocar('12345');
  check('senha nova com 5 caracteres é recusada na tela', /6 caracteres/.test(await page.textContent('#ts-err')), await page.textContent('#ts-err'));
  check('e o banco nem é chamado', req.minhaConta.length === 0, JSON.stringify(req.minhaConta));
  await trocar('123456');
  check('com 6 caracteres grava pela função do crachá', req.minhaConta.length === 1 && req.minhaConta[0].p_senha === '123456' && req.minhaConta[0].p_token === 'cracha-7', JSON.stringify(req.minhaConta));
  check('o campo da senha diz o mínimo', /mínimo 6/.test(await page.getAttribute('#ts-senha', 'placeholder')));
  await page.evaluate(() => { try { fecharTrocarSenha(); } catch (e) {} document.getElementById('senha-overlay').classList.remove('open'); });

  // 2. Aviso para senha curta
  await entrarComCracha(); zerar(); senhaCurta = true;
  await page.evaluate(() => { window.__aviso = gnAvisoSenhaCurta({ usuarioId: 7, nome: 'Carol', aoTrocar: () => abrirTrocarSenha(false) }); });
  await aviso().waitFor({ timeout: 5000 });
  const txtAviso = (await aviso().textContent()).replace(/\s+/g, ' ');
  check('quem tem senha curta vê o aviso', true);
  check('o aviso diz o prazo de 18/01/2027', /18\/01\/2027/.test(txtAviso), txtAviso);
  check('a pergunta ao banco usa o crachá do aparelho', req.curta.length === 1 && req.curta[0].p_token === 'cracha-7', JSON.stringify(req.curta));
  await page.click('#gn-senha-curta-trocar');
  await page.evaluate(() => window.__aviso);
  check('"Trocar agora" abre a troca de senha', await page.evaluate(() => document.getElementById('senha-overlay').classList.contains('open')));
  check('e o aviso sai da frente', (await aviso().count()) === 0);
  await page.evaluate(() => document.getElementById('senha-overlay').classList.remove('open'));
  zerar();
  const deNovo = await page.evaluate(() => gnAvisoSenhaCurta({ usuarioId: 7, nome: 'Carol', aoTrocar: () => {} }));
  check('no mesmo dia o aviso não aparece de novo, nem pergunta ao banco', deNovo === false && req.curta.length === 0, JSON.stringify(req.curta));

  await entrarComCracha(); zerar(); senhaCurta = false;
  const semAviso = await page.evaluate(() => gnAvisoSenhaCurta({ usuarioId: 7, nome: 'Carol', aoTrocar: () => {} }));
  check('com senha boa não mostra nada', semAviso === false && (await aviso().count()) === 0 && req.curta.length === 1);

  await page.evaluate(() => { localStorage.removeItem('gn_cracha_v1'); Object.keys(localStorage).filter(k => k.indexOf('gn_senha_curta_aviso_') === 0).forEach(k => localStorage.removeItem(k)); });
  zerar(); senhaCurta = true;
  const semCracha = await page.evaluate(() => gnAvisoSenhaCurta({ usuarioId: 7, nome: 'Carol', aoTrocar: () => {} }));
  check('sem crachá no aparelho não pergunta nada e não pede senha', semCracha === false && req.curta.length === 0 && (await page.locator('#gn-cracha-senha').count()) === 0);

  // 3. Login de quem tem senha curta: entra e vê o aviso
  await page.evaluate(() => { localStorage.clear(); session = null; });
  zerar(); senhaCurta = true;
  await page.evaluate(() => {
    document.getElementById('inp-nome').value = 'Carol';
    document.getElementById('inp-senha').value = '1234';
    window.__login = doLogin();
  });
  await aviso().waitFor({ timeout: 8000 });
  check('login com senha curta continua entrando', await page.evaluate(() => !!(session && session.id === 7)));
  check('e mostra o aviso logo depois', (await aviso().count()) === 1);
  await page.click('#gn-senha-curta-depois');
  check('"Depois" fecha o aviso', (await aviso().count()) === 0);

  check('sem erro de JavaScript na Home', erros.length === 0, erros.join(' | '));
  await ctx.close();

  // ── App Usuários: o mestre não salva senha curta ──────────────────────────────────
  const ctx2 = await browser.newContext({ viewport: { width: 900, height: 1000 } });
  const salvos = [];
  await ctx2.route('**/rest/v1/**', async r => {
    const q = r.request(), url = q.url();
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/verificar_login/.test(url)) return json([{ id: 38, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }]);
    if (/rpc\/gn_sessao_abrir/.test(url)) return json([{ token: 'cracha-38', id: 38, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true }, senha_alterada_em: null }]);
    if (/rpc\/existe_login_duplicado/.test(url)) return json(false);
    if (/rpc\/gn_minha_senha_curta/.test(url)) return json(false);
    if (/rpc\/gn_usuario_salvar/.test(url)) { const b = JSON.parse(q.postData() || '{}'); salvos.push(b); return json([Object.assign({ id: b.p_id || 99 }, b.p_dados)]); }
    if (/gn_usuarios_publico/.test(url)) return json([{ id: 2, nome: 'Marquinhos', cargo: 'gerente', loja: 'CAXIAS', ativo: true, permissoes: { lojas: true } }]);
    return json([]);
  });
  const p2 = await ctx2.newPage();
  const erros2 = [];
  p2.on('pageerror', e => erros2.push(String(e)));
  await p2.goto('file://' + USU);
  await p2.waitForFunction(() => typeof fazerLogin === 'function', null, { timeout: 25000 });
  await p2.evaluate(() => {
    document.getElementById('login-nome').value = 'Tiago';
    document.getElementById('login-senha').value = 'x';
    fazerLogin();
  });
  await p2.waitForTimeout(900);
  await p2.evaluate(() => abrirEdicao(2));
  await p2.waitForTimeout(600);
  await p2.evaluate(() => { document.getElementById('modal-senha').value = '123'; document.getElementById('modal-save').click(); });
  await p2.waitForTimeout(600);
  const errUsu = await p2.evaluate(() => (document.getElementById('modal-err') || {}).textContent || '');
  check('app Usuários: senha nova com 3 caracteres é recusada', /6 caracteres/.test(errUsu), errUsu);
  check('e nada é gravado', salvos.length === 0, JSON.stringify(salvos));
  await p2.evaluate(() => { document.getElementById('modal-senha').value = 'abc123'; document.getElementById('modal-save').click(); });
  await p2.waitForTimeout(900);
  check('com 6 caracteres grava normalmente', salvos.length === 1 && salvos[0].p_dados.senha === 'abc123', JSON.stringify(salvos));
  check('sem erro de JavaScript no app Usuários', erros2.length === 0, erros2.join(' | '));

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
