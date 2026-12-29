// O botão Salvar do Caixa não pode zerar o repique (25/12/2026).
//
// No computador, abrir um caixa já lançado e tocar em 💾 Salvar antes de entrar na aba Fechar gravava repique 0: o
// campo só era preenchido na aba. O 0 ia pro Check-list e pras Gorjetas (São Gonçalo e Nova Iguaçu perderam o
// repique de 7 dias). Cobra também: caixa novo não herda valor do anterior, zero pergunta, quem fechou fica gravado,
// "venda do mês" é a venda, e o Histórico do mês lê todos os comprovantes (o banco corta em 1.000).
// Pessoas e valores inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_CAIXA || C.pub('gn-caixa.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); c ? ok++ : falhou++; };
const novoBanco = () => {
  const cx = (id, data, o) => ({ id, loja: 'BANGU', data, turno: 'NOITE', operador: 'Ana', gerente: null, status: 'FECHADO', suprimento_inicial: 700, total_real: 300, total_sistema: 10800, repique: 800, conferencia_loja: { Pix: 10800 }, foto_sistema: 'x', ...o });
  return { caixas: [cx('a', '2026-12-23'), cx('b', '2026-12-24', { status: 'ABERTO', total_real: null, total_sistema: null, repique: 0, conferencia_loja: {} })],
    comp: [...Array(1000).fill(0).map((_, i) => ({ id: 'z' + i, fechamento_id: 'b', bandeira: 'Pix', valor: 2 })), { id: 'zz', fechamento_id: 'a', bandeira: 'Pix', valor: 10800 }] };
};
async function abrir(browser, largura) {
  const db = novoBanco(), grav = [], dialogos = []; let responde = true;
  const ctx = await browser.newContext({ viewport: { width: largura, height: 800 }, hasTouch: largura < 768, timezoneId: 'America/Sao_Paulo' });
  await C.fixarRelogio(ctx, '2026-12-24T22:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), u = decodeURIComponent(q.url()), met = q.method(), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    const eq = c => (u.match(new RegExp('[?&]' + c + '=eq\\.([^&]*)')) || [])[1], corpo = () => JSON.parse(q.postData() || '{}');
    if (met !== 'GET') grav.push([(u.match(/v1\/([\w/]+)/) || [])[1], corpo()]);
    if (/gn_caixa_fechamento/.test(u)) {
      let l = db.caixas.filter(f => (!eq('id') || f.id === eq('id')) && (!eq('data') || f.data === eq('data')));
      if (met === 'PATCH') l.forEach(f => Object.assign(f, corpo()));
      return j(l);
    }
    if (/gn_caixa_comprovante/.test(u) && met === 'GET') {
      const ids = eq('fechamento_id') ? [eq('fechamento_id')] : (u.match(/in\.\(([^)]*)/) || ['', ''])[1].split(','), de = +((u.match(/offset=(\d+)/) || [])[1] || 0);
      return j(db.comp.filter(c => ids.includes(c.fechamento_id)).slice(de, de + 1000));
    }
    if (/checklist_diario/.test(u) && /venda_salao,venda_delivery/.test(u)) return j([{ venda_salao: 40000, venda_delivery: 2000 }, { venda_salao: 5000, venda_delivery: 0 }]);
    return j([]);
  });
  await C.caixaComCracha(ctx);   // o caixa grava pela função com crachá (22/12/2026)
  const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  page.on('dialog', d => { dialogos.push(d.message()); responde ? d.accept() : d.dismiss(); });
  await page.addInitScript(ts => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Bia', cargo: 'mestre', loja: 'BANGU', permissoes: { caixa: true, master: true }, ts })); localStorage.setItem('gn_aviso_guia_v1', '1'); }, Date.parse('2026-12-24T22:00:00-03:00'));
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof acessarCaixaDireto === 'function' && S.loja === 'BANGU'; } catch (e) { return false; } }, null, { timeout: 20000 });
  await page.waitForTimeout(400);
  return { ctx, page, erros, db, grav, dialogos, resp: v => { responde = v; } };
}
const campos = p => p.evaluate(() => ['repiqueInput', 'valorEncontrado', 'totalSistema'].map(i => document.getElementById(i).value));

