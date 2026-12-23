// Gorjetas no celular — SALDO POOL como "Conta da semana" (gn-gorjeta-saldo.js).
//
// Pedido do Tiago (23/12/2026): o Saldo Pool estava confuso, não dava para ver o que tinha para
// ratear. Entre 3 prévias escolheu a "Conta da semana". Esta suíte cobra, com toque de verdade:
//  - cada semana fecha a conta NA TELA (veio + entrou = tinha; tinha − equipe − saídas = sobrou),
//    com os mesmos valores de calcSemana e da tela de antes;
//  - a sobra de uma semana é o "veio" da seguinte, e o número grande é o saldo de agora;
//  - o selo "atual" fica na semana vigente mesmo olhando outra; semana futura não aparece;
//  - registrar e excluir saída gravam igual a antes, na semana certa, uma vez só; acima do limite recusa;
//  - semana cujo saldo já foi distribuído depois não oferece saída;
//  - trocar de semana ou sincronizar não apaga a saída que está sendo digitada;
//  - computador, gn_gj_menu e gn_gj_saldo = 'antigo' ficam com a tela de antes.
// Loja e nomes inventados. Semana atual = S48 (relógio em 27/11/2026).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 900)); };
const P = d => Array(7).fill('PRESENTE').map((x, i) => d && d[i] ? d[i] : x);
const FUNCS = [
  { nome: 'ANA', dias: P({ 1: 'FOLGA' }) }, { nome: 'BRUNO', dias: P({ 2: 'FOLGA' }) },
  { nome: 'CARLA', dias: P({ 0: 'FOLGA', 3: 'FALTA' }) }, { nome: 'DIEGO', dias: P({ 1: 'FOLGA' }) },
  { nome: 'ELISA', dias: P({ 2: 'FOLGA', 4: 'ATESTADO' }) }, { nome: 'GABRIELA', dias: P({ 3: 'FOLGA' }) },
].map((f, i) => ({ id: i, tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'NOITE', horario: '16:00-00:00', turnos: Array(7).fill(null), ...f }));
const SEM = (brutos, dist, vDist) => ({ brutos, funcs: JSON.parse(JSON.stringify(FUNCS)), dist, vDist, saldoSaida: 0, motivo: '', saidas: [], _lastEdit: 1795000000000 });
const A = 46, B = 45, C = 44;   // S48 (atual), S47, S46
const base = () => ({ 30: SEM([300, 300, 300, 300, 300, 300, 300], 'SIM', 0), 43: SEM([600, 500, 600, 700, 1200, 1900, 1500], 'NÃO', 0), [C]: SEM([500, 500, 600, 700, 1200, 2000, 1500], 'SIM', 0),
  [B]: { ...SEM([800, 600, 700, 900, 1500, 2200, 1800], 'SIM', 400), saldoSaida: 50, motivo: 'Vale <b>x</b>', saidas: [{ valor: 50, motivo: 'Vale <b>x</b>', obs: '', data: '20/11/2026' }] }, [A]: SEM([700, 650, 800, 950, 0, 0, 0], 'NÃO', 0) });
const ESCONDE_TRAVAS = `[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gate-presenca{display:none!important}`;

