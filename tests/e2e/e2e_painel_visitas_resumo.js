// Painel de Gestão — card "📍 Visitas do Dia" (12/12/2026). Tiago: "Pode colocar os cards do foco
// e das visitas serem expansivos, pois toma muito espaço sempre aberto". O card já vinha numa
// linha recolhível do topo do Painel, mas a linha mostrava só o nome da primeira loja ("Bangu")
// e, aberto, cada loja ocupava duas linhas (nome em cima, chips embaixo) — com 10 lojas passava
// de uma tela. Cobra:
//  - começa recolhido;
//  - a linha recolhida diz quantas lojas e quantas visitas em cada estado;
//  - aberto, cada loja é UMA linha (nome ao lado dos chips) e nada passa de 390 px;
//  - nome de visitante vindo do banco não vira HTML.
// Contraprova: no origin/main (ARQ_HOME=public/_base_home.html) a linha mostra "Bangu" e o
// nome fica em cima dos chips — as verificações do resumo e da linha única falham.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-12T12:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashVisitasHoje', '_painelTopoAbertos'], ['renderDashboard', '_buildVisitasHojeCard', '_painelTopoToggle']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const espera = (ms) => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 80);
  await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    const fat = {}; LOJAS_LISTA.forEach(k => { fat[k] = 10000; });
    _dashFat = fat; _dashFatPrev = fat; _dashTab = 'fat';
    _buildAlertasUrgentesCard = () => ''; _buildPendenciasEssenciaisCard = () => ''; _buildVendaFaltaCard = () => '';
    _buildFechamentoSemanalCard = () => ''; _buildCienciaMesCard = () => ''; _buildFeriasUmaSemanaCard = () => '';
    const [a, b] = LOJAS_LISTA;
    _dashVisitasHoje = {
      [a]: [{ nome: 'Tiago', cargo: 'mestre', status: 'andamento', remoto: true }, { nome: '<img src=x onerror=alert(1)>', cargo: 'supervisor', status: 'planejada' }],
      [b]: [{ nome: 'Anderson', cargo: 'supervisor', status: 'planejada' }],
    };
    renderDashboard();
  });
  await espera();
  const estado = () => page.evaluate(() => {
    const row = [...document.querySelectorAll('#painel-topo .pt-row')].find(r => /Visitas do Dia/.test(r.getAttribute('data-pt') || ''));
    const card = document.getElementById('visitas-hoje-card-holder');
    const linhas = card ? [...card.querySelectorAll('div[style*="flex:0 0 92px"]')].map(n => {
      const chip = n.nextElementSibling && n.nextElementSibling.querySelector('span');
      const rn = n.getBoundingClientRect(), rc = chip ? chip.getBoundingClientRect() : null;
      return { nome: n.textContent.trim(), dy: rc ? Math.abs(rc.top - rn.top) : 999, dentro: rc ? rc.right <= window.innerWidth + 1 : false };
    }) : [];
    return { row: row ? row.innerText.replace(/\s+/g, ' ').trim() : null, aberto: !!card && getComputedStyle(card).display !== 'none',
             linhas, html: card ? card.innerHTML : '', largura: document.documentElement.scrollWidth };
  });
  let e = await estado();
  check('o card das visitas começa recolhido (só a linha do topo)', e.row && !e.aberto, JSON.stringify({ row: e.row, aberto: e.aberto }));
  check('a linha recolhida diz quantas lojas e quantas visitas em cada estado', /Visitas do Dia\s*2 lojas · 1 em andamento · 2 planejadas/.test(e.row || ''), e.row);
  await page.evaluate(() => { const r = [...document.querySelectorAll('#painel-topo .pt-row')].find(x => /Visitas do Dia/.test(x.getAttribute('data-pt') || '')); r.firstElementChild.click(); });
  await espera();
  e = await estado();
  check('tocar abre o card', e.aberto, JSON.stringify({ aberto: e.aberto }));
  check('aberto, cada loja é uma linha só (nome ao lado das visitas)', e.linhas.length === 2 && e.linhas.every(l => l.dy < 10), JSON.stringify(e.linhas));
  check('nada passa da largura do celular (390 px)', e.largura <= 391 && e.linhas.every(l => l.dentro), JSON.stringify({ largura: e.largura, linhas: e.linhas }));
  check('nome de visitante vindo do banco não vira HTML', !/<img src=x/.test(e.html) && /&lt;img src=x/.test(e.html));
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
