// 11/12/2026: a grade de apps fica no fim da Home, umas três telas abaixo do topo, e o rodapé
// fixo saiu em 19/07. Escolha do dono: um botão "Apps" no topo que desce direto pra grade.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(JSON.stringify(extra)).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 700 } });
  // Sem relógio fixo: o botão não depende de data, e a rolagem suave do navegador anda pelo
  // relógio de animação — fixar o tempo pode deixá-la parada no meio do caminho.
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'MODULES'], ['renderModules', '_showMods']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const tem = await page.evaluate(() => !!document.getElementById('hero-apps-btn'));
  if (!tem) { console.log('FALHOU: o botão Apps não existe neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }

  // Home da loja com conteúdo suficiente pra grade ficar fora da tela.
  const antes = await page.evaluate(() => {
    // Igual a quem está logado: a tela de login sai. Sem isso o foco que o showLoginScreen dá no
    // campo de nome 100 ms depois de abrir caía no meio da rolagem e puxava a página pro topo.
    document.getElementById('login-screen').style.display = 'none';
    document.body.classList.add('home-active');
    document.getElementById('home-screen').style.display = 'block';
    const dash = document.getElementById('dash-section'); dash.style.display = 'block'; dash.style.height = '2500px';
    const sess = { id: 7, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { checklist: true, caixa: true }, ts: Date.now() };
    renderModules(sess, false);
    const b = document.getElementById('hero-apps-btn'), ml = document.getElementById('mod-list');
    return { visivel: getComputedStyle(b).display !== 'none' && b.offsetParent !== null, apps: ml.querySelectorAll('.mod-row').length,
      gradeForaDaTela: ml.getBoundingClientRect().top > innerHeight, texto: b.textContent.replace(/\s+/g, ' ').trim(),
      largura: document.documentElement.scrollWidth };
  });
  check('com apps na grade, o botão Apps aparece no topo', antes.visivel && antes.apps > 0 && /Apps/.test(antes.texto), antes);
  check('a grade começa fora da tela (é o caso que o botão resolve)', antes.gradeForaDaTela, antes);
  check('em 390 px, o botão não alarga a página', antes.largura <= 390, antes.largura);
  await page.click('#hero-apps-btn');
  // A rolagem é suave: espera até 4 s a grade entrar na tela, em vez de um tempo fixo.
  const depois = await page.evaluate(async () => {
    const ler = () => { const r = document.getElementById('mod-list').getBoundingClientRect();
      return { top: Math.round(r.top), y: Math.round(scrollY), h: innerHeight, ov: document.body.style.overflow }; };
    let m = ler();
    for (let i = 0; i < 40 && !(m.y > 0 && m.top >= -2 && m.top < m.h); i++) { await new Promise(r => setTimeout(r, 100)); m = ler(); }
    return m;
  });
  const okRolou = depois.y > 0 && depois.top >= -2 && depois.top < depois.h;
  check('tocar no botão desce até a grade de apps' + (okRolou ? '' : ' ' + JSON.stringify(depois)), okRolou, depois);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
