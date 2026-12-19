// Pedido do dono (19/12/2026): "Pode exigir item recebido antes de deixar devolver".
//
// Das 220 devoluções até 19/12, ~5 eram de verdade; o resto era item que não veio, marcado
// como "devolução" na entrega PENDENTE (atalho antes do ❌ Não chegou). Agora:
//   · Lojas › Entrega › ↩️ lista só fornecedor/item já RECEBIDO (provisoesHistorico com
//     RECEBIDO_OK/DIVERGENCIA) — entrega pendente não aparece;
//   · quantidade até o recebido menos o que já voltou;
//   · registrar NÃO mexe na provisão (nenhum PATCH DEVOLVIDO); a devolução leva catalogo_id,
//     und, valor proporcional e recebida: true;
//   · cancelar a devolução nova não "desfaz" a provisão; a antiga (sem recebida) continua voltando
//     a provisão pra AGUARDANDO;
//   · o 🧮 Estoque (gn-estoque.js) desconta a devolução recebida da entrada; a antiga não.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-19T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try {
      await page.waitForFunction(() => { try { return typeof registrarDevolucao === 'function' && typeof cancelarDevolucao === 'function' && typeof devolucoesAll !== 'undefined'; } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) { console.log('FALHOU: o app Lojas não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  // Coca: recebida 10 CX (R$ 500). Óleo: recebido 6 UND, já voltou 2. Picanha: PENDENTE.
  const r = await page.evaluate(async () => {
    const out = {};
    loja = 'BANGU'; tab = 'entrega';
    usuarioAtual = { nome: 'Luiz', cargo: 'gerente' };
    window.__req = [];
    sbRequest = async (rota, opt) => { window.__req.push({ rota, metodo: opt && opt.method, corpo: opt && opt.body ? JSON.parse(opt.body) : null }); return []; };
    autoSave = () => {}; showToast = (t) => { window.__toast = t; };
    confirm = (t) => { window.__confirm = t; return true; };
    provisoesEntrega = [{ id: 'p-pic', catalogo_id: 'c-pic', loja_slug: 'bangu', fornecedor: 'FRIGORIFICO X', data_entrega: '2026-12-18', qtd_prevista: 5, valor_previsto: 400, status: 'AGUARDANDO', gn_catalogo: { produto: 'Picanha', und: 'KG' } }];
    provisoesHistorico = [
      { id: 'p-coca', catalogo_id: 'c-coca', fornecedor: 'COCA COLA', status: 'RECEBIDO_OK', atualizado_em: '2026-12-17T12:00:00Z', gn_catalogo: { produto: 'Coca KS', und: 'CX' }, gn_recebimentos: [{ qtd_recebida: 10, valor_recebido: 500, validado_em: '2026-12-17T12:00:00Z' }] },
      { id: 'p-oleo', catalogo_id: 'c-oleo', fornecedor: 'DESCARTAVEIS RIO', status: 'DIVERGENCIA', atualizado_em: '2026-12-16T12:00:00Z', gn_catalogo: { produto: 'Óleo 5L', und: 'UND' }, gn_recebimentos: { qtd_recebida: 6, valor_recebido: 300, validado_em: '2026-12-16T12:00:00Z' } },
      { id: 'p-dev', catalogo_id: 'c-x', fornecedor: 'ANTIGO', status: 'DEVOLVIDO', atualizado_em: '2026-12-15T12:00:00Z', gn_catalogo: { produto: 'Devolvido antigo', und: 'UND' }, gn_recebimentos: null },
    ];
    devolucoesAll = { BANGU: [
      { id: 'd-old', fornecedor: 'DESCARTAVEIS RIO', insumo: 'Óleo 5L', qtd: 2, provisao_id: 'p-oleo', status: 'pendente', recebida: true, catalogo_id: 'c-oleo' },
      { id: 'd-velha', fornecedor: 'FRIGORIFICO Y', insumo: 'Alcatra', qtd: 3, provisao_id: 'p-velha', status: 'pendente' },
    ] };
    try { render(); } catch (e) { out.renderErro = String(e.message || e); }
    const forn = document.getElementById('dev-forn');
    out.forn = forn ? [...forn.options].map(o => o.value).filter(Boolean) : null;
    out.temInsumoManual = !!document.getElementById('dev-insumo');
    out.dica = /já foi recebido/i.test((document.body.innerText || ''));
    if (forn) { forn.value = 'DESCARTAVEIS RIO'; forn.dispatchEvent(new Event('change')); }
    const sel = document.getElementById('dev-item-sel');
    out.itensOleo = sel ? [...sel.options].map(o => o.value + '|' + o.textContent) : null;
    if (sel) { sel.value = 'p-oleo'; sel.dispatchEvent(new Event('change')); }
    out.qtdOleo = (document.getElementById('dev-qtd') || {}).value;
    // Tenta devolver 5 (só restam 4).
    document.getElementById('dev-motivo').value = 'qualidade';
    document.getElementById('dev-qtd').value = '5';
    const n0 = devolucoesAll.BANGU.length;
    await registrarDevolucao();
    out.acimaBarrou = devolucoesAll.BANGU.length === n0; out.toastAcima = window.__toast;
    // Coca: devolve 2 de 10.
    forn.value = 'COCA COLA'; forn.dispatchEvent(new Event('change'));
    const sel2 = document.getElementById('dev-item-sel'); sel2.value = 'p-coca'; sel2.dispatchEvent(new Event('change'));
    document.getElementById('dev-qtd').value = '2';
    document.getElementById('dev-motivo').value = 'vencimento';
    window.__req = [];
    await registrarDevolucao();
    out.nova = devolucoesAll.BANGU[devolucoesAll.BANGU.length - 1];
    out.patches = window.__req.filter(x => /gn_provisoes/.test(x.rota) && x.metodo === 'PATCH');
    out.confirm = window.__confirm;
    // Cancelar a nova: não mexe na provisão. Cancelar a velha (sem recebida): volta a AGUARDANDO.
    window.__req = [];
    try { await cancelarDevolucao(out.nova.id); } catch (e) { out.cancErro = String(e.message || e); }
    out.patchCancNova = window.__req.filter(x => /gn_provisoes/.test(x.rota) && x.metodo === 'PATCH').length;
    window.__req = [];
    try { await cancelarDevolucao('d-velha'); } catch (e) { out.cancErro2 = String(e.message || e); }
    out.patchCancVelha = window.__req.filter(x => /gn_provisoes/.test(x.rota) && x.metodo === 'PATCH').map(x => x.corpo && x.corpo.status);
    return out;
  });

  check('a tela desenha sem erro', !r.renderErro, r.renderErro);
  check('fornecedores = só os já recebidos (Coca e Descartáveis), sem a entrega pendente nem o DEVOLVIDO', JSON.stringify(r.forn) === JSON.stringify(['COCA COLA', 'DESCARTAVEIS RIO']), JSON.stringify(r.forn));
  check('não há mais item digitado à mão', r.temInsumoManual === false);
  check('dica: só o que já foi recebido', r.dica === true);
  check('item do fornecedor com o que resta (6 recebidos − 2 já voltaram = 4)', (r.itensOleo || []).some(t => /^p-oleo\|.*4 UND/.test(t)), JSON.stringify(r.itensOleo));
  check('escolher o item preenche a quantidade que resta (4)', String(r.qtdOleo) === '4', r.qtdOleo);
  check('mais que o que resta não registra', r.acimaBarrou === true && /4/.test(r.toastAcima || ''), r.toastAcima);
  const n = r.nova || {};
  check('devolução nova leva provisão, catálogo, und, recebida e valor proporcional (2/10 de R$ 500 = 100)',
    n.provisao_id === 'p-coca' && n.catalogo_id === 'c-coca' && n.und === 'CX' && n.recebida === true && n.valor === 100 && n.qtd === 2 && n.motivo === 'vencimento', JSON.stringify(n));
  check('registrar NÃO marca a provisão DEVOLVIDO (o recebimento fica)', (r.patches || []).length === 0, JSON.stringify(r.patches));
  check('confirmação avisa que sai do estoque', /estoque/i.test(r.confirm || ''), r.confirm);
  check('cancelar a devolução nova não mexe na provisão', r.patchCancNova === 0 && !r.cancErro, r.cancErro || r.patchCancNova);
  check('cancelar a devolução antiga (de pendente) ainda volta a provisão pra AGUARDANDO', JSON.stringify(r.patchCancVelha) === '["AGUARDANDO"]', JSON.stringify(r.patchCancVelha));

  // ── Estoque: a devolução recebida sai da entrada ──
  const p2 = await ctx.newPage();
  p2.on('pageerror', e => erros.push('home: ' + String(e.message)));
  for (let t = 1; ; t++) {
    await p2.goto('file://' + HOME);
    try { await p2.waitForFunction(() => !!(window.gnEstoque && window.gnEstoque.calcularSemana), null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  const est = await p2.evaluate(() => {
    const conv = [{ item_id: 36, base: 'un', por_und_catalogo: 24, por_und_contagem: 1, status: 'confirmado' }];
    const catPorId = { uCoca: { item: 36, und: 'CX', upc: 24, regiao: 'RJ' } };
    const catBase = { 36: { produto: 'coca cola KS 290ml cx c/ 24 unds', und: 'CX', custo: 54.57, und_por_caixa: 24, regiao: 'RJ' } };
    const cat = { 36: { item_id: 36, produto: 'coca cola KS 290ml cx c/ 24 unds', und: 'CX', custo: 54.57, und_por_caixa: 24 } };
    const base = (dev) => ({
      loja: { slug: 'bangu', userKey: 'BANGU' }, A: { data: '2026-12-07' }, F: { data: '2026-12-14' }, ate: '2026-12-13',
      conv, catPorId, catBase, catReg: catBase, fd: { fichas: {}, cat, vinc: {} },
      cad: [{ id: 'coca_ks', grupo: 'coca', nome: 'COCA COLA KS 290ML', ativo: true, custo_item_id: 36, custo_fator: 1 }],
      contA: [{ catalogo_id: 'uCoca', atual: 48 }], contF: [{ catalogo_id: 'uCoca', atual: 54 }],
      rec: [{ catalogo_id: 'uCoca', qtd: 2, ts: '2026-12-09T15:00:00Z' }], pend: [],
      vend: [{ data: '2026-12-10', itens: { coca_ks: { q: 18 } } }],
      avarias: [], transf: [], ajustes: [], rod: [], dev,
    });
    const linha = (res) => (res.itens.filter(i => i.item_id === 36)[0] || {});
    return {
      sem: linha(window.gnEstoque.calcularSemana(base([]))),
      com: linha(window.gnEstoque.calcularSemana(base([{ catalogo_id: 'uCoca', qtd: 1, ts: '2026-12-11T15:00:00Z' }]))),
    };
  });
  // 48 + 2 cx (48 un) − 18 = 78 sem devolução; devolvendo 1 cx (24 un): entrada 24, teórico 54.
  check('estoque sem devolução: entrada 48 un', est.sem.ent === 48, JSON.stringify(est.sem));
  check('estoque: devolução de 1 cx recebida sai da entrada (48 − 24 = 24) e o teórico bate com a contagem', est.com.ent === 24 && est.com.teo === 54 && est.com.dif === 0, JSON.stringify(est.com));

  check('nenhum erro de JavaScript', !erros.length, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
