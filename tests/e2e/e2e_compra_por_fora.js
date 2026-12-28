// 🛒 "Comprei por fora" (dono, 28/12/2026): Lojas › Entrega lança a compra uma vez, para o estoque e para Notas; Painel › Atenção
// mostra. gn-compra-fora.js. Dados inventados. A regra do banco está em tests/sql/compra_por_fora_teste.sql.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const PUB = process.env.PUB_CF || path.dirname(CAMINHOS.pub('gn-lojas.html'));
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const U = n => '00000000-0000-4000-8000-00000000000' + n;
const CAT = [
  { id: U(1), item_id: 901, produto: 'Coca-Cola lata 350 ml', und: 'CX', und_por_caixa: 12, custo: 39 },
  { id: U(2), item_id: 902, produto: 'Coca-Cola KS 290 ml', und: 'CX', und_por_caixa: 24, custo: 54 },
  { id: U(3), item_id: 903, produto: 'Limão', und: 'KG', und_por_caixa: null, custo: 5 },
  { id: U(4), item_id: 904, produto: 'Item sem preço', und: 'UND', und_por_caixa: null, custo: null }];

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(PUB, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': /html$/.test(f) ? 'text/html' : /js$/.test(f) ? 'text/javascript' : 'text/plain' }); r.end(e ? '' : b); }); });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const png = await (await browser.newPage()).screenshot({ clip: { x: 0, y: 0, width: 300, height: 400 } });
  const lib = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
  let resp = 'ok', chamou = [], compras = [], removeu = [], catCai = false;
  const rotas = async (ctx) => {
    await ctx.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: lib }) : r.abort());
    await ctx.route('**/storage/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()), j = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/gn_compra_fora_lancar/.test(u)) {
        const c = r.request().postDataJSON(); chamou.push(c);
        if (resp === 'cai') return r.abort();
        if (resp === 'senha') return j({ erro: 'Nome ou senha não confere. Quem assina é gerente ou sub desta loja.' });
        if (resp === 'limite') return j({ code: 'GN429', message: 'Muitas senhas erradas para este nome.' }, 400);
        return j({ ok: true, ja_gravada: resp === 'ja', por: 'Gerente Exemplo', provs: {} });
      }
      if (/gn_compra_fora_remover/.test(u)) { removeu.push(r.request().postDataJSON()); compras = compras.slice(1); return j({ ok: true }); }
      if (/gn_compras_fora_listar/.test(u)) return j(compras);
      if (/gn_catalogo\?regiao=eq\.\w+&ativo/.test(u)) return catCai ? r.abort() : j(CAT);
      return j([]);
    });
  };
  const DIA = '2026-12-29';   // terça; segunda = 28/12
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, DIA + 'T12:00:00'); await rotas(ctx);
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_lj_folha'); localStorage.removeItem('gn_lj_menu'); } catch (e) {} });   // como no celular da loja
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => { if (!/createClient|supabase is not/.test(e.message)) erros.push(e.message); });
  await p.goto(base + 'gn-lojas.html');
  const pronto = () => p.waitForFunction(() => { try { return !!window.gnCompraFora && typeof _compraForaAbrir === 'function' && typeof provisoesEntrega !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await pronto(); await p.waitForTimeout(1500); await pronto();

  const tela = async (pg, n) => { if (process.env.FOTO) { await pg.evaluate(() => { const c = document.querySelector('.corpo'); if (c) c.scrollTop = 0; }); await pg.screenshot({ path: process.env.FOTO + n + '.png' }); } };
  // ── Contas ──
  const pura = await p.evaluate(() => ({ n: ['46,90', '46.90', '1.234,50', 'R$ 12', '1.500', '1,2,3', '', 'abc', '3,125'].map(x => { const v = gnCompraFora.num(x); return isNaN(v) ? null : v; }),
    ruim: ['123456', '12345678901', '1234', '3333', '12', '0012', '', '48213', '1001', '2345'].map(gnCompraFora.notaRuim), ch: [['2026-12-28', 'bangu', true], ['2026-12-28', 'bangu', false], ['2026-12-29', 'bangu', true], ['2026-12-29', 'guarulhos', true]].map(a => gnCompraFora.chegada(...a)), maglia: gnCompraFora.botaoHtml('maglia'), loja: /Comprei por fora/.test(gnCompraFora.botaoHtml('bangu')) }));
  check('números: vírgula, ponto e milhar; o que é ambíguo pede para conferir', JSON.stringify(pura.n) === JSON.stringify([46.9, 46.9, 1234.5, 12, null, null, null, null, 3.125]), pura.n);
  check('número inventado não passa (sequência, repetido, curto)', JSON.stringify(pura.ruim) === JSON.stringify([true, true, true, true, true, true, true, false, false, true]), pura.ruim);
  check('véspera só no dia da contagem (segunda; Guarulhos, terça)', JSON.stringify(pura.ch) === JSON.stringify(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-28']), pura.ch);
  check('Maglia não tem o botão; as outras têm', pura.maglia === '' && pura.loja, pura);

  const arruma = (o = {}) => p.evaluate(o => {
    if (window.gnCompraFora) gnCompraFora.fechar();
    if (!o.mantem) { Object.keys(localStorage).filter(k => /^gn_cf_rasc_/.test(k)).forEach(k => localStorage.removeItem(k)); entradasAll = {}; estIniAll = {}; }
    loja = o.loja || 'NOVA AMERICA'; usuarioAtual = { id: 7, nome: o.nome || 'Estoquista Exemplo', cargo: o.cargo || 'estoquista' }; abasPermitidas = null;
    _epConfirmadosSessao = {}; provisoesHistorico = [];
    provisoesEntrega = [{ id: 'p1', loja_slug: 'nova_america', fornecedor: 'COCA COLA', catalogo_id: '00000000-0000-4000-8000-000000000002', qtd_prevista: 15, valor_previsto: 810, data_entrega: '2026-12-29', status: 'AGUARDANDO', gn_catalogo: { produto: 'Coca-Cola KS 290 ml', und: 'CX', item_id: 902 } }];
    window.__salvou = 0; autoSave = () => { window.__salvou++; }; carregarEntregas = async () => {}; _verificarBloqueioEntrega = () => {}; showToast = () => {}; window.alert = t => { window.__alerta = t; };
    document.querySelectorAll('#loginOverlay,#gate-presenca,[id^="gn-"][id$="-overlay"]').forEach(e => { e.style.display = 'none'; });
    tab = 'entrega'; render();
  }, o);
  const M = '#modalCompraFora ', erro = () => p.evaluate(() => ((document.getElementById('cf-erro') || {}).innerText || '').trim());
  const cf = (a, mais = '') => p.click(`${M}[data-cf="${a}"]${mais}`, { timeout: 5000 });
  const escolhe = async (busca, n) => { await p.fill('#cf-busca', busca); await p.waitForSelector(`${M}[data-cf=por][data-id="${U(n)}"]`, { timeout: 5000 }); await cf('por', `[data-id="${U(n)}"]`); };
  const abre = async () => { await p.evaluate(() => _compraForaAbrir()); await p.waitForSelector('#cf-busca'); };

  // ── Botão e formulário ──
  await arruma();
  const bot = await p.evaluate(() => { const b = document.getElementById('cf-abrir'); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.innerText, l: r.width, dir: r.right }; });
  check('Entrega mostra o botão, dentro da tela', !!bot && /Comprei por fora/.test(bot.t) && bot.l > 200 && bot.dir <= 360, bot);
  await abre(); await cf('conferir');
  check('sem item: diz o que falta', /escolha o item/.test(await erro()), await erro());
  await p.fill('#cf-busca', 'limao');
  await p.waitForSelector(`${M}[data-cf=por]`);
  check('a busca acha sem acento', await p.locator(`${M}[data-cf=por]`).count() === 1);
  await escolhe('coca lat', 1);
  check('caixa: mostra quantas unidades e pede o preço da caixa', /1 caixa = 12 unidades/.test(await p.innerText('#cf-it-0')) && /Preço da caixa/.test(await p.innerText('#cf-it-0')));
  await p.fill('#cf-q-0', '10'); await p.fill('#cf-v-0', '1.500'); await cf('conferir');
  check('preço ambíguo não passa', /Confira o preço da caixa/.test(await erro()), await erro());
  await p.fill('#cf-v-0', '46,90');
  const conta = await p.innerText('#cf-ct-0');
  check('faz a conta e avisa que está mais caro', /469,00/.test(conta) && /120 unidades/.test(conta) && /20% mais caro/.test(conta), conta);
  await escolhe('ks', 2);
  check('item que já espera na Entrega: pergunta antes', /Já tem 15 caixas deste item esperando/.test(await p.innerText('#cf-it-1')));
  await cf('conferir'); check('sem responder não segue', /já estava esperando/.test(await erro()), await erro());
  await cf('outra', '[data-i="1"]'); await p.fill('#cf-q-1', '2'); await p.fill('#cf-v-1', '54'); await cf('conferir');
  check('pede onde comprou', /onde comprou/.test(await erro()), await erro());
  await p.fill('#cf-onde', 'Atacado Exemplo'); await cf('conferir'); check('pede o número da nota', /número que está na nota/.test(await erro()), await erro());
  await p.fill('#cf-nf', '123456'); await cf('conferir'); check('123456 não passa', /número que está na nota/.test(await erro()), await erro());
  await p.fill('#cf-nf', '48213'); await cf('conferir'); check('a foto é obrigatória', /Falta a foto/.test(await erro()), await erro());
  await cf('semfoto'); await cf('conferir'); check('"não consigo" pede o motivo', /por que não dá para tirar/.test(await erro()), await erro());
  await cf('voltafoto'); await p.setInputFiles('#cf-arq', { name: 'n.png', mimeType: 'image/png', buffer: png }); await p.waitForSelector(M + '#cf-foto img', { timeout: 8000 });
  await cf('conferir'); check('pede o motivo da compra', /por que comprou/.test(await erro()), await erro());
  await cf('motivo', '[data-m="Faltou na semana"]');
  check('a tela cabe em 360 px', await p.evaluate(() => { const c = document.querySelector('#modalCompraFora .corpo'); return c.scrollWidth <= c.clientWidth; }));
  // preço fora do normal
  await p.fill('#cf-v-0', '469'); await cf('conferir');
  check('preço absurdo não passa para a loja', /muito acima do normal/.test(await erro()), await erro());
  await p.fill('#cf-v-0', '46,90'); await tela(p, 1); await cf('conferir'); await tela(p, 2);
  const conf = await p.innerText(M + '.corpo');
  check('conferência: itens, total, nota e motivo', /577,00/.test(conf) && /48213/.test(conf) && /ATACADO|Atacado Exemplo/.test(conf) && /Faltou na semana/.test(conf), conf);
  check('logado de estoquista: o nome de quem assina vem vazio', await p.inputValue('#cf-nome') === '');
  await cf('gravar'); check('sem senha não grava', /nome e a senha/.test(await erro()) && chamou.length === 0, await erro());
  const gravar = async () => { await p.fill('#cf-nome', 'Gerente Exemplo'); await p.fill('#cf-senha', 'x'); await cf('gravar'); await p.waitForFunction(() => { const b = document.querySelector('#modalCompraFora [data-cf=gravar]'); return !b || !b.disabled; }); };
  resp = 'senha'; await gravar(); check('senha errada: diz quem assina e nada é lançado', /gerente ou sub desta loja/.test(await erro()) && await p.evaluate(() => Object.keys(entradasAll).length) === 0, await erro());
  resp = 'limite'; await gravar(); check('muitas senhas erradas: mostra o aviso do banco', /Muitas senhas erradas/.test(await erro()), await erro()); await p.evaluate(() => document.getElementById('gn-limite-login')?.remove());
  resp = 'cai'; await gravar(); check('sem internet: não perde e explica', /não entra duas vezes/.test(await erro()), await erro());
  const rasc = await p.evaluate(() => localStorage.getItem('gn_cf_rasc_nova_america'));
  check('o rascunho fica no aparelho, sem a senha', !!rasc && /48213/.test(rasc) && !/senha/i.test(rasc), rasc);
  resp = 'ja'; await gravar(); await p.waitForSelector(M + '[data-cf=nova]');
  check('tocar de novo manda o mesmo id (não dobra)', new Set(chamou.map(c => c.p_id)).size === 1 && chamou.length === 4, chamou.map(c => c.p_id));
  await tela(p, 3); const c0 = chamou[3];
  check('vai na unidade do Catálogo, com o total do item', JSON.stringify(c0.p_itens) === JSON.stringify([{ catalogo_id: U(1), qtd: 10, valor: 469 }, { catalogo_id: U(2), qtd: 2, valor: 108 }]) && c0.p_slug === 'nova_america' && c0.p_loja === 'NOVA AMERICA' && c0.p_nota === '48213' && c0.p_chegou === DIA, c0);
  const est = () => p.evaluate(() => ({ e: entradasAll, i: estIniAll, s: window.__salvou, a: window.__alerta, r: localStorage.getItem('gn_cf_rasc_nova_america') }));
  let r = await est(); const l = r.e['NOVA AMERICA|2026-12-28'] || [];
  check('Notas: uma entrada por item, em unidades, na semana certa e sem vencimento', l.length === 2 && l[0].qtd === 120 && Math.abs(l[0].custoUnit * 120 - 469) < .01 && l[0].fator === 12 && l[0].nf === '48213' && l[0].fornecedor === 'ATACADO EXEMPLO' && l[0].vencimento === '' && l[0].porFora === c0.p_id && l[1].qtd === 48, l);
  check('gravou, somou no estoque do Lojas e apagou o rascunho', r.s > 0 && !r.a && !r.r && Object.values(r.i['NOVA AMERICA|2026-12-28']).reduce((a, b) => a + b, 0) === 168, r);
  const foto = await p.evaluate(() => gnNotaFoto.fila());
  check('a foto entra na fila com o id da compra', foto.length === 1 && foto[0].id === c0.p_id && foto[0].loja === 'nova_america' && foto[0].numero === '48213', foto.map(x => ({ ...x, foto: !!x.foto })));
  const det = await p.evaluate(d => { _compraForaNotas('NOVA AMERICA', d); return entradasAll['NOVA AMERICA|2026-12-28'].length; }, { id: c0.p_id, ts: Number(String(l[0].id).split('cf')[0]), dia: DIA, nf: '48213', onde: 'X', por: 'x', provs: {}, itens: [{ c: CAT[0], qtd: 10, valor: 469 }, { c: CAT[1], qtd: 2, valor: 108 }] });
  check('a mesma compra de novo não dobra em Notas', det === 2, det);

  // ── Nota já lançada à mão ──
  await arruma(); const mao = await p.evaluate(({ c }) => { const n = _nomeCanonicoInsumo(c[0].produto, 'NOVA AMERICA|2026-12-28');
    entradasAll['NOVA AMERICA|2026-12-28'] = [{ id: '1', insumo: n, dataNF: '2026-12-28', nf: '48.213', fornecedor: 'ATACADO', qtd: 120, custoUnit: 3.9 }];
    _compraForaNotas('NOVA AMERICA', { id: 'z', ts: 5, dia: '2026-12-29', nf: '48213', onde: 'ATACADO', por: 'x', provs: {}, itens: [{ c: c[0], qtd: 10, valor: 469 }, { c: c[2], qtd: 3, valor: 15 }] });
    return entradasAll['NOVA AMERICA|2026-12-28'].map(e => e.id); }, { c: CAT });
  check('item que a loja já tinha lançado à mão nesta nota não entra de novo', JSON.stringify(mao) === JSON.stringify(['1', '5cf1']), mao);

  // ── Sem nota, rascunho e "é essa mercadoria" ──
  await arruma({ cargo: 'gerente', nome: 'Gerente Exemplo' }); await abre(); await escolhe('limao', 3); await p.fill('#cf-q-0', '3,5'); await p.fill('#cf-v-0', '6'); await p.fill('#cf-onde', 'Feira'); await cf('sem'); await cf('motivo', '[data-m="Outro"]'); await cf('conferir');
  check('sem nota: pede o motivo escrito', /por que não tem nota/.test(await erro()), await erro());
  await p.fill('#cf-dia', '2026-12-28'); await cf('conferir'); check('chegou no dia da contagem: pergunta se já tinham contado', /já tinham contado/.test(await erro()), await erro());
  await cf('antes', '[data-v="1"]'); await p.fill('#cf-semmot', 'Feira não dá nota'); await p.fill('#cf-outro', 'Cliente pediu'); await cf('fechar');
  check('fechou no meio: o botão convida a terminar', /Terminar a compra/.test(await p.innerText('#cf-abrir')));
  await abre(); check('e volta com tudo', await p.inputValue('#cf-q-0') === '3,5' && await p.inputValue('#cf-semmot') === 'Feira não dá nota');
  await cf('conferir'); check('gerente logado: o nome já vem', await p.inputValue('#cf-nome') === 'Gerente Exemplo');
  resp = 'ok'; await gravar(); await p.waitForSelector(M + '[data-cf=nova]'); r = await est(); const sn = Object.values(r.e)[0] || [];
  check('sem nota vai como S/N, com o motivo, sem foto e na semana que fechou (chegou antes da contagem)', chamou.at(-1).p_nota === null && chamou.at(-1).p_sem_nota === 'Feira não dá nota' && chamou.at(-1).p_motivo === 'Cliente pediu' && chamou.at(-1).p_chegou === '2026-12-27' && !!r.e['NOVA AMERICA|2026-12-21'] && sn[0].dataNF === '2026-12-27' && sn.length === 1 && sn[0].nf === 'S/N' && sn[0].qtd === 3.5 && Math.abs(sn[0].custoUnit - 6) < 1e-9 && !sn[0].fator && (await p.evaluate(() => gnNotaFoto.fila().then(l => l.length))) === 1, { c: chamou.at(-1), sn });
  await cf('nova'); await p.waitForSelector('#cf-busca'); check('outra compra começa vazia e com outro id', await p.locator(M + '#cf-itens .c').count() === 0 && await p.evaluate(a => gnCompraFora._S().id !== a, chamou.at(-1).p_id));
  await escolhe('ks', 2); await cf('eessa'); check('"é essa mercadoria": fecha para confirmar na Entrega', await p.locator('#modalCompraFora').count() === 0);
  await abre(); await escolhe('sem prec', 4); await p.fill('#cf-q-0', '2'); await p.fill('#cf-v-0', '9');
  check('item sem preço no Catálogo: não inventa preço normal', !/normal/i.test(await p.innerText('#cf-ct-0')) && /18,00/.test(await p.innerText('#cf-ct-0')));
  await p.goBack().catch(() => {}); await p.waitForTimeout(400);
  check('o voltar do celular fecha a tela', await p.locator('#modalCompraFora').count() === 0 && /gn-lojas/.test(p.url()), p.url());
  check('nenhum erro de JavaScript no Lojas', erros.length === 0, erros); await ctx.close();

  // ── Painel ──
  const it = (produto, u, qtd, valor) => ({ produto, und: u, qtd, valor, custo: 1 });
  compras = [
    { id: U(7), loja_slug: 'nova_america', onde: 'FEIRA', nota_numero: null, sem_nota_motivo: 'Feira <b>não</b> dá nota', motivo: 'Outro: x', chegou_em: '2026-12-29', total: 21, normal: 17.5, por: 'Gerente', criado_em: DIA, itens: [it('Limão', 'KG', 3.5, 21)] },
    { id: U(8), loja_slug: 'nova_america', onde: 'ATACADO', nota_numero: '48213', motivo: 'Faltou na semana', chegou_em: '2026-12-29', total: 577, normal: 498, por: 'Gerente', criado_em: DIA, itens: [it('Coca lata', 'CX', 10, 469), it('Coca KS', 'CX', 1, 108)] },
    { id: U(9), loja_slug: 'bangu', onde: 'ATACADO', nota_numero: '777', motivo: 'Faltou na semana', chegou_em: '2026-12-28', total: 40, normal: null, por: 'Sub', criado_em: DIA, itens: [it('Item', 'UND', 1, 40)] },
    { id: U(5), loja_slug: 'maglia', onde: 'X', nota_numero: null, motivo: 'x', chegou_em: DIA, total: 9, normal: 9, por: 'x', criado_em: DIA, itens: [] }];
  const cx = await browser.newContext({ viewport: { width: 390, height: 900 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(cx, DIA + 'T12:00:00'); await rotas(cx);
  await cx.addInitScript(() => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: {}, ts: Date.now() })); } catch (e) {} });
  const h = await cx.newPage(), eh = []; h.on('pageerror', e => eh.push(e.message));
  await h.goto(base + 'gn-home.html'); await h.waitForFunction(() => { try { return typeof _computeAlertas === 'function' && !!window.gnCompraFora; } catch (e) { return false; } }, null, { timeout: 25000 }); await h.waitForTimeout(1200);
  const al = await h.evaluate(async () => { LOJAS_LISTA = ['BANGU', 'NOVA AMERICA', 'CAXIAS', 'MAGLIA']; _dashCompFora = await _loadComprasFora(); _dashFat = {}; _dashFatPrev = {}; return _computeAlertas().filter(a => a.ico === '🛒').map(a => ({ loja: a.loja, sev: a.sev, msg: a.msg, sub: a.sub, b: a.acaoRot })); });
  const na = al.find(a => a.loja === 'NOVA AMERICA') || {}, bg = al.find(a => a.loja === 'BANGU') || {};
  check('Atenção: uma linha por loja que comprou, sem a Maglia', al.length === 2 && /2 vezes \(1 sem nota\)/.test(na.msg) && na.sev === 1 && bg.sev === 2 && /Ver compras/.test(na.b), al);
  check('e diz quanto foi a mais, só quando há preço normal', /a mais que no preço normal/.test(na.sub) && !/a mais/.test(bg.sub), al);
  await h.evaluate(() => { document.querySelectorAll('body > div').forEach(e => { if (getComputedStyle(e).position === 'fixed') e.style.display = 'none'; }); _compForaAbrir('NOVA AMERICA'); });
  await tela(h, 4); const t = await h.innerText('#cf-painel');
  check('a lista mostra total, itens, nota, motivo e quem', /638,00/.test(t) && /Coca lata: 10 caixas/.test(t) && /Sem nota: Feira <b>não<\/b> dá nota/.test(t) && /Nota 48213/.test(t) && /ATACADO/.test(t) && !/MAGLIA|Maglia/.test(t), t);
  await h.click(`[data-rem="${U(7)}"]`); await h.click(`[data-rok="${U(7)}"]`); check('remover exige motivo, nome e senha', removeu.length === 0 && /Preencha/.test(await h.innerText('#cf-painel')));
  const inp = h.locator('#cf-painel input'); await inp.nth(0).fill('lançada duas vezes'); await inp.nth(1).fill('Mestre'); await inp.nth(2).fill('x'); await h.click(`[data-rok="${U(7)}"]`); await h.waitForFunction(u => !document.querySelector(`[data-rem="${u}"],[data-rok="${u}"]`), U(7), { timeout: 5000 });
  check('removeu e a lista se refaz', removeu.length === 1 && removeu[0].p_id === U(7) && /Coca lata/.test(await h.innerText('#cf-painel')), removeu);
  check('nenhum erro de JavaScript no Painel', eh.length === 0, eh);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close(); srv.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
