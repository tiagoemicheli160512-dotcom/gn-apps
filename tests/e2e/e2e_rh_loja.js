// 👥 RH da loja (13/12/2026) — parte 1, só leitura: faltas, atestados, suspensões, avaliação e
// experiência por funcionário, num botão da Home (gn-rh-loja.js).
//
// O que este teste mede:
//   1. a REGRA (calcular), com uma Escala montada: conta só as 8 semanas e só até hoje; atestado
//      em dias seguidos é UMA ocasião; quem saiu da loja (lápide _removidoEm) não aparece; nome
//      trocado (_nomesAnteriores) soma no nome de hoje; "pede atenção" pelos 4 motivos e na ordem
//      do peso; avaliação pela mesma conta do app Avaliações; aviso de Escala sem marcação;
//   2. o BOTÃO e a TELA na Home: quem vê (gerente/sub da loja, mestre na loja escolhida), quem não
//      vê (outros cargos, Maglia, mestre em "Todas as lojas"); a consulta pede só as 8 semanas e
//      não grava nada; nome vindo do banco não vira HTML; o atestado não mostra motivo nem foto;
//      a ficha abre ao tocar; cabe no celular.
//
// Contraprova: no origin/main não existe gn-rh-loja.js — a suíte para em "a Home carregou".
//
// A parte 1 roda também sem navegador: RH_SO_LOGICA=1 node tests/e2e/e2e_rh_loja.js
const CAMINHOS = require('../_env');
const path = require('path');

let ok = 0, falhou = 0;
const check = (n, c, extra) => {
  console.log((c ? 'OK: ' : 'FALHOU: ') + n);
  if (!c && extra) console.log('      ' + extra);
  c ? ok++ : falhou++;
};

const HOJE = '2026-12-10';   // quinta da semana de índice 48 (07/12–13/12): sexta a domingo ainda não contam

