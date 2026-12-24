// Vendidos: o que foi digitado não se perde sem internet (24/12/2026).
// "Segurança de dados, pra que não se perca com a falta de internet ou internet oscilando."
// Até assinar, uns 80 itens por dia ficavam só na tela. Cobra: grava no aparelho a cada tecla
// (salão e delivery, também com a busca filtrando); abrir de novo — inclusive depois de recarregar
// o app — traz tudo e avisa que ainda não foi lançado; sem internet nada se perde e a mesma tela
// assina quando ela volta; assinar apaga o rascunho e grava os MESMOS números de sempre; resposta
// perdida não duplica nem assusta; se outra pessoa lançou no meio-tempo, nada é gravado por cima
// sem pedir; rascunho é por loja e por dia, sai da janela com 7 dias, nunca guarda senha, não
// destrava as 11h, e sobrevive à limpeza por versão do Lojas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
const DIA = '2026-12-22', LOJA = 'NORTE SHOPPING', CH = 'gn_vend_rasc_' + LOJA + '_' + DIA;
const CADASTRO = [
  { id: 'p_cs2', grupo: 'prato', nome: 'Carne de sol GIG P2', gramas: { carne_sol: 400 }, ativo: true, ordem: 1 },
  { id: 'coca_lata', grupo: 'coca', nome: 'Coca-Cola lata 350 ml', gramas: {}, ativo: true, ordem: 1, item_estoque: 37 },
  { id: 'chopp_claro_350', grupo: 'chopp', nome: 'Chopp claro 350 ml', gramas: {}, ml: 350, chopp_tipo: 'CLARO', ativo: true, ordem: 1 },
  { id: 'card2_arroz', grupo: 'cardapio', categoria: 'GUARNIÇÕES', nome: 'ARROZ BRANCO', gramas: {}, ativo: true, ordem: 2, desde: '2026-11-30' },
];
const item = (id, q, qd) => { const c = CADASTRO.find(x => x.id === id); return Object.assign({ q, nome: c.nome, grupo: c.grupo, gramas: c.gramas, ml: c.ml || null, chopp_tipo: c.chopp_tipo || null }, qd ? { qd } : {}); };

