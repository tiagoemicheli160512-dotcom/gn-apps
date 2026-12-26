// Usuários (25/12/2026): bloquear pergunta e nunca vale para si mesmo; fechar a janela com
// algo mudado pergunta; sem "Visualização" (nenhum app respeitava); todas as abas dos apps
// têm caixinha; salvar não perde permissão sem campo; muitas senhas erradas (GN429) explica
// o motivo em qualquer app; "Gorjetas Mestra" marcada basta para entrar na Mestra.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_USUARIOS || CAMINHOS.pub('gn-usuarios.html');
const MESTRA = process.env.ARQ_MESTRA || CAMINHOS.pub('gn-comissoes-mestra.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); c ? ok++ : falhou++; };
const US = [
  { id: 1, nome: 'Mestre Um', cargo: 'mestre', loja: 'GERAL', ativo: true, permissoes: {}, senha_alterada_em: '2026-12-01T12:00:00Z' },
  { id: 2, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', ativo: true, permissoes: { checklist: true, estoque: 'admin', dashboard_metas: { BANGU: 1 }, escala_nome: 'ANA' }, senha_alterada_em: '2026-12-01T12:00:00Z' },
  { id: 3, nome: 'ana', cargo: 'caixa', loja: 'CAXIAS', ativo: false, permissoes: {}, senha_alterada_em: '2026-12-01T12:00:00Z' }];

(async () => {
  const b = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const salvou = [], pedidos = []; let login = { s: 200, b: [] };
  const novo = async () => {
    const x = await b.newContext({ viewport: { width: 360, height: 780 } });
    await x.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
    await x.route('**/rest/v1/**', r => {
      const u = r.request().url(), j = (c, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(c) });
      pedidos.push(u);
      if (u.includes('gn_usuarios_publico')) return j(US);
      if (u.includes('rpc/verificar_login')) return j(login.b, login.s);
      if (u.includes('rpc/gn_usuario_salvar')) { const c = r.request().postDataJSON(); salvou.push(c); return j([{ ...US.find(z => z.id === c.p_id), ...c.p_dados }]); }
      return j([]);
    });
    const p = await x.newPage(); p.msgs = []; p.aceita = false; p.erros = [];
    p.on('pageerror', e => p.erros.push(e.message));
    p.on('dialog', d => { p.msgs.push(d.message()); return p.aceita ? d.accept() : d.dismiss(); });
    return p;
  };
  const p = await novo();
  await p.goto('file://' + ARQ);
  await CAMINHOS.esperarApp(p, ['APP_KEYS', 'ABAS_CONFIG'], ['coletarPermissoes', 'iniciarApp']);
  await p.evaluate(() => { localStorage.setItem(window.GN_CRACHA_KEY, JSON.stringify({ token: 't', usuario_id: 1, ts: Date.now() })); usuarioLogado = { id: 1, nome: 'Mestre Um', cargo: 'mestre' }; return iniciarApp(); });
  const card = n => p.locator('.user-card', { has: p.locator('.user-name', { hasText: n }) }).first();
  const lista = await p.locator('#lista-usuarios').innerText();
  check('lista sem o "🔑 —": mostra só a idade da senha', /🔑 senha há \d+ dia/.test(lista) && !/🔑 —/.test(lista), lista.slice(0, 200));

  await card('Ana').getByText('Bloquear').click(); await p.waitForTimeout(150);
  check('Bloquear pergunta, com nome, cargo e loja; "Cancelar" não bloqueia', /Bloquear Ana \(Gerente, BANGU\)/.test(p.msgs[0] || '') && !salvou.length, [p.msgs, salvou]);
  p.aceita = true; await card('Ana').getByText('Bloquear').click(); await p.waitForTimeout(250);
  check('confirmado, bloqueia', salvou.length === 1 && salvou[0].p_id === 2 && salvou[0].p_dados.ativo === false, salvou);
  p.msgs.length = 0; await card('Mestre Um').getByText('Bloquear').click(); await p.waitForTimeout(150);
  check('o mestre não bloqueia a si mesmo', salvou.length === 1 && !p.msgs.length && /si mesmo/.test(await p.locator('#toast').innerText()));
  await p.evaluate(() => { todosUsuarios.find(u => u.id === 2).ativo = true; renderizarUsuarios(); });
  p.aceita = false; await p.locator('.user-card.inactive').getByText('Ativar').click(); await p.waitForTimeout(150);
  check('ativar alguém com o mesmo nome de outro ativo avisa antes', /mesmo assim/.test(p.msgs[0] || '') && salvou.length === 1, p.msgs);

  p.msgs.length = 0; await card('Ana').getByText('Editar').click(); await p.waitForTimeout(200);
  const aberta = () => p.evaluate(() => !document.getElementById('modal-overlay').classList.contains('hidden'));
  await p.mouse.click(4, 4); await p.waitForTimeout(100);
  check('sem mudar nada, tocar fora fecha sem perguntar', !(await aberta()) && !p.msgs.length);
  await card('Ana').getByText('Editar').click(); await p.waitForTimeout(200);
  await p.fill('#modal-nome', 'Ana Maria'); await p.mouse.click(4, 4); await p.waitForTimeout(100);
  check('com algo mudado, tocar fora pergunta e a janela fica com o que foi digitado', (await aberta()) && p.msgs.length === 1 && await p.inputValue('#modal-nome') === 'Ana Maria', p.msgs);
  await p.click('#modal-cancel'); await p.waitForTimeout(100);
  check('Cancelar também pergunta', (await aberta()) && p.msgs.length === 2);
  salvou.length = 0; pedidos.length = 0; await p.click('#modal-save'); await p.waitForTimeout(400);
  const g = (salvou[0] || {}).p_dados || {};
  check('salvar guarda o que não tem campo na tela (estoque e metas)', g.nome === 'Ana Maria' && g.permissoes.estoque === 'admin' && g.permissoes.dashboard_metas && g.permissoes.dashboard_metas.BANGU === 1 && g.permissoes.checklist === true, g);
  check('e não pergunta mais ao banco, sem crachá, se nome e senha existem', !pedidos.some(u => /existe_login_duplicado/.test(u)));

  const t = await p.evaluate(() => { renderizarPermissoes({ caixa: 'view' }); return { view: document.querySelectorAll('#modal-permissoes option[value="view"]').length, caixa: document.getElementById('perm-caixa').value, abas: Object.fromEntries(ABAS_CONFIG.map(a => [a.key, a.abas.map(x => x.id)])) }; });
  check('"Visualização" saiu das opções; quem a tivesse aparece como Acesso, que é o que valia', t.view === 0 && t.caixa === 'true', t);
  const ler = f => fs.readFileSync(CAMINHOS.pub(f), 'utf8');
  const unicos = (s, re) => [...new Set([...s.matchAll(re)].map(m => m[1]))].filter(x => x !== 'guia');
  const reais = {
    checklist: unicos(ler('gn-checklist.html'), /data-sidebar-tab="([a-z0-9-]+)"/g),
    rh: unicos(ler('gn-rh.html'), /class="nav-btn[^"]*" data-tab="([a-z0-9-]+)"/g),
    comissoes: unicos(ler('gn-comissoes.html').match(/const TABS=\[([\s\S]*?)\];/)[1], /id:'([a-z]+)'/g) };
  for (const k of Object.keys(reais)) check(`toda aba do app tem caixinha: ${k} (${reais[k].length})`, reais[k].length > 8 && reais[k].slice().sort().join() === t.abas[k].slice().sort().join(), { app: reais[k], tela: t.abas[k] });

  // Muitas senhas erradas: o banco responde GN429 e a tela diz o motivo.
  login = { s: 400, b: { code: 'GN429', message: 'Muitas senhas erradas para este nome. Espere 7 minuto(s) ou peça uma senha nova ao mestre.' } };
  const q = await novo(); await q.goto('file://' + ARQ); await CAMINHOS.esperarApp(q, ['APP_KEYS'], ['fazerLogin']);
  await q.fill('#login-nome', 'Ana'); await q.fill('#login-senha', 'x'); await q.click('#btn-entrar');
  const av = await q.locator('#gn-limite-login').innerText({ timeout: 4000 }).catch(() => '');
  check('muitas senhas erradas: aviso com o motivo e os minutos', /Espere 7 minuto/.test(av), av);
  await q.locator('#gn-limite-login button').click().catch(() => {});
  check('"Entendi" fecha o aviso', await q.locator('#gn-limite-login').count() === 0);
  login = { s: 400, b: { code: 'P0001', message: 'outra coisa' } };
  await q.fill('#login-senha', 'x'); await q.click('#btn-entrar'); await q.waitForTimeout(300);
  check('outro erro não mostra esse aviso', await q.locator('#gn-limite-login').count() === 0);

  // Mestra: quem tem "Gorjetas Mestra" entra também pelo login dela.
  const entra = async u => {
    login = { s: 200, b: [{ id: 9, nome: 'Z', ...u }] };
    const m = await novo(); await m.goto('file://' + MESTRA); await CAMINHOS.esperarApp(m, ['usuarioAtual'], ['fazerLogin']);
    await m.evaluate(() => { document.getElementById('login-nome').value = 'Z'; document.getElementById('login-senha').value = 'x'; return fazerLogin(); });
    const r = await m.evaluate(() => /restrito/.test(document.getElementById('login-erro').textContent) ? 'barrado' : usuarioAtual); await m.context().close(); return r;
  };
  check('Mestra: supervisor com "Gorjetas Mestra" entra', await entra({ cargo: 'supervisor', loja: 'GERAL', permissoes: { mestra: true, comissoes: true } }) === 'Z');
  check('Mestra: Gorjetas "Admin" continua entrando', await entra({ cargo: 'administrador', loja: 'GERAL', permissoes: { comissoes: 'admin' } }) === 'Z');
  check('Mestra: sem a permissão, barrado', await entra({ cargo: 'supervisor', loja: 'GERAL', permissoes: { mestra: false, comissoes: true } }) === 'barrado');
  check('Mestra: gerente de loja, barrado mesmo marcado', await entra({ cargo: 'gerente', loja: 'BANGU', permissoes: { mestra: true, comissoes: true } }) === 'barrado');
  check('nenhum erro de tela', !p.erros.length && !q.erros.length, [p.erros, q.erros]);
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('FALHOU: a suíte parou no meio → ' + e.message); console.log(`${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
