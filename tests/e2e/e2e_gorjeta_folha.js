// Gorjetas e Gorjetas Mestra — a informação abre POR CIMA, com voltar (gn-folha.js + gn-gorjeta-folha.js).
// Pedido do Tiago (26/12/2026), igual aos outros apps. Cobra, no celular:
//  - Gorjetas: pessoa (Equipe), semana (Saldo Pool) e Guia; Mestra: pessoa, loja (Frequência) e mês (Alertas)
//    abrem por cima, com título e o MESMO conteúdo de quando abriam no lugar ('antigo'); ‹ ›, ✕, fora, Esc, voltar;
//  - dinheiro: marcar o dia pela folha grava o mesmo que pela lista, e o líquido dela muda na hora;
//    registrar e excluir saída gravam uma vez, na semana certa; sincronizar não apaga o que se digita;
//  - o que já vem aberto (semana escolhida, mês atual) segue no lugar; o "Mais" e a pergunta da semana
//    fecham com o voltar; computador e gn_gj_folha = 'antigo' como antes.
// Loja, nomes e valores inventados. Semana atual = índice 46 (relógio em 27/11/2026).
const C = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || C.pub('gn-comissoes.html'), MES = process.env.ARQ_MESTRA || C.pub('gn-comissoes-mestra.html');
const SB_LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8'), FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 800))); c ? ok++ : falhou++; };
const lim = s => s.replace(/\s+/g, ' ').trim();
const P = d => Array(7).fill('PRESENTE').map((x, i) => d && d[i] ? d[i] : x);
const FUNCS = [['ANA', { 1: 'FOLGA' }], ['BRUNO', { 2: 'FOLGA' }], ['CARLA', { 0: 'FOLGA', 3: 'FALTA', 5: 'FALTA' }], ['DIEGO', { 1: 'AFASTAMENTO' }], ['ELISA', { 2: 'FOLGA' }], ...'FGHIJKLMN'.split('').map(l => [l + ' PESSOA', { 3: 'FOLGA' }])]
  .map(([nome, d], i) => ({ id: i, nome, dias: P(d), tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'NOITE', horario: '16:00-00:00', turnos: Array(7).fill(null) }));
const SEM = (b, dist, x) => ({ brutos: b, funcs: JSON.parse(JSON.stringify(FUNCS)), dist, vDist: 0, saldoSaida: 0, motivo: '', saidas: [], _lastEdit: 1795000000000, ...x });
const base = () => ({ 38: SEM([300, 300, 300, 300, 300, 300, 300], 'SIM'), 43: SEM([600, 500, 600, 700, 1200, 1900, 1500], 'NÃO'), 44: SEM([500, 500, 600, 700, 1200, 2000, 1500], 'NÃO'),
  45: SEM([800, 600, 700, 900, 1500, 2200, 1800], 'NÃO', { saldoSaida: 50, motivo: 'Vale', saidas: [{ valor: 50, motivo: 'Vale', obs: '', data: '20/11/2026' }] }), 46: SEM([700, 650, 800, 950, 0, 0, 0], 'NÃO') });
const CSS = `body>*:not(#app):not(#gj-folha):not(#gjm-menu):not(#gjm-veu):not(#avisoTrocaSemana):not(#toast){display:none!important}`;

