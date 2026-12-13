// "Pode fazer sim ... criar a pergunta" (13/12/2026).
//
// O Norte Shopping fechou 10, 11 e 12/12 sem lançar a bandeira Online, e o relatório do
// WhatsApp saiu com "Delivery: R$ 0,00". Pelas fotos do sistema, 10 e 11/12 tinham
// "Pagamento online" (R$ 219,81 e R$ 999,14); 12/12 não tinha nenhum. Pelo banco não dava
// pra separar os dois casos: zero lançado e "não teve" eram a mesma linha em branco.
//
// A regra é a mesma do "dia sem nota sem 10%": ou o iFood/Online está lançado, ou alguém
// assina (nome + senha conferidos) que não houve. Esta suíte dirige o caminho de verdade
// (clica, preenche, chama fecharCaixa) e olha o efeito: o PATCH, o texto, a trava.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ || CAMINHOS.pub('gn-caixa.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  const patches = [], comps = [], tentativas = [];
  await ctx.route('**/rest/v1/**', async r => {
    const req = r.request(), url = req.url(), metodo = req.method();
    if (/rpc\/verificar_login/.test(url)) {
      const b = JSON.parse(req.postData() || '{}');
      tentativas.push({ nome: b.p_nome, app: b.p_app });
      if (b.p_nome === 'gerente1' && b.p_senha === 'certa')
        return r.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify([{ id: 1, nome: 'Rafael Lima', cargo: 'gerente', loja: 'NORTE SHOPPING' }]) });
      if (b.p_nome === 'caixa1' && b.p_senha === 'certa')
        return r.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify([{ id: 2, nome: 'Ana Souza', cargo: 'caixa', loja: 'NORTE SHOPPING' }]) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    if (/gn_caixa_fechamento/.test(url) && metodo === 'PATCH') {
      patches.push(JSON.parse(req.postData() || '{}'));
      return r.fulfill({ status: 204, body: '' });
    }
    if (/gn_caixa_comprovante/.test(url) && metodo === 'POST') {
      const body = JSON.parse(req.postData() || '{}');
      comps.push(body);
      return r.fulfill({ status: 201, contentType: 'application/json',
        body: JSON.stringify([{ id: 'comp-' + comps.length, ...body }]) });
    }
    r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try {
    return typeof renderTudo === 'function' && typeof S === 'object' && S !== null
        && typeof renderSemDelivery === 'function' && typeof fecharCaixa === 'function';
  } catch (e) { return false; } }, { timeout: 20000 });

  const montar = (loja, turno, data, comprovantes, extra) => page.evaluate(({ lj, tn, dt, cp, ex }) => {
    S.user = { nome: 'Tiago', cargo: 'gerente' };
    S.loja = lj; S.turnoSel = tn; S.modoConsulta = false;
    S.fech = Object.assign({ id: 'fech-1', loja: lj, data: dt, turno: tn,
      status: 'ABERTO', operador: 'Tiago', suprimento_inicial: 700, repique: 0 }, ex || {});
    S.comprovantes = cp || []; S.saidas = []; S.supr = []; S.notas10 = []; S.cancel = []; S.transf = [];
    document.querySelectorAll('.pane').forEach(p => p.classList.remove('hidden'));
    document.getElementById('app').classList.remove('hidden');
    document.getElementById('telaLogin')?.classList.add('hidden');
    document.getElementById('telaTurno')?.classList.add('hidden');
    renderTudo(); renderPreFechamento();
  }, { lj: loja, tn: turno, dt: data, cp: comprovantes, ex: extra });
  const limpar = () => { patches.length = 0; comps.length = 0; tentativas.length = 0; };
  const box = () => page.locator('#semDeliveryBox');
  const txtBox = async () => (await box().textContent()) || '';
  const erroFechar = async () => { await page.evaluate(() => { try { fecharCaixa(); } catch (e) {} });
    await page.waitForTimeout(250); return (await page.locator('#fecharErro').textContent()) || ''; };
  const textoWA = () => page.evaluate(() => _buildTextoCaixa(true));
  const linhaChk = () => page.evaluate(() => {
    const l = [...document.querySelectorAll('#preFecharCheck div')]
      .filter(d => /display:flex/.test(d.getAttribute('style') || ''))
      .find(d => /Delivery/.test(d.textContent));
    return l ? { txt: l.textContent.trim(), ok: /var\(--ok\)/.test(l.getAttribute('style') || '') } : null;
  });
  const CARTAO = [{ id: 'c1', bandeira: 'Pix', valor: 1069.44 }];

  // ══ 1. NOITE DO NORTE SEM DELIVERY: PERGUNTA E TRAVA ═════════════════════════════
  await montar('NORTE SHOPPING', 'NOITE', '2026-12-14', CARTAO);
  await page.waitForTimeout(250);
  limpar();
  check('sem iFood/Online lançado, o bloco "nenhum delivery lançado" aparece',
    await box().isVisible() && /Nenhum delivery lançado/.test(await txtBox()), await txtBox());
  check('e mora na aba Fechar, junto da Conferência por Bandeira',
    await page.evaluate(() => !!document.querySelector('#pane-fechar #secConfBandeiras #semDeliveryBox')));
  check('e explica que o "Pagamento online" do sistema vai na bandeira Online',
    /Pagamento online/.test(await txtBox()) && /Online/.test(await txtBox()));
  check('cabe na largura do aparelho a 390px', await box().evaluate(el => {
    const r = el.getBoundingClientRect(); return r.width > 100 && r.left >= 0 && r.right <= innerWidth + 1; }));
  const e1 = await erroFechar();
  check('sem delivery e sem declaração, o fechamento é barrado por isso', /Delivery:/.test(e1), e1);
  const c0 = await linhaChk();
  check('e o pré-fechamento mostra a pendência em aberto',
    c0 && /Delivery do dia respondido/.test(c0.txt) && c0.ok === false, JSON.stringify(c0));
  check('o relatório do WhatsApp avisa que não há lançamento nem declaração',
    /Delivery: R\$\s?0,00 — nenhum lançado e sem declaração/.test(await textoWA()), await textoWA());

  // ══ 2. ASSINATURA: SENHA ERRADA E CARGO SEM PERMISSÃO NÃO GRAVAM ═════════════════
  await page.fill('#semDeliveryResp', 'gerente1');
  await page.fill('#semDeliverySenha', 'errada');
  await page.click('#semDeliveryBox .btn-add');
  await page.waitForTimeout(350);
  check('senha errada não grava', patches.length === 0
    && /incorret/i.test(await page.locator('#semDeliveryMsg').textContent()));
  await page.fill('#semDeliveryResp', 'caixa1');
  await page.fill('#semDeliverySenha', 'certa');
  await page.click('#semDeliveryBox .btn-add');
  await page.waitForTimeout(350);
  check('quem não tem cargo pra assinar também não grava', patches.length === 0
    && /cargo/i.test(await page.locator('#semDeliveryMsg').textContent()));

  // ══ 3. ASSINADO: GRAVA O NOME CONFERIDO E DESTRAVA ═══════════════════════════════
  limpar();
  await page.fill('#semDeliveryResp', 'gerente1');
  await page.fill('#semDeliverySenha', 'certa');
  await page.click('#semDeliveryBox .btn-add');
  await page.waitForTimeout(450);
  check('com nome e senha válidos, grava a declaração no fechamento',
    patches.length === 1 && !!patches[0].sem_delivery_em, JSON.stringify(patches));
  check('com o nome que a senha devolveu, não o digitado',
    patches[0] && patches[0].sem_delivery_por === 'Rafael Lima', JSON.stringify(patches[0]));
  check('a senha é conferida como assinatura de "sem delivery"',
    tentativas.some(t => t.app === 'gn-caixa:sem-delivery'), JSON.stringify(tentativas));
  check('a tela mostra quem declarou', /Dia sem delivery/.test(await txtBox()) && /Rafael Lima/.test(await txtBox()));
  check('e o fechamento não é mais barrado por delivery', !/Delivery:/.test(await erroFechar()));
  const c1 = await linhaChk();
  check('o pré-fechamento mostra a pendência resolvida', c1 && c1.ok === true, JSON.stringify(c1));
  check('o relatório do WhatsApp diz quem declarou',
    /dia sem delivery, declarado por Rafael Lima/.test(await textoWA()), await textoWA());

  // ══ 4. LANÇAR ONLINE DESFAZ A DECLARAÇÃO ═════════════════════════════════════════
  limpar();
  await page.evaluate(() => { S.bandAtiva = 'Online'; $('modalVal').value = '219,81'; return confirmarBand(); });
  await page.waitForTimeout(500);
  check('lançar Online grava o comprovante', comps.length === 1 && comps[0].bandeira === 'Online', JSON.stringify(comps));
  check('e desfaz o "dia sem delivery" no servidor',
    patches.some(p => p.sem_delivery_por === null) && await page.evaluate(() => !S.fech.sem_delivery_por), JSON.stringify(patches));
  check('o bloco some, pra não convidar contradição', (await txtBox()).trim() === '');
  const c2 = await linhaChk();
  check('o pré-fechamento mostra o delivery lançado com o valor',
    c2 && /Delivery lançado \(R\$\s?219,81\)/.test(c2.txt) && c2.ok === true, JSON.stringify(c2));
  check('o relatório traz o valor sem nenhum aviso',
    /Delivery: R\$\s?219,81\n/.test(await textoWA()), await textoWA());

  // ══ 5. QUEM NÃO É COBRADO ════════════════════════════════════════════════════════
  await montar('NORTE SHOPPING', 'DIA', '2026-12-14', CARTAO);
  await page.waitForTimeout(200);
  check('Norte, caixa do DIA: não pergunta (o delivery vai no caixa da noite)',
    (await txtBox()).trim() === '' && !/Delivery:/.test(await erroFechar()));
  await montar('NOVA AMERICA', 'DIA', '2026-12-14', CARTAO);
  await page.waitForTimeout(200);
  check('outra loja, caixa do DIA (único do dia): pergunta normal',
    /Nenhum delivery lançado/.test(await txtBox()) && /Delivery:/.test(await erroFechar()));
  await montar('MAGLIA', 'NOITE', '2026-12-14', CARTAO);
  await page.waitForTimeout(200);
  check('Maglia não é cobrada (o pedido não citou ela)',
    (await txtBox()).trim() === '' && !/Delivery:/.test(await erroFechar()));
  await montar('NORTE SHOPPING', 'NOITE', '2026-12-10', CARTAO, { status: 'FECHADO' });
  await page.waitForTimeout(200);
  check('caixa de antes da regra, reimpresso, não ganha a linha de "sem declaração"',
    !/sem declaração de "dia sem delivery"/.test(await textoWA()), await textoWA());
  await montar('BANGU', 'NOITE', '2026-12-14', CARTAO.concat([{ id: 'c2', bandeira: 'IFOOD', valor: 50 }]));
  await page.waitForTimeout(200);
  check('com iFood lançado, nada a declarar', (await txtBox()).trim() === '' && !/Delivery:/.test(await erroFechar()));

  check('nenhum erro de JavaScript na página', erros.length === 0, erros.join(' | '));
  console.log(`\n${ok} OK, ${falhou} FALHOU`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
