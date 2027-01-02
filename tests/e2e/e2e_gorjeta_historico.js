// Gorjetas: Log e Auditoria numa aba só, 🕘 Histórico (02/01/2027, pente fino aprovado pelo dono).
// Cobra: uma aba no menu do celular, na central do computador e na barra lateral; as importantes são
// as mesmas da Auditoria; "Atualização" repetida vira uma linha por pessoa, semana e dia; a remoção de
// pessoa não sai em dobro; quem só podia ver uma das duas continua vendo só ela; falha de rede avisa;
// nada muda no que é gravado; 'antigo' devolve as duas. Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || C.pub('gn-comissoes.html');
const LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
const mk = (nome, i) => ({ id: i, nome, tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'NOITE', horario: '16:00-00:00', dias: Array(7).fill('PRESENTE'), turnos: Array(7).fill(null) });
const ALL = { '42': { funcs: [mk('ANA PAULA', 0), mk('BRUNO LIMA', 1)], brutos: [400, 0, 400, 0, 0, 0, 0], dist: 'SIM', saidas: [], _lastEdit: 1793213249951 } };
const L = (ts, usuario, desc, semana = 'S44') => ({ ts, usuario, semana, desc });
const LOG = [L('29/10/2026, 11:40:00', 'Renata', 'Atualização'), L('29/10/2026, 11:20:00', 'Renata', 'Atualização'), L('29/10/2026, 10:05:10', 'Renata', 'Atualização'), L('29/10/2026, 09:30:00', 'Carlos', 'Atualização'),
  L('28/10/2026, 15:00:02', 'Renata', 'Funcionário removido (DIEGO <b>SILVA</b> — Saiu da empresa)'), L('28/10/2026, 14:00:00', 'Renata', 'TURNO_MEIO_EXPEDIENTE'), L('27/10/2026, 18:00:00', 'Renata', 'Nomes herdados da S43')];
