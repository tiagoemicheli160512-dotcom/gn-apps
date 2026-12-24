// Check-list — A TELA "App bloqueado — passou 1 dia sem resolver" não pode voltar pra "Carregando…".
// Boulevard, 24/12/2026 (vídeo, no computador): horário de ontem faltando em 3 pessoas e, embaixo,
// carne e check-list de hoje com "Resolver". Clicar em "Resolver" não abria nada (nenhuma aba abre
// enquanto falta o horário) e ainda refazia a tela: os campos sumiam por segundos e o que estava
// digitado se perdia. Cobra, com o app de verdade e um banco de mentira:
//  - enquanto falta o de cima, os de baixo dizem que abrem depois (não há botão que não abre);
//  - pedir a tela de novo com a mesma pendência mantém os campos e o que foi digitado;
//  - se a lista muda (outra pessoa já lançou), refaz a tela e devolve o que estava digitado;
//  - salvar grava no dia certo, os de baixo passam a abrir, e no fim o app volta pra hoje.
// Contraprova: ARQ_CHK=<gn-checklist.html antigo, dentro de public/> falha.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

const HOJE = '2026-12-24', ONTEM = '2026-12-23', SEM = '50', QUA = 2;   // quinta e quarta da semana 50
const P = 'PRESENTE', F = 'FOLGA', h = { entrada: '14:00', saida: '23:00' }, v = { entrada: '', saida: '' };
const pessoa = (nome, hd) => ({ nome, setor: 'Salão', dias: [P, P, P, P, P, F, F], horario_dias: hd, inicio_contrato: '2025-01-10' });
const equipe = () => [
  pessoa('Ana Completa - caixa', [h, h, h, h, h, v, v]),
  pessoa('Beto Exemplo - garçom', [h, v, v, h, h, v, v]),
  pessoa('Caio Exemplo - copa', [h, h, v, h, h, v, v]),
  pessoa('Duda Exemplo - cozinha', [h, h, v, h, h, v, v]),
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T17:30:00-03:00');
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); } catch (e) {} });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  const linha = { loja: 'BOULEVARD', rev: 1, all_data: { [SEM]: { funcs: equipe(), brutos: [0, 0, 0, 0, 0, 0, 0] } } };
  let leituras = 0;
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), u = q.url();
    if (/\/gn_comissoes/.test(u)) {
      if (q.method() === 'GET') { leituras++; await new Promise(z => setTimeout(z, 120)); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([linha]) }); }
      const rev = (u.match(/rev=eq\.(\d+)/) || [])[1];
      if (rev && +rev !== linha.rev) return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      const b = q.postDataJSON(); const corpo = Array.isArray(b) ? b[0] : b;
      if (corpo && corpo.all_data) { linha.all_data = corpo.all_data; linha.rev++; }
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ rev: linha.rev }]) });
    }
    if (/pgrst\.object/.test(String(q.headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + CHK);
  await CAMINHOS.esperarApp(page, ['state', '_pendenciasEssenciaisAtivas'], ['initAppWithLoja', '_atualizarPendenciasEssenciais', '_renderPendenciasEssenciaisLock']);
  await page.evaluate(async () => {
    try { hideLogin(); } catch (e) {}
    LOJA = 'Boulevard';
    usuarioLogado = { id: 1, nome: 'Gerente Teste', cargo: 'gerente', loja: 'BOULEVARD', permissoes: {} };
    window.confirm = () => true;
    // Fora do que este teste mede: só a escala de ontem (de cima) e as duas de hoje (de baixo).
    const nada = async () => null;
    _checarCarnePendenteOntem = nada; _checarAberturaCarnePendente = nada; _checarBandaPendenteOntem = nada; _checarBancoHorasPendente = nada;
    _checarSalarioIncompleto = nada; _checarCadastroFuncIncompleto = nada; _checarUtensiliosMinimo = nada;
    await initAppWithLoja();
  });
  const pronto = () => page.waitForFunction(() => document.querySelectorAll('[data-escala-hard-entrada]').length > 0, null, { timeout: 15000 }).then(() => true, () => false);
  const tela = () => page.evaluate(() => { const el = document.getElementById('pendencias-essenciais-lock'); return {
    texto: el ? el.innerText : '', campos: [...document.querySelectorAll('[data-escala-hard-entrada]')].map(i => i.value),
    botoes: el ? [...el.querySelectorAll('button')].map(b => b.innerText.trim()) : [] }; });
  const T = '#pendencias-essenciais-lock ';

  check('a tela de bloqueio abre com os campos de horário', await pronto(), await tela());
  let t = await tela();
  check('cobra só quem faltou ontem (3 pessoas)', t.campos.length === 3 && !/Ana Completa/.test(t.texto), t);
  check('as pendências de hoje continuam na lista', /Check-list operacional/.test(t.texto), t.texto);
  check('nenhum "Resolver" que não abre', !t.botoes.includes('Resolver'), t.botoes);
  check('os de baixo dizem quando abrem', /abre assim que/i.test(t.texto), t.texto);

  // ══ Digita e a tela é pedida de novo (era o clique em "Resolver") ═══════════════════
  await page.locator(T + '[data-escala-hard-entrada]').nth(0).fill('10:00');
  await page.locator(T + '[data-escala-hard-saida]').nth(0).fill('19:00');
  const antes = leituras;
  const some = await page.evaluate(async () => {
    const alvo = [...document.querySelectorAll('#pendencias-essenciais-lock button')].find(b => b.innerText.trim() === 'Resolver');
    if (alvo) alvo.click(); else _renderPendenciasEssenciaisLock(true);
    let sumiu = false;
    for (let i = 0; i < 20; i++) { if (!document.querySelector('[data-escala-hard-entrada]')) sumiu = true; await new Promise(r => setTimeout(r, 30)); }
    return sumiu;
  });
  await pronto(); t = await tela();
  check('os campos não somem', !some);
  check('o que foi digitado continua', t.campos[0] === '10:00', t.campos);
  check('e não relê o banco à toa', leituras === antes, { antes, leituras });
  await page.evaluate(() => _atualizarPendenciasEssenciais()); await page.waitForTimeout(400); await pronto(); t = await tela();
  check('nem quando o app reconfere as pendências sozinho', t.campos[0] === '10:00' && t.campos.length === 3, t.campos);

  // ══ Outro aparelho lançou o horário de uma das pessoas ══════════════════════════════
  linha.all_data[SEM].funcs[3].horario_dias[QUA] = { ...h }; linha.rev++;
  await page.evaluate(() => _atualizarPendenciasEssenciais());
  await page.waitForFunction(() => document.querySelectorAll('[data-escala-hard-entrada]').length === 2, null, { timeout: 15000 }).catch(() => {});
  t = await tela();
  check('a lista diminui e o digitado volta pra mesma pessoa', t.campos.length === 2 && t.campos[0] === '10:00' && t.campos[1] === '', t.campos);

  // ══ Falta um: não grava. Completa: grava no dia certo e libera ══════════════════════
  await page.locator(T + 'button', { hasText: 'Salvar horários' }).click(); await page.waitForTimeout(200);
  check('faltando gente, não grava', !linha.all_data[SEM].funcs[1].horario_dias[QUA].entrada);
  await page.locator(T + '[data-escala-hard-entrada]').nth(1).fill('09:00');
  await page.locator(T + '[data-escala-hard-saida]').nth(1).fill('18:00');
  await page.locator(T + 'button', { hasText: 'Salvar horários' }).click();
  await page.waitForFunction(() => { const el = document.getElementById('pendencias-essenciais-lock'); return el && /Pendências/.test(el.innerText) && !/passou 1 dia/.test(el.innerText); }, null, { timeout: 15000 }).catch(() => {});
  const fs = linha.all_data[SEM].funcs.filter(x => x.nome);
  check('grava o horário na quarta de cada um', fs[1].horario_dias[QUA].entrada === '10:00' && fs[1].horario_dias[QUA].saida === '19:00' && fs[2].horario_dias[QUA].entrada === '09:00', fs.map(x => x.horario_dias[QUA]));
  check('não mexe em mais nada da escala', fs[0].horario_dias.every((x, i) => i > 4 || x.entrada === '14:00') && fs[1].horario_dias[1].entrada === '' && fs.length === 4);
  t = await tela();
  check('agora os de baixo têm "Resolver"', t.botoes.filter(b => b === 'Resolver').length === 2, t);
  check('o app já voltou pra hoje', await page.evaluate(() => state.data) === HOJE, await page.evaluate(() => state.data));
  await page.locator(T + 'button', { hasText: 'Resolver' }).last().click();
  await page.waitForFunction(() => !document.getElementById('pendencias-essenciais-lock'), null, { timeout: 15000 }).catch(() => {});
  const f = await page.evaluate(() => ({ lock: !!document.getElementById('pendencias-essenciais-lock'), aba: _activeTab, data: state.data }));
  check('"Resolver" abre a aba do check-list de hoje', !f.lock && f.aba === 'checklist' && f.data === HOJE, f);
  check('sem erro na página', !erros.length, erros);

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('ERRO', e); process.exit(1); });
