// Caixa — a informação abre POR CIMA, com voltar (gn-folha.js + gn-caixa-folha.js).
// Pedido do Tiago (26/12/2026), igual aos outros apps. Cobra, no celular:
//  - Entradas, Saídas, Resumo do Dia e cada parte do Guia abrem por cima com o MESMO conteúdo de quando
//    abriam no lugar ('antigo'); ‹ ›, ✕, fora, Esc e o voltar; o número no título da lista fica;
//  - dinheiro: lançar um recebimento com a folha ligada manda ao banco o mesmo que com ela desligada, e o
//    voltar numa janela não grava nada; a folha aberta acompanha o caixa que muda por baixo;
//  - resumo com aviso ⚠️ do RH continua aberto no lugar; o que é de preencher não muda;
//  - as janelas e o "Mais" fecham com o voltar; do conferir volta para o lançar;
//  - computador e gn_cx_folha = 'antigo' como antes. Valores inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_CAIXA || C.pub('gn-caixa.html'), FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 800))); c ? ok++ : falhou++; };
const lim = s => s.replace(/\s+/g, ' ').trim();
async function abrir(b, o) {
  const ctx = await b.newContext({ viewport: { width: o.w, height: o.h || 740 }, isMobile: !!o.toque, hasTouch: !!o.toque, timezoneId: 'America/Sao_Paulo' }), envios = [];
  await C.fixarRelogio(ctx, '2026-12-19T21:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => { const q = r.request(); if (q.method() !== 'GET' && !/rpc\//.test(q.url())) { let c = q.postData(); try { c = JSON.parse(c); } catch (e) {} envios.push([q.method(), q.url().replace(/.*v1\//, '').replace(/[0-9a-f-]{36}/g, 'ID'), c]); if (q.method() === 'POST') return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify([].concat(c)) }); return r.fulfill({ status: 204, body: '' }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
  await ctx.addInitScript(antigo => { try { localStorage.removeItem('gn_cx_menu'); if (antigo) localStorage.setItem('gn_cx_folha', 'antigo'); else localStorage.removeItem('gn_cx_folha'); } catch (e) {} }, !!o.antigo);
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message))); p.on('dialog', d => d.accept());
  await p.goto('about:blank'); await p.goto('file://' + ARQ);
  await p.waitForFunction(() => { try { return typeof fecharCaixa === 'function' && typeof _cxMenuIr === 'function' && !!window.gnCaixaFolha; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.evaluate(() => { S.user = { nome: 'Renata', cargo: 'gerente' }; S.loja = 'NORTE SHOPPING'; S.turnoSel = 'NOITE'; S.modoConsulta = false;
    S.fech = { id: 'fech-1', loja: 'NORTE SHOPPING', data: '2026-12-19', turno: 'NOITE', status: 'ABERTO', operador: 'Renata', suprimento_inicial: 700, repique: 0 };
    S.comprovantes = [{ id: 'c1', bandeira: 'Pix', valor: 2495.84 }, { id: 'c2', bandeira: 'Dinheiro', valor: 117.07 }]; S.saidas = [{ id: 's1', categoria: 'outros', nome: 'PASSAGEM', valor: 20, foto: 'https://x.invalid/f.jpg', paga_dinheiro: true }];
    S.supr = []; S.notas10 = []; S.cancel = []; S.transf = []; ['telaLogin', 'telaTurno', 'telaHome'].forEach(i => document.getElementById(i).classList.add('hidden')); document.getElementById('app').classList.remove('hidden'); renderTudo(); irPara('receb');
    const s = document.createElement('style'); s.textContent = '[id^="gn-"][id$="-bloqueio"],#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso{display:none!important}'; document.head.appendChild(s); });
  await p.waitForTimeout(150);
  const est = () => p.evaluate(() => { const f = document.getElementById('cx-folha'), on = !!f && f.classList.contains('on'), g = on && f.querySelector('.gav'), fl = on && f.querySelector('.fl').getBoundingClientRect(), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '', pn = document.querySelector('#app .pane:not(.hidden)');
    const no = y => { const x = document.elementFromPoint(innerWidth / 2, y); return !!x && f.contains(x); };
    return { on, tit: on ? t(f.querySelector('.tit b')) : '', sub: on ? t(f.querySelector('.tit small')) : '', corpo: on ? t(g.querySelector('.rf-det')) : '', filhos: on ? g.children.length : 0, lugares: document.querySelectorAll('.rf-lugar').length,
      cabe: !on || (fl.left >= -1 && fl.right <= innerWidth + 1 && fl.top >= 0 && fl.bottom <= innerHeight + 1 && g.scrollWidth <= g.clientWidth + 1), frente: on && no(fl.top + 30) && no(innerHeight - 8),
      setas: on ? [...f.querySelectorAll('.cab button')].map(x => x.disabled ? 'off' : 'on').join() : '', lista: [...pn.querySelectorAll('[data-rf]')].map(x => x.dataset.k + ' ' + t(x.querySelector('.cxm-v'))).join('|'),
      abertos: [...pn.querySelectorAll('[data-rf] .rf-det')].filter(x => x.offsetHeight && x.parentNode.open !== false).length, y: Math.round(scrollY), dobrado: (i => i.length - new Set(i).size)([...document.querySelectorAll('[id]')].map(x => x.id)) }; });
  const fechou = () => p.waitForFunction(() => { const f = document.getElementById('cx-folha'); return !f || !f.classList.contains('on'); }, null, { timeout: 3000 }).then(() => p.waitForTimeout(100)).then(() => true, () => false);
  const aba = async k => { await p.evaluate(k => _cxMenuIr(k), k); await p.waitForTimeout(150); };
  return { ctx, p, erros, est, fechou, aba, envios };
}
const voltar = async p => { await p.goBack().catch(() => {}); await p.waitForTimeout(120); };
const CAB = k => `[data-rf][data-k="${k}"]:not(.rf-lugar) > :is(.rf-cab,summary)`;
const tocar = async (p, k) => { await p.locator(CAB(k)).evaluate(x => x.scrollIntoView({ block: 'center' })); await p.tap(CAB(k)); await p.waitForTimeout(100); };
const CASOS = [['fechar', 'Entradas', 'off,on,on', 'Saídas'], ['fechar', 'Saídas', 'on,on,on', 'Resumo do Dia'], ['guia', null, 'off,on,on', null]];
const visivel = (p, i) => p.evaluate(i => !!document.getElementById(i).offsetHeight, i);
// Lança R$ 33,40 no Pix pelos botões de sempre e devolve o que foi ao banco.
async function lancar({ p, aba, envios }) { await aba('receb'); envios.length = 0; await p.evaluate(() => abrirModal('Pix')); await p.fill('#modalVal', '33,40'); await p.locator('#paneLancar .btn-ok').click(); await p.waitForTimeout(700); return JSON.stringify(envios).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'ID'); }

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {}); const ref = {};
  let a = await abrir(b, { w: 412, toque: true, antigo: true });
  for (const c of CASOS) { await a.aba(c[0]); if (!c[1]) c[1] = await a.p.evaluate(() => document.querySelector('#pane-guia [data-rf]').dataset.k); await tocar(a.p, c[1]); const e = await a.est(); check(`'antigo': ${c[1]} abre no lugar`, !e.on && e.abertos === 1, e);
    ref[c[1]] = lim(await a.p.locator(`[data-rf][data-k="${c[1]}"] > .rf-det`).innerText()); await tocar(a.p, c[1]); check(`'antigo': ${c[1]} fecha no lugar`, (await a.est()).abertos === 0); }
  const gravou = await lancar(a); check("'antigo': lançar grava um comprovante de 33,40", /gn_caixa_comprovante/.test(gravou) && /33\.4/.test(gravou), gravou); await a.ctx.close();
  a = await abrir(b, { w: 1200, h: 900 }); await a.p.evaluate(() => irPara('fechar')); check('computador: os três resumos à vista, sem folha', await visivel(a.p, 'resEntradas') && await visivel(a.p, 'resSaidas') && await visivel(a.p, 'resResumo') && !(await a.est()).on);
  await a.p.evaluate(() => irPara('guia')); await a.p.locator('#pane-guia summary').first().click(); { const e = await a.est(); check('computador: Guia abre no lugar', !e.on && e.abertos === 1, e); } await a.ctx.close();

  const largura = async w => {
    const a = await abrir(b, { w, toque: true }), { p, est, fechou, aba, envios } = a, L = w + ' px: '; let e;
    for (const [ab, k, setas, prox] of CASOS) {
      await aba(ab); await p.locator(CAB(k)).evaluate(x => x.scrollIntoView({ block: 'center' })); const antes = await est();
      await tocar(p, k); e = await est(); const g = ab === 'guia';
      check(L + k + ': por cima, título e conteúdo', e.on && e.cabe && e.frente && e.filhos === 1 && !e.dobrado && (g ? /^[^\d]/.test(e.tit) && e.sub === 'Guia do app' : e.tit === k && e.sub === '19/12 · NOITE') && e.corpo === ref[k] && e.corpo.length > 10 && e.setas === setas, [e, ref[k]]);
      check(L + k + ': atrás, a lista igual, com os números, e fechada', e.lista === antes.lista && (g || /R\$ 2\.612,91/.test(e.lista)) && !e.abertos && e.lugares === 1, [antes, e]);
      if (FOTOS) await p.screenshot({ path: `${FOTOS}/cx_${ab}_${k.slice(0, 3)}_${w}.png` });
      await p.tap('#cx-folha [data-rhf="1"]'); await p.waitForTimeout(60); e = await est(); check(L + k + ': › vai para o vizinho', (prox ? e.tit === prox : !!e.tit) && e.filhos === 1 && !e.abertos && !e.dobrado, e);
      await voltar(p); check(L + k + ': voltar fecha, no mesmo ponto', await fechou() && (e = await est()).lista === antes.lista && !e.abertos && !e.lugares && Math.abs(e.y - antes.y) < 2 && /gn-caixa/.test(p.url()), [e, antes]);
    }
    await aba('fechar');
    for (const [n, f] of [['toque fora', () => p.touchscreen.tap(w / 2, 15)], ['Esc', () => p.keyboard.press('Escape')], ['✕', () => p.tap('#cx-folha [data-rhf="x"]')]]) { await tocar(p, 'Saídas'); const on = (await est()).on; await f(); check(L + n + ' fecha', on && await fechou()); }
    // O caixa mudou por baixo (outro aparelho lançou): a folha aberta mostra o número novo.
    await tocar(p, 'Entradas'); await p.evaluate(() => { S.comprovantes.push({ id: 'c9', bandeira: 'Pix', valor: 100 }); renderTudo(); renderFechar(); }); await p.waitForTimeout(80); e = await est(); check(L + 'chegou lançamento novo: a folha mostra o total certo', e.on && /2\.712,91/.test(e.corpo) && e.filhos === 1 && !e.dobrado, e);
    await voltar(p); await fechou(); check(L + 'e a lista também', /2\.712,91/.test((await est()).lista), (await est()).lista); await p.evaluate(() => { S.comprovantes = S.comprovantes.filter(c => c.id !== 'c9'); renderTudo(); renderFechar(); });
    // Aviso do RH continua no lugar.
    await p.evaluate(() => { document.getElementById('resSaidas').insertAdjacentHTML('beforeend', '<div>⚠️ diferença</div>'); _cxMenuAtualizar(); }); await p.waitForTimeout(80);
    const av = await visivel(p, 'resSaidas'); await tocar(p, 'Saídas'); check(L + 'resumo com ⚠️ fica aberto no lugar', av && !(await est()).on && await visivel(p, 'resSaidas'), av); await p.evaluate(() => renderFechar());
    // Dinheiro: o mesmo envio.
    const g2 = await lancar(a); check(L + 'lançar grava o mesmo que com a folha desligada', g2 === gravou, [g2, gravou]);
    // Janelas.
    envios.length = 0; const nivel = () => p.evaluate(() => ['modalBand', 'paneConferir', 'modalReabrirAuth', 'modalExcluirAuth', 'modalResolverDiverg', 'modalHistoricoMes', 'cxm-veu'].filter(i => document.getElementById(i).offsetHeight).join());
    await p.evaluate(() => abrirModal('Pix')); await p.fill('#modalVal', '55'); await p.evaluate(() => abrirConferir()); await p.waitForTimeout(80); const n1 = await nivel(); await voltar(p); const n2 = await nivel(); await voltar(p); check(L + 'bandeira: do conferir volta para o lançar, depois fecha', n1 === 'modalBand,paneConferir' && n2 === 'modalBand' && await nivel() === '', [n1, n2]);
    await p.evaluate(() => { abrirModal('Pix'); abrirConferir(); }); await p.waitForTimeout(80); await p.locator('#paneConferir .btn-ok').click(); await p.waitForTimeout(250); check(L + 'Pronto, de dentro do conferir, fecha as duas', await nivel() === '');
    for (const [n, i, f] of [['reabrir', 'modalReabrirAuth', () => abrirModalReabrir()], ['divergência', 'modalResolverDiverg', () => { S.confAtual = { itens: {}, tem_divergencia: true }; abrirModalResolverDiverg(); S.confAtual = null; }], ['histórico do mês', 'modalHistoricoMes', () => abrirHistoricoMes()], ['Mais', 'cxm-veu', () => _cxMenuIr('mais')]]) { await p.evaluate(f); await p.waitForTimeout(100); const x = await nivel(); await voltar(p); check(L + n + ': voltar fecha, não o app', x === i && await nivel() === '' && /gn-caixa/.test(p.url()), x); }
    check(L + 'o voltar não gravou nada', !envios.length, envios);
    await aba('fechar'); await tocar(p, 'Entradas'); await p.evaluate(() => irPara('receb')); await p.waitForTimeout(100); e = await est(); check(L + 'mudou de aba: a folha fecha', !e.on && !e.lugares, e);
    await aba('fechar'); await tocar(p, 'Entradas'); e = await est(); check(L + 'e o bloco volta inteiro para a aba Fechar', e.on && e.corpo.length > 10 && /Entradas.*Saídas.*Resumo do Dia/.test(e.lista) && !e.dobrado, e); await voltar(p); await fechou();
    await p.waitForTimeout(900); check(L + 'sem erro', !a.erros.length, a.erros); await voltar(p); check(L + 'nada sobra no histórico: mais um voltar sai', p.url() === 'about:blank', p.url()); await a.ctx.close();
  };
  await Promise.all([largura(320), largura(412)]); await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
