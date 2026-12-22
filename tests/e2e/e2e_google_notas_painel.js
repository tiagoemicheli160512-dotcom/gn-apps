// ⭐ Notas do Google: colar no Painel e ver na Home da loja (22/12/2026). Pedido do dono; ele viu a
// prévia e escolheu "Montar assim".
//
// O banco aqui é um faz de conta com as MESMAS regras da migração 20261222220000 (o corte do "só
// mestre" de verdade é provado em tests/sql/google_notas_teste.sql). O que esta suíte cobra:
//  - Painel › Operação › ⭐ Google abre sem a barra de período; mestre cola, confere e salva; supervisor
//    não tem "Colar o dia";
//  - nada é gravado antes do Salvar; loja estranha ou sem nota trava o botão; corrigir, trocar quem
//    vê, desfazer e colar de novo o mesmo dia; o texto digitado sobrevive ao redesenho do Painel;
//  - erro do banco: mostra e não perde a conferência; dois toques no Salvar = uma gravação;
//  - Home: gerente vê a nota com a data e, ao tocar, a gaveta com recentes, sem o ponto só de mestre;
//    sem crachá, sem nota, nota velha ou banco fora = só o link do Maps, sem pedir senha;
//  - cabe em 320 e 390 px, sem erro de página.
// Contraprova: no origin/main não existe gnGooglePainel — a suíte para no primeiro passo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };
// Texto inventado, no formato do resumo de verdade (repositório público).
const TEXTO = `✅ Capítulo 12 pronto!\n\nResumo das avaliações do Google (22/12):\n\n⭐ *Norte Shopping — 4,1 · 210* (+2)\n- 5★ elogiando a música\n- 1★: cliente maltratado por um gerente\n⭐ *Bangu — 4,7 · 1.249* (sem novidade)\n⭐ *Loja da Dutra — 4,3 · 377* (sem novidade)\n⭐ *Pedreira* (+1)\n- 2★ banheiro sujo\n\nO ponto de atenção é o Norte.`;
const PESSOAS = { t1: { cargo: 'mestre', loja: 'GERAL' }, t2: { cargo: 'gerente', loja: 'NORTE SHOPPING' }, t3: { cargo: 'supervisor', loja: 'GERAL' }, t4: { cargo: 'gerente', loja: 'CAXIAS' } };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const larg of [390, 320]) {
    const T = larg + 'px: ';
    const banco = { notas: {}, gerais: {}, lotes: {}, salvar: 0, listar: 0, falha: false, semFuncao: false };
    const ctx = await browser.newContext({ viewport: { width: larg, height: 860 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-22T10:00:00');
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await ctx.route('**/rest/v1/rpc/gn_google_notas_*', async r => {
      const fn = r.request().url().split('/rpc/')[1], b = JSON.parse(r.request().postData() || '{}'), q = PESSOAS[b.p_token];
      const manda = (status, corpo) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
      if (banco.semFuncao) return manda(404, { code: 'PGRST202', message: 'Could not find the function' });
      if (!q) return manda(401, { code: '28000', message: 'Sessão expirada' });
      const m = q.cargo === 'mestre';
      if (fn === 'gn_google_notas_listar') {
        banco.listar++;
        const ls = Object.values(banco.notas).filter(n => q.loja === 'GERAL' || n.loja === q.loja);
        return manda(200, { notas: ls.map(n => ({ ...n, ocultas: m ? 0 : n.pontos.filter(p => p.so).length, pontos: m ? n.pontos : n.pontos.filter(p => !p.so).map(({ so, ...p }) => p) })), gerais: m ? Object.entries(banco.gerais).map(([data, geral]) => ({ data, geral })) : [] });
      }
      if (!m) return manda(403, { code: '42501', message: 'Só mestre grava as notas do Google.' });
      if (fn === 'gn_google_notas_salvar') {
        await new Promise(s => setTimeout(s, 60));
        if (banco.falha) return manda(500, { message: 'banco fora' });
        banco.salvar++; const lote = 'lote' + banco.salvar; banco.lotes[lote] = JSON.stringify([banco.notas, banco.gerais]);
        b.p_itens.forEach(x => { banco.notas[x.loja + '|' + b.p_data] = { ...x, data: b.p_data, em: '2026-12-22T13:00:00Z' }; });
        if (b.p_geral) banco.gerais[b.p_data] = b.p_geral;
        return manda(200, lote);
      }
      [banco.notas, banco.gerais] = JSON.parse(banco.lotes[b.p_lote]); return manda(200, 1);
    });
    const page = await ctx.newPage();
    const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashTab', 'DASH_GRUPOS', 'masterLoja', '_googleHomeNota'], ['renderDashboard', '_setDashTab', '_renderGoogleHome', '_homeTileToggle', '_buildGooglePanel']); break; }
      catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta a aba Google)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
    }
    const espera = ms => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 150);
    const txt = sel => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
    const PN = '#dash-section .gg-p';
    const toca = async (a, v, raiz) => { const f = await page.evaluate(({ a, v, raiz }) => { const b = [...document.querySelectorAll((raiz || '') + ' [data-gg="' + a + '"]')].find(x => v == null || x.getAttribute('data-v') === v); if (!b || b.disabled) return false; b.click(); return true; }, { a, v, raiz }); await espera(); return f; };
    const poe = (id, v) => page.evaluate(({ id, v }) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'date' ? 'change' : 'input', { bubbles: true })); }, { id, v });
    const cabe = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const entra = (id, cargo, token) => page.evaluate(({ id, cargo, token }) => {
      session = { id, nome: 'P' + id, cargo, loja: 'GERAL', permissoes: { master: cargo === 'mestre' } }; masterLoja = null;
      if (token) localStorage.setItem('gn_cracha_v1', JSON.stringify({ token, usuario_id: id })); else localStorage.removeItem('gn_cracha_v1');
      document.getElementById('login-screen') && (document.getElementById('login-screen').style.display = 'none');
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _dashFat = {}; _dashFatPrev = {}; _dashPer = 'sem'; window.gnGooglePainel._zerar();
      _setDashTab('google');
    }, { id, cargo, token });

    // ── Mestre: vazio, colar, conferir ───────────────────────────────────────────────────
    await entra(1, 'mestre', 't1'); await espera(300);
    let s = await txt(PN);
    check(T + 'aba abre: sem nota guardada, todas "Sem informação"', /Nenhuma nota guardada/.test(s) && (s.match(/Sem informação/g) || []).length === 11, s);
    check(T + 'fica em Operação e sem a barra de período', await page.evaluate(() => _dashGrupoDe('google').g === 'operacao' && !document.querySelector('#dash-section .period-label')));
    check(T + 'Campo Grande (inativa) fora, Maglia à parte', !/Campo Grande/.test(s) && /Fora da médiaMaglia/.test(s), s);
    await toca('aba', 'colar');
    check(T + 'sem texto não lê', !(await toca('ler')));
    await poe('gg-txt', TEXTO);
    await page.evaluate(() => renderDashboard());
    check(T + 'o texto colado sobrevive ao redesenho do Painel', await page.evaluate(t => document.getElementById('gg-txt').value === t, TEXTO));
    await toca('ler'); s = await txt(PN);
    check(T + 'conferência: 2 lidas, nada gravado', /^LojasColar o dia2lojas lidas/.test(s) && banco.salvar === 0, s);
    check(T + 'mostra o que não usou e quem não veio', /1 trecho não usado/.test(s) && /Sem nota neste texto:.*Caxias/.test(s), s);
    check(T + 'loja estranha trava o Salvar', /Não reconheci esta loja/.test(s) && !(await toca('salvar')));
    check(T + 'nada passa da largura na conferência', await cabe() <= 0, await cabe());
    await poe('gg-liga0', 'GUARULHOS'); await espera(); s = await txt(PN);
    check(T + 'ligada a Guarulhos; falta a nota da Pedreira', /Guarulhos/.test(s) && /Não achei a nota/.test(s) && /Preencha 1 nota/.test(s) && !(await toca('salvar')), s);
    await toca('edita', 'PEDREIRA'); await poe('gg-en', '9'); await toca('okedita');
    check(T + 'nota 9 é recusada', /vai de 1 a 5/.test(await txt(PN)) && !!(await txt('#dash-section #gg-ep0')));
    await poe('gg-en', '4,3'); await page.evaluate(() => renderDashboard());
    check(T + 'o que está sendo corrigido sobrevive ao redesenho', await page.evaluate(() => document.getElementById('gg-en').value) === '4,3');
    await toca('okedita');
    const sos = () => page.evaluate(() => [...document.querySelectorAll('#dash-section .gg-qv')].map(b => b.getAttribute('data-v') + ':' + b.classList.contains('so')).join());
    check(T + 'crítica à gerência já vem só mestre', /NORTE SHOPPING\|0:false,NORTE SHOPPING\|1:true/.test(await sos()) && /PEDREIRA\|0:false/.test(await sos()), await sos());
    await toca('quem', 'PEDREIRA|0');
    check(T + 'um toque muda quem vê', /PEDREIRA\|0:true/.test(await sos()), await sos());
    await toca('quem', 'PEDREIRA|0');

    // ── Salvar: erro, dois toques, sucesso ───────────────────────────────────────────────
    banco.falha = true; await toca('salvar'); await espera(200); s = await txt(PN);
    check(T + 'banco fora: avisa e mantém a conferência', /banco fora/.test(s) && /Salvar 4 lojas/.test(s) && banco.salvar === 0, s);
    banco.falha = false;
    await page.evaluate(() => { const b = document.querySelector('#dash-section [data-gg="salvar"]'); b.click(); b.click(); }); await espera(350);
    s = await txt(PN);
    check(T + 'dois toques gravam uma vez só', banco.salvar === 1 && /4lojas atualizadas/.test(s), banco.salvar + ' ' + s);
    const n = banco.notas['NORTE SHOPPING|2026-12-22'] || {};
    check(T + 'gravou o certo, sem o texto colado', n.nota === 4.1 && n.total === 210 && n.novas === 2 && n.pontos.length === 2 && n.pontos[1].so === true && !JSON.stringify(banco.notas).includes('Capítulo') && !banco.notas['CAXIAS|2026-12-22'], n);
    check(T + 'recado geral guardado', /ponto de atenção é o Norte/.test(banco.gerais['2026-12-22'] || ''));
    await toca('aba', 'lojas'); s = await txt(PN);
    check(T + 'Lojas: média sem a Maglia, crítica nova e recado', /4,4.*Média de 4 lojas/.test(s) && /2 lojas com crítica nova/.test(s) && /Recado do resumo/.test(s), s);
    check(T + 'nada passa da largura em Lojas', await cabe() <= 0, await cabe());

    // ── Ficha e correção ────────────────────────────────────────────────────────────────
    await toca('abre', 'NORTE SHOPPING'); s = await txt('#gg-folha');
    check(T + 'ficha: mestre vê o ponto só de mestre, com a etiqueta', /maltratado/.test(s) && /Só mestre/.test(s) && /Ver no Google Maps/.test(s), s);
    check(T + 'ficha cabe na largura', await page.evaluate(() => { const f = document.querySelector('#gg-folha .f'); return f.scrollWidth - f.clientWidth; }) <= 0);
    await toca('corrige', null, '#gg-folha'); await poe('gg-en', '4,2'); await toca('okficha', null, '#gg-folha'); await espera(350);
    check(T + 'corrigir na ficha grava só aquela loja', banco.salvar === 2 && banco.notas['NORTE SHOPPING|2026-12-22'].nota === 4.2 && banco.notas['NORTE SHOPPING|2026-12-22'].pontos.length === 2 && banco.gerais['2026-12-22'] && /^.*4,2/.test(await txt('#gg-folha')), await txt('#gg-folha'));
    await toca('fecha', null, '#gg-folha'); await espera(300);
    check(T + '✕ fecha a ficha', (await txt('#gg-folha')) === null);

    // ── Mesmo dia de novo e desfazer ─────────────────────────────────────────────────────
    await toca('aba', 'colar'); await toca('outro'); await poe('gg-txt', '⭐ Bangu — 4,2 · 1.250 (+1)'); await toca('ler'); s = await txt(PN);
    check(T + 'mesmo dia: avisa que só troca a loja que veio, e a queda grande', /Já existe resumo de 22\/12/.test(s) && /1 loja que veio/.test(s), s);
    await toca('salvar'); await espera(350);
    check(T + 'trocou só a Bangu', banco.notas['BANGU|2026-12-22'].nota === 4.2 && banco.notas['NORTE SHOPPING|2026-12-22'].nota === 4.2);
    await toca('desfaz'); await espera(300);
    check(T + 'Desfazer volta a Bangu', banco.notas['BANGU|2026-12-22'].nota === 4.7 && banco.notas['NORTE SHOPPING|2026-12-22'].nota === 4.2);
    await poe('gg-txt', '<img src=x onerror="window._x=1">: 4,2'); await toca('ler');
    check(T + 'texto colado nunca vira HTML', await page.evaluate(() => !document.querySelector('#dash-section .gg-p img') && !window._x));
    await toca('voltar');

    // ── Supervisor e sem crachá ──────────────────────────────────────────────────────────
    await entra(3, 'supervisor', 't3'); await espera(300); s = await txt(PN);
    check(T + 'supervisor vê as lojas, sem Colar nem recado', /Média de 4 lojas/.test(s) && !/Colar/.test(s) && !/Recado/.test(s), s);
    await toca('abre', 'NORTE SHOPPING'); s = await txt('#gg-folha');
    check(T + 'supervisor não vê o ponto só de mestre nem Corrigir', !/maltratado/.test(s) && /Mais 1 avaliação no Google Maps/.test(s) && !/Corrigir/.test(s), s);
    await toca('fecha', null, '#gg-folha'); await espera(300);
    await entra(1, 'mestre', null); await espera(300);
    check(T + 'sem crachá: botão de confirmar senha, sem abrir o quadro sozinho', /Confirmar senha/.test(await txt(PN)) && await page.evaluate(() => !document.getElementById('gn-cracha-senha')));

    // ── Home da loja ────────────────────────────────────────────────────────────────────
    const home = async (id, loja, token) => {
      await page.evaluate(({ id, loja, token }) => {
        document.getElementById('dash-section').style.display = 'none'; _homeTileAberto = null; _googleHomeDados = null; masterLoja = null; window._abertos = []; window.open = u => { window._abertos.push(u); return {}; };
        if (token) localStorage.setItem('gn_cracha_v1', JSON.stringify({ token, usuario_id: id })); else localStorage.removeItem('gn_cracha_v1');
        window._s = { id, nome: 'P', loja, cargo: 'gerente' }; session = window._s; _renderGoogleHome(true, window._s, false); _homeOrganizar();
      }, { id, loja, token }); await espera(300);
      return txt('#home-sec-resultado .home-tile[data-tile="google"]');
    };
    const tocaTile = async () => { await page.evaluate(() => document.querySelector('#home-sec-resultado .home-tile[data-tile="google"]').click()); await espera(); return page.evaluate(() => ({ mapa: window._abertos.length, aberta: document.getElementById('home-num').classList.contains('on'), t: document.getElementById('google-home-card').textContent.replace(/\s+/g, ' '), larg: (f => f.scrollWidth - f.clientWidth)(document.querySelector('#home-num .fl')), a: (document.querySelector('#google-home-card a') || {}).href })); };
    let t = await home(2, 'NORTE SHOPPING', 't2');
    check(T + 'gerente: quadradinho com nota e data', /4,2 ★/.test(t) && /hoje, 22\/12/.test(t) && /2 novas/.test(t), t);
    let e = await tocaTile();
    check(T + 'tocar abre a gaveta, com o botão do Maps', e.aberta && e.mapa === 0 && /elogiando a música/i.test(e.t) && /google\.com\/maps\/search/.test(e.a || ''), e);
    check(T + 'gerente não recebe a crítica à gerência', !/maltratado|Só mestre/.test(e.t) && /Mais 1 avaliação no Google Maps/.test(e.t), e.t);
    check(T + 'gaveta cabe na largura', e.larg <= 0, e.larg);
    await page.evaluate(() => _homeTileFechar()); await espera(300);
    t = await home(4, 'CAXIAS', 't4'); e = await tocaTile();
    check(T + 'loja sem nota: só o link, direto pro Maps', /Avaliações/.test(t) && e.mapa === 1 && !e.aberta, t);
    t = await home(2, 'NORTE SHOPPING', null); e = await tocaTile();
    check(T + 'sem crachá: só o link, sem pedir senha', /Avaliações/.test(t) && e.mapa === 1 && await page.evaluate(() => !document.getElementById('gn-cracha-senha')), t);
    banco.semFuncao = true; t = await home(2, 'NORTE SHOPPING', 't2'); e = await tocaTile(); banco.semFuncao = false;
    check(T + 'função fora do banco: só o link, como antes', /Avaliações/.test(t) && e.mapa === 1, t);
    const velha = banco.notas['NORTE SHOPPING|2026-12-22']; delete banco.notas['NORTE SHOPPING|2026-12-22'];
    banco.notas['NORTE SHOPPING|2026-12-19'] = { ...velha, data: '2026-12-19' }; t = await home(2, 'NORTE SHOPPING', 't2');
    check(T + 'nota de 3 dias mostra a data e a idade', /nota de 19\/12, há 3 dias/.test(t) && !/novas/.test(t), t);
    delete banco.notas['NORTE SHOPPING|2026-12-19']; banco.notas['NORTE SHOPPING|2026-12-14'] = { ...velha, data: '2026-12-14' }; t = await home(2, 'NORTE SHOPPING', 't2');
    check(T + 'nota de 8 dias não vai pro quadradinho', /Avaliações/.test(t), t);
    const antes = banco.listar; await page.evaluate(() => { for (let i = 0; i < 5; i++) _renderGoogleHome(true, window._s, false); }); await espera();
    check(T + 'redesenhar a Home não busca de novo', banco.listar === antes, banco.listar - antes);
    check(T + 'nenhum erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
