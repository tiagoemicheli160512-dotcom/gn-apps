// Simular 5x2 — o que o Efetivar grava, visível na tela (10/12/2026). O dono achava que só a
// semana escolhida era gravada e as seguintes viravam cópia dela "se não tivesse nada nas 2, 3,
// 4 e 5". O certo: cada aba do plano vai pra sua semana; depois do plano o revezamento continua
// sozinho (desde 10/12/2026 — antes repetia a ÚLTIMA aba e o domingo congelava; ver
// e2e_sim5x2_continua.js); mexer na Sem 1 não muda as outras. Este teste cobra o quadro azul (#sim5x2-padrao)
// e confere que o que ele diz é o que o Efetivar de fato grava.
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
  return { '47': semana(), '48': semanaAntes(), '50': ferias, '52': semana(), '54': semana() };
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
  const A = { 0: [0, 6], 1: [1, 6], 2: [2, 6], 3: [3, 6], 4: [4, 6] };
  const B = { 0: [1, 6], 1: [0, 6], 2: [3, 6], 3: [2, 6], 4: [5, 6] };
  const C = { 0: [2, 6], 1: [3, 6], 2: [0, 6], 3: [4, 6], 4: [1, 6] };
  const quadro = () => page.evaluate(() => { const e = document.getElementById('sim5x2-padrao'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; });

  await abrir('Bangu');
  const q0 = await quadro();
  if (q0 === null) { console.log('FALHOU: não existe o quadro "O que o Efetivar grava" (contraprova esperada — é novo)'); console.log('\n0 ok, 1 falhou'); await browser.close(); process.exit(1); }
  await page.evaluate(({ A, B, C }) => { const c = o => JSON.parse(JSON.stringify(o)); _sim5x2UsarSemanas([c(A), c(A), c(B), c(C)]); _sim5x2.semEfetivar = 49; renderSim5x2(); }, { A, B, C });
  let q = await quadro();
  check('quadro: as 4 semanas, cada uma com as folgas da sua aba', /O que o Efetivar grava na Escala/.test(q) && /As 4 semanas do planejamento, cada uma com as folgas da sua aba/.test(q), q);
  check('…Sem 1 = semana de 14/12 (a base), Sem 2 = 21/12 igual à Sem 1', /Sem 1 semana de 14\/12 — a base/.test(q) && /Sem 2 semana de 21\/12 — igual à Sem 1/.test(q), q);
  check('…Sem 3 = 28/12 e Sem 4 = 04/01 acompanhando a Sem 1', /Sem 3 semana de 28\/12 — acompanha a Sem 1/.test(q) && /Sem 4 semana de 04\/01 — acompanha a Sem 1/.test(q), q);
  check('…depois do plano (11/01 em diante) o revezamento continua sozinho', /Depois do plano o revezamento continua sozinho\. Da semana de 11\/01 em diante/.test(q) && /mulheres: domingo sim, domingo não/.test(q) && /homens: um domingo de folga a cada 4 semanas/.test(q), q);
  // Desde 11/12/2026 as abas acompanham a Sem 1 (Nova América achou que era assim e não era).
  check('…avisa que mexer na Sem 1 refaz as outras, menos as mexidas à mão', /Mexer na Sem 1 refaz as outras abas — menos as mexidas à mão/.test(q), q);
  check('…e que Salvar é só rascunho', /Salvar só guarda o rascunho — a Escala não muda/.test(q), q);
  const ordem = await page.evaluate(() => { const q = document.getElementById('sim5x2-padrao'); const btn = [...document.querySelectorAll('#sim5x2-corpo button')].find(x => /Validar e efetivar/.test(x.textContent));
    return !!(q && btn && (q.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING)); });
  check('o quadro fica logo antes do botão de efetivar', ordem);
  check('planejamento do mês diz que as outras abas acompanham a Sem 1', /As outras abas acompanham esta: mexer aqui refaz as semanas 2 a 4/.test(await txt()));

  // Mexer na Sem 1 → as outras acompanham (mesmo cálculo do gnSim5x2SeguirSem1).
  let r = await page.evaluate(() => { _sim5x2AbrirSemana(0); _sim5x2Toggle(0, 0); _sim5x2Toggle(0, 2); renderSim5x2();
    const seg = window.gnSim5x2SeguirSem1(_sim5x2.funcs, _sim5x2.semanas[0], 4, _sim5x2.perfil);
    return { a: _sim5x2.semanas.map(s => (s[0] || []).join(',')), ok: [1, 2, 3].every(k => JSON.stringify(_sim5x2.semanas[k]) === JSON.stringify(seg[k])) }; });
  check('mexeu na Sem 1 (Ana qua/dom): as semanas 2 a 4 acompanharam, revezando o domingo dela', r.ok && r.a[0] === '2,6' && r.a[1] !== '2,6' && r.a[2] === '2,6', JSON.stringify(r.a));
  // Mexer na Sem 2 → ela vira ✋ e para de acompanhar.
  r = await page.evaluate(() => { _sim5x2AbrirSemana(1); const antes = JSON.stringify(_sim5x2.semanas[1][1]); _sim5x2Toggle(1, 4); _sim5x2Toggle(1, 3);
    const sem2 = JSON.stringify(_sim5x2.semanas[1]); _sim5x2AbrirSemana(0); _sim5x2Toggle(0, 2); _sim5x2Toggle(0, 2);
    const t = document.getElementById('sim5x2-corpo').textContent.replace(/\s+/g, ' ');
    return { ed: _sim5x2.editadas.slice(), igual: JSON.stringify(_sim5x2.semanas[1]) === sem2, aba: /Sem 2( ⚠)? ✋/.test(t), quadro: /Sem 2 semana de 21\/12 — ✋ mexida à mão/.test(t), aviso: /menos as mexidas à mão \(✋ Sem 2\)/.test(t) }; });
  check('mexeu na Sem 2: ela fica ✋ (aba, quadro e aviso) e a Sem 1 não refaz mais ela', JSON.stringify(r.ed) === '[1]' && r.igual && r.aba && r.quadro && r.aviso, JSON.stringify(r));
  r = await page.evaluate(() => { _sim5x2AbrirSemana(1); const t = document.getElementById('sim5x2-editada'); const tem = !!t && /mexida à mão/.test(t.textContent);
    _sim5x2VoltarAcompanhar(1); const seg = window.gnSim5x2SeguirSem1(_sim5x2.funcs, _sim5x2.semanas[0], 4, _sim5x2.perfil);
    return { tem, ed: _sim5x2.editadas.length, ok: JSON.stringify(_sim5x2.semanas[1]) === JSON.stringify(seg[1]), some: !document.getElementById('sim5x2-editada') }; });
  check('na Sem 2 ✋: "↺ Voltar a acompanhar a Sem 1" volta ela pro cálculo da Sem 1', r.tem && r.ed === 0 && r.ok && r.some, JSON.stringify(r));
  await page.evaluate(({ A, B, C }) => { const c = o => JSON.parse(JSON.stringify(o)); _sim5x2UsarSemanas([c(A), c(A), c(B), c(C)]); _sim5x2.semEfetivar = 49; renderSim5x2(); }, { A, B, C });

  // 5 semanas: muda a semana em que o automático começa.
  await page.evaluate(() => _sim5x2SetNSemanas(5));
  q = await quadro();
  check('com 5 semanas: Sem 5 = 11/01 e o automático começa em 18/01', /Sem 5 semana de 11\/01/.test(q) && /Da semana de 18\/01 em diante a Escala segue revezando/.test(q), q);
  await page.evaluate(({ A, B, C }) => { const c = o => JSON.parse(JSON.stringify(o)); _sim5x2UsarSemanas([c(A), c(A), c(B), c(C)]); _sim5x2.semEfetivar = 49; renderSim5x2(); }, { A, B, C });

  // ── Efetivar e conferir que o quadro disse a verdade ──
  await page.evaluate(() => _sim5x2AbrirValidacao());
  await page.waitForSelector('#sim5x2-valida');
  if (await page.$('#sim5x2-ciente')) await page.check('#sim5x2-ciente');
  await page.fill('#sim5x2-val-nome', 'Gil Gerente'); await page.fill('#sim5x2-val-senha', '1');
  await page.click('#sim5x2-val-ok');
  await page.waitForFunction(() => !document.getElementById('sim5x2-valida'), { timeout: 15000 });
  const folgasDe = (wd, id) => { const f = wd.funcs.find(x => x.id === id); return f.dias.map((d, i) => d === 'FOLGA' ? i : -1).filter(i => i >= 0).join(','); };
  const bate = (idx, plano) => ['a', 'b', 'c', 'e'].every((id, j) => { const i = ['a', 'b', 'c', 'd', 'e'].indexOf(id); return folgasDe(allData[String(idx)], id) === plano[i].join(','); });
  check('gravou: 14/12 e 21/12 = Sem 1', patches.length === 1 && bate(49, A) && bate(50, A), JSON.stringify(Object.keys(allData)));
  check('gravou: 28/12 = Sem 3 e 04/01 = Sem 4', bate(51, B) && bate(52, C));
  // Aqui todo mundo folga todo domingo nas 4 abas (nem alterna nem é 1 por mês): o ciclo
  // repete as abas — 18/01 é a 6ª semana a partir de 14/12 → Sem 2.
  check('semana que já existia depois do plano (18/01) segue o ciclo (= Sem 2), não congela na última', bate(54, A), folgasDe(allData['54'], 'a'));
  check('a semana atual (07/12) não mudou', folgasDe(allData['48'], 'a') === '6');

  check('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log('\n' + ok + ' ok, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
