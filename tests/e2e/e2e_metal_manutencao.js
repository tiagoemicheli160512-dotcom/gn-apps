// Tons de metal na Manutenção (gn-metal.js, data-app="manutencao", 2027). Pedido do Tiago (31/12/2026): "Tem como expandir pra todos ?".
// O que cobra está em tests/fixtures/metal_app.js. Contraprova: ARQ_MANUT=<versão anterior> falha (não existe gnTema.escolher). Dados inventados.
const CAMINHOS = require('../_env');
let seq = 1000;
const M = (descricao, tipo, extra) => ({ id: seq++, descricao, setor: 'Salão', tipo: tipo || 'Estrutura', status: 'Pendente', prioridade: 'Normal', ...(extra || {}) });
const L = 'Utensílio / Louça', H = '2026-12-30';
const ROWS = [
  { loja: 'Bangu', data_operacao: H, manutencao: [M('Piso solto na entrada', '', { prioridade: 'Urgente', contato: 'Renata' }), M('Prato fundo', L), M('Copo de suco', L), M('Impressora falhando', 'Informática', { status: 'Em andamento' }), M('Coifa barulhenta', 'Exaustor'), M('Fritadeira não esquenta', 'Fogão/Fritadeira'), M('Câmara fria', 'Ar Condicionado', { status: 'Em andamento' })] },
  { loja: 'Caxias', data_operacao: H, manutencao: [M('Mesa bamba'), M('Elevador parado', 'Elevador', { prioridade: 'Urgente' }), M('Lixeira quebrada', 'Outro')] }];
const RES = [{ loja: 'Bangu', setor: 'Copa', tipo: 'Outro', descricao: 'Liquidificador parado', n: 1, ini: '2026-12-10', res: '2026-12-28' }];
const VIS = [{ id: 1, loja: 'Bangu', oficial: 'Carlos', data: H, chegada: '09:10', saida: '11:00', obs: 'Trocou o piso' }, { id: 2, loja: 'Bangu', oficial: 'Carlos', data: H, chegada: '13:10', saida: null }];
const GAS = [{ id: 1, loja: 'Bangu', data: H, valor: 320.5, categoria: 'Material', descricao: 'Cano e cola', obs: 'nota na gaveta', registrado_por: 'Teste' }, { id: 2, loja: 'Bangu', data: '2026-12-28', valor: 180, categoria: 'Mão de obra', descricao: 'Eletricista' }];
const AUD = [{ id: 1, criado_em: '2026-12-29T12:00:00Z', usuario: 'Teste', loja: 'GERAL', acao: 'status', detalhes: { loja: 'Bangu', descricao: 'Piso solto', de: 'Pendente', para: 'Resolvido' } }, { id: 2, criado_em: '2026-12-29T13:00:00Z', usuario: 'Teste', loja: 'GERAL', acao: 'excluir', detalhes: { loja: 'Bangu', descricao: 'Repetido' } }];
const ir = f => [f.replace(/\W/g, '').toLowerCase() || f, async f => { await setLojaFiltro('Bangu'); await setFiltro(f); }, f];
const perm = { master: true, manutencao: true };
require('../fixtures/metal_app')({
  nome: 'Manutenção', arqFoto: 'manut', arq: process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html'),
  sessao: { gn_manut_v1: { id: 7, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: perm } },
  pronto: "() => S.usuario && /pendente/.test(document.getElementById('hdr-sub').textContent)",
  responde: u => /gn_usuarios_publico/.test(u) ? [{ nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: perm }]
    : /rpc\/gn_manut_chamados/.test(u) ? { rows: ROWS, inicios: [], resolvidos: RES }
    : /gn_manut_visitas/.test(u) ? VIS : /gn_manut_auditoria/.test(u) ? AUD : [],
  preparo: page => page.evaluate(g => { window.gnRpcCracha = async fn => ({ ok: true, data: /listar/.test(fn) ? g : [] }); }, GAS),
  telas: ['Todos', 'Estrutura', L, 'Informática', 'Visitas', 'Gastos', 'Relatórios', 'Auditoria', 'Guia', 'Registrar'].map(ir)
    .concat([['guia-aberto', async () => { await setFiltro('Guia'); document.querySelectorAll('.guia-acc').forEach((d, i) => { d.open = i < 3; }); }],
      ['todas-as-lojas', async () => { await setLojaFiltro('Todas'); await setFiltro('Estrutura'); }]]),
  iguais: ['estrutura', 'gastos', 'relatórios'.replace(/\W/g, '')], corLoja: '#b81a1a',
  telaBrilho: 'relatrios', brilho: '.relat-summary-cell', liso: '.relat-card',
});
