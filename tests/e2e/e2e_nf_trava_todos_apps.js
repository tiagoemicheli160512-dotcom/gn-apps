// Nota fiscal da semana — trava em TODOS os apps pra gerente e sub (05/12/2026).
// "Vamos ter que criar a trava no app: na segunda, quem não tiver lançado as notas vai
//  precisar lançar." A trava existia só dentro do Lojas, pra quem tem a aba Entradas: na
// Caxias quem abre o Lojas é a estoquista (sem Entradas) e a gerência não abre — nunca pegou.
// Cenário: segunda 07/12. Caxias recebeu R$ 30.604 na semana de 23/11 e R$ 31.704 na de
// 30/11, e não lançou nota nenhuma (os números reais de hoje).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const pub = f => CAMINHOS.pub(f);
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

// cen.nf: { semana: valor lançado } ; cen.rec: { semana: valor recebido }
function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    // Nota a nota da semana cobrada (14/12/2026): fora da contagem de semanas lidas.
    if (/rpc\/gn_nf_semana_notas_situacao/.test(u)) return json([]);
    if (/rpc\/gn_nf_semana/.test(u)) {
      if (cen.falhar) return r.abort('internetdisconnected');
      const sem = JSON.parse(req.postData() || '{}').p_semana;
      cen.semanasLidas.push(sem);
      const rows = [{ tipo: 'nf', chave: 'CAXIAS', n: 0, valor: (cen.nf || {})[sem] || 0 }];
      if ((cen.rec || {})[sem]) rows.push({ tipo: 'rec', chave: 'caxias', n: 100, valor: cen.rec[sem] });
      return json(rows);
    }
    if (/rpc\/gn_travas_sync/.test(u)) { cen.sync.push(JSON.parse(req.postData() || '{}')); return json(1); }
    // Isola a trava de NF (11/12/2026, portas entre travas): utensílios cadastrados e a validação da
    // semana sem leitura (falha aberto) — senão as portas delas (Check-list, Página Inicial) abrem.
    if (/gn_lojas\?loja=eq\.CAXIAS&/.test(u)) { const saldo = {}; for (let i = 0; i < 25; i++) saldo['u' + i] = 1; return json([{ all_data: { utensilios_saldo: saldo } }]); }
    if (/AVARIAS_SEM_SEMANA/.test(u)) return r.fulfill({ status: 500, body: '{}' });
    return json([]);
  });
}
const cenario = (extra) => Object.assign({ rec: { '2026-11-23': 30604, '2026-11-30': 31704 }, nf: {}, semanasLidas: [], sync: [] }, extra || {});

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arquivo, cargo, opts) => {
    opts = opts || {};
    const cen = opts.cen || cenario();
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, opts.quando || '2026-12-07T10:00:00');
    await x.addInitScript(([cargo, loja, chaveSessao]) => { try { localStorage.setItem(chaveSessao, JSON.stringify({ id: 9, nome: 'Renata', cargo, loja, permissoes: {}, ts: Date.now() })); } catch (e) {} },
      [cargo, opts.loja || 'CAXIAS', opts.chaveSessao || 'gn_session_v1']);
    await rotas(x, cen);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(arquivo + ': ' + String(e)));
    await p.goto('file://' + pub(arquivo));
    await p.waitForTimeout(opts.espera || 2500);
    const t = await p.evaluate(() => { const ov = document.getElementById('gn-nf-bloqueio'); return ov ? ov.textContent.replace(/\s+/g, ' ') : ''; });
    return { t, p, x, cen };
  };
  const so = async (...a) => { const r = await abrir(...a); await r.x.close(); return r; };

  let r = await abrir('gn-pedidos.html', 'gerente');
  check('segunda 07/12: gerente da Caxias abre o CAIXA e é travado',
    /Notas fiscais da semana não lançadas/.test(r.t) && /Lojas › Entradas/.test(r.t) && /com a data da nota/.test(r.t), r.t.slice(0, 300));
  check('…as DUAS semanas sem nota aparecem (23/11 continua cobrada mesmo com a 30/11 fechada)',
    /Semana de 23\/11 a 29\/11/.test(r.t) && /Semana de 30\/11 a 06\/12/.test(r.t) && r.cen.semanasLidas.sort().join() === '2026-11-23,2026-11-30', { t: r.t, lidas: r.cen.semanasLidas });
  check('…com recebido, lançado e o mínimo pra liberar',
    /Recebido \(confirmado na Entrega\): R\$ 30\.604,00 · 100 itens/.test(r.t) && /NF lançada: R\$ 0,00 — mínimo pra liberar: R\$ 15\.302,00/.test(r.t), r.t);
  check('o caso entra no ranking de bloqueios como Nota fiscal',
    r.cen.sync.some(s => s.p_loja === 'CAXIAS' && s.p_app === 'nf_acesso' && s.p_ativas.length === 1 && s.p_ativas[0].tipo === 'nota_fiscal' && /23\/11/.test(s.p_ativas[0].detalhe)), r.cen.sync);
  // Lança as notas (em outro aparelho) e clica "Já lancei — verificar de novo".
  r.cen.nf = { '2026-11-23': 16000, '2026-11-30': 20000 };
  await r.p.evaluate(() => document.getElementById('gn-nf-rever').click());
  await r.p.waitForFunction(() => !document.getElementById('gn-nf-bloqueio'), null, { timeout: 8000 }).catch(() => {});
  check('lançou acima da metade nas duas e clicou "Já lancei": a tela some', await r.p.evaluate(() => !document.getElementById('gn-nf-bloqueio')));
  check('…e o caso é dado como resolvido no registro', r.cen.sync.some(s => s.p_app === 'nf_acesso' && s.p_ativas.length === 0));
  await r.x.close();

  r = await abrir('gn-pedidos.html', 'gerente');
  await r.p.evaluate(() => document.getElementById('gn-nf-lancar').click());
  await r.p.waitForTimeout(800);
  check('o botão leva direto pro Lojas, na aba Entradas', /gn-lojas\.html\?tab=entradas/.test(r.p.url()), r.p.url());
  await r.x.close();

  r = await so('gn-checklist.html', 'sub_gerente');
  check('o Check-list também trava pro sub', /Notas fiscais da semana não lançadas/.test(r.t), r.t.slice(0, 120));
  r = await so('gn-home.html', 'gerente', { espera: 4000 });
  check('a Página Inicial também trava (não tem trava de NF própria)', /Notas fiscais da semana não lançadas/.test(r.t), r.t.slice(0, 120));
  r = await so('gn-comandas.html', 'gerente', { chaveSessao: 'gn_comandas_session_v1' });
  check('Comandas (sessão própria) também trava', /Notas fiscais da semana não lançadas/.test(r.t), r.t.slice(0, 120));
  r = await so('gn-lojas.html', 'gerente', { espera: 4000 });
  check('o app Lojas NÃO ganha essa tela: é onde se lança (lá vale a trava dele, só Entradas)', r.t === '', r.t.slice(0, 120));

  r = await so('gn-pedidos.html', 'gerente', { cen: cenario({ nf: { '2026-11-23': 16000 } }) });
  check('23/11 lançada (acima da metade) e 30/11 não: trava só pela 30/11',
    /Semana de 30\/11 a 06\/12/.test(r.t) && !/Semana de 23\/11/.test(r.t), r.t.slice(0, 300));
  r = await so('gn-pedidos.html', 'gerente', { cen: cenario({ nf: { '2026-11-23': 15302, '2026-11-30': 15852 } }) });
  check('exatamente a metade nas duas: libera', r.t === '', r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'estoquista');
  check('estoquista não é travada (não tem como lançar nota)', r.t === '', r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'caixa');
  check('cargo caixa não é travado', r.t === '', r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'supervisao', { loja: 'GERAL' });
  check('supervisão (GERAL) não é travada', r.t === '', r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'gerente', { loja: 'MAGLIA' });
  check('Maglia fora (não citada)', r.t === '' && r.cen.semanasLidas.length === 0, r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'gerente', { cen: cenario({ falhar: true }) });
  check('sem rede: não trava (falha aberto)', r.t === '', r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'gerente', { cen: cenario({ rec: {} }) });
  check('nada recebido nas semanas: não trava', r.t === '', r.t.slice(0, 120));
  // 06/12/2026: "a trava já entrou agora, o certo é amanhã" — a tela só fecha a partir da
  // segunda 07/12, mesmo com a 23/11 fechada desde 30/11.
  r = await so('gn-pedidos.html', 'gerente', { quando: '2026-12-06T22:10:00-03:00' });
  check('domingo 06/12, 22h10: ainda não trava (começa na segunda 07/12)', r.t === '', r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'gerente', { quando: '2026-12-05T15:00:00-03:00' });
  check('sábado 05/12 (dia em que a trava subiu): não trava', r.t === '', r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'gerente', { quando: '2026-12-07T00:05:00-03:00' });
  check('segunda 07/12, 00h05 (Brasília): já trava', /Notas fiscais da semana não lançadas/.test(r.t), r.t.slice(0, 120));
  r = await so('gn-pedidos.html', 'gerente', { quando: '2026-11-27T10:00:00' });
  check('sexta 27/11 (semana fechada 16/11, antes do início 23/11): não cobra nada', r.t === '' && r.cen.semanasLidas.length === 0, { t: r.t, lidas: r.cen.semanasLidas });

  // Loja inativa (status em cache local): não cobra quem não opera.
  {
    const cen = cenario();
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-07T10:00:00');
    await x.addInitScript(() => { try {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 9, nome: 'Renata', cargo: 'gerente', loja: 'CAXIAS', permissoes: {}, ts: Date.now() }));
      localStorage.setItem('gn_lojas_status_v1', JSON.stringify([{ loja_slug: 'caxias', ativa: false, desde: '2026-12-01' }]));
    } catch (e) {} });
    await rotas(x, cen);
    const p = await x.newPage(); p.on('pageerror', e => erros.push('inativa: ' + String(e)));
    await p.goto('file://' + pub('gn-pedidos.html'));
    await p.waitForTimeout(2500);
    const t = await p.evaluate(() => { const ov = document.getElementById('gn-nf-bloqueio'); return ov ? ov.textContent : ''; });
    check('loja inativa: não cobra nota', t === '' && cen.semanasLidas.length === 0, { t: t.slice(0, 100), lidas: cen.semanasLidas });
    await x.close();
  }

  // Trava do próprio Lojas: agora cobra todas as semanas pendentes, não só a última.
  {
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-07T10:00:00');
    await x.route('**/rest/v1/**', rr => rr.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await x.route('https://cdn.jsdelivr.net/**', rr => rr.abort());
    const p = await x.newPage(); p.on('pageerror', e => erros.push('lojas: ' + String(e)));
    await p.goto('file://' + pub('gn-lojas.html'));
    await p.waitForFunction(() => { try { return typeof _calcularNotasFiscaisPendentes === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
    const lj = await p.evaluate(async () => {
      _entregasVencidasAtivas = []; _barrisSemPendente = false;
      loja = 'CAXIAS'; usuarioAtual = { nome: 'Renata', cargo: 'gerente', loja }; abasPermitidas = null;
      Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
      const REC = { '2026-11-23': 30604, '2026-11-30': 31704 };
      window.__sem = [];
      sbRequest = async (rota, opt) => {
        if (/rpc\/gn_nf_semana/.test(rota)) { const s = JSON.parse(opt.body).p_semana; window.__sem.push(s); return [{ tipo: 'rec', chave: 'caxias', n: 100, valor: REC[s] || 0 }, { tipo: 'nf', chave: 'CAXIAS', n: 0, valor: 0 }]; }
        return [];
      };
      tab = 'home'; try { render(); } catch (e) {}
      await _atualizarTravaNotaFiscal();
      const ov = document.getElementById('nota-fiscal-trava-overlay');
      const antes = { pend: _notaFiscalPendenciasAtivas.map(x => x.semIni), texto: ov ? ov.innerText.replace(/\s+/g, ' ') : '', sem: window.__sem.slice().sort() };
      // Nota de 25/11 lançada hoje (vai pro balde 23/11 pela data) cobre a 23/11.
      entradasAll['CAXIAS|2026-11-23'] = [{ id: Date.now() + 'x', insumo: 'X', qtd: 100, custoUnit: 160, dataNF: '2026-11-25', nf: '9' }];
      await _atualizarTravaNotaFiscal();
      return { antes, depois: _notaFiscalPendenciasAtivas.map(x => x.semIni) };
    });
    check('Lojas: as duas semanas sem nota aparecem na trava dele',
      lj.antes.pend.join() === '2026-11-23,2026-11-30' && /Semana de 23\/11 a 29\/11/.test(lj.antes.texto) && /Semana de 30\/11 a 06\/12/.test(lj.antes.texto) && /nas semanas abaixo/.test(lj.antes.texto), lj.antes);
    check('Lojas: lançada a nota de 25/11, sobra só a 30/11', lj.depois.join() === '2026-11-30', lj.depois);
    await x.close();
  }

  // Aviso (não trava) pra quem não tem a aba Entradas — a estoquista que abre o Lojas.
  {
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-07T10:00:00');
    await x.route('**/rest/v1/**', rr => rr.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const p = await x.newPage(); p.on('pageerror', e => erros.push('aviso: ' + String(e)));
    await p.goto('file://' + pub('gn-lojas.html'));
    await p.waitForFunction(() => { try { return typeof _atualizarAvisoNfSemAba === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
    const rodar = (cfg) => p.evaluate(async (cfg) => {
      _entregasVencidasAtivas = []; _barrisSemPendente = false; _avisoNfFechadoNestaSessao = false;
      loja = cfg.loja || 'CAXIAS'; usuarioAtual = { nome: 'Jandy', cargo: cfg.cargo, loja }; abasPermitidas = cfg.abas;
      Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
      Object.entries(cfg.entradas || {}).forEach(([k, v]) => { entradasAll[k] = v; });
      const REC = { '2026-11-23': 30604, '2026-11-30': 31704 };
      sbRequest = async (rota, opt) => {
        if (/rpc\/gn_nf_semana/.test(rota)) { if (cfg.falha) throw new Error('offline'); const s = JSON.parse(opt.body).p_semana; return [{ tipo: 'rec', chave: 'caxias', n: 100, valor: REC[s] || 0 }, { tipo: 'nf', chave: 'CAXIAS', n: 0, valor: 0 }]; }
        return [];
      };
      tab = 'pedido'; try { render(); } catch (e) {}
      await _atualizarTravaNotaFiscal();
      await new Promise(r => setTimeout(r, 50));
      const bar = document.getElementById('aviso-nf-bar');
      const vis = bar && getComputedStyle(bar).display !== 'none';
      const res = { vis, txt: vis ? bar.innerText.replace(/\s+/g, ' ') : '', trava: _notaFiscalPendenciasAtivas.length, overlay: !!document.getElementById('nota-fiscal-trava-overlay') };
      goTab('pedido'); res.foiPedido = tab === 'pedido';
      if (cfg.fechar) { fecharAvisoNf(); res.depoisFechar = getComputedStyle(bar).display !== 'none'; }
      return res;
    }, cfg);
    const ABAS_ESTOQ = ['pedido', 'entrega', 'notas'];
    let a = await rodar({ cargo: 'estoquista', abas: ABAS_ESTOQ, fechar: true });
    check('estoquista sem a aba Entradas: vê a faixa com as duas semanas e "avise a gerência"',
      a.vis && /Semana de 23\/11 a 29\/11/.test(a.txt) && /Semana de 30\/11 a 06\/12/.test(a.txt) && /recebido R\$ 30\.604,00, nota lançada R\$ 0,00/.test(a.txt) && /Avise a gerência/.test(a.txt), a);
    check('…mas NÃO é travada: segue usando Pedido/Entrega', a.trava === 0 && !a.overlay && a.foiPedido, a);
    check('…e o × esconde a faixa', a.depoisFechar === false, a);
    a = await rodar({ cargo: 'estoquista', abas: ABAS_ESTOQ, entradas: {
      'CAXIAS|2026-11-23': [{ id: '1', qtd: 100, custoUnit: 160, dataNF: '2026-11-25' }],
      'CAXIAS|2026-11-30': [{ id: '2', qtd: 100, custoUnit: 160, dataNF: '2026-12-01' }] } });
    check('notas lançadas acima da metade: a faixa some', !a.vis, a);
    a = await rodar({ cargo: 'gerente', abas: null });
    check('gerente (tem Entradas): sem faixa — pra ele vale a trava', !a.vis && a.trava === 2, a);
    a = await rodar({ cargo: 'estoquista', abas: ABAS_ESTOQ, loja: 'MAGLIA' });
    check('Maglia: sem faixa', !a.vis, a);
    a = await rodar({ cargo: 'estoquista', abas: ABAS_ESTOQ, falha: true });
    check('sem rede: sem faixa', !a.vis, a);
    await x.close();
  }

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
