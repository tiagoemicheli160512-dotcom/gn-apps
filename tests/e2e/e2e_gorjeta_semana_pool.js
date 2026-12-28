// Gorjetas no celular — TROCAR DE SEMANA dentro do Pool e do Saldo Pool (gn-gorjeta-menu.js).
//
// Pedido do Tiago (23/12/2026): no celular o Pool não tinha como sair da semana atual (só o
// Caixa tinha o seletor), e o saldo da semana passada parecia ter sumido. Esta suíte cobra,
// com TOQUE DE VERDADE (page.tap) e um servidor de mentira que GUARDA o que recebe:
//  - a barra ‹ semana › aparece no Pool e no Saldo Pool, cabe em 320/360 px e não está nas outras;
//  - sair da semana atual pergunta como sempre; "Ficar" mantém a semana e o seletor;
//  - o Pool da outra semana é o mesmo que se vê trocando pelo Caixa;
//  - só navegar não grava nada;
//  - digitar o valor e trocar de semana: grava na semana em que foi digitado, uma vez só, com UM
//    toque, sem mexer na outra — também quando o toque não tira o foco do campo (iPhone);
//  - Saldo Pool: valor e motivo ainda não registrados não somem ao trocar de semana nem quando a
//    sincronização redesenha a tela (também no computador, onde um clique só registra a saída);
//  - no resto, computador e gn_gj_menu = 'antigo' ficam como antes.
// Loja e nomes inventados. Semana atual = S48 (relógio em 27/11/2026).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 900)); };
const P = d => Array(7).fill('PRESENTE').map((x, i) => d && d[i] ? d[i] : x);
const FUNCS = [
  { nome: 'ANA', dias: P({ 1: 'FOLGA' }) }, { nome: 'BRUNO', dias: P({ 2: 'FOLGA' }) },
  { nome: 'CARLA', dias: P({ 0: 'FOLGA', 3: 'FALTA' }) }, { nome: 'DIEGO', dias: P({ 1: 'FOLGA' }) },
  { nome: 'ELISA', dias: P({ 2: 'FOLGA', 4: 'ATESTADO' }) }, { nome: 'GABRIELA', dias: P({ 3: 'FOLGA' }) },
].map((f, i) => ({ id: i, tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'NOITE', horario: '16:00-00:00', turnos: Array(7).fill(null), ...f }));
const SEM = (brutos, dist, vDist) => ({ brutos, funcs: JSON.parse(JSON.stringify(FUNCS)), dist, vDist, saldoSaida: 0, motivo: '', saidas: [], _lastEdit: 1795000000000 });
const A = 46, B = 45, C = 44;   // S48 (atual), S47, S46
const base = () => ({ [C]: SEM([500, 500, 600, 700, 1200, 2000, 1500], 'SIM', 0), [B]: SEM([800, 600, 700, 900, 1500, 2200, 1800], 'NÃO', 0), [A]: SEM([700, 650, 800, 950, 0, 0, 0], 'NÃO', 0) });
const ESCONDE_TRAVAS = `[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gate-presenca{display:none!important}`;

async function abrir(browser, largura, menu) {
  const srv = { all: base(), envios: 0 };
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 760 }, hasTouch: largura < 768, isMobile: largura < 768, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-11-27T16:00:00-03:00');
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request();
    if (/gn_comissoes\?/.test(q.url())) {
      if (q.method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ all_data: srv.all }]) });
      srv.envios++; try { srv.all = JSON.parse(q.postData()).all_data; } catch (e) {}
      return r.fulfill({ status: 204, body: '' });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(({ allData, menu, css }) => {
    try {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Renata', cargo: 'gerente', loja: 'RANCHO', permissoes: { master: true, comissoes: true }, ts: Date.now() }));
      localStorage.setItem('gn_RANCHO_usuario', JSON.stringify('Renata'));
      localStorage.setItem('gn_RANCHO_allData', JSON.stringify(allData));
      localStorage.setItem('gn_aviso_guia_v1', '1');
      if (menu) localStorage.removeItem('gn_gj_menu'); else localStorage.setItem('gn_gj_menu', 'antigo');
    } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); });
  }, { allData: srv.all, menu, css: ESCONDE_TRAVAS });
  await page.goto('file://' + COM);
  await page.waitForFunction(a => { try {
    return LOJA === 'RANCHO' && state.semIdx === a && Object.keys(state.allData || {}).length > 0 && document.getElementById('app').style.display !== 'none'; } catch (e) { return false; } }, A, { timeout: 25000 });
  await page.waitForTimeout(400);
  return { ctx, page, erros, srv };
}
const toque = async (page, sel) => { await page.tap(sel, { timeout: 6000 }); await page.waitForTimeout(120); };
const ANT = '#gjm-semana [data-gjm-sem="-1"]', PRO = '#gjm-semana [data-gjm-sem="1"]', SEL = '#gjm-semana select';
const est = page => page.evaluate(([a, b]) => { const s = document.querySelector('#gjm-semana select'), v = document.getElementById('avisoTrocaSemana'), i = document.getElementById('pool-vdist');
  return { sem: state.semIdx, tab: state.tab, sel: s ? +s.value : null, pergunta: !!v && getComputedStyle(v).display !== 'none', vA: +(getWD(a).vDist || 0), vB: +(getWD(b).vDist || 0),
    campo: i ? i.value : null, faixa: !!document.getElementById('avisoSemanaFora'), topo: (r => r ? Math.round(r.getBoundingClientRect().top) : null)(document.getElementById('gjm-semana')) }; }, [A, B]);
