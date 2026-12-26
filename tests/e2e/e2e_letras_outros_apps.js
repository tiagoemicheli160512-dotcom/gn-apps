// Letras maiores no celular nos outros nove apps (gn-letras.js, 26/12/2026): Caixa, Pedidos, Gorjetas, Mestra, RH,
// Manutenção, Avaliações, Inventário e Usuários. Cobra em cada um, comparando com a página sem a mudança:
//  - 10 → 12 e 11 → 12,5 no elemento; de 13 pra cima igual; letra miúda do <style> também cresce;
//  - o cabeçalho (let-cab) fica idêntico, senão o "Sair" do Caixa cai pra outra linha;
//  - nenhuma letra encolhe; computador e gn_letras = 'antigo' ficam como antes; nenhum erro de JavaScript;
//  - lugares apertados: grade por bandeira, três valores do dia, abas do Inventário, tabela do mês da Mestra;
//  - nome de produto e de pessoa quebra em duas linhas em vez de cortar.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
const APPS = { caixa: 'ARQ_CAIXA', pedidos: 'ARQ_PEDIDOS', comissoes: 'ARQ_COM', 'comissoes-mestra': 'ARQ_MESTRA', rh: 'ARQ_RH', manutencao: 'ARQ_MANUT', avaliacoes: 'ARQ_AVAL', inventario: 'ARQ_INV', usuarios: 'ARQ_USUARIOS' };
const SB_LIB = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 600)); };

const medir = () => {
  const d = document.createElement('div');
  d.innerHTML = '<p style="font-size:10px">a</p><p style="font-size: 11px">a</p><p style="font-size:13px">a</p><p style="font-size:15px">a</p>' +
    '<div class="let-cab" style="font-size:10px"><b style="font-size:11px">a</b></div>' +
    '<div class="cb-linha"><i class="cb-app">1</i><i class="cb-nm">1</i></div><div class="caixa-row"><i class="vl">1</i><i class="vv">1</i></div>' +
    '<nav class="bot-nav"><i class="bot-tab">1</i></nav><table class="rtbl"><tr><td>1</td><td>2</td></tr></table>' +
    '<div class="hist-bts"><button class="hist-bt">1</button></div><div class="prod-row"><i class="prod-nome">1</i></div><div class="user-info"><i class="user-name">1</i></div>';
  document.body.appendChild(d);
  const cs = s => getComputedStyle(d.querySelector(s)), f = s => parseFloat(cs(s).fontSize);
  const r = { soltas: [...d.querySelectorAll('p')].map(e => parseFloat(getComputedStyle(e).fontSize)).join(), cab: f('.let-cab') + ',' + f('.let-cab b'),
    band: f('.cb-app') + ',' + f('.cb-nm'), dia: f('.vl') + ',' + f('.vv'), aba: f('.bot-tab'), hist: f('.hist-bt'), mes: f('.rtbl td'), prod: cs('.prod-nome').whiteSpace, pes: cs('.user-name').whiteSpace };
  d.remove();
  const cab = document.querySelector('.let-cab') || document.querySelector('.app-header,.header,.hdr,header');
  r.temCab = !!document.querySelector('.let-cab');
  const lista = raiz => raiz ? [...raiz.querySelectorAll('*')].filter(e => !e.closest('script,style,svg')).map(e => [e.tagName + '#' + e.id + '.' + e.className, parseFloat(getComputedStyle(e).fontSize)]) : [];
  r.cabTam = JSON.stringify(lista(cab).map(x => x[1])); r.todas = lista(document.body);
  r.larga = document.documentElement.scrollWidth - innerWidth;
  // Regras de <style>: cada tamanho miúdo ganhou a regra nova logo depois.
  r.regras = [...document.styleSheets].filter(s => s.ownerNode && s.ownerNode.nodeName === 'STYLE' && s.ownerNode.id !== 'gn-letras-css')
    .reduce((n, s) => n + [...s.cssRules].filter(x => x.media && /screen and \(max-width: ?767px\)/.test(x.media.mediaText) && x.cssRules.length === 1 && x.cssRules[0].style && x.cssRules[0].style.fontSize).length, 0);
  return r;
};
async function abrir(browser, app, largura, antigo) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 780 }, hasTouch: largura < 768, timezoneId: 'America/Sao_Paulo' });
  await ctx.addInitScript(a => { try { if (a) localStorage.setItem('gn_letras', 'antigo'); else localStorage.removeItem('gn_letras'); } catch (e) {} }, !!antigo);
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: /supabase/.test(r.request().url()) ? SB_LIB : '' }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + (process.env[APPS[app]] || CAMINHOS.pub('gn-' + app + '.html')), { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const m = await page.evaluate(medir); m.erros = erros; await ctx.close(); return m;
}
// Letra que ficou menor que na página sem a mudança (casa por elemento, na ordem).
const encolheu = (novo, velho) => { const q = {}; velho.forEach(([k, v]) => (q[k] = q[k] || []).push(v)); return novo.filter(([k, v]) => { const o = q[k] && q[k].shift(); return o && v < o; }).slice(0, 5); };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  for (const app of Object.keys(APPS)) {
    const [m, p, a, d, da] = await Promise.all([[360], [320], [360, true], [1280], [1280, true]].map(x => abrir(browser, app, ...x)));
    check(app + ': 10 → 12 e 11 → 12,5; 13 e 15 iguais', m.soltas === '12,12.5,13,15', m.soltas);
    check(app + ': letra miúda do <style> também cresce (' + m.regras + ' regras)', app === 'avaliacoes' ? true : m.regras > 5, m.regras);
    check(app + ': cabeçalho igual ao de antes', m.cab === '10,11' && m.cabTam === a.cabTam && (app === 'avaliacoes' || m.temCab), [m.cab, m.cabTam, a.cabTam]);
    const e = encolheu(m.todas, a.todas); check(app + ': nenhuma letra encolhe', e.length === 0, e);
    check(app + ': não passa da largura em 360 e 320', m.larga <= Math.max(0, a.larga) && p.larga <= 0, [m.larga, p.larga, a.larga]);
    check(app + ': computador igual e chave "antigo" desliga', JSON.stringify(d.todas) === JSON.stringify(da.todas) && d.soltas === '10,11,13,15' && a.soltas === '10,11,13,15', [d.soltas, a.soltas]);
    check(app + ': sem erro de JavaScript', !m.erros.filter(x => !a.erros.includes(x)).length, m.erros);
    if (app === 'caixa') check('caixa: grade por bandeira cabe na coluna fixa', m.band === '10.5,11', m.band);
    if (app === 'caixa') check('caixa: Relançar, Reimprimir e Reabrir cabem na mesma linha', m.hist === 12 && p.hist === 11, [m.hist, p.hist]);
    if (app === 'comissoes') check('comissoes: três valores do dia cabem lado a lado', m.dia === '9.5,12', m.dia);
    if (app === 'inventario') check('inventario: as cinco abas de baixo cabem', m.aba === 10, m.aba);
    if (app === 'comissoes-mestra') check('mestra: primeira coluna do mês', m.mes === 11, m.mes);
    if (app === 'pedidos') check('pedidos: nome do produto quebra em vez de cortar', m.prod === 'normal' && a.prod === 'nowrap' && d.prod === 'nowrap', [m.prod, a.prod, d.prod]);
    if (app === 'usuarios') check('usuarios: nome da pessoa quebra em vez de cortar', m.pes === 'normal' && a.pes === 'nowrap', [m.pes, a.pes]);
  }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
