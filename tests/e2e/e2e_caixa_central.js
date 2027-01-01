// Caixa no COMPUTADOR — central com avisos (layout 2027, gn-caixa-central.js).
// Pedido do Tiago (31/12/2026, "Pode fazer já o caixa"): o mesmo layout dos outros apps. O caixa é o app mais usado
// no computador da loja, então aqui se cobra, acima de tudo, que NADA dele muda:
//  - o conteúdo de cada aba, da tela de caixas e de cada parte do Fechar é igual, letra por letra, ao do layout antigo;
//  - um turno inteiro feito pelos botões (lançar, saída com foto, sem 10%, suprimento, repique, bandeiras, sistema, assinar,
//    fechar com pendência, fechar, reabrir) grava EXATAMENTE as mesmas coisas, na mesma ordem, nos dois layouts;
//  - WhatsApp, PDF e impressão térmica saem iguais; as travas barram com o mesmo texto; o que se digita não some;
//  - o layout não lê nem grava nada a mais.
// E o que a central faz: coluna, total e "Falta para fechar" à direita (a mesma lista do Pré-fechamento, sempre em dia,
// inclusive depois de lançar em outra aba), o toque leva ao campo, busca, consulta, Antigo e volta, tema, impressão;
// nada ilegível nem vazando em 1100, 1366 e 1920 px, no claro e no escuro, janelas incluídas. Celular igual a antes.
// Contraprova: com o arquivo do origin/main (ARQ_CAIXA=public/_base_caixa.html) falha na espera de _cxCentral.
// Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_CAIXA || CAMINHOS.pub('gn-caixa.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 900)); };
const TODAS = ['receb', 'saidas', 'dez', 'supr', 'fechar', 'hist', 'guia'];
const IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const AB = 'f2026-12-30NOITE', FE = 'f2026-12-30DIA';

// ── Banco de mentira: um por página, com o crachá e a função que grava (igual ao de verdade) ──
function banco() {
  const t = {}, novo = k => t['gn_caixa_' + k] = [];
  const [fech, comp, desp, supr, gorj, canc, tran] = ['fechamento', 'comprovante', 'despesa', 'suprimento', 'gorjeta', 'cancelamento', 'transferencia'].map(novo);
  for (let d = new Date('2026-08-30T12:00:00Z'); d < new Date('2026-12-31'); d = new Date(+d + 864e5)) for (const turno of ['DIA', 'NOITE']) {
    const data = d.toISOString().slice(0, 10), a = 'f' + data + turno === AB;
    fech.push({ id: 'f' + data + turno, loja: 'NORTE SHOPPING', data, turno, status: a ? 'ABERTO' : 'FECHADO', operador: turno === 'DIA' ? 'Ana Exemplo' : 'Bruno Teste', suprimento_inicial: 700, repique: a ? 0 : 210,
      total_real: a ? null : 300, total_sistema: a ? null : 8420.5, foto_sistema: a ? null : IMG, conferencia_loja: a ? { Pix: 2400 } : {}, sem_cancelamento_por: a ? null : 'Carla', sem_transferencia_por: a ? null : 'Carla', sem_nota10_por: a ? null : 'Carla', rodizio_inteira: a ? null : 12, rodizio_meia: a ? null : 3 });
  }
  for (const f of [AB, FE]) {
    [['Pix', 1280.5], ['Visa Crédito', 930.4], ['Pix', 1215.34], ['Dinheiro', 377.07], ['IFOOD', 187.47], ['Mastercard Débito', 312]].forEach(([bandeira, valor], i) => comp.push({ id: f + 'c' + i, fechamento_id: f, bandeira, valor, criado_em: `2026-12-30T2${i % 4}:1${i % 6}:00Z` }));
    desp.push({ id: f + 'd1', fechamento_id: f, categoria: 'transporte', nome: 'Passagem', valor: 20, foto: IMG, paga_dinheiro: true });
    gorj.push({ id: f + 'g1', fechamento_id: f, mesa: '12', garcom: 'Elisa Teste', valor: 180 });
  }
  canc.push({ id: 'x1', fechamento_id: FE, valor: 49.9, categoria: 'Troca de pedido', motivo: 'Trocou o rodízio', autorizado_por: 'Carla', foto: IMG });
  supr.push({ id: 's1', fechamento_id: FE, tipo: 'nota', descricao: 'Nota de R$ 50', valor: 200 });
  tran.push({ id: 't1', fechamento_id: FE, mesa_origem: '12', mesa_destino: '14', motivo: 'Mudou de mesa', autorizado_por: 'Carla', foto: IMG });
  return t;
}
const GENTE = { id: 2, nome: 'Bia', cargo: 'gerente', loja: 'NORTE SHOPPING', permissoes: { caixa: true } };

