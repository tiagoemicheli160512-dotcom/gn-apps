// Painel › Ocorrências: quantas PESSOAS e quem são, por tipo e por loja (pedido do dono, 27/12/2026).
// Cobra: pessoas no quadradinho; folha só daquele tipo, por loja, com datas; quem mudou de nome conta
// uma vez; faltas seguidas; atestado sem nome no relatório; voltar do celular; 320 px.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };
(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  // Menu de baixo ligado, como no celular do dono: ele esconde os filhos do #home-screen (a folha abria invisível).
  await page.addInitScript(() => { try { localStorage.setItem('gn_painel_aba', 'abas'); localStorage.setItem('gn_painel_modo', 'abas'); } catch (e) {} });
  await page.goto('file://' + HOME);
  try { await page.waitForFunction(() => { try { return !!window.gnOcorPessoas && COMISSOES_CAL.length > 0; } catch (e) { return false; } }, { timeout: 20000 }); }
  catch (e) { console.log('FALHOU: falta a lista de pessoas das ocorrências\n\n0 OK, 1 falhou'); process.exit(1); }
  await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('login-screen') && (document.getElementById('login-screen').style.display = 'none');
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    const D = o => { const a = Array(7).fill('PRESENTE'); Object.entries(o).forEach(([i, v]) => a[i] = v); return a; };
    const f = (nome, dias, mais) => Object.assign({ nome, setor: 'Cozinha', dias: D(dias), docs: {} }, mais);
    const T = Array(7).fill('FALTA');
    _dashComissoesAll = [
      { loja: LOJA_COM_KEY['BANGU'], all_data: {
        38: { funcs: [f('Gil', { 0: 'FALTA', 1: 'FALTA' }), f('Maria <b>X</b>', { 3: 'FALTA' }, { docs: { ADVERTENCIA: 'u' } }), f('Sumido', {}, { dias: ['PRESENTE', 'FALTA', 'FALTA', 'FOLGA', 'FALTA', 'FALTA', 'FALTA'] }), f('Bruno', { 5: 'FALTA' }), f('Caio Lima', {})] },
        39: { funcs: [f('Francisco Gil', { 4: 'FALTA' }, { _nomesAnteriores: ['Gil'] }), f('Maria <b>X</b>', { 2: 'ATESTADO' }), f('Sumido', {}, { dias: ['FALTA', 'FALTA', 'FALTA', 'PRESENTE', 'FALTA', 'PRESENTE', 'PRESENTE'] }),
          f('Bruno', {}), f('Bruno Sá', { 1: 'FALTA' }, { _nomesAnteriores: ['Bruno'] }), f('Caio Lima', {})] } } },
      { loja: LOJA_COM_KEY['CAXIAS'], all_data: { 38: { funcs: [f('Bia', { 1: 'FALTA', 2: 'SUSPENSÃO' })] } } },
      { loja: LOJA_COM_KEY['MAGLIA'] || 'MAGLIA', all_data: { 38: { funcs: [f('Zé Maglia', {}, { dias: T })] } } },
    ];
    const iso = d => d.y + '-' + String(d.m).padStart(2, '0') + '-' + String(d.d).padStart(2, '0');
    _dashFat = {}; _dashFatPrev = {}; _dashPer = 'livre';
    const orig = _dashRangeOf; const dates = [...COMISSOES_CAL[38].days, ...COMISSOES_CAL[39].days].map(iso);
    window.__dates = dates; _dashRangeOf = function (o) { const r = orig.call(this, o); return Object.assign({}, r, { dates, label: 'Período de teste' }); };
    _setDashTab('ocorr');
  });
  const tile = t => page.evaluate(t => document.querySelector(`#dash-section [data-ocor-tipo="${t}"]`).innerText.replace(/\s+/g, ' '), t);
  // Gil/Francisco Gil 3, Sumido 5+4=9, Maria 1, Bruno 1, Bruno Sá 1 = 15 na Bangu; Bia 1.
  const tf = await tile('FALTA');
  check('Faltas: 16 dias de 6 pessoas (a Maglia fica fora)', /16 dias/.test(tf) && /6 pessoas/.test(tf), tf);
  check('Advertência e atestado: 1 pessoa cada, no singular', /1 documento .*1 pessoa\b/.test(await tile('ADVERTENCIA')) && /1 dia .*1 pessoa\b/.test(await tile('ATESTADO')));
  const D = await page.evaluate(() => { const x = gnOcorPessoas.dados('FALTA'); return { n: x.n, soma: x.lojas.reduce((a, l) => a + l.pessoas.reduce((b, p) => b + p.FALTA, 0), 0), b: x.lojas[0].pessoas.map(p => [p.nome, p.FALTA, p.dias.FALTA.length, p.seguidas]) }; });
  check('a soma das pessoas dá o total, e cada falta tem a sua data', D.n === 16 && D.soma === 16 && D.b.every(p => p[1] === p[2]), JSON.stringify(D));
  check('quem mudou de nome conta uma vez, com o nome de agora', D.b.some(p => p[0] === 'Francisco Gil' && p[1] === 3) && !D.b.some(p => p[0] === 'Gil'), JSON.stringify(D.b));
  check('dois nomes na mesma semana são duas pessoas (Bruno e Bruno Sá)', D.b.some(p => p[0] === 'Bruno') && D.b.some(p => p[0] === 'Bruno Sá'), JSON.stringify(D.b));
  check('faltas seguidas: a folga não interrompe, o dia trabalhado sim (8)', D.b.find(p => p[0] === 'Sumido')[3] === 8, JSON.stringify(D.b));
  await page.tap('[data-ocor-tipo="FALTA"]');
  const F = () => page.evaluate(() => { const f = document.getElementById('op-folha'); return f ? { t: f.innerText.replace(/\s+/g, ' '), h: f.innerHTML, lj: [...f.querySelectorAll('.lj')].map(e => e.dataset.loja) } : null; });
  let f = await F();
  check('tocar em Faltas abre só as faltas, por loja, da que tem mais', f && /Faltas 16 dias · 6 pessoas/.test(f.t) && f.lj.join() === 'BANGU,CAXIAS', f && f.t.slice(0, 300));
  check('…e está à vista, com o menu de baixo ligado', await page.evaluate(() => { const r = document.querySelector('#op-folha .ps').getBoundingClientRect(), e = document.elementFromPoint(r.left + 20, r.top + 12); return document.getElementById('home-screen').dataset.pa === 'abas' && !!(e && e.closest('#op-folha')); }));
  check('…com nome, setor e as datas', /Francisco Gil Cozinha [\d, ]+\/(set|out)/.test(f.t), f.t.slice(0, 700));
  check('…avisa quem tem muitas faltas seguidas', /Sumido.*8 faltas seguidas: confira/.test(f.t));
  check('…nome com HTML aparece escapado', /Maria &lt;b&gt;X/.test(f.h));
  await page.tap('#op-folha [data-op=loja][data-k=CAXIAS]'); f = await F();
  check('escolher a loja mostra só ela', f.lj.join() === 'CAXIAS' && !/Sumido/.test(f.t));
  const wl = await page.evaluate(() => gnOcorPessoas.texto('FALTA', 'CAXIAS'));
  check('o WhatsApp sai com o recorte da tela', /Faltas · Caxias/i.test(wl) && /Bia: 1/.test(wl) && !/Sumido/.test(wl), wl);
  await page.tap('#op-folha [data-op=prox]'); f = await F();
  check('› passa para Advertências, com a semana do documento', /Advertências 1 documento · 1 pessoa/.test(f.t) && /semana de \d\d\/\d\d/.test(f.t), f.t.slice(0, 300));
  const R = await page.evaluate(() => { const h = (t, n) => { const o = gnOcorPessoas.pdf(t, null, n); return gnRelatorioHtml(o, false); };
    return { wf: gnOcorPessoas.texto('FALTA'), wa: gnOcorPessoas.texto('ATESTADO'), pf: h('FALTA'), pa: h('ATESTADO'), pan: h('ATESTADO', true) }; });
  check('relatório de faltas: total, pessoas, nomes e aviso', /16 dias · 6 pessoas/.test(R.wf) && /Francisco Gil: 3/.test(R.wf) && /Francisco Gil/.test(R.pf) && /faltas seguidas/.test(R.pf), R.wf);
  check('relatório de atestado sai SEM nome (WhatsApp e PDF), com a quantidade', !/Maria/.test(R.wa) && !/Maria/.test(R.pa) && /1 dia · 1 pessoa/.test(R.wa) && /1 dia · 1 pessoa/.test(R.pa), R.wa);
  check('…e com nome só no botão próprio', /Maria/.test(R.pan));
  await page.goBack(); await page.waitForTimeout(250);
  check('o voltar do celular fecha a folha e fica no Painel', !(await F()) && await page.evaluate(() => /Ocorr/.test(document.getElementById('dash-section').innerText)));
  await page.setViewportSize({ width: 320, height: 640 }); await page.evaluate(() => { renderDashboard(); gnOcorPessoas.abrir('ATESTADO'); });
  const m = await page.evaluate(() => { const f = document.querySelector('#op-folha .fl'), b = [...f.querySelectorAll('.pe button')]; return { lado: f.scrollWidth > f.clientWidth + 1, peq: b.filter(x => x.offsetHeight < 44 || x.scrollWidth > x.clientWidth + 1).length, fora: b.some(x => x.getBoundingClientRect().bottom > innerHeight + 1) }; });
  check('320 px: cabe na tela, com botões inteiros', !m.lado && !m.peq && !m.fora, JSON.stringify(m));
  await page.tap('#op-folha [data-op=x]'); await page.waitForTimeout(250); check('✕ fecha', !(await F()));
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
