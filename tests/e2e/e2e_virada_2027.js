// Virada de 2026 para 2027 no Gorjetas, na Gorjeta Mestra e no Check-list › Gestão.
//
// Pedido do Tiago (25/12/2026), "muito importante": tudo continuar funcionando 100% em 2027. O calendário é
// contínuo (28/12–03/01 = semana 51; 04/01/2027 = 52). Esta suíte cobra, com o relógio adiantado:
//  1. a semana do réveillon não é chamada de "semana passada" antes de acabar;
//  2. mês, ranking, alertas e total do ano são de UM ano só, com escolha 2026/2027;
//  3. rateio e saldo de cada semana dão o mesmo número em qualquer data;
//  4. trocar de loja com a leitura no ar não mistura as lojas; com edição por gravar, grava na loja certa;
//  5. Mestra: % do check-list, CMV e datas carregam, com o ano certo de cada dia;
//  6. Gestão: 2026 informado pela loja aparece, a data que muda de dia compara pelo nome, e o CMV só conta
//     nota da própria loja.
// Lojas reais só no nome; pessoas e valores inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
const MES = process.env.ARQ_MESTRA || CAMINHOS.pub('gn-comissoes-mestra.html');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const json = b => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
const dias = o => Array(7).fill('PRESENTE').map((x, i) => (o && o[i]) || x);
const SEM = (bruto, pessoas) => ({ brutos: Array(7).fill(bruto), dist: 'NÃO', vDist: 0, saldoSaida: 0, motivo: '', saidas: [], _lastEdit: 1,
  funcs: pessoas.map(([nome, d], i) => ({ id: i, nome, tipo: 'CLT / MENSALISTA', dias: dias(d), turnos: Array(7).fill(null) })) });
const F2 = { 0: 'FALTA', 1: 'FALTA' };
// 22 = 08/06/2026 · 51 = 28/12/2026 · 52 = 04/01/2027 · 74 = 07/06/2027
const BANGU = () => ({ 22: SEM(100, [['ANA', F2], ['BIA']]), 50: SEM(200, [['ANA'], ['BIA']]), 51: SEM(300, [['ANA'], ['BIA']]), 52: SEM(400, [['ANA'], ['BIA', F2]]), 74: SEM(500, [['ANA'], ['BIA']]) });
const DEZ = () => { const b = BANGU(); b[51].brutos = [300, 300, 300, 0, 0, 0, 0]; return b; };   // réveillon ainda por lançar
const CAXIAS = () => ({ 51: SEM(70, [['CAIO'], ['DUDA']]) });
const SEM_TRAVAS = `[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gate-presenca{display:none!important}`;

async function abrir(browser, arq, iso, rota, extra) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 900, height: 800 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, iso);
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), u = decodeURIComponent(q.url());
    const b = await rota(u, q); if (b !== undefined) return r.fulfill(json(b)).catch(() => {});
    if (String(q.headers().accept || '').includes('pgrst.object')) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
    return r.fulfill(json([])).catch(() => {});
  });
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(({ css, extra, ts }) => {
    localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true, comissoes: true, mestra: true, checklist: true }, ts }));
    localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_gj_menu', 'antigo');
    Object.entries(extra || {}).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); });
  }, { css: SEM_TRAVAS, extra, ts: Date.parse(iso) });
  await page.goto('file://' + arq);
  return { ctx, page, erros };
}

