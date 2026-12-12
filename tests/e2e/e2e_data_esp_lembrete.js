// Home › 📅 Datas Especiais Próximas (12/12/2026, "Pode fazer o card do lembrete da próxima data
// na Home"): a 15 dias ou menos da data, a linha mostra quanto a loja vendeu na mesma data do ano
// anterior (lançado pela loja ou Check-list) e a meta = × (1 + % do mestre). Longe da data, sem
// número, Maglia ou mestre sem loja: nada (e nem consulta).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (quando, cen) => {
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, quando);
    await x.route('https://cdn.jsdelivr.net/**', r => r.abort());
    cen.consultas = [];
    await x.route('**/rest/v1/**', r => {
      const req = r.request(), u = decodeURIComponent(req.url());
      const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/gn_venda_historico\?/.test(u)) { cen.consultas.push(u); const l = (u.match(/loja=eq\.([^&]+)/) || [])[1], ref = (u.match(/ref=eq\.([^&]+)/) || [])[1]; return json(cen.hist.filter(h => h.loja === l && h.ref === ref)); }
      if (/rpc\/gn_venda_dias/.test(u)) { const d = JSON.parse(req.postData() || '{}').p_datas || []; return json(cen.dias.filter(x => d.includes(x.data))); }
      if (/gn_comparativo_pct\?/.test(u)) { const l = (u.match(/loja=eq\.([^&]+)/) || [])[1], a = Number((u.match(/ano=eq\.(\d+)/) || [])[1]); return json(cen.pct.filter(p => p.loja === l && p.ano === a)); }
      return json([]);
    });
    const p = await x.newPage(); p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + HOME);
    await p.waitForFunction(() => { try { return typeof _renderDatasEspeciaisHome === 'function' && typeof LOJAS_LISTA !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 25000 });
    return { p, x };
  };
  const ver = (p, loja, cargo, master) => p.evaluate(async ([loja, cargo, master]) => {
    LOJAS_LISTA = ['BANGU', 'CAXIAS', 'MAGLIA']; masterLoja = master ? loja : null;
    const sess = { nome: 'X', loja: master ? 'GERAL' : loja, cargo, permissoes: {} };
    _renderDatasEspeciaisHome(true, sess, !!master);
    await new Promise(r => setTimeout(r, 600));
    const el = document.getElementById('datas-especiais-home-card');
    const c = el.querySelector('.data-esp-comp');
    return { card: el.textContent.replace(/\s+/g, ' ').trim(), comp: c ? c.textContent.replace(/\s+/g, ' ').trim() : '' };
  }, [loja, cargo, !!master]);

  const cen = { hist: [{ loja: 'Bangu', tipo: 'data', ref: '2026-05-10', valor: 40000, fechada: false }, { loja: 'Caxias', tipo: 'data', ref: '2026-05-10', valor: null, fechada: true }],
    dias: [{ loja: 'Bangu', data: '2026-05-10', total: 51234.5 }, { loja: 'Maglia', data: '2026-05-10', total: 9000 }], pct: [{ loja: 'Bangu', ano: 2027, pct: 10 }] };
  let a = await abrir('2027-05-02T10:00:00', cen);
  if (!(await a.p.evaluate(() => typeof _dataEspCompHtml === 'function'))) {
    console.log('FALHOU: o lembrete do ano anterior não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  let r = await ver(a.p, 'BANGU', 'gerente');
  check('Bangu a 7 dias do Dia das Mães: mostra a venda de 2026 lançada pela loja (vale mais que o Check-list)', /Dia das Mães/.test(r.card) && /Em Dom 10\/05\/2026 vocês venderam R\$ 40\.000,00/.test(r.comp), r);
  check('…e a meta com o % do mestre (40.000 × 1,10)', /Meta: R\$ 44\.000,00 \(\+10%\)/.test(r.comp), r.comp);
  r = await ver(a.p, 'CAXIAS', 'gerente');
  check('Caxias que não abria no dia: avisa, sem meta', /Em Dom 10\/05\/2026 a loja não abriu/.test(r.comp) && !/Meta/.test(r.comp), r.comp);
  r = await ver(a.p, 'BANGU', 'mestre', true);
  check('mestre com a loja aberta vê o mesmo', /vocês venderam R\$ 40\.000,00/.test(r.comp), r.comp);
  await a.x.close();

  // Sem lançamento: vem do Check-list. Sem % definido: só a venda.
  const cen2 = { hist: [], dias: cen.dias, pct: [] };
  a = await abrir('2027-05-02T10:00:00', cen2);
  r = await ver(a.p, 'BANGU', 'gerente');
  check('sem lançamento: valor do Check-list; sem % definido: sem linha de meta', /vocês venderam R\$ 51\.234,50/.test(r.comp) && !/Meta/.test(r.comp), r.comp);
  r = await ver(a.p, 'MAGLIA', 'gerente');
  check('Maglia: nada', r.comp === '', r.comp);
  r = await ver(a.p, 'GERAL', 'mestre');
  check('mestre sem loja: nada', r.comp === '', r.comp);
  check('…e Maglia/mestre sem loja nem consultam', cen2.consultas.every(u => /loja=eq\.Bangu/.test(u)), cen2.consultas);
  await a.x.close();

  // Longe da data (Dia dos Pais a 49 dias): sem linha e sem consulta.
  const cen3 = { hist: [{ loja: 'Bangu', tipo: 'data', ref: '2026-08-09', valor: 30000, fechada: false }], dias: [], pct: [] };
  a = await abrir('2027-06-20T10:00:00', cen3);
  r = await ver(a.p, 'BANGU', 'gerente');
  check('a 49 dias da próxima data: não mostra nem consulta', /Dia dos Pais/.test(r.card) && r.comp === '' && cen3.consultas.length === 0, { r, c: cen3.consultas });
  await a.x.close();
  // Na véspera da faixa (16 dias) nada; com 15, aparece.
  a = await abrir('2027-07-24T10:00:00', cen3);
  r = await ver(a.p, 'BANGU', 'gerente');
  check('a 15 dias aparece (Dia dos Pais 2026: R$ 30.000,00)', /Em Dom 09\/08\/2026 vocês venderam R\$ 30\.000,00/.test(r.comp), r.comp);
  await a.x.close();
  a = await abrir('2027-07-23T10:00:00', cen3);
  r = await ver(a.p, 'BANGU', 'gerente');
  check('a 16 dias ainda não', r.comp === '', r.comp);
  await a.x.close();

  // ── Dia seguinte: resultado (feito × ano anterior × meta) ──
  const res = (p, loja) => p.evaluate(async (loja) => {
    LOJAS_LISTA = ['BANGU', 'CAXIAS', 'MAGLIA']; masterLoja = null;
    _renderDatasEspeciaisHome(true, { nome: 'X', loja, cargo: 'gerente', permissoes: {} }, false);
    await new Promise(r => setTimeout(r, 600));
    const el = document.getElementById('datas-especiais-home-card'), c = el.querySelector('.data-esp-resultado');
    return { card: el.textContent.replace(/\s+/g, ' ').trim(), res: c ? c.textContent.replace(/\s+/g, ' ').trim() : '' };
  }, loja);
  const cenR = { hist: [{ loja: 'Bangu', tipo: 'data', ref: '2026-05-10', valor: 40000, fechada: false }],
    dias: [{ loja: 'Bangu', data: '2027-05-09', total: 48000 }, { loja: 'Caxias', data: '2027-05-09', total: 30000 }, { loja: 'Maglia', data: '2027-05-09', total: 9000 }],
    pct: [{ loja: 'Bangu', ano: 2027, pct: 10 }] };
  a = await abrir('2027-05-10T09:00:00', cenR);
  r = await res(a.p, 'BANGU');
  check('dia seguinte ao Dia das Mães: fez R$ 48.000, +20% sobre 2026 (R$ 40.000), meta batida',
    /Ontem, Dia das Mães/.test(r.res) && /Vocês fizeram R\$ 48\.000,00/.test(r.res) && /\+20% sobre 2026 \(R\$ 40\.000,00\)/.test(r.res) && /✅ Meta batida \(R\$ 44\.000,00\)/.test(r.res), r.res);
  check('…e a próxima data continua no card', /Dia dos Namorados|Corpus Christi/.test(r.card), r.card);
  r = await res(a.p, 'CAXIAS');
  check('Caxias sem número de 2026: sem resultado', r.res === '', r.res);
  r = await res(a.p, 'MAGLIA');
  check('Maglia: sem resultado', r.res === '', r.res);
  await a.x.close();
  cenR.dias[0].total = 42000;
  a = await abrir('2027-05-10T09:00:00', cenR);
  r = await res(a.p, 'BANGU');
  check('abaixo da meta: diz quanto faltou (44.000 − 42.000)', /\+5% sobre 2026/.test(r.res) && /❌ Faltaram R\$ 2\.000,00 pra meta/.test(r.res), r.res);
  await a.x.close();
  cenR.dias[0].total = 36000; cenR.pct = [];
  a = await abrir('2027-05-10T09:00:00', cenR);
  r = await res(a.p, 'BANGU');
  check('abaixo de 2026 e sem %: -10% e sem linha de meta', /-10% sobre 2026/.test(r.res) && /📉/.test(r.res) && !/Meta|Faltaram/.test(r.res), r.res);
  await a.x.close();
  cenR.dias = [];
  a = await abrir('2027-05-10T09:00:00', cenR);
  r = await res(a.p, 'BANGU');
  check('venda de ontem ainda não lançada: nada', r.res === '', r.res);
  await a.x.close();
  cenR.dias = [{ loja: 'Bangu', data: '2027-05-09', total: 48000 }];
  a = await abrir('2027-05-11T09:00:00', cenR);
  r = await res(a.p, 'BANGU');
  check('dois dias depois: some', r.res === '', r.res);
  await a.x.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
