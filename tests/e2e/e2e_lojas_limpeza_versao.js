// "A segurança de dados, para que não se perca com a falta de internet" (24/12/2026): a limpeza
// por versão do Lojas não pode apagar o que os outros apps guardaram no aparelho.
//
// Todos os apps moram no mesmo endereço e dividem o localStorage. A limpeza antiga apagava toda
// chave "gn_" fora de uma lista de exceções, na troca de versão E na 1ª abertura do Lojas.
//
// O que este teste protege, nesta ordem:
//   1. Fila esperando internet, rascunho, sessão, crachá e escolhas ficam, byte a byte.
//   2. Chave que ainda nem existe (app novo) também fica: a lista é do que PODE sair.
//   3. O cache das travas sai, e a limpeza roda uma vez só.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
const ARQ = CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 600)); };

const FICA = {
  'comprovante do Caixa esperando internet': ['gn_cx_pend_f1', '[{"tempId":"t1","tabela":"gn_caixa_entradas","method":"POST","body":{"id":"t1","valor":123.45}}]'],
  'quantidade do Pedidos esperando internet': ['gn_ped_pend_p1', '{"c1":{"bangu":{"qtd":7,"custo":10,"cxUnd":null}}}'],
  'crachá de sessão': ['gn_cracha_v1', '{"token":"teste","usuario_id":"u1","ts":1}'],
  'nota da Entrega já digitada': ['gn_entrega_nota_por_fornecedor', '{"BANGU|X":{"nf":"123"}}'],
  'cópia do dia do Check-list': ['gn_chk4_day_BANGU', '{"data":"2026-12-24","itens":[1]}'],
  'avaliações do aparelho': ['gn_aval_v5_bangu', '[{"id":1}]'],
  'rascunho da ordem de serviço': ['gn_manut_of_draft', '{"txt":"trocar"}'],
  'rascunho das folgas': ['gn_folgas_rascunho', '{"x":1}'],
  'observação da visita': ['gn_visita_obs_9', 'texto'],
  'rascunho dos Vendidos': ['gn_vend_rasc_BANGU_2026-12-24', '{"q":{"a":"1"},"qd":{}}'],
  'login das Comandas': ['gn_comandas_session_v1', '{"id":1}'],
  'aviso no celular ligado': ['gn_push_lembrete_v2', '{"ok":1}'],
  'escolha do tema': ['gn_tema', 'claro'],
  'loja escolhida': ['gn_last_loja', 'BANGU'],
  'conferência dos barris': ['gn_barris_semanal_ok', '{"bangu|2026-12-21":1}'],
  'chave de um app que ainda não existe': ['gn_app_futuro_fila', '[1,2,3]'],
  'chave que não é do GN': ['outra_coisa', 'z'],
};
const SAI = ['gn_escala_cache', 'gn_entregaacesso_cache', 'gn_nfacesso_cache', 'gn_semlanc_cache', 'gn_validade_cache', 'gn_utens_min_cache', 'gn_avalacesso_cache', 'gn_vendahist_cache'];

// Servido por http: sob file:// o Chromium perde localStorage no reload (ver _env.js).
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css' };
const srv = require('http').createServer((q, r) => {
  const f = CAMINHOS.pub(decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '').replace(/\.\./g, ''));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPO[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); });
});

