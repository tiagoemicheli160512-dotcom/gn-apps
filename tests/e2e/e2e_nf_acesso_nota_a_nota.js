// Trava de NF nos OUTROS apps mostra nota a nota (14/12/2026).
// Norte Shopping: "ela disse que já lançou tudo certinho e voltou a travar". A tela dos outros
// apps (gn-nf-acesso.js) só dizia recebido × lançado — a gerente não tinha como ver QUAIS notas
// faltavam. Agora cada semana cobrada traz, da rpc gn_nf_semana_notas_situacao: nota lançada com
// data de outra semana (⚠️), as não lançadas (número, fornecedor, valor) e o que chegou sem número.
// Cenário: segunda 14/12, semana 07/12 com R$ 59.304 recebidos e R$ 28.774 lançados (números reais).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const pub = f => CAMINHOS.pub(f);
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const NOTAS = [
  { fornecedor: 'ANGELO', numero: '18484', nota_digitada: '18484', valor: 522, recebido_em: '2026-12-08', situacao: 'certa', data_nf: null },
  { fornecedor: 'CIA MATHEUS', numero: '2963443', nota_digitada: '2963443', valor: 1075.2, recebido_em: '2026-12-08', situacao: 'outra', data_nf: '2026-12-04' },
  { fornecedor: 'AMBEV', numero: '46699', nota_digitada: '046699', valor: 5351.77, recebido_em: '2026-12-09', situacao: 'falta', data_nf: null },
  { fornecedor: 'COCA COLA', numero: '2693688', nota_digitada: '2693688', valor: 3108.99, recebido_em: '2026-12-09', situacao: 'falta', data_nf: null },
  { fornecedor: 'PETISCOS', numero: null, nota_digitada: null, valor: 4785.5, recebido_em: '2026-12-10', situacao: 'sem_numero', data_nf: null },
  { fornecedor: 'TOP ALTO', numero: null, nota_digitada: null, valor: 1157.97, recebido_em: '2026-12-10', situacao: 'sem_numero', data_nf: null },
];

