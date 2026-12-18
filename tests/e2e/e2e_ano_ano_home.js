// 📅 Este ano × ano passado na Home da loja (18/12/2026). Pedido do dono: "Na home das lojas,
// ao lado do card das avaliações do Google, podemos colocar o comparativo anual mês a mês, pra
// saber se crescemos ou não (…). Inclusive ter a informação quando for o mês com feriado e data
// especial como dia das mães, Carnaval, pra que possam preparar a equipe adequadamente."
//
// O que esta suíte cobra (Bangu, com a venda gerada por um padrão conhecido de dia da semana):
//  - dez/2026 (não existe 2025 no sistema): quadradinho "jan/27" com a próxima data, card dizendo
//    que a comparação começa em janeiro de 2027, datas de dezembro e janeiro (Ano Novo de 2026
//    com a loja fechada), 2026 mês a mês;
//  - jan/2027: 2026 só tem o TOTAL de janeiro (a loja lançou) → os dias 1 a 17 são estimados pelo
//    peso do dia da semana; a conta bate com a feita aqui à parte; meta +10% em âmbar/verde;
//  - ago/2027: agosto de 2026 está inteiro no Check-list → compara os dias 1 a 17 reais;
//    Dia dos Pais passado mostra o de 2027 contra o de 2026;
//  - março e abril de 2027 avisam que a Páscoa mudou de mês; maio/junho o Corpus Christi;
//  - quem vê: gerente e sub da loja, mestre olhando a loja; não veem: cozinheiro, mestre em
//    "Todas as lojas", Maglia, loja inativa (mostrar=false);
//  - falha de rede: nada aparece e nenhum erro de página;
//  - o quadradinho vem logo depois do Google, e tocar abre a gaveta com o card.
//
// Contraprova: no origin/main não existe _renderAnualHome nem gn-ano-ano.js — para no 1º passo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };

// ── Venda de exemplo da Bangu ─────────────────────────────────────────────────────────
// Check-list começa em 10/07/2026. Dia = 12.000 × peso do dia da semana; a partir de
// 01/02/2027 tudo × 1,08 (cresceu 8%). Jan–jul/2026 vêm do que a loja lançou (valores reais).
const FATOR = [1.6, 0.7, 0.75, 0.8, 0.9, 1.2, 1.5];          // Dom..Sáb
const iso = d => d.toISOString().slice(0, 10);
const dsem = i => new Date(i + 'T12:00:00Z').getUTCDay();
const venda = i => Math.round(12000 * FATOR[dsem(i)] * (i >= '2027-02-01' ? 1.08 : 1) * 100) / 100;
function diasEntre(a, b) { const o = []; const d = new Date(a + 'T12:00:00Z'); while (iso(d) <= b) { o.push(iso(d)); d.setUTCDate(d.getUTCDate() + 1); } return o; }
const HIST = [
  ['mes', '2026-01', 500673.82], ['mes', '2026-02', 462240.62], ['mes', '2026-03', 489153.28], ['mes', '2026-04', 399657.17],
  ['mes', '2026-05', 532255.91], ['mes', '2026-06', 438695.01], ['mes', '2026-07', 420492.78],
  ['data', '2026-01-20', 25141.75], ['data', '2026-02-17', 19085], ['data', '2026-04-03', 11610.39], ['data', '2026-04-05', 24893.59],
  ['data', '2026-05-10', 72036.21], ['data', '2026-06-12', 47915.98],
].map(([tipo, ref, valor]) => ({ loja: 'Bangu', tipo, ref, valor, fechada: false }))
  .concat([{ loja: 'Bangu', tipo: 'data', ref: '2026-01-01', valor: null, fechada: true }]);

