// Pedido do dono (aba Entrega do app Lojas):
//   "Acontece muito de entregar às vezes só parte do pedido e chegar outra parte depois
//    (JBS, Coca-Cola, Ambev), e aí fica na pendência de dar o recebido, gerando erro no
//    relatório. Quero a opção de recebimento parcial: a quantidade recebida já vai pra
//    recebido (a carne entra na aba Carnes do Check-list), o que faltar fica pendente; se
//    chegar depois, soma; se não chegar, botão finalizar e o resto vira divergência."
//   "Na cotação põe tudo no mesmo fornecedor (descartável), mas um item ou outro vem por
//    outro. Poder selecionar quem entregou e aparecer a ressalva — só trocar por fornecedor
//    do mesmo tipo (descartável por descartável; JBS/Nogmix também)."
//
// DESENHO: a provisão é DIVIDIDA. A linha original fica com o que chegou (e passa a prever
// exatamente isso → RECEBIDO_OK) e uma linha nova guarda o restante como AGUARDANDO. Cada
// linha continua com UM recebimento: o app Pedidos e o próprio Lojas leem
// gn_recebimentos[0], e dois recebimentos na mesma provisão os fariam mostrar só a 1ª parte.
//
// A troca de fornecedor NUNCA mexe na coluna `fornecedor` (o app Pedidos confirma, reverte
// e evita duplicidade por ela): o real vai em `fornecedor_entregue`.
//
// O teste roda o fluxo de verdade (tela → confirmar → fila → banco) e olha o que chegaria
// ao Supabase, interceptando a chamada.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 300) : '')); c ? ok++ : falhou++; };

