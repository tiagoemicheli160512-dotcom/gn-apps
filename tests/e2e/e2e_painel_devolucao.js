// ↩️ Painel › Atenção: devolução a fornecedor fora do lugar (19/12/2026). Devolução usada como
// "não chegou" (não veio / não estava na nota / item recebido) vira aviso; 1–2 devoluções de
// verdade não; 3+ sem suspeita vira aviso informativo. Maglia e loja fora de LOJAS_LISTA fora.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const ARQ = process.env.ARQ_HOME || 'gn-home.html';
const DEVOL = [
  { loja_slug: 'sao_goncalo', devolvidos: 15, valor: 1085.05, suspeitas: 15, valor_suspeitas: 1085.05, sem_obs: 0, exemplos: ['leite condensado — Entrega não realizada.', 'Del vale maracuja — Item não presente na nota fiscal.'], ultimo: '2026-12-19T15:24:48Z' },
  { loja_slug: 'bangu', devolvidos: 9, valor: 430.56, suspeitas: 6, valor_suspeitas: 300, sem_obs: 0, exemplos: ['Guaraná zero 2l — nao veio no pedido'], ultimo: '2026-12-17T20:04:09Z' },
  { loja_slug: 'norte_shopping', devolvidos: 4, valor: 465.24, suspeitas: 0, valor_suspeitas: 0, sem_obs: 0, exemplos: ['Óleo Composto BB 5 lt — Óleo composto veio de 2 litros.'], ultimo: '2026-12-09T12:44:34Z' },
  { loja_slug: 'caxias', devolvidos: 2, valor: 80, suspeitas: 0, valor_suspeitas: 0, sem_obs: 0, exemplos: ['Tomate — estragado'], ultimo: '2026-12-15T10:00:00Z' },
  { loja_slug: 'maglia', devolvidos: 10, valor: 999, suspeitas: 10, valor_suspeitas: 999, sem_obs: 0, exemplos: ['x — não veio'], ultimo: '2026-12-15T10:00:00Z' },
  { loja_slug: 'pedreira', devolvidos: 5, valor: 50, suspeitas: 5, valor_suspeitas: 50, sem_obs: 0, exemplos: ['y — não veio'], ultimo: '2026-12-15T10:00:00Z' },
];
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [], pedidos = [];
  const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(x, '2026-12-19T10:00:00');
  await x.addInitScript(() => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {}, ts: Date.now() })); } catch (e) {} });
  await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
  await x.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url());
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/gn_entrega_devolvidas/.test(u)) { pedidos.push(JSON.parse(r.request().postData() || '{}')); return json(DEVOL); }
    return json([]);
  });
  const p = await x.newPage(); p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + CAMINHOS.pub(ARQ));
  await p.waitForFunction(() => { try { return typeof _computeAlertas === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.waitForTimeout(1200);
  const h = await p.evaluate(async () => {
    if (typeof _loadDevolvidas !== 'function') return { sem: true };
    LOJAS_LISTA = ['SÃO GONÇALO', 'BANGU', 'NORTE SHOPPING', 'CAXIAS', 'MAGLIA'];   // Pedreira fora (inativa/fora da lista)
    _dashDevol = await _loadDevolvidas();
    _dashFat = {}; _dashFatPrev = {}; _dashNfSemana = null; _dashNfFaltando = null; _dashNaoChegou = null;
    const al = _computeAlertas().filter(a => a.ico === '↩️');
    return { al: al.map(a => ({ loja: a.loja, sev: a.sev, msg: a.msg, sub: a.sub })) };
  });
  const al = h.al || [];
  const de = k => al.find(a => a.loja === k);
  check('existe o aviso de devolução no Painel', !h.sem, h);
  check('Painel pede 14 dias', (pedidos[0] || {}).p_dias === 14, pedidos);
  check('acusa São Gonçalo, Bangu e Norte — não Caxias (2 de verdade), Maglia nem loja fora da lista',
    al.length === 3 && de('SÃO GONÇALO') && de('BANGU') && de('NORTE SHOPPING') && !de('CAXIAS') && !de('MAGLIA'), al);
  check('suspeita é aviso forte, com quantas, valor e exemplo',
    de('SÃO GONÇALO') && de('SÃO GONÇALO').sev === 1 && /15 devoluções que parecem "não chegou"/.test(de('SÃO GONÇALO').msg) && /R\$ 1,1k/.test(de('SÃO GONÇALO').msg) && /Entrega não realizada/.test(de('SÃO GONÇALO').sub), de('SÃO GONÇALO'));
  check('…e diz o caminho certo', de('BANGU') && /❌ Não chegou/.test(de('BANGU').sub) && /Confirmar Recebimento/.test(de('BANGU').sub) && /9 devoluções em 14 dias/.test(de('BANGU').sub), de('BANGU'));
  check('sem suspeita, 3+ devoluções é só informativo', de('NORTE SHOPPING') && de('NORTE SHOPPING').sev === 2 && /Norte.* com 4 devoluções a fornecedor/.test(de('NORTE SHOPPING').msg), de('NORTE SHOPPING'));
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
