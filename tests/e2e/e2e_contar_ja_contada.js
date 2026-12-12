// Itaquera, 12/12/2026: a loja travada pelo mínimo de 20 peças abria o 📋 Contar de novo e
// contava o copo que já tinha contado. O salvar recusava com um aviso no topo, e a pessoa
// achou que a contagem tinha sumido ("está pedindo pra contar de novo e não salva").
// Cobra: o formulário mostra as peças já contadas, avisa ANTES de salvar que a peça já está
// no controle (com quantas) e trava o botão; a sugestão de nomes oferece só as que faltam;
// a supervisão continua podendo recontar; e uma peça nova segue contando normal.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, d) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && d ? '  → ' + JSON.stringify(d).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const chk = await ctx.newPage();
  const erros = []; chk.on('pageerror', e => erros.push(String(e && e.message || e)));
  for (let t = 1; ; t++) {
    await chk.goto('file://' + CHK);
    try { await chk.waitForFunction(() => { try { return typeof _utensContarJa === 'function' && typeof CARNES_DEF !== 'undefined' && typeof _utensContar !== 'undefined'; } catch (e) { return false; } }, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o Check-list não carregou (ou falta o código novo)'); }
  }
  const prep = (cargo) => chk.evaluate((cargo) => {
    usuarioLogado = { id: 1, nome: 'Gilda', cargo, loja: 'ITAQUERA' };
    LOJA = 'Itaquera';
    autoSave = () => {}; _debouncedSaveAll = () => {}; _logAuditoriaChk = () => {};
    window.__avisos = []; showToast = (m) => window.__avisos.push(String(m));
    comissoesLojaKey = () => 'ITAQUERA';
    state.manutencao = []; state.manutOficial = [];
    state.utensiliosSaldo = { 'copo de chopp': { nome: 'Copo de chopp', qtd: 43 }, 'garfo': { nome: 'Garfo', qtd: 50 },
                              'faca': { nome: 'Faca', qtd: 51 }, 'prato executivo': { nome: 'Prato executivo', qtd: 80 } };
    window.__gravou = 0;
    _utensiliosGravar = async (mut) => { window.__gravou++; state.utensiliosSaldo = mut(JSON.parse(JSON.stringify(state.utensiliosSaldo))); return state.utensiliosSaldo; };
    _utensContar = null; _utensNovo = null;
    renderUtensilios();
  }, cargo);

  await prep('sub_gerente');
  const r = await chk.evaluate(async () => {
    abrirContagemUtensilio();
    const ja = (document.getElementById('utens-contar-ja') || {}).textContent || '';
    const opcoes = [...document.querySelectorAll('#utens-nomes-contar option')].map(o => o.value);
    _utensContarSet('nome', 'Copo de chopp'); _utensContarSet('qtd', '42');
    const dica = document.getElementById('utens-contar-dica').textContent;
    const trava = document.getElementById('utens-contar-ok').disabled;
    await _utensContarSalvar();
    const depois = state.utensiliosSaldo['copo de chopp'].qtd;
    _utensContarSet('nome', 'copo de CHOPP');
    const dica2 = document.getElementById('utens-contar-dica').textContent;
    _utensContarSet('nome', 'Pires'); _utensContarSet('qtd', '30');
    const libera = !document.getElementById('utens-contar-ok').disabled;
    await _utensContarSalvar();
    return { ja: ja.replace(/\s+/g, ' '), opcoes, dica, trava, depois, dica2, libera, pires: state.utensiliosSaldo['pires'], gravou: window.__gravou };
  });
  check('o Contar mostra as peças já contadas e quantas faltam pro mínimo ("4 de 20")', /Já contadas aqui: 4 de 20/.test(r.ja) && /Copo de chopp 43/.test(r.ja) && /Prato executivo 80/.test(r.ja), r.ja);
  check('e diz que essas não precisam contar de novo', /não precisam contar de novo/.test(r.ja), r.ja);
  check('a sugestão de nomes oferece só as peças que faltam', r.opcoes.length > 0 && !r.opcoes.includes('Copo de chopp') && !r.opcoes.includes('Garfo') && r.opcoes.includes('Pires'), r.opcoes.slice(0, 8));
  check('peça já contada: avisa ANTES de salvar, com quantas tem', /"Copo de chopp" já foi contada: 43/.test(r.dica) && /supervisão/.test(r.dica), r.dica);
  check('e o botão Salvar fica travado', r.trava === true);
  check('salvar na marra não muda o 43', r.depois === 43);
  check('o aviso vale com outra grafia do mesmo nome', /já foi contada: 43/.test(r.dica2), r.dica2);
  check('peça nova (Pires) libera e conta normal', r.libera && r.pires && r.pires.qtd === 30, r);

  await prep('supervisor');
  const s = await chk.evaluate(async () => {
    abrirContagemUtensilio();
    const opcoes = [...document.querySelectorAll('#utens-nomes-contar option')].map(o => o.value);
    _utensContarSet('nome', 'Copo de chopp'); _utensContarSet('qtd', '42');
    const trava = document.getElementById('utens-contar-ok').disabled;
    await _utensContarSalvar();
    return { opcoes, trava, qtd: state.utensiliosSaldo['copo de chopp'].qtd, ja: !!document.getElementById('utens-contar-ja') };
  });
  check('supervisão continua recontando uma peça do controle (43 → 42)', !s.trava && s.qtd === 42, s);
  check('e pra supervisão a sugestão traz todas as peças', s.opcoes.includes('Copo de chopp'), s.opcoes.slice(0, 5));

  check('nenhum erro de JS', erros.length === 0, erros.slice(0, 3));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
