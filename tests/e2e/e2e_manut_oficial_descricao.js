// App Manutenção › Registrar (oficial): descrição obrigatória (pedido do dono, 23/12/2026).
// Um registro "Estrutura" de 06/08 foi salvo sem descrição nem setor, e a Nova América ficou
// com um "Confirmar que foi resolvido" sem saber de quê. Cobra, com toque no botão de verdade:
//  - vazio, só espaços ou menos de 10 letras: não grava, não envia foto, avisa junto do campo,
//    e o que já foi preenchido fica; digitar limpa o aviso;
//  - com descrição: grava UM registro, com o texto, sem apagar os que já existiam;
//  - registro antigo sem descrição continua podendo ter o status salvo.
// Contraprova: ARQ_MANUT=public/_base_manut.html (origin/main) falha.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const MANUT = process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 300))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true });
  const velho = { id: 'of_1', tipo: 'Estrutura', setor: null, descricao: null, status: 'Pendente', confirmado_loja: false, created_at: '2026-08-06T13:44:20Z' };
  let banco = { manut_oficial_items: [velho], outra_coisa: 7 }; const gravou = [];
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), gl = /\/gn_lojas\?/.test(q.url());
    if (gl && q.method() === 'PATCH') { banco = JSON.parse(q.postData()).all_data; gravou.push(1); return r.fulfill({ status: 204, body: '' }); }
    r.fulfill({ status: 200, contentType: 'application/json', body: gl ? JSON.stringify([{ loja: 'NOVA_AMERICA', all_data: banco }]) : '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + MANUT);
  await CAMINHOS.esperarApp(page, ['S', 'TIPOS'], ['renderRegistrarPanel', 'salvarRegistro', 'salvarStatusOficial']);
  await page.evaluate((v) => {
    S.usuario = { nome: 'Marcos', cargo: 'mestre', loja: 'GERAL' };
    window.__fotos = 0; window.gnUploadFotoStorage = async () => { window.__fotos++; return 'https://x/f.jpg'; };
    document.querySelectorAll('body > div').forEach(d => { const c = getComputedStyle(d); if (c.position === 'fixed' && parseInt(c.zIndex) >= 900) d.style.display = 'none'; });
    document.getElementById('login').style.display = 'none'; document.getElementById('app').classList.remove('hidden');
    S.itens = [Object.assign({}, v, { _loja: 'Nova América', _data: '2026-08-06', _source: 'oficial' })];
    S.lojaFiltro = 'Todas'; S.filtro = 'Registrar'; abrirOfForm(); S._ofFotoB64 = 'data:image/jpeg;base64,AAAA';
  }, velho);
  const salvar = async () => { await page.locator('#of-save-btn').evaluate(b => b.click()); await page.waitForTimeout(200); };
  const aviso = () => page.evaluate(() => { const e = document.getElementById('of-desc-erro'); return e && getComputedStyle(e).display !== 'none' ? e.textContent : ''; });
  await page.selectOption('#of-loja', 'Nova América'); await page.fill('#of-setor', 'Cozinha');

  for (const [nome, txt] of [['vazia', ''], ['só espaços', '            '], ['curta ("porta")', 'porta']]) {
    if (await page.locator('#of-desc').count()) await page.fill('#of-desc', txt);
    const antes = gravou.length;
    if (await page.locator('#of-save-btn').count()) await salvar();
    check(`descrição ${nome}: não grava e avisa no campo`, gravou.length === antes && (await aviso()) !== '', { gravou: gravou.length });
  }
  check('e não envia a foto antes de ter descrição', await page.evaluate(() => window.__fotos) === 0);
  const aberto = await page.locator('#of-desc').count() === 1;
  check('o formulário continua aberto com loja e setor preenchidos', aberto && await page.inputValue('#of-loja') === 'Nova América' && await page.inputValue('#of-setor') === 'Cozinha');
  if (aberto) {
    await page.locator('#of-desc').pressSequentially('s');
    check('digitar limpa o aviso', (await aviso()) === '');
    check('nada passa da largura do celular (360)', await page.evaluate(() => document.documentElement.scrollWidth) <= 360);
    await page.fill('#of-desc', '  Freezer da cozinha não gela  '); await salvar();
    const l = banco.manut_oficial_items;
    check('com descrição grava um registro, com o texto', gravou.length === 1 && l.length === 2 && l[1].descricao === 'Freezer da cozinha não gela' && l[1].setor === 'Cozinha', l);
    check('sem apagar o que já existia na loja', l[0].id === 'of_1' && banco.outra_coisa === 7, banco);
  }
  await page.evaluate(async () => { renderRegistrarPanel(); document.getElementById('sel-of_1').value = 'Resolvido'; await salvarStatusOficial('Nova América', 'of_1'); });
  check('registro antigo sem descrição ainda muda de status', banco.manut_oficial_items[0].status === 'Resolvido', banco.manut_oficial_items[0]);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte estourou: ' + (e && e.message || e)); process.exit(1); });