const AUD = [{ acao: 'ALTERAR_VALOR_DISTRIBUIR', usuario: 'Renata', criado_em: '2026-10-29T13:10:00Z', detalhes: { semana: 'S44', valor: 350.5 } }, { acao: 'EXCLUIR_FUNCIONARIO', usuario: 'Renata', criado_em: '2026-10-28T18:00:00Z', detalhes: { nome: 'DIEGO <b>SILVA</b>', semana: 'S44', motivo: 'saiu' } },
  { acao: 'CONFIRMAR_SAIDA', usuario: 'Carlos', criado_em: '2026-10-26T15:00:00Z', detalhes: { semana: 'S43', valor: 120, motivo: 'Uniforme' } }];
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  async function abrir({ w = 360, modo = 'novo', abas = null, cai = false, menu = 'novo' } = {}) {
    const ctx = await b.newContext({ viewport: { width: w, height: 760 }, isMobile: w < 768, hasTouch: w < 768, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-10-29T12:00:00'); const est = { cai, grav: [] };
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }));
    await ctx.route('**/rest/v1/**', r => { const u = r.request().url(), m = r.request().method(), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/gn_comissoes_auditoria/.test(u)) { if (m !== 'GET') { est.grav.push(r.request().postData()); return j([]); } return est.cai ? r.abort() : j(AUD); }
      return /gn_comissoes\?/.test(u) && m === 'GET' ? j([{ all_data: ALL }]) : j([]); });
    await ctx.addInitScript(([all, log, modo, abas, menu]) => { const g = (k, v) => localStorage.setItem(k, v);
      g('gn_session_v1', JSON.stringify({ id: 1, nome: 'Renata', cargo: 'gerente', loja: 'RANCHO', permissoes: Object.assign({ comissoes: true }, abas ? { comissoes_abas: abas } : { master: true }), ts: Date.now() }));
      g('gn_RANCHO_usuario', JSON.stringify('Renata')); g('gn_RANCHO_allData', JSON.stringify(all)); g('gn_RANCHO_log', JSON.stringify(log)); g('gn_aviso_guia_v1', '1'); g('gn_gj_historico', modo); g('gn_gj_menu', menu); g('gn_gj_pc', menu);
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gate-presenca{display:none!important}'; document.head.appendChild(s); });
    }, [ALL, LOG, modo, abas, menu]);
    const p = await ctx.newPage(); p.setDefaultTimeout(9000); const erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    await p.goto('file://' + COM);
    await p.waitForFunction(() => { try { return LOJA === 'RANCHO' && state.semIdx === 42 && document.getElementById('app').style.display !== 'none'; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.waitForTimeout(300); return { ctx, p, erros, est };
  }
  const txt = p => p.evaluate(() => document.getElementById('content').innerText);
  await Promise.all([360, 1366].map(async w => {
    const cel = w < 768, onde = cel ? 'celular' : 'computador', a = await abrir({ w }), p = a.p;
    if (!(await p.evaluate(() => !!window.gnGorjHist))) { check(onde + ': histórico único (contraprova esperada no arquivo antigo)', false); return; }
    if (cel) { await p.tap('#gjm-menu [data-gjm="mais"]').catch(() => p.evaluate(() => [...document.querySelectorAll('#gjm-menu button')].pop().click())); await p.waitForTimeout(250);
      const f = await p.evaluate(() => document.getElementById('gjm-veu').innerText); check('celular: no Mais há um Histórico e nem Log nem Auditoria', /Histórico/.test(f) && !/Log\b|Auditoria/.test(f), f); await p.evaluate(() => { const b = [...document.querySelectorAll('#gjm-veu button')].find(x => /Histórico/.test(x.textContent)); b.click(); }); await p.waitForTimeout(300); check('celular: tocar nele abre a aba', await p.evaluate(() => state.tab === 'log' && !document.getElementById('gjm-veu').classList.contains('on'))); }
    const tira = await p.evaluate(() => [[...document.querySelectorAll('#tab-bar .tab')].map(x => x.textContent), [...document.querySelectorAll('.sidebar-link')].filter(x => x.style.display !== 'none').map(x => x.textContent)]);
    check(onde + ': nas abas e na barra lateral, uma só', tira.every(t => t.filter(x => /Histórico/.test(x)).length === 1 && !t.some(x => /Log$|Auditoria/.test(x))), tira);
    await p.evaluate(() => setTab('auditoria')); await p.waitForSelector('.gjh-l');
    check(onde + ': quem chega pela Auditoria cai no Histórico', await p.evaluate(() => state.tab === 'log'));
    if (!cel) check('computador: a central tem Dados › Histórico', await p.evaluate(() => /Histórico/.test(document.body.innerText) && !/Auditoria\b/.test(document.body.innerText)));
    let t = await txt(p);
    check(onde + ': mostra o que pesa, com valor e motivo', /Alterou valor manual a distribuir/.test(t) && /350,50/.test(t) && /Uniforme/.test(t), t);
    check(onde + ': as edições repetidas viram uma linha com o horário', /3 edições na S44/.test(t) && /das 10:05 às 11:40/.test(t) && /1 edição na S44/.test(t) && !/Atualização/.test(t), t);
    check(onde + ': a remoção de pessoa aparece uma vez só', (t.match(/DIEGO/g) || []).length === 1 && /DIEGO <b>SILVA<\/b>/.test(t), t);
    check(onde + ': edição com nome fica legível', /Marcou meio expediente/.test(t) && /Nomes herdados da S43/.test(t));
    check(onde + ': do mais novo para o mais antigo, separado por dia', t.search(/29\/10/) < t.search(/28\/10/) && t.search(/28\/10/) < t.search(/26\/10/), t);
    await p.click('.gjh-chave [data-f="importantes"]'); t = await txt(p);
    check(onde + ': "Importantes" é o que a Auditoria mostrava', (await p.$$('.gjh-l')).length === 3 && !/edições/.test(t), t);
    await p.click('.gjh-chave [data-f="tudo"]');
    check(onde + ': cabe na tela', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && ![...document.querySelectorAll('.gjh *')].some(e => e.getBoundingClientRect().right > innerWidth + 1)));
    await p.evaluate(() => _logAuditoriaCom('EXCLUIR_SAIDA', { semana: 'S44', valor: 10 })); await p.waitForTimeout(150);
    check(onde + ': o que é gravado não muda', a.est.grav.length === 1 && JSON.parse(a.est.grav[0]).acao === 'EXCLUIR_SAIDA', a.est.grav);
    const g = await p.evaluate(() => { setTab('guia'); const t = document.getElementById('content').innerText; return [/Histórico/.test(t), /\bAuditoria\n|11\s*Auditoria/.test(t)]; }); check(onde + ': o guia explica o Histórico', g[0] && !g[1], g);
    check(onde + ': sem erro na página', !a.erros.length, a.erros); await a.ctx.close();

    const so = await abrir({ w, abas: ['semana', 'log'] }); await so.p.evaluate(() => setTab('log')); await so.p.waitForTimeout(400); t = await txt(so.p);
    check(onde + ': quem só tinha o Log vê só as edições', /3 edições/.test(t) && !/350,50/.test(t) && !(await so.p.$('.gjh-chave')), t); await so.ctx.close();
    const au = await abrir({ w, abas: ['semana', 'auditoria'] }); await au.p.evaluate(() => setTab('auditoria')); await au.p.waitForSelector('.gjh-l'); t = await txt(au.p);
    check(onde + ': quem só tinha a Auditoria vê só as importantes', /350,50/.test(t) && !/edições/.test(t) && !(await au.p.$('.gjh-chave')), t); await au.ctx.close();
    const ne = await abrir({ w, abas: ['semana', 'funcs'] }); await ne.p.evaluate(() => setTab('log')); check(onde + ': quem não tinha nenhuma continua sem', await ne.p.evaluate(() => state.tab !== 'log' && !/Histórico/.test(document.getElementById('tab-bar').textContent))); await ne.ctx.close();
    const q = await abrir({ w, cai: true }); await q.p.evaluate(() => setTab('log')); await q.p.waitForSelector('.gjh-erro'); t = await txt(q.p); check(onde + ': sem rede avisa em vez de mostrar vazio', /Não deu para ler/.test(t) && /3 edições/.test(t), t);
    q.est.cai = false; await q.p.click('.gjh-at'); await q.p.waitForFunction(() => /350,50/.test(document.getElementById('content').innerText)); check(onde + ': Atualizar resolve', !/Não deu para ler/.test(await txt(q.p))); await q.ctx.close();
    const v = await abrir({ w, modo: 'antigo' }); const va = await v.p.evaluate(async () => { const tb = document.getElementById('tab-bar').textContent; setTab('log'); const l = document.getElementById('content').innerText; setTab('auditoria'); await new Promise(r => setTimeout(r, 400)); return [/Log/.test(tb) && /Auditoria/.test(tb), /◄ LOG/i.test(l), /Auditoria — Quem fez/i.test(document.getElementById('content').innerText)]; });
    check(onde + ": 'antigo' devolve as duas abas", va.every(Boolean), va); await v.ctx.close();
  }));
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
