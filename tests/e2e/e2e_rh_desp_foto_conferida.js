// RH › Despesas: foto apagada na conferência não é "sem foto" (17/12/2026).
// Desde a correção das fotos de despesa (#1423), confirmar a conferência do caixa tira o link
// da despesa junto com o arquivo. Sem isto, a despesa conferida passava a contar como "sem
// foto" (âmbar) na aba Despesas — como se a loja não tivesse mandado o comprovante.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const RH = process.env.ARQ_RH || CAMINHOS.pub('gn-rh.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 300) : '')); c ? ok++ : falhou++; };
const IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const FECH = [
  { id: 'fech-conf', loja: 'BANGU', data: '2026-12-15', turno: 'Almoço', gn_caixa_despesa: [
      { categoria: 'transporte', nome: 'Van da carne', valor: 180, foto: null, justificativa: '', paga_dinheiro: true } ] },
  { id: 'fech-aberto', loja: 'BANGU', data: '2026-12-16', turno: 'Jantar', gn_caixa_despesa: [
      { categoria: 'papelaria', nome: 'Bobina', valor: 40, foto: null, justificativa: '', paga_dinheiro: true },
      { categoria: 'agua', nome: 'Galão', valor: 25, foto: IMG, justificativa: '', paga_dinheiro: true } ] },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1100, height: 1000 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-17T15:00:00');
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  let confFalha = false, pediuConf = '';
  await ctx.route('**/rest/v1/**', async route => {
    const url = decodeURIComponent(route.request().url());
    if (url.includes('gn_caixa_fechamento')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FECH) });
    if (url.includes('/gn_lojas?') && url.includes('caixa_conferencias')) {
      pediuConf = url;
      if (confFalha) return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"erro"}' });
      return route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify([{ loja: 'BANGU', confs: { 'fech-conf': { conferido_por: 'RH', conferido_em: '2026-12-16T12:00:00Z' } } }]) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.goto('file://' + RH);
  await page.waitForFunction(() => { try { return typeof carregarDespesas === 'function' && typeof renderDespesas === 'function' && typeof _despAgrupado === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });

  const abrir = () => page.evaluate(async () => {
    S.despMode = 'sem'; S.despData = new Date(2026, 11, 17, 12); S.despAberta = new Set(['BANGU']);
    await carregarDespesas(); renderDespesas();
    const g = _despAgrupado();
    return { lista: S.despLista.map(d => ({ nome: d.nome, foto: !!d.foto, apagada: !!d.fotoApagada })),
      // innerHTML (não innerText): com a tela atrás do login, o innerText junta "foto<br>apagada".
      semFoto: g.semFoto, html: document.getElementById('content').innerHTML
        .replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '),
      // O WhatsApp leva só o resumo por loja; é o PDF que vai lançamento a lançamento.
      pdf: _despRelatorioTexto(false).msg };
  });

  let r = await abrir();
  const van = r.lista.find(d => d.nome === 'Van da carne'), bob = r.lista.find(d => d.nome === 'Bobina');
  check('busca as conferências só das lojas da lista', /loja=in\.\(.*BANGU/.test(pediuConf), pediuConf);
  check('despesa de caixa conferido sem foto = foto apagada na conferência', van && van.apagada && !van.foto, JSON.stringify(r.lista));
  check('despesa de caixa não conferido sem foto continua "sem foto"', bob && !bob.apagada, JSON.stringify(r.lista));
  check('a contagem de "sem foto" só conta a não conferida', r.semFoto === 1, r.semFoto);
  check('a tela diz que a foto foi apagada na conferência', /foto apagada conferido/i.test(r.html), r.html.slice(0, 400));
  check('o cartão da loja diz 1 sem foto', /1 sem foto/.test(r.html), r.html.slice(0, 400));
  check('o PDF diz "foto apagada na conferência" na conferida', /Van da carne · R\$ [\d.,]+ · foto apagada na conferência/.test(r.pdf), r.pdf);
  check('…e "sem foto" na não conferida', /Bobina · R\$ [\d.,]+ · sem foto/.test(r.pdf), r.pdf);
  check('…e nada na que tem foto', /Galão · R\$ [\d.,]+\n/.test(r.pdf), r.pdf);

  confFalha = true;
  r = await abrir();
  check('falha ao ler as conferências: volta a dizer "sem foto" nas duas, sem erro', r.semFoto === 2 && r.lista.every(d => !d.apagada), JSON.stringify(r));

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
