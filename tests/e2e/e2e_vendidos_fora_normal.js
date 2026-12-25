// Vendidos: quantidade muito acima do que a loja costuma vender (25/12/2026).
// Bangu 16/12: 685 Baiões com Legumes num dia (o maior outro dia: 1). Números daqui são de exemplo. Cobra: pergunta antes de
// assinar, Corrigir volta com tudo digitado, "Está certo" segue e grava os MESMOS números; não repete
// a pergunta; e nunca impede: pouco histórico, banco fora ou resposta torta = igual a antes.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const DIA = '2026-12-22', LOJA = 'BANGU';
const CAD = ['baiao|BAIÃO COM LEGUMES (exe)', 'arroz|ARROZ BRANCO', 'novo|PRATO NOVO', 'emb|EMBALAGEM'].map((x, i) => ({ id: x.split('|')[0], nome: x.split('|')[1], grupo: 'cardapio', categoria: 'PRATOS', gramas: {}, ativo: true, ordem: i, desde: '2026-11-30' }));

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-23T09:00:00-03:00');
  const banco = { posts: [], pediu: [], normal: null, rede: 'ok' };
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), u = decodeURIComponent(q.url()), j = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/gn_vendidos_normal/.test(u)) { banco.pediu.push(JSON.parse(q.postData())); return banco.rede === 'cai' ? r.abort() : banco.rede === 'erro' ? j({ message: 'x' }, 404) : banco.rede === 'pendura' ? undefined : j(banco.normal); }
    if (/gn_vendidos_itens/.test(u)) return j(CAD);
    if (/gn_vendidos_diario/.test(u) && q.method() === 'POST') { banco.posts.push(JSON.parse(q.postData())); return j([], 201); }
    if (/verificar_login/.test(u)) return j([{ nome: 'Rayanne', cargo: 'sub_gerente', loja: LOJA }]);
    return j([]);
  });
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => !!window.gnVendidos && !!window.gnGuardarSimples, null, { timeout: 30000 });
  const NORMAL = { dias: 27, itens: { baiao: [2, 1], arroz: [9, 8], emb: [3, 2] } };
  const abrir = async (normal, rede) => {
    banco.normal = normal; banco.rede = rede || 'ok'; banco.posts = [];
    await page.evaluate(([d, l]) => { localStorage.removeItem('gn_vend_rasc_' + l + '_' + d); gnVendidos.fechar(); gnVendidos.abrirLancamento(l, d, { nome: 'Ana', loja: l, cargo: 'gerente' }); }, [DIA, LOJA]);
    await page.waitForSelector('.gv-q'); await page.waitForTimeout(250);
  };
  const poe = (id, v, d) => page.fill(`.${d ? 'gv-qd' : 'gv-q'}[data-id="${id}"]`, String(v));
  const assinar = async () => { await page.click('#gv-seguir'); await page.waitForSelector('#gv-confira, #gv-senha'); return (await page.locator('#gv-confira').count()) > 0; };
  const gravar = async () => { await page.fill('#gv-nome', 'Rayanne'); await page.fill('#gv-senha', '1'); await page.click('#gv-ok'); await page.waitForFunction(() => !document.getElementById('gn-vend-overlay')); return banco.posts[0]; };

  // ══ A regra ══
  const R = await page.evaluate(() => {
    const f = (q, m, o) => gnVendidos.foraDoNormal({ a: Object.assign({ q, nome: 'X' }, o) }, { dias: 27, itens: m ? { a: m } : {} }).length;
    return { bangu: f(1370, [2, 1]), abaixo4x: f(79, [20, 18]), em4x: f(80, [20, 18]), pouco: f(19, [2, 1]), novo49: f(49), novo50: f(50), emb: f(87, [2, 1], { nome: 'EMBALAGEM' }),
      erroVelho: f(300, [1370, 2]), normalComErroVelho: f(6, [1370, 2]), poucosDias: gnVendidos.foraDoNormal({ a: { q: 1370, nome: 'X' } }, { dias: 13, itens: { a: [2, 1] } }).length, nada: gnVendidos.foraDoNormal({ a: { q: 1370 } }, null).length };
  });
  check('4 vezes o maior dia, a partir de 20, avisa; abaixo disso não', R.bangu === 1 && R.em4x === 1 && R.abaixo4x === 0 && R.pouco === 0, R);
  check('item que não vendia: só a partir de 50; embalagem fora', R.novo49 === 0 && R.novo50 === 1 && R.emb === 0, R);
  check('erro antigo no histórico não vira o normal', R.erroVelho === 1 && R.normalComErroVelho === 0, R);
  check('menos de 14 dias ou sem histórico: não compara', R.poucosDias === 0 && R.nada === 0, R);

  // ══ Na tela ══
  await abrir(NORMAL); await poe('arroz', 9); await poe('baiao', 685); await poe('baiao', 685, 1);
  check('pede o normal desta loja e deste dia', JSON.stringify(banco.pediu[0]) === JSON.stringify({ p_loja: LOJA, p_dia: DIA }), banco.pediu[0]);
  check('1.370 pergunta antes de assinar', await assinar());
  const t = await page.evaluate(() => { const o = document.getElementById('gn-vend-overlay'); return { n: o.querySelectorAll('.gv-fora').length, txt: o.innerText, larg: document.documentElement.scrollWidth, bts: [...o.querySelectorAll('button')].map(b => b.getBoundingClientRect()).every(b => b.height >= 40 && b.right <= 360) }; });
  check('mostra só o item fora, com o total, a divisão e o maior dia', t.n === 1 && /BAIÃO COM LEGUMES/.test(t.txt) && /1\.370/.test(t.txt) && /salão 685 \+ delivery 685/.test(t.txt) && /últimas 4 semanas: 2/.test(t.txt), t);
  check('cabe em 360 px, botões inteiros', t.larg <= 360 && t.bts, t);
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO });
  await page.click('#gv-corrigir'); await page.waitForSelector('.gv-q');
  const v = await page.evaluate(() => ({ b: document.querySelector('.gv-q[data-id="baiao"]').value, d: document.querySelector('.gv-qd[data-id="baiao"]').value, a: document.querySelector('.gv-q[data-id="arroz"]').value, foco: document.activeElement.dataset.id }));
  check('Corrigir volta com tudo digitado e o campo marcado', v.b === '685' && v.d === '685' && v.a === '9' && v.foco === 'baiao', v);
  await poe('baiao', 1); await poe('baiao', 1, 1);
  check('corrigido, assina direto', !(await assinar()));
  let p = await gravar();
  check('grava o número corrigido', p && p.itens.baiao.q === 2 && p.itens.baiao.qd === 1 && p.itens.arroz.q === 9, p);

  await abrir(NORMAL); await poe('baiao', 60); await assinar(); await page.click('#gv-certo'); await page.waitForSelector('#gv-senha');
  await page.click('#gv-voltar'); await page.waitForSelector('.gv-q');
  check('conferido uma vez, não pergunta de novo', !(await assinar()));
  await page.click('#gv-voltar'); await page.waitForSelector('.gv-q'); await poe('baiao', 600);
  check('mudou o número: pergunta de novo', await assinar());
  await page.click('#gv-certo'); await page.waitForSelector('#gv-senha'); p = await gravar();
  check('"Está certo" nunca impede: grava o que foi digitado', p && p.itens.baiao.q === 600, p);

  for (const [nome, n, rede] of [['sem internet', null, 'cai'], ['função fora do banco', null, 'erro'], ['banco sem responder', null, 'pendura'], ['resposta vazia', [], 'ok'], ['13 dias de histórico', { dias: 13, itens: { baiao: [2, 1] } }, 'ok']]) {
    await abrir(n, rede); await poe('baiao', 1370);
    check(nome + ': assina como antes', !(await assinar()));
    p = await gravar(); check(nome + ': grava igual', p && p.itens.baiao.q === 1370);
  }
  check('sem erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
