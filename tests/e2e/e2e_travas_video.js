// "Como resolver" dentro da trava (02/01/2027, pedido do dono): "não teria como colocar a opção quando aparecesse as abas
// das travas, mostrar o vídeo como a pessoa tem que fazer, o que ela precisa fazer para poder destravar?"
// Cobra: toda trava tem o botão certo; nada baixa antes do toque; a folha abre por cima, toca o vídeo, mostra os passos e
// fecha deixando a trava igual; sem internet avisa e deixa tentar de novo; nada passa da largura; nada é liberado nem gravado.
const fs = require('fs'), C = require('../_env'), { chromium } = require('playwright');
const SB = fs.readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
if (!fs.existsSync(C.pub('gn-trava-video.js'))) { console.log('FALHOU: o vídeo nas travas não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }

// ── Mapa, sem navegador ───────────────────────────────────────────────────────
const le = f => fs.readFileSync(C.pub(f), 'utf8'), w = { location: { pathname: '' } };
new Function('window', le('gn-ajuda-conteudo.js'))(w);
new Function('window', 'document', 'localStorage', 'sessionStorage', 'location', 'setInterval', 'setTimeout', 'fetch', le('gn-travas-registro.js'))(w, { addEventListener() {}, readyState: 'loading' }, { getItem: () => null }, { getItem: () => null }, { pathname: '' }, () => 0, () => 0, () => Promise.reject());
const R = w.GN_TRAVAS_RESOLVER, A = id => w.gnAjuda.assuntos.find(a => a.id === id), tipos = Object.keys(R);
check('todo assunto citado existe na Ajuda (' + tipos.length + ' travas)', tipos.every(t => R[t].a.length && R[t].a.every(A)), tipos.filter(t => !R[t].a.every(A)));
check('o botão promete vídeo só quando o assunto principal tem vídeo', tipos.every(t => !!R[t].v === !!A(R[t].a[0]).video), tipos.filter(t => !!R[t].v !== !!A(R[t].a[0]).video));
const semMapa = Object.keys(w.GN_TRAVAS_ROTULOS).filter(t => !R[t]);
check('todo tipo de trava do registro tem "como resolver" (fora a venda de 2026, que já é o formulário)', semMapa.join() === 'venda_hist', semMapa);
const ONDE = { 'gn-nf-acesso.js': ['nota_fiscal'], 'gn-entrega-acesso.js': ['entrega'], 'gn-aval-acesso.js': ['avaliacoes'], 'gn-semlanc-acesso.js': ['semlanc'], 'gn-validade-acesso.js': ['validade'], 'gn-utensilios-acesso.js': ['utensilios'],
  'gn-escala-acesso.js': ['escala'], 'gn-desperdicio-acesso.js': ['desperdicio'], 'gn-vendidos.js': ['vendidos'], 'gn-folgas-domingo.js': ['folgas'], 'gn-home.html': ['caixa', 'barris_contagem', 'semlanc'], 'gn-lojas.html': ['nota_fiscal', 'entrega', 'emprestimo', 'barris_contagem'] };
const faltam = Object.entries(ONDE).flatMap(([f, l]) => l.filter(t => !le(f).includes("gnTravaVideoHtml('" + t + "'")).map(t => f + ':' + t));
check('cada tela de trava põe o botão do tipo dela', !faltam.length, faltam);
check('Check-list: as duas telas de pendência põem o botão de cada pendência', (le('gn-checklist.html').match(/gnTravaVideoHtml\(CHK_TRAVA_TIPO\[p\.chave\]/g) || []).length === 2);

// ── No navegador ──────────────────────────────────────────────────────────────
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', jpg: 'image/jpeg', mp4: 'video/mp4', css: 'text/css' };
const baixou = []; let cair = null;
const srv = require('http').createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '').replace(/\.\./g, ''); baixou.push(u); if (cair && cair.test(u)) { return q.destroy(); }
  fs.readFile(C.pub(u), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPO[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); });
(async () => {
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); const RAIZ = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {}), erros = [], gravou = [];
  const abrir = async (arq, larg, sess) => {
    const ctx = await b.newContext({ viewport: { width: larg, height: larg > 1000 ? 768 : 740 }, hasTouch: larg < 1000, isMobile: larg < 1000 });
    await C.fixarRelogio(ctx, '2027-01-02T12:16:00-03:00');
    await ctx.route(u => !u.href.startsWith(RAIZ), r => { const q = r.request(); if (/rest\/v1/.test(q.url())) { if (q.method() !== 'GET' && !/rpc\/gn_(nf|travas|entrega|leitura)|rpc\/verificar|gn_erros|gn_log/.test(q.url())) gravou.push(q.method() + ' ' + q.url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); } if (/supabase-js/.test(q.url())) return r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }); return r.abort(); });
    await ctx.addInitScript(s => { try { localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ id: 7, nome: 'Teste', ts: Date.now() }, s))); localStorage.setItem('gn_aviso_guia_v1', '1'); } catch (e) {} }, sess);
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(arq + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(RAIZ + arq); await p.waitForFunction(() => window.gnTravaVideoHtml && window.gnNfSemana && window.gnNfSemana.mostrar, null, { timeout: 30000 }); return { ctx, p };
  };
  const GER = { cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true, checklist: true, lojas: true, comissoes: true, avaliacoes: true } };
  // Supervisão não é travada: as travas daqui são desenhadas à mão, sem as outras por cima.
  const SUP = Object.assign({}, GER, { cargo: 'supervisor' });
  const nota = p => p.evaluate(() => window.gnNfSemana.mostrar({ cargo: 'gerente', loja: 'BANGU', nome: 'Teste' }, { bloqueado: true, pend: [], notas: [{ fornecedor: 'EXEMPLO', numero: '1372', nota_valor: 312, recebido_em: '2026-12-24' }] }));
  const trava = p => p.evaluate(() => { const e = document.getElementById('gn-nf-bloqueio'); return e ? e.textContent : ''; });
  const folha = p => p.evaluate(() => { const h = document.getElementById('gn-trava-video'); if (!h) return null; const r = h.shadowRoot, f = r.querySelector('.f'), v = r.querySelector('video'); return { tit: r.querySelector('h1').textContent, passos: r.querySelectorAll('li').length, src: v && v.getAttribute('src'), toca: !!v && (!v.paused || !!r.querySelector('.v button')), outros: r.querySelectorAll('[data-v]').length, topo: document.elementFromPoint(innerWidth / 2, innerHeight / 2) === h, sobra: f.scrollWidth - f.clientWidth, main: r.querySelector('main').scrollWidth - r.querySelector('main').clientWidth }; });

  // 1. A trava da foto (nota recebida e não lançada), num app qualquer
  let { ctx, p } = await abrir('gn-comissoes.html', 360, SUP); await nota(p); const antes = await trava(p);
  check('trava da nota mostra o botão do vídeo, entre Lançar e Já lancei', /Lançar as notas no app Lojas.*Ver o vídeo: como fazer.*Já lancei/.test(antes), antes.slice(-260));
  check('sem tocar, nada da folha nem do vídeo foi baixado', !baixou.some(u => /mp4|gn-trava-video|gn-ajuda-conteudo/.test(u)), baixou.filter(u => /mp4|ajuda/.test(u)));
  await p.tap('#gn-nf-bloqueio .gn-trava-video-bt'); await p.waitForFunction(() => document.getElementById('gn-trava-video'), null, { timeout: 8000 }); await p.waitForTimeout(400);
  let f = await folha(p);
  check('abre por cima da trava, no vídeo "Lançar a nota fiscal", com os passos', f.topo && f.tit === 'Lançar a nota fiscal' && f.src === 'ajuda/lj-nota.mp4' && f.passos >= 5 && f.toca, f);
  check('só aquele vídeo foi baixado', baixou.filter(u => /mp4$/.test(u)).every(u => u === 'ajuda/lj-nota.mp4') && baixou.some(u => /mp4$/.test(u)), baixou.filter(u => /mp4$/.test(u)));
  check('e oferece os outros dois casos da nota', f.outros === 2, f);
  await p.evaluate(() => document.getElementById('gn-trava-video').shadowRoot.querySelector('[data-v="lj-numero"]').click()); f = await folha(p);
  check('tocou em outro caso: troca o vídeo e os passos', f.src === 'ajuda/lj-numero.mp4' && /número/i.test(f.tit) && f.outros === 2, f);
  await nota(p); check('a trava se redesenha por baixo e o vídeo continua na frente', (await folha(p)).topo);
  await p.evaluate(() => document.getElementById('gn-trava-video').shadowRoot.querySelector('.ok').click());
  check('fechou: volta para a mesma trava, ainda travada', !(await folha(p)) && await trava(p) === antes);
  await p.tap('#gn-nf-bloqueio .gn-trava-video-bt'); await p.waitForFunction(() => document.getElementById('gn-trava-video')); await p.keyboard.press('Escape'); check('Esc também fecha, e só a folha', !(await folha(p)) && await trava(p) === antes);
  // vídeo que não abre: os passos ficam
  cair = /chk-vencido\.mp4/; await p.evaluate(() => window.gnTravaVideo('validade')); await p.waitForFunction(() => /não abriu/.test(document.getElementById('gn-trava-video').shadowRoot.querySelector('.s').textContent), null, { timeout: 8000 }).catch(() => {});
  check('vídeo que não abre: avisa, e o passo a passo continua ali', await p.evaluate(() => { const r = document.getElementById('gn-trava-video').shadowRoot; return /não abriu/.test(r.querySelector('.s').textContent) && r.querySelectorAll('li').length >= 5; })); cair = null; await p.evaluate(() => window.gnTravaVideoFechar());
  // todas as travas × larguras
  const ruins = []; for (const l of [320, 360, 412, 1366]) { await p.setViewportSize({ width: l, height: l > 1000 ? 768 : 740 }); for (const t of tipos) { await p.evaluate(t => window.gnTravaVideo(t), t); const x = await folha(p); if (!x || !x.topo || x.sobra > 0 || x.main > 0 || x.passos < 4 || !!x.src !== !!R[t].v) ruins.push([l, t, x]); await p.evaluate(() => window.gnTravaVideoFechar()); } }
  check(tipos.length + ' travas × 4 larguras: abre a certa, na frente, sem passar da largura', !ruins.length, ruins);
  await ctx.close();

  // 2. Sem internet no toque
  ({ ctx, p } = await abrir('gn-comissoes.html', 360, SUP)); await nota(p); cair = /gn-trava-video\.js/; await p.tap('#gn-nf-bloqueio .gn-trava-video-bt');
  await p.waitForFunction(() => /Sem internet/.test(document.querySelector('#gn-nf-bloqueio .gn-trava-video-bt').textContent), null, { timeout: 8000 }).catch(() => {});
  check('sem internet: o botão avisa e a trava continua inteira', /Sem internet agora/.test(await trava(p)) && /Lançar as notas no app Lojas/.test(await trava(p)) && !(await folha(p)));
  cair = null; await p.tap('#gn-nf-bloqueio .gn-trava-video-bt'); await p.waitForFunction(() => document.getElementById('gn-trava-video'), null, { timeout: 8000 }).catch(() => {}); check('a internet voltou: o próximo toque abre', !!(await folha(p)));
  await ctx.close();

  check('nada foi gravado no banco por causa da folha', !gravou.length, gravou);

  // 3. As outras telas de trava, desenhadas pelos próprios apps
  ({ ctx, p } = await abrir('gn-lojas.html', 360, SUP)); await C.esperarApp(p, ['_entregasVencidasAtivas', '_barrisSemPendente'], ['_renderTravaEntregas', '_renderTravaBarrisSemanal'], 20000);
  const lj = await p.evaluate(() => { const bt = s => { const e = document.querySelector(s + ' .gn-trava-video-bt'); return e && e.dataset.tipo; }; loja = 'Bangu'; tab = 'home'; const r = {};
    _entregasVencidasAtivas = [{ fornecedor: 'X' }]; _renderTravaEntregas(true); r.entrega = bt('#entrega-prazo-overlay'); _entregasVencidasAtivas = []; _renderTravaEntregas();
    _notaFiscalPendenciasAtivas = [{ nota: '1', fornecedor: 'X', valorPrevisto: 1, recebidoEm: '2026-12-24', dias: 9 }]; _renderTravaNotaFiscal(true); r.nf = bt('#nota-fiscal-trava-overlay'); _notaFiscalPendenciasAtivas = []; _renderTravaNotaFiscal();
    _renderBannerHardNotaFiscal([{ fornecedor: 'X' }]); r.faixa = bt('#nota-fiscal-hard-banner'); _removerBannerHardNotaFiscal();
    _barrisSemPendente = true; _renderTravaBarrisSemanal(); r.barris = bt('#barris-semanal-trava-overlay'); return r; });
  check('Lojas: entrega, nota, faixa da nota e barris têm o botão', JSON.stringify(lj) === JSON.stringify({ entrega: 'entrega', nf: 'nota_fiscal', faixa: 'nota_fiscal', barris: 'barris_contagem' }), lj);
  await ctx.close();
  ({ ctx, p } = await abrir('gn-checklist.html', 360, SUP)); await C.esperarApp(p, ['_pendenciasEssenciaisAtivas', 'CHK_TRAVA_TIPO'], ['_renderPendenciasEssenciaisLock'], 20000);
  const ck = await p.evaluate(() => { _pendenciasEssenciaisAtivas = [{ chave: 'carnes', titulo: 'a', mensagem: 'b', tabAlvo: 'carnes' }, { chave: 'abertura', titulo: 'a', mensagem: 'b', tabAlvo: 'abertura' }, { chave: 'escala', titulo: 'a', mensagem: 'b', tabAlvo: 'dados' }, { chave: 'banco', titulo: 'a', mensagem: 'b', tabAlvo: 'banco' }]; _renderPendenciasEssenciaisLock(true); return [...document.querySelectorAll('#pendencias-essenciais-lock .gn-trava-video-bt')].map(e => e.dataset.tipo + ':' + /vídeo/.test(e.textContent)); });
  check('Check-list: cada pendência tem o seu botão', ck.join() === 'carnes:true,abertura:true,escala_chk:false,banco_horas:false', ck);
  check('o aviso da contagem diz a hora que vale (a mesma da trava)', await p.evaluate(async () => { const a = document.documentElement.innerHTML; return !/prazo 17h/.test(a) && CARNE_HORA_LIMITE === 11; }));
  await ctx.close();
  check('sem erro de JavaScript', !erros.length, erros);
  await b.close(); srv.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
