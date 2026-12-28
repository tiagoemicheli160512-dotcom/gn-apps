// Caixa › Fechar › COVER DA BANDA (28/12/2026, pedido do dono): o cover é lançado no próprio Caixa, o app multiplica por
// R$ 7 e grava no MESMO registro que Bandas, Check-list e Painel leem (gn_trios_agenda). Cobra:
//  - só em dia com banda; Maglia, dia sem banda e modo consulta: nada;
//  - "Tocou" + quantidade grava presença, quantidade, valor e quem lançou; só mostra salvo se o banco devolveu a linha;
//  - "Não veio" exige motivo e senha de gerente ou sub (cargo caixa não assina);
//  - antes do show não lança; show que não terminou não trava o fechamento;
//  - duas bandas: um número só, somado uma vez; outra pessoa lançou no meio-tempo = pergunta;
//  - quantidade fora do normal pergunta e nunca impede;
//  - o que está digitado sobrevive ao redesenho de 30 s; digitado e não salvo não fecha o caixa;
//  - Check-list › Banda mostra o cover da agenda, mesmo com a cópia do dia em 0.
// Contraprova: ARQ=<gn-caixa.html antigo> falha no começo (não existe #secCover); ARQ_CHK antigo falha na aba Banda.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ || CAMINHOS.pub('gn-caixa.html');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 500)); };
const DIA = '2027-01-03';   // domingo
const banda = o => Object.assign({ id: 'b1', loja: 'bangu', data: DIA, artista: 'Trio Exemplo', cache: 900, horario_inicio: '13:00', horario_fim: '17:00',
  presenca_confirmada: false, banda_nao_veio: false, couver_qtd: 0, couver_valor: 0, couver_lancado_em: null, couver_lancado_por: null }, o || {});
// 10 domingos e 10 sábados inventados.
const HIST = []; for (let i = 1; i <= 10; i++) { const d = new Date(DIA + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 7 * i); HIST.push({ data: d.toISOString().slice(0, 10), couver_qtd: 140 + i }); d.setUTCDate(d.getUTCDate() - 1); HIST.push({ data: d.toISOString().slice(0, 10), couver_qtd: 60 + i }); }

