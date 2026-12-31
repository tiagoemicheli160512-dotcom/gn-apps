// Topo da Home em "Todas as lojas": "lojas ok" e "💵 cx" (17/12/2026, pedido do dono:
// "Corrigir os chips").
//  Antes: ok = caixa de HOJE fechado + checklist de hoje. O caixa só fecha à noite, então o
//  chip ficava "⛔ 0/N lojas ok" e "💵 0/N cx" o dia todo, e a Maglia (que não usa Caixa nem
//  Check-list no app) impedia o verde até de noite.
//  Agora: caixa cobrado é o do dia anterior (o dia vira às 4h), só de quem abriu naquele dia;
//  checklist de hoje só a partir das 12h; Maglia fora desses dois chips.
//  Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) o primeiro cenário
//  falha — lá o caixa consultado é o de hoje e o chip sai "⛔ 0/N".
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-17T13:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'session', 'masterLoja'], ['_renderHealthChips', '_openChipDetail']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  // cen: { cx: {data: [userKey fechados]}, chk: {data: [userKey com checklist] | 'erro'} }
  const rodar = async (iso, cen) => {
    await ctx.clock.setFixedTime(new Date(iso));
    return page.evaluate(async cen => {
      session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      document.getElementById('home-screen').style.display = 'block';
      _fetchFat = async () => ({});
      _manutRedeCache = null;
      const urls = [];
      const chkKey = k => (GN_LOJAS.find(l => l.userKey === k) || {}).chkKey || k;
      window.gnFetchJson = async (u, h, c, fb) => {
        urls.push(u);
        const m = /(?:data|data_operacao)=eq\.(\d{4}-\d{2}-\d{2})/.exec(u); const d = m && m[1];
        if (/gn_caixa_fechamento/.test(u) && cen.cx === 'erro') return fb;
        if (/gn_caixa_fechamento/.test(u)) return ((cen.cx || {})[d] || []).map(k => ({ loja: k, status: 'FECHADO' }));
        if (/checklist_diario/.test(u)) {
          const v = (cen.chk || {})[d];
          if (v === 'erro') return fb;
          return (v || []).map(k => ({ loja: chkKey(k), manutencao: [] }));
        }
        return fb;
      };
      await _renderHealthChips();
      if (window._healthChipsTimer) { clearTimeout(_healthChipsTimer); _healthChipsTimer = null; }
      const chips = [...document.querySelectorAll('#health-chips > span')].map(e => e.textContent.trim());
      const d = window._chipDetail || {};
      return { chips, urls, lista: LOJAS_LISTA.slice(),
               okLinhas: ((d.ok || {}).lines || []).map(l => l.nome + ' — ' + (l.extra || '')),
               cxTitulo: (d.cx || {}).title, cxLinhas: ((d.cx || {}).lines || []).map(l => l.nome) };
    }, cen);
  };

  const lista = await page.evaluate(() => LOJAS_LISTA.slice());
  const cobradas = lista.filter(k => k !== 'MAGLIA');
  const N = cobradas.length;
  check('há lojas pra testar (e a Maglia está na lista do Painel)', N >= 5 && lista.includes('MAGLIA'), JSON.stringify(lista));
  const semBangu = cobradas.filter(k => k !== 'BANGU');
  const lojasOk = r => r.chips.find(x => /lojas ok/.test(x)) || '';
  const cxChip = r => r.chips.find(x => /^💵/.test(x)) || '';

  // 1) 13h de 17/12, todo mundo fechou o caixa de 16/12 e abriu o checklist de hoje.
  //    Nenhum caixa de hoje ainda (normal: fecha à noite). A Maglia sem nada.
  let r = await rodar('2026-12-17T13:00:00-03:00', { cx: { '2026-12-16': cobradas }, chk: { '2026-12-16': cobradas, '2026-12-17': cobradas } });
  check(`13h, caixa de ontem fechado e checklist aberto: "✅ ${N}/${N} lojas ok"`, lojasOk(r) === `✅ ${N}/${N} lojas ok`, JSON.stringify(r.chips));
  check('13h: sem chip de caixa (o de hoje fecha à noite, não é atraso)', !cxChip(r), JSON.stringify(r.chips));
  check('o caixa consultado é o de ontem (16/12), não o de hoje', r.urls.some(u => /gn_caixa_fechamento\?data=eq\.2026-12-16/.test(u)) && !r.urls.some(u => /gn_caixa_fechamento\?data=eq\.2026-12-17/.test(u)), JSON.stringify(r.urls.filter(u => /caixa/.test(u))));
  check('a Maglia fica fora desses dois chips (não usa Caixa nem Check-list)', N === lista.length - 1 && lojasOk(r).endsWith(`/${N} lojas ok`), lojasOk(r));

  // 2) Bangu não fechou o caixa de ontem.
  r = await rodar('2026-12-17T13:00:00-03:00', { cx: { '2026-12-16': semBangu }, chk: { '2026-12-16': cobradas, '2026-12-17': cobradas } });
  check(`Bangu sem o caixa de ontem: "⚠️ ${N - 1}/${N} lojas ok"`, lojasOk(r) === `⚠️ ${N - 1}/${N} lojas ok`, JSON.stringify(r.chips));
  check('chip "💵 1 sem caixa de 16/12" aparece', cxChip(r) === '💵 1 sem caixa de 16/12', JSON.stringify(r.chips));
  check('tocar no chip mostra Bangu, com a data no título', /16\/12/.test(r.cxTitulo || '') && r.cxLinhas.length === 1 && /Bangu/.test(r.cxLinhas[0]), JSON.stringify([r.cxTitulo, r.cxLinhas]));
  check('a lista do "lojas ok" diz o motivo', r.okLinhas.length === 1 && /Bangu — caixa de 16\/12 não fechado/.test(r.okLinhas[0]), JSON.stringify(r.okLinhas));

  // 3) 9h da manhã: ninguém abriu o checklist de hoje ainda — não é atraso.
  r = await rodar('2026-12-17T09:00:00-03:00', { cx: { '2026-12-16': cobradas }, chk: { '2026-12-16': cobradas, '2026-12-17': [] } });
  check(`9h sem checklist de hoje: continua "✅ ${N}/${N}" (só cobra a partir das 12h)`, lojasOk(r) === `✅ ${N}/${N} lojas ok`, JSON.stringify(r.chips));

  // 4) 13h e Caxias ainda sem checklist de hoje.
  const semCaxias = cobradas.filter(k => k !== 'CAXIAS');
  r = await rodar('2026-12-17T13:00:00-03:00', { cx: { '2026-12-16': cobradas }, chk: { '2026-12-16': cobradas, '2026-12-17': semCaxias } });
  check(`13h, Caxias sem checklist: "⚠️ ${N - 1}/${N} lojas ok"`, lojasOk(r) === `⚠️ ${N - 1}/${N} lojas ok`, JSON.stringify(r.chips));
  check('motivo da Caxias: sem checklist hoje (e sem chip de caixa)', r.okLinhas.length === 1 && /Caxias — sem checklist hoje/.test(r.okLinhas[0]) && !cxChip(r), JSON.stringify([r.okLinhas, r.chips]));

  // 5) Madrugada: às 2h do dia 18 o caixa de 17 ainda pode estar fechando — continua olhando o de 16.
  r = await rodar('2026-12-18T02:00:00-03:00', { cx: { '2026-12-16': cobradas }, chk: { '2026-12-16': cobradas, '2026-12-17': cobradas } });
  check('2h do dia 18: ainda olha o caixa de 16/12 (o dia vira às 4h)', r.urls.some(u => /gn_caixa_fechamento\?data=eq\.2026-12-16/.test(u)) && lojasOk(r) === `✅ ${N}/${N} lojas ok`, JSON.stringify([r.chips, r.urls.filter(u => /caixa/.test(u))]));
  r = await rodar('2026-12-18T05:00:00-03:00', { cx: { '2026-12-17': semBangu }, chk: { '2026-12-17': cobradas, '2026-12-18': [] } });
  check('5h do dia 18: passa a cobrar o caixa de 17/12', r.urls.some(u => /gn_caixa_fechamento\?data=eq\.2026-12-17/.test(u)) && cxChip(r) === '💵 1 sem caixa de 17/12', JSON.stringify([r.chips, r.urls.filter(u => /caixa/.test(u))]));

  // 6) Loja que não abriu ontem (sem checklist de ontem) não tem caixa pra fechar.
  r = await rodar('2026-12-26T13:00:00-03:00', { cx: { '2026-12-25': [] }, chk: { '2026-12-25': [], '2026-12-26': cobradas } });
  check('dia seguinte a um dia sem abrir (Natal): nada cobrado, "✅"', lojasOk(r) === `✅ ${N}/${N} lojas ok` && !cxChip(r), JSON.stringify(r.chips));

  // 7) Sem conseguir ler o checklist de ontem: cobra de todas, como era.
  r = await rodar('2026-12-17T13:00:00-03:00', { cx: { '2026-12-16': semBangu }, chk: { '2026-12-16': 'erro', '2026-12-17': cobradas } });
  check('checklist de ontem não carregou: Bangu sem caixa continua cobrada', cxChip(r) === '💵 1 sem caixa de 16/12', JSON.stringify(r.chips));

  // 8) Nada fechado e nada aberto às 13h: vermelho, como antes.
  r = await rodar('2026-12-17T13:00:00-03:00', { cx: {}, chk: { '2026-12-16': cobradas, '2026-12-17': [] } });
  check(`problema de verdade em todas: "⛔ 0/${N} lojas ok" e "💵 ${N} sem caixa de 16/12"`, lojasOk(r) === `⛔ 0/${N} lojas ok` && cxChip(r) === `💵 ${N} sem caixa de 16/12`, JSON.stringify(r.chips));

  // 9) A leitura falhou (31/12/2026): não é "ninguém fechou o caixa".
  r = await rodar('2026-12-17T13:00:00-03:00', { cx: 'erro', chk: { '2026-12-16': cobradas, '2026-12-17': cobradas } });
  check('caixa não carregou: ninguém é cobrado, o topo diz que não conferiu e não aparece "lojas ok"', !cxChip(r) && !lojasOk(r) && r.chips.some(x => /caixa não conferido/.test(x)) && !r.cxLinhas.length, JSON.stringify(r.chips));
  r = await rodar('2026-12-17T13:00:00-03:00', { cx: { '2026-12-16': cobradas }, chk: { '2026-12-16': cobradas, '2026-12-17': 'erro' } });
  check('check-list de hoje não carregou: ninguém aparece "sem checklist hoje"', !lojasOk(r) && r.chips.some(x => /check-list não conferido/.test(x)) && !r.okLinhas.length, JSON.stringify(r.chips));

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
