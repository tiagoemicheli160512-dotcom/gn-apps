// 🧪 Testar travas (24/12/2026): o mestre vê o app como o gerente vê, com dados reais e SEM gravar nada.
// "Seria interessante ter algo que eu pudesse testar, quando fosse algo de travas, pois eu não consigo ver."
// O que mais importa aqui: nenhuma gravação sai do aparelho e nada fica no localStorage do mestre.
const fs = require('fs');
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
if (!fs.existsSync(CAMINHOS.pub('gn-testar-travas.html'))) { console.log('FALHOU: a tela de teste não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }
const SB_LIB = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css' };
const srv = require('http').createServer((q, r) => {
  const nome = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '').replace(/\.\./g, '');
  if (nome === 'sem-protecao.html') { r.writeHead(200, { 'Content-Type': TIPO.html }); return r.end('<!doctype html><p>oi'); }
  fs.readFile(CAMINHOS.pub(nome), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPO[nome.split('.').pop()] || 'application/octet-stream' }); r.end(b); });
});
const D = { '.': 'PRESENTE', F: 'FOLGA' };
const pes = (nome, setor, sexo, dias) => ({ nome, setor, sexo, tipo: 'CLT / MENSALISTA', ferias_ini: '', ferias_fim: '', admissao: '2024-01-01', dias: [...dias].map(x => D[x]), horario_dias: [...dias].map(x => x === '.' ? { entrada: '10:00', saida: '18:20' } : { entrada: '', saida: '' }), turnos: Array(7).fill(null) });
const EQ = () => [pes('Gerson GER', 'Gerente', 'M', '.F....F'), pes('Sonia SUB', 'Sub Gerente', 'F', '..F.F..'), pes('Joana SALAO', 'Salão', 'F', '..FF...'), pes('Paula SALAO', 'Salão', 'F', '.F.F...'), pes('Caio COZ', 'Cozinha', 'M', '.FF....'), pes('Davi COZ', 'Cozinha', 'M', 'F.F....')];
const AD = {}; [48, 49, 50, 51].forEach(k => { AD[k] = { brutos: Array(7).fill(0), funcs: EQ(), dist: 'SIM', vDist: 0, saldoSaida: 0, motivo: '' }; });
const LEITURA_RPC = /rpc\/(gn_nf_tokens|gn_caixa_bandeiras_dif|gn_cartoes_ativos|gn_custo_merc|gn_efeito_notas|gn_efeito_travas|gn_entrega_devolvidas|gn_entrega_falta_regra|gn_entrega_forn_nota|gn_entrega_nao_chegou|gn_entrega_preco_ref|gn_lojas_leve|gn_estoque_entradas_lojas|gn_estoque_minimo_dados|gn_nf_notas_faltando|gn_nf_semana|gn_nf_semana_notas|gn_nf_semana_notas_situacao|gn_venda_dias|gn_venda_inicio|gn_venda_mensal)(\?|$)/;

