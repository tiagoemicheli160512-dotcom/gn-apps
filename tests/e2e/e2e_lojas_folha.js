// Lojas — a informação abre POR CIMA, com voltar (gn-folha.js + gn-lojas-folha.js).
// Pedido do Tiago (26/12/2026), igual aos outros apps. Cobra, no celular:
//  - Entrega (a confirmar e já recebido), Notas e Guia abrem por cima com o MESMO conteúdo de quando
//    abriam no lugar ('antigo'); ‹ ›, ✕, fora, Esc e o voltar do celular;
//  - confirmar pela folha grava o mesmo que pela lista: o item certo, a quantidade digitada, uma vez;
//  - DEFEITO ANTIGO: a quantidade digitada em outro item voltava à prevista quando um item era confirmado
//    ou a lista recarregava — vale também com a folha desligada;
//  - as janelas, a contagem em lista e o "Mais" fecham com o voltar; a trava de carne não fecha;
//  - computador e gn_lj_folha = 'antigo' como antes. Loja, itens e valores inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || C.pub('gn-lojas.html'), FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 800))); c ? ok++ : falhou++; };
const lim = s => s.replace(/\s+/g, ' ').trim();
const CSS = `#loginOverlay,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-vendahist-faixa,#avisoBarrisOverlay{display:none!important}`;
const prov = (id, forn, x) => ({ id, pedido_id: 'p1', catalogo_id: 'c' + id, loja_slug: 'pedreira', fornecedor: forn, fornecedor_entregue: null, parcial_origem: null, data_entrega: '2026-12-16', data_entrega_fim: null,
  qtd_prevista: 10, valor_previsto: 100, status: 'AGUARDANDO', gn_catalogo: { produto: 'ITEM ' + id.toUpperCase(), und: 'UND', item_id: 1 }, gn_pedidos: { data_pedido: '2026-12-14', regiao: 'RJ', semana_inicio: '2026-12-14' }, ...x });
const rec = (id, forn, nf, x) => prov(id, forn, { status: 'RECEBIDO_OK', atualizado_em: '2026-12-15T12:00:00Z', data_entrega: '2026-12-15', gn_recebimentos: [{ qtd_recebida: 10, valor_recebido: 100, nota_numero: nf, nota_valor: 100, validado_por: 'Renata', validado_em: '2026-12-15T12:00:00Z' }], ...x });
const PEND = [prov('a', 'ALFA'), prov('b', 'ALFA'), prov('c', 'ALFA', { data_entrega: '2026-12-17' }), prov('k', 'KAPA'), ...'LMNOPQRSTU'.split('').map(l => prov('z' + l, l + ' FORN'))];
const HIST = [rec('h1', 'ALFA', '777111'), rec('h2', 'BETA', '888222', { status: 'DIVERGENCIA' })];

