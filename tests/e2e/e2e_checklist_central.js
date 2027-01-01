// Check-list no COMPUTADOR — central com avisos (layout 2027, gn-checklist-central.js).
// Pedido do Tiago (31/12/2026): "Montar o Check-list" no mesmo layout do Painel e da Home da loja.
// Cobra:
//  - coluna com Home, Hoje, Rotina, Operação, Equipe, Buscar e Antigo; abas da parte no topo; todas as
//    19 abas de antes continuam alcançáveis e abrem a mesma tela;
//  - item da vez: Feito, Problema, Não conforme, Pular e "Não tem reservas hoje" gravam o MESMO
//    estado que o toque na lista; a tecla Enter não marca nada (o Tiago mandou tirar, 31/12/2026);
//  - a trava da validade continua barrando o Feito; a trava de pendência continua barrando a troca de aba;
//  - permissão por aba (checklist_abas) e Maglia escondem o que a barra antiga escondia;
//  - direita: "O que falta hoje" é o mesmo elemento, volta ao lugar no Antigo, ao estreitar e ao imprimir;
//  - tema escuro sem gravar escolha; escolha do aparelho vence; nada ilegível no escuro;
//  - "Antigo" volta à barra de sempre e "Layout 2027" traz a central; abaixo de 1100 px e no celular, igual a antes.
// Contraprova: com o arquivo do origin/main (ARQ_CHK=public/_base_chk.html) falha na espera de _chkCentral.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };

