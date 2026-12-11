// Portas de saída entre travas (11/12/2026).
// "Em Itaquera está com muitas travas, e ao clicar em resolver as datas vencidas ela vai pras
//  notas, ao clicar pra resolver ela volta pras notas e não consigo resolver. No caso a gerência."
// Validade vencida só deixa o Check-list aberto (é onde se corrige); a NF da semana só deixa o
// Lojas aberto (é onde se lança). Com as duas ativas, uma fechava a porta da outra: laço.
// Regra nova: uma trava não cobre o app que é a porta de OUTRA trava ativa agora.
// Cenário real: Itaquera, sexta 11/12, gerente. Molho Gigante (câmaras) venceu 10/12;
// semana de 30/11 com R$ 3.417,20 recebidos e nenhuma nota.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const pub = f => CAMINHOS.pub(f);
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

// cen: { vencido: bool, nf: bool, entrega: bool }
function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_lojas\?loja=like\.VALIDADES_/.test(u)) {
      return json(cen.vencido ? [{ loja: 'VALIDADES_ITAQUERA_camaras', all_data: { itens: [
        { nome: 'Molho gigante', validade: '2026-12-10' }, { nome: 'Cupim', validade: '2026-12-20' }] } }] : []);
    }
    // Utensílios cadastrados (25 peças) e validação da semana sem leitura (falha aberto):
    // o cenário isola validade × NF × entrega.
    if (/gn_lojas\?loja=eq\.ITAQUERA&/.test(u)) {
      const saldo = {}; for (let i = 0; i < 25; i++) saldo['u' + i] = 1;
      return json([{ all_data: { utensilios_saldo: saldo } }]);
    }
    if (/AVARIAS_SEM_SEMANA/.test(u)) return r.fulfill({ status: 500, body: '{}' });
    if (/rpc\/gn_nf_semana/.test(u)) {
      const sem = JSON.parse(req.postData() || '{}').p_semana;
      const rows = [{ tipo: 'nf', chave: 'ITAQUERA', n: 0, valor: 0 }];
      if (cen.nf && sem === '2026-11-30') rows.push({ tipo: 'rec', chave: 'itaquera', n: 14, valor: 3417.20 });
      return json(rows);
    }
    if (/gn_provisoes/.test(u) && /AGUARDANDO/.test(u)) {
      return json(cen.entrega ? [{ id: 'p1', catalogo_id: 'c1', loja_slug: 'itaquera', fornecedor: 'PETISCOS', data_entrega: '2026-12-02',
        qtd_prevista: 12, valor_previsto: 70.8, status: 'AGUARDANDO', gn_catalogo: { produto: 'VATAPÁ 500G' } }] : []);
    }
    if (/rpc\/gn_travas_sync/.test(u)) return json(1);
    return json([]);
  });
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arquivo, cen, opts) => {
    opts = opts || {};
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, opts.quando || '2026-12-15T10:00:00');
    await x.addInitScript(([cargo]) => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 77, nome: 'Jonas', cargo, loja: 'ITAQUERA', permissoes: {}, ts: Date.now() })); } catch (e) {} }, [opts.cargo || 'gerente']);
    await rotas(x, cen);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(arquivo + ': ' + String(e)));
    await p.goto('file://' + pub(arquivo));
    await p.waitForTimeout(opts.espera || 4000);
    const telas = await p.evaluate(() => ['gn-validade-bloqueio', 'gn-nf-bloqueio', 'gn-entrega-bloqueio']
      .filter(id => !!document.getElementById(id)));
    const portas = await p.evaluate(() => Object.keys(window.gnTravasPortas || {}).sort());
    await x.close();
    return { telas, portas };
  };
  const VAL_NF = { vencido: true, nf: true };

  // ── O caso da Itaquera: validade + NF ────────────────────────────────────────
  let r = await abrir('gn-checklist.html', VAL_NF);
  check('validade + NF: o Check-list (porta da validade) fica ABERTO — a NF não cobre', r.telas.length === 0, r.telas);
  r = await abrir('gn-lojas.html', VAL_NF, { espera: 6000 });
  check('validade + NF: o Lojas (porta da NF) não ganha a tela da validade', r.telas.indexOf('gn-validade-bloqueio') < 0, r.telas);
  r = await abrir('gn-caixa.html', VAL_NF);
  check('validade + NF: o Caixa continua fechado pelas duas', r.telas.indexOf('gn-validade-bloqueio') >= 0 && r.telas.indexOf('gn-nf-bloqueio') >= 0, r.telas);
  r = await abrir('gn-pedidos.html', VAL_NF);
  check('validade + NF: o Pedidos continua fechado', r.telas.length === 2, r.telas);
  check('as travas com porta se registram (validade, utensílios, NF, entrega, validação da semana, escala)',
    ['entrega', 'escala', 'nf', 'semlanc', 'utensilios', 'validade'].every(k => r.portas.indexOf(k) >= 0), r.portas);

  // ── Uma trava só: nada muda ─────────────────────────────────────────────────
  r = await abrir('gn-lojas.html', { vencido: true }, { espera: 6000 });
  check('só validade: o Lojas continua fechado pela validade (não é porta de nada ativo)', r.telas.indexOf('gn-validade-bloqueio') >= 0, r.telas);
  r = await abrir('gn-checklist.html', { vencido: true });
  check('só validade: o Check-list aberto (como sempre)', r.telas.length === 0, r.telas);
  r = await abrir('gn-checklist.html', { nf: true });
  check('só NF: o Check-list continua fechado pela NF', r.telas.join() === 'gn-nf-bloqueio', r.telas);
  r = await abrir('gn-caixa.html', { nf: true });
  check('só NF: o Caixa fechado pela NF', r.telas.join() === 'gn-nf-bloqueio', r.telas);

  // ── Entrega + validade: mesmo laço, mesma saída ─────────────────────────────
  r = await abrir('gn-checklist.html', { vencido: true, entrega: true });
  check('validade + entrega vencida: o Check-list não ganha a tela da entrega', r.telas.indexOf('gn-entrega-bloqueio') < 0, r.telas);
  r = await abrir('gn-lojas.html', { vencido: true, entrega: true }, { espera: 6000 });
  check('validade + entrega vencida: o Lojas não ganha a tela da validade', r.telas.indexOf('gn-validade-bloqueio') < 0, r.telas);

  // ── "Sair da conta" em toda tela de trava ──────────────────────────────────
  // Sob file:// o Chromium às vezes perde a última escrita do localStorage no reload (ver
  // tests/_env.js, recarregarPreservando) — então o teste confere o que o botão FAZ: remove as
  // sessões (grampo no removeItem, anotado em window.name, que sobrevive ao reload) e recarrega.
  {
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-15T10:00:00');
    await x.addInitScript(() => {
      try {
        if (location.protocol !== 'file:') return;   // o about:blank inicial não conta
        if (!/carga:/.test(window.name)) { window.name = 'carga:1'; localStorage.setItem('gn_session_v1', JSON.stringify({ id: 77, nome: 'Jonas', cargo: 'gerente', loja: 'ITAQUERA', permissoes: {}, ts: Date.now() })); }
        else window.name = window.name.replace(/carga:(\d+)/, (m, n) => 'carga:' + (+n + 1));
        const rm = Storage.prototype.removeItem;
        Storage.prototype.removeItem = function (k) { window.name += '|rm:' + k; return rm.call(this, k); };
      } catch (e) {}
    });
    await rotas(x, { vencido: true, nf: true, entrega: true });
    const p = await x.newPage(); p.on('pageerror', e => erros.push('sair: ' + String(e)));
    await p.goto('file://' + pub('gn-caixa.html'));
    await p.waitForSelector('#gn-validade-bloqueio [data-gn-sair]', { timeout: 20000 });
    await p.waitForTimeout(1500);
    const botoes = await p.evaluate(() => ['gn-validade-bloqueio', 'gn-nf-bloqueio', 'gn-entrega-bloqueio']
      .map(id => { const el = document.getElementById(id); return el ? id + ':' + !!el.querySelector('[data-gn-sair]') : id + ':sem tela'; }));
    check('cada tela de trava tem o botão "Sair da conta"', botoes.every(b => /:true$/.test(b)), botoes);
    // Toque de verdade no botão da tela de cima (a validade fica por cima das outras).
    await Promise.all([p.waitForEvent('load', { timeout: 20000 }).catch(() => {}), p.click('#gn-validade-bloqueio [data-gn-sair]')]);
    await p.waitForTimeout(1000);
    const nome = await p.evaluate(() => window.name);
    check('…e ele apaga o login (gn_session_v1 e o do Comandas) e recarrega a página',
      /rm:gn_session_v1/.test(nome) && /rm:gn_comandas_session_v1/.test(nome) && /carga:2/.test(nome), nome);
    await x.close();
  }

  // ── Quem não é cobrado segue livre ──────────────────────────────────────────
  r = await abrir('gn-caixa.html', VAL_NF, { cargo: 'mestre' });
  check('mestre: nenhuma tela', r.telas.length === 0, r.telas);

  check('nenhum erro de JS nas páginas', erros.length === 0, erros.slice(0, 5));
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
