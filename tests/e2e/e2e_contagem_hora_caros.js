// Contagem mais firme (24/12/2026): "a que horas contaram" e "itens caros sem contagem", na prévia do
// Lojas › Pedido (gn-contagem-hora.js e gn-contagem-teto.js), e a hora respondida na conta do estoque.
//
// O que este teste protege, nesta ordem:
//   1. NUNCA TRAVA: sem responder, sem internet, com o banco recusando ou sem os arquivos, a prévia
//      abre e o envio sai igual, com os mesmos números.
//   2. A resposta não se perde: sem internet fica no aparelho e sobe depois, uma vez só.
//   3. Item caro só avisa quando é caro, recebido sempre, contado sempre, e está sem número.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-28T15:00:00-03:00');   // segunda, 15h
  const banco = { ant: [], receb: [], hoje: [], conv: [], catalogo: [], horas: [], hora: 'ok' };
  await ctx.route('**/rest/v1/**', async r => {
    const u = decodeURIComponent(r.request().url()), t = (u.split('/rest/v1/')[1] || '').split('?')[0];
    const j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (t === 'rpc/gn_contagem_hora_salvar') {
      if (banco.hora === 'cai') return r.abort();
      if (banco.hora === 'erro') return r.fulfill({ status: 404, body: '{"message":"função não existe"}' });
      banco.horas.push(JSON.parse(r.request().postData())); return j(true);
    }
    if (r.request().method() !== 'GET') return j([]);
    if (t === 'gn_contagens_pedido' && /data_contagem=lt\./.test(u)) return j(banco.ant);
    if (t === 'gn_contagens_pedido' && /select=catalogo_id&/.test(u)) return j(banco.hoje);
    if (t === 'gn_recebimentos' && /order=id\.asc/.test(u)) return j(banco.receb);
    if (t === 'gn_estoque_conversao') return j(banco.conv);
    if (t === 'gn_catalogo') return j(/item_id,produto&/.test(u) ? banco.catalogo : []);
    return j([]);
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + CAMINHOS.pub('gn-lojas.html'));
  await page.waitForFunction(() => { try { return typeof _abrirPreviaConfirmar === 'function' && PRODUTOS_PEDIDO.length > 120 && !!window.gnContagemTeto && !!window.gnContagemHora && typeof getMonday === 'function'; } catch (e) { return false; } }, null, { timeout: 30000 });

  // ══ 1. As regras ═══════════════════════════════════════════════════════════════════
  const R = await page.evaluate(() => {
    const T = gnContagemTeto, H = gnContagemHora, seg = '2026-12-28';
    const it = o => Object.assign({ item: 1, catalogoId: 'c1', produto: 'Queijo coalho', custo: 40, contado: false }, o);
    const rc = (qtd, dia) => ({ catalogo_id: 'c1', qtd, dia });
    const b = o => Object.assign({ nCont: { c1: 3 }, jaContado: {}, receb: [rc(40, '2026-12-08'), rc(40, '2026-12-16'), rc(40, '2026-12-23')] }, o);
    const n = (i, x) => T.carosSemContagem([it(i)], b(x), seg).length;
    const ms = Date.parse('2026-12-28T15:00:00-03:00'), dia = d => Date.parse(d + 'T10:00:00-03:00');
    const o = { loja: 'BANGU', loja_slug: 'bangu', contados: 230 };
    return {
      falta: n({}), contado: n({ contado: true }), barato: n({ custo: 3 }), umaSemana: n({}, { receb: [rc(400, '2026-12-23')] }), velho: n({}, { receb: [rc(400, '2026-11-20'), rc(400, '2026-11-27')] }),
      destaSemana: n({}, { receb: [rc(400, '2026-12-28'), rc(400, '2026-12-23')] }), nuncaConta: n({}, { nCont: { c1: 1 } }), jaFoi: n({}, { jaContado: { c1: 1 } }), semId: n({ catalogoId: null }), semBase: T.carosSemContagem([it({})], null, seg).length,
      // Dois itens do pedido no mesmo produto do catálogo: um contado cala o outro, e o aviso sai uma vez só.
      irmao: T.carosSemContagem([it({}), it({ item: 2, contado: true })], b(), seg).length, dobro: T.carosSemContagem([it({}), it({ item: 2 })], b(), seg).length,
      ordem: T.carosSemContagem([it({ item: 1, custo: 10 }), it({ item: 2, catalogoId: 'c2', custo: 90 })], b({ nCont: { c1: 3, c2: 3 }, receb: ['c1', 'c2'].flatMap(c => [['2026-12-08'], ['2026-12-16']].map(d => ({ catalogo_id: c, qtd: 40, dia: d[0] }))) }), seg).map(x => x.item).join(),
      xss: T.htmlCaros([{ item: "1');alert(1)//", produto: '<img src=x onerror=1>' }]),
      pergunta: [H.devePerguntar(o, dia('2026-12-28')), H.devePerguntar(o, dia('2026-12-30')), H.devePerguntar(o, dia('2026-12-31')), H.devePerguntar(o, dia('2026-12-27')), H.devePerguntar({ ...o, contados: 40 }, dia('2026-12-28')), H.devePerguntar({ ...o, loja: 'MAGLIA' }, dia('2026-12-28')), H.devePerguntar({ ...o, loja: 'ITAQUERA', loja_slug: 'itaquera' }, dia('2026-12-28'))].join(),
      hoje: H.resolver('09:15', ms).em, ontem: H.resolver('ontem', ms).em, futuro: H.resolver('18:00', ms).erro, vazio: H.resolver('', ms).erro, torto: H.resolver('27:99', ms).erro,
      // 22h em Brasília já é dia seguinte em Londres.
      noite: H.resolver('21:00', Date.parse('2026-12-28T22:00:00-03:00')).em,
    };
  });
  check('caro, recebido toda semana e sempre contado, sem número agora: avisa', R.falta === 1, R);
  check('já contado (inclusive zero) ou já enviado nesta semana: não avisa', R.contado + R.jaFoi === 0, R);
  check('barato, recebido uma semana só, há mais de 4 semanas, ou que a loja nunca conta: não avisa', R.barato + R.umaSemana + R.velho + R.nuncaConta === 0, R);
  check('o que chegou nesta semana não conta pra dizer que é item de sempre', R.destaSemana === 0, R.destaSemana);
  check('mesmo produto em dois itens: um contado cala o outro, e não repete', R.irmao === 0 && R.dobro === 1, R);
  check('dados faltando não quebram a regra', R.semId + R.semBase === 0);
  check('o que mais pesa vem primeiro', R.ordem === '2,1', R.ordem);
  check('nome de produto não vira código na tela', !/<img/.test(R.xss) && !/alert\(1\)/.test(R.xss), R.xss);
  check('pergunta a hora de segunda a quarta, com 100+ itens, em todas menos a Maglia', R.pergunta === 'true,true,false,false,false,false,true', R.pergunta);
  check('hora de hoje e da véspera viram o horário certo de Brasília', R.hoje === '2026-12-28T09:15:00-03:00' && R.ontem === '2026-12-27T23:30:00-03:00' && R.noite === '2026-12-28T21:00:00-03:00', R);
  check('hora que ainda não chegou, vazia ou inválida: não aceita', !!R.futuro && !!R.vazio && !!R.torto);

  // ══ 2. Na prévia de verdade ════════════════════════════════════════════════════════
  const itens = await page.evaluate(() => getProdutosPedidoOrdenados().filter(p => p.custo > 0).slice(0, 125).map(p => ({ item: p.item, produto: p.produto })));
  const caro = itens[0], zero = itens[1], resto = itens.slice(2);
  banco.catalogo = itens.map(x => ({ id: 'cat-' + x.item, item_id: x.item, produto: x.produto }));
  banco.ant = [caro, zero].flatMap(x => ['2026-12-21', '2026-12-14'].map(d => ({ catalogo_id: 'cat-' + x.item, atual: 5, data_contagem: d })));
  banco.receb = [caro, zero].flatMap(x => ['2026-12-10', '2026-12-17', '2026-12-23'].map(d => ({ qtd_recebida: 9000, validado_em: d + 'T15:00:00Z', chegou_em: null, gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'cat-' + x.item } })));
  const preparar = lj => page.evaluate(async ({ lj, zero, caro, resto }) => {
    usuarioAtual = { nome: 'Teste', cargo: 'gerente', loja: lj }; loja = lj; tab = 'pedido';
    _confirmandoPedido = false; _catalogoMap = null; _catalogoPorItemId = null; transferAll = {};
    await _carregarCatalogo();
    _urgSemanaIni = wkKey(getMonday(new Date())); _envioSemana = {}; semana = getMonday(new Date()); urgenciaGlobal = [String(resto[0])];
    gnContagemTeto._limpar(); document.getElementById('_pedidoPreviaModal')?.remove();
    const k = lojaKey(); pedidoAll[k] = {}; pedidoAll[loja + '|' + wkKey(addDays(semana, -7))] = { [caro]: { _cxConfirmado: 7 }, [resto[0]]: { _cxConfirmado: 7 } };
    resto.forEach(i => setPedidoVal(i, 'cx', 2)); setPedidoVal(zero, 'cx', 0);
    render();
  }, { lj, zero: zero.item, caro: caro.item, resto: resto.map(x => x.item) });
  const abrir = modo => page.evaluate(m => { const t = performance.now(); _abrirPreviaConfirmar(m); return !!document.getElementById('_pedidoPreviaModal'); }, modo);
  const caros = () => page.evaluate(() => { const a = document.getElementById('gnCarosAviso'); return a ? a.innerText : ''; });
  const espera = s => page.waitForSelector(s, { timeout: 8000 }).then(() => true, () => false);
  const enviar = modo => page.evaluate(async modo => {
    const posts = [], orig = window.sbRequest, oa = window.alert, oc = window.confirm, ot = window.showToast;
    window.sbRequest = async (u, o) => { if ((o || {}).method === 'POST') posts.push({ t: String(u).split('?')[0], b: o.body }); return []; };
    window.alert = () => {}; window.confirm = () => true; window.showToast = () => {};
    const botao = [...document.querySelectorAll('#_pedidoPreviaModal button')].pop();
    try { botao.click(); await new Promise(r => setTimeout(r, 900)); } finally { window.sbRequest = orig; window.alert = oa; window.confirm = oc; window.showToast = ot; }
    const c = posts.filter(p => /gn_contagens_pedido/.test(p.t));
    return { envios: c.length, linhas: c.length ? JSON.parse(c[0].b).map(x => x.catalogo_id + '=' + x.atual).sort().join() : '' };
  }, modo);
  const limparHora = () => page.evaluate(() => Object.keys(localStorage).filter(k => /^gn_cont_hora_/.test(k)).forEach(k => localStorage.removeItem(k)));

  await preparar('BANGU');
  check('a prévia do Finalizar abre com a pergunta da hora', await abrir('final') && await espera('#gnHoraContagem'));
  check('o item caro sem número aparece; o que recebeu zero não', await espera('#gnCarosAviso') && (await caros()).includes(caro.produto.trim()) && !(await caros()).includes(zero.produto.trim()), await caros());
  const semRepetir = await page.evaluate(id => { const b = document.querySelector('[data-zerados]'); return { visivel: !!b && b.style.display !== 'none' && [...b.querySelectorAll('.zerado-loja-row')].some(l => l.style.display !== 'none' && l.dataset.item === String(id)) }; }, caro.item);
  check('e não aparece de novo na lista de baixo', !semRepetir.visivel, semRepetir);
  const medir = () => page.evaluate(() => { const m = document.getElementById('_pedidoPreviaModal'), b = [...m.querySelectorAll('button')].pop().getBoundingClientRect(), c = m.firstElementChild; return { baixo: b.bottom <= innerHeight + 1, topo: c.getBoundingClientRect().top >= 0, lado: c.scrollWidth <= c.clientWidth + 1 }; });
  const cabe = await medir();
  check('no celular pequeno (360×640) tudo cabe e o botão de confirmar está à mão', cabe.baixo && cabe.topo && cabe.lado, cabe);
  const previa = await page.screenshot({ path: process.env.FOTO || undefined });
  check('SEM responder nada o envio sai igual', previa && await (async () => { const e = await enviar('final'); banco.certo = e.linhas; return e.envios === 1 && e.linhas.split(',').length === 124 && banco.horas.length === 0; })(), banco.certo);

  await preparar('BANGU'); await abrir('final'); await espera('#gnCarosAviso');
  await page.evaluate(() => document.querySelector('#gnCarosAviso button').click());
  await page.waitForTimeout(200);
  const foi = await page.evaluate(() => { const e = document.activeElement; return { modal: !!document.getElementById('_pedidoPreviaModal'), pid: (e && e.closest('[data-pid]') || { dataset: {} }).dataset.pid }; });
  check('"Contar" fecha a prévia e abre o campo do item', !foi.modal && foi.pid === String(caro.item), foi);
  await page.evaluate(i => setPedidoVal(i, 'cx', 0), caro.item);
  await abrir('final'); await page.waitForTimeout(700);
  check('digitado o número (mesmo zero), o aviso some', (await caros()) === '');

  await preparar('BANGU'); await abrir('urgencia'); await page.waitForTimeout(700);
  check('na Urgência não cobra item caro, mas pergunta a hora', (await caros()) === '' && await espera('#gnHoraContagem'));

  const cabeU = await medir();
  check('só com a pergunta da hora também cabe no celular pequeno', cabeU.baixo && cabeU.topo && cabeU.lado, cabeU);
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO.replace('.png', '2.png') });

  // ── A hora ──
  await page.evaluate(() => { document.querySelector('[data-h-hora]').value = '18:30'; document.querySelector('[data-h-ok]').click(); });
  check('hora que ainda não chegou: avisa e não grava', /não chegou/.test(await page.evaluate(() => document.querySelector('[data-h-erro]').textContent)) && !banco.horas.length);
  await page.evaluate(() => { document.querySelector('[data-h-hora]').value = '09:15'; document.querySelector('[data-h-ok]').click(); });
  await page.waitForTimeout(400);
  check('responde 9h15: grava uma vez, na loja e no dia certos', banco.horas.length === 1 && banco.horas[0].p_loja_slug === 'bangu' && banco.horas[0].p_data === '2026-12-28' && banco.horas[0].p_contado_em === '2026-12-28T09:15:00-03:00' && banco.horas[0].p_por === 'Teste', banco.horas);
  check('e a tela mostra o que ficou', /hoje, às 09:15/.test(await page.evaluate(() => document.getElementById('gnHoraContagem').innerText)));
  const eh = await enviar('urgencia');
  check('com a resposta, o envio leva os mesmos números', eh.envios === 1 && eh.linhas === banco.certo, eh);
  await preparar('BANGU'); await abrir('final'); await espera('#gnHoraContagem');
  check('no Finalizar do mesmo dia não pergunta de novo', /hoje, às 09:15/.test(await page.evaluate(() => document.getElementById('gnHoraContagem').innerText)) && !(await page.$('[data-h-hora]')));
  await page.evaluate(() => { document.querySelector('[data-h-mudar]').click(); document.querySelector('[data-h-ontem]').click(); });
  await page.waitForTimeout(400);
  check('"Mudar" troca pra véspera e manda a nova', banco.horas.length === 2 && banco.horas[1].p_ontem === true && banco.horas[1].p_contado_em === '2026-12-27T23:30:00-03:00', banco.horas[1]);

  // ── Sem internet, banco recusando, sem arquivo ──
  for (const modo of ['cai', 'erro']) {
    await limparHora(); banco.hora = modo; banco.horas = [];
    await preparar('BANGU'); await abrir('final'); await espera('#gnHoraContagem');
    await page.evaluate(() => { document.querySelector('[data-h-hora]').value = '08:40'; document.querySelector('[data-h-ok]').click(); });
    await page.waitForTimeout(500);
    const e = await enviar('final');
    check((modo === 'cai' ? 'sem internet' : 'tabela ainda não existe no banco') + ': o envio sai igual e a resposta fica guardada', e.envios === 1 && e.linhas === banco.certo && !banco.horas.length && await page.evaluate(() => Object.keys(localStorage).some(k => /^gn_cont_hora_/.test(k) && !JSON.parse(localStorage[k]).ok)), e);
  }
  banco.hora = 'ok';
  await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.waitForTimeout(2300);
  check('voltou a internet: a resposta sobe sozinha', banco.horas.length === 1 && banco.horas[0].p_contado_em === '2026-12-28T08:40:00-03:00', banco.horas);
  await page.evaluate(() => gnContagemHora.pendentes()); await page.waitForTimeout(400);
  check('e não sobe duas vezes', banco.horas.length === 1, banco.horas.length);
  await page.evaluate(() => { localStorage.setItem('gn_cont_hora_bangu|2026-12-01', JSON.stringify({ loja_slug: 'bangu', dia: '2026-12-01', em: 'x' })); gnContagemHora.pendentes(); }); await page.waitForTimeout(300);
  check('resposta velha sai do aparelho sem ser enviada', banco.horas.length === 1 && await page.evaluate(() => !localStorage.getItem('gn_cont_hora_bangu|2026-12-01')));

  await preparar('MAGLIA'); await abrir('final'); await page.waitForTimeout(500);
  check('Maglia: prévia de sempre', await page.evaluate(() => !!document.getElementById('_pedidoPreviaModal') && !document.getElementById('gnHoraContagem') && !document.getElementById('gnCarosAviso')));
  await limparHora(); await preparar('BANGU');
  await page.evaluate(() => { window._h = gnContagemHora; window._t = gnContagemTeto; delete window.gnContagemHora; delete window.gnContagemTeto; });
  await abrir('final');
  const sem = await enviar('final');
  check('sem os arquivos, a prévia e o envio são os de sempre', sem.envios === 1 && sem.linhas === banco.certo, sem);
  check('nenhum erro de página no Lojas', erros.length === 0, erros.join(' | '));

  // ══ 3. Na conta do estoque ═════════════════════════════════════════════════════════
  const est = await ctx.newPage();
  await est.goto('about:blank');
  await est.evaluate(() => { window.gnFetchJson = async () => null; });
  await est.addScriptTag({ path: CAMINHOS.pub('gn-estoque.js') });
  const E = await est.evaluate(() => {
    const X = gnEstoque, d = iso => X._tsRecebimento({ validado_em: iso, chegou_em: null, gn_provisoes: { catalogo_id: 'q' } }, cont, horas), dia = ts => new Date(Date.parse(ts) - 3 * 3600000).toISOString().slice(0, 10);
    const cont = [{ catalogo_id: 'q', data_contagem: '2026-12-28', criado_em: '2026-12-28T16:00:00-03:00' }];
    let horas = X._horasPorLoja([{ loja_slug: 'bangu', data_contagem: '2026-12-28', contado_em: '2026-12-28T12:00:00+00:00' }]).bangu;   // 9h
    const r = { depois: dia(d('2026-12-28T11:00:00-03:00')), antes: dia(d('2026-12-28T08:00:00-03:00')) };
    horas = { '2026-12-28': '2026-12-27T23:30:00-03:00' }; r.vespera = dia(d('2026-12-28T08:00:00-03:00'));
    horas = undefined; r.semResposta = dia(d('2026-12-28T11:00:00-03:00')); r.semRespostaTarde = dia(d('2026-12-28T17:00:00-03:00'));
    horas = { '2026-12-28': '2026-12-28T09:00:00-03:00' };
    r.respondeu = X._tsRecebimento({ validado_em: '2026-12-28T11:00:00-03:00', chegou_em: '2026-12-26', gn_provisoes: { catalogo_id: 'q' } }, cont, horas).slice(0, 10);
    r.lixo = JSON.stringify([X._horasPorLoja(null), X._horasPorLoja({ message: 'x' }), X._horasPorLoja([null, {}])]);
    return r;
  });
  check('contou às 9h, entrega conferida às 11h, enviou às 16h: a entrega é da semana nova', E.depois === '2026-12-28', E);
  check('conferida às 8h, antes de contar: já estava na contagem', E.antes === '2026-12-27', E);
  check('contou na véspera: tudo o que chegou no dia é da semana nova', E.vespera === '2026-12-28', E);
  check('sem resposta: a regra de sempre, pela hora do envio', E.semResposta === '2026-12-27' && E.semRespostaTarde === '2026-12-28', E);
  check('se a loja disse o dia da chegada, ele continua mandando', E.respondeu === '2026-12-26', E);
  check('sem a tabela no banco, a conta segue', E.lixo === '[{},{},{}]', E.lixo);

  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
