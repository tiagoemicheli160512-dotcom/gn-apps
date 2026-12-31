// Home da loja — MENU DE BAIXO (Home B, layout 2027, gn-home-menu.js).
// Pedido do Tiago (18/12/2026): escolheu a "Home B · menu embaixo" entre 3 prévias, com as
// cores de hoje e "botões mais com cara de botão"; "Só quero a mudança mesmo no layout". Cobra:
//  - gerente no celular: menu com 4 botões (Hoje, Números, Equipe, Apps), cada um mostra só a
//    sua parte da MESMA tela (nada some do HTML);
//  - Hoje esconde números, equipe e apps; Números mostra "Como a loja está" e Fechamentos;
//    Equipe mostra "Equipe e agenda"; Apps mostra a grade e o suporte;
//  - o botão Hoje mostra a mesma contagem de "Precisa de você hoje";
//  - o círculo do topo mostra quantos itens do Pra fazer hoje faltam ("faltam 2 hoje"), e
//    "tudo feito" quando não falta nada;
//  - a escolha fica no aparelho; parte vazia diz que está vazia;
//  - Todas as lojas (Painel), cargo que não é gerência, computador (≥768 px) e
//    gn_home_aba = 'todas' ficam sem o menu e com tudo à vista, como antes;
//  - nada passa da largura do celular; nenhum erro de JavaScript.
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) falha logo na espera,
// porque lá não existe _homeMenuIr.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-18T15:00:00');
  // O _env deixa toda suíte sem o menu ('todas'); esta mede o menu, que é o padrão do app.
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_home_aba'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'session', 'masterLoja'], ['showHome', '_homeOrganizar', '_homeMenuIr', '_homeMenuAtualizar']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta o menu da Home)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const espera = (ms) => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 120);
  // Toque pelo próprio botão (evaluate): uma trava em tela cheia (fechamento da semana etc.)
  // pode subir por cima pro gerente de exemplo, e o que se mede aqui é o menu, não a trava.
  const tocar = aba => page.evaluate(a => document.querySelector('#hb-menu button[data-hb="' + a + '"]').click(), aba);

  // Gerente de Bangu. Os cards de cada parte são de exemplo: o que se mede é ONDE aparecem.
  await page.evaluate(async () => {
    session = { id: 7, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true, checklist: true, pedidos: true }, ts: Date.now() }; masterLoja = null;
    try { showHome(session); } catch (e) {}
    await new Promise(r => setTimeout(r, 600));
    const pr = document.getElementById('pra-hoje-card');
    pr.innerHTML = '<div>📌 Pra fazer hoje (exemplo)</div>';
    window._praHojeResumo = { feitos: 1, total: 3 };
    _homeMarcar(pr, 'acao', { icone: '📌', titulo: 'Pra fazer hoje', n: 2, resumo: 'exemplo' });
    const v = document.getElementById('vendas-rede-home-card');
    v.innerHTML = '<div>Venda do mês (exemplo)</div>';
    _homeTile(v, { k: 'venda', rotulo: 'Venda do mês', valor: 'R$ 100,0 mil', abre: ['vendas-rede-home-card'] });
    const esc = document.getElementById('escala-dia-home-card');
    esc.innerHTML = '<div>🗓 Escala de hoje (exemplo)</div>';
    _homeOrganizar();
  });
  await espera(250);

  const estado = () => page.evaluate(() => {
    const vis = el => !!el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== 'none';
    const hs = document.getElementById('home-screen');
    const menu = document.getElementById('hb-menu');
    const botoes = menu ? [...menu.querySelectorAll('button')].map(b => ({ a: b.getAttribute('data-hb'), on: b.classList.contains('on'), t: b.innerText.replace(/\s+/g, ' ').trim() })) : [];
    const anel = document.getElementById('hb-anel');
    return {
      hb: hs.getAttribute('data-hb'), menuVis: vis(menu), botoes,
      acao: vis(document.getElementById('home-sec-acao')), nAcao: (document.getElementById('home-sec-acao') || {}).dataset ? document.getElementById('home-sec-acao').dataset.n : '',
      resultado: vis(document.getElementById('home-sec-resultado')), equipe: vis(document.getElementById('home-sec-equipe')),
      apps: vis(document.getElementById('mod-list')), suporte: vis(document.getElementById('suporte-tecnico')),
      hero: vis(document.getElementById('hero')),
      anel: vis(anel) ? anel.innerText.replace(/\s+/g, ' ').trim() : '', fachada: vis(document.querySelector('#hero .hero-ilustra')),
      vazio: vis(document.getElementById('hb-vazio')) ? document.getElementById('hb-vazio').innerText.trim() : '',
      aba: localStorage.getItem('gn_home_aba'),
      larg: { doc: document.documentElement.scrollWidth, vp: window.innerWidth },
      pe: parseFloat(getComputedStyle(document.body).paddingBottom) || 0,
    };
  });

  let e = await estado();
  check('gerente no celular: abre em ☀️ Hoje com o menu de 4 botões', e.hb === 'hoje' && e.menuVis && e.botoes.map(b => b.a).join(',') === 'hoje,numeros,equipe,apps' && e.botoes[0].on,
    JSON.stringify({ hb: e.hb, m: e.menuVis, b: e.botoes }));
  check('Hoje mostra "Precisa de você hoje" e esconde números, equipe e apps', e.acao && !e.resultado && !e.equipe && !e.apps && !e.suporte && e.hero, JSON.stringify(e));
  check('o botão Hoje mostra a contagem de "Precisa de você hoje"', e.nAcao && e.botoes[0].t.endsWith(String(e.nAcao)), JSON.stringify({ n: e.nAcao, t: e.botoes[0].t }));
  check('o topo mostra o círculo "faltam 2 hoje" (1 de 3 feito) no lugar da fachada', /^2 faltam hoje$/.test(e.anel) && !e.fachada, JSON.stringify({ anel: e.anel, f: e.fachada }));
  await page.evaluate(() => { window._praHojeResumo = { feitos: 2, total: 3 }; window._homeMenuAtualizar(); });
  e = await estado();
  check('com 1 faltando, o círculo diz "1 falta hoje"', e.anel === '1 falta hoje', e.anel);
  await page.evaluate(() => { window._praHojeResumo = { feitos: 3, total: 3 }; window._homeMenuAtualizar(); });
  e = await estado();
  check('sem nada faltando, o círculo diz "tudo feito"', /^✓ tudo feito$/.test(e.anel), e.anel);
  await page.evaluate(() => { window._praHojeResumo = { feitos: 1, total: 3 }; window._homeMenuAtualizar(); });
  e = await estado();
  check('o corpo ganha espaço embaixo pro menu não tampar o fim', e.pe >= 60, e.pe);

  await tocar('numeros'); await espera();
  e = await estado();
  check('📈 Números mostra "Como a loja está" e esconde o resto', e.hb === 'numeros' && e.resultado && !e.acao && !e.equipe && !e.apps && e.botoes[1].on, JSON.stringify(e));
  check('a escolha fica no aparelho', e.aba === 'numeros', e.aba);
  await page.evaluate(() => _homeOrganizar()); await espera();
  e = await estado();
  check('redesenhar a Home mantém a parte escolhida', e.hb === 'numeros' && e.resultado, e.hb);

  await tocar('equipe'); await espera();
  e = await estado();
  check('👥 Equipe mostra "Equipe e agenda" e esconde o resto', e.hb === 'equipe' && e.equipe && !e.acao && !e.resultado && !e.apps, JSON.stringify(e));

  await tocar('apps'); await espera();
  e = await estado();
  check('▦ Apps mostra a grade de apps e o suporte', e.hb === 'apps' && e.apps && e.suporte && !e.acao && !e.resultado, JSON.stringify(e));

  // Parte vazia diz que está vazia
  await page.evaluate(() => { HOME_GRUPOS.find(g => g.sec === 'home-sec-equipe').ids.forEach(id => { const c = document.getElementById(id); if (c) c.innerHTML = ''; });
    _homeOrganizar(); _homeMenuIr('equipe'); });
  await espera();
  e = await estado();
  check('Equipe sem nada pra mostrar avisa em vez de ficar em branco', e.hb === 'equipe' && !e.equipe && /Nada de equipe/.test(e.vazio), JSON.stringify({ eq: e.equipe, v: e.vazio }));

  check('nada passa da largura do celular', e.larg.doc <= e.larg.vp + 1, JSON.stringify(e.larg));

  // 'todas' desliga o menu e mostra tudo como antes
  await page.evaluate(() => { localStorage.setItem('gn_home_aba', 'todas'); _homeMenuAtualizar(); });
  await espera();
  e = await estado();
  check('"todas": sem menu e com tudo à vista, como antes', !e.hb && !e.menuVis && e.acao && e.resultado && e.apps && e.fachada && !e.anel, JSON.stringify(e));

  // Computador: sem menu, nada escondido
  await page.evaluate(() => { localStorage.setItem('gn_home_aba', 'numeros'); _homeMenuAtualizar(); });
  await page.setViewportSize({ width: 1100, height: 900 }); await espera(150);
  e = await estado();
  check('no computador (≥768 px) o menu não aparece e nada fica escondido', !e.menuVis && e.acao && e.resultado && e.apps, JSON.stringify({ m: e.menuVis, a: e.acao, r: e.resultado, ap: e.apps }));
  await page.setViewportSize({ width: 390, height: 860 }); await espera(150);

  // Cargo que não é gerência: sem menu
  await page.evaluate(() => { session = Object.assign({}, session, { cargo: 'caixa' }); _homeMenuAtualizar(); });
  await espera();
  e = await estado();
  check('cargo que não é gerência fica sem o menu', !e.hb && !e.menuVis, JSON.stringify({ hb: e.hb, m: e.menuVis }));

  // Todas as lojas: o Painel tem o menu dele; o da Home some
  await page.evaluate(() => { session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('dash-section').style.display = 'block'; _homeMenuAtualizar(); });
  await espera();
  e = await estado();
  check('em Todas as lojas (Painel aberto) o menu da Home não aparece', !e.hb && !e.menuVis, JSON.stringify({ hb: e.hb, m: e.menuVis }));
  // Mestre olhando uma loja: menu da Home
  await page.evaluate(() => { masterLoja = 'BANGU'; document.getElementById('dash-section').style.display = 'none'; _homeMenuAtualizar(); });
  await espera();
  e = await estado();
  check('mestre olhando uma loja tem o menu da Home', e.hb === 'numeros' && e.menuVis, JSON.stringify({ hb: e.hb, m: e.menuVis }));

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
