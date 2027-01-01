// Tons de metal no Inventário (gn-metal.js, data-app="inventario", 2027). Pedido do Tiago (31/12/2026): "Tem como expandir pra todos ?".
// O que cobra está em tests/fixtures/metal_app.js. Contraprova: ARQ_INV=<versão anterior> falha (não existe gnTema.escolher). Dados inventados.
const CAMINHOS = require('../_env');
const it = (id, nome, setor, q, x) => ({ id, catalogo_id: 'c-' + id, nome, setor, quantidade: q, ...(x || {}) });
const BANGU = { items: [it('p', 'Prato fundo', 'Salão', 120, { minimo: 150, icon: '🍽️' }), it('q', 'Taça de vinho', 'Salão', 44, { minimo: 20 }), it('r', 'Frigideira', 'Cozinha', 6)],
  saidas: [{ id: 's1', itemId: 'p', itemNome: 'Prato fundo', quantidade: 3, obs: 'quebrou', data: '2026-12-28', usuario: 'Teste' }], mkt: { 'Cardápio': 5, x1: 3 }, mktCustomItems: [{ id: 'x1', nome: 'Porta guardanapo', icon: '📣' }],
  patrimonio: [it('a', 'Cadeira de madeira', 'Salão', 96), it('b', 'Mesa', 'Salão', 22), it('c', 'Forno', 'Cozinha', 1), it('d', 'Palete', 'Estoque', 0)],
  patrimonioTransferencias: [{ id: 't1', tipo: 'patrimonio', origem: 'CAXIAS', destino: 'BANGU', catalogo_id: 'c-b', item_nome: 'Mesa', setor: 'Salão', quantidade: 3, motivo: 'sobrando', confirmado: false }] };
const AUD = [{ id: 1, criado_em: '2026-12-29T12:00:00Z', usuario: 'Teste', loja: 'BANGU', acao: 'ajuste', item_nome: 'Mesa', detalhes: { de: 20, para: 22 } }];
const aba = t => [t, t => { setTab(t); }, t];
require('../fixtures/metal_app')({
  nome: 'Inventário', arqFoto: 'inv', arq: process.env.ARQ_INV || CAMINHOS.pub('gn-inventario.html'),
  sessao: { gn_session_v1: { id: 1, nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: {} }, gn_inv_loja_ativa: 'BANGU' },
  pronto: "() => !document.getElementById('app').classList.contains('hidden') && S.lido && S.data && document.getElementById('app-content').children.length > 0",
  responde: u => /gn_usuarios_publico/.test(u) ? [{ nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: {} }]
    : /gn_inventario_cloud/.test(u) ? (/loja=eq\.(?!BANGU)/.test(u) ? [] : [{ loja: 'BANGU', rev: 1, dados: BANGU }])
    : /gn_patrimonio_catalogo/.test(u) ? BANGU.patrimonio.map(i => ({ id: i.catalogo_id, nome: i.nome })) : /gn_inv_auditoria/.test(u) ? AUD : [],
  telas: ['patrimonio', 'inventario', 'marketing', 'relatorio', 'auditoria'].map(aba)
    .concat([['novo-item', () => { setTab('inventario'); onFabClick(); }], ['novo-patrimonio', () => { setTab('patrimonio'); onFabClick(); }]]),
  iguais: ['patrimonio', 'inventario', 'relatorio'], corLoja: '#b81a1a',
  telaBrilho: 'marketing', brilho: '.mkt-card', telaLiso: 'relatorio', liso: '.relat-card',
});