async function novo(browser, banco, hora) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-23T' + (hora || '09:00:00') + '-03:00');
  await ctx.route('**/rest/v1/**', async r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    const vend = /gn_vendidos_/.test(u), login = /rpc\/verificar_login/.test(u);
    if (banco.rede === 'caida' && (vend || login)) return r.abort('internetdisconnected');
    if (/gn_vendidos_itens/.test(u)) return json(CADASTRO);
    if (/gn_vendidos_diario/.test(u) && req.method() === 'GET') return json(banco.linhas.filter(l => !/loja=eq\./.test(u) || (u.includes('loja=eq.' + l.loja) && l.data >= (u.match(/data=gte\.([\d-]+)/) || [])[1] && l.data <= (u.match(/data=lte\.([\d-]+)/) || [])[1])));
    if (/gn_vendidos_diario/.test(u) && req.method() === 'POST') {
      if (banco.rede === 'pendurada') { banco.pendurados = (banco.pendurados || 0) + 1; return; }
      const c = JSON.parse(req.postData()); banco.posts.push(c);
      banco.linhas = banco.linhas.filter(l => !(l.loja === c.loja && l.data === c.data)).concat(Object.assign({}, c, { atualizado_em: '2026-12-23T12:00:0' + banco.posts.length + '+00:00' }));
      if (banco.rede === 'perde_resposta') { banco.rede = 'ok'; return r.abort('connectionreset'); }
      return json([], 201);
    }
    if (login) return json([{ nome: 'Rayanne', cargo: 'sub_gerente', loja: LOJA }]);
    return json([]);
  });
  const page = await ctx.newPage();
  page.erros = []; page.on('pageerror', e => page.erros.push(String(e.message || e)));
  page.dialogos = []; page.on('dialog', d => { page.dialogos.push(d.message()); d.accept(); });
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => !!window.gnVendidos && !!window.gnGuardarSimples, null, { timeout: 30000 });
  return { ctx, page, banco };
}
const abrir = async (page, op) => {
  op = op || {};
  await page.evaluate(([d, loja, lib]) => { const o = document.getElementById('gn-vend-overlay'); if (o) gnVendidos.fechar();
    gnVendidos.abrirLancamento(loja, d, { nome: 'Ana', loja, cargo: 'gerente' }, null, lib); }, [op.dia || DIA, op.loja || LOJA, op.lib || null]);
  await page.waitForSelector(op.espera || '.gv-q', { timeout: 8000 });
};
const poe = (page, cls, id, v) => page.fill(`.${cls}[data-id="${id}"]`, v);
const le = page => page.evaluate(() => { const o = {}; document.querySelectorAll('.gv-q,.gv-qd').forEach(i => { if (i.value !== '') o[(i.className.includes('gv-qd') ? 'D:' : '') + i.dataset.id] = i.value; }); return o; });
const guardado = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k || CH);
const texto = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent : ''; }, sel);
const assinar = async page => { await page.click('#gv-seguir'); await page.waitForSelector('#gv-senha'); await page.fill('#gv-nome', 'Rayanne'); await page.fill('#gv-senha', 'segredo-9'); await page.click('#gv-ok'); };
const fechou = page => page.waitForFunction(() => !document.getElementById('gn-vend-overlay'), null, { timeout: 8000 }).then(() => true, () => false);
const banco = linhas => ({ rede: 'ok', posts: [], linhas: linhas || [] });

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const caso = async (nome, linhas, f, hora) => {
    const a = await novo(browser, banco(linhas), hora);
    try { await f(a.page, a.banco, a.ctx); } catch (e) { check(nome + ': rodou até o fim', false, String(e.message || e).slice(0, 300)); }
    erros.push(...a.page.erros); await a.ctx.close();
  };
  const meus = { p_cs2: '10', 'D:p_cs2': '4', coca_lata: '30', card2_arroz: '7' };
  const digitar = async page => { await poe(page, 'gv-q', 'p_cs2', '10'); await poe(page, 'gv-qd', 'p_cs2', '4'); await poe(page, 'gv-q', 'coca_lata', '30');
    await page.fill('#gv-busca', 'arroz'); await poe(page, 'gv-q', 'card2_arroz', '7'); };
  const igual = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

  await Promise.all([
    // ── 1. grava, fecha, recarrega, volta, assina ──
    caso('recarregar', [], async (page, b) => {
      await abrir(page);
      check('só abrir o formulário não cria rascunho', await guardado(page) === null && !(await texto(page, '#gv-rasc-aviso')));
      await digitar(page);
      const g = await guardado(page);
      check('cada tecla fica no aparelho: salão, delivery e o que foi digitado com a busca filtrando', g && g.q.p_cs2 === '10' && g.qd.p_cs2 === '4' && g.q.coca_lata === '30' && g.q.card2_arroz === '7', g);
      check('a tela diz que guardou e que só vale depois de assinar', /Guardado neste aparelho às 09:00.*Só vale depois de assinar/.test(await texto(page, '#gv-rasc-st')), await texto(page, '#gv-rasc-st'));
      await CAMINHOS.recarregarPreservando(page);
      await page.waitForFunction(() => !!window.gnVendidos && !!window.gnGuardarSimples, null, { timeout: 30000 });
      await abrir(page);
      check('app recarregado no meio: tudo volta como estava', igual(await le(page), meus), await le(page));
      const av = await texto(page, '#gv-rasc-aviso');
      check('avisa que é recuperado, de quem e que ainda não foi lançado', /Recuperado o que Ana digitou às 09:00/.test(av) && /Ainda não foi lançado/.test(av), av);
      check('nada foi gravado no banco sem assinar', b.posts.length === 0);
      await page.click('#gv-seguir'); await page.waitForSelector('#gv-senha'); await page.fill('#gv-senha', 'segredo-9');
      check('a senha não vai pro aparelho', !(await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)))).includes('segredo-9'));
      await page.click('#gv-voltar'); await page.waitForSelector('.gv-q');
      check('Voltar da assinatura mantém o digitado', igual(await le(page), meus), await le(page));
      await assinar(page);
      check('assinou: fecha', await fechou(page));
      const p = b.posts[0] || { itens: {}, totais: {} };
      check('grava os números de sempre (q = salão + delivery; carne pela gramatura)', b.posts.length === 1 && p.itens.p_cs2.q === 14 && p.itens.p_cs2.qd === 4 && p.itens.coca_lata.q === 30 && p.itens.card2_arroz.q === 7 && p.itens.chopp_claro_350.q === 0 && p.totais.carne_sol === 5.6 && p.totais.coca_un === 30 && p.lancado_por === 'Rayanne' && p.atrasado === false, p);
      check('e o rascunho sai do aparelho', await guardado(page) === null);
      await abrir(page);
      check('abrir pra corrigir: mostra o lançado, sem aviso de rascunho', igual(await le(page), meus), await le(page));
      check('sem rascunho, sem aviso azul', !(await texto(page, '#gv-rasc-aviso')));
      await poe(page, 'gv-q', 'coca_lata', '31');
      check('corrigir também guarda', ((await guardado(page)) || { q: {} }).q.coca_lata === '31');
      await poe(page, 'gv-q', 'coca_lata', '30');
      check('voltou ao que já está lançado: não sobra rascunho à toa', await guardado(page) === null && (await texto(page, '#gv-rasc-st')) === '');
    }),
    // ── 2. sem internet na hora de assinar ──
    caso('sem internet', [], async (page, b) => {
      await abrir(page); await digitar(page);
      b.rede = 'caida'; await assinar(page);
      await page.waitForFunction(() => /Erro de conexão/.test((document.querySelector('#gv-err') || {}).textContent || ''), null, { timeout: 8000 });
      check('sem internet ao assinar: diz que está guardado neste aparelho', /guardado neste aparelho/.test(await texto(page, '#gv-err')), await texto(page, '#gv-err'));
      check('e continua no aparelho', !!(await guardado(page)) && b.posts.length === 0);
      await page.evaluate(() => gnVendidos.fechar());
      await abrir(page, { espera: '#gv-voltar' });
      check('abrir sem internet: avisa e lembra que o digitado continua guardado', /Sem conexão/.test(await texto(page, '#gn-vend-overlay')) && /continua guardado neste aparelho/.test(await texto(page, '#gn-vend-overlay')));
      b.rede = 'ok'; await abrir(page);
      check('internet voltou: tudo na tela', igual(await le(page), meus), await le(page));
      b.rede = 'caida'; await assinar(page);
      await page.waitForFunction(() => /Erro de conexão/.test((document.querySelector('#gv-err') || {}).textContent || ''), null, { timeout: 8000 });
      b.rede = 'ok'; await page.click('#gv-ok');
      check('na mesma tela, é só tocar em Confirmar de novo', await fechou(page) && b.posts.length === 1 && await guardado(page) === null, b.posts.length);
    }),
    // ── 3. gravou, mas a resposta se perdeu ──
    caso('resposta perdida', [], async (page, b) => {
      await abrir(page); await digitar(page);
      b.rede = 'perde_resposta'; await assinar(page);
      await page.waitForFunction(() => /Erro de conexão/.test((document.querySelector('#gv-err') || {}).textContent || ''), null, { timeout: 8000 });
      await page.click('#gv-ok');
      check('a gravação chegou e a resposta se perdeu: o 2º Confirmar entende e fecha, sem gravar de novo', await fechou(page) && b.posts.length === 1 && await guardado(page) === null, b.posts.length);
    }),
    // ── 4. internet pendurada: a tela não fica presa ──
    caso('pendurada', [], async (page, b) => {
      await abrir(page); await digitar(page);
      b.rede = 'pendurada'; await assinar(page);
      const soltou = await page.waitForFunction(() => /Erro de conexão/.test((document.querySelector('#gv-err') || {}).textContent || ''), null, { timeout: 40000 }).then(() => true, () => false);
      check('internet pendurada: em até 25 s a tela solta e deixa tentar de novo', soltou && await page.evaluate(() => !document.getElementById('gv-ok').disabled));
      check('e o digitado continua no aparelho', !!(await guardado(page)));
    }),
    // ── 5. outra pessoa lançou no meio-tempo ──
    caso('outra pessoa', [], async (page, b) => {
      const dela = { loja: LOJA, data: DIA, lancado_por: 'Carla', atrasado: false, atualizado_em: '2026-12-23T11:50:00+00:00', itens: { p_cs2: item('p_cs2', 9), coca_lata: item('coca_lata', 28) }, totais: {} };
      await abrir(page); await digitar(page);
      b.linhas = [dela]; await assinar(page);
      await page.waitForSelector('#gv-rasc-usar', { timeout: 8000 });
      check('outra pessoa lançou enquanto digitava: nada é gravado por cima', b.posts.length === 0 && /Nada foi gravado: Carla/.test(await texto(page, '#gv-err')), await texto(page, '#gv-err'));
      check('a tela mostra o que ela lançou', igual(await le(page), { p_cs2: '9', coca_lata: '28' }), await le(page));
      await page.evaluate(() => gnVendidos.fechar()); await abrir(page);
      const av = await texto(page, '#gv-rasc-aviso');
      check('reabrindo, o rascunho antigo não entra sozinho: diz quantos itens são diferentes', /3 itens diferentes/.test(av) && igual(await le(page), { p_cs2: '9', coca_lata: '28' }), av);
      await page.click('#gv-rasc-usar'); await page.waitForSelector('#gv-rasc-descartar');
      check('"Usar o rascunho" traz o digitado', igual(await le(page), meus), await le(page));
      await assinar(page);
      check('e aí sim grava', await fechou(page) && b.posts.length === 1 && b.posts[0].itens.coca_lata.q === 30 && await guardado(page) === null);
    }),
    // ── 6. descartar ──
    caso('descartar', [{ loja: LOJA, data: DIA, lancado_por: 'Carla', atrasado: true, liberado_por: 'Sup', atualizado_em: '2026-12-23T11:50:00+00:00', itens: { coca_lata: item('coca_lata', 28, 3) }, totais: {} }], async (page, b) => {
      await abrir(page); await poe(page, 'gv-q', 'coca_lata', '99'); await page.evaluate(() => gnVendidos.fechar()); await abrir(page);
      check('correção no meio também volta', (await le(page)).coca_lata === '99', await le(page));
      await page.click('#gv-rasc-descartar'); await page.waitForFunction(() => !document.getElementById('gv-rasc-aviso'));
      check('descartar pergunta antes, volta ao lançado e limpa o aparelho', page.dialogos.length === 1 && igual(await le(page), { coca_lata: '25', 'D:coca_lata': '3' }) && await guardado(page) === null, [page.dialogos, await le(page)]);
      await poe(page, 'gv-q', 'coca_lata', '26'); await assinar(page); await fechou(page);
      check('corrigido depois continua marcado como atrasado e liberado', (b.posts[0] || {}).atrasado === true && b.posts[0].liberado_por === 'Sup', b.posts[0]);
    }),
    // ── 7. por loja, por dia, 7 dias, texto errado, lista ──
    caso('escopo', [], async (page, b) => {
      await page.evaluate(() => localStorage.setItem('gn_vend_rasc_NORTE SHOPPING_2026-12-10', JSON.stringify({ q: { coca_lata: '1' }, qd: {}, base: null, ts: 1 })));
      await abrir(page); await poe(page, 'gv-q', 'coca_lata', '3x');
      check('rascunho de dia fora da janela (7 dias) sai sozinho', await guardado(page, 'gn_vend_rasc_NORTE SHOPPING_2026-12-10') === null);
      await abrir(page, { loja: 'BANGU' });
      check('outra loja não vê o rascunho', igual(await le(page), {}) && !(await texto(page, '#gv-rasc-aviso')));
      await abrir(page, { dia: '2026-12-23' });
      check('outro dia também não', igual(await le(page), {}));
      await abrir(page); await page.click('#gv-seguir');
      check('o que voltou errado continua barrado (só números inteiros)', (await le(page)).coca_lata === '3x' && /Só números inteiros/.test(await texto(page, '#gv-err')));
      await page.evaluate(() => { gnVendidos.fechar(); const d = document.createElement('div'); d.id = 'abaT'; document.body.appendChild(d); return gnVendidos.renderAba(d, 'NORTE SHOPPING', { nome: 'Ana' }); });
      check('a aba mostra em qual dia ficou rascunho, uma vez só', await page.evaluate(() => { const r = [...document.querySelectorAll('#abaT .gn-vend-rasc')]; return r.length === 1 && /22\/12/.test(r[0].parentElement.textContent); }), await texto(page, '#abaT'));
      await page.evaluate(() => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Ana', loja: 'NORTE SHOPPING', cargo: 'gerente', ts: Date.now() })); localStorage.removeItem('gn_vend_adiado'); return gnVendidos.verificarAgora(); });
      check('a cobrança também avisa que há rascunho', /rascunho guardado neste aparelho/.test(await texto(page, '#gn-vend-overlay')), (await texto(page, '#gn-vend-overlay')).slice(0, 300));
    }),
    // ── 8. a trava das 11h não muda ──
    caso('prazo', [], async (page, b) => {
      await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ q: { coca_lata: '30' }, qd: {}, base: null, ts: Date.now() - 36e5, por: 'Ana' })), CH);
      await page.evaluate(([d, l]) => gnVendidos.abrirLancamento(l, d, { nome: 'Ana', loja: l, cargo: 'gerente' }), [DIA, LOJA]);
      await page.waitForSelector('#gv-lancar', { timeout: 8000 });
      check('passou das 11h: rascunho não é lançamento, continua pedindo a supervisão', !(await page.$('.gv-q')) && b.posts.length === 0);
      await abrir(page, { lib: { liberado_por: 'Sup' } });
      check('liberado, o que foi digitado a tempo está lá', (await le(page)).coca_lata === '30');
      await assinar(page); await fechou(page);
      check('e grava como atrasado, com quem liberou', (b.posts[0] || {}).atrasado === true && b.posts[0].liberado_por === 'Sup');
    }, '11:30:00'),
    // ── 9. aparelho sem espaço ──
    caso('sem espaço', [], async (page) => {
      await abrir(page);
      await page.evaluate(() => { window.gnGuardarSimples = () => false; });
      await poe(page, 'gv-q', 'coca_lata', '5');
      check('sem espaço no aparelho: avisa em vez de dizer que guardou', /não conseguiu guardar/.test(await texto(page, '#gv-rasc-st')), await texto(page, '#gv-rasc-st'));
      check('e a tela segue funcionando', /5 un/.test(await texto(page, '#gv-tot')), await texto(page, '#gv-tot'));
    }),
    // ── 9b. fechou antes de as fichas carregarem ──
    caso('fecha antes das fichas', [], async (page) => {
      await page.evaluate(() => { window.gnFichas = window.gnFichas || {}; window.gnEstoque = window.gnEstoque || {}; window.gnEstoque.consumoVenda = window.gnEstoque.consumoVenda || (() => {});
        window.__fichas = new Promise(ok => { window.__soltar = () => ok({ cad: [], fd: {} }); });
        window.gnCarnesDiario = { baseFichas: () => window.__fichas, totaisPelasFichas: () => null }; });
      await abrir(page);
      await page.evaluate(async () => { gnVendidos.fechar(); window.__soltar(); await new Promise(r => setTimeout(r, 200)); });
      check('fechar a tela antes de as fichas chegarem não dá erro', !page.erros.some(e => /querySelectorAll/.test(e)), page.erros);
    }),
    // ── 10. limpeza por versão do Lojas ──
    (async () => {
      const ctx = await browser.newContext(); await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
      await ctx.addInitScript(k => { if (!sessionStorage.getItem('semeou')) { sessionStorage.setItem('semeou', '1'); localStorage.setItem('gn_app_version', 'antiga'); localStorage.setItem(k, '{"q":{"a":"1"},"qd":{}}'); localStorage.setItem('gn_escala_cache', 'x'); } }, CH);
      const page = await ctx.newPage(); await page.goto('file://' + LOJAS);
      const r = await page.waitForFunction(() => localStorage.getItem('gn_app_version') !== 'antiga', null, { timeout: 30000 }).then(() => page.evaluate(k => ({ r: localStorage.getItem(k), c: localStorage.getItem('gn_escala_cache') }), CH), e => String(e));
      check('versão nova do Lojas limpa o cache das travas e deixa o rascunho dos Vendidos', r && !!r.r && r.c === null, r);
      await ctx.close();
    })(),
  ]);
  const meusErros = erros.filter(e => !/createClient/.test(e));
  check('nenhum erro de JavaScript', meusErros.length === 0, meusErros);
  console.log(`\n${ok} ok, ${falhou} falhou`);
  await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
