// "No app check-list temos a aba Fichas, elas tem que estar atualizadas também." (04/12/2026)
// A aba lia uma cópia antiga (fichas-seed.js + fichasCustom de abril, outra numeração): o
// que era corrigido no Painel › Fichas (ex.: Baião executivo com 150 g de carne de sol) não
// aparecia no Check-list. Cobra:
//   · a aba lê gn_fichas_tecnicas — a mesma tabela que o Painel edita;
//   · mostra a aba da ficha como título (BAIÃO EXECUTIVO, não só "BAIÃO DE DOIS") e a
//     quantidade legível (0,15 kg → 150 g);
//   · nenhuma ficha da cópia antiga aparece (ex.: "PASTEL DE CARNE" código 309);
//   · busca por insumo e por item do cardápio; rendimento das fichas de produção;
//   · falha de rede avisa, não fica "Carregando..." pra sempre;
//   · o relatório sai das mesmas fichas, com os insumos.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };

const FICHAS = [
  { num: 51, nome: 'BAIÃO DE DOIS', aba: 'BAIÃO EXECUTIVO', tipo: 'prato', rendimento: 0.635, status: 'confirmada', obs: '', atualizado_por: 'Tiago', atualizado_em: '2026-12-04T13:00:00Z',
    ingredientes: [{ qtd: 0.25, und: 'kg', insumo: 'FICHA DO BAIÃO' }, { qtd: 0.15, und: 'kg', insumo: 'CARNE DE SOL PROD' }, { qtd: 0.01, und: 'kg', insumo: 'MARGARINA' }],
    cardapio: [{ cat: 'PF', item: 'BAIÃO DE DOIS (PF)', preco: 60.99 }] },
  { num: 37, nome: 'INFARTO DO GIGANTE', aba: 'INFARTO DO GIGANTE', tipo: 'prato', rendimento: 2.5, status: 'confirmada',
    ingredientes: [{ qtd: 0.4, und: 'Kg', insumo: 'CARNE DE SOL PROD' }, { qtd: 1.5, und: 'Kg', insumo: 'AIPIM' }], cardapio: [] },
  { num: 120, nome: 'CARNE DE SOL PROD', aba: 'CARNE DE SOL PROD', tipo: 'producao', rendimento: 0.7, status: 'confirmada',
    ingredientes: [{ qtd: 1, und: 'Kg', insumo: 'CARNE DE SOL' }, { qtd: 0.05, und: 'L', insumo: 'MANTEIGA DE GARRAFA' }], cardapio: [] },
  { num: 180, nome: 'COSTELINHA SUINA - FUNC.', aba: 'COSTELINHA SUINA - FUNC.', tipo: 'funcionario', rendimento: 1, status: 'confirmada',
    ingredientes: [{ qtd: 0.2, und: 'kg', insumo: 'COSTELINHA' }], cardapio: [] },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-04T15:00:00');
  let falhar = false; const urls = [];
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (/\/gn_fichas_tecnicas/.test(u)) { urls.push(u); return falhar ? r.abort('connectionrefused') : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FICHAS) }); }
    // A cópia antiga: se a aba ler daqui, aparece ficha que não existe mais.
    if (/\/gn_lojas/.test(u) && /MASTER_CONFIG/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ all_data: { fichasCustom: { '999': { nome: 'FICHA VELHA DE ABRIL', insumos: [] } }, fichasRemoved: [] } }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + ARQ);
  await CAMINHOS.esperarApp(page, [], ['carregarFichas', 'renderFichasTab', 'buildRelatorioFichas'], 25000);

  const ler = (busca) => page.evaluate(async (busca) => {
    document.getElementById('fichas-busca').value = busca || '';
    await carregarFichas(true);
    const el = document.getElementById('fichas-lista');
    el.querySelectorAll('details').forEach(d => d.open = true);
    return { t: el.textContent.replace(/\s+/g, ' '), n: el.querySelectorAll('details').length, lbl: document.getElementById('fichas-count-label').textContent };
  }, busca);

  const r = await ler('');
  check('a aba lê gn_fichas_tecnicas (a tabela do Painel)', urls.length >= 1, urls);
  check('mostra as 4 fichas da tabela', r.n === 4, r.n + ' · ' + r.t.slice(0, 300));
  check('nenhuma ficha da cópia antiga (PASTEL DE CARNE 309 / ficha velha de abril)', !/PASTEL DE CARNE|FICHA VELHA/.test(r.t), r.t.slice(0, 400));
  check('título pela aba: "BAIÃO EXECUTIVO" (o nome "BAIÃO DE DOIS" embaixo)', /BAIÃO EXECUTIVO/.test(r.t) && /BAIÃO DE DOIS/.test(r.t), r.t.slice(0, 400));
  check('Baião executivo: carne de sol 150 g (a correção do Painel)', /CARNE DE SOL PROD\s*150 g/.test(r.t), r.t.slice(0, 600));
  check('quantidade ≥ 1 kg fica em kg (aipim 1,5 kg)', /AIPIM\s*1,5 kg/.test(r.t), r.t);
  check('litro < 1 vira ml (manteiga 50 ml)', /MANTEIGA DE GARRAFA\s*50 ml/.test(r.t), r.t);
  check('ficha de produção mostra o rendimento (700 g)', /Rendimento: 700 g/.test(r.t), r.t);
  check('tipo de cada ficha (Prato / Produção / Funcionários)', /Prato/.test(r.t) && /Produção/.test(r.t) && /Funcionários/.test(r.t), r.t);
  check('mostra em que item do cardápio a ficha entra', /No cardápio\s*BAIÃO DE DOIS \(PF\)/.test(r.t), r.t);
  check('mostra quando e por quem foi atualizada', /Atualizada em 04\/12\/2026 por Tiago/.test(r.t), r.t);
  check('o rótulo diz que são as mesmas do Painel', /4 fichas técnicas · as mesmas do Painel/.test(r.lbl), r.lbl);

  const b1 = await ler('manteiga');
  check('busca por insumo acha a ficha de produção', b1.n === 1 && /CARNE DE SOL PROD/.test(b1.t), b1.t.slice(0, 200));
  const b2 = await ler('(PF)');
  check('busca por item do cardápio acha o Baião executivo', b2.n === 1 && /BAIÃO EXECUTIVO/.test(b2.t), b2.t.slice(0, 200));
  const b3 = await ler('executivo');
  check('busca pela aba ("executivo")', b3.n === 1, b3.t.slice(0, 200));

  const rel = await page.evaluate(() => buildRelatorioFichas('PEDREIRA'));
  check('relatório sai das mesmas fichas, com os insumos e 150 g', /BAIÃO EXECUTIVO/.test(rel) && /CARNE DE SOL PROD: 150 g/.test(rel) && /Total: 4 fichas/.test(rel) && !/FICHA VELHA/.test(rel), rel.slice(0, 500));

  falhar = true;
  const f = await page.evaluate(async () => { _fichasCache = null; await carregarFichas(true); return document.getElementById('fichas-lista').textContent; });
  check('sem rede: avisa que não carregou (não fica "Carregando..." pra sempre)', /Não deu pra carregar as fichas/.test(f) && !/Carregando fichas/.test(f), f.slice(0, 200));

  check('nenhum erro de JavaScript', !erros.length, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