async function abrir(browser, o) {
  o = Object.assign({ w: 1366, h: 650, loja: 'Caxias', central: true }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
  await ctx.addInitScript(o => { try {
    localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1');
    // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
    const ja = 'ja' + location.search; /* uma vez por endereço: ver e2e_chk_rotina.js */ if (!sessionStorage.getItem(ja)) { sessionStorage.setItem(ja, '1'); if (o.central) localStorage.removeItem('gn_cl_pc'); }
    if (o.menu) localStorage.removeItem('gn_cl_menu');
    if (o.tema) localStorage.setItem('gn_tema', o.tema);
    if (o.abas) localStorage.setItem('gn_session_v1', JSON.stringify({ ts: Date.now(), nome: 'Teste', cargo: 'gerente', permissoes: { checklist_abas: o.abas } }));
  } catch (e) {} }, o);
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/cdn.tailwindcss.com/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + CHK);
    try { await CAMINHOS.esperarApp(page, ['state', '_activeTab', '_pendenciasEssenciaisAtivas', 'VALIDADE_AREAS'], ['switchTab', 'initAllStates', '_chkMenuAtualizar']);
      await page.waitForFunction(() => !!window._chkCentral && !!window._chkMenu, null, { timeout: 8000 }); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: o Check-list não carregou (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.evaluate(loja => {
    try { hideLogin(); } catch (e) {}
    LOJA = loja; state.data = '2026-12-30';
    window.__salvou = 0; autoSave = () => { window.__salvou++; }; _debouncedSaveAll = () => {};
    document.querySelectorAll('body > div').forEach(d => { const cs = getComputedStyle(d); if (cs.position === 'fixed' && parseInt(cs.zIndex) >= 900 && d.id !== 'toast') d.style.display = 'none'; });
    _pendenciasEssenciaisAtivas = [];
    initAllStates(); restoreUI();
    try { aplicarPermissaoAbas(); } catch (e) {}
    try { aplicarRestricaoAbasMaglia(); } catch (e) {}
    if (_temAcessoAbaChecklist('dados')) switchTab('dados', document.querySelector('.tab-btn'));
    _chkMenuIr('hoje'); _chkMenuAtualizar(); scrollTo(0, 0);
  }, o.loja);
  await page.waitForTimeout(200);
  return { ctx, page, erros };
}
const ler = page => page.evaluate(() => {
  const vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const q = s => document.querySelector(s), t = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : '';
  const vez = q('.tab-content.active .cpc-vez');
  return {
    on: document.body.classList.contains('cpc-on'), aba: _activeTab, tit: t(q('#cpc-tit')),
    coluna: [...document.querySelectorAll('#cpc-col button')].filter(vis).map(b => b.dataset.cpc), parte: (q('#cpc-col button.on') || { dataset: {} }).dataset.cpc,
    abas: [...document.querySelectorAll('#cpc-abas button')].filter(vis).map(b => b.dataset.aba), abaOn: (q('#cpc-abas button.on') || { dataset: {} }).dataset.aba,
    lado: vis(q('#cpc-lado')), falta: vis(q('#falta-hoje-card')), faltaNoLado: !!q('#cpc-lado #falta-hoje-card'), setores: t(q('#cpc-setores')),
    barra: [...document.querySelectorAll('.sidebar-link[data-sidebar-tab]')].filter(vis).length,
    vez: vis(vez) ? t(vez.querySelector('h2')) : null, vezDe: t(vez && vez.querySelector('.de')),
    sobra: document.documentElement.scrollWidth - innerWidth, tema: document.documentElement.getAttribute('data-tema'), guardado: localStorage.getItem('gn_tema')
  };
});
const ir = (page, a) => page.evaluate(a => _chkMenu.ir(a), a);
const item = (page, f, s, i) => page.evaluate(([f, s, i]) => { const x = ((state[f] || {})[s] || {})[i] || {}; return { c: !!x.checked, nc: !!x.naoConforme, cb: !!(document.getElementById(`chk-${f}_${s}-${i}`) || {}).checked }; }, [f, s, i]);

// Contraste real de cada texto à vista contra o fundo atrás dele (mesmo critério de e2e_tema_escuro).
const MEDIDOR = () => {
  const num = c => ((c || '').match(/[\d.]+/g) || []).map(Number);
  const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }, lum = c => .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]);
  const mix = (a, b, al) => [0, 1, 2].map(i => a[i] * al + b[i] * (1 - al));
  const fundo = el => { const pilha = []; for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n); if (/gradient/.test(cs.backgroundImage)) return null;
      let v = cs.backgroundColor; const srgb = /color\(srgb/.test(v); v = num(v.replace('srgb', '')); if (srgb) v = v.map((x, i) => i < 3 ? x * 255 : x);
      if (v.length >= 3 && v[3] !== 0) { pilha.push(v); if (v.length < 4 || v[3] >= 1) break; } }
    let b = [20, 23, 28]; while (pilha.length) { const v = pilha.pop(); b = mix(v, b, v.length < 4 ? 1 : v[3]); } return b; };
  const ruins = [];
  document.querySelectorAll('.tab-content.active *,#cpc-lado *,#cpc-col *,#chk-header *').forEach(el => {
    if (!el.getClientRects().length || el.matches('option,:disabled,:disabled *')) return;
    const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(''); if (!/[\wÀ-ú]/.test(txt)) return;
    const b = fundo(el); if (!b) return; let c = num(getComputedStyle(el).color); if (c[3] === 0) return; c = mix(c, b, c.length < 4 ? 1 : c[3]);
    const a = lum(c), d = lum(b), r = (Math.max(a, d) + .05) / (Math.min(a, d) + .05); if (r < 3) ruins.push(r.toFixed(1) + ' ' + txt.slice(0, 30)); });
  return ruins;
};

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  let { ctx, page, erros } = await abrir(browser);

  // ── Hoje e a coluna ──
  let e = await ler(page);
  check('computador: a central liga sozinha', e.on);
  check('coluna: Home, Hoje, Rotina, Operação, Equipe, Buscar, Antigo', e.coluna.join() === 'home,hoje,rotina,operacao,equipe,buscar,antigo', e.coluna);
  check('a barra de 19 abas sai da tela', e.barra === 0, e.barra);
  check('abre em Hoje, com o título', e.parte === 'hoje' && e.tit === 'Hoje' && e.aba === 'dados', e);
  check('"O que falta hoje" fica à direita, o mesmo elemento', e.lado && e.falta && e.faltaNoLado, e);
  check('Hoje sem abas no topo', e.abas.length === 0, e.abas);
  check('Hoje: Equipe e Loja não aparecem no meio', await page.evaluate(() => !document.getElementById('dados-grupo-equipe').getClientRects().length && !document.getElementById('dados-grupo-loja').getClientRects().length));
  check('escuro sem gravar escolha nenhuma', e.tema === 'escuro' && e.guardado === null, e);

  // ── Toda aba de antes continua a um caminho ──
  const antes = await page.evaluate(() => [...document.querySelectorAll('.sidebar-link[data-sidebar-tab]')].map(b => b.dataset.sidebarTab));
  const vistas = new Set(['dados']);
  for (const p of ['rotina', 'operacao', 'equipe']) {
    await page.click(`#cpc-col [data-cpc="${p}"]`); await page.waitForTimeout(60);
    for (const a of (await ler(page)).abas) {
      await page.click(`#cpc-abas [data-aba="${a}"]`); await page.waitForTimeout(80);
      const x = await ler(page), dado = a === 'equipe' || a === 'loja';
      const vis = await page.evaluate(a => !!document.getElementById(a).getClientRects().length, dado ? 'dados-grupo-' + a : 'tab-' + a);
      if (x.abaOn === a && vis && x.aba === (dado ? 'dados' : a) && x.sobra <= 0) vistas.add(a); else check('aba ' + a, false, x);
    }
  }
  check('as 19 abas de antes abrem pela central, sem passar da largura', antes.every(a => vistas.has(a)), { antes, vistas: [...vistas] });
  await ir(page, 'escala'); e = await ler(page);
  check('aba de tabela larga usa a tela toda, sem a direita', !e.lado, e);
  await page.click('#cpc-col [data-cpc="hoje"]'); await page.click('#cpc-col [data-cpc="equipe"]'); e = await ler(page);
  check('a parte reabre na última aba usada', e.abaOn === 'escala', e);
  await ir(page, 'equipe');
  check('Equipe › Equipe mostra só o grupo da equipe', await page.evaluate(() => !!document.getElementById('func-lista') && !document.querySelector('.dados-hoje').getClientRects().length && document.getElementById('dados-grupo-equipe').open));

  // ── Rotina: item da vez ──
  await page.click('#cpc-col [data-cpc="rotina"]'); await page.waitForTimeout(80); e = await ler(page);
  check('Rotina abre na fase que falta, com o primeiro item', e.aba === 'abertura' && e.vez === 'Relatório do Google Meu Negócio verificado' && /item 1 de 16/.test(e.vezDe), e);
  check('direita: quanto falta e os 4 setores', /^Faltam 16.*Sistema e Plataformas0\/9.*Delivery0\/2.*Pagamento \/ PDV0\/2.*Reservas0\/3/.test(e.setores), e.setores);
  check('a direita não repete as três listas na rotina', !e.falta, e);
  await page.click('#tab-abertura [data-vez="feito"]'); await page.waitForTimeout(80);
  let i0 = await item(page, 'abertura', 'sistema', 0); e = await ler(page);
  check('Feito marca o item (estado e caixinha) e passa ao próximo', i0.c && i0.cb && e.vez === 'Respostas no iFood conferidas e respondidas', { i0, e });
  check('grava e carimba a hora de começo, como na lista', await page.evaluate(() => window.__salvou > 0 && !!state.iniciadoEm.abertura));
  check('os números andam juntos (topo, direita, coluna)', await page.evaluate(() => /1\/16/.test(document.querySelector('#cpc-abas [data-aba="abertura"]').textContent) && /Faltam 15/.test(document.getElementById('cpc-setores').textContent) && document.querySelector('#cpc-col [data-cpc="rotina"] i').textContent === '15'));
  // "Tirar o Enter" (Tiago, 31/12/2026): a tecla não marca nada, nem logo depois do clique no Feito.
  const marcados = () => page.evaluate(() => Object.values(state.abertura.sistema).filter(v => v && v.checked).length);
  await page.keyboard.press('Enter'); await page.waitForTimeout(80);
  check('Enter logo depois do clique no Feito não marca nada', await marcados() === 1, await marcados());
  await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(500);
  await page.keyboard.press('Enter'); await page.waitForTimeout(80);
  check('Enter com o item da vez à vista não marca nada', await marcados() === 1, await marcados());
  check('o botão Feito não fala mais em Enter', await page.evaluate(() => document.querySelector('#tab-abertura [data-vez="feito"]').textContent.trim() === '✓ Feito'));
  await page.focus('#tab-abertura [data-vez="feito"]');
  for (let i = 0; i < 8; i++) await page.keyboard.down('Enter');   // tecla presa
  await page.keyboard.up('Enter'); await page.waitForTimeout(80);
  check('Enter preso com o foco no Feito marca só aquele item', await marcados() === 2 && (await item(page, 'abertura', 'sistema', 1)).c, await marcados());
  await page.focus('#obs-abertura'); await page.keyboard.press('Enter');
  check('Enter dentro de um campo não marca nada', await marcados() === 2);
  await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
  await page.click('#tab-abertura [data-vez="pular"]'); e = await ler(page);
  check('Pular mostra o próximo sem marcar', e.vez === 'Data do dia correta no sistema e PDV' && !(await item(page, 'abertura', 'sistema', 2)).c, e);
  await page.click('#tab-abertura [data-vez="nc"]'); await page.waitForTimeout(500);
  const nc = await page.evaluate(() => ({ foco: document.activeElement.id, aberto: document.getElementById('prob-abertura_sistema-3').classList.contains('open') }));
  check('Não conforme marca e abre a descrição do item, já no campo', (await item(page, 'abertura', 'sistema', 3)).nc && nc.aberto && nc.foco === 'probtxt-abertura_sistema-3', nc);
  await page.keyboard.type('PDV com data errada');
  check('o que se escreve fica no item', await page.evaluate(() => state.abertura.sistema[3].problema === 'PDV com data errada'));
  await page.evaluate(() => scrollTo(0, 0)); await page.click('#tab-abertura [data-vez="problema"]'); await page.waitForTimeout(400);
  check('Problema abre a descrição sem marcar o item', await page.evaluate(() => document.getElementById('prob-abertura_sistema-4').classList.contains('open') && !(state.abertura.sistema[4] || {}).checked));
  await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
  await page.click('label[for="chk-abertura_sistema-4"]'); await page.waitForTimeout(60); e = await ler(page);
  check('marcar na lista continua igual e o item da vez acompanha', (await item(page, 'abertura', 'sistema', 4)).c && e.vez === 'Lançamento de boletos do dia realizado', e);
  await page.click('label[for="chk-abertura_sistema-4"]'); await page.waitForTimeout(60);
  check('desmarcar na lista também', !(await item(page, 'abertura', 'sistema', 4)).c && (await ler(page)).vez === 'Período do dia anterior fechado no sistema');
  await page.evaluate(() => { ['sistema', 'delivery', 'pagamento'].forEach(s => SETORES_ABERTURA[s].items.forEach((_, i) => { const cb = document.getElementById(`chk-abertura_${s}-${i}`); if (!cb.checked && !(state.abertura[s][i] || {}).naoConforme) cb.click(); })); });
  await page.waitForTimeout(80); e = await ler(page);
  check('sobram as reservas, com o botão "Não tem reservas hoje"', e.vez === 'Reservas do dia conferidas' && await page.isVisible('#tab-abertura [data-vez="semreserva"]'), e);
  await page.click('#tab-abertura [data-vez="semreserva"]'); await page.waitForTimeout(80); e = await ler(page);
  check('ele responde o setor inteiro e a abertura fecha', await page.evaluate(() => state.abertura.reservas._semReservas === true) && /Abertura completa/.test(e.vez) && /Tudo feito/.test(e.setores), e);

  // ── Trava da validade no item da vez ──
  await ir(page, 'checklist');
  const val = await page.evaluate(() => { const a = VALIDADE_AREAS[0]; window._valTravaAtiva = () => true; _valDados[a.area] = { itens: [], carregado: true };
    const ch = SETORES_CHECKLIST; let achou = false; Object.keys(ch).forEach(s => ch[s].items.forEach((_, i) => { if (achou || (s === a.setor && i === a.idx)) { achou = true; return; } const cb = document.getElementById(`chk-checklist_${s}-${i}`); if (cb) cb.click(); }));
    _chkMenuAtualizar(); return { s: a.setor, i: a.idx, tx: ch[a.setor].items[a.idx] }; });
  await page.waitForTimeout(80); e = await ler(page);
  check('chega ao item de validade e avisa o que ele pede', e.vez === val.tx && await page.isVisible('#tab-checklist .cpc-vez .nota'), { e, val });
  await page.click('#tab-checklist [data-vez="feito"]'); await page.waitForTimeout(80);
  check('Feito NÃO passa pela trava da validade', !(await item(page, 'checklist', val.s, val.i)).c && (await ler(page)).vez === val.tx);
  await page.click('#cpc-setores [data-setor="estoque"]'); await page.waitForTimeout(700);
  check('tocar no setor leva até ele', await page.evaluate(() => { const r = document.getElementById('items-checklist_estoque').getBoundingClientRect(); return r.top > 0 && r.top < innerHeight; }));

  // ── Trava de pendência ──
  await page.evaluate(() => { _pendenciasEssenciaisAtivas = [{ chave: 'carnes', tabAlvo: 'carnes', titulo: 'Contagem', texto: 'x' }]; });
  await page.evaluate(() => _chkMenu.ir('faltas')); await page.waitForTimeout(80);
  const trava = await page.evaluate(() => ({ aba: _activeTab, lock: !!document.getElementById('pendencias-essenciais-lock') }));
  check('a trava de pendência continua barrando a troca de aba', trava.aba === 'checklist' && trava.lock, trava);
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); }); await page.keyboard.press('/');
  check('com a trava por cima, o teclado não abre a busca', !(await page.isVisible('#cpc-busca')));
  await page.evaluate(() => { _pendenciasEssenciaisAtivas = []; const l = document.getElementById('pendencias-essenciais-lock'); if (l) l.remove(); });

  // ── Busca ──
  await page.keyboard.press('/'); await page.keyboard.type('ferias'); await page.waitForTimeout(40);
  check('/ abre a busca e acha sem acento', await page.evaluate(() => /Férias/.test(document.querySelector('#cpc-res button.on').textContent)));
  await page.keyboard.press('Enter'); await page.waitForTimeout(80);
  check('Enter na busca abre a aba', (await ler(page)).aba === 'ferias');
  await page.keyboard.press('Control+k'); await page.keyboard.press('Escape');
  check('Esc fecha a busca', !(await page.isVisible('#cpc-busca')));

  // ── Outro dia, imprimir, relatório ──
  await page.click('#cpc-col [data-cpc="hoje"]');
  await page.evaluate(() => { state.data = '2026-12-20'; updateSummary(); }); await page.waitForTimeout(80);
  check('em outro dia a direita diz por que está vazia', await page.evaluate(() => /outro dia/.test(document.querySelector('#cpc-lado .vazio').textContent)));
  await page.evaluate(() => { state.data = '2026-12-30'; updateSummary(); }); await page.waitForTimeout(80);
  const imp = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const r = { lugar: !!document.querySelector('#tab-dados > #falta-hoje-card'), tema: document.documentElement.getAttribute('data-tema') }; dispatchEvent(new Event('afterprint')); r.volta = !!document.querySelector('#cpc-lado #falta-hoje-card'); r.tema2 = document.documentElement.getAttribute('data-tema'); return r; });
  check('imprimir sai como antes (no lugar e claro) e depois volta', imp.lugar && imp.tema === null && imp.volta && imp.tema2 === 'escuro', imp);

  // ── Nada ilegível no escuro ──
  const ruins = {};
  for (const a of [...vistas]) { await page.evaluate(a => a === 'dados' ? _chkMenuIr('hoje') : _chkMenu.ir(a), a); await page.waitForTimeout(120); const r = await page.evaluate(MEDIDOR); if (r.length) ruins[a] = r.slice(0, 5); }
  check('nenhum texto ilegível no escuro, em nenhuma aba', !Object.keys(ruins).length, ruins);

  // ── Antigo e volta; estreitar ──
  await page.click('#cpc-col [data-cpc="antigo"]'); await page.waitForTimeout(80); e = await ler(page);
  check('Antigo: volta a barra de 19 abas, o claro e "O que falta hoje" no lugar', !e.on && e.barra === antes.length && e.tema === null && !e.faltaNoLado && !e.lado && await page.evaluate(() => localStorage.getItem('gn_cl_pc') === 'antigo'), e);
  check('no antigo o item da vez não aparece', await page.evaluate(() => { switchTab('abertura', null); return !document.querySelector('#tab-abertura .cpc-vez').getClientRects().length; }));
  await page.click('.cpc-voltar'); await page.waitForTimeout(80);
  check('"Layout 2027" traz a central de volta', (await ler(page)).on);
  await page.setViewportSize({ width: 1000, height: 650 }); await page.waitForTimeout(150); e = await ler(page);
  check('abaixo de 1100 px fica o de antes', !e.on && e.barra === antes.length && !e.faltaNoLado, e);
  await page.setViewportSize({ width: 1366, height: 650 }); await page.waitForTimeout(150);
  check('ao alargar, a central volta', (await ler(page)).on);
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();

  // ── Tamanhos ──
  for (const [w, h] of [[1100, 620], [1280, 720], [1920, 950]]) {
    ({ ctx, page, erros } = await abrir(browser, { w, h })); const passou = [];
    for (const a of ['dados', 'abertura', 'carnes', 'manutencao', 'caixa', 'equipe', 'escala', 'gestao']) { await page.evaluate(a => a === 'dados' ? _chkMenuIr('hoje') : _chkMenu.ir(a), a); await page.waitForTimeout(60);
      const x = await page.evaluate(() => { const pe = document.querySelector('#cpc-col [data-cpc="antigo"]').getBoundingClientRect(), col = document.getElementById('cpc-col');
        const cab = [...document.querySelectorAll('.chk-hdr-botoes button,#cpc-abas button')].every(b => { const r = b.getBoundingClientRect(), l = document.getElementById('chk-header').getBoundingClientRect(); return r.left >= l.left && r.right <= l.right + 1; });
        return { sobra: document.documentElement.scrollWidth - innerWidth, cab, pe: pe.bottom <= innerHeight || col.scrollHeight > col.clientHeight }; });
      if (x.sobra > 0 || !x.cab || !x.pe) passou.push([a, x]); }
    check(`cabe em ${w} px`, passou.length === 0 && !erros.length, { passou, erros });
    await ctx.close();
  }

  // ── Tema do aparelho vence ──
  ({ ctx, page, erros } = await abrir(browser, { tema: 'claro' })); e = await ler(page);
  check('aparelho que escolheu claro continua claro', e.on && e.tema === null, e);
  await ctx.close();

  // ── Permissões e Maglia ──
  ({ ctx, page, erros } = await abrir(browser, { abas: ['abertura', 'checklist', 'carnes'] })); e = await ler(page);
  const perm = await page.evaluate(() => { const r = {}; [...document.querySelectorAll('#cpc-col [data-cpc]')].map(b => b.dataset.cpc).filter(c => /rotina|operacao|equipe|hoje/.test(c)).forEach(p => { document.querySelector(`#cpc-col [data-cpc="${p}"]`).click(); r[p] = [...document.querySelectorAll('#cpc-abas button')].map(b => b.dataset.aba).concat(_activeTab); }); return r; });
  check('permissão por aba: só o liberado (e o Guia)', JSON.stringify(perm) === JSON.stringify({ rotina: ['abertura', 'checklist', 'abertura'], operacao: ['carnes'], equipe: ['guia'] }), perm);
  await ctx.close();
  ({ ctx, page, erros } = await abrir(browser, { loja: 'Maglia' }));
  const mg = await page.evaluate(() => { const r = []; ['operacao', 'equipe'].forEach(p => { document.querySelector(`#cpc-col [data-cpc="${p}"]`).click(); document.querySelectorAll('#cpc-abas button').forEach(b => r.push(b.dataset.aba)); }); return r; });
  check('Maglia sem Carnes, Vendidos e Banda', mg.length > 8 && !mg.some(a => /^(carnes|vendas|banda)$/.test(a)) && !erros.length, { mg, erros });
  await ctx.close();

  // ── Celular intacto ──
  ({ ctx, page, erros } = await abrir(browser, { w: 390, h: 844, menu: true }));
  const cel = await page.evaluate(() => ({ on: document.body.classList.contains('cpc-on'), menu: !!document.getElementById('clm-menu').getClientRects().length, tema: document.documentElement.getAttribute('data-tema'), falta: !!document.querySelector('#tab-dados > #falta-hoje-card'), col: !!document.getElementById('cpc-col') }));
  check('celular: menu de baixo, claro, nada da central', !cel.on && cel.menu && cel.tema === null && cel.falta && !cel.col && !erros.length, { cel, erros });
  await ctx.close();

  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e.stack || e)); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); });
