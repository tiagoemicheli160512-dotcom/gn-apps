// Cartões especiais (24/12/2026): o mestre envia, abre em tela cheia uma vez por dia para cada pessoa,
// em qualquer app, sem travar nada. Banco imitado com as mesmas regras das funções gn_cartao_*.
const C = require('../_env');
const { chromium } = require('playwright');
const fs = require('fs');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); c ? ok++ : falhou++; };
const APPS = ['avaliacoes', 'caixa', 'checklist', 'comandas', 'comissoes-mestra', 'comissoes', 'home', 'inventario', 'lojas', 'manutencao', 'pedidos', 'rh', 'usuarios'];

(async () => {
  for (const a of APPS) {
    const h = fs.readFileSync(C.pub('gn-' + a + '.html'), 'utf8');
    check('app ' + a + ' carrega o cartão', /src="gn-cartao\.js"/.test(h) && (a !== 'comandas' || /gn-cartao\.js" data-sessao="gn_comandas_session_v1"/.test(h)));
  }
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const banco = { cartoes: [], vistos: [], chamadas: [], fora: false };
  const abrirCtx = async (sess, extra) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }, extra || {}));
    await ctx.route('**/*', async r => {
      const u = r.request().url();
      if (u.startsWith('http://teste.local/')) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="--s1:#f5f6f8;--s2:#fff;--t1:#111;--t2:#333;--t3:#666;--b2:#ccc;--b3:#aaa"><input id="campo"><button id="app">app</button></body>' });
      const m = u.match(/rpc\/(\w+)/); if (!m) return r.abort();
      const p = JSON.parse(r.request().postData() || '{}'); banco.chamadas.push(m[1]);
      if (banco.fora) return r.abort();
      const J = v => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) });
      const eu = String(p.p_token || '').replace('tk:', '');
      if (m[1] === 'gn_cartoes_ativos') return J(banco.cartoes.filter(c => !c.encerrado_em && !c.programado));
      if (m[1] === 'gn_cartoes_meus_vistos') return J(banco.vistos.filter(v => v.u === eu).map(v => v.id));
      if (m[1] === 'gn_cartao_visto') { banco.vistos.push({ u: eu, id: p.p_id }); return J(true); }
      if (m[1] === 'gn_cartao_enviar') { const c = { id: banco.cartoes.length + 1, tema: p.p_tema, titulo: p.p_titulo, mensagem: p.p_mensagem, assinatura: p.p_assinatura, lojas: p.p_lojas, de: p.p_de, ate: p.p_ate }; banco.cartoes.push(c); return J(c.id); }
      if (m[1] === 'gn_cartao_encerrar') { banco.cartoes.find(c => c.id === p.p_id).encerrado_em = 'x'; return J(true); }
      if (m[1] === 'gn_cartoes_listar') return J(banco.cartoes.map(c => Object.assign({ viram: banco.vistos.filter(v => v.id === c.id).map(v => ({ nome: v.u, loja: 'BANGU' })), faltam: [{ nome: 'Fulano', loja: 'GERAL' }] }, c)));
      return J([]);
    });
    await require('../_env').fixarRelogio(ctx, '2026-12-24T15:00:00Z');   // o cartão é o do Natal: sem dia fixo, a lista mudava em 26/12
    if (sess) await ctx.addInitScript(s => { if (!localStorage.getItem('gn_session_v1')) localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ ts: Date.now() }, s))); if (s.cracha) localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: 'tk:' + s.nome, usuario_id: s.id })); }, sess);
    const pg = await ctx.newPage(); pg.erros = []; pg.on('pageerror', e => pg.erros.push(e.message));
    pg.abrir = async () => {
      await pg.goto('http://teste.local/x');
      await pg.evaluate(() => { window.session = JSON.parse(localStorage.getItem('gn_session_v1') || 'null'); });
      for (const f of ['gn-lojas-config.js', 'gn-cartao.js', 'gn-cartao-painel.js']) await pg.addScriptTag({ path: C.pub(f) });
    };
    await pg.abrir(); return pg;
  };
  const tem = pg => pg.locator('#gn-cartao').count();
  const espera = pg => pg.waitForSelector('#gn-cartao', { timeout: 6000 }).then(() => true, () => false);

  // ── Datas ──
  let m = await abrirCtx({ id: 1, nome: 'Chefe', loja: 'GERAL', cargo: 'mestre', cracha: 1 });
  const d = await m.evaluate(() => { const P = gnCartaoPainel; return {
    natal: P.periodo('natal', '2026-12-23'), natal25: P.periodo('natal', '2026-12-25'), natal26: P.periodo('natal', '2026-12-26').data,
    ano: P.periodo('anonovo', '2026-12-24'), maes: P.dataNo('maes', 2027), pais: P.dataNo('pais', 2027), pascoa: P.dataNo('pascoa', 2027), livre: P.periodo('livre', '2026-12-24'),
    a1: gnCartao.anoDe({ tema: 'anonovo', ate: '2027-01-01' }), a2: gnCartao.anoDe({ tema: 'anonovo', ate: '2026-12-31' }) }; });
  check('Natal: 24 e 25', d.natal.de === '2026-12-24' && d.natal.ate === '2026-12-25', d.natal);
  check('no próprio dia 25 começa hoje', d.natal25.de === '2026-12-25' && d.natal25.ate === '2026-12-25', d.natal25);
  check('passou o Natal: vai para o do ano seguinte', d.natal26 === '2027-12-25');
  check('Ano Novo: 31 e 1º', d.ano.de === '2026-12-31' && d.ano.ate === '2027-01-01', d.ano);
  check('Mães 09/05, Pais 08/08 e Páscoa 28/03 de 2027', d.maes === '2027-05-09' && d.pais === '2027-08-08' && d.pascoa === '2027-03-28', d);
  check('o ano desenhado é o que começa', d.a1 === '2027' && d.a2 === '2027');

  // ── Envio ──
  let msgs = [], responder = true; m.on('dialog', x => { msgs.push(x.message()); responder ? x.accept() : x.dismiss(); });
  await m.evaluate(() => gnCartaoPainel.abrir());
  check('Maglia aparece desmarcada; as outras e o escritório marcados', await m.evaluate(() => { const c = [...document.querySelectorAll('.gnc-lj')]; const f = c.filter(x => !x.checked).map(x => x.value); return c.some(x => x.value === 'GERAL' && x.checked) && f.join() === 'MAGLIA' && c.length >= 12; }));
  check('as 9 opções com desenho', await m.locator('#gnc-painel .tm svg').count() === 9);
  check('a tela não corre para o lado', await m.evaluate(() => { const c = document.querySelector('#gnc-painel .cx'); return c.scrollWidth <= c.clientWidth && document.documentElement.scrollWidth <= innerWidth; }));
  await m.locator('#gnc-painel .tm [data-k=natal]').tap();
  await m.fill('#gnc-tit', '');
  await m.locator('#gnc-env').tap();
  check('sem título não envia', banco.cartoes.length === 0 && /título/.test(await m.textContent('#gnc-painel .er')));
  await m.fill('#gnc-tit', 'Feliz <b>Natal</b>!');
  responder = false; await m.locator('#gnc-painel .tm [data-k=anonovo]').tap();
  check('trocar de data com texto escrito pergunta antes', msgs.length === 1 && await m.inputValue('#gnc-tit') === 'Feliz <b>Natal</b>!');
  await m.locator('#gnc-ver').tap();
  check('a prévia abre o cartão e não envia', await tem(m) === 1 && banco.cartoes.length === 0);
  check('texto entra como texto, não como código', await m.evaluate(() => !document.querySelector('#gn-cartao h2 b') && document.querySelector('#gn-cartao h2').textContent === 'Feliz <b>Natal</b>!'));
  await m.locator('#gn-cartao .gnc-ok').tap();
  await m.locator('#gnc-env').tap();
  check('Cancelar na confirmação não envia', banco.cartoes.length === 0 && msgs.length === 2);
  responder = true; await m.locator('#gnc-env').tap(); await m.waitForFunction(() => /✅/.test(document.querySelector('#gnc-painel .er').textContent));
  const env = banco.cartoes[0];
  check('enviou um cartão, para as lojas marcadas e sem a Maglia', banco.cartoes.length === 1 && env.lojas.includes('BANGU') && env.lojas.includes('GERAL') && !env.lojas.includes('MAGLIA'), env);
  await m.waitForSelector('#gnc-lista .it'); check('a lista mostra o cartão e quem falta', /Fulano/.test(await m.innerHTML('#gnc-lista')) && /Tirar do ar/.test(await m.innerHTML('#gnc-lista')));
  const img = await m.evaluate(async () => { const c = await gnCartaoPainel.pintar({ tema: 'natal', titulo: 'Feliz Natal!', mensagem: gnCartao.TEMAS.natal.msg, assinatura: 'x', ate: '2026-12-25' }); const p = c.getContext('2d').getImageData(540, 1700, 1, 1).data; return { w: c.width, h: c.height, a: p[3], png: c.toDataURL('image/png').length }; });
  check('a imagem do WhatsApp sai com o desenho', img.w === 1080 && img.h === 1920 && img.a === 255 && img.png > 100000, img);

  // ── Quem recebe ──
  const cx = await abrirCtx({ id: 7, nome: 'Caixa', loja: 'BANGU', cargo: 'caixa', cracha: 1 });
  check('o caixa vê o cartão ao abrir o app', await espera(cx));
  await cx.waitForTimeout(700);
  const n0 = await cx.evaluate(() => document.querySelector('.gnc-folha')._gncPecas);
  await cx.touchscreen.tap(195, 420); await cx.waitForTimeout(150);
  const n1 = await cx.evaluate(() => document.querySelector('.gnc-folha')._gncPecas);
  check('neva sozinho, e tocar solta mais flocos', n0 > 30 && n1 >= n0 + 20, { n0, n1 });
  check('tocar na tela não fecha o cartão', await tem(cx) === 1);
  await cx.locator('#gn-cartao .gnc-ok').tap(); await cx.waitForTimeout(300);
  check('um toque em Obrigado fecha e registra quem viu', await tem(cx) === 0 && banco.vistos.some(v => v.u === 'Caixa' && v.id === 1));
  await cx.locator('#app').tap();
  await cx.abrir(); await cx.waitForTimeout(2200);
  check('no mesmo dia não aparece de novo', await tem(cx) === 0);
  await cx.evaluate(() => { const k = 'gn_cartoes_vistos_v1', o = JSON.parse(localStorage.getItem(k)); o[7] = o[7].map(x => x.replace(/@.*/, '@2020-01-01')); localStorage.setItem(k, JSON.stringify(o)); });
  banco.vistos = [];
  await cx.abrir(); check('no dia seguinte aparece outra vez (véspera e dia)', await espera(cx));

  const sem = await abrirCtx({ id: 8, nome: 'SemCracha', loja: 'São Gonçalo', cargo: 'estoquista' });
  check('estoquista sem crachá também vê (loja escrita de outro jeito)', await espera(sem));
  await sem.locator('#gn-cartao .gnc-ok').tap(); await sem.waitForTimeout(300);
  check('e nunca pede senha', await sem.locator('#gn-cracha-senha').count() === 0 && await tem(sem) === 0);

  const mg = await abrirCtx({ id: 9, nome: 'M', loja: 'MAGLIA', cargo: 'gerente', cracha: 1 }); await mg.waitForTimeout(2200);
  check('Maglia não recebe (não foi marcada)', await tem(mg) === 0);
  const fora = await abrirCtx(null); await fora.waitForTimeout(2000);
  check('sem entrar no app, nada aparece', await tem(fora) === 0);
  await fora.focus('#campo'); await fora.evaluate(() => localStorage.setItem('gn_session_v1', JSON.stringify({ id: 10, nome: 'N', loja: 'CAXIAS', cargo: 'gerente', ts: Date.now() })));
  await fora.waitForTimeout(4600); check('com alguém digitando, espera', await tem(fora) === 0);
  await fora.evaluate(() => document.activeElement.blur()); check('parou de digitar: aparece', await espera(fora));

  // ── Fogos, movimento reduzido, telas, sem rede ──
  banco.cartoes.push({ id: 2, tema: 'anonovo', titulo: 'Feliz Ano Novo!', mensagem: 'x', assinatura: '', lojas: ['PEDREIRA'], de: '2026-12-31', ate: '2027-01-01' });
  const an = await abrirCtx({ id: 11, nome: 'P', loja: 'PEDREIRA', cargo: 'gerente', cracha: 1 }); await espera(an);
  check('dois cartões no ar: um de cada vez', /Natal/.test(await an.textContent('#gn-cartao h2')));
  await an.locator('#gn-cartao .gnc-ok').tap(); await an.waitForTimeout(100);
  check('depois o segundo, com 2027 no desenho', /Ano Novo/.test(await an.textContent('#gn-cartao h2')) && /2027/.test(await an.innerHTML('#gn-cartao svg')));
  await an.touchscreen.tap(195, 380); await an.waitForTimeout(120);
  check('tocar no Ano Novo estoura um fogo', await an.evaluate(() => document.querySelector('.gnc-folha')._gncPecas) >= 40);
  const red = await abrirCtx({ id: 12, nome: 'R', loja: 'BANGU', cargo: 'gerente' }, { reducedMotion: 'reduce' }); await espera(red); await red.waitForTimeout(500);
  check('"reduzir movimento": parado até tocar', await red.evaluate(() => document.querySelector('.gnc-folha')._gncPecas) === 0);
  for (const [w, h] of [[320, 568], [360, 640], [412, 915], [1280, 720]]) {
    await m.setViewportSize({ width: w, height: h });
    const r = await m.evaluate(() => { const o = []; for (const k in gnCartao.TEMAS) { const t = gnCartao.TEMAS[k]; gnCartao.mostrar({ tema: k, titulo: t.titulo, mensagem: t.msg, assinatura: gnCartao.ASSINATURA, ate: '2027-01-01' }); const b = document.querySelector('.gnc-ok').getBoundingClientRect(), x = document.querySelector('.gnc-txt'); if (b.bottom > innerHeight || b.left < 0 || b.right > innerWidth || x.scrollWidth > x.clientWidth || x.scrollHeight > x.clientHeight + 1) o.push(k); } gnCartao.fechar(); return o; });
    check('texto e botão cabem em ' + w + '×' + h + ' nos 9 cartões', r.length === 0, r);
  }
  banco.fora = true; const off = await abrirCtx({ id: 13, nome: 'O', loja: 'BANGU', cargo: 'gerente' }); await off.waitForTimeout(2200);
  check('sem internet: nada aparece e nada quebra', await tem(off) === 0 && off.erros.length === 0, off.erros); banco.fora = false;
  await m.setViewportSize({ width: 390, height: 780 }); await m.evaluate(() => document.querySelector('#gnc-lista button[data-id="1"]').click());
  await m.waitForFunction(() => !document.querySelector('#gnc-lista button[data-id="1"]')).catch(() => {});
  const dep = await abrirCtx({ id: 14, nome: 'D', loja: 'BANGU', cargo: 'gerente' }); await dep.waitForTimeout(2200);
  check('tirou do ar: ninguém mais vê', banco.cartoes[0].encerrado_em === 'x' && await tem(dep) === 0);
  check('só o mestre tem o botão', await m.evaluate(() => { const a = gnCartaoPainel.botao(); session.cargo = 'supervisor'; const x = gnCartaoPainel.botao(); return /Cartão/.test(a) && x === ''; }));
  check('nenhum erro nas telas', [m, cx, sem, mg, fora, an, red, dep].every(p => p.erros.length === 0), [m, cx, sem, an].map(p => p.erros));
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('FALHOU: ' + e.stack); process.exit(1); });
