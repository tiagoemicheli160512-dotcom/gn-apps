// Check-list — Botão "Folgou" na tela "App bloqueado — passou 1 dia sem resolver" (24/12/2026).
// A tela só aceitava horário: a Boulevard teria que inventar um pra quem folgou na quarta. Cobra:
//  - "Folgou" tira o horário daquela pessoa, dá pra desfazer sem perder o digitado e sobrevive à tela refeita;
//  - salvar grava FOLGA só no dia certo, sem horário, e o horário dos outros; nada mais muda;
//  - quem já tem 2 folgas na semana gera pergunta (Cancelar = nada gravado); quem tem 1, não;
//  - fica na auditoria, com a escala de antes.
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
  { ...pessoa('Duda Exemplo - cozinha', [h, h, v, h, h, h, v]), dias: [P, P, P, P, P, P, F] },
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T17:30:00-03:00');
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); } catch (e) {} });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  const linha = { loja: 'BOULEVARD', rev: 1, all_data: { [SEM]: { funcs: equipe(), brutos: [0, 0, 0, 0, 0, 0, 0] } } };
  let leituras = 0; const audit = [];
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
    if (/\/gn_chk_auditoria/.test(u) && q.method() === 'POST') { const b = q.postDataJSON(); audit.push(...(Array.isArray(b) ? b : [b])); }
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
    window.__perg = []; window.__resp = true;
    window.confirm = m => { window.__perg.push(m); return window.__resp; };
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
  let t;
  const linhaDe = n => page.locator(T + '[data-escala-hard-pessoa]', { hasText: n });
  const btn = n => linhaDe(n).locator('[data-escala-hard-folgou-btn]');
  const salvar = () => page.locator(T + 'button', { hasText: 'Salvar horários' }).click();
  const foto = () => JSON.stringify(linha.all_data[SEM].funcs);
  check('a tela de bloqueio abre', await pronto(), await tela());
  const nb = await page.locator(T + '[data-escala-hard-folgou-btn]').count();
  check('"Folgou" ao lado de cada nome', nb === 3, nb);
  if (nb !== 3) { await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(1); }

  // ══ Marca, desmarca, refaz a tela ═══════════════════════════════════════════════════
  const ent = n => linhaDe(n).locator('[data-escala-hard-entrada]'), sai = n => linhaDe(n).locator('[data-escala-hard-saida]');
  await ent('Duda').fill('11:00');
  await btn('Duda').click();
  check('marcado, o horário some e a tela diz que é folga', !(await ent('Duda').isVisible()) && /Vai ser marcada FOLGA/.test(await linhaDe('Duda').innerText()) && await btn('Duda').getAttribute('aria-pressed') === 'true');
  check('o dos outros continua', await ent('Beto').isVisible() && await ent('Caio').isVisible());
  await btn('Duda').click();
  check('tocar de novo desfaz e o digitado volta', await ent('Duda').isVisible() && await ent('Duda').inputValue() === '11:00' && /^Folgou$/.test((await btn('Duda').innerText()).trim()));
  await btn('Duda').click();
  await ent('Beto').fill('10:00'); await sai('Beto').fill('19:00');
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO });
  const antes = foto();
  await salvar(); await page.waitForTimeout(300);
  check('falta o Caio: não grava nada', foto() === antes && !audit.length);

  linha.all_data[SEM].funcs[2].horario_dias[QUA] = { ...h }; linha.rev++;   // o Caio foi lançado noutro aparelho
  await page.evaluate(() => _atualizarPendenciasEssenciais());
  await page.waitForFunction(() => document.querySelectorAll('[data-escala-hard-entrada]').length === 2, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  check('a tela refeita mantém o "Folgou" da pessoa certa', await btn('Duda').getAttribute('aria-pressed') === 'true' && !(await ent('Duda').isVisible()) && await btn('Beto').getAttribute('aria-pressed') === 'false' && await ent('Beto').inputValue() === '10:00');

  // ══ Beto já folga sábado e domingo: pergunta ════════════════════════════════════════
  await btn('Beto').click();
  const base = foto();
  await page.evaluate(() => { window.__resp = false; window.__perg = []; });
  await salvar(); await page.waitForTimeout(1500);
  const perg = await page.evaluate(() => window.__perg);
  check('3ª folga da semana: pergunta, só de quem passa de 2', perg.length === 1 && /Beto/.test(perg[0]) && /Sáb, Dom/.test(perg[0]) && !/Duda/.test(perg[0]), perg);
  check('Cancelar não grava nada', foto() === base && !audit.length);
  await btn('Beto').click();
  await page.evaluate(() => { window.__resp = true; window.__perg = []; });
  await salvar();
  await page.waitForFunction(() => { const el = document.getElementById('pendencias-essenciais-lock'); return el && !/passou 1 dia/.test(el.innerText); }, null, { timeout: 15000 }).catch(() => {});
  const fs = linha.all_data[SEM].funcs.filter(x => x.nome), duda = fs[3], beto = fs[1];
  check('com 2 folgas no total não pergunta', !(await page.evaluate(() => window.__perg.length)));
  check('grava FOLGA na quarta da Duda, sem horário', duda.dias.join() === [P, P, F, P, P, P, F].join() && !duda.horario_dias[QUA].entrada && !duda.horario_dias[QUA].saida, duda);
  check('e o horário do Beto, que segue presente', beto.dias.join() === [P, P, P, P, P, F, F].join() && beto.horario_dias[QUA].entrada === '10:00' && beto.horario_dias[QUA].saida === '19:00', beto);
  check('mais nada da escala mudou', fs.length === 4 && [0, 2].every(i => fs[i].dias.join() === [P, P, P, P, P, F, F].join()) && [0, 1, 3, 4, 5].every(d => duda.horario_dias[d].entrada === '14:00'));
  const a = audit.filter(x => x.acao === 'FOLGA_NO_BLOQUEIO');
  check('fica na auditoria com quem marcou e o que era antes', a.length === 1 && a[0].usuario === 'Gerente Teste' && a[0].detalhes.pessoas.length === 1 && /Duda/.test(a[0].detalhes.pessoas[0].nome) && a[0].detalhes.pessoas[0].antes === P && a[0].detalhes.dia === 'Qua' && a[0].detalhes.gravado === true, a);
  t = await tela();
  check('a tela de bloqueio libera as de baixo', t.botoes.includes('Resolver') && !t.campos.length, t);
  check('sem erro na página', !erros.length, erros);

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('ERRO', e); process.exit(1); });
