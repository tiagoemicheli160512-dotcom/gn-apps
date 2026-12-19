// Painel › Visitas em 3 abas (19/12/2026, escolhido pelo dono na prévia): 📌 Agora, 🏪 Lojas e
// 👤 Pessoas, com menu embaixo como o Painel. Lojas abre em cards (um por loja: dias sem visita
// presencial, próxima planejada, semanas do mês); tocar no card abre a ficha da loja. Cobertura e
// Provisão ficam em Lojas; Relatório, Calendário e Ranking em Pessoas — sem mudança no que fazem.
// Relógio: sábado 19/12/2026 15h. Dados no formato do banco (gn_chk_visitas, loja = chkKey).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

const P = (loja, data, visitante, ch, sa, tipo) => ({ id: loja + data + visitante + (tipo || ''), loja, data, visitante, hora_chegada: ch, hora_saida: sa, tipo_visita: tipo || 'presencial' });
const PL = (loja, data, visitante) => ({ id: 'pl' + loja + data, loja, data, visitante, hora_chegada: 'PLAN', hora_saida: 'PLAN', tipo_visita: null });
const VISITAS = [
  P('Nova América', '2026-12-18', 'Anderson', '13:40', null),          // aberta desde ontem
  P('Rancho', '2026-12-18', 'Anderson', '12:17', '13:43'), P('Pedreira', '2026-12-18', 'Anderson', '10:11', '11:41'),
  P('Norte Shopping', '2026-12-18', 'Tiago', '08:31', '15:22'), P('Norte Shopping', '2026-12-16', 'Tiago', '11:22', '21:27'),
  P('Bangu', '2026-12-15', 'Tiago', '10:06', '15:45'), P('Guarulhos', '2026-12-13', 'Anderson', '10:14', '21:20'),
  P('Itaquera', '2026-12-12', 'Anderson', '10:00', '18:00'), P('Caxias', '2026-12-09', 'Tiago', '10:00', '15:00'),
  P('Boulevard', '2026-12-08', 'Tiago', '10:00', '15:00'), P('São Gonçalo', '2026-11-29', 'Tiago', '10:00', '12:00'),
  P('Maglia', '2026-12-17', 'Anderson', '11:51', '16:17'),
  P('Caxias', '2026-12-18', 'Tiago', '10:05', '21:59', 'remoto'),      // remoto não tira a Caxias do atraso
];
const PLANOS = [PL('Caxias', '2026-12-15', 'Tiago'), PL('Boulevard', '2026-12-17', 'Tiago'), PL('Norte Shopping', '2026-12-16', 'Tiago'),
  PL('Caxias', '2026-12-20', 'Tiago'), PL('São Gonçalo', '2026-12-21', 'Tiago'), PL('Guarulhos', '2026-12-22', 'Anderson')];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (sess) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 412, height: 900 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-19T15:00:00');
    await ctx.addInitScript(s => { try { localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ ts: Date.now() }, s))); } catch (e) {} }, sess);
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      let body = [];
      if (/gn_chk_visitas/.test(u) && /order=data\.desc/.test(u)) body = VISITAS;                   // Cobertura (90 dias)
      else if (/gn_chk_visitas/.test(u) && /select=id,loja,data,hora_chegada,hora_saida/.test(u)) body = VISITAS.concat(PLANOS); // Agora/Lojas
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    const p = await ctx.newPage(); p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + HOME);
    await p.waitForFunction(() => { try { return typeof abrirVisitasSupervisor === 'function' && typeof session !== 'undefined' && !!session && Array.isArray(LOJAS_LISTA); } catch (e) { return false; } }, null, { timeout: 30000 });
    await p.waitForTimeout(800);
    await p.evaluate(() => { const cg = GN_LOJAS.find(l => l.userKey === 'CAMPO GRANDE'); if (cg) cg.inativa = true; return abrirVisitasSupervisor(); });
    await p.waitForFunction(() => /sem visita presencial/.test((document.getElementById('visitas-sup-content') || {}).innerText || ''), null, { timeout: 15000 });
    return { ctx, p };
  };
  const txt = p => p.evaluate(() => document.getElementById('visitas-sup-content').innerText);

  // ── Mestre ──
  let { ctx, p } = await abrir({ id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } });
  const ag = await txt(p);
  // A folha entra deslizando de baixo (animação slideUp do .picker-sheet): medir no meio dela dá
  // posições deslocadas. Espera a animação da própria folha terminar.
  await p.evaluate(() => Promise.all(document.querySelector('#visitas-sup-overlay .picker-sheet').getAnimations().map(a => a.finished.catch(() => {}))));
  const menu = await p.evaluate(() => {
    const m = document.getElementById('visitas-sup-menu'), r = m.getBoundingClientRect(), sc = document.getElementById('visitas-sup-scroll').getBoundingClientRect();
    return { txt: m.innerText.replace(/\s+/g, ' '), on: m.querySelector('.on').innerText.replace(/\s+/g, ' '), fundo: Math.round(r.bottom), alto: innerHeight, rolagemAcaba: Math.round(sc.bottom), topoMenu: Math.round(r.top), botoes: m.querySelectorAll('button').length };
  });
  check('abre em 📌 Agora, com o menu de 3 botões embaixo', menu.botoes === 3 && /Agora/.test(menu.on) && /Lojas/.test(menu.txt) && /Pessoas/.test(menu.txt), menu);
  check('menu colado no rodapé e a rolagem acaba em cima dele (não esconde nada)', Math.abs(menu.fundo - menu.alto) <= 1 && menu.rolagemAcaba <= menu.topoMenu + 1, menu);
  check('Agora: número grande = 3 lojas (São Gonçalo, Boulevard, Caxias)', /^\s*3\s*$/m.test(ag) && await p.evaluate(() => document.querySelectorAll('#visitas-sup-content .vs-card').length) === 3, ag.slice(0, 300));
  check('Agora: remoto não conta (Caxias continua atrasada)', /Caxias/.test(ag), ag);
  check('Agora: visita aberta da Nova América, com quem e a hora', /Nova América: visita aberta desde sex 18\/12/.test(ag) && /Anderson chegou às 13:40/.test(ag), ag);
  check('Agora: combinadas que não aconteceram (Caxias 15, Boulevard 17) e não a do Norte (feita)', /2 visitas combinadas não aconteceram/.test(ag) && /Caxias ter 15\/12/.test(ag) && /Boulevard qui 17\/12/.test(ag) && !/Norte Shopping qua 16\/12/.test(ag), ag);
  check('Agora: próximas visitas a partir de amanhã', /dom 20\/12/.test(ag) && /seg 21\/12/.test(ag), ag);

  // Lojas: cards
  await p.click('#visitas-sup-menu button:nth-child(2)');
  await p.waitForTimeout(300);
  const cards = await p.evaluate(() => [...document.querySelectorAll('#visitas-sup-content .vs-card')].map(c => c.querySelector('.nm').innerText + '=' + c.querySelector('.d').innerText.replace(/\s+/g, '') + '|' + [...c.querySelectorAll('.vs-sem i')].map(i => i.className.replace('vs-s-', '')).join('')));
  check('Lojas: 10 cards, sem Maglia e sem loja inativa', cards.length === 10 && !cards.some(c => /Maglia|Campo Grande/.test(c)), cards);
  check('Lojas: a mais atrasada primeiro (São Gonçalo, 20 dias)', /^São Gonçalo=20dias/.test(cards[0]), cards[0]);
  check('Lojas: semanas da Caxias (✕ ✓ planejada · ·)', cards.includes('Caxias=10dias|xvp00'), cards);
  check('Lojas: Itaquera — esta semana ainda falta', cards.includes('Itaquera=7dias|xva00'), cards);
  const sub = await p.evaluate(() => [...document.querySelectorAll('#visitas-sup-content .vs-sub button')].map(b => b.innerText));
  check('Lojas: Cards, Lista (Cobertura) e Semanas (Provisão)', sub.join('|') === '🏪 Cards|🗺️ Lista|🗓 Semanas', sub);

  // Ficha
  await p.click('#visitas-sup-content .vs-card:nth-child(3)');   // Caxias
  await p.waitForSelector('#vs-ficha');
  const ficha = await p.evaluate(() => document.getElementById('vs-ficha').innerText);
  check('ficha da Caxias: 10 dias, combinada que não aconteceu e próxima dom 20/12', /Caxias/.test(ficha) && /10 dias/.test(ficha) && /Combinada e não aconteceu/.test(ficha) && /ter 15\/12/.test(ficha) && /dom 20\/12/.test(ficha), ficha);
  await p.click('#vs-ficha .bt.pri');   // Planejar → Provisão
  await p.waitForTimeout(300);
  const prov = await p.evaluate(() => ({ view: _visSupView, ficha: !!document.getElementById('vs-ficha'), on: document.querySelector('#visitas-sup-menu .on').innerText, sub: document.querySelector('#visitas-sup-content .vs-sub .on').innerText }));
  check('Planejar fecha a ficha e abre 🗓 Semanas (Provisão) dentro de Lojas', prov.view === 'provisao' && !prov.ficha && /Lojas/.test(prov.on) && /Semanas/.test(prov.sub), prov);
  await p.click('#visitas-sup-menu button:nth-child(1)');
  await p.click('#visitas-sup-menu button:nth-child(2)');
  check('Lojas lembra a última tela aberta (Semanas)', await p.evaluate(() => _visSupView) === 'provisao');

  // Pessoas
  await p.click('#visitas-sup-menu button:nth-child(3)');
  await p.waitForTimeout(400);
  const pes = await txt(p);
  check('Pessoas: números de 30 dias dos dois supervisores, remoto à parte', /Últimos 30 dias/.test(pes) && /Anderson/.test(pes) && /Tiago/.test(pes) && /remotos/.test(pes), pes.slice(0, 400));
  check('Pessoas: abre no Relatório, com Calendário e Ranking ao lado', await p.evaluate(() => _visSupView) === 'relatorio' && /📅 Calendário/.test(pes) && /🏆 Ranking/.test(pes), pes.slice(0, 400));
  await ctx.close();

  // ── Supervisor com rota (Nova América, Guarulhos, Itaquera): só as dele, sem nome de colega ──
  ({ ctx, p } = await abrir({ id: 5, nome: 'Anderson', loja: 'GERAL', cargo: 'supervisor', permissoes: { lojas_supervisor: ['NOVA AMERICA', 'GUARULHOS', 'ITAQUERA'] } }));
  const sAg = await txt(p);
  check('supervisor: vê a própria visita aberta', /visita aberta/.test(sAg), sAg);
  check('supervisor: não vê os planos do Tiago nem lojas fora da rota', !/combinadas? não aconte/.test(sAg) && !/Caxias|Boulevard|São Gonçalo/.test(sAg), sAg);
  await p.click('#visitas-sup-menu button:nth-child(2)');
  await p.waitForTimeout(300);
  const sCards = await p.evaluate(() => document.querySelectorAll('#visitas-sup-content .vs-card').length);
  check('supervisor: 3 cards, só a rota', sCards === 3, sCards);
  await p.click('#visitas-sup-menu button:nth-child(3)');
  await p.waitForTimeout(400);
  const sPes = await p.evaluate(() => (document.querySelector('#visitas-sup-content .vs-box') || {}).innerText || '');
  check('supervisor: Pessoas só com ele', /Anderson/.test(sPes) && !/Tiago/.test(sPes), sPes);
  await ctx.close();

  check('sem erro de página', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
