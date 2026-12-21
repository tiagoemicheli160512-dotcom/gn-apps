// Caixa — MENU DE BAIXO (layout 2027, gn-caixa-menu.js).
// Pedido do Tiago (20/12/2026): escolheu a opção "Menu embaixo" entre 3 prévias do Caixa,
// igual à Home, ao Painel e ao Check-list. Cobra:
//  - celular, caixa aberto: a tira de abas some e entra um menu com 5 botões (Recebido,
//    Saídas, Sem 10%, Fechar, Mais); Recebido ganha o total grande no topo;
//  - o botão Fechar mostra quantas coisas faltam (mesma lista do Pré-fechamento) já ao abrir
//    o caixa, e a aba Fechar abre com o cartão "N coisas faltam", com Ir em cada uma;
//  - Ir leva ao campo (foca o valor encontrado) ou à aba (Sem 10%); digitar o valor encontrado
//    tira a pendência do cartão e do selo;
//  - Entradas, Saídas e Resumo do Dia ficam recolhidos (com o número no título) e abrem com
//    um toque; com aviso ⚠️ de diferença do RH, Entradas fica aberto;
//  - "Mais" abre Suprimento, Histórico e Guia pelo irPara de sempre;
//  - o fecharCaixa continua barrando com a mesma lista de obrigatórios; o texto do WhatsApp
//    é o mesmo com e sem o menu;
//  - modo consulta: sem cartão de pendências e sem selo;
//  - computador (≥ 768 px), telas fora do caixa e gn_cx_menu = 'todas' ficam como antes;
//  - nada passa da largura do celular; nenhum erro de JavaScript.
// Contraprova: contra o origin/main (ARQ=public/_base.html) falha logo na espera, porque lá
// não existe _cxMenuIr.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ || CAMINHOS.pub('gn-caixa.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

async function abrir(browser, largura, comMenu) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await ctx.addInitScript((comMenu) => { try {
    // O _env deixa toda suíte sem o menu ('todas'); esta mede o menu, que é o padrão do app.
    if (comMenu) localStorage.removeItem('gn_cx_menu'); else localStorage.setItem('gn_cx_menu', 'todas');
  } catch (e) {} }, comMenu);
  await ctx.route('**/rest/v1/**', r => {
    const req = r.request();
    if (req.method() === 'PATCH') return r.fulfill({ status: 204, body: '' });
    r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try {
    return typeof renderTudo === 'function' && typeof S === 'object' && S !== null && typeof fecharCaixa === 'function'
      && typeof _cxMenuIr === 'function';
  } catch (e) { return false; } }, { timeout: 20000 });
  return { ctx, page, erros };
}

// Caixa da NOITE de um sábado (19/12, a Norte Shopping usa buffet), com os mesmos tipos de
// lançamento do caixa real: cartões, dinheiro, iFood e uma saída com foto.
const montar = (page, extra) => page.evaluate((ex) => {
  S.user = { nome: 'Tiago', cargo: 'gerente' };
  S.loja = 'NORTE SHOPPING'; S.turnoSel = 'NOITE'; S.modoConsulta = false;
  S.fech = Object.assign({ id: 'fech-menu', loja: 'NORTE SHOPPING', data: '2026-12-19', turno: 'NOITE', status: 'ABERTO',
    operador: 'Felix', suprimento_inicial: 700, repique: 0,
    sem_cancelamento_por: 'Rafael Lima', sem_transferencia_por: 'Rafael Lima', sem_nota10_por: 'Rafael Lima' }, ex || {});
  S.comprovantes = [{ id: 'c1', bandeira: 'Pix', valor: 2495.84 }, { id: 'c2', bandeira: 'Dinheiro', valor: 117.07 },
    { id: 'c3', bandeira: 'IFOOD', valor: 187.47 }];
  S.saidas = [{ id: 's1', categoria: 'outros', nome: 'PASSAGEM', valor: 20, foto: 'https://x.invalid/f.jpg', paga_dinheiro: true }];
  S.supr = []; S.notas10 = []; S.cancel = []; S.transf = [];
  ['telaLogin', 'telaTurno', 'telaHome'].forEach(i => document.getElementById(i)?.classList.add('hidden'));
  document.getElementById('app').classList.remove('hidden');
  renderTudo(); irPara('receb');
}, extra || null);

