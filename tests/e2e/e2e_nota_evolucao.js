// Painel › 🏆 Nota — evolução semanal (28/11/2026, "Maravilha, quero sim"). A nota mistura
// bloqueios da semana com a situação do momento, que não se reconstrói depois: o Painel grava
// a nota da semana corrente (gn_nota_gravar) e o gráfico mostra o que foi gravado.
// Cobra: a montagem do histórico (semana atual vem do cálculo de agora, não do banco), a
// gravação, o gráfico (1 ponto por semana, toque mostra a semana), a mini-linha e a variação
// de cada loja, o aviso de "começa nesta semana" e o cálculo automático 1×/dia.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const HIST = [
  { semana_ini: '2026-11-16', loja: 'BANGU', nota: 30 }, { semana_ini: '2026-11-16', loja: 'CAXIAS', nota: 70 },
  { semana_ini: '2026-11-23', loja: 'BANGU', nota: 40 }, { semana_ini: '2026-11-23', loja: 'CAXIAS', nota: 90 },
  { semana_ini: '2026-11-30', loja: 'BANGU', nota: 1 },  // a semana corrente gravada antes — vale o cálculo de agora
  { semana_ini: '2026-11-23', loja: 'MAGLIA', nota: 100 },
];
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (hist) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-02T10:00:00-03:00');
    const gravados = [];
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = q.url();
      if (/rpc\/gn_nota_gravar/.test(u)) { gravados.push(JSON.parse(q.postData())); return r.fulfill({ status: 200, contentType: 'application/json', body: '11' }); }
      if (/gn_nota_disciplina/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(hist) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _loadNota === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    return { ctx, page, erros, gravados };
  };
  const a = await abrir(HIST);
  if (!(await a.page.evaluate(() => typeof _notaHistMontar === 'function'))) { console.log('FALHOU: a evolução da nota não existe neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  // 1. Montagem pura
  const m = await a.page.evaluate((HIST) => {
    const rk = [{ k: 'BANGU', nota: 50 }, { k: 'CAXIAS', nota: 80 }, { k: 'PEDREIRA', nota: 100 }];
    return _notaHistMontar(HIST, '2026-11-30', rk);
  }, HIST);
  check('3 semanas, da mais antiga pra atual', JSON.stringify(m.semanas) === '["2026-11-16","2026-11-23","2026-11-30"]', m.semanas);
  check('semana atual vem do cálculo de agora, não do que foi gravado antes (Bangu 50, não 1)', JSON.stringify(m.porLoja.BANGU) === '[30,40,50]', m.porLoja);
  check('loja sem histórico fica vazia nas semanas antigas (Pedreira)', JSON.stringify(m.porLoja.PEDREIRA) === '[null,null,100]', m.porLoja.PEDREIRA);
  check('Maglia fora (só entram as lojas da nota)', !('MAGLIA' in m.porLoja), Object.keys(m.porLoja));
  check('média por semana só com quem tem dado (50, 65, 77)', JSON.stringify(m.media) === '[50,65,77]', m.media);
  check('variação contra a semana anterior: ▲10 / ▼10 / nada com 1 ponto', await a.page.evaluate(() => _notaDelta([30, 40, 50]) === '▲10' && _notaDelta([90, 80]) === '▼10' && _notaDelta([null, 100]) === ''));
  // 2. Carga de verdade: calcula, grava e lê o histórico
  const t = await a.page.evaluate(async () => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _dashFat = {}; _dashManutParada = { BANGU: 25 }; _dashNfSemana = null; _divDados = { dados: { fechs: [], confs: {} } }; _emprestPainel = { lista: [] };
    _notaAutoFeito = true; // aqui testa a aba; o automático é testado à parte
    _setDashTab('nota'); renderDashboard();
    for (let i = 0; i < 100 && (!_notaDados || _notaCarregando); i++) await new Promise(z => setTimeout(z, 50)); renderDashboard();
    const sec = document.getElementById('dash-section');
    const pts = [...sec.querySelectorAll('.nota-graf .nota-pt')];
    const bangu = sec.querySelector('.nota-loja[data-loja="BANGU"]');
    return { ok: _notaDados.ok, hist: _notaDados.hist, pts: pts.map(p => p.querySelector('title').textContent), sel: sec.querySelector('.nota-sel').innerText,
      sparkBangu: !!(bangu && bangu.querySelector('.nota-spark')), deltaBangu: ((bangu && bangu.querySelector('.nota-delta')) || {}).innerText || '',
      notaBangu: _notaDados.rk.find(x => x.k === 'BANGU').nota, aviso: /O histórico começa nesta semana/.test(sec.innerText),
      largura: [document.documentElement.scrollWidth, window.innerWidth], gravado: (() => { try { return localStorage.getItem('gn_nota_gravada'); } catch (e) { return null; } })() };
  });
  const g = a.gravados[0] && a.gravados[0].p_linhas;
  check('grava a nota da semana de todas as lojas da nota (Maglia fora)', Array.isArray(g) && g.length === 11 && !g.some(x => /MAGLIA/.test(x.loja)), g && g.length);
  check('…com a nota e a conta de cada item', g && g.find(x => x.loja === 'BANGU').nota === t.notaBangu && g.find(x => x.loja === 'BANGU').itens.manut.pts === 20, g && g.find(x => x.loja === 'BANGU'));
  check('marca o dia como gravado (o automático não repete hoje)', t.gravado === '2026-12-02', t.gravado);
  check('gráfico com 1 ponto por semana e a semana no toque', t.pts.length === 3 && /Semana de 16\/11: média 50/.test(t.pts[0]), t.pts);
  check('sem toque, a legenda mostra a semana atual (parcial)', /Semana de 30\/11 \(atual, parcial\)/.test(t.sel), t.sel);
  check('cada loja com mini-linha e variação contra a semana anterior (Bangu 40 → ' + t.notaBangu + ')', t.sparkBangu && t.deltaBangu === (t.notaBangu > 40 ? '▲' + (t.notaBangu - 40) : '▼' + (40 - t.notaBangu)), t);
  check('com histórico, não mostra o aviso de "começa nesta semana"', !t.aviso);
  check('cabe em 360 px', t.largura[0] <= t.largura[1], t.largura);
  const s = await a.page.evaluate(() => { _notaSelSemana(0); return document.querySelector('#dash-section .nota-sel').innerText; });
  check('tocar num ponto mostra aquela semana', /Semana de 16\/11: média da rede 50/.test(s.replace(/\s+/g, ' ')), s);
  check('nenhum erro de JavaScript', a.erros.length === 0, a.erros);
  await a.ctx.close();
  // 3. Primeira semana (sem histórico) e o cálculo automático 1×/dia
  const b = await abrir([]);
  const u = await b.page.evaluate(async () => {
    try { localStorage.removeItem('gn_nota_gravada'); } catch (e) {}
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _dashFat = {}; _dashManutParada = {}; _dashNfSemana = null; _divDados = { dados: { fechs: [], confs: {} } }; _emprestPainel = { lista: [] };
    renderDashboard(); // aba qualquer (não a Nota)
    await new Promise(z => setTimeout(z, 2500));
    const tinha = !!_notaDados;
    _setDashTab('nota'); renderDashboard();
    return { tinha, aviso: /O histórico começa nesta semana \(30\/11\)/.test(document.getElementById('dash-section').innerText), pts: document.querySelectorAll('#dash-section .nota-graf .nota-pt').length };
  });
  check('ao abrir o Painel calcula e grava a nota sozinho, sem abrir a aba', u.tinha && b.gravados.length === 1, { u, n: b.gravados.length });
  check('primeira semana: 1 ponto e o aviso de que o histórico começa agora', u.pts === 1 && u.aviso, u);
  const n2 = await b.page.evaluate(async () => { _setDashTab('extra'); _notaAutoFeito = false; _notaDados = null; renderDashboard(); await new Promise(z => setTimeout(z, 2500)); return !!_notaDados; });
  check('no mesmo dia não calcula de novo sozinho', !n2 && b.gravados.length === 1, { n2, n: b.gravados.length });
  check('nenhum erro de JavaScript (1ª semana)', b.erros.length === 0, b.erros);
  await b.ctx.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
