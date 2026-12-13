// "Deve ter sido esquecido de anotar. Talvez colocar como obrigatório o campo pra não
//  esquecerem." (dono, 12/12/2026) — Itaquera tinha um problema de Estrutura/Salão com foto
// e telefone, mas sem descrição: a manutenção recebia "Estrutura · Salão" e não sabia o que
// consertar. No banco, em 12/12, eram 5 itens abertos assim (Guarulhos, Itaquera, Norte
// Shopping 2, Pedreira).
//
// A causa era o caminho: um toque no "+ Registrar" criava e GRAVAVA um item em branco.
// O que esta suíte cobra:
//   1. "+ Registrar" abre um formulário e NÃO cria nada no state (nada sai pro servidor);
//   2. Salvar sem descrição, ou com menos de 10 letras, não cria e avisa em vermelho;
//   3. com descrição, cria um item só, com os campos do formulário;
//   4. Cancelar não cria nada;
//   5. addManutencao() sem descrição devolve null (a regra vale no ponto de entrada);
//   6. item antigo sem descrição continua na tela, em vermelho, pedindo a descrição;
//   7. o botão "+ Registrar" fica marcado enquanto o formulário está aberto;
//   8. digitar no formulário não redesenha (o teclado do celular não fecha).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, d) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && d !== undefined ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const chk = await ctx.newPage();
  const erros = [];
  chk.on('pageerror', e => erros.push(String(e && e.message || e)));
  chk.on('dialog', d => d.dismiss());
  for (let t = 1; ; t++) {
    await chk.goto('file://' + CHK);
    try {
      await chk.waitForFunction(() => { try {
        return typeof renderManutencao === 'function' && typeof addManutencao === 'function'
            && typeof _manutCardHtml === 'function';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) throw new Error('o Check-list não carregou'); }
  }
  if (!(await chk.evaluate(() => typeof abrirNovaManutencao === 'function'))) {
    console.log('FALHOU: o formulário do novo problema não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }

  await chk.evaluate(() => {
    usuarioLogado = { id: 1, nome: 'Gilda', cargo: 'gerente', loja: 'ITAQUERA' };
    window.__toasts = []; window.__saves = 0;
    autoSave = () => { window.__saves++; }; _debouncedSaveAll = () => {}; saveAll = async () => {};
    showToast = (t) => { window.__toasts.push(String(t)); }; _logAuditoriaChk = () => {};
    state.manutencao = []; state.manutOficial = [];
  });
  const estado = () => chk.evaluate(() => {
    const box = document.getElementById('manut-novo');
    const btn = document.getElementById('manut-btn-novo');
    const dica = document.getElementById('manut-novo-dica');
    return {
      itens: state.manutencao.length,
      form: !!(box && box.querySelector('#manut-novo-desc')),
      marc: !!(btn && btn.classList.contains('btn-marcado')),
      aria: btn && btn.getAttribute('aria-pressed'),
      dica: dica ? dica.textContent : null,
      saves: window.__saves,
      toasts: window.__toasts.slice(),
    };
  });

  // ── 1. "+ Registrar" abre o formulário e não cria nada ───────────────────────────────
  let e = await estado();
  check('antes: sem formulário, botão sem marca', !e.form && !e.marc && e.aria === 'false', e);
  await chk.evaluate(() => document.getElementById('manut-btn-novo').click());
  e = await estado();
  check('"+ Registrar" abre o formulário do novo problema', e.form, e);
  check('e NÃO cria item nenhum (nada vai pro servidor)', e.itens === 0 && e.saves === 0, e);
  check('o botão "+ Registrar" fica marcado enquanto o formulário está aberto', e.marc && e.aria === 'true', e);
  check('o formulário mostra quantas letras faltam', /0\/10/.test(e.dica || ''), e);

  // ── 2. Salvar sem descrição / curta ──────────────────────────────────────────────────
  await chk.evaluate(() => _manutNovoSalvar());
  e = await estado();
  check('Salvar sem descrição não cria o item', e.itens === 0 && e.form, e);
  check('e avisa que a descrição é obrigatória', e.toasts.some(t => /descrição é obrigatória/i.test(t)) && /Escreva o que aconteceu/.test(e.dica || ''), e);
  const verm = await chk.evaluate(() => document.getElementById('manut-novo-desc').style.borderColor);
  check('o campo fica com borda vermelha', /220|dc2626/i.test(verm), verm);

  await chk.evaluate(() => { _manutNovoSet('descricao', 'porta'); });
  await chk.evaluate(() => _manutNovoSalvar());
  e = await estado();
  check('descrição curta ("porta") também não passa', e.itens === 0 && /pelo menos 10/.test(e.dica || ''), e);
  await chk.evaluate(() => { _manutNovoSet('descricao', '          '); });
  await chk.evaluate(() => _manutNovoSalvar());
  e = await estado();
  check('só espaços não contam como descrição', e.itens === 0, e);

  // ── 8. digitar não redesenha ─────────────────────────────────────────────────────────
  const naoRedesenha = await chk.evaluate(() => {
    const ta = document.getElementById('manut-novo-desc');
    ta.value = 'Porta do banheiro feminino não fecha';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    return { mesmo: document.getElementById('manut-novo-desc') === ta, dica: document.getElementById('manut-novo-dica').textContent };
  });
  check('digitar não recria o campo (teclado do celular não fecha)', naoRedesenha.mesmo, naoRedesenha);
  check('com 10 letras ou mais a dica diz que está pronto', /Pronto/.test(naoRedesenha.dica), naoRedesenha);
  // sincronização em segundo plano com o foco no formulário não apaga o que foi digitado
  const foco = await chk.evaluate(() => {
    // a aba precisa estar visível: num navegador de verdade, campo escondido não recebe foco
    try { if (typeof hideLogin === 'function') hideLogin(); } catch (e) {}
    const tab = document.getElementById('tab-manutencao'); tab.classList.add('active');
    for (let el = tab; el && el !== document.body; el = el.parentElement)
      if (getComputedStyle(el).display === 'none') el.style.display = 'block';
    const ta = document.getElementById('manut-novo-desc'); ta.focus();
    const focado = document.activeElement === ta;
    renderManutencao();
    return { focado, mesmo: document.getElementById('manut-novo-desc') === ta, valor: document.getElementById('manut-novo-desc').value };
  });
  check('a lista redesenhando em segundo plano não mexe no formulário em uso', foco.focado && foco.mesmo && /banheiro feminino/.test(foco.valor), foco);

  // ── 3. Salvar com descrição ──────────────────────────────────────────────────────────
  await chk.evaluate(() => {
    _manutNovoSet('setor', 'Cozinha'); _manutNovoSet('prioridade', 'Urgente');
    _manutNovoSet('tipo', 'Exaustor'); _manutNovoSet('contato', 'Seu Zé 11 99999-0000');
    _manutNovoSet('descricao', '  Exaustor da cozinha fazendo barulho forte  ');
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
  });
  await chk.evaluate(() => _manutNovoSalvar());
  e = await estado();
  const item = await chk.evaluate(() => state.manutencao[0]);
  check('com descrição, cria UM item', e.itens === 1, e);
  check('o item leva o que foi escrito no formulário',
    item && item.descricao === 'Exaustor da cozinha fazendo barulho forte' && item.setor === 'Cozinha'
      && item.prioridade === 'Urgente' && item.tipo === 'Exaustor' && item.contato === 'Seu Zé 11 99999-0000'
      && item.status === 'Pendente' && item.confirmado_loja === false && typeof item.id === 'number', item);
  check('e é gravado (autoSave)', e.saves >= 1, e);
  check('o formulário fecha e o botão desmarca', !e.form && !e.marc && e.aria === 'false', e);
  const txt = await chk.evaluate(() => document.getElementById('tab-manutencao').textContent.replace(/\s+/g, ' '));
  check('o problema aparece na lista', /Exaustor da cozinha fazendo barulho forte/.test(txt));

  // ── 4. Cancelar ──────────────────────────────────────────────────────────────────────
  await chk.evaluate(() => { abrirNovaManutencao(); _manutNovoSet('descricao', 'Lâmpada do corredor queimada'); _manutNovoCancelar(); });
  e = await estado();
  check('Cancelar fecha sem criar nada', e.itens === 1 && !e.form && !e.marc, e);
  const reaberto = await chk.evaluate(() => { abrirNovaManutencao(); const v = document.getElementById('manut-novo-desc').value; _manutNovoCancelar(); return v; });
  check('e reabrir começa em branco', reaberto === '', reaberto);

  // ── 5. regra no ponto de entrada ─────────────────────────────────────────────────────
  const entrada = await chk.evaluate(() => {
    const antes = state.manutencao.length;
    const a = addManutencao();
    const b = addManutencao({ descricao: 'ok' });
    const c = addManutencao({ descricao: 'Pia da copa entupida', tipo: 'Utensílio / Louça' });
    return { antes, depois: state.manutencao.length, a, b, cTipo: c && c.tipo };
  });
  check('addManutencao() sem descrição devolve null e não cria', entrada.a === null && entrada.b === null, entrada);
  check('o formulário de equipamento não cria item de louça (louça tem aba própria)', entrada.cTipo === 'Estrutura' && entrada.depois === entrada.antes + 1, entrada);

  // ── 6. item antigo sem descrição ─────────────────────────────────────────────────────
  const antigo = await chk.evaluate(() => {
    state.manutencao = [{ id: 1797097139685, setor: 'Salão', tipo: 'Estrutura', descricao: '', contato: '11 98888-7777',
      fotoBase64: 'https://x.invalid/f.jpg', fotoName: 'f.jpg', status: 'Pendente', prioridade: 'Normal', confirmado_loja: false }];
    renderManutencao();
    const card = document.querySelector('#manut-lista .card');
    return { itens: state.manutencao.length, txt: card ? card.textContent.replace(/\s+/g, ' ') : '',
      borda: card ? card.getAttribute('style') || '' : '' };
  });
  check('item antigo sem descrição continua na lista (nada é apagado)', antigo.itens === 1 && antigo.txt.length > 0, antigo);
  check('e aparece em vermelho pedindo a descrição', /Falta a descrição/.test(antigo.txt) && /DC2626/i.test(antigo.borda), antigo);
  const completou = await chk.evaluate(() => {
    updateManut(1797097139685, 'descricao', 'Cadeira da mesa 12 quebrada');
    renderManutencao();
    return document.getElementById('manut-lista').textContent.replace(/\s+/g, ' ');
  });
  check('depois de escrever a descrição, o aviso some', !/Falta a descrição/.test(completou), completou.slice(0, 200));
  const louca = await chk.evaluate(() => {
    state.manutencao = [{ id: 5, setor: 'Salão', tipo: 'Utensílio / Louça', descricao: 'Copo', qtd: '3', situacao: 'Quebrou', status: 'Pendente', prioridade: 'Normal', confirmado_loja: false }];
    return _manutCardHtml(state.manutencao[0]);
  });
  check('a louça segue a regra dela (peça + quantidade), sem o aviso de descrição', !/Falta a descrição/.test(louca));

  check('nenhum erro de página', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
