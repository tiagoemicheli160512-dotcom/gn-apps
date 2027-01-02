// Botão "Venda por produto" na aba 📦 Estoque (02/01/2027). O dono procurou a pesquisa no Estoque e não achou:
// ela tinha ido para Operação › Vendidos na véspera. "Montar o botão." Dados inventados, contas à mão. Cobra:
//   · um botão visível ao entrar no Estoque, sem rolar, nos 5 tamanhos e nas 4 cores; os 5 botões continuam iguais;
//   · um toque abre a pesquisa ali mesmo; marcar dois itens soma os dois e mostra cada um; Voltar traz a semana;
//   · é UMA pesquisa só: o que foi escolhido no Estoque aparece em Vendidos, e o contrário, sem número velho;
//   · a semana que termina de calcular por trás não apaga o que a pessoa está digitando;
//   · sair no meio da busca e voltar não deixa a tela presa em "Buscando…"; falha no cadastro tenta de novo;
//   · só aparece na Semana da rede; 'antigo' continua com 12 botões; nada é gravado; sem erro de JavaScript.
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html só troca o HTML; use um clone) falta o botão.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
const mais = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const CAD = [
  { id: 'rei', grupo: 'cardapio', categoria: 'LANCHINHO', nome: 'REI DO CANGAÇO', preco: 40, ativo: true, desde: null },
  { id: 'cabra', grupo: 'cardapio', categoria: 'LANCHINHO', nome: 'CABRA BÃO', preco: 30, ativo: true, desde: null },
  { id: 'baiao', grupo: 'prato', categoria: null, nome: 'BAIAO DE DOIS P2', preco: 100, ativo: true, desde: null },
];
// Bangu, todo dia: 2 reis (1 no delivery) e 1 cabra. Caxias, todo dia: 3 baiões.
const DB = [];
for (let d = '2026-11-23'; d <= '2026-12-30'; d = mais(d, 1)) {
  DB.push({ loja: 'BANGU', data: d, itens: { rei: { q: 2, qd: 1 }, cabra: { q: 1 }, baiao: { q: 0 } } });
  DB.push({ loja: 'CAXIAS', data: d, itens: { rei: { q: 0 }, cabra: { q: 0 }, baiao: { q: 3 } } });
}
const TONS = ['claro', 'escuro', 'metal-claro', 'metal-escuro'];

