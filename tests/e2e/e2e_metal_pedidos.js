// Tons de metal no Pedidos (gn-metal.js, data-app="pedidos", 2027). Pedido do Tiago (01/01/2027): "Montar cores no Pedidos".
// No computador mede a central (gn-pedidos-central.js); no celular, o menu de baixo e as folhas. O que cobra está em tests/fixtures/metal_app.js.
// Contraprova: ARQ_PEDIDOS=<versão anterior> falha (não existe gnTema.escolher). Dados inventados (tests/fixtures/pedidos_dados.js).
const CAMINHOS = require('../_env');
const { busca } = require('../fixtures/pedidos_dados');
const aba = t => [t, async t => { S.todosModo = false; const r = setTab(t); if (r && r.then) await r; document.querySelectorAll('#content .grupo-bloco:not(.aberto) .grupo-header').forEach((h, i) => i < 2 && h.click()); await new Promise(r => setTimeout(r, 120)); }, t];
const ABAS = ['pedido', 'edu', 'oseas', 'hortifruti', 'urgente', 'provisoes', 'entrega', 'faltas-dia', 'barris', 'producao', 'terceiros', 'avarias', 'catalogo', 'fornecedores', 'fichas', 'carnes', 'trios', 'historico', 'guia'];
const todas = ['pedido_todas', async () => { await setTab('pedido'); S.todosModo = true; renderContent(); document.querySelectorAll('#content .grupo-bloco:not(.aberto) .grupo-header').forEach((h, i) => i < 2 && h.click()); }, ''];
require('../fixtures/metal_app')({
  nome: 'Pedidos', arqFoto: 'pedidos', arq: process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html'),
  sessao: { gn_session_v1: { id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true, pedidos: true } } },
  pronto: "() => document.getElementById('app').classList.contains('ativo') && !!S.tab && S.catalogo.length > 0 && !!document.querySelector('#content .pedido-bar')",
  preparo: page => page.evaluate(() => { sessionStorage.setItem('gn_pedidos_dias_entrega_adiado', '1'); const m = document.getElementById('modal-bg'); if (m) m.classList.remove('ativo'); S.todosModo = false; S.lojaAtiva = 'bangu'; renderContent(); }),
  responde: u => busca(u),
  telas: [...ABAS.map(aba), todas], medidas: [['Catálogo: os botões cabem na tela e não aparece "null"', 'catalogo', () => [...document.querySelectorAll('.cat-cab button')].filter(b => b.getBoundingClientRect().right > innerWidth).map(b => b.textContent.trim()).concat([...document.querySelectorAll('.cat-item-meta span')].filter(s => /^(null|undefined)$/.test(s.textContent)).map(s => s.textContent))],
    ['Provisões: data como 30/12, e não 2026-12-30', 'provisoes', () => document.getElementById('content').innerText.match(/20\d\d-\d\d-\d\d/g) || []]],
  iguais: ['pedido', 'provisoes', 'trios'], corLoja: '#b81a1a', telaBrilho: 'pedido', brilho: '.pedido-bar', telaLiso: 'pedido', liso: '.grupo-bloco',
  extra: async (page, check, n) => {   // região errada vira entrega no lugar errado: a cor dela é aviso, não enfeite
    const r = await page.evaluate(async () => { S.todosModo = false; await setTab('pedido'); const ve = () => [...document.querySelectorAll('#content button[onclick^="trocarRegiaoPedido"],#content button[onclick^="marcarCarneObrigatoria"]')].map(b => { const c = getComputedStyle(b); return c.color + c.backgroundColor + c.borderTopColor; }).join();
      const o = {}; for (const t of ['metal-claro', 'metal-escuro']) { gnTema.escolher(t); gnTema.destaque(''); const a = ve(), x = getComputedStyle(document.querySelector('#content .toggle-modo-btn.ativo')).backgroundColor; gnTema.destaque('loja'); o[t] = [a.length > 20, a === ve(), x !== getComputedStyle(document.querySelector('#content .toggle-modo-btn.ativo')).backgroundColor]; } gnTema.destaque(''); return o; });
    check(n + 'com uma cor só, a região e o "Obrigar" ficam com a cor de aviso deles; o resto muda', Object.values(r).flat().every(Boolean), r);
  },
});
