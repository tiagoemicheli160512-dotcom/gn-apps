// Lojas sem as telas antigas (02/01/2027, pente fino aprovado pelo dono). Medido no banco: última venda
// por prato na semana de 29/06/2026, última contagem na de 10/08/2026, todas as lojas; mínimo manual
// com zero preenchido nas 12. Cobra: Vendas, Contagem e Relatório somem para todo mundo (fila, menu,
// central, atalho, guia e aba que ficou salva); o "⚙️ Mínimos" vazio e o "Alertas" sempre 0 saem, mas
// quem já tiver mínimo preenchido continua vendo; dados não são apagados; o resto das abas fica;
// 'antigo' devolve tudo. Celular e computador. Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || C.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const VELHAS = ['vendas', 'contagem', 'relatorio'];
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  async function abrir({ w = 360, cargo = 'mestre', modo = 'novo', min = null, ini = 'home', abas = null } = {}) {
    const cel = w < 1000, ctx = await b.newContext({ viewport: { width: w, height: cel ? 780 : 768 }, isMobile: cel, hasTouch: cel, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2027-01-04T10:00:00');
    await ctx.route(/^https?:/, r => r.abort());
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await ctx.addInitScript(([m, c]) => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo: c, loja: 'GERAL', ts: Date.now(), permissoes: { master: true } })); localStorage.setItem('gn_lj_enxuto', m); localStorage.setItem('gn_fichas_oficial', 'novo'); localStorage.setItem('gn_lj_menu', 'novo'); localStorage.setItem('gn_lj_pc', 'novo'); }, [modo, cargo]);
    const p = await ctx.newPage(); p.setDefaultTimeout(9000); const erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    await p.goto('file://' + LOJAS);
    await p.waitForFunction(() => { try { return typeof goTab === 'function' && typeof render === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.evaluate(c => { _notaFiscalPendenciasAtivas = []; _entregasVencidasAtivas = []; _barrisSemPendente = false; loja = 'PEDREIRA'; usuarioAtual = { nome: 'Teste', cargo: c.cargo, loja: 'GERAL' }; abasPermitidas = c.abas;
      const k = lojaKey(); estIniAll[k] = { TOMATE: 12 }; vendasAll[k] = { P1: 3 }; contAll[k] = { TOMATE: 7 }; if (c.min) minAll[loja] = { TOMATE: c.min }; else minAll[loja] = {}; tab = c.ini; render(); }, { cargo, min, ini, abas });
    await p.waitForTimeout(250);
    return { ctx, p, erros };
  }
  const ver = p => p.evaluate(v => ({ nav: v.filter(t => { const e = document.getElementById('nav-' + t); return e && e.style.display !== 'none'; }), menu: v.filter(t => window._ljMenu.visivel(t)), tab, atalho: !!document.querySelector('.fluxo-antigo-mestre'),
    stats: [...document.querySelectorAll('.stats-grid .stat-lbl')].map(x => x.textContent.trim()), larg: document.documentElement.scrollWidth <= innerWidth + 1 }), VELHAS);
  await Promise.all([360, 1366].map(async w => {
    const onde = w < 1000 ? 'celular' : 'computador';
    const a = await abrir({ w });
    if (!(await a.p.evaluate(() => typeof LJ_ENXUTO !== 'undefined'))) { check(onde + ': tela nova (contraprova esperada no arquivo antigo)', false); return; }
    let r = await ver(a.p);
    check(onde + ': nem o mestre vê mais Vendas, Contagem e Relatório no menu', !r.nav.length && !r.menu.length, r);
    check(onde + ': o atalho "Só mestre" da Home sai', !r.atalho);
    check(onde + ': sem mínimo preenchido, o "Alertas" sempre 0 sai', r.stats.join('|') === 'Insumos|Entradas', r.stats);
    check(onde + ': nada passa da largura', r.larg);
    const pulo = await a.p.evaluate(v => v.map(t => { goTab('home'); goTab(t); return tab; }), VELHAS);
    check(onde + ': por atalho também não abre', pulo.every(t => t === 'home'), pulo);
    const resto = await a.p.evaluate(() => ['pedido', 'estoque', 'entradas', 'entrega', 'transf', 'barris', 'avarias', 'fichas', 'gestao'].filter(t => { goTab('home'); goTab(t); return tab !== t || document.getElementById('content').innerText.trim().length < 20; }));
    check(onde + ': as outras abas abrem como antes', !resto.length, resto);
    const est = await a.p.evaluate(() => { goTab('estoque'); return { min: !!document.querySelector('[onclick="abrirModalMinimos()"]'), alerta: [...document.querySelectorAll('#content button')].some(x => x.textContent.trim() === 'Com alerta'), fichas: !!document.querySelector("#content [onclick=\"goTab('fichas')\"]"), av: !!document.querySelector("#content [onclick=\"goTab('avarias')\"]") }; });
    check(onde + ': no Estoque saem só o "⚙️ Mínimos" e o filtro "Com alerta", vazios; Fichas e Avarias ficam', !est.min && !est.alerta && est.fichas && est.av, est);
    const guia = await a.p.evaluate(() => { goTab('guia'); return [!!document.getElementById('guia-vendas'), !!document.getElementById('guia-contagem'), !!document.getElementById('guia-relatorio'), !!document.getElementById('guia-estoque'), !!document.getElementById('guia-entrega')].join(); });
    check(onde + ': o guia não ensina mais as telas que saíram', guia === 'false,false,false,true,true', guia);
    check(onde + ': os dados lançados continuam no aparelho', await a.p.evaluate(() => { const k = lojaKey(); return vendasAll[k].P1 === 3 && contAll[k].TOMATE === 7; }));
    check(onde + ': sem erro na página', !a.erros.filter(e => !/createClient|supabase/i.test(e)).length, a.erros); await a.ctx.close();

    const s = await abrir({ w, ini: 'contagem' }); r = await ver(s.p); check(onde + ': quem tinha parado na Contagem abre na Home', r.tab === 'home', r); await s.ctx.close();
    const m = await abrir({ w, min: 50 }); r = await ver(m.p);
    const mm = await m.p.evaluate(() => { goTab('estoque'); return !!document.querySelector('[onclick="abrirModalMinimos()"]'); });
    check(onde + ': onde houver mínimo preenchido, o alerta e o ajuste continuam', r.stats.join('|') === 'Insumos|Entradas|Alertas' && mm, [r.stats, mm]); await m.ctx.close();
    const g = await abrir({ w, cargo: 'gerente', abas: ['home', 'pedido', 'estoque', 'entradas', 'vendas', 'relatorio'] }); r = await ver(g.p);
    check(onde + ': a loja continua sem as três, mesmo com a aba marcada no cadastro', !r.nav.length && !r.menu.length, r); await g.ctx.close();
    const v = await abrir({ w, modo: 'antigo' }); r = await ver(v.p);
    const va = await v.p.evaluate(() => { goTab('contagem'); const t = tab; goTab('estoque'); return [t, !!document.querySelector('[onclick="abrirModalMinimos()"]')]; });
    check(onde + ": 'antigo' devolve tudo ao mestre", r.nav.length === 3 && r.atalho && r.stats.length === 3 && va[0] === 'contagem' && va[1], [r, va]); await v.ctx.close();
  }));
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
