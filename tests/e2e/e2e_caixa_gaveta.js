// Caixa: sobra ou falta de dinheiro ao fechar (29/12/2026, gn-caixa-gaveta.js). Pergunta a partir de R$ 20, aponta
// onde pode estar o erro, pede o motivo e NÃO trava. Cobra também os dois erros de texto: "Sobra/Falta" trocado no
// resumo impresso e no WhatsApp, e o Histórico que comparava o dinheiro com a venda total. Pessoas e valores inventados.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  for (const larg of [320, 390, 1280]) {
    const T = larg + ': ', patches = [], erros = [];
    const ctx = await b.newContext({ viewport: { width: larg, height: 800 }, hasTouch: larg < 768 });
    await C.fixarRelogio(ctx, '2026-12-29T23:00:00-03:00');
    let lista = [];
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), j = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (q.method() === 'PATCH' && /gn_caixa_fechamento/.test(u)) { const c = q.postDataJSON(); patches.push(c); return j([Object.assign({}, base(), c)]); }
      if (q.method() === 'GET' && /gn_caixa_fechamento/.test(u) && /order=data.desc/.test(u)) return j(lista);
      if (/gn_caixa_comprovante\?fechamento_id=in/.test(u)) return j([{ id: 1, fechamento_id: 'h1', bandeira: 'Dinheiro', valor: 1000 }, { id: 2, fechamento_id: 'h1', bandeira: 'Pix', valor: 9000 }, { id: 3, fechamento_id: 'h2', bandeira: 'Dinheiro', valor: 500 }]);
      if (/gn_caixa_despesa\?fechamento_id=in/.test(u)) return j([{ id: 1, fechamento_id: 'h1', valor: 200 }]);
      return j([]);
    });
    await C.caixaComCracha(ctx);
    const base = () => ({ id: 'f1', loja: 'BANGU', data: '2026-12-29', turno: 'NOITE', status: 'ABERTO', operador: 'Ana', suprimento_inicial: 700, repique: 100, foto_sistema: 'https://x/a.jpg', conferencia_loja: {} });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
    await p.addInitScript(() => localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Bia', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true }, ts: Date.now() })));
    // A cobrança dos Vendidos (gn-vendidos.js) entra segundos depois de abrir, conforme a hora real: com a máquina lenta cobria a pergunta no meio do teste.
    await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gn-vend-overlay{display:none!important}'; document.head.appendChild(s); }));
    await p.goto('file://' + (process.env.ARQ_CAIXA || C.pub('gn-caixa.html')));
    await p.waitForFunction(() => { try { return typeof fecharCaixa === 'function' && !!S; } catch (e) { return false; } }, null, { timeout: 20000 });
    await p.waitForTimeout(300);
    // loja, dinheiro lançado, saídas, contado, bandeiras no app, bandeiras no sistema
    const montar = (o) => p.evaluate(([fech, o]) => {
      ['cancelamentoPendente', 'transferenciaPendente', 'nota10Pendente', 'deliveryPendente'].forEach(f => { window[f] = () => false; });
      window.buffetFaltando = () => []; window.trioPendenteNoFechamento = async () => []; window._semJustificativa = () => false; window._confirmarTotalSistema = async () => true; window.sincronizarChecklist = async () => true;
      S.user = { nome: 'Bia', cargo: 'gerente' }; S.loja = o.loja || 'BANGU'; S.turnoSel = 'NOITE'; S.modoConsulta = false;
      S.fech = Object.assign(fech, { loja: S.loja, conferencia_loja: o.sis });
      S.comprovantes = Object.keys(o.app).map((k, i) => ({ id: 'c' + i, bandeira: k, valor: o.app[k] }));
      S.saidas = o.saidas || []; S.supr = []; S.notas10 = []; S.cancel = []; S.transf = [];
      document.getElementById('app').classList.remove('hidden');
      document.querySelectorAll('.pane').forEach(x => x.classList.add('hidden')); document.getElementById('pane-fechar').classList.remove('hidden');
      renderTudo(); renderFechar();
      document.getElementById('repiqueInput').value = '100'; document.getElementById('valorEncontrado').value = o.conta; document.getElementById('totalSistema').value = String(Object.values(o.app).reduce((a, v) => a + v, 0)).replace('.', ',');
      document.querySelectorAll('[id^=gn-][id*=bloqueio],[id*=vendahist]').forEach(e => e.remove());
    }, [base(), o]);
    const fechar = async () => { p.evaluate(() => { window._fim = false; fecharCaixa().then(() => { window._fim = true; }); }); await p.waitForFunction(() => window._fim || document.getElementById('cxGaveta'), null, { timeout: 6000 }); await p.waitForTimeout(80); return p.evaluate(() => ({ t: ((document.getElementById('cxGaveta') || {}).innerText || '').replace(/\u00a0/g, ' '), erro: document.getElementById('fecharErro').textContent, st: S.fech.status })); };
    const SAI = [{ id: 's1', categoria: 'outros', nome: 'Gelo', valor: 628.77, foto: 'x', justificativa: 'ok' }];

    // sobra com o dinheiro lançado em outra bandeira, total batendo
    const caso = { app: { Dinheiro: 2827.76, 'Visa Débito': 4017.96 }, sis: { Dinheiro: 2991.64, 'Visa Débito': 3854.14 }, saidas: SAI, conta: '2367,55' };
    await montar(caso);
    let r = await fechar();
    check(T + 'sobra grande pergunta antes de fechar', /Está sobrando R\$ 168,56 em dinheiro/.test(r.t) && r.st === 'ABERTO' && !patches.length, r);
    check(T + 'mostra a conta', /2\.827,76[\s\S]*628,77[\s\S]*2\.198,99[\s\S]*2\.367,55/.test(r.t), r.t);
    check(T + 'aponta o dinheiro lançado como Visa Débito', /R\$ 163,88 a menos/.test(r.t) && /Visa Débito tem R\$ 163,82 a mais/.test(r.t) && /venda em dinheiro foi lançada como Visa Débito/.test(r.t), r.t);
    if (process.env.PRINT) await p.screenshot({ path: `${process.env.PRINT}_${larg}.png` });
    const m = await p.evaluate(() => { const o = document.getElementById('cxGaveta'), bs = [...o.querySelectorAll('button')].map(e => e.getBoundingClientRect()); return { largo: Math.max(...[...o.querySelectorAll('*')].map(e => e.getBoundingClientRect().right)) <= innerWidth + 1, alto: Math.min(...bs.map(x => x.height)), letra: parseFloat(getComputedStyle(o.querySelector('textarea')).fontSize), topo: o.contains(document.elementFromPoint(innerWidth / 2, innerHeight - 60)) }; });
    check(T + 'cabe na tela, botões de 44+ e por cima de tudo', m.largo && m.alto >= 44 && m.letra >= 16 && m.topo, m);
    await p.click('#cxGaveta [data-g=fechar]');
    check(T + 'sem motivo não fecha e diz o que falta', /Escreva o motivo/.test(await p.innerText('#cxg-e')) && !patches.length);
    await p.click('#cxGaveta [data-g=voltar]'); await p.waitForTimeout(80);
    check(T + 'voltar não grava nada e o caixa segue aberto', !patches.length && await p.evaluate(() => S.fech.status === 'ABERTO' && !document.getElementById('cxGaveta') && document.getElementById('valorEncontrado').value === '2367,55'));
    await fechar(); await p.fill('#cxg-m', 'vale <b>da</b> Rita'); await p.click('#cxGaveta [data-g=fechar]'); await p.waitForFunction(() => window._fim);
    let c = patches.at(-1) || {};
    check(T + 'com o motivo, fecha e grava valor e motivo', c.status === 'FECHADO' && c.dif_caixa === 168.56 && c.dif_motivo === 'vale <b>da</b> Rita' && c.total_real === 2367.55, c);
    const txt = await p.evaluate(() => { let w = ''; const o = window.open; window.open = u => { w = decodeURIComponent(u); }; enviarWhats(); window.open = o; return [_buildTextoCaixa(false), w]; });
    check(T + 'resumo e WhatsApp dizem Sobra (estava trocado)', txt.every(t => /➡ Sobra R\$ 168,56/.test(t)), txt.map(t => (t.match(/➡.*/) || [])[0]));

    // falta, com um lançamento de dinheiro do mesmo valor
    await montar({ app: { Dinheiro: 90, Pix: 1000 }, sis: { Dinheiro: 90, Pix: 1000 }, conta: '0' });
    r = await fechar();
    check(T + 'falta pergunta e aponta o lançamento desse valor', /Está faltando R\$ 90,00/.test(r.t) && /lançamento em Dinheiro de R\$ 90,00/.test(r.t), r.t);
    await p.keyboard.press('Escape'); await p.waitForTimeout(60);
    check(T + 'Esc volta sem fechar', await p.evaluate(() => !document.getElementById('cxGaveta') && S.fech.status === 'ABERTO'));
    await montar({ app: { Dinheiro: 800, Pix: 1000 }, sis: { Dinheiro: 800, Pix: 1000 }, saidas: [{ id: 's', categoria: 'outros', nome: 'Vale <i>Rita</i>', valor: 150, foto: 'x' }], conta: '800' });
    r = await fechar();
    check(T + 'sobra do valor de uma saída: pergunta se o dinheiro saiu', /A saída "Vale <i>Rita<\/i>", de R\$ 150,00, é desse valor/.test(r.t), r.t);
    await p.click('#cxGaveta [data-g=voltar]'); await p.waitForTimeout(60);

    // não incomoda
    const n = patches.length;
    await montar({ app: { Dinheiro: 100, Pix: 1000 }, sis: { Dinheiro: 100, Pix: 1000 }, conta: '119,99' });
    r = await fechar(); c = patches.at(-1);
    check(T + 'R$ 19,99 não pergunta, fecha e grava o valor sem motivo', !r.t && patches.length === n + 1 && c.dif_caixa === 19.99 && c.dif_motivo === null, [r, c]);
    await montar({ app: { Dinheiro: 100, Pix: 1000 }, sis: { Dinheiro: 100, Pix: 1000 }, conta: '120' });
    r = await fechar(); check(T + 'R$ 20 exatos pergunta', /sobrando R\$ 20,00/.test(r.t), r); await p.click('#cxGaveta [data-g=voltar]'); await p.waitForTimeout(60);
    await montar({ loja: 'MAGLIA', app: { Dinheiro: 100, Pix: 1000 }, sis: {}, conta: '900' });
    r = await fechar(); check(T + 'Maglia não é perguntada', !r.t, r);
    await montar(caso); await p.evaluate(() => { window._g = gnCaixaGaveta; window.gnCaixaGaveta = undefined; });
    r = await fechar(); check(T + 'sem o arquivo novo, fecha como antes', !r.t && !('dif_caixa' in patches.at(-1)), [r, patches.at(-1)]);
    await p.evaluate(() => { window.gnCaixaGaveta = _g; });

    // histórico do mês
    lista = [{ id: 'h1', loja: 'BANGU', data: '2026-12-28', turno: 'NOITE', status: 'FECHADO', operador: 'Ana', total_real: 800, total_sistema: 10000, repique: 0 }, { id: 'h2', loja: 'BANGU', data: '2026-12-27', turno: 'NOITE', status: 'FECHADO', operador: 'Ana', total_real: 450, total_sistema: 9000, repique: 0, dif_motivo: 'troco <b>x</b>' }];
    const h = await p.evaluate(async () => { S.loja = 'BANGU'; const f = ['abrirHistoricoMes', 'carregarHistoricoMes', 'verHistoricoMes'].find(k => typeof window[k] === 'function'); await window[f](); await new Promise(r => setTimeout(r, 500)); return [f, document.getElementById('modalHistoricoMes').innerText]; });
    check(T + 'histórico: caixa certo não aparece mais como negativo', /Dinheiro certo/.test(h[1]) && !/Negativo|Positivo/.test(h[1]), h);
    check(T + 'histórico: mostra quanto faltou e o motivo, como texto', /Faltou R\$ 50,00 em dinheiro/.test(h[1]) && /Motivo: troco <b>x<\/b>/.test(h[1]), h);
    check(T + 'sem erro de JavaScript', !erros.length, erros);
    await ctx.close();
  }
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})();
