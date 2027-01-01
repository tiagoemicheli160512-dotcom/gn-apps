// Pedidos no COMPUTADOR — central com avisos (layout 2027, gn-pedidos-central.js).
// Pedido do Tiago (31/12/2026): o mesmo layout do Painel, da Home da loja, do Check-list e do Lojas.
// Cobra:
//  - coluna, abas no topo e Buscar: as MESMAS 20 abas da fila de sempre (.nav), e só as que a permissão mostra;
//  - NADA do app muda: o conteúdo de cada aba é igual, letra por letra, ao do layout antigo, e o layout não grava nada;
//  - quantidade digitada grava igual ao antigo; trocar para a Hortifruti no meio grava no pedido da semana;
//  - direita: os avisos saem do que o app já carregou, respeitam a permissão e levam à aba (o sino abre a janela de
//    sempre); nas abas de pedido os cartões vão para lá sem se repetir e voltam no Antigo, ao estreitar e ao imprimir;
//  - tema escuro só na central, sem gravar escolha; a escolha do aparelho vence; nada ilegível nos dois temas nem
//    nas janelas; no Antigo, no celular e abaixo de 1100 px o app continua claro, como antes;
//  - cabeçalho e busca de produto presos ao rolar; nada vaza em 1100, 1366 e 1920 px; o teclado não passa por baixo de janela.
// Contraprova: com o arquivo do origin/main (ARQ_PEDIDOS=public/_base_pedidos.html) falha na espera de _pdCentral.
// Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
const SB = require('fs').readFileSync(require('path').join(CAMINHOS.FIXTURES || __dirname + '/../fixtures', 'supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700)); };
const TODAS = ['pedido', 'edu', 'oseas', 'matheus', 'hortifruti', 'urgente', 'provisoes', 'entrega', 'faltas-dia', 'barris', 'producao', 'terceiros', 'avarias', 'catalogo', 'fornecedores', 'fichas', 'carnes', 'trios', 'historico', 'guia'];

// ── Banco de mentira: filtros eq/neq/in/gte/lte/is do PostgREST em cima destas linhas ──
const S0 = '2026-12-28', SA = '2026-12-21', L = [['bangu', 'Bangu'], ['caxias', 'Caxias'], ['pedreira', 'Pedreira']];
const PROD = [['BEBIDAS', 'AMBEV', 'Chopp Claro 50 litros', 'UN', 495], ['BEBIDAS', 'AMBEV', 'Refrigerante Lata', 'CX', 31.9], ['PROTEÍNA', 'SAUDALI/CIACARNE', 'Picanha', 'KG', 69], ['PRODUÇÃO', 'PETISCOS', 'Batata Frita', 'PCT', 28], ['EMBALAGENS', 'WASAN', 'Guardanapo', 'CX', 54], ['HORTIFRUTI', 'HORTI', 'Tomate', 'KG', 7]]
  .map((p, i) => ({ id: 'c' + (i + 1), item_id: i + 1, grupo: p[0], subgrupo: null, fornecedor: p[1], produto: p[2], und: p[3], custo: p[4], ativo: true, und_por_caixa: p[3] === 'CX' ? 12 : null, regiao: 'RJ' }));
const LOJAS = L.map(([s, n], i) => ({ id: 'l' + i, slug_pedido: s, nome_display: n, nome: n, ordem: i + 1, ativo: true, regiao: 'RJ' }));
const item = (id, ped, c, l, q) => ({ id, pedido_id: ped, catalogo_id: c, loja_slug: l, qtd_pedida: q, custo_unitario: PROD.find(p => p.id === c).custo, divergencia: false, qtd_cx: null, qtd_und: null, entrega_semana: false, gn_catalogo: PROD.find(p => p.id === c) });
const prov = (id, c, l, d, st, q) => { const p = PROD.find(p => p.id === c); return { id, pedido_id: 'pa', catalogo_id: c, loja_slug: l, fornecedor: p.fornecedor, data_entrega: d, data_entrega_fim: null, qtd_prevista: q, valor_previsto: q * p.custo, status: st, criado_em: '2026-12-21T15:00:00Z', atualizado_em: '2026-12-29T15:00:00Z', gn_catalogo: p, gn_pedidos: { data_pedido: SA, regiao: 'RJ', semana_inicio: SA }, gn_recebimentos: st === 'AGUARDANDO' ? [] : [{ qtd_recebida: st === 'DIVERGENCIA' ? q - 1 : q, valor_recebido: q * p.custo, validado_por: 'Teste', validado_em: '2026-12-29T15:00:00Z', nota_numero: '888222' }] }; };
// A venda da semana anterior (sexta fechada) e dois pedidos do hortifruti de outros dias, ainda sem confirmar.
const VENDA_ANT = [16532, 10440, 11310, 5120, 0, 9930, 112640].map((v, i) => ({ loja: 'Bangu', data_operacao: '2026-12-' + (21 + i), venda_salao: v, venda_delivery: 0, faltas: [] }));
const HORTI = ['2026-12-29', '2026-12-24'];
const T = { gn_catalogo: PROD, gn_lojas_pedido: LOJAS,
  gn_fornecedores_pedido: [...new Set(PROD.map(p => p.fornecedor))].map((n, i) => ({ id: 'f' + i, nome: n, dias_entrega: i === 3 ? [] : ['TER', 'QUI'], contato: '', observacao: '', ativo: true, prazo_dias_min: null, prazo_dias_max: null })),
  gn_pedidos: [{ id: 'ps', data_pedido: S0, comprador: 'Teste', regiao: 'RJ', status: 'RASCUNHO', criado_em: '2026-12-28T12:00:00Z', semana_inicio: S0, lojas_escopo: null }, { id: 'pa', data_pedido: SA, comprador: 'Teste', regiao: 'RJ', status: 'CONFIRMADO', criado_em: '2026-12-21T12:00:00Z', semana_inicio: SA }, { id: 'ph', data_pedido: '2026-12-30', comprador: 'Lojas', regiao: 'HORTIFRUTI', status: 'RASCUNHO', criado_em: '2026-12-30T11:00:00Z', semana_inicio: null }, ...HORTI.map(d => ({ id: 'h' + d, data_pedido: d, comprador: 'Lojas', regiao: 'HORTIFRUTI', status: 'RASCUNHO', criado_em: d + 'T11:00:00Z', semana_inicio: null }))],
  gn_pedido_itens: [item('i1', 'ps', 'c1', 'bangu', 6), item('i2', 'ps', 'c3', 'bangu', 20), item('i3', 'ps', 'c4', 'caxias', 9), item('i4', 'pa', 'c1', 'bangu', 5), item('i5', 'ph', 'c6', 'bangu', 8), ...HORTI.map((d, i) => item('ih' + i, 'h' + d, 'c6', L[i][0], 5))],
  gn_provisoes: [prov('v1', 'c1', 'bangu', '2026-12-29', 'AGUARDANDO', 4), prov('v2', 'c5', 'caxias', '2026-12-29', 'AGUARDANDO', 2), prov('v3', 'c3', 'pedreira', '2026-12-31', 'AGUARDANDO', 30), prov('v4', 'c4', 'bangu', '2026-12-29', 'RECEBIDO_OK', 10), prov('v5', 'c2', 'caxias', '2026-12-29', 'DIVERGENCIA', 8)],
  gn_barris_validade: [{ id: 'b1', loja: 'bangu', loja_slug: 'bangu', catalogo_id: 'c1', produto: 'Chopp Claro 50 litros', fornecedor: 'AMBEV', validade: '2027-01-03', status: 'ATIVO', criado_por: 'Teste', criado_em: '2026-12-20T12:00:00Z' }],
  gn_alertas_compras: [{ id: 1, loja: 'BANGU', tipo: 'finalizado', qtd_itens: 40, detalhes: 'Pedido da semana', criado_por: 'Teste', criado_em: '2026-12-30T12:10:00Z', lido: false }, { id: 2, loja: 'CAXIAS', tipo: 'urgencia', qtd_itens: 5, detalhes: 'Tomate', criado_por: 'Teste', criado_em: '2026-12-30T11:42:00Z', lido: false }],
  gn_pedido_envio_semana: [{ loja_slug: 'bangu', loja: 'bangu', semana_inicio: S0, final_em: '2026-12-28T18:10:00Z', final_por: 'Teste', final_itens: 40 }],
  checklist_diario: [...VENDA_ANT, { loja: 'Bangu', data_operacao: '2026-12-30', faltas: [{ nome: 'Tomate', quantidade: '10 kg', urgencia: 'Alta' }, { nome: 'Guardanapo', quantidade: '2 cx', urgencia: 'Media' }] }],
  gn_trios_agenda: [5, 12, 26].map((d, i) => ({ id: 't' + i, data: '2026-12-' + String(d).padStart(2, '0'), horario_inicio: '19:00', horario_fim: '22:00', loja: 'bangu', artista: 'Trio Exemplo', cache: 450, confirmado: i < 1, couver_qtd: 40, couver_valor: 400, presenca_confirmada: i < 1, banda_nao_veio: false })),
  gn_producao_estoque: [{ id: 'e1', catalogo_id: 'c4', margem2: 20, estoque: 50, sexta: 80, entrada: 120, semana_inicio: S0, atualizado_em: '2026-12-28T12:00:00Z' }],
  gn_auditoria_pedidos: [{ id: 'h1', criado_em: '2026-12-29T11:20:00Z', usuario: 'Teste', acao: 'CONFIRMAR_FORNECEDOR', detalhes: { fornecedores: ['AMBEV'], provisoes_geradas: 3 } }],
  checklist_carnes: [{ loja: 'Bangu', semana_inicio: SA, semana_fim: '2026-12-27', updated_at: '2026-12-28T10:00:00Z', carnes: { picanha: { inicial: 40, contagem_final: 22, ent_seg: 30 } } }] };
function busca(url) {
  const u = new URL(url), t = u.pathname.split('/rest/v1/')[1]; let r = T[t] || [];
  for (const [c, v] of u.searchParams) {
    const m = /^(not\.)?(eq|neq|gt|gte|lt|lte|in|is)\.(.*)$/s.exec(v); if (!m || /\./.test(c) || ['or', 'and', 'select', 'order'].includes(c)) continue;
    const a = m[3], l = a.replace(/^\(|\)$/g, '').split(',').map(x => x.replace(/^"|"$/g, ''));
    r = r.filter(x => { if (!(c in x)) return true; const s = x[c] == null ? null : String(x[c]); const z = { eq: s === a, neq: s !== a, gt: s > a, gte: s >= a, lt: s < a, lte: s <= a, in: l.includes(s), is: a === 'null' ? s === null : s === a }[m[2]]; return m[1] ? !z : z; });
  }
  const de = +(u.searchParams.get('offset') || 0), q = +(u.searchParams.get('limit') || 1e4); return r.slice(de, de + q);
}

let browser;
async function abrir(o) {
  o = Object.assign({ w: 1366, h: 700, cargo: 'mestre', central: true, sessao: true }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', isMobile: o.w < 768, hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
  const gravou = [], pediu = [], erros = [];
  await ctx.route('**/rest/v1/**', r => { const q = r.request();
    if (!/GET|HEAD/.test(q.method())) { gravou.push([q.method(), decodeURIComponent(q.url().split('/rest/v1/')[1]), q.postData()]); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); }
    pediu.push(q.url()); const d = busca(q.url()), um = /pgrst\.object/.test(q.headers().accept || '');
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${d.length}/${d.length}` }, body: JSON.stringify(um ? d[0] || null : d) }); });
  await ctx.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }));
  await ctx.addInitScript(o => { try {
    localStorage.setItem('gn_aviso_guia_v1', '1'); sessionStorage.setItem('gn_pedidos_dias_entrega_adiado', '1');   // a janela "Dias de entrega" que abre sozinha
    if (o.sessao) localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', cargo: o.cargo, ts: Date.now(), permissoes: Object.assign({ pedidos: true, master: o.cargo === 'mestre' }, o.abas ? { pedidos_abas: o.abas } : {}) }));
    // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
    if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); if (o.central) localStorage.removeItem('gn_pd_pc'); }
    if (o.menu) localStorage.removeItem('gn_pd_menu');
    if (o.tema) localStorage.setItem('gn_tema', o.tema);
  } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso{display:none!important}'; document.head.appendChild(s); });
  }, o);
  const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + PEDIDOS);
    try { await page.waitForFunction(s => { try { return !!window._pdCentral && (!s || (getComputedStyle(document.getElementById('app')).display !== 'none' && S.catalogo.length > 0 && !document.querySelector('#content .spin'))); } catch (e) { return false; } }, o.sessao, { timeout: 12000 }); break; }
    catch (e) { if (t >= 2) { console.log('FALHOU: o Pedidos não carregou (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.waitForTimeout(500);
  await page.evaluate(() => { const m = document.getElementById('modal-bg'); if (m) m.classList.remove('ativo'); });
  return { ctx, page, gravou, pediu, erros };
}
const calma = async page => { await page.waitForFunction(() => !document.querySelector('#content .spin'), null, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(130); };
const ir = async (page, k) => { await page.evaluate(async k => { await setTab(k); scrollTo(0, 0); document.getElementById('modal-bg').classList.remove('ativo'); }, k); await calma(page); };
const ler = page => page.evaluate(() => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, l = q => [...document.querySelectorAll(q)];
  return { tab: S.tab, on: document.body.classList.contains('pdc-on'), menu: vis(document.getElementById('sidebar-nav')), col: vis(document.getElementById('pdc-col')), lado: vis(document.getElementById('pdc-lado')),
    partes: l('#pdc-col button').map(b => b.dataset.pdcIr).join(), ativa: (document.querySelector('#pdc-col button.on') || { dataset: {} }).dataset.pdcIr,
    abas: l('#pdc-abas button').map(b => b.dataset.aba).join(), aberta: (document.querySelector('#pdc-abas button.on') || { dataset: {} }).dataset.aba,
    tit: (document.getElementById('pdc-tit') || {}).textContent, avisos: l('#pdc-lista button').map(b => b.dataset.aviso + ': ' + b.querySelector('b').textContent),
    alto: l('#pdc-topo > *').map(e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24)), cartoes: l('#pdc-avisos > *').map(e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24)), tema: document.documentElement.getAttribute('data-tema') || 'claro', rol: document.documentElement.scrollWidth - innerWidth };
});
// O #content com os cartões da direita de volta no lugar guardado.
const conteudo = page => page.evaluate(() => {
  const c = document.getElementById('content').cloneNode(true), l = [...document.querySelectorAll('#pdc-avisos > *, #pdc-topo > *')];
  const com = r => { const w = document.createTreeWalker(r, NodeFilter.SHOW_COMMENT), m = []; while (w.nextNode()) if (w.currentNode.data === 'pdc') m.push(w.currentNode); return m; };
  const orig = com(document.getElementById('content'));
  com(c).forEach((x, i) => { const e = l.find(e => e.__lugar === orig[i]); if (!e) return; const n = e.cloneNode(true); x.replaceWith(n);
    if (e.parentNode.id === 'pdc-topo') { n.removeAttribute('class'); const k = e.querySelectorAll('td[data-v]'); n.querySelectorAll('td[data-v]').forEach((t, j) => { t.textContent = k[j].__k; }); } });
  return c.innerHTML;
});
const CONTRASTE = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = x => { c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lu = x => x.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), out = new Set();
  document.querySelectorAll('#content *,#pdc-topo *,#pdc-horti,#pdc-horti *,#hc-faixas *,#pdc-lado *,#pdc-col *,#app > .header *,.modal-bg.ativo #modal-box *').forEach(e => {
    const R = e.getBoundingClientRect(); if (!R.width || !R.height || e.closest('option,:disabled')) return;
    if (![...e.childNodes].some(n => n.nodeType === 3 && /[\wÀ-ú]/.test(n.textContent))) return;
    const st = getComputedStyle(e); if (st.visibility === 'hidden') return;
    const pilha = []; let k = e, op = 1;
    while (k) { const s = getComputedStyle(k); op *= +s.opacity; const g = s.backgroundImage.includes('gradient') && s.backgroundImage.match(/rgba?\([^)]+\)/); pilha.push(rgb(g ? g[0] : s.backgroundColor)); if (pilha[pilha.length - 1][3] > .98) break; k = k.parentElement; }
    let bg = [255, 255, 255, 1]; pilha.reverse().forEach(x => { bg = over(x, bg); });
    let fg = rgb(st.color); fg[3] *= op; fg = over(fg, bg); const a = lu(fg), d = lu(bg), z = (Math.max(a, d) + .05) / (Math.min(a, d) + .05);
    if (z < 4.4) out.add(e.textContent.trim().slice(0, 26) + ' ' + z.toFixed(1));
    if (parseFloat(st.fontSize) < 12) out.add(e.textContent.trim().slice(0, 26) + ' letra ' + st.fontSize);
  });
  return [...out].slice(0, 8);
};
// O que passa da coluna do meio (fora do que rola por dentro) ou da coluna da direita.
const VAZA = () => { const lim = innerWidth - document.getElementById('pdc-lado').offsetWidth, out = [];
  document.querySelectorAll('#app *,#pdc-lado *').forEach(e => { const q = e.getBoundingClientRect(); if (!q.width || !e.checkVisibility() || q.right <= (e.closest('#pdc-lado') ? innerWidth : lim) + 1) return;
    let x = e.parentElement, rola = false; while (x && x !== document.body) { if (/auto|scroll|hidden/.test(getComputedStyle(x).overflowX)) rola = true; x = x.parentElement; } if (!rola) out.push(e.tagName + '.' + e.className); });
  return out.slice(0, 5); };
const itens = g => g.filter(x => /^gn_pedido_itens/.test(x[1])).map(x => x[0] + ' ' + x[1] + ' ' + String(x[2]).replace(/"(atualizado_em|criado_em)":"[^"]*"/g, ''));

(async () => {
  browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const partes = [
    async () => {   // ── as 20 abas e o mesmo conteúdo do antigo
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]);
      let r = await ler(n.page), v = await ler(a.page);
      check('1366 px: entram a coluna, as abas da parte e a direita; o menu lateral sai', r.on && r.col && r.lado && !r.menu && r.tit === 'Pedido da semana', r);
      check('antigo: menu lateral de sempre, sem nada da central', !v.on && v.menu && !v.col && !v.lado && v.tema === 'claro', v);
      check('partes na ordem', r.partes === 'home,pedidos,entregas,estoque,cadastro,controle,buscar,guia,antigo', r.partes);
      const alcanca = [];
      for (const p of ['pedidos', 'entregas', 'estoque', 'cadastro', 'controle']) { await n.page.click(`#pdc-col [data-pdc-ir="${p}"]`); await calma(n.page); r = await ler(n.page); if (r.ativa !== p) alcanca.push('PARTE ' + p + ' ' + r.ativa); alcanca.push(...r.abas.split(',')); }
      await n.page.click('#pdc-col [data-pdc-ir="guia"]'); await calma(n.page); r = await ler(n.page); alcanca.push(r.tab);
      const fila = await n.page.evaluate(() => [...document.querySelectorAll('#app .nav .nav-btn')].map(b => b.dataset.tab).sort().join());
      check('as mesmas 20 abas da fila de sempre, nenhuma a menos e nenhuma repetida', alcanca.slice().sort().join() === fila && fila === TODAS.slice().sort().join(), { alcanca, fila });
      const mal = [], dif = [];
      for (const k of TODAS) {
        const parte = await n.page.evaluate(k => { const p = { pedido: 'pedidos', edu: 'pedidos', oseas: 'pedidos', matheus: 'pedidos', hortifruti: 'pedidos', urgente: 'pedidos', provisoes: 'entregas', entrega: 'entregas', 'faltas-dia': 'entregas', barris: 'estoque', producao: 'estoque', terceiros: 'estoque', avarias: 'estoque', catalogo: 'cadastro', fornecedores: 'cadastro', fichas: 'cadastro', carnes: 'controle', trios: 'controle', historico: 'controle' }[k] || 'guia'; document.querySelector(`#pdc-col [data-pdc-ir="${p}"]`).click(); return p; }, k);
        await calma(n.page); if (k !== 'guia') { await n.page.click(`#pdc-abas [data-aba="${k}"]`); await calma(n.page); }
        await ir(a.page, k); r = await ler(n.page);
        if (r.tab !== k || r.ativa !== parte || (k !== 'guia' && r.aberta !== k) || !r.tit) mal.push([k, r.tab, r.ativa, r.aberta]);
        // As duas janelas buscam sozinhas em horas diferentes: o que ainda está chegando ganha uma segunda olhada.
        let x, y; for (let t = 0; t < 4; t++) { x = await conteudo(n.page); y = await conteudo(a.page); if (x === y) break; await n.page.waitForTimeout(400); }
        if (x !== y) { let i = 0; while (x[i] === y[i]) i++; dif.push(k + ': ' + x.slice(Math.max(0, i - 40), i + 80) + ' || ' + y.slice(i, i + 80)); }
      }
      check('clicando, cada uma das 20 abre e acende o botão certo', !mal.length, mal);
      check('o conteúdo das 20 é igual, letra por letra, ao do layout antigo', !dif.length, dif);
      check('abrir as 20 abas não grava nada', !n.gravou.length, n.gravou);
      const tab = l => [...new Set(l.map(u => u.split('/rest/v1/')[1].split('?')[0]))].sort().join();
      check('o layout não busca nenhuma tabela a mais', tab(n.pediu) === tab(a.pediu), [tab(n.pediu), tab(a.pediu)]);
      await ir(n.page, 'matheus'); await ir(n.page, 'catalogo'); await n.page.click('#pdc-col [data-pdc-ir="pedidos"]'); await calma(n.page);
      check('"Pedido" volta para o último em que a pessoa estava', (await ler(n.page)).tab === 'matheus');
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── digitar e gravar
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]);
      for (const x of [n, a]) {
        await ir(x.page, 'pedido'); x.gravou.length = 0;
        const c = x.page.locator('#grupos-lista .qty-input').first(); await c.fill('7'); await c.press('Tab'); await x.page.waitForTimeout(1100);
        await x.page.locator('#grupos-lista .qty-btn').nth(1).click(); await x.page.waitForTimeout(500);
      }
      check('quantidade digitada e o + gravam igual ao layout antigo', itens(n.gravou).length >= 2 && itens(n.gravou).join('\n') === itens(a.gravou).join('\n'), [itens(n.gravou), itens(a.gravou)]);
      n.gravou.length = 0;
      await n.page.evaluate(() => qtdChanged('c1', 'bangu', 495, '33', false)); await n.page.click('#pdc-abas [data-aba="hortifruti"]'); await calma(n.page); await n.page.waitForTimeout(900);
      let g = itens(n.gravou);
      check('digitou e trocou para a Hortifruti: grava no pedido da semana', g.length && g.every(x => /"ps"|eq\.ps|i1/.test(x)) && g.some(x => /33/.test(x)) && !g.some(x => /"ph"/.test(x)), n.gravou);
      await ir(n.page, 'pedido'); await n.page.evaluate(() => { const b = [...document.querySelectorAll('.toggle-modo-btn')].find(x => /TODOS/i.test(x.textContent)); b.click(); }); await calma(n.page);
      n.gravou.length = 0; const s = n.page.locator('.todos-loja-row[data-loja="caxias"] .qty-input-sm').first(); await s.fill('4'); await s.press('Tab'); await n.page.waitForTimeout(1100);
      check('em Todos, a quantidade grava na loja da linha', itens(n.gravou).length && itens(n.gravou).every(x => /caxias/.test(x)), n.gravou);
      const lin = await n.page.evaluate(() => [...document.querySelectorAll('.todos-loja-row')].filter(r => r.offsetHeight).map(r => { const q = r.querySelector('.qty-input-sm').getBoundingClientRect(); return [Math.round(r.offsetHeight), Math.round(q.left)]; }));
      check('em Todos, uma linha por loja com os números na mesma coluna', lin.length > 3 && lin.every(x => x[0] <= 46 && Math.abs(x[1] - lin[0][1]) <= 1), lin);
      // rascunho na busca não se perde ao estreitar e alargar
      await ir(n.page, 'catalogo'); const b = n.page.locator('#content input').first(); await b.fill('picanha'); await calma(n.page);
      await n.page.setViewportSize({ width: 1000, height: 700 }); await n.page.waitForTimeout(150); const es = await ler(n.page), v1 = await n.page.locator('#content input').first().inputValue();
      await n.page.setViewportSize({ width: 1366, height: 700 }); await n.page.waitForTimeout(150);
      check('estreitar para 1000 px volta ao layout antigo, claro, e o digitado fica', !es.on && es.menu && !es.lado && es.tema === 'claro' && v1 === 'picanha' && (await ler(n.page)).on && (await n.page.locator('#content input').first().inputValue()) === 'picanha', [es, v1]);
      check('sem erro na tela', !n.erros.length, n.erros);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── direita
      const { ctx, page, gravou, erros } = await abrir();
      await page.waitForFunction(() => (S.provisoesAtrasadas || []).length > 0, null, { timeout: 8000 }).catch(() => {}); await page.evaluate(() => _pdCentral.aplicar());
      let r = await ler(page);
      check('no Pedido: avisos das lojas, entregas atrasadas, faltas e fornecedor sem dia, o vermelho primeiro', r.avisos.length === 4 && /^_sino: 2 avisos das lojas$/.test(r.avisos[0]) && /^provisoes: 2 entregas atrasadas$/.test(r.avisos[1]) && r.avisos.some(x => x === 'faltas-dia: 2 faltas hoje') && r.avisos.some(x => x === 'fornecedores: 1 fornecedor sem dia de entrega'), r.avisos);
      check('os cartões do pedido vão para a direita: envio das lojas, sem confirmar, contagem', /Pedido da semana de/.test(r.cartoes[0]) && /fornecedor/.test(r.cartoes[1]) && !r.cartoes.some(x => /Datas Especiais|Venda da Semana/.test(x)) && r.cartoes.some(x => /Obrigar/.test(x)), r.cartoes);
      // O dono, 31/12/2026: a venda da semana anterior e os feriados na parte principal, no alto, logo abaixo do hortifruti.
      const v = await page.evaluate(() => { const t = document.getElementById('pdc-topo'), c = t.getBoundingClientRect(), l = document.getElementById('content').getBoundingClientRect(), h = document.getElementById('pdc-horti').getBoundingClientRect(), tr = [...t.querySelectorAll('.pdc-venda tbody tr:first-child td')].slice(1);
        const caixas = tr.map(x => { const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect(); });
        return { dias: tr.map(x => x.textContent).join(), ordem: h.bottom <= c.top && c.bottom <= l.top + 20, junta: caixas.some((x, i) => i && x.left < caixas[i - 1].right + 3), cabe: c.bottom <= innerHeight, lado: c.right <= document.getElementById('pdc-lado').getBoundingClientRect().left }; });
      check('venda da semana anterior e datas no alto da parte principal, abaixo do hortifruti e à vista sem rolar', /Venda da Semana/.test(r.alto[0]) && /Datas Especiais/.test(r.alto[1]) && r.alto.length === 2 && v.ordem && v.cabe && v.lado, [r.alto, v]);
      check('cada dia com o valor inteiro, sem encostar no vizinho', v.dias === '16.532,10.440,11.310,5.120,—,9.930,112.640' && !v.junta, v);
      const hz = () => page.evaluate(() => [document.getElementById('pdc-horti').textContent, document.getElementById('pdc-horti').getAttribute('aria-expanded'), [...document.querySelectorAll('.hc-faixa')].filter(e => e.getBoundingClientRect().height > 0).length].join('|'));
      const h0 = await hz(); await page.click('#pdc-horti'); const h1 = await hz(); await page.evaluate(() => renderContent()); await calma(page); const h2 = await hz(); await page.click('#pdc-horti'); const h3 = await hz();
      check('os dois pedidos do hortifruti viram uma linha com o número, que abre, continua aberta e fecha', /^🥬 2 pedidos do hortifruti sem confirmar29\/12 e 24\/12Ver os 2.*\|false\|0$/.test(h0) && /\|true\|2$/.test(h1) && h2 === h1 && h3 === h0, [h0, h1, h2, h3]);
      await page.click('#pdc-horti'); await page.click('.hc-faixa button[data-dia="2026-12-24"]'); await calma(page); const ho = await page.evaluate(() => [S.tab, String(S.hortifrutiData || S.pedidoData || '')]);
      check('"Abrir o pedido" abre o dia certo, como antes', ho.join() === 'hortifruti,2026-12-24', ho); await ir(page, 'pedido');
      await page.evaluate(() => { const f = document.getElementById('hc-faixas'); f.__g = f.innerHTML; f.lastElementChild.remove(); }); await page.waitForTimeout(80);
      check('com um pedido só, o aviso fica direto na tela', await page.evaluate(() => getComputedStyle(document.getElementById('pdc-horti')).display === 'none' && document.querySelector('.hc-faixa').getBoundingClientRect().height > 0));
      await page.evaluate(() => { const f = document.getElementById('hc-faixas'); f.innerHTML = f.__g; if (document.body.classList.contains('pdc-hab')) document.getElementById('pdc-horti').click(); }); await calma(page);
      check('sem se repetir no meio', await page.evaluate(() => !/Datas Especiais|Venda da Semana|Obrigar a contagem|Pedido da semana de/.test(document.getElementById('content').textContent)));
      const topo = await page.evaluate(() => Math.round(document.getElementById('grupos-lista').getBoundingClientRect().top + scrollY));
      await ir(page, 'edu'); r = await ler(page);
      check('no Edu, o total da semana fica ao lado da lista', /Total Pedido da Sem/.test(r.cartoes[0]), r.cartoes);
      const n1 = r.cartoes.length; await page.evaluate(() => renderContent()); await calma(page);
      check('desenhar de novo não duplica cartão', (await ler(page)).cartoes.length === n1);
      await ir(page, 'catalogo'); r = await ler(page);
      check('fora do Pedido a direita fica só com os avisos, e entra o fornecedor sem confirmar', !r.cartoes.length && !r.alto.length && r.avisos.some(x => /^pedido: \d+ fornecedor(es)? sem confirmar$/.test(x)), r);
      await page.click('#pdc-lista [data-aviso="provisoes"]'); await calma(page); r = await ler(page);
      check('o toque no aviso leva à aba, e ele não se repete lá', r.tab === 'provisoes' && !r.avisos.some(x => /atrasada/.test(x)), r);
      await page.click('#pdc-lista [data-aviso="_sino"]'); await page.waitForTimeout(200);
      check('o aviso das lojas abre a janela de sempre', await page.evaluate(() => document.getElementById('modal-bg').classList.contains('ativo') && /Avisos das lojas/.test(document.getElementById('modal-box').textContent)));
      await page.keyboard.press('/'); await page.keyboard.press('Control+k'); await page.waitForTimeout(80);
      check('com janela aberta, a busca não abre por baixo', await page.evaluate(() => !document.querySelector('#pdc-busca.open')));
      await page.evaluate(() => document.getElementById('modal-bg').classList.remove('ativo'));
      // sai e volta
      await ir(page, 'pedido'); const antes = (await ler(page)).cartoes.length;
      const imp = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const x = [document.querySelectorAll('#pdc-avisos > *,#pdc-topo > *').length, document.documentElement.getAttribute('data-tema'), /Datas Especiais[^]*16,5k/.test(document.getElementById('content').textContent) && !document.querySelector('#content .pdc-venda')]; dispatchEvent(new Event('afterprint')); return x; });
      check('ao imprimir, os cartões voltam ao lugar e sai no claro; depois, a central volta', imp[0] === 0 && imp[1] === null && imp[2] && (await ler(page)).cartoes.length === antes && (await ler(page)).tema === 'escuro', [imp, await ler(page)]);
      await page.click('#pdc-col [data-pdc-ir="antigo"]'); await page.waitForTimeout(150); r = await ler(page);
      check('Antigo: menu lateral de volta, claro, cartões no meio e a escolha gravada', !r.on && r.menu && !r.lado && r.tema === 'claro' && !r.cartoes.length && !r.alto.length && await page.evaluate(() => localStorage.getItem('gn_pd_pc') === 'antigo' && document.querySelectorAll('.hc-faixa').length === 2 && [...document.querySelectorAll('.hc-faixa')].every(e => e.getBoundingClientRect().height > 0) && /Datas Especiais/.test(document.getElementById('content').textContent)), r);
      const topoA = await page.evaluate(() => Math.round(document.getElementById('grupos-lista').getBoundingClientRect().top + scrollY));
      check('a lista de itens começa mais perto do topo do que no antigo', topo < topoA - 200, [topo, topoA]);
      await page.click('#sidebar-nav .pdc-voltar'); await page.waitForTimeout(150); r = await ler(page);
      check('"Layout 2027" traz de volta', r.on && r.col && r.cartoes.length === antes && await page.evaluate(() => !localStorage.getItem('gn_pd_pc')), r);
      // busca
      await page.keyboard.press('/'); await page.keyboard.type('avar'); await page.keyboard.press('Enter'); await calma(page);
      check('/ busca e abre a aba', (await ler(page)).tab === 'avarias');
      await page.keyboard.press('Control+k'); await page.keyboard.press('Escape'); check('Esc fecha a busca', await page.evaluate(() => !document.querySelector('#pdc-busca.open')));
      check('nada disso grava, sem erro na tela', !gravou.length && !erros.length, [gravou, erros]);
      await ctx.close();
    },
    async () => {   // ── permissões, login e celular
      let x = await abrir({ cargo: 'estoquista', abas: ['producao'] }), r = await ler(x.page);
      check('quem só tem Produção: só Estoque na coluna, sem abas nem aviso que não pode abrir', r.partes === 'home,estoque,buscar,guia,antigo' && !r.abas && r.tab === 'producao' && r.avisos.every(a => /^_sino/.test(a)), r);
      await x.page.keyboard.press('/'); check('e a busca só acha o que ela tem', await x.page.evaluate(() => [...document.querySelectorAll('#pdc-res span')].map(e => e.textContent).join()) === 'Produção,Guia do app,Home da loja');
      await x.ctx.close();
      x = await abrir({ cargo: 'supervisor' }); r = await ler(x.page);
      check('supervisor não ganha a Urgente', r.abas === 'pedido,edu,oseas,matheus,hortifruti', r.abas); await x.ctx.close();
      x = await abrir({ sessao: false }); r = await x.page.evaluate(() => [document.body.classList.contains('pdc-on'), !!document.querySelector('#pdc-col')]);
      check('na tela de login a central não entra', !r[0] && !r[1], r); await x.ctx.close();
      x = await abrir({ w: 390, h: 800, tema: 'escuro', menu: true }); r = await ler(x.page);
      check('celular: igual a antes, com o menu de baixo, e claro mesmo com o aparelho no escuro', !r.on && !r.col && !r.lado && r.tema === 'claro' && await x.page.evaluate(() => getComputedStyle(document.getElementById('pdm-menu')).display === 'grid' && !document.getElementById('pdc-tema') && !document.querySelector('.pdc-voltar') && getComputedStyle(document.body).backgroundColor) === 'rgb(245, 246, 248)' || r.fundo, [r, await x.page.evaluate(() => getComputedStyle(document.body).backgroundColor)]);
      await x.ctx.close();
      x = await abrir({ w: 1099, tema: 'escuro' }); r = await ler(x.page);
      check('1099 px: layout antigo, claro', !r.on && r.menu && r.tema === 'claro', r); await x.ctx.close();
    },
    ...[['escuro', undefined, 1366], ['claro', 'claro', 1366], ['escuro', undefined, 1100], ['claro', 'claro', 1920]].map(([nome, tema, w]) => async () => {
      const { ctx, page, erros } = await abrir({ tema, w });
      let r = await ler(page);
      if (w === 1366) check(`abre no ${nome}` + (tema ? ', a escolha do aparelho' : ' sem gravar escolha'), r.tema === nome && (await page.evaluate(() => localStorage.getItem('gn_tema'))) === (tema || null), r.tema);
      const ruim = [], vaza = [];
      for (const k of TODAS) {
        await ir(page, k);
        for (const abre of [false, true]) {
          if (abre) { await page.evaluate(() => { [...document.querySelectorAll('#content .grupo-header')].slice(0, 12).forEach(e => { if (e.isConnected && !e.closest('.aberto')) e.click(); }); document.querySelectorAll('#content details').forEach(d => { d.open = true; }); }); await page.waitForTimeout(80); }
          const c = await page.evaluate(CONTRASTE), v = await page.evaluate(VAZA); if (c.length) ruim.push(k + ': ' + c.join(' | ')); if (v.length || (await ler(page)).rol > 0) vaza.push(k + ': ' + v.join(' | '));
        }
      }
      check(`${nome}, ${w} px: nas 20 abas nada ilegível nem com letra menor que 12`, !ruim.length, ruim);
      check(`${nome}, ${w} px: nas 20 abas nada vaza para o lado`, !vaza.length, vaza);
      if (w === 1366) {
        const j = [];
        for (const [k, f] of [['pedido', 'confirmarPedido()'], ['pedido', 'abrirModalNovoPedidoLojas()'], ['catalogo', 'editarProduto("c2")'], ['fornecedores', '_abrirPendenciaDiasEntrega(true)'], ['entrega', 'modalValidar(S.entregasPendentes[0].id)'], ['trios', '_triosNovoModal()'], ['pedido', '_abrirPainelAlertasCompras()']]) {
          await ir(page, k); await page.evaluate(f => { try { Promise.resolve(eval(f)).catch(() => {}); } catch (e) {} }, f); await page.waitForTimeout(250);
          if (!(await page.evaluate(() => document.getElementById('modal-bg').classList.contains('ativo')))) { j.push(f + ' não abriu'); continue; }
          const c = await page.evaluate(CONTRASTE); if (c.length) j.push(f + ': ' + c.join(' | '));
        }
        check(`${nome}: as janelas do app também dão para ler`, !j.length, j);
        await ir(page, 'pedido'); await page.evaluate(() => scrollTo(0, 640)); await page.waitForTimeout(120);
        const p = await page.evaluate(() => [document.querySelector('#app > .header').getBoundingClientRect().top, document.querySelector('#content .filtros').getBoundingClientRect().top - document.querySelector('#app > .header').getBoundingClientRect().bottom, scrollY]);
        check(`${nome}: ao rolar, o cabeçalho e a busca de produto ficam à vista`, p[2] > 100 && Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 2, p);
        await page.click('#pdc-tema'); check(`${nome}: o botão troca o tema e guarda no aparelho`, (await ler(page)).tema !== nome && (await page.evaluate(() => localStorage.getItem('gn_tema'))) !== nome);
      }
      check(`${nome}, ${w} px: sem erro na tela`, !erros.length, erros); await ctx.close();
    }) ];
  await Promise.all([0, 1, 2].map(async () => { for (let p; (p = partes.shift());) await p(); }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
