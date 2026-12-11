// Simular 5x2 — dias seguidos atravessando as semanas (11/12/2026).
//
// "Tem funcionários com 7 dias, e como ela vê por semana, não se atentou que de uma semana pra
// outra deu 7 dias pra próxima folga" (Nova América, ESCALA RENATINHA: 12 pessoas de 7 a 10
// dias). O ponto grave existia, mas só em texto e só dentro do plano. Agora:
//  - a conta começa na semana da Escala ANTES do plano (aqui: 6x1 com folga na segunda);
//  - a grade mostra "N→" (dias que a pessoa já vem trabalhando) e pinta o 7º dia em diante;
//  - cada pessoa ganha a troca de folga que resolve ("Aplicar"), e "🔧 Corrigir" faz todas;
//  - a aba da semana ganha ⚠ quando a sequência passa por ela;
//  - a troca nunca mexe na folga de domingo e mantém 2 folgas por semana.
//
// (arnês copiado de e2e_sim5x2_avisos.js)
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

// Equipe pequena e conhecida. Hoje todos fazem 6x1 com folga na segunda, 08:00–17:24
// (8h24 líquidas = 42h em 5 dias, a âncora da regra).
const H = { entrada: '08:00', saida: '17:24' };
const seisPorUm = st => ['FOLGA', st, st, st, st, st, st];
const EQUIPE = [
  { id: 'a', nome: 'Ana Souza',   setor: 'Salão',   sexo: 'F', st: 'PRESENTE' },
  { id: 'b', nome: 'Bruno Lima',  setor: 'Salão',   sexo: 'M', st: 'PRESENTE' },
  { id: 'c', nome: 'Carla Dias',  setor: 'Cozinha', sexo: 'F', st: 'HORISTA' },
  { id: 'd', nome: 'Davi Rocha',  setor: 'Cozinha', sexo: 'M', st: 'PRESENTE' },
  { id: 'e', nome: 'Eva Martins', setor: 'Bar',     sexo: 'F', st: 'PRESENTE' },
];
const semana = (extra) => ({ brutos: Array(7).fill(0), funcs: EQUIPE.map(f => ({
  id: f.id, nome: f.nome, setor: f.setor, sexo: f.sexo, turno: 'MANHÃ', horario: '15:00-23:00',
  dias: seisPorUm(f.st), horario_dias: Array.from({ length: 7 }, () => ({ ...H })), ...(extra && extra[f.id]) })) });
