// Alerta que cita uma loja e vai pra várias (21/12/2026): o recado "pessoal da Itaquera, não
// existe caixa de 20/12" saiu pelo Painel pras 10 lojas — o modal abre com todas marcadas.
// Agora, se o texto cita loja(s) pelo nome e há outras marcadas, o envio pergunta antes:
// OK = só as citadas; Cancelar → "mandar pra todas mesmo assim?" (OK manda, Cancelar não envia).
//
// Mede: a regra pura (_alertaLojasCitadas: sem acento, palavra inteira, apelidos Norte/Rancho,
// "Nova" sozinho não casa) e os três caminhos do envio pelo modal.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 430, height: 950 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await page.waitForFunction(() => { try { return typeof _confirmarEnvioAlertaLojas === 'function' && typeof abrirModalAlertaLojas === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  const temRegra = await page.evaluate(() => typeof _alertaLojasCitadas === 'function');
  check('existe a regra _alertaLojasCitadas', temRegra);
  if (!temRegra) { console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(1); }

  const r = await page.evaluate(async () => {
    const TODAS = ['BANGU', 'CAXIAS', 'SÃO GONÇALO', 'NORTE SHOPPING', 'BOULEVARD', 'RANCHO', 'PEDREIRA', 'NOVA AMERICA', 'ITAQUERA', 'GUARULHOS'];
    const out = {};
    out.itaquera = _alertaLojasCitadas('Boa tarde, pessoal da Itaquera! Não existe caixa de 20/12.', TODAS);
    out.acento = _alertaLojasCitadas('Atenção SAO GONCALO e nova américa', TODAS);
    out.apelido = _alertaLojasCitadas('Norte e Rancho, conferir a nota', TODAS);
    out.nova = _alertaLojasCitadas('Nova regra a partir de hoje pra todos', TODAS);
    out.geral = _alertaLojasCitadas('Reunião às 15h com todos os gerentes', TODAS);
    out.pedaco = _alertaLojasCitadas('Bangus e caxiasense não são lojas', TODAS);
    out.foraMarcadas = _alertaLojasCitadas('pessoal da Itaquera', ['BANGU', 'CAXIAS']);

    // Envio pelo modal
    const chamadas = [];
    window.gnRpcCracha = async (fn, args) => { chamadas.push({ fn, args: JSON.parse(JSON.stringify(args)) }); return { ok: true, data: 1 }; };
    window.alert = () => {};
    session = { id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } };
    const enviar = async (texto, respostas) => {
      abrirModalAlertaLojas();
      document.getElementById('_alerta-loja-motivo').value = texto;
      _alertaLojasMarcarTodas(true);
      const total = document.querySelectorAll('._alerta-loja-chk').length;
      const perguntas = [];
      let i = 0;
      window.confirm = m => { perguntas.push(String(m)); return respostas[i++] !== false; };
      const antes = chamadas.length;
      await _confirmarEnvioAlertaLojas();
      document.getElementById('_alerta-lojas-modal')?.remove();
      const env = chamadas.slice(antes).filter(c => c.fn === 'gn_alerta_urgente_enviar');
      return { perguntas, lojas: env.length ? env[0].args.p_lojas : null, total };
    };
    out.marcadas = (abrirModalAlertaLojas(), document.querySelectorAll('._alerta-loja-chk').length);
    document.getElementById('_alerta-lojas-modal')?.remove();
    out.so = await enviar('Boa tarde, pessoal da Itaquera!', [true, true]);
    out.todasMesmo = await enviar('Boa tarde, pessoal da Itaquera!', [false, true, true]);
    out.desiste = await enviar('Boa tarde, pessoal da Itaquera!', [false, false]);
    out.semCitar = await enviar('Reunião às 15h', [true]);
    return out;
  });

  check('cita a Itaquera', JSON.stringify(r.itaquera) === '["ITAQUERA"]', r.itaquera);
  check('sem acento e maiúsculas casam (São Gonçalo, Nova América)', JSON.stringify(r.acento.sort()) === JSON.stringify(['NOVA AMERICA', 'SÃO GONÇALO']), r.acento);
  check('apelidos: "Norte" = Norte Shopping, "Rancho" = Nova Iguaçu', JSON.stringify(r.apelido.sort()) === JSON.stringify(['NORTE SHOPPING', 'RANCHO']), r.apelido);
  check('"Nova" sozinho não casa loja nenhuma', r.nova.length === 0, r.nova);
  check('recado geral não cita loja', r.geral.length === 0, r.geral);
  check('pedaço de palavra não casa (Bangus, caxiasense)', r.pedaco.length === 0, r.pedaco);
  check('só conta loja que está marcada', r.foraMarcadas.length === 0, r.foraMarcadas);

  check('modal abre com várias lojas marcadas', r.marcadas >= 2, r.marcadas);
  check('texto cita a Itaquera: pergunta antes', r.so.perguntas.length >= 1 && /Itaquera/.test(r.so.perguntas[0]) && /SÓ pra/.test(r.so.perguntas[0]), r.so.perguntas);
  check('OK = manda só pra Itaquera', JSON.stringify(r.so.lojas) === '["ITAQUERA"]', r.so.lojas);
  check('a confirmação final diz 1 loja', /pra 1 loja\?/.test(r.so.perguntas[1] || ''), r.so.perguntas);
  check('Cancelar + "mesmo assim" OK = manda pra todas marcadas', Array.isArray(r.todasMesmo.lojas) && r.todasMesmo.lojas.length === r.todasMesmo.total && r.todasMesmo.total > 1, r.todasMesmo);
  check('Cancelar + Cancelar = não envia', r.desiste.lojas === null && r.desiste.perguntas.length === 2, r.desiste);
  check('texto sem loja: só a confirmação de sempre', r.semCitar.perguntas.length === 1 && Array.isArray(r.semCitar.lojas) && r.semCitar.lojas.length === r.semCitar.total, r.semCitar);

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
