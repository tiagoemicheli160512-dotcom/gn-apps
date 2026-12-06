// Estoque inteligente — Etapa E/F: R$ + fechamento congelado + ajuste autorizado (03/12/2026).
// Cobra:
//   · R$ pelo custo do catálogo da REGIÃO da loja (o mesmo das fichas), por unidade-base:
//     custo da embalagem ÷ quanto ela vale (Coca RJ R$ 36/cx de 12 = R$ 3/lata; SP R$ 48 = R$ 4);
//   · utilidade (sem controle) fora do R$ — nos dados reais, saquinho contado × caixa de 3 mil
//     dava R$ 1 milhão de "estoque" em Bangu;
//   · item sem custo ou com conversão a confirmar fica FORA da soma, contado à parte (não vira 0);
//   · ajuste autorizado: só com nome+senha do mestre (o banco confere), entra no teórico como
//     coluna à parte com o motivo; não mexe na contagem;
//   · fechar a semana grava a foto; reaberta, mostra a foto (🔒, quem, quando) e não recalcula —
//     mudar a contagem depois NÃO muda a semana fechada; sem formulários na semana fechada;
//   · quem não é mestre não vê ajuste nem fechamento.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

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

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const banco = { aj: [], fech: [], rpcs: [] };
  const abrir = async (mestre, painel) => {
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
    page.on('dialog', d => d.accept());
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    if (!(await page.evaluate(() => typeof gnEstoque.fotoSemana === 'function'))) return { ctx, page, erros, velho: true };
    await page.evaluate((mestre) => {
      session = { id: 1, nome: mestre ? 'Tiago' : 'Renata', cargo: mestre ? 'mestre' : 'supervisor', loja: 'GERAL', permissoes: { master: mestre } };
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _setDashTab('estoque');
    }, mestre);
    await page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return n && /Semana de 07\/12/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
    if (!painel) {
      await page.click('[data-est-vista="semana"]');
      await page.waitForFunction(() => /Itens calc/.test(document.getElementById('estoque-painel').innerText), null, { timeout: 15000 });
    }
    await page.click('[data-sem-nav="-7"]');
    await page.waitForFunction((p) => { const n = document.getElementById('estoque-painel'); return /Semana de 30\/11/.test(n.innerText) && new RegExp(p ? 'Movimentações da semana' : 'Itens calc').test(n.innerText); }, !!painel, { timeout: 15000 });
    return { ctx, page, erros };
  };
  const tx = (p) => p.evaluate(() => document.getElementById('estoque-painel').innerText.replace(/\s+/g, ' '));
  const espera = (p, re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById('estoque-painel').innerText.replace(/\s+/g, ' ')), re.source, { timeout: 15000 });

  const a = await abrir(true);
  if (a.velho) { console.log('FALHOU: sem R$/fechamento neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }

  // 1. R$ no motor.
  const M = await a.page.evaluate(async () => {
    const s = await gnEstoque.carregarSemana('2026-11-30');
    const b = s.lojas.find(x => x.loja.lojaSlug === 'bangu'), g = s.lojas.find(x => x.loja.lojaSlug === 'guarulhos');
    const it = (L, id) => L.res.itens.find(x => x.item_id === id);
    return { R: b.res.resumo, coca: it(b, 37), arroz: it(b, 179), maio: it(b, 270), gCoca: it(g, 37), gR: g.res.resumo };
  });
  const R = M.R;
  check('custo por unidade-base pelo catálogo do Rio: Coca R$ 36/cx de 12 = R$ 3/lata; arroz R$ 100/25 kg = R$ 4/kg', M.coca.custo === 3 && M.arroz.custo === 4, { coca: M.coca.custo, arroz: M.arroz.custo });
  check('Coca em R$: inicial 300, entradas 72, consumo 36, diferença −15', M.coca.v.ini === 300 && M.coca.v.ent === 72 && M.coca.v.cons === 36 && M.coca.v.dif === -15, M.coca.v);
  check('estoque inicial R$ 540 (Coca 300 + arroz 200 + limão 40) — utilidade (detergente, sem controle) fica FORA do R$: a conversão dela não foi conferida', Math.abs(R.vEstoqueA - 540) < 1e-6, R);
  check('estoque final R$ 542 (330 + 180 + 32) e faltas R$ −25 (Coca −15, arroz −8, limão −2), sobras 0', Math.abs(R.vEstoqueF - 542) < 1e-6 && Math.abs(R.vFalta + 25) < 1e-6 && R.vSobra === 0, R);
  check('maionese (conversão a confirmar) sem custo: fica FORA da soma, contada à parte (1 item)', M.maio.custo == null && M.maio.v == null && R.semCustoEstoque === 1, { maio: M.maio.custo, n: R.semCustoEstoque });
  check('Guarulhos (SP) usa o preço de SP: R$ 48/cx = R$ 4/lata → 50 latas = R$ 200', M.gCoca && M.gCoca.custo === 4 && Math.abs(M.gR.vEstoqueA - 200) < 1e-6, { custo: M.gCoca && M.gCoca.custo, v: M.gR.vEstoqueA });

  // 2. Tela: colunas em R$ e total da rede.
  let t = await tx(a.page);
  check('resumo das lojas com "Estoque R$" e "Dif. R$": Bangu R$ 542 e −R$ 25; linha Rede', /Estoque R\$ Dif\. R\$/.test(t) && /Bangu .*R\$ 542 −R\$ 25/.test(t) && /Rede R\$ \d/.test(t), t.slice(0, 1200));
  await a.page.click('[data-sem-loja="bangu"]');
  t = await tx(a.page);
  check('detalhe com os R$ da semana (inicial 540, final 542, faltas −25) e a Dif. R$ por item (Coca −R$ 15)', /Estoque inicial R\$ 540/.test(t) && /Estoque final R\$ 542/.test(t) && /Faltas −R\$ 25/.test(t) && /110,0 -5,0 −R\$ 15/.test(t), t.slice(0, 1500));
  check('mestre vê "± Ajuste autorizado" e "🔒 Fechar a semana de Bangu", com o aviso dos dias sem Vendidos', /± Ajuste autorizado/.test(t) && /Fechar a semana de Bangu/.test(t) && /Atenção: sem Vendidos em 02\/12/.test(t), t.slice(-1500));

  // 3. Ajuste: senha errada não grava; certa grava e entra no teórico.
  await a.page.selectOption('.est-aj .aj-item', '37');
  await a.page.fill('.est-aj .aj-qtd', '−5'); await a.page.fill('.est-aj .aj-motivo', '5 latas estouradas, sem avaria lançada');
  await a.page.fill('.est-aj .est-senha-aut', 'errada'); await a.page.click('[data-aj-salvar]');
  await a.page.waitForFunction(() => !document.querySelector('[data-aj-salvar]').disabled);
  check('senha errada: o banco recusa e nada muda', banco.aj.length === 0 && banco.rpcs.length === 1, banco.rpcs);
  await a.page.fill('.est-aj .est-senha-aut', 'certa'); await a.page.click('[data-aj-salvar]');
  await espera(a.page, /Ajustes autorizados \(1\)/);
  t = await tx(a.page);
  const aj = banco.rpcs[1] && banco.rpcs[1].b;
  check('ajuste enviado com loja, segunda da semana, item, quantidade negativa e motivo', aj && aj.p_loja === 'bangu' && aj.p_semana === '2026-11-30' && aj.p_item === 37 && aj.p_qtd === -5 && aj.p_nome === 'Tiago', aj);
  check('Coca com ajuste −5: teórico 110, diferença 0 — coluna "Ajuste" à parte, contagem intacta (110)', /Ajuste Consumo/.test(t) && /coca cola LT 350ml cx c\/ 12 un 100,0 24,0 \+6,0 −3,0 -5,0 12,0 110,0 110,0 0 /.test(t), t.slice(0, 1500));
  check('ajuste listado com motivo e quem autorizou; faltas caem pra −R$ 10', /“5 latas estouradas, sem avaria lançada” · Tiago/.test(t) && /Faltas −R\$ 10/.test(t), t.slice(-1500));

  // 4. Fechar: grava a foto.
  await a.page.fill('.est-fech .est-senha-aut', 'certa'); await a.page.click('[data-fech-salvar="bangu"]');
  await espera(a.page, /Semana fechada/);
  const F = banco.fech[0];
  check('fechamento gravado: Bangu, 30/11, contagens 30/11 → 07/12, foto com itens, R$ e pendências', F && F.loja_slug === 'bangu' && F.semana_ini === '2026-11-30' && F.contagem_abre === '2026-11-30' && F.contagem_fecha === '2026-12-07' && F.itens.length >= 5 && Math.abs(F.resumo.vFalta + 10) < 0.01 && F.pendencias.faltamDias.length === 5, F && { r: F.resumo, n: F.itens.length });
  t = await tx(a.page);
  check('reaberta: 🔒 "Semana fechada em 08/12 10:10 por Tiago", sem formulário de ajuste nem de fechar', /🔒 Semana fechada em 08\/12 10:10 por Tiago/.test(t) && !(await a.page.$('[data-aj-salvar]')) && !(await a.page.$('[data-fech-salvar]')), t.slice(0, 600));
  check('nenhum erro de JavaScript (mestre)', a.erros.length === 0, a.erros);
  check('no celular (380 px) a página não rola pro lado', await a.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  await a.ctx.close();

  // 5. Depois de fechada, alguém corrige a contagem de Coca (110 → 200): a semana fechada não muda.
  CONT.find(x => x.loja_slug === 'bangu' && x.data_contagem === '2026-12-07' && x.catalogo_id === 'u-coca').atual = 200;
  const b = await abrir(false);
  t = await tx(b.page);
  check('resumo: Bangu com 🔒 e o mesmo −R$ 10 da foto (não recalcula com a contagem nova)', /Bangu 🔒/.test(t) && /Bangu .*−R\$ 10/.test(t), t.slice(0, 1200));
  await b.page.click('[data-sem-loja="bangu"]');
  t = await tx(b.page);
  check('detalhe congelado: Coca ainda 110 contado / diferença 0', /coca cola LT 350ml cx c\/ 12 un 100,0 24,0 \+6,0 −3,0 -5,0 12,0 110,0 110,0 0 /.test(t), t.slice(0, 1500));
  check('quem não é mestre não vê ajuste nem fechamento', !(await b.page.$('[data-aj-salvar]')) && !(await b.page.$('[data-fech-salvar]')));
  const vivo = await b.page.evaluate(async () => { const s = await gnEstoque.carregarSemana('2026-11-30'); return s.lojas.find(x => x.loja.lojaSlug === 'guarulhos').res.congelada; });
  check('as outras lojas da semana seguem calculadas ao vivo (Guarulhos não congelou)', !vivo, vivo);
  check('nenhum erro de JavaScript (supervisor)', b.erros.length === 0, b.erros);
  await b.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
