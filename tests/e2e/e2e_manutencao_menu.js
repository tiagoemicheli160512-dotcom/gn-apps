// Manutenção — MENU DE BAIXO DE 5 (layout 2027, gn-manutencao-menu.js).
//
// Pedido do Tiago (22/12/2026): entre 3 prévias, escolheu "Menu embaixo" para o app Manutenção.
// Esta suíte cobra, com TOQUE DE VERDADE (page.click) e no celular:
//  - a fila de 13 botões do pé que corria para o lado (#botNav) some e entra Chamados · Visitas ·
//    Gastos · Relatórios · Mais; cabe em 360 e 320 px, preso no pé, sem rolar para o lado;
//  - o celular abre em "Todos": número grande de pendentes (com urgentes) e os tipos como filtros,
//    só os que têm pendente; o selo vermelho do Chamados é o número de urgentes;
//  - cada botão chama o setFiltro() de sempre; o Mais abre Auditoria e Guia (o mestre vê Registrar);
//  - chamado aberto há mais tempo entra em qualquer período ("Esta semana" também), no celular e no
//    computador; o resolvido antigo não; Relatórios seguem o período (pedido de 22/12/2026);
//  - gn_mn_menu = 'antigo' fica como antes (13 botões); computador (≥ 768 px) fica como antes.
// Dados: chamados inventados, montados pela função de sempre (_manutItensAtuais).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1500)); };
const ESCONDE = `#login,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gn-cracha-senha{display:none!important}`;

