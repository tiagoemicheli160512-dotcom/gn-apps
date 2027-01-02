// Gorjetas Mestra só com gorjeta (01/01/2027, dono: "tem informações que nem competem a ele. Como manutenção, venda de datas
// especiais"). Compara a tela nova com a de antes (gn_ms_enxuto = 'antigo'), no celular e no computador. Dados inventados.
//   · saíram caixa do dia, check-list, manutenções, CMV de compras e datas especiais, e nada disso é mais baixado;
//   · os números de gorjeta, as faltas e os textos do WhatsApp são os MESMOS de antes, letra por letra;
//   · "Dinheiro" vira "Mês"; quem tinha a aba CMV guardada no aparelho abre no Mês; 'antigo' devolve tudo.
const C = require('../_env');
const { chromium } = require('playwright');
const MES = process.env.ARQ_MESTRA || C.pub('gn-comissoes-mestra.html'), FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const f = (i, nome, d) => ({ id: i, nome, setor: 'SALÃO', tipo: 'CLT / MENSALISTA', dias: d || Array(7).fill('PRESENTE') });
const FALTA = ['FALTA', 'FALTA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'];
const ad = v => ({ 49: { funcs: [f(1, 'ANA'), f(2, 'BIA', FALTA)], brutos: Array(7).fill(v), dist: 'SIM' }, 50: { funcs: [f(1, 'ANA'), f(2, 'BIA', FALTA)], brutos: Array(7).fill(v), dist: 'SIM' } });
const LOJAS = ['BANGU', 'CAXIAS', 'SAO_GONCALO', 'NORTE', 'BOULEVARD', 'RANCHO', 'PEDREIRA', 'NOVA_AMERICA', 'ITAQUERA', 'GUARULHOS', 'MAGLIA'];
const DE_FORA = /check-?list|manuten|caixa de|feriado|CMV|custo/i;
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const abre = async (W, modo) => {
    const ctx = await b.newContext({ viewport: { width: W, height: 768 }, isMobile: W < 768, hasTouch: W < 768, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-12-26T14:00:00');
    await ctx.addInitScript(m => {
      if (location.protocol === 'about:') return;
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'T', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true }, ts: Date.now() }));
      const s = (k, v) => localStorage.setItem(k, v); s('gn_ms_enxuto', m); s('gn_ms_menu', 'novo'); s('gn_ms_pc', 'novo'); s('gn_gj_folha', 'novo'); s('gn_aviso_guia_v1', '1'); s('gn_tema', 'claro');
    }, modo);
    const pediu = [];
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()); let x = []; pediu.push(u.split('/rest/v1/')[1]);
      if (/gn_usuarios_publico/.test(u)) x = [{ id: 1, nome: 'T', cargo: 'mestre', loja: 'GERAL', ativo: true, permissoes: { master: true } }];
      else if (/gn_lojas_status/.test(u)) x = [{ loja_slug: 'campo_grande', ativa: false, desde: '2026-12-10' }];
      else if (/gn_comissoes\?/.test(u)) { const m = /loja=eq\.([A-Z_]+)/.exec(u); x = (m ? [m[1]] : LOJAS).map(l => ({ loja: l, rev: 1, all_data: ad(1000 - LOJAS.indexOf(l) * 50), updated_at: '2026-12-26T10:00:00Z' })); }
      r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) });
    });
    const p = await ctx.newPage(); p.erros = []; p.pediu = pediu; p.on('dialog', d => d.dismiss().catch(() => {}));
    await p.goto('about:blank'); p.on('pageerror', e => p.erros.push(String(e))); await p.goto('file://' + MES);
    await p.waitForFunction(() => { try { return document.getElementById('app').style.display !== 'none' && !!allDataPorLoja.GUARULHOS && document.querySelector('#content .pad'); } catch (e) { return false; } }, null, { timeout: 25000 }); await p.waitForTimeout(500);
    return p;
  };
  const txt = p => p.evaluate(() => document.getElementById('content').innerText.replace(/\s+/g, ' '));
  const ir = async (p, t) => { await p.evaluate(x => setTab(x), t); await p.waitForTimeout(150); return txt(p); };
  const wpp = p => p.evaluate(() => [gerarTextoConsolidadoMestra(), gerarTextoLojaDetalhe(), gerarTextoRankingMestra(), gerarTextoAlertasMestra()]);

  for (const W of [390, 1366]) {
    const n = W + ' px: ', p = await abre(W, 'novo'), v = await abre(W, 'antigo');
    if (!(await p.evaluate(() => typeof MS_ENXUTO !== 'undefined'))) { console.log('FALHOU: a Mestra ainda mostra o que não é dela (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await b.close(); process.exit(1); }
    const a = await txt(p), av = await txt(v);
    check(n + 'Rede sem caixa, check-list nem manutenção (antes tinha os três)', !DE_FORA.test(a) && /Check-list de hoje/i.test(av) && /Manutenções/i.test(av), a.slice(0, 400));
    const num = t => (t.match(/Bruto Total.*Total Pool Rateio|FALTAS — S.*?(?=🔧|◄|$)/gi) || []).join(' ');
    check(n + 'os números de gorjeta e as faltas são os mesmos', num(a).length > 30 && num(a) === num(av), [num(a), num(av)]);
    if (W > 768) { const l = q => q.$$eval('#gjc-lado .g, #gjc-lado .li', x => x.map(y => y.innerText.replace(/\s+/g, ' ')).join('|')); check(n + 'os números da direita são os mesmos', (await l(p)).includes('R$') && await l(p) === await l(v), await l(p)); }
    const ca = await p.$$eval('.cons-card', c => c.map(x => x.innerText.replace(/\s+/g, ' ').trim())), cv = await v.$$eval('.cons-card', c => c.map(x => x.innerText.replace(/[○●]|\s—\s?|\d+%/g, ' ').replace(/\s+/g, ' ').trim()));
    check(n + 'os 10 cartões de loja têm os mesmos valores, só sem a bolinha do check-list', ca.length === 10 && ca.every((x, i) => x.replace(/\d+%/g, ' ').replace(/\s—\s?/g, ' ').replace(/\s+/g, ' ').trim() === cv[i]), [ca[0], cv[0]]);
    check(n + 'os 4 textos do WhatsApp não mudaram', JSON.stringify(await wpp(p)) === JSON.stringify(await wpp(v)));
    const loja = await ir(p, 'loja'); check(n + 'Loja sem o check-list, com as pessoas', !DE_FORA.test(loja) && /ANA/.test(loja), loja.slice(0, 300));
    for (const t of ['ranking', 'frequencia', 'resumo', 'alertas', 'auditoria']) { const x = await ir(p, t), y = await ir(v, t); check(n + t + ' igual ao de antes', x === y, [x.slice(0, 200), y.slice(0, 200)]); }
    await ir(p, 'financeiro'); check(n + 'a aba CMV não existe mais: quem pedir cai no Mês', await p.evaluate(() => state.tab === 'resumo' && !TABS_MESTRA.some(t => t.id === 'financeiro')));
    const bots = await p.$$eval(W < 768 ? '#mnm-menu button' : '#gjc-col button[data-gjc-ir]', l => l.map(x => x.innerText.replace(/\s+/g, ' ')));
    check(n + 'o menu diz Mês no lugar de Dinheiro, aceso', bots.some(x => /Mês/.test(x)) && !bots.some(x => /Dinheiro/.test(x)) && await p.evaluate(w => !!document.querySelector(w ? '#mnm-menu [data-ir="resumo"][aria-current]' : '#gjc-col [data-gjc-ir="mes"][aria-current]'), W < 768), bots);
    await p.evaluate(() => setSemIdx(state.semIdx - 1)); await p.waitForTimeout(300); check(n + 'trocar a semana continua funcionando', await p.evaluate(() => state.semIdx === semIdxAtual() - 1));
    const fora = p.pediu.filter(u => /^(checklist_diario|gn_caixa_fechamento|gn_manut|gn_venda_historico)|entradasAll/.test(u));
    check(n + 'não baixa mais check-list, caixa, manutenção nem notas (antes baixava)', fora.length === 0 && v.pediu.some(u => /^checklist_diario/.test(u)), fora);
    check(n + 'cabe na tela e sem erro', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1) && !p.erros.length, p.erros);
    if (W > 768) { await ir(p, 'consolidado'); check(n + 'faltas em linha inteira, uma loja por linha', await p.evaluate(() => { const x = document.querySelector('#content .kpi-g + div'), g = document.querySelector('.cons-grid'); return Math.abs(x.getBoundingClientRect().width - g.getBoundingClientRect().width) < 3 && getComputedStyle(x.lastElementChild).gridTemplateColumns.split(' ').length < 3; })); }
    if (FOTOS) { await ir(p, 'consolidado'); await p.screenshot({ path: `${FOTOS}/mestra-nova-${W}.png` }); await ir(v, 'consolidado'); await v.screenshot({ path: `${FOTOS}/mestra-antes-${W}.png` }); }
    await v.evaluate(() => setTab('financeiro')); check(n + "gn_ms_enxuto = 'antigo' ainda tem CMV e datas", /CMV/.test(await txt(v)) && /Feriados/i.test(await txt(v)));
    await p.context().close(); await v.context().close();
  }
  // Aparelho que guardou a aba CMV.
  const g = await abre(390, 'novo'); await g.evaluate(() => { sv('tab', 'financeiro'); }); await g.reload();
  await g.waitForFunction(() => { try { return !!allDataPorLoja.GUARULHOS && document.querySelector('#content .pad'); } catch (e) { return false; } }, null, { timeout: 25000 });
  check('aparelho com a aba CMV guardada abre no Mês, sem tela vazia', await g.evaluate(() => state.tab === 'resumo') && /BRUTO POR LOJA/i.test(await txt(g)) && !g.erros.length, g.erros);
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