const HOJE = '2026-11-05';

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try {
      await page.waitForFunction(() => { try {
        return typeof confirmarEntrega === 'function' && typeof encerrarRestanteEntrega === 'function'
            && typeof abrirTrocaFornecedorEntrega === 'function' && typeof EP_FORN_SUBSTITUTOS !== 'undefined'
            && typeof _epFilaPendente !== 'undefined';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) { console.log('FALHOU: o app Lojas não carregou (ou falta o código novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  // Cenário: Carne de Sol, 10 kg / R$ 500, pedido na NOGMIX - JBS, entrega em 03/11.
  // opts.falharResto = quantas vezes o POST do restante falha antes de funcionar.
  const preparar = (provs, opts) => page.evaluate(({ provs, opts }) => {
    loja = 'PEDREIRA';
    usuarioAtual = { nome: 'Luiz', cargo: 'estoquista' };
    provisoesEntrega = provs;
    _epNotaPorForn = {};
    _epFilaPendente = {};
    _epConfirmadosSessao = {};
    window.__gravado = [];
    window.__carne = [];
    window.__falharResto = (opts && opts.falharResto) || 0;
    window.__falharRec = (opts && opts.falharRec) || 0;
    sbRequest = async (rota, opt) => {
      const metodo = (opt && opt.method) || 'GET';
      const corpo = opt && opt.body ? JSON.parse(opt.body) : null;
      window.__gravado.push({ rota, metodo, corpo, headers: (opt && opt.headers) || {} });
      if (rota === 'rpc/gn_entrega_confirmar' && window.__falharRec > 0) { window.__falharRec--; throw new Error('rede caiu (confirmação)'); }
      if (rota === 'rpc/gn_entrega_confirmar') return window.__rpcResp || 'ok';
      if (/^gn_provisoes\?on_conflict=id/.test(rota) && window.__falharRec === 0 && window.__falharResto > 0) { window.__falharResto--; throw new Error('rede caiu (restante)'); }
      if (/^gn_provisoes\?id=eq\.[^&]+&status=eq\.AGUARDANDO/.test(rota)) return [{ id: rota.split('eq.')[1].split('&')[0] }];
      return [];
    };
    _epFilaSalvar = () => {};
    render = () => {};
    showToast = (t) => { window.__toast = t; };
    carregarEntregas = async () => {};
    _lancarCarneEntregaNoChecklist = (p) => { window.__carne.push({ data_entrega: p && p.data_entrega, id: p && p.id }); };
    confirm = (t) => { window.__confirmTxt = t; return true; };
    // Nota já informada hoje para os fornecedores do teste.
    ['NOGMIX - JBS', 'JBS', 'DMIC', 'IEV', 'FRIGORIFICO ALFA'].forEach(f => _epNotaSet(f, '555', 900));
    provs.forEach(p => {
      [['ep_qtd_', ''], ['ep_val_', '']].forEach(([pre]) => {
        let el = document.getElementById(pre + p.id);
        if (!el) { el = document.createElement('input'); el.id = pre + p.id; document.body.appendChild(el); }
        el.value = pre === 'ep_qtd_' ? String(p.qtd_prevista) : String(p.valor_previsto);
      });
      let cb = document.getElementById('ep_parc_' + p.id);
      if (!cb) { cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'ep_parc_' + p.id; document.body.appendChild(cb); }
      cb.checked = false;
    });
    return true;
  }, { provs, opts });
  const PROV = (extra) => Object.assign({
    id: 'prov-1', pedido_id: 'ped-1', pedido_item_id: 'pi-1', catalogo_id: 'cat-carne-sol', loja_slug: 'pedreira',
    fornecedor: 'NOGMIX - JBS', fornecedor_entregue: null, parcial_origem: null,
    data_entrega: '2026-11-03', data_entrega_fim: null,
    qtd_prevista: 10, valor_previsto: 500, status: 'AGUARDANDO',
    gn_catalogo: { produto: 'Carne de Sol', und: 'kg' },
  }, extra || {});
  const gravado = () => page.evaluate(() => window.__gravado);
  // Status + recebimento vão numa chamada só (rpc gn_entrega_confirmar, 04/12/2026).
  const rpcs = g => g.filter(x => x.rota === 'rpc/gn_entrega_confirmar');
  const claimDe = g => { const c = (rpcs(g)[0] || {}).corpo; return c ? { status: c.p_status, qtd_prevista: c.p_qtd_prevista, valor_previsto: c.p_valor_previsto, data_entrega: c.p_data_entrega } : null; };
  const recDe = g => { const c = (rpcs(g)[0] || {}).corpo; return c ? { id: c.p_rec_id, qtd_recebida: c.p_qtd_recebida, valor_recebido: c.p_valor_recebido, diferenca_qtd: c.p_diferenca, nota_numero: c.p_nota_numero, nota_valor: c.p_nota_valor, observacao: c.p_obs } : null; };
  const restoDe = g => g.filter(x => /^gn_provisoes\?on_conflict=id/.test(x.rota));

  // ── 1. O caminho normal não mudou ────────────────────────────────────────────────────
  await preparar([PROV()]);
  await page.evaluate(async () => { confirmarEntrega('prov-1'); await _epProcessarFila(); });
  let g = await gravado();
  check('recebimento normal: só o status muda (previsão e data ficam como estão)',
    claimDe(g) && claimDe(g).status === 'RECEBIDO_OK' && claimDe(g).qtd_prevista === null && claimDe(g).valor_previsto === null && claimDe(g).data_entrega === null, JSON.stringify(claimDe(g)));
  check('recebimento normal: grava 10 kg, sem observação inventada',
    recDe(g) && Number(recDe(g).qtd_recebida) === 10 && recDe(g).observacao === null, JSON.stringify(recDe(g)));
  check('recebimento normal: não cria restante nenhum', restoDe(g).length === 0);

  // ── 2. Entrega parcial: chegaram 6 de 10 ─────────────────────────────────────────────
  await preparar([PROV()]);
  await page.evaluate(async () => {
    document.getElementById('ep_qtd_prov-1').value = '6';
    document.getElementById('ep_parc_prov-1').checked = true;
    confirmarEntrega('prov-1');
    await _epProcessarFila();
  });
  g = await gravado();
  const claim2 = claimDe(g), rec2 = recDe(g), resto2 = restoDe(g)[0];
  const conf2 = await page.evaluate(() => window.__confirmTxt);
  check('o "tem certeza" diz que é parcial e quanto fica pendente',
    /ENTREGA PARCIAL/.test(conf2) && /6 de 10 kg/.test(conf2) && /restante \(4 kg\)/i.test(conf2), conf2);
  check('a linha original passa a prever o que chegou (6 kg / R$ 300) e fecha como RECEBIDO_OK',
    claim2 && claim2.status === 'RECEBIDO_OK' && Number(claim2.qtd_prevista) === 6 && Number(claim2.valor_previsto) === 300, JSON.stringify(claim2));
  check('o recebido entra já: 6 kg, R$ 300 (valor proporcional, não o cheio), sem divergência',
    rec2 && Number(rec2.qtd_recebida) === 6 && Number(rec2.valor_recebido) === 300 && Number(rec2.diferenca_qtd) === 0, JSON.stringify(rec2));
  check('o recebimento fica marcado como parcial, com o restante',
    rec2 && /ENTREGA PARCIAL: 6 de 10 kg \(restante 4 pendente\)/.test(rec2.observacao || ''), rec2 && rec2.observacao);
  check('o restante vira uma provisão NOVA, AGUARDANDO, com 4 kg / R$ 200',
    resto2 && resto2.corpo.status === 'AGUARDANDO' && Number(resto2.corpo.qtd_prevista) === 4 && Number(resto2.corpo.valor_previsto) === 200, JSON.stringify(resto2 && resto2.corpo));
  check('o restante guarda a origem e o mesmo pedido/item/loja/fornecedor',
    resto2 && resto2.corpo.parcial_origem === 'prov-1' && resto2.corpo.pedido_id === 'ped-1' && resto2.corpo.pedido_item_id === 'pi-1'
    && resto2.corpo.catalogo_id === 'cat-carne-sol' && resto2.corpo.loja_slug === 'pedreira' && resto2.corpo.fornecedor === 'NOGMIX - JBS');
  check('o restante é gravado com id do aparelho e "ignora duplicata" (reenvio não cria dois)',
    resto2 && /^[0-9a-f-]{36}$/.test(resto2.corpo.id) && /ignore-duplicates/.test(resto2.headers.Prefer || ''));
  const ordem2 = g.filter(x => x.metodo !== 'GET').map(x => x.rota === 'rpc/gn_entrega_confirmar' ? 'confirma' : /on_conflict/.test(x.rota) ? 'resto' : x.rota);
  check('ordem: confirma (status + recebido numa transação) → cria o restante', ordem2.join(',') === 'confirma,resto', ordem2.join(','));
  check('a carne recebida entra no Check-list no dia da entrega (03/11)',
    (await page.evaluate(() => window.__carne)).some(c => c.data_entrega === '2026-11-03'));
  check('a fila esvazia', await page.evaluate(() => (_epFilaPendente.PEDREIRA || []).length === 0));

  // ── 3. Validações da parcial ─────────────────────────────────────────────────────────
  for (const [qtd, rotulo] of [['10', 'tudo'], ['12', 'mais que o previsto'], ['0', 'zero']]) {
    await preparar([PROV()]);
    await page.evaluate((q) => {
      document.getElementById('ep_qtd_prov-1').value = q;
      document.getElementById('ep_parc_prov-1').checked = true;
      confirmarEntrega('prov-1');
    }, qtd);
    const r = await page.evaluate(() => ({ fila: (_epFilaPendente.PEDREIRA || []).length, toast: window.__toast || '' }));
    check(`parcial com ${rotulo} (${qtd}) é barrado, com explicação`, r.fila === 0 && /parcial/i.test(r.toast), JSON.stringify(r));
  }
  // Valor digitado à mão é respeitado (não troca pelo proporcional).
  await preparar([PROV()]);
  await page.evaluate(async () => {
    document.getElementById('ep_qtd_prov-1').value = '6';
    document.getElementById('ep_val_prov-1').value = '310';
    document.getElementById('ep_parc_prov-1').checked = true;
    confirmarEntrega('prov-1'); await _epProcessarFila();
  });
  check('valor digitado à mão na parcial é o que vai pro recebimento', Number(recDe(await gravado()).valor_recebido) === 310);

  // ── 4. Rede cai na hora do restante: tenta só ele de novo ────────────────────────────
  await preparar([PROV()], { falharResto: 1 });
  await page.evaluate(async () => {
    document.getElementById('ep_qtd_prov-1').value = '6';
    document.getElementById('ep_parc_prov-1').checked = true;
    confirmarEntrega('prov-1'); await _epProcessarFila();
  });
  const meio = await page.evaluate(() => ({ fila: (_epFilaPendente.PEDREIRA || []).map(x => x.etapa) }));
  check('se o restante falhar, o item fica na fila só com a etapa "resto"', meio.fila.length === 1 && meio.fila[0] === 'resto', JSON.stringify(meio));
  await page.evaluate(async () => { if (_epFilaRetryTimer) { clearTimeout(_epFilaRetryTimer); _epFilaRetryTimer = null; } await _epProcessarFila(); });
  g = await gravado();
  const restos4 = restoDe(g);
  check('na nova tentativa NÃO confirma de novo',
    rpcs(g).length === 1 && g.filter(x => x.metodo === 'PATCH').length === 0, g.map(x => x.metodo + ' ' + x.rota.slice(0, 40)).join(' | '));
  check('e reenvia o restante com o MESMO id', restos4.length === 2 && restos4[0].corpo.id === restos4[1].corpo.id);
  check('depois disso a fila esvazia', await page.evaluate(() => (_epFilaPendente.PEDREIRA || []).length === 0));

  // ── 5. Rede cai na confirmação: nada fica pela metade, e o reenvio usa o MESMO id ────
  // Antes: marcava RECEBIDO_OK, o recebimento falhava e o reenvio achava a linha já marcada,
  // tratava como "outro aparelho" e descartava — entrega recebida sem recebimento (aipim
  // Nova América 02/12). Agora status + recebido são uma transação só no banco.
  await preparar([PROV()], { falharRec: 1 });
  await page.evaluate(async () => {
    document.getElementById('ep_qtd_prov-1').value = '6';
    document.getElementById('ep_parc_prov-1').checked = true;
    confirmarEntrega('prov-1'); await _epProcessarFila();
    if (_epFilaRetryTimer) { clearTimeout(_epFilaRetryTimer); _epFilaRetryTimer = null; }
  });
  g = await gravado();
  check('se a confirmação falhar, nada é gravado pela metade (nenhum PATCH solto, nenhum restante)',
    g.filter(x => x.metodo === 'PATCH').length === 0 && restoDe(g).length === 0, g.map(x => x.metodo + ' ' + x.rota.slice(0, 40)).join(' | '));
  check('e o item continua na fila esperando', await page.evaluate(() => (_epFilaPendente.PEDREIRA || []).length === 1));
  // A 1ª tentativa chegou no banco e só a resposta se perdeu: o banco devolve 'ja_gravada'.
  await page.evaluate(async () => { window.__rpcResp = 'ja_gravada'; await _epProcessarFila(); window.__rpcResp = null; });
  g = await gravado();
  check('o reenvio usa o MESMO id de recebimento (o banco reconhece e não duplica)',
    rpcs(g).length === 2 && rpcs(g)[0].corpo.p_rec_id && rpcs(g)[0].corpo.p_rec_id === rpcs(g)[1].corpo.p_rec_id, rpcs(g).map(x => x.corpo.p_rec_id).join(' / '));
  check('"já gravada" NÃO é descartada como duplicata: segue e cria o restante', restoDe(g).length === 1 && !/outra sess/.test(await page.evaluate(() => window.__toast || '')));
  check('e a fila esvazia', await page.evaluate(() => (_epFilaPendente.PEDREIRA || []).length === 0));
  // Outro aparelho já confirmou de verdade: aí sim descarta, sem criar restante.
  await preparar([PROV()]);
  await page.evaluate(async () => { window.__rpcResp = 'outra_sessao'; document.getElementById('ep_qtd_prov-1').value = '6'; document.getElementById('ep_parc_prov-1').checked = true; confirmarEntrega('prov-1'); await _epProcessarFila(); window.__rpcResp = null; });
  g = await gravado();
  check('confirmada por outro aparelho → descarta sem duplicar e sem criar restante', restoDe(g).length === 0 && await page.evaluate(() => (_epFilaPendente.PEDREIRA || []).length === 0 && /outra sess/.test(window.__toast || '')));

  // ── 6. O restante chega depois ───────────────────────────────────────────────────────
  const RESTO = PROV({ id: 'resto-1', parcial_origem: 'prov-1', qtd_prevista: 4, valor_previsto: 200 });
  await preparar([RESTO]);
  await page.evaluate(async () => { confirmarEntrega('resto-1'); await _epProcessarFila(); });
  g = await gravado();
  check('restante que chega: reivindica com a data de HOJE (dia em que chegou)',
    claimDe(g) && claimDe(g).data_entrega === '2026-11-05' && claimDe(g).status === 'RECEBIDO_OK', JSON.stringify(claimDe(g)));
  check('e soma: grava 4 kg recebidos, marcado como restante de parcial',
    Number(recDe(g).qtd_recebida) === 4 && /RESTANTE DE ENTREGA PARCIAL/.test(recDe(g).observacao || ''), JSON.stringify(recDe(g)));
  check('a carne do restante entra no dia em que chegou (05/11), não no da 1ª parte',
    (await page.evaluate(() => window.__carne)).some(c => c.data_entrega === '2026-11-05'));

  // ── 7. O restante não vai chegar: finalizar ──────────────────────────────────────────
  await preparar([RESTO]);
  await page.evaluate(() => { _epNotaPorForn = {}; });                 // sem nota nenhuma hoje
  await page.evaluate(async () => { encerrarRestanteEntrega('resto-1'); await _epProcessarFila(); });
  g = await gravado();
  const rec7 = recDe(g);
  check('finalizar: o restante fecha como DIVERGÊNCIA', claimDe(g) && claimDe(g).status === 'DIVERGENCIA');
  check('com 0 recebido e a falta (-4) registrada',
    rec7 && Number(rec7.qtd_recebida) === 0 && Number(rec7.diferenca_qtd) === -4 && Number(rec7.valor_recebido) === 0, JSON.stringify(rec7));
  check('sem pedir nota (não chegou mercadoria)', rec7 && rec7.nota_numero === null && !(await page.evaluate(() => !!document.getElementById('modalNotaEntrega'))));
  check('e marcado como "restante não entregue"', rec7 && /RESTANTE NÃO ENTREGUE: 4 kg/.test(rec7.observacao || ''), rec7 && rec7.observacao);
  const semBotao = await page.evaluate(() => { provisoesEntrega = [Object.assign({}, provisoesEntrega[0], { id: 'x', parcial_origem: null })]; _epFilaPendente = {}; encerrarRestanteEntrega('x'); return (_epFilaPendente.PEDREIRA || []).length; });
  check('item que não é restante de parcial não pode ser "finalizado" assim', semBotao === 0);

  // ── 8. Troca de fornecedor ───────────────────────────────────────────────────────────
  const DESC = PROV({ id: 'desc-1', fornecedor: 'DMIC', catalogo_id: 'cat-copo', qtd_prevista: 5, valor_previsto: 100, gn_catalogo: { produto: 'Copo Descartável 200 ml', und: 'cx' } });
  await preparar([DESC]);
  const modal = await page.evaluate(() => {
    abrirTrocaFornecedorEntrega('desc-1');
    const m = document.getElementById('modalTrocaForn');
    const opcoes = Array.from(m.querySelectorAll('button[data-forn]')).map(b => b.dataset.forn);
    m.remove();
    return opcoes;
  });
  check('troca: oferece só descartáveis (IEV, JOBAL, MULTIPLAS, TPO)',
    JSON.stringify(modal) === JSON.stringify(['IEV', 'JOBAL', 'MULTIPLAS', 'TPO']), JSON.stringify(modal));
  await page.evaluate(async () => { await _epAplicarTrocaForn('desc-1', 'IEV'); });
  g = await gravado();
  const patch8 = g.find(x => x.metodo === 'PATCH');
  check('troca grava fornecedor_entregue = IEV, só enquanto AGUARDANDO',
    patch8 && patch8.corpo.fornecedor_entregue === 'IEV' && /status=eq\.AGUARDANDO/.test(patch8.rota) && !('fornecedor' in patch8.corpo), JSON.stringify(patch8));
  const pos = await page.evaluate(() => ({ forn: _epForn(provisoesEntrega[0]), pedido: provisoesEntrega[0].fornecedor, ressalva: _epRessalvaForn(provisoesEntrega[0]) }));
  check('o item passa a contar como IEV e o fornecedor do PEDIDO continua DMIC', pos.forn === 'IEV' && pos.pedido === 'DMIC');
  check('a ressalva diz os dois', pos.ressalva === 'Pedido em DMIC · entregue por IEV', pos.ressalva);
  const notaForn = await page.evaluate(() => { _epNotaPorForn = {}; abrirModalNotaEntrega('desc-1'); const m = document.getElementById('modalNotaEntrega'); const f = m && m.dataset.fornecedor; if (m) m.remove(); return f; });
  check('a nota pedida é a da IEV (quem entregou), não a da DMIC', notaForn === 'IEV', notaForn);
  await page.evaluate(async () => { _epNotaSet('IEV', '777', 100); window.__gravado = []; confirmarEntrega('desc-1'); await _epProcessarFila(); });
  g = await gravado();
  check('o recebimento leva a nota da IEV e a ressalva da troca',
    recDe(g) && recDe(g).nota_numero === '777' && /FORNECEDOR TROCADO: Pedido em DMIC · entregue por IEV/.test(recDe(g).observacao || ''), JSON.stringify(recDe(g)));
  const conf8 = await page.evaluate(() => window.__confirmTxt);
  check('o "tem certeza" mostra a troca', /entregue por IEV/.test(conf8));
  // Tipo errado é barrado mesmo chamando a função direto.
  await preparar([DESC]);
  await page.evaluate(async () => { await _epAplicarTrocaForn('desc-1', 'DIFERENCIAL'); });
  check('trocar descartável por fornecedor de limpeza (DIFERENCIAL) é barrado', (await gravado()).length === 0);
  await page.evaluate(async () => { await _epAplicarTrocaForn('desc-1', 'IEV'); await _epAplicarTrocaForn('desc-1', 'DMIC'); });
  g = await gravado();
  check('voltar pro fornecedor do pedido limpa a troca (null)', g.length === 2 && g[1].corpo.fornecedor_entregue === null && await page.evaluate(() => _epForn(provisoesEntrega[0]) === 'DMIC'));
  // JBS/Nogmix
  const opJbs = await page.evaluate(() => { provisoesEntrega = [Object.assign({}, provisoesEntrega[0], { id: 'j', fornecedor: 'NOGMIX - JBS' })]; abrirTrocaFornecedorEntrega('j'); const m = document.getElementById('modalTrocaForn'); const o = Array.from(m.querySelectorAll('button[data-forn]')).map(b => b.dataset.forn); m.remove(); return o; });
  check('carnes: NOGMIX - JBS pode virar JBS, NOGMIX ou NOGMIX MATHEUS', JSON.stringify(opJbs) === JSON.stringify(['JBS', 'NOGMIX', 'NOGMIX MATHEUS']), JSON.stringify(opJbs));
  // Sertanorte/Brasil Típico (06/11/2026): manteiga de garrafa e similares.
  const opSerta = await page.evaluate(() => { provisoesEntrega = [Object.assign({}, provisoesEntrega[0], { id: 's', fornecedor: 'SERTANORTE', fornecedor_entregue: null })]; abrirTrocaFornecedorEntrega('s'); const m = document.getElementById('modalTrocaForn'); const o = Array.from(m.querySelectorAll('button[data-forn]')).map(b => b.dataset.forn); m.remove(); return o; });
  check('Sertanorte pode virar Brasil Típico', JSON.stringify(opSerta) === JSON.stringify(['BRASIL TÍPICO']), JSON.stringify(opSerta));
  check('e o nome vem reconhecido com caixa/espaço diferentes ("sertanorte ", "Brasil Típico")',
    await page.evaluate(() => !!_epGrupoSubst('sertanorte ') && _epGrupoSubst('Brasil Típico') === _epGrupoSubst('SERTANORTE')));
  check('Sertanorte não troca com carne nem descartável', await page.evaluate(() => !_epGrupoSubst('SERTANORTE').fornecedores.includes('JBS') && !_epGrupoSubst('SERTANORTE').fornecedores.includes('DMIC')));
  await page.evaluate(async () => { await _epAplicarTrocaForn('s', 'BRASIL TÍPICO'); });
  g = await gravado();
  check('a troca grava "entregue por BRASIL TÍPICO" mantendo o pedido no SERTANORTE',
    g.length && g[g.length - 1].corpo.fornecedor_entregue === 'BRASIL TÍPICO' &&
    await page.evaluate(() => _epForn(provisoesEntrega[0]) === 'BRASIL TÍPICO' && /Pedido em SERTANORTE · entregue por BRASIL TÍPICO/.test(_epRessalvaForn(provisoesEntrega[0]))), JSON.stringify(g[g.length - 1]));
  check('fornecedor fora da lista (FRESCATO, PEIXE) não tem troca', await page.evaluate(() => _epGrupoSubst('FRESCATO') === null && _epGrupoSubst('DIFERENCIAL') === null));
  check('nome com espaço/caixa diferente é reconhecido', await page.evaluate(() => !!_epGrupoSubst('  nogmix  -  jbs ')));
  // Top Alto/Nutrimax (09/11/2026): SÓ a Margarina Balde 15 L (item 187; em SP o item 1187,
  // que aponta pro 187 por origem_item_id). Os dois vendem gim, batata, açúcar, feijão —
  // nada disso pode ganhar a troca.
  const opMarg = await page.evaluate(() => { provisoesEntrega = [Object.assign({}, provisoesEntrega[0], { id: 'm', fornecedor: 'TOP ALTO', fornecedor_entregue: null, gn_catalogo: { produto: 'Margarina Balde 15 L', und: 'BB', item_id: 187, origem_item_id: null } })]; abrirTrocaFornecedorEntrega('m'); const m = document.getElementById('modalTrocaForn'); const o = Array.from(m.querySelectorAll('button[data-forn]')).map(b => b.dataset.forn); m.remove(); return o; });
  check('Margarina Balde 15 L da Top Alto pode virar Nutrimax ou GRF (17/12)', JSON.stringify(opMarg) === JSON.stringify(['NUTRIMAX', 'GRF']), JSON.stringify(opMarg));
  check('GRF só troca a margarina: outro item do GRF não ganha o botão; pedido no GRF volta pra Top Alto/Nutrimax',
    await page.evaluate(() => !_epGrupoSubst('GRF', { gn_catalogo: { item_id: 164 } }) && !_epGrupoSubst('GRF') &&
      JSON.stringify(_epGrupoSubst('GRF', { gn_catalogo: { item_id: 187 } }).fornecedores) === JSON.stringify(['TOP ALTO', 'NUTRIMAX', 'GRF'])));
  await page.evaluate(async () => { await _epAplicarTrocaForn('m', 'NUTRIMAX'); });
  g = await gravado();
  check('a troca grava "entregue por NUTRIMAX" mantendo o pedido na TOP ALTO',
    g.length && g[g.length - 1].corpo.fornecedor_entregue === 'NUTRIMAX' &&
    await page.evaluate(() => /Pedido em TOP ALTO · entregue por NUTRIMAX/.test(_epRessalvaForn(provisoesEntrega[0]))), JSON.stringify(g[g.length - 1]));
  check('em SP a margarina (item 1187, origem 187) também troca',
    await page.evaluate(() => !!_epGrupoSubst('TOP ALTO', { gn_catalogo: { item_id: 1187, origem_item_id: 187 } })));
  check('batata e gim da Top Alto NÃO ganham a troca pela Nutrimax',
    await page.evaluate(() => !_epGrupoSubst('TOP ALTO', { gn_catalogo: { produto: 'Batata Palito 9 mm Cx 10 Kg', item_id: 199 } })
      && !_epGrupoSubst('TOP ALTO', { gn_catalogo: { produto: 'Gim Beefeter garrafa 700ml', item_id: 31 } })));
  check('açúcar e feijão da Nutrimax NÃO ganham a troca pela Top Alto',
    await page.evaluate(() => !_epGrupoSubst('NUTRIMAX', { gn_catalogo: { item_id: 164 } }) && !_epGrupoSubst('NUTRIMAX', { gn_catalogo: { item_id: 121 } })));
  check('sem saber o item, grupo restrito não casa', await page.evaluate(() => _epGrupoSubst('TOP ALTO') === null));
  // Rio Quality/Arcofood (13/11/2026): SÓ o açúcar sachê (item 165).
  const opAcuc = await page.evaluate(() => { provisoesEntrega = [Object.assign({}, provisoesEntrega[0], { id: 'a', fornecedor: 'RIO', fornecedor_entregue: null, gn_catalogo: { produto: 'açucar  sache', und: 'CX', item_id: 165, origem_item_id: null } })]; abrirTrocaFornecedorEntrega('a'); const m = document.getElementById('modalTrocaForn'); const o = Array.from(m.querySelectorAll('button[data-forn]')).map(b => b.dataset.forn); m.remove(); return o; });
  check('açúcar sachê da RIO (Rio Quality) pode virar ARCO (Arcofood)', JSON.stringify(opAcuc) === JSON.stringify(['ARCO']), JSON.stringify(opAcuc));
  await page.evaluate(async () => { window.__gravado = []; await _epAplicarTrocaForn('a', 'ARCO'); });
  const gA = await gravado();
  check('…grava "entregue por ARCO" mantendo o pedido na RIO', gA.length && gA[gA.length - 1].corpo.fornecedor_entregue === 'ARCO' &&
    await page.evaluate(() => /Pedido em RIO · entregue por ARCO/.test(_epRessalvaForn(provisoesEntrega[0]))), JSON.stringify(gA[gA.length - 1]));
  check('…e a volta (pedido na ARCO, entregue pela RIO) também vale', await page.evaluate(() => !!_epGrupoSubst('ARCO', { gn_catalogo: { item_id: 165 } })));
  check('outros itens da ARCO (ketchup, knorr, sal) NÃO ganham a troca pela RIO',
    await page.evaluate(() => [170, 150, 163].every(i => !_epGrupoSubst('ARCO', { gn_catalogo: { item_id: i } }))));
  check('em SP (açúcar sachê da PMG, item 1165) nada muda', await page.evaluate(() => !_epGrupoSubst('PMG', { gn_catalogo: { item_id: 1165, origem_item_id: 165 } })));
  // 18/11/2026 (Nova América): "recebi pé de porco, lombo e costela pela Nogmix, mas no app
  // está Saudali/Ciacarne". Só os suínos salgados da Saudali ganham a troca pela Nogmix.
  const opPe = await page.evaluate(() => { provisoesEntrega = [Object.assign({}, provisoesEntrega[0], { id: 'pe', fornecedor: 'SAUDALI/CIACARNE', fornecedor_entregue: null, gn_catalogo: { produto: 'PÉ DE PORCO', und: 'KG', item_id: 505, origem_item_id: null } })]; abrirTrocaFornecedorEntrega('pe'); const m = document.getElementById('modalTrocaForn'); const o = Array.from(m.querySelectorAll('button[data-forn]')).map(b => b.dataset.forn); m.remove(); return o; });
  check('pé de porco da SAUDALI/CIACARNE pode virar SEARA ou NOGMIX - JBS (ou NOGMIX / JBS)', JSON.stringify(opPe) === JSON.stringify(['SEARA', 'NOGMIX - JBS', 'NOGMIX', 'JBS']), JSON.stringify(opPe));
  await page.evaluate(async () => { window.__gravado = []; await _epAplicarTrocaForn('pe', 'NOGMIX - JBS'); });
  const gPe = await gravado();
  check('…grava "entregue por NOGMIX - JBS" mantendo o pedido na Saudali', gPe.length && gPe[gPe.length - 1].corpo.fornecedor_entregue === 'NOGMIX - JBS'
    && await page.evaluate(() => /Pedido em SAUDALI\/CIACARNE · entregue por NOGMIX - JBS/.test(_epRessalvaForn(provisoesEntrega[0]))), JSON.stringify(gPe[gPe.length - 1]));
  // 27/11/2026: "o paio veio pela Seara e no app estava pela Saudali" — o paio ganha a Seara
  // (e mantém a Nogmix); os outros suínos não, e os outros itens da Seara também não.
  const opPaio = await page.evaluate(() => { provisoesEntrega = [Object.assign({}, provisoesEntrega[0], { id: 'paio', fornecedor: 'SAUDALI/CIACARNE', fornecedor_entregue: null, gn_catalogo: { produto: 'PAIO', und: 'KG', item_id: 398, origem_item_id: null } })]; abrirTrocaFornecedorEntrega('paio'); const m = document.getElementById('modalTrocaForn'); const o = Array.from(m.querySelectorAll('button[data-forn]')).map(b => b.dataset.forn); m.remove(); return o; });
  check('paio da SAUDALI/CIACARNE pode virar SEARA (e continua podendo ir pra Nogmix)', JSON.stringify(opPaio) === JSON.stringify(['SEARA', 'NOGMIX - JBS', 'NOGMIX', 'JBS']), JSON.stringify(opPaio));
  await page.evaluate(async () => { window.__gravado = []; await _epAplicarTrocaForn('paio', 'SEARA'); });
  const gPaio = await gravado();
  check('…grava "entregue por SEARA" mantendo o pedido na Saudali', gPaio.length && gPaio[gPaio.length - 1].corpo.fornecedor_entregue === 'SEARA'
    && await page.evaluate(() => /Pedido em SAUDALI\/CIACARNE · entregue por SEARA/.test(_epRessalvaForn(provisoesEntrega[0]))), JSON.stringify(gPaio[gPaio.length - 1]));
  // 27/11/2026: o dono liberou a Seara também pros outros suínos salgados da Saudali.
  check('…em SP o paio (1398) casa pela origem; lombo, costela, calabresa, orelha e pé também têm a Seara; outros itens da Seara NÃO ganham troca',
    await page.evaluate(() => !!_epGrupoSubst('SAUDALI/CIACARNE', { gn_catalogo: { item_id: 1398, origem_item_id: 398 } })
      && [395, 396, 397, 398, 501, 505].every(i => (_epGrupoSubst('SAUDALI/CIACARNE', { gn_catalogo: { item_id: i } }) || { fornecedores: [] }).fornecedores.includes('SEARA'))
      && !_epGrupoSubst('SEARA', { gn_catalogo: { item_id: 777 } })
      && !!_epGrupoSubst('SEARA', { gn_catalogo: { item_id: 395 } })));
  check('lombo, costela, calabresa, paio e orelha da Saudali também; em SP casam pela origem (calabresa 1397)',
    await page.evaluate(() => [395, 396, 397, 398, 501].every(i => (_epGrupoSubst('SAUDALI/CIACARNE', { gn_catalogo: { item_id: i } }) || {}).tipo === 'Suínos salgados (Saudali/Ciacarne ↔ Seara ↔ Nogmix)')
      && !!_epGrupoSubst('SAUDALI/CIACARNE', { gn_catalogo: { item_id: 1397, origem_item_id: 397 } })));
  check('carne bovina da Nogmix continua no grupo Carnes (troca com JBS/Nogmix Matheus, nunca com a Saudali)',
    await page.evaluate(() => { const g = _epGrupoSubst('NOGMIX - JBS', { gn_catalogo: { item_id: 999 } }); return g && g.tipo === 'Carnes (JBS/Nogmix)' && !g.fornecedores.includes('SAUDALI/CIACARNE'); }));
  check('item da Saudali fora da lista (filé mignon suíno, 229) não ganha troca', await page.evaluate(() => _epGrupoSubst('SAUDALI/CIACARNE', { gn_catalogo: { item_id: 229 } }) === null));
  // volta o item da margarina pro teste da batata logo abaixo
  await page.evaluate(() => { provisoesEntrega = [Object.assign({}, provisoesEntrega[0], { id: 'm', fornecedor: 'TOP ALTO', fornecedor_entregue: 'NUTRIMAX', gn_catalogo: { produto: 'Margarina Balde 15 L', und: 'BB', item_id: 187, origem_item_id: null } })]; });
  await page.evaluate(async () => { window.__gravado = []; await _epAplicarTrocaForn('m', 'TOP ALTO'); provisoesEntrega[0].gn_catalogo = { produto: 'Batata', item_id: 199 }; window.__gravado = []; await _epAplicarTrocaForn('m', 'NUTRIMAX'); });
  check('trocar a batata pela Nutrimax é barrado mesmo chamando direto', (await gravado()).length === 0);

  // ── 9. A tela de verdade ─────────────────────────────────────────────────────────────
  const tela = await page.evaluate(() => {
    window.render = undefined;
    return null;
  });
  void tela;
  await page.goto('file://' + LOJAS);
  await page.waitForFunction(() => { try { return typeof confirmarEntrega === 'function' && typeof _epFilaPendente !== 'undefined' && typeof provisoesEntrega !== 'undefined'; } catch (e) { return false; } }, { timeout: 20000 });
  const html = await page.evaluate(() => {
    loja = 'PEDREIRA'; usuarioAtual = { nome: 'Luiz', cargo: 'estoquista' };
    try { lojaForcada = 'PEDREIRA'; } catch (e) {}
    _epFilaPendente = {}; _epConfirmadosSessao = {}; provisoesHistorico = [];
    provisoesEntrega = [
      { id: 'a', fornecedor: 'DMIC', fornecedor_entregue: 'IEV', parcial_origem: null, qtd_prevista: 5, valor_previsto: 100, status: 'AGUARDANDO', data_entrega: '2026-11-05', gn_catalogo: { produto: 'Copo 200', und: 'cx' } },
      { id: 'b', fornecedor: 'NOGMIX - JBS', parcial_origem: 'p0', qtd_prevista: 4, valor_previsto: 200, status: 'AGUARDANDO', data_entrega: '2026-11-05', gn_catalogo: { produto: 'Carne de Sol', und: 'kg' } },
      { id: 'c', fornecedor: 'FRESCATO', parcial_origem: null, qtd_prevista: 1, valor_previsto: 10, status: 'AGUARDANDO', data_entrega: '2026-11-05', gn_catalogo: { produto: 'Tilápia', und: 'cx' } },
    ];
    tab = 'entrega';
    document.querySelectorAll('.ep-grupo').forEach(e => e.remove());
    render();
    document.querySelectorAll('.ep-grupo').forEach(e => e.classList.add('aberto'));
    const grupos = Array.from(document.querySelectorAll('.ep-grupo .ep-grupo-nome')).map(e => e.textContent.trim());
    const t = document.body.innerText;
    return { grupos, t, parc: ['a', 'b', 'c'].map(i => !!document.getElementById('ep_parc_' + i)), body: document.body.innerHTML };
  });
  check('tela: o item trocado aparece no grupo da IEV, não no da DMIC', html.grupos.includes('IEV') && !html.grupos.includes('DMIC'), JSON.stringify(html.grupos));
  check('tela: a ressalva aparece no item', /Pedido em DMIC · entregue por IEV/.test(html.body));
  check('tela: todo item pendente tem a opção "Entrega parcial"', html.parc.every(Boolean), JSON.stringify(html.parc));
  check('tela: o restante tem o aviso e o botão Finalizar', /Restante de entrega parcial/.test(html.body) && /encerrarRestanteEntrega\('b'\)/.test(html.body) && !/encerrarRestanteEntrega\('a'\)/.test(html.body));
  check('tela: troca só aparece pra quem tem substituto (não na FRESCATO)',
    /abrirTrocaFornecedorEntrega\('a'\)/.test(html.body) && /abrirTrocaFornecedorEntrega\('b'\)/.test(html.body) && !/abrirTrocaFornecedorEntrega\('c'\)/.test(html.body));

  // ── 10. Aba Notas ────────────────────────────────────────────────────────────────────
  const notas = await page.evaluate(() => {
    const rows = [
      { id: 'n1', fornecedor: 'NOGMIX - JBS', status: 'RECEBIDO_OK', atualizado_em: '2026-11-03T10:00:00Z', gn_recebimentos: [{ nota_numero: '555', nota_valor: 300, valor_recebido: 300, validado_em: '2026-11-03T10:00:00Z', observacao: 'ENTREGA PARCIAL: 6 de 10 kg (restante 4 pendente)' }] },
      { id: 'n2', fornecedor: 'NOGMIX - JBS', parcial_origem: 'n1', status: 'DIVERGENCIA', atualizado_em: '2026-11-05T10:00:00Z', gn_recebimentos: [{ nota_numero: null, qtd_recebida: 0, valor_recebido: 0, validado_em: '2026-11-05T10:00:00Z', observacao: 'RESTANTE NÃO ENTREGUE: 4 kg — finalizado por Luiz' }] },
      { id: 'n3', fornecedor: 'DMIC', fornecedor_entregue: 'IEV', status: 'RECEBIDO_OK', atualizado_em: '2026-11-05T10:00:00Z', gn_recebimentos: [{ nota_numero: '777', valor_recebido: 100, validado_em: '2026-11-05T10:00:00Z', observacao: 'FORNECEDOR TROCADO: Pedido em DMIC · entregue por IEV' }] },
    ];
    const gs = _epAgruparNotas(rows);
    const lista = Array.isArray(gs) ? gs : Object.values(gs);
    return lista.map(x => ({ numero: x.numero, forn: x.fornecedor, obs: x.obs, n: x.itens.length }));
  });
  check('notas: o restante finalizado sem chegar NÃO vira "sem nota registrada"', !notas.some(n => !n.numero), JSON.stringify(notas));
  check('notas: a nota 777 fica na IEV (quem entregou)', notas.some(n => n.numero === '777' && n.forn === 'IEV'), JSON.stringify(notas));
  check('notas: "entrega parcial" de um item não aparece como observação da nota inteira', notas.every(n => !/PARCIAL|TROCADO/.test(n.obs || '')), JSON.stringify(notas));

  check('nenhum erro de JavaScript no app Lojas', erros.length === 0, erros.join(' | '));

  // ── 11. App Pedidos: a ressalva aparece pro Compras ──────────────────────────────────
  const pp = await ctx.newPage();
  const errosP = [];
  pp.on('pageerror', e => errosP.push(String(e.message)));
  await pp.goto('file://' + PEDIDOS);
  await pp.waitForFunction(() => { try { return typeof _provRessalvasHtml === 'function'; } catch (e) { return false; } }, { timeout: 20000 });
  const ped = await pp.evaluate(() => ({
    troca: _provRessalvasHtml({ fornecedor: 'DMIC', fornecedor_entregue: 'IEV', status: 'RECEBIDO_OK' }, null),
    mesmo: _provRessalvasHtml({ fornecedor: 'DMIC', fornecedor_entregue: 'dmic', status: 'RECEBIDO_OK' }, null),
    parcial: _provRessalvasHtml({ fornecedor: 'JBS', status: 'RECEBIDO_OK' }, { observacao: 'ENTREGA PARCIAL: 6 de 10 kg (restante 4 pendente)' }),
    resto: _provRessalvasHtml({ fornecedor: 'JBS', parcial_origem: 'x', status: 'AGUARDANDO' }, null),
    fim: _provRessalvasHtml({ fornecedor: 'JBS', parcial_origem: 'x', status: 'DIVERGENCIA' }, { observacao: 'RESTANTE NÃO ENTREGUE: 4 kg — finalizado por Luiz' }),
    nada: _provRessalvasHtml({ fornecedor: 'JBS', status: 'RECEBIDO_OK' }, { observacao: 'SEM NOTA: x' }),
  }));
  check('Pedidos: mostra "Entregue por IEV (pedido em DMIC)"', /Entregue por IEV \(pedido em DMIC\)/.test(ped.troca), ped.troca);
  check('Pedidos: sem ressalva quando o "entregue" é o mesmo fornecedor', ped.mesmo === '');
  check('Pedidos: mostra a entrega parcial', /ENTREGA PARCIAL: 6 de 10 kg/.test(ped.parcial));
  check('Pedidos: restante aguardando aparece como tal', /aguardando chegar/.test(ped.resto));
  check('Pedidos: restante finalizado aparece como "não chegou"', /não chegou/.test(ped.fim));
  check('Pedidos: item comum não ganha ressalva', ped.nada === '');

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
