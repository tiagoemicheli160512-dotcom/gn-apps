// "Número, eles precisam ser cada vez mais precisos" (24/12/2026): aviso de contagem que não
// tinha como ser, na prévia de Urgência/Finalizar do Lojas › Pedido (gn-contagem-teto.js).
//
// O que este teste protege, nesta ordem:
//   1. NUNCA TRAVA: com o aviso na tela, sem internet, com resposta lenta ou sem o arquivo, a
//      prévia abre na hora e o envio sai igual, com os mesmos números.
//   2. Só avisa o impossível: contagem anterior + tudo o que entrou + o que espera confirmação.
//   3. O número antigo e o teto nunca aparecem (a loja copiaria em vez de contar).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
  // O banco de mentira: `banco.modo` muda no meio do teste.
  const banco = { modo: 'ok', ant: [], receb: [], pend: [], conv: [], lidas: [], catalogo: [] };
  await ctx.route('**/rest/v1/**', async r => {
    const u = decodeURIComponent(r.request().url()), t = (u.split('/rest/v1/')[1] || '').split('?')[0];
    const j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (r.request().method() !== 'GET') return j([]);
    const nosso = t === 'gn_estoque_conversao' || (t === 'gn_recebimentos' && /validado_em=gte/.test(u) && /order=id\.asc/.test(u))
      || (t === 'gn_provisoes' && /select=catalogo_id,qtd_prevista&/.test(u)) || (t === 'gn_contagens_pedido' && /data_contagem=gte/.test(u));
    if (nosso) {
      banco.lidas.push(t);
      if (banco.modo === 'cai') return r.abort();
      if (banco.modo === 'erro') return r.fulfill({ status: 500, body: 'x' });
      if (banco.modo === 'lento') await new Promise(x => setTimeout(x, 2500));
      return j({ gn_estoque_conversao: banco.conv, gn_recebimentos: banco.receb, gn_provisoes: banco.pend, gn_contagens_pedido: banco.ant }[t]).catch(() => {});
    }
    if (t === 'gn_catalogo') return j(/item_id,produto&/.test(u) ? banco.catalogo : []);
    return j([]);
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof _abrirPreviaConfirmar === 'function' && PRODUTOS_PEDIDO.length > 20 && !!window.gnContagemTeto && typeof getMonday === 'function'; } catch (e) { return false; } }, null, { timeout: 30000 });

  // ══ 1. A regra ═══════════════════════════════════════════════════════════════════
  const R = await page.evaluate(() => {
    const T = gnContagemTeto, cv = (o) => Object.assign({ por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmado', entrada_lojas: false }, o);
    const it = o => [Object.assign({ item: 1, catalogoId: 'c1', produto: 'Queijo coalho', destino: 'QUEIJO', und: 'KG', cx: 0, avulso: 0, fator: 1, custo: 33 }, o)];
    const b = o => Object.assign({ ant: { c1: { atual: 20, data: '2026-12-14' } }, receb: [{ catalogo_id: 'c1', qtd: 40, dia: '2026-12-17' }], pend: [], conv: { 1: cv() } }, o);
    const n = (i, x, tr) => T.avaliar(it(i), b(x || {}), tr || []).length;
    const caixa = { receb: [{ catalogo_id: 'c1', qtd: 2, dia: '2026-12-17' }], conv: { 1: cv({ por_und_catalogo: 12 }) } };
    return {
      acima: n({ cx: 131 }), igual: n({ cx: 60 }), menos: n({ cx: 5 }), zero: n({ cx: 0 }), folga: n({ cx: 65 }),
      barato: n({ cx: 131, custo: 0.5 }), pend: n({ cx: 131 }, { pend: [{ catalogo_id: 'c1', qtd: 80 }] }),
      antes: n({ cx: 60 }, { receb: [{ catalogo_id: 'c1', qtd: 40, dia: '2026-12-13' }] }), mesmoDia: n({ cx: 60 }, { receb: [{ catalogo_id: 'c1', qtd: 40, dia: '2026-12-14' }] }),
      semAnt: n({ cx: 131 }, { ant: {} }), antZero: n({ cx: 131 }, { ant: { c1: { atual: 0, data: '2026-12-14' } } }),
      semReceb: n({ cx: 131 }, { receb: [] }), semConv: n({ cx: 131 }, { conv: {} }),
      confirmar: n({ cx: 131 }, { conv: { 1: cv({ status: 'confirmar' }) } }), semControle: n({ cx: 131 }, { conv: { 1: cv({ status: 'sem_controle' }) } }), porFora: n({ cx: 131 }, { conv: { 1: cv({ entrada_lojas: true }) } }),
      transf: n({ cx: 131 }, {}, [{ insumo: 'QUEIJO COALHO KG', data: '2026-12-18T12:00:00Z' }]), transfVelha: n({ cx: 131 }, {}, [{ insumo: 'QUEIJO COALHO KG', data: '2026-12-10T12:00:00Z' }]), transfOutro: n({ cx: 131 }, {}, [{ insumo: 'CAMARAO', data: '2026-12-18T12:00:00Z' }]),
      // 20 contados + 2 caixas de 12 = 44. Contar 44 está certo; 3 CX + 8 = 44 também.
      cxCerto: n({ cx: 3, avulso: 8, fator: 12, und: 'CX', custo: 120 }, caixa), cxErrado: n({ cx: 20, fator: 12, und: 'CX', custo: 120 }, caixa),
      ordem: T.avaliar([...it({ item: 1, cx: 80 }), ...it({ item: 2, catalogoId: 'c2', cx: 500 })], { ant: { c1: { atual: 20, data: '2026-12-14' }, c2: { atual: 1, data: '2026-12-14' } }, receb: [{ catalogo_id: 'c1', qtd: 1, dia: '2026-12-15' }, { catalogo_id: 'c2', qtd: 1, dia: '2026-12-15' }], pend: [], conv: { 1: cv(), 2: cv() } }, []).map(x => x.item).join(),
      vazio: T.avaliar(it({ cx: 131 }), null, []).length + T.avaliar(null, b({}), null).length,
      vale: [T.valeNaLoja('BANGU', 'RJ'), T.valeNaLoja('ITAQUERA', 'SP'), T.valeNaLoja('MAGLIA', 'RJ'), T.valeNaLoja('', 'RJ')].join(),
      dia: [T.diaBR('2026-12-15T01:30:00Z'), T.diaBR('2026-12-15'), T.diaBR(null)].join(),
      xss: T.html([{ item: "1');alert(1)//", produto: '<img src=x onerror=1>', und: 'KG', cx: 1, avulso: 0 }]),
      muitos: T.html(Array.from({ length: 11 }, (_, i) => ({ item: i, produto: 'P' + i, und: 'KG', cx: 1, avulso: 0 }))),
    };
  });
  check('contou mais do que podia ter: avisa', R.acima === 1, R.acima);
  check('contou igual, menos ou zero: não avisa', R.igual + R.menos + R.zero === 0);
  check('passou por pouco (até 10%) ou vale menos de R$ 50: não avisa', R.folga === 0 && R.barato === 0);
  check('entrega esperando confirmação conta como podendo ter chegado', R.pend === 0);
  check('entrada antes da contagem anterior não soma; no mesmo dia soma', R.antes === 1 && R.mesmoDia === 0, R);
  check('sem contagem anterior, ou com zero nela: não avisa', R.semAnt + R.antZero === 0);
  check('sem recebimento, sem conversão, a confirmar, sem controle e compra por fora: não avisa', R.semReceb + R.semConv + R.confirmar + R.semControle + R.porFora === 0, R);
  check('transferência recebida de nome parecido cala o aviso; antiga ou de outro item não', R.transf === 0 && R.transfVelha === 1 && R.transfOutro === 1);
  check('caixa e unidade: 3 CX + 8 = 44 está certo, 20 CX não', R.cxCerto === 0 && R.cxErrado === 1, R);
  check('o de maior valor vem primeiro', R.ordem === '2,1', R.ordem);
  check('dados faltando não quebram a regra', R.vazio === 0);
  check('vale nas lojas do Rio; SP e Maglia fora', R.vale === 'true,false,false,false', R.vale);
  check('o dia é o de Brasília', R.dia === '2026-12-14,2026-12-15,', R.dia);
  check('nome de produto não vira código na tela', !/<img/.test(R.xss) && !/alert\(1\)/.test(R.xss), R.xss);
  check('mostra 8 e conta o resto', (R.muitos.match(/gn-teto-linha/g) || []).length === 8 && /E mais 3 /.test(R.muitos));

  // ══ 2. Na prévia de verdade ══════════════════════════════════════════════════════
  const info = await page.evaluate(() => {
    const p = PRODUTOS_PEDIDO.filter(x => x.und === 'KG' && x.custo > 10).slice(0, 2);
    const seg = getMonday(new Date()); return { p: p.map(x => ({ item: x.item, produto: x.produto })), ant: wkKey(addDays(seg, -7)), hoje: wkKey(new Date()) };
  });
  const [A, B] = info.p;
  banco.catalogo = [{ id: 'cat-a', item_id: A.item, produto: A.produto }, { id: 'cat-b', item_id: B.item, produto: B.produto }];
  banco.ant = [{ catalogo_id: 'cat-a', atual: 20.375, data_contagem: info.ant }, { catalogo_id: 'cat-b', atual: 20, data_contagem: info.ant }];
  const rec = (c, q) => ({ qtd_recebida: q, validado_em: info.ant + 'T15:00:00Z', chegou_em: null, gn_provisoes: { loja_slug: 'bangu', catalogo_id: c } });
  banco.receb = [rec('cat-a', 31.625), rec('cat-b', 30)];
  banco.conv = [A, B].map(x => ({ item_id: x.item, por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmado', entrada_lojas: false }));

  const preparar = (lj) => page.evaluate(async ({ lj, A, B }) => {
    usuarioAtual = { nome: 'Teste', cargo: 'gerente', loja: lj }; loja = lj; tab = 'pedido';
    urgenciaGlobal = [String(A), String(B)]; _confirmandoPedido = false; _catalogoMap = null; _catalogoPorItemId = null; transferAll = {};
    await _carregarCatalogo();
    _urgSemanaIni = wkKey(getMonday(new Date())); _envioSemana = {}; semana = getMonday(new Date());
    gnContagemTeto._limpar(); document.getElementById('_pedidoPreviaModal')?.remove();
    const k = lojaKey(); pedidoAll[k] = {};
    setPedidoVal(A, 'cx', 5204.5); setPedidoVal(B, 'cx', 12);
    render();
  }, { lj, A: A.item, B: B.item });
  const abrir = (modo) => page.evaluate(m => { const t = performance.now(); _abrirPreviaConfirmar(m); return { ms: performance.now() - t, aberta: !!document.getElementById('_pedidoPreviaModal'), aviso: !!document.getElementById('gnTetoAviso') }; }, modo);
  const aviso = () => page.evaluate(() => { const a = document.getElementById('gnTetoAviso'); return a ? a.innerText : ''; });
  const esperaAviso = (ms) => page.waitForSelector('#gnTetoAviso', { timeout: ms || 8000 }).then(() => true, () => false);
  // O que o envio manda pro banco. É a comparação que prova que o aviso não muda nada.
  const enviar = (modo) => page.evaluate(async modo => {
    const posts = [], orig = window.sbRequest, oa = window.alert, oc = window.confirm, ot = window.showToast;
    let perguntas = 0;
    window.sbRequest = async (u, o) => { if ((o || {}).method === 'POST') posts.push({ t: String(u).split('?')[0], b: o.body }); return []; };
    window.alert = () => {}; window.confirm = () => { perguntas++; return true; }; window.showToast = () => {};
    const botao = [...document.querySelectorAll('#_pedidoPreviaModal button')].pop();
    try { botao.click(); await new Promise(r => setTimeout(r, 900)); } finally { window.sbRequest = orig; window.alert = oa; window.confirm = oc; window.showToast = ot; }
    const c = posts.filter(p => /gn_contagens_pedido/.test(p.t));
    return { perguntas, envios: c.length, linhas: c.length ? JSON.parse(c[0].b).map(x => x.catalogo_id + '=' + x.atual).sort().join() : '' };
  }, modo);
  const CERTO = 'cat-a=5204.5,cat-b=12';

  await preparar('BANGU');
  const a1 = await abrir('urgencia');
  check('a prévia abre na hora, sem esperar a conferência', a1.aberta && a1.ms < 300, a1);
  check('o aviso aparece na prévia da Urgência', await esperaAviso());
  const txt = await aviso();
  check('com o item e o número que a loja digitou', txt.includes(A.produto.trim()) && /5\.204,5 KG/.test(txt), txt);
  check('o item certo não aparece no aviso', !txt.includes(B.produto.trim()), txt);
  check('nem a contagem anterior nem o teto aparecem na tela', await page.evaluate(() => { const t = document.getElementById('_pedidoPreviaModal').innerHTML; return !/20[.,]375|31[.,]625|\b52\b/.test(document.getElementById('gnTetoAviso').innerHTML) && !/20[.,]375/.test(t); }));
  const medida = await page.evaluate(() => { const b = [...document.querySelectorAll('#_pedidoPreviaModal button')].pop().getBoundingClientRect(), a = document.getElementById('gnTetoAviso').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { topo: a.top, baixo: b.bottom, h: innerHeight, larg: document.getElementById('gnTetoAviso').scrollWidth - document.getElementById('gnTetoAviso').clientWidth, tocavel: /Confirmar Urg/.test(e && e.textContent || '') }; });
  check('em celular pequeno (360×640) o aviso e o botão de confirmar cabem', medida.topo >= 0 && medida.baixo <= medida.h + 1 && medida.larg <= 0 && medida.tocavel, medida);
  const e1 = await enviar('urgencia');
  check('com o aviso na tela o envio sai igual, com os mesmos números e uma pergunta só, a de sempre', e1.envios === 1 && e1.linhas === CERTO && e1.perguntas === 1, e1);

  await preparar('BANGU'); await abrir('final');
  check('o aviso aparece também no Finalizar', await esperaAviso());
  // Zerados + aviso juntos: a caixa rola e o botão continua à mão.
  const e2 = await enviar('final');
  check('e o Finalizar também sai igual', e2.envios === 1 && e2.linhas === CERTO, e2);

  await preparar('BANGU'); await abrir('final'); await esperaAviso();
  const outra = await page.evaluate(id => { window._pedidoGrupo = PRODUTOS_PEDIDO.find(p => p.grupo !== PRODUTOS_PEDIDO.find(x => x.item === id).grupo).grupo; render(); return !document.querySelector('[data-pid="' + id + '"]'); }, A.item);
  const corr = await page.evaluate(() => { document.querySelector('#gnTetoAviso button').click(); const f = document.activeElement, l = f && f.closest('[data-pid]'); return { modal: !!document.getElementById('_pedidoPreviaModal'), pid: l && l.dataset.pid }; });
  check('Corrigir fecha a prévia e abre o campo do item, mesmo com outra categoria na tela', outra && !corr.modal && corr.pid === String(A.item), corr);
  await page.evaluate(id => setPedidoVal(id, 'cx', 52), A.item);
  await abrir('final'); await page.waitForTimeout(1200);
  check('corrigido o número, o aviso some', (await aviso()) === '');
  await page.evaluate(id => { setPedidoVal(id, 'cx', 131); }, A.item);
  banco.pend = [{ catalogo_id: 'cat-a', qtd_prevista: 90 }];
  await abrir('final'); await page.waitForTimeout(1200);
  check('a prévia reaberta busca de novo: entrega que apareceu agora já conta', (await aviso()) === '');
  banco.pend = [];

  // ══ 3. Falhas: nunca trava ═══════════════════════════════════════════════════════
  for (const modo of ['cai', 'erro', 'lento']) {
    banco.modo = modo; await preparar('BANGU');
    const x = await abrir('urgencia');
    const env = await enviar('urgencia');
    check(({ cai: 'sem internet', erro: 'banco com erro', lento: 'resposta lenta' })[modo] + ': a prévia abre e o envio sai igual', x.aberta && x.ms < 300 && !x.aviso && env.envios === 1 && env.linhas === CERTO, { x, env });
    await page.waitForTimeout(modo === 'lento' ? 2800 : 100);
  }
  banco.modo = 'lento'; await preparar('BANGU'); await abrir('urgencia');
  await page.evaluate(() => document.getElementById('_pedidoPreviaModal').remove()); await page.waitForTimeout(3000);
  check('fechou antes da resposta: nada aparece depois', (await aviso()) === '');
  // Internet cai entre digitar e abrir a prévia: vale o que foi trazido ao começar a contar.
  banco.modo = 'ok'; await preparar('BANGU'); await page.waitForTimeout(1200);
  banco.modo = 'cai'; await abrir('urgencia');
  check('internet caiu depois de começar a contar: o aviso ainda aparece', await esperaAviso());
  banco.modo = 'ok';

  // ══ 4. Quem fica fora ════════════════════════════════════════════════════════════
  for (const lj of ['ITAQUERA', 'MAGLIA']) {
    await preparar(lj); banco.lidas = []; await abrir('final'); await page.waitForTimeout(900);
    check(lj + ': prévia de sempre, sem aviso e sem consulta', (await aviso()) === '' && !banco.lidas.length && await page.evaluate(() => !!document.getElementById('_pedidoPreviaModal')), banco.lidas);
  }
  await page.evaluate(() => { window._T = gnContagemTeto; }); await preparar('BANGU');
  await page.evaluate(() => { delete window.gnContagemTeto; });
  const s = await abrir('urgencia'); const es = await enviar('urgencia');
  check('sem o arquivo do aviso, a prévia e o envio são os de sempre', s.aberta && es.envios === 1 && es.linhas === CERTO, { s, es });

  // Digitar muitos itens não pode virar uma consulta por tecla.
  await page.evaluate(() => { window.gnContagemTeto = window._T; }); await preparar('BANGU'); await page.waitForTimeout(800); banco.lidas = [];
  await page.evaluate(id => { for (let i = 0; i < 40; i++) setPedidoVal(id, 'cx', i); }, B.item); await page.waitForTimeout(600);
  check('digitar 40 vezes não repete a busca', banco.lidas.length === 0, banco.lidas);

  check('nenhum erro de página', erros.length === 0, erros.join(' | '));
  console.log('\n' + ok + ' ok, ' + falhou + ' falhou'); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