(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (w, h, guarda, o) => {
    o = o || {};
    const x = await b.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-31T10:00:00-03:00');
    await x.addInitScript(g => { try { 
      if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
      // O Painel como as pessoas usam hoje (menu de baixo no celular, central no computador), não o padrão antigo das suítes.
      ['gn_est_menu', 'gn_painel_pc', 'gn_painel_idx', 'gn_painel_alto', 'gn_painel_folha', 'gn_painel_sel', 'gn_painel_enxuto'].forEach(k => localStorage.removeItem(k));
      localStorage.setItem('gn_painel_modo', 'abas'); localStorage.setItem('gn_painel_aba', 'abas');
      Object.keys(g).forEach(k => localStorage.setItem(k, g[k])); } catch (e) {} }, guarda || {});
    await x.route('https://cdn.jsdelivr.net/**', r => r.abort());
    const ctl = { gravou: [], demoraVenda: 0, demoraSemana: o.demoraSemana || 0, caiCad: !!o.caiCad, semana: 0 };
    await x.route('**/rest/v1/**', async r => {
      const u = new URL(r.request().url()), q = u.searchParams, resp = (s, v) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(v) }).catch(() => {});
      if (r.request().method() !== 'GET' && !/\/rpc\//.test(u.pathname)) ctl.gravou.push(u.pathname);
      if (/gn_vendidos_itens/.test(u.pathname)) return ctl.caiCad ? resp(500, {}) : resp(200, CAD);
      if (/gn_contagens_resumo/.test(u.pathname)) { if (ctl.demoraSemana) await new Promise(z => setTimeout(z, ctl.demoraSemana)); ctl.semana++; return resp(200, []); }
      if (/gn_vendidos_diario/.test(u.pathname) && /itens->/.test(q.get('select') || '')) {
        const e = ctl.demoraVenda; if (e) await new Promise(z => setTimeout(z, e));
        const [g, l] = q.getAll('data').map(s => s.slice(4)), cols = q.get('select').split(',').slice(2).map(c => c.match(/^(\w+):itens->(\w+)->>(\w+)$/));
        const de = +q.get('offset'), n = +q.get('limit');
        return resp(200, DB.filter(o => o.data >= g && o.data <= l).slice(de, de + n).map(o => { const s = { loja: o.loja, data: o.data }; cols.forEach(c => { if (!c) return; const v = (o.itens[c[2]] || {})[c[3]]; s[c[1]] = v == null ? null : String(v); }); return s; }));
      }
      return resp(200, []);
    });
    const p = await x.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await p.goto('file://' + HOME); try { await p.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnVendaProduto && !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    await p.evaluate(() => {
      window.gnPresencaGuardiao = () => {}; _loadDashAll = async () => {}; _syncMetas = async () => {};
      session = { id: 1, nome: 'Renata', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      showHome(session); document.getElementById('aviso-guia-bar').style.display = 'none';
      _vendGerLoaded = true; _vendGerData = { erro: true };
      _setDashTab('estoque');
    });
    await p.waitForSelector('.e5-menu', { timeout: 15000 });
    return { x, p, erros, ctl };
  };
  const BOTAO = '#estoque-painel .e5-vp';
  const n = (p, de) => p.evaluate(s => (document.querySelector(s + ' .vp-n') || {}).textContent || '', de || '#estoque-painel');
  const espera = (p, v, de) => p.waitForFunction(([s, v]) => (document.querySelector(s + ' .vp-n') || {}).textContent === v, [de || '#estoque-painel', v], { timeout: 8000 }).then(() => true, () => false);
  const aba = (p, t) => p.evaluate(t => { _setDashTab(t); return new Promise(z => setTimeout(z, 120)); }, t);
  const marcar = async (p, de, id, busca) => { await p.fill(de + ' .vp-busca', busca); await p.click(`${de} [data-vp-item="${id}"]`); };
  const E = '#estoque-painel', V = '#dash-section';

  const a = await abrir(360, 780), p = a.p;
  if (!await p.$(BOTAO)) { console.log('FALHOU: o Estoque não tem o botão Venda por produto (contraprova esperada)'); console.log('\n0 OK, 1 falhou'); await b.close(); process.exit(1); }
  const menu = await p.$$eval('.e5-menu button', x => x.map(y => y.innerText.replace(/\s+/g, ' ').trim().replace(/ \d+$/, '')));
  check('os 5 botões continuam os mesmos', menu.length === 5 && ['Semana', 'Mínimo', 'Notas', 'Fichas', 'Cadastro'].every((t, i) => menu[i].endsWith(t)), menu);
  check('um botão só, com nome e para que serve', (await p.$$(BOTAO)).length === 1 && /Venda por produto\s*quanto saiu de cada item/.test(await p.innerText(BOTAO)), await p.innerText(BOTAO));
  check('logo abaixo dos 5 botões, antes da semana', await p.evaluate(s => { const v = document.querySelector(s), m = document.querySelector('.e5-menu').getBoundingClientRect(), r = v.getBoundingClientRect(); return r.top >= m.bottom && r.top - m.bottom < 30 && r.bottom <= document.querySelector('.est-corpo').getBoundingClientRect().top; }, BOTAO));

  // Um toque: abre ali, marca dois, soma os dois
  await p.click(BOTAO); await p.waitForSelector(E + ' .vp-busca');
  check('um toque abre a pesquisa no próprio Estoque, sem a semana junto', !await p.$('.e5-nav') && !await p.$(BOTAO) && await p.evaluate(() => _dashTab) === 'estoque');
  await marcar(p, E, 'rei', 'cangaco'); await p.click(E + ' [data-vp-nav="-1"]'); await espera(p, '14');
  check('um item: 7 dias × 2 = 14', await n(p) === '14', await n(p));
  await marcar(p, E, 'baiao', 'baião'); await espera(p, '35');
  const prod = await p.innerText(E + ' .vp-prod');
  check('dois itens: 14 + 21 = 35, com cada um separado embaixo', await n(p) === '35' && /BAIAO DE DOIS P2\s*21/.test(prod) && /REI DO CANGAÇO\s*14/.test(prod), prod);
  check('360 px não rola para o lado com a pesquisa aberta', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  // Voltar
  await p.click('.e5-bt[data-est-vista="semana"]');
  check('Voltar para a semana traz a semana e o botão', !!await p.$('.e5-nav') && !!await p.$(BOTAO) && !await p.$(E + ' .vp-busca'));
  await p.click(BOTAO); check('abrir de novo guarda a escolha', await espera(p, '35'));
  await p.click('[data-e5-parte="semana"]'); check('tocar em Semana também volta', !!await p.$('.e5-nav'));
  await p.click('[data-e5-parte="minimo"]'); check('o botão só aparece na Semana', !await p.$(BOTAO));
  await p.click('[data-e5-parte="semana"]'); await p.click(BOTAO); await p.click('[data-e5-parte="notas"]'); await p.click('[data-e5-parte="semana"]');
  check('sair por outra parte e voltar para Semana mostra a semana', !!await p.$('.e5-nav') && !!await p.$(BOTAO));

  // Uma pesquisa só, em dois lugares
  await aba(p, 'vendidos'); await p.click('#vend-prod-abre');
  check('Vendidos abre com os mesmos itens e o mesmo total', await espera(p, '35', V) && !!await p.$(V + ' [data-vp-tira="baiao"]'), await n(p, V));
  await p.click(V + ' [data-vp-tira="baiao"]'); await espera(p, '14', V);
  await aba(p, 'estoque'); await p.click(BOTAO);
  check('mudou em Vendidos, o Estoque mostra o novo', await espera(p, '14') && !await p.$(E + ' [data-vp-tira="baiao"]'), await n(p));
  await marcar(p, E, 'cabra', 'cabra'); await espera(p, '21');
  await aba(p, 'vendidos');
  check('mudou no Estoque, Vendidos (que já estava aberto) não fica com o número velho', await espera(p, '21', V) && !!await p.$(V + ' [data-vp-tira="cabra"]'), await n(p, V));
  await p.click(V + ' [data-vp-tira="cabra"]'); await espera(p, '14', V); await aba(p, 'estoque');
  check('e o Estoque, deixado aberto na pesquisa, também se atualiza', await espera(p, '14') && !await p.$(E + ' [data-vp-tira="cabra"]'), await n(p));
  check('redesenho do Painel não refaz a pesquisa de quem está nela', await p.evaluate(() => { const c = document.querySelector('#estoque-painel .vp-busca'); c.value = 'bai'; c.oninput(); renderDashboard(); return new Promise(z => setTimeout(() => z(c.isConnected && c.value === 'bai'), 120)); }));

  // Sair no meio da busca
  a.ctl.demoraVenda = 700; await p.click(E + ' [data-vp-nav="-1"]'); await aba(p, 'dre'); await p.waitForTimeout(1100); a.ctl.demoraVenda = 0; await aba(p, 'estoque');
  check('sair no meio da busca e voltar mostra o resultado, não "Buscando…"', await espera(p, '14') && /14 a 20\/12/.test(await p.innerText(E + ' .vp-total')), await p.innerText(E + ' .vp-res'));
  check('nada gravado no banco', a.ctl.gravou.filter(u => !/erro/.test(u)).length === 0, a.ctl.gravou);
  check('sem erro de JavaScript', a.erros.length === 0, a.erros);
  await a.x.close();

  // A semana ainda calculando por trás
  const c = await abrir(390, 800, {}, { demoraSemana: 1500 }), q = c.p;
  check('o botão já está lá enquanto a semana calcula', /Calculando a semana/.test(await q.innerText(E)) && !!await q.$(BOTAO));
  await q.click(BOTAO); await q.waitForSelector(E + ' .vp-busca'); await q.focus(E + ' .vp-busca'); await q.keyboard.type('bai');
  const antes = c.ctl.semana; await q.waitForTimeout(2600); await q.keyboard.type('ão');
  check('a semana que termina de calcular não tira a pessoa da busca', c.ctl.semana > antes && await q.evaluate(() => document.activeElement.className === 'vp-busca' && document.activeElement.value === 'baião'), await q.evaluate(() => [document.activeElement.className, document.activeElement.value]));
  await q.click('.e5-bt[data-est-vista="semana"]'); await q.waitForTimeout(200);
  check('e ao voltar a semana está pronta', !/Calculando/.test(await q.innerText(E)), (await q.innerText(E)).slice(0, 200));
  check('sem erro de JavaScript (semana lenta)', c.erros.length === 0, c.erros); await c.x.close();

  // Cadastro fora do ar na primeira vez
  const d = await abrir(390, 800); d.ctl.caiCad = true; await aba(d.p, 'vendidos'); await d.p.click('#vend-prod-abre');
  await d.p.waitForFunction(() => /Não deu para carregar os produtos/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {});
  d.ctl.caiCad = false; await aba(d.p, 'dre'); await aba(d.p, 'vendidos');
  check('sem rede no começo: trocar de aba e voltar tenta de novo, como a mensagem diz', await d.p.waitForSelector(V + ' .vp-busca', { timeout: 8000 }).then(() => true, () => false)); await d.x.close();

  // Tamanhos e cores
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [768, 1024], [1366, 768]]) {
    const t = await abrir(w, h); await t.p.waitForTimeout(150);
    const m = await t.p.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), sp = e.querySelector('span').getBoundingClientRect(), mn = document.querySelector('.e5-menu').getBoundingClientRect(); return { h: r.height, l: r.width, menu: mn.width, cabe: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1, dentro: sp.right <= r.right + .5 && e.scrollWidth <= e.clientWidth + 1 }; }, BOTAO);
    check(w + ' px: cabe, dá para tocar (≥ 44 px) e tem a largura do menu', m.cabe && m.dentro && m.h >= 44 && m.h <= 72 && Math.abs(m.l - m.menu) < 2, m);
    await t.p.click(BOTAO); await t.p.waitForSelector(E + ' .vp-busca');
    check(w + ' px: a pesquisa aberta cabe', await t.p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1) && t.erros.length === 0, t.erros);
    await t.x.close();
  }
  for (const nome of TONS) {
    const t = await abrir(390, 844); await t.p.evaluate(n => gnTema.escolher(n), nome); await t.p.waitForTimeout(300);
    const ruim = (await t.p.evaluate(MEDIDOR)).filter(r => /Venda por produto|quanto saiu/.test(JSON.stringify(r)));
    const vale = await t.p.evaluate(() => [document.documentElement.getAttribute('data-acabamento'), localStorage.getItem('gn_tema')]);
    check('cor ' + nome + ': aplicada, botão legível, sem erro', t.erros.length === 0 && await t.p.isVisible(BOTAO) && !ruim.length && /metal/.test(nome) === !!vale[0] && /escuro/.test(nome) === (vale[1] === 'escuro'), [t.erros, ruim, vale]);
    if (FOTOS) await t.p.screenshot({ path: FOTOS + '/cel-' + nome + '.png' });
    if (FOTOS && nome === 'claro') { await t.p.click(BOTAO); await t.p.waitForSelector(E + ' .vp-busca'); await marcar(t.p, E, 'rei', 'cangaco'); await t.p.click(E + ' [data-vp-nav="-1"]'); await marcar(t.p, E, 'baiao', 'baião'); await t.p.fill(E + ' .vp-busca', ''); await espera(t.p, '35'); await t.p.evaluate(() => window.scrollTo(0, 0)); await t.p.screenshot({ path: FOTOS + '/cel-aberta.png' }); }
    await t.x.close();
  }
  if (FOTOS) { const t = await abrir(1366, 800); await t.p.waitForTimeout(300); await t.p.screenshot({ path: FOTOS + '/pc.png' }); await t.p.click(BOTAO); await t.p.waitForSelector(E + ' .vp-busca'); await t.p.screenshot({ path: FOTOS + '/pc-aberta.png' }); await t.x.close(); }

  await b.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
