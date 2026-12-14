// Trava de NF por semana: mostra nota a nota o que compõe o recebido da semana cobrada (12/12/2026).
// Itaquera "lançou as notas e não aparece": as notas estavam com data da semana atual. A trava
// agora diz qual nota da semana foi lançada com data de outra semana (e pra qual semana foi),
// quais não foram lançadas e quanto chegou sem número de nota. Fonte: rpc gn_nf_semana_notas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

const NOTAS = [
  { fornecedor: 'COCA COLA', nota_digitada: '458721', valor: 2000, itens: 3, recebido_em: '2026-12-02' },
  { fornecedor: 'AMBEV', nota_digitada: '000.111.222', valor: 1000, itens: 2, recebido_em: '2026-12-03' },
  { fornecedor: 'PETISCOS', nota_digitada: null, valor: 3417.2, itens: 14, recebido_em: '2026-11-30' },
];
const avaliar = (page, cfg) => page.evaluate(async (cfg) => {
  _entregasVencidasAtivas = []; _barrisSemPendente = false;
  loja = 'ITAQUERA'; usuarioAtual = { nome: 'Ana', cargo: 'gerente', loja }; abasPermitidas = null;
  Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
  Object.entries(cfg.entradas || {}).forEach(([sem, arr]) => { entradasAll[loja + '|' + sem] = arr; });
  sbRequest = async (rota, opt) => {
    const b = opt && opt.body ? JSON.parse(opt.body) : {};
    if (/rpc\/gn_nf_semana_notas/.test(rota)) { if (cfg.falhaNotas) throw new Error('offline'); return b.p_semana === '2026-11-30' ? cfg.notas : []; }
    if (/rpc\/gn_nf_semana/.test(rota)) return b.p_semana === '2026-11-30' ? [{ tipo: 'rec', chave: 'itaquera', n: 19, valor: 6417.2 }, { tipo: 'nf', chave: 'ITAQUERA', n: 0, valor: 0 }] : [];
    return [];
  };
  tab = 'home'; try { render(); } catch (e) {}
  await _atualizarTravaNotaFiscal();
  const ov = document.getElementById('nota-fiscal-trava-overlay');
  const texto = ov ? ov.innerText.replace(/\s+/g, ' ') : '';
  goTab('entradas');
  const card = document.getElementById('nfSemanaCobrada');
  const cardTxt = card ? card.innerText.replace(/\s+/g, ' ') : '';
  return { pend: _notaFiscalPendenciasAtivas.length, texto, cardTxt, tab };
}, cfg);

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-12T10:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof _calcularNotasFiscaisPendentes === 'function' && typeof goTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }

  // Coca lançada HOJE com a data de hoje (10/12) → caiu na semana 07/12; a semana 30/11 segue em R$ 0.
  const errada = await avaliar(page, { notas: NOTAS, entradas: { '2026-12-07': [{ id: String(Date.now()), insumo: 'COCA', qtd: 10, custoUnit: 200, dataNF: '2026-12-10', nf: '458721' }] } });
  check('trava continua (a nota foi pra outra semana)', errada.pend === 1, errada);
  check('trava aponta a nota lançada com data de outra semana e pra onde ela foi',
    /Nota desta semana lançada com data de outra semana/.test(errada.texto) && /NF 458721 · COCA COLA \(chegou 02\/12\) — lançada com data 10\/12, foi pra semana de 07\/12/.test(errada.texto) && /corrija a Data NF/.test(errada.texto), errada.texto);
  check('trava lista a não lançada (número sem zeros e sem pontos)', /Não lançadas \(1\): NF 111222 AMBEV — R\$ 1\.000,00/.test(errada.texto), errada.texto);
  check('trava mostra o que chegou sem número de nota', /R\$ 3\.417,20 chegou sem número de nota na Entrega \(PETISCOS\)/.test(errada.texto), errada.texto);
  check('nas Entradas (a porta) o mesmo detalhe aparece num card', errada.tab === 'entradas' && /Semana de 30\/11 a 06\/12/.test(errada.cardTxt) && /foi pra semana de 07\/12/.test(errada.cardTxt), errada.cardTxt);

  // Corrigida a data (02/12): conta na semana certa — o aviso de semana errada some.
  const certa = await avaliar(page, { notas: NOTAS, entradas: { '2026-11-30': [{ id: 'x', insumo: 'COCA', qtd: 10, custoUnit: 200, dataNF: '2026-12-02', nf: '458721' }] } });
  check('data corrigida: some o aviso de semana errada, segue a lista do que falta', certa.pend === 1 && !/outra semana/.test(certa.texto) && /Não lançadas \(1\)/.test(certa.texto), certa.texto);

  // Lançou o bastante (Coca + Ambev = R$ 3.300 ≥ metade de 6.417,20): sai da trava e o card some.
  const liberou = await avaliar(page, { notas: NOTAS, entradas: { '2026-11-30': [
    { id: 'x', insumo: 'COCA', qtd: 10, custoUnit: 200, dataNF: '2026-12-02', nf: '458721' },
    { id: 'y', insumo: 'AMBEV', qtd: 10, custoUnit: 130, dataNF: '2026-12-03', nf: '111222' }] } });
  check('lançado ≥ metade: sem trava e sem card', liberou.pend === 0 && !liberou.cardTxt && liberou.tab === 'entradas', liberou);

  // Sem rede no detalhe: a trava continua igual, só sem o nota a nota.
  const semDet = await avaliar(page, { notas: NOTAS, falhaNotas: true });
  check('falha no detalhe não muda a trava (só não mostra o nota a nota)', semDet.pend === 1 && /mínimo pra liberar/.test(semDet.texto) && !/Não lançadas/.test(semDet.texto), semDet.texto);

  // Campo com duas notas ("458721-458722", R$ 2.000): cada uma vale R$ 1.000 — senão o total dobra (14/12/2026).
  const duas = await page.evaluate(() => {
    const d = _nfSemanaDetalhe({ semIni: '2026-11-30', semFim: '2026-12-06', notasRec: [{ fornecedor: 'COCA COLA', nota_digitada: '458721-458722', valor: 2000, itens: 3, recebido_em: '2026-12-02' }] }, {}, 'ITAQUERA');
    return d.falta.map(n => n.numero + ':' + n.valor).join();
  });
  check('duas notas no mesmo campo: o valor é dividido entre elas', duas === '458721:1000,458722:1000', duas);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
