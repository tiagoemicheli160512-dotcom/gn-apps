// App Manutenção com a mesma régua da Home (18/12/2026, `_manutItensAtuais`).
// Antes valia só o Check-list mais novo da loja: no dia gravado vazio (Norte 22 → 0 → 22,
// 06/12) a loja aparecia sem manutenção nenhuma. Agora vale o mais novo QUE TEM ITENS, cada
// item separado, menos o excluído (auditoria) depois do dia dele.
// Contraprova: ARQ_MANUT=public/_base_manut.html (origin/main) falha nos casos de lista vazia.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const MANUT = process.env.ARQ_MANUT ? require('path').resolve(process.env.ARQ_MANUT) : CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };
const M = (descricao, setor, extra) => ({ id: Math.floor(Math.random() * 1e12), descricao, setor, tipo: 'Estrutura', status: 'Pendente', ...(extra || {}) });

// Norte: 18/12 gravado vazio; 17/12 tinha 2 itens (abertos desde 10/12).
// Nova América: 5× "Copo refrigerante" (5 quebras diferentes) + 1 item excluído HOJE que
// continua na lista (outro igual) — exclusão no mesmo dia não tira ninguém.
// São Gonçalo: excluiu tudo em 18/12 e a lista ficou vazia; a mesa foi relançada depois.
const copo = () => M('Copo refrigerante', 'Copa/Bar', { tipo: 'Utensílio / Louça' });
const ROWS = [
  { loja: 'Norte Shopping', data_operacao: '2026-12-18', manutencao: [] },
  { loja: 'Norte Shopping', data_operacao: '2026-12-17', manutencao: [M('Cadeira quebrada', 'Salão'), M('Ar do salão', 'Salão')] },
  { loja: 'Norte Shopping', data_operacao: '2026-12-10', manutencao: [M('Cadeira quebrada', 'Salão'), M('Ar do salão', 'Salão')] },
  { loja: 'Nova América', data_operacao: '2026-12-18', manutencao: [copo(), copo(), copo(), copo(), copo(), M('Pia entupida', 'Cozinha')] },
  { loja: 'Nova América', data_operacao: '2026-12-17', manutencao: [copo(), copo(), M('Pia entupida', 'Cozinha'), M('Pia entupida', 'Cozinha')] },
  { loja: 'São Gonçalo', data_operacao: '2026-12-18', manutencao: [] },
  { loja: 'São Gonçalo', data_operacao: '2026-12-17', manutencao: [M('Mofo no estoque', 'Estoque'), M('Mesa bamba', 'Salão', { criado_em: '2026-12-18T15:00:00Z' }), M('Luz do banheiro', 'Banheiro')] },
];
const EXCL = [
  { loja: 'Nova América', acao: 'EXCLUIR_MANUTENCAO', detalhes: { setor: 'Cozinha', descricao: 'Pia entupida' }, criado_em: '2026-12-18T12:00:00Z' },
  { loja: 'São Gonçalo', acao: 'EXCLUIR_MANUTENCAO', detalhes: { setor: 'Estoque', descricao: 'Mofo no estoque' }, criado_em: '2026-12-18T11:00:00Z' },
  { loja: 'São Gonçalo', acao: 'EXCLUIR_MANUTENCAO', detalhes: { setor: 'Salão', descricao: 'Mesa bamba' }, criado_em: '2026-12-18T12:00:00Z' },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-18T16:00:00');
  const pedidos = [];
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url(); pedidos.push(u);
    let body = [];
    if (/checklist_diario/.test(u)) body = ROWS;
    else if (/gn_chk_auditoria/.test(u)) body = EXCL;
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + MANUT);
    try { await page.waitForFunction(() => { try { return typeof carregarDados === 'function' && typeof S === 'object'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: o app Manutenção não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const r = await page.evaluate(async () => {
    S.usuario = { nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {} };
    await carregarDados();
    const por = {};
    (S.itens || []).forEach(m => { (por[m._loja] = por[m._loja] || []).push(m.descricao + '@' + m._data + '>' + m._dataUltima); });
    Object.values(por).forEach(l => l.sort());
    return { por, sub: document.getElementById('hdr-sub').textContent };
  });
  const n = l => (r.por[l] || []).length;
  check('Norte: dia gravado vazio não zera — os 2 itens de 17/12 continuam', n('Norte Shopping') === 2, r.por['Norte Shopping']);
  check('…com a data de abertura (10/12) e salvando na linha de 17/12 (onde moram)',
    (r.por['Norte Shopping'] || []).every(x => /@2026-12-10>2026-12-17$/.test(x)), r.por['Norte Shopping']);
  check('Nova América: 5 copos iguais são 5 itens, e a pia excluída hoje que segue na lista fica (6)', n('Nova América') === 6, r.por['Nova América']);
  check('São Gonçalo: excluiu e a lista ficou vazia — mofo sai, mesa relançada depois fica, luz fica',
    JSON.stringify((r.por['São Gonçalo'] || []).map(x => x.split('@')[0])) === '["Luz do banheiro","Mesa bamba"]', r.por['São Gonçalo']);
  check('o cabeçalho conta 10 pendentes', /10 pendentes/.test(r.sub), r.sub);
  check('busca as exclusões na auditoria', pedidos.some(u => /gn_chk_auditoria\?acao=eq\.EXCLUIR_MANUTENCAO/.test(u)));
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
