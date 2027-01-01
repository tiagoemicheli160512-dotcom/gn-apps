// Tons de metal no Caixa (gn-metal.js, data-app="caixa", 2027). Pedido do Tiago (01/01/2027): "Pode já fazer".
// No computador mede a central (gn-caixa-central.js); no celular, o menu de baixo e as folhas. O que cobra está em tests/fixtures/metal_app.js.
// Só cor: contas, travas, gravação e relatórios são os de sempre, cobrados nas suítes e2e_caixa_*.
// Contraprova: ARQ_CAIXA=<versão anterior> falha (não existe gnTema.escolher). Dados inventados (tests/fixtures/caixa_dados.js).
const CAMINHOS = require('../_env');
const { AB, FE, OK, GENTE, busca } = require('../fixtures/caixa_dados');
const limpar = () => { document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden')); const b = document.getElementById('cxc-busca'); if (b) b.classList.remove('open'); const v = document.getElementById('cxm-veu'); if (v) v.classList.remove('on'); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const tela = (nome, fn, arg) => [nome, `async a => { const espera = ${espera}; (${limpar})(); if (!S.fech || S.fech.id !== '${AB}') { await acessarCaixaDireto('${AB}'); await espera(150); } (${limpar})(); await (${fn})(a); await espera(130); }`, arg, 'page'];
const roda = T => { const f = T[1]; T[1] = (page, a) => page.evaluate(`(${f})(${JSON.stringify(a === undefined ? null : a)})`); return T; };
const aba = k => tela(k, k => irPara(k), k);
const TELAS = [...['receb', 'saidas', 'dez', 'supr', 'fechar', 'hist', 'guia'].map(aba),
  tela('fechar_aberto', () => { irPara('fechar'); document.querySelectorAll('#pane-fechar .cxm-rec:not(.cxm-aberta) > h3').forEach(h => h.click()); }),
  tela('lancar', () => { irPara('receb'); abrirModal('Pix'); }), tela('conferir', () => { irPara('receb'); abrirModal('Pix'); abrirConferir(); }),
  tela('mais', () => { irPara('receb'); const b = document.querySelector('#cxm-menu button:last-child'); if (b && b.getClientRects().length) b.click(); }),
  tela('buscar', () => { const b = document.querySelector('#cxc-col [data-cxc-ir="buscar"]'); if (b) b.click(); }),
  ...['modalReabrirAuth', 'modalExcluirAuth', 'modalResolverDiverg'].map(m => tela(m, m => document.getElementById(m).classList.remove('hidden'), m)),
  ...[['consulta', FE], ['conferido', OK]].map(([n, id]) => [n, `async () => { (${limpar})(); await acessarCaixaDireto('${id}'); await new Promise(r => setTimeout(r, 200)); irPara('fechar'); await new Promise(r => setTimeout(r, 200)); }`, undefined, 'page']),
  ['caixas', `async () => { (${limpar})(); voltarTurno(); await new Promise(r => setTimeout(r, 300)); }`, undefined, 'page'],
  ['mes', `async () => { (${limpar})(); abrirHistoricoMes(); await new Promise(r => setTimeout(r, 300)); }`, undefined, 'page'],
  ['turno', `async () => { (${limpar})(); irParaTurno(); selTurno('NOITE'); }`, undefined, 'page'],
  ['entrada', `async () => { (${limpar})(); ['telaTurno', 'telaHome', 'app'].forEach(i => document.getElementById(i).classList.add('hidden')); ['telaBloqueioCaixa', 'telaLogin'].forEach(i => document.getElementById(i).classList.remove('hidden')); }`, undefined, 'page'],
].map(roda);
TELAS.slice(0, -1).forEach(T => { const f = T[1]; T[1] = async (page, a) => { await page.evaluate(() => ['telaLogin', 'telaBloqueioCaixa'].forEach(i => document.getElementById(i).classList.add('hidden'))); await f(page, a); }; });
require('../fixtures/metal_app')({
  nome: 'Caixa', arqFoto: 'caixa', arq: process.env.ARQ_CAIXA || CAMINHOS.pub('gn-caixa.html'), hora: '2026-12-30T21:20:00-03:00',
  sessao: { gn_session_v1: GENTE, gn_cracha_v1: { token: 'tk', usuario_id: GENTE.id } },
  pronto: "() => !!window._cxCentral && !!document.getElementById('homeOutraDataInput')",
  responde: u => busca(u),
  telas: TELAS, iguais: ['receb', 'fechar', 'caixas'], corLoja: '#1a7a4a', telaBrilho: 'dez', brilho: '.dez-box', telaLiso: 'receb', liso: '.band',
});
