// Estoque › 🧮 Semana › loja: 🖨 Relatório desta loja (10/12/2026 — "precisava da quantidade em
// estoque dos petiscos"). Completo (a tabela da tela) ou só o saldo; filtro por grupo do catálogo.
// Saldo = CONTADO com a semana fechada; TEÓRICO até ontem com a semana aberta. Item que nenhuma
// ficha baixa não ganha saldo teórico (seria contagem + entradas sem venda): sai à parte com a
// contagem. Item que o motor não calcula sai à parte com o motivo. Só leitura.
// Mesmos dados de exemplo do e2e_estoque_fechamento + grupos e um petisco sem ficha.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 900))); c ? ok++ : falhou++; };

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

// Grupos do catálogo e um petisco (amendoim, kg) que a loja conta e nenhuma ficha baixa.
const GRUPO = { 'u-coca': 'BEBIDAS', 'u-arroz': 'MERCEARIA', 'u-limao': 'HORTIFRUTI', 'u-maio': 'MERCEARIA', 'u-cebola': 'HORTIFRUTI', 'u-det': 'UTILIDADES', 'u-coca-sp': 'BEBIDAS' };
CAT.forEach(c => { c.grupo = GRUPO[c.id]; });
CAT.push({ id: 'u-amend', item_id: 500, origem_item_id: null, produto: 'Amendoim 1 kg', und: 'KG', und_por_caixa: null, regiao: 'RJ', custo: 20, ativo: true, grupo: 'PETISCOS' });
CONV.push({ item_id: 500, base: 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'auto' });
CONT.push({ loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-amend', atual: 6 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-amend', atual: 5 });

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const banco = { aj: [], fech: [], rpcs: [] };
  const ctx = await browser.newContext({ viewport: { width: 380, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-08T10:00:00');
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), u = decodeURIComponent(q.url()), j = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    const eq = (campo) => (u.match(new RegExp(campo + '=eq\\.([^&]+)')) || [])[1];
    // Leitura das notas do Lojas › Entradas (compra por fora, GET) — não é ajuste nem fechamento.
    if (/\/rpc\/gn_estoque_entradas_lojas/.test(u)) return j([]);
    if (/\/rpc\/gn_estoque_/.test(u)) {
      const b = JSON.parse(q.postData() || '{}'); banco.rpcs.push({ nome: u.split('/rpc/')[1], b });
      if (b.p_senha !== 'certa') return j({ message: 'Nome ou senha inválidos, ou sem permissão (só mestre).' }, 400);
      if (/ajuste_registrar/.test(u)) {
        if (banco.fech.some(f => f.loja_slug === b.p_loja && f.semana_ini === b.p_semana)) return j({ message: 'Semana já fechada: não aceita ajuste.' }, 400);
        const row = { id: banco.aj.length + 1, loja_slug: b.p_loja, semana_ini: b.p_semana, item_id: b.p_item, qtd: b.p_qtd, motivo: b.p_motivo, autorizado_por: 'Tiago', criado_em: '2026-12-08T13:05:00+00:00' };
        banco.aj.push(row); return j(row);
      }
      if (/fechar/.test(u)) {
        if (banco.fech.some(f => f.loja_slug === b.p_loja && f.semana_ini === b.p_semana)) return j({ message: 'Essa semana já foi fechada.' }, 400);
        const row = { id: banco.fech.length + 1, loja_slug: b.p_loja, semana_ini: b.p_semana, contagem_abre: b.p_abre, contagem_fecha: b.p_fecha, fechado_em: '2026-12-08T13:10:00+00:00', fechado_por: 'Tiago', resumo: b.p_resumo, itens: b.p_itens, pendencias: b.p_pendencias, versao: 'E1' };
        banco.fech.push(JSON.parse(JSON.stringify(row))); return j(row);
      }
    }
    if (/offset=([1-9])/.test(u)) return j([]);
    if (/gn_estoque_ajustes/.test(u)) return j(banco.aj.filter(x => x.semana_ini === eq('semana_ini')));
    if (/gn_estoque_fechamentos/.test(u)) return j(banco.fech.filter(x => x.semana_ini === eq('semana_ini')));
    if (/gn_contagens_resumo/.test(u)) { const s = eq('loja_slug'); return j(RESUMO.filter(x => !s || x.loja_slug === s)); }
    if (/gn_contagens_pedido/.test(u)) { const s = eq('loja_slug'), ds = ((u.match(/data_contagem=in\.\(([^)]+)\)/) || [])[1] || '').split(','); return j(CONT.filter(x => x.loja_slug === s && ds.includes(x.data_contagem))); }
    if (/gn_estoque_conversao/.test(u)) return j(CONV);
    if (/gn_catalogo/.test(u)) return j(CAT);
    if (/gn_fichas_tecnicas/.test(u)) return j(FICHAS);
    if (/gn_fichas_vinculos/.test(u)) return j(VINC);
    if (/gn_vendidos_itens/.test(u)) return j(CAD);
    if (/gn_vendidos_diario/.test(u)) return j(VEND);
    if (/gn_lojas\?/.test(u)) return j(LOJAS_ROWS);
    if (/gn_recebimentos/.test(u)) { const s = eq('gn_provisoes.loja_slug'); /* chegou_em: busca das confirmadas depois que chegaram antes da contagem — nenhum recebimento daqui tem */ return j(/chegou_em=/.test(u) ? REC.filter(x => x.chegou_em && x.gn_provisoes.loja_slug === s) : REC.filter(x => x.gn_provisoes.loja_slug === s)); }
    if (/gn_provisoes/.test(u)) { const s = eq('loja_slug'); return j(PROV.filter(x => x.loja_slug === s)); }
    return j([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  if (!(await page.evaluate(() => typeof gnEstoque.montarRelLoja === 'function'))) {
    console.log('FALHOU: o relatório da loja na 🧮 Semana não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  await page.evaluate(() => {
    window.__wpp = []; window.__pdf = [];
    window.open = u => { window.__wpp.push(decodeURIComponent(String(u).split('text=')[1] || '')); };
    window.gnRelatorioPDF = o => window.__pdf.push(o);
    window.gnRelatorioPDFCompartilhar = o => window.__pdf.push(Object.assign({ compartilhar: true }, o));
    session = { id: 1, nome: 'Renata', cargo: 'supervisor', loja: 'GERAL', permissoes: {} };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _setDashTab('estoque');
  });
  const espera = (re) => page.waitForFunction((s) => { const n = document.getElementById('estoque-painel'); return n && new RegExp(s).test(n.innerText.replace(/\s+/g, ' ')); }, re.source, { timeout: 15000 });
  await espera(/Semana de 07\/12/);
  await page.click('[data-est-vista="semana"]');
  await espera(/Itens calc/);
  await page.click('[data-sem-loja="bangu"]');
  await page.waitForSelector('.est-rel-loja', { timeout: 15000 });
  const acao = (ac) => page.evaluate((ac) => { document.querySelector('[data-semrel-acao="' + ac + '"]').click(); return ac === 'wpp' ? window.__wpp.pop() : window.__pdf.pop(); }, ac);
  const caixa = await page.evaluate(() => { const b = document.querySelector('.est-rel-loja'); return { txt: b.innerText.replace(/\s+/g, ' '), grupos: [...b.querySelectorAll('.semrel-grupo option')].map(o => o.value), dir: b.getBoundingClientRect().right, larg: window.innerWidth, ativo: (b.querySelector('[data-semrel-modo="saldo"]').getAttribute('style') || '') }; });
  check('caixa "🖨 Relatório desta loja" aparece na loja, com saldo/completo e WhatsApp/PDF', /Relatório desta loja/.test(caixa.txt) && /Só saldo em estoque/.test(caixa.txt) && /Completo/.test(caixa.txt) && /WhatsApp/.test(caixa.txt) && /PDF no Whats/.test(caixa.txt), caixa.txt);
  check('categorias do filtro (grupo do catálogo) = os dos itens que a loja conta (cebola não contada e detergente sem controle fora)', JSON.stringify(caixa.grupos) === JSON.stringify(['', 'BEBIDAS', 'HORTIFRUTI', 'MERCEARIA', 'PETISCOS']), caixa.grupos);
  check('semana aberta avisa que o saldo é teórico até ontem (07/12)', /saldo = teórico até 07\/12/.test(caixa.txt), caixa.txt);
  check('cabe na tela do celular', caixa.dir <= caixa.larg + 1, caixa);

  // Semana aberta (07/12), saldo, todos os grupos.
  let w = await acao('wpp');
  check('saldo aberto: título, semana e "teórico até 07/12"', /Saldo em estoque — Bangu\*/.test(w) && /Semana de 07\/12 a 13\/12 · teórico até 07\/12 \(semana aberta\)/.test(w), w);
  check('saldo aberto agrupa pelo grupo do catálogo, em ordem', w.indexOf('*BEBIDAS*') > 0 && w.indexOf('*BEBIDAS*') < w.indexOf('*HORTIFRUTI*') && w.indexOf('*HORTIFRUTI*') < w.indexOf('*MERCEARIA*'), w);
  const M = await page.evaluate(async () => { const s = await gnEstoque.carregarSemana('2026-12-07'); const b = s.lojas.find(x => x.loja.lojaSlug === 'bangu'); const it = id => b.res.itens.find(x => x.item_id === id); return { coca: it(37), arroz: it(179), amend: it(500), maio: it(270) }; });
  const f1 = v => (Math.abs(v) < 0.05 ? '0' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  check('saldo = o teórico do motor (Coca e arroz)', w.includes('• coca cola LT 350ml cx c/ 12: ' + f1(M.coca.teo) + ' un') && w.includes('• Arroz Branco Tipo 1 fardo: ' + f1(M.arroz.teo) + ' kg'), { w, coca: M.coca.teo, arroz: M.arroz.teo });
  check('teórico negativo é marcado', M.coca.teo < 0 ? /coca cola[^\n]*⚠ negativo/.test(w) : true, M.coca.teo);
  check('petisco sem ficha NÃO ganha saldo teórico: sai à parte com a contagem de 07/12 (5 kg)', !/• Amendoim 1 kg: 5,0 kg\n/.test(w.split('Sem baixa')[0]) && /Sem baixa pelas fichas \(1\)[\s\S]*Amendoim 1 kg: contado 5,0 kg em 07\/12/.test(w), w);
  check('maionese (conversão a confirmar) sai em "sem saldo calculado" sem número inventado (não "0 kg"), com o motivo', /Sem saldo calculado \(1\)[\s\S]*Maionese Balde: sem número — conversão a confirmar/.test(w), w);
  check('cebola (não contada) e detergente (sem controle) ficam fora', !/Cebola|Detergente/.test(w), w);

  // Filtro: PETISCOS.
  await page.selectOption('.semrel-grupo', 'PETISCOS');
  w = await acao('wpp');
  check('filtro PETISCOS: só o amendoim, título com o grupo', /Saldo em estoque — Bangu · PETISCOS/.test(w) && /Amendoim/.test(w) && !/coca|Arroz|Limão|Maionese/i.test(w), w);
  const sel = await page.evaluate(() => document.querySelector('.semrel-grupo').value);
  check('o filtro fica escolhido depois de redesenhar', sel === 'PETISCOS', sel);
  await page.selectOption('.semrel-grupo', '');

  // Completo + PDF.
  await page.click('[data-semrel-modo="completo"]');
  let p = await acao('pdf');
  check('completo em PDF: título, semana, colunas da tela (sem Contado com a semana aberta)', /Estoque da semana — Bangu/.test(p.tituloDoc) && /07\/12 a 13\/12/.test(p.tituloDoc) && /<th>Inicial<\/th><th>Entradas<\/th><th>Transf\.<\/th><th>Avarias<\/th><th>Consumo<\/th><th>Teórico<\/th><th>Unid\.<\/th>/.test(p.html) && !/Contado/.test(p.html), p.html.slice(0, 600));
  check('PDF traz os KPIs (itens com saldo, sem baixa, sem cálculo)', p.kpis.length >= 3 && p.kpis[0].label === 'Itens com saldo' && p.kpis[1].valor === '1' && p.kpis[2].valor === '1', p.kpis);
  w = await acao('wpp');
  check('completo no WhatsApp: inicial, entradas, consumo e teórico por item', /• Arroz Branco Tipo 1 fardo \(kg\): inicial 45,0 · entradas 0 · consumo [\d,]+ · teórico [\d,]+/.test(w), w);
  p = await acao('pdfwpp');
  check('PDF no Whats usa o compartilhar', p && p.compartilhar === true, p && Object.keys(p));

  // Semana fechada (30/11): saldo = contado na de 07/12.
  await page.click('[data-sem-volta]');
  await page.click('[data-sem-nav="-7"]');
  await espera(/Semana de 30\/11/); await espera(/Itens calc/);
  await page.click('[data-sem-loja="bangu"]');
  await page.waitForSelector('.est-rel-loja', { timeout: 15000 });
  await page.click('[data-semrel-modo="saldo"]');
  w = await acao('wpp');
  check('semana fechada: saldo = contado na contagem de 07/12 (Coca 110, arroz 45, amendoim 5 — sem "sem baixa")', /contado na contagem de 07\/12/.test(w) && /coca cola LT 350ml cx c\/ 12: 110,0 un/.test(w) && /Arroz Branco Tipo 1 fardo: 45,0 kg/.test(w) && /Amendoim 1 kg: 5,0 kg/.test(w) && !/Sem baixa/.test(w), w);
  await page.click('[data-semrel-modo="completo"]');
  p = await acao('pdf');
  check('completo da semana fechada traz Contado e Dif.', /<th>Contado<\/th><th>Dif\.<\/th>/.test(p.html), p.html.slice(0, 500));
  const leitura = banco.rpcs.length === 0;
  check('só leitura: nenhum rpc de ajuste/fechamento chamado', leitura, banco.rpcs);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
