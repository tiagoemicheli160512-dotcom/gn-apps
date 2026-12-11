// Simular 5x2 — o revezamento continua sozinho depois do plano (10/12/2026, pedido do dono:
// "Fazer o revezamento sozinho. Só deixar claro no app que faz sozinho"). Antes, depois das
// semanas do plano a Escala repetia a ÚLTIMA aba e a semana nova herdava a FOLGA da anterior:
// o domingo congelava (a mulher que trabalhou o último domingo do plano trabalhava todos).
// Agora cada pessoa leva o ciclo (rev5x2) e:
//  - semana que JÁ existe depois do plano é gravada pelo ciclo no Efetivar;
//  - semana que NASCE depois (Check-list e Gorjetas) herda pelo ciclo;
//  - mulher: domingo sim, domingo não (mesmo com plano de 5 semanas, sem juntar 2 iguais);
//  - homem: 1 domingo a cada 4 semanas; desfazer tira o ciclo; a virada do plano pro
//    automático não pode passar de 6 dias seguidos (grave).
// (arnês de e2e_sim5x2_padrao.js)
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const ARQ_COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };

const H = { entrada: '08:00', saida: '17:24' };
const EQUIPE = [
  { id: 'a', nome: 'Ana Souza',   setor: 'Salão',   sexo: 'F' },
  { id: 'b', nome: 'Bruno Lima',  setor: 'Salão',   sexo: 'M' },
  { id: 'c', nome: 'Carla Dias',  setor: 'Cozinha', sexo: 'F' },
  { id: 'd', nome: 'Davi Rocha',  setor: 'Cozinha', sexo: 'M' },
  { id: 'e', nome: 'Eva Martins', setor: 'Bar',     sexo: 'F' },
];
const semana = () => ({ brutos: Array(7).fill(0), funcs: EQUIPE.map(f => ({
  id: f.id, nome: f.nome, setor: f.setor, sexo: f.sexo, turno: 'MANHÃ', horario: '08:00-17:24',
  dias: ['FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'],
  horario_dias: Array.from({ length: 7 }, () => ({ ...H })) })) });
// 48 = 07/12 (esta semana). 54 (18/01) JÁ existe — fica depois de um plano de 4 semanas.
// A semana ANTES do plano (48) é 6x1 com a folga no domingo: desde 11/12/2026 a conta dos
// dias seguidos começa nela, e o 6x1 com folga só na segunda deixava o plano com 7 a 9 dias
// seguidos na virada (era irregular de verdade — a tela é que não via).
const semanaAntes = () => { const s = semana(); s.funcs.forEach(f => { f.dias = f.dias.slice(); f.dias[6] = 'FOLGA'; if (f.dias[0] === 'FOLGA') f.dias[0] = f.dias[1]; }); return s; };
const allDataInicial = () => ({ '47': semana(), '48': semanaAntes(), '50': semana(), '54': semana() });
const USUARIOS = [{ nome: 'Gil Gerente', senha: '1', cargo: 'gerente', loja: 'BANGU' }];