(async () => {
  const browser = await chromium.launch({ executablePath: C.CHROMIUM });
  for (const larg of [1280, 390]) {
    const t = await abrir(browser, larg), p = t.page, n = larg > 768 ? 'computador' : 'celular';
    await p.evaluate(() => acessarCaixaDireto('a'));
    check(`${n}: o caixa abre com os três valores dele`, String(await campos(p)) === '800,300,10800', await campos(p));
    await p.evaluate(() => forcarSalvarTudo());
    check(`${n}: Salvar logo ao abrir mantém o repique`, t.db.caixas[0].repique === 800, t.db.caixas[0].repique);
    await p.evaluate(async () => { document.getElementById('repiqueInput').value = ''; await forcarSalvarTudo(); });
    check(`${n}: campo vazio não vira zero`, t.db.caixas[0].repique === 800, t.db.caixas[0].repique);
    await p.evaluate(async () => { document.getElementById('repiqueInput').value = '850,50'; await forcarSalvarTudo(); });
    check(`${n}: valor escrito é gravado (controle)`, t.db.caixas[0].repique === 850.5, t.db.caixas[0].repique);
    await p.evaluate(() => { irPara('fechar'); voltarTurno(); }); await p.evaluate(() => acessarCaixaDireto('b'));
    check(`${n}: caixa novo não herda valor do anterior`, String(await campos(p)) === ',,', await campos(p));
    await p.evaluate(() => forcarSalvarTudo());
    check(`${n}: …e Salvar nele não grava número de outro caixa`, t.db.caixas[1].total_real === null && t.db.caixas[1].total_sistema === null, t.db.caixas[1]);
    check(`${n}: sem erro de JavaScript`, t.erros.length === 0, t.erros);
    await t.ctx.close();
  }
  const t = await abrir(browser, 1280), p = t.page;
  const rpc = () => t.grav.filter(g => /gn_sync_repique/.test(g[0])).map(g => g[1].p_valor);
  await p.evaluate(() => acessarCaixaDireto('a'));
  t.resp(false); await p.evaluate(async () => { const i = document.getElementById('repiqueInput'); i.value = '0'; await salvarRepique(i); });
  check('repique 0 num caixa que tinha 800 pergunta; Cancelar não grava', /estava com R\$\s?800,00/.test(t.dialogos.join()) && t.db.caixas[0].repique === 800, [t.dialogos, t.db.caixas[0].repique]);
  t.db.caixas[0].repique = 0; await p.evaluate(() => sincronizarChecklist('2026-12-23'));
  check('zero que ninguém confirmou não passa por cima das Gorjetas', rpc().length === 0, rpc());
  t.resp(true); await p.evaluate(async () => { const i = document.getElementById('repiqueInput'); i.value = '0'; await salvarRepique(i); });
  check('OK no aviso: zero de verdade é gravado e vai pras Gorjetas', t.db.caixas[0].repique === 0 && String(rpc()) === '0', rpc());
  await p.evaluate(async () => { const i = document.getElementById('repiqueInput'); i.value = '700'; await salvarRepique(i); });
  check('repique normal segue sem pergunta a mais', t.dialogos.length === 2 && rpc().pop() === 700, t.dialogos.length);
  // fechar
  t.db.caixas[0].status = 'ABERTO';
  await p.evaluate(async () => {
    S.fech.status = 'ABERTO'; irPara('fechar');
    window.confBandeirasFaltando = () => []; window.cancelamentoPendente = window.transferenciaPendente = window.nota10Pendente = window.deliveryPendente = () => false;
    window.buffetFaltando = () => []; window.trioPendenteNoFechamento = async () => []; window._confirmarTotalSistema = async () => true;
    const _f = fecharCaixa(); for (let i = 0; i < 40 && !document.getElementById('cxGaveta'); i++) await new Promise(r => setTimeout(r, 25));   // sobra de dinheiro: o app pergunta (29/12/2026)
    document.getElementById('cxg-m').value = 'fundo contado junto'; document.querySelector('#cxGaveta [data-g=fechar]').click(); await _f;
  });
  const f = t.db.caixas[0];
  check('ao fechar fica gravado quem fechou e quando', f.status === 'FECHADO' && f.fechado_por === 'Bia' && Math.abs(Date.parse(f.fechado_em) - Date.parse('2026-12-24T22:00:00-03:00')) < 6e4, [f.status, f.fechado_por, f.fechado_em, await p.evaluate(() => document.getElementById('fecharErro').textContent)]);
  await p.evaluate(async () => { irPara('hist'); await carregarHistorico(); });
  const h = (await p.locator('#listaHist').innerText()).replace(/\s+/g, ' ');
  check('Histórico: venda do mês é a venda, não o dinheiro', /R\$ 47\.000,00 venda do mês/i.test(h) && !/total mês/i.test(h), h.slice(0, 300));
  check('Histórico: mostra quem fechou, o total do sistema e o dinheiro à parte', /Fechado por Bia em 24\/12/.test(h) && /R\$ 10\.800,00 dinheiro R\$ 300,00/i.test(h), h.slice(0, 400));
  await p.evaluate(async () => { _histMesAtual = '2026-12'; await _carregarHistoricoMes(); });
  const m = (await p.locator('#histMesConteudo').textContent()).replace(/\s+/g, ' ');
  check('Histórico do mês: comprovante depois do milésimo entra na conta', /Fechamento ?R\$ 10\.800,00/.test(m) && /47\.000,00/.test(m), m.slice(0, 500));
  check('sem erro de JavaScript', t.erros.length === 0, t.erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
