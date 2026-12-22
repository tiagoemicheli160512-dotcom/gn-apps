// "Quero fazer isso também no app home das lojas, nos números das lojas, pois hoje ao clicar
//  aparece lá embaixo. Se tiver como ao clicar abrir a informação na frente, com a opção de
//  fechar, fica bem melhor." (22/12/2026)
//
// Antes: o card completo abria depois de TODOS os quadradinhos, fora da tela. Agora abre por
// cima (#home-num). O card é o mesmo de sempre (mesmo elemento, botões vivos), não uma cópia.
// Contraprova: no origin/main não existe #home-num — falha no 1º toque.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(JSON.stringify(extra)).slice(0, 300) : '')); c ? ok++ : falhou++; };

const TILES = [
  ['venda', 'vendas-rede-home-card', 'Venda do mês', 3], ['meta', 'venda-mes-home-card', 'Meta de hoje', 2],
  ['cancel', 'cancel-rede-home-card', 'Cancelamento', 2], ['sem10', 'sem10-rede-home-card', 'Nota sem 10%', 2],
  ['couvert', 'couver-home-card', 'Couvert × cachê', 2], ['banco', 'banco-home-card', 'Banco de horas', 40],
  ['ocorr', 'ocorr-rede-home-card', 'Ocorrências no mês', 2], ['acomp', 'acomp-home-loja', 'Carnes e bebidas', 2],
  ['google', 'google-home-card', 'Google', 1], ['anual', 'anual-home-card', 'Ano × ano passado', 4],
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  for (const tela of [
    { nome: 'celular 390', width: 390, height: 780, menu: true, toque: true },
    { nome: 'celular 320', width: 320, height: 600, menu: true, toque: true },
    { nome: 'computador', width: 1280, height: 800 }]) {
    const T = tela.nome + ': ';
    const ctx = await browser.newContext({ viewport: { width: tela.width, height: tela.height }, isMobile: !!tela.toque, hasTouch: !!tela.toque });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-22T15:00:00');
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const page = await ctx.newPage();
    const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'masterLoja'], ['_homeTile', '_homeOrganizar', '_homeTileToggle', '_homeMenuAtualizar']); break; }
      catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
    }
    await page.evaluate(async ({ TILES, menu }) => {
      ['login-screen', 'login'].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = 'none'; });
      document.getElementById('home-screen').style.display = 'flex';
      session = { id: 7, nome: 'Bia', loja: 'BANGU', cargo: 'gerente' }; masterLoja = null;
      window._cliques = 0;
      TILES.forEach(([k, id, rotulo, n]) => {
        const el = document.getElementById(id); el.style.display = '';
        el.innerHTML = `<div style="margin:0 14px 12px;border:1px solid #ccc;border-radius:14px;padding:12px"><button class="btn-card" onclick="window._cliques++">Relatório ${k}</button><input class="campo">` +
          Array.from({ length: n }, (_, i) => `<p style="margin:14px 0">${rotulo} linha ${i + 1}</p>`).join('') + '</div>';
        _homeTile(el, { k, rotulo, valor: 'R$ 10,0 mil', detalhe: 'detalhe ' + k, abre: k === 'venda' ? ['vendas-rede-home-card', 'venda-mes-home-card'] : [id] });
      });
      if (menu) { localStorage.setItem('gn_home_aba', 'numeros'); }
      _homeMenuAtualizar();
      await new Promise(r => setTimeout(r, 60));
    }, { TILES, menu: !!tela.menu });

    const est = () => page.evaluate(() => {
      const f = document.getElementById('home-num'), w = innerWidth, h = innerHeight;
      if (!f) return { semFolha: true };
      const fl = f.querySelector('.fl').getBoundingClientRect(), x = f.querySelector('[aria-label="Fechar"]').getBoundingClientRect();
      const aberta = f.getClientRects().length > 0;
      const topo = (a, b) => { const e = document.elementFromPoint(a, b); return !!e && !!e.closest('#home-num'); };
      return { aberta, tit: f.querySelector('.tit').textContent,
        cards: [...f.querySelectorAll('.home-tiles-gaveta > *')].filter(c => c.getClientRects().length).map(c => c.id),
        dentro: fl.top >= 0 && fl.bottom <= h + 1 && fl.left >= -1 && fl.right <= w + 1,
        naFrente: aberta && topo(w / 2, fl.top + 30) && topo(w / 2, h - 12) && topo(w / 2, 5),
        xNaTela: x.top >= 0 && x.right <= w && x.width >= 44, y: scrollY,
        larga: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
    });
    const tocar = async k => { await page.locator(`.home-tile[data-tile="${k}"]`).click(); await page.waitForTimeout(40); };
    const fechou = () => page.waitForFunction(() => !_homeTileAberto && !document.getElementById('home-num').getClientRects().length, null, { timeout: 3000 }).then(() => true, () => false);
    const x = () => page.click('#home-num [aria-label="Fechar"]');

    let e = await est();
    if (e.semFolha) { check(T + 'o número abre numa folha por cima', false); await ctx.close(); continue; }
    check(T + 'começa fechada', !e.aberta);
    // Toque no primeiro: era o pior caso (o card abria depois dos 10 quadradinhos).
    await tocar('venda'); e = await est();
    check(T + 'tocar abre por cima, inteira na tela, na frente de tudo (menu e topo inclusive)', e.aberta && e.dentro && e.naFrente, e);
    check(T + 'título com o nome e o valor do número', /Venda do mês/.test(e.tit) && /R\$ 10,0 mil/.test(e.tit), e.tit);
    check(T + 'Venda abre os dois cards de venda, e só eles', e.cards.sort().join() === 'venda-mes-home-card,vendas-rede-home-card', e.cards);
    check(T + 'o ✕ está na tela e com tamanho de dedo; a página não alarga', e.xNaTela && !e.larga, e);
    await page.locator('#vendas-rede-home-card .btn-card').click();
    check(T + 'o botão de dentro do card funciona', await page.evaluate(() => window._cliques) === 1);
    await x(); check(T + 'o ✕ fecha', await fechou());

    // Card comprido: rola por dentro, o ✕ continua à vista e o redesenho não perde o lugar.
    await page.waitForTimeout(220);   // a volta da rolagem do fechamento anterior termina em 180 ms
    const y0 = await page.evaluate(() => { document.querySelector('.home-tile[data-tile="banco"]').scrollIntoView({ block: 'center' }); return scrollY; });
    await tocar('banco');
    await page.fill('#banco-home-card .campo', 'abc');
    const rol = await page.evaluate(async () => {
      const g = document.querySelector('#home-num .home-tiles-gaveta'); g.scrollTop = 500;
      _homeTile(document.getElementById('cancel-rede-home-card'), { k: 'cancel', rotulo: 'Cancelamento', valor: '1,00%' });
      await new Promise(r => setTimeout(r, 60));
      const c = document.querySelector('#banco-home-card .campo');
      return { top: g.scrollTop, alto: g.scrollHeight > g.clientHeight, foco: document.activeElement === c, valor: c.value };
    });
    e = await est();
    check(T + 'card comprido rola por dentro e o ✕ continua à vista', rol.alto && rol.top === 500 && e.xNaTela && e.dentro, { rol, e });
    check(T + 'outro número atualizando não tira a rolagem, o foco nem o que foi digitado', rol.top === 500 && rol.foco && rol.valor === 'abc', rol);
    // Voltar do celular fecha a folha e fica na Home, no mesmo ponto.
    await page.goBack().catch(() => {});
    check(T + 'o voltar do celular fecha a folha, não a Home', await fechou() && await page.evaluate(() => document.getElementById('home-screen').style.display !== 'none'));
    await page.waitForTimeout(220);
    check(T + 'fechou: a página está no mesmo ponto', Math.abs((await est()).y - y0) <= 2, { y0, y: (await est()).y });

    await tocar('anual'); e = await est();
    check(T + 'outro número abre do começo, só com o card dele', e.cards.join() === 'anual-home-card' && await page.evaluate(() => document.querySelector('#home-num .home-tiles-gaveta').scrollTop) === 0, e);
    await page.mouse.click(tela.width / 2, 6);
    check(T + 'tocar fora fecha', await fechou());
    await tocar('sem10'); await page.keyboard.press('Escape');
    check(T + 'Esc fecha', await fechou());

    // Setas ‹ › (22/12/2026, "Pode colocar as setas também"): andam na ordem dos quadradinhos.
    if (!await page.locator('#home-num [aria-label="Próximo número"]').count()) check(T + 'tem as setas ‹ ›', false);
    else {
      const seta = async n => { await page.click(`#home-num [aria-label="${n}"]`); await page.waitForTimeout(30); };
      const pontas = () => page.evaluate(() => [...document.querySelectorAll('#home-num .cab button')].slice(0, 2).map(b => b.disabled).join());
      await tocar('venda');
      const hist = await page.evaluate(() => history.length);
      check(T + 'no primeiro número a seta ‹ fica apagada', await pontas() === 'true,false', await pontas());
      const cab = await page.evaluate(() => { const r = [...document.querySelectorAll('#home-num .cab > *')].map(x => x.getBoundingClientRect());
        return r.every((x, i) => x.left >= 0 && x.right <= innerWidth && (!i || x.left >= r[i - 1].right - 1)) && r.filter((x, i) => i !== 2).every(x => x.width >= 40 && x.height >= 40) && r[2].width >= 100; });
      check(T + 'setas, título e ✕ cabem sem encostar, com tamanho de dedo', cab);
      await page.evaluate(() => { document.querySelector('#home-num .home-tiles-gaveta').scrollTop = 99; });
      const visto = ['venda'];
      for (let i = 0; i < 12 && await pontas() !== 'false,true'; i++) { await seta('Próximo número'); visto.push(await page.evaluate(() => _homeTileAberto)); if (visto[visto.length - 1] === 'banco') await page.evaluate(() => { document.querySelector('#home-num .home-tiles-gaveta').scrollTop = 400; }); }
      check(T + '› passa por todos na ordem dos quadradinhos, pulando o Google', visto.join() === 'venda,meta,cancel,sem10,couvert,banco,ocorr,acomp,anual', visto);
      e = await est();
      check(T + 'no último: só o card dele, do começo, título certo e › apagada', e.cards.join() === 'anual-home-card' && /Ano × ano/.test(e.tit) && await page.evaluate(() => document.querySelector('#home-num .home-tiles-gaveta').scrollTop) === 0, e);
      await seta('Número anterior');
      check(T + '‹ volta um', await page.evaluate(() => _homeTileAberto) === 'acomp');
      check(T + 'andar não enche o histórico: um voltar só já fecha', await page.evaluate(() => history.length) === hist);
      await page.goBack().catch(() => {});
      check(T + '… e fecha mesmo', await fechou());
    }

    // Google continua indo direto pro Maps.
    await page.evaluate(() => { window._g = 0; window.gnGoogleNota = { abrir: () => { window._g++; } }; _googleHomeLoja = 'Bangu'; });
    await tocar('google');
    check(T + 'Google vai direto pro Maps, sem folha', await page.evaluate(() => window._g) === 1 && !(await est()).aberta);

    // O número sumiu (sem permissão / falha) com a folha aberta: fecha, e a próxima ainda fecha no voltar.
    await tocar('cancel');
    await page.evaluate(async () => { const el = document.getElementById('cancel-rede-home-card'); _homeTile(el, null); el.innerHTML = ''; await new Promise(r => setTimeout(r, 40)); });
    check(T + 'número que some com a folha aberta: ela fecha', await fechou());
    await tocar('ocorr'); await x();
    check(T + '… e a seguinte abre e fecha normal', await fechou());

    // Trocar de loja / sair com a folha aberta não deixa nada na frente.
    await tocar('anual');
    await page.evaluate(() => { document.getElementById('home-screen').style.display = 'none'; });
    check(T + 'Home fora da tela: a folha sai junto', !(await est()).aberta);
    check(T + 'nenhum erro de JavaScript', erros.length === 0, erros);
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
