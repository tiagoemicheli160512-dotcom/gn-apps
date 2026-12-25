// Painel › 📒 Fichas › 📖 Cardápio novo (17/12/2026). "Vamos iniciar ele na próxima… ajustar
// também no app check-list nos itens vendidos. Criar um botão pra poder validar quando for
// começar" + "manter os preços dos insumos atualizados por semana, de acordo com o catálogo".
// Cobra: preço por data (preco_hist) — a venda de antes do início fica com o preço antigo no
// 🏷️ Custo e CMV e no CMV teórico; prato que saiu (ativo=false, ate) some do Vendidos depois
// do `ate` e continua antes; o card conta sobem/descem/novos/saem com CMV antes → depois
// pelo custo do CATÁLOGO (não o do PDF); só o mestre vê "Começar"; o botão manda
// gn_cardapio_ativar com o dia escolhido e, em vigor, vira "Desfazer" (gn_cardapio_desfazer).
// Desde 23/12/2026 vira LOJA POR LOJA ("não vão virar todas as lojas ao mesmo tempo"): o mestre
// escolhe a loja, só ela muda (por_loja), as outras seguem no cardápio antigo; ↩ é por loja.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const CAT = [{ item_id: 207, produto: 'Carne de Sol', und: 'KG', custo: 50, und_por_caixa: null }];
const FICHAS = [
  { num: 78, nome: 'CARNE DE SOL P2', tipo: 'prato', status: 'confirmada', motivos: [], cardapio: [{ item: 'CARNE DE SOL P2', preco: 100 }], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.4, und: 'KG', custo_caderno: 16 }], historico: [] },
  // Prato novo: carne pelo catálogo (R$ 50/kg — no PDF dizia R$ 99) + barriga sem vínculo (custo do PDF).
  { num: 198, nome: 'BARRIGA COM GOIABADA', tipo: 'prato', status: 'confirmar', motivos: ['BARRIGA sem vínculo'], cardapio: [], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.2, und: 'KG', custo_caderno: 99, custo_ref: '08/12' }, { insumo: 'BARRIGA', qtd: 0.3, und: 'KG', custo_caderno: 5, custo_ref: '08/12' }], historico: [] },
  { num: 21, nome: 'ACARAJÉ', tipo: 'prato', status: 'confirmada', motivos: [], cardapio: [], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.1, und: 'KG', custo_caderno: 4 }], historico: [] },
];
const VINC = [{ insumo: 'CARNE DE SOL', tipo: 'catalogo', item_id: 207, fator: 1, status: 'auto' }];
const CAD = [
  { id: 'p_cs2', grupo: 'prato', nome: 'CARNE DE SOL P2', ativo: true, ficha_num: 78, custo_fator: 1, preco: 100, preco_hist: [] },
  { id: 'prato_358', grupo: 'prato', nome: 'ACARAJÉ DO GIGANTE', ativo: true, ficha_num: 21, custo_fator: 1, preco: 47.99, preco_hist: [] },
];
const VERSAO = { id: 1, nome: 'Cardápio teste', status: 'rascunho', inicio: null, lojas: {}, obs: 'Iguais: Cabra Bão', itens: [
  { id: 'p_cs2', acao: 'preco', nome: 'CARNE DE SOL P2', de: 100, para: 125, ficha_num: 78 },
  { id: 'card3_barriga', acao: 'novo', nome: 'BARRIGA COM GOIABADA', para: 40, ficha_num: 198, grupo: 'cardapio', categoria: 'NOVIDADES', ordem: 300, gramas: {} },
  { id: 'prato_358', acao: 'sai', nome: 'ACARAJÉ DO GIGANTE', ficha_num: 21 },
] };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (mestre) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 900 } });
    const rpcs = [], estado = { v: JSON.parse(JSON.stringify(VERSAO)) };
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = q.url(), j = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/rpc\/gn_cardapio_ativar/.test(u)) { const b = JSON.parse(q.postData()); rpcs.push(['ativar', b]); if (b.p_senha !== 'certa') return j({ message: 'Nome ou senha de mestre não conferem.' }, 400); estado.v.lojas[b.p_loja] = { inicio: b.p_inicio, por: b.p_nome }; estado.v.status = 'parcial'; return j({ ok: true, loja: b.p_loja, inicio: b.p_inicio, precos: 1, novos: 1, saem: 1, faltam: 9, todas: false }); }
      if (/rpc\/gn_cardapio_desfazer/.test(u)) { const b = JSON.parse(q.postData()); rpcs.push(['desfazer', b]); delete estado.v.lojas[b.p_loja]; estado.v.status = 'desfeita'; return j({ ok: true }); }
      if (/gn_cardapio_versoes/.test(u)) return j([estado.v]);
      if (/gn_vendidos_diario/.test(u)) return j(estado.diario || []);
      if (/gn_vendidos_itens/.test(u)) return j(estado.cad || CAD);
      if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
      if (/gn_fichas_vinculos/.test(u)) return j(VINC);
      if (/gn_catalogo/.test(u)) return j(CAT);
      return j([]);
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    const tem = await page.evaluate(() => !!window.gnCardapioNovo);
    if (!tem) return { ctx, page, erros, rpcs, falta: true };
    await page.evaluate((mestre) => {
      session = { id: 1, nome: mestre ? 'Tiago' : 'Renata', cargo: mestre ? 'mestre' : 'gerente', loja: 'GERAL', permissoes: { master: mestre } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _setDashTab('fichas');
    }, mestre);
    await page.waitForSelector('#fichas-painel .cardapio-novo', { timeout: 10000 });
    await page.waitForSelector('#fichas-painel .fichas-item', { timeout: 10000 });
    return { ctx, page, erros, rpcs, estado };
  };

  const a = await abrir(true);
  if (a.falta) { check('gn-cardapio-novo.js carregado no Painel', false); await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(1); }

  // 1. Regras puras
  const k = await a.page.evaluate(() => {
    const c = { preco: 125, preco_hist: [{ ate: '2026-12-16', preco: 100 }, { ate: '2026-11-01', preco: 90 }] };
    const pe = window.gnFichas.precoEm;
    const vend = window.gnVendidos.itensDoDia([{ id: 'a' }, { id: 'sai', ate: '2026-12-16' }, { id: 'novo', desde: '2026-12-17' }], '2026-12-16').map(x => x.id).join(',') + '|' +
      window.gnVendidos.itensDoDia([{ id: 'a' }, { id: 'sai', ate: '2026-12-16' }, { id: 'novo', desde: '2026-12-17' }], '2026-12-17').map(x => x.id).join(',');
    return { p: [pe(c, '2026-10-20'), pe(c, '2026-12-10'), pe(c, '2026-12-16'), pe(c, '2026-12-17'), pe({ preco: 50 }, '2026-01-01')], vend };
  });
  check('precoEm: 90 até 01/11, 100 até 16/12, 125 a partir de 17/12; sem histórico = preço de hoje', JSON.stringify(k.p) === '[90,100,100,125,50]', k.p);
  check('Vendidos: o prato que saiu aparece até o `ate` e some depois; o novo só a partir do `desde`', k.vend === 'a,sai|a,novo', k.vend);

  const cp = await a.page.evaluate(async () => {
    const d = await window.gnFichas.carregar();
    const cad = [{ id: 'p_cs2', grupo: 'prato', nome: 'CARNE DE SOL P2', ativo: true, ficha_num: 78, custo_fator: 1, preco: 125, preco_hist: [{ ate: '2026-12-16', preco: 100 }] },
                 { id: 'prato_358', grupo: 'prato', nome: 'ACARAJÉ', ativo: false, ate: '2026-12-16', ficha_num: 21, custo_fator: 1, preco: 47.99 }];
    const rows = [{ loja: 'BANGU', data: '2026-12-15', itens: { p_cs2: { q: 2 }, prato_358: { q: 1 } } }, { loja: 'BANGU', data: '2026-12-17', itens: { p_cs2: { q: 1 } } }];
    const R = window.gnCustoPratos.calcular({ cad, rows, d, lojas: ['BANGU'], ini: '2026-12-14', fim: '2026-12-20' });
    const R2 = window.gnCustoPratos.calcular({ cad, rows, d, lojas: ['BANGU'], ini: '2026-12-17', fim: '2026-12-20' });
    const cs = R.itens.find(x => x.id === 'p_cs2');
    return { venda: cs && cs.venda, preco: cs && cs.preco, acaraje: !!R.itens.find(x => x.id === 'prato_358'), acaraje2: !!R2.itens.find(x => x.id === 'prato_358'), gv: R.grupos.geral.venda };
  });
  check('🏷️ Custo e CMV: venda = 2 × 100 (antes) + 1 × 125 (depois) = 325; preço mostrado = o do fim do período', cp.venda === 325 && cp.preco === 125, cp);
  check('🏷️ Custo e CMV: prato que saiu continua na semana em que vendia e some do período depois', cp.acaraje && !cp.acaraje2, cp);
  check('🏷️ Custo e CMV: venda do grupo soma a venda de cada dia (325 + 47,99)', Math.abs(cp.gv - 372.99) < 0.001, cp.gv);

  // 1b. Loja por loja: Bangu virou em 17/12, Caxias não.
  const pl = await a.page.evaluate(async () => {
    const d = await window.gnFichas.carregar();
    const e = (o) => ({ BANGU: Object.assign({ versao: 1, inicio: '2026-12-17' }, o) });
    const cad = [{ id: 'p_cs2', grupo: 'prato', nome: 'CARNE DE SOL P2', ativo: true, ficha_num: 78, custo_fator: 1, preco: 100, preco_hist: [], por_loja: e({ acao: 'preco', preco: 125 }) },
                 { id: 'novo', grupo: 'prato', nome: 'NOVO', ativo: false, ficha_num: 21, custo_fator: 1, preco: 40, gramas: {}, por_loja: e({ acao: 'novo' }) },
                 { id: 'sai', grupo: 'prato', nome: 'SAI', ativo: true, ficha_num: 21, custo_fator: 1, preco: 47.99, por_loja: e({ acao: 'sai' }) }];
    const ids = (dia, l) => window.gnVendidos.itensDoDia(cad, dia, l).map(x => x.id).join(',');
    const pe = window.gnFichas.precoEm, c = cad[0];
    // Depois que TODAS viram: base = novo, entrada com `fim`; preço editado depois vale pra todas.
    const t = { preco: 130, preco_hist: [{ ate: '2026-12-19', preco: 100 }], por_loja: { BANGU: { acao: 'preco', inicio: '2026-12-17', preco: 125, fim: '2026-12-19' } } };
    const rows = [{ loja: 'BANGU', data: '2026-12-16', itens: { p_cs2: { q: 1 } } }, { loja: 'BANGU', data: '2026-12-18', itens: { p_cs2: { q: 1 }, novo: { q: 2 } } }, { loja: 'CAXIAS', data: '2026-12-18', itens: { p_cs2: { q: 2 }, sai: { q: 1 } } }];
    const R = window.gnCustoPratos.calcular({ cad, rows, d, lojas: ['BANGU', 'CAXIAS'], ini: '2026-12-14', fim: '2026-12-20' });
    const T = window.gnCmvTeorico.calcular({ cad, rows, d, lojas: ['BANGU', 'CAXIAS'], ini: '2026-12-14', fim: '2026-12-20', fatDia: {}, real: {} });
    const x = R.itens.find(i => i.id === 'p_cs2'), n = R.itens.find(i => i.id === 'novo'), P = T.pratos.find(i => i.id === 'p_cs2');
    return { vis: [ids('2026-12-16', 'BANGU'), ids('2026-12-17', 'BANGU'), ids('2026-12-17', 'CAXIAS'), ids('2026-12-17')],
      p: [pe(c, '2026-12-16', 'BANGU'), pe(c, '2026-12-17', 'BANGU'), pe(c, '2026-12-17', 'CAXIAS'), pe(c, '2026-12-17')],
      t: [pe(t, '2026-12-16', 'BANGU'), pe(t, '2026-12-18', 'BANGU'), pe(t, '2026-12-18', 'CAXIAS'), pe(t, '2026-12-20', 'BANGU'), pe(t, '2026-12-20', 'CAXIAS')],
      venda: x && x.venda, medio: x && x.preco, novo: n && n.venda, cmvP: P && P.preco,
      carne: window.gnCarnesDiario.totaisPelasFichas({ carne_sol: 9 }, { novo: { q: 2 } }, cad, d).carne_sol };
  });
  check('loja por loja: em Bangu o novo entra e o que sai some no dia dela; Caxias segue igual', JSON.stringify(pl.vis) === JSON.stringify(['p_cs2,sai', 'p_cs2,novo', 'p_cs2,sai', 'p_cs2,sai']), pl.vis);
  check('loja por loja: preço novo só em Bangu e só a partir do dia dela', JSON.stringify(pl.p) === '[100,125,100,100]', pl.p);
  check('depois que todas viram: cada dia com o preço da loja; preço editado depois vale pra todas', JSON.stringify(pl.t) === '[100,125,100,130,130]', pl.t);
  check('🏷️ Custo e CMV: venda = Bangu 100 + 125, Caxias 2 × 100 = 425; prato novo entra (2 × 40)', pl.venda === 425 && pl.novo === 80, pl);
  check('preço mostrado com a rede dividida = média do que vendeu (2 × 125 + 2 × 100 = 112,50), igual no CMV teórico', pl.medio === 112.5 && pl.cmvP === 112.5, pl);
  check('Carnes: prato novo de uma loja só já conta a carne', pl.carne > 0, pl.carne);

  const cn = await a.page.evaluate(async () => {
    const d = await window.gnFichas.carregar();
    const cad = (ate) => [{ id: 'prato_358', grupo: 'prato', nome: 'ACARAJÉ', ativo: false, ate, ficha_num: 21, custo_fator: 1, gramas: {} }];
    const f = (c) => window.gnCarnesDiario.totaisPelasFichas({ carne_sol: 9 }, { prato_358: { q: 2 } }, c, d).carne_sol;
    return [f(cad('2026-12-16')), f(cad(null))];
  });
  check('Carnes: prato que saiu (com `ate`) conta a carne vendida antes; desativado antigo (sem `ate`) não', cn[0] > 0 && cn[1] === 0, cn);

  // 2. Card
  const t = await a.page.evaluate(() => { const el = document.querySelector('#fichas-painel .cardapio-novo'); return { txt: el.innerText.replace(/\s+/g, ' '), resumo: el.querySelector('.cn-resumo').innerText.replace(/\s+/g, ' '), ativar: !!el.querySelector('.cn-ativar'), larg: [document.documentElement.scrollWidth, innerWidth] }; });
  check('card: nenhuma loja começou, vira uma por vez, lista as lojas que faltam sem a Maglia', /nenhuma loja começou ainda/i.test(t.txt) && /uma loja por vez/i.test(t.txt) && /Bangu, Caxias/.test(t.txt) && /Guarulhos/.test(t.txt) && !/Maglia/i.test(t.txt), t.txt);
  check('card: 1 sobe · 0 descem · 1 novo · 1 sai', /1 sobem 0 descem 1 novos 1 saem/i.test(t.resumo), t.resumo);
  // custo CS P2 = 0,4 × 50 = 20 → 20% → 16%
  check('card: CMV médio pelo catálogo — 16,0% (era 20,0%)', /16,0%/.test(t.resumo) && /era 20,0%/i.test(t.resumo), t.resumo);
  check('mestre vê "✅ Começar numa loja"', t.ativar, t);
  check('cabe em 360 px', t.larg[0] <= t.larg[1], t.larg);

  await a.page.click('#fichas-painel .cn-ver');
  const l = await a.page.evaluate(() => document.querySelector('#fichas-painel .cn-lista').innerText.replace(/\s+/g, ' '));
  // Barriga: carne 0,2 × 50 = 10 (catálogo, não os 99 do PDF) + barriga 5 (PDF) = 15 → 37,5%
  check('lista: prato novo com custo do CATÁLOGO na carne (R$ 15,00, não R$ 104) e CMV 37,5%', /BARRIGA COM GOIABADA/.test(l) && /custo R\$ 15,00/.test(l) && /37,5%/.test(l), l);
  check('lista: avisa o ingrediente fora do catálogo e a ficha com ponto a ver', /fora do catálogo: BARRIGA/.test(l) && /1 ponto a ver/.test(l), l);
  check('lista: preço de → para com %: R$ 100,00 → R$ 125,00 (+25,0%), CMV 20,0% → 16,0%', /R\$ 100,00 → R\$ 125,00 \(\+25,0%\)/.test(l) && /20,0% → 16,0%/.test(l), l);
  check('lista: o que sai', /Saem \(1\)/i.test(l) && /ACARAJÉ DO GIGANTE/.test(l) && /sai do cardápio/.test(l), l);

  // Detalhe da ficha: linha sem vínculo mostra "custo do PDF 08/12"
  await a.page.click('#fichas-painel .fichas-filtro[data-f="todas"]');
  await a.page.click('#fichas-painel .fichas-cab[data-num="198"]');
  const det = await a.page.evaluate(() => document.querySelector('#fichas-painel .fichas-det').innerText.replace(/\s+/g, ' '));
  check('ficha nova: ingrediente sem vínculo diz "custo do PDF 08/12" (não "de abril")', /custo do PDF 08\/12/.test(det), det);

  // 3. Começar: senha errada não muda; certa manda o dia e vira "em vigor"
  await a.page.click('#fichas-painel .cn-ativar');
  const ini = await a.page.evaluate(() => { const i = document.getElementById('cn-inicio'); return { v: i.value, min: i.min, max: i.max }; });
  check('modal: dia de início = hoje, até 7 dias pra trás, nunca no futuro', ini.v === hoje && ini.max === hoje && ini.min < hoje, ini);
  const nl = await a.page.evaluate(() => Array.from(document.querySelectorAll('#cn-loja option')).map(o => o.value));
  check('modal: seletor com as 11 lojas, nenhuma já escolhida, sem Maglia', nl.length === 12 && nl[0] === '' && nl.includes('RANCHO') && !nl.includes('MAGLIA'), nl);
  await a.page.fill('#cn-nome', 'Tiago'); await a.page.fill('#cn-senha', 'certa');
  await a.page.click('#fichas-painel .cn-ok');
  check('sem escolher a loja não manda nada pro banco', a.rpcs.length === 0 && /Escolha a loja/.test(await a.page.innerText('#fichas-painel .cn-erro')), a.rpcs);
  await a.page.selectOption('#cn-loja', 'BANGU');
  check('o botão diz a loja: "Começar em Bangu"', /Começar em Bangu/.test(await a.page.innerText('#fichas-painel .cn-ok')));
  await a.page.fill('#cn-nome', 'Tiago'); await a.page.fill('#cn-senha', 'errada');
  await a.page.click('#fichas-painel .cn-ok');
  await a.page.waitForFunction(() => /não conferem/.test((document.querySelector('#fichas-painel .cn-erro') || {}).innerText || ''), null, { timeout: 5000 });
  const err = await a.page.evaluate(() => document.querySelector('#fichas-painel .cn-erro').innerText);
  check('senha errada: mostra o erro do banco e continua aguardando', /não conferem/.test(err) && a.estado.v.status === 'rascunho', err);
  check('senha errada: o nome e a loja ficam escolhidos', (await a.page.inputValue('#cn-nome')) === 'Tiago' && (await a.page.inputValue('#cn-loja')) === 'BANGU');
  await a.page.fill('#cn-senha', 'certa');
  await a.page.click('#fichas-painel .cn-ok');
  await a.page.waitForSelector('#fichas-painel .cn-desfazer', { timeout: 5000 });
  const at = a.rpcs.filter(x => x[0] === 'ativar').pop()[1];
  check('Começar manda gn_cardapio_ativar(p_id 1, nome, senha, p_inicio = hoje, p_loja = BANGU)', at.p_loja === 'BANGU' && at.p_id === 1 && at.p_nome === 'Tiago' && at.p_inicio === hoje, at);
  const em = await a.page.evaluate(() => document.querySelector('#fichas-painel .cardapio-novo').innerText.replace(/\s+/g, ' '));
  check('depois: "1 de 11 lojas", Bangu com a data e Desfazer, resumo do que mudou', /1 de 11 lojas já no cardápio novo/.test(em) && /✅ Bangu desde/.test(em) && /1 preços, 1 pratos novos, 1 saíram/.test(em), em);
  await a.page.click('#fichas-painel .cn-ativar');
  const nl2 = await a.page.evaluate(() => ({ v: Array.from(document.querySelectorAll('#cn-loja option')).map(o => o.value), larg: [document.documentElement.scrollWidth, innerWidth] }));
  check('próxima loja: Bangu saiu do seletor; cabe em 360 px', !nl2.v.includes('BANGU') && nl2.v.length === 11 && nl2.larg[0] <= nl2.larg[1], nl2);
  await a.page.selectOption('#cn-loja', 'RANCHO'); await a.page.fill('#cn-senha', 'certa'); await a.page.click('#fichas-painel .cn-ok');
  await a.page.waitForSelector('#fichas-painel .cn-loja[data-k="RANCHO"]', { timeout: 5000 });
  if (process.env.FOTO) await a.page.locator('#fichas-painel .cardapio-novo').screenshot({ path: process.env.FOTO });

  await a.page.click('#fichas-painel .cn-desfazer[data-k="BANGU"]');
  await a.page.fill('#cn-nome', 'Tiago'); await a.page.fill('#cn-senha', 'certa');
  await a.page.click('#fichas-painel .cn-ok');
  await a.page.waitForFunction(() => !document.querySelector('#fichas-painel .cn-loja[data-k="BANGU"]') && document.querySelector('#fichas-painel .cn-ativar'), null, { timeout: 5000 });
  const df = a.rpcs.filter(x => x[0] === 'desfazer').pop();
  check('Desfazer manda a loja e volta só ela: Nova Iguaçu continua no novo', df && df[1].p_id === 1 && df[1].p_loja === 'BANGU' && await a.page.evaluate(() => !!document.querySelector('#fichas-painel .cn-loja[data-k="RANCHO"]')), df);

  // 3b. O lançamento da loja: Bangu (virou) × Caxias (não); a venda já lançada nunca some da tela.
  const form = async (loja) => {
    await a.page.evaluate(([loja, dia]) => window.gnVendidos.abrirLancamento(loja, dia, { nome: 'Ana', cargo: 'gerente', loja }), [loja, hoje]);
    await a.page.waitForSelector('#gn-vend-overlay .gv-q', { timeout: 8000 });
    const r = await a.page.evaluate(() => Array.from(document.querySelectorAll('#gn-vend-overlay .gv-q')).map(i => i.dataset.id).sort().join(','));
    await a.page.evaluate(() => window.gnVendidos.fechar()); return r;
  };
  a.estado.cad = [CAD[0], Object.assign({}, CAD[1], { por_loja: { BANGU: { acao: 'sai', inicio: '2026-12-01' } } }),
    { id: 'card3_barriga', grupo: 'cardapio', nome: 'BARRIGA', ativo: false, preco: 40, por_loja: { BANGU: { acao: 'novo', inicio: '2026-12-01' } } }];
  const fb = await form('BANGU'), fc = await form('CAXIAS');
  check('Vendidos em Bangu: tem o prato novo e não tem o que saiu', fb === 'card3_barriga,p_cs2', fb);
  check('Vendidos em Caxias: continua com o antigo e sem o novo', fc === 'p_cs2,prato_358', fc);
  a.estado.diario = [{ loja: 'BANGU', data: hoje, lancado_por: 'Ana', itens: { prato_358: { q: 3, nome: 'ACARAJÉ' } } }];
  const fv = await form('BANGU');
  check('Vendidos: prato já lançado no dia fica na tela mesmo depois da virada', fv === 'card3_barriga,p_cs2,prato_358', fv);
  check('sem erro de página (mestre)', a.erros.length === 0, a.erros);
  await a.ctx.close();

  // 4. Gerente: vê o card, sem botão
  const b = await abrir(false);
  const nb = await b.page.evaluate(() => ({ b: document.querySelectorAll('#fichas-painel .cn-ativar, #fichas-painel .cn-desfazer').length, txt: document.querySelector('#fichas-painel .cardapio-novo').innerText }));
  check('não mestre: vê o card, sem botão, com "Só o mestre começa"', nb.b === 0 && /Só o mestre começa/.test(nb.txt), nb);
  check('sem erro de página (gerente)', b.erros.length === 0, b.erros);
  await b.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
