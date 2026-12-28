// Painel de Gestão — MODO INICIANTE (gn-painel-iniciante.js, 28/12/2026).
// Pedido do Tiago: treinar alguém novo sem a pessoa se perder nas abas do Painel. Cobra:
//  - desligado (o padrão): nada do modo na tela e o Painel igual; só o ❔ Guia ganha o cartão de ligar,
//    e só para quem abre o Painel;
//  - ligado: menu com Hoje/Abas/Apps, roteiro de 5 passos no Hoje, "Precisa de você" continua;
//  - o roteiro abre a aba de verdade (_setDashTab), no período certo (travas/presença = semana atual;
//    venda e caixa = último dia aberto), com a frase, "Olhe primeiro" e o que fazer;
//  - "Olhe primeiro": só quem se destaca; dado que não chegou aparece escrito, nunca "tudo certo";
//    venda não lançada é dita como tal; período mudado pela pessoa apaga a indicação;
//  - passo 5 junta as lojas dos passos anteriores; faltando passo, diz qual;
//  - Abas: 6 + 4 e "Ver tudo" com o resto de DASH_GRUPOS (todas as abas, sem repetir);
//  - aviso do Hoje leva para a aba com a explicação; voltar do celular volta uma tela;
//  - nada é gravado no banco; nada passa da largura (320, 360, 412); computador e loja: como antes;
//  - desligar devolve o Painel completo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-28T11:53:00');
  await ctx.addInitScript(() => { try {
    if (sessionStorage.getItem('ini_t')) return; sessionStorage.setItem('ini_t', '1');
    localStorage.removeItem('gn_painel_idx'); localStorage.removeItem('gn_painel_folha');
    localStorage.setItem('gn_painel_modo', 'geral'); localStorage.setItem('gn_painel_aba', 'hoje');
  } catch (e) {} });
  const gravou = [];
  await ctx.route('**/rest/v1/**', r => { const m = r.request().method(); if (m !== 'GET' && m !== 'OPTIONS' && m !== 'HEAD') gravou.push(m + ' ' + r.request().url().split('/rest/v1/')[1]);
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', '_dashTab', 'DASH_GRUPOS', '_bloqDados'], ['renderDashboard', '_setDashTab', '_painelMenuAtualizar', '_painelMenuIr']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  if (!await page.evaluate(() => !!window.gnPainelIniciante)) { console.log('FALHOU: falta o modo iniciante (gn-painel-iniciante.js)'); console.log('\n0 OK, 1 falhou'); process.exit(1); }
  const espera = ms => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 150);
  const foto = async n => { if (FOTOS) await page.screenshot({ path: FOTOS + '/' + n + '.png' }); };

  await page.evaluate(() => {
    session = { id: 1, nome: 'Teste', cargo: 'supervisor', loja: 'GERAL', permissoes: {} }; masterLoja = null;
    LOJAS_LISTA = LOJAS_LISTA.filter(k => k !== 'CAMPO GRANDE');
    const ls = document.getElementById('login-screen'); if (ls) ls.style.display = 'none';
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    // venda do domingo 27/12, do domingo anterior, cancelado e valor das notas sem 10%
    window.T = { 'BANGU': [23265, 36379, 371.64, 689.23], 'BOULEVARD': [22344, 29118, 68.98, 198.96], 'CAXIAS': [34149, 48646, 21.99, 2883.11], 'GUARULHOS': [18057, 32213, 668.91, 1760.23],
      'ITAQUERA': [24939, 39647, 6.99, 1361.52], 'NORTE SHOPPING': [40021, 51298, 0, 0], 'NOVA AMERICA': [54564, 72314, 173.97, 2215.66], 'RANCHO': [12613, 27713, 13.99, 481.87],
      'PEDREIRA': [31584, 43241, 261.88, 3152.53], 'SÃO GONÇALO': [24175, 40940, 1022.86, 1039.72] };
    window.PRES = ['BANGU', 'BOULEVARD', 'CAXIAS', 'ITAQUERA', 'NORTE SHOPPING', 'NOVA AMERICA', 'PEDREIRA', 'SÃO GONÇALO'];
    window.CARGAS = [];
    _loadDashAll = async () => {
      CARGAS.push(_dashPer + ':' + _dashOff());
      const dia = _dashPer === 'dia', col = i => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v[i]]));
      _dashFat = dia ? col(0) : {}; _dashFatPrev = dia ? col(1) : {}; _dashFatPrevCheio = _dashFatPrev; _dashFatComp = _dashFat; _dashFatPrevFeriados = [];
      const it = (i, f) => Object.fromEntries(Object.entries(T).filter(([, v]) => v[i]).map(([k, v]) => [k, [Object.assign({ data: '2026-12-27', valor: v[i] }, f)]]));
      _dashCancelPer = dia ? it(2, { motivo: 'Cliente desistiu', foto: 'x' }) : {}; _dashDeclPer = {};
      _dashSem10Per = dia ? it(3, { mesa: '1', garcom: 'A' }) : {}; _dashSem10CaixasPer = {}; _dashDeclSem10Per = {};
      _dashPresencaHoje = PRES.map(k => ({ loja: k, nome: 'Pessoa', cargo: 'gerente', estado: 'no_horario', hora_confirmacao: '08:00' })); _dashCorrecoes = [];
      _dashChk = new Set(LOJAS_LISTA); _dashManut = {}; _dashManutCrit = 0; _dashPendenciasEssenciais = { CAXIAS: [{ chave: 'nf', emoji: '🧾', label: 'Nota Fiscal' }] };
      renderDashboard();
    };
    _loadBloqueios = async (ini, fim) => {
      const l = (loja, tipo, res) => ({ loja, tipo, dia: '2026-12-28', hard: false, detalhe: '', primeiro_em: '2026-12-28T14:00:00Z', ultimo_visto_em: '2026-12-28T14:10:00Z', resolvido_em: res ? '2026-12-28T14:20:00Z' : null });
      _bloqDados = { chave: ini + '|' + fim, em: Date.now(), rows: window.BLOQ_NULL ? null : [l('CAXIAS', 'abertura'), l('NORTE SHOPPING', 'abertura'), l('BANGU', 'caixa', true), l('MAGLIA', 'abertura')] };
      if (_dashTab === 'bloqueios') renderDashboard();
    };
    _carnesBuscarSemana = () => new Promise(() => {});
    _buildAlertasUrgentesCard = () => '<div style="border-left:3px solid rgb(220, 38, 38)"><div>🚨 Alertas urgentes · 1 em aberto</div><div>Bangu: teste</div></div>';
    ['_buildPendenciasEssenciaisCard', '_buildVendaFaltaCard', '_buildFechamentoSemanalCard', '_buildCienciaMesCard', '_buildFeriasUmaSemanaCard', '_buildVisitasHojeCard'].forEach(n => { window[n] = () => ''; });
    _dashPer = 'sem'; _dashWoff = 0;
    return _loadDashAll();
  });
  await espera();

  const vis = `(el => !!el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden')`;
  const estado = () => page.evaluate(v => {
    const vis = eval(v), q = s => document.querySelector(s), txt = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
    const ini = q('#dash-section .ini'), o = ini && ini.querySelector('.ini-o'), pe = q('.ini-pe');
    return { pa: q('#home-screen').getAttribute('data-pa'), tab: _dashTab, per: _dashPer + ':' + _dashOff(), ini: vis(ini), tit: txt(ini && ini.querySelector('.ini-t')), txt: txt(ini), frase: txt(ini && ini.querySelector('.ini-f')),
      olhe: vis(o) ? txt(o) : '', cls: o ? o.className : '', lojas: o ? [...o.querySelectorAll('li strong')].map(e => e.textContent) : [],
      pe: vis(pe) ? txt(pe) : '', peBase: vis(pe) ? Math.round(innerHeight - pe.getBoundingClientRect().bottom) : null, menuAlt: q('#pa-menu') ? q('#pa-menu').offsetHeight : 0,
      menu: [...document.querySelectorAll('#pa-menu button')].filter(b => vis(b)).map(b => b.getAttribute('data-pa')), on: (q('#pa-menu button.on') || { getAttribute() {} }).getAttribute('data-pa'),
      n: txt(ini && ini.querySelector('.ini-n')), oks: document.querySelectorAll('.ini-l.ok').length, precisa: vis(q('.vg-p-hoje')), topo: vis(q('#painel-topo')), hero: vis(q('#hero')), barra: vis(q('.pi-barra')), grupos: vis(q('.dash-wrap > .dash-grupos')),
      real: [...document.querySelectorAll('.dash-wrap > *')].filter(e => vis(e) && !e.matches('.ini,.ini-pe')).length, folha: !!(q('#pt-folha') && q('#pt-folha').classList.contains('on')),
      largo: document.documentElement.scrollWidth - innerWidth, y: Math.round(scrollY), classes: document.body.className };
  }, vis);
  const sai = () => page.evaluate(() => [...document.querySelectorAll('.ini *,.ini-pe *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length);
  const toca = async s => { await page.click(s); await espera(); };
  const proximo = () => toca('.ini-pe [data-ini="proximo"]');

  // ── Desligado: igual a antes ──
  let e = await estado();
  check('desligado por padrão: nada do modo na tela', !e.ini && !/\bini-/.test(e.classes), e.classes);
  check('desligado: menu com os 5 botões e acompanhamento no Hoje', e.menu.length === 5 && e.topo, e.menu.join());
  await page.evaluate(() => _painelMenuIr('abas')); await espera();
  e = await estado();
  check('desligado: 🗂 Abas com a barra de sempre', e.barra && e.hero && e.tab === 'fat', JSON.stringify({ b: e.barra, h: e.hero, t: e.tab }));
  const cargas0 = await page.evaluate(() => CARGAS.length);
  await page.evaluate(() => { session.cargo = 'compras'; abrirGuia(); });
  check('Guia de quem não abre o Painel: sem o cartão', !await page.evaluate(() => !!document.getElementById('ini-guia')));
  await page.evaluate(() => { session.cargo = 'supervisor'; fecharGuia(); abrirGuia(); });
  check('Guia do supervisor: cartão de ligar', /Ligar o modo iniciante/.test(await page.textContent('#ini-guia')));
  await foto('0-guia');

  // ── Ligado ──
  await toca('#ini-guia-bt');
  e = await estado();
  check('ligou: Hoje com o roteiro, 0 de 5', e.pa === 'hoje' && e.ini && /^0 de 5/.test(e.n) && /Roteiro do dia/.test(e.txt), e.txt);
  check('ligou: Guia fechou', !await page.evaluate(() => document.getElementById('guia-overlay').classList.contains('open')));
  check('menu com Hoje, Abas e Apps', e.menu.join() === 'hoje,abas,apps', e.menu.join());
  check('"Precisa de você hoje" continua; acompanhamento sai do Hoje', e.precisa && !e.topo);
  check('ligar não recarrega dados', await page.evaluate(() => CARGAS.length) === cargas0);
  await foto('1-hoje');

  // ── Roteiro ──
  await toca('.ini-d [data-ini-passo="0"]');
  e = await estado();
  check('passo 1: Bloqueios na semana atual', e.tab === 'bloqueios' && e.per === 'sem:0' && /Passo 1 de 5/.test(e.txt), e.tab + ' ' + e.per);
  check('passo 1: frase e conteúdo de verdade embaixo', /perderam um prazo/.test(e.frase) && e.real > 0 && !e.barra && !e.grupos && !e.hero, JSON.stringify(e).slice(0, 300));
  check('passo 1: aponta só quem está travada agora (sem a resolvida nem a Maglia)', e.lojas.sort().join() === 'Caxias,Norte Shopping' && /travada agora: Check-list de abertura/.test(e.olhe), e.olhe);
  check('botão do passo colado em cima do menu, que segue no Hoje', e.pe === 'Já olhei. Ir para o passo 2' && Math.abs(e.peBase - e.menuAlt) <= 1 && e.on === 'hoje', JSON.stringify([e.pe, e.peBase, e.menuAlt, e.on]));
  await foto('2-passo1');
  await toca('.ini [data-ini="ruim"]');
  check('"Está ruim?" abre o que fazer', /cobre só aquilo/.test((await estado()).txt));
  await proximo(); e = await estado();
  check('passo 2: Presença aponta quem está sem ninguém', e.tab === 'presenca' && e.lojas.sort().join() === 'Guarulhos,Nova Iguaçu', e.tab + ' ' + e.olhe);
  check('passo 2: "o que fazer" começa fechado', !/veja em Folgas/.test(e.txt));
  await foto('3-passo2');
  await proximo(); e = await estado();
  check('passo 3: venda de ontem (Dia, -1)', e.tab === 'fat' && e.per === 'dia:-1', e.tab + ' ' + e.per);
  check('passo 3: só quem caiu bem mais que a rede', e.lojas.join() === 'Nova Iguaçu,Guarulhos' && /caiu 54%\. A rede caiu 32%/.test(e.olhe), e.olhe);
  await foto('4-passo3');
  await proximo(); e = await estado();
  check('passo 4, tela 1: Cancelamentos', e.tab === 'cancel' && /tela 1 de 2/.test(e.txt) && e.lojas.join() === 'São Gonçalo,Guarulhos' && /R\$ 1\.023 ontem/.test(e.olhe), e.olhe);
  check('passo 4: o botão diz a próxima tela', /Agora, Sem 10%/.test(e.pe), e.pe);
  await proximo(); e = await estado();
  check('passo 4, tela 2: Sem 10%', e.tab === 'sem10' && e.lojas.join() === 'Pedreira,Caxias' && /R\$ 315 dos 10%/.test(e.olhe), e.olhe);
  await foto('5-passo4b');
  const cargas = await page.evaluate(n => CARGAS.slice(n), cargas0);
  check('o roteiro só recarrega quando o período muda', cargas.join() === 'dia:-1', cargas.join());
  await proximo(); e = await estado();
  check('passo 5: Por onde começar = Guarulhos, com 3 motivos', /Por onde começar/.test(e.tit) && /Comece por Guarulhos/i.test(e.txt) && await page.locator('.ini-1 li').count() === 3 && e.real === 0, e.txt);
  check('passo 5: as outras lojas vêm depois', (await page.$$eval('.ini-m b', x => x.map(y => y.textContent))).join() === 'Caxias,Nova Iguaçu,Norte Shopping,Pedreira,São Gonçalo');
  check('passo 5: sem "ainda não conferi"', !/Ainda não conferi/.test(e.txt));
  await foto('6-passo5');
  await proximo(); await espera(300); e = await estado();
  check('fim: Hoje com 5 de 5', e.pa === 'hoje' && /^5 de 5/.test(e.n) && e.oks === 5 && !e.pe, JSON.stringify([e.pa, e.n, e.oks]));
  await foto('7-fim');

  // ── O dia: guarda, vira e recomeça ──
  const dia = await page.evaluate(() => JSON.parse(localStorage.getItem('gn_painel_ini_dia')));
  check('progresso guardado no aparelho com o dia', dia.dia === '2026-12-28' && dia.ok.length === 5, JSON.stringify(dia));
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('gn_painel_ini_dia')); d.dia = '2026-12-27'; localStorage.setItem('gn_painel_ini_dia', JSON.stringify(d)); renderDashboard(); }); await espera();
  check('dia novo começa do zero', /^0 de 5/.test((await estado()).n));
  await toca('.ini-l[data-ini-passo="4"]'); e = await estado();
  check('passo 5 direto, sem os outros: diz o que falta e não inventa loja', /Ainda não conferi: Bloqueios, Presença, Faturamento, Cancelamentos, Sem 10%/.test(e.txt) && !/Comece por/.test(e.txt) && !/Nenhuma loja se destacou/.test(e.txt), e.txt);
  await toca('.ini [data-ini="voltar"]'); await espera(300); e = await estado();
  check('‹ Roteiro volta sem marcar o passo', e.pa === 'hoje' && /^0 de 5/.test(e.n), JSON.stringify([e.pa, e.n]));

  // ── Aviso do Hoje e voltar do celular ──
  await page.evaluate(() => _vgIr({ aba: 'att' })); await espera(); e = await estado();
  check('aviso do Hoje abre a aba já com a explicação', e.pa === 'abas' && e.tab === 'att' && /do mais grave/.test(e.frase) && e.real > 0 && !e.pe, JSON.stringify([e.pa, e.tab, e.frase, e.real]));
  await page.goBack(); await espera(300); e = await estado();
  check('voltar do celular: cai na lista de abas', e.pa === 'abas' && /Todo dia/.test(e.tit) && e.real === 0, JSON.stringify([e.pa, e.tit, e.real]));
  await foto('8-abas');

  // ── Abas ──
  let ids = await page.$$eval('.ini [data-ini-aba]', x => x.map(y => y.getAttribute('data-ini-aba')));
  check('lista: 6 de todo dia e 4 de toda semana', ids.length === 10, ids.join());
  await toca('.ini [data-ini="tudo"]');
  ids = await page.$$eval('.ini [data-ini-aba]', x => x.map(y => y.getAttribute('data-ini-aba')));
  const todas = await page.evaluate(() => DASH_GRUPOS.flatMap(g => g.abas.map(a => a[0])));
  check('"Ver tudo": todas as abas do Painel, sem repetir', ids.length === todas.length && new Set(ids).size === ids.length && todas.every(t => ids.includes(t)), ids.length + ' de ' + todas.length);
  await foto('9-tudo');
  const semFrase = [], ruins = [];
  for (const id of ids) {
    await page.click(`.ini [data-ini-aba="${id}"]`); await espera(60);
    e = await estado();
    if (e.tab !== id || e.real < 1) ruins.push(id + ':' + e.tab + ':' + e.real);
    if (e.frase.length < 12) semFrase.push(id);
    if (await sai()) ruins.push(id + ' passa da largura');
    await page.click('.ini [data-ini="voltar"]'); await espera(120);
  }
  check('cada uma abre o conteúdo de verdade e volta para a lista', !ruins.length, ruins.join(' | '));
  check('toda aba tem a sua frase', !semFrase.length, semFrase.join());
  check('voltou com "Ver tudo" aberto', await page.locator('.ini [data-ini-aba]').count() === todas.length);
  await toca('.ini [data-ini="topo"]'); e = await estado();
  check('Acompanhamento: as linhas de sempre, no Ver tudo', e.topo && /Acompanhamento/.test(e.tit));
  await toca('#painel-topo .pt-row'); e = await estado();
  check('linha do acompanhamento abre por cima', e.folha);
  await page.goBack(); await espera(300); e = await estado();
  check('voltar do celular fecha só a folha', !e.folha && e.topo, JSON.stringify([e.folha, e.topo]));
  await page.goBack(); await espera(300);
  check('voltar de novo: lista de abas', /Todo dia/.test((await estado()).tit));

  // ── "Olhe primeiro" com dado ruim ──
  const abre = async id => { await page.evaluate(() => _painelMenuIr('abas')); await espera(); await toca(`.ini [data-ini-aba="${id}"]`); return estado(); };
  await page.evaluate(() => { T.PEDREIRA[0] = 0; _dashPer = 'sem'; }); e = await abre('fat');
  check('venda não lançada é dita como tal, não como queda', /Pedreira A venda não foi lançada ontem/.test(e.olhe) && !/caiu 100%/.test(e.olhe), e.olhe);
  await page.evaluate(() => { T.PEDREIRA[0] = 31584; _setPer('mes'); }); await espera(); e = await estado();
  check('pessoa mudou o período: sem indicação de um dia só', !e.lojas.length && !/destacou/.test(e.olhe) && /Está ruim/.test(e.olhe), e.olhe);
  await page.evaluate(() => { _dashPer = 'sem'; window._bkp = T; T = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, [v[1], v[1], 20, 100]])); }); e = await abre('cancel');
  check('dia calmo: ninguém é apontado', /Nenhuma loja se destacou/.test(e.olhe) && /calmo/.test(e.cls), e.olhe);
  await page.evaluate(() => { T = window._bkp; _dashPer = 'sem'; const l = _loadDashAll; window._l = l; _loadDashAll = async () => { await l(); _dashLoadHadError = true; renderDashboard(); }; }); e = await abre('fat');
  check('carga com erro: diz que não conferiu', /Não deu para conferir a venda/.test(e.olhe) && !/destacou/.test(e.olhe), e.olhe);
  await page.evaluate(() => { _loadDashAll = window._l; _dashLoadHadError = false; window.BLOQ_NULL = 1; _bloqDados = null; }); e = await abre('bloqueios');
  check('travas sem resposta: diz que não conferiu', /Não deu para conferir as travas/.test(e.olhe), e.olhe);
  await page.evaluate(() => { window.PRES = ['BANGU']; return _loadDashAll(); }); e = await abre('presenca');
  check('cedo demais: não aponta a rede inteira', /Ainda é cedo: 9 de 1[01] lojas/.test(e.olhe) && !e.lojas.length, e.olhe);
  // Ontem a rede não abriu (1º de janeiro): olha o último dia aberto e diz a data.
  await page.evaluate(() => { window._gf = window.gnLojaFechada; window.gnLojaFechada = d => d === '2026-12-27'; _dashPer = 'sem'; }); e = await abre('cancel');
  check('ontem fechado: usa o último dia aberto e diz qual', e.per === 'dia:-2' && /em 26\/12/.test(e.olhe), e.per + ' ' + e.olhe);
  await page.evaluate(() => { window.gnLojaFechada = window._gf; });

  // ── Supervisor com rota ──
  await page.evaluate(() => { window._ll = LOJAS_LISTA; LOJAS_LISTA = ['BANGU', 'RANCHO']; _dashPer = 'sem'; }); e = await abre('fat');
  check('supervisor com rota: só as lojas dele', e.lojas.join() === 'Nova Iguaçu' && /A rede caiu 44%/.test(e.olhe), e.olhe);
  await page.evaluate(() => { LOJAS_LISTA = window._ll; });

  // ── Larguras e tema escuro ──
  for (const w of [320, 412]) {
    await page.setViewportSize({ width: w, height: 720 }); await page.evaluate(() => { localStorage.removeItem('gn_painel_ini_dia'); _painelMenuIr('hoje'); renderDashboard(); }); await espera();
    const fora = []; const ver = async n => { const x = await estado(); if (x.largo > 0 || await sai()) fora.push(n + ':' + x.largo); };
    await ver('hoje'); await foto('w' + w + '-hoje');
    await toca('.ini-d [data-ini-passo]'); for (let i = 0; i < 6; i++) { await ver('tela' + i); if (i === 2) await foto('w' + w + '-fat'); await proximo(); await espera(150); }
    await page.evaluate(() => _painelMenuIr('abas')); await espera(); await toca('.ini [data-ini="tudo"]'); await ver('tudo');
    check(w + ' px: nada passa da largura', !fora.length, fora.join());
  }
  await page.evaluate(() => { document.documentElement.setAttribute('data-tema', 'escuro'); _painelMenuIr('hoje'); }); await espera();
  await foto('escuro-hoje');
  const cor = await page.evaluate(() => { const l = c => { const m = c.match(/[\d.]+/g).map(Number); return (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000; }; const b = document.querySelector('.ini-l b'); let f = b; while (f && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(f).backgroundColor)) f = f.parentElement; return [l(getComputedStyle(b).color), l(getComputedStyle(f).backgroundColor)]; });
  check('tema escuro: letra clara em fundo escuro', cor[0] - cor[1] > 100, cor.join());
  await page.evaluate(() => document.documentElement.removeAttribute('data-tema'));

  // ── Onde não vale ──
  await page.setViewportSize({ width: 1024, height: 800 }); await page.evaluate(() => renderDashboard()); await espera();
  e = await estado();
  check('computador: o Painel de sempre', !e.ini && !/\bini-/.test(e.classes), e.classes);
  await page.setViewportSize({ width: 390, height: 800 }); await page.evaluate(() => renderDashboard()); await espera();
  check('de volta ao celular, o modo volta', (await estado()).ini);
  await page.evaluate(() => { document.getElementById('dash-section').style.display = 'none'; _painelMenuAtualizar(); }); await espera();
  e = await estado();
  check('dentro de uma loja: nada do modo', !/\bini-/.test(e.classes) && !e.pe, e.classes);
  await page.evaluate(() => { document.getElementById('dash-section').style.display = 'block'; renderDashboard(); }); await espera();

  // ── Desligar ──
  await page.evaluate(() => _painelMenuIr('abas')); await espera();
  await toca('.ini [data-ini="tudo"]'); await toca('.ini [data-ini="desligar"]');
  e = await estado();
  check('desligar devolve o Painel completo', !e.ini && e.menu.length === 5 && e.topo && e.pa === 'hoje' && !/\bini-/.test(e.classes) && await page.evaluate(() => localStorage.getItem('gn_painel_iniciante')) === null, JSON.stringify([e.ini, e.menu, e.topo, e.pa]));
  await page.evaluate(() => _painelMenuIr('abas')); await espera(); e = await estado();
  check('e as Abas voltam com a barra de sempre', e.barra && e.real > 0 && !/\bini-/.test(e.classes));

  // As abas de comparação LEEM por função (POST /rpc); o que não pode é gravar.
  const LEITURA = /^POST rpc\/gn_(venda_mensal|venda_dias|venda_inicio|efeito_travas|efeito_notas)\b/;
  check('nada foi gravado no banco pelo modo', !gravou.some(g => !LEITURA.test(g)), gravou.join(' | '));
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
