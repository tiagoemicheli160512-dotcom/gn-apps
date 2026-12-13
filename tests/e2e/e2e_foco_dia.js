// 🎯 Foco de hoje (12/12/2026) — "Quero dar dicas diárias de onde agir na loja, onde está o
// maior problema, e ter umas aulas de como melhorar." Fase 1: três assuntos (mesas sem 10%,
// cancelamentos, venda contra a rede), seis aulas, card na Home da loja.
//
// O que este teste mede:
//   1. a REGRA (gn-foco-dia.js), com cenários montados: cada assunto é escolhido quando a loja
//      está mesmo longe da rede, e só aí; um lançamento sozinho não decide a semana; semana
//      incompleta não vira dica; o mesmo assunto não fica mais de 3 dias seguidos se não piorou;
//   2. o CARD na Home: quem vê (gerente/sub, mestre na loja; mestre/supervisor em "Todas as
//      lojas" vê uma linha por loja), quem não vê (outros cargos, Maglia, cards desligados), e
//      que nome de garçom vindo do banco não vira HTML;
//   3. a AULA: abre, anda até a pergunta e responde.
//
// Contraprova: no origin/main não existe gn-foco-dia.js nem _renderFocoDiaHome — a suíte para
// em "a Home carregou com o Foco de hoje".
//
// A parte 1 roda também sem navegador: FOCO_SO_LOGICA=1 node tests/e2e/e2e_foco_dia.js
const CAMINHOS = require('../_env');
const path = require('path');

let ok = 0, falhou = 0;
const check = (n, c, extra) => {
  console.log((c ? 'OK: ' : 'FALHOU: ') + n);
  if (!c && extra) console.log('      ' + extra);
  c ? ok++ : falhou++;
};

// Gera os dados de um cenário: venda e um fechamento por dia por loja, nos 40 dias antes de
// hoje. `ajuste[loja]` muda o que aquela loja tem na SEMANA PASSADA (segunda a domingo, a que
// o foco olha). `semVenda: n` tira os n últimos dias dela (domingo, sábado…); `grande` cai na
// sexta dela.
function GERAR(F, lojas, hoje, ajuste) {
  const fatRows = [], fechRows = [];
  const j = F.janela(hoje);
  for (let i = 40; i >= 1; i--) {
    const d = F.somaDias(hoje, -i);
    const ultimaSemana = d >= j.de && d <= j.ate;
    const doFim = ultimaSemana ? Math.round((new Date(j.ate) - new Date(d)) / 864e5) : -1; // 0 = domingo
    lojas.forEach(k => {
      const a = (ajuste && ajuste[k]) || {};
      if (ultimaSemana && a.semVenda && doFim < a.semVenda) return;
      const base = 10000 * (ultimaSemana ? (a.cresc != null ? a.cresc : 1.3) : 1);
      fatRows.push({ loja: k, data_operacao: d, venda_salao: base, venda_delivery: 0 });
      const s10 = ultimaSemana && a.s10 != null ? a.s10 : 0.03;
      const notas = [{ valor: base * s10 * 0.6, garcom: (ultimaSemana && a.garcom) || 'Ana' },
                     { valor: base * s10 * 0.4, garcom: 'Bia' }];
      const canc = ultimaSemana && a.canc != null ? a.canc : 0.01;
      const cancels = [{ valor: base * canc, motivo_categoria: (ultimaSemana && a.cat) || 'Cliente desistiu' }];
      if (ultimaSemana && a.grande && doFim === 2) cancels.push({ valor: a.grande, motivo_categoria: 'Outro' });
      fechRows.push({ loja: k, data: d, status: 'FECHADO', gn_caixa_gorjeta: notas, gn_caixa_cancelamento: cancels });
    });
  }
  return { fatRows, fechRows, metas: lojas.map(k => ({ loja: k, meta_mensal: 400000 })) };
}

