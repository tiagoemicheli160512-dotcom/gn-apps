// "Outro ponto que acho que está em vigor se não tiver tem que está, tem que ter duas folgas
//  por semana agora pra todos." (18/12/2026) — decisão: a escala da LOJA toda, a partir da
//  semana de 21/12/2026.
//
// Cobra:
//  · gerente/sub travam se ALGUÉM da escala da semana tem menos de 2 FOLGA (com ou sem vínculo);
//  · a tela lista quem falta e quantas folgas tem; o botão leva pra aba Escala;
//  · ficam fora da conta: horista (tipo ou dia), dia de férias/afastamento/atestado/suspensão,
//    "não trabalhado", férias da aba Dados na semana, encerramento, desligado, escala incompleta;
//  · banco de horas NÃO conta como folga;
//  · estoquista/caixa, Maglia e GERAL não travam;
//  · antes de 21/12 continua a regra antiga (só a própria escala, 1 folga);
//  · semana atual sem escala salva: vale a última salva (até 6 semanas — Itaquera parou na 48).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

// Quarta 23/12/2026 = semana 50 (âncora 05/01/2026). Quarta 16/12 = semana 49.
const HOJE = '2026-12-23', SEM = 50, ANTES = '2026-12-16', SEM_ANTES = 49;
const P = 'PRESENTE', F = 'FOLGA';
const f = (nome, dias, extra) => Object.assign({ nome, setor: 'Salão', tipo: 'CLT / MENSALISTA', ferias_ini: '', ferias_fim: '', dias }, extra || {});
const OK2 = [P, F, P, P, P, P, F];
const BASE = () => [
  f('Junior LIMA', OK2, { setor: 'Gerência' }),
  f('Gilda COARITA', [F, P, P, P, F, P, P], { setor: 'Gerência' }),
  f('Horista TIPO', [P, P, P, P, P, P, P], { tipo: 'HORISTA' }),
  f('Horista DIA', ['HORISTA', 'HORISTA', P, P, P, P, P]),
  f('Entrou QUINTA', ['NÃO TRABALHADO', 'NÃO TRABALHADO', 'NÃO TRABALHADO', P, P, F, P]),
  f('Ferias DIA', [P, P, P, P, 'FÉRIAS', 'FÉRIAS', 'FÉRIAS']),
  f('Afastado SEG', ['AFASTAMENTO', P, P, P, P, P, P]),
  f('Ferias DADOS', [P, P, P, P, P, P, P], { ferias_ini: '2026-12-26', ferias_fim: '2027-01-10' }),
  f('Saindo ENC', [P, P, P, P, P, P, P], { encerramento_solicitado: true, encerramento_data: '2026-12-22' }),
  f('Desligado ARQ', [P, P, P, P, P, P, P], { arquivado: true }),
  f('Incompleta', [P, P, P]),
  f('', [P, P, P, P, P, P, P]),
];
const S = (nome, cargo, loja, id) => ({ id: id || 700 + (nome || '').length, nome: 'x', loja: loja || 'ITAQUERA', cargo, permissoes: nome ? { escala_nome: nome } : {}, ts: Date.now() });

