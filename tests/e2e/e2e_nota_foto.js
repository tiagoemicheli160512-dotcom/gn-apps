// Foto da nota na Entrega e número de nota já usado (dono, 28/12/2026). gn-nota-foto.js.
// Aviso do número: todas menos a Maglia, já. Foto obrigatória: todos os itens, a partir de 02/01/2027. O código de barras: e2e_nota_codigo.js.
// Dados inventados. Servido por http: o IndexedDB guarda a foto entre uma abertura e outra.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const PUB = process.env.PUB_NF || path.dirname(CAMINHOS.pub('gn-lojas.html'));
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(PUB, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': /html$/.test(f) ? 'text/html' : /js$/.test(f) ? 'text/javascript' : 'text/plain' }); r.end(e ? '' : b); }); });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const png = await (await browser.newPage()).screenshot({ clip: { x: 0, y: 0, width: 400, height: 500 } });

  let rede = 'ok', hist = [], reg = [], sobe = [], consultas = 0;
  const REC = (nf, forn, dias, item, qtd) => ({ nota_numero: nf, qtd_recebida: qtd, validado_em: new Date(AGORA - dias * 864e5).toISOString(), gn_provisoes: { loja_slug: 'bangu', fornecedor: forn, gn_catalogo: { produto: item, und: 'KG' } } });
  let AGORA = Date.parse('2027-01-12T15:00:00Z');
  const abrir = async (dia) => {
    AGORA = Date.parse(dia + 'T15:00:00Z');
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, dia + 'T12:00:00');
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()), j = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/gn_nota_foto_registrar/.test(u)) {
        if (rede === 'cai') return r.abort();
        const c = r.request().postDataJSON();
        if (rede === 'cracha') return j({ code: '28000', message: 'x' }, 401);
        reg.push(c); return j(c.p_motivo ? null : c.p_loja + '/' + c.p_id + '.jpg');
      }
      if (/gn_recebimentos/.test(u) && /nota_numero\.ilike/.test(u)) { consultas++; if (rede === 'cai') return r.abort(); return j(hist); }
      return j([]);
    });
    await ctx.route('**/storage/v1/**', r => {
      if (rede === 'cai') return r.abort();
      const b = r.request().postDataBuffer(); sobe.push({ u: r.request().url(), n: b ? b.length : 0, jpg: !!b && b[0] === 0xff && b[1] === 0xd8, h: r.request().headers() });
      return rede === 'dup' ? r.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"Duplicate"}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => { if (!/createClient|supabase is not/.test(e.message)) erros.push(e.message); });
    page._erros = erros;
    await page.goto(base + 'gn-lojas.html');
    await page.waitForFunction(() => { try { return typeof abrirModalNotaEntrega === 'function' && !!window.gnNotaFoto && typeof _epNotaPorForn !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 25000 });
    // Num aparelho novo o app pode recarregar uma vez logo depois de abrir.
    await page.waitForTimeout(1500); await page.waitForFunction(() => { try { return !!window.gnNotaFoto && typeof _epNotaPorForn !== 'undefined'; } catch (e) { return false; } });
    return page;
  };
  // Arruma a loja e toca em Confirmar no primeiro item.
  const nova = (page, o = {}) => page.evaluate(o => {
    loja = o.loja || 'BANGU'; usuarioAtual = { id: 7, nome: 'Exemplo', cargo: o.cargo || 'estoquista' };
    if (o.cracha !== false) localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: '11111111-1111-4111-8111-111111111111', usuario_id: 7 })); else localStorage.removeItem('gn_cracha_v1');
    if (!o.mantem) _epNotaPorForn = {}; _epConfirmadosSessao = {}; provisoesHistorico = [];
    provisoesEntrega = (o.itens || [['c1', 207, 'Carne de Sol'], ['c2', 14, 'Farofa']]).map((x, i) => ({ id: 'p' + i, loja_slug: LOJA_SLUG[loja], fornecedor: 'FRIGO', catalogo_id: x[0], qtd_prevista: 10, valor_previsto: 100, data_entrega: '2027-01-12', status: 'AGUARDANDO', gn_catalogo: { produto: x[2], und: 'KG', item_id: x[1] } }));
    window.__seguiu = []; window.__orig = window.__orig || confirmarEntrega; confirmarEntrega = id => window.__seguiu.push(id); showToast = () => {};
    document.getElementById('modalNotaEntrega')?.remove(); const l = document.getElementById('loginOverlay'); if (l) l.style.display = 'none';
    iniciarConfirmacaoEntrega('p0');
  }, o);
  const por = async (page, n, v) => { await page.fill('#notaEntregaNumero', n); await page.fill('#notaEntregaValor', v || '100'); };
  const salvar = async page => { await page.evaluate(() => _salvarNotaEntrega()); await page.waitForTimeout(250); };
  const foto = async page => { await page.setInputFiles('#nf-arq', { name: 'n.png', mimeType: 'image/png', buffer: png }); await page.waitForSelector('#nf-caixa img', { timeout: 8000 }); await page.waitForFunction(() => !/Lendo o código/.test(document.getElementById('nf-caixa').innerText), null, { timeout: 20000 }); };
  const ver = page => page.evaluate(() => { const m = document.getElementById('modalNotaEntrega'), t = i => ((document.getElementById(i) || {}).innerText || '').replace(/\s+/g, ' ').trim(); return { aberto: !!m, caixa: t('nf-caixa'), usada: t('nf-usada'), erro: t('notaEntregaErro'), seguiu: window.__seguiu, nota: _epNotaGet('FRIGO'), obs: _epNotaGet('FRIGO') && _epObsRecebimento(_epNotaGet('FRIGO')) }; });
  const fila = page => page.evaluate(() => gnNotaFoto.fila().then(l => l.length));

  // ── Antes de 02/01: só o aviso do número ──
  let p = await abrir('2026-12-28'), r;
  hist = []; await nova(p); r = await ver(p);
  check('antes de 02/01 a loja não vê a foto', r.aberto && r.caixa === '', r);
  await por(p, '7654321'); await salvar(p); r = await ver(p);
  check('número novo: salva com um toque só e segue para a confirmação', !r.aberto && r.seguiu.length === 1 && !r.obs, r);
  hist = [REC('7.654.321', 'FRIGO', 27, 'Carne de Sol', 100), REC('7654321', 'FRIGO', 27, 'Carne Seca', 20)];
  await nova(p); await por(p, '7654321'); await p.locator('#notaEntregaValor').blur(); await p.waitForTimeout(250); r = await ver(p);
  check('número de outro dia: avisa com o dia e os itens, antes de salvar', /já foi usada em 01\/12/.test(r.usada) && /Carne de Sol 100 kg, Carne Seca 20 kg/.test(r.usada), r);
  await salvar(p); r = await ver(p); const parou = r.aberto && /Leia o aviso/.test(r.erro); await salvar(p); r = await ver(p);
  check('é só aviso: o segundo toque segue e fica escrito no recebimento', parou && !r.aberto && r.seguiu.length === 1 && r.obs === 'NÚMERO DE NOTA JÁ USADO EM 01/12, CONFERIDO', r);
  hist = [REC('1234', 'FRIGO', 5, 'Farofa', 3), REC('1234', 'FRIGO', 12, 'Farofa', 3)];
  await nova(p); await por(p, '1234'); await salvar(p); r = await ver(p);
  check('número inventado (2 ou mais dias): ensina a marcar nota manual', /já foi usado em 2 dias/.test(r.usada) && /Chegou sem nota fiscal/.test(r.usada) && /trava a loja depois de 7 dias/.test(r.usada), r);
  await por(p, '998877'); hist = []; await salvar(p); r = await ver(p);
  check('trocou o número: o aviso some e salva', !r.aberto && r.nota.numero === '998877' && !r.obs, r);
  const pura = await p.evaluate(ag => { const u = (n, f, l) => gnNotaFoto.usada(n, f, l, ag), x = (nf, forn, d, q = 1) => ({ nf, forn, item: 'a', und: 'kg', qtd: q, ts: ag - d * 864e5 });
    return { ontem: u('55555', 'F', [x('55555', 'F', 1)]), dois: !!u('55555', 'F', [x('55555', 'F', 2)]), curtoOutro: u('1234', 'F', [x('1234', 'G', 9)]), longoOutro: !!u('385717', 'F', [x('385717', 'G', 9)]), parte: u('55555', 'F', [x('1555557', 'F', 9)]), zero: u('55555', 'F', [x('55555', 'F', 9, 0)]), velha: u('55555', 'F', [x('55555', 'F', 121)]) }; }, AGORA);
  check('regra: entrega de ontem, número curto de outro fornecedor, parte de número, item zerado e nota velha não avisam', !pura.ontem && pura.dois && !pura.curtoOutro && pura.longoOutro && !pura.parte && !pura.zero && !pura.velha, pura);
  rede = 'cai'; await nova(p); await por(p, '445566'); await salvar(p); await p.waitForTimeout(300); r = await ver(p);
  check('sem internet: não avisa e não segura a loja', !r.aberto && r.seguiu.length === 1, r); rede = 'ok';
  consultas = 0; hist = [REC('7654321', 'FRIGO', 27, 'x', 1)]; await nova(p, { loja: 'MAGLIA' }); await por(p, '7654321'); await salvar(p); r = await ver(p);
  check('Maglia fica fora', !r.aberto && !r.usada && consultas === 0, { r, consultas }); hist = [];
  await nova(p, { cargo: 'mestre' }); r = await ver(p);
  check('o mestre já vê a foto antes da data', /Tirar foto da nota/.test(r.caixa), r);
  check('nenhum erro de JavaScript (antes da data)', p._erros.length === 0, p._erros); await p.context().close();

  // ── A partir de 02/01 ──
  p = await abrir('2027-01-12'); reg = []; sobe = [];
  await nova(p); await por(p, '5551234'); await salvar(p); r = await ver(p);
  check('carne sem foto: não salva e diz o que falta', r.aberto && /Falta a foto/.test(r.erro) && r.seguiu.length === 0, r);
  await foto(p); r = await ver(p); check('a loja vê a foto e pode tirar outra', /Foto guardada/.test(r.caixa) && /Tirar outra/.test(r.caixa), r);
  const larg = await p.evaluate(() => { const m = document.querySelector('#modalNotaEntrega > div'); return { corta: m.scrollWidth > m.clientWidth + 1, alvo: Math.min(...[...document.querySelectorAll('#nf-caixa button')].map(b => b.getBoundingClientRect().height)) }; });
  check('cabe em 360 px, com botão de 44 px', !larg.corta && larg.alvo >= 44, larg);
  if (process.env.FOTO_NF) await p.screenshot({ path: process.env.FOTO_NF });
  await salvar(p); await p.waitForTimeout(500); r = await ver(p);
  check('com a foto: segue, sobe em JPEG e a fila esvazia', !r.aberto && r.seguiu.length === 1 && reg.length === 1 && reg[0].p_loja === 'bangu' && reg[0].p_nota === '5551234' && sobe.length === 1 && sobe[0].jpg && sobe[0].u.endsWith('/gn-notas/bangu/' + reg[0].p_id + '.jpg') && await fila(p) === 0, { reg, sobe: sobe.length, r });
  const outro = await p.evaluate(() => { window.__seguiu = []; iniciarConfirmacaoEntrega('p1'); return { modal: !!document.getElementById('modalNotaEntrega'), s: window.__seguiu }; });
  check('uma foto só: o segundo item não pede de novo', !outro.modal && outro.s.length === 1, outro);
  await p.evaluate(() => trocarNotaEntrega('FRIGO')); await por(p, '9990001'); await salvar(p); r = await ver(p);
  check('trocou para outra nota: pede a foto dela', r.aberto && /número mudou/.test(r.erro) && /Tirar foto da nota/.test(r.caixa), r);
  await nova(p, { itens: [['c2', 14, 'Farofa']] }); r = await ver(p); check('sem carne também pede foto (todas as notas)', r.aberto && /Tirar foto da nota/.test(r.caixa), r);
  const semFoto = await p.evaluate(() => { _epNotaSet('FRIGO', '5552000', 10, {}); window.__seguiu = []; document.getElementById('modalNotaEntrega')?.remove(); iniciarConfirmacaoEntrega('p0'); return { modal: !!document.getElementById('nf-caixa'), s: window.__seguiu.length }; });
  check('nota do dia que ficou sem foto: pede a foto antes de confirmar', semFoto.modal && semFoto.s === 0, semFoto);
  // Sem câmera
  reg = []; sobe = []; await nova(p); await por(p, '5553000'); await p.click('[data-nf="semfoto"]'); await salvar(p); r = await ver(p);
  const semMotivo = r.aberto && /Escolha por que/.test(r.erro); await p.selectOption('#nf-motivo', { index: 1 }); await salvar(p); await p.waitForTimeout(300); r = await ver(p);
  check('sem câmera: exige o motivo, segue e registra sem arquivo', semMotivo && !r.aberto && reg.length === 1 && /Câmera/.test(reg[0].p_motivo) && sobe.length === 0 && /^SEM FOTO DA NOTA: Câmera/.test(r.obs), { r, reg });
  await nova(p); await p.check('#notaEntregaSemNota'); await p.evaluate(() => _epNotaToggleSemNota()); await p.selectOption('#notaEntregaMotivo', { index: 1 }); await salvar(p); r = await ver(p);
  check('"Chegou sem nota fiscal" não pede foto', !r.aberto && r.seguiu.length === 1, r);
  // Sem internet: guarda, sobrevive a fechar o app e sobe depois
  reg = []; sobe = []; rede = 'cai'; await nova(p); await por(p, '5554000'); await foto(p); await salvar(p); await p.waitForTimeout(500); r = await ver(p);
  const av = await p.evaluate(() => gnNotaFoto.avisoHtml());
  check('sem internet: confirma na hora e a foto fica guardada', !r.aberto && r.seguiu.length === 1 && await fila(p) === 1 && /1 foto de nota ainda não subiu/.test(av) && /sozinha/.test(av), { r, av });
  await p.reload(); await p.waitForFunction(() => !!window.gnNotaFoto); rede = 'cracha';
  await p.evaluate(() => { usuarioAtual = { id: 7, nome: 'Exemplo', cargo: 'estoquista' }; return gnNotaFoto.enviar(); });
  check('crachá vencido: a foto fica e o aviso pede a senha', await fila(p) === 1 && /Confirmar senha/.test(await p.evaluate(() => gnNotaFoto.avisoHtml())) && await p.evaluate(() => !localStorage.getItem('gn_cracha_v1')));
  rede = 'dup'; await p.evaluate(() => { localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 't', usuario_id: 7 })); return gnNotaFoto.enviar(); });
  check('voltou a internet, depois de fechar o app: sobe a mesma foto, e resposta perdida não prende', reg.length === 1 && reg[0].p_nota === '5554000' && sobe.length === 1 && sobe[0].jpg && await fila(p) === 0 && await p.evaluate(() => gnNotaFoto.avisoHtml()) === '', { reg: reg.length, sobe: sobe.length });
  rede = 'ok';
  const nada = await p.evaluate(() => { const g = window.gnNotaFoto; window.gnNotaFoto = undefined; try { loja = 'BANGU'; return _epNotaPedir('NINGUEM') === true; } finally { window.gnNotaFoto = g; } });
  check('sem o arquivo do módulo a Entrega funciona como antes', nada);
  check('nenhum erro de JavaScript (depois da data)', p._erros.length === 0, p._erros); await p.context().close();

  // ── Painel ──
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2027-01-12T12:00:00'); let lista = 'ok'; const pedidos = [];
  await ctx.route('**/rest/v1/rpc/gn_notas_fotos_listar**', q => lista === 'cracha' ? q.fulfill({ status: 401, contentType: 'application/json', body: '{"code":"28000"}' }) : q.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
    { id: 'a', loja_slug: 'bangu', fornecedor: 'FRIGO', nota_numero: '5551234', motivo: null, por: 'Exemplo', tirada_em: '2027-01-12T13:00:00Z', arquivo: 'bangu/a.jpg' },
    { id: 'b', loja_slug: 'caxias', fornecedor: 'FRIGO <b>', nota_numero: '777000', motivo: 'Nota rasgada ou apagada', por: 'Outro', tirada_em: '2027-01-11T13:00:00Z', arquivo: null }]) }));
  await ctx.route('**/storage/v1/**', q => { pedidos.push({ u: q.request().url(), c: q.request().headers()['x-gn-cracha'] }); q.fulfill({ status: 200, contentType: 'image/png', body: png }); });
  p = await ctx.newPage(); await p.goto(base + 'gn-lojas-config.js'); await p.setContent('<div id="cx"></div>');
  await p.addScriptTag({ content: "window.GN_SB_URL='https://x.supabase.co';window.GN_SB_KEY='k';var session={id:1,nome:'Mestre'};window.gnCrachaDe=()=>localStorage.getItem('ck');window.gnCrachaLimpar=()=>localStorage.removeItem('ck');" });
  for (const f of ['gn-entrega-peso.js', 'gn-nota-foto.js']) await p.addScriptTag({ url: base + f });
  const mostra = async ck => { await p.evaluate(ck => { ck ? localStorage.setItem('ck', ck) : localStorage.removeItem('ck'); const c = document.getElementById('cx'); c.innerHTML = '<div class="enp-item" data-loja="bangu" data-tk="5551234"></div><div class="enp-item" data-loja="caxias" data-tk="5551234"></div><div class="enp-item" data-loja="caxias" data-tk="777000"></div>'; return gnNotaFoto.painel(c, { dias: 14, cores: { b1: '#ddd', t2: '#333', mut: '#666', warn: '#b45309' }, nomes: { caxias: 'Caxias' } }); }, ck); await p.waitForTimeout(300); return p.evaluate(() => ({ t: document.getElementById('cx').innerText, h: document.getElementById('cx').innerHTML, img: [...document.querySelectorAll('.enp-item')].map(e => e.querySelectorAll('img').length) })); };
  let m = await mostra('ck1');
  check('Painel: a foto aparece só na loja e na nota dela', JSON.stringify(m.img) === '[1,0,0]' && /por Exemplo/.test(m.t) && /Sem foto: Nota rasgada/.test(m.t), m.t);
  check('Painel: quem confirmou sem foto fica na lista, e texto não vira HTML', /1 nota sem foto/.test(m.t) && !/FRIGO <b>,/.test(m.h) && /Caxias/.test(m.h), m.h.slice(-600));
  check('foto protegida: vai o crachá e um endereço que não se repete', pedidos.length === 1 && pedidos[0].c === 'ck1' && /\?v=[0-9a-f-]{36}$/.test(pedidos[0].u), pedidos);
  await p.click('.nf-foto button'); const z = await p.evaluate(() => !!document.getElementById('nf-zoom')); await p.click('#nf-zoom img'); const zoom = await p.evaluate(() => document.querySelector('#nf-zoom img').offsetWidth); await p.click('#nf-zoom button');
  check('toca na foto: abre grande, aproxima e fecha', z && zoom > 800 && await p.evaluate(() => !document.getElementById('nf-zoom')), { z, zoom });
  m = await mostra(null); check('sem crachá: pede a senha uma vez, sem foto na tela', /Confirmar senha para ver as fotos/.test(m.t) && m.img.every(x => x === 0), m.t);
  lista = 'cracha'; m = await mostra('velho'); check('crachá vencido no Painel: volta a pedir a senha', /Confirmar senha para ver as fotos/.test(m.t), m.t);

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close(); srv.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
