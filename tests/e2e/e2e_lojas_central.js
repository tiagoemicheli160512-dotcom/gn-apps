// Lojas no COMPUTADOR — central com avisos (layout 2027, gn-lojas-central.js).
// Pedido do Tiago (31/12/2026): o próximo app no mesmo layout do Painel, da Home da loja e do Check-list.
// Cobra:
//  - coluna, abas no topo e Buscar: toda aba que a fila de sempre (#nav) mostra continua alcançável, e só elas;
//  - NADA do app muda: o conteúdo de cada aba é igual, letra por letra, ao do layout antigo;
//  - digitar no Pedido guarda e grava igual; quem está com texto digitado não perde ao estreitar a janela;
//  - as travas (nota, entrega vencida) continuam barrando a troca de aba feita pela coluna e pela direita;
//  - direita: os avisos saem dos dados do app, respeitam a permissão e levam à aba; no Início os cartões de
//    aviso vão para lá sem se repetir e voltam ao lugar no Antigo, ao estreitar e ao imprimir;
//  - cabeçalho e busca presos ao rolar (no layout antigo o cabeçalho ia embora depois de uma tela);
//  - tema escuro sem gravar escolha, escolha do aparelho vence, nada ilegível nos dois temas;
//  - "Antigo" e "Layout 2027" vão e voltam; abaixo de 1100 px, no celular e no login, igual a antes.
// Contraprova: com o arquivo do origin/main (ARQ_LOJAS=public/_base_lojas.html) falha na espera de _ljCentral.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700)); };
const ESCONDE = `#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-vendahist-faixa{display:none!important}`;
const S = '2026-12-28';
const prov = (id, forn, prod, und, q, v, x) => Object.assign({ id, pedido_id: 'p1', catalogo_id: 'c' + id, loja_slug: 'pedreira', fornecedor: forn, data_entrega: '2026-12-30', data_entrega_fim: null, qtd_prevista: q, valor_previsto: v, status: 'AGUARDANDO', gn_catalogo: { produto: prod, und, item_id: 1 }, gn_pedidos: { data_pedido: S, regiao: 'RJ', semana_inicio: S } }, x);
const PEND = [prov('a', 'AMBEV', 'Chopp Claro 50 L', 'UN', 4, 1980), prov('b', 'CIA DA CARNE', 'Picanha', 'KG', 40, 2760), prov('c', 'WASAN', 'Embalagem G', 'PCT', 12, 384, { data_entrega: '2026-12-29' })];
const HIST = [prov('h', 'PETISCOS', 'Batata frita', 'PCT', 30, 840, { status: 'RECEBIDO_OK', data_entrega: '2026-12-29', atualizado_em: '2026-12-29T12:00:00Z', gn_recebimentos: [{ qtd_recebida: 30, valor_recebido: 840, nota_numero: '888222', nota_valor: 840, validado_por: 'Teste', validado_em: '2026-12-29T12:00:00Z' }] })];
const BAR = [{ id: 'b1', produto: 'Barril Chopp vinho 30 litros', fornecedor: 'DUGOMES', validade: '2026-12-29', status: 'ATIVO' }, { id: 'b2', produto: 'Barril Chopp claro 50 litros', fornecedor: 'AMBEV', validade: '2027-02-20', status: 'ATIVO' }];

