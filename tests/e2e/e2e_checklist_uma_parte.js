// Check-list no celular — UMA PARTE DE CADA VEZ (gn-checklist-menu.js).
// Pedido do Tiago (23/12/2026): "quando eu estou na parte de equipe, clico e coloco na escala,
// ela abre a escala, mas se eu continuar rolando aparece a tela total (...) quando eu clicar em
// equipe aparecer só a equipe" — e "sem quebrar nada, nem não salvar a gorjeta, utensílio".
//
// A causa: 11 abas (Escala, Férias, Banda, Histórico, Gestão, Simular, Guia, Vendidos, Caixa,
// Fichas, Banco) moram FORA do .page-content, e a grade de Operação/Equipe só escondia as de
// dentro. Com a Escala aberta, tocar em Equipe mostrava a grade e a Escala inteira embaixo. E
// Equipe › Equipe abria a aba Dados toda.
//
// Cobra, num Chromium de verdade:
//  A. tela: cada botão de Operação e Equipe abre UMA parte só; voltar (botão de cima e menu)
//     mostra só a grade; o fim da parte não fica atrás do menu; nada passa da largura;
//  B. Equipe e Loja: só o grupo delas; Hoje continua inteiro e com o grupo como estava;
//  C. gravação: com um servidor de mentira que guarda o que recebe, o que é digitado em cada
//     parte e deixado para trás (trocando de parte sem sair do campo) chega ao banco;
//  D. sem internet: fica no aparelho, volta na tela e sobe quando a rede volta;
//  E. rascunho de formulário (contagem, manutenção) continua lá depois de trocar de parte;
//  F. trava de pendência e os caminhos que não são do menu ("Resolver", "Marcar a folga")
//     abrem a aba Dados inteira, como antes; computador e gn_cl_menu = 'todas' iguais.
// Contraprova: com o gn-checklist-menu.js de antes, falha em A e B.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 600)); };

const HOJE = '2026-12-22';   // terça
// Pessoas inventadas (o repositório é público).
const FUNCS = () => [
  { nome: 'Ana Teste Um', setor: 'Garçom', horario: '15:00-22:00', inicio_contrato: '2026-01-05', dias: ['PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE'] },
  { nome: 'Bia Teste Dois', setor: 'Cozinha', horario: '08:00-16:00', inicio_contrato: '2026-01-05', dias: ['PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE'] }];

// Servidor de mentira: guarda linhas por tabela e devolve o que guardou.
function servidor() {
  const s = { tabelas: {}, escritas: [], fora: false };
  const linhas = t => (s.tabelas[t] = s.tabelas[t] || []);
  const CHAVE = { checklist_diario: ['data_operacao', 'loja'], checklist_carnes: ['semana_inicio', 'loja'], gn_comissoes: ['loja'], gn_lojas: ['loja'],
    gn_comissao_foto: ['loja', 'semana_ini'], gn_banco_horas: ['loja', 'mes'] };
  const filtro = url => { const f = []; url.searchParams.forEach((v, k) => { const m = /^eq\.(.*)$/.exec(v); if (m) f.push([k, m[1]]); }); return r => f.every(([k, v]) => String(r[k]) === v); };
  s.rota = async rota => {
    const req = rota.request(), url = new URL(req.url()), metodo = req.method();
    if (s.fora) return rota.abort();
    if (url.pathname.includes('/storage/')) { if (metodo === 'POST') s.escritas.push({ t: 'storage', url: url.pathname }); return rota.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"ok"}' }); }
    if (!url.pathname.includes('/rest/v1/')) return rota.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    const t = url.pathname.split('/rest/v1/')[1];
    if (t.startsWith('rpc/')) return rota.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    if (metodo === 'GET' || metodo === 'HEAD') return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(linhas(t).filter(filtro(url))) });
    let corpo = null; try { corpo = JSON.parse(req.postData() || 'null'); } catch (e) {}
    s.escritas.push({ t, metodo, corpo });
    if (metodo === 'PATCH') linhas(t).filter(filtro(url)).forEach(r => Object.assign(r, corpo));
    if (metodo === 'POST') (Array.isArray(corpo) ? corpo : [corpo]).forEach(c => {
      const ks = CHAVE[t]; const ja = ks && linhas(t).find(r => ks.every(k => String(r[k]) === String(c[k])));
      if (ja) Object.assign(ja, c); else linhas(t).push(Object.assign({}, c));
    });
    return rota.fulfill({ status: metodo === 'POST' ? 201 : 200, contentType: 'application/json', body: '[]' });
  };
  s.dia = () => linhas('checklist_diario').find(r => r.data_operacao === HOJE) || {};
  return s;
}

