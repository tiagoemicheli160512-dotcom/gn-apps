// Gorjetas › Equipe: a conta que liga a base de 90% ao líquido da equipe (pedido do dono, 02/01/2027).
// Cobra: cada linha, a soma fechar ao centavo com os cartões, a linha zerada sumir, saldo que fica, ninguém
// no rateio, mudar presença atualizar a conta, e caber em 320, 360 e no computador (novo e antigo).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + String(x).slice(0, 900)); };
const P = 'PRESENTE', F = 'FALTA';
const mk = (nome, i, dias) => ({ id: i, nome, tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'NOITE', horario: '16:00-00:00', dias: dias || Array(7).fill(P), turnos: Array(7).fill(null) });
const eq = d => [mk('ANA', 0), mk('BRUNO', 1, d), mk('CARLA', 2)], falta1 = [P, F, P, P, P, P, P];
const sem = (funcs, v, dist) => ({ funcs, brutos: Array(7).fill(v), dist, vDist: 0, saidas: [], saldoSaida: 0, _lastEdit: 1793213249950 });
// 40: retém. 41: recebe o saldo. 42 (atual): sem saldo nenhum. 39: todos com falta, distribuindo.
const ALL = { 39: sem([mk('ANA', 0, falta1)], 100, 'SIM'), 40: sem(eq(falta1), 300, 'NÃO'), 41: sem(eq(falta1), 600, 'SIM'), 42: sem(eq(), 500, 'SIM') };

async function abrir(browser, w, antigo) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, hasTouch: w < 768, isMobile: w < 768, locale: 'pt-BR' });
  await CAMINHOS.fixarRelogio(ctx, '2026-10-29T12:00:00');
  await ctx.route('**/rest/v1/**', r => { const q = r.request(), get = /gn_comissoes\?/.test(q.url()) && q.method() === 'GET';
    return r.fulfill({ status: 200, contentType: 'application/json', body: get ? JSON.stringify([{ all_data: ALL, rev: 1 }]) : /rpc/.test(q.url()) ? '{"ok":true,"rev":2}' : '[]' }); });
  const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(({ all, antigo }) => {
    localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo: 'gerente', loja: 'RANCHO', permissoes: { master: true, comissoes: true }, ts: Date.now() }));
    localStorage.setItem('gn_RANCHO_usuario', '"Teste"'); localStorage.setItem('gn_RANCHO_allData', JSON.stringify(all)); localStorage.setItem('gn_aviso_guia_v1', '1');
    ['gn_gj_menu', 'gn_gj_pc', 'gn_gj_folha'].forEach(k => antigo ? localStorage.setItem(k, 'antigo') : localStorage.removeItem(k));
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gate-presenca{display:none!important}'; document.head.appendChild(s); });
  }, { all: ALL, antigo });
  await page.goto('file://' + COM);
  await page.waitForFunction(() => { try { return LOJA === 'RANCHO' && !!state.allData['41'] && document.getElementById('app').style.display !== 'none'; } catch (e) { return false; } }, null, { timeout: 25000 });
  return { ctx, page, erros };
}
const ler = (page, i) => page.evaluate(async i => {
  if (i != null) { state.semIdx = i; state.tab = 'funcs'; render(); } await new Promise(r => setTimeout(r, 150));
  const el = document.getElementById('gj-conta'); if (!el) return { k: 'nada', soma: 1 };
  const n = t => Math.round(parseFloat(t.replace(/[^\d,]/g, '').replace(',', '.')) * 100) * (/−/.test(t) ? -1 : 1);
  const l = [...el.children].map(d => ({ k: d.dataset.k, r: d.children[0].textContent, t: d.children[1].textContent, v: n(d.children[1].textContent) }));
  const c = calcSemana(getWD(state.semIdx), getSaldoAntes(state.semIdx)), R = el.getBoundingClientRect(), h = document.querySelector('#gjm-hero .n');
  return { k: l.map(x => x.k).join(''), l, v: Object.fromEntries(l.map(x => [x.k, x.v])), soma: l.slice(0, -1).reduce((s, x) => s + x.v, 0) - l[l.length - 1].v,
    calc: Math.round(c.funcCalc.reduce((s, f) => s + f.liquido, 0) * 100), chip: document.getElementById('gj-tot-liq').textContent, hero: h && h.textContent,
    corta: R.right > innerWidth + .5 || [...el.querySelectorAll('span,b')].some(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.getBoundingClientRect().right > R.right), visto: R.height > 0, alt: R.height };
}, i);

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  try {
    for (const [w, antigo] of [[320, false], [360, false], [1024, true], [1366, false]]) {
      const { ctx, page, erros } = await abrir(browser, w, antigo), L = w + 'px' + (antigo ? ' antigo' : '') + ': ';
      const a = await ler(page, 42), b = await ler(page, 40), c = await ler(page, 41), d = await ler(page, 39);
      check(L + 'semana sem saldo: base, ADM e líquido', a.k === 'bdt' && a.v.b === 315000 && a.v.d === -5000 && a.v.t === 310000, JSON.stringify(a));
      check(L + 'Distribuir NÃO: mostra o que fica para a próxima', b.k === 'brdt' && b.v.r < 0, JSON.stringify(b));
      check(L + 'semana seguinte recebe o mesmo valor como saldo', c.k === 'badt' && c.v.a === -b.v.r, JSON.stringify(c));
      check(L + 'ninguém com direito ao rateio: a conta diz', d.k.includes('n') && d.v.n < 0, JSON.stringify(d));
      check(L + 'fecha ao centavo com os cartões', [a, b, c, d].every(x => Math.abs(x.soma) <= 2 && x.v.t === x.calc), [a, b, c, d].map(x => x.soma + '/' + x.v.t + '/' + x.calc).join(' '));
      check(L + 'aparece inteira, sem cortar', [a, b, c, d].every(x => x.visto && !x.corta), JSON.stringify([a.corta, b.corta, c.corta, d.corta]));
      // Mudar a presença pelo mesmo caminho do toque: conta, etiqueta e número grande acompanham.
      await ler(page, 41); await page.evaluate(() => updDia(0, 0, Object.assign(document.createElement('select'), { innerHTML: '<option selected>FALTA</option>' }))); const e = await ler(page);
      await ler(page, 40); await page.evaluate(() => updDia(0, 0, Object.assign(document.createElement('select'), { innerHTML: '<option selected>FALTA</option>' }))); const g = await ler(page);
      check(L + 'mudar a presença atualiza a conta', g.v.r < b.v.r && g.v.t === g.calc && e.v.t === e.calc && g.chip.replace(/\D/g, '') === String(g.v.t) && (!g.hero || g.hero.replace(/\D/g, '') === String(g.v.t)), JSON.stringify([b.v, g]));
      check(L + 'sem erro na página', !erros.length, erros.join(' | '));
      if (process.env.GN_FOTOS) { await ler(page, 41); await page.screenshot({ path: process.env.GN_FOTOS + '/conta_' + w + '.png' }); }
      await ctx.close();
    }
  } catch (err) { check('suíte rodou até o fim', false, String(err && err.message).replace(/\s+/g, ' ')); }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
