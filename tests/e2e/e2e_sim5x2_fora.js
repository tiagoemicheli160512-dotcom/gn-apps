// Horista e jovem aprendiz fora do 5x2 (28/12/2026).
// Dono: "eles não podem entrar na escala 5x2". Pedreira: a gerente montou o cenário e o Efetivar não abria,
// porque o horista tem 3 ou 4 dias fora ("3 folgas na semana, o 5x2 pede exatamente 2").
// Cobra as três telas que usam a regra (Simulador, trava das 2 folgas, conferência de domingo), que a
// linha deles sai do Efetivar igual entrou, e que pra quem é do 5x2 a cobrança continua a mesma.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };

const D = { P: 'PRESENTE', F: 'FOLGA', n: 'NÃO TRABALHADO' };
const H = { entrada: '08:00', saida: '17:24' }, V = { entrada: '', saida: '' };
const pes = (id, nome, setor, sexo, dias, tipo) => ({ id, nome, setor, sexo, tipo: tipo || 'CLT / MENSALISTA', turno: 'MANHÃ', horario: '08:00-17:24',
  dias: [...dias].map(x => D[x]), horario_dias: [...dias].map(x => x === 'P' ? { ...H } : { ...V }) });
// Como na Pedreira: aprendiz com curso na segunda; horistas de 3 dias; um deles só marcado no setor.
const EQ = () => [
  pes('a', 'Ana Souza', 'Salão', 'F', 'PFPPPPF'), pes('b', 'Bruno Lima', 'Salão', 'M', 'PPFFPPP'),
  pes('c', 'Carla Dias', 'Cozinha', 'F', 'FPPPPPF'), pes('d', 'Davi Rocha', 'Cozinha', 'M', 'PPPFFPP'),
  pes('w', 'Wando Aprendiz', 'Salão', 'M', 'nPPPPnn', 'JOVEM APRENDIZ'),
  pes('h', 'Helena Horas', 'Cozinha', 'F', 'nnnnPPP', 'HORISTA'),
  pes('s', 'Saulo Setor', 'Horista', 'M', 'FFFFPPP'),
];
const IDX_FORA = [4, 5, 6];
const sem = m => { const funcs = EQ(); (m || (() => {}))(funcs); return { brutos: Array(7).fill(0), funcs }; };
// 48 = 07/12 (esta semana). Na 50 o horista já está com outros dias. Na 52 a Ana saiu da loja e a vaga (id "a") é do aprendiz.
const dados = () => ({ '47': sem(), '48': sem(),
  '50': sem(f => { f[5].dias = [...'PnnnnPP'].map(x => D[x]); }),
  '52': { brutos: Array(7).fill(0), funcs: EQ().slice(1).map(f => f.nome === 'Wando Aprendiz' ? { ...f, id: 'a' } : f) } });

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-07T10:00:00-03:00');
  let allData = dados(), cenario = null; const patches = [], audit = [];
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), u = q.url(), m = q.method(), json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/verificar_login/.test(u)) return json([{ nome: 'Gil Gerente', cargo: 'gerente', loja: 'BANGU' }]);
    if (/gn_comissoes/.test(u)) { if (m === 'PATCH') { allData = JSON.parse(q.postData()).all_data; patches.push(1); return r.fulfill({ status: 204, body: '' }); } if (m === 'GET') return json([{ all_data: allData }]); }
    if (/gn_chk_auditoria/.test(u) && m === 'POST') { audit.push(JSON.parse(q.postData())); return json([]); }
    if (/gn_escala_simulacao/.test(u) && m === 'GET' && /id=eq/.test(u)) return json([cenario]);
    return json([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + ARQ);
  await CAMINHOS.esperarApp(page, ['LOJA', 'comissoesWD', '_sim5x2'], ['abrirSim5x2']);

  // ── A regra ──
  const regra = await page.evaluate(() => { const f = window.gnForaDo5x2 || (() => null); return { ap: f({ tipo: 'JOVEM APRENDIZ' }), ho: f({ tipo: 'HORISTA' }), st: f({ tipo: 'CLT / MENSALISTA', setor: 'Horista' }), clt: f({ tipo: 'CLT / MENSALISTA', setor: 'Salão' }), sem: f({ setor: 'Salão' }), nada: f(null) }; });
  check('aprendiz e horista (tipo ou setor) ficam fora do 5x2; CLT e sem tipo, não', regra.ap === true && regra.ho === true && regra.st === true && regra.clt === false && regra.sem === false && regra.nada === false, JSON.stringify(regra));

  // ── Trava das 2 folgas e conferência de domingo: aprendiz com FOLGA em vez de "não trabalhado" ──
  const tr = await page.evaluate(() => {
    const d = s => [...s].map(x => ({ P: 'PRESENTE', F: 'FOLGA', n: 'NÃO TRABALHADO' }[x])), E = window.gnEscalaAcesso, G = window.gnFolgas;
    const f = (nome, tipo, dias, setor) => ({ nome, tipo, setor: setor || 'Salão', sexo: 'M', dias: d(dias) });
    const funcs = [f('Clt Um', 'CLT / MENSALISTA', 'PFPPPPP'), f('Clt Tres', 'CLT / MENSALISTA', 'FFFPPPP'), f('Apr Zero', 'JOVEM APRENDIZ', 'PPPPPPP'), f('Apr Tres', 'JOVEM APRENDIZ', 'FPPPPFF'), f('Hor Quatro', 'HORISTA', 'FFFFPPP'), f('Hor Setor', 'CLT / MENSALISTA', 'FFFFPPP', 'Horista')];
    const ad = { '50': { funcs }, '51': { funcs }, '52': { funcs } }, al = G.alvo(new Date('2027-01-03T09:00:00-03:00'));
    const ps = G.montar(ad, al, (a, i) => a[String(i)]), pl = G.propor(ps);
    return { trava: E._equipeSemDuasFolgas({ funcs }, '2026-12-28').map(x => x.nome), fora: ps.filter(p => p.fora).map(p => p.nome), itens: Object.keys(pl.itens).map(k => ps.find(p => p.k == k).nome),
      erros: ps.filter(p => G.erro(p, p.base, pl, false)).map(p => p.nome) };
  });
  check('trava das 2 folgas: cobra só o CLT com 1 folga', JSON.stringify(tr.trava) === '["Clt Um"]', JSON.stringify(tr.trava));
  check('conferência de domingo: aprendiz com 3 folgas e horista com 4 não entram na lista', ['Apr Zero', 'Apr Tres', 'Hor Quatro', 'Hor Setor'].every(n => tr.fora.includes(n) && !tr.itens.includes(n) && !tr.erros.includes(n)), JSON.stringify(tr));
  check('e o CLT com 1 ou com 3 folgas continua cobrado', tr.itens.includes('Clt Um') && tr.itens.includes('Clt Tres') && !tr.fora.includes('Clt Um'), JSON.stringify(tr));

  // ── Simulador ──
  const abrir = async () => {
    await page.evaluate(s => { LOJA = 'Bangu'; usuarioLogado = { nome: 'Gil Gerente', cargo: 'gerente' }; comissoesWeekIdx = 48; comissoesWD = JSON.parse(JSON.stringify(s)); _sim5x2 = null; }, allData['48']);
    await page.evaluate(() => abrirSim5x2());
    await page.waitForFunction(() => /Efetivar a escala/.test((document.getElementById('sim5x2-corpo') || {}).textContent || ''), { timeout: 20000 });
  };
  const pontos = () => page.evaluate(() => { const p = _sim5x2PontosAtuais(); return { g: p.graves.map(x => x.msg), a: p.atencao.map(x => x.msg) }; });
  const botao = () => page.evaluate(() => { const b = [...document.querySelectorAll('#sim5x2-corpo button')].find(x => /Validar e efetivar/.test(x.textContent)); return b ? !b.disabled : null; });
  const FOLGAS = { 0: [1, 6], 1: [2, 3], 2: [0, 6], 3: [3, 4] };
  const falaDeles = l => l.filter(x => /Wando|Helena|Saulo/.test(x));
  await abrir();
  let p = await pontos();
  check('ao abrir, a sugestão não aponta nada de horista nem aprendiz', falaDeles(p.g.concat(p.a)).length === 0, JSON.stringify(p));
  await page.evaluate(f => { _sim5x2UsarSemanas([0, 1, 2, 3].map(() => JSON.parse(JSON.stringify(f)))); renderSim5x2(); }, FOLGAS);
  p = await pontos();
  check('aprendiz com 3 dias fora e horista com 4: nenhum ponto grave e o Efetivar abre', p.g.length === 0 && await botao() === true, JSON.stringify(p.g));
  const tela = await page.evaluate(() => ({ t: (document.getElementById('sim5x2-fora') || {}).textContent || '', botoes: document.querySelectorAll('#sim5x2-fora button').length, corpo: document.getElementById('sim5x2-corpo').textContent,
    sems: _sim5x2.semanas.map(s => [4, 5, 6].map(i => s[i])), hor: document.querySelectorAll('#sim5x2-corpo input[type=time]').length, larg: document.documentElement.scrollWidth }));
  check('eles aparecem à parte, só pra leitura, com o nome e o que são', /Fora do 5x2: horista e jovem aprendiz \(3\)/.test(tela.t) && /Wando Aprendiz jovem aprendiz/.test(tela.t) && /Helena Horas horista/.test(tela.t) && tela.botoes === 0, tela.t);
  check('com os dias da Escala de cada semana (na 50 a horista já trabalha segunda, sábado e domingo)', JSON.stringify(tela.sems[0]) === '[[0,5,6],[0,1,2,3],[0,1,2,3]]' && JSON.stringify(tela.sems[1][1]) === '[1,2,3,4]', JSON.stringify(tela.sems));
  check('e ninguém "fora do 5x2" em vermelho por causa deles', /Todos com 2 folgas/.test(tela.corpo), tela.corpo.slice(0, 200));
  check('a tela do celular não passa da largura', tela.larg <= 390, tela.larg);
  await page.evaluate(() => { _sim5x2Toggle(4, 1); _sim5x2Limpar(); });
  check('nem o toque nem o "Zerar" mudam os dias deles', JSON.stringify(await page.evaluate(() => [4, 5, 6].map(i => _sim5x2.folgas[i]))) === '[[0,5,6],[0,1,2,3],[0,1,2,3]]');
  p = await pontos();
  check('zerado, quem é do 5x2 continua cobrado (4 pessoas sem folga)', p.g.filter(x => /0 folgas na semana/.test(x)).length === 4 && falaDeles(p.g).length === 0 && await botao() === false, JSON.stringify(p.g));
  await page.evaluate(f => { _sim5x2UsarSemanas([0, 1, 2, 3].map(() => JSON.parse(JSON.stringify(f)))); renderSim5x2(); _sim5x2Toggle(1, 0); }, FOLGAS);
  p = await pontos();
  check('CLT com 3 folgas segue grave e segura o Efetivar', p.g.some(x => /Bruno Lima: 3 folgas/.test(x)) && await botao() === false, JSON.stringify(p.g));
  await page.evaluate(() => { _sim5x2Revezar(); });
  check('Revezar domingos não mexe neles', JSON.stringify(await page.evaluate(() => _sim5x2.semanas.map(s => s[4]))) === '[[0,5,6],[0,5,6],[0,5,6],[0,5,6]]');

  // ── Cenário salvo antes disto: sem `tipo`, com os dias que a gerente tentou pôr ──
  cenario = { nome: 'escala', dados: { funcs: EQ().map(({ tipo, dias, ...f }) => f), editadas: [], semanas: [0, 1, 2, 3].map(() => ({ ...FOLGAS, 4: [5, 6], 5: [0, 1, 4], 6: [0, 2, 3, 4] })) } };
  await page.evaluate(() => _sim5x2Carregar('x'));
  p = await pontos();
  check('cenário antigo (sem o tipo) abre sem travar', p.g.length === 0 && await botao() === true, JSON.stringify(p.g));

  // ── Impressão ──
  const pdf = await page.evaluate(() => { const g = []; const o = window.gnRelatorioPDF; window.gnRelatorioPDF = x => g.push(x.html); imprimirEscalaSim5x2(); (typeof imprimirSemanaSim5x2 === 'function') && imprimirSemanaSim5x2(); imprimirMesSim5x2(); window.gnRelatorioPDF = o; return g.map(h => h.replace(/<style>[\s\S]*?<\/style>/g, '')); });
  check('nas folhas impressas eles não saem como erro de folga', pdf.length >= 2 && pdf.every(h => /Wando Aprendiz/.test(h) && !/3\/2|4\/2/.test(h)), pdf.map(h => (h.match(/.{60}[34]\/2.{20}/) || [''])[0]).join('|'));

  // ── Efetivar ──
  const antes = JSON.parse(JSON.stringify(allData));
  await page.evaluate(() => _sim5x2AbrirValidacao()); await page.waitForSelector('#sim5x2-valida');
  const dlg = await page.evaluate(() => document.getElementById('sim5x2-valida').textContent.replace(/\s+/g, ' '));
  check('a confirmação diz quantos seguem o plano e quantos ficam como estão', /4 pessoas passam a seguir/.test(dlg) && /3 horistas e aprendizes ficam como estão/.test(dlg), dlg);
  await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'sim5x2-val-nome');
  if (await page.$('#sim5x2-ciente')) await page.check('#sim5x2-ciente');
  await page.fill('#sim5x2-val-nome', 'Gil Gerente'); await page.fill('#sim5x2-val-senha', '1'); await page.click('#sim5x2-val-ok');
  await page.waitForFunction(() => !document.getElementById('sim5x2-valida'), { timeout: 15000 });
  const dele = (a, k, n) => (a[k].funcs || []).find(f => f.nome === n);
  const FORA = ['Wando Aprendiz', 'Helena Horas', 'Saulo Setor'];
  check('gravou uma vez, e nas semanas que já existiam a linha deles é idêntica', patches.length === 1 && ['50', '52'].every(k => FORA.every(n => JSON.stringify(dele(antes, k, n)) === JSON.stringify(dele(allData, k, n)))), JSON.stringify(FORA.map(n => dele(allData, '52', n))));
  check('na semana que nasce eles herdam a Escala, sem folga nova nem revezamento', FORA.every(n => { const x = dele(allData, '49', n), a = dele(antes, '48', n); return x && JSON.stringify(x.dias) === JSON.stringify(a.dias) && !x.rev5x2; }), JSON.stringify(FORA.map(n => dele(allData, '49', n))));
  check('quem é do 5x2 recebe o plano', JSON.stringify(dele(allData, '49', 'Ana Souza').dias) === JSON.stringify([...'PFPPPPF'].map(x => D[x])) && !!dele(allData, '49', 'Ana Souza').rev5x2 && !!dele(allData, '52', 'Bruno Lima').rev5x2);
  const reg = [].concat(audit[0] || [])[0] || {};
  check('e o plano na auditoria só tem quem é do 5x2', reg.acao === 'EFETIVAR_ESCALA_5X2' && reg.detalhes.plano.length === 4 && reg.detalhes.pessoas === 4, JSON.stringify(reg).slice(0, 200));

  // ── "Folgou" na tela de pendência: a pergunta das 2 folgas não vale pra eles ──
  const folgou = await page.evaluate(async () => {
    const perg = []; window.confirm = m => { perg.push(m); return false; };
    window.updComissoesDia = () => {}; window.updComissoesHorarioDia = () => {}; window.renderComissoesFuncs = () => {}; window.flushComissoesOps = async () => {}; window._logAuditoriaChk = () => {}; window._atualizarPendenciasEssenciais = () => {};
    const P = 'PRESENTE', F = 'FOLGA', caixa = document.body.appendChild(document.createElement('div')), out = {};
    for (const tipo of ['JOVEM APRENDIZ', 'CLT / MENSALISTA']) {
      comissoesWD = { funcs: [{ nome: 'Teste', setor: 'Salão', tipo, dias: [P, P, P, P, P, F, F] }] };
      caixa.innerHTML = '<input data-escala-hard-entrada="0"><input data-escala-hard-saida="0"><input data-escala-hard-folga="0" value="1">';
      perg.length = 0; await _salvarInlineHardEscala(2); out[tipo] = perg.length;
    }
    caixa.remove(); return out;
  });
  check('marcar a 3ª folga do aprendiz não pergunta; a do CLT continua perguntando', folgou['JOVEM APRENDIZ'] === 0 && folgou['CLT / MENSALISTA'] === 1, JSON.stringify(folgou));

  check('sem erro de página', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
