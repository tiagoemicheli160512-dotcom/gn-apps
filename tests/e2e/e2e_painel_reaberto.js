// Painel › "Precisa de você hoje": caixa reaberto com vários lançamentos apagados (29/12/2026, gn-painel-reaberto.js).
// Só leitura, só mestre, com crachá e sem nunca pedir a senha sozinho. Pessoas e valores inventados.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const f = (id, loja, n, o) => Object.assign({ id, loja, data: '2026-12-28', turno: 'NOITE', status: 'ABERTO', reaberto_em: '2026-12-29T09:49:00-03:00', reaberto_por: 'Rita <b>x</b>', apagado_por: 'Ana', n, comprovantes: 10000.5, despesas: 0, agora: 10433.75, sistema: 10000.5 }, o || {});
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  for (const larg of [320, 390, 1280]) {
    const T = larg + ': ', ctx = await b.newContext({ viewport: { width: larg, height: 900 }, timezoneId: 'America/Sao_Paulo' }), erros = [], buscas = [];
    await C.fixarRelogio(ctx, '2026-12-29T14:00:00-03:00'); await ctx.addInitScript(() => { try { localStorage.removeItem('gn_painel_modo'); } catch (e) {} });
    let rows = [], status = 200, msg = 'erro';
    await ctx.route('**/rest/v1/**', r => {
      const u = r.request().url();
      if (/gn_caixa_reabertos/.test(u)) { buscas.push(r.request().postDataJSON()); return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status === 200 ? rows : { message: msg }) }); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + (process.env.ARQ_HOME || C.pub('gn-home.html')));
    await C.esperarApp(p, ['LOJAS_LISTA', '_dashFat', '_dashChk'], ['renderDashboard', '_painelGeralBloco', '_vgIr']);
    await p.waitForFunction(() => !!window.gnPainelReaberto, null, { timeout: 8000 });
    const montar = (cargo, cracha) => p.evaluate(([cargo, cracha]) => { window.gnCrachaDe = () => cracha ? 'tk' : null; window._pediu = 0; window.gnRpcCracha = async (fn, a) => { window._pediu++; return { ok: true, data: window._rows }; };
      session = { id: 1, nome: 'Tiago', cargo, loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      const fat = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i * 1000; }); _dashFat = fat; _dashFatPrev = fat; _dashTab = 'fat'; _dashPer = 'sem'; _dashMetaDe = () => 75000;
      _dashChk = new Set(LOJAS_LISTA); _dashAlertasUrgentes = []; _dashManut = {}; _dashManutCrit = 0; _dashPendenciasEssenciais = {}; _dashSem10Per = {}; _dashCancelPer = _dashCancelPer || {};
      _carnesBuscarSemana = () => Promise.resolve({ erro: true }); _buildVendaFaltaCard = () => ''; renderDashboard(); }, [cargo, cracha]);
    const ver = async (r, s) => { rows = r; status = s || 200; await p.evaluate(() => { gnPainelReaberto._zerar(); renderDashboard(); }); await p.waitForTimeout(200); return p.evaluate(() => gnPainelReaberto.aviso()); };
    await montar('mestre', true); await p.waitForTimeout(150); buscas.length = 0;   // a montagem já desenha uma vez
    let a = await ver([f('1', 'NOVA AMERICA', 48)]);
    check(T + 'uma loja: nome, dia, quantos e a diferença do sistema', a && a.t === 'Nova América reabriu o caixa de 28/12 e apagou 48 lançamentos' && a.d === 'Ainda está aberto. O total está R$ 433,25 acima do sistema.', a);
    check(T + 'pergunta ao banco com o crachá', buscas.length === 1 && buscas[0].p_token === 'tk' && buscas[0].p_dias === 7 && buscas[0].p_minimo === 5, buscas);
    await p.evaluate(() => { for (let i = 0; i < 4; i++) renderDashboard(); }); await p.waitForTimeout(100);
    check(T + 'não busca de novo a cada desenho', buscas.length === 1, buscas.length);
    a = await ver([f('1', 'BANGU', 6, { status: 'FECHADO', agora: 10000.5, despesas: 30 }), f('2', 'CAXIAS', 5, { sistema: null }), f('3', 'MAGLIA', 50), f('4', 'LOJA_X', 50), f('5', 'BOULEVARD', 4)]);
    check(T + 'várias: uma linha só; Maglia, loja fora da lista e menos de 5 não entram', a && /^2 caixas reabertos/.test(a.t) && a.d === 'Bangu 28/12 (6) · Caxias 28/12 (5)', a);
    const linha = await p.evaluate(() => { const l = [...document.querySelectorAll('.vg-av')].find(e => /caixas reabertos/.test(e.textContent)); if (l) l.click(); return !!l; }); await p.waitForTimeout(200);
    const t = await p.evaluate(() => { const o = document.getElementById('_vgr-tela'); return o && { t: o.innerText.replace(/\u00a0/g, ' '), n: o.querySelectorAll('.vgr-lj').length, b: o.querySelectorAll('.vgr-lj b').length, cabe: [...o.querySelectorAll('*')].every(e => e.getBoundingClientRect().right <= innerWidth + 1), alto: Math.min(...[...o.querySelectorAll('button')].map(e => e.getBoundingClientRect().height)) }; });
    check(T + 'a linha aparece no Painel e abre a lista, que cabe na tela', linha && t && t.n === 2 && t.cabe && t.alto >= 44, [linha, t]);
    check(T + 'diz quem reabriu, quem apagou, valores e se bate', t && /reaberto em 29\/12 às 09h49 por Rita <b>x<\/b> · apagado por Ana/.test(t.t) && /Despesas apagadas\s+R\$ 30,00/.test(t.t) && /Já foi fechado de novo\. O total bate/.test(t.t) && /não está preenchido/.test(t.t) && t.b === 0, t);
    if (process.env.PRINT) await p.screenshot({ path: `${process.env.PRINT}_${larg}.png` });
    await p.evaluate(() => document.querySelector('#_vgr-tela [data-ok="0"]').click()); await p.waitForTimeout(150);
    a = await p.evaluate(() => gnPainelReaberto.aviso());
    check(T + '"Já conferi" tira só aquele', a && /^Caxias reabriu/.test(a.t), a);
    check(T + 'mais 4 apagados: continua conferido; mais 5: volta', await ver([f('1', 'BANGU', 10)]) === null && !!(await ver([f('1', 'BANGU', 11)])));
    await p.evaluate(() => { try { fecharTelaSobreposta(); } catch (e) {} });
    check(T + 'nenhum caso: nenhuma linha e nenhuma nota', await ver([]) === null && await p.evaluate(() => gnPainelReaberto.nota() === ''));
    await ver([], 500);
    check(T + 'falha é dita, não vira tudo certo', await p.evaluate(() => /Não deu para conferir os caixas reabertos/.test(document.getElementById('dash-section').textContent)));
    msg = 'Sessão expirada — entre de novo no app.'; await ver([], 403); await p.evaluate(() => { for (let i = 0; i < 4; i++) renderDashboard(); }); const k = buscas.length; await p.waitForTimeout(100);
    check(T + 'crachá vencido: oferece a senha e não insiste no banco', buscas.length === k && await p.evaluate(() => /confirme sua senha/.test(document.getElementById('dash-section').textContent)));
    // sem crachá
    const n = buscas.length; rows = [f('1', 'NOVA AMERICA', 48)]; status = 200;
    await p.evaluate(r => { window._rows = r; }, rows); await montar('mestre', false); await p.evaluate(() => { gnPainelReaberto._zerar(); renderDashboard(); }); await p.waitForTimeout(200);
    const s = await p.evaluate(() => ({ nota: /confirme sua senha/.test(document.getElementById('dash-section').textContent), pediu: window._pediu, av: gnPainelReaberto.aviso() }));
    check(T + 'sem crachá: não pede senha sozinho, só oferece', s.nota && s.pediu === 0 && s.av === null && buscas.length === n, s);
    await p.evaluate(() => [...document.querySelectorAll('.vg-nota button')].find(e => /confirme/.test(e.textContent)).click()); await p.waitForTimeout(200);
    check(T + 'confirmou a senha: aparece', await p.evaluate(() => window._pediu === 1 && /apagou 48/.test((gnPainelReaberto.aviso() || {}).t || '')));
    await montar('supervisor', true); await p.evaluate(() => { gnPainelReaberto._zerar(); renderDashboard(); }); await p.waitForTimeout(150);
    check(T + 'quem não é mestre: nem pergunta ao banco', buscas.length === n && await p.evaluate(() => gnPainelReaberto.aviso() === null && gnPainelReaberto.nota() === ''));
    check(T + 'sem erro de JavaScript', !erros.length, erros);
    await ctx.close();
  }
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})();
