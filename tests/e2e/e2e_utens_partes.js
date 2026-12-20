// Check-list › Utensílios em TRÊS PARTES (layout 2027, gn-utens-partes.js).
// Pedido do Tiago (20/12/2026): escolheu a opção "Três partes no topo" entre 3 prévias da tela de
// Utensílios. Cobra:
//  - celular: três círculos (Quebrou / Chegou / Contar) no lugar dos três botões, sem o parágrafo
//    de explicação; o círculo do formulário aberto fica marcado; os formulários são os de sempre;
//  - chave Esperando / Saldo / Quebras; Esperando com o número grande de peças, um só aviso de
//    "não descontada", linhas curtas na ordem (completar, confirmar, resto) que abrem o cartão de
//    sempre; lançamento incompleto já vem aberto; concluída e confirmada não aparece;
//  - Saldo do menor pro maior, busca sem redesenhar, "corrigir" só pra supervisão;
//  - Quebras com o total de 30 dias e uma barra por peça;
//  - Maglia sem o círculo Chegou; badge da aba igual;
//  - computador (≥ 768 px) e gn_ut_partes = 'antigo' ficam como antes;
//  - nada passa da largura do celular; nenhum erro de JavaScript.
// Contraprova: contra o origin/main (ARQ=public/_base_chk.html) falha logo na espera, porque lá
// não existe _utensPartesParte.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 500)); };

async function abrir(browser, largura, comPartes) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: largura, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await ctx.addInitScript((comPartes) => { try {
    localStorage.setItem('gn_chk_page_ver', '9999');
    // O _env deixa toda suíte com a tela de antes ('antigo'); esta mede a nova, que é o padrão do app.
    if (comPartes) localStorage.removeItem('gn_ut_partes'); else localStorage.setItem('gn_ut_partes', 'antigo');
  } catch (e) {} }, comPartes);
  await ctx.route('**/rest/v1/**', r => {
    if (r.request().method() !== 'GET') return r.fulfill({ status: 204, body: '' });
    r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + ARQ);
    try {
      await page.waitForFunction(() => { try {
        return typeof renderUtensilios === 'function' && typeof CARNES_DEF !== 'undefined' && typeof state === 'object' && state !== null
          && typeof _utensPartesParte === 'function';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 3) throw e; }
  }
  return { ctx, page, erros };
}

const T = 'Utensílio / Louça';
const montar = (page, loja) => page.evaluate(({ T, loja }) => {
  LOJA = loja || 'Bangu'; usuarioLogado = { id: 1, nome: 'Bangu Loja', cargo: 'gerente', loja: 'BANGU' };
  autoSave = () => {}; _debouncedSaveAll = () => {}; showToast = () => {};
  // Sem login o app fica na tela de entrada: mostra só a aba (como as outras suítes de
  // Utensílios), pra poder medir a largura e digitar.
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  const tab = document.getElementById('tab-utensilios'); tab.classList.add('active');
  for (let e = tab; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).display === 'none') e.style.setProperty('display', 'block', 'important');
  state.manutencao = [
    { id: 101, tipo: T, situacao: 'Quebrou', qtd: '3', descricao: 'Copo refrigerante', status: 'Pendente', confirmado_loja: false, setor: 'Salão', motivo: 'Caiu no salão', saldo_aplicado: true, saldo_chave: 'copo refrigerante' },
    { id: 102, tipo: T, situacao: 'Quebrou', qtd: '2', descricao: 'Taça da cocada', status: 'Pendente', confirmado_loja: false, setor: 'Salão' },
    { id: 103, tipo: T, situacao: 'Quebrou', qtd: '1', descricao: 'Prato executivo', status: 'Resolvido', confirmado_loja: false, setor: 'Cozinha', saldo_aplicado: true },
    { id: 104, tipo: T, situacao: 'Quebrou', qtd: '', descricao: '', status: 'Pendente', confirmado_loja: false, setor: 'Salão' },
    { id: 105, tipo: T, situacao: 'Quebrou', qtd: '1', descricao: 'Garfo', status: 'Resolvido', confirmado_loja: true, setor: 'Salão', saldo_aplicado: true },
    { id: 201, tipo: 'Equipamento', descricao: 'Freezer', status: 'Pendente' }];
  state.utensiliosSaldo = {
    'copo refrigerante': { nome: 'Copo refrigerante', qtd: 121, atualizado_em: '2026-12-11T14:22:31Z', atualizado_por: 'Vitória' },
    'taca da cocada': { nome: 'Taça da cocada', qtd: 2, atualizado_em: '2026-12-06T23:52:48Z', atualizado_por: 'Marlon' },
    'garfo': { nome: 'Garfo', qtd: 351, atualizado_em: '2026-11-01T16:20:20Z', atualizado_por: 'Vitória', entradas: [{ qtd: 12, em: '2026-12-10T10:00:00Z', assinado_por: 'Ana' }] } };
  _utensQuebrasRows = [];
  renderUtensilios();
}, { T, loja });

