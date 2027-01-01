// Tons de metal no Usuários (gn-metal.js, data-app="usuarios", 2027). Pedido do Tiago (31/12/2026): "Tem como expandir pra todos ?".
// O que cobra está em tests/fixtures/metal_app.js. Contraprova: ARQ_USUARIOS=<versão anterior> falha (não existe gnTema.escolher). Dados inventados.
const CAMINHOS = require('../_env');
const U = (id, nome, cargo, loja, x) => Object.assign({ id, nome, cargo, loja, ativo: true, permissoes: { checklist: true }, senha_alterada_em: '2026-12-01T12:00:00Z' }, x || {});
const US = [U(1, 'Mestre Um', 'mestre', 'GERAL'), U(2, 'Ana', 'gerente', 'BANGU', { permissoes: { checklist: true, escala_nome: 'ANA' } }), U(3, 'Beto', 'sub_gerente', 'BANGU', { senha_alterada_em: '2026-02-01T12:00:00Z' }), U(4, 'Caio', 'estoquista', 'BANGU', { ativo: false }), U(5, 'Duda', 'caixa', 'CAXIAS'), U(6, 'Edu', 'supervisor', 'GERAL'), U(7, 'Fabi', 'rh', 'GERAL')];
const AC = [{ id: 1, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', app: 'gn-lojas', criado_em: '2026-12-30T12:00:00Z' }];
require('../fixtures/metal_app')({
  nome: 'Usuários', arqFoto: 'usu', arq: process.env.ARQ_USUARIOS || CAMINHOS.pub('gn-usuarios.html'),
  sessao: {}, pronto: "() => typeof iniciarApp === 'function' && typeof renderizarUsuarios === 'function' && !!window.GN_CRACHA_KEY",
  preparo: async page => { await page.evaluate(() => { localStorage.setItem(window.GN_CRACHA_KEY, JSON.stringify({ token: 't', usuario_id: 1, ts: Date.now() })); usuarioLogado = { id: 1, nome: 'Mestre Um', cargo: 'mestre' }; return iniciarApp(); }); await page.waitForSelector('.user-card'); await page.waitForTimeout(300); },
  responde: u => /gn_usuarios_publico/.test(u) ? US : /acesso/.test(u) ? AC : /tentativa/.test(u) ? [{ nome: 'Ana', motivo: 'senha', vezes: 3, criado_em: '2026-12-30T12:00:00Z' }] : [],
  telas: [['lista', () => { document.getElementById('modal-overlay').classList.add('hidden'); }],
    ['editar', () => { [...document.querySelectorAll('.user-card')].find(c => /Ana/.test(c.textContent)).querySelector('.btn-edit').click(); }],
    ['permissoes', () => { const m = document.querySelector('.modal'); m.scrollTop = m.scrollHeight; }],
    ['acessos', () => { document.getElementById('modal-overlay').classList.add('hidden'); document.getElementById('lista-acessos').scrollIntoView(); }]],
  iguais: ['lista', 'editar'], corLoja: '', telaBrilho: 'lista', brilho: '.stat-card', liso: '.user-card',
});
