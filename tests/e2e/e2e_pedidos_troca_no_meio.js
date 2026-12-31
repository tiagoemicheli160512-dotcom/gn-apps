// 31/12/2026 — Pedidos: trocar de aba, de dia ou de região enquanto a Hortifruti/Urgente ainda carrega.
// Erro antigo: com internet lenta, tocar em Hortifruti e voltar para o Pedido deixava o pedido da Hortifruti por baixo
// da aba Pedido, e a quantidade digitada ia para ele. Também acontecia sem lentidão no "Ver Provisões" da Hortifruti e
// ao trocar de região dentro dela.
// Contraprova: com o arquivo de antes (ARQ_PEDIDOS=...) falham A, B, C, D, E, F, G e H.
// Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const SB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const S0 = '2026-12-28';
const PROD = [['c1', 'BEBIDAS', 'AMBEV', 'Refrigerante', 'CX', 30], ['c2', 'HORTIFRUTI', 'HORTI', 'Tomate', 'KG', 7]].flatMap(p => ['RJ', 'SP'].map(r => ({ id: p[0] + (r === 'SP' ? 's' : ''), item_id: 1, grupo: p[1], subgrupo: null, fornecedor: p[2], produto: p[3], und: p[4], custo: p[5], ativo: true, und_por_caixa: null, regiao: r })));
const ped = (id, regiao, x) => Object.assign({ id, data_pedido: '2026-12-30', comprador: 'Teste', regiao, status: 'RASCUNHO', criado_em: '2026-12-28T12:00:00Z', semana_inicio: S0, lojas_escopo: null }, x);
const item = (id, p, c, l, q) => ({ id, pedido_id: p, catalogo_id: c, loja_slug: l, qtd_pedida: q, custo_unitario: 10, divergencia: false });
const T = { gn_catalogo: PROD,
  gn_lojas_pedido: [['bangu', 'Bangu', 'RJ'], ['caxias', 'Caxias', 'RJ'], ['itaquera', 'Itaquera', 'SP']].map(([s, n, r], i) => ({ id: 'l' + i, slug_pedido: s, nome_display: n, nome: n, ordem: i, ativo: true, regiao: r })),
  gn_fornecedores_pedido: ['AMBEV', 'HORTI'].map((n, i) => ({ id: 'f' + i, nome: n, dias_entrega: ['TER'], ativo: true })),
  gn_pedidos: [ped('semana-rj', 'RJ'), ped('semana-sp', 'SP'), ped('horti-hoje', 'HORTIFRUTI'), ped('horti-ontem', 'HORTIFRUTI', { data_pedido: '2026-12-29' }), ped('urgente-hoje', 'URGENTE'), ped('fechado-rj', 'RJ', { status: 'CONFIRMADO' })],
  gn_pedido_itens: [item('i1', 'semana-rj', 'c1', 'bangu', 6), item('i2', 'horti-hoje', 'c2', 'bangu', 8), item('i3', 'horti-ontem', 'c2', 'bangu', 3), item('i5', 'fechado-rj', 'c1', 'caxias', 5), item('i4', 'semana-sp', 'c1s', 'itaquera', 4)] };
