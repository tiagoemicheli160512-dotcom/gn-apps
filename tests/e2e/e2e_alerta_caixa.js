// Alerta urgente dentro do app Caixa, para o cargo caixa (gn-alerta-lojas.js, data-app="caixa", 26/12/2026).
// Protege: não aparece em cima de quem está atendendo nem com janela aberta; vídeo nunca segura; sem internet
// não prende; gerente e mestre no Caixa não veem aqui; o login continua entrando mesmo sem o crachá.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 500)); };

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
  const V = 'alertas/911f26e3-acad-475f-9de9-feb75456fbc5.mp4';
  const al = (id, o) => Object.assign({ id, loja: 'BANGU', motivo: 'Recado ' + id, criado_por: 'Dono', cargos: ['gerente', 'caixa'], resolvido: false, criado_em: '2026-12-26T12:00:00+00:00', video: null }, o);
  const banco = { alertas: [al(1)], lidas: [], sessao: 'ok', sessoes: 0 };
  const json = (r, x, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(x) });
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url());
    if (u.includes('/gn_alertas_urgentes?')) return json(r, banco.alertas);
    if (u.includes('/gn_alertas_leitura?')) return json(r, banco.lidas.map(x => ({ alerta_id: x })));
    if (u.includes('/rpc/verificar_login')) return json(r, [{ id: 5, nome: 'Cxa', cargo: 'caixa', loja: 'BANGU', permissoes: { caixa: true } }]);
    if (u.includes('/rpc/gn_sessao_abrir')) { banco.sessoes++; return banco.sessao === 'ok' ? json(r, [{ token: '11111111-1111-1111-1111-111111111111', usuario_id: 5 }]) : r.abort(); }
    return json(r, []);
  });
  await ctx.route('**/storage/v1/**', () => {});   // vídeo que nunca carrega
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + (process.env.ARQ_CAIXA || C.pub('gn-caixa.html')));
  await p.waitForFunction(() => { try { return typeof S === 'object' && typeof entrarApp === 'function' && !!window.gnAlertaLojas && !!window.gnAlertaVideo; } catch (e) { return false; } }, null, { timeout: 25000 });
  const tela = () => p.evaluate(() => { const o = document.getElementById('alerta-urgente-overlay'); return o ? o.innerText : ''; });
  const checar = () => p.evaluate(() => gnAlertaLojas.checar());
  await p.waitForTimeout(1700);
  check('tela de login: nada', (await tela()) === '');

  // ── login de verdade
  await p.fill('#loginNome', 'Cxa'); await p.fill('#loginSenha', '123456'); await p.evaluate(() => fazerLogin());
  check('entrou no Caixa', await p.evaluate(() => S.user && S.user.nome === 'Cxa'));
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.waitForFunction(() => document.getElementById('alerta-urgente-overlay'), null, { timeout: 6000 }).catch(() => {});
  check('antes de abrir o caixa: aparece', /Recado 1/.test(await tela()), await tela());
  check('o login já deixa o crachá pronto', banco.sessoes === 1, banco.sessoes);

  await p.evaluate(() => { window.__rpc = []; window.__r = { ok: true }; window.gnCrachaDe = () => 'x'; window.gnRpcCracha = async (f, a, o) => { __rpc.push([f, a.p_alerta_id, o.usuarioId, o.app]); return __r; }; gnAlertaLojas.REGRA.digitando = 150; });
  const li = async () => { await p.locator('#alerta-urgente-overlay [data-al-ok]').first().tap(); await p.waitForTimeout(120); };
  await li();
  check('"Li e entendi" grava e a tela sai', (await tela()) === '' && JSON.stringify(await p.evaluate(() => __rpc)) === '[["gn_alerta_leitura_confirmar",1,5,"gn-caixa:alerta"]]');

  // ── caixa aberto: atendendo
  banco.alertas = [al(2)];
  await p.evaluate(() => { ['telaLogin', 'telaHome', 'telaTurno', 'telaBloqueioCaixa'].forEach(i => document.getElementById(i).style.display = 'none'); document.getElementById('app').classList.remove('hidden'); });
  await p.touchscreen.tap(180, 600); await checar(); await p.waitForTimeout(400);
  check('caixa aberto e gente usando: não aparece', (await tela()) === '');
  await p.evaluate(() => { gnAlertaLojas.REGRA.parado = 300; document.getElementById('modalBand').classList.remove('hidden'); }); await p.waitForTimeout(700);
  check('janela de lançamento aberta: não aparece nem parado', (await tela()) === '');
  await p.evaluate(() => { document.getElementById('modalBand').classList.add('hidden'); const d = document.createElement('div'); d.id = 'solta'; d.style.cssText = 'position:fixed;inset:0;z-index:9000'; document.body.appendChild(d); }); await p.waitForTimeout(700);
  check('pedido de senha ou assinatura por cima: também não', (await tela()) === '');
  await p.evaluate(() => document.getElementById('solta').remove()); await p.waitForTimeout(700);
  check('parou de usar: aparece', /Recado 2/.test(await tela()));
  await p.evaluate(() => { __r = { ok: false, erro: 'Sem conexão' }; }); await li();
  check('sem internet: não prende e guarda para depois', (await tela()) === '' && await p.evaluate(() => JSON.parse(localStorage.getItem('gn_alerta_lido_pend'))[0].id === 2));
  await p.evaluate(() => { __r = { ok: true }; __rpc.length = 0; }); await checar(); await checar();
  check('voltou: sobe uma vez só', await p.evaluate(() => __rpc.length === 1 && !localStorage.getItem('gn_alerta_lido_pend')));

  // ── vídeo
  banco.alertas = [al(3, { video: V })]; await checar(); await p.waitForTimeout(700);
  check('com vídeo: aparece e o botão já está livre', await p.evaluate(() => !!document.querySelector('#alerta-urgente-overlay video') && !!document.querySelector('#alerta-urgente-overlay [data-al-ok]')));
  check('…e o texto não manda assistir para liberar', !/para liberar/.test(await tela()), await tela());
  await li(); check('…confirma sem assistir', (await tela()) === '');

  // ── quem não vê
  banco.alertas = [al(4, { cargos: null })];
  for (const c of ['gerente', 'mestre', 'supervisor']) { await p.evaluate(async c => { S.user = { id: 9, nome: 'X' + c, cargo: c, loja: 'BANGU' }; await gnAlertaLojas.checar(); }, c); await p.waitForTimeout(450); check(c + ' no Caixa não vê aqui', (await tela()) === ''); }
  await p.evaluate(async () => { S.user = { id: 10, nome: 'Cx2', cargo: 'caixa', loja: 'BANGU' }; await gnAlertaLojas.checar(); }); await p.waitForTimeout(700);
  check('caixa vê o recado que é para todos', /Recado 4/.test(await tela()));
  if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
  await p.evaluate(() => { S.user = null; }); await checar(); check('saiu: a tela sai', (await tela()) === '');

  // ── crachá fora do ar não segura a entrada
  banco.sessao = 'fora'; banco.alertas = []; await p.evaluate(() => { localStorage.clear(); }); await p.reload();
  await p.waitForFunction(() => { try { return typeof fazerLogin === 'function' && typeof S === 'object'; } catch (e) { return false; } });
  await p.fill('#loginNome', 'Cxa'); await p.fill('#loginSenha', '123456'); await p.evaluate(() => fazerLogin());
  check('sem crachá o login entra igual', await p.evaluate(() => !!S.user && document.getElementById('loginErro').textContent === ''));
  check('sem erro na página', !erros.length, erros);
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
