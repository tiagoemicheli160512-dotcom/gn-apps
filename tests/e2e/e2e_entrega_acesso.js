// Entrega sem confirmar fecha os OUTROS apps pra gerente/sub (10/12/2026, "tem que cobrar
// Itaquera sim"): gn-entrega-acesso.js, mesma regra do Lojas (sexta da semana seguinte), a partir
// de 14/12. E o Painel › Atenção acusa a loja que marca "não chegou" fora do normal.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const pub = f => CAMINHOS.pub(f);
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const PROV = [
  { id: 1, loja_slug: 'itaquera', fornecedor: 'COCA COLA', data_entrega: '2026-11-30', data_entrega_fim: null, valor_previsto: 100, exclusao_solicitada_em: null },
  { id: 2, loja_slug: 'itaquera', fornecedor: 'COCA COLA', data_entrega: '2026-11-30', data_entrega_fim: null, valor_previsto: 50.5, exclusao_solicitada_em: null },
  { id: 3, loja_slug: 'itaquera', fornecedor: 'PETICO', data_entrega: '2026-11-24', data_entrega_fim: null, valor_previsto: 675, exclusao_solicitada_em: null },
  { id: 4, loja_slug: 'itaquera', fornecedor: 'PMG', data_entrega: '2026-12-07', data_entrega_fim: null, valor_previsto: 900, exclusao_solicitada_em: null },     // prazo 18/12
  { id: 5, loja_slug: 'itaquera', fornecedor: 'WASAN', data_entrega: '2026-11-10', data_entrega_fim: null, valor_previsto: 80, exclusao_solicitada_em: null },    // antes de 16/11
  { id: 6, loja_slug: 'itaquera', fornecedor: 'KIPOLPA', data_entrega: '2026-11-24', data_entrega_fim: null, valor_previsto: 10, exclusao_solicitada_em: '2026-12-01T10:00:00Z' },
  { id: 7, loja_slug: 'itaquera', fornecedor: 'HUMBERTO', data_entrega: '2026-11-25', data_entrega_fim: '2026-12-02', valor_previsto: 3300, exclusao_solicitada_em: null }, // período: prazo 11/12
];
const NAO_CHEGOU = [
  { loja_slug: 'itaquera', respondidos: 107, nao_chegou: 107, valor: 20024.03, quem: 'Jonas, Júnior', ultimo: '2026-12-08T14:41:37Z' },
  { loja_slug: 'caxias', respondidos: 204, nao_chegou: 16, valor: 2472.82, quem: 'Jandy', ultimo: '2026-12-07T17:26:53Z' },
  { loja_slug: 'pedreira', respondidos: 8, nao_chegou: 8, valor: 100, quem: 'Gabriel', ultimo: '2026-12-07T17:26:53Z' },   // 100% mas só 8 itens
  { loja_slug: 'maglia', respondidos: 40, nao_chegou: 40, valor: 999, quem: 'X', ultimo: '2026-12-07T17:26:53Z' },
];

