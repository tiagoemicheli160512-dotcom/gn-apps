// 🎵 Agenda de bandas do fim de semana (28/12/2026, gn-painel-bandas.js): aviso no Painel, de quinta a domingo, das lojas
// sem banda cadastrada no dia em que costumam ter. Contraprova: ARQ_HOME de antes não tem o módulo e falha no 1º passo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const mais = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const SAB = '2027-01-09', DOM = '2027-01-10', QUI = '2027-01-07';
// Costume: slug em todos os sábados e domingos das 8 semanas; Guarulhos só domingo.
const passado = (chave, dias, semanas) => dias.flatMap(d => (semanas || [1, 2, 3, 4, 5, 6, 7, 8]).map(s => ({ loja: chave, data: mais(d, -7 * s) })));

(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [], gravou = [], urls = []; let agenda = [], fora = false, fech = [];
  async function abrir(dia, larg) {
    const x = await b.newContext({ viewport: { width: larg || 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, dia + 'T15:00:00-03:00');
    await x.addInitScript(s => { try { localStorage.setItem('gn_session_v1', s); localStorage.removeItem('gn_painel_modo'); } catch (e) {} }, JSON.stringify({ id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true }, ts: Date.parse(dia + 'T17:00:00Z') }));
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await x.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()), json = (j, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(j) });
      if (/gn_trios_agenda/.test(u)) { if (r.request().method() !== 'GET') gravou.push(u); if (/select=loja,data&order=data\.asc,id/.test(u)) { urls.push(u); return fora ? json({}, 500) : json(agenda); } }
      if (/gn_lojas_fechadas/.test(u)) return json(fech);
      return json([]);
    });
    const p = await x.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + HOME);
    await p.waitForFunction(() => { try { return typeof renderDashboard === 'function' && LOJAS_LISTA.length > 0; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.waitForTimeout(1000);
    await p.addStyleTag({ content: '[id*="trava"],[id^="gate-"],[id*="overlay"],[id*="acesso"],body > [role="dialog"],#gn-cartao{display:none!important}' });
    return p;
  }
  const montar = p => p.evaluate(() => {
    session = { id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    const fat = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i; });
    _dashFat = fat; _dashFatPrev = fat; _dashTab = 'fat'; _dashPer = 'sem'; _dashMetaDe = () => 75000; _dashChk = new Set(LOJAS_LISTA); _dashAlertasUrgentes = [];
    _dashManut = {}; _dashManutCrit = 0; _dashPendenciasEssenciais = {}; _dashSem10Per = {}; _dashCancelPer = {}; _carnesBuscarSemana = () => Promise.resolve({ erro: true }); _buildVendaFaltaCard = () => '';
    window.gnPainelCancel = null; window.gnPainelRecados = null; _dashComissoesAll = []; renderDashboard();
  });
  const linha = p => p.evaluate(() => { const a = [...document.querySelectorAll('.vg .vg-av')].find(x => /sem banda cadastrada/.test(x.textContent)); return a ? a.querySelector('.t').textContent + '¦' + a.querySelector('.d').textContent : ''; });

  agenda = [...passado('bangu', [SAB, DOM]), ...passado('caxias', [SAB, DOM]), { loja: 'caxias', data: SAB }, { loja: 'caxias', data: DOM }, ...passado('guarulhos', [DOM]), ...passado('nova_iguacu', [SAB, DOM]), { loja: 'nova_iguacu', data: SAB }];
  let p = await abrir(QUI);
  if (!await p.evaluate(() => !!window.gnPainelBandas)) { check('existe o módulo da agenda de bandas', false); console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(1); }
  // 1) a conta
  const conta = (rows, hoje, lojas, fe) => p.evaluate(({ rows, hoje, lojas, fe }) => gnPainelBandas.calcular(rows, hoje, lojas, (d, k) => (fe || []).includes(d)).map(l => l.k + ':' + l.dias.join('+')).join(), { rows, hoje, lojas: lojas || ['BANGU'], fe });
  const B = passado('BANGU', [SAB, DOM]);
  check('quinta: cobra sábado e domingo', await conta(B, QUI) === `BANGU:${SAB}+${DOM}`, await conta(B, QUI));
  check('segunda, terça e quarta: nada', !(await conta(B, '2027-01-04')) && !(await conta(B, '2027-01-05')) && !(await conta(B, '2027-01-06')));
  check('domingo: só o próprio domingo', await conta(B, DOM) === `BANGU:${DOM}`);
  check('com banda no sábado: cobra só o domingo', await conta([...B, { loja: 'BANGU', data: SAB }], QUI) === `BANGU:${DOM}`);
  check('dia em que a loja não costuma ter: não cobra', await conta(passado('BANGU', [DOM]), QUI) === `BANGU:${DOM}`);
  check('costume = 4 das últimas 8; 3 não', await conta(passado('BANGU', [DOM], [1, 3, 5, 8]), QUI) === `BANGU:${DOM}` && !(await conta(passado('BANGU', [DOM], [1, 3, 5]), QUI)));
  check('loja fechada no dia e Maglia: fora', await conta(B, QUI, null, [SAB]) === `BANGU:${DOM}` && !(await conta(passado('MAGLIA', [SAB, DOM]), QUI, ['MAGLIA'])));
  check('vira o ano: quinta 31/12 cobra 02 e 03/01', await conta(passado('BANGU', ['2027-01-02', '2027-01-03']), '2026-12-31') === 'BANGU:2027-01-02+2027-01-03');
  // 2) Painel
  await montar(p); await p.waitForTimeout(700); let l = await linha(p);
  check('uma linha no Painel, com quantas, os dias e quais', /^3 lojas sem banda cadastrada¦sáb 09\/01 e dom 10\/01 · /.test(l) && /Bangu/i.test(l) && /Guarulhos/i.test(l) && !/Caxias/i.test(l), l);
  check('diz por que importa', /o Caixa não pede o cover/.test(l));
  check('busca só as 8 semanas e uma vez', urls.length === 1 && /data=gte\.2026-11-12/.test(urls[0]) && /data=lte\.2027-01-10/.test(urls[0]), urls);
  await p.evaluate(() => { window._abriu = ''; window.open = u => { window._abriu = decodeURIComponent(u); }; [...document.querySelectorAll('.vg .vg-av')].find(x => /sem banda/.test(x.textContent)).click(); });
  const t = await p.evaluate(() => { const e = document.getElementById('_vgb-tela'); return e && [...e.querySelectorAll('.lj')].map(x => x.querySelector('.q').innerText.replace(/\n/g, ' ')); });
  check('o toque abre a lista com os dias de cada loja', t && t.length === 3 && t.some(x => /Guarulhos dom 10\/01$/i.test(x)) && t.some(x => /Bangu sáb 09\/01 e dom 10\/01$/i.test(x)), t);
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); check('cabe em ' + w + ' px', await p.evaluate(() => { const c = document.querySelector('#_vgb-tela .cx'); return c.scrollWidth <= c.clientWidth; })); }
  if (process.env.GN_FOTO) await p.screenshot({ path: process.env.GN_FOTO });
  await p.click('#_vgb-tela [data-zap]');
  check('WhatsApp: lojas, dias e onde cadastrar', await p.evaluate(() => /Bangu: sáb 09\/01 e dom 10\/01/i.test(window._abriu) && /Trios \/ Bandas/.test(window._abriu)));
  check('leva ao app Pedidos', await p.evaluate(() => document.querySelector('#_vgb-tela a').getAttribute('href') === 'gn-pedidos.html'));
  await p.click('#_vgb-tela [data-loja="BANGU"] button'); await p.waitForTimeout(200);
  check('"Não vai ter" tira só a loja', /^2 lojas/.test(await linha(p)) && !/Bangu/i.test(await linha(p)) && await p.evaluate(() => document.querySelectorAll('#_vgb-tela .lj').length === 2), await linha(p));
  p.once('dialog', d => d.accept()); await p.click('#_vgb-tela [data-todas]'); await p.waitForTimeout(300);
  check('"Nenhuma vai ter" pergunta, fecha e tira a linha', (await linha(p)) === '' && await p.evaluate(() => !document.getElementById('_vgb-tela')));
  await p.evaluate(() => { localStorage.gn_painel_bandas_visto = JSON.stringify({ fim: '2027-01-03', lojas: { BANGU: 1 } }); renderDashboard(); });
  check('vale só para aquela semana', /^3 lojas/.test(await linha(p)));
  await p.evaluate(() => { const g = gnPainelBandas.aviso; gnPainelBandas.aviso = () => { throw new Error('x'); }; renderDashboard(); gnPainelBandas.aviso = g; });
  check('erro no aviso não derruba o Painel', await p.evaluate(() => !!document.querySelector('.vg')));
  await p.context().close();
  // 3) banco fora e começo da semana
  urls.length = 0; fora = true; p = await abrir(QUI); await montar(p); await p.waitForTimeout(500);
  check('banco fora: não acusa ninguém', (await linha(p)) === '' && urls.length > 0); await p.context().close(); fora = false;
  urls.length = 0; p = await abrir('2027-01-05'); await montar(p); await p.waitForTimeout(500);
  check('terça: nem consulta', (await linha(p)) === '' && urls.length === 0); await p.context().close();
  check('nada é gravado na agenda', gravou.length === 0, gravou);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
