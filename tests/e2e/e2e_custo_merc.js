// 💲 Preços da mercadoria (08/12/2026) — Painel › DRE › 📦 Estoque › 🖨 Relatórios › 💲 Preços.
// "Comparar semana a semana, e no mês, o que mais aumentou e o que diminuiu o preço… o que
// mais pesou." Cobra, com a rpc gn_custo_merc simulada:
//   · preço é da LOJA contra ela mesma — a armadilha da média da rede (Coca: Bangu compra
//     barato e muito antes, Guarulhos caro e muito agora → a média "sobe" 138% sem preço nenhum
//     mudar) dá efeito ZERO;
//   · efeito preço = (preço agora − antes) × qtd de agora; o resto do gasto é quantidade/mix;
//   · preço antes → agora só quando as lojas são da mesma região (RJ × SP não se mistura);
//   · loja e grupo filtram; mês × mês anterior com a série semana a semana; preço absurdo fica
//     fora da conta e aparece à parte; PDF / WhatsApp; erro de rede com "Tentar de novo".
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

const ITENS = [[10, 'Picanha', 'KG', 'CARNES'], [20, 'Coca-Cola lata cx 12', 'CX', 'BEBIDAS'], [30, 'Limão saco', 'SC', 'HORTIFRUTI'], [40, 'Item novo', 'UND', 'OUTROS']];
const L = (item, loja, sem, mes, q, v) => [item, loja, sem, mes, q, v, 1];
const LINHAS = [
  // semana 30/11 (anterior) × 07/12 (atual)
  L(10, 'bangu', '2026-11-30', '2026-11', 10, 600), L(10, 'bangu', '2026-12-07', '2026-12', 10, 700),
  L(10, 'guarulhos', '2026-11-30', '2026-11', 5, 400), L(10, 'guarulhos', '2026-12-07', '2026-12', 5, 400),
  L(20, 'bangu', '2026-11-30', '2026-11', 10, 100), L(20, 'bangu', '2026-12-07', '2026-12', 1, 10),
  L(20, 'guarulhos', '2026-11-30', '2026-11', 1, 30), L(20, 'guarulhos', '2026-12-07', '2026-12', 10, 300),
  L(30, 'caxias', '2026-11-30', '2026-11', 4, 400), L(30, 'caxias', '2026-12-07', '2026-12', 4, 320),
  L(40, 'bangu', '2026-12-07', '2026-12', 2, 50),
  // outubro × novembro (picanha da Bangu): 50 → 60 → 65 → (30/11) 60
  L(10, 'bangu', '2026-10-26', '2026-10', 10, 500), L(10, 'bangu', '2026-11-02', '2026-11', 10, 600), L(10, 'bangu', '2026-11-09', '2026-11', 10, 650),
];
const FORA = [['2026-12-08', 20, 'caxias', 1, 5280, 5280, 49.8], ['2026-11-18', 20, 'sao_goncalo', 1, 999, 999, 49.8]];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 360, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-08T10:00:00');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const cen = { chamadas: [], falhar: 1 };
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), u = decodeURIComponent(q.url()), j = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/gn_custo_merc/.test(u)) {
      const b = JSON.parse(q.postData() || '{}'); cen.chamadas.push(b);
      if (cen.falhar > 0) { cen.falhar--; return j({ message: 'falhou' }, 500); }
      return j({ de: b.p_de, ate: b.p_ate, itens: ITENS, linhas: LINHAS, fora: FORA });
    }
    if (q.method() !== 'GET') return j({}, 403);
    return j([]);
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.__rel = []; window.open = (u) => { window.__rel.push({ wpp: u }); return null; }; });
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  if (!(await page.evaluate(() => !!window.gnCustoMerc))) { console.log('FALHOU: não existe o relatório 💲 Preços neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }

  // ── Regra pura ─────────────────────────────────────────────────────────────────
  const pura = await page.evaluate(([itens, linhas, fora]) => {
    const M = window.gnCustoMerc, D = M.preparar({ itens, linhas, fora });
    const P = M.periodos({ tipo: 'semana', off: 0 }, '2026-12-08');
    const c = M.comparar(D, P.A, P.B, {});
    const cb = M.comparar(D, P.A, P.B, { loja: 'bangu' });
    const cg = M.comparar(D, P.A, P.B, { grupo: 'CARNES' });
    const it = (cc, id) => cc.itens.find(o => o.item === id) || {};
    const r = x => Math.round(x * 100) / 100;
    const Pm = M.periodos({ tipo: 'mes', off: -1 }, '2026-12-08'), cm = M.comparar(D, Pm.A, Pm.B, { loja: 'bangu' });
    return {
      P: [P.A.de, P.B.de, P.B.dAte, P.busca.de, P.busca.ate, P.emCurso],
      Pm: [Pm.A.de, Pm.B.de, Pm.B.label, Pm.A.label, Pm.semanas.join(','), Pm.busca.de, Pm.busca.ate],
      tot: [r(c.gastoA), r(c.gastoB), r(c.base), r(c.agora), r(c.impacto), r(c.efeitoQtd), r(c.gastoNovo), r(c.pct * 100)],
      pic: [r(it(c, 10).impacto), r(it(c, 10).pct * 100), it(c, 10).pA, it(c, 10).nLojas],
      coca: [r(it(c, 20).impacto), c.sobe.concat(c.desce).some(o => o.item === 20)],
      lim: [r(it(c, 30).impacto), r(it(c, 30).pct * 100), r(it(c, 30).pA), r(it(c, 30).pB)],
      sobe: c.sobe.map(o => o.item), desce: c.desce.map(o => o.item),
      bangu: [r(it(cb, 10).pA), r(it(cb, 10).pB), r(it(cb, 10).pct * 100), r(cb.impacto)],
      carnes: [cg.itens.map(o => o.item).join(','), r(cg.impacto)],
      mes: [r(it(cm, 10).impacto), r(it(cm, 10).pA), r(it(cm, 10).pB)],
      serie: M.serie(D, Pm.semanas, { loja: 'bangu' }).map(s => s.sem.slice(8) + ':' + Math.round(s.impacto)).join(' '),
      fora: M.foraDoPeriodo(D, P.B, {}).map(x => x.loja).join(','),
    };
  }, [ITENS, LINHAS, FORA]);
  check('semana: 07/12 (em curso) × 30/11; busca da segunda anterior até hoje', JSON.stringify(pura.P) === '["2026-11-30","2026-12-07","2026-12-13","2026-11-30","2026-12-08",true]', pura.P);
  check('mês anterior: Nov × Out, semanas de novembro, busca desde a segunda de 28/09', JSON.stringify(pura.Pm) === '["2026-10","2026-11","Nov/2026","Out/2026","2026-11-02,2026-11-09,2026-11-16,2026-11-23,2026-11-30","2026-09-28","2026-12-06"]', pura.Pm);
  check('totais: comprado 1.530 → 1.780; efeito preço +20 (base 1.710); quantidade/mix +230; item novo 50', JSON.stringify(pura.tot) === '[1530,1780,1710,1730,20,230,50,1.17]', pura.tot);
  check('Coca: Bangu e Guarulhos pagaram o MESMO preço — a média da rede "subiria" 138%, o efeito é zero', JSON.stringify(pura.coca) === '[0,false]', pura.coca);
  check('Picanha na rede: +R$ 100 (+10%), sem preço antes→agora porque mistura RJ e SP', JSON.stringify(pura.pic) === '[100,10,null,2]', pura.pic);
  check('Limão (Caxias): −R$ 80 (−20%), R$ 100 → R$ 80', JSON.stringify(pura.lim) === '[-80,-20,100,80]', pura.lim);
  check('subiu: Picanha; caiu: Limão', JSON.stringify(pura.sobe) === '[10]' && JSON.stringify(pura.desce) === '[30]', pura);
  check('só a Bangu: picanha R$ 60 → R$ 70 (+16,7%)', JSON.stringify(pura.bangu) === '[60,70,16.67,100]', pura.bangu);
  check('grupo CARNES: só a picanha', JSON.stringify(pura.carnes) === '["10",100]', pura.carnes);
  check('Nov × Out (Bangu): picanha R$ 50 → R$ 61,67 × 30 kg = +R$ 350', JSON.stringify(pura.mes) === '[350,50,61.67]', pura.mes);
  check('semana a semana: 02/11 +100, 09/11 +50, 16 e 23 sem compra, 30/11 sem semana anterior', pura.serie === '02:100 09:50 16:0 23:0 30:0', pura.serie);
  check('preço absurdo: só o da semana atual (Caxias 08/12), não o de 18/11', pura.fora === 'caxias', pura.fora);

  // ── Tela ─────────────────────────────────────────────────────────────────────
  await page.evaluate(() => {
    session = { id: 1, nome: 'Renata', cargo: 'supervisor', loja: 'GERAL', permissoes: { master: false } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _setDashTab('estoque');
    window.gnRelatorioPDF = (o) => window.__rel.push({ pdf: o }); window.gnRelatorioPDFCompartilhar = (o) => window.__rel.push({ pdfwpp: o });
  });
  await page.waitForSelector('[data-est-vista="rel"]', { timeout: 20000 });
  await page.click('[data-est-vista="rel"]');
  await page.waitForSelector('[data-rel-qual="precos"]', { timeout: 15000 });
  await page.click('[data-rel-qual="precos"]');
  const tx = (s) => page.evaluate((x) => (document.querySelector(x) || { innerText: '' }).innerText.replace(/\s+/g, ' '), s || '#estoque-painel');
  await page.waitForSelector('[data-precos-recarregar]', { timeout: 10000 }).catch(() => {});
  check('falha de rede: avisa e tem "Tentar de novo"', /Não deu pra carregar os preços/.test(await tx()), await tx());
  await page.click('[data-precos-recarregar]');
  await page.waitForSelector('.rel-precos', { timeout: 10000 });
  const t1 = await tx();
  check('a rpc recebe a busca da semana (30/11 até hoje)', JSON.stringify(cen.chamadas[cen.chamadas.length - 1]) === '{"p_de":"2026-11-30","p_ate":"2026-12-08"}', cen.chamadas);
  check('período: Semana de 07/12 × semana de 30/11', /Semana de 07\/12 a 13\/12\/2026 × semana de 30\/11/.test(await tx('.rel-periodo')), await tx('.rel-periodo'));
  check('KPIs: efeito preço +R$ 20, comprado R$ 1.780 (antes R$ 1.530), qtd/mix +R$ 230', /Efeito preço \+R\$ 20/i.test(t1) && /R\$ 1\.780 antes R\$ 1\.530/.test(t1) && /\+R\$ 230/.test(t1), t1);
  const sobe = await tx('.cm-sobe'), desce = await tx('.cm-desce');
  check('⬆️ Picanha +R$ 100 +10,0% (RJ+SP); ⬇️ Limão −R$ 80 −20,0% R$ 100,00 → R$ 80,00; Coca em nenhuma', /Picanha \+R\$ 100 \+10,0% RJ\+SP/.test(sobe) && /Limão saco −R\$ 80 −20,0% R\$ 100,00 → R\$ 80,00/.test(desce) && !/Coca/.test(sobe + desce), { sobe, desce });
  check('por grupo e por loja aparecem na rede', /Por grupo/.test(t1) && /CARNES/.test(await tx('.cm-grupos')) && /Bangu/.test(await tx('.cm-lojas')), t1);
  check('⚠️ preço absurdo à parte: Caxias, R$ 5.280,00 (normal R$ 49,80)', /1 entrega\(s\) com preço absurdo/.test(await tx('.cm-fora')) && /Caxias · Coca-Cola lata cx 12: R\$ 5\.280,00 \(normal R\$ 49,80\)/.test(await tx('.cm-fora')), await tx('.cm-fora'));

  await page.click('[data-rel-acao="pdf"]');
  const pdf = await page.evaluate(() => window.__rel.pop()); await page.evaluate(() => { window.__rel = []; });
  const op = (pdf && pdf.pdf) || {};
  check('📄 PDF: título, KPIs e as seções (subiu, caiu, grupo, loja, preço absurdo)', op.titulo === 'Preços da mercadoria — Rede' && (op.kpis || []).length === 3 && ['Subiu e mais pesou', 'Caiu — economia', 'Por grupo', 'Por loja', 'Fora da conta'].every(s => (op.html || '').includes(s)), { t: op.titulo, k: op.kpis });
  await page.click('[data-rel-acao="wpp"]');
  const wpp = decodeURIComponent(((await page.evaluate(() => window.__rel.pop())) || {}).wpp || '');
  check('📲 WhatsApp: efeito preço, quantidade/mix e o que mais pesou', /Efeito PREÇO: \+R\$ 20/.test(wpp) && /Quantidade\/mix: \+R\$ 230/.test(wpp) && /1\. Picanha — \+R\$ 100 \(\+10,0%\)/.test(wpp) && /1\. Limão saco — −R\$ 80/.test(wpp), wpp.slice(0, 600));

  // Loja e grupo
  await page.selectOption('.rel-loja', 'bangu'); await page.waitForSelector('.rel-precos');
  check('só a Bangu: Picanha R$ 60,00 → R$ 70,00/KG, sem "por loja"', /Picanha \+R\$ 100 \+16,7% R\$ 60,00 → R\$ 70,00\/KG/.test(await tx('.cm-sobe')) && !(await page.$('.cm-lojas')), await tx('.cm-sobe'));
  await page.selectOption('.rel-loja', ''); await page.waitForSelector('.rel-precos');
  await page.selectOption('.rel-grupo', 'HORTIFRUTI'); await page.waitForSelector('.rel-precos');
  check('grupo HORTIFRUTI: só o Limão, sem a picanha', /Limão/.test(await tx('.rel-precos')) && !/Picanha/.test(await tx('.rel-precos')) && !(await page.$('.cm-grupos')), await tx('.rel-precos'));
  await page.selectOption('.rel-grupo', '');

  // Mês
  await page.click('[data-rel-tipo="mes"]'); await page.waitForSelector('.rel-precos', { timeout: 10000 });
  await page.click('[data-rel-nav="-1"]'); await page.waitForFunction(() => /Nov\/2026/.test((document.querySelector('.rel-periodo') || {}).innerText || '') && document.querySelector('.rel-precos'), null, { timeout: 10000 });
  const serie = await tx('.cm-serie');
  check('Mês › anterior: Nov/2026 × Out/2026, a rpc busca 28/09–06/12', /Nov\/2026 × Out\/2026/.test(await tx('.rel-periodo')) && JSON.stringify(cen.chamadas[cen.chamadas.length - 1]) === '{"p_de":"2026-09-28","p_ate":"2026-12-06"}', cen.chamadas.slice(-1));
  check('…com a tabela semana a semana (02/11 +R$ 100, 09/11 +R$ 50)', /02\/11 R\$ 600 \+R\$ 100/.test(serie) && /09\/11 R\$ 650 \+R\$ 50/.test(serie), serie);

  check('360 px sem rolar de lado', await page.evaluate(() => document.documentElement.scrollWidth <= 362));
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
