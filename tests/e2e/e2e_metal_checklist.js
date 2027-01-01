// Tons de metal no Check-list (gn-metal.js, data-app="checklist", 2027).
// Pedido do Tiago (31/12/2026): "Tem como expandir pra todos ?". Cobra:
//  - quem não escolher o metal não vê diferença: no claro e no escuro a tela é igual ponto a ponto com e sem as regras;
//  - o botão 🌙 abre a escolha dos 4 tons; quem já escolheu em outro app abre no mesmo tom, antes da primeira pintura;
//  - em TODAS as abas, no celular e no computador, nenhum texto fica ilegível por causa do metal;
//  - brilho só nos números do dia; item da rotina liso; marcar um item continua marcando; o menu não cobre o fim da lista;
//  - imprimir sai sem metal; escolher a cor não grava nada; nenhum erro de JavaScript.
// Contraprova: contra o Check-list anterior (ARQ_CHK=public/_base_chk.html) falha: não existe gnTema.escolher.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const COR = require('../fixtures/metal_cor');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 700)); };
const ESCONDE = '#loginOverlay,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-vendahist-faixa{display:none!important}*{transition:none!important;animation:none!important}';
const TONS = ['claro', 'escuro', 'metal-claro', 'metal-escuro'];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 768, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T13:00:00-03:00');
    await ctx.addInitScript(([g, css]) => { try { ['gn_cl_menu', 'gn_cl_pc', 'gn_ck_rotina'].forEach(k => localStorage.removeItem(k)); Object.keys(g).forEach(k => localStorage.setItem(k, g[k])); } catch (e) {}
      new MutationObserver((_, o) => { if (document.body) { window.__aoNascer = document.documentElement.getAttribute('data-acabamento'); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, [guarda || {}, ESCONDE]);
    // Bibliotecas de fora trocadas por um boneco: a suíte mede cor, não rede.
    await ctx.addInitScript(() => { const q = new Proxy(function () {}, { get: (t, k) => k === 'then' ? ok => ok({ data: [], error: null }) : q, apply: () => q });
      window.supabase = { createClient: () => new Proxy({}, { get: (t, k) => k === 'then' ? undefined : () => q }) }; window.tailwind = {}; });
    const escritas = [];
    await ctx.route(u => !/^file:/.test(u.href), r => { const m = r.request().method(), u = r.request().url(); if (!/rest\/v1/.test(u)) return r.abort();
      if (m !== 'GET' && !/\/rpc\//.test(u)) escritas.push(m + ' ' + u); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + CHK);
    await page.waitForFunction(() => { try { return typeof switchTab === 'function' && typeof state !== 'undefined' && !!window._chkCentral && !!window._chkMenu && !!gnTema.escolher; } catch (e) { return false; } }, null, { timeout: 15000 });
    await page.evaluate(() => {
      try { hideLogin(); } catch (e) {} LOJA = 'BANGU'; state.data = '2026-12-30'; autoSave = () => {}; _debouncedSaveAll = () => {};
      document.querySelectorAll('body > div').forEach(d => { const cs = getComputedStyle(d); if (cs.position === 'fixed' && parseInt(cs.zIndex) >= 900 && d.id !== 'toast') d.style.display = 'none'; });
      _pendenciasEssenciaisAtivas = []; initAllStates(); restoreUI(); try { aplicarPermissaoAbas(); } catch (e) {} switchTab('dados'); _chkMenuAtualizar(); scrollTo(0, 0);
    });
    await page.waitForTimeout(400);
    return { ctx, page, erros, escritas };
  }
  const ir = (page, a) => page.evaluate(a => { switchTab(a); scrollTo(0, 0); }, a);

  await Promise.all([[390, 844], [1366, 768]].map(async ([w, h]) => {
    const n = w + ' px: ';
    { // 1. sem escolher, nada muda
      const { ctx, page, erros } = await abrir(w, h);
      for (const t of ['claro', 'escuro']) { await page.evaluate(t => gnTema.aplicar(t), t);
        for (const a of ['dados', 'abertura', 'carnes']) { await ir(page, a); await page.waitForTimeout(150);
          // O app ainda atualiza a tela sozinho (ex.: "Conectando..."): diferença de verdade aparece em TODAS as tentativas.
          let igual = false; for (let v = 0; v < 5 && !igual; v++) { if (v) await page.waitForTimeout(300);
            const com = await page.screenshot({ caret: 'hide' }); await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = true; }); const sem = await page.screenshot({ caret: 'hide' });
            await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = false; }); igual = Buffer.compare(com, sem) === 0; }
          check(n + t + ', ' + a + ': igual ponto a ponto para quem não escolheu', igual); } }
      check(n + 'abrir o app não grava escolha', await page.evaluate(() => localStorage.getItem('gn_acabamento') === null));
      await page.click('[data-botao-tema]:visible');
      const ops = await page.$$eval('#gn-tons [data-tom]', l => l.map(b => b.textContent.trim()));
      check(n + 'o botão de sempre abre os 4 tons', ops.join() === 'Claro,Escuro,Metal claro,Metal escuro', ops);
      await page.click('#gn-tons [data-tom="metal-escuro"]'); await page.click('#gn-tons .fecha');
      check(n + 'metal escuro vale na hora e fica guardado', await page.evaluate(() => gnTema.tom() === 'metal-escuro' && localStorage.getItem('gn_acabamento') === 'metal' && localStorage.getItem('gn_tema') === 'escuro'));
      check(n + 'nenhum erro na troca', !erros.length, erros); await ctx.close();
    }
    { // 2. metal escolhido (na Home ou aqui)
      const { ctx, page, erros, escritas } = await abrir(w, h, { gn_tema: 'escuro', gn_acabamento: 'metal' });
      check(n + 'quem já escolheu em outro app abre no metal, antes da primeira pintura', await page.evaluate(() => window.__aoNascer) === 'metal');
      const abas = await page.evaluate(() => [...new Set([...document.querySelectorAll('.tab-content')].map(x => x.id.replace(/^tab-/, '')).filter(Boolean))]);
      check(n + 'todas as abas entram na medida', abas.length >= 20, abas);
      const piorou = [], fracoCor = [];
      for (const a of abas) { await ir(page, a); await page.waitForTimeout(60); const r = {};
        for (const t of TONS) { await page.evaluate(t => gnTema.escolher(t), t); r[t] = await page.evaluate(MEDIDOR);
          if (FOTOS && /metal/.test(t) && ['dados', 'abertura', 'gestao'].includes(a)) await page.screenshot({ path: FOTOS + '/chk-' + a + '-' + t + '-' + w + '.png' }); }
        for (const t of ['claro', 'escuro']) { const tem = new Set(r[t].map(x => x.txt)); r['metal-' + t].filter(x => !tem.has(x.txt)).forEach(x => piorou.push([a, t, x.txt, x.cor, x.fundo, x.r])); }
        await COR.medir(page, a, r, fracoCor); }
      check(n + 'nenhum texto ficou ilegível por causa do metal, em ' + abas.length + ' abas', !piorou.length, piorou.slice(0, 6));
      check(n + 'nem com botões e números numa cor só', !fracoCor.length, fracoCor.slice(0, 6));
      await ir(page, 'dados'); await COR.conferir(page, check, n);
      const st = await page.evaluate(() => { switchTab('abertura'); gnTema.escolher('metal-escuro'); const c = () => ['.btn-problema', '.btn-naoconf'].map(q => { const g = getComputedStyle(document.querySelector('#tab-abertura ' + q)); return g.backgroundColor + g.color; }).join(); const a = c(); gnTema.destaque('laranja'); const b = c(); gnTema.destaque(''); return a === b; });
      check(n + 'Problema e Não conforme ficam com a cor deles', st);
      const cn = await page.evaluate(() => { switchTab('carnes'); const claro = c => c.match(/[\d.]+/g).slice(0, 3).every(v => +v > 180); gnTema.escolher('metal-escuro'); const abas = [...document.querySelectorAll('#tab-carnes [id^="ctab-"]')];
        const brancas = abas.filter(b => claro(getComputedStyle(b).backgroundColor)).length; gnTema.destaque('laranja'); const im = document.querySelector('#tab-carnes [onclick^="importarInicial"]'); const cor = im && getComputedStyle(im).backgroundColor; gnTema.destaque(''); return { abas: abas.length, brancas, cor }; });
      check(n + 'abas de Carnes escuras no metal escuro; Reimportar segue a cor única', cn.abas >= 5 && !cn.brancas && cn.cor === 'rgb(194, 71, 4)', cn);
      await ir(page, 'dados'); await page.evaluate(() => gnTema.escolher('metal-claro')); await page.waitForTimeout(100);
      const v = await page.evaluate(() => { const g = q => { const e = document.querySelector(q); return e ? getComputedStyle(e) : {}; };
        return { gn: getComputedStyle(document.documentElement).getPropertyValue('--gn').trim(), dia: g('.dados-hoje').backgroundImage, item: g('.check-row').backgroundImage, sobra: document.documentElement.scrollWidth - innerWidth }; });
      check(n + 'brilho nos números do dia; item da rotina liso', /conic/.test(v.dia) && !/conic/.test(v.item), v);
      check(n + 'o laranja do app continua', /e8580a/i.test(v.gn), v.gn);
      check(n + 'nada passa da largura', v.sobra <= 0, v.sobra);
      await ir(page, 'abertura'); await page.waitForTimeout(100);
      const cx = page.locator('#tab-abertura .check-row input[type=checkbox]').nth(1); await cx.click();
      check(n + 'marcar um item continua marcando', await cx.isChecked());
      if (w < 768) { const f = await page.evaluate(() => { [document.documentElement, document.body].forEach(e => { e.scrollTop = 1e7; }); const m = document.getElementById('clm-menu').getBoundingClientRect(), u = [...document.querySelectorAll('#tab-abertura .check-row')].filter(e => e.offsetParent).pop().getBoundingClientRect(); return { menu: m.top, fim: u.bottom }; });
        check(n + 'o menu de baixo não cobre o fim da lista', f.menu > 0 && f.fim <= f.menu + 1, f); }
      await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); const imp = await page.evaluate(() => document.documentElement.getAttribute('data-acabamento')); await page.evaluate(() => dispatchEvent(new Event('afterprint')));
      check(n + 'imprimir sai sem metal e volta depois', imp === null && await page.evaluate(() => document.documentElement.getAttribute('data-acabamento')) === 'metal');
      // Aqui só se cobra que escolher a cor não grave nada.
      await page.waitForTimeout(1500); const antes = escritas.length; for (const t of TONS) await page.evaluate(t => gnTema.escolher(t), t); await page.waitForTimeout(1500);
      check(n + 'escolher a cor não grava nada no banco, nenhum erro', escritas.length === antes && !erros.length, [escritas, erros]);
      const cl = await page.evaluate(() => { const ch = GN_LOJAS.find(l => l.userKey === 'PEDREIRA').chkKey; try { setLojaAtiva(ch, { nome: 'Teste', cargo: 'gerente', loja: 'PEDREIRA' }); } catch (e) {} const c = document.documentElement.style.getPropertyValue('--cor-loja'); LOJA = 'BANGU'; return [c, (GN_LOJAS.find(l => l.chkKey === ch) || {}).cor]; });
      check(n + 'a cor da loja chega ao gn-metal.js', cl[0] && cl[0] === cl[1], cl);
      await ctx.close();
    }
  }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
