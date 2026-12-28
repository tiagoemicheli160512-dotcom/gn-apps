// RH: varredura de 25/12/2026. Boleto parcelado contava o valor cheio em cada parcela; o banco de horas somava
// períodos já encerrados; o Dossiê contava presença de semana que ainda não chegou; as abas baixavam a Escala inteira.
// O banco de mentira só devolve o que a consulta pediu. Lojas reais, pessoas e valores inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const RH = process.env.ARQ_RH || C.pub('gn-rh.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const P = 'PRESENTE', sem = (nomes, dias) => ({ brutos: [100, 0, 0, 0, 0, 0, 0], funcs: nomes.map(n => ({ nome: n, setor: 'Salão', dias: dias || Array(7).fill(P), ...(n === 'Nova Pessoa' ? { cadastro_em: '2026-12-22' } : {}) })) });
const EQ = ['João Teste', 'Maria Teste'];
const ESCALA = {
  BANGU: { 40: sem([...EQ, 'Saiu Um', 'Saiu Dois', 'Saiu Três']), 49: sem(EQ, ['FALTA', P, P, P, P, P, P]), 50: sem([...EQ, 'Nova Pessoa']), 51: sem(EQ), 102: sem(EQ), folgas_conf: { 51: {} }, ferias_geral: [{ nome: 'Maria Teste', inicio: '2027-01-11', fim: '2027-02-09' }] },
  'CAMPO_GRANDE': { 45: sem(['Antiga Um']) }, MAGLIA: {}, CAXIAS: { 50: sem(['Carla Teste']) },
};
const nota = (nf, vencimentos, valor) => ({ fornecedor: 'Fornecedor X', nf, dataNF: '2026-12-10', vencimentos, qtd: 1, custoUnit: valor });
const LOJAS_BD = { BANGU: {
  entradasAll: { 'BANGU|2026-12-07': [nota('111', ['2026-12-28', '2027-01-04', '2027-01-11'], 900), nota('222', ['2026-12-24'], 50), nota('333', ['2026-12-24'], 10)], 'CAXIAS|2026-12-07': [nota('999', ['2026-12-28'], 7777)] },
  avariasAll: { BANGU: [{ id: 'a1', status: 'pendente', insumo: 'COCA', qtd: 1, unidade: 'UN', ts: '2026-12-20T10:00:00' }, { id: 'a2', status: 'loja_confirmou', insumo: 'QUEIJO', qtd: 0.35, unidade: 'KG', custoUnit: 40, valorTotal: 14, ts: '2026-12-20T10:00:00' }] } } };
