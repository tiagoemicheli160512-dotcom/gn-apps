// Painel de Gestão — MENU DE BAIXO (Painel A, layout 2027, gn-painel-menu.js).
// Pedido do Tiago (18/12/2026): escolheu o "Painel A · menu embaixo" entre 3 prévias, com as
// cores de hoje e "botões mais com cara de botão"; "Só quero a mudança mesmo no layout" e "que
// seja mantido os relatórios por WhatsApp, pdf e etc tudo igual". Cobra:
//  - no celular, com o Painel aberto, aparece o menu com 5 botões (Hoje, Rede, Lojas, Abas,
//    Apps) e cada um mostra só a sua parte da MESMA tela (nada some do HTML);
//  - Hoje: "Precisa de você hoje" + linhas do acompanhamento; Rede: período e números;
//    Lojas: lojas × meta + "vendas por loja em cards, tabela ou gráfico"; Abas: o aba a aba de
//    sempre; Apps: grade de apps e suporte;
//  - tocar num aviso leva pro aba a aba e o menu acende "Abas" sozinho;
//  - "Gráfico" em Lojas abre Vendas › Faturamento já na vista Gráfico;
//  - os botões de relatório (PDF, WhatsApp) do aba a aba são os mesmos de antes do menu;
//  - a escolha fica no aparelho; loja específica e computador (≥768 px) ficam sem o menu;
//    gn_painel_aba = 'todas' desliga o menu (é o que as outras suítes usam);
//  - nada passa da largura do celular; nenhum erro de JavaScript.
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) falha logo na espera,
// porque lá não existe _painelMenuIr.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-18T09:00:00');
  // O _env deixa toda suíte sem o menu ('todas') e em "aba a aba"; esta mede o menu, que é o
  // padrão do app: começa sem escolha nenhuma guardada.
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_painel_modo'); localStorage.removeItem('gn_painel_aba'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', '_dashChk', '_dashViewMode'], ['renderDashboard', '_painelGeralBloco', '_painelMenuIr', '_painelMenuAtualizar']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta o menu do Painel)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const espera = (ms) => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 100);

  await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('login-screen') && (document.getElementById('login-screen').style.display = 'none');
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    const fat = {}, prev = {};
    LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i * 1000; prev[k] = 48000 + i * 1000; });
    _dashFat = fat; _dashFatPrev = prev; _dashTab = 'fat'; _dashPer = 'sem';
    _dashMetaDe = k => (k === LOJA_FORA_CONSOLIDADO ? 0 : 75000);
    _dashSem10Per = {};
    _carnesBuscarSemana = () => new Promise(() => {});   // carnes ficam "carregando": não é o que se mede aqui
    _dashChk = new Set(LOJAS_LISTA);
    _dashAlertasUrgentes = [];
    _dashManut = {}; _dashManutCrit = 0;
    _dashPendenciasEssenciais = { [LOJAS_LISTA[0]]: [{ chave: 'nf', emoji: '🧾', label: 'Nota Fiscal' }] };
    _buildAlertasUrgentesCard = () => '';
    _buildPendenciasEssenciaisCard = () => '<div style="border-left:3px solid rgb(220, 38, 38)"><div>🔒 Pendências essenciais · 1 loja · 1 caso</div><div>Bangu: Nota Fiscal</div></div>';
    _buildVendaFaltaCard = () => '';
    _buildFechamentoSemanalCard = () => '<div style="border-left:3px solid #f59e0b"><div>📋 Fechamento da semana 07/12 a 13/12 · 9 de 11 lojas completas</div></div>';
    _buildCienciaMesCard = () => '';
    _buildFeriasUmaSemanaCard = () => '';
    _buildVisitasHojeCard = () => '';
    try { renderModules(session, true); } catch (e) {}
    renderDashboard();
  });
  await espera();

  const estado = () => page.evaluate(() => {
    const vis = el => !!el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
    const ds = document.getElementById('dash-section');
    const hs = document.getElementById('home-screen');
    const menu = document.getElementById('pa-menu');
    const botoes = menu ? [...menu.querySelectorAll('button')].map(b => ({ a: b.getAttribute('data-pa'), on: b.classList.contains('on'), t: b.innerText.replace(/\s+/g, ' ').trim() })) : [];
    const relatorios = [...ds.querySelectorAll('button[onclick]')].map(b => b.getAttribute('onclick')).filter(o => /PDF|Pdf|Wpp|wpp|WhatsApp|relatorio|Relatorio/.test(o)).sort();
    return {
      pa: hs.getAttribute('data-pa'), menuVis: vis(menu), botoes,
      hoje: vis(ds.querySelector('.vg-p-hoje')), rede: vis(ds.querySelector('.vg .vg-kpi')), lojas: vis(ds.querySelector('.vg .vg-loja')),
      topo: vis(document.getElementById('painel-topo')), grupos: vis(ds.querySelector('.dash-grupos')),
      apps: vis(document.getElementById('mod-list')), suporte: vis(document.getElementById('suporte-tecnico')),
      painel: vis(ds), chave: vis(ds.querySelector('.vg-chave')),
      vendasEm: [...ds.querySelectorAll('.vg-vendas-em button')].filter(vis).map(b => b.innerText.trim()),
      modo: localStorage.getItem('gn_painel_modo'), aba: localStorage.getItem('gn_painel_aba'),
      tab: _dashTab, vista: _dashViewMode, relatorios,
      larg: { doc: document.documentElement.scrollWidth, vp: window.innerWidth },
      // o menu não pode tampar o fim da tela: o corpo ganha espaço embaixo
      pe: parseFloat(getComputedStyle(document.body).paddingBottom) || 0,
    };
  });

  let e = await estado();
  check('sem escolha guardada, abre em 🏠 Hoje com o menu de 5 botões', e.pa === 'hoje' && e.menuVis && e.botoes.length === 5 && e.botoes[0].on
    && e.botoes.map(b => b.a).join(',') === 'hoje,rede,lojas,abas,apps', JSON.stringify({ pa: e.pa, m: e.menuVis, b: e.botoes }));
  check('Hoje mostra "Precisa de você" e o acompanhamento; esconde números, lojas, abas e apps',
    e.hoje && e.topo && !e.rede && !e.lojas && !e.grupos && !e.apps && !e.suporte, JSON.stringify(e));
  check('a chave antiga (Visão geral | Aba a aba) sai: o menu faz esse papel', !e.chave);
  check('o corpo ganha espaço embaixo pro menu não tampar o fim', e.pe >= 60, e.pe);

  await page.click('#pa-menu button[data-pa="rede"]'); await espera();
  e = await estado();
  check('📊 Rede mostra os números e esconde o resto', e.pa === 'rede' && e.rede && !e.hoje && !e.lojas && !e.topo && !e.apps && e.botoes[1].on, JSON.stringify(e));
  check('a escolha fica no aparelho (Rede, visão geral)', e.aba === 'rede' && e.modo === 'geral', JSON.stringify({ aba: e.aba, modo: e.modo }));

  await page.click('#pa-menu button[data-pa="lojas"]'); await espera();
  e = await estado();
  check('🏪 Lojas mostra lojas × meta e o atalho Cards / Tabela / Gráfico', e.pa === 'lojas' && e.lojas && !e.rede && !e.hoje
    && e.vendasEm.length === 3 && /Cards/.test(e.vendasEm[0]) && /Tabela/.test(e.vendasEm[1]) && /Gráfico/.test(e.vendasEm[2]), JSON.stringify({ pa: e.pa, l: e.lojas, v: e.vendasEm }));

  await page.click('.vg-vendas-em button >> nth=2'); await espera(200);
  e = await estado();
  check('"Gráfico" abre Vendas › Faturamento já no gráfico, e o menu acende Abas', e.tab === 'fat' && e.vista === 'chart' && e.modo === 'abas'
    && e.pa === 'abas' && e.grupos && e.botoes[3].on, JSON.stringify({ tab: e.tab, vista: e.vista, modo: e.modo, pa: e.pa }));

  await page.click('#pa-menu button[data-pa="apps"]'); await espera();
  e = await estado();
  check('▦ Apps mostra a grade de apps e o suporte, sem o Painel', e.pa === 'apps' && e.apps && e.suporte && !e.painel, JSON.stringify({ pa: e.pa, apps: e.apps, sup: e.suporte, p: e.painel }));

  await page.click('#pa-menu button[data-pa="abas"]'); await espera();
  e = await estado();
  check('🗂 Abas é o aba a aba de sempre (grupos e acompanhamento à vista)', e.pa === 'abas' && e.grupos && e.topo && !e.hoje && e.modo === 'abas', JSON.stringify(e));

  // Relatórios: os mesmos botões (PDF / WhatsApp) que o Painel tem sem o menu.
  for (const aba of ['fat', 'att', 'sem10']) {
    await page.evaluate(a => _setDashTab(a), aba); await espera();
    const com = (await estado()).relatorios;
    await page.evaluate(() => { localStorage.setItem('gn_painel_aba', 'todas'); renderDashboard(); }); await espera();
    const sem = (await estado()).relatorios;
    await page.evaluate(() => { localStorage.setItem('gn_painel_aba', 'abas'); renderDashboard(); }); await espera();
    check('aba ' + aba + ': botões de relatório iguais com e sem o menu', JSON.stringify(com) === JSON.stringify(sem), JSON.stringify({ com, sem }));
  }

  // Aviso leva pro aba a aba e o menu acompanha
  await page.click('#pa-menu button[data-pa="hoje"]'); await espera();
  e = await estado();
  check('voltar pra Hoje volta pra visão geral', e.pa === 'hoje' && e.modo === 'geral' && e.hoje, JSON.stringify({ pa: e.pa, modo: e.modo }));
  await page.evaluate(() => { const av = [...document.querySelectorAll('.vg .vg-av')].find(a => /com trava/.test(a.textContent)); av && av.click(); });
  await espera(250);
  e = await estado();
  check('tocar no aviso da trava leva pro aba a aba com o menu em Abas', e.pa === 'abas' && e.botoes[3].on && e.grupos, JSON.stringify({ pa: e.pa, b: e.botoes }));

  // A parte escolhida sobrevive ao redesenho
  await page.click('#pa-menu button[data-pa="lojas"]'); await espera();
  await page.evaluate(() => renderDashboard()); await espera();
  e = await estado();
  check('redesenhar o Painel mantém a parte escolhida', e.pa === 'lojas' && e.lojas, e.pa);

  check('nada passa da largura do celular', e.larg.doc <= e.larg.vp + 1, JSON.stringify(e.larg));

  // Loja específica: sem menu
  await page.evaluate(() => { masterLoja = LOJAS_LISTA[0]; document.getElementById('dash-section').style.display = 'none'; _renderBotNav(session, true); });
  await espera();
  e = await estado();
  check('olhando uma loja específica, o menu some', !e.pa && !e.menuVis, JSON.stringify({ pa: e.pa, m: e.menuVis }));
  await page.evaluate(() => { masterLoja = null; document.getElementById('dash-section').style.display = 'block'; renderDashboard(); });
  await espera();

  // 'todas' desliga o menu e mostra tudo como antes
  await page.evaluate(() => { localStorage.setItem('gn_painel_aba', 'todas'); localStorage.setItem('gn_painel_modo', 'geral'); renderDashboard(); });
  await espera();
  e = await estado();
  check('"todas": sem menu, a visão geral inteira e os apps à vista como antes', !e.pa && !e.menuVis && e.hoje && e.rede && e.lojas && e.apps && e.chave, JSON.stringify(e));

  // Computador: a barra lateral manda, sem menu e sem esconder nada
  await page.evaluate(() => { localStorage.setItem('gn_painel_aba', 'rede'); renderDashboard(); });
  await page.setViewportSize({ width: 1100, height: 900 }); await espera(150);
  e = await estado();
  check('no computador (≥768 px) o menu não aparece e nada fica escondido', !e.menuVis && e.hoje && e.rede && e.lojas, JSON.stringify({ m: e.menuVis, h: e.hoje, r: e.rede, l: e.lojas }));
  await page.setViewportSize({ width: 390, height: 860 }); await espera(150);
  e = await estado();
  check('de volta ao celular, o menu volta na mesma parte', e.menuVis && e.pa === 'rede' && e.rede && !e.hoje, JSON.stringify({ m: e.menuVis, pa: e.pa }));

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
