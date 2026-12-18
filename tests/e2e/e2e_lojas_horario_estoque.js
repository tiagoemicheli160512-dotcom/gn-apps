// Horário do estoque no próprio app Lojas (_podeAcessarHorarioParaCargo), 18/12/2026:
// "agora eles folgam sábado e domingo ou seja não tem mais acesso ao app nesses dias, e o
//  horário de seg a sex é até 17h24". Antes: sáb 08h–12h e seg–sex até 17h00.
// Vale pra quem não é gestão (na prática, os estoquistas); gestão, GERAL e master passam.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-21T10:00:00');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + LOJAS);
  await p.waitForFunction(() => typeof _podeAcessarHorarioParaCargo === 'function', null, { timeout: 30000 });
  const em = async (iso, cargo, loja, master) => { await ctx.clock.setFixedTime(new Date(iso + '-03:00'));   // hora de Brasília
    return p.evaluate(([c, l, m]) => _podeAcessarHorarioParaCargo(c, l, m), [cargo || 'estoquista', loja || 'CAXIAS', !!master]); };
  // 21/12/2026 = segunda; 25/12 sexta; 26/12 sábado; 27/12 domingo
  const r = {
    seg0759: await em('2026-12-21T07:59:00'), seg0800: await em('2026-12-21T08:00:00'),
    seg1700: await em('2026-12-21T17:00:00'), seg1723: await em('2026-12-21T17:23:00'), seg1724: await em('2026-12-21T17:24:00'),
    sex1723: await em('2026-12-25T17:23:00'), sex1730: await em('2026-12-25T17:30:00'),
    sab0900: await em('2026-12-26T09:00:00'), sab1100: await em('2026-12-26T11:00:00'), dom1000: await em('2026-12-27T10:00:00'),
  };
  check('seg–sex: entra de 08:00 a 17:23 (17:00 ainda entra); 07:59 e 17:24 não',
    !r.seg0759 && r.seg0800 && r.seg1700 && r.seg1723 && !r.seg1724 && r.sex1723 && !r.sex1730, r);
  check('sábado fechado (antes abria 08h–12h) e domingo fechado', !r.sab0900 && !r.sab1100 && !r.dom1000, r);
  const g = {
    gerenteSab: await em('2026-12-26T10:00:00', 'gerente'), geralDom: await em('2026-12-27T10:00:00', 'estoquista', 'GERAL'),
    masterSab: await em('2026-12-26T10:00:00', 'estoquista', 'CAXIAS', true),
  };
  check('gestão, GERAL e master continuam entrando a qualquer hora', g.gerenteSab && g.geralDom && g.masterSab, g);
  const fonte = require('fs').readFileSync(LOJAS, 'utf8');
  check('mensagem de login fala 17h24 e fim de semana; nada de "sáb das 08h às 12h"',
    (fonte.match(/seg–sex das 08h às 17h24/g) || []).length >= 4 && !/sáb das 08h às 12h/.test(fonte), (fonte.match(/Acesso liberado[^']*/g) || []));
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close(); process.exit(falhou ? 1 : 0);
})();
