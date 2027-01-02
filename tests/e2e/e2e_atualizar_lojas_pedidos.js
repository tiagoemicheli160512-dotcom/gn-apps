// Os botões "Atualizar" do Lojas e do Pedidos quando a internet cai (02/01/2027).
// Antes: a leitura falhava calada e a tela dizia "nenhuma entrega", "nenhuma falta"; no Pedidos a resposta
// atrasada era desenhada por cima de outra aba, e o pedido da semana podia aparecer zerado.
// Contraprova: GN_PUB=<pasta public de outra versão>.
const C = require('../_env'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const { busca } = require('../fixtures/pedidos_dados');
const PUB = process.env.GN_PUB || path.join(__dirname, '../../public');
const SB = fs.readFileSync(path.join(__dirname, '../fixtures/supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { c ? ok++ : falhou++; console.log((c ? 'OK   ' : 'FALHOU ') + n + (c || extra == null ? '' : '  → ' + String(extra).slice(0, 260))); };
const json = (r, d, h) => r.fulfill({ status: 200, contentType: 'application/json', headers: h || {}, body: JSON.stringify(d) }).catch(() => {});

async function pagina(b, app, sessao, rota) {
  const x = await b.newContext({ viewport: { width: 390, height: 800 }, timezoneId: 'America/Sao_Paulo' });
  await C.fixarRelogio(x, '2026-12-30T11:20:00-03:00');
  await x.route('**/rest/v1/**', rota);
  await x.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }));
  await x.addInitScript(s => {
    localStorage.setItem('gn_aviso_guia_v1', '1'); sessionStorage.setItem('gn_pedidos_dias_entrega_adiado', '1');
    localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ id: 1, nome: 'Teste', ts: Date.now() }, s)));
  }, sessao);
  const p = await x.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(e.message));
  await p.goto('file://' + path.join(PUB, app));
  return p;
}
const texto = (p, s) => p.evaluate(s => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\s+/g, ' '), s || '#content');
const toast = p => p.evaluate(() => document.getElementById('toast').textContent);
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });

  // ═══ LOJAS ═══
  let cai = true, lento = 0; const naLista = {};
  const prov = (id, st, l) => ({ id, loja_slug: l || 'bangu', fornecedor: 'FORN ' + (l || 'bangu').toUpperCase(), catalogo_id: 'c1', qtd_prevista: 4, valor_previsto: 100, status: st,
    data_entrega: '2026-12-30', atualizado_em: '2026-12-30T10:00:00Z', gn_catalogo: { produto: 'PRODUTO TESTE', und: 'UN', und_por_caixa: 1 }, gn_pedidos: { data_pedido: '2026-12-28' },
    gn_recebimentos: [{ qtd_recebida: 4, valor_recebido: 100, nota_numero: '55123', validado_por: 'Teste', validado_em: '2026-12-30T10:00:00Z' }] });
  const rotaL = async r => {
    const q = r.request(), u = decodeURIComponent(q.url());
    if (q.method() !== 'GET') return json(r, []);
    const minha = /gn_provisoes|gn_barris|gn_contagens_pedido|gn_catalogo/.test(u);
    if (minha && cai) return r.abort('internetdisconnected').catch(() => {});
    const loja = (/loja_slug=eq\.(\w+)/.exec(u) || [])[1];
    if (lento && /gn_provisoes/.test(u) && loja === 'bangu') await sleep(lento);
    if (/gn_provisoes/.test(u) && /AGUARDANDO/.test(u)) return json(r, naLista.entrega ? [prov('p1', 'AGUARDANDO', loja)] : []);
    if (/gn_provisoes/.test(u) && /RECEBIDO_OK/.test(u)) return json(r, naLista.entrega ? [prov('p2', 'RECEBIDO_OK', loja)] : []);
    if (/gn_barris_validade/.test(u)) return json(r, naLista.entrega ? [{ id: 'b1', loja_slug: loja, produto: 'CHOPP TESTE', validade: '2027-02-20', status: 'ATIVO', criado_em: '2026-12-29T10:00:00Z' }] : []);
    return json(r, []);
  };
  let p = await pagina(b, 'gn-lojas.html', { loja: 'BANGU', cargo: 'gerente', permissoes: { lojas: true } }, rotaL);
  await p.waitForFunction(() => { try { return typeof carregarEntregas === 'function' && PRODUTOS_PEDIDO.length > 0; } catch (e) { return false; } }, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  const abrir = (t) => p.evaluate(t => { tab = t; render(); }, t);
  const apertar = async () => { await p.evaluate(() => { const b = [...document.querySelectorAll('#content button')].find(b => /↻ Atualizar/.test(b.textContent)); b.click(); }); await p.waitForTimeout(700); };
  const NADA = { entrega: /Nenhuma entrega pendente/, notas: /Nenhum recebimento|R\$ 0,00/, barris: /Nenhum barril em acompanhamento/ };
  const TEM = { entrega: /FORN BANGU/, notas: /55123|FORN BANGU/, barris: /CHOPP TESTE/ };
  for (const t of ['entrega', 'notas', 'barris']) {
    cai = true; await abrir(t); await apertar();
    let s = await texto(p);
    check(`Lojas › ${t}: sem internet, nunca diz que não há nada`, !NADA[t].test(s), s);
    check(`Lojas › ${t}: avisa e oferece tentar de novo`, /Não deu para atualizar/.test(s) && /Tentar de novo/.test(s), s);
    check(`Lojas › ${t}: o botão diz que não deu`, /Não deu para atualizar/.test(await toast(p)), await toast(p));
    cai = false; naLista.entrega = false; await apertar(); s = await texto(p);
    check(`Lojas › ${t}: leu e não tem nada, aí sim diz`, NADA[t].test(s) && !/Não deu para atualizar/.test(s), s);
    naLista.entrega = true; await apertar(); s = await texto(p);
    check(`Lojas › ${t}: com internet, traz a lista e diz a hora`, TEM[t].test(s) && /Atualizado às \d\d:\d\d/.test(await toast(p)), s + await toast(p));
    cai = true; await apertar(); s = await texto(p);
    check(`Lojas › ${t}: caiu, a lista fica com a hora dela`, TEM[t].test(s) && /Esta lista é das \d\d:\d\d/.test(s), s);
    cai = false;
    await p.evaluate(() => { const b = [...document.querySelectorAll('.gn-leitura-aviso button')][0]; if (b) b.click(); }); await p.waitForTimeout(700); s = await texto(p);
    check(`Lojas › ${t}: "Tentar de novo" resolve e o aviso some`, TEM[t].test(s) && !/Não deu para atualizar/.test(s), s);
  }
  // período que não carregou não fica marcado em cima da lista do período antigo
  await abrir('notas'); cai = true;
  const per = await p.evaluate(async () => { const antes = _epNotasJanelaDias; _epSetNotasJanela(antes === 30 ? 7 : 30); await new Promise(r => setTimeout(r, 600)); return [antes, _epNotasJanelaDias]; });
  check('Lojas › notas: período que não carregou volta para o da lista', per[0] === per[1], per);

  // conferência da contagem
  const conf = () => p.evaluate(async () => { const k = loja + '|' + wkKey(semana); pedidoAll[k] = pedidoAll[k] || {}; PRODUTOS_PEDIDO.slice(0, 5).forEach(q => pedidoAll[k][q.item] = { cx: 2, und: 0 }); await abrirConferenciaSync(); });
  cai = true; await conf(); let s = await texto(p, '#confSyncModal');
  check('Conferência: sem internet, não diz que a contagem não chegou', !/Ainda não chegou lá|pendente/.test(s) && /Não deu para atualizar/.test(s), s);
  cai = false; await conf(); s = await texto(p, '#confSyncModal');
  check('Conferência: com internet, mostra item a item', /Sincronização com Estoque/.test(s) && /5 pendentes/.test(s) && !/Não deu/.test(s), s);
  cai = true; await p.evaluate(() => abrirConferenciaSync()); s = await texto(p, '#confSyncModal');
  check('Conferência: caiu ao atualizar, a aberta fica com o aviso', /5 pendentes/.test(s) && /Esta lista é das/.test(s), s);
  check('Conferência: uma janela só', await p.evaluate(() => document.querySelectorAll('#confSyncModal').length) === 1);
  await p.evaluate(() => document.getElementById('confSyncModal').remove());

  // trocar de loja: nem a lista da anterior, nem a resposta atrasada dela
  cai = false; await abrir('entrega'); lento = 1200;
  const troca = await p.evaluate(async () => {
    lojaForcada = false; carregarEntregas(true); await new Promise(r => setTimeout(r, 100));
    changeLoja('CAXIAS'); const ja = provisoesEntrega.map(p => p.loja_slug);
    await new Promise(r => setTimeout(r, 2200)); return { ja, depois: provisoesEntrega.map(p => p.loja_slug) };
  });
  check('Trocar de loja: a lista da anterior sai na hora', !troca.ja.includes('bangu'), JSON.stringify(troca));
  check('Trocar de loja: a resposta atrasada da anterior não entra', troca.depois.join() === 'caxias', JSON.stringify(troca));
  check('Lojas: nenhum erro de página', !p.erros.length, p.erros.join(' | '));
  await p.context().close();

  // ═══ PEDIDOS ═══
  let caiP = false, lentoP = null, provisoesCriadas = 0;
  const DEV = { loja: 'BANGU', devolucoesAll: { BANGU: [{ id: 'd1', insumo: 'DEVOLVIDO TESTE', qtd: 2, status: 'loja_confirmou', ts: '2026-12-29T10:00:00Z' }] } };
  const rotaP = async r => {
    const q = r.request(), u = decodeURIComponent(q.url());
    // 400: o supabase-js desiste na hora (queda de rede ele repete por 7 s); para a tela dá no mesmo.
    if (caiP === true || (caiP && caiP.test(u))) return r.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"teste","code":"X"}' }).catch(() => {});
    if (!/GET|HEAD/.test(q.method())) { if (q.method() === 'POST' && /gn_provisoes/.test(u)) provisoesCriadas++; return json(r, []); }
    if (lentoP && lentoP.test(u)) await sleep(1500);
    const d = /\/gn_lojas\?/.test(u) ? [DEV] : busca(q.url());
    const um = /pgrst\.object/.test(q.headers().accept || '');
    return json(r, um ? d[0] || null : d, { 'content-range': `0-${d.length}/${d.length}` });
  };
  p = await pagina(b, 'gn-pedidos.html', { nome: 'T', loja: 'GERAL', cargo: 'mestre', permissoes: { pedidos: true, master: true } }, rotaP);
  await p.waitForFunction(() => { try { return S.catalogo.length > 0 && S.pedidoAtual; } catch (e) { return false; } }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  const ir = async t => { await p.evaluate(t => setTab(t), t); await p.waitForTimeout(700); };
  const btn = async () => { await p.evaluate(() => [...document.querySelectorAll('#content button')].find(b => /^↻( Atualizar)?$/.test(b.textContent.trim())).click()); await p.waitForTimeout(700); };
  for (const [t, nada] of [['faltas-dia', /Nenhuma falta/], ['historico', /Nenhum registro/], ['producao', /Nenhum produto/], ['terceiros', /(?!)/], ['avarias', /(?!)/], ['carnes', /Nenhum dado de carnes/]]) {
    caiP = false; await p.evaluate(() => { S.carnesLoja = 'bangu'; }); await ir(t); const antes = await texto(p);
    caiP = true; await btn(); let s = await texto(p);
    check(`Pedidos › ${t}: caiu, a lista que estava continua`, s.includes(antes) && /Esta lista é das \d\d:\d\d/.test(s), s);
    check(`Pedidos › ${t}: o botão diz que não deu`, /Não deu para atualizar/.test(await toast(p)), await toast(p));
    await btn(); s = await texto(p);
    check(`Pedidos › ${t}: duas quedas seguidas, um aviso só`, s.includes(antes) && (s.match(/Não deu para atualizar/g) || []).length === 1, s);
    caiP = false; await p.evaluate(() => { const b = document.querySelector('.gn-leitura-aviso button'); if (b) b.click(); }); await p.waitForTimeout(700); s = await texto(p);
    check(`Pedidos › ${t}: "Tentar de novo" volta ao normal e diz a hora`, s === antes && /Atualizado às \d\d:\d\d/.test(await toast(p)), s + await toast(p));
    caiP = true; await ir('catalogo'); await ir(t); s = await texto(p);
    check(`Pedidos › ${t}: aberta sem internet, não diz que não há nada`, /Não deu para atualizar/.test(s) && !nada.test(s), s);
  }
  for (const [t, nada] of [['entrega', /Nenhuma entrega pendente/], ['barris', /Nenhum barril/], ['provisoes', /Nenhuma provis/i], ['trios', /Nenhum/]]) {
    caiP = false; await ir(t); caiP = true; await ir('catalogo'); await ir(t); const s = await texto(p);
    check(`Pedidos › ${t}: aberta sem internet, avisa em vez de dizer que não há nada`, /Não deu para atualizar/.test(s) && !nada.test(s), s);
  }
  // devoluções
  caiP = false; await p.evaluate(() => carregarDevolucoesLojas()); await ir('provisoes');
  const nDev = await p.evaluate(() => S.devolucoesLojas.length);
  caiP = true; await btn(); let sd = await texto(p);
  check('Pedidos › devoluções: caiu, a lista não some', nDev === 1 && await p.evaluate(() => S.devolucoesLojas.length) === 1 && /Devoluções a Fornecedores/.test(sd), sd);
  check('Pedidos › devoluções: diz que não deu', /Não deu para atualizar/.test(await toast(p)), await toast(p));
  caiP = false; await btn(); check('Pedidos › devoluções: voltou, atualiza e diz', /Atualizado às/.test(await toast(p)), await toast(p));

  // pedido da semana: a queda no meio não zera o que está na tela
  await ir('pedido');
  const qtd = () => p.evaluate(() => JSON.stringify(Object.entries(S.pedidoItens).map(([k, v]) => [k, Object.values(v).map(x => x.qtd)])) + JSON.stringify(S.pedidosConfirmados));
  const q0 = await qtd();
  for (const [n, re] of [['tudo', true], ['só a lista do pedido', /gn_pedido_itens/], ['só os confirmados', /gn_pedidos\?/]]) {
    caiP = re; await p.evaluate(() => atualizarPainelEnvio()); const q1 = await qtd();
    check(`Pedido da semana: caiu ${n}, as quantidades ficam`, q0.length > 20 && q0 === q1, q0 + ' × ' + q1);
    check(`Pedido da semana: caiu ${n}, avisa`, /Não deu para atualizar/.test(await toast(p)) && /Não deu para atualizar/.test(await texto(p)), await toast(p));
  }
  caiP = false; await p.evaluate(() => atualizarPainelEnvio());
  check('Pedido da semana: voltou, atualiza e o aviso some', /Atualizado às/.test(await toast(p)) && !/Não deu para atualizar/.test(await texto(p)), await toast(p));

  // confirmar fornecedor sem conseguir ler: para antes de gerar entrega pela metade ou em dobro
  const confirmar = async re => {
    provisoesCriadas = 0; caiP = re;
    await p.evaluate(async () => {
      window.confirm = () => true; window.alert = () => {};
      const c = document.createElement('input'); c.type = 'checkbox'; c.className = 'confirmForn-chk'; c.value = 'AMBEV'; c.checked = true; document.body.appendChild(c);
      await _confirmarFornecedoresSelecionados(); c.remove();
    });
    caiP = false; return provisoesCriadas;
  };
  for (const [n, re] of [['o pedido', /gn_pedido_itens\?/], ['quem já foi confirmado', /gn_provisoes\?select=fornecedor/]]) {
    const c = await confirmar(re), t = await toast(p);
    check(`Confirmar sem ler ${n}: nenhuma entrega é criada`, c === 0 && /Nada foi confirmado/.test(t), c + ' ' + t);
  }
  check('Confirmar com internet: cria as entregas', (await confirmar(false)) > 0);

  // resposta atrasada não aparece em outra aba
  for (const [t, re, marca] of [['faltas-dia', /checklist_diario/, /Faltas do Dia/], ['carnes', /checklist_carnes/, /Picanha/i], ['terceiros', /\/gn_lojas\?/, /Terceiros/], ['entrega', /gn_provisoes/, /Entregas Pendentes/], ['barris', /gn_barris/, /Barris de Chopp/], ['trios', /gn_trios/, /Trio Exemplo/]]) {
    lentoP = re; await p.evaluate(t => { setTab(t); }, t); await p.waitForTimeout(250); await p.evaluate(() => setTab('historico')); await p.waitForTimeout(2600);
    const s = await texto(p); lentoP = null;
    check(`Resposta atrasada de ${t} não entra por cima do Histórico`, /Histórico de Ações/.test(s) && !marca.test(s), s);
  }
  lentoP = /gn_pedido_envio/; await ir('pedido'); await p.evaluate(() => { atualizarPainelEnvio(); }); await p.waitForTimeout(200); await p.evaluate(() => setTab('historico')); await p.waitForTimeout(3000);
  sd = await texto(p); lentoP = null; check('Painel das lojas atrasado não entra por cima do Histórico', /Histórico de Ações/.test(sd), sd);
  check('Pedidos: nenhum erro de página', !p.erros.length, p.erros.join(' | '));
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('ERRO', e); process.exit(1); });