async function abrir(browser, largura, menu, saldo) {
  const srv = { all: base(), envios: 0 };
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 760 }, hasTouch: largura < 768, isMobile: largura < 768, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-11-27T16:00:00-03:00');
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request();
    if (/gn_comissoes\?/.test(q.url())) {
      if (q.method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ all_data: srv.all }]) });
      srv.envios++; try { srv.all = JSON.parse(q.postData()).all_data; } catch (e) {}
      return r.fulfill({ status: 204, body: '' });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('dialog', d => d.accept());
  page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(({ allData, menu, saldo, css }) => {
    try {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Renata', cargo: 'gerente', loja: 'RANCHO', permissoes: { master: true, comissoes: true }, ts: Date.now() }));
      localStorage.setItem('gn_RANCHO_usuario', JSON.stringify('Renata'));
      localStorage.setItem('gn_RANCHO_allData', JSON.stringify(allData));
      localStorage.setItem('gn_aviso_guia_v1', '1');
      if (menu) localStorage.removeItem('gn_gj_menu'); else localStorage.setItem('gn_gj_menu', 'antigo');
      if (saldo) localStorage.removeItem('gn_gj_saldo'); else localStorage.setItem('gn_gj_saldo', 'antigo');
    } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); });
  }, { allData: srv.all, menu, saldo, css: ESCONDE_TRAVAS });
  await page.goto('file://' + COM);
  await page.waitForFunction(a => { try {
    return LOJA === 'RANCHO' && state.semIdx === a && Object.keys(state.allData || {}).length > 0 && document.getElementById('app').style.display !== 'none'; } catch (e) { return false; } }, A, { timeout: 25000 });
  await page.waitForTimeout(400);
  return { ctx, page, erros, srv };
}
const toque = async (page, sel) => { await page.tap(sel, { timeout: 6000 }); await page.waitForTimeout(150); };
const foto = async (page, nome) => { try { await page.screenshot({ path: require('path').join(CAMINHOS.TMP, nome + '.png') }); } catch (x) {} };
const abrirSem = (page, i) => page.evaluate(i => { const b = document.querySelector('#saldo-row-' + i + ' .tit'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); }, i);
// Lê a conta da semana como está escrita na tela.
const naTela = (page, i) => page.evaluate(i => { const c = document.getElementById('saldo-row-' + i); if (!c) return null;
  const n = t => { const x = String(t).replace(/[^0-9,-]/g, '').replace(',', '.'); return /[−-]/.test(t) ? -Math.abs(+x.replace('-', '')) : +x; };
  const o = { saidas: [], texto: c.innerText.replace(/\s+/g, ' ') };
  c.querySelectorAll('.lin').forEach(l => { const r = l.querySelector('span').childNodes[0].textContent, v = n(l.querySelector('b').textContent);
    if (/^Veio/.test(r)) o.veio = v; else if (/^Entrou/.test(r)) o.entrou = v; else if (/^Tinha/.test(r)) o.tinha = v; else if (/equipe/.test(r)) o.equipe = v; else if (/^Saída/.test(r)) o.saidas.push(v); else if (/^Sobrou/.test(r)) o.sobrou = v; });
  return o; }, i);
const doApp = (page, i) => page.evaluate(i => { const r = v => Math.round(v * 100) / 100, a = getSaldoAntes(i), c = calcSemana(getWD(i), a), x = getSaidasWD(getWD(i)).reduce((t, y) => t + y.valor, 0);
  return { veio: r(a), entrou: r(c.poolRateio), tinha: r(c.saldoTotal), equipe: r(c.efetivo), saida: r(x), sobrou: r(c.retido - x) }; }, i);
