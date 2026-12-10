// Painel › 📈 Efeito das travas — o que entra sozinho na data (10/12/2026):
//  - 🧾 Nota por nota (trava 21/12): % das notas digitadas na Entrega lançadas em até 7 dias
//    (rpc gn_efeito_notas). Semana conta depois de fechada + 7 dias; antes da 1ª semana depois
//    (04/01/2027) fica em "📅 Programado" com a base que já existe.
//  - 🥩 Travas do registro (carnes, caixa…): dias-loja travados, base 30/11–27/12 × as 4 últimas
//    semanas fechadas. Entra em 25/01/2027. Entrega e NF ficam fora (têm medida própria).
// Três relógios: 10/12/2026, 05/01/2027 e 26/01/2027. Maglia fora. Só leitura.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const T = (d, h) => new Date(d + 'T' + h + ':00-03:00').toISOString();
const NT = (chave, semana, n1, n2, n3) => ({ chave, semana, n1, n2, n3 });
const NOTAS = [
  NT('caxias', '2026-11-16', 100, 0, 0),     // 5 semanas antes da trava: fora
  NT('caxias', '2026-11-23', 26, 18, 1), NT('bangu', '2026-11-23', 23, 17, 17), NT('maglia', '2026-11-23', 10, 0, 0),
  NT('caxias', '2026-11-30', 22, 17, 17), NT('bangu', '2026-11-30', 16, 9, 9),
  NT('caxias', '2026-12-21', 20, 19, 18), NT('bangu', '2026-12-21', 10, 10, 10),
  NT('caxias', '2026-12-28', 5, 0, 0),      // 28/12 + 14 = 11/01: em 05/01 ainda não conta
];
const R = (loja, tipo, dia) => ({ loja, tipo, dia, hard: false, primeiro_em: T(dia, '10:00'), resolvido_em: T(dia, '12:00') });
const REGBASE = [R('CAXIAS', 'carnes', '2026-12-01'), R('CAXIAS', 'carnes', '2026-12-01'), R('CAXIAS', 'carnes', '2026-12-02'), R('CAXIAS', 'carnes', '2026-12-03'),
  R('BANGU', 'carnes', '2026-12-10'), R('CAXIAS', 'caixa', '2026-12-04'), R('CAXIAS', 'entrega', '2026-12-04'), R('CAXIAS', 'entrega', '2026-12-05'),
  R('MAGLIA', 'carnes', '2026-12-04'), R('CAXIAS', 'carnes', '2026-12-28')];  // 28/12 é depois da base: fora
const TRAV = [R('CAXIAS', 'carnes', '2027-01-05'), R('BANGU', 'caixa', '2027-01-05'), R('BANGU', 'caixa', '2027-01-06'), R('BANGU', 'caixa', '2027-01-07'),
  R('BANGU', 'caixa', '2027-01-25'),   // semana atual (aberta): fora
  R('CAXIAS', 'nota_fiscal', '2027-01-06'), R('MAGLIA', 'caixa', '2027-01-06')];

