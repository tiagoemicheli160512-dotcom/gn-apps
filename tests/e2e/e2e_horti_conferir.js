// A loja confere o hortifruti que pediu e o Compras vê o que veio diferente (29/12/2026, gn-horti-conferir.js).
const C = require('../_env'); const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || C.pub('gn-lojas.html'), PEDIDOS = process.env.ARQ_PEDIDOS || C.pub('gn-pedidos.html');
let ok = 0, falhou = 0; const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const A = '00000000-0000-0000-0000-0000000000a1', B = '00000000-0000-0000-0000-0000000000a2', cat = (id, produto, und) => ({ id, produto, und, fornecedor: 'VITOR', subgrupo: 'LEGUMES', custo: 0, grupo: 'HORTIFRUTI', ativo: true });
const CAT = [cat('c1', 'Tomate', 'KG'), cat('c2', 'Limão saco 15 kg', 'SC'), cat('c3', 'Banana da Terra', 'KG'), cat('c4', 'Alface <b>', 'UND')];
const it = (ped, c, q, loja, variante) => ({ pedido_id: ped, loja_slug: loja || 'bangu', catalogo_id: c, qtd_pedida: q, unidade: null, variante: variante || null, criado_em: '2026-12-28T17:40:52Z', gn_catalogo: CAT.find(x => x.id === c) });
const pv = (ped, c, q, st, loja, rec) => ({ id: 'pv-' + c + (loja || ''), pedido_id: ped, loja_slug: loja || 'bangu', catalogo_id: c, qtd_prevista: q, valor_previsto: 100, status: st, fornecedor: 'VITOR', data_entrega: '2026-12-29', gn_catalogo: { produto: 'Item ' + c, und: 'KG' }, gn_pedidos: { data_pedido: '2026-12-28', regiao: 'HORTIFRUTI' }, gn_recebimentos: rec == null ? [] : [{ qtd_recebida: rec }] });
(async () => {
  const path = require('path'), http = require('http').createServer((q, r) => require('fs').readFile(path.join(path.dirname(LOJAS), path.basename(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': /\.js/.test(q.url) ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(d); }));
  await new Promise(r => http.listen(0, r)); const URL0 = 'http://localhost:' + http.address().port + '/';   // o localStorage precisa sobreviver ao recarregar
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {}); const erros = [];
  async function abrir(arq, w, D, agora) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: w < 700, hasTouch: w < 700, timezoneId: 'America/Sao_Paulo', ignoreHTTPSErrors: true }); await C.fixarRelogio(ctx, agora || '2026-12-29T09:12:00');
    const g = { env: [], cai: false };
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/rpc\/gn_horti_conferir/.test(u)) { if (g.cai) return r.abort(); const p = r.request().postDataJSON(); g.env.push(p); if (g.recusa) return j({ erro: g.recusa }); D.confs = D.confs.filter(c => c.pedido_id !== p.p_pedido).concat([{ pedido_id: p.p_pedido, loja_slug: p.p_slug, itens: p.p_itens, por: p.p_por, conferido_em: p.p_em }]); return j({ ok: true }); }
      if (r.request().method() !== 'GET') return j([]); if (g.cai) return r.abort();
      const s = (u.match(/loja_slug=eq\.(\w+)/) || [])[1], f = l => l.filter(x => !s || x.loja_slug === s);
      if (/gn_pedidos\?regiao=eq\.HORTIFRUTI&data_pedido=gte/.test(u)) return j(D.peds);
      if (/gn_pedidos\?/.test(u) && /HORTIFRUTI/.test(u)) { const d = (u.match(/data_pedido=eq\.([\d-]+)/) || [])[1]; return j(D.peds.filter(p => !d || p.data_pedido === d)); }
      if (/gn_pedido_itens\?/.test(u)) return j(f(D.itens).filter(x => u.includes(x.pedido_id)));
      if (/gn_provisoes\?pedido_id/.test(u)) return j(f(D.provs));
      if (/gn_provisoes\?loja_slug/.test(u) && /AGUARDANDO/.test(u)) return j(f(D.provs).filter(x => x.status === 'AGUARDANDO'));
      if (/gn_horti_conferencia/.test(u)) return j(f(D.confs)); if (/gn_catalogo\?/.test(u)) return j(CAT);
      return j([]);
    });
    if (arq === LOJAS) await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(arq.slice(-15) + ': ' + e.message));
    await p.goto(URL0 + path.basename(arq)); return { ctx, p, g };
  }
  const loja = async (w, D, agora) => {
    const o = await abrir(LOJAS, w, D, agora); await o.p.waitForFunction(() => { try { return typeof goTab === 'function' && typeof carregarHortifruti === 'function'; } catch (e) { return false; } });
    o.entrar = (l, t) => o.p.evaluate(async ([l, t]) => { usuarioAtual = { nome: 'Ana', cargo: 'gerente', loja: l, id: 1, validado: true }; loja = l; if (!document.getElementById('x-teste')) document.head.insertAdjacentHTML('beforeend', '<style id="x-teste">#loginOverlay{display:none!important}</style>'); tab = t; if (t === 'hortifruti') await carregarHortifruti(); else { await carregarEntregas(true); render(); } await new Promise(r => setTimeout(r, 400)); }, [l, t]);
    return o;
  };
  const base = () => ({ peds: [{ id: A, data_pedido: '2026-12-28', status: 'RASCUNHO' }], itens: [it(A, 'c1', 20), it(A, 'c2', 2), it(A, 'c3', 18, 'bangu', 'MADURA'), it(A, 'c4', 9), it(A, 'c1', 5, 'caxias')], provs: [], confs: [] });
  for (const w of [320, 390]) {
    const D = base(), { ctx, p, g, entrar } = await loja(w, D); await entrar('BANGU', 'hortifruti');
    if (!(await p.locator('.hc-ped').count())) { check('o pedido de ontem aparece para conferir', false); await ctx.close(); continue; }
    const t = await p.innerText('#hc-loja');
    check(w + ': no dia seguinte, sem confirmação do Compras, o pedido de ontem está lá', /Pedido de segunda, 28\/12/.test(t) && /4 itens · enviado às 14h40/.test(t) && /Banana da Terra \(madura\)/.test(t) && /Alface <b>/.test(t), t);
    check(w + ': só os itens da própria loja', !/5 KG/.test(t)); check(w + ': bolinha no menu', !(await p.evaluate(() => document.getElementById('dot-hortifruti').classList.contains('hidden'))));
    const bt = (c, v) => p.locator('[data-hc=resp][data-c=' + c + '][data-v=' + v + ']').tap(), meio = q => p.locator(q).evaluate(e => e.scrollIntoView({ block: 'center' })).then(() => p.locator(q).tap()), fim = () => meio('[data-hc=fim]'), erro = () => p.innerText('.hc-erro');
    await fim(); check(w + ': terminar sem responder diz o que falta e não envia', /Falta conferir/.test(await erro()) && !g.env.length);
    await bt('c1', 'd'); await fim(); await meio('[data-hc=resto]'); await fim(); check(w + ': diferente sem quantidade não passa', /quanto veio de Tomate/i.test(await erro()) && !g.env.length, await erro());
    await p.fill('[data-hc-q=c1]', '15,5'); check(w + ': o motivo "a menos" se marca sozinho', (await p.getAttribute('[data-m="Veio a menos"]', 'aria-pressed')) === 'true');
    await p.evaluate(() => render()); check(w + ': redesenhar não apaga o que foi digitado', (await p.inputValue('[data-hc-q=c1]')) === '15,5');
    await p.locator('[data-m="Veio a mais"]').tap(); await fim(); check(w + ': motivo que não combina com a quantidade é avisado', /tem que ser maior/.test(await erro()));
    await p.locator('[data-m="Veio estragado"]').tap(); check(w + ': estragado pergunta quanto deu para usar', /Quanto deu para usar, em KG/.test(await p.innerText('#hc-loja'))); await bt('c2', 'n');
    check(w + ': nada passa da largura', await p.evaluate(() => [...document.querySelectorAll('#hc-loja *')].every(e => !e.offsetWidth || e.getBoundingClientRect().right <= innerWidth + 1)));
    if (process.env.PRINT) await p.screenshot({ path: process.env.PRINT + '_loja' + w + '.png', fullPage: true });
    // Internet cai na hora de terminar e o app é fechado.
    g.cai = true; await fim(); await p.waitForTimeout(400); check(w + ': sem internet, guarda no aparelho e diz', /guardado neste aparelho/.test(await p.innerText('#hc-loja')) && !g.env.length);
    await p.reload(); await p.waitForFunction(() => { try { return typeof goTab === 'function' && !!window.gnHortiConf; } catch (e) { return false; } }); await entrar('BANGU', 'hortifruti');
    check(w + ': fechou e abriu sem internet: continua guardado', /guardado neste aparelho/.test(await p.innerText('#hc-loja')));
    g.cai = false; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(500);
    const e = g.env[0];
    check(w + ': a internet voltou: sobe uma vez, com tudo', g.env.length === 1 && e.p_slug === 'bangu' && e.p_loja === 'BANGU' && e.p_por === 'Ana' && JSON.stringify(e.p_itens.find(x => x.c === 'c1')) === '{"c":"c1","p":20,"v":"d","q":15.5,"m":"Veio estragado"}' && e.p_itens.find(x => x.c === 'c2').q === 0 && e.p_itens.find(x => x.c === 'c3').q === 18, g.env);
    check(w + ': fica o resumo e a bolinha some', /2 itens vieram diferentes/.test(await p.innerText('#hc-loja')) && await p.evaluate(() => document.getElementById('dot-hortifruti').classList.contains('hidden')) && !(await p.evaluate(() => localStorage.getItem('gn_hc_pend_bangu'))));
    await meio('[data-hc=corrigir]'); check(w + ': corrigir abre com as respostas', (await p.inputValue('[data-hc-q=c1]')) === '15,5'); await bt('c1', 's'); await fim(); await p.waitForTimeout(400);
    check(w + ': a correção sobe', g.env.length === 2 && g.env[1].p_itens.find(x => x.c === 'c1').q === 20);
    if (w === 390) {
      g.recusa = 'Pedido fora do prazo de conferência.'; await meio('[data-hc=corrigir]'); await fim(); await p.waitForTimeout(400);
      check('recusa do banco aparece e não fica repetindo', /fora do prazo/.test(await erro()) && !(await p.evaluate(() => localStorage.getItem('gn_hc_pend_bangu')))); g.recusa = null;
      await entrar('CAXIAS', 'hortifruti'); check('trocar de loja mostra só o pedido dela', /1 item/.test(await p.innerText('#hc-loja')) && !/Limão/.test(await p.innerText('#hc-loja')));
      await entrar('MAGLIA', 'hortifruti'); check('Maglia não vê', !(await p.locator('.hc-ped').count()));
    }
    await ctx.close();
  }
  { // Entrega: aviso e quantidades conferidas
    const D = base(); D.provs = [pv(A, 'c1', 20, 'AGUARDANDO'), pv(A, 'c2', 2, 'AGUARDANDO')]; const { ctx, p, entrar } = await loja(390, D); await entrar('BANGU', 'entrega');
    check('Entrega chama para conferir', /Hortifruti de 28\/12: conferir o que chegou/.test(await p.innerText('.hc-aviso')));
    check('sem conferência, a Entrega abre com o previsto', (await p.inputValue('#ep_qtd_pv-c1')) === '20');
    D.confs = [{ pedido_id: A, loja_slug: 'bangu', por: 'Ana', conferido_em: '2026-12-29T12:00:00Z', itens: [{ c: 'c1', p: 20, q: 15, v: 'd', m: 'Veio a menos' }, { c: 'c2', p: 2, q: 0, v: 'n' }] }];
    await entrar('BANGU', 'entrega'); check('conferido: quantidade e total vêm da conferência', (await p.inputValue('#ep_qtd_pv-c1')) === '15' && (await p.inputValue('#ep_val_pv-c1')) === '75' && (await p.inputValue('#ep_qtd_pv-c2')) === '0');
    await p.evaluate(() => { const x = document.getElementById('ep_qtd_pv-c1'); x.value = '17'; render(); }); check('o que a pessoa digita na Entrega vale mais', (await p.inputValue('#ep_qtd_pv-c1')) === '17');
    check('e o aviso some', !(await p.innerText('.hc-aviso')).trim());
    D.confs = []; D.provs = [pv(A, 'c1', 20, 'RECEBIDO_OK', 'bangu', 20)]; await entrar('BANGU', 'hortifruti'); check('pedido já confirmado na Entrega não é cobrado de novo', !(await p.locator('.hc-ped').count())); await ctx.close();
  }
  { // No dia do envio
    const { ctx, p, entrar } = await loja(390, base(), '2026-12-28T18:00:00'); await entrar('BANGU', 'hortifruti');
    check('no dia do envio o pedido já está à mão, uma vez só, e sem cobrar', /Pedido de hoje, 28\/12/.test(await p.innerText('#hc-loja')) && !(await p.locator('#hc-velha').isVisible()) && await p.evaluate(() => document.getElementById('dot-hortifruti').classList.contains('hidden'))); await ctx.close();
  }
  // ── Pedidos ──
  const D = base(); D.peds.push({ id: B, data_pedido: '2026-12-24', status: 'CONFIRMADO' }); D.itens.push(it(B, 'c1', 10), it(B, 'c1', 6, 'rancho'), it(B, 'c2', 3, 'nova_iguacu'), it(A, 'c1', 7, 'pedreira'), it(A, 'c1', 7, 'maglia'));
  D.provs = [pv(B, 'c1', 10, 'RECEBIDO_OK', 'bangu', 10)]; D.itens = D.itens.filter(x => x.loja_slug !== 'rancho');
  D.confs = [{ pedido_id: A, loja_slug: 'bangu', por: 'Ana', conferido_em: '2026-12-29T12:00:00Z', itens: [{ c: 'c1', p: 20, q: 15, v: 'd', m: 'Veio a menos' }, { c: 'c2', p: 2, q: 0, v: 'n' }, { c: 'c3', p: 18, q: 18, v: 's' }, { c: 'c4', p: 9, q: 9, v: 's' }] }, { pedido_id: A, loja_slug: 'caxias', por: 'Bia', conferido_em: '2026-12-29T12:00:00Z', itens: [{ c: 'c1', p: 5, q: 5, v: 's' }] }];
  for (const w of [390, 1280]) {
    const { ctx, p } = await abrir(PEDIDOS, w, D); await p.waitForFunction(() => { try { return typeof S === 'object' && typeof renderContent === 'function' && !!window.gnHortiConf; } catch (e) { return false; } }, null, { timeout: 30000 });
    const ver = (cargo, tab) => p.evaluate(async ([c, t]) => { localStorage.setItem(SESSION_KEY, JSON.stringify({ id: 1, nome: 'M', cargo: c, loja: 'GERAL', permissoes: {}, ts: Date.now() })); document.querySelectorAll('#splash,#login-screen,#tela-login').forEach(e => e.remove()); document.getElementById('app').style.display = 'flex'; if (!document.getElementById('x-teste')) document.head.insertAdjacentHTML('beforeend', '<style id="x-teste">body>*:not(#app){display:none!important}</style>'); S.regiao = 'RJ'; S.lojas = [{ slug_pedido: 'bangu', nome_display: 'Bangu' }]; S.lojaAtiva = 'bangu'; S.tab = t; S.pedidoAtual = null; renderContent(); await new Promise(r => setTimeout(r, 600)); }, [cargo, tab]);
    await ver('compras', 'pedido'); let f = await p.locator('#hc-faixas').innerText();
    check(w + ': em qualquer aba, avisa o pedido que passou do dia sem confirmar', /hortifruti de 28\/12 está sem confirmar: 3 lojas, 6 itens/.test(f), f);
    check(w + ': e a loja que mandou depois de confirmado', /24\/12: Nova Iguaçu mandou depois/.test(f), f);
    await ver('estoquista', 'pedido'); check(w + ': quem não é do Compras não vê a faixa', !(await p.locator('#hc-faixas').innerText()).trim());
    await ver('compras', 'hortifruti'); const t = await p.innerText('#hc-compras');
    check(w + ': o que veio, por loja, com a divergente primeiro', /2 de 3 lojas conferiram/.test(t) && /Bangu\s+2 diferentes[\s\S]*pediu 20 KG, veio 15 KG[\s\S]*pediu 2 SC, não veio[\s\S]*Caxias\s+✓ tudo certo[\s\S]*Pedreira\s+ainda não conferiu/.test(t) && !/Maglia/i.test(t), t);
    check(w + ': cabe na tela', await p.evaluate(() => document.getElementById('hc-compras').offsetWidth > 200 && [...document.querySelectorAll('#hc-compras *,#hc-faixas *')].every(e => !e.offsetWidth || e.getBoundingClientRect().right <= innerWidth + 1)));
    if (process.env.PRINT) await p.screenshot({ path: process.env.PRINT + '_ped' + w + '.png' });
    const z = await p.evaluate(() => { let u = ''; window.open = x => { u = x; }; document.querySelector('[data-hc=k-wpp]').click(); return decodeURIComponent(u); });
    check(w + ': texto para o fornecedor', /\*Hortifruti 28\/12: o que veio diferente\*[\s\S]*\*Bangu\*[\s\S]*• Tomate: pediu 20 KG, veio 15 KG/.test(z) && !/Caxias/.test(z), z);
    const d = await p.evaluate(async () => { const c = []; window.setTab = async t => c.push(t); window.selecionarDataHortifruti = async x => c.push(x); document.querySelector('#hc-faixas [data-dia="2026-12-28"]').click(); await new Promise(r => setTimeout(r, 50)); return c; });
    check(w + ': "Abrir o pedido" vai no dia certo', JSON.stringify(d) === '["hortifruti","2026-12-28"]', d);
    await ctx.close();
  }
  check('sem erro de JavaScript', !erros.length, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); http.close(); process.exit(falhou ? 1 : 0);
})();