async function abrir(browser, opts) {
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
  await CAMINHOS.fixarRelogio(ctx, (opts.hoje || HOJE) + 'T10:00:00-03:00');
  const estado = { semanas: opts.semanas || { [SEM]: { funcs: BASE() } } };
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url());
    if (/gn_comissoes/.test(u) && /all_data->/.test(u)) {
      const out = {};
      (u.match(/all_data->"(\d+)"/g) || []).forEach(m => { const k = m.match(/\d+/)[0]; out[k] = estado.semanas[k] || null; });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([out]) });
    }
    if (/pgrst\.object/.test(String(r.request().headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  if (opts.sessao) await page.addInitScript(s => { localStorage.clear(); localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({}, s, { ts: Date.now() }))); }, opts.sessao);
  await page.goto('file://' + HOME);
  await page.waitForFunction(() => !!window.gnEscalaAcesso, null, { timeout: 30000 });
  return { ctx, page, erros, estado };
}
const ver = (page, s, hoje) => page.evaluate(([s, h]) => gnEscalaAcesso.verificar(s, { hoje: h, semCache: true }), [s, hoje || HOJE]);

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const todos = [];
  const a = await abrir(browser);
  if (!(await a.page.evaluate(() => typeof gnEscalaAcesso._equipeSemDuasFolgas === 'function'))) {
    console.log('FALHOU: a regra das 2 folgas da equipe não existe neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }

  // 1) Equipe toda em ordem (só quem fica fora da conta está "sem folga"): ninguém trava.
  let r = await ver(a.page, S('Junior LIMA', 'gerente'));
  check('equipe com 2 folgas (e os de fora da conta sem folga): gerente entra', !r.bloqueado, r);

  // 2) Uma pessoa com 1 folga e outra com banco de horas no lugar da folga.
  a.estado.semanas[SEM].funcs.push(f('Maria UMA', [P, F, P, P, P, P, P]));
  a.estado.semanas[SEM].funcs.push(f('Joao BANCO', [P, F, P, P, P, 'BANCO DE HORAS', P]));
  r = await ver(a.page, S('Junior LIMA', 'gerente'));
  const nomes = (r.equipe || []).map(p => p.nome + ':' + p.folgas).sort();
  check('alguém da loja com 1 folga: gerente trava (sem_folga + lista)', r.bloqueado && r.motivo === 'sem_folga' && nomes.join(',') === 'Joao BANCO:1,Maria UMA:1', r);
  check('…a própria escala do gerente está certa e mesmo assim trava (a regra é da loja)', r.bloqueado);
  const rSub = await ver(a.page, S('Gilda COARITA', 'sub_gerente'));
  check('sub-gerente também trava', rSub.bloqueado && rSub.motivo === 'sem_folga', rSub);
  const rSemV = await ver(a.page, S('', 'gerente', 'ITAQUERA', 901));
  check('gerente SEM vínculo com a escala também trava (a regra é da loja)', rSemV.bloqueado && rSemV.motivo === 'sem_folga', rSemV);
  const rEst = await ver(a.page, Object.assign(S('', 'estoquista', 'ITAQUERA', 902)));
  const rCx = await ver(a.page, S('', 'caixa', 'ITAQUERA', 903));
  check('estoquista e caixa não são travados por isso', !rCx.bloqueado && (!rEst.bloqueado || rEst.origem === 'horario'), [rEst, rCx]);
  const rMag = await ver(a.page, S('', 'gerente', 'MAGLIA', 904));
  const rGer = await ver(a.page, S('', 'supervisor', 'GERAL', 905));
  check('Maglia e GERAL fora', !rMag.bloqueado && !rGer.bloqueado, [rMag, rGer]);

  // 3) Função pura: cada caso de fora da conta isolado.
  const pura = await a.page.evaluate(([fs, seg]) => gnEscalaAcesso._equipeSemDuasFolgas({ funcs: fs }, seg).map(p => p.nome), [BASE(), '2026-12-21']);
  check('fora da conta: horista, NT, férias, afastamento, férias da aba Dados, encerramento, desligado, incompleta', pura.length === 0, pura);
  const dadosFora = await a.page.evaluate(([fs, seg]) => gnEscalaAcesso._equipeSemDuasFolgas({ funcs: fs }, seg).map(p => p.nome),
    [[f('Ferias VELHA', [P, P, P, P, P, P, P], { ferias_ini: '2026-11-01', ferias_fim: '2026-11-20' })], '2026-12-21']);
  check('…férias da aba Dados de outro mês NÃO tiram da conta', dadosFora.join() === 'Ferias VELHA', dadosFora);

  // 4) Antes de 21/12: regra antiga (só a própria escala, 1 folga).
  a.estado.semanas[SEM_ANTES] = { funcs: a.estado.semanas[SEM].funcs };
  const rAntes = await ver(a.page, S('Junior LIMA', 'gerente'), ANTES);
  check('semana de 14/12 (antes de 21/12): a equipe ainda não trava', !rAntes.bloqueado, rAntes);
  a.estado.semanas[SEM_ANTES] = { funcs: [f('Junior LIMA', [P, P, P, P, P, P, P])] };
  const rAntes2 = await ver(a.page, S('Junior LIMA', 'gerente'), ANTES);
  check('…e a regra antiga continua (gerente sem nenhuma folga trava)', rAntes2.bloqueado && rAntes2.motivo === 'sem_folga' && !rAntes2.equipe, rAntes2);
  todos.push(...a.erros); await a.ctx.close();

  // 5) Herança: a semana atual não foi salva; vale a última (semana 47, 3 semanas atrás).
  const h = await abrir(browser, { semanas: { 47: { funcs: [f('Junior LIMA', OK2), f('Seis POR UM', [P, P, P, P, P, P, F])] } } });
  const rH = await ver(h.page, S('Junior LIMA', 'gerente'));
  check('semana atual sem escala: vale a última salva (sem. 47) e trava', rH.bloqueado && rH.herdada && (rH.equipe || []).length === 1, rH);
  todos.push(...h.erros); await h.ctx.close();

  // 6) A tela.
  const t = await abrir(browser, { sessao: S('Junior LIMA', 'gerente'), semanas: { [SEM]: { funcs: BASE().concat([f('Maria UMA', [P, F, P, P, P, P, P])]) } } });
  await t.page.waitForSelector('#gn-escala-bloqueio', { timeout: 10000 }).catch(() => {});
  const tela = await t.page.evaluate(() => { const e = document.getElementById('gn-escala-bloqueio'); return e ? { txt: e.innerText.replace(/\s+/g, ' '), marcar: (e.querySelector('#gn-eb-marcar') || {}).innerText || '' } : null; });
  check('tela: "2 folgas na semana" e o nome de quem falta', tela && /2 folgas na semana/.test(tela.txt) && /Maria UMA — 1 folga/.test(tela.txt), tela);
  check('…botão "Corrigir a escala agora"', tela && /Corrigir a escala agora/.test(tela.marcar), tela);
  t.estado.semanas[SEM].funcs[t.estado.semanas[SEM].funcs.length - 1].dias = [P, F, P, P, P, P, F];
  await t.page.click('#gn-eb-retry');
  await t.page.waitForTimeout(800);
  check('…corrigiu e tocou em verificar de novo: libera', !(await t.page.evaluate(() => !!document.getElementById('gn-escala-bloqueio'))));
  todos.push(...t.erros); await t.ctx.close();

  check('nenhum erro de JavaScript', todos.length === 0, todos);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
