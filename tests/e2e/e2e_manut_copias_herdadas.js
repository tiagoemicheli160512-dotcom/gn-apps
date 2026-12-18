// "215 lançamentos · 215 pendentes" na aba Utensílios de Itaquera (12/12/2026): era UM copo
// quebrado em 23/11. O que fica em aberto é copiado pro dia seguinte com id NOVO em cada
// aparelho que abre o dia; dois aparelhos herdando o mesmo dia somavam as duas listas na
// mesclagem por id, e o dia seguinte herdava a lista somada (2, 6, 18, 54, 108, 216). Norte
// Shopping (22 → 11), São Gonçalo (17 → 8) e Guarulhos (10 → 5) tinham o mesmo.
//
// orig_id é o id do item original e vai em toda cópia: mesmo orig_id = mesmo item, uma linha.
// Esta suíte usa o banco de mentira da e2e_chk_manut_dois_aparelhos.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-12T15:00:00');
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => { try {
    return typeof saveAll === 'function' && typeof loadSupabaseDay === 'function' && typeof initAllStates === 'function'
        && typeof _dedupPorOrigChk === 'function';
  } catch (e) { return false; } }, null, { timeout: 25000 });

  await page.evaluate(() => {
    hideLogin(); LOJA = 'Itaquera'; state.data = '2026-12-12';
    usuarioLogado = { id: 1, nome: 'Gilda', cargo: 'gerente', loja: 'ITAQUERA' };
    window.__toasts = []; showToast = (m) => window.__toasts.push(String(m));
    window.confirm = () => true;
    const orig = sb.from.bind(sb);
    sb.from = t => {
      if (t !== 'checklist_diario') return orig(t);
      const leitura = { eq() { return this; }, lt() { return this; }, order() { return this; }, limit() { return this; },
        single: async () => ({ data: window.__srv ? JSON.parse(JSON.stringify(window.__srv)) : null, error: window.__srv ? null : { message: 'sem linha' } }),
        maybeSingle: async () => ({ data: window.__srv ? JSON.parse(JSON.stringify(window.__srv)) : null, error: null }) };
      return {
        select: () => leitura,
        upsert: async p => { if (window.__naoGrava) return { error: null }; window.__srv = Object.assign({}, window.__srv || {}, JSON.parse(JSON.stringify(p))); return { error: null }; },
        update: p => ({ eq() { return this; }, then(res) { window.__srv = Object.assign({}, window.__srv || {}, p); res({ error: null }); } }),
      };
    };
  });

  const copo = (id, orig, extra) => Object.assign({ id, orig_id: orig, setor: 'Copa/Bar', tipo: 'Utensílio / Louça', situacao: 'Quebrou',
    qtd: '3', descricao: 'Copo', contato: '', fotoBase64: '', fotoName: '', status: 'Pendente', prioridade: 'Normal', confirmado_loja: false }, extra || {});
  const semear = (manutencao, faltas) => page.evaluate(({ manutencao, faltas }) => {
    window.__srv = { data_operacao: '2026-12-12', loja: 'Itaquera', dinheiro_caixa: 0, abertura: {}, checklist: {}, fechamento: {},
      despesas: [], retiradas: [], entradas_manuais: [], faltas: faltas || [], faltas_funcionarios: [], supervisao: {}, supervisao_cozinha: {},
      auditorias_padrao: {}, banda: {}, vendas: {}, venda_salao: 0, venda_delivery: 0, repique: 0, iniciado_em: {}, concluido_em: {}, manutencao };
  }, { manutencao, faltas });
  const abre = () => page.evaluate(async () => { state.manutencao = []; state.faltas = []; initAllStates(); return await loadSupabaseDay('2026-12-12'); });
  const salva = () => page.evaluate(async () => await saveAll({ silencioso: true }));
  const banco = () => page.evaluate(() => window.__srv.manutencao);
  const tela = () => page.evaluate(() => state.manutencao);

  // ══ 1. O caso de Itaquera: 216 cópias do mesmo copo ════════════════════════════════
  const muitas = []; for (let i = 0; i < 216; i++) muitas.push(copo(1797000000000 + i, '1795521740588'));
  await semear(muitas);
  await abre();
  check('abrir o dia com 216 cópias do mesmo copo mostra 1 linha', (await tela()).length === 1, (await tela()).length);
  await salva();
  check('e salvar grava 1 linha no banco', (await banco()).length === 1, (await banco()).length);
  check('a linha que fica é a de menor id (critério igual em todo aparelho)', String((await banco())[0].id) === '1797000000000', (await banco())[0].id);

  // ══ 2. Dois aparelhos herdaram o mesmo dia, cada um com o seu id ═══════════════════
  await semear([copo(500, 'X')]);
  await abre();
  await page.evaluate(() => { state.manutencao = [Object.assign({}, state.manutencao[0], { id: 499 })]; });   // este aparelho herdou com outro id
  await salva();
  let b = await banco();
  check('o servidor tinha a cópia 500, este aparelho a 499: fica 1 linha, não 2', b.length === 1, b.map(m => m.id));
  check('e é a mesma que o outro aparelho escolheria (menor id)', b.length === 1 && b[0].id === 499, b.map(m => m.id));

  // ══ 3. A cópia mais adiantada fica, e nada feito em outra cópia se perde ═══════════
  await semear([copo(10, 'Y'), copo(11, 'Y', { status: 'Resolvido', confirmado_loja: true }), copo(12, 'Y', { saldo_aplicado: true, saldo_chave: 'copo' })]);
  await abre(); await salva();
  b = await banco();
  check('uma cópia Resolvida pelo app Manutenção vence as pendentes', b.length === 1 && b[0].status === 'Resolvido' && b[0].confirmado_loja === true, b);
  check('o desconto no saldo feito noutra cópia continua marcado (não desconta de novo)', b.length === 1 && b[0].saldo_aplicado === true && b[0].saldo_chave === 'copo', b);
  await semear([copo(20, 'Z'), copo(21, 'Z', { fotoBase64: 'https://x/foto.jpg', fotoName: 'f.jpg' })]);
  await abre(); await salva();
  b = await banco();
  check('a foto tirada numa cópia passa pra linha que fica', b.length === 1 && b[0].fotoBase64 === 'https://x/foto.jpg' && b[0].id === 20, b);

  // ══ 4. Quebras diferentes continuam separadas ══════════════════════════════════════
  await semear([copo(30, null, { qtd: '1' }), copo(31, null, { qtd: '1' }), copo(32, '900', { qtd: '1' }), copo(33, '901', { qtd: '1' })]);
  await abre(); await salva();
  b = await banco();
  check('dois "Copo 1" lançados à parte (sem orig_id) continuam dois', b.filter(m => m.orig_id == null).length === 2, b.map(m => m.id));
  check('cópias de originais DIFERENTES continuam separadas (4 no total)', b.length === 4, b.map(m => m.id));
  check('a lista não muda de ordem quando não há cópia', b.map(m => m.id).join() === '30,31,32,33', b.map(m => m.id));

  // ══ 5. Excluir leva a cópia irmã junto ═════════════════════════════════════════════
  await semear([copo(40, 'W'), copo(41, 'W'), copo(42, null, { descricao: 'Prato' })]);
  await abre();
  const fica = (await tela()).find(m => m.descricao === 'Copo').id;
  await page.evaluate((id) => removeManutencao(id, 'Item duplicado'), fica);
  await salva();
  b = await banco();
  check('excluir o copo apaga as duas cópias no banco', !b.some(m => m.descricao === 'Copo') && b.length === 1, b.map(m => m.id + m.descricao));
  await page.evaluate(() => { window.__srv.manutencao.push({ id: 41, orig_id: 'W', tipo: 'Utensílio / Louça', descricao: 'Copo', qtd: '3', status: 'Pendente' }); });   // outro aparelho regrava a irmã
  await salva();
  b = await banco();
  check('a cópia irmã regravada por outro aparelho não volta', !b.some(m => m.descricao === 'Copo'), b.map(m => m.id + m.descricao));

  // ══ 6. Virada do dia: herda 1 linha de cada item ═══════════════════════════════════
  const herdou = await page.evaluate(async () => {
    window.__srv = null; window.__naoGrava = true;   // dia novo ainda sem linha; o save do dia que sai não conta aqui
    state.data = '2026-12-11';
    state.manutencao = [
      { id: 50, orig_id: 'K', tipo: 'Utensílio / Louça', descricao: 'Copo', qtd: '3', status: 'Pendente' },
      { id: 51, orig_id: 'K', tipo: 'Utensílio / Louça', descricao: 'Copo', qtd: '3', status: 'Pendente' },
      { id: 52, tipo: 'Estrutura', descricao: 'Lâmpada', status: 'Pendente' }];
    state.faltas = [{ id: 60, orig_id: 'F', nome: 'Guardanapo' }, { id: 61, orig_id: 'F', nome: 'Guardanapo' }, { id: 62, nome: 'Copo descartável' }];
    await onDataChange('2026-12-12');
    window.__naoGrava = false;
    return { m: state.manutencao.map(m => m.descricao + '|' + m.orig_id), f: state.faltas.map(f => f.nome + '|' + f.orig_id) };
  });
  check('ao virar o dia, as 2 cópias do copo viram 1 pendência herdada', herdou.m.length === 2 && herdou.m.includes('Copo|K') && herdou.m.includes('Lâmpada|52'), herdou);
  check('as faltas também: 1 de cada, e passam a levar orig_id', herdou.f.length === 2 && herdou.f.includes('Guardanapo|F') && herdou.f.includes('Copo descartável|62'), herdou);

  // ══ 7. Faltas no salvar ════════════════════════════════════════════════════════════
  await page.evaluate(() => { state.data = '2026-12-12'; });
  await semear([], [{ id: 70, orig_id: 'G', nome: 'Limão', quantidade: '' }, { id: 71, orig_id: 'G', nome: 'Limão', quantidade: '2 cx' }]);
  await abre();
  await page.evaluate(() => { state.faltas = [{ id: 72, orig_id: 'G', nome: 'Limão', quantidade: '' }]; });
  await salva();
  const fb = await page.evaluate(() => window.__srv.faltas);
  check('faltas copiadas por dois aparelhos ficam 1', fb.length === 1, fb);
  check('e a quantidade preenchida numa cópia não se perde', fb.length === 1 && fb[0].quantidade === '2 cx', fb);
  await page.evaluate(() => { const id = state.faltas[0].id; removeFalta(id); });
  await salva();
  check('receber (excluir) a falta tira as cópias irmãs do banco', (await page.evaluate(() => window.__srv.faltas)).length === 0, await page.evaluate(() => window.__srv.faltas));

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
