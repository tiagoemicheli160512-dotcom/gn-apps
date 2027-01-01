// Tons de metal nas Avaliações (gn-metal.js, data-app="avaliacoes", 2027). Pedido do Tiago (31/12/2026): "Tem como expandir pra todos ?".
// O que cobra está em tests/fixtures/metal_app.js. Contraprova: ARQ_AVAL=<versão anterior> falha (não existe gnTema.escolher). Dados inventados.
const CAMINHOS = require('../_env');
const dias = ['PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA'];
const F = nome => ({ nome, setor: 'Salão', inicio_contrato: '2024-01-10', dias });
const E = { funcs: ['Ana Souza', 'Beto Lima', 'Caio Ramos', 'Duda Reis', 'Edu Melo'].map(F) };
const AV = (id, colaborador, data, n, x) => Object.assign({ id, loja: 'Bangu', colaborador, cargo: 'Caixa', avaliador: 'Rê', data, criadaEm: data, pontualidade: n, uniforme: n, criteriosSetor: Array(10).fill(n), autoavaliacao: '', planoAcao: '', finalizada: true, faltasPeriodo: 0 }, x || {});
const BANGU = [AV(1, 'Ana Souza', '2026-11-20', 3), AV(2, 'Ana Souza', '2026-12-10', 5, { planoAcao: 'Treinar fechamento' }), AV(3, 'Beto Lima', '2026-12-12', 4), AV(4, 'Duda Reis', '2026-12-14', 2), AV(5, 'Caio Ramos', '2026-12-20', 3, { finalizada: false, uniforme: 0 }), AV(6, 'Saiu Faz Tempo', '2026-08-20', 1)];
const pausa = `await new Promise(z => setTimeout(z, 350));`;
const clica = `const clica = async t => { const b = [...document.querySelectorAll('#root button')].find(x => x.innerText.trim().startsWith(t)); if (b) b.click(); ${pausa} return !!b; };`;
const T = (nome, corpo) => [nome, async c => { await (new (Object.getPrototypeOf(async function () {}).constructor)(c))(); }, `${clica} window._avIrPara('lista'); ${pausa} ${corpo}`];
const perm = { avaliacoes: true, master: true };
require('../fixtures/metal_app')({
  nome: 'Avaliações', arqFoto: 'aval', arq: process.env.ARQ_AVAL || CAMINHOS.pub('gn-avaliacoes.html'),
  sessao: { gn_session_v1: { id: 7, nome: 'Renata', cargo: 'mestre', loja: 'BANGU', permissoes: perm } },
  pronto: "() => typeof window._avIrPara === 'function' && /Ana Souza|Edu Melo/.test(document.querySelector('#root').innerText)",
  responde: (u, m) => {
    if (/\/gn_comissoes\?/.test(u)) { const sel = (u.match(/select=([^&]*)/) || [])[1] || ''; if (sel === 'all_data') return [{ all_data: {} }]; const o = {}; sel.split(',').forEach(c => { const x = c.match(/^(\w+):all_data/); if (x) o[x[1]] = E.funcs; }); return [o]; }
    if (/gn_avaliacoes_colab\?select=loja,all_data/.test(u)) return [{ loja: 'BANGU', all_data: BANGU }, { loja: 'CAXIAS', all_data: [AV(9, 'Zé', '2026-12-20', 3)] }];
    if (/gn_avaliacoes_colab/.test(u)) return [{ all_data: BANGU, updated_at: 't1' }];
    return []; },
  telas: [T('equipe', `document.querySelector('[data-av-parte="falta"]')?.click(); ${pausa}`), T('em-dia', `document.querySelector('[data-av-parte="dia"]')?.click(); ${pausa}`), T('fichas', `document.querySelector('[data-av-parte="feitas"]')?.click(); ${pausa}`),
    T('ficha', `document.querySelector('[data-av-parte="dia"]')?.click(); ${pausa} await clica('Ver'); `),
    T('formulario', `await clica('+ Nova');`), T('relatorio', `window._avIrPara('relatorio'); ${pausa}`), T('ranking', `window._avIrPara('mestre'); ${pausa}`), T('por-cargo', `window._avIrPara('mestre'); ${pausa} await clica('Por Cargo');`)],
medidas: [['Ranking: o nome da loja não encosta na nota', 'ranking', () => [...document.querySelectorAll('[data-av-loja]')].filter(e => e.children[1].getBoundingClientRect().left - e.children[0].getBoundingClientRect().right < 8).map(e => e.textContent).concat(document.querySelectorAll('[data-av-loja]').length ? [] : ['vazio'])]],
    iguais: ['equipe', 'relatorio', 'ranking'], corLoja: '#b81a1a',
  telaBrilho: 'equipe', brilho: 'div:has(> #av-eq-hero)', liso: '#av-eq-falta > div', soCelular: true,
});
