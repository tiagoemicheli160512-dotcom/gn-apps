// Varredura do Gorjetas e da Mestra (25/12/2026) — os 14 acertos aprovados pelo dono.
// Nuvem de mentira, dados inventados. Contraprova: ARQ_COM / ARQ_MESTRA / ARQ_CAIXA com a versão de antes.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
const MES = process.env.ARQ_MESTRA || CAMINHOS.pub('gn-comissoes-mestra.html');
const CX = process.env.ARQ_CAIXA || CAMINHOS.pub('gn-caixa.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };
const P = 'PRESENTE';
const mk = (nome, i, dias) => ({ id: i, nome, tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'NOITE', horario: '16:00-00:00', dias: dias || Array(7).fill(P), turnos: Array(7).fill(null) });
const sem = (funcs, brutos) => ({ funcs, brutos: brutos || Array(7).fill(0), dist: 'SIM', saidas: [], _lastEdit: Date.parse('2026-12-20T12:00:00Z') });
const F = 'FALTA', FG = 'FOLGA';
// Quinta 24/12/2026 = semana 50 (S52). Dezembro = 48, 49, 50 (30/11 é novembro).
const semente = () => ({
  '24': sem([mk('ANTIGO', 0, [F, F, P, P, P, P, P])]),
  '48': sem([mk('ANA', 0, [F, P, P, P, P, P, P]), mk('BIA', 1)]),
  '49': sem([mk('ANA', 0, [F, P, P, P, P, P, P]), mk('BIA', 1)]),
  '50': sem([mk('ANA', 0, [P, P, FG, FG, P, P, P]), mk('BIA', 1)], [2114.04, 956.44, 0, 0, 0, 0, 0]),
  folgas_conf: { 51: { por: 'x' } }, ferias_geral: { x: 1 },
});
const clone = o => JSON.parse(JSON.stringify(o));

async function gorjetas(browser, cargo, fn) {
  const nuvem = { dados: semente(), rev: 1, pat: 0, lidas: { rev: 0, tudo: 0 }, aud: [], fora: false };
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-24T15:00:00');
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url(), m = r.request().method(), j = (s, b, h) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b), headers: h });
    if (nuvem.fora) return r.abort();
    if (/gn_comissoes\?/.test(u) && m === 'GET') {
      if (/select=rev(&|$)/.test(u)) { nuvem.lidas.rev++; return j(200, [{ rev: nuvem.rev }]); }
      nuvem.lidas.tudo++; return j(200, [{ loja: 'RANCHO', all_data: nuvem.dados, rev: nuvem.rev }]);
    }
    if (/gn_comissoes\?/.test(u) && m === 'PATCH') { nuvem.dados = clone(r.request().postDataJSON().all_data); nuvem.rev++; nuvem.pat++; return j(200, [{ loja: 'RANCHO', rev: nuvem.rev }]); }
    if (/gn_comissoes_auditoria/.test(u) && m === 'POST') nuvem.aud.push(r.request().postData());
    return j(200, []);
  });
  const page = await ctx.newPage(), erros = [], avisos = []; let resposta = true;
  page.on('pageerror', e => erros.push(String(e.message || e)));
  page.on('dialog', d => { avisos.push(d.message()); return resposta ? d.accept() : d.dismiss(); });
  await page.addInitScript(({ cargo }) => { try {
    localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo, loja: 'RANCHO', permissoes: { master: true, comissoes: true }, ts: Date.now() }));
    localStorage.setItem('gn_RANCHO_usuario', '"Teste"'); localStorage.setItem('gn_aviso_guia_v1', '1');
  } catch (e) {} }, { cargo });
  await page.goto('file://' + COM);
  await page.waitForFunction(() => { try { return LOJA === 'RANCHO' && state.semIdx === 50 && ((state.allData['50'] || {}).funcs || []).length > 0; } catch (e) { return false; } }, null, { timeout: 25000 });
  await page.evaluate(async () => { clearTimeout(syncTimer); await carregarDaNuvem(true); });
  try { await fn(page, nuvem, avisos); } catch (e) { check('Gorjetas (' + cargo + ') até o fim', false, e.message); }
  check('Gorjetas (' + cargo + '): sem erro de página', !erros.length, erros.join(' | '));
  await ctx.close();
}
const sobe = page => page.evaluate(async () => { clearTimeout(syncTimer); if (syncPendente) await _syncNow(); });

