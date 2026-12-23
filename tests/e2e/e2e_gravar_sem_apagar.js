// 23/12/2026 — gnMesclar3 / gnAllDataMudar (gn-lojas-config.js): gravar na linha da loja sem apagar
// o que outro aparelho gravou entre a leitura e a gravação.
const C = require('../_env');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x)); };
const src = require('fs').readFileSync(C.pub('gn-lojas-config.js'), 'utf8');
const ini = src.indexOf('window.gnLinhaMudar ='), fim = src.indexOf('// Valor do SISTEMA por bandeira obrigatório');
let banco, chamadas;
const fetchFalso = async (url, o) => {
  o = o || {}; const m = o.method || 'GET'; const q = (url.match(/rev=eq\.(\d+)/) || [])[1];
  chamadas.push(m);
  const R = (b, s) => ({ ok: !s || s < 400, status: s || 200, text: async () => b === null ? '' : JSON.stringify(b) });
  if (banco.cai) return R(null, 500);
  if (m === 'GET') { const f = banco.linha ? [{ ...JSON.parse(JSON.stringify(banco.linha)) }] : []; if (banco.aoLer) { const g = banco.aoLer; banco.aoLer = banco.sempre ? g : null; g(); } return R(f); }
  if (m === 'POST') { banco.linha = { ...JSON.parse(o.body), rev: 0 }; return R(null); }
  if (q !== undefined && +q !== banco.linha.rev) return R([]);
  Object.assign(banco.linha, JSON.parse(o.body)); if (banco.linha.rev != null) banco.linha.rev++;
  return R(q !== undefined ? [{ rev: banco.linha.rev }] : null);
};
const w = {}; new Function('window', 'fetch', 'setTimeout', src.slice(ini, fim))(w, fetchFalso, (f, ms) => ms > 5000 ? 0 : setTimeout(f, 0));
const M = w.gnMesclar3, J = JSON.stringify, C1 = x => JSON.parse(J(x));
(async () => {
  check('só eu mudei', J(M({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 1 })) === J({ a: 2, b: 1 }));
  check('cada um mudou um campo: ficam os dois', J(M({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 3 })) === J({ a: 2, b: 3 }));
  check('os dois mudaram o mesmo: vale o meu', M({ a: 1 }, { a: 2 }, { a: 3 }).a === 2);
  check('apaguei e o outro não mexeu: some; o outro apagou e eu não mexi: some', J(M({ a: 1, b: 1, c: 1 }, { b: 1, c: 1 }, { a: 1, c: 1 })) === J({ c: 1 }));
  const b = [{ id: 1, v: 1 }, { id: 2, v: 1 }];
  check('listas por id: soma as novas dos dois lados', M(b, [...b, { id: 3 }], [...b, { id: 4 }]).map(x => x.id).sort().join() === '1,2,3,4');
  check('lista: apagado aqui não volta, mesmo com novo do outro', M(b, [b[1]], [...b, { id: 4 }]).map(x => x.id).join() === '2,4');
  const dias = [{ id: 0, dias: ['P', 'P', 'P'] }, { id: 1, dias: ['P', 'P', 'P'] }], x = C1(dias), y = C1(dias); x[0].dias[0] = 'F'; y[0].dias[2] = 'X'; y[1].dias[1] = 'X';
  check('dias da escala: folga daqui e falta do outro, na mesma pessoa', J(M(dias, x, y)) === J([{ id: 0, dias: ['F', 'P', 'X'] }, { id: 1, dias: ['P', 'X', 'P'] }]));
  check('ordem das chaves do banco não conta como mudança', M({ o: { a: 1, b: 2 } }, { o: { b: 2, a: 1 } }, { o: { a: 9, b: 2 } }).o.a === 9);
  check('carnes: campo vazio na tela e ausente no banco é a mesma coisa', M({}, { q: '' }, { q: '12' }, true).q === '12');

  const muda = o => w.gnAllDataMudar({ url: 'x', key: 'k', loja: 'BANGU', mudar: ad => ({ ...ad, meu: 1 }), ...o });
  banco = { linha: { all_data: { nota: 1 }, rev: 3 } }; chamadas = [];
  banco.aoLer = () => { banco.linha.all_data = { nota: 2 }; banco.linha.rev++; };
  await muda(); check('o outro gravou no meio: relê, refaz e ficam os dois', J(banco.linha.all_data) === J({ nota: 2, meu: 1 }) && chamadas.join() === 'GET,PATCH,GET,PATCH', [banco.linha, chamadas]);
  banco = { linha: { all_data: { nota: 1 } } }; chamadas = []; await muda(); check('linha sem rev: grava como antes', banco.linha.all_data.meu === 1 && chamadas.join() === 'GET,PATCH');
  banco = { linha: null }; chamadas = []; check('sem linha e sem "criar": não grava', await muda() === null && !banco.linha);
  await muda({ criar: true }); check('sem linha e com "criar": cria', banco.linha.all_data.meu === 1 && banco.linha.loja === 'BANGU');
  banco = { linha: { all_data: {}, rev: 1 } }; chamadas = []; check('mudar devolve null: não grava', await muda({ mudar: () => null }) === null && chamadas.join() === 'GET');
  let e1 = 0; banco = { cai: true, linha: {} }; try { await muda(); } catch (e) { e1 = 1; } check('sem rede: avisa com erro, não finge que gravou', e1 === 1);
  let e2 = 0; banco = { linha: { all_data: {}, rev: 1 }, sempre: true, aoLer: () => { banco.linha.rev++; } }; try { await muda(); } catch (e) { e2 = 1; } check('outro gravando sem parar: desiste com erro, sem gravar por cima', e2 === 1 && !banco.linha.all_data.meu);
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