const h = (nome, horas) => ({ nome, horas });
const BH = [
  { mes: 'CONFIG', registros: { periodo_inicio: '2026-03-26', salariosSetor: { 'Salão': 2200 } } },
  { mes: '2026-03', registros: [h('João Teste', 100)] }, { mes: '2026-08', registros: [h('JOAO TESTE', 20), h('Maria Teste', -5)] },
  { mes: '2026-10', registros: [h('joao teste', 4)] }, { mes: '2026-11', registros: [h('João Teste', 2), h('Maria Teste', -3)] },
];
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const abrir = async quando => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, quando);
    const lidas = [], criadas = [];
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), t = (u.match(/v1\/(\w+)/) || [])[1];
      const j = l => r.fulfill({ status: 200, contentType: /pgrst\.object/.test(q.headers().accept || '') ? 'application/vnd.pgrst.object+json' : 'application/json', body: JSON.stringify(/pgrst\.object/.test(q.headers().accept || '') ? l[0] || null : l) });
      if (q.method() !== 'GET') { if (t === 'gn_admissoes') criadas.push(...JSON.parse(q.postData())); return j([]); }
      const sel = (u.match(/[?&]select=([^&]*)/) || [])[1] || '*', eq = (u.match(/loja=eq\.([^&]*)/) || [])[1];
      if (t === 'gn_banco_horas') return j(eq === 'Bangu' ? BH : []);
      const base = t === 'gn_comissoes' ? ESCALA : t === 'gn_lojas' ? LOJAS_BD : null;
      if (!base) return j([]);
      lidas.push([t, sel, /[?&]loja=eq\./.test(r.request().url())]);
      return j(Object.entries(base).filter(([k]) => !eq || k === eq).map(([loja, all]) => {
        const o = {};
        sel.split(',').forEach(c => {
          if (c === 'loja') { o.loja = loja; return; } if (c === 'all_data') { o.all_data = all; return; }
          const m = c.match(/^(\w+):all_data->(.+)$/); if (!m) return;
          // sem aspas, número é posição de lista: o banco de verdade devolve null
          o[m[1]] = m[2].split('->').reduce((v, k) => v == null || /^\d+$/.test(k) ? null : v[k.replace(/"/g, '')], all) ?? null;
        });
        return o;
      }));
    });
    const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    await p.goto('file://' + RH);
    await p.waitForFunction(() => { try { return typeof carregarFinanceiro === 'function' && S && LOJAS.length > 5; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.evaluate(() => { const l = LOJAS.find(x => x.userKey === 'CAMPO GRANDE'); if (l) l.inativa = true; });
    return { ctx, p, erros, lidas, criadas };
  };
  const { p, erros, lidas, criadas, ctx } = await abrir('2026-12-24T22:30:00-03:00');
  const tela = () => p.evaluate(() => document.getElementById('content').innerText.replace(/\s+/g, ' '));
  const vai = async (carregar, render, antes) => { await p.evaluate(async ([c, r, a]) => { if (a) (0, eval)(a); await (0, eval)(c)(); (0, eval)(r)(); }, [carregar, render, antes]); return tela(); };

  // Boletos
  let t = await vai('carregarVencimentos', 'renderVencimentos');
  const itens = await p.evaluate(() => S.vencimentosData.map(i => [i.nf, i.vencimento, Math.round(i.total * 100) / 100]));
  check('nota de R$ 900 em 3 vezes: R$ 300 em cada data', itens.filter(i => i[0] === '111').every(i => i[2] === 300) && itens.filter(i => i[0] === '111').length === 3, itens);
  check('nota de uma vez só: valor cheio', itens.find(i => i[0] === '222')[2] === 50);
  check('o total de hoje em diante conta cada nota uma vez só (900 + 50 + 10)', /R\$ 960,00 ?De hoje em diante/i.test(t), t.slice(0, 500));
  check('diz qual parcela é', /parcela 1 de 3/.test(t) && /parcela 3 de 3/.test(t));
  check('às 22h30 "hoje" ainda é hoje: o de 24/12 é do dia, não vencido', /Vence hoje · 2/i.test(t) && !/Já venceram/.test(t), t.slice(0, 600));

  // Banco de horas
  t = await vai('carregarRH', 'renderRH', "S.rhLoja=LOJAS.find(l=>l.comKey==='BANGU')");
  const linhas = () => p.evaluate(() => [...document.querySelectorAll('.rh-table')][0] && [...[...document.querySelectorAll('.rh-table')][0].querySelectorAll('tbody tr')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));
  let l = await linhas();
  check('uma linha por pessoa, com grafias diferentes juntas', l.filter(x => /jo[aã]o/i.test(x)).length === 1, l);
  check('João soma só o período atual (4 + 2 = 6h)', l.some(x => /^João Teste.*\+6\.0h/.test(x)), l);
  check('João: 6h × R$ 10 × 1,5 = R$ 90; Maria: 3h = R$ 30', /Total extras \(a pagar\) R\$ 90,00.*negativos \(já pagos\) R\$ 30,00/.test(t), t.match(/PERÍODO.{0,220}/));
  await p.evaluate(() => window.rhBhVer && rhBhVer('2026-03-26')); t = await tela(); l = await linhas();
  check('período encerrado continua a um toque: João 20h, Maria −5h', l.some(x => /João.*\+20\.0h/.test(x)) && l.some(x => /Maria.*-5\.0h/.test(x)), l);
  await p.evaluate(() => window.rhBhVer && rhBhVer('antes')); l = await linhas();
  check('meses de antes do 1º período ficam separados (100h)', l.some(x => /João.*\+100\.0h/.test(x)), l);
  const rel = await p.evaluate(() => _bhRelatorioTexto(false, { meses: ['2026-10', '2026-11'], label: 'Out–Nov' }).msg);
  check('relatório por mês também junta as grafias', (rel.match(/Jo[aã]o|joao/gi) || []).length === 1 && /Total: \+6\.0h/.test(rel), rel);
  const cic = await p.evaluate(() => typeof _rhBhCiclos === 'undefined' ? [[], [], [[]]] : [_rhBhCiclos('2026-06-26', '2026-12-25'), _rhBhCiclos('2026-06-26', '2026-12-26'), _rhBhCiclos('2026-01-01', '2026-03-01')].map(c => c.map(x => [x.inicio, x.fim, x.meses[0], x.meses.length, x.atual])));
  check('período vira no dia seguinte ao fim (25/12 → 26/12)', JSON.stringify(cic.slice(0, 2)) === JSON.stringify([[['2026-06-26', '2026-12-25', '2026-07', 6, true]], [['2026-06-26', '2026-12-25', '2026-07', 6, false], ['2026-12-26', '2027-06-25', '2027-01', 6, true]]]), cic);
  check('período que começa no dia 1: Jan a Jun', JSON.stringify(cic[2][0]) === '["2026-01-01","2026-06-30","2026-01",6,true]', cic[2]);

  // Dossiê
  t = await vai('carregarDossie', 'renderDossie', "S.dossLoja=LOJAS.find(l=>l.comKey==='BANGU');S.dossPeriodo='historico'");
  const e = await p.evaluate(() => _buildDossEmployees());
  check('presença só até hoje: 7 + 6 + 4 (quinta) = 17', e['João Teste'].presencas === 17 && e['João Teste'].faltas === 1, e['João Teste']);
  check('saldo do Dossiê é o do período atual', await p.evaluate(() => _dossBHSaldo('João Teste')) === 6);

  // Semana de apoio
  check('sem a semana pedida, vale a mais nova antes dela, não a de mais gente', await p.evaluate(() => getWDComFallback(S.dossComData, 60).funcs.length) === 2);

  // Listas sem loja que não opera
  t = await vai('carregarOperacoes', 'renderOperacoes', "S.opData=null;S.opMode='dia'");
  check('Operações: Bangu aparece; Campo Grande e Maglia, sem movimento, não', /Bangu/.test(t) && !/Campo Grande|Maglia/.test(t), t.slice(0, 600));
  await p.evaluate(async () => { S.opMode = 'sem'; S.opData = new Date(2026, 10, 18, 12); await carregarOperacoes(); renderOperacoes(); });
  check('…mas na semana em que Campo Grande trabalhou ela aparece', /Campo Grande/.test(await tela()));
  t = await vai('carregarComparativo', 'renderComparativo', 'S.compSemana=null');
  check('Comparativo não cobra foto de Campo Grande nem da Maglia', /10 ?SEM FOTO/i.test(t) && !/Maglia|Campo Grande/.test(t), t);
  check('Comparativo lê o repique da semana', await p.evaluate(() => S.compComissoes.BANGU['50'].brutos[0]) === 100);

  // Avarias, admissões e férias
  t = await vai('carregarAvarias', 'renderAvarias');
  check('quantidade se lê "1" e "0,35", não "1.000"', /Qtd: 1 UN/.test(t) && /Qtd: 0,35 KG/.test(t) && !/1\.000/.test(t), t);
  check('sem valor ainda: diz quando sai, em vez de R$ 0,00', /O valor sai quando a loja confirmar/.test(t) && !/R\$ 0,00/.test(t));
  await p.evaluate(() => carregarAdmissoes());
  check('admissão nova é achada na semana vigente, mesmo com 2027 planejado', criadas.some(a => a.nome === 'Nova Pessoa'), criadas);
  t = await p.evaluate(() => { S.admissoes = [1, 2].map(i => ({ id: i, loja: 'BANGU', nome: 'P' + i })); renderAdmissoes(); return document.getElementById('content').innerText; });
  check('"2 admissões novas"', /2 admissões novas pra conferir/.test(t), t.slice(0, 120));
  t = await vai('carregarFerias', 'renderFerias');
  check('Férias continuam aparecendo', /Maria Teste/i.test(t));

  // Peso
  const inteiras = lidas.filter(x => /(^|,)all_data(,|$)/.test(x[1]) && !x[2]);   // sem loja=eq. = todas as lojas
  check('nenhuma dessas abas baixa a linha inteira de todas as lojas', inteiras.length === 0, inteiras);
  check('sem erro de JavaScript', erros.length === 0, erros);
  await ctx.close();

  // Dia seguinte
  const d = await abrir('2026-12-25T10:00:00-03:00');
  t = await d.p.evaluate(async () => { await carregarVencimentos(); renderVencimentos(); return document.getElementById('content').innerText.replace(/\s+/g, ' '); });
  check('o que venceu fica recolhido, com total e sem ser chamado de "a pagar"', /Já venceram: 2 · R\$ 60,00/.test(t) && !/A pagar agora/i.test(t) && !/NF 222/.test(t), t);
  await d.p.evaluate(() => document.querySelector('#venc-passados button')?.click());
  check('um toque mostra os vencidos', /NF 222/.test(await d.p.locator('#content').textContent()));
  await d.p.evaluate(async () => { S.rhLoja = LOJAS.find(l => l.comKey === 'BANGU'); await carregarRH(); S.bhConfig.periodo_inicio = '2026-06-25'; renderRH(); });
  check('período que acabou de fechar é avisado na tela', /encerrou em 24\/12\/26/.test(await d.p.evaluate(() => (document.getElementById('bh-periodos') || {}).textContent || '')));
  check('sem erro de JavaScript no dia seguinte', d.erros.length === 0, d.erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
