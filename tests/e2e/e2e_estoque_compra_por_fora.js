// Estoque inteligente — compra por fora (06/12/2026). "O flocão é comprado por fora mesmo. Tem
// que dar entrada manual." → "Faz a opção 2": item marcado em gn_estoque_conversao.entrada_lojas
// tem a entrada pela nota lançada no Lojas › Entradas (rpc gn_estoque_entradas_lojas), não pelo
// Pedido/Entrega.
// Cobra:
//   · a nota do Lojas entra na semana pela DATA DA NOTA (a de 02/12 na semana 30/11; a de 07/12,
//     dia da contagem que fecha, já é da semana nova);
//   · casa pelo nome do produto no catálogo ("CUSCUZ (FLOCÃO)", o que o Lojas grava) e por um
//     nome ligado ao item na tabela de vínculos ("CUSCUZ FLOCÃO" × fator);
//   · item NÃO marcado (Coca, que vem pelo Pedido) ignora a nota do Entradas — senão a entrada
//     dobra (Entrega + NF);
//   · a busca é da loja certa, pela janela da semana;
//   · a tela lista as notas que entraram ("🧾 Compra por fora") e, se a leitura falhar, avisa e
//     o resto da semana calcula.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

const CAT = [
  { id: 'u-coca', item_id: 37, origem_item_id: null, produto: 'coca cola LT 350ml cx c/ 12', und: 'CX', und_por_caixa: 12, regiao: 'RJ', custo: 36, ativo: true },
  { id: 'u-floc', item_id: 181, origem_item_id: null, produto: 'Cuscuz (Flocão)', und: 'KG', und_por_caixa: null, regiao: 'RJ', custo: 8, ativo: true },
];
const CONV = [
  { item_id: 37, base: 'un', por_und_catalogo: 12, por_und_contagem: 1, status: 'auto', entrada_lojas: false },
  { item_id: 181, base: 'kg', por_und_catalogo: 1, por_und_contagem: 1, status: 'confirmado', entrada_lojas: true },
];
const VINC = [{ insumo: 'CUSCUZ FLOCÃO', tipo: 'catalogo', item_id: 181, fator: 1, status: 'confirmado', origens: ['ficha'] }];
const RESUMO = [{ loja_slug: 'bangu', data_contagem: '2026-11-30', itens: 235 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', itens: 230 }];
const CONT = [
  { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-coca', atual: 100 }, { loja_slug: 'bangu', data_contagem: '2026-11-30', catalogo_id: 'u-floc', atual: 2 },
  { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-coca', atual: 124 }, { loja_slug: 'bangu', data_contagem: '2026-12-07', catalogo_id: 'u-floc', atual: 13 },
];
// Coca: 2 cx pela Entrega na quarta 02/12 (24 latas).
const REC = [{ id: 'r1', qtd_recebida: 2, validado_em: '2026-12-02T14:00:00+00:00', chegou_em: null, gn_provisoes: { loja_slug: 'bangu', catalogo_id: 'u-coca' } }];
// Lojas › Entradas da Bangu (o que a rpc devolve, já sem foto).
const ENT = {
  BANGU: [
    { id: '1', insumo: 'CUSCUZ (FLOCÃO)', qtd: 10, fator: null, data_nf: '2026-12-02', nf: '4471' },        // semana 30/11
    { id: '2', insumo: 'CUSCUZ FLOCÃO', qtd: 1, fator: null, data_nf: '2026-12-04', nf: 'S/N' },           // pelo vínculo
    { id: '3', insumo: 'COCA COLA LT 350ML CX C/ 12', qtd: 2, fator: null, data_nf: '2026-12-02', nf: '889' }, // NF da Entrega: não soma
    { id: '4', insumo: 'CUSCUZ (FLOCÃO)', qtd: 3, fator: null, data_nf: '2026-12-07', nf: '4502' },        // dia da contagem que fecha → semana nova
    { id: '5', insumo: 'CUSCUZ (FLOCÃO)', qtd: 50, fator: null, data_nf: '2026-11-27', nf: '4400' },       // semana anterior
  ],
};

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (falharEnt) => {
    const ctx = await browser.newContext({ viewport: { width: 380, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-08T10:00:00');
    const pedidas = [];
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()), j = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
      const eq = (campo) => (u.match(new RegExp(campo + '=eq\\.([^&]+)')) || [])[1];
      const par = (k) => (u.match(new RegExp('[?&]' + k + '=([^&]+)')) || [])[1];
      if (/\/rpc\/gn_estoque_entradas_lojas/.test(u)) {
        pedidas.push({ loja: par('p_loja'), de: par('p_de'), ate: par('p_ate'), metodo: r.request().method() });
        if (falharEnt) return j({ message: 'erro' }, 500);
        return j((ENT[String(par('p_loja')).toUpperCase()] || []).filter(x => x.data_nf >= par('p_de') && x.data_nf <= par('p_ate')));
      }
      if (/offset=([1-9])/.test(u)) return j([]);
      if (/gn_contagens_resumo/.test(u)) return j(RESUMO);
      if (/gn_contagens_pedido/.test(u)) { const s = eq('loja_slug'), ds = ((u.match(/data_contagem=in\.\(([^)]+)\)/) || [])[1] || '').split(','); return j(CONT.filter(x => x.loja_slug === s && ds.includes(x.data_contagem))); }
      if (/gn_estoque_conversao/.test(u)) return j(CONV);
      if (/gn_catalogo_custo_hist/.test(u)) return j([]);
      if (/gn_catalogo/.test(u)) return j(CAT);
      if (/gn_fichas_vinculos/.test(u)) return j(VINC);
      if (/gn_recebimentos/.test(u)) { const s = eq('gn_provisoes.loja_slug'); return j(/chegou_em=/.test(u) ? [] : REC.filter(x => x.gn_provisoes.loja_slug === s)); }
      return j([]);
    });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnEstoque && !!window.gnFichas; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
    return { ctx, page, erros, pedidas };
  };
  const semana = (p, ini) => p.evaluate(async (ini) => {
    const s = await gnEstoque.carregarSemana(ini), b = s.lojas.find(x => x.loja.lojaSlug === 'bangu');
    const it = id => b.res.itens.find(x => x.item_id === id) || {};
    return { floc: it(181), coca: it(37), entLojas: b.res.entLojas, falhou: b.res.entLojasFalhou };
  }, ini);

  const a = await abrir(false);
  const S = await semana(a.page, '2026-11-30');
  check('flocão (compra por fora): a nota de 02/12 (10 kg pelo nome do catálogo) + a de 04/12 (1 kg pelo vínculo) = 11 kg de entrada na semana 30/11', S.floc.ent === 11, S.floc);
  check('…a nota de 07/12 (dia da contagem que fecha) e a de 27/11 (semana anterior) não entram', S.floc.ent !== 14 && S.floc.ent !== 61, S.floc.ent);
  check('…e fecha certo: inicial 2 + 11 − contado 13 = saída real 0', S.floc.real === 0, { real: S.floc.real, ini: S.floc.ini, fim: S.floc.fim });
  check('Coca (vem pelo Pedido, não marcada) NÃO soma a NF do Entradas: só as 24 latas da Entrega', S.coca.ent === 24, S.coca);
  check('a semana lista as 2 notas que entraram (flocão +10 nota 4471 de 02/12, +1 S/N de 04/12)', S.entLojas && S.entLojas.length === 2 && S.entLojas.some(x => x.nf === '4471' && x.qtd === 10 && x.data === '2026-12-02') && S.entLojas.some(x => x.qtd === 1), S.entLojas);
  check('busca por GET da loja certa, na janela da semana (BANGU, 30/11 a 07/12)', a.pedidas.some(x => x.loja === 'BANGU' && x.de === '2026-11-30' && x.ate === '2026-12-07' && x.metodo === 'GET'), a.pedidas);
  const N = await semana(a.page, '2026-12-07');
  check('semana 07/12 (aberta): a nota de 07/12 entra aqui (3 kg)', N.floc.ent === 3, N.floc);

  // Tela (mestre): Semana › 30/11 › Bangu.
  await a.page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _setDashTab('estoque');
  });
  const tx = () => a.page.evaluate(() => document.getElementById('estoque-painel').innerText.replace(/\s+/g, ' '));
  await a.page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return n && /Semana de 07\/12/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
  if (await a.page.$('[data-est-vista="semana"]')) { await a.page.click('[data-est-vista="semana"]'); }
  await a.page.click('[data-sem-nav="-7"]');
  await a.page.waitForFunction(() => /Semana de 30\/11/.test(document.getElementById('estoque-painel').innerText), null, { timeout: 15000 });
  await a.page.click('[data-sem-loja="bangu"]');
  let t = await tx();
  check('detalhe da loja mostra "🧾 Compra por fora — entrada pelo Lojas › Entradas (2)" com a nota 4471 de 02/12', /🧾 Compra por fora — entrada pelo Lojas › Entradas \(2\)/.test(t) && /Cuscuz \(Flocão\) \+10,0 kg — nota 4471 de 02\/12/.test(t), t.slice(-1500));
  check('nenhum erro de JavaScript', a.erros.length === 0, a.erros);
  await a.ctx.close();

  // Leitura do Entradas falhou: o resto calcula, a tela avisa.
  const b = await abrir(true);
  const F = await semana(b.page, '2026-11-30');
  check('Entradas fora do ar: a semana calcula (Coca 24) e o flocão fica sem a entrada, marcado como falha', F.coca.ent === 24 && !F.floc.ent && F.falhou === true, F);
  await b.page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    _setDashTab('estoque');
  });
  await b.page.waitForFunction(() => { const n = document.getElementById('estoque-painel'); return n && /Semana de 07\/12/.test(n.innerText) && !/Calculando/.test(n.innerText); }, null, { timeout: 15000 });
  if (await b.page.$('[data-est-vista="semana"]')) { await b.page.click('[data-est-vista="semana"]'); }
  await b.page.click('[data-sem-nav="-7"]');
  await b.page.waitForFunction(() => /Semana de 30\/11/.test(document.getElementById('estoque-painel').innerText), null, { timeout: 15000 });
  await b.page.click('[data-sem-loja="bangu"]');
  t = await b.page.evaluate(() => document.getElementById('estoque-painel').innerText.replace(/\s+/g, ' '));
  check('…e a tela avisa "Não deu pra ler o Lojas › Entradas"', /Não deu pra ler o Lojas › Entradas/.test(t), t.slice(-1200));
  check('nenhum erro de JavaScript (falha)', b.erros.length === 0, b.erros);
  await b.ctx.close();

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
