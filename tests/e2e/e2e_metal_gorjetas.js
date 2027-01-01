// Tons de metal no Gorjetas da loja (gn-metal.js, data-app="gorjetas", 2027). Pedido do Tiago (31/12/2026): "Tem como expandir pra todos ?".
// No computador mede a central (gn-gorjeta-central.js); no celular, o menu de baixo e as folhas. O que cobra está em tests/fixtures/metal_app.js.
// Contraprova: ARQ_GORJETAS=<versão anterior> falha (não existe gnTema.escolher). Dados inventados.
const CAMINHOS = require('../_env');
const D = ['PRESENTE', 'FOLGA', 'FALTA', 'ATESTADO', 'FÉRIAS', 'MEIO TURNO', 'SUSPENSÃO'], P = Array(7).fill('PRESENTE');
const NOMES = ['ANA', 'BIA', 'CAIO', 'DUDA'];
const sem = (brutos, o) => Object.assign({ funcs: NOMES.map((nome, id) => ({ id, nome, setor: 'Salão', tipo: id === 3 ? 'JOVEM APRENDIZ' : 'CLT / MENSALISTA', dias: id === 1 ? ['FALTA', 'FALTA', ...P.slice(2)] : id === 2 ? D : P, turnos: Array(7).fill(null) })),
  brutos, dist: 'SIM', vDist: 0, saldoSaida: 0, motivo: '', saidas: [], _lastEdit: 1798000000000 }, o);
const CHEIA = [610.5, 540, 720.25, 690, 1480.9, 2110.4, 1890];
const ALL = { 49: sem(CHEIA, { dist: 'NÃO', saidas: [{ valor: 50, motivo: 'Confraternização', obs: 'nota 12', data: '08/12/2026' }], saldoSaida: 50 }), 50: sem(CHEIA), 51: sem([655.3, 0, 702.1, 0, 0, 0, 0]) };
const perm = { master: true, comissoes: true }, aba = t => [t, t => { setTab(t); document.getElementById('content').scrollTop = 0; }, t];
require('../fixtures/metal_app')({
  nome: 'Gorjetas', arqFoto: 'gorjetas', arq: process.env.ARQ_GORJETAS || CAMINHOS.pub('gn-comissoes.html'),
  sessao: { gn_session_v1: { id: 1, nome: 'Teste', cargo: 'mestre', loja: 'NORTE SHOPPING', permissoes: perm } },
  pronto: "() => document.getElementById('app').style.display !== 'none' && !!state.allData['51'] && syncStatus === 'ok' && document.getElementById('content').children.length > 0",
  responde: u => /gn_comissoes\?/.test(u) ? [{ all_data: ALL, rev: 1 }]
    : /gn_comissoes_auditoria/.test(u) ? [{ id: 1, acao: 'CONFIRMAR_SAIDA', detalhes: { semana: 'S49', valor: 50, motivo: 'Confraternização' }, usuario: 'Ana', criado_em: '2026-12-26T14:00:00Z' }]
    : /gn_usuarios_publico/.test(u) ? [{ id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', ativo: true, permissoes: perm }] : [],
  telas: ['semana', 'funcs', 'pool', 'saldo', 'resumo', 'relatorio', 'whatsapp', 'backup', 'log', 'auditoria', 'guia'].map(aba),
medidas: [['mês: nome e Total sempre à vista, com fundo', 'resumo', () => { const t = document.querySelector('#content .rtbl'), c = t.parentElement; c.scrollLeft = 60; const q = c.getBoundingClientRect(), ruim = [];
    [...t.rows].forEach(r => { const u = r.cells[r.cells.length - 1], a = r.cells[0], x = u.getBoundingClientRect(), y = a.getBoundingClientRect(); if (x.right > q.right + 1 || x.left < q.left || y.left < q.left - 1) ruim.push([a.textContent, x.right, y.left]); if (/rgba\(.*, 0\)|transparent/.test(getComputedStyle(u).backgroundColor) && getComputedStyle(u).backgroundImage === 'none') ruim.push('sem fundo ' + a.textContent); }); return t.rows.length > 2 ? ruim : ['sem tabela']; }],
    ['TOTAL não encosta em Bruto Total', 'semana', () => { const l = document.querySelector('.caixa-row.tot .dl'), r = document.createRange(); r.selectNodeContents(l); const a = r.getBoundingClientRect().right, b = l.closest('.caixa-row').children[1].getBoundingClientRect().left; return a <= b ? [] : [a, b]; }]],
    iguais: ['semana', 'funcs', 'pool'], corLoja: '#1a7a4a', telaBrilho: 'semana', brilho: '.kpi,.gjm-hero,.kpi-sum', telaLiso: 'funcs', liso: '.fc',
});
