// RH › conferência do caixa: ao confirmar, as fotos das despesas são apagadas (já serviram
// de auditoria). 17/12/2026, varredura pedida pelo Tiago: só o espelho em
// checklist_diario.despesas[] era limpo — gn_caixa_despesa.foto, que é a fonte da verdade
// desde set/2026, continuava apontando pro arquivo apagado. 1.351 despesas com link quebrado
// (o Caixa e a aba Despesas do RH mostravam foto que não abre).
// Agora: tira o link de gn_caixa_despesa e só então apaga o arquivo; se tirar o link falhar,
// não apaga (nunca deixa link pra arquivo que não existe).
// 22/12/2026: o link sai pela função do banco com crachá (gn_rh_caixa_fotos_limpar), que devolve
// os links que tirou; o app só apaga esses arquivos.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const RH = process.env.ARQ_RH || CAMINHOS.pub('gn-rh.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 400) : '')); c ? ok++ : falhou++; };

const SB = 'https://ncxttwvpafajnilpjbol.supabase.co';
const FOTO = n => SB + '/storage/v1/object/public/gn-fotos/caixa-despesa/' + n + '.jpeg';

async function rodar(browser, falharPatch) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1100, height: 900 } });
  const page = await ctx.newPage();
  const log = [];
  await ctx.route('**/storage/v1/object/**', route => { log.push({ t: 'del', m: route.request().method(), u: route.request().url() }); return route.fulfill({ status: 200, body: '{}' }); });
  await ctx.route('**/rest/v1/**', async route => {
    const req = route.request(), url = decodeURIComponent(req.url()), m = req.method();
    if (/rpc\/gn_rh_caixa_fotos_limpar/.test(url)) {
      log.push({ t: 'limpar', b: req.postData() });
      return falharPatch ? route.fulfill({ status: 400, contentType: 'application/json', body: '{"code":"P0001","message":"erro"}' })
        : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ foto_sistema: null, despesas: [FOTO('a'), FOTO('b')] }) });
    }
    if (/\/gn_caixa_(despesa|fechamento)/.test(url) && m !== 'GET') log.push({ t: 'direto', u: url });
    if (/checklist_diario/.test(url) && m === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ despesas: [{ id: 'x', valor: 10, foto: FOTO('a') }] }]) });
    if (m === 'PATCH') log.push({ t: 'patch', u: url, b: req.postData() });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  for (let t = 1; ; t++) {
    await page.goto('file://' + RH);
    try { await page.waitForFunction(() => { try { return typeof _limparFotosCaixaConferido === 'function' && typeof db !== 'undefined'; } catch (e) { return false; } }, { timeout: 25000 }); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: o RH não carregou'); console.log('\n0 ok, 1 falhou'); await browser.close(); process.exit(1); } }
  }
  await page.evaluate(async () => { S.usuario = { id: 6, nome: 'Rita', cargo: 'rh' }; window.gnCrachaDe = () => 'cracha-rh'; await _limparFotosCaixaConferido('F1', { chkKey: 'Bangu' }, '2026-12-10', null); await new Promise(r => setTimeout(r, 300)); });
  await ctx.close();
  return log;
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  let log = await rodar(browser, false);
  const pd = log.find(x => x.t === 'limpar');
  check('tira os links pela função, com crachá e só daquele fechamento', !!pd && /"p_fechamento_id":"F1"/.test(pd.b) && /"p_token":"cracha-rh"/.test(pd.b), JSON.stringify(log));
  check('nada grava direto nas tabelas do caixa', !log.some(x => x.t === 'direto'), JSON.stringify(log));
  const idxPatch = log.findIndex(x => x.t === 'limpar');
  const dels = log.filter(x => x.t === 'del' && x.m === 'DELETE').map(x => x.u);
  check('apaga os dois arquivos das despesas', dels.some(u => /caixa-despesa\/a\.jpeg/.test(u)) && dels.some(u => /caixa-despesa\/b\.jpeg/.test(u)), JSON.stringify(dels));
  check('…só DEPOIS de tirar o link', log.findIndex(x => x.t === 'del' && /b\.jpeg/.test(x.u)) > idxPatch, JSON.stringify(log.map(x => x.t)));
  check('o espelho do Check-list continua sendo limpo', log.some(x => x.t === 'patch' && /checklist_diario/.test(x.u) && /"foto":""/.test(x.b || '')), JSON.stringify(log));

  log = await rodar(browser, true);
  const delsB = log.filter(x => x.t === 'del' && x.m === 'DELETE' && /b\.jpeg/.test(x.u));
  check('se tirar o link falhar, o arquivo NÃO é apagado (sem link quebrado)', delsB.length === 0, JSON.stringify(log));

  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); console.log('\n0 ok, 1 falhou'); process.exit(1); });
