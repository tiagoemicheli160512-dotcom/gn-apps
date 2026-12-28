// RH › Admissões (28/12/2026): completar o nome no cadastro não cria outra admissão. Banco de mentira com memória; pessoas inventadas.
// Contraprova: ARQ_RH de antes cria uma linha por nome.
const C = require('../_env');
const { chromium } = require('playwright');
const RH = process.env.ARQ_RH || C.pub('gn-rh.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
const f = (nome, ini, ants, o) => ({ nome, setor: 'Salão', tipo: 'CLT / MENSALISTA', inicio_contrato: ini, _nomesAnteriores: ants, dias: Array(7).fill('PRESENTE'), ...o });
const ESCALA = { BANGU: { 51: { funcs: [
  f('LIA TESTE SOUZA', '2026-12-11', ['Lia'], { cadastro_em: '2026-12-12' }),          // completou o nome
  f('JOANA PRADO', '2026-12-15', ['Pedro Alves'], { cadastro_em: '2026-12-15' }),      // escreveram por cima de outra pessoa
  f('MARCOS RIOS', '2026-12-14', ['Mar']),                                             // o RH tinha descartado "Mar" sem identificação
  f('IRENE LOPES', '2026-12-10', ['Yrene']),                                           // grafia corrigida, mesma data
  f('SEM DATA ANTES', '2026-12-09', []),                                               // data preenchida depois
  f('NOVA MESMO', '2026-12-20', []), f('ANTIGO DA CASA', '2024-01-10', ['Antigo']),
] } }, CAXIAS: { 51: { funcs: [f('LIA OUTRA LOJA', '2026-12-11', ['Lia'])] } } };
const inicio = () => [
  { id: '1', loja: 'BANGU', nome: 'Lia', nome_norm: 'lia', inicio_contrato: null, cadastro_em: '2026-12-12', visto_rh_em: '2026-12-13', doc_recebida_em: '2026-12-13', doc_recebida_por: 'RH' },
  { id: '2', loja: 'BANGU', nome: 'Pedro Alves', nome_norm: 'pedroalves', inicio_contrato: '2026-11-01', registro_em: '2026-11-05', visto_rh_em: '2026-11-05', doc_recebida_em: '2026-11-05' },
  { id: '3', loja: 'BANGU', nome: 'Mar', nome_norm: 'mar', inicio_contrato: null, descartado_em: '2026-12-14', descartado_motivo: 'SEM IDENTIFICAÇÃO' },
  { id: '4', loja: 'BANGU', nome: 'Yrene', nome_norm: 'yrene', inicio_contrato: '2026-12-10' },
  { id: '5', loja: 'BANGU', nome: 'Sem data antes', nome_norm: 'semdataantes', inicio_contrato: null },
];
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM }), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await C.fixarRelogio(ctx, '2026-12-28T12:00:00-03:00');
  let adm = inicio(), escritas = 0;
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), u = decodeURIComponent(q.url()), t = (u.match(/v1\/(\w+)/) || [])[1], j = l => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(l) });
    if (t === 'gn_admissoes') {
      if (q.method() === 'PATCH') { escritas++; const id = (u.match(/id=eq\.([^&]*)/) || [])[1]; Object.assign(adm.find(a => a.id === id), JSON.parse(q.postData())); return j([]); }
      if (q.method() === 'POST') { escritas++; JSON.parse(q.postData()).forEach(n => { if (!adm.some(a => a.loja === n.loja && a.nome_norm === n.nome_norm)) adm.push({ id: 'n' + adm.length, ...n }); }); return j([]); }
      return j(adm);
    }
    if (t !== 'gn_comissoes' || q.method() !== 'GET') return j([]);
    const sel = (u.match(/[?&]select=([^&]*)/) || [])[1] || '';
    return j(Object.entries(ESCALA).map(([loja, all]) => { const o = { loja }; sel.split(',').forEach(c => { const m = c.match(/^(\w+):all_data->"(\d+)"/); if (m) o[m[1]] = all[m[2]] || null; }); return o; }));
  });
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
  await p.goto('file://' + RH);
  await p.waitForFunction(() => { try { return typeof carregarAdmissoes === 'function' && S && LOJAS.length > 5; } catch (e) { return false; } }, null, { timeout: 25000 });
  adm = inicio(); escritas = 0;
  const abrir = () => p.evaluate(async () => { await carregarAdmissoes(); renderAdmissoes(); return { nomes: S.admissoes.map(a => a.loja + ':' + a.nome).sort(), tela: document.getElementById('content').innerText }; });
  const r = await abrir(), de = id => adm.find(a => a.id === id);
  check('nome completado: a mesma admissão, com o nome novo', r.nomes.filter(n => /BANGU:LIA/i.test(n)).join() === 'BANGU:LIA TESTE SOUZA', r.nomes);
  check('não perde o que o RH já marcou', de('1').doc_recebida_em === '2026-12-13' && de('1').doc_recebida_por === 'RH' && de('1').nome_norm === 'liatestesouza' && de('1').inicio_contrato === '2026-12-11', de('1'));
  check('grafia corrigida com a mesma data: a mesma admissão', de('4').nome === 'IRENE LOPES' && r.nomes.filter(n => /IRENE|YRENE/i.test(n)).length === 1, r.nomes);
  check('nome escrito por cima de outra pessoa continua sendo admissão nova', r.nomes.includes('BANGU:JOANA PRADO') && de('2').nome === 'Pedro Alves', r.nomes);
  check('descartada sem identificação não esconde a pessoa', r.nomes.includes('BANGU:MARCOS RIOS'), r.nomes);
  check('data de início preenchida depois aparece', de('5').inicio_contrato === '2026-12-09', de('5'));
  check('gente nova entra; antigo da casa não', r.nomes.includes('BANGU:NOVA MESMO') && !r.nomes.some(n => /ANTIGO/.test(n)), r.nomes);
  check('mesmo nome em outra loja não se mistura', r.nomes.includes('CAXIAS:LIA OUTRA LOJA'), r.nomes);
  escritas = 0; const r2 = await abrir();
  check('abrir de novo não grava nem repete nada', escritas === 0 && r2.nomes.join() === r.nomes.join(), [escritas, r2.nomes]);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
