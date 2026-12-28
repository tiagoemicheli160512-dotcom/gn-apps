// Caixa — "dois dias num caixa só" pelo Painel (18/12/2026, Boulevard 16+17/12):
//  · o mestre libera, em Painel › Trocar loja › 📎 Caixa: dois dias num caixa só, o dia que
//    ficou sem caixa apontando o caixa que absorveu o movimento (rpc
//    gn_caixa_dias_juntos_definir, nome + senha mestra); remove do mesmo jeito;
//  · a tela confere antes: caixa que absorveu fechado, dia sem caixa fechado, e o total
//    contra a média dos dias anteriores (bate com dois dias ou não);
//  · o app Caixa destrava o dia liberado (_diaCaixaPendente lê caixa_dias_juntos).
// Contraprova: ARQ_HOME=public/_base_home.html (origin/main) falha — o botão é novo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME ? require('path').resolve(process.env.ARQ_HOME) : CAMINHOS.pub('gn-home.html');
const CAIXA = CAMINHOS.pub('gn-caixa.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

// Boulevard: todo dia de 01/09 a 16/12 com caixa FECHADO; 17/12 sem caixa (foi junto no 16).
function addDias(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const fech = [];
for (let d = '2026-09-01'; d <= '2026-12-16'; d = addDias(d, 1)) fech.push({ id: 'f-' + d, loja: 'BOULEVARD', data: d, turno: 'NOITE', operador: 'x', status: 'FECHADO' });
const valorDe = id => id === 'f-2026-12-16' ? 23573.01 : 10000; // média 10 mil, o 16 com ~2,4×

function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_caixa_fechamento\?/.test(u)) {
      const de = (u.match(/data=gte\.([\d-]+)/) || [])[1] || '0', ate = (u.match(/data=lte\.([\d-]+)/) || [])[1] || '9', eq = (u.match(/data=eq\.([\d-]+)/) || [])[1];
      return json(cen.fech.filter(f => /loja=eq\./.test(u) && (eq ? f.data === eq : (f.data >= de && f.data <= ate))));
    }
    if (/gn_caixa_comprovante\?/.test(u)) {
      const ids = ((u.match(/fechamento_id=in\.\(([^)]*)\)/) || [])[1] || '').split(',').filter(Boolean);
      return json(ids.map(id => ({ fechamento_id: id, valor: valorDe(id) })));
    }
    if (/gn_lojas\?/.test(u) && /[=,]juntos:all_data/.test(u)) return json([{ loja: 'BOULEVARD', juntos: cen.juntos }]);
    if (/gn_lojas\?loja=eq\.BOULEVARD/.test(u)) return json([{ all_data: { caixa_dias_juntos: cen.juntos } }]);
    if (/rpc\/gn_caixa_dias_juntos_definir/.test(u)) {
      const b = JSON.parse(req.postData() || '{}'); cen.defs.push(b);
      if (b.p_senha !== 'certa') return json({ message: 'Nome ou senha inválidos, ou sem permissão (só mestre).' }, 400);
      if (b.p_remover) delete cen.juntos[b.p_dia];
      else cen.juntos[b.p_dia] = { com: b.p_com, por: 'Tiago', motivo: b.p_motivo, em: '2026-12-18T12:00:00Z' };
      return json(cen.juntos);
    }
    return json([]);
  });
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const cen = { fech, juntos: {}, defs: [] };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-18T10:00:00');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await rotas(ctx, cen);

  // ── App Caixa ANTES: 17/12 trava ──────────────────────────────────────────────
  const cx = await ctx.newPage();
  const errosCx = []; cx.on('pageerror', e => errosCx.push(String(e.message || e)));
  await cx.goto('file://' + CAIXA);
  await cx.waitForFunction(() => typeof _diaCaixaPendente === 'function', null, { timeout: 30000 });
  const pend = () => cx.evaluate(async () => { S.loja = 'BOULEVARD'; const p = await _diaCaixaPendente(); return p ? p.data : null; });
  check('Caixa, sem exceção: 17/12 da Boulevard fica pendente', (await pend()) === '2026-12-17');

  // ── Painel ────────────────────────────────────────────────────────────────────
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  await page.goto('file://' + HOME);
  await page.waitForFunction(() => typeof renderLojaPickerGrid === 'function' && !!window.GN_LOJAS, null, { timeout: 30000 });
  if (!(await page.evaluate(() => typeof abrirCaixaDiasJuntos === 'function'))) {
    console.log('FALHOU: o botão "📎 Caixa: dois dias num caixa só" não existe neste arquivo (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  const btns = await page.evaluate(() => {
    session = { id: 2, nome: 'Ana', cargo: 'supervisor', loja: 'GERAL', permissoes: {} }; masterLoja = null; renderLojaPickerGrid();
    const sup = !!document.querySelector('#picker-grid .pick-cx-juntos-btn');
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: {} }; masterLoja = 'BOULEVARD'; renderLojaPickerGrid();
    return { sup, mestre: !!document.querySelector('#picker-grid .pick-cx-juntos-btn') };
  });
  check('mestre vê o botão no Trocar loja; supervisor não', btns.mestre && !btns.sup, btns);

  await page.evaluate(() => abrirCaixaDiasJuntos());
  const sel = s => '#cx-juntos-content ' + s;
  await page.waitForFunction(() => document.querySelector('#cx-juntos-content .cxj-aviso'), null, { timeout: 8000 }).catch(() => {});
  const t1 = await page.evaluate(() => {
    const el = document.getElementById('cx-juntos-content');
    return { aberto: document.getElementById('cx-juntos-overlay').classList.contains('open'), loja: el.querySelector('.cxj-loja').value,
      dia: el.querySelector('.cxj-dia').value, com: el.querySelector('.cxj-com').value, max: el.querySelector('.cxj-dia').max,
      maglia: !!el.querySelector('.cxj-loja option[value="MAGLIA"]'),
      avisos: [...el.querySelectorAll('.cxj-aviso')].map(a => a.className + '|' + a.innerText), bloq: el.querySelector('.cxj-marcar').disabled };
  });
  check('abre na loja olhada (Boulevard), dia = ontem 17/12, caixa = 16/12, sem dia futuro, Maglia fora',
    t1.aberto && t1.loja === 'BOULEVARD' && t1.dia === '2026-12-17' && t1.com === '2026-12-16' && t1.max === '2026-12-17' && !t1.maglia, t1);
  check('confere: o 16/12 tem R$ 23.573,01, 2,4× a média — "bate com dois dias", botão liberado',
    t1.avisos.length === 1 && /cxj-ok/.test(t1.avisos[0]) && /23\.573,01/.test(t1.avisos[0]) && /2,4×/.test(t1.avisos[0]) && !t1.bloq, t1);

  // Dia que já tem caixa fechado: bloqueia na tela.
  await page.fill(sel('.cxj-dia'), '2026-12-15'); await page.dispatchEvent(sel('.cxj-dia'), 'change');
  await page.waitForFunction(() => /já tem caixa fechado/.test((document.querySelector('#cx-juntos-content .cxj-conf') || {}).innerText || ''), null, { timeout: 5000 }).catch(() => {});
  const t2 = await page.evaluate(() => ({ conf: document.querySelector('#cx-juntos-content .cxj-conf').innerText, com: document.querySelector('#cx-juntos-content .cxj-com').value, bloq: document.querySelector('#cx-juntos-content .cxj-marcar').disabled }));
  check('dia que já tem caixa fechado (15/12): avisa e trava o botão; o caixa sugerido vira o dia anterior', /já tem caixa fechado/.test(t2.conf) && t2.bloq && t2.com === '2026-12-14', t2);

  // Caixa que absorveu sem caixa: bloqueia.
  await page.fill(sel('.cxj-dia'), '2026-12-17'); await page.dispatchEvent(sel('.cxj-dia'), 'change');
  await page.fill(sel('.cxj-com'), '2026-12-18'); await page.dispatchEvent(sel('.cxj-com'), 'change');
  await page.waitForFunction(() => /não está fechado/.test((document.querySelector('#cx-juntos-content .cxj-conf') || {}).innerText || ''), null, { timeout: 5000 }).catch(() => {});
  const t3 = await page.evaluate(() => ({ conf: document.querySelector('#cx-juntos-content .cxj-conf').innerText, bloq: document.querySelector('#cx-juntos-content .cxj-marcar').disabled }));
  check('caixa que absorveu sem fechar (18/12): avisa e trava o botão', /não está fechado/.test(t3.conf) && t3.bloq, t3);

  await page.fill(sel('.cxj-com'), '2026-12-16'); await page.dispatchEvent(sel('.cxj-com'), 'change');
  await page.waitForFunction(() => document.querySelector('#cx-juntos-content .cxj-ok'), null, { timeout: 5000 }).catch(() => {});

  // Motivo, senha errada, senha certa.
  await page.click(sel('.cxj-marcar'));
  const e1 = await page.textContent(sel('.cxj-erro'));
  await page.fill(sel('.cxj-motivo'), 'Erro no fechamento do período no sistema');
  await page.fill(sel('.cxj-nome'), 'Tiago'); await page.fill(sel('.cxj-senha'), 'errada');
  await page.click(sel('.cxj-marcar'));
  await page.waitForFunction(() => /só mestre/.test(document.querySelector('#cx-juntos-content .cxj-erro').textContent), null, { timeout: 5000 }).catch(() => {});
  const e2 = await page.textContent(sel('.cxj-erro'));
  check('sem motivo não envia; senha errada mostra o erro do banco', /motivo/.test(e1) && /só mestre/.test(e2) && cen.defs.length === 1, { e1, e2, n: cen.defs.length });

  await page.fill(sel('.cxj-senha'), 'certa');
  await page.click(sel('.cxj-marcar'));
  await page.waitForFunction(() => document.querySelectorAll('#cx-juntos-content .cxj-item').length === 1, null, { timeout: 5000 }).catch(() => {});
  const d = cen.defs[cen.defs.length - 1] || {};
  check('senha certa: grava loja do caixa (userKey) + linha do gn_lojas (comKey), dia, caixa e motivo',
    d.p_loja === 'BOULEVARD' && d.p_com_key === 'BOULEVARD' && d.p_dia === '2026-12-17' && d.p_com === '2026-12-16' && d.p_motivo === 'Erro no fechamento do período no sistema' && !d.p_remover && d.p_nome === 'Tiago', d);
  const t4 = await page.evaluate(() => ({ ok: document.querySelector('#cx-juntos-content .cxj-erro').innerText, lista: [...document.querySelectorAll('#cx-juntos-content .cxj-item')].map(x => x.innerText.replace(/\s+/g, ' ')) }));
  check('…confirma na tela e a lista "Já liberados" mostra Boulevard 17/12 no caixa de 16/12',
    /17\/12\/2026 liberado/.test(t4.ok) && t4.lista.length === 1 && /Boulevard/.test(t4.lista[0]) && /17\/12\/2026 no caixa de 16\/12\/2026/.test(t4.lista[0]), t4);

  check('App Caixa: com a exceção, a Boulevard não tem dia pendente', (await pend()) === null);

  // Remover
  await page.fill(sel('.cxj-nome'), 'Tiago'); await page.fill(sel('.cxj-senha'), 'certa');
  await page.evaluate(() => document.querySelector('#cx-juntos-content .cxj-item .cxj-remover').click());
  await page.waitForFunction(() => /Removido/.test(document.querySelector('#cx-juntos-content .cxj-erro').textContent), null, { timeout: 5000 }).catch(() => {});
  const dRem = cen.defs[cen.defs.length - 1] || {};
  check('Remover: manda loja, dia e p_remover; a lista esvazia',
    dRem.p_remover === true && dRem.p_dia === '2026-12-17' && dRem.p_loja === 'BOULEVARD' && (await page.$$(sel('.cxj-item'))).length === 0, dRem);
  check('…e o 17/12 volta a travar o Caixa', (await pend()) === '2026-12-17');

  // Loja com espaço/acento: o caixa grava 'SÃO GONÇALO', o gn_lojas é 'SAO_GONCALO'.
  await page.selectOption(sel('.cxj-loja'), 'SÃO GONÇALO');
  await page.waitForFunction(() => document.querySelector('#cx-juntos-content .cxj-ok'), null, { timeout: 5000 }).catch(() => {});
  await page.fill(sel('.cxj-motivo'), 'Dois dias num caixa'); await page.fill(sel('.cxj-nome'), 'Tiago'); await page.fill(sel('.cxj-senha'), 'certa');
  await page.click(sel('.cxj-marcar'));
  await page.waitForTimeout(500);
  const dSG = cen.defs[cen.defs.length - 1] || {};
  check('São Gonçalo: manda a chave do caixa com acento e a do gn_lojas (SAO_GONCALO)', dSG.p_loja === 'SÃO GONÇALO' && dSG.p_com_key === 'SAO_GONCALO' && !dSG.p_remover, dSG);

  // Conta pura: caixa que não parece ter dois dias.
  const at = await page.evaluate(() => _cxjAvaliar({ dia: '2026-12-17', com: '2026-12-16', totCom: 11000, media: 10000, comFechado: true }));
  check('total perto da média (1,1×): aviso de atenção, não bloqueia', at.length === 1 && at[0].nivel === 'atencao' && /1,1×/.test(at[0].txt), at);

  check('nenhum erro de JavaScript (Painel e Caixa)', erros.length === 0 && errosCx.length === 0, { erros, errosCx });
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
