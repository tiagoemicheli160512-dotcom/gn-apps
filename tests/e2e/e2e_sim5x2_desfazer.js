// Simular 5x2 → ↩ Desfazer a efetivação, horário por setor e painel das lojas (07/12/2026).
//
// As três melhorias sugeridas depois do mês: desfazer sem mexer à mão no banco se a gerência
// validar errado, "aplicar a todos" o horário do setor, e o mestre ver quem já efetivou
// (prazo do RH na quarta 09/12).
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
  const escritas = [], patches = [], auditorias = [];
  let seq = 0;
  // Rascunho salvo na Caxias (pro painel das lojas) — e nada efetivado lá.
  const cenariosBanco = [{ loja: 'Caxias', nome: 'Proposta A', criado_por: 'Gina Outra', atualizado_em: '2026-12-07T12:00:00Z' }];
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', async r => {
    const req = r.request(), url = req.url(), m = req.method();
    const q = new URL(url).searchParams;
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
    if (/gn_chk_auditoria/.test(url)) {
      if (m === 'POST') {
        const b = corpo(); [].concat(b).forEach(x => auditorias.push({ ...x, id: 'aud-' + (++seq), criado_em: new Date(Date.parse('2026-12-07T13:00:00Z') + seq * 60000).toISOString() }));
        return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
      }
      let rows = auditorias.slice().reverse();
      const loja = q.get('loja'); if (loja) rows = rows.filter(x => 'eq.' + x.loja === loja);
      const acao = q.get('acao'); if (acao) rows = rows.filter(x => acao.includes(x.acao));
      if (q.get('limit')) rows = rows.slice(0, Number(q.get('limit')));
      const id = q.get('id'); if (id) rows = rows.filter(x => 'eq.' + x.id === id);
      // Imita o select do app: campos soltos de `detalhes` (->> vira texto) e o pacote à parte.
      const txt = v => v == null ? null : String(v);
      rows = rows.map(x => { const d = x.detalhes || {}; const sel = q.get('select') || '';
        if (/^desfazer:/.test(sel)) return { desfazer: d.desfazer || null };
        return { id: x.id, loja: x.loja, usuario: x.usuario, acao: x.acao, criado_em: x.criado_em, semana_ini: txt(d.semana_ini), idx_ini: txt(d.idx_ini),
          n_semanas: txt(d.n_semanas), validado_por: txt(d.validado_por), semanas_desfazer: d.desfazer ? d.desfazer.semanas : null }; });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) });
    }
    if (/gn_escala_simulacao/.test(url)) {
      if (m === 'POST') return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
      const loja = q.get('loja');
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(loja ? cenariosBanco.filter(c => 'eq.' + c.loja === loja) : cenariosBanco) });
    }
    r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof abrirSim5x2 === 'function' && typeof window.gnSim5x2Desfazer === 'function'; }
    catch (e) { return false; } }, { timeout: 30000 });

  const abrir = async (loja, usuario) => {
    await page.evaluate(({ loja, s, usuario }) => {
      LOJA = loja; usuarioLogado = usuario || { nome: 'Caixa da Loja', cargo: 'caixa' };
      comissoesWeekIdx = 48; comissoesWD = JSON.parse(JSON.stringify(s));
      _sim5x2 = null;
    }, { loja, s: allData['48'], usuario });
    await page.evaluate(() => abrirSim5x2());
    await page.waitForFunction(() => { const e = document.getElementById('sim5x2-corpo'); return e && /Efetivar a escala/.test(e.textContent) && _sim5x2 && _sim5x2.lista; }, { timeout: 20000 });
  };
  const txt = () => page.evaluate(() => document.getElementById('sim5x2-corpo').textContent.replace(/\s+/g, ' ').trim());
  const modal = async (abrirFn, nome, senha, ciente) => {
    await page.evaluate(abrirFn);
    await page.waitForSelector('#sim5x2-valida');
    // O modal põe o foco no nome 50 ms depois de abrir: digitar antes disso manda parte da senha pro nome.
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'sim5x2-val-nome');
    if (ciente && await page.$('#sim5x2-ciente')) await page.check('#sim5x2-ciente');
    await page.fill('#sim5x2-val-nome', nome); await page.fill('#sim5x2-val-senha', senha);
    await page.click('#sim5x2-val-ok');
    await page.waitForFunction(() => { const v = document.getElementById('sim5x2-valida'); const e = document.getElementById('sim5x2-val-erro');
      return !v || (e && e.textContent.trim()); }, { timeout: 15000 });
    return page.evaluate(() => { const e = document.getElementById('sim5x2-val-erro'); const r = e ? e.textContent : null;
      const v = document.getElementById('sim5x2-valida'); if (v) v.remove(); return r; });
  };
  const efetivar = (n, s) => modal(() => _sim5x2AbrirValidacao(), n, s, true);
  const desfazer = (n, s, c) => modal(() => _sim5x2AbrirDesfazer(), n, s, c);
  const toasts = [];
  await page.exposeFunction('__toast', t => toasts.push(t));
  await page.evaluate(() => { const o = window.showToast; window.showToast = (t, k) => { window.__toast(String(t)); return o && o(t, k); }; });
  const f = (idx, id) => allData[String(idx)].funcs.find(x => x.id === id);
  let r, t;

  // ── ⏱ Horário do setor ───────────────────────────────────────────────────
  await abrir('Bangu');
  t = await txt();
  check('cada setor tem o seu cabeçalho de horário', /Salão · 2/.test(t) && /Cozinha · 2/.test(t) && /Bar · 1/.test(t), (t.match(/Horário de cada um[\s\S]{0,300}/) || [''])[0]);
  check('sem efetivação ainda, não aparece "Efetivada" nem ↩ Desfazer', !/Efetivada a partir/.test(t) && !/Desfazer/.test(t));
  check('caixa não vê o painel das lojas', !/Escala 5x2 nas lojas/.test(t));
  const setorK = nome => page.evaluate(n => _sim5x2.setoresHor.indexOf(n), nome);
  const kSalao = await setorK('Salão');
  check('o horário do setor vem com o mais comum dele (08:00–17:24)', await page.evaluate(() => JSON.stringify(_sim5x2.horSetor['Salão'])) === JSON.stringify({ entrada: '08:00', saida: '17:24' }));
  await page.evaluate(() => { _sim5x2SetHorarioDia(0, 2, 'saida', '16:00'); });   // Ana ajusta a quarta
  await page.evaluate(k => _sim5x2SetHorSetor(k, 'saida', ''), kSalao);
  await page.evaluate(k => _sim5x2AplicarHorSetor(k), kSalao);
  check('setor sem saída não aplica (avisa)', toasts.some(x => /Preencha entrada e saída do setor/.test(x)) && await page.evaluate(() => _sim5x2.horarios[1].saida) === '17:24');
  await page.evaluate(k => { _sim5x2SetHorSetor(k, 'entrada', '09:00'); _sim5x2SetHorSetor(k, 'saida', '18:24'); _sim5x2AplicarHorSetor(k); }, kSalao);
  const hs = await page.evaluate(() => JSON.parse(JSON.stringify(_sim5x2.horarios)));
  check('"Aplicar a todos" põe 09:00–18:24 na Ana e no Bruno', hs[0].entrada === '09:00' && hs[0].saida === '18:24' && hs[1].entrada === '09:00' && hs[1].saida === '18:24', JSON.stringify(hs));
  check('e limpa o ajuste por dia da Ana (o setor é um recomeço)', Object.keys(hs[0].dias).length === 0, JSON.stringify(hs[0]));
  check('outros setores não mudam', hs[2].entrada === '08:00' && hs[4].saida === '17:24', JSON.stringify([hs[2], hs[4]]));
  check('o aviso diz quantas pessoas e quantos ajustes saíram', toasts.some(x => /09:00 às 18:24 aplicado a 2 pessoas de Salão — 1 ajuste por dia removido/.test(x)), JSON.stringify(toasts));
  check('o total da semana já recalcula (42h)', await page.evaluate(() => _sim5x2PontosAtuais().porPessoa.find(p => p.i === 0).semanaH) === 42);
  check('mexer no horário do setor não grava nada', escritas.length === 0, JSON.stringify(escritas));

  // ── Efetivar guarda o que precisa pra desfazer ───────────────────────────
  const antes = JSON.parse(JSON.stringify(allData));
  allData['55'] = JSON.parse(JSON.stringify(allData['52'])); antes['55'] = JSON.parse(JSON.stringify(allData['52']));
  r = await efetivar('Gil Gerente', '1');
  check('gerente efetiva o mês', r === null && patches.length === 1, r);
  const au = auditorias.find(a => a.acao === 'EFETIVAR_ESCALA_5X2') || {};
  const pac = (au.detalhes || {}).desfazer || {};
  check('a auditoria leva o pacote de desfazer das 5 semanas (49 a 52 e a 55)',
    JSON.stringify(Object.keys(pac.semanas || {}).sort()) === JSON.stringify(['49', '50', '51', '52', '55']), JSON.stringify(Object.keys(pac.semanas || {})));
  check('as semanas criadas agora (49, 51) ficam marcadas como criadas', pac.semanas && pac.semanas['49'].criada && pac.semanas['51'].criada && !pac.semanas['50'].criada);
  const nMud = Object.values(pac.semanas || {}).reduce((n, x) => n + x.p.length, 0);
  check('a mudança de cada pessoa que se repete entre semanas é guardada uma vez só',
    // (a 55 segue o ciclo do revezamento desde 10/12/2026, não é mais cópia da 52 — mas a
    // mudança dela que já apareceu noutra semana continua guardada uma vez só)
    pac.v === 2 && pac.pessoas.length < nMud && (pac.semanas['55'].p || []).some(k => ['49', '50', '51', '52'].some(s => pac.semanas[s].p.includes(k))), JSON.stringify([pac.pessoas && pac.pessoas.length, nMud]));
  check('abrir o simulador não baixa o pacote de desfazer', await page.evaluate(() => !('desfazer' in (_sim5x2.ultimaEfet || {})) && !!_sim5x2.ultimaEfet.semanas_desfazer));
  check('e o pacote é pequeno (só o que mudou)', JSON.stringify(pac).length < 20000, JSON.stringify(pac).length);
  t = await txt();
  check('a tela mostra a última efetivação com o ↩ Desfazer', /Efetivada a partir da semana 14\/12 a 20\/12 \(4 semanas\) — validada por Gil Gerente/.test(t) && /↩ Desfazer/.test(t), (t.match(/Efetivada a partir[\s\S]{0,120}/) || [''])[0]);
  const depois = JSON.parse(JSON.stringify(allData));

  // Depois de efetivar, a loja segue usando a Escala: falta da Ana na 50 e horário do Bruno na 52.
  const diaAna = f(50, 'a').dias.findIndex(s => s === 'PRESENTE');
  f(50, 'a').dias[diaAna] = 'FALTA';
  f(52, 'b').horario = '10:00-19:24';

  // ── ↩ Desfazer ───────────────────────────────────────────────────────────
  r = await desfazer('Sueli Sub', '1', true);
  check('sub-gerente não desfaz', /não é gerente desta loja/.test(r || ''), r);
  r = await desfazer('Gina Outra', '1', true);
  check('gerente de outra loja não desfaz', /não é gerente desta loja/.test(r || ''), r);
  r = await desfazer('Gil Gerente', '1', false);
  check('tem que marcar que entendeu', /Marque que entendeu/.test(r || ''), r);
  check('nada foi gravado nas tentativas', patches.length === 1);

  // Outro aparelho efetivou de novo enquanto esta tela estava aberta: o desfazer recusa.
  auditorias.push({ loja: 'Bangu', usuario: 'Mário Mestre', acao: 'EFETIVAR_ESCALA_5X2', id: 'aud-fora', criado_em: '2026-12-07T23:00:00Z', detalhes: { semana_ini: '21/12 a 27/12', desfazer: { v: 1, unicos: [], semanas: {} } } });
  r = await desfazer('Gil Gerente', '1', true);
  check('se a última efetivação mudou no banco, não desfaz a errada', /Não consegui desfazer — nada foi alterado/.test(r || '') && patches.length === 1, r);
  auditorias.splice(auditorias.findIndex(a => a.id === 'aud-fora'), 1);
  await page.evaluate(() => _sim5x2CarregarEfetivacoes());

  r = await desfazer('Gil Gerente', '1', true);
  check('o gerente desfaz', r === null && patches.length === 2, r);
  const ig = (wd) => JSON.stringify(wd.funcs.map(x => [x.id, x.dias, x.horario, x.horario_dias]));
  check('a 52 e a 55 voltam exatamente ao que eram — menos o horário que o Bruno mudou depois',
    ig(allData['55']) === ig(antes['55']) && f(52, 'b').horario === '10:00-19:24'
      && JSON.stringify(f(52, 'a').dias) === JSON.stringify(antes['52'].funcs[0].dias), JSON.stringify([f(52, 'b').horario, f(52, 'a').dias]));
  check('a 50 volta, com as férias do Davi e a FALTA da Ana lançada depois',
    f(50, 'a').dias[diaAna] === 'FALTA' && JSON.stringify(f(50, 'd').dias) === JSON.stringify(antes['50'].funcs[3].dias)
      && JSON.stringify(f(50, 'a').dias.map((s, d) => d === diaAna ? null : s)) === JSON.stringify(antes['50'].funcs[0].dias.map((s, d) => d === diaAna ? null : s)),
    JSON.stringify([f(50, 'a').dias, antes['50'].funcs[0].dias]));
  check('o horário diário volta ao de antes', JSON.stringify(f(50, 'a').horario_dias) === JSON.stringify(antes['50'].funcs[0].horario_dias) && f(50, 'a').horario === antes['50'].funcs[0].horario);
  check('as semanas criadas (49, 51) ficam como a herança deixaria: sem as folgas do plano',
    JSON.stringify(f(49, 'a').dias) !== JSON.stringify(depois['49'].funcs[0].dias) && f(49, 'b').horario === antes['48'].funcs[1].horario, JSON.stringify([f(49, 'a').dias, depois['49'].funcs[0].dias]));
  check('esta semana (48) e a passada (47) nem foram tocadas', ig(allData['48']) === ig(antes['48']) && ig(allData['47']) === ig(antes['47']));
  const ad = auditorias.find(a => a.acao === 'DESFAZER_ESCALA_5X2') || {};
  check('o desfazer fica na auditoria apontando a efetivação, com o que não voltou',
    ad.detalhes && ad.detalhes.ref_id === au.id && ad.detalhes.n_conflitos === 1 && ad.detalhes.semanas === 5 && ad.detalhes.cargo === 'gerente', JSON.stringify(ad.detalhes || {}).slice(0, 300));
  t = await txt();
  check('a tela diz que desfez, quantas semanas e o que ficou', /Efetivação desfeita por Gil Gerente — 5 semanas/.test(t) && /1 marcação feita na Escala depois/.test(t), (t.match(/Efetivação desfeita[\s\S]{0,260}/) || [''])[0]);
  check('e o cartão passa a dizer "desfeita", sem botão de desfazer de novo', /foi desfeita por Gil Gerente/.test(t) && !/↩ Desfazer/.test(t));
  check('com a última ação sendo um desfazer, o botão nem abre', await page.evaluate(() => { _sim5x2AbrirDesfazer(); return !document.getElementById('sim5x2-valida'); }));

  // ── Semana que já passou não volta ───────────────────────────────────────
  r = await efetivar('Mário Mestre', '1');
  check('mestre efetiva de novo', r === null && patches.length === 3, r);
  const efet2 = JSON.parse(JSON.stringify(allData));
  await page.evaluate(() => { window.__hoje = _sim5x2HojeIdx; _sim5x2HojeIdx = () => 50; });
  r = await desfazer('Mário Mestre', '1', true);
  await page.evaluate(() => { _sim5x2HojeIdx = window.__hoje; });
  check('dias depois, o desfazer pula a semana que já passou (49)', r === null && ig(allData['49']) === ig(efet2['49']) && ig(allData['50']) !== ig(efet2['50']), r);
  t = await txt();
  check('e avisa', /1 semana que já passou ficou como foi/.test(t), (t.match(/Efetivação desfeita[\s\S]{0,200}/) || [''])[0]);

  // ── Vaga renumerada (Boulevard, 07/12) ───────────────────────────────────
  // Semana gravada vazia é completada pela herança e as vagas mudam de número: o Jonatan era 25
  // na semana atual e 26 dali pra frente. Casar só por id dava a folga da Kelly pra ele.
  const ren = await page.evaluate(() => {
    const H = { entrada: '08:00', saida: '17:24', dias: {} }, P = () => Array(7).fill('PRESENTE');
    const plano = [{ id: '25', nome: 'Jonatan - cozinha', folgas: [0, 1], horario: H }, { id: '26', nome: 'Kelly', folgas: [5, 6], horario: H },
                   { id: '9', nome: 'Ana Nova', folgas: [2, 3], horario: H }];
    const wd = { funcs: [{ id: '26', nome: 'Jonatan - cozinha', dias: P() }, { id: '27', nome: 'Kelly', dias: P() }, { id: '9', nome: 'Ana Velha', dias: P() }] };
    const r = window.gnSim5x2AplicarSemana(wd, plano);
    const fol = f => f.dias.map((s, d) => s === 'FOLGA' ? d : -1).filter(d => d >= 0).join(',');
    const des = window.gnSim5x2Desfazer(r.wd, window.gnSim5x2Mudancas(wd, r.wd));
    return { j: fol(r.wd.funcs[0]), k: fol(r.wd.funcs[1]), a: fol(r.wd.funcs[2]), sem: r.semPlano, volta: des.wd.funcs.every(f => !f.dias.includes('FOLGA')) };
  });
  check('vaga renumerada: cada um recebe o SEU plano (Jonatan 0,1; Kelly 5,6)', ren.j === '0,1' && ren.k === '5,6' && !ren.sem.length, JSON.stringify(ren));
  check('nome corrigido ainda é achado pelo id (Ana Velha → Ana Nova)', ren.a === '2,3', JSON.stringify(ren));
  check('e o desfazer devolve cada um ao que era', ren.volta, JSON.stringify(ren));

  // ── 📋 Painel das lojas (mestre) ─────────────────────────────────────────
  await abrir('Bangu', { nome: 'Mário Mestre', cargo: 'mestre' });
  await page.waitForFunction(() => _sim5x2.painel);
  t = await txt();
  check('mestre vê o painel com as 11 lojas (sem a Maglia)', /Escala 5x2 nas lojas/.test(t) && /0 de 11 lojas com a escala 5x2 efetivada/.test(t) && !/Maglia/.test((t.match(/nas lojas[\s\S]*?✅ Efetivar/) || [''])[0]), (t.match(/nas lojas[\s\S]{0,200}/) || [''])[0]);
  check('Bangu: desfeita, falta efetivar de novo', /Bangu ?↩? ?desfeita por Mário Mestre/.test(t) || /Bangudesfeita por Mário Mestre/.test(t), (t.match(/Bangu[\s\S]{0,80}/) || [''])[0]);
  check('Caxias: rascunho salvo, falta efetivar', /Caxias ?rascunho "Proposta A" salvo/.test(t), (t.match(/Caxias[\s\S]{0,80}/) || [''])[0]);
  check('loja sem nada: "nada ainda"', /Guarulhos ?nada ainda/.test(t), (t.match(/Guarulhos[\s\S]{0,40}/) || [''])[0]);
  r = await efetivar('Mário Mestre', '1');
  await page.evaluate(() => renderSim5x2());
  t = await txt();
  check('depois de efetivar, Bangu aparece efetivada e o placar sobe', /1 de 11 lojas/.test(t) && /Bangu ?efetivada a partir de 14\/12 · 4 sem\. — Mário Mestre/.test(t), (t.match(/nas lojas[\s\S]{0,200}/) || [''])[0]);

  check('nenhum erro de JS', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
