// Número da nota lido do código de barras da foto, na Entrega (dono, 02/01/2027). gn-nota-codigo.js + gn-nota-foto.js.
// As notas são desenhadas aqui (tests/fixtures/nota_danfe.js), com código de barras de verdade e dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { danfe, chave } = require('../fixtures/nota_danfe');
const PUB = process.env.PUB_NF || path.dirname(CAMINHOS.pub('gn-lojas.html')), FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

(async () => {
  let semLeitor = false;
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(PUB, u); if (semLeitor && /zxing/.test(u)) { r.writeHead(503); return r.end(); }
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': /html$/.test(f) ? 'text/html; charset=utf-8' : /js$/.test(f) ? 'text/javascript; charset=utf-8' : /wasm$/.test(f) ? 'application/wasm' : 'text/plain' }); r.end(e ? '' : b); }); });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const px = await browser.newPage(), F = {};
  const fazer = async (n, o) => { F[n] = await danfe(px, o); };
  await fazer('boa', { numero: 2481630 }); await fazer('outra', { numero: 905117, aamm: '2612' }); await fazer('deitada', { numero: 2481630, giro: 90 });
  await fazer('tremida', { numero: 2481630, borra: 2 }); await fazer('longe', { numero: 66240, largura: 900, altura: 1600, jpg: .6 }); await fazer('perto', { numero: 66240, perto: true, folha: 2.4, borra: 2 });
  await fazer('sem', { numero: 1, semCodigo: true }); await fazer('velha', { numero: 700123, aamm: '2609' }); await fazer('frete', { numero: 888777, modelo: '57' });
  await fazer('errada', { numero: 2481630, chave: chave({ numero: 2481630 }).slice(0, 43) + ((Number(chave({ numero: 2481630 })[43]) + 1) % 10) });
  await px.close();

  let reg = [], sobe = [], cnpj = [], pediuCnpj = [];
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: FOTOS ? 2 : 1, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2027-01-12T12:00:00');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), j = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_nota_foto_registrar/.test(u)) { const c = r.request().postDataJSON(); reg.push(c); return j(c.p_motivo ? null : c.p_loja + '/' + c.p_id + '.jpg'); }
    if (/gn_nota_cnpj_fornecedores/.test(u)) { pediuCnpj.push(r.request().postDataJSON()); return cnpj === 'cai' ? r.abort() : j(cnpj); }
    return j([]);
  });
  await ctx.route('**/storage/v1/**', r => { sobe.push(r.request().postDataBuffer().length); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => { if (!/createClient|supabase is not/.test(e.message)) erros.push(e.message); });
  await p.goto(base + 'gn-lojas.html');
  const pronto = () => p.waitForFunction(() => { try { return typeof abrirModalNotaEntrega === 'function' && !!window.gnNotaFoto && typeof _epNotaPorForn !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await pronto(); await p.waitForTimeout(1500); await pronto();
  const nova = (forn = 'FRIGO') => p.evaluate(forn => {
    loja = 'BANGU'; usuarioAtual = { id: 7, nome: 'Exemplo', cargo: 'estoquista' };
    localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: '11111111-1111-4111-8111-111111111111', usuario_id: 7 }));
    _epNotaPorForn = {}; _epConfirmadosSessao = {}; provisoesHistorico = [];
    provisoesEntrega = [{ id: 'p0', loja_slug: 'bangu', fornecedor: forn, catalogo_id: 'c', qtd_prevista: 10, valor_previsto: 100, data_entrega: '2027-01-12', status: 'AGUARDANDO', gn_catalogo: { produto: 'Farofa', und: 'KG', item_id: 14 } }];
    window.__seguiu = []; confirmarEntrega = id => window.__seguiu.push(id); showToast = () => {};
    document.getElementById('modalNotaEntrega')?.remove(); const l = document.getElementById('loginOverlay'); if (l) l.style.display = 'none';
    iniciarConfirmacaoEntrega('p0');
  }, forn);
  const ver = () => p.evaluate(() => { const t = i => ((document.getElementById(i) || {}).innerText || '').replace(/\s+/g, ' ').trim(); return { aberto: !!document.getElementById('modalNotaEntrega'), caixa: t('nf-caixa'), erro: t('notaEntregaErro'), n: (document.getElementById('notaEntregaNumero') || {}).value, seguiu: window.__seguiu.length, cartoes: document.querySelectorAll('.nf-cartao').length }; });
  const tirar = async (nome, botao = '[data-nf="tirar"]') => {
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(botao)]);
    await fc.setFiles({ name: 'n.jpg', mimeType: 'image/jpeg', buffer: F[nome] });
    await p.waitForTimeout(150); await p.waitForFunction(() => { const c = document.getElementById('nf-caixa'); return c && !c.style.opacity && !/Lendo o código/.test(c.innerText); }, null, { timeout: 20000 }); await p.waitForTimeout(80); return ver();
  };
  const salvar = async () => { await p.evaluate(() => _salvarNotaEntrega()); await p.waitForTimeout(300); return ver(); };
  const tela = async n => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, n + '.png') }); };

  // A chave
  const K = await p.evaluate(l => l.map(t => { const c = gnNotaCodigo.chave(t); return c && [c.numero, c.cnpj, c.ano, c.mes]; }), [chave({ numero: 2481630 }), chave({ numero: 2481630 }).slice(0, 43) + 'x', '123', null, chave({ numero: 5, modelo: '57' }), chave({ numero: 42, aamm: '2713' }), chave({ numero: 1423 })]);
  check('chave: número sem zeros, CNPJ, ano e mês; recusa lixo, frete e mês impossível', JSON.stringify(K) === '[["2481630","11222333000181",2027,1],null,null,null,null,null,["1423","11222333000181",2027,1]]', K);
  const troca = await p.evaluate(k => { let passou = 0; for (let i = 0; i < 44; i++) for (let d = 1; d < 10; d++) { const t = k.slice(0, i) + (Number(k[i]) + d) % 10 + k.slice(i + 1); if (gnNotaCodigo.chave(t)) passou++; } return passou; }, chave({ numero: 2481630 }));
  check('um algarismo lido errado não passa (396 trocas; sobra só o que a própria conta da Receita não distingue)', troca <= 12, troca);

  // Foto boa
  await nova(); let r = await ver(); check('a tela pede a foto da folha inteira', /Tirar foto da nota/.test(r.caixa) && /código de barras/.test(r.caixa), r); await tela('1_pede');
  r = await tirar('boa'); check('foto boa: o número entra sozinho', r.n === '2481630' && /✓ Nota lida/.test(r.caixa) && !r.erro, r); await tela('2_lida');
  const larg = await p.evaluate(() => { const m = document.querySelector('#modalNotaEntrega > div'); return { corta: m.scrollWidth > m.clientWidth + 1, alvo: Math.min(...[...document.querySelectorAll('#nf-caixa button')].map(b => b.getBoundingClientRect().height)) }; });
  check('cabe em 360 px, com botão de 44 px', !larg.corta && larg.alvo >= 44, larg);
  await p.fill('#notaEntregaValor', '1842.5'); r = await salvar();
  check('salva e segue: sobe a foto com a chave', !r.aberto && r.seguiu === 1 && reg.length === 1 && reg[0].p_nota === '2481630' && reg[0].p_chave === chave({ numero: 2481630 }) && reg[0].p_valor === 1842.5 && sobe.length === 1 && sobe[0] < 1.5e6, { r, reg, sobe });
  await nova(); r = await tirar('deitada'); check('foto deitada lê', r.n === '2481630', r);
  await nova(); r = await tirar('tremida'); check('foto um pouco tremida lê', r.n === '2481630', r);

  // Duas notas na mesma entrega
  reg = []; await nova(); await tirar('boa'); r = await tirar('outra', '[data-nf="outra"]');
  check('duas notas: os dois números no campo', r.n === '2481630 / 905117' && r.cartoes === 2, r); await tela('3_duas');
  r = await tirar('deitada', '[data-nf="outra"]'); check('a mesma nota de novo não entra duas vezes', r.cartoes === 2 && /já está aqui/.test(r.erro) && r.n === '2481630 / 905117', r);
  await p.fill('#notaEntregaValor', '100'); r = await salvar(); await p.waitForTimeout(300);
  check('cada foto sobe com o número dela', !r.aberto && reg.map(x => x.p_nota).sort().join() === '2481630,905117' && new Set(reg.map(x => x.p_id)).size === 2, reg);
  check('o campo com as duas casa nota por nota', JSON.stringify(await p.evaluate(() => _nfNumTokens('2481630 / 905117'))) === '["2481630","905117"]');

  // Não leu
  reg = []; await nova(); r = await tirar('longe'); check('código pequeno demais: guarda a foto e pede outra só do código', !r.n && /código não leu/.test(r.caixa) && /Foto do código/.test(r.caixa), r); await tela('4_nao_leu');
  r = await tirar('perto', '[data-nf="codigo"]'); check('de perto lê, e continua uma nota só', r.n === '66240' && r.cartoes === 1 && /✓ Nota lida/.test(r.caixa), r);
  await nova(); await tirar('longe'); r = await tirar('sem', '[data-nf="codigo"]'); check('nem de perto: diz que ainda não leu', /Ainda não leu/.test(r.caixa) && !r.n, r);
  await p.fill('#notaEntregaNumero', '66240'); await p.fill('#notaEntregaValor', '100'); r = await salvar();
  check('a pessoa digita e segue: a loja nunca fica presa', !r.aberto && r.seguiu === 1 && reg.length === 1 && reg[0].p_nota === '66240' && !('p_chave' in reg[0]), { r, reg });
  await nova(); r = await tirar('frete'); check('papel do frete (CT-e) não vira nota', !r.n && /não leu/.test(r.caixa), r);
  await nova(); r = await tirar('errada'); check('código com o dígito que não fecha não vira número', !r.n, r);

  // Digitado x foto
  reg = []; await nova(); await p.fill('#notaEntregaNumero', '2481603'); r = await tirar('boa');
  check('o que a pessoa já digitou não é apagado', r.n === '2481603', r); await p.fill('#notaEntregaValor', '100'); r = await salvar();
  check('digitado diferente da foto: para e mostra os dois', r.aberto && /A foto é da nota 2481630, e o número digitado é 2481603/.test(r.erro), r); await tela('5_diferente');
  r = await salvar(); check('é só aviso: o segundo toque segue, e a chave certa vai junto', !r.aberto && reg[0].p_nota === '2481603' && reg[0].p_chave === chave({ numero: 2481630 }), { r, reg });
  await nova(); await p.fill('#notaEntregaNumero', '2481630-905117'); await tirar('boa'); await p.fill('#notaEntregaValor', '100'); r = await salvar(); check('digitou também a nota que não fotografou: segue', !r.aberto, r);
  await nova(); await tirar('boa'); r = await tirar('outra', '[data-nf="trocar"]'); check('tirar outra no lugar: troca o número junto', r.n === '905117' && r.cartoes === 1, r);

  // Nota errada
  await nova(); r = await tirar('velha'); check('nota de meses atrás avisa', /Esta nota é de 09\/2026/.test(r.caixa) && r.n === '700123', r);
  cnpj = [{ fornecedor: 'OUTRO', notas: 9 }]; pediuCnpj = []; await nova(); await tirar('boa'); await p.waitForTimeout(200); r = await ver();
  check('CNPJ que sempre veio de outro fornecedor avisa', /costuma ser de OUTRO, e aqui é FRIGO/.test(r.caixa) && pediuCnpj[0].p_cnpj === '11222333000181', { r, pediuCnpj }); await tela('6_fornecedor');
  await p.fill('#notaEntregaValor', '100'); r = await salvar(); check('e não segura a loja', !r.aberto, r);
  cnpj = [{ fornecedor: 'OUTRO', notas: 9 }, { fornecedor: 'FRIGO', notas: 1 }]; await nova(); await tirar('boa'); await p.waitForTimeout(200); r = await ver(); check('mesmo CNPJ nos dois fornecedores: não avisa', !/costuma/.test(r.caixa), r);
  cnpj = [{ fornecedor: 'OUTRO', notas: 2 }]; await nova(); await tirar('boa'); await p.waitForTimeout(200); r = await ver(); check('com menos de 3 notas vistas: não avisa', !/costuma/.test(r.caixa), r);
  cnpj = 'cai'; await nova(); r = await tirar('boa'); check('sem internet para conferir o CNPJ: o número entra igual', r.n === '2481630', r); cnpj = [];

  // Leitor fora do ar
  await p.evaluate(() => gnNotaCodigo.parar()); semLeitor = true; await ctx.route('**/zxing-3.1.10/**', q => q.abort());
  await nova(); r = await tirar('boa'); check('leitor não baixou: a foto fica e dá para digitar', /não leu/.test(r.caixa) && !r.n, r);
  await p.fill('#notaEntregaNumero', '2481630'); await p.fill('#notaEntregaValor', '100'); r = await salvar(); check('e a loja confirma a entrega', !r.aberto && r.seguiu === 1, r);
  await p.evaluate(() => { window.__gc = window.gnNotaCodigo; window.gnNotaCodigo = undefined; }); await nova(); await tirar('boa'); await p.fill('#notaEntregaNumero', '2481630'); await p.fill('#notaEntregaValor', '100'); r = await salvar();
  check('sem o arquivo do leitor a foto funciona como antes', !r.aberto && r.seguiu === 1, r); await p.evaluate(() => { window.gnNotaCodigo = window.__gc; });
  check('nenhum erro de JavaScript', erros.length === 0, erros); await ctx.close();

  // Painel
  const c2 = await browser.newContext({ viewport: { width: 360, height: 800 }, timezoneId: 'America/Sao_Paulo' }); await CAMINHOS.fixarRelogio(c2, '2027-01-12T12:00:00');
  const linha = (i, n, k) => ({ id: 'x' + i, loja_slug: 'bangu', fornecedor: 'FRIGO', nota_numero: n, motivo: null, por: 'Exemplo', tirada_em: '2027-01-12T13:00:00Z', arquivo: null, chave: k || null }); const pag = [];
  await c2.route('**/rpc/gn_notas_fotos_listar**', q => { const de = Number(new URL(q.request().url()).searchParams.get('offset')); pag.push(de); q.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(de === 0 ? Array.from({ length: 1000 }, (_, i) => linha(i, '500' + i)) : [linha('a', '2481603', chave({ numero: 2481630 })), linha('b', '905117', chave({ numero: 905117 }))]) }); });
  const q = await c2.newPage(); await q.goto(base + 'gn-lojas-config.js'); await q.setContent('<div id="cx"></div>');
  await q.addScriptTag({ content: "window.GN_SB_URL='https://x.supabase.co';window.GN_SB_KEY='k';var session={id:1,nome:'Mestre'};window.gnCrachaDe=()=>'t';window.gnCrachaLimpar=()=>{};" });
  for (const f of ['gn-entrega-peso.js', 'gn-nota-codigo.js', 'gn-nota-foto.js']) await q.addScriptTag({ url: base + f });
  await q.evaluate(() => gnNotaFoto.painel(document.getElementById('cx'), { dias: 14, cores: {}, nomes: { bangu: 'Bangu' } })); const txt = (await q.textContent('#cx')).replace(/\s+/g, ' ');
  check('Painel: só a nota digitada diferente da foto aparece, com o número certo', /1 nota com número diferente da foto/.test(txt) && /Bangu, 12\/01: na foto é 2481630 ?FRIGO, nota 2481603, por Exemplo/.test(txt) && !/905117/.test(txt), txt.slice(0, 300));
  check('Painel: passa de 1.000 fotos sem cortar', pag.join() === '0,1000', pag);

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close(); srv.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
