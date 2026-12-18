// "São Gonçalo disse que só tem 5 manutenções em aberto, o app marca 11" (18/12/2026).
// Medido: o Check-list de 18/12 tinha 4 itens; os outros 7 tinham sido EXCLUÍDOS (✕) ou
// reescritos — nunca marcados "Resolvido" — e a Home seguia contando o último status
// gravado ("Pendente") por 30 dias, e como "parado há mais de 5 dias".
// Regra nova (_manutPendentesDaLoja): sai da conta o item que
//  1. não está num Check-list POSTERIOR com itens (lista vazia não prova nada: Norte 22→0→22);
//  2. ou foi excluído (auditoria EXCLUIR_MANUTENCAO) no dia da última aparição ou depois, e
//     não foi lançado de novo depois da exclusão (criado_em).
// Contraprova: ARQ_HOME=public/_base_home.html (origin/main) dá 7 nos cards.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME ? require('path').resolve(process.env.ARQ_HOME) : CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

const dias = (de, ate) => { const r = []; for (let d = new Date(ate + 'T12:00:00Z'); d >= new Date(de + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1)) r.push(d.toISOString().slice(0, 10)); return r; };
const M = (descricao, setor, extra) => ({ descricao, setor, tipo: 'Estrutura', status: 'Pendente', ...(extra || {}) });
const linhas = {};
const por = (d, m) => { (linhas[d] = linhas[d] || []).push(m); };
const vazio = d => { linhas[d] = linhas[d] || []; };
// Na lista de hoje (18/12), abertos em 18/11: continuam contando.
dias('2026-11-18', '2026-12-18').forEach(d => { if (d !== '2026-12-10' && d !== '2026-12-11') { por(d, M('Piso da cozinha quebrado', 'Cozinha')); por(d, M('Buraco no exaustor', 'Estoque')); } });
// Excluído em 17/12 (estava até 16/12): sai pela regra 1 (17 e 18 têm itens e não ele).
dias('2026-11-18', '2026-12-16').forEach(d => { if (d !== '2026-12-10' && d !== '2026-12-11') por(d, M('Mofo nas paredes do estoque', 'Estoque')); });
// Texto reescrito em 22/11 (sem excluir): a versão velha sai pela regra 1.
dias('2026-11-18', '2026-11-21').forEach(d => por(d, M('Copo de suco grande', 'Salão')));
// 10 e 11/12: a loja excluiu tudo e a lista ficou vazia; no 12 relançou só piso + exaustor.
vazio('2026-12-10'); vazio('2026-12-11');
const CHK = Object.keys(linhas).sort().reverse().map(d => ({ data_operacao: d, manutencao: linhas[d] }));
const EXCL = [{ loja: 'São Gonçalo', setor: 'Estoque', descricao: 'Mofo nas paredes do estoque', em: '2026-12-17T14:29:23Z' }];

