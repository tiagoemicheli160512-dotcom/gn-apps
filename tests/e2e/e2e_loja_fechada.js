// Loja fechada no dia (20/12/2026, "nos dias 25/12/2026 e 01/01/2027 as lojas estarão
// fechadas… só o mestre faz a justificativa… tem que liberar todas as travas, pra não ficar
// nada travado no dia posterior"):
//  · o mestre marca em Painel › Trocar loja › 🚫 Loja fechada no dia (data, lojas ou todas,
//    justificativa, senha mestra → rpc gn_loja_fechada_definir); remove do mesmo jeito;
//  · no dia seguinte nada trava por causa do dia fechado: caixa (Home e app Caixa), vendidos,
//    desperdício (25/12 é sexta = feijoada), carne e banda do Check-list; presença e
//    check-list não são cobrados no próprio dia; chips do Painel não acusam a loja;
//  · '*' = as 11 lojas — a Maglia só entra marcada por nome.
// Contraprova: ARQ_HOME/ARQ_CAIXA/ARQ_CHK = arquivos do origin/main → falha (é novo).
const CAMINHOS = require('../_env');
const path = require('path');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME ? path.resolve(process.env.ARQ_HOME) : CAMINHOS.pub('gn-home.html');
const CAIXA = process.env.ARQ_CAIXA ? path.resolve(process.env.ARQ_CAIXA) : CAMINHOS.pub('gn-caixa.html');
const CHK = process.env.ARQ_CHK ? path.resolve(process.env.ARQ_CHK) : CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
function addDias(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

const NATAL = [{ data: '2026-12-25', loja_slug: '*', motivo: 'Natal — todas fechadas', criado_por: 'Tiago' }];

function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_lojas_fechadas\?/.test(u)) { cen.gets++; return json(cen.rows); }
    if (/rpc\/gn_loja_fechada_definir/.test(u)) {
      const b = JSON.parse(req.postData() || '{}'); cen.defs.push(b);
      if (b.p_senha !== 'certa') return json({ message: 'Nome ou senha inválidos, ou sem permissão (só mestre).' }, 400);
      const lojas = b.p_lojas && b.p_lojas.length ? b.p_lojas : ['*'];
      if (b.p_remover) cen.rows = cen.rows.filter(x => !(x.data === b.p_data && lojas.includes(x.loja_slug)));
      else lojas.forEach(l => cen.rows.push({ data: b.p_data, loja_slug: l, motivo: b.p_motivo, criado_por: 'Tiago' }));
      return json(cen.rows);
    }
    if (/gn_caixa_fechamento\?/.test(u)) {
      const de = (u.match(/data=gte\.([\d-]+)/) || [])[1] || '0', ate = (u.match(/data=lte\.([\d-]+)/) || [])[1] || '9', eq = (u.match(/data=eq\.([\d-]+)/) || [])[1];
      return json((cen.fech || []).filter(f => eq ? f.data === eq : (f.data >= de && f.data <= ate)));
    }
    if (/gn_presenca_loja\?/.test(u)) { cen.pres++; return json([]); }
    if (/checklist_carnes/.test(u)) return json(/pgrst\.object/.test(String(req.headers()['accept'] || '')) ? cen.carnes || {} : cen.carnes ? [cen.carnes] : []);
    if (/gn_trios_agenda/.test(u)) { const eq = (u.match(/data=eq\.([\d-]+)/) || [])[1]; return json((cen.trios || []).filter(t => !eq || t.data === eq)); }
    return json([]);
  });
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const novoCtx = async (quando, cen) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
    await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
    await CAMINHOS.fixarRelogio(ctx, quando);
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    await rotas(ctx, cen);
    return ctx;
  };
  const erros = [];

  // ══ 1. HOME, sábado 26/12 10h ═════════════════════════════════════════════════
  const cen = { rows: [], defs: [], gets: 0, pres: 0, fech: [] };
  const ctx = await novoCtx('2026-12-26T10:00:00', cen);
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push('home: ' + String(e.message || e)));
  await page.goto('file://' + HOME);
  await page.waitForFunction(() => !!window.gnVendidos && !!window.gnDesperdicio && typeof _verificarBloqueioCaixaOntem === 'function', null, { timeout: 30000 });
  if (!(await page.evaluate(() => typeof window.gnLojaFechada === 'function' && typeof abrirLojaFechada === 'function'))) {
    console.log('FALHOU: "loja fechada no dia" não existe neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  const setRows = rows => page.evaluate(r => { window.GN_LOJAS_FECHADAS_BANCO = r; try { localStorage.setItem('gn_lojas_fechadas_v1', JSON.stringify(r)); } catch (e) {} }, rows);

  // Regra pura
  const pura = await page.evaluate(() => {
    const R = [{ data: '2026-12-25', loja_slug: '*' }, { data: '2027-01-01', loja_slug: 'bangu' }];
    const f = (iso, k) => !!gnLojaFechadaEm(R, iso, k);
    return { bangu: f('2026-12-25', 'BANGU'), chk: f('2026-12-25', 'Bangu'), slug: f('2026-12-25', 'nova_america'),
      maglia: f('2026-12-25', 'MAGLIA'), outroDia: f('2026-12-24', 'BANGU'), soBangu: f('2027-01-01', 'BANGU') && !f('2027-01-01', 'CAXIAS') };
  });
  check('"*" fecha as lojas (qualquer chave: userKey, chkKey, slug) só naquele dia', pura.bangu && pura.chk && pura.slug && !pura.outroDia, pura);
  check('"*" não inclui a Maglia; marcação por loja só vale pra ela', !pura.maglia && pura.soBangu, pura);

  // Vendidos e desperdício (pendências calculadas no dia 26/12)
  const pend = await page.evaluate(() => {
    const ag = new Date('2026-12-26T12:00:00');
    return { vend: gnVendidos.calcularPendencias('BANGU', ag, []).map(p => p.data),
      desp: gnDesperdicio.calcularPendencias('BANGU', ag, []).filter(p => p.atrasado).map(p => p.data + ' ' + p.tipo) };
  });
  await setRows(NATAL);
  const pendF = await page.evaluate(() => {
    const ag = new Date('2026-12-26T12:00:00');
    return { vend: gnVendidos.calcularPendencias('BANGU', ag, []).map(p => p.data),
      desp: gnDesperdicio.calcularPendencias('BANGU', ag, []).filter(p => p.atrasado).map(p => p.data + ' ' + p.tipo) };
  });
  check('sem marcação: vendidos de 25/12 e feijoada de 25/12 ficam devendo', pend.vend.includes('2026-12-25') && pend.desp.some(x => /^2026-12-25 feijoada/.test(x)), pend);
  check('Natal marcado: 25/12 sai dos vendidos e do desperdício (o resto continua cobrado)',
    !pendF.vend.includes('2026-12-25') && pendF.vend.includes('2026-12-24') && !pendF.desp.some(x => /^2026-12-25/.test(x)) && pendF.desp.some(x => /^2026-12-24/.test(x)), pendF);

  // Caixa de ontem na Home (gerente da Bangu, nenhum caixa em 25/12)
  const travaCx = async () => page.evaluate(async () => {
    document.getElementById('caixa-bloqueio-overlay')?.remove();
    await _verificarBloqueioCaixaOntem({ id: 9, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true } }, false);
    return !!document.getElementById('caixa-bloqueio-overlay');
  });
  await setRows([]); cen.rows = [];
  const cxSem = await travaCx();
  // Desde 24/12/2026 quem responde é o último dia aberto (e2e_dia_fechado_cobra_vespera.js): o
  // caixa do dia 24 está fechado, e o do dia 25 não pode ser cobrado.
  cen.fech = [{ data: '2026-12-24', turno: 'DIA', status: 'FECHADO' }];
  cen.rows = NATAL; await setRows([]); // aparelho aberto antes da marcação: tem que buscar de novo
  await page.waitForTimeout(3200);
  const getsAntes = cen.gets;
  const cxCom = await travaCx();
  check('Home: sem marcação, "caixa de ontem (25/12) não fechado" trava', cxSem === true);
  check('Home: Natal marcado no banco (aparelho sem cópia) → busca e não trava', cxCom === false && cen.gets > getsAntes, { cxCom, gets: cen.gets - getsAntes });
  cen.fech = [{ data: '2026-12-25', turno: 'DIA', status: 'ABERTO' }];
  check('…mas caixa ABERTO no dia fechado continua cobrando (ele existe)', (await travaCx()) === true);
  cen.fech = [];

  // Chips do Painel
  await setRows(NATAL);
  const chips = await page.evaluate(() => {
    const base = { lojas: ['BANGU', 'CAXIAS', 'MAGLIA'], cxFechado: new Set(), chkOntem: new Set(['BANGU', 'CAXIAS']), chkHoje: new Set(), cobraChk: true };
    return { sem: _chipsLojasOk(base), com: _chipsLojasOk(Object.assign({}, base, { hoje: '2026-12-25', cxDia: '2026-12-25' })) };
  });
  check('chips: com a loja fechada no dia, nem caixa nem checklist são cobrados', chips.sem.ok === 0 && chips.com.ok === 2 && chips.com.semCx.length === 0, chips);

  // Presença: no próprio dia fechado não pergunta
  await setRows([{ data: '2026-12-26', loja_slug: 'bangu', motivo: 'teste', criado_por: 'Tiago' }]);
  cen.rows = [{ data: '2026-12-26', loja_slug: 'bangu', motivo: 'teste', criado_por: 'Tiago' }];
  const presAntes = cen.pres;
  await page.evaluate(async () => { try { Object.keys(localStorage).filter(k => /pres/i.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {} await _gnPresChecar({ id: 9, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: {}, ts: Date.now() }, false); });
  const presTela = await page.evaluate(() => !!document.getElementById('gate-presenca'));
  check('presença: loja fechada hoje → não busca nem pergunta', cen.pres === presAntes && !presTela, { pres: cen.pres - presAntes, presTela });
  cen.rows = [];

  // ── O botão do mestre ──────────────────────────────────────────────────────────
  const tela = await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {} };
    renderLojaPickerGrid();
    const temBotao = !!document.querySelector('#picker-grid .pick-loja-fech-btn');
    abrirLojaFechada();
    _lfData = '2026-12-25'; _lfRender();
    const el = document.getElementById('loja-fech-content');
    return { temBotao, aberto: document.getElementById('loja-fech-overlay').classList.contains('open'),
      maglia: !!el.querySelector('.lf-loja[value="maglia"]'), nLojas: el.querySelectorAll('.lf-loja').length };
  });
  check('mestre vê "🚫 Loja fechada no dia" no Trocar loja e o modal abre com as 11 lojas (sem Maglia)', tela.temBotao && tela.aberto && !tela.maglia && tela.nLojas === 11, tela);
  const sup = await page.evaluate(() => { session = { id: 2, nome: 'Ana', cargo: 'supervisor', loja: 'GERAL', permissoes: {} }; renderLojaPickerGrid(); const t = !!document.querySelector('#picker-grid .pick-loja-fech-btn'); session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {} }; return t; });
  check('quem não é mestre não vê o botão', !sup);

  const sel = s => '#loja-fech-content ' + s;
  await page.check(sel('.lf-todas'));
  await page.click(sel('.lf-marcar'));
  const e1 = await page.textContent(sel('.lf-erro'));
  await page.fill(sel('.lf-motivo'), 'Natal — todas as lojas fechadas');
  await page.fill(sel('.lf-nome'), 'Tiago'); await page.fill(sel('.lf-senha'), 'errada');
  await page.click(sel('.lf-marcar'));
  await page.waitForFunction(() => /só mestre/.test(document.querySelector('#loja-fech-content .lf-erro').textContent), null, { timeout: 5000 }).catch(() => {});
  const e2 = await page.textContent(sel('.lf-erro'));
  check('sem justificativa não envia; senha errada mostra o erro do banco', /justificativa/.test(e1) && /só mestre/.test(e2) && cen.defs.length === 1, { e1, e2, n: cen.defs.length });
  await page.fill(sel('.lf-senha'), 'certa');
  await page.click(sel('.lf-marcar'));
  await page.waitForFunction(() => document.querySelectorAll('#loja-fech-content .lf-item').length === 1, null, { timeout: 5000 }).catch(() => {});
  const d = cen.defs[cen.defs.length - 1] || {};
  check('"Todas as lojas" + senha certa: grava 25/12, p_lojas vazio (= todas) e a justificativa', d.p_data === '2026-12-25' && d.p_lojas === null && d.p_motivo === 'Natal — todas as lojas fechadas' && !d.p_remover, d);
  const lista = await page.evaluate(() => [...document.querySelectorAll('#loja-fech-content .lf-item')].map(x => x.innerText.replace(/\s+/g, ' ')));
  check('…a lista "Já marcados" mostra o dia, e a regra já vale no aparelho', lista.length === 1 && /25\/12\/2026/.test(lista[0]) && /Todas as lojas/.test(lista[0])
    && await page.evaluate(() => !!gnLojaFechada('2026-12-25', 'CAXIAS')), lista);
  // Ano Novo só pra 2 lojas
  await page.evaluate(() => { _lfData = '2027-01-01'; _lfRender(); });
  await page.check(sel('.lf-loja[value="bangu"]')); await page.check(sel('.lf-loja[value="caxias"]'));
  await page.fill(sel('.lf-motivo'), 'Ano Novo'); await page.fill(sel('.lf-nome'), 'Tiago'); await page.fill(sel('.lf-senha'), 'certa');
  await page.click(sel('.lf-marcar')); await page.waitForTimeout(400);
  const d2 = cen.defs[cen.defs.length - 1] || {};
  check('lojas escolhidas vão por slug', d2.p_data === '2027-01-01' && JSON.stringify((d2.p_lojas || []).slice().sort()) === '["bangu","caxias"]', d2);
  // Remover
  await page.fill(sel('.lf-nome'), 'Tiago'); await page.fill(sel('.lf-senha'), 'certa');
  await page.evaluate(() => document.querySelector('#loja-fech-content .lf-item[data-data="2027-01-01"][data-loja="bangu"] .lf-remover').click());
  await page.waitForTimeout(400);
  const dRem = cen.defs[cen.defs.length - 1] || {};
  check('Remover: manda a data e a loja com p_remover, e a regra deixa de valer', dRem.p_remover === true && dRem.p_data === '2027-01-01' && JSON.stringify(dRem.p_lojas) === '["bangu"]'
    && await page.evaluate(() => !gnLojaFechada('2027-01-01', 'BANGU') && !!gnLojaFechada('2027-01-01', 'CAXIAS')), dRem);
  await ctx.close();

  // ══ 2. APP CAIXA, 26/12 — todos os dias fechados, menos 25/12 ══════════════════
  const cen2 = { rows: [], defs: [], gets: 0, pres: 0, fech: [] };
  for (let dd = '2026-09-01'; dd <= '2026-12-24'; dd = addDias(dd, 1)) cen2.fech.push({ id: 'f-' + dd, loja: 'BANGU', data: dd, turno: 'NOITE', operador: 'x', status: 'FECHADO' });
  const ctx2 = await novoCtx('2026-12-26T10:00:00', cen2);
  const cx = await ctx2.newPage();
  cx.on('pageerror', e => erros.push('caixa: ' + String(e.message || e)));
  await cx.goto('file://' + CAIXA);
  await cx.waitForFunction(() => typeof _diaCaixaPendente === 'function', null, { timeout: 30000 });
  const pendCx = () => cx.evaluate(async () => { try { localStorage.removeItem('gn_lojas_fechadas_v1'); } catch (e) {} window.GN_LOJAS_FECHADAS_BANCO = []; S.loja = 'BANGU'; const p = await _diaCaixaPendente(); return p ? p.data : null; });
  const sem = await pendCx();
  cen2.rows = NATAL; await cx.waitForTimeout(3200);
  const com = await pendCx();
  check('app Caixa: sem marcação o 25/12 trava; com o Natal marcado, nada pendente', sem === '2026-12-25' && com === null, { sem, com });
  cen2.fech = cen2.fech.filter(f => f.data !== '2026-12-20'); await cx.waitForTimeout(3200);
  check('…e um dia normal sem caixa continua travando', (await pendCx()) === '2026-12-20');
  await ctx2.close();

  // ══ 3. CHECK-LIST, 26/12 — carne e banda de ontem ═══════════════════════════════
  const cen3 = { rows: [], defs: [], gets: 0, pres: 0, fech: [], carnes: { carnes: {} },
    trios: [{ id: 1, loja: 'bangu', data: '2026-12-25', horario_inicio: '20:00', presenca_confirmada: false, banda_nao_veio: false }] };
  // O dia 24 (quinta) está contado: só o 25 falta.
  ['carne_sol', 'picanha', 'carne_seca', 'camarao'].forEach(k => { cen3.carnes.carnes[k] = { qui: '5' }; });
  const ctx3 = await novoCtx('2026-12-26T18:00:00', cen3);
  const ck = await ctx3.newPage();
  ck.on('pageerror', e => erros.push('chk: ' + String(e.message || e)));
  await ck.goto('file://' + CHK);
  await ck.waitForFunction(() => { try { return typeof _carneGapNoDia === 'function' && typeof _bandaGapNoDia === 'function' && Array.isArray(CARNES_DEF); } catch (e) { return false; } }, null, { timeout: 30000 });
  await ck.evaluate(() => { hideLogin(); LOJA = 'Bangu'; usuarioLogado = { id: 1, nome: 'Ana', cargo: 'gerente', loja: 'BANGU' }; });
  const gaps = () => ck.evaluate(async () => { try { localStorage.removeItem('gn_lojas_fechadas_v1'); } catch (e) {} window.GN_LOJAS_FECHADAS_BANCO = [];
    const c = await _carneGapNoDia(1), b = await _bandaGapNoDia(1);
    return { carne: !!(c && c.faltando.length), banda: !!(b && b.pendente) }; });
  const gSem = await gaps();
  cen3.rows = NATAL; await ck.waitForTimeout(3200);
  const gCom = await gaps();
  check('Check-list: sem marcação, carne e banda de 25/12 ficam pendentes', gSem.carne && gSem.banda, gSem);
  check('Check-list: Natal marcado → nem carne nem banda de 25/12 cobradas', !gCom.carne && !gCom.banda, gCom);
  await ctx3.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
