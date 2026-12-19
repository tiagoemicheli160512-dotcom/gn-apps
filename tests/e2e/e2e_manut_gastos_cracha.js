// Fechar as tabelas abertas (19/12/2026, pedido do Tiago: "pode fechar", uma por vez):
// a aba 💰 Gastos do app Manutenção passa a ler, lançar e excluir só pelas funções do banco
// com crachá (gn_manut_gastos_listar / gn_manut_gasto_gravar / gn_manut_gasto_excluir), para
// a tabela gn_manut_gastos poder fechar para a chave pública.
//
// Mede: nada mais vai direto em /rest/v1/gn_manut_gastos; quem não é master só pede a própria
// loja; o master pede a loja do filtro (ou todas); o lançamento manda os campos do formulário;
// a exclusão chama a função; senha cancelada não quebra a tela.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const MANUT = process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const diretos = [];
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (/\/rest\/v1\/gn_manut_gastos/.test(u)) diretos.push(r.request().method() + ' ' + u);
    r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  page.on('dialog', d => d.accept());
  for (let t = 1; ; t++) {
    await page.goto('file://' + MANUT);
    try { await page.waitForFunction(() => { try { return typeof loadGastos === 'function' && typeof salvarGasto === 'function' && typeof deletarGasto === 'function' && typeof window.gnRpcCracha === 'function'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: o app Manutenção não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  const r = await page.evaluate(async () => {
    const chamadas = [];
    const G1 = { id: 'a1b2c3d4-0000-0000-0000-000000000001', loja: 'BANGU', data: '2026-12-18', categoria: 'Elétrica',
      descricao: 'Troca de disjuntor', valor: 120, foto: null, obs: null, criado_por: 'Tiago', criado_em: '2026-12-18T12:00:00Z' };
    window.gnRpcCracha = async (fn, args, quem) => {
      chamadas.push({ fn, args: JSON.parse(JSON.stringify(args)), quem: JSON.parse(JSON.stringify(quem || {})) });
      if (fn === 'gn_manut_gastos_listar') return { ok: true, data: [G1] };
      if (fn === 'gn_manut_gasto_gravar') return { ok: true, data: 'novo-id' };
      if (fn === 'gn_manut_gasto_excluir') return { ok: true, data: true };
      return { ok: false, erro: 'função inesperada ' + fn };
    };
    const out = {};

    // 1) Gerente da loja (não master): só a própria loja
    S.usuario = { id: 41, nome: 'Gerente Bangu', cargo: 'gerente', loja: 'BANGU', permissoes: { manutencao: true } };
    S.lojaFiltro = 'Todas';
    await loadGastos();
    out.gerenteListar = chamadas[chamadas.length - 1];
    out.gerenteItens = S.gastosItems.length;

    // 2) Mestre: loja do filtro, e "Todas" = null
    S.usuario = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {} };
    S.lojaFiltro = 'NORTE SHOPPING';
    await loadGastos();
    out.mestreFiltro = chamadas[chamadas.length - 1].args.p_loja;
    S.lojaFiltro = 'Todas';
    await loadGastos();
    out.mestreTodas = chamadas[chamadas.length - 1].args.p_loja;
    out.temDatas = !!(chamadas[chamadas.length - 1].args.p_de && chamadas[chamadas.length - 1].args.p_ate);

    // 3) Lançar pelo formulário
    S.filtro = 'Gastos'; S._gastoFormOpen = true; renderGastosPanel();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; return !!el; };
    // as opções do seletor de loja são os nomes do Check-list (chkKey: 'Bangu');
    // o valor é um campo de número (input type=number), que só aceita ponto
    const selLoja = document.getElementById('gasto-loja');
    out.formOk = !!selLoja && set('gasto-loja', 'Bangu') && selLoja.value === 'Bangu' && set('gasto-valor', '89.90') && document.getElementById('gasto-valor').value === '89.90';
    set('gasto-desc', 'Lâmpada'); set('gasto-obs', 'Cozinha'); set('gasto-data', '2026-12-19');
    await salvarGasto();
    out.gravar = chamadas.find(c => c.fn === 'gn_manut_gasto_gravar');

    // 4) Excluir
    S.gastosItems = [G1];
    await deletarGasto(G1.id);
    out.excluir = chamadas.find(c => c.fn === 'gn_manut_gasto_excluir');

    // 5) Senha cancelada: não quebra, lista fica vazia
    window.gnRpcCracha = async () => ({ ok: false, cancelado: true, erro: 'Senha não confirmada — nada foi salvo.' });
    let quebrou = null;
    try { await loadGastos(); renderGastosPanel(); } catch (e) { quebrou = String(e); }
    out.cancelado = { quebrou, itens: S.gastosItems.length, suportado: S.gastosSuportado };
    return out;
  });

  check('gerente: lista pela função com crachá', r.gerenteListar && r.gerenteListar.fn === 'gn_manut_gastos_listar', r.gerenteListar);
  check('gerente: pede só a própria loja', r.gerenteListar && r.gerenteListar.args.p_loja === 'BANGU', r.gerenteListar);
  check('o crachá vai com o id e o nome de quem está logado', r.gerenteListar && r.gerenteListar.quem.usuarioId === 41 && r.gerenteListar.quem.nome === 'Gerente Bangu', r.gerenteListar);
  check('a lista mostra o que a função devolveu', r.gerenteItens === 1, r.gerenteItens);
  check('mestre: pede a loja do filtro', r.mestreFiltro === 'NORTE SHOPPING', r.mestreFiltro);
  check('mestre com "Todas": pede todas (loja vazia)', r.mestreTodas === null, r.mestreTodas);
  check('o período vai junto (de/até)', r.temDatas, r);
  check('o formulário de gasto abriu', r.formOk, r);
  check('lançar chama gn_manut_gasto_gravar', !!r.gravar, r.gravar);
  check('o lançamento leva loja, valor 89.90, descrição, obs e data', r.gravar && r.gravar.args.p_loja === 'Bangu' && Math.abs(r.gravar.args.p_valor - 89.9) < 0.001
    && r.gravar.args.p_descricao === 'Lâmpada' && r.gravar.args.p_obs === 'Cozinha' && r.gravar.args.p_data === '2026-12-19', r.gravar);
  check('excluir chama gn_manut_gasto_excluir com o id', r.excluir && r.excluir.args.p_id === 'a1b2c3d4-0000-0000-0000-000000000001', r.excluir);
  check('senha cancelada: a tela não quebra e a lista fica vazia', r.cancelado.quebrou === null && r.cancelado.itens === 0, r.cancelado);
  check('nada mais vai direto na tabela gn_manut_gastos', diretos.length === 0, diretos);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
