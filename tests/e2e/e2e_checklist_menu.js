// Check-list — MENU DE BAIXO (layout 2027, gn-checklist-menu.js).
// Pedido do Tiago (19/12/2026): escolheu a opção "Menu embaixo" entre 3 prévias, igual à
// Página Inicial e ao Painel. Cobra:
//  - celular: a tira de abas some e entra um menu com 4 botões (Hoje, Rotina, Operação,
//    Equipe); abre em Hoje (aba Dados);
//  - Rotina vai pra fase que falta (Abertura → Check-list → Fechamento) e mostra a chave de
//    três com feito/total; marcar itens atualiza a chave e o número do botão;
//  - Operação e Equipe mostram uma grade de botões no lugar das abas; tocar abre a aba de
//    sempre; Manutenção mostra quantos estão pendentes (sem contar os resolvidos);
//  - Equipe › Equipe abre a aba Dados com o grupo da equipe aberto;
//  - a TRAVA de pendência continua barrando a troca de aba (o menu usa o switchTab de sempre)
//    e a aba que resolve continua liberada;
//  - permissão por aba (checklist_abas) e a regra da Maglia escondem os mesmos botões que a
//    tira escondia;
//  - computador (≥ 768 px) e gn_cl_menu = 'todas' ficam como antes (tira de abas, sem menu);
//  - nada passa da largura do celular; nenhum erro de JavaScript.
// Contraprova: contra o origin/main (ARQ_CHK=public/_base_chk.html) falha logo na espera,
// porque lá não existe _chkMenuIr.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

