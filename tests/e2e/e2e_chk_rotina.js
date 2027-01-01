// Check-list › Rotina no celular: uma linha por item, um setor por vez (gn-chk-rotina.js, 01/01/2027).
// Pedido do Tiago: "o que a gente consegue fazer de melhoria" em todos os apps; prévia aprovada com "Montar as quatro em ordem". Cobra:
//  - a linha inteira marca e desmarca pela mesma função, com a mesma gravação; nada se perde nem muda de nome;
//  - só um setor aberto; completo oferece o próximo; redesenhar a tela (sincronização) não troca o setor de quem está mexendo;
//  - foto, problema e não conforme nos três pontos; o que já foi registrado continua à vista; desmarcar item com registro pergunta antes;
//  - validade: a trava é a mesma e abre o painel do que falta;
//  - nada passa da borda em 320, 360 e 412 px, alvos de toque de 44 px; "Voltar ao jeito antigo" volta mesmo; computador igual.
// Contraprova: contra o Check-list anterior (ARQ_CHK=...) falha: não existe _chkRotina. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html'), FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, d) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && d !== undefined) console.log('      ' + JSON.stringify(d).slice(0, 700)); };
const ESCONDE = '#loginOverlay,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-vendahist-faixa,#toast{display:none!important}*{transition:none!important;animation:none!important}';
const extraCss = process.env.GN_TW ? require('fs').readFileSync(process.env.GN_TW, 'utf8') : '';   // só para as fotos: o Tailwind vem de fora

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, hasTouch: w < 768, deviceScaleFactor: FOTOS ? 2 : 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T13:00:00-03:00');
    // O Check-list se recarrega uma vez com ?v=N ao abrir, e em file:// o navegador às vezes perde o localStorage nesse salto (ver recarregarPreservando em
    // _env.js): a escolha é posta de novo em cada endereço, uma vez só, e recarregar depois disso não desfaz o que a pessoa trocou na tela.
    await ctx.addInitScript(([g, css, tw]) => { try { const ja = 'ja' + location.search; if (!sessionStorage.getItem(ja)) { sessionStorage.setItem(ja, '1'); localStorage.setItem('gn_cl_menu', 'embaixo'); localStorage.setItem('gn_ck_rotina', 'novo'); Object.keys(g).forEach(k => localStorage.setItem(k, g[k])); } } catch (e) {}
      document.addEventListener('DOMContentLoaded', () => { const t = document.createElement('style'); t.textContent = tw; document.head.prepend(t); const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, [guarda || {}, ESCONDE, extraCss]);
    await ctx.addInitScript(() => { const q = new Proxy(function () {}, { get: (t, k) => k === 'then' ? f => f({ data: [], error: null }) : q, apply: () => q });
      window.supabase = { createClient: () => new Proxy({}, { get: (t, k) => k === 'then' ? undefined : () => q }) }; window.tailwind = {}; });
    await ctx.route(u => !/^file:/.test(u.href), r => /rest\/v1/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : r.abort());
    const page = await ctx.newPage(); page.setDefaultTimeout(6000); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    page.perguntas = []; page.resposta = true; page.on('dialog', d => { page.perguntas.push(d.message()); return page.resposta ? d.accept() : d.dismiss(); });
    await page.goto('file://' + CHK);
    await page.waitForFunction(() => { try { return typeof switchTab === 'function' && typeof state !== 'undefined' && !!window._chkMenu; } catch (e) { return false; } }, null, { timeout: 15000 });
    await page.evaluate(() => { try { hideLogin(); } catch (e) {} LOJA = 'BANGU'; state.data = '2026-12-30'; window.__salvou = 0; autoSave = () => { window.__salvou++; }; _debouncedSaveAll = () => {};
      document.querySelectorAll('body > div').forEach(d => { const cs = getComputedStyle(d); if (cs.position === 'fixed' && parseInt(cs.zIndex) >= 900) d.style.display = 'none'; });
      _pendenciasEssenciaisAtivas = []; initAllStates(); restoreUI(); try { aplicarPermissaoAbas(); } catch (e) {} switchTab('abertura'); _chkMenuAtualizar(); scrollTo(0, 0); });
    await page.waitForTimeout(250); return { ctx, page, erros };
  }
  const ir = async (page, a) => { await page.evaluate(a => { switchTab(a); _chkMenuAtualizar(); scrollTo(0, 0); }, a); await page.waitForTimeout(120); };
  const foto = async (page, n) => { if (FOTOS) await page.screenshot({ path: FOTOS + '/' + n + '.png' }); };
  const abertos = (page, f) => page.evaluate(f => Object.keys(getMap(f)).filter(s => !document.getElementById('items-' + f + '_' + s).classList.contains('collapsed')), f);

  const t0 = await abrir(390);
  if (!(await t0.page.evaluate(() => !!window._chkRotina))) { check('a Rotina em uma linha por item existe neste arquivo', false); console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(1); }
  { const { page, erros } = t0;
    const S = await page.evaluate(() => Object.keys(SETORES_ABERTURA));
    check('abre com um setor só, o primeiro que falta', (await abertos(page, 'abertura')).join() === S[0], await abertos(page, 'abertura'));
    await foto(page, 'rot-abertura');
    const chave = `abertura_${S[0]}-0`, st = () => page.evaluate(s => JSON.parse(JSON.stringify(state.abertura[s][0] || {})), S[0]);
    // a linha inteira marca: toque no texto, longe do círculo
    const cx = await page.locator('#row-' + chave + ' .check-label').boundingBox(); await page.touchscreen.tap(cx.x + cx.width - 12, cx.y + cx.height / 2);
    check('tocar no texto marca o item', (await st()).checked === true && await page.evaluate(() => window.__salvou > 0));
    check('contador e barra do setor acompanham', await page.evaluate(s => document.getElementById('badge-abertura_' + s).textContent.startsWith('1/') && Number(document.getElementById('items-abertura_' + s).previousElementSibling.style.getPropertyValue('--crt')) > 0, S[0]));
    await page.touchscreen.tap(cx.x + 40, cx.y + cx.height / 2);
    check('tocar de novo desmarca, sem pergunta quando não há nada escrito', (await st()).checked === false && !page.perguntas.length);
    // três pontos
    const vis = s => page.locator('#row-' + chave + ' ' + s).isVisible();
    check('Problema e Não conforme ficam guardados', !(await vis('.btn-problema')) && !(await vis('.btn-naoconf')) && !(await vis('.crt-foto')));
    await page.tap('#row-' + chave + ' .crt-mais');
    check('os três pontos mostram Foto, Problema e Não conforme', await vis('.btn-problema') && await vis('.btn-naoconf') && await vis('.crt-foto'));
    await foto(page, 'rot-pontos');
    await page.tap('#row-' + chave + ' .btn-problema'); await page.fill('#probtxt-' + chave, 'Lâmpada queimada');
    check('o problema escrito vai para o mesmo lugar', (await st()).problema === 'Lâmpada queimada');
    await page.tap('#row-' + chave + ' .btn-problema'); await page.tap('#row-' + chave + ' .crt-mais');
    check('com os três pontos fechados, "Problema anotado" continua à vista', await vis('.btn-problema') && /anotado/.test(await page.textContent('#probbtn-' + chave)) && !(await vis('.btn-naoconf')));
    await page.tap('#row-' + chave + ' .check-label'); const antes = page.perguntas.length; page.resposta = false; await page.tap('#row-' + chave + ' .check-label');
    check('desmarcar item com problema pergunta antes, e "não" não apaga nada', page.perguntas.length === antes + 1 && (await st()).checked && (await st()).problema === 'Lâmpada queimada' && await page.isChecked('#chk-' + chave), [page.perguntas, await st()]);
    page.resposta = true; await page.tap('#row-' + chave + ' .check-label'); check('confirmando, desmarca como sempre', !(await st()).checked);
    await page.tap('#row-' + chave + ' .crt-mais'); await page.tap('#row-' + chave + ' .btn-naoconf');
    check('não conforme grava igual', (await st()).naoConforme === true); await page.tap('#row-' + chave + ' .crt-mais');
    check('não conforme continua à vista com os pontos fechados', await vis('.btn-naoconf'));
    const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null), (async () => { await page.tap('#row-' + chave + ' .crt-mais'); await page.tap('#row-' + chave + ' .crt-foto'); })()]);
    check('Foto abre a câmera ou a galeria com um toque', !!chooser);
    // setor completo
    await page.evaluate(s => SETORES_ABERTURA[s].items.forEach((x, i) => { const c = document.getElementById(`chk-abertura_${s}-${i}`); if (!c.checked) c.click(); }), S[0]);
    check('setor completo não fecha sozinho e oferece o próximo', (await abertos(page, 'abertura')).join() === S[0] && /^Próximo: /.test(await page.textContent('.crt-prox')));
    await page.locator('.crt-prox').scrollIntoViewIfNeeded(); await foto(page, 'rot-proximo');
    await page.evaluate(() => restoreUI()); check('a tela se redesenhar não tira ninguém do setor', (await abertos(page, 'abertura')).join() === S[0], await abertos(page, 'abertura'));
    await page.locator('.crt-prox').scrollIntoViewIfNeeded(); await page.tap('.crt-prox');
    check('"Próximo" abre o seguinte, com o título à vista', (await abertos(page, 'abertura')).join() === S[1] && await page.evaluate(s => { const r = document.getElementById('items-abertura_' + s).previousElementSibling.getBoundingClientRect(); return r.top >= 40 && r.top < 560; }, S[1]), await abertos(page, 'abertura'));
    await page.tap(`[onclick="toggleSetor('abertura_${S[0]}')"]`); check('abrir um setor fecha o outro', (await abertos(page, 'abertura')).join() === S[0]);
    await page.tap(`[onclick="toggleSetor('abertura_${S[0]}')"]`); check('tocar no aberto fecha', !(await abertos(page, 'abertura')).length);
    // não tem reservas
    await page.tap(`[onclick="toggleSetor('abertura_reservas')"]`); await page.tap('#chk-sem-reservas');
    check('"Não tem reservas" continua valendo', await page.evaluate(() => state.abertura.reservas._semReservas === true && /^3\/3|^(\d+)\/\1$/.test(document.getElementById('badge-abertura_reservas').textContent)));
    // validade
    await ir(page, 'checklist'); await page.evaluate(() => { VALIDADE_AREAS.forEach(a => { _valDados[a.area] = { carregado: true, itens: [] }; }); restoreUI(); switchTab('checklist'); });
    const v = await page.evaluate(() => { const a = VALIDADE_AREAS.find(x => x.area === 'salao'); return `checklist_${a.setor}-${a.idx}`; });
    check('validade: painel guardado, botão diz o que falta', !(await page.isVisible('#row-' + v + ' .val-painel')) && /Falta foto/.test(await page.textContent('#row-' + v + ' .crt-val')));
    await foto(page, 'rot-checklist');
    await page.tap('#row-' + v + ' .check-label');
    check('validade: a trava segura igual e abre o painel', !(await page.isChecked('#chk-' + v)) && await page.isVisible('#row-' + v + ' .val-painel'));
    await foto(page, 'rot-validade');
    await page.evaluate(() => { state.data = '2026-12-31'; restoreUI(); }); check('outro dia recomeça do primeiro que falta', (await abertos(page, 'checklist')).length === 1);
    // voltar ao antigo
    await ir(page, 'fechamento'); await page.tap('#crt-troca');
    check('"Voltar ao jeito antigo" volta mesmo', await page.evaluate(() => !document.body.classList.contains('crt-on') && localStorage.getItem('gn_ck_rotina') === 'antigo') && (await abertos(page, 'fechamento')).length > 1 && await page.locator('#fechamento-container .btn-naoconf').first().isVisible());
    await page.tap('#crt-troca'); check('e o jeito novo volta com outro toque', (await abertos(page, 'fechamento')).length === 1);
    check('nenhum erro de JavaScript', !erros.length, erros); await t0.ctx.close(); }

  for (const w of [320, 360, 412]) { const { ctx, page, erros } = await abrir(w); const fora = [], baixo = [];
    for (const f of ['abertura', 'checklist', 'fechamento']) { await ir(page, f);
      const r = await page.evaluate(f => { const F = [], B = []; document.querySelectorAll('#' + f + '-container .crt-mais').forEach((b, i) => { if (i % 2 === 0) b.click(); }); document.querySelectorAll('#' + f + '-container .setor-items').forEach(x => x.classList.remove('collapsed')); document.querySelectorAll('#' + f + '-container .crt-val').forEach(b => b.click());
        document.querySelectorAll('#' + f + '-container :is(button,label,input,.val-painel,.setor-badge)').forEach(e => { const q = e.getBoundingClientRect(); if (!q.width || !q.height) return; if (q.right > innerWidth + .5 || q.left < -.5) F.push([e.className || e.id, Math.round(q.right)]); });
        document.querySelectorAll('#' + f + '-container :is(.crt-mais,.crt-foto,.crt-val,.check-row .btn-problema,.check-row .btn-naoconf,.check-row .check-label)').forEach(e => { const q = e.getBoundingClientRect(); if (q.height && q.height < 43.5) B.push([e.className, Math.round(q.height)]); });
        return [F, B, document.documentElement.scrollWidth]; }, f); fora.push(...r[0]); baixo.push(...r[1]); if (r[2] > w) fora.push(['página', r[2]]); }
    check(w + ' px: nada passa da borda', !fora.length, fora.slice(0, 6)); check(w + ' px: todo alvo de toque tem 44 px', !baixo.length, baixo.slice(0, 6)); check(w + ' px: sem erro', !erros.length, erros); await ctx.close(); }

  { const { ctx, page } = await abrir(1000); await ir(page, 'abertura');
    check('no computador nada muda', await page.evaluate(() => !document.body.classList.contains('crt-on') && !document.querySelector('#abertura-container .setor-items.collapsed')) && !(await page.locator('.crt-mais').first().isVisible().catch(() => false)) && await page.locator('#abertura-container .btn-naoconf').first().isVisible()); await ctx.close(); }
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
