// "Uma coisa que sinto falta é quando a gente clica no botão ter algo que indique que está
//  nele. Cliquei agora, sei onde está pois foi pra quebra, mas o botão não fica marcado."
//  (dono, 12/12/2026)
//
// Cobra: o botão do formulário aberto (💥 Quebrou ou sumiu / 📦 Chegou peça / 📋 Contar) fica
// marcado — aria-pressed, ✓ no fim e fundo cheio — e só ele; salvar ou cancelar desmarca.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK   = process.env.ARQ_CHK   || CAMINHOS.pub('gn-checklist.html');
const MANUT = process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, d) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && d ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const chk = await ctx.newPage();
  const erros = [];
  chk.on('pageerror', e => erros.push(String(e && e.message || e)));
  let prompts = 0;
  chk.on('dialog', d => { if (d.type() === 'prompt') prompts++; d.dismiss(); });
  for (let t = 1; ; t++) {
    await chk.goto('file://' + CHK);
    try {
      await chk.waitForFunction(() => { try {
        return typeof renderUtensilios === 'function' && typeof _utensNovoPasso === 'function'
            && !!window.gnUtensTela && typeof CARNES_DEF !== 'undefined' && typeof _utensNovo !== 'undefined';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) throw new Error('o Check-list não carregou (ou falta o código novo)'); }
  }

  await chk.evaluate(() => {
    usuarioLogado = { id: 1, nome: 'Taynara', cargo: 'sub_gerente', loja: 'BANGU' };
    LOJA = 'Bangu';
    autoSave = () => {}; _debouncedSaveAll = () => {}; showToast = () => {}; _logAuditoriaChk = () => {};
    comissoesLojaKey = () => 'BANGU';
    state.manutencao = []; state.manutOficial = [];
    state.utensiliosSaldo = { 'copo de chopp': { nome: 'Copo de chopp', qtd: 40 } };
    // O saldo é gravado no banco (que aqui devolve vazio); o que importa é o state.
    _utensiliosGravar = async (mut) => { state.utensiliosSaldo = mut(JSON.parse(JSON.stringify(state.utensiliosSaldo))); return state.utensiliosSaldo; };
    renderUtensilios();
  });

  const estado = () => chk.evaluate(() => ['quebra', 'entrada', 'contar'].map(k => {
    const b = document.getElementById('utens-btn-' + k);
    return b ? k + ':' + b.getAttribute('aria-pressed') + ':' + (/✓/.test(b.textContent) ? 'v' : '-') + ':' + (/rgb\(220, 38, 38\)|#DC2626|rgb\(29, 78, 216\)|#1D4ED8|rgb\(4, 120, 87\)|#047857/i.test(b.style.background) ? 'cheio' : '') : k + ':sem';
  }).join(' '));

  check('com nenhum formulário aberto, nenhum botão marcado',
    (await estado()) === 'quebra:false:-: entrada:false:-: contar:false:-:', await estado());

  await chk.evaluate(() => addUtensilio());
  let e = await estado();
  check('tocar "💥 Quebrou ou sumiu" deixa ESSE botão marcado (✓ e fundo cheio)', /^quebra:true:v:cheio /.test(e), e);
  check('e só ele', /entrada:false:-: contar:false:-:$/.test(e), e);

  await chk.evaluate(() => _utensNovoCancelar());
  check('cancelar desmarca', (await estado()) === 'quebra:false:-: entrada:false:-: contar:false:-:', await estado());

  await chk.evaluate(() => abrirContagemUtensilio());
  e = await estado();
  check('"📋 Contar" fica marcado e a quebra não', /contar:true:v:cheio$/.test(e) && /^quebra:false/.test(e), e);

  await chk.evaluate(() => abrirEntradaUtensilio());
  e = await estado();
  check('trocar pra "📦 Chegou peça" passa a marca pra ele (o Contar desmarca)', /entrada:true:v:cheio/.test(e) && /contar:false/.test(e), e);
  await chk.evaluate(() => _utensEntradaCancelar());

  // Salvar também desmarca: a quebra registrada fecha o formulário.
  await chk.evaluate(() => { addUtensilio(); _utensNovo = Object.assign(_utensNovo, { nome: 'Copo de chopp', qtd: '1', motivo: 'Caiu no salão' }); });
  check('com a quebra aberta, marcado', /^quebra:true/.test(await estado()), await estado());
  await chk.evaluate(async () => { await _utensNovoRegistrar(); });
  check('ao salvar a quebra, o botão volta ao normal', (await estado()) === 'quebra:false:-: entrada:false:-: contar:false:-:', await estado());
  check('e a quebra foi salva', (await chk.evaluate(() => state.manutencao.length)) === 1);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
