// Painel de Gestão — ÍNDICE DE ABAS no "🗂 Abas" do celular (gn-painel-abas.js, 2027).
// Pedido do Tiago (20/12/2026): escolheu o "Índice de abas" entre 3 prévias do aba a aba,
// "só nos cards das lojas de faturamento manter a opção de ver detalhado, como é atualmente".
// Cobra:
//  - no celular, com o menu de baixo em "🗂 Abas": os 5 grupos e a fila de abas de sempre
//    somem da vista (continuam no HTML) e entra a barra com a aba atual e "Trocar ▾";
//  - a barra fica presa logo abaixo do cabeçalho quando se rola a tela;
//  - "Trocar" abre a folha com TODAS as abas de DASH_GRUPOS (34), a atual marcada; tocar numa
//    usa o _setDashTab de sempre, fecha a folha e a barra mostra a aba nova; ✕ e Fechar fecham;
//  - "Recentes" guarda as últimas abas (gn_painel_recentes) e leva de volta com um toque;
//  - os cards das lojas do Faturamento continuam com o "ver detalhado" de antes (abre e fecha);
//  - as linhas do acompanhamento viram uma linha "📋 Acompanhamento · N" que abre no lugar;
//  - nada passa da largura do celular;
//  - Hoje/Rede/Lojas, computador (≥768 px), menu desligado ('todas') e gn_painel_idx =
//    'antigo': o aba a aba de sempre, sem barra; nenhum erro de JavaScript.
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) falha logo na espera,
// porque lá não existe o gn-painel-abas.js (_painelAbasAplicar).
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
  // O _env deixa toda suíte sem o menu e com o aba a aba antigo; esta mede o índice novo, que é
  // o padrão do app, com o menu de baixo em "🗂 Abas".
  await ctx.addInitScript(() => { try {
    localStorage.removeItem('gn_painel_idx'); localStorage.removeItem('gn_painel_recentes');
    localStorage.setItem('gn_painel_modo', 'abas'); localStorage.setItem('gn_painel_aba', 'abas');
  } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', '_dashTab', 'DASH_GRUPOS'], ['renderDashboard', '_setDashTab', '_painelMenuAtualizar', '_painelAbasAplicar']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta o índice de abas)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const espera = (ms) => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 120);

  await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('login-screen') && (document.getElementById('login-screen').style.display = 'none');
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    const fat = {}, prev = {};
    LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i * 1000; prev[k] = 48000 + i * 1000; });
    _dashFat = fat; _dashFatPrev = prev; _dashTab = 'fat'; _dashPer = 'sem';
    _dashMetaDe = k => (k === LOJA_FORA_CONSOLIDADO ? 0 : 75000);
    _dashChk = new Set(LOJAS_LISTA);
    _dashManut = {}; _dashManutCrit = 0;
    _carnesBuscarSemana = () => new Promise(() => {});
    // Detalhe do card com conteúdo (a semana dia a dia vem do banco, que aqui é vazio).
    _raioxFaixaCard = () => '<div class="ti-det">detalhe da loja</div>';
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
    const wrap = document.querySelector('#dash-section .dash-wrap');
    const barra = wrap && wrap.querySelector(':scope > .pi-barra');
    const ov = document.getElementById('pi-ov');
    const hdr = document.querySelector('#home-screen > .app-hdr');
    return {
      pa: document.getElementById('home-screen').getAttribute('data-pa'), tab: _dashTab,
      barra: vis(barra), barraTxt: barra ? barra.textContent.replace(/\s+/g, ' ').trim() : '',
      rec: barra ? [...barra.querySelectorAll('.pi-rec [data-pi-aba]')].map(b => b.getAttribute('data-pi-aba')) : [],
      grupos: vis(wrap && wrap.querySelector(':scope > .dash-grupos')), grupos_no_html: !!(wrap && wrap.querySelector(':scope > .dash-grupos')),
      tabsWrap: vis(wrap && wrap.querySelector(':scope > .dash-tabs-wrap')),
      folha: !!ov && ov.classList.contains('open'),
      folhaIds: ov ? [...ov.querySelectorAll('[data-pi-aba]')].map(b => b.getAttribute('data-pi-aba')) : [],
      folhaOn: ov ? [...ov.querySelectorAll('.pi-gb.on')].map(b => b.getAttribute('data-pi-aba')) : [],
      ids: DASH_GRUPOS.flatMap(g => g.abas.map(a => a[0])),
      acomp: vis(wrap && wrap.querySelector(':scope > .pi-acomp')), acompTxt: ((wrap && wrap.querySelector(':scope > .pi-acomp')) || {}).textContent || '',
      topo: vis(document.getElementById('painel-topo')),
      cards: document.querySelectorAll('#dash-section .store-card').length,
      detBtn: document.querySelectorAll('#dash-section .store-card .sc-det-btn').length,
      detAbertos: document.querySelectorAll('#dash-section .store-card .sc-det').length,
      detTodos: vis(document.querySelector('#dash-section .sc-det-todos')),
      largo: document.documentElement.scrollWidth - window.innerWidth,
      barraTopo: barra ? Math.round(barra.getBoundingClientRect().top) : null,
      hdrAlt: hdr ? Math.round(hdr.getBoundingClientRect().height) : 0,
    };
  });

  let e = await estado();
  check('menu de baixo em "Abas"', e.pa === 'abas', e.pa);
  check('barra do índice aparece com a aba atual', e.barra && /Vendas/.test(e.barraTxt) && /Faturamento/.test(e.barraTxt) && /Trocar/.test(e.barraTxt), e.barraTxt);
  check('grupos e fila de abas de sempre fora da vista, mas no HTML', !e.grupos && !e.tabsWrap && e.grupos_no_html, JSON.stringify({ g: e.grupos, t: e.tabsWrap }));
  check('acompanhamento numa linha com 2 linhas, recolhido', e.acomp && /Acompanhamento/.test(e.acompTxt) && /2 linhas/.test(e.acompTxt) && !e.topo, e.acompTxt + ' topo=' + e.topo);
  await page.click('#dash-section .pi-acomp'); await espera();
  e = await estado();
  check('acompanhamento abre no lugar', e.topo && /▴/.test(e.acompTxt));
  await page.click('#dash-section .pi-acomp'); await espera();
  e = await estado();
  check('acompanhamento fecha de novo', !e.topo);
  check('cards das lojas no Faturamento', e.cards >= 10, e.cards);
  check('nada passa da largura do celular', e.largo <= 0, e.largo);

  // Ver detalhado nos cards, como antes
  check('cards com o "ver detalhado" de antes', e.detBtn >= 10 && e.detTodos, JSON.stringify({ b: e.detBtn, t: e.detTodos }));
  await page.click('#dash-section .store-card .sc-det-btn'); await espera();
  e = await estado();
  check('"ver detalhado" abre o detalhe de uma loja', e.detAbertos === 1, e.detAbertos);
  await page.click('#dash-section .sc-det-todos'); await espera();
  e = await estado();
  check('"detalhes de todas" abre todas', e.detAbertos === e.cards, `${e.detAbertos}/${e.cards}`);
  await page.click('#dash-section .sc-det-todos'); await espera();
  e = await estado();
  check('"esconder detalhes" fecha todas', e.detAbertos === 0, e.detAbertos);

  // Barra presa abaixo do cabeçalho ao rolar
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await espera(250);
  e = await estado();
  check('rolando, a barra fica presa logo abaixo do cabeçalho', e.barra && Math.abs(e.barraTopo - e.hdrAlt) <= 3, JSON.stringify({ topo: e.barraTopo, hdr: e.hdrAlt }));

  // Folha com todas as abas
  await page.click('#dash-section [data-pi="trocar"]'); await espera();
  e = await estado();
  check('Trocar abre a folha', e.folha);
  check('folha com todas as abas de DASH_GRUPOS', e.ids.length === 34 && e.ids.every(i => e.folhaIds.includes(i)) && e.folhaIds.length === e.ids.length, `${e.folhaIds.length}/${e.ids.length}`);
  check('aba atual marcada na folha', e.folhaOn.length === 1 && e.folhaOn[0] === 'fat', e.folhaOn.join(','));
  const folhaLarga = await page.evaluate(() => { const f = document.querySelector('#pi-ov .pi-folha'); return f ? f.scrollWidth - f.clientWidth : 99; });
  check('folha cabe na largura', folhaLarga <= 0, folhaLarga);
  await page.click('#pi-ov [data-pi-aba="barris"]'); await espera();
  e = await estado();
  check('tocar Barris: _setDashTab de sempre, folha fecha', e.tab === 'barris' && !e.folha, e.tab);
  check('barra mostra Operação · Barris', /Operação/.test(e.barraTxt) && /Barris/.test(e.barraTxt), e.barraTxt);
  check('Faturamento nos recentes', e.rec.includes('fat'), e.rec.join(','));

  await page.click('#dash-section [data-pi="trocar"]'); await espera();
  await page.click('#pi-ov [data-pi-aba="metas"]'); await espera();
  e = await estado();
  check('Metas aberta, com o cadastro de metas de sempre', e.tab === 'metas' && await page.evaluate(() => document.querySelectorAll('#dash-section .meta-input').length >= 5));
  check('recentes: Barris e Faturamento, sem a atual', e.rec[0] === 'barris' && e.rec.includes('fat') && !e.rec.includes('metas'), e.rec.join(','));
  await page.click('#dash-section .pi-rec [data-pi-aba="fat"]'); await espera();
  e = await estado();
  check('recente leva de volta ao Faturamento', e.tab === 'fat' && e.cards >= 10, e.tab);
  const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('gn_painel_recentes') || '[]'));
  check('recentes guardados no aparelho', guardado[0] === 'fat' && guardado.includes('metas') && guardado.includes('barris'), guardado.join(','));

  // ✕ e Fechar
  await page.click('#dash-section [data-pi="trocar"]'); await espera();
  await page.click('#pi-ov .pi-x'); await espera();
  e = await estado();
  check('✕ fecha sem trocar', !e.folha && e.tab === 'fat');
  await page.click('#dash-section [data-pi="trocar"]'); await espera();
  await page.click('#pi-ov .pi-fechar'); await espera();
  e = await estado();
  check('Fechar fecha sem trocar', !e.folha && e.tab === 'fat');

  // Hoje (visão geral): sem barra
  await page.evaluate(() => _painelMenuIr('hoje')); await espera();
  e = await estado();
  check('"Hoje": sem barra do índice', e.pa === 'hoje' && !e.barra, e.pa);
  await page.evaluate(() => _painelMenuIr('abas')); await espera();
  e = await estado();
  check('de volta a "Abas": barra volta', e.pa === 'abas' && e.barra);

  // Chave 'antigo'
  await page.evaluate(() => { localStorage.setItem('gn_painel_idx', 'antigo'); renderDashboard(); }); await espera();
  e = await estado();
  check('gn_painel_idx = "antigo": aba a aba de sempre', !e.barra && e.grupos && !e.acomp && e.topo, JSON.stringify({ b: e.barra, g: e.grupos }));
  await page.evaluate(() => { localStorage.removeItem('gn_painel_idx'); renderDashboard(); }); await espera();

  // Menu desligado ('todas')
  await page.evaluate(() => { localStorage.setItem('gn_painel_aba', 'todas'); renderDashboard(); }); await espera();
  e = await estado();
  check('menu desligado: aba a aba de sempre', !e.barra && e.grupos, JSON.stringify({ b: e.barra, g: e.grupos }));
  await page.evaluate(() => { localStorage.setItem('gn_painel_aba', 'abas'); renderDashboard(); }); await espera();

  // Computador
  await page.setViewportSize({ width: 1100, height: 900 }); await espera(150);
  await page.evaluate(() => renderDashboard()); await espera();
  e = await estado();
  check('computador (≥768 px): aba a aba de sempre', !e.barra && e.grupos, JSON.stringify({ b: e.barra, g: e.grupos }));
  await page.setViewportSize({ width: 390, height: 860 }); await espera(150);
  await page.evaluate(() => renderDashboard()); await espera();
  e = await estado();
  check('de volta ao celular, a barra volta', e.barra && !e.grupos);

  // Tema escuro: barra legível
  await page.evaluate(() => { document.documentElement.setAttribute('data-tema', 'escuro'); renderDashboard(); }); await espera();
  const cores = await page.evaluate(() => { const b = document.querySelector('.pi-qual b'); const q = document.querySelector('.pi-qual'); return [getComputedStyle(b).color, getComputedStyle(q).backgroundColor]; });
  check('tema escuro: texto claro sobre fundo escuro', cores[0] !== cores[1] && /rgb\((2[0-9]{2}|1[5-9][0-9])/.test(cores[0]), cores.join(' / '));
  await page.evaluate(() => document.documentElement.removeAttribute('data-tema'));

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