async function comoGerente(page, nuvem) {
  // Valor
  const v = await page.evaluate(() => ['1.500', '3.155', '1.234.567', '1500.5', '1500,50', '2.114,04', 'R$ 956,44', '12.5'].map(parseBRL));
  check('ponto com 3 casas é milhar; o resto lê como antes', JSON.stringify(v) === JSON.stringify([1500, 3155, 1234567, 1500.5, 1500.5, 2114.04, 956.44, 12.5]), JSON.stringify(v));
  await page.evaluate(() => setTab('semana'));
  const c = await page.evaluate(() => { const i = document.getElementById('bruto-0'); return { v: i.value, cabe: i.scrollWidth <= i.clientWidth, larg: document.documentElement.scrollWidth }; });
  check('bruto inteiro na tela do celular', c.v === '2.114,04' && c.cabe && c.larg <= 360, JSON.stringify(c));
  const p0 = nuvem.pat, a0 = nuvem.aud.length;
  await page.evaluate(() => { const i = document.getElementById('bruto-0'); updBruto(0, i.value); });
  await sobe(page);
  check('tocar no bruto e sair sem mudar não grava nem audita', nuvem.pat === p0 && nuvem.aud.length === a0 && await page.evaluate(() => !brutosDirty.size), nuvem.pat - p0);
  await page.evaluate(() => updBruto(2, '1.500')); await sobe(page);
  check('mudou de verdade: grava R$ 1.500', nuvem.dados['50'].brutos[2] === 1500, JSON.stringify(nuvem.dados['50'].brutos));
  // Mês
  await page.evaluate(() => setTab('resumo'));
  const m = await page.evaluate(() => { const b = document.querySelector('.mt.on'), r = b.getBoundingClientRect(); return { t: b.textContent, vis: r.left >= 0 && r.right <= 361 }; });
  check('Resumo Mensal abre em dezembro, com o botão à vista', m.t === 'Dez' && m.vis, JSON.stringify(m));
  // Alertas
  const al = await page.evaluate(() => gerarTextoAlertas());
  check('uma falta por semana: 50% em cada, e não 0%', /S50 50%, S51 50%/.test(al) && !/mult 0%/.test(al), al);
  check('duas faltas na mesma semana: zerada', /S26 zerada/.test(al), al);
  check('mês mais novo primeiro', al.indexOf('ANA') < al.indexOf('ANTIGO'));
  // Dados
  await page.evaluate(() => setTab('backup'));
  const b = await page.evaluate(() => { const t = document.getElementById('content').innerText; return { r: /Restaurar/.test(t), a: /Apagar|Limpar/.test(t), n: (t.match(/(\d+) semanas/) || [])[1], cp: getComputedStyle([...document.querySelectorAll('button')].find(x => /Copiar dados/.test(x.textContent))).backgroundColor }; });
  check('gerente não vê restaurar nem apagar', !b.r && !b.a, JSON.stringify(b));
  check('conta só as semanas (férias e folgas não são semana)', b.n === '4', b.n);
  check('Copiar dados com fundo cheio (letra branca legível)', b.cp === 'rgb(21, 128, 61)', b.cp);
  // Tráfego
  await page.evaluate(async () => { await carregarDaNuvem(true); });
  const l0 = { ...nuvem.lidas };
  await page.evaluate(async () => { await carregarDaNuvem(true); await carregarDaNuvem(true); });
  check('recarga sem mudança lê só a versão', nuvem.lidas.tudo === l0.tudo && nuvem.lidas.rev === l0.rev + 2, JSON.stringify([l0, nuvem.lidas]));
  nuvem.dados['50'].funcs[1].setor = 'Bar'; nuvem.dados['50']._lastEdit = Date.parse('2026-12-24T18:30:00Z'); nuvem.rev++;
  await page.evaluate(async () => { await carregarDaNuvem(true); });
  check('mudou em outro aparelho: baixa e mostra', await page.evaluate(() => getWD(50).funcs[1].setor === 'Bar'));
}

