// 🚨 Pedido urgente (10/12/2026). O Matheus pede na segunda alguns itens pra chegar na terça,
// e o pedido principal só sai na terça depois da conferência — esse de segunda era feito por
// fora do app, não virava provisão e aparecia como sobra na contagem.
//
// Decisões do dono: mostrar junto no principal, sem mover nada; só Compras e mestre lançam;
// entrega padrão amanhã, editável.
//
// Roda o app Pedidos inteiro contra um banco falso COM ESTADO (pedidos, itens e provisões
// gravados ficam lá) e cobra:
//  · a aba só aparece pra compras/mestre; gerente não entra nem por setTab;
//  · abrir cria um pedido SEPARADO (regiao URGENTE, um por dia) e nunca encosta no semanal;
//  · quantidade digitada no semanal e ainda no debounce grava no SEMANAL ao trocar de aba;
//  · confirmar pergunta a data (padrão amanhã), grava provisões com ela e fecha o pedido na
//    semana do dia do pedido;
//  · de volta ao principal: o semanal volta intacto e mostra "🚨 Urg: N" por item e loja;
//  · SP vai pra URGENTE_SP;
//  · no app Lojas, a entrega do pedido urgente aparece marcada "🚨 Pedido urgente".
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

// ── banco falso com estado ────────────────────────────────────────────────────────────
function novoBanco() {
  const t = {
    gn_pedidos: [{ id: 'ped-sem', data_pedido: '2026-12-07', semana_inicio: '2026-12-07', regiao: 'RJ', status: 'RASCUNHO', criado_em: '2026-12-07T08:00:00Z' }],
    gn_pedido_itens: [{ id: 'it-sem-1', pedido_id: 'ped-sem', catalogo_id: 'c-coca', loja_slug: 'bangu', qtd_pedida: 30, custo_unitario: 50 }],
    gn_provisoes: [],
    gn_lojas_pedido: [
      { slug_pedido: 'bangu', nome_display: 'Bangu', regiao: 'RJ', ativo: true, ordem: 1 },
      { slug_pedido: 'caxias', nome_display: 'Caxias', regiao: 'RJ', ativo: true, ordem: 2 },
      { slug_pedido: 'itaquera', nome_display: 'Itaquera', regiao: 'SP', ativo: true, ordem: 1 },
    ],
    gn_catalogo: [
      { id: 'c-coca', produto: 'Coca Cola Lata', grupo: 'BEBIDAS', fornecedor: 'COCA COLA', und: 'CX', custo: 50, ativo: true, regiao: 'RJ' },
      { id: 'c-alface', produto: 'Alface', grupo: 'HORTIFRUTI', fornecedor: 'HORTA', und: 'UND', custo: 2, ativo: true, regiao: 'RJ' },
      { id: 'c-coca-sp', produto: 'Coca Cola Lata', grupo: 'BEBIDAS', fornecedor: 'COCA COLA SP', und: 'CX', custo: 55, ativo: true, regiao: 'SP' },
    ],
    gn_fornecedores: [{ nome: 'COCA COLA', dias_entrega: ['QUA'] }, { nome: 'COCA COLA SP', dias_entrega: ['QUA'] }],
  };
  let seq = 1;
  return { t, novoId: () => 'novo-' + (seq++) };
}
function casa(row, k, v) {
  const val = row[k];
  const m = /^(not\.)?(eq|neq|gte|gt|lte|lt|in|is|ilike)\.(.*)$/.exec(v);
  if (!m) return true;
  const [, neg, op, arg] = m;
  let r;
  if (op === 'eq') r = String(val) === arg;
  else if (op === 'neq') r = String(val) !== arg;
  else if (op === 'gte') r = val != null && String(val) >= arg;
  else if (op === 'gt') r = val != null && String(val) > arg;
  else if (op === 'lte') r = val != null && String(val) <= arg;
  else if (op === 'lt') r = val != null && String(val) < arg;
  else if (op === 'in') r = arg.replace(/^\(|\)$/g, '').split(',').map(x => x.replace(/^"|"$/g, '')).includes(String(val));
  else if (op === 'is') r = arg === 'null' ? val == null : true;
  else r = true;
  return neg ? !r : r;
}
function filtra(rows, params) {
  return rows.filter(row => {
    for (const [k, v] of params) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
      if (k === 'or') {
        const conds = v.replace(/^\(|\)$/g, '').split(',');
        if (conds.some(c => /^and\(/.test(c))) continue;
        if (!conds.some(c => { const i = c.indexOf('.'); return casa(row, c.slice(0, i), c.slice(i + 1)); })) return false;
        continue;
      }
      if (!casa(row, k, v)) return false;
    }
    return true;
  });
}

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const banco = novoBanco();
  const escritas = [];
  const abrir = async (sessao) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 950 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-07T09:00:00-03:00');   // segunda
    await ctx.addInitScript(s => {
      try { localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ id: 'u1', loja: 'GERAL', permissoes: { pedidos: true }, ts: Date.now() }, s))); } catch (e) {}
    }, sessao);
    await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', r => r.continue());
    await ctx.route('**/rest/v1/**', async route => {
      const req = route.request();
      const url = new URL(req.url());
      const tabela = url.pathname.split('/rest/v1/')[1];
      const params = [...url.searchParams.entries()];
      const umSo = /vnd\.pgrst\.object/.test(req.headers()['accept'] || '');
      const linhas = banco.t[tabela];
      const resp = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (!linhas) return resp(umSo ? null : []);
      const m = req.method();
      if (m === 'GET' || m === 'HEAD') {
        let out = filtra(linhas, params);
        const ord = url.searchParams.get('order');
        if (ord && /criado_em/.test(ord)) out = out.slice().sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)) * (/desc/.test(ord) ? -1 : 1));
        const lim = url.searchParams.get('limit'); if (lim) out = out.slice(0, +lim);
        return resp(umSo ? (out[0] || null) : out);
      }
      if (m === 'POST') {
        let body = JSON.parse(req.postData() || '[]'); if (!Array.isArray(body)) body = [body];
        const conflito = url.searchParams.get('on_conflict');
        const feitas = body.map(b => {
          if (conflito) {
            const cols = conflito.split(',');
            const ja = linhas.find(r => cols.every(c => String(r[c]) === String(b[c])));
            if (ja) { Object.assign(ja, b); return ja; }
          }
          const nova = Object.assign({ id: banco.novoId(), criado_em: new Date(Date.now() + linhas.length).toISOString() }, b);
          linhas.push(nova); return nova;
        });
        escritas.push({ m, tabela, body });
        return resp(umSo ? feitas[0] : feitas, 201);
      }
      if (m === 'PATCH') {
        const body = JSON.parse(req.postData() || '{}');
        const alvo = filtra(linhas, params); alvo.forEach(r => Object.assign(r, body));
        escritas.push({ m, tabela, body, params });
        return resp(umSo ? (alvo[0] || null) : alvo);
      }
      if (m === 'DELETE') {
        const alvo = filtra(linhas, params); alvo.forEach(r => linhas.splice(linhas.indexOf(r), 1));
        escritas.push({ m, tabela, params });
        return resp(alvo);
      }
      return resp([]);
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => page.__erros.push(String(e.message || e)));
    page.__erros = [];
    page.__dialogos = [];
    page.on('dialog', d => { page.__dialogos.push(d.message()); d.accept(); });
    await page.goto('file://' + PEDIDOS);
    await CAMINHOS.esperarApp(page, ['S'], ['renderPedido', 'setTab']);
    await page.waitForFunction(() => { try { return !!S.pedidoAtual && document.getElementById('splash')?.style.display === 'none'; } catch (e) { return false; } }, null, { timeout: 25000 });
    return { ctx, page };
  };

  // ── 1. quem vê a aba ───────────────────────────────────────────────────────────────────
  const ger = await abrir({ nome: 'Fernando', cargo: 'gerente' });
  const temFn = await ger.page.evaluate(() => typeof carregarPedUrg === 'function');
  if (!temFn) {
    console.log('FALHOU: a aba 🚨 Urgente não existe neste arquivo (contraprova esperada — é nova)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  const vGer = await ger.page.evaluate(async () => {
    const vis = [...document.querySelectorAll('[data-sidebar-tab="urgente"],.nav-btn[data-tab="urgente"]')].some(b => b.style.display !== 'none');
    await setTab('urgente');
    return { vis, tab: S.tab };
  });
  check('gerente: a aba 🚨 Urgente fica escondida e setTab("urgente") não entra', !vGer.vis && vGer.tab !== 'urgente', vGer);
  await ger.ctx.close();

  // Liberação por pessoa: administrador com 'urgente' na lista de abas (Eduardo) entra; outro
  // administrador sem a aba na lista (abas restritas ou "todas" = nula) não.
  for (const [nome, abas, espera] of [['Eduardo', ['pedido', 'edu', 'urgente'], true], ['Alan', null, false], ['Outro', ['pedido', 'edu'], false]]) {
    const a = await abrir({ nome, cargo: 'administrador', permissoes: { pedidos: true, pedidos_abas: abas } });
    const v = await a.page.evaluate(async () => {
      const vis = [...document.querySelectorAll('[data-sidebar-tab="urgente"],.nav-btn[data-tab="urgente"]')].some(b => b.style.display !== 'none');
      await setTab('urgente');
      return { vis, tab: S.tab };
    });
    check(`administrador ${nome} (abas ${JSON.stringify(abas)}): ${espera ? 'vê e entra na' : 'não vê nem entra na'} aba 🚨 Urgente`, v.vis === espera && (v.tab === 'urgente') === espera, v);
    await a.ctx.close();
  }

  const { ctx, page } = await abrir({ nome: 'Matheus', cargo: 'compras' });
  const vis = await page.evaluate(() => [...document.querySelectorAll('[data-sidebar-tab="urgente"],.nav-btn[data-tab="urgente"]')].every(b => b.style.display !== 'none'));
  check('compras: a aba 🚨 Urgente aparece (menu lateral e barra de baixo)', vis);

  // ── 2. quantidade no debounce do semanal + troca de aba ────────────────────────────────
  const r2 = await page.evaluate(async () => {
    const semanal = S.pedidoAtual.id;
    qtdChanged('c-coca', 'caxias', 50, '7');          // fica no debounce de 500ms
    await setTab('urgente');
    return { semanal, atual: S.pedidoAtual && S.pedidoAtual.id, html: document.getElementById('content').innerText };
  });
  const itCaxias = banco.t.gn_pedido_itens.find(i => i.catalogo_id === 'c-coca' && i.loja_slug === 'caxias');
  check('quantidade digitada no semanal e ainda no debounce grava no SEMANAL ao trocar pra Urgente', r2.semanal === 'ped-sem' && itCaxias && itCaxias.pedido_id === 'ped-sem' && +itCaxias.qtd_pedida === 7, { r2: r2.semanal, itCaxias });
  check('sem pedido urgente hoje: tela vazia com o botão "Abrir pedido urgente de hoje"', r2.atual === null && /Nenhum pedido urgente hoje/.test(r2.html) && !!(await page.$('#pedurg-criar')), r2.html.slice(0, 300));

  // ── 3. abrir o pedido urgente ──────────────────────────────────────────────────────────
  await page.click('#pedurg-criar');
  await page.waitForFunction(() => S.pedidoAtual && S.pedidoAtual.regiao === 'URGENTE' && !!document.querySelector('#content .pedido-bar'), null, { timeout: 10000 });
  const urg = banco.t.gn_pedidos.filter(p => p.regiao === 'URGENTE');
  check('cria UM pedido separado: regiao URGENTE, RASCUNHO, dia 07/12, semana 07/12, quem abriu', urg.length === 1 && urg[0].status === 'RASCUNHO' && urg[0].data_pedido === '2026-12-07' && urg[0].semana_inicio === '2026-12-07' && urg[0].comprador === 'Matheus', urg);
  const tela = await page.evaluate(() => ({ txt: document.getElementById('content').innerText, novo: [...document.querySelectorAll('#content button')].some(b => /Novo \(todas\)|Por loja/.test(b.textContent)) }));
  check('a tela explica que é à parte do semanal e mostra "Loja pediu" (o que a loja lançou no semanal)', /Pedido urgente — Rio de Janeiro/.test(tela.txt) && /à parte/.test(tela.txt) && /Loja pediu: 30/.test(tela.txt), tela.txt.slice(0, 600));
  check('sem os botões "Novo (todas)" e "Por loja" (que mexem no rascunho da semana)', !tela.novo);
  const temAlface = await page.evaluate(() => S.catalogo.filter(p => p.ativo && _fornecedorNoEscopoAtivo(p.fornecedor, p.grupo)).map(p => p.id));
  check('Hortifruti fica fora da urgência (tem aba própria)', temAlface.includes('c-coca') && !temAlface.includes('c-alface'), temAlface);

  // ── 4. lançar e confirmar ──────────────────────────────────────────────────────────────
  await page.evaluate(async () => { await ajustarQtd('c-coca', 'bangu', 50, 5); await ajustarQtd('c-coca', 'caxias', 50, 2); });
  const itensUrg = banco.t.gn_pedido_itens.filter(i => i.pedido_id === urg[0].id);
  const semIntacto = banco.t.gn_pedido_itens.filter(i => i.pedido_id === 'ped-sem').map(i => i.loja_slug + ':' + i.qtd_pedida).sort().join(',');
  check('as quantidades vão pro pedido urgente; o semanal continua 30 Bangu / 7 Caxias', itensUrg.length === 2 && semIntacto === 'bangu:30,caxias:7', { itensUrg, semIntacto });
  await page.evaluate(() => confirmarPedido());
  const dataPadrao = await page.$eval('#pedurg-data', el => el.value);
  check('confirmar pergunta a data de entrega, com AMANHÃ (08/12) de padrão', dataPadrao === '2026-12-08', dataPadrao);
  await page.fill('#pedurg-data', '2026-12-09');
  page.__dialogos = [];
  await page.evaluate(() => _confirmarFornecedoresSelecionados());
  await page.waitForFunction(() => S.pedidoAtual.status === 'CONFIRMADO', null, { timeout: 10000 }).catch(() => {});
  const provs = banco.t.gn_provisoes;
  check('a confirmação avisa que é PEDIDO URGENTE e a data', /PEDIDO URGENTE, entrega 09\/12/.test(page.__dialogos[0] || ''), page.__dialogos);
  check('gera 2 provisões AGUARDANDO no pedido urgente com a data escolhida (09/12)', provs.length === 2 && provs.every(p => p.pedido_id === urg[0].id && p.data_entrega === '2026-12-09' && p.status === 'AGUARDANDO' && !p.data_entrega_fim), provs);
  const pedU = banco.t.gn_pedidos.find(p => p.id === urg[0].id);
  check('o pedido urgente fecha CONFIRMADO na semana do dia dele; o semanal continua RASCUNHO', pedU.status === 'CONFIRMADO' && pedU.semana_inicio === '2026-12-07' && banco.t.gn_pedidos.find(p => p.id === 'ped-sem').status === 'RASCUNHO', banco.t.gn_pedidos);

  // ── 5. volta pro principal ─────────────────────────────────────────────────────────────
  const r5 = await page.evaluate(async () => {
    await setTab('pedido');
    S.todosModo = true; S.busca = ''; S.gruposAbertos.add('BEBIDAS'); renderPedido();
    const row = r => [...document.querySelectorAll('.todos-loja-row')].find(x => x.dataset.cid === 'c-coca' && x.dataset.loja === r);
    return { id: S.pedidoAtual.id, mapa: JSON.parse(JSON.stringify(S.pedUrgSemana)), bangu: row('bangu')?.innerText || '', caxias: row('caxias')?.innerText || '' };
  });
  check('de volta ao Pedido, o pedido da tela é o semanal de novo', r5.id === 'ped-sem', r5.id);
  check('o principal mostra "🚨 Urg: 5" na Bangu e "🚨 Urg: 2" na Caxias, sem mexer na quantidade', /🚨 Urg: 5/.test(r5.bangu) && /🚨 Urg: 2/.test(r5.caxias) && r5.mapa['c-coca'].bangu === 5, r5);

  // ── 6. voltar na urgência: o de hoje já existe (não cria outro) ───────────────────────
  const r6 = await page.evaluate(async () => { await setTab('urgente'); return { id: S.pedidoAtual?.id, st: S.pedidoAtual?.status }; });
  check('reabrir a aba carrega o urgente de hoje (já confirmado), sem criar outro', r6.id === urg[0].id && r6.st === 'CONFIRMADO' && banco.t.gn_pedidos.filter(p => p.regiao === 'URGENTE').length === 1, r6);

  // ── 7. São Paulo ───────────────────────────────────────────────────────────────────────
  await page.evaluate(async () => { await trocarRegiaoPedido('SP'); });
  await page.waitForFunction(() => S.regiao === 'SP' && S.pedUrgAtivo, null, { timeout: 10000 });
  await page.click('#pedurg-criar', { timeout: 5000 });
  await page.waitForFunction(() => S.pedidoAtual && S.pedidoAtual.regiao === 'URGENTE_SP', null, { timeout: 10000 }).catch(() => {});
  check('em São Paulo o pedido urgente é outro: regiao URGENTE_SP', banco.t.gn_pedidos.filter(p => p.regiao === 'URGENTE_SP').length === 1);
  check('nenhum erro de JavaScript no Pedidos', page.__erros.length === 0, page.__erros);
  await ctx.close();

  // ── 8. app Lojas › Entrega ─────────────────────────────────────────────────────────────
  const lctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(lctx, '2026-12-08T10:00:00-03:00');
  await lctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await lctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const lp = await lctx.newPage();
  const lerros = []; lp.on('pageerror', e => lerros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await lp.goto('file://' + LOJAS);
    try { await CAMINHOS.esperarApp(lp, ['provisoesEntrega', 'loja'], ['render', 'goTab']); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }
  const base = { pedido_id: 'p', catalogo_id: 'c-coca', loja_slug: 'bangu', fornecedor: 'COCA COLA', fornecedor_entregue: null, parcial_origem: null, data_entrega: '2026-12-09', data_entrega_fim: null, qtd_prevista: '5', valor_previsto: 250, status: 'AGUARDANDO', gn_catalogo: { produto: 'Coca Cola Lata', und: 'CX' } };
  const ent = await lp.evaluate(async (base) => {
    loja = 'BANGU'; usuarioAtual = { nome: 'Neto', cargo: 'gerente', loja }; abasPermitidas = null;
    sbRequest = async () => [];
    const urg = Object.assign({}, base, { id: 'pv-urg', gn_pedidos: { data_pedido: '2026-12-07', regiao: 'URGENTE' } });
    const sem = Object.assign({}, base, { id: 'pv-sem', fornecedor: 'AMBEV', gn_catalogo: { produto: 'Brahma', und: 'CX' }, gn_pedidos: { data_pedido: '2026-12-08', regiao: 'RJ' } });
    carregarEntregas = async () => { provisoesEntrega = [urg, sem]; render(); };
    autoSave = () => {};
    tab = 'entrega'; await carregarEntregas();
    await new Promise(r => setTimeout(r, 300));
    const txt = document.body.innerText;
    const fechado = { forn: [...document.querySelectorAll('.ent-urg-forn')].map(e => e.textContent) };
    document.querySelectorAll('[onclick*="toggleEp"],[onclick*="_epToggle"]').forEach(b => b.click());
    await new Promise(r => setTimeout(r, 200));
    return { fechado, txt: document.body.innerText.replace(/\s+/g, ' ').slice(0, 2500), tags: document.querySelectorAll('.ent-urg-tag').length, tagTxt: [...document.querySelectorAll('.ent-urg-tag')].map(e => e.closest('div').innerText) };
  }, base);
  check('Lojas › Entrega: com o fornecedor fechado, o cabeçalho da COCA COLA mostra "🚨 1 urgente" (a AMBEV não)', ent.fechado.forn.length === 1 && /🚨 1 urgente/.test(ent.fechado.forn[0]), ent.fechado);
  check('…e o item do pedido urgente vem marcado "🚨 Pedido urgente" (só ele)', ent.tags === 1 && /Pedido em 07\/12\/2026 🚨 Pedido urgente/.test(ent.tagTxt[0] || ''), ent);
  check('nenhum erro de JavaScript no Lojas', lerros.length === 0, lerros);

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
