// Data escrita um dia antes (25/12/2026): a contagem semanal de barris de segunda 28/12 dizia "Semana de
// 27/12". Data pura do banco ('AAAA-MM-DD') era lida em Londres; em Brasília caía na véspera. O mesmo
// acontecia na validade do barril (nessa tela) e no vencimento de boleto (tela e WhatsApp).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const fuso of ['America/Sao_Paulo', 'UTC']) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, timezoneId: fuso });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-28T10:00:00-03:00');
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e)));
    await page.goto('file://' + CAMINHOS.pub('gn-lojas.html'));
    await CAMINHOS.esperarApp(page, ['entradasAll', '_barrisSemItens'], ['fmt', '_renderTravaBarrisSemanal', 'buildVencimentosReport']);
    const v = await page.evaluate(() => {
      const r = { puro: fmt('2026-12-28'), ano: fmt('2027-01-01'), data: fmt(new Date(2026, 11, 28)), noite: fmt(new Date(2026, 11, 28, 23, 30)), iso: fmt('2026-12-28T15:00:00.000Z'), semana: fmt(getMonday(new Date())) };
      usuarioAtual = { nome: 'Teste', cargo: 'gerente', loja: 'BANGU' }; loja = 'BANGU';
      _barrisSemPendente = true; _barrisSemRodada = 'SEG'; _barrisSemSemanaIni = '2026-12-28';
      _barrisSemComparativo = { CLARO: 3, VINHO: 1, CO2_CHEIO: 1, CO2_VAZIO: 0, data: '2026-12-24' };
      _barrisSemItens = { CLARO: [{ status: 'CHEIO', validade: '2027-02-10' }], VINHO: [] };
      _renderTravaBarrisSemanal();
      const barris = [...document.querySelectorAll('div')].map(e => e.innerText || '').find(t => /Contagem semanal de barris/.test(t)) || '';
      r.barris = barris.replace(/\s+/g, ' ').slice(0, 900);
      entradasAll = { 'BANGU|2026-12-28': [{ fornecedor: 'AMBEV', nf: '10', dataNF: '2026-12-21', vencimento: '2026-12-28', qtd: 1, custoUnit: 10 }] };
      r.boleto = buildVencimentosReport().replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
      return r;
    });
    check(fuso + ': data pura fica no próprio dia', v.puro === '28/12/2026' && v.ano === '01/01/2027', v);
    check(fuso + ': data com hora continua igual', v.data === '28/12/2026' && v.noite === '28/12/2026' && v.iso === '28/12/2026' && v.semana === '28/12/2026', v);
    check(fuso + ': barris: semana, contagem anterior e validade certas', /Semana de 28\/12\/2026/.test(v.barris) && /24\/12\/2026/.test(v.barris) && /venc\. 10\/02\/2027/.test(v.barris), v.barris);
    check(fuso + ': boleto que vence hoje mostra o dia de hoje', /28\/12\/2026 Hoje!/.test(v.boleto) && /NF 10 · 21\/12\/2026/.test(v.boleto), v.boleto);
    check(fuso + ': nenhum erro de página', erros.length === 0, erros);
    await ctx.close();
  }
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: suíte morreu → ' + e.stack); process.exit(1); });
