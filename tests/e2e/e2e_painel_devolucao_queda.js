// ❌ Painel › Atenção: "não chegou" subiu depois da regra nova da devolução (19/12/2026: só item
// recebido pode voltar). Conta a FALTA (não chegou + devolução antiga) de cada loja contra ela
// mesma, 28 dias antes × desde 19/12. Só depois de 7 dias; corte ≥ 2× e ≥ +8 pontos, 5+ itens.
// Números das lojas = rpc real com corte falso em 05/12 (Boulevard 7/365 → 26/234; Caxias
// 15/394 → 24/247 — sobe 5,9 pontos, variação de dezembro, não acusa).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const ARQ = process.env.ARQ_HOME || 'gn-home.html';
const ROWS = [
  { loja_slug: 'boulevard', antes_base: 365, antes_falta: 7, antes_devol: 0, depois_base: 234, depois_falta: 26, depois_valor: 4422.95, devol_novas: 0, quem: 'João, Leandro' },
  { loja_slug: 'caxias', antes_base: 394, antes_falta: 15, antes_devol: 0, depois_base: 247, depois_falta: 24, depois_valor: 4018.62, devol_novas: 0, quem: 'Jandy' },
  { loja_slug: 'itaquera', antes_base: 105, antes_falta: 91, antes_devol: 0, depois_base: 140, depois_falta: 5, depois_valor: 382.3, devol_novas: 0, quem: 'Gilda' },
  { loja_slug: 'sao_goncalo', antes_base: 422, antes_falta: 12, antes_devol: 12, depois_base: 120, depois_falta: 20, depois_valor: 1500, devol_novas: 2, quem: 'Ana' },
  { loja_slug: 'pedreira', antes_base: 374, antes_falta: 3, antes_devol: 0, depois_base: 100, depois_falta: 30, depois_valor: 900, devol_novas: 0, quem: 'Gabriel' },
  { loja_slug: 'nova_iguacu', antes_base: 381, antes_falta: 1, antes_devol: 0, depois_base: 226, depois_falta: 3, depois_valor: 251, devol_novas: 0, quem: 'Juan' },
  { loja_slug: 'maglia', antes_base: 100, antes_falta: 0, antes_devol: 0, depois_base: 100, depois_falta: 50, depois_valor: 999, devol_novas: 0, quem: 'x' },
];
async function rodar(browser, quando) {
  const erros = [], pedidos = [];
  const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(x, quando);
  await x.addInitScript(() => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {}, ts: Date.now() })); } catch (e) {} });
  await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
  await x.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url());
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/gn_entrega_falta_regra/.test(u)) { pedidos.push(JSON.parse(r.request().postData() || '{}')); return json(ROWS); }
    return json([]);
  });
  const p = await x.newPage(); p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + CAMINHOS.pub(ARQ));
  await p.waitForFunction(() => { try { return typeof _computeAlertas === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.waitForTimeout(1200);
  const h = await p.evaluate(async () => {
    if (typeof _loadDevQueda !== 'function') return { sem: true };
    LOJAS_LISTA = ['BOULEVARD', 'CAXIAS', 'ITAQUERA', 'SÃO GONÇALO', 'PEDREIRA', 'NOVA IGUAÇU', 'MAGLIA'];
    _dashDevQueda = await _loadDevQueda();
    _dashFat = {}; _dashFatPrev = {}; _dashNfSemana = null; _dashNfFaltando = null; _dashDevol = null;
    // Pedreira já tem o ❌ de 25% (30 de 100): não repete.
    _dashNaoChegou = { pedreira: { loja_slug: 'pedreira', respondidos: 100, nao_chegou: 30, valor: 900, quem: 'Gabriel' } };
    Object.defineProperty(_dashNaoChegou, '_rede', { value: { tot: 1000, nc: 40 }, enumerable: false });
    const al = _computeAlertas().filter(a => /depois da regra da devolução/.test(a.msg));
    const todosX = _computeAlertas().filter(a => a.loja === 'PEDREIRA' && a.ico === '❌');
    return { carregou: !!_dashDevQueda, al: al.map(a => ({ loja: a.loja, sev: a.sev, msg: a.msg, sub: a.sub })), pedreira: todosX.map(a => a.msg) };
  });
  await x.close();
  return { h, pedidos, erros };
}
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const cedo = await rodar(browser, '2026-12-22T10:00:00');
  check('existe o aviso', !cedo.h.sem, cedo.h);
  check('antes de 7 dias do corte (22/12) nem busca nem avisa', cedo.pedidos.length === 0 && !cedo.h.carregou && (cedo.h.al || []).length === 0, cedo);
  const r = await rodar(browser, '2026-12-27T10:00:00');
  const al = r.h.al || [], de = k => al.find(a => a.loja === k);
  check('a partir de 26/12 busca com o corte 19/12 e 28 dias antes', r.pedidos.length >= 1 && r.pedidos.every(q => q.p_corte === '2026-12-19' && q.p_antes === 28), r.pedidos);
  check('acusa Boulevard (1,9% → 11,1%) e São Gonçalo (2,8% → 16,7%)', !!de('BOULEVARD') && !!de('SÃO GONÇALO'), al);
  check('não acusa Caxias (+5,9 pontos, variação normal), Itaquera (caiu), Nova Iguaçu (3 itens) nem Maglia',
    !de('CAXIAS') && !de('ITAQUERA') && !de('NOVA IGUAÇU') && !de('MAGLIA'), al);
  check('Pedreira com o ❌ de 25% não ganha um segundo aviso', !de('PEDREIRA') && (r.h.pedreira || []).length === 1, r.h.pedreira);
  const b = de('BOULEVARD') || {};
  check('mensagem: taxa depois e antes, itens e valor', b.sev === 2 && /subiu pra 11,1%/.test(b.msg) && /antes 1,9%/.test(b.msg) && /26 itens/.test(b.msg) && /R\$ 4,4k/.test(b.msg), b);
  check('detalhe: período, quem marcou e o caminho certo', /Desde 19\/12 \(8 dias\)/.test(b.sub) && /João, Leandro/.test(b.sub) && /Confirmar \+ ↩️ Devolução/.test(b.sub), b);
  const s = de('SÃO GONÇALO') || {};
  check('São Gonçalo: lembra que o "antes" já soma as devoluções de "não veio" e conta as novas', /12 devoluções de "não veio"/.test(s.sub) && /2 devoluções pela regra nova/.test(s.sub), s);
  check('nenhum erro de JavaScript', cedo.erros.length === 0 && r.erros.length === 0, cedo.erros.concat(r.erros));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
