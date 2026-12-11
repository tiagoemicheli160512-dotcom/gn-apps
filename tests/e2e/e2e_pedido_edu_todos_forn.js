// 11/12/2026 — "No app pedido, na aba do Edu, na opção de selecionar os fornecedores pode
// liberar todos pra ele também." O seletor da aba Edu listava só os 5 fornecedores dele.
//
// Cobra: na aba Edu o seletor traz os 5 dele + "Outros fornecedores" (todos do semanal, sem
// Hortifruti); "Fornec. do Edu" (vazio) continua sendo só os 5; escolher um de fora põe só
// ele no escopo (lista, confirmar, limpar, rótulo do pedido); Matheus/Oseas/Pedido não mudam.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-09T10:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + PEDIDOS);
  await page.waitForFunction(() => { try { return typeof renderPedido === 'function' && typeof S === 'object' && S !== null; } catch (e) { return false; } }, null, { timeout: 25000 });

  const r = await page.evaluate(() => {
    S.regiao = 'RJ'; S.hortifrutiAtivo = S.pedUrgAtivo = false;
    S.catalogo = [
      { id: 'c-ambev', produto: 'Brahma 600', fornecedor: 'AMBEV', grupo: 'BEBIDAS', ativo: true },
      { id: 'c-jbs', produto: 'Picanha', fornecedor: 'JBS', grupo: 'CARNES', ativo: true },
      { id: 'c-coca', produto: 'Coca LT', fornecedor: 'COCA COLA', grupo: 'BEBIDAS', ativo: true },
      { id: 'c-pama', produto: 'Queijo coalho', fornecedor: 'PAMA', grupo: 'FRIOS', ativo: true },
      { id: 'c-pet', produto: 'Bolinho', fornecedor: 'PETISCOS', grupo: 'PETISCOS', ativo: true },
      { id: 'c-hort', produto: 'Tomate', fornecedor: 'CEASA', grupo: 'HORTIFRUTI', ativo: true },
    ];
    S.lojas = [{ slug_pedido: 'bangu', nome_display: 'Bangu' }];
    S.pedidoAtual = { id: 'ped-1', status: 'RASCUNHO' };
    S.pedidoItens = { 'c-ambev': { bangu: { qtd: 3 } }, 'c-coca': { bangu: { qtd: 5 } }, 'c-pama': { bangu: { qtd: 2 } } };
    S.fornecedoresConfirmados = new Set(); S.fornecedoresReabertos = new Set();
    const aba = (edu, oseas, mat) => { S.eduAtivo = edu; S.oseasAtivo = oseas; S.matheusAtivo = mat; };
    const sel = () => { renderPedido(); const s = [...document.querySelectorAll('select.filtro-select')].find(x => /fornec/i.test(x.options[0].text) && /_setFornFiltroAtivo/.test(x.getAttribute('onchange') || ''));
      if (!s) return null;
      return { primeiro: s.options[0].text, todas: [...s.options].slice(1).map(o => o.value), grupo: [...s.querySelectorAll('optgroup option')].map(o => o.value), marcado: s.value }; };
    const prods = () => document.body.textContent;
    const out = {};
    aba(true, false, false); S.fornFiltro = '';
    out.edu = sel(); out.eduTexto = prods();
    out.escopoVazio = ['AMBEV', 'JBS', 'COCA COLA', 'PAMA', 'CEASA'].map(f => _fornecedorNoEscopoAtivo(f));
    out.abaVazio = _fornecedoresDaAbaAtiva().slice();
    S.fornFiltro = 'COCA COLA';
    out.eduCoca = sel(); out.cocaTexto = prods();
    out.escopoCoca = ['AMBEV', 'COCA COLA', 'PAMA'].map(f => _fornecedorNoEscopoAtivo(f));
    out.abaCoca = _fornecedoresDaAbaAtiva().slice();
    out.hortiNoEscopo = _fornecedorNoEscopoAtivo('CEASA', 'HORTIFRUTI');
    aba(false, false, true); S.fornFiltro = '';
    out.mat = sel();
    aba(false, true, false); S.fornFiltroOseas = '';
    out.oseas = sel();
    aba(false, false, false); S.fornFiltro = 'COCA COLA';
    out.geralCoca = ['AMBEV', 'PAMA'].map(f => _fornecedorNoEscopoAtivo(f));
    return out;
  });

  check('aba Edu: seletor existe', !!r.edu, r);
  check('…a opção vazia diz que são os fornecedores do Edu', r.edu && r.edu.primeiro === 'Fornec. do Edu', r.edu);
  check('…lista os dele e TODOS os outros do semanal', r.edu && ['AMBEV', 'JBS', 'COCA COLA', 'PAMA', 'PETISCOS'].every(f => r.edu.todas.includes(f)), r.edu);
  check('…os de fora ficam no grupo "Outros fornecedores", os dele antes', r.edu && JSON.stringify(r.edu.grupo) === JSON.stringify(['COCA COLA', 'PAMA', 'PETISCOS']) && r.edu.todas[0] === 'AMBEV' && r.edu.todas[1] === 'JBS', r.edu);
  check('…Hortifruti não aparece (tem aba própria)', r.edu && !r.edu.todas.includes('CEASA'), r.edu);
  check('sem escolher: escopo continua só os 5 dele', JSON.stringify(r.escopoVazio) === JSON.stringify([true, true, false, false, false]) && r.abaVazio.length === 5, { e: r.escopoVazio, a: r.abaVazio });
  check('sem escolher: a lista mostra Brahma e não a Coca', /Brahma 600/.test(r.eduTexto) && !/Coca LT/.test(r.eduTexto));
  check('escolhendo COCA COLA: fica selecionada', r.eduCoca && r.eduCoca.marcado === 'COCA COLA', r.eduCoca);
  check('…a Coca entra no escopo (PAMA não)', JSON.stringify(r.escopoCoca) === JSON.stringify([true, true, false]), r.escopoCoca);
  check('…a lista mostra a Coca', /Coca LT/.test(r.cocaTexto) && !/Queijo coalho/.test(r.cocaTexto));
  check('…confirmar/limpar enxergam a Coca', r.abaCoca.includes('COCA COLA') && r.abaCoca.length === 6, r.abaCoca);
  check('…o rótulo do pedido diz "+ COCA COLA"', /EDU \(AMBEV\/.*\+ COCA COLA\)/.test(r.cocaTexto));
  check('…Hortifruti continua fora mesmo assim', r.hortiNoEscopo === false);
  check('aba Matheus não mudou (sem os do Edu, sem grupo extra)', r.mat && !r.mat.todas.includes('AMBEV') && r.mat.grupo.length === 0 && r.mat.primeiro === 'Todos fornec.', r.mat);
  check('aba Oseas não mudou (só PETISCOS)', r.oseas && JSON.stringify(r.oseas.todas) === JSON.stringify(['PETISCOS']), r.oseas);
  check('aba Pedido geral sem escopo (filtro não restringe o escopo)', JSON.stringify(r.geralCoca) === JSON.stringify([true, true]), r.geralCoca);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