const toca = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('não achei ' + s); e.click(); }, sel);
const visivel = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; }, sel);
const texto = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, sel);

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });

  // ══ Celular, tela nova ═══════════════════════════════════════════════════════════════════
  {
    const { ctx, page, erros } = await abrir(browser, 390, true);
    await montar(page); await page.waitForTimeout(100);
    const on = await page.evaluate(() => document.getElementById('tab-utensilios').classList.contains('utp-on'));
    check('celular: tela em três partes ligada', on);
    check('três círculos visíveis', await page.locator('#utp-portas .utp-porta').count() === 3 && await visivel(page, '#utp-q'));
    check('botões e parágrafo de antes escondidos', !(await visivel(page, '#utens-btn-quebra')) && !(await visivel(page, '#utens-portas + div')));
    const seg = await texto(page, '#utp-seg');
    check('chave: 4 esperando, 3 no saldo, Quebras', /4 ?Esperando/.test(seg) && /3 ?Saldo/.test(seg) && /Quebras/.test(seg), seg);
    const hero = await texto(page, '#utp-hero-esp');
    check('número grande: 5 peças esperando, 1 resolvida pra confirmar', /^5\s*peças esperando reposição/.test(hero) && /1 resolvida pra confirmar/.test(hero), hero);
    check('um aviso: 2 peças não descontadas', /2 peças ainda não descontadas/.test(await texto(page, '#utp-aviso')));
    const ordem = await page.evaluate(() => [...document.querySelectorAll('#utp-corpo [data-utp-item]')].map(b => b.getAttribute('data-utp-item')).join());
    check('linhas: completar, confirmar, depois as outras; concluída fora', ordem === '104,103,101,102', ordem);
    check('lançamento incompleto já aberto', await page.locator('[data-utp-item="104"]').getAttribute('aria-expanded') === 'true');
    check('lista de cartões de antes escondida', !(await visivel(page, '#utens-lista')));

    await toca(page, '[data-utp-item="102"]');
    const card = await page.evaluate(() => { const n = document.querySelector('[data-utp-item="102"]').nextElementSibling; return n && n.classList.contains('utp-x') ? n.textContent : ''; });
    check('tocar na linha abre o cartão de sempre (Descontar, Foto, Resolver)', /Descontar agora/.test(card) && /foto/i.test(card) && /Resolver/.test(card), card);

    await toca(page, '#utp-q'); await page.waitForTimeout(50);
    check('Quebrou abre o formulário de sempre e fica marcado', await visivel(page, '#utens-form-quebra') && await page.locator('#utp-q.ativa').count() === 1);
    await toca(page, '#utp-c'); await page.waitForTimeout(50);
    check('Contar troca pelo formulário de contagem', !(await page.locator('#utens-form-quebra').count()) && /Contar peça/.test(await texto(page, '#utens-contar')) && await page.locator('#utp-c.ativa').count() === 1);
    await toca(page, '#utp-e'); await page.waitForTimeout(50);
    check('Chegou abre a entrada com assinatura', /Chegou peça/.test(await texto(page, '#utens-entrada')) && await page.locator('#utens-entrada-ass-senha').count() === 1 && await page.locator('#utp-e.ativa').count() === 1);
    await page.evaluate(() => _utensEntradaCancelar()); await page.waitForTimeout(30);
    check('cancelar desmarca o círculo', await page.locator('#utp-portas .ativa').count() === 0);

    await toca(page, '[data-utp-parte="sal"]');
    const sal = await page.evaluate(() => [...document.querySelectorAll('#utp-corpo [data-utp-peca]')].map(r => r.getAttribute('data-utp-peca')).join());
    check('saldo do menor para o maior', sal === 'taca da cocada,copo refrigerante,garfo', sal);
    check('gerente não vê corrigir', await page.locator('[data-utp-corrigir]').count() === 0);
    await page.evaluate(() => { const i = document.getElementById('utp-busca'); i.focus(); i.value = 'taça'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    const vis = await page.evaluate(() => [...document.querySelectorAll('#utp-corpo [data-utp-peca]')].filter(r => getComputedStyle(r).display !== 'none').length);
    check('busca filtra e o campo continua com o foco', vis === 1 && await page.evaluate(() => document.activeElement && document.activeElement.id === 'utp-busca'), vis);
    await page.evaluate(() => document.getElementById('utp-busca').blur()); await page.waitForTimeout(50);
    await page.evaluate(() => { usuarioLogado = Object.assign({}, usuarioLogado || {}, { cargo: 'supervisor' }); renderUtensilios(); });
    check('supervisão vê corrigir', await page.locator('[data-utp-corrigir]').count() > 0);

    await toca(page, '[data-utp-parte="qb"]');
    check('Quebras: total de 30 dias', /peças? quebr\w+ em 30 dias/.test(await texto(page, '#utp-hero-qb')), await texto(page, '#utp-corpo'));

    const larg = await page.evaluate(() => {
      const t = document.getElementById('tab-utensilios');
      return [...t.querySelectorAll('#utp-portas, #utp-seg, #utp-corpo, #utp-corpo *')].reduce((m, e) => Math.max(m, e.getBoundingClientRect().right), 0);
    });
    check('nada da tela nova passa da largura do celular', larg <= 391, larg);
    check('badge da aba igual (4 pendentes)', /4/.test(await texto(page, '#tab-btn-utensilios')));

    // Mesma guarda da lista de antes (e2e_redesenho_fundo): a lista oficial chegando não apaga
    // o que está sendo digitado aqui (busca ou cartão aberto de lançamento antigo).
    await toca(page, '[data-utp-parte="esp"]');
    await page.evaluate(() => { document.getElementById('utp-corpo').insertAdjacentHTML('beforeend', '<input id="cont-teste" type="number">'); document.getElementById('cont-teste').focus(); });
    await page.keyboard.type('7');
    await page.evaluate(() => carregarManutOficial()); await page.waitForTimeout(250);
    const u = await page.evaluate(() => { const i = document.getElementById('cont-teste'); return { existe: !!i, v: i && i.value, foco: document.activeElement === i }; });
    check('a lista oficial chegando não apaga o que está sendo digitado', u.existe && u.v === '7' && u.foco, JSON.stringify(u));
    await page.evaluate(() => document.getElementById('cont-teste').blur()); await page.waitForTimeout(100);
    check('…e a tela é refeita quando a pessoa sai do campo', await page.evaluate(() => !document.getElementById('cont-teste')));

    await montar(page, 'Maglia'); await page.waitForTimeout(50);
    check('Maglia: sem o círculo Chegou', await page.locator('#utp-portas .utp-porta').count() === 2 && await page.locator('#utp-e').count() === 0);

    await page.evaluate(() => { LOJA = 'Bangu'; state.manutencao = []; renderUtensilios(); _utensPartesParte('esp'); });
    check('vazio: nada esperando reposição', /nada esperando reposição/.test(await texto(page, '#utp-corpo')));
    check('nenhum erro de JavaScript (celular)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ══ Desligado ═══════════════════════════════════════════════════════════════════════════
  for (const [nome, largura, com] of [['gn_ut_partes = antigo', 390, false], ['computador', 1280, true]]) {
    const { ctx, page, erros } = await abrir(browser, largura, com);
    await montar(page); await page.waitForTimeout(80);
    const on = await page.evaluate(() => document.getElementById('tab-utensilios').classList.contains('utp-on'));
    check(nome + ': tela de antes', !on && await page.locator('#utens-lista .card').count() >= 4 && !(await visivel(page, '#utp-portas')));
    check(nome + ': nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})().catch(err => { console.log('FALHOU: ' + (err && err.stack || err)); process.exit(1); });