async function abrir(browser, o) {
  o = Object.assign({ w: 1366, h: 650, cargo: 'gerente', central: true, entra: true }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
  await ctx.addInitScript(([o, css]) => {
    try {
      localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_push_ativo', '1');
      // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
      if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); if (o.central) localStorage.removeItem('gn_lj_pc'); }
      if (o.menu) localStorage.removeItem('gn_lj_menu');
      if (o.tema) localStorage.setItem('gn_tema', o.tema);
    } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css + (o.entra ? '#loginOverlay{display:none!important}' : ''); document.head.appendChild(s); });
  }, [o, ESCONDE]);
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof render === 'function' && typeof provisoesEntrega !== 'undefined' && !!window._ljMenuAtualizar && !!window._ljCentral; } catch (e) { return false; } }, null, { timeout: 12000 }); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: o Lojas não carregou (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  if (o.entra) await page.evaluate(([o, PEND, HIST, BAR]) => {
    const G = o.cargo === 'mestre', c = x => JSON.parse(JSON.stringify(x));
    localStorage.setItem('gn_session_v1', JSON.stringify({ nome: 'Teste', cargo: o.cargo, loja: G ? 'GERAL' : 'PEDREIRA', ts: Date.now(), permissoes: o.abas ? { lojas_abas: o.abas } : {} }));
    usuarioAtual = { nome: 'Teste', cargo: o.cargo, loja: G ? 'GERAL' : 'PEDREIRA', id: 1, validado: true }; loja = 'PEDREIRA'; lojaForcada = G ? null : 'PEDREIRA';
    sbRequest = async rota => /status=eq\.AGUARDANDO/.test(rota) ? c(PEND) : /^gn_provisoes\?.*status=in/.test(rota) ? c(HIST) : /^gn_barris_validade/.test(rota) ? c(BAR) : [];
    window.__salvou = 0; autoSave = () => { window.__salvou++; };
    const k = lojaKey();
    estIniAll[k] = {}; minAll[loja] = {}; vendasAll = {}; contAll = {}; pedidoAll = { [k]: {} };
    SEED.insumos.forEach((n, i) => { estIniAll[k][n] = i < 3 ? 0 : 20; minAll[loja][n] = 5; });
    entradasAll = { [k]: [{ id: 'e1', data: '2026-12-29', nf: '777', fornecedor: 'AMBEV', insumo: SEED.insumos[8], qtd: 5, custoUnit: 6.5, ts: 1 }] };
    transferAll = { [k]: [{ id: 't1', data: '2026-12-29', origem: 'BANGU', destino: 'PEDREIRA', insumo: 'ARROZ', qtd: 10, unidade: 'KG', motivo: '' }] };
    const lo = document.getElementById('loginOverlay'); if (lo) lo.remove();
    provisoesEntrega = c(PEND); provisoesHistorico = c(HIST); barrisAtivos = c(BAR);
    tab = o.abas ? 'pedido' : 'home'; carregarPermissaoAbas(); render();
  }, [o, PEND, HIST, BAR]);
  await page.waitForTimeout(250);
  return { ctx, page, erros };
}
const ir = async (page, k) => { await page.evaluate(k => { goTab(k); scrollTo(0, 0); }, k); await page.waitForTimeout(120); };
const ler = page => page.evaluate(() => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
  return { tab, on: document.body.classList.contains('ljc-on'), nav: vis(document.getElementById('nav')), col: vis(document.getElementById('ljc-col')), lado: vis(document.getElementById('ljc-lado')),
    partes: [...document.querySelectorAll('#ljc-col button')].map(b => b.dataset.ljcIr).join(), ativa: (document.querySelector('#ljc-col button.on') || { dataset: {} }).dataset.ljcIr,
    abas: [...document.querySelectorAll('#ljc-abas button')].map(b => b.dataset.aba).join(), aberta: (document.querySelector('#ljc-abas button.on') || { dataset: {} }).dataset.aba,
    tit: (document.getElementById('ljc-tit') || {}).textContent, avisos: [...document.querySelectorAll('#ljc-lista button')].map(b => b.dataset.aviso + ': ' + b.querySelector('b').textContent),
    cartoes: [...document.querySelectorAll('#ljc-avisos > *')].map(e => e.textContent.trim().slice(0, 22)), tema: document.documentElement.getAttribute('data-tema') || 'claro',
    rol: document.documentElement.scrollWidth - innerWidth };
});
// O conteúdo da aba sem as marcas da central (classe do fluxo e os lugares guardados), com os cartões da direita de volta.
const conteudo = page => page.evaluate(() => {
  const c = document.getElementById('content').cloneNode(true), l = [...document.querySelectorAll('#ljc-avisos > *')];
  const w = document.createTreeWalker(c, NodeFilter.SHOW_COMMENT), m = []; while (w.nextNode()) if (w.currentNode.data === 'ljc') m.push(w.currentNode);
  const orig = document.createTreeWalker(document.getElementById('content'), NodeFilter.SHOW_COMMENT), mo = []; while (orig.nextNode()) if (orig.currentNode.data === 'ljc') mo.push(orig.currentNode);
  m.forEach((x, i) => { const e = l.find(e => e.__lugar === mo[i]); if (e) x.replaceWith(e.cloneNode(true)); });
  c.querySelectorAll('.ljc-fluxo').forEach(e => { e.classList.remove('ljc-fluxo'); if (!e.className) e.removeAttribute('class'); });
  return c.innerHTML.replace(/(position:sticky;top:)\d+px/g, '$1Npx');   // a altura do cabeçalho muda; o resto, não
});
const CONTRASTE = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = x => { c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lu = x => x.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), out = new Set();
  document.querySelectorAll('#content *,#ljc-lado *,#ljc-col *,#header *').forEach(e => {
    const R = e.getBoundingClientRect(); if (!R.width || !R.height || e.closest('option,[disabled]')) return;
    if (![...e.childNodes].some(n => n.nodeType === 3 && /[\wÀ-ú]/.test(n.textContent))) return;
    const st = getComputedStyle(e); if (st.visibility === 'hidden') return;
    const pilha = []; let k = e, op = 1;
    while (k) { const s = getComputedStyle(k); op *= +s.opacity; const g = s.backgroundImage.includes('gradient') && s.backgroundImage.match(/rgba?\([^)]+\)/); pilha.push(rgb(g ? g[0] : s.backgroundColor)); if (pilha[pilha.length - 1][3] > .98) break; k = k.parentElement; }
    let bg = [255, 255, 255, 1]; pilha.reverse().forEach(x => { bg = over(x, bg); });
    let fg = rgb(st.color); fg[3] *= op; fg = over(fg, bg); const a = lu(fg), d = lu(bg), z = (Math.max(a, d) + .05) / (Math.min(a, d) + .05);
    if (z < 3.8) out.add(e.textContent.trim().slice(0, 26) + ' ' + z.toFixed(1));
    if (parseFloat(st.fontSize) < 12) out.add(e.textContent.trim().slice(0, 26) + ' letra ' + st.fontSize);
  });
  return [...out].slice(0, 8);
};
const ABAS = ['home', 'pedido', 'hortifruti', 'entrega', 'notas', 'entradas', 'vinculos', 'estoque', 'avarias', 'transf', 'barris', 'guia'];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const partes = [
    async () => {   // ── gerente: coluna, abas e o mesmo conteúdo do antigo
      const { ctx, page, erros } = await abrir(browser), a = await abrir(browser, { central: false });
      let e = await ler(page);
      check('central ligada: coluna à esquerda, avisos à direita, sem a fila do pé', e.on && e.col && e.lado && !e.nav && e.tit === 'Início', e);
      check('coluna do gerente: Home, Início, Pedido, Entrega, Estoque, Barris, Buscar, Guia e Antigo (sem Gestão)', e.partes === 'home,inicio,pedido,entrega,estoque,barris,buscar,guia,antigo', e.partes);
      // toda aba da fila de sempre continua alcançável, clicando de verdade
      const naFila = await a.page.evaluate(() => [...document.querySelectorAll('#nav .nav-btn')].filter(b => getComputedStyle(b).display !== 'none').map(b => b.id.replace('nav-', '')).sort().join());
      const abertas = [];
      for (const p of ['inicio', 'pedido', 'entrega', 'estoque', 'barris', 'guia']) {
        await page.click(`#ljc-col [data-ljc-ir="${p}"]`); await page.waitForTimeout(60);
        let x = await ler(page); abertas.push(x.tab);
        for (const k of x.abas.split(',').filter(k => k && k !== x.tab)) { await page.click(`#ljc-abas [data-aba="${k}"]`); await page.waitForTimeout(60); x = await ler(page); if (x.tab === k && x.aberta === k && x.ativa === p) abertas.push(k); }
      }
      check('toda aba da fila de sempre abre pela coluna e pelo topo (mais Avarias, que só abria por botão)', abertas.filter(k => k !== 'avarias').sort().join() === naFila && abertas.includes('avarias'), abertas.sort().join() + ' / fila: ' + naFila);
      await page.click('#ljc-col [data-ljc-ir="inicio"]'); await page.click('#ljc-col [data-ljc-ir="estoque"]'); await page.waitForTimeout(80);
      check('a parte abre na última aba usada nela', (await ler(page)).tab === 'transf', (await ler(page)).tab);
      await page.click('#ljc-col [data-ljc-ir="estoque"]'); await page.waitForTimeout(80);
      check('tocar de novo na parte volta à primeira aba dela', (await ler(page)).tab === 'estoque');
      const dif = [], ruim = [], larg = [];
      for (const k of ABAS) {
        await ir(page, k); await ir(a.page, k); await page.waitForTimeout(150);
        const x = await conteudo(page), y = await conteudo(a.page);
        if (x !== y) { let i = 0; while (x[i] === y[i]) i++; dif.push(k + ': …' + x.slice(i - 40, i + 60) + ' ≠ ' + y.slice(i, i + 60)); }
        const c = await page.evaluate(CONTRASTE); if (c.length) ruim.push(k + ': ' + c.join(' | '));
        const r = (await ler(page)).rol; if (r > 0) larg.push(k + ' ' + r);
      }
      check('conteúdo das 12 abas igual, letra por letra, ao do layout antigo', !dif.length, dif.join('\n'));
      check('escuro: nada ilegível nem letra abaixo de 12 px nas 12 abas', !ruim.length, ruim.join('\n'));
      check('nenhuma aba rola para o lado em 1366 px', !larg.length, larg.join());
      check('sem erro na página', !erros.length && !a.erros.length, erros.concat(a.erros).join(' | '));
      await a.ctx.close(); await ctx.close();
    },
    async () => {   // ── direita e Início
      const { ctx, page, erros } = await abrir(browser);
      let e = await ler(page);
      check('Início: os cartões de aviso do app foram para a direita, na ordem', e.cartoes.length === 4 && /^⏰/.test(e.cartoes[0]) && /^🧾/.test(e.cartoes[1]) && /^⏳/.test(e.cartoes[2]) && /^🚨/.test(e.cartoes[3]), e.cartoes);
      check('Início: a lista não repete o que já tem cartão (só barril e o que chega hoje)', e.avisos.join() === 'barris: 1 barril vencido,entrega: 2 itens chegam hoje', e.avisos);
      check('Início: nada ficou repetido no meio', await page.evaluate(() => !/Entregas Atrasadas|Estoque Crítico|Nota Fiscal Pendente|empréstimo\(s\)/.test(document.getElementById('content').innerText)));
      await ir(page, 'pedido'); e = await ler(page);
      check('nas outras abas a direita lista tudo, o vermelho primeiro', e.avisos.length === 6 && !e.cartoes.length && e.avisos[0] === 'barris: 1 barril vencido' && e.avisos[1] === 'entrega: 1 entrega atrasada'
        && ['entradas: 2 fornecedores com nota pendente', 'transf: 1 empréstimo pendente', 'estoque: 3 itens abaixo do mínimo'].every(x => e.avisos.includes(x)), e.avisos);
      await page.click('#ljc-lista [data-aviso="estoque"]'); await page.waitForTimeout(80);
      check('o toque no aviso leva à aba', (await ler(page)).tab === 'estoque');
      check('barra vermelha do barril não repete o aviso da direita', await page.evaluate(() => { mostrarAvisoBarrisSeNecessario(); return getComputedStyle(document.getElementById('aviso-barris-bar')).display === 'none' && document.getElementById('aviso-barris-bar').style.display === 'flex'; }));
      await page.evaluate(() => { provisoesEntrega = []; provisoesHistorico = []; barrisAtivos = []; transferAll = {}; minAll[loja] = {}; render(); });
      check('sem nada pendente: texto neutro, sem número', /aparece aqui/.test(await page.locator('#ljc-lista').innerText()));
      // imprimir, estreitar e Antigo devolvem os cartões ao lugar
      await page.evaluate(() => { minAll[loja] = { [SEED.insumos[0]]: 5 }; }); await ir(page, 'home');
      const onde = () => page.evaluate(() => { const e = [...document.querySelectorAll('div')].filter(d => /^🚨 Estoque Crítico/.test(d.textContent.trim())).pop(); return e.closest('#content') ? 'meio' : e.closest('#ljc-lado') ? 'direita' : '?'; });
      const antes = await onde();
      const imp = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const m = !!document.querySelector('#content') && /Estoque Crítico/.test(document.getElementById('content').textContent), t = document.documentElement.getAttribute('data-tema'); dispatchEvent(new Event('afterprint')); return { m, t }; });
      check('imprimir: cartões no lugar de sempre e tema claro; depois voltam', antes === 'direita' && imp.m && imp.t !== 'escuro' && (await onde()) === 'direita' && (await ler(page)).tema === 'escuro', { antes, imp, depois: await onde() });
      await page.setViewportSize({ width: 1000, height: 650 }); await page.waitForTimeout(120);
      check('abaixo de 1100 px: fila do pé de volta, cartões no meio, tema claro', await (async () => { const x = await ler(page); return !x.on && x.nav && !x.lado && !x.col && x.tema === 'claro' && (await onde()) === 'meio'; })(), await ler(page));
      await page.setViewportSize({ width: 1366, height: 650 }); await page.waitForTimeout(120);
      check('voltou a largura: central de novo, cartão na direita', (await ler(page)).on && (await onde()) === 'direita');
      await page.click('#ljc-col [data-ljc-ir="antigo"]'); await page.waitForTimeout(120); e = await ler(page);
      check('Antigo: volta à fila de sempre, grava a escolha e os cartões voltam', !e.on && e.nav && (await onde()) === 'meio' && await page.evaluate(() => localStorage.getItem('gn_lj_pc')) === 'antigo', e);
      check('Antigo: tela sem nada da central no conteúdo', await page.evaluate(() => { render(); return !document.querySelector('#content .ljc-fluxo') && getComputedStyle(document.getElementById('header')).flexWrap === 'nowrap'; }));
      await page.click('#nav .ljc-voltar'); await page.waitForTimeout(120);
      check('"Layout 2027" traz a central de volta', (await ler(page)).on && await page.evaluate(() => localStorage.getItem('gn_lj_pc') === null && !document.querySelector('.ljc-voltar')));
      check('sem erro na página', !erros.length, erros.join(' | '));
      await ctx.close();
    },
    async () => {   // ── usar de verdade: digitar, rolar, travas, busca
      const { ctx, page, erros } = await abrir(browser);
      await ir(page, 'pedido');
      const linha = page.locator('#content .row-item[data-pid]').first(), pid = await linha.getAttribute('data-pid');
      await linha.locator('input').first().fill('7'); await linha.locator('input').first().blur();
      check('digitar no Pedido guarda no mesmo lugar e grava', await page.evaluate(p => +pedidoAll[lojaKey()][p].cx === 7 && window.__salvou > 0, pid));
      const alt = await linha.evaluate(e => e.getBoundingClientRect().height);
      check('Pedido: item em uma linha só (até 80 px)', alt <= 80, alt);
      await linha.locator('input').first().focus(); await page.keyboard.press('Tab');
      check('Tab sai do campo e segue no mesmo item', await page.evaluate(p => document.activeElement.closest('[data-pid]')?.dataset.pid === p, pid));
      await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 2500); }); await page.waitForTimeout(100);
      const pr = await page.evaluate(() => { const h = document.getElementById('header').getBoundingClientRect(), b = document.querySelector('.search-bar').getBoundingClientRect(), g = document.querySelector('#content [style*="position:sticky"]').getBoundingClientRect(); return { y: scrollY, h: [h.top, h.bottom], b: [b.top, b.bottom], g: g.top }; });
      check('rolando: cabeçalho, busca e grupos presos no topo, sem um cobrir o outro', pr.y > 2000 && Math.abs(pr.h[0]) < 1 && Math.abs(pr.b[0] - pr.h[1]) <= 1 && pr.g >= pr.b[1] - 1 && pr.g < pr.b[1] + 12, pr);
      await page.fill('#searchInp', 'chopp'); await page.waitForTimeout(80);
      check('a busca de produto continua filtrando', await page.evaluate(() => { const v = [...document.querySelectorAll('#content .row-item[data-search]')].filter(e => getComputedStyle(e).display !== 'none'); return v.length > 0 && v.every(e => /chopp/i.test(e.dataset.search)); }));
      const ach = await page.evaluate(() => { const v = [...document.querySelectorAll('#content .row-item[data-search]')].filter(e => e.offsetHeight)[0].getBoundingClientRect(), g = document.querySelector('#content [style*="position:sticky"]').getBoundingClientRect(); return [v.top, g.bottom]; });
      check('filtrar com a página rolada mostra o primeiro achado, sem ficar atrás do topo', ach[0] >= ach[1], ach);
      await ir(page, 'estoque');
      check('Estoque em duas colunas em 1366 px', await page.evaluate(() => { const r = [...document.querySelectorAll('#content .card > .row-item')].slice(0, 2).map(e => e.getBoundingClientRect()); return Math.abs(r[0].top - r[1].top) < 2 && r[1].left > r[0].right - 2; }));
      // texto digitado num formulário não se perde quando a janela muda de tamanho
      await ir(page, 'entradas');
      const campo = '#content input.inp-full[type="text"]'; await page.locator(campo).first().fill('TESTE 123');
      await page.setViewportSize({ width: 1000, height: 650 }); await page.waitForTimeout(100); await page.setViewportSize({ width: 1366, height: 650 }); await page.waitForTimeout(100);
      check('estreitar e alargar a janela não apaga o que está digitado na nota', await page.locator(campo).first().inputValue() === 'TESTE 123');
      // busca de aba
      await page.locator(campo).first().focus(); await page.keyboard.press('/');
      check('"/" com o cursor num campo escreve a barra e não abre a busca', !(await page.locator('#ljc-busca.open').count()) && await page.locator(campo).first().inputValue() === 'TESTE 123/');
      await page.keyboard.press('Escape'); await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press('/'); await page.keyboard.type('barr'); await page.keyboard.press('Enter'); await page.waitForTimeout(80);
      check('Buscar pelo teclado: / barr Enter abre os Barris', (await ler(page)).tab === 'barris' && !(await page.locator('#ljc-busca.open').count()), await page.evaluate(() => [tab, (document.activeElement || {}).outerHTML, [[.5, .5], [.3, .4], [.6, .8]].map(p => (document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]) || {}).outerHTML.slice(0, 80))]));
      await page.keyboard.press('Control+k'); await page.keyboard.press('Escape');
      check('Ctrl+K abre e Esc fecha', !(await page.locator('#ljc-busca.open').count()));
      // travas
      const trava = async (nome, por, permitida) => {
        await ir(page, 'home'); await page.evaluate(por);
        await page.evaluate(() => document.querySelector('#ljc-col [data-ljc-ir="estoque"]').click()); const t1 = (await ler(page)).tab;
        await page.evaluate(() => document.querySelector('#ljc-lista [data-aviso="barris"]').click()); const t2 = (await ler(page)).tab;
        await page.keyboard.press('/'); const b = await page.locator('#ljc-busca.open').count();
        await page.evaluate(k => _ljCentral && goTab(k), permitida); const t3 = (await ler(page)).tab;
        check(nome + ': coluna e avisos não passam por ela, a porta dela abre', t1 === 'home' && t2 === 'home' && t3 === permitida, { t1, t2, t3 });
        check(nome + ': por cima de tudo, e o teclado não passa por baixo', b === 0);
        await page.evaluate(() => { _notaFiscalPendenciasAtivas = []; _entregasVencidasAtivas = []; [...document.body.children].forEach(e => { if (/^(9999|1000\d)$/.test(getComputedStyle(e).zIndex) && getComputedStyle(e).position === 'fixed') e.remove(); }); });
      };
      await trava('trava da nota fiscal', () => { _notaFiscalPendenciasAtivas = [{ fornecedor: 'AMBEV', data: '2026-12-29', hard: false }]; }, 'entradas');
      await trava('trava da entrega vencida', () => { _entregasVencidasAtivas = [Object.assign({}, provisoesEntrega[2])]; }, 'entrega');
      // nota desde ontem: o app esconde cabeçalho e fila e vira só a aba Entradas; a coluna e a direita também somem
      await ir(page, 'home'); await page.evaluate(() => { _notaFiscalPendenciasAtivas = [{ fornecedor: 'AMBEV', data: '2026-12-28', hard: true }]; _renderTravaNotaFiscal(true); }); await page.waitForTimeout(150);
      let d = await ler(page); await page.keyboard.press('/');
      check('nota desde ontem: só a aba Entradas, sem coluna, sem direita e sem busca', d.tab === 'entradas' && !d.col && !d.lado && !d.nav && !(await page.locator('#ljc-busca.open').count()) && await page.evaluate(() => getComputedStyle(document.body).paddingLeft === '0px'), d);
      await page.evaluate(() => { _notaFiscalPendenciasAtivas = []; _renderTravaNotaFiscal(); }); await page.waitForTimeout(150); d = await ler(page);
      check('nota lançada: a coluna e a direita voltam', d.col && d.lado && !d.nav, d);
      // janelas do app no escuro: o texto de aviso tinha cor escura fixa
      const jan = [];
      for (const [aba, abre, id] of [['pedido', "_abrirPreviaConfirmar('final')", '_pedidoPreviaModal'], ['pedido', '_abrirRelatorioValorEstoque()', '_relValorModal'], ['barris', "abrirModalFinalizarBarril('b1')", 'modalFinalizarBarril'],
        ['entrega', "abrirModalNotaEntrega('a', 'AMBEV')", 'modalNotaEntrega'], ['pedido', "_abrirAvisoZeradosHortifruti([{ produto: 'Alface', und: 'KG' }])", 'avisoZeradosHortiModal']]) {
        await ir(page, aba); await page.evaluate(x => (0, eval)(x), abre); await page.waitForTimeout(100);
        const c = await page.evaluate(new Function('return (' + CONTRASTE.toString().replace("'#content *,#ljc-lado *,#ljc-col *,#header *'", "'#" + id + " *'").replace('z < 3.8', 'z < 3.5').replace(/\n.*letra '.*\n/, '\n') + ')()'));
        if (c.length) jan.push(id + ': ' + c.join(' | ')); if (!(await page.locator('#' + id).count())) jan.push(id + ' não abriu');
        await page.evaluate(i => { const e = document.getElementById(i); if (e) e.remove(); }, id);
      }
      check('escuro: nada ilegível nas janelas do Pedido, dos Barris e da Entrega', !jan.length, jan.join('\n'));
      check('sem erro na página', !erros.length, erros.join(' | '));
      await ctx.close();
    },
    async () => {   // ── quem vê o quê, tema, larguras, celular, login
      let s = await abrir(browser, { cargo: 'estoquista', abas: ['pedido', 'entrega'] }), e = await ler(s.page);
      const fila = await s.page.evaluate(() => [...document.querySelectorAll('#nav .nav-btn')].filter(b => b.style.display !== 'none').map(b => b.id.replace('nav-', '')).filter(k => k !== 'guia' && k !== 'fichas' && k !== 'usuarios').sort().join());
      const vistas = []; for (const p of e.partes.split(',').filter(p => !/home|buscar|guia|antigo/.test(p))) { await s.page.click(`#ljc-col [data-ljc-ir="${p}"]`); await s.page.waitForTimeout(60); const x = await ler(s.page); vistas.push(...(x.abas || x.tab).split(',')); }
      check('estoquista: só as abas que a fila de sempre mostra a ele', vistas.sort().join() === fila && !/estoque|entradas/.test(vistas.join()), vistas.join() + ' / fila ' + fila);
      check('estoquista: a direita não avisa de aba que ele não abre', e.avisos.length > 0 && e.avisos.every(a => vistas.includes(a.split(':')[0])), e.avisos);
      await s.ctx.close();
      s = await abrir(browser, { cargo: 'mestre' }); e = await ler(s.page);
      check('mestre: tem Gestão, e o seletor de loja no topo', /gestao/.test(e.partes) && await s.page.locator('#selLoja').isVisible(), e.partes);
      await s.page.click('#ljc-col [data-ljc-ir="gestao"]'); await s.page.waitForTimeout(100); e = await ler(s.page);
      check('mestre: Gestão com o fluxo antigo no topo, tela toda sem a direita', e.abas === 'gestao,vendas,contagem,relatorio' && !e.lado, e);
      await ir(s.page, 'fichas'); e = await ler(s.page);
      check('mestre: Fichas abre dentro do Estoque', e.tab === 'fichas' && e.ativa === 'estoque' && e.aberta === 'fichas', e);
      await s.page.selectOption('#selLoja', 'BANGU').catch(() => {}); await s.page.waitForTimeout(100);
      check('mestre: trocar de loja no seletor funciona', await s.page.evaluate(() => loja === 'BANGU' && /Bangu/i.test(document.getElementById('hLoja').textContent)));
      check('mestre: sem erro na página', !s.erros.length, s.erros.join(' | ')); await s.ctx.close();
      for (const w of [1100, 1920]) {
        s = await abrir(browser, { w, h: w === 1100 ? 640 : 1000, tema: 'claro' }); const ruim = [];
        for (const k of ABAS) { await ir(s.page, k); const r = (await ler(s.page)).rol; if (r > 0) ruim.push(k + ' rola ' + r); if (w === 1920) { const c = await s.page.evaluate(CONTRASTE); if (c.length) ruim.push(k + ': ' + c.join(' | ')); } }
        check(w + ' px no claro: cabe' + (w === 1920 ? ' e nada ilegível' : ''), !ruim.length && (await ler(s.page)).tema === 'claro', ruim.join('\n'));
        if (w === 1100) check('1100 px de largura e 640 de altura: a coluna inteira aparece', await s.page.evaluate(() => { const b = document.querySelector('#ljc-col [data-ljc-ir="antigo"]').getBoundingClientRect(); return b.bottom <= innerHeight + 1; }));
        await s.ctx.close();
      }
      s = await abrir(browser); check('sem tema escolhido: escuro, sem gravar a escolha', (await ler(s.page)).tema === 'escuro' && await s.page.evaluate(() => localStorage.getItem('gn_tema')) === null); await s.ctx.close();
      s = await abrir(browser, { entra: false }); e = await ler(s.page);
      check('tela de login: sem coluna nem avisos por cima', !e.on && !e.col && !e.lado && await s.page.locator('#loginOverlay').isVisible(), e); await s.ctx.close();
      s = await abrir(browser, { w: 390, h: 780, menu: true }); e = await ler(s.page);
      check('celular: menu de baixo de sempre, nada da central', !e.on && !e.col && !e.lado && e.tema === 'claro' && await s.page.locator('#ljm-menu').isVisible() && !(await s.page.locator('.ljc-voltar').count()), e); await s.ctx.close();
      s = await abrir(browser, { central: false }); e = await ler(s.page);
      check("a escolha 'antigo' sobrevive à limpeza de versão do Lojas e vale", !e.on && e.nav && await s.page.evaluate(() => localStorage.getItem('gn_lj_pc')) === 'antigo', e); await s.ctx.close();
    }];
  try { await Promise.all([partes[0](), partes[1]().then(partes[2])]); await partes[3](); }
  catch (err) { check('suíte rodou até o fim', false, String(err && err.stack).replace(/\s+/g, ' ')); }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
