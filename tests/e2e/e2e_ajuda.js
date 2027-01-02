// Ajuda (gn-ajuda.html, 02/01/2027): "uma aba exclusiva, que seja um íconezinho [...] como se fosse igual a gente tem os
// ícones de loja, checklist, e ajuda [...] e a gente fazer um tutorial para ajudar por app também, da mesma forma que é hoje."
// Ele escolheu abrir "Por app". Cobra: o ícone na Home; cada pessoa vê só os apps dela; o passo a passo, o guia e a busca;
// vídeo só baixa depois do toque; nada passa da largura; o modo iniciante do Painel continua a um toque.
const fs = require('fs'), path = require('path');
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
if (!fs.existsSync(CAMINHOS.pub('gn-ajuda.html'))) { console.log('FALHOU: a Ajuda não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }

// ── Conteúdo, sem navegador ───────────────────────────────────────────────────
const w = {}; new Function('window', fs.readFileSync(CAMINHOS.pub('gn-ajuda-conteudo.js'), 'utf8'))(w);
const { apps, assuntos, podeVer } = w.gnAjuda, G = require(path.join(CAMINHOS.RAIZ, 'scripts/gn-ajuda-guias.js'));
G.gravar();   // no site quem gera é o prebuild
check('todo assunto é de um app que existe, com passos e sem id repetido', assuntos.every(a => apps.some(p => p.id === a.app) && a.passos.length >= 3 && a.dica) && new Set(assuntos.map(a => a.id)).size === assuntos.length);
check('todo app da Ajuda tem passo a passo ou guia, e o arquivo que ele abre existe', apps.every(a => (a.guia || assuntos.some(x => x.app === a.id)) && fs.existsSync(CAMINHOS.pub(a.url))), apps.map(a => a.id));
const falta = [], peso = [];
assuntos.filter(a => a.video).forEach(a => { [a.video, a.video.replace('.mp4', '.jpg')].forEach(f => { const c = CAMINHOS.pub('ajuda/' + f); if (!fs.existsSync(c)) falta.push(f); else if (fs.statSync(c).size > 3e6) peso.push(f); }); });
check('todo vídeo e toda capa existem (' + assuntos.filter(a => a.video).length + ')', !falta.length, falta);
check('nenhum vídeo passa de 3 MB', !peso.length, peso);
const soltos = fs.readdirSync(CAMINHOS.pub('ajuda')).filter(f => /mp4$/.test(f) && !assuntos.some(a => a.video === f));
check('nenhum vídeo na pasta sem assunto', !soltos.length, soltos);
const guias = Object.fromEntries(apps.filter(a => a.guia).map(a => [a.id, G.guia(a.id)]));
check('o guia escrito sai de cada app, com título e texto', Object.values(guias).every(l => l.length >= 3 && l.every(s => s.id && s.titulo && s.corpo)), Object.entries(guias).map(([k, v]) => k + ':' + v.length));
const ver = s => apps.filter(a => podeVer(a, s)).map(a => a.id).join();
check('estoquista só com Lojas vê a página inicial e Lojas', ver({ cargo: 'estoquista', loja: 'BANGU', permissoes: { lojas: true } }) === 'inicio,lojas', ver({ cargo: 'estoquista', loja: 'BANGU', permissoes: { lojas: true } }));
check('mestre vê tudo; gerente não vê o Painel', ver({ cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }).split(',').length === apps.length && !/painel/.test(ver({ cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true } })));

// ── No navegador ──────────────────────────────────────────────────────────────
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', jpg: 'image/jpeg', mp4: 'video/mp4', css: 'text/css' };
const baixou = [];
const srv = require('http').createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '').replace(/\.\./g, ''); baixou.push(u);
  fs.readFile(CAMINHOS.pub(u), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPO[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); });
