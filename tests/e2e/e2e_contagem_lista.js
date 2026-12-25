// Lojas › Pedido: CONTAGEM EM LISTA (gn-contagem-lista.js), prévia aprovada pelo dono em 25/12/2026.
//
// O que este teste protege, nesta ordem:
//   1. O número gravado é o MESMO que a tela de sempre gravaria, no mesmo lugar, e sai igual no envio.
//   2. Vazio não é zero: abrir, passear e apagar nunca marcam item como contado; "Zero" marca.
//   3. Antes da data, e na Maglia, nada muda: sem botão e com a tela de sempre.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700)); };
const ESCONDE = `#loginOverlay,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso{display:none!important}`;

async function abrir(browser, w, hgt) {
  const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, isMobile: w < 768, hasTouch: w < 768 });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.addInitScript(css => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }), ESCONDE);
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof render === 'function' && PRODUTOS_PEDIDO.length > 20 && !!window.gnContagemLista; } catch (e) { return false; } }, null, { timeout: 30000 });
  return { ctx, page, erros };
}
const entrar = (page, o) => page.evaluate(o => {
  o = Object.assign({ cargo: 'gerente', loja: 'PEDREIRA', desde: '2020-01-01' }, o);
  gnContagemLista.REGRA.desde = o.desde;
  // Quatro itens de duas categorias: KG, CX, UN — e um em outra categoria.
  if (!window.__cat) window.__cat = true, PRODUTOS_PEDIDO.splice(0, PRODUTOS_PEDIDO.length,
    { item: 9001, produto: 'CARNE DE SOL', und: 'KG', grupo: 'CARNES', fornecedor: 'F', subgrupo: '', custo: 40 },
    { item: 9002, produto: 'PICANHA', und: 'KG', grupo: 'CARNES', fornecedor: 'F', subgrupo: '', custo: 60 },
    { item: 9003, produto: 'ÁGUA COM GÁS 500ML', und: 'CX', und_por_caixa: 12, grupo: 'BEBIDAS', fornecedor: 'F', subgrupo: '', custo: 20 },
    { item: 9004, produto: 'CAJUÍNA <b>LATA</b>', und: 'UN', grupo: 'BEBIDAS', fornecedor: 'F', subgrupo: '', custo: 3 });
  usuarioAtual = { nome: 'Renata', cargo: o.cargo, loja: o.loja, id: 1, validado: true };
  localStorage.setItem('gn_session_v1', JSON.stringify({ nome: 'Renata', cargo: o.cargo, loja: o.loja, ts: Date.now(), permissoes: {} }));
  loja = o.loja; tab = 'pedido'; _envioSemana = o.final ? { final_em: '2026-12-21T12:00:00Z' } : null; _urgPendente = false;
  window._pedidoGrupo = 'CARNES'; pedidoCustom = []; render();
}, o || {});
const item = (page, i) => page.evaluate(i => { const e = getPedido()[i] || {}; return { cx: e.cx, und: e.und, c: !!e._contado, z: !!e._zero }; }, i);
const BOTAO = 'button[onclick="gnContagemLista.abrir()"]';
const txt = (page, s) => page.locator(s).innerText();

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  try {
    const { page, erros } = await abrir(browser, 360, 740);
    // ══ 1. Quem vê ═════════════════════════════════════════════════════════════
    const tem = async o => { await entrar(page, o); return page.locator(BOTAO).count(); };
    const dia = await page.evaluate(() => { const L = gnContagemLista.liberado, v = d => LOJAS.filter(l => L(l, 'gerente', d)).length; return [v('2027-01-03'), v('2027-01-04'), LOJAS.length, L('MAGLIA', 'gerente', '2027-01-04')]; });
    check('todas as lojas a partir de 04/01/2027, menos a Maglia', dia[0] === 0 && dia[1] === dia[2] - 1 && dia[3] === false, dia);
    check('a loja vê o botão', await tem({}) === 1 && await tem({ loja: 'BANGU' }) === 1 && await tem({ cargo: 'estoquista' }) === 1);
    check('Maglia, não', await tem({ loja: 'MAGLIA' }) === 0);
    check('antes da data, não', await tem({ desde: '2999-01-01' }) === 0);
    check('antes da data, a tela de sempre continua lá', await page.locator('[data-pid="9001"] input').count() === 1);
    check('o mestre vê antes da data', await tem({ cargo: 'mestre', desde: '2999-01-01' }) === 1);
    check('semana finalizada: sem botão', await tem({ final: true }) === 0);

    // ══ 2. Leitura do número ═══════════════════════════════════════════════════
    const L = await page.evaluate(() => ['', '5', '1,5', '1.5', '0', '0,', ',5', '12,345', '1.234,5', '1,2,3', 'abc', '-3', ','].map(x => gnContagemLista.ler(x)));
    check('vírgula e ponto são decimal; o que não dá pra entender não vira número',
      JSON.stringify(L) === JSON.stringify(['', 5, 1.5, 1.5, 0, 0, 0.5, 12.345, null, null, null, null, null]), L);

    // ══ 3. Contar com toque de verdade ═════════════════════════════════════════
    await entrar(page); await page.tap(BOTAO);
    const antes = await page.evaluate(() => JSON.stringify(getPedido()));
    check('abre na categoria que estava escolhida, com os itens dela', await page.locator('#gnl .it').count() === 2 && /CARNE DE SOL/.test(await txt(page, '#gnl .list')));
    await page.tap('#gnl [data-g=BEBIDAS]'); await page.tap('#gnl [data-g=CARNES]');
    check('abrir e passear pelas categorias não conta nada', await page.evaluate(() => JSON.stringify(getPedido())) === antes, antes);
    await page.tap('[id="gnl-9001cx"]'); await page.keyboard.type('12,5');
    check('12,5 kg grava 12.5', JSON.stringify(await item(page, 9001)) === '{"cx":12.5,"und":"","c":true,"z":false}', await item(page, 9001));
    check('a linha fica verde e o "Zero" vira ✓', await page.locator('#gnl .it.ok .z').innerText() === '✓' && await page.locator('#gnl .it.ok .z').isDisabled());
    check('a categoria mostra quanto falta', /CARNES 1/.test(await txt(page, '#gnl .cats')) && /1 de 4/.test(await txt(page, '#gnl .top')));
    await page.keyboard.press('Enter');
    check('Enter vai pro próximo produto', await page.evaluate(() => document.activeElement.id) === 'gnl-9002cx');
    await page.keyboard.type('3'); await page.keyboard.press('Backspace');
    check('digitar e apagar volta pra "ninguém contou" (não vira zero)', !(await item(page, 9002)).c && await page.locator('#gnl .it.ok').count() === 1, await item(page, 9002));
    await page.keyboard.type('1.234,5');
    check('número que não dá pra entender avisa e não grava', !(await item(page, 9002)).c && await page.locator('#gnl .it.ruim em').isVisible(), await item(page, 9002));
    await page.fill('[id="gnl-9002cx"]', '');
    await page.tap('#gnl [data-i="9002"] .z');
    const z = await item(page, 9002);
    check('"Zero" grava zero contado', z.cx === 0 && z.und === 0 && z.c && z.z, z);
    check('categoria fechada ganha ✓', /CARNES ✓/.test(await txt(page, '#gnl .cats')));
    await page.tap('#gnl [data-i="9002"] .z');
    check('tocar em "Zero" de novo desfaz', !(await item(page, 9002)).c);
    await page.tap('#gnl [data-i="9002"] .z');
    await page.tap('#gnl .vai');
    check('"Próxima categoria" vai pra que tem item faltando', await page.locator('#gnl .cats [aria-pressed=true]').innerText() === 'BEBIDAS 2');
    check('nome de produto não vira código na tela', await page.locator('#gnl .n b').count() === 0);
    await page.fill('[id="gnl-9003und"]', '7');
    check('só avulso: a caixa fica vazia, sem zero inventado', JSON.stringify(await item(page, 9003)) === '{"cx":"","und":7,"c":true,"z":false}', await item(page, 9003));
    await page.fill('[id="gnl-9003cx"]', '2'); await page.fill('[id="gnl-9003und"]', '');
    check('apagar o avulso não apaga a caixa', JSON.stringify(await item(page, 9003)) === '{"cx":2,"und":"","c":true,"z":false}', await item(page, 9003));
    await page.fill('[id="gnl-9003und"]', '7');
    await page.tap('#gnl .fal');
    check('"Só o que falta" esconde o que já foi contado', await page.locator('#gnl .it').count() === 1);
    // Busca em todas as categorias, sem acento
    await page.tap('#gnl .fal'); await page.tap('#gnl .lupa'); await page.keyboard.type('agua');
    check('a busca acha em qualquer categoria, sem acento', await page.locator('#gnl .it').count() === 1 && await page.locator('[id="gnl-9003cx"]').inputValue() === '2');
    await page.tap('#gnl [data-g=BEBIDAS]');
    // Calculadora de parcelas, a de sempre
    await page.tap('[id="gnl-9004cx"]'); await page.tap('#gnl .som');
    for (const n of ['10', '14']) { await page.fill('#calcNumInput', n); await page.evaluate(() => calcAddParcela()); }
    await page.evaluate(() => calcUsarTotal());
    check('a 🧮 soma as parcelas no campo escolhido', (await item(page, 9004)).cx === 24, await item(page, 9004));
    check('tudo contado: o botão vira "Voltar ao Pedido"', await txt(page, '#gnl .vai') === 'Voltar ao Pedido' && /4 de 4/.test(await txt(page, '#gnl .top')));

    // ══ 4. Outro aparelho e redesenho no meio ══════════════════════════════════
    await page.tap('[id="gnl-9004cx"]');
    await page.evaluate(() => { pedidoAll[lojaKey()][9003] = { cx: 5, und: 1, _contado: true }; render(); });
    check('redesenho não tira o dedo do campo', await page.evaluate(() => document.activeElement.id) === 'gnl-9004cx');
    check('número que chegou de outro aparelho aparece', await page.locator('[id="gnl-9003cx"]').inputValue() === '5');

    // ══ 5. Volta pra tela de sempre: mesmos números, e o envio igual ═══════════
    await page.tap('#gnl .vai');
    check('volta pra aba Pedido, sem enviar nada', await page.locator('#gnl').count() === 0 && await page.locator('#_pedidoPreviaModal').count() === 0);
    check('a tela de sempre mostra o que foi contado aqui', await page.locator('[data-pid="9001"] input').inputValue() === '12.5');
    // Achado gravando o vídeo (25/12/2026): com um "Zero", o texto do Finalizar dizia "3 de 4 itens contados".
    const conta = await page.evaluate(() => {
      window._pedidoGrupo = '__TODOS__'; const ver = f => { window._pedidoFiltro = f; render(); return [...document.querySelectorAll('[data-pid]')].map(e => e.dataset.pid).sort().join(); };
      const r = { zero: pedidoAll[lojaKey()][9002]._zero, vazios: ver('vazios'), preench: ver('preenchidos') }; ver('');
      r.fim = (document.body.innerText.match(/\d+ de \d+ itens contados/) || [])[0]; r.topo = document.querySelector('.count-badge').textContent; window._pedidoGrupo = 'CARNES'; render(); return r; });
    check('o "Zero" entra como contado no texto do Finalizar, no topo e nos filtros', conta.zero === true && conta.fim === '4 de 4 itens contados' && conta.topo === '4/4' && conta.vazios === '' && conta.preench === '9001,9002,9003,9004', conta);
    const env = await page.evaluate(async () => {
      const monta = async f => { pedidoAll[lojaKey()] = {}; f(); let m; const o = _sincronizarComPedidos; window._sincronizarComPedidos = async p => { m = p; return { erros: 0, naoSincronizados: [] }; };
        window._registrarUrgenciaEnviada = async () => {}; window.sbPush = async () => {}; await confirmarPedido('urgencia'); window._sincronizarComPedidos = o;
        return JSON.stringify(m.map(x => [x.prod.item, x.cx, x.und, x.contado])); };
      const velha = await monta(() => { setPedidoVal(9001, 'cx', 12.5); setPedidoVal(9002, 'cx', 0); setPedidoVal(9003, 'cx', 2); setPedidoVal(9003, 'und', 7); });
      const nova = await monta(() => { tab = 'pedido'; _envioSemana = null; gnContagemLista.abrir();
        const d = (id, v) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
        d('gnl-9001cx', '12,5'); document.querySelector('#gnl [data-i="9002"] .z').click(); document.querySelector('#gnl [data-g=BEBIDAS]').click(); d('gnl-9003cx', '2'); d('gnl-9003und', '7'); gnContagemLista.fechar(); });
      return { velha, nova };
    });
    check('o que vai pro Compras é igual nas duas telas, com o zero', env.velha === env.nova && /\[9002,0,0,true\]/.test(env.nova), env);

    // ══ 6. Zero dito não é cobrado como esquecido; zero da tela de sempre segue como era ═
    const cob = await page.evaluate(() => {
      const k = lojaKey(), ant = loja + '|' + wkKey(addDays(semana, -7));
      pedidoAll[ant] = { 9001: { _cxConfirmado: 5 }, 9002: { _cxConfirmado: 5 } };
      estIniAll[k] = {}; pedidoAll[k] = { 9001: { cx: 0, und: 0, _contado: true }, 9002: { cx: 0, und: 0, _contado: true, _zero: true } };
      return _itensZeradosLoja().map(x => x.item).join();
    });
    check('no Finalizar, o "Zero" não é cobrado como esquecimento', cob === '9001', cob);

    // ══ 7. Urgência, loja e cabimento ══════════════════════════════════════════
    const urg = await page.evaluate(() => {
      window._urgItensLoja = () => [9002, 9004]; window._urgEhUrgente = p => [9002, 9004].includes(p.item); window._urgAplicavel = () => true; window._urgItensPresentes = () => [9002, 9004];
      _urgPendente = true; _envioSemana = null; tab = 'pedido'; pedidoAll[lojaKey()] = {}; gnContagemLista.abrir();
      const t = document.querySelector('#gnl .top').innerText, n = document.querySelectorAll('#gnl .it').length;
      _urgPendente = false; render(); return { t, n, some: !document.getElementById('gnl') };
    });
    check('com a urgência de pé, só os itens dela', /0 de 2 da urgência/.test(urg.t) && urg.n === 1, urg);
    check('a urgência saiu: a tela fecha e a lista completa libera', urg.some);
    check('trocar de loja fecha a tela', await page.evaluate(() => { gnContagemLista.abrir(); const a = !!document.getElementById('gnl'); loja = 'BANGU'; render(); return a && !document.getElementById('gnl'); }));
    for (const w of [320, 360, 412]) {
      await page.setViewportSize({ width: w, height: 740 }); await entrar(page); await page.tap(BOTAO); await page.tap('#gnl [data-g=BEBIDAS]');
      const m = await page.evaluate(() => { const r = [...document.querySelectorAll('#gnl .it input,#gnl .it button,#gnl .pe button,#gnl .x,#gnl .lupa')].map(e => e.getBoundingClientRect());
        const it = document.querySelector('#gnl .it').getBoundingClientRect().height;
        return { dentro: r.every(x => x.left >= 0 && x.right <= innerWidth + .5 && x.bottom <= innerHeight + .5), alvo: Math.min(...r.map(x => Math.min(x.width, x.height))), porTela: Math.floor(document.querySelector('#gnl .list').clientHeight / it) }; });
      check(w + ' px: tudo cabe, alvo de 44 px e 6+ produtos por tela', m.dentro && m.alvo >= 44 && m.porTela >= 6, m);
      if (process.env.FOTO && w === 360) { await page.fill('[id="gnl-9003cx"]', '2'); await page.screenshot({ path: process.env.FOTO }); }
      await page.tap('#gnl .x');
    }
    check('nenhum erro de JavaScript', erros.length === 0, erros);
  } catch (e) { check('a suíte rodou até o fim', false, String(e && e.stack || e)); }
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
