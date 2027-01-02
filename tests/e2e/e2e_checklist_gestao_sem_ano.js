// Check-list › 📊 Gestão sem a comparação com o ano passado (02/01/2027, pente fino aprovado pelo dono:
// "funcional e direto. Sem repetição"). Ela já está na Home › 📅 Ano × ano passado, com os mesmos dias da
// semana. Cobra: sai dos cartões, da tabela e das datas especiais, e nem é baixada; venda do dia, CMV,
// quadro e total continuam com os mesmos números; o caminho para a Home aparece; semanal e relatório
// iguais; cabe no celular e no computador; 'antigo' devolve. Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || C.pub('gn-checklist.html'), LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
const MEDIDOR = require('../fixtures/medidor_contraste').MEDIDOR;
const FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
const mes = (a, v) => Array.from({ length: 17 }, (_, i) => ({ data_operacao: `${a}-11-${String(i + 1).padStart(2, '0')}`, venda_salao: v + i * 100, venda_delivery: 1000, vendas: null }));
const H26 = mes(2026, 20000), H25 = mes(2025, 33333);
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  async function abrir({ w = 360, modo = 'novo' } = {}) {
    const ctx = await b.newContext({ viewport: { width: w, height: 760 }, isMobile: w < 768, hasTouch: w < 768, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-11-18T07:35:00'); const pediu = [];
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }));
    await ctx.route('**/rest/v1/**', r => { const u = decodeURIComponent(r.request().url()), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/checklist_diario/.test(u)) { pediu.push(u); if (/gte\.2026-11-01/.test(u)) return j(H26); if (/gte\.2025-11-01/.test(u)) return j(H25); }
      if (/pgrst\.object/.test(r.request().headers()['accept'] || '')) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
      return j([]); });
    await ctx.addInitScript(m => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { checklist: true, master: true }, ts: Date.now() })); localStorage.setItem('gn_ck_gestao', m); }, modo);
    const p = await ctx.newPage(); p.setDefaultTimeout(15000); const erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    await p.goto('file://' + CHK);
    await p.waitForFunction(() => { try { return typeof renderGestao === 'function' && typeof switchTab === 'function'; } catch (e) { return false; } }, null, { timeout: 30000 });
    await p.evaluate(async () => { LOJA = 'Norte Shopping'; document.querySelectorAll('body *').forEach(e => { if (getComputedStyle(e).position === 'fixed' && !e.closest('#tab-gestao')) e.style.display = 'none'; });
      switchTab('gestao', document.querySelector('[onclick*="switchTab(\'gestao\'"]')); _gestaoView = 'mensal'; await renderGestao(); });
    await p.waitForTimeout(300); return { ctx, p, erros, pediu };
  }
  const txt = p => p.evaluate(() => document.getElementById('tab-gestao').innerText);
  const dia = p => p.evaluate(() => [...document.querySelectorAll('.ges-dias tbody tr')].map(t => [...t.children].map(c => c.innerText.replace(/\s+/g, ' ').trim())));
  await Promise.all([360, 1366].map(async w => {
    const onde = w < 768 ? 'celular' : 'computador', a = await abrir({ w }), v = await abrir({ w, modo: 'antigo' });
    if (!(await a.p.evaluate(() => typeof _gestaoSemAno === 'function'))) { check(onde + ': Gestão sem repetir (contraprova esperada no arquivo antigo)', false); return; }
    if (FOTOS) await a.p.screenshot({ path: `${FOTOS}/ck_${w}.png` });
    const t = await txt(a.p), n = await dia(a.p), o = await dia(v.p);
    check(onde + ': o ano passado sai da Gestão', !/2025|Variação|Δ%/.test(t), t.slice(0, 500));
    check(onde + ': e nem é baixado', !a.pediu.some(u => /2025-1[01]-/.test(u)) && v.pediu.some(u => /2025-11-01/.test(u)), a.pediu);
    check(onde + ': venda do mês e média por dia certas, mesmo com duas cargas ao mesmo tempo (saía dobrado)', /370\.600,00/.test(t) && /21\.800,00/.test(t), t.slice(0, 300));
    check(onde + ': dia a dia com os mesmos números de antes, sem as duas colunas', n.length === 31 && n.every((l, i) => l.length === 4 && o[i].length === 6 && l[0] === o[i][0] && l[1] === o[i][1] && l[2] === o[i][4] && l[3] === o[i][5]), [n[0], o[0], n[30], o[30]]);
    check(onde + ': CMV de compras e venda por funcionário continuam', /Compras/i.test(t) && /Venda por Funcionário/i.test(t));
    check(onde + ': datas especiais do mês continuam, sem comparação', /Datas Especiais/i.test(t) && /Consciência Negra/.test(t) && (await a.p.$$('.ges-data')).length >= 2, t);
    check(onde + ': mostra onde comparar', await a.p.evaluate(() => { const l = document.querySelector('.ges-ano'); return !!l && /Ano × ano passado/.test(l.textContent) && /gn-home\.html/.test(l.href) && l.getBoundingClientRect().height >= 44; }));
    check(onde + ': cabe na tela', await a.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && ![...document.querySelectorAll('#tab-gestao *')].some(e => e.getBoundingClientRect().right > innerWidth + 1)));
    for (const tema of ['claro', 'escuro']) {
      await a.p.evaluate(async t => { document.documentElement.setAttribute('data-tema', t); await renderGestao(); }, tema); await a.p.waitForTimeout(200);
      const novos = await a.p.evaluate(() => [...document.querySelectorAll('.ges-topo *,.ges-ano,.ges-data *')].map(e => e.innerText.trim()).filter(Boolean)), ruim = (await a.p.evaluate(MEDIDOR)).filter(x => novos.includes(x.txt));
      check(onde + ': no tema ' + tema + ' tudo que é novo se lê', novos.length > 6 && !ruim.length, ruim.slice(0, 4)); }
    const sem = async x => x.p.evaluate(async () => { _gestaoViewSel('semanal'); await new Promise(r => setTimeout(r, 500)); return document.getElementById('tab-gestao').innerText; });
    const s1 = await sem(a), s2 = await sem(v); check(onde + ': a visão semanal é a mesma', s1 === s2 && /Sem\. Ant\./i.test(s1), s1.slice(0, 300));
    check(onde + ": 'antigo' devolve a comparação", o[0].length === 6, o[0]);
    check(onde + ': sem erro na página', !a.erros.length, a.erros); await a.ctx.close(); await v.ctx.close();
  }));
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