function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/\/gn_provisoes\?/.test(u) && /status=eq\.AGUARDANDO/.test(u) && /exclusao_solicitada_em=is\.null/.test(u) && /valor_previsto/.test(u)) {
      cen.consultas.push(u);
      if (cen.falhar) return json({ message: 'erro' }, 500);
      const slug = (u.match(/loja_slug=eq\.([^&]+)/) || [])[1];
      return json(cen.prov.filter(p => p.loja_slug === slug));
    }
    if (/rpc\/gn_entrega_nao_chegou/.test(u)) { cen.nc.push(JSON.parse(req.postData() || '{}')); return json(NAO_CHEGOU); }
    if (/rpc\/gn_travas_sync/.test(u)) { cen.sync.push(JSON.parse(req.postData() || '{}')); return json(1); }
    return json([]);
  });
}
const cenario = () => ({ prov: JSON.parse(JSON.stringify(PROV)), consultas: [], nc: [], sync: [], falhar: false });

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arquivo, cargo, quando, cen, lojaSess, espera) => {
    cen = cen || cenario();
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, quando);
    await x.addInitScript(([cargo, loja]) => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Júnior', cargo, loja, permissoes: {}, ts: Date.now() })); } catch (e) {} }, [cargo, lojaSess || 'ITAQUERA']);
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await rotas(x, cen);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(arquivo + ': ' + String(e)));
    await p.goto('file://' + pub(arquivo));
    await p.waitForTimeout(espera || 2500);
    const t = await p.evaluate(() => { const ov = document.getElementById('gn-entrega-bloqueio'); return ov ? ov.textContent.replace(/\s+/g, ' ') : ''; });
    return { t, p, x, cen };
  };

  let r = await abrir('gn-pedidos.html', 'gerente', '2026-12-13T10:00:00');
  if (!(await r.p.evaluate(() => !!window.gnEntregaAcesso))) {
    console.log('FALHOU: gn-entrega-acesso.js não está carregado (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  // ── Regra pura ──
  const regra = await r.p.evaluate(() => {
    const E = window.gnEntregaAcesso;
    return {
      sexta: E.prazoSexta({ data_entrega: '2026-11-30' }),
      sextaDom: E.prazoSexta({ data_entrega: '2026-12-06' }),
      periodo: E.prazoSexta({ data_entrega: '2026-11-25', data_entrega_fim: '2026-12-02' }),
      no11: E.vencida({ data_entrega: '2026-11-30' }, '2026-12-11'),
      no12: E.vencida({ data_entrega: '2026-11-30' }, '2026-12-12'),
      antes: E.vencida({ data_entrega: '2026-11-10' }, '2026-12-14'),
      excl: E.vencida({ data_entrega: '2026-11-24', exclusao_solicitada_em: 'x' }, '2026-12-14'),
    };
  });
  check('prazo = sexta da semana seguinte (30/11 e 06/12 → 11/12; período usa o fim)', regra.sexta === '2026-12-11' && regra.sextaDom === '2026-12-11' && regra.periodo === '2026-12-11', regra);
  check('na própria sexta ainda não venceu; no sábado venceu', !regra.no11 && regra.no12, regra);
  check('antes de 16/11 e com pedido de exclusão não cobra', !regra.antes && !regra.excl, regra);
  // A regra é a MESMA do Lojas (_entregaPrazoSexta/_entregaPrazoVencido).
  check('domingo 13/12 (antes de 14/12): ainda NÃO fecha o Caixa nem consulta', r.t === '' && !r.cen.consultas.length, { t: r.t, n: r.cen.consultas.length });
  await r.x.close();

  r = await abrir('gn-pedidos.html', 'gerente', '2026-12-14T10:00:00');
  check('segunda 14/12: gerente da Itaquera é travado com 4 itens vencidos',
    /Entregas sem confirmar/.test(r.t) && /4 itens de pedido passaram do prazo/.test(r.t), r.t.slice(0, 400));
  check('…agrupado por pedido, mais antigo primeiro, com valor e prazo',
    /PETICO · prevista 24\/11 · 1 item · R\$ 675,00 · prazo era 04\/12.*COCA COLA · prevista 30\/11 · 2 itens · R\$ 150,50 · prazo era 11\/12.*HUMBERTO · prevista 02\/12 · 1 item · R\$ 3\.300,00 · prazo era 11\/12/.test(r.t), r.t);
  check('…sem o que ainda está no prazo, o de antes de 16/11 e o com exclusão', !/PMG|WASAN|KIPOLPA/.test(r.t), r.t);
  check('…avisa que "não chegou" no que chegou não resolve', /Marcar "não chegou" no que chegou não resolve/.test(r.t), r.t);
  check('…e entra no ranking de bloqueios (tipo entrega)', r.cen.sync.some(s => s.p_app === 'entrega_acesso' && s.p_tipos.join() === 'entrega' && s.p_ativas.length === 1 && /4 item\(ns\) sem confirmar/.test(s.p_ativas[0].detalhe)), r.cen.sync);
  // Confirmou no Lojas → "Já confirmei" libera.
  r.cen.prov = r.cen.prov.filter(p => [4, 5, 6].includes(p.id));
  await r.p.evaluate(() => document.getElementById('gn-entrega-rever').click());
  await r.p.waitForFunction(() => !document.getElementById('gn-entrega-bloqueio'), null, { timeout: 8000 }).catch(() => {});
  check('confirmou e tocou em "Já confirmei": a tela some', await r.p.evaluate(() => !document.getElementById('gn-entrega-bloqueio')));
  check('…e o ranking recebe que saiu', r.cen.sync.some(s => s.p_app === 'entrega_acesso' && s.p_ativas.length === 0), r.cen.sync);
  await r.x.close();

  r = await abrir('gn-pedidos.html', 'sub_gerente', '2026-12-14T10:00:00');
  check('sub também é travado', /Entregas sem confirmar/.test(r.t), r.t.slice(0, 120));
  await r.x.close();

  for (const cargo of ['mestre', 'supervisao', 'estoquista', 'caixa']) {
    r = await abrir('gn-pedidos.html', cargo, '2026-12-14T10:00:00', null, null, 1800);
    check(cargo + ' não é travado', r.t === '', r.t.slice(0, 80));
    await r.x.close();
  }
  r = await abrir('gn-pedidos.html', 'gerente', '2026-12-14T10:00:00', null, 'MAGLIA', 1800);
  check('Maglia não é travada', r.t === '' && !r.cen.consultas.length, r.t.slice(0, 80));
  await r.x.close();

  const cf = cenario(); cf.falhar = true;
  r = await abrir('gn-pedidos.html', 'gerente', '2026-12-14T10:00:00', cf, null, 1800);
  check('falha de rede não trava', r.t === '' && r.cen.consultas.length > 0, r.t.slice(0, 80));
  await r.x.close();

  r = await abrir('gn-lojas.html', 'gerente', '2026-12-14T10:00:00', null, null, 3000);
  check('no Lojas esta tela não aparece (lá vale a trava dele, que deixa a Entrega aberta)', r.t === '' && !(await r.p.evaluate(() => !!document.getElementById('gn-entrega-bloqueio'))), r.t.slice(0, 80));
  await r.x.close();

  // ── Painel › Atenção: "não chegou" fora do normal + aviso no card da Home ──
  r = await abrir('gn-home.html', 'mestre', '2026-12-10T10:00:00', null, 'GERAL', 1500);
  await r.p.waitForFunction(() => { try { return typeof _computeAlertas === 'function' && typeof _loadNaoChegou === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  const h = await r.p.evaluate(async () => {
    LOJAS_LISTA = ['ITAQUERA', 'CAXIAS', 'PEDREIRA', 'MAGLIA'];
    _dashNaoChegou = await _loadNaoChegou();
    _dashFat = {}; _dashFatPrev = {}; _dashNfSemana = null; _dashNfFaltando = null;
    const al = _computeAlertas().filter(a => a.ico === '❌');
    return { al: al.map(a => ({ loja: a.loja, sev: a.sev, msg: a.msg, sub: a.sub })),
      antes: _entregaTravaAviso('2026-12-10'), depois: _entregaTravaAviso('2026-12-14') };
  });
  check('Painel pede 14 dias', (r.cen.nc[0] || {}).p_dias === 14, r.cen.nc);
  check('Painel acusa só a Itaquera (Caxias 7,8%, Pedreira com 8 itens e Maglia ficam fora)', h.al.length === 1 && h.al[0].loja === 'ITAQUERA' && h.al[0].sev === 1, h.al);
  check('…com quantos, quanto, quem marcou e o resto da rede',
    h.al[0] && /Itaquera marcou "não chegou" em 107 de 107 itens da Entrega \(100%\)/.test(h.al[0].msg) && /20/.test(h.al[0].msg) && /marcado por Jonas, Júnior/.test(h.al[0].sub) && /no resto da rede é 11,3%/.test(h.al[0].sub), h.al);
  check('card de entregas da Home avisa a data em que passa a fechar os apps', /A partir de 14\/12, item que passar da sexta da semana seguinte fecha os apps de gerente e sub/.test(h.antes) && /^ <b>Item que passa da sexta/.test(h.depois), h);
  await r.x.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