const conteudo = page => page.evaluate(() => document.getElementById('content').innerText.replace(/\s+/g, ' ').trim());
// Tudo da semana menos o valor a distribuir e a hora da edição: não pode mudar.
const resto = (all, k) => { const w = { ...all[k] }; delete w.vDist; delete w._lastEdit; w.funcs = (w.funcs || []).filter(f => f && f.nome); return JSON.stringify([w.brutos, w.dist, w.saldoSaida || 0, w.saidas || [], w.funcs.map(f => [f.nome, f.dias])]); };
const foto = async (page, nome) => { try { await page.screenshot({ path: require('path').join(CAMINHOS.TMP, nome + '.png') }); } catch (x) {} };
const irPool = page => page.evaluate(() => { document.activeElement && document.activeElement.blur(); setTab('pool'); });

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  try {
    for (const largura of [360, 320]) {
      const { ctx, page, erros, srv } = await abrir(browser, largura, true);
      const L = largura + 'px: ';
      for (const t of ['semana', 'funcs', 'relatorio', 'resumo']) {
        await page.evaluate(x => setTab(x), t);
        check(L + 'aba ' + t + ' fica sem a barra nova', (await page.locator('#gjm-semana').count()) === 0);
      }
      await page.evaluate(() => setTab('semana'));
      await toque(page, '#gjm-menu button[data-gjm="pool"]');
      let e = await est(page);
      const m = await page.evaluate(() => { const b = document.getElementById('gjm-semana'), r = b.getBoundingClientRect(), s = b.querySelector('select');
        const f = [...b.children].map(x => { const q = x.getBoundingClientRect(); return [q.left, q.right, q.height]; });
        return { dir: r.right, larg: innerWidth, rol: document.documentElement.scrollWidth, f, fora: !document.getElementById('content').contains(b), txt: s.options[s.selectedIndex].text, grupos: [...s.querySelectorAll('optgroup')].map(o => o.label), n: s.options.length, cal: CAL.length,
          baseMenu: Math.round(document.getElementById('gjm-menu').getBoundingClientRect().bottom), alt: innerHeight }; });
      check(L + 'Pool mostra a semana atual na barra', e.sel === A && /^S48 · 23\/11 — 29\/11 · atual$/.test(m.txt), m.txt);
      check(L + 'a barra cabe na largura, com botões de pelo menos 44 px', m.dir <= m.larg + 0.5 && m.rol <= m.larg + 1 && m.f.every(x => x[0] >= 0 && x[1] <= m.larg + 0.5 && x[2] >= 44), m);
      check(L + 'todas as semanas estão no seletor, separadas por ano', m.n === m.cal && m.grupos[0] === '2026' && m.grupos[1] === '2027', m);
      check(L + 'o menu continua no pé da tela', Math.abs(m.baseMenu - m.alt) <= 2, m);
      await foto(page, 'gorjeta-semana-atual-' + largura);
      const topo0 = e.topo;

      await toque(page, ANT); e = await est(page);
      check(L + '‹ na semana atual pergunta antes de sair', e.pergunta && e.sem === A, e);
      const tapado = await page.evaluate(() => ['.sem-tit', '.sem-txt', '.sem-aviso', '.sem-cancel', '.sem-ok'].filter(c => { const x = document.querySelector('#avisoTrocaSemana ' + c), r = x.getBoundingClientRect();
        return [0.15, 0.5, 0.85].some(f => { const q = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * f); return !q || !x.contains(q); }); }));
      check(L + 'nada tapa a pergunta (nem a faixa das vendas de 2026)', tapado.length === 0, tapado);
      await foto(page, 'gorjeta-semana-pergunta-' + largura);
      await toque(page, '#avisoTrocaSemana .sem-cancel'); e = await est(page);
      check(L + '"Ficar na semana atual" mantém a semana e o seletor', !e.pergunta && e.sem === A && e.sel === A, e);
      await page.selectOption(SEL, String(C)); e = await est(page);
      check(L + 'escolher na lista também pergunta', e.pergunta && e.sem === A, e);
      await toque(page, '#avisoTrocaSemana .sem-cancel'); e = await est(page);
      check(L + 'recusada a troca pela lista, o seletor volta para a semana da tela', e.sem === A && e.sel === A, e);

      await toque(page, ANT); await toque(page, '#avisoTrocaSemana .sem-ok'); e = await est(page);
      let t = await conteudo(page);
      check(L + 'confirmando, o Pool abre na semana passada', e.sem === B && e.sel === B && e.tab === 'pool' && e.faixa && /Distribuir: NÃO/.test(t), e);
      check(L + 'a barra não pula de lugar quando a faixa vermelha aparece', e.topo === topo0, [topo0, e.topo]);
      await foto(page, 'gorjeta-semana-passada-' + largura);
      const peloPool = t;
      await page.evaluate(b => { setSemIdx(calcSemIdxAtual(), true); setTab('semana'); setSemIdx(b, true); setTab('pool'); }, B);
      check(L + 'mesmos números de quem troca de semana pelo Caixa', (await conteudo(page)) === peloPool);
      await toque(page, ANT); e = await est(page);
      check(L + 'já fora da atual, ‹ anda sem perguntar de novo', e.sem === C && !e.pergunta, e);
      await toque(page, PRO); await toque(page, PRO); e = await est(page);
      check(L + '› volta até a semana atual e a faixa some', e.sem === A && e.sel === A && !e.faixa && !e.pergunta, e);
      await page.waitForTimeout(1300);
      check(L + 'só navegar não grava nada no servidor', srv.envios === 0 && JSON.stringify(srv.all) === JSON.stringify(base()), srv.envios);

      // Digitar e trocar de semana.
      const antesA = resto(srv.all, A), antesB = resto(srv.all, B), antesC = JSON.stringify(srv.all[C].vDist) + resto(srv.all, C);
      await page.tap('#pool-vdist'); await page.fill('#pool-vdist', '120,50');
      await toque(page, ANT); e = await est(page);
      check(L + 'digitou na atual e tocou ‹ uma vez: valor gravado na atual e a pergunta aberta', e.vA === 120.5 && e.vB === 0 && e.pergunta && e.sem === A, e);
      await toque(page, '#avisoTrocaSemana .sem-ok'); e = await est(page);
      check(L + 'na semana passada o campo é o dela, vazio', e.sem === B && e.campo === '' && e.vB === 0 && e.vA === 120.5, e);
      await page.tap('#pool-vdist'); await page.fill('#pool-vdist', '80');
      await toque(page, PRO); e = await est(page);
      check(L + 'digitou na passada e tocou › uma vez: grava na passada e mostra a atual com o valor dela', e.sem === A && e.vB === 80 && e.vA === 120.5 && e.campo === '120,50', e);
      await page.waitForTimeout(1500);
      check(L + 'o servidor recebeu cada valor na sua semana', +srv.all[A].vDist === 120.5 && +srv.all[B].vDist === 80, [srv.all[A].vDist, srv.all[B].vDist]);
      check(L + 'brutos, equipe, faltas e saídas iguais nas três semanas', resto(srv.all, A) === antesA && resto(srv.all, B) === antesB && JSON.stringify(srv.all[C].vDist) + resto(srv.all, C) === antesC);

      // iPhone: o toque não tira o foco do campo. Chama a troca com o campo ainda em edição.
      await page.tap('#pool-vdist'); await page.fill('#pool-vdist', '200');
      await page.evaluate(b => setSemIdx(b, true), B); e = await est(page);
      check(L + 'campo ainda em edição: grava na semana em que foi digitado', e.sem === B && e.vA === 200 && e.vB === 80 && e.campo === '80,00', e);
      await page.tap('#pool-vdist'); await page.fill('#pool-vdist', '90');
      await page.evaluate(() => voltarSemanaAtual()); e = await est(page);
      check(L + '"Voltar pra atual" com o campo em edição também', e.sem === A && e.vB === 90 && e.vA === 200, e);
      await irPool(page); await page.tap('#pool-vdist'); await page.fill('#pool-vdist', '210');
      await page.selectOption(SEL, String(C)); e = await est(page);
      check(L + 'digitou e escolheu na lista: gravado na atual', e.vA === 210 && e.pergunta, e);
      await toque(page, '#avisoTrocaSemana .sem-cancel'); e = await est(page);
      check(L + '…e desistir da troca não perde o valor', e.sem === A && e.campo === '210,00' && e.vA === 210, e);

      // Saldo Pool.
      await page.evaluate(() => setTab('saldo')); await page.waitForTimeout(700);
      check(L + 'Saldo Pool tem a barra', (await est(page)).sel === A);
      await page.fill('#sv-' + B, '10'); await page.fill('#sm-' + B, 'Vale');
      await toque(page, ANT); e = await est(page);
      const lido = () => page.evaluate(b => [document.getElementById('sv-' + b).value, document.getElementById('sm-' + b).value, getSaidasWD(getWD(b)).length], B);
      await toque(page, '#avisoTrocaSemana .sem-cancel');
      check(L + 'Saldo Pool: desistir da troca mantém o que estava digitado', JSON.stringify(await lido()) === '["10","Vale",0]', await lido());
      await toque(page, ANT); await toque(page, '#avisoTrocaSemana .sem-ok'); await page.waitForTimeout(900);
      const vis = await page.evaluate(b => { const r = document.getElementById('saldo-row-' + b).getBoundingClientRect(), c = document.getElementById('content').getBoundingClientRect(); return r.bottom > c.top && r.top < c.bottom; }, B);
      check(L + 'Saldo Pool: trocar leva até a semana, com o valor e o motivo no lugar e nada registrado', vis && JSON.stringify(await lido()) === '["10","Vale",0]', [vis, await lido()]);
      await foto(page, 'gorjeta-semana-saldo-' + largura);
      // Sincronização que chegou no meio da digitação: espera sair do campo e redesenha.
      await page.tap('#sm-' + B); await page.evaluate(() => _renderNoFundo());
      await toque(page, '#content .saldo-kpi-bar').catch(() => {}); await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(200);
      check(L + 'Saldo Pool: sincronizar no meio da digitação não apaga o valor nem o motivo', JSON.stringify(await lido()) === '["10","Vale",0]', await lido());
      await page.evaluate(b => confirmarSaida(b), B); await page.waitForTimeout(150);
      const reg = await page.evaluate(b => [getSaidasWD(getWD(b)).map(x => [x.valor, x.motivo]), document.getElementById('sv-' + b).value], B);
      await toque(page, PRO); await toque(page, ANT); await toque(page, '#avisoTrocaSemana .sem-ok');
      check(L + 'registrar a saída grava uma vez, limpa o campo e trocar de semana não repete', JSON.stringify(reg) === '[[[10,"Vale"]],""]' && JSON.stringify(await lido()) === '["","",1]', [reg, await lido()]);

      await page.evaluate(() => _renderNoFundo()); await page.waitForTimeout(1300);
      check(L + 'depois de sincronizar, a saída continua uma só, na semana dela', JSON.stringify(await lido()) === '["","",1]' && (srv.all[B].saidas || []).length === 1 && !(srv.all[A].saidas || []).length, [await lido(), srv.all[B].saidas, srv.all[A].saidas]);

      // Pontas do calendário e permissão.
      await page.evaluate(() => { setTab('pool'); setSemIdx(0, true); });
      check(L + 'na primeira semana o ‹ fica desligado', await page.locator(ANT).isDisabled() && !(await page.locator(PRO).isDisabled()));
      await page.evaluate(() => { voltarSemanaAtual(); abasPermitidas = ['pool']; setTab('pool'); });
      check(L + 'quem só tem o Pool liberado também troca de semana', (await est(page)).sel === A);
      check(L + 'sem erro na página', !erros.length, erros.join(' | '));
      await ctx.close();
    }
    for (const [nome, larg, menu] of [["gn_gj_menu = 'antigo'", 360, false], ['computador (1024 px)', 1024, true]]) {
      const { ctx, page, erros, srv } = await abrir(browser, larg, menu);
      const r = await page.evaluate(b => { const n = {}; ['semana', 'pool', 'saldo'].forEach(t => { setTab(t); n[t] = [document.querySelectorAll('#gjm-semana').length, document.querySelectorAll('.wnav').length]; });
        setTab('pool'); setSemIdx(b, true); return { n, sem: state.semIdx }; }, B);
      check(nome + ': igual a antes, seletor só no Caixa', JSON.stringify(r.n) === '{"semana":[0,1],"pool":[0,0],"saldo":[0,0]}' && r.sem === B, r);

      // Saída em digitação no Saldo Pool: a sincronização não apaga (pedido do dono, 23/12/2026).
      await page.evaluate(() => { voltarSemanaAtual(); setTab('saldo'); }); await page.waitForTimeout(700);
      const campos = () => page.evaluate(b => ['sv-', 'sm-', 'sob-'].map(p => document.getElementById(p + b).value).concat(getSaidasWD(getWD(b)).length), B);
      const digitar = async v => { await page.fill('#sv-' + B, v); await page.fill('#sm-' + B, 'Vale'); await page.fill('#sob-' + B, 'Recibo 7'); };
      const igual = (x, y) => JSON.stringify(x) === JSON.stringify(y);
      await digitar('10');
      await page.evaluate(() => _renderNoFundo()); await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(200);
      check(nome + ': sincronizar no meio da digitação não apaga valor, motivo nem obs.', igual(await campos(), ['10', 'Vale', 'Recibo 7', 0]), await campos());
      await page.evaluate(() => carregarDaNuvem(true)); await page.waitForTimeout(300);
      check(nome + ': recarga da nuvem com o campo já solto também não', igual(await campos(), ['10', 'Vale', 'Recibo 7', 0]), await campos());
      // Botão apertado com um redesenho esperando a pessoa sair do campo: um clique só tem que valer.
      const apertar = async () => {
        await page.focus('#sob-' + B); await page.waitForTimeout(150);
        await page.locator('#saldo-row-' + B + ' .btn-add-saida').scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
        await page.evaluate(() => _renderNoFundo());
        const q = await page.locator('#saldo-row-' + B + ' .btn-add-saida').boundingBox();
        await page.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await page.mouse.down(); await page.waitForTimeout(70); await page.mouse.up(); await page.waitForTimeout(250);
      };
      await page.fill('#sv-' + B, '999999'); await apertar();
      check(nome + ': saída acima do disponível é recusada e o digitado fica para corrigir', igual(await campos(), ['999999', 'Vale', 'Recibo 7', 0]), await campos());
      await page.fill('#sv-' + B, '10'); await apertar();
      const gravada = await page.evaluate(b => getSaidasWD(getWD(b)).map(x => [x.valor, x.motivo, x.obs]), B);
      check(nome + ': um clique registra a saída uma vez e limpa os campos', igual(gravada, [[10, 'Vale', 'Recibo 7']]) && igual(await campos(), ['', '', '', 1]), [gravada, await campos()]);
      await page.evaluate(() => _syncNow()); await page.evaluate(() => carregarDaNuvem(true)); await page.waitForTimeout(400);
      check(nome + ': depois de sincronizar continua uma saída só, aqui e no servidor', igual(await campos(), ['', '', '', 1]) && (srv.all[B].saidas || []).length === 1 && !(srv.all[A].saidas || []).length, [await campos(), srv.all[B].saidas]);
      await digitar('5'); await page.evaluate(() => { setTab('pool'); setTab('saldo'); });
      check(nome + ': sair da aba e voltar abre o formulário vazio, como antes', igual(await campos(), ['', '', '', 1]), await campos());
      await digitar('5'); await page.evaluate(() => { LOJA = 'LOJA B'; render(); });
      check(nome + ': o digitado de uma loja não aparece na outra', igual((await campos()).slice(0, 3), ['', '', '']), await campos());
      check(nome + ': sem erro', !erros.length, erros.join(' | '));
      await ctx.close();
    }
  } catch (err) { check('suíte rodou até o fim', false, String(err && err.stack || err).replace(/\s+/g, ' ')); }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
