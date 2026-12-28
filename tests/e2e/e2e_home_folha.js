// Home da loja — a informação abre POR CIMA, com voltar (public/gn-home-folha.js).
// Pedido do Tiago (25/12/2026): os botões que abrem informação "igual fizemos no da home das lojas
// em números que abre a informação e tem a opção de voltar (…) em todos do app". Cobra, no celular:
//  - linhas de "Precisa de você hoje", "Em dia", Resultado do mês, Escala de hoje, Ocorrências da
//    semana passada e Datas especiais: abrem por cima, com o título certo e o conteúdo inteiro;
//  - ‹ › vão para o vizinho do mesmo bloco; ✕, toque fora, Esc e o voltar do celular fecham;
//  - ao fechar a Home está igual, na mesma ordem, no mesmo ponto;
//  - card redesenhado com a folha aberta não fecha nem duplica; resolvido, a folha avisa;
//  - digitar dentro da folha não perde o foco quando outro card carrega;
//  - a trava da ciência do mês leva o card mesmo com a folha aberta, e devolve;
//  - Fechamento da semana e Advertência/Suspensão/Demissão continuam no lugar;
//  - computador e gn_home_folha = 'antigo': tudo no lugar, como antes.
const CAMINHOS = require('../_env');
const path = require('path');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 600)); };

