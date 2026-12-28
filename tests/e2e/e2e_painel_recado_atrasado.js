// Painel › Visão geral — RECADO SEM CONFIRMAR há mais de 2 dias (23/12/2026,
// gn-painel-recados.js). Pedido do Tiago: "uma linha no Painel com as lojas que têm recado sem
// confirmar há mais de 2 dias". Cobra:
//  - a conta pura: 48 h, só gerência destinatária, quem entrou depois do recado não deve, leitura
//    conta por nome, recado encerrado e loja inativa de fora;
//  - o retrato real de 23/12/2026: Caxias falta só Marquinhos (9), Rancho Alessandra (3), Bangu
//    Carol (1) — Renata e Kelvin confirmaram; caixa e estoquista não entram;
//  - entra NO LUGAR de "N alertas urgentes em aberto" (cada assunto uma vez), que volta sem atraso;
//  - o toque abre a lista; sem as leituras não acusa ninguém; uma busca só; texto não vira HTML;
//  - cabe em 320 e 390 px; nada é gravado.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };
const AGORA = '2026-12-23T18:00:00Z';
const G = ['gerente', 'sub_gerente'];
const AL = [
  ...[['1302', '2026-12-06T00:51:00Z', '🧾 *NOTAS FISCAIS — CAXIAS*\n\nRenata, Marquinhos e Kelvin'], ['1306', '2026-12-06T19:23:00Z', 'Compra de flocão'], ['1319', '2026-12-12T18:22:00Z', 'Trava de nota'], ['1327', '2026-12-18T01:23:00Z', 'Escala'],
    ['1344', '2026-12-18T14:47:00Z', 'Horários <b>do Natal</b>'], ['1347', '2026-12-18T18:57:00Z', 'Manutenção'], ['1360', '2026-12-19T13:55:00Z', 'Entregas e notas'], ['1374', '2026-12-19T21:19:00Z', 'Contagem regressiva'], ['1384', '2026-12-21T00:10:00Z', 'Regras de 21/12']].map(x => ({ id: +x[0], loja: 'CAXIAS', criado_em: x[1], motivo: x[2], cargos: G })),
  ...[['1359', '2026-12-19T13:55:00Z'], ['1371', '2026-12-19T21:19:00Z'], ['1381', '2026-12-21T00:10:00Z']].map(x => ({ id: +x[0], loja: 'RANCHO', criado_em: x[1], motivo: 'Entregas', cargos: G })),
  { id: 1379, loja: 'BANGU', criado_em: '2026-12-21T00:10:00Z', motivo: 'Regras de 21/12', cargos: G },
  { id: 1125, loja: 'PEDREIRA', criado_em: '2026-11-23T01:08:00Z', motivo: 'Trio', cargos: ['gerente', 'sub_gerente', 'caixa'] },
  { id: 1268, loja: 'CAMPO GRANDE', criado_em: '2026-12-01T14:45:00Z', motivo: 'Ciclo novo', cargos: G }];
const LE = [].concat(...AL.filter(a => a.loja === 'CAXIAS').map(a => ['Renata', 'Kelvin'].map(u => ({ alerta_id: a.id, usuario: u }))),
  [1359, 1371, 1381].map(i => ({ alerta_id: i, usuario: 'Danielly' })), [{ alerta_id: 1379, usuario: 'Taynara' }, { alerta_id: 1379, usuario: 'Fernando' }, { alerta_id: 1125, usuario: 'Vitória' }, { alerta_id: 1125, usuario: 'Marlon' }]);
