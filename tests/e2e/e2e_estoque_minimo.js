// 📉 Estoque mínimo por loja (23/12/2026, pedido do dono: "margem de segurança de cada produto,
// levando em consideração a saída média por semana, prazo de entrega, rupturas… por exemplo,
// Bangu, tantos itens estão abaixo do mínimo necessário"). Dados inventados, contas feitas à mão:
//  - mínimo = venda de segunda até o dia da entrega + margem, arredondado pra unidade contada;
//  - zerado / não dura até a entrega / entrou na margem / perto / tranquilo;
//  - semana negativa sai da conta; 2 negativas, poucas semanas ou compra por fora = sem mínimo;
//  - o que entrou depois da contagem conta; 0,01 digitado é zerado; pedido da semana anterior;
//  - Home da loja (gerente e mestre na loja), Atenção do Painel e DRE › Estoque › 📉 Mínimo;
//  - não aparece: Maglia, São Paulo, GERAL, contagem velha, banco fora; não acusa quem só está na margem.
// Contraprova: no origin/main não existe gn-estoque-minimo.js — falha no 1º passo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_HOME || 'gn-home.html';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
const DTS = ['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'];
const Z = [0, 0, 0, 0, 0, 0, 0];
// Saída constante de `s` por semana: começa com 100, repõe s, e a última contagem é `fim`.
const fixo = (id, s, fim, depois, pend, dia) => [id, [100, 100, 100, 100, 100, 100, fim], [s, s, s, s, s, s - 100 + fim, depois || 0], pend == null ? null : pend, dia || null];
const IT = [
  fixo(901, 70, 0.01),                       // zerado (a loja digitou 0,01)
  fixo(902, 70, 20, 0, 60, '2026-12-22'),    // curto; entrega passou do dia
  fixo(903, 70, 45, 0, 60, '2026-12-24'),    // margem; a caminho
  fixo(904, 70, 55),                         // perto (mínimo 50, 1,2× = 60)
  fixo(905, 70, 10, 90),                     // tranquilo: entrou depois
  [906, [100, 100, 100, 100, 100, 100, 5], [-30, -30, 70, 70, 70, -25, 0], null, null],   // 2 negativas: sem base
  fixo(907, 70, 5),                          // comprado por fora: sem base
  [908, [10, 10, 10, 10, 10, 10, 10], Z, null, null],   // parado
  [909, [10, 10, 10, 10, 10, 10, null], [5, 5, 5, 5, 5, 5, 0], null, null],               // não contou
  fixo(910, 70, 15),                         // fornecedor k=8: pedido da semana anterior, chega terça
];
const cat = {}; IT.forEach(r => { cat[r[0]] = ['Item ' + r[0], r[0] === 910 ? 'FORN ANTERIOR' : 'FORN QUARTA', 'TESTE', 'un', 1, r[0] === 907]; });
cat[901][0] = 'Leite <b>condensado</b>';
const BASE = lojas => ({ hoje: '2026-12-23', ritmo: [10, 10, 10, 10, 10, 10, 10], forn: { 'FORN QUARTA': [3, 40], 'FORN ANTERIOR': [8, 40] }, cat, lojas });
const LJ = { BANGU: { dts: DTS, it: IT }, CAXIAS: { dts: DTS, it: [fixo(903, 70, 45)] }, PEDREIRA: { dts: DTS.map(d => d.replace('2026-12-21', '2026-12-14')), it: IT } };

