// Versão nova chega sozinha nos apps abertos (gn-versao-nova.js + scripts/gn-versao.js), 19/12/2026.
// Pedido do dono: "tem como ter uma busca automática? ... desde que não atrapalhe se alguém
// tiver digitando algo". Antes, com a tela aberta, a versão publicada só chegava quando alguém
// fechava e abria o app (o gn-deploy-update só reagia à troca do sw.js, que quase nunca muda).
//
// Regras medidas aqui:
//  • ao abrir guarda a impressão digital do app; versão igual não faz nada;
//  • versão nova: recarrega sozinho SÓ ao voltar do fundo ou depois de 3 min sem mexer, e só
//    sem campo digitado / em foco, sem gravação no ar e sem fila do app; senão, faixa
//    "Toque para atualizar" (com algo digitado o toque pergunta antes);
//  • em segundo plano não busca nada; sem gn-versao.json (file://, build sem o arquivo) fica parado;
//  • não recarrega em laço; a recarga de verdade leva à versão nova e para ali;
//  • scripts/gn-versao.js: a impressão muda só para o app cujos arquivos mudaram;
//  • foto escolhida e ainda não salva (input type=file) segura como campo digitado (20/12);
//  • Home, Lojas, Manutenção, Pedidos, Check-list e Caixa carregam o módulo e funcionam servidos por http;
//  • Caixa: com turno aberto nunca recarrega sozinho (só a faixa); fila offline segura; o toque
//    pergunta antes se alguém digitou em qualquer aba do caixa, mesmo escondida.
//  • Check-list: fila de Funcionários/Gorjetas, foto pendente, carnes/vendas no debounce e
//    "Salvando..." seguram; o flush manda o que está esperando.
//  • Pedidos: quantidade ainda no debounce ou fila offline segura; o flush manda as duas.
const fs = require('fs');
const os = require('os');
const path = require('path');
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };
const ORIGEM = 'http://gn.teste';
const PUB = CAMINHOS.PUBLICO;
const SB_LIB = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
const TIPOS = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png' };

