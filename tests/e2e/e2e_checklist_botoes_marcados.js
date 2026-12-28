// "Uma coisa que sinto falta é quando a gente clica no botão ter algo que indique que está
//  nele." (dono, 12/12/2026) — feito primeiro nos Utensílios (e2e_utensilio_botao_marcado);
// esta suíte cobra o mesmo nos outros botões do Check-list que abrem um campo na mesma tela:
//   ⚠️ Problema (cada item), ✗ Não Veio (banda do dia), + Férias, 📅 Planejar visita.
// Marcado = classe btn-marcado (cheio na cor, borda forte, ✓) + aria-pressed="true"; fechar
// desmarca. E o ⚠️ Problema avisa "Problema anotado" quando o item já tem texto ou foto,
// mesmo com o campo fechado ("pode fazer a sugestão", dono, 12/12/2026).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, d) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && d !== undefined ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const chk = await ctx.newPage();
  const erros = [];
  chk.on('pageerror', e => erros.push(String(e && e.message || e)));
  chk.on('dialog', d => d.dismiss());
  for (let t = 1; ; t++) {
    await chk.goto('file://' + CHK);
    try {
      await chk.waitForFunction(() => { try {
        return typeof renderSetorItems === 'function' && typeof toggleProblem === 'function'
            && typeof _bandaHojeCardHtml === 'function' && typeof renderFeriasStore === 'function'
            && typeof mostrarDiaVisitas === 'function' && typeof SETORES_CHECKLIST !== 'undefined';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) throw new Error('o Check-list não carregou'); }
  }
  if (!(await chk.evaluate(() => typeof _probBtnSync === 'function'))) {
    console.log('FALHOU: o botão marcado não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }

  await chk.evaluate(() => {
    usuarioLogado = { id: 1, nome: 'Taynara', cargo: 'gerente', loja: 'BANGU' };
    autoSave = () => {}; _debouncedSaveAll = () => {}; showToast = () => {}; _logAuditoriaChk = () => {};
  });

  // ── ⚠️ Problema ──────────────────────────────────────────────────────────────────────
  const SETOR = await chk.evaluate(() => Object.keys(SETORES_CHECKLIST)[0]);
  const prob = () => chk.evaluate((s) => {
    const b = document.getElementById(`probbtn-checklist_${s}-0`);
    const p = document.getElementById(`prob-checklist_${s}-0`);
    return b ? { txt: b.textContent.trim(), marc: b.classList.contains('btn-marcado'), tem: b.classList.contains('tem-prob'),
      aria: b.getAttribute('aria-pressed'), aberto: !!(p && p.classList.contains('open')) } : null;
  }, SETOR);
  await chk.evaluate((s) => {
    if (!document.getElementById(`inner-checklist_${s}`)) document.body.insertAdjacentHTML('beforeend', `<div id="inner-checklist_${s}"></div>`);
    state.checklist = state.checklist || {}; state.checklist[s] = {};
    renderSetorItems('checklist', s);
  }, SETOR);
  let e = await prob();
  check('item sem problema: "⚠️ Problema" normal, sem marca', e && e.txt === '⚠️ Problema' && !e.marc && !e.tem && e.aria === 'false' && !e.aberto, e);
  await chk.evaluate((s) => toggleProblem('checklist', s, 0), SETOR);
  e = await prob();
  check('tocar abre o campo e MARCA o botão', e.aberto && e.marc && e.aria === 'true', e);
  await chk.evaluate((s) => { document.getElementById(`probtxt-checklist_${s}-0`).value = 'Lâmpada queimada'; updateProblema('checklist', s, 0); }, SETOR);
  e = await prob();
  check('ao escrever, vira "Problema anotado" (continua marcado com o campo aberto)', e.txt === '⚠️ Problema anotado' && e.tem && e.marc, e);
  await chk.evaluate((s) => toggleProblem('checklist', s, 0), SETOR);
  e = await prob();
  check('fechar desmarca, mas o sinal de "Problema anotado" fica', !e.aberto && !e.marc && e.tem && e.txt === '⚠️ Problema anotado' && e.aria === 'false', e);
  await chk.evaluate((s) => renderSetorItems('checklist', s), SETOR);
  e = await prob();
  check('redesenhado com problema salvo: campo aberto, marcado e anotado', e.aberto && e.marc && e.tem, e);
  await chk.evaluate((s) => { document.getElementById(`probtxt-checklist_${s}-0`).value = '  '; updateProblema('checklist', s, 0); }, SETOR);
  e = await prob();
  check('apagar o texto tira o "anotado"', e.txt === '⚠️ Problema' && !e.tem, e);
  // 25/12/2026: foto sozinha comprova o item feito. Aparecia como "Problema anotado" (219 vezes em 8 dias numa loja).
  const comFoto = await chk.evaluate((s) => {
    state.checklist[s][0].fotoBase64 = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    _probBtnSync('checklist', s, 0);
    const b = document.getElementById(`probbtn-checklist_${s}-0`), a = [b.textContent.trim(), b.classList.contains('tem-prob')];
    state.checklist[s][0].problema = 'Vidro trincado'; _probBtnSync('checklist', s, 0); a.push(b.textContent.trim(), b.classList.contains('tem-prob'));
    state.checklist[s][0].problema = ''; state.checklist[s][0].fotoBase64 = ''; _probBtnSync('checklist', s, 0); return a;
  }, SETOR);
  check('só foto = "Com foto", sem sinal de problema; com texto volta a ser problema', String(comFoto) === '📷 Com foto,false,⚠️ Problema anotado,true', comFoto);

  // ── ✗ Não Veio (banda do dia) ────────────────────────────────────────────────────────
  const nv = () => chk.evaluate(() => { const b = document.getElementById('banda-naoveio-btn-show-1');
    const f = document.getElementById('banda-naoveio-form-show-1');
    return b ? { marc: b.classList.contains('btn-marcado'), aria: b.getAttribute('aria-pressed'), form: f && f.style.display } : null; });
  await chk.evaluate(() => {
    const r = { id: 'show-1', banda: 'Trio Forró', horario_inicio: '13:00:00', presenca_confirmada: false, banda_nao_veio: false, data: hojeLocal() };
    document.body.insertAdjacentHTML('beforeend', '<div id="t-banda">' + _bandaHojeCardHtml(r) + '</div>');
  });
  e = await nv();
  check('banda: "✗ Não Veio" começa sem marca', e && !e.marc && e.aria === 'false', e);
  await chk.evaluate(() => _toggleNaoVeioBandaCard('show-1'));
  e = await nv();
  check('banda: abrir o motivo marca o "✗ Não Veio"', e.form === 'flex' && e.marc && e.aria === 'true', e);
  await chk.evaluate(() => _toggleNaoVeioBandaCard('show-1'));
  e = await nv();
  check('banda: fechar desmarca', e.form === 'none' && !e.marc && e.aria === 'false', e);

  // ── + Férias ─────────────────────────────────────────────────────────────────────────
  const fer = () => chk.evaluate(() => [...document.querySelectorAll('#ferias-container button')]
    .filter(b => /\+ Férias/.test(b.textContent)).map(b => (b.classList.contains('btn-marcado') ? 'M' : '-') + b.getAttribute('aria-pressed')).join(','));
  await chk.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div id="ferias-container"></div>');
    comissoesWD = { funcs: [{ nome: 'Ana', setor: 'Salão' }, { nome: 'Bruno', setor: 'Cozinha' }] };
    feriasGeralLoading = false; feriasGeralData = []; feriasFormAberto = null;
    renderFeriasStore();
  });
  check('férias: nenhum "+ Férias" marcado com o formulário fechado', (await fer()) === '-false,-false', await fer());
  await chk.evaluate(() => abrirFormFerias('Bruno'));
  check('férias: abrir o formulário do Bruno marca só o botão dele', (await fer()) === '-false,Mtrue', await fer());
  await chk.evaluate(() => fecharFormFerias());
  check('férias: cancelar desmarca', (await fer()) === '-false,-false', await fer());

  // ── 📅 Planejar visita ───────────────────────────────────────────────────────────────
  const DIA = '2099-03-10';
  await chk.evaluate(async (d) => {
    document.body.insertAdjacentHTML('beforeend', '<div id="visitas-cal-detalhe"></div>');
    _visitasCalData = [];
    await mostrarDiaVisitas(d);
  }, DIA);
  const pl = () => chk.evaluate((d) => { const b = document.getElementById('planejar-btn-' + d);
    const p = document.getElementById('planejar-picker-' + d);
    return b ? { marc: b.classList.contains('btn-marcado'), aria: b.getAttribute('aria-pressed'), pick: p && p.style.display } : null; }, DIA);
  e = await pl();
  check('visitas: "📅 Planejar visita" aparece sem marca', e && !e.marc && e.aria === 'false' && e.pick === 'none', e);
  if (e) {
    await chk.evaluate((d) => planejarVisitaDia(d), DIA);
    e = await pl();
    check('visitas: abrir a lista de lojas marca o botão', e.pick === 'block' && e.marc && e.aria === 'true', e);
    await chk.evaluate((d) => planejarVisitaDia(d), DIA);
    e = await pl();
    check('visitas: fechar desmarca', e.pick === 'none' && !e.marc && e.aria === 'false', e);
  }

  // ── A marca é a mesma em todos: ✓ e cor cheia ───────────────────────────────────────
  const css = await chk.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '));
  check('a classe btn-marcado pinta com a cor do botão e põe ✓',
    /\.btn-marcado\s*\{[^}]*var\(--marca/.test(css) && /\.btn-marcado::after\s*\{\s*content:\s*' ✓'/.test(css));

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
