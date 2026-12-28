// PDF da Manutenção (28/12/2026): manutenção e utensílios em partes separadas, loja por loja, sem perder item, com os
// números da tela; linha não quebra entre páginas e o nome da loja repete na seguinte. O WhatsApp é o e2e_manut_wpp.js.
// Contraprova: ARQ_MANUT=<versão antiga> falha.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const MANUT = process.env.ARQ_MANUT ? require('path').resolve(process.env.ARQ_MANUT) : CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const HOJE = '2026-12-24', L = 'Utensílio / Louça';
let seq = 1;
const C = (d, x) => ({ id: seq++, descricao: d, setor: 'Cozinha', tipo: 'Estrutura', status: 'Pendente', prioridade: 'Normal', ...x });
const U = (d, q, x) => ({ id: seq++, descricao: d, qtd: q, situacao: 'Quebrou', setor: 'Salão', tipo: L, status: 'Pendente', prioridade: 'Normal', ...x });
const LOJAS = ['Bangu', 'Boulevard', 'Guarulhos', 'Itaquera', 'Norte Shopping', 'Nova América', 'Pedreira', 'Rancho', 'São Gonçalo'];
const ROWS = LOJAS.map((loja, i) => {
  const m = [];
  for (let k = 0; k < 4; k++) m.push(C(`Conserto ${i}-${k}: infiltração na parede da câmara fria`, k === 2 ? { prioridade: 'Urgente' } : k === 3 ? { status: 'Em andamento', observacao: `Peça pedida ${i}` } : {}));
  for (let k = 0; k < 6; k++) m.push(U(`Peça número ${k} da loja ${i}`, k + 1));
  return { loja, data_operacao: HOJE, manutencao: m };
});
ROWS[0].manutencao.push(U('Copo refrigerante', 2), U('copo  Refrigerante', 3, { setor: 'Copa/Bar', motivo: 'Quebrou na lavagem' }), U('Copo refrigerante', 1, { situacao: 'Faltando' }), U('', 0, { motivo: 'Caiu no salão' }), U('Travessa', 0),
  C('', {}), C('<img src=x onerror="window.__furo=1">'), U('Prato já resposto', 4, { status: 'Resolvido', resolved_at: HOJE + 'T12:00:00' }));
for (let k = 0; k < 60; k++) ROWS[5].manutencao.push(U(`Louça avulsa número ${k}`, 1));   // passa de uma página
ROWS.push({ loja: 'Campo Grande', data_operacao: '2026-11-30', manutencao: [C('Inativa não entra')] });