async function rodar(browser, relogio) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, relogio);
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  if (!(await page.evaluate(() => typeof _eftNotas === 'function'))) { await ctx.close(); return null; }
  const r = await page.evaluate(async ([NOTAS, REGBASE, TRAV]) => {
    const out = { chamadas: [] }; const abertos = [];
    window.gnFetchJson = async (url, h, nome, fb, opts) => {
      out.chamadas.push({ nome, url, metodo: (opts && opts.method) || 'GET', body: opts && opts.body });
      if (nome === 'efeito:notas') return JSON.parse(JSON.stringify(NOTAS));
      if (nome === 'efeito:regbase') return JSON.parse(JSON.stringify(REGBASE));
      if (nome === 'efeito:travas') return JSON.parse(JSON.stringify(TRAV));
      if (/^efeito:/.test(nome)) return [];
      return fb === undefined ? [] : fb;
    };
    window.open = (u) => { abertos.push(decodeURIComponent(String(u).split('text=')[1] || '')); return null; };
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    _setDashTab('efeito');
    for (let i = 0; i < 50 && !document.querySelector('.eft-kpis'); i++) await new Promise(r => setTimeout(r, 100));
    const sec = document.getElementById('dash-section');
    const txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : '';
    out.kpis = txt(document.querySelector('.eft-kpis'));
    out.prog = [...document.querySelectorAll('.eft-prog')].map(e => e.dataset.id + ': ' + txt(e));
    out.nota = [...document.querySelectorAll('.eft-nota')].map(e => e.dataset.loja + ': ' + txt(e.querySelector('.eft-nota-num')));
    const cx = document.querySelector('.eft-nota[data-loja="CAXIAS"] [onclick]');
    if (cx) { cx.click(); out.serie = txt(document.querySelector('.eft-nota[data-loja="CAXIAS"] .eft-serie')); }
    out.reg = [...document.querySelectorAll('.eft-reg')].map(e => e.dataset.tipo + ': ' + txt(e.querySelector('.eft-reg-num')));
    const rc = document.querySelector('.eft-reg[data-tipo="carnes"] [onclick]');
    if (rc) { rc.click(); out.regSerie = txt(document.querySelector('.eft-reg[data-tipo="carnes"] .eft-serie')); }
    out.maglia = sec.textContent.includes('Maglia');
    out.estouro = [...sec.querySelectorAll('.eft-nota,.eft-reg,.eft-prog,.eft-kpis')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).length;
    out.pagLarg = document.documentElement.scrollWidth;
    gerarWppEfeito(); out.wpp = abertos.pop() || '';
    return out;
  }, [NOTAS, REGBASE, TRAV]);
  r.erros = erros;
  await ctx.close();
  return r;
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const a = await rodar(browser, '2026-12-10T14:00:00-03:00');
  if (!a) {
    console.log('FALHOU: nota por nota / programado não existem neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  const notasA = a.chamadas.find(c => c.nome === 'efeito:notas');
  const bodyA = notasA ? JSON.parse(notasA.body) : {};
  check('10/12: busca as notas desde 23/11 com o mapa userKey → slug (sem Maglia)', bodyA.p_de === '2026-11-23' && bodyA.p_ate === '2026-12-10' && bodyA.p_lojas.RANCHO === 'nova_iguacu' && bodyA.p_lojas['NOVA AMERICA'] === 'nova_america' && !bodyA.p_lojas.MAGLIA, bodyA);
  check('10/12: só leitura (POST só nos rpc do efeito) e sem buscar a base do registro', a.chamadas.filter(c => c.metodo === 'POST').every(c => /rpc\/gn_efeito_(travas|notas)$/.test(c.url)) && !a.chamadas.some(c => c.nome === 'efeito:regbase'), a.chamadas.map(c => c.metodo + ' ' + c.nome));
  check('10/12: nota por nota ainda não tem bloco nem KPI', a.nota.length === 0 && !/notas lançadas/.test(a.kpis), [a.nota, a.kpis]);
  check('10/12: 📅 Programado mostra nota por nota entrando em 04/01 com a base até agora (18 de 49, 37% — só a semana já fechada, sem Maglia)',
    a.prog.some(p => /^nota: .*21\/12.*entra em 04\/01.*18 de 49 \(37%\)/.test(p)), a.prog);
  check('10/12: 📅 Programado mostra carnes/caixa/validade entrando em 25/01', a.prog.some(p => /^registro: .*Carnes.*entra em 25\/01.*30\/11 a 27\/12/.test(p)), a.prog);
  check('10/12: travas do registro ainda sem bloco', a.reg.length === 0, a.reg);
  check('10/12: nenhum erro de JavaScript', a.erros.length === 0, a.erros);

  const b = await rodar(browser, '2027-01-05T10:00:00-03:00');
  check('05/01: KPI da rede 51% → 93% (antes 23/11–14/12, depois só 21/12; 28/12 ainda aberta)', /51% → 93%notas lançadas em até 7 dias/.test(b.kpis), b.kpis);
  check('05/01: lojas ordenadas pelo ganho — Caxias 38% → 90% (+52), Bangu 67% → 100% (+33)', b.nota[0] === 'CAXIAS: 38% → 90%+52' && b.nota[1] === 'BANGU: 67% → 100%+33' && b.nota.length === 2, b.nota);
  check('05/01: toque na loja mostra semana a semana (lançadas em 7 dias / digitadas)', /23\/11 1\/26/.test(b.serie) && /21\/12 18\/20/.test(b.serie) && !/28\/12/.test(b.serie) && !/16\/11/.test(b.serie), b.serie);
  check('05/01: nota por nota saiu do Programado; registro continua lá', !b.prog.some(p => /^nota:/.test(p)) && b.prog.some(p => /^registro:/.test(p)), b.prog);
  check('05/01: WhatsApp traz nota por nota', /Nota por nota/.test(b.wpp) && /Caxias: 38% → 90%/.test(b.wpp), b.wpp);
  check('05/01: Maglia fora', !b.maglia && !/Maglia/.test(b.wpp));
  check('05/01: nada estoura a tela do celular', b.estouro === 0 && b.pagLarg <= 390, [b.estouro, b.pagLarg]);
  check('05/01: nenhum erro de JavaScript', b.erros.length === 0, b.erros);

  const c = await rodar(browser, '2027-01-26T10:00:00-03:00');
  const base = c.chamadas.find(x => x.nome === 'efeito:regbase'), trav = c.chamadas.find(x => x.nome === 'efeito:travas');
  check('26/01: busca a base 30/11–27/12 e o registro desde 28/12', base && /dia=gte\.2026-11-30&dia=lte\.2026-12-27/.test(base.url) && base.metodo === 'GET' && /dia=gte\.2026-12-28/.test(trav.url), [base && base.url, trav && trav.url]);
  check('26/01: caixa 1 → 3 (piorou) no topo, carnes 4 → 1; entrega/NF/Maglia/dia repetido/semana aberta fora',
    c.reg.length === 2 && c.reg[0] === 'caixa: 1 → 3 +2' && c.reg[1] === 'carnes: 4 → 1 -3', c.reg);
  check('26/01: toque no tipo mostra por loja', /Caxias 3 → 1/.test(c.regSerie) && /Bangu 1 → 0/.test(c.regSerie), c.regSerie);
  check('26/01: Programado sumiu (tudo entrou)', c.prog.length === 0, c.prog);
  check('26/01: WhatsApp traz as travas do registro', /Travas do registro/.test(c.wpp) && /: 1 → 3/.test(c.wpp), c.wpp);
  check('26/01: nada estoura a tela do celular', c.estouro === 0 && c.pagLarg <= 390, [c.estouro, c.pagLarg]);
  check('26/01: nenhum erro de JavaScript', c.erros.length === 0, c.erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