async function abrir(b, o) {
  const ctx = await b.newContext({ viewport: { width: o.w, height: o.h || 740 }, isMobile: !!o.toque, hasTouch: !!o.toque, timezoneId: 'America/Sao_Paulo' });
  await C.fixarRelogio(ctx, '2026-12-17T14:00:00-03:00');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
  const dial = { msgs: [], sim: true }; p.on('dialog', d => { dial.msgs.push(d.message()); return dial.sim ? d.accept() : d.dismiss(); });
  await p.addInitScript(({ antigo, css }) => { try { localStorage.removeItem('gn_lj_menu'); if (antigo) localStorage.setItem('gn_lj_folha', 'antigo'); else localStorage.removeItem('gn_lj_folha'); } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, { antigo: !!o.antigo, css: CSS });
  await p.goto('about:blank'); await p.goto('file://' + LOJAS);
  await p.waitForFunction(() => { try { return typeof confirmarEntrega === 'function' && typeof provisoesEntrega !== 'undefined' && typeof _ljMenuAtualizar === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.waitForTimeout(300);
  await p.evaluate(({ PEND, HIST }) => {
    window.__pend = PEND; window.__hist = HIST; window.__rpc = [];
    usuarioAtual = { nome: 'Renata', cargo: 'gerente', loja: 'PEDREIRA', id: 1, validado: true }; loja = 'PEDREIRA';
    sbRequest = async (rota, opt) => { await 0; const c = opt && opt.body ? JSON.parse(opt.body) : null;
      if (rota === 'rpc/gn_entrega_confirmar') { window.__rpc.push(c); window.__pend = window.__pend.filter(x => x.id !== (c.p_prov)); return 'ok'; }
      if (/^gn_provisoes\?.*status=eq\.AGUARDANDO/.test(rota)) return JSON.parse(JSON.stringify(window.__pend)); if (/^gn_provisoes\?.*status=in/.test(rota)) return window.__hist; return []; };
    autoSave = () => {}; showToast = t => { window.__toast = t; };
    const lo = document.getElementById('loginOverlay'); if (lo) lo.remove();
    _epNotaSet('ALFA', '58263', 600); _epNotaSet('KAPA', '99001', 100); render();
  }, { PEND, HIST });
  const est = () => p.evaluate(() => { const f = document.getElementById('lj-folha'), on = !!f && f.classList.contains('on'), g = on && f.querySelector('.gav'), fl = on && f.querySelector('.fl').getBoundingClientRect(), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '', ct = document.getElementById('content');
    const no = y => { const x = document.elementFromPoint(innerWidth / 2, y); return !!x && f.contains(x); };
    return { on, tit: on ? t(f.querySelector('.tit b')) : '', sub: on ? t(f.querySelector('.tit small')) : '', corpo: on ? t(g.querySelector('.rf-det')) : '', nota: on ? t(g.querySelector('.ep-nota-folha')) : '', filhos: on ? g.children.length : 0, lugares: document.querySelectorAll('.rf-lugar').length,
      cabe: !on || (fl.left >= -1 && fl.right <= innerWidth + 1 && fl.top >= 0 && fl.bottom <= innerHeight + 1 && g.scrollWidth <= g.clientWidth + 1), frente: on && no(fl.top + 30) && no(innerHeight - 8),
      setas: on ? [...f.querySelectorAll('.cab button')].map(x => getComputedStyle(x).visibility === 'hidden' || getComputedStyle(x).display === 'none' ? 'x' : x.disabled ? 'off' : 'on').join() : '',
      lista: [...ct.querySelectorAll('[data-rf]')].map(x => x.dataset.k).join(), abertos: [...ct.querySelectorAll('[data-rf] .rf-det')].filter(x => x.offsetHeight && x.parentNode.open !== false).length, y: Math.round(scrollY),
      dobrado: (i => i.length - new Set(i).size)([...ct.querySelectorAll('[id]'), ...(f ? f.querySelectorAll('[id]') : [])].map(x => x.id)) }; });
  const fechou = () => p.waitForFunction(() => { const f = document.getElementById('lj-folha'); return !f || !f.classList.contains('on'); }, null, { timeout: 3000 }).then(() => p.waitForTimeout(100)).then(() => true, () => false);
  const aba = async k => { await p.evaluate(k => goTab(k), k); await p.waitForTimeout(250); };
  return { ctx, p, erros, est, fechou, aba, dial };
}
const voltar = p => p.goBack().catch(() => {});
const CARTAO = k => `#content [data-rf][data-k="${k}"]:not(.rf-lugar)`, CAB = k => `${CARTAO(k)} > :is(.rf-cab,summary)`;
const tocar = async (p, k) => { await p.locator(CAB(k)).evaluate(x => x.scrollIntoView({ block: 'center' })); const r = await p.locator(CAB(k)).boundingBox(); await p.touchscreen.tap(r.x + r.width - 14, r.y + 14); await p.waitForTimeout(80); };
const igual = (a, q) => q instanceof RegExp ? q.test(a) : a === q;
const CASOS = [
  { nome: 'fornecedor a confirmar', aba: 'entrega', k: 'ep_pend_ALFA', tit: 'ALFA', sub: /3 a receber/, prox: 'KAPA' },
  { nome: 'fornecedor recebido', aba: 'entrega', k: 'ep_hist_ALFA', tit: 'ALFA', sub: /1 recebido/, prox: 'BETA' },
  { nome: 'nota', aba: 'notas', k: null, tit: /Nota (777111|888222)/, sub: /^(ALFA|BETA) · R\$ 100,00$/, prox: /Nota (777111|888222)/ },
  { nome: 'Guia', aba: 'guia', k: null, tit: /^[^\d]/, sub: 'Guia do app', prox: /./ }];

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  let a = await abrir(b, { w: 412, toque: true, antigo: true }); const ref = {};
  for (const c of CASOS) {
    await a.aba(c.aba); if (!c.k) c.k = (await a.est()).lista.split(',')[0];
    await tocar(a.p, c.k); const e = await a.est(); check("'antigo': " + c.nome + ' abre no lugar', !e.on && e.abertos === 1, e); ref[c.k] = lim(await a.p.locator(CARTAO(c.k) + ' > .rf-det').innerText());
    await tocar(a.p, c.k); check("'antigo': " + c.nome + ' fecha no lugar', (await a.est()).abertos === 0);
  }
  await a.aba('entrega'); await tocar(a.p, 'ep_pend_ALFA'); await digitacao(a, "'antigo': "); await a.ctx.close();
  a = await abrir(b, { w: 1200, h: 900 }); await a.aba('entrega'); await a.p.locator(CAB('ep_pend_ALFA')).click({ position: { x: 5, y: 5 } }); { const e = await a.est(); check('computador: abre no lugar', !e.on && e.abertos === 1, e); }
  await a.p.evaluate(() => { const i = document.getElementById('ep-forn-jump'); i.value = 'KAPA'; pularParaFornecedorEntrega('KAPA'); }); check('computador: a busca abre no lugar', (await a.est()).abertos === 2 && !(await a.est()).on); await a.ctx.close();

  // O que já foi digitado nos outros itens não volta ao previsto. Vale com e sem a folha.
  async function digitacao({ p }, L) {
    const v = () => p.evaluate(() => ['ep_qtd_a', 'ep_val_a', 'ep_qtd_c'].map(i => (document.getElementById(i) || {}).value).concat([(document.getElementById('ep_parc_a') || {}).checked]).join('|'));
    await p.fill('#ep_qtd_a', '7'); await p.fill('#ep_val_a', '70'); await p.locator('#ep_parc_a').check(); await p.evaluate(() => document.activeElement.blur());
    await p.locator('button[onclick="iniciarConfirmacaoEntrega(\'b\')"]').click(); await p.waitForFunction(() => window.__rpc.length === 1, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
    const g = await p.evaluate(() => window.__rpc.map(x => JSON.stringify(x)));
    check(L + 'confirmar grava uma vez, só o item b, com 10 e R$ 100', g.length === 1 && /"b"/.test(g[0]) && /:10\b/.test(g[0]) && /:100\b/.test(g[0]) && !/"a"/.test(g[0]), g);
    check(L + 'o que foi digitado no outro item continua (qtd, valor e parcial)', await v() === '7|70|10|true', await v());
    await p.evaluate(() => carregarEntregas(true)); await p.waitForTimeout(150); check(L + 'a lista recarregou: continua', await v() === '7|70|10|true', await v());
    await p.focus('#ep_qtd_c'); await p.keyboard.press('End'); await p.keyboard.type('5'); await p.evaluate(() => carregarEntregas(true)); await p.waitForTimeout(150);
    check(L + 'recarregar com alguém digitando não tira o campo', await v() === '7|70|105|true' && await p.evaluate(() => document.activeElement.id) === 'ep_qtd_c', await v()); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(100);
  }

  const largura = async w => {
    const a = await abrir(b, { w, toque: true }), { p, est, fechou, dial } = a, L = w + ' px: '; let e;
    for (const c of CASOS) {
      await a.aba(c.aba); await p.locator(CAB(c.k)).evaluate(x => x.scrollIntoView({ block: 'center' })); const antes = await est();
      await tocar(p, c.k); e = await est();
      check(L + c.nome + ': por cima, título e conteúdo', e.on && e.cabe && e.frente && e.filhos === 1 && !e.dobrado && igual(e.tit, c.tit) && igual(e.sub, c.sub) && e.corpo === ref[c.k] && e.corpo.length > 15 && e.setas === 'off,on,on', [e, ref[c.k]]);
      check(L + c.nome + ': atrás, a lista igual e fechada', e.lista === antes.lista && e.abertos === 0 && e.lugares === 1, [antes, e]);
      if (c.k === 'ep_pend_ALFA') check(L + 'a nota do fornecedor aparece na folha, com o trocar', /58263.*trocar/.test(e.nota), e.nota);
      if (FOTOS) await p.screenshot({ path: `${FOTOS}/lj_${c.k.slice(0, 7)}_${w}.png` });
      await p.tap('#lj-folha [data-rhf="1"]'); await p.waitForTimeout(60); e = await est(); check(L + c.nome + ': › vai para o vizinho', igual(e.tit, c.prox) && e.filhos === 1 && e.abertos === 0 && !e.dobrado, e);
      const corpo = e.corpo; await p.evaluate(() => _renderNoFundo()); await p.waitForTimeout(60); e = await est(); check(L + c.nome + ': sincronizou, continua aberta e igual', e.on && e.corpo === corpo && e.filhos === 1 && !e.dobrado, e);
      await voltar(p); check(L + c.nome + ': voltar fecha, no mesmo ponto', await fechou() && (e = await est()).lista === antes.lista && !e.abertos && !e.lugares && Math.abs(e.y - antes.y) < 2 && /gn-lojas/.test(p.url()), [e, antes.y]);
    }
    await a.aba('entrega');
    for (const [n, f] of [['toque fora', () => p.touchscreen.tap(w / 2, 15)], ['Esc', () => p.keyboard.press('Escape')], ['✕', () => p.tap('#lj-folha [data-rhf="x"]')]]) { await tocar(p, 'ep_pend_KAPA'); const on = (await est()).on; await f(); check(L + n + ' fecha', on && await fechou()); }
    await p.evaluate(() => { const i = document.getElementById('ep-forn-jump'); i.value = 'S FORN'; pularParaFornecedorEntrega('S FORN'); }); await p.waitForTimeout(80); e = await est(); check(L + 'a busca do fornecedor abre por cima', e.on && e.tit === 'S FORN' && await p.locator('#ep-forn-jump').inputValue() === '', e); await voltar(p); await fechou();
    // Confirmar por dentro da folha.
    await tocar(p, 'ep_pend_ALFA'); await digitacao(a, L); e = await est(); check(L + 'confirmou: a folha continua no fornecedor', e.on && e.tit === 'ALFA' && e.filhos === 1 && !e.dobrado, e);
    await voltar(p); await fechou(); await tocar(p, 'ep_pend_ALFA'); check(L + 'fechar e abrir de novo: o digitado continua', await p.locator('#lj-folha #ep_qtd_a').inputValue() === '7'); await voltar(p); await fechou();
    await tocar(p, 'ep_pend_KAPA'); await p.locator('#lj-folha button[onclick="iniciarConfirmacaoEntrega(\'k\')"]').click(); await p.waitForTimeout(500); await p.evaluate(() => _renderNoFundo()); await p.waitForTimeout(200); await p.evaluate(() => _renderNoFundo()); await p.waitForTimeout(200); e = await est();
    check(L + 'confirmou o último item: o fornecedor sai da lista e a folha fecha', !e.on && !e.lugares && !/KAPA/.test(e.lista), e);
    // Janelas: em cima da folha, o voltar fecha uma de cada vez.
    const tem = i => p.evaluate(i => { const x = document.getElementById(i); return !!x && getComputedStyle(x).display !== 'none'; }, i);
    await tocar(p, 'ep_pend_L_FORN'); await p.locator('#lj-folha button[onclick="iniciarConfirmacaoEntrega(\'zL\')"]').click(); await p.waitForTimeout(150); const j1 = await tem('modalNotaEntrega'), frente = await p.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight - 30).closest('#modalNotaEntrega'));
    await voltar(p); await p.waitForTimeout(150); const j2 = await tem('modalNotaEntrega'), f2 = (await est()).on; await voltar(p); check(L + 'janela da nota por cima da folha: voltar fecha a janela, depois a folha', j1 && frente && !j2 && f2 && await fechou(), [j1, frente, j2, f2]);
    for (const [n, i, f] of [['senha do mestre', 'masterLockModal', () => p.evaluate(() => pedirSenhaMestre(() => { window.__liberou = 1; }))], ['pergunta dos barris', 'modalBarrisResposta', () => p.evaluate(() => _mostrarModalBarrisResposta())],
      ['assinatura da avaria', 'avarAssinaModal', () => p.evaluate(() => _avariaAssinar('X', 1, () => { window.__liberou = 1; }))], ['Mais', 'ljm-veu', () => p.tap('#ljm-menu [data-ljm="mais"]')]]) {
      await f(); await p.waitForTimeout(200); const x = await tem(i); await voltar(p); await p.waitForTimeout(200); check(L + n + ': voltar fecha, não o app', x && !(await tem(i)) && /gn-lojas/.test(p.url()) && !(await p.evaluate(() => window.__liberou)), x);
    }
    // Nota em XML: pergunta antes de perder o que foi ligado.
    await p.evaluate(() => { abrirModalMatchNF([{ xProd: 'ITEM TESTE', qCom: 1, uCom: 'UN', vUnCom: 5, uTrib: 'UN', qTrib: 1 }], '4321', 'ALFA', '2026-12-16', []); }); await p.waitForTimeout(200);
    dial.msgs.length = 0; dial.sim = false; await voltar(p); await p.waitForTimeout(250); const m1 = await tem('modalMatchNF'); dial.sim = true; await voltar(p); await p.waitForTimeout(250);
    check(L + 'nota em XML: voltar pergunta; "não" mantém, "sim" fecha', m1 && !(await tem('modalMatchNF')) && dial.msgs.length === 2 && /Sair sem lançar esta nota/.test(dial.msgs[0]) && /gn-lojas/.test(p.url()), [m1, dial.msgs]);
    // Contagem em lista.
    await a.aba('pedido'); const g = await p.evaluate(() => { usuarioAtual.cargo = 'mestre'; gnContagemLista.abrir(); return !!document.getElementById('gnl'); }); await p.waitForTimeout(200); await voltar(p); await p.waitForTimeout(200); check(L + 'contagem em lista: voltar fecha', g && !(await p.locator('#gnl').count()) && /gn-lojas/.test(p.url()), g);
    // Trocar de aba com a folha aberta.
    await a.aba('entrega'); await tocar(p, 'ep_pend_M_FORN'); await a.aba('notas'); e = await est(); check(L + 'trocou de aba: a folha fecha', !e.on && !e.lugares, e);
    await p.waitForTimeout(900); check(L + 'sem erro', !a.erros.length, a.erros); await voltar(p); check(L + 'nada sobra no histórico: mais um voltar sai', p.url() === 'about:blank', p.url()); await a.ctx.close();
  };
  await Promise.all([largura(320), largura(412)]); await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
