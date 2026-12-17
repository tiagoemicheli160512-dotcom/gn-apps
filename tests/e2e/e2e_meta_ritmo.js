// Meta no ritmo certo (17/12/2026, varredura pedida pelo Tiago).
//  1. Atenção: "🎯 Loja em N% da meta" comparava a venda da SEMANA com a meta do MÊS inteiro
//     e com 60% fixo — as 10 lojas viravam urgentes toda semana (Bangu "em 6% da meta").
//  2. Visão geral: o ritmo era dias corridos ÷ dias do período, mas segunda a quarta é ~20% da
//     venda da semana; numa quinta a rede ficava vermelha estando à frente.
// Agora o esperado até aqui é a fatia que os MESMOS dias deram no período anterior.
// Números reais de 14–17/12 (atual, 3 dias fechados) e 07–13/12 (anterior).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

// loja: [atual 14–16/12, anterior mesmos dias 07–09/12, anterior inteiro 07–13/12, meta mensal]
const REAL = {
  BANGU: [30442, 36871, 126493, 500000], BOULEVARD: [25010, 21939, 113146, 500000], CAXIAS: [33920, 25836, 105526, 500000],
  GUARULHOS: [13529, 19648, 82359, 500000], ITAQUERA: [31521, 29370, 139974, 500000], 'NORTE SHOPPING': [37309, 33457, 153731, 500000],
  'NOVA AMERICA': [96629, 83580, 284103, 1000000], PEDREIRA: [30374, 29799, 119401, 500000], RANCHO: [20041, 17461, 90915, 450000],
  'SÃO GONÇALO': [31770, 20057, 90894, 500000],
};

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-17T15:00:00');   // quinta
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_painel_modo'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat'], ['renderDashboard', '_computeAlertas', '_dashRitmoDe', '_dashRitmoRede']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta _dashRitmoDe)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  const montar = (cenario) => page.evaluate(([REAL, cen]) => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    _dashPer = 'sem'; _dashWoff = 0;
    const fat = {}, comp = {}, cheio = {}, metas = {};
    Object.keys(REAL).forEach(k => { fat[k] = REAL[k][0]; comp[k] = REAL[k][1]; cheio[k] = REAL[k][2]; metas[k] = REAL[k][3]; });
    if (cen === 'fraca') fat.BANGU = 5000;
    _dashMetas = metas; _dashMetasCarregadas = true; _dashMetasSyncEm = Date.now();
    _dashFat = fat; _dashFatComp = fat; _dashFatPrev = comp; _dashFatPrevCheio = cheio; _dashFatPrevParcial = true;
    _dashFatPrevFeriados = [];
    _dashChk = new Set(LOJAS_LISTA); _dashManut = {}; _dashManutParada = {}; _dashManut7 = {}; _dashManutCrit = 0;
    const r = _dashRangeOf(_dashOff());
    const alertas = _computeAlertas().filter(a => a.ico === '🎯');
    return { atual: r && r.isCurrent, de: r && r.dates[0], ate: r && r.dates[r.dates.length - 1],
      ritmoRede: _dashRitmoRede(), ritmoBangu: _dashRitmoDe('BANGU'), metaBangu: Math.round(_dashMetaDe('BANGU')),
      metas: alertas.map(a => a.msg + ' | ' + a.sub) };
  }, [REAL, cenario]);

  let m = await montar('real');
  check('quinta 17/12 cai na semana atual 14–20/12', m.atual === true && m.de === '2026-12-14' && m.ate === '2026-12-20', JSON.stringify(m));
  const ritmoEsperado = Object.values(REAL).reduce((s, x) => s + x[1], 0) / Object.values(REAL).reduce((s, x) => s + x[2], 0);
  check('ritmo da rede = o que segunda a quarta venderam na semana passada (~24%), não 3/7 dos dias (43%)',
    Math.abs(m.ritmoRede - ritmoEsperado) < 0.001 && m.ritmoRede < 0.3, JSON.stringify({ r: m.ritmoRede, ritmoEsperado }));
  check('ritmo é por loja (Bangu: 36.871 ÷ 126.493 = 29%)', Math.abs(m.ritmoBangu - 36871 / 126493) < 0.001, m.ritmoBangu);
  check('a meta da Bangu é a da SEMANA (R$ 500 mil × 7/31 ≈ R$ 112,9 mil), não a do mês', Math.abs(m.metaBangu - 112903) <= 1, m.metaBangu);
  check('com os números reais desta semana, só Guarulhos (metade do próprio ritmo) vira "🎯" — antes eram as 10',
    m.metas.length === 1 && /^Guarulhos em 12% da meta/.test(m.metas[0]), JSON.stringify(m.metas));

  m = await montar('fraca');
  check('loja bem abaixo do ritmo continua avisada, com a meta da semana e o esperado até aqui',
    m.metas.some(x => /Bangu em 4% da meta/.test(x) && /esperado até aqui: 29%/.test(x)), JSON.stringify(m.metas));

  // Visão geral: o número "Da meta" não fica vermelho estando à frente do ritmo.
  await montar('real');
  const vg = await page.evaluate(() => {
    _dashSem10Per = {}; _carnesBuscarSemana = () => new Promise(() => {});
    _dashAlertasUrgentes = []; _dashPendenciasEssenciais = {};
    try { localStorage.removeItem('gn_painel_modo'); } catch (e) {}
    renderDashboard();
    const ds = document.getElementById('dash-section');
    const k = [...ds.querySelectorAll('.vg .vg-kpi')].find(x => /meta/i.test(x.querySelector('.l').innerText));
    const verm = [...ds.querySelectorAll('.vg .vg-loja')].filter(l => { const f = l.querySelector('.f'); return f && /220, 38, 38|dc2626/i.test(f.style.background); })
      .map(l => l.querySelector('.nm').innerText.trim());
    return { cls: k ? k.querySelector('.v').className : null, s: k ? k.querySelector('.s').innerText : '', verm,
      nota: (ds.querySelector('.vg .vg-nota') || {}).innerText || '' };
  });
  check('"Da meta" da rede (28%) fica verde: está à frente do esperado (24%)', /bom/.test(vg.cls || '') && /esperado até aqui: 24%/.test(vg.s), JSON.stringify(vg));
  check('Lojas × meta: cada loja contra o PRÓPRIO ritmo — só Guarulhos fica vermelha (Rancho, no ritmo dela, não)',
    vg.verm.length === 1 && /Guarulhos/.test(vg.verm[0]), JSON.stringify(vg.verm));
  check('a nota explica de onde vem o traço', /período anterior/.test(vg.nota), vg.nota);
  check('sem erro de JavaScript', erros.length === 0, erros.join(' | '));

  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); console.log('\n0 ok, 1 falhou'); process.exit(1); });
