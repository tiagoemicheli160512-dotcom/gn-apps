// 28/12/2026 — passar pelos campos de quantidade sem digitar gravava cada um de novo (~20 mil
// gravações num dia). Agora só sobe o que mudou, e nenhum número digitado pode deixar de subir.
const C = require('../_env');
const { chromium } = require('playwright');
const LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 400)); };
const js = (r, b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
const dorme = ms => new Promise(z => setTimeout(z, ms));
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await C.fixarRelogio(ctx, '2026-12-28T16:00:00');
  let banco = {}, posts = [], falha = false, demora = 0;
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }));
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), m = q.method();
    if (/gn_pedido_itens/.test(q.url())) {
      if (m === 'GET') return js(r, Object.values(banco));
      if (m === 'PATCH') { const x = q.postDataJSON(); Object.values(banco).forEach(i => Object.assign(i, x)); return js(r, []); }
      if (m === 'POST') {
        const x = q.postDataJSON(); posts.push(x);
        if (demora) await dorme(demora);
        if (falha) return r.abort().catch(() => {});
        const k = x.catalogo_id + '|' + x.loja_slug;
        banco[k] = { id: 'i' + k, ...(banco[k] || {}), ...x };
        return js(r, { id: 'i' + k }, 201);
      }
    }
    return js(r, []);
  });
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e.message || e)));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + (process.env.ARQ_PEDIDOS || C.pub('gn-pedidos.html')));
  await p.waitForFunction(() => { try { return typeof salvarItem === 'function' && S; } catch (e) { return false; } }, null, { timeout: 25000 });
  await dorme(2000);
  const linha = (c, l, q, custo) => ({ id: 'i' + c + '|' + l, catalogo_id: c, loja_slug: l, qtd_pedida: q, custo_unitario: custo, pedido_id: 'p1' });
  // Monta a tela de verdade, com os campos de sempre, lendo o banco de mentira.
  const montar = async (linhas) => {
    banco = {}; (linhas || []).forEach(l => { banco[l.catalogo_id + '|' + l.loja_slug] = l; }); falha = false; demora = 0;
    await p.evaluate(async () => {
      localStorage.removeItem('gn_ped_pend_p1');
      document.querySelectorAll('#splash,#login').forEach(e => e.remove());
      S.catalogo = [1, 2, 3, 4, 5, 6].map(i => ({ id: 'c' + i, item_id: i, produto: 'Item ' + i, fornecedor: 'F', grupo: 'G', und: 'UND', ativo: true, custo: 10, regiao: 'RJ' }));
      S.lojas = ['bangu', 'caxias'].map(s => ({ slug_pedido: s, nome_display: s, regiao: 'RJ' }));
      S.lojaAtiva = 'bangu'; S.regiao = 'RJ'; S.tab = 'pedido'; S.todosModo = false;
      S.pedidoAtual = { id: 'p1', regiao: 'RJ', status: 'RASCUNHO', semana_inicio: '2026-12-28', data_pedido: '2026-12-28' };
      S.fornecedoresConfirmados = new Set(); S.fornecedoresReabertos = new Set();
      S.gruposAbertos.add('G');
      await carregarItensPedido(); renderPedido();
      // Sem login no teste, o app fica escondido: mostra só o que está em volta da lista.
      let q = document.getElementById('content');
      while (q && q !== document.body) { if (getComputedStyle(q).display === 'none') q.style.setProperty('display', 'block', 'important'); q = q.parentElement; }
    });
    await campo(0).waitFor({ state: 'visible', timeout: 5000 });
    posts = [];
  };
  const campo = i => p.locator('.qty-input').nth(i);
  const tela = (c, l) => p.evaluate(([c, l]) => S.pedidoItens[c]?.[l]?.qtd, [c, l || 'bangu']);
  const digitar = async (i, v) => { await campo(i).focus(); await campo(i).fill(v); };

  await montar([linha('c1', 'bangu', 5, 10), linha('c2', 'bangu', 0, 10)]);
  check('a tela tem os 6 campos', await p.locator('.qty-input').count() === 6);
  await campo(0).focus();
  for (let i = 0; i < 40; i++) await p.keyboard.press(i % 10 < 5 ? 'ArrowDown' : 'ArrowUp');
  await dorme(900);
  check('andar 40 vezes pelos campos sem digitar: nada é gravado', posts.length === 0, posts);
  check('e nenhuma linha vazia nasce no banco', Object.keys(banco).length === 2, banco);

  await digitar(0, '7'); await p.keyboard.press('Enter'); await dorme(900);
  check('digitar 7 e Enter: uma gravação só, com 7', posts.length === 1 && banco['c1|bangu'].qtd_pedida === 7, posts);
  await campo(0).focus(); await p.keyboard.press('Enter'); await dorme(700);
  check('passar de novo pelo 7: nada', posts.length === 1, posts);
  await digitar(0, ''); await p.keyboard.press('Enter'); await dorme(700);
  check('apagar o 7 grava zero', posts.length === 2 && banco['c1|bangu'].qtd_pedida === 0, posts);
  await digitar(0, '7'); await p.keyboard.press('Enter'); await dorme(700);
  check('e digitar 7 outra vez grava de novo', banco['c1|bangu'].qtd_pedida === 7, posts);

  await montar([]); await digitar(2, '4'); await p.keyboard.press('Enter'); await dorme(700);
  check('primeiro número de um item sem linha é gravado', banco['c3|bangu']?.qtd_pedida === 4, banco);

  await montar([linha('c1', 'bangu', 5, 10)]); demora = 400;
  await digitar(0, '8'); await p.keyboard.press('Enter'); await dorme(80);
  await digitar(0, '5'); await p.keyboard.press('Enter'); await dorme(1800);
  check('5 → 8 → 5 com a rede lenta: o banco termina em 5', banco['c1|bangu'].qtd_pedida === 5 && await tela('c1') === 5, posts);

  await montar([linha('c1', 'bangu', 5, 10)]); falha = true;
  await digitar(0, '9'); await p.keyboard.press('Enter'); await dorme(700);
  check('sem internet: o 9 vai para a fila', await p.evaluate(() => _ppLoad().c1?.bangu?.qtd) === 9);
  falha = false; await campo(0).focus(); await p.keyboard.press('Enter'); await dorme(900);
  check('passar pelo campo com o 9 na fila tenta de novo e sobe', banco['c1|bangu'].qtd_pedida === 9 && await p.evaluate(() => _ppCount()) === 0, banco);
  await montar([linha('c1', 'bangu', 5, 10)]); falha = true;
  await digitar(0, '9'); await p.keyboard.press('Enter'); await dorme(700); falha = false;
  await digitar(0, '5'); await p.keyboard.press('Enter'); await dorme(900);
  await p.evaluate(() => flushPendingItems(false)); await dorme(300);
  check('9 na fila e voltar para 5: fica 5, o 9 não volta', banco['c1|bangu'].qtd_pedida === 5 && await p.evaluate(() => _ppCount()) === 0, banco);

  await montar([linha('c1', 'bangu', 5, 10)]);
  await p.evaluate(() => _confirmarELimparFornecedores(['F'], 'x', 'x', 'x')); posts = [];
  check('"Novo Pedido" zera a tela e o banco', await tela('c1') === 0 && banco['c1|bangu'].qtd_pedida === 0);
  await p.evaluate(() => _executarSalvarQtd('c1', 'bangu', 10, '5')); 
  check('depois dele, digitar o MESMO 5 de antes é gravado', banco['c1|bangu'].qtd_pedida === 5, posts);

  await montar([linha('c1', 'bangu', 5, 8)]);
  await p.evaluate(() => _executarSalvarQtd('c1', 'bangu', 10, '5'));
  check('preço do catálogo mudou: grava uma vez o preço novo', posts.length === 1 && banco['c1|bangu'].custo_unitario === 10, posts);
  await p.evaluate(() => _executarSalvarQtd('c1', 'bangu', 10, '5'));
  check('e só uma vez', posts.length === 1, posts);

  await montar([linha('c1', 'bangu', 5, 10)]);
  await p.evaluate(() => { S.pedidoAtual.id = 'p1'; }); banco['c1|bangu'].qtd_pedida = 12;
  await campo(0).focus(); await p.keyboard.press('Enter'); await dorme(700);
  check('outro aparelho mudou para 12: passar pela tela velha não desfaz', banco['c1|bangu'].qtd_pedida === 12, posts);

  // iPhone: tocar no + não tira o foco do campo, então a gravação do digitado ainda está no debounce.
  await montar([linha('c1', 'bangu', 5, 10)]);
  await p.evaluate(async () => { qtdChanged('c1', 'bangu', 10, '3'); S.pedidoItens.c1.bangu.qtd = 3; await ajustarQtd('c1', 'bangu', 10, 1); });
  await dorme(900);
  check('digitar 3 e tocar no + na hora: fica 4, o 3 não volta', banco['c1|bangu'].qtd_pedida === 4 && await tela('c1') === 4, posts);

  check('sem erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('ERRO', e); process.exit(1); });
