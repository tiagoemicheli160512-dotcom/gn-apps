// Painel › Equipe › ☀️ Domingos (27/12/2026): quem trabalha o domingo que era de folga, em todas as lojas,
// com o motivo e quantos ficaram sem informar. Nomes e dados inventados.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && x !== undefined ? ' >> ' + String(JSON.stringify(x)).slice(0, 700) : '')); c ? ok++ : falhou++; };
if (!fs.existsSync(CAMINHOS.pub('gn-painel-domingos.js'))) { console.log('FALHOU: a lista não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }
const ST = { '.': 'PRESENTE', F: 'FOLGA', x: 'FALTA', a: 'ATESTADO', h: 'HORISTA' };
// h = domingos da semana 47 à 51, do mais velho pro mais novo. A 50 é a de hoje (domingo 27/12/2026).
const pes = (nome, sexo, h, extra) => ({ nome, sexo, h, setor: 'Salão', extra: extra || {} });
const loja = gente => { const o = {}; for (let q = 0; q < 5; q++) o[47 + q] = { funcs: gente.filter(g => g.h[q] !== '-').map(g => Object.assign({ nome: g.nome, sexo: g.sexo, setor: g.setor, tipo: 'CLT / MENSALISTA', dias: Array(6).fill('PRESENTE').concat(ST[g.h[q]]) }, g.extra, typeof g.extra.por === 'function' ? g.extra.por(q) : {})) }; return o; };
const BANGU = loja([pes('Ana Autorizada', 'F', '.F..F'), pes('Bia Motivo', 'F', '.F...'), pes('Cida Calada', 'F', '.F..F'), pes('Duda <b>Sem</b>', 'F', '....F'), pes('Eva Certa', 'F', '.F.F.'), pes('Fafa Faltou', 'F', '..x.F'),
  pes('Hugo Tres', 'M', 'F...F'), pes('Ivo Quatro', 'M', '....F'), pes('Zeca Horista', 'F', '.....', { tipo: 'HORISTA' }), pes('Lu Semsexo', '', '.....'), pes('Saiu', 'F', '.....', { arquivado: true })]);
BANGU[50].funcs[1].nome = 'Bia Motivo Silva'; BANGU[50].funcs[1]._nomesAnteriores = ['Bia Motivo'];
const CAXIAS = loja([pes('Mel Certa', 'F', 'F.F.F')]);
const ITAQUERA = loja([pes('Nina', 'F', '.....')]); delete ITAQUERA[50]; delete ITAQUERA[51];
const MAGLIA = loja([pes('Outra Maglia', 'F', '.....')]);
const reg = (acao, usuario, detalhes, em) => ({ loja: 'Bangu', usuario, acao, detalhes: Object.assign({ domingo: '2026-12-27' }, detalhes), criado_em: em });
const REGS = [reg('DOMINGO_SEM_FOLGA', 'Gerente G', { nome: 'Cida Calada', motivo: 'Não informado' }, '2026-12-27T12:00:00Z'), reg('DOMINGO_SEM_FOLGA', 'Gerente G', { nome: 'Cida Calada', motivo: 'Problema pessoal' }, '2026-12-26T12:00:00Z'),
  reg('TROCA_DOMINGO_AUTORIZADA', 'Sup S', { nome: 'Ana Autorizada', motivo: 'Problema pessoal', detalhe: 'mudança', lugar: 'Eva Certa' }, '2026-12-26T12:00:00Z'), reg('DOMINGO_SEM_FOLGA', 'Gerente G', { nome: 'BIA  MOTIVO', motivo: 'Compromisso de família' }, '2026-12-25T12:00:00Z'),
  Object.assign(reg('DOMINGO_SEM_FOLGA', 'Outro', { nome: 'Duda <b>Sem</b>', motivo: 'Cobrir' }, '2026-12-27T12:00:00Z'), { loja: 'Caxias' })];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (o) => {
    o = o || {}; const larg = o.larg || 390;
    const ctx = await browser.newContext({ viewport: { width: larg, height: 844 }, isMobile: larg < 768, hasTouch: larg < 768, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-27T11:00:00-03:00');
    await ctx.addInitScript(() => { try { Object.entries({ gn_painel_modo: 'abas', gn_painel_aba: 'abas', gn_painel_idx: 'novo', gn_painel_folha: 'novo' }).forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) {} });
    const lidas = [], escritas = [], est = { cai: !!o.cai };
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      if (/gn_chk_auditoria/.test(u) && r.request().method() !== 'GET') escritas.push(u);
      if (/TROCA_DOMINGO_AUTORIZADA/.test(u)) { lidas.push(u); if (est.cai) return r.fulfill({ status: 500, body: 'x' }); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(REGS.filter(x => u.includes('eq.' + x.detalhes.domingo))) }); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) { await page.goto('file://' + CAMINHOS.pub('gn-home.html')); try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashTab', '_telasSobrepostas', 'DASH_GRUPOS'], ['renderDashboard', '_setDashTab', '_domToggle']); break; } catch (e) { if (t >= 4) throw e; } }
    await page.evaluate(([dados, rota]) => {
      session = { id: 1, nome: 'Dono', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      ['login-screen', 'login'].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = 'none'; });
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _dashFat = {}; _dashFatPrev = {}; _dashPer = 'sem'; _dashManut = {}; _dashManutParada = {}; LOJAS_LISTA = rota;
      try { renderModules(session, true); } catch (e) {}
      _dashComissoesAll = dados; _setDashTab('domingos');
    }, [o.dados || [['BANGU', BANGU], ['CAXIAS', CAXIAS], ['ITAQUERA', ITAQUERA], ['MAGLIA', MAGLIA]].map(([loja, all_data]) => ({ loja, all_data })), o.rota || ['BANGU', 'CAXIAS', 'ITAQUERA', 'MAGLIA']]);
    await page.waitForTimeout(700);
    return { ctx, page, erros, lidas, escritas, est };
  };
  const txt = p => p.evaluate(() => document.getElementById('dash-section').innerText.replace(/\s+/g, ' '));
  const dados = p => p.evaluate(() => { const d = gnDomingos.atual(); return { t: d.tot, l: Object.fromEntries(d.lojas.map(x => [x.l.userKey, { se: x.semEscala, p: x.pessoas.map(p => [p.nome, p.seguidos, p.m.tipo, p.piso]) }])) }; });

  let a = await abrir(), p = a.page, d = await dados(p), nomes = d.l.BANGU.p.map(x => x[0]);
  check('entram as mulheres com 2+ e o homem com 4+ domingos trabalhados', JSON.stringify(d.l.BANGU.p.map(x => x.slice(0, 3))) === JSON.stringify([['Duda <b>Sem</b>', 4, 'sem'], ['Ivo Quatro', 4, 'sem'], ['Ana Autorizada', 2, 'aut'], ['Bia Motivo Silva', 2, 'mot'], ['Cida Calada', 2, 'nao']]), d.l.BANGU.p);
  check('falta quebra a sequência; quem folgou, homem com 3, horista e arquivado ficam fora', !nomes.some(n => /Fafa|Eva|Hugo|Zeca|Saiu/.test(n)), nomes);
  check('sem homem ou mulher: fora da conta, mas dito', d.t.semSexo === 1 && !nomes.includes('Lu Semsexo'), d.t);
  check('escala que não foi salva não vira zero', d.l.ITAQUERA.se === true && /Itaquera Sem a escala desta semana salva –/.test(await txt(p)), await txt(p));
  check('Maglia fora', !d.l.MAGLIA && !/Maglia/.test(await txt(p)));
  let t = await txt(p);
  check('números do topo', /Domingo 27\/12/.test(t) && /Sem a folga 5 4 mulheres e 1 homem/i.test(t) && /Com motivo 2 1 com senha/i.test(t) && /Não informado 1/i.test(t) && /Sem registro 2/i.test(t), t);
  check('o registro mais novo vale, e o de outra loja não conta', d.t.nao === 1 && d.t.sem === 2);
  check('sem a linha de período do Painel (o domingo tem a sua)', await p.evaluate(() => !document.querySelector('#dash-section .dash-period, #dash-section .per-btn')));
  // Celular: abre por cima
  await p.evaluate(() => document.querySelector('.dom-loja[data-loja="BANGU"] > div').click()); await p.waitForTimeout(400);
  const f = await p.evaluate(() => { const e = document.getElementById('pt-folha'); const g = e && e.querySelector('.gav'); return g ? g.innerText.replace(/\s+/g, ' ') : ''; });
  check('tocar na loja abre por cima, com motivo e quem respondeu', /Autorizado por Sup S: Problema pessoal \(mudança\)\. Folga no lugar: Eva Certa/.test(f) && /Compromisso de família \(respondeu Gerente G\)/.test(f) && /Não informado \(Gerente G não respondeu\)/.test(f) && /Sem registro/.test(f), f);
  check('mulher leva o lembrete do pagamento em dobro, homem não', (f.match(/conferir pagamento em dobro/g) || []).length === 4, f);
  check('nome com sinal de HTML aparece como texto', /Duda <b>Sem<\/b>/.test(f));
  if (process.env.GN_FOTOS) { await p.screenshot({ path: process.env.GN_FOTOS + '/dom_folha.png' }); }
  await p.evaluate(() => document.querySelector('#pt-folha [data-ptf="x"]').click()); await p.waitForTimeout(300);
  if (process.env.GN_FOTOS) { await p.evaluate(() => document.querySelector('.dom-nav').scrollIntoView()); await p.evaluate(() => window.scrollBy(0, -130)); await p.screenshot({ path: process.env.GN_FOTOS + '/dom.png' }); }
  // WhatsApp
  const w = await p.evaluate(() => { let u = ''; const o = window.open; window.open = x => { u = x; }; gnDomingos.wpp(); window.open = o; return decodeURIComponent(u.split('text=')[1] || ''); });
  check('WhatsApp com resumo, loja, pessoa e quem está sem escala', /Domingo 27\/12\*/.test(w) && /5 pessoas sem a folga do domingo: 2 com motivo, 1 não informado, 2 sem registro/.test(w) && /• Cida Calada: 2 domingos seguidos\. Não informado/.test(w) && /Sem a escala da semana salva: Itaquera/.test(w), w);
  // Navegação
  const antes = a.lidas.length; await p.evaluate(() => gnDomingos.andar(1)); await p.waitForTimeout(500); d = await dados(p); t = await txt(p);
  check('próximo domingo: previsto, e quem volta a folgar sai da lista', /Domingo 03\/01 Previsto na escala/.test(t) && !d.l.BANGU.p.some(x => /Ana|Cida|Duda|Ivo/.test(x[0])) && d.l.BANGU.p.some(x => /Bia/.test(x[0]) && x[1] === 3), d.l.BANGU.p);
  check('lê só os motivos do domingo aberto', a.lidas.length === antes + 1 && /eq\.2027-01-03/.test(a.lidas[a.lidas.length - 1]), a.lidas);
  await p.evaluate(() => gnDomingos.andar(-1)); await p.waitForTimeout(300); check('voltar não relê o que acabou de ler', a.lidas.length === antes + 1, a.lidas.length);
  check('nada é gravado', !a.escritas.length); check('sem erro de página', !a.erros.length, a.erros); await a.ctx.close();

  for (const larg of [320, 360, 1280]) {
    a = await abrir({ larg }); await a.page.evaluate(() => { gnDomingos.estado.aberta = 'BANGU'; renderDashboard(); });
    const s = await a.page.evaluate(() => [...document.querySelectorAll('.dom-loja, .dom-nav, .dom-nav button, .dom-pes')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1).length);
    check('cabe em ' + larg + ' px', s === 0, s); if (larg === 1280) check('no computador abre no lugar', await a.page.evaluate(() => !!document.querySelector('.dom-loja[data-loja="BANGU"] .dom-det'))); await a.ctx.close();
  }
  a = await abrir({ cai: true }); t = await txt(a.page);
  check('sem ler os motivos: avisa e não diz "sem registro"', /Não deu para ler os motivos/.test(t) && /Sem a folga 5/i.test(t) && /Sem registro …/i.test(t), t);
  a.est.cai = false; await a.page.evaluate(() => gnDomingos.denovo()); await a.page.waitForTimeout(500); check('tentar de novo resolve', /Não informado 1/i.test(await txt(a.page))); await a.ctx.close();
  a = await abrir({ rota: ['CAXIAS'] }); d = await dados(a.page); check('supervisor com rota vê só as lojas dele', Object.keys(d.l).join() === 'CAXIAS' && d.t.n === 0, d); await a.ctx.close();

  await browser.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: suíte morreu → ' + e.stack); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); });
