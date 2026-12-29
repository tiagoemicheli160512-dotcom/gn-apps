// "No ranking são 90 dias para poder formar a nota, com 3 visitas dentro de 90 dias. Porém não
//  aparece qual é o prazo que falta... a contar da primeira visita." (28/12/2026)
//
// Loja em formação mostra quantas faltam, até que dia e quantos dias restam — no Painel ›
// Visitas › Ranking e no card da Home da loja. A conta do ranking não muda: o servidor aqui
// filtra por data igual ao banco (data=gte.X), então o último dia e o dia seguinte são os da
// consulta de verdade, não os de uma conta paralela do teste.
//
// 29/12/2026, "Mostrar a validade": quem já tem 3 visitas mostra até que dia a posição vale — o
// último dia com 3 visitas nos 90 dias. Com 4 ou mais, não é o vencimento da mais antiga.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

const salao = (loja, data, n, visita) => ({ loja, data, tipo: 'salao', visita_id: visita || loja + data, finalizada: true, dados: { itens: { visual: { limpeza_geral: n } } } });
const cozinhaVazia = (loja, data) => ({ loja, data, tipo: 'cozinha', visita_id: loja + data, finalizada: true, dados: { itens: {} } });
const NOVOS = [
  salao('Boulevard', '2026-11-13', 8), salao('Boulevard', '2026-11-28', 6),                                   // 2 visitas
  salao('São Gonçalo', '2026-12-20', 9),                                                                      // 1 visita, vira o ano
  salao('Bangu', '2026-11-15', 7), salao('Bangu', '2026-11-18', 7), salao('Bangu', '2026-12-01', 7),          // 3 visitas
  salao('Caxias', '2026-12-05', 8, 'mesma'), Object.assign(salao('Caxias', '2026-12-05', 6, 'mesma'), { id: 2 }), // duas avaliações na mesma visita
  cozinhaVazia('Pedreira', '2026-12-10'),                                                                     // finalizada sem nota: não é visita avaliada
  salao('Guarulhos', '2026-10-05', 5), salao('Guarulhos', '2026-12-15', 5), salao('Guarulhos', '2026-10-20', 5), salao('Guarulhos', '2026-11-30', 5), // 4 visitas, fora de ordem
];
// Fechado no app Check-list antes de 14/11: também conta (é o caso da Norte Shopping).
const ANTIGOS = [{ loja: 'Norte Shopping', data_operacao: '2026-10-14', supervisao: { fechada: true, itens: { visual: { limpeza_geral: 7 } } }, supervisao_cozinha: null, auditorias_padrao: {} }];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (quando, largura, arq) => {
    const ctx = await browser.newContext({ viewport: { width: largura || 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, quando);
    await ctx.addInitScript(() => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ ts: Date.now(), id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } })); } catch (e) {} });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      const desde = (u.match(/data(?:_operacao)?=gte\.(\d{4}-\d\d-\d\d)/) || [])[1] || '9999';
      let body = [];
      if (/gn_visita_checklist\?finalizada/.test(u)) body = NOVOS.filter(x => x.data >= desde);
      else if (/checklist_diario\?data_operacao=gte.*supervisao_cozinha/.test(u)) body = ANTIGOS.filter(x => x.data_operacao >= desde);
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    const p = await ctx.newPage(); p.on('pageerror', e => erros.push(String(e.message || e)));
    await p.goto('file://' + (arq || HOME));
    await p.waitForFunction(() => { try { return typeof abrirVisitasSupervisor === 'function' && !!session && Array.isArray(LOJAS_LISTA) && !!window.GNVck && VCK_RANK_MIN === 3; } catch (e) { return false; } }, null, { timeout: 30000 });
    return { ctx, p };
  };
  const ranking = async (p) => {
    await p.evaluate(() => { _vckRedeCache = null; _visReincData = null; abrirVisitasSupervisor(); _visSupView = 'reincidencia'; _renderVisitasSupContent(); if (!_visReincData) _carregarVisReincidencia(); });
    await p.waitForFunction(() => _visReincData && !_visReincCarregando && /Ranking das lojas/.test(document.getElementById('visitas-sup-content').textContent), null, { timeout: 15000 });
    return p.evaluate(() => {
      const T = document.getElementById('visitas-sup-content'), nome = l => LOJA_DISPLAY[_normLoja(l)] || l;
      const linhas = {};
      _visReincData.ranking.forEach(l => {
        const el = [...T.querySelectorAll('div')].filter(d => /^(🥇|🥈|🥉|\d+º|—)/.test(d.textContent.trim()) && d.textContent.includes(nome(l.loja))).pop();
        linhas[l.loja] = el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
      });
      return { linhas, rk: _visReincData.ranking, txt: T.textContent.replace(/\s+/g, ' ') };
    });
  };

  let { ctx, p } = await abrir('2026-12-28T21:56:00-03:00');
  if (!(await p.evaluate(() => typeof _vckPrazoFormacao === 'function'))) {
    console.log('FALHOU: o prazo do ranking não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }

  // ── 0, 1, 2 e 3 visitas ──
  const a = await ranking(p);
  check('2 visitas: falta 1, até 1ª + 90 (13/11 → 11/02), 45 dias', /em formação · 2 de 3 visitas ?⏳ Falta 1 até 11\/02 · restam 45 dias/.test(a.linhas['Boulevard']), a.linhas['Boulevard']);
  check('1 visita: faltam 2; virada do ano (20/12 → 20/03/2027, 82 dias)', /1 de 3 visitas ?⏳ Faltam 2 até 20\/03 · restam 82 dias/.test(a.linhas['São Gonçalo']), a.linhas['São Gonçalo']);
  check('3 visitas: tem posição e mostra até quando vale (15/11 → 13/02, 47 dias), sem "Falta"', /🥇 ?Bangu 3 visitas ?⏳ Vale até 13\/02 · restam 47 dias/.test(a.linhas['Bangu']) && !/Falta/.test(a.linhas['Bangu']), a.linhas['Bangu']);
  check('4 visitas: vale até a 3ª mais recente sair (20/10 → 18/01), não a mais antiga (05/10 → 03/01)', /🥈 ?Guarulhos 4 visitas.*⏳ Vale até 18\/01 · restam 21 dias/.test(a.linhas['Guarulhos']), a.linhas['Guarulhos']);
  check('e a tela explica o que é "Vale até"', /"Vale até" é o último dia com 3 visitas dentro dos 90 dias. Sem visita nova até lá, a loja volta para "em formação"/.test(a.txt), a.txt.slice(0, 700));
  check('0 visita: sem visita avaliada, sem prazo na linha', /sem visita avaliada/.test(a.linhas['Itaquera']) && !/⏳/.test(a.linhas['Itaquera']), a.linhas['Itaquera']);
  check('e a tela diz que o prazo começa na 1ª visita com check-list finalizado', /O prazo de 90 dias começa na 1ª visita com check-list finalizado/.test(a.txt), a.txt.slice(0, 500));
  check('check-list finalizado sem nota não abre prazo (Pedreira)', /sem visita avaliada/.test(a.linhas['Pedreira']) && !/⏳/.test(a.linhas['Pedreira']), a.linhas['Pedreira']);
  check('duas avaliações no mesmo dia: a conta é a de sempre (2 de 3) e o prazo sai desse dia (05/12 → 05/03)', /2 de 3 visitas ?⏳ Falta 1 até 05\/03/.test(a.linhas['Caxias']), a.linhas['Caxias']);
  check('check-list antigo (app Check-list, antes de 14/11) também abre prazo: 14/10 → 12/01, no limite de 15 dias', /1 de 3 visitas ?⏳ Faltam 2 até 12\/01 · restam 15 dias/.test(a.linhas['Norte Shopping']), a.linhas['Norte Shopping']);

  // ── Destaque ──
  const cor = await p.evaluate(() => { const f = (pr, h) => _vckPrazoFormacao({ emFormacao: true, visitas: 2, primeira: pr }, h).perto; return [f('2026-11-13', '2027-01-26'), f('2026-11-13', '2027-01-27'), f('2026-11-13', '2027-02-11')]; });
  check('destaque com 15 dias ou menos (16 não, 15 sim, último dia sim)', JSON.stringify(cor) === '[false,true,true]', cor);
  const pinta = await p.evaluate(() => [...document.querySelectorAll('#visitas-sup-content .vck-prazo')].map(e => e.textContent.replace(/\s+/g, ' ').slice(0, 24) + '|' + /txt-amber/.test(e.getAttribute('style'))));
  check('só a Norte (15 dias) em âmbar', pinta.length === 6 && pinta.filter(x => /true/.test(x)).length === 1 && /12\/01/.test(pinta.find(x => /true/.test(x))), pinta);

  // ── O caso real da Norte Shopping em 29/12: 14/10, 17/11 e 27/11 ──
  const norte = await p.evaluate(() => {
    const v = (...ds) => ds.map(data => ({ loja: 'Norte Shopping', data, tipo: 'salao', dados: { itens: { visual: { limpeza_geral: 7 } } } }));
    const f = (regs, h) => _vckValidadePosicao(_vckRanking(regs).find(l => l.loja === 'Norte Shopping'), h);
    return { hoje: f(v('2026-10-14', '2026-11-17', '2026-11-27'), '2026-12-29'),
      nova: f(v('2026-10-14', '2026-11-17', '2026-11-27', '2027-01-05'), '2027-01-05'),
      mesmoDia: f(v('2026-12-10', '2026-11-01', '2026-12-10'), '2026-12-29'),
      duas: f(v('2026-11-17', '2026-11-27'), '2026-12-29'),
      velha: f(v('2026-10-14', '2026-11-17', '2026-11-27'), '2027-01-13') };
  });
  check('Norte: vale até 12/01, 14 dias, em destaque', norte.hoje && norte.hoje.txt === 'Vale até 12/01 · restam 14 dias' && norte.hoje.perto === true, norte);
  check('com uma visita nova, passa a valer até 15/02 (a de 17/11)', norte.nova && norte.nova.ate === '2027-02-15' && !norte.nova.perto, norte.nova);
  check('duas avaliações no mesmo dia contam como a conta de sempre (01/11 → 30/01)', norte.mesmoDia && norte.mesmoDia.ate === '2027-01-30', norte.mesmoDia);
  check('com 2 visitas não há validade', norte.duas === null, norte.duas);
  check('tela aberta desde ontem: "A posição valeu até 12/01"', norte.velha && norte.velha.txt === 'A posição valeu até 12/01', norte.velha);

  // ── A conta não mudou: mesma posição, média e ordem da versão anterior ──
  // (só dá pra comparar quando a versão anterior não é este mesmo arquivo)
  if (fs.existsSync(CAMINHOS.BASE_HOME)) {
    const b = await abrir('2026-12-28T21:56:00-03:00', 390, CAMINHOS.BASE_HOME);
    const antes = await ranking(b.p); await b.ctx.close();
    const limpa = rk => JSON.stringify(rk.map(l => [l.loja, l.pos, l.total, l.visitas, l.avaliacoes, l.media, l.reincidentes, !!l.emFormacao]));
    check('ranking igual ao da versão anterior (posição, média, visitas, ordem)', limpa(antes.rk) === limpa(a.rk), [antes.rk, a.rk]);
  }

  // ── Home da loja ──
  const home = (loja, aberto) => p.evaluate(async ([loja, aberto]) => {
    const antes = LOJAS_LISTA; LOJAS_LISTA = [loja]; _vckHomeRankAberto = aberto;
    await _renderVisitaResultadoHome(true, { id: 9, nome: 'G', loja, cargo: 'gerente', permissoes: {} }, false);
    LOJAS_LISTA = antes;
    return document.getElementById('visita-resultado-home-card').textContent.replace(/\s+/g, ' ');
  }, [loja, aberto]);
  const hb = await home('BOULEVARD', false);
  check('Home: loja em formação vê o mesmo prazo', /Ranking em formação/.test(hb) && /2 de 3 visitas avaliadas/.test(hb) && /⏳ Falta 1 até 11\/02 · restam 45 dias/.test(hb), hb);
  const hbA = await home('BOULEVARD', true);
  check('Home aberta: o prazo aparece uma vez só, e nenhuma outra loja em formação', (hbA.match(/Falta 1 até/g) || []).length === 1 && !/São Gonçalo|Caxias|Norte Shopping/.test(hbA), hbA);
  const hi = await home('ITAQUERA', false);
  check('Home: sem visita, diz que o prazo começa na primeira', /ainda não entra no ranking/.test(hi) && /O prazo de 90 dias pra fechar 3 visitas começa na primeira/.test(hi), hi);
  check('Home aberta: a validade da loja do pódio não aparece pra outra loja', /🥇 ?Bangu/.test(hbA) && !/Vale até \d/.test(hbA), hbA);
  const hg = await home('BANGU', false);
  check('Home: loja com posição vê até quando ela vale', /1º de 2/.test(hg) && /⏳ Vale até 13\/02 · restam 47 dias/.test(hg) && !/Falta/.test(hg), hg);
  const hgA = await home('BANGU', true);
  check('Home aberta: a validade aparece uma vez só, e só a da própria loja', (hgA.match(/Vale até \d/g) || []).length === 1 && /Guarulhos/.test(hgA) && !/18\/01/.test(hgA), hgA);
  await ctx.close();

  // ── Validade: a mais antiga sai e nada muda; no último dia ainda tem posição; no seguinte, não ──
  ({ ctx, p } = await abrir('2027-01-04T10:00:00-03:00'));
  let v = await ranking(p);
  check('a visita mais antiga (05/10) saiu: 3 visitas, mesma validade (18/01), agora em âmbar', /🥈 ?Guarulhos 3 visitas.*Vale até 18\/01 · restam 14 dias/.test(v.linhas['Guarulhos']), v.linhas['Guarulhos']);
  await ctx.close();
  ({ ctx, p } = await abrir('2027-01-18T23:30:00-03:00'));
  v = await ranking(p);
  check('último dia da validade: ainda tem posição e a tela diz que é hoje', /🥈 ?Guarulhos 3 visitas.*Vale até hoje, último dia/.test(v.linhas['Guarulhos']), v.linhas['Guarulhos']);
  await ctx.close();
  ({ ctx, p } = await abrir('2027-01-19T00:10:00-03:00'));
  v = await ranking(p);
  check('dia seguinte: perdeu a posição e voltou para "em formação" (30/11 → 28/02)', /— ?Guarulhos.*em formação · 2 de 3 visitas ?⏳ Falta 1 até 28\/02/.test(v.linhas['Guarulhos']), v.linhas['Guarulhos']);
  await ctx.close();

  // ── Véspera, último dia (23h30 aqui já é o dia seguinte em UTC) e dia seguinte, com o corte da consulta ──
  ({ ctx, p } = await abrir('2027-02-10T12:00:00-03:00'));
  let r = await ranking(p);
  check('véspera: resta 1 dia', /Falta 1 até 11\/02 · resta 1 dia/.test(r.linhas['Boulevard']), r.linhas['Boulevard']);
  await ctx.close();
  ({ ctx, p } = await abrir('2027-02-11T23:30:00-03:00'));
  r = await ranking(p);
  check('último dia: a 1ª visita ainda conta (2 de 3) e a tela diz que é hoje', /2 de 3 visitas ?⏳ Falta 1 até hoje, último dia/.test(r.linhas['Boulevard']), r.linhas['Boulevard']);
  await ctx.close();
  ({ ctx, p } = await abrir('2027-02-12T00:10:00-03:00'));
  r = await ranking(p);
  check('dia seguinte: a 1ª saiu e a conta segue da visita de 28/11 (1 de 3, até 26/02), não do zero', /1 de 3 visitas ?⏳ Faltam 2 até 26\/02 · restam 14 dias/.test(r.linhas['Boulevard']), r.linhas['Boulevard']);
  // Tela que ficou aberta de um dia pro outro, com o dado de ontem: não inventa dia negativo.
  const velho = await p.evaluate(() => _vckPrazoFormacao({ emFormacao: true, visitas: 2, primeira: '2026-11-13' }).txt);
  check('tela aberta desde ontem: "O prazo terminou em 11/02"', velho === 'O prazo terminou em 11/02', velho);
  await ctx.close();

  // ── Cabe no celular: nada cortado, nome da loja inteiro ──
  for (const w of [320, 360, 390, 430]) {
    ({ ctx, p } = await abrir('2026-12-28T21:56:00-03:00', w));
    await ranking(p);
    const m = await p.evaluate(() => {
      const caixa = document.getElementById('visitas-sup-content').getBoundingClientRect(), ruim = [];
      const bloco = [...document.querySelectorAll('#visitas-sup-content div')].filter(d => /^🏆 Ranking das lojas/.test(d.textContent.trim()) && !/Reincidência/.test(d.textContent)).shift();
      bloco.querySelectorAll('span').forEach(e => { const b = e.getBoundingClientRect(); if (getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1 || b.right > caixa.right + 1 || b.width < 8 && e.textContent.trim()) ruim.push(e.textContent.slice(0, 40) + ' ' + Math.round(b.width) + '/' + e.scrollWidth); });
      return { ruim, spans: bloco.querySelectorAll('span').length };
    });
    check(`${w} px: nenhum texto do ranking cortado`, m.spans > 30 && !m.ruim.length, m);
    for (const loja of ['BOULEVARD', 'BANGU']) {
    const h = await p.evaluate(async (loja) => {
      LOJAS_LISTA = [loja]; _vckHomeRankAberto = false;   // fechado: "Ver ranking" é o botão mais largo
      await _renderVisitaResultadoHome(true, { id: 9, nome: 'G', loja, cargo: 'gerente', permissoes: {} }, false);
      const cx = document.createElement('div'); cx.style.cssText = 'position:fixed;left:16px;right:16px;top:0;z-index:99999;background:#fff'; cx.innerHTML = document.getElementById('visita-resultado-home-card').innerHTML; document.body.appendChild(cx);
      const lim = cx.getBoundingClientRect().right, n = cx.querySelectorAll('.vck-prazo span').length;
      return { n, ruim: [...cx.querySelectorAll('span')].filter(e => e.getBoundingClientRect().right > lim + 1 || (getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1)).map(e => e.textContent.slice(0, 40) + ' ' + e.clientWidth + '/' + e.scrollWidth) };
    }, loja);
    check(`${w} px: card da Home cabe (${loja})`, h.n === 2 && !h.ruim.length, h);
    }
    await ctx.close();
  }

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
