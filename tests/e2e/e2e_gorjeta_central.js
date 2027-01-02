// Gorjetas no COMPUTADOR — central com avisos (layout 2027, gn-gorjeta-central.js).
// Pedido do Tiago (31/12/2026, "Vamos continuar"): o mesmo layout dos outros apps.
// Cobra:
//  - coluna, abas e Buscar: as MESMAS 11 abas de sempre, e só as que a permissão mostra;
//  - NADA do app muda: o conteúdo de cada aba é igual, letra por letra, ao do layout antigo; bruto, presença, meio
//    turno, nome, pool e saída gravam igual; WhatsApp e PDF saem iguais; o layout não busca nem grava nada a mais;
//  - Equipe: os sete dias de cada pessoa na linha dela, alinhados ao título, e a seta abre o resto;
//  - troca de semana no topo: a mesma pergunta, cancelar volta o seletor, e o campo aberto grava na semana CERTA;
//  - direita: os números do calcSemana, loja fechada não cobra, respeita permissão e o toque leva ao lugar;
//  - escuro só na central, sem gravar escolha; nada ilegível, vazando ou em cima do outro em 1100, 1366 e 1920 px;
//  - no Antigo, no celular e abaixo de 1100 px o app continua como antes.
// Contraprova: com o arquivo do origin/main (ARQ_COM) falha na espera de _gjCentral. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 900)); };
const TODAS = ['semana', 'funcs', 'pool', 'saldo', 'resumo', 'relatorio', 'whatsapp', 'backup', 'log', 'auditoria', 'guia'];

// 31/12/2026, quinta: semana 51 (28/12 a 03/01). Terça sem bruto; a semana passada não tem o dia 25.
const NOMES = 'Ana Exemplo,Bruno Teste,Carla Modelo,Diego Exemplo,Elisa Teste,Fábio Modelo,Gabi Exemplo,Hugo Teste,Iara Modelo,João Exemplo,Karina Aparecida Teste dos Santos,Lucas Modelo,Maria da Conceição Exemplo,Francisco das Chagas Teste Oliveira'.split(',');
const sem = (k, brutos, f, o) => Object.assign({ funcs: NOMES.map((nome, i) => ({ id: i, nome, tipo: i === 11 ? 'JOVEM APRENDIZ' : 'CLT / MENSALISTA', setor: 'Salão',
  dias: Array.from({ length: 7 }, (_, d) => ((f || {})[i] || {})[d] || (d === i % 6 ? 'FOLGA' : 'PRESENTE')), turnos: Array(7).fill(null) })), brutos, dist: 'SIM', vDist: 0, saldoSaida: 0, motivo: '', saidas: [], _lastEdit: 1798000000000 + k }, o);
const CHEIA = [610.5, 540, 720.25, 690, 1480.9, 2110.4, 1890];
const ALL = { 47: sem(47, CHEIA, null, { dist: 'NÃO' }), 48: sem(48, CHEIA, { 3: { 1: 'FALTA', 2: 'FALTA' } }, { saidas: [{ valor: 50, motivo: 'Confraternização', obs: 'nota 12', data: '01/12/2026' }], saldoSaida: 50, dist: 'NÃO' }),
  49: sem(49, CHEIA, { 6: { 1: 'ATESTADO', 2: 'ATESTADO' } }, { dist: 'NÃO' }), 50: sem(50, [655, 700, 810, 790, 0, 2200, 1990], null, { dist: 'NÃO' }),
  51: sem(51, [655.3, 0, 702.1, 0, 0, 0, 0], { 1: { 1: 'FALTA' }, 4: { 0: 'FALTA', 2: 'FALTA' }, 7: { 2: 'ATESTADO' }, 12: { 0: 'FÉRIAS', 1: 'FÉRIAS', 2: 'AFASTAMENTO' } }) };
const AUD = [['CONFIRMAR_SAIDA', { semana: 'S49', valor: 50, motivo: 'Confraternização' }], ['EXCLUIR_FUNCIONARIO', { nome: 'Zeca Teste', semana: 'S51', motivo: 'saiu' }]].map(([acao, detalhes], id) => ({ id, acao, detalhes, usuario: 'Carla Modelo', criado_em: `2026-12-2${id}T14:00:00Z` }));