async function abrir(browser, largura, menu) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 760 }, hasTouch: largura < 768 });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  // Aparelho de verdade não tem a chave 'antigo' que tests/_env.js põe: tira antes de abrir, para o app abrir como no celular.
  if (menu) await page.addInitScript(() => { try { localStorage.removeItem('gn_mn_menu'); } catch (e) {} });
  await page.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, ESCONDE);
  for (let t = 1; ; t++) {
    await page.goto('file://' + ARQ);
    try {
      await page.waitForFunction(() => { try { return typeof renderLista === 'function' && typeof setFiltro === 'function' && typeof _manutItensAtuais === 'function' && typeof _mnMenuIr === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
      break;
    } catch (e) { if (t >= 3) throw new Error('o app Manutenção não carregou'); }
  }
  return { ctx, page, erros };
}
// Entra e desenha com 5 chamados inventados (4 pendentes: 2 Informática, 1 urgente; 1 Estrutura; 1 Louça; 1 resolvido).
const entrar = (page, mestre, menu) => page.evaluate(([mestre, menu]) => {
  if (menu) localStorage.removeItem('gn_mn_menu'); else localStorage.setItem('gn_mn_menu', 'antigo');
  const d = new Date(Date.now() - 2 * 864e5), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const it = (id, tipo, desc, prio, status) => ({ id, tipo, descricao: desc, setor: 'Salão', status, prioridade: prio, criado_em: d.toISOString(), situacao: '', qtd: '', fotoBase64: '' });
  const rows = [{ loja: 'PEDREIRA', data_operacao: iso, manutencao: [
    it(1, 'Informática', 'Computador do caixa não liga', 'Urgente', 'Pendente'), it(2, 'Informática', 'Impressora falhando', 'Normal', 'Pendente'),
    it(3, 'Estrutura', 'Porta do banheiro', 'Normal', 'Pendente'), it(4, 'Utensílio / Louça', 'Copo de suco', 'Normal', 'Pendente'),
    it(5, 'Exaustor', 'Exaustor barulhento', 'Normal', 'Resolvido')] }];
  S.itens = _manutItensAtuais(rows, []);
  S.usuario = mestre ? { nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } } : { nome: 'Renata', cargo: 'gerente', loja: 'PEDREIRA', permissoes: {} };
  document.getElementById('app').classList.remove('hidden');
  renderFiltros(); renderBotNav(); renderLista();
  return S.itens.length;
}, [mestre, menu]);
const filtro = page => page.evaluate(() => S.filtro);

// Chamados com datas: um aberto há 20 dias (seguiu na lista até hoje), um resolvido há 20 dias e um novo.
const comDatas = page => page.evaluate(() => {
  const iso = n => { const d = new Date(Date.now() - n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const it = (id, tipo, desc, status) => ({ id, tipo, descricao: desc, setor: 'Cozinha', status, prioridade: 'Normal', situacao: '', qtd: '', fotoBase64: '' });
  const velho = it(11, 'Estrutura', 'Azulejo solto', 'Pendente'), res = it(12, 'Exaustor', 'Filtro sujo', 'Resolvido'), novo = it(13, 'Informática', 'Mouse quebrado', 'Pendente');
  S.itens = _manutItensAtuais([{ loja: 'PEDREIRA', data_operacao: iso(20), manutencao: [velho, res] }, { loja: 'PEDREIRA', data_operacao: iso(0), manutencao: [velho, res, novo] }], []);
  S.periodo = 'semana'; renderFiltros(); renderBotNav(); renderLista();
  const pend = [...document.querySelectorAll('#botNav .bot-tab')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).join('|');
  return { n: (document.querySelector('.mnm-hero .n') || {}).textContent, cartoes: [...document.querySelectorAll('#lista .icard')].map(c => /Azulejo/.test(c.textContent) ? 'velho' : /Mouse/.test(c.textContent) ? 'novo' : /Filtro/.test(c.textContent) ? 'res' : '?').sort().join(','),
    rel: getItensFiltradosPorLojaEPeriodo().map(m => m.descricao).sort().join(','), nav: pend, filtro: S.filtro };
});
async function toque(page, sel) {
  try { await page.click(sel, { timeout: 6000 }); }
  catch (err) {
    const d = await page.evaluate(s => { const b = document.querySelector(s); if (!b) return 'sem ' + s; const r = b.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return JSON.stringify({ r: [r.left, r.top, r.right, r.bottom], vp: [innerWidth, innerHeight], topo: el ? (el.id || el.className || el.tagName) + ' / ' + (el.outerHTML || '').slice(0, 160) : null }); }, sel);
    throw new Error('toque em ' + sel + ' não chegou: ' + d);
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  try {
    for (const largura of [360, 320]) {
      const { ctx, page, erros } = await abrir(browser, largura, true);
      const L = largura + 'px: ';
      const n = await entrar(page, false, true);
      check(L + 'chamados inventados carregados', n === 5, n);
      const e = await page.evaluate(() => {
        const m = document.getElementById('mnm-menu'), r = m.getBoundingClientRect(), bts = [...m.querySelectorAll('button')];
        return { on: document.body.classList.contains('mnm-on'), nav: getComputedStyle(document.getElementById('botNav')).display,
          baixo: r.bottom, alt: r.height, dir: r.right, vh: innerHeight, vw: innerWidth, rol: document.documentElement.scrollWidth,
          txt: bts.map(b => b.dataset.mnm).join(','), fora: bts.filter(b => { const q = b.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth + 0.5; }).length,
          selo: (bts[0].querySelector('i') || {}).textContent || '', pad: parseFloat(getComputedStyle(document.getElementById('lista')).paddingBottom) };
      });
      check(L + 'menu ligado e a fila de 13 que corria para o lado escondida', e.on && e.nav === 'none', e);
      check(L + 'Chamados, Visitas, Gastos, Relatórios e Mais', e.txt === 'Chamados,Visitas,Gastos,Relatórios,mais', e.txt);
      check(L + 'cabe na largura (nenhum botão fora, sem rolar para o lado)', e.fora === 0 && e.dir <= e.vw + 0.5 && e.rol <= e.vw + 1, e);
      check(L + 'preso no pé e a lista não fica atrás dele', Math.abs(e.baixo - e.vh) <= 2 && e.pad >= e.alt, e);
      check(L + 'selo do Chamados = 1 urgente', e.selo === '1', e.selo);
      const topo = await page.evaluate(() => ({ f: S.filtro, n: (document.querySelector('.mnm-hero .n') || {}).textContent, s: (document.querySelector('.mnm-hero .s') || {}).textContent,
        chips: [...document.querySelectorAll('.mnm-tipos button')].map(b => b.textContent.trim()).join('|'), cartoes: document.querySelectorAll('#lista .icard').length }));
      check(L + 'abre em Todos com 4 pendentes e 1 urgente', topo.f === 'Todos' && topo.n === '4' && /1 urgente/.test(topo.s), topo);
      check(L + 'filtros só dos tipos com pendente (sem Exaustor resolvido)', /^Todos 4\|.*Estrutura 1\|.*Informática 2\|.*Louça 1$/.test(topo.chips), topo.chips);
      check(L + 'Todos lista os 4 pendentes', topo.cartoes === 4, topo.cartoes);

      await toque(page, '.mnm-tipos button[data-mnm-tipo="Informática"]');
      check(L + 'toque no filtro Informática abre a lista de sempre do tipo', (await filtro(page)) === 'Informática' && (await page.locator('#lista .icard').count()) === 2);
      await toque(page, '#mnm-menu button[data-mnm="Visitas"]');
      check(L + 'toque em Visitas abre Visitas', (await filtro(page)) === 'Visitas' && !(await page.locator('#mnm-topo').count()));
      await toque(page, '#mnm-menu button[data-mnm="Gastos"]');
      check(L + 'toque em Gastos abre Gastos', (await filtro(page)) === 'Gastos');
      await toque(page, '#mnm-menu button[data-mnm="Relatórios"]');
      check(L + 'toque em Relatórios abre Relatórios', (await filtro(page)) === 'Relatórios');
      await toque(page, '#mnm-menu button[data-mnm="mais"]');
      const mais = await page.evaluate(() => [...document.querySelectorAll('#mnm-veu.on button')].map(b => b.dataset.mnmMais).join(','));
      check(L + 'Mais abre Auditoria e Guia (gerente sem Registrar)', mais === 'Auditoria,Guia', mais);
      await toque(page, '#mnm-veu button[data-mnm-mais="Auditoria"]');
      check(L + 'Mais › Auditoria abre e fecha a folha', (await filtro(page)) === 'Auditoria' && !(await page.locator('#mnm-veu.on').count())
        && (await page.locator('#mnm-menu button[data-mnm="mais"].on').count()) === 1);
      await toque(page, '#mnm-menu button[data-mnm="Chamados"]');
      check(L + 'Chamados volta para Todos', (await filtro(page)) === 'Todos' && (await page.locator('#lista .icard').count()) === 4);

      if (largura === 360) {
        await entrar(page, true, true);
        await toque(page, '#mnm-menu button[data-mnm="mais"]');
        const m2 = await page.evaluate(() => [...document.querySelectorAll('#mnm-veu.on button')].map(b => b.dataset.mnmMais).join(','));
        check(L + 'mestre: Mais tem Registrar', m2 === 'Auditoria,Guia,Registrar', m2);
        await toque(page, '#mnm-veu button[data-mnm-mais="Registrar"]');
        check(L + 'mestre: Registrar abre', (await filtro(page)) === 'Registrar');
        await entrar(page, false, true);
        await toque(page, '#mnm-menu button[data-mnm="Chamados"]');   // sai do Registrar do mestre: volta a Todos
        const p = await comDatas(page);
        check(L + '"Esta semana": aberto há 20 dias entra no número e na lista; resolvido antigo não', p.n === '2' && p.cartoes === 'novo,velho', p);
        check(L + 'Relatórios: todos os abertos; resolvido só no período', p.rel === 'Azulejo solto,Mouse quebrado', p);
      }
      try { await page.screenshot({ path: require('path').join(CAMINHOS.TMP, 'manut-menu-' + largura + '.png') }); } catch (x) {}
      check(L + 'sem erro na página', !erros.length, erros.join(' | '));
      await ctx.close();
    }
    { // 'antigo'
      const { ctx, page, erros } = await abrir(browser, 360);
      await entrar(page, false, false);
      const e = await page.evaluate(() => ({ on: document.body.classList.contains('mnm-on'), f: S.filtro, nav: getComputedStyle(document.getElementById('botNav')).display,
        n: document.querySelectorAll('#botNav .bot-tab').length }));
      check("gn_mn_menu = 'antigo': fila de 13 de sempre, sem menu, começa em Estrutura", !e.on && e.nav !== 'none' && e.n === 13 && e.f === 'Estrutura', e);
      check("'antigo': sem erro", !erros.length, erros.join(' | '));
      await ctx.close();
    }
    { // computador
      const { ctx, page, erros } = await abrir(browser, 1024, true);
      await entrar(page, false, true);
      const e = await page.evaluate(() => ({ on: document.body.classList.contains('mnm-on'), f: S.filtro }));
      check('computador (1024 px): igual, sem menu novo e sem "Todos"', !e.on && e.f === 'Estrutura', e);
      const p = await comDatas(page);
      check('computador, "Esta semana": Estrutura mostra o aberto há 20 dias (lista e número do botão)', p.cartoes === 'velho' && /Estrutura\s*1/.test(p.nav), p);
      check('computador: sem erro', !erros.length, erros.join(' | '));
      await ctx.close();
    }
  } catch (err) { check('suíte rodou até o fim', false, String(err && err.message).replace(/\s+/g, ' ')); }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
