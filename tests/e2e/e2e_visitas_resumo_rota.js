// Painel › Visitas › 📌 Resumo e 🗺️ Cobertura (19/12/2026, pedido do dono): o supervisor vê só as lojas da rota
// dele (permissoes.lojas_supervisor, app Usuários); o mestre continua vendo todas. Mesma lista do
// resto do Painel (LOJAS_LISTA / _computeLojasVisiveis). Supervisor sem rota: todas, como antes.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

// Uma visita presencial antiga (20 dias) em Bangu, Caxias e Pedreira; Norte Shopping visitada ontem.
const VISITAS = [
  { loja: 'Bangu', data: '2026-11-29', hora_chegada: '10:00', tipo_visita: 'presencial', visitante: 'Anderson' },
  { loja: 'Caxias', data: '2026-11-29', hora_chegada: '10:00', tipo_visita: 'presencial', visitante: 'Anderson' },
  { loja: 'Pedreira', data: '2026-11-29', hora_chegada: '10:00', tipo_visita: 'presencial', visitante: 'Carlos' },
  { loja: 'Norte Shopping', data: '2026-12-18', hora_chegada: '10:00', tipo_visita: 'presencial', visitante: 'Carlos' },
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const resumo = async (sess) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 430, height: 950 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-19T13:00:00');
    await ctx.addInitScript(s => { try { localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ ts: Date.now() }, s))); } catch (e) {} }, sess);
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      const body = /gn_chk_visitas/.test(u) && /order=data\.desc/.test(u) ? VISITAS : [];
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    const p = await ctx.newPage(); p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + HOME);
    await p.waitForFunction(() => { try { return typeof abrirVisitasSupervisor === 'function' && typeof session !== 'undefined' && !!session && Array.isArray(LOJAS_LISTA); } catch (e) { return false; } }, null, { timeout: 30000 });
    await p.waitForTimeout(800);
    await p.evaluate(() => { _visSupView = 'resumo'; _coberturaVisData = null; return abrirVisitasSupervisor(); });
    await p.waitForFunction(() => /sem visita presencial/.test((document.getElementById('visitas-sup-content') || {}).innerText || ''), null, { timeout: 15000 });
    const r = await p.evaluate(() => ({
      txt: document.getElementById('visitas-sup-content').innerText,
      lista: LOJAS_LISTA.slice(),
    }));
    await p.evaluate(() => _setVisSupView('cobertura'));
    await p.waitForTimeout(400);
    r.cob = await p.evaluate(() => document.getElementById('visitas-sup-content').innerText);
    await ctx.close();
    return r;
  };

  // Supervisor com rota Bangu + Caxias + Norte Shopping.
  let r = await resumo({ id: 5, nome: 'Anderson', loja: 'GERAL', cargo: 'supervisor', permissoes: { lojas_supervisor: ['BANGU', 'CAXIAS', 'NORTE SHOPPING'] } });
  check('supervisor: a lista do Painel é a rota dele', r.lista.length === 3, r.lista);
  check('supervisor: Bangu e Caxias aparecem (20 dias sem visita)', /Bangu/.test(r.txt) && /Caxias/.test(r.txt), r.txt);
  check('supervisor: loja fora da rota NÃO aparece (Pedreira, Guarulhos, Itaquera)', !/Pedreira|Guarulhos|Itaquera|São Gonçalo/.test(r.txt), r.txt);
  check('supervisor: Cobertura só com as 3 da rota', /Bangu/.test(r.cob) && /Caxias/.test(r.cob) && /Norte Shopping/.test(r.cob) && !/Pedreira|Guarulhos|Itaquera|São Gonçalo|Maglia/.test(r.cob), r.cob);
  check('supervisor: Cobertura sem o ranking dos colegas', !/Visitas por supervisor/i.test(r.cob), r.cob);
  check('supervisor: conta 2 lojas atrasadas de 3', /^\s*2\s*$/m.test(r.txt) && /1 de 3 visitadas/.test(r.txt), r.txt.slice(0, 200));

  // Mestre: todas as que operam (sem a Maglia).
  r = await resumo({ id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } });
  check('mestre: vê as lojas de fora de qualquer rota (Pedreira, Guarulhos)', /Pedreira/.test(r.txt) && /Guarulhos/.test(r.txt), r.txt);
  check('mestre: Maglia continua fora', !/Maglia/i.test(r.txt), r.txt);
  check('mestre: Cobertura com todas (Pedreira, Guarulhos) e o ranking', /Pedreira/.test(r.cob) && /Guarulhos/.test(r.cob) && /Visitas por supervisor/i.test(r.cob), r.cob.slice(0, 300));
  const total = (r.txt.match(/(\d+) de (\d+) visitadas/) || [])[2];
  check('mestre: total = lojas operando sem a Maglia', Number(total) === r.lista.filter(k => k !== 'MAGLIA').length && Number(total) >= 10, { total, lista: r.lista });

  // Supervisor sem rota cadastrada: todas (comportamento de antes).
  r = await resumo({ id: 6, nome: 'Carlos', loja: 'GERAL', cargo: 'supervisor', permissoes: {} });
  check('supervisor sem rota: vê todas, como antes', /Pedreira/.test(r.txt) && /Guarulhos/.test(r.txt), r.txt.slice(0, 300));
  check('supervisor sem rota: Cobertura com todas, como antes', /Pedreira/.test(r.cob) && /Guarulhos/.test(r.cob), r.cob.slice(0, 300));

  check('sem erro de página', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
