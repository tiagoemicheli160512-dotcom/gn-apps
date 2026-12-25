// Gorjetas — MENU DE BAIXO (layout 2027, gn-gorjeta-menu.js).
//
// Pedido do Tiago (22/12/2026): entre 3 prévias, escolheu "Menu embaixo" para o app Gorjetas.
// Esta suíte cobra, com TOQUE DE VERDADE (page.click, não evaluate) e no celular:
//  - a tira de 11 abas some e o menu do pé mostra Caixa · Equipe · Pool · Relatório · Mais;
//  - o menu cabe em 360 e 320 px (nada passa para o lado, nenhum botão fora da tela);
//  - Caixa/Equipe/Pool têm o número grande calculado pelo calcSemana de sempre;
//  - selo "!" no Caixa quando um dia já passado da semana atual está sem bruto, e some
//    quando o bruto é digitado (o número grande acompanha);
//  - Mais abre a folha com as outras abas, e tocar numa delas abre a aba de sempre;
//  - aba proibida (abasPermitidas) não aparece no menu nem no Mais;
//  - computador (≥ 768 px) e gn_gj_menu = 'antigo' ficam como antes.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 1500)); };

const mk = (nome, i, dias) => ({ id: i, nome, tipo: 'CLT / MENSALISTA', setor: 'Salão',
  turno: 'NOITE', horario: '16:00-00:00', dias: dias || Array(7).fill('PRESENTE'), turnos: Array(7).fill(null) });
// Quinta 29/10/2026 = índice 42 (S44). Segunda e quarta lançadas, terça esquecida → selo "!".
const ALL = {
  '41': { funcs: [mk('ANA PAULA', 0), mk('BRUNO LIMA', 1), mk('CARLA DIAS', 2)],
          brutos: [500, 500, 500, 500, 900, 1500, 1500], dist: 'NÃO', saidas: [], _lastEdit: 1793213249950 },
  '42': { funcs: [mk('ANA PAULA', 0), mk('BRUNO LIMA', 1, ['PRESENTE','FALTA','PRESENTE','PRESENTE','PRESENTE','PRESENTE','PRESENTE']), mk('CARLA DIAS', 2)],
          brutos: [400, 0, 400, 0, 0, 0, 0], dist: 'SIM', saidas: [], _lastEdit: 1793213249951 },
};
const ESCONDE_TRAVAS = `[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gate-presenca{display:none!important}`;

