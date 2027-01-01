// Tons de metal no Painel e na Home (gn-metal.js, 2027).
// Pedido do Tiago (31/12/2026): "quero colocar como opção de cor para 2027. Já temos escuro e claro." Viu a prévia
// e escolheu a cor da LOJA nos botões e gráficos (não o laranja das imagens). Cobra:
//  - quem não escolher o metal não vê diferença: sem o atributo, a tela é igual ponto a ponto com e sem as regras,
//    no claro e no escuro, e abrir a Home não grava escolha nenhuma;
//  - o botão de sempre (🌙) abre a escolha com 4 tons, no celular (320 px também) e no computador; vale na hora,
//    fica no aparelho, está aplicado antes da primeira pintura; Esc, "Pronto" e tocar fora fecham;
//  - gn_tema continua só 'claro' ou 'escuro': app que ainda não tem o metal abre no tom de sempre;
//  - a cor da loja continua nos botões, no menu e no topo;
//  - em todas as abas do Painel e nas partes da Home, o metal não deixa texto ilegível que o tom de hoje não tinha;
//  - lista, tabela e campo sem brilho; imprimir sai sem metal e volta depois;
//  - nada é gravado no banco e nenhum erro de JavaScript.
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) falha na espera (não existe gnTema.escolher).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const COR = require('../fixtures/metal_cor');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 600)); };
const FOTOS = process.env.GN_FOTOS;
const MESTRE = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
const GERENTE = { id: 7, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true, checklist: true, pedidos: true, lojas: true } };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, sess, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T13:00:00-03:00');
    await ctx.addInitScript(g => { try {
      if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
      ['gn_painel_modo', 'gn_painel_pc', 'gn_painel_aba', 'gn_home_aba', 'gn_painel_idx', 'gn_painel_alto'].forEach(k => localStorage.removeItem(k));
      Object.keys(g).forEach(k => localStorage.setItem(k, g[k]));
    } catch (e) {} }, guarda || {});
    // Guarda o atributo no instante em que o <body> nasce: tem que estar aplicado antes da primeira pintura.
    await ctx.addInitScript(() => { new MutationObserver((_, o) => { if (document.body) { window.__aoNascer = document.documentElement.getAttribute('data-acabamento'); o.disconnect(); } }).observe(document, { childList: true, subtree: true }); });
    const escritas = [];
    await ctx.route('**/rest/v1/**', r => { const m = r.request().method(), u = r.request().url();
      if (m !== 'GET' && !/\/rpc\//.test(u)) escritas.push(m + ' ' + u); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat'], ['renderDashboard', 'showHome', '_homeOrganizar']);
        await page.waitForFunction(() => !!(window.gnTema && window.gnTema.escolher), null, { timeout: 8000 }); break; }
      catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou (ou falta o gn-metal.js)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
    }
    const nasceu = await page.evaluate(() => ({ ac: window.__aoNascer, tema: localStorage.getItem('gn_tema'), metal: localStorage.getItem('gn_acabamento') }));
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
    await page.evaluate(async s => {
      window.gnPresencaGuardiao = () => {}; _loadDashAll = async () => {}; _syncMetas = async () => {}; _gateTravar = () => {}; _cienteTravar = () => {};
      _verificarBarrisSemanalHome = async () => {}; _verificarBloqueioCaixaOntem = () => {}; _renderAvariasSemanaHome = () => {};
      session = Object.assign({ ts: Date.now() }, s); masterLoja = null;
      const fat = {}, prev = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 30000 + i * 9000; prev[k] = fat[k] * (i % 3 ? 0.9 : 1.1); });
      window.__dados = () => { _dashFat = fat; _dashFatPrev = prev; _dashFatDia = { '2026-12-28': 155000, '2026-12-29': 137000 }; _dashPer = 'sem'; _dashSem10Per = {}; _dashChk = new Set(LOJAS_LISTA.slice(2)); _dashAlertasUrgentes = []; _dashManut = { BANGU: 4 }; _dashManutCrit = 3; };
      _dashMetaDe = k => (k === LOJA_FORA_CONSOLIDADO ? 0 : 75000); _carnesBuscarSemana = () => new Promise(() => {});
      __dados(); showHome(session); await new Promise(r => setTimeout(r, 700));
      if (s.loja === 'GERAL') { __dados(); renderDashboard(); }
      else { const poe = (id, h) => { document.getElementById(id).innerHTML = h; return document.getElementById(id); };
        window._praHojeResumo = { feitos: 1, total: 3 };
        _homeMarcar(poe('pra-hoje-card', '<div>Conferir o caixa de ontem</div>'), 'acao', { icone: '📌', titulo: 'Pra fazer hoje', n: 2, resumo: 'Conferir o caixa de ontem' });
        [['vendas-rede-home-card', 'venda', 'Venda do mês', 'R$ 597,1 mil', '▲ 35,0% vs mês passado'], ['cancel-rede-home-card', 'cancel', 'Cancelamento', '0,42%', 'R$ 263,00']].forEach(x => _homeTile(poe(x[0], '<div>' + x[2] + '</div>'), { k: x[1], rotulo: x[2], valor: x[3], detalhe: x[4], abre: [x[0]] }));
        _homeOrganizar(); }
      document.getElementById('aviso-guia-bar').style.display = 'none';
    }, sess);
    await page.waitForTimeout(300);
    return { ctx, page, erros, escritas, nasceu };
  }
  const est = p => p.evaluate(() => { const j = document.querySelector('#gn-tons > div'), r = j && j.getBoundingClientRect(), b = [...document.querySelectorAll('#gn-tons [data-tom]')];
    return { tom: gnTema.tom(), ac: document.documentElement.getAttribute('data-acabamento'), t: document.documentElement.getAttribute('data-tema'), tema: localStorage.getItem('gn_tema'), metal: localStorage.getItem('gn_acabamento'),
      aberta: !!j, cabe: !j || (r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight + 1 && b.every(x => x.scrollWidth <= x.clientWidth + 1)), ops: b.map(x => x.textContent), marc: b.filter(x => x.getAttribute('aria-checked') === 'true').map(x => x.dataset.tom),
      sobra: document.documentElement.scrollWidth - innerWidth, barra: document.querySelector('meta[name="theme-color"]').content }; });
  const botao = p => p.evaluate(() => { const b = [...document.querySelectorAll('[data-botao-tema]')].find(x => x.getClientRects().length); b.scrollIntoView({ block: 'nearest' }); b.click(); });

  // 1. Quem não escolheu
  for (const [w, h, s, n] of [[390, 844, MESTRE, 'Painel no celular'], [1366, 768, MESTRE, 'Painel no computador'], [390, 844, GERENTE, 'Home no celular'], [1366, 768, GERENTE, 'Home no computador']]) {
    const { ctx, page, erros, escritas, nasceu } = await abrir(w, h, s);
    check(n + ': abrir não grava escolha de cor', nasceu.ac === null && nasceu.metal === null && nasceu.tema === null && (await est(page)).tema === null, [nasceu, await est(page)]);
    let igual = true;
    for (const t of ['claro', 'escuro']) {
      await page.evaluate(t => gnTema.aplicar(t), t); await page.waitForTimeout(80); await page.screenshot(); const com = await page.screenshot();
      await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = true; }); await page.waitForTimeout(80); const sem = await page.screenshot();
      await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = false; });
      if (Buffer.compare(com, sem)) igual = false;
    }
    check(n + ': sem escolher o metal, a tela é igual ponto a ponto (claro e escuro)', igual);
    check(n + ': nada gravado no banco, nenhum erro', !escritas.length && !erros.length, [escritas, erros]);
    await ctx.close();
  }

  // 2. A escolha
  for (const [w, h, s] of [[320, 568, GERENTE], [390, 844, MESTRE], [1366, 768, GERENTE]]) {
    const { ctx, page, erros, escritas } = await abrir(w, h, s, { gn_tema: 'claro' }), t = w + ' px: ';
    await botao(page); let e = await est(page);
    if (FOTOS) await page.screenshot({ path: FOTOS + '/metal-escolha-' + w + '.png' });
    check(t + 'o botão abre os 4 tons, com o atual marcado, e cabe na tela', e.aberta && e.cabe && e.sobra <= 0 && e.ops.join() === 'Claro,Escuro,Metal claro,Metal escuro' && e.marc.join() === 'claro' && e.tom === 'claro', e);
    await page.click('#gn-tons [data-tom="metal-escuro"]'); e = await est(page);
    check(t + 'metal escuro vale na hora e grava escuro + metal', e.tom === 'metal-escuro' && e.t === 'escuro' && e.ac === 'metal' && e.tema === 'escuro' && e.metal === 'metal' && e.marc.join() === 'metal-escuro' && e.barra === '#1D2025', e);
    await page.click('#gn-tons [data-tom="metal-claro"]'); e = await est(page);
    check(t + 'metal claro grava claro + metal', e.tom === 'metal-claro' && e.t === null && e.tema === 'claro' && e.metal === 'metal' && e.barra === '#D5D8DD', e);
    await page.click('#gn-tons .fecha'); check(t + '"Pronto" fecha e a escolha fica', !(await est(page)).aberta && (await est(page)).tom === 'metal-claro');
    await botao(page); await page.keyboard.press('Escape'); check(t + 'Esc fecha', !(await est(page)).aberta);
    await botao(page); await page.mouse.click(w / 2, 4); check(t + 'tocar fora fecha', !(await est(page)).aberta);
    await botao(page); await page.keyboard.press('/'); check(t + 'atalho da tela de trás não abre por baixo', !(await page.evaluate(() => !!document.querySelector('.pc-busca.open'))));
    await page.click('#gn-tons [data-tom="escuro"]'); e = await est(page);
    check(t + 'voltar ao escuro tira o metal por inteiro', e.tom === 'escuro' && e.ac === null && e.metal === null && e.tema === 'escuro' && e.barra === '#14171C', e);
    check(t + 'nada gravado no banco, nenhum erro', !escritas.length && !erros.length, [escritas, erros]);
    await ctx.close();
  }

  // 3. Metal escolhido: antes da pintura, cor da loja, brilho só onde deve, leitura e impressão
  for (const [w, h] of [[390, 844], [1366, 768]]) for (const s of [MESTRE, GERENTE]) {
    const { ctx, page, erros, escritas, nasceu } = await abrir(w, h, s, { gn_tema: 'escuro', gn_acabamento: 'metal' }), n = (s === MESTRE ? 'Painel ' : 'Home ') + w + ' px: ';
    check(n + 'o metal já está aplicado quando a tela nasce', nasceu.ac === 'metal', nasceu);
    if (FOTOS) for (const t of ['metal-escuro', 'metal-claro']) { await page.evaluate(t => gnTema.escolher(t), t); await page.waitForTimeout(100); await page.screenshot({ path: FOTOS + '/' + t + '-' + (s === MESTRE ? 'painel' : 'home') + '-' + w + '.png' }); }
    const v = await page.evaluate(() => { const g = q => { const e = document.querySelector(q); return e ? getComputedStyle(e).backgroundImage : ''; };
      return { cor: document.documentElement.style.getPropertyValue('--cor') || getComputedStyle(document.documentElement).getPropertyValue('--cor').trim(), num: g('.vg-kpi') + g('.home-tile'), topo: g('.hero-bg'), lista: g('.vg-card') + g('#home-sec-acao'), campo: [...document.querySelectorAll('input,select,table')].filter(e => /conic/.test(getComputedStyle(e).backgroundImage)).length }; });
    check(n + 'brilho nos números e no topo; lista, tabela e campo lisos', /conic/.test(v.num) && /conic/.test(v.topo) && !/conic/.test(v.lista) && !v.campo, v);
    check(n + 'a cor da loja continua (não vira laranja)', (s === MESTRE ? /facc15/i : /b81a1a/i).test(v.cor), v.cor);
    // Leitura: o que fica abaixo de 3:1 no metal e não ficava no tom de hoje correspondente.
    const piorou = [], fracoCor = [];
    const medir = async onde => { const r = {}; for (const t of ['claro', 'escuro', 'metal-claro', 'metal-escuro']) { await page.evaluate(t => gnTema.escolher(t), t); r[t] = await page.evaluate(MEDIDOR); }
      for (const t of ['claro', 'escuro']) { const tem = new Set(r[t].map(x => x.txt)); r['metal-' + t].filter(x => !tem.has(x.txt)).forEach(x => piorou.push([onde, t, x.txt, x.cor, x.r])); } await COR.medir(page, onde, r, fracoCor); };
    if (s === MESTRE) {
      await medir('visão geral'); await page.evaluate(() => _vgModo('abas')); const abas = await page.evaluate(() => DASH_GRUPOS.flatMap(g => g.abas.map(a => a.k || a.id || a[0] || a)));
      for (const a of abas) { await page.evaluate(a => { _setDashTab(a); __dados(); renderDashboard(); }, a); await page.waitForTimeout(40); await medir(a); }
      check(n + abas.length + ' abas medidas', abas.length >= 30, abas);
    } else { await medir('home'); if (w < 768) for (const a of ['hoje', 'numeros', 'equipe', 'apps']) { await page.evaluate(a => _homeMenuIr(a), a); await medir(a); } }
    // Jeitos de escrever cor que escapavam: posta pelo JS (vira rgb), quebra de linha antes, véu da mesma cor, fundo t4.
    const escapa = await page.evaluate(() => { const h = document.createElement('div'); h.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:var(--s2)';
      h.innerHTML = '<p>js</p><p style="font-size:9px;\n      color:#B45309">linha</p><p style="color:#dc2626;background:#dc262614">véu</p><p style="background:var(--t4);color:var(--t1)">chip</p><p style="background:#fff;color:#dc2626">fundo próprio</p>';
      document.body.appendChild(h); h.children[0].style.color = '#15803d'; const c = ['metal-claro', 'metal-escuro'].map(t => { gnTema.escolher(t); const g = [...h.children].map(e => getComputedStyle(e)); const r = getComputedStyle(document.documentElement);
        const d = document.createElement('i'); document.body.appendChild(d); const tk = k => { d.style.color = 'var(' + k + ')'; return getComputedStyle(d).color; };
        const ok = [g[0].color === tk('--txt-green'), g[1].color === tk('--txt-amber'), g[2].color === tk('--txt-red'), g[3].backgroundColor === tk('--s5'), g[4].color === 'rgb(220, 38, 38)']; d.remove(); return ok; });
      h.remove(); return c; });
    check(n + 'cor escrita de outro jeito também fica legível; fundo próprio não muda', escapa.every(l => l.every(Boolean)), escapa);
    check(n + 'nenhum texto ficou ilegível por causa do metal', !piorou.length, piorou.slice(0, 6));
    check(n + 'nem com botões e números numa cor só', !fracoCor.length, fracoCor.slice(0, 6));
    if (s === MESTRE) await page.evaluate(() => { _vgModo('geral'); __dados(); renderDashboard(); }); else if (w < 768) await page.evaluate(() => _homeMenuIr('numeros'));
    await page.evaluate(() => scrollTo(0, 0)); await COR.conferir(page, check, n);
    const av = await page.evaluate(() => { gnTema.escolher('metal-escuro'); const h = document.createElement('div'); h.className = 'vg-kpis'; h.innerHTML = '<div class="vg-kpi"><div class="v">1</div></div><div class="vg-kpi"><div class="v ruim">2</div></div><div class="vg-kpi"><div class="v bom">3</div></div>'; (document.querySelector('#content') || document.body).appendChild(h);
      const c = () => [...h.querySelectorAll('.v')].map(e => getComputedStyle(e).color), a = c(); gnTema.destaque('laranja'); const b = c(); gnTema.destaque(''); h.remove(); return [a, b]; });
    check(n + 'número comum muda de cor; o vermelho e o verde de aviso ficam', av[0][0] !== av[1][0] && av[0][1] === av[1][1] && av[0][2] === av[1][2], av);
    const lar = await page.evaluate(() => { const e = document.createElement('b'); e.style.cssText = 'color:var(--txt-orange)'; document.body.appendChild(e); const a = getComputedStyle(e).color; gnTema.destaque('loja'); const b = getComputedStyle(e).color; gnTema.destaque(''); e.remove(); return [a, b]; });
    check(n + 'letra laranja de aviso não vira a cor da loja', lar[0] === lar[1], lar);
    await page.evaluate(() => { gnTema.escolher('metal-claro'); dispatchEvent(new Event('beforeprint')); }); const imp = (await est(page)).ac;
    await page.evaluate(() => dispatchEvent(new Event('afterprint')));
    check(n + 'imprimir sai sem metal e volta depois', imp === null && (await est(page)).ac === 'metal', imp);
    check(n + 'nada passa da largura', (await est(page)).sobra <= 0, await est(page));
    check(n + 'nada gravado no banco, nenhum erro', !escritas.length && !erros.length, [escritas, erros]);
    await ctx.close();
  }

  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