let browser;
async function abrir(o) {
  o = Object.assign({ w: 1366, h: 768, central: true, sessao: true, caixa: AB }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', isMobile: o.w < 768, hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-30T21:20:00-03:00');
  const t = banco(), gravou = [], pediu = [], erros = [], avisos = []; let n = 0;
  if (o.pendente) t.gn_caixa_fechamento.filter(x => x.data === '2026-12-29').forEach(x => { x.status = 'ABERTO'; });
  if (o.mexer) o.mexer(t);
  await ctx.route(/^https?:/, r => {
    const q = r.request(), u = new URL(q.url()); if (!/rest\/v1/.test(u.pathname)) return r.abort();
    const alvo = u.pathname.split('/rest/v1/')[1], j = (l, st) => r.fulfill({ status: st || 200, contentType: 'application/json', headers: { 'content-range': `0-${l.length}/${l.length}` }, body: JSON.stringify(l) });
    if (/^GET|HEAD/.test(q.method())) {
      pediu.push(alvo); let l = t[alvo] || (alvo === 'gn_lojas' && o.rh ? [{ loja: 'NORTE_SHOPPING', caixa_conferencias: o.rh, all_data: { caixa_conferencias: o.rh } }] : []);
      for (const [k, v] of u.searchParams) { const m = v.match(/^(eq|gte|lte|lt|gt)\.(.*)$/); if (m && k !== 'select') l = l.filter(x => !(k in x) || { eq: String(x[k]) === m[2], gte: String(x[k]) >= m[2], lte: String(x[k]) <= m[2], lt: String(x[k]) < m[2], gt: +x[k] > +m[2] }[m[1]]); }
      if (/data\.desc/.test(u.searchParams.get('order') || '')) l = [...l].sort((a, b) => (b.data + b.turno).localeCompare(a.data + a.turno));
      return j(l.slice(0, +(u.searchParams.get('limit') || 1e4)));
    }
    let p = null; try { p = JSON.parse(q.postData() || 'null'); } catch (e) {}
    if (alvo === 'rpc/verificar_login' || alvo === 'rpc/gn_sessao_abrir') { gravou.push(alvo + ' ' + p.p_nome + ' ' + (p.p_app || '')); const certo = p.p_nome === 'Bia' && p.p_senha === 'bia123'; return j(certo ? [Object.assign({ token: 'tk' }, GENTE)] : []); }
    if (alvo === 'rpc/gn_caixa_gravar') {
      gravou.push([p.p_acao, p.p_tabela, p.p_id, JSON.stringify(p.p_dados)].join(' ')); const l = t[p.p_tabela];
      if (p.p_acao === 'POST') { const x = Object.assign({ id: 'n' + (++n), criado_em: '2026-12-31T00:20:00Z' }, p.p_dados); l.push(x); return j([x]); }
      const i = l.findIndex(x => x.id === p.p_id); if (i < 0) return j([]); if (p.p_acao === 'DELETE') return j(l.splice(i, 1)); Object.assign(l[i], p.p_dados); return j([l[i]]);
    }
    if (!/^(rpc\/gn_(nf|venda|travas)|gn_erros|gn_log)/.test(alvo)) gravou.push(q.method() + ' ' + alvo + ' ' + q.postData());
    return j([]);
  });
  await ctx.addInitScript(({ o, G }) => { try {
    localStorage.setItem('gn_aviso_guia_v1', '1');
    if (o.sessao) { localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ ts: Date.now() }, G))); localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 'tk', usuario_id: G.id, ts: Date.now() })); }
    // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
    if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); if (o.central) localStorage.removeItem('gn_cx_pc'); if (o.w < 768) localStorage.removeItem('gn_cx_menu'); }
    if (o.tema) localStorage.setItem('gn_tema', o.tema);
  } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso,#gn-vend-overlay,[id^=gn-][id$=-bloqueio]{display:none!important}'; document.head.appendChild(s); });
  }, { o: Object.assign({}, o, { mexer: 0 }), G: GENTE });
  const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => { avisos.push(d.message()); d.accept(); });
  for (let v = 1; ; v++) {
    await page.goto('file://' + ARQ);
    try { await page.waitForFunction(s => { try { return !!window._cxCentral && typeof fecharCaixa === 'function' && (!s || !document.getElementById('telaBloqueioCaixa').classList.contains('hidden') || !!document.getElementById('homeOutraDataInput')); } catch (e) { return false; } }, o.sessao, { timeout: 12000 }); break; }
    catch (e) { if (v >= 2) { console.log('FALHOU: o Caixa não carregou (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.evaluate(() => { window._saiu = []; window._comprimirImagem = async () => 'data:image/jpeg;base64,AA'; window.gnUploadFotoStorage = async (a, c, pasta) => 'https://x.supabase.co/' + pasta + '/foto.jpg'; window.gnDeleteFotoStorage = () => {};
    window.open = u => { const i = window._saiu.push(String(u || '')) - 1; return { document: { write: h => { window._saiu[i] += h; }, close() {}, open() {} }, focus() {}, print() {}, close() {}, addEventListener() {} }; }; });
  if (o.sessao && o.caixa) { await page.evaluate(id => acessarCaixaDireto(id), o.caixa); await calma(page); }
  return { ctx, page, gravou, pediu, erros, avisos, t };
}
const calma = page => page.waitForTimeout(260);
const ir = async (x, k) => { await x.page.evaluate(k => { irPara(k); }, k); await calma(x.page); };
const ler = page => page.evaluate(() => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, l = q => [...document.querySelectorAll(q)], g = i => document.getElementById(i);
  return { aba: document.querySelector('#app > .tabs .tab.on').dataset.p, on: document.body.classList.contains('cxc-on'), menu: vis(g('sidebar-nav')), col: vis(g('cxc-col')), lado: vis(g('cxc-lado')),
    botoes: l('#cxc-col button').map(b => b.dataset.cxcIr).join(), ativa: (document.querySelector('#cxc-col button.on') || { dataset: {} }).dataset.cxcIr, selo: +(document.querySelector('#cxc-col i') || { textContent: 0 }).textContent,
    tit: (g('cxc-tit') || {}).textContent, total: (document.querySelector('#cxc-lado .g') || {}).textContent, falta: l('#cxc-lado .fa:not(.r)').map(b => b.textContent.replace('›', '')), ruim: (document.querySelector('#cxc-lado .fa.r') || {}).textContent || '', dir: (g('cxc-lado') || {}).textContent || '',
    pre: l('#preFecharCheck div[style*="display:flex"]').filter(d => d.children[0].textContent.trim() !== '✓').map(d => d.children[1].textContent).filter(t => t !== 'Caixa fechado'),
    tema: document.documentElement.getAttribute('data-tema') || 'claro', rol: document.documentElement.scrollWidth - innerWidth, ordem: [...g('pane-fechar').children].map(e => e.id || (e.querySelector('h3') || {}).textContent).join('|') };
});
// Cada aba por inteiro; o Fechar, parte por parte (a central só muda o lugar delas). O botão do olho da senha é posto pela tela.
const PARTES = () => { const o = {}, lim = h => h.replace(/<button[^>]*gn-olho[^]*?<\/button>/g, '').replace(/(width|height): \d+px;/g, '');
  document.querySelectorAll('.pane').forEach(p => { if (p.id !== 'pane-fechar') o[p.id] = lim(p.innerHTML); });
  document.querySelectorAll('#pane-fechar .secao,#pane-fechar #preFecharCheck,#pane-fechar #divBannerConf,#pane-fechar > *,#pane-fechar .cxc-gr > *').forEach(e => { if (!/^cx[cm]-/.test(e.id)) o['fechar ' + (e.id || (e.querySelector('h3') || {}).textContent)] = lim(e.outerHTML); });
  document.querySelectorAll('#pane-fechar :is(input,select,textarea)').forEach(e => { if (e.id) o['valor ' + e.id] = e.value; });
  o.home = lim(document.getElementById('telaHome').innerHTML); return o; };
