// 🔎 Painel › Operação › Conferência (28/12/2026): caixa, mercadoria e carnes que não batem. A conta é provada em
// tests/sql/conferencia_teste.sql; aqui, a tela. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 900)); };
const C = (loja, cadeia, tipo, ref, dia, peso, dados, achado) => ({ id: [loja, cadeia, tipo, ref].join('|'), loja, cadeia, tipo, ref, dia, peso, dados, achado_em: achado || '2026-12-29T07:50:00Z', ok_por: null, resolvido_em: null });
const base = () => ({ rodada: { em: '2026-12-29T07:50:00Z', dias_caixa: 129, lojas: 10 }, resolvidos: 2, casos: [
  C('BANGU', 'caixa', 'sistema', '2026-12-20', '2026-12-20', 7000, { app: 39000, outro: 32000 }),
  C('CAXIAS', 'caixa', 'sistema', '2026-12-26', '2026-12-26', 60, { app: 100, outro: 160 }, '2026-12-18T07:50:00Z'),
  C('GUARULHOS', 'caixa', 'gorjetas', '2026-12-14', '2026-12-14', 5.49, { app: 395.13, outro: 400.62 }),
  C('BANGU', 'caixa', 'checklist', '2026-12-21', '2026-12-21', 200, { app: 900, outro: 900 }),
  C('CAXIAS', 'mercadoria', 'dobro', '839', '2026-12-23', 425, { app: 850, outro: 425, lancada: true, itens: [{ p: 'Batata <b>', q: 45 }] }),
  C('PEDREIRA', 'mercadoria', 'maior', '875', '2026-12-23', 2000, { app: 2300, outro: 300 }),
  C('BOULEVARD', 'carnes', 'carnes', '2026-12-21 carne_seca', '2026-12-27', 954, { app: 21.211, outro: 0, nota: 21.211, corte: 'carne_seca', semana: '2026-12-21' })] });
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const larg of [390, 320]) {
    const T = larg + 'px: ', pedidos = []; let falha = false, D = base();
    const ctx = await browser.newContext({ viewport: { width: larg, height: 860 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-29T17:00:00');
    const manda = (r, s, b) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
    await ctx.route('**/rest/v1/**', r => manda(r, 200, []));
    await ctx.route('**/rest/v1/rpc/gn_conferencia_*', r => {
      const fn = r.request().url().split('/').pop(), b = JSON.parse(r.request().postData()); pedidos.push([fn, b]);
      if (falha) return manda(r, 500, { message: 'fora' });
      if (fn === 'gn_conferencia_ok') { D.casos.find(x => x.id === b.p_id).ok_por = b.p_ok ? 'P' : null; return manda(r, 200, true); }
      if (fn === 'gn_conferencia_agora') D.casos = D.casos.filter(x => x.tipo !== 'dobro');
      manda(r, 200, D);
    });
    const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.addInitScript(() => { try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => window.__semCopia ? Promise.reject(1) : (window.__copiado = t, Promise.resolve()) } }); } catch (e) {} });
    await page.goto('file://' + (process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html')));
    await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashTab', 'DASH_GRUPOS', 'masterLoja'], ['renderDashboard', '_setDashTab', '_buildConferenciaPanel']);
    const espera = ms => new Promise(z => setTimeout(z, ms || 200)), txt = () => page.evaluate(() => (document.querySelector('#dash-section .gc') || {}).innerText || '');
    const entra = (cargo, cracha) => page.evaluate(({ cargo, cracha }) => {
      session = { id: 1, nome: 'P', cargo, loja: 'GERAL', permissoes: { master: cargo === 'mestre' } }; masterLoja = null;
      if (cracha) localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 't1', usuario_id: 1 })); else localStorage.removeItem('gn_cracha_v1');
      const l = document.getElementById('login-screen'); if (l) l.style.display = 'none';
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _dashFat = {}; _dashFatPrev = {}; _dashPer = 'sem'; window.gnConferencia._zerar(); _setDashTab('cadeias');
    }, { cargo, cracha });

    await entra('supervisor', true); await espera();
    check(T + 'supervisor não vê e nada é pedido ao banco', /Só o mestre/.test(await txt()) && !pedidos.length);
    await entra('mestre', false); await espera();
    check(T + 'mestre sem crachá: pede a senha, sem abrir janela sozinho', /Confirme a sua senha/.test(await txt()) && !pedidos.length);
    await entra('mestre', true); await espera();
    let t = await txt();
    check(T + 'vai com o crachá e diz quando rodou, na hora de Brasília', pedidos[0][0] === 'gn_conferencia_listar' && pedidos[0][1].p_token === 't1' && /Última: 29\/12 às 04h50/.test(t), t.slice(0, 200));
    check(T + 'resumo das três cadeias', /4 casos/.test(t) && /2 diferenças com o Check-list ou as Gorjetas/.test(t) && /2 dias têm mais de R\$ 50/.test(t) && /2 notas/.test(t) && /1 parece recebida em dobro e 1 tem mais/.test(t) && /em 1 loja\b/.test(t), t.slice(0, 700));
    const ids = await page.$$eval('.gc [data-gcid]', e => e.map(x => x.dataset.gcid));
    check(T + 'há mais de 7 dias vai para o topo; depois, o maior; três por assunto', ids[0] === 'CAXIAS|caixa|sistema|2026-12-26' && ids[1] === 'BANGU|caixa|sistema|2026-12-20' && ids.length === 6 && /Sem resolver há 11 dias/.test(t), ids);
    check(T + 'as duas pontas e o que fazer', /App com R\$ 7\.000,00 a mais que o sistema/.test(t) && /App com R\$ 60,00 a menos/.test(t) && /R\$ 39\.000,00/.test(t) && /Batata <b>: parece recebido em dobro/.test(t) && /21,21 kg/.test(t) && /falta confirmar na Entrega/.test(t), t);
    await page.click('[data-gc="todos"]'); await espera(100);
    check(T + '"Ver mais" abre o resto', /Repique do Caixa diferente das Gorjetas/.test(await txt()));

    await page.selectOption('[data-gcs="loja"]', 'BANGU'); await espera(100); t = await txt();
    check(T + 'loja escolhida: só os casos dela', !/Caxias\n/.test(t.split('Conferência')[0]) && (await page.$$('.gc [data-gcid]')).length === 2 && /divisão entre salão e delivery/.test(t), t.slice(0, 500));
    await page.click('[data-gc="copia"]'); await espera(100);
    const msg = await page.evaluate(() => window.__copiado);
    check(T + 'mensagem da loja, só com o que é dela', /Conferência — Bangu/.test(msg) && /R\$ 39\.000,00/.test(msg) && !/Batata|Caxias/.test(msg) && /copiada ✓/.test(await txt()), msg);
    await page.evaluate(() => { window.__semCopia = 1; }); await page.click('[data-gc="copia"]'); await espera(100);
    check(T + 'sem permissão de copiar: o texto aparece para copiar à mão', await page.evaluate(() => /Bangu/.test((document.querySelector('.gc textarea') || {}).value || '')));

    await page.click('[data-gcid^="BANGU|caixa|sistema"] [data-gc="ok"]'); await espera();
    const pk = pedidos[pedidos.length - 1];
    check(T + '"Está certo" grava com o crachá e tira da lista', pk[0] === 'gn_conferencia_ok' && pk[1].p_ok === true && pk[1].p_token === 't1' && !(await page.$('[data-gcid^="BANGU|caixa|sistema"]')) && /1 caso marcado como certo/.test(await txt()), pk);
    await page.click('.gc summary'); await page.click('[data-gc="volta"]'); await espera();
    check(T + '"Voltar" devolve o caso', !!(await page.$('[data-gcid^="BANGU|caixa|sistema"]')) && pedidos[pedidos.length - 1][1].p_ok === false);
    falha = true; await page.click('[data-gcid^="BANGU|caixa|sistema"] [data-gc="ok"]'); await espera();
    check(T + 'não gravou: diz, e o caso continua', /Não gravou/.test(await txt()) && !!(await page.$('[data-gcid^="BANGU|caixa|sistema"]')));
    falha = false;
    await page.selectOption('[data-gcs="loja"]', ''); await page.click('[data-gc="agora"]'); await espera();
    t = await txt();
    check(T + '"Conferir agora" roda no banco e atualiza', pedidos[pedidos.length - 1][0] === 'gn_conferencia_agora' && !/Batata/.test(t) && !/Não gravou/.test(t), t.slice(0, 300));
    const larguras = await page.evaluate(() => { const s = document.querySelector('.gc'); return { sobra: s.scrollWidth - s.clientWidth, altos: [...s.querySelectorAll('button')].map(b => b.getBoundingClientRect().height), letra: Math.min(...[...s.querySelectorAll('*')].filter(e => e.innerText).map(e => parseFloat(getComputedStyle(e).fontSize))) }; });
    check(T + 'nada passa da largura, botões de 44 px e letra de 13 px ou mais', larguras.sobra <= 0 && larguras.altos.every(a => a >= 44) && larguras.letra >= 13, larguras);
    if (process.env.FOTO && larg === 390) await (await page.$('.gc')).screenshot({ path: process.env.FOTO });
    D = { rodada: null, resolvidos: 0, casos: [] }; await entra('mestre', true); await espera();
    check(T + 'sem caso: tudo certo nas três', ((await txt()).match(/tudo certo/g) || []).length === 3 && /Ainda não rodou/.test(await txt()));
    falha = true; await entra('mestre', true); await espera();
    check(T + 'banco fora: diz que não carregou, não "tudo certo"', /Não deu para carregar/.test(await txt()) && !/tudo certo/.test(await txt()));
    check(T + 'sem erro de JavaScript', !erros.length, erros);
    await ctx.close();
  }
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' FALHA(S)'); process.exit(falhou ? 1 : 0);
})();