async function abrir(browser, largura, comMenu, loja, sessao) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-19T21:00:00-03:00');
  await ctx.addInitScript(([comMenu, sessao]) => { try {
    localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1');
    // O _env deixa toda suíte sem o menu ('todas'); esta mede o menu, que é o padrão do app.
    if (comMenu) localStorage.removeItem('gn_cl_menu'); else localStorage.setItem('gn_cl_menu', 'todas');
    if (sessao) localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ ts: Date.now() }, sessao)));
  } catch (e) {} }, [comMenu, sessao || null]);
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + CHK);
    try { await CAMINHOS.esperarApp(page, ['state', '_activeTab', '_pendenciasEssenciaisAtivas'], ['switchTab', 'initAllStates', '_chkMenuIr', '_chkMenuAtualizar']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: o Check-list não carregou (ou falta o menu de baixo)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.evaluate((loja) => {
    try { hideLogin(); } catch (e) {}
    LOJA = loja; state.data = '2026-12-19';
    // Travas e avisos em tela cheia de outros assuntos ficam fora: aqui se mede o menu.
    document.querySelectorAll('body > div').forEach(d => { const cs = getComputedStyle(d); if (cs.position === 'fixed' && parseInt(cs.zIndex) >= 900) d.style.display = 'none'; });
    _pendenciasEssenciaisAtivas = [];
    initAllStates(); restoreUI();
    try { aplicarPermissaoAbas(); } catch (e) {}
    try { aplicarRestricaoAbasMaglia(); } catch (e) {}
    switchTab('dados', document.querySelector('.tab-btn'));
    _chkMenuAtualizar();
  }, loja || 'Pedreira');
  await page.waitForTimeout(150);
  return { ctx, page, erros };
}

const estado = page => page.evaluate(() => {
  const vis = el => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
  const menu = document.getElementById('clm-menu');
  const seg = document.getElementById('clm-seg');
  const grade = document.getElementById('clm-grade');
  const det = document.getElementById('dados-grupo-equipe');
  return {
    menuVis: vis(menu), botoes: menu ? [...menu.querySelectorAll('button')].map(b => b.dataset.clm) : [],
    on: menu && menu.querySelector('button.on') ? menu.querySelector('button.on').dataset.clm : null,
    selos: menu ? Object.fromEntries([...menu.querySelectorAll('button')].map(b => [b.dataset.clm, (b.querySelector('i') || {}).textContent || ''])) : {},
    tiraVis: vis(document.querySelector('.tabs-wrap')),
    aba: _activeTab, abaVis: vis(document.getElementById('tab-' + _activeTab)),
    segVis: vis(seg), seg: seg ? [...seg.querySelectorAll('button')].map(b => b.dataset.clmFase + '=' + b.querySelector('small').textContent + (b.classList.contains('on') ? '*' : '')) : [],
    gradeVis: vis(grade), tiles: grade && vis(grade) ? [...grade.querySelectorAll('button[data-clm-aba]')].map(b => b.dataset.clmAba) : [],
    tilesTxt: grade && vis(grade) ? grade.textContent.replace(/\s+/g, ' ') : '',
    equipeAberto: !!(det && det.open),
    lock: vis(document.getElementById('pendencias-essenciais-lock')),
    largura: document.documentElement.scrollWidth,
  };
});
const tocar = (page, sel) => page.evaluate(s => { const b = document.querySelector(s); if (!b) throw new Error('não achei ' + s); b.click(); }, sel);

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});

  // ══ 1. Celular: menu no lugar da tira, abre em Hoje ═════════════════════════════════
  let { ctx, page, erros } = await abrir(browser, 390, true);
  let e = await estado(page);
  check('celular: menu de baixo com Hoje, Rotina, Operação e Equipe', e.menuVis && e.botoes.join() === 'hoje,rotina,operacao,equipe', JSON.stringify(e));
  check('celular: a tira de 19 abas some', !e.tiraVis, JSON.stringify(e));
  check('abre em Hoje, na aba Dados', e.on === 'hoje' && e.aba === 'dados' && e.abaVis, JSON.stringify(e));
  check('menu fica no pé da tela', await page.evaluate(() => Math.abs(document.getElementById('clm-menu').getBoundingClientRect().bottom - innerHeight) <= 2));

  // ══ 2. Rotina ═══════════════════════════════════════════════════════════════════════
  check('Rotina mostra no botão os itens que faltam da Abertura (16)', e.selos.rotina === '16', JSON.stringify(e.selos));
  await tocar(page, '#clm-menu button[data-clm="rotina"]'); e = await estado(page);
  check('Rotina abre a Abertura (a fase que falta)', e.aba === 'abertura' && e.on === 'rotina' && e.abaVis, JSON.stringify(e));
  check('chave de três com feito/total: 0/16, 0/36, 0/24', e.segVis && e.seg.join() === 'abertura=0/16*,checklist=0/36,fechamento=0/24', JSON.stringify(e.seg));
  await tocar(page, '#clm-seg button[data-clm-fase="fechamento"]'); e = await estado(page);
  check('tocar Fechamento na chave abre o Fechamento', e.aba === 'fechamento' && e.seg[2].endsWith('*') && e.on === 'rotina', JSON.stringify(e));
  await page.evaluate(() => { Object.keys(SETORES_ABERTURA).forEach(s => SETORES_ABERTURA[s].items.forEach((_, i) => { state.abertura[s] = state.abertura[s] || {}; state.abertura[s][i] = Object.assign({}, state.abertura[s][i] || {}, { checked: true }); })); updateSummary(); });
  await page.waitForTimeout(150); e = await estado(page);
  check('Abertura completa: chave mostra 16/16 e o botão passa a contar o Check-list (36)', e.seg[0] === 'abertura=16/16' && e.selos.rotina === '36', JSON.stringify(e));
  await tocar(page, '#clm-menu button[data-clm="hoje"]');
  await tocar(page, '#clm-menu button[data-clm="rotina"]'); e = await estado(page);
  check('Rotina agora vai pro Check-list', e.aba === 'checklist', JSON.stringify(e));

  // ══ 3. Operação ═════════════════════════════════════════════════════════════════════
  await page.evaluate(() => { state.manutencao = [{ id: 1, status: 'Pendente', descricao: 'a' }, { id: 2, status: 'Em andamento', descricao: 'b' }, { id: 3, status: 'Resolvido', descricao: 'c' }]; _chkMenuAtualizar(); });
  await tocar(page, '#clm-menu button[data-clm="operacao"]'); e = await estado(page);
  check('Operação: grade com as 8 abas da operação', e.gradeVis && e.tiles.join() === 'carnes,vendas,faltas,utensilios,manutencao,caixa,fichas,banco', JSON.stringify(e.tiles));
  check('Operação: nenhuma aba aberta por baixo da grade', !e.abaVis && e.on === 'operacao', JSON.stringify(e));
  check('Manutenção: 2 pendentes (o resolvido não conta), também no botão', /2 pendentes/.test(e.tilesTxt) && e.selos.operacao === '2', e.tilesTxt + ' ' + JSON.stringify(e.selos));
  await tocar(page, '#clm-grade button[data-clm-aba="manutencao"]'); e = await estado(page);
  check('tocar Manutenção abre a aba de sempre, com Operação marcado', e.aba === 'manutencao' && e.abaVis && !e.gradeVis && e.on === 'operacao', JSON.stringify(e));

  // ══ 4. Equipe ═══════════════════════════════════════════════════════════════════════
  await tocar(page, '#clm-menu button[data-clm="equipe"]'); e = await estado(page);
  check('Equipe: grade com Equipe, Escala, Férias, Banda, Histórico, Gestão, Simular, Loja e Guia', e.tiles.join() === 'equipe,escala,ferias,banda,historico,gestao,sim5x2,loja,guia', JSON.stringify(e.tiles));
  await tocar(page, '#clm-grade button[data-clm-aba="equipe"]'); await page.waitForTimeout(100); e = await estado(page);
  check('Equipe › Equipe abre a aba Dados com o grupo da equipe aberto', e.aba === 'dados' && e.equipeAberto && e.on === 'equipe', JSON.stringify(e));
  await tocar(page, '#clm-menu button[data-clm="equipe"]');
  await tocar(page, '#clm-grade button[data-clm-aba="escala"]'); e = await estado(page);
  check('Equipe › Escala abre a Escala', e.aba === 'escala' && e.on === 'equipe', JSON.stringify(e));
  await tocar(page, '#clm-menu button[data-clm="hoje"]'); e = await estado(page);
  check('Hoje volta pra aba Dados', e.aba === 'dados' && e.on === 'hoje', JSON.stringify(e));

  // ══ 5. Trava de pendência continua valendo ══════════════════════════════════════════
  await page.evaluate(() => { _pendenciasEssenciaisAtivas = [{ chave: 'carnes', titulo: 'Carnes de ontem', tabAlvo: 'carnes', acao: 'Resolver' }]; });
  await tocar(page, '#clm-menu button[data-clm="operacao"]');
  await tocar(page, '#clm-grade button[data-clm-aba="fichas"]'); e = await estado(page);
  check('com pendência aberta, Fichas fica barrada e a trava aparece', e.aba !== 'fichas' && e.lock, JSON.stringify(e));
  await page.evaluate(() => { const l = document.getElementById('pendencias-essenciais-lock'); if (l) l.remove(); });
  await tocar(page, '#clm-menu button[data-clm="operacao"]');
  await tocar(page, '#clm-grade button[data-clm-aba="carnes"]'); e = await estado(page);
  check('…e a aba que resolve (Carnes) continua liberada', e.aba === 'carnes' && e.on === 'operacao', JSON.stringify(e));
  check('largura: nada passa dos 390 px', e.largura <= 390, e.largura);
  check('nenhum erro de JavaScript (celular)', erros.length === 0, erros.join(' | '));
  await ctx.close();

  // ══ 6. Permissão por aba ════════════════════════════════════════════════════════════
  ({ ctx, page, erros } = await abrir(browser, 360, true, 'Pedreira',
    { id: 9, nome: 'Sub', cargo: 'sub_gerente', loja: 'PEDREIRA', permissoes: { checklist: true, checklist_abas: ['dados', 'abertura', 'checklist', 'fechamento', 'manutencao'] } }));
  await tocar(page, '#clm-menu button[data-clm="operacao"]'); e = await estado(page);
  check('permissão: Operação mostra só Manutenção', e.tiles.join() === 'manutencao', JSON.stringify(e.tiles));
  await tocar(page, '#clm-menu button[data-clm="equipe"]'); e = await estado(page);
  check('permissão: Equipe sem Escala, Banda, Gestão (só Equipe, Loja e Guia)', e.tiles.join() === 'equipe,loja,guia', JSON.stringify(e.tiles));
  check('largura: nada passa dos 360 px', e.largura <= 360, e.largura);
  await ctx.close();

  // ══ 7. Maglia ═══════════════════════════════════════════════════════════════════════
  ({ ctx, page, erros } = await abrir(browser, 390, true, 'Maglia'));
  await tocar(page, '#clm-menu button[data-clm="operacao"]'); e = await estado(page);
  check('Maglia: Operação sem Carnes e Vendidos', !e.tiles.includes('carnes') && !e.tiles.includes('vendas') && e.tiles.includes('manutencao'), JSON.stringify(e.tiles));
  await tocar(page, '#clm-menu button[data-clm="equipe"]'); e = await estado(page);
  check('Maglia: Equipe sem Banda', !e.tiles.includes('banda') && e.tiles.includes('escala'), JSON.stringify(e.tiles));
  await ctx.close();

  // ══ 8. Onde não vale ════════════════════════════════════════════════════════════════
  ({ ctx, page, erros } = await abrir(browser, 390, false));
  e = await estado(page);
  check("gn_cl_menu = 'todas': sem menu, tira de abas como antes", !e.menuVis && e.tiraVis && !e.segVis, JSON.stringify(e));
  await ctx.close();
  ({ ctx, page, erros } = await abrir(browser, 1100, true));
  e = await estado(page);
  check('computador: sem menu de baixo, sem chave e sem grade', !e.menuVis && !e.segVis && !e.gradeVis, JSON.stringify(e));
  check('nenhum erro de JavaScript (computador)', erros.length === 0, erros.join(' | '));
  await ctx.close();

  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})().catch(err => { console.log('FALHOU: ' + (err && err.stack || err)); process.exit(1); });
