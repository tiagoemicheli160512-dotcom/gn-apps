// Painel › 🗂 Abas no celular: o alto em duas linhas (gn-painel-topo.js, 01/01/2027).
// Pedido do Tiago, prévia aprovada com "Montar as quatro em ordem". Cobra, em TODAS as abas:
//  - o conteúdo da aba começa bem mais alto, a aba atual e o "Trocar" continuam, nada passa da borda e não há erro;
//  - o 📋 abre e fecha o Acompanhamento de sempre; "Recentes" está dentro do "Trocar ▾";
//  - o botão Relatório toca no WhatsApp, no PDF e nas caixas de loja de sempre; o voltar do celular fecha a folha;
//  - explicação comprida abre inteira com um toque; aviso não encolhe;
//  - Hoje, Rede, Lojas, loja específica, computador e gn_painel_alto = 'antigo' ficam como antes.
// Contraprova: contra o origin/main (ARQ_HOME=...) falha: não existe _painelAlto. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html'), FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 600)); };
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, modo) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: FOTOS ? 2 : 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: w < 768 });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T13:00:00-03:00');
    await ctx.addInitScript(m => { try { const s = (k, v) => localStorage.setItem(k, v); s('gn_painel_modo', 'abas'); s('gn_painel_aba', 'abas'); s('gn_painel_idx', 'novo'); s('gn_painel_alto', m); s('gn_tema', 'claro'); } catch (e) {} }, modo || 'novo');
    await ctx.route(u => !/^file:/.test(u.href), r => /rest\/v1/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : r.abort());
    const page = await ctx.newPage(); page.setDefaultTimeout(8000); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + HOME); await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', 'DASH_GRUPOS'], ['renderDashboard', 'showHome', '_homeOrganizar', '_painelAbasAplicar']);
    await page.evaluate(async () => {
      window.gnPresencaGuardiao = () => {}; _loadDashAll = async () => {}; _syncMetas = async () => {}; _gateTravar = () => {}; _cienteTravar = () => {};
      session = { id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true }, ts: Date.now() }; masterLoja = null;
      const fat = {}, prev = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 30000 + i * 9000; prev[k] = fat[k] * (i % 3 ? .9 : 1.1); });
      window.__d = () => { _dashFat = fat; _dashFatPrev = prev; _dashFatDia = { '2026-12-28': 155000, '2026-12-29': 137000 }; _dashPer = 'sem'; _dashSem10Per = {}; _dashChk = new Set(LOJAS_LISTA.slice(2)); _dashAlertasUrgentes = []; _dashManut = { BANGU: 4, CAXIAS: 7 }; _dashManutCrit = 3; };
      _dashMetaDe = k => (k === LOJA_FORA_CONSOLIDADO ? 0 : 75000); __d(); showHome(session); await new Promise(r => setTimeout(r, 500)); __d(); renderDashboard();
      const g = document.getElementById('aviso-guia-bar'); if (g) g.style.display = 'none';
      const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso{display:none!important}*{transition:none!important;animation:none!important}'; document.head.appendChild(s); });
    return { ctx, page, erros };
  }
  const ir = async (page, t, ms) => { await page.evaluate(t => { _setDashTab(t); scrollTo(0, 0); }, t); await page.waitForTimeout(ms || 130); };
  // Onde começa o que é da aba: logo depois da barra.
  const medir = page => page.evaluate(() => { const b = document.querySelector('#dash-section .pi-barra').getBoundingClientRect(), F = [];
    document.querySelectorAll('#dash-section .dash-wrap *, #hero *').forEach(e => { const q = e.getBoundingClientRect(); if (q.width && q.height && q.right > innerWidth + 1 && !e.closest('[style*="overflow-x:auto"],[style*="overflow-x: auto"],svg,.hero-bg,.dash-dia-scroll')) { let p = e.parentElement, rola = false; while (p && !rola) { rola = /auto|scroll|hidden/.test(getComputedStyle(p).overflowX) && p !== document.body && p.getBoundingClientRect().right <= innerWidth + 1; p = p.parentElement; } if (!rola) F.push(e.tagName + '.' + e.className + ' ' + Math.round(q.right)); } });
    return { fim: Math.round(b.bottom + scrollY), fora: F.slice(0, 3), larg: document.documentElement.scrollWidth }; });
  const A = await abrir(390, 'antigo');
  if (!(await A.page.evaluate(() => !!window._painelAlto))) { check('o alto novo existe neste arquivo', false); console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(1); }
  const abas = await A.page.evaluate(() => DASH_GRUPOS.flatMap(g => g.abas.map(a => a[0])));
  const P = await abrir(390);
  const largs = [[P, 390], [await abrir(320), 320], [await abrir(412), 412]];
  await ir(A.page, 'fat'); await ir(P.page, 'fat'); const a = await medir(A.page), n = await medir(P.page);
  check(`o conteúdo começa mais alto (${a.fim} → ${n.fim} px)`, n.fim <= 205 && a.fim - n.fim >= 120, [a, n]);
  check("'antigo' fica como antes", await A.page.evaluate(() => !document.body.classList.contains('pz-on') && !document.querySelector('.pz-ac,.pz-rel,.pz-ler') && document.querySelector('.pi-acomp').offsetHeight > 0 && document.querySelector('.hero-saudacao').offsetHeight > 0)); await A.ctx.close();
  if (FOTOS) for (const t of ['fat', 'carnes', 'cancel', 'vendidos']) { await ir(P.page, t, 300); await P.page.screenshot({ path: `${FOTOS}/pa-${t}.png` }); }
  await Promise.all(largs.map(async ([x, w]) => { const ruins = [], resto = []; for (const t of abas) { await ir(x.page, t); const m = await medir(x.page); if (m.fora.length || m.larg > w + 1) ruins.push([t, m]);
      const r = await x.page.evaluate(() => [...document.querySelectorAll('#dash-section .dash-wrap button')].filter(b => b.offsetParent && !b.closest('#painel-topo') && /^(📲 WhatsApp|📄📲 PDF no Whats)$/.test(b.textContent.replace(/\s+/g, ' ').trim())).length); if (r > 1) resto.push(t); }
    check(w + ' px: nas ' + abas.length + ' abas, nada passa da borda', !ruins.length, ruins); check(w + ' px: relatório sempre num botão só', !resto.length, resto); check(w + ' px: sem erro', !x.erros.length, x.erros.slice(0, 4)); }));
  const p = P.page; await ir(p, 'fat');
  check('a aba atual e o Trocar continuam, com 44 px ou mais', await p.evaluate(() => { const r = document.querySelector('.pi-qual').getBoundingClientRect(), c = document.querySelector('.pz-ac').getBoundingClientRect(); return r.height >= 44 && c.height >= 44 && c.width >= 44 && c.right <= innerWidth && /Faturamento/.test(document.querySelector('.pi-qual').textContent); }));
  await p.tap('.pz-ac'); await p.waitForTimeout(100); check('📋 abre o Acompanhamento de sempre', await p.evaluate(() => document.getElementById('painel-topo').offsetHeight > 0 && document.querySelector('.pz-ac').getAttribute('aria-expanded') === 'true'));
  await p.tap('.pz-ac'); await p.waitForTimeout(100); check('e fecha', await p.evaluate(() => !document.getElementById('painel-topo').offsetHeight));
  await ir(p, 'carnes'); await ir(p, 'fat'); await p.tap('.pi-qual'); check('Recentes dentro do Trocar', await p.evaluate(() => document.querySelector('.pi-grade-rec [data-pi-aba]').getAttribute('data-pi-aba') === 'carnes')); if (FOTOS) await p.screenshot({ path: FOTOS + '/pa-trocar.png' });
  await p.tap('.pi-grade-rec [data-pi-aba]'); await p.waitForTimeout(150); check('tocar na recente troca de aba', await p.evaluate(() => _dashTab === 'carnes'));
  // Relatório: as mesmas funções, com as mesmas lojas
  const alvo = await p.evaluate(async abas => { for (const t of abas) { _setDashTab(t); await new Promise(r => setTimeout(r, 200)); if (document.querySelector('.dash-wrap input[onchange*="LojaToggle"]') && document.querySelector('.dash-wrap .pz-rel')) return t; } return null; }, abas);
  check('há aba com escolha de loja no relatório', !!alvo, alvo);
  if (alvo) { const ligou = await p.evaluate(() => { window.__c = []; document.querySelectorAll('.dash-wrap button.pz-some').forEach(b => { const o = b.getAttribute('onclick'); window[o.replace(/\(.*/, '')] = () => __c.push([o, [...document.querySelectorAll('input[onchange*="LojaToggle"]')].filter(x => x.checked).map(x => x.value)]); }); return document.querySelectorAll('.dash-wrap button.pz-some').length; });
    await p.tap('.pz-rel'); await p.waitForTimeout(80); await p.tap('#pz-folha [data-l="1"]'); if (FOTOS) await p.screenshot({ path: FOTOS + '/pa-relatorio.png' });
    await p.goBack(); await p.waitForTimeout(150); check('o voltar do celular fecha a folha e fica na aba', await p.evaluate(t => !document.querySelector('#pz-folha.open') && _dashTab === t, alvo));
    check('a loja escolhida aparece no botão', /: 1 loja/.test(await p.textContent('.pz-rel')), await p.textContent('.pz-rel'));
    await p.tap('.pz-rel'); await p.waitForTimeout(80); const nb = await p.locator('#pz-folha [data-b]').count(); await p.tap('#pz-folha [data-b="0"]'); await p.waitForTimeout(150);
    const c = await p.evaluate(() => __c); check('o botão chama o relatório de sempre, uma vez, com a loja marcada', nb === ligou && c.length === 1 && /Wpp/.test(c[0][0]) && c[0][1].length === 1, [c, nb, ligou]); }
  const ler = await p.evaluate(async abas => { for (const t of abas) { _setDashTab(t); await new Promise(r => setTimeout(r, 150)); const d = document.querySelector('.pz-ler'); if (d) { const a = d.offsetHeight; d.click(); return [t, a, d.offsetHeight, d.textContent.length]; } } return null; }, abas);
  check('explicação comprida abre inteira com um toque', !!ler && ler[2] > ler[1], ler);
  await ir(p, 'vendidos', 250); const como = await p.evaluate(() => { const b = document.querySelector('.pz-como'), d = b && b.nextElementSibling; if (!d) return null; const a = d.offsetHeight; b.click(); return [a, d.offsetHeight, document.querySelectorAll('.pz-como').length]; });
  check('"Como ler estes números" abre a explicação de sempre', !!como && como[0] === 0 && como[1] > 50, como);
  check('Vendidos: os 7 dias aparecem, sem coluna cortada', await p.evaluate(() => [...document.querySelectorAll('#dash-section table')].filter(t => t.offsetParent && /Dom/.test(t.textContent)).every(t => t.getBoundingClientRect().right <= innerWidth)));
  for (const pa of ['hoje', 'rede', 'lojas']) { await p.tap(`#pa-menu [data-pa-ir="${pa}"], #pa-menu [data-pa="${pa}"], #pa-menu button:nth-child(${{ hoje: 1, rede: 2, lojas: 3 }[pa]})`); await p.waitForTimeout(150); check('na parte ' + pa + ' o alto é o de sempre', await p.evaluate(() => !document.body.classList.contains('pz-on') && document.querySelector('.hero-saudacao').offsetHeight > 0)); }
  for (const x of largs) await x[0].ctx.close();
  const C = await abrir(1000); check('no computador nada muda', await C.page.evaluate(() => !document.body.classList.contains('pz-on') && !document.querySelector('.pz-rel,.pz-ler'))); await C.ctx.close();
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
