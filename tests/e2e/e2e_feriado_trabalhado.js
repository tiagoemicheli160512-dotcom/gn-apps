// Feriado TRABALHADO pelo Painel (08/12/2026, "Pode mergear e criar o botão"):
//  · o mestre marca, em Painel › Trocar loja › 🎌 Feriado trabalhado, um dia de feriado em que
//    o estoque trabalha — por loja ou todas —, com motivo e senha mestra (rpc
//    gn_feriado_trabalhado_definir); remove do mesmo jeito;
//  · a trava de horário do estoque (gnEscalaAcesso) deixa o estoquista entrar naquele dia,
//    naquela loja, no horário normal — e busca no banco antes de barrar (aparelho sem cópia).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const est = loja => ({ id: 3, nome: 'Jandy', loja, cargo: 'estoquista', permissoes: {}, ts: Date.now() });

(async () => {
  const browser = await browser0();
  async function browser0() { return chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {}); }
  const cen = { rows: [], defs: [], gets: 0 };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-20T10:00:00');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_feriados_trabalhados\?/.test(u)) { cen.gets++; return json(cen.rows); }
    if (/rpc\/gn_feriado_trabalhado_definir/.test(u)) {
      const b = JSON.parse(req.postData() || '{}'); cen.defs.push(b);
      if (b.p_senha !== 'certa') return json({ message: 'Nome ou senha inválidos, ou sem permissão (só mestre).' }, 400);
      const lojas = b.p_lojas && b.p_lojas.length ? b.p_lojas : ['*'];
      if (b.p_remover) cen.rows = cen.rows.filter(x => !(x.data === b.p_data && lojas.includes(x.loja_slug)));
      else lojas.forEach(l => cen.rows.push({ data: b.p_data, loja_slug: l, motivo: b.p_motivo, criado_por: 'Tiago' }));
      return json(cen.rows);
    }
    return json([]);
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + HOME);
  await page.waitForFunction(() => !!window.gnEscalaAcesso && !!window.gnFeriadosLocais, null, { timeout: 30000 });
  if (!(await page.evaluate(() => typeof window.gnFeriadoTrabalhadoDefinir === 'function' && typeof abrirFeriadoTrabalhado === 'function'))) {
    console.log('FALHOU: o botão de feriado trabalhado não existe neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  const v = (sess, agora) => page.evaluate(([s, a]) => { try { localStorage.removeItem('gn_escala_cache'); localStorage.removeItem('gn_escala_liberacao'); } catch (e) {}
    return gnEscalaAcesso.verificar(s, { agora: a, hoje: a.slice(0, 10), semCache: true }); }, [sess, agora]);
  const bl = r => r.bloqueado ? r.motivo : 'livre';
  const zerarCopia = () => page.evaluate(() => { localStorage.removeItem('gn_feriados_trab_v1'); window.GN_FERIADOS_TRABALHADOS_BANCO = []; });

  // ── A trava do estoque lê o banco ────────────────────────────────────────────────
  await zerarCopia();
  check('sem marcação: Natal e São Sebastião (Rio) continuam folga do estoque',
    bl(await v(est('BANGU'), '2026-12-25T10:00:00')) === 'estoque_feriado' && bl(await v(est('BANGU'), '2027-01-20T10:00:00')) === 'estoque_feriado');

  cen.rows = [{ data: '2026-12-25', loja_slug: 'bangu', motivo: 'Natal com estoque', criado_por: 'Tiago' }];
  await zerarCopia(); const getsAntes = cen.gets;
  const natal = { bangu: bl(await v(est('BANGU'), '2026-12-25T10:00:00')), caxias: bl(await v(est('CAXIAS'), '2026-12-25T10:00:00')),
    bangu18: bl(await v(est('BANGU'), '2026-12-25T17:30:00')) };
  check('aparelho sem cópia local: antes de barrar, busca no banco e libera a Bangu (marcada)', natal.bangu === 'livre' && cen.gets > getsAntes, { natal, gets: cen.gets - getsAntes });
  check('…só a loja marcada (Caxias segue de folga no Natal) e só no horário normal (17:30 fecha)', natal.caxias === 'estoque_feriado' && natal.bangu18 === 'estoque_horario', natal);
  const copia = await page.evaluate(() => JSON.parse(localStorage.getItem('gn_feriados_trab_v1') || '[]').length);
  check('a marcação fica na cópia local (o próximo acesso já abre liberado)', copia === 1, copia);

  cen.rows = [{ data: '2027-01-20', loja_slug: '*', motivo: 'todas', criado_por: 'Tiago' }];
  await zerarCopia();
  check('loja "*" = todas as lojas', bl(await v(est('BANGU'), '2027-01-20T10:00:00')) === 'livre' && bl(await v(est('NOVA AMERICA'), '2027-01-20T10:00:00')) === 'livre');
  cen.rows = [];
  await zerarCopia();
  check('removida a marcação, volta a ser folga', bl(await v(est('BANGU'), '2027-01-20T10:00:00')) === 'estoque_feriado');

  // ── Painel: o botão ─────────────────────────────────────────────────────────────
  const tela = await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {} };
    renderLojaPickerGrid();
    const temBotao = !!document.querySelector('#picker-grid .pick-fer-trab-btn');
    abrirFeriadoTrabalhado();
    _ftData = '2027-01-20'; _ftRender();
    const el = document.getElementById('fer-trab-content');
    return { temBotao, aberto: document.getElementById('fer-trab-overlay').classList.contains('open'),
      aviso: el.querySelector('.ft-aviso').innerText, marcadas: [...el.querySelectorAll('.ft-loja:checked')].map(c => c.value),
      maglia: !!el.querySelector('.ft-loja[value="maglia"]'), nLojas: el.querySelectorAll('.ft-loja').length };
  });
  check('mestre vê "🎌 Feriado trabalhado" no Trocar loja e o modal abre', tela.temBotao && tela.aberto, tela);
  check('20/01/2027: o modal diz o feriado e já marca as 5 lojas do Rio; Maglia fora',
    /São Sebastião/.test(tela.aviso) && tela.marcadas.sort().join(',') === 'bangu,boulevard,campo_grande,norte_shopping,nova_america' && !tela.maglia && tela.nLojas === 11, tela);
  const gerente = await page.evaluate(() => { session = { id: 2, nome: 'Ana', cargo: 'supervisor', loja: 'GERAL', permissoes: {} }; renderLojaPickerGrid(); const t = !!document.querySelector('#picker-grid .pick-fer-trab-btn'); session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {} }; return t; });
  check('quem não é mestre não vê o botão', !gerente);

  const sel = s => '#fer-trab-content ' + s;
  await page.click(sel('.ft-marcar'));
  const e1 = await page.textContent(sel('.ft-erro'));
  await page.fill(sel('.ft-motivo'), 'Expediente normal no estoque');
  await page.fill(sel('.ft-nome'), 'Tiago'); await page.fill(sel('.ft-senha'), 'errada');
  await page.click(sel('.ft-marcar'));
  await page.waitForFunction(() => /só mestre/.test(document.querySelector('#fer-trab-content .ft-erro').textContent), null, { timeout: 5000 }).catch(() => {});
  const e2 = await page.textContent(sel('.ft-erro'));
  check('sem motivo não envia; senha errada mostra o erro do banco', /motivo/.test(e1) && /só mestre/.test(e2) && cen.defs.length === 1, { e1, e2, n: cen.defs.length });
  await page.fill(sel('.ft-senha'), 'certa');
  await page.click(sel('.ft-marcar'));
  await page.waitForFunction(() => document.querySelectorAll('#fer-trab-content .ft-item').length === 5, null, { timeout: 5000 }).catch(() => {});
  const d = cen.defs[cen.defs.length - 1] || {};
  const lista = await page.evaluate(() => [...document.querySelectorAll('#fer-trab-content .ft-item')].map(x => x.innerText.replace(/\s+/g, ' ')));
  check('senha certa: grava data, as 5 lojas e o motivo', d.p_data === '2027-01-20' && (d.p_lojas || []).length === 5 && d.p_motivo === 'Expediente normal no estoque' && !d.p_remover && d.p_nome === 'Tiago', d);
  check('…e a lista "Já marcados" mostra as 5', lista.length === 5 && lista.every(t => /20\/01\/2027/.test(t)), lista);
  check('…e o estoquista da Bangu já entra nesse dia', bl(await v(est('BANGU'), '2027-01-20T10:00:00')) === 'livre');

  // "Todas as lojas"
  await page.evaluate(() => { _ftData = '2026-12-25'; _ftRender(); });
  await page.check(sel('.ft-todas'));
  await page.fill(sel('.ft-motivo'), 'Natal com estoque aberto');
  await page.fill(sel('.ft-nome'), 'Tiago'); await page.fill(sel('.ft-senha'), 'certa');
  await page.click(sel('.ft-marcar'));
  await page.waitForTimeout(400);
  const dTodas = cen.defs[cen.defs.length - 1] || {};
  check('"Todas as lojas" manda p_lojas vazio (= "*")', dTodas.p_data === '2026-12-25' && dTodas.p_lojas === null, dTodas);

  // Remover
  await page.fill(sel('.ft-nome'), 'Tiago'); await page.fill(sel('.ft-senha'), 'certa');
  await page.evaluate(() => document.querySelector('#fer-trab-content .ft-item[data-loja="bangu"] .ft-remover').click());
  await page.waitForTimeout(400);
  const dRem = cen.defs[cen.defs.length - 1] || {};
  check('Remover: manda a data e a loja com p_remover', dRem.p_remover === true && dRem.p_data === '2027-01-20' && JSON.stringify(dRem.p_lojas) === '["bangu"]', dRem);
  check('…e a Bangu volta a ter folga nesse dia', bl(await v(est('BANGU'), '2027-01-20T10:00:00')) === 'estoque_feriado');

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
