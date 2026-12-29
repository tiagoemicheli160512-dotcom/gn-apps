// Caixa: qual prato foi cancelado, se ficou pronto, e o prato que voltou ou foi refeito (29/12/2026, gn-caixa-prato.js).
const C = require('../_env'); const { chromium } = require('playwright');
const ARQ = process.env.ARQ || C.pub('gn-caixa.html');
let ok = 0, falhou = 0; const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); c ? ok++ : falhou++; };
const CAD = [{ id: 'p2', grupo: 'prato', nome: 'BAIAO DE DOIS P2', ativo: true, gramas: { carne_sol: 400 } }, { id: 'pic', grupo: 'prato', nome: 'BAIAO DE DOIS COM PICANHA P2', ativo: true, gramas: { picanha: 400 } },
  { id: 'til', grupo: 'cardapio', nome: 'TILÁPIA CROCANTE', ativo: true, gramas: {} }, { id: 'velho', grupo: 'prato', nome: 'BAIAO ANTIGO', ativo: false, gramas: {} }, { id: 'coca', grupo: 'coca', nome: 'Coca-Cola lata', ativo: true }];
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM }); const erros = [];
  async function abrir(w, op = {}) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true }), g = { canc: [], ref: [], del: [], cai: false };
    await ctx.route('**/rest/v1/**', async r => {
      const u = r.request().url(), m = r.request().method(), d = r.request().postDataJSON && r.request().postData() ? JSON.parse(r.request().postData()) : null, j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/verificar_login/.test(u)) return j([{ id: 1, nome: 'Rafael', cargo: 'gerente', loja: 'BANGU' }]);
      if (/gn_vendidos_itens/.test(u)) return op.semCardapio ? r.abort() : j(CAD);
      if (/rpc\/gn_caixa_gravar/.test(u)) {
        const a = d.p_tabela === 'gn_caixa_refeito' ? g.ref : g.canc;
        if (d.p_acao === 'DELETE') { g.del.push(d.p_id); return j([{ id: d.p_id }]); }
        if (d.p_acao === 'POST') { a.push(d.p_dados); if (g.cai) return r.abort(); return j([d.p_dados]); }
        return j([]);
      }
      return m === 'GET' ? j([]) : r.fulfill({ status: 401, contentType: 'application/json', body: '{"code":"42501"}' });
    });
    const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('file://' + ARQ); await p.waitForFunction(() => { try { return typeof renderTudo === 'function' && !!S; } catch (e) { return false; } });
    p.montar = (loja, consulta) => p.evaluate(([lj, cons]) => {
      window.gnCrachaDe = () => '00000000-0000-0000-0000-000000000001';
      S.user = { id: 1, nome: 'Ana', cargo: 'caixa' }; S.loja = lj; S.turnoSel = 'NOITE'; S.modoConsulta = !!cons;
      S.fech = { id: 'f-' + lj + (cons ? 'c' : ''), loja: lj, data: '2026-12-29', turno: 'NOITE', status: 'ABERTO', suprimento_inicial: 700, repique: 0 };
      S.comprovantes = []; S.saidas = []; S.supr = []; S.notas10 = []; S.cancel = []; S.transf = []; S.refeito = cons ? [{ id: 'x', itens: [{ id: 'p2', nome: 'BAIAO DE DOIS P2', q: 1 }], motivo: 'Saiu errado' }] : [];
      document.querySelectorAll('.pane').forEach(x => x.classList.add('hidden')); ['pane-fechar', 'app'].forEach(i => document.getElementById(i).classList.remove('hidden'));
      ['telaLogin', 'telaTurno'].forEach(i => { const e = document.getElementById(i); if (e) e.classList.add('hidden'); }); renderTudo();
    }, [loja, consulta]);
    await p.montar('BANGU'); await p.waitForTimeout(300);
    p.base = async () => { await p.fill('#cancelVal', '136,99'); await p.selectOption('#cancelCategoria', 'Cliente desistiu'); await p.fill('#cancelMotivo', 'Cliente foi embora antes de comer'); await p.fill('#cancelAutorNome', 'rafael'); await p.fill('#cancelAutorSenha', 'x'); };
    p.mais = async () => { await p.click('#secCancel .btn-add'); await p.waitForTimeout(250); };
    return { ctx, p, g };
  }
  for (const w of [320, 390]) {
    const { ctx, p, g } = await abrir(w);
    if (!(await p.locator('#cxp-busca-c').count())) { check('a pergunta do prato existe', false); await ctx.close(); continue; }
    await p.base(); await p.mais();
    check(w + ': sem dizer o prato, não grava e diz o que falta', !g.canc.length && /qual prato/.test(await p.innerText('#cancelMsg')));
    await p.fill('#cxp-busca-c', 'baiao pic'); check(w + ': acha pelo pedaço do nome', (await p.locator('#cxp-sug-c button').allInnerTexts()).join() === 'BAIAO DE DOIS COM PICANHA P2');
    await p.fill('#cxp-busca-c', 'baião'); check(w + ': acento não atrapalha e prato fora do cardápio não aparece', (await p.locator('#cxp-sug-c button').count()) === 2);
    await p.evaluate(() => renderTudo()); check(w + ': a atualização de 30 s não apaga o que está digitado', (await p.inputValue('#cxp-busca-c')) === 'baião');
    await p.locator('#cxp-sug-c button', { hasText: 'DOIS P2' }).tap(); await p.locator('#cancelPrato [data-cxp=mais]').tap();
    await p.mais(); check(w + ': sem dizer se ficou pronto, também não grava', !g.canc.length && /ficar pronto/.test(await p.innerText('#cancelMsg')));
    await p.locator('#cancelPrato [data-v="1"]').tap(); check(w + ': diz qual carne entra no controle', /perda de carne de sol/.test(await p.innerText('#cancelPrato')));
    check(w + ': nada passa da largura da tela', await p.evaluate(() => [...document.querySelectorAll('#secCancel *,#secRefeito *')].every(e => !e.offsetWidth || e.getBoundingClientRect().right <= innerWidth + 1)));
    await p.mais();
    check(w + ': grava prato, quantidade e que ficou pronto', g.canc.length === 1 && JSON.stringify(g.canc[0].itens) === '[{"id":"p2","nome":"BAIAO DE DOIS P2","q":2}]' && g.canc[0].ficou_pronto === true && g.canc[0].valor === 136.99, g.canc);
    check(w + ': a lista mostra o prato e o campo volta vazio', /2 × BAIAO DE DOIS P2 \(ficou pronto\)/.test(await p.innerText('#listaCancel')) && (await p.locator('#cancelPrato [data-cxp=mais]').count()) === 0);
    await p.base(); await p.locator('[data-cxp=nada]').tap(); await p.mais();
    check(w + ': bebida ou couvert grava sem prato', g.canc.length === 2 && JSON.stringify(g.canc[1].itens) === '[]' && g.canc[1].ficou_pronto === null, g.canc[1]);
    // Prato que voltou ou foi refeito
    await p.locator('[data-cxp=abrir]').tap(); await p.locator('[data-cxp=gravar]').tap();
    check(w + ': refeito sem prato avisa', /Falta dizer qual prato/.test(await p.innerText('#cxp-msg')) && !g.ref.length);
    await p.fill('#cxp-busca-r', 'picanha'); await p.locator('#cxp-sug-r button').first().tap(); await p.locator('[data-m="Caiu ou queimou"]').tap();
    await p.fill('#cxp-obs', 'caiu na entrega'); await p.evaluate(() => renderTudo()); check(w + ': o detalhe digitado não some na atualização', (await p.inputValue('#cxp-obs')) === 'caiu na entrega');
    g.cai = true; await p.locator('[data-cxp=gravar]').tap(); await p.waitForTimeout(400);
    check(w + ': internet caiu: diz que não gravou e guarda o preenchido', /Não consegui gravar/.test(await p.innerText('#cxp-msg')) && /PICANHA/.test(await p.innerText('#refeitoForm')));
    g.cai = false; await p.locator('[data-cxp=gravar]').tap(); await p.waitForTimeout(400);
    check(w + ': tentar de novo leva o mesmo número, então não dobra', g.ref.length >= 2 && new Set(g.ref.map(x => x.id)).size === 1 && g.ref[0].motivo === 'Caiu ou queimou: caiu na entrega' && g.ref[0].registrado_por === 'Ana', g.ref);
    check(w + ': aparece na lista uma vez', (await p.locator('#listaRefeito .linha-item').count()) === 1);
    check(w + ': relatório do caixa leva os dois', await p.evaluate(() => { const t = _txtCancelamentos(); return /2 × BAIAO DE DOIS P2 \(ficou pronto\)/.test(t) && /PRATOS QUE VOLTARAM OU FORAM REFEITOS \(1\)/.test(t); }));
    check(w + ': total cancelado e fechamento não mudam por causa do refeito', await p.evaluate(() => Math.abs(cancelTotal() - 273.98) < 0.001 && !cancelamentoPendente()));
    if (process.env.PRINT) await p.locator('#secCancel').screenshot({ path: process.env.PRINT + w + '.png' });
    await p.locator('#listaRefeito [data-cxp=apagar]').tap(); await p.waitForTimeout(250); check(w + ': dá para excluir', g.del.length === 1 && !(await p.locator('#listaRefeito .linha-item').count()));
    if (w === 390) {
      await p.fill('#cxp-busca-c', 'tila'); await p.locator('#cxp-sug-c button').tap(); await p.montar('CAXIAS'); await p.waitForTimeout(150);
      check('trocar de caixa não leva o prato escolhido no outro', !/TILÁPIA/.test(await p.innerText('#cancelPrato')));
      await p.montar('BANGU', true); check('caixa fechado: só mostra, sem botão', /BAIAO DE DOIS P2/.test(await p.innerText('#listaRefeito')) && !(await p.locator('#secRefeito button:visible, #cancelPrato button:visible').count()));
      await p.montar('MAGLIA'); check('Maglia não vê', !(await p.locator('#secRefeito').isVisible()) && !(await p.innerHTML('#cancelPrato')));
    }
    await ctx.close();
  }
  const { ctx, p, g } = await abrir(390, { semCardapio: true }); await p.base(); await p.mais();
  check('sem o cardápio (internet), o cancelamento é lançado como antes', g.canc.length === 1 && !('itens' in g.canc[0]), g.canc); await ctx.close();
  check('sem erro de JavaScript', !erros.length, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})();
