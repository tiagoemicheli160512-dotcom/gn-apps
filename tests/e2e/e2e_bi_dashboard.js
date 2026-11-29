// "No app Home, Painel de Gestão, aba BI: um dashboard das lojas com as informações da nossa
//  mini DRE, todas as informações por loja, e a opção de unir todas pra ter visão geral — hoje
//  a aba é muito superficial." (19/11/2026)
//
// Cobra:
//  · o período segue o seletor do Painel — Dia/Semana/Mês/Trimestre/Livre (29/11/2026: "nos
//    relatórios do BI, tem como ter o mesmo padrão?"); a mini-DRE e o banco de horas, que são
//    lançados por mês, mostram os meses que o período toca, e a tela avisa;
//  · em andamento: compara só os dias fechados com os mesmos dias do período anterior;
//  · REDE = soma das lojas: faturamento e variação, cancelamentos, transferências, avarias,
//    ocorrências; DRE real da rede = R$ das lojas que lançaram ÷ faturamento delas, ideal
//    ponderada, "x/11 lançaram";
//  · por loja: os números dela (mesmos do card "Resultado do mês", _mesDadosDaLoja);
//  · comparativo por loja, do maior faturamento pro menor; tocar abre a loja; voltar pra rede;
//  · escala lida só nas semanas do mês (não o histórico inteiro);
//  · relatório (WhatsApp) com o mesmo recorte; o índice de saúde continua embaixo;
//  · nada passa da largura em 360 px; Maglia fora.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-11-19T10:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await page.waitForFunction(() => { try { return typeof _buildBiTab === 'function' && typeof DRE_CONTAS !== 'undefined' && typeof COMISSOES_CAL !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou'); process.exit(1); } }
  }
  if (!(await page.evaluate(() => typeof _buildBiDashboard === 'function'))) {
    console.log('FALHOU: o dashboard do BI não existe neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }

  if (!(await page.evaluate(() => typeof _biPeriodo === 'function'))) {
    console.log('FALHOU: o BI não segue o período do Painel neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  await page.evaluate(() => {
    window.__urls = [];
    const fat = { Bangu: { '2026-11': 60000, '2026-10': 100000, '2026-09': 80000 }, Caxias: { '2026-10': 50000, '2026-09': 50000 } };
    window.gnFetchJson = async (url, h, ctxName, fb) => {
      const u = decodeURIComponent(url); window.__urls.push(ctxName + ' ' + u);
      const loja = (u.match(/loja=eq\.([^&]+)/) || [])[1];
      const mes = (u.match(/gte\.(\d{4}-\d{2})/) || [])[1];
      if (ctxName === 'dre:config') return [{ all_data: { real: {
        'BANGU|2026-10': { cmv_pct: 30, folha_pct: 25, agua: 1000, gas: 1000, luz: 2000 },
        'CAXIAS|2026-10': { cmv_pct: 26 } } } }];
      // Toda a venda do mês num dia só (15): dá pra cobrar o recorte por período.
      if (ctxName === 'mesAnt:venda' || ctxName === 'mesAnt:vendaAnt') { const v = (fat[loja] || {})[mes]; return v ? [{ data_operacao: mes + '-15', venda_salao: v, venda_delivery: 0 }] : []; }
      // As avarias têm leitura própria desde 23/11 (_avariasDaLoja: linha do userKey + do comKey).
      if (ctxName === 'mesAnt:avarias') return /"BANGU"/.test(u) ? [{ loja: 'BANGU', av: { BANGU: [{ id: 'a', ts: '2026-10-10T12:00:00Z', insumo: 'X', valorTotal: 40, status: 'pendente' }] } }] : [];
      if (ctxName === 'mesAnt:lojas') return loja === 'BANGU' ? [{ all_data: { avariasAll: { BANGU: [{ id: 'a', ts: '2026-10-10T12:00:00Z', insumo: 'X', valorTotal: 40, status: 'pendente' }] } } }] : [{ all_data: {} }];
      if (ctxName === 'bi:comissoes') {
        const idxs = [...u.matchAll(/s(\d+):all_data/g)].map(m => +m[1]);
        const r = {}; if (loja === 'BANGU') { const meio = idxs[2]; r['s' + meio] = { funcs: [{ nome: 'A', dias: ['FALTA', 'ATESTADO', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA'] }] }; }
        return [r];
      }
      if (ctxName === 'mesAnt:comissoes') return [{ all_data: {} }];
      if (ctxName === 'mesAnt:extra') {
        if (loja === 'BANGU') return [{ data: '2026-10-05', gn_caixa_despesa: [], gn_caixa_cancelamento: [{ valor: 100 }, { valor: 50 }], gn_caixa_transferencia: [{ id: 1 }, { id: 2 }, { id: 3 }], gn_caixa_gorjeta: [] }];
        if (loja === 'CAXIAS') return [{ data: '2026-10-06', gn_caixa_despesa: [], gn_caixa_cancelamento: [{ valor: 25 }], gn_caixa_transferencia: [], gn_caixa_gorjeta: [] }];
        return [];
      }
      return fb === undefined ? [] : fb;
    };
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    _dreAllData = null; _biDados = {}; _biEscopo = 'REDE';
    _dashPer = 'mes'; _dashMoff = -1;   // Mês, navegado pra outubro (fechado)
    _dashTab = 'bi';
    document.getElementById('dash-section').style.display = 'block';
  });

  const ler = () => page.evaluate(async () => {
    await _biCarregar(false); await new Promise(r => setTimeout(r, 80));
    const el = document.getElementById('dash-section');
    el.innerHTML = _buildBiTab(_dashFat || {}, 1, false);
    const linha = k => (el.querySelector(`.bi-dre-linha[data-conta="${k}"]`) || {}).innerText;
    return { txt: el.innerText.replace(/\s+/g, ' '), cmv: (linha('cmv') || '').replace(/\s+/g, ' '), folha: (linha('folha') || '').replace(/\s+/g, ' '), util: (linha('utilidades') || '').replace(/\s+/g, ' '),
      lojas: [...el.querySelectorAll('.bi-loja')].map(x => x.dataset.loja), P: _biPeriodo(), aviso: !!el.querySelector('.bi-mensal'),
      selects: el.querySelectorAll('select').length, saude: !!el.querySelector('details.bi-saude'),
      largos: [...el.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).map(e => e.className || e.tagName).slice(0, 5) };
  });

  const r = await ler();
  check('Mês navegado pra outubro: o BI é de 01/10 a 31/10, comparado com setembro inteiro, sem aviso de "mensal" (é o mês inteiro)', r.P.ini === '2026-10-01' && r.P.fim === '2026-10-31' && r.P.antIni === '2026-09-01' && r.P.antFim === '2026-09-30' && r.P.mesesInteiros && !r.aviso, r.P);
  check('o seletor de mês próprio saiu (só fica o da loja)', r.selects === 1, r.selects);
  check('REDE: faturamento somado R$ 150.000,00 com ▲ 15,4% vs R$ 130.000,00', /R\$ 150\.000,00/.test(r.txt) && /▲ 15,4% vs R\$ 130\.000,00/.test(r.txt), r.txt.slice(0, 400));
  check('REDE: CMV real = (30.000 + 13.000) ÷ 150.000 = 28,67%, "2/11 lojas lançaram"', /28,67%/.test(r.cmv) && /2\/11 lojas lançaram/.test(r.cmv) && /29,00%/.test(r.cmv), r.cmv);
  check('REDE: folha só da Bangu (25%, 1/11) e água/gás/luz R$ 4.000 = 4,00%', /25,00%/.test(r.folha) && /1\/11/.test(r.folha) && /4,00%/.test(r.util) && /R\$ 4\.000,00/.test(r.util), [r.folha, r.util]);
  check('REDE: cancelamentos 3 · R$ 175,00, 3 transferências, avarias R$ 40,00', /3 · R\$ 175,00/.test(r.txt) && /3 feitas/.test(r.txt) && /R\$ 40,00/.test(r.txt), r.txt);
  check('avaria ainda sem valor (aguardando a Compras) aparece contada, não some no R$', /1 sem valor \(aguardando a Compras\)/.test(r.txt), r.txt.slice(r.txt.indexOf('AVARIAS'), r.txt.indexOf('AVARIAS') + 120));
  check('REDE: ocorrências da escala (1 falta, 1 atestado) lidas só das semanas do mês', /1\s?📄 Atestados/.test(r.txt) && /1\s?🚫 Faltas/.test(r.txt), r.txt.slice(r.txt.indexOf('Pessoas'), r.txt.indexOf('Pessoas') + 120));
  const comissoes = await page.evaluate(() => window.__urls.filter(u => /gn_comissoes/.test(u)));
  check('a escala é lida por semana (all_data->"N"), nunca o histórico inteiro', comissoes.length >= 10 && comissoes.every(u => /^bi:comissoes/.test(u) && /all_data->"\d+"/.test(u)), comissoes.slice(0, 2));
  check('comparativo por loja: Bangu, depois Caxias (maior faturamento primeiro), 11 lojas, sem Maglia', r.lojas[0] === 'BANGU' && r.lojas[1] === 'CAXIAS' && r.lojas.length === 11 && !r.lojas.includes('MAGLIA'), r.lojas);
  check('o índice de saúde de antes continua, embaixo', r.saude);
  check('nada passa da largura em 360 px', r.largos.length === 0, r.largos);

  // O BI segue os botões do período do Painel (29/11/2026). Na vista Gráficos não (ela tem
  // Mês/Trimestre/Ano próprios).
  const per = await page.evaluate(() => {
    const botoes = () => [...document.querySelectorAll('#dash-section button')].map(b => b.textContent.trim());
    _dashTab = 'bi'; _biVista = 'ind'; try { renderDashboard(); } catch (e) { return { erro: String(e) }; }
    const noBi = botoes();
    _biVista = 'graf'; try { renderDashboard(); } catch (e) {}
    const noGraf = botoes(); _biVista = 'ind';
    return { biTemTri: noBi.includes('Trimestre') && noBi.includes('Livre') && noBi.includes('Dia'), grafTemTri: noGraf.includes('Livre') };
  });
  check('na aba BI (Indicadores) aparecem Dia/Semana/Mês/Trimestre/Livre; nos Gráficos não (têm período próprio)', per.biTemTri === true && per.grafTemTri === false, per);

  // Semana de 12–18/10 (toda a venda caiu no dia 15): o que é diário vem da semana; a DRE é de outubro inteiro.
  await page.evaluate(() => { const rd = renderDashboard; window.__rd = rd; renderDashboard = () => {}; _dashPer = 'sem'; _dashWoff = -5; });
  const w = await ler();
  check('Semana 12/10–18/10: faturamento da semana R$ 150.000,00 (os dias 15)', w.P.ini === '2026-10-12' && w.P.fim === '2026-10-18' && /R\$ 150\.000,00/.test(w.txt), [w.P, w.txt.slice(0, 300)]);
  check('…a mini-DRE é a de outubro inteiro (CMV 28,67%) e a tela avisa que DRE e banco de horas são mensais', /28,67%/.test(w.cmv) && w.aviso && /lançados por mês/.test(w.txt) && /outubro de 2026 \(mensal\)/.test(w.txt), [w.cmv, w.txt.slice(0, 600)]);
  check('…cancelamentos e pessoas também saem da semana (Pessoas — 12/10–18/10)', /Pessoas — 12\/10–18\/10/.test(w.txt), w.txt.slice(w.txt.indexOf('Pessoas'), w.txt.indexOf('Pessoas') + 60));

  // Mês em andamento (hoje 19/11): compara 01–18/11 com 01–18/10, não com outubro inteiro.
  await page.evaluate(() => { _dashPer = 'mes'; _dashMoff = 0; window.__urls = []; });
  const a = await ler();
  const urlAnt = await page.evaluate(() => window.__urls.filter(u => /^mesAnt:vendaAnt/.test(u))[0] || '');
  check('mês em andamento: compara os dias fechados (01/11–18/11) com os mesmos dias de outubro', a.P.compAte === '2026-11-18' && a.P.antFim === '2026-10-18' && /lte\.2026-10-18/.test(urlAnt) && /dias fechados 01\/11–18\/11 × 01\/10–18\/10/.test(a.txt), [a.P, urlAnt]);
  check('…e o título diz que está em andamento', /em andamento/.test(a.txt), a.txt.slice(0, 200));
  // Dia: contra o mesmo dia da semana anterior (quinta 15/10 × quinta 08/10), não o dia de antes.
  await page.evaluate(() => { _dashPer = 'dia'; _dashDoff = -35; });
  const d = await ler();
  check('Dia 15/10: compara com 08/10 (mesmo dia da semana anterior) e diz isso', d.P.ini === '2026-10-15' && d.P.antIni === '2026-10-08' && /mesmo dia da semana anterior/.test(d.txt), [d.P, d.txt.slice(0, 300)]);
  // Trimestre cujo anterior é de antes do início dos dados: sem comparação (não inventa ▲).
  const t = await page.evaluate(() => { _dashPer = 'tri3'; _dashToff = 0; return _biPeriodo(); });
  check('Trimestre com o anterior antes do início dos dados (jul/26): sem comparação', t.semBase === true && t.antIni === null && t.meses.length === 3, t);
  await page.evaluate(() => { _dashPer = 'mes'; _dashMoff = -1; renderDashboard = window.__rd; });

  // Abrir a Bangu pelo comparativo.
  await page.evaluate(() => { renderDashboard = () => {}; _biTrocarEscopo('BANGU'); });
  const b = await ler();
  check('Bangu: R$ 100.000,00 ▲ 25,0%, CMV 30,00% (vermelho acima de 29%), cancelamentos 2 · R$ 150,00', /R\$ 100\.000,00/.test(b.txt) && /▲ 25,0%/.test(b.txt) && /30,00%/.test(b.cmv) && /2 · R\$ 150,00/.test(b.txt) && b.lojas.length === 0 && /Voltar pra rede/.test(b.txt), b.txt.slice(0, 500));
  const cor = await page.evaluate(() => { const el = document.querySelector('.bi-dre-linha[data-conta="cmv"] span:nth-child(3)'); return el && getComputedStyle(el).color; });
  check('…e o CMV acima do ideal aparece em vermelho', cor === 'rgb(220, 38, 38)', cor);
  const rel = await page.evaluate(() => _biRelatorioTexto());
  check('relatório da Bangu com a DRE e a operação', /BI — BANGU/.test(rel.msg) && /CMV: ideal 29,00% · real 30,00%/.test(rel.msg) && /Cancelamentos: 2/.test(rel.msg), rel.msg);
  await page.evaluate(() => _biTrocarEscopo('REDE'));
  const relR = await page.evaluate(() => _biRelatorioTexto());
  check('relatório da rede traz o "Por loja"', /BI — REDE \(11 lojas\)/.test(relR.msg) && /Por loja/.test(relR.msg) && /• Bangu: R\$ 100\.000,00/.test(relR.msg), relR.msg);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
