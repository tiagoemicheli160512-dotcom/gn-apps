// Crachá de sessão (permissões do banco, parte 2 — 11/12/2026).
//
// Gravar em gn_usuarios deixou de ser PATCH direto com a chave pública: passa por funções
// do banco que conferem QUEM pede, com um crachá que gn_sessao_abrir dá em troca de nome e
// senha. Esta suíte mede o caminho do crachá nas telas da Home:
//   • quem entrou ANTES disto não tem crachá: a primeira gravação pede a senha uma vez;
//   • cancelar não grava nada; senha errada avisa e pede de novo;
//   • senha certa grava com o crachá e o guarda — a segunda gravação não pede mais;
//   • crachá vencido (erro 28000) é jogado fora e a senha é pedida de novo, uma vez;
//   • crachá de OUTRA pessoa no mesmo aparelho não vale;
//   • Xadrez: confirma a senha ANTES de mover alguém, e move um por vez pelo banco.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || process.env.ARQ || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (nome, cond, extra) => {
  if (cond) { ok++; console.log('  ok   ' + nome); }
  else { falhou++; console.log('  FALHOU ' + nome + (extra !== undefined ? '  →  ' + extra : '')); }
};

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const req = { abrir: [], minhaConta: [], mover: [], patchUsuario: [] };
  let vencerUmaVez = false;     // minha_conta responde 28000 na próxima chamada
  let moverFalhaId = null;      // mover_loja recusa este usuário
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), url = q.url(), m = q.method();
    const json = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    const corpo = () => JSON.parse(q.postData() || '{}');
    if (/rpc\/gn_sessao_abrir/.test(url)) {
      const b = corpo(); req.abrir.push(b);
      if (b.p_senha !== 'certa') return json([]);
      return json([{ token: 'cracha-novo-' + req.abrir.length, id: 7, nome: 'Carol', cargo: 'supervisor', loja: 'GERAL', permissoes: {}, senha_alterada_em: null }]);
    }
    if (/rpc\/gn_usuario_minha_conta/.test(url)) {
      const b = corpo(); req.minhaConta.push(b);
      if (vencerUmaVez) { vencerUmaVez = false; return json({ code: '28000', message: 'Sessão expirada — entre de novo no app.' }, 400); }
      return json([{ id: 7, nome: b.p_nome }]);
    }
    if (/rpc\/gn_usuario_mover_loja/.test(url)) {
      const b = corpo(); req.mover.push(b);
      if (b.p_usuario_id === moverFalhaId) return json({ code: '42501', message: 'Só mestre ou supervisor movem pessoas entre lojas.' }, 403);
      return json(true);
    }
    if (/gn_usuarios\?/.test(url) && m === 'PATCH') { req.patchUsuario.push(corpo()); return r.fulfill({ status: 204, body: '' }); }
    return json([]);
  });

  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  const dialogos = [];
  page.on('dialog', d => { dialogos.push(d.message()); d.accept().catch(() => {}); });
  await page.goto('file://' + HOME);
  await CAMINHOS.esperarApp(page, ['session', '_xadrezMovs', '_senhaForcada'], ['salvarTrocarSenha', '_xadrezValidar', 'gnRpcCracha']);

  // A tela inicial depois de salvar não é o que se mede aqui (e puxaria o app inteiro).
  await page.evaluate(() => { window.showHome = () => {}; });
  const zerar = () => { req.abrir.length = 0; req.minhaConta.length = 0; req.mover.length = 0; req.patchUsuario.length = 0; dialogos.length = 0; };
  const entrarSemCracha = () => page.evaluate(() => {
    localStorage.removeItem('gn_cracha_v1');
    session = { id: 7, nome: 'Carol', cargo: 'supervisor', loja: 'GERAL', permissoes: {}, ts: Date.now() };
  });
  const modal = () => page.locator('#gn-cracha-senha');
  const cracha = () => page.evaluate(() => JSON.parse(localStorage.getItem('gn_cracha_v1') || 'null'));
  const trocarNome = async (nome) => {
    await page.evaluate((nome) => {
      abrirTrocarSenha(false);
      document.getElementById('ts-nome').value = nome;
      document.getElementById('ts-senha').value = '';
      document.getElementById('ts-conf').value = '';
      window.__salvando = salvarTrocarSenha();
    }, nome);
  };
  const fim = () => page.evaluate(() => window.__salvando);

  // ── 1. Sessão antiga, sem crachá: pede a senha, e cancelar não grava nada ─────────
  await entrarSemCracha(); zerar();
  await trocarNome('Carol B');
  await modal().waitFor({ timeout: 5000 });
  check('sessão sem crachá: a gravação pede a senha num quadro próprio', await modal().isVisible());
  check('o quadro diz de quem é a senha', /Carol/.test(await modal().textContent()));
  check('o campo da senha é de senha (não mostra o que se digita)',
    (await page.getAttribute('#gn-cracha-input', 'type')) === 'password');
  await page.click('#gn-cracha-cancelar');
  await fim();
  check('cancelar não chama função nenhuma do banco', req.abrir.length === 0 && req.minhaConta.length === 0,
    JSON.stringify(req));
  check('e a tela diz que nada foi salvo',
    /nada foi salvo/.test(await page.textContent('#ts-err')), await page.textContent('#ts-err'));
  check('o quadro some depois de cancelar', (await modal().count()) === 0);

  // ── 2. Senha errada avisa e pede de novo; a certa grava com o crachá ───────────────
  zerar();
  await trocarNome('Carol B');
  await modal().waitFor({ timeout: 5000 });
  await page.fill('#gn-cracha-input', 'errada');
  await page.click('#gn-cracha-ok');
  await page.waitForFunction(() => /incorreta/.test((document.getElementById('gn-cracha-aviso') || {}).textContent || ''), null, { timeout: 5000 });
  check('senha errada: avisa e pede de novo, sem gravar', req.minhaConta.length === 0 && req.abrir.length === 1);
  await page.fill('#gn-cracha-input', 'certa');
  await page.press('#gn-cracha-input', 'Enter');
  await fim();
  check('senha certa abre o crachá com o nome de quem está logado',
    req.abrir.length === 2 && req.abrir[1].p_nome === 'Carol', JSON.stringify(req.abrir));
  check('e grava pela função do banco, com o crachá',
    req.minhaConta.length === 1 && req.minhaConta[0].p_token === 'cracha-novo-2' && req.minhaConta[0].p_nome === 'Carol B',
    JSON.stringify(req.minhaConta));
  check('trocar só o nome manda a senha vazia (o banco mantém a atual)',
    req.minhaConta.length === 1 && req.minhaConta[0].p_senha === null, JSON.stringify(req.minhaConta));
  const c1 = await cracha();
  check('o crachá fica guardado neste aparelho para quem é o dono', !!c1 && c1.usuario_id === 7 && c1.token === 'cracha-novo-2', JSON.stringify(c1));
  check('o nome novo vale na sessão', (await page.evaluate(() => session.nome)) === 'Carol B');

  // ── 3. Segunda gravação: não pede a senha de novo ──────────────────────────────────
  zerar();
  await trocarNome('Carol C');
  await fim();
  check('com crachá guardado, grava direto, sem pedir senha',
    req.abrir.length === 0 && req.minhaConta.length === 1 && req.minhaConta[0].p_token === 'cracha-novo-2',
    JSON.stringify(req));

  // ── 4. Crachá vencido: joga fora, pede a senha uma vez e grava ─────────────────────
  zerar(); vencerUmaVez = true;
  await trocarNome('Carol D');
  await modal().waitFor({ timeout: 5000 });
  check('crachá vencido: o banco recusa e o app pede a senha de novo', req.minhaConta.length === 1);
  await page.fill('#gn-cracha-input', 'certa');
  await page.click('#gn-cracha-ok');
  await fim();
  check('e grava na segunda tentativa, com o crachá novo',
    req.minhaConta.length === 2 && req.minhaConta[1].p_token === 'cracha-novo-1', JSON.stringify(req.minhaConta));
  check('sem pedir a senha uma terceira vez', req.abrir.length === 1, JSON.stringify(req.abrir));

  // ── 5. Crachá de outra pessoa neste aparelho não vale ──────────────────────────────
  zerar();
  await page.evaluate(() => localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 'cracha-de-outro', usuario_id: 99, ts: Date.now() })));
  await trocarNome('Carol E');
  await modal().waitFor({ timeout: 5000 });
  check('crachá guardado de outra pessoa é ignorado: pede a senha de quem está logado', await modal().isVisible());
  await page.click('#gn-cracha-cancelar');
  await fim();
  check('e o crachá do outro nunca é usado', req.minhaConta.every(b => b.p_token !== 'cracha-de-outro'), JSON.stringify(req.minhaConta));

  // ── 6. Xadrez: senha antes de mover, um por vez, só o que deu certo sai da lista ───
  await page.evaluate(() => {
    window.renderDashboard = () => {};
    window._salvarXadrezPendente = async () => {};
    window._loadFeriasGerencia = async () => {};
  });
  const movs = [
    { usuarioId: 11, nome: 'Ana', cargoOriginal: 'gerente', lojaOrigem: 'BANGU', lojaDestino: 'CAXIAS' },
    { usuarioId: 12, nome: 'Bia', cargoOriginal: 'gerente', lojaOrigem: 'CAXIAS', lojaDestino: 'BANGU' },
  ];
  await entrarSemCracha(); zerar();
  await page.evaluate((movs) => { _xadrezMovs = JSON.parse(JSON.stringify(movs)); window.__xadrez = _xadrezValidar(); }, movs);
  await modal().waitFor({ timeout: 5000 });
  await page.click('#gn-cracha-cancelar');
  await page.evaluate(() => window.__xadrez);
  check('Xadrez sem senha confirmada: ninguém é movido', req.mover.length === 0 && req.patchUsuario.length === 0, JSON.stringify(req));
  check('e a pessoa fica sabendo', dialogos.some(d => /ninguém foi movido/.test(d)), JSON.stringify(dialogos));
  check('as movimentações continuam na lista para tentar de novo', (await page.evaluate(() => _xadrezMovs.length)) === 2);

  zerar(); moverFalhaId = 12;
  await page.evaluate(() => localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 'cracha-7', usuario_id: 7, ts: Date.now() })));
  await page.evaluate(() => _xadrezValidar());
  check('com crachá, move cada pessoa pela função do banco',
    req.mover.length === 2 && req.mover.every(b => b.p_token === 'cracha-7')
      && req.mover[0].p_usuario_id === 11 && req.mover[0].p_loja === 'CAXIAS', JSON.stringify(req.mover));
  check('a recusa do banco para uma pessoa aparece com o nome dela', dialogos.some(d => /Bia/.test(d)), JSON.stringify(dialogos));
  const resta = await page.evaluate(() => _xadrezMovs.map(m => m.usuarioId));
  check('só quem não foi movido fica na lista', resta.length === 1 && resta[0] === 12, JSON.stringify(resta));

  check('nenhuma gravação direta na tabela de usuários em toda a suíte', req.patchUsuario.length === 0);
  check('sem erro de JavaScript na página', erros.length === 0, erros.join(' | '));

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