async function comoMestre(page, nuvem, avisos) {
  await page.evaluate(() => setTab('backup'));
  const importar = o => page.evaluate(t => { document.getElementById('bk-import-ta').value = t; importarDados(); return document.getElementById('bk-status').textContent; }, JSON.stringify(o));
  const antes = JSON.stringify(nuvem.dados);
  const st = await importar({ loja: 'BANGU', data: { 50: sem([mk('OUTRA LOJA', 0)]) } }); await sobe(page);
  check('backup de outra loja é recusado e nada muda', /outra loja/.test(st) && JSON.stringify(nuvem.dados) === antes, st);
  await importar({ loja: 'RANCHO', data: { 50: sem([mk('CARLA', 0)], [9, 9, 9, 9, 9, 9, 9]) } }); await sobe(page);
  check('backup da própria loja volta a equipe', nuvem.dados['50'].funcs.map(f => f.nome).filter(Boolean).join() === 'CARLA', JSON.stringify(nuvem.dados['50'].funcs.map(f => f.nome)));
  check('sem trocar o repique, as outras semanas nem o que é de outro app', nuvem.dados['50'].brutos[0] === 2114.04 && nuvem.dados['49'].funcs.length === 2 && nuvem.dados.folgas_conf && nuvem.dados.ferias_geral.x === 1, JSON.stringify(nuvem.dados['50'].brutos));
  // Limpar o aparelho
  const btn = '{dataset:{confirmando:"1"}}', nomes = () => page.evaluate(() => getWD(50).funcs.map(f => f.nome).filter(Boolean).join());
  const n0 = await nomes(); nuvem.fora = true;
  await page.evaluate(new Function(`return limparDados(${btn})`));
  check('limpar sem internet não apaga nada', await nomes() === n0 && !!n0, n0);
  nuvem.fora = false; const eq = nuvem.dados['50'].funcs.map(f => f.nome).filter(Boolean).join();
  await page.evaluate(new Function(`return limparDados(${btn})`));
  check('limpar baixa tudo de novo', await nomes() === n0, await nomes());
  await page.evaluate(() => updBruto(3, '100')); await sobe(page);
  check('e o primeiro lançamento depois não apaga a equipe na nuvem', eq === 'CARLA' && nuvem.dados['50'].funcs.map(f => f.nome).filter(Boolean).join() === eq && nuvem.dados['50'].brutos[3] === 100, JSON.stringify(nuvem.dados['50'].funcs.map(f => f.nome)));
  check('restaurar perguntou antes', avisos.some(a => /Restaurar 1 semana/.test(a)));
}

async function mestra(browser) {
  const revs = { BANGU: 1, CAXIAS: 1 }, lidas = { lista: 0, tudo: 0 };
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-24T15:00:00');
  const man = [{ id: 'a', setor: 'Salão', tipo: 'Elétrica', descricao: 'luz', status: 'Pendente' }, { id: 'b', setor: 'Copa', tipo: 'Hidráulica', descricao: 'pia', status: 'Pendente' }];
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_comissoes\?/.test(u)) {
      if (/select=loja,rev/.test(u)) { lidas.lista++; return j(Object.keys(revs).map(loja => ({ loja, rev: revs[loja] }))); }
      const l = (u.match(/loja=eq\.([^&]+)/) || [])[1]; lidas.tudo++;
      return j(revs[l] ? [{ loja: l, all_data: semente(), rev: revs[l] }] : []);
    }
    if (/gn_lojas_status/.test(u)) return j([{ loja: 'CAMPO GRANDE', inativa: true }]);
    if (/checklist_diario/.test(u) && /manutencao/.test(u)) return j([
      { loja: 'Bangu', data_operacao: '2026-12-23', manutencao: man }, { loja: 'Bangu', data_operacao: '2026-12-10', manutencao: [...man, { id: 'c', setor: 'Bar', tipo: 'x', descricao: 'já resolvida', status: 'Pendente' }] }]);
    if (/gn_chk_auditoria/.test(u)) return j([{ loja: 'Bangu', detalhes: { setor: 'Copa', descricao: 'pia' }, criado_em: '2026-12-24T12:00:00-03:00' }]);
    if (/gn_caixa_fechamento/.test(u)) { const dia = (/data=in\.\((\d{4}-\d\d-\d\d)/.exec(decodeURIComponent(u)) || [])[1]; return j(['BANGU', 'MAGLIA'].map(loja => ({ loja, data: dia, status: 'FECHADO' }))); }   // o caixa é o do último dia aberto
    return j([]);
  });
  const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(() => { localStorage.setItem('gn_session_v1', JSON.stringify({ nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true, comissoes: 'admin' }, ts: Date.now() })); localStorage.setItem('gn_mestra_usuario', '"Teste"'); });
  await page.goto('file://' + MES);
  await page.waitForFunction(() => { try { return allDataPorLoja.BANGU && allDataPorLoja.CAXIAS && _manutPend.length > 0; } catch (e) { return false; } }, null, { timeout: 25000 });
  const n = await page.evaluate(() => { setTab('consolidado'); const t = document.getElementById('content').innerText; return { n: LOJAS_LIST.length, tem: LOJAS_LIST.map(l => l[0]).join(), t, op: GN_LOJAS.filter(l => !l.inativa && l.comKey !== 'MAGLIA').length, barra: document.getElementById('loja-bar').innerText }; });
  check('Maglia fora das contas e na barra de lojas', !/MAGLIA/.test(n.tem) && /Maglia/.test(n.barra) && n.n === n.op, n.tem);
  check('a frase diz quantas lojas somou', new RegExp('Bruto Total ' + n.op + ' Lojas', 'i').test(n.t) && new RegExp('1/' + n.op + ' cx').test(n.t), n.t.slice(0, 300));
  const mp = await page.evaluate(() => _manutPend.map(m => m._loja + ':' + m.descricao).join());
  check('manutenção igual à da Home: só a lista mais nova, sem a excluída', mp === 'Bangu:luz', mp);
  const fr = await page.evaluate(() => { setTab('frequencia'); const tds = [...document.querySelectorAll('#content td')].map(x => x.innerText.replace(/\s+/g, ' ').trim()); return { q: tds[3], t: document.getElementById('content').innerText }; });
  check('folga não conta como presença', /^2 2 fg/.test(fr.q) && /dias trab\./.test(fr.t), JSON.stringify(fr.q));
  const ex = await page.evaluate(() => { toggleExpand('freq_BANGU'); return state.tab + '|' + /Todas as Lojas/i.test(document.getElementById('content').innerText); });
  check('tocar numa loja da Frequência continua na Frequência', ex === 'frequencia|true', ex);
  const al = await page.evaluate(() => { setTab('alertas'); return document.getElementById('content').innerText; });
  check('Alertas: dezembro aberto, junho recolhido', /ANA/.test(al) && !/ANTIGO/.test(al) && /Junho/.test(al) && al.indexOf('Dezembro') < al.indexOf('Junho'), al.slice(0, 300));
  check('tocar em junho abre', await page.evaluate(() => { const b = document.querySelector('.al-mes[data-m="6"]'); if (!b) return false; b.click(); return /ANTIGO/.test(document.getElementById('content').innerText); }));
  const rs = await page.evaluate(() => { setTab('resumo'); return { m: document.querySelector('.mt.on').textContent, l: [...document.querySelectorAll('.rtbl tbody tr')].slice(0, 4).map(t => t.cells[0].innerText.trim()) }; });
  check('Resumo em dezembro, com a gorjeta logo abaixo de cada loja', rs.m === 'Dez' && /Bangu/.test(rs.l[0]) && /Gorjetas/.test(rs.l[1]) && !/Gorjetas/.test(rs.l[2]) && /Gorjetas/.test(rs.l[3]), JSON.stringify(rs));
  const nome = await page.evaluate(() => { setTab('loja'); const e = document.querySelector('.fc-nome-text'); return e.scrollWidth <= e.clientWidth && e.clientWidth > 150; });
  check('Loja Detalhe: nome inteiro no celular', nome);
  await page.evaluate(async () => { await carregarTodasLojas(false); });
  const l0 = lidas.tudo;
  await page.evaluate(async () => { await carregarTodasLojas(false); });
  const so = lidas.tudo - l0; revs.CAXIAS = 2; const l1 = lidas.tudo;
  await page.evaluate(async () => { await carregarTodasLojas(false); });
  const dep = lidas.tudo - l1;
  // As lojas sem linha na nuvem de mentira são sempre lidas; o que importa é a diferença.
  check('recarga baixa só a loja que mudou', dep === so + 1 && lidas.lista >= 2 && so <= n.op - 2, JSON.stringify([so, dep]));
  check('Mestra: sem erro de página', !erros.length, erros.join(' | '));
  await ctx.close();
}