async function abrir(browser, hora, rows, op) {
  op = op || {};
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: op.largura || 360, height: 760 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, hora);
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_cx_menu'); } catch (e) {} });
  const db = { rows, patches: [], aud: [], falha: false, vazio: false, lerFalha: false, logins: [] };
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), u = decodeURIComponent(q.url()), J = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/verificar_login/.test(u)) { const b = JSON.parse(q.postData()); db.logins.push(b); return J(b.p_senha !== 'certa' ? [] : [{ nome: b.p_nome, cargo: b.p_nome === 'Bia' ? 'sub_gerente' : 'caixa' }]); }
    if (/gn_chk_auditoria/.test(u)) { if (q.method() === 'POST') db.aud.push(JSON.parse(q.postData())); return J([]); }
    if (/gn_trios_agenda/.test(u)) {
      if (q.method() === 'PATCH') {
        if (db.falha) return r.abort();
        const id = /id=eq\.([^&]+)/.exec(u)[1], b = JSON.parse(q.postData()); db.patches.push({ id, b });
        if (db.vazio) return J([]);
        const l = db.rows.find(x => x.id === id); if (!l) return J([]); Object.assign(l, b); return J([l]);
      }
      if (db.lerFalha) return r.fulfill({ status: 500, body: '{}' });
      if (/data=gte/.test(u)) return J(HIST);
      return J(db.rows);
    }
    return J([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  const dial = { msgs: [], resp: true }; page.on('dialog', d => { dial.msgs.push(d.message()); dial.resp ? d.accept() : d.dismiss(); });
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof renderTudo === 'function' && typeof S === 'object' && typeof fecharCaixa === 'function'; } catch (e) { return false; } }, null, { timeout: 20000 });
  await page.evaluate(([dia, loja, consulta]) => {
    S.user = { nome: 'Leo', cargo: 'caixa' }; S.loja = loja; S.turnoSel = 'NOITE'; S.modoConsulta = consulta;
    S.fech = { id: 'f1', loja, data: dia, turno: 'NOITE', status: 'ABERTO', operador: 'Leo', suprimento_inicial: 700, repique: 0, sem_cancelamento_por: 'G', sem_transferencia_por: 'G', sem_nota10_por: 'G' };
    S.comprovantes = [{ id: 'c1', bandeira: 'Pix', valor: 100 }]; S.saidas = []; S.supr = []; S.notas10 = []; S.cancel = []; S.transf = [];
    ['telaLogin', 'telaTurno', 'telaHome'].forEach(i => document.getElementById(i)?.classList.add('hidden')); document.getElementById('app').classList.remove('hidden');
    renderTudo(); irPara('fechar');
  }, [DIA, op.loja || 'BANGU', !!op.consulta]);
  await page.waitForTimeout(500);
  return { ctx, page, db, erros, dial, fim: async nome => { check(nome + ': nenhum erro de JavaScript', erros.length === 0, erros); await ctx.close(); } };
}
const ver = p => p.evaluate(() => { const s = document.getElementById('secCover'); return { vis: s.style.display !== 'none' && s.getBoundingClientRect().height > 0, txt: s.innerText, pre: document.getElementById('preFecharCheck').textContent, falta: (document.getElementById('cxm-falta') || {}).textContent || '', larg: document.documentElement.scrollWidth, msg: (document.getElementById('coverMsg') || {}).textContent }; });
const toque = async (t, sel) => { await t.page.locator(sel).first().tap(); await t.page.waitForTimeout(350); };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  let t = await abrir(browser, DIA + 'T22:00:00', [banda()]);
  if (!(await t.page.evaluate(() => !!document.getElementById('secCover')))) { console.log('FALHOU: o Caixa não tem o cover da banda (contraprova esperada)\n\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  let v = await ver(t.page);
  check('dia de banda: aparece com o trio e o horário', v.vis && /Trio Exemplo/.test(v.txt) && /03\/01 · 13:00 às 17:00/.test(v.txt), v);
  check('entra na lista do que falta, com Ir', /Cover da banda: falta responder/.test(v.falta), v.falta);
  check('cabe em 360 px', v.larg <= 360, v.larg);
  await toque(t, '[data-cv=tocou]');
  await t.page.fill('#coverQtd', '1a50'); await t.page.waitForTimeout(100);
  check('só aceita número e multiplica por 7', (await t.page.inputValue('#coverQtd')) === '150' && /1\.050,00/.test((await ver(t.page)).txt));
  check('tocou e digitou: nada foi gravado ainda', t.db.patches.length === 0);
  await t.page.evaluate(() => { renderTudo(); renderFechar(); });
  check('redesenho de 30 s não apaga o digitado nem tira o cursor', await t.page.evaluate(() => document.getElementById('coverQtd').value === '150' && document.activeElement.id === 'coverQtd'));
  t.db.falha = true; await toque(t, '[data-cv=salvar]'); v = await ver(t.page);
  check('sem internet: diz que não salvou e guarda o número na tela', /Não salvou/.test(v.msg) && !/✓/.test(v.txt) && (await t.page.inputValue('#coverQtd')) === '150', v);
  t.db.falha = false; t.db.vazio = true; await toque(t, '[data-cv=salvar]'); v = await ver(t.page);
  check('banco não devolveu a linha: não mostra como salvo', /Não salvou/.test(v.msg) && !/✓/.test(v.txt), v);
  t.db.vazio = false; await toque(t, '[data-cv=salvar]'); v = await ver(t.page);
  const g = t.db.rows[0];
  check('salvo: quantidade, valor, presença, hora e quem', g.couver_qtd === 150 && g.couver_valor === 1050 && g.presenca_confirmada === true && g.presenca_confirmada_por === 'Leo' && !!g.couver_lancado_em && g.couver_lancado_por === 'Leo', g);
  check('mostra ✓ 150 covers e R$ 1.050,00', /✓ 150 covers/.test(v.txt) && /1\.050,00/.test(v.txt) && /Leo/.test(v.txt), v.txt);
  check('sai da lista do que falta', !/Cover da banda/.test(v.falta) && /Cover da banda lançado \(150\)/.test(v.pre), v);
  check('150 é normal: não perguntou', t.dial.msgs.length === 0, t.dial.msgs);
  check('auditoria com origem Caixa', t.db.aud.some(a => a.acao === 'COVER_CAIXA' && a.detalhes.qtd === 150 && a.usuario === 'Leo'), t.db.aud);
  check('não mexe no total recebido', await t.page.evaluate(() => totEntradas()) === 100);
  // Corrigir: fora do normal e valor em reais no lugar da quantidade.
  await toque(t, '[data-cv=corrigir]');
  check('corrigir vem com o número lançado', (await t.page.inputValue('#coverQtd')) === '150');
  t.dial.resp = false; await t.page.fill('#coverQtd', '1050'); await toque(t, '[data-cv=salvar]');
  check('1050 pergunta e lembra que pode ser o valor em reais (150)', t.dial.msgs.length === 1 && /1050 covers/.test(t.dial.msgs[0]) && /são 150 covers/.test(t.dial.msgs[0]), t.dial.msgs);
  check('Cancelar não grava', t.db.rows[0].couver_qtd === 150);
  t.dial.resp = true; await t.page.fill('#coverQtd', '14'); await toque(t, '[data-cv=salvar]');
  check('muito abaixo do normal: pergunta, e com OK grava (não trava)', t.dial.msgs.length === 2 && t.db.rows[0].couver_qtd === 14 && t.db.rows[0].couver_valor === 98, t.dial.msgs);
  // Outro aparelho mudou no meio-tempo.
  await toque(t, '[data-cv=corrigir]'); await t.page.fill('#coverQtd', '160');
  Object.assign(t.db.rows[0], { couver_qtd: 155, couver_valor: 1085, couver_lancado_por: 'Rita' });
  t.dial.resp = false; await toque(t, '[data-cv=salvar]'); v = await ver(t.page);
  check('outra pessoa lançou 155 no meio-tempo: pergunta e, com Cancelar, fica o dela', /Já tem 155 covers.*Rita/.test(t.dial.msgs[2] || '') && t.db.rows[0].couver_qtd === 155 && /155 covers/.test(v.txt), [t.dial.msgs, v.txt]);
  await t.fim('fluxo principal');

  // Zero e digitado sem salvar.
  t = await abrir(browser, DIA + 'T22:00:00', [banda()]);
  await toque(t, '[data-cv=tocou]'); await toque(t, '[data-cv=salvar]');
  check('sem quantidade: pede, não grava', /Digite a quantidade/.test((await ver(t.page)).msg) && !t.db.patches.length);
  await t.page.fill('#coverQtd', '0'); await toque(t, '[data-cv=salvar]');
  check('zero confirma e vale como resposta', /Nenhum cover/.test(t.dial.msgs[0] || '') && !!t.db.rows[0].couver_lancado_em && t.db.rows[0].couver_qtd === 0);
  await toque(t, '[data-cv=corrigir]'); await t.page.fill('#coverQtd', '120');
  await t.page.evaluate(() => fecharCaixa()); await t.page.waitForTimeout(300);
  check('digitado e não salvo: o fechamento avisa', /não foi salva/.test(await t.page.textContent('#fecharErro')));
  await t.fim('zero');

  // Não veio.
  t = await abrir(browser, DIA + 'T11:00:00', [banda()]);
  v = await ver(t.page);
  check('antes do show: "Tocou" apagado e explica a hora', (await t.page.locator('[data-cv=tocou]').isDisabled()) && /começa às 13:00/.test(v.txt), v.txt);
  check('antes de terminar: não entra no que falta', !/Cover da banda/.test(v.falta), v.falta);
  await toque(t, '[data-cv=nao]');
  const assina = async (m, n, s) => { await t.page.fill('[data-cvi=motivo]', m); await t.page.fill('[data-cvi=nome]', n); await t.page.fill('[data-cvi=senha]', s); await toque(t, '[data-cv=assinaNao]'); return (await ver(t.page)).msg; };
  check('sem motivo: pede', /motivo/.test(await assina('', 'Bia', 'certa')) && !t.db.logins.length);
  check('senha errada: não grava', /incorretos/.test(await assina('Banda cancelou', 'Bia', 'x')) && !t.db.patches.length);
  check('cargo caixa não assina', /não tem cargo/.test(await assina('Banda cancelou', 'Leo', 'certa')) && !t.db.patches.length);
  await assina('Banda cancelou', 'Bia', 'certa'); v = await ver(t.page);
  check('sub-gerente assina: grava como o Check-list', t.db.rows[0].banda_nao_veio === true && t.db.rows[0].banda_nao_veio_motivo === 'Banda cancelou' && t.db.rows[0].banda_nao_veio_por === 'Bia' && t.db.rows[0].presenca_confirmada === false, t.db.rows[0]);
  check('mostra "Não veio" e não pede quantidade', /Não veio/.test(v.txt) && !/covers ×/.test(v.txt) && /banda não veio/.test(v.pre), v);
  check('senha não vai pra auditoria', !JSON.stringify(t.db.aud).includes('certa') && t.db.aud.some(a => a.acao === 'BANDA_NAO_VEIO'), t.db.aud);
  await toque(t, '[data-cv=volta]');
  check('desfazer "não veio" também pede gerente ou sub', /gerente ou sub confirma/.test((await ver(t.page)).txt));
  await t.fim('não veio');

  // Duas bandas; a segunda respondida depois do cover lançado.
  t = await abrir(browser, DIA + 'T23:30:00', [banda({ banda_nao_veio: false }), banda({ id: 'b2', artista: 'Trio Noite', horario_inicio: '19:00', horario_fim: '23:00' })]);
  await toque(t, '[data-cv=tocou][data-id=b1]'); await t.page.fill('#coverQtd', '180'); await toque(t, '[data-cv=salvar]');
  check('duas bandas: pede a resposta das duas', /cada banda/.test((await ver(t.page)).msg) && !t.db.patches.length);
  await toque(t, '[data-cv=tocou][data-id=b2]'); await toque(t, '[data-cv=salvar]');
  check('o número do dia vai uma vez só', t.db.rows[0].couver_qtd === 180 && t.db.rows[1].couver_qtd === 0 && t.db.rows.every(r => r.presenca_confirmada && r.couver_lancado_em), t.db.rows);
  t.db.rows[1].presenca_confirmada = false; await t.page.evaluate(() => gnCaixaCover.carregar()); await t.page.waitForTimeout(300);
  await toque(t, '[data-cv=tocou][data-id=b2]');
  check('segunda banda respondida depois: abre o total pra conferir, com botão de salvar', (await t.page.inputValue('#coverQtd')) === '180' && await t.page.locator('[data-cv=salvar]').isVisible());
  await t.fim('duas bandas');

  // A trava do fechamento leva até o bloco.
  t = await abrir(browser, DIA + 'T22:00:00', [banda()]);
  await t.page.evaluate(() => fecharCaixa()); await t.page.waitForTimeout(300);
  check('fechar sem responder: barra e aponta pra cá', /Trio: confirme/.test(await t.page.textContent('#fecharErro')) && !/Check-list/.test(await t.page.textContent('#fecharErro')));
  await toque(t, '#btnIrCover'); await t.page.waitForTimeout(500);
  check('o botão leva até o cover', await t.page.evaluate(() => { const r = document.getElementById('secCover').getBoundingClientRect(); return r.top > -60 && r.top < innerHeight - 100; }));
  await t.page.evaluate(() => { S.fech.status = 'FECHADO'; renderFechar(); });
  check('caixa fechado: sem botões', (await t.page.locator('#secCover button').count()) === 0);
  await t.fim('fechamento');

  // Onde não vale.
  for (const [n, rows, op] of [['dia sem banda', [], {}], ['Maglia', [banda()], { loja: 'MAGLIA' }], ['modo consulta', [banda()], { consulta: true }]]) {
    t = await abrir(browser, DIA + 'T22:00:00', rows, op); check(n + ': não aparece', !(await ver(t.page)).vis); await t.fim(n);
  }
  const pura = await (async () => { t = await abrir(browser, DIA + 'T22:00:00', []); const r = await t.page.evaluate(() => { const h = [1, 2, 3].map(i => ({ data: '2026-12-0' + i, q: 100 })); return gnCaixaCover.foraDoNormal(900, '2027-01-03', h); }); await t.ctx.close(); return r; })();
  check('menos de 4 dias de histórico: não compara', pura === '');

  // Check-list › Banda lê a agenda.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await CAMINHOS.fixarRelogio(ctx, '2027-01-04T12:00:00');
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  let agFalha = false;
  await ctx.route('**/rest/v1/**', r => { const u = decodeURIComponent(r.request().url()); let b = [];
    if (/gn_trios_agenda/.test(u)) { if (agFalha) return r.fulfill({ status: 500, body: '{}' }); if (/data=gte/.test(u)) b = [banda({ couver_qtd: 150, couver_valor: 1050 }), banda({ id: 'x', data: '2027-01-02', artista: 'Trio Sábado', cache: 800, couver_qtd: 90 }), banda({ id: 'y', data: '2027-01-09', artista: 'Trio Futuro' })]; }
    else if (/checklist_diario/.test(u) && /banda/.test(u) && /data_operacao=gte/.test(u)) b = [{ data_operacao: DIA, banda: { nome: 'Trio Exemplo', valor: 900, consumo: 200, qtd_couvert: 0 } }];
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) }); });
  const pg = await ctx.newPage(); const er = []; pg.on('pageerror', e => er.push(String(e.message || e)));
  await pg.goto('file://' + CHK);
  await pg.waitForFunction(() => { try { return typeof carregarBandaTab === 'function' && typeof _bandaCalc === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  const ler = () => pg.evaluate(async () => { hideLogin(); LOJA = 'Bangu'; state.data = '2027-01-04'; state.banda = { nome: '', valor: 0, consumo: 0, qtd_couvert: 0 }; document.getElementById('banda-filtro-ini').value = '2026-12-28'; document.getElementById('banda-filtro-fim').value = '2027-01-10'; await carregarBandaTab(true); return _bandaTabRows.map(r => [r.data_operacao, r.banda.nome, _bandaCalc(r).qtd, _bandaCalc(r).rec, _bandaCalc(r).desc]); });
  let l = await ler();
  check('Check-list › Banda: 150 da agenda, com a cópia do dia em 0; mantém o consumo', JSON.stringify(l.find(x => x[0] === DIA)) === JSON.stringify([DIA, 'Trio Exemplo', 150, 1050, 50]), l);
  check('dia que o Check-list não guardou também aparece; data futura não', l.length === 2 && l[0][1] === 'Trio Sábado' && l[0][2] === 90, l);
  agFalha = true; l = await ler();
  check('agenda fora do ar: mostra o que o Check-list tem', l.length === 1 && l[0][2] === 0, l);
  check('Check-list: nenhum erro de JavaScript', er.length === 0, er);
  await ctx.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})();