const estado = page => page.evaluate(() => {
  const m = document.getElementById('cxm-menu');
  const vis = el => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
  return {
    on: document.body.classList.contains('cxm-on'),
    menuVis: vis(m), tabsVis: vis(document.querySelector('#app > .tabs')),
    bts: m ? [...m.querySelectorAll('button')].map(b => b.dataset.cxm + ':' + ((b.querySelector('i') || {}).textContent || '') + (b.classList.contains('on') ? '*' : '')).join() : '',
    aba: (document.querySelector('#app > .tabs .tab.on') || {}).dataset?.p,
    falta: (document.getElementById('cxm-falta') || {}).textContent || '', faltaVis: vis(document.getElementById('cxm-falta')),
    hero: (document.getElementById('cxm-hero') || {}).textContent || '', heroVis: vis(document.getElementById('cxm-hero')),
    larg: document.documentElement.scrollWidth, vw: window.innerWidth,
  };
});
const secao = (page, nome) => page.evaluate(nome => {
  const s = [...document.querySelectorAll('#pane-fechar > .secao')].find(x => (x.querySelector('h3') || {}).textContent.trim().startsWith(nome));
  if (!s) return null;
  const corpo = s.querySelector(':scope > div');
  return { aberta: !!corpo && getComputedStyle(corpo).display !== 'none', titulo: s.querySelector('h3').textContent.trim() };
}, nome);
const selo = e => { const m = /fechar:(\d*)/.exec(e.bts); return m && m[1] ? +m[1] : 0; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });

  // ── Celular com o menu ────────────────────────────────────────────────────────────
  {
    const { ctx, page, erros } = await abrir(browser, 390, true);
    let e = await estado(page);
    check('antes de abrir um caixa (tela de login): sem menu', !e.on && !e.menuVis, JSON.stringify(e));
    await montar(page);
    await page.waitForTimeout(150);
    e = await estado(page);
    check('caixa aberto: menu de 5 botões, tira de abas escondida, Recebido marcado',
      e.on && e.menuVis && !e.tabsVis && /^receb:\*,saidas:,dez:,fechar:\d*,mais:$/.test(e.bts), JSON.stringify(e));
    check('Recebido: total grande no topo (R$ 2.800,38, 3 formas)', e.heroVis && /2\.800,38/.test(e.hero) && /3 formas/.test(e.hero), e.hero);
    check('selo do Fechar já vale ao abrir o caixa', selo(e) > 0, e.bts);

    await page.click('#cxm-menu button[data-cxm="fechar"]');
    await page.waitForTimeout(150);
    e = await estado(page);
    check('Fechar abre pelo irPara de sempre e fica marcado', e.aba === 'fechar' && /fechar:\d+\*/.test(e.bts), e.bts);
    const nBotoes = await page.locator('#cxm-falta button').count();
    check('cartão "coisas faltam": valor encontrado, repique, sistema e foto', e.faltaVis && /coisas faltam para fechar/.test(e.falta)
      && /Valor encontrado/.test(e.falta) && /Repique/.test(e.falta) && /Total do sistema/.test(e.falta) && /Foto do caixa/.test(e.falta), e.falta);
    check('selo = número de pendências do cartão', selo(e) === nBotoes, selo(e) + ' x ' + nBotoes);
    const preNaoFeito = await page.evaluate(() => [...document.querySelectorAll('#preFecharCheck div')]
      .filter(d => /display:flex/.test(d.getAttribute('style') || '') && !/var\(--ok\)/.test(d.getAttribute('style') || '')).length - 1);
    check('mesma conta do Pré-fechamento (sem a linha "Caixa fechado")', preNaoFeito === nBotoes, preNaoFeito + ' x ' + nBotoes);

    const ent = await secao(page, 'Entradas'), res = await secao(page, 'Resumo do Dia');
    check('Entradas e Resumo do Dia recolhidos, com o número no título', ent && !ent.aberta && /R\$/.test(ent.titulo) && res && !res.aberta, JSON.stringify([ent, res]));
    const rep = await page.locator('#repiqueInput').isVisible(), enc = await page.locator('#valorEncontrado').isVisible();
    check('campos para digitar continuam abertos (repique, valor encontrado)', rep && enc);
    await page.locator('#pane-fechar > .secao.cxm-rec > h3').first().click();
    check('toque abre Entradas', (await secao(page, 'Entradas')).aberta);

    await page.click('#cxm-falta button[data-cxm-ir="#valorEncontrado"]');
    await page.waitForTimeout(100);
    check('Ir foca o valor encontrado', await page.evaluate(() => document.activeElement && document.activeElement.id === 'valorEncontrado'));
    await page.fill('#valorEncontrado', '97,07');
    await page.waitForTimeout(150);
    e = await estado(page);
    check('digitar o valor encontrado tira a pendência do cartão e do selo', !/Valor encontrado/.test(e.falta) && selo(e) === nBotoes - 1, e.falta + ' / ' + e.bts);
    check('a diferença de caixa continua sendo a do app (Conferido ✓)', /Conferido/.test(await page.locator('#difBox').textContent()));

    // o fecharCaixa de sempre continua barrando
    await page.evaluate(() => { try { fecharCaixa(); } catch (x) {} });
    await page.waitForTimeout(300);
    const erroF = (await page.locator('#fecharErro').textContent()) || '';
    check('Fechar com pendência: mesma lista de obrigatórios de hoje', /Preencha os campos obrigatórios/.test(erroF) && /Total Real do Sistema/.test(erroF), erroF);

    // Ir para uma aba (Sem 10%) e o Mais
    await page.evaluate(() => { S.fech.sem_nota10_por = null; renderTudo(); renderPreFechamento(); });
    await page.waitForTimeout(100);
    if (await page.locator('#cxm-falta button[data-cxm-ir="dez"]').count()) {
      await page.click('#cxm-falta button[data-cxm-ir="dez"]'); await page.waitForTimeout(100);
      e = await estado(page); check('Ir leva para a aba Sem 10%', e.aba === 'dez' && /dez:\*/.test(e.bts), e.bts);
    } else check('Ir leva para a aba Sem 10% (linha de notas sem 10% pendente)', false, (await estado(page)).falta);
    await page.click('#cxm-menu button[data-cxm="mais"]');
    check('Mais abre a folha', await page.locator('#cxm-veu.on').isVisible());
    await page.click('#cxm-veu button[data-cxm-mais="supr"]'); await page.waitForTimeout(100);
    e = await estado(page);
    check('Suprimento abre e o Mais fica marcado', e.aba === 'supr' && /mais:\*/.test(e.bts) && !(await page.locator('#cxm-veu.on').count()), e.bts);
    await page.click('#cxm-menu button[data-cxm="mais"]'); await page.click('#cxm-veu button[data-cxm-mais="hist"]'); await page.waitForTimeout(100);
    check('Histórico pelo Mais', (await estado(page)).aba === 'hist');

    // o relatório é o mesmo: mesma função, com o menu ligado e desligado, no mesmo caixa
    const textos = await page.evaluate(() => {
      const com = _buildTextoCaixa(true);
      localStorage.setItem('gn_cx_menu', 'todas'); _cxMenuAtualizar();
      const sem = _buildTextoCaixa(true);
      localStorage.removeItem('gn_cx_menu'); _cxMenuAtualizar();
      return { com, sem };
    });
    check('texto do WhatsApp igual com e sem o menu', typeof textos.com === 'string' && textos.com.length > 50 && textos.com === textos.sem, String(textos.com).slice(0, 200));

    // aviso do RH deixa Entradas aberto
    await page.evaluate(() => { document.querySelector('#pane-fechar > .secao.cxm-rec > h3').click(); });
    await page.evaluate(() => { const r = document.getElementById('resEntradas'); const d = document.createElement('div'); d.textContent = '⚠️ Total geral: diferença de + R$ 50,00 encontrada na conferência de RH'; r.appendChild(d); _cxMenuAtualizar(); });
    check('com aviso ⚠️ do RH, Entradas fica aberto', (await secao(page, 'Entradas')).aberta);

    // cabe no celular. Mede o que o menu põe e os cartões do Fechar, não a página: o topo do
    // app já passa de 390 px no main (botões do cabeçalho, ver e2e_caixa_conferir.js).
    await page.evaluate(() => irPara('fechar')); await page.waitForTimeout(100);
    const largos = await page.evaluate(() => {
      const vw = window.innerWidth, fora = [];
      const els = ['#cxm-menu', '#cxm-falta', '#cxm-hero'].map(s => document.querySelector(s))
        .concat([...document.querySelectorAll('#pane-fechar > .secao, #cxm-falta button')]);
      els.forEach(el => { if (!el) return; const r = el.getBoundingClientRect(); if (!r.width) return;
        if (r.right > vw + 1 || el.scrollWidth > el.clientWidth + 1) fora.push((el.id || el.className || el.tagName) + ' ' + Math.round(r.right) + '/' + el.scrollWidth); });
      return fora;
    });
    check('menu, cartão do que falta e blocos do Fechar cabem nos 390 px', largos.length === 0, largos.join(' | '));

    // consulta
    await page.evaluate(() => { S.modoConsulta = true; renderTudo(); irPara('fechar'); });
    await page.waitForTimeout(100);
    e = await estado(page);
    check('modo consulta: sem cartão de pendências e sem selo', !e.faltaVis && selo(e) === 0 && /fechar:\*/.test(e.bts), JSON.stringify(e));
    check('toast acima do menu', await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('toast')).bottom) >= 90));

    await page.evaluate(() => { S.modoConsulta = false; document.getElementById('app').classList.add('hidden'); });
    await page.waitForTimeout(100);
    e = await estado(page);
    check('fora do caixa (volta pra home do caixa): sem menu', !e.on && !e.menuVis, JSON.stringify(e));
    check('nenhum erro de JavaScript (celular)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ── Celulares de verdade (320, 360 e 412 px, com a regra de viewport do celular) ───────
  // Tiago, 21/12/2026: no Android o rodapé ficava largo como a página (o cabeçalho passava da
  // largura) e era preciso arrastar pro lado pra achar o Fechar. Com isMobile o Chromium
  // aplica a mesma conta do celular: a "tela" do menu fixo cresce com a página. Aqui nada pode
  // passar da largura, e Fechar e Mais têm de estar inteiros na tela, sem arrastar.
  for (const largura of [320, 360, 412]) {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 780 }, isMobile: true, hasTouch: true,
      deviceScaleFactor: 2, timezoneId: 'America/Sao_Paulo' });
    await ctx.addInitScript(() => { try { localStorage.removeItem('gn_cx_menu'); } catch (e) {} });
    await ctx.route('**/rest/v1/**', r => r.request().method() === 'PATCH' ? r.fulfill({ status: 204, body: '' })
      : r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const page = await ctx.newPage();
    const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + ARQ);
    await page.waitForFunction(() => { try { return typeof renderTudo === 'function' && typeof S === 'object' && S !== null && typeof _cxMenuIr === 'function'; } catch (e) { return false; } }, { timeout: 20000 });
    await montar(page);
    await page.waitForTimeout(200);
    const medir = () => page.evaluate(() => {
      const vv = window.visualViewport ? window.visualViewport.width : window.innerWidth;
      const fora = b => { const el = document.querySelector('#cxm-menu button[data-cxm="' + b + '"]'); if (!el) return 'sem ' + b; const r = el.getBoundingClientRect(); return r.right > vv + 1 || r.left < -1 ? b + ' ' + Math.round(r.left) + '-' + Math.round(r.right) : ''; };
      const m = document.getElementById('cxm-menu').getBoundingClientRect();
      return { vv: Math.round(vv), pagina: document.documentElement.scrollWidth, corpo: document.body.scrollWidth, menu: Math.round(m.width),
        botoes: ['receb', 'saidas', 'dez', 'fechar', 'mais'].map(fora).filter(Boolean).join(' '), escala: window.visualViewport ? window.visualViewport.scale : 1 };
    });
    let problemas = [];
    for (const aba of ['receb', 'saidas', 'dez', 'fechar', 'supr', 'hist']) {
      await page.evaluate(a => irPara(a), aba); await page.waitForTimeout(80);
      const x = await medir();
      if (x.pagina > x.vv + 1 || x.menu > x.vv + 1 || x.botoes) problemas.push(aba + ': ' + JSON.stringify(x));
    }
    check(largura + ' px: página e menu cabem em todas as abas, Fechar e Mais inteiros na tela', problemas.length === 0, problemas.join(' | '));
    await page.evaluate(() => irPara('fechar')); await page.waitForTimeout(100);
    try { require('fs').mkdirSync(CAMINHOS.TMP, { recursive: true }); await page.screenshot({ path: require('path').join(CAMINHOS.TMP, 'caixa-menu-' + largura + '.png') }); } catch (e) {}
    await page.evaluate(() => { S.modoConsulta = true; renderTudo(); irPara('fechar'); }); await page.waitForTimeout(100);
    const xc = await medir();
    check(largura + ' px: modo consulta (com CONSULTA e Abrir caixa no topo) também cabe', xc.pagina <= xc.vv + 1 && !xc.botoes, JSON.stringify(xc));
    check(largura + ' px: os botões do cabeçalho continuam todos lá', await page.evaluate(() =>
      ['btnSalvarTudo', 'btnAbrirModo'].every(id => !!document.getElementById(id)) && document.querySelectorAll('.app-header .hdr-btn').length >= 5));
    check('nenhum erro de JavaScript (' + largura + ' px)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ── 'todas' e computador: como antes ─────────────────────────────────────────────────
  {
    const { ctx, page, erros } = await abrir(browser, 390, false);
    await montar(page); await page.waitForTimeout(150);
    const e = await estado(page);
    check("gn_cx_menu = 'todas': tira de abas de sempre e sem menu", !e.on && !e.menuVis && e.tabsVis, JSON.stringify(e));
    await page.evaluate(() => irPara('fechar')); await page.waitForTimeout(100);
    const ent = await secao(page, 'Entradas');
    check("'todas': Entradas aberto como hoje, título igual", ent && ent.aberta && ent.titulo === 'Entradas', JSON.stringify(ent));
    check("'todas': sem cartão de pendências", !(await estado(page)).faltaVis);
    check('nenhum erro de JavaScript (todas)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page, erros } = await abrir(browser, 1280, true);
    await montar(page); await page.waitForTimeout(150);
    const e = await estado(page);
    check('computador: sem menu de baixo (barra lateral de sempre)', !e.on && !e.menuVis && await page.locator('#sidebar-nav').isVisible(), JSON.stringify(e));
    check('nenhum erro de JavaScript (computador)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})().catch(err => { console.log('FALHOU: ' + (err && err.stack || err)); process.exit(1); });