async function caixa(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(), msgs = []; let sim = true;
  page.on('dialog', d => { msgs.push(d.message()); return sim ? d.accept() : d.dismiss(); });
  await page.goto('file://' + CX); await page.waitForFunction(() => typeof parseMoney === 'function');
  const v = await page.evaluate(() => ['1500.50', '1500.5', '1.500', '1.500,50', '39,52', '700', '12.345,67', ''].map(parseMoney));
  check('Caixa: ponto nos centavos não vira cem vezes mais', JSON.stringify(v) === JSON.stringify([1500.5, 1500.5, 1500, 1500.5, 39.52, 700, 12345.67, 0]), JSON.stringify(v));
  await page.evaluate(() => { document.body.innerHTML = '<input id="t" type="text" inputmode="decimal"><button id="b" onclick="window.foi=parseMoney(document.getElementById(\'t\').value)">ok</button>'; });
  const digita = async t => { msgs.length = 0; await page.evaluate(() => { window.foi = null; }); await page.fill('#t', ''); await page.click('#t'); await page.keyboard.type(t); await page.click('#b'); return page.evaluate(() => ({ v: document.getElementById('t').value, foi: window.foi })); };
  let r = await digita('3,155');
  check('"3,155" pergunta e vira R$ 3.155,00', msgs.length === 1 && /3\.155,00/.test(msgs[0]) && r.v === '3.155,00', JSON.stringify([r, msgs]));
  sim = false; r = await digita('3,155');
  check('respondeu não: campo vazio pra digitar de novo', r.v === '' && msgs.length === 1, JSON.stringify([r, msgs]));
  sim = true; r = await digita('39,52');
  check('centavos normais não perguntam', !msgs.length && r.foi === 39.52, JSON.stringify([r, msgs]));
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  await Promise.all([() => gorjetas(browser, 'gerente', comoGerente), () => gorjetas(browser, 'mestre', comoMestre), () => mestra(browser), () => caixa(browser)]
    .map(f => f().catch(e => check('rodou até o fim', false, e.message))));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
