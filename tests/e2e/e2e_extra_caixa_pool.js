// Painel › 👷 Extra › ⚖️ Caixa × Pool (pedido do dono, 23/12/2026): semana a semana, o extra pago
// pelo caixa × o pago pelo pool × o que foi rateado. Dados inventados.
// O pool daqui tem que ser o MESMO do app Gorjetas: a suíte abre os dois e compara.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && x !== undefined ? ' >> ' + JSON.stringify(x) : '')); c ? ok++ : falhou++; };
const perto = (a, b) => Math.abs(a - b) < 0.01;

const P = 'PRESENTE', F = 'FALTA', A = 'ATESTADO';
const func = (id, nome, dias, tipo) => ({ id, nome, tipo: tipo || 'CLT / MENSALISTA', dias: dias || Array(7).fill(P) });
const eq = dias => [func(0, 'Ana', dias), func(1, 'Bia'), func(2, 'Caio')];
// Hoje = quarta 23/12/2026 → semana 50; as fechadas da tela de 8 são 42..49.
const BANGU = {
  // S46 fora: a cadeia do saldo passa por semana que não existe, como no Gorjetas.
  '45': { brutos: Array(7).fill(300), funcs: eq([F, P, P, P, P, P, P]), dist: 'NÃO', saidas: [{ valor: 50, motivo: 'Pagamento consumo cliente' }], saldoSaida: 50 },
  '47': { brutos: Array(7).fill(300), funcs: eq([F, F, P, P, P, P, P]), dist: 'SIM', vDist: 0 },
  '48': { brutos: Array(7).fill(300), funcs: eq([A, P, P, P, P, P, P]), dist: 'SIM', vDist: 40, saidas: [{ valor: 30, motivo: 'Recepção', obs: 'Dani' }, { valor: 10, motivo: '' }], saldoSaida: 40 },
  '49': { brutos: Array(7).fill(300), funcs: eq().concat(func(3, 'Leo', null, 'JOVEM APRENDIZ')), dist: 'SIM', vDist: 0 },
  // Sem `funcs` (o repique do Caixa grava só os brutos): herda os nomes, sem herdar a falta.
  '50': { brutos: [300, 300, 0, 0, 0, 0, 0], dist: 'SIM' },
};
const ITAQUERA = { '47': { brutos: Array(7).fill(300), funcs: eq(), dist: 'SIM' } };
const d = (valor, nome, categoria, justificativa) => ({ categoria: categoria || 'funcionario_extra', valor, nome, justificativa: justificativa || 'cobriu a falta da Ana' });
const CAIXA = [
  { loja: 'BANGU', data: '2026-11-30', gn_caixa_despesa: [d(200, 'Zeca')] },               // segunda, S47
  { loja: 'BANGU', data: '2026-12-13', gn_caixa_despesa: [d(100, 'Zeca'), d(777, 'mercado', 'outros', 'compra')] }, // domingo, S48
  { loja: 'BANGU', data: '2026-12-14', gn_caixa_despesa: [d(100, 'dobra Bia', 'outros')] }, // S49
  { loja: 'BANGU', data: '2026-12-22', gn_caixa_despesa: [d(500, 'Zeca')] },               // semana aberta
  { loja: 'ITAQUERA', data: '2026-12-01', gn_caixa_despesa: [d(300, '<b>Rui</b>')] },
  { loja: 'MAGLIA', data: '2026-12-01', gn_caixa_despesa: [d(9999, 'Heitor')] },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const abrir = async (arq, vp) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: vp || { width: 390, height: 844 }, hasTouch: true });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-23T12:00:00');
    const urls = [];
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      if (r.request().method() !== 'GET') urls.push('ESCREVEU ' + u);
      let b = [];
      if (u.includes('gn_caixa_fechamento')) {
        urls.push(u);
        const de = /gte\.([\d-]+)/.exec(u)[1], ate = /lte\.([\d-]+)/.exec(u)[1];
        b = CAIXA.filter(f => f.data >= de && f.data <= ate);
      }
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    });
    const page = await ctx.newPage(); const erros = [];
    page.on('pageerror', e => erros.push(String(e.message)));
    await page.goto('file://' + arq);
    return { ctx, page, urls, erros };
  };

  const h = await abrir(HOME);
  await CAMINHOS.esperarApp(h.page, ['LOJAS_LISTA'], ['_monthRange', '_buildExtraPanel']);
  if (!await h.page.evaluate(() => !!window.gnExtraPool)) {
    check('o comparativo Caixa × Pool existe na aba Extra', false); await browser.close(); process.exit(1);
  }
  const g = await abrir(COM);
  await CAMINHOS.esperarApp(g.page, [], ['calcSemana', '_saldoPoolPorSemana']);

  // ── 1. O pool é o do Gorjetas, semana a semana ──
  const daqui = await h.page.evaluate(a => gnExtraPool.poolDaLoja(a, 50), BANGU);
  const deLa = await g.page.evaluate(a => {
    state.allData = a;
    const L = _saldoPoolPorSemana();
    return L.slice(0, 51).map((l, i) => { const c = calcSemana(getWD(i), i ? L[i - 1].sApos : 0); return { retido: l.retido, pool: c.poolRateio, rateado: c.funcCalc.reduce((t, f) => t + f.rateio, 0) }; });
  }, BANGU);
  const difs = daqui.filter((x, i) => !perto(x.retido, deLa[i].retido) || !perto(x.pool, deLa[i].pool) || !perto(x.rateado, deLa[i].rateado)).map(x => x.i);
  check('pool, rateio e saldo iguais aos do app Gorjetas em todas as 51 semanas', difs.length === 0, difs);
  check('e a conta não está vazia: a S47 rateou de verdade', daqui[47].rateado > 0 && daqui[47].faltas === 2, daqui[47]);
  check('a meia cota do Jovem Aprendiz entra no pool mas não conta como vinda de falta',
    daqui[49].pool > 0 && perto(daqui[49].deFaltas, 0) && daqui[49].faltas === 0, daqui[49]);
  check('na semana com falta, o pool veio todo da falta', perto(daqui[47].deFaltas, daqui[47].pool));

  // ── 2. O que é extra na saída do pool ──
  const cls = await h.page.evaluate(() => [['Recepção', ''], ['', 'Thaynara'], ['Falta func', 'Fulana chefe'], ['Dobra gerente', ''], ['7 extras', ''],
    ['Pagamento consumo cliente, cortesia', ''], ['Falta de caixa', ''], ['Repor a comissão da Cida', ''], ['Pagamento premiação corrida garçons', ''], ['ERRO 10%', ''], ['', '']]
    .map(([motivo, obs]) => gnExtraPool.saidaEhExtra({ motivo, obs })));
  check('setor, nome, "falta func", dobra e extras contam como extra', cls.slice(0, 5).every(Boolean), cls);
  check('consumo, falta de caixa, comissão, premiação, erro e saída sem motivo não contam', cls.slice(5).every(x => !x), cls);

  // ── 3. A tela ──
  await h.page.evaluate(([b, i]) => {
    LOJAS_LISTA = ['ITAQUERA', 'MAGLIA', 'BANGU', 'CAXIAS'];
    _dashComissoesAll = [{ loja: 'BANGU', all_data: b }, { loja: 'ITAQUERA', all_data: i }];
    document.body.innerHTML = '<div id="t" style="padding:10px"></div>';
    window.renderDashboard = () => { document.getElementById('t').innerHTML = gnExtraPool.toggle() + (gnExtraPool.ehPool() ? gnExtraPool.painel() : '<p>MES</p>'); };
    _extraGerLoaded = true; renderDashboard();
  }, [BANGU, ITAQUERA]);
  check('a aba continua abrindo no Extra do mês, como antes', /MES/.test(await h.page.innerText('#t')));
  await h.page.tap('text=Caixa × Pool');
  await h.page.waitForSelector('text=Semana a semana');
  const txt = async () => (await h.page.innerText('#t')).replace(/\s+/g, ' ');
  let t = await txt();
  check('Maglia fora', !/Maglia|9\.999/.test(t));
  check('caixa soma só as semanas fechadas, com o extra lançado em "Outros" e sem o mercado: R$ 700,00', /Extra pago pelo caixa R\$ 700,00 4 lançamentos/.test(t), t.slice(0, 500));
  check('pool pagou R$ 30,00 de extra e R$ 60,00 em outras saídas', /Extra pago pelo pool R\$ 30,00 mais R\$ 60,00 em outras saídas/.test(t), t.slice(0, 600));
  check('a semana aberta aparece como em andamento', /21\/12 a 27\/12 · em andamento/.test(t));
  const esperado = await h.page.evaluate(() => { const r = gnExtraPool.estado.dados.r, f = r.BANGU.filter(l => l.i < 50); return f.reduce((s, l) => s + Math.min(l.caixa, l.rateado), 0); });
  const cabia = await h.page.evaluate(v => _fmtBRL(v), esperado);
  check('"cabia no rateio" = o menor entre caixa e rateio, loja por loja e semana por semana', esperado > 0 && t.includes('Cabia no rateio ' + cabia), [cabia]);
  check('Itaquera pagou extra sem nenhuma falta marcada: a tela avisa, e só nela', (t.match(/não marcou nenhuma falta/g) || []).length === 1);
  check('loja sem gorjetas carregadas é dita como tal, não vira zero', /Caxias R\$ 0,00 sem gorjetas carregadas/.test(t), t.slice(-300));
  check('segunda entra na semana dela e domingo também', await h.page.evaluate(() => { const b = gnExtraPool.estado.dados.r.BANGU, v = i => b.find(l => l.i === i).caixa; return v(47) === 200 && v(48) === 100 && v(49) === 100 && v(50) === 500; }));
  check('a consulta vai em blocos de 4 semanas', h.urls.filter(u => u.includes('gn_caixa_fechamento')).length === 3, h.urls.length);

  const trilhos = await h.page.evaluate(() => [...new Set([...document.querySelectorAll('#t span')].filter(e => e.style.height === '8px' && !e.style.width).map(e => Math.round(e.getBoundingClientRect().width)))]);
  check('todas as barras têm o mesmo comprimento de fundo (senão a comparação engana)', trilhos.length === 1, trilhos);

  // ── 4. Uma loja, uma semana ──
  await h.page.selectOption('select[aria-label="Loja"]', 'ITAQUERA');
  await h.page.tap('text=30/11 a 06/12');
  t = await txt();
  check('na loja, a semana aberta mostra quem recebeu, com o texto escapado', t.includes('<b>Rui</b>') && t.includes('cobriu a falta da Ana'), t.slice(0, 900));
  await h.page.selectOption('select[aria-label="Loja"]', 'BANGU');
  await h.page.tap('text=07/12 a 13/12');
  t = await txt();
  check('mostra as saídas do pool com o motivo e quem faltou', /Extra · R\$ 30,00 · Recepção · Dani/.test(t) && /Outra saída · R\$ 10,00 · sem motivo/.test(t) && /Ana \(1\)/.test(t), t.slice(0, 1200));

  // ── 5. Relatórios ──
  const rel = await h.page.evaluate(() => { let o = null; window.gnRelatorioPDF = x => { o = x; }; gerarPDFExtraPool(); return { pdf: o, w: gnExtraPool.texto() }; });
  check('WhatsApp e PDF saem com o recorte da tela (Bangu)', /Bangu/.test(rel.w) && !/Itaquera/.test(rel.w) && /Bangu/.test(rel.pdf.titulo) && rel.pdf.kpis.length === 4 && !/em andamento|21\/12/.test(rel.w), rel.w);
  await h.page.tap('text=‹ Todas as lojas');
  await h.page.selectOption('select[aria-label="Período"]', '4');
  await h.page.waitForFunction(() => gnExtraPool.estado.dados && gnExtraPool.estado.dados.semanas.length === 5);
  check('trocar o período recalcula (4 fechadas + a atual)', true);

  for (const w of [320, 360, 1280]) {
    await h.page.setViewportSize({ width: w, height: 800 });
    const s = await h.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`nada passa da largura em ${w}px`, s <= 0, s);
  }

  // ── 6. Falha de rede e "só lê" ──
  await h.page.evaluate(async () => { window.gnFetchJson = async () => null; await gnExtraPool.carregar(); });
  check('sem rede diz que não carregou, em vez de mostrar zero', /Não deu pra carregar/.test(await txt()));
  check('nada é gravado', !h.urls.some(u => /ESCREVEU.*(caixa|comissoes)/.test(u)), h.urls.filter(u => /ESCREVEU/.test(u)));
  check('sem erro de JavaScript', !h.erros.length, h.erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