(async () => {
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); const RAIZ = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const saiu = [], erros = []; let testando = false, usuarios = [], pedidoSemana = null;
  async function novo(cargo, larg) {
    const ctx = await browser.newContext({ viewport: { width: larg || 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-24T10:00:00-03:00');
    await ctx.addInitScript(c => { try { if (window.parent === window && !localStorage.getItem('gn_session_v1')) { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 5, nome: 'Dono', cargo: c, loja: 'GERAL', permissoes: { master: c === 'mestre' }, ts: Date.now() })); localStorage.setItem('marca', 'minha'); } } catch (e) {} }, cargo);
    await ctx.route('**/cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }) : r.abort());
    await ctx.route('**/*.supabase.co/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (testando && m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS' && !LEITURA_RPC.test(u)) saiu.push(m + ' ' + u);
      if (/gn_lojas_status/.test(u)) return json([{ loja_slug: 'campo_grande', ativa: false, desde: '2026-12-10' }]);
      if (/gn_comissoes\?loja=eq\./.test(u)) {
        if (/folgas_conf/.test(u)) return json([{ folgas_conf: null }]);
        if (/all_data->/.test(u)) { const o = {}; (u.match(/all_data->"?(\d+)"?/g) || []).forEach(x => { const k = x.match(/\d+/)[0]; o[k] = AD[k] || null; }); return json([o]); }
        return json([{ all_data: AD, rev: 5 }]);
      }
      if (/gn_usuarios_publico\?ativo=/.test(u)) return json(usuarios);
      if (pedidoSemana && /\/gn_lojas\?/.test(u)) return json([{ loja: 'BANGU', all_data: { pedidoAll: pedidoSemana } }]);
      if (/pgrst\.object/.test(String(q.headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
      return json([]);
    });
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(page.url().split('/').pop() + ': ' + String(e.message || e)));
    page.on('dialog', d => { page._aviso = d.message(); d.accept().catch(() => {}); });
    return { ctx, page };
  }
  const quadro = async p => { const h = await p.waitForSelector('#quadro iframe'); return h.contentFrame(); };
  const texto = f => f.evaluate(() => { const e = document.getElementById('gn-folgas-bloqueio'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  const esperaTela = f => f.waitForSelector('#gn-folgas-bloqueio', { timeout: 20000 }).catch(() => null);

  // ── 1) Quem abre ────────────────────────────────────────────────────────────
  for (const c of ['gerente', 'supervisor']) { const x = await novo(c); await x.page.goto(RAIZ + 'gn-testar-travas.html'); check(c + ' não abre a tela de teste', await x.page.isVisible('#fora') && !(await x.page.isVisible('#ficha'))); await x.ctx.close(); }

  // ── 2) O trecho em todos os apps, antes de qualquer script ──────────────────
  const apps = fs.readdirSync(CAMINHOS.pub('')).filter(f => /^gn-.*\.html$/.test(f) && f !== 'gn-testar-travas.html');
  const sem = apps.filter(f => { const h = fs.readFileSync(CAMINHOS.pub(f), 'utf8'), i = h.search(/<script/i); return h.slice(i, i + 200).indexOf("window.name==='gn-teste'") < 0 || h.slice(i, i + 200).indexOf('__gnTeste.iniciar(window)') < 0; });
  check('os ' + apps.length + ' apps têm a proteção como 1º script', apps.length === 13 && sem.length === 0, sem);

  // ── 3) A ficha ──────────────────────────────────────────────────────────────
  const A = await novo('mestre'), p = A.page;
  await p.goto(RAIZ + 'gn-testar-travas.html?loja=Itaquera'); await p.waitForTimeout(800);
  let v = await p.evaluate(() => ({ loja: loja.value, lojas: [...loja.options].map(o => o.text), quando: [...quando.children].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')), quem: [...quem.options].map(o => o.text), sel: quem.options[quem.selectedIndex].text }));
  check('abre na loja pedida, sem Maglia nem inativa', v.loja === 'ITAQUERA' && v.lojas.length === 10 && !v.lojas.includes('Maglia') && !v.lojas.includes('Campo Grande'), v.lojas);
  check('sugere o próximo domingo de manhã', v.quando[0] === 'Domingo 27/12, 9h*' && v.quando[1] === 'Domingo 03/01, 9h', v.quando);
  check('mostra a gerência da Escala, avisa quem folga no dia e escolhe quem trabalha', v.quem.join('|') === 'Gerson GER (gerente) · folga neste dia|Sonia SUB (sub)' && v.sel === 'Sonia SUB (sub)', v);
  for (const l of [320, 360, 412]) { await p.setViewportSize({ width: l, height: 800 }); check('cabe em ' + l + ' px', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  await p.setViewportSize({ width: 390, height: 844 });
  const antes = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

  // ── 4) 27/12: só avisa ──────────────────────────────────────────────────────
  testando = true;
  await p.selectOption('#app', 'gn-pedidos.html'); await p.click('#ir'); let f = await quadro(p); await esperaTela(f);
  let t = await texto(f); check('27/12 no Pedidos: aparece com "Deixar para depois"', /28\/12 a 03\/01/.test(t) && /Deixar para depois/.test(t), t);
  check('dentro do quadro é o gerente, no dia escolhido', await f.evaluate(() => { const s = JSON.parse(localStorage.gn_session_v1); return s.cargo === 'sub_gerente' && s.loja === 'ITAQUERA' && new Date().getDate() === 27 && new Date().getHours() === 9 && new Date() instanceof Date && new Date(2026, 0, 5).getDate() === 5; }));
  await p.click('#sair'); check('Sair fecha o quadro', !(await p.isVisible('#palco')) && !(await p.$('#quadro iframe')));

  // ── 5) 03/01: trava, confirma, e anda entre os apps ─────────────────────────
  await p.evaluate(() => quando.children[1].click()); await p.waitForTimeout(500); await p.selectOption('#quem', { label: 'Gerson GER (gerente) · folga neste dia' });
  await p.selectOption('#quem', { index: 1 }); await p.click('#ir'); f = await quadro(p); await esperaTela(f);
  t = await texto(f); check('03/01 no Pedidos: travado, sem "depois"', /Conferir as folgas agora/.test(t) && !/Deixar para depois/.test(t), t);
  await f.evaluate(() => document.querySelector('[data-a="ir"]').click()); await p.waitForTimeout(1500); f = await quadro(p); await esperaTela(f); await p.waitForTimeout(500);
  t = await texto(f); check('o botão leva pro Check-list, ainda em teste, com as trocas', /Troca obrigatória/.test(t) && /Tirar a folga de/.test(t) && await f.evaluate(() => window.__gnTesteLigado && /gn-checklist/.test(location.pathname)), t);
  await f.evaluate(() => { let b; while ((b = document.querySelector('[data-a="trocar"]'))) b.click(); document.querySelector('[data-a="senha"]').click(); });
  await f.fill('#gnfd-nome', 'Sonia'); await f.fill('#gnfd-senha', 'qualquer'); await f.evaluate(() => document.querySelector('[data-a="gravar"]').click()); await p.waitForTimeout(1500);
  t = await texto(f); check('confirma com qualquer senha', /Folgas confirmadas/.test(t), t);
  check('a faixa diz que segurou a gravação', /gravaç(ão|ões) segurada/.test(await p.textContent('#f2')), await p.textContent('#f2'));
  await f.evaluate(() => { location.href = 'gn-pedidos.html'; }); await p.waitForTimeout(4000); f = await quadro(p);
  check('depois de confirmar, o Pedidos abre livre no mesmo teste', !(await texto(f)) && await f.evaluate(() => window.__gnTesteLigado === true));
  await p.click('#zerar'); f = await quadro(p); await esperaTela(f); check('Recomeçar volta a travar', /Conferir as folgas agora/.test(await texto(f)));
  await f.evaluate(() => document.querySelector('[data-a="sup"]').click()); await f.fill('#gnfd-snome', 'supervisor'); await f.fill('#gnfd-ssenha', 'x'); await f.evaluate(() => document.querySelector('[data-a="supok"]').click()); await p.waitForTimeout(800);
  check('liberação da supervisão também dá pra testar', !(await texto(f)));

  // ── 6) Nada sai, por nenhum caminho ─────────────────────────────────────────
  const r = await f.evaluate(async () => {
    const U = 'https://ncxttwvpafajnilpjbol.supabase.co', out = [];
    for (const [m, u] of [['POST', '/rest/v1/x'], ['PATCH', '/rest/v1/x?id=eq.1'], ['PUT', '/rest/v1/x'], ['DELETE', '/rest/v1/x?id=eq.1'], ['POST', '/rest/v1/rpc/gn_nota_gravar'], ['GET', '/rest/v1/rpc/gn_nota_gravar'], ['POST', '/storage/v1/object/fotos/a.jpg'], ['POST', '/functions/v1/z'], ['patch', '/rest/v1/y']]) { const q = await fetch(U + u, { method: m, body: /GET/.test(m) ? undefined : '{"a":1}' }); out.push(q.ok); }
    out.push((await fetch(new Request(U + '/rest/v1/pedido', { method: 'POST', body: '{}' }))).ok);
    const rep = await (await fetch(U + '/rest/v1/x', { method: 'POST', headers: { Prefer: 'return=representation' }, body: '{"nome":"a"}' })).json(); out.push(rep.length === 1 && rep[0].nome === 'a' && !!rep[0].id);
    const c = window.supabase && supabase.createClient(U, 'k'); if (c) { const { data, error } = await c.from('x').insert([{ nome: 'b' }]).select().single(); out.push(!error && data.nome === 'b'); const d = await c.from('x').delete().eq('id', 1); out.push(!d.error); }
    let xhr = false; try { new XMLHttpRequest(); } catch (e) { xhr = true; } out.push(xhr); out.push(navigator.sendBeacon(U + '/rest/v1/x', '1')); out.push(window.open('https://wa.me/1') === null);
    localStorage.setItem('do_teste', '1'); localStorage.outro = '2'; sessionStorage.setItem('do_teste', '1'); out.push(localStorage.length === Object.keys(localStorage).length && localStorage.getItem('outro') === '2' && localStorage.getItem('nada') === null && 'outro' in localStorage && localStorage.key(0) !== null);
    delete localStorage.outro; out.push(localStorage.getItem('outro') === null); return out;
  });
  check('gravações por fetch, Request, supabase-js, foto e função respondem sem sair', r.length === 18 && r.every(Boolean), r);
  await p.click('#sair');

  // ── 7) Todos os apps abrem em teste ─────────────────────────────────────────
  for (const app of await p.evaluate(() => [...document.querySelectorAll('#app option')].map(o => o.value))) {
    const n0 = erros.length; await p.selectOption('#app', app); await p.click('#ir'); await p.waitForTimeout(3500); f = await quadro(p);
    // O Manutenção tem login só dele (também fora do teste): qualquer senha serve.
    if (/manutencao/.test(app)) { await f.fill('#ln-user', 'Gerente'); await f.fill('#ln-pass', 'qualquer'); await f.evaluate(() => doLogin()); await p.waitForTimeout(700); }
    const s = await f.evaluate(() => ({ senha: [...document.querySelectorAll('input[type=password]')].filter(e => e.getClientRects().length && !e.closest('[id^=gn-],[id^=gnfd]')).length, lig: window.__gnTesteLigado, tam: document.body ? document.body.innerText.length : 0, local: !!localStorage.getItem('marca'), dia: new Date().getDate() })).catch(e => String(e));
    check(app + ' passa da tela de login', s.senha === 0, s);
    check(app + ' abre em teste, protegido e sem erro', s.lig === true && s.tam > 20 && !s.local && s.dia === 3 && erros.length === n0, [s, erros.slice(n0)]); await p.click('#sair');
  }
  // Página sem a proteção é fechada.
  await p.selectOption('#app', 'gn-pedidos.html'); await p.click('#ir'); await p.waitForTimeout(1500); f = await quadro(p); await f.evaluate(() => { location.href = 'sem-protecao.html'; }); await p.waitForTimeout(1200);
  check('tela sem a proteção é fechada na hora', !(await p.$('#quadro iframe')) && /não faz parte do teste/.test(p._aviso || ''), p._aviso);

  // ── 7b) O acesso é o da pessoa, e a contagem da semana dá pra ver no Lojas ──────────
  usuarios = [{ permissoes: { lojas: true, checklist: true, caixa: true, avaliacoes: true, comissoes: false, master: true, escala_nome: 'gerson  ger' } }];
  const itens = {}; for (let i = 1; i <= 230; i++) itens[i] = { cx: 2, _contado: true };
  pedidoSemana = { 'BANGU|2026-12-28': itens };
  const B = await novo('mestre', 360), q = B.page; saiu.length = 0;
  await q.goto(RAIZ + 'gn-testar-travas.html?loja=Bangu'); await q.waitForTimeout(800);
  await q.evaluate(() => quando.children[3].click()); await q.fill('#dh', '2026-12-28T15:00'); await q.dispatchEvent('#dh', 'change'); await q.waitForTimeout(500);
  await q.selectOption('#quem', { index: 0 }); await q.selectOption('#app', 'gn-comissoes.html'); await q.click('#ir'); await q.waitForTimeout(600);
  check('app que a pessoa não usa abre, e a faixa avisa', /Fora do teste, esta pessoa não entra/.test(await q.textContent('#f2')), await q.textContent('#f2')); await q.click('#sair');
  await q.selectOption('#app', 'gn-lojas.html'); await q.click('#ir'); f = await quadro(q);
  for (let i = 0; i < 90; i++) {   // a contagem da loja pode vir só na 2ª puxada do Lojas (20 s)
    if (await f.evaluate(() => { try { return !!usuarioAtual && Object.keys(pedidoAll['BANGU|2026-12-28'] || {}).length > 100 && !!window.gnContagemHora; } catch (e) { return false; } }).catch(() => false)) break;
    await q.waitForTimeout(300);
  }
  const L = await f.evaluate(() => { const p = JSON.parse(localStorage.gn_session_v1).permissoes; return { login: !!document.getElementById('loginOverlay'), cargo: (usuarioAtual || {}).cargo, loja, lojas: p.lojas, master: p.master, nome: p.escala_nome }; });
  check('Lojas entra direto como a gerência da loja', !L.login && L.cargo === 'gerente' && L.loja === 'BANGU' && L.lojas === true && L.nome === 'Gerson GER', L);
  check('nunca com acesso de mestre', L.master === undefined, L);
  await f.evaluate(() => { _envioSemana = { urgencia_em: '2026-12-28T11:00:00Z' }; _urgPendente = false; tab = 'pedido'; render(); document.querySelector('button[onclick="_abrirPreviaConfirmar(\'final\')"]').click(); });
  check('na segunda, o Finalizar mostra a pergunta da hora', await f.waitForSelector('#gnHoraContagem', { timeout: 5000 }).then(() => true, () => false));
  await f.evaluate(() => { document.querySelector('[data-h-hora]').value = '09:15'; document.querySelector('[data-h-ok]').click(); }); await q.waitForTimeout(600);
  check('dá pra responder', /hoje, às 09:15/.test(await f.evaluate(() => document.getElementById('gnHoraContagem').innerText)));
  await f.evaluate(() => [...document.querySelectorAll('#_pedidoPreviaModal button')].pop().click()); await q.waitForTimeout(2500);
  check('responder e finalizar no teste não grava nada no banco', saiu.length === 0 && /gravaç(ão|ões) segurada/.test(await q.textContent('#f2')), saiu.slice(0, 5));
  await q.click('#sair'); await B.ctx.close(); usuarios = []; pedidoSemana = null;
  testando = false;
  check('NENHUMA gravação saiu do aparelho', saiu.length === 0, saiu.slice(0, 5));
  const depois = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  const semCache = s => JSON.stringify(JSON.parse(s).filter(x => x[0] !== 'gn_lojas_status_v1'));
  check('o aparelho do mestre ficou igual (sessão, travas, cópias)', semCache(antes) === semCache(depois), depois.slice(0, 500));

  // ── 8) Fora do teste, tudo de sempre ────────────────────────────────────────
  await p.goto(RAIZ + 'gn-pedidos.html'); await p.waitForTimeout(1500);
  check('fora do teste: localStorage, relógio e fetch nativos', await p.evaluate(() => window.__gnTesteLigado === undefined && Object.prototype.toString.call(localStorage) === '[object Storage]' && localStorage.getItem('marca') === 'minha' && /native code/.test(Function.prototype.toString.call(XMLHttpRequest))));
  await A.ctx.close();
  check('nenhum erro de página', erros.length === 0, erros.slice(0, 6));
  await browser.close(); srv.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: suíte morreu → ' + e.stack); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); });
