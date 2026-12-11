// Simular 5x2 — avisos que faltavam (10/12/2026).
//
// Nova América efetivou certo em 08/12 (valendo de 14/12) e achou que não tinha salvo: a
// semana atual não muda. Norte Shopping abriu o simulador 4 vezes e nunca gravou nada (Salvar
// sem nome só dava uma linha vermelha; o Efetivar cinza não dizia por quê). Este teste cobra:
//  - motivo do bloqueio colado no botão de efetivar;
//  - Salvar sem nome: campo destacado, toast, e nada vai ao banco;
//  - Salvar com nome: diz que é rascunho e que a Escala não mudou;
//  - efetivar pra semana futura avisa que a atual não mudou (e pra atual, não avisa).
//
// (arnês copiado de e2e_sim5x2_efetivar.js)
//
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
  const FOLGAS = { 0: [0, 6], 1: [1, 2], 2: [3, 4], 3: [0, 1], 4: [5, 6] };
  const temBloqueio = () => page.evaluate(() => { const e = document.getElementById('sim5x2-bloqueio'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; });

  await abrir('Bangu');
  await page.evaluate(f => { _sim5x2UsarSemanas([JSON.parse(JSON.stringify(f))]); renderSim5x2(); }, FOLGAS);

  // ── Sem ponto grave: nada de aviso de bloqueio ───────────────────────────
  check('sem ponto grave: botão liberado e sem aviso de bloqueio', await botao() === true && await temBloqueio() === null, await temBloqueio());

  // ── Com ponto grave: o motivo aparece colado no botão ───────────────────
  await page.evaluate(() => { _sim5x2Toggle(0, 2); });
  let b = await temBloqueio();
  check('com ponto grave o botão trava', await botao() === false);
  check('e logo abaixo dele diz por quê: "Ainda não dá pra efetivar" + quantos', b && /Ainda não dá pra efetivar/.test(b) && /1 ponto grave/.test(b), b);
  check('com o próprio ponto escrito (Ana: 3 folgas)', b && /Ana Souza: 3 folgas/.test(b), b);
  const ordem = await page.evaluate(() => { const btn = [...document.querySelectorAll('#sim5x2-corpo button')].find(x => /Validar e efetivar/.test(x.textContent));
    const av = document.getElementById('sim5x2-bloqueio'); return btn && av && btn.parentElement === av.parentElement && (btn.compareDocumentPosition(av) & Node.DOCUMENT_POSITION_FOLLOWING) ? 1 : 0; });
  check('o aviso fica junto e depois do botão (não lá em cima)', ordem === 1);
  // vários graves: mostra 3 e diz quantos faltam
  await page.evaluate(() => { _sim5x2Toggle(1, 3); _sim5x2Toggle(2, 0); _sim5x2Toggle(3, 2); renderSim5x2(); });
  b = await temBloqueio();
  check('com 4 graves: mostra 3 e "… e mais 1"', b && /4 pontos graves/.test(b) && /e mais 1/.test(b), b);
  await page.evaluate(() => { _sim5x2Toggle(0, 2); _sim5x2Toggle(1, 3); _sim5x2Toggle(2, 0); _sim5x2Toggle(3, 2); renderSim5x2(); });
  check('corrigiu: o aviso some', await temBloqueio() === null, await temBloqueio());

  // ── Salvar ──────────────────────────────────────────────────────────────
  let t = await txt();
  check('a seção de cenários diz que é rascunho e não muda a Escala', /Cenários salvos \(rascunho\)/.test(t) && /não muda a Escala/.test(t) && /Efetivar/.test(t));
  await page.evaluate(() => { document.getElementById('sim5x2-nome').value = ''; });
  await page.evaluate(() => _sim5x2Salvar());
  const semNome = await page.evaluate(() => { const i = document.getElementById('sim5x2-nome'); return { borda: i.style.border, foco: document.activeElement === i, vis: !!(i.offsetParent),
    msg: document.getElementById('sim5x2-msg').textContent, toast: (document.querySelector('.toast, #toast') || {}).textContent || '' }; });
  check('Salvar sem nome: nada vai ao banco', cenarios.length === 0 && escritas.length === 0, JSON.stringify(escritas));
  check('o campo do nome fica destacado (e com o foco, quando a tela está à vista)', /dc2626|220, 38, 38/.test(semNome.borda) && (semNome.foco || !semNome.vis), JSON.stringify(semNome));
  check('a mensagem diz que NADA foi salvo', /Nada foi salvo/.test(semNome.msg), semNome.msg);

  await page.evaluate(() => { document.getElementById('sim5x2-nome').value = 'Proposta A'; });
  await page.evaluate(() => _sim5x2Salvar());
  await page.waitForFunction(() => /Cenário salvo/.test(document.getElementById('sim5x2-msg').textContent), { timeout: 15000 });
  const msgSalvo = await page.evaluate(() => document.getElementById('sim5x2-msg').textContent);
  check('Salvar com nome grava o cenário', cenarios.length === 1 && cenarios[0].nome === 'Proposta A', JSON.stringify(cenarios));
  check('e avisa que é rascunho: a Escala NÃO mudou, pra valer é o Efetivar', /rascunho/.test(msgSalvo) && /Escala NÃO mudou/.test(msgSalvo) && /Efetivar/.test(msgSalvo), msgSalvo);
  check('salvar cenário não escreve na Escala', patches.length === 0);

  // ── Efetivar ────────────────────────────────────────────────────────────
  const efetivar = async (sem) => {
    await page.evaluate(s => { _sim5x2.semEfetivar = s; _sim5x2.efetMsg = ''; renderSim5x2(); }, sem);
    await page.evaluate(() => _sim5x2AbrirValidacao());
    await page.waitForSelector('#sim5x2-valida');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'sim5x2-val-nome');
    if (await page.$('#sim5x2-ciente')) await page.check('#sim5x2-ciente');
    await page.fill('#sim5x2-val-nome', 'Gil Gerente'); await page.fill('#sim5x2-val-senha', '1');
    await page.click('#sim5x2-val-ok');
    await page.waitForFunction(() => !document.getElementById('sim5x2-valida'), { timeout: 15000 });
    return page.evaluate(() => document.getElementById('sim5x2-efet-msg').textContent.replace(/\s+/g, ' ').trim());
  };
  let m = await efetivar(49);
  check('efetivou pra 14/12: grava', patches.length === 1, patches.length);
  check('e avisa que a semana atual (07/12 a 13/12) não mudou', /A semana atual \(07\/12 a 13\/12\) não mudou/.test(m), m);
  check('e diz em qual semana a escala nova aparece (14/12)', /semana de 14\/12/.test(m), m);

  m = await efetivar(48);
  check('efetivou pra esta semana: grava', patches.length === 2, patches.length);
  check('e aí NÃO diz que a semana atual não mudou', !/não mudou/.test(m) && /valendo a partir da semana 07\/12/.test(m), m);

  check('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log('\n' + ok + ' ok, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
