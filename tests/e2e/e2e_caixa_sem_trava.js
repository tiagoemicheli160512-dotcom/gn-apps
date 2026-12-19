// O Caixa não trava gerente/sub (19/12/2026, decisão do dono: "não travar o fechamento do
// caixa, só o app pra gerência e sub, pra outras coisas"). Bangu e Nova Iguaçu não fecharam o
// caixa de 18/12: a trava de Entrega liga à meia-noite de sexta — no meio do fechamento da
// noite. Regra: no gn-caixa nenhuma trava de outro assunto abre a tela pra gerente/sub
// (gnCaixaLivreDeTravas, gn-travas-registro.js); os outros apps seguem fechados e o registro
// dos bloqueios continua. Contraprova: origin/main — o Caixa abre a tela da Entrega/NF/validade.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const pub = f => CAMINHOS.pub(f);
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const TELAS = ['gn-validade-bloqueio', 'gn-nf-bloqueio', 'gn-entrega-bloqueio'];

function rotas(ctx, cen, syncs) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_lojas\?loja=like\.VALIDADES_/.test(u)) {
      return json(cen.vencido ? [{ loja: 'VALIDADES_BANGU_camaras', all_data: { itens: [{ nome: 'Molho gigante', validade: '2026-12-15' }] } }] : []);
    }
    if (/gn_lojas\?loja=eq\.BANGU&/.test(u)) {
      const saldo = {}; for (let i = 0; i < 25; i++) saldo['u' + i] = 1;
      return json([{ all_data: { utensilios_saldo: saldo } }]);
    }
    if (/AVARIAS_SEM_SEMANA/.test(u)) return r.fulfill({ status: 500, body: '{}' });
    if (/rpc\/gn_nf_semana/.test(u)) {
      const sem = JSON.parse(req.postData() || '{}').p_semana;
      const rows = [{ tipo: 'nf', chave: 'BANGU', n: 0, valor: 0 }];
      if (cen.nf && sem === '2026-12-07') rows.push({ tipo: 'rec', chave: 'bangu', n: 9, valor: 2500 });
      return json(rows);
    }
    if (/gn_provisoes/.test(u) && /AGUARDANDO/.test(u)) {
      // Entregue na semana de 07/12 → prazo sexta 18/12; vence à meia-noite.
      return json(cen.entrega ? [{ id: 'p1', catalogo_id: 'c1', loja_slug: 'bangu', fornecedor: 'COCA COLA', data_entrega: '2026-12-10',
        qtd_prevista: 8, valor_previsto: 320, status: 'AGUARDANDO', gn_catalogo: { produto: 'COCA LATA' } }] : []);
    }
    if (/rpc\/gn_travas_sync/.test(u)) { syncs.push(req.postData() || ''); return json(1); }
    return json([]);
  });
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arquivo, cen, opts) => {
    opts = opts || {};
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, opts.quando || '2026-12-19T03:10:00' /* 00:10 em Brasília: o relógio fixo é UTC */);
    await x.addInitScript(([cargo]) => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 77, nome: 'Jonas', cargo, loja: 'BANGU', permissoes: {}, ts: Date.now() })); } catch (e) {} }, [opts.cargo || 'gerente']);
    const syncs = [];
    await rotas(x, cen, syncs);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(arquivo + ': ' + String(e)));
    await p.goto('file://' + pub(arquivo));
    await p.waitForTimeout(opts.espera || 4500);
    const telas = await p.evaluate(ids => ids.filter(id => !!document.getElementById(id)), TELAS);
    const livre = await p.evaluate(() => typeof window.gnCaixaLivreDeTravas === 'function');
    await x.close();
    return { telas, syncs, livre };
  };

  // ── O caso de ontem: Entrega vence à meia-noite, gerente fechando o caixa ────────────
  let r = await abrir('gn-caixa.html', { entrega: true });
  check('a regra gnCaixaLivreDeTravas existe no Caixa', r.livre);
  check('Bangu 00:10 de sábado, Entrega vencida: o Caixa fica ABERTO pro gerente', r.telas.length === 0, r.telas);
  check('…e a trava de Entrega continua sendo registrada (ranking de bloqueios)', r.syncs.some(s => /sem confirmar/.test(s)), r.syncs.slice(0, 3));
  r = await abrir('gn-checklist.html', { entrega: true });
  check('…mas o Check-list continua fechado pela Entrega', r.telas.indexOf('gn-entrega-bloqueio') >= 0, r.telas);
  r = await abrir('gn-pedidos.html', { entrega: true });
  check('…e o Pedidos também', r.telas.indexOf('gn-entrega-bloqueio') >= 0, r.telas);

  // ── Todas as travas, sub-gerente ─────────────────────────────────────────────────────
  const TUDO = { entrega: true, nf: true, vencido: true };
  r = await abrir('gn-caixa.html', TUDO, { cargo: 'sub_gerente' });
  check('sub-gerente com Entrega + NF + validade: Caixa aberto', r.telas.length === 0, r.telas);
  r = await abrir('gn-pedidos.html', TUDO, { cargo: 'sub_gerente' });
  check('…Pedidos fechado pelas três', TELAS.every(t => r.telas.indexOf(t) >= 0), r.telas);

  // ── A regra pura ─────────────────────────────────────────────────────────────────────
  const x = await browser.newContext();
  const p = await x.newPage();
  await p.goto('file://' + pub('gn-caixa.html'));
  await p.waitForFunction(() => typeof window.gnCaixaLivreDeTravas === 'function', null, { timeout: 15000 });
  const casos = await p.evaluate(() => {
    const f = window.gnCaixaLivreDeTravas;
    return {
      gerente: f({ cargo: 'gerente' }, '/gn-caixa'), sub: f({ cargo: 'Sub-Gerente' }, '/gn-caixa.html'), subgerente: f({ cargo: 'subgerente' }, '/x/gn-caixa.html'),
      userAninhado: f({ user: { cargo: 'gerente' } }, '/gn-caixa.html'),
      estoquista: f({ cargo: 'estoquista' }, '/gn-caixa.html'), caixa: f({ cargo: 'caixa' }, '/gn-caixa.html'),
      home: f({ cargo: 'gerente' }, '/gn-home.html'), checklist: f({ cargo: 'gerente' }, '/gn-checklist.html'), semSess: f(null, '/gn-caixa.html'),
    };
  });
  await x.close();
  check('gerente / sub (qualquer grafia) no Caixa: livre', casos.gerente && casos.sub && casos.subgerente && casos.userAninhado, casos);
  check('outros cargos no Caixa seguem as travas de sempre', !casos.estoquista && !casos.caixa && !casos.semSess, casos);
  check('fora do Caixa (Home, Check-list) nada muda', !casos.home && !casos.checklist, casos);

  check('nenhum erro de JS', erros.length === 0, erros.slice(0, 5));
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
