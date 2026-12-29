// "Vamos seguir a etapa do app sem Internet" (dono, 29/12/2026): a Home e o Lojas abrem sem rede.
//
// O que este teste protege, nesta ordem:
//   1. COM internet nada muda: a página e os scripts vêm sempre do servidor, nunca da cópia.
//   2. A cópia é sempre de UMA versão inteira. No meio de uma publicação, vale a anterior.
//   3. Sem rede (ou servidor mudo, ou servidor com erro) abre a cópia, avisando; velha demais não abre.
//   4. Quando a rede volta, a página recarrega do servidor, mas nunca por cima de quem está digitando.
//   5. Contar com o app aberto sem internet: o número chega à nuvem e nenhum dado de lá é apagado.
const C = require('../_env'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const { gerar, gerarOffline } = require(path.join(C.RAIZ, 'scripts', 'gn-versao.js'));
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 700)); };
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', json: 'application/json' };
const crypto = require('crypto'), sha = b => crypto.createHash('sha256').update(b).digest('hex');
const K = 'BANGU|2026-12-28', HOME = 'gn-home.html', LOJAS = 'gn-lojas.html', PUB = path.dirname(C.pub(HOME));
const V = gerar(PUB), L = gerarOffline(PUB, V);

(async () => {
  check('a lista tem a Home e o Lojas, com a mesma impressão do aviso de versão nova', Object.keys(L.apps).sort().join() === HOME + ',' + LOJAS && L.apps[LOJAS].id === V.apps[LOJAS], Object.keys(L.apps));
  check('cada arquivo vai com a impressão digital certa', Object.entries(L.apps[LOJAS].arquivos).every(([n, h]) => sha(fs.readFileSync(C.pub(n))) === h) && !!L.apps[LOJAS].arquivos['gn-lojas-pendente.js']);
  check('o sw.js nunca entra na cópia', !Object.values(L.apps).some(a => a.arquivos['sw.js']));
  const browser = await chromium.launch({ executablePath: C.CHROMIUM }), erros = [];

  // Um servidor e um celular por cenário.
  async function cenario(op) {
    op = op || {};
    const s = { modo: 'bom', pediu: [], troca: {}, lista: null, versao: null, escritas: [], rede: () => s.modo === 'bom' };
    const presos = new Set();
    const srv = require('http').createServer((q, r) => {
      const n = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '');
      if (s.modo === 'fora') return q.socket.destroy();
      if (s.modo === 'mudo') { presos.add(r); return; }
      if (s.modo === 'erro') { r.writeHead(503, { 'Content-Type': 'text/html' }); return r.end('<h1>fora do ar</h1>'); }
      s.pediu.push(q.url.replace(/^\/+/, ''));
      const json = o => { r.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(o)); };
      if (n === 'gn-versao.json') return json(s.versao || V);
      if (n === 'gn-offline.json') return json(s.lista || L);
      let b = s.troca[n]; if (b === undefined) { try { b = fs.readFileSync(C.pub(n)); } catch (e) { r.writeHead(404); return r.end(); } }
      r.writeHead(200, { 'Content-Type': TIPO[n.split('.').pop()] || 'application/octet-stream', ETag: '"' + sha(b).slice(0, 12) + '"', 'Cache-Control': n === LOJAS ? 'no-store' : 'no-cache' }); r.end(b);
    });
    await new Promise(z => srv.listen(0, '127.0.0.1', z)); s.raiz = 'http://127.0.0.1:' + srv.address().port + '/';
    const ctx = s.ctx = await browser.newContext({ viewport: { width: op.larg || 360, height: 740 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
    s.nuvem = { loja: 'BANGU', rev: 5, updated_at: '2026-12-28T09:00:00Z', all_data: { pedidoAll: { [K]: { 14: { cx: 1 }, 15: { cx: 3 } } }, contAll: { [K]: { ARROZ: 2 } }, estIniAll: { [K]: { ARROZ: 10 } } } };
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) }).catch(() => {});
      if (s.modo !== 'bom') return r.abort().catch(() => {});
      if (m !== 'GET' && !/rpc\//.test(u)) s.escritas.push(m + ' ' + u.split('/rest/v1/')[1].split('?')[0] + ' ' + String(q.postData() || '').slice(0, 120));
      if (/rpc\/gn_lojas_leve/.test(u)) return j([s.nuvem]);
      if (/\/gn_lojas\?/.test(u)) {
        const l = (/loja=eq\.([^&]+)/.exec(u) || [])[1];
        if (m === 'PATCH' && l === 'BANGU') { const rv = (/rev=eq\.(\d+)/.exec(u) || [])[1]; if (rv && +rv !== s.nuvem.rev) return j([]); s.nuvem.all_data = JSON.parse(q.postData()).all_data; s.nuvem.rev++; return j([{ rev: s.nuvem.rev }]); }
        return j(m === 'GET' && (!l || l === 'BANGU') ? [s.nuvem] : []);
      }
      return j([]);
    });
    await ctx.route(x => !String(x).startsWith(s.raiz) && !/rest\/v1/.test(String(x)), r => r.abort().catch(() => {}));
    await ctx.addInitScript(() => { if (!localStorage.getItem('gn_session_v1')) localStorage.setItem('gn_session_v1', JSON.stringify({ id: 'u', nome: 'Teste', loja: 'BANGU', cargo: 'gerente', permissoes: { lojas: true, home: true, caixa: true, checklist: true }, ts: Date.now() })); });
    if (op.antes) await ctx.addInitScript(op.antes);
    s.abrir = async (app, ruim) => { const p = s.p = await ctx.newPage(); p.on('pageerror', e => {   // os dois são do navegador sem rede (sw.js e página de erro), não do app
        if (!/ServiceWorker|Access is denied for this document/.test(e.message)) erros.push(app + ': ' + e.message); });
      try { await p.goto(s.raiz + app, { waitUntil: 'load', timeout: 25000 }); } catch (e) { if (!ruim) throw e; return false; } await p.waitForTimeout(op.calma || 700); return true; };
    s.ev = (f, a) => s.p.evaluate(f, a);
    s.guardar = app => s.ev(app => navigator.serviceWorker.ready.then(r => new Promise(z => { const c = new MessageChannel(); c.port1.onmessage = e => z(e.data); r.active.postMessage({ type: 'GN_GUARDAR_APP', app }, [c.port2]); })), app);
    s.sem = () => s.ev(() => window.GN_SEM_REDE || null).catch(() => null);
    s.caches = () => s.ev(() => caches.keys());
    s.fim = async () => { await ctx.close(); presos.forEach(r => r.destroy()); srv.close(); srv.closeAllConnections && srv.closeAllConnections(); };
    return s;
  }
  const pronto = p => p.waitForFunction(() => { try { return typeof setPedidoVal === 'function' && usuarioAtual && (sbStatus === 'online' || sbStatus === 'erro'); } catch (e) { return false; } }, null, { timeout: 30000 });

  await Promise.all([
    (async () => {   // 1 e 3: o caminho comum, Home e Lojas
      const s = await cenario(); await s.abrir(HOME);
      check('Home: guarda a cópia', await s.guardar(HOME) === 'guardado'); check('guardar de novo só confere', await s.guardar(HOME) === 'igual');
      s.pediu.length = 0; await s.p.close(); await s.abrir(HOME);
      check('com internet a Home vem do servidor, uma vez só, e não da cópia', s.pediu.filter(x => x === HOME).length === 1 && await s.sem() === null, s.pediu.slice(0, 5));
      check('e nenhum script vem da cópia', !s.pediu.some(x => /gnoff/.test(x)) && await s.ev(() => ![...document.scripts].some(x => /gnoff/.test(x.src))));
      check('sem faixa de sem internet', await s.p.locator('#gnSemRede').count() === 0);
      await s.p.close(); await s.abrir(LOJAS); await s.guardar(LOJAS); await s.p.close();
      s.modo = 'fora'; check('sem internet a Home abre', await s.abrir(HOME, true) && !!await s.sem());
      const f = await s.ev(() => { const e = document.getElementById('gnSemRede'); if (!e) return null; const r = e.getBoundingClientRect(), b = e.querySelector('button').getBoundingClientRect(); return { t: e.innerText, l: r.left, d: r.right, alt: b.height, vaza: e.scrollWidth > e.clientWidth }; });
      check('avisa que está sem internet e de quando é o app guardado', f && /Sem internet/.test(f.t) && /App guardado hoje/.test(f.t), f);
      check('e só diz que o Lojas abre porque a cópia dele está aqui', f && /O Lojas também abre/.test(f.t), f);
      check('a faixa cabe em 360 px e o botão é de dedo', f && f.l >= 0 && f.d <= 360 && !f.vaza && f.alt >= 40, f);
      if (process.env.FOTO) await s.p.screenshot({ path: process.env.FOTO + 'home.png' });
      await s.p.click('#gnSemRede button'); check('fechada, fica o selo', await s.p.locator('#gnSemRede').count() === 0 && await s.p.locator('#gnSemRedeSelo').count() === 1);
      await s.ev(() => navTo('/gn-lojas.html')); await s.p.waitForURL(/gn-lojas/); await pronto(s.p);
      check('da Home vai para o Lojas, também sem internet', !!await s.sem() && await s.ev(() => typeof gnPend === 'object'));
      s.pediu.length = 0; await s.abrir('gn-caixa.html', true).then(r => check('app que não está na cópia continua como hoje, sem abrir', r === false));
      await s.fim();
    })(),
    (async () => {   // 5: contar com o app aberto sem internet
      const s = await cenario({ antes: () => { try { localStorage.setItem('gn_barris_semanal_ok', '{}'); } catch (e) {} } });
      await C.fixarRelogio(s.ctx, '2026-12-28T10:00:00-03:00');
      await s.abrir(LOJAS); await pronto(s.p); await s.p.waitForTimeout(1500); await s.guardar(LOJAS); await s.p.close();
      s.modo = 'fora'; await s.abrir(LOJAS); await pronto(s.p);
      check('Lojas aberto sem internet mostra o que o aparelho tinha', await s.ev(k => (pedidoAll[k]['15'] || {}).cx === 3, K));
      await s.ev(() => { setPedidoVal('14', 'cx', 7); }); await s.p.waitForTimeout(400); await s.p.close();
      await s.abrir(LOJAS); await pronto(s.p); check('fechado e aberto de novo sem internet, o digitado está lá', await s.ev(k => pedidoAll[k]['14'].cx === 7, K));
      s.escritas.length = 0; s.nuvem.all_data.pedidoAll[K]['18'] = { cx: 8 }; s.nuvem.rev++; s.modo = 'bom';
      await s.ev(() => { gnVersaoNova._recarregar = () => { window.__recarregou = 1; }; gnVersaoNova._fingirOcioso(0); return gnSemRede.conferir(); });
      await s.ev(() => sbPull(true)); await s.p.waitForTimeout(3500); const n = s.nuvem.all_data;
      check('a rede volta e o digitado chega à nuvem', n.pedidoAll[K]['14'].cx === 7, n.pedidoAll);
      check('sem apagar nada do que estava lá', n.pedidoAll[K]['15'].cx === 3 && n.pedidoAll[K]['18'].cx === 8 && n.contAll[K].ARROZ === 2 && n.estIniAll[K].ARROZ === 10, n);
      const e = await s.ev(() => ({ f: !!document.getElementById('gnSemRede'), x: (document.getElementById('gn-versao-nova-faixa') || {}).innerText || '', r: window.__recarregou }));
      check('a faixa de sem internet some e entra a de internet voltou, sem recarregar na cara', !e.f && /internet voltou/.test(e.x) && !e.r, e);
      await s.ev(() => { document.querySelectorAll('[id*="overlay" i],[id*="modal" i]').forEach(x => x.remove()); gnVersaoNova._fingirOcioso(16 * 60000); gnVersaoNova.tentar('relogio'); }); await s.p.waitForTimeout(800);
      check('com ninguém mexendo, recarrega do servidor', await s.ev(() => window.__recarregou === 1), await s.ev(() => gnVersaoNova.motivoParaEsperar()));
      await s.fim();
    })(),
    (async () => {   // aparelho sem dado nenhum aberto sem internet não manda vazio para a nuvem
      const s = await cenario(); await C.fixarRelogio(s.ctx, '2026-12-28T10:00:00-03:00');
      await s.abrir(HOME); await s.guardar(HOME); await s.guardar(LOJAS); await s.p.close(); s.escritas.length = 0;
      s.modo = 'fora'; await s.abrir(LOJAS); await pronto(s.p); await s.ev(() => { autoSave(); sbScheduleSync(); }); await s.p.waitForTimeout(1800);
      s.modo = 'bom'; await s.ev(() => sbPull(true)); await s.p.waitForTimeout(3000); const n = s.nuvem.all_data;
      check('Lojas sem dado no aparelho, aberto sem internet, não apaga a nuvem', n.pedidoAll[K]['15'].cx === 3 && n.contAll[K].ARROZ === 2 && n.estIniAll[K].ARROZ === 10, n);
      await s.p.close(); s.escritas.length = 0; await s.abrir(HOME); await s.p.waitForTimeout(2500); const normal = new Set(s.escritas.map(x => x.split(' ').slice(0, 2).join(' ')));
      await s.p.close(); s.modo = 'fora'; await s.abrir(HOME); await s.p.waitForTimeout(1500); s.escritas.length = 0; s.modo = 'bom';
      await s.ev(() => { gnVersaoNova._recarregar = () => {}; }); await s.p.waitForTimeout(6000);
      check('Home aberta sem internet não grava nada que não gravaria com internet', s.escritas.every(x => normal.has(x.split(' ').slice(0, 2).join(' '))), { s: s.escritas, normal: [...normal] });
      await s.fim();
    })(),
    (async () => {   // 2: publicação nova e publicação pela metade
      const s = await cenario(), JS = 'gn-letras.js', velho = fs.readFileSync(C.pub(JS)); await s.abrir(LOJAS); await s.guardar(LOJAS); const id1 = L.apps[LOJAS].id;
      const js2 = Buffer.concat([velho, Buffer.from('\n;window.__v=2;')]), html2 = Buffer.from(fs.readFileSync(C.pub(LOJAS), 'utf8').replace('</title>', ' v2</title>'));
      const l2 = JSON.parse(JSON.stringify(L)); l2.apps[LOJAS].id = 'versao2'; l2.apps[LOJAS].arquivos[JS] = sha(js2); l2.apps[LOJAS].arquivos[LOJAS] = sha(html2);
      const v2 = JSON.parse(JSON.stringify(V)); v2.apps[LOJAS] = 'versao2';
      s.lista = l2; s.troca[LOJAS] = html2;   // a página já é a nova, o script ainda é o velho
      check('publicação pela metade: não troca a cópia', await s.guardar(LOJAS) === 'falhou');
      const ks = await s.caches(); check('e não sobra pedaço da versão nova', !ks.some(k => /versao2/.test(k)) && ks.some(k => k.includes(id1)), ks);
      await s.ev(app => caches.open('gn-off|meta').then(c => c.match('/' + app)), HOME).then(r => check('quem só abriu o Lojas não tem cópia da Home', !r));
      await s.p.close(); s.modo = 'fora'; await s.abrir(LOJAS);
      check('sem internet abre a versão anterior, inteira', (await s.sem() || {}).id === id1 && await s.ev(() => !/v2/.test(document.title) && !window.__v));
      check('com todos os scripts da mesma cópia', await s.ev(id => { const x = [...document.scripts].filter(e => e.src && e.src.startsWith(location.origin)); return x.length > 30 && x.every(e => decodeURIComponent(e.src).includes(id)); }, id1));
      s.modo = 'bom'; s.troca[JS] = js2; s.versao = v2; await s.ev(() => { gnVersaoNova._recarregar = () => { window.__r = 1; }; });
      check('a versão que vale nesta página é a da cópia, não a do servidor', await s.ev(() => gnVersaoNova.estado().base) === id1);
      await s.p.close(); s.pediu.length = 0; await s.abrir(LOJAS); check('publicação completa: guarda a nova', await s.guardar(LOJAS) === 'guardado');
      check('sem baixar a página duas vezes', s.pediu.filter(x => x.split('?')[0] === LOJAS).length === 1, s.pediu.filter(x => /html/.test(x)));
      check('a cópia antiga sai', !(await s.caches()).some(k => k.includes(id1)));
      await s.p.close(); s.modo = 'fora'; await s.abrir(LOJAS); check('sem internet abre a nova', await s.ev(() => / v2/.test(document.title) || document.documentElement.innerHTML.includes(' v2</title>')) && await s.ev(() => window.__v === 2));
      await s.p.close(); s.modo = 'bom'; await s.abrir(LOJAS); s.lista = { ligado: false, apps: {} };
      check('chave de desligar apaga as cópias do aparelho', await s.guardar(LOJAS) === 'desligado' && !(await s.caches()).some(k => /^gn-off/.test(k)));
      await s.fim();
    })(),
    (async () => {   // 3: servidor mudo, com erro, cópia velha, limpeza do gerente
      const s = await cenario({ larg: 320 }); await s.abrir(LOJAS); await s.ev(() => caches.open('gn-alerts-v1')); await s.guardar(LOJAS); await s.p.close();
      s.modo = 'erro'; await s.abrir(LOJAS); check('servidor com erro: abre a cópia', !!await s.sem());
      const f = await s.ev(() => { const r = document.getElementById('gnSemRede').getBoundingClientRect(); return [r.left, r.right, r.height]; }); check('a faixa cabe em 320 px', f[0] >= 0 && f[1] <= 320 && f[2] < 160, f); await s.p.close();
      s.modo = 'mudo'; const t0 = Date.now(); await s.abrir(LOJAS); const t = Date.now() - t0; check('servidor que não responde: abre a cópia em cerca de 8 segundos', !!await s.sem() && t > 7000 && t < 16000, t);
      check('wi-fi sem internet de verdade não conta como rede de volta', await Promise.race([s.ev(() => gnSemRede.conferir()), new Promise(z => setTimeout(() => z(false), 1500))]) === false);
      await s.p.close(); s.modo = 'bom'; await s.abrir(LOJAS);
      await s.ev(async () => { const c = await caches.open('gn-off|meta'), k = '/gn-lojas.html', m = await (await c.match(k)).json(); m.conferido -= 3 * 86400000 + 60000; await c.put(k, new Response(JSON.stringify(m))); });
      await s.p.close(); s.modo = 'fora'; check('cópia sem conferir há mais de 3 dias não abre', await s.abrir(LOJAS, true) === false || !await s.sem());
      await s.p.close().catch(() => {}); s.modo = 'bom'; await s.abrir(LOJAS); check('conferida de novo, volta a valer', await s.guardar(LOJAS) === 'igual');
      check('os avisos do celular continuam guardados', (await s.caches()).includes('gn-alerts-v1'));
      await s.fim();
    })(),
  ]);

  const sw = fs.readFileSync(C.pub('sw.js'), 'utf8'), home = fs.readFileSync(C.pub(HOME), 'utf8');
  check('trocar este sw.js não manda os apps abertos recarregarem', !/postMessage\(\{ type: 'GN_SW_UPDATED'/.test(sw));
  check('o login do gerente na Home limpa os caches antigos, menos a cópia', /ks\.filter\(k => k\.indexOf\('gn-off\|'\) !== 0\)\.map\(k => caches\.delete/.test(home));
  check('sem erro de JavaScript', erros.length === 0, erros.slice(0, 5));
  await browser.close();
  console.log('\n' + ok + ' ok, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
