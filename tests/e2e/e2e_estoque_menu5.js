// Painel › 📦 Estoque com 5 botões (01/01/2027, pente fino do dono: "funcional e direto, sem repetição").
// Eram 12 botões e a mesma semana em três deles. Mesmo banco simulado da suíte do 📊 Painel antigo
// (e2e_estoque_painel.js): os números têm de ser IGUAIS aos de lá.
//   · 5 partes, abre na semana passada; faltou −R$ 53; lojas da maior falta para a menor;
//   · o que era tela própria está na parte dela: contagens, relatório, peso, preço, conversões, nomes;
//   · selo de Notas = o número grande da tela; avaria absurda é apontada pela loja;
//   · tocar na loja abre o item por item; a semana em andamento diz quando a falta sai;
//   · Venda por produto mora em Operação › Vendidos; gn_est_menu = 'antigo' volta aos 12 botões;
//   · 320, 360 e 390 px sem rolar de lado; computador e tema escuro sem erro.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

// Catálogo (uuid do pedido → item). Coca: caixa c/ 12, contada em latas. Arroz: saco 25 kg.
const CAT = [
  { id: 'u-coca', item_id: 37, origem_item_id: null, produto: 'coca cola LT 350ml cx c/ 12', und: 'CX', und_por_caixa: 12, regiao: 'RJ', custo: 36, ativo: true },
  { id: 'u-arroz', item_id: 179, origem_item_id: null, produto: 'Arroz Branco Tipo 1 fardo', und: 'SC', und_por_caixa: null, regiao: 'RJ', custo: 100, ativo: true },
  { id: 'u-limao', item_id: 93, origem_item_id: null, produto: 'Limão saco 15 kg', und: 'SC', und_por_caixa: null, regiao: 'RJ', custo: 60, ativo: true },
  { id: 'u-maio', item_id: 270, origem_item_id: null, produto: 'Maionese Balde', und: 'BB', und_por_caixa: null, regiao: 'RJ', custo: 60, ativo: true },
  { id: 'u-cebola', item_id: 80, origem_item_id: null, produto: 'Cebola saco 20 kg', und: 'SC', und_por_caixa: null, regiao: 'RJ', custo: 80, ativo: true },
  { id: 'u-det', item_id: 300, origem_item_id: null, produto: 'Detergente 5 l', und: 'UND', und_por_caixa: null, regiao: 'RJ', custo: 20, ativo: true },
];
const CONV = [
  { item_id: 37, base: 'un', por_und_catalogo: 12, por_und_contagem: 1, status: 'auto' },
  { item_id: 179, base: 'kg', por_und_catalogo: 25, por_und_contagem: 1, status: 'auto' },
  { item_id: 93, base: 'kg', por_und_catalogo: 15, por_und_contagem: 1, status: 'auto' },
  { item_id: 270, base: 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmar', obs: 'balde de quantos kg?' },
  { item_id: 80, base: 'kg', por_und_catalogo: 20, por_und_contagem: 1, status: 'auto' },
  { item_id: 300, base: 'un', por_und_catalogo: 1, por_und_contagem: 1, status: 'sem_controle' },
];
// Ficha 1 (prato): 0,2 kg de arroz pronto (sub-ficha 164, rende 5 kg com 2,5 kg de arroz cru),
// 0,05 kg de limão, 0,02 kg de cebola, 0,01 de sal (sem vínculo).
const FICHAS = [
  { num: 1, nome: 'PRATO X', tipo: 'prato', rendimento: null, ingredientes: [
    { insumo: 'ARROZ PRONTO', qtd: 0.2, und: 'kg' }, { insumo: 'LIMÃO', qtd: 0.05, und: 'kg' }, { insumo: 'CEBOLA', qtd: 0.02, und: 'kg' }, { insumo: 'SAL', qtd: 0.01, und: 'kg' }] },
  { num: 164, nome: 'ARROZ BRANCO', tipo: 'producao', rendimento: 5, ingredientes: [{ insumo: 'ARROZ CRU', qtd: 2.5, und: 'kg' }] },
];
const VINC = [
  { insumo: 'ARROZ PRONTO', tipo: 'subficha', ficha: 164, item_id: null, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'ARROZ CRU', tipo: 'catalogo', item_id: 179, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'LIMÃO', tipo: 'catalogo', item_id: 93, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'CEBOLA', tipo: 'catalogo', item_id: 80, fator: 1, status: 'auto', origens: ['ficha'] },
  { insumo: 'COCA-COLA LATA', tipo: 'catalogo', item_id: 37, fator: 1, status: 'auto', origens: ['avaria', 'transferencia'] },
];
const CAD = [
  { id: 'card_prato_x', grupo: 'cardapio', nome: 'PRATO X', ficha_num: 1, custo_fator: 1, ativo: true },
  { id: 'coca_lata', grupo: 'coca', nome: 'Coca-Cola lata', custo_item_id: 37, custo_fator: 1, ativo: true },
  { id: 'beb_suco', grupo: 'bebida', nome: 'SUCO NATURAL', ativo: true },
];
// Semana 30/11 (Bangu conta na segunda) → fecha na contagem de 07/12.
const RESUMO = [
  { loja_slug: 'bangu', data_contagem: '2026-11-30', itens: 235 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', itens: 230 },
  { loja_slug: 'guarulhos', data_contagem: '2026-12-01', itens: 223 }, { loja_slug: 'guarulhos', data_contagem: '2026-12-08', itens: 220 },
];
const CONT = [
  { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-coca', atual: 100 }, { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-arroz', atual: 50 },
  { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-limao', atual: 10 }, { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-maio', atual: 4 },
  { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-det', atual: 9 },
  { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-coca', atual: 110 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-arroz', atual: 45 },
  { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-limao', atual: 8 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-maio', atual: 3 },
];
// 2 cx de Coca conferidas na quarta 02/12 (= 24 latas); 1 cx no dia 07/12 (é da semana nova).
const REC = [
  { qtd_recebida: 2, validado_em: '2026-12-02T14:00:00+00:00', gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
  { qtd_recebida: 1, validado_em: '2026-12-07T15:00:00+00:00', gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } },
];
const PROV = [{ loja_slug: 'bangu', catalogo_id: 'u-limao', status: 'AGUARDANDO', data_entrega: '2026-12-03' }];
// Vendas: prato 10 (30/11) + 20 (01/12); Coca 12; suco sem ficha; 07/12 é da semana nova.
const VEND = [
  { loja: 'BANGU', data: '2026-11-30', itens: { card_prato_x: { q: 10 }, coca_lata: { q: 5 }, beb_suco: { q: 4 } } },
  { loja: 'BANGU', data: '2026-12-01', itens: { card_prato_x: { q: 20 }, coca_lata: { q: 7 } } },
  { loja: 'BANGU', data: '2026-12-07', itens: { card_prato_x: { q: 99 }, coca_lata: { q: 99 } } },
  { loja: 'GUARULHOS', data: '2026-11-30', itens: { coca_lata: { q: 50 } } },
  { loja: 'GUARULHOS', data: '2026-12-01', itens: { coca_lata: { q: 3 } } },
];
const LOJAS_ROWS = [
  { loja: 'BANGU', av: { BANGU: [{ id: 'a1', ts: '2026-12-03T20:00:00Z', qtd: 3, insumo: 'COCA-COLA LATA' }, { id: 'a2', ts: '2026-12-03T20:00:00Z', qtd: 1, insumo: 'CARNE ALMOCO FUNCIONARIOS' }] }, tr: {} },
  { loja: 'CAXIAS', av: {}, tr: { 'CAXIAS|2026-11-30': [{ id: 't1', data: '2026-12-04T15:00:00Z', qtd: 6, insumo: 'COCA-COLA LATA', origem: 'CAXIAS', destino: 'BANGU', confirmadoOrigem: true, confirmadoDestino: false }] } },
];
// Guarulhos (SP): Coca pelo item de SP (mesma caixa de 12, R$ 48) e contagem de 50 latas.
CAT.push({ id: 'u-coca-sp', item_id: 937, origem_item_id: 37, produto: 'coca cola LT 350ml cx c/ 12 SP', und: 'CX', und_por_caixa: 12, regiao: 'SP', custo: 48, ativo: true });
CONT.push({ loja_slug: 'guarulhos', data_contagem: '2026-12-01', catalogo_id: 'u-coca-sp', atual: 50 });
CONT.push({ loja_slug: 'guarulhos', data_contagem: '2026-12-08', catalogo_id: 'u-coca-sp', atual: 40 });

const PEND = [
  { loja_slug: 'bangu', semana: '2026-12-07', status: 'AGUARDANDO', n: 4, valor: 300 }, { loja_slug: 'bangu', semana: '2026-11-30', status: 'AGUARDANDO', n: 1, valor: 50 },
  { loja_slug: 'guarulhos', semana: '2026-11-30', status: 'SEM_CONFIRMACAO', n: 2, valor: 900 }, { loja_slug: 'caxias', semana: '2026-11-09', status: 'SEM_CONFIRMACAO', n: 30, valor: 9 },
];
// Avaria absurda (700 "caixas"): só no 3º cenário.
let ABSURDA = false;

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (largura, escuro) => {
    const ctx = await browser.newContext({ viewport: { width: largura, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-08T10:00:00');
    await ctx.addInitScript(() => { try { localStorage.setItem('gn_est_menu', 'novo'); } catch (e) {} });
    if (escuro) await ctx.addInitScript(() => { try { localStorage.setItem('gn_tema', 'escuro'); } catch (e) {} });
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      const eq = (campo) => (u.match(new RegExp(campo + '=eq\\.([^&]+)')) || [])[1];
      if (q.method() !== 'GET') return r.fulfill({ status: 403, body: '{}' });
      if (/offset=([1-9])/.test(u)) return j([]);
      if (/gn_contagens_resumo/.test(u)) { const s = eq('loja_slug'); return j(RESUMO.filter(x => !s || x.loja_slug === s)); }
      if (/gn_contagens_pedido/.test(u)) { const s = eq('loja_slug'), ds = ((u.match(/data_contagem=in\.\(([^)]+)\)/) || [])[1] || '').split(','); return j(CONT.filter(x => x.loja_slug === s && ds.includes(x.data_contagem))); }
      if (/gn_estoque_conversao/.test(u)) return j(CONV);
      if (/gn_catalogo/.test(u)) return j(CAT);
      if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
      if (/gn_fichas_vinculos/.test(u)) return j(VINC);
      if (/gn_vendidos_itens/.test(u)) return j(CAD);
      if (/gn_vendidos_diario/.test(u)) return j(VEND);
      if (/gn_lojas\?/.test(u)) return j(ABSURDA ? [{ loja: 'BANGU', av: { BANGU: [{ id: 'a9', ts: '2026-12-03T20:00:00Z', qtd: 700, insumo: 'COCA-COLA LATA' }] }, tr: {} }] : LOJAS_ROWS);
      if (/gn_recebimentos/.test(u)) { const s = eq('gn_provisoes.loja_slug'); /* chegou_em: busca das confirmadas depois que chegaram antes da contagem — nenhum recebimento daqui tem */ return j(/chegou_em=/.test(u) ? REC.filter(x => x.chegou_em && x.gn_provisoes.loja_slug === s) : REC.filter(x => x.gn_provisoes.loja_slug === s)); }
      if (/gn_entregas_pendentes_resumo/.test(u)) return j(PEND);
      if (/gn_provisoes/.test(u)) { const s = eq('loja_slug'); return j(PROV.filter(x => x.loja_slug === s)); }
      return j([]);
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    await page.evaluate(() => {
      session = { id: 1, nome: 'Renata', cargo: 'supervisor', loja: 'GERAL', permissoes: { master: false } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _setDashTab('estoque');
    });
    try { await page.waitForSelector('.e5-falta .e5-n', { timeout: 15000 }); } catch (e) { return { ctx, page, erros, velho: true }; }
    return { ctx, page, erros };
  };
  const tx = (p, sel) => p.evaluate((s) => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\s+/g, ' '), sel || '#estoque-painel');
  const cabe = p => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

  const a = await abrir(360);
  if (a.velho) { console.log('FALHOU: o Estoque não tem o menu de 5 (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  const p = a.page;
  const partes = await p.$$eval('.e5-menu button', b => b.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
  check('5 botões: Semana, Mínimo, Notas, Fichas, Cadastro', partes.length === 5 && ['Semana', 'Mínimo', 'Notas', 'Fichas', 'Cadastro'].every((n, i) => partes[i].includes(n)), partes);
  check('abre na semana passada (30/11 a 06/12), não na que ainda está aberta', /30\/11 a 06\/12 semana passada/.test(await tx(p, '.e5-nav')), await tx(p, '.e5-nav'));
  const g = await tx(p, '.e5-falta');
  check('faltou −R$ 53 (Bangu −25, Guarulhos −28), 2 de 11 lojas, igual ao 📊 Painel antigo', /estoque da rede −R\$ 53 2 de 11 lojas/.test(g), g);
  check('entrou R$ 72, saiu R$ 66, em estoque R$ 702: os mesmos da tela antiga', /R\$ 72 entrou R\$ 66 saiu \(fichas\) R\$ 702 em estoque/.test(g), g);
  const ls = await p.$$eval('.e5-l[data-sem-loja]', b => b.map(x => x.innerText.replace(/\s+/g, ' ')));
  check('lojas da maior falta para a menor: Guarulhos −28, Bangu −25, depois as sem contagem', /^Guarulhos.*−R\$ 28/.test(ls[0]) && /^Bangu.*−R\$ 25/.test(ls[1]) && /sem a contagem/.test(ls[2]) && ls.length === 11, ls);
  check('a loja diz o que falta: Bangu com 1 entrega sem confirmar e 5 dias sem Vendidos', /1 entrega sem confirmar · 5 dias sem Vendidos/.test(ls[1]), ls[1]);
  check('Maglia não aparece', !/Maglia/i.test(await tx(p)));
  // Tudo o que era tela própria continua, em linha que abre.
  const abre = async k => { await p.click(`[data-e5-dobra="${k}"]`); return tx(p, `[data-e5-dentro="${k}"]`); };
  check('nada aberto ao entrar', (await p.$$('[data-e5-dentro]')).length === 0);
  check('itens que mais saíram e faltaram: Coca R$ 48 e −R$ 43', /R\$ 48/.test(await abre('itens')) && /−R\$ 43/.test(await tx(p, '[data-e5-dentro="itens"]')));
  check('entrou × saiu: Bangu R$ 54 × R$ 72', /Bangu R\$ 54 R\$ 72/.test(await abre('cruz')));
  check('faltou × sobrou: Bangu −R$ 25, Guarulhos −R$ 28', /Bangu .*−R\$ 25/.test(await abre('div')) && /Guarulhos .*−R\$ 28/.test(await tx(p, '[data-e5-dentro="div"]')));
  check('perdas: Bangu R$ 9 em 2 avarias, sem acusar nada', /Bangu R\$ 9 · 2/.test(await abre('perdas')) && !/confira/.test(await tx(p, '[data-e5-dobra="perdas"]')));
  const ct = await abre('cont');
  check('dia das contagens: Bangu ✓ seg 30/11 e 07/12; Guarulhos ⚠ ter', /Bangu.*✓ seg 30\/11.*✓ seg 07\/12/.test(ct) && /Guarulhos.*⚠ ter 01\/12/.test(ct), ct.slice(0, 500));
  const tb = await abre('tab');
  check('conta completa em tabela: as colunas de sempre e as movimentações', /Itens calc\./.test(tb) && /Não contados/.test(tb) && /Movimentações da semana/.test(tb) && /Bangu 1 1 1 2 0/.test(tb), tb.slice(0, 500));
  check('com tudo aberto, 360 px não rola pro lado', await cabe(p));
  await p.click('[data-e5-dobra="tab"]'); check('tocar de novo fecha', !(await p.$('[data-e5-dentro="tab"]')));
  // Loja
  await p.click('.e5-l[data-sem-loja="bangu"]');
  await p.waitForFunction(() => /Abriu na contagem de 30\/11/.test(document.getElementById('estoque-painel').innerText), null, { timeout: 8000 });
  check('tocar na loja abre o item por item dela', /coca cola LT 350ml/.test(await tx(p)) && !(await p.$('.e5-falta')));
  await p.click('[data-e5-parte="semana"]'); check('tocar em Semana volta para todas as lojas', !!(await p.$('.e5-falta')));
  // Relatório
  await p.click('[data-est-vista="rel"]');
  await p.waitForFunction(() => /Divergência: −R\$ 53/.test(document.getElementById('estoque-painel').innerText), null, { timeout: 15000 });
  check('relatório abre na semana passada, só o do estoque (Fichas e Preços estão na parte deles)', /Semana de 30\/11 a 06\/12/.test(await tx(p, '.rel-periodo')) && !(await p.$('.rel-qual')) && !!(await p.$('.rel-botoes')));
  check('a explicação fica a um toque (ⓘ), fechada', await p.evaluate(() => { const d = document.querySelector('.e5-como'); return !!d && !d.open && /O estoque fecha por semana/.test(d.textContent); }));
  await p.click('.e5-bt[data-est-vista="semana"]'); check('Voltar para a semana', !!(await p.$('.e5-falta')));
  // Notas
  check('selo de Notas = entregas sem confirmar desta semana e da passada (7)', /7$/.test(partes[2]), partes[2]);
  await p.click('[data-e5-parte="notas"]');
  const en = await tx(p, '.e5-ent'), el = await tx(p, '.e5-lista');
  check('Notas: 7 sem confirmar, R$ 1.250; Guarulhos (R$ 900) antes de Bangu; 30 antigas ditas à parte', /confirmar 7 R\$ 1\.250/.test(en) && /^ ?Guarulhos .* 2 R\$ 900 Bangu .*07\/12: 4 · semana de 30\/11: 1 5 R\$ 350/.test(el) && /mais 30 de semanas anteriores/.test(await tx(p)), [en, el]);
  const subs = await p.$$eval('.e5-sub button', b => b.map(x => x.innerText.trim()));
  check('Notas tem Sem confirmar, Peso da nota, Preço da nota e Preço no mês', subs.join('|') === 'Sem confirmar|Peso da nota|Preço da nota|Preço no mês', subs);
  await p.click('[data-est-vista="peso"]'); check('Peso da nota abre a tela de sempre', !!(await p.$('.est-peso')));
  await p.click('[data-est-vista="preconota"]'); check('Preço da nota abre a tela de sempre', !!(await p.$('.est-preconota')));
  await p.click('[data-est-vista="precos"]'); check('Preço no mês abre o relatório de preços, sem escolher o tipo de novo', !!(await p.$('.rel-periodo')) && !(await p.$('.rel-qual')));
  await p.click('[data-e5-parte="cad"]'); await p.click('[data-e5-parte="notas"]'); check('voltar a Notas lembra a última sub-opção', !!(await p.$('.e5-sub .on[data-est-vista="precos"]')));
  // Fichas e Cadastro
  await p.click('[data-e5-parte="fichas"]'); check('Fichas abre em Ficha × real', !!(await p.$('.est-fichareal')));
  await p.click('[data-est-vista="relfichas"]');
  await p.waitForFunction(() => /Vendidos com ficha: 92% \(45 de 49\)/.test(document.getElementById('estoque-painel').innerText), null, { timeout: 15000 });
  check('O que falta nas fichas: 92% com ficha (45 de 49), igual ao relatório antigo', true);
  await p.click('[data-e5-parte="cad"]'); check('Cadastro: Conversões com a Maionese a confirmar', /Maionese Balde/.test(await tx(p)));
  await p.click('[data-est-vista="nomes"]'); check('Cadastro: Nomes', /Ligados/.test(await tx(p)));
  await p.click('[data-e5-parte="minimo"]'); check('Mínimo abre a tela de sempre', !!(await p.$('.est-minimo')));
  await p.evaluate(() => { window.gnEstoque.ver(document.getElementById('estoque-painel'), 'minimo'); }); check('o aviso do Atenção continua abrindo no Mínimo', !!(await p.$('.est-minimo')) && /Mínimo/.test(await tx(p, '.e5-menu .on')));
  // Semana em andamento
  await p.click('[data-e5-parte="semana"]'); await p.click('[data-sem-nav="7"]');
  await p.waitForFunction(() => /semana em andamento/.test((document.querySelector('.e5-nav') || {}).innerText || '') && document.querySelector('.e5-falta'), null, { timeout: 15000 });
  check('semana em andamento: "—" e quando a falta sai (14/12), sem botão para o futuro', /rede — A falta sai com a contagem de 14\/12/.test(await tx(p, '.e5-falta')) && await p.evaluate(() => document.querySelector('[data-sem-nav="7"]').disabled), await tx(p, '.e5-falta'));
  // Venda por produto em Vendidos
  check('Venda por produto não é tela do Estoque: só um botão que abre a pesquisa (e2e_estoque_botao_venda.js)', !(await p.$('.est-vendaprod')) && (await p.$$('[data-est-vista="vendaprod"]')).length === 1);
  await p.evaluate(() => { _vendGerLoaded = true; _vendGerData = { erro: true }; _setDashTab('vendidos'); });
  await p.click('#vend-prod-abre'); await p.waitForFunction(() => /Escolha um/.test(document.body.innerText), null, { timeout: 8000 });
  check('e abre em Operação › Vendidos, guardando a escolha quando a aba redesenha', await p.evaluate(() => { const n = _vendProdNode; renderDashboard(); return new Promise(r => setTimeout(() => r(n === _vendProdNode && n.isConnected), 80)); }));
  check('nenhum erro de JavaScript', a.erros.length === 0, a.erros);
  // Jeito antigo
  await p.evaluate(() => { localStorage.setItem('gn_est_menu', 'antigo'); _setDashTab('estoque'); });
  await p.waitForSelector('#estoque-painel'); await p.evaluate(() => window.gnEstoque.ver(document.getElementById('estoque-painel'), 'painel'));
  check("gn_est_menu = 'antigo': os 12 botões e o 📊 Painel de sempre", (await p.$$('[data-est-vista]')).length === 12 && !(await p.$('.e5-menu')) && !!(await p.$('.pn-kpis')));
  await a.ctx.close();

  // Avaria que não pode ser: 700 no lugar de 7 (26/12/2026, Bangu).
  ABSURDA = true;
  const b = await abrir(320);
  check('avaria absurda é apontada com a loja, sem abrir nada', /R\$ 2\.100 · confira Bangu/.test(await tx(b.page, '[data-e5-dobra="perdas"]')), await tx(b.page, '[data-e5-dobra="perdas"]'));
  check('320 px não rola pro lado', await cabe(b.page));
  await b.ctx.close(); ABSURDA = false;

  const d = await abrir(390, true);
  check('tema escuro: desenha, cabe e sem erro', d.erros.length === 0 && await cabe(d.page), d.erros);
  await d.ctx.close();
  const c = await abrir(1366);
  check('computador: lojas de um lado e as linhas que abrem do outro', await c.page.evaluate(() => { const x = document.querySelectorAll('.e5-cols > div'); return x.length === 2 && x[1].getBoundingClientRect().left > x[0].getBoundingClientRect().right; }) && c.erros.length === 0, c.erros);
  await c.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
