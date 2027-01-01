// Luz nos cards de loja do Painel (aba Faturamento), só nos metais (gn-metal.js, 2027).
// Pedido do Tiago (01/01/2027), com a foto da aba: "Tem como fazer esse efeito fluorescente nos cards aí das lojas também." Cobra:
//  - no metal claro e no metal escuro todo card com dados tem luz na cor da própria loja, e a página não ganha rolagem para o lado;
//  - no claro e no escuro de sempre nada muda; loja sem dados não acende;
//  - com loja escolhida para o relatório, a luz sai das outras e a escolhida guarda o contorno amarelo; nada gravado, nenhum erro.
// Contraprova: contra o gn-metal.js anterior falha na luz. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const COR = require('../fixtures/metal_cor');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 600)); };
const FOTOS = process.env.GN_FOTOS;
const MESTRE = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
const GERENTE = { id: 7, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true, checklist: true, pedidos: true, lojas: true } };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, sess, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T13:00:00-03:00');
    await ctx.addInitScript(g => { try {
      if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
      ['gn_painel_modo', 'gn_painel_pc', 'gn_painel_aba', 'gn_home_aba', 'gn_painel_idx'].forEach(k => localStorage.removeItem(k));
      Object.keys(g).forEach(k => localStorage.setItem(k, g[k]));
    } catch (e) {} }, guarda || {});
    // Guarda o atributo no instante em que o <body> nasce: tem que estar aplicado antes da primeira pintura.
    await ctx.addInitScript(() => { new MutationObserver((_, o) => { if (document.body) { window.__aoNascer = document.documentElement.getAttribute('data-acabamento'); o.disconnect(); } }).observe(document, { childList: true, subtree: true }); });
    const escritas = [];
    await ctx.route('**/rest/v1/**', r => { const m = r.request().method(), u = r.request().url();
      if (m !== 'GET' && !/\/rpc\//.test(u)) escritas.push(m + ' ' + u); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat'], ['renderDashboard', 'showHome', '_homeOrganizar']);
        await page.waitForFunction(() => !!(window.gnTema && window.gnTema.escolher), null, { timeout: 8000 }); break; }
      catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou (ou falta o gn-metal.js)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
    }
    const nasceu = await page.evaluate(() => ({ ac: window.__aoNascer, tema: localStorage.getItem('gn_tema'), metal: localStorage.getItem('gn_acabamento') }));
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
    await page.evaluate(async s => {
      window.gnPresencaGuardiao = () => {}; _loadDashAll = async () => {}; _syncMetas = async () => {}; _gateTravar = () => {}; _cienteTravar = () => {};
      _verificarBarrisSemanalHome = async () => {}; _verificarBloqueioCaixaOntem = () => {}; _renderAvariasSemanaHome = () => {};
      session = Object.assign({ ts: Date.now() }, s); masterLoja = null;
      const fat = {}, prev = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 30000 + i * 9000; prev[k] = fat[k] * (i % 3 ? 0.9 : 1.1); });
      window.__dados = () => { _dashFat = fat; _dashFatPrev = prev; _dashFatDia = { '2026-12-28': 155000, '2026-12-29': 137000 }; _dashPer = 'sem'; _dashSem10Per = {}; _dashChk = new Set(LOJAS_LISTA.slice(2)); _dashAlertasUrgentes = []; _dashManut = { BANGU: 4 }; _dashManutCrit = 3; };
      _dashMetaDe = k => (k === LOJA_FORA_CONSOLIDADO ? 0 : 75000); _carnesBuscarSemana = () => new Promise(() => {});
      __dados(); showHome(session); await new Promise(r => setTimeout(r, 700));
      if (s.loja === 'GERAL') { __dados(); renderDashboard(); }
      else { const poe = (id, h) => { document.getElementById(id).innerHTML = h; return document.getElementById(id); };
        window._praHojeResumo = { feitos: 1, total: 3 };
        _homeMarcar(poe('pra-hoje-card', '<div>Conferir o caixa de ontem</div>'), 'acao', { icone: '📌', titulo: 'Pra fazer hoje', n: 2, resumo: 'Conferir o caixa de ontem' });
        [['vendas-rede-home-card', 'venda', 'Venda do mês', 'R$ 597,1 mil', '▲ 35,0% vs mês passado'], ['cancel-rede-home-card', 'cancel', 'Cancelamento', '0,42%', 'R$ 263,00']].forEach(x => _homeTile(poe(x[0], '<div>' + x[2] + '</div>'), { k: x[1], rotulo: x[2], valor: x[3], detalhe: x[4], abre: [x[0]] }));
        _homeOrganizar(); }
      document.getElementById('aviso-guia-bar').style.display = 'none';
    }, sess);
    await page.waitForTimeout(300);
    return { ctx, page, erros, escritas, nasceu };
  }
  const est = p => p.evaluate(() => { const j = document.querySelector('#gn-tons > div'), r = j && j.getBoundingClientRect(), b = [...document.querySelectorAll('#gn-tons [data-tom]')];
    return { tom: gnTema.tom(), ac: document.documentElement.getAttribute('data-acabamento'), t: document.documentElement.getAttribute('data-tema'), tema: localStorage.getItem('gn_tema'), metal: localStorage.getItem('gn_acabamento'),
      aberta: !!j, cabe: !j || (r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight + 1 && b.every(x => x.scrollWidth <= x.clientWidth + 1)), ops: b.map(x => x.textContent), marc: b.filter(x => x.getAttribute('aria-checked') === 'true').map(x => x.dataset.tom),
      sobra: document.documentElement.scrollWidth - innerWidth, barra: document.querySelector('meta[name="theme-color"]').content }; });
  const botao = p => p.evaluate(() => { const b = [...document.querySelectorAll('[data-botao-tema]')].find(x => x.getClientRects().length); b.scrollIntoView({ block: 'nearest' }); b.click(); });

  const LER = () => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), px = c => { x.clearRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
    const mat = ([r, g, b]) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m || 1; return 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4); };
    return { rola: document.documentElement.scrollWidth - innerWidth, cards: [...document.querySelectorAll('.store-card')].map(e => { const s = getComputedStyle(e).boxShadow, m = s.match(/(rgba?|color|oklch)\([^()]*\)(?= 0px 0px 15px)/), d = Math.abs(mat(px(e.style.getPropertyValue('--gi-cor'))) - (m ? mat(px(m[0])) : 999)); return { n: e.title, dados: e.classList.contains('has-data'), luz: !!m, dif: m ? Math.round(Math.min(d, 360 - d)) : null, s: s.slice(0, 60), st: e.getAttribute('style').slice(0, 200) }; }) }; };
  await Promise.all([[390, 844], [1366, 768]].map(async ([w, h]) => { const { ctx, page, erros, escritas } = await abrir(w, h, MESTRE), n = w + ' px: ';
    const ir = t => page.evaluate(t => { gnTema.escolher(t); _vgModo('abas'); _dashViewMode = 'cards'; _dashRelSel.clear(); _setDashTab('fat'); __dados(); renderDashboard(); }, t);
    for (const t of ['claro', 'escuro', 'metal-claro', 'metal-escuro']) { await ir(t); await page.waitForTimeout(300); const r = await page.evaluate(LER), com = r.cards.filter(c => c.dados);
      if (/metal/.test(t)) { const ruim = com.filter(c => !c.luz || c.dif > 25); check(n + t + ': ' + com.length + ' lojas com luz na cor de cada uma', com.length >= 10 && !ruim.length, ruim); check(n + t + ': a página não rola para o lado', r.rola <= 0, r.rola); }
      else check(n + t + ': cards como sempre, sem luz', com.length >= 10 && r.cards.every(c => !c.luz), r.cards[0]); }
    const sd = await page.evaluate(LER => { const e = document.querySelector('.store-card'); e.classList.replace('has-data', 'no-data'); const v = eval(LER)().cards[0]; e.classList.replace('no-data', 'has-data'); return v; }, '(' + LER + ')'); check(n + 'loja sem dados não acende', !sd.luz, sd);
    await page.evaluate(() => { const k = document.querySelector('.store-card button').getAttribute('onclick').match(/'([^']+)'/)[1]; _toggleDashSel(k); }); await page.waitForTimeout(200); const e = (await page.evaluate(LER)).cards;
    check(n + 'escolhida para o relatório guarda o contorno amarelo; as outras ficam sem luz', e.every(c => !c.luz) && e.filter(c => /250, 204, 21/.test(c.s)).length === 1, e.slice(0, 2));
    check(n + 'nada gravado, nenhum erro', !escritas.length && !erros.length, [escritas, erros]); await ctx.close(); }));
  await browser.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
