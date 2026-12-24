// São Gonçalo, 24/12/2026: 100 kg e 41,7 kg da mesma nota, confirmados na quinta 24/12. O pedido dos
// 100 estava marcado pra 18/12: a aba Carnes jogou na sexta da semana passada e só somou 41,7.
// A semana é a da CHEGADA (chegou_em, ou o dia da confirmação), no Check-list e no Lojas › Entrega.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); c ? ok++ : falhou++; };
const ent = (id, data, qtd, nota, val, ch) => ({ id, catalogo_id: 'sol', data_entrega: data,
  gn_recebimentos: [{ qtd_recebida: qtd, nota_numero: nota, validado_em: val, chegou_em: ch || null }] });
const CAT = [{ id: 'sol', item_id: 207 }, { id: 'seca', item_id: 209 }, { id: 'pic', item_id: 392 }, { id: 'cam', item_id: 237 }]
  .map(c => ({ ...c, origem_item_id: null, produto: 'ITEM ' + c.id, insumo: 'ITEM ' + c.id, nome: 'ITEM ' + c.id }));
let ENTREGAS = [], NOTAS = {}, CARNES = {}, conflito = 0, gravou = [];

const rotas = ctx => ctx.route('**/rest/v1/**', async r => {
  const u = new URL(r.request().url()), t = u.pathname.split('/rest/v1/')[1], q = u.searchParams, m = r.request().method();
  const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  if (t === 'gn_catalogo') return json(CAT);
  if (t === 'gn_provisoes') {
    const lim = q.getAll('data_entrega'), id = q.get('id');      // obedece ao filtro, como o banco
    return json(ENTREGAS.filter(p => (!id || id === 'eq.' + p.id) && lim.every(f => f.startsWith('eq.') ? p.data_entrega === f.slice(3)
      : f.startsWith('gte.') ? p.data_entrega >= f.slice(4) : p.data_entrega <= f.slice(4))));
  }
  if (t === 'gn_lojas') return json([{ loja: 'SÃO GONÇALO', all_data: { entradasAll: NOTAS } }]);
  if (t === 'checklist_carnes') {
    const s = (q.get('semana_inicio') || '').slice(3);
    if (m === 'GET') return json(CARNES[s] ? [CARNES[s]] : []);
    const corpo = JSON.parse(r.request().postData());
    if (m === 'PATCH') {
      if (conflito-- > 0) { CARNES[s].rev++; CARNES[s].carnes.carne_sol.qui = '77.6'; return json([]); }
      if (q.get('rev') !== 'eq.' + CARNES[s].rev) return json([]);
      CARNES[s] = { ...CARNES[s], ...corpo, rev: CARNES[s].rev + 1 }; gravou.push(s); return json([{ rev: CARNES[s].rev }]);
    }
    CARNES[corpo.semana_inicio] = { ...corpo, rev: 0 }; gravou.push(corpo.semana_inicio); return json([]);
  }
  return json([]);
});
const so = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => /^ent_/.test(k) && v !== '' && v != null));

