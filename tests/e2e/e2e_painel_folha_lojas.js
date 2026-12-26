// Painel › Abas com uma linha por loja: tocar na loja abre o detalhe por cima, com voltar.
// "Os botões que ao clicar abre a informação, pode fazer igual fizemos no da home das lojas em
//  números (…) Queria fazer em todos do app. Que forem possíveis." (25/12/2026)
//
// As 9 listas: Bloqueios, Divergências, Nota, Ocorrências, Utensílios, Sem 10%, Cancelamentos,
// Transferências e Avarias. Em cada uma, nos dois tamanhos de celular: abre por cima com o
// detalhe da loja certa, ‹ › seguem a ordem da lista, redesenho não fecha, ✕ e voltar do
// celular fecham e tudo volta ao lugar (a lista fica com o MESMO texto de antes). "Abrir
// todas", computador e gn_painel_folha = 'antigo' continuam abrindo no lugar.
// Contraprova: no origin/main nenhuma lista abre folha.
const CAMINHOS = require('../_env');
const path = require('path');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(JSON.stringify(extra)).slice(0, 500) : '')); c ? ok++ : falhou++; };

// aba, linha, cabeçalho que se toca, detalhe, texto que só o detalhe da loja tem
const LISTAS = [
  { nome: 'Bloqueios', aba: 'bloqueios', row: '.bloq-loja', cab: ':scope > div', det: '.bloq-tipos', tem: /Vendidos|vendidos/, sub: /casos/ },
  { nome: 'Divergências', aba: 'diverg', row: '.div-loja', cab: ':scope > div', det: '.div-casos', tem: /Conferido por/, sub: /pendente/ },
  { nome: 'Nota', aba: 'nota', row: '.nota-loja', cab: ':scope > div', det: '.nota-itens', tem: /Bloqueios na semana/, sub: /^nota \d+/ },
  { nome: 'Ocorrências', aba: 'ocorr', row: '.ocor-loja', cab: ':scope > div', det: '.ocor-det', tem: /falt[\s\S]*Pessoa A da/i, sub: /por pessoa$/ },
  { nome: 'Utensílios', aba: 'utensent', row: '.utensest-loja', cab: ':scope > div', det: '.utensest-pecas', tem: /Garfo/, sub: /\d+ unidades/ },
  { nome: 'Sem 10%', aba: 'sem10', row: '.pl-loja[data-painel="sem10"]', cab: '.pl-cab', det: '.pl-notas', tem: /Mesa 1/, sub: /R\$.*notas/ },
  { nome: 'Cancelamentos', aba: 'cancel', row: '.pl-loja[data-painel="cancel"]', cab: '.pl-cab', det: '.pl-notas', tem: /motivo canc/, sub: /R\$.*notas/ },
  { nome: 'Transferências', aba: 'cancel', row: '.pl-loja[data-painel="transf"]', cab: '.pl-cab', det: '.pl-notas', tem: /motivo transf/, sub: /transf\./ },
  { nome: 'Avarias', aba: 'avarias', row: '.pl-loja[data-painel="avarias"]', cab: '.pl-cab', det: '.pl-notas', tem: /PICANHA/, sub: /R\$.*itens/ },
];

