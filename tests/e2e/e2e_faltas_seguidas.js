// 🚷 3 faltas seguidas (27/12/2026, gn-painel-faltas.js): Painel e Página Inicial da loja.
// Dados inventados. Contraprova: ARQ_HOME de antes não tem o módulo e falha no 1º passo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const N = { P: 'PRESENTE', F: 'FALTA', '-': 'FOLGA', A: 'ATESTADO', n: 'NÃO TRABALHADO', S: 'SUSPENSÃO', b: 'BANCO DE HORAS' };
const d = t => t.split('').map(c => N[c]);
const f = (nome, dias, o) => Object.assign({ nome, setor: 'Cozinha', tipo: 'CLT / MENSALISTA', dias: d(dias) }, o);
// Semana 49 = 14 a 20/12; 50 = 21 a 27/12. Hoje = domingo 27/12, 25/12 com a loja fechada.
const BANGU = { 49: { funcs: [f('Ana <b>X</b>', 'PPPPPFF'), f('Beto', 'PPPPPPP'), f('Caio', 'FFFPPPP'), f('Duda', 'PPPPPFF'), f('Edu velho', 'FFFFFFF'), f('Saiu', 'FFFFFFF')] },
  50: { funcs: [f('Ana <b>X</b>', '-F-PFFP'.replace('P', 'F')), f('Beto', 'PPPFFFP'), f('Caio', 'PPPPPPP'), f('Duda', 'FFAPPPP'), f('Edu', 'F--FF-F', { _nomesAnteriores: ['Edu velho'] }), f('Hora', 'PPPPFFF', { tipo: 'HORISTA' }), f('Arq', 'FFFFFFF', { arquivado: true })] } };
const CAXIAS = { 50: { funcs: [f('Gil', 'PPFFPPP')] } };