(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ timezoneId: 'America/Sao_Paulo' });
  await rotas(ctx);
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.stack));
  await p.goto('file://' + CHK, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof _carregarCarnesAutoLojas === 'function');
  const chk = (semana, sol) => p.evaluate(async ([semana, sol]) => {
    state.semanaInicio = stateWeek.semanaInicio = semana; stateWeek.carnes = { carne_sol: sol || {} };
    LOJA = 'São Gonçalo'; _carnesAutoCarregando = false; autoSave = () => {}; _debouncedSaveAll = () => {}; renderCarnes = () => {};
    await _carregarCarnesAutoLojas(false); return stateWeek.carnes;
  }, [semana, sol]).then(c => c.carne_sol);

  const SG = [ent('a', '2026-12-18', 100, '3707594', '2026-12-24T17:31:30Z'), ent('b', '2026-12-21', 41.7, '3707594', '2026-12-24T17:32:00Z')];
  ENTREGAS = SG;
  let c = await chk('2026-12-21', { ent_qui: 41.7, autoEnt_qui: 41.7 });
  check('semana atual: quinta soma os dois (141,7)', JSON.stringify(so(c)) === '{"ent_qui":141.7}', so(c));
  c = await chk('2026-12-14', { ent_sex: 100, autoEnt_sex: 100, qui: '257.3' });
  check('semana passada: os 100 da sexta saem', JSON.stringify(so(c)) === '{}' && c.qui === '257.3', c);
  c = await chk('2026-12-14', { ent_sex: '90', autoEnt_sex: 100 });
  check('número digitado pela loja não é mexido', c.ent_sex === '90', c);

  ENTREGAS = [ent('a', '2026-12-12', 98.2, '3701220', '2026-12-15T19:58:00Z', '2026-12-12')];
  c = await chk('2026-12-07'); const c2 = await chk('2026-12-14');
  check('"chegou antes da contagem": fica na semana passada', so(c).ent_sab === 98.2 && !Object.keys(so(c2)).length, [so(c), so(c2)]);

  ENTREGAS = [ent('a', '2026-11-24', 60, '1', '2026-12-01T15:00:00Z')];
  c = await chk('2026-11-23'); check('confirmação de antes de 08/12 segue a regra antiga (semana fechada não muda)', so(c).ent_ter === 60, so(c));

  ENTREGAS = [ent('a', '2026-12-18', 199.301, '3706846', '2026-12-22T23:08:45Z'), ent('b', '2026-12-21', 199.301, '3706846', '2026-12-22T23:08:58Z')];
  c = await chk('2026-12-21'); check('mesma nota e mesmo peso quebrado em dois pedidos: conta uma vez', so(c).ent_ter === 199.301, so(c));
  ENTREGAS = [ent('a', '2026-12-18', 100, '3706846', '2026-12-22T23:08:45Z'), ent('b', '2026-12-21', 100, '3706846', '2026-12-22T23:08:58Z')];
  c = await chk('2026-12-21'); check('peso redondo igual: conta os dois', so(c).ent_ter === 200, so(c));

  ENTREGAS = [ent('a', '2026-12-12', 72, '270.578', '2026-12-15T12:09:00Z', '2026-12-12')];
  NOTAS = { 'SÃO GONÇALO|2026-12-14': [{ insumo: 'CARNE DE SOL', nf: '270578', dataNF: '2026-12-15', qtd: '72' }] };
  c = await chk('2026-12-14'); check('nota cuja entrega já contou na outra semana não entra de novo', !Object.keys(so(c)).length, so(c));
  ENTREGAS = []; c = await chk('2026-12-14');
  check('nota sem entrega (compra por fora) continua entrando', so(c).ent_ter === 72, so(c)); NOTAS = {};

  ENTREGAS = [ent('a', '2026-12-18', 30, '55555', '2026-12-28T01:30:00Z')];
  c = await chk('2026-12-21'); check('confirmada domingo 22h30 é domingo, não segunda', so(c).ent_dom === 30, so(c));

  // Lojas › Entrega: grava na mesma semana e dia, sem apagar o que o Check-list gravou no meio.
  const l = await ctx.newPage(); l.on('pageerror', e => erros.push(e.stack));
  await l.goto('file://' + LOJAS, { waitUntil: 'domcontentloaded' });
  await l.waitForFunction(() => typeof _lancarCarneEntregaNoChecklist === 'function');
  ENTREGAS = SG; gravou = []; conflito = 1;
  CARNES = { '2026-12-21': { rev: 5, carnes: { carne_sol: { inicial: 135.7 }, picanha: { inicial: 64.2 } } }, '2026-12-14': { rev: 1, carnes: { carne_sol: {} } } };
  await l.evaluate(async () => { loja = 'SÃO GONÇALO'; await _lancarCarneEntregaNoChecklist({ id: 'a', catalogo_id: 'sol', data_entrega: '2026-12-18' }); });
  const g = CARNES['2026-12-21'].carnes;
  check('Lojas: grava 141,7 na quinta desta semana', g.carne_sol.ent_qui === 141.7 && g.carne_sol.autoEnt_qui === 141.7, g);
  check('Lojas: não toca na semana passada', gravou.join() === '2026-12-21' && !Object.keys(so(CARNES['2026-12-14'].carnes.carne_sol)).length, gravou);
  check('Lojas: contagem gravada no meio e outras carnes ficam', g.carne_sol.qui === '77.6' && g.carne_sol.inicial === 135.7 && g.picanha.inicial === 64.2, g);
  CARNES = {}; await l.evaluate(() => _lancarCarneEntregaNoChecklist({ id: 'b', catalogo_id: 'sol', data_entrega: '2026-12-21' }));
  check('Lojas: semana que ainda não existe é criada', CARNES['2026-12-21'] && CARNES['2026-12-21'].semana_fim === '2026-12-27' && CARNES['2026-12-21'].carnes.carne_sol.ent_qui === 141.7, CARNES);
  check('nenhum erro de JavaScript', !erros.length, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
