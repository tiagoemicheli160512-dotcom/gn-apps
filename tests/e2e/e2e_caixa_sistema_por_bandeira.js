// 23/12/2026 — "Hoje não é obrigatório. Eu queria que fosse, para que sempre fosse colocado o do
// sistema, até para a gente poder confrontar." Conferência por Bandeira: bandeira com lançamento
// no app sem o valor do sistema não deixa fechar (caixas a partir de 26/12/2026).
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 500)); };
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
  const patches = [];
  await ctx.route('**/rest/v1/**', r => {
    if (r.request().method() === 'PATCH') { patches.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 204, body: '' }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + (process.env.ARQ_CAIXA || C.pub('gn-caixa.html')));
  await p.waitForFunction(() => { try { return typeof fecharCaixa === 'function' && typeof renderFechar === 'function' && S; } catch (e) { return false; } }, null, { timeout: 20000 });
  const montar = (loja, data, mapa) => p.evaluate(([loja, data, mapa]) => {
    S.user = { nome: 'T', cargo: 'gerente' }; S.loja = loja; S.turnoSel = 'NOITE'; S.modoConsulta = false;
    S.fech = { id: 'f1', loja, data, turno: 'NOITE', status: 'ABERTO', operador: 'T', suprimento_inicial: 700, repique: 0, conferencia_loja: mapa };
    S.comprovantes = [{ id: '1', bandeira: 'Pix', valor: 100 }, { id: '2', bandeira: 'Online', valor: 50 }];
    S.saidas = []; S.supr = []; S.notas10 = []; S.cancel = []; S.transf = [];
    document.getElementById('app').classList.remove('hidden');
    document.querySelectorAll('.pane').forEach(x => x.classList.add('hidden')); document.getElementById('pane-fechar').classList.remove('hidden');
    renderTudo(); renderFechar();
  }, [loja, data, mapa]);
  const fechar = async () => { await p.evaluate(() => fecharCaixa()); await p.waitForTimeout(250); return p.locator('#fecharErro').textContent(); };
  const digita = async (i, v) => { const c = p.locator('#confBandeirasBox .cb-in').nth(i); await c.fill(v); await c.blur(); await p.waitForTimeout(150); };

  await montar('BANGU', '2026-12-26', {});
  let e = await fechar();
  check('sem o valor do sistema: não fecha e diz quais bandeiras faltam', /Sistema por bandeira.*Pix.*Online|Sistema por bandeira.*Online.*Pix/.test(e), e);
  check('o aviso aparece na própria conferência', /Obrigatório pra fechar/.test(await p.locator('#confBandeirasBox').textContent()));
  check('os dois campos ficam destacados', await p.locator('#confBandeirasBox .cb-in.falta').count() === 2);
  check('o Pré-fechamento mostra a pendência', /Sistema por bandeira — faltam 2/.test(await p.locator('#preFecharCheck').textContent()), await p.locator('#preFecharCheck').textContent());
  await digita(0, '100,00');
  e = await fechar();
  check('preencheu uma: só a outra é cobrada', /Sistema por bandeira/.test(e) && await p.locator('#confBandeirasBox .cb-in.falta').count() === 1, e);
  await digita(1, '0');
  e = await fechar();
  check('0 digitado vale como resposta', !/Sistema por bandeira/.test(e) && await p.evaluate(() => S.fech.conferencia_loja.Online === 0 || S.fech.conferencia_loja.Pix === 0), [e, await p.evaluate(() => S.fech.conferencia_loja)]);
  check('e a diferença aparece, sem impedir', await p.locator('#confBandeirasBox .cb-linha.ruim').count() === 1);
  check('o zero é gravado no banco', patches.some(x => x.conferencia_loja && Object.values(x.conferencia_loja).includes(0)), patches);
  await digita(1, '');
  check('apagar o campo volta a cobrar', /Sistema por bandeira/.test(await fechar()));
  await montar('BANGU', '2026-12-26', { Pix: 100, Online: 80 });
  check('valor diferente do app não trava', !/Sistema por bandeira/.test(await fechar()));
  await montar('BANGU', '2026-12-25', {});
  check('caixa de antes de 26/12 não é cobrado', !/Sistema por bandeira/.test(await fechar()) && !/Sistema por bandeira/.test(await p.locator('#preFecharCheck').textContent()));
  await montar('MAGLIA', '2026-12-26', {});
  check('Maglia fora', !/Sistema por bandeira/.test(await fechar()));
  check('sem erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})();