const u = (nome, loja, cargo, em) => ({ nome, loja, cargo, criado_em: em || '2026-06-24T10:00:00Z' });
const US = [u('Renata', 'CAXIAS', 'gerente'), u('Marquinhos', 'CAXIAS', 'gerente'), u('Kelvin', 'CAXIAS', 'sub_gerente'), u('Danielly', 'RANCHO', 'sub_gerente'), u('Alessandra', 'RANCHO', 'sub_gerente'),
  u('Fernando', 'BANGU', 'gerente'), u('Carol', 'BANGU', 'sub_gerente'), u('Taynara', 'BANGU', 'sub_gerente'), u('Vitória', 'PEDREIRA', 'gerente'), u('Marlon', 'PEDREIRA', 'sub_gerente')];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, AGORA);
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_painel_modo'); } catch (e) {} });
  let R = { al: [], us: US, le: LE, leFalha: false }, buscas = [], gravou = [];
  await ctx.route('**/rest/v1/**', r => {
    const url = decodeURIComponent(r.request().url()); let b = [], st = 200;
    if (r.request().method() !== 'GET' && !/gn_erros|gn_log/.test(url)) gravou.push(url.slice(0, 120));
    if (/gn_alertas_urgentes\?resolvido=eq\.false&criado_em=gte/.test(url)) { buscas.push(url); b = R.al; }
    else if (/gn_usuarios_publico\?ativo=eq\.true&cargo=in\.\(gerente,sub_gerente\)/.test(url)) b = R.us;
    else if (/gn_alertas_leitura\?alerta_id=in/.test(url)) { if (R.leFalha) st = 500; else b = R.le; }
    return r.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(b) });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', '_dashChk'], ['renderDashboard', '_painelGeralBloco', '_vgIr']);
      await page.waitForFunction(() => !!window.gnPainelRecados, null, { timeout: 4000 }); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou (ou falta a linha de recados)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const espera = ms => page.waitForTimeout(ms || 120);

  // 1) a conta
  const p = await page.evaluate(({ AGORA }) => {
    const C = window.gnPainelRecados.calcular, ag = new Date(AGORA).getTime(), h = n => new Date(ag - n * 3600e3).toISOString();
    const us = [{ nome: 'Ana', loja: 'X', cargo: 'gerente', criado_em: h(9999) }, { nome: 'Zé', loja: 'X', cargo: 'caixa', criado_em: h(9999) }];
    const um = (o, le, extra) => C([Object.assign({ id: 1, loja: 'X', criado_em: h(50), motivo: 'm', cargos: null }, o)], le || [], us.concat(extra || []), ag, ['X']);
    return { sim: um({}).length, h47: um({ criado_em: h(47) }).length, h48: um({ criado_em: h(48) }).length, leu: um({}, [{ alerta_id: 1, usuario: 'Ana' }]).length, leuOutro: um({}, [{ alerta_id: 2, usuario: 'Ana' }]).length,
      soCaixa: um({ cargos: ['caixa'] }).length, resolvido: um({ resolvido: true }).length, outraLoja: um({ loja: 'Y' }).length,
      novo: JSON.stringify(um({}, [{ alerta_id: 1, usuario: 'Ana' }], [{ nome: 'Nova', loja: 'X', cargo: 'gerente', criado_em: h(10) }])), quem: um({})[0].quem.map(q => q.nome).join(), semTexto: um({ motivo: null })[0].recados[0].titulo, vazio: C(null, null, null, ag, null).length };
  }, { AGORA });
  check('mais de 48 h avisa; 48 h ou menos, não', p.sim === 1 && p.h47 === 0 && p.h48 === 0, p);
  check('quem confirmou sai; a confirmação de outro recado não vale', p.leu === 0 && p.leuOutro === 1, p);
  check('só a gerência conta: o caixa não aparece, nem sozinho', p.quem === 'Ana' && p.soCaixa === 0, p);
  check('recado encerrado e loja fora da lista não entram; quem chegou depois não deve', p.resolvido === 0 && p.outraLoja === 0 && p.novo === '[]', p);
  check('sem texto e sem dados não quebram', p.semTexto === 'Recado sem texto' && p.vazio === 0, p);

  // 2) no Painel
  const montar = () => page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    LOJAS_LISTA = LOJAS_LISTA.filter(k => k !== 'CAMPO GRANDE');   // inativa desde 10/12
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    const fat = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i * 1000; });
    _dashFat = fat; _dashFatPrev = fat; _dashTab = 'fat'; _dashPer = 'sem'; _dashMetaDe = () => 75000; _dashChk = new Set(LOJAS_LISTA);
    _dashAlertasUrgentes = [{ id: 1384, loja: 'CAXIAS', motivo: 'Regras', resolvido: false, criado_em: '2026-12-21T00:10:00Z' }, { id: 1379, loja: 'BANGU', motivo: 'Regras', resolvido: false, criado_em: '2026-12-21T00:10:00Z' }];
    _dashManut = {}; _dashManutCrit = 0; _dashPendenciasEssenciais = {}; _dashSem10Per = {}; _dashCancelPer = {}; _carnesBuscarSemana = () => Promise.resolve({ erro: true }); _buildVendaFaltaCard = () => '';
    window.gnPainelRecados._zerar(); renderDashboard();
  });
  const avisos = () => page.evaluate(() => [...document.querySelectorAll('.vg .vg-av')].map(a => ({ t: a.querySelector('.t').innerText.trim(), d: a.querySelector('.d').innerText.trim() })));
  await montar(); await espera(300);
  let a = await avisos();
  check('sem recado atrasado, a linha dos alertas fica (o mesmo recado para 2 lojas conta 1)', a.length === 1 && /^1 alerta urgente em aberto$/.test(a[0].t), a);
  R.al = AL; buscas = [];
  await montar(); await espera(350);
  a = await avisos();
  check('com atraso, uma linha só, no lugar dos alertas em aberto', a.length === 1 && a[0].t === 'Recado sem confirmar há mais de 2 dias em 3 lojas', a);
  check('diz a loja e quem falta, como no banco em 23/12', a[0].d === 'Falta: Caxias, Marquinhos (9) · Rancho, Alessandra (3) · Bangu, Carol (1)' || /Caxias, Marquinhos \(9\) · .*Alessandra \(3\) · Bangu, Carol \(1\)$/.test(a[0].d), a);
  check('quem confirmou não é citado', !/Renata|Kelvin|Danielly|Taynara/.test(a[0].d), a);
  check('busca de 60 dias até 48 h atrás', buscas.length === 1 && /criado_em=gte\.2026-10-24T18:00/.test(buscas[0]) && /criado_em=lt\.2026-12-21T18:00/.test(buscas[0]), buscas);
  await page.evaluate(() => { for (let i = 0; i < 5; i++) renderDashboard(); }); await espera(120);
  check('redesenhar não repete a busca', buscas.length === 1, buscas.length);
  if (process.env.GN_FOTO) await page.screenshot({ path: process.env.GN_FOTO + '-painel.png' });

  // 3) a lista
  await page.click('.vg .vg-av'); await espera(150);
  const t = await page.evaluate(() => { const x = document.getElementById('_vgr-tela'); return x && { k: [...x.querySelectorAll('.lj')].map(l => l.dataset.loja).join(), n: [...x.querySelectorAll('.lj')].map(l => l.querySelectorAll('.rc').length).join(), txt: x.innerText, b: !!x.querySelector('.rc b') }; });
  check('o toque abre a lista por loja, com cada recado', t && t.k === 'CAXIAS,RANCHO,BANGU' && t.n === '9,3,1', t);
  check('título limpo, sem os asteriscos do WhatsApp, e com a data', t && /🧾 NOTAS FISCAIS — CAXIAS/.test(t.txt) && !/\*/.test(t.txt) && /mandado em/.test(t.txt), t && t.txt.slice(0, 400));
  check('texto do recado não vira HTML', t && !t.b && /<b>do Natal<\/b>/.test(t.txt));
  for (const w of [320, 390]) { await page.setViewportSize({ width: w, height: 800 }); await espera(80);
    const s = await page.evaluate(() => { const c = document.querySelector('#_vgr-tela .cx'); return { l: c.scrollWidth - c.clientWidth, d: document.documentElement.scrollWidth - innerWidth }; });
    check('cabe em ' + w + ' px', s.l <= 0 && s.d <= 0, s); }
  if (process.env.GN_FOTO) await page.screenshot({ path: process.env.GN_FOTO + '-lista.png' });
  await page.click('#_vgr-tela [data-alertas]'); await espera(400);
  check('"Abrir os alertas urgentes" fecha a lista e vai para o aba a aba', await page.evaluate(() => !document.getElementById('_vgr-tela') && localStorage.getItem('gn_painel_modo') === 'abas'));

  // 4) falhas
  await page.evaluate(() => localStorage.setItem('gn_painel_modo', 'geral'));
  R.leFalha = true; await montar(); await espera(350);
  a = await avisos();
  check('sem conseguir ler as confirmações, não acusa ninguém: volta a linha de antes', a.length === 1 && /alerta urgente em aberto/.test(a[0].t), a);
  await page.evaluate(() => { const f = window.gnPainelRecados.aviso; window.gnPainelRecados.aviso = () => { throw new Error('teste'); }; renderDashboard(); window.gnPainelRecados.aviso = f; });
  check('erro nesta linha não derruba a visão geral', (await avisos()).length === 1);
  check('nenhuma gravação', gravou.length === 0, gravou);
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