async function abrir(b, o) {
  const srv = { all: base(), rev: 1, envios: 0 };
  const ctx = await b.newContext({ viewport: { width: o.w, height: o.h || 740 }, isMobile: !!o.toque, hasTouch: !!o.toque, timezoneId: 'America/Sao_Paulo' });
  await C.fixarRelogio(ctx, '2026-11-27T16:00:00-03:00');
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), u = decodeURIComponent(q.url()), json = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (/gn_comissoes\?/.test(u)) {
      if (q.method() === 'GET') { const l = (u.match(/loja=eq\.([^&]+)/) || [])[1]; return json(!l && /select=loja,rev/.test(u) ? ['RANCHO', 'BANGU', 'CAXIAS'].map(loja => ({ loja, rev: 1 })) : [{ loja: l || 'RANCHO', all_data: srv.all, rev: srv.rev }]); }
      srv.envios++; try { srv.all = JSON.parse(q.postData()).all_data; } catch (e) {} srv.rev++; return json([{ rev: srv.rev }]);
    }
    return json([]);
  });
  const p = await ctx.newPage(), erros = []; p.on('dialog', d => d.accept()); p.on('pageerror', e => erros.push(String(e.message)));
  await p.addInitScript(({ all, antigo, css, mestra }) => {
    try {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: mestra ? undefined : 1, nome: 'Renata', cargo: mestra ? 'mestre' : 'gerente', loja: mestra ? 'GERAL' : 'RANCHO', permissoes: { master: true, comissoes: mestra ? 'admin' : true }, ts: Date.now() }));
      if (!localStorage.getItem('gn_RANCHO_allData')) localStorage.setItem('gn_RANCHO_allData', JSON.stringify(all));
      localStorage.setItem('gn_RANCHO_usuario', '"Renata"'); localStorage.setItem('gn_mestra_usuario', '"Renata"'); localStorage.setItem('gn_aviso_guia_v1', '1');
      localStorage.setItem('gn_mestra_allDataPorLoja', JSON.stringify({ RANCHO: all, BANGU: all, CAXIAS: all }));
      ['gn_gj_menu', 'gn_gj_saldo', 'gn_gj_folha'].forEach(k => localStorage.removeItem(k)); if (antigo) localStorage.setItem('gn_gj_folha', 'antigo');
    } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); });
  }, { all: base(), antigo: !!o.antigo, css: CSS, mestra: !!o.mestra });
  await p.goto('about:blank'); await p.goto('file://' + (o.mestra ? MES : COM));
  await p.waitForFunction(m => { try { return document.getElementById('app').style.display !== 'none' && window.gnGorjetaFolha && (m ? !!allDataPorLoja.CAXIAS : LOJA === 'RANCHO' && !!state.allData['46']); } catch (e) { return false; } }, !!o.mestra, { timeout: 20000 });
  await p.waitForTimeout(400);
  if (o.mestra) await p.evaluate(() => { state.semIdx = 46; state.lojaAtiva = 'RANCHO'; });
  const est = () => p.evaluate(() => {
    const f = document.getElementById('gj-folha'), on = !!f && f.classList.contains('on'), g = on && f.querySelector('.gav'), fl = on && f.querySelector('.fl').getBoundingClientRect(), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '', ct = document.getElementById('content');
    const topo = on && document.elementFromPoint(innerWidth / 2, fl.top + 30), pe = on && document.elementFromPoint(innerWidth / 2, innerHeight - 8);
    return { on, tit: on ? t(f.querySelector('.tit b')) : '', sub: on ? t(f.querySelector('.tit small')) : '', corpo: on ? t(g) : '', filhos: on ? g.children.length : 0, top: on ? g.scrollTop : 0, lugares: document.querySelectorAll('.rf-lugar').length,
      cabe: !on || (fl.left >= -1 && fl.right <= innerWidth + 1 && fl.top >= 0 && fl.bottom <= innerHeight + 1 && g.scrollWidth <= g.clientWidth + 1), frente: !!(topo && f.contains(topo) && f.contains(pe)),
      setas: on ? [...f.querySelectorAll('.cab button')].map(x => getComputedStyle(x).visibility === 'hidden' || getComputedStyle(x).display === 'none' ? 'x' : x.disabled ? 'off' : 'on').join() : '',
      lista: [...ct.querySelectorAll('[data-rf]')].map(x => x.dataset.k).join(), abertos: [...ct.querySelectorAll('[data-rf] .rf-det')].filter(x => x.offsetHeight && x.parentNode.open !== false).length, y: Math.round(ct.scrollTop),
      dobrado: (ids => ids.length - new Set(ids).size)([...ct.querySelectorAll('[id]'), ...(f ? f.querySelectorAll('[id]') : [])].map(x => x.id)) };
  });
  const fechou = () => p.waitForFunction(() => { const f = document.getElementById('gj-folha'); return !f || !f.classList.contains('on'); }, null, { timeout: 3000 }).then(() => p.waitForTimeout(100)).then(() => true, () => false);
  const aba = async k => { await p.evaluate(k => setTab(k), k); await p.waitForTimeout(150); };
  return { ctx, p, erros, est, fechou, aba, srv };
}
const voltar = p => p.goBack().catch(() => {});
const CARTAO = k => `#content [data-rf][data-k="${k}"]:not(.rf-lugar)`, CAB = k => `${CARTAO(k)} > :is(.rf-cab,summary)`;
// Toca no cabeçalho fora do campo do nome (que na lista é de corrigir).
// Rola e mede de uma vez só: o app redesenha a lista depois de gravar, e entre duas medidas o cartão podia estar sendo trocado.
const tocar = async (p, k) => { await p.waitForSelector(CAB(k)); const r = await p.evaluate(s => { const x = document.querySelector(s); x.scrollIntoView({ block: 'center' }); const q = x.getBoundingClientRect(); return { x: q.right - 14, y: q.top + q.height / 2 }; }, CAB(k)); await p.touchscreen.tap(r.x, r.y); await p.waitForTimeout(80); };
const igual = (a, q) => q instanceof RegExp ? q.test(a) : a === q;
const LOJA = [
  { nome: 'pessoa', aba: 'funcs', k: '0', tit: 'ANA', sub: /^Líquido R\$/, prox: 'BRUNO', setas: 'off,on,on', no: 0 },
  { nome: 'semana do saldo', aba: 'saldo', k: '45', tit: /^S47 · /, sub: 'Conta da semana', prox: /^S46 · /, setas: 'on,on,on', no: 1 },
  { nome: 'Guia', aba: 'guia', k: null, tit: /^[^\d]/, sub: 'Guia do app', setas: 'off,on,on', no: 0 }];