async function gorjetas(browser) {
  console.log('\n── Gorjetas');
  const nuvem = { BANGU: DEZ(), CAXIAS: CAXIAS() }, envios = []; let demora = 0;
  const rota = async (u, q) => {
    const m = u.match(/gn_comissoes\?loja=eq\.(\w+)/); if (!m) return;
    if (q.method() === 'GET') { const foto = JSON.parse(JSON.stringify(nuvem[m[1]] || {})); if (demora && m[1] === 'BANGU') await new Promise(z => setTimeout(z, demora)); return [{ rev: 1, all_data: foto }]; }
    const c = JSON.parse(q.postData()).all_data; envios.push([m[1], c]); nuvem[m[1]] = c; return [{ rev: 2 }];
  };
  const quem = { gn_BANGU_usuario: 'Teste', gn_CAXIAS_usuario: 'Teste' };
  const ler = page => page.evaluate(() => {
    const el = document.createElement('div'), o = {}, semana = state.semIdx;
    o.sem = semana;
    const t = () => el.textContent.replace(/\s+/g, ' ');
    renderSemana(el, CAL[51]); state.semIdx = 51; renderSemana(el, CAL[51]); o.aviso = /Semana passada/.test(t()); state.semIdx = semana;
    o.anosNaLista = [...el.querySelectorAll('optgroup')].map(g => g.label).join();
    renderRelatorio(el); o.rel = t(); o.anos = [...el.querySelectorAll('.anos-rel button')].map(b => b.textContent).join();
    state.mesIdx = 5; renderResumo(el); o.junho = t(); o.semanasJunho = el.querySelectorAll('thead th').length - 2; o.txtMes = gerarTextoMes(); state.mesIdx = 0;
    o.txtAlertas = gerarTextoAlertas(); o.txtGeral = gerarTextoGeral();
    o.conta = [22, 50, 51, 52, 74].map(i => { const s = getSaldoAntes(i), c = calcSemana(getWD(i), s); return [s, c.retido, ...c.funcCalc.map(f => f.liquido)].map(x => x.toFixed(2)).join('/'); }).join(' | ');
    return o;
  });
  const R = {};
  for (const [k, iso] of Object.entries({ dez: '2026-12-30T15:00:00-03:00', jan: '2027-01-06T15:00:00-03:00' })) {
    const a = await abrir(browser, COM, iso, rota, quem);
    await a.page.waitForFunction(() => { try { return typeof selecionarLoja === 'function' && typeof CAL !== 'undefined'; } catch (e) { return false; } });
    await a.page.evaluate(() => selecionarLoja('BANGU', 'Bangu'));
    await a.page.waitForFunction(() => LOJA === 'BANGU' && state.allData['74'], null, { timeout: 15000 });
    R[k] = await ler(a.page);
    if (k === 'jan') {
      R.jan26 = await a.page.evaluate(() => { setTab('relatorio'); setAnoRel(2026); const x = document.getElementById('content').textContent.replace(/\s+/g, ' '); return { x, txt: gerarTextoAlertas() }; });
      R.volta = await a.page.evaluate(() => { setSemIdx(51, true); const y = _anoRel(); setSemIdx(52, true); return [y, _anoRel()]; });
    }
    check(`sem erro de JavaScript (${k})`, a.erros.length === 0, a.erros); await a.ctx.close();
  }
  check('30/12 abre na semana 28/12–03/01 (51) e 06/01 na semana 1 de 2027 (52)', R.dez.sem === 51 && R.jan.sem === 52, [R.dez.sem, R.jan.sem]);
  check('em 30/12 a semana 28/12–03/01 não é "semana passada"', !R.dez.aviso);
  check('…e em 06/01, com dia sem lançar, continua avisando', R.jan.aviso === true);
  check('rateio e saldo de cada semana iguais nas duas datas', R.dez.conta === R.jan.conta && /\d/.test(R.dez.conta), [R.dez.conta, R.jan.conta]);
  check('dezembro: relatório de 2026, sem escolha de ano', /Relatório Mestre 2026/.test(R.dez.rel) && R.dez.anos === '' && /1Alertas ativos/.test(R.dez.rel), R.dez.rel.slice(0, 160));
  check('janeiro: relatório de 2027 só com 2027 (falta da BIA; a da ANA é de 2026)', /Relatório Mestre 2027/.test(R.jan.rel) && /FALTA — BIA/.test(R.jan.rel) && !/FALTA — ANA/.test(R.jan.rel), R.jan.rel.slice(0, 260));
  check('escolha 2026 / 2027 aparece em 2027', R.jan.anos === '2026,2027', R.jan.anos);
  check('tocar em 2026 mostra 2026, na tela e no WhatsApp', /Relatório Mestre 2026/.test(R.jan26.x) && /FALTA — ANA/.test(R.jan26.x) && !/FALTA — BIA/.test(R.jan26.x) && /ALERTAS 2026/.test(R.jan26.txt), R.jan26.x.slice(0, 200));
  check('trocar de semana volta pro ano da semana aberta', String(R.volta) === '2026,2027', R.volta);
  check('junho de 2027 não junta junho de 2026', /Junho 2027/.test(R.jan.junho) && R.jan.semanasJunho === 4 && /RESUMO JUNHO 2027/.test(R.jan.txtMes), [R.jan.semanasJunho, R.jan.junho.slice(0, 160)]);
  check('dezembro: junho de 2026, com as 5 semanas dele', /Junho 2026/.test(R.dez.junho) && R.dez.semanasJunho === 5, R.dez.semanasJunho);
  check('WhatsApp geral: ano certo na data e no total', /03\/01\/2027/.test(R.dez.txtGeral) && /em 2026:/.test(R.dez.txtGeral) && /10\/01\/2027/.test(R.jan.txtGeral) && /em 2027:/.test(R.jan.txtGeral), R.jan.txtGeral.slice(0, 200));
  check('lista de semanas separada por ano', /^2026,2027/.test(R.dez.anosNaLista), R.dez.anosNaLista);

  console.log('\n── Trocar de loja');
  const a = await abrir(browser, COM, '2026-12-30T15:00:00-03:00', rota, quem), p = a.page;
  await p.waitForFunction(() => typeof selecionarLoja === 'function'); await p.waitForTimeout(400);
  const antesDe = envios.length; demora = 1500;
  await p.evaluate(() => { selecionarLoja('BANGU', 'Bangu'); }); await p.waitForTimeout(200);
  await p.evaluate(() => { selecionarLoja('CAXIAS', 'Caxias'); }); await p.waitForTimeout(2200);
  const mix = await p.evaluate(() => ({ loja: LOJA, sem: Object.keys(state.allData).join(), nomes: getWD(51).funcs.filter(f => f.nome).map(f => f.nome).join(), guardado: Object.keys(JSON.parse(localStorage.getItem('gn_CAXIAS_allData') || '{}')).join() }));
  check('a leitura atrasada da Bangu não entra na Caxias', mix.loja === 'CAXIAS' && mix.sem === '51' && mix.nomes === 'CAIO,DUDA' && mix.guardado === '51', mix);
  check('…e só olhar não grava nada', envios.length === antesDe, envios.length - antesDe);
  demora = 300;
  await p.evaluate(() => { selecionarLoja('BANGU', 'Bangu'); }); await p.waitForFunction(() => LOJA === 'BANGU' && state.allData['74']);
  await p.waitForTimeout(500);
  await p.evaluate(() => { const wd = { ...getWD(51) }; wd.vDist = 123; setWD(51, wd); selecionarLoja('CAXIAS', 'Caxias'); });
  await p.waitForFunction(() => LOJA === 'CAXIAS', null, { timeout: 12000 }); await p.waitForTimeout(1200);
  const novos = envios.slice(antesDe);
  check('editar e trocar em seguida: grava na Bangu, com os dados dela', novos.length >= 1 && novos.every(e => e[0] === 'BANGU') && nuvem.BANGU[51].vDist === 123 && nuvem.BANGU[51].funcs[0].nome === 'ANA', novos.map(e => e[0]));
  check('…e a Caxias fica como estava', JSON.stringify(nuvem.CAXIAS) === JSON.stringify(CAXIAS()));
  // sem internet na hora de trocar: a edição não se perde, sobe quando a loja é reaberta
  await p.evaluate(() => { selecionarLoja('BANGU', 'Bangu'); }); await p.waitForFunction(() => LOJA === 'BANGU' && getWD(51).vDist === 123); await p.waitForTimeout(500);
  const n0 = envios.length;
  await p.evaluate(() => { window.__f = window.fetch; window.fetch = () => Promise.reject(new Error('sem rede')); const wd = { ...getWD(51) }; wd.vDist = 456; setWD(51, wd); selecionarLoja('CAXIAS', 'Caxias'); });
  await p.waitForFunction(() => LOJA === 'CAXIAS', null, { timeout: 12000 });
  await p.evaluate(() => { window.fetch = window.__f; }); await p.waitForTimeout(600);
  check('sem internet ao trocar: nada vai pra loja errada', envios.slice(n0).every(e => e[0] !== 'CAXIAS'), envios.slice(n0).map(e => e[0]));
  await p.evaluate(() => { selecionarLoja('BANGU', 'Bangu'); }); await p.waitForTimeout(2500);
  check('…e ao voltar pra Bangu a edição sobe', nuvem.BANGU[51].vDist === 456, nuvem.BANGU[51].vDist);
  check('sem erro de JavaScript (troca de loja)', a.erros.length === 0, a.erros);
  await a.ctx.close();
}

