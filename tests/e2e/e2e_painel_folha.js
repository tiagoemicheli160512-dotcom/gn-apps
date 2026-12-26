// "Os botões que ao clicar abre a informação, pode fazer igual fizemos no da home das lojas em
//  números que abre a informação e tem a opção de voltar" (25/12/2026, com a foto do
//  Acompanhamento do Painel: o cartão abria embaixo da lista inteira, longe da linha tocada).
//
// Usa os cartões DE VERDADE do Painel com dados de exemplo (nada de nome real). Cobra: abre por
// cima, igual ao número da Home; ✕, toque fora, Esc e o voltar do celular fecham e a página fica
// no mesmo ponto; ‹ › na ordem das linhas; o cartão é o vivo (um só na página) e os botões dele
// funcionam; redesenho do Painel e do próprio cartão não fecha nem perde a rolagem; telas que
// abrem por cima (alerta, Visitas) voltam para a folha; computador, 'antigo' e menu desligado
// continuam abrindo no lugar.
// Contraprova: no origin/main (ARQ_HOME=public/_base_home.html) não existe #pt-folha.
const CAMINHOS = require('../_env');
const path = require('path');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(JSON.stringify(extra)).slice(0, 400) : '')); c ? ok++ : falhou++; };

async function abrirPainel(browser, tela, chaves) {
  const ctx = await browser.newContext({ viewport: { width: tela.width, height: tela.height }, isMobile: !!tela.toque, hasTouch: !!tela.toque, deviceScaleFactor: FOTOS ? 2 : 1 });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-25T22:07:00');
  await ctx.addInitScript(ch => { try { Object.keys(ch).forEach(k => localStorage.setItem(k, ch[k])); } catch (e) {} },
    Object.assign({ gn_painel_modo: 'abas', gn_painel_aba: 'abas', gn_painel_idx: 'novo', gn_painel_folha: 'novo' }, chaves || {}));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', '_dashTab', '_telasSobrepostas'], ['renderDashboard', '_painelTopoOrganizar', '_painelTopoToggle', '_painelMenuIr', '_painelAbasAplicar']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  await page.evaluate(() => {
    session = { id: 1, nome: 'Dono', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    ['login-screen', 'login'].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = 'none'; });
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    const lojas = LOJAS_LISTA.filter(k => k !== 'MAGLIA').slice(0, 10), fat = {}, prev = {};
    lojas.forEach((k, i) => { fat[k] = 50000 + i * 1000; prev[k] = 48000 + i * 1000; });
    _dashFat = fat; _dashFatPrev = prev; _dashTab = 'fat'; _dashPer = 'sem'; _dashChk = new Set(LOJAS_LISTA); _dashManut = {}; _dashManutCrit = 0;
    _carnesBuscarSemana = () => new Promise(() => {});
    // 46 alertas ativos, como na foto. Nomes de exemplo.
    _dashUsuariosAtivos = lojas.flatMap(k => [{ nome: 'Gerente de ' + (LOJA_DISPLAY[k] || k), loja: k, cargo: 'gerente' }, { nome: 'Sub de ' + (LOJA_DISPLAY[k] || k), loja: k, cargo: 'sub_gerente' }]);
    _dashAlertasUrgentes = Array.from({ length: 46 }, (_, i) => ({ id: i + 1, loja: lojas[i % lojas.length], criado_por: 'Dono', criado_em: '2026-12-2' + (i % 5) + 'T18:0' + (i % 10) + ':00Z', resolvido: false, motivo: 'Aviso de exemplo ' + (i + 1), cargos: ['gerente', 'sub_gerente'] }));
    _dashAlertasLeituras = {}; _dashAlertasUrgentes.forEach((a, i) => { _dashAlertasLeituras[a.id] = i % 2 ? ['Gerente de ' + (LOJA_DISPLAY[a.loja] || a.loja)] : []; });
    _dashPendenciasEssenciais = { [lojas[0]]: [{ chave: 'nota', label: 'Nota Fiscal' }], [lojas[1]]: [{ chave: 'banda', label: 'Banda' }] };
    _vendaFaltaDados = { casos: [], de: '2026-12-01', ate: '2026-12-24' };
    const r = (n, a) => ({ nome: n, acertos: a, total: 3, ordem: 1, respostas: [] });
    _fechaAllData = { '2026-12-14': {} };
    lojas.forEach((k, i) => { _fechaAllData['2026-12-14'][k] = i < 8 ? { gerente: r('Gerente', 3), sub: r('Sub', 2) } : { gerente: r('Gerente', 1) }; });
    _cienteAllData = { [_dreCompetencia(new Date(2026, 10, 30))]: Object.fromEntries(lojas.map(k => [k, { nome: 'Gerente' }])) };
    _dashFeriasTodas = [];
    _dashVisitasHoje = { [lojas[2]]: [{ nome: 'Supervisor A', status: 'planejada' }], [lojas[3]]: [{ nome: 'Supervisor B', status: 'planejada' }] };
    _fechaMontarRelatorio = async () => ({ venda: 80000, vendaAnt: 76000, diasLancados: 7, carneSol: {}, picanha: {}, carneSeca: {}, camarao: {}, avariaRS: 0, avariaQtd: 0, utensQuebras: 0, utensLancados: 0, saldoUtens: [], faltas: 0, manutAbertas: 0, caixasFechados: 7, lacunas: [], nota: null });
    window._sup = 0; _carregarSupervisoresList = async () => { window._sup++; _visSupList = [{ nome: 'Supervisor A' }]; };
    try { renderModules(session, true); } catch (e) {}
    renderDashboard();
  });
  await page.waitForTimeout(80);
  return { ctx, page, erros };
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});

  for (const tela of [{ nome: 'celular 390', width: 390, height: 844, toque: true }, { nome: 'celular 320', width: 320, height: 600, toque: true }]) {
    const T = tela.nome + ': ';
    const { ctx, page, erros } = await abrirPainel(browser, tela);
    const foto = async n => { if (FOTOS && tela.width === 390) { await page.waitForTimeout(250); await page.screenshot({ path: path.join(FOTOS, n + '.png') }); } };
    const est = () => page.evaluate(() => {
      const f = document.getElementById('pt-folha'), w = innerWidth, h = innerHeight;
      const base = { y: scrollY, larga: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        embaixo: [...document.querySelectorAll('#painel-topo > [data-pt-card]')].filter(c => c.getClientRects().length).length,
        linhas: [...document.querySelectorAll('#painel-topo .pt-row')].map(r => r.getAttribute('data-pt')),
        holders: ['fecha-painel-card-holder', 'visitas-hoje-card-holder'].map(i => document.querySelectorAll('#' + i).length).join() };
      if (!f) return Object.assign(base, { aberta: false });
      const fl = f.querySelector('.fl').getBoundingClientRect(), bt = [...f.querySelectorAll('.cab button')], x = bt[2].getBoundingClientRect(), g = f.querySelector('.gav');
      const naFolha = (a, b) => { const e = document.elementFromPoint(a, b); return !!e && !!e.closest('#pt-folha'); };
      const aberta = f.getClientRects().length > 0;
      return Object.assign(base, { aberta, tit: f.querySelector('.tit').innerText.replace(/\s+/g, ' ').trim(), corpo: g.innerText.replace(/\s+/g, ' ').trim(), n: g.children.length,
        dentro: fl.top >= 0 && fl.bottom <= h + 1 && fl.left >= -1 && fl.right <= w + 1,
        frente: aberta && naFolha(w / 2, fl.top + 30) && naFolha(w / 2, h - 12) && naFolha(w / 2, 5),
        dedo: bt.every(b => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= w; }) && x.top >= 0,
        setas: bt.slice(0, 2).map(b => b.disabled).join(), top: g.scrollTop, rola: g.scrollHeight > g.clientHeight, gLarga: g.scrollWidth > g.clientWidth + 1 });
    });
    const tocar = async ini => { await page.locator(`#painel-topo .pt-row[data-pt^="${ini}"] > div`).click(); await page.waitForTimeout(60); };
    const fechou = () => page.waitForFunction(() => !gnPainelFolha.aberta() && !document.getElementById('pt-folha').getClientRects().length, null, { timeout: 3000 }).then(() => true, () => false);
    const x = () => page.click('#pt-folha [aria-label="Fechar"]');
    const espera = ms => page.waitForTimeout(ms);

    let e = await est();
    await page.click('#dash-section .pi-acomp'); await espera(60);
    e = await est();
    check(T + 'as 5 linhas da foto, na mesma ordem', e.linhas.length === 5 && ['🚨', '🔒', '📋', '📊', '📍'].every((i, n) => e.linhas[n].startsWith(i)), e.linhas);
    await foto('1-lista');
    if (!await page.evaluate(() => !!window.gnPainelFolha)) { check(T + 'a linha abre numa folha por cima', false); await ctx.close(); continue; }

    // Alertas: abre por cima, já com a informação.
    await tocar('🚨'); e = await est();
    check(T + 'tocar abre por cima, inteira na tela, na frente do menu e do cabeçalho', e.aberta && e.dentro && e.frente, e);
    check(T + 'nada abre mais embaixo da lista', e.embaixo === 0, e.embaixo);
    check(T + 'título: nome da linha e o resumo dela', /Alertas urgentes 46 recados abertos/.test(e.tit), e.tit);
    check(T + 'já chega mostrando quem falta, sem outro toque', /falta: /.test(e.corpo) && /Aviso de exemplo 46/.test(e.corpo), e.corpo.slice(0, 200));
    check(T + '‹ › e ✕ com tamanho de dedo; nada passa da largura', e.dedo && !e.larga && !e.gLarga, e);
    check(T + 'lista comprida rola por dentro', e.rola);
    await foto('2-alertas');

    // O Painel se redesenha inteiro com a folha aberta e rolada.
    const redes = await page.evaluate(async () => {
      const f = document.getElementById('pt-folha'), g = f.querySelector('.gav'); let piscou = false;
      g.scrollTop = 700;
      const ob = new MutationObserver(() => { if (!f.classList.contains('on') || !g.firstElementChild) piscou = true; }); ob.observe(f, { attributes: true, childList: true, subtree: true });
      _dashAlertasUrgentes = _dashAlertasUrgentes.slice(1);
      for (let i = 0; i < 3; i++) { renderDashboard(); await new Promise(r => setTimeout(r, 30)); }
      ob.disconnect();
      return { piscou, top: g.scrollTop, aberto: g.querySelector('details').open };
    });
    e = await est();
    check(T + 'Painel redesenhado 3 vezes: a folha não fecha, não pisca e não perde a rolagem', e.aberta && !redes.piscou && Math.abs(redes.top - 700) <= 1 && redes.aberto, redes);
    check(T + '… com o número novo no título (46 → 45) e um cartão só', /45 recados abertos/.test(e.tit) && e.n === 1, [e.tit, e.n]);

    // Botão de dentro abre outra tela por cima; o voltar fecha só ela.
    await page.evaluate(() => { document.querySelector('#pt-folha .gav').scrollTop = 0; });
    await page.locator('#pt-folha button', { hasText: 'Alertar lojas' }).click(); await espera(60);
    const modalNaFrente = () => page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight - 40); return !!e && !!e.closest('#_alerta-lojas-modal'); });
    check(T + '"Alertar lojas" abre na frente da folha', await modalNaFrente());
    await page.goBack().catch(() => {}); await espera(60);
    e = await est();
    check(T + 'voltar do celular fecha o alerta e fica na folha', e.aberta && !await page.evaluate(() => !!document.getElementById('_alerta-lojas-modal')));

    // Voltar do celular fecha a folha, fica no Painel e no mesmo ponto.
    await page.goBack().catch(() => {});
    check(T + 'voltar de novo fecha a folha, não o Painel', await fechou() && await page.evaluate(() => document.getElementById('dash-section').getClientRects().length > 0));
    await espera(220);
    await page.evaluate(() => window.scrollTo(0, 60)); const y0 = (await est()).y;
    await tocar('📊'); e = await est();
    check(T + 'Resultado do mês abre do começo, com as lojas', /Resultado de novembro/.test(e.tit) && /Bangu/i.test(e.corpo) && e.top === 0, e.corpo.slice(0, 120));
    await foto('4-resultado');
    await x(); check(T + 'o ✕ fecha', await fechou()); await espera(220);
    e = await est();
    check(T + 'fechou: mesmo ponto da página, a lista continua aberta e os cartões no lugar', Math.abs(e.y - y0) <= 2 && e.linhas.length === 5 && e.embaixo === 0 && e.holders === '1,1' && await page.evaluate(() => document.querySelectorAll('#painel-topo > [data-pt-card]').length === 5 && !document.querySelector('.pt-lugar')), e);

    // Setas, na ordem das linhas, sem encher o histórico.
    await tocar('🚨');
    const hist = await page.evaluate(() => history.length), visto = [];
    check(T + 'na primeira linha a seta ‹ fica apagada', (await est()).setas === 'true,false');
    for (let i = 0; i < 8; i++) { e = await est(); visto.push(e.tit.slice(0, 2)); if (e.setas === 'false,true') break; await page.click('#pt-folha [aria-label="Próxima linha"]'); await espera(40); }
    check(T + '› passa pelas 5 linhas em ordem e para na última', visto.length === 5 && e.setas === 'false,true' && /Visitas do Dia/.test(e.tit), visto);
    check(T + 'ficha de Visitas: as lojas e o Planejar visita', /Supervisor A/.test(e.corpo) && /Planejar visita/.test(e.corpo), e.corpo);
    await foto('5-visitas');
    check(T + 'andar pelas setas não enche o histórico', await page.evaluate(() => history.length) === hist);

    // Card que se atualiza sozinho (visitas, a cada 60 s) com a folha aberta nele.
    await page.evaluate(() => { const k = Object.keys(_dashVisitasHoje)[0]; _dashVisitasHoje[k][0].status = 'andamento'; document.getElementById('visitas-hoje-card-holder').innerHTML = _buildVisitasHojeCard(); }); await espera(60);
    e = await est();
    check(T + 'visita que começa atualiza a folha e a linha na hora', e.aberta && /Em andamento/.test(e.corpo) && /1 em andamento/.test(e.tit) && e.holders === '1,1', [e.tit, e.holders]);

    // Planejar visita: Visitas na frente; o voltar fecha Visitas, depois a folha.
    await page.locator('#pt-folha button', { hasText: 'Planejar visita' }).click(); await espera(120);
    const visitas = () => page.evaluate(() => { const o = document.getElementById('visitas-sup-overlay'), e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return o.classList.contains('open') && !!e && !!e.closest('#visitas-sup-overlay'); });
    check(T + '"Planejar visita" abre Visitas na frente da folha', await visitas());
    await page.goBack().catch(() => {}); await espera(80);
    check(T + 'voltar fecha Visitas e a folha continua', !await visitas() && (await est()).aberta);
    await page.locator('#pt-folha button', { hasText: 'Planejar visita' }).click(); await espera(120);
    await page.evaluate(() => fecharVisitasSupervisor()); await espera(40);
    await x(); check(T + 'fechou Visitas no ✕ dela: o ✕ da folha fecha no 1º toque', await fechou()); await espera(220);

    // Fechamento: tocar numa loja abre o relatório dentro da folha.
    await tocar('📋'); await page.locator('#pt-folha button', { hasText: 'Bangu' }).click(); await espera(120);
    e = await est();
    check(T + 'Fechamento: tocar na loja abre o relatório dela ali mesmo', e.aberta && /Resultado da semana/.test(e.corpo) && !e.gLarga && e.holders === '1,1', e.corpo.slice(0, 200));
    await foto('3-fechamento');
    await page.mouse.click(tela.width / 2, 6);
    check(T + 'tocar fora fecha', await fechou()); await espera(220);
    await tocar('🔒'); e = await est();
    check(T + 'Pendências mostra as lojas travadas', /Nota Fiscal/.test(e.corpo) && /Banda/.test(e.corpo), e.corpo);
    await page.keyboard.press('Escape'); check(T + 'Esc fecha', await fechou()); await espera(220);

    // A linha some com a folha aberta (a loja resolveu): não fecha na cara, avisa.
    await tocar('🔒');
    await page.evaluate(() => { window._pend = _dashPendenciasEssenciais; _dashPendenciasEssenciais = {}; renderDashboard(); }); await espera(60);
    e = await est();
    check(T + 'linha que some por um instante: a folha segura a informação', e.aberta && /Nota Fiscal/.test(e.corpo));
    await page.evaluate(() => { _dashPendenciasEssenciais = window._pend; renderDashboard(); }); await espera(60);
    e = await est(); check(T + '… e continua viva quando a linha volta', e.aberta && /2 lojas/.test(e.tit) && e.n === 1, e.tit);
    await page.evaluate(() => { _dashPendenciasEssenciais = {}; renderDashboard(); });
    const avisou = await page.waitForFunction(() => /Não há mais nada/.test(document.querySelector('#pt-folha .gav').textContent), null, { timeout: 7000 }).then(() => true, () => false);
    check(T + 'resolveu de vez: a folha avisa que não há mais nada', avisou);
    await page.goBack().catch(() => {}); check(T + '… e o voltar fecha', await fechou()); await espera(220);
    await page.evaluate(() => { _dashPendenciasEssenciais = window._pend; renderDashboard(); });

    // Aviso da Visão geral que leva à linha (_vgIr) abre a informação direto.
    await page.evaluate(() => { _painelMenuIr('hoje'); }); await espera(80);
    await tocar('📊'); check(T + '"🏠 Hoje": as mesmas linhas também abrem por cima', (await est()).aberta);
    await foto('6-hoje');
    await x(); await fechou(); await espera(220);
    await page.evaluate(() => _vgIr({ topo: '🚨' })); await espera(200);
    e = await est(); check(T + 'aviso de "Precisa de você hoje" abre a linha certa por cima', e.aberta && /Alertas urgentes/.test(e.tit), e.tit);

    // Sair do Painel com a folha aberta não deixa nada na frente.
    await page.evaluate(() => { document.getElementById('home-screen').style.display = 'none'; });
    check(T + 'Home fora da tela: a folha sai junto', !(await est()).aberta);
    await page.evaluate(() => { document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'none'; _painelMenuAtualizar(); });
    check(T + 'escolheu uma loja: a folha fecha', await fechou());
    check(T + 'nenhum erro de JavaScript', erros.length === 0, erros);
    await ctx.close();
  }

  // Onde não vale: abre no lugar, como antes.
  for (const c of [
    { nome: 'computador', width: 1280, height: 900 },
    { nome: "gn_painel_folha = 'antigo'", width: 390, height: 844, toque: true, ch: { gn_painel_folha: 'antigo' } },
    { nome: 'menu de baixo desligado', width: 390, height: 844, toque: true, ch: { gn_painel_aba: 'todas' } }]) {
    const { ctx, page, erros } = await abrirPainel(browser, c, c.ch);
    const ac = page.locator('#dash-section .pi-acomp'); if (await ac.count() && await ac.isVisible()) await ac.click();
    const cel = page.locator('#painel-topo .pt-row[data-pt^="📊"] > div');
    const vis = () => page.evaluate(() => [...document.querySelectorAll('#painel-topo > div:not(.pt-lista)')].filter(x => x.getClientRects().length && x.innerHTML.trim()).length + '|' + (document.getElementById('pt-folha') ? 1 : 0));
    await cel.click(); await page.waitForTimeout(60); const a = await vis();
    await cel.click(); await page.waitForTimeout(60); const b = await vis();
    check(c.nome + ': abre e fecha no lugar, sem folha', a === '1|0' && b === '0|0' && erros.length === 0, { a, b, erros });
    await ctx.close();
  }

  // Tema escuro: a folha acompanha.
  {
    const { ctx, page } = await abrirPainel(browser, { width: 390, height: 844, toque: true });
    await page.evaluate(() => { document.documentElement.setAttribute('data-tema', 'escuro'); });
    await page.click('#dash-section .pi-acomp'); await page.waitForTimeout(40);
    await page.locator('#painel-topo .pt-row[data-pt^="🔒"] > div').click(); await page.waitForTimeout(60);
    const lum = await page.evaluate(() => { const l = c => { const m = c.match(/[\d.]+/g).map(Number); return (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000; };
      const f = document.getElementById('pt-folha'); if (!f) return null; return { t: l(getComputedStyle(f.querySelector('.tit b')).color), f: l(getComputedStyle(f.querySelector('.fl')).backgroundColor) }; });
    check('tema escuro: título claro sobre folha escura', !!lum && lum.t > 180 && lum.f < 70, lum);
    if (FOTOS) await page.screenshot({ path: path.join(FOTOS, '7-escuro.png') });
    await ctx.close();
  }

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
