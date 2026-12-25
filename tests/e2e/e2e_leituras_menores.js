// 25/12/2026. As telas pediam o all_data inteiro de todas as lojas (16 MB) pra usar um campo (gnCampos /
// gnComAllData). E o Lojas regravava a MASTER_CONFIG com a cópia velha do aparelho por cima do Compras.
const C = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const LIB = fs.readFileSync(C.fix('supabase.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  // Banco de mentira que entende "campo:all_data->campo", como o PostgREST.
  const LINHA = { loja: 'BANGU', rev: 1, all_data: { caixa_conferencias: { f1: { tem_divergencia: false } }, caixa_dias_juntos: { '2026-12-01': { com: '2026-11-30' } }, devolucoesAll: { BANGU: [{ id: 'd1' }] }, transferAll: { x: [{ id: 't1', data: '2026-12-01' }] }, avariasAll: { BANGU: [{ id: 'a1', tipo: 'saida_terceiro' }] }, fatoresConversao: { COPO: 24 }, manut_oficial_items: [{ id: 'm1', created_at: '2026-12-01T10:00:00Z' }], pedidoAll: { pesado: 1 } } };
  const pediu = [];
  const abre = async (arq, pronto, sess) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); await C.fixarRelogio(ctx, '2026-12-22T14:00:00');
    await ctx.addInitScript(s => { try { if (s) localStorage.setItem('gn_session_v1', JSON.stringify(s)); } catch (e) {} }, sess);
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }));
    await ctx.route('**/rest/v1/**', r => { const u = decodeURIComponent(r.request().url()); if (/gn_lojas\?/.test(u) && r.request().method() === 'GET') { pediu.push(u); const sel = new URL(u).searchParams.get('select') || '*'; const o = {}; sel.split(',').forEach(c => { const m = c.match(/^(\w+):all_data->(\w+)$/); if (m) o[m[1]] = LINHA.all_data[m[2]] === undefined ? null : LINHA.all_data[m[2]]; else o[c] = LINHA[c]; }); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/maybe|vnd\.pgrst\.object/.test(r.request().headers().accept || '') ? o : [o]) }); } return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    const p = await ctx.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(String(e)));
    await p.goto('file://' + C.pub(arq)); await p.waitForFunction(f => { try { return eval('typeof ' + f) === 'function'; } catch (e) { return false; } }, pronto, { timeout: 25000 }); return p;
  };
  const inteiras = () => pediu.filter(u => /[=,]all_data(&|,|$)/.test(u.split('select=')[1] || ''));

  const cx = await abre('gn-caixa.html', '_caixaJaConferido');
  const h = await cx.evaluate(() => ({ campos: gnCampos('a', 'b'), linha: gnComAllData({ loja: 'X', a: 1, b: null }), lista: gnComAllData([{ a: [2] }]), velha: gnComAllData({ all_data: { q: 1 } }), nulo: gnComAllData(null) }));
  check('gnCampos / gnComAllData: formato de sempre, campo ausente continua ausente', h.campos === 'a:all_data->a,b:all_data->b' && JSON.stringify(h.linha) === '{"all_data":{"a":1},"loja":"X"}' && h.lista[0].all_data.a[0] === 2 && h.velha.all_data.q === 1 && h.nulo === null, h);
  pediu.length = 0;
  const c = await cx.evaluate(async () => { S.loja = 'BANGU'; return { conf: await _caixaJaConferido('f1'), nao: await _caixaJaConferido('f2'), juntos: await _caixaDiasJuntos() }; });
  check('Caixa: conferido e dias juntos lidos certos, sem baixar a linha inteira', c.conf && !c.nao && c.juntos['2026-12-01'].com === '2026-11-30' && pediu.length >= 3 && !inteiras().length, { c, pediu });

  const pd = await abre('gn-pedidos.html', '_fetchEmprestimosAbertos'); pediu.length = 0;
  const d = await pd.evaluate(async () => { await carregarDevolucoesLojas(); return { dev: S.devolucoesLojas.map(x => x.id), emp: (await _fetchEmprestimosAbertos()).map(x => x.id), av: (await _fetchSaidasTerceiros()).map(x => x.id), fat: await _buscarFatoresConversaoLojas() }; });
  check('Pedidos: devolução, empréstimo, avaria e fator certos, sem baixar tudo', d.dev[0] === 'd1' && d.emp[0] === 't1' && d.av[0] === 'a1' && d.fat.COPO === 24 && pediu.length === 4 && !inteiras().length, { d, pediu });

  const mn = await abre('gn-manutencao.html', '_carregarOfItems'); pediu.length = 0;
  const m = await mn.evaluate(async () => (await _carregarOfItems()).map(x => x.id));
  check('Manutenção: itens do RH certos, sem baixar tudo', m[0] === 'm1' && !inteiras().length, { m, pediu });
  // Painel: todo campo lido de lojasOfRows/_dashLojasAll está na lista pedida
  const hm = fs.readFileSync(C.pub('gn-home.html'), 'utf8'), pede = hm.match(/select=loja,\$\{gnCampos\(([^)]*)\)\}`, H, 'dash:lojasOfRows'/);
  check('Painel pede os campos que usa', pede && ['manut_oficial_items', 'ferias_equipe', 'ferias_gerencia', 'xml_enviado_mes', 'caixa_conferencias', 'avariasAll'].every(k => pede[1].includes(k)));

  // ── MASTER_CONFIG: duas pessoas, uma com cópia velha
  const lj = await abre('gn-lojas.html', '_mcAplicarVinculos');
  const v = await lj.evaluate(async () => {
    const o = {}, real = window.fetch; let nuvem, rev, antesDeGravar = null, grav = 0;
    window.fetch = async (u, op) => { const J = x => new Response(JSON.stringify(x), { status: 200 }); if (!/MASTER_CONFIG/.test(String(u))) return J([]);
      if (!op || !op.method || op.method === 'GET') return J([{ all_data: JSON.parse(JSON.stringify(nuvem)), rev }]);
      if (antesDeGravar) { const f = antesDeGravar; antesDeGravar = null; f(); }
      const m = String(u).match(/rev=eq\.(\d+)/); if (m && +m[1] !== rev) return J([]); nuvem = JSON.parse(op.body).all_data; rev++; grav++; return J([{ rev }]); };
    const zera = () => { nuvem = { nfMapeamentos: { A: 'X', B: 'Y' }, nfMapeamentosRemovidos: {}, fatoresConversao: { COPO: 24 }, fichasCustom: {} }; rev = 5; _mcBase = null; nfMapeamentos = {}; nfMapeamentosRemovidos = {}; _mcAplicarVinculos(nuvem); };
    // celular parado: Compras trocou A e apagou B; a loja lança item novo com a cópia velha
    zera(); nuvem.nfMapeamentos = { A: 'CERTO' }; nuvem.nfMapeamentosRemovidos = { B: 'Y' }; rev++; nfMapeamentos.NOVO = 'Z'; await sbPushMasterConfig();
    o.velho = { n: nuvem.nfMapeamentos, r: nuvem.nfMapeamentosRemovidos, f: nuvem.fatoresConversao, aqui: { ...nfMapeamentos } };
    // Compras grava no meio do envio
    zera(); nfMapeamentos.NOVO = 'Z'; antesDeGravar = () => { nuvem.nfMapeamentos.A = 'CERTO'; rev++; }; grav = 0; await sbPushMasterConfig(); o.meio = { n: nuvem.nfMapeamentos, grav };
    // Compras apaga e muda aqui; refaz de propósito depois
    zera(); delete nfMapeamentos.B; nfMapeamentosRemovidos.B = 'Y'; nfMapeamentos.A = 'OUTRO'; await sbPushMasterConfig(); o.apaga = { ...nuvem.nfMapeamentos }; nfMapeamentos.B = 'Y'; delete nfMapeamentosRemovidos.B; await sbPushMasterConfig(); o.refaz = { n: nuvem.nfMapeamentos, r: nuvem.nfMapeamentosRemovidos };
    // outro aparelho que tinha a marca recebe o refeito e não desfaz
    _mcBase = { nfMapeamentos: { A: 'OUTRO' }, nfMapeamentosRemovidos: { B: 'Y' } }; nfMapeamentos = { A: 'OUTRO' }; nfMapeamentosRemovidos = { B: 'Y' }; _mcAplicarVinculos(nuvem); o.recebe = { ...nfMapeamentos }; nfMapeamentos.K = '1'; await sbPushMasterConfig(); o.naoDesfaz = nuvem.nfMapeamentos;
    // puxada com edição ainda não enviada: a edição fica
    zera(); nfMapeamentos.A = 'MEU'; _mcAplicarVinculos(nuvem); o.pendente = nfMapeamentos.A;
    window.fetch = real; return o; });
  check('celular parado lança item novo: não desfaz o que o Compras corrigiu e apagou, nem some outro campo', v.velho.n.A === 'CERTO' && !v.velho.n.B && v.velho.n.NOVO === 'Z' && v.velho.r.B === 'Y' && v.velho.f.COPO === 24 && v.velho.aqui.A === 'CERTO' && !v.velho.aqui.B, v.velho);
  check('Compras grava no meio do envio: as duas mudanças ficam', v.meio.n.A === 'CERTO' && v.meio.n.NOVO === 'Z' && v.meio.grav === 1, v.meio);
  check('apagar, mudar e refazer um vínculo valem', v.apaga.A === 'OUTRO' && !v.apaga.B && v.refaz.n.B === 'Y' && !v.refaz.r.B, v);
  check('outro aparelho recebe o refeito e não apaga de novo', v.recebe.B === 'Y' && v.naoDesfaz.B === 'Y' && v.naoDesfaz.K === '1', v);
  check('puxada não atropela edição que ainda não foi', v.pendente === 'MEU', v);
  const er = [cx, pd, mn, lj].flatMap(p => p.erros); check('sem erro de JavaScript', !er.length, er);
  await b.close(); console.log(`\n${ok} ok, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte rodou até o fim', e); console.log(`\n${ok} ok, ${falhou + 1} falhou`); process.exit(1); });
