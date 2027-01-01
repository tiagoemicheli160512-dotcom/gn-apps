// Dados inventados do app Pedidos: usados por e2e_pedidos_central, e2e_pedidos_escuro e e2e_metal_pedidos.
// ── Banco de mentira: filtros eq/neq/in/gte/lte/is do PostgREST em cima destas linhas ──
const S0 = '2026-12-28', SA = '2026-12-21', L = [['bangu', 'Bangu'], ['caxias', 'Caxias'], ['pedreira', 'Pedreira']];
const PROD = [['BEBIDAS', 'AMBEV', 'Chopp Claro 50 litros', 'UN', 495], ['BEBIDAS', 'AMBEV', 'Refrigerante Lata', 'CX', 31.9], ['PROTEÍNA', 'SAUDALI/CIACARNE', 'Picanha', 'KG', 69], ['PRODUÇÃO', 'PETISCOS', 'Batata Frita', 'PCT', 28], ['EMBALAGENS', 'WASAN', 'Guardanapo', 'CX', 54], ['HORTIFRUTI', 'HORTI', 'Tomate', 'KG', 7]]
  .map((p, i) => ({ id: 'c' + (i + 1), item_id: i + 1, grupo: p[0], subgrupo: null, fornecedor: p[1], produto: p[2], und: p[3], custo: p[4], ativo: true, und_por_caixa: p[3] === 'CX' ? 12 : null, regiao: 'RJ' }));
