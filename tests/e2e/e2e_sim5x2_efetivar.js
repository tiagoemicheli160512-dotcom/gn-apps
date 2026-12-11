// Simular 5x2 → Efetivar (07/12/2026).
//
// Pedido do dono, às vésperas do 5x2 começar: "um botão no simulador pra efetivar a escala
// planejada, com a opção de colocar o horário pra saber se bate, sinalizar os pontos de
// atenção da regra nova, e o botão que pede a senha da gerência — somente gerente ou mestre
// — pra ela passar a valer na escala".
//
// Até aqui a aba tinha uma regra de ouro: nunca escrever em gn_comissoes. Agora ela escreve
// — então o teste vigia exatamente O QUE vai pro banco, e que nada vai antes da senha certa.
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
  return { '47': semanaAntes(), '48': semanaAntes(), '50': ferias, '52': semana() };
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

  await abrir('Bangu');
  await page.evaluate(f => { _sim5x2UsarSemanas([JSON.parse(JSON.stringify(f))]); renderSim5x2(); }, FOLGAS);
  let t = await txt();

  // ── Horário ───────────────────────────────────────────────────────────────
  check('a seção de horário aparece', /Horário de cada um/.test(t));
  const hor0 = await page.evaluate(() => _sim5x2.horarios[0]);
  check('o horário vem preenchido com o que a pessoa já faz na Escala', hor0.entrada === '08:00' && hor0.saida === '17:24', JSON.stringify(hor0));
  check('e a semana de cada um aparece somada: 5 × 8h24 = 42h', (t.match(/42h/g) || []).length >= 5, t.slice(t.indexOf('Horário de cada um'), t.indexOf('Horário de cada um') + 300));
  let p = await pontos();
  check('equipe certinha: nenhum ponto grave', p.g.length === 0, JSON.stringify(p.g));
  check('e o botão de validar está liberado', await botao() === true);
  check('Ana, Eva folgam domingo; Bruno, Carla e Davi não — o aviso de domingo conta homens e mulheres',
    p.a.some(x => /^domingo:/.test(x) && /1 mulher/.test(x) && /2 homens/.test(x) && /semana a semana/.test(x)), JSON.stringify(p.a));
  check('abrir e mexer na simulação não grava nada', escritas.length === 0, JSON.stringify(escritas));

  // ── Pontos graves bloqueiam ─────────────────────────────────────────────
  await page.evaluate(() => _sim5x2SetHorario(1, 'saida', '23:00'));   // Bruno sai 23h e volta 08h
  p = await pontos();
  check('sair 23h e voltar 8h é grave: só 9h de descanso, a lei pede 11h',
    p.g.some(x => /^interjornada:Bruno Lima/.test(x) && /9h de descanso/.test(x)), JSON.stringify(p.g));
  check('e passar de 10h no dia também é grave', p.g.some(x => /^teto:Bruno Lima/.test(x)), JSON.stringify(p.g));
  check('com ponto grave o botão fica travado', await botao() === false);
  await page.evaluate(() => _sim5x2SetHorario(1, 'saida', '17:24'));

  await page.evaluate(() => _sim5x2SetHorarioDia(3, 2, 'saida', '18:24'));   // Davi: quarta 1h a mais
  p = await pontos();
  check('ajuste de um dia só muda a soma: Davi com 43h vira atenção (vai pro banco)',
    p.g.length === 0 && p.a.some(x => /^acima_42:Davi Rocha: 43h/.test(x)), JSON.stringify(p));
  const davi = await page.evaluate(() => window.gnSim5x2HorarioDia(_sim5x2.horarios[3], 2));
  check('e o dia ajustado fica marcado como ajuste', davi.ajuste === true && davi.saida === '18:24', JSON.stringify(davi));

  await page.evaluate(() => _sim5x2Toggle(0, 2));   // Ana com 3 folgas
  p = await pontos();
  check('3 folgas na semana é grave: o 5x2 pede exatamente 2', p.g.some(x => /^folgas:Ana Souza: 3 folgas/.test(x)), JSON.stringify(p.g));
  await page.evaluate(() => _sim5x2Toggle(0, 2));

  await page.evaluate(() => _sim5x2SetHorario(4, 'entrada', ''));
  p = await pontos();
  check('pessoa sem horário é grave', p.g.some(x => /^sem_horario:Eva Martins/.test(x)), JSON.stringify(p.g));
  await page.evaluate(() => _sim5x2SetHorario(4, 'entrada', '08:00'));

  // Gente contratada depois de a simulação ser montada.
  await page.evaluate(() => { comissoesWD.funcs.push({ id: 'f', nome: 'Fábio Novo', setor: 'Salão', sexo: 'M', dias: Array(7).fill('PRESENTE'), horario_dias: null }); renderSim5x2(); });
  p = await pontos();
  check('quem está na Escala e não na simulação é grave (ficaria no 6x1 sem ninguém ver)',
    p.g.some(x => /^fora:Fábio Novo/.test(x)), JSON.stringify(p.g));
  t = await txt();
  check('e a tela oferece trazê-lo pra simulação', /Trazer pra simulação quem está na Escala \(1\)/.test(t));
  await page.evaluate(() => _sim5x2TrazerFaltantes());
  p = await pontos();
  check('trazido, ele entra sem folga — ainda grave até alguém escolher as 2',
    p.g.some(x => /^folgas:Fábio Novo: 0 folgas/.test(x)) && !p.g.some(x => /^fora:/.test(x)), JSON.stringify(p.g));
  await page.evaluate(() => { comissoesWD.funcs.pop(); _sim5x2.funcs.pop(); delete _sim5x2.folgas[5]; delete _sim5x2.horarios[5]; renderSim5x2(); });
  p = await pontos();
  check('de volta à equipe certa, sem grave', p.g.length === 0, JSON.stringify(p.g));

  // ── A semana em que começa ──────────────────────────────────────────────
  const ops = await page.evaluate(() => ({ ops: _sim5x2SemanasOpcoes(), sel: _sim5x2.semEfetivar, rot: _sim5x2SemanaRotulo(49) }));
  check('dá pra escolher esta semana e as próximas, nunca uma que já passou', ops.ops[0] === 48 && !ops.ops.includes(47), JSON.stringify(ops));
  check('e vem marcada a próxima segunda (14/12)', ops.sel === 49 && ops.rot === '14/12 a 20/12', JSON.stringify(ops));

  // ── A senha ─────────────────────────────────────────────────────────────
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
  let r = await tentar('Gil Gerente', '1', false);
  check('com ponto de atenção, tem que marcar que leu antes', /Marque que leu/.test(r || ''), r);
  r = await tentar('Sueli Sub', '1', true);
  check('sub-gerente não valida', /não é gerente desta loja/.test(r || ''), r);
  r = await tentar('Gina Outra', '1', true);
  check('gerente de OUTRA loja não valida', /não é gerente desta loja/.test(r || ''), r);
  r = await tentar('Gil Gerente', 'errada', true);
  check('senha errada não valida', /não conferem/.test(r || ''), r);
  check('nenhuma dessas tentativas gravou nada', escritas.length === 0 && patches.length === 0, JSON.stringify(escritas));

  const antes = JSON.parse(JSON.stringify(allData));
  r = await tentar('Gil Gerente', '1', true);
  check('gerente da loja valida', r === null, r);
  check('e grava UMA vez em gn_comissoes', patches.length === 1, patches.length);
  const pos = allData;
  check('esta semana (48) e a passada (47) ficam como estavam',
    JSON.stringify(pos['48']) === JSON.stringify(antes['48']) && JSON.stringify(pos['47']) === JSON.stringify(antes['47']));
  check('a 14/12 (49) nasce com a escala nova', !!pos['49']);
  const f49 = id => pos['49'].funcs.find(f => f.id === id);
  check('folgas exatamente as planejadas (Ana: segunda e domingo)',
    JSON.stringify(f49('a').dias) === JSON.stringify(['FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA']), JSON.stringify(f49('a').dias));
  // Na semana que JÁ existe (52) — a que nasce agora herda como o app sempre herdou.
  const c52 = pos['52'].funcs.find(f => f.id === 'c');
  check('horista continua horista: a segunda, que era folga, volta como HORISTA',
    JSON.stringify(c52.dias) === JSON.stringify(['HORISTA', 'HORISTA', 'HORISTA', 'FOLGA', 'FOLGA', 'HORISTA', 'HORISTA']), JSON.stringify(c52.dias));
  check('horário por dia gravado, com folga em branco', f49('a').horario_dias[1].entrada === '08:00' && f49('a').horario_dias[6].entrada === '' && f49('a').horario_dias.length === 7,
    JSON.stringify(f49('a').horario_dias));
  check('o ajuste de um dia vai junto (Davi, quarta até 18:24)', f49('d').horario_dias[2].saida === '18:24', JSON.stringify(f49('d').horario_dias));
  check('e o horário base vira o planejado', f49('a').horario === '08:00-17:24', f49('a').horario);
  check('as semanas futuras que já existiam (50 e 52) também recebem a escala nova',
    JSON.stringify(pos['52'].funcs.find(f => f.id === 'b').dias) === JSON.stringify(['PRESENTE', 'FOLGA', 'FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE']));
  check('mas as férias do Davi na 50 continuam lá',
    JSON.stringify(pos['50'].funcs.find(f => f.id === 'd').dias) === JSON.stringify(['FOLGA', 'FOLGA', 'FÉRIAS', 'FÉRIAS', 'PRESENTE', 'PRESENTE', 'PRESENTE']),
    JSON.stringify(pos['50'].funcs.find(f => f.id === 'd').dias));
  check('o resto do cadastro não muda (setor, sexo, turno) — inclusive na semana que nasce',
    f49('a').setor === 'Salão' && f49('a').sexo === 'F' && f49('a').turno === 'MANHÃ', JSON.stringify(f49('a')).slice(0, 300));
  const au = (auditorias[0] || [])[0] || auditorias[0] || {};
  check('fica na auditoria quem validou, desde quando e o retrato de antes',
    au.acao === 'EFETIVAR_ESCALA_5X2' && au.usuario === 'Gil Gerente' && au.detalhes && au.detalhes.idx_ini === 49
      && au.detalhes.cargo === 'gerente' && Array.isArray(au.detalhes.antes) && au.detalhes.antes.length === 5 && au.detalhes.atencao.length > 0,
    JSON.stringify(au).slice(0, 300));
  const ce = (cenarios[0] || [])[0] || cenarios[0] || {};
  check('e fica salvo como cenário "✅ Efetivada", pra reabrir o que foi validado', /^✅ Efetivada 07\/12\/2026/.test(ce.nome || '') && ce.dados && ce.dados.efetivada && ce.dados.efetivada.por === 'Gil Gerente',
    JSON.stringify(ce).slice(0, 200));
  t = await txt();
  check('a tela confirma: valendo a partir de 14/12, quem validou, quantas semanas', /valendo a partir da semana 14\/12 a 20\/12/.test(t) && /Gil Gerente/.test(t) && /3 semanas atualizadas/.test(t) && /2 dias de férias/.test(t),
    (t.match(/Escala 5x2 valendo[\s\S]{0,260}/) || [''])[0]);

  // Mestre (cargo de rede) também valida, em qualquer loja.
  allData = allDataInicial(); patches.length = 0;
  await abrir('Bangu');
  await page.evaluate(f => { _sim5x2UsarSemanas([JSON.parse(JSON.stringify(f))]); _sim5x2.semEfetivar = 48; renderSim5x2(); }, FOLGAS);
  r = await tentar('Mário Mestre', '1', true);
  check('mestre valida', r === null && patches.length === 1, r);
  check('e escolhendo "esta semana", a 48 é a que muda', JSON.stringify(allData['48'].funcs[0].dias) === JSON.stringify(['FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA']),
    JSON.stringify(allData['48'].funcs[0].dias));

  // Maglia: só quando citada pelo nome (CLAUDE.md).
  await abrir('Maglia');
  t = await txt();
  check('na Maglia o botão não existe', /Na Maglia a efetivação pelo simulador não está ligada/.test(t) && await botao() === null);

  // O sexo some toda segunda (achado em 07/12/2026: Rancho com 27 de 27 na semana 46 e
  // zero na 47). É ele que faz a conta da folga de domingo — sem ele o aviso acima mente.
  const sx = await page.evaluate(() => {
    const p = { id: 'p', nome: 'Paula Reis', setor: 'Salão', dias: Array(7).fill('PRESENTE') };
    const all = { '44': { funcs: [{ ...p, sexo: 'F' }] }, '45': { funcs: [{ ...p }] }, '46': { funcs: [{ ...p }] } };
    return { recuperado: getComissoesWD(all, 46).funcs.find(f => f.id === 'p').sexo,
             nasce: getComissoesWD({ '46': { funcs: [{ ...p, sexo: 'M' }] } }, 47).funcs.find(f => f.id === 'p').sexo };
  });
  check('a semana que nasce leva o sexo junto', sx.nasce === 'M', JSON.stringify(sx));
  check('e a semana que perdeu recupera o que foi preenchido semanas antes', sx.recuperado === 'F', JSON.stringify(sx));

  // Regras achadas rodando nos dados reais das 11 lojas (07/12/2026).
  const reg = await page.evaluate(() => {
    const fs = n => Array.from({ length: n }, (_, i) => ({ nome: 'P' + i, sexo: i ? 'F' : '' }));
    const fol = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, [0, 1]]));
    const hor = (n, e, s) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { entrada: e, saida: s, dias: {} }]));
    const igual = window.gnSim5x2Pontos(fs(1), fol(1), hor(1, '00:00', '00:00'));
    const muitos = window.gnSim5x2Pontos(fs(6), fol(6), hor(6, '15:00', '23:00'));
    return { igualTipos: igual.graves.map(g => g.tipo), igualSemTeto: !igual.graves.some(g => g.tipo === 'teto'),
             abaixo: muitos.atencao.filter(a => a.tipo === 'abaixo_42').map(a => a.msg), semSexo: muitos.atencao.filter(a => a.tipo === 'sem_sexo').map(a => a.msg) };
  });
  check('entrada igual à saída (00:00–00:00) é horário em branco, não turno de 23h',
    reg.igualTipos.includes('sem_horario') && reg.igualSemTeto, JSON.stringify(reg.igualTipos));
  check('muita gente abaixo das 42h vira UMA linha com a média e o horário que fecha',
    reg.abaixo.length === 1 && /^6 pessoas abaixo das 42h na semana \(média 35h\)/.test(reg.abaixo[0]) && /8,4h líquidas/.test(reg.abaixo[0]), JSON.stringify(reg.abaixo));
  check('quem está sem sexo informado vira aviso (o domingo não fecha sem isso)',
    reg.semSexo.length === 1 && /^1 pessoa sem sexo informado/.test(reg.semSexo[0]), JSON.stringify(reg.semSexo));

  check('nenhum erro de JS no caminho todo', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