function busca(url) {
  const u = new URL(url); let r = T[u.pathname.split('/rest/v1/')[1]] || [];
  for (const [c, v] of u.searchParams) { const m = /^(eq|neq|in)\.(.*)$/s.exec(v); if (!m || ['or', 'select'].includes(c)) continue; const l = m[2].replace(/^\(|\)$/g, '').split(',').map(x => x.replace(/"/g, ''));
    r = r.filter(x => !(c in x) || (m[1] === 'eq' ? String(x[c]) === m[2] : m[1] === 'neq' ? String(x[c]) !== m[2] : l.includes(String(x[c])))); }
  return r;
}
let browser;
async function abrir() {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
  const x = { ctx, gravou: [], lento: 0, atraso: null, cai: null };
  await ctx.route('**/rest/v1/**', async r => { const q = r.request(), url = decodeURIComponent(q.url());
    if (!/GET|HEAD/.test(q.method())) { x.gravou.push(q.method() + ' ' + url.split('/rest/v1/')[1] + ' ' + q.postData()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); }
    if (x.cai && x.cai.test(url)) return r.abort();
    const d = busca(q.url()), ms = x.atraso ? x.atraso(url) : 0; if (ms) await new Promise(s => setTimeout(s, ms));
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${d.length}/${d.length}` }, body: JSON.stringify(/pgrst\.object/.test(q.headers().accept || '') ? d[0] || null : d) }).catch(() => {}); });
  await ctx.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }));
  await ctx.addInitScript(() => { localStorage.setItem('gn_aviso_guia_v1', '1'); sessionStorage.setItem('gn_pedidos_dias_entrega_adiado', '1');
    localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', cargo: 'mestre', ts: Date.now(), permissoes: { pedidos: true, master: true } })); });
  x.page = await ctx.newPage(); x.erros = []; x.page.on('pageerror', e => x.erros.push(String(e.message || e)));
  await x.page.goto('file://' + PEDIDOS);
  await x.page.waitForFunction(() => { try { return S.pedidoAtual && S.catalogo.length && getComputedStyle(document.getElementById('app')).display !== 'none' && document.querySelector('#grupos-lista'); } catch (e) { return false; } }, null, { timeout: 20000 });
  await x.page.waitForTimeout(500);
  return x;
}
const toca = (x, k) => x.page.evaluate(k => { setTab(k); }, k);
const est = x => x.page.evaluate(() => ({ aba: S.tab, pedido: S.pedidoAtual && S.pedidoAtual.id, itens: Object.keys(S.pedidoItens).sort().join(), txt: document.getElementById('content').innerText.slice(0, 80), carregando: /Carregando/.test(document.getElementById('content').innerText), lista: !!document.querySelector('#grupos-lista') }));
// Digita na aba aberta e devolve em que pedido gravou.
const digita = async (x, c = 'c1', l = 'bangu') => { x.gravou.length = 0; await x.page.evaluate(([c, l]) => qtdChanged(c, l, 10, '7', true), [c, l]); await x.page.waitForTimeout(700); const g = x.gravou.filter(g => /gn_pedido_itens/.test(g)).join(' '); return (g.match(/semana-rj|semana-sp|horti-hoje|horti-ontem|urgente-hoje/) || g.match(/"?id"?=?eq\.i\d/) || ['nada'])[0]; };
const LENTO = u => /gn_pedidos|gn_pedido_itens/.test(u) ? 900 : 0;

const casos = [
  async () => { const x = await abrir(); x.atraso = LENTO;
    await toca(x, 'hortifruti'); await x.page.waitForTimeout(300); await toca(x, 'pedido'); await x.page.waitForTimeout(150);
    let r = await est(x);
    check('A. voltando com a internet lenta, o Pedido aparece na hora com o da semana', r.aba === 'pedido' && r.pedido === 'semana-rj' && r.itens === 'c1' && r.lista && !r.carregando, r);
    await x.page.waitForTimeout(3500); r = await est(x); x.atraso = null;
    check('A. Hortifruti e volta ao Pedido antes de ela carregar: fica o pedido da semana', r.pedido === 'semana-rj' && r.itens === 'c1' && r.lista, r);
    check('A. e o digitado grava nele', /semana-rj|i1/.test(await digita(x)), x.gravou);
    check('A. sem erro na tela', !x.erros.length, x.erros); await x.ctx.close(); },
  async () => { const x = await abrir(); x.atraso = LENTO;
    await toca(x, 'hortifruti'); await x.page.waitForTimeout(200); await toca(x, 'urgente'); await x.page.waitForTimeout(200); await toca(x, 'edu'); await x.page.waitForTimeout(4000);
    let r = await est(x);
    check('B. Hortifruti, Urgente e Edu em seguida: no Edu vale o pedido da semana', r.aba === 'edu' && r.pedido === 'semana-rj', r);
    await toca(x, 'pedido'); await toca(x, 'hortifruti'); await x.page.waitForTimeout(250); await toca(x, 'catalogo'); await x.page.waitForTimeout(250); await toca(x, 'hortifruti'); await x.page.waitForTimeout(4500); r = await est(x);
    check('B. ida e volta que termina na Hortifruti: abre o pedido dela', r.aba === 'hortifruti' && r.pedido === 'horti-hoje' && !r.carregando, r);
    x.atraso = null; await toca(x, 'pedido'); await x.page.waitForTimeout(700); check('B. e o da semana continua guardado', (await est(x)).pedido === 'semana-rj', await est(x)); await x.ctx.close(); },
  async () => { const x = await abrir();
    await toca(x, 'hortifruti'); await x.page.waitForTimeout(600); let r = await est(x);
    check('C. sem lentidão a Hortifruti abre o pedido do dia', r.pedido === 'horti-hoje' && r.itens === 'c2', r);
    check('C. e o digitado nela grava nela', /horti-hoje|i2/.test(await digita(x, 'c2')), x.gravou);
    await x.page.evaluate(() => verProvisoes()); await x.page.waitForTimeout(600); r = await est(x); await toca(x, 'pedido'); await x.page.waitForTimeout(600); const p = await est(x);
    check('C. "Ver Provisões" da Hortifruti e depois Pedido: fica o pedido da semana', r.aba === 'provisoes' && p.pedido === 'semana-rj' && p.itens === 'c1', [r, p]); await x.ctx.close(); },
  async () => { const x = await abrir();
    await toca(x, 'hortifruti'); await x.page.waitForTimeout(500); await x.page.evaluate(() => { trocarRegiaoPedido('SP'); }); await x.page.waitForTimeout(700); await toca(x, 'pedido'); await x.page.waitForTimeout(900);
    const r = await est(x), reg = await x.page.evaluate(() => S.regiao);
    check('D. trocou para São Paulo dentro da Hortifruti e voltou: vale o pedido de São Paulo', reg === 'SP' && r.pedido === 'semana-sp' && r.lista, [reg, r]);
    check('D. e o digitado grava nele', /semana-sp|i4/.test(await digita(x, 'c1s', 'itaquera')), x.gravou); await x.ctx.close(); },
  async () => { const x = await abrir();
    await toca(x, 'hortifruti'); await x.page.waitForTimeout(500);
    x.atraso = u => /data_pedido=eq\.2026-12-29/.test(u) ? 1200 : /data_pedido=eq/.test(u) ? 100 : 0;
    await x.page.evaluate(() => { selecionarDataHortifruti('2026-12-29'); }); await x.page.waitForTimeout(150); await x.page.evaluate(() => { selecionarDataHortifruti('2026-12-30'); }); await x.page.waitForTimeout(2000);
    const r = await est(x); check('E. dois dias tocados em seguida: vale o último', r.pedido === 'horti-hoje' && !r.carregando, r); await x.ctx.close(); },
  async () => { const x = await abrir();
    await toca(x, 'hortifruti'); await toca(x, 'hortifruti'); await x.page.waitForTimeout(500); await toca(x, 'hortifruti'); await x.page.waitForTimeout(500); let r = await est(x);
    check('F. toque repetido na mesma aba não prende a tela', r.pedido === 'horti-hoje' && !r.carregando, r);
    await toca(x, 'pedido'); await toca(x, 'pedido'); await x.page.waitForTimeout(700); r = await est(x);
    check('F. e o Pedido volta com o da semana', r.pedido === 'semana-rj' && r.lista, r);
    x.atraso = LENTO; await x.page.evaluate(() => { trocarRegiaoPedido('SP'); }); await x.page.waitForTimeout(200); await toca(x, 'hortifruti'); await x.page.waitForTimeout(5000); r = await est(x);
    check('F. região trocada e Hortifruti tocada no meio: não fica o semanal por baixo', r.aba === 'hortifruti' && r.pedido !== 'semana-sp' && r.pedido !== 'semana-rj' && !r.carregando, r);
    x.atraso = null; await toca(x, 'pedido'); await x.page.waitForTimeout(900); r = await est(x); check('F. e o Pedido abre o de São Paulo', r.pedido === 'semana-sp' && r.lista, r); await x.ctx.close(); },
  async () => { const x = await abrir();
    await toca(x, 'hortifruti'); await x.page.waitForTimeout(500); x.cai = /gn_pedido_itens|gn_provisoes/; await x.page.evaluate(() => { if (S._fornsSemanal) S._fornsSemanal[0].add('AMBEV'); }); await toca(x, 'pedido'); await x.page.waitForTimeout(400);
    const r = await est(x), trava = await x.page.evaluate(() => S.fornecedoresConfirmados.has('AMBEV')); check('G. sem rede na volta: o Pedido abre com o que já estava na mão', r.pedido === 'semana-rj' && r.itens === 'c1' && r.lista && !r.carregando && trava, [r, trava]); await x.ctx.close(); },
  async () => { const x = await abrir(), ja = () => x.page.evaluate(() => (S.pedidosConfirmados.c1 || {}).caxias); const antes = await ja();
    await toca(x, 'urgente'); await x.page.waitForTimeout(500); await toca(x, 'pedido'); await x.page.waitForTimeout(900);
    check('H. depois da Urgente, o Pedido continua avisando o que já foi pedido na semana', antes === 5 && await ja() === 5, [antes, await ja()]); await x.ctx.close(); }
];
(async () => {
  browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  await Promise.all([0, 1, 2].map(async () => { for (let c; (c = casos.shift());) await c(); }));
  await browser.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
