// "Na aba calendário, se tem como colocar o seletor da loja no dia, que ao clicar abre a opção
//  de marcar a loja, ou folga e etc. Pois atualmente abre lá embaixo, fica ruim." (22/12/2026)
//
// Antes: o detalhe do dia era o último bloco da aba, depois do mês inteiro e do resumo — fora
// da tela. Agora abre por cima (#vs-dia), com as lojas já abertas no dia livre. As gravações
// têm que continuar iguais às de antes: por isso os corpos dos POST são conferidos.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(JSON.stringify(extra)).slice(0, 260) : '')); c ? ok++ : falhou++; };
const MES = '2026-12', HOJE = '2026-12-10';

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  for (const tela of [{ nome: 'celular', width: 390, height: 780 }, { nome: 'computador', width: 1280, height: 800 }]) {
    const T = tela.nome + ': ';
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: tela.width, height: tela.height } });
    await CAMINHOS.fixarRelogio(ctx, HOJE + 'T12:00:00');
    const VISITAS = [
      { id: 'v1', data: '2026-12-01', loja: 'Pedreira', visitante: 'Rafael', hora_chegada: '08:30', hora_saida: '12:00', tipo_visita: 'rotina' },
      { id: 'v2', data: '2026-12-02', loja: 'Bangu', visitante: 'Rafael', hora_chegada: '08:30', hora_saida: '12:00', tipo_visita: 'rotina' },
      { id: 'v3', data: '2026-12-04', loja: 'FOLGA', visitante: 'Rafael', hora_chegada: '00:00', hora_saida: '00:00' },
    ];
    const posts = [], apagados = [];
    let n = 100;
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = decodeURIComponent(q.url());
      const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/gn_chk_visitas/.test(u)) {
        if (q.method() === 'POST') { const b = JSON.parse(q.postData()); posts.push(b); return json([{ ...b, id: 'n' + (n++) }]); }
        if (q.method() === 'DELETE') { apagados.push(/id=eq\.(\w+)/.exec(u)[1]); return json([]); }
        const g = /data=gte\.([\d-]+)/.exec(u), l = /data=lte\.([\d-]+)/.exec(u);
        return json(VISITAS.filter(v => v.data >= (g ? g[1] : '0') && v.data <= (l ? l[1] : '9')));
      }
      return json([]);
    });
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', e => erros.push(String(e.message)));
    page.on('dialog', d => d.accept());
    await page.goto('file://' + HOME);
    await page.waitForFunction(() => { try { return typeof _renderVisCalendarioTab === 'function' && typeof _carregarVisCalendario === 'function'; } catch (e) { return false; } }, { timeout: 25000 });
    await page.evaluate(async (mes) => {
      session = { nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
      _visSupList = [{ nome: 'Rafael', cargo: 'supervisor' }];
      _visSupSelecionado = 'Rafael'; _visSupView = 'calendario'; _visCalMes = mes; _visCalDiaSel = null;
      document.getElementById('visitas-sup-overlay').classList.add('open');
      await _carregarVisCalendario();
      const s = document.querySelector('#visitas-sup-overlay .picker-sheet');
      try { await Promise.all(s.getAnimations().map(a => a.finished)); } catch (e) {}
    }, MES);
    const dia = d => page.locator(`#visitas-sup-content [onclick="_mostrarDiaVisCal('${d}')"]`);
    // Está NA TELA de verdade: no topo da pilha e sem precisar rolar.
    const naTela = sel => page.evaluate(sel => {
      const el = [...document.querySelectorAll(sel)].find(e => e.offsetParent !== null); if (!el) return 'não existe';
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return 'fora da tela y=' + Math.round(y);
      const t = document.elementFromPoint(x, y); return t && (el === t || el.contains(t)) ? 'sim' : 'coberto';
    }, sel);
    const LOJA = d => `[onclick="_visConfirmarPlano('${d}','Caxias')"]`;
    const FOLGA = d => `[onclick="_visMarcarAusencia('${d}','FOLGA')"]`;

    // 1. Dia livre: lojas e folga na tela com UM toque.
    await dia('2026-12-14').click();
    check(T + 'tocar no dia livre mostra as lojas na tela, sem rolar', await naTela(LOJA('2026-12-14')) === 'sim', await naTela(LOJA('2026-12-14')));
    check(T + 'e a folga também', await naTela(FOLGA('2026-12-14')) === 'sim', await naTela(FOLGA('2026-12-14')));
    if (!(await page.locator('#vs-dia').count())) { check(T + 'o dia abre por cima do calendário', false); await ctx.close(); continue; }
    const cab = await page.locator('#vs-dia .cab').innerText();
    check(T + 'o cabeçalho diz o dia e de quem é o calendário', /Seg, 14\/12/.test(cab) && /Rafael/.test(cab), cab);
    check(T + 'os ids do dia não ficam duplicados na página', await page.locator('[id="visgestao-planejar-picker-2026-12-14"]').count() === 1);
    if (process.env.FOTO) await page.waitForTimeout(400), await page.screenshot({ path: `${process.env.FOTO}_${tela.nome}.png` });

    // 2. Marcar loja grava o mesmo de sempre e o dia continua aberto mostrando.
    await page.locator('#vs-dia ' + LOJA('2026-12-14')).click();
    await page.waitForFunction(() => /Visita prevista/.test(document.getElementById('vs-dia').innerText));
    check(T + 'a visita planejada é gravada igual a antes', posts.length === 1 && posts[0].loja === 'Caxias' && posts[0].data === '2026-12-14'
      && posts[0].visitante === 'Rafael' && posts[0].hora_chegada === 'PLAN' && /Programado por Tiago/.test(posts[0].obs), posts);
    check(T + 'o quadrado do calendário já mostra a loja', /Caxias/.test(await dia('2026-12-14').innerText()));
    check(T + 'com loja planejada, a lista fecha (dá pra abrir de novo)', !(await page.locator('#visgestao-planejar-picker-2026-12-14').isVisible())
      && await page.locator('#visgestao-planejar-btn-2026-12-14').isVisible());

    // 3. Andar de dia sem fechar e marcar folga.
    await page.locator('#vs-dia [aria-label="Próximo dia"]').click();
    check(T + '› passa pro dia seguinte', /Ter, 15\/12/.test(await page.locator('#vs-dia .cab').innerText()));
    await page.locator('#vs-dia ' + FOLGA('2026-12-15')).click();
    await page.waitForFunction(() => !!document.querySelector('#vs-dia [title="Excluir"]'));
    check(T + 'a folga é gravada igual a antes', posts[1] && posts[1].loja === 'FOLGA' && posts[1].data === '2026-12-15' && posts[1].hora_chegada === '00:00', posts[1]);
    check(T + 'dia de folga não oferece loja', await page.locator('#vs-dia ' + LOJA('2026-12-15')).count() === 0);
    await page.locator('#vs-dia [title="Excluir"]').click();
    await page.waitForFunction(() => !document.querySelector('#vs-dia [title="Excluir"]'));
    check(T + 'desmarcar a folga continua funcionando ali', apagados.length === 1 && await page.locator('#vs-dia ' + LOJA('2026-12-15')).isVisible(), apagados);

    // 4. Fechar.
    await page.locator('#vs-dia [aria-label="Fechar"]').click();
    check(T + '✕ fecha o dia e deixa o calendário', await page.locator('#vs-dia').count() === 0 && await dia('2026-12-14').isVisible());
    await dia('2026-12-16').click();
    await page.mouse.click(8, 8);
    check(T + 'tocar fora também fecha só o dia', await page.locator('#vs-dia').count() === 0
      && await page.evaluate(() => document.getElementById('visitas-sup-overlay').classList.contains('open')));

    // 5. Dia passado com visita: mostra a visita, sem abrir as lojas sozinho; sem folga pra marcar.
    await dia('2026-12-02').click();
    const passado = await page.locator('#vs-dia').innerText();
    check(T + 'dia com visita mostra a visita', /Bangu/.test(passado) && /08:30/.test(passado), passado.slice(0, 200));
    check(T + 'dia passado não abre a lista de lojas sozinho', !(await page.locator('#visgestao-planejar-picker-2026-12-02').isVisible()));
    check(T + 'dia com visita não oferece folga (regra de antes)', await page.locator('#vs-dia ' + FOLGA('2026-12-02')).count() === 0);
    // O modal do "Onde agir" e o check-list da visita abrem por cima do dia.
    await page.evaluate(() => { _visRegistrarToggle('2026-12-02'); const e = document.querySelector('#vs-dia .fl'); e.scrollTop = 120; });
    const antes = await page.evaluate(() => document.querySelector('#vs-dia .fl').scrollTop);
    await page.evaluate(() => _renderVisitasSupContent());
    check(T + 'redesenhar não perde a rolagem do dia', await page.evaluate(a => { const e = document.querySelector('#vs-dia .fl'); return e.scrollTop === Math.min(a, e.scrollHeight - e.clientHeight); }, antes));
    await page.evaluate(() => { _ondeAgirAbrir('Bangu'); });
    await page.waitForSelector('#_onde-agir-modal');
    check(T + '"Onde agir" abre por cima do dia', await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight - 20).closest('#_onde-agir-modal')));
    await page.evaluate(() => document.getElementById('_onde-agir-modal').remove());

    // 6. Limites e limpeza.
    await page.evaluate(() => { _visCalDiaSel = '2026-12-31'; _renderVisitasSupContent(); });
    check(T + 'no último dia do mês o › fica desligado', await page.locator('#vs-dia [aria-label="Próximo dia"]').isDisabled());
    await page.evaluate(() => fecharVisitasSupervisor());
    check(T + 'fechar as Visitas leva o dia junto', await page.locator('#vs-dia').count() === 0);
    check(T + 'nenhum erro de JS', erros.length === 0, erros);
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.message); process.exit(1); });