const LOJAS = L.map(([s, n], i) => ({ id: 'l' + i, slug_pedido: s, nome_display: n, nome: n, ordem: i + 1, ativo: true, regiao: 'RJ' }));
const item = (id, ped, c, l, q) => ({ id, pedido_id: ped, catalogo_id: c, loja_slug: l, qtd_pedida: q, custo_unitario: PROD.find(p => p.id === c).custo, divergencia: false, qtd_cx: null, qtd_und: null, entrega_semana: false, gn_catalogo: PROD.find(p => p.id === c) });
const prov = (id, c, l, d, st, q) => { const p = PROD.find(p => p.id === c); return { id, pedido_id: 'pa', catalogo_id: c, loja_slug: l, fornecedor: p.fornecedor, data_entrega: d, data_entrega_fim: null, qtd_prevista: q, valor_previsto: q * p.custo, status: st, criado_em: '2026-12-21T15:00:00Z', atualizado_em: '2026-12-29T15:00:00Z', gn_catalogo: p, gn_pedidos: { data_pedido: SA, regiao: 'RJ', semana_inicio: SA }, gn_recebimentos: st === 'AGUARDANDO' ? [] : [{ qtd_recebida: st === 'DIVERGENCIA' ? q - 1 : q, valor_recebido: q * p.custo, validado_por: 'Teste', validado_em: '2026-12-29T15:00:00Z', nota_numero: '888222' }] }; };
// A venda da semana anterior (sexta fechada) e dois pedidos do hortifruti de outros dias, ainda sem confirmar.
const VENDA_ANT = [16532, 10440, 11310, 5120, 0, 9930, 112640].map((v, i) => ({ loja: 'Bangu', data_operacao: '2026-12-' + (21 + i), venda_salao: v, venda_delivery: 0, faltas: [] }));
const HORTI = ['2026-12-29', '2026-12-24'];
const T = { gn_catalogo: PROD, gn_lojas_pedido: LOJAS,
  gn_fornecedores_pedido: [...new Set(PROD.map(p => p.fornecedor))].map((n, i) => ({ id: 'f' + i, nome: n, dias_entrega: i === 3 ? [] : ['TER', 'QUI'], contato: '', observacao: '', ativo: true, prazo_dias_min: null, prazo_dias_max: null })),
  gn_pedidos: [{ id: 'ps', data_pedido: S0, comprador: 'Teste', regiao: 'RJ', status: 'RASCUNHO', criado_em: '2026-12-28T12:00:00Z', semana_inicio: S0, lojas_escopo: null }, { id: 'pa', data_pedido: SA, comprador: 'Teste', regiao: 'RJ', status: 'CONFIRMADO', criado_em: '2026-12-21T12:00:00Z', semana_inicio: SA }, { id: 'ph', data_pedido: '2026-12-30', comprador: 'Lojas', regiao: 'HORTIFRUTI', status: 'RASCUNHO', criado_em: '2026-12-30T11:00:00Z', semana_inicio: null }, ...HORTI.map(d => ({ id: 'h' + d, data_pedido: d, comprador: 'Lojas', regiao: 'HORTIFRUTI', status: 'RASCUNHO', criado_em: d + 'T11:00:00Z', semana_inicio: null }))],
  gn_pedido_itens: [item('i1', 'ps', 'c1', 'bangu', 6), item('i2', 'ps', 'c3', 'bangu', 20), item('i3', 'ps', 'c4', 'caxias', 9), item('i4', 'pa', 'c1', 'bangu', 5), item('i5', 'ph', 'c6', 'bangu', 8), ...HORTI.map((d, i) => item('ih' + i, 'h' + d, 'c6', L[i][0], 5))],
  gn_provisoes: [prov('v1', 'c1', 'bangu', '2026-12-29', 'AGUARDANDO', 4), prov('v2', 'c5', 'caxias', '2026-12-29', 'AGUARDANDO', 2), prov('v3', 'c3', 'pedreira', '2026-12-31', 'AGUARDANDO', 30), prov('v4', 'c4', 'bangu', '2026-12-29', 'RECEBIDO_OK', 10), prov('v5', 'c2', 'caxias', '2026-12-29', 'DIVERGENCIA', 8)],
  gn_barris_validade: [{ id: 'b1', loja: 'bangu', loja_slug: 'bangu', catalogo_id: 'c1', produto: 'Chopp Claro 50 litros', fornecedor: 'AMBEV', validade: '2027-01-03', status: 'ATIVO', criado_por: 'Teste', criado_em: '2026-12-20T12:00:00Z' }],
  gn_alertas_compras: [{ id: 1, loja: 'BANGU', tipo: 'finalizado', qtd_itens: 40, detalhes: 'Pedido da semana', criado_por: 'Teste', criado_em: '2026-12-30T12:10:00Z', lido: false }, { id: 2, loja: 'CAXIAS', tipo: 'urgencia', qtd_itens: 5, detalhes: 'Tomate', criado_por: 'Teste', criado_em: '2026-12-30T11:42:00Z', lido: false }],
  gn_pedido_envio_semana: [{ loja_slug: 'bangu', loja: 'bangu', semana_inicio: S0, final_em: '2026-12-28T18:10:00Z', final_por: 'Teste', final_itens: 40 }],
  checklist_diario: [...VENDA_ANT, { loja: 'Bangu', data_operacao: '2026-12-30', faltas: [{ nome: 'Tomate', quantidade: '10 kg', urgencia: 'Alta' }, { nome: 'Guardanapo', quantidade: '2 cx', urgencia: 'Media' }] }],
  gn_trios_agenda: [5, 12, 26].map((d, i) => ({ id: 't' + i, data: '2026-12-' + String(d).padStart(2, '0'), horario_inicio: '19:00', horario_fim: '22:00', loja: 'bangu', artista: 'Trio Exemplo', cache: 450, confirmado: i < 1, couver_qtd: 40, couver_valor: 400, presenca_confirmada: i < 1, banda_nao_veio: false })),
  gn_producao_estoque: [{ id: 'e1', catalogo_id: 'c4', margem2: 20, estoque: 50, sexta: 80, entrada: 120, semana_inicio: S0, atualizado_em: '2026-12-28T12:00:00Z' }],
  gn_auditoria_pedidos: [{ id: 'h1', criado_em: '2026-12-29T11:20:00Z', usuario: 'Teste', acao: 'CONFIRMAR_FORNECEDOR', detalhes: { fornecedores: ['AMBEV'], provisoes_geradas: 3 } }],
  checklist_carnes: [{ loja: 'Bangu', semana_inicio: SA, semana_fim: '2026-12-27', updated_at: '2026-12-28T10:00:00Z', carnes: { picanha: { inicial: 40, contagem_final: 22, ent_seg: 30 } } }] };
function busca(url) {
  const u = new URL(url), t = u.pathname.split('/rest/v1/')[1]; let r = T[t] || [];
  for (const [c, v] of u.searchParams) {
    const m = /^(not\.)?(eq|neq|gt|gte|lt|lte|in|is)\.(.*)$/s.exec(v); if (!m || /\./.test(c) || ['or', 'and', 'select', 'order'].includes(c)) continue;
    const a = m[3], l = a.replace(/^\(|\)$/g, '').split(',').map(x => x.replace(/^"|"$/g, ''));
    r = r.filter(x => { if (!(c in x)) return true; const s = x[c] == null ? null : String(x[c]); const z = { eq: s === a, neq: s !== a, gt: s > a, gte: s >= a, lt: s < a, lte: s <= a, in: l.includes(s), is: a === 'null' ? s === null : s === a }[m[2]]; return m[1] ? !z : z; });
  }
  const de = +(u.searchParams.get('offset') || 0), q = +(u.searchParams.get('limit') || 1e4); return r.slice(de, de + q);
}

module.exports = { S0, SA, L, PROD, LOJAS, item, prov, VENDA_ANT, HORTI, T, busca };
