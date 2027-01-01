// Dados inventados do Caixa para as telas dos tons de metal (e2e_metal_caixa.js). Uma loja, um caixa aberto e os turnos fechados desde que a trava de dia pendente vale.
const IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const AB = 'f2026-12-30NOITE', FE = 'f2026-12-30DIA', LOJA = 'NORTE SHOPPING';
const GENTE = { id: 2, nome: 'Bia', cargo: 'gerente', loja: LOJA, permissoes: { caixa: true } };
const t = {}, tab = k => t['gn_caixa_' + k] = [];
const [fech, comp, desp, supr, gorj, canc, tran] = ['fechamento', 'comprovante', 'despesa', 'suprimento', 'gorjeta', 'cancelamento', 'transferencia'].map(tab);
for (let d = new Date('2026-08-30T12:00:00Z'); d < new Date('2026-12-31'); d = new Date(+d + 864e5)) for (const turno of ['DIA', 'NOITE']) {
  const data = d.toISOString().slice(0, 10), a = 'f' + data + turno === AB;
  fech.push({ id: 'f' + data + turno, loja: LOJA, data, turno, status: a ? 'ABERTO' : 'FECHADO', operador: turno === 'DIA' ? 'Ana Exemplo' : 'Bruno Teste', suprimento_inicial: 700, repique: a ? 0 : 210, total_real: 377, total_sistema: a ? 4300 : 8420.5,
    foto_sistema: a ? null : IMG, conferencia_loja: { Pix: 2400, 'Visa Crédito': 930.4 }, sem_cancelamento_por: a ? null : 'Carla', sem_transferencia_por: a ? null : 'Carla', sem_nota10_por: a ? null : 'Carla', rodizio_inteira: a ? null : 12, rodizio_meia: a ? null : 3 });
}
for (const f of [AB, FE]) {
  [['Pix', 1280.5], ['Visa Crédito', 930.4], ['Pix', 1215.34], ['Dinheiro', 377.07], ['IFOOD', 187.47], ['Mastercard Débito', 312]].forEach(([bandeira, valor], i) => comp.push({ id: f + 'c' + i, fechamento_id: f, bandeira, valor, criado_em: `2026-12-30T2${i % 4}:1${i % 6}:00Z` }));
  desp.push({ id: f + 'd1', fechamento_id: f, categoria: 'transporte', nome: 'Passagem', valor: 20, foto: IMG, paga_dinheiro: true }, { id: f + 'd2', fechamento_id: f, categoria: 'funcionario_extra', nome: 'Diego Exemplo', valor: 130, foto: null, paga_dinheiro: true });
  gorj.push({ id: f + 'g1', fechamento_id: f, mesa: '12', garcom: 'Elisa Teste', valor: 180 });
  supr.push({ id: f + 's1', fechamento_id: f, tipo: 'nota', descricao: 'Nota de R$ 50', valor: 200 });
  canc.push({ id: f + 'x1', fechamento_id: f, valor: 49.9, categoria: 'Troca de pedido', motivo: 'Trocou o rodízio', autorizado_por: 'Carla', foto: IMG });
  tran.push({ id: f + 't1', fechamento_id: f, mesa_origem: '12', mesa_destino: '14', motivo: 'Mudou de mesa', autorizado_por: 'Carla', foto: IMG });
}
// Conferência do RH: a verificar, já identificada e sem diferença (as três cores de quadro do Fechar).
const ITENS = { bandeiras: { 'Visa Crédito': { label: 'Visa Crédito', sistema: 250, conferido: 230, dif: -20 } } }, OK = 'f2026-12-29DIA';
const RH = { [AB]: { tem_divergencia: true, conferido_por: 'Financeiro', itens: ITENS }, [OK]: { tem_divergencia: false, conferido_por: 'Financeiro', itens: {} },
  [FE]: { tem_divergencia: true, conferido_por: 'Financeiro', itens: ITENS, divergencia_resolvida: { resolvido_por: 'Ana', resolvido_em: '2026-12-30T23:40:00Z', obs: 'Operador orientado.' } } };
t.gn_lojas = [{ loja: 'NORTE', caixa_conferencias: RH, all_data: { caixa_conferencias: RH } }];
function busca(url) {
  const u = new URL(url), alvo = u.pathname.split('/rest/v1/')[1]; let l = t[alvo]; if (!l) return [];
  for (const [k, v] of u.searchParams) { const m = v.match(/^(eq|gte|lte|lt|gt)\.(.*)$/); if (m && k !== 'select') l = l.filter(x => !(k in x) || { eq: String(x[k]) === m[2], gte: String(x[k]) >= m[2], lte: String(x[k]) <= m[2], lt: String(x[k]) < m[2], gt: +x[k] > +m[2] }[m[1]]); }
  if (/data\.desc/.test(u.searchParams.get('order') || '')) l = [...l].sort((a, b) => (b.data + b.turno).localeCompare(a.data + a.turno));
  return l.slice(0, +(u.searchParams.get('limit') || 1e4));
}
module.exports = { AB, FE, OK, LOJA, GENTE, busca };
