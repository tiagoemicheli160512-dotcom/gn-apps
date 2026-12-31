// Painel de Gestão — SELETOR DE LOJAS em cartões com número (gn-painel-seletor.js, 2027).
// Pedido do Tiago (20/12/2026): escolheu "Cartões com número" entre 3 prévias do seletor de
// lojas ("Trocar loja"). Cobra:
//  - no celular, a folha vira "Escolher loja" com ✕, "Todas as lojas" em cima com o % da rede e
//    um cartão por loja com o % da meta, separados em Rio de Janeiro e São Paulo;
//  - número e cor = os da parte Lojas × meta (venda/meta do período, verde no ritmo, amarelo
//    até 10% abaixo, vermelho abaixo); Maglia "sem meta", fora do número da rede;
//  - "💵 caixa de ontem aberto" só nas lojas do chip "💵 cx" e só se for do dia certo;
//  - tocar num cartão abre a loja (selecionarLojaMestre) e fecha a folha; a loja aberta
//    aparece marcada; ✕ e Fechar fecham;
//  - inativas e ferramentas do mestre recolhidas, com os mesmos onclick de antes; sem
//    ferramentas para quem não é mestre; supervisor de rota só vê a rota, sem Loja Teste;
//  - quem não vê o Painel de Gestão, ou sem venda carregada: cartões só com o nome;
//  - computador (≥768 px) e gn_painel_sel = 'antigo': a grade de sempre;
//  - nada passa da largura do celular; nenhum erro de JavaScript.
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) falha logo na espera,
// porque lá não existe o gn-painel-seletor.js (__gnPainelSeletor).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-20T10:00:00');
  // O _env deixa toda suíte com o seletor antigo; esta mede o novo, que é o padrão do app.
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_painel_sel'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', 'masterLoja', 'session', 'LOJA_TESTE'], ['renderLojaPickerGrid', 'openLojaPicker', 'selecionarLojaMestre', '_psAbrir']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta o seletor novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const espera = (ms) => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 120);

  // Cenário: mestre, Todas as lojas, semana com venda. Loja 0 na meta (verde), loja 1 a 93%
  // (amarelo), o resto a 67% (vermelho). Ritmo fixo em 100% pra cor não depender do dia.
  const montar = (extra) => page.evaluate((x) => {
    session = x.sess || { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    masterLoja = x.loja === undefined ? null : x.loja;
    document.getElementById('login-screen') && (document.getElementById('login-screen').style.display = 'none');
    document.getElementById('home-screen').style.display = 'block';
    window.__LISTA0 = window.__LISTA0 || LOJAS_LISTA.filter(k => k !== 'CAMPO GRANDE');   // sem banco, ninguém está inativo: tira a que o teste usa como inativa
    LOJAS_LISTA = x.lista ? x.lista : window.__LISTA0.slice();
    _lojasRestritas = !!x.lista;
    const fat = {};
    window.__LISTA0.forEach((k, i) => { fat[k] = i === 0 ? 80000 : i === 1 ? 70000 : 50000; });
    _dashFat = x.semFat ? null : fat; _dashPer = 'sem';
    _dashMetaDe = k => (k === LOJA_FORA_CONSOLIDADO ? 0 : 75000);
    _dashRitmoDe = () => 1;
    _lojasInativasVisiveis = () => (x.lista ? [] : ['CAMPO GRANDE']);
    window.__conferir0 = window.__conferir0 || window._chipsCxConferir;
    window._chipsCxConferir = x.conferir ? window.__conferir0 : async () => false;   // sem isto a leitura vazia do teste apaga o aviso
    window._chipsSemCx = x.cx === false ? undefined : { em: Date.now() - (x.idade || 0), dia: x.cxDiaVelho ? '2026-01-01' : _chipsDatas(new Date()).cxDia, lojas: [window.__LISTA0[1]] };
    openLojaPicker();
  }, extra || {});

  const estado = () => page.evaluate(() => {
    const ov = document.getElementById('picker-overlay');
    const folha = ov.querySelector('.picker-sheet');
    const cards = [...ov.querySelectorAll('.ps-c')].map(b => ({
      k: b.getAttribute('data-k'), n: (b.querySelector('.n') || {}).textContent || '', cor: ((b.querySelector('.n') || {}).className || '').replace('n', '').trim(),
      s: (b.querySelector('.s') || {}).textContent || '', av: !!b.querySelector('.av'), on: b.classList.contains('active'), aberta: /aberta/.test(b.textContent),
      oc: b.getAttribute('onclick'), dir: b.getBoundingClientRect().right }));
    const todas = ov.querySelector('.ps-todas');
    return {
      aberta: ov.classList.contains('open'), novo: !!folha && folha.classList.contains('ps-on'),
      titulo: (ov.querySelector('.ps-cab h3') || {}).textContent || '',
      todas: todas ? { t: todas.textContent.replace(/\s+/g, ' ').trim(), on: todas.classList.contains('active'), n: (todas.querySelector('.n') || {}).textContent || '' } : null,
      secs: [...ov.querySelectorAll('.ps-sec')].map(s => s.firstChild.textContent.trim()),
      cards, antigos: ov.querySelectorAll('.pick-btn').length,
      ferrBtn: !!ov.querySelector('[data-ps="ferr"]'), inatBtn: !!ov.querySelector('[data-ps="inat"]'),
      ferr: [...ov.querySelectorAll('.ps-ferr button')].map(b => b.getAttribute('onclick')),
      largo: folha ? Math.max(folha.scrollWidth - folha.clientWidth, document.getElementById('picker-grid').scrollWidth - document.getElementById('picker-grid').clientWidth) : 0,
      fechar: (() => { const c = folha && folha.querySelector('.pick-cancel'); return c ? getComputedStyle(c, '::before').content : ''; })(),
      altura: folha ? Math.round(folha.getBoundingClientRect().height) : 0,
      REG: Object.fromEntries(GN_LOJAS.map(l => [l.userKey, l.regiao])), LISTA: LOJAS_LISTA.slice(), TESTE: LOJA_TESTE, MAGLIA: LOJA_FORA_CONSOLIDADO,
    };
  });

  await montar(); await espera();
  let e = await estado();
  const L = e.LISTA;
  check('celular: abre a folha nova "Escolher loja" quase da altura da tela', e.aberta && e.novo && /Escolher loja/.test(e.titulo) && e.altura > 700, JSON.stringify({ a: e.aberta, n: e.novo, t: e.titulo, h: e.altura }));
  check('o subtítulo diz o período e "% da meta"', /Semana · .* · % da meta/.test(e.titulo), e.titulo);
  check('a grade antiga não aparece junto', e.antigos === 0, e.antigos);
  const ordem = [...L.filter(k => (e.REG[k] || 'RJ') === 'RJ'), ...L.filter(k => e.REG[k] === 'SP')];
  check('um cartão por loja, na ordem de sempre dentro de Rio e São Paulo', e.cards.filter(c => L.includes(c.k)).map(c => c.k).join('|') === ordem.join('|'), JSON.stringify(e.cards.map(c => c.k)));
  check('Loja Teste aparece para o mestre', e.cards.some(c => c.k === e.TESTE));
  check('separado em Rio de Janeiro e São Paulo', e.secs.join('|') === 'Rio de Janeiro|São Paulo', e.secs.join('|'));
  const c0 = e.cards.find(c => c.k === L[0]), c1 = e.cards.find(c => c.k === L[1]), c2 = e.cards.find(c => c.k === L[2]);
  check('número grande = venda/meta (107%, 93%, 67%)', c0.n === '107%' && c1.n === '93%' && c2.n === '67%', JSON.stringify([c0.n, c1.n, c2.n]));
  check('cor igual à do Lojas × meta: verde, amarelo, vermelho', c0.cor === 'ps-vd' && c1.cor === 'ps-am' && c2.cor === 'ps-vm', JSON.stringify([c0.cor, c1.cor, c2.cor]));
  check('valor vendido embaixo do número', /R\$ 80,0 mil/.test(c0.s), c0.s);
  const mg = e.cards.find(c => c.k === e.MAGLIA);
  check('Maglia: "sem meta" e "fora do total da rede"', !!mg && mg.n === 'sem meta' && /fora do total/.test(mg.s), JSON.stringify(mg));
  // Rede: só lojas com meta, sem a Maglia
  const esperado = await page.evaluate(() => { const ks = _lojasFatConsolidado(); let v = 0, m = 0; ks.forEach(k => { const mm = _dashMetaDe(k); if (mm > 0) { m += mm; v += _dashFat[k] || 0; } }); return Math.round(v / m * 100) + '%'; });
  check('"Todas as lojas" em cima, marcada, com o % da rede sem a Maglia', !!e.todas && e.todas.on && e.todas.n === esperado && /Todas as lojas/.test(e.todas.t), JSON.stringify(e.todas) + ' esperado ' + esperado);
  check('"💵 caixa de ontem aberto" só na loja do chip', e.cards.filter(c => c.av).map(c => c.k).join() === L[1], JSON.stringify(e.cards.filter(c => c.av).map(c => c.k)));
  check('inativas e ferramentas começam recolhidas', e.inatBtn && e.ferrBtn && !e.cards.some(c => c.k === 'CAMPO GRANDE') && e.ferr.length === 0);
  check('nada passa da largura do celular', e.largo <= 1 && e.cards.every(c => c.dir <= 390), JSON.stringify({ l: e.largo, d: Math.max(...e.cards.map(c => c.dir)) }));
  check('o botão de baixo diz "Fechar"', /Fechar/.test(e.fechar), e.fechar);

  await page.click('[data-ps="inat"]'); await espera();
  e = await estado();
  const cg = e.cards.find(c => c.k === 'CAMPO GRANDE');
  check('Inativas abre e mostra Campo Grande, que abre a loja como antes', !!cg && /selecionarLojaMestre\('CAMPO GRANDE'\)/.test(cg.oc), JSON.stringify(cg));
  await page.click('[data-ps="ferr"]'); await espera();
  e = await estado();
  // 24/12/2026: entrou o 🧪 Testar travas (e2e_testar_travas.js); as 4 de antes seguem iguais.
  check('Ferramentas do mestre: Testar travas + as 4, mesmos botões', e.ferr.join('|') === "location.href='gn-testar-travas.html'|" + 'abrirStatusLojas()|abrirFeriadoTrabalhado()|abrirLojaFechada()|abrirCaixaDiasJuntos()', e.ferr.join('|'));

  // Tocar num cartão abre a loja e fecha a folha
  await page.click(`.ps-c[data-k="${L[2]}"]`); await espera(250);
  let ml = await page.evaluate(() => ({ m: masterLoja, a: document.getElementById('picker-overlay').classList.contains('open') }));
  check('tocar no cartão abre a loja e fecha a folha', ml.m === L[2] && !ml.a, JSON.stringify(ml));
  await montar({ loja: L[2] }); await espera();
  e = await estado();
  const ca = e.cards.find(c => c.k === L[2]);
  check('a loja aberta aparece marcada ("aberta") e Todas as lojas não', ca.on && ca.aberta && !e.todas.on, JSON.stringify({ ca, t: e.todas }));
  await page.click('.ps-todas'); await espera(250);
  ml = await page.evaluate(() => masterLoja);
  check('"Todas as lojas" volta para a visão da rede', ml === null, ml);

  // ✕ fecha
  await montar(); await espera();
  await page.click('.ps-x'); await espera();
  check('✕ fecha', !(await page.evaluate(() => document.getElementById('picker-overlay').classList.contains('open'))));
  await montar(); await espera();
  await page.click('#picker-overlay .pick-cancel'); await espera();
  check('Fechar fecha', !(await page.evaluate(() => document.getElementById('picker-overlay').classList.contains('open'))));

  // Loja inativa aberta: Inativas já vem aberta
  await montar({ loja: 'CAMPO GRANDE' }); await espera();
  e = await estado();
  check('com uma inativa aberta, Inativas já vem aberta e marcada', (e.cards.find(c => c.k === 'CAMPO GRANDE') || {}).on === true);
  await page.evaluate(() => closeLojaPicker());

  // Aviso de caixa de outro dia não aparece
  await montar({ cxDiaVelho: true }); await espera();
  e = await estado();
  check('aviso de caixa de outro dia não aparece', !e.cards.some(c => c.av));
  await page.evaluate(() => closeLojaPicker());

  // 31/12/2026 (Tiago: "aparece como se tivesse ainda os caixas pendentes"): com uma loja aberta a lista guardada fica velha.
  // `fechou` = quem tem o caixa fechado no banco; 'cai' = a internet falha.
  let fechou = [];
  await page.route('**/rest/v1/gn_caixa_fechamento*', rt => fechou === 'cai' ? rt.abort() : rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fechou.map(loja => ({ loja, status: 'FECHADO' }))) }));
  const chkK = await page.evaluate(() => Object.fromEntries(GN_LOJAS.map(l => [l.userKey, l.chkKey])));
  await page.route('**/rest/v1/checklist_diario*', rt => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(L.map(k => ({ loja: chkK[k] || k }))) }));
  const comAviso = async () => (await estado()).cards.filter(c => c.av).map(c => c.k).join('|');
  await montar({ loja: L[2], idade: 3600e3 }); await espera();
  check('lista guardada há 1 hora não é mostrada como se fosse de agora', await comAviso() === '', await comAviso());
  await page.evaluate(() => closeLojaPicker());
  fechou = L.slice();
  await montar({ loja: L[2], conferir: true }); await espera(400);
  check('ao abrir, confere de novo: todos fecharam, o aviso some sem precisar tocar em nada', await comAviso() === '', await comAviso());
  await page.evaluate(() => closeLojaPicker());
  fechou = L.filter(k => k !== L[4]);
  await montar({ loja: L[2], idade: 3600e3, conferir: true }); await espera(400);
  check('loja que está mesmo com o caixa aberto continua avisada', await comAviso() === L[4], await comAviso());
  await page.evaluate(() => closeLojaPicker());
  fechou = 'cai';
  await montar({ loja: L[2], idade: 3600e3, conferir: true }); await espera(400);
  check('sem internet: não acusa ninguém', await comAviso() === '', await comAviso());
  await page.evaluate(() => closeLojaPicker());

  // Supervisor de rota: só a rota, sem Loja Teste, sem ferramentas
  await montar({ sess: { id: 2, nome: 'Anderson', cargo: 'supervisor', loja: 'GERAL', permissoes: { lojas_supervisor: [L[0], L[3]] } }, lista: [L[0], L[3]] }); await espera();
  e = await estado();
  check('supervisor de rota: só as lojas da rota, "(rota)", sem Loja Teste nem ferramentas', e.cards.map(c => c.k).join('|') === [L[0], L[3]].join('|') && /\(rota\)/.test(e.todas.t) && !e.ferrBtn && !e.inatBtn, JSON.stringify({ c: e.cards.map(c => c.k), t: e.todas.t, f: e.ferrBtn }));
  check('supervisor vê os números (vê o Painel de Gestão)', e.cards.every(c => /%$/.test(c.n)), JSON.stringify(e.cards.map(c => c.n)));
  await page.evaluate(() => closeLojaPicker());

  // Quem não vê o Painel de Gestão: só nomes
  await montar({ sess: { id: 3, nome: 'Adm', cargo: 'administrador', loja: 'GERAL', permissoes: { master: true } } }); await espera();
  e = await estado();
  check('quem não vê o Painel de Gestão: cartões só com o nome, sem número nem aviso', e.novo && e.cards.length > 5 && !e.cards.some(c => /%/.test(c.n) || c.av) && !e.ferrBtn && !/%/.test(e.todas.n), JSON.stringify(e.cards.slice(0, 3)));
  await page.evaluate(() => closeLojaPicker());

  // Sem venda carregada: só nomes
  await montar({ semFat: true }); await espera();
  e = await estado();
  check('sem venda carregada: cartões só com o nome, ferramentas continuam', e.novo && !e.cards.some(c => /%/.test(c.n)) && e.ferrBtn, JSON.stringify(e.cards.slice(0, 2)));
  await page.evaluate(() => closeLojaPicker());

  // Tema escuro: o texto do número continua legível (verde claro, não o verde escuro)
  await page.evaluate(() => document.documentElement.setAttribute('data-tema', 'escuro'));
  await montar(); await espera();
  const corEsc = await page.evaluate(() => getComputedStyle(document.querySelector('.ps-c .n.ps-vd')).color);
  check('tema escuro: verde claro no número', corEsc === 'rgb(110, 231, 168)', corEsc);
  await page.evaluate(() => { closeLojaPicker(); document.documentElement.removeAttribute('data-tema'); });

  // Chave 'antigo': a grade de sempre
  await page.evaluate(() => localStorage.setItem('gn_painel_sel', 'antigo'));
  await montar(); await espera();
  e = await estado();
  check('gn_painel_sel = "antigo": a grade de sempre, sem folha nova', !e.novo && e.antigos >= L.length && e.cards.length === 0, JSON.stringify({ n: e.novo, a: e.antigos }));
  await page.evaluate(() => { closeLojaPicker(); localStorage.removeItem('gn_painel_sel'); });

  // Computador: a grade de sempre
  await page.setViewportSize({ width: 1100, height: 900 }); await espera(150);
  await montar(); await espera();
  e = await estado();
  check('computador (≥768 px): a grade de sempre', !e.novo && e.antigos >= L.length && e.cards.length === 0, JSON.stringify({ n: e.novo, a: e.antigos }));
  await page.evaluate(() => closeLojaPicker());
  await page.setViewportSize({ width: 390, height: 860 }); await espera(150);
  await montar(); await espera();
  e = await estado();
  check('de volta ao celular, o seletor novo volta', e.novo && e.cards.length > 5);

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