function rotas(ctx, hoje, falhar) {
  const ate = iso(new Date(new Date(hoje + 'T12:00:00Z').getTime() - 864e5));   // venda lançada até ontem
  const diario = diasEntre('2026-07-10', ate).map(d => ({ loja: 'Bangu', data: d, total: venda(d) }));
  return ctx.route('**/rest/v1/**', async r => {
    const u = r.request().url(), body = r.request().postDataJSON() || {};
    const json = j => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
    if (falhar && /gn_venda_|gn_comparativo/.test(u)) return r.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
    if (/rpc\/gn_venda_mensal/.test(u)) {
      const por = {};
      diario.filter(x => x.data >= body.p_de && x.data <= body.p_ate).forEach(x => {
        const k = x.data.slice(0, 7), o = por[k] || (por[k] = { loja: 'Bangu', mes: k, total: 0, dias: 0, primeiro: x.data, ultimo: x.data });
        o.total += x.total; o.dias++; o.ultimo = x.data;
      });
      return json(Object.values(por));
    }
    if (/rpc\/gn_venda_dias/.test(u)) { const s = new Set(body.p_datas || []); return json(diario.filter(x => s.has(x.data))); }
    if (/rpc\/gn_venda_inicio/.test(u)) return json([{ loja: 'Bangu', primeiro: '2026-07-10' }, { loja: 'Caxias', primeiro: '2026-07-27' }]);
    if (/gn_venda_historico/.test(u)) return json(/loja=eq\.Bangu/.test(u) ? HIST : []);
    if (/gn_comparativo_pct/.test(u)) return json(/loja=eq\.Bangu/.test(u) && /ano=eq\.2027/.test(u) ? [{ loja: 'Bangu', ano: 2027, pct: 10 }] : []);
    return json([]);
  });
}

