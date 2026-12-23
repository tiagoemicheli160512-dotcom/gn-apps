// 💳 Painel › Atenção: bandeira do Caixa que não bate com o sistema (23/12/2026). Separa troca de
// bandeira (o total do caixa fecha) da diferença de verdade. Números inventados.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const L = (loja, data, saldo, difs) => ({ loja, data, turno: 'NOITE', saldo, comparadas: 9, difs: difs.map(([b, sis, app]) => ({ b, sis, app })) });
const ROWS = [
  L('PEDREIRA', '2026-12-26', 0, [['Elo Crédito', 100, 300], ['Elo Débito', 400, 200]]),
  L('GUARULHOS', '2026-12-26', -300, [['Sodexo', 500, 200]]),
  L('GUARULHOS', '2026-12-27', 12, [['Pix', 100, 112]]),
  L('RANCHO', '2026-12-27', -20, [['Dinheiro', 120, 100]]),
  L('BANGU', '2026-12-27', -3, [['Pix', 103, 100]]),
  L('MAGLIA', '2026-12-27', -900, [['Pix', 1000, 100]]),
];
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  for (const largura of [320, 390]) {
    const x = await b.newContext({ viewport: { width: largura, height: 800 }, timezoneId: 'America/Sao_Paulo', hasTouch: true });
    await C.fixarRelogio(x, '2026-12-28T10:00:00-03:00');
    await x.addInitScript(() => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'T', cargo: 'mestre', loja: 'GERAL', permissoes: {}, ts: Date.now() })); } catch (e) {} });
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8') }) : r.abort());
    const pedidos = [];
    await x.route('**/rest/v1/**', r => { const band = /rpc\/gn_caixa_bandeiras_dif/.test(r.request().url()); if (band) pedidos.push(r.request().postDataJSON()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(band ? ROWS : []) }); });
    const p = await x.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e)));
    await p.goto('file://' + (process.env.ARQ_HOME || C.pub('gn-home.html')));
    await p.waitForFunction(() => { try { return typeof _computeAlertas === 'function' && typeof _dashLoading !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.waitForTimeout(1200);
    const h = await p.evaluate(async () => {
      if (typeof _loadBandeirasDif !== 'function') return null;
      _dashBand = await _loadBandeirasDif(); _dashFat = {}; _dashFatPrev = {};
      return _computeAlertas().filter(a => a.tipo === 'bandeira').map(a => ({ loja: a.loja, sev: a.sev, msg: a.msg, sub: a.sub, acao: a.acao }));
    });
    if (!h) { check('o aviso existe', false); break; }
    const de = l => h.find(a => a.loja === l);
    if (largura === 320) {
      check('pede 14 dias ao banco', pedidos.some(q => q && q.p_dias === 14), pedidos);
      check('três lojas com aviso: Bangu (R$ 3) e Maglia ficam fora', h.length === 3 && !de('BANGU') && !de('MAGLIA'), h.map(a => a.loja));
      check('troca de bandeira não é urgente e diz que o total fecha', de('PEDREIRA') && de('PEDREIRA').sev === 2 && /troca de bandeira \(o total fecha\)/.test(de('PEDREIRA').sub), de('PEDREIRA'));
      check('Guarulhos: urgente, 2 caixas, maior diferença primeiro', de('GUARULHOS') && de('GUARULHOS').sev === 1 && /2 caixas/.test(de('GUARULHOS').msg) && /26\/12: R\$ 300,00 a menos no app \(Sodexo\) · 27\/12: R\$ 12,00 a mais no app \(Pix\)/.test(de('GUARULHOS').sub), de('GUARULHOS'));
      const ni = h.find(a => /Iguaçu/i.test(a.msg)); check('Rancho sai como Nova Iguaçu; R$ 20 não é urgente', !!ni && ni.sev === 2, h);
      check('banco fora: nenhum aviso, sem erro', await p.evaluate(() => { const g = _dashBand; _dashBand = null; const n = _computeAlertas().filter(a => a.tipo === 'bandeira').length; _dashBand = g; return n; }) === 0);
    }
    await p.evaluate(() => _bandAbrir('GUARULHOS'));
    const m = await p.evaluate(() => { const c = document.querySelector('#band-modal > div'); return { cx: document.querySelectorAll('.band-cx').length, larg: c.scrollWidth <= c.clientWidth + 1, txt: c.innerText }; });
    check(`${largura}px: abre bandeira por bandeira e cabe na tela`, m.cx === 2 && m.larg && /Sodexo\s+200,00\s+500,00\s+−300,00/.test(m.txt), m);
    if (process.env.FOTO && largura === 390) await p.screenshot({ path: process.env.FOTO });
    await p.click('#band-x'); await p.waitForTimeout(250);
    check(`${largura}px: o ✕ fecha`, await p.evaluate(() => !document.getElementById('band-modal')));
    check(`${largura}px: sem erro de JavaScript`, !erros.length, erros);
    await x.close();
  }
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
