// 🎯 Foco de hoje — quem viu e o que a loja vai fazer (13/12/2026). Pedido do dono: "Quero que
// seja algo que eles olhem. Como saber se abriram mesmo? E se estão agindo?"
//
// O que este teste mede:
//   1. a REGRA nova (gn-foco-dia.js): as 3 ações de cada assunto ("✅ Vou fazer"), a situação de
//      cada loja montada dos registros (quem viu hoje, o que escolheu, quantos dias na semana
//      passada) e o resultado da semana seguinte (melhorou / piorou / igual);
//   2. a Home da loja: o card pergunta "O que a loja vai fazer hoje?" para gerente/sub, grava
//      "viu" UMA vez sem pedir senha, a escolha grava "vou_fazer" e o card passa a mostrar a
//      escolha; enquanto não escolhe, há uma linha em "Precisa de você hoje"; sem crachá nada é
//      gravado em silêncio; mestre na loja só lê; semana "dentro da rede" não pede escolha;
//   3. a lista da rede (mestre em "Todas as lojas"): quem abriu, o que cada loja escolheu, a
//      contagem "x de y escolheram" e o resultado da semana passada; sem crachá, um botão;
//   4. a aula grava que abriu e se acertou.
//
// Contraprova: no origin/main gn-foco-dia.js não tem acoesDe / statusLojas e a Home não tem
// #foco-confirmar-home-card — a suíte para em "a Home carregou com o registro do Foco".
//
// A parte 1 roda também sem navegador: FOCO_SO_LOGICA=1 node tests/e2e/e2e_foco_confirmacao.js
const CAMINHOS = require('../_env');
const path = require('path');

let ok = 0, falhou = 0;
const check = (n, c, extra) => {
  console.log((c ? 'OK: ' : 'FALHOU: ') + n);
  if (!c && extra) console.log('      ' + extra);
  c ? ok++ : falhou++;
};

// Dados de 40 dias: venda R$ 10.000/dia e um fechamento por dia por loja. `sem[loja]` muda a
// SEMANA PASSADA e `ret[loja]` a RETRASADA (as duas que o resultado compara).
function GERAR2(F, lojas, hoje, sem, ret) {
  const fatRows = [], fechRows = [];
  const j = F.janela(hoje), jr = F.janela(F.somaDias(hoje, -7));
  for (let i = 40; i >= 1; i--) {
    const d = F.somaDias(hoje, -i);
    const naSem = d >= j.de && d <= j.ate, naRet = d >= jr.de && d <= jr.ate;
    lojas.forEach(k => {
      const a = (naSem && sem && sem[k]) || (naRet && ret && ret[k]) || {};
      const base = 10000 * (a.cresc != null ? a.cresc : 1);
      fatRows.push({ loja: k, data_operacao: d, venda_salao: base, venda_delivery: 0 });
      const s10 = a.s10 != null ? a.s10 : 0.03;
      fechRows.push({ loja: k, data: d, status: 'FECHADO',
        gn_caixa_gorjeta: [{ valor: base * s10 * 0.5, garcom: 'Ana' }, { valor: base * s10 * 0.5, garcom: 'Bia' }],
        gn_caixa_cancelamento: [{ valor: base * (a.canc != null ? a.canc : 0.01), motivo_categoria: a.cat || 'Cliente desistiu' }] });
    });
  }
  return { fatRows, fechRows, metas: lojas.map(k => ({ loja: k, meta_mensal: 400000 })) };
}