async function abrir(browser, largura, menu, sobra) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 760 }, hasTouch: largura < 768 });
  await CAMINHOS.fixarRelogio(ctx, '2026-10-29T12:00:00');
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (/gn_comissoes\?/.test(u) && r.request().method() === 'GET')
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ all_data: ALL }]) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  // sobra: imita o Android em que 100vh é maior que a parte visível (barra do navegador/do sistema).
  if (sobra) await ctx.route('**/gn-comissoes*.html', async r => r.fulfill({ status: 200, contentType: 'text/html',
    body: require('fs').readFileSync(COM, 'utf8').replace(/100d?vh/g, m => 'calc(100vh + ' + sobra + 'px)') }));
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(({ allData, menu, css }) => {
    try {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Renata', cargo: 'gerente',
        loja: 'RANCHO', permissoes: { master: true, comissoes: true }, ts: Date.now() }));
      localStorage.setItem('gn_RANCHO_usuario', JSON.stringify('Renata'));
      localStorage.setItem('gn_RANCHO_allData', JSON.stringify(allData));
      localStorage.setItem('gn_aviso_guia_v1', '1');
      if (menu) localStorage.removeItem('gn_gj_menu'); else localStorage.setItem('gn_gj_menu', 'antigo');
    } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); });
  }, { allData: ALL, menu, css: ESCONDE_TRAVAS });
  await page.goto('file://' + (sobra ? CAMINHOS.pub('gn-comissoes.html') : COM));
  await page.waitForFunction(() => { try {
    return LOJA === 'RANCHO' && state.semIdx === 42 && Object.keys(state.allData || {}).length > 0
      && document.getElementById('app').style.display !== 'none'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await page.evaluate(() => { try { setTab('semana'); } catch (e) {} });
  await page.waitForTimeout(300);
  return { ctx, page, erros };
}
const texto = page => page.evaluate(() => document.getElementById('content').innerText.replace(/\s+/g, ' '));
const aba = page => page.evaluate(() => state.tab);
// Toque de verdade; se não chegar no botão, conta o que estava por cima (para achar a causa).
async function toque(page, sel) {
  try { await page.click(sel, { timeout: 6000 }); }
  catch (err) {
    const d = await page.evaluate(s => { const b = document.querySelector(s); if (!b) return 'sem ' + s; const r = b.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2, el = document.elementFromPoint(x, y);
      return JSON.stringify({ r: [r.left, r.top, r.right, r.bottom], vp: [innerWidth, innerHeight], sy: scrollY, sx: scrollX,
        topo: el ? (el.id || el.className || el.tagName) + ' / ' + (el.outerHTML || '').slice(0, 120) : null,
        bodyOv: document.body.style.overflow, ativo: document.activeElement && (document.activeElement.id || document.activeElement.tagName) }); }, sel);
    throw new Error('toque em ' + sel + ' não chegou: ' + d + ' · ' + String(err.message).split('\n')[0]);
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  try {
    for (const largura of [360, 320]) {
      const { ctx, page, erros } = await abrir(browser, largura, true);
      const L = largura + 'px: ';
      const e = await page.evaluate(() => {
        const m = document.getElementById('gjm-menu'), tb = document.getElementById('tab-bar');
        const r = m ? m.getBoundingClientRect() : null;
        const bts = m ? [...m.querySelectorAll('button')] : [];
        return { on: document.body.classList.contains('gjm-on'), tabs: tb ? getComputedStyle(tb).display : 'x',
          menuVis: !!r && r.height > 0, menuDir: r ? r.right : 0, menuBaixo: r ? r.bottom : 0, alt: innerHeight, larg: innerWidth,
          rol: document.documentElement.scrollWidth, nomes: bts.map(b => b.innerText.replace(/\s+/g, ' ').trim()),
          fora: bts.filter(b => { const q = b.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth + 0.5; }).length,
          selo: !!(bts[0] && bts[0].querySelector('i')) };
      });
      check(L + 'menu ligado e tira de abas escondida', e.on && e.tabs === 'none' && e.menuVis, JSON.stringify(e));
      check(L + '5 botões na ordem', /Caixa/.test(e.nomes[0]) && /Equipe/.test(e.nomes[1]) && /Pool/.test(e.nomes[2]) && /Relatório/.test(e.nomes[3]) && /Mais/.test(e.nomes[4]) && e.nomes.length === 5, e.nomes.join('|'));
      check(L + 'cabe na largura (sem rolar para o lado, nenhum botão fora)', e.fora === 0 && e.menuDir <= e.larg + 0.5 && e.rol <= e.larg + 1, JSON.stringify(e));
      check(L + 'menu no pé da tela', Math.abs(e.menuBaixo - e.alt) <= 2, JSON.stringify(e));
      let t = await texto(page);
      check(L + 'Caixa: número grande do bruto', /800,00/.test(t) && /bruto da semana/.test(t) && /2 de 7 dias/.test(t), t.slice(0, 200));
      check(L + 'Caixa: selo "!" com dia passado sem bruto', e.selo && /1 dia passado sem bruto/.test(t));
      check(L + 'Caixa: tela de sempre embaixo', await page.locator('#bruto-0').isVisible());
      // Faixas de outros arquivos presas no pé (ex.: venda de 2026 pro comparativo) não podem cobrir o menu.
      await page.waitForTimeout(1500);
      const cobre = await page.evaluate(() => { const m = document.getElementById('gjm-menu').getBoundingClientRect();
        return ['gn-vendahist-faixa', 'gn-deploy-update-banner'].map(id => document.getElementById(id)).filter(Boolean)
          .filter(el => getComputedStyle(el).display !== 'none').map(el => { const r = el.getBoundingClientRect(); return { id: el.id, sobrepoe: r.bottom > m.top + 1 }; }); });
      check(L + 'faixas do pé ficam acima do menu', cobre.every(x => !x.sobrepoe), JSON.stringify(cobre));

      if (largura === 360) {
        // Digitar o bruto da terça: o número grande acompanha e o selo some.
        await page.click('#bruto-1');
        await page.fill('#bruto-1', '500');
        await toque(page, '#gjm-hero');
        await page.waitForTimeout(200);
        t = await texto(page);
        const selo = await page.locator('#gjm-menu button[data-gjm="semana"] i').count();
        check(L + 'bruto digitado: número grande e selo atualizam', /1\.300,00/.test(t) && /3 de 7 dias/.test(t) && selo === 0, t.slice(0, 160));
      }

      await toque(page, '#gjm-menu button[data-gjm="funcs"]');
      t = await texto(page);
      check(L + 'toque em Equipe abre Funcionários com o líquido', (await aba(page)) === 'funcs' && /líquido da equipe/.test(t) && /de 3 no rateio/.test(t) && /1 com falta/.test(t), t.slice(0, 200));
      await toque(page, '#gjm-menu button[data-gjm="pool"]');
      t = await texto(page);
      check(L + 'toque em Pool abre o pool com o número grande', (await aba(page)) === 'pool' && /pool de rateio/.test(t) && /Distribuir: SIM/.test(t), t.slice(0, 200));
      await toque(page, '#gjm-menu button[data-gjm="relatorio"]');
      check(L + 'toque em Relatório abre o relatório de sempre', (await aba(page)) === 'relatorio' && (await page.locator('#gjm-hero').count()) === 0);
      await toque(page, '#gjm-menu button[data-gjm="mais"]');
      const folha = await page.locator('#gjm-veu.on').isVisible();
      const nMais = await page.locator('#gjm-veu button[data-gjm-mais]').count();
      check(L + 'Mais abre a folha com 7 abas', folha && nMais === 7, nMais);
      await toque(page, '#gjm-veu button[data-gjm-mais="whatsapp"]');
      check(L + 'Mais › WhatsApp abre a aba e fecha a folha', (await aba(page)) === 'whatsapp' && !(await page.locator('#gjm-veu.on').count())
        && (await page.locator('#gjm-menu button[data-gjm="mais"].on').count()) === 1);
      await toque(page, '#gjm-menu button[data-gjm="mais"]');
      await toque(page, '#gjm-veu button[data-gjm-mais="guia"]');
      check(L + 'Mais › Guia abre o guia', (await aba(page)) === 'guia');

      if (largura === 360) {
        await page.evaluate(() => { setSemIdx(41, true); setTab('pool'); });
        t = await texto(page);
        check(L + 'semana passada: pool retido aparece', /Distribuir: NÃO/.test(t), t.slice(0, 160));
        await page.evaluate(() => { abasPermitidas = ['semana', 'funcs']; setTab('semana'); });
        const vis = await page.evaluate(() => [...document.querySelectorAll('#gjm-menu button')].map(b => b.dataset.gjm).join(','));
        await toque(page, '#gjm-menu button[data-gjm="mais"]');
        const mais = await page.evaluate(() => [...document.querySelectorAll('#gjm-veu button')].map(b => b.dataset.gjmMais).join(','));
        check(L + 'permissão: só abas liberadas no menu e no Mais', vis === 'semana,funcs,mais' && mais === 'guia', vis + ' / ' + mais);
        try { require('fs').mkdirSync(CAMINHOS.TMP, { recursive: true }); } catch (x) {}
      }
      try { await page.screenshot({ path: require('path').join(CAMINHOS.TMP, 'gorjeta-menu-' + largura + '.png') }); } catch (x) {}
      check(L + 'sem erro na página', !erros.length, erros.join(' | '));
      await ctx.close();
    }

    for (const [largura, sobra] of [[360, 56], [320, 90]]) { // 24/12/2026: menu sumia embaixo de vez em quando
      const { ctx, page, erros } = await abrir(browser, largura, true, sobra);
      const L = largura + 'px, tela visível ' + sobra + 'px menor: ';
      const ruins = [];
      for (const a of ['semana', 'funcs', 'pool', 'saldo', 'relatorio', 'resumo', 'whatsapp', 'backup', 'log', 'auditoria', 'guia']) {
        const r = await page.evaluate(async a => { setTab(a); await new Promise(f => setTimeout(f, 60));
          const ct = document.getElementById('content'); ct.scrollTop = 99999; window.scrollTo(0, 9999);
          const m = document.getElementById('gjm-menu').getBoundingClientRect(), h = document.querySelector('.header').getBoundingClientRect(), c = ct.getBoundingClientRect();
          const cobertos = [...document.querySelectorAll('#gjm-menu button')].filter(b => { const q = b.getBoundingClientRect();
            const e = document.elementFromPoint(q.left + q.width / 2, q.bottom - 4); return !e || !b.contains(e); }).length;
          return { a, baixo: m.bottom, alt: innerHeight, topo: h.top, cont: c.bottom, menu: m.top, cobertos, sy: scrollY }; }, a);
        if (Math.abs(r.baixo - r.alt) > 1 || r.topo < -1 || r.cont > r.menu + 1 || r.cobertos || r.sy) ruins.push(JSON.stringify(r));
      }
      check(L + 'nas 11 abas o menu inteiro aparece e nada fica embaixo dele', !ruins.length, ruins.join(' '));
      await page.setViewportSize({ width: largura, height: 480 }); await page.waitForTimeout(150);
      const p = await page.evaluate(() => Math.abs(document.getElementById('gjm-menu').getBoundingClientRect().bottom - innerHeight));
      check(L + 'a tela muda de tamanho e o menu acompanha', p <= 1, p);
      await page.setViewportSize({ width: largura, height: 760 });
      await toque(page, '#gjm-menu button[data-gjm="mais"]');
      check(L + 'Mais abre por cima de tudo', await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight - 40).closest('#gjm-veu')));
      check(L + 'sem erro', !erros.length, erros.join(' | '));
      await ctx.close();
    }
    { // gn_gj_menu = 'antigo'
      const { ctx, page, erros } = await abrir(browser, 360, false);
      const e = await page.evaluate(() => ({ on: document.body.classList.contains('gjm-on'), tabs: document.querySelectorAll('#tab-bar .tab').length,
        tabsVis: getComputedStyle(document.getElementById('tab-bar')).display !== 'none', hero: !!document.getElementById('gjm-hero') }));
      check("gn_gj_menu = 'antigo': tira de 11 abas de sempre e sem menu", !e.on && e.tabs === 11 && e.tabsVis && !e.hero, JSON.stringify(e));
      check("'antigo': sem erro", !erros.length, erros.join(' | '));
      await ctx.close();
    }
    { // computador
      const { ctx, page, erros } = await abrir(browser, 1024, true);
      const e = await page.evaluate(() => ({ on: document.body.classList.contains('gjm-on'), hero: !!document.getElementById('gjm-hero'),
        side: getComputedStyle(document.getElementById('sidebar-nav')).display }));
      check('computador (1024 px): igual, barra lateral e sem menu', !e.on && !e.hero && e.side !== 'none', JSON.stringify(e));
      check('computador: sem erro', !erros.length, erros.join(' | '));
      await ctx.close();
    }
  } catch (err) { check('suíte rodou até o fim', false, String(err && err.message).replace(/\s+/g, ' ')); }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