// A semana ANTES do plano (48) é 6x1 com a folga no domingo: desde 11/12/2026 a conta dos
// dias seguidos começa nela, e o 6x1 com folga só na segunda deixava o plano com 7 a 9 dias
// seguidos na virada (era irregular de verdade — a tela é que não via).
const semanaAntes = () => { const s = semana(); s.funcs.forEach(f => { f.dias = f.dias.slice(); f.dias[6] = 'FOLGA'; if (f.dias[0] === 'FOLGA') f.dias[0] = f.dias[1]; }); return s; };
function allDataInicial() {
  // 48 = 07/12 (esta semana). 49 ainda não existe. 50 e 52 JÁ existem (há loja com
  // semanas de 2027 criadas) — e o Davi tem férias marcadas na 50.
  const ferias = semana(); const dv = ferias.funcs.find(f => f.id === 'd');
  dv.dias = ['FOLGA', 'PRESENTE', 'FÉRIAS', 'FÉRIAS', 'PRESENTE', 'PRESENTE', 'PRESENTE'];
  // Eva já folga no domingo na semana de antes (é com ela que a virada depois do plano é testada).
  const s48 = semana(); s48.funcs.find(f => f.id === 'e').dias = ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA'];
  return { '47': semana(), '48': s48, '50': ferias, '52': semana() };
}
const USUARIOS = [
  { nome: 'Gil Gerente', senha: '1', cargo: 'gerente', loja: 'BANGU' },
  { nome: 'Sueli Sub',   senha: '1', cargo: 'sub_gerente', loja: 'BANGU' },
  { nome: 'Gina Outra',  senha: '1', cargo: 'gerente', loja: 'CAXIAS' },
  { nome: 'Mário Mestre', senha: '1', cargo: 'mestre', loja: 'GERAL' },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-07T10:00:00-03:00');
  let allData = allDataInicial();
  const escritas = [], patches = [], auditorias = [], cenarios = [];
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', async r => {
    const req = r.request(), url = req.url(), m = req.method();
    const corpo = () => { try { return JSON.parse(req.postData() || '{}'); } catch (e) { return {}; } };
    if (/rpc\/verificar_login/.test(url)) {
      const b = corpo();
      const u = USUARIOS.filter(x => x.nome === b.p_nome && x.senha === b.p_senha).map(({ senha, ...x }) => x);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(u) });
    }
    if (m !== 'GET') escritas.push({ metodo: m, url: url.split('/rest/v1/')[1].split('?')[0] });
    if (/gn_comissoes/.test(url)) {
      if (m === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ all_data: allData }]) });
      if (m === 'PATCH') { const b = corpo(); patches.push(b); allData = b.all_data; return r.fulfill({ status: 204, body: '' }); }
    }
    if (/gn_chk_auditoria/.test(url) && m === 'POST') { auditorias.push(corpo()); return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' }); }
    if (/gn_escala_simulacao/.test(url)) {
      if (m === 'POST') { cenarios.push(corpo()); return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' }); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof abrirSim5x2 === 'function' && typeof window.gnSim5x2Pontos === 'function'; }
    catch (e) { return false; } }, { timeout: 30000 });

  const abrir = async (loja) => {
    await page.evaluate(({ loja, s }) => {
      LOJA = loja; usuarioLogado = { nome: 'Caixa da Loja', cargo: 'caixa' };
      comissoesWeekIdx = 48; comissoesWD = JSON.parse(JSON.stringify(s));
      _sim5x2 = null;
    }, { loja, s: allData['48'] });
    await page.evaluate(() => abrirSim5x2());
    await page.waitForFunction(() => { const e = document.getElementById('sim5x2-corpo'); return e && /Efetivar a escala/.test(e.textContent); }, { timeout: 20000 });
  };
  const txt = () => page.evaluate(() => document.getElementById('sim5x2-corpo').textContent.replace(/\s+/g, ' ').trim());
  const botao = () => page.evaluate(() => { const b = [...document.querySelectorAll('#sim5x2-corpo button')].find(x => /Validar e efetivar/.test(x.textContent)); return b ? !b.disabled : null; });
  const FOLGAS = { 0: [0, 6], 1: [1, 2], 2: [3, 4], 3: [0, 1], 4: [5, 6] };
  const temBloqueio = () => page.evaluate(() => { const e = document.getElementById('sim5x2-bloqueio'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; });

  const NA = JSON.parse(require('fs').readFileSync(CAMINHOS.fix('sim5x2_nova_america_1112.json'), 'utf8'));

  // ── 1. A conta pura, com o plano real da Nova América ──────────────────
  const pura = await page.evaluate((NA) => {
    const W = window, LIM = W.GN_SIM5X2_MAX_SEGUIDOS;
    const ruins = sem => { const r = []; for (let i = 0; i < 52; i++) { const m = W.gnSim5x2DiasSeguidos(W.gnSim5x2SequenciaCompleta(sem, null), i).max; if (m > LIM) r.push(m); } return r; };
    const antes = ruins(NA);
    const sem = JSON.parse(JSON.stringify(NA));
    let mexeuDomingo = false, foraDe2 = false;
    for (let v = 0; v < 3; v++) for (let i = 0; i < 52; i++) {
      const q = W.gnSim5x2QuebrarSeguidos(sem, i, null, null); if (!q) continue;
      if (q.de === 6 || q.para === 6) mexeuDomingo = true;
      sem[q.k][i] = sem[q.k][i].filter(d => d !== q.de).concat(q.para).sort((a, b) => a - b);
    }
    sem.forEach(s => Object.keys(s).forEach(i => { if (s[i].length !== 2) foraDe2 = true; }));
    const domIgual = NA.every((s, k) => Object.keys(s).every(i => s[i].includes(6) === sem[k][i].includes(6)));
    // `desde`: a sequência que fica toda na semana de antes não conta
    const so = W.gnSim5x2DiasSeguidos([{ 0: [] }, { 0: [0, 3] }], 0, 7);
    const encosta = W.gnSim5x2DiasSeguidos([{ 0: [0] }, { 0: [3, 4] }], 0, 7);
    const cont = W.gnSim5x2ContagemDias([{ 0: [0] }, { 0: [3, 4] }], 0);
    return { antes, depois: ruins(sem), mexeuDomingo, foraDe2, domIgual, so, encosta, cont };
  }, NA);
  check('Nova América (11/12): 12 pessoas acima de 6 dias seguidos, de 7 a 10', pura.antes.length === 12 && Math.min(...pura.antes) === 7 && Math.max(...pura.antes) === 10, JSON.stringify(pura.antes));
  check('a troca sugerida resolve todas (ninguém acima de 6)', pura.depois.length === 0, JSON.stringify(pura.depois));
  check('sem mexer em domingo nenhum e com 2 folgas em toda semana', !pura.mexeuDomingo && pura.domIgual && !pura.foraDe2);
  check('a sequência que fica só na semana de antes não conta (7 dias lá, mas o plano começa com folga): sobra a do plano, 3 (sex a dom)', pura.so.max === 3, JSON.stringify(pura.so));
  check('a que vem de antes e entra no plano conta inteira (ter→qua = 9)', pura.encosta.max === 9 && pura.encosta.ini === 1, JSON.stringify(pura.encosta));
  check('contagem dia a dia: 0 na folga, 1, 2, 3…', JSON.stringify(pura.cont) === JSON.stringify([0,1,2,3,4,5,6,7,8,9,0,0,1,2]), JSON.stringify(pura.cont));

  // ── 1b. "Fez a primeira semana e colocou no automático" ─────────────────
  // As abas 2–4 dela não vinham da Sem 1 (ficaram de antes). Acompanhando a Sem 1 dela
  // (gnSim5x2SeguirSem1), ninguém passa de 6 e todo mundo tem o domingo de direito.
  const acomp = await page.evaluate((NA) => {
    const W = window, LIM = W.GN_SIM5X2_MAX_SEGUIDOS;
    const SX = 'MMMMFMMMMMMMMMMFFFMMMMMMFFFFMMMMMFFFMMFFMMFFMMMFMMMM';
    const funcs = SX.split('').map((x, i) => ({ nome: 'P' + i, sexo: x }));
    const seg = W.gnSim5x2SeguirSem1(funcs, NA[0], 4, null);
    let acima = 0; for (let i = 0; i < 52; i++) if (W.gnSim5x2DiasSeguidos(W.gnSim5x2SequenciaCompleta(seg, null), i).max > LIM) acima++;
    const sem1 = Object.keys(NA[0]).every(i => JSON.stringify(seg[0][i]) === JSON.stringify(NA[0][i].slice().sort((a, b) => a - b)));
    return { acima, sem1, dom: W.gnSim5x2DomingoMes(funcs, seg).filter(x => x.ok === false).length,
      duas: seg.every(s => Object.values(s).every(f => f.length === 2)), ed: W.gnSim5x2Editadas(funcs, NA, null) };
  }, NA);
  check('acompanhando a Sem 1 da Nova América: 0 acima de 6 dias, domingo de todos em dia, 2 folgas sempre', acomp.acima === 0 && acomp.dom === 0 && acomp.duas, JSON.stringify(acomp));
  check('e a Sem 1 fica exatamente como a gerente deixou', acomp.sem1);
  check('cenário salvo antes: as abas 2–4 dela são reconhecidas como mexidas à mão (não mudam sozinhas ao abrir)', JSON.stringify(acomp.ed) === '[1,2,3]', JSON.stringify(acomp.ed));

  // ── 2. Na tela: a semana de antes é 6x1 com folga na segunda ────────────
  await abrir('Bangu');
  // Plano de 2 semanas a partir de 14/12. Na 1ª, Bruno folga sex/sáb: vem trabalhando desde
  // ter 08/12 (6 dias) e só para na sex 18/12 = 10 seguidos. Ana: seg/ter na 1ª e sáb/dom na
  // 2ª — dentro do plano, de qua 16/12 a sex 25/12 = 10.
  const PLANO = [
    { 0: [0, 1], 1: [4, 5], 2: [0, 1], 3: [0, 2], 4: [0, 6] },
    { 0: [5, 6], 1: [0, 6], 2: [0, 1], 3: [0, 2], 4: [0, 6] },
  ];
  await page.evaluate(p => { _sim5x2UsarSemanas(JSON.parse(JSON.stringify(p))); _sim5x2.semEfetivar = 49; _sim5x2.semAtiva = 0; _sim5x2.folgas = _sim5x2.semanas[0]; renderSim5x2(); }, PLANO);
  let t = await txt();
  const g = await page.evaluate(() => _sim5x2PontosAtuais().graves.filter(x => x.tipo === 'seguidos').map(x => x.msg));
  check('Bruno: 10 dias seguidos vindo da escala de antes do plano (08/12 a 17/12) — grave', g.some(m => /Bruno Lima: 10 dias seguidos .*08\/12 a 17\/12.*semana anterior ao plano/.test(m)), JSON.stringify(g));
  check('Ana: 10 dias seguidos dentro do plano (16/12 a 25/12) — grave', g.some(m => /Ana Souza: 10 dias seguidos de trabalho \(16\/12 a 25\/12\)/.test(m)), JSON.stringify(g));
  check('o grave já diz a troca que resolve', g.every(m => /Sugestão — Sem \d: folga de/.test(m)), JSON.stringify(g));
  check('o efetivar trava', await botao() === false);
  check('quadro vermelho acima da grade com quantos e o botão 🔧 Corrigir', /2 pessoas passam de 6 dias seguidos/.test(t) && /Corrigir: trocar 1 folga de cada um/.test(t), (t.match(/🚨[^]{0,200}/) || [''])[0]);
  const grade = await page.evaluate(() => {
    const linhas = [...document.querySelectorAll('#sim5x2-corpo div')].filter(d => d.children.length > 3 && /Bruno Lima/.test(d.children[0].textContent || '') && d.children[0].children.length === 0);
    const l = linhas[0]; if (!l) return null;
    const bts = [...l.querySelectorAll('button')];
    return { vem: l.children[1].textContent.trim(), vemCor: l.children[1].style.color,
      vermelhos: bts.map(b => /dc2626/.test(b.getAttribute('style')) || /rgb\(220, 38, 38\)/.test(b.style.borderColor)),
      titulo: bts[3] && bts[3].title };
  });
  check('Sem 1: Bruno aparece com "6→" (chega com 6 dias da semana anterior), em vermelho', grade && grade.vem === '6→' && /220, 38, 38|dc2626/.test(grade.vemCor), JSON.stringify(grade));
  check('e seg a qui (7º ao 10º dia) com borda vermelha; sex/sáb (folga) e dom não', grade && JSON.stringify(grade.vermelhos) === JSON.stringify([true, true, true, true, false, false, false]), JSON.stringify(grade && grade.vermelhos));
  check('segurar o dedo diz qual dia seguido é (qui = 10º)', grade && /10º dia seguido/.test(grade.titulo || ''), grade && grade.titulo);
  check('linha do Bruno: "10 dias seguidos: 08/12 a 17/12 (vem da escala de antes do plano)" + botão Aplicar', /10 dias seguidos: 08\/12 a 17\/12 \(vem da escala de antes do plano\)/.test(t) && /Aplicar: Sem 1: folga de/.test(t));
  const abas = await page.evaluate(() => [...document.querySelectorAll('#sim5x2-corpo button')].filter(b => /^Sem \d/.test(b.textContent.trim())).map(b => b.textContent.replace(/\s+/g, ' ').trim()));
  check('as duas abas ganham ⚠ (a sequência da Ana atravessa as duas)', abas.length === 2 && abas.every(a => /⚠/.test(a)), JSON.stringify(abas));
  await page.evaluate(() => _sim5x2AbrirSemana(1));
  const vemAna = await page.evaluate(() => {
    const l = [...document.querySelectorAll('#sim5x2-corpo div')].find(d => d.children.length > 3 && /Ana Souza/.test(d.children[0].textContent || '') && d.children[0].children.length === 0);
    return l ? l.children[1].textContent.trim() : null; });
  check('Sem 2: Ana chega com "5→" (qua a dom da 1ª semana)', vemAna === '5→', vemAna);

  // ── 3. Aplicar a troca de uma pessoa ────────────────────────────────────
  await page.evaluate(() => _sim5x2AplicarQuebra(1));
  let s = await page.evaluate(() => ({ b: _sim5x2.semanas.map(x => x[1]), g: _sim5x2PontosAtuais().graves.filter(x => x.tipo === 'seguidos').map(x => x.msg) }));
  check('Aplicar resolve o Bruno: some o grave dele, continua com 2 folgas e o domingo como estava', !s.g.some(m => /Bruno/.test(m)) && s.b.every(f => f.length === 2) && s.b[1].includes(6) && !s.b[0].includes(6), JSON.stringify(s));
  check('e a Ana continua cobrada', s.g.some(m => /Ana Souza/.test(m)));

  // ── 4. 🔧 Corrigir todos ────────────────────────────────────────────────
  await page.evaluate(() => _sim5x2CorrigirSeguidos());
  t = await txt();
  s = await page.evaluate(() => ({ g: _sim5x2PontosAtuais().graves.map(x => x.msg), a: _sim5x2.semanas.map(x => x[0]) }));
  check('Corrigir: nenhum grave de dias seguidos e o aviso verde diz quantas trocas', !s.g.some(m => /dias seguidos/.test(m)) && /folga\(s\) trocada\(s\) — ninguém passa mais de 6 dias seguidos/.test(t), JSON.stringify(s.g));
  check('o domingo da Ana ficou onde estava (só na Sem 2) e 2 folgas em cada', !s.a[0].includes(6) && s.a[1].includes(6) && s.a.every(f => f.length === 2), JSON.stringify(s.a));
  check('quadro vermelho some e o efetivar libera', !/pessoas? passa(m)? de 6 dias seguidos/.test(t) && await botao() === true);
  check('mexer numa folga à mão tira o aviso verde', await page.evaluate(() => { _sim5x2Toggle(4, 2); _sim5x2Toggle(4, 2); return !document.getElementById('sim5x2-seguidos-aviso'); }));

  // ── 5. Virada do plano pro automático continua cobrada ──────────────────
  const vir = await page.evaluate(() => {
    // Eva (folgou dom 13/12): qui/sex na Sem 1, seg/ter na Sem 2. Dentro do plano tudo certo;
    // quando o revezamento volta pra Sem 1, são qua a dom da Sem 2 + seg a qua = 8.
    const s = [{ 0: [0, 6], 1: [0, 5], 2: [0, 1], 3: [0, 2], 4: [3, 4] }, { 0: [0, 6], 1: [0, 5], 2: [0, 1], 3: [0, 2], 4: [0, 1] }];
    _sim5x2.funcs[4].sexo = '';   // sem sexo: o ciclo só repete as abas
    _sim5x2UsarSemanas(s); renderSim5x2();
    return _sim5x2PontosAtuais().graves.filter(x => x.tipo === 'seguidos').map(x => x.msg);
  });
  check('Eva seg/ter na Sem 2 e qui/sex na volta da Sem 1: 8 dias, grave "depois do plano"', vir.length === 1 && /Eva Martins: 8 dias seguidos .*continua sozinho depois do plano/.test(vir[0]), JSON.stringify(vir));

  // ── 6. Cobertura por setor no 🔧 Corrigir (só aviso — dá pra efetivar) ──
  // Cozinha de 2 (A e B). A: seg/ter na Sem 1 e sáb/dom na Sem 2 = 10 seguidos. A troca mais
  // perto (ter → sáb da Sem 1) deixa a cozinha sem ninguém no sábado quando B folga sábado.
  const cobP = await page.evaluate(() => {
    const W = window, F = [{ nome: 'A', setor: 'Cozinha' }, { nome: 'B', setor: 'Cozinha' }, { nome: 'C', setor: 'Salão' }];
    const comSaida = [{ 0: [0, 1], 1: [2, 5], 2: [0, 6] }, { 0: [5, 6], 1: [2, 5], 2: [0, 6] }];
    const semSaida = [{ 0: [0, 1], 1: [2, 5], 2: [0, 6] }, { 0: [5, 6], 1: [0, 1], 2: [0, 6] }];
    return { cego: W.gnSim5x2QuebrarSeguidos(comSaida, 0, null, null), olha: W.gnSim5x2QuebrarSeguidos(comSaida, 0, null, null, F),
             sem: W.gnSim5x2QuebrarSeguidos(semSaida, 0, null, null, F) };
  });
  check('sem olhar o setor, a troca mais perto seria ter → sáb da Sem 1 (cozinha vazia no sábado)', cobP.cego.k === 0 && cobP.cego.para === 5, JSON.stringify(cobP.cego));
  check('olhando o setor, troca outra folga que também resolve e deixa alguém na cozinha', cobP.olha.ok && !cobP.olha.vazio && !(cobP.olha.k === 0 && cobP.olha.para === 5) && cobP.olha.ficam >= 1, JSON.stringify(cobP.olha));
  check('sem saída: aplica a que resolve e devolve o aviso (Cozinha vazia)', cobP.sem.ok && cobP.sem.vazio && cobP.sem.setor === 'Cozinha', JSON.stringify(cobP.sem));

  // Na tela: Carla e Davi são a cozinha; nenhuma troca resolve a Carla sem esvaziar a cozinha.
  const tela6 = await page.evaluate(() => {
    _sim5x2EscalaAll = null;   // sem semana de antes: o caso é só a cozinha
    _sim5x2.funcs.forEach(f => { f.sexo = ''; });
    _sim5x2UsarSemanas([{ 0: [0, 6], 1: [0, 1], 2: [0, 1], 3: [2, 5], 4: [0, 6] }, { 0: [0, 6], 1: [0, 1], 2: [5, 6], 3: [0, 1], 4: [0, 6] }]);
    _sim5x2.semAtiva = 0; _sim5x2.folgas = _sim5x2.semanas[0]; renderSim5x2();
    const ruins = Object.keys(_sim5x2Seguidos().porI).filter(i => _sim5x2Seguidos().porI[i].ruim);
    const btn = (document.getElementById('sim5x2-corpo').textContent.match(/Aplicar: [^]*?(?=\s{2}|$)/) || [''])[0];
    _sim5x2CorrigirSeguidos();
    const pts = _sim5x2PontosAtuais();
    const av = document.getElementById('sim5x2-seguidos-aviso');
    return { ruins, btn, graves: pts.graves.map(g => g.msg), aten: pts.atencao.filter(a => a.tipo === 'cobertura').map(a => a.msg),
      aviso: av ? av.textContent.replace(/\s+/g, ' ') : '', cor: av ? av.getAttribute('style') : '' };
  });
  check('antes de corrigir, o botão da Carla já avisa: "⚠ Cozinha fica sem ninguém"', tela6.ruins.includes('2') && /Cozinha fica sem ninguém/.test(tela6.btn), JSON.stringify(tela6));
  check('Corrigir resolve os dias seguidos (nenhum grave)', !tela6.graves.some(m => /dias seguidos/.test(m)), JSON.stringify(tela6.graves));
  check('e avisa em amarelo, com o setor e o dia: "Carla Dias: Cozinha fica sem ninguém no sábado da Sem 1"', /troca\(s\) apertam um setor/.test(tela6.aviso) && /Carla Dias: Cozinha fica sem ninguém na sábado da Sem 1/.test(tela6.aviso) && /b45309/.test(tela6.cor), tela6.aviso);
  check('vira ponto de ATENÇÃO (não grave)', tela6.aten.length === 1 && /Cozinha fica sem ninguém/.test(tela6.aten[0]), JSON.stringify(tela6.aten));
  check('e o efetivar continua liberado', await botao() === true);
  const limpa = await page.evaluate(() => { _sim5x2AbrirSemana(0); _sim5x2Toggle(4, 2); _sim5x2Toggle(4, 2); return _sim5x2PontosAtuais().atencao.filter(a => a.tipo === 'cobertura').length; });
  check('mexer à mão na semana tira o aviso da troca (a tabela da aba mostra a cobertura de agora)', limpa === 0, limpa);

  // ── 7. Setor sem ninguém por folga posta À MÃO (só atenção, dá pra efetivar) ──
  // Carla e Davi (a cozinha toda) folgam juntos na quinta da Sem 2. Salão (Ana/Bruno) não
  // coincide; Eva é sozinha no Bar (toda folga dela esvazia o setor — não conta).
  const PLANO7 = [{ 0: [0, 6], 1: [1, 5], 2: [0, 6], 3: [1, 5], 4: [0, 6] }, { 0: [0, 6], 1: [1, 5], 2: [3, 6], 3: [3, 5], 4: [0, 6] }];
  const pura7 = await page.evaluate(P => window.gnSim5x2SetoresVazios(_sim5x2.funcs, P), PLANO7);
  check('pura: acha só a cozinha na quinta da Sem 2 (setor de 1 pessoa e "—" ficam fora)',
    pura7.length === 1 && pura7[0].k === 1 && pura7[0].dia === 3 && pura7[0].setor === 'Cozinha' && pura7[0].nomes.join() === 'Carla Dias,Davi Rocha', JSON.stringify(pura7));
  const tela7 = await page.evaluate(P => {
    _sim5x2EscalaAll = null; _sim5x2UsarSemanas(JSON.parse(JSON.stringify(P)));
    _sim5x2.semAtiva = 1; _sim5x2.folgas = _sim5x2.semanas[1]; renderSim5x2();
    const pts = _sim5x2PontosAtuais();
    return { graves: pts.graves.map(g => g.msg), vaz: pts.atencao.filter(a => a.tipo === 'setor_vazio').map(a => a.msg),
      tela: document.getElementById('sim5x2-corpo').textContent.replace(/\s+/g, ' ') };
  }, PLANO7);
  check('nenhum ponto grave (o caso é só a cobertura)', tela7.graves.length === 0, JSON.stringify(tela7.graves));
  check('vira ponto de atenção com setor, dia, semana e quem folga',
    tela7.vaz.length === 1 && tela7.vaz[0] === 'Cozinha fica sem ninguém — quinta (Sem 2): os 2 do setor folgam juntos (Carla Dias, Davi Rocha).', JSON.stringify(tela7.vaz));
  check('e aparece na tela', /Cozinha fica sem ninguém — quinta \(Sem 2\)/.test(tela7.tela));
  check('o efetivar continua liberado', await botao() === true);
  const dedup = await page.evaluate(() => {
    _sim5x2.cobertura = [{ k: 1, dia: 3, setor: 'Cozinha', vazio: true, msg: 'Davi Rocha: Cozinha fica sem ninguém na quinta da Sem 2 (troca do 🔧 Corrigir).' }];
    const n = _sim5x2PontosAtuais().atencao.filter(a => /Cozinha fica sem ninguém/.test(a.msg)).length;
    _sim5x2.cobertura = []; return n;
  });
  check('o que o 🔧 já avisou não sai duas vezes', dedup === 1, dedup);
  const corrigido = await page.evaluate(() => { _sim5x2Toggle(2, 3); _sim5x2Toggle(2, 4);
    return _sim5x2PontosAtuais().atencao.filter(a => a.tipo === 'setor_vazio').length; });
  check('mudar a folga da Carla pra sexta tira o aviso na hora', corrigido === 0, corrigido);

  // ── 8. ☀ Revezar e "acompanhar a Sem 1" não juntam folga dentro do setor ──
  // ASG (Ana, Bia) e Copa (Caio, Davi) com 2 pessoas; Eva e Fábio sozinhos no Salão/Bar. Na
  // ordem Ana, Eva, Bia o código antigo dava a turma 0 pras duas da ASG (mesmo domingo) e
  // completava a folga de semana com "o dia mais fraco" — o mesmo pra todo mundo.
  const rev8 = await page.evaluate(() => {
    const F = [{ nome: 'Ana', setor: 'ASG', sexo: 'F' }, { nome: 'Eva', setor: 'Salão', sexo: 'F' }, { nome: 'Bia', setor: 'ASG', sexo: 'F' },
               { nome: 'Caio', setor: 'Copa', sexo: 'M' }, { nome: 'Fábio', setor: 'Bar', sexo: 'M' }, { nome: 'Davi', setor: 'Copa', sexo: 'M' }];
    const base = { 0: [1, 6], 1: [2, 6], 2: [2, 6], 3: [3, 6], 4: [0, 6], 5: [4, 6] };
    const R = window.gnSim5x2RevezarDomingos(F, base, 4, null);
    const domMes = window.gnSim5x2DomingoMes(F, R).filter(x => x.ok === false).map(x => x.nome);
    const doisFolgas = R.every(sem => F.every((f, i) => (sem[i] || []).length === 2));
    const seg = Math.max(...F.map((f, i) => window.gnSim5x2DiasSeguidos(R, i).max));
    const domPorSemana = R.map(sem => F.filter((f, i) => (sem[i] || []).includes(6)).length);
    // Acompanhar: a Sem 1 da gerente deixa a Copa sem ninguém na sexta (Caio e Davi folgam 4) —
    // escolha dela, que tem de continuar; o resto não pode criar setor vazio novo.
    const base2 = { 0: [1, 6], 1: [2, 6], 2: [3, 5], 3: [4, 5], 4: [0, 6], 5: [4, 6] };
    const S = window.gnSim5x2SeguirSem1(F, base2, 4, null);
    return { vaz: window.gnSim5x2SetoresVazios(F, R), doisFolgas, domMes, seg, domPorSemana,
      vazS: window.gnSim5x2SetoresVazios(F, S), sem1: JSON.stringify(S[0]) === JSON.stringify(base2),
      copaSexta: S.map(sem => (sem[3] || []).includes(4) && (sem[5] || []).includes(4)),
      segS: Math.max(...F.map((f, i) => window.gnSim5x2DiasSeguidos(S, i).max)) };
  });
  check('Revezar: nenhum setor de 2 fica sem ninguém em nenhum dia do mês', rev8.vaz.length === 0, JSON.stringify(rev8.vaz));
  check('Revezar: todo mundo continua com 2 folgas por semana', rev8.doisFolgas);
  check('Revezar: domingo de direito no mês continua certo pra todos', rev8.domMes.length === 0, JSON.stringify(rev8.domMes));
  check('Revezar: ninguém passa de 6 dias seguidos', rev8.seg <= 6, rev8.seg);
  check('Revezar: domingo da loja continua espalhado (ninguém fica com o domingo vazio de gente)', rev8.domPorSemana.every(n => n <= 3), JSON.stringify(rev8.domPorSemana));
  check('Acompanhar: a Sem 1 fica exatamente como a gerente deixou', rev8.sem1);
  check('Acompanhar: o único setor vazio é o que a gerente já deixou na Sem 1 (Copa na sexta) — não é "corrigido"',
    rev8.vazS.every(v => v.setor === 'Copa' && v.dia === 4) && rev8.copaSexta.every(Boolean), JSON.stringify(rev8.vazS));
  check('Acompanhar: ninguém passa de 6 dias seguidos', rev8.segS <= 6, rev8.segS);

  check('nada foi gravado (só simulação)', escritas.filter(e => e.metodo !== 'GET' && !/gn_escala_simulacao/.test(e.url)).length === 0, JSON.stringify(escritas));
  check('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
