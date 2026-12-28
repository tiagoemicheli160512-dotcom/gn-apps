// Pedidos — a informação abre POR CIMA, com voltar (public/gn-folha.js + gn-pedidos-folha.js).
// Pedido do Tiago (26/12/2026), igual à Home, ao Painel, ao RH e à Manutenção. Cobra, no celular:
//  - loja em Provisões, Entrega (a confirmar, divergência, confirmados) e Barris, fornecedor em
//    Provisões de uma loja e cada parte do Guia: abrem por cima, com título e o conteúdo do computador;
//  - fornecedor dentro da loja abre no lugar, dentro da folha, e continua aberto depois da recarga;
//  - ‹ ›, ✕, toque fora, Esc e o voltar do celular; a lista fica igual, fechada e no mesmo ponto;
//  - a tela que recarrega do banco com a folha aberta não fecha, não pisca e não perde a rolagem;
//  - busca "ir para a loja/fornecedor" abre por cima; janela de validar e "Mais": o voltar fecha só eles;
//  - as abas de pedido (digitar quantidade), o computador e gn_pd_folha = 'antigo': no lugar, como antes.
// Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_PEDIDOS || C.pub('gn-pedidos.html');
const FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const lim = s => s.replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const abrir = async o => {
    const ctx = await b.newContext({ viewport: { width: o.w, height: o.h || 740 }, isMobile: !!o.toque, hasTouch: !!o.toque, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-12-22T15:00:00-03:00');
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await ctx.addInitScript(a => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true, pedidos: true }, ts: Date.now() })); localStorage.setItem('gn_pd_menu', 'novo'); localStorage.setItem('gn_pd_folha', a ? 'antigo' : 'sim'); } catch (e) {} }, !!o.antigo);
    const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    await p.goto('about:blank'); await p.goto('file://' + ARQ);
    await p.waitForFunction(() => { try { return typeof setTab === 'function' && window.gnPedidosFolha && getComputedStyle(document.getElementById('app')).display !== 'none' && !!S.tab; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.addStyleTag({ content: 'body>*:not(#app):not(#pdm-menu):not(#pdm-veu):not(.modal-bg):not(#toast):not(#pd-folha){display:none!important}' });
    await p.waitForTimeout(500);
    await p.evaluate(() => {
      const LS = ['bangu', 'caxias', 'pedreira'];
      S.lojas = LS.map((s, i) => ({ slug_pedido: s, nome_display: s[0].toUpperCase() + s.slice(1), ordem: i, regiao: 'RJ', ativo: true }));
      const pr = (id, loja, forn, prod, st, rec) => ({ id, loja_slug: loja, fornecedor: forn, status: st || 'AGUARDANDO', qtd_prevista: 2, valor_previsto: 100, data_entrega: '2026-12-23', gn_catalogo: { produto: prod, und: 'CX' }, gn_recebimentos: rec ? [rec] : [] });
      const P = [...Array.from({ length: 14 }, (_, i) => pr('b' + i, 'bangu', i < 10 ? 'AMBEV' : 'DUGOMES', 'Bangu item ' + (i + 1))), pr('c1', 'caxias', 'AMBEV', 'Caxias item'), pr('p1', 'pedreira', 'AMBEV', 'Pedreira item'), pr('p2', 'pedreira', 'ZETA', 'Pedreira zeta')];
      const R = { qtd_recebida: 1, diferenca_qtd: -1, recebido_por: 'Ana', observacao: '' };
      const CF = [pr('d1', 'bangu', 'AMBEV', 'Div Bangu', 'DIVERGENCIA', R), pr('d2', 'caxias', 'AMBEV', 'Div Caxias', 'DIVERGENCIA', R), pr('k1', 'bangu', 'AMBEV', 'Conf Bangu', 'RECEBIDO_OK', { ...R, diferenca_qtd: 0 }), pr('k2', 'pedreira', 'AMBEV', 'Conf Pedreira', 'RECEBIDO_OK', { ...R, diferenca_qtd: 0 })];
      const B = LS.map((l, i) => ({ id: 'x' + i, loja_slug: l, fornecedor: 'AMBEV', produto: 'Chopp ' + l, validade: '2027-01-1' + i }));
      window.__busca = 0; window.__espera = 0; window.S0 = S;
      const pega = f => async () => { __busca++; await new Promise(r => setTimeout(r, __espera)); f(); };
      carregarProvisoes = pega(() => { S.provisoes = S.provLoja ? P.filter(x => x.loja_slug === S.provLoja) : P; }); carregarProvisoesPendentes = async () => {}; carregarProvisoesExclusaoPendente = async () => {};
      carregarEntregasPendentes = pega(() => { S.entregasPendentes = P; }); carregarEntregasConfirmadas = async () => { S.entregasConfirmadas = CF; }; carregarBarris = pega(() => { S.barris = B; });
    });
    const est = () => p.evaluate(() => {
      const f = document.getElementById('pd-folha'), on = !!f && f.classList.contains('on'), g = on && f.querySelector('.gav'), fl = on && f.querySelector('.fl').getBoundingClientRect(), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
      const topo = on && document.elementFromPoint(innerWidth / 2, fl.top + 30), pe = on && document.elementFromPoint(innerWidth / 2, innerHeight - 8);
      return { on, tit: on ? t(f.querySelector('.tit b')) : '', sub: on ? t(f.querySelector('.tit small')) : '', corpo: on ? t(g) : '', filhos: on ? g.children.length : 0, top: on ? g.scrollTop : 0, lugares: document.querySelectorAll('.rf-lugar').length,
        cabe: !on || (fl.left >= -1 && fl.right <= innerWidth + 1 && fl.top >= 0 && fl.bottom <= innerHeight + 1 && g.scrollWidth <= g.clientWidth + 1), frente: !!(topo && f.contains(topo) && f.contains(pe)),
        setas: on ? [...f.querySelectorAll('.cab button')].map(x => getComputedStyle(x).visibility === 'hidden' || getComputedStyle(x).display === 'none' ? 'x' : x.disabled ? 'off' : 'on').join() : '',
        lista: [...document.querySelectorAll('#content [data-rf]')].map(x => x.dataset.k).join(), abertos: [...document.querySelectorAll('#content .rf-det')].filter(x => x.offsetHeight).length, y: Math.round(scrollY),
        dobrado: (ids => ids.length - new Set(ids).size)([...document.querySelectorAll('#content [id],#pd-folha [id]')].map(x => x.id)) };
    });
    const fechou = () => p.waitForFunction(() => { const f = document.getElementById('pd-folha'); return !f || !f.classList.contains('on'); }, null, { timeout: 3000 }).then(() => p.waitForTimeout(60)).then(() => true, () => false);
    const aba = async (k, loja) => { await p.evaluate(async ([k, loja]) => { S.provLoja = loja; await setTab(k); }, [k, loja || '']); await p.waitForTimeout(80); };
    return { ctx, p, erros, est, fechou, aba };
  };
  const voltar = p => p.goBack().catch(() => {});
  const CAB = k => `#content [data-rf][data-k="${k}"]:not(.rf-lugar) > .rf-cab`;
  const CASOS = [
    { nome: 'Provisões, loja', aba: 'provisoes', k: 'prov_loja_bangu', tit: 'Bangu', sub: '14 itens · R$ 1.400,00', prox: 'Caxias', setas: 'off,on,on' },
    { nome: 'Provisões, fornecedor', aba: 'provisoes', loja: 'bangu', k: 'prov_forn_AMBEV', tit: 'AMBEV', sub: '10 itens · R$ 1.000,00', prox: 'DUGOMES', setas: 'off,on,on' },
    { nome: 'Entrega, a confirmar', aba: 'entrega', k: 'entrega_pend_loja_caxias', tit: 'Caxias', sub: '1 item · R$ 100,00', prox: 'Pedreira', setas: 'on,on,on' },
    { nome: 'Entrega, divergência', aba: 'entrega', k: 'entrega_div_loja_bangu', tit: '⚠️ Bangu', sub: '1 item', prox: '⚠️ Caxias', setas: 'on,on,on', so: 'Div Bangu' },
    { nome: 'Entrega, confirmados', aba: 'entrega', k: 'entrega_conf_loja_pedreira', tit: 'Pedreira', setas: 'on,off,on', so: 'Conf Pedreira' },
    { nome: 'Barris', aba: 'barris', k: 'barris_loja_bangu', tit: /Bangu/, sub: '1 barril', prox: /Caxias/, setas: 'off,on,on' }];
  const igual = (a, q) => q instanceof RegExp ? q.test(a) : a === q;

  // ── O conteúdo é o mesmo do computador ──
  let a = await abrir({ w: 1200, h: 900 }), ref = {};
  for (const c of CASOS) { await a.aba(c.aba, c.loja); await a.p.locator(CAB(c.k)).click(); const e = await a.est(); check('computador: ' + c.nome + ' abre no lugar', !e.on && e.abertos >= 1); ref[c.k] = lim(await a.p.locator(`#content [data-k="${c.k}"] > .rf-det`).innerText()); await a.p.locator(CAB(c.k)).click(); }
  check('computador: sem erro', !a.erros.length, a.erros); await a.ctx.close();

  const largura = async w => {
    const a = await abrir({ w, toque: true }), { p, est, fechou } = a, L = w + ' px: '; let e;
    for (const c of CASOS) {
      await a.aba(c.aba, c.loja); const antes = await est();
      await p.locator(CAB(c.k)).evaluate(x => x.scrollIntoView({ block: 'center' })); const y0 = (await est()).y;
      await p.tap(CAB(c.k)); e = await est();
      check(L + c.nome + ': por cima, título, conteúdo e setas', e.on && e.cabe && e.frente && e.filhos === 1 && !e.dobrado && igual(e.tit, c.tit) && (!c.sub || e.sub === c.sub) && e.corpo === ref[c.k] && (!c.so || e.corpo.includes(c.so)) && e.setas === c.setas, e);
      check(L + c.nome + ': atrás, a lista igual e fechada', e.lista === antes.lista && !e.abertos && e.lugares === 1, [antes.lista, e]);
      if (FOTOS) await p.screenshot({ path: FOTOS + '/pd_' + c.k + '_' + w + '.png' });
      if (c.prox) { await p.tap('#pd-folha [data-rhf="1"]'); e = await est(); check(L + c.nome + ': › vai para a vizinha', igual(e.tit, c.prox) && e.filhos === 1 && !e.abertos && !e.dobrado, e); }
      await voltar(p); check(L + c.nome + ': voltar fecha, no mesmo ponto', await fechou() && (e = await est()).lista === antes.lista && !e.abertos && !e.lugares && Math.abs(e.y - y0) < 2 && /gn-pedidos/.test(p.url()), [e, y0]);
    }

    // Fornecedor dentro da loja e recarga do banco com a folha aberta.
    await a.aba('provisoes'); await p.tap(CAB('prov_loja_bangu')); await p.tap('#pd-folha #prov_loja_bangu_AMBEV > .rf-cab');
    e = await est(); check(L + 'fornecedor abre dentro da folha', e.on && e.tit === 'Bangu' && /Bangu item 1 /.test(e.corpo) && e.cabe, e);
    await p.evaluate(() => { document.querySelector('#pd-folha .gav').scrollTop = 200; __espera = 250; window.__r = renderProvisoes(); }); await p.waitForTimeout(80);
    e = await est(); check(L + 'enquanto recarrega, a folha segue na tela', e.on && /Bangu item 1 /.test(e.corpo), e);
    await p.evaluate(() => __r); await p.waitForTimeout(80); const e2 = await est();
    check(L + 'recarregou: aberta, sem dobrar, na mesma rolagem', e2.on && e2.filhos === 1 && e2.lugares === 1 && !e2.dobrado && e2.top === 200 && e2.corpo === e.corpo, e2);
    // Fechar no meio da recarga.
    await p.evaluate(() => { window.__r = renderProvisoes(); }); await p.waitForTimeout(40); await p.tap('#pd-folha [data-rhf="x"]'); await p.evaluate(() => __r); await p.waitForTimeout(80);
    e = await est(); check(L + 'fechada no meio da recarga: a lista vem fechada', !e.on && !e.lugares && !e.abertos && /prov_loja_bangu/.test(e.lista), e);
    await p.evaluate(() => { __espera = 0; });

    for (const [n, f] of [['toque fora', () => p.touchscreen.tap(w / 2, 20)], ['Esc', () => p.keyboard.press('Escape')]]) { await p.tap(CAB('prov_loja_pedreira')); await f(); check(L + n + ' fecha', await fechou()); }

    // Busca
    await p.locator('#prov-loja-jump').fill('Caxias'); await p.waitForTimeout(60); e = await est(); check(L + 'busca da loja abre por cima', e.on && e.tit === 'Caxias' && !e.abertos, e); await voltar(p); await fechou();

    // Janela de validar por cima da folha.
    await a.aba('entrega'); await p.tap(CAB('entrega_pend_loja_caxias')); await p.tap('#pd-folha .gav .prov-item'); await p.waitForTimeout(80);
    const modal = () => p.evaluate(() => { const m = document.getElementById('modal-bg'), r = document.elementFromPoint(innerWidth / 2, innerHeight - 60); return [m.classList.contains('ativo'), m.contains(r)].join(); });
    check(L + 'validar abre na frente da folha', await modal() === 'true,true', await modal()); await voltar(p); await p.waitForTimeout(80);
    check(L + 'voltar fecha só a janela', await modal() === 'false,false' && (await est()).on); await voltar(p); check(L + 'e depois a folha', await fechou());

    // Trocar de aba com a folha aberta (aviso que leva a outra aba): fecha.
    await p.tap(CAB('entrega_pend_loja_caxias')); await a.aba('barris'); e = await est(); check(L + 'trocou de aba: a folha fecha', !e.on && !e.lugares && S0(e), e);

    await p.tap('#pdm-menu [data-pdm="_mais"]'); await p.waitForTimeout(60); await voltar(p); await p.waitForTimeout(80);
    check(L + 'voltar fecha o Mais, não o app', await p.evaluate(() => !document.getElementById('pdm-veu').classList.contains('on')) && /gn-pedidos/.test(p.url()));
    await a.aba('guia'); await p.locator('#content details[data-rf] > summary').nth(1).tap(); e = await est();
    check(L + 'Guia por cima', e.on && e.cabe && e.sub === 'Guia do app' && e.tit.length > 2 && !/^\d/.test(e.tit) && e.corpo.length > 80 && e.setas === 'on,on,on', e);
    await p.tap('#pd-folha [data-rhf="x"]'); await fechou(); check(L + 'Guia: fechado no lugar', await p.locator('#content details[open]').count() === 0 && !(await est()).lugares);
    await p.waitForTimeout(900); await voltar(p); check(L + 'nada sobra no histórico: mais um voltar sai', p.url() === 'about:blank', p.url());
    check(L + 'sem erro', !a.erros.length, a.erros); await a.ctx.close();
  };
  const S0 = e => /barris_loja_/.test(e.lista);
  await Promise.all([largura(320), largura(412)]);

  a = await abrir({ w: 360, toque: true });
  await a.p.evaluate(async () => { await setTab('pedido'); S.catalogo = [{ id: 'c1', produto: 'Item A', fornecedor: 'FORN A', grupo: 'BEBIDAS', ativo: true, custo: 10 }]; S.lojaAtiva = 'bangu'; S.gruposAbertos.clear(); renderPedido(); });
  if (await a.p.locator('#grupo-BEBIDAS').count()) { await a.p.evaluate(() => toggleGrupo('BEBIDAS')); check('aba de pedido: o grupo abre no lugar', !(await a.est()).on && await a.p.evaluate(() => document.getElementById('grupo-BEBIDAS').classList.contains('aberto'))); }
  else check('aba de pedido: o grupo aparece', false);
  await a.ctx.close();
  // Entrega aberta direto, sem passar pelas Provisões: o toque para validar respondia só a quem tinha passado.
  a = await abrir({ w: 360, toque: true }); await a.p.evaluate(() => { S.provisoes = []; }); await a.aba('entrega'); await a.p.tap(CAB('entrega_pend_loja_caxias')); await a.p.tap('#pd-folha .gav .prov-item'); await a.p.waitForTimeout(80);
  check('Entrega aberta direto: tocar para validar abre a janela do item', await a.p.evaluate(() => document.getElementById('modal-bg').classList.contains('ativo') && /Caxias item/.test(document.getElementById('modal-box').innerText)));
  await a.p.evaluate(id => confirmarEntrega(id), 'c1'); await a.p.waitForTimeout(150);
  { const e = await a.est(); check('confirmou pela Entrega: continua na Entrega, com a loja aberta', /entrega_pend_loja_bangu/.test(e.lista) && !/prov_loja/.test(e.lista) && e.on && e.tit === 'Caxias', e); }
  await a.ctx.close();
  a = await abrir({ w: 360, toque: true, antigo: true }); await a.aba('provisoes'); await a.p.tap(CAB('prov_loja_bangu')); let e = await a.est(); check("'antigo': abre no lugar", !e.on && e.abertos >= 1); await a.p.tap(CAB('prov_loja_bangu')); check("'antigo': e fecha no lugar", !(await a.est()).abertos); await a.ctx.close();
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