(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [], pedidos = []; let fora = false;
  async function abrir(sess, larg) {
    const x = await b.newContext({ viewport: { width: larg || 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-23T10:00:00-03:00');
    await x.addInitScript(s => { try { localStorage.setItem('gn_session_v1', s); } catch (e) {} }, JSON.stringify(Object.assign({ id: 1, nome: 'Teste', permissoes: {}, ts: Date.parse('2026-12-23T13:00:00Z') }, sess)));
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await x.route('**/rest/v1/**', r => {
      const u = r.request().url(), json = (j, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(j) });
      if (/rpc\/gn_estoque_minimo_dados/.test(u)) {
        if (fora) return json({ message: 'fora' }, 500);
        const p = JSON.parse(r.request().postData()).p_lojas; pedidos.push(p);
        const l = {}; Object.keys(p).forEach(k => { if (LJ[k]) l[k] = LJ[k]; }); return json(BASE(l));
      }
      return json([]);
    });
    const p = await x.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + CAMINHOS.pub(ARQ));
    await p.waitForFunction(() => { try { return typeof _computeAlertas === 'function' && LOJAS_LISTA.length > 0; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.waitForTimeout(1200);
    // Travas das outras rotinas (a loja de teste não tem dado nenhum) não são o que se mede aqui.
    await p.addStyleTag({ content: '[id*="trava"],[id^="gate-"],[id*="overlay"],[id*="acesso"],body > [role="dialog"]{display:none!important}' });
    return p;
  }
  const g = await abrir({ cargo: 'gerente', loja: 'BANGU' });
  if (!await g.evaluate(() => !!window.gnEstoqueMinimo)) { check('existe o módulo do estoque mínimo', false); console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(1); }

  // 1) Conta pura
  const R = await g.evaluate(d => window.gnEstoqueMinimo.calcular(d).lojas.BANGU, BASE(LJ));
  const de = id => R.itens.find(x => x.id === id);
  check('mínimo = 4 dias (seg a qui) de 10 + 1 dia de margem = 50', de(902).min === 50 && Math.abs(de(902).ate - 40) < 1e-6 && de(902).saida === 70, de(902));
  check('0,01 na contagem vira zerado', de(901).nivel === 'zero' && de(901).tem === 0 && de(901).falta === 50, de(901));
  check('abaixo do que vende até a entrega = não dura', de(902).nivel === 'curto' && de(902).falta === 30, de(902));
  check('dura, mas abaixo do mínimo = na margem', de(903).nivel === 'margem' && de(903).falta === 5, de(903));
  check('até 20% acima = perto; não conta como abaixo', de(904).nivel === 'perto' && de(904).falta === 0, de(904));
  check('o que entrou depois da contagem conta', de(905).nivel === 'ok' && de(905).tem === 100, de(905));
  check('2 semanas negativas = sem base, e diz por quê', de(906).tipo === 'sem_base' && /3 semanas|2 semanas/.test(de(906).porque) && de(906).min === undefined, de(906));
  check('comprado por fora = sem base', de(907).tipo === 'sem_base' && de(907).porque === 'comprado por fora', de(907));
  check('item que não sai e item não contado ficam de fora', de(908).tipo === 'parado' && de(909).tipo === 'nao_contou', [de(908), de(909)]);
  check('entrega com 8 dias = pedido anterior, chega na terça: mínimo 30', de(910).dia === 1 && de(910).anterior && de(910).min === 30 && de(910).nivel === 'curto', de(910));
  check('totais: 4 abaixo (1 zerado, 2 não duram, 1 na margem), 2 sem entrega, 1 sem confirmar', R.abaixo === 4 && R.zero === 1 && R.curto === 2 && R.margem === 1 && R.semPedido === 2 && R.semConfirmar === 1, [R.abaixo, R.zero, R.curto, R.margem, R.semPedido, R.semConfirmar]);
  check('pior primeiro na lista', R.itens.slice(0, 2).map(x => x.id).join() === '901,902' , R.itens.map(x => x.id));
  const uma = await g.evaluate(d => { const c = JSON.parse(JSON.stringify(d)); c.lojas.BANGU.it = [[902, [100, 100, 100, 100, 100, 100, 20], [70, 70, -10, 70, 70, -10, 0], null, null]]; c.ritmo = null; c.forn = {}; return window.gnEstoqueMinimo.calcular(c).lojas.BANGU.itens[0]; }, BASE(LJ));
  check('1 semana negativa só sai da conta; fornecedor sem histórico = estimado', uma.tipo === 'ok' && uma.validas === 5 && uma.saida === 70 && uma.estimado && uma.dia === 3, uma);
  const gr = await g.evaluate(d => { const c = JSON.parse(JSON.stringify(d)); const f = i => [i, [10, 10, 10, 10, 10, 10, 1], [7, 7, 7, 7, 7, -2, 0], 5, '2026-12-24']; c.lojas.BANGU.it = [f(339), f(341)]; c.cat[340] = ['Papelão', 'FORN QUARTA', 'X', 'un', 1, false]; c.cat[339] = c.cat[341] = c.cat[340]; return window.gnEstoqueMinimo.calcular(c).lojas.BANGU.itens; }, BASE(LJ));
  check('embalagens iguais são somadas num item só', gr.length === 1 && gr[0].saida === 14 && gr[0].tem === 2 && gr[0].pend === 10 && /somadas/.test(gr[0].nome), gr);

  // 2) Home da loja
  await g.waitForSelector('#estoque-minimo-home-card .em-card', { state: 'attached', timeout: 8000 }).catch(() => {});
  const home = () => g.evaluate(() => { const e = document.getElementById('estoque-minimo-home-card'), l = document.querySelector('[data-home-item="estoque-minimo-home-card"]'); return { t: e.textContent, h: e.innerHTML, linha: l && l.querySelector('.home-acao-row').textContent }; });
  const h = await home();
  check('Home: linha em "Precisa de você hoje" com o número', /4 itens abaixo do mínimo/.test(h.linha || ''), h.linha);
  check('…com situação da entrega de cada um', /Entrega sem confirmar: 60 un, previsto 22\/12/.test(h.t) && /A caminho: 60 un, previsto 24\/12/.test(h.t) && /Sem entrega a caminho/.test(h.t), h.t);
  check('…nome do item escapado (sem HTML)', /Leite <b>condensado<\/b>/.test(h.t) && !/<b>condensado/.test(h.h), h.t.slice(0, 300));
  check('…pede só a própria loja', pedidos.length > 0 && pedidos.every(p => Object.keys(p).join() === 'BANGU' && p.BANGU === 'bangu'), pedidos);
  await g.click('[data-home-item="estoque-minimo-home-card"] .home-acao-row > div');
  await g.locator('#estoque-minimo-home-card .em-item summary').first().click();
  const n0 = await g.evaluate(async () => { await _renderEstoqueMinimoHome(true, session, false); return { ab: document.querySelectorAll('#estoque-minimo-home-card .em-item[open]').length, larg: document.documentElement.scrollWidth }; });
  check('toque abre o item, e a atualização da Home não fecha', n0.ab === 1 && n0.larg <= 390, n0);
  await g.locator('#estoque-minimo-home-card').screenshot({ path: require('path').join(CAMINHOS.TMP, 'estoque_minimo_home.png') });
  const some = async s => g.evaluate(async s => { const e = document.getElementById('estoque-minimo-home-card'); if (s.limpar) window.gnEstoqueMinimo._limpar(); await _renderEstoqueMinimoHome(s.m !== false, s.sess, false); return e.innerHTML + (e.dataset.homeEstado || ''); }, s);
  check('Maglia, São Paulo, login sem loja e cards desligados: nada', !(await some({ sess: { loja: 'MAGLIA' } })) && !(await some({ sess: { loja: 'ITAQUERA' } })) && !(await some({ sess: { loja: 'GERAL' } })) && !(await some({ sess: { loja: 'BANGU' }, m: false })));
  check('contagem com mais de uma semana: não acusa', !(await some({ sess: { loja: 'PEDREIRA' } })));
  check('volta a aparecer na loja certa', /4 itens/.test(await some({ sess: { loja: 'BANGU' } })));
  fora = true;
  check('banco fora: não aparece e não quebra', !(await some({ sess: { loja: 'BANGU' }, limpar: true })));
  fora = false; await g.close();

  // 3) Painel
  const m = await abrir({ cargo: 'mestre', loja: 'GERAL' });
  const al = await m.evaluate(async () => {
    window.gnEstoqueMinimo._limpar();
    _dashEstMin = await window.gnEstoqueMinimo.carregar(LOJAS_LISTA); _dashFat = {}; _dashFatPrev = {};
    return _computeAlertas().filter(a => a.ico === '📉' && a.tipo === 'estoque_min');
  });
  const ult = pedidos[pedidos.length - 1];
  check('Painel pede só lojas do Rio que operam', !ult.MAGLIA && !ult.ITAQUERA && !ult.GUARULHOS && ult.BANGU && ult.RANCHO === 'nova_iguacu', ult);
  check('Atenção: só Bangu (Caxias está só na margem; Pedreira com contagem velha), sem tocar o sino', al.length === 1 && al[0].loja === 'BANGU' && al[0].sev === 2 && /4 itens abaixo do mínimo/.test(al[0].msg) && /2 sem entrega a caminho/.test(al[0].sub), al);
  const rot = await m.evaluate(() => { const d = document.createElement('div'); _attLojasAbertas.add('BANGU'); d.innerHTML = _buildAlertsFeed(); const bt = d.querySelector('#att-loja-BANGU .alrt-acao'); return bt && bt.textContent + bt.getAttribute('onclick'); });
  check('…com botão que abre a lista da loja', /Ver a lista_estMinAbrir\('BANGU'\)/.test(rot || ''), rot);
  await m.evaluate(() => { _estMinAbrir('BANGU'); });
  await m.waitForSelector('.est-minimo .em-loja-tit', { timeout: 12000 }).catch(() => {});
  const pn = await m.evaluate(() => { const e = document.querySelector('.est-minimo'); return e && { tit: (e.querySelector('.em-loja-tit') || {}).textContent, rank: [...e.querySelectorAll('[data-em-loja]')].map(b => b.textContent), itens: e.querySelectorAll('.em-item').length, t: e.textContent }; });
  check('DRE › Estoque › Mínimo abre na loja do aviso, ranking do pior pro melhor', pn && /Bangu: 4 itens abaixo/.test(pn.tit) && pn.rank.length === 3 && /Caxias1/.test(pn.rank[2]) && pn.itens === 4, pn);
  if (pn) {
    await m.fill('.est-minimo .em-busca', '902'); check('busca filtra', await m.locator('.est-minimo .em-item').count() === 1);
    await m.click('.est-minimo [data-em-f="sem"]'); await m.fill('.est-minimo .em-busca', '');
    check('"Sem base" lista os 2 itens com o motivo', await m.locator('.est-minimo .em-item').count() === 2 && /comprado por fora/.test(await m.textContent('.est-minimo .em-lista')));
    await m.click('.est-minimo [data-em-loja="PEDREIRA"]'); check('loja com contagem velha é avisada', /antiga: falta a desta semana/.test(await m.textContent('.est-minimo')));
    const w = await m.evaluate(d => { const c = window.gnEstoqueMinimo.calcular(d); return window.gnEstoqueMinimo.texto('Bangu', c.lojas.BANGU, c.hoje); }, BASE(LJ));
    check('texto do WhatsApp com quantidade, mínimo e entrega', /\*Zerado\*/.test(w) && /tem 20, mínimo 50 un\. Entrega sem confirmar/.test(w), w);
    check('sem rolagem pro lado', await m.evaluate(() => document.querySelector('.est-minimo').scrollWidth <= document.querySelector('.est-minimo').clientWidth + 1));
    await m.locator('.est-minimo').screenshot({ path: require('path').join(CAMINHOS.TMP, 'estoque_minimo_painel.png') });
  }
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await b.close(); process.exit(falhou ? 1 : 0);
})();