(async () => {
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); const RAIZ = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const erros = [];
  // versao: null = o Lojas nunca abriu neste aparelho; 'antiga' = troca de versão; 'atual' = já limpou.
  async function abrir(versao, extra) {
    // Sem o service worker: ao assumir a página ele a recarrega sozinho, no meio da leitura.
    const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    // Semeia o aparelho uma vez, antes de qualquer script do Lojas rodar.
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e)));
    await page.addInitScript(a => {
      if (sessionStorage.getItem('semeou')) return; sessionStorage.setItem('semeou', '1');
      Object.keys(a.chaves).forEach(k => localStorage.setItem(k, a.chaves[k]));
      if (a.versao) localStorage.setItem('gn_app_version', a.versao);
    }, { versao, chaves: Object.assign({}, ...Object.values(FICA).map(([k, v]) => ({ [k]: v })), ...SAI.map(k => ({ [k]: 'velho' })), extra || {}) });
    // Quem removeu o quê: pega remoção feita e refeita logo depois, que a leitura final não mostra.
    await page.addInitScript(() => { window.__tirou = []; const r = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function (k) { if (this === localStorage) window.__tirou.push(k); return r.call(this, k); }; });
    await page.goto(RAIZ + 'gn-lojas.html');
    await page.waitForFunction(() => { try { return typeof SAVE_KEY === 'string' && typeof goTab === 'function' && localStorage.getItem('gn_app_version') === APP_VERSION; } catch (e) { return false; } }, null, { timeout: 30000 });
    const ler = () => page.evaluate(() => ({ tudo: Object.assign({}, localStorage), tirou: window.__tirou.slice() }));
    return { ctx, page, ler };
  }

  for (const [nome, versao] of [['1ª abertura no aparelho', null], ['troca de versão', 'antiga']]) {
    const t = await abrir(versao), r = await t.ler();
    for (const [oque, [k, v]] of Object.entries(FICA)) check(`${nome}: fica ${oque}`, r.tudo[k] === v && !r.tirou.includes(k), { k, tem: r.tudo[k], tirou: r.tirou });
    check(`${nome}: sai o cache das travas`, SAI.every(k => r.tirou.includes(k) && r.tudo[k] !== 'velho'), r.tirou);
    await t.ctx.close();
  }

  // As duas filas do próprio Lojas: ficam no aparelho e o app continua vendo o que há nelas.
  {
    const fila = { BANGU: [{ id: 'r1', qtdRec: 5, valRec: 50, status: 'confirmado', ts: 1 }] };
    const t = await abrir('antiga', { gn_entrega_fila_pendente: JSON.stringify(fila), gn_ped_sync_fila_pendente: '{"BANGU":[[{"id":"x"}]]}' });
    const r = await t.ler();
    check('filas da Entrega e da Contagem não são apagadas pela limpeza', !r.tirou.includes('gn_entrega_fila_pendente') && !r.tirou.includes('gn_ped_sync_fila_pendente'), r.tirou);
    const m = await t.page.evaluate(() => { _epFilaCarregar(); _pedSyncFilaCarregar(); return { e: _epFilaPendente, p: _pedSyncFila }; });
    check('a Entrega que esperava internet continua na fila depois de reabrir', m.e.BANGU && m.e.BANGU[0].id === 'r1' && m.e.BANGU[0].qtdRec === 5, m);
    check('a Contagem que esperava internet continua na fila depois de reabrir', m.p.BANGU && m.p.BANGU.length === 1, m);
    // Recarregar: a versão já é a atual, então o cache novo fica.
    await t.page.evaluate(() => localStorage.setItem('gn_escala_cache', 'novo'));
    await t.page.reload(); await t.page.waitForFunction(() => { try { return typeof goTab === 'function'; } catch (e) { return false; } }, null, { timeout: 30000 });
    const d = await t.ler();
    check('na segunda abertura a limpeza não roda de novo', !SAI.every(k => d.tirou.includes(k)) && d.tudo.gn_escala_cache === 'novo', { tirou: d.tirou, cache: d.tudo.gn_escala_cache });
    check('e os lançamentos seguem lá', d.tudo.gn_cx_pend_f1 === FICA['comprovante do Caixa esperando internet'][1] && d.tudo.gn_ped_pend_p1 === FICA['quantidade do Pedidos esperando internet'][1]);
    await t.ctx.close();
  }

  // Rede de segurança pra quem mexer depois: nada de fila/rascunho/sessão na lista do que sai.
  const src = fs.readFileSync(ARQ, 'utf8'), lista = ((/const PODE_APAGAR = \[([\s\S]*?)\]/.exec(src) || [])[1] || '').match(/"[^"]+"/g) || [];
  check('a lista do que pode sair só tem cache de trava', lista.length === SAI.length && lista.every(k => /_cache"$/.test(k)), lista);

  check('nenhum erro de JavaScript', !erros.some(e => !/createClient/.test(e)), erros);
  console.log(`\n${ok} ok, ${falhou} falhou`);
  await browser.close(); srv.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
