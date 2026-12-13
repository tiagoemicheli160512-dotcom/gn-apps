// "Uma coisa que sinto falta é quando a gente clica no botão ter algo que indique que está
//  nele." (dono, 12/12/2026) — Utensílios e Check-list já marcam (e2e_utensilio_botao_marcado,
// e2e_checklist_botoes_marcados). Esta suíte cobra o mesmo nos botões da Home que abrem um
// campo na mesma tela: 📅 Planejar visita, 📍 Registrar Chegada, ✏️ Editar (Mini DRE) e
// + Férias (equipe e loja). Marcado = classe btn-marcado (cheio na cor, borda forte, ✓) +
// aria-pressed="true"; fechar desmarca.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, d) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && d !== undefined ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e && e.message || e)));
  page.on('dialog', d => d.dismiss());
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try {
      await page.waitForFunction(() => { try {
        return typeof _visCalDetalheHtml === 'function' && typeof _buildFeriasEquipePanel === 'function'
            && typeof _dreToggleEdicao === 'function' && typeof _visPlanejarToggle === 'function';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  if (!(await page.evaluate(() => typeof _marcarBotao === 'function'))) {
    console.log('FALHOU: o botão marcado não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }

  const est = (id) => page.evaluate((id) => { const b = document.getElementById(id);
    return b ? (b.classList.contains('btn-marcado') ? 'M' : '-') + b.getAttribute('aria-pressed') : 'sem'; }, id);

  // ── Visitas (supervisão): 📅 Planejar visita e 📍 Registrar Chegada ──────────────────
  const DIA = await page.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  await page.evaluate((d) => {
    _visCalData = [];
    document.body.insertAdjacentHTML('beforeend', '<div id="t-vis">' + _visCalDetalheHtml(d) + '</div>');
  }, DIA);
  for (const [nome, btn, pick, fn] of [
    ['📅 Planejar visita', 'visgestao-planejar-btn-', 'visgestao-planejar-picker-', '_visPlanejarToggle'],
    ['📍 Registrar Chegada', 'visgestao-registrar-btn-', 'visgestao-registrar-picker-', '_visRegistrarToggle'],
  ]) {
    const existe = (await est(btn + DIA)) !== 'sem';
    check(`visitas: o botão "${nome}" aparece no dia, sem marca`, existe && (await est(btn + DIA)) === '-false', await est(btn + DIA));
    if (!existe) continue;
    await page.evaluate(({ fn, d }) => window[fn](d), { fn, d: DIA });
    const aberto = await page.evaluate((id) => document.getElementById(id).style.display, pick + DIA);
    check(`visitas: abrir "${nome}" marca o botão`, aberto === 'block' && (await est(btn + DIA)) === 'Mtrue', [aberto, await est(btn + DIA)]);
    await page.evaluate(({ fn, d }) => window[fn](d), { fn, d: DIA });
    check(`visitas: fechar "${nome}" desmarca`, (await est(btn + DIA)) === '-false', await est(btn + DIA));
  }

  // ── ✏️ Editar do Mini DRE ───────────────────────────────────────────────────────────
  const fonteDre = await page.evaluate(() => _renderMesAnteriorHome.toString());
  check('DRE: o "✏️ Editar" do card tem id e nasce marcado só se estiver editando',
    /id="dre-editar-btn"/.test(fonteDre) && /_dreEditando\?'btn-marcado':''/.test(fonteDre));
  await page.evaluate(() => {
    _dreEditando = false; _dreTrocarMes = () => {};
    document.body.insertAdjacentHTML('beforeend', '<div id="t-dre"><button id="dre-editar-btn" aria-pressed="false">✏️ Editar</button><div id="dre-edit-box" style="display:none"></div></div>');
  });
  await page.evaluate(() => _dreToggleEdicao());
  check('DRE: abrir a edição marca o "✏️ Editar"', (await est('dre-editar-btn')) === 'Mtrue'
    && (await page.evaluate(() => document.getElementById('dre-edit-box').style.display)) === 'block', await est('dre-editar-btn'));
  await page.evaluate(() => _dreToggleEdicao());
  check('DRE: Cancelar (fechar a edição) desmarca', (await est('dre-editar-btn')) === '-false', await est('dre-editar-btn'));

  // ── + Férias (equipe) ───────────────────────────────────────────────────────────────
  const ferEq = () => page.evaluate(() => { const box = document.createElement('div'); box.innerHTML = _buildFeriasEquipePanel();
    return [...box.querySelectorAll('button')].filter(b => /\+ Férias/.test(b.textContent))
      .map(b => (b.classList.contains('btn-marcado') ? 'M' : '-') + b.getAttribute('aria-pressed')).join(','); });
  await page.evaluate(() => {
    _dashEquipeUsuarios = [{ id: 7, nome: 'Ana', cargo: 'gerente' }, { id: 9, nome: 'Bruno', cargo: 'supervisor' }];
    _dashFeriasEquipe = []; _dashFeriasAno = new Date().getFullYear(); _dashFeriasEquipeFormAberto = null;
  });
  let e = await ferEq();
  check('férias da equipe: nenhum "+ Férias" marcado com o formulário fechado', e === '-false,-false', e);
  await page.evaluate(() => { _dashFeriasEquipeFormAberto = 9; });
  e = await ferEq();
  check('férias da equipe: com o formulário do Bruno aberto, só o botão dele marca', e === '-false,Mtrue', e);

  // ── + Férias (lojas) ────────────────────────────────────────────────────────────────
  const fonteFer = await page.evaluate(() => _buildFeriasPanel.toString());
  check('férias das lojas: o "+ Férias" marca quando o formulário daquela pessoa está aberto',
    /_abrirFormFerias\('\$\{k\}','\$\{p\.id\}'\)" class="\$\{_dashFeriasFormAberto&&_dashFeriasFormAberto\.loja===k&&String\(_dashFeriasFormAberto\.usuarioId\)===String\(p\.id\)\?'btn-marcado':''\}"/.test(fonteFer));

  const css = await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join(' '));
  check('a classe btn-marcado pinta com a cor do botão e põe ✓',
    /\.btn-marcado\{[^}]*var\(--marca/.test(css) && /\.btn-marcado::after\{content:' ✓'\}/.test(css));

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
