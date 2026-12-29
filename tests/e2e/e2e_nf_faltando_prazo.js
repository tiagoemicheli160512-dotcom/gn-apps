// Lojas › Entradas (29/12/2026): notas que faltam lançar separadas em travando, no prazo e antigas; a mais nova em cima.
const C = require('../_env'); const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, e) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || e === undefined ? '' : ' → ' + JSON.stringify(e).slice(0, 700))); c ? ok++ : falhou++; };
const nf = (numero, fornecedor, recebido_em, nota_valor) => ({ numero, nota_digitada: numero, fornecedor, recebido_em, nota_valor, recebido: nota_valor, itens: 1, situacao: 'falta' });
const ROWS = [nf('9001', 'ANTIGA A', '2026-11-10', 100), nf('9002', 'ANTIGA B', '2026-12-20', 200), nf('5001', 'TRAVA', '2026-12-21', 300), nf('5002', 'AMANHA', '2026-12-22', 400), nf('5003', 'PERTO', '2026-12-24', 50), nf('5004', 'HOJE', '2026-12-29', 60)];
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const x = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: process.env.FOTO_NF ? 2 : 1, timezoneId: 'America/Sao_Paulo' });
  await C.fixarRelogio(x, '2026-12-29T16:00:00-03:00');
  await x.route('**/*', r => /^(data|blob|file):/.test(r.request().url()) ? r.continue() : r.abort());
  await x.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await x.newPage(), erros = []; p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(e.message));
  await p.goto('file://' + (process.env.ARQ_LOJAS || C.pub('gn-lojas.html')));
  await C.esperarApp(p, ['entradasAll', '_nfFaltando'], ['goTab', 'render']);
  const ver = (rows, cargo) => p.evaluate(async ([rows, cargo]) => {
    loja = 'BOULEVARD'; usuarioAtual = { nome: 'Ana', cargo, loja }; abasPermitidas = null; Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
    _notaFiscalPendenciasAtivas = []; _atualizarTravaNotaFiscal = async () => {}; _carregarNfFaltando = async () => {};
    _nfFaltando = { loja, ts: Date.now(), rows, carregando: false }; if (typeof _nfSecAberta !== 'undefined') _nfSecAberta = {};
    document.querySelectorAll('body > div').forEach(d => { if (/overlay|trava|bloqueio/i.test(d.id || '')) d.remove(); });
    tab = 'entradas'; render();
  }, [rows, cargo || 'gerente']).then(est);
  await p.addStyleTag({ content: '#loginOverlay,#gn-vend-overlay,#gn-vendahist-faixa{display:none!important}' });
  const est = () => p.evaluate(() => { const el = document.getElementById('nfFaltando'); if (!el) return null;
    return { t: el.innerText.replace(/\s+/g, ' '), red: el.classList.contains('alert-red'), secs: [...el.querySelectorAll('.nf-sec')].map(s => ({ k: s.dataset.sec, ab: s.getAttribute('aria-expanded'), h: s.offsetHeight, vis: s.nextElementSibling.offsetHeight > 0, n: [...s.nextElementSibling.querySelectorAll('.nf-faltando-linha')].map(l => l.dataset.numero).join() })) }; });
  let r = await ver(ROWS); const sec = k => r.secs.find(s => s.k === k);
  if (!r.secs.length) { check('separa as notas por prazo', false, r); console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(1); }
  check('ordem das partes: travando, no prazo, antigas', r.secs.map(s => s.k).join() === 'trava,prazo,antigas', r.secs);
  check('cada nota na sua parte, a mais nova em cima', sec('trava').n === '5001' && sec('prazo').n === '5004,5003,5002' && sec('antigas').n === '9002,9001', r.secs);
  check('antigas começam fechadas; travando e no prazo, abertas', sec('trava').vis && sec('prazo').vis && !sec('antigas').vis, r.secs);
  check('título conta e soma só o que precisa lançar', /4 notas para lançar · R\$ 810,00/.test(r.t) && r.red, r.t);
  check('diz quando trava', /5001.*travando/.test(r.t) && /5002.*trava amanhã/.test(r.t) && /5003.*trava em 01\/01/.test(r.t) && /5004.*\(hoje\) trava em 06\/01/.test(r.t), r.t);
  // o prazo da tela é o mesmo da trava
  const cobra = await p.evaluate(rows => { const g = gnNfSemana, h = new Date('2026-12-29T12:00:00'); return rows.filter(r => Math.round((h - new Date(r.recebido_em + 'T12:00:00')) / 864e5) > g.NOTAS_DIAS && g.notaCobravel(r)).map(r => r.numero).join(); }, ROWS);
  check('"travando" bate com a regra da trava', cobra === sec('trava').n, cobra);
  check('botões de 44 px, nada passa da tela', r.secs.every(s => s.h >= 44) && await p.evaluate(() => document.getElementById('nfFaltando').getBoundingClientRect().right <= 360), r.secs);
  if (process.env.FOTO_NF) { await p.evaluate(() => document.getElementById('nfFaltando').scrollIntoView({ block: 'center' })); await p.screenshot({ path: process.env.FOTO_NF }); }
  await p.tap('.nf-sec[data-sec="antigas"]'); await p.tap('.nf-sec[data-sec="prazo"]'); r = await est();
  check('toque abre as antigas e fecha a outra', sec('antigas').vis && !sec('prazo').vis && /Não travam a loja/.test(r.t), r);
  await p.evaluate(() => render()); r = await est(); check('a tela se redesenha e continua como a pessoa deixou', sec('antigas').vis && !sec('prazo').vis, r.secs);
  await p.evaluate(() => { entradasAll['BOULEVARD|2026-12-21'] = [{ id: 'a', nf: '5001', insumo: 'X', qtd: 1, custoUnit: 1 }]; render(); }); r = await est();
  check('lançou a que travava: some a parte e o vermelho', !sec('trava') && !r.red && /3 notas para lançar/.test(r.t), r);
  r = await ver(ROWS.slice(0, 2)); check('só antigas: sem alarme', !r.red && /Nenhuma nota no prazo para lançar/.test(r.t) && r.secs.length === 1 && !r.secs[0].vis, r);
  r = await ver([ROWS[5]]); check('uma nota: texto no singular', /1 nota para lançar · R\$ 60,00/.test(r.t), r.t);
  r = await ver(ROWS, 'mestre'); check('mestre continua com o botão de liberar', await p.evaluate(() => document.querySelectorAll('#nfFaltando .nf-liberar').length) === 6);
  r = await ver([]); check('nada faltando: bloco não aparece', r === null, r);
  const js = erros.filter(e => !/createClient|supabase is not/.test(e)); check('nenhum erro de JavaScript', !js.length, js);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('FALHOU:', e); process.exit(1); });