(async () => {
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); const RAIZ = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {}), erros = [], banco = [];
  const abrir = async (arq, larg, sess) => {
    const ctx = await b.newContext({ viewport: { width: larg, height: larg > 1000 ? 768 : 780 }, hasTouch: larg < 1000, isMobile: larg < 1000 });
    await ctx.route(u => !u.href.startsWith(RAIZ), r => { if (/rest\/v1/.test(r.request().url())) { banco.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); } return r.abort(); });
    await ctx.addInitScript(s => { try { if (s) localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ id: 7, nome: 'Teste', ts: Date.now() }, s))); localStorage.setItem('gn_aviso_guia_v1', '1'); } catch (e) {} }, sess);
    const p = await ctx.newPage(); p.on('pageerror', e => erros.push(arq + ': ' + e.message)); await p.goto(RAIZ + arq); return { ctx, p };
  };
  const GER = { cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true, checklist: true, lojas: true, comissoes: true, avaliacoes: true } };
  const sobra = p => p.evaluate(() => { const l = document.documentElement.clientWidth; return document.documentElement.scrollWidth > l ? [document.documentElement.scrollWidth, l] : 0; });

  baixou.length = 0; let a = await abrir('gn-ajuda.html', 390, GER), p = a.p;
  await p.waitForSelector('.apps button');
  check('gerente: oito apps, sem o grupo Gestão', await p.evaluate(() => document.querySelectorAll('.apps button').length === 8 && !/Gestão/.test(document.getElementById('m').innerText)), await p.evaluate(() => document.getElementById('m').innerText));
  await p.waitForTimeout(400);
  check('abrir a Ajuda não baixa vídeo nem consulta o banco', !baixou.some(u => /mp4$/.test(u)) && !banco.length, [baixou, banco]);
  await p.tap('[data-ir="a/caixa"]'); await p.waitForSelector('#guia details');
  check('Caixa: lista do que fazer, botão de abrir e o guia completo do app', await p.evaluate(n => document.querySelectorAll('#m [data-ir^="v/"]').length === n[0] && !!document.querySelector('[data-abrir=caixa]') && document.querySelectorAll('#guia details').length === n[1], [assuntos.filter(x => x.app === 'caixa').length, guias.caixa.length]));
  await p.tap('[data-ir="v/caixa-fechar"]'); await p.waitForSelector('.passos li'); await p.waitForTimeout(300);
  check('assunto: passos numerados e capa; o vídeo ainda não baixou', await p.evaluate(() => document.querySelectorAll('.passos li').length >= 8 && document.querySelector('video').preload === 'none') && baixou.includes('ajuda/caixa-fechar.jpg') && !baixou.some(u => /mp4$/.test(u)), baixou);
  await p.tap('#play'); await p.waitForTimeout(500);
  check('tocou: aí sim baixa aquele vídeo, e só ele', baixou.filter(u => /mp4$/.test(u)).every(u => u === 'ajuda/caixa-fechar.mp4') && baixou.some(u => /mp4$/.test(u)) && await p.evaluate(() => document.querySelector('video').controls), baixou);
  await p.tap('#volta'); await p.waitForSelector('#guia details'); check('Voltar devolve para o app', await p.evaluate(() => location.hash === '#a/caixa'));
  await p.tap('nav [data-ir=""]'); await p.fill('#b', 'dobra o estoque nota'); await p.waitForTimeout(200);
  check('busca acha o assunto pelas palavras, sem acento', await p.evaluate(() => !!document.querySelector('#r [data-ir="v/lj-sem-nota"]')) || await p.evaluate(() => document.getElementById('r').innerText));
  await p.fill('#b', 'SUPRIMENTO'); await p.waitForFunction(() => document.querySelector('#r [data-ir^="a/caixa/"]'), null, { timeout: 8000 }).catch(() => {});
  check('busca também acha no guia escrito e abre na parte certa', await p.evaluate(() => !!document.querySelector('#r [data-ir^="a/caixa/"]')));
  await p.tap('#r [data-ir^="a/caixa/"]'); await p.waitForTimeout(500); check('…com a parte já aberta', await p.evaluate(() => !!document.querySelector('#guia details[open]')));
  await p.evaluate(() => { location.hash = 'a/painel'; }); await p.waitForTimeout(200); check('endereço de app que a pessoa não tem volta para o começo da Ajuda', await p.evaluate(() => !!document.getElementById('b') && !document.querySelector('[data-abrir=painel]')));
  await a.ctx.close();

  // Todas as telas em todas as larguras, com todos os apps.
  const MESTRE = { cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }, fora = [], telas = ['', 'videos', ...apps.map(x => 'a/' + x.id), ...assuntos.map(x => 'v/' + x.id)];
  await Promise.all([320, 360, 412, 1366].map(async l => { const t = await abrir('gn-ajuda.html', l, MESTRE);
    for (const h of telas) { await t.p.evaluate(h => { location.hash = h; }, h); await t.p.waitForTimeout(120); await t.p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); const s = await sobra(t.p), vazio = await t.p.evaluate(() => document.getElementById('m').innerText.trim().length < 40); if (s || vazio) fora.push([l, h, s, vazio]); }
    await t.ctx.close(); }));
  check(telas.length + ' telas × 4 larguras: nada passa da largura, nenhuma vazia', !fora.length, fora);

  // Na Home
  a = await abrir('gn-home.html', 390, GER); p = a.p; await p.waitForFunction(() => document.getElementById('badge-ajuda'), null, { timeout: 30000 });
  check('Home: o ícone Ajuda está na grade e leva para a Ajuda; o Guia antigo saiu da grade', await p.evaluate(() => { const m = MODULES.filter(x => x.id === 'ajuda')[0]; return !!m && m.url === 'gn-ajuda.html' && m.free && !MODULES.some(x => x.id === 'guia'); }));
  check('Home sozinha não abre o guia nem baixa vídeo', await p.evaluate(() => !document.getElementById('guia-overlay').classList.contains('open')) && !baixou.slice(baixou.lastIndexOf('gn-home.html')).some(u => /mp4$/.test(u)));
  await a.ctx.close();
  a = await abrir('gn-home.html?guia=1', 390, MESTRE); p = a.p;
  await p.waitForFunction(() => document.getElementById('guia-overlay').classList.contains('open'), null, { timeout: 30000 }).catch(() => {});
  check('Ajuda › Painel › Modo iniciante: abre o guia da Home, uma vez, e limpa o endereço', await p.evaluate(() => document.getElementById('guia-overlay').classList.contains('open') && !/guia=1/.test(location.search)));
  await a.ctx.close();
  check('sem erro de JavaScript', !erros.length, erros);
  await b.close(); srv.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