let browser;
async function abrir(o) {
  o = Object.assign({ w: 1366, h: 700, cargo: 'mestre', central: true, sessao: true, loja: 'NORTE SHOPPING', all: ALL }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', isMobile: o.w < 768, hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-31T11:20:00-03:00');
  const gravou = [], pediu = [], erros = [], x = { falha: false }; let all = o.all, rev = 1;
  await ctx.route('**/rest/v1/**', r => { const q = r.request(), t = q.url().split('/rest/v1/')[1], j = d => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
    if (!/GET|HEAD/.test(q.method())) { if (x.falha) return r.abort(); gravou.push([q.method(), t, q.postData()].join(' '));
      // O banco de mentira guarda o que recebe: sem isso o app relê o velho, acha diferença e grava de novo.
      if (/^rpc\/gn_comissoes_gravar/.test(t)) { const b = q.postDataJSON(); all = { ...all, ...b.p_mudou }; return j({ ok: true, rev: ++rev }); }
      return j([]); }
    pediu.push(t.split('?')[0]);
    if (/^gn_comissoes\?/.test(t)) return j([{ all_data: all, rev }]);
    if (/^gn_comissoes_auditoria/.test(t)) return j(AUD);
    if (/^gn_lojas_fechadas/.test(t)) return j(o.fechada ? [{ data: '2026-12-25', loja_slug: '*' }, { data: '2026-12-29', loja_slug: '*' }] : []);
    return j([]); });
  await ctx.addInitScript(o => { try {
    localStorage.setItem('gn_aviso_guia_v1', '1');
    if (o.sessao) localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: o.loja, cargo: o.cargo, ts: Date.now(), permissoes: Object.assign({ comissoes: true }, o.abas ? { comissoes_abas: o.abas } : {}) }));
    // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
    if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); if (o.central) localStorage.removeItem('gn_gj_pc'); }
    if (o.tema) localStorage.setItem('gn_tema', o.tema);
  } catch (e) {}
    window.open = function () { var d = { write: h => { window.__impresso = (window.__impresso || '') + h; }, close() {}, open() {} }; window.__aberto = arguments[0]; return { document: d, focus() {}, print() {}, close() {}, addEventListener() {}, setTimeout() {} }; };
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-cracha-aviso{display:none!important}'; document.head.appendChild(s); });
  }, { ...o, all: null });
  const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => d.accept());
  for (let t = 1; ; t++) {
    await page.goto('file://' + COM);
    try { await page.waitForFunction(s => { try { return !!window._gjCentral && (!s || (document.getElementById('app').style.display !== 'none' && !!state.allData['51'] && syncStatus === 'ok' && document.getElementById('content').children.length > 0)); } catch (e) { return false; } }, o.sessao && o.loja !== 'GERAL' && !o.semDados, { timeout: 9000 }); break; }
    catch (e) { if (t >= 2) { console.log('FALHOU: o Gorjetas não carregou (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.waitForTimeout(300);
  return Object.assign(x, { ctx, page, gravou, pediu, erros });
}
const calma = page => page.waitForTimeout(130);
const ir = async (page, k) => { await page.evaluate(k => { setTab(k); document.getElementById('content').scrollTop = 0; }, k); await calma(page); };
const ler = page => page.evaluate(() => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, l = q => [...document.querySelectorAll(q)], $ = i => document.getElementById(i);
  return { tab: state.tab, sem: state.semIdx, on: document.body.classList.contains('gjc-on'), menu: vis($('sidebar-nav')), col: vis($('gjc-col')), lado: vis($('gjc-lado')), dias: vis($('gjc-dias')),
    partes: l('#gjc-col button').map(b => b.dataset.gjcIr).join(), ativa: (document.querySelector('#gjc-col button.on') || { dataset: {} }).dataset.gjcIr, selo: (document.querySelector('#gjc-col i') || {}).textContent || '',
    abas: l('#gjc-abas button').map(b => b.dataset.aba).join(), aberta: (document.querySelector('#gjc-abas button.on') || { dataset: {} }).dataset.aba, troca: vis($('gjc-sem')), seletor: (document.querySelector('#gjc-sem select') || {}).value,
    tit: ($('gjc-tit') || {}).textContent, avisos: l('#gjc-lado .fa').map(b => b.dataset.vai + ': ' + b.querySelector('b').firstChild.textContent + ' (' + b.querySelector('small').textContent + ')'),
    nums: [($('gjc-lado') && document.querySelector('#gjc-lado .g') || {}).textContent].concat(l('#gjc-lado .li b').map(b => b.textContent)), tema: document.documentElement.getAttribute('data-tema') || 'claro', rol: document.documentElement.scrollWidth - innerWidth };
});
const conteudo = page => page.evaluate(() => document.getElementById('content').innerHTML);
const limpo = l => l.filter(x => !/gn_login|gn_erros|presenca/i.test(x)).map(x => x.replace(/"_lastEdit":\d+|"_?(ts|em|editado_em|criado_em|atualizado_em|updated_at)":"?[\dTZ:.+-]+"?/g, '"h"'));
const CONTRASTE = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = x => { c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lu = x => x.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), out = new Set();
  document.querySelectorAll('#content *,#gjc-lado *,#gjc-col *,#app > header *,#avisoSemanaFora *,#avisoTrocaSemana *,#gjc-dias *,#gjc-busca *').forEach(e => {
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
const VAZA = () => { const lim = innerWidth - document.getElementById('gjc-lado').offsetWidth, out = [];
  document.querySelectorAll('#app *,#gjc-lado *').forEach(e => { const q = e.getBoundingClientRect(); if (!q.width || !e.checkVisibility() || q.right <= (e.closest('#gjc-lado') ? innerWidth : lim) + 1) return;
    let x = e.parentElement, rola = false; while (x && x !== document.body) { if (/auto|scroll|hidden/.test(getComputedStyle(x).overflowX)) rola = true; x = x.parentElement; } if (!rola) out.push(e.tagName + '.' + e.className); });
  return out.slice(0, 5); };
// Blocos da mesma aba cortados por dentro ou um em cima do outro.
const SOBRE = () => { const l = [...document.querySelectorAll('#content > .pad > :not(.kpi-g),#content > .pad > .kpi-g > *,#content > .guia-acc,#content .fc .dia-c,#content .fc-hdr > *,#content .fc-body > *,#content .caixa-row > *,#content .saldo-row > *,#content .wha-card > *,#content .pool-func-item > *')].filter(e => { const q = e.getBoundingClientRect(); return q.height > 4 && q.width > 4; }), out = [];
  const cai = l.map(e => e.getBoundingClientRect());
  l.forEach((a, i) => { const p = cai[i]; if (!/INPUT|SELECT/.test(a.tagName) && !a.matches('.dia-c') &&   // o turno ("Noite 30%") passa 6 px da coluna, de propósito
       getComputedStyle(a).overflowY !== 'auto' && (a.scrollWidth > a.clientWidth + 2) && a.clientWidth) out.push('corta ' + a.className + ' ' + a.textContent.trim().slice(0, 24));
    l.forEach((b, j) => { if (j <= i || a.contains(b) || b.contains(a)) return; const q = cai[j]; if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push((a.id || a.className || a.tagName) + ' x ' + (b.id || b.className || b.tagName) + ' ' + b.textContent.trim().slice(0, 20)); }); });
  return [...new Set(out)].slice(0, 5); };

(async () => {
  browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const partes = [
    async () => {   // ── as 11 abas e o mesmo conteúdo do antigo
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]);
      let r = await ler(n.page), v = await ler(a.page);
      check('1366 px: entram a coluna, a semana no topo e a direita; o menu lateral sai', r.on && r.col && r.lado && r.troca && !r.menu && r.tit === 'Caixa da semana', r);
      check('antigo: menu lateral de sempre, sem nada da central', !v.on && v.menu && !v.col && !v.lado && !v.troca && v.tema === 'claro', v);
      check('partes na ordem', r.partes === 'home,semana,funcs,pool,mes,whatsapp,dados,buscar,guia,antigo', r.partes);
      const alcanca = [], mal = [], dif = [], P = { semana: 'semana', funcs: 'funcs', pool: 'pool', saldo: 'pool', resumo: 'mes', relatorio: 'mes', whatsapp: 'whatsapp', backup: 'dados', log: 'dados', auditoria: 'dados', guia: 'guia' };
      for (const p of ['semana', 'funcs', 'pool', 'mes', 'whatsapp', 'dados']) { await n.page.click(`#gjc-col [data-gjc-ir="${p}"]`); await calma(n.page); r = await ler(n.page); if (r.ativa !== p) mal.push([p, r.ativa]); alcanca.push(...(r.abas || r.tab).split(',')); }
      const fila = await n.page.evaluate(() => TABS.map(t => t.id).filter(t => t !== 'guia').sort().join());
      check('as mesmas abas do app, nenhuma a menos e nenhuma repetida', alcanca.slice().sort().join() === fila && fila.split(',').length === 10, { alcanca, fila });
      for (const k of TODAS) {
        await n.page.click(`#gjc-col [data-gjc-ir="${P[k]}"]`); await calma(n.page);
        if ((await ler(n.page)).abas) { await n.page.click(`#gjc-abas [data-aba="${k}"]`); await calma(n.page); }
        await ir(a.page, k); r = await ler(n.page);
        if (r.tab !== k || r.ativa !== P[k] || (r.abas && r.aberta !== k) || !r.tit || r.troca !== ['semana', 'funcs', 'pool', 'saldo', 'whatsapp'].includes(k)) mal.push([k, r.tab, r.ativa, r.aberta, r.troca]);
        let x, y; for (let t = 0; t < 4; t++) { x = await conteudo(n.page); y = await conteudo(a.page); if (x === y) break; await n.page.waitForTimeout(300); }
        if (x !== y) { let i = 0; while (x[i] === y[i]) i++; dif.push(k + ': ' + x.slice(Math.max(0, i - 40), i + 80) + ' || ' + y.slice(i, i + 80)); }
      }
      check('clicando, cada uma das 11 abre e acende o botão certo; a semana só onde vale', !mal.length, mal);
      check('o conteúdo das 11 é igual, letra por letra, ao do layout antigo', !dif.length, dif);
      const tab = l => [...new Set(l)].sort().join();
      check('o layout não busca nenhuma tabela a mais nem grava ao abrir as abas', tab(n.pediu) === tab(a.pediu) && !n.gravou.length && !a.gravou.length, [tab(n.pediu), tab(a.pediu), n.gravou, a.gravou]);
      await ir(n.page, 'log'); await ir(n.page, 'pool'); await n.page.click('#gjc-col [data-gjc-ir="dados"]'); await calma(n.page);
      check('"Dados" volta para a última aba em que a pessoa estava', (await ler(n.page)).tab === 'log');
      const txt = []; for (const x of [n, a]) { await ir(x.page, 'whatsapp'); const z = []; for (const t of ['geral', 'semana', 'individual', 'mes', 'alertas']) z.push(await x.page.evaluate(t => { setWhaTipo(t); window.__impresso = ''; enviarWhatsApp(); gerarPDFComissoes(); return [getTextoAtual(), window.__aberto, window.__impresso]; }, t)); txt.push(JSON.stringify(z)); }
      check('os 5 relatórios: WhatsApp e PDF iguais', txt[0] === txt[1] && txt[0].length > 3000, [txt[0].length, txt[1].length]);
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── lançar grava igual
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]);
      const dia = (x, i, d, v) => x.page.selectOption(`#fc-${i} .dia-c:nth-child(${d + 1}) .dia-sel`, v);
      const PASSOS = [
        ['bruto de um dia', 'semana', async x => { await x.page.fill('#bruto-1', '1.234,56'); await x.page.press('#bruto-1', 'Tab'); }],
        ['falta de uma pessoa', 'funcs', async (x, novo) => { if (!novo) await x.page.click('#fc-2 .fc-arr'); await dia(x, 2, 1, 'FALTA'); }],
        ['nome corrigido', 'funcs', async x => { await x.page.fill('#fc-5 .fc-nome', 'Fábio Modelo Silva'); await x.page.press('#fc-5 .fc-nome', 'Tab'); }],
        ['tipo da pessoa', 'funcs', async x => { await x.page.click('#fc-8 .fc-arr'); await x.page.selectOption('#fc-8 .tipo-sel', 'HORISTA'); }],
        ['distribuir: NÃO', 'pool', x => x.page.click('.sn button:nth-child(2)')], ['distribuir: SIM', 'pool', x => x.page.click('.sn button:nth-child(1)')],
        ['valor a distribuir', 'pool', async x => { await x.page.fill('#pool-vdist', '80'); await x.page.press('#pool-vdist', 'Tab'); }],
        ['saída do saldo', 'saldo', async x => { await x.page.fill('#sv-47', '10'); await x.page.fill('#sm-47', 'Teste'); await x.page.click('#saldo-row-47 .btn-add-saida'); }],
      ];
      for (const [nome, k, f] of PASSOS) {
        for (const [x, novo] of [[n, true], [a, false]]) { await ir(x.page, k); x.gravou.length = 0; await f(x, novo); await x.page.waitForFunction(() => !syncPendente && syncStatus === 'ok', null, { timeout: 9000 }).catch(() => {}); await x.page.waitForTimeout(150); }
        const g = [n, a].map(x => limpo(x.gravou).join('\n')); let i = 0; while (i < g[0].length && g[0][i] === g[1][i]) i++;
        check(nome + ': grava igual ao layout antigo', g[0].length > 50 && g[0] === g[1], [n.gravou.length, a.gravou.length].concat(g.map(x => x.slice(Math.max(0, i - 100), i + 160))));
      }
      const d = await Promise.all([n, a].map(x => x.page.evaluate(() => { const l = JSON.stringify(state.allData[51].funcs.slice(0, 14).map(f => [f.nome, f.tipo, f.dias, f.turnos])) + JSON.stringify(state.allData[51].brutos); return l + JSON.stringify(calcSemana(getWD(51), getSaldoAntes(51)).funcCalc.map(f => f.liquido)); })));
      check('no fim, a semana e o líquido de cada pessoa são os mesmos nos dois', d[0] === d[1], d);
      let r = await ler(n.page); const app = await n.page.evaluate(() => { const c = calcSemana(getWD(51), getSaldoAntes(51)); return [getWD(51).brutos.reduce((s, v) => s + v, 0), c.baseTotal, c.poolRateio, c.funcCalc.reduce((s, f) => s + f.liquido, 0), c.retido].map(fmtBRL); });
      check('a direita acompanha o lançado, com os números do app', r.nums.join() === app.join() && /2\.591,96/.test(r.nums[0]), [r.nums, app]);
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── Equipe em linhas e troca de semana
      const { ctx, page, erros, gravou } = await abrir();
      await ir(page, 'funcs');
      const g = await page.evaluate(() => { const c = e => { const q = e.getBoundingClientRect(); return q.left + q.width / 2; }, tit = [...document.querySelectorAll('#gjc-dias span')].slice(1, 8);
        const ls = [...document.querySelectorAll('.fc')]; return { n: ls.length, vistos: ls.filter(f => f.getBoundingClientRect().bottom < innerHeight).length, tit: tit.map(e => e.textContent).join(), hoje: (document.querySelector('#gjc-dias .hoje') || {}).textContent,
          torto: ls.filter(f => { const d = [...f.querySelectorAll('.dia-sel')]; return d.length !== 7 || d.some((s, i) => s.getBoundingClientRect().width < 30 || Math.abs(c(s) - c(tit[i])) > 3 || Math.abs(s.getBoundingClientRect().top - d[0].getBoundingClientRect().top) > 1); }).length }; });
      check('os sete dias das 14 pessoas à vista, embaixo do dia certo', g.n === 14 && !g.torto && g.tit === 'Seg 28,Ter 29,Qua 30,Qui 31,Sex 01,Sáb 02,Dom 03' && g.hoje === 'Qui 31', g);
      check('na tela de notebook cabem 8 pessoas ou mais sem rolar', g.vistos >= 8, g.vistos);
      const q2 = await page.evaluate(() => { const c = document.querySelector('#gj-conta'), h = c.offsetHeight; c.style.paddingRight = '200px'; const r = { h, quebrada: c.offsetHeight, n: [...document.querySelectorAll('.fc')].filter(f => f.getBoundingClientRect().bottom < innerHeight).length }; c.style.paddingRight = ''; return r; });
      check('e continuam cabendo 8 mesmo com a conta do líquido em duas linhas (letra mais larga)', q2.quebrada > q2.h && q2.n >= 8, q2);
      // Nos dados reais há loja com 24 de 27 nomes acima de 24 letras: cortado, dá para marcar falta na pessoa errada.
      const nm = () => page.evaluate(() => [...document.querySelectorAll('.fc-nome')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.value));
      const n1 = await nm();
      await page.hover('#fc-13 .fc-nome'); check('nome de até 34 letras aparece inteiro na linha, e o mouse em cima mostra os maiores', !n1.length && (await page.getAttribute('#fc-13 .fc-nome', 'title')) === NOMES[13], n1);
      const abre = () => page.evaluate(() => { const v = q => { const e = document.querySelector('#fc-2 ' + q); return !!e && e.getBoundingClientRect().height > 0; }; return [v('.tipo-sel'), v('.fc-res'), v('.btn-del-func'), state.expanded[2] || false].join(); });
      const f0 = await abre(); await page.click('#fc-2 .fc-arr'); await calma(page); const f1 = await abre(); await page.click('#fc-2 .fc-arr'); await calma(page);
      check('fechada, só a linha; a seta abre tipo, conta e excluir, e fecha de novo', f0 === 'false,false,false,false' && f1 === 'true,true,true,true' && (await abre()) === f0, [f0, f1]);
      check('clicar num dia não abre nem fecha a pessoa', await page.evaluate(() => { document.querySelector('#fc-3 .dia-sel').click(); return !state.expanded[3]; }));
      await page.selectOption('#fc-9 .dia-c:nth-child(1) .dia-sel', 'FALTA'); await page.waitForTimeout(150); let r = await ler(page);
      check('a falta marcada entra na direita na hora', r.avisos.some(x => /^pessoa:1: 3 pessoas com falta/.test(x)), r.avisos);

      await ir(page, 'semana'); await page.click('#bruto-3'); await page.keyboard.type('500'); await page.click('#gjc-sem [data-passo="-1"]'); await calma(page); r = await ler(page);
      const q1 = await page.evaluate(() => [getComputedStyle(document.getElementById('avisoTrocaSemana')).display, state.allData[51].brutos[3], state.allData[50].brutos[3]]);
      check('sair da semana atual: a pergunta de sempre, e o campo aberto gravou na semana atual', r.sem === 51 && q1.join() === 'flex,500,790', [r.sem, q1]);
      await page.click('.sem-cancel'); await calma(page); r = await ler(page); check('cancelar fica na semana, com o seletor certo', r.sem === 51 && r.seletor === '51', r);
      await page.selectOption('#gjc-sem select', '49'); await calma(page); await page.click('.sem-cancel'); await calma(page); r = await ler(page); check('cancelar pelo seletor também devolve a semana certa', r.sem === 51 && r.seletor === '51', r);
      await page.click('#gjc-sem [data-passo="-1"]'); await page.click('.sem-ok'); await calma(page); r = await ler(page);
      check('confirmar troca, com a faixa de sempre e os números da outra semana', r.sem === 50 && r.seletor === '50' && await page.evaluate(() => !!document.getElementById('avisoSemanaFora')) && r.nums[0] === await page.evaluate(() => fmtBRL(7145)), r);
      await ir(page, 'pool'); await page.click('#pool-vdist'); await page.keyboard.type('33'); await page.click('#gjc-sem [data-passo="-1"]'); await calma(page); r = await ler(page);
      check('no Pool, o valor digitado vai para a semana em que foi digitado', r.sem === 49 && r.tab === 'pool' && (await page.evaluate(() => [state.allData[50].vDist, state.allData[49].vDist || 0].join())) === '33,0', r);
      await ir(page, 'funcs'); await page.click('.sem-fora-btn'); await calma(page); r = await ler(page); check('"Voltar pra atual" volta', r.sem === 51 && r.seletor === '51' && r.dias, r);
      await ir(page, 'saldo'); const sl = await page.evaluate(() => { const l = [...document.querySelectorAll('.saldo-row')], v = l.filter(e => e.getBoundingClientRect().height > 0); return [l.length === CAL.length, v.length, v[v.length - 1].id]; });
      check('Saldo Pool: as semanas que ainda não chegaram não tomam a tela', sl[0] && sl[1] === 52 && sl[2] === 'saldo-row-51', sl);
      await page.evaluate(() => setSemIdx(54, true)); await calma(page);
      check('mas a futura que a pessoa escolheu aparece', await page.evaluate(() => document.getElementById('saldo-row-54').getBoundingClientRect().height > 0 && document.getElementById('saldo-row-53').getBoundingClientRect().height === 0));
      check('sem erro na tela', !erros.length, erros); await ctx.close();
    },
    async () => {   // ── direita, busca, antigo e impressão
      const x = await abrir(), { ctx, page, gravou, erros } = x;
      let r = await ler(page);
      check('ao abrir: dia sem bruto, semana passada incompleta e faltas', r.avisos.join('|') === 'dia:1: 1 dia sem bruto (Ter 29/12)|sem:50: Semana passada incompleta (sem bruto: Sex 25/12)|pessoa:1: 2 pessoas com falta (Bruno Teste, Elisa Teste)' && r.selo === '1', r.avisos);
      await ir(page, 'log'); await page.click('#gjc-lado [data-vai="dia:1"]'); await calma(page);
      check('o toque no dia sem bruto leva ao campo dele', (await ler(page)).tab === 'semana' && await page.evaluate(() => document.activeElement.id) === 'bruto-1');
      await page.click('#gjc-lado [data-vai="pessoa:1"]'); await calma(page); check('a falta leva à pessoa', (await ler(page)).tab === 'funcs' && await page.evaluate(() => document.getElementById('fc-1').classList.contains('gjc-pisca')));
      await page.click('#gjc-lado [data-vai="sem:50"]'); await calma(page); check('a semana passada pergunta antes de sair da atual', (await ler(page)).sem === 51 && await page.evaluate(() => getComputedStyle(document.getElementById('avisoTrocaSemana')).display === 'flex'));
      await page.keyboard.press('/'); await page.keyboard.press('Control+k'); await calma(page); check('com a pergunta aberta, a busca não abre por baixo', await page.evaluate(() => !document.querySelector('#gjc-busca.open')));
      await page.click('.sem-ok'); await calma(page); r = await ler(page); check('pool que não será distribuído avisa com o valor retido', r.sem === 50 && r.avisos.some(z => /^pool: O pool não será distribuído \(fica retido: R\$/.test(z)) && !r.avisos.some(z => /^sem:/.test(z)), r.avisos);
      await page.evaluate(() => voltarSemanaAtual());
      await page.keyboard.press('/'); await page.keyboard.type('conceicao'); await page.keyboard.press('Enter'); await calma(page);
      check('/ acha a pessoa sem acento e leva à linha dela', (await ler(page)).tab === 'funcs' && await page.evaluate(() => { const q = document.getElementById('fc-12').getBoundingClientRect(); return document.getElementById('fc-12').classList.contains('gjc-pisca') && q.top > 60 && q.bottom < innerHeight; }));
      await page.keyboard.press('Control+k'); await page.keyboard.type('audit'); await page.keyboard.press('Enter'); await calma(page); check('e acha a aba', (await ler(page)).tab === 'auditoria');
      await page.keyboard.press('Control+k'); await page.keyboard.press('Escape'); check('Esc fecha a busca', await page.evaluate(() => !document.querySelector('#gjc-busca.open')));
      const imp = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const t = document.documentElement.getAttribute('data-tema'); dispatchEvent(new Event('afterprint')); return t; });
      check('imprime no claro e volta', imp !== 'escuro' && (await ler(page)).tema === 'escuro', imp);
      check('nada disso grava', !gravou.length, gravou);
      await ir(page, 'semana'); x.falha = true; await page.fill('#bruto-4', '10'); await page.press('#bruto-4', 'Tab'); await page.waitForFunction(() => syncStatus === 'err', null, { timeout: 15000 }).catch(() => {}); await calma(page); r = await ler(page);
      check('sem internet: avisa que não salvou na nuvem, em primeiro', /^log: Não salvou na nuvem/.test(r.avisos[0]), r.avisos);
      await page.fill('#bruto-5', '77'); await page.setViewportSize({ width: 1000, height: 700 }); await calma(page); r = await ler(page); const v1 = await page.inputValue('#bruto-5');
      await page.setViewportSize({ width: 1366, height: 700 }); await calma(page);
      check('estreitar para 1000 px volta ao layout antigo, claro, e o digitado fica', !r.on && r.menu && !r.lado && !r.troca && r.tema === 'claro' && v1 === '77' && (await ler(page)).on && (await page.inputValue('#bruto-5')) === '77', [r, v1]);
      await page.click('#gjc-col [data-gjc-ir="antigo"]'); await calma(page); r = await ler(page);
      check('Antigo: menu lateral de volta, claro, e a escolha gravada', !r.on && r.menu && !r.lado && r.tema === 'claro' && await page.evaluate(() => localStorage.getItem('gn_gj_pc') === 'antigo'), r);
      await page.click('#sidebar-nav .gjc-voltar'); await calma(page); check('"Layout 2027" traz de volta', (await ler(page)).on && await page.evaluate(() => !localStorage.getItem('gn_gj_pc')));
      check('sem erro na tela', !erros.length, erros); await ctx.close();
    },
    async () => {   // ── loja fechada, permissões, semana vazia, escolha de loja, celular
      let x = await abrir({ fechada: true }), r = await ler(x.page);
      check('dia em que a loja fechou não é cobrado, nem na semana passada', !r.avisos.some(z => /bruto/.test(z)) && !r.selo, r.avisos); await x.ctx.close();
      x = await abrir({ cargo: 'caixa', abas: ['semana', 'log'] }); r = await ler(x.page);
      check('quem só tem Semana e Log: só isso na coluna, e nenhum número ou aviso de aba fechada', r.partes === 'home,semana,dados,buscar,guia,antigo' && r.nums.length === 2 && r.avisos.length === 2 && !r.avisos.some(z => /^(pessoa|pool|funcs)/.test(z)), r);
      await x.page.keyboard.press('/'); await x.page.keyboard.type('a'); let ach = await x.page.evaluate(() => [...document.querySelectorAll('#gjc-res span')].map(e => e.textContent).join());
      check('e a busca não mostra pessoa nem aba que não tem', /Caixa da semana/.test(ach) && !/Exemplo|Pool|Auditoria|Resumo/.test(ach), ach); await x.ctx.close();
      const vazia = JSON.parse(JSON.stringify(ALL)); vazia[51].funcs = vazia[51].funcs.map(f => ({ ...f, nome: '' })); x = await abrir({ all: vazia }); await ir(x.page, 'funcs'); r = await ler(x.page);
      check('semana sem equipe avisa em vermelho e mostra o botão de trazer os nomes', /^funcs: Semana sem nenhum funcionário \(a S52 tem a equipe\)/.test(r.avisos[0]) && await x.page.evaluate(() => /Trazer os 14 nomes/.test(document.getElementById('content').textContent)), r.avisos); await x.ctx.close();
      x = await abrir({ loja: 'GERAL' }); r = await x.page.evaluate(() => [document.body.classList.contains('gjc-on'), !!document.querySelector('#gjc-col'), getComputedStyle(document.getElementById('seletor-loja')).display]);
      check('na escolha de loja a central não entra', !r[0] && !r[1] && r[2] === 'flex', r);
      await x.page.evaluate(() => { localStorage.setItem('gn_BANGU_usuario', '"Teste"'); selecionarLoja('BANGU', 'Bangu'); }); await x.page.waitForTimeout(500); r = await ler(x.page);
      check('e entra quando a loja abre, com o nome dela', r.on && r.col && await x.page.evaluate(() => document.getElementById('sel-h-loja').textContent === 'Bangu'), r); check('sem erro na tela', !x.erros.length, x.erros); await x.ctx.close();
      x = await abrir({ w: 390, h: 800 }); r = await ler(x.page); check('celular: igual a antes e claro', !r.on && !r.col && !r.lado && !r.troca && !r.dias && r.tema === 'claro' && await x.page.evaluate(() => !document.querySelector('.gjc-voltar')), r); await x.ctx.close();
      x = await abrir({ w: 1099 }); r = await ler(x.page); check('1099 px: layout antigo, claro', !r.on && r.menu && !r.dias && r.tema === 'claro', r); await x.ctx.close();
    },
    ...[['escuro', undefined, 1366], ['claro', 'claro', 1366], ['escuro', undefined, 1100], ['claro', 'claro', 1100], ['claro', 'claro', 1920], ['escuro', undefined, 1920]].map(([nome, tema, w]) => async () => {
      const { ctx, page, erros } = await abrir({ tema, w });
      let r = await ler(page);
      if (w === 1366) check(`abre no ${nome}` + (tema ? ', a escolha do aparelho' : ' sem gravar escolha'), r.tema === nome && (await page.evaluate(() => localStorage.getItem('gn_tema'))) === (tema || null), r.tema);
      const ruim = [], vaza = [], sobre = [];
      await page.evaluate(() => { const f = state.allData[51].funcs; f[9].dias[1] = 'MEIO TURNO'; f[9].turnos[1] = 'NOITE'; f[10].dias = ['ATESTADO', 'SUSPENSÃO', 'NÃO TRABALHADO', 'HORISTA', 'JOVEM APRENDIZ', 'BANCO DE HORAS', 'JUSTIFICATIVA']; });
      for (const k of TODAS) {
        await ir(page, k);
        for (const abre of [false, true]) {
          if (abre) { if (!['funcs', 'guia', 'semana'].includes(k)) continue; await page.evaluate(k => { if (k === 'funcs') { [0, 1, 11, 12].forEach(i => { state.expanded[i] = true; }); render(); } if (k === 'semana') setSemIdx(50, true); document.querySelectorAll('#content details').forEach(d => { d.open = true; }); }, k); await calma(page); }
          const c = await page.evaluate(CONTRASTE), v = await page.evaluate(VAZA); if (c.length) ruim.push(k + ': ' + c.join(' | ')); if (v.length || (await ler(page)).rol > 0) vaza.push(k + ': ' + v.join(' | '));
          const s = await page.evaluate(SOBRE); if (s.length) sobre.push(k + (abre ? ' aberta' : '') + ': ' + s.join(' | '));
          if (abre && k === 'semana') await page.evaluate(() => voltarSemanaAtual());
        }
      }
      await page.evaluate(() => { setTab('semana'); setSemIdx(40); }); await calma(page); let c = await page.evaluate(CONTRASTE); if (c.length) ruim.push('pergunta: ' + c.join(' | ')); await page.evaluate(() => cancelarTrocaSemana());
      await page.keyboard.press('Control+k'); await calma(page); c = await page.evaluate(CONTRASTE); if (c.length) ruim.push('busca: ' + c.join(' | ')); await page.keyboard.press('Escape');
      check(`${nome}, ${w} px: nas 11 abas, na pergunta e na busca nada ilegível nem com letra menor que 12`, !ruim.length, ruim);
      check(`${nome}, ${w} px: nada vaza para o lado`, !vaza.length, vaza);
      check(`${nome}, ${w} px: nenhum bloco cortado nem em cima do outro`, !sobre.length, sobre);
      const alt = await page.evaluate(() => { const o = []; ['semana', 'funcs', 'whatsapp'].forEach(k => { setTab(k); o.push(document.querySelector('.header').offsetHeight); }); return o; });
      check(`${nome}, ${w} px: o topo cabe numa linha`, alt.every(h => h < 75), alt);
      if (w === 1366) {
        await ir(page, 'funcs'); await page.mouse.move(600, 400); await page.mouse.wheel(0, 500); await page.waitForTimeout(250);
        const p = await page.evaluate(() => [document.querySelector('.header').getBoundingClientRect().top, document.getElementById('gjc-dias').getBoundingClientRect().top, document.getElementById('content').scrollTop]);
        check(`${nome}: ao rolar, o topo e os dias da semana ficam à vista`, p[2] > 100 && Math.abs(p[0]) <= 1 && p[1] < 90, p);
        await page.evaluate(() => gnTema.aplicar(gnTema.atual() === 'escuro' ? 'claro' : 'escuro', true)); await calma(page);
        check(`${nome}: trocar o tema vale`, (await ler(page)).tema !== nome);
      }
      check(`${nome}, ${w} px: sem erro na tela`, !erros.length, erros); await ctx.close();
    }) ];
  await Promise.all([0, 1, 2].map(async () => { for (let p; (p = partes.shift());) await p(); }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
