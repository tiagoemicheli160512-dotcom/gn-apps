// 11/12/2026 — "No app pedido, na aba do Edu, ... pode liberar todos pra ele também" e, depois,
// "pedi pra liberar todos os fornecedores já pra ele" + troca da lista dele (sai JBS; entram
// NOGMIX - JBS, FRESCATO e TOP ALTO).
//
// Cobra: a aba Edu abre com TODOS os fornecedores do semanal (sem Hortifruti); o seletor tem
// "⭐ Só os do Edu" + os dele + "Outros fornecedores"; "Novo Pedido" vale pro fornecedor
// escolhido ou, sem escolha, só pros dele (não zera o que o Matheus lança); Matheus perde os 3
// que viraram do Edu; Oseas/Pedido não mudam; o atalho do Edu não vaza pra outra aba.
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
      { id: 'c-jbs', produto: 'Picanha', fornecedor: 'NOGMIX - JBS', grupo: 'CARNES', ativo: true },
      { id: 'c-coca', produto: 'Coca LT', fornecedor: 'COCA COLA', grupo: 'BEBIDAS', ativo: true },
      { id: 'c-pama', produto: 'Queijo coalho', fornecedor: 'PAMA', grupo: 'FRIOS', ativo: true },
      { id: 'c-pet', produto: 'Bolinho', fornecedor: 'PETISCOS', grupo: 'PETISCOS', ativo: true },
      { id: 'c-hort', produto: 'Tomate', fornecedor: 'CEASA', grupo: 'HORTIFRUTI', ativo: true },
    ];
    S.fornecedores = [...new Set(S.catalogo.map(p => p.fornecedor))].map(nome => ({ nome }));
    S.lojas = [{ slug_pedido: 'bangu', nome_display: 'Bangu' }];
    S.pedidoAtual = { id: 'ped-1', status: 'RASCUNHO' };
    S.pedidoItens = { 'c-ambev': { bangu: { qtd: 3 } }, 'c-coca': { bangu: { qtd: 5 } }, 'c-pama': { bangu: { qtd: 2 } } };
    S.fornecedoresConfirmados = new Set(); S.fornecedoresReabertos = new Set();
    const aba = (edu, oseas, mat) => { S.eduAtivo = edu; S.oseasAtivo = oseas; S.matheusAtivo = mat; };
    const sel = () => { renderPedido(); const s = [...document.querySelectorAll('select.filtro-select')].find(x => /_setFornFiltroAtivo/.test(x.getAttribute('onchange') || ''));
      if (!s) return null;
      return { opcoes: [...s.options].map(o => o.value), textos: [...s.options].map(o => o.text), grupos: [...s.querySelectorAll('optgroup')].map(g => [g.label, [...g.querySelectorAll('option')].map(o => o.value)]), marcado: s.value }; };
    const tela = () => document.body.textContent;
    const out = {};
    aba(true, false, false); S.fornFiltro = '';
    out.edu = sel(); out.eduTexto = tela();
    out.escopo = ['AMBEV', 'NOGMIX - JBS', 'COCA COLA', 'PAMA', 'PETISCOS'].map(f => _fornecedorNoEscopoAtivo(f, 'X'));
    out.horti = _fornecedorNoEscopoAtivo('CEASA', 'HORTIFRUTI');
    out.novoSemEscolha = _fornecedoresDaAbaAtiva().slice();
    S.fornFiltro = '__edu';
    out.soEdu = sel(); out.soEduTexto = tela();
    out.novoSoEdu = _fornecedoresDaAbaAtiva().slice();
    S.fornFiltro = 'COCA COLA';
    out.coca = sel(); out.cocaTexto = tela();
    out.novoCoca = _fornecedoresDaAbaAtiva().slice();
    S.fornFiltro = '__edu';
    aba(false, false, true);
    out.matFiltro = _fornFiltroAtivo(); out.mat = sel(); out.matTexto = tela();
    S.fornFiltro = '';
    aba(false, true, false); S.fornFiltroOseas = '';
    out.oseas = sel();
    aba(false, false, false);
    out.geral = sel();
    out.lista = EDU_FORNECEDORES.slice();
    aba(true, false, false); S.fornFiltro = '';
    out.marcEdu = ['AMBEV', 'COCA COLA'].map(_confirmarMarcadoDeInicio);
    S.fornFiltro = 'COCA COLA'; out.marcCoca = ['AMBEV', 'COCA COLA'].map(_confirmarMarcadoDeInicio);
    aba(false, false, true); S.fornFiltro = ''; out.marcMat = ['COCA COLA'].map(_confirmarMarcadoDeInicio);
    aba(false, false, false);
    out.matheus = ['NOGMIX - JBS', 'FRESCATO', 'TOP ALTO', 'COCA COLA', 'AMBEV'].map(_ehFornecedorMatheus);
    return out;
  });

  check('aba Edu: abre com TODOS os fornecedores no escopo', JSON.stringify(r.escopo) === '[true,true,true,true,true]', r.escopo);
  check('…Hortifruti continua fora (aba própria)', r.horti === false);
  check('…a lista abre com Brahma, Coca e Queijo (de outros fornecedores)', /Brahma 600/.test(r.eduTexto) && /Coca LT/.test(r.eduTexto) && /Queijo coalho/.test(r.eduTexto));
  check('…seletor: "Todos fornec." + "⭐ Só os do Edu"', r.edu && r.edu.textos[0] === 'Todos fornec.' && r.edu.textos[1] === '⭐ Só os do Edu', r.edu);
  check('…grupos "Do Edu" e "Outros fornecedores", sem Hortifruti', r.edu && JSON.stringify(r.edu.grupos) === JSON.stringify([['Do Edu', ['AMBEV', 'NOGMIX - JBS']], ['Outros fornecedores', ['COCA COLA', 'PAMA', 'PETISCOS']]]), r.edu && r.edu.grupos);
  check('"Novo Pedido" sem fornecedor escolhido: só os do Edu (não zera o Matheus)', JSON.stringify(r.novoSemEscolha) === JSON.stringify(r.lista), r.novoSemEscolha);
  check('"⭐ Só os do Edu": lista só os dele', /Brahma 600/.test(r.soEduTexto) && !/Coca LT/.test(r.soEduTexto) && r.soEdu.marcado === '__edu');
  check('…rótulo do pedido com a lista dele', /EDU \(AMBEV\/NOGMIX - JBS/.test(r.soEduTexto));
  check('…"Novo Pedido" = os dele', JSON.stringify(r.novoSoEdu) === JSON.stringify(r.lista));
  check('escolhendo COCA COLA: só ela na lista e no "Novo Pedido"', /Coca LT/.test(r.cocaTexto) && !/Brahma 600/.test(r.cocaTexto) && JSON.stringify(r.novoCoca) === '["COCA COLA"]', r.novoCoca);
  check('…rótulo "EDU (COCA COLA)"', /EDU \(COCA COLA\)/.test(r.cocaTexto));
  check('atalho do Edu não vaza pra aba Matheus (vira "todos")', r.matFiltro === '' && /Coca LT/.test(r.matTexto), r.matFiltro);
  check('aba Matheus: sem atalho do Edu e sem os do Edu', r.mat && !r.mat.opcoes.includes('__edu') && !r.mat.opcoes.includes('AMBEV') && !r.mat.opcoes.includes('NOGMIX - JBS') && r.mat.grupos.length === 0, r.mat);
  check('aba Oseas não mudou (só PETISCOS)', r.oseas && JSON.stringify(r.oseas.opcoes) === JSON.stringify(['', 'PETISCOS']), r.oseas);
  check('Pedido geral: todos, sem atalho do Edu', r.geral && !r.geral.opcoes.includes('__edu') && r.geral.opcoes.includes('AMBEV') && r.geral.opcoes.includes('COCA COLA'), r.geral);
  check('lista do Edu: sem JBS, com NOGMIX - JBS, FRESCATO e TOP ALTO', !r.lista.includes('JBS') && ['AMBEV', 'NOGMIX - JBS', 'FAFS /VILLA PESCADOS', 'SAUDALI/CIACARNE', 'DUGOMES', 'FRESCATO', 'TOP ALTO'].every(f => r.lista.includes(f)) && r.lista.length === 7, r.lista);
  check('…os três saem da aba do Matheus (COCA continua lá)', JSON.stringify(r.matheus) === '[false,false,false,true,false]', r.matheus);
  check('Confirmar na aba Edu: só os dele vêm marcados', JSON.stringify(r.marcEdu) === '[true,false]', r.marcEdu);
  check('…com COCA COLA escolhida, só ela marcada', JSON.stringify(r.marcCoca) === '[false,true]', r.marcCoca);
  check('…nas outras abas, tudo marcado como antes', JSON.stringify(r.marcMat) === '[true]', r.marcMat);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
