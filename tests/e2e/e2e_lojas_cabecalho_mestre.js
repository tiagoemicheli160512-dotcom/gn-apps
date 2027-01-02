// Lojas, topo no celular de quem troca de loja (mestre, compras): a data da semana saía da caixinha e
// ficava por cima das setas, e o 🔄 (às vezes o 💾) ficava fora da tela. Pedido do dono (02/01/2027).
// Cobra: duas linhas até 640 px, nada por cima de nada, tudo dentro da tela e tocável, nas cores claro,
// escuro e metal; quem é de uma loja só e telas maiores continuam como eram. Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || C.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const CORES = { claro: ['claro', ''], escuro: ['escuro', ''], 'metal claro': ['claro', 'metal'], 'metal escuro': ['escuro', 'metal'] };
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  async function abrir({ w, cargo = 'mestre', cor = 'claro', forcada = null }) {
    const cel = w < 1000, ctx = await b.newContext({ viewport: { width: w, height: cel ? 780 : 768 }, isMobile: cel, hasTouch: cel, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2027-01-04T10:00:00');
    await ctx.route(/^https?:/, r => r.abort());
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await ctx.addInitScript(([c, t]) => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo: c, loja: 'GERAL', ts: Date.now(), permissoes: { master: c === 'mestre' } })); localStorage.setItem('gn_lj_menu', 'novo'); localStorage.setItem('gn_lj_pc', 'novo'); localStorage.setItem('gn_tema', t[0]); if (t[1]) localStorage.setItem('gn_acabamento', t[1]); }, [cargo, CORES[cor]]);
    const p = await ctx.newPage(); p.setDefaultTimeout(9000); const erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    await p.goto('file://' + LOJAS);
    await p.waitForFunction(() => { try { return typeof goTab === 'function' && typeof render === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.evaluate(c => { _notaFiscalPendenciasAtivas = []; _entregasVencidasAtivas = []; _barrisSemPendente = false; loja = 'SÃO GONÇALO'; lojaForcada = c.forcada; usuarioAtual = { nome: 'Teste', cargo: c.cargo, loja: 'GERAL' }; tab = 'home'; render(); }, { cargo, forcada });
    await p.waitForTimeout(250);
    return { ctx, p, erros };
  }
  const medir = p => p.evaluate(() => {
    const cab = document.getElementById('header'), cx = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const txt = id => { const r = document.createRange(); r.selectNodeContents(document.getElementById(id)); return cx(r); };
    const q = { data: txt('hWeek'), nome: txt('hLoja'), box: cx(document.getElementById('weekBox')) };
    const pecas = [...cab.children].filter(e => e.offsetWidth && e.id !== 'weekBox'), bate = (a, z) => a.l < z.r - .5 && z.l < a.r - .5 && a.t < z.b - .5 && z.t < a.b - .5;
    const caixas = pecas.map(cx).concat(q.box), nomes = pecas.map(e => e.id || e.title).concat('weekBox'), batem = [];
    caixas.forEach((a, i) => caixas.forEach((z, j) => { if (j > i && bate(a, z)) batem.push(nomes[i] + ' x ' + nomes[j]); }));
    pecas.forEach((e, i) => { if (bate(q.data, caixas[i])) batem.push('data x ' + nomes[i]); });
    return { batem, fora: nomes.filter((n, i) => caixas[i].l < 0 || caixas[i].r > innerWidth + .5), dentro: q.data.l >= q.box.l && q.data.r <= q.box.r && q.data.b <= q.box.b + .5,
      linhaUnica: q.data.b - q.data.t < 22, toque: pecas.every((e, i) => { const c = caixas[i], x = document.elementFromPoint((c.l + c.r) / 2, (c.t + c.b) / 2); return x && (x === e || e.contains(x)); }),
      duas: cab.classList.contains('lj-duas-linhas'), quebra: getComputedStyle(cab).flexWrap, alt: cab.offsetHeight, ordem: [...cab.children].filter(e => e.offsetWidth).map(e => [e.id || e.title, e.getBoundingClientRect().left]).sort((a, z) => a[1] - z[1]).map(x => x[0]).join('|'), rola: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  for (const w of [320, 360, 412, 600]) await Promise.all((w === 360 ? Object.keys(CORES) : ['claro', 'metal escuro']).map(async cor => {
    const a = await abrir({ w, cor }), onde = w + ' px, ' + cor, r = await medir(a.p);
    check(onde + ': nada fica por cima de nada no topo', !r.batem.length, r.batem);
    check(onde + ': a data cabe na caixinha, numa linha só', r.dentro && r.linhaUnica, r);
    check(onde + ': tudo dentro da tela (💾 e 🔄 também) e tocável', !r.fora.length && r.toque && r.rola, r);
    if (w === 360) {
      const s = await a.p.evaluate(() => { const ler = () => document.getElementById('hWeek').textContent, h = ler(); document.getElementById('btnPrev').click(); const v = ler(); document.getElementById('btnNext').click(); return [h, v, ler()]; });
      check(onde + ': as setas trocam a semana e voltam', s[0].startsWith('04/01/2027') && s[1].startsWith('28/12/2026') && s[2] === s[0], s);
    }
    check(onde + ': sem erro na página', !a.erros.filter(e => !/createClient|supabase/i.test(e)).length, a.erros); await a.ctx.close();
  }));
  const c = await abrir({ w: 360, cargo: 'compras' }); let r = await medir(c.p);
  check('compras (também troca de loja): topo certo', r.duas && !r.batem.length && !r.fora.length, r);
  await c.p.evaluate(() => { document.getElementById('header').classList.remove('lj-duas-linhas'); }); r = await medir(c.p);
  check('contraprova: sem as duas linhas, a data volta a bater na seta', r.batem.some(x => /data x btnNext/.test(x)), r.batem); await c.ctx.close();
  const l = await abrir({ w: 360, cargo: 'gerente', forcada: 'SÃO GONÇALO' }); r = await medir(l.p);
  check('quem é de uma loja só: topo como era, numa linha', !r.duas && r.quebra === 'nowrap' && !r.batem.length && !r.fora.length, r); await l.ctx.close();
  for (const w of [700, 1366]) {
    const g = await abrir({ w }); const d = await medir(g.p); await g.p.evaluate(() => { document.getElementById('header').classList.remove('lj-duas-linhas'); }); const s = await medir(g.p);
    check(w + ' px: a tela maior não muda nada', d.alt === s.alt && d.ordem === s.ordem && d.quebra === s.quebra && !d.batem.length, [d, s]); await g.ctx.close();
  }
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