const PAGINA_TESTE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<script src="gn-versao-nova.js"></script></head><body style="min-height:900px">
<input id="campo" type="text"><input id="senha" type="password"><input id="foto" type="file" accept="image/*">
<div id="login-screen" style="display:none"><input id="escondido" type="text"></div>
<div id="algum-modal" style="display:none;position:fixed;inset:0;background:#0006"></div>
</body></html>`;

(async () => {
  // ── 1. Script do build ────────────────────────────────────────────────────────
  const { gerar } = require(path.join(CAMINHOS.RAIZ, 'scripts', 'gn-versao.js'));
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gnv-'));
  fs.writeFileSync(path.join(d, 'a.html'), '<script src="x.js"></script><script src="https://cdn.x/y.js"></script><script>carregar("sob-demanda.js")</script>');
  fs.writeFileSync(path.join(d, 'b.html'), '<script src="z.js?v=2"></script>');
  fs.writeFileSync(path.join(d, '_base_a.html'), 'régua');
  ['x.js', 'z.js', 'sob-demanda.js', 'solto.js'].forEach(f => fs.writeFileSync(path.join(d, f), '//' + f));
  const v1 = gerar(d).apps;
  check('build: uma impressão por app, sem as réguas _base_', Object.keys(v1).sort().join() === 'a.html,b.html', v1);
  fs.writeFileSync(path.join(d, 'x.js'), '//mudou');
  const v2 = gerar(d).apps;
  check('build: mexer num .js muda só o app que o carrega', v2['a.html'] !== v1['a.html'] && v2['b.html'] === v1['b.html'], [v1, v2]);
  fs.writeFileSync(path.join(d, 'sob-demanda.js'), '//mudou');
  check('build: .js carregado sob demanda também conta', gerar(d).apps['a.html'] !== v2['a.html']);
  fs.writeFileSync(path.join(d, 'z.js'), '//mudou');
  check('build: <script src> com ?v= conta', gerar(d).apps['b.html'] !== v1['b.html']);
  fs.writeFileSync(path.join(d, 'solto.js'), '//mudou');
  const v3 = gerar(d).apps;
  check('build: .js que ninguém carrega não muda nada', JSON.stringify(v3) === JSON.stringify(gerar(d).apps));
  const real = gerar().apps;
  check('build: no public/ de verdade tem os seis apps (Home, Lojas, Manutenção, Pedidos, Check-list e Caixa)', ['gn-home.html', 'gn-lojas.html', 'gn-manutencao.html', 'gn-pedidos.html', 'gn-checklist.html', 'gn-caixa.html'].every(a => !!real[a]), Object.keys(real));
  const pkg = JSON.parse(fs.readFileSync(path.join(CAMINHOS.RAIZ, 'package.json'), 'utf8'));
  check('build: roda sozinho antes do build (prebuild)', /scripts\/gn-versao\.js/.test(pkg.scripts.prebuild || ''), pkg.scripts);
  const vercel = JSON.parse(fs.readFileSync(path.join(CAMINHOS.RAIZ, 'vercel.json'), 'utf8'));
  const h = vercel.headers.find(x => x.source === '/gn-versao.json');
  check('vercel: gn-versao.json nunca vem de cache', !!h && /no-store/.test(JSON.stringify(h.headers)), h);
  check('gn-versao.json fora do repositório (.gitignore)', /public\/gn-versao\.json/.test(fs.readFileSync(path.join(CAMINHOS.RAIZ, '.gitignore'), 'utf8')));

  // ── 2. Navegador ──────────────────────────────────────────────────────────────
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const st = { versao: { 'gn-teste.html': 'v1', 'gn-home.html': 'h1', 'gn-lojas.html': 'l1', 'gn-manutencao.html': 'm1', 'gn-pedidos.html': 'p1', 'gn-checklist.html': 'c1', 'gn-caixa.html': 'x1' }, pedidosVersao: 0, segurarPost: null };

  async function contexto() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, timezoneId: 'America/Sao_Paulo' });
    // supabase-js de verdade (cópia em fixtures): sem ele, o Pedidos para no createClient e
    // nem chega a declarar os ganchos. O resto do CDN fica de fora.
    await ctx.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url())
      ? r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }) : r.abort());
    await ctx.route('**/*.supabase.co/**', r => {
      const m = r.request().method();
      if (m !== 'GET' && st.segurarPost) { st.segurarPost.push(r); return; }
      r.fulfill({ status: 200, contentType: 'application/json', body: m === 'GET' ? '[]' : 'null' });
    });
    await ctx.route(ORIGEM + '/**', r => {
      const u = new URL(r.request().url());
      const nome = u.pathname.replace(/^\//, '') || 'index.html';
      if (nome === 'gn-versao.json') {
        st.pedidosVersao++;
        if (st.versao === 404) return r.fulfill({ status: 404, body: '' });
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify({ apps: st.versao }) });
      }
      if (nome === 'gn-teste.html') return r.fulfill({ status: 200, contentType: 'text/html', body: PAGINA_TESTE });
      const arq = path.join(PUB, nome);
      if (!nome.includes('..') && fs.existsSync(arq)) return r.fulfill({ status: 200, contentType: TIPOS[path.extname(nome)] || 'application/octet-stream', body: fs.readFileSync(arq) });
      r.fulfill({ status: 404, body: '' });
    });
    return ctx;
  }
  async function pagina(ctx, url) {
    const p = await ctx.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(String(e)));
    p.dialogos = []; p.on('dialog', dlg => { p.dialogos.push(dlg.message()); (p.aceitar ? dlg.accept() : dlg.dismiss()).catch(() => {}); });
    await p.goto(ORIGEM + '/' + (url || 'gn-teste.html'));
    await p.waitForFunction(() => window.gnVersaoNova && window.gnVersaoNova.estado().base !== null, null, { timeout: 30000 }).catch(() => {});
    await p.evaluate(() => { window.__recargas = 0; window.gnVersaoNova._recarregar = () => { window.__recargas++; }; });
    return p;
  }
  const est = p => p.evaluate(() => Object.assign(window.gnVersaoNova.estado(), { recargas: window.__recargas, motivo: window.gnVersaoNova.motivoParaEsperar() }));
  const novaVersao = async (p, app, v, ociosoMin) => {
    st.versao[app] = v;
    await p.evaluate(m => { if (m != null) window.gnVersaoNova._fingirOcioso(m * 60e3); return window.gnVersaoNova.checar('abrir'); }, ociosoMin == null ? null : ociosoMin);
    await p.waitForTimeout(80);
  };
  const reset = () => { st.versao = { 'gn-teste.html': 'v1', 'gn-home.html': 'h1', 'gn-lojas.html': 'l1', 'gn-manutencao.html': 'm1', 'gn-pedidos.html': 'p1', 'gn-checklist.html': 'c1', 'gn-caixa.html': 'x1' }; st.segurarPost = null; };
  const fundo = (p, v) => p.evaluate(v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
                                            Object.defineProperty(document, 'hidden', { configurable: true, get: () => v === 'hidden' });
                                            document.dispatchEvent(new Event('visibilitychange')); }, v);

  let ctx = await contexto(), p, e;

  // 2a. abre e guarda; versão igual não faz nada
  reset(); p = await pagina(ctx); e = await est(p);
  check('abre e guarda a impressão deste app', e.ativo && e.base === 'v1' && e.app === 'gn-teste.html', e);
  await novaVersao(p, 'gn-teste.html', 'v1', 10); e = await est(p);
  check('versão igual: nada pendente, nada recarrega', !e.pendente && e.recargas === 0, e);
  await novaVersao(p, 'gn-home.html', 'h9', 10); e = await est(p);
  check('versão nova de OUTRO app não mexe neste', !e.pendente && e.recargas === 0, e);
  await p.close();

  // 2b. com gente mexendo: faixa e nada de recarregar; 3 min parado: recarrega
  reset(); p = await pagina(ctx);
  await p.mouse.click(10, 300);
  await novaVersao(p, 'gn-teste.html', 'v2'); e = await est(p);
  check('versão nova com gente mexendo agora: faixa aparece e não recarrega', e.pendente && e.faixa && e.recargas === 0, e);
  const r = await p.evaluate(() => { const b = document.getElementById('gn-versao-nova-faixa').getBoundingClientRect(); return { fundo: b.bottom, alto: innerHeight, txt: document.getElementById('gn-versao-nova-faixa').textContent }; });
  check('faixa fica acima do menu de baixo dos apps (78 px) e diz o que fazer', r.fundo <= r.alto - 80 && /Versão nova/.test(r.txt) && /Toque para atualizar/.test(r.txt), r);
  await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(2.9 * 60e3); window.gnVersaoNova.tentar('relogio'); }); await p.waitForTimeout(50);
  check('2,9 min parado ainda não', (await est(p)).recargas === 0);
  await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(3.1 * 60e3); window.gnVersaoNova.tentar('relogio'); }); await p.waitForTimeout(50);
  check('3 min sem ninguém mexer e nada digitado: atualiza sozinho', (await est(p)).recargas === 1);
  await p.close();

  // 2c. campo digitado de verdade segura (mesmo ocioso e voltando do fundo); toque pergunta
  reset(); p = await pagina(ctx);
  await p.fill('#campo', '12,5'); await p.locator('#campo').blur();
  await novaVersao(p, 'gn-teste.html', 'v2', 30); e = await est(p);
  check('campo digitado: não atualiza sozinho nem com 30 min parado', e.recargas === 0 && e.faixa && e.motivo === 'campo digitado', e);
  await fundo(p, 'hidden'); await fundo(p, 'visible'); await p.waitForTimeout(50);
  check('…nem ao voltar do fundo', (await est(p)).recargas === 0);
  await p.click('#gn-versao-nova-btn'); await p.waitForTimeout(50);
  check('toque com algo digitado pergunta antes; "cancelar" mantém a tela e o texto',
    p.dialogos.length === 1 && /digitada/.test(p.dialogos[0]) && (await est(p)).recargas === 0 && (await p.inputValue('#campo')) === '12,5', p.dialogos);
  p.aceitar = true; await p.click('#gn-versao-nova-btn'); await p.waitForTimeout(50);
  check('"OK" atualiza', (await est(p)).recargas === 1);
  await p.close();

  // 2d. campo em foco (ainda digitando) segura; senha e campo escondido antigo não
  reset(); p = await pagina(ctx);
  await p.focus('#campo');
  await novaVersao(p, 'gn-teste.html', 'v2', 10); e = await est(p);
  check('campo em foco segura', e.recargas === 0 && e.motivo === 'campo em foco', e);
  await p.close();
  reset(); p = await pagina(ctx);
  await p.fill('#senha', 'segredo'); await p.locator('#senha').blur();
  await novaVersao(p, 'gn-teste.html', 'v2', 5); e = await est(p);
  check('senha digitada (tela de login) não segura', e.recargas === 1, e);
  await p.close();
  reset(); p = await pagina(ctx);
  await p.evaluate(() => { const el = document.getElementById('escondido'); el.value = 'joao'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await novaVersao(p, 'gn-teste.html', 'v2', 5); e = await est(p);
  check('campo escondido digitado há pouco ainda segura (20 min)', e.recargas === 0 && e.motivo === 'campo digitado', e);
  await p.close();
  reset(); p = await pagina(ctx);
  await p.fill('#campo', 'abc'); await p.fill('#campo', ''); await p.locator('#campo').blur();
  await novaVersao(p, 'gn-teste.html', 'v2', 5); e = await est(p);
  check('campo apagado de volta não segura', e.recargas === 1, e);
  await p.close();

  // 2d'. foto escolhida e ainda não salva segura; tirada de volta, não
  const FOTO = { name: 'gasto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) };
  reset(); p = await pagina(ctx);
  await p.setInputFiles('#foto', FOTO); await p.locator('#foto').blur();
  await novaVersao(p, 'gn-teste.html', 'v2', 10); e = await est(p);
  check('foto escolhida e ainda não salva: não atualiza sozinho, mostra a faixa', e.recargas === 0 && e.faixa && e.motivo === 'campo digitado', e);
  await p.click('#gn-versao-nova-btn'); await p.waitForTimeout(50);
  check('…e o toque pergunta antes (cancelar mantém a foto)', p.dialogos.length === 1 && (await est(p)).recargas === 0
    && (await p.evaluate(() => document.getElementById('foto').files.length)) === 1, p.dialogos);
  await p.setInputFiles('#foto', []);
  await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(5 * 60e3); window.gnVersaoNova.tentar('relogio'); }); await p.waitForTimeout(50);
  check('foto tirada de volta: atualiza', (await est(p)).recargas === 1);
  await p.close();

  // 2e. janela aberta segura até 15 min parado
  reset(); p = await pagina(ctx);
  await p.evaluate(() => { document.getElementById('algum-modal').style.display = 'block'; });
  await novaVersao(p, 'gn-teste.html', 'v2', 5); e = await est(p);
  check('janela/modal aberto segura', e.recargas === 0 && e.motivo === 'janela aberta', e);
  await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(16 * 60e3); window.gnVersaoNova.tentar('relogio'); }); await p.waitForTimeout(50);
  check('…mas modal sem nada digitado e 16 min parado (trava que vive aberta) atualiza', (await est(p)).recargas === 1);
  await p.close();

  // 2f. em segundo plano não busca; ao voltar com versão nova, atualiza na hora
  reset(); p = await pagina(ctx);
  await p.mouse.click(10, 300);
  await fundo(p, 'hidden');
  const antes = st.pedidosVersao;
  st.versao['gn-teste.html'] = 'v2';
  await p.evaluate(() => window.gnVersaoNova.checar('relogio'));
  check('em segundo plano não busca nada', st.pedidosVersao === antes, [antes, st.pedidosVersao]);
  await fundo(p, 'visible'); await p.waitForTimeout(150);
  e = await est(p);
  check('voltou do fundo com versão nova e nada digitado: atualiza na hora (mesmo tendo mexido há pouco)', e.recargas === 1, e);
  await p.close();

  // 2g. gravação no ar segura; leitura não
  reset(); p = await pagina(ctx);
  st.segurarPost = [];
  await p.evaluate(() => { window.__p = fetch('https://abc.supabase.co/rest/v1/rpc/gravar', { method: 'POST', body: '{}' }).then(r => r.status); fetch('https://abc.supabase.co/rest/v1/t?select=*'); });
  await p.waitForTimeout(100);
  await novaVersao(p, 'gn-teste.html', 'v2', 5); e = await est(p);
  check('gravação no ar: não atualiza', e.escritasNoAr === 1 && e.recargas === 0 && e.motivo === 'salvando', e);
  st.segurarPost.forEach(rt => rt.fulfill({ status: 200, contentType: 'application/json', body: 'null' })); st.segurarPost = null;
  const status = await p.evaluate(() => window.__p);
  await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(5 * 60e3); window.gnVersaoNova.tentar('relogio'); }); await p.waitForTimeout(50);
  e = await est(p);
  check('gravação terminou (o app recebeu a resposta): aí atualiza', status === 200 && e.escritasNoAr === 0 && e.recargas === 1, [status, e]);
  await p.close();

  // 2h. sem gn-versao.json: parado
  reset(); st.versao = 404; p = await pagina(ctx);
  await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(10 * 60e3); return window.gnVersaoNova.checar('abrir'); });
  e = await est(p);
  check('sem gn-versao.json: fica parado, sem faixa nem erro', e.base === null && !e.pendente && !e.faixa && e.recargas === 0 && p.erros.length === 0, [e, p.erros]);
  await p.close();

  // 2i. recarga de verdade: chega na versão nova e não entra em laço
  reset(); p = await ctx.newPage(); p.erros = []; p.on('pageerror', x => p.erros.push(String(x)));
  let navegacoes = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) navegacoes++; });
  await p.goto(ORIGEM + '/gn-teste.html');
  await p.waitForFunction(() => window.gnVersaoNova.estado().base === 'v1');
  st.versao['gn-teste.html'] = 'v2';
  await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(5 * 60e3); window.gnVersaoNova.checar('abrir'); });
  await p.waitForFunction(() => window.gnVersaoNova && window.gnVersaoNova.estado().base === 'v2', null, { timeout: 10000 }).catch(() => {});
  e = await p.evaluate(() => window.gnVersaoNova.estado());
  check('recarga de verdade: a página volta já na versão nova', e.base === 'v2' && !e.pendente && navegacoes === 2, [e, navegacoes]);
  st.versao['gn-teste.html'] = 'v3';
  await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(5 * 60e3); return window.gnVersaoNova.checar('abrir'); }); await p.waitForTimeout(300);
  e = await p.evaluate(() => window.gnVersaoNova.estado());
  check('outra versão logo em seguida (< 10 min): não recarrega de novo sozinho, só a faixa', navegacoes === 2 && e.pendente && e.faixa, [e, navegacoes]);
  check('nenhum erro de JavaScript na página de teste', p.erros.length === 0, p.erros);
  await p.close();
  await ctx.close();

  // ── 3. Apps de verdade servidos por http ─────────────────────────────────────
  for (const [app, v1x, v2x] of [['gn-home.html', 'h1', 'h2'], ['gn-lojas.html', 'l1', 'l2'], ['gn-manutencao.html', 'm1', 'm2'], ['gn-pedidos.html', 'p1', 'p2'], ['gn-checklist.html', 'c1', 'c2'], ['gn-caixa.html', 'x1', 'x2']]) {
    ctx = await contexto(); reset();
    // Check-list: ?v= acima do V da página, senão ela se recarrega sozinha ao abrir (regra antiga dela).
    p = await pagina(ctx, app === 'gn-checklist.html' ? app + '?v=99999' : app);
    e = await est(p);
    check(`${app}: carrega o módulo e guarda a impressão`, e.ativo && e.app === app && e.base === v1x, e);
    const scripts = await p.evaluate(() => [...document.scripts].filter(s => /gn-versao-nova\.js/.test(s.src)).length);
    check(`${app}: módulo incluído uma vez`, scripts === 1, scripts);
    if (app === 'gn-lojas.html') {
      // Ao abrir, o Lojas agenda um envio (debounce de 1,5 s): enquanto ele não sai, a fila
      // segura de propósito. Espera assentar e mede os dois lados.
      await p.waitForFunction(() => typeof window.gnVersaoOcupadoExtra === 'function' && window.gnVersaoOcupadoExtra() === false, null, { timeout: 20000 }).catch(() => {});
      const g = await p.evaluate(() => typeof window.gnVersaoOcupadoExtra !== 'function' ? 'sem gancho'
        : { livre: window.gnVersaoOcupadoExtra(), sb: typeof sbStatus !== 'undefined' ? sbStatus : '?', erro: typeof sbLastError !== 'undefined' ? sbLastError : '' });
      check('gn-lojas.html: gancho da fila existe e, com tudo enviado, não segura', g && g.livre === false, g);
      const g2 = await p.evaluate(() => { sbEditVersion++; const r = window.gnVersaoOcupadoExtra(); sbEditVersion--; return r; });
      check('gn-lojas.html: com edição ainda não enviada, segura', g2 === true, g2);
      await p.waitForSelector('#loginNome', { timeout: 20000 }).catch(() => {});
    }
    if (app === 'gn-checklist.html') {
      await p.waitForFunction(() => typeof window.gnVersaoOcupadoExtra === 'function' && window.gnVersaoOcupadoExtra() === false, null, { timeout: 20000 }).catch(() => {});
      const g = await p.evaluate(async () => {
        if (typeof window.gnVersaoOcupadoExtra !== 'function') return 'sem gancho';
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        const ocup = () => window.gnVersaoOcupadoExtra();
        const r = { livre: ocup() };
        comissoesOpsQueue.push(wd => wd); r.fila = ocup(); r.motivo = window.gnVersaoNova.motivoParaEsperar(); comissoesOpsQueue.pop();
        _fotoPendente.add('teste#foto'); r.foto = ocup(); _fotoPendente.delete('teste#foto');
        _carnesSaveTimer = setTimeout(() => {}, 1e6); r.carnes = ocup(); clearTimeout(_carnesSaveTimer); _carnesSaveTimer = null;
        _vendaSyncTimer = setTimeout(() => {}, 1e6); r.vendas = ocup(); clearTimeout(_vendaSyncTimer); _vendaSyncTimer = null;
        const dot = document.getElementById('sync-dot'); const cls = dot.className;
        dot.className = 'syncing'; r.salvando = ocup(); dot.className = cls;
        r.depois = ocup();
        // erro de salvar gravado NÃO segura (o dia está no aparelho; a versão nova pode ser o conserto)
        localStorage.setItem('gn_cl_last_err_' + (typeof LOJA !== 'undefined' ? LOJA : ''), '10:00 · teste'); r.comErro = ocup();
        localStorage.removeItem('gn_cl_last_err_' + (typeof LOJA !== 'undefined' ? LOJA : ''));
        // flush: com nada esperando, resolve sem mandar nada
        const t0 = Date.now(); await window.gnDeployFlush(); r.flushVazioMs = Date.now() - t0;
        // venda agendada: o flush cancela o timer e manda na hora
        _vendaScheduleSync(); r.vendaAgendada = !!_vendaSyncTimer; await window.gnDeployFlush(); r.vendaDepoisFlush = _vendaSyncTimer;
        return r;
      });
      check('gn-checklist.html: sem nada pendente, o gancho não segura', g && g.livre === false && g.depois === false, g);
      check('gn-checklist.html: fila de Funcionários/Gorjetas segura (motivo "fila do app")', g && g.fila === true && g.motivo === 'fila do app', g);
      check('gn-checklist.html: foto pendente, carnes e vendas no debounce e "Salvando..." seguram', g && g.foto && g.carnes && g.vendas && g.salvando, g);
      check('gn-checklist.html: erro de salvar antigo não prende a versão velha', g && g.comErro === false, g);
      check('gn-checklist.html: flush sem pendência é imediato; com venda agendada, manda e zera o timer', g && g.flushVazioMs < 1000 && g.vendaAgendada === true && g.vendaDepoisFlush === null, g);
    }
    if (app === 'gn-pedidos.html') {
      const g = await p.evaluate(() => {
        if (typeof window.gnVersaoOcupadoExtra !== 'function') return 'sem gancho';
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        const r = { livre: window.gnVersaoOcupadoExtra() };
        // quantidade digitada ainda no debounce de 500 ms
        _qtdSaveTimers['teste|bangu'] = { timer: 0 };
        r.debounce = window.gnVersaoOcupadoExtra();
        delete _qtdSaveTimers['teste|bangu'];
        // item que não subiu e ficou na fila offline
        localStorage.setItem(_ppKey(), JSON.stringify({ teste: { bangu: { qtd: 2, custo: 1 } } }));
        r.fila = window.gnVersaoOcupadoExtra();
        r.motivo = window.gnVersaoNova.motivoParaEsperar();
        localStorage.removeItem(_ppKey());
        r.depois = window.gnVersaoOcupadoExtra();
        r.flushEhOdoDebounce = String(window.gnDeployFlush).includes('_flushQtdTimersPendentes');
        return r;
      });
      check('gn-pedidos.html: sem nada pendente, o gancho não segura', g && g.livre === false && g.depois === false, g);
      check('gn-pedidos.html: quantidade no debounce segura', g && g.debounce === true, g);
      check('gn-pedidos.html: fila offline segura (motivo "fila do app")', g && g.fila === true && g.motivo === 'fila do app', g);
      check('gn-pedidos.html: o flush antes da recarga manda também o debounce', g && g.flushEhOdoDebounce === true, g);
    }
    // campo de verdade do app: o primeiro campo de texto visível
    const campo = await p.evaluate(() => {
      const el = [...document.querySelectorAll('input[type=text],input:not([type]),input[type=number]')].find(i => i.getClientRects().length && getComputedStyle(i).visibility !== 'hidden');
      if (!el) return null; el.id = el.id || 'campo-teste'; return el.id;
    });
    if (campo) {
      await p.fill('#' + campo, '7'); await p.locator('#' + campo).blur();
      await novaVersao(p, app, v2x, 10); e = await est(p);
      // o app pode devolver o foco ao campo de login sozinho: "em foco" também segura
      check(`${app}: campo visível digitado segura e mostra a faixa`, e.pendente && e.faixa && e.recargas === 0 && /^campo (digitado|em foco)$/.test(e.motivo), [campo, e]);
      await p.fill('#' + campo, ''); await p.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
      await p.evaluate(() => { window.gnVersaoNova._fingirOcioso(16 * 60e3); window.gnVersaoNova.tentar('relogio'); }); await p.waitForTimeout(80);
      e = await est(p);
      check(`${app}: campo esvaziado e 16 min parado: atualiza`, e.recargas === 1, e);
    } else {
      check(`${app}: achou um campo de texto visível para testar`, false, 'nenhum');
    }
    if (app === 'gn-caixa.html') {
      // página nova: a de cima já recarregou (trava de 10 min entre recargas) e tem versão pendente
      const errosAntes = p.erros.slice(); await p.close();
      st.versao[app] = 'x1'; p = await pagina(ctx, app); p.erros.push(...errosAntes);
      const g = await p.evaluate(() => {
        if (typeof window.gnVersaoOcupadoExtra !== 'function') return 'sem gancho';
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        const ocup = () => window.gnVersaoOcupadoExtra();
        const r = { livre: ocup() };
        const antes = { fech: S.fech, consulta: S.modoConsulta };
        S.fech = { id: 'teste', status: 'ABERTO' }; r.aberto = ocup(); r.motivo = window.gnVersaoNova.motivoParaEsperar();
        S.modoConsulta = true; r.consulta = ocup(); S.modoConsulta = false;
        S.fech = { id: 'teste', status: 'FECHADO' }; r.fechado = ocup();
        localStorage.setItem(_pfKey(), JSON.stringify([{ tempId: 't1', tabela: 'gn_caixa_suprimento', body: {} }])); r.fila = ocup();
        localStorage.removeItem(_pfKey());
        S.saidas = [{ id: 't2', _pendente: true }]; r.pendenteNaTela = ocup(); S.saidas = [];
        S.fech = antes.fech; S.modoConsulta = antes.consulta;
        r.depois = ocup();
        r.flushEhAFila = String(window.gnDeployFlush).includes('flushPending');
        return r;
      });
      check('gn-caixa.html: sem turno aberto e sem fila, o gancho não segura', g && g.livre === false && g.depois === false && g.fechado === false && g.consulta === false, g);
      check('gn-caixa.html: turno aberto segura (motivo "fila do app")', g && g.aberto === true && g.motivo === 'fila do app', g);
      check('gn-caixa.html: fila offline e lançamento pendente seguram', g && g.fila === true && g.pendenteNaTela === true, g);
      check('gn-caixa.html: antes de recarregar manda a fila offline', g && g.flushEhAFila === true, g);
      // turno aberto: nem 30 min parado nem voltando do fundo recarrega sozinho
      await p.evaluate(() => { window.__fechAntes = S.fech; S.fech = { id: 'teste', status: 'ABERTO' }; });
      await novaVersao(p, app, 'x-aberto', 30);
      await fundo(p, 'hidden'); await fundo(p, 'visible'); await p.waitForTimeout(80);
      e = await est(p);
      check('gn-caixa.html: turno aberto, 30 min parado e voltando do fundo: não recarrega, só a faixa', e.recargas === 0 && e.faixa, e);
      // digitado numa aba escondida (Fechar): o toque pergunta; cancelar mantém
      await p.evaluate(() => { const el = document.getElementById('valorEncontrado'); el.value = '1.234,50'; el.dispatchEvent(new Event('input', { bubbles: true })); el.blur(); });
      const escondido = await p.evaluate(() => document.getElementById('valorEncontrado').getClientRects().length === 0);
      const nDlg = p.dialogos.length;
      await p.click('#gn-versao-nova-btn'); await p.waitForTimeout(80);
      check('gn-caixa.html: valor digitado na aba Fechar (escondida): o toque pergunta e cancelar mantém', escondido && p.dialogos.length === nDlg + 1 && (await est(p)).recargas === 0
        && (await p.evaluate(() => document.getElementById('valorEncontrado').value)) === '1.234,50', { escondido, dialogos: p.dialogos });
      await p.evaluate(() => { const el = document.getElementById('valorEncontrado'); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.click('#gn-versao-nova-btn'); await p.waitForTimeout(80);
      check('gn-caixa.html: sem nada digitado, o toque atualiza mesmo com turno aberto (escolha da pessoa)', p.dialogos.length === nDlg + 1 && (await est(p)).recargas === 1, p.dialogos);
      await p.evaluate(() => { S.fech = window.__fechAntes; });
    }
    const errosModulo = p.erros.filter(x => /gnVersao|versao-nova/i.test(x));
    check(`${app}: nenhum erro vindo do módulo`, errosModulo.length === 0, errosModulo);
    await ctx.close();
  }

  // ── 4. Abrindo por file:// (como as outras suítes): inativo e sem mexer no fetch ──
  ctx = await browser.newContext();
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  p = await ctx.newPage();
  await p.goto('file://' + CAMINHOS.pub('gn-lojas.html'));
  await p.waitForFunction(() => !!window.gnVersaoNova, null, { timeout: 30000 }).catch(() => {});
  e = await p.evaluate(() => window.gnVersaoNova ? Object.assign(window.gnVersaoNova.estado(), { fetchNativo: /native code/.test(String(window.fetch)) }) : null);
  check('file://: módulo inativo e fetch intocado', !!e && e.ativo === false && e.fetchNativo === true, e);
  await ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(err => { console.error(err); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
