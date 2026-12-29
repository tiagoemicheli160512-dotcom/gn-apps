// Painel › "Precisa de você hoje": dinheiro que não bateu no caixa (29/12/2026, gn-painel-gaveta.js). Só leitura.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const f = (id, loja, data, v, o) => Object.assign({ id, loja, data, turno: 'NOITE', dif_caixa: v, dif_motivo: 'vale <b>da</b> Rita', fechado_por: 'Ana', operador: 'Bia' }, o || {});
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  for (const larg of [320, 390, 1280]) {
    const T = larg + ': ', ctx = await b.newContext({ viewport: { width: larg, height: 900 } }), erros = [], gravou = [], buscas = [];
    await C.fixarRelogio(ctx, '2026-12-29T10:00:00'); await ctx.addInitScript(() => { try { localStorage.removeItem('gn_painel_modo'); } catch (e) {} });
    let rows = [f('1', 'BANGU', '2026-12-28', -295.26)], status = 200;
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      if (r.request().method() !== 'GET' && !/gn_erros|gn_log|\/rpc\//.test(u)) gravou.push(u.slice(0, 120));
      if (/dif_caixa\.gte/.test(u)) { buscas.push(u); return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(rows) }); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + (process.env.ARQ_HOME || C.pub('gn-home.html')));
    await C.esperarApp(p, ['LOJAS_LISTA', '_dashFat', '_dashChk'], ['renderDashboard', '_painelGeralBloco', '_vgIr']);
    await p.waitForFunction(() => !!window.gnPainelGaveta, null, { timeout: 8000 }).catch(() => {});
    const ver = async (r, s) => { rows = r; status = s || 200; await p.evaluate(() => { gnPainelGaveta._zerar(); gnPainelGaveta.aviso(); }); await p.waitForTimeout(200); return p.evaluate(() => gnPainelGaveta.aviso()); };
    let a = await ver(rows);
    check(T + 'uma loja: nome, falta, dia, motivo e quem fechou', a && /Bangu: faltou R\$ 295,26 no caixa de 28\/12/.test(a.t) && /vale/.test(a.d) && /fechado por Ana/.test(a.d), a);
    a = await ver([f('1', 'BANGU', '2026-12-28', 40), f('2', 'NOVA AMERICA', '2026-12-28', 168.56), f('3', 'MAGLIA', '2026-12-28', 900), f('4', 'CAMPO_X', '2026-12-28', 900), f('5', 'CAXIAS', '2026-12-28', 19.99)]);
    check(T + 'várias: uma linha só, a maior primeiro, sem Maglia, sem loja fora da lista e sem troco', a && /em 2 caixas/.test(a.t) && /^Nova América sobrou R\$ 168,56.*Bangu sobrou R\$ 40,00/.test(a.d), a);
    check(T + 'não busca de novo a cada desenho', await (async () => { const n = buscas.length; await p.evaluate(() => { gnPainelGaveta.aviso(); gnPainelGaveta.aviso(); }); return buscas.length === n; })());
    // na tela de verdade
    const linha = await p.evaluate(() => { session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      const fat = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i * 1000; }); _dashFat = fat; _dashFatPrev = fat; _dashTab = 'fat'; _dashPer = 'sem'; _dashMetaDe = () => 75000;
      _dashChk = new Set(LOJAS_LISTA); _dashAlertasUrgentes = []; _dashManut = {}; _dashManutCrit = 0; _dashPendenciasEssenciais = {}; _dashSem10Per = {}; _dashCancelPer = _dashCancelPer || {};
      _carnesBuscarSemana = () => Promise.resolve({ erro: true }); _buildVendaFaltaCard = () => ''; renderDashboard(); const l = [...document.querySelectorAll('.vg-av')].find(e => /Dinheiro não bateu/.test(e.textContent)); if (l) l.click(); return !!l; });
    await p.waitForTimeout(200);
    const t = await p.evaluate(() => { const o = document.getElementById('_vgg-tela'); return o && { t: o.innerText, n: o.querySelectorAll('.vgg-lj').length, b: o.querySelectorAll('.vgg-lj b').length, cabe: [...o.querySelectorAll('*')].every(e => e.getBoundingClientRect().right <= innerWidth + 1), alto: Math.min(...[...o.querySelectorAll('button')].map(e => e.getBoundingClientRect().height)) }; });
    check(T + 'a linha aparece no Painel e o toque abre a lista', linha && t && t.n === 2 && t.cabe && t.alto >= 44, [linha, t]);
    check(T + 'motivo aparece como texto', t && t.b === 0 && /vale <b>da<\/b> Rita/.test(t.t), t);
    if (process.env.PRINT) await p.screenshot({ path: `${process.env.PRINT}_painel${larg}.png` });
    await p.evaluate(() => document.querySelector('#_vgg-tela [data-ok="0"]').click()); await p.waitForTimeout(150);
    a = await p.evaluate(() => gnPainelGaveta.aviso());
    check(T + '"Já conferi" tira só aquele caixa', a && /^Bangu: sobrou R\$ 40,00/.test(a.t), a);
    a = await ver([f('2', 'NOVA AMERICA', '2026-12-28', 80)]);
    check(T + 'fechou de novo com outro valor: volta a avisar', a && /Nova América: sobrou R\$ 80,00/.test(a.t), a);
    check(T + 'nada fora do normal: nenhuma linha', (await ver([])) === null);
    await ver([], 500);
    check(T + 'falha de leitura é dita, não vira tudo certo', await p.evaluate(() => { const f = gnPainelGaveta.falhou(); renderDashboard(); return f && /Não deu para conferir as diferenças de caixa/.test(document.getElementById('dash-section').textContent); }));
    check(T + 'nenhuma gravação e nenhum erro', !gravou.length && !erros.length, [gravou, erros]);
    await ctx.close();
  }
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})();
