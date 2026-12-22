// A nota entra na semana da DATA dela (05/12/2026).
//
// Caso real: Boulevard, NF 1240598 de 24/11 (picanha 41,25 kg, carne seca 21,01 kg) lançada
// pela loja na semana de 30/11 — cargo de loja só enxerga a semana atual, então a nota caía
// ali. O Check-list mostrava a picanha entrando na terça 01/12, semana sem entrega nenhuma.
// Em novembro foram 6 notas assim na rede, corrigidas à mão no banco.
//
// O que o teste cobra, rodando o app de verdade (formulário manual, XML da NF-e, tela, aviso
// de nota da semana no Lojas e na Home):
//   - nota com data da semana aberta: igual a antes, sem pergunta nenhuma;
//   - nota com data de outra semana: pergunta e grava NA SEMANA DA DATA; cancelar não grava;
//   - data no futuro: recusa; data muito antiga: a pergunta avisa pra conferir o ano;
//   - NF repetida é procurada na semana onde a nota vai entrar;
//   - a nota lançada aqui com data de outra semana continua visível (bloco próprio), dá pra
//     apagar, e continua contando no aviso de "nota da semana" (Lojas e Home);
//   - a data padrão do formulário é a LOCAL (toISOString é UTC: depois das 21h virava amanhã).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  // Terça 01/12/2026 de manhã: semana aberta = 30/11 a 06/12.
  await CAMINHOS.fixarRelogio(ctx, '2026-12-01T10:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof _continuarSalvarNota === 'function' && typeof confirmarMatchNF === 'function' && typeof goTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }

  const INS = await page.evaluate(() => {
    loja = 'PEDREIRA'; usuarioAtual = { nome: 'Estoquista', cargo: 'estoquista', loja }; abasPermitidas = null;
    semana = getMonday(new Date());
    _entregasVencidasAtivas = []; _notaFiscalPendenciasAtivas = []; _barrisSemPendente = false;
    entradasAll = {}; estIniAll = {};
    autoSave = () => {}; _atualizarTravaNotaFiscal = async () => {}; _sugerirEntregaCarne = () => {}; _syncUlPedidoAposNota = () => {};
    sbRequest = async () => [];
    window.__confirms = []; window.__resp = [];
    confirm = (m) => { window.__confirms.push(String(m)); return window.__resp.length ? window.__resp.shift() : true; };
    window.__toasts = []; const t0 = showToast; showToast = (m, ty, ms) => { window.__toasts.push(String(m)); try { t0(m, ty, ms); } catch (e) {} };
    tab = 'entradas'; render();
    return _insumosCadastrados()[0];
  });

  const salvar = (dataNF, nf, forn, resp) => page.evaluate(([dataNF, nf, forn, resp, INS]) => {
    window.__confirms = []; window.__resp = resp || []; window.__toasts = [];
    tab = 'entradas'; render();
    _continuarSalvarNota(dataNF, nf, forn, ['2026-12-20'], [{ insumo: INS, unidade: 'UN', qtd: 5, fatorLin: 1, custo: 10, codForn: '' }]);
    const por = {}; Object.keys(entradasAll).forEach(k => { por[k] = entradasAll[k].map(e => e.nf + '@' + e.dataNF); });
    return { por, confirms: window.__confirms, toasts: window.__toasts };
  }, [dataNF, nf, forn, resp, INS]);

  // ── 1) Data da semana aberta: igual a antes ──
  let r = await salvar('2026-11-30', '100', 'FORN A');
  check('nota de 30/11 (semana aberta) entra na semana aberta, sem pergunta', JSON.stringify(r.por) === JSON.stringify({ 'PEDREIRA|2026-11-30': ['100@2026-11-30'] }) && r.confirms.length === 0, r);

  // ── 2) Data da semana anterior: pergunta e grava na semana da data ──
  r = await salvar('2026-11-24', '1240598', 'FRIGORIFICO B', [true]);
  check('nota de 24/11 lançada na semana de 30/11 vai pra semana de 23/11 (não pra aberta)',
    JSON.stringify(r.por['PEDREIRA|2026-11-23']) === JSON.stringify(['1240598@2026-11-24']) && r.por['PEDREIRA|2026-11-30'].length === 1, r.por);
  check('…e quem lança é avisado antes (data, semana da nota e a semana aberta)',
    r.confirms.length === 1 && /24\/11\/2026/.test(r.confirms[0]) && /23\/11 a 29\/11/.test(r.confirms[0]) && /semana aberta, 30\/11/.test(r.confirms[0]) && !/semanas atrás/.test(r.confirms[0]), r.confirms);
  check('…e o aviso final diz em que semana a nota ficou', r.toasts.some(t => /salvos na semana de 23\/11 \(data da nota\)/.test(t)), r.toasts);

  // ── 3) Cancelar não grava ──
  r = await salvar('2026-11-25', '555', 'FORN C', [false]);
  check('cancelou na pergunta: nada é gravado', !Object.values(r.por).flat().some(x => x.startsWith('555@')) && r.confirms.length === 1, r);

  // ── 4) Data no futuro: recusa sem perguntar ──
  r = await salvar('2026-12-02', '666', 'FORN D');
  check('data no futuro (02/12, hoje é 01/12): recusa, nada gravado', !Object.values(r.por).flat().some(x => x.startsWith('666@')) && r.confirms.length === 0 && r.toasts.some(t => /está no futuro/.test(t)), r);

  // ── 5) NF repetida: procurada na semana onde a nota vai entrar ──
  r = await salvar('2026-11-24', '1240598', 'FRIGORIFICO B', [true, false]);
  check('mesma NF de 24/11 de novo: avisa "já foram lançados… semana de 23/11" (e cancelar não grava)',
    r.confirms.length === 2 && /já foram lançados nesta nota \(NF 1240598\).*semana de 23\/11/s.test(r.confirms[1]) && r.por['PEDREIRA|2026-11-23'].length === 1, r);

  // ── 6) Data muito antiga: a pergunta pede pra conferir o ano ──
  r = await salvar('2026-10-01', '777', 'FORN E', [false]);
  check('nota de 01/10 (9 semanas atrás): a pergunta avisa pra conferir data e ano', r.confirms.length === 1 && /9 semanas atrás — confira se a data \(e o ano\)/.test(r.confirms[0]), r.confirms);

  // ── 7) Tela: a nota lançada aqui com data de outra semana continua visível ──
  const tela = await page.evaluate(() => {
    // Nota antiga, lançada de fato na semana de 23/11 (id = instante do lançamento): não é desta semana.
    entradasAll['PEDREIRA|2026-11-23'].push({ id: String(Date.parse('2026-11-25T10:00:00-03:00')) + 'abc', insumo: 'X', nf: '999', fornecedor: 'ANTIGA', dataNF: '2026-11-25', qtd: 1, custoUnit: 1 });
    tab = 'entradas'; render();
    const bloco = document.getElementById('entForaSemana');
    return { bloco: bloco ? bloco.innerText.replace(/\s+/g, ' ') : null, fora: _notasLancadasAquiEmOutraSemana().map(x => x.k + ':' + x.e.nf) };
  });
  check('bloco "Lançadas nesta semana com data de outra semana" mostra a NF de 24/11 e a semana dela',
    tela.bloco && /Lançadas nesta semana com data de outra semana/i.test(tela.bloco) && /NF 1240598 · 2026-11-24/.test(tela.bloco) && /semana de 23\/11/.test(tela.bloco) && /FRIGORIFICO B/.test(tela.bloco), tela);
  check('…e não puxa nota antiga daquela semana (lançada lá mesmo, em 25/11)', JSON.stringify(tela.fora) === JSON.stringify(['PEDREIRA|2026-11-23:1240598']), tela.fora);

  // ── 8) Aviso de nota da semana (Lojas): a nota lançada aqui continua contando ──
  const av = await page.evaluate(() => {
    provisoesEntrega = [];
    provisoesHistorico = [{ fornecedor: 'Frigorifico B', valor_previsto: 50, data_entrega: '2026-11-30', status: 'RECEBIDO_OK' },
                          { fornecedor: 'Forn Z', valor_previsto: 50, data_entrega: '2026-11-30', status: 'RECEBIDO_OK' }];
    return getAvisosNotaFiscal().map(a => a.fornecedor + ':' + a.tipo);
  });
  check('aviso de nota da semana: a entrega do Frigorífico B (30/11) acha a NF lançada nesta semana; a do Forn Z segue "sem nota"',
    JSON.stringify(av) === JSON.stringify(['Forn Z:sem_nota']), av);

  // ── 9) XML da NF-e: mesma regra ──
  const xml = await page.evaluate(async () => {
    const out = {};
    const abrir = () => { document.getElementById('modalMatchNF') && document.getElementById('modalMatchNF').remove();
      abrirModalMatchNF([{ xProd: 'PICANHA MATU. DE SOL PROD', qCom: 41.25, uCom: 'KG', vUnCom: 60 }], '888', 'FRIGORIFICO XML', '2026-11-24', ['2026-12-20']); };
    abrir(); await new Promise(r => setTimeout(r, 50));
    window.__confirms = []; window.__resp = [false];
    confirmarMatchNF();
    out.cancelou = { modalAberto: !!document.getElementById('modalMatchNF'), gravou: Object.values(entradasAll).flat().some(e => e.nf === '888'), confirms: window.__confirms.slice() };
    window.__confirms = []; window.__resp = [true]; window.__toasts = [];
    confirmarMatchNF();
    out.ok = { k23: (entradasAll['PEDREIRA|2026-11-23'] || []).filter(e => e.nf === '888').map(e => e.dataNF), k30: (entradasAll['PEDREIRA|2026-11-30'] || []).filter(e => e.nf === '888').length,
      toasts: window.__toasts.slice() };
    out.id = ((entradasAll['PEDREIRA|2026-11-23'] || []).find(e => e.nf === '888') || {}).id;
    return out;
  });
  check('XML com data 24/11, cancelou: modal continua aberto e nada é gravado', xml.cancelou.modalAberto && !xml.cancelou.gravou && xml.cancelou.confirms.length === 1, xml.cancelou);
  check('XML com data 24/11, confirmou: entra na semana de 23/11 (não na aberta) e avisa', JSON.stringify(xml.ok.k23) === '["2026-11-24"]' && xml.ok.k30 === 0 && xml.ok.toasts.some(t => /importado\(s\) na semana de 23\/11/.test(t)), xml.ok);

  // ── 10) Corrigir e apagar acham a nota na semana dela ──
  const del = await page.evaluate((idXml) => {
    const idB = entradasAll['PEDREIRA|2026-11-23'].find(e => e.nf === '1240598').id;
    const kCorr = _kDaEntrada(idXml);
    delEntrada(idB);
    return { kCorr, restam: entradasAll['PEDREIRA|2026-11-23'].map(e => e.nf), aberta: entradasAll['PEDREIRA|2026-11-30'].map(e => e.nf) };
  }, xml.id);
  check('correção de nome acha a nota do XML na semana de 23/11', del.kCorr === 'PEDREIRA|2026-11-23', del);
  check('apagar a NF de 24/11 tira da semana de 23/11 e não mexe na aberta', JSON.stringify(del.restam) === JSON.stringify(['999', '888']) && JSON.stringify(del.aberta) === '["100"]', del);

  // ── 11) Data padrão do formulário é a local (22h30 de 01/12 = 01h30 UTC de 02/12) ──
  await ctx.clock.setFixedTime(new Date('2026-12-01T22:30:00-03:00'));
  const dataPadrao = await page.evaluate(() => { tab = 'entradas'; render(); return (document.getElementById('entDataNF') || {}).value; });
  check('às 22h30 de 01/12 o campo "data da nota" vem 01/12 (não 02/12 do UTC)', dataPadrao === '2026-12-01', dataPadrao);
  check('nenhum erro de página no Lojas', erros.length === 0, erros);

  // ── 12) Home: card "nota fiscal" da loja = mesma conta do Painel e da trava do Lojas ──
  // (05/12/2026) Antes casava fornecedor por nome (nome curto do Pedido × razão social da nota)
  // e acusava "sem nota" em quase toda loja. Agora: recebido na semana fechada × NF lançada
  // (rpc gn_nf_semana), corte na metade. Hoje é 01/12 → semana fechada = 23/11 a 29/11.
  const ctxH = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctxH, '2026-12-01T10:00:00-03:00');
  await ctxH.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctxH.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const ph = await ctxH.newPage();
  const errosH = []; ph.on('pageerror', e => errosH.push(String(e.message)));
  for (let t = 1; ; t++) {
    await ph.goto('file://' + HOME);
    try { await ph.waitForFunction(() => { try { return typeof _renderPendenciasLojaHome === 'function' && typeof LOJAS_LISTA !== 'undefined' && LOJAS_LISTA.includes('PEDREIRA'); } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Home não carregou'); }
  }
  if (!(await ph.evaluate(() => typeof _nfSemanaAlertas === 'function' && _nfSemanaAlertas.length >= 3))) {
    console.log('FALHOU: o card da loja ainda não usa a conta do Painel (_nfSemanaAlertas com dados por parâmetro) — contraprova esperada');
    falhou++;
  } else {
    // rpc: [{tipo:'rec', chave:<slug>, n, valor}, {tipo:'nf', chave:<loja>, n, valor}] — ou null (falha de rede)
    const home = (lojaH, rpc, provNomesCurtos) => ph.evaluate(async ([lojaH, rpc, provNomesCurtos]) => {
      let el = document.getElementById('pendencias-loja-home-card');
      if (!el) { el = document.createElement('div'); el.id = 'pendencias-loja-home-card'; document.body.appendChild(el); }
      window.__semRpc = null; window.__provConsultada = false;
      window.gnFetchJson = async (url, H, tag, def, opt) => {
        if (/rpc\/gn_nf_semana/.test(url)) { window.__semRpc = JSON.parse(opt.body).p_semana; return rpc; }
        if (/gn_provisoes/.test(url)) { window.__provConsultada = true; return provNomesCurtos || def; }
        return def;
      };
      await _renderPendenciasLojaHome(true, { loja: lojaH }, false);
      return { txt: el.innerText.replace(/\s+/g, ' '), sem: window.__semRpc, prov: window.__provConsultada };
    }, [lojaH, rpc, provNomesCurtos || null]);
    const rows = (slug, rec, lojaNf, nf) => [{ tipo: 'rec', chave: slug, n: 12, valor: rec }, { tipo: 'nf', chave: lojaNf, n: 30, valor: nf }];
    // Pedreira recebeu 10 mil e lançou 2 mil → cobra; com os fornecedores de nome curto do caso real (não podem mais virar aviso)
    const curtos = [{ fornecedor: 'KIPOLPA', valor_previsto: 800, data_entrega: '2026-11-30', status: 'RECEBIDO_OK' }, { fornecedor: 'COCA COLA', valor_previsto: 900, data_entrega: '2026-11-30', status: 'RECEBIDO_OK' }];
    let h = await home('PEDREIRA', rows('pedreira', 10000, 'PEDREIRA', 2000), curtos);
    check('Home: lançou R$ 2 mil de NF pra R$ 10 mil recebidos na semana fechada → aviso com os valores e a semana (23/11)',
      /lançou só R\$\s?2[.,]?0?.*de NF pra R\$\s?10.*recebidos \(semana de 23\/11\)/.test(h.txt) && h.sem === '2026-11-23', h);
    check('…e não aparece mais o "fornecedor sem nota" por nome (KIPOLPA, COCA COLA) — nem consulta provisões pra isso', !/sem nota lançada corretamente|KIPOLPA|COCA COLA/.test(h.txt) && !h.prov, h);
    const painel = await ph.evaluate(() => _nfSemanaAlertas('PEDREIRA', LOJA_DISPLAY['PEDREIRA'] || 'PEDREIRA', { sem: '2026-11-23', rec: { pedreira: { n: 12, valor: 10000 } }, nf: { PEDREIRA: { n: 30, valor: 2000 } } })[0].msg);
    check('…é a mesma frase do Painel › Atenção (mesma função)', h.txt.includes(painel), { painel, card: h.txt });
    h = await home('PEDREIRA', rows('pedreira', 10000, 'PEDREIRA', 6000));
    check('Home: NF de R$ 6 mil pra R$ 10 mil recebidos (acima da metade) → sem aviso de nota', !/🧾/.test(h.txt), h);
    // Norte Shopping: slug norte_shopping no recebido, chave "NORTE SHOPPING" na NF (o comKey "NORTE" não entra)
    h = await home('NORTE SHOPPING', rows('norte_shopping', 37600, 'NORTE SHOPPING', 30000));
    check('Home (Norte Shopping): NF lançada na linha da loja conta — sem aviso falso', !/🧾/.test(h.txt), h);
    h = await home('NORTE SHOPPING', rows('norte_shopping', 37600, 'NORTE SHOPPING', 0));
    check('Home (Norte Shopping): recebeu e não lançou nada → "sem NF lançada na semana de 23/11"', /sem NF lançada na semana de 23\/11 — recebeu R\$/.test(h.txt), h);
    h = await home('PEDREIRA', null);
    check('Home: falha de rede na conta da semana não acusa nada', !/🧾|📦/.test(h.txt), h);
  }
  check('nenhum erro de página na Home', errosH.length === 0, errosH);

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
