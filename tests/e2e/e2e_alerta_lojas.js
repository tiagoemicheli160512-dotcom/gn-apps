// Alerta urgente dentro do app Lojas, para o estoquista (gn-alerta-lojas.js, 26/12/2026).
// Protege: só o estoquista vê, só o que é para ele e de 25/12 em diante; não atropela quem está contando;
// internet caída não prende e a leitura sobe depois, uma vez; sem ler o banco, não mostra nada.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 500)); };

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
  const V = 'alertas/911f26e3-acad-475f-9de9-feb75456fbc5.mp4';
  const al = (id, o) => Object.assign({ id, loja: 'BANGU', motivo: 'Recado ' + id, criado_por: 'Dono', cargos: ['gerente', 'estoquista'], resolvido: false, criado_em: '2026-12-26T12:00:00+00:00', video: null }, o);
  const banco = { alertas: [], lidas: [], modo: 'ok', consultas: 0 };
  const json = (r, x) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url());
    if (u.includes('/gn_alertas_urgentes?')) { banco.consultas++; return banco.modo === 'ok' ? json(r, banco.alertas.filter(a => u.includes('loja=eq.' + a.loja + '&'))) : r.abort(); }
    if (u.includes('/gn_alertas_leitura?')) return banco.modo === 'semLeituras' ? r.abort() : json(r, banco.lidas.map(x => ({ alerta_id: x })));
    return json(r, []);
  });
  await ctx.route('**/storage/v1/**', r => r.abort());
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + (process.env.ARQ_LOJAS || C.pub('gn-lojas.html')));
  await p.waitForFunction(() => { try { return typeof goTab === 'function' && !!window.gnAlertaLojas && !!window.gnAlertaVideo; } catch (e) { return false; } }, null, { timeout: 25000 });
  // A tela de login abre no fim do carregamento e pega o foco 100 ms depois: só então ela pode sair.
  await p.waitForFunction(() => document.activeElement && document.activeElement.id === 'loginNome', null, { timeout: 15000 });
  await p.evaluate(() => {
    document.getElementById('loginOverlay').remove();
    window.__rpc = []; window.__r = { ok: true, data: true }; window.__cracha = 'x';
    window.gnCrachaDe = () => __cracha;
    window.gnRpcCracha = async (f, a, o) => { __rpc.push([f, a.p_alerta_id, o.usuarioId]); return __r; };
    gnAlertaLojas.REGRA.digitando = 200;
  });
  const entrar = (cargo, id, lj) => p.evaluate(async a => { usuarioAtual = null; await gnAlertaLojas.checar(); usuarioAtual = { id: a[1] || 7, nome: 'Est' + (a[1] || 7), cargo: a[0], loja: a[2] || 'BANGU', validado: true }; await gnAlertaLojas.checar(); }, [cargo, id, lj]);
  const checar = () => p.evaluate(() => gnAlertaLojas.checar());
  const tela = () => p.evaluate(() => { const o = document.getElementById('alerta-urgente-overlay'); return o ? o.innerText : ''; });
  const zerar = () => p.evaluate(() => { __rpc.length = 0; localStorage.removeItem('gn_alerta_lido_pend'); });
  const li = async n => { await p.locator('#alerta-urgente-overlay [data-al-ok]').nth(n || 0).tap(); await p.waitForTimeout(120); };

  // ── quem vê
  banco.alertas = [al(1)];
  for (const c of ['gerente', 'sub_gerente', 'mestre', 'compras']) { await entrar(c); check(c + ' não vê aqui (lê na Página Inicial)', (await tela()) === ''); }
  await entrar('estoquista', 7, 'GERAL'); check('sem loja (GERAL): nada', (await tela()) === '');
  banco.alertas = [al(1), al(2, { cargos: ['gerente'] }), al(3, { cargos: null }), al(4, { criado_em: '2026-12-20T12:00:00+00:00' }), al(5, { loja: 'CAXIAS' }), al(6)];
  banco.lidas = [6];
  await entrar('estoquista'); let t = await tela();
  check('estoquista vê o dele e o que é de todos', /2 avisos pra ler/.test(t) && /Recado 1/.test(t) && /Recado 3/.test(t), t);
  check('fica de fora: outro cargo, antigo, outra loja e já lido', !/Recado [2456]/.test(t), t);
  const m = await p.evaluate(() => { const o = document.getElementById('alerta-urgente-overlay'), k = o.querySelector('.ok'), c = o.getBoundingClientRect(); const e = document.elementFromPoint(180, 320); return { h: k.getBoundingClientRect().height, lado: o.scrollWidth <= o.clientWidth, cobre: c.width === innerWidth && c.height >= innerHeight - 1, topo: o.contains(e), letra: parseFloat(getComputedStyle(o.querySelector('.msg')).fontSize) }; });
  check('cobre a tela, botão de 48 px, letra de 15 px, nada para o lado', m.h >= 48 && m.lado && m.cobre && m.topo && m.letra >= 15, m);

  // ── confirmar
  await zerar(); await li(0);
  check('"Li e entendi" grava a leitura dele no banco', JSON.stringify(await p.evaluate(() => __rpc)) === JSON.stringify([['gn_alerta_leitura_confirmar', 1, 7]]));
  check('…e sobra só o outro aviso', /Aviso pra ler/.test(await tela()) && !/Recado 1/.test(await tela()));
  await checar(); check('não volta na próxima conferência', !/Recado 1/.test(await tela()));
  await li(0); check('último confirmado: a tela sai', (await tela()) === '');

  // ── texto com código não vira código
  banco.lidas = []; banco.alertas = [al(10, { motivo: '<img src=x onerror="window.__mal=1">\nLinha 2' })];
  await entrar('estoquista', 8); check('texto do recado sai como texto', /<img/.test(await tela()) && !(await p.evaluate(() => window.__mal)));

  // ── internet caída
  await zerar(); await p.evaluate(() => { __r = { ok: false, erro: 'Sem conexão' }; }); await li();
  check('sem internet: não prende, a tela sai', (await tela()) === '');
  check('…a leitura fica guardada no aparelho', await p.evaluate(() => JSON.parse(localStorage.getItem('gn_alerta_lido_pend'))[0].id === 10));
  await checar(); check('…e o aviso não volta', (await tela()) === '');
  await p.evaluate(() => { __rpc.length = 0; __cracha = null; }); await checar();
  check('sem crachá: não pede senha sozinho', (await p.evaluate(() => __rpc.length)) === 0);
  await p.evaluate(() => { __cracha = 'x'; __r = { ok: true }; }); await checar(); await checar();
  check('voltou a internet: sobe uma vez só', (await p.evaluate(() => __rpc.length)) === 1 && (await p.evaluate(() => localStorage.getItem('gn_alerta_lido_pend'))) === null);

  // ── desistiu da senha
  banco.alertas = [al(11)]; await entrar('estoquista', 9); await p.evaluate(() => { __r = { ok: false, cancelado: true }; }); await li();
  check('não confirmou a senha: o aviso continua', /Recado 11/.test(await tela()) && (await p.evaluate(() => localStorage.getItem('gn_alerta_lido_pend'))) === null);
  await p.evaluate(() => { __r = { ok: true }; });

  // ── outra pessoa no mesmo aparelho
  await p.evaluate(() => { usuarioAtual = null; }); await checar(); check('saiu da conta: a tela sai', (await tela()) === '');

  // ── digitando
  await p.evaluate(() => { const i = document.createElement('input'); i.id = 'campo-teste'; document.body.appendChild(i); i.focus(); });
  await p.evaluate(async () => { usuarioAtual = { id: 12, nome: 'Est12', cargo: 'estoquista', loja: 'BANGU' }; await gnAlertaLojas.checar(); });
  check('contando estoque: não abre em cima do campo', (await tela()) === '' && await p.evaluate(() => document.activeElement.id === 'campo-teste'));
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(450);
  check('saiu do campo: aparece', /Recado 11/.test(await tela()));

  // ── vídeo
  banco.alertas = [al(13, { video: V })]; await entrar('estoquista', 13);
  await p.waitForFunction(() => { const o = document.getElementById('alerta-urgente-overlay'); return o && /não carregou/.test(o.innerText) && o.querySelector('[data-al-ok]'); }, null, { timeout: 8000 }).then(() => check('vídeo que não abre: libera e explica', true), () => check('vídeo que não abre: libera e explica', false));
  await ctx.unroute('**/storage/v1/**'); await ctx.route('**/storage/v1/**', () => {});
  banco.alertas = [al(14, { video: V })]; await entrar('estoquista', 14);
  check('vídeo ainda não assistido: botão preso', await p.evaluate(() => { const k = document.querySelector('#alerta-urgente-overlay .ok'); return k.disabled && !!document.querySelector('#alerta-urgente-overlay video'); }));

  // ── falha de leitura
  for (const modo of ['fora', 'semLeituras']) { banco.modo = modo; banco.alertas = [al(15)]; await entrar('estoquista', 20 + modo.length); check('banco ' + modo + ': não mostra nada', (await tela()) === ''); }
  banco.modo = 'ok'; await checar(); check('voltou: mostra', /Recado 15/.test(await tela()));

  // ── entrou pelo login: ninguém chama nada, ele confere sozinho
  await p.evaluate(() => { usuarioAtual = null; }); await p.waitForTimeout(1800); check('troca de conta tira a tela sozinho', (await tela()) === '');
  await p.evaluate(() => { usuarioAtual = { id: 30, nome: 'Est30', cargo: 'estoquista', loja: 'BANGU' }; }); await p.waitForTimeout(2600);
  check('entrou: aparece sozinho', /Recado 15/.test(await tela()));
  check('a limpeza por versão do Lojas não apaga a leitura guardada', !/gn_alerta_lido_pend/.test(require('fs').readFileSync(C.pub('gn-lojas.html'), 'utf8')));
  check('sem erro na página', !erros.length, erros);
  if (process.env.FOTO) { banco.alertas = [al(16, { motivo: 'Pessoal, a contagem de segunda precisa ser feita antes da entrega.\n\nQualquer dúvida, fale com a gestão.' })]; await entrar('estoquista', 40); await p.screenshot({ path: process.env.FOTO }); }
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
