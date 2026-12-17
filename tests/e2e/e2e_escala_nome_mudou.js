// A trava da folga acha a pessoa pelo nome gravado no vínculo (permissoes.escala_nome).
// Quando a loja renomeia a linha na escala, a trava não achava ninguém na semana atual e
// usava a folga de uma semana VELHA (17/12/2026: Caxias, "Kelven SOUZA- garçom" virou
// "Kelven SOUZA" na semana 49; a semana 48 tinha folga no domingo e o Kelvin ia ser
// trancado no domingo 20/12 com a escala dizendo PRESENTE).
// Regra nova: vale a semana mais nova que TEM escala; dentro dela a pessoa é achada pelo
// nome exato, pelos nomes anteriores (_nomesAnteriores) ou por uma chave folgada única.
// Não achou: libera (a trava falha aberto).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const APP = process.env.ARQ_APP || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; };

// Domingo 20/12/2026: semana de índice 49 (14–20/12), dia 6.
const HOJE = '2026-12-20', SEM = 49, DOM = 6;
const P = 'PRESENTE', F = 'FOLGA';
const func = (nome, dias, extra) => Object.assign({ id: 0, nome, setor: 'Salão', ferias_ini: '', ferias_fim: '', dias }, extra || {});

const SEM48 = { funcs: [
  func('Kelven SOUZA- garçom', [P, P, F, P, P, P, F]),         // folga no domingo (semana velha)
  func('A.CAROLINA OLIVEIRA', [P, P, F, P, P, P, P]),           // trabalhava no domingo (semana velha)
  func('Sumiu DA ESCALA - gerente', [P, P, P, P, P, P, F]),     // não está na semana atual
  func('Patrícia ALVES - cozinha', [P, P, P, P, P, P, F]),
] };
const SEM49 = { funcs: [
  func('Kelven SOUZA', [P, F, F, P, P, P, P], { _nomesAnteriores: ['Kelven- garçom', 'Kelven SOUZA- garçom'] }),
  func('ACAROLINA OLIVEIRA ', [P, F, P, P, P, P, F]),           // renomeada SEM histórico gravado
  func('Patrícia ALVES - cozinha', [P, P, P, P, P, F, P]),
  func('Patrícia ALVES - salão', [P, P, P, P, P, P, F]),        // duas Patrícias ALVES
  func('Marcos VINICIUS - gerente', [P, P, P, P, P, P, F]),
  func('Luana - caixa', [P, P, P, P, P, P, F], { arquivado: true }),
] };

const sessao = (escala_nome, over) => Object.assign(
  { id: 99, nome: 'Fulano', loja: 'CAXIAS', cargo: 'gerente', permissoes: { escala_nome }, ts: Date.now() }, over || {});

async function abrir(browser, semanas) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 430, height: 950 } });
  await ctx.route('**/rest/v1/**', r => {
    const url = r.request().url();
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_comissoes/.test(url)) return json([semanas]);
    return json([]);
  });
  const page = await ctx.newPage();
  await page.goto('file://' + APP);
  await page.waitForFunction(() => !!window.gnEscalaAcesso, { timeout: 25000 });
  return { ctx, page };
}
const verificar = (page, sess) => page.evaluate(([s, hoje]) => gnEscalaAcesso.verificar(s, { hoje, semCache: true }), [sess, HOJE]);

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });

  const cal = await (async () => {
    const a = await abrir(browser, {});
    const r = await a.page.evaluate(h => ({ sem: gnEscalaAcesso._semIdx(new Date(h + 'T12:00:00')), dia: gnEscalaAcesso._diaIdx(new Date(h + 'T12:00:00')) }), HOJE);
    await a.ctx.close(); return r;
  })();
  check('20/12/2026 é a semana 49, domingo (dia 6)', cal.sem === SEM && cal.dia === DOM);

  const a = await abrir(browser, { '48': SEM48, '49': SEM49 });

  const kelvin = await verificar(a.page, sessao('Kelven SOUZA- garçom'));
  check('nome mudou na semana atual: NÃO usa a folga da semana velha (caso Kelvin, Caxias)', kelvin.bloqueado === false);

  const kelvinSab = await a.page.evaluate(s => gnEscalaAcesso.verificar(s, { hoje: '2026-12-15', semCache: true }), sessao('Kelven SOUZA- garçom'));
  check('…e acha ele pelos nomes anteriores: folga de terça 15/12 na semana atual tranca', kelvinSab.bloqueado === true && kelvinSab.motivo === 'folga');

  const carol = await verificar(a.page, sessao('A.CAROLINA OLIVEIRA', { loja: 'BANGU', cargo: 'sub_gerente' }));
  check('renomeada sem histórico ("A.CAROLINA" → "ACAROLINA"): vale a folga da semana atual', carol.bloqueado === true && carol.motivo === 'folga');

  const sumiu = await verificar(a.page, sessao('Sumiu DA ESCALA - gerente'));
  check('não está na semana atual: libera (antes trancava pela folga da semana 48)', sumiu.bloqueado === false);

  const patricia = await verificar(a.page, sessao('Patrícia ALVES - cozinha'));
  check('nome exato continua valendo mesmo com outra Patrícia ALVES na semana', patricia.bloqueado === false);
  const patriciaVaga = await verificar(a.page, sessao('PATRICIA ALVES'));
  check('chave folgada que casa com duas pessoas não chuta ninguém: libera', patriciaVaga.bloqueado === false);

  const marcos = await verificar(a.page, sessao('Marcos VINICIUS - gerente'));
  check('quem não mudou nada continua trancado na folga', marcos.bloqueado === true && marcos.motivo === 'folga');

  const luana = await verificar(a.page, sessao('Luana - caixa'));
  check('arquivado continua sem servir de base', luana.bloqueado === false);
  await a.ctx.close();

  // Herança: semana atual sem escala própria → vale a anterior (como o Check-list lê).
  const b = await abrir(browser, { '48': SEM48, '49': { funcs: [] } });
  const herdado = await verificar(b.page, sessao('Kelven SOUZA- garçom'));
  check('semana atual sem escala: herda a anterior (folga do domingo da 48 vale)', herdado.bloqueado === true && herdado.motivo === 'folga');
  await b.ctx.close();

  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
