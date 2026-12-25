// ⚖️ Ficha × real (25/12/2026, item 4 da varredura aprovada pelo dono): itens que erram sempre pro
// mesmo lado em várias lojas. Dados inventados, contas à mão. Cobra: mediana das lojas (um pote
// digitado errado não vira o normal); quem entra e quem não entra na lista; SP e Maglia fora; semana
// aberta fora; pratos que mais puxam; e que é só leitura (nenhuma gravação sai da tela).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const RJ = ['BANGU', 'CAXIAS', 'BOULEVARD', 'PEDREIRA', 'RANCHO', 'NOVA AMERICA'];
const SEM = ['2026-11-30', '2026-12-07', '2026-12-14'];
const item = (id, nome, cons, dif, custo, o) => Object.assign({ item_id: id, produto: nome, base: 'kg', cons, dif, custo, calculado: true, coberto: true }, o);
// k = nº da loja, s = nº da semana
const itens = (k, s) => [
  item(1, 'Toucinho <b>fresco</b>', 10, -20, 20),                                            // 3,0× em todas: 6 lojas × 10 × 2 × 20 = 2.400
  item(2, 'Queijo coalho', 100, k < 3 ? 100 * -0.1 + 30 : 90, 5),                             // gasta 0,8× em 3 e 0,1× em 3: varia
  item(3, 'Sorvete', 10, k === 0 && s === 2 ? 400 : -5, 30),                                  // 1,5×; um pote errado numa semana
  item(4, 'Vai e vem', 10, (k + s) % 2 ? 8 : -8, 50),                                         // sem lado
  item(5, 'Pertinho', 100, -5, 50),                                                           // 1,05×
  item(6, 'Barato', 1, -1, 1),                                                                // R$ 6 por semana
  item(7, 'Sem conversão', 10, -20, 20, { calculado: false }),
  item(8, 'Sem preço', 10, -20, null),
  ...(k < 3 ? [item(9, 'Só três lojas', 10, -20, 50)] : []),
];
const semanas = SEM.map((ini, s) => ({ ini, hoje: '2026-12-25',
  lojas: RJ.map((u, k) => ({ loja: { userKey: u, display: u, regiao: 'RJ' }, A: { data: ini }, F: { data: SEM[s + 1] || '2026-12-21' }, res: { itens: itens(k, s) } })).concat([
    { loja: { userKey: 'ITAQUERA', display: 'Itaquera', regiao: 'SP' }, A: { data: ini }, F: { data: '2026-12-21' }, res: { itens: [item(1, 'Toucinho', 10, 9999, 20)] } },
    { loja: { userKey: 'MAGLIA', display: 'Maglia', regiao: 'RJ' }, A: { data: ini }, F: { data: '2026-12-21' }, res: { itens: [item(1, 'Toucinho', 10, 9999, 20)] } },
    { loja: { userKey: 'NORTE SHOPPING', display: 'Norte', regiao: 'RJ' }, A: { data: ini }, F: null, res: { itens: [item(1, 'Toucinho', 10, 9999, 20)] } },
    { loja: { userKey: 'SÃO GONÇALO', display: 'São Gonçalo', regiao: 'RJ' }, motivo: 'sem contagem' }]),
  cad: [{ id: 'p2', nome: 'BAIAO P2', custo_item_id: 1, custo_fator: 0.1 }, { id: 'tor', nome: 'TORRESMO', custo_item_id: 1, custo_fator: 0.2 }, { id: 'suco', nome: 'SUCO', custo_item_id: 99, custo_fator: 1 }],
  fd: { fichas: {}, vinc: {}, cat: {} },
  vend: [{ loja: 'BANGU', data: ini, itens: { p2: { q: 60, qd: 60 }, tor: { q: 10 }, suco: { q: 500 } } }, { loja: 'BANGU', data: '2026-12-21', itens: { tor: { q: 9999 } } }, { loja: 'ITAQUERA', data: ini, itens: { tor: { q: 9999 } } }] }));