async function igual(n, a) {
  let mal; for (let v = 0; v < 5; v++) { const [x, y] = [await n.page.evaluate(PARTES), await a.page.evaluate(PARTES)]; mal = [];
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (x[k] !== y[k]) { let i = 0; const p = String(x[k]), q = String(y[k]); while (p[i] === q[i] && i < p.length) i++; mal.push(k + ': ' + p.slice(Math.max(0, i - 50), i + 90) + ' || ' + q.slice(i, i + 90)); }
    if (!mal.length) return []; await n.page.waitForTimeout(300); }
  return mal;
}
const CONTRASTE = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = x => { c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lu = x => x.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), out = new Set();
  document.querySelectorAll('#app *,#cxc-lado *,#cxc-col *,.modal-overlay *,#cxGaveta *,#telaHome *,#telaTurno *,#telaBloqueioCaixa *,#telaLogin *').forEach(e => {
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
// O que passa da coluna do meio ou da direita, e texto cortado nas linhas de valor.
const VAZA = () => { const lim = innerWidth - document.getElementById('cxc-lado').offsetWidth, out = [];
  document.querySelectorAll('#app *,#cxc-lado *').forEach(e => { const q = e.getBoundingClientRect(); if (!q.width || !e.checkVisibility()) return;
    if (q.right > (e.closest('#cxc-lado') ? innerWidth : lim) + 1) out.push(e.tagName + '.' + e.className);
    const s = e.closest('.secao'); if (s && q.right > s.getBoundingClientRect().right + 1) out.push('fora do quadro: ' + e.className + ' ' + e.textContent.slice(0, 20));
    if (e.matches('.cb-nm,.band .nm') && e.scrollWidth > e.clientWidth + 1) out.push('cortado: ' + e.textContent); });
  return [...new Set(out)].slice(0, 6); };
const foto = async (x, botao) => { const [fc] = await Promise.all([x.page.waitForEvent('filechooser'), x.page.click(botao)]); await fc.setFiles({ name: 'f.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgo=', 'base64') }); await calma(x.page); };

(async () => {
  browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const partes = [
    async () => {   // ── telas e conteúdo iguais
      const [n, a] = await Promise.all([abrir({ caixa: null }), abrir({ caixa: null, central: false })]);
      let r = await ler(n.page), v = await ler(a.page);
      check('tela de caixas: sem o menu lateral, sem coluna, escura; antigo como sempre', !r.menu && !r.col && !r.on && r.tema === 'escuro' && v.menu && v.tema === 'claro', [r, v]);
      check('tela de caixas igual, letra por letra', !(await igual(n, a)).length, await igual(n, a));
      for (const x of [n, a]) { await x.page.locator('#homeConteudo button', { hasText: 'Acessar' }).first().click(); await calma(x.page); }
      r = await ler(n.page); v = await ler(a.page);
      check('caixa aberto: entram a coluna e a direita; o menu lateral sai', r.on && r.col && r.lado && !r.menu && r.tit === 'Recebido' && r.botoes === 'home,receb,saidas,dez,supr,fechar,hist,buscar,guia,antigo', r);
      check('antigo: menu lateral de sempre, sem nada da central', !v.on && v.menu && !v.col && !v.lado && v.tema === 'claro', v);
      const mal = [];
      for (const k of TODAS) { await n.page.click(`#cxc-col [data-cxc-ir="${k}"]`); await calma(n.page); await a.page.click(`#sidebar-nav [data-sidebar-tab="${k}"]`); await calma(a.page); r = await ler(n.page); if (r.aba !== k || r.ativa !== k || !r.tit) mal.push([k, r.aba, r.ativa]); }
      check('as mesmas 7 abas do menu lateral, cada uma abre e acende', !mal.length && (await a.page.locator('#sidebar-nav [data-sidebar-tab]').count()) === TODAS.length, mal);
      let d = await igual(n, a);
      check('o conteúdo das 7 abas e de cada parte do Fechar é igual, letra por letra', !d.length, d);
      const lidas = l => [...new Set(l)].sort().join();
      check('o layout não lê nenhuma tabela a mais e não grava nada', lidas(n.pediu) === lidas(a.pediu) && !n.gravou.length && !a.gravou.length, [lidas(n.pediu), lidas(a.pediu), n.gravou]);
      const h3 = await n.page.evaluate(() => [...document.querySelectorAll('#pane-fechar h3')].map(e => e.textContent).sort().join()), h3a = await a.page.evaluate(() => [...document.querySelectorAll('#pane-fechar h3')].map(e => e.textContent).sort().join());
      check('nenhuma parte do Fechar some ou se repete', h3 === h3a && h3.split(',').length >= 12, [h3, h3a]);
      await n.page.setViewportSize({ width: 1000, height: 700 }); await calma(n.page); r = await ler(n.page); v = await ler(a.page);
      check('estreitar para 1000 px: layout antigo, claro, e o Fechar na ordem de sempre', !r.on && r.menu && !r.lado && r.tema === 'claro' && r.ordem === v.ordem, [r.ordem, v.ordem]);
      d = await igual(n, a); check('e o conteúdo continua igual', !d.length, d);
      // consulta de um caixa fechado
      await n.page.setViewportSize({ width: 1366, height: 768 });
      for (const x of [n, a]) { await x.page.evaluate(() => { voltarTurno(); }); await calma(x.page); await x.page.evaluate(() => { irParaTurno(); $('turnoData').value = '2026-12-30'; selTurno('DIA'); }); await x.page.click('#telaTurno .btn-sec >> nth=0'); await calma(x.page); await ir(x, 'fechar'); }
      r = await ler(n.page); d = await igual(n, a);
      check('modo consulta: conteúdo igual, sem "Falta para fechar" e sem número na coluna', !d.length && /só consultando/.test(r.dir) && !/Falta/.test(r.dir) && !r.falta.length && !r.selo, [d, r.dir]);
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── um turno inteiro, pelos botões, nos dois layouts
      const fazer = async o => {
        const x = await abrir(o), { page } = x, passos = [], R = async nome => { const r = await ler(page); passos.push([nome, r]); return r; };
        const vai = async k => { await page.click(o.central ? `#cxc-col [data-cxc-ir="${k}"]` : `#sidebar-nav [data-sidebar-tab="${k}"]`); await calma(page); };
        await R('abriu');
        await page.locator('#bandGrid .band', { hasText: 'Mastercard Crédito' }).click(); await page.fill('#modalVal', '742,90'); await page.keyboard.press('Enter'); await calma(page); await R('lancou');
        await page.locator('#listaReceb .del').first().click(); await calma(page);
        await page.locator('#bandGrid .band', { hasText: 'Visa Débito' }).click(); await page.fill('#modalVal', '100'); await page.click('#modalBand .btn-ok >> nth=0'); await calma(page);
        await vai('saidas'); await page.selectOption('#saidaCat', 'funcionario_extra'); await page.fill('#saidaJust', 'Cobertura do salão no feriado'); await page.fill('#saidaNome', 'Diego Exemplo'); await page.fill('#saidaVal', '130'); await page.click('#pane-saidas .btn-add'); await calma(page); await R('saida sem foto');
        await foto(x, '#listaSaidas button[title="Adicionar foto"] >> nth=0'); await R('saida com foto');
        await vai('dez'); await page.locator('#dezGarcomBox :is(input,select):visible').first().evaluate(e => { if (e.tagName === 'SELECT') { e.value = '__outro__'; e.dispatchEvent(new Event('change')); } });
        if (await page.locator('#dezGarcom').isVisible()) await page.fill('#dezGarcom', 'Bruno Teste'); await page.fill('#dezMesa', '31'); await page.fill('#dezVal', '95,50'); await page.click('#pane-dez .form-row .btn-add >> nth=0'); await calma(page);
        await vai('supr'); await page.fill('#suprDesc', 'Nota de R$ 50'); await page.fill('#suprVal', '200'); await page.click('#pane-supr .btn-add'); await calma(page); await page.fill('#fundoInput', '750'); await page.click('#pane-supr .btn-check'); await calma(page); await R('suprimento');
        await vai('fechar'); await page.click('#btnFechar'); await calma(page); x.barrou = await page.locator('#fecharErro').textContent();
        await page.fill('#repiqueInput', '210,50'); await page.keyboard.press('Tab'); await calma(page); await R('repique');
        for (let i = 0; i < await page.locator('#confBandeirasBox .cb-linha:not(.soma) input').count(); i++) { const c = page.locator('#confBandeirasBox .cb-linha:not(.soma)').nth(i), v = (await c.locator('.cb-app').textContent()).replace(/[^\d,]/g, ''); await c.locator('input').fill(v); await page.evaluate(() => document.activeElement.blur()); await calma(page); }
        await page.click('.cb-usar'); await calma(page); await foto(x, '#fotoSistemaBox button');
        for (const [q, m] of [['Cancel', 'Bia'], ['Transf', 'Bia']]) { await page.fill(`#sem${q}Resp`, m); await page.fill(`#sem${q}Senha`, 'errada'); await page.click(`#sem${q}Box .btn-add`); await calma(page); await page.fill(`#sem${q}Senha`, 'bia123'); await page.click(`#sem${q}Box .btn-add`); await calma(page); }
        const buf = page.locator('#buffetCampos input'); for (let i = 0; i < await buf.count(); i++) { await buf.nth(i).fill(String(i + 3)); await page.keyboard.press('Tab'); await calma(page); }
        await page.fill('#obsGerenteInput', 'Turno de teste'); await page.click('#btnSalvarObs'); await calma(page);
        await page.fill('#valorEncontrado', '100'); await calma(page); await R('valor');
        await page.click('#btnWhats'); await calma(page); await page.click('#btnPDF'); await calma(page); await page.click('#btnImprimir'); await calma(page); x.saiu = await page.evaluate(() => window._saiu);
        await page.click('#btnFechar'); await page.waitForTimeout(500); x.gaveta = await page.evaluate(() => (document.getElementById('cxGaveta') || {}).textContent || ''); x.valorNaTela = await page.inputValue('#valorEncontrado');
        if (x.gaveta) await page.click('#cxGaveta [data-g=voltar]'); await page.fill('#valorEncontrado', '227,07'); await calma(page); await R('pronto');
        await page.click('#btnFechar'); await page.waitForTimeout(900); await R('fechado'); x.st = x.t.gn_caixa_fechamento.find(f => f.id === AB);
        await page.click('#btnFechar').catch(() => {}); await calma(page); x.pediuSenha = await page.locator('#modalReabrirAuth').isVisible();
        if (x.pediuSenha) { await page.fill('#reabrirNome', 'Bia'); await page.fill('#reabrirSenha', 'bia123'); await page.click('#btnConfirmarReabrir'); await page.waitForTimeout(700); } await R('reaberto');
        x.passos = Object.fromEntries(passos); return x;
      };
      const [n, a] = await Promise.all([fazer({ central: true }), fazer({ central: false })]), P = n.passos;
      const lim = l => l.map(g => g.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'ID').replace(/\d{4}-\d\d-\d\dT[\d:.]+Z?/g, 'HORA')), g = [lim(n.gravou), lim(a.gravou)], i = g[0].findIndex((x, k) => x !== g[1][k]);
      check('o turno inteiro grava as mesmas ' + g[1].length + ' coisas, na mesma ordem', g[1].length > 22 && g[0].join('\n') === g[1].join('\n'), [g[0].length, g[1].length, g[0][i], g[1][i]]);
      check('passou por todas as tabelas do turno, com o caixa fechado e reaberto', ['POST gn_caixa_comprovante', 'DELETE gn_caixa_comprovante', 'POST gn_caixa_despesa', 'PATCH gn_caixa_despesa', 'POST gn_caixa_gorjeta', 'POST gn_caixa_suprimento', '"FECHADO"', '"ABERTO"'].every(q => g[0].some(x => x.includes(q))), g[0].map(x => x.slice(0, 60)));
      check('com pendência, barra com o mesmo texto', /Preencha os campos obrigatórios/.test(n.barrou) && n.barrou === a.barrou, [n.barrou, a.barrou]);
      const sl = x => x.saiu.map(s => s.replace(/\d\d:\d\d(:\d\d)?/g, 'HH'));
      check('WhatsApp, PDF e impressão saem iguais', n.saiu.length === 3 && /wa\.me/.test(n.saiu[0]) && n.saiu.slice(1).every(s => s.length > 1000) && JSON.stringify(sl(n)) === JSON.stringify(sl(a)), sl(n).map((s, k) => { const q = sl(a)[k]; let i = 0; while (s[i] === q[i] && i < s.length) i++; return s === q ? 'igual' : s.slice(Math.max(0, i - 60), i + 60) + ' || ' + q.slice(i, i + 60); }));
      check('diferença de dinheiro pergunta antes de fechar, igual', /faltando|sobrando/.test(n.gaveta) && n.gaveta === a.gaveta && n.valorNaTela === '100', [n.gaveta, a.gaveta]);
      check('reabrir pede usuário e senha, igual', n.pediuSenha && a.pediuSenha && n.st.status === 'ABERTO' && a.st.status === 'ABERTO', [n.pediuSenha, n.st.status, a.st.status]);
      const lista = k => P[k].falta.join() === P[k].pre.join() && P[k].selo === P[k].pre.length;
      check('"Falta para fechar" é a lista do Pré-fechamento em cada passo, em qualquer aba', Object.keys(P).filter(k => P[k].pre.length).every(lista) && Object.keys(P).filter(k => P[k].pre.length).length >= 6, Object.entries(P).filter(([k]) => !lista(k)).map(([k, r]) => [k, r.selo, r.falta, r.pre]));
      check('ao abrir já mostra o que falta', P.abriu.falta.length >= 6 && P.abriu.total === 'R$ 4.302,78', [P.abriu.falta, P.abriu.total]);
      check('lançar muda o total na hora', P.lancou.total === 'R$ 5.045,68', P.lancou.total);
      check('saída sem foto entra na lista e sai quando a foto chega, sem abrir o Fechar', P['saida sem foto'].falta.some(x => /1 sem foto/.test(x)) && !P['saida com foto'].falta.some(x => /sem foto\)/.test(x)), [P['saida sem foto'].falta, P['saida com foto'].falta]);
      check('repique e valor encontrado saem da lista ao preencher', P.suprimento.falta.some(x => /Repique/.test(x)) && !P.repique.falta.some(x => /Repique/.test(x)) && !P.valor.falta.some(x => /Valor encontrado/.test(x)), [P.repique.falta, P.valor.falta]);
      check('sem pendência diz "Tudo respondido"', !P.pronto.pre.length && /Tudo respondido/.test(P.pronto.dir) && !P.pronto.selo, [P.pronto.pre, P.pronto.dir]);
      check('fechado, a direita diz isso', /Caixa fechado/.test(P.fechado.dir) && !/Falta/.test(P.fechado.dir), P.fechado.dir);
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── direita, busca, antigo, impressão
      const x = await abrir(), { ctx, page, gravou, erros } = x; let r = await ler(page);
      check('bandeira que não bate aparece em vermelho', r.ruim.startsWith('1 bandeira não bate') && /não impede fechar/.test(r.ruim), r.ruim);
      const conta = await page.evaluate(() => { const l = document.getElementById('cxc-lado'), h = l.querySelector('h3'), em = +h.querySelector('em').textContent; let n = 0; for (let e = h.nextElementSibling; e; e = e.nextElementSibling) n++; return [em, n, !!(l.querySelector('.fa.r').compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)]; });
      check('ela não trava o fechamento, então fica fora da lista: o número de "Falta para fechar" é o de linhas embaixo', conta[0] === conta[1] && conta[0] === r.selo && conta[2], [conta, r.selo]);
      await ir(x, 'saidas'); await page.click('#cxc-lado .fa.r'); await calma(page); check('e o toque leva lá', (await ler(page)).aba === 'receb');
      const alvo = { 'Valor encontrado': 'valorEncontrado', 'Repique': 'repiqueInput', 'Total do sistema': 'totalSistema' }, mal = [];
      for (const k in alvo) { await ir(x, 'receb'); await page.locator('#cxc-lado .fa', { hasText: k }).click(); await calma(page); const f = await page.evaluate(() => { const e = document.activeElement, q = e.getBoundingClientRect(); return [e.id, q.top > 60 && q.bottom < innerHeight]; }); if (f[0] !== alvo[k] || !f[1]) mal.push([k, f]); }
      check('tocar no que falta abre o Fechar e põe o cursor no campo, à vista', !mal.length, mal);
      // Entrar e sair do Repique grava o que está nele: já era assim no layout antigo. Passar por ele sem digitar grava o mesmo 0.
      check('passar pelos campos sem digitar não muda valor nenhum', gravou.filter(g => /gn_caixa_/.test(g)).every(g => g === `PATCH gn_caixa_fechamento ${AB} {"repique":0}`), gravou); gravou.length = 0;
      await page.fill('#valorEncontrado', '55,55'); await page.fill('#obsGerenteInput', 'ainda escrevendo');
      await page.setViewportSize({ width: 1000, height: 700 }); await calma(page); const d1 = await page.evaluate(() => [$('valorEncontrado').value, $('obsGerenteInput').value]); await page.setViewportSize({ width: 1366, height: 768 }); await calma(page);
      check('mudar o tamanho da janela não perde o que foi digitado', d1.join() === '55,55,ainda escrevendo' && await page.evaluate(() => [$('valorEncontrado').value, $('obsGerenteInput').value].join()) === d1.join(), d1);
      await page.focus('#valorEncontrado'); await page.keyboard.press('/'); check('/ dentro de um campo não abre a busca', await page.evaluate(() => !document.querySelector('#cxc-busca.open')));
      await page.evaluate(() => { document.activeElement.blur(); $('modalReabrirAuth').classList.remove('hidden'); }); await page.keyboard.press('/'); await page.keyboard.press('Control+k'); await page.waitForTimeout(80);
      check('com uma janela aberta, a busca não abre por baixo', await page.evaluate(() => !document.querySelector('#cxc-busca.open'))); await page.evaluate(() => $('modalReabrirAuth').classList.add('hidden'));
      await page.keyboard.press('/'); await page.keyboard.type('sistema'); const ach = await page.evaluate(() => [...document.querySelectorAll('#cxc-res span')].map(e => e.textContent).join());
      check('a busca acha partes do Fechar', /Total do sistema/.test(ach) && /Foto do caixa/.test(ach), ach); await page.keyboard.press('Escape'); check('Esc fecha a busca', await page.evaluate(() => !document.querySelector('#cxc-busca.open')));
      await page.keyboard.press('Control+k'); await page.keyboard.type('visa cred'); await page.keyboard.press('Enter'); await calma(page);
      check('buscar a bandeira abre a janela de lançar, sem lançar nada', await page.evaluate(() => !$('modalBand').classList.contains('hidden') && $('modalNm').textContent === 'Visa Crédito') && !gravou.length, gravou); await page.keyboard.press('Escape');
      check('as partes do Fechar continuam inteiras depois da busca', await page.evaluate(() => ['resEntradas', 'resSaidas', 'resResumo', 'confBandeirasBox', 'btnFechar', 'btnImprimir'].every(i => !!$(i))));
      const imp = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const t = document.documentElement.getAttribute('data-tema'); dispatchEvent(new Event('afterprint')); return t; });
      check('imprime no claro e volta', imp !== 'escuro' && (await ler(page)).tema === 'escuro', imp);
      await page.click('#cxc-col [data-cxc-ir="antigo"]'); await calma(page); r = await ler(page);
      check('Antigo: menu lateral de volta, claro, e a escolha gravada', !r.on && r.menu && !r.lado && r.tema === 'claro' && !/cxc-g/.test(r.ordem) && await page.evaluate(() => localStorage.getItem('gn_cx_pc') === 'antigo'), r);
      await page.click('#sidebar-nav .cxc-voltar'); await calma(page); r = await ler(page);
      check('"Layout 2027" traz de volta', r.on && r.col && await page.evaluate(() => !localStorage.getItem('gn_cx_pc')), r);
      // erro dentro da central: o caixa continua, no layout antigo
      await page.evaluate(() => { window._cxFalta.pendencias = () => { throw new Error('teste'); }; window._cxCentral.aplicar(); }); await calma(page); r = await ler(page);
      check('se a central der erro, volta sozinha ao layout antigo e o caixa segue', !r.on && r.menu && !/cxc-g/.test(r.ordem), r);
      check('nada disso grava, sem erro na tela', !gravou.length && !erros.length, [gravou, erros]); await ctx.close();
    },
    async () => {   // ── trava, login, troca de caixa, celular
      let x = await abrir({ pendente: true, caixa: null }), r = await x.page.evaluate(() => [$('telaBloqueioCaixa').classList.contains('hidden'), $('bloqueioTitulo').textContent, document.body.classList.contains('cxc-on'), getComputedStyle($('sidebar-nav')).display]);
      check('caixa pendente trava igual, sem coluna e sem menu por trás', !r[0] && /falta fechar/.test(r[1]) && !r[2] && r[3] === 'none', r);
      await x.page.keyboard.press('/'); await x.page.keyboard.press('Control+k'); check('e a busca não abre na trava', await x.page.evaluate(() => !document.querySelector('#cxc-busca.open')));
      await x.page.click('#bloqueioBtn'); await calma(x.page); r = await ler(x.page); check('"Continuar esse caixa" abre na central', r.on && r.aba === 'receb', r); await x.ctx.close();
      x = await abrir({ sessao: false }); r = await x.page.evaluate(() => [$('telaLogin').classList.contains('hidden'), document.body.classList.contains('cxc-on'), !!document.querySelector('#cxc-col')]); check('na tela de login a central não entra', !r[0] && !r[1] && !r[2], r); await x.ctx.close();
      x = await abrir(); await x.page.fill('#valorEncontrado', '999').catch(() => {}); await x.page.evaluate(() => voltarTurno()); await calma(x.page); r = await ler(x.page); check('↩ Turno volta à tela de caixas, sem a coluna', !r.on && !r.col && await x.page.locator('#telaHome').isVisible(), r);
      await x.page.evaluate(id => acessarCaixaDireto(id), FE); await calma(x.page); r = await ler(x.page); check('outro caixa: a direita é a dele', r.on && /Caixa fechado/.test(r.dir) && r.total === 'R$ 4.302,78', r.dir); await x.ctx.close();
      x = await abrir({ w: 390, h: 800 }); r = await ler(x.page);
      check('celular: igual a antes, com o menu de baixo e claro', !r.on && !r.col && !r.lado && r.tema === 'claro' && await x.page.evaluate(() => document.body.classList.contains('cxm-on') && !document.querySelector('.cxc-voltar') && !document.body.classList.contains('cxc') && !document.querySelector('.cxc-gr')), r); await x.ctx.close();
      x = await abrir({ w: 1099 }); r = await ler(x.page); check('1099 px: ainda o layout antigo', !r.on && r.menu, r); await x.ctx.close();
      x = await abrir({ tema: 'claro' }); check('quem escolheu o claro fica no claro', (await ler(x.page)).tema === 'claro'); await x.page.click('[data-botao-tema]'); await x.page.click('#gn-tons [data-tom="escuro"]'); await x.page.click('#gn-tons .fecha'); check('e o botão do tema troca', (await ler(x.page)).tema === 'escuro'); await x.ctx.close();
    },
    ...[[1366, 768], [1366, 768, 'claro'], [1100, 700], [1920, 1080, 'claro']].map(([w, h, tema]) => async () => {
      const x = await abrir({ w, h, tema, caixa: null, rh: { [FE]: { tem_divergencia: true, itens: {} } }, mexer: t => { t.gn_caixa_despesa.push({ id: 'dx', fechamento_id: AB, categoria: 'funcionario_extra', nome: 'Diego Exemplo', valor: 130, foto: null, paga_dinheiro: true }); t.gn_caixa_cancelamento.push({ id: 'cx', fechamento_id: AB, valor: 1049.9, categoria: 'Troca de pedido', motivo: 'Trocou', autorizado_por: 'Carla', foto: null }); } }), { page } = x, mal = [], vaza = [];
      const med = async k => { const c = await page.evaluate(CONTRASTE); if (c.length) mal.push(k + ': ' + c.join(' | ')); const v = await page.evaluate(() => !!document.querySelector('.cxc-on #cxc-lado')) ? await page.evaluate(VAZA) : []; if (v.length) vaza.push(k + ': ' + v.join(' | ')); const l = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (l > 0) vaza.push(k + ' rola ' + l); };
      await med('caixas'); await page.evaluate(() => abrirHistoricoMes()); await calma(page); await med('histórico do mês'); await page.evaluate(() => { fecharHistoricoMes(); irParaTurno(); selTurno('NOITE'); }); await med('turno');
      await page.evaluate(id => { $('telaTurno').classList.add('hidden'); return acessarCaixaDireto(id); }, AB); await calma(page);
      for (const k of TODAS) { await ir(x, k); if (k === 'guia') await page.evaluate(() => document.querySelectorAll('.guia-acc').forEach(e => { e.open = true; })); await med(k); }
      await ir(x, 'receb'); await page.evaluate(() => abrirModal('Pix')); await med('lançar'); await page.evaluate(() => abrirConferir()); await med('conferir'); await page.evaluate(() => fecharModal());
      for (const m of ['modalReabrirAuth', 'modalExcluirAuth', 'modalResolverDiverg']) { await page.evaluate(m => $(m).classList.remove('hidden'), m); await med(m); await page.evaluate(m => $(m).classList.add('hidden'), m); }
      await ir(x, 'fechar'); await page.fill('#valorEncontrado', '100'); await page.fill('#totalSistema', '4230,40'); await page.evaluate(() => { gnCaixaGaveta.perguntar(S.loja, { dinheiro: 377.07, saidas: 150, encontrado: 100 }); }); await med('gaveta'); await page.keyboard.press('Escape');
      await page.click('.cb-todas'); await calma(page); await page.click('#btnFechar'); await calma(page); await med('fechar preenchido');
      await page.evaluate(() => { irPara('receb'); scrollTo(0, 0); }); const cabe = await page.evaluate(() => { const l = [...document.querySelectorAll('#bandGrid .band')]; return [l.length, Math.round(Math.max(...l.map(e => e.getBoundingClientRect().bottom))), innerHeight]; });
      if (w > 1100) check(w + ' px, ' + (tema || 'escuro') + ': as 17 formas de recebimento cabem sem rolar', cabe[0] === 17 && cabe[1] <= cabe[2], cabe);
      const nome = w + ' px, ' + (tema || 'escuro');
      check(nome + ': tudo se lê, nas abas e nas janelas', !mal.length, mal); check(nome + ': nada vaza, corta ou rola de lado', !vaza.length, vaza);
      await page.evaluate(() => scrollTo(0, 600)); check(nome + ': o topo com Salvar fica preso ao rolar', await page.evaluate(() => { const q = $('btnSalvarTudo').getBoundingClientRect(); return q.top >= 0 && q.bottom < 110; }));
      const meio = await page.evaluate(() => { irPara('receb'); abrirModal('Pix'); const q = document.querySelector('#modalBand .modal-sheet').getBoundingClientRect(); return [Math.abs((q.left + q.right) / 2 - innerWidth / 2) < 3, q.width < 520]; }); check(nome + ': a janela abre no meio da tela', meio.every(Boolean), meio);
      check(nome + ': sem erro', !x.erros.length, x.erros); await x.ctx.close();
    })
  ];
  for (const p of partes) { try { await p(); } catch (e) { check('parte rodou até o fim', false, String(e.stack || e)); } }
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