const MESTRA = [
  { nome: 'pessoa', aba: 'loja', k: 'RANCHO_0', tit: 'ANA', sub: /^Líquido R\$/, prox: 'BRUNO', setas: 'off,on,on', no: 0 },
  { nome: 'loja da Frequência', aba: 'frequencia', k: 'fq_BANGU', tit: 'Bangu', sub: /^14 func · \d+ dias trab\. · 2F$/, prox: 'Caxias', setas: 'off,on,on', no: 0 },
  { nome: 'mês dos Alertas', aba: 'alertas', k: 'al_2026_9', tit: /^Setembro/, sub: /alertas?$/, setas: 'on,on,on', no: 1 }];

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const grupo = async (nome, mestra, casos) => {
    // Referência: no lugar, no celular 'antigo' (o Saldo Pool do computador é outra tela).
    let a = await abrir(b, { w: 412, toque: true, antigo: true, mestra }); const ref = {};
    const chaves = {};
    for (const c of casos) {
      await a.aba(c.aba); const l = (await a.est()).lista.split(','); if (!c.k) c.k = l[0]; if (c.aba === 'alertas') c.k = l[1]; chaves[c.aba] = l;
      const n0 = (await a.est()).abertos; await tocar(a.p, c.k); const e = await a.est();
      check(nome + " 'antigo': " + c.nome + ' abre no lugar', !e.on && n0 === c.no && e.abertos === c.no + 1, [n0, e]); ref[c.k] = lim(await a.p.locator(CARTAO(c.k) + ' > .rf-det').innerText());
      await tocar(a.p, c.k); check(nome + " 'antigo': " + c.nome + ' fecha no lugar', (await a.est()).abertos === c.no);
    }
    await a.ctx.close();
    a = await abrir(b, { w: 1200, h: 900, mestra }); await a.aba(casos[0].aba); await a.p.locator(CAB(casos[0].k)).click({ position: { x: 5, y: 5 } }); { const e = await a.est(); check(nome + ' computador: abre no lugar', !e.on && e.abertos === 1, e); } await a.ctx.close();

    const largura = async w => {
      const a = await abrir(b, { w, toque: true, mestra }), { p, est, fechou } = a, L = nome + ' ' + w + ' px: '; let e;
      for (const c of casos) {
        await a.aba(c.aba); await p.locator(CAB(c.k)).evaluate(x => x.scrollIntoView({ block: 'center' })); const antes = await est();
        await tocar(p, c.k); e = await est();
        check(L + c.nome + ': por cima, título e conteúdo', e.on && e.cabe && e.frente && e.filhos === 1 && !e.dobrado && igual(e.tit, c.tit) && igual(e.sub, c.sub) && e.corpo === ref[c.k] && e.corpo.length > 20 && (c.aba === 'alertas' || e.setas === c.setas), [e, ref[c.k]]);
        check(L + c.nome + ': atrás, a lista igual e fechada', e.lista === antes.lista && e.abertos === c.no && e.lugares === 1, [antes, e]);
        check(L + c.nome + ': nada corre para o lado', await p.evaluate(() => [...document.querySelectorAll('#gj-folha .rf-det')].every(x => x.scrollWidth <= x.clientWidth + 1)));
        if (FOTOS) await p.screenshot({ path: FOTOS + '/gj_' + (mestra ? 'm_' : '') + c.aba + '_' + w + '.png' });
        if (c.prox) { await p.tap('#gj-folha [data-rhf="1"]'); await p.waitForTimeout(60); e = await est(); check(L + c.nome + ': › vai para o vizinho', igual(e.tit, c.prox) && e.filhos === 1 && e.abertos === c.no && !e.dobrado, e); }
        await p.evaluate(() => render()); await p.waitForTimeout(60); const e2 = await est(); check(L + c.nome + ': sincronizou, continua aberta e igual', e2.on && e2.corpo === (await est()).corpo && e2.filhos === 1 && e2.lugares === 1 && !e2.dobrado, e2);
        await voltar(p); check(L + c.nome + ': voltar fecha, no mesmo ponto', await fechou() && (e = await est()).lista === antes.lista && e.abertos === c.no && !e.lugares && Math.abs(e.y - antes.y) < 2 && /gn-comissoes/.test(p.url()), [e, antes.y]);
      }
      await a.aba(casos[0].aba);
      for (const [n, f] of [['toque fora', () => p.touchscreen.tap(w / 2, 15)], ['Esc', () => p.keyboard.press('Escape')], ['✕', () => p.tap('#gj-folha [data-rhf="x"]')]]) { await tocar(p, casos[0].k); const on = (await est()).on; await f(); check(L + n + ' fecha', on && await fechou()); }
      if (!mestra) await dinheiro(a, L);
      else { await tocar(p, 'RANCHO_0'); await p.evaluate(() => setLoja('BANGU')); await p.waitForTimeout(100); e = await est(); check(L + 'trocou de loja: a folha fecha', !e.on && !e.lugares && /^BANGU_/.test(e.lista), e); }
      await p.waitForTimeout(900); check(L + 'sem erro', !a.erros.length, a.erros); await voltar(p); check(L + 'nada sobra no histórico: mais um voltar sai', p.url() === 'about:blank', p.url()); await a.ctx.close();
    };
    await Promise.all([largura(320), largura(412)]);
  };

  // O que se grava pela folha é o mesmo que pela lista.
  const dinheiro = async ({ p, est, fechou, aba, srv }, L) => {
    const enviado = f => p.waitForFunction(() => !syncPendente, null, { timeout: 12000 }).then(() => f(srv.all), () => 'não enviou');
    await aba('funcs'); await tocar(p, '1'); let e = await est(); const sub0 = e.sub;
    await p.locator('#gj-folha .dia-sel').nth(0).selectOption('FALTA'); await p.waitForTimeout(100); e = await est();
    const conta = await p.evaluate(() => { const wd = getWD(46), c = calcSemana(wd, getSaldoAntes(46)); return [wd.funcs[1].nome, wd.funcs[1].dias.join(), 'Líquido ' + fmtBRL(c.funcCalc[1].liquido), fmtBRL(c.funcCalc[1].liquido)]; });
    check(L + 'marcar falta pela folha: na pessoa certa, e o líquido dela muda na hora', e.on && conta[0] === 'BRUNO' && conta[1].startsWith('FALTA,PRESENTE,FOLGA') && e.sub === lim(conta[2]) && e.sub !== sub0 && e.corpo.includes(lim(conta[3])) && e.filhos === 1, [e.sub, sub0, conta]);
    const g = await enviado(x => [x[46].funcs[1].dias[0], x[46].funcs.filter((f, i) => FUNCS[i] && f.dias.join() !== FUNCS[i].dias.join()).length, x[45].funcs[1].dias[0]].join()); check(L + 'gravou só o dia dela, só nesta semana', g === 'FALTA,1,PRESENTE', g);
    await p.locator('#gj-folha .dia-sel').nth(0).selectOption('MEIO TURNO'); await p.waitForTimeout(100); check(L + 'meio turno: o turno aparece na folha', await p.locator('#gj-folha .turno-sel').count() === 1);
    await p.locator('#gj-folha .dia-sel').nth(0).selectOption('PRESENTE'); await p.waitForTimeout(100); check(L + 'voltou a presente: o líquido é o de antes', (await est()).sub === sub0, [(await est()).sub, sub0]); await voltar(p); await fechou();
    // Justificativa do afastamento: sincronizar no meio não apaga; fechar grava.
    await tocar(p, '3'); const j = p.locator('#gj-folha input[type=text]'); await j.tap(); await j.fill('INSS te'); await p.evaluate(() => _renderNoFundo()); await p.waitForTimeout(60);
    check(L + 'sincronizar no meio da digitação não apaga nem fecha', await j.inputValue() === 'INSS te' && (await est()).on && await p.evaluate(() => document.activeElement.tagName === 'INPUT')); await j.fill('INSS teste'); await voltar(p); await fechou();
    check(L + 'fechou com o campo aberto: ficou gravado', await p.evaluate(() => getWD(46).funcs[3].afastamento_just) === 'INSS teste');
    // Nome continua sendo corrigido na lista, sem abrir a folha.
    await p.locator('#fc-0 .fc-nome').tap(); check(L + 'tocar no nome é para corrigir, não abre', !(await est()).on); await p.evaluate(() => document.activeElement.blur());
    // Saída no Saldo Pool, numa semana passada.
    await aba('saldo'); await tocar(p, '45'); await p.tap('#gj-folha [data-gjs-form="45"]'); await p.waitForTimeout(60); await p.locator('#gj-folha #sv-45').fill('10,00'); await p.locator('#gj-folha #sm-45').fill('Teste');
    await p.evaluate(() => { document.activeElement.blur(); render(); }); await p.waitForTimeout(60); e = await est(); check(L + 'saída sendo digitada: sincronizar não apaga', e.on && await p.locator('#gj-folha #sv-45').inputValue() === '10,00' && await p.locator('#gj-folha #sm-45').inputValue() === 'Teste' && !e.dobrado, e);
    await p.tap('#gj-folha [data-gjs-registrar="45"]'); await p.waitForTimeout(120); e = await est(); check(L + 'registrou: a folha mostra a saída', e.on && /Teste.*R\$ 10,00/.test(e.corpo) && !(await p.locator('#gj-folha .saida-form').count()), e);
    const s = await enviado(x => JSON.stringify([44, 45, 46].map(k => x[k].saidas.map(y => y.valor)))); check(L + 'saída gravada uma vez, na semana certa', s === '[[],[50,10],[]]', s);
    await p.tap('#gj-folha [data-gjs-excluir="45:1"]'); await p.waitForTimeout(150); const s2 = await enviado(x => JSON.stringify([44, 45, 46].map(k => x[k].saidas.map(y => y.valor)))); check(L + 'excluir pela folha tira só ela', s2 === '[[],[50],[]]' && (await est()).on, s2); await voltar(p); await fechou();
    // Mais e pergunta da semana.
    await p.tap('#gjm-menu [data-gjm="mais"]'); await p.waitForTimeout(80); const m = () => p.evaluate(() => document.getElementById('gjm-veu').classList.contains('on')); const m1 = await m(); await voltar(p); await p.waitForTimeout(100); check(L + 'voltar fecha o Mais, não o app', m1 && !(await m()) && /gn-comissoes/.test(p.url()));
    for (const vez of ['1ª', '2ª']) { await p.evaluate(() => setSemIdx(45)); await p.waitForTimeout(100); const q = () => p.evaluate(() => { const x = document.getElementById('avisoTrocaSemana'); return !!x && x.style.display !== 'none'; }); const q1 = await q(); await voltar(p); await p.waitForTimeout(100);
      check(L + vez + ' vez: voltar na pergunta da semana é ficar na atual', q1 && !(await q()) && await p.evaluate(() => state.semIdx) === 46 && /gn-comissoes/.test(p.url())); }
  };
  await grupo('Gorjetas', false, LOJA); await grupo('Mestra', true, MESTRA);
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