// Parte 1 — a regra. Devolve [[nome, passou, extra], …]. Roda no navegador e no node.
function CENARIOS(F, lojas, hoje, GERAR) {
  const out = [];
  const t = (n, c, x) => out.push([n, !!c, x || '']);
  const opts = { hoje, lojas, norm: s => String(s || '').toUpperCase() };
  const A = lojas[0], B = lojas[1];

  const igual = GERAR(F, lojas, hoje, {});
  const eIgual = F.escolher(igual, opts, A);
  t('todas iguais à rede: nenhum assunto pesa e o card diz que a semana está dentro da rede',
    eIgual.tema === 'ok' && F.texto(eIgual).titulo === 'Semana dentro da rede', eIgual.tema);

  const s10 = GERAR(F, lojas, hoje, { [A]: { s10: 0.08, garcom: 'Carlos' } });
  const eS10 = F.escolher(s10, opts, A), tS10 = F.texto(eS10);
  t('8% sem 10% contra 3% da rede: o foco é Mesas sem 10%', eS10.tema === 's10', eS10.tema);
  t('o texto traz o % da loja e o da rede', /8,0% das vendas de salão/.test(tS10.linhas[0]) && /rede ficou em 3,0%/.test(tS10.linhas[0]), tS10.linhas[0]);
  // Semana de 7 × R$ 13.000 = R$ 91.000 de salão; 8% sem 10% = R$ 7.280 de notas; 10% disso.
  t('e quanto a equipe deixou de receber (10% de R$ 7.280 = R$ 728)', /R\$ 728\b/.test(tS10.linhas[1]), tS10.linhas[1]);
  t('com quem mais teve (60% do valor) e a conversa em particular', tS10.linhas.some(x => /Carlos teve 7/.test(x)) && /em particular/.test(tS10.acao), tS10.linhas.join(' | '));
  t('e a aula dos 10%', tS10.aula === 'dez');
  t('as outras lojas seguem sem foco', F.escolher(s10, opts, B).tema === 'ok');
  const s10leve = GERAR(F, lojas, hoje, { [A]: { s10: 0.035 } });
  t('3,5% contra 3% (só 17% acima) ainda não vira foco', F.escolher(s10leve, opts, A).tema === 'ok');

  const canc = GERAR(F, lojas, hoje, { [A]: { canc: 0.03, cat: 'Produto em falta' } });
  const eC = F.escolher(canc, opts, A), tC = F.texto(eC);
  t('3% cancelado contra 1% da rede: o foco é Cancelamentos', eC.tema === 'cancel', eC.tema);
  t('com o motivo que mais apareceu', /Produto em falta \(7 casos/.test(tC.linhas.join(' ')), tC.linhas.join(' | '));
  t('e a ação do motivo: conferir a falta antes de abrir', /em falta/.test(tC.acao) && tC.aula === 'pedido', tC.acao);
  const cancDes = GERAR(F, lojas, hoje, { [A]: { canc: 0.03, cat: 'Cliente desistiu' } });
  const tD = F.texto(F.escolher(cancDes, opts, A));
  t('"Cliente desistiu" leva à aula de tempo de espera', tD.aula === 'espera' && /tempo dos pratos/.test(tD.acao), tD.acao);

  // Um cancelamento sozinho de R$ 20 mil numa semana de ~R$ 91 mil (o caso da Guarulhos, 12/12).
  const grande = GERAR(F, lojas, hoje, { [A]: { grande: 20000 } });
  const eG = F.escolher(grande, opts, A), tG = F.texto(Object.assign({}, eG, { tema: 'cancel' }));
  t('um lançamento sozinho não decide o foco da semana', eG.tema === 'ok', eG.tema + ' ' + JSON.stringify(eG.l && eG.l.pesos));
  t('mas o card mostra o caso à parte, para conferir', /Um cancelamento sozinho, de R\$ 20\.000 \(Outro\)/.test(tG.linhas.join(' ')), tG.linhas.join(' | '));

  const venda = GERAR(F, lojas, hoje, { [A]: { cresc: 0.95 } });
  const eV = F.escolher(venda, opts, A), tV = F.texto(eV);
  t('loja que caiu 5% com a rede subindo 30%: o foco é a venda', eV.tema === 'venda', eV.tema);
  t('o texto compara com a rede, não com o mês passado', /−5,0%/.test(tV.linhas[0]) && /rede ficou em \+/.test(tV.linhas[1]), tV.linhas.join(' | '));
  t('e traz o ritmo da meta', tV.linhas.some(x => /ritmo da meta/.test(x)), tV.linhas.join(' | '));
  const vendaPouco = GERAR(F, lojas, hoje, { [A]: { cresc: 1.25 } });
  t('5 pontos atrás da rede não é foco (limiar de 8)', F.escolher(vendaPouco, opts, A).tema === 'ok');

  const meia = GERAR(F, lojas, hoje, { [A]: { semVenda: 3, s10: 0.2 } });
  t('semana com só 4 dias lançados não vira dica, mesmo com número alto', F.escolher(meia, opts, A).tema === 'semdados');

  // Repetição: dois assuntos com peso a semana inteira, por 15 dias. O maior (s10) não pode
  // aparecer mais de 3 dias seguidos — a cada 3 dias ele dá um dia ao segundo (cancelamento).
  const dois = GERAR(F, lojas, hoje, { [A]: { s10: 0.08, canc: 0.02 } });
  dois.fechRows = dois.fechRows.map(r => r.loja !== A ? r : Object.assign({}, r, {
    gn_caixa_gorjeta: [{ valor: 10000 * 0.08, garcom: 'Ana' }],
    gn_caixa_cancelamento: [{ valor: 10000 * 0.02, motivo_categoria: 'Erro de lançamento' }],
  }));
  dois.fatRows = dois.fatRows.map(r => Object.assign({}, r, { venda_salao: 10000 }));
  const seq = [];
  for (let i = 14; i >= 0; i--) seq.push(F.escolher(dois, Object.assign({}, opts, { hoje: F.somaDias(hoje, -i) }), A));
  const temas = seq.map(e => e.tema);
  let maxSeg = 0, run = 0;
  temas.forEach((x, i) => { run = i && temas[i - 1] === x ? run + 1 : 1; if (x === 's10') maxSeg = Math.max(maxSeg, run); });
  t('o assunto maior nunca fica mais de 3 dias seguidos', maxSeg <= 3 && temas.includes('s10'), temas.join(','));
  t('e o segundo assunto aparece nos intervalos', temas.filter(x => x === 'cancel').length >= 3, temas.join(','));
  const trocou = seq.find(e => e.motivo === 'troca');
  t('o card explica a troca', !!trocou && F.cardHtml(trocou, { hoje }).includes('foi o foco dos últimos 3 dias'), trocou && F.cardHtml(trocou, { hoje }).slice(0, 100));
  // Piorando, o assunto continua. Os números só mudam de uma semana para a outra (a semana
  // do app, segunda a domingo), então "piorou" é a semana nova pior que a anterior: na
  // segunda, terça e quarta ele segue mesmo depois de 3 dias seguidos; na quinta, com a mesma
  // semana de números, dá o dia ao segundo assunto.
  const segP = F.somaDias(F.janela(hoje).ate, 1);                 // segunda desta semana
  const w1 = F.janela(segP).de, w2 = F.janela(F.somaDias(segP, -7)).de;
  const pior = GERAR(F, lojas, hoje, {});
  pior.fechRows = pior.fechRows.map(r => r.loja !== A ? r : Object.assign({}, r, {
    gn_caixa_gorjeta: [{ valor: r.data >= w1 ? 1600 : r.data >= w2 ? 800 : 300, garcom: 'Ana' }],
    gn_caixa_cancelamento: [{ valor: 10000 * 0.02, motivo_categoria: 'Erro de lançamento' }],
  }));
  pior.fatRows = pior.fatRows.map(r => Object.assign({}, r, { venda_salao: 10000 }));
  const seqP = [0, 1, 2, 3].map(i => F.escolher(pior, Object.assign({}, opts, { hoje: F.somaDias(segP, i) }), A).tema);
  t('semana pior que a anterior: o assunto continua de segunda a quarta', seqP.slice(0, 3).every(x => x === 's10'), seqP.join(','));
  t('e na quinta, com a mesma semana de números, dá o dia ao segundo assunto', seqP[3] === 'cancel', seqP.join(','));

  // A semana é a do app: segunda a domingo, a semana passada (a fechada).
  t('sábado 12/12/2026 olha a semana de 30/11 a 06/12', F.periodoTexto('2026-12-12') === '30/11 a 06/12', F.periodoTexto('2026-12-12'));
  t('domingo 13/12 ainda olha 30/11 a 06/12 (a semana de hoje não fechou)', F.periodoTexto('2026-12-13') === '30/11 a 06/12', F.periodoTexto('2026-12-13'));
  t('segunda 14/12 passa a olhar 07/12 a 13/12', F.periodoTexto('2026-12-14') === '07/12 a 13/12', F.periodoTexto('2026-12-14'));
  t('na virada do ano, a semana de 28/12 a 03/01 é uma só', F.periodoTexto('2027-01-05') === '28/12 a 03/01', F.periodoTexto('2027-01-05'));
  const jS = F.janela('2026-12-12');
  t('as 3 semanas de comparação da venda também são segunda a domingo (09/11 a 29/11)',
    jS.antDe === '2026-11-09' && jS.antAte === '2026-11-29', jS.antDe + ' ' + jS.antAte);
  const semanaToda = [0, 1, 2, 3, 4, 5, 6].map(i => F.periodoTexto(F.somaDias('2026-12-07', i)));
  t('de segunda a domingo o card mostra a mesma semana', semanaToda.every(x => x === '30/11 a 06/12'), semanaToda.join(' | '));
  t('a busca para no domingo da semana passada', F.periodoBusca('2026-12-12').ate === '2026-12-06', JSON.stringify(F.periodoBusca('2026-12-12')));
  const numSeg = F.calcular(s10, Object.assign({}, opts, { hoje: segP })).lojas[A].s10;
  const numHoje = F.calcular(s10, opts).lojas[A].s10;
  t('os números (sem 10%, cancelamentos, venda) são os mesmos todos os dias da semana',
    numSeg.pct === numHoje.pct && numSeg.n === numHoje.n, numSeg.pct + ' ' + numHoje.pct);

  // Aulas: as seis existem, cada uma com telas e uma resposta certa só.
  const A6 = (typeof window !== 'undefined' ? window : globalThis).gnAulas.lista;
  t('seis aulas', A6.length === 6, A6.length);
  t('cada aula tem telas e exatamente uma resposta certa',
    A6.every(a => a.telas.length >= 3 && a.pergunta.opcoes.filter(o => o.certo).length === 1 && a.pergunta.opcoes.every(o => o.porque)));
  t('toda aula que a regra indica existe',
    ['dez', 'pedido', 'espera', 'reclamacao', 'sugestiva'].every(id => !!(typeof window !== 'undefined' ? window : globalThis).gnAulas.porId[id]));
  return out;
}

const LOJAS11 = ['BANGU', 'CAXIAS', 'SÃO GONÇALO', 'NORTE SHOPPING', 'BOULEVARD', 'RANCHO', 'PEDREIRA', 'NOVA AMERICA', 'ITAQUERA', 'GUARULHOS'];
const isoHoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

if (process.env.FOCO_SO_LOGICA) {
  require(path.join(CAMINHOS.PUBLICO || path.resolve(__dirname, '../../public'), 'gn-aulas.js'));
  require(path.join(CAMINHOS.PUBLICO || path.resolve(__dirname, '../../public'), 'gn-foco-dia.js'));
  CENARIOS(globalThis.gnFocoDia, LOJAS11, process.env.FOCO_HOJE || isoHoje(), GERAR).forEach(([n, c, x]) => check(n, c, x));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
}

const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));

  let carregou = false;
  for (let t = 1; t <= 4 && !carregou; t++) {
    await page.goto('file://' + HOME);
    try {
      await page.waitForFunction(() => {
        try { return Array.isArray(LOJAS_TODAS) && typeof _renderFocoDiaHome === 'function' && !!window.gnFocoDia && !!window.gnAulas; }
        catch (e) { return false; }
      }, { timeout: 20000 });
      carregou = true;
    } catch (e) {}
  }
  check('a Home carregou com o Foco de hoje', carregou);
  if (!carregou) { await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(1); }

  // ── 1. A regra ─────────────────────────────────────────────────────────────
  const hoje = isoHoje();
  const res = await page.evaluate(({ c, g, hoje }) => {
    const CEN = eval('(' + c + ')'), GER = eval('(' + g + ')');
    return CEN(window.gnFocoDia, _focoDiaOpts(hoje).lojas, hoje, GER);
  }, { c: CENARIOS.toString(), g: GERAR.toString(), hoje });
  res.forEach(([n, c, x]) => check(n, c, x));

  // ── 2. O card na Home ──────────────────────────────────────────────────────
  // Monta o card com os dados de um cenário (gnFetchJson trocado) e devolve o HTML.
  const montar = (cenario, sess, opts) => page.evaluate(async ({ c, g, hoje, cenario, sess, opts }) => {
    const GER = eval('(' + g + ')');
    const lojas = _focoDiaOpts(hoje).lojas;
    const dados = GER(window.gnFocoDia, lojas, hoje, cenario);
    const urls = [];
    const orig = window.gnFetchJson;
    window.gnFetchJson = async url => {
      urls.push(url);
      if (/checklist_diario/.test(url)) return dados.fatRows;
      if (/gn_caixa_fechamento/.test(url)) return dados.fechRows;
      if (/gn_metas_lojas/.test(url)) return dados.metas;
      return [];
    };
    _focoDiaDados = null; _focoDiaChave = null;
    masterLoja = opts.masterLoja || null;
    try { await _renderFocoDiaHome(opts.mostrar !== false, sess, !!opts.isMaster); }
    finally { window.gnFetchJson = orig; }
    const el = document.getElementById('foco-dia-home-card');
    return { html: el ? el.innerHTML : null, urls };
  }, { c: '', g: GERAR.toString(), hoje, cenario, sess, opts: opts || {} });

  const gerente = { loja: 'PEDREIRA', cargo: 'gerente', nome: 'Teste' };
  const comS10 = await montar({ PEDREIRA: { s10: 0.08, garcom: '<img src=x onerror=alert(1)>' } }, gerente);
  check('gerente vê o card com o foco da loja', /Foco de hoje/.test(comS10.html) && /Mesas sem 10%/.test(comS10.html), (comS10.html || '').slice(0, 300));
  check('com a ação de hoje e o botão da aula', /O que fazer hoje/.test(comS10.html) && /data-aula="dez"/.test(comS10.html));
  check('nome de garçom vindo do banco não vira HTML', !/<img src=x/.test(comS10.html) && /&lt;img src=x/.test(comS10.html));
  check('gerente não vê a lista das outras lojas', !/foco-rede/.test(comS10.html));
  check('consulta só leitura: venda, fechamentos e metas', comS10.urls.length === 3 && comS10.urls.every(u => !/rpc\//.test(u)), comS10.urls.join(' '));
  check('a venda vem desde ~5 semanas antes, para a regra de repetição', /data_operacao=gte\./.test(comS10.urls.find(u => /checklist_diario/.test(u)) || ''));

  const sub = await montar({}, { loja: 'BANGU', cargo: 'sub_gerente', nome: 'S' });
  check('sub-gerente vê; semana igual à rede sai como "dentro da rede"', /Semana dentro da rede/.test(sub.html) && /Aula do dia/.test(sub.html), (sub.html || '').slice(0, 200));
  const coz = await montar({}, { loja: 'BANGU', cargo: 'cozinheiro', nome: 'C' });
  check('cargo fora da plateia não vê', coz.html === '');
  const maglia = await montar({}, { loja: 'MAGLIA', cargo: 'gerente', nome: 'M' });
  check('a Maglia não entra (regra do CLAUDE.md)', maglia.html === '');
  const desl = await montar({}, gerente, { mostrar: false });
  check('com os cards da Home desligados, não aparece', desl.html === '');

  const mestreLoja = await montar({ CAXIAS: { canc: 0.03, cat: 'Erro de lançamento' } }, { loja: 'GERAL', cargo: 'mestre', nome: 'Dono' }, { isMaster: true, masterLoja: 'CAXIAS' });
  check('mestre dentro de uma loja vê o foco dela', /Cancelamentos/.test(mestreLoja.html) && /repetir o pedido/.test(mestreLoja.html), (mestreLoja.html || '').slice(0, 300));
  check('e pode abrir o foco das outras lojas', /Foco das lojas/.test(mestreLoja.html) && /foco-rede/.test(mestreLoja.html));

  const rede = await montar({ ITAQUERA: { cresc: 0.9 } }, { loja: 'GERAL', cargo: 'mestre', nome: 'Dono' }, { isMaster: true, mostrar: false });
  check('em "Todas as lojas", o mestre vê uma linha por loja', /Foco de hoje nas lojas/.test(rede.html) && (rede.html.match(/Itaquera|Pedreira|Bangu/g) || []).length >= 3, (rede.html || '').slice(0, 300));
  check('com o assunto de cada uma, a venda junto da rede', /📈 Venda −[\d,]+% \(rede \+/.test(rede.html), (rede.html || '').slice(0, 600));
  // Recolhido em "Todas as lojas" (12/12/2026, "toma muito espaço sempre aberto. O foco deixar
  // amostra as que precisam de atenção"): fechado mostra só as lojas com assunto + quantas
  // estão dentro da rede; tocar no título abre a lista inteira, e a escolha fica no aparelho.
  const estadoRede = () => page.evaluate(() => {
    const c = document.querySelector('#foco-dia-home-card .foco-dia-rede');
    if (!c) return null;
    const r = c.querySelector('.foco-rede-resumo'), t = c.querySelector('.foco-rede-tudo');
    const linhas = el => [...el.querySelectorAll('div[style*="justify-content:space-between"]')].map(x => x.textContent.trim());
    return { resumoVis: r.style.display !== 'none', tudoVis: t.style.display !== 'none', resumo: linhas(r), tudo: linhas(t.querySelector('.foco-rede')),
             okTxt: (r.textContent.match(/✅ (\d+) lojas? dentro da rede/) || [])[1], guardado: localStorage.getItem('gn_foco_rede_aberto') };
  });
  await page.evaluate(() => localStorage.removeItem('gn_foco_rede_aberto'));
  await montar({ ITAQUERA: { cresc: 0.9 } }, { loja: 'GERAL', cargo: 'mestre', nome: 'Dono' }, { isMaster: true, mostrar: false });
  let er = await estadoRede();
  const comAssunto = er ? er.tudo.filter(x => !/Semana dentro da rede/.test(x)) : [];
  check('em "Todas as lojas" o foco abre recolhido', er && er.resumoVis && !er.tudoVis, JSON.stringify(er));
  check('recolhido mostra só as lojas que pedem atenção (Itaquera, venda abaixo da rede)', er && er.resumo.length === comAssunto.length && er.resumo.length >= 1 && er.resumo.some(x => /^Itaquera/.test(x)) && !er.resumo.some(x => /Semana dentro da rede/.test(x)), JSON.stringify(er && er.resumo));
  check('e conta as que estão dentro da rede', er && Number(er.okTxt) === er.tudo.length - comAssunto.length, JSON.stringify({ ok: er && er.okTxt, tudo: er && er.tudo.length }));
  await page.evaluate(() => document.querySelector('#foco-dia-home-card .foco-rede-cab').click());
  er = await estadoRede();
  check('tocar no título abre a lista inteira e guarda a escolha', er && er.tudoVis && !er.resumoVis && er.guardado === '1', JSON.stringify(er && { r: er.resumoVis, t: er.tudoVis, g: er.guardado }));
  await montar({ ITAQUERA: { cresc: 0.9 } }, { loja: 'GERAL', cargo: 'mestre', nome: 'Dono' }, { isMaster: true, mostrar: false });
  er = await estadoRede();
  check('aberto continua aberto quando a Home redesenha', er && er.tudoVis && !er.resumoVis, JSON.stringify(er && { r: er.resumoVis, t: er.tudoVis }));
  await page.evaluate(() => [...document.querySelectorAll('#foco-dia-home-card .foco-rede-tudo button')].find(b => /Recolher/.test(b.textContent)).click());
  er = await estadoRede();
  check('"Recolher" fecha de novo', er && er.resumoVis && !er.tudoVis && er.guardado === '0', JSON.stringify(er && { r: er.resumoVis, t: er.tudoVis, g: er.guardado }));
  await page.evaluate(() => localStorage.removeItem('gn_foco_rede_aberto'));
  const comprasRede = await montar({}, { loja: 'GERAL', cargo: 'compras', nome: 'X' }, { isMaster: true, mostrar: false });
  check('conta GERAL de outro cargo (compras) não vê a lista da rede', comprasRede.html === '');

  // Consulta que não volta: o card diz que não deu, em vez de afirmar coisa errada.
  const falha = await page.evaluate(async () => {
    const orig = window.gnFetchJson, origT = window.setTimeout;
    window.gnFetchJson = async () => null;
    window.setTimeout = (f, ms) => origT(f, Math.min(ms, 10));   // a 2ª tentativa espera 8 s
    _focoDiaDados = null; _focoDiaChave = null; masterLoja = null;
    try { await _renderFocoDiaHome(true, { loja: 'BANGU', cargo: 'gerente', nome: 'G' }, false); }
    finally { window.gnFetchJson = orig; window.setTimeout = origT; }
    return document.getElementById('foco-dia-home-card').innerHTML;
  });
  check('consulta que não volta: o card avisa e não inventa dica', /Não deu pra carregar agora/.test(falha) && !/O que fazer hoje/.test(falha), falha.slice(0, 200));

  // ── 3. A aula ──────────────────────────────────────────────────────────────
  await montar({ PEDREIRA: { s10: 0.08 } }, gerente);
  await page.evaluate(() => document.querySelector('#foco-dia-home-card .foco-aula-btn').click());
  const abriu = await page.evaluate(() => { const f = document.getElementById('gn-aula-folha'); return f ? f.textContent : ''; });
  check('o botão abre a aula dos 10%', /Como apresentar os 10%/.test(abriu) && /Por que importa/.test(abriu), abriu.slice(0, 200));
  for (let i = 0; i < 6; i++) {
    const tem = await page.evaluate(() => { const b = document.querySelector('#gn-aula-folha .gn-aula-proxima'); if (b) b.click(); return !!b; });
    if (!tem) break;
  }
  const pergunta = await page.evaluate(() => document.querySelectorAll('#gn-aula-folha .gn-aula-opcao').length);
  check('chega na pergunta, com 3 opções', pergunta === 3, pergunta);
  const resp = await page.evaluate(() => {
    const certa = [...document.querySelectorAll('#gn-aula-folha .gn-aula-opcao')].find(b => /Tirar, agradecer/.test(b.textContent));
    certa.click();
    return document.querySelector('#gn-aula-folha .gn-aula-resposta').textContent;
  });
  check('a resposta certa diz "Certo!" e explica', /Certo!/.test(resp) && /mostra o que corrigir/.test(resp), resp);
  const largura = await page.evaluate(() => { const c = document.querySelector('#gn-aula-folha .gn-aula-caixa'); const r = c.getBoundingClientRect(); return { w: r.width, sw: c.scrollWidth, cw: c.clientWidth }; });
  check('a aula cabe na largura do celular, sem rolar para o lado', largura.w <= 390 && largura.sw <= largura.cw + 1, JSON.stringify(largura));
  await page.evaluate(() => document.querySelector('#gn-aula-folha .gn-aula-fechar').click());
  check('e fecha', await page.evaluate(() => !document.getElementById('gn-aula-folha')));
  await page.evaluate(() => gnFocoDia.abrirLista());
  const listaAulas = await page.evaluate(() => document.querySelectorAll('#gn-aula-folha [data-aula]').length);
  check('"Ver todas as aulas" lista as seis', listaAulas === 6, listaAulas);
  await page.evaluate(() => gnFocoDia.fecharAula());

  // O card não pode passar da largura do celular.
  await montar({ PEDREIRA: { s10: 0.08 } }, gerente);
  const cardLarg = await page.evaluate(() => { const c = document.querySelector('#foco-dia-home-card .foco-dia'); return c ? c.getBoundingClientRect().right : 9999; });
  check('o card cabe no celular (390 px)', cardLarg <= 390, cardLarg);

  check('nenhum erro de JS', erros.length === 0, erros.join(' | '));
  await ctx.close();
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