async function abrirHome(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.width, height: o.height }, isMobile: !!o.toque, hasTouch: !!o.toque, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-18T15:00:00');
  await ctx.addInitScript(a => { try { localStorage.setItem('gn_home_folha', a ? 'antigo' : 'sim'); if (!a) localStorage.removeItem('gn_home_aba'); } catch (e) {} }, !!o.antigo);
  // Travas de tela cheia do gerente de exemplo (não são o assunto daqui; a da ciência do mês é, e fica).
  await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#sem-lanc-trava,[id$="-bloqueio-overlay"],[id^="gn-"][id$="-bloqueio"]{display:none!important}'; document.head.appendChild(st); }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'session', 'masterLoja'], ['showHome', '_homeOrganizar', '_homeMenuIr', '_renderOcorrenciasBody', '_renderDatasEspeciaisHome']); break; }
    catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  await page.evaluate(async () => {
    session = { id: 7, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true, checklist: true, pedidos: true }, ts: Date.now() }; masterLoja = null;
    // Os cards são de exemplo: a leitura de verdade (vazia) terminava depois e os apagava.
    Object.keys(window).filter(k => /^_render.*Home$/.test(k) && typeof window[k] === 'function' && k !== '_renderDatasEspeciaisHome').forEach(k => { window[k] = async () => {}; });
    try { showHome(session); } catch (e) {}
    await new Promise(r => setTimeout(r, 700));
    ['gate-obrigatorio', 'gate-ciente-mes'].forEach(id => { const g = document.getElementById(id); if (g) g.style.display = 'none'; });
    const $ = id => document.getElementById(id), cx = (t, n) => `<div style="background:var(--s2);border:1px solid var(--b1);border-radius:18px;padding:14px 16px;margin:0 14px 14px"><b>${t}</b>${Array.from({ length: n }, (_, i) => `<div style="padding:9px 0;border-top:1px solid rgba(0,0,0,.06)">${t} linha ${i + 1}</div>`).join('')}</div>`;
    HOME_ORG_IDS.forEach(id => { $(id).innerHTML = ''; _homeMarcar($(id), '', {}); });
    const acao = (id, titulo, resumo, n, extra) => { $(id).innerHTML = cx(titulo, n) + (extra || ''); _homeMarcar($(id), 'acao', { icone: '📌', titulo, resumo, n }); };
    window.__acao = acao;
    acao('pra-hoje-card', 'Pra fazer hoje', 'Caixa de ontem · Escala da semana', 3);
    acao('validades-home-card', 'Validades', 'Queijo coalho vence amanhã', 20);
    acao('carnes-docs-home-card', 'Documentos & Carnes', 'Falta 1 documento', 2, '<input id="campo-teste" style="margin:0 14px">');
    $('xml-mes-home-card').innerHTML = cx('XML do mês', 1); _homeMarcar($('xml-mes-home-card'), 'ok', { titulo: 'XML do mês' });
    $('estoque-minimo-home-card').innerHTML = cx('Estoque mínimo', 1); _homeMarcar($('estoque-minimo-home-card'), 'ok', { titulo: 'Estoque mínimo' });
    const det = (tit, sub, corpo) => `<details style="margin:0 14px 14px;border:1px solid var(--b1);border-radius:14px"><summary style="list-style:none;padding:12px 16px;display:flex;justify-content:space-between"><div><div>${tit}</div><div>${sub}</div></div><div><span>✓ 12</span><span>🏖 3</span></div></summary>${corpo}</details>`;
    $('escala-dia-home-card').innerHTML = '<div>' + det('📅 Escala de Hoje', 'Sexta, 18/12', cx('Salão', 14)) + '</div>';
    $('mes-anterior-home-card').innerHTML = det('<span class="mes-ant-tit" data-tit="Resultado de novembro">Resultado do mês de novembro</span>', 'Venda R$ 100,0 mil', cx('Mini DRE', 12) + '<input id="ciencia-teste">');
    _ocorrenciasHomeAberto = false; _datasEspHomeAberto = false;
    _ocorrenciasHomeData = { de: new Date(2026, 11, 7), ate: new Date(2026, 11, 13), pessoas: ['A', 'B', 'C'].map((p, i) => ({ nome: 'Pessoa ' + p, grave: i, tipos: [{ ico: '🚫', label: 'Falta', n: 1 }], efeito: { txt: 'Recebeu metade', cor: '#b45309', bg: 'rgba(180,83,9,.1)' } })) };
    _renderOcorrenciasBody();
    _renderDatasEspeciaisHome(true, session, false);
    _homeOrganizar();
  });
  await page.waitForTimeout(250);
  const ir = aba => page.evaluate(a => { if (document.getElementById('hb-menu') && document.body.classList.contains('hb-on')) _homeMenuIr(a); }, aba);
  const est = () => page.evaluate(() => {
    const f = document.getElementById('home-folha'), on = !!f && f.classList.contains('on') && f.getClientRects().length > 0, g = f && f.querySelector('.gav'), fl = f && f.querySelector('.fl').getBoundingClientRect();
    const txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : '';
    const topo = on ? document.elementFromPoint(innerWidth / 2, fl.top + 30) : null;
    return { on, tit: on ? txt(f.querySelector('.tit b')) : '', sub: on ? txt(f.querySelector('.tit small')) : '', corpo: on ? g.innerText.replace(/\s+/g, ' ').trim() : '', filhos: g ? g.children.length : 0, top: g ? g.scrollTop : 0,
      cabe: !on || (fl.left >= -1 && fl.right <= innerWidth + 1 && fl.top >= 0 && fl.bottom <= innerHeight + 1 && g.scrollWidth <= g.clientWidth + 1), frente: !!(topo && f.contains(topo)),
      setas: on ? [...f.querySelectorAll('.hf-cab button')].map(b => getComputedStyle(b).visibility === 'hidden' || getComputedStyle(b).display === 'none' ? 'x' : b.disabled ? 'off' : 'on').join() : '',
      lugares: document.querySelectorAll('.hf-lugar').length, y: scrollY,
      noLugar: [...document.querySelectorAll('.home-acao-gaveta')].filter(x => x.style.display !== 'none').length + document.querySelectorAll('#home-sec-equipe details[open],#home-sec-fech details[open]').length + (_ocorrenciasHomeAberto && !on ? 1 : 0) + (_datasEspHomeAberto && !on ? 1 : 0),
      ordem: ['#home-sec-fech', '#home-sec-equipe'].map(s => [...document.querySelectorAll(s + ' .home-grupo-corpo > [id]')].filter(e => e.innerHTML.trim()).map(e => e.id).join()).join('|') + '|' + [...document.querySelectorAll('[data-home-item]')].map(i => i.getAttribute('data-home-item') + ':' + ((i.querySelector('.home-acao-gaveta').firstElementChild || {}).id || '-')).join() + '|' + [...document.querySelectorAll('.home-ok-gaveta > [id]')].map(e => e.id).join() };
  });
  const fechou = () => page.waitForFunction(() => { const f = document.getElementById('home-folha'); return !f || !f.classList.contains('on'); }, null, { timeout: 3000 }).then(() => true, () => false);
  return { ctx, page, erros, ir, est, fechou };
}