// Plano de 4 semanas (índice da pessoa → folgas; 6 = domingo).
const PLANO = [
  { 0: [0, 6], 1: [1, 2], 2: [2, 3], 3: [3, 4], 4: [4, 6] },
  { 0: [0, 2], 1: [1, 6], 2: [2, 6], 3: [3, 4], 4: [4, 5] },
  { 0: [0, 6], 1: [1, 2], 2: [2, 3], 3: [3, 4], 4: [4, 6] },
  { 0: [0, 2], 1: [1, 2], 2: [2, 6], 3: [3, 6], 4: [4, 5] },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-07T10:00:00-03:00');
  let allData = allDataInicial();
  const patches = [];
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', async r => {
    const req = r.request(), url = req.url(), m = req.method();
    const corpo = () => { try { return JSON.parse(req.postData() || '{}'); } catch (e) { return {}; } };
    if (/rpc\/verificar_login/.test(url)) {
      const b = corpo();
      const u = USUARIOS.filter(x => x.nome === b.p_nome && x.senha === b.p_senha).map(({ senha, ...x }) => x);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(u) });
    }
    if (/gn_comissoes/.test(url)) {
      if (m === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ all_data: allData }]) });
      if (m === 'PATCH') { const b = corpo(); patches.push(b); allData = b.all_data; return r.fulfill({ status: 204, body: '' }); }
    }
    r.fulfill({ status: 200, contentType: m === 'GET' ? 'application/json' : 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof abrirSim5x2 === 'function' && typeof window.gnSim5x2Pontos === 'function'; }
    catch (e) { return false; } }, { timeout: 30000 });

  // ── 1. Regra pura do ciclo ──
  const temFn = await page.evaluate(() => typeof window.gnSim5x2CicloSemana === 'function');
  if (!temFn) { console.log('FALHOU: não existe gnSim5x2CicloSemana (contraprova esperada — é novo)'); console.log('\n0 ok, 1 falhou'); await browser.close(); process.exit(1); }
  const pura = await page.evaluate(() => {
    const DOM = 6, seq = (arr) => arr.map(x => x ? [0, DOM] : [0, 2]);
    const dom = (s, k) => s[window.gnSim5x2CicloSemana(s, k)].includes(DOM);
    const serie = (s, n) => Array.from({ length: n }, (_, k) => dom(s, k));
    const mulher4 = serie(seq([1, 0, 1, 0]), 24), mulher5 = serie(seq([1, 0, 1, 0, 1]), 24);
    const homem4 = serie(seq([0, 1, 0, 0]), 24), homem5 = serie(seq([0, 0, 0, 0, 1]), 24);
    const alterna = a => a.every((x, i) => i === 0 || x !== a[i - 1]);
    const umAcada4 = a => { for (let i = 0; i + 4 <= a.length; i++) if (!a.slice(i, i + 4).some(Boolean)) return false; return true; };
    return { m4: alterna(mulher4), m5: alterna(mulher5), h4: umAcada4(homem4), h5: umAcada4(homem5.slice(4)),
      h5folgas: homem5.map((x, k) => x ? k : -1).filter(k => k >= 0),
      semSexo: window.gnSim5x2CicloSemana([[0, 1], [2, 3], [4, 5]], 7) };
  });
  check('mulher, plano de 4: domingo sim, domingo não por 24 semanas', pura.m4);
  check('mulher, plano de 5: continua alternando na virada (não junta 2 domingos iguais)', pura.m5);
  check('homem, plano de 4: folga de domingo em toda janela de 4 semanas', pura.h4);
  check('homem, plano de 5 (folga na 5ª): depois, um a cada 4 semanas', pura.h5 && pura.h5folgas.join() === '4,8,12,16,20', pura.h5folgas);
  check('sem padrão de domingo (sem sexo / ajuste): repete as abas em ciclo', pura.semSexo === 1, pura.semSexo);

  // ── 2. Efetivar: semana que já existe depois do plano segue o ciclo e cada um leva rev5x2 ──
  await page.evaluate(({ s }) => {
    LOJA = 'Bangu'; usuarioLogado = { nome: 'Caixa da Loja', cargo: 'caixa' };
    comissoesWeekIdx = 48; comissoesWD = JSON.parse(JSON.stringify(s)); _sim5x2 = null;
  }, { s: allData['48'] });
  await page.evaluate(() => abrirSim5x2());
  await page.waitForFunction(() => { const e = document.getElementById('sim5x2-corpo'); return e && /Efetivar a escala/.test(e.textContent); }, { timeout: 20000 });
  await page.evaluate((P) => { _sim5x2UsarSemanas(JSON.parse(JSON.stringify(P))); _sim5x2.semEfetivar = 49; renderSim5x2(); }, PLANO);
  const auto = await page.evaluate(() => { const e = document.getElementById('sim5x2-auto'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
  check('a tela diz que o revezamento continua sozinho depois do plano', /revezamento continua sozinho/.test(auto) && /11\/01/.test(auto) && /domingo sim, domingo não/.test(auto), auto);
  const graves0 = await page.evaluate(() => _sim5x2PontosAtuais().graves.map(g => g.msg));
  check('plano bom: nenhum grave', graves0.length === 0, graves0);
  await page.evaluate(() => _sim5x2AbrirValidacao());
  await page.waitForSelector('#sim5x2-valida');
  const modal = await page.evaluate(() => document.getElementById('sim5x2-valida').textContent.replace(/\s+/g, ' '));
  check('confirmação também diz que o revezamento continua sozinho', /revezamento dos domingos continua sozinho/.test(modal), modal);
  if (await page.$('#sim5x2-ciente')) await page.check('#sim5x2-ciente');
  await page.fill('#sim5x2-val-nome', 'Gil Gerente'); await page.fill('#sim5x2-val-senha', '1');
  await page.click('#sim5x2-val-ok');
  await page.waitForFunction(() => !document.getElementById('sim5x2-valida'), { timeout: 15000 });
  const folgas = (wd, id) => { const f = wd.funcs.find(x => x.id === id); return f.dias.map((d, i) => d === 'FOLGA' ? i : -1).filter(i => i >= 0).join(','); };
  check('gravou o plano: 14/12 Ana [0,6], 21/12 Ana [0,2]', patches.length === 1 && folgas(allData['49'], 'a') === '0,6' && folgas(allData['50'], 'a') === '0,2');
  // 54 = 18/01 = 6ª semana (k=5): Ana alterna → sem domingo; Bruno (domingo na Sem 2) → (5-1)%4=0 → domingo.
  check('semana que já existia (18/01): Ana sem domingo, Bruno com domingo — segue o ciclo, não a última aba',
    folgas(allData['54'], 'a') === '0,2' && folgas(allData['54'], 'b') === '1,6', [folgas(allData['54'], 'a'), folgas(allData['54'], 'b')]);
  const rev = allData['49'].funcs.find(f => f.id === 'a').rev5x2;
  check('cada pessoa leva o ciclo (rev5x2) com início, 4 abas e horário do dia', rev && rev.ini === 49 && rev.seq.length === 4 && rev.hd.length === 7 && rev.hd[1].entrada === '08:00', rev);

  // ── 3. Semana que NASCE depois (Check-list): herança pelo ciclo ──
  const nasce = await page.evaluate((ad) => {
    const r = {};
    [55, 56, 57, 58].forEach(idx => {
      const wd = getComissoesWD(ad, idx);
      const f = id => wd.funcs.find(x => x.nome && x.id === id);
      const fol = x => x.dias.map((d, i) => d === 'FOLGA' ? i : -1).filter(i => i >= 0).join(',');
      r[idx] = { a: fol(f('a')), b: fol(f('b')), hdDom: f('a').horario_dias[6], hdSab: f('a').horario_dias[5] };
    });
    return r;
  }, allData);
  check('Check-list, semana nova 25/01 (k=6): Ana volta a folgar domingo [0,6]', nasce[55].a === '0,6', nasce[55]);
  check('…e o horário do domingo de folga fica vazio, o do sábado de trabalho vem do plano', nasce[55].hdDom.entrada === '' && nasce[55].hdSab.entrada === '08:00', nasce[55]);
  check('Bruno, homem: domingo de folga de novo só em 15/02 (4 semanas depois de 18/01)', nasce[55].b === '1,2' && nasce[58].b === '1,6', nasce);

  // ── 4. Desfazer tira o ciclo ──
  const desf = await page.evaluate((wd) => {
    const antes = JSON.parse(JSON.stringify(wd)); antes.funcs.forEach(f => { delete f.rev5x2; });
    const mud = window.gnSim5x2Mudancas(antes, wd);
    const r = window.gnSim5x2Desfazer(wd, mud);
    return r.wd.funcs.filter(f => f.nome).every(f => !f.rev5x2);
  }, allData['54']);
  check('desfazer a efetivação também tira o rev5x2 (semana nova não continua um plano desfeito)', desf);

  // ── 5. Virada do plano pro automático com mais de 6 dias seguidos = grave ──
  const gr = await page.evaluate(() => {
    _sim5x2.funcs[3].sexo = '';
    const s = JSON.parse(JSON.stringify(_sim5x2.semanas));
    [[5, 6], [3, 4], [1, 2], [0, 1]].forEach((f, k) => { s[k][3] = f; });
    _sim5x2UsarSemanas(s);
    return _sim5x2PontosAtuais().graves.map(g => g.msg);
  });
  check('virada do plano pro revezamento automático com 10 dias seguidos vira ponto grave', gr.some(m => /Davi Rocha: 10 dias seguidos .*continua sozinho/.test(m)), gr);

  // ── 6. Gorjetas: semana nova herda pelo ciclo também ──
  const p2 = await ctx.newPage();
  p2.on('pageerror', e => erros.push('gorjetas: ' + String(e)));
  await p2.addInitScript(() => { try {
    localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'RANCHO', permissoes: { master: true, comissoes: true }, ts: Date.now() }));
    localStorage.setItem('gn_RANCHO_usuario', JSON.stringify('Tiago')); localStorage.setItem('gn_aviso_guia_v1', '1'); } catch (e) {} });
  await p2.goto('file://' + ARQ_COM);
  await p2.waitForFunction(() => { try { return typeof getFuncsHerdados === 'function' && typeof state === 'object'; } catch (e) { return false; } }, null, { timeout: 25000 });
  const gj = await p2.evaluate((ad) => {
    state.allData = ad;
    const fol = x => x.dias.map((d, i) => d === 'FOLGA' ? i : -1).filter(i => i >= 0).join(',');
    const f55 = getFuncsHerdados(55), f58 = getFuncsHerdados(58);
    return { a55: fol(f55.find(x => x.id === 'a')), b58: fol(f58.find(x => x.id === 'b')) };
  }, allData);
  check('Gorjetas, semana nova: Ana [0,6] em 25/01 e Bruno [1,6] em 15/02 — mesmo ciclo do Check-list', gj.a55 === '0,6' && gj.b58 === '1,6', gj);

  check('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log('\n' + ok + ' ok, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
