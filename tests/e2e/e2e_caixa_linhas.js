// Caixa › Fechar no celular em linhas que abrem (gn-caixa-linhas.js, 01/01/2027).
// Pedido do Tiago: prévia aprovada com "Pode fazer. Com opção de usar como era". Cobra:
//  - o mesmo fechamento, feito pela tela nova e pela antiga, grava EXATAMENTE as mesmas coisas e dá o mesmo texto de WhatsApp;
//  - o que falta é a mesma conta do Pré-fechamento e do selo do menu; com pendência o fecharCaixa() barra igual, e nada é gravado;
//  - uma linha aberta por vez; redesenhar a tela (a cada 30 s) não fecha a linha nem apaga o que está sendo digitado;
//  - a diferença fica à vista com a linha fechada; quem barra o fechamento (repique, total fora do normal, sobra de dinheiro) abre a linha certa;
//  - "Usar o Fechar como era" volta na hora, com todos os blocos no lugar de antes, e fica guardado no aparelho;
//  - consulta e computador iguais; cabe em 320, 360 e 412 px, alvos de toque de 44 px; nenhum erro de JavaScript.
// Contraprova: contra o Caixa anterior (ARQ_CAIXA=...) falha na primeira linha: não existe _cxLinhas. Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_CAIXA || C.pub('gn-caixa.html'), FOTOS = process.env.GN_FOTOS, TOM = process.env.GN_TOM;
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 1800)); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const ESCONDE = '#loginOverlay,#telaLogin,#telaBloqueioCaixa,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-vendahist-faixa,#toast{display:none!important}*{transition:none!important;animation:none!important}';

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  // Um banco de mentira que guarda o que é gravado: a mesma leitura volta depois, como no app de verdade.
  async function abrir(w, h, o) {
    o = o || {}; const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 768, isMobile: !!o.movel, deviceScaleFactor: FOTOS ? 2 : 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await C.fixarRelogio(ctx, '2026-12-19T22:30:00-03:00');
    const T = { gn_caixa_fechamento: [Object.assign({ id: 'f1', loja: 'NORTE SHOPPING', data: '2026-12-19', turno: 'NOITE', status: 'ABERTO', operador: 'Felix', suprimento_inicial: 700, repique: null, conferencia_loja: {} }, o.fech)],
      gn_caixa_comprovante: [['Pix', 2495.84], ['Dinheiro', 117.07], ['IFOOD', 187.47]].map((x, i) => ({ id: 'c' + i, fechamento_id: 'f1', bandeira: x[0], valor: x[1] })),
      gn_caixa_despesa: [{ id: 's1', fechamento_id: 'f1', categoria: 'outros', nome: 'PASSAGEM', valor: 20, foto: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', paga_dinheiro: true }] }, escritas = [];
    await ctx.route(u => !/^file:/.test(u.href) && !/^(data|blob):/.test(u.href), r => {
      const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), j = (x, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/storage\/v1/.test(u)) { if (m !== 'GET') escritas.push(m + ' foto'); return j({ Key: 'x' }); }
      if (!/rest\/v1/.test(u)) return r.abort();
      const t = (/rest\/v1\/([^?]+)/.exec(u) || [])[1], idq = (/[?&]id=eq\.([^&]+)/.exec(u) || [])[1], corpo = (() => { try { return q.postDataJSON(); } catch (e) { return null; } })();
      if (/rpc\/verificar_login/.test(u)) return j(corpo.p_senha === '123456' ? [{ id: 9, nome: 'Rafael Lima', cargo: 'gerente', loja: 'NORTE SHOPPING' }] : []);
      if (/^rpc\//.test(t)) return j([]);
      if (m === 'GET') { let l = T[t] || []; if (idq) l = l.filter(x => x.id === idq); const f = (/fechamento_id=eq\.([^&]+)/.exec(u) || [])[1]; if (f) l = l.filter(x => x.fechamento_id === f); return j(l); }
      if (/^gn_caixa|checklist/.test(t)) escritas.push(m + ' ' + t + ' ' + JSON.stringify(corpo));
      if (m === 'PATCH') { (T[t] || []).forEach(x => { if (!idq || x.id === idq) Object.assign(x, corpo); }); return j((T[t] || []).filter(x => !idq || x.id === idq)); }
      if (m === 'POST') { const l = [].concat(corpo || []).map((x, i) => Object.assign({ id: t + (T[t] || []).length + i }, x)); T[t] = (T[t] || []).concat(l); return j(l, 201); }
      return j([]);
    });
    await C.caixaComCracha(ctx);
    await ctx.addInitScript(([g, css]) => { try { localStorage.setItem('gn_cx_menu', 'embaixo'); localStorage.setItem('gn_cx_folha', 'nova'); localStorage.setItem('gn_cx_pc', 'novo'); if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); localStorage.setItem('gn_cx_linhas', g || 'novo'); } } catch (e) {}
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, [o.chave, ESCONDE]);
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); const erros = []; p.on('pageerror', e => erros.push(String(e.message || e)));
    p.perguntas = []; p.resposta = true; p.on('dialog', d => { p.perguntas.push(d.message()); return p.resposta ? d.accept() : d.dismiss(); });
    await p.goto('file://' + ARQ);
    await p.waitForFunction(() => { try { return document.readyState === 'complete' && typeof fecharCaixa === 'function' && !!S && typeof _cxMenuIr === 'function'; } catch (e) { return false; } }, null, { timeout: 15000 });
    if (TOM) await p.evaluate(t => gnTema.escolher(t), TOM);
    await p.evaluate(([F, CO, D, consulta]) => {
      window.trioPendenteNoFechamento = async () => window.__trio || []; window.sincronizarChecklist = async () => true; window.__erroCx = []; const g = window.gnLogError; window.gnLogError = (c, e) => { window.__erroCx.push(c + ' ' + (e && e.message)); };
      S.user = { nome: 'Tiago', cargo: 'gerente' }; S.loja = 'NORTE SHOPPING'; S.turnoSel = 'NOITE'; S.modoConsulta = consulta; S.fech = F; S.comprovantes = CO; S.saidas = D; S.supr = []; S.notas10 = []; S.cancel = []; S.transf = []; S.refeito = [];
      ['telaLogin', 'telaTurno', 'telaHome'].forEach(i => { const e = document.getElementById(i); if (e) e.classList.add('hidden'); }); document.getElementById('app').classList.remove('hidden'); renderTudo(); irPara('fechar'); scrollTo(0, 0);
    }, [Object.assign({}, T.gn_caixa_fechamento[0], { sem_nota10_por: 'Rafael Lima' }), T.gn_caixa_comprovante, T.gn_caixa_despesa, !!o.consulta]);
    T.gn_caixa_fechamento[0].sem_nota10_por = 'Rafael Lima';
    await p.waitForTimeout(200); return { ctx, p, erros, escritas, T };
  }
  const foto = async (p, n) => { if (FOTOS) await p.screenshot({ path: `${FOTOS}/${TOM || 'claro'}-${n}.png` }); };
  const linha = (p, k) => p.evaluate(k => { const b = document.querySelector(`#pane-fechar .cxl-l[data-cxl="${k}"]`); return b && { ok: b.classList.contains('ok'), d: b.querySelector('.d').textContent, e: b.querySelector('.d').className.split(' ')[1] || '', ab: b.getAttribute('aria-expanded') }; }, k);
  const abertas = p => p.evaluate(() => [...document.querySelectorAll('#pane-fechar .cxl-l[aria-expanded=true]')].map(b => b.dataset.cxl).join());
  const conta = p => p.evaluate(() => [(document.querySelector('#cxl-topo .n') || {}).textContent, (document.querySelector('#cxm-menu [data-cxm=fechar] i') || {}).textContent, String(_cxFalta.pendencias().length), document.querySelectorAll('#pane-fechar .cxl-l .d.f').length + '']);
  const ve = (p, s) => p.locator(s).first().isVisible();
  const toca = async (p, s) => { await p.click(s); await p.waitForTimeout(60); };

  // Preenche e fecha o caixa inteiro. Na tela nova só anda pelos botões "Continuar" e "Próximo".
  async function fechamento(chave) {
    const t = await abrir(390, 844, { chave }), { p } = t, novo = chave === 'novo', prox = async () => { if (novo) await toca(p, '#pane-fechar .cxl-ab .cxl-px button'); };
    if (novo) await toca(p, '#cxl-topo .cxl-cta');
    await p.fill('#repiqueInput', '35,00'); await p.locator('#repiqueInput').blur(); await p.waitForTimeout(150); await foto(p, '2-repique'); await prox();
    await p.fill('#bf_feijoada_inteira', '4'); await p.fill('#bf_feijoada_meia', '2'); await p.locator('#bf_feijoada_meia').blur(); await p.waitForTimeout(120); await prox();
    await p.fill('#valorEncontrado', '97,07'); await foto(p, '3-valor'); await prox();
    await p.fill('#totalSistema', '2800,38'); await prox();
    await p.setInputFiles('#fotoSistemaInput', { name: 'f.png', mimeType: 'image/png', buffer: PNG }); await p.waitForFunction(() => !!S.fech.foto_sistema); await p.waitForTimeout(100); await foto(p, '4-foto'); await prox();
    if (novo) { check('cancelamentos abre com a pergunta, sem formulário nem senha', await ve(p, '#secCancel .cxl-q') && !(await ve(p, '#cancelVal')) && !(await ve(p, '#semCancelSenha'))); await foto(p, '5-pergunta'); await toca(p, '#secCancel [data-cxl-h=nao]'); check('"Não houve" mostra só a assinatura de sempre', await ve(p, '#semCancelSenha') && !(await ve(p, '#cancelVal'))); }
    await p.fill('#semCancelResp', 'rafael'); await p.fill('#semCancelSenha', 'errada'); await p.click('#semCancelBox .btn-add'); await p.waitForFunction(() => /incorretos/.test(document.getElementById('semCancelMsg').textContent));
    await p.fill('#semCancelSenha', '123456'); await p.click('#semCancelBox .btn-add'); await p.waitForFunction(() => !!S.fech.sem_cancelamento_por); await p.waitForTimeout(120);
    if (novo) check('assinado: linha responde "não houve" e continua com o nome à vista', (await linha(p, 'can')).d === 'não houve' && /Rafael Lima/.test(await p.innerText('#semCancelBox')), await linha(p, 'can'));
    await prox();
    if (novo) { await toca(p, '#secTransf [data-cxl-h=sim]'); check('"Houve" mostra o formulário de sempre, sem a assinatura de "não houve"', await ve(p, '#transfOrigem') && await ve(p, '#transfAutorSenha') && !(await ve(p, '#semTransfSenha'))); await foto(p, '6-houve'); }
    for (const [i, v] of [['transfOrigem', '12'], ['transfDestino', '14'], ['transfMotivo', 'cliente mudou de mesa com o consumo'], ['transfAutorNome', 'rafael'], ['transfAutorSenha', '123456']]) await p.fill('#' + i, v);
    await p.click('#secTransf .form-row .btn-add'); await p.waitForFunction(() => S.transf.length === 1); await p.waitForTimeout(120);
    if (novo) { const l = await linha(p, 'tr'); check('transferência sem a foto da comanda continua faltando, e a pergunta sai da frente', !l.ok && l.d === 'Falta' && !(await ve(p, '#secTransf .cxl-q')) && await ve(p, '#listaTransf'), l); }
    await p.evaluate(() => { S.transf[0].foto = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; renderTudo(); }); await p.waitForTimeout(80);
    if (novo) { check('com tudo respondido: "Pronto para fechar" e botão verde', /Pronto para fechar/.test(await p.innerText('#cxl-topo')) && /Tudo pronto/.test(await p.innerText('.cxl-ab .cxl-px')) && await p.evaluate(() => document.getElementById('btnFechar').classList.contains('cxl-v') && !document.getElementById('btnFechar').hasAttribute('data-falta')), await p.innerText('#cxl-topo')); await prox(); check('o último "Próximo" leva ao botão de fechar', await p.evaluate(() => { const r = document.getElementById('btnFechar').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight - 70; })); await foto(p, '7-pronto'); }
    const texto = await p.evaluate(() => _buildTextoCaixa(true));
    await p.click('#btnFechar'); await p.waitForFunction(() => S.fech.status === 'FECHADO', null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150);
    const fim = { st: await p.evaluate(() => S.fech.status), erro: await p.textContent('#fecharErro'), perguntas: p.perguntas, erros: t.erros, cx: await p.evaluate(() => window.__erroCx) };
    if (novo) { check('caixa fechado: o alto da tela diz isso e o botão vira "Reabrir caixa"', /Caixa fechado/.test(await p.innerText('#cxl-topo')) && /Reabrir/.test(await p.innerText('#btnFechar')), await p.innerText('#cxl-topo')); await foto(p, '8-fechado'); }
    await t.ctx.close(); const limpa = s => s.replace(/"\d{4}-\d\d-\d\dT[^"]*"/g, '"HORA"').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'ID').replace(/\d{13}-\w+/g, 'N');
    return { escritas: t.escritas.map(limpa), texto, fim };
  }

  const t0 = await abrir(390, 844);
  if (!(await t0.p.evaluate(() => !!window._cxLinhas))) { check('o Fechar em linhas existe neste arquivo', false); console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(1); }

  await Promise.all([(async () => {   // 1. o mesmo fechamento, nas duas telas
    const [n, a] = await Promise.all([fechamento('novo'), fechamento('antigo')]);
    check('os dois fecham o caixa', n.fim.st === 'FECHADO' && a.fim.st === 'FECHADO', [n.fim, a.fim]);
    check('gravam as mesmas coisas, na mesma ordem (' + a.escritas.length + ' gravações)', a.escritas.length > 5 && JSON.stringify(n.escritas) === JSON.stringify(a.escritas), { nova: n.escritas.filter((x, i) => x !== a.escritas[i]).map(x => x.slice(0, 260)), antiga: a.escritas.filter((x, i) => x !== n.escritas[i]).map(x => x.slice(0, 260)) });
    check('mesmo texto do WhatsApp', n.texto.length > 100 && n.texto === a.texto);
    check('mesmas perguntas do app, nenhum erro', JSON.stringify(n.fim.perguntas) === JSON.stringify(a.fim.perguntas) && !n.fim.erros.length && !a.fim.erros.length && !n.fim.cx.some(x => /linhas/.test(x)), [n.fim, a.fim]);
  })(), (async () => {   // 2. a tela
    const { p, erros, escritas, ctx } = t0;
    await foto(p, '1-abre');
    const c = await conta(p); check('o número do alto, o selo do menu e as linhas em falta são a conta do Pré-fechamento', c[0] === '7' && c.every(x => x === c[0]), c);
    check('o que falta não aparece duas vezes: cartão e Pré-fechamento antigos saem da vista', !(await ve(p, '#cxm-falta')) && !(await ve(p, '#preFecharCheck')));
    const alto = await p.evaluate(() => document.documentElement.scrollHeight), era = await p.evaluate(() => { localStorage.setItem('gn_cx_linhas', 'antigo'); _cxLinhas.atualizar(); const h = document.documentElement.scrollHeight; localStorage.setItem('gn_cx_linhas', 'novo'); _cxLinhas.atualizar(); return h; });
    check('a tela fica com menos de duas alturas de celular', alto <= 1688 && era - alto > 2500, [alto, era]);
    check('abre tudo fechado, com o nome e a resposta de cada um', (await abertas(p)) === '' && !(await ve(p, '#valorEncontrado')) && (await linha(p, 'del')).d === 'R$ 187,47' && (await linha(p, 'dez')).d === 'não houve');
    // fechar com pendência
    await toca(p, '#btnFechar'); await p.waitForTimeout(150);
    check('fechar com pendência: a mesma lista de obrigatórios, e nada gravado', /Preencha os campos obrigatórios/.test(await p.innerText('#fecharErro')) && /Total Real do Sistema/.test(await p.innerText('#fecharErro')) && !escritas.length && await ve(p, '#fecharErro'), escritas); await foto(p, '9-barrado');
    // uma por vez, e o redesenho de 30 s
    await toca(p, '[data-cxl=cx]'); await toca(p, '[data-cxl=sis]'); check('uma aberta por vez', (await abertas(p)) === 'sis' && !(await ve(p, '#valorEncontrado')) && await ve(p, '#totalSistema'), await abertas(p));
    await p.click('#totalSistema'); await p.keyboard.type('2810,'); await p.evaluate(() => { renderTudo(); renderFechar(); }); await p.keyboard.type('38'); await p.waitForTimeout(80);
    check('a tela se redesenhar não fecha a linha nem perde o que está sendo digitado', (await p.inputValue('#totalSistema')) === '2810,38' && (await abertas(p)) === 'sis' && await p.evaluate(() => document.activeElement.id === 'totalSistema'), await p.inputValue('#totalSistema'));
    await toca(p, '[data-cxl=sis]'); let l = await linha(p, 'sis'); check('a diferença do sistema fica em vermelho com a linha fechada', (await abertas(p)) === '' && l.ok && l.e === 'e' && l.d === 'Falta R$ 10,00', l);
    await toca(p, '[data-cxl=cx]'); await p.fill('#valorEncontrado', '100,07'); l = await linha(p, 'cx'); check('sobra de dinheiro também', l.e === 'e' && l.d === 'Sobra R$ 3,00', l);
    await p.fill('#valorEncontrado', '97,07'); l = await linha(p, 'cx'); check('batendo, diz que bateu', l.d === 'Bateu' && l.e === '', l);
    check('digitar já tira da conta do que falta', (await conta(p)).every((x, i, a) => x === a[0]) && (await conta(p))[0] === '5', await conta(p));
    await p.fill('#valorEncontrado', ''); l = await linha(p, 'cx'); check('apagar o valor volta a faltar', !l.ok && l.d === 'Falta', l);
    // quem barra o fechamento precisa achar o campo na tela
    await toca(p, '[data-cxl=cx]'); p.resposta = false;
    await p.evaluate(() => _confirmarRepique(99999)); await p.waitForTimeout(60); check('repique fora do normal recusado: a linha do repique abre', p.perguntas.length === 1 && (await abertas(p)) === 'rep' && await ve(p, '#repiqueInput'), [p.perguntas, await abertas(p)]); p.resposta = true;
    await p.evaluate(() => _cxLinhas.abrir('foto')); check('Foto do sistema tem linha própria, com o botão de sempre', await ve(p, '#cxl-foto #fotoSistemaBox button'));
    await toca(p, '[data-cxl=del]'); check('Delivery lançado: explica de onde vem', await ve(p, '#cxl-del .cxl-nota'));
    await p.evaluate(() => { S.comprovantes = S.comprovantes.filter(c => c.bandeira !== 'IFOOD'); renderTudo(); renderFechar(); }); await p.waitForTimeout(60); l = await linha(p, 'del'); check('sem delivery lançado: falta, e a linha traz a assinatura de sempre', l.d === 'Falta' && await ve(p, '#cxl-del #semDeliverySenha') && !(await ve(p, '#cxl-del .cxl-nota')), l); await foto(p, '10-delivery');
    // pendência que mora em outra aba
    await p.evaluate(() => { S.saidas[0].foto = ''; S.fech.sem_nota10_por = null; renderTudo(); renderFechar(); }); await p.waitForTimeout(60);
    const x = await p.evaluate(() => [...document.querySelectorAll('#pane-fechar .cxl-so .t')].map(e => e.textContent)); check('foto de comprovante e notas sem 10% também têm linha', x.some(t => /Fotos dos comprovantes/.test(t)) && x.includes('Notas sem 10%') && (await conta(p)).every((v, i, a) => v === a[0]), [x, await conta(p)]);
    await toca(p, '.cxl-l[data-cxl=dez]'); check('tocar leva à aba Sem 10%', await p.evaluate(() => !document.getElementById('pane-dez').classList.contains('hidden'))); await p.evaluate(() => irPara('fechar'));
    await toca(p, '.cxl-so[data-k=x0] .cxl-l'); check('e a da foto leva à aba Saídas', await p.evaluate(() => !document.getElementById('pane-saidas').classList.contains('hidden'))); await p.evaluate(() => irPara('fechar'));
    // conferência por bandeira obrigatória e com diferença
    await p.evaluate(() => { window.gnConfBandeiraExigida = () => true; S.fech.conferencia_loja = { Pix: 2400 }; renderTudo(); renderFechar(); }); l = await linha(p, 'ban'); check('bandeira obrigatória sem valor: falta', l.d === 'Falta', l);
    // digitar a última bandeira na tela muda a linha na hora (ficava em "Falta" até o redesenho de 30 s)
    if (!(await abertas(p)).includes('ban')) await toca(p, '[data-cxl=ban]');
    const faltam = await p.evaluate(() => confBandeirasFaltando()); for (const b of faltam) { const c = p.locator('#pane-fechar .cb-linha', { hasText: b }).locator('.cb-in'); await c.fill(b === 'Dinheiro' ? '117,07' : '187,47'); await c.press('Tab'); } await p.waitForTimeout(150);
    l = await linha(p, 'ban'); check('digitou a última bandeira: a linha deixa de dizer "Falta" na hora', faltam.length > 0 && l.ok && l.d !== 'Falta', [faltam, l]);
    const falta1 = () => p.evaluate(() => /○<\/span><span>Total do sistema/.test(document.getElementById('preFecharCheck').innerHTML));
    const antesT = await p.evaluate(() => { const e = document.getElementById('totalSistema'), v = e.value; e.value = ''; renderPreFechamento(); return v; }), f0 = await falta1(); await p.evaluate(() => _usarSomaBandeiras());
    check('"Usar a soma como total" também tira o total da lista do que falta', f0 && !(await falta1()), [antesT, f0]); await p.evaluate(v => { document.getElementById('totalSistema').value = v; renderFechar(); }, antesT);
    await p.evaluate(() => { S.fech.conferencia_loja = { Pix: 2400, Dinheiro: 117.07 }; renderTudo(); renderFechar(); }); l = await linha(p, 'ban'); check('preenchida e sem bater: diz quantas', l.ok && l.d === '1 não bate' && l.e === 'e', l); await toca(p, '[data-cxl=ban]'); await foto(p, '11-bandeira');
    // resumos e aviso do RH
    await toca(p, '#pane-fechar .cxm-rec > h3'); await p.waitForTimeout(250); check('Entradas abre por cima, como já era', await ve(p, '#cx-folha')); await p.evaluate(() => history.back()); await p.waitForTimeout(300); check('e volta ao lugar', !(await ve(p, '#cx-folha')) && await p.evaluate(() => !!document.querySelector('#pane-fechar > .secao #resEntradas')));
    // cover: o botão do erro leva ao bloco aberto
    await p.evaluate(() => { const s = document.getElementById('secCover'); s.style.display = ''; document.getElementById('coverBox').innerHTML = '<input id="cvt">'; _cxLinhas.atualizar(); return gnCaixaCover.ir(); }); await p.waitForTimeout(80); check('o cover da banda abre quando o fechamento manda para lá', (await p.evaluate(() => document.getElementById('secCover').style.display === 'none')) || (await abertas(p)) === 'cover', await abertas(p));
    // como era
    const mapa = () => p.evaluate(() => [...document.querySelectorAll('#pane-fechar *')].filter(e => !/^cxl|cxm-falta/.test(e.id) && !e.closest('#cxm-falta,#preFecharCheck')).map(e => e.tagName + '#' + e.id + '>' + (e.parentNode.id || (e.parentNode.getAttribute('class') || '').replace(/\s*cxl-\S+/g, '').trim())).join('|'));
    await toca(p, '#cxl-troca'); const um = await mapa(); check('"Usar o Fechar como era": campos todos à vista, cartão antigo de volta', await ve(p, '#repiqueInput') && await ve(p, '#valorEncontrado') && await ve(p, '#cancelVal') && await ve(p, '#cxm-falta') && await ve(p, '#preFecharCheck') && !(await p.evaluate(() => _cxLinhas.ligado()))); await foto(p, '12-como-era');
    check('nada da tela nova fica para trás', await p.evaluate(() => !document.querySelector('#pane-fechar :is([class*="cxl-"],[data-r]):not(#cxl-troca)') && ![...document.querySelectorAll('#pane-fechar > *')].some(e => e.style.order)));
    await toca(p, '#cxl-troca'); await toca(p, '#cxl-troca'); check('ir e voltar deixa cada campo exatamente no mesmo lugar', um === await mapa());
    check('a escolha fica guardada no aparelho', await p.evaluate(() => localStorage.getItem('gn_cx_linhas')) === 'antigo'); await toca(p, '#cxl-troca'); check('"Usar o Fechar novo" liga de novo', await p.evaluate(() => _cxLinhas.ligado() && /como era/.test(document.getElementById('cxl-troca').textContent)));
    // defeito no desenho não pode segurar o caixa
    await p.evaluate(() => { const o = _cxFalta.linhas; _cxFalta.linhas = () => { throw new Error('teste'); }; _cxLinhas.atualizar(); _cxFalta.linhas = o; }); check('se o desenho quebrar, a tela de sempre volta sozinha', await ve(p, '#valorEncontrado') && await ve(p, '#cxm-falta') && await p.evaluate(() => window.__erroCx.some(x => /caixa:linhas/.test(x))));
    check('nenhum erro de JavaScript', !erros.length, erros); await ctx.close();
  })(), (async () => {   // 3. consulta, computador e virar a tela
    const c = await abrir(390, 844, { consulta: true, fech: { status: 'FECHADO', repique: 35 } }); check('consulta: como era', await c.p.evaluate(() => !_cxLinhas.ligado()) && await ve(c.p, '#valorEncontrado') && !(await ve(c.p, '#cxl-troca'))); await c.ctx.close();
    const d = await abrir(390, 844); await d.p.evaluate(() => _cxLinhas.abrir('sis')); await d.p.setViewportSize({ width: 1366, height: 768 }); await d.p.waitForTimeout(300);
    const pc = p => p.evaluate(() => [...document.querySelectorAll('#pane-fechar .secao')].map(e => { const r = e.getBoundingClientRect(); return (e.id || (e.querySelector('h3') || {}).textContent || '') + Math.round(r.left) + ',' + Math.round(r.top + scrollY) + ',' + Math.round(r.height); }).join('|') + document.querySelectorAll('#semDeliveryBox,#fotoSistemaBox').length);
    const virou = await pc(d.p); const e = await abrir(1366, 768); check('do celular para o computador: a mesma tela de quem já abriu no computador', await e.p.evaluate(() => !_cxLinhas.ligado()) && !(await ve(e.p, '#cxl-troca')) && virou === await pc(e.p), [virou, await pc(e.p)]);
    check('nenhum erro', !c.erros.length && !d.erros.length && !e.erros.length, [c.erros, d.erros, e.erros]); await d.ctx.close(); await e.ctx.close();
  })(), ...[320, 360, 412].map(async w => {
    const { p, ctx, erros } = await abrir(w, 780, { movel: true }), ruins = [];
    for (const k of ['', 'rep', 'buf', 'cx', 'sis', 'foto', 'ban', 'can', 'tr', 'del', 'obs']) { await p.evaluate(k => { if (k) _cxLinhas.abrir(k); }, k); for (const r of k === 'can' || k === 'tr' ? ['', 'nao', 'sim'] : ['']) { if (r) await p.evaluate(([k, r]) => document.querySelector(`.cxl-q[data-k=${k}] [data-cxl-h=${r}]`).click(), [k, r]); await p.waitForTimeout(40);
      const m = await p.evaluate(() => { const vv = visualViewport.width, f = []; if (document.documentElement.scrollWidth > vv + 1) f.push('página ' + document.documentElement.scrollWidth); document.querySelectorAll('#pane-fechar *').forEach(e => { const q = e.getBoundingClientRect(); if (q.width && q.right > vv + 1) f.push((e.id || e.className || e.tagName) + ' ' + Math.round(q.right)); }); document.querySelectorAll('#pane-fechar :is(.cxl-l,.cxl-cta,.cxl-q button,#cxl-troca,#btnFechar)').forEach(e => { const q = e.getBoundingClientRect(); if (q.width && q.height < 44) f.push('baixo ' + (e.id || e.className)); });
        document.querySelectorAll('#pane-fechar .cxl-l').forEach(e => { if (e.scrollWidth > e.clientWidth + 1) f.push('cortado ' + e.textContent); }); return f.slice(0, 4); }); if (m.length) ruins.push(k + r + ': ' + m.join(', ')); } }
    check(w + ' px: nada passa da borda e todo alvo tem 44 px', !ruins.length, ruins); check(w + ' px: nenhum erro', !erros.length, erros); await ctx.close();
  })]);
  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e.stack || e)); process.exit(1); });