const CASOS = [
  { nome: 'Pra fazer hoje', aba: 'hoje', alvo: '[data-home-item="pra-hoje-card"] .home-acao-row > div', tit: 'Pra fazer hoje', sub: /Caixa de ontem/, corpo: /linha 3/, prox: 'Validades', setas: 'off,on,on' },
  { nome: 'Validades', aba: 'hoje', alvo: '[data-home-item="validades-home-card"] .home-acao-row > div', tit: 'Validades', sub: /Queijo/, corpo: /linha 20/, prox: 'Documentos & Carnes', setas: 'on,on,on' },
  { nome: 'Em dia', aba: 'hoje', alvo: '.home-ok-linha', tit: 'Em dia', sub: /^XML do mês · Estoque mínimo$/, corpo: /XML do mês.*Estoque mínimo/, prox: null, setas: 'x,x,on' },
  { nome: 'Resultado do mês', aba: 'numeros', alvo: '#mes-anterior-home-card summary', tit: 'Resultado de novembro', sub: /^$/, corpo: /Mini DRE linha 12/, prox: null, setas: 'x,x,on' },
  { nome: 'Escala de hoje', aba: 'equipe', alvo: '#escala-dia-home-card summary', tit: 'Escala de hoje', sub: /18\/12 · ✓ 12 · 🏖 3/, corpo: /^Salão.*linha 14/, prox: 'Ocorrências da semana passada', setas: 'off,on,on' },
  { nome: 'Ocorrências da semana', aba: 'equipe', alvo: '#ocorrencias-semana-home-card > div', tit: 'Ocorrências da semana passada', sub: /07\/12 a 13\/12/, corpo: /Pessoa A.*Pessoa C.*Como o app Gorjetas/, prox: 'Próximas datas especiais', setas: 'on,on,on' },
  { nome: 'Datas especiais', aba: 'equipe', alvo: '#datas-especiais-home-card .datas-esp-mais', tit: 'Próximas datas especiais', sub: /^3 datas$/, corpo: /Véspera de Natal.*Natal.*Réveillon/i, prox: null, setas: 'on,off,on' },
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const tela of [{ nome: '390', width: 390, height: 844, toque: true }, { nome: '320', width: 320, height: 600, toque: true }]) {
    const { ctx, page, erros, ir, est, fechou } = await abrirHome(browser, tela);
    for (const c of CASOS) {
      const T = tela.nome + ' ' + c.nome + ': ';
      await ir(c.aba); await page.locator(c.alvo).first().evaluate(x => x.scrollIntoView({ block: 'center' })); await page.waitForTimeout(60);   // no meio: atrás do menu, o próprio toque rolaria a página
      const e0 = await est();
      await page.locator(c.alvo).first().tap(); await page.waitForTimeout(80);
      let e = await est();
      check(T + 'abre por cima, na tela e na frente, sem abrir no lugar', e.on && e.cabe && e.frente && e.filhos === 1 && !e.noLugar, e);
      check(T + 'título, resumo e conteúdo certos', e.tit === c.tit && c.sub.test(e.sub) && c.corpo.test(e.corpo), [e.tit, e.sub, e.corpo.slice(0, 300)]);
      check(T + 'setas', e.setas === c.setas, e.setas);
      if (FOTOS && tela.width === 390) { await page.waitForTimeout(200); await page.screenshot({ path: path.join(FOTOS, 'H-' + c.nome.replace(/\W/g, '') + '.png') }); }
      const y = await page.evaluate(async () => { const g = document.querySelector('#home-folha .gav'); g.scrollTop = 40; const a = g.scrollTop; _homeOrganizar(); await new Promise(r => setTimeout(r, 30)); _homeOrganizar(); return [a, g.scrollTop]; });
      e = await est();
      check(T + 'a Home se rearruma e a folha fica igual', e.on && e.filhos === 1 && y[0] === y[1] && c.corpo.test(e.corpo), [y, e.filhos]);
      if (c.prox) { await page.locator('#home-folha [aria-label="Próximo"]').tap(); await page.waitForTimeout(50); e = await est(); check(T + '› vai para ' + c.prox, e.tit === c.prox && e.filhos === 1 && e.top === 0 && e.lugares <= 1 && !e.noLugar, [e.tit, e.filhos, e.top, e.lugares]); }
      await page.goBack().catch(() => {}); const f = await fechou(); await page.waitForTimeout(230); e = await est();
      check(T + 'voltar do celular fecha: tudo no lugar, fechado, no mesmo ponto', f && !e.lugares && !e.noLugar && e.ordem === e0.ordem && Math.abs(e.y - e0.y) <= 2, { antes: e0.ordem, agora: e.ordem, y: [e0.y, e.y], no: e.noLugar });
    }
    // Outros jeitos de fechar.
    await ir('hoje'); const V = '[data-home-item="validades-home-card"] .home-acao-row > div';
    await page.locator(V).tap(); await page.locator('#home-folha [aria-label="Fechar"]').tap(); check(tela.nome + ' ✕ fecha', await fechou()); await page.waitForTimeout(200);
    await page.locator(V).tap(); await page.touchscreen.tap(30, 20); check(tela.nome + ' toque fora fecha', await fechou()); await page.waitForTimeout(200);
    await page.locator(V).tap(); await page.keyboard.press('Escape'); check(tela.nome + ' Esc fecha', await fechou()); await page.waitForTimeout(200);

    // Digitar dentro da folha: outro card que termina de carregar não tira o foco nem o texto.
    await page.locator('[data-home-item="carnes-docs-home-card"] .home-acao-row > div').tap();
    await page.locator('#campo-teste').tap(); await page.keyboard.type('12');
    await page.evaluate(async () => { document.getElementById('visita-supervisao-home-card').innerHTML = '<div>visita</div>'; __acao('avarias-semana-home-card', 'Avarias', 'x', 1); await new Promise(r => setTimeout(r, 60)); });
    await page.keyboard.type('3');
    let r = await page.evaluate(() => [document.activeElement.id, document.getElementById('campo-teste').value]);
    check(tela.nome + ' digitar na folha não perde foco nem texto', r[0] === 'campo-teste' && r[1] === '123', r);
    // Redesenhado, e depois resolvido, com a folha aberta.
    await page.evaluate(async () => { document.getElementById('carnes-docs-home-card').innerHTML = '<div>versão nova</div>'; _homeOrganizar(); });
    let e = await est(); check(tela.nome + ' card redesenhado continua na folha', e.on && e.corpo === 'versão nova', e.corpo);
    await page.evaluate(() => { const c = document.getElementById('carnes-docs-home-card'); c.innerHTML = ''; _homeMarcar(c, '', {}); });
    await page.waitForFunction(() => /Não há mais nada/.test(document.querySelector('#home-folha .gav').textContent), null, { timeout: 7000 }).catch(() => {});
    e = await est(); check(tela.nome + ' resolvido com a folha aberta: avisa e a linha sai da lista', e.on && /Não há mais nada/.test(e.corpo) && !e.ordem.includes('carnes-docs-home-card:'), e);
    await page.goBack().catch(() => {}); check(tela.nome + ' … e o voltar fecha', await fechou()); await page.waitForTimeout(200);

    // A trava da ciência do mês leva o card com a folha aberta; liberada, ele volta ao grupo.
    await ir('numeros'); await page.locator('#mes-anterior-home-card summary').tap(); await page.waitForTimeout(60);
    r = await page.evaluate(async () => { const g = document.getElementById('gate-ciente-mes'); if (g) g.remove(); _cienteTravaAtiva = false; _cienteTravaOrigem = null; _cienteTravar('2026-11'); await new Promise(x => setTimeout(x, 300));
      const c = document.getElementById('mes-anterior-home-card'), f = document.getElementById('home-folha'); return { naTrava: !!c.closest('#gate-ciente-mes'), aberto: c.querySelector('details').open, folha: f.classList.contains('on'), lugares: document.querySelectorAll('.hf-lugar').length }; });
    check(tela.nome + ' a trava da ciência leva o card e a folha fecha', r.naTrava && r.aberto && !r.folha && !r.lugares, r);
    r = await page.evaluate(async () => { _cienteTravaLiberar(); _homeOrganizar(); await new Promise(x => setTimeout(x, 60)); return !!document.querySelector('#home-sec-fech .home-grupo-corpo > #mes-anterior-home-card'); });
    check(tela.nome + ' liberada, o card volta para Fechamentos', r);
    check(tela.nome + ' nenhum erro de JavaScript', !erros.length, erros);
    await ctx.close();
  }
  // Computador e 'antigo': tudo no lugar, como antes.
  for (const o of [{ nome: 'computador', width: 1280, height: 900 }, { nome: "'antigo'", width: 390, height: 844, toque: true, antigo: true }]) {
    const { ctx, page, erros, ir, est } = await abrirHome(browser, o), ruim = [];
    for (const c of CASOS) {
      await ir(c.aba); await page.locator(c.alvo).first().click(); await page.waitForTimeout(60); const a = await est();
      const vis = await page.evaluate(t => document.body.innerText.includes(t), { 'Pra fazer hoje': 'Pra fazer hoje linha 3', 'Validades': 'Validades linha 20', 'Em dia': 'XML do mês linha 1', 'Resultado do mês': 'Mini DRE linha 12', 'Escala de hoje': 'Salão linha 14', 'Ocorrências da semana': 'Pessoa C', 'Datas especiais': 'Antecipe escala' }[c.nome]);
      await page.locator(c.alvo).first().click(); await page.waitForTimeout(60); const b = await est();
      if (a.on || !vis || b.noLugar) ruim.push([c.nome, a.on, vis, b.noLugar]);
    }
    check(o.nome + ': os 7 abrem e fecham no lugar, como antes', !ruim.length && !erros.length, [ruim, erros]);
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
