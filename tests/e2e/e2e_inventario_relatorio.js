// Inventário › Relatório (31/12/2026): item em dois setores sai numa linha só, com o total e onde está. Antes a mesa
// do Estoque (2) e a do Salão (51) viravam duas linhas iguais e a mensagem parecia dizer que só havia 2.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const it = (nome, setor, quantidade, i) => ({ id: 'p' + i + nome + setor, nome, setor, quantidade });
const DADOS = {
  BANGU: { patrimonio: [it('Mesa 4 lugares salão', 'Estoque', 2, 1), it('Mesa redonda 4 lugares', 'Salão', 4, 2), it('Mesa 4 lugares salão', 'Salão', 51, 3), it('Forno <b>', 'Cozinha', 1, 4), it('TV', 'Salão', 0, 5)] },
  CAXIAS: { patrimonio: [it('Mesa 4 lugares salão', 'Salão', 24, 1), it('mesa 4 lugares  salão ', 'Salão', 26, 2), it('Barril', 'Outros', 0, 3), it('Barril', 'Estoque', 7, 4)],
    items: [{ id: 'a', nome: 'Copo', setor: 'Salão', quantidade: 5 }, { id: 'b', nome: 'Copo', setor: 'Estoque', quantidade: 3 }] } };
(async () => {
  const b = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const x = await b.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
  await x.route(/^https?:/, r => r.abort());
  await x.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), l = (/loja=eq\.([^&]+)/.exec(u) || [])[1];
    const j = c => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(c) });
    if (u.includes('gn_inventario_cloud')) return j(Object.keys(DADOS).filter(k => !l || k === l).map(k => ({ loja: k, rev: 1, dados: DADOS[k] })));
    return j([]);
  });
  const p = await x.newPage(), erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.goto('file://' + CAMINHOS.pub('gn-inventario.html')); await p.waitForTimeout(600);
  const r = await p.evaluate(D => {
    window.__wpp = ''; window._enviarWpp = t => { window.__wpp = t; };
    const base = { items: [], saidas: [], mkt: {}, mktCustomItems: [], patrimonio: [], patrimonioTransferencias: [] };
    const abre = l => { S.lojaAtiva = l; S.data = { ...base, ...D[l] }; S.relLojas = [l]; const c = document.createElement('div'); renderRelatorio(c); compartilharWpp(); return { tela: c.innerHTML, wpp: window.__wpp, pdf: _buildTextoInventario() }; };
    const bangu = abre('BANGU'), caxias = abre('CAXIAS');
    S.relLojas = ['BANGU', 'CAXIAS']; S.relCache = { BANGU: { ...base, ...D.BANGU } };
    const c = document.createElement('div'); renderRelatorio(c); compartilharWpp();
    return { bangu, caxias, multi: { tela: c.innerHTML, wpp: window.__wpp, pdf: _buildTextoInventario() }, intacto: D.BANGU.patrimonio.length };
  }, DADOS);
  const linhas = (t, q) => t.split('\n').filter(l => l.toLowerCase().includes(q));
  const m = 'mesa 4 lugares';
  check('WhatsApp: uma linha, 53, com os setores', JSON.stringify(linhas(r.bangu.wpp, m)) === '["Mesa 4 lugares salão: *53* (Salão 51 · Estoque 2)"]', linhas(r.bangu.wpp, m));
  check('PDF: a mesma linha, sem asterisco', JSON.stringify(linhas(r.bangu.pdf, m)) === '["Mesa 4 lugares salão: 53 (Salão 51 · Estoque 2)"]', linhas(r.bangu.pdf, m));
  check('mesa redonda continua à parte, com 4', r.bangu.wpp.includes('Mesa redonda 4 lugares: *4* (Salão)'));
  check('tela: total 53 e os setores', /Mesa 4 lugares salão<small[^>]*>Salão 51 · Estoque 2<\/small><\/div>\s*<div class="relat-val">53</.test(r.bangu.tela));
  check('tela: soma da loja igual à dos lançamentos (58)', r.bangu.tela.includes('58 un'));
  check('nome com sinal não vira código na tela', r.bangu.tela.includes('Forno &lt;b&gt;'));
  check('item zerado continua na lista', r.bangu.wpp.includes('TV: *0* (Salão)'));
  check('mesmo setor duas vezes, grafia diferente: soma 50', linhas(r.caxias.wpp, m).join() === 'Mesa 4 lugares salão: *50* (Salão)', linhas(r.caxias.wpp, m));
  check('setor zerado não aparece ao lado do que tem', r.caxias.wpp.includes('Barril: *7* (Estoque)'));
  check('estoque de insumo de uma loja segue por setor', linhas(r.caxias.wpp, 'copo').length === 2);
  const mm = linhas(r.multi.wpp, m);
  check('comparação entre lojas: uma linha, 53 e 50, total 103', mm.length === 1 && /Bangu 53/.test(mm[0]) && /Caxias 50/.test(mm[0]) && mm[0].includes('*Total 103*') && mm[0][0] === 'M', mm);
  check('comparação no PDF também', linhas(r.multi.pdf, m).length === 1 && linhas(r.multi.pdf, m)[0].includes('Total 103'));
  check('comparação na tela: uma linha', (r.multi.tela.match(/Mesa 4 lugares/g) || []).length === 1);
  check('insumo na comparação: 8 numa linha', linhas(r.multi.wpp, 'copo').length === 1 && linhas(r.multi.wpp, 'copo')[0].includes('Total 8'));
  check('nenhum erro de página', !erros.length, erros);
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
