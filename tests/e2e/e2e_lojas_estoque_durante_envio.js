// App Lojas: movimento de estoque lançado ENQUANTO o envio pra nuvem está no ar (23/12/2026).
// sbPush calculava o estoque, gravava e, na resposta, trocava o estoque do aparelho pela cópia
// calculada antes: a avaria ficava registrada, mas o desconto sumia (do aparelho e da nuvem).
// Aqui a nuvem é de mentira, com demora controlada, e guarda o que recebe.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + LOJAS);
  await page.waitForFunction(() => { try { return typeof sbPush === 'function' && typeof _avariaGravar === 'function' && sbStatus === 'online'; } catch (e) { return false; } }, null, { timeout: 30000 });

  // Cada cenário começa limpo: loja, estoque 20 no aparelho e na nuvem, nada pendente.
  await page.evaluate(() => {
    if (sbPollTimer) clearInterval(sbPollTimer);
    render = () => {}; _gravarLocal = () => ({ ok: true });
    window.__dorme = ms => new Promise(r => setTimeout(r, ms));
    window.__copia = o => JSON.parse(JSON.stringify(o));
    sbRequest = async (path, opts) => {
      const alvo = decodeURIComponent((path.match(/loja=eq\.([^&]+)/) || [])[1] || '');
      if (!/^gn_lojas\?/.test(path)) return [];
      if ((opts || {}).method === 'PATCH') {
        const corpo = JSON.parse(opts.body);
        __patches++; __noPatch++;
        if (__falharPatch) { __falharPatch--; await __dorme(__ms.patch); __noPatch--; throw new Error('rede'); }
        __nuvem[alvo] = corpo.all_data;          // o banco grava na hora; a resposta é que demora
        await __dorme(__ms.patch); __noPatch--;
        return null;
      }
      const foto = alvo ? [{ loja: alvo, all_data: __copia(__nuvem[alvo] || {}) }]
        : Object.keys(__nuvem).map(l => ({ loja: l, all_data: __copia(__nuvem[l]) }));
      await __dorme(alvo ? __ms.get : __ms.pull);
      return foto;
    };
    window.__inicio = async (ms) => {
      if (sbSyncTimer) { clearTimeout(sbSyncTimer); sbSyncTimer = null; }
      if (sbRetryTimer) { clearTimeout(sbRetryTimer); sbRetryTimer = null; }
      window.__ms = Object.assign({ get: 20, patch: 200, pull: 20 }, ms || {}); window.__patches = 0; window.__noPatch = 0; window.__falharPatch = 0;
      loja = 'NORTE SHOPPING'; usuarioAtual = { nome: 'Norte Loja', cargo: 'gerente' }; semana = getMonday(new Date());
      window.__k = lojaKey(); window.__k2 = 'BANGU|' + wkKey(semana);
      window.__nuvem = { 'NORTE SHOPPING': { estIniAll: { [__k]: { 'BASE NATA': 20, ARROZ: 10 } } }, BANGU: { estIniAll: { [__k2]: { ARROZ: 5 } } } };
      estIniAll = { [__k]: { 'BASE NATA': 20, ARROZ: 10 }, [__k2]: { ARROZ: 5 } };
      _estIniAllSync = __copia(estIniAll);
      avariasAll = {}; contAll = {}; vendasAll = {}; entradasAll = {}; transferAll = {}; pedidoAll = {}; devolucoesAll = {};
      sbPushedVersion = sbEditVersion; sbStatus = 'online';
    };
    window.__esperaPatch = async () => { for (let i = 0; i < 400 && !__noPatch; i++) await __dorme(5); };
    window.__estado = () => ({ aqui: __copia(estIniAll[__k]), nuvem: __copia(__nuvem['NORTE SHOPPING'].estIniAll[__k]), avarias: (avariasAll[loja] || []).length,
      avNuvem: (((__nuvem['NORTE SHOPPING'].avariasAll || {})['NORTE SHOPPING']) || []).length });
    window.__quem = { nome: 'Rayanne', cargo: 'sub_gerente' };
  });

  // Outro app grava na MESMA linha entre a leitura e o envio do Lojas (utensílio do Check-list,
  // conferência do RH): antes o envio apagava. O banco recusa pelo `rev`, o Lojas relê e refaz.
  const outroApp = await page.evaluate(async () => {
    await __inicio();
    const antigo = sbRequest; let rev = 5, recusou = 0, gravou = false; const L = 'NORTE SHOPPING';
    sbRequest = async (path, opts) => {
      if ((opts || {}).method === 'PATCH') {
        const q = (path.match(/rev=eq\.(\d+)/) || [])[1];
        if (!gravou) { gravou = true; __nuvem[L].utensilios_saldo = { copo: 9 }; rev++; }
        if (q !== undefined && +q !== rev) { recusou++; return []; }
        await antigo(path, opts); rev++; return q !== undefined ? [{ rev }] : null;
      }
      const f = await antigo(path, opts); if (/loja=eq/.test(path)) f[0].rev = rev; return f;
    };
    _avariaGravar('BASE NATA', 6, __quem);
    await _forcarSyncPendente(); sbRequest = antigo;
    return { recusou, saldo: __nuvem[L].utensilios_saldo, est: __estado() };
  });
  check('outro app grava na linha da loja no meio do envio: o dado dele fica', outroApp.recusou > 0 && outroApp.saldo && outroApp.saldo.copo === 9, outroApp);
  check('…e o desconto do estoque entra uma vez só', outroApp.est.nuvem['BASE NATA'] === 14 && outroApp.est.aqui['BASE NATA'] === 14 && outroApp.est.avNuvem === 1, outroApp);

  const avaria = await page.evaluate(async () => {
    await __inicio();
    const p = sbPush(); await __esperaPatch();
    _avariaGravar('BASE NATA', 6, __quem);
    await p; const logo = __estado();
    await _forcarSyncPendente(); return { logo, depois: __estado() };
  });
  check('avaria durante o envio: o desconto fica no aparelho (20 → 14)', avaria.logo.aqui['BASE NATA'] === 14 && avaria.logo.avarias === 1, avaria);
  check('…e chega na nuvem no envio seguinte, uma vez só', avaria.depois.nuvem['BASE NATA'] === 14 && avaria.depois.aqui['BASE NATA'] === 14 && avaria.depois.avNuvem === 1, avaria);

  const entrada = await page.evaluate(async () => {
    await __inicio();
    const p = sbPush(); await __esperaPatch();
    estIniAll[__k].ARROZ += 5; estIniAll[__k]['ITEM NOVO'] = 3; autoSave();
    await p; await _forcarSyncPendente(); return __estado();
  });
  check('entrada durante o envio: soma e item novo ficam (aparelho e nuvem)', ['aqui', 'nuvem'].every(l => entrada[l].ARROZ === 15 && entrada[l]['ITEM NOVO'] === 3 && entrada[l]['BASE NATA'] === 20), entrada);

  const dois = await page.evaluate(async () => {
    await __inicio();
    __nuvem['NORTE SHOPPING'].estIniAll[__k]['BASE NATA'] = 18;   // outro aparelho baixou 2
    _avariaGravar('BASE NATA', 6, __quem);
    const p = sbPush(); await __esperaPatch();
    _avariaGravar('BASE NATA', 1, __quem);
    await p; await _forcarSyncPendente(); return __estado();
  });
  check('com outro aparelho mexendo junto: 20 − 2 − 6 − 1 = 11', dois.aqui['BASE NATA'] === 11 && dois.nuvem['BASE NATA'] === 11, dois);

  const troca = await page.evaluate(async () => {
    await __inicio({ get: 60 });
    _avariaGravar('BASE NATA', 6, __quem);
    const p = sbPush(); await __esperaPatch();
    const p2 = _forcarSyncPendente();   // saiu do app com o envio no ar
    await p; await p2; await _forcarSyncPendente(); return __estado();
  });
  check('trocar de app com o envio no ar não desconta duas vezes', troca.aqui['BASE NATA'] === 14 && troca.nuvem['BASE NATA'] === 14, troca);

  const falha = await page.evaluate(async () => {
    await __inicio({ patch: 40 }); __falharPatch = 1;
    _avariaGravar('BASE NATA', 6, __quem);
    await sbPush(); const meio = { ...__estado(), pend: sbTemPendente() };
    await sbPush(); return { meio, fim: __estado() };
  });
  check('envio que falha: o desconto continua no aparelho e sobe na nova tentativa', falha.meio.aqui['BASE NATA'] === 14 && falha.meio.pend && falha.fim.nuvem['BASE NATA'] === 14 && falha.fim.aqui['BASE NATA'] === 14, falha);

  const outra = await page.evaluate(async () => {
    await __inicio();
    estIniAll[__k2].ARROZ += 2;
    const p = sbPushLoja('BANGU'); await __esperaPatch();
    estIniAll[__k2].ARROZ += 3;
    await p; const aqui = estIniAll[__k2].ARROZ;
    await sbPushLoja('BANGU'); return { aqui, nuvem: __nuvem.BANGU.estIniAll[__k2].ARROZ };
  });
  check('empréstimo (linha da outra loja) durante o envio: 5 + 2 + 3 = 10', outra.aqui === 10 && outra.nuvem === 10, outra);

  const outraPuxada = await page.evaluate(async () => {
    await __inicio({ get: 60, pull: 100 });
    const puxa = sbPull(true); await __dorme(5);   // resposta de antes do empréstimo
    estIniAll[__k2].ARROZ += 2;
    const p = sbPushLoja('BANGU'); await puxa; await p;
    const aqui = estIniAll[__k2].ARROZ;
    await sbPushLoja('BANGU'); return { aqui, nuvem: __nuvem.BANGU.estIniAll[__k2].ARROZ };
  });
  check('puxada no meio do envio do empréstimo não desfaz nem repete (5 + 2 = 7)', outraPuxada.aqui === 7 && outraPuxada.nuvem === 7, outraPuxada);

  const trocaLoja = await page.evaluate(async () => {
    await __inicio();
    _avariaGravar('BASE NATA', 6, __quem);
    const p = sbPush(); await __esperaPatch();
    _avariaGravar('BASE NATA', 1, __quem); const p2 = sbPush();
    loja = 'BANGU'; await p; await p2;
    const r = { norte: __nuvem['NORTE SHOPPING'].estIniAll[__k]['BASE NATA'], bangu: Object.keys(__nuvem.BANGU) };
    loja = 'NORTE SHOPPING'; return r;
  });
  check('trocar de loja com envio na fila: grava na loja certa', trocaLoja.norte === 13 && trocaLoja.bangu.length === 1, trocaLoja);

  const puxada = await page.evaluate(async () => {
    await __inicio({ pull: 400, patch: 40 });
    contAll[__k] = { ARROZ: 1 }; __nuvem['NORTE SHOPPING'].contAll = { [__k]: { ARROZ: 1 } };
    const p = sbPull(true); await __dorme(30);
    contAll[__k].ARROZ = 9; estIniAll[__k]['BASE NATA'] = 14; autoSave();
    await sbPush();                      // confirmou antes de a puxada velha chegar
    await p; const aqui = { cont: contAll[__k].ARROZ, est: estIniAll[__k]['BASE NATA'] };
    await sbPush(); return { aqui, nuvem: { cont: __nuvem['NORTE SHOPPING'].contAll[__k].ARROZ, est: __nuvem['NORTE SHOPPING'].estIniAll[__k]['BASE NATA'] } };
  });
  check('puxada que saiu antes do envio não volta a contagem nem o estoque', puxada.aqui.cont === 9 && puxada.aqui.est === 14 && puxada.nuvem.cont === 9 && puxada.nuvem.est === 14, puxada);

  const normal = await page.evaluate(async () => {
    await __inicio({ patch: 40 });
    __nuvem['NORTE SHOPPING'].estIniAll[__k].ARROZ = 7;
    await sbPull(true); const um = estIniAll[__k].ARROZ;
    await _forcarSyncPendente();           // o envio que a própria puxada agenda
    __nuvem['NORTE SHOPPING'].estIniAll[__k].ARROZ = 4;
    __ms.pull = 300; const p = sbPull(true); await __dorme(20); await p;
    return { um, dois: estIniAll[__k].ARROZ };
  });
  check('sem nada pendente, a puxada continua trazendo o que o outro aparelho lançou', normal.um === 7 && normal.dois === 4, normal);

  const lenta = await page.evaluate(async () => {
    await __inicio({ patch: 40, pull: 150 });
    await sbPull(true);                     // agenda o envio automático da puxada
    __nuvem['NORTE SHOPPING'].estIniAll[__k].ARROZ = 3;
    const p = sbPull(true); await _forcarSyncPendente(); await p;
    return { arroz: estIniAll[__k].ARROZ };
  });
  check('envio automático da própria puxada (sem edição) não bloqueia a seguinte', lenta.arroz === 3, lenta);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.message); process.exit(1); });
