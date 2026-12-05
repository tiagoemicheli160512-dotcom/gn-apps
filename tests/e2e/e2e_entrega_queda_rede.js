// App Lojas › Entrega: rede cai no meio da confirmação (04/12/2026). Caso real: Nova América
// confirmou 100 kg de aipim e depois o restante de 350 kg; o pedido ficou RECEBIDO_OK mas sem
// gn_recebimentos, e o Painel › Estoque › Semana só via os 100 kg. Eram duas chamadas
// (marca recebido, depois grava o recebimento); quando a resposta da primeira se perdia, o
// reenvio achava a linha já marcada, tratava como "outro aparelho" e DESCARTAVA. 40 casos.
//
// Este teste roda o fluxo de verdade (confirmar → fila → banco) contra um banco simulado COM
// ESTADO, que aplica a gravação e só então "perde" a resposta. Cobra o resultado no banco:
// cada entrega confirmada termina com exatamente UM recebimento — nunca zero, nunca dois.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-02T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof confirmarEntrega === 'function' && typeof _epProcessarFila === 'function'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }

  // Banco simulado: provisões + recebimentos, com as regras das duas formas de gravar —
  // a antiga (PATCH condicional + POST) e a rpc gn_entrega_confirmar (mesma lógica do SQL).
  // perder = { 'rota': n } → aplica a gravação e lança erro de rede, n vezes.
  const preparar = (provs, perder) => page.evaluate(({ provs, perder }) => {
    loja = 'NOVA AMERICA';
    usuarioAtual = { nome: 'Júlia', cargo: 'estoquista' };
    provisoesEntrega = provs.map(p => Object.assign({}, p));
    _epNotaPorForn = {}; _epFilaPendente = {}; _epConfirmadosSessao = {};
    if (_epFilaRetryTimer) { clearTimeout(_epFilaRetryTimer); _epFilaRetryTimer = null; }
    const db = window.__db = { prov: {}, rec: [] };
    provs.forEach(p => { db.prov[p.id] = Object.assign({}, p); });
    window.__perder = Object.assign({}, perder || {});
    const perde = chave => { if (window.__perder[chave] > 0) { window.__perder[chave]--; throw new Error('Tempo de conexão esgotado.'); } };
    sbRequest = async (rota, opt) => {
      const metodo = (opt && opt.method) || 'GET', corpo = opt && opt.body ? JSON.parse(opt.body) : null;
      let m;
      if (rota === 'rpc/gn_entrega_confirmar') {
        const p = db.prov[corpo.p_prov]; let r;
        if (!p) r = 'nao_existe';
        else if (db.rec.some(x => x.id === corpo.p_rec_id)) r = 'ja_gravada';
        else if (db.rec.some(x => x.provisao_id === corpo.p_prov)) r = 'outra_sessao';
        else if (p.status !== 'AGUARDANDO' && p.status !== 'RECEBIDO_OK' && p.status !== 'DIVERGENCIA') r = 'status_' + p.status;
        else {
          const era = p.status;
          if (era === 'AGUARDANDO') {
            p.status = corpo.p_status;
            if (corpo.p_qtd_prevista != null) p.qtd_prevista = corpo.p_qtd_prevista;
            if (corpo.p_valor_previsto != null) p.valor_previsto = corpo.p_valor_previsto;
            if (corpo.p_data_entrega != null) p.data_entrega = corpo.p_data_entrega;
          }
          db.rec.push({ id: corpo.p_rec_id, provisao_id: corpo.p_prov, qtd_recebida: corpo.p_qtd_recebida });
          r = era === 'AGUARDANDO' ? 'ok' : 'recuperada';
        }
        perde('rpc'); return r;
      }
      if (metodo === 'PATCH' && (m = rota.match(/^gn_provisoes\?id=eq\.([^&]+)&status=eq\.AGUARDANDO$/))) {
        const p = db.prov[m[1]];
        if (!p || p.status !== 'AGUARDANDO') { perde('claim'); return []; }
        Object.assign(p, corpo); perde('claim'); return [{ id: p.id }];
      }
      if (metodo === 'PATCH' && (m = rota.match(/^gn_provisoes\?id=eq\.([^&]+)$/))) { perde('volta'); Object.assign(db.prov[m[1]] || {}, corpo); return []; }
      if (metodo === 'POST' && rota === 'gn_recebimentos') { db.rec.push({ id: 'r' + db.rec.length, provisao_id: corpo.provisao_id, qtd_recebida: corpo.qtd_recebida }); perde('rec'); return []; }
      if (metodo === 'POST' && /^gn_provisoes\?on_conflict=id/.test(rota)) { if (!db.prov[corpo.id]) db.prov[corpo.id] = Object.assign({}, corpo); return []; }
      return [];
    };
    _epFilaSalvar = () => {}; render = () => {}; _renderNoFundo = () => {};
    showToast = t => { window.__toast = t; }; carregarEntregas = async () => {};
    _lancarCarneEntregaNoChecklist = () => {}; confirm = () => true;
    _epNotaSet('HUMBERTO', '4321', 2310);
    provs.forEach(p => ['ep_qtd_', 'ep_val_'].forEach(pre => {
      let el = document.getElementById(pre + p.id);
      if (!el) { el = document.createElement('input'); el.id = pre + p.id; document.body.appendChild(el); }
      el.value = pre === 'ep_qtd_' ? String(p.qtd_prevista) : String(p.valor_previsto);
    }));
    return true;
  }, { provs, perder });
  // Reenvia até a fila esvaziar (como o retry de 8 s faria), no máximo 5 vezes.
  const confirmarEReenviar = id => page.evaluate(async id => {
    confirmarEntrega(id);
    for (let i = 0; i < 6; i++) {
      await _epProcessarFila();
      if (_epFilaRetryTimer) { clearTimeout(_epFilaRetryTimer); _epFilaRetryTimer = null; }
      if (!(_epFilaPendente[loja] || []).length) break;
    }
    const db = window.__db;
    return { prov: db.prov[id], recs: db.rec.filter(r => r.provisao_id === id), fila: (_epFilaPendente[loja] || []).length, toast: window.__toast || '' };
  }, id);

  const AIPIM = { id: 'prov-aipim-350', pedido_id: 'ped-1', pedido_item_id: 'pi-1', catalogo_id: 'cat-aipim', loja_slug: 'nova_america',
    fornecedor: 'HUMBERTO', parcial_origem: 'prov-aipim-100', data_entrega: '2026-12-01', qtd_prevista: 350, valor_previsto: 2310,
    status: 'AGUARDANDO', gn_catalogo: { produto: 'Aipim Kg', und: 'KG' } };

  // 1. Caminho sem falha.
  await preparar([AIPIM]);
  let r = await confirmarEReenviar(AIPIM.id);
  check('sem falha de rede: entrega recebida com 1 recebimento de 350 kg', r.prov.status === 'RECEBIDO_OK' && r.recs.length === 1 && Number(r.recs[0].qtd_recebida) === 350, JSON.stringify(r));

  // 2. O caso do aipim: o banco gravou, a resposta se perdeu.
  await preparar([AIPIM], { claim: 1, rpc: 1 });
  r = await confirmarEReenviar(AIPIM.id);
  check('resposta perdida depois de gravar: a entrega NÃO fica recebida sem recebimento', !(r.prov.status !== 'AGUARDANDO' && r.recs.length === 0), JSON.stringify(r));
  check('e termina com exatamente 1 recebimento de 350 kg (nem zero, nem dois)', r.recs.length === 1 && Number(r.recs[0].qtd_recebida) === 350, JSON.stringify(r.recs));
  check('e não acusa "confirmada em outro aparelho" (foi este mesmo)', !/outra sess/i.test(r.toast), r.toast);
  check('e a fila esvazia', r.fila === 0, r.fila);

  // 3. A rede cai antes de chegar ao banco: nada gravado, depois grava uma vez.
  await preparar([AIPIM], { rec: 1, volta: 1 });
  r = await confirmarEReenviar(AIPIM.id);
  check('rede cai no meio: no fim, 1 recebimento só e entrega recebida', r.prov.status === 'RECEBIDO_OK' && r.recs.length === 1, JSON.stringify(r));

  // 4. Outro aparelho já confirmou de verdade: não duplica.
  await preparar([Object.assign({}, AIPIM, { status: 'RECEBIDO_OK' })]);
  await page.evaluate(() => { window.__db.rec.push({ id: 'de-outro', provisao_id: 'prov-aipim-350', qtd_recebida: 350 }); provisoesEntrega[0].status = 'AGUARDANDO'; });
  r = await confirmarEReenviar(AIPIM.id);
  check('confirmada em outro aparelho: continua com 1 recebimento só', r.recs.length === 1 && r.recs[0].id === 'de-outro', JSON.stringify(r.recs));

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
