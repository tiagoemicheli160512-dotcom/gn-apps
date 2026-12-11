// Simular 5x2 → planejamento do MÊS (07/12/2026).
//
// "Cria a semana, porém temos 4, e tem os domingos que são intercalados. Tem como criar algo
// que já posso fazer o planejamento mensal?" — o simulador passa a planejar 4 ou 5 semanas,
// cada uma com as suas folgas, revezando o domingo (mulher um sim, outro não; homem um por
// mês), e efetiva semana a semana na Escala. A folha do mês é a que vai pro RH.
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
  return { '47': semana(), '48': semanaAntes(), '50': ferias, '52': semana() };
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
  // Folgas definidas pelo teste (não pela sugestão), pra cada número abaixo ser conferível.
  const FOLGAS = { 0: [0, 6], 1: [1, 2], 2: [3, 4], 3: [0, 1], 4: [5, 6] };
  const pontos = () => page.evaluate(() => { const p = _sim5x2PontosAtuais(); return { g: p.graves.map(x => x.tipo + ':' + x.msg), a: p.atencao.map(x => x.tipo + ':' + x.msg) }; });

  const tentar = async (nome, senha, ciente) => {
    await page.evaluate(() => _sim5x2AbrirValidacao());
    await page.waitForSelector('#sim5x2-valida');
    // O modal põe o foco no nome 50 ms depois de abrir: digitar antes disso manda parte da senha pro nome.
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'sim5x2-val-nome');
    if (ciente) await page.check('#sim5x2-ciente');
    await page.fill('#sim5x2-val-nome', nome); await page.fill('#sim5x2-val-senha', senha);
    await page.click('#sim5x2-val-ok');
    await page.waitForFunction(() => { const v = document.getElementById('sim5x2-valida'); const e = document.getElementById('sim5x2-val-erro');
      return !v || (e && e.textContent.trim()); }, { timeout: 15000 });
    return page.evaluate(() => { const e = document.getElementById('sim5x2-val-erro'); const r = e ? e.textContent : null;
      const v = document.getElementById('sim5x2-valida'); if (v) v.remove(); return r; });
  };
  let r;
  const mes = () => page.evaluate(() => ({ n: _sim5x2.nSemanas, ativa: _sim5x2.semAtiva, semanas: JSON.parse(JSON.stringify(_sim5x2.semanas)),
    mesmoObj: _sim5x2.folgas === _sim5x2.semanas[_sim5x2.semAtiva],
    dom: window.gnSim5x2DomingoMes(_sim5x2.funcs, _sim5x2.semanas).map(x => [x.nome, x.ok, x.domingos]) }));

  // ── Abrir: o mês já vem montado ───────────────────────────────────────────
  await abrir('Bangu');
  let m = await mes();
  let t = await txt();
  check('abre com 4 semanas', m.n === 4 && m.semanas.length === 4, m.n);
  check('as abas mostram a segunda de cada semana: 14/12, 21/12, 28/12, 04/01',
    /Sem 1\s*14\/12/.test(t) && /Sem 2\s*21\/12/.test(t) && /Sem 3\s*28\/12/.test(t) && /Sem 4\s*04\/01/.test(t), (t.match(/PLANEJAMENTO DO MÊS[\s\S]{0,160}/) || [''])[0]);
  check('todo mundo com 2 folgas em todas as semanas', m.semanas.every(s => [0, 1, 2, 3, 4].every(i => (s[i] || []).length === 2)), JSON.stringify(m.semanas));
  check('e a sugestão já revezou o domingo: todos com a folga de direito em dia', m.dom.every(x => x[1] === true), JSON.stringify(m.dom));
  const domDe = (sem, i) => sem.map(s => (s[i] || []).includes(6));
  check('mulher (Ana) folga um domingo sim, outro não', JSON.stringify(domDe(m.semanas, 0)) === JSON.stringify([true, false, true, false])
    || JSON.stringify(domDe(m.semanas, 0)) === JSON.stringify([false, true, false, true]), JSON.stringify(domDe(m.semanas, 0)));
  check('homens (Bruno, Davi) folgam um domingo cada, em semanas diferentes',
    domDe(m.semanas, 1).filter(Boolean).length === 1 && domDe(m.semanas, 3).filter(Boolean).length === 1
      && domDe(m.semanas, 1).indexOf(true) !== domDe(m.semanas, 3).indexOf(true), JSON.stringify([domDe(m.semanas, 1), domDe(m.semanas, 3)]));
  check('as mulheres se dividem: não folgam todas no mesmo domingo',
    [0, 1, 2, 3].every(k => [0, 2, 4].filter(i => m.semanas[k][i].includes(6)).length < 3), JSON.stringify([0, 2, 4].map(i => domDe(m.semanas, i))));
  check('abrir não grava nada', escritas.length === 0, JSON.stringify(escritas));

  // ── Cada semana é uma semana ─────────────────────────────────────────────
  await page.evaluate(() => _sim5x2AbrirSemana(2));
  m = await mes();
  check('trocar de aba abre a semana 3 — e o resto da tela lê ela', m.ativa === 2 && m.mesmoObj, JSON.stringify([m.ativa, m.mesmoObj]));
  t = await txt();
  check('a tela diz qual semana está mostrando', /mostra a semana 3/.test(t));
  const antesS1 = JSON.stringify(m.semanas[0]);
  await page.evaluate(() => { _sim5x2Toggle(4, 2); });   // Eva ganha uma 3ª folga só na semana 3
  m = await mes();
  check('mexer numa folga muda só a semana aberta', JSON.stringify(m.semanas[0]) === antesS1 && m.semanas[2][4].length === 3, JSON.stringify(m.semanas[2][4]));
  let p = await pontos();
  check('o grave diz em qual semana está', p.g.some(x => /^folgas:Semana 3 — Eva Martins: 3 folgas/.test(x)), JSON.stringify(p.g));
  check('e trava o botão', await botao() === false);
  await page.evaluate(() => { _sim5x2Toggle(4, 2); });
  t = await txt();
  check('a aba da semana com grave ganha ⚠ enquanto ele existe', !/Sem 3 ⚠/.test(t));

  // Folga na segunda numa semana e no sábado/domingo da seguinte: 11 dias seguidos.
  const seguidos = await page.evaluate(() => { const g = JSON.parse(JSON.stringify(_sim5x2.semanas));
    _sim5x2.semanas[0][1] = [0, 1]; _sim5x2.semanas[1][1] = [5, 6]; renderSim5x2();
    const r = _sim5x2PontosAtuais().graves.map(x => x.tipo + ':' + x.msg);
    _sim5x2UsarSemanas(g); renderSim5x2(); return r; });
  check('mais de 6 dias seguidos na virada da semana é grave, com as datas',
    seguidos.some(x => /^seguidos:Bruno Lima: 10 dias seguidos de trabalho \(16\/12 a 25\/12\)/.test(x)), JSON.stringify(seguidos));
  check('o revezamento automático não cria sequência acima de 6 dias',
    await page.evaluate(() => _sim5x2.funcs.every((f, i) => window.gnSim5x2DiasSeguidos(_sim5x2.semanas, i).max <= 6)));

  // Quebra o revezamento: Ana trabalha os domingos das semanas 1 e 2.
  await page.evaluate(() => { _sim5x2.semanas[0][0] = [0, 1]; _sim5x2.semanas[1][0] = [0, 1]; renderSim5x2(); });
  p = await pontos();
  check('mulher com dois domingos seguidos de trabalho vira ponto de atenção do mês',
    p.a.some(x => /^domingo_mes:Ana Souza: trabalha os domingos das semanas 1 e 2 seguidos/.test(x)), JSON.stringify(p.a));
  t = await txt();
  check('e o quadro do mês conta quem está fora', /Domingos do mês: \d de 5 com a folga de direito em dia — 1 fora/.test(t), (t.match(/Domingos do mês[^.]*\./) || [''])[0]);
  await page.evaluate(() => { _sim5x2.semanas[0][0] = [0, 6]; _sim5x2Revezar(); });
  m = await mes();
  check('☀ Revezar domingos refaz o mês a partir da semana 1', m.dom.every(x => x[1] === true), JSON.stringify(m.dom));

  // 5 semanas.
  await page.evaluate(() => _sim5x2SetNSemanas(5));
  m = await mes(); t = await txt();
  check('dá pra planejar 5 semanas — a 5ª é 11/01', m.n === 5 && /Sem 5\s*11\/01/.test(t), m.n);
  check('e a 5ª já vem com 2 folgas por pessoa', [0, 1, 2, 3, 4].every(i => (m.semanas[4][i] || []).length === 2), JSON.stringify(m.semanas[4]));
  await page.evaluate(() => _sim5x2SetNSemanas(4));

  // ── A folha do mês pro RH ────────────────────────────────────────────────
  const folha = await page.evaluate(() => { let cap = null; const o = window.gnRelatorioPDF; window.gnRelatorioPDF = x => { cap = x; };
    imprimirMesSim5x2(); window.gnRelatorioPDF = o;
    const div = document.createElement('div'); div.innerHTML = cap.html;
    const linhaAna = [...div.querySelectorAll('tbody tr')].find(tr => /Ana Souza/.test(tr.textContent));
    return { titulo: cap.tituloDoc, cols: div.querySelectorAll('thead tr:nth-child(2) th').length,
      fAna: linhaAna.querySelectorAll('td.folga').length, domF: linhaAna.querySelectorAll('td.dom.folga').length,
      hor: linhaAna.querySelector('td.hor').textContent, txt: div.textContent.replace(/\s+/g, ' ') }; });
  check('a folha do mês tem o período certo no título', /14\/12\/2026 a 10\/01\/2027/.test(folha.titulo), folha.titulo);
  check('uma coluna por dia: 4 semanas × 7 = 28', folha.cols === 28, folha.cols);
  check('Ana: 8 folgas no mês, 2 delas em domingo', folha.fAna === 8 && folha.domF === 2, JSON.stringify(folha));
  check('e o horário planejado de cada um', folha.hor === '08:00–17:24', folha.hor);

  // ── Efetivar o mês ───────────────────────────────────────────────────────
  allData['55'] = JSON.parse(JSON.stringify(allData['52']));   // semana depois do mês, já criada
  const plano = (await mes()).semanas;
  p = await pontos();
  // Desde 11/12/2026 o setor que fica sem ninguém (todos folgando juntos) é ponto de atenção. O
  // ☀ Revezar não olha setor, e nesta equipe de 2 por setor ele junta as folgas do Salão e da
  // Cozinha em alguns dias — o aviso é verdadeiro aqui. O resto continua sem ponto nenhum.
  const outros = p.a.filter(x => !x.startsWith('setor_vazio:'));
  check('mês revezado, horário de 42h e sexo de todos: nenhum grave e nenhum outro ponto de atenção', !p.g.length && !outros.length, JSON.stringify(p));
  check('o Revezar juntou as folgas do Salão em algum dia: aparece "Salão fica sem ninguém"', p.a.some(x => /^setor_vazio:Salão fica sem ninguém/.test(x)), JSON.stringify(p.a));
  r = await tentar('Gil Gerente', '1', true);
  check('gerente valida o mês', r === null && patches.length === 1, r);
  const diasDe = (idx, id) => allData[String(idx)].funcs.find(f => f.id === id).dias;
  const folgasDe = (idx, id) => diasDe(idx, id).map((s, d) => s === 'FOLGA' ? d : -1).filter(d => d >= 0);
  check('cada semana do mês recebe as SUAS folgas (49, 50, 51, 52)',
    [49, 50, 51, 52].every((idx, k) => ['a', 'b', 'e'].every((id, j) => JSON.stringify(folgasDe(idx, id)) === JSON.stringify(plano[k][[0, 1, 4][j]]))),
    JSON.stringify([49, 50, 51, 52].map(idx => folgasDe(idx, 'a'))) + ' vs ' + JSON.stringify(plano.map(s => s[0])));
  check('a 51, que não existia, nasce no meio do mês', !!allData['51']);
  check('as férias do Davi na 50 continuam', diasDe(50, 'd')[2] === 'FÉRIAS' && diasDe(50, 'd')[3] === 'FÉRIAS', JSON.stringify(diasDe(50, 'd')));
  // Desde 10/12/2026 o revezamento continua sozinho depois do plano (gnSim5x2CicloSemana);
  // antes a 55 recebia a última semana e o domingo congelava.
  const jCiclo = await page.evaluate((seq) => window.gnSim5x2CicloSemana(seq, 6), plano.map(s => s[0]));
  check('a semana que já existia depois do mês (55) segue o ciclo do revezamento',
    jCiclo >= 0 && JSON.stringify(folgasDe(55, 'a')) === JSON.stringify(plano[jCiclo][0]), JSON.stringify([jCiclo, folgasDe(55, 'a')]));
  check('esta semana (48) fica como estava', diasDe(48, 'a')[0] === 'PRESENTE' && diasDe(48, 'a')[6] === 'FOLGA');
  const au = (auditorias[0] || [])[0] || auditorias[0] || {};
  check('a auditoria guarda o mês inteiro', au.detalhes && au.detalhes.n_semanas === 4 && au.detalhes.semanas_folgas.length === 4, JSON.stringify(au.detalhes || {}).slice(0, 200));
  const ce = (cenarios[0] || [])[0] || cenarios[0] || {};
  check('e o cenário "✅ Efetivada" também', ce.dados && ce.dados.semanas && ce.dados.semanas.length === 4);
  t = await txt();
  check('a tela confirma as 5 semanas atualizadas (4 do mês + a 55)', /5 semanas atualizadas/.test(t), (t.match(/Escala 5x2 valendo[\s\S]{0,200}/) || [''])[0]);

  // Cenário de antes do mês (uma semana só) abre como um mês dela repetida, sem quebrar.
  const velho = await page.evaluate(() => { _sim5x2.semAtiva = 0; _sim5x2UsarSemanas([{ 0: [0, 6] }]); return { n: _sim5x2.nSemanas, ok: _sim5x2.folgas === _sim5x2.semanas[0] }; });
  check('cenário antigo, de uma semana, continua abrindo', velho.n === 1 && velho.ok, JSON.stringify(velho));

  check('nenhum erro de JS', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
