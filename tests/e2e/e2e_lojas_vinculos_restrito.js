// Lojas › Vínculos: mudar ou apagar vínculo só com cargo mestre ou compras (25/12/2026, pedido do dono).
// O vínculo vale pra rede inteira. A loja segue lançando nota (item novo ganha vínculo) e corrigindo a
// própria nota, sem trocar o de todo mundo, e a puxada não desfaz essa correção.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  await C.fixarRelogio(ctx, '2026-12-02T10:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e.message)));
  await p.goto('file://' + (process.env.ARQ_LOJAS || C.pub('gn-lojas.html')));
  await p.waitForFunction(() => { try { return typeof salvarVinculos === 'function' && typeof goTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.evaluate(() => {
    window.__I = getTodosInsumos().slice(0, 4).map(x => x.trim().toUpperCase()); window.__envios = 0;
    window.__cargo = c => {
      loja = 'BANGU'; usuarioAtual = { nome: 'Teste', cargo: c, loja: 'BANGU' }; abasPermitidas = null; semana = getMonday(new Date());
      localStorage.setItem('gn_session_v1', JSON.stringify({ nome: 'Teste', cargo: c, loja: 'BANGU' }));
      _entregasVencidasAtivas = []; _notaFiscalPendenciasAtivas = []; _barrisSemPendente = false;
      nfMapeamentos = { 'NOTA A': __I[0], 'nota minúscula b': __I[1], 'NOTA C': __I[2], 'NOTA MORTA': 'ITEM QUE NAO EXISTE XYZ' }; nfMapeamentosRemovidos = {}; __envios = 0;
      const l = document.getElementById('loginOverlay'); if (l) l.style.display = 'none';
    };
    autoSave = () => {}; _atualizarTravaNotaFiscal = async () => {}; sbRequest = async () => []; sbPushMasterConfig = () => { __envios++; };
    window.__ent = (nfDesc, insumo) => { const k = lojaKey(); entradasAll[k] = [{ id: 'e1', insumo, nfDesc, nf: '555', fornecedor: 'F', qtd: 10, dataNF: '2026-12-01' }]; estIniAll[k] = { [insumo]: 10 }; return k; };
  });
  const tela = c => p.evaluate(c => { __cargo(c); tab = 'vinculos'; render(); const el = document.getElementById('content') || document.body;
    return { linhas: document.querySelectorAll('.vinc-row').length, salvar: !!document.querySelector('button[onclick="salvarVinculos()"]'), livres: document.querySelectorAll('.vinc-row input:not([readonly])').length, so: /Só consulta/.test(el.innerText), restrito: /Acesso restrito/.test(el.innerText), larg: document.documentElement.scrollWidth }; }, c);
  for (const c of ['gerente', 'sub_gerente', 'supervisor', 'administrador']) { const t = await tela(c); check(c + ' vê a lista, sem campo editável nem Salvar', t.linhas === 4 && !t.salvar && t.livres === 0 && t.so, t); }
  for (const c of ['mestre', 'compras']) { const t = await tela(c); check(c + ' edita e salva', t.linhas === 4 && t.salvar && t.livres === 8 && !t.so, t); }
  check('estoquista segue sem acesso', (await tela('estoquista')).restrito);

  const s = await p.evaluate(() => { const o = {}, snap = () => JSON.stringify(nfMapeamentos), V = i => document.querySelectorAll('.vinc-val-input')[i], idx = k => [...document.querySelectorAll('.vinc-key-input')].findIndex(x => x.value === k);
    const abre = c => { __cargo(c); tab = 'vinculos'; render(); };
    abre('gerente'); let a = snap(); V(idx('NOTA A')).value = __I[3]; salvarVinculos(); o.gerente = snap() === a && !__envios;
    abre('compras'); a = snap(); salvarVinculos(); o.semMexer = snap() === a && !__envios;
    abre('compras'); V(idx('NOTA A')).value = __I[3]; V(idx('NOTA C')).value = ''; nfMapeamentos['CHEGOU AGORA'] = __I[1]; salvarVinculos();
    o.mudou = nfMapeamentos['NOTA A'] === __I[3]; o.apagou = !('NOTA C' in nfMapeamentos) && nfMapeamentosRemovidos['NOTA C'] === __I[2]; o.novo = nfMapeamentos['CHEGOU AGORA'] === __I[1]; o.minuscula = nfMapeamentos['nota minúscula b'] === __I[1]; o.envios = __envios;
    abre('compras'); V(idx('NOTA A')).value = 'NAO EXISTE NUNCA'; salvarVinculos(); o.invalido = nfMapeamentos['NOTA A'] === __I[0] && !__envios;
    abre('compras'); document.querySelectorAll('.vinc-key-input')[idx('NOTA A')].value = 'NOTA A2'; salvarVinculos(); o.renomeou = nfMapeamentos['NOTA A2'] === __I[0] && !nfMapeamentos['NOTA A'] && nfMapeamentosRemovidos['NOTA A'] === __I[0];
    return o; });
  check('gerente chamando o salvar por fora não muda nada', s.gerente, s);
  check('compras: salvar sem mexer não grava', s.semMexer, s);
  check('compras: muda, e o apagado fica marcado pra não voltar de outro aparelho', s.mudou && s.apagou && s.envios === 1, s);
  check('vínculo que chegou com a tela aberta e nome com minúscula continuam', s.novo && s.minuscula, s);
  check('item inexistente não apaga o vínculo de antes', s.invalido, s);
  check('trocar o nome da nota tira o antigo', s.renomeou, s);

  const n = await p.evaluate(() => { const o = {}, I = __I;
    const um = (c, desc, de, autor) => { __cargo(c); const k = __ent(desc, de); _correcaoId = 'e1'; _correcaoAutor = autor || null; _confirmarCorrecaoUnica(k, I[3]); _reaplicarVinculosEntradas(); return { item: entradasAll[k][0].insumo, est: estIniAll[k][I[3]], vinc: nfMapeamentos[desc], envios: __envios }; };
    o.loja = um('gerente', 'NOTA A', I[0]); o.nova = um('gerente', 'DESCRICAO NOVA', 'NOME SOLTO'); o.senha = um('estoquista', 'NOTA A', I[0], { nome: 'M', cargo: 'mestre' }); o.senhaGer = um('estoquista', 'NOTA A', I[0], { nome: 'G', cargo: 'gerente' }); o.morta = um('gerente', 'NOTA MORTA', 'ITEM QUE NAO EXISTE XYZ'); o.compras = um('compras', 'NOTA A', I[0]);
    __cargo('gerente'); const k = __ent('NOTA A', I[0]); _corrigirEntradasPorNome(I[0], I[3], true, 'revisao'); _reaplicarVinculosEntradas(); o.lote = { item: entradasAll[k][0].insumo, vinc: nfMapeamentos['NOTA A'] };
    __cargo('compras'); _corrigirEntradasPorNome(I[3], I[2], true, 'revisao'); o.volta = { fixo: entradasAll[k][0].itemDaLoja, vinc: nfMapeamentos['NOTA A'] };
    o.I = I; return o; });
  const I = n.I;
  check('loja corrige a própria nota, a puxada não desfaz e o vínculo da rede fica', n.loja.item === I[3] && n.loja.est === 10 && n.loja.vinc === I[0] && !n.loja.envios, n.loja);
  check('em lote também', n.lote.item === I[3] && n.lote.vinc === I[0], n.lote);
  check('item novo: a loja cria o vínculo, como sempre', n.nova.item === I[3] && n.nova.vinc === I[3] && n.nova.envios === 1, n.nova);
  check('com a senha do mestre muda o vínculo; com a do gerente, só a nota', n.senha.vinc === I[3] && n.senhaGer.vinc === I[0] && n.senhaGer.item === I[3], n);
  check('vínculo pra item que não existe mais não prende a loja', n.morta.vinc === I[3], n.morta);
  check('compras corrigindo a nota muda o vínculo e solta a marca da loja', n.compras.vinc === I[3] && !n.volta.fixo && n.volta.vinc === I[2], n);
  check('sem erro de JavaScript', !erros.length, erros);
  await p.evaluate(() => { __cargo('gerente'); tab = 'vinculos'; render(); }); if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
  await b.close(); console.log(`\n${ok} ok, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte rodou até o fim', e); console.log(`\n${ok} ok, ${falhou + 1} falhou`); process.exit(1); });
