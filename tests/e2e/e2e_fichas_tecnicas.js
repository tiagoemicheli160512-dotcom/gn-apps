// Painel › 💰 DRE › 📒 Fichas (29/11/2026). "Iniciar com essa base, deixar os itens com a
// observação de confirmar, pra eu poder corrigir. Sobre o valor, buscar do catálogo do app
// Pedido, que é atualizado toda semana."
// Cobra: preço por unidade do catálogo (kg, saco de 20 kg, caixa, pote de 500 g); custo da
// ficha pelo catálogo, pela sub-ficha (corrigida pela variação dela) e pelo custo de abril
// quando não há vínculo; CMV do cardápio (e a ficha de produção NÃO vira CMV de porção);
// filtros; só o mestre edita; confirmar, corrigir e trocar vínculo gravam pelas RPCs certas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const CAT = [
  { item_id: 207, produto: 'Carne de Sol', und: 'KG', custo: 50, und_por_caixa: null },
  { item_id: 101, produto: 'Cebola saco 20 kg', und: 'SC', custo: 120, und_por_caixa: null },
  { item_id: 37, produto: 'coca cola LT 350ml cx c/ 12 unds', und: 'CX', custo: 36, und_por_caixa: 12 },
  { item_id: 421, produto: 'MOLHO DO GIGANTE 500G', und: 'PT', custo: 7, und_por_caixa: null },
  { item_id: 179, produto: 'Arroz Branco Tipo 1 fardo c/ 30 Kg', und: 'KG', custo: 5, und_por_caixa: null },
];
const FICHAS = [
  { num: 1, nome: 'CHAPA DO MISTÃO', tipo: 'prato', status: 'confirmar', motivos: ['QUEIJO: sem preço no catálogo — usando o custo de abril'], cardapio: [{ item: 'CHAPA DO MISTÃO', preco: 100, cat: 'NOVIDADES' }],
    ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.3, und: 'KG', custo_caderno: 12 }, { insumo: 'CEBOLA', qtd: 0.1, und: 'KG', custo_caderno: 0.3 },
                   { insumo: 'FICHA DO ARROZ', qtd: 0.2, und: 'KG', custo_caderno: 1 }, { insumo: 'QUEIJO', qtd: 0.2, und: 'KG', custo_caderno: 6 }], historico: [] },
  { num: 164, nome: 'FICHA ARROZ', tipo: 'producao', status: 'confirmar', motivos: [], rendimento: 5, cardapio: [{ item: 'ARROZ BRANCO', preco: 15.99, cat: 'GUARNIÇÕES' }],
    ingredientes: [{ insumo: 'ARROZ BRANCO', qtd: 2, und: 'KG', custo_caderno: 8 }], historico: [] },
  { num: 2, nome: 'PRATO SEM PENDÊNCIA', tipo: 'prato', status: 'confirmada', motivos: [], cardapio: [], ingredientes: [{ insumo: 'CARNE DE SOL', qtd: 0.1, und: 'KG', custo_caderno: 4 }], historico: [] },
];
const VINC = [
  { insumo: 'CARNE DE SOL', tipo: 'catalogo', item_id: 207, fator: 1, status: 'auto' },
  { insumo: 'CEBOLA', tipo: 'catalogo', item_id: 101, fator: 1, status: 'conferir', obs: 'preço mudou muito' },
  { insumo: 'FICHA DO ARROZ', tipo: 'subficha', ficha: 164, fator: 1, status: 'auto' },
  { insumo: 'ARROZ BRANCO', tipo: 'catalogo', item_id: 179, fator: 1, status: 'auto' },
  { insumo: 'QUEIJO', tipo: 'nenhum', status: 'sem_vinculo' },
];
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (mestre) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 900 } });
    const rpcs = [];
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = q.url(), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/rpc\/gn_ficha_salvar/.test(u)) { const b = JSON.parse(q.postData()); rpcs.push(['ficha', b]); const f = Object.assign({}, FICHAS.find(x => x.num === b.p_num), b.p_dados); f.historico = [{ em: '2026-11-29T12:00:00Z', por: b.p_por, o_que: b.p_o_que }]; return j(f); }
      if (/rpc\/gn_ficha_vinculo_salvar/.test(u)) { const b = JSON.parse(q.postData()); rpcs.push(['vinculo', b]); return j(Object.assign({ insumo: b.p_insumo.toUpperCase() }, b.p_dados)); }
      if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
      if (/gn_fichas_vinculos/.test(u)) return j(VINC);
      if (/gn_catalogo/.test(u)) return j(CAT);
      return j([]);
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    if (!(await page.evaluate(() => !!window.gnFichas))) return { ctx, page, erros, rpcs, falta: true };
    await page.evaluate((mestre) => {
      session = { id: 1, nome: mestre ? 'Tiago' : 'Renata', cargo: mestre ? 'mestre' : 'gerente', loja: 'GERAL', permissoes: { master: mestre } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _setDashTab('fichas');
    }, mestre);
    await page.waitForSelector('#fichas-painel .fichas-item', { timeout: 10000 });
    return { ctx, page, erros, rpcs };
  };
  const a = await abrir(true);
  if (a.falta) { console.log('FALHOU: a aba de fichas não existe neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  // 1. Conta
  const c = await a.page.evaluate((CAT) => {
    const P = gnFichas.precoUnit;
    const pu = CAT.map(x => { const p = P(x); return p && [Math.round(p.preco * 1000) / 1000, p.base]; });
    return { pu };
  }, CAT);
  check('preço por unidade: kg direto; saco de 20 kg ÷ 20; caixa ÷ unidades; pote de 500 g por kg', JSON.stringify(c.pu.slice(0, 4)) === JSON.stringify([[50, 'kg'], [6, 'kg'], [3, 'un'], [14, 'kg']]), c.pu);
  // "gm" é grama (Goiabada Cascão 500gm, 05/12/2026): preço por kg, não por barra.
  const gm = await a.page.evaluate(() => [
    gnFichas.precoUnit({ produto: 'Goiabada Cascão  500gm', und: 'UND', custo: 12.5 }),
    gnFichas.precoUnit({ produto: 'Doce 250 GM', und: 'PT', custo: 5 }),
    gnFichas.precoUnit({ produto: 'Pudim de tapioca 150 Gramas', und: 'UND', custo: 6.5 }),
    gnFichas.precoUnit({ produto: 'Molho tomate pomarola litro', und: 'UND', custo: 8 }),
  ].map(p => p && [Math.round(p.preco * 1000) / 1000, p.base]));
  check('"500gm" e "250 GM" são gramas (preço por kg); "Gramas" segue igual; sem número segue por unidade', JSON.stringify(gm) === JSON.stringify([[25, 'kg'], [20, 'kg'], [43.333, 'kg'], [8, 'un']]), gm);
  const k = await a.page.evaluate(async () => {
    const d = await gnFichas.carregar(), r = gnFichas.custoFicha(d, 1);
    return { total: Math.round(r.total * 100) / 100, antigo: r.antigo, linhas: r.linhas.map(l => [l.insumo, Math.round(l.valor * 100) / 100, l.fonte]), cmv: gnFichas.cmvDe(d, d.fichas[1]), cmvLote: gnFichas.cmvDe(d, d.fichas[164]) };
  });
  // carne 0,3 × 50 = 15; cebola 0,1 × 6 = 0,6; arroz: sub-ficha 164 hoje 2 × 5 = 10 contra 8 no caderno (+25%) → 1 × 1,25 = 1,25; queijo sem vínculo → 6 de abril
  check('custo pelo catálogo: carne de sol 0,3 kg × R$ 50 = R$ 15; cebola 0,1 kg × (R$ 120 ÷ 20) = R$ 0,60', k.linhas[0][1] === 15 && k.linhas[0][2] === 'catalogo' && k.linhas[1][1] === 0.6, k.linhas);
  check('sub-ficha corrigida pela variação dela: arroz R$ 1 de abril × (R$ 10 hoje ÷ R$ 8 em abril) = R$ 1,25', k.linhas[2][1] === 1.25 && k.linhas[2][2] === 'subficha', k.linhas[2]);
  check('sem vínculo: custo de abril, marcado (queijo R$ 6)', k.linhas[3][1] === 6 && k.linhas[3][2] === 'abril' && k.antigo === 6, k.linhas[3]);
  check('total R$ 22,85 e CMV 22,85% (preço R$ 100)', k.total === 22.85 && Math.abs(k.cmv[0].cmv - 22.85) < 0.01, k);
  check('ficha de produção ligada a guarnição (lote) não vira CMV de porção', k.cmvLote[0].cmv === null && k.cmvLote[0].semPorcao === true, k.cmvLote);
  // 2. Tela
  const t = await a.page.evaluate(() => {
    const el = document.getElementById('fichas-painel');
    return { resumo: el.querySelector('.fichas-resumo').innerText.replace(/\s+/g, ' '), itens: [...el.querySelectorAll('.fichas-item')].map(x => +x.dataset.num), largura: [document.documentElement.scrollWidth, innerWidth] };
  });
  check('abre no Cardápio (24/12/2026): chapa e arroz, por categoria; resumo 3 fichas · 1 com pendência · 1 confirmada', JSON.stringify(t.itens) === '[1,164]' && /3 fichas/i.test(t.resumo) && /1 com pendência/i.test(t.resumo) && /1 confirmada/i.test(t.resumo), t);
  await a.page.click('.fichas-filtro[data-f="pend"]');
  check('"Com pendência": só a ficha com motivo (001)', await a.page.evaluate(() => [...document.querySelectorAll('#fichas-painel .fichas-item')].map(x => x.dataset.num).join() === '1'));
  check('cabe em 360 px', t.largura[0] <= t.largura[1], t.largura);
  await a.page.click('.fichas-filtro[data-f="todas"]');
  const tod = await a.page.evaluate(() => [...document.querySelectorAll('#fichas-painel .fichas-item')].map(x => +x.dataset.num));
  check('"Todas" mostra as 3', tod.length === 3, tod);
  await a.page.click('.fichas-cab[data-num="1"]');
  await a.page.click('.fe-fontes');
  const det = await a.page.evaluate(() => document.querySelector('#fichas-painel .fichas').innerText.replace(/\s+/g, ' '));
  check('detalhe: motivo, CMV, lucro, cada ingrediente com a origem do custo e o vínculo a conferir', /A ver nesta ficha/.test(det) && /CMV 22,9%/.test(det) && /Lucro bruto R\$ 77,15/.test(det) && /catálogo/.test(det) && /sub-ficha/.test(det) && /custo de abril/.test(det) && /vínculo a conferir/.test(det), det.slice(0, 500));
  // confirmar
  await a.page.click('.fe-confirmar'); await a.page.waitForTimeout(200);
  const r1 = a.rpcs.find(x => x[0] === 'ficha');
  check('"Está certa — confirmar" grava status confirmada, limpa os motivos e registra quem', r1 && r1[1].p_num === 1 && r1[1].p_dados.status === 'confirmada' && JSON.stringify(r1[1].p_dados.motivos) === '[]' && r1[1].p_por === 'Tiago', r1);
  const pos = await a.page.evaluate(() => document.querySelector('#fichas-painel .fichas').innerText);
  check('…e a ficha aparece confirmada, com o histórico', /confirmada/.test(pos) && /Tiago/.test(pos), pos.slice(0, 300));
  // corrigir
  await a.page.click('.fe-reabrir'); await a.page.waitForTimeout(200);
  await a.page.click('.fe-editar');
  await a.page.fill('.fe-qtd[data-k="0"]', '250');   // a tela trabalha em gramas; o banco guarda 0,25 KG
  await a.page.click('.fe-del[data-k="3"]');
  await a.page.click('.fe-salvar[data-conf="1"]'); await a.page.waitForTimeout(200);
  const r2 = a.rpcs.filter(x => x[0] === 'ficha').pop();
  check('corrigir: qtd 0,3 → 0,25 e tirar o queijo grava os ingredientes novos e confirma', r2 && r2[1].p_dados.ingredientes.length === 3 && r2[1].p_dados.ingredientes[0].qtd === 0.25 && r2[1].p_dados.status === 'confirmada' && /corrigiu/.test(r2[1].p_o_que), r2 && r2[1]);
  // vínculo
  await a.page.click('.fe-vinc[data-ins="CEBOLA"]');
  await a.page.fill('#fv-cat', 'Cebola saco 20 kg'); await a.page.fill('#fv-fator', '1');
  await a.page.click('.fv-salvar'); await a.page.waitForTimeout(200);
  const r3 = a.rpcs.find(x => x[0] === 'vinculo');
  check('trocar vínculo grava pelo nome do ingrediente (vale pra todas as fichas) como confirmado', r3 && r3[1].p_insumo === 'CEBOLA' && r3[1].p_dados.item_id === 101 && r3[1].p_dados.status === 'confirmado', r3 && r3[1]);
  check('nenhum erro de JavaScript', a.erros.length === 0, a.erros);
  await a.ctx.close();
  // 3. Não mestre: vê, não edita
  const b = await abrir(false);
  await b.page.click('.fichas-cab[data-num="1"]');
  const nb = await b.page.evaluate(() => ({ botoes: document.querySelectorAll('#fichas-painel .fe-editar, #fichas-painel .fe-confirmar, #fichas-painel .fe-vinc').length, txt: document.getElementById('fichas-painel').innerText }));
  check('quem não é mestre vê as fichas mas não tem botão de editar, confirmar nem vínculo', nb.botoes === 0 && /Só o mestre edita/.test(nb.txt), nb.botoes);
  check('o grupo DRE continua abrindo na DRE (Fichas é a 2ª aba)', await b.page.evaluate(() => { _dashGrupoUltima.dre = undefined; _dashGrupoIr('dre'); return _dashTab === 'dre'; }));
  check('nenhum erro de JavaScript (não mestre)', b.erros.length === 0, b.erros);
  await b.ctx.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
