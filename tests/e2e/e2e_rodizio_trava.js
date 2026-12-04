// "Pode considerar o rodízio. Porém estamos pra encerrar o rodízio, tem como colocar uma
//  opção pra travar o desconto do rodízio. Pois assim que acabar tenho como travar." (04/12/2026)
//
// Cobra:
//   · a trava (gn_rodizio_config.encerrado_desde): do dia travado em diante o rodízio lançado
//     no caixa NÃO desconta carne de sol; antes dele continua igual (histórico não muda);
//   · vale nos três lugares que descontam: Painel › Carnes, Acompanhamento e Estoque;
//   · Estoque passa a contar o rodízio: 250 g de carne de sol pronta por rodízio, convertida
//     pelo vínculo CARNE DE SOL PROD (in natura com a perda da salga) — a mesma conta da ficha;
//   · a tela de trava só grava pela RPC com nome + senha (o banco confere) e reabre igual.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || process.env.ARQ || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };

const corte = (ini, ent, fim) => ({ inicial: String(ini), ent_qua: String(ent), contagem_final: fim === null ? '' : String(fim) });
const LINHAS = [
  { loja: 'Bangu', semana_inicio: '2026-10-19', updated_at: '2026-10-26T14:00:00Z',
    carnes: { carne_sol: corte(92.3, 179.2, 92.3), picanha: corte(20, 0, 10), carne_seca: corte(8, 0, 4), camarao: corte(4, 0, 2) } },
];
// Bangu: 36 rodízios na terça 20/10 e 25 na quinta 22/10 = 61.
const ROD = [
  { loja: 'BANGU', data: '2026-10-20', rodizio_inteira: 25, rodizio_meia: 11 },
  { loja: 'BANGU', data: '2026-10-22', rodizio_inteira: 15, rodizio_meia: 10 },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-10-26T15:00:00');
  let cfg = [];            // o que gn_rodizio_config devolve
  const rpcs = [];
  let rpcResposta = null;  // { status, body }
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (/gn_rodizio_config/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(cfg) });
    if (/rpc\/gn_rodizio_encerrar/.test(u)) {
      rpcs.push(JSON.parse(r.request().postData() || '{}'));
      const x = rpcResposta || { status: 200, body: {} };
      return r.fulfill({ status: x.status, contentType: 'application/json', body: JSON.stringify(x.body) });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try {
      await page.waitForFunction(() => {
        try { return typeof _buildCarnesPanel === 'function' && Array.isArray(LOJAS_LISTA) && window.gnEstoque && window.gnAcomp; }
        catch (e) { return false; }
      }, null, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  check('o módulo da trava está carregado na Home', await page.evaluate(() => !!(window.gnRodizio && window.gnRodizio.encerrar)));

  const painel = (desde) => page.evaluate(async ({ LINHAS, ROD, desde }) => {
    window.gnRodizio._limpar();
    const orig = window.gnFetchJson;
    window.gnFetchJson = async (url) => {
      if (/checklist_carnes/.test(url)) return LINHAS;
      if (/gn_caixa_fechamento/.test(url)) return ROD;
      return [];
    };
    _carnesGerLoaded = false; _carnesGerData = null; _carnesGerOff = 0; _carnesRelatorioLojasFiltro = [];
    try { await _loadCarnesGerencia(); } finally { window.gnFetchJson = orig; }
    const el = document.createElement('div'); el.innerHTML = _buildCarnesPanel();
    const trava = el.querySelector('.carnes-rod-trava');
    return { rodizios: (_carnesGerData.porLoja.BANGU || {}).rodizios, rodDia: (_carnesGerData.porLoja.BANGU || {}).rodDia,
      trava: trava ? trava.textContent.replace(/\s+/g, ' ').trim() : null, txt: el.textContent.replace(/\s+/g, ' ').trim() };
  }, { LINHAS, ROD, desde });

  // ══ Sem trava: tudo como era ════════════════════════════════════════════════════
  cfg = [];
  const livre = await painel();
  check('sem trava, Bangu segue com os 61 rodízios', livre.rodizios === 61, JSON.stringify(livre.rodizios));
  check('e a aba mostra "Rodízio ativo" com o botão de encerrar', /Rodízio ativo/.test(livre.trava || '') && /Encerrar rodízio/.test(livre.trava || ''), livre.trava);

  // ══ Trava no meio da semana: antes conta, depois não ══════════════════════════════
  cfg = [{ encerrado_desde: '2026-10-22', alterado_por: 'Tiago', alterado_em: '2026-10-22T10:00:00Z' }];
  const meio = await painel();
  check('trava em 22/10: só os 36 rodízios de terça descontam', meio.rodizios === 36, JSON.stringify(meio));
  check('o dia a dia também: quinta fica sem rodízio', meio.rodDia && meio.rodDia[1] === 36 && !meio.rodDia[3], JSON.stringify(meio.rodDia));
  check('e a aba diz que está encerrado desde 22/10', /Rodízio encerrado desde 22\/10\/2026/.test(meio.trava || ''), meio.trava);
  check('com o botão de reabrir', /Reabrir/.test(meio.trava || ''), meio.trava);

  // ══ Semana inteira depois da trava: nenhum desconto, e o card explica ═══════════════
  cfg = [{ encerrado_desde: '2026-10-19' }];
  const toda = await painel();
  check('semana toda travada: zero rodízio descontado', toda.rodizios === 0, JSON.stringify(toda.rodizios));
  check('o card diz "rodízio encerrado", não "rodízio não lançado"',
    /Rodízio encerrado desde 19\/10 — não desconta carne de sol/.test(toda.txt) && !/não lançados no fechamento de caixa/.test(toda.txt), toda.txt.slice(0, 900));

  // ══ Leitura falhou: não trava nada (não some rodízio por erro de rede) ═════════════
  const falha = await page.evaluate(async () => {
    window.gnRodizio._limpar();
    const of = window.fetch; window.fetch = () => Promise.reject(new Error('rede'));
    try { return await window.gnRodizio.carregar(); } finally { window.fetch = of; }
  });
  check('leitura da trava falhou: rodízio continua contando (sem trava) e marca erro', falha.erro === true && !falha.encerrado_desde, JSON.stringify(falha));

  // ══ Acompanhamento: mesmo filtro ═════════════════════════════════════════════════
  const acomp = async (desde) => {
    cfg = desde ? [{ encerrado_desde: desde }] : [];
    return page.evaluate(async ({ ROD }) => {
      window.gnRodizio._limpar();
      const orig = window.gnFetchJson;
      window.gnFetchJson = async (url) => (/gn_caixa_fechamento/.test(url) ? ROD : []);
      try {
        const r = await window.gnAcomp.carregar({ off: -1, lojas: ['BANGU'] });
        const p = r.porLoja.BANGU || {};
        return { rodDia: p.rodDia, enc: r.rodizioEncerradoDesde };
      } finally { window.gnFetchJson = orig; }
    }, { ROD });
  };
  const a0 = await acomp(null), a1 = await acomp('2026-10-22');
  check('Acompanhamento sem trava: terça 36 e quinta 25', a0.rodDia && a0.rodDia[1] === 36 && a0.rodDia[3] === 25, JSON.stringify(a0));
  check('Acompanhamento com trava em 22/10: quinta sai da conta', a1.rodDia && a1.rodDia[1] === 36 && !a1.rodDia[3] && a1.enc === '2026-10-22', JSON.stringify(a1));

  // ══ Estoque: rodízio entra no consumo da carne de sol, pelo vínculo ════════════════
  const est = (rod, extra) => page.evaluate(({ rod, extra }) => {
    const fd = { fichas: {}, cat: {}, vinc: { 'CARNE DE SOL PROD': { tipo: 'catalogo', item_id: 207, fator: 1.0638, status: 'confirmado' } } };
    const e = Object.assign({
      loja: { slug: 'bangu', userKey: 'BANGU' }, A: { data: '2026-10-19' }, F: { data: '2026-10-26' }, ate: '2026-10-25',
      conv: [{ item_id: 207, base: 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'auto' }],
      catPorId: { 'u-sol': { item: 207, und: 'KG', upc: 0, regiao: 'RJ' } }, catBase: { 207: { produto: 'Carne de sol', und: 'KG', custo: 45.99, regiao: 'RJ' } },
      catReg: { 207: { produto: 'Carne de sol', und: 'KG', custo: 45.99, regiao: 'RJ' } }, fd, cad: [],
      contA: [{ catalogo_id: 'u-sol', atual: 100 }], contF: [{ catalogo_id: 'u-sol', atual: 70 }], rec: [], pend: [], vend: [], avarias: [], transf: [], ajustes: [], rod,
    }, extra || {});
    const r = window.gnEstoque.calcularSemana(e);
    const L = r.itens.filter(i => i.item_id === 207)[0] || {};
    return { cons: L.cons, coberto: L.coberto, calculado: L.calculado, rodizio: r.rodizio };
  }, { rod, extra });
  const e1 = await est(ROD);
  // 61 × 0,25 = 15,25 kg pronta × 1,0638 = 16,223 kg in natura.
  check('Estoque: 61 rodízios × 250 g × 1,0638 = 16,22 kg de carne de sol no consumo', Math.abs((e1.cons || 0) - 16.22295) < 0.001, JSON.stringify(e1));
  check('e a carne de sol fica calculada (coberta)', e1.coberto === true && e1.calculado === true, JSON.stringify(e1));
  check('o resultado traz o resumo do rodízio (61, 15,25 kg)', e1.rodizio && e1.rodizio.n === 61 && Math.abs(e1.rodizio.kg - 15.25) < 1e-9, JSON.stringify(e1.rodizio));
  const e2 = await est(ROD.concat([{ loja: 'BANGU', data: '2026-10-26', rodizio_inteira: 50, rodizio_meia: 0 }]));
  check('rodízio do dia da contagem que fecha não entra (janela da semana)', e2.rodizio.n === 61, JSON.stringify(e2.rodizio));
  const e3 = await page.evaluate((ROD) => window.gnRodizio.filtrar(ROD, { encerrado_desde: '2026-10-22' }), ROD);
  const e3r = await est(e3, { rodEncerradoDesde: '2026-10-22' });
  check('Estoque com trava em 22/10: só os 36 de terça (9 kg pronta)', e3r.rodizio.n === 36 && Math.abs(e3r.cons - 36 * 0.25 * 1.0638) < 0.001, JSON.stringify(e3r));

  // A carga do Estoque busca o rodízio e aplica a trava por loja (Maglia fora).
  const carga = await page.evaluate(async (ROD) => {
    window.gnRodizio._limpar();
    const vistas = [];
    const of = window.gnFetchJson;
    window.gnFetchJson = async (url) => { vistas.push(url); return /gn_caixa_fechamento/.test(url) ? ROD : []; };
    try { await window.gnEstoque.carregarSemana('2026-11-30'); } catch (e) {} finally { window.gnFetchJson = of; }
    return vistas.filter(u => /gn_caixa_fechamento/.test(u));
  }, ROD);
  check('a carga do Estoque busca os rodízios da semana no fechamento de caixa',
    carga.some(u => /rodizio_inteira/.test(u) && /data=gte\.2026-11-30/.test(u)), JSON.stringify(carga));

  // ══ Tela de trava: grava pela RPC com nome e senha ═══════════════════════════════
  cfg = [];
  await painel();
  await page.evaluate(() => {
    const host = document.createElement('div'); host.id = 'trava-teste'; document.body.appendChild(host);
    window.renderDashboard = () => { host.innerHTML = _carnesRodTravaHtml(_carnesGerData && _carnesGerData.rodEncerradoDesde); };
    _carnesRodTravaAberta = false; window.renderDashboard();
  });
  await page.click('#trava-teste .carnes-rod-abrir');
  check('o botão abre o formulário com data, nome e senha',
    await page.evaluate(() => !!document.querySelector('#trava-teste .carnes-rod-desde') && !!document.querySelector('#trava-teste .carnes-rod-senha')));
  page.on('dialog', d => d.accept());
  // Senha errada: o banco recusa e a tela avisa, sem trava.
  rpcResposta = { status: 400, body: { message: 'Nome ou senha inválidos, ou sem permissão (só mestre).' } };
  const alertas = [];
  await page.exposeFunction('__alerta', m => alertas.push(m));
  await page.evaluate(() => { window.alert = m => window.__alerta(m); window.confirm = () => true; });
  await page.fill('#trava-teste .carnes-rod-desde', '2026-12-15');
  await page.fill('#trava-teste .carnes-rod-nome', 'Fulano');
  await page.fill('#trava-teste .carnes-rod-senha', 'errada');
  await page.click('#trava-teste .carnes-rod-salvar');
  await page.waitForTimeout(400);
  check('senha errada: o banco recusa e a tela mostra o motivo', alertas.some(m => /só mestre/.test(m)), JSON.stringify(alertas));
  check('o pedido levou nome, senha e a data escolhida', rpcs[0] && rpcs[0].p_nome === 'Fulano' && rpcs[0].p_senha === 'errada' && rpcs[0].p_desde === '2026-12-15', JSON.stringify(rpcs));
  // Senha certa: grava e recarrega a aba com a trava.
  rpcResposta = { status: 200, body: { id: 1, encerrado_desde: '2026-12-15' } };
  cfg = [{ encerrado_desde: '2026-12-15' }];
  await page.fill('#trava-teste .carnes-rod-senha', 'certa');
  await page.click('#trava-teste .carnes-rod-salvar');
  await page.waitForFunction(() => /encerrado desde 15\/12/.test((document.querySelector('#trava-teste') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
  const depois = await page.evaluate(() => document.querySelector('#trava-teste').textContent.replace(/\s+/g, ' '));
  check('com a senha certa grava e a aba passa a mostrar "encerrado desde 15/12"', /encerrado desde 15\/12\/2026/.test(depois), depois);
  // Reabrir: manda p_desde null.
  await page.click('#trava-teste .carnes-rod-abrir');
  check('ao reabrir não pede data', await page.evaluate(() => !document.querySelector('#trava-teste .carnes-rod-desde')));
  cfg = [];
  rpcResposta = { status: 200, body: { id: 1, encerrado_desde: null } };
  await page.fill('#trava-teste .carnes-rod-nome', 'Fulano');
  await page.fill('#trava-teste .carnes-rod-senha', 'certa');
  await page.click('#trava-teste .carnes-rod-salvar');
  await page.waitForTimeout(600);
  const ult = rpcs[rpcs.length - 1];
  check('reabrir manda a data vazia (rodízio volta a contar)', ult && ult.p_desde === null, JSON.stringify(rpcs));

  check('nenhum erro de JavaScript na página', !erros.length, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
