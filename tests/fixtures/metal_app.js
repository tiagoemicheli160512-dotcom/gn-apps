// Prova dos tons de metal num app (gn-metal.js, 2027). Cada suíte e2e_metal_<app>.js diz como abrir e quais telas tem.
//  - quem não escolher o metal não vê diferença: claro e escuro iguais ponto a ponto com e sem as regras;
//  - o botão 🌙 abre a escolha dos 4 tons; quem já escolheu em outro app abre no mesmo tom, antes da primeira pintura;
//  - nenhum texto fica ilegível por causa do metal nem da cor única, em todas as telas, no celular e no computador;
//  - brilho só nos números; "Cor da loja" é a da loja aberta; imprimir sai sem metal; escolher cor não grava nada; nenhum erro.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('./medidor_contraste');
const COR = require('./metal_cor');
const FOTOS = process.env.GN_FOTOS;
const TONS = ['claro', 'escuro', 'metal-claro', 'metal-escuro'];
/* o = { nome, arq, sessao, pronto(), responde(url, metodo, corpo), telas: [[nome, fn, arg]...], iguais: [nomes], brilho, liso, corLoja, preparo(page), semLoja, medidas } */
module.exports = async o => {
  let ok = 0, falhou = 0;
  const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 1100)); };
  const lib = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: w < 768 });
    await CAMINHOS.fixarRelogio(ctx, o.hora || '2026-12-30T11:20:00-03:00');
    const escritas = [], erros = [];
    await ctx.route(/^https?:/, r => /supabase/.test(r.request().url()) && /jsdelivr/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: lib }) : r.abort());
    await ctx.route('**/rest/v1/**', r => { const q = r.request(), u = decodeURIComponent(q.url()), m = q.method();
      if (!/GET|HEAD/.test(m) && !/rpc\/\w*(listar|chamados|verificar|semana|ler)/.test(u)) escritas.push(m + ' ' + u.replace(/.*rest\/v1/, ''));
      const d = o.responde(u, m, q.postData()); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(d === undefined ? [] : d) }); });
    await ctx.addInitScript(([sess, g]) => { try { localStorage.setItem('gn_aviso_guia_v1', '1');
      Object.keys(sess).forEach(k => localStorage.setItem(k, typeof sess[k] === 'string' ? sess[k] : JSON.stringify(Object.assign({ ts: Date.now() }, sess[k]))));
      ['gn_mn_menu', 'gn_gj_menu', 'gn_av_equipe', 'gn_inv_lista', 'gn_ms_menu', 'gn_ms_pc', 'gn_gj_saldo', 'gn_gj_folha', 'gn_gj_pc', 'gn_pd_menu', 'gn_pd_folha', 'gn_pd_pc', 'gn_cx_menu', 'gn_cx_folha', 'gn_cx_linhas', 'gn_cx_pc', 'gn_topo_linhas', 'gn_mn_lista', 'gn_mn_folha'].forEach(k => localStorage.removeItem(k));
      Object.keys(g).forEach(k => localStorage.setItem(k, g[k])); } catch (e) {}
      new MutationObserver((_, x) => { if (document.body) { window.__aoNascer = document.documentElement.getAttribute('data-acabamento'); x.disconnect(); } }).observe(document, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gn-cracha-senha,#gn-travas-mestre,#gate-presenca,#gn-vendahist-faixa{display:none!important}*{transition:none!important;animation:none!important;caret-color:transparent!important}'; document.head.appendChild(s); }); }, [o.sessao, guarda || {}]);
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => d.dismiss());
    await page.goto('file://' + o.arq);
    await page.waitForFunction('(() => { try { return !!gnTema.escolher && (' + o.pronto + ')(); } catch (e) { return false; } })()', null, { timeout: 20000 });
    await page.waitForTimeout(400); if (o.preparo) await o.preparo(page);
    return { ctx, page, erros, escritas };
  }
  const tela = n => o.telas.find(t => t[0] === n);
  const ir = async (page, t) => { await (typeof t[1] === 'function' && t[3] === 'page' ? t[1](page, t[2]) : page.evaluate(t[1], t[2])); await page.evaluate(() => { scrollTo(0, 0); }); await page.waitForTimeout(150); };

  await Promise.all([[390, 844], [1366, 768]].map(async ([w, h]) => {
    const n = w + ' px: ';
    { const { ctx, page, erros } = await abrir(w, h);
      for (const t of ['claro', 'escuro']) { await page.evaluate(t => gnTema.aplicar(t), t);
        for (const a of o.iguais) { await ir(page, tela(a));
          let igual = false; for (let v = 0; v < 5 && !igual; v++) { if (v) await page.waitForTimeout(300);
            const com = await page.screenshot({ caret: 'hide' }); await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = true; }); const sem = await page.screenshot({ caret: 'hide' });
            await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = false; }); igual = Buffer.compare(com, sem) === 0; }
          check(n + t + ', ' + a + ': igual ponto a ponto para quem não escolheu', igual); } }
      check(n + 'abrir o app não grava escolha', await page.evaluate(() => localStorage.getItem('gn_acabamento') === null));
      await ir(page, tela(o.iguais[0])); await page.click('[data-botao-tema]:visible');
      const ops = await page.$$eval('#gn-tons [data-tom]', l => l.map(b => b.textContent.trim()));
      check(n + 'o botão de sempre abre os 4 tons', ops.join() === 'Claro,Escuro,Metal claro,Metal escuro', ops);
      check(n + 'a janela diz que o metal está neste app', (await page.textContent('#gn-tons p')).includes(o.nome));
      await page.click('#gn-tons [data-tom="metal-escuro"]'); await page.click('#gn-tons .fecha');
      check(n + 'metal escuro vale na hora e fica guardado', await page.evaluate(() => gnTema.tom() === 'metal-escuro' && localStorage.getItem('gn_acabamento') === 'metal' && localStorage.getItem('gn_tema') === 'escuro'));
      check(n + 'nenhum erro na troca', !erros.length, erros); await ctx.close(); }
    // medidas: [[nome, tela, função que devolve o que está errado (lista vazia = certo)]], no celular, tema claro
    if (w < 768 && o.medidas) { const { ctx, page } = await abrir(w, h); for (const [q, t, f] of o.medidas) for (const l of [360, 390]) { await page.setViewportSize({ width: l, height: h }); await ir(page, tela(t)); if (FOTOS) await page.screenshot({ path: FOTOS + '/medida-' + (o.arqFoto || o.nome) + '-' + t + '-' + l + '.png' }); const r = await page.evaluate(f); check(l + ' px: ' + q, r.length === 0, r); } await ctx.close(); }
    { const { ctx, page, erros, escritas } = await abrir(w, h, { gn_tema: 'escuro', gn_acabamento: 'metal' });
      check(n + 'quem já escolheu em outro app abre no metal, antes da primeira pintura', await page.evaluate(() => window.__aoNascer) === 'metal');
      const piorou = [], fracoCor = [];
      for (const T of o.telas) { const a = T[0]; await ir(page, T); const r = {};
        for (const t of TONS) { await page.evaluate(t => gnTema.escolher(t), t); r[t] = (await page.evaluate(MEDIDOR)).filter(x => /[\p{L}\p{N}]/u.test(x.txt));   // desenho (🔧) tem cor própria
          if (FOTOS && /metal/.test(t)) await page.screenshot({ path: `${FOTOS}/${o.arqFoto}-${a}-${t}-${w}.png` }); }
        if (FOTOS) for (const [t, d] of [['metal-escuro', 'laranja'], ['metal-claro', 'loja']]) { await page.evaluate(([t, d]) => { gnTema.escolher(t); gnTema.destaque(d); }, [t, d]); await page.screenshot({ path: `${FOTOS}/${o.arqFoto}-${a}-${t}-${d}-${w}.png` }); await page.evaluate(() => gnTema.destaque('')); }
        if (!(await page.evaluate(() => document.body.innerText.trim().length > 60))) piorou.push([a, 'tela vazia']);
        for (const t of ['claro', 'escuro']) { const tem = new Set(r[t].map(x => x.txt)); r['metal-' + t].filter(x => !tem.has(x.txt)).forEach(x => piorou.push([a, t, x.txt, x.cor, x.fundo, x.r])); }
        await COR.medir(page, a, r, fracoCor, x => !/[\p{L}\p{N}]/u.test(x.txt)); }
      check(n + 'nenhum texto ficou ilegível por causa do metal, em ' + o.telas.length + ' telas', !piorou.length, piorou.slice(0, 9));
      check(n + 'nem com botões e números numa cor só', !fracoCor.length, fracoCor.slice(0, 9));
      await ir(page, tela(o.iguais[0])); await COR.conferir(page, check, n);
      const loja = await page.evaluate(() => document.documentElement.style.getPropertyValue('--cor-loja'));
      check(n + '"Cor da loja" é a da loja aberta', loja === o.corLoja, loja);
      await page.evaluate(() => gnTema.escolher('metal-claro')); if (o.telaBrilho) await ir(page, tela(o.telaBrilho));
      const olha = (b, l) => page.evaluate(([b, l]) => { const g = q => { const e = [...document.querySelectorAll(q)].find(x => x.getClientRects().length); return e ? getComputedStyle(e).backgroundImage : 'sem ' + q; }; return { num: g(b), lista: g(l), sobra: document.documentElement.scrollWidth - innerWidth }; }, [b, l]);
      const v = await olha(o.brilho, o.liso); if (o.telaLiso) { await ir(page, tela(o.telaLiso)); v.lista = (await olha(o.brilho, o.liso)).lista; }
      check(n + 'brilho nos números; cartão de lista liso; nada passa da largura', (w > 767 && o.soCelular || /conic/.test(v.num) && !/conic|^sem/.test(v.lista)) && v.sobra <= 0, v);
      if (o.extra) await o.extra(page, check, n);
      await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); const imp = await page.evaluate(() => document.documentElement.getAttribute('data-acabamento')); await page.evaluate(() => dispatchEvent(new Event('afterprint')));
      check(n + 'imprimir sai sem metal e volta depois', imp === null && await page.evaluate(() => document.documentElement.getAttribute('data-acabamento')) === 'metal');
      const antes = escritas.length; for (const t of TONS) await page.evaluate(t => gnTema.escolher(t), t); await page.waitForTimeout(800);
      check(n + 'escolher a cor não grava nada no banco, nenhum erro', escritas.length === antes && !erros.length, [escritas, erros]);
      await ctx.close(); }
  }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
};