// Escala montada pelas semanas (índice do COMISSOES_CAL). P = presente, F = falta, A = atestado,
// S = suspensão, L = folga, J = justificativa.
function ESCALA() {
  const D = { P: 'PRESENTE', F: 'FALTA', A: 'ATESTADO', S: 'SUSPENSÃO', L: 'FOLGA', J: 'JUSTIFICATIVA' };
  const dias = s => s.split('').map(c => D[c]);
  const f = (nome, s, extra) => Object.assign({ nome, setor: 'Salão', tipo: 'CLT / MENSALISTA', dias: dias(s) }, extra || {});
  const semana = (funcs) => ({ funcs });
  const base = n => [
    f('Ana Faltosa', 'PPPPPLL'), f('Bia Atestado', 'PPPPPLL'), f('Caio Suspenso', 'PPPPPLL'),
    f('Duda Tranquila', 'PPPPPLL'), f('Edu Novo Nome', 'PPPPPLL', n >= 47 ? { _nomesAnteriores: ['Edu Velho'] } : {}),
  ];
  const all = {};
  // Índice 40 (12/10) está FORA da janela (8 semanas = 41..48): falta dela não conta.
  all['40'] = semana([f('Ana Faltosa', 'FFFFFLL'), f('Duda Tranquila', 'FFFPPLL')]);
  for (let i = 41; i <= 48; i++) all[String(i)] = semana(base(i));
  // Ana: 1 falta na 43, 1 na 46, 1 na 49 (quarta) → 3 em 8 semanas. A falta de sábado da 49 é
  // futura (hoje é quinta) e não conta.
  all['42'].funcs[0].dias = dias('FPPPPLL');
  all['45'].funcs[0].dias = dias('PPFPPLL');
  all['48'].funcs[0].dias = dias('PPFPPFL');
  // Bia: atestado de 3 dias seguidos atravessando a semana (domingo 22/11 + seg e ter 23–24/11)
  // = 1 vez; e mais 2 vezes avulsas → 3 ocasiões, 5 dias.
  all['43'].funcs[1].dias = dias('PPPPPLA');
  all['44'].funcs[1].dias = dias('AAPPPLL');
  all['46'].funcs[1].dias = dias('PAPPPLL');
  all['47'].funcs[1].dias = dias('PPPAPLL');
  // Caio: 2 dias de suspensão seguidos (1 vez) + foto de ADVERTÊNCIA e ATESTADO na Escala.
  all['46'].funcs[2].dias = dias('PPSSPLL');
  all['46'].funcs[2].docs = { ADVERTENCIA: 'data:image/jpeg;base64,AAAA', ATESTADO: 'data:image/jpeg;base64,BBBB' };
  // Edu tinha outro nome até a 47 e faltou 2× nas últimas 2 semanas com o nome antigo e o novo.
  for (let i = 41; i <= 46; i++) all[String(i)].funcs[4].nome = 'Edu Velho';
  all['47'].funcs[4].dias = dias('PFPPPLL');
  all['46'].funcs[4].dias = dias('PPPPPLL');
  all['48'].funcs[4].dias = dias('FPPPPLL');
  // Quem saiu: lápide anônima na semana atual (não aparece), e um demitido que só existe até a 46.
  all['45'].funcs.push(f('Fred Saiu', 'FFFFFLL'));
  all['48'].funcs.push({ id: 9, nome: '', dias: dias('PPPPPPP'), _removidoEm: 1, _removidoNome: 'Gil Lapide' });
  return all;
}
const AVALIACOES = [
  { colaborador: 'Duda Tranquila', finalizada: true, data: '2026-08-01', cargo: 'Garçom', planoAcao: 'Treinar <b>vinho</b>' },
  { colaborador: 'duda tranquilá', finalizada: true, data: '2026-11-20', cargo: 'Garçom', planoAcao: 'Melhorar a <img src=x onerror=alert(1)> pontualidade' },
  { colaborador: 'Duda Tranquila', finalizada: false, data: '2026-12-01', cargo: 'Garçom' },
  { colaborador: 'Caio Suspenso', finalizada: true, data: '2026-12-02', cargo: 'Garçom', planoAcao: '' },
];
// No node a nota vem de funções fixas; no navegador, das do app Avaliações (gnAvalPct/Faixa).
const AVAL_FIXA = { pct: av => (/Caio/.test(av.colaborador) ? 30 : 75), faixa: av => (/Caio/.test(av.colaborador) ? 'vermelho' : 'padrao') };

