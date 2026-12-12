// "Quando vai colocar que o item foi quebrado aparece essa informação de tipo de
//  manutenção. Tinha que ser algo mais intuitivo, indicando o motivo da quebra. E o novo
//  não indica se é nova entrada, se é uma quebra." (dono, 12/12/2026 — opção A escolhida)
//
// Cobra: as três portas com nome (💥 Quebrou ou sumiu / 📦 Chegou peça / 📋 Contar); o
// formulário da quebra com motivo em botões, − e + na quantidade e as boas da peça nova no
// próprio formulário (sem prompt); a linha curta na lista, sem campos de manutenção; o
// motivo chegando no app de Manutenção; e que "Sumiu" segue contando como perda.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK   = process.env.ARQ_CHK   || CAMINHOS.pub('gn-checklist.html');
const MANUT = process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, d) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && d ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const chk = await ctx.newPage();
  const erros = [];
  chk.on('pageerror', e => erros.push(String(e && e.message || e)));
  let prompts = 0;
  chk.on('dialog', d => { if (d.type() === 'prompt') prompts++; d.dismiss(); });
  for (let t = 1; ; t++) {
    await chk.goto('file://' + CHK);
    try {
      await chk.waitForFunction(() => { try {
        return typeof renderUtensilios === 'function' && typeof _utensNovoPasso === 'function'
            && !!window.gnUtensTela && typeof CARNES_DEF !== 'undefined' && typeof _utensNovo !== 'undefined';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) throw new Error('o Check-list não carregou (ou falta o código novo)'); }
  }

  await chk.evaluate(() => {
    usuarioLogado = { id: 1, nome: 'Taynara', cargo: 'sub_gerente', loja: 'BANGU' };
    LOJA = 'Bangu';
    autoSave = () => {}; _debouncedSaveAll = () => {}; showToast = () => {}; _logAuditoriaChk = () => {};
    comissoesLojaKey = () => 'BANGU';
    state.manutencao = []; state.manutOficial = [];
    state.utensiliosSaldo = { 'copo de chopp': { nome: 'Copo de chopp', qtd: 40 } };
    // O saldo é gravado no banco (que aqui devolve vazio); o que importa é o state.
    _utensiliosGravar = async (mut) => { state.utensiliosSaldo = mut(JSON.parse(JSON.stringify(state.utensiliosSaldo))); return state.utensiliosSaldo; };
    renderUtensilios();
  });

  // ── 1. As três portas ────────────────────────────────────────────────────────────────
  const portas = await chk.evaluate(() => {
    const q = document.getElementById('utens-btn-quebra'), e = document.getElementById('utens-btn-entrada'), c = document.getElementById('utens-btn-contar');
    const tab = document.getElementById('tab-utensilios').textContent.replace(/\s+/g, ' ');
    return { q: q && q.textContent.trim(), e: e && e.textContent.trim(), eVis: e && e.style.display !== 'none', c: c && c.textContent.trim(),
             registrarVelho: /\+ Registrar/.test(tab), entradaVelho: /📥 Entrada/.test(tab) };
  });
  check('a aba tem "💥 Quebrou ou sumiu"', portas.q === '💥 Quebrou ou sumiu', portas);
  check('"📦 Chegou peça" no lugar de "📥 Entrada"', portas.e === '📦 Chegou peça' && portas.eVis, portas);
  check('e "📋 Contar"', portas.c === '📋 Contar', portas);
  check('o "+ Registrar" sem nome sumiu (não diz se é quebra ou entrada)', !portas.registrarVelho && !portas.entradaVelho, portas);

  // ── 2. O formulário da quebra ────────────────────────────────────────────────────────
  const form = await chk.evaluate(() => {
    addUtensilio();
    const f = document.getElementById('utens-form-quebra');
    return { titulo: f && f.textContent.includes('💥 Registrar quebra ou perda'),
             motivos: [...document.querySelectorAll('#utens-novo-motivos .utens-motivo')].map(b => b.textContent.trim()),
             tipoManut: /Tipo de manuten|Prioridade|Contato/i.test(f ? f.textContent : ''),
             qtd: document.getElementById('utens-novo-qtd').value,
             btn: document.getElementById('utens-novo-ok').textContent.trim() };
  });
  check('o formulário diz que é quebra ou perda', form.titulo, form);
  check('motivo em seis botões', JSON.stringify(form.motivos) === JSON.stringify(['Caiu no salão', 'Quebrou na lavagem', 'Cliente quebrou', 'Trincado ou lascado', 'Sumiu', 'Outro']), form.motivos);
  check('sem tipo de manutenção, prioridade nem contato', !form.tipoManut, form);
  check('quantidade já começa em 1, e o botão diz "Registrar quebra de 1"', form.qtd === '1' && form.btn === 'Registrar quebra de 1', form);

  const passos = await chk.evaluate(() => {
    _utensNovoPasso(1); _utensNovoPasso(1);
    const tres = [document.getElementById('utens-novo-qtd').value, document.getElementById('utens-novo-ok').textContent.trim()];
    _utensNovoPasso(-1); _utensNovoPasso(-1); _utensNovoPasso(-1); _utensNovoPasso(-1);
    return { tres, minimo: document.getElementById('utens-novo-qtd').value, rasc: _utensNovo.qtd };
  });
  check('+ sobe a quantidade e o botão acompanha', passos.tres[0] === '3' && passos.tres[1] === 'Registrar quebra de 3', passos);
  check('− nunca desce de 1', passos.minimo === '1' && passos.rasc === '1', passos);

  const chip = await chk.evaluate(() => {
    const b = [...document.querySelectorAll('#utens-novo-motivos .utens-motivo')].find(x => x.textContent.trim() === 'Cliente quebrou');
    b.click();
    const sel = [...document.querySelectorAll('#utens-novo-motivos .utens-motivo.sel')].map(x => x.textContent.trim());
    const obsAntes = document.getElementById('utens-novo-obs').style.display;
    [...document.querySelectorAll('#utens-novo-motivos .utens-motivo')].find(x => x.textContent.trim() === 'Outro').click();
    const obsOutro = document.getElementById('utens-novo-obs').style.display;
    return { sel, motivo: _utensNovo.motivo, obsAntes, obsOutro, aindaAberto: !!document.getElementById('utens-novo-nome') };
  });
  check('tocar num motivo marca só ele', JSON.stringify(chip.sel) === '["Cliente quebrou"]' && chip.motivo === 'Outro' && chip.aindaAberto, chip);
  check('"Outro" abre o campo pra dizer o que aconteceu', chip.obsAntes === 'none' && chip.obsOutro === '', chip);

  // ── 3. Peça nova: as boas no formulário, sem prompt ──────────────────────────────────
  const nova = await chk.evaluate(() => {
    _utensNovoSet('motivo', 'Caiu no salão');
    const semNome = document.getElementById('utens-novo-boas').style.display;
    _utensNovoSet('nome', 'Copo de chopp');
    const daLoja = document.getElementById('utens-novo-boas').style.display;
    _utensNovoSet('nome', 'Pires');
    const peca = _utensPecaDe('Pires');
    return { semNome, daLoja, nova: document.getElementById('utens-novo-boas').style.display,
             dica: document.getElementById('utens-novo-dica').textContent, travado: document.getElementById('utens-novo-ok').disabled,
             noCatalogo: !!(peca && peca.catalogo) };
  });
  check('peça que já está no controle não pergunta as boas', nova.semNome === 'none' && nova.daLoja === 'none', nova);
  if (nova.noCatalogo) {
    check('peça nova pergunta as boas no formulário e trava até dizer', nova.nova === '' && /quantas boas/.test(nova.dica) && nova.travado, nova);
    const reg = await chk.evaluate(async () => {
      _utensNovoSet('inicial', '30'); _utensNovoPasso(1);
      await _utensNovoRegistrar();
      const m = state.manutencao[0];
      return { m, saldo: _utensilioDe('Pires') };
    });
    check('registrar a peça nova desconta na hora, sem prompt (30 - 2 = 28)',
      prompts === 0 && reg.m.saldo_aplicado === true && reg.saldo && reg.saldo.qtd === 28 && reg.saldo.inicial === 30, { prompts, reg });
    check('e o lançamento guarda o motivo e a hora', reg.m.motivo === 'Caiu no salão' && !!reg.m.criado_em && reg.m.situacao === 'Quebrou', reg.m);
  } else {
    console.log('  (Pires fora do catálogo — pulei o caso da peça nova)');
  }

  // ── 4. Sumiu é perda: desconta e conta como quebra ───────────────────────────────────
  const sumiu = await chk.evaluate(async () => {
    addUtensilio();
    _utensNovoSet('nome', 'Copo de chopp'); _utensNovoSet('qtd', '2'); _utensNovoSet('motivo', 'Sumiu');
    await _utensNovoRegistrar();
    const m = state.manutencao[0];
    const lista = document.getElementById('utens-lista');
    const cartao = lista.querySelector('.utens-cartao');
    return { m, saldo: _utensilioDe('Copo de chopp').qtd,
             txt: cartao ? cartao.textContent.replace(/\s+/g, ' ') : '',
             campos: cartao ? cartao.querySelectorAll('select,input[type=text],input[type=number]').length : -1,
             resumo: window.gnUtensQuebras ? 'ok' : 'sem módulo' };
  });
  check('"Sumiu" desconta do saldo (40 → 38)', sumiu.saldo === 38 && sumiu.m.saldo_aplicado, sumiu);
  check('e fica como perda (situação Quebrou), com o motivo Sumiu', sumiu.m.situacao === 'Quebrou' && sumiu.m.motivo === 'Sumiu', sumiu.m);
  check('na lista vira linha curta: "🔍 2 × Copo de chopp · Sumiu", com o saldo novo',
    /🔍 2 × Copo de chopp/.test(sumiu.txt) && /Sumiu/.test(sumiu.txt) && /agora tem 38/.test(sumiu.txt), sumiu.txt);
  check('sem campos de manutenção no cartão', sumiu.campos === 0 && !/Tipo de Manuten|Prioridade|Contato/i.test(sumiu.txt), sumiu);

  // ── 5. Lançamento antigo incompleto: cartão completo, mas sem trocar o tipo ───────────
  const velho = await chk.evaluate(() => {
    state.manutencao.push({ id: 555, tipo: 'Utensílio / Louça', setor: 'Salão', situacao: 'Quebrou', qtd: '', descricao: '', status: 'Pendente', prioridade: 'Normal', confirmado_loja: false });
    renderUtensilios();
    const lista = document.getElementById('utens-lista').textContent.replace(/\s+/g, ' ');
    return { incompleto: /Lançamento incompleto/.test(lista), tipo: /Tipo de Manutenção/.test(lista) };
  });
  check('lançamento antigo incompleto continua com os campos pra completar', velho.incompleto, velho);
  check('mas sem o "Tipo de manutenção" (trocar tirava a louça da aba)', !velho.tipo, velho);

  check('nenhum erro de JS no Check-list', erros.length === 0, erros.slice(0, 3));
  await ctx.close();

  // ══ App de Manutenção: o motivo chega ════════════════════════════════════════════════
  const ctxM = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctxM.route('**/rest/v1/**', rt => rt.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const man = await ctxM.newPage();
  for (let t = 1; ; t++) {
    await man.goto('file://' + MANUT);
    try { await man.waitForFunction(() => { try { return typeof _detalheUtensilioTxt === 'function'; } catch (e) { return false; } }, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app de Manutenção não carregou'); }
  }
  const m = await man.evaluate(() => ({
    novo: _detalheUtensilioTxt({ tipo: 'Utensílio / Louça', situacao: 'Quebrou', qtd: '3', descricao: 'Copo', motivo: 'Caiu no salão' }),
    outro: _detalheUtensilioTxt({ tipo: 'Utensílio / Louça', situacao: 'Quebrou', qtd: '1', descricao: 'Taça', motivo: 'Outro', motivo_obs: 'caiu da prateleira' }),
    antigo: _detalheUtensilioTxt({ tipo: 'Utensílio / Louça', situacao: 'Quebrou', qtd: '2', descricao: 'Prato' }),
    html: _detalheUtensilio({ tipo: 'Utensílio / Louça', situacao: 'Quebrou', qtd: '3', descricao: 'Copo', motivo: 'Cliente quebrou' }),
  }));
  check('Manutenção mostra o motivo: "Quebrou · 3 un · Caiu no salão"', m.novo === 'Quebrou · 3 un · Caiu no salão', m);
  check('"Outro" chega com o que aconteceu', m.outro === 'Quebrou · 1 un · Outro: caiu da prateleira', m);
  check('lançamento antigo, sem motivo, continua igual', m.antigo === 'Quebrou · 2 un', m);
  check('o cartão da Manutenção também mostra o motivo', /Cliente quebrou/.test(m.html), m.html);
  await ctxM.close();

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
