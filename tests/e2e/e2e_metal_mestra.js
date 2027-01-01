// Tons de metal na Gorjetas Mestra (gn-metal.js, data-app="mestra", 2027). Pedido do Tiago (31/12/2026): "Tem como expandir pra todos ?".
// O que cobra está em tests/fixtures/metal_app.js. Contraprova: ARQ_MESTRA=<versão anterior> falha (não existe gnTema.escolher). Dados inventados.
const CAMINHOS = require('../_env');
const P = Array(7).fill('PRESENTE'), f = (i, nome, d) => ({ id: i, nome, setor: 'SALÃO', tipo: 'CLT / MENSALISTA', dias: d || P });
const E = [f(1, 'ANA'), f(2, 'BIA', ['FALTA', 'FALTA', ...P.slice(2)]), f(3, 'CAIO', ['FOLGA', 'MEIO TURNO', 'FÉRIAS', 'ATESTADO', 'SUSPENSÃO', 'JUSTIFICATIVA', 'BANCO DE HORAS']), f(4, 'DUDA', ['HORISTA', 'JOVEM APRENDIZ', 'AFASTAMENTO', 'NÃO TRABALHADO', ...P.slice(4)])];
const ad = v => ({ 49: { funcs: E, brutos: Array(7).fill(v), dist: 'SIM' }, 50: { funcs: E, brutos: Array(7).fill(v), dist: 'SIM' }, 51: { funcs: E, brutos: [v, v, 0, 0, 0, 0, 0], dist: 'NÃO' } });
const LOJAS = ['BANGU', 'CAXIAS', 'SAO_GONCALO', 'NORTE', 'BOULEVARD', 'RANCHO', 'PEDREIRA', 'NOVA_AMERICA', 'ITAQUERA', 'GUARULHOS', 'MAGLIA'];
const aba = t => [t, t => { setTab(t); document.getElementById('content').scrollTop = 0; }, t], perm = { master: true };
require('../fixtures/metal_app')({
  nome: 'Gorjetas Mestra', arqFoto: 'mestra', arq: process.env.ARQ_MESTRA || CAMINHOS.pub('gn-comissoes-mestra.html'),
  sessao: { gn_session_v1: { id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: perm } },
  pronto: "() => document.getElementById('app').style.display !== 'none' && !!allDataPorLoja.GUARULHOS && !!document.querySelector('#content .kpi')",
  responde: u => { if (/gn_usuarios_publico/.test(u)) return [{ id: 1, nome: 'Teste', cargo: 'mestre', loja: 'GERAL', ativo: true, permissoes: perm }];
    if (/gn_comissoes\?/.test(u)) { const m = /loja=eq\.([A-Z_]+)/.exec(u); return (m ? [m[1]] : LOJAS).map(l => ({ loja: l, rev: 1, all_data: ad(1000 - LOJAS.indexOf(l) * 50), updated_at: '2026-12-26T10:00:00Z' })); }
    if (/gn_comissoes_auditoria/.test(u)) return [{ id: 1, loja: 'BANGU', usuario: 'Ana', acao: 'bruto', detalhes: {}, criado_em: '2026-12-26T10:00:00Z' }];
    return []; },
  telas: ['consolidado', 'ranking', 'loja', 'frequencia', 'financeiro', 'resumo', 'alertas', 'whatsapp', 'auditoria'].map(aba),
medidas: [['mês: nome e Total sempre à vista, com fundo', 'resumo', () => { const t = document.querySelector('#content .rtbl'), c = t.parentElement; c.scrollLeft = 60; const q = c.getBoundingClientRect(), ruim = [];
    [...t.rows].forEach(r => { const u = r.cells[r.cells.length - 1], a = r.cells[0], x = u.getBoundingClientRect(), y = a.getBoundingClientRect(); if (x.right > q.right + 1 || x.left < q.left || y.left < q.left - 1) ruim.push([a.textContent, x.right, y.left]); if (/rgba\(.*, 0\)|transparent/.test(getComputedStyle(u).backgroundColor) && getComputedStyle(u).backgroundImage === 'none') ruim.push('sem fundo ' + a.textContent); }); return t.rows.length > 2 ? ruim : ['sem tabela']; }]],
    iguais: ['consolidado', 'ranking', 'loja'], corLoja: '', telaBrilho: 'consolidado', brilho: '.kpi,.cons-card', telaLiso: 'ranking', liso: '.rank-row',
});