function CENARIOS(F, lojas, hoje, GERAR2) {
  const out = [];
  const t = (n, c, x) => out.push([n, !!c, x || '']);
  const opts = { hoje, lojas, norm: s => String(s || '').toUpperCase() };
  const A = lojas[0];

  // Ações
  ['s10', 'cancel', 'venda'].forEach(tema => {
    const ac = F.acoesDe({ tema, l: { cancel: { top: null } } });
    t('assunto ' + tema + ': 3 ações, todas com texto e id único', ac.length === 3 && ac.every(a => a.t && a.id) && new Set(ac.map(a => a.id)).size === 3, JSON.stringify(ac));
  });
  t('semana dentro da rede e sem números: nenhuma ação', F.acoesDe({ tema: 'ok' }).length === 0 && F.acoesDe({ tema: 'semdados' }).length === 0);
  const acF = F.acoesDe({ tema: 'cancel', l: { cancel: { top: { nome: 'Produto em falta' } } } });
  t('cancelamento por produto em falta: a 1ª ação é avisar o salão do que falta', acF[0].id === 'canc_falta', acF[0].id);
  const acE = F.acoesDe({ tema: 'cancel', l: { cancel: { top: { nome: 'Erro de lançamento' } } } });
  t('cancelamento por erro de lançamento: a 1ª é repetir o pedido', acE[0].id === 'canc_repetir' && acE.length === 3, JSON.stringify(acE.map(a => a.id)));
  const todosIds = Object.values(F.ACOES).flat().map(a => a.id);
  t('nenhum id de ação repetido entre os assuntos (o id vai para o banco)', new Set(todosIds).size === todosIds.length, todosIds.join(','));
  t('todo id cabe no banco (até 40 caracteres)', todosIds.every(id => id.length <= 40));

  // Situação das lojas a partir dos registros
  const j = F.janela(hoje);
  const reg = [
    { data: hoje, loja: 'PEDREIRA', tipo: 'viu', nome: 'Ana Souza', criado_em: hoje + 'T13:05:00Z' },
    { data: hoje, loja: 'PEDREIRA', tipo: 'viu', nome: 'Bia Lima', criado_em: hoje + 'T14:10:00Z' },
    { data: hoje, loja: 'PEDREIRA', tipo: 'aula', ref: 'dez', acertou: true, nome: 'Bia Lima', criado_em: hoje + 'T14:12:00Z' },
    { data: hoje, loja: 'PEDREIRA', tipo: 'vou_fazer', tema: 's10', ref: 's10_conversa', nome: 'Bia Lima', criado_em: hoje + 'T14:15:00Z', atualizado_em: hoje + 'T14:15:00Z' },
    { data: j.de, loja: 'PEDREIRA', tipo: 'vou_fazer', tema: 's10', ref: 's10_reuniao', nome: 'Ana Souza', criado_em: j.de + 'T12:00:00Z' },
    { data: F.somaDias(j.de, 2), loja: 'PEDREIRA', tipo: 'vou_fazer', tema: 's10', ref: 's10_reuniao', nome: 'Ana Souza', criado_em: j.de + 'T12:00:00Z' },
    { data: F.somaDias(j.de, 3), loja: 'PEDREIRA', tipo: 'vou_fazer', tema: 'cancel', ref: 'canc_motivo', nome: 'Ana Souza', criado_em: j.de + 'T12:00:00Z' },
    { data: F.somaDias(j.de, -3), loja: 'PEDREIRA', tipo: 'vou_fazer', tema: 's10', ref: 's10_reuniao', nome: 'Ana Souza', criado_em: j.de + 'T12:00:00Z' },
    { data: F.somaDias(j.de, 1), loja: 'PEDREIRA', tipo: 'viu', nome: 'Ana Souza', criado_em: j.de + 'T12:00:00Z' },
    { data: hoje, loja: 'bangu', tipo: 'viu', nome: 'Cris', criado_em: hoje + 'T10:00:00Z' },
  ];
  const st = F.statusLojas(reg, hoje);
  t('quem viu hoje: as duas pessoas da Pedreira', st.PEDREIRA.viu.length === 2 && st.PEDREIRA.viu[1].nome === 'Bia Lima', JSON.stringify(st.PEDREIRA.viu));
  t('a escolha de hoje, com quem escolheu', st.PEDREIRA.conf && st.PEDREIRA.conf.ref === 's10_conversa' && st.PEDREIRA.conf.nome === 'Bia Lima', JSON.stringify(st.PEDREIRA.conf));
  t('aula aberta e acertada conta', st.PEDREIRA.aulas === 1 && st.PEDREIRA.acertos === 1);
  t('semana passada: 3 dias escolhidos (o dia antes da semana não conta)', st.PEDREIRA.semana.dias === 3 && st.PEDREIRA.semana.temas.s10 === 2, JSON.stringify(st.PEDREIRA.semana));
  t('loja que vem em minúscula do banco casa com a chave', !!st.BANGU && st.BANGU.viu.length === 1);
  t('lista vazia ou nula não quebra', Object.keys(F.statusLojas(null, hoje)).length === 0 && Object.keys(F.statusLojas([], hoje)).length === 0);

  // Resultado: semana passada × retrasada, no assunto mais escolhido
  const stA = { semana: { dias: 4, temas: { s10: 4 } } };
  const melhorou = GERAR2(F, lojas, hoje, { [A]: { s10: 0.03 } }, { [A]: { s10: 0.08 } });
  const rM = F.resultado(melhorou, opts, A, stA);
  t('sem 10% caiu de 8% para 3%: melhorou', rM && rM.efeito === 'melhorou' && Math.abs(rM.antes - 8) < 0.01 && Math.abs(rM.depois - 3) < 0.01, JSON.stringify(rM));
  t('o texto diz os dias e o antes → depois', /4 de 7 dias confirmados · Sem 10% 8,0% → 3,0% ✅ melhorou/.test(F.resultadoTexto(rM)), F.resultadoTexto(rM));
  const piorou = GERAR2(F, lojas, hoje, { [A]: { s10: 0.08 } }, { [A]: { s10: 0.04 } });
  t('sem 10% subiu de 4% para 8%: piorou', (F.resultado(piorou, opts, A, stA) || {}).efeito === 'piorou');
  const igual = GERAR2(F, lojas, hoje, { [A]: { s10: 0.031 } }, { [A]: { s10: 0.03 } });
  t('variação de 0,1 ponto conta como igual', (F.resultado(igual, opts, A, stA) || {}).efeito === 'igual');
  const canc = GERAR2(F, lojas, hoje, { [A]: { canc: 0.01 } }, { [A]: { canc: 0.04 } });
  t('cancelamentos de 4% para 1%: melhorou', (F.resultado(canc, opts, A, { semana: { dias: 2, temas: { cancel: 2 } } }) || {}).efeito === 'melhorou');
  const vend = GERAR2(F, lojas, hoje, { [A]: { cresc: 1.15 } }, { [A]: { cresc: 0.85 } });
  const rV = F.resultado(vend, opts, A, { semana: { dias: 5, temas: { venda: 5 } } });
  t('venda passou de abaixo para acima da rede: melhorou', rV && rV.efeito === 'melhorou' && rV.depois > rV.antes, JSON.stringify(rV));
  t('nenhum dia escolhido na semana: sem resultado', F.resultado(melhorou, opts, A, { semana: { dias: 0, temas: {} } }) === null);
  return out;
}