async function mestra(browser) {
  console.log('\n── Gorjeta Mestra');
  const pedidos = [];
  const rota = u => {
    let m;
    if ((m = u.match(/gn_comissoes\?loja=eq\.(\w+)/))) return m[1] === 'BANGU' ? [{ all_data: BANGU() }] : [];
    if (/gn_lojas\?/.test(u)) return [
      { loja: 'BANGU', entradasAll: { 'BANGU|2026-12-28': [{ qtd: '10', custoUnit: '30', dataNF: '2027-01-02' }, { qtd: '1', custoUnit: '999', dataNF: '2026-01-02' }] } },
      { loja: 'SÃO GONÇALO', entradasAll: { 'CAXIAS|2026-12-28': [{ qtd: '1', custoUnit: '5000', dataNF: '2026-12-29' }], 'SÃO GONÇALO|2026-12-28': [{ qtd: '2', custoUnit: '50', dataNF: '2026-12-29' }] } }];
    if (/gn_venda_historico/.test(u)) return !u.includes('2026-02-17') ? [] : [{ loja: 'Rancho', tipo: 'data', ref: '2026-02-17', valor: 800, fechada: false }];
    if (/checklist_diario/.test(u) && /data_operacao=in\./.test(u)) { pedidos.push(u);
      return [{ loja: 'Bangu', data_operacao: '2027-01-02', checklist_pct: 90, venda_salao: 900, venda_delivery: 100 }, { loja: 'São Gonçalo', data_operacao: '2026-12-29', checklist_pct: 70, venda_salao: 500, venda_delivery: 0 }, { loja: 'Bangu', data_operacao: '2026-02-17', venda_salao: 200, venda_delivery: 0 }]
        .filter(r => u.includes(r.data_operacao)); }
  };
  const a = await abrir(browser, MES, '2027-01-02T15:00:00-03:00', rota, { gn_mestra_semIdx: 30 }), p = a.page;
  await p.waitForFunction(() => { try { return typeof carregarTodasLojas === 'function' && typeof state !== 'undefined'; } catch (e) { return false; } });
  const o = await p.evaluate(async () => {
    usuarioAtual = 'Teste'; hideLogin(); const abriu = state.semIdx; await carregarTodasLojas(false);
    const o = { abriu, chk: { ...checklistPctPorLoja } };
    const c = await _fetchCMV('sem', 51); o.cmv = c && { v: c.tv, c: c.tc, b: c.byLoja.BANGU, s: c.byLoja.SAO_GONCALO };
    const t = () => document.getElementById('content').textContent.replace(/\s+/g, ' ');
    setTab('alertas'); { const j = document.querySelector('.al-mes[data-m="5"]') || document.querySelector('.al-mes[data-m="6"]'); if (j && !/ANA/.test(t())) j.click(); } o.al26 = t();   // só o mês atual abre sozinho
    state.semIdx = 52; state.anoRel = null; render(); o.al27 = t(); o.txt27 = gerarTextoAlertasMestra();
    setTab('resumo'); state.mesIdx = 5; render(); o.jun27 = t(); o.col = document.querySelectorAll('#content thead th').length - 2;
    await _fetchFeriados(['2026-02-17']); o.carnaval = _ferVendasCache['2026-02-17'];
    setTab('financeiro'); await new Promise(z => setTimeout(z, 500)); o.fin = t();
    return o;
  });
  check('abre sempre na semana vigente (o aparelho guardava a 30)', o.abriu === 51, o.abriu);
  check('% do check-list da semana carrega, inclusive dia de janeiro', o.chk.BANGU === 90 && o.chk.SAO_GONCALO === 70, o.chk);
  check('o pedido ao banco usa o ano de cada dia', pedidos.some(u => u.includes('2026-12-28') && u.includes('2027-01-03') && !u.includes('2026-01-01')), pedidos[0]);
  check('CMV: venda e nota da semana do réveillon, sem a nota de janeiro de 2026', o.cmv && o.cmv.b.v === 1000 && o.cmv.b.c === 300, o.cmv);
  check('CMV: São Gonçalo não conta a cópia das notas da Caxias', o.cmv && o.cmv.s.c === 100, o.cmv);
  check('alertas de um ano só', /FALTA — ANA/.test(o.al26) && !/FALTA — BIA/.test(o.al26) && /FALTA — BIA/.test(o.al27) && !/FALTA — ANA/.test(o.al27) && /GERAIS 2027/.test(o.txt27) && !/ANA/.test(o.txt27), [o.al26.slice(0, 200), o.al27.slice(0, 200)]);
  check('resumo de junho de 2027 só com as 4 semanas dele', /Junho 2027/.test(o.jun27) && o.col === 4, [o.col, o.jun27.slice(0, 120)]);
  check('Carnaval de 2026 soma Check-list + informado pela loja', o.carnaval === 1000, o.carnaval);
  check('Financeiro compara o Carnaval de 2027 (09/02) com o de 2026 (17/02)', /Carnaval09\/02\/2027Vendas 2026R\$ ?1\.000/.test(o.fin.replace(/\s/g, m => ' ').replace(/ ?(Carnaval|09\/02\/2027|Vendas 2026) ?/g, '$1')), (o.fin.match(/Carnaval.{0,90}/) || [])[0]);
  check('sem erro de JavaScript (Mestra)', a.erros.length === 0, a.erros);
  await a.ctx.close();
}