async function abrir(browser, hoje, falhar) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, hoje + 'T10:00:00');
  await rotas(ctx, hoje, falhar);
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'masterLoja', '_anualHome'], ['_homeTile', '_homeOrganizar', '_renderAnualHome', '_homeTileToggle']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta o código novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  await page.evaluate(() => {
    document.getElementById('home-screen').style.display = 'block';
    ['BANGU', 'CAXIAS', 'MAGLIA', 'CAMPO GRANDE'].forEach(l => { if (!LOJAS_LISTA.includes(l)) LOJAS_LISTA.push(l); });
    window.open = () => ({ opener: 1 });
  });
  return { ctx, page, erros };
}
// Desenha e espera o número chegar (a busca é assíncrona).
const render = (page, sess, isMaster, mLoja, mostrar) => page.evaluate(async ({ sess, isMaster, mLoja, mostrar }) => {
  masterLoja = mLoja || null;
  Object.keys(_anualHome).forEach(k => delete _anualHome[k]);
  _renderGoogleHome(mostrar !== false, sess, isMaster);
  _renderAnualHome(mostrar !== false, sess, isMaster);
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 50));
    const c = Object.values(_anualHome)[0];
    if (!c || !c.carregando) break;
  }
  await new Promise(r => setTimeout(r, 50));
  _homeOrganizar();
  const t = document.querySelector('#home-sec-resultado .home-tile[data-tile="anual"]');
  const card = document.getElementById('anual-home-card');
  const ordem = [...document.querySelectorAll('#home-sec-resultado .home-tile')].map(x => x.dataset.tile);
  return { tile: t ? t.textContent.replace(/\s+/g, ' ').trim() : null, card: card ? card.textContent.replace(/\s+/g, ' ').trim() : '',
    info: card && card.dataset.homeTile ? JSON.parse(card.dataset.homeTile || '{}') : null, ordem };
}, { sess, isMaster, mLoja, mostrar });
const GERENTE = { id: 7, nome: 'Ana', loja: 'BANGU', cargo: 'gerente' };
const brl = v => Math.round(v);

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});

  // ── 1. Dezembro de 2026: não existe 2025 no sistema ─────────────────────────────────
  {
    const { ctx, page, erros } = await abrir(browser, '2026-12-17');
    check('gn-ano-ano.js carregou', await page.evaluate(() => !!window.gnAnoAno && !!window.gnVendaHist));
    const r = await render(page, GERENTE, false);
    check('dez/2026: gerente vê o quadradinho "Ano × ano passado"', /Ano × ano passado/.test(r.tile || ''), r.tile);
    check('dez/2026: o número diz que começa em jan/27', /jan\/27/.test(r.tile || ''), r.tile);
    check('dez/2026: o detalhe é a próxima data (Véspera de Natal, qui 24/12)', /Qui 24\/12 · Véspera de Natal/.test(r.tile || ''), r.tile);
    check('dez/2026: o card avisa que a comparação começa em janeiro de 2027', /começa em janeiro de 2027/.test(r.card), r.card.slice(0, 300));
    check('dez/2026: lista Natal e Réveillon (este mês) e Ano Novo e São Sebastião (próximo)',
      /Natal/.test(r.card) && /Réveillon/.test(r.card) && /Ano Novo/.test(r.card) && /São Sebastião/.test(r.card), r.card);
    check('dez/2026: Ano Novo de 2027 lembra que em 01/01/2026 a loja não abriu', /Em Qui 01\/01\/2026 a loja não abriu/.test(r.card), r.card);
    check('dez/2026: São Sebastião 2027 mostra quanto vendeu em 20/01/2026', /Em Ter 20\/01\/2026: R\$ 25 mil/.test(r.card), r.card);
    check('dez/2026: 2026 mês a mês tem janeiro (lançado pela loja) e novembro (Check-list)',
      /jan.*R\$ 501 mil/.test(r.card) && /nov/.test(r.card), r.card.slice(-900));
    check('o quadradinho vem logo depois do Google', r.ordem.indexOf('anual') === r.ordem.indexOf('google') + 1, r.ordem.join(','));
    // tocar abre a gaveta com o card
    const g = await page.evaluate(async () => {
      document.querySelector('#home-sec-resultado .home-tile[data-tile="anual"]').click();
      await new Promise(r => setTimeout(r, 30));
      const c = document.getElementById('anual-home-card');
      return { aberto: _homeTileAberto, naGaveta: !!c.closest('.home-tiles-gaveta'), visivel: c.style.display !== 'none' };
    });
    check('tocar abre a gaveta com o card', g.aberto === 'anual' && g.naGaveta && g.visivel, JSON.stringify(g));

    // Quem vê e quem não vê.
    check('sub da loja vê', !!(await render(page, { id: 8, nome: 'Bia', loja: 'BANGU', cargo: 'sub_gerente' }, false)).tile);
    check('cozinheiro não vê', (await render(page, { id: 9, nome: 'Zé', loja: 'BANGU', cargo: 'cozinheiro' }, false)).tile === null);
    check('mestre em "Todas as lojas" não vê', (await render(page, { id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre' }, true, null)).tile === null);
    check('mestre olhando a Bangu vê', !!(await render(page, { id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre' }, true, 'BANGU')).tile);
    check('Maglia não vê (não citada no pedido)', (await render(page, { id: 3, nome: 'Lu', loja: 'MAGLIA', cargo: 'gerente' }, false)).tile === null);
    check('loja inativa (mostrar=false) não vê', (await render(page, { id: 2, nome: 'Cris', loja: 'CAMPO GRANDE', cargo: 'gerente' }, false, null, false)).tile === null);
    check('dez/2026: nenhum erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ── 2. Janeiro de 2027: 2026 só tem o total de janeiro → estimado ─────────────────────
  {
    const { ctx, page, erros } = await abrir(browser, '2027-01-18');
    const r = await render(page, GERENTE, false);
    // Conta à parte: o peso de cada dia é FATOR (o perfil das 12 semanas é o próprio padrão).
    // O pedaço é o dos MESMOS dias da semana de 01–17/01/2027 (peso de 2027 sobre o mês de 2026).
    const jan26 = diasEntre('2026-01-01', '2026-01-31');
    const peso = jan26.reduce((a, d) => a + FATOR[dsem(d)], 0), ate17 = diasEntre('2027-01-01', '2027-01-17').reduce((a, d) => a + FATOR[dsem(d)], 0);
    const v0 = 500673.82 * ate17 / peso;
    const v1 = diasEntre('2027-01-01', '2027-01-17').reduce((a, d) => a + venda(d), 0);
    const pct = (v1 / v0 - 1) * 100;
    const M = await page.evaluate(() => { const c = Object.values(_anualHome)[0]; return c && c.R && c.R.mtd; });
    check('jan/2027: compara os dias 1 a 17 (último dia lançado)', M && M.D === 17, JSON.stringify(M));
    check('jan/2027: 2026 é estimado (só há o total do mês lançado pela loja)', M && M.tipo === 'estimado');
    check('jan/2027: o pedaço estimado de 2026 bate com a conta à parte (peso do dia da semana)', M && Math.abs(M.v0 - v0) < 1, `${M && M.v0} × ${v0}`);
    check('jan/2027: 2027 até dia 17 bate', M && Math.abs(M.v1 - v1) < 0.01, `${M && M.v1} × ${v1}`);
    const pTxt = (pct >= 0 ? '+' : '−') + Math.abs(pct).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
    check(`jan/2027: quadradinho mostra ${pTxt} · jan até dia 17 · estimado`, (r.tile || '').includes(pTxt) && /jan até dia 17 · estimado/.test(r.tile || ''), r.tile);
    const corEsperada = pct < 0 ? 'red' : (pct < 10 ? 'amber' : 'green');
    check(`jan/2027: cor pela meta de +10% (${corEsperada})`, r.info && r.info.cor === corEsperada, JSON.stringify(r.info));
    check('jan/2027: o card explica a estimativa e mostra a meta', /mesmos dias da semana foi estimado pelo peso de cada dia da semana/.test(r.card) && /Meta de 2027: \+10%/.test(r.card), r.card.slice(0, 500));
    check('jan/2027: datas do mês seguinte (fevereiro) trazem o Carnaval com o feriadão',
      /Ter 09\/02 · Carnaval \(Terça\)/.test(r.card) && /feriadão de sábado à Quarta de Cinzas/.test(r.card) && /Em Ter 17\/02\/2026: R\$ 19 mil/.test(r.card), r.card);
    const mov = await page.evaluate(() => { const c = document.getElementById('anual-home-card');
      return [...c.querySelectorAll('.anual-movida')].map(x => x.previousElementSibling && x.textContent); });
    check('jan/2027: a Páscoa aparece mudando de abril (2026) para março (2027)',
      mov.some(t => /Páscoa caiu neste mês \(em 2026 foi em abr\)/.test(t)) && mov.some(t => /Páscoa saiu deste mês \(em 2027 é em mar\)/.test(t)), mov.join(' | '));
    check('jan/2027: Corpus Christi muda de junho (2026) para maio (2027)', mov.some(t => /Corpus Christi caiu neste mês \(em 2026 foi em jun\)/.test(t)), mov.join(' | '));
    check('jan/2027: nenhum erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ── 3. Agosto de 2027: agosto de 2026 está inteiro no Check-list → dias reais ──────────
  {
    const { ctx, page, erros } = await abrir(browser, '2027-08-18');
    const r = await render(page, GERENTE, false);
    // Mesmos dias da semana: 01–17/08/2027 × 02–18/08/2026 (364 dias antes).
    const v0 = diasEntre('2026-08-02', '2026-08-18').reduce((a, d) => a + venda(d), 0);
    const v1 = diasEntre('2027-08-01', '2027-08-17').reduce((a, d) => a + venda(d), 0);
    const M = await page.evaluate(() => { const c = Object.values(_anualHome)[0]; return c && c.R && c.R.mtd; });
    check('ago/2027: compara dias reais (o Check-list cobre agosto de 2026)', M && M.tipo === 'real', JSON.stringify(M));
    check('ago/2027: o card diz quais dias de 2026 (02/08 a 18/08)', /2026 com os mesmos dias da semana: 02\/08 a 18\/08/.test(r.card), r.card.slice(0, 400));
    check('ago/2027: sem aviso de data de um lado só (Dia dos Pais está nos dois)', !/só entra em/.test(r.card), r.card.slice(0, 600));
    check('ago/2027: 2026 (02 a 18/08) bate com a soma dos dias', M && Math.abs(M.v0 - v0) < 0.01, `${M && M.v0} × ${v0}`);
    check('ago/2027: 2027 dias 1 a 17 bate', M && Math.abs(M.v1 - v1) < 0.01, `${M && M.v1} × ${v1}`);
    check('ago/2027: o quadradinho não diz "estimado"', !/estimado/.test(r.tile || '') && /ago até dia 17/.test(r.tile || ''), r.tile);
    const pais26 = venda('2026-08-09'), pais27 = venda('2027-08-08');
    const pPais = (pais27 / pais26 - 1) * 100;
    check('ago/2027: Dia dos Pais (dom 08/08) já passou e mostra 2027 contra 2026',
      /Dom 08\/08 · Dia dos Pais/.test(r.card) && /Em Dom 09\/08\/2026: R\$ 19 mil/.test(r.card) && new RegExp('2027: R\\$ ' + brl(pais27 / 1e3) + ' mil').test(r.card)
        && r.card.includes('+' + pPais.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'), r.card);
    check('ago/2027: Dia dos Pais de 2026 tem o "× um dia médio do mês"', /Dia dos Pais.*× um dia médio do mês/.test(r.card), r.card);
    check('ago/2027: setembro já aparece (Independência, ter 07/09)', /Ter 07\/09 · Independência/.test(r.card), r.card);
    const linhas = await page.evaluate(() => {
      const R = Object.values(_anualHome)[0].R;
      return R.meses.map(x => ({ m: x.m, v0: x.v0, v1: x.v1, varPct: x.varPct, fonte0: x.fonte0 }));
    });
    const jul = linhas[6], fev = linhas[1];
    check('ago/2027: julho de 2026 vem do total lançado pela loja (o Check-list só tinha do dia 10)', jul.fonte0 === 'loja' && jul.v0 === 420492.78, JSON.stringify(jul));
    const fev27 = diasEntre('2027-02-01', '2027-02-28').reduce((a, d) => a + venda(d), 0);
    check('ago/2027: fevereiro fechado compara o mês inteiro', Math.abs(fev.v1 - fev27) < 0.01 && Math.abs(fev.varPct - (fev27 / 462240.62 - 1) * 100) < 1e-6, JSON.stringify(fev));
    check('ago/2027: meses que ainda não chegaram não têm número de 2027', linhas.slice(8).every(x => x.v1 == null));
    check('ago/2027: nenhum erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ── 3b. Dezembro de 2027 até dia 24: o Natal de 2026 (25/12) cai no pedaço de 2026 e o de
  //        2027 ainda não chegou → aviso de que o % fica puxado para baixo.
  {
    const { ctx, page, erros } = await abrir(browser, '2027-12-25');
    const r = await render(page, GERENTE, false);
    const M = await page.evaluate(() => { const c = Object.values(_anualHome)[0]; return c && c.R && c.R.mtd; });
    check('dez/2027: compara 01–24/12/2027 com 02–25/12/2026', M && M.de0 === '2026-12-02' && M.ate0 === '2026-12-25', JSON.stringify(M && { de0: M.de0, ate0: M.ate0 }));
    check('dez/2027: avisa que o Natal só entra em 2026 e o % fica puxado para baixo',
      /Natal só entra em 2026 — o % deste pedaço fica puxado para baixo/.test(r.card), r.card.slice(0, 700));
    check('dez/2027: nenhum erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ── 4. Falha de rede: nada aparece, sem erro ────────────────────────────────────────────
  {
    const { ctx, page, erros } = await abrir(browser, '2027-01-18', true);
    const r = await render(page, GERENTE, false);
    check('sem rede: não aparece quadradinho nem card', r.tile === null && r.card === '', JSON.stringify(r).slice(0, 300));
    check('sem rede: nenhum erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