(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [], gravou = []; let fora = false;
  async function abrir(sess, larg) {
    const x = await b.newContext({ viewport: { width: larg || 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-27T15:00:00-03:00');
    await x.addInitScript(s => { try { localStorage.setItem('gn_session_v1', s); localStorage.removeItem('gn_painel_modo'); } catch (e) {} }, JSON.stringify(Object.assign({ id: 1, nome: 'Teste', permissoes: {}, ts: Date.parse('2026-12-27T17:00:00Z') }, sess)));
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await x.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()), json = (j, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(j) });
      if (r.request().method() !== 'GET' && /gn_comissoes/.test(u)) gravou.push(u);
      if (/gn_lojas_fechadas/.test(u)) return json([{ data: '2026-12-25', loja_slug: '*' }]);
      if (/gn_comissoes\?loja=eq\./.test(u)) return fora ? json({ message: 'fora' }, 500) : json(/eq\.BANGU/.test(u) ? [{ loja: 'BANGU', all_data: BANGU, rev: 1 }] : /eq\.CAXIAS/.test(u) ? [{ loja: 'CAXIAS', all_data: CAXIAS, rev: 1 }] : []);
      return json([]);
    });
    const p = await x.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + HOME);
    await p.waitForFunction(() => { try { return typeof _homeMarcar === 'function' && LOJAS_LISTA.length > 0 && COMISSOES_CAL.length > 0; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.waitForTimeout(1200);
    await p.addStyleTag({ content: '[id*="trava"],[id^="gate-"],[id*="overlay"],[id*="acesso"],body > [role="dialog"],#gn-cartao{display:none!important}' });
    return p;
  }
  const p = await abrir({ cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } });
  if (!await p.evaluate(() => !!window.gnPainelFaltas)) { check('existe o módulo das faltas seguidas', false); console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(1); }

  // 1) a conta
  const conta = (ad, hoje, o) => p.evaluate(({ ad, hoje, o }) => gnPainelFaltas.calcular([{ loja: 'BANGU', all_data: ad }], hoje, [o.k || 'BANGU'], () => 'BANGU', COMISSOES_CAL, i => (o.fech || []).includes(i)).flatMap(l => l.pessoas.map(q => [q.nome, q.n, q.de, q.ate].join('|'))), { ad, hoje, o: o || {} });
  const F = { fech: ['2026-12-25'] };
  const um = async (dias, hoje, o, ant) => (await conta(Object.assign({ 50: { funcs: [f('Z', dias)] } }, ant), hoje || '2026-12-27', o)).join();
  check('3 faltas avisam; 2 não', await um('PPPPFFF') === 'Z|3|2026-12-25|2026-12-27' && await um('PPPPPFF') === '');
  check('hoje ainda PRESENTE não derruba o aviso (a loja pode não ter mexido)', await um('PPPFFFP') === 'Z|3|2026-12-24|2026-12-26');
  check('voltou ontem: sai', await um('PFFFFPP') === '');
  check('folga, não trabalhado e banco de horas não somam nem interrompem', await um('F-FnFbP') === 'Z|3|2026-12-21|2026-12-25');
  check('atestado e suspensão encerram', await um('FFAFFPP') === '' && await um('FFFFSPP') === '' && await um('FFFFFAP') === '');
  check('loja fechada não conta como falta', await um('PPPPFFF', null, F) === '' && await um('PPPFFFF', null, F) === 'Z|3|2026-12-24|2026-12-27');
  check('atravessa a semana', await um('FF-----', '2026-12-23', {}, { 49: { funcs: [f('Z', 'PPPPPPF')] } }) === 'Z|3|2026-12-20|2026-12-22');
  check('última falta há mais de 7 dias não conta', await um('-------', '2026-12-27', {}, { 49: { funcs: [f('Z', 'FFFF---')] } }) === '');
  check('semana nova sem escala salva: usa a anterior', (await conta({ 50: { funcs: [f('Z', 'PPPPFFF')] } }, '2026-12-28')).join() === 'Z|3|2026-12-25|2026-12-27');
  check('vira o ano sem perder a conta', (await conta({ 51: { funcs: [f('Z', 'PPFFFFF')] }, 52: { funcs: [f('Z', 'FPPPPPP')] } }, '2027-01-05')).join() === 'Z|6|2026-12-30|2027-01-04');
  check('Maglia fora', (await conta(BANGU, '2026-12-27', { k: 'MAGLIA' })).length === 0);
  const real = await conta(BANGU, '2026-12-27', F);
  check('nome novo soma com o antigo; horista, arquivado, quem saiu e quem voltou ficam fora', real.map(t => t.split('|').slice(0, 2).join(':')).join() === 'Edu:10,Ana <b>X</b>:5', real);

  // 2) Painel
  const montar = () => p.evaluate(({ B, C }) => {
    session = { id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    const fat = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i; });
    _dashFat = fat; _dashFatPrev = fat; _dashTab = 'fat'; _dashPer = 'sem'; _dashMetaDe = () => 75000; _dashChk = new Set(LOJAS_LISTA); _dashAlertasUrgentes = [];
    _dashManut = {}; _dashManutCrit = 0; _dashPendenciasEssenciais = {}; _dashSem10Per = {}; _dashCancelPer = {}; _carnesBuscarSemana = () => Promise.resolve({ erro: true }); _buildVendaFaltaCard = () => '';
    window.gnPainelCancel = null; window.gnPainelRecados = null;
    _dashComissoesAll = [{ loja: 'BANGU', all_data: B }, { loja: 'CAXIAS', all_data: C }]; renderDashboard();
  }, { B: BANGU, C: CAXIAS });
  await montar(); await p.waitForTimeout(200);
  const linha = () => p.evaluate(() => { const a = [...document.querySelectorAll('.vg .vg-av')].find(x => /faltas seguidas/.test(x.textContent)); return a ? a.querySelector('.t').textContent + '¦' + a.querySelector('.d').textContent : ''; });
  const l1 = await linha();
  check('uma linha no Painel, a maior sequência primeiro', /^2 pessoas com 3 faltas seguidas ou mais¦Edu \(.*, 10\) · Ana <b>X<\/b> \(.*, 5\)$/.test(l1), l1);
  await p.evaluate(() => { [...document.querySelectorAll('.vg .vg-av')].find(x => /faltas seguidas/.test(x.textContent)).click(); window._abriu = ''; window.open = u => { window._abriu = decodeURIComponent(u); }; });
  const t = await p.evaluate(() => { const e = document.getElementById('_vgf-tela'); return e && { n: e.querySelectorAll('.pe').length, g: e.querySelectorAll('.n.g').length, b: !!e.querySelector('.q b'), t: e.innerText }; });
  check('o toque abre a lista; 7+ pede conferência com o RH; nome não vira HTML', t && t.n === 2 && t.g === 1 && !t.b && /Confira com o RH/.test(t.t), t);
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); check('cabe em ' + w + ' px', await p.evaluate(() => { const c = document.querySelector('#_vgf-tela .cx'); return c.scrollWidth <= c.clientWidth; })); }
  await p.click('#_vgf-tela [data-zap]');
  const zap = await p.evaluate(() => window._abriu);
  check('Perguntar à loja: texto pronto com nome, dias e datas', /Edu: 10 faltas, de 14\/12 a 27\/12/.test(zap) && /atestado/.test(zap), zap);
  await p.click('#_vgf-tela [data-ok]'); await p.waitForTimeout(200);
  check('Já estou cuidando: fecha e tira a linha', await p.evaluate(() => !document.getElementById('_vgf-tela')) && (await linha()) === '');
  await p.evaluate(() => { const v = JSON.parse(localStorage.gn_painel_faltas_visto); Object.keys(v).forEach(k => { if (/edu/.test(k)) v[k] = 7; }); localStorage.gn_painel_faltas_visto = JSON.stringify(v); renderDashboard(); });
  check('volta com mais 3 faltas, só aquela pessoa', /: 10 faltas seguidas¦Edu/.test(await linha()), await linha());
  await p.evaluate(() => { localStorage.removeItem('gn_painel_faltas_visto'); const g = gnPainelFaltas.aviso; gnPainelFaltas.aviso = () => { throw new Error('x'); }; renderDashboard(); gnPainelFaltas.aviso = g; });
  check('erro no aviso não derruba o Painel', await p.evaluate(() => !!document.querySelector('.vg')));
  await p.context().close();

  // 3) Página Inicial da loja
  const g = await abrir({ cargo: 'gerente', loja: 'BANGU' });
  await g.waitForSelector('[data-home-item="faltas-seguidas-home-card"]', { state: 'attached' }).catch(() => {});
  const h = await g.evaluate(() => { const i = document.querySelector('[data-home-item="faltas-seguidas-home-card"]'), c = document.getElementById('faltas-seguidas-home-card'); return { l: i && i.querySelector('.home-acao-row').textContent, c: c.innerText || c.textContent, b: !!c.querySelector('div b') && /<b>X/.test(c.textContent), a: (c.querySelector('a') || {}).getAttribute && c.querySelector('a').getAttribute('href') }; });
  check('gerente vê a linha em "Precisa de você hoje"', h.l && /2 pessoas com faltas seguidas/.test(h.l) && /Edu \(10\)/.test(h.l), h);
  check('o card diz o que fazer e leva à escala', /Fale com a pessoa/.test(h.c) && /atestado/.test(h.c) && h.b && h.a === 'gn-checklist.html?tab=dados', h);
  if (process.env.GN_FOTO) { await g.click('[data-home-item="faltas-seguidas-home-card"] .home-acao-row > div'); await g.locator('#home-sec-acao').screenshot({ path: process.env.GN_FOTO }); }
  const ver = o => g.evaluate(async o => { if (o.ml) masterLoja = o.ml; await gnPainelFaltas.home(o.m !== false, o.s, !!o.ml); const r = document.getElementById('faltas-seguidas-home-card').textContent; masterLoja = null; return r; }, o);
  check('sub-gerente vê; loja sem ninguém não mostra nada', (await ver({ s: { cargo: 'sub_gerente', loja: 'BANGU' } })) !== '' && (await ver({ s: { cargo: 'gerente', loja: 'CAXIAS' } })) === '');
  check('mestre olhando a loja vê', /Edu/.test(await ver({ s: { cargo: 'mestre', loja: 'GERAL' }, ml: 'BANGU' })));
  check('estoquista, caixa, Maglia, GERAL e cards desligados: nada', !(await ver({ s: { cargo: 'estoquista', loja: 'BANGU' } })) && !(await ver({ s: { cargo: 'caixa', loja: 'BANGU' } })) && !(await ver({ s: { cargo: 'gerente', loja: 'MAGLIA' } })) && !(await ver({ s: { cargo: 'gerente', loja: 'GERAL' } })) && !(await ver({ s: { cargo: 'gerente', loja: 'BANGU' }, m: false })));
  fora = true; await g.waitForTimeout(100);
  check('banco fora: não aparece e não quebra', !(await ver({ s: { cargo: 'gerente', loja: 'BANGU' } })));
  check('nada é gravado na escala', gravou.length === 0, gravou);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
