// Gorjetas Mestra: menu de baixo no celular (prévia aprovada em 26/12/2026). Tudo inventado.
const C = require('../_env');
const { chromium } = require('playwright');
const MES = process.env.ARQ_MESTRA || C.pub('gn-comissoes-mestra.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const f = (i, nome, d) => ({ id: i, nome, setor: 'SALÃO', tipo: 'CLT / MENSALISTA', dias: d || Array(7).fill('PRESENTE') });
const FALTA = ['FALTA', 'FALTA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'];
const ad = v => ({ 49: { funcs: [f(1, 'ANA'), f(2, 'BIA', FALTA)], brutos: Array(7).fill(v), dist: 'SIM' }, 50: { funcs: [f(1, 'ANA'), f(2, 'BIA', FALTA)], brutos: Array(7).fill(v), dist: 'SIM' } });
const LOJAS = ['BANGU', 'CAXIAS', 'SAO_GONCALO', 'NORTE', 'BOULEVARD', 'RANCHO', 'PEDREIRA', 'NOVA_AMERICA', 'ITAQUERA', 'GUARULHOS', 'MAGLIA'];
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const abre = async (largura, antigo) => {
    const ctx = await b.newContext({ viewport: { width: largura, height: 740 }, isMobile: largura < 768, hasTouch: largura < 768, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-12-26T14:00:00');
    await ctx.addInitScript(a => {
      if (location.protocol === 'about:') return;
      if (!localStorage.getItem('_ja')) { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'T', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true }, ts: Date.now() })); localStorage.setItem('_ja', '1'); }
      localStorage.setItem('gn_ms_menu', a ? 'antigo' : 'novo'); localStorage.setItem('gn_gj_folha', 'novo'); localStorage.setItem('gn_aviso_guia_v1', '1');
    }, !!antigo);
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()); let x = [];
      if (/gn_usuarios_publico/.test(u)) x = [{ id: 1, nome: 'T', cargo: 'mestre', loja: 'GERAL', ativo: true, permissoes: { master: true } }];
      else if (/gn_lojas_status/.test(u)) x = [{ loja_slug: 'campo_grande', ativa: false, desde: '2026-12-10' }];
      else if (/gn_comissoes\?/.test(u)) { const m = /loja=eq\.([A-Z_]+)/.exec(u); x = (m ? [m[1]] : LOJAS).map((l, i) => ({ loja: l, rev: 1, all_data: ad(1000 - LOJAS.indexOf(l) * 50), updated_at: '2026-12-26T10:00:00Z' })); }
      else if (/gn_comissoes_auditoria/.test(u)) x = Array.from({ length: 45 }, (_, i) => ({ id: i, loja: 'BANGU', usuario: 'U' + i, acao: 'X', detalhes: {}, criado_em: '2026-12-26T10:00:00Z' }));
      r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) });
    });
    const p = await ctx.newPage(); p.erros = []; p.on('dialog', d => d.dismiss().catch(() => {}));
    await p.goto('about:blank'); p.on('pageerror', e => p.erros.push(String(e))); await p.goto('file://' + MES);
    await p.waitForFunction(() => { try { return document.getElementById('app').style.display !== 'none' && !!allDataPorLoja.GUARULHOS && document.querySelector('#content .kpi'); } catch (e) { return false; } }, null, { timeout: 25000 }); await p.waitForTimeout(500);
    return p;
  };
  const ve = p => p.evaluate(() => {
    const v = q => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; };
    const m = document.getElementById('mnm-menu'), r = m && m.getBoundingClientRect();
    return { tab: state.tab, loja: state.lojaAtiva, sem: state.semIdx, menu: v('#mnm-menu'), pe: r && Math.round(r.bottom), tiraAbas: v('#tab-bar'), fila: v('#loja-bar'), volta: v('#mnm-volta') ? document.querySelector('#mnm-volta b').textContent : '', semana: v('#mnm-semana'), semanaVelha: v('#content .wnav'),
      din: v('#mnm-din'), lista: v('#mnm-lista'), conteudo: v('#content'), aceso: (document.querySelector('#mnm-menu [aria-current]') || {}).dataset?.ir, rol: Math.round(document.getElementById('content').scrollTop), larg: document.documentElement.scrollWidth, txt: document.getElementById('content').innerText.replace(/\s+/g, ' ') };
  });
  const vai = async (p, a) => { await p.tap(`#mnm-menu [data-ir="${a}"]`); await p.waitForTimeout(250); return ve(p); };

  for (const W of [360, 320]) {
    const p = await abre(W); let r = await ve(p);
    check(W + ': abre na Rede, com menu no pé e sem as duas filas do topo', r.menu && r.pe === 740 && r.aceso === 'consolidado' && !r.tiraAbas && !r.fila && r.semana && !r.semanaVelha, r);
    const l = [r]; for (const a of ['ranking', 'frequencia', 'financeiro', 'mais']) l.push(await vai(p, a));
    check(W + ': os 5 botões levam cada um à sua tela', l.map(x => x.aceso).join() === 'consolidado,ranking,frequencia,financeiro,mais' && l.slice(0, 4).map(x => x.tab).join() === 'consolidado,ranking,frequencia,financeiro' && l[4].lista && !l[4].conteudo, l.map(x => [x.aceso, x.tab, x.lista]));
    check(W + ': nada passa da largura da tela', l.every(x => x.larg <= W), l.map(x => x.larg));
    if (W === 320) { check('320: sem erro de JavaScript', !p.erros.length, p.erros); await p.context().close(); continue; }

    // Semana
    await vai(p, 'consolidado'); await p.tap('#mnm-semana [data-sem="-1"]'); await p.waitForTimeout(400); r = await ve(p);
    check('a seta troca a semana e o seletor acompanha', r.sem === 49 && await p.$eval('#mnm-semana select', s => s.value) === '49', r.sem);
    const opt = await p.$eval('#mnm-semana select', s => s.selectedOptions[0].text); check('a semana aparece com as duas datas', /^S\d\d · \d\d\/\d\d a \d\d\/\d\d$/.test(opt), opt);
    r = await vai(p, 'ranking'); check('a semana escolhida vale nas outras telas', r.sem === 49 && r.semana, r);
    await p.tap('#mnm-semana [data-sem="1"]'); await p.waitForTimeout(400);

    // Loja: abre, volta no mesmo ponto, pelo ‹ e pelo voltar do celular
    await p.evaluate(() => { document.getElementById('content').scrollTop = 180; });
    const antes = (await ve(p)).rol, abreLoja = async i => { await p.evaluate(i => document.querySelectorAll('#content .rank-row')[i].click(), i); await p.waitForTimeout(300); return ve(p); };
    r = await abreLoja(4); check('tocar na loja abre o detalhe dela, do começo, com o nome em cima', antes > 100 && r.tab === 'loja' && r.volta === 'Boulevard' && r.rol === 0 && r.aceso === 'ranking' && !r.fila, r);
    await p.tap('#mnm-volta button'); await p.waitForTimeout(300); r = await ve(p);
    check('‹ volta para a lista, no mesmo ponto', r.tab === 'ranking' && r.rol === antes && !r.volta, r);
    await abreLoja(4); await p.goBack().catch(() => {}); await p.waitForTimeout(400); r = await ve(p);
    check('o voltar do celular também, sem sair do app', r.tab === 'ranking' && r.rol === antes && /mestra/.test(p.url()), r);
    await vai(p, 'consolidado'); await p.evaluate(() => document.querySelectorAll('#content .cons-card')[1].click()); await p.waitForTimeout(300); r = await ve(p);
    await p.tap('#mnm-volta button'); await p.waitForTimeout(300); const r2 = await ve(p);
    check('loja aberta pela Rede volta para a Rede', r.volta === 'Caxias' && r2.tab === 'consolidado', { r: r.volta, t: r2.tab });
    await vai(p, 'ranking'); await abreLoja(0);
    await p.evaluate(() => document.querySelector('#content [data-rf="func"] .fc-top, #content [data-rf="func"] .rf-cab').click()); await p.waitForTimeout(500);
    const folha = await p.evaluate(() => document.getElementById('gj-folha').classList.contains('on')); await p.goBack().catch(() => {}); await p.waitForTimeout(400);
    const s1 = await p.evaluate(() => ({ f: document.getElementById('gj-folha').classList.contains('on'), t: state.tab })); await p.goBack().catch(() => {}); await p.waitForTimeout(400); r = await ve(p);
    check('pessoa por cima da loja: um voltar por vez', folha && !s1.f && s1.t === 'loja' && r.tab === 'ranking', { folha, s1, t: r.tab });

    // Lojas que só existiam na fila do topo
    const outras = await p.$$eval('.mnm-outras button', e => e.map(x => x.textContent));
    check('inativa, Maglia e a de teste continuam alcançáveis', outras.length === 3 && /Maglia/.test(outras.join()) && /Campo Grande/.test(outras.join()) && /Teste/.test(outras.join()), outras);
    await p.evaluate(() => [...document.querySelectorAll('.mnm-outras button')].find(b => /Maglia/.test(b.textContent)).click()); await p.waitForTimeout(400); r = await ve(p);
    check('e abrem o detalhe', r.tab === 'loja' && r.loja === 'MAGLIA' && /Maglia/.test(r.volta), r);

    // Dinheiro
    r = await vai(p, 'financeiro'); check('Dinheiro abre no CMV com a chave', r.din && !r.semana && /CMV/.test(r.txt), r);
    await p.tap('#mnm-din [data-ir="resumo"]'); await p.waitForTimeout(300); r = await ve(p);
    check('Mês mostra o Resumo Mensal', r.tab === 'resumo' && r.din && r.aceso === 'financeiro' && /BRUTO POR LOJA/i.test(r.txt), r);

    // Mais
    await vai(p, 'mais'); const selo = await p.evaluate(() => ({ m: (document.querySelector('#mnm-menu i') || {}).textContent, t: (document.querySelector('#tab-bar .tab span') || {}).textContent }));
    check('o número de alertas é o mesmo da aba', selo.m && selo.m === selo.t, selo);
    await p.tap('#mnm-lista [data-ir="alertas"]'); await p.waitForTimeout(300); r = await ve(p);
    check('Alertas abre com voltar', r.tab === 'alertas' && r.volta === 'Alertas' && r.aceso === 'mais' && !r.semana, r);
    await p.goBack().catch(() => {}); await p.waitForTimeout(400); r = await ve(p); check('voltar leva à lista do Mais', r.lista && !r.volta, r);
    await p.tap('#mnm-lista [data-ir="whatsapp"]'); await p.waitForTimeout(300); const w1 = await ve(p); await p.evaluate(() => setWhaTipo('loja')); const w2 = await ve(p);
    await p.evaluate(() => [...document.querySelectorAll('#loja-bar button')].find(b => b.textContent === 'Pedreira').click()); await p.waitForTimeout(200); const w3 = await ve(p);
    check('WhatsApp: a fila de lojas só no Loja Detalhe, e escolhe a loja', !w1.fila && w2.fila && w3.tab === 'whatsapp' && /Pedreira/i.test(w3.txt), [w1.fila, w2.fila, w3.txt.slice(0, 200)]);
    await vai(p, 'mais'); await p.tap('#mnm-lista [data-ir="auditoria"]'); await p.waitForTimeout(600);
    const n = () => p.evaluate(() => [...document.querySelectorAll('#content .alert')].filter(e => e.getClientRects().length).length), a1 = await n(), bt = () => p.$('.mnm-aud-mais');
    await (await bt()).tap(); const a2 = await n(); await (await bt()).tap(); const a3 = await n();
    check('Auditoria: 20 por vez, até acabar', a1 === 20 && a2 === 40 && a3 === 45 && !(await bt()), [a1, a2, a3]);
    // Redesenho de 30 s no meio
    await vai(p, 'mais'); await p.evaluate(() => render()); r = await ve(p); check('a sincronização não tira ninguém da lista', r.lista, r);
    // Girou para o computador
    await p.setViewportSize({ width: 1100, height: 740 }); await p.waitForTimeout(300); const g = await p.evaluate(() => ({ on: document.body.className, vis: document.getElementById('content').getClientRects().length > 0, m: document.getElementById('mnm-menu').getClientRects().length }));
    check('tela larga: volta ao desenho do computador', !/mnm/.test(g.on) && g.vis && !g.m, g);
    check('360: sem erro de JavaScript', !p.erros.length, p.erros); await p.context().close();
  }
  const d = await abre(1100), rd = await ve(d); check('computador: como antes', !rd.menu && rd.conteudo && rd.semanaVelha && !rd.semana, rd);
  const v = await abre(360, true), rv = await ve(v); check('desligado: as duas filas de antes', !rv.menu && rv.tiraAbas && rv.fila && rv.semanaVelha, rv);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte rodou até o fim', e); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