async function gestao(browser) {
  console.log('\n── Check-list › Gestão');
  const VENDA = [['2026-12-28', 700, 5000], ['2026-12-21', 1000, 0], ['2026-08-15', 1500, 0], ['2026-04-03', 0, 0], ['2027-01-04', 2000, 0], ['2027-03-26', 1200, 0], ['2027-06-05', 900, 0]]
    .map(([d, v, repique]) => ({ data_operacao: d, venda_salao: v, venda_delivery: 0, repique }));
  const HIST = [['mes', '2026-01', 50000], ['mes', '2026-03', 40000], ['data', '2026-02-17', 3000], ['data', '2026-04-03', 2400], ['data', '2026-01-01', null]].map(([tipo, ref, valor]) => ({ tipo, ref, valor, fechada: valor === null }));
  const rota = (u, q) => {
    const um = String(q.headers().accept || '').includes('pgrst.object');
    if (/gn_venda_historico/.test(u) && /loja=eq\.São[ +]Gonçalo/.test(u)) return HIST;
    if (/gn_lojas\?/.test(u) && /entradasAll/.test(u)) { const l = { entradasAll: { 'CAXIAS|x': [{ qtd: 1, custoUnit: 9000, dataNF: '2026-08-15' }], 'SÃO GONÇALO|x': [{ qtd: 3, custoUnit: 100, dataNF: '2026-08-15' }] } }; return um ? l : [l]; }
    if (/checklist_diario/.test(u) && /venda_salao/.test(u) && !um) {
      const g = (u.match(/data_operacao=gte\.([\d-]+)/) || [])[1], l = (u.match(/data_operacao=lte\.([\d-]+)/) || [])[1], i = (u.match(/data_operacao=in\.\(([^)]*)/) || [])[1];
      if (g || i) return VENDA.filter(r => i ? i.includes(r.data_operacao) : r.data_operacao >= g && r.data_operacao <= l);
    }
  };
  const a = await abrir(browser, CHK, '2027-01-06T15:00:00-03:00', rota), p = a.page;
  await p.waitForFunction(() => { try { return typeof renderGestao === 'function' && !!window.gnVendaHist && !!sb; } catch (e) { return false; } }, null, { timeout: 30000 });
  const o = await p.evaluate(async () => {
    LOJA = 'São Gonçalo'; const el = document.getElementById('tab-gestao'), t = () => el.textContent.replace(/\s+/g, ' '), o = {};
    const mes = async (a, m) => { _gestaoView = 'mensal'; _gestaoAno = a; _gestaoMes = m - 1; await renderGestao(); return t(); };
    o.jan27 = await mes(2027, 1); o.nav = (await (async () => { _gestaoNavMes(-1); await new Promise(z => setTimeout(z, 400)); return [_gestaoMes + 1, _gestaoAno]; })());
    o.jan26 = await mes(2026, 1); o.fev27 = await mes(2027, 2); o.mar27 = await mes(2027, 3); o.ago26 = await mes(2026, 8);
    _gestaoView = 'semanal'; _gestaoSemIni = '2026-12-28'; await renderGestao(); o.sem = t();
    await mes(2027, 1); el.style.width = '360px'; el.style.display = 'block'; const g = el.querySelector('[style*="minmax"],[style*="repeat(3"]'); o.quadros = g ? [g.scrollWidth, g.clientWidth] : null; el.style.width = '';
    o.idx = ['2026-12-31', '2027-01-03', '2027-01-04'].map(d => comissoesSemIdx(d) + '/' + comissoesDiaIdx(d)).join();
    return o;
  });
  const n = s => s.replace(/ /g, ' ');
  check('janeiro de 2027 mostra os R$ 50.000 que a loja informou de 2026', /Janeiro 2026 ?R\$ ?50\.000,00/.test(n(o.jan27)), o.jan27.slice(0, 260));
  check('mês em andamento não vira "caiu 96%"', /mês em andamento/.test(o.jan27) && !/-9\d/.test(o.jan27.slice(0, 300)), o.jan27.slice(0, 260));
  check('voltar um mês em janeiro cai em dezembro de 2026', String(o.nav) === '12,2026', o.nav);
  check('abrir janeiro de 2026 também mostra o informado', /Janeiro 2026 ?R\$ ?50\.000,00/.test(n(o.jan26)), o.jan26.slice(0, 200));
  check('Carnaval 2027 (09/02) compara com 17/02/2026', /Carnaval \(Terça\).{0,40}2026 ?R\$ ?3\.000,00/.test(n(o.fev27)), (o.fev27.match(/Carnaval.{0,80}/) || [])[0]);
  check('Sexta-feira Santa 2027 (26/03) compara com 03/04/2026, que é de outro mês', /Sexta-Feira Santa.{0,30}R\$ ?1\.200,00.{0,20}-50%.{0,4}R\$ ?2\.400,00/.test(n(o.mar27)), (o.mar27.match(/Sexta-Feira Santa.{0,90}/) || [])[0]);
  check('CMV de São Gonçalo só com as notas dela (R$ 300 de R$ 1.500)', /Compras ?20\.0% ?R\$ ?300,00/.test(n(o.ago26)), (o.ago26.match(/Compras.{0,40}/) || [])[0]);
  check('Semanal: o repique não infla a semana atual (700 × 1.000 = -30%)', /R\$ ?700,00/.test(n(o.sem)) && /-30\.0%/.test(o.sem), o.sem.slice(-140));
  check('os três quadros do mês cabem no celular', o.quadros && o.quadros[1] > 0 && o.quadros[0] <= o.quadros[1], o.quadros);
  check('dias da virada na semana certa', o.idx === '51/3,51/6,52/0', o.idx);
  // Dia a dia com venda grande em todos os dias, feriado e funcionários: a última coluna passava da borda (01/01/2027).
  for (const w of [360, 390]) { await p.setViewportSize({ width: w, height: 844 });
    const d = await p.evaluate(() => { const el = document.getElementById('tab-gestao'); document.querySelectorAll('.tab-content').forEach(x => { x.style.display = x === el ? 'block' : 'none'; }); _gestaoView = 'mensal'; _gestaoAno = 2026; _gestaoMes = 11;
      for (let i = 1; i <= 31; i++) { const k = '2026-12-' + String(i).padStart(2, '0'); _gestaoFatAtual[k] = 24512.3 + i; _gestaoFatAnt[k.replace('2026', '2025')] = 21300.45 + i; _gestaoCMV[k] = 9000; _gestaoFuncCount[k] = 22; }
      _renderGestaoContent(el); const t = el.querySelector('.ges-dias'); return [t.scrollWidth, t.parentElement.clientWidth, t.rows.length, [...t.rows[0].cells].map(c => Math.round(c.getBoundingClientRect().width))]; });
    if (process.env.GN_FOTOS) { await p.evaluate(() => document.querySelector('.ges-dias').scrollIntoView()); await p.screenshot({ path: process.env.GN_FOTOS + '/gestao-' + w + '.png' }); }
    check('dia a dia cabe em ' + w + ' px com venda em todos os dias', d[2] > 30 && d[0] <= d[1], d); }
  check('sem erro de JavaScript (Gestão)', a.erros.length === 0, a.erros);
  await a.ctx.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  for (const f of [gorjetas, mestra, gestao]) { try { await f(browser); } catch (e) { check(f.name + ' rodou até o fim', false, String(e.message || e)); } }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
