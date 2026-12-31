// Painel de Gestão no COMPUTADOR — CENTRAL COM AVISOS (layout 2027, gn-painel-central.js).
// Pedido do Tiago (31/12/2026): entre 3 prévias para o computador, escolheu a "Central com avisos". Cobra:
//  - tela de 1100 px ou mais, Painel aberto: coluna de botões, 4 números lado a lado, dia a dia aberto, lojas em
//    cartões (5 por linha; 4 abaixo de 1280 px) e, à direita, "Precisa de você hoje" + acompanhamento, sempre à vista;
//  - "Aba a aba" usa a largura toda (sem a direita) e tem os MESMOS botões e o mesmo texto do layout antigo;
//  - nada some: os módulos, os avisos, as linhas do acompanhamento e os relatórios são os mesmos;
//  - Buscar (/ e Ctrl+K) acha loja, app e aba; não abre digitando num campo nem com trava por cima;
//  - escuro só enquanto o aparelho não escolheu tema, sem gravar; a escolha da pessoa manda;
//  - "Antigo" volta na hora, e "Layout 2027" liga de novo; celular e < 1100 px ficam como antes;
//  - redesenho não perde a rolagem da direita; estreitar a janela devolve tudo ao lugar; nada passa da largura.
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) falha na espera (não existe _pcLigado).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };
const FOTOS = process.env.GN_FOTOS;

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-31T13:00:00-03:00');
    await ctx.addInitScript(g => { try {
      if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
      localStorage.removeItem('gn_painel_modo'); localStorage.removeItem('gn_painel_pc');
      Object.keys(g).forEach(k => localStorage.setItem(k, g[k]));
    } catch (e) {} }, guarda || {});
    const escritas = [];
    await ctx.route('**/rest/v1/**', r => { const m = r.request().method(), u = r.request().url();
      if (m !== 'GET' && !/\/rpc\//.test(u)) escritas.push(m + ' ' + u); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', '_dashViewMode'], ['renderDashboard', 'showHome', '_pcLigado', '_painelCentralAplicar']); break; }
      catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou (ou falta a central do Painel)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
    }
    await page.evaluate(() => {
      window.gnPresencaGuardiao = () => {}; _loadDashAll = async () => {}; _syncMetas = async () => {};
      session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      const fat = {}, prev = {}, dia = {};
      const v = [597, 465, 706, 474, 385, 538, 1305, 0, 643, 343, 521, 120];
      LOJAS_LISTA.forEach((k, i) => { fat[k] = (v[i] || 300) * 100; prev[k] = fat[k] * (i % 3 ? 0.9 : 1.1); });
      ['2026-12-28', '2026-12-29', '2026-12-30'].forEach((d, i) => { dia[d] = [155000, 137000, 154000][i]; });
      const dados = () => { _dashFat = fat; _dashFatPrev = prev; _dashFatDia = dia; _dashPer = 'sem'; _dashSem10Per = {}; _dashChk = new Set(LOJAS_LISTA.slice(2)); _dashAlertasUrgentes = [];
        _dashManut = { BANGU: 4 }; _dashManutCrit = 3; _dashPendenciasEssenciais = { [LOJAS_LISTA[0]]: [{ chave: 'nf', emoji: '🧾', label: 'Nota Fiscal' }] }; };
      window.__dados = dados; dados();
      _dashMetaDe = k => (k === LOJA_FORA_CONSOLIDADO ? 0 : 75000);
      _carnesBuscarSemana = () => new Promise(() => {});
      window.__reais = { fecha: _buildFechamentoSemanalCard, visitas: _buildVisitasHojeCard };
      _buildAlertasUrgentesCard = () => ''; _buildVendaFaltaCard = () => ''; _buildCienciaMesCard = () => ''; _buildFeriasUmaSemanaCard = () => ''; _buildVisitasHojeCard = () => '';
      _buildPendenciasEssenciaisCard = () => '<div style="border-left:3px solid rgb(220, 38, 38)"><div>🔒 Pendências essenciais · 1 loja · 1 caso</div><div>Bangu: Nota Fiscal</div></div>';
      _buildFechamentoSemanalCard = () => '<div style="border-left:3px solid #f59e0b"><div>📋 Fechamento da semana 21/12 a 27/12 · 9 de 11 lojas completas</div></div>';
      showHome(session); dados(); renderDashboard();
    });
    await page.waitForTimeout(350);
    await page.evaluate(() => { __dados(); renderDashboard(); document.getElementById('aviso-guia-bar').style.display = 'none'; });
    await page.waitForTimeout(150);
    return { ctx, page, erros, escritas };
  }
  const est = p => p.evaluate(() => {
    const vis = e => !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().height > 0;
    const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], topo = e => Math.round(e.getBoundingClientRect().top);
    const lado = q('.pc-lado'), r = lado && lado.getBoundingClientRect(), lj = qa('.vg-loja').filter(vis), kp = qa('.vg-kpi').filter(vis);
    return { on: document.body.classList.contains('pc-on'), lado: vis(lado), r: r && [r.left, r.top, r.right, r.bottom].map(Math.round), larg: innerWidth, alt: innerHeight,
      doc: document.documentElement.scrollWidth, nav: vis(q('#sidebar-nav')) ? q('#sidebar-nav').offsetWidth : 0, mods: qa('#sb-modules .sbn-mod').filter(vis).map(b => b.textContent.trim()),
      hojeNoLado: !!q('.pc-lado .vg-p-hoje'), topoNoLado: !!q('.pc-lado #painel-topo'), avisos: qa('.vg-av .t').filter(vis).map(e => e.textContent), linhas: qa('#painel-topo .pt-row').filter(vis).length, resumos: qa('#painel-topo .pt-row').filter(vis).map(x => x.innerText.replace(/\s+/g, ' ').trim()),
      nHoje: qa('.vg-p-hoje').length, nTopo: qa('#painel-topo').length, kpis: kp.length, kpiLinhas: new Set(kp.map(topo)).size, lojas: lj.length, porLinha: lj.filter(e => topo(e) === topo(lj[0])).length,
      barras: qa('.vg-barra').filter(vis).length, grupos: vis(q('.dash-grupos')), tab: _dashTab, modo: localStorage.getItem('gn_painel_modo'), tema: document.documentElement.getAttribute('data-tema') || 'claro',
      gnTema: localStorage.getItem('gn_tema'), pc: localStorage.getItem('gn_painel_pc'), acoes: qa('.pc-acoes button').filter(vis).length, voltar: vis(q('.pc-voltar')), busca: vis(q('.pc-busca')),
      tema2: vis(q('.pc-acoes [data-pc="tema"]')) && q('.pc-acoes [data-pc="tema"]').textContent, loja: masterLoja };
  });
  // Texto cortado ou passando por cima, dentro do que a central desenha.
  const cortes = p => p.evaluate(() => [...document.querySelectorAll('.vg .vg-loja .nm,.vg .vg-loja .pc,.vg-kpi .v,.vg-kpi .l,.pc-lado .vg-av .t,.pc-acoes button,.sbn-mod,.vg-chave button,.dash-grupo,.hero-row')]
    .filter(e => e.getBoundingClientRect().height > 0 && e.scrollWidth > e.clientWidth + 1).map(e => e.className + ': ' + e.textContent.trim().slice(0, 30)));

  let mods, avisos, linhas;
  for (const [w, h] of [[1366, 650], [1920, 950], [1100, 700]]) {
    const { ctx, page, erros, escritas } = await abrir(w, h);
    const e = await est(page), t = w + ' px: ';
    if (FOTOS) await page.screenshot({ path: FOTOS + '/central-' + w + '.png' });
    check(t + 'central ligada, coluna de 96 px com todos os módulos e as ações', e.on && e.nav === 96 && e.mods.length >= 8 && e.acoes === 7, e);
    check(t + 'direita presa, da ponta de cima à de baixo, com avisos e acompanhamento (uma vez só cada)', e.lado && e.r[1] === 0 && e.r[2] === e.larg && e.r[3] === e.alt && e.hojeNoLado && e.topoNoLado && e.nHoje === 1 && e.nTopo === 1 && e.avisos.length === 3 && e.linhas === 2 && /1 loja · 1 caso ›$/.test(e.resumos[0]), e);
    check(t + '4 números na mesma linha, dia a dia aberto e lojas ' + (w < 1280 ? 4 : 5) + ' por linha', e.kpis === 4 && e.kpiLinhas === 1 && e.barras === 7 && e.porLinha === (w < 1280 ? 4 : 5) && e.lojas >= 11, e);
    check(t + 'nada passa da largura nem sai cortado', e.doc <= e.larg && !(await cortes(page)).length, [e.doc, await cortes(page)]);
    check(t + 'escuro por não ter escolha, sem gravar a escolha', e.tema === 'escuro' && e.gnTema === null && e.tema2 === '☀️', e);
    { const r = await page.evaluate(MEDIDOR); check(t + 'no escuro, nenhum texto abaixo de 3:1', !r.length, r.slice(0, 8)); }
    check(t + 'nada é gravado e nenhum erro de JavaScript', !escritas.length && !erros.length, [escritas, erros]);
    mods = e.mods; avisos = e.avisos; linhas = e.linhas;
    await ctx.close();
  }

  { const { ctx, page, erros } = await abrir(1366, 650);
    // Aba a aba: largura toda, os mesmos botões e o mesmo texto do antigo
    await page.click('.vg-chave button >> nth=1'); await page.waitForTimeout(150);
    let e = await est(page);
    if (FOTOS) await page.screenshot({ path: FOTOS + '/central-abas.png' });
    check('Aba a aba: sem a direita, com grupos e acompanhamento no lugar de sempre', e.on && !e.lado && e.grupos && e.linhas === 2 && e.modo === 'abas', e);
    const retrato = () => page.evaluate(() => { const w = document.querySelector('#dash-section .dash-wrap'); return [w.textContent.replace(/\s+/g, ' '), [...w.querySelectorAll('button,[onclick]')].map(b => b.getAttribute('onclick')).join('|')]; });
    for (const aba of ['fat', 'att', 'cancel', 'sem10', 'presenca', 'nota', 'bloqueios', 'barris', 'metas', 'dre']) {
      await page.evaluate(a => _setDashTab(a), aba); await page.waitForTimeout(200); await page.evaluate(() => { __dados(); renderDashboard(); }); await page.waitForTimeout(120); const novo = await retrato();
      const cabe = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
      await page.evaluate(() => { localStorage.setItem('gn_painel_pc', 'antigo'); renderDashboard(); }); await page.waitForTimeout(120); const velho = await retrato();
      await page.evaluate(() => { localStorage.removeItem('gn_painel_pc'); renderDashboard(); });
      check('aba ' + aba + ': mesmo conteúdo e mesmos botões do layout antigo, e cabe na tela', novo[0] === velho[0] && novo[1] === velho[1] && cabe, (() => { const k = novo[0] !== velho[0] ? 0 : 1; let i = 0; while (i < novo[k].length && novo[k][i] === velho[k][i]) i++; return [cabe, novo[k].slice(Math.max(0, i - 40), i + 80), velho[k].slice(Math.max(0, i - 40), i + 80)]; })());
    }
    // Busca
    await page.evaluate(() => { document.activeElement.blur(); _dashTab = 'fat'; _vgModo('geral'); }); await page.waitForTimeout(500);
    await page.keyboard.press('/'); await page.keyboard.type('barr'); await page.waitForTimeout(50);
    check('/ abre a busca e acha a aba', (await page.locator('#pc-res button').allInnerTexts()).some(x => /Barris/.test(x)));
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); e = await est(page);
    check('Enter abre a aba Barris pelo caminho de sempre', e.tab === 'barris' && e.modo === 'abas' && !e.busca, e);
    await page.keyboard.press('Control+k'); await page.keyboard.type('sao gon'); const s = await page.locator('#pc-res button').allInnerTexts();
    check('Ctrl+K acha a loja sem acento', s.length === 1 && /São Gonçalo/.test(s[0]), s);
    await page.keyboard.press('Escape'); check('Esc fecha a busca', !(await est(page)).busca);
    await page.click('.pc-acoes [data-pc="buscar"]'); const n = await page.locator('#pc-res button').count();
    const total = await page.evaluate(() => LOJAS_LISTA.length + document.querySelectorAll('#sb-modules .sbn-mod').length + DASH_GRUPOS.reduce((a, g) => a + g.abas.length, 0));
    check('a busca lista só o que a pessoa já podia abrir (lojas, módulos e abas dela)', n === total, [n, total]);
    await page.keyboard.press('ArrowDown'); check('setas andam na lista', await page.evaluate(() => document.querySelector('#pc-res .on').getAttribute('data-i') === '1')); await page.keyboard.press('Escape');
    await page.evaluate(() => _setDashTab('metas')); await page.waitForTimeout(80); await page.focus('.meta-input'); await page.keyboard.press('/');
    check('/ dentro de um campo não abre a busca', !(await est(page)).busca);
    await page.evaluate(() => { document.activeElement.blur(); const d = document.createElement('div'); d.id = 'trava'; d.style.cssText = 'position:fixed;inset:0;z-index:100001;background:#000'; document.body.appendChild(d); });
    await page.keyboard.press('/'); check('com uma trava por cima, o teclado não abre a busca', !(await est(page)).busca);
    await page.evaluate(() => document.getElementById('trava').remove());
    // Avisos, teclado e rolagem
    await page.evaluate(() => _vgModo('geral')); await page.waitForTimeout(500);
    await page.setViewportSize({ width: 1366, height: 330 }); await page.waitForTimeout(80);
    await page.evaluate(() => { document.querySelector('.pc-lado').scrollTop = 60; }); await page.waitForTimeout(80); await page.evaluate(() => renderDashboard());
    check('redesenho não perde a rolagem da direita', await page.evaluate(() => document.querySelector('.pc-lado').scrollTop > 40), await page.evaluate(() => document.querySelector('.pc-lado').scrollTop));
    await page.setViewportSize({ width: 1366, height: 650 });
    await page.evaluate(() => [...document.querySelectorAll('.pc-lado .vg-av')].find(a => /com trava/.test(a.textContent)).focus()); await page.keyboard.press('Enter'); await page.waitForTimeout(200); e = await est(page);
    check('Enter no aviso da trava leva para o aba a aba, com a linha aberta', e.modo === 'abas' && await page.evaluate(() => _painelTopoAbertos.size === 1), e);
    // Tema
    await page.evaluate(() => _vgModo('geral')); await page.click('.pc-acoes [data-pc="tema"]');   // abre a escolha dos 4 tons (gn-metal.js)
    await page.click('#gn-tons [data-tom="claro"]'); await page.click('#gn-tons .fecha'); e = await est(page);
    check('trocar o tema grava claro, e claro fica', e.tema === 'claro' && e.gnTema === 'claro' && e.tema2 === '🌙', e);
    await page.evaluate(() => renderDashboard()); check('o redesenho respeita a escolha', (await est(page)).tema === 'claro');
    if (FOTOS) { await page.waitForTimeout(600); await page.screenshot({ path: FOTOS + '/central-claro.png' }); }
    // Antigo e de volta
    await page.click('.pc-acoes [data-pc="antigo"]'); await page.waitForTimeout(100); e = await est(page);
    check('"Antigo" volta na hora: barra de 224 px, sem a direita, mesmos módulos, avisos e linhas', !e.on && e.nav === 224 && !e.lado && !e.acoes && e.voltar && e.pc === 'antigo'
      && JSON.stringify(e.mods) === JSON.stringify(mods) && JSON.stringify(e.avisos) === JSON.stringify(avisos), [e, mods, avisos]);
    await page.click('.pc-voltar'); await page.waitForTimeout(100); e = await est(page); check('"Layout 2027" liga de novo', e.on && e.lado && e.pc === null && !e.voltar, e);
    // Estreitar e alargar
    await page.setViewportSize({ width: 1000, height: 650 }); await page.waitForTimeout(150); e = await est(page);
    check('abaixo de 1100 px fica como antes, sem nada perdido', !e.on && !e.lado && e.nav === 224 && e.nHoje === 1 && e.nTopo === 1 && e.avisos.length === 3, e);
    await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(150); e = await est(page); check('no celular nada muda', !e.on && !e.acoes && !e.voltar && e.nav === 0, e);
    await page.setViewportSize({ width: 1366, height: 650 }); await page.waitForTimeout(150); check('alargou, volta a central', (await est(page)).on);
    // Loja
    await page.evaluate(() => document.querySelector('.vg-loja').click()); await page.waitForTimeout(250); e = await est(page);
    check('tocar no cartão abre a loja, na mesma central (e2e_home_central.js)', !!e.loja && e.on && e.nav === 96 && !e.voltar && await page.evaluate(() => document.body.classList.contains('pc-loja') && !document.body.classList.contains('pc-com-lado')), e);
    check('nenhum erro de JavaScript no percurso', !erros.length, erros); await ctx.close(); }

  // Os cartões de VERDADE do acompanhamento, abertos, na direita mais estreita que existe (1100 px)
  { const { ctx, page, erros } = await abrir(1100, 900);
    const c = await page.evaluate(async () => {
      const resp = (a, o, n) => ({ nome: n, cargo: 'gerente', acertos: a, total: 3, ordem: o, respostas: [
        { id: 'venda', marcou: 120300, correto: 94700, exato: 94735, rotuloMarcou: 'R$ 120.300', rotuloCorreto: 'R$ 94.700', certo: false },
        { id: 'carne_sol', marcou: 104, correto: 104, exato: 104.05, rotuloMarcou: '104 kg', rotuloCorreto: '104 kg', certo: true },
        { id: 'picanha', marcou: 63, correto: 49, exato: 49.25, rotuloMarcou: '63 kg', rotuloCorreto: '49 kg', certo: false }] });
      const sem = _fechaISO(_fechaSemanaFechada().ini), por = {};
      LOJAS_LISTA.forEach((k, i) => { por[k] = i % 3 ? { gerente: resp(1, 1, 'Pessoa Um'), sub: resp(1, 2, 'Pessoa Dois') } : { gerente: resp(1, 1, 'Pessoa Um') }; });
      _fechaAllData = { [sem]: por }; _fechaPainelLoja = LOJAS_LISTA[1];
      _dashVisitasHoje = {}; LOJAS_LISTA.slice(0, 4).forEach((k, i) => { _dashVisitasHoje[k] = [{ nome: 'Supervisor com nome comprido', status: ['planejada', 'andamento', 'concluida', 'planejada'][i], remoto: i === 2 }]; });
      _buildFechamentoSemanalCard = __reais.fecha; _buildVisitasHojeCard = __reais.visitas; renderDashboard();
      const rows = [...document.querySelectorAll('.pc-lado .pt-row')].map(r => r.getAttribute('data-pt')); rows.forEach(k => { if (!_painelTopoAbertos.has(k)) _painelTopoToggle(k); });
      await new Promise(r => setTimeout(r, 400));
      const l = document.querySelector('.pc-lado'), lim = l.getBoundingClientRect().right;
      const fora = [...l.querySelectorAll('*')].filter(x => x.getBoundingClientRect().width > 0 && x.getBoundingClientRect().right > lim - 8 && !x.closest('[style*="overflow-x"]')).map(x => x.textContent.trim().slice(0, 40));
      return { n: rows.length, sw: l.scrollWidth, cw: l.clientWidth, fora, abertos: _painelTopoAbertos.size, txt: l.innerText.length };
    });
    if (FOTOS) { await page.setViewportSize({ width: 1100, height: 1500 }); await page.waitForTimeout(200); await page.screenshot({ path: FOTOS + '/central-cartoes.png' }); }
    check('cartões de verdade abertos cabem na direita de 270 px', c.n === 3 && c.abertos === 3 && c.sw <= c.cw && !c.fora.length && !erros.length, [c, erros]); await ctx.close(); }

  { const { ctx, page } = await abrir(1366, 650); await page.evaluate(() => document.querySelector('.vg-loja').click()); await page.waitForTimeout(250); const e = await est(page);
    check('abrir a loja segue no escuro, sem gravar escolha de tema', e.on && e.tema === 'escuro' && e.gnTema === null, e); await ctx.close(); }
  { const { ctx, page, erros } = await abrir(1366, 650); await page.click('.pc-acoes [data-pc="sair"]'); await page.waitForTimeout(200); const e = await est(page);
    const l = await page.evaluate(() => { const b = document.querySelector('.login-card').getBoundingClientRect(); return { vis: b.width > 0, meio: Math.round(b.left + b.width / 2), pr: getComputedStyle(document.body).paddingRight }; });
    check('Sair: tela de entrada no meio, clara, sem sobra da central', l.vis && Math.abs(l.meio - 683) <= 8 && l.pr === '0px' && !e.on && !e.lado && e.tema === 'claro' && !erros.length, [l, e, erros]); await ctx.close(); }
  { const { ctx, page } = await abrir(1366, 650, { gn_painel_pc: 'antigo' }); const e = await est(page);
    check('quem está no antigo abre como sempre, claro', !e.on && e.tema === 'claro' && e.nav === 224 && e.voltar, e); await ctx.close(); }
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
