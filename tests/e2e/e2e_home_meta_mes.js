// 🎯 Meta do mês na Home da loja (24/12/2026): "acrescentar a proporção referente à meta que a gente
// já tem no Painel (…) e colocar proporcional como é que está o andamento, por loja também certinho".
// Mesma meta (gn_metas_lojas) e mesmo ritmo do Painel: a parte que os mesmos dias venderam no mês passado.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + String(JSON.stringify(x)).slice(0, 500)); };
// Novembro: 1.000 por dia (30 mil), 2.000 no dia 1. Dezembro: `v` por dia até `ate`.
const linhas = (ate, v) => { const r = [];
  for (let d = 1; d <= 30; d++) r.push({ data_operacao: '2026-11-' + String(d).padStart(2, '0'), venda_salao: d === 1 ? 1500 : 800, venda_delivery: d === 1 ? 500 : 200 });
  for (let d = 1; d <= ate; d++) r.push({ data_operacao: '2026-12-' + String(d).padStart(2, '0'), venda_salao: v, venda_delivery: 0 });
  return r; };

(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await b.newContext({ viewport: { width: 320, height: 800 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-24T09:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e.message || e)));
  await p.goto('file://' + HOME);
  try { await CAMINHOS.esperarApp(p, ['LOJAS_LISTA', 'masterLoja'], ['_renderVendaMesHome', '_metaMesLoja', '_dashRitmo']); }
  catch (e) { console.log('FALHOU: a Home não carregou (ou falta o código novo)\n\n0 OK, 1 falhou'); process.exit(1); }
  await p.evaluate(() => { document.getElementById('home-screen').style.display = 'block'; });
  const tela = (loja, vendas, metas, fechadas) => p.evaluate(async ({ loja, vendas, metas, fechadas }) => {
    const orig = window.gnFetchJson, urls = []; window.GN_LOJAS_FECHADAS_BANCO = fechadas || [];
    window.gnFetchJson = async (u, h, c, fb) => { urls.push(u); return /gn_metas_lojas/.test(u) ? (metas === 'erro' ? fb : metas) : /checklist_diario/.test(u) ? vendas : []; };
    masterLoja = null;
    try { await _renderVendaMesHome(true, { loja, cargo: 'gerente' }, false); } finally { window.gnFetchJson = orig; }
    const el = document.getElementById('venda-mes-home-card'), m = el.querySelector('.meta-mes'), fim = el.querySelector('.mm-fim'), t = x => x ? x.textContent.replace(/\s+/g, ' ').trim() : '';
    return { card: t(el), meta: t(m), fim: t(fim), barra: m && m.querySelector('.mm-barra') ? m.querySelector('.mm-barra').getAttribute('style') : '', marca: !!el.querySelector('.mm-marca'), primeiro: !!m && el.firstElementChild === m, url: urls.find(u => /gn_metas_lojas/.test(u)) || '' };
  }, { loja, vendas, metas, fechadas });
  const FECH = [{ data: '2026-12-25', loja_slug: '*' }];

  // 23 dias de 1.000 = 23.000; ritmo = 24.000 / 31.000 = 77,4%; meta 31.000 → esperado 24.000.
  let e = await tela('SÃO GONÇALO', linhas(23, 1000), [{ meta_mensal: 31000 }], FECH);
  check('meta do mês aparece em cima do comparativo, com o valor cadastrado', e.primeiro && /Meta do mês ?R\$ 31\.000,00/.test(e.meta) && /Venda do mês vs mês anterior/.test(e.card), e.meta);
  check('busca só a meta desta loja, pela chave do Painel', /loja=eq\.S%C3%83O%20GON%C3%87ALO/.test(e.url), e.url);
  check('andamento: 74,2% da meta, até 23/12', /74,2% ?da meta de dezembro · até 23\/12/.test(e.meta), e.meta);
  check('proporcional: deveria estar em 77,4% (R$ 24.000), atrasada em R$ 1.000', /Deveria estar em \(77,4%\) ?R\$ 24\.000,00/.test(e.meta) && /Atrasada em ?R\$ 1\.000,00/.test(e.meta) && e.marca, e.meta);
  check('até 10% abaixo do ritmo = amarelo', /#f59e0b/.test(e.barra), e.barra);
  check('quanto falta por dia, sem contar 25/12 fechado (8.000 em 7 dias)', /Faltam R\$ 8\.000,00: precisa vender R\$ 1\.142,86 por dia nos 7 dias que restam/.test(e.fim) && /25\/12 fechada/.test(e.fim), e.fim);
  check('projeção no ritmo do mês passado: 29,7 mil (96%)', /fecha perto de ?R\$ 29,7 mil \(96%\)/.test(e.meta), e.meta);
  // o ritmo é o MESMO do Painel (_dashRitmo) com os mesmos dados
  const igual = await p.evaluate(() => { const r0 = _dashRangeOf; _dashRangeOf = () => ({ isCurrent: true, dates: [] }); _dashFatPrevParcial = true; _dashFatPrev = { BANGU: 24000 }; _dashFatPrevCheio = { BANGU: 31000 }; const x = _dashRitmoDe('BANGU'); _dashRangeOf = r0; return x; });
  check('o ritmo é a mesma conta do Painel', Math.abs(igual - 24 / 31) < 1e-9, igual);
  check('cabe em 320 px', await p.evaluate(() => { const m = document.querySelector('.meta-mes'); return !m || m.scrollWidth <= m.clientWidth + 1; }));

  e = await tela('SÃO GONÇALO', linhas(23, 800), [{ meta_mensal: 31000 }]);
  check('mais de 10% abaixo do ritmo = vermelho; sem dia fechado, conta 8 dias', /#dc2626/.test(e.barra) && /nos 8 dias/.test(e.fim) && !/fechada/.test(e.fim), e.fim);
  e = await tela('SÃO GONÇALO', linhas(23, 1100), [{ meta_mensal: 31000 }]);
  check('acima do ritmo = verde, "Adiantada em R$ 1.300"', /#16a34a/.test(e.barra) && /Adiantada em ?R\$ 1\.300,00/.test(e.meta), e.meta);
  e = await tela('SÃO GONÇALO', linhas(23, 2000), [{ meta_mensal: 31000 }]);
  check('meta batida: diz quanto passou e não cobra por dia', /Meta batida: R\$ 15\.000,00 acima/.test(e.fim) && !/por dia/.test(e.meta), e.fim);

  // De manhã, ontem ainda sem venda: compara 22 dias com 22 (ritmo 23/31), não 22 com 23.
  e = await tela('SÃO GONÇALO', linhas(22, 1000).concat([{ data_operacao: '2026-12-24', venda_salao: 0, venda_delivery: 0 }]), [{ meta_mensal: 31000 }]);
  check('ontem sem lançar: conta até 22/12 dos dois lados', /até 22\/12/.test(e.meta) && /Deveria estar em \(74,2%\)/.test(e.meta), e.meta);
  // Loja sem mês passado: dias corridos, e o texto diz.
  e = await tela('SÃO GONÇALO', linhas(23, 1000).filter(r => r.data_operacao > '2026-11-20'), [{ meta_mensal: 31000 }]);
  check('sem mês passado suficiente: dias corridos (23/31), dito na tela', /Deveria estar em \(74,2%\)/.test(e.meta) && /dias corridos/.test(e.meta), e.meta);
  e = await tela('SÃO GONÇALO', linhas(0, 0), [{ meta_mensal: 31000 }]);
  check('mês sem venda lançada: mostra a meta, sem inventar porcentagem', /Meta do mês/.test(e.meta) && /Ainda não há venda/.test(e.meta) && !/%/.test(e.meta), e.meta);

  for (const [n, m] of [['sem meta cadastrada', []], ['meta zero', [{ meta_mensal: 0 }]], ['falha ao ler a meta', 'erro']]) {
    e = await tela('SÃO GONÇALO', linhas(23, 1000), m);
    check(n + ': o quadro não aparece e o comparativo continua', !e.meta && /Venda do mês vs mês anterior/.test(e.card), e.card);
  }
  e = await tela('MAGLIA', linhas(23, 1000), [{ meta_mensal: 31000 }]);
  check('Maglia fora, como o card já era', e.card === '');
  check('nenhum erro de JS', !erros.length, erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
