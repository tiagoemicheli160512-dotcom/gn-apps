// Home da LOJA no COMPUTADOR — central com avisos (layout 2027, gn-painel-central.js).
// O Painel tem a suíte dele (e2e_painel_central.js). Aqui, com uma loja aberta em 1100 px ou mais:
//  - coluna de botões, números em linha, venda dos últimos 14 dias e, à direita, "Precisa de você hoje" + "Em dia";
//  - o gráfico usa os números que o cartão "Venda do mês" já buscou: nenhuma consulta a mais; sem cartão, sem gráfico;
//  - os elementos são OS MESMOS (não cópia): todo cartão de sempre continua na tela, uma vez só, e volta ao lugar
//    ao estreitar ou escolher "Antigo";
//  - vale para gerente, sub e mestre olhando a loja; caixa e outros cargos ficam como antes;
//  - a busca de quem é da loja não oferece outra loja nem aba do Painel.
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) falha na espera.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 600)); };
const FOTOS = process.env.GN_FOTOS;
const GERENTE = { id: 7, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true, checklist: true, pedidos: true, lojas: true } };
const MESTRE = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, sess, loja, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-31T13:00:00-03:00');
    await ctx.addInitScript(g => { try {
      if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
      localStorage.removeItem('gn_painel_pc'); Object.keys(g).forEach(k => localStorage.setItem(k, g[k]));
    } catch (e) {} }, guarda || {});
    const escritas = [], pedidos = [];
    await ctx.route('**/rest/v1/**', r => { const m = r.request().method(), u = r.request().url(); pedidos.push(u);
      if (m !== 'GET' && !/\/rpc\//.test(u)) escritas.push(m + ' ' + u);
      let b = '[]';
      if (/checklist_diario/.test(u) && /select=data_operacao,venda_salao,venda_delivery/.test(u)) {
        const v = []; for (let i = 1; i <= 45; i++) { const d = new Date(Date.UTC(2026, 11, 31 - i)); if (i === 6) continue; v.push({ data_operacao: d.toISOString().slice(0, 10), venda_salao: 9000 + (i * 3700) % 21000, venda_delivery: 1000 }); }
        b = JSON.stringify(v);
      }
      return r.fulfill({ status: 200, contentType: 'application/json', body: b }); });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA'], ['showHome', '_homeOrganizar', '_pcLigado', '_painelCentralAplicar']); break; }
      catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou (ou falta a central)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
    }
    await page.evaluate(async a => {
      window.gnPresencaGuardiao = () => {}; _loadDashAll = async () => {};
      _gateTravar = () => {}; _cienteTravar = () => {}; _verificarBarrisSemanalHome = async () => {}; _verificarBloqueioCaixaOntem = () => {}; _renderAvariasSemanaHome = () => {};
      session = Object.assign({ ts: Date.now() }, a.s); masterLoja = a.l || null;
      try { showHome(session); } catch (e) {}
      await new Promise(r => setTimeout(r, 900));
      const poe = (id, h) => { document.getElementById(id).innerHTML = h; return document.getElementById(id); };
      const naHome = (session.cargo === 'caixa') ? false : true;
      if (naHome && a.exemplo !== false) {
        const caixa = t => '<div style="background:var(--s2);border:1px solid var(--b1);border-radius:18px;padding:14px 16px;margin:0 14px 14px">' + t + '</div>';
        _homeMarcar(poe('pra-hoje-card', '<div id="ex-ph" style="padding:4px 14px">Conferir o caixa de ontem<br>Fechar o Check-list</div>'), 'acao', { icone: '📌', titulo: 'Pra fazer hoje', n: 2, resumo: 'Conferir o caixa de ontem, fechar o Check-list' });
        _homeMarcar(poe('validades-home-card', caixa('Validades <input id="ex-campo">')), 'acao', { icone: '📅', titulo: 'Validades', n: 2, resumo: '2 itens vencem amanhã', urgente: false });
        _homeMarcar(poe('xml-mes-home-card', caixa('Notas do mês')), 'ok', { titulo: 'Notas do mês' });
        [['vendas-rede-home-card', 'venda', 'Venda do mês', 'R$ 597,1 mil', '▲ 35,0% vs mês passado', '4º de 10'], ['cancel-rede-home-card', 'cancel', 'Cancelamento', '0,42%', 'R$ 263,00 · rede 0,51%', '3º de 10'],
         ['sem10-rede-home-card', 'sem10', 'Notas sem 10%', 'R$ 1.240,50', '10% perdido em 18 notas', '5º de 10'], ['couver-home-card', 'couvert', 'Couvert', 'R$ 8,2 mil', 'dezembro', ''],
         ['banco-home-card', 'banco', 'Banco de horas', '+42h', '3 pessoas', ''], ['ocorr-rede-home-card', 'ocorr', 'Ocorrências', '7', 'no mês', '']].forEach(x => _homeTile(poe(x[0], caixa(x[2])), { k: x[1], rotulo: x[2], valor: x[3], detalhe: x[4], pos: x[5], abre: [x[0]] }));
        poe('mes-anterior-home-card', caixa('📊 Resultado do mês de novembro')); poe('escala-dia-home-card', caixa('🗓 Escala de hoje'));
        poe('foco-dia-home-card', caixa('🎯 Foco de hoje'));
      }
      _homeOrganizar();
      document.getElementById('aviso-guia-bar').style.display = 'none';
    }, { s: sess, l: loja });
    await page.waitForTimeout(250);
    return { ctx, page, erros, escritas, pedidos };
  }
  const est = p => p.evaluate(() => {
    const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0, q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], b = e => e.getBoundingClientRect();
    const lado = q('#pc-lado-loja'), t = qa('.home-tile').filter(vis), hs = q('#home-screen');
    return { on: document.body.classList.contains('pc-on'), nav: vis(q('#sidebar-nav')) ? q('#sidebar-nav').offsetWidth : 0, lado: vis(lado), r: lado && [b(lado).left, b(lado).top, b(lado).right, b(lado).bottom].map(Math.round), larg: innerWidth, alt: innerHeight, doc: document.documentElement.scrollWidth,
      acaoNoLado: !!q('#pc-lado-loja > #home-sec-acao'), okNoLado: !!q('#pc-lado-loja > #home-sec-ok'), acaoNaTela: vis(q('#home-sec-acao')), n: qa('#home-sec-acao').length + qa('#home-sec-ok').length + qa('#pra-hoje-card').length,
      linhas: qa('.home-acao-row').filter(vis).map(x => x.querySelector('b').textContent), ph: vis(q('#ex-ph')), tiles: t.length, tilesTopo: t.length ? new Set(t.map(x => Math.round(b(x).top))).size : 0, porLinha: t.filter(x => Math.round(b(x).top) === Math.round(b(t[0]).top)).length,
      graf: vis(q('#pc-vendas')) ? qa('#pc-vendas .bs > div').length : 0, sem: qa('#pc-vendas .sem').length, ordem: [q('#hero'), q('#home-sec-resultado'), q('#pc-vendas')].map(e => vis(e) ? Math.round(b(e).top) : -1),
      lados: vis(q('#home-sec-fech')) && vis(q('#home-sec-equipe')) ? [Math.round(b(q('#home-sec-fech')).top) === Math.round(b(q('#home-sec-equipe')).top)] : null,
      cards: ['pra-hoje-card', 'validades-home-card', 'xml-mes-home-card', 'mes-anterior-home-card', 'escala-dia-home-card', 'foco-dia-home-card', 'mod-list', 'suporte-tecnico'].filter(id => hs.contains(document.getElementById(id))).length,
      filhos: [...hs.children].filter(c => c.id && !/^(pc-|hb-|home-folha)/.test(c.id)).map(c => c.id).join(','), tema: document.documentElement.getAttribute('data-tema') || 'claro', voltar: vis(q('.pc-voltar')), mods: qa('#sb-modules .sbn-mod').map(x => x.textContent.trim()) };
  });
  const cortes = p => p.evaluate(() => { const lim = document.querySelector('#pc-lado-loja').getBoundingClientRect(); const o = [];
    [...document.querySelectorAll('.home-tile > div,.home-acao-row b,.hero-row,.sbn-mod,.pc-acoes button,#pc-vendas .bs > div')].forEach(e => { if (e.getBoundingClientRect().height > 0 && e.scrollWidth > e.clientWidth + 1) o.push('corta: ' + e.textContent.trim().slice(0, 30)); });
    [...document.querySelectorAll('#home-screen > *')].forEach(e => { const r = e.getBoundingClientRect(); if (r.height > 0 && e.id !== 'pc-lado-loja' && r.right > lim.left + 1) o.push('passa por baixo da direita: ' + (e.id || e.className)); });
    return o; });

  // Retrato do layout antigo, para comparar a ordem dos cartões na volta
  let antigo; { const { ctx, page } = await abrir(1366, 650, GERENTE, null, { gn_painel_pc: 'antigo' }); antigo = await est(page);
    check('antigo: como sempre, claro, sem a direita, com o caminho para o 2027', !antigo.on && !antigo.lado && antigo.nav === 224 && antigo.tema === 'claro' && antigo.voltar && !antigo.graf, antigo); await ctx.close(); }

  for (const [w, h] of [[1366, 650], [1920, 950], [1100, 700]]) {
    const { ctx, page, erros, escritas } = await abrir(w, h, GERENTE); const e = await est(page), t = w + ' px: ', col = w < 1280 ? 4 : 5;
    if (FOTOS) await page.screenshot({ path: FOTOS + '/home-' + w + '.png', fullPage: false });
    check(t + 'central ligada na Home do gerente, mesmos módulos', e.on && e.nav === 96 && JSON.stringify(e.mods) === JSON.stringify(antigo.mods), e);
    check(t + '"Precisa de você" e "Em dia" presos à direita, uma vez só, "Pra fazer hoje" já aberto', e.lado && e.r[1] === 0 && e.r[2] === e.larg && e.r[3] === e.alt && e.acaoNoLado && e.okNoLado && e.n === 3 && e.linhas.length === 3 && e.ph, e);
    check(t + 'números ' + col + ' por linha, venda de 13 dias logo abaixo, traço no dia sem venda', e.porLinha === col && e.tiles === 10 && e.graf === 13 && e.sem === 1 && e.ordem[0] < e.ordem[1] && e.ordem[1] < e.ordem[2], e);
    check(t + 'Fechamentos e Equipe lado a lado, nenhum cartão fora da Home', e.lados && e.lados[0] && e.cards === 8, e);
    const c = await cortes(page); check(t + 'nada passa da largura, nem fica por baixo da direita', e.doc <= e.larg && !c.length, [e.doc, c]);
    { const r = await page.evaluate(MEDIDOR); check(t + 'no escuro, nenhum texto abaixo de 3:1', !r.length, r.slice(0, 8)); }
    check(t + 'nada é gravado e nenhum erro de JavaScript', !escritas.length && !erros.length, [escritas, erros]); await ctx.close();
  }

  { const { ctx, page, erros } = await abrir(1366, 650, GERENTE); let e;
    // Campo digitado dentro da direita aguenta o redesenho
    await page.evaluate(() => _homeOrgToggle('validades-home-card')); await page.click('#ex-campo'); await page.keyboard.type('12'); await page.evaluate(() => { for (let i = 0; i < 3; i++) _homeOrganizar(); }); await page.keyboard.type('3');
    check('quem digita num cartão da direita não perde o foco no redesenho', await page.evaluate(() => document.getElementById('ex-campo').value === '123' && document.activeElement.id === 'ex-campo'));
    await page.evaluate(() => document.activeElement.blur());
    // Pra fazer hoje: fechou, fica fechado
    await page.click('#pc-lado-loja .home-acao-row > div >> nth=0'); await page.evaluate(() => _homeOrganizar()); check('fechar "Pra fazer hoje" fica fechado', !(await est(page)).ph);
    // Número abre por cima, como sempre
    await page.click('.home-tile[data-tile="cancel"]'); await page.waitForTimeout(80); check('tocar no número abre a folha por cima de tudo', await page.evaluate(() => { const f = document.querySelector('#home-num.on .fl'); const r = f && f.getBoundingClientRect(); return !!f && f.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 30)); }));
    await page.keyboard.press('/'); check('com a folha aberta, / não abre a busca', !(await page.evaluate(() => !!document.querySelector('.pc-busca.open'))));
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    // Busca do gerente
    await page.keyboard.press('/'); await page.waitForTimeout(50); const it = await page.evaluate(() => [...document.querySelectorAll('#pc-res button small')].map(x => x.textContent));
    check('a busca da gerência só tem os apps dela (sem outra loja, sem aba do Painel)', it.length === antigo.mods.length && it.every(x => x === 'app'), it); await page.keyboard.press('Escape');
    // Estreitar, alargar, antigo e de volta
    await page.setViewportSize({ width: 1000, height: 650 }); await page.waitForTimeout(150); e = await est(page);
    check('abaixo de 1100 px volta tudo ao lugar, na mesma ordem', !e.on && !e.lado && e.nav === 224 && e.filhos === antigo.filhos && e.acaoNaTela, [e.filhos, antigo.filhos]);
    await page.setViewportSize({ width: 390, height: 800 }); await page.evaluate(() => { localStorage.setItem('gn_home_aba', 'hoje'); _homeOrganizar(); }); await page.waitForTimeout(150);
    check('no celular o menu de baixo segue funcionando com os cartões no lugar', await page.evaluate(() => document.body.classList.contains('hb-on') && !document.body.classList.contains('pc-on') && document.getElementById('home-sec-acao').parentNode.id === 'home-screen'));
    await page.evaluate(() => { localStorage.setItem('gn_home_aba', 'todas'); _homeOrganizar(); }); await page.setViewportSize({ width: 1366, height: 650 }); await page.waitForTimeout(150); check('alargou, volta a central', (await est(page)).lado);
    await page.click('.pc-acoes [data-pc="antigo"]'); await page.waitForTimeout(100); e = await est(page); check('"Antigo" volta na hora, mesma ordem, claro', !e.on && e.filhos === antigo.filhos && e.voltar && e.tema === 'claro' && !e.graf, e);
    await page.click('.pc-voltar'); await page.waitForTimeout(100); check('"Layout 2027" liga de novo', (await est(page)).lado);
    // Travas por cima
    await page.evaluate(() => { const g = document.createElement('div'); g.id = 'trava-x'; g.style.cssText = 'position:fixed;inset:0;z-index:99990;background:#000'; document.body.appendChild(g); });
    check('uma trava cobre a coluna, o meio e a direita', await page.evaluate(() => [[40, 200], [600, 300], [1300, 200]].every(p => document.elementFromPoint(p[0], p[1]).id === 'trava-x'))); await page.evaluate(() => document.getElementById('trava-x').remove());
    await page.click('.pc-acoes [data-pc="sair"]'); await page.waitForTimeout(150); check('Sair volta à entrada, clara', await page.evaluate(() => !document.body.classList.contains('pc-on') && getComputedStyle(document.body).paddingRight === '0px' && document.documentElement.getAttribute('data-tema') !== 'escuro' && document.getElementById('login-screen').getBoundingClientRect().height > 0));
    check('nenhum erro de JavaScript no percurso', !erros.length, erros); await ctx.close(); }

  { const { ctx, page, erros } = await abrir(1366, 650, MESTRE, 'CAXIAS'); let e = await est(page);
    if (FOTOS) await page.screenshot({ path: FOTOS + '/home-mestre.png' });
    { const r = await page.evaluate(MEDIDOR); check('mestre: no escuro, nenhum texto abaixo de 3:1', !r.length, r.slice(0, 8)); }
    check('mestre olhando a loja: mesma central, com Trocar loja', e.on && e.lado && await page.evaluate(() => document.getElementById('hero-sel-btn').offsetWidth > 0), e);
    await page.keyboard.press('/'); await page.keyboard.type('todas'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    e = await page.evaluate(() => ({ ml: masterLoja, on: document.body.classList.contains('pc-on'), loja: document.body.classList.contains('pc-loja'), lado: !!document.getElementById('pc-lado-loja'), dono: document.getElementById('home-sec-acao').parentNode.id }));
    check('a busca leva de volta a Todas as lojas, e a direita da loja some', e.ml === null && e.on && !e.loja && !e.lado && e.dono === 'home-screen', e);
    check('mestre: nenhum erro de JavaScript', !erros.length, erros); await ctx.close(); }
  { const { ctx, page } = await abrir(1366, 650, Object.assign({}, GERENTE, { cargo: 'caixa' })); const e = await est(page); check('cargo que não é gerência fica como antes', !e.on && !e.lado && e.nav === 224 && e.tema === 'claro', e); await ctx.close(); }
  { const a = await abrir(1366, 650, GERENTE, null, { gn_painel_pc: 'antigo' }), b = await abrir(1366, 650, GERENTE); const so = l => l.filter(u => /checklist_diario/.test(u)).length;
    check('o gráfico não faz consulta a mais', so(a.pedidos) === so(b.pedidos) && a.pedidos.length === b.pedidos.length, [a.pedidos.length, b.pedidos.length]); await a.ctx.close(); await b.ctx.close(); }
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