const perto = (a, b) => Math.abs(a - b) < 0.011;

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  try {
    // O que a tela de antes mostra, para comparar.
    const v = await abrir(browser, 360, true, false);
    await v.page.evaluate(() => setTab('saldo'));
    const antes = await v.page.evaluate(ks => ({ kpi: document.getElementById('saldo-kpi-atual').textContent, sem: ks.map(k => document.querySelectorAll('#saldo-row-' + k + ' .saldo-g .sv')[2].textContent) }), [43, C, B, A]);
    check("gn_gj_saldo = 'antigo': tela de antes, com todas as semanas", (await v.page.locator('.gjs').count()) === 0 && (await v.page.locator('.saldo-row').count()) > 100 && !v.erros.length, v.erros);
    await v.ctx.close();

    for (const largura of [360, 320]) {
      const { ctx, page, erros, srv } = await abrir(browser, largura, true, true);
      const L = largura + 'px: ';
      await toque(page, '#gjm-menu button[data-gjm="mais"]');
      await toque(page, '#gjm-veu button[data-gjm-mais="saldo"]');
      await page.waitForTimeout(300);
      const m = await page.evaluate(a => ({ rol: document.documentElement.scrollWidth, dentro: document.getElementById('content').scrollWidth <= document.getElementById('content').clientWidth + 1, larg: innerWidth,
        kpi: document.getElementById('saldo-kpi-atual').textContent, topo: document.getElementById('content').scrollTop, futura: !!document.getElementById('saldo-row-' + (a + 1)), n: document.querySelectorAll('.gjs .card').length,
        baixos: [...document.querySelectorAll('.gjs button')].filter(b => b.getBoundingClientRect().height < 43.5).length, selo: [...document.querySelectorAll('.gjs .selo')].map(s => s.closest('.card').id) }), A);
      check(L + 'cabe na largura e os botões têm tamanho de dedo', m.rol <= m.larg + 1 && m.dentro && m.baixos === 0, m);
      check(L + 'número grande igual ao da tela de antes', m.kpi === antes.kpi && m.topo === 0, [m.kpi, antes.kpi, m.topo]);
      check(L + 'da semana atual para trás: 8 semanas, nenhuma futura', !m.futura && m.n === 8, m);
      check(L + 'selo "atual" na S48', JSON.stringify(m.selo) === JSON.stringify(['saldo-row-' + A]), m.selo);
      await foto(page, 'gorjeta-conta-' + largura);

      const ks = [43, C, B, A]; let ant = null;
      for (let x = 0; x < ks.length; x++) {
        const k = ks[x]; await abrirSem(page, k); await page.waitForTimeout(60);
        const t = await naTela(page, k), a = await doApp(page, k), saida = t.saidas.reduce((q, w) => q + w, 0);
        check(L + 'S' + (k + 2) + ': a conta fecha na tela', perto(t.veio + t.entrou, t.tinha) && perto(t.tinha + t.equipe + saida, t.sobrou), t);
        check(L + 'S' + (k + 2) + ': mesmos valores do cálculo do app', perto(t.veio, a.veio) && perto(t.entrou, a.entrou) && perto(t.tinha, a.tinha) && perto(-t.equipe, a.equipe) && perto(-saida, a.saida) && perto(t.sobrou, a.sobrou), [t, a]);
        check(L + 'S' + (k + 2) + ': sobra igual ao "Saldo após saídas" de antes', perto(t.sobrou, +antes.sem[x].replace(/[^0-9,]/g, '').replace(',', '.')), [t.sobrou, antes.sem[x]]);
        if (ant !== null) check(L + 'S' + (k + 2) + ': o que veio é a sobra da anterior', perto(t.veio, ant), [t.veio, ant]);
        ant = t.sobrou;
      }
      const tx = {}; for (const k of ks) tx[k] = (await naTela(page, k)).texto;
      check(L + 'diz para onde foi a sobra', /passou para a S46/.test(tx[43]) && /nada ficou guardado/.test(tx[C]) && /passou para a S48/.test(tx[B]) && /guardado agora/.test(tx[A]), tx);
      check(L + 'diz como foi distribuído', /Distribuir: NÃO/.test(tx[43]) && /SIM, tudo/.test(tx[C]) && /valor escolhido no Pool/.test(tx[B]), tx);
      check(L + 'saldo já distribuído depois: explica e não oferece saída', /já foi distribuído numa semana seguinte/.test(tx[43]) && !/Tirar uma saída/.test(tx[43]) && !/Tirar uma saída/.test(tx[C]), tx[43]);
      check(L + 'motivo da saída aparece como texto', /Vale <b>x<\/b>/.test(tx[B]), tx[B]);

      // Olhar outra semana: o selo não anda.
      await page.evaluate(b => setSemIdx(b, true), B); await page.waitForTimeout(900);
      const o = await page.evaluate(b => ({ selo: document.querySelector('.gjs .selo').closest('.card').id, ab: document.querySelector('#saldo-row-' + b + ' .tit').getAttribute('aria-expanded'), kpi: document.getElementById('saldo-kpi-atual').textContent,
        vis: (r => r.top < innerHeight - 80 && r.bottom > 80)(document.getElementById('saldo-row-' + b).getBoundingClientRect()) }), B);
      check(L + 'olhando a S47: ela abre e aparece, o selo e o número grande continuam da S48', o.selo === 'saldo-row-' + A && o.ab === 'true' && o.vis && o.kpi === antes.kpi, o);
      await foto(page, 'gorjeta-conta-passada-' + largura);

      // Tirar uma saída na semana passada.
      const max = await page.evaluate(b => _saidaMaxima(b), B), outras = JSON.stringify([srv.all[43], srv.all[C], srv.all[A]]);
      await toque(page, `[data-gjs-form="${B}"]`);
      await page.fill('#sv-' + B, String(Math.ceil(max) + 5)); await page.fill('#sm-' + B, 'Teste');
      await toque(page, `[data-gjs-registrar="${B}"]`);
      check(L + 'acima do limite recusa e mantém o que foi digitado', (await page.evaluate(b => [getSaidasWD(getWD(b)).length, document.getElementById('sm-' + b).value].join(), B)) === '1,Teste');
      await page.fill('#sv-' + B, '20,50');
      await page.tap('#sm-' + B); await page.evaluate(() => _renderNoFundo()); await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(200);
      check(L + 'sincronizar no meio não apaga', (await page.inputValue('#sv-' + B)) === '20,50' && (await page.inputValue('#sm-' + B)) === 'Teste');
      await page.evaluate(c => setSemIdx(c, true), C); await page.waitForTimeout(200);
      check(L + 'trocar de semana no meio não apaga nem registra', (await page.inputValue('#sv-' + B)) === '20,50' && (await page.evaluate(b => getSaidasWD(getWD(b)).length, B)) === 1);
      await page.evaluate(b => setSemIdx(b, true), B); await page.waitForTimeout(900);
      await foto(page, 'gorjeta-conta-saida-' + largura);
      await toque(page, `[data-gjs-registrar="${B}"]`); await page.waitForTimeout(1500);
      const t2 = await naTela(page, B), g = (srv.all[B].saidas || []).map(x => [x.valor, x.motivo]);
      check(L + 'registra uma vez, na S47, e o formulário fecha', JSON.stringify(g) === '[[50,"Vale <b>x</b>"],[20.5,"Teste"]]' && +srv.all[B].saldoSaida === 70.5 && (await page.locator('#sv-' + B).count()) === 0, [g, srv.all[B].saldoSaida]);
      check(L + 'a conta fecha com a saída nova', t2.saidas.length === 2 && perto(t2.tinha + t2.equipe - 70.5, t2.sobrou), t2);
      const lim = ['brutos', 'dist', 'vDist', 'saldoSaida', 'saidas'], corta = w => JSON.stringify(lim.map(k => w[k]));
      check(L + 'as outras semanas não mudam', JSON.parse(outras).map(corta).join() === [srv.all[43], srv.all[C], srv.all[A]].map(corta).join());
      await toque(page, `[data-gjs-excluir="${B}:1"]`); await page.waitForTimeout(1500);
      check(L + 'excluir tira só a saída tocada', JSON.stringify((srv.all[B].saidas || []).map(x => x.valor)) === '[50]' && +srv.all[B].saldoSaida === 50, srv.all[B].saidas);

      await toque(page, '[data-gjs-todas]');
      check(L + '"Ver semanas anteriores" mostra o ano todo', (await page.locator('.gjs .card').count()) === A + 1);
      await page.evaluate(a => setSemIdx(a + 1, true), A); await page.waitForTimeout(200);
      check(L + 'semana futura aparece se for escolhida', (await page.locator('#saldo-row-' + (A + 1)).count()) === 1 && (await page.evaluate(() => document.querySelector('.gjs .selo').closest('.card').id)) === 'saldo-row-' + A);
      // Atual em "distribuir tudo": zero guardado, mas diz para onde vai.
      await page.evaluate(() => { voltarSemanaAtual(); setTab('pool'); updDist('SIM'); setTab('saldo'); }); await page.waitForTimeout(150);
      const k0 = await page.evaluate(() => document.getElementById('saldo-kpi').innerText.replace(/\s+/g, ' ')), a0 = await doApp(page, A);
      check(L + 'atual em "distribuir tudo": R$ 0,00 guardado e diz quanto vai para a equipe', /^R\$ 0,00 guardado hoje/.test(k0) && /vai para a equipe/.test(k0) && a0.equipe > 0, k0);
      check(L + 'sem erro na página', !erros.length, erros.join(' | '));
      await ctx.close();
    }
    for (const [nome, larg, menu] of [["gn_gj_menu = 'antigo'", 360, false], ['computador (1024 px)', 1024, true]]) {
      const { ctx, page, erros } = await abrir(browser, larg, menu, true);
      await page.evaluate(() => setTab('saldo'));
      const r = await page.evaluate(() => [document.querySelectorAll('.gjs').length, document.querySelectorAll('.saldo-row').length > 100, document.getElementById('saldo-kpi-atual').textContent]);
      check(nome + ': tela de antes', r[0] === 0 && r[1] && r[2] === antes.kpi && !erros.length, [r, erros]);
      await ctx.close();
    }
  } catch (err) { check('suíte rodou até o fim', false, String(err && err.stack || err).replace(/\s+/g, ' ')); }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