async function abrirPainel(browser, tela, chaves) {
  const ctx = await browser.newContext({ viewport: { width: tela.width, height: tela.height }, isMobile: !!tela.toque, hasTouch: !!tela.toque, timezoneId: 'America/Sao_Paulo', deviceScaleFactor: FOTOS ? 2 : 1 });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-25T18:00:00-03:00');
  await ctx.addInitScript(ch => { try { Object.keys(ch).forEach(k => localStorage.setItem(k, ch[k])); } catch (e) {} },
    Object.assign({ gn_painel_modo: 'abas', gn_painel_aba: 'abas', gn_painel_idx: 'novo', gn_painel_folha: 'novo' }, chaves || {}));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashTab', '_telasSobrepostas', '_plAbertas', 'NOTA_REGRAS'], ['renderDashboard', '_setDashTab', '_plToggle', '_bloqToggle', '_notaCalcular']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  await page.evaluate(() => {
    session = { id: 1, nome: 'Dono', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    ['login-screen', 'login'].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = 'none'; });
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    const K = ['BANGU', 'CAXIAS', 'PEDREIRA'], N = k => LOJA_DISPLAY[k] || k, seq = n => Array.from({ length: n }, (_, i) => i);
    _dashFat = {}; _dashFatPrev = {}; _dashPer = 'sem'; _dashManut = {}; _dashManutParada = {};
    const linhasBloq = K.flatMap((k, j) => seq(6 - j).map(i => ({ loja: k, tipo: ['vendidos', 'carnes', 'caixa'][i % 3], dia: '2026-12-2' + (1 + (i % 4)), hard: false, primeiro_em: '2026-12-2' + (1 + (i % 4)) + 'T12:00:00Z', resolvido_em: '2026-12-2' + (1 + (i % 4)) + 'T1' + (3 + j) + ':00:00Z' })));
    window.gnFetchJson = async (u, h, nome, fb) => nome === 'bloqueios:registro' ? JSON.parse(JSON.stringify(linhasBloq)) : (fb === undefined ? [] : fb);
    const pend = (k, n) => seq(n).map(i => ({ id: k + i, data: '2026-12-0' + (1 + i % 9), turno: 'DIA', dias: 20 - i, por: 'Conferente ' + N(k), em: '2026-12-10T12:00:00Z', soma: 10, itens: [{ label: 'Cartão', dif: -10 }] }));
    _divDados = { em: Date.now(), dados: [] }; _loadDiverg = window._loadDiverg ? async () => {} : undefined;
    _divRanking = () => K.map((k, j) => { const p = pend(k, 30 - j * 10); return { k, nome: N(k), pend: p, pend7: p.length, soma: 10 * p.length, antiga: p[0], ult7: 0, ident: 1 }; });
    const rk = _notaCalcular({ hoje: '2026-12-25', bloqRows: K.flatMap((k, j) => seq(3 - j).map(() => ({ loja: k }))), divRk: [], manutParada: {}, nfSemana: { rec: {}, nf: {} }, emprest: [] });
    _notaDados = { em: Date.now(), ok: true, hoje: '2026-12-25', seg: '2026-12-21', rk }; _loadNota = async () => {};
    const ocor = K.map((k, j) => ({ k, nome: N(k), n: { FALTA: 3 - j, ADVERTENCIA: 0, 'SUSPENSÃO': 0, ATESTADO: 1 }, total: 3 - j, equipe: 20, indice: .1, pos: j + 1, escala: { semanas: 1, semRegistro: 0 }, pessoas: ['A', 'B'].map(p => ({ nome: 'Pessoa ' + p + ' da ' + N(k), setor: 'Salão', FALTA: 1, ADVERTENCIA: 0, 'SUSPENSÃO': 0, ATESTADO: 0 })) }));
    _dashComissoesAll = _dashComissoesAll || [];
    _ocorDados = () => ({ range: _dashRangeOf(_dashOff()), lojas: ocor, tot: { FALTA: 6, ADVERTENCIA: 0, 'SUSPENSÃO': 0, ATESTADO: 3 }, idx: { n: 3, ordem: ocor, redeIndice: .1 } });
    const saldos = {}; K.forEach((k, j) => { saldos[k] = {}; ['Garfo', 'Faca', 'Copo'].forEach((p, i) => { saldos[k]['c' + i] = { nome: p + ' ' + N(k), qtd: 10 * (j + 1) + i, contado_em: '2026-12-2' + j + 'T12:00:00Z' }; }); });
    _utensEntPainel = { lojas: K, entradas: [], saldos, quebrasRows: null }; _loadUtensEntradasPainel = async () => {};
    const s10 = K.map((k, j) => { const itens = seq(40 - j * 10).map(i => ({ data: '2026-12-22', mesa: String(i), garcom: 'Garçom ' + N(k), valor: 100 })); return { k, nome: N(k), itens, valor: itens.length * 100, dez: itens.length * 10, suspeitas: 0, semTotalDia: 0 }; });
    _dashSem10Per = {}; _sem10MacroDados = () => ({ lojas: s10, valor: 9000, dez: 900, qtd: 90, suspeitas: 0, semTotalDia: 0, nLojas: 11, semNota: [] }); _sem10SemNadaHtml = () => '';
    const cn = K.map((k, j) => ({ k, nome: N(k), valor: 500, semFoto: 0, itens: seq(20 - j).map(i => ({ data: '2026-12-22', valor: 50, motivo: 'motivo canc ' + N(k) + ' ' + i, motivo_categoria: 'Cliente desistiu', autor: 'Gerente', foto: null })) }));
    const tr = K.map((k, j) => ({ k, nome: N(k), semFoto: 0, itens: seq(12 - j).map(i => ({ data: '2026-12-22', origem: i, destino: i + 1, motivo: 'motivo transf ' + N(k) + ' ' + i, autor: 'Gerente', foto: null })) }));
    _dashCancelPer = {}; _dashTransfPer = {}; _cancelMacroDados = () => ({ lojas: cn, valor: 1500, qtd: 57, semFoto: 0, nLojas: 11, semCancel: [] }); _transfMacroDados = () => ({ lojas: tr, qtd: 33, nLojas: 11, semTransf: [] });
    _cancelPorCategoriaHtml = () => ''; _cancelSemNadaHtml = () => ''; _transfSemNadaHtml = () => '';
    _dashLojasAll = K.map((k, j) => ({ loja: k, all_data: { avariasAll: { [k]: seq(8 - j).map(i => ({ id: k + i, ts: '2026-12-22T15:00:00Z', insumo: 'PICANHA ' + N(k) + ' ' + i, qtd: 1, valorTotal: 10, status: 'finalizado', registrado_por: 'Estoque' })) } } }));
    try { renderModules(session, true); } catch (e) {}
    renderDashboard();
  });
  const irAba = async L => { await page.evaluate(a => _setDashTab(a), L.aba); await page.waitForFunction(r => document.querySelectorAll('#dash-section ' + r).length >= 3, L.row, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(40); };
  const est = L => page.evaluate(L => {
    const f = document.getElementById('pt-folha'), rows = [...document.querySelectorAll('#dash-section ' + L.row)], vis = e => !!e && e.getClientRects().length > 0;
    const o = { y: scrollY, lojas: rows.map(r => r.dataset.loja), noLugar: rows.filter(r => vis(r.querySelector(L.det))).map(r => r.dataset.loja), txt: rows.map(r => r.textContent.replace(/\s+/g, ' ')).join('|'),
      larga: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, aberta: vis(f), lugar: document.querySelectorAll('.pt-lugar').length };
    if (!o.aberta) return o;
    const fl = f.querySelector('.fl').getBoundingClientRect(), g = f.querySelector('.gav'), b = [...f.querySelectorAll('.cab button')], p = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && !!e.closest('#pt-folha'); };
    return Object.assign(o, { tit: f.querySelector('.tit b').textContent, sub: f.querySelector('.tit small').textContent, corpo: g.innerText.replace(/\s+/g, ' '), n: g.children.length, top: g.scrollTop, gLarga: g.scrollWidth > g.clientWidth + 1,
      dentro: fl.top >= 0 && fl.bottom <= innerHeight + 1, frente: p(innerWidth / 2, fl.top + 30) && p(innerWidth / 2, innerHeight - 12), setas: b.slice(0, 2).map(x => x.disabled).join() });
  }, { row: L.row, det: L.det });
  const nome = k => page.evaluate(k => LOJA_DISPLAY[k] || k, k);
  const tocar = async (L, i) => { await page.evaluate(({ L, i }) => { const r = document.querySelectorAll('#dash-section ' + L.row)[i]; r.scrollIntoView({ block: 'center' }); }, { L: { row: L.row }, i });
    await page.locator('#dash-section ' + L.row).nth(i).locator(L.cab === '.pl-cab' ? '.pl-cab' : 'xpath=./div[1]').click(); await page.waitForTimeout(50); };
  const fechou = () => page.waitForFunction(() => { const f = document.getElementById('pt-folha'); return !gnPainelFolha.aberta() && !f.getClientRects().length; }, null, { timeout: 3000 }).then(() => true, () => false);
  return { ctx, page, erros, irAba, est, tocar, fechou, nome };
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const tela of [{ nome: '390', width: 390, height: 844, toque: true }, { nome: '320', width: 320, height: 600, toque: true }]) {
    const { ctx, page, erros, irAba, est, tocar, fechou, nome } = await abrirPainel(browser, tela);
    for (const L of LISTAS) {
      const T = tela.nome + ' ' + L.nome + ': ';
      await irAba(L);
      const e0 = await est(L);
      if (e0.lojas.length < 3) { check(T + 'a lista tem as lojas', false, [e0.lojas, await page.evaluate(() => document.querySelector('#dash-section .dash-wrap').innerText.slice(-300)), erros]); continue; }
      await tocar(L, 0);
      let e = await est(L); const loja = await nome(e0.lojas[0]), y0 = e.y;
      if (!e.aberta) { check(T + 'tocar na loja abre por cima', false, e.noLugar); await tocar(L, 0); continue; }
      check(T + 'abre por cima, na tela e na frente, sem abrir no lugar', e.dentro && e.frente && !e.noLugar.length && !e.larga && !e.gLarga, e);
      check(T + 'loja certa no título, com o resumo e o detalhe dela', e.tit === loja && L.sub.test(e.sub) && L.tem.test(e.corpo) && e.n === 1, [e.tit, e.sub, e.corpo.slice(0, 160)]);
      if (FOTOS && tela.width === 390) { await page.waitForTimeout(200); await page.screenshot({ path: path.join(FOTOS, 'L-' + L.nome.replace(/\W/g, '') + '.png') }); }
      const red = await page.evaluate(async () => { const g = document.querySelector('#pt-folha .gav'); g.scrollTop = 60; const t = g.scrollTop; renderDashboard(); await new Promise(r => setTimeout(r, 20)); renderDashboard(); await new Promise(r => setTimeout(r, 20)); return { t, d: g.scrollTop }; });
      e = await est(L);
      check(T + 'redesenho do Painel não fecha, não duplica e não perde a rolagem', e.aberta && e.n === 1 && Math.abs(red.t - red.d) <= 1 && L.tem.test(e.corpo), [red, e.n]);
      await page.click('#pt-folha [aria-label="Próxima linha"]'); await page.waitForTimeout(40);
      e = await est(L); const loja2 = await nome(e0.lojas[1]);
      check(T + '› vai para a loja seguinte da lista, só ela, do começo', e.tit === loja2 && e.n === 1 && e.top === 0 && !e.noLugar.length && e.setas === 'false,' + (e0.lojas.length === 2) && (L.det !== '.pl-notas' || e.corpo.includes(loja2)), [e.tit, e.setas, e.noLugar]);
      await page.goBack().catch(() => {});
      const fc = await fechou(); await page.waitForTimeout(220); e = await est(L);
      check(T + 'voltar do celular fecha: a lista está igual, no mesmo ponto, com tudo no lugar', fc && e.txt === e0.txt && !e.noLugar.length && !e.lugar && Math.abs(e.y - y0) <= 2, { y0, y: e.y, lugar: e.lugar, igual: e.txt === e0.txt, no: e.noLugar });
      await tocar(L, 2); await page.click('#pt-folha [aria-label="Fechar"]');
      check(T + '✕ fecha', await fechou()); await page.waitForTimeout(200);
    }
    // Abrir todas: no lugar, como antes; o toque numa loja aberta fecha no lugar.
    const S = LISTAS[5], C = LISTAS[6]; await irAba(S);
    const todas = p => page.locator(`.pl-todas[data-painel="${p}"]`).click();
    await todas('sem10'); let e = await est(S);
    check(tela.nome + ' "Abrir todas" abre as 3 no lugar, sem folha', e.noLugar.length === 3 && !e.aberta, e.noLugar);
    await tocar(S, 1); e = await est(S);
    check(tela.nome + ' … e tocar numa aberta fecha ela no lugar', e.noLugar.length === 2 && !e.aberta, e.noLugar);
    await page.locator('.sem10-rank-linha').first().click(); await page.waitForTimeout(60); e = await est(S);
    check(tela.nome + ' tocar no ranking abre a loja por cima', e.aberta && e.n === 1, e.tit);
    await page.goBack().catch(() => {}); await fechou(); await page.waitForTimeout(220); e = await est(S);
    check(tela.nome + ' … e ao voltar, o que estava aberto no lugar continua', e.noLugar.length === 2, e.noLugar);
    await page.evaluate(() => _plAbrirTodas('sem10', false));
    // Acompanhamento e lista na mesma folha, um depois do outro.
    await irAba(C); await tocar(C, 0); await page.goBack().catch(() => {}); await fechou();
    check(tela.nome + ' nenhum erro de JavaScript', erros.length === 0, erros);
    await ctx.close();
  }
  for (const c of [{ nome: 'computador', width: 1280, height: 900 }, { nome: "'antigo'", width: 390, height: 844, toque: true, ch: { gn_painel_folha: 'antigo' } }]) {
    const { ctx, irAba, est, tocar, erros } = await abrirPainel(browser, c, c.ch), ruim = [];
    for (const L of LISTAS) { await irAba(L); await tocar(L, 0); const a = await est(L); await tocar(L, 0); const b = await est(L); if (a.noLugar.length !== 1 || a.aberta || b.noLugar.length) ruim.push([L.nome, a.noLugar, b.noLugar]); }
    check(c.nome + ': as 9 listas abrem e fecham no lugar, como antes', !ruim.length && !erros.length, [ruim, erros]);
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
