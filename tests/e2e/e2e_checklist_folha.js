// Check-list — a informação abre POR CIMA, com voltar (public/gn-folha.js + gn-checklist-folha.js).
// Pedido do Tiago (26/12/2026), igual à Home, ao Painel, ao RH, à Manutenção e aos Pedidos. Cobra, no celular:
//  - dias do mês no Caixa, a ficha, a parte do Guia e o lançamento em Utensílios › Esperando abrem por
//    cima, com título e o mesmo conteúdo do computador (Utensílios: da tela 'antigo');
//  - ‹ ›, ✕, toque fora, Esc e o voltar do celular; a lista fica igual, fechada e no mesmo ponto;
//  - Utensílios: o que se digita no cartão não se perde com o redesenho; resolvido, a folha segue certa; o
//    lançamento incompleto continua aberto na lista;
//  - as janelas que já abriam por cima: o voltar fecha só elas; tela de trava NÃO fecha com o voltar;
//  - o computador e gn_ck_folha = 'antigo': no lugar, como antes.
// Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_CHK || C.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
const FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
const lim = s => s.replace(/\s+/g, ' ').trim();
const T = 'Utensílio / Louça';
const DIAS = Array.from({ length: 21 }, (_, i) => ({ loja: 'Pedreira', data_operacao: '2026-12-' + String(i + 1).padStart(2, '0'), dinheiro_caixa: 100 + i, despesas: [{ valor: 10 }], retiradas: [], entradas_manuais: [] }));

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const abrir = async o => {
    const ctx = await b.newContext({ viewport: { width: o.w, height: o.h || 740 }, isMobile: !!o.toque, hasTouch: !!o.toque, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-12-22T15:00:00-03:00');
    await ctx.addInitScript(a => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.removeItem('gn_cl_menu'); localStorage.removeItem('gn_ut_partes'); if (a) localStorage.setItem('gn_ck_folha', 'antigo'); else localStorage.removeItem('gn_ck_folha'); } catch (e) {} }, !!o.antigo);
    await ctx.route(/supabase\.co\//, async r => { const u = r.request().url(); if (/checklist_diario/.test(u) && /gte\.2026-12-01/.test(u)) { await new Promise(z => setTimeout(z, 60)); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DIAS) }); } r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message))); p.on('dialog', d => d.accept().catch(() => {}));
    await p.goto('about:blank');
    await p.goto('file://' + ARQ);
    await C.esperarApp(p, ['state', 'stateWeek', '_activeTab', '_pendenciasEssenciaisAtivas'], ['switchTab', 'initAllStates', '_chkMenuAtualizar', 'renderUtensilios']);
    await p.addStyleTag({ content: 'body>div[style*="position:fixed"]:not(#ck-folha):not(#bh-modal):not(#calc-carne-modal):not([id="manut-excluir-ov"]):not(#trava-teste),body>div[id^="gn-"]{display:none!important}' });
    await p.evaluate(T => {
      try { hideLogin(); } catch (e) {}
      LOJA = 'Pedreira'; usuarioLogado = { id: 1, nome: 'Gerente Teste', cargo: 'gerente', loja: 'PEDREIRA' };
      state.data = '2026-12-22'; state.semanaInicio = stateWeek.semanaInicio = '2026-12-21';
      _atualizarPendenciasEssenciais = async () => {}; _pendenciasEssenciaisAtivas = []; autoSave = () => {}; _debouncedSaveAll = () => {};
      initAllStates(); restoreUI(); try { aplicarPermissaoAbas(); } catch (e) {}
      const u = (id, qtd, d, x) => Object.assign({ id, tipo: T, situacao: 'Quebrou', qtd, descricao: d, status: 'Pendente', confirmado_loja: false, setor: 'Salão', motivo: 'Caiu no salão', saldo_aplicado: true, criado_em: '2026-12-21T12:00:00Z' }, x);
      window.__manut = [u(101, '3', 'Copo refrigerante'), u(102, '2', 'Taça da cocada', { saldo_aplicado: false }), u(103, '1', 'Prato executivo', { status: 'Resolvido' }), u(104, '', '')];
      window.__fichas = [{ num: 11, codigo: 'F11', aba: 'Baião Teste', nome: 'BAIÃO TESTE', tipo: 'cardapio', insumos: Array.from({ length: 16 }, (_, i) => ({ insumo: 'Insumo ' + (i + 1), qtd: .1, unidade: 'KG' })), cardapio: [{ item: 'Baião Teste', cat: 'PRATOS' }], obs: 'Servir quente' },
        { num: 12, codigo: 'F12', aba: 'Camarão Teste', nome: 'CAMARÃO TESTE', tipo: 'cardapio', insumos: [{ insumo: 'Camarão', qtd: .2, unidade: 'KG' }], cardapio: [], obs: '' }];
    }, T);
    const aba = async k => {
      await p.evaluate(k => { switchTab(k, document.querySelector('.tab-btn')); }, k); await p.waitForTimeout(250);
      await p.evaluate(k => { if (k === 'fichas') { _fichasCache = __fichas; renderFichasTab(''); } if (k === 'utensilios') { state.manutencao = JSON.parse(JSON.stringify(__manut)); state.utensiliosSaldo = {}; _utensQuebrasRows = []; renderUtensilios(); } _chkMenuAtualizar(); }, k);
      if (k === 'caixa') await p.waitForSelector('#tab-caixa [data-rf="mes"]'); await p.waitForTimeout(60);
    };
    const est = () => p.evaluate(() => {
      const f = document.getElementById('ck-folha'), on = !!f && f.classList.contains('on'), g = on && f.querySelector('.gav'), fl = on && f.querySelector('.fl').getBoundingClientRect(), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
      const topo = on && document.elementFromPoint(innerWidth / 2, fl.top + 30), pe = on && document.elementFromPoint(innerWidth / 2, innerHeight - 8), aba = document.getElementById('tab-' + _activeTab);
      return { on, tit: on ? t(f.querySelector('.tit b')) : '', sub: on ? t(f.querySelector('.tit small')) : '', corpo: on ? t(g) : '', filhos: on ? g.children.length : 0, top: on ? g.scrollTop : 0, lugares: document.querySelectorAll('.rf-lugar').length,
        cabe: !on || (fl.left >= -1 && fl.right <= innerWidth + 1 && fl.top >= 0 && fl.bottom <= innerHeight + 1 && g.scrollWidth <= g.clientWidth + 1), frente: !!(topo && f.contains(topo) && f.contains(pe)),
        setas: on ? [...f.querySelectorAll('.cab button')].map(x => getComputedStyle(x).visibility === 'hidden' || getComputedStyle(x).display === 'none' ? 'x' : x.disabled ? 'off' : 'on').join() : '',
        lista: [...aba.querySelectorAll('[data-rf]')].map(x => x.dataset.k).join(), abertos: [...aba.querySelectorAll('[data-rf] .rf-det')].filter(x => x.offsetHeight && x.parentNode.open !== false).length, y: Math.round(scrollY),
        dobrado: (ids => ids.length - new Set(ids).size)([...aba.querySelectorAll('[id]'), ...(f ? f.querySelectorAll('[id]') : [])].map(x => x.id)) };
    });
    const fechou = () => p.waitForFunction(() => { const f = document.getElementById('ck-folha'); return !f || !f.classList.contains('on'); }, null, { timeout: 3000 }).then(() => p.waitForTimeout(100)).then(() => true, () => false);
    return { ctx, p, erros, est, fechou, aba };
  };
  const voltar = p => p.goBack().catch(() => {});
  const CARTAO = (aba, k) => `#tab-${aba} [data-rf][data-k="${k}"]:not(.rf-lugar)`, CAB = c => `${CARTAO(c.aba, c.k)} > :is(.rf-cab,summary)`;
  const CASOS = [
    { nome: 'Caixa, dias do mês', aba: 'caixa', k: 'mes', tit: 'Dezembro/2026', sub: 'Caixa, dia a dia', setas: 'x,x,on', tem: /Ter 01\/12.*Seg 21\/12/ },
    { nome: 'Ficha', aba: 'fichas', k: '11', tit: /Baião Teste/i, sub: 'F11 · 16 itens', prox: /CAMARÃO TESTE/i, setas: 'off,on,on', tem: /Insumo 16.*Servir quente/ },
    { nome: 'Guia', aba: 'guia', k: 'gestao', tit: 'Gestão', sub: 'Guia do app', prox: 'Avaliações de supervisão', setas: 'on,on,on', tem: /CMV/ },
    { nome: 'Utensílios, lançamento', aba: 'utensilios', k: '101', tit: '3 × Copo refrigerante', sub: /Salão/, prox: '2 × Taça da cocada', setas: 'on,on,on', tem: /Copo refrigerante|copo/i }];
  const igual = (a, q) => q instanceof RegExp ? q.test(a) : a === q;

  // ── O conteúdo é o de sempre: computador; Utensílios no celular 'antigo' (no computador a tela é outra) ──
  const ref = {};
  let a = await abrir({ w: 1200, h: 900 });
  for (const c of CASOS.slice(0, 3)) { await a.aba(c.aba); await a.p.locator(CAB(c)).click(); if (c.k === 'mes') { await a.p.waitForSelector('#tab-caixa .aberto'); } const e = await a.est(); check('computador: ' + c.nome + ' abre no lugar', !e.on && e.abertos === 1, e); ref[c.k] = lim(await a.p.locator(CARTAO(c.aba, c.k) + ' > .rf-det').innerText()); }
  check('computador: sem erro', !a.erros.length, a.erros); await a.ctx.close();
  a = await abrir({ w: 412, toque: true, antigo: true });
  { const c = CASOS[3]; await a.aba(c.aba); await a.p.tap(CAB(c)); let e = await a.est(); check("'antigo': Utensílios abre no lugar", !e.on && e.abertos === 1, e); ref[c.k] = lim(await a.p.locator(CARTAO(c.aba, c.k) + ' > .rf-det').innerText());
    await a.p.tap(CAB(c)); check("'antigo': e fecha no lugar", !(await a.est()).abertos);
    await a.aba('fichas'); await a.p.tap(CAB(CASOS[1])); e = await a.est(); check("'antigo': ficha abre no lugar", !e.on && e.abertos === 1, e); }
  await a.ctx.close();

  const largura = async w => {
    const a = await abrir({ w, toque: true }), { p, est, fechou } = a, L = w + ' px: '; let e;
    for (const c of CASOS) {
      await a.aba(c.aba); const antes = await est();
      await p.locator(CAB(c)).evaluate(x => x.scrollIntoView({ block: 'center' })); const y0 = (await est()).y;
      await p.tap(CAB(c)); e = await est();
      check(L + c.nome + ': por cima, título, conteúdo e setas', e.on && e.cabe && e.frente && e.filhos === 1 && !e.dobrado && igual(e.tit, c.tit) && igual(e.sub, c.sub) && e.corpo === ref[c.k] && c.tem.test(e.corpo) && e.setas === c.setas, [e, ref[c.k]]);
      check(L + c.nome + ': atrás, a lista igual e fechada', e.lista === antes.lista && !e.abertos && e.lugares === 1, [antes, e]);
      if (FOTOS) await p.screenshot({ path: FOTOS + '/ck_' + c.aba + '_' + w + '.png' });
      if (c.prox) { await p.tap('#ck-folha [data-rhf="1"]'); e = await est(); check(L + c.nome + ': › vai para o vizinho', igual(e.tit, c.prox) && e.filhos === 1 && !e.abertos && !e.dobrado, e); }
      await voltar(p); check(L + c.nome + ': voltar fecha, no mesmo ponto', await fechou() && (e = await est()).lista === antes.lista && !e.abertos && !e.lugares && Math.abs(e.y - y0) < 2 && /gn-checklist/.test(p.url()), [e, y0]);
    }
    for (const [n, f] of [['toque fora', () => p.touchscreen.tap(w / 2, 20)], ['Esc', () => p.keyboard.press('Escape')], ['✕', () => p.tap('#ck-folha [data-rhf="x"]')]]) { await p.tap(CAB(CASOS[3])); const on = (await est()).on; await f(); check(L + n + ' fecha', on && await fechou()); }

    // Caixa: o mês que recarrega com a folha aberta não fecha nem pisca.
    await a.aba('caixa'); await p.tap(CAB(CASOS[0])); await p.evaluate(() => { document.querySelector('#ck-folha .gav').scrollTop = 120; window.__r = renderResumoMensalCaixa(); }); await p.waitForTimeout(20);
    e = await est(); check(L + 'mês recarregando: a folha segue na tela', e.on && /21\/12/.test(e.corpo), e); await p.evaluate(() => __r); await p.waitForTimeout(60);
    const e2 = await est(); check(L + 'mês recarregou: aberta, sem dobrar, na mesma rolagem', e2.on && e2.filhos === 1 && e2.lugares === 1 && e2.top === e.top && e2.corpo === e.corpo, [e.top, e2]); await voltar(p); await fechou();

    // Fichas: a busca continua valendo depois de fechar.
    await a.aba('fichas'); await p.locator('#fichas-busca').fill('camar'); await p.tap(CAB({ aba: 'fichas', k: '12' })); e = await est(); check(L + 'ficha achada pela busca: por cima, sem setas', e.on && /CAMARÃO/i.test(e.tit) && e.setas === 'x,x,on', e);
    await voltar(p); await fechou(); check(L + 'a busca continua como estava', (await est()).lista === '12' && await p.locator('#fichas-busca').inputValue() === 'camar');

    // Utensílios: incompleto fica aberto na lista; resolver dentro da folha.
    await a.aba('utensilios');
    check(L + 'incompleto já vem aberto na lista, fora da folha', await p.evaluate(() => { const x = document.querySelector('#utp-corpo [data-utp-item="104"]'); return !x.parentNode.hasAttribute('data-rf') && x.nextElementSibling.offsetHeight > 20; }));
    await p.tap(CAB(CASOS[3]));
    const digitou = await p.evaluate(() => { const g = document.querySelector('#ck-folha .gav'); let i = g.querySelector('input[type=text],input[type=number],textarea'); if (!i) { i = document.createElement('input'); i.type = 'text'; g.firstElementChild.lastElementChild.appendChild(i); } i.id = 'dig'; i.focus(); i.value = 'abc'; renderUtensilios(); const n = document.getElementById('dig'); return [n === i, n && n.value, document.activeElement === i]; });
    check(L + 'redesenho no meio da digitação não apaga o que se escreve', digitou.join() === 'true,abc,true', digitou);
    await p.evaluate(() => document.getElementById('dig').blur()); await p.waitForTimeout(60); e = await est(); check(L + 'saiu do campo: a folha se refaz e segue aberta', e.on && e.filhos === 1 && e.lugares === 1 && e.tit === CASOS[3].tit, e);
    await p.evaluate(() => { const m = state.manutencao.find(x => x.id === 101); m.status = 'Resolvido'; m.confirmado_loja = true; renderUtensilios(); }); await p.waitForTimeout(80);
    e = await est(); check(L + 'resolvido e confirmado: a folha fecha e o item sai da lista', !e.on && !e.lugares && !/101/.test(e.lista) && /102/.test(e.lista), e);

    // Janelas que já abriam por cima: o voltar fecha só elas.
    const J = [['relatório', () => openRelModal('geral'), () => document.getElementById('rel-modal').classList.contains('open')],
      ['banco de horas', () => { abrirModalBancoHoras('Ana Teste'); }, () => document.getElementById('bh-modal').style.display !== 'none'],
      ['calculadora das carnes', () => { document.getElementById('calc-carne-modal').style.display = 'flex'; }, () => document.getElementById('calc-carne-modal').style.display !== 'none'],
      ['tipo de visita', () => abrirSeletorTipoVisita(), () => document.getElementById('visita-tipo-modal').classList.contains('visible')],
      ['motivo da exclusão', () => { window.__m = 'espera'; _manutExcluirPerguntar({ descricao: 'x', status: 'Resolvido' }).then(v => { __m = v; }); }, () => !!document.getElementById('manut-excluir-ov')]];
    for (const [n, f, v] of J) { await p.waitForTimeout(60); await p.evaluate(f); await p.waitForTimeout(80); const ab = await p.evaluate(v); await voltar(p); await p.waitForTimeout(120); check(L + 'voltar fecha ' + n + ', não o app', ab && !(await p.evaluate(v)) && /gn-checklist/.test(p.url())); }
    check(L + 'motivo da exclusão: voltar é desistir', await p.evaluate(() => window.__m === null));
    // Fechada pelo botão dela, não sobra entrada.
    await p.evaluate(() => openRelModal('geral')); await p.waitForTimeout(80); await p.evaluate(() => closeRelModal()); await p.waitForTimeout(150);

    // Trocar de aba com a folha aberta.
    await a.aba('guia'); await p.tap(CAB(CASOS[2])); await a.aba('fichas'); await p.waitForTimeout(80); e = await est(); check(L + 'trocou de aba: nada fica por cima da tela nova', !e.on && e.lista === '11,12', e);
    // Trava não fecha com o voltar.
    await p.evaluate(() => { const d = document.createElement('div'); d.id = 'trava-teste'; d.style.cssText = 'position:fixed;inset:0;z-index:9500;background:#000'; document.body.appendChild(d); }); await p.waitForTimeout(80);
    check(L + 'tela de trava não vira janela que o voltar fecha', await p.evaluate(() => !(history.state && history.state.gnFolha))); await p.evaluate(() => document.getElementById('trava-teste').remove());
    await p.waitForTimeout(900); check(L + 'sem erro', !a.erros.length, a.erros); await voltar(p); check(L + 'nada sobra no histórico: mais um voltar sai', p.url() === 'about:blank', p.url()); await a.ctx.close();
  };
  await Promise.all([largura(320), largura(412)]);
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