(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const x = await b.newContext({ viewport: { width: 360, height: 780 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(x, '2026-12-25T10:00:00-03:00');
  await x.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const gravou = []; let olhar = false;
  await x.route('**/rest/v1/**', r => { if (olhar && r.request().method() !== 'GET') gravou.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
  const p = await x.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
  await p.goto('file://' + HOME);
  try { await p.waitForFunction(() => !!window.gnFichaReal && !!window.gnEstoque, null, { timeout: 15000 }); }
  catch (e) { check('existe a tela Ficha × real', false); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(1); }

  const D = await p.evaluate(s => window.gnFichaReal.calcular(s), semanas);
  const por = {}; D.itens.forEach(o => { por[o.item_id] = o; });
  check('entram só os três que erram pro mesmo lado, do maior valor pro menor', D.itens.map(o => o.item_id).join() === '1,2,3', D.itens.map(o => [o.item_id, o.razao, o.rs]));
  check('toucinho: 3× a ficha, 18 de 18, R$ 2.400 por semana', Math.abs(por[1].razao - 3) < 1e-9 && por[1].n === 18 && por[1].nLado === 18 && Math.abs(por[1].rs - 2400) < 1e-6 && por[1].mais, por[1]);
  check('São Paulo, Maglia, semana aberta e loja sem contagem ficam fora', por[1].lojas.length === 6 && !por[1].lojas.some(l => /Itaquera|Maglia|Norte|Gonçalo/.test(l.loja)), por[1].lojas);
  check('sorvete: o pote errado de uma loja não muda o 1,5× da rede', Math.abs(por[3].razao - 1.5) < 1e-9 && por[3].mais, por[3]);
  check('e o número errado aparece pra conferir', por[3].curva.length === 1 && por[3].curva[0].loja === 'BANGU' && por[3].curva[0].sem === '2026-12-14', por[3].curva);
  check('queijo: gasta menos e varia por loja; toucinho é parecido', !por[2].mais && !por[2].parecido && por[1].parecido, por[2]);
  const pr = await p.evaluate(s => window.gnFichaReal.pratos(s, 1), semanas);
  check('pratos: só loja e dias da conta, delivery contado uma vez', pr.length === 2 && pr[0].nome === 'BAIAO P2' && pr[0].q === 180 && Math.abs(pr[0].parte - .75) < 1e-9 && pr[1].q === 30, pr);
  const vazio = await p.evaluate(() => [window.gnFichaReal.calcular([]).itens.length, window.gnFichaReal.calcular([{ erro: true }, null]).itens.length]);
  check('sem semana nenhuma: lista vazia, sem erro', vazio.join() === '0,0', vazio);

  // Na tela, pelo caminho do Estoque.
  olhar = true;
  await p.evaluate(async s => {
    window.__pediu = []; window.gnEstoque.carregarSemana = i => { window.__pediu.push(i); return Promise.resolve(s.find(z => z.ini === i) || { ini: i, antes: true, erro: true }); };
    document.body.innerHTML = '<div id="t" style="padding:12px"></div>';
    window.gnEstoque.ver(document.getElementById('t'), 'fichareal'); window.gnEstoque.render(document.getElementById('t'), {});
  }, semanas);
  await p.waitForSelector('.est-fichareal .fr-item', { timeout: 10000 }).catch(() => {});
  const t = await p.evaluate(() => ({ chip: !!document.querySelector('[data-est-vista="fichareal"]'), tit: (document.querySelector('.fr-tit') || {}).textContent, n: document.querySelectorAll('.fr-item').length, html: !!document.querySelector('.fr-item b b'), pediu: window.__pediu, larg: document.documentElement.scrollWidth, txt: document.getElementById('t').innerText }));
  check('abre pela aba do Estoque, com as 4 semanas fechadas pedidas uma a uma', t.chip && t.n === 3 && /3 itens erram/.test(t.tit) && t.pediu.join() === '2026-12-14,2026-12-07,2026-11-30,2026-11-23', t);
  check('nome do item não vira HTML; semana de antes do motor não é erro', !t.html && /Toucinho <b>fresco<\/b>/.test(t.txt) && !/não carregou/.test(t.txt), t.txt);
  check('cabe em 360 px', t.larg <= 360, t.larg);
  await p.click('[data-fr-item="1"] summary'); await p.waitForSelector('[data-fr-item="1"] .fr-loja');
  const d1 = await p.innerText('[data-fr-item="1"] .fr-det');
  check('detalhe: lojas, pratos e quanto a ficha teria', /comece pela ficha/.test(d1) && /BAIAO P2 100 g por venda/.test(d1) && /75%/.test(d1) && /teria 300 g por venda, e não 100 g/.test(d1), d1);
  await p.click('[data-fr-item="3"] summary'); await p.waitForSelector('[data-fr-item="3"] .fr-loja');
  check('detalhe do sorvete manda conferir a semana errada', /BANGU, semana de 14\/12: sobraram 400 kg/.test(await p.innerText('[data-fr-item="3"] .fr-det')));
  await p.click('[data-fr-f="menos"]');
  check('filtro "gasta menos"', (await p.locator('.fr-item').count()) === 1 && /Queijo/.test(await p.innerText('.fr-item')));
  await p.click('[data-fr-f="todos"]'); await p.fill('.fr-busca', 'sorv');
  check('busca', (await p.locator('.fr-item').count()) === 1);
  const w = await p.evaluate(s => { const D = window.gnFichaReal.calcular(s); return [window.gnFichaReal.texto(D), window.gnFichaReal.pdf(D)]; }, semanas);
  check('WhatsApp e PDF com os três itens', /Gasta MAIS[\s\S]*3,0×[\s\S]*Gasta MENOS[\s\S]*Queijo/.test(w[0]) && (w[1].html.match(/<tr>/g) || []).length === 4 && !/<b>fresco/.test(w[1].html), w);
  await p.evaluate(async () => { window.gnFichaReal._limpar(); window.gnEstoque.carregarSemana = () => Promise.reject(new Error('x')); await window.gnFichaReal.painel(document.getElementById('t')); });
  check('sem internet: diz que não carregou', /Não deu pra carregar agora/.test(await p.innerText('#t')));
  check('só leitura: nada foi gravado', gravou.filter(u => !/rpc\/gn_erro|gn_erros/.test(u)).length === 0, gravou);
  check('sem erro de JavaScript', erros.length === 0, erros);
  await b.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
