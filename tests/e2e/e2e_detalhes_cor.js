// Detalhes de cor iguais em todos os apps, só nos metais (gn-metal.js, bloco DETALHES, 2027).
// Pedido do Tiago (01/01/2027): "fazer uma revisão neles e ver onde mais pode se aplicar". Cobra:
//  - RH: cada situação da Escala com a MESMA cor do Check-list, letra legível, no celular e no computador; no claro e no escuro nada muda;
//  - etiqueta do que pede ação cheia e legível na Manutenção, RH, Pedidos, Lojas, Usuários e Gorjetas; resolvido continua suave;
//  - WhatsApp em verde cheio, e na cor única quando ela está ligada; aviso claro vira escuro só no metal escuro;
//  - o pedaço de tela usado aqui ainda existe no app (se alguém mudar a etiqueta, este teste avisa).
// Contraprova: contra o gn-metal.js anterior falha nas etiquetas e na Escala do RH. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { busca } = require('../fixtures/rh_dados');
const RH = process.env.ARQ_RH || CAMINHOS.pub('gn-rh.html');
const SB = require('fs').readFileSync(require('path').join(CAMINHOS.FIXTURES || __dirname + '/../fixtures', 'supabase.min.js'), 'utf8');
const FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 900)); };
const TONS = ['claro', 'escuro', 'metal-claro', 'metal-escuro'];
const _ABAS = ['operacoes', 'auditoria', 'financeiro', 'comparativo', 'despesas', 'vencimentos', 'avarias', 'rh', 'admissoes', 'ferias', 'dossie', 'documentos', 'guia'];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: w < 768 });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
    const escritas = [], erros = [];
    await ctx.route('**/rest/v1/**', r => { const q = r.request();
      if (!/GET|HEAD/.test(q.method())) { escritas.push(q.method() + ' ' + q.url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); }
      const d = busca(q.url()), um = /pgrst\.object/.test(q.headers().accept || '');
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${d.length}/${d.length}` }, body: JSON.stringify(um ? d[0] || null : d) }); });
    await ctx.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }));
    await ctx.addInitScript(g => { try { localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.removeItem('gn_rh_pc');
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', cargo: 'mestre', ts: Date.now(), permissoes: { rh: true } }));
      Object.keys(g).forEach(k => localStorage.setItem(k, g[k])); } catch (e) {}
      new MutationObserver((_, o) => { if (document.body) { window.__aoNascer = document.documentElement.getAttribute('data-acabamento'); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso{display:none!important}*{transition:none!important;animation:none!important}'; document.head.appendChild(s); }); }, guarda || {});
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + RH);
    await page.waitForFunction(() => { try { return !!window._rhCentral && !!gnTema.escolher && !document.getElementById('app').classList.contains('hidden') && document.getElementById('content').children.length > 0 && !document.querySelector('#content .spin'); } catch (e) { return false; } }, null, { timeout: 15000 });
    await page.waitForTimeout(400);
    return { ctx, page, erros, escritas };
  }
  const ir = async (page, a) => { await page.evaluate(a => { setTab(a); document.getElementById('content').scrollTop = 0; }, a); await page.waitForFunction(() => !document.querySelector('#content .spin'), null, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(80); };

  const LE = e => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = (c, f) => { cv.clearRect(0, 0, 1, 1); if (f) { cv.fillStyle = f; cv.fillRect(0, 0, 1, 1); } cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
    const cs = getComputedStyle(e), a = rgb(cs.backgroundColor), t = rgb(cs.color), L = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    const x = L(a), y = L(t); return { k: e.title || e.textContent.trim().slice(0, 24), cheio: a[3] > 250, cor: '#' + a.slice(0, 3).map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase(), viva: Math.max(...a.slice(0, 3)) - Math.min(...a.slice(0, 3)), r: +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2), luz: cs.boxShadow !== 'none' }; };
  const CHK = { PRESENTE: '#15803D', HORISTA: '#15803D', 'JOVEM APRENDIZ': '#15803D', 'MEIO TURNO': '#5F7300', FOLGA: '#0B6FB8', 'FÉRIAS': '#F2B705', 'BANCO DE HORAS': '#6D45D9', FALTA: '#D21F1F', ATESTADO: '#B4450A', 'SUSPENSÃO': '#8E1540', JUSTIFICATIVA: '#B8246F', AFASTAMENTO: '#7C4A21' };
  const fs = require('fs'), metal = fs.readFileSync(CAMINHOS.pub('gn-metal.js'), 'utf8');
  check('a tabela de cores daqui é a do Check-list', Object.keys(CHK).every(k => new RegExp('dia-sel:is\\([^)]*"' + k + '"[^)]*\\)\\{background:' + CHK[k]).test(metal)));

  await Promise.all([[390, 844], [1366, 768]].map(async ([w, h]) => { const n = w + ' px: ', { ctx, page, erros } = await abrir(w, h);
    await ir(page, 'rh');
    const classes = await page.evaluate(() => Object.assign({}, PRES_CLASS));
    for (const t of TONS) { await page.evaluate(t => gnTema.escolher(t), t);
      const r = await page.evaluate(([LE, cl, ks]) => { const f = eval(LE), l = [...document.querySelectorAll('#content .day-pill')]; if (l.length < ks.length) return []; return ks.map((k, i) => { const e = l[i], c = [e.className, e.title]; e.className = 'day-pill ' + cl[k]; e.title = k + (i % 2 ? ' • 10:00–18:20' : ''); const v = f(e); [e.className, e.title] = c; return Object.assign(v, { k }); }); }, ['(' + LE + ')', classes, Object.keys(CHK)]);
      if (/metal/.test(t)) check(n + t + ': Escala do RH com a cor do Check-list nas 12 situações, letra a 4,5:1', r.length === 12 && r.every(x => x.cheio && x.cor === CHK[x.k] && x.r >= 4.5), r.filter(x => x.cor !== CHK[x.k] || x.r < 4.5));
      else check(n + t + ': Escala do RH como sempre foi (cor suave)', r.length === 12 && r.every(x => !x.cheio || x.cor !== CHK[x.k]), r); }
    check(n + 'nenhum erro na tela', !erros.length, erros); await ctx.close(); }));

  // as etiquetas dos outros apps, com o HTML que está no próprio app e o <style> dele
  const P = f => fs.readFileSync(CAMINHOS.pub(f), 'utf8'), EST = h => (h.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
  const APPS = [
    ['manutencao', 'gn-manutencao.html', { viva: ['class="bstatus" style="background:#FEE2E2;color:#DC2626;"', 'class="bstatus" style="background:#FFEDD5;color:#C2410C;"', 'class="bstatus andamento" style="background:#FEF3C7;color:#D97706;"', 'class="loja-group-count"'], viva2: ['class="bstatus pendente"', 'class="bstatus andamento"'], suave: ['class="bstatus resolvido"'], aviso: ['class="alert-banner"', 'class="pend-badge"'], marca: ['class="chip loja-chip sel"'] }],
    ['rh', 'gn-rh.html', { viva: ['class="badge badge-err" style="font-size:8px"', 'class="badge badge-warn" style="font-size:8px"', 'class="badge badge-err" style="font-size:9px"'], viva2: ['class="badge badge-warn"'], suave: ['class="badge badge-ok"', 'class="badge badge-muted"'], zap: ['<button onclick="gerarWppSetor()" style="background:rgba(37,211,102,.12);border:1px solid rgba(37,211,102,.3);border-radius:6px;padding:5px 10px;color:#22c55e;font-size:11px;font-weight:700;cursor:pointer">'] }],
    ['pedidos', 'gn-pedidos.html', { viva: ['class="badge badge-r"', 'class="status-badge s-aguardando"', 'class="status-badge s-div"', 'class="status-badge s-cancel"', 'class="status-badge s-devolvido"', 'class="chip chip-rascunho"', 'class="chip chip-enviado"'], viva2: ['style="background:rgba(239,68,68,.15);color:#1A1D23"', 'style="background:rgba(251,191,36,.15);color:#1A1D23"'], fonte: ["'background:rgba(239,68,68,.15);color:#1A1D23' :", "'background:rgba(251,191,36,.15);color:#1A1D23' :"], faixa: true, suave: ['class="status-badge s-ok"', 'class="chip chip-confirmado"'], zap: ['<button onclick="gerarWppEntregas()" style="background:rgba(37,211,102,.12);border:1px solid rgba(37,211,102,.3);border-radius:6px;padding:5px 10px;color:#1A1D23;font-size:11px;font-weight:700;cursor:pointer">'] }],
    ['lojas', 'gn-lojas.html', { viva2: ['style="font-size:9px;font-weight:800;color:#D97706;background:#D9770622;border-radius:20px"', 'style="font-size:9px;font-weight:800;color:#7C3AED;background:#7C3AED22;border-radius:20px"'], suave2: ['style="font-size:9px;font-weight:800;color:#16A34A;background:#16A34A22;border-radius:20px"'], fonte: ['font-weight:800;color:${cor};background:${cor}22'], zap: ['<button onclick="gerarWppEntregas()" style="background:rgba(37,211,102,.12);border:1px solid rgba(37,211,102,.3);border-radius:8px;padding:5px 10px;color:var(--txt-green);font-size:11px;font-weight:700">'] }],
    ['usuarios', 'gn-usuarios.html', { viva: ['class="badge badge-off"'], suave: ['class="badge badge-on"'] }],
    ['gorjetas', 'gn-comissoes.html', { viva: ['style="background:var(--rd-bg);color:var(--rd2);border-radius:20px;padding:3px 10px;font-size:10px;font-weight:700"'] }]];
  await Promise.all(APPS.map(async ([app, arq, q]) => { const h = P(arq), n = app + ': ';
    const some = ['viva', 'suave', 'zap', 'fonte'].flatMap(k => q[k] || []).filter(x => !h.includes(x)); check(n + 'as etiquetas daqui ainda são as do app', !some.length, some);
    const sp = (k, l) => (l || []).map(x => '<span data-q="' + k + '" ' + x + '>Situação</span>').join(' '), ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), pg = await ctx.newPage();
    await pg.route('http://gn.local/**', r => { const u = r.request().url().split('/').pop(); return /\.js$/.test(u) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: P(u) }) : r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><script src="gn-tema.js"></script><script src="gn-metal.js" data-app="' + app + '"></script>' + EST(h) + '</head><body><div id="app"><div id="content">'
      + sp('viva', q.viva) + sp('viva', q.viva2) + sp('suave', q.suave) + sp('suave', q.suave2) + sp('aviso', q.aviso) + sp('marca', q.marca) + (q.zap || []).map(z => z.replace('<button', '<button data-q="zap"') + 'WhatsApp</button>').join('') + (q.faixa ? '<div id="hc-faixas"><div class="hc-faixa" data-q="aviso" style="background:#FEF3C7;color:#78350F"><span>Aviso</span><button data-q="aviso" style="background:#fff;color:#78350F;border-color:#B45309">Abrir o pedido</button></div></div>' : '') + '</div></div></body></html>' }); });
    await pg.goto('http://gn.local/t.html'); await pg.waitForFunction(() => window.gnTema && gnTema.escolher);
    const ler = async (t, d) => pg.evaluate(([LE, t, d]) => { gnTema.escolher(t); gnTema.destaque(d || ''); const f = eval(LE); const o = {}; document.querySelectorAll('[data-q]').forEach(e => (o[e.dataset.q] = o[e.dataset.q] || []).push(Object.assign(f(e), { k: (e.className || '') + ' ' + (e.getAttribute('style') || '').slice(0, 60) }))); return o; }, ['(' + LE + ')', t, d]);
    for (const t of ['metal-claro', 'metal-escuro']) { await pg.evaluate(t => gnTema.escolher(t), t); await pg.waitForTimeout(250); const o = await ler(t);
      const ruim = (o.viva || []).filter(x => !x.cheio || x.viva < 90 || x.r < 4.5); check(n + t + ': o que pede ação é cheio, vivo e legível', !!o.viva && !ruim.length, ruim);
      if (o.suave) check(n + t + ': o que está resolvido continua suave', o.suave.every(x => !x.cheio || x.viva < 90), o.suave);
      if (app === 'pedidos') check(n + t + ': prioridade alta vermelha e média amarela', o.viva.slice(-2).map(x => x.cor).join() === '#D21F1F,#F2B705', o.viva.slice(-2));
      if (o.zap) { check(n + t + ': WhatsApp em verde cheio com a luz', o.zap.every(x => x.cor === '#15803D' && x.luz && x.r >= 4.5), o.zap); const u = await ler(t, 'laranja'); check(n + t + ': com uma cor só, o WhatsApp vai junto', u.zap.every(x => x.cor === '#C24704' && x.r >= 4.5), u.zap); await ler(t); }
      if (o.aviso) check(n + t + ': aviso ' + (t === 'metal-escuro' ? 'escuro com a borda viva' : 'claro como sempre'), o.aviso.every(x => t === 'metal-escuro' ? x.cheio && x.viva < 60 && x.r >= 4.5 : x.r >= 4.5), o.aviso); }
    const c = await ler('claro'); check(n + 'no claro de sempre nada fica cheio', (c.viva || []).filter(x => x.cheio && /#(D21F1F|F2B705|0B6FB8|6D45D9|B4450A)/.test(x.cor)).length === 0, c.viva); await ctx.close(); }));

  await browser.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
