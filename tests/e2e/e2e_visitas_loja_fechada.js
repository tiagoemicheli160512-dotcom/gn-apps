// "No painel de gestão, em visitas, não tem a opção loja fechada. E como dia 25 e dia 1º de 2027
//  a loja fica fechada, seria importante colocar lá quando parecer que foi folga ou simplesmente
//  não teve visita." (28/12/2026)
//
// O dia fechado vem de gn_lojas_fechadas (a marca do mestre); nada novo é gravado em
// gn_chk_visitas. Confere, no celular e no computador: rede fechada, uma loja só, plano em dia
// fechado (não é visita perdida, nem entra no %), visita real em dia fechado (conta), dia comum
// igual a antes, virada de mês, relatório/WhatsApp/PDF, Semanas, Agora, Painel, quem pode marcar.
// Contraprova: ARQ_HOME=public/_base_home.html (origin/main de antes) → falha.
const CAMINHOS = require('../_env');
const path = require('path');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME ? path.resolve(process.env.ARQ_HOME) : CAMINHOS.pub('gn-home.html');
const FOTO = process.env.FOTO;
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(JSON.stringify(extra)).slice(0, 400) : '')); c ? ok++ : falhou++; };

const NATAL = { data: '2026-12-25', loja_slug: '*', motivo: 'Natal' };
const ANONOVO = { data: '2027-01-01', loja_slug: '*', motivo: 'Ano Novo' };
const plano = (id, data, loja) => ({ id, data, loja, visitante: 'Rafael', cargo: 'supervisor', hora_chegada: 'PLAN', hora_saida: 'PLAN', tipo_visita: null });
const visita = (id, data, loja, tipo) => ({ id, data, loja, visitante: 'Rafael', cargo: 'supervisor', hora_chegada: '09:00', hora_saida: '12:00', tipo_visita: tipo || null });
const VISITAS = [
  visita('a1', '2026-12-01', 'Caxias'), plano('a2', '2026-12-01', 'Caxias'),
  plano('b1', '2026-12-22', 'Pedreira'),                                       // perdida de verdade
  { id: 'c1', data: '2026-12-23', loja: 'FOLGA', visitante: 'Rafael', hora_chegada: '00:00', hora_saida: '00:00' },
  plano('d1', '2026-12-25', 'Itaquera'), plano('d2', '2026-12-25', 'Guarulhos'), // rede fechada
  plano('e1', '2026-12-29', 'Bangu'), plano('e2', '2026-12-29', 'Boulevard'),    // Bangu fechada sozinha
  plano('f1', '2027-01-01', 'Rancho'), plano('f2', '2027-01-04', 'Rancho'),
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const tela of [{ nome: 'celular', width: 390, height: 844 }, { nome: 'computador', width: 1280, height: 860 }]) {
    const T = tela.nome + ': ';
    const cen = { rows: [NATAL, ANONOVO], vis: VISITAS.slice(), posts: [], defs: [] };
    const ctx = await browser.newContext({ viewport: { width: tela.width, height: tela.height }, timezoneId: 'America/Sao_Paulo', deviceScaleFactor: 2 });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-28T15:00:00-03:00');
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url());
      const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/rpc\/gn_loja_fechada_definir/.test(u)) {
        const b = JSON.parse(q.postData()); cen.defs.push(b);
        if (b.p_senha !== 'certa') return json({ message: 'Nome ou senha inválidos' }, 400);
        (b.p_lojas || ['*']).forEach(l => cen.rows.push({ data: b.p_data, loja_slug: l, motivo: b.p_motivo }));
        return json(cen.rows);
      }
      if (/gn_lojas_fechadas\?/.test(u)) { const g = /data=gte\.([\d-]+)/.exec(u); return json(cen.rows.filter(x => !g || x.data >= g[1])); }
      if (/gn_chk_visitas/.test(u)) {
        if (q.method() !== 'GET') { cen.posts.push(q.postData()); return json([{ ...JSON.parse(q.postData() || '{}'), id: 'n' + cen.posts.length }]); }
        const g = /data=gte\.([\d-]+)/.exec(u), l = /data=lte\.([\d-]+)/.exec(u), lt = /data=lt\.([\d-]+)/.exec(u), eq = /data=eq\.([\d-]+)/.exec(u);
        return json(cen.vis.filter(v => (!g || v.data >= g[1]) && (!l || v.data <= l[1]) && (!lt || v.data < lt[1]) && (!eq || v.data === eq[1])
          && !(/loja=neq\.FOLGA/.test(u) && v.loja === 'FOLGA') && !(/hora_chegada=neq\.PLAN/.test(u) && v.hora_chegada === 'PLAN')));
      }
      return json([]);
    });
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', e => erros.push(String(e.message)));
    page.on('dialog', d => d.accept());
    await page.goto('file://' + HOME);
    await CAMINHOS.esperarApp(page, ['VIS_AUSENCIA_TIPOS', '_visCalMes', 'session'], ['_renderVisCalendarioTab', '_carregarVisCalendario']);
    await page.waitForFunction(() => (window.GN_LOJAS_FECHADAS_BANCO || []).length === 2);
    const abrir = (view, mes) => page.evaluate(async ({ view, mes }) => {
      session = { nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
      _visSupList = [{ nome: 'Rafael', cargo: 'supervisor' }]; _visSupSelecionado = 'Rafael';
      _visSupView = view; _visCalDiaSel = null; if (mes) { _visCalMes = mes; _visProvMes = mes; }
      await abrirVisitasSupervisor();
      if (view === 'calendario') await _carregarVisCalendario();
      if (view === 'provisao') await _carregarVisProvisao();
      const s = document.querySelector('#visitas-sup-overlay .picker-sheet');
      try { await Promise.all(s.getAnimations().map(a => a.finished)); } catch (e) {}
    }, { view, mes });
    const conteudo = () => page.locator('#visitas-sup-content').innerText();
    const quad = d => page.locator(`#visitas-sup-content [onclick="_mostrarDiaVisCal('${d}')"]`);
    const foto = async n => { if (FOTO) { await page.waitForTimeout(350); await page.screenshot({ path: `${FOTO}/${n}-${tela.nome}.png` }); } };

    // ══ 1. Calendário, rede fechada ══
    await abrir('calendario', '2026-12');
    const q25 = await quad('2026-12-25').innerText();
    check(T + '25/12 diz "Loja fechada" por extenso', /Loja fechada/.test(q25), q25);
    if (!/Loja fechada/.test(q25)) { await ctx.close(); continue; }   // contraprova: o arquivo antigo não tem
    const cabe = d => quad(d).locator('.vis-fechada').evaluate(e => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight);
    const larguras = tela.nome === 'celular' ? [320, 360, 412, 390] : [1280];
    for (const w of larguras) { await page.setViewportSize({ width: w, height: tela.height }); check(T + `"Loja fechada" cabe no quadrado sem corte (${w} px)`, await cabe('2026-12-25')); }
    check(T + 'folga continua folga, sem "fechada"', /Folga/.test(await quad('2026-12-23').innerText()) && !/fechada/i.test(await quad('2026-12-23').innerText()));
    check(T + 'as lojas planejadas no Natal aparecem riscadas, sem vermelho', await quad('2026-12-25').evaluate(e =>
      [...e.querySelectorAll('div')].filter(d => /line-through/.test(d.getAttribute('style') || '')).length === 2 && !/dc2626|239,\s*68/.test(e.outerHTML)));
    check(T + 'visita perdida de verdade (22/12) segue vermelha', /239,\s*68|dc2626/.test(await quad('2026-12-22').evaluate(e => e.outerHTML)));
    check(T + 'o resumo do mês conta o dia fechado à parte', /Loja fechada\s*1 dia/.test(await conteudo()));
    await foto('1-calendario-dezembro');

    // ══ 2. Dia da rede fechada ══
    await quad('2026-12-25').click();
    let dia = await page.locator('#vs-dia').innerText();
    check(T + 'o dia 25 abre dizendo Loja fechada e o motivo', /🚫 Loja fechada/.test(dia) && /Natal/.test(dia), dia.slice(0, 300));
    check(T + 'plano no dia fechado não é "prevista" nem perdida', (dia.match(/não conta como visita perdida/g) || []).length === 2 && !/Visita prevista/.test(dia), dia);
    check(T + 'dá pra cancelar o plano ali', await page.locator('#vs-dia [title="Cancelar provisão"]').count() === 2);
    check(T + 'folga, férias, viagem e loja fechada ficam à vista', await page.evaluate(() => ['Folga', 'Férias', 'Viagem SP', 'Loja fechada'].every(t =>
      [...document.querySelectorAll('#vs-dia button')].some(b => b.offsetParent && b.innerText.includes(t)))));
    await foto('2-dia-25-12');

    // ══ 3. Dia comum: igual a sem nenhuma marca ══
    await page.evaluate(() => _visDiaFechar());
    const comuns = () => page.evaluate(() => [...document.querySelectorAll('#visitas-sup-content [onclick^="_mostrarDiaVisCal"]')].filter(e => !/2026-12-25/.test(e.getAttribute('onclick'))).map(e => e.outerHTML).join('\n'));
    const com = await comuns();
    const sem = await page.evaluate(() => { const g = _visFechadasRows; _visFechadasRows = []; _renderVisitasSupContent(); const h = [...document.querySelectorAll('#visitas-sup-content [onclick^="_mostrarDiaVisCal"]')].filter(e => !/2026-12-25/.test(e.getAttribute('onclick'))).map(e => e.outerHTML).join('\n'); _visFechadasRows = g; _renderVisitasSupContent(); return h; });
    check(T + 'os outros 30 dias ficam idênticos com ou sem a marca', com === sem && com.length > 1000);

    // ══ 4. Só uma loja fechada: marcada pelo mestre a partir do dia ══
    await quad('2026-12-29').click();
    await page.locator('#vs-dia .vis-btn-fechada').click();
    await page.evaluate(() => Promise.all(document.querySelector('#loja-fech-overlay .picker-sheet').getAnimations().map(a => a.finished)).catch(() => {}));
    check(T + 'a tela de marcar abre no dia certo, por cima', await page.locator('#loja-fech-content .lf-data').inputValue() === '2026-12-29'
      && await page.evaluate(() => { const b = document.querySelector('#loja-fech-content .lf-data').getBoundingClientRect(); return !!document.elementFromPoint(b.left + 20, b.top + 10).closest('#loja-fech-overlay'); }));
    await page.locator('#loja-fech-content .lf-loja[value="bangu"]').check();
    await page.locator('#loja-fech-content .lf-motivo').fill('Obra na cozinha');
    await page.locator('#loja-fech-content .lf-nome').fill('Tiago');
    await page.locator('#loja-fech-content .lf-senha').fill('errada');
    await page.locator('#loja-fech-content .lf-marcar').click();
    await page.waitForFunction(() => /Não gravou/.test(document.querySelector('#loja-fech-content .lf-erro').innerText));
    check(T + 'sem a senha certa nada é marcado', cen.rows.length === 2);
    await page.locator('#loja-fech-content .lf-senha').fill('certa');
    await page.locator('#loja-fech-content .lf-marcar').click();
    await page.waitForFunction(() => /Loja fechada: Bangu/.test((document.getElementById('vs-dia') || {}).innerText || ''));
    check(T + 'marcar grava só a loja fechada, nunca uma visita', cen.posts.length === 0 && JSON.stringify(cen.defs[1].p_lojas) === '["bangu"]' && cen.defs[1].p_data === '2026-12-29', cen);
    await page.evaluate(() => fecharLojaFechada());
    dia = await page.locator('#vs-dia').innerText();
    check(T + 'só a Bangu fica fechada; a Boulevard segue prevista', /Obra na cozinha/.test(dia) && (dia.match(/não conta como visita perdida/g) || []).length === 1 && (dia.match(/Visita prevista/g) || []).length === 1, dia);
    await foto('3-uma-loja-fechada');
    await page.evaluate(() => _visDiaFechar());
    const q29 = (await quad('2026-12-29').innerText()).replace(/\u00AD/g, '');   // hífen invisível do quadrado
    check(T + 'o quadrado do dia mostra Bangu fechada e Boulevard planejada', /Bangu\s*fechada/.test(q29) && /📅\s*Boulevard/.test(q29) && !/Loja fechada/.test(q29), q29);

    for (const w of larguras) { await page.setViewportSize({ width: w, height: tela.height }); check(T + `loja fechada sozinha também cabe (${w} px)`, await cabe('2026-12-29')); }
    await foto('3b-calendario-uma-loja');

    // ══ 5. Virada de mês ══
    await abrir('calendario', '2027-01');
    check(T + '01/01/2027 aparece fechado, em janeiro', /Loja fechada/.test(await quad('2027-01-01').innerText()) && /Loja fechada\s*1 dia/.test(await conteudo()));
    check(T + 'os dias apagados de dezembro no topo seguem certos (29/12: Bangu fechada)', /Bangu\s*fechada/.test(await page.locator('#visitas-sup-content [title^="29/12"]').innerText()));
    await quad('2027-01-01').click();
    check(T + 'no dia fechado a lista de lojas não abre sozinha', !(await page.locator('#visgestao-planejar-picker-2027-01-01').isVisible()));
    await foto('4-dia-01-01');
    await page.evaluate(() => _visDiaFechar());

    // ══ 6. Relatório, WhatsApp e PDF ══
    const rel = () => page.evaluate(async () => {
      _visSupView = 'relatorio'; _visSupPeriodo = 'mensal'; _visSupDe = '2026-12-01'; _visSupAte = '2026-12-31';
      await _carregarVisitasSupData();
      return { tela: document.getElementById('visitas-sup-content').innerText, txt: _buildTextoVisitasSup(true).texto, pdf: JSON.stringify(_visSupPdfHtml()) };
    });
    let r = await rel();
    // Planos de dezembro: Caxias (feito), Pedreira (perdida), Boulevard (futura) = 1 de 3; os 3 em dia fechado ficam fora.
    check(T + 'tela, WhatsApp e PDF: planos cumpridos 1 de 3 (33%)', /33%/.test(r.tela) && /\*33%\* \(1\/3\)/.test(r.txt) && /1\/3/.test(r.pdf), { t: r.tela.slice(0, 700), x: r.txt.slice(0, 900) });
    check(T + 'a tela diz quais dias a loja não abriu', /Loja fechada: 25\/12 \(todas\) · 29\/12 Bangu/.test(r.tela), r.tela);
    check(T + 'o WhatsApp também', /Loja fechada: 25\/12 \(todas\) · 29\/12 Bangu/.test(r.txt) && /Sex 25\/12\*\n  🚫 Loja fechada \(todas\)\n  📅 Itaquera 🚫 Loja fechada/.test(r.txt), r.txt);
    check(T + 'só a perdida de verdade é "Não feita"', (r.txt.match(/Não feita/g) || []).length === 1 && /Pedreira ✕ Não feita/.test(r.txt));
    check(T + 'loja que só tinha plano em dia fechado não vira "0/?"', !/0\/\?/.test(r.tela + r.txt));
    check(T + 'o PDF desenha o dia fechado e não diz "não feita" no Natal', /🚫 Loja fechada/.test(r.pdf) && (r.pdf.match(/não feita/g) || []).length === 1);
    await foto('5-relatorio');

    // ══ 7. Agora, Lojas e Semanas ══
    await abrir('agora');
    let t = await conteudo();
    check(T + 'Agora: nenhuma visita combinada perdida nesta semana', !/não aconteceu|não aconteceram/.test(t), t);
    check(T + 'Agora: o plano de 01/01 avisa que a loja está fechada', /Nova Iguaçu \(Rafael\) 🚫 loja fechada/.test(t), t);
    check(T + 'próxima visita da loja pula o dia fechado', await page.evaluate(() => _visLojasInfo().find(l => l.loja === 'RANCHO').prox.data) === '2027-01-04');
    // Dia seguinte ao Natal: era aqui que Itaquera e Guarulhos apareciam como perdidas.
    const perd = await page.evaluate(() => { const o = window._visHojeStr; window._visHojeStr = () => '2026-12-26'; try { return _visLojasInfo().flatMap(l => l.perdidos.map(p => p.loja)); } finally { window._visHojeStr = o; } });
    check(T + 'em 26/12 só a Pedreira conta como perdida', JSON.stringify(perd) === '["Pedreira"]', perd);
    await abrir('provisao', '2026-12');
    t = await conteudo();
    check(T + 'Semanas: o plano do Natal vira "loja fechada", não "não feito"', /sem visita · 🚫 25\/12 loja fechada/.test(t) && !/plano 25\/12 não feito/.test(t), t);
    check(T + 'Semanas: a perdida de verdade continua dita', /plano 22\/12 não feito/.test(t));
    await page.evaluate(() => { _visFechadasRows = _visFechadasRows.concat(Array.from({ length: 7 }, (_, i) => ({ data: '2026-12-' + (14 + i), loja_slug: 'caxias', motivo: 'Obra' }))); _renderVisitasSupContent(); });
    check(T + 'Semanas: loja fechada a semana toda não é "sem visita"', (await conteudo()).match(/loja fechada a semana toda/g).length === 1);

    // ══ 8. Visita de verdade em dia fechado: aparece e conta ══
    cen.vis = VISITAS.concat([visita('z1', '2026-12-25', 'Itaquera')]);
    await abrir('calendario', '2026-12');
    const q = (await quad('2026-12-25').innerText()).replace(/\u00AD/g, '');
    check(T + 'visita real no dia fechado aparece com a hora, junto da marca', /Itaquera/.test(q) && /09:00/.test(q) && /Loja fechada/.test(q), q);
    r = await rel();
    check(T + 'e conta: 2 visitas, planos 2 de 4', /\*2\*/.test(r.txt.split('Lojas visitadas')[0]) && /\(2\/4\)/.test(r.txt) && /Itaquera ✓ Confirmada/.test(r.txt), r.txt.slice(0, 900));
    check(T + 'dias sem visita: a conta não muda (Caxias 27 dias)', await page.evaluate(() => _visResumoLinhas(_visSupData, '2026-12-28', null).find(l => l.loja === 'CAXIAS').dias) === 27);

    // ══ 9. Painel: cartão do dia ══
    const card = await page.evaluate(() => {
      const o = window._visHojeStr; window._visHojeStr = () => '2026-12-25';
      try { _dashVisitasHoje = { ITAQUERA: [{ nome: 'Rafael', status: 'planejada' }] }; const a = _buildVisitasHojeCard(); _dashVisitasHoje = {}; const b = _buildVisitasHojeCard(); window._visHojeStr = () => '2026-12-24'; const c = _buildVisitasHojeCard(); return [a, b, c]; } finally { window._visHojeStr = o; }
    });
    check(T + 'Visitas do Dia: no dia fechado o plano diz Loja fechada', /🚫 Rafael · Loja fechada/.test(card[0]) && !/planejada/i.test(card[0].replace(/_abrirPlanejar\w+/g, '')));
    check(T + 'Visitas do Dia: sem plano, diz que a loja está fechada; dia comum como antes', /Loja fechada hoje/.test(card[1]) && /Nenhuma visita ou provisão registrada hoje/.test(card[2]));

    // ══ 10. Quem marca, Maglia e histórico antigo ══
    await page.evaluate(async () => { session = { nome: 'Rafael', cargo: 'supervisor', loja: 'GERAL', permissoes: {} }; _visSupSelecionado = 'Rafael'; _visSupView = 'calendario'; _visCalMes = '2026-12'; await _carregarVisCalendario(); _visCalDiaSel = '2026-12-25'; _renderVisitasSupContent(); });
    check(T + 'o supervisor vê o dia fechado, mas não tem o botão de marcar', /Loja fechada/.test(await page.locator('#vs-dia').innerText()) && await page.locator('#vs-dia .vis-btn-fechada').count() === 0);
    check(T + '"todas" não inclui a Maglia', await page.evaluate(() => !_visFechadaEm('2026-12-25', 'Maglia') && !!_visFechadaEm('2026-12-25', 'Rancho')));
    // Meses depois: a cópia dos apps só guarda 60 dias; a das Visitas guarda tudo.
    check(T + 'meses depois o Natal continua fechado nas Visitas', await page.evaluate(async () => { window.GN_LOJAS_FECHADAS_BANCO = []; await _visFechadasCarregar(); return !!_visFechadaEm('2026-12-25', 'Bangu'); }));
    check(T + 'nada foi gravado na tabela de visitas', cen.posts.length === 0, cen.posts);
    check(T + 'nenhum erro de JS', erros.length === 0, erros);
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.message); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