const LOJAS11 = ['BANGU', 'CAXIAS', 'SÃO GONÇALO', 'NORTE SHOPPING', 'BOULEVARD', 'RANCHO', 'PEDREIRA', 'NOVA AMERICA', 'ITAQUERA', 'GUARULHOS'];
const isoHoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

if (process.env.FOCO_SO_LOGICA) {
  require(path.join(CAMINHOS.PUBLICO || path.resolve(__dirname, '../../public'), 'gn-aulas.js'));
  require(path.join(CAMINHOS.PUBLICO || path.resolve(__dirname, '../../public'), 'gn-foco-dia.js'));
  CENARIOS(globalThis.gnFocoDia, LOJAS11, process.env.FOCO_HOJE || isoHoje(), GERAR2).forEach(([n, c, x]) => check(n, c, x));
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
        try { return Array.isArray(LOJAS_TODAS) && typeof _renderFocoDiaHome === 'function' && !!window.gnFocoDia && !!window.gnFocoDia.statusLojas && !!document.getElementById('foco-confirmar-home-card'); }
        catch (e) { return false; }
      }, { timeout: 20000 });
      carregou = true;
    } catch (e) {}
  }
  check('a Home carregou com o registro do Foco', carregou);
  if (!carregou) { await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(1); }

  const hoje = isoHoje();
  const res = await page.evaluate(({ c, g, hoje }) => {
    const CEN = eval('(' + c + ')'), GER = eval('(' + g + ')');
    return CEN(window.gnFocoDia, _focoDiaOpts(hoje).lojas, hoje, GER);
  }, { c: CENARIOS.toString(), g: GERAR2.toString(), hoje });
  res.forEach(([n, c, x]) => check(n, c, x));

  /* montar(cenario, sess, opts): monta o card com dados de um cenário. opts:
       cracha: põe o crachá da pessoa no aparelho; listar: linhas que gn_foco_listar devolve;
       listarFalha: gn_foco_listar dá HTTP 500; isMaster, masterLoja, limparViu.
     Devolve o HTML do card, o da linha de "Precisa de você hoje" e as chamadas rpc feitas. */
  const montar = (cenario, sess, opts) => page.evaluate(async ({ g, hoje, cenario, sess, opts }) => {
    const GER = eval('(' + g + ')');
    const lojas = _focoDiaOpts(hoje).lojas;
    const dados = GER(window.gnFocoDia, lojas, hoje, cenario, {});
    window.__rpc = window.__rpc || [];
    if (opts.zerarRpc !== false) window.__rpc.length = 0;
    window.__listar = opts.listar || [];
    window.__listarFalha = !!opts.listarFalha;
    if (!window.__fetchOrig) {
      window.__fetchOrig = window.fetch;
      window.fetch = async (url, init) => {
        const m = String(url).match(/\/rpc\/(gn_foco_\w+)/);
        if (!m) return window.__fetchOrig(url, init);
        const body = JSON.parse((init && init.body) || '{}');
        window.__rpc.push({ fn: m[1], body });
        const resp = (st, obj) => ({ ok: st < 300, status: st, json: async () => obj });
        if (m[1] === 'gn_foco_listar') return window.__listarFalha ? resp(500, { message: 'falhou' }) : resp(200, window.__listar);
        return resp(200, { ok: true, gravou: true });
      };
    }
    window.gnFetchJson = async url => {
      if (/checklist_diario/.test(url)) return dados.fatRows;
      if (/gn_caixa_fechamento/.test(url)) return dados.fechRows;
      if (/gn_metas_lojas/.test(url)) return dados.metas;
      return [];
    };
    if (opts.cracha) localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: '00000000-0000-0000-0000-00000000000' + (sess.id || 1), usuario_id: sess.id }));
    else localStorage.removeItem('gn_cracha_v1');
    if (opts.limparViu !== false) localStorage.removeItem('gn_foco_viu');
    _focoDiaDados = null; _focoDiaChave = null; _focoSit = null; _focoTrocando = false;
    masterLoja = opts.masterLoja || null;
    await _renderFocoDiaHome(opts.mostrar !== false, sess, !!opts.isMaster);
    await new Promise(r => setTimeout(r, 30));
    const el = document.getElementById('foco-dia-home-card'), pr = document.getElementById('foco-confirmar-home-card');
    return { html: el ? el.innerHTML : null, precisa: pr ? pr.innerHTML : null, estado: pr ? (pr.dataset.homeEstado || '') : '', rpc: window.__rpc.slice() };
  }, { g: GERAR2.toString(), hoje, cenario, sess, opts: opts || {} });

  const gerente = { id: 7, loja: 'PEDREIRA', cargo: 'gerente', nome: 'Ana Souza' };
  const s10 = { PEDREIRA: { s10: 0.08 } };

  // ── 2. Home da loja ──
  let r = await montar(s10, gerente, { cracha: true });
  check('gerente com crachá: o card pergunta o que a loja vai fazer, com 3 opções',
    /O que a loja vai fazer hoje\?/.test(r.html) && (r.html.match(/class="foco-conf-op"/g) || []).length === 3, (r.html || '').slice(0, 300));
  check('as opções são as do assunto de hoje (sem 10%)', /Treinar os 10% na reunião/.test(r.html));
  check('o card grava "viu" sem pedir senha', r.rpc.filter(x => x.fn === 'gn_foco_registrar' && x.body.p_tipo === 'viu').length === 1, JSON.stringify(r.rpc));
  const viu = r.rpc.find(x => x.body.p_tipo === 'viu') || { body: {} };
  check('o "viu" vai com o crachá e o assunto do dia', viu.body.p_token && viu.body.p_tema === 's10', JSON.stringify(viu.body));
  check('e lê o que a loja já escolheu hoje (só hoje)', r.rpc.some(x => x.fn === 'gn_foco_listar' && x.body.p_de === hoje && x.body.p_ate === hoje));
  check('enquanto não escolhe, aparece em "Precisa de você hoje"', r.estado === 'acao' && /Ir para o Foco/.test(r.precisa), r.estado);
  const r2 = await montar(s10, gerente, { cracha: true, limparViu: false });
  check('redesenhar a Home não grava "viu" de novo no mesmo dia', !r2.rpc.some(x => x.body.p_tipo === 'viu'), JSON.stringify(r2.rpc));

  // Escolher
  const esc = await page.evaluate(async () => {
    window.__rpc.length = 0;
    const b = document.querySelector('#foco-dia-home-card .foco-conf-op[data-acao="s10_conversa"]');
    window.__listar = [{ data: new Date().toISOString().slice(0, 10), loja: 'PEDREIRA', tipo: 'vou_fazer', tema: 's10', ref: 's10_conversa', nome: 'Ana Souza', criado_em: new Date().toISOString(), atualizado_em: new Date().toISOString() }];
    // a data local de hoje (o teste roda no fuso do aparelho)
    const d = new Date(); window.__listar[0].data = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    await window.gnFocoDia.vouFazer(b.dataset.acao);
    for (let i = 0; i < 50 && !document.querySelector('#foco-dia-home-card .foco-conf.feito'); i++) await new Promise(r => setTimeout(r, 20));
    const pr = document.getElementById('foco-confirmar-home-card');
    return { rpc: window.__rpc.slice(), html: document.getElementById('foco-dia-home-card').innerHTML, precisa: pr.innerHTML, estado: pr.dataset.homeEstado || '' };
  });
  const gravou = esc.rpc.find(x => x.body.p_tipo === 'vou_fazer') || { body: {} };
  check('tocar numa opção grava "vou_fazer" com a ação e o assunto', gravou.body.p_ref === 's10_conversa' && gravou.body.p_tema === 's10', JSON.stringify(esc.rpc));
  check('o card passa a mostrar a escolha e quem escolheu', /A loja vai fazer hoje/.test(esc.html) && /Conversar em particular/.test(esc.html) && /Escolhido por Ana Souza/.test(esc.html), esc.html.slice(0, 400));
  check('e sai de "Precisa de você hoje"', esc.precisa === '' && esc.estado === '', esc.estado);
  await page.evaluate(() => window.gnFocoDia.trocarVouFazer());
  await page.waitForTimeout(80);
  const troca = await page.evaluate(() => document.getElementById('foco-dia-home-card').innerHTML);
  check('"Trocar" mostra as 3 opções de novo', (troca.match(/class="foco-conf-op"/g) || []).length === 3, troca.slice(0, 200));

  // Sem crachá: nada em silêncio; a escolha pede a senha (gnRpcCracha)
  r = await montar(s10, gerente, { cracha: false });
  check('sem crachá no aparelho: nenhuma gravação em silêncio', r.rpc.length === 0, JSON.stringify(r.rpc));
  check('mas o card mostra as opções e a linha em "Precisa de você hoje"', /O que a loja vai fazer hoje\?/.test(r.html) && r.estado === 'acao');
  const semCr = await page.evaluate(async () => {
    const chamadas = [], orig = window.gnRpcCracha;
    window.gnRpcCracha = async (fn, args, quem) => { chamadas.push({ fn, args, quem }); return { ok: false, cancelado: true }; };
    try { await window.gnFocoDia.vouFazer('s10_reuniao'); } finally { window.gnRpcCracha = orig; }
    const bts = [...document.querySelectorAll('#foco-dia-home-card .foco-conf-op')];
    return { chamadas, habilitados: bts.every(b => !b.disabled), erro: !!document.querySelector('#foco-dia-home-card .foco-conf-erro') };
  });
  check('a escolha sem crachá pede a senha uma vez (gnRpcCracha)', semCr.chamadas.length === 1 && semCr.chamadas[0].fn === 'gn_foco_registrar' && semCr.chamadas[0].quem.usuarioId === 7, JSON.stringify(semCr.chamadas));
  check('cancelou a senha: os botões voltam e não aparece erro', semCr.habilitados && !semCr.erro, JSON.stringify(semCr));
  const erroBanco = await page.evaluate(async () => {
    const orig = window.gnRpcCracha;
    window.gnRpcCracha = async () => ({ ok: false, erro: 'Sem conexão — nada foi salvo.' });
    try { await window.gnFocoDia.vouFazer('s10_reuniao'); } finally { window.gnRpcCracha = orig; }
    const e = document.querySelector('#foco-dia-home-card .foco-conf-erro');
    return e ? e.textContent : '';
  });
  check('erro ao salvar: o card avisa e deixa tentar de novo', /nada foi salvo/.test(erroBanco), erroBanco);

  r = await montar(s10, gerente, { cracha: true, listarFalha: true });
  check('se a leitura do banco falha, o card continua com a dica e as opções', /Mesas sem 10%/.test(r.html) && /O que a loja vai fazer hoje\?/.test(r.html));

  r = await montar({}, { id: 8, loja: 'BANGU', cargo: 'sub_gerente', nome: 'Sub' }, { cracha: true });
  check('semana dentro da rede: não pede escolha nem entra em "Precisa de você hoje"', !/foco-conf/.test(r.html) && r.precisa === '' && r.estado === '', r.estado);
  check('mas grava que viu', r.rpc.some(x => x.body.p_tipo === 'viu' && x.body.p_tema === 'ok'));

  r = await montar({ CAXIAS: { canc: 0.04, cat: 'Erro de lançamento' } }, { id: 1, loja: 'GERAL', cargo: 'mestre', nome: 'Dono' }, { isMaster: true, masterLoja: 'CAXIAS', cracha: true, listar: [] });
  check('mestre dentro da loja não grava nada', !r.rpc.some(x => x.fn === 'gn_foco_registrar'), JSON.stringify(r.rpc));
  check('e vê que a loja ainda não escolheu, sem botões', /ainda não escolheu o que vai fazer hoje/.test(r.html) && !/foco-conf-op/.test(r.html), (r.html || '').slice(0, 300));
  check('mestre não recebe a linha em "Precisa de você hoje"', r.precisa === '');

  r = await montar(s10, { id: 9, loja: 'PEDREIRA', cargo: 'cozinheiro', nome: 'C' }, { cracha: true });
  check('cargo fora da plateia: nem card nem gravação', r.html === '' && r.rpc.length === 0);

  // ── 3. Lista da rede ──
  const listarRede = [
    { data: hoje, loja: 'PEDREIRA', tipo: 'viu', nome: 'Ana Souza', criado_em: hoje + 'T14:00:00' },
    { data: hoje, loja: 'PEDREIRA', tipo: 'vou_fazer', tema: 's10', ref: 's10_conversa', nome: 'Ana Souza', criado_em: hoje + 'T14:05:00', atualizado_em: hoje + 'T14:05:00' },
    { data: hoje, loja: 'ITAQUERA', tipo: 'viu', nome: '<img src=x onerror=alert(1)>', criado_em: hoje + 'T10:00:00' },
  ];
  const mestre = { id: 1, loja: 'GERAL', cargo: 'mestre', nome: 'Dono' };
  await page.evaluate(() => localStorage.setItem('gn_foco_rede_aberto', '1'));
  r = await montar({ PEDREIRA: { s10: 0.08 }, ITAQUERA: { canc: 0.05 } }, mestre, { isMaster: true, mostrar: false, cracha: true, listar: listarRede });
  check('rede: lê os registros da semana passada até hoje', r.rpc.some(x => x.fn === 'gn_foco_listar' && x.body.p_ate === hoje && x.body.p_de < hoje), JSON.stringify(r.rpc));
  check('rede: Pedreira mostra quem abriu e o que escolheu', /👁 Ana 14:00/.test(r.html) && /✅ Ana 14:05: Conversar em particular/.test(r.html), (r.html || '').slice(0, 1200));
  check('rede: Itaquera abriu e ainda não escolheu', /ainda não escolheu o que vai fazer/.test(r.html));
  check('rede: loja que ninguém abriu aparece assim', /ninguém abriu hoje/.test(r.html));
  check('rede: a contagem de quantas escolheram', /✅ 1 de 2 escolheram o que fazer/.test(r.html) && /👁 2 de \d+ lojas abriram hoje/.test(r.html), (r.html.match(/foco-rede-conf[^<]*<?[^<]*/) || [''])[0]);
  check('rede: nome vindo do banco não vira HTML', !/<img src=x/.test(r.html) && /&lt;img/.test(r.html));
  check('rede: o mestre não grava nada', !r.rpc.some(x => x.fn === 'gn_foco_registrar'));

  // Resultado da semana passada na lista
  const j = await page.evaluate(h => window.gnFocoDia.janela(h), hoje);
  const listarSem = [0, 1, 2, 3].map(i => {
    const d = new Date(j.de + 'T12:00:00'); d.setDate(d.getDate() + i);
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return { data: iso, loja: 'PEDREIRA', tipo: 'vou_fazer', tema: 's10', ref: 's10_reuniao', nome: 'Ana', criado_em: iso + 'T12:00:00' };
  });
  const melhorou = await page.evaluate(async ({ g, hoje, listar }) => {
    const GER = eval('(' + g + ')');
    const lojas = _focoDiaOpts(hoje).lojas;
    const dados = GER(window.gnFocoDia, lojas, hoje, { PEDREIRA: { s10: 0.03 } }, { PEDREIRA: { s10: 0.08 } });
    window.gnFetchJson = async url => /checklist_diario/.test(url) ? dados.fatRows : /gn_caixa_fechamento/.test(url) ? dados.fechRows : /gn_metas/.test(url) ? dados.metas : [];
    window.__listar = listar; _focoDiaDados = null; _focoDiaChave = null; _focoSit = null; masterLoja = null;
    await _renderFocoDiaHome(false, { id: 1, loja: 'GERAL', cargo: 'mestre', nome: 'Dono' }, true);
    return document.getElementById('foco-dia-home-card').innerHTML;
  }, { g: GERAR2.toString(), hoje, listar: listarSem });
  check('rede: semana passada com 4 dias escolhidos e o sem 10% de 8% para 3%', /Semana passada: 4 de 7 dias confirmados · Sem 10% 8,0% → 3,0% ✅ melhorou/.test(melhorou), (melhorou.match(/Semana passada:[^<]*/) || [''])[0]);

  r = await montar(s10, mestre, { isMaster: true, mostrar: false, cracha: false });
  check('rede sem crachá: nada é lido em silêncio e aparece o botão', r.rpc.length === 0 && /Ver quem abriu e o que cada loja vai fazer/.test(r.html), JSON.stringify(r.rpc));
  const ver = await page.evaluate(async () => {
    const chamadas = [], orig = window.gnRpcCracha;
    window.gnRpcCracha = async (fn, args) => { chamadas.push({ fn, args }); return { ok: true, data: [] }; };
    try { await window.gnFocoDia.verSituacao(); await new Promise(r => setTimeout(r, 80)); } finally { window.gnRpcCracha = orig; }
    return { chamadas, html: document.getElementById('foco-dia-home-card').innerHTML };
  });
  check('o botão pede a senha uma vez e carrega a situação', ver.chamadas.length === 1 && ver.chamadas[0].fn === 'gn_foco_listar', JSON.stringify(ver.chamadas));
  await page.evaluate(() => localStorage.removeItem('gn_foco_rede_aberto'));

  // ── 4. Aula ──
  await montar(s10, gerente, { cracha: true });
  const aula = await page.evaluate(async () => {
    window.__rpc.length = 0;
    document.querySelector('#foco-dia-home-card .foco-aula-btn').click();
    for (let i = 0; i < 6; i++) { const b = document.querySelector('#gn-aula-folha .gn-aula-proxima'); if (!b) break; b.click(); }
    const certa = [...document.querySelectorAll('#gn-aula-folha .gn-aula-opcao')].find(b => /Tirar, agradecer/.test(b.textContent));
    certa.click();
    [...document.querySelectorAll('#gn-aula-folha .gn-aula-opcao')][0].click();   // 2º toque não grava de novo
    await new Promise(r => setTimeout(r, 30));
    window.gnFocoDia.fecharAula();
    return window.__rpc.filter(x => x.body.p_tipo === 'aula').map(x => x.body);
  });
  check('abrir a aula grava uma vez (andar entre as telas não repete)', aula.filter(b => b.p_acertou === null).length === 1 && aula[0].p_ref === 'dez', JSON.stringify(aula));
  check('responder grava que acertou', aula.filter(b => b.p_acertou === true).length === 1 && aula.length === 2, JSON.stringify(aula));

  // O card com as opções cabe no celular
  await montar(s10, gerente, { cracha: true });
  const larg = await page.evaluate(() => { const c = document.querySelector('#foco-dia-home-card .foco-dia'); return c ? c.getBoundingClientRect().right : 9999; });
  check('o card com as opções cabe no celular (390 px)', larg <= 390, larg);

  check('nenhum erro de JS', erros.length === 0, erros.join(' | '));
  await ctx.close();
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
