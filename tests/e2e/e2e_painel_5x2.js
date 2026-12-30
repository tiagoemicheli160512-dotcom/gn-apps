// Painel › Equipe › 🩺 Faltas × 5x2 (30/12/2026): atestado e falta antes e depois da escala 5x2, semana a semana,
// com WhatsApp e PDF sem nome. Nomes e dados inventados.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && x !== undefined ? ' >> ' + String(JSON.stringify(x)).slice(0, 700) : '')); c ? ok++ : falhou++; };
if (!fs.existsSync(CAMINHOS.pub('gn-painel-5x2.js'))) { console.log('FALHOU: a aba não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }
const ST = { P: 'PRESENTE', o: 'FOLGA', F: 'FALTA', A: 'ATESTADO', x: 'FÉRIAS' };
const P = (nome, s, extra) => Object.assign({ nome, setor: 'Salão', tipo: 'CLT / MENSALISTA', dias: [...s].map(c => ST[c]) }, extra || {});
const N = 6, nomes = Array.from({ length: N }, (_, i) => 'Pessoa ' + 'ABCDEF'[i]);
// linhas = {pessoa: 'PPPPPPP'} por cima da escala-padrão da semana
const sem = (base, linhas) => ({ funcs: nomes.map((n, i) => P(n, (linhas || {})[i] || base)) });
const ANTES = 'oPPPPPP', DEP = 'ooPPPPP';
// Bangu: antes, por semana, 4 atestados de 2 pessoas e 1 falta; depois, 1 atestado e 4 faltas de 3 pessoas.
const BANGU = {}, CAXIAS = {}, ITAQUERA = {}, BOULEVARD = {}, MAGLIA = {};
for (let i = 41; i <= 48; i++) {
  BANGU[i] = sem(ANTES, { [i % 5]: 'oAAPPPP', [(i + 1) % 5]: 'oPPAAPP', [(i + 2) % 5]: 'oPPPPFP' });
  CAXIAS[i] = sem(ANTES, { 1: 'oAPPPPP' });
  ITAQUERA[i] = sem('PPPPPPP'); MAGLIA[i] = sem(ANTES, { 0: 'FFFFFFF' });
  BOULEVARD[i] = sem(ANTES, { 0: 'oFFFFFF', 1: 'oPPPPAP' });                    // uma pessoa só, a semana inteira
}
[49, 50].forEach(i => { BANGU[i] = sem(DEP, { 0: 'ooAPPPP', 1: 'ooPFPPP', 2: 'ooPPPFF', 3: 'ooPPPPF' }); ITAQUERA[i] = sem('PPPPPPP'); MAGLIA[i] = sem(DEP, { 0: 'FFFFFFF' }); BOULEVARD[i] = sem(DEP, { 2: 'ooFPPPP' }); });
CAXIAS[49] = sem(DEP);                                                             // a 50 não foi salva
BANGU[50].funcs[4] = P('Pessoa E Nova', 'ooPPFPP', { _nomesAnteriores: ['Pessoa E'] });   // 25/12 (loja fechada): não conta e avisa
BANGU[49].funcs[5] = P('Pessoa <b>F</b>', 'ooPPPPA');
BANGU[49].funcs.push(P('Saiu Faz Tempo', 'FFFFFFF', { arquivado: true }));
BANGU[51] = sem(DEP, { 0: 'AAAAAAA', 1: 'FFFFFFF' });                              // semana aberta: fora
const TODAS = { BANGU, CAXIAS, ITAQUERA, BOULEVARD, MAGLIA };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (o) => {
    o = o || {}; const larg = o.larg || 390;
    const ctx = await browser.newContext({ viewport: { width: larg, height: 844 }, isMobile: larg < 768, hasTouch: larg < 768, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, o.agora || '2026-12-30T11:00:00-03:00');
    await ctx.addInitScript(() => { try { Object.entries({ gn_painel_modo: 'abas', gn_painel_aba: 'abas', gn_painel_idx: 'novo', gn_painel_folha: 'novo' }).forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) {} });
    const escritas = [], est = { cai: !!o.cai };
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      if (r.request().method() !== 'GET' && !/\/rpc\//.test(u)) escritas.push(u);
      if (/gn_lojas_fechadas/.test(u)) return est.cai ? r.fulfill({ status: 500, body: 'x' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ data: '2026-12-25', loja_slug: '*', motivo: 'Natal' }]) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) { await page.goto('file://' + CAMINHOS.pub('gn-home.html')); try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashTab', '_telasSobrepostas', 'DASH_GRUPOS'], ['renderDashboard', '_setDashTab', '_fxToggle', 'gerarPDF5x2']); break; } catch (e) { if (t > 2) throw e; } }
    await page.evaluate(([dados, rota]) => {
      session = { id: 1, nome: 'Dono', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      ['login-screen', 'login'].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = 'none'; });
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _dashFat = {}; _dashFatPrev = {}; _dashPer = 'sem'; _dashManut = {}; _dashManutParada = {}; LOJAS_LISTA = rota;
      try { renderModules(session, true); } catch (e) {}
      _dashComissoesAll = dados; _setDashTab('efeito5x2');
    }, [Object.entries(TODAS).map(([loja, all_data]) => ({ loja, all_data })), Object.keys(TODAS)]);
    await page.waitForTimeout(800);
    return { ctx, page, erros, escritas, est };
  };
  const txt = p => p.evaluate(() => document.getElementById('dash-section').innerText.replace(/\s+/g, ' '));
  const loja = (p, k) => p.evaluate(k => { const x = gn5x2.atual().lojas.find(l => l.l.userKey === k); return x && { a: x.antes, d: x.depois, A: x.A, F: x.F, pes: x.pessoas.map(q => [q.nome, q.A, q.F]), duas: x.duas, zerou: x.zerou, fech: x.fechF, falta: x.faltando, longoA: x.longoA, longoD: x.longoD }; }, k);
  const wpp = p => p.evaluate(() => { let u = ''; const o = window.open; window.open = x => { u = x; }; gn5x2.wpp(); window.open = o; return decodeURIComponent(u.split('text=')[1] || ''); });

  let a = await abrir(), p = a.page, b = await loja(p, 'BANGU');
  check('antes = 8 semanas de 19/10 a 13/12', b.a.n === 8 && b.a.A === 32 && b.a.F === 8 && b.a.pA === 16 && b.a.pF === 8, b.a);
  check('depois = só as semanas fechadas (a aberta não entra)', b.d.n === 2 && b.d.A === 3 && b.d.F === 8, b.d);
  check('dias de trabalho sem folga, e o dia fechado fora', b.a.esc === 8 * 36 && b.d.esc === 30 + 24, [b.a.esc, b.d.esc]);
  check('atestado caiu e falta subiu', b.A.v === 'caiu' && b.F.v === 'subiu', [b.A, b.F]);
  check('falta em dia de loja fechada não conta, mas é avisada', b.fech.length === 1 && b.fech[0].dia === '2026-12-25' && b.fech[0].nome === 'Pessoa E Nova', b.fech);
  check('quem foi arquivado fica fora', !b.pes.some(x => /Saiu/.test(x[0])), b.pes);
  const bo = await loja(p, 'BOULEVARD');
  check('uma pessoa só faltando a semana inteira: os dias caem, a equipe não mudou', bo.F.v === 'igual' && bo.a.F === 48 && bo.d.F === 2 && bo.longoA.F === 48 && bo.longoD.F === 0, bo.F);
  const c = await loja(p, 'CAXIAS');
  check('semana sem escala salva não vira zero', c.d.n === 1 && JSON.stringify(c.falta) === '[50]', c);
  const g = await p.evaluate(() => { const d = gn5x2.atual(); return { sb: d.semBase.map(x => x.l.userKey), ls: d.lojas.map(x => x.l.userKey), a: d.tot.antes, d: d.tot.depois }; });
  check('quem nunca marcou nada fica fora do total, e a Maglia não aparece', JSON.stringify(g.sb) === '["ITAQUERA"]' && !g.ls.includes('MAGLIA') && g.ls.length === 3, g);
  check('total = soma das lojas com base', g.a.A === 32 + 8 + 8 && g.a.F === 8 + 48 && g.d.F === 8 + 2, g);
  let t = await txt(p);
  check('avisa que ainda é cedo com 2 semanas', /Ainda é cedo para concluir: 2 semanas fechadas/.test(t), t);
  check('diz os dois períodos', /14\/12 a 27\/12, contra as 8 semanas antes da 5x2 \(19\/10 a 13\/12\)/.test(t), t);
  check('avisos das lojas na lista', /Sem a escala salva em 21\/12/.test(t) && /1 falta marcada com a loja fechada/.test(t) && /Fora da conta: Itaquera\./.test(t), t);
  check('sem a linha de período do Painel', await p.evaluate(() => !document.querySelector('#dash-section .dash-period, #dash-section .per-btn')));
  check('uma barra por semana: 8 antes e 2 depois', await p.evaluate(() => [...document.querySelectorAll('.fx-card .fx-bar')].map(e => e.children.length).join()) === '10,10');
  if (process.env.GN_FOTOS) await p.screenshot({ path: process.env.GN_FOTOS + '/fx.png', fullPage: true });
  // Relatórios
  const w = await wpp(p);
  check('WhatsApp com resumo, lojas e atenção', /Faltas e atestados na escala 5x2/.test(w) && /• \*Bangu\*: atestado 4 → 1,5 🟢 \| falta 1 → 4 🔴/.test(w) && /Fora da conta.*Itaquera/.test(w), w);
  const pdf = await p.evaluate(() => { let h = ''; const o = window.gnRelatorioPDF; window.gnRelatorioPDF = x => { h = window.gnRelatorioHtml(x, false); }; gerarPDF5x2(); window.gnRelatorioPDF = o; return h; });
  check('PDF com lojas e semana a semana', /Semana a semana/.test(pdf) && /14\/12 \(5x2\)/.test(pdf) && /Boulevard/.test(pdf));
  check('WhatsApp e PDF sem nome de ninguém', !/Pessoa [A-F]|Pessoa &lt;/.test(w + pdf));
  { const q = await browser.newPage({ viewport: { width: 620, height: 900 } }); await q.setContent(pdf);
    check('no PDF nada passa da borda do cartão', await q.evaluate(() => [...document.querySelectorAll('.bq')].length === 3 && [...document.querySelectorAll('.bq')].every(e => { const r = e.getBoundingClientRect().right; return [...e.querySelectorAll('span,b')].every(c => c.getBoundingClientRect().right <= r); }))); await q.close(); }
  if (process.env.GN_FOTOS) { const q = await a.ctx.newPage(); await q.setContent(pdf); await q.screenshot({ path: process.env.GN_FOTOS + '/fx_pdf.png', fullPage: true }); await q.close(); }
  // Só a última
  await p.evaluate(() => document.querySelector('.fx-per[data-p="uma"]').click()); await p.waitForTimeout(200);
  b = await loja(p, 'BANGU'); check('"Só a última" conta uma semana', b.d.n === 1 && b.d.A === 1 && b.d.F === 4 && /21\/12 a 27\/12, contra/.test(await txt(p)), b.d);
  await p.evaluate(() => gn5x2.periodo('tudo')); await p.waitForTimeout(200);
  // Loja abre por cima
  check('o mesmo aviso em várias lojas sai numa linha só', await p.evaluate(() => { const d = gn5x2.atual(); d.lojas.forEach(x => { x.zerou = true; }); return (gn5x2.texto(d).match(/nenhuma falta nem atestado na última semana/g) || []).length === 1; }));
  await p.evaluate(() => document.querySelector('.fx-loja[data-loja="BANGU"]').click()); await p.waitForTimeout(400);
  const f = await p.evaluate(() => { const e = document.querySelector('#pt-folha .gav'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  check('tocar na loja abre por cima, com quem e quando', /Pessoa A 2 dias de atestado/.test(f) && /Pessoa C 4 faltas/.test(f) && /Pessoa E Nova, 25\/12/.test(f), f);
  check('nome com sinal de HTML aparece como texto', /Pessoa <b>F<\/b>/.test(f), f);
  if (process.env.GN_FOTOS) await p.screenshot({ path: process.env.GN_FOTOS + '/fx_folha.png' });
  check('nada gravado e nenhum erro', !a.escritas.length && !a.erros.length, [a.escritas, a.erros]); await a.ctx.close();

  // Quatro semanas fechadas: some o "ainda é cedo"; e o dia fechado antigo continua fora
  Object.assign(BANGU, { 51: sem(DEP, { 0: 'ooAPPPP' }), 52: sem(DEP), 53: sem(DEP) });
  a = await abrir({ agora: '2027-03-10T11:00:00-03:00', larg: 320 }); p = a.page; b = await loja(p, 'BANGU'); t = await txt(p);
  check('em 2027 as semanas seguem somando e o 25/12 continua fora', b.d.n === 5 && b.d.F === 8 && b.d.esc === 30 + 24 + 90 && !/Ainda é cedo/.test(t), b.d);
  check('tela de 320 px não rola para o lado', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.fx-card,.fx-loja')].every(e => e.scrollWidth <= e.clientWidth + 1)));
  await a.ctx.close();

  // Sem ler os dias fechados: não mostra conta errada
  a = await abrir({ cai: true }); p = a.page; t = await txt(p);
  check('falha de leitura avisa em vez de mostrar conta errada', /Não deu para ler os dias de loja fechada/.test(t) && !/Atestado/.test(t), t);
  a.est.cai = false; await p.evaluate(() => gn5x2.denovo()); await p.waitForTimeout(700);
  check('"Tentar de novo" traz a tela', /contra as 8 semanas antes/.test(await txt(p))); await a.ctx.close();
  a = await abrir({ larg: 1200 }); p = a.page; await p.evaluate(() => document.querySelector('.fx-loja[data-loja="BANGU"]').click()); await p.waitForTimeout(300);
  check('no computador o detalhe abre no lugar', await p.evaluate(() => !!document.querySelector('.fx-loja[data-loja="BANGU"] .fx-det') && !document.querySelector('#pt-folha .fx-det')) && !a.erros.length, a.erros);
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack + `\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