async function abrir(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, timezoneId: 'America/Sao_Paulo', isMobile: true, hasTouch: true });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T15:00:00');
  const perm = o.cargo === 'mestre' ? { master: true, manutencao: true } : { manutencao: true };
  await ctx.addInitScript(([loja, cargo, perm]) => {
    localStorage.setItem('gn_manut_v1', JSON.stringify({ id: 7, nome: 'Teste', cargo, loja, permissoes: perm, ts: Date.now() }));
    localStorage.setItem('gn_aviso_guia_v1', '1');
    window.__pdf = []; window.open = () => ({ document: { write: h => window.__pdf.push(h), close() {} } });
  }, [o.loja, o.cargo, perm]);
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), dar = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_usuarios_publico/.test(u)) return dar([{ nome: 'Teste', cargo: o.cargo, loja: o.loja, permissoes: perm }]);
    if (/rpc\/gn_manut_chamados/.test(u)) { const l = JSON.parse(r.request().postData() || '{}').p_loja; return dar({ rows: ROWS.filter(x => !l || x.loja === l), inicios: [], resolvidos: [] }); }
    if (/gn_lojas_status/.test(u)) return dar([{ loja_slug: 'campo_grande', ativa: false }]);
    return dar([]);
  });
  const page = await ctx.newPage(); page.on('dialog', d => d.dismiss());
  page.erros = []; page.on('pageerror', e => page.erros.push(String(e.message || e)));
  await page.goto('file://' + MANUT);
  await page.waitForFunction(() => { try { return S.usuario && /pendente/.test(document.getElementById('hdr-sub').textContent); } catch (e) { return false; } }, null, { timeout: 20000 });
  await page.evaluate(async () => { GN_LOJAS.find(l => l.chkKey === 'Campo Grande').inativa = true; await setFiltro('Relatórios'); });
  return { ctx, page };
}
// Toca no botão de verdade, abre o que ele escreveu e lê como a pessoa lê.
async function gerar(ctx, page) {
  await page.evaluate(() => { __pdf.length = 0; });
  await page.click('.wpp-btn[onclick="gerarPDFManutencao()"]');
  const h = await page.evaluate(() => __pdf.join(''));
  const p = await ctx.newPage(); await p.setContent(h.replace('window.print()', '')); await p.waitForTimeout(50);
  const r = await p.evaluate(() => {
    const cs = (e, k) => getComputedStyle(e)[k], t = e => e.innerText.replace(/\s+/g, ' ').trim();
    const parte = q => { const s = document.querySelector(`[data-parte="${q}"]`); return !s ? { txt: '', lojas: [], n: 0 } : { txt: t(s), n: [...s.querySelectorAll('tr[data-n]')].reduce((a, x) => a + +x.dataset.n, 0),
      lojas: [...s.querySelectorAll('table.mp')].map(x => ({ loja: x.dataset.loja, cab: t(x.tHead), linhas: [...x.querySelectorAll('tbody tr')].map(t) })) }; };
    return { titulo: document.title, tudo: t(document.body), con: parte('conserto'), lou: parte('louca'), furo: window.__furo || document.images.length,
      kpi: [...document.querySelectorAll('.kpi')].map(k => [t(k.querySelector('.kpi-val')), t(k.querySelector('.kpi-sub'))]),
      res: [...document.querySelectorAll('.mp-res tbody tr, .mp-res tfoot tr')].map(t), larga: document.documentElement.scrollWidth > innerWidth + 2 };
  });
  await p.emulateMedia({ media: 'print' });
  r.papel = await p.evaluate(() => ({ corta: [...document.querySelectorAll('table.mp tr')].filter(x => getComputedStyle(x).breakInside !== 'avoid').length,
    repete: [...document.querySelectorAll('table.mp thead')].every(x => getComputedStyle(x).display === 'table-header-group'),
    nova: (document.querySelector('[data-parte="louca"]') ? getComputedStyle(document.querySelector('[data-parte="louca"]')).breakBefore : '') }));
  r.paginas = ((await p.pdf({ format: 'A4', preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  await p.close(); return r;
}
const tela = page => page.evaluate(() => [...document.querySelectorAll('#lista .relat-summary-val')].slice(0, 3).map(x => +x.textContent));

async function todas(browser) {
  const { ctx, page } = await abrir(browser, { loja: 'GERAL', cargo: 'mestre' });
  const r = await gerar(ctx, page), [pend, and, res] = await tela(page);
  const itens = ROWS.filter(x => x.loja !== 'Campo Grande').flatMap(x => x.manutencao).filter(m => m.status !== 'Resolvido');
  const lou = itens.filter(m => m.tipo === L), con = itens.filter(m => m.tipo !== L), limpo = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
  check('número de itens igual ao da tela', r.con.n + r.lou.n === pend + and && r.con.n === con.length && r.lou.n === lou.length, [r.con.n, r.lou.n, pend, and]);
  check('nenhum conserto fica de fora', con.every(m => !m.descricao || r.con.txt.toLowerCase().includes(limpo(m.descricao))));
  check('nenhum utensílio fica de fora', lou.every(m => !m.descricao || r.lou.txt.toLowerCase().includes(limpo(m.descricao))));
  check('não mistura', !/Peça número|Copo refrigerante|Louça avulsa/.test(r.con.txt) && !/Conserto \d/.test(r.lou.txt));
  check('Parte 1 é Manutenção, Parte 2 é Utensílios, nessa ordem', r.tudo.indexOf('Parte 1 · Manutenção') > 0 && r.tudo.indexOf('Parte 2 · Utensílios e louça') > r.tudo.indexOf('Parte 1 · Manutenção'));
  check('uma tabela por loja, nas duas partes', LOJAS.every((l, i) => r.con.lojas[i].loja === l && r.lou.lojas[i].loja === l) && r.con.lojas.length === LOJAS.length && r.lou.lojas.length === LOJAS.length, r.con.lojas.map(l => l.loja));
  const pecas = lou.reduce((s, m) => s + (m.qtd || 0), 0), somaL = r.lou.lojas.reduce((s, l) => s + l.linhas.reduce((a, x) => a + (parseInt(x, 10) || 0), 0), 0);
  check('soma das peças bate linha a linha', somaL === pecas && r.kpi[1][1].includes(pecas + ' peças'), [somaL, pecas, r.kpi]);
  check('números do topo: abertos de cada assunto e resolvidos', r.kpi[0][0] === String(con.length) && r.kpi[1][0] === String(lou.length) && r.kpi[2][0] === String(res) && res === 1 && /0 de manutenção · 1 de utensílios/.test(r.kpi[2][1]), r.kpi);
  check('quadro por loja com total; loja zerada aparece', r.res.includes(`Bangu 6 11 ${21 + 6}`) && r.res.some(x => /^Caxias 0 0 0$/.test(x)) && r.res[r.res.length - 1] === `Total ${con.length} ${lou.length} ${pecas}`, r.res);
  check('loja sem nada aberto é dita pelo nome; inativa e Maglia não', /Nada aberto: Caxias/.test(r.con.txt) && !/Campo Grande|Inativa não entra|Maglia/.test(r.tudo));
  const b = r.lou.lojas[0].linhas, c = r.con.lojas[0].linhas;
  check('peça igual soma, com setor, motivo e quantos lançamentos', b.includes('5 Copo refrigerante, quebrou Copa/Bar 3, Salão 2 · na lavagem 3 · 2 lançamentos'), b);
  check('faltando não soma com quebrou', b.includes('1 Copo refrigerante, faltando Salão'), b);
  check('lançamento incompleto diz o que falta e guarda setor e motivo', b.some(x => /^\? A loja não informou a peça nem a quantidade Salão · Quebrou · Caiu no salão$/.test(x)) && b.some(x => /^\? Travessa, quebrou\. A loja não informou a quantidade Salão$/.test(x)), b);
  check('conserto sem descrição entra e avisa', c.some(x => /A loja não descreveu o problema/.test(x)), c);
  check('urgente em primeiro, com selo; andamento e observação vão junto', /^Estrutura Cozinha URGENTE Conserto 0-2/.test(c[0]) && c.some(x => /EM ANDAMENTO Conserto 0-3.*Obs\.: Peça pedida 0/.test(x)), c);
  check('resolvido só na conta', !/resposto/.test(r.tudo));
  check('texto da loja não vira código', !r.furo && r.con.txt.includes('<img src=x'), r.furo);
  check('linha não quebra entre páginas e o nome da loja repete', r.papel.corta === 0 && r.papel.repete, r.papel);
  check('utensílios começam em página nova', r.papel.nova === 'page' && r.paginas >= 4, [r.papel, r.paginas]);
  check('cabe na largura do celular', !r.larga);
  check('marca, período e fim', /GN Manutenção — Relatório/.test(r.tudo) && /30 dias · Todas as lojas · gerado em 24\/12\/2026/.test(r.tudo) && /Gerado via GN Manutenção$/.test(r.tudo) && r.titulo === 'GN Manutenção — Relatório', r.tudo.slice(0, 200));
  check('mestre: sem erro de JavaScript', page.erros.length === 0, page.erros);

  await page.evaluate(() => setLojaFiltro('Rancho')); const u = await gerar(ctx, page);
  check('uma loja: só ela, as duas partes seguidas, sem quadro por loja', u.con.lojas.length === 1 && u.lou.lojas.length === 1 && u.con.n === 4 && u.lou.n === 6 && !u.res.length && u.papel.nova !== 'page' && u.paginas === 1 && !/Boulevard|Nada aberto/.test(u.tudo), [u.paginas, u.papel, u.tudo.slice(0, 200)]);
  await page.evaluate(() => setLojaFiltro('Caxias')); const v = await gerar(ctx, page);
  check('loja sem chamado: diz que não há nada aberto', /Manutenção Nada aberto Parte 2 · Utensílios e louça Nada aberto/.test(v.tudo), v.tudo);
  await ctx.close();
}
async function gerente(browser) {
  const { ctx, page } = await abrir(browser, { loja: 'BANGU', cargo: 'gerente' });
  const r = await gerar(ctx, page);
  check('gerente: só a loja dele', r.con.lojas.map(l => l.loja).join() === 'Bangu' && r.lou.n === 11 && !/Boulevard/.test(r.tudo), r.tudo.slice(0, 300));
  check('gerente: sem erro de JavaScript', page.erros.length === 0, page.erros);
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  for (const [nome, f] of [['todas', todas], ['gerente', gerente]]) {
    try { await f(browser); } catch (e) { check(nome + ' rodou até o fim', false, String(e.message).slice(0, 300)); }
  }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
