// Pedidos e Lojas no celular: o alto do Pedido em linhas que abrem (gn-topo-linhas.js, 01/01/2027).
// Pedido do Tiago: "Vamos fazer todos", lista de melhorias. Cobra:
//  - o primeiro produto sobe (Pedidos: menos da metade da altura; Lojas: dentro da primeira tela), em todos os pedidos da semana;
//  - cada cartão vira uma linha com o dado certo, na MESMA ordem (venda e feriados continuam no alto), e abre inteiro com um toque,
//    que continua aberto quando a tela se redesenha; cartão de aviso de semana passada não encolhe;
//  - Salvar e Confirmar à vista; "⋯ Mais" mostra os outros, os MESMOS botões; filtro ligado nunca fica escondido;
//  - nada passa da borda em 320, 360 e 412 px; 'antigo' e computador como antes; nada é gravado.
// Contraprova: contra a versão anterior (ARQ_PEDIDOS=...) falha: não existe _topoLinhas. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { busca } = require('../fixtures/pedidos_dados');
const PED = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html'), LOJ = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html'), FOTOS = process.env.GN_FOTOS;
const SB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 700)); };
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(arq, w, modo) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: FOTOS ? 2 : 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: w < 768 }), escritas = [], erros = [];
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
    await ctx.addInitScript(([m, l]) => { try { const s = (k, v) => localStorage.setItem(k, v); s('gn_pd_menu', 'novo'); s('gn_lj_menu', 'novo'); s('gn_topo_linhas', m); s('gn_aviso_guia_v1', '1'); s('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo: l ? 'gerente' : 'mestre', loja: l ? 'PEDREIRA' : 'GERAL', permissoes: l ? {} : { master: true, pedidos: true }, ts: Date.now() })); } catch (e) {}
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#loginOverlay,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-vendahist-faixa{display:none!important}*{transition:none!important;animation:none!important}'; document.head.appendChild(s); }); }, [modo || 'novo', arq === LOJ]);
    await ctx.route(u => !/^file:/.test(u.href), r => /jsdelivr.*supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }) : r.abort());
    await ctx.route('**/rest/v1/**', r => { const q = r.request(), u = decodeURIComponent(q.url()); if (q.method() !== 'GET' && !/\/rpc\//.test(u)) escritas.push(q.method() + ' ' + u); const d = arq === PED ? busca(u) : []; return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(d === undefined ? [] : d) }); });
    const page = await ctx.newPage(); page.setDefaultTimeout(7000); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => d.dismiss()); await page.goto('file://' + arq);
    if (arq === PED) { await page.waitForFunction(() => { try { return document.getElementById('app').classList.contains('ativo') && S.catalogo.length > 0 && !!document.querySelector('#content .pedido-bar'); } catch (e) { return false; } }, null, { timeout: 20000 }); await page.waitForTimeout(400);
      await page.evaluate(() => { sessionStorage.setItem('gn_pedidos_dias_entrega_adiado', '1'); const m = document.getElementById('modal-bg'); if (m) m.classList.remove('ativo'); S.todosModo = false; S.lojaAtiva = 'bangu'; renderContent(); }); await page.waitForTimeout(300);
    } else { await page.waitForFunction(() => { try { return typeof render === 'function' && typeof provisoesEntrega !== 'undefined' && !!window._ljMenuAtualizar; } catch (e) { return false; } }, null, { timeout: 15000 });
      await page.evaluate(() => { usuarioAtual = { nome: 'Teste', cargo: 'gerente', loja: 'PEDREIRA', id: 1, validado: true }; loja = 'PEDREIRA'; lojaForcada = 'PEDREIRA'; sbRequest = async () => []; autoSave = () => {}; const k = lojaKey(); estIniAll[k] = {}; minAll[loja] = {}; vendasAll = {}; contAll = {}; pedidoAll = { [k]: {} }; entradasAll = { [k]: [] }; transferAll = { [k]: [] }; const lo = document.getElementById('loginOverlay'); if (lo) lo.remove(); tab = 'home'; carregarPermissaoAbas(); render(); goTab('pedido'); scrollTo(0, 0); }); await page.waitForTimeout(300); }
    return { ctx, page, escritas, erros };
  }
  const aba = async (p, t) => { await p.evaluate(async t => { const r = setTab(t); if (r && r.then) await r; scrollTo(0, 0); }, t); await p.waitForTimeout(200); };
  const alto = p => p.evaluate(() => Math.round((document.getElementById('grupos-lista') || document.body).getBoundingClientRect().top + scrollY));
  const linhas = p => p.evaluate(() => [...document.querySelectorAll('#content .tl-b')].map(b => b.querySelector('b').textContent + ' | ' + ((b.querySelector('span') || {}).textContent || '')));

  const V = await abrir(PED, 390, 'antigo');
  if (!(await V.page.evaluate(() => !!window._topoLinhas))) { check('o alto em linhas existe neste arquivo', false); console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(1); }
  const N = await abrir(PED, 390), p = N.page; if (FOTOS) await p.screenshot({ path: FOTOS + '/tl-pedido.png', fullPage: true });
  const medidas = {}; for (const t of ['pedido', 'edu', 'oseas', 'matheus', 'hortifruti']) { await aba(V.page, t); await aba(p, t); medidas[t] = [await alto(V.page), await alto(p)]; if (FOTOS && t !== 'pedido') await p.screenshot({ path: FOTOS + '/tl-' + t + '.png' }); }
  check('o primeiro produto sobe em todos os pedidos', Object.values(medidas).every(([a, b]) => b <= a) && medidas.pedido[1] < medidas.pedido[0] * .62, medidas); console.log('      ' + JSON.stringify(medidas));
  check("'antigo' fica como antes", await V.page.evaluate(() => !document.querySelector('.tl-b,.tl-mais') && !document.body.classList.contains('tl-on')));
  await aba(p, 'pedido'); const l = await linhas(p), ant = await (async () => { await aba(V.page, 'pedido'); return V.page.evaluate(() => [...document.querySelectorAll('#content > div:not([id]):not([class])')].map(e => e.textContent.replace(/\s+/g, ' ').trim())); })();
  check('feriado mais perto e total da venda na linha, no alto e na ordem de sempre', /^📅 Réveillon 31\/12 · Qui \| Amanhã · \+2/.test(l[0]) && /^📊 Venda/.test(l.find(x => /Venda/.test(x))) && l.find(x => /Venda/.test(x)).includes((ant.find(x => /^📊/.test(x)).match(/Total: (R\$ ?[\d.,]+)/) || [])[1]), l);
  check('quantas lojas finalizaram', l.some(x => /^📦 Pedido da semana de 28\/12 \| 1 de 3 finalizaram/.test(x)), l); check('a linha tem 44 px ou mais', await p.evaluate(() => [...document.querySelectorAll('.tl-b,.tl-mais')].every(b => b.getBoundingClientRect().height >= 44)));
  await p.locator('.tl-b', { hasText: 'Venda da semana' }).tap(); await p.evaluate(() => renderPedido()); check('um toque abre o cartão inteiro, e ele segue aberto quando a tela se redesenha', await p.evaluate(() => { const b = [...document.querySelectorAll('.tl-b')].find(x => /Venda/.test(x.textContent)); return b.getAttribute('aria-expanded') === 'true' && b.nextElementSibling.offsetHeight > 100 && /Rodízio/.test(b.nextElementSibling.textContent); }));
  const bt = pg => pg.evaluate(() => [...document.querySelectorAll('.pedido-acoes button:not(.tl-mais)')].map(b => b.getAttribute('onclick')).join('|'));
  const vis = pg => pg.evaluate(() => [...document.querySelectorAll('.pedido-acoes button')].filter(b => b.offsetParent).map(b => b.textContent.trim()));
  check('à vista: Salvar, Confirmar e Mais', (v => v.length === 3 && /Salvar/.test(v[0]) && /Confirmar/.test(v[1]) && /Mais/.test(v[2]))(await vis(p)), await vis(p));
  await p.tap('.tl-mais'); check('Mais mostra os mesmos botões de antes', (await bt(p)) === (await bt(V.page)) && (await vis(p)).length === (await vis(V.page)).length + 1, [await vis(p), await vis(V.page)]);
  await p.evaluate(() => { const o = window._avisoFornSemConfirmarHtml; window._avisoFornSemConfirmarHtml = () => '<div class="aviso-pend-forn-ant"><b>⚠ Semana passada (21/12) ficou sem confirmar:</b><div>• X</div></div>' + o(); renderPedido(); }); check('aviso de semana passada sem confirmar fica inteiro', await p.evaluate(() => { const e = document.querySelector('.aviso-pend-forn-ant'); return e.offsetHeight > 20 && !e.classList.contains('tl-c'); }));
  check('Pedidos: nada gravado e nenhum erro', !N.escritas.length && !N.erros.length, [N.escritas, N.erros]); await N.ctx.close(); await V.ctx.close();

  const LV = await abrir(LOJ, 390, 'antigo'), LN = await abrir(LOJ, 390), q = LN.page; if (FOTOS) await q.screenshot({ path: FOTOS + '/tl-lojas.png' });
  const contar = pg => pg.evaluate(() => { const e = [...document.querySelectorAll('button')].find(b => /Urgência/.test(b.textContent) && b.offsetParent); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; });
  const c0 = await contar(LV.page), c1 = await contar(q); check(`Lojas: a faixa de Urgência e a lista sobem (${c0} → ${c1} px)`, c0 - c1 >= 70, [c0, c1]);
  const cab = pg => pg.evaluate(() => { const s = [...document.querySelectorAll('.sec-label')].find(e => /Pedido de Reposição/.test(e.textContent)).parentNode.parentNode.lastElementChild; return [...s.querySelectorAll('button:not(.tl-mais)')].map(b => [b.textContent.trim(), !!b.offsetParent]); });
  const b0 = await cab(LV.page), b1 = await cab(q); check('Lojas: os botões são os mesmos, guardados no Mais', b0.map(x => x[0]).join() === b1.map(x => x[0]).join() && b1.filter(x => x[1]).length <= 1, [b0, b1]);
  await q.tap('.tl-mais'); check('Lojas: Mais mostra todos', (await cab(q)).every(x => x[1])); await q.locator('button', { hasText: 'Vazios' }).tap(); await q.waitForTimeout(150); await q.tap('.tl-mais'); check('Lojas: o filtro ligado continua à vista com o Mais fechado', (await cab(q)).filter(x => x[1]).some(x => /Vazios/.test(x[0])), await cab(q));
  await q.locator('.tl-b').tap(); check('Lojas: o aviso de correção abre inteiro', await q.evaluate(() => /pode duplicar o ajuste/.test(document.querySelector('.tl-c').textContent) && document.querySelector('.tl-c').offsetHeight > 30)); check('Lojas: nenhum erro', !LN.erros.length, LN.erros); await LV.ctx.close(); await LN.ctx.close();

  await Promise.all([320, 360, 412].map(async w => { for (const arq of [PED, LOJ]) { const r = await abrir(arq, w), fora = []; for (const t of arq === PED ? ['pedido', 'edu', 'hortifruti', 'urgente'] : ['x']) { if (arq === PED) await aba(r.page, t); await r.page.evaluate(() => { document.querySelectorAll('.tl-b').forEach(b => b.click()); const m = document.querySelector('.tl-mais'); if (m && m.getAttribute('aria-expanded') !== 'true') m.click(); });
      fora.push(...await r.page.evaluate(t => [...document.querySelectorAll('.tl-b,.tl-b *,.tl-c,.tl-ac button')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.height && q.right > innerWidth + 1; }).map(e => t + ' ' + e.className + ' ' + e.textContent.slice(0, 30)).slice(0, 4), t)); }
    check(w + ' px, ' + (arq === PED ? 'Pedidos' : 'Lojas') + ': nada passa da borda', !fora.length, fora); await r.ctx.close(); } }));
  const C = await abrir(PED, 1000); check('no computador nada muda', await C.page.evaluate(() => !document.querySelector('.tl-b,.tl-mais'))); await C.ctx.close();
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
