// Carne nos pratos cancelados ou refeitos, dentro do acompanhamento (29/12/2026, gn-carne-cancelada.js).
const C = require('../_env'); const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || C.pub('gn-home.html');
let ok = 0, falhou = 0; const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' }); await C.fixarRelogio(ctx, '2027-01-07T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.goto('file://' + HOME); await p.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnAcomp; } catch (e) { return false; } }, null, { timeout: 25000 });
  if (!(await p.evaluate(() => !!window.gnCarneCancelada))) { check('o módulo existe', false); await b.close(); process.exit(1); }
  await p.evaluate(() => {
    const cs = { inicial: 100, ter: 80, qua: 70 }, v = (d, q) => ({ loja: 'BANGU', data: d, totais: {}, itens: { p2: { q } } });
    window.__B = { 'acomp:carnes': [{ loja: 'Bangu', semana_inicio: '2027-01-04', carnes: { carne_sol: cs } }], 'acomp:vendidos': [v('2027-01-04', 40), v('2027-01-05', 20), v('2027-01-06', 0)],
      carneCancelada: [{ loja: 'BANGU', data: '2027-01-04', gn_caixa_cancelamento: [{ itens: [{ id: 'p2', nome: 'Baião P2', q: 2 }], ficou_pronto: true, motivo: 'Cliente <b>saiu' }, { itens: [{ id: 'p2', nome: 'Baião P2', q: 1 }], ficou_pronto: false, motivo: 'Em falta' }, { itens: null, motivo: 'antigo' }], gn_caixa_refeito: [] },
        { loja: 'BANGU', data: '2027-01-05', gn_caixa_cancelamento: [{ itens: [{ id: 'p2', nome: 'Baião P2', q: 1 }], ficou_pronto: null }, { itens: [{ id: 'suco', nome: 'Suco', q: 9 }, { id: 'sumiu', nome: 'X', q: 1 }], ficou_pronto: true }], gn_caixa_refeito: [{ itens: [{ id: 'p2', nome: 'Baião P2', q: 1 }], motivo: 'Caiu ou queimou' }] }] };
    window.gnFetchJson = async (u, h, n, fb) => { if (n === 'carneCancelada') window.__url = u; return n in window.__B ? JSON.parse(JSON.stringify(window.__B[n])) : fb === undefined ? [] : fb; };
    // Uma ficha só: 0,4 kg de carne de sol por prato (sem ficha técnica, usa a gramatura do cadastro).
    gnCarnesDiario.baseFichas = async () => ({ cad: [{ id: 'p2', grupo: 'prato', nome: 'Baião P2', ativo: true, gramas: { carne_sol: 400 } }, { id: 'suco', grupo: 'bebida', nome: 'Suco', ativo: true }], fd: { fichas: { 1: {} }, vinc: {}, cat: {} } });
    document.body.innerHTML = '<div id="zz" style="padding:8px"></div>';
  });
  const ver = async (lojas, sel) => { await p.evaluate(async ([l]) => { const e = document.createElement('div'); e.id = 'zz'; document.getElementById('zz').replaceWith(e); await gnAcomp.render(e, { lojas: l }); }, [lojas]); if (sel) await p.locator('#zz .acomp-cel').first().click(); return p.innerText('#zz'); };
  let t = await ver(['BANGU'], true);
  check('lê só a loja aberta', /loja=eq\.BANGU/.test(await p.evaluate(() => window.__url)));
  const cel = await p.locator('#zz .acomp-canc-dia').allInnerTexts();
  check('coluna Cancelado: 0,80 na terça (cancelados de segunda) e 0,40 na quarta (refeito de terça)', cel[0] === '0,80' && cel[1] === '0,40' && cel.slice(2).every(x => x === '—'), cel);
  check('diz quanto da falta isso explica e quanto falta explicar', /cancelados ou refeitos: 1,20 kg/.test(t) && /sem explicação: 4,80 kg/.test(t), t.slice(700, 1500));
  check('prato sem resposta aparece à parte, fora da perda', /Mais 0,40 kg em pratos sem dizer/.test(t));
  const antes = await p.evaluate(async () => { const x = await gnAcomp.carregar({ lojas: ['BANGU'] }); const cc = window.gnCarneCancelada; window.gnCarneCancelada = null; const y = await gnAcomp.carregar({ lojas: ['BANGU'] }); window.gnCarneCancelada = cc; const f = r => JSON.stringify(r.porLoja.BANGU.carnes); return f(x) === f(y); });
  check('a diferença do controle não muda por causa dos cancelados', antes);
  const l = await p.locator('#zz .cancel-li').allInnerTexts();
  check('lista prato a prato com a situação; suco e prato fora do cadastro não entram', l.length === 4 && /ficou pronto/.test(l[0]) && /não foi feito/.test(l[1]) && /não disse/.test(l[2]) && /voltou ou foi refeito/.test(l[3]), l);
  check('texto da loja não vira código', /Cliente <b>saiu/.test(l[0]));
  check('avisa cancelamento lançado sem o prato', /1 cancelamento foi lançado sem dizer o prato/.test(t));
  check('o bloco cabe em 390 px', await p.evaluate(() => { const e = document.querySelector('.acomp-cancelados'); return e.scrollWidth <= e.clientWidth + 1; }));
  if (process.env.PRINT) await p.locator('#zz').screenshot({ path: process.env.PRINT });
  const z = await p.evaluate(() => { let u = ''; window.open = x => { u = x; }; document.querySelector('.cancel-wpp').click(); return decodeURIComponent(u); });
  check('WhatsApp traz o total e os pratos', /Carne de sol \*1,20 kg\*/.test(z) && /2 × Baião P2: 0,80 kg de carne de sol \(ficou pronto\)/.test(z), z);
  check('PDF usa o relatório de sempre', await p.evaluate(() => { let o; window.gnRelatorioPDF = x => { o = x; }; document.querySelector('.cancel-pdf').click(); return /Bangu/.test(o.titulo) && /1,20 kg/.test(o.texto); }));
  t = await ver(null); check('rede: uma linha por loja, com Bangu e sem Maglia', /Bangu/.test(await p.innerText('#zz .cancel-tab')) && !/Maglia/i.test(await p.innerText('#zz .acomp-cancelados')));
  await p.evaluate(() => { window.__B.carneCancelada = null; }); t = await ver(['BANGU'], true);
  check('sem leitura: avisa e o resto do controle continua', /Não deu para ler os cancelamentos/.test(t) && /Saldo da semana/.test(t) && !(await p.locator('#zz .acomp-canc-dia').count()));
  await p.evaluate(() => { window.__B.carneCancelada = []; }); t = await ver(['BANGU']); check('semana sem nada: diz que não teve', /Nenhum prato com essas carnes/.test(t));
  check('sem erro de JavaScript', !erros.length, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})();
