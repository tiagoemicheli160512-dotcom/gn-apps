// Observações das abas do Check-list (obs_abertura / obs_checklist / obs_fechamento) — 17/12/2026.
// As três colunas não existiam em checklist_diario: o update falhava calado e a observação
// nunca ficava no banco (2.755 gravações recusadas por dia). Com a coluna criada ("Criar",
// Tiago), mandar sempre as três faria o aparelho que só está com a tela aberta apagar, a cada
// 30 s, o que o outro aparelho escreveu. Esta suíte cobra:
//   1. o aparelho parado NÃO apaga a observação escrita no outro (nem manda update à toa);
//   2. o que este aparelho escreve sobe, e só a coluna mexida;
//   3. a carga traz a observação do outro aparelho pra tela;
//   4. escrita aqui e ainda não subida não é trocada pela carga, e sobe depois;
//   5. sem retrato (dia nunca carregado), só sobe observação com texto — nunca o vazio;
//   6. coluna ainda inexistente (erro no update): o dia salva e a observação tenta de novo;
//   7. texto que só estava no aparelho (antes da coluna existir) sobe na primeira vez.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-17T15:00:00');
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => { try {
    return typeof saveAll === 'function' && typeof loadSupabaseDay === 'function' && typeof initAllStates === 'function';
  } catch (e) { return false; } }, null, { timeout: 25000 });

  await page.evaluate(() => {
    hideLogin(); LOJA = 'Caxias'; state.data = '2026-12-17';
    usuarioLogado = { id: 1, nome: 'Renata', cargo: 'gerente', loja: 'CAXIAS' };
    showToast = () => {};
    const orig = sb.from.bind(sb);
    window.__updates = []; window.__obsColunaExiste = true;
    sb.from = t => {
      if (t !== 'checklist_diario') return orig(t);
      const leitura = { eq() { return this; },
        single: async () => ({ data: window.__srv ? JSON.parse(JSON.stringify(window.__srv)) : null, error: window.__srv ? null : { message: 'sem linha' } }),
        maybeSingle: async () => ({ data: window.__srv ? JSON.parse(JSON.stringify(window.__srv)) : null, error: null }) };
      return {
        select: () => leitura,
        upsert: async p => { window.__srv = Object.assign({}, window.__srv || {}, JSON.parse(JSON.stringify(p))); return { error: null }; },
        update: p => ({ eq() { return this; }, then(res) {
          window.__updates.push(JSON.parse(JSON.stringify(p)));
          if (!window.__obsColunaExiste) { res({ error: { code: '42703', message: 'column "obs_abertura" does not exist' } }); return; }
          window.__srv = Object.assign({}, window.__srv || {}, p); res({ error: null });
        } }),
      };
    };
  });

  const semear = (obs) => page.evaluate((obs) => {
    window.__srv = Object.assign({ data_operacao: '2026-12-17', loja: 'Caxias', dinheiro_caixa: 0,
      abertura: {}, checklist: {}, fechamento: {}, despesas: [], retiradas: [], entradas_manuais: [], faltas: [],
      faltas_funcionarios: [], supervisao: {}, supervisao_cozinha: {}, auditorias_padrao: {}, banda: {}, vendas: {},
      venda_salao: 0, venda_delivery: 0, repique: 0, iniciado_em: {}, concluido_em: {}, manutencao: [] }, obs || {});
    window.__updates = [];
  }, obs);
  const abre = (comObs) => page.evaluate(async (comObs) => {
    state.checklist = {}; state.abertura = {}; state.fechamento = {}; state.despesas = []; state.iniciadoEm = {}; state.concluidoEm = {};
    initAllStates();
    if (comObs) Object.assign(state, comObs);
    return await loadSupabaseDay('2026-12-17');
  }, comObs || null);
  const salva = () => page.evaluate(async () => { const n = window.__updates.length; const ok = await saveAll({ silencioso: true }); return { ok, novos: window.__updates.slice(n) }; });
  const banco = () => page.evaluate(() => ({ a: window.__srv.obs_abertura, c: window.__srv.obs_checklist, f: window.__srv.obs_fechamento }));
  const tela = () => page.evaluate(() => ({ a: state.obs_abertura, c: state.obs_checklist, f: state.obs_fechamento,
    campoF: (document.getElementById('obs-fechamento') || {}).value }));

  // ══ 1. O aparelho parado não apaga a do outro ═══════════════════════════════════════
  await semear({ obs_abertura: null, obs_checklist: null, obs_fechamento: null });
  check('(controle) o computador da loja carrega o dia', await abre({ obs_abertura: '', obs_checklist: '', obs_fechamento: '' }));
  await page.evaluate(() => { window.__srv.obs_fechamento = 'Freezer 2 pingando'; });   // o celular escreveu
  let r = await salva();
  check('o salvamento do dia funciona', r.ok === true, JSON.stringify(r));
  check('sem mexer nas observações, não manda update delas', r.novos.length === 0, JSON.stringify(r.novos));
  check('a observação escrita no celular continua no banco', (await banco()).f === 'Freezer 2 pingando', JSON.stringify(await banco()));

  // ══ 2. O que este aparelho escreve sobe — só a coluna mexida ═══════════════════════
  await page.evaluate(() => { state.obs_abertura = 'Abriu 10h10, gerente atrasada'; });
  r = await salva();
  check('a observação da Abertura sobe', (await banco()).a === 'Abriu 10h10, gerente atrasada', JSON.stringify(await banco()));
  check('…só a coluna mexida vai no update', r.novos.length === 1 && JSON.stringify(Object.keys(r.novos[0])) === '["obs_abertura"]', JSON.stringify(r.novos));
  check('…e a do Fechamento (do celular) segue lá', (await banco()).f === 'Freezer 2 pingando');
  r = await salva();
  check('salvar de novo sem mudança não repete o update', r.novos.length === 0, JSON.stringify(r.novos));

  // ══ 3. A carga traz a do outro aparelho ═══════════════════════════════════════════
  check('(controle) recarrega', await abre());
  let t = await tela();
  check('a tela passa a ter a observação do celular', t.f === 'Freezer 2 pingando' && t.campoF === 'Freezer 2 pingando', JSON.stringify(t));
  check('…e mantém a da Abertura', t.a === 'Abriu 10h10, gerente atrasada', JSON.stringify(t));

  // ══ 4. Escrita aqui e não subida vence a carga, e sobe depois ══════════════════════
  await page.evaluate(() => { state.obs_checklist = 'Faltou gelo'; window.__srv.obs_checklist = 'texto antigo do celular'; });
  check('(controle) recarrega com a edição local pendente', await abre());
  t = await tela();
  check('a observação escrita aqui não é trocada pela do servidor', t.c === 'Faltou gelo', JSON.stringify(t));
  r = await salva();
  check('…e sobe no salvamento seguinte', (await banco()).c === 'Faltou gelo' && r.novos.length === 1, JSON.stringify({ b: await banco(), n: r.novos }));

  // ══ 5. Sem retrato: nunca sobe o vazio ═════════════════════════════════════════════
  await page.evaluate(() => { _chkObsBase = null; state.obs_abertura = ''; state.obs_checklist = ''; state.obs_fechamento = ''; });
  r = await salva();
  check('sem retrato e sem texto: nenhum update (não apaga o banco)', r.novos.length === 0 && (await banco()).f === 'Freezer 2 pingando', JSON.stringify(r.novos));

  // ══ 6. Coluna ainda inexistente ════════════════════════════════════════════════════
  await semear({});
  check('(controle) carrega dia sem as colunas', await abre({ obs_abertura: '', obs_checklist: '', obs_fechamento: '' }));
  await page.evaluate(() => { window.__obsColunaExiste = false; state.obs_fechamento = 'Lâmpada queimada'; });
  r = await salva();
  check('sem a coluna, o dia salva mesmo assim', r.ok === true, JSON.stringify(r));
  await page.evaluate(() => { window.__obsColunaExiste = true; });
  r = await salva();
  check('…e a observação tenta de novo e sobe quando a coluna existe', (await banco()).f === 'Lâmpada queimada' && r.novos.length === 1, JSON.stringify({ b: await banco(), n: r.novos }));

  // ══ 7. Texto que só estava no aparelho sobe na primeira vez ════════════════════════
  await semear({ obs_abertura: null, obs_checklist: null, obs_fechamento: null });
  await page.evaluate(() => { _chkObsBase = null; });
  check('(controle) abre com texto guardado só no aparelho', await abre({ obs_abertura: 'Câmera fria 8 graus', obs_checklist: '', obs_fechamento: '' }));
  t = await tela();
  check('o texto guardado no aparelho não some na abertura', t.a === 'Câmera fria 8 graus', JSON.stringify(t));
  r = await salva();
  check('…e sobe no primeiro salvamento', (await banco()).a === 'Câmera fria 8 graus', JSON.stringify(await banco()));

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
