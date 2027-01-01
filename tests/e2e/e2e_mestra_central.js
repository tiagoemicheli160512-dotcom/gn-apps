// Gorjetas Mestra no COMPUTADOR — central com avisos (layout 2027, gn-mestra-central.js).
// Pedido do Tiago (01/01/2027, "Vamos fazer todos"): o mesmo layout dos outros apps. Cobra:
//  - coluna, abas do topo e Buscar levam às MESMAS 9 abas de sempre, e acendem o botão certo;
//  - o conteúdo de cada aba é igual, letra por letra, ao do layout antigo (fora a linha dos dias); os 4 textos do WhatsApp também;
//  - não busca nada a mais nem grava; os números da direita são os da tela Rede de sempre;
//  - loja: os sete dias de cada pessoa na linha dela, alinhados ao título; a seta abre o resto;
//  - "Precisa de você": dia sem bruto não cobra loja fechada nem dia que não chegou, e o toque abre a loja;
//  - nada ilegível, vazando ou em cima do outro em 1100, 1366 e 1920 px, no claro e no escuro;
//  - Antigo e volta; celular e menos de 1100 px continuam como antes.
// Contraprova: com o arquivo do origin/main (ARQ_MESTRA) falha: não existe _msCentral. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const ARQ = process.env.ARQ_MESTRA || CAMINHOS.pub('gn-comissoes-mestra.html'), FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900)); };
const ABAS = ['consolidado', 'ranking', 'loja', 'frequencia', 'financeiro', 'resumo', 'alertas', 'whatsapp', 'auditoria'];
const PARTE = { consolidado: 'rede', ranking: 'lojas', loja: 'lojas', frequencia: 'equipe', financeiro: 'dinheiro', resumo: 'dinheiro', alertas: 'alertas', whatsapp: 'whatsapp', auditoria: 'auditoria' };
const P = Array(7).fill('PRESENTE'), NOMES = 'Ana Exemplo,Bruno Teste,Carla Modelo,Diego Exemplo,Francisco das Chagas Teste Oliveira,Elisa Teste,Fábio Modelo,Gabi Exemplo'.split(',');
const E = NOMES.map((nome, i) => ({ id: i, nome, setor: 'SALÃO', tipo: i === 5 ? 'HORISTA' : 'CLT / MENSALISTA', dias: i === 1 ? ['FALTA', 'FALTA', ...P.slice(2)] : i === 2 ? ['FOLGA', 'MEIO TURNO', 'FÉRIAS', 'ATESTADO', 'SUSPENSÃO', 'JUSTIFICATIVA', 'BANCO DE HORAS'] : i === 3 ? ['FALTA', ...P.slice(1)] : i === 5 ? Array(7).fill('HORISTA') : P.map((x, d) => d === i % 6 ? 'FOLGA' : x) }));
const s = (b, o) => Object.assign({ funcs: E, brutos: b, dist: 'SIM' }, o), L = ['BANGU', 'CAXIAS', 'SAO_GONCALO', 'NORTE', 'BOULEVARD', 'RANCHO', 'PEDREIRA', 'NOVA_AMERICA', 'ITAQUERA', 'GUARULHOS', 'MAGLIA'];
// Quinta 31/12/2026, semana 51 (28/12 a 03/01). Bangu sem a terça; Caxias sem segunda a quarta; o resto em dia.
const ad = l => { const v = 1500 - L.indexOf(l) * 90; return { 49: s(Array(7).fill(v)), 50: s(Array(7).fill(v * 1.1), { dist: 'NÃO', saidas: [{ valor: 50, motivo: 'Confraternização', data: '24/12/2026' }] }), 51: s(l === 'BANGU' ? [v, 0, v, 0, 0, 0, 0] : l === 'CAXIAS' ? Array(7).fill(0) : [v, v, v, 0, 0, 0, 0]) }; };
let browser;
async function abrir(o) {
  o = Object.assign({ w: 1366, h: 768, central: true }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, o.hora || '2026-12-31T11:20:00-03:00');
  const pediu = new Set(), gravou = [], erros = [];
  await ctx.route(/^https?:/, r => r.abort());
  await ctx.route('**/rest/v1/**', r => { const q = r.request(), u = decodeURIComponent(q.url()).split('/rest/v1/')[1]; const j = d => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
    if (!/GET|HEAD/.test(q.method()) && !/presenca|erros/.test(u)) gravou.push(q.method() + ' ' + u); pediu.add(u.split('?')[0]);
    if (/gn_usuarios_publico/.test(u)) return j([{ id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', ativo: true, permissoes: { master: true } }]);
    if (/^gn_comissoes\?/.test(u)) { const m = /loja=eq\.([A-Z_]+)/.exec(u); return j((m ? [m[1]] : L).map(l => ({ loja: l, rev: 1, all_data: ad(l), updated_at: '2026-12-31T10:00:00Z' }))); }
    if (/gn_comissoes_auditoria/.test(u)) return j([0, 1, 2].map(i => ({ id: i, loja: 'BANGU', usuario: 'Carla Modelo', acao: 'EXCLUIR_FUNCIONARIO', detalhes: { nome: 'Zeca Teste', semana: 'S51', motivo: 'saiu' }, criado_em: '2026-12-2' + i + 'T14:00:00Z' })));
    if (/gn_lojas_fechadas/.test(u)) return j(o.fechada ? [{ data: '2026-12-29', loja_slug: '*' }] : []);
    if (/^gn_caixa_fechamento\?data=in/.test(u)) return j(['PEDREIRA', 'BANGU'].map(loja => ({ loja, data: '2026-12-30', status: 'FECHADO' })));
    if (/^checklist_diario\?data_operacao=in/.test(u)) return j(['Bangu', 'Caxias', 'São Gonçalo'].map(loja => ({ loja, data_operacao: '2026-12-29', venda_salao: 21000, venda_delivery: 900 })));
    return j([]); });
  await ctx.addInitScript(o => { try { localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', ts: Date.now(), permissoes: { master: true } }));
    if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); if (o.central) localStorage.setItem('gn_ms_pc', 'novo'); } if (o.tema) localStorage.setItem('gn_tema', o.tema); } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso,[id^="gn-"][id$="-bloqueio"],#gn-cracha-aviso,#gn-cracha-senha{display:none!important}*{transition:none!important;animation:none!important}'; document.head.appendChild(s); }); }, o);
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + ARQ);
  try { await page.waitForFunction(() => { try { return !!window._msCentral && document.getElementById('app').style.display !== 'none' && !!allDataPorLoja.GUARULHOS && /✓/.test(document.getElementById('sync-txt').textContent); } catch (e) { return false; } }, null, { timeout: 15000 }); }
  catch (e) { console.log('FALHOU: a Mestra não carregou (ou falta a central do computador)\n\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); }
  await page.waitForTimeout(300); return { ctx, page, pediu, gravou, erros };
}
const calma = p => p.waitForTimeout(130);
const ir = async (p, k) => { await p.evaluate(k => { setTab(k); document.getElementById('content').scrollTop = 0; }, k); await calma(p); };
const ler = p => p.evaluate(() => { const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, l = q => [...document.querySelectorAll(q)], $ = i => document.getElementById(i);
  return { tab: state.tab, on: document.body.classList.contains('gjc-on'), menu: vis($('sidebar-nav')), col: vis($('gjc-col')), lado: vis($('gjc-lado')), troca: vis($('gjc-sem')), fila: vis($('loja-bar')), tit: ($('gjc-tit') || {}).textContent, partes: l('#gjc-col button').map(b => b.dataset.gjcIr).join(),
    ativa: (document.querySelector('#gjc-col button.on') || { dataset: {} }).dataset.gjcIr, abas: l('#gjc-abas button').map(b => b.dataset.aba).join(), aberta: (document.querySelector('#gjc-abas button.on') || { dataset: {} }).dataset.aba, avisos: l('#gjc-lado .fa b').map(b => b.firstChild.textContent + ' (' + b.querySelector('small').textContent + ')'),
    nums: [($('gjc-lado') && document.querySelector('#gjc-lado .g') || {}).textContent].concat(l('#gjc-lado .li b').map(b => b.textContent)), loja: state.lojaAtiva, tema: document.documentElement.getAttribute('data-tema') || 'claro', rol: document.documentElement.scrollWidth - innerWidth }; });
const conteudo = p => p.evaluate(() => { const c = document.getElementById('content').cloneNode(true), d = c.querySelector('#msc-dias'); if (d) d.remove(); return c.innerHTML; });
// O que passa da coluna do meio, letra miúda, e blocos irmãos um em cima do outro.
const VAZA = () => { const lim = innerWidth - document.getElementById('gjc-lado').offsetWidth, out = [];
  document.querySelectorAll('#app *,#gjc-lado *,#gjc-col *').forEach(e => { const q = e.getBoundingClientRect(); if (!q.width || !q.height || !e.checkVisibility()) return; const t = [...e.childNodes].some(n => n.nodeType === 3 && /[\wÀ-ú]/.test(n.textContent));
    if (t && parseFloat(getComputedStyle(e).fontSize) < 12) out.push('letra ' + getComputedStyle(e).fontSize + ' ' + e.textContent.trim().slice(0, 24));
    if (q.right > (e.closest('#gjc-lado') ? innerWidth : lim) + 1) { let x = e.parentElement, rola = false; while (x && x !== document.body) { if (/auto|scroll|hidden/.test(getComputedStyle(x).overflowX) && x.id !== 'content' && x.id !== 'app') rola = true; x = x.parentElement; } if (!rola) out.push('vaza ' + e.tagName + '.' + e.className); } });
  const l = [...document.querySelectorAll('#app > .header > *,#content > .pad > *,#content .fc .dia-c,#content .fc-hdr > *,#msc-dias > *,#content .cons-card,#content .wha-card > *,#content .alert > *')].filter(e => e.checkVisibility() && e.getBoundingClientRect().width), c = l.map(e => e.getBoundingClientRect());
  l.forEach((a, i) => l.forEach((b, j) => { if (j <= i || a.contains(b) || b.contains(a)) return; const p = c[i], q = c[j]; if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push((a.id || a.className || a.tagName) + ' x ' + (b.id || b.className || b.tagName) + ' ' + b.textContent.trim().slice(0, 20)); }));
  return [...new Set(out)].slice(0, 6); };

(async () => {
  browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const partes = [
    async () => {
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]); let r = await ler(n.page), v = await ler(a.page);
      check('1366 px: entram a coluna, a semana no topo e a direita; o menu lateral sai', r.on && r.col && r.lado && r.troca && !r.menu && !r.fila && r.tit === 'Rede', r);
      check('antigo: menu lateral de sempre, sem nada da central, no claro', !v.on && v.menu && !v.col && !v.lado && !v.troca && v.fila && v.tema === 'claro', v);
      check('partes na ordem', r.partes === 'home,rede,lojas,equipe,dinheiro,alertas,whatsapp,auditoria,buscar,antigo', r.partes);
      const kpi = await a.page.evaluate(() => { let b = 0, base = 0, c = 0, p = 0; LOJAS_LIST.forEach(([k]) => { const w = getWDLoja(k, state.semIdx), x = calcSemana(w, getSaldoAntesLoja(k, state.semIdx)); b += w.brutos.reduce((s, v) => s + (+v || 0), 0); base += x.baseTotal; c += x.funcCalc.reduce((s, f) => s + f.liquido, 0); p += x.poolRateio; }); return [b, base, c, p].map(fmtBRL); });
      check('os números da direita são os da conta do app', r.nums.join() === kpi.join(), [r.nums, kpi]);
      const fila = await n.page.evaluate(() => TABS_MESTRA.map(t => t.id).join()); check('o app tem as mesmas 9 abas que a central conhece', fila === ABAS.join(), fila);
      const mal = [], dif = [];
      for (const k of ABAS) { await n.page.click(`#gjc-col [data-gjc-ir="${PARTE[k]}"]`); await calma(n.page); if ((await ler(n.page)).abas) { await n.page.click(`#gjc-abas [data-aba="${k}"]`); await calma(n.page); } await ir(a.page, k); r = await ler(n.page);
        if (r.tab !== k || r.ativa !== PARTE[k] || (r.abas && r.aberta !== k) || !r.tit || r.troca !== ['consolidado', 'ranking', 'loja', 'frequencia', 'whatsapp'].includes(k) || r.fila !== (k === 'loja')) mal.push([k, r]);
        let x, y; for (let t = 0; t < 5; t++) { x = await conteudo(n.page); y = await conteudo(a.page); if (x === y) break; await n.page.waitForTimeout(300); } if (x !== y) { let i = 0; while (x[i] === y[i]) i++; dif.push(k + ': ' + x.slice(Math.max(0, i - 40), i + 80) + ' || ' + y.slice(i, i + 80)); } }
      check('clicando, cada aba abre e acende o botão certo; semana e fila de lojas só onde valem', !mal.length, mal); check('o conteúdo das 9 é igual, letra por letra, ao do layout antigo', !dif.length, dif);
      const z = await Promise.all([n, a].map(x => x.page.evaluate(() => { setTab('whatsapp'); return ['consolidado', 'loja', 'ranking', 'alertas'].map(t => { setWhaTipo(t); return getTextoWppMestra(); }); }))); check('os 4 textos do WhatsApp são iguais', z[0].join() === z[1].join() && z[0].join().length > 400, z[0].join().length);
      await n.page.evaluate(() => setWhaTipo('loja')); await calma(n.page); check('WhatsApp de uma loja: a fila de lojas aparece para escolher', (await ler(n.page)).fila);
      check('não busca nada a mais nem grava, nenhum erro', [...n.pediu].sort().join() === [...a.pediu].sort().join() && !n.gravou.length && !n.erros.length && !a.erros.length, [[...n.pediu], [...a.pediu], n.gravou, n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {
      const { ctx, page, erros } = await abrir(); let r = await ler(page);
      check('"Precisa de você": só os dias que já passaram, quem deve mais primeiro', /^Caxias: 3 dias sem bruto \(.*28\/12.*29\/12.*30\/12\)$/.test(r.avisos[0]) && /^Bangu: 1 dia sem bruto \(.*29\/12\)$/.test(r.avisos[1]), r.avisos);
      await page.locator('#gjc-lado .fa', { hasText: 'Caxias:' }).click(); await calma(page); r = await ler(page); check('o toque no aviso abre a loja', r.tab === 'loja' && r.loja === 'CAXIAS' && r.tit === 'Caxias' && r.fila, r);
      const g = await page.evaluate(() => { const f = [...document.querySelectorAll('#content .fc')], t = [...document.querySelectorAll('#msc-dias > span')].slice(1, 8).map(e => e.getBoundingClientRect()); return { uma: f.every(e => e.offsetHeight <= 56), al: f.every(e => [...e.querySelectorAll('.dia-c')].every((d, i) => { const q = d.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - t[i].left - t[i].width / 2) < 3; })), res: f.every(e => !e.querySelector('.fc-res').offsetHeight), n: f.length }; });
      check('cada pessoa numa linha, com os sete dias embaixo do título', g.uma && g.al && g.res && g.n === 8, g);
      await page.locator('#content .fc-arr').first().click(); await calma(page); check('a seta abre cota, rateio, ADM e líquido, e a linha dos dias continua uma só', await page.evaluate(() => document.querySelector('#content .fc .fc-res').offsetHeight > 30 && document.querySelectorAll('#msc-dias').length === 1));
      await page.click('#gjc-sem [data-passo="-1"]'); await page.waitForTimeout(300); check('a semana anterior pelo topo', await page.evaluate(() => state.semIdx === 50 && document.querySelector('#gjc-sem select').value === '50' && /^S\d+ · 21\/12/.test(document.querySelector('#gjc-sem select').selectedOptions[0].text)), await page.evaluate(() => [state.semIdx, document.querySelector('#gjc-sem select').selectedOptions[0].text]));
      await page.keyboard.press('/'); await page.keyboard.type('chagas'); await page.keyboard.press('Enter'); await calma(page); r = await ler(page); check('Buscar acha a pessoa e abre a loja dela', r.tab === 'loja' && r.loja === 'BANGU' && await page.evaluate(() => /Chagas/.test((document.querySelector('.gjc-pisca') || {}).textContent || '')), r);
      await page.keyboard.press('Control+k'); await page.keyboard.type('mes'); await page.keyboard.press('Escape'); check('Esc fecha a busca sem sair da aba', (await ler(page)).tab === 'loja' && await page.evaluate(() => !document.querySelector('.gjc-busca.open')));
      check('escuro na central sem gravar escolha', r.tema === 'escuro' && await page.evaluate(() => !localStorage.getItem('gn_tema')));
      await page.click('#gjc-col [data-gjc-ir=antigo]'); await calma(page); r = await ler(page); check('Antigo: menu lateral de volta, claro, e a escolha gravada', !r.on && r.menu && !r.lado && r.tema === 'claro' && await page.evaluate(() => localStorage.getItem('gn_ms_pc') === 'antigo' && !document.getElementById('msc-dias')), r);
      await page.click('#sidebar-nav .gjc-voltar'); await calma(page); check('"Layout 2027" traz de volta', (await ler(page)).on); check('sem erro', !erros.length, erros); await ctx.close();
      const f = await abrir({ fechada: true }); await f.page.waitForTimeout(300); await f.page.evaluate(() => render()); await calma(f.page); r = await ler(f.page); check('dia em que a loja fechou não é cobrado', /^Caxias: 2 dias/.test(r.avisos[0]) && r.avisos.some(x => /caixas sem fechar/.test(x)) && !r.avisos.some(x => /Bangu/.test(x)), r.avisos); await f.ctx.close();
    },
    ...[[1100, 700], [1366, 768], [1920, 1080]].map(([w, h]) => async () => { const ruim = [], fraco = [];
      const { ctx, page, erros } = await abrir({ w, h, hora: w === 1366 ? '2027-01-05T11:20:00-03:00' : '' });   // em 2027 entra a fila de anos
      for (const k of ABAS) { await ir(page, k); await page.waitForTimeout(200); if (k === 'loja') await page.evaluate(() => toggleExpand('BANGU_0')); if (k === 'frequencia') await page.evaluate(() => toggleExpand('fq_BANGU')); await calma(page); const v = await page.evaluate(VAZA); if (v.length) ruim.push([k, v]);
        if (FOTOS) await page.screenshot({ path: `${FOTOS}/msc-${k}-${w}.png` });
        for (const t of ['escuro', 'claro']) { await page.evaluate(t => gnTema.aplicar(t), t); const m = (await page.evaluate(MEDIDOR)).filter(x => /[\p{L}\p{N}]/u.test(x.txt)); if (m.length) fraco.push([k, t, m.slice(0, 4).map(x => [x.txt, x.cor, x.fundo, x.r])]); } await page.evaluate(() => gnTema.aplicar('escuro')); }
      check(w + ' px: nas 9 abas nada vaza, encosta ou fica miúdo', !ruim.length, ruim); check(w + ' px: nada ilegível, no escuro e no claro', !fraco.length, fraco); check(w + ' px: sem rolagem para o lado nem erro', (await ler(page)).rol <= 0 && !erros.length, erros); await ctx.close(); }),
    async () => { const t = await abrir({ w: 1000 }), c = await abrir({ w: 390, h: 844 }); check('com 1000 px fica o menu lateral de antes', (r => !r.on && r.menu && !r.col && r.tema === 'claro')(await ler(t.page)), await ler(t.page)); check('no celular nada da central', (r => !r.on && !r.col && !r.lado && !r.menu)(await ler(c.page))); await t.ctx.close(); await c.ctx.close(); },
  ];
  const so = process.argv[2]; const l = so ? [partes[+so]] : partes;
  await Promise.all([0, 1, 2].map(async () => { while (l.length) await l.shift()(); }));
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