function CENARIOS(R, all, aval, hoje, avalFn) {
  const out = [];
  const t = (n, c, x) => out.push([n, !!c, x || '']);
  const r = R.calcular({ allData: all, avaliacoes: aval, hojeISO: hoje, aval: avalFn });
  const P = n => r.pessoas.find(p => p.nome === n);
  t('janela de 8 semanas: índices 41 a 48 (19/10 a 13/12), de 19/10 até hoje', r.janela.idxs.join(',') === '41,42,43,44,45,46,47,48' && r.janela.de === '2026-10-19' && r.janela.ate === hoje, JSON.stringify(r.janela));
  t('a equipe é a da última semana gravada: 5 pessoas (quem saiu e a lápide ficam fora)', r.pessoas.length === 5 && !P('Fred Saiu') && !r.pessoas.some(p => /Gil/.test(p.nome)), r.pessoas.map(p => p.nome).join(','));
  const ana = P('Ana Faltosa');
  t('Ana: 3 faltas (a de 12/10 e a de sábado, que ainda não chegou, não contam)', ana.faltas === 3, ana.faltas);
  t('Ana pede atenção por "3 faltas em 8 semanas"', ana.motivos.join('|') === '3 faltas em 8 semanas', ana.motivos.join('|'));
  const bia = P('Bia Atestado');
  t('Bia: 5 dias de atestado em 3 ocasiões (dias seguidos atravessando a semana = 1)', bia.atestDias === 5 && bia.atestVezes === 3, bia.atestDias + '/' + bia.atestVezes);
  t('Bia pede atenção por "atestado 3 vezes" e o motivo não diz por quê', bia.motivos.join('|') === 'atestado 3 vezes', bia.motivos.join('|'));
  const caio = P('Caio Suspenso');
  t('Caio: 2 dias de suspensão = 1 suspensão', caio.suspDias === 2 && caio.suspVezes === 1, caio.suspDias + '/' + caio.suspVezes);
  t('Caio: advertência lançada na Escala aparece em "o que já foi feito"; o atestado com foto não', caio.acoes.length === 1 && caio.acoes[0].tipo === 'ADVERTENCIA' && caio.acoes[0].semana === '2026-11-23', JSON.stringify(caio.acoes));
  t('Caio pede atenção por suspensão e avaliação vermelha', caio.motivos.join('|') === 'suspensão|avaliação 30%', caio.motivos.join('|'));
  const edu = P('Edu Novo Nome');
  t('Edu: falta com o nome antigo soma no nome de hoje; 2 nas últimas 2 semanas', edu.faltas === 2 && edu.faltasRecentes === 2 && edu.motivos.join('|') === '2 faltas nas últimas 2 semanas', JSON.stringify({ f: edu.faltas, r: edu.faltasRecentes, m: edu.motivos }));
  const duda = P('Duda Tranquila');
  t('Duda não pede atenção (as 3 faltas dela são de 12/10, fora da janela)', duda.faltas === 0 && !duda.motivos.length);
  t('avaliação: a última FINALIZADA, achada sem acento e sem caixa; plano de ação vem junto', duda.aval && duda.aval.data === '2026-11-20' && /pontualidade/.test(duda.aval.plano) && duda.aval.dias === 20, JSON.stringify(duda.aval));
  t('ordem pelo peso: Caio (4+3), Ana (9)… Ana primeiro, depois Caio, Edu, Bia', r.atencao.map(p => p.nome.split(' ')[0]).join(',') === 'Ana,Caio,Edu,Bia', r.atencao.map(p => p.nome + ':' + p.pontos).join(','));
  t('totais da loja: 5 faltas, 5 dias de atestado, 2 de suspensão', r.totais.faltas === 5 && r.totais.atestDias === 5 && r.totais.suspDias === 2, JSON.stringify(r.totais));
  t('avaliados em 90 dias: Duda (20 dias) e Caio (8 dias) = 2', r.totais.avalEmDia === 2, r.totais.avalEmDia);
  t('com faltas marcadas, não avisa Escala sem marcação', !r.totais.semMarcacao);

  // Loja com 12 pessoas e nada marcado em 8 semanas (Itaquera em 13/12): aviso.
  const limpa = {};
  for (let i = 41; i <= 48; i++) limpa[String(i)] = { funcs: Array.from({ length: 12 }, (_, k) => ({ nome: 'Pessoa ' + k, dias: Array(7).fill('PRESENTE') })) };
  const rl = R.calcular({ allData: limpa, avaliacoes: [], hojeISO: hoje, aval: avalFn });
  t('12 pessoas e nenhuma falta/atestado em 8 semanas: avisa que a Escala pode não estar sendo marcada', rl.totais.semMarcacao && rl.atencao.length === 0);
  t('ninguém avaliado: 0 de 12', rl.totais.avalEmDia === 0 && rl.totais.pessoas === 12);

  // Experiência: começou há 50 dias e a de 45 não foi feita.
  const exp = { '48': { funcs: [{ nome: 'Novata', dias: Array(7).fill('PRESENTE'), inicio_contrato: '2026-10-21', aval_exp_45: null }] } };
  const re = R.calcular({ allData: exp, avaliacoes: [], hojeISO: hoje, aval: avalFn });
  t('experiência: 50 dias desde o início do contrato', re.pessoas[0].exp && re.pessoas[0].exp.dias === 50, JSON.stringify(re.pessoas[0].exp));

  // Quem vê.
  t('gerente e sub da loja veem', R.podeVer({ cargo: 'gerente' }, 'BANGU') && R.podeVer({ cargo: 'sub_gerente' }, 'BANGU'));
  t('mestre e supervisor veem a loja escolhida', R.podeVer({ cargo: 'mestre', loja: 'GERAL' }, 'PEDREIRA') && R.podeVer({ cargo: 'supervisor', loja: 'GERAL' }, 'PEDREIRA'));
  t('garçom, caixa, compras e RH do escritório não veem', !R.podeVer({ cargo: 'garcom' }, 'BANGU') && !R.podeVer({ cargo: 'caixa' }, 'BANGU') && !R.podeVer({ cargo: 'compras', loja: 'GERAL' }, 'BANGU') && !R.podeVer({ cargo: 'rh', loja: 'GERAL' }, 'BANGU'));
  t('Maglia e "Todas as lojas" (GERAL) não têm a tela', !R.podeVer({ cargo: 'gerente' }, 'MAGLIA') && !R.podeVer({ cargo: 'mestre' }, 'GERAL'));
  return out;
}