function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/gn_nf_semana_notas_situacao/.test(u)) {
      cen.notasPedidas.push(JSON.parse(req.postData() || '{}'));
      if (cen.notasFalha) return r.fulfill({ status: 500, body: '{}' });
      return json(cen.notas);
    }
    if (/rpc\/gn_nf_semana/.test(u)) {
      const sem = JSON.parse(req.postData() || '{}').p_semana;
      const rows = [{ tipo: 'nf', chave: 'NORTE SHOPPING', n: 0, valor: (cen.nf || {})[sem] || 0 }];
      if ((cen.rec || {})[sem]) rows.push({ tipo: 'rec', chave: 'norte_shopping', n: 120, valor: cen.rec[sem] });
      return json(rows);
    }
    if (/rpc\/gn_travas_sync/.test(u)) return json(1);
    if (/gn_lojas\?loja=eq\./.test(u)) { const saldo = {}; for (let i = 0; i < 25; i++) saldo['u' + i] = 1; return json([{ all_data: { utensilios_saldo: saldo } }]); }
    if (/AVARIAS_SEM_SEMANA/.test(u)) return r.fulfill({ status: 500, body: '{}' });
    return json([]);
  });
}
const cenario = extra => Object.assign({
  rec: { '2026-11-30': 37522, '2026-12-07': 59304.46 }, nf: { '2026-11-30': 47171, '2026-12-07': 28774.75 },
  notas: NOTAS, notasPedidas: [],
}, extra || {});

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arquivo, cen) => {
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-14T10:00:00');
    await x.addInitScript(() => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 9, nome: 'Luiz', cargo: 'gerente', loja: 'NORTE SHOPPING', permissoes: {}, ts: Date.now() })); } catch (e) {} });
    await rotas(x, cen);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(arquivo + ': ' + String(e)));
    await p.goto('file://' + pub(arquivo));
    await p.waitForTimeout(2800);
    const info = await p.evaluate(() => {
      const ov = document.getElementById('gn-nf-bloqueio');
      if (!ov) return { t: '' };
      return { t: ov.textContent.replace(/\s+/g, ' '), outra: ov.querySelectorAll('.gn-nf-outra').length,
               falta: ov.querySelectorAll('.gn-nf-falta-item').length, semnum: ov.querySelectorAll('.gn-nf-semnum').length };
    });
    await x.close();
    return info;
  };

  let cen = cenario();
  let r = await abrir('gn-pedidos.html', cen);
  check('Norte Shopping 14/12: Caixa trava pela semana 07/12 (lançado abaixo da metade)',
    /Semana de 07\/12 a 13\/12/.test(r.t) && /NF lançada: R\$ 28\.774,75/.test(r.t) && !/Semana de 30\/11/.test(r.t), r.t.slice(0, 400));
  check('…pede o nota a nota só da semana pendente, com a loja do gn_lojas e o slug',
    cen.notasPedidas.length === 1 && cen.notasPedidas[0].p_semana === '2026-12-07' && cen.notasPedidas[0].p_loja === 'NORTE SHOPPING' && cen.notasPedidas[0].p_slug === 'norte_shopping', cen.notasPedidas);
  check('⚠️ nota da semana lançada com data de outra semana: número, fornecedor, data que entrou',
    r.outra === 1 && /Nota desta semana lançada com data de outra semana/.test(r.t) && /NF 2963443 · CIA MATHEUS \(chegou 08\/12\) — lançada com data 04\/12/.test(r.t) && /corrija a Data NF/.test(r.t), r.t);
  check('🧾 não lançadas: cada nota com número, fornecedor e valor, e o total',
    r.falta === 2 && /Não lançadas \(2\) — R\$ 8\.460,76/.test(r.t) && /NF 46699 · AMBEV · R\$ 5\.351,77/.test(r.t) && /NF 2693688 · COCA COLA · R\$ 3\.108,99/.test(r.t), r.t);
  check('📄 o que chegou sem número: valor e fornecedores',
    r.semnum === 1 && /R\$ 5\.943,47 chegou sem número de nota na Entrega \(PETISCOS, TOP ALTO\)/.test(r.t), r.t);
  check('nota lançada certa (Angelo 18484) não aparece', !/18484/.test(r.t), r.t);

  cen = cenario({ notas: NOTAS.filter(n => n.situacao !== 'outra') });
  r = await abrir('gn-checklist.html', cen);
  check('Check-list: sem nota com data errada, sem o quadro ⚠️ (e a lista continua)', r.outra === 0 && r.falta === 2, r);

  cen = cenario({ notasFalha: true });
  r = await abrir('gn-pedidos.html', cen);
  check('rpc do nota a nota falhou: a trava continua igual, só sem o detalhe',
    /Semana de 07\/12 a 13\/12/.test(r.t) && r.outra === 0 && r.falta === 0 && r.semnum === 0 && !/Não lançadas/.test(r.t), r.t.slice(0, 300));

  const muitas = [];
  for (let i = 0; i < 14; i++) muitas.push({ fornecedor: 'F' + i, numero: String(1000 + i), nota_digitada: String(1000 + i), valor: 100, recebido_em: '2026-12-09', situacao: 'falta', data_nf: null });
  cen = cenario({ notas: muitas });
  r = await abrir('gn-pedidos.html', cen);
  check('14 notas faltando: mostra 10 e manda pra lista completa no Lojas',
    r.falta === 10 && /Não lançadas \(14\) — R\$ 1\.400,00/.test(r.t) && /\+ 4 nota\(s\) — lista completa em Lojas › Entradas/.test(r.t), r.t.slice(0, 900));

  cen = cenario({ nf: { '2026-11-30': 47171, '2026-12-07': 30000 } });
  r = await abrir('gn-pedidos.html', cen);
  check('lançado acima da metade: não trava e nem pede o nota a nota', r.t === '' && cen.notasPedidas.length === 0, { t: r.t.slice(0, 100), ped: cen.notasPedidas });

  const pure = await (async () => {
    const x = await browser.newContext();
    const p = await x.newPage();
    await p.goto('file://' + pub('gn-pedidos.html')).catch(() => {});
    const v = await p.evaluate(() => {
      const d = window.gnNfSemana.detalheSemana([
        { situacao: 'certa', valor: 1 }, { situacao: 'outra', numero: '9', fornecedor: 'X', valor: 2, recebido_em: '2026-12-08', data_nf: '2026-12-04' },
        { situacao: 'falta', numero: '8', fornecedor: 'Y', valor: 3 }, { situacao: 'sem_numero', fornecedor: 'Z', valor: 4 }, { situacao: 'sem_numero', fornecedor: 'Z', valor: 5 }]);
      return { certa: d.certa, outra: d.outra.length, falta: d.falta.length, sn: d.semNumero.valor, forn: d.semNumero.forn.join(), nulo: window.gnNfSemana.detalheSemana(null) };
    });
    await x.close();
    return v;
  })();
  check('detalheSemana (pura): separa certa/outra/falta/sem número; null = sem detalhe',
    pure.certa === 1 && pure.outra === 1 && pure.falta === 1 && pure.sn === 9 && pure.forn === 'Z' && pure.nulo === null, pure);

  check('sem erro de JS', erros.length === 0, erros);
  await browser.close();
  // "falhou", não "falharam": o corredor (tests/run.js) só reconhece o resumo "N OK, M falhou".
  // Com "falharam" ele contava a suíte como morta sem resumo, mesmo com tudo OK (14/12/2026).
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
