// Tons de metal no Lojas (gn-metal.js, data-app="lojas", 2027).
// Pedido do Tiago (31/12/2026), depois do Painel e da Home: "Tem como expandir pra todos ?". Cobra:
//  - quem não escolher o metal não vê diferença: no claro e no escuro a tela é igual ponto a ponto com e sem as regras;
//  - o botão 🌙 abre a escolha dos 4 tons; quem já escolheu na Home abre o Lojas no mesmo tom, antes da primeira pintura;
//  - o laranja do app e a cor da loja no topo continuam;
//  - em TODAS as abas, no celular e no computador, nenhum texto fica ilegível por causa do metal;
//  - brilho só nos números grandes e no topo; lista e campo lisos; o menu de baixo não cobre o fim da lista;
//  - imprimir sai sem metal; nada é gravado no banco; nenhum erro de JavaScript.
// Contraprova: contra o Lojas anterior (ARQ_LOJAS=public/_base_lojas.html) falha: não existe gnTema.escolher.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const COR = require('../fixtures/metal_cor');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
const FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 1100)); };
const ESCONDE = '#loginOverlay,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-vendahist-faixa{display:none!important}*{transition:none!important;animation:none!important}';
const S = '2026-12-28';
const prov = (id, forn, produto, und, q, v, x) => Object.assign({ id, pedido_id: 'p1', catalogo_id: 'c' + id, loja_slug: 'pedreira', fornecedor: forn, data_entrega: '2026-12-30', data_entrega_fim: null, qtd_prevista: q, valor_previsto: v,
  status: 'AGUARDANDO', gn_catalogo: { produto, und, item_id: 1 }, gn_pedidos: { data_pedido: S, regiao: 'RJ', semana_inicio: S } }, x);