const PUB = CAMINHOS.PUBLICO || path.resolve(__dirname, '../../public');
if (process.env.RH_SO_LOGICA) {
  require(path.join(PUB, 'gn-comissoes-calendario.js'));
  globalThis.COMISSOES_CAL = globalThis.COMISSOES_CAL || require('vm').runInThisContext(require('fs').readFileSync(path.join(PUB, 'gn-comissoes-calendario.js'), 'utf8') + ';COMISSOES_CAL');
  require(path.join(PUB, 'gn-rh-loja.js'));
  CENARIOS(globalThis.gnRhLoja, ESCALA(), AVALIACOES, HOJE, AVAL_FIXA).forEach(([n, c, x]) => check(n, c, x));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
}

const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const gravacoes = [];
  await ctx.route('**/rest/v1/**', r => {
    const m = r.request().method();
    if (m !== 'GET' && /gn_comissoes|gn_avaliacoes_colab/.test(r.request().url())) gravacoes.push(m + ' ' + r.request().url());
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));

  let carregou = false;
  for (let t = 1; t <= 4 && !carregou; t++) {
    await page.goto('file://' + HOME);
    try {
      await page.waitForFunction(() => {
        try { return Array.isArray(LOJAS_TODAS) && typeof abrirRhLoja === 'function' && !!window.gnRhLoja && Array.isArray(window.COMISSOES_CAL); }
        catch (e) { return false; }
      }, { timeout: 20000 });
      carregou = true;
    } catch (e) {}
  }
  check('a Home carregou com o RH da loja', carregou);
  if (!carregou) { await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(1); }

  // ── 1. A regra, com as contas de avaliação de verdade do app Avaliações ───────────────
  const res = await page.evaluate(({ c, e, a, hoje, fixa }) => {
    const CEN = eval('(' + c + ')'), ESC = eval('(' + e + ')');
    // No navegador a nota é a do app Avaliações; para as asserções de motivo fixamos a de
    // teste (as respostas do cenário não têm critérios), e conferimos a de verdade abaixo.
    return CEN(window.gnRhLoja, ESC(), a, hoje, eval('(' + fixa + ')'));
  }, { c: CENARIOS.toString(), e: ESCALA.toString(), a: AVALIACOES, hoje: HOJE, fixa: '{ pct: av => (/Caio/.test(av.colaborador) ? 30 : 75), faixa: av => (/Caio/.test(av.colaborador) ? "vermelho" : "padrao") }' });
  res.forEach(([n, c, x]) => check(n, c, x));
  const usaApp = await page.evaluate(() => {
    const av = { colaborador: 'X', finalizada: true, data: '2026-12-01', cargo: 'Garçom' };
    const r = gnRhLoja.calcular({ allData: { '48': { funcs: [{ nome: 'X', dias: Array(7).fill('PRESENTE') }] } }, avaliacoes: [av], hojeISO: '2026-12-10' });
    return { pct: r.pessoas[0].aval.pct, faixa: r.pessoas[0].aval.faixa, espPct: Math.round(gnAvalPct(av)), espFaixa: gnAvalFaixa(av) };
  });
  check('sem funções de teste, a nota e a faixa são as do app Avaliações (gnAvalPct/gnAvalFaixa)', usaApp.pct === usaApp.espPct && usaApp.faixa === usaApp.espFaixa, JSON.stringify(usaApp));

  // ── 2. O botão na Home ───────────────────────────────────────────────────────────────
  const modulos = (sess, ml) => page.evaluate(({ sess, ml }) => {
    session = sess; masterLoja = ml || null;
    const isMaster = sess.loja === 'GERAL' || !!(sess.permissoes || {}).master;
    renderModules(sess, isMaster);
    return [...document.querySelectorAll('#mod-list .mod-name')].map(x => x.textContent.trim());
  }, { sess, ml });
  const comPerm = { checklist: true, avaliacoes: true, comissoes: true, lojas: true };
  check('gerente da loja vê o botão "RH da loja"', (await modulos({ loja: 'BANGU', cargo: 'gerente', nome: 'G', permissoes: comPerm })).includes('RH da loja'));
  check('sub-gerente vê', (await modulos({ loja: 'BANGU', cargo: 'sub_gerente', nome: 'S', permissoes: comPerm })).includes('RH da loja'));
  check('estoquista e garçom não veem', !(await modulos({ loja: 'BANGU', cargo: 'estoquista', nome: 'E', permissoes: comPerm })).includes('RH da loja') && !(await modulos({ loja: 'BANGU', cargo: 'garcom', nome: 'X', permissoes: comPerm })).includes('RH da loja'));
  check('gerente da Maglia não vê (regra do CLAUDE.md)', !(await modulos({ loja: 'MAGLIA', cargo: 'gerente', nome: 'M', permissoes: comPerm })).includes('RH da loja'));
  check('mestre dentro de uma loja vê', (await modulos({ loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } }, 'PEDREIRA')).includes('RH da loja'));
  check('mestre em "Todas as lojas" não vê (escolhe a loja antes)', !(await modulos({ loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } })).includes('RH da loja'));
  check('compras (conta GERAL) dentro de uma loja não vê', !(await modulos({ loja: 'GERAL', cargo: 'compras', nome: 'C' }, 'PEDREIRA')).includes('RH da loja'));

  // ── 3. A tela ────────────────────────────────────────────────────────────────────────
  const abrir = (sess, ml, dados) => page.evaluate(async ({ sess, ml, e, a, dados }) => {
    const ESC = eval('(' + e + ')');
    const all = ESC();
    for (let i = 41; i <= 48; i++) all[String(i)].funcs[0].nome = '<img src=x onerror=alert(1)> Ana';
    const urls = [];
    const orig = window.gnFetchJson;
    window.gnFetchJson = async url => {
      urls.push(url);
      if (dados === 'falha') return null;
      if (/gn_comissoes/.test(url)) { const r = {}; Object.keys(all).forEach(k => { r['s' + k] = all[k]; }); return [r]; }
      if (/gn_avaliacoes_colab/.test(url)) return [{ all_data: a }];
      return [];
    };
    session = sess; masterLoja = ml || null;
    const D = window.Date, fixo = new D('2026-12-10T15:00:00');
    window.Date = class extends D { constructor(...x) { return x.length ? new D(...x) : new D(fixo); } static now() { return fixo.getTime(); } };
    try { abrirRhLoja(); await new Promise(r => setTimeout(r, 50)); }
    finally { window.gnFetchJson = orig; window.Date = D; }
    const f = document.getElementById('gn-rh-loja');
    return { html: f ? f.innerHTML : null, texto: f ? f.textContent : '', urls };
  }, { sess, ml, e: ESCALA.toString(), a: AVALIACOES, dados });

  const g = await abrir({ loja: 'BANGU', cargo: 'gerente', nome: 'G' });
  check('a tela abre com o nome da loja e o período', /RH · Bangu/.test(g.texto) && /Últimas 8 semanas · 19\/10 a 10\/12/.test(g.texto), g.texto.slice(0, 200));
  // Na tela a nota é a do app de verdade: as avaliações do cenário não têm respostas, dão 0% e
  // caem na faixa vermelha — por isso a Duda também pede atenção aqui (4 da regra + ela).
  check('mostra "Pede atenção (5)" e os totais', /Pede atenção \(5\)/.test(g.texto) && /avaliação 0%/.test(g.texto) && /5faltas/.test(g.texto.replace(/\s+/g, '')), g.texto.slice(0, 400));
  check('nome vindo do banco não vira HTML', !/<img src=x/.test(g.html) && /&lt;img src=x/.test(g.html));
  check('plano de ação vindo do banco não vira HTML', !/<img src=x onerror=alert\(1\)> pontualidade/.test(g.html) && !/<b>vinho/.test(g.html));
  check('a Escala pedida é só das 8 semanas, não o histórico todo', g.urls.some(u => /gn_comissoes\?loja=eq\.BANGU&select=/.test(u) && /s41%3Aall_data-%3E%2241%22/.test(u) && /s48/.test(u) && !/s40/.test(u) && !/s49/.test(u)), g.urls.join(' '));
  check('as avaliações vêm da loja da sessão (userKey)', g.urls.some(u => /gn_avaliacoes_colab\?loja=eq\.BANGU/.test(u)));
  check('só leitura: nenhuma rpc, nenhuma gravação', g.urls.every(u => !/rpc\//.test(u)) && gravacoes.length === 0, gravacoes.join(' '));
  check('o atestado aparece só como dias: a foto do atestado não é posta na tela', !/BBBB|data:image/.test(g.html));
  check('Caio mostra a advertência lançada na Escala', /Advertência lançada na Escala, semana de 23\/11/.test(g.texto));
  check('a ficha diz que atraso ainda não é registrado', /Atraso e conversas ainda não são registrados/.test(g.texto));

  const fichaAbre = await page.evaluate(() => {
    const p = document.querySelector('#gn-rh-loja .rhl-pessoa');
    const fi = p.querySelector('.rhl-ficha');
    const antes = fi.style.display;
    p.querySelector('.rhl-cab').click();
    return { antes, depois: fi.style.display, txt: fi.textContent };
  });
  check('a ficha começa fechada e abre ao tocar no nome', fichaAbre.antes === 'none' && fichaAbre.depois === '' && /Semana a semana/.test(fichaAbre.txt), JSON.stringify(fichaAbre).slice(0, 200));
  const larg = await page.evaluate(() => { const c = document.querySelector('#gn-rh-loja .rhl-caixa'); const r = c.getBoundingClientRect(); return { w: r.width, sw: c.scrollWidth, cw: c.clientWidth }; });
  check('a tela cabe no celular (390 px), sem rolar para o lado', larg.w <= 390 && larg.sw <= larg.cw + 1, JSON.stringify(larg));
  await page.evaluate(() => document.querySelector('#gn-rh-loja .rhl-fechar').click());
  check('e fecha', await page.evaluate(() => !document.getElementById('gn-rh-loja')));

  const m = await abrir({ loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } }, 'NORTE SHOPPING');
  check('mestre na loja escolhida: Escala pela chave da Escala (NORTE) e avaliação pela da loja (NORTE SHOPPING)', m.urls.some(u => /gn_comissoes\?loja=eq\.NORTE&/.test(u)) && m.urls.some(u => /gn_avaliacoes_colab\?loja=eq\.NORTE%20SHOPPING/.test(u)) && /RH · Norte Shopping/.test(m.texto), m.urls.join(' '));
  await page.evaluate(() => gnRhLoja.fechar());

  const nega = await abrir({ loja: 'BANGU', cargo: 'garcom', nome: 'X' });
  check('garçom chamando a função direto não abre nada nem consulta', nega.html === null && nega.urls.length === 0);

  const falha = await abrir({ loja: 'BANGU', cargo: 'gerente', nome: 'G' }, null, 'falha');
  check('consulta que não volta: avisa e não mostra número inventado', /Não deu pra carregar a Escala agora/.test(falha.texto) && !/Pede atenção/.test(falha.texto), falha.texto.slice(0, 200));
  await page.evaluate(() => gnRhLoja.fechar());

  check('nenhum erro de JS', erros.length === 0, erros.join(' | '));
  await ctx.close();
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
