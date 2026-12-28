// Letras maiores no celular — Check-list e Lojas (gn-letras.js, 25/12/2026, pedido do Tiago:
// "Depois faz as letras maiores no Check-list e no Lojas"). Cobra, nos dois apps:
//  - celular: 10 → 12 e 11 → 12,5, no elemento e no <style>; de 13 px pra cima igual;
//  - os lugares apertados ficam como eram: semana no topo do Lojas, chave da Rotina, três partes do dia,
//    grade da Escala, lista do Banco de horas, "×40" do Estoque, categorias do Pedido e botões da Entrega;
//  - nenhuma letra da página ENCOLHE (os ícones do topo do Check-list caíam de 16 pra 12,5, porque a troca
//    ganhava de um !important que a página já tinha);
//  - a página não passa da largura em 360 e 320 px;
//  - computador e gn_letras = 'antigo' ficam como antes; nenhum erro de JavaScript.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
const ARQ = { chk: process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html'), lojas: process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html') };
const SB_LIB = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 600)); };

async function abrir(browser, app, largura, antigo) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 780 }, hasTouch: largura < 768, timezoneId: 'America/Sao_Paulo' });
  await ctx.addInitScript(a => { try { localStorage.setItem('gn_chk_page_ver', '9999'); if (a) localStorage.setItem('gn_letras', 'antigo'); else localStorage.removeItem('gn_letras'); localStorage.removeItem('gn_cl_menu'); localStorage.removeItem('gn_lj_menu'); } catch (e) {} }, antigo);
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + ARQ[app]);
  if (app === 'chk') {
    await CAMINHOS.esperarApp(page, ['state'], ['switchTab', 'initAllStates', '_chkMenuAtualizar']);
    await page.evaluate(() => { try { hideLogin(); } catch (e) {} LOJA = 'Pedreira'; _pendenciasEssenciaisAtivas = []; initAllStates(); restoreUI(); switchTab('checklist', document.querySelectorAll('.tab-btn')[2]); _chkMenuAtualizar(); });
  } else {
    await page.waitForFunction(() => { try { return typeof render === 'function' && typeof carregarPermissaoAbas === 'function' && typeof _ljMenuAtualizar === 'function' && !!document.getElementById('loginOverlay'); } catch (e) { return false; } });
    await page.evaluate(() => { localStorage.setItem('gn_session_v1', JSON.stringify({ nome: 'Renata', cargo: 'gerente', loja: 'PEDREIRA', ts: Date.now(), permissoes: {} }));
      usuarioAtual = { nome: 'Renata', cargo: 'gerente', loja: 'PEDREIRA', id: 1, validado: true }; loja = 'PEDREIRA'; tab = 'home';
      document.getElementById('loginOverlay').style.display = 'none'; carregarPermissaoAbas(); render(); _ljMenuAtualizar(); });
  }
  await page.waitForTimeout(400);
  return { ctx, page, erros };
}
// Peças soltas dentro da página, pra medir a regra sem depender de dado de loja.
const medir = page => page.evaluate(() => {
  const d = document.createElement('div');
  d.innerHTML = '<p style="font-size:10px">a</p><p style="font-size: 11px">a</p><p style="font-size:13px">a</p><p style="font-size:15px">a</p>' +
    '<div class="let-fixa" style="font-size:10px"><b style="font-size:11px">a</b></div>';
  document.body.appendChild(d);
  const f = e => e ? parseFloat(getComputedStyle(e).fontSize) : null;
  const r = { soltas: [...d.querySelectorAll('p')].map(f).join(), fixa: f(d.querySelector('.let-fixa')) + ',' + f(d.querySelector('b')) };
  d.remove();
  r.semana = f(document.querySelector('#hWeek')); r.seg = f(document.querySelector('#clm-seg button'));
  r.fase = f(document.querySelector('#checklist-summary > div > div:first-child > span:first-child'));
  r.rotulo = f(document.querySelector('.dados-hoje-item .field-label')); r.grupo = f(document.querySelector('.dados-grupo-res'));
  r.todas = [...document.querySelectorAll('body *')].filter(e => !e.closest('script,style,svg')).map(e => [e.tagName + '#' + e.id + '.' + e.className, f(e)]);
  r.larga = document.documentElement.scrollWidth - innerWidth; return r;
});

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  for (const app of ['chk', 'lojas']) {
    const nome = app === 'chk' ? 'Check-list' : 'Lojas';
    const [c360, c320, ant, pc] = await Promise.all([[360], [320], [360, true], [1280]].map(a => abrir(browser, app, ...a)));
    const m = await medir(c360.page), p = await medir(c320.page), a = await medir(ant.page), d = await medir(pc.page);
    check(nome + ', celular: 10 → 12 e 11 → 12,5; 13 e 15 iguais', m.soltas === '12,12.5,13,15', m);
    check(nome + ', celular: o que está em let-fixa não muda', m.fixa === '10,11', m);
    check(nome + ': a página cabe em 360 e 320 px', m.larga <= 0 && p.larga <= 0, [m.larga, p.larga]);
    check(nome + ": gn_letras = 'antigo' e computador ficam como antes", a.soltas === '10,11,13,15' && d.soltas === '10,11,13,15', [a, d]);
    const encolheu = m.todas.length === a.todas.length ? m.todas.filter((x, i) => x[1] < a.todas[i][1]).slice(0, 6) : ['páginas diferentes', m.todas.length, a.todas.length];
    check(nome + ', celular: nenhuma letra encolhe', !encolheu.length, encolheu); delete m.todas; delete a.todas;
    if (app === 'chk') {
      check('Check-list: chave da Rotina, três partes do dia, rótulos do faturamento e resumo dos grupos no tamanho de antes',
        [m.seg, m.fase, m.rotulo, m.grupo].join() === [a.seg, a.fase, a.rotulo, a.grupo].join() && m.seg && m.rotulo && m.grupo, [m, a]);
      const umaLinha = await c360.page.evaluate(() => [...document.querySelectorAll('#clm-seg button')].map(b => Math.round(b.getBoundingClientRect().height)));
      const antes = await ant.page.evaluate(() => [...document.querySelectorAll('#clm-seg button')].map(b => Math.round(b.getBoundingClientRect().height)));
      check('Check-list: "Fechamento" continua cabendo na chave da Rotina', umaLinha.length === 3 && umaLinha.join() === antes.join(), [umaLinha, antes]);
    } else {
      const caixinha = page => page.evaluate(() => { const w = document.getElementById('hWeek'); w.textContent = '21/12/2026 → 27/12/2026'; const r = document.createRange(); r.selectNodeContents(w); const b = document.getElementById('weekBox').getBoundingClientRect(), t = r.getBoundingClientRect(); return [b.width, b.height, t.width].map(Math.round).join(); });
      const x = await caixinha(c360.page), y = await caixinha(ant.page);
      check('Lojas: a semana no topo fica no tamanho de antes, na caixinha de antes', m.semana === a.semana && x === y, [m.semana, a.semana, x, y]);
    }
    for (const [n, x] of [['360', c360], ['320', c320], ['antigo', ant], ['computador', pc]]) { check(nome + ' ' + n + ': sem erro de JavaScript', !x.erros.length, x.erros); await x.ctx.close(); }
  }
  const chk = fs.readFileSync(ARQ.chk, 'utf8'), lj = fs.readFileSync(ARQ.lojas, 'utf8');
  check('Check-list: Escala, Banco de horas e cartões da Gestão marcados para não crescer', (chk.match(/class="let-fixa"/g) || []).length >= 5);
  check('Lojas: "×40", categorias do Pedido e botões da Entrega marcados para não crescer', (lj.match(/class="let-fixa"/g) || []).length >= 3);
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