const PEND = [prov('a', 'AMBEV', 'Chopp Claro 50 L', 'UN', 4, 1980), prov('b', 'CIA DA CARNE', 'Picanha', 'KG', 40, 2760), prov('c', 'WASAN', 'Embalagem G', 'PCT', 12, 384, { data_entrega: '2026-12-29' })];
const BAR = [{ id: 'b1', produto: 'Barril Chopp vinho 30 litros', fornecedor: 'DUGOMES', validade: '2026-12-29', status: 'ATIVO' }];
const TONS = ['claro', 'escuro', 'metal-claro', 'metal-escuro'];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, guarda, cargo) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 768, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T13:00:00-03:00');
    await ctx.addInitScript(([g, css]) => { try { ['gn_lj_menu', 'gn_lj_pc', 'gn_topo_linhas'].forEach(k => localStorage.removeItem(k)); Object.keys(g).forEach(k => localStorage.setItem(k, g[k])); } catch (e) {}
      new MutationObserver((_, o) => { if (document.body) { window.__aoNascer = document.documentElement.getAttribute('data-acabamento'); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, [guarda || {}, ESCONDE]);
    const escritas = [];
    await ctx.route('**/rest/v1/**', r => { const m = r.request().method(), u = r.request().url(); if (m !== 'GET' && !/\/rpc\//.test(u)) escritas.push(m + ' ' + u); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + LOJAS);
    await page.waitForFunction(() => { try { return typeof render === 'function' && typeof provisoesEntrega !== 'undefined' && !!window._ljMenuAtualizar && !!window._ljCentral && !!gnTema.escolher; } catch (e) { return false; } }, null, { timeout: 15000 });
    await page.evaluate(([PEND, BAR, cargo]) => {
      const c = x => JSON.parse(JSON.stringify(x));
      localStorage.setItem('gn_session_v1', JSON.stringify({ nome: 'Teste', cargo, loja: 'PEDREIRA', ts: Date.now(), permissoes: {} }));
      usuarioAtual = { nome: 'Teste', cargo, loja: 'PEDREIRA', id: 1, validado: true }; loja = 'PEDREIRA'; lojaForcada = 'PEDREIRA';
      sbRequest = async rota => /status=eq\.AGUARDANDO/.test(rota) ? c(PEND) : /^gn_barris_validade/.test(rota) ? c(BAR) : []; autoSave = () => {};
      const k = lojaKey(); estIniAll[k] = {}; minAll[loja] = {}; vendasAll = {}; contAll = {}; pedidoAll = { [k]: {} };
      SEED.insumos.forEach((n, i) => { estIniAll[k][n] = [0, 2, 20, 14, 7, 31][i % 6]; minAll[loja][n] = 5; });
      entradasAll = { [k]: [] }; transferAll = { [k]: [] };
      const lo = document.getElementById('loginOverlay'); if (lo) lo.remove();
      provisoesEntrega = c(PEND); barrisAtivos = c(BAR); tab = 'home'; carregarPermissaoAbas(); render(); goTab('home'); scrollTo(0, 0);
    }, [PEND, BAR, cargo || 'gerente']);
    await page.waitForTimeout(400);
    return { ctx, page, erros, escritas };
  }
  // Quando duas fotos diferem, diz ONDE e o que está ali: sem isso a falha no CI não deixa pista (01/01/2027).
  async function ondeDifere(page, com, sem, antes, depois) {
    let i = 0, j = 0; const teto = Math.min(antes.length, depois.length); while (i < teto && antes[i] === depois[i]) i++; while (j < teto - i && antes[antes.length - 1 - j] === depois[depois.length - 1 - j]) j++;
    const trecho = x => x.slice(Math.max(0, i - 60), x.length - j + 20).slice(0, 200), html = antes === depois ? 'o mesmo' : [trecho(antes), trecho(depois)];
    const volta = await page.screenshot({ caret: 'hide' });
    const r = await page.evaluate(async ([a, b]) => { const le = async x => { const i = new Image(); i.src = 'data:image/png;base64,' + x; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
      const A = await le(a), B = await le(b), q = [1e9, 1e9, -1, -1]; let px = 0, max = 0;
      for (let i = 0; i < A.data.length; i += 4) { const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2])); if (!d) continue; px++; max = Math.max(max, d); const x = i / 4 % A.width, y = Math.floor(i / 4 / A.width); q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], y); q[2] = Math.max(q[2], x); q[3] = Math.max(q[3], y); }
      const e = document.elementFromPoint((q[0] + q[2]) / 2, (q[1] + q[3]) / 2); return { area: q, px, max, ali: e && e.outerHTML.slice(0, 120) }; }, [com.toString('base64'), sem.toString('base64')]);
    return Object.assign({ html, voltouIgual: Buffer.compare(com, volta) === 0, ficouComoSem: Buffer.compare(sem, volta) === 0 }, r);
  }
  const ir = (page, a) => page.evaluate(a => { goTab(a); scrollTo(0, 0); }, a);

  await Promise.all([[390, 844], [1366, 768]].map(async ([w, h]) => {
    const n = w + ' px: ';
    { // 1. sem escolher, nada muda
      const { ctx, page, erros } = await abrir(w, h);
      for (const t of ['claro', 'escuro']) { await page.evaluate(t => gnTema.aplicar(t), t);
        for (const a of ['home', 'pedido', 'entrega']) { await ir(page, a); await page.waitForTimeout(150);
          // Até 5 pares, como em fixtures/metal_app.js: na 1ª foto do Pedido o Chromium do CI desenha a borda da etiqueta "UN" (meio pixel, translateY(-50%))
          // até 13/255 diferente de todas as fotos seguintes, com ou sem o metal. Uma regra que mude a tela de verdade difere nos 5 pares.
          const html = () => page.evaluate(() => document.getElementById('content').innerHTML); let igual = false, antes, com, sem;
          for (let v = 0; v < 5 && !igual; v++) { if (v) await page.waitForTimeout(300); antes = await html();
            com = await page.screenshot({ caret: 'hide' }); await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = true; }); sem = await page.screenshot({ caret: 'hide' });
            await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = false; }); igual = Buffer.compare(com, sem) === 0; }
          check(n + t + ', ' + a + ': igual ponto a ponto para quem não escolheu', igual, igual ? undefined : await ondeDifere(page, com, sem, antes, await html())); } }
      check(n + 'abrir o app não grava escolha', await page.evaluate(() => localStorage.getItem('gn_acabamento') === null));
      await page.click('[data-botao-tema]:visible');
      const ops = await page.$$eval('#gn-tons [data-tom]', l => l.map(b => b.textContent.trim()));
      check(n + 'o botão de sempre abre os 4 tons', ops.join() === 'Claro,Escuro,Metal claro,Metal escuro', ops);
      await page.click('#gn-tons [data-tom="metal-escuro"]'); await page.click('#gn-tons .fecha');
      check(n + 'metal escuro vale na hora e fica guardado', await page.evaluate(() => gnTema.tom() === 'metal-escuro' && localStorage.getItem('gn_acabamento') === 'metal' && localStorage.getItem('gn_tema') === 'escuro'));
      check(n + 'nenhum erro na troca', !erros.length, erros); await ctx.close();
    }
    { // 2. metal escolhido (na Home ou aqui)
      const { ctx, page, erros, escritas } = await abrir(w, h, { gn_tema: 'escuro', gn_acabamento: 'metal' }, 'mestre');
      check(n + 'quem já escolheu na Home abre no metal, antes da primeira pintura', await page.evaluate(() => window.__aoNascer) === 'metal');
      const abas = await page.evaluate(() => [...new Set([...document.querySelectorAll('#nav .nav-btn')].map(x => (/goTab\('(\w+)'/.exec(x.getAttribute('onclick') || '') || [])[1] || (x.id || '').replace(/^nav-/, '')).filter(Boolean))]);
      check(n + 'todas as abas entram na medida', abas.length >= 12, abas);
      const piorou = [], fracoCor = [];
      for (const a of abas) { await ir(page, a); await page.waitForTimeout(60); const r = {};
        for (const t of TONS) { await page.evaluate(t => gnTema.escolher(t), t); r[t] = await page.evaluate(MEDIDOR);
          if (FOTOS && /metal/.test(t) && ['home', 'pedido', 'entrega', 'estoque'].includes(a)) await page.screenshot({ path: FOTOS + '/lojas-' + a + '-' + t + '-' + w + '.png' }); }
        // O rótulo dentro do topo fica sobre a camada de metal (::before), que o medidor não enxerga: conferido à parte, abaixo.
        for (const t of ['claro', 'escuro']) { const tem = new Set(r[t].map(x => x.txt)); r['metal-' + t].filter(x => !tem.has(x.txt) && !(a === 'home' && /^(Insumos|Entradas|Alertas)$/.test(x.txt))).forEach(x => piorou.push([a, t, x.txt, x.cor, x.fundo, x.r])); } 
        // Números do topo: mesma camada (::before) que o medidor não vê; a leitura deles está em COR.conferir (texto sobre o metal).
        await COR.medir(page, a, r, fracoCor, x => a === 'home' && /^(\d+\/\d+|\d+)$/.test(x.txt)); }
      check(n + 'nenhum texto ficou ilegível por causa do metal, em ' + abas.length + ' abas', !piorou.length, piorou.slice(0, 6));
      check(n + 'nem com botões e números numa cor só', !fracoCor.length, fracoCor.slice(0, 6));
      await ir(page, 'home'); await COR.conferir(page, check, n); await page.evaluate(() => gnTema.escolher('metal-escuro'));
      check(n + 'a cor da loja chega ao gn-metal.js', await page.evaluate(() => document.documentElement.style.getPropertyValue('--cor-loja').toLowerCase()) === '#7c3aed');
      await ir(page, 'home'); await page.evaluate(() => gnTema.escolher('metal-claro')); await page.waitForTimeout(100);
      const v = await page.evaluate(() => { const g = (q, ps) => { const e = document.querySelector(q); return e ? getComputedStyle(e, ps || null) : {}; }; const r = getComputedStyle(document.documentElement);
        return { gn: r.getPropertyValue('--gn').trim(), topo: g('.hero', '::before').backgroundImage, loja: g('.hero').backgroundImage, num: g('.stat-box').backgroundImage, lista: g('.flow-btn').backgroundImage, rot: g('.stat-lbl').color, tit: g('.hero > div').color, sobra: document.documentElement.scrollWidth - innerWidth }; });
      check(n + 'brilho no topo ou nos números; lista lisa', /conic/.test(w < 768 ? v.topo : v.num) && !/conic/.test(v.lista), v);
      check(n + 'o laranja do app e a cor da loja continuam', /e8580a/i.test(v.gn) && (w >= 768 || /gradient/.test(v.loja)), v);
      check(n + 'textos do topo escuros no metal claro', /^rgb\((\d\d?), (\d\d?), (\d\d?)\)$/.test(v.rot) && (w >= 768 || v.tit === 'rgb(20, 23, 28)'), v);
      check(n + 'nada passa da largura', v.sobra <= 0, v.sobra);
      if (w < 768) { await ir(page, 'estoque'); await page.waitForTimeout(100);
        const f = await page.evaluate(() => { [document.documentElement, document.body, document.getElementById('content')].forEach(e => { e.scrollTop = 1e7; }); const m = document.getElementById('ljm-menu').getBoundingClientRect(), u = [...document.querySelectorAll('#content .row-item,#content button')].filter(e => e.offsetParent).pop().getBoundingClientRect(); return { menu: m.top, fim: u.bottom }; });
        check(n + 'o menu de baixo não cobre o fim da lista', f.fim <= f.menu + 1, f); }
      await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); const imp = await page.evaluate(() => document.documentElement.getAttribute('data-acabamento')); await page.evaluate(() => dispatchEvent(new Event('afterprint')));
      check(n + 'imprimir sai sem metal e volta depois', imp === null && await page.evaluate(() => document.documentElement.getAttribute('data-acabamento')) === 'metal');
      // O Lojas grava sozinho ao trocar de aba (é dele, não do metal): aqui só se cobra que escolher a cor não grave nada.
      await page.waitForTimeout(1500); const antes = escritas.length; for (const t of TONS) await page.evaluate(t => gnTema.escolher(t), t); await page.waitForTimeout(1500);
      check(n + 'escolher a cor não grava nada no banco, nenhum erro', escritas.length === antes && !erros.length, [escritas, erros]);
      await ctx.close();
    }
  }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