async function abrir(browser, { largura = 390, altura = 844, menu = true, loja = 'Pedreira' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T15:00:00-03:00');
  await ctx.addInitScript(menu => { try {
    localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1');
    if (menu) localStorage.removeItem('gn_cl_menu'); else localStorage.setItem('gn_cl_menu', 'todas');
  } catch (e) {} }, menu);
  const srv = servidor();
  await ctx.route(/supabase\.co\//, srv.rota);
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  page.on('dialog', d => d.accept().catch(() => {}));
  for (let t = 1; ; t++) {
    await page.goto('file://' + CHK);
    try { await CAMINHOS.esperarApp(page, ['state', 'stateWeek', '_activeTab', '_pendenciasEssenciaisAtivas', 'comissoesOpsQueue', 'comissoesExpanded'], ['switchTab', 'initAllStates', '_chkMenuIr', '_chkMenuAtualizar', 'loadComissoesData']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: o Check-list não carregou'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  const chave = await page.evaluate(({ loja, HOJE }) => {
    try { hideLogin(); } catch (e) {}
    LOJA = loja; usuarioLogado = { id: 1, nome: 'Gerente Teste', cargo: 'gerente', loja: loja.toUpperCase() };
    state.data = HOJE; state.semanaInicio = '2026-12-21'; stateWeek.semanaInicio = '2026-12-21';
    // Travas e avisos em tela cheia de outros assuntos ficam fora: aqui se mede a tela e a gravação.
    window.__limpar = () => document.querySelectorAll('body > div').forEach(d => { const cs = getComputedStyle(d); if (cs.position === 'fixed' && parseInt(cs.zIndex) >= 900 && cs.display !== 'none') d.style.setProperty('display', 'none', 'important'); });
    _atualizarPendenciasEssenciais = async () => {};
    _pendenciasEssenciaisAtivas = [];
    __limpar(); initAllStates(); restoreUI();
    try { aplicarPermissaoAbas(); aplicarRestricaoAbasMaglia(); } catch (e) {}
    return { com: comissoesLojaKey(), idx: comissoesSemIdx('2026-12-21') };
  }, { loja, HOJE });
  srv.tabelas.gn_comissoes = [{ loja: chave.com, all_data: { [String(chave.idx)]: { funcs: FUNCS(), brutos: [0, 0, 0, 0, 0, 0, 0] } } }];
  srv.semana = () => (srv.tabelas.gn_comissoes[0].all_data || {})[String(chave.idx)] || {};
  await page.evaluate(async () => { await loadComissoesData(); switchTab('dados', document.querySelector('.tab-btn')); _chkMenuAtualizar(); __limpar(); });
  await page.waitForTimeout(150);
  return { ctx, page, erros, srv };
}

// O que está na tela de verdade: abas com altura, grade, grupos da aba Dados, botão de voltar.
const tela = page => page.evaluate(() => {
  const vis = el => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().height > 0;
  const menu = document.getElementById('clm-menu');
  return {
    abas: [...document.querySelectorAll('.tab-content')].filter(vis).map(e => e.id.replace('tab-', '')),
    grade: vis(document.getElementById('clm-grade')), voltar: vis(document.getElementById('clm-voltar')),
    dados: [...document.querySelectorAll('#tab-dados > *')].filter(vis).map(e => e.id || e.className),
    on: ((menu && menu.querySelector('button.on')) || { dataset: {} }).dataset.clm || null,
    aba: _activeTab, y: window.scrollY, largura: document.documentElement.scrollWidth,
    grupo: (document.getElementById('dados-grupo-equipe') || {}).open,
  };
});
// No fim da rolagem, o fim da parte aberta fica acima do menu; e no topo ela começa perto do botão.
const bordas = page => page.evaluate(async () => {
  if (!document.getElementById('clm-voltar')) return { topo: 999, sobra: -999 };   // app de antes
  const t = document.getElementById('tab-' + _activeTab), menu = document.getElementById('clm-menu').getBoundingClientRect();
  window.scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => r()));
  const v = document.getElementById('clm-voltar').getBoundingClientRect(), topo = t.getBoundingClientRect().top - v.bottom;
  window.scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => requestAnimationFrame(() => r()));
  const sobra = menu.top - t.getBoundingClientRect().bottom;
  window.scrollTo(0, 0);
  return { topo: Math.round(topo), sobra: Math.round(sobra) };
});
const tocar = (page, sel) => page.click(sel, { timeout: 5000 });
const menu = (page, p) => tocar(page, `#clm-menu button[data-clm="${p}"]`);
const abrirParte = async (page, parte, aba) => { await menu(page, parte); await tocar(page, `#clm-grade button[data-clm-aba="${aba}"]`); await page.waitForTimeout(80); };
// Toque que NÃO tira o foco do campo, como no iPhone: o clique chega sem o "mousedown".
const semSairDoCampo = (page, sel) => page.evaluate(s => document.querySelector(s).click(), sel);
const ate = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const abaDe = a => (a === 'equipe' || a === 'loja') ? 'dados' : a;

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});

  // ══ A. Tela: uma parte de cada vez ══════════════════════════════════════════════════
  for (const largura of [390, 320]) {
    const { ctx, page, erros } = await abrir(browser, { largura });
    for (const parte of ['operacao', 'equipe']) {
      await menu(page, parte);
      const botoes = await page.evaluate(() => [...document.querySelectorAll('#clm-grade button[data-clm-aba]')].map(b => b.dataset.clmAba));
      const ruins = [], volta = [], larg = [], bord = [];
      for (const b of botoes) {
        await menu(page, parte);
        await tocar(page, `#clm-grade button[data-clm-aba="${b}"]`); await page.waitForTimeout(60);
        await page.evaluate(() => __limpar());
        let e = await tela(page);
        if (e.abas.join() !== abaDe(b) || e.grade || !e.voltar || e.on !== parte || e.y !== 0) ruins.push(b + ' ' + JSON.stringify(e));
        if (e.largura > largura) larg.push(b + '=' + e.largura);
        const bo = await bordas(page);
        if (bo.sobra < 0 || bo.topo > 40) bord.push(b + ' ' + JSON.stringify(bo));
        // Volta pelo botão de cima e, na outra ida, pelo menu de baixo.
        if (!e.voltar) { volta.push('sem botão em ' + b); continue; }
        await tocar(page, '#clm-voltar'); e = await tela(page);
        if (!e.grade || e.abas.length || e.voltar || e.on !== parte) volta.push('botão ' + b + ' ' + JSON.stringify(e));
        await tocar(page, `#clm-grade button[data-clm-aba="${b}"]`); await page.evaluate(() => __limpar());
        await menu(page, parte); e = await tela(page);
        if (!e.grade || e.abas.length || e.voltar) volta.push('menu ' + b + ' ' + JSON.stringify(e));
      }
      check(`${largura}px ${parte}: cada um dos ${botoes.length} botões abre só a sua parte, no topo`, botoes.length >= 8 && !ruins.length, ruins.join('\n'));
      check(`${largura}px ${parte}: voltar mostra só a grade, sem nenhuma parte embaixo`, !volta.length, volta.join('\n'));
      check(`${largura}px ${parte}: nada fica atrás do menu nem sobra vão em cima`, !bord.length, bord.join('\n'));
      check(`${largura}px ${parte}: nada passa da largura`, !larg.length, larg.join());
    }
    // Rotina: já mostrava uma fase por vez — continua.
    await menu(page, 'rotina');
    for (const f of ['fechamento', 'checklist', 'abertura']) {
      await tocar(page, `#clm-seg button[data-clm-fase="${f}"]`); const e = await tela(page);
      check(`${largura}px Rotina › ${f}: só essa fase, sem botão de voltar`, e.abas.join() === f && !e.grade && !e.voltar && e.on === 'rotina', JSON.stringify(e));
    }
    check(`${largura}px: nenhum erro de JavaScript`, erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ══ B. Equipe e Loja: só o grupo delas ══════════════════════════════════════════════
  let { ctx, page, erros, srv } = await abrir(browser);
  let e = await tela(page);
  const inteira = e.dados.join();   // o abrir() chega pelo switchTab de fora, como uma trava
  check('caminho de fora do menu: a aba Dados inteira', e.dados.includes('dados-grupo-dia') && e.dados.includes('dados-grupo-equipe') && e.dados.includes('dados-grupo-loja'), JSON.stringify(e));
  // Hoje enxuto (pedido do Tiago, 26/12/2026): Equipe e Loja só no botão Equipe; o progresso é uma linha.
  await menu(page, 'hoje'); e = await tela(page);
  const hojeAntes = e.dados.join();
  check('Hoje: só o que é do dia', !/dados-grupo-(equipe|loja)|dados-prog/.test(hojeAntes) && ['falta-hoje-card', 'clm-prog', 'dados-hoje', 'dados-grupo-dia', 'dados-data-linha'].every(x => hojeAntes.includes(x)), hojeAntes);
  const conta = await page.evaluate(() => { const n = [SETORES_ABERTURA, SETORES_CHECKLIST, SETORES_FECHAMENTO].reduce((t, m) => t + Object.values(m).reduce((a, x) => a + x.items.length, 0), 0); return [document.getElementById('clm-prog').textContent, n]; });
  check('Progresso: o total das três fases', conta[0].includes('0 de ' + conta[1]), conta);
  await tocar(page, '#clm-prog'); e = await tela(page); check('tocar no progresso leva para a Rotina', e.on === 'rotina' && e.abas.join() === 'abertura', JSON.stringify(e));
  // A hora de cada fase fica na Rotina, com a mesma conta do resumo do dia.
  const horas = await page.evaluate(() => { state.iniciadoEm = { abertura: '2026-12-22T09:00:00-03:00', checklist: '2026-12-22T14:40:00-03:00' }; state.concluidoEm = Object.assign({}, state.concluidoEm, { abertura: '2026-12-22T09:18:00-03:00' }); _chkMenuAtualizar();
    const b = f => document.querySelector(`#clm-seg button[data-clm-fase="${f}"]`); return { a: b('abertura').textContent, c: b('checklist').textContent, f: b('fechamento').textContent, larg: document.documentElement.scrollWidth, cabe: [...document.querySelectorAll('#clm-seg button')].every(x => x.scrollWidth <= x.clientWidth + 1) }; });
  check('Rotina: concluída com hora e duração, em andamento com a hora do começo, sem começar sem hora', /✅ 09:18 · 18min/.test(horas.a) && /⏱ 14:40 · 20min/.test(horas.c) && !/\d\d:\d\d/.test(horas.f) && horas.cabe && horas.larg <= 390, JSON.stringify(horas));
  await page.setViewportSize({ width: 320, height: 740 }); check('320px: a hora cabe no botão', await page.evaluate(() => document.documentElement.scrollWidth <= 320 && [...document.querySelectorAll('#clm-seg button')].every(x => x.scrollWidth <= x.clientWidth + 1))); await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { state.iniciadoEm = {}; delete state.concluidoEm.abertura; _chkMenuAtualizar(); });
  // Aviso dos dois blocos que saíram: número no botão Equipe e o motivo na grade.
  const n0 = await page.locator('#clm-menu button[data-clm="equipe"] i').count();
  await page.evaluate(() => { comissoesWD.funcs[0].nome = 'Ana'; _renderCadastroIncompletoCard(); _docs = [{ nome: 'Alvará', venc: '2026-12-20' }, { nome: 'Extintor', venc: '2026-12-21' }]; atualizarAlertasDocs(); });
  check('cadastro incompleto e documento vencido: o número aparece sozinho no botão Equipe', n0 === 0 && await ate(async () => await page.locator('#clm-menu button[data-clm="equipe"] i').textContent() === '3', 3000));
  await menu(page, 'equipe'); const g = await page.evaluate(() => ['equipe', 'loja', 'escala'].map(a => document.querySelector(`#clm-grade button[data-clm-aba="${a}"]`)).map(b => b.className + '|' + b.querySelector('.q').textContent));
  check('na grade, o motivo em cada um', g[0] === 'alerta|1 cadastro incompleto' && g[1] === 'alerta|documento: 2 vencidos' && !/alerta/.test(g[2]), g);
  // Conta de dias do vencimento: hoje é 22/12. Antes dava 1 dia a mais em todos.
  const dd = await page.evaluate(() => {
    const b = v => { _docs = [{ id: 'x', nome: 'Alvará', venc: v }]; renderDocs(); atualizarAlertasDocs(); const e = document.getElementById('docs-alerta-badge'); return e.style.display === 'none' ? '' : e.textContent; };
    return { n: ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2027-01-01', '2027-01-02', ''].map(_diasDoc), ontem: b('2026-12-21'), tOntem: document.getElementById('docs-lista').textContent, hoje: b('2026-12-22'), tHoje: document.getElementById('docs-lista').textContent, dez: b('2027-01-01'), onze: b('2027-01-02') };
  });
  check('documentos: dias contados certo (ontem −1, hoje 0, amanhã 1, virada do ano)', dd.n.join() === '-2,-1,0,1,10,11,', JSON.stringify(dd.n));
  check('venceu ontem = vencido há 1 dia; vence hoje = "VENCE HOJE"', /1 vencido/.test(dd.ontem) && /VENCIDO há 1 dia/.test(dd.tOntem) && /1 vence/.test(dd.hoje) && !/vencido/.test(dd.hoje) && /VENCE HOJE/.test(dd.tHoje), JSON.stringify(dd));
  check('aviso começa 10 dias antes, não 11', /1 vence/.test(dd.dez) && dd.onze === '', JSON.stringify(dd));
  await page.evaluate(() => { comissoesWD.funcs[0].nome = 'Ana Teste Um'; _renderCadastroIncompletoCard(); _docs = []; atualizarAlertasDocs(); });
  check('resolvido: o número some', await ate(async () => await page.locator('#clm-menu button[data-clm="equipe"] i').count() === 0, 3000));
  await page.evaluate(() => loadDayFromHistory(state.data)); await page.waitForTimeout(150); e = await tela(page); check('dia aberto pelo Histórico: também enxuto', e.dados.join() === hojeAntes, e.dados.join());
  // Rolar até uma pessoa (completar cadastro, trava) mostra o bloco dela.
  await page.evaluate(() => { __limpar(); document.getElementById('func-lista').scrollIntoView(); }); e = await tela(page); check('algo pede um cartão da Equipe a partir do Hoje: a aba inteira aparece', e.dados.join() === inteira && e.grupo === true, JSON.stringify(e));
  await page.evaluate(() => { document.getElementById('dados-grupo-equipe').open = false; });
  await abrirParte(page, 'equipe', 'equipe'); e = await tela(page);
  check('Equipe › Equipe: só o grupo da equipe, aberto', e.dados.join() === 'dados-grupo-equipe' && e.grupo === true, JSON.stringify(e));
  check('…com as pessoas da semana', await page.locator('#cf-0').count() === 1 && await page.locator('#cf-1').count() === 1);
  await abrirParte(page, 'equipe', 'loja'); e = await tela(page);
  check('Equipe › Loja: só o grupo da loja', e.dados.join() === 'dados-grupo-loja' && e.on === 'equipe', JSON.stringify(e));
  await menu(page, 'hoje'); e = await tela(page);
  check('Hoje volta como estava, com o grupo da equipe recolhido como estava', e.dados.join() === hojeAntes && e.grupo === false && e.on === 'hoje' && !e.voltar, JSON.stringify(e));

  // Caminhos que não são do menu continuam abrindo a aba Dados inteira.
  await abrirParte(page, 'equipe', 'equipe');
  await page.evaluate(() => switchTab('dados', document.querySelector('.tab-btn'))); e = await tela(page);
  check('"Resolver"/"Marcar a folga" (switchTab de fora): Dados inteira, com a equipe aberta', e.dados.join() === inteira && e.grupo === true, JSON.stringify(e));
  await menu(page, 'hoje'); await page.evaluate(() => { document.getElementById('dados-grupo-equipe').open = false; });
  await abrirParte(page, 'equipe', 'equipe');
  await page.evaluate(() => document.getElementById('card-fotos-dia').scrollIntoView()); e = await tela(page);
  check('rolar até um cartão de outro grupo sai do grupo e mostra o cartão (nunca vai até algo escondido)', e.dados.join() === hojeAntes && await page.evaluate(() => document.getElementById('card-fotos-dia').getBoundingClientRect().height > 0), JSON.stringify(e));

  // Trava de pendência: barra igual, e a tela fica como estava.
  await abrirParte(page, 'equipe', 'equipe'); await menu(page, 'operacao');
  await page.evaluate(() => { _pendenciasEssenciaisAtivas = [{ chave: 'carnes', titulo: 'Carnes de ontem', tabAlvo: 'carnes', acao: 'Resolver' }]; });
  await tocar(page, '#clm-grade button[data-clm-aba="fichas"]');
  const lock = await page.evaluate(() => { const l = document.getElementById('pendencias-essenciais-lock'); const v = !!l; if (l) l.remove(); return v; });
  e = await tela(page);
  check('trava: Fichas barrada, a trava aparece e a grade continua atrás', lock && e.aba !== 'fichas' && e.grade && !e.abas.length, JSON.stringify(e));
  await tocar(page, '#clm-grade button[data-clm-aba="carnes"]'); e = await tela(page);
  check('trava: a parte que resolve (Carnes) abre, sozinha', e.abas.join() === 'carnes', JSON.stringify(e));
  await page.evaluate(() => { _pendenciasEssenciaisAtivas = []; const l = document.getElementById('pendencias-essenciais-lock'); if (l) l.remove(); });
  check('nenhum erro de JavaScript (grupos e trava)', erros.length === 0, erros.join(' | '));
  await ctx.close();

  // ══ C. Gravação: digita, troca de parte sem sair do campo, chega ao banco ═══════════
  ({ ctx, page, erros, srv } = await abrir(browser));
  // Equipe (é o que alimenta Gorjetas): horário grava no blur; o dia da semana, no change.
  await abrirParte(page, 'equipe', 'equipe');
  await page.evaluate(() => { comissoesExpanded[0] = true; comissoesExpanded[1] = true; renderComissoesFuncs(); });
  await page.fill('#cf-0 input[onblur^="updComissoesHorario(0"]', '16:00-23:00');
  await semSairDoCampo(page, '#clm-menu button[data-clm="equipe"]');
  check('Equipe: horário digitado e trocado de parte sem sair do campo chega a gn_comissoes', await ate(() => srv.semana().funcs[0].horario === '16:00-23:00'), JSON.stringify(srv.semana().funcs));
  await tocar(page, '#clm-grade button[data-clm-aba="equipe"]');
  await page.fill('#cf-1 input[onblur^="updComissoesHorario(1"]', '09:00-17:00');
  await menu(page, 'operacao');
  check('Equipe: idem com o toque normal', await ate(() => srv.semana().funcs[1].horario === '09:00-17:00'), JSON.stringify(srv.semana().funcs));
  await abrirParte(page, 'equipe', 'escala');
  check('Escala mostra as pessoas e o horário novo', await ate(() => page.evaluate(() => /Ana Teste/.test(document.getElementById('escala-container').textContent))), await page.evaluate(() => document.getElementById('escala-container').textContent.slice(0, 300)));

  // Loja: meta da semana.
  await abrirParte(page, 'equipe', 'loja');
  await page.fill('#meta-semanal-input', '45678'); await semSairDoCampo(page, '#clm-menu button[data-clm="hoje"]');
  check('Loja: meta da semana guardada', await page.evaluate(() => stateWeek.metaSemanal) === 45678);

  // Rotina: item marcado + observação.
  await menu(page, 'rotina'); await tocar(page, '#clm-seg button[data-clm-fase="abertura"]');
  await page.evaluate(() => { const c = document.querySelector('#abertura-container input[type="checkbox"]'); if (c) c.click(); });
  await page.fill('#obs-abertura', 'observação de teste'); await semSairDoCampo(page, '#clm-seg button[data-clm-fase="fechamento"]');
  await page.fill('#obs-fechamento', 'fechou tudo certo'); await semSairDoCampo(page, '#clm-menu button[data-clm="operacao"]');

  // Insumos: falta nova.
  await tocar(page, '#clm-grade button[data-clm-aba="faltas"]');
  await page.evaluate(() => addFalta());
  await page.fill('#faltas-lista input[oninput*="\'nome\'"]', 'Cebola teste');
  await page.fill('#faltas-lista input[oninput*="\'quantidade\'"]', '5kg'); await semSairDoCampo(page, '#clm-voltar');

  // Manutenção: rascunho sobrevive à troca de parte e depois salva.
  await tocar(page, '#clm-grade button[data-clm-aba="manutencao"]');
  await page.evaluate(() => abrirNovaManutencao());
  await page.fill('#manut-novo-desc', 'Torneira da pia vazando muito'); await semSairDoCampo(page, '#clm-menu button[data-clm="equipe"]');
  await tocar(page, '#clm-grade button[data-clm-aba="escala"]'); await abrirParte(page, 'operacao', 'manutencao');
  check('Manutenção: o rascunho continua lá depois de passar pela Escala', await page.inputValue('#manut-novo-desc') === 'Torneira da pia vazando muito');
  await tocar(page, '#manut-novo-ok');

  // Utensílios: rascunho de contagem sobrevive.
  await abrirParte(page, 'operacao', 'utensilios');
  await page.evaluate(() => { const b = document.querySelector('#utp-c') || document.querySelector('#utens-btn-contar'); b.click(); });
  await page.waitForTimeout(80);
  await page.fill('#utens-contar input[oninput*="\'nome\'"]', 'Copo refrigerante'); await page.fill('#utens-contar input[oninput*="\'qtd\'"]', '77');
  await semSairDoCampo(page, '#clm-menu button[data-clm="equipe"]');
  await tocar(page, '#clm-grade button[data-clm-aba="ferias"]'); await abrirParte(page, 'operacao', 'utensilios');
  const ut = await page.evaluate(() => ({ nome: (document.querySelector('#utens-contar input[oninput*="\'nome\'"]') || {}).value, qtd: (document.querySelector('#utens-contar input[oninput*="\'qtd\'"]') || {}).value }));
  check('Utensílios: a contagem pela metade continua lá depois de passar por Férias', ut.nome === 'Copo refrigerante' && ut.qtd === '77', JSON.stringify(ut));
  await page.evaluate(() => _utensContarSalvar());
  check('Utensílios: a contagem salva chega ao banco', await ate(() => srv.escritas.some(w => /77/.test(JSON.stringify(w.corpo || '')) && /utensilios_saldo/.test(JSON.stringify(w.corpo || '')))), srv.escritas.map(w => w.t).join());

  // Carnes: contagem.
  await abrirParte(page, 'operacao', 'carnes');
  await page.evaluate(() => setCarneTab('diario')); await page.waitForTimeout(80);
  const carne = await page.evaluate(() => { const i = document.querySelector('#carnes-container input[oninput^="updateCarne"]:not([readonly]):not([disabled])'); if (!i) return null; i.id = 'carne-teste'; return i.getAttribute('oninput'); });
  if (carne) { await page.fill('#carne-teste', '12.5'); await semSairDoCampo(page, '#clm-menu button[data-clm="equipe"]'); }
  check('Carnes: há campo de contagem na tela', !!carne);

  // Banda do dia (fica em Hoje).
  await menu(page, 'hoje');
  await page.evaluate(() => { document.getElementById('dados-grupo-dia').open = true; });
  await page.fill('#banda-nome', 'Trio Teste'); await semSairDoCampo(page, '#clm-menu button[data-clm="rotina"]');

  // Foto da gorjeta da semana (fica em Hoje): escolhe a foto e já troca de parte.
  await menu(page, 'hoje');
  const temFoto = await page.evaluate(() => { window.__fotoRH = 0; const orig = enviarFotoComissaoRH; enviarFotoComissaoRH = b => { window.__fotoRH++; return orig(b); }; return !!document.querySelector('input[onchange^="salvarFotoComissao"]'); });
  await page.setInputFiles('input[onchange^="salvarFotoComissao"]', { name: 'g.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') });
  await menu(page, 'equipe'); await tocar(page, '#clm-grade button[data-clm-aba="escala"]');
  check('Foto da gorjeta: sobe e fica registrada em gn_comissao_foto mesmo trocando de parte', temFoto && await ate(() => (srv.tabelas.gn_comissao_foto || []).length === 1 && srv.escritas.some(w => w.t === 'storage')), JSON.stringify(srv.tabelas.gn_comissao_foto));

  // O dia inteiro, gravado a partir da Escala (nenhuma das outras partes na tela).
  const salvou = await page.evaluate(() => saveAll({ silencioso: true }));
  const d = srv.dia(), txt = JSON.stringify(d);
  e = await tela(page);
  check('salvar o dia com só a Escala na tela dá certo', salvou !== false && e.abas.join() === 'escala', JSON.stringify([salvou, e]));
  check('Abertura: o item marcado está no banco', /"checked":true/.test(JSON.stringify(d.abertura || {})), JSON.stringify(d.abertura || {}).slice(0, 200));
  check('Rotina: as observações estão no banco', /observação de teste/.test(txt + JSON.stringify(srv.escritas)) && /fechou tudo certo/.test(txt + JSON.stringify(srv.escritas)));
  check('Insumos: a falta está no banco', (d.faltas || []).some(f => f.nome === 'Cebola teste' && f.quantidade === '5kg'), JSON.stringify(d.faltas));
  check('Manutenção: o problema está no banco', (d.manutencao || []).some(m => m.descricao === 'Torneira da pia vazando muito'), JSON.stringify(d.manutencao));
  check('Banda: o nome está no banco', (d.banda || {}).nome === 'Trio Teste', JSON.stringify(d.banda));
  check('Carnes: a contagem está no banco', /12\.5/.test(JSON.stringify(srv.tabelas.checklist_carnes || [])), JSON.stringify(srv.tabelas.checklist_carnes || []).slice(0, 300));
  check('Equipe: os dois horários continuam no banco no fim de tudo', srv.semana().funcs[0].horario === '16:00-23:00' && srv.semana().funcs[1].horario === '09:00-17:00', JSON.stringify(srv.semana().funcs));
  // O relatório não depende do que está na tela.
  const rel = await page.evaluate(() => buildRelatorio('geral'));
  check('relatório geral sai completo com só a Escala na tela', /ABERTURA/.test(rel) && /Cebola teste/.test(rel) && /Torneira/.test(rel), rel.slice(0, 300));
  check('nenhum erro de JavaScript (gravação)', erros.length === 0, erros.join(' | '));
  await ctx.close();

  // ══ D. Sem internet ═════════════════════════════════════════════════════════════════
  ({ ctx, page, erros, srv } = await abrir(browser));
  srv.fora = true;
  await abrirParte(page, 'operacao', 'faltas');
  await page.evaluate(() => addFalta());
  await page.fill('#faltas-lista input[oninput*="\'nome\'"]', 'Alho sem rede'); await semSairDoCampo(page, '#clm-menu button[data-clm="equipe"]');
  await tocar(page, '#clm-grade button[data-clm-aba="equipe"]');
  await page.evaluate(() => { comissoesExpanded[0] = true; renderComissoesFuncs(); });
  await page.fill('#cf-0 input[onblur^="updComissoesHorario(0"]', '17:00-23:30'); await semSairDoCampo(page, '#clm-voltar');
  await tocar(page, '#clm-grade button[data-clm-aba="escala"]');
  await page.evaluate(() => saveAll({ silencioso: true })); await page.waitForTimeout(1300);
  const semRede = await page.evaluate(() => ({ copia: localStorage.getItem(getLocalKey()) || '', fila: comissoesOpsQueue.length }));
  check('sem internet: a falta fica guardada no aparelho', /Alho sem rede/.test(semRede.copia));
  check('sem internet: o horário fica na fila, não se perde', semRede.fila > 0 && srv.semana().funcs[0].horario === '15:00-22:00', JSON.stringify(semRede.fila));
  await abrirParte(page, 'operacao', 'faltas');
  check('sem internet: volta na parte e o que foi digitado está lá', await page.inputValue('#faltas-lista input[oninput*="\'nome\'"]') === 'Alho sem rede');
  await abrirParte(page, 'equipe', 'gestao');
  srv.fora = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  check('a rede volta com outra parte aberta: a falta sobe', await ate(() => (srv.dia().faltas || []).some(f => f.nome === 'Alho sem rede')), JSON.stringify(srv.dia().faltas));
  check('…e o horário da equipe também', await ate(() => srv.semana().funcs[0].horario === '17:00-23:30'), JSON.stringify(srv.semana().funcs));
  check('nenhum erro de JavaScript (sem internet)', erros.length === 0, erros.join(' | '));
  await ctx.close();

  // ══ E. Onde não vale ════════════════════════════════════════════════════════════════
  for (const [nome, op] of [["gn_cl_menu = 'todas'", { menu: false }], ['computador', { largura: 1100 }]]) {
    ({ ctx, page, erros, srv } = await abrir(browser, op));
    e = await tela(page);
    check(nome + ': aba Dados inteira, sem grade e sem voltar', e.dados.includes('dados-grupo-dia') && e.dados.includes('dados-grupo-loja') && !e.grade && !e.voltar, JSON.stringify(e));
    await page.evaluate(() => switchTab('escala', null)); e = await tela(page);
    check(nome + ': Escala sozinha, sem botão de voltar', e.abas.join() === 'escala' && !e.voltar, JSON.stringify(e));
    check(nome + ': nenhuma classe nova no corpo da página', await page.evaluate(() => !/clm-(so|parte|fora|grade|hoje)/.test(document.body.className)));
    await ctx.close();
  }

  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})().catch(err => { console.log('FALHOU: ' + (err && err.stack || err)); process.exit(1); });
