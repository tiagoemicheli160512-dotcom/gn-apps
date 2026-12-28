// RH › Financeiro lê todos os comprovantes, mesmo com mais de 1.000 na semana (25/12/2026).
//
// O banco devolve no máximo 1.000 linhas por consulta e não avisa. Com "Todas" as lojas a semana tem ~2.250
// comprovantes: metade não chegava, e caixas apareciam com valor pela metade na conferência e nos relatórios.
// O banco de mentira daqui corta igual ao de verdade. Lojas reais, valores inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const RH = process.env.ARQ_RH || C.pub('gn-rh.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); c ? ok++ : falhou++; };
const LJ = ['BANGU', 'CAXIAS', 'PEDREIRA', 'ITAQUERA'];
const FECH = [], COMP = [], DESP = [];
for (let d = 1; d <= 20; d++) LJ.forEach(l => FECH.push({ id: `${l}-${d}`, loja: l, data: `2026-12-${String(d).padStart(2, '0')}`, turno: 'NOITE', status: 'FECHADO', total_real: 100, total_sistema: 1000, repique: 0, venda_ifood: 0, venda_online: 0 }));
FECH.forEach(f => { for (let i = 0; i < 80; i++) COMP.push({ id: String(COMP.length).padStart(6, '0'), fechamento_id: f.id, bandeira: i % 2 ? 'Pix' : 'Visa Crédito', valor: 10 }); DESP.push({ id: 'd' + f.id, fechamento_id: f.id, categoria: 'outros', nome: 'Gelo', valor: 5 }); });
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: 1200, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await C.fixarRelogio(ctx, '2026-12-20T12:00:00-03:00');
  let cair = false; const paginas = [];
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), j = l => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(l) });
    const num = k => +((u.match(new RegExp('[?&]' + k + '=(\\d+)')) || [])[1] || 0), corta = l => l.slice(num('offset'), num('offset') + Math.min(num('limit') || 1000, 1000));
    if (/v1\/gn_caixa_fechamento/.test(u)) { const g = (u.match(/data=gte\.([\d-]+)/) || [])[1], a = (u.match(/data=lte\.([\d-]+)/) || [])[1], l = (u.match(/loja=eq\.([^&]*)/) || [])[1]; return j(corta(FECH.filter(f => f.data >= g && f.data <= a && (!l || f.loja === l)))); }
    const t = /v1\/gn_caixa_comprovante/.test(u) ? COMP : /v1\/gn_caixa_despesa/.test(u) ? DESP : null;
    if (t) {
      if (t === COMP) { paginas.push(num('offset')); if (cair && num('offset') >= 1000) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"caiu"}' }); }
      const ids = (u.match(/fechamento_id=in\.\(([^)]*)/) || ['', ''])[1].replace(/"/g, '').split(','); return j(corta(t.filter(c => ids.includes(c.fechamento_id))));
    }
    return j([]);
  });
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
  await p.goto('file://' + RH);
  await p.waitForFunction(() => { try { return typeof carregarFinanceiro === 'function' && S && LOJAS.length > 5; } catch (e) { return false; } }, null, { timeout: 25000 });
  const abre = () => p.evaluate(async () => {
    S.finSemana = getMondayOfWeek(new Date('2026-12-16T12:00:00')); S.finLoja = ''; S.tab = 'financeiro'; await carregarFinanceiro(); renderFinanceiro();
    return S.caixaSemana.map(r => [r.id, Object.values(S.caixaComprovantes[r.id] || {}).reduce((a, v) => a + v, 0)]);
  });
  let l = await abre();
  check('semana com 2.240 comprovantes: os 28 caixas com o valor cheio', l.length === 28 && l.every(x => x[1] === 800), l.filter(x => x[1] !== 800));
  check('a busca andou em páginas e parou no fim', String(paginas) === '0,1000,2000', paginas);
  check('sem aviso de falha quando veio tudo', await p.locator('#fin-incompleto').count() === 0);
  await p.evaluate(() => verConferencia('PEDREIRA', '2026-12-20', 'PEDREIRA-20')); await p.waitForTimeout(400);
  const m = (await p.locator('#modal-box').textContent()).replace(/\s+/g, ' ');
  check('a conferência do último caixa mostra Pix e Visa cheios', (m.match(/400,00/g) || []).length >= 2, m.slice(0, 300));
  await p.evaluate(() => fecharModal());
  const rel = await p.evaluate(async () => { const c = await _finFetchIntervalo('2026-12-01', '2026-12-31', null); return [c.rows.length, c.rows.filter(r => Object.values(c.comps[r.id] || {}).reduce((a, v) => a + v, 0) !== 800).length, Object.keys(c.desps).length]; });
  check('relatório do mês (6.400 comprovantes): todos os caixas certos', String(rel) === '80,0,80', rel);
  cair = true; l = await abre();
  check('página que falha: nenhum valor pela metade na tela', l.every(x => x[1] === 0), l.slice(0, 4));
  check('…e aparece o aviso com "Tentar de novo"', /não carregaram.*Tentar de novo/s.test(await p.locator('#fin-incompleto').textContent().catch(() => '')));
  await p.evaluate(() => { document.getElementById('modal-box').innerHTML = ''; return verConferencia('BANGU', '2026-12-15', 'BANGU-15'); });
  check('…e a conferência não abre com valor faltando', (await p.locator('#modal-box').textContent()) === '');
  check('relatório com falha avisa em vez de sair menor', await p.evaluate(() => _finFetchIntervalo('2026-12-01', '2026-12-31', null).then(() => false, () => true)));
  cair = false; l = await abre();
  check('voltou a internet: valores cheios e aviso some', l.every(x => x[1] === 800) && await p.locator('#fin-incompleto').count() === 0);
  check('sem erro de JavaScript', erros.length === 0, erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