// Loja que excluiu TUDO e ficou com a lista vazia até hoje: só a auditoria resolve.
const CHK_TUDO = [
  { data_operacao: '2026-12-18', manutencao: [] }, { data_operacao: '2026-12-17', manutencao: [] },
  ...dias('2026-12-01', '2026-12-16').map(d => ({ data_operacao: d, manutencao: [M('Lâmpada queimada', 'Salão', { criado_em: '2026-12-01T12:00:00Z' }), M('Porta do freezer', 'Cozinha')] })),
];
const EXCL_TUDO = [{ setor: 'Salão', descricao: 'Lâmpada queimada', em: '2026-12-17T11:00:00Z' }];
// Lista vazia por engano num dia (Norte 22 → 0 → 22): não zera ninguém.
const CHK_BURACO = [
  ...dias('2026-12-07', '2026-12-18').map(d => ({ data_operacao: d, manutencao: [M('Cadeira quebrada', 'Salão')] })),
  { data_operacao: '2026-12-06', manutencao: [] },
  ...dias('2026-11-20', '2026-12-05').map(d => ({ data_operacao: d, manutencao: [M('Cadeira quebrada', 'Salão')] })),
].sort((a, b) => b.data_operacao.localeCompare(a.data_operacao));
// Excluído e relançado DEPOIS da exclusão, mesmo texto: continua contando.
const CHK_RELANC = dias('2026-11-20', '2026-12-18').map(d => ({ data_operacao: d, manutencao: [M('Vazamento na pia', 'Cozinha', { criado_em: d >= '2026-12-12' ? '2026-12-12T15:00:00Z' : '2026-11-20T12:00:00Z' })] }));
const EXCL_RELANC = [{ setor: 'Cozinha', descricao: 'Vazamento na pia', em: '2026-12-12T14:00:00Z' }];
// Nova América 18/12: 5× "Copo refrigerante" (quebras diferentes) são 5 itens, não 1; e excluir
// um deles hoje não tira os outros que seguem na lista de hoje.
const copo = d => M('Copo refrigerante', 'Copa/Bar', { tipo: 'Utensílio / Louça' });
const CHK_DUP = [
  { data_operacao: '2026-12-18', manutencao: [copo(), copo(), copo(), copo(), copo()] },
  { data_operacao: '2026-12-10', manutencao: [copo(), copo(), copo(), copo(), copo(), copo()] },
];
const EXCL_DUP = [{ setor: 'Copa/Bar', descricao: 'Copo refrigerante', em: '2026-12-18T13:00:00Z' }];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-18T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'masterLoja'], ['_renderPraHojeHome', '_renderPendenciasLojaHome', '_manutParadasDaLoja']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const r = await page.evaluate(async ({ CHK, EXCL }) => {
    const sess = { id: 1, nome: 'Mateus', cargo: 'gerente', loja: 'SÃO GONÇALO', permissoes: {} };
    session = sess; masterLoja = null;
    const urls = [];
    window.gnFetchJson = async (u, h, c, fb) => {
      urls.push(c + ' ' + u);
      if (c === 'praHoje:manut' || c === 'pendLoja:chk') return CHK;
      if (c === 'manut:excl') return EXCL.map(x => ({ loja: x.loja, detalhes: { setor: x.setor, descricao: x.descricao }, criado_em: x.em }));
      if (c === 'praHoje:lojas' || c === 'pendLoja:lojas') return [{ all_data: {} }];
      return fb;
    };
    await _renderPraHojeHome(true, sess, false);
    await _renderPendenciasLojaHome(true, sess, false);
    await new Promise(r => setTimeout(r, 80));
    const t = id => document.getElementById(id).textContent.replace(/\s+/g, ' ');
    const n = txt => { const m = txt.match(/(\d+) manuten\S+ parada/); return m ? +m[1] : 0; };
    return { praHoje: n(t('pra-hoje-card')), pend: n(t('pendencias-loja-home-card')), praTxt: t('pra-hoje-card'),
      excl: urls.filter(x => /^manut:excl/.test(x)) };
  }, { CHK, EXCL });
  check('São Gonçalo: "Pra fazer hoje" e "Pendências" dão 2 paradas (piso e exaustor), não 4', r.praHoje === 2 && r.pend === 2, r);
  check('…e o mofo excluído e o copo reescrito não aparecem', !/Mofo|Copo/i.test(r.praTxt), r.praTxt);
  check('a Home busca as exclusões da loja (chave do Check-list) na auditoria',
    r.excl.length >= 2 && r.excl.every(u => /acao=eq\.EXCLUIR_MANUTENCAO/.test(u) && /loja=eq\.S%C3%A3o%20Gon%C3%A7alo/.test(u)), r.excl);

  const puro = await page.evaluate(({ CHK_TUDO, EXCL_TUDO, CHK_BURACO, CHK_RELANC, EXCL_RELANC, CHK_DUP, EXCL_DUP }) => {
    const nomes = l => l.map(m => m.descricao).sort();
    return {
      tudoSemAud: nomes(_manutPendentesDaLoja(CHK_TUDO, {}, '2026-12-18')),
      tudoComAud: nomes(_manutPendentesDaLoja(CHK_TUDO, {}, '2026-12-18', EXCL_TUDO)),
      buraco: _manutPendentesDaLoja(CHK_BURACO, {}, '2026-12-18').map(m => m.descricao + '@' + m._data),
      relanc: nomes(_manutPendentesDaLoja(CHK_RELANC, {}, '2026-12-18', EXCL_RELANC)),
      dup: _manutPendentesDaLoja(CHK_DUP, {}, '2026-12-18', EXCL_DUP).map(m => m._data),
    };
  }, { CHK_TUDO, EXCL_TUDO, CHK_BURACO, CHK_RELANC, EXCL_RELANC, CHK_DUP, EXCL_DUP });
  check('lista vazia sem exclusão registrada não zera nada (os 2 itens continuam)', puro.tudoSemAud.length === 2, puro.tudoSemAud);
  check('lista vazia + exclusão na auditoria: o excluído sai, o outro fica', JSON.stringify(puro.tudoComAud) === '["Porta do freezer"]', puro.tudoComAud);
  check('dia com lista vazia no meio (Norte 22→0→22): o item segue, com a data de abertura original', JSON.stringify(puro.buraco) === '["Cadeira quebrada@2026-11-20"]', puro.buraco);
  check('excluído e lançado de novo depois (criado_em depois da exclusão): continua contando', JSON.stringify(puro.relanc) === '["Vazamento na pia"]', puro.relanc);

  check('5 copos iguais na lista de hoje = 5 itens (abertos desde 10/12), mesmo com um excluído hoje',
    puro.dup.length === 5 && puro.dup.every(d => d === '2026-12-10'), puro.dup);

  // Painel (rede): a mesma régua, com as exclusões por loja.
  const rede = await page.evaluate(({ CHK, EXCL }) => {
    const rows = CHK.map(r => ({ ...r, loja: 'São Gonçalo' }));
    const a = _manutRedeResumo(rows, [], '2026-12-18', EXCL), b = _manutRedeResumo(rows, [], '2026-12-18');
    return { com: a.porLoja['SÃO GONÇALO'], sem: b.porLoja['SÃO GONÇALO'], par: a.paradaPorLoja['SÃO GONÇALO'] };
  }, { CHK, EXCL });
  check('Painel (_manutRedeResumo): São Gonçalo com 2 pendentes, 2 paradas', rede.com === 2 && rede.par === 2 && rede.sem === 2, rede);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
