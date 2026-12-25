// Painel › DRE › 📒 Fichas "igual o PDF" (24/12/2026, pedido do Tiago): "quando eu clicar no prato, ela
// abrir o nome do prato, o item por item e a marcação de colocar a quantidade, se é quilo, se é grama".
// Cobra: cardápio por categoria; os 4 números; g/kg/ml/L/un; sub-ficha abre e o voltar (botão e celular)
// devolve; ficha sem quantidade não tem CMV 0%; correção em gramas grava em KG, muda o custo na hora
// (inclusive de sub-ficha e de item sem preço no catálogo) e não mexe no que não foi tocado.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const CAT = [
  { item_id: 1, produto: 'Carne', und: 'KG', custo: 50 }, { item_id: 2, produto: 'Leite 1 LT', und: 'UND', custo: 5 },
  { item_id: 3, produto: 'Ovo', und: 'UND', custo: 0.5 }, { item_id: 4, produto: 'Camarão', und: 'KG', custo: 60 }];
const I = (insumo, qtd, und, cc) => ({ insumo, qtd, und, custo_caderno: cc == null ? null : cc });
const FICHAS = [
  { num: 1, nome: 'CUSCUZ', tipo: 'prato', status: 'confirmar', motivos: [], historico: [], cardapio: [{ item: 'CUSCUZ DO TESTE', preco: 100, cat: 'CUSCUZ' }],
    ingredientes: [I('CARNE', 0.3, 'Kg', 12), I('RECHEIO', 0.2, 'KG', 4), I('LEITE', 0.05, 'ML', 1), I('OVO', 2, null, 1), I('TEMPERO', 0.01, 'KG', 3), I('CARNE', 1.0638, 'KG', 40)] },
  { num: 2, nome: 'LINGUIÇA', tipo: 'prato', status: 'confirmada', motivos: [], historico: [], cardapio: [{ item: 'LINGUIÇA CROC', preco: 50, cat: 'NOVIDADES' }], ingredientes: [I('CARNE', null, null)] },
  { num: 3, nome: 'CARO', tipo: 'prato', status: 'confirmada', motivos: [], historico: [], cardapio: [{ item: 'PRATO CARO', preco: 40, cat: 'NOVIDADES' }], ingredientes: [I('CARNE', 0.4, null, 9)] },
  { num: 50, nome: 'RECHEIO DE CAMARÃO', tipo: 'producao', status: 'confirmada', motivos: [], historico: [], rendimento: 2, cardapio: [], ingredientes: [I('CAMARAO', 1, 'KG', 40)] },
  { num: 51, nome: 'CUPIM PROD', tipo: 'producao', status: 'confirmada', motivos: [], historico: [], rendimento: 1, cardapio: [], ingredientes: [I('CARNE', 1, 'KG', 40)] },
];
const V = (insumo, item_id) => ({ insumo, tipo: 'catalogo', item_id, fator: 1, status: 'auto' });
const VINC = [V('CARNE', 1), V('LEITE', 2), V('OVO', 3), V('CAMARAO', 4), { insumo: 'RECHEIO', tipo: 'subficha', ficha: 50, fator: 1, status: 'auto' }];
(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true });
  const grav = []; let falhaRede = false;
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url(), j = (x, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (/rpc\/gn_ficha_salvar/.test(u)) { if (falhaRede) return j({ message: 'banco fora' }, 500); const p = JSON.parse(r.request().postData()); grav.push(p); return j(Object.assign({}, FICHAS.find(f => f.num === p.p_num), p.p_dados)); }
    return j(/gn_fichas_tecnicas/.test(u) ? FICHAS : /gn_fichas_vinculos/.test(u) ? VINC : /gn_catalogo\?/.test(u) ? CAT : []);
  });
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message));
  let dlg = 'accept'; const dlgs = []; p.on('dialog', d => { dlgs.push(d.message()); d[dlg](); });
  await p.goto('file://' + HOME);
  await p.waitForFunction(() => { try { return typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.evaluate(() => { session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block'; _setDashTab('fichas'); });
  await p.waitForSelector('#fichas-painel .fichas-item', { timeout: 10000 });
  if (!(await p.evaluate(() => !!gnFichas.mede))) { console.log('FALHOU: tela antiga (contraprova esperada)\n\n0 OK, 1 falhou'); await b.close(); process.exit(1); }
  const txt = (s = '.fichas') => p.evaluate(s => (document.querySelector('#fichas-painel ' + s) || {}).innerText?.replace(/\s+/g, ' ') || '', s);
  const largo = () => p.evaluate(() => document.querySelector('#fichas-painel').scrollWidth <= document.querySelector('#fichas-painel').clientWidth && document.documentElement.scrollWidth <= innerWidth);
  // ── puras
  const m = await p.evaluate(() => [[0.17, 'kg'], [1.3, 'kg'], [0.07199999, 'l'], [2, 'l'], [3, 'un'], [null, 'kg']].map(x => gnFichas.mede(...x)));
  check('quantidade legível: 170 g, 1,3 kg, 72 ml, 2 L, 3 un', m.join('|') === '170 g|1,3 kg|72 ml|2 L|3 un|—', m);
  const l = await p.evaluate(() => [['250', 'g'], ['1.300', 'g'], ['1,3', 'kg'], ['1.3', 'kg'], ['50', 'ml'], ['2', 'un'], ['', 'g']].map(x => gnFichas.lerQtd(...x)).map(x => x.qtd + x.u));
  check('o digitado vira a unidade do banco: 250 g = 0,25 kg; "1.300" g = 1,3 kg', l.join('|') === '0.25kg|1.3kg|1.3kg|1.3kg|0.05l|2un|nullkg', l);
  // ── cardápio
  let t = await txt();
  check('cardápio por categoria, na ordem (Novidades antes de Cuscuz)', t.indexOf('NOVIDADES') > 0 && t.indexOf('NOVIDADES') < t.indexOf('CUSCUZ DO TESTE'), t);
  check('ficha sem quantidade diz "incompleta", não CMV 0,0%', /LINGUIÇA CROC R\$ 50,00 incompleta/.test(t) && !/ 0,0%/.test(t), t);
  check('cardápio cabe em 360 px', await largo());
  await p.fill('#fichas-busca', 'linguica'); await p.waitForTimeout(350);
  check('busca sem acento acha', (await p.locator('.fichas-item').count()) === 1);
  await p.fill('#fichas-busca', ''); await p.waitForTimeout(350);
  await p.tap('.fichas-filtro[data-f="alto"]');
  // carne 0,3+1,0638 = 68,19; recheio 6; leite 0,25; ovo 1; tempero 3 → 78,44%. Caro: 0,4 × 50 = 20 → 50%.
  t = await txt();
  check('"CMV acima de 30%" mostra só os que passam', /PRATO CARO R\$ 40,00 50,0%/.test(t) && /78,4%/.test(t) && !/LINGUIÇA/.test(t), t);
  await p.tap('.fichas-filtro[data-f="cardapio"]');
  // ── ficha
  await p.tap('.fichas-cab[data-num="1"]'); t = await txt();
  check('a ficha abre sozinha, com o nome do prato e os 4 números', /CUSCUZ DO TESTE Ficha técnica nº 001/.test(t) && /Preço de venda R\$ 100,00 Custo do prato R\$ 78,44 CMV 78,4% Lucro bruto R\$ 21,56/.test(t) && !/PRATO CARO/.test(t), t);
  const linhas = await p.evaluate(() => [...document.querySelectorAll('.fx-t tbody tr')].map(r => [...r.cells].map(c => c.innerText.replace(/\s+/g, ' ')).join(' | ')));
  check('item por item: quantidade, preço cheio e custo no prato', linhas[0] === 'CARNE | 300 g | R$ 50,00/kg | R$ 15,00' && linhas[2] === 'LEITE | 50 ml | R$ 5,00/L | R$ 0,25' && /^RECHEIO \| 200 g/.test(linhas[1]), linhas);
  check('unidade que a ficha não dizia vem deduzida e marcada', linhas[3] === 'OVO conferir a unidade | 2 un | R$ 0,50/un | R$ 1,00', linhas[3]);
  check('item sem preço no catálogo segue marcado', /TEMPERO custo de abril \| 10 g/.test(linhas[4]), linhas[4]);
  check('ficha cabe em 360 px', await largo());
  // ── sub-ficha e voltar
  await p.tap('.fe-sub[data-num="50"]'); t = await txt();
  check('toque no item vermelho abre a receita, com rendimento e onde é usada', /← CUSCUZ RECHEIO DE CAMARÃO Ficha de produção nº 050/.test(t) && /Custo da receita R\$ 60,00 Rendimento 2/.test(t) && /Usada em: CUSCUZ/.test(t), t);
  await p.goBack(); await p.waitForTimeout(250);
  check('voltar do celular devolve ao prato', /CUSCUZ DO TESTE/.test(await txt()) && /Preço de venda/.test(await txt()));
  await p.tap('.fx-volta'); await p.waitForTimeout(250);
  check('…e o botão volta ao cardápio', (await p.locator('.fichas-item').count()) === 3 && (await p.evaluate(() => _telasSobrepostas.length)) === 0);
  // ── correção
  await p.tap('.fichas-cab[data-num="1"]'); await p.tap('.fe-editar');
  const campo = k => p.evaluate(k => [document.querySelector(`.fe-qtd[data-k="${k}"]`).value, document.querySelector(`.fe-und[data-k="${k}"]`).value].join(' '), k);
  check('os campos abrem em g / ml / un', [await campo(0), await campo(2), await campo(3), await campo(5)].join('|') === '300 g|50 ml|2 un|1,0638 kg', [await campo(0), await campo(2), await campo(3), await campo(5)]);
  check('editor cabe em 360 px', await largo());
  await p.fill('.fe-qtd[data-k="0"]', '250'); await p.fill('.fe-qtd[data-k="1"]', '400'); await p.fill('.fe-qtd[data-k="4"]', '20');
  const vivo = await p.evaluate(() => ({ c: [...document.querySelectorAll('.fe-custo')].map(x => x.innerText.replace(/\s/g, ' ')), t: document.querySelector('.fx-total').innerText.replace(/\s/g, ' '), foco: document.activeElement.dataset.k }));
  check('custo muda na hora, também na sub-ficha (6 → 12) e no item sem preço (3 → 6)', vivo.c[0] === 'R$ 12,50' && vivo.c[1] === 'R$ 12,00' && vivo.c[4] === 'R$ 6,00' && vivo.t === 'R$ 84,94' && vivo.foco === '4', vivo);
  dlg = 'dismiss'; await p.goBack(); await p.waitForTimeout(250);
  check('voltar no meio da correção pergunta, e "não" mantém o que foi digitado', dlgs.length === 1 && (await campo(0)) === '250 g', dlgs);
  falhaRede = true; await p.tap('.fe-salvar[data-conf="0"]'); await p.waitForSelector('.fe-erro');
  check('banco fora: avisa e não perde o digitado', /Não salvou/.test(await txt('.fe-erro')) && (await campo(0)) === '250 g');
  falhaRede = false; await p.tap('.fe-salvar[data-conf="0"]'); await p.waitForSelector('.fe-editar');
  const g = grav[0].p_dados.ingredientes;
  check('grava em KG (250 g = 0,25) e guarda a quantidade do caderno', g[0].qtd === 0.25 && g[0].und === 'KG' && g[1].qtd === 0.4 && g[1].qtd_caderno === 0.2 && g[1].custo_caderno === 4, g);
  check('o que não foi tocado vai igual ao que estava', JSON.stringify([g[2], g[3], g[5]]) === JSON.stringify([FICHAS[0].ingredientes[2], FICHAS[0].ingredientes[3], FICHAS[0].ingredientes[5]]) && !('status' in grav[0].p_dados), [g[2], g[3], g[5]]);
  check('depois de salvar, a ficha mostra o custo novo', /Custo do prato R\$ 84,94/.test(await txt()), (await txt()).slice(0, 200));
  await p.tap('.fe-editar'); await p.fill('.fe-qtd[data-k="1"]', '100'); await p.tap('.fe-salvar[data-conf="1"]'); await p.waitForSelector('.fe-editar');
  const g2 = grav[1].p_dados.ingredientes;
  check('2ª correção continua medindo pela quantidade do caderno', g2[1].qtd === 0.1 && g2[1].qtd_caderno === 0.2 && /RECHEIO 100 g R\$ 30,00\/kg R\$ 3,00/.test(await txt()), g2[1]);
  check('"Salvar e confirmar" grava a unidade deduzida e tira o aviso', g2[3].und === 'UNID' && grav[1].p_dados.status === 'confirmada' && !/conferir a unidade/.test(await txt()), g2[3]);
  await p.tap('.fe-editar'); await p.fill('.fe-qtd[data-k="0"]', ''); await p.tap('.fe-salvar[data-conf="0"]');
  check('quantidade vazia não salva', grav.length === 2 && /Preencha a quantidade/.test(await txt('.fe-erro')));
  await p.tap('.fe-cancelar');
  // ── rendimento (24/12/2026): recheio, receita de R$ 60 que o caderno dizia render 2 (R$ 30/kg)
  await p.tap('.fe-sub[data-num="50"]'); await p.tap('.fe-editar');
  check('receita de produção abre o rendimento; sem mexer, nenhum prato muda', (await p.inputValue('.fr-qtd')) === '2' && (await p.inputValue('.fr-und')) === 'kg' && (await txt('.fr-efeito')) === '', await txt('.fr-efeito'));
  await p.fill('.fr-qtd', '1,5');
  const ef = await txt('.fr-efeito');
  check('mostra antes de salvar o prato que muda: recheio 100 g de R$ 3,00 → R$ 4,00', /1 prato do cardápio muda de custo ao salvar: CUSCUZ DO TESTE R\$ ([\d,]+) → R\$ ([\d,]+)/.test(ef) && Math.round((parseFloat(RegExp.$2.replace(',', '.')) - parseFloat(RegExp.$1.replace(',', '.'))) * 100) === 100, ef);
  check('…e o custo por kg na hora; cabe em 360 px', /Rendimento 1,5 kg Custo por kg R\$ 40,00/.test(await txt('.fx-nums')) && await largo(), await txt('.fx-nums'));
  await p.fill('.fr-qtd', '1');
  check('rendimento igual à soma do peso cru: avisa antes de confirmar', /soma dos ingredientes crus/.test(await txt('.fr-cru')), await txt('.fr-efeito'));
  await p.fill('.fr-qtd', '1,5'); check('…e o aviso some com o peso pronto', (await txt('.fr-cru')) === '');
  await p.fill('.fr-qtd', ''); await p.tap('.fe-salvar[data-conf="0"]');
  check('rendimento vazio não salva', grav.length === 2 && /quanto a receita rende/.test(await txt('.fe-erro')));
  await p.fill('.fr-qtd', '1500'); await p.selectOption('.fr-und', 'g'); await p.tap('.fe-salvar[data-conf="0"]'); await p.waitForSelector('.fe-editar');
  const gr = grav[2];
  check('grava 1500 g como 1,5 KG, com o antes e o depois no histórico', gr.p_num === 50 && gr.p_dados.rendimento === 1.5 && gr.p_dados.rendimento_und === 'KG' && /rendimento 2 → 1,5 kg/.test(gr.p_o_que), gr);
  await p.tap('.fx-volta'); await p.waitForTimeout(250);
  check('voltando ao prato, o recheio já vem pelo rendimento novo', /RECHEIO 100 g R\$ 40,00\/kg R\$ 4,00/.test(await txt()), await txt());
  await p.tap('.fe-sub[data-num="50"]'); await p.tap('.fe-editar'); await p.tap('.fe-salvar[data-conf="0"]'); await p.waitForSelector('.fe-editar');
  check('salvar sem mexer no rendimento não manda rendimento', !('rendimento' in grav[3].p_dados), grav[3].p_dados);
  await p.goBack(); await p.waitForTimeout(250);
  const pu = await p.evaluate(() => {
    const V = { REC: { tipo: 'subficha', ficha: 2, fator: 1 } }, F = (r, i) => ({ vinc: V, cat: {}, fichas: { 1: { num: 1, ingredientes: [Object.assign({ insumo: 'REC', custo_caderno: 9 }, i)] }, 2: Object.assign({ num: 2, tipo: 'producao', ingredientes: [{ insumo: 'X', qtd: 1, und: 'KG', custo_caderno: 10 }] }, r) } });
    const c = (r, i) => +gnFichas.custoFicha(F(r, i), 1).total.toFixed(2);
    return [c({ rendimento: 2 }, { qtd: 0.4, und: 'KG' }), c({ rendimento: 2, rendimento_und: 'KG' }, { qtd: 0.4, und: 'KG' }), c({ rendimento: 2, rendimento_und: 'KG' }, { qtd: 4, und: null }), c({ rendimento: 2, rendimento_und: 'KG' }, { qtd: 1, und: 'PCT' }), c({ rendimento: 5, rendimento_und: 'UNID' }, { qtd: 1, und: 'UND' }), c({ rendimento: 2, rendimento_und: 'L' }, { qtd: 0.4, und: 'KG' })];
  });
  check('conta: não confirmado = caderno (9); confirmado = qtd × receita ÷ rendimento (2); sem unidade = a da receita (20); pacote × kg = caderno (9); por unidade (2); litro ≈ quilo (2)', pu.join() === '9,2,20,9,2,2', pu);
  // ── média de mercado: sugestão opcional
  await p.goBack(); await p.waitForTimeout(250); await p.tap('.fichas-filtro[data-f="producao"]');
  await p.tap('.fichas-cab[data-num="50"]'); await p.tap('.fe-editar');
  check('receita sem fonte: diz que não há média confiável, sem botão', /Não achei média de mercado confiável/.test(await txt('.fr-sug')) && !(await p.locator('.fr-usar').count()), await txt('.fr-sug'));
  await p.tap('.fe-cancelar'); await p.tap('.fx-volta'); await p.waitForTimeout(250);
  await p.tap('.fichas-cab[data-num="51"]'); await p.tap('.fe-editar');
  check('cupim: sugere 460 g com a fonte, sem mexer no campo', /Média de mercado: 460 g/.test(await txt('.fr-sug')) && /cupim assado/.test(await txt('.fr-sug')) && (await p.inputValue('.fr-qtd')) === '1' && await largo(), await txt('.fr-sug'));
  const n0 = grav.length; await p.tap('.fe-salvar[data-conf="0"]'); await p.waitForSelector('.fe-editar');
  check('ignorar a sugestão e salvar não grava rendimento', grav.length === n0 + 1 && !('rendimento' in grav[n0].p_dados));
  await p.tap('.fe-editar'); await p.tap('.fr-usar');
  check('"Usar esta média" preenche 460 g e mostra em uso', (await p.inputValue('.fr-qtd')) === '460' && (await p.inputValue('.fr-und')) === 'g' && /em uso/.test(await txt('.fr-sug')), await txt('.fr-sug'));
  await p.tap('.fe-salvar[data-conf="0"]'); await p.waitForSelector('.fe-editar');
  check('…grava 0,46 KG e o histórico diz que é média de mercado', grav[n0 + 1].p_dados.rendimento === 0.46 && /460 g \(média de mercado\)/.test(grav[n0 + 1].p_o_que), grav[n0 + 1]);
  await p.tap('.fe-editar'); await p.fill('.fr-qtd', '500'); await p.tap('.fe-salvar[data-conf="0"]'); await p.waitForSelector('.fe-editar');
  check('…e depois de pesar, o valor digitado não leva a marca', grav[n0 + 2].p_dados.rendimento === 0.5 && !/mercado/.test(grav[n0 + 2].p_o_que), grav[n0 + 2].p_o_que);
  const mk = await p.evaluate(() => { const g = (nome, ing) => { const r = gnFichas.rendMercado({ vinc: {}, cat: {} }, { tipo: 'producao', nome, ingredientes: ing.map(x => ({ insumo: x[0], qtd: x[1], und: x[2] })) }); return r && r.kg; };
    return [g('FAROFA DE OVOS', [['FARINHA', 0.95, 'KG'], ['OVOS', 1, 'UND']]), g('FICHA ARROZ', [['ARROZ BRANCO', 5, 'KG'], ['OLEO', 0.45, 'L']]), g('PURÊ DE BATATA', [['BATATA', 2, 'KG'], ['LEITE', 0.5, 'L']]), g('FAROFA DE CUSCUZ', [['CUSCUZ', 1, 'KG']])]; });
  check('conta da média: farofa na soma (ovo = 50 g), arroz e batata só no ingrediente principal', JSON.stringify(mk) === '[0.84,12.1,2.1,null]', mk);
  await p.tap('.fx-volta'); await p.waitForTimeout(250); await p.tap('.fichas-filtro[data-f="cardapio"]'); await p.tap('.fichas-cab[data-num="1"]');
  // ── receita de produção: dobrar o camarão dobra o recheio do prato
  const dobro = await p.evaluate(async () => { const d = await gnFichas.carregar(); const a = gnFichas.custoFicha(d, 1).linhas[1].valor; Object.assign(d.fichas[50].ingredientes[0], { qtd: 2, qtd_caderno: 1 }); d._memo = {}; return [a, gnFichas.custoFicha(d, 1).linhas[1].valor]; });
  check('corrigir a receita de produção chega no prato (6 → 12)', dobro[0] === 6 && dobro[1] === 12, dobro);
  const r = await p.evaluate(() => gnFichas.relatorio(document.querySelector('#fichas-lista')));
  check('PDF e WhatsApp da ficha aberta com a quantidade em g/kg', /CARNE — 250 g · R\$/.test(r.texto.replace(/\u00a0/g, ' ')) && /250 g/.test(r.html) && /Preço cheio/.test(r.html), r.texto);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
