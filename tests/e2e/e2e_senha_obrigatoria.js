// Troca obrigatória da senha curta depois do prazo (decisão do Tiago, 17/12/2026: "obrigar
// fazer a senha com 6 dígitos"). Prazo: 18/01/2027. A partir de 19/01/2027:
//   • Home (login e sessão guardada) e Lojas (login): quem tem senha curta vê o quadro
//     "Crie uma senha nova", sem "Depois", toda vez (sem o limite de uma por dia).
//   • Senha nova curta ou diferente na confirmação é recusada sem chamar o banco.
//   • Com 6 ou mais, grava por gn_usuario_minha_conta com o crachá, mantendo o nome, e segue.
//   • "Sair" faz o logout (Home) ou não entra (Lojas).
//   • No dia 18/01/2027 ainda é só o aviso com "Depois".
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (nome, cond, extra) => {
  if (cond) { ok++; console.log('  ok   ' + nome); }
  else { falhou++; console.log('  FALHOU ' + nome + (extra !== undefined ? '  →  ' + extra : '')); }
};

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });

  // ── Home ────────────────────────────────────────────────────────────────────────
  const abrirHome = async (quando) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
    await CAMINHOS.fixarRelogio(ctx, quando);
    const req = { minhaConta: [], curta: [] };
    const estado = { senhaCurta: true };
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), url = q.url();
      const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      const corpo = () => JSON.parse(q.postData() || '{}');
      if (/rpc\/verificar_login/.test(url)) return json([{ id: 7, nome: 'Carol', cargo: 'supervisor', loja: 'GERAL', permissoes: {}, senha_alterada_em: new Date().toISOString() }]);
      if (/rpc\/gn_sessao_abrir/.test(url)) return json([{ token: 'cracha-7', id: 7, nome: 'Carol', cargo: 'supervisor', loja: 'GERAL', permissoes: {}, senha_alterada_em: null }]);
      if (/rpc\/gn_minha_senha_curta/.test(url)) { req.curta.push(corpo()); return json(estado.senhaCurta); }
      if (/rpc\/gn_usuario_minha_conta/.test(url)) { const b = corpo(); req.minhaConta.push(b); estado.senhaCurta = false; return json([{ id: 7, nome: b.p_nome }]); }
      return json([]);
    });
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', e => erros.push(String(e)));
    page.on('dialog', d => d.accept().catch(() => {}));
    await page.goto('file://' + HOME);
    await CAMINHOS.esperarApp(page, ['session'], ['gnAvisoSenhaCurta', 'gnTrocaSenhaObrigatoria', 'doLogin', '_bootPrimeiraTela']);
    await page.evaluate(() => { window.showHome = () => {}; });
    return { ctx, page, req, estado, erros };
  };
  const comCracha = (page) => page.evaluate(() => {
    session = { id: 7, nome: 'Carol', cargo: 'supervisor', loja: 'GERAL', permissoes: {}, ts: Date.now() };
    localStorage.setItem('gn_session_v1', JSON.stringify(session));
    localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 'cracha-7', usuario_id: 7, ts: Date.now() }));
    Object.keys(localStorage).filter(k => k.indexOf('gn_senha_curta_aviso_') === 0).forEach(k => localStorage.removeItem(k));
  });
  const preencher = (page, a, b) => page.evaluate(([a, b]) => {
    document.getElementById('gn-senha-obrig-nova').value = a;
    document.getElementById('gn-senha-obrig-conf').value = b;
    document.getElementById('gn-senha-obrig-salvar').click();
  }, [a, b]);
  const erroQuadro = page => page.evaluate(() => (document.getElementById('gn-senha-obrig-err') || {}).textContent || '');

  {
    const { ctx, page, req, estado, erros } = await abrirHome('2027-01-19T09:00:00');
    check('em 19/01/2027 o prazo já venceu', await page.evaluate(() => gnSenhaPrazoVenceu()) === true);

    // 1. Quadro obrigatório pela função
    await comCracha(page);
    await page.evaluate(() => { window.__r = gnAvisoSenhaCurta({ usuarioId: 7, nome: 'Carol', app: 'gn-home', aoTrocar: () => abrirTrocarSenha(false) }); });
    await page.locator('#gn-senha-obrigatoria').waitFor({ timeout: 5000 });
    const txt = (await page.textContent('#gn-senha-obrigatoria')).replace(/\s+/g, ' ');
    check('depois do prazo aparece a troca obrigatória', /Crie uma senha nova/.test(txt), txt);
    check('o quadro diz que o prazo terminou em 18/01/2027', /18\/01\/2027/.test(txt), txt);
    check('não tem "Depois" nem o aviso antigo', (await page.locator('#gn-senha-curta-depois').count()) === 0 && (await page.locator('#gn-senha-curta-aviso').count()) === 0);
    await preencher(page, '12345', '12345');
    check('senha nova com 5 caracteres é recusada', /6 caracteres/.test(await erroQuadro(page)), await erroQuadro(page));
    await preencher(page, 'abc123', 'abc124');
    check('senhas diferentes são recusadas', /não conferem/.test(await erroQuadro(page)), await erroQuadro(page));
    check('e o banco não foi chamado nessas duas', req.minhaConta.length === 0, JSON.stringify(req.minhaConta));
    await preencher(page, 'abc123', 'abc123');
    const r1 = await page.evaluate(() => window.__r);
    check('com 6 caracteres grava pela função do crachá e mantém o nome', req.minhaConta.length === 1 && req.minhaConta[0].p_senha === 'abc123' && req.minhaConta[0].p_nome === 'Carol' && req.minhaConta[0].p_token === 'cracha-7', JSON.stringify(req.minhaConta));
    check('e o quadro fecha', r1 === 'trocou' && (await page.locator('#gn-senha-obrigatoria').count()) === 0, r1);

    // 2. Sem limite de uma vez por dia; com senha boa não mostra nada
    req.curta.length = 0;
    const r2 = await page.evaluate(() => gnAvisoSenhaCurta({ usuarioId: 7, nome: 'Carol' }));
    check('no mesmo dia pergunta ao banco de novo e, com a senha já trocada, não mostra nada', r2 === false && req.curta.length === 1, JSON.stringify([r2, req.curta.length]));

    // 3. "Sair"
    estado.senhaCurta = true;
    await page.evaluate(() => { window.__r = gnAvisoSenhaCurta({ usuarioId: 7, nome: 'Carol' }); });
    await page.locator('#gn-senha-obrigatoria').waitFor({ timeout: 5000 });
    await page.click('#gn-senha-obrig-sair');
    check('"Sair" fecha o quadro e devolve sair', await page.evaluate(() => window.__r) === 'sair' && (await page.locator('#gn-senha-obrigatoria').count()) === 0);

    // 4. Login de quem tem senha curta: quadro obrigatório; "Sair" faz o logout
    await page.evaluate(() => { localStorage.clear(); session = null; });
    estado.senhaCurta = true; req.minhaConta.length = 0;
    await page.evaluate(() => {
      document.getElementById('inp-nome').value = 'Carol';
      document.getElementById('inp-senha').value = '1234';
      window.__login = doLogin();
    });
    await page.locator('#gn-senha-obrigatoria').waitFor({ timeout: 8000 });
    check('login com senha curta depois do prazo cai na troca obrigatória', true);
    await page.click('#gn-senha-obrig-sair');
    await page.waitForTimeout(300);
    check('"Sair" no login desloga', await page.evaluate(() => session === null && !localStorage.getItem('gn_session_v1') && !localStorage.getItem('gn_cracha_v1')));

    // 5. Sessão guardada de quem só tem um app: troca antes de seguir para o app
    await comCracha(page);
    estado.senhaCurta = true; req.minhaConta.length = 0;
    await page.evaluate(() => { window._appUnicoPermitido = () => ({ url: 'gn-caixa.html' }); window.navTo = u => { window.__nav = u; }; window.__nav = null; _bootPrimeiraTela(); });
    await page.locator('#gn-senha-obrigatoria').waitFor({ timeout: 5000 });
    check('quem só tem um app não segue antes de trocar', await page.evaluate(() => window.__nav) === null);
    await preencher(page, 'novaSenha1', 'novaSenha1');
    await page.waitForFunction(() => window.__nav !== null, null, { timeout: 5000 }).catch(() => {});
    check('depois de trocar segue para o app', await page.evaluate(() => window.__nav) === 'gn-caixa.html' && req.minhaConta.length === 1);

    check('sem erro de JavaScript na Home depois do prazo', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // No último dia do prazo ainda é só o aviso
  {
    const { ctx, page, erros } = await abrirHome('2027-01-18T20:00:00');
    check('em 18/01/2027 o prazo ainda não venceu', await page.evaluate(() => gnSenhaPrazoVenceu()) === false);
    await comCracha(page);
    await page.evaluate(() => { window.__r = gnAvisoSenhaCurta({ usuarioId: 7, nome: 'Carol', aoTrocar: () => {} }); });
    await page.locator('#gn-senha-curta-aviso').waitFor({ timeout: 5000 });
    check('no último dia aparece o aviso com "Depois", não a troca obrigatória', (await page.locator('#gn-senha-curta-depois').count()) === 1 && (await page.locator('#gn-senha-obrigatoria').count()) === 0);
    await page.click('#gn-senha-curta-depois');
    check('sem erro de JavaScript no último dia', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ── Lojas ───────────────────────────────────────────────────────────────────────
  const loginLojas = async (acao) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
    await CAMINHOS.fixarRelogio(ctx, '2027-01-19T09:00:00');
    const minhaConta = [];
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = q.url();
      const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/rpc\/verificar_login/.test(u)) return json([{ id: 17, nome: 'Neto', cargo: 'gerente', loja: 'BANGU', permissoes: { lojas: true } }]);
      if (/rpc\/gn_sessao_abrir/.test(u)) return json([{ token: 'cracha-17', id: 17, nome: 'Neto', cargo: 'gerente', loja: 'BANGU', permissoes: { lojas: true }, senha_alterada_em: null }]);
      if (/rpc\/gn_minha_senha_curta/.test(u)) return json(minhaConta.length === 0);
      if (/rpc\/gn_usuario_minha_conta/.test(u)) { const b = JSON.parse(q.postData() || '{}'); minhaConta.push(b); return json([{ id: 17, nome: b.p_nome }]); }
      return json([]);
    });
    const page = await ctx.newPage();
    const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + LOJAS);
    await page.waitForFunction(() => { try { return typeof confirmarLogin === 'function' && !!document.getElementById('loginOverlay'); } catch (e) { return false; } }, null, { timeout: 25000 });
    await page.fill('#loginNome', 'Neto');
    await page.fill('#loginSenha', '1234');
    await page.evaluate(() => { window.__login = confirmarLogin(); });
    await page.locator('#gn-senha-obrigatoria').waitFor({ timeout: 8000 });
    const naTroca = await page.evaluate(() => !!document.getElementById('loginOverlay'));
    if (acao === 'sair') await page.click('#gn-senha-obrig-sair');
    else await preencher(page, 'bangu123', 'bangu123');
    await page.evaluate(() => window.__login);
    await page.waitForTimeout(500);
    const res = await page.evaluate(() => ({
      logado: !!(usuarioAtual && usuarioAtual.nome),
      overlay: !!document.getElementById('loginOverlay'),
      erro: (document.getElementById('loginErro') || {}).textContent || '',
      cracha: localStorage.getItem('gn_cracha_v1'),
    }));
    await ctx.close();
    return Object.assign(res, { naTroca, minhaConta, erros });
  };
  const l1 = await loginLojas('trocar');
  check('Lojas: login com senha curta depois do prazo para na troca, ainda com a tela de login', l1.naTroca === true);
  check('Lojas: trocando com 6 ou mais grava pela função do crachá e entra', l1.minhaConta.length === 1 && l1.minhaConta[0].p_senha === 'bangu123' && l1.minhaConta[0].p_token === 'cracha-17' && l1.logado && !l1.overlay, JSON.stringify(l1));
  const l2 = await loginLojas('sair');
  check('Lojas: "Sair" não entra, limpa o crachá e explica', !l2.logado && l2.overlay && !l2.cracha && /senha nova/.test(l2.erro), JSON.stringify(l2));
  check('sem erro de JavaScript no Lojas', l1.erros.length === 0 && l2.erros.length === 0, l1.erros.concat(l2.erros).join(' | '));

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
