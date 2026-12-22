// Lojas — MENU DE BAIXO DE 5 (layout 2027, gn-lojas-menu.js).
//
// Pedido do Tiago (22/12/2026): entre 3 prévias, escolheu "Menu embaixo" para o app Lojas.
// Esta suíte cobra, com TOQUE DE VERDADE (page.click) e no celular:
//  - a fila de 11 botões que corria para o lado (#nav) some e entra Início · Pedido · Entrega ·
//    Notas · Mais; cabe em 360 e 320 px, preso no pé, e o conteúdo não fica atrás dele;
//  - cada botão abre a aba pelo goTab() de sempre; o Mais abre a folha com as outras abas;
//  - o pontinho de aviso da aba (dot-*) aparece no botão dela, com a mesma cor de hoje (o âmbar
//    do Pedido quer dizer "já preenchido", não pendência);
//  - estoquista ([pedido, entrega] → + notas e hortifruti) vê só o que já via;
//  - gn_lj_menu = 'antigo' fica como antes — e a escolha sobrevive à limpeza de versão nova
//    (o Lojas apaga as chaves gn_ do aparelho quando muda de versão);
//  - computador (≥ 768 px) fica como antes.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1500)); };
const ESCONDE = `#loginOverlay,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso{display:none!important}`;

async function abrir(browser, largura) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 760 }, hasTouch: largura < 768 });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, ESCONDE);
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try {
      await page.waitForFunction(() => { try { return typeof render === 'function' && typeof goTab === 'function' && typeof carregarPermissaoAbas === 'function' && typeof _ljMenuAtualizar === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
      break;
    } catch (e) { if (t >= 3) throw new Error('o app Lojas não carregou'); }
  }
  return { ctx, page, erros };
}
// Entra como alguém da loja e desenha. menu=true tira a chave 'antigo' que tests/_env.js põe.
const entrar = (page, cargo, abas, menu) => page.evaluate(([cargo, abas, menu]) => {
  if (menu) localStorage.removeItem('gn_lj_menu'); else localStorage.setItem('gn_lj_menu', 'antigo');
  localStorage.setItem('gn_session_v1', JSON.stringify({ nome: 'Renata', cargo, loja: 'PEDREIRA', ts: Date.now(), permissoes: abas ? { lojas_abas: abas } : {} }));
  usuarioAtual = { nome: 'Renata', cargo, loja: 'PEDREIRA', id: 1, validado: true };
  loja = 'PEDREIRA'; tab = abas ? 'pedido' : 'home';
  const lo = document.getElementById('loginOverlay'); if (lo) lo.style.display = 'none';   // entrou: a tela de login sai, como no app
  carregarPermissaoAbas(); render(); _ljMenuAtualizar();
}, [cargo, abas, menu]);
const aba = page => page.evaluate(() => tab);
async function toque(page, sel) {
  try { await page.click(sel, { timeout: 6000 }); }
  catch (err) {
    const d = await page.evaluate(s => { const b = document.querySelector(s); if (!b) return 'sem ' + s; const r = b.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return JSON.stringify({ r: [r.left, r.top, r.right, r.bottom], vp: [innerWidth, innerHeight], topo: el ? (el.id || el.className || el.tagName) + ' / ' + (el.outerHTML || '').slice(0, 160) : null,
        pai: el && el.closest('[id]') ? el.closest('[id]').id : null }); }, sel);
    throw new Error('toque em ' + sel + ' não chegou: ' + d);
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  try {
    for (const largura of [360, 320]) {
      const { ctx, page, erros } = await abrir(browser, largura);
      const L = largura + 'px: ';
      await entrar(page, 'gerente', null, true);
      const e = await page.evaluate(() => {
        const m = document.getElementById('ljm-menu'), r = m.getBoundingClientRect(), bts = [...m.querySelectorAll('button')];
        const ct = document.getElementById('content');
        return { on: document.body.classList.contains('ljm-on'), nav: getComputedStyle(document.getElementById('nav')).display,
          alt: r.height, baixo: r.bottom, dir: r.right, vh: innerHeight, vw: innerWidth, rol: document.documentElement.scrollWidth,
          ids: bts.map(b => b.dataset.ljm).join(','), fora: bts.filter(b => { const q = b.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth + 0.5; }).length,
          pad: parseFloat(getComputedStyle(ct).paddingBottom) };
      });
      check(L + 'menu ligado e a fila que corria para o lado escondida', e.on && e.nav === 'none', e);
      check(L + 'Início, Pedido, Entrega, Notas e Mais', e.ids === 'home,pedido,entrega,notas,mais', e.ids);
      check(L + 'cabe na largura (nenhum botão fora, sem rolar para o lado)', e.fora === 0 && e.dir <= e.vw + 0.5 && e.rol <= e.vw + 1, e);
      check(L + 'preso no pé e o conteúdo não fica atrás dele', Math.abs(e.baixo - e.vh) <= 2 && e.pad >= e.alt, e);

      await toque(page, '#ljm-menu button[data-ljm="pedido"]');
      check(L + 'toque em Pedido abre o Pedido', (await aba(page)) === 'pedido' && (await page.locator('#ljm-menu button[data-ljm="pedido"].on').count()) === 1);
      await toque(page, '#ljm-menu button[data-ljm="entrega"]');
      check(L + 'toque em Entrega abre a Entrega', (await aba(page)) === 'entrega');
      await toque(page, '#ljm-menu button[data-ljm="notas"]');
      check(L + 'toque em Notas abre as Notas', (await aba(page)) === 'notas');
      await toque(page, '#ljm-menu button[data-ljm="mais"]');
      const mais = await page.evaluate(() => [...document.querySelectorAll('#ljm-veu.on button')].map(b => b.dataset.ljmMais).join(','));
      check(L + 'Mais abre a folha com as outras 8 abas do gerente', mais === 'entradas,estoque,hortifruti,vinculos,transf,barris,avarias,guia', mais);
      await toque(page, '#ljm-veu button[data-ljm-mais="barris"]');
      check(L + 'Mais › Barris abre os Barris e fecha a folha', (await aba(page)) === 'barris' && !(await page.locator('#ljm-veu.on').count())
        && (await page.locator('#ljm-menu button[data-ljm="mais"].on').count()) === 1);
      await toque(page, '#ljm-menu button[data-ljm="mais"]');
      await toque(page, '#ljm-veu button[data-ljm-mais="entradas"]');
      check(L + 'Mais › Entradas abre as Entradas', (await aba(page)) === 'entradas');
      await toque(page, '#ljm-menu button[data-ljm="home"]');
      check(L + 'Início volta ao Fluxo da semana', (await aba(page)) === 'home' && /fluxo da semana/i.test(await page.locator('#content').innerText()));

      if (largura === 360) {
        await page.evaluate(() => { document.getElementById('dot-pedido').classList.remove('hidden'); });
        await page.waitForTimeout(200);
        const cor = await page.evaluate(() => { const i = document.querySelector('#ljm-menu button[data-ljm="pedido"] i'); return { menu: i ? getComputedStyle(i).backgroundColor : null, nav: getComputedStyle(document.getElementById('dot-pedido')).backgroundColor }; });
        // O do Pedido é âmbar e quer dizer "já tem item preenchido" — não pode virar vermelho de pendência.
        check(L + 'pontinho do Pedido aparece no botão com a mesma cor âmbar de hoje', !!cor.menu && cor.menu === cor.nav && cor.menu === 'rgb(217, 119, 6)', cor);
        await page.evaluate(() => { document.getElementById('dot-barris').classList.remove('hidden'); });
        await page.waitForTimeout(200);
        const corMais = await page.evaluate(() => { const i = document.querySelector('#ljm-menu button[data-ljm="mais"] i'); return i ? getComputedStyle(i).backgroundColor : null; });
        check(L + 'pontinho vermelho dos Barris aparece no Mais com a cor dele', corMais === 'rgb(220, 38, 38)', corMais);
        await page.evaluate(() => { document.getElementById('dot-barris').classList.add('hidden'); document.getElementById('dot-hortifruti').classList.remove('hidden'); });
        await page.waitForTimeout(200);
        const corMais2 = await page.evaluate(() => { const i = document.querySelector('#ljm-menu button[data-ljm="mais"] i'); return i ? getComputedStyle(i).backgroundColor : null; });
        check(L + 'só o Hortifruti com aviso: o Mais fica verde, como o pontinho dele', corMais2 === 'rgb(22, 163, 74)', corMais2);
        await page.evaluate(() => document.getElementById('dot-hortifruti').classList.add('hidden'));

        // Estoquista: só o que já via (pedido, entrega + notas e hortifruti que vêm junto).
        await entrar(page, 'estoquista', ['pedido', 'entrega'], true);
        const ids = await page.evaluate(() => [...document.querySelectorAll('#ljm-menu button')].map(b => b.dataset.ljm).join(','));
        await toque(page, '#ljm-menu button[data-ljm="mais"]');
        const m2 = await page.evaluate(() => [...document.querySelectorAll('#ljm-veu.on button')].map(b => b.dataset.ljmMais).join(','));
        // O que a fila de sempre (#nav) mostraria a ele — o menu tem que mostrar exatamente isso.
        const naFila = await page.evaluate(() => [...document.querySelectorAll('#nav .nav-btn')].filter(b => b.style.display !== 'none' && getComputedStyle(b).display !== 'none')
          .map(b => b.id.replace('nav-', '')).filter(k => k !== 'guia').sort().join(','));
        const noMenu = (ids.split(',').filter(k => k !== 'mais').concat(m2.split(',').filter(k => k !== 'guia' && k !== 'avarias'))).sort().join(',');
        check(L + 'estoquista: menu mostra só o que a fila de sempre mostrava a ele (sem Estoque, Entradas, Vínculos)', ids === 'pedido,entrega,notas,mais' && noMenu === naFila && !/estoque|entradas|vinculos/.test(m2), ids + ' / ' + m2 + ' / fila: ' + naFila);
        await toque(page, '#ljm-veu button[data-ljm-mais="hortifruti"]');
        check(L + 'estoquista: Mais › Hortifruti abre', (await aba(page)) === 'hortifruti');
      }
      try { await page.screenshot({ path: require('path').join(CAMINHOS.TMP, 'lojas-menu-' + largura + '.png') }); } catch (x) {}
      check(L + 'sem erro na página', !erros.length, erros.join(' | '));
      await ctx.close();
    }

    { // 'antigo' — a chave do tests/_env.js sobreviveu à limpeza de versão do próprio Lojas.
      const { ctx, page, erros } = await abrir(browser, 360);
      const chave = await page.evaluate(() => localStorage.getItem('gn_lj_menu'));
      check("a escolha 'antigo' sobrevive à limpeza de versão nova do Lojas", chave === 'antigo', chave);
      await entrar(page, 'gerente', null, false);
      const e = await page.evaluate(() => ({ on: document.body.classList.contains('ljm-on'), nav: getComputedStyle(document.getElementById('nav')).display }));
      check("gn_lj_menu = 'antigo': fila de sempre e sem menu", !e.on && e.nav !== 'none', e);
      check("'antigo': sem erro", !erros.length, erros.join(' | '));
      await ctx.close();
    }
    { // computador
      const { ctx, page, erros } = await abrir(browser, 1024);
      await entrar(page, 'gerente', null, true);
      const on = await page.evaluate(() => document.body.classList.contains('ljm-on'));
      check('computador (1024 px): igual, sem menu novo', !on);
      check('computador: sem erro', !erros.length, erros.join(' | '));
      await ctx.close();
    }
  } catch (err) { check('suíte rodou até o fim', false, String(err && err.message).replace(/\s+/g, ' ')); }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
