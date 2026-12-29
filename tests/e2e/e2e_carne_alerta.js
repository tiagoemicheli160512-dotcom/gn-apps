// 🥩 Alerta diário das carnes (gn-carne-alerta.js, 28/12/2026): quem passa do limite, o que a loja vê e responde, o que o mestre vê.
// Protege: em teste a loja não recebe nada; o alerta nunca diz quanto deveria ter; falha de rede ou de leitura nunca prende a loja.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 700)); };
const json = (r, x, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(x) });

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  // Quarta 06/01/2027. Bangu: sol 100 → 90 (vendeu 10, bate) → 60 na quarta, vendendo 10: faltam 20.
  const carnes = { carne_sol: { inicial: 100, ter: 90, qua: 60 }, picanha: { inicial: 30, ter: 30, qua: 30 }, carne_seca: { inicial: 20, ter: 20, qua: 20 }, camarao: { inicial: 10, ter: 10, qua: 10 } };
  const banco = { carnes, respondido: false, modo: 'ok', consultas: 0 };
  async function abrir(arq, hora, cargo, larg) {
    const ctx = await b.newContext({ viewport: { width: larg || 360, height: 720 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      if (u.includes('/rpc/gn_alerta_diario_respondido')) { banco.consultas++; return banco.modo === 'semRpc' ? r.abort() : json(r, banco.respondido); }
      if (u.includes('/checklist_carnes?')) return banco.modo === 'semCarnes' ? r.abort() : json(r, [{ loja: 'Bangu', semana_inicio: '2027-01-04', carnes: banco.carnes, updated_at: '2027-01-06T10:00:00Z', rev: 1 }]);
      if (u.includes('/gn_vendidos_diario?')) return json(r, ['2027-01-04', '2027-01-05'].map(data => ({ loja: 'BANGU', data, totais: { carne_sol: 10 }, itens: null })));
      return json(r, []);
    });
    const p = await ctx.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(String(e)));
    await p.clock.install({ time: new Date('2027-01-06T' + hora + ':00-03:00') });
    await p.addInitScript(c => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Ger', loja: 'BANGU', cargo: c, permissoes: {}, ts: Date.now() })); } catch (e) {} }, cargo || 'gerente');
    if (arq) await p.goto('file://' + C.pub(arq));
    else {
      await p.goto('file://' + C.pub('gn-folha.js'));
      await p.setContent('<div id="tela" style="--s1:#fff;--s2:#fff;--t1:#111;--t2:#444;--b1:#ddd;--b2:#ccc;--fill-sutil:#eee;--txt-red:#b91c1c;padding:10px"></div>');
      for (const f of ['gn-lojas-config.js', 'gn-carnes-diario.js', 'gn-chopp-controle.js', 'gn-acompanhamento.js', 'gn-carne-alerta.js']) await p.addScriptTag({ path: C.pub(f) });
    }
    await p.waitForFunction(() => !!window.gnCarneAlerta);
    await p.evaluate(() => {
      window.__rpc = []; window.__r = { ok: true, data: { ok: true } }; window.__cracha = 'x';
      window.gnCrachaDe = () => __cracha; window.gnRpcCracha = async (f, a) => { __rpc.push([f, a]); return typeof __r === 'function' ? __r(f, a) : __r; };
      window.gnLojasFechadasPronto = async () => {}; window.gnRodizio = window.gnRodizio || { carregar: async () => null, filtrar: x => x };
      window.gnCarnesDiario && (window.gnCarnesDiario.baseFichas = async () => null);
    });
    return p;
  }
  const checar = p => p.evaluate(() => gnCarneAlerta.checar());
  const denovo = async p => { await p.evaluate(() => { gnCarneAlerta._zerar(); __rpc.length = 0; localStorage.removeItem('gn_carne_alerta_pend'); }); await checar(p); };
  const txt = p => p.evaluate(() => { const e = document.getElementById('gn-carne-alerta'); return e ? e.innerText : ''; });
  const ligar = p => p.evaluate(() => { gnCarneAlerta.REGRA.lojasDesde = '2027-01-05'; });
  const tocar = (p, s) => p.locator('#gn-carne-alerta ' + s).first().tap();

  // ── quem passa do limite (conta pura)
  let p = await abrir(null, '12:00');
  const casos = await p.evaluate(() => {
    const G = gnCarnesDiario, base = () => ({ inicial: 100, ter: 100, qua: 100, qui: 100 });
    const av = (o, pos, vend) => { const cs = {}; ['carne_sol', 'picanha', 'carne_seca', 'camarao'].forEach(k => { const c = Object.assign(base(), o[k] || {}); cs[k] = { dias: G.dias(k, c, vend || [0, 0, 0, 0, 0, 0, 0]), entradas: G.entradas(c) }; });
      const a = gnCarneAlerta.avaliar({ carnes: cs }, pos); return { caso: a.caso, fora: a.fora.map(i => i.k + ':' + i.tipo + ':' + i.dias).join(), sem: a.sem.length, grave: a.grave, poucos: a.aosPoucos.map(i => i.k).join(), t: gnCarneAlerta.textos(a) }; };
    return { ok: av({}, 2), lim: av({ carne_sol: { qua: 95 }, picanha: { qua: 97 } }, 2), sol: av({ carne_sol: { qua: 94.9 } }, 2), pic: av({ picanha: { qua: 96.9 } }, 2), sobra: av({ camarao: { qua: 110 } }, 2),
      chegou: av({ carne_sol: { qua: 100, ent_ter: 50 } }, 2), chegouHoje: av({ carne_sol: { qua: 80, ent_qua: 50 } }, 2), volta: av({ carne_sol: { ter: 60, qua: 100 } }, 2), dois: av({ picanha: { ter: 90, qua: 80 } }, 2),
      poucos: av({ picanha: { ter: 98, qua: 96, qui: 94 } }, 3), nada: av({ carne_sol: { qua: '' }, picanha: { qua: '' }, carne_seca: { qua: '' }, camarao: { qua: '' } }, 2), umSem: av({ picanha: { qua: 80 }, camarao: { qua: '' } }, 2),
      semVend: av({ carne_sol: { qua: 10 } }, 2, [0, null, 0, 0, 0, 0, 0]), segSem: av({ carne_sol: { contagem_final: '' } }, 7),
      pos: ['2027-01-04', '2027-01-05', '2027-01-10'].map(gnCarneAlerta.posDe).join(), off: ['2027-01-04', '2027-01-05', '2027-01-06', '2026-12-29', '2027-01-11'].map(gnCarneAlerta.offDe).join() };
  });
  check('dentro do limite (até 5 kg na sol e 3 nas outras) não vira alerta', !casos.ok.caso && !casos.lim.caso, casos.lim);
  check('passou: 5,1 kg de sol ou 3,1 kg de picanha', casos.sol.caso === 'falta' && casos.pic.fora === 'picanha:falta:1', [casos.sol, casos.pic]);
  check('sobra, chegou carne ontem e chegou hoje depois de contar são casos diferentes', casos.sobra.caso === 'sobra' && casos.chegou.caso === 'chegou' && casos.chegouHoje.caso === 'chegou', casos);
  check('ontem contou errado e hoje voltou ao lugar: não avisa de novo', !casos.volta.caso, casos.volta);
  check('2º dia seguido faltando sobe para o topo; pouco todo dia aparece à parte', casos.dois.grave && /:2$/.test(casos.dois.fora) && !casos.poucos.caso && casos.poucos.poucos === 'picanha', [casos.dois, casos.poucos]);
  check('não contou nada; e contou tudo menos uma', casos.nada.caso === 'nao_contou' && casos.nada.sem === 4 && casos.umSem.caso === 'falta' && /Falta contar camarão/.test(casos.umSem.t.m), casos.umSem);
  check('sem os vendidos de ontem não acusa; segunda não cobra contagem que ainda não veio', !casos.semVend.caso && !casos.segSem.caso, [casos.semVend, casos.segSem]);
  check('segunda é o fim da semana anterior', casos.pos === '7,1,6' && casos.off === '-1,0,0,-1,0', [casos.pos, casos.off]);
  check('nenhum texto de alerta traz número de quilos', [casos.sol, casos.chegou, casos.sobra, casos.nada].every(x => !/\d\s*kg/.test(JSON.stringify(x.t))), casos.sol.t);
  await p.close();

  // ── loja, na Página Inicial de verdade
  p = await abrir('gn-home.html', '12:00'); await checar(p);
  check('em teste (sem data de início): a loja não vê nada e nem consulta o banco', (await txt(p)) === '' && banco.consultas === 0);
  await ligar(p); await denovo(p);
  let t = await txt(p); const trava = await p.evaluate(() => !!document.getElementById('sem-lanc-trava'));
  check('Página Inicial: com uma trava na frente, espera a vez', trava && t === '', t);
  // O aparelho de teste tem mais de uma trava (validação, barris): tira a que estiver na frente até a vez dele.
  for (let n = 0; n < 8 && !(await txt(p)); n++) {
    await p.evaluate(() => { for (let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { e.remove(); break; } });
    await checar(p); await p.waitForTimeout(150);
  }
  t = await txt(p); check('…e abre por cima da Página Inicial quando as travas saem', /A contagem de carne de sol não bateu/.test(t), t);
  await p.close();

  p = await abrir(null, '12:00'); await ligar(p); await denovo(p); t = await txt(p);
  check('passou do limite: abre, diz a carne e não diz quanto deveria ter', /A contagem de carne de sol não bateu/.test(t) && !/kg/.test(t) && !/\b(80|20)\b/.test(t), t);
  check('registra que a loja viu, com a diferença daquela hora', await p.evaluate(() => __rpc[0][0] === 'gn_alerta_diario_visto' && __rpc[0][1].p_data === '2027-01-06' && __rpc[0][1].p_itens[0].dif === -20 && __rpc[0][1].p_itens.length === 1), await p.evaluate(() => __rpc));
  const m = await p.evaluate(() => { const e = document.getElementById('gn-carne-alerta'), r = e.getBoundingClientRect(); return { cobre: r.width >= innerWidth && r.height >= innerHeight, lado: document.documentElement.scrollWidth <= innerWidth && e.scrollWidth <= e.clientWidth + 1, bt: Math.min(...[...e.querySelectorAll('button')].map(x => x.offsetHeight)) }; });
  check('cobre a tela em 360 px, sem nada para o lado, botões de 48 px', m.cobre && m.lado && m.bt >= 48, m);
  check('sem escolher, não envia', await p.locator('#gn-carne-alerta .ir').isDisabled());
  await tocar(p, '[data-v="1"]'); await p.fill('#gn-carne-alerta [data-cat]', 'oi');
  check('explicação curta demais não envia', await p.locator('#gn-carne-alerta .ir').isDisabled());
  await tocar(p, '[data-v="0"]'); await p.fill('#gn-carne-alerta [data-can="carne_sol"]', '1.234,5');
  check('número com dois separadores não é adivinhado', await p.locator('#gn-carne-alerta .ir').isDisabled());
  await p.fill('#gn-carne-alerta [data-can="carne_sol"]', '79,5');
  await p.evaluate(() => { window.__r = { ok: false, erro: 'Confira o número: 79 kg é muito mais.' }; }); await tocar(p, '.ir'); await p.waitForFunction(() => /Confira/.test(document.querySelector('#gn-carne-alerta .er').textContent));
  check('o banco recusou: diz o motivo, mantém o digitado e deixa responder depois', (await p.inputValue('#gn-carne-alerta [data-can="carne_sol"]')) === '79,5' && await p.locator('#gn-carne-alerta .dp').isVisible());
  await p.evaluate(() => { window.__r = { ok: true, data: { ok: true, aplicado: true } }; __rpc.length = 0; }); await tocar(p, '.ir'); await p.waitForFunction(() => !document.getElementById('gn-carne-alerta'));
  check('enviou a recontagem e a tela saiu', await p.evaluate(() => __rpc.length === 1 && __rpc[0][0] === 'gn_alerta_carnes_responder' && __rpc[0][1].p_numeros.carne_sol === 79.5 && __rpc[0][1].p_opcao === 'Contei errado, aqui está o certo'), await p.evaluate(() => __rpc));
  await p.clock.runFor(700000); await checar(p); check('não volta no mesmo dia', (await txt(p)) === '');

  // sem internet: não prende, guarda e sobe
  await denovo(p); await p.evaluate(() => { window.__r = { ok: false, erro: 'Sem conexão — nada foi salvo.' }; }); await tocar(p, '[data-v="1"]'); await p.fill('#gn-carne-alerta [data-cat]', 'deu o mesmo peso'); await tocar(p, '.ir'); await p.waitForFunction(() => !document.getElementById('gn-carne-alerta'));
  check('sem internet: fecha e guarda a resposta', await p.evaluate(() => JSON.parse(localStorage.getItem('gn_carne_alerta_pend')).a.p_texto === 'deu o mesmo peso'));
  await p.evaluate(() => { window.__r = { ok: true, data: { ok: true } }; __rpc.length = 0; }); await checar(p);
  check('voltou a internet: sobe uma vez e esquece', await p.evaluate(() => __rpc.length === 1 && __rpc[0][1].p_data === '2027-01-06' && !localStorage.getItem('gn_carne_alerta_pend')));
  // responder depois
  await denovo(p); await p.evaluate(() => { window.__r = { ok: false, erro: 'function não existe' }; }); await tocar(p, '[data-v="1"]'); await p.fill('#gn-carne-alerta [data-cat]', 'mesmo peso'); await tocar(p, '.ir'); await p.waitForSelector('#gn-carne-alerta .dp'); await tocar(p, '.dp');
  await checar(p); check('erro do banco nunca prende: "Responder depois" libera', (await txt(p)) === '');
  await p.clock.runFor(1860000); await p.waitForFunction(() => document.getElementById('gn-carne-alerta'), null, { timeout: 8000 }).catch(() => {}); check('…e volta em meia hora', /não bateu/.test(await txt(p)));

  // quem não recebe e quando
  await p.evaluate(() => { window.__r = { ok: true, data: true }; });
  const some = async (n, f) => { await f(); await denovo(p); check(n, (await txt(p)) === '', await txt(p)); };
  const sess = o => p.evaluate(x => localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign({ id: 7, nome: 'Ger', loja: 'BANGU', cargo: 'gerente', ts: Date.now() }, x))), o);
  for (const c of ['mestre', 'supervisor', 'estoquista', 'caixa']) await some(c + ' não recebe', () => sess({ cargo: c }));
  await some('Maglia não recebe', () => sess({ loja: 'MAGLIA' })); await some('GERAL não recebe', () => sess({ loja: 'GERAL' })); await some('sessão vencida não recebe', () => sess({ ts: 1 }));
  await sess({ cargo: 'sub_gerente' }); await denovo(p); check('sub-gerente recebe', /não bateu/.test(await txt(p)));
  await some('já respondido por outra pessoa da loja: não abre', async () => { banco.respondido = true; }); banco.respondido = false;
  await some('não leu as carnes: não cobra', async () => { banco.modo = 'semCarnes'; }); await some('não soube se já respondeu: não cobra', async () => { banco.modo = 'semRpc'; }); banco.modo = 'ok';
  await some('loja fechada no dia: não cobra', () => p.evaluate(() => { window.__lf = gnLojaFechada; window.gnLojaFechada = () => true; })); await p.evaluate(() => { window.gnLojaFechada = __lf; });
  banco.carnes = { ...carnes, carne_sol: { inicial: 100, ter: 90, qua: 78 } }; await some('dentro do limite: a loja não recebe nada', async () => {}); banco.carnes = carnes;
  await p.evaluate(() => { const i = document.createElement('input'); i.id = 'dig'; document.body.appendChild(i); i.focus(); }); await denovo(p);
  check('não abre com alguém digitando', (await txt(p)) === ''); await p.evaluate(() => document.getElementById('dig').remove()); await checar(p); check('…abre quando a pessoa sai do campo', /não bateu/.test(await txt(p)));
  // não contou
  banco.carnes = Object.fromEntries(Object.entries(carnes).map(([k, v]) => [k, { inicial: v.inicial, ter: v.ter }])); await denovo(p); t = await txt(p); await tocar(p, '[data-v="0"]');
  check('não contou: pede as quatro ali mesmo', /Falta a contagem de carnes de hoje/.test(t) && await p.locator('#gn-carne-alerta [data-can]').count() === 4, t); banco.carnes = carnes;

  // "deveria ter" some da tela da loja
  const esc = await p.evaluate(async () => { const f = async o => { const r = await gnAcomp.carregar({ off: 0, lojas: ['BANGU'] }); if (o) gnCarneAlerta.esconder(r); return r.porLoja.BANGU.carnes.carne_sol.dias.slice(0, 2); }; const a = await f(false), l = await f(true); gnCarneAlerta.REGRA.lojasDesde = null; const s = await f(true); return { a, l, s }; });
  check('com o alerta ligado, a loja não vê hoje quanto deveria ter; ontem continua', esc.a[1].esperado === 80 && esc.l[1].esperado === null && esc.l[1].vend === 0 && esc.l[1].dif === null && esc.l[0].esperado === 90, esc.l);
  check('em teste, quem já contou continua vendo como antes', esc.s[1].esperado === 80, esc.s);
  banco.carnes = { ...carnes, carne_sol: { inicial: 100, ter: 90 } };
  const sc = await p.evaluate(async () => { const r = await gnAcomp.carregar({ off: 0, lojas: ['BANGU'] }); gnCarneAlerta.esconder(r); return r.porLoja.BANGU.carnes.carne_sol.dias[1]; });
  check('ainda não contou: não mostra, em qualquer época', sc.esperado === null && /depois da contagem/.test(sc.motivo), sc); banco.carnes = carnes;
  check('sem erro de JavaScript (loja)', !p.erros.length, p.erros); await p.close();
  p = await abrir(null, '11:15'); await ligar(p); await denovo(p); check('antes das 11h30 não abre', (await txt(p)) === ''); await p.clock.runFor(16 * 60000); await checar(p); check('às 11h31 abre sozinho', /não bateu/.test(await txt(p))); await p.close();

  // ── Painel do mestre
  p = await abrir(null, '12:00', 'mestre');
  const painel = () => p.evaluate(async lig => { const el = document.getElementById('tela'); window.__c = { quem: () => ({ id: 1, nome: 'Dono', cargo: 'mestre' }), redesenhar: () => { el.innerHTML = gnCarneAlerta.html(__c); }, rpcSilencioso: async () => window.__lista }; __c.redesenhar(); });
  const tela = () => p.evaluate(() => document.getElementById('tela').innerText);
  await painel(); await p.waitForSelector('.ca-ds'); t = await tela();
  check('mestre vê o número, a conta e que está em teste', /Em teste: só você vê/.test(t) && /faltam 20 kg \(contou 60, deveria ter 80\)/.test(t), t);
  check('loja sem contagem depois das 11h30 aparece como não contou', /Caxias\s+Não contou/.test(t), t);
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => { window.__cp = x; } }, configurable: true }); }); await p.locator('[data-loja="BANGU"] [data-cp="copia"]').tap(); await p.waitForFunction(() => window.__cp);
  check('mensagem pronta, sem o número que deveria ter', await p.evaluate(() => /Conferência das carnes — Bangu/.test(__cp) && /Quarta, 06\/01/.test(__cp) && !/\d ?kg/.test(__cp)), await p.evaluate(() => __cp));
  const md = await p.evaluate(() => ({ lado: document.documentElement.scrollWidth <= innerWidth, bt: Math.min(...[...document.querySelectorAll('.ca button')].map(x => x.offsetHeight)), fut: document.querySelector('.ca-ds [data-v="3"]').disabled, dias: [...document.querySelectorAll('.ca-ds small')].map(x => x.textContent).join() }));
  check('cabe em 360 px, botões de 44, dia que não chegou não abre', md.lado && md.bt >= 44 && md.fut && md.dias === 'ter,qua,qui,sex,sáb,dom,seg', md);
  await p.locator('.ca-ds [data-v="1"]').tap(); check('ontem: Bangu dentro do limite', /Dentro do limite\s+Bangu/.test(await tela()), await tela());
  await p.evaluate(() => { gnCarneAlerta._zerar(); gnCarneAlerta.REGRA.lojasDesde = '2027-01-05'; window.__lista = { ok: true, data: [{ loja: 'BANGU', data: '2027-01-06', opcao: 'Contei errado', texto: '<img src=x>', numeros: { carne_sol: 79.5 }, antes: { carne_sol: '60' }, aplicado: true, respondido_em: 'x', respondido_por: 'Ger' }, { loja: 'CAXIAS', data: '2027-01-06', visto_em: 'x' }] }; });
  banco.carnes = { ...carnes, carne_sol: { inicial: 100, ter: 90, qua: 79.5 } }; await painel(); await p.waitForSelector('.rp'); t = await tela();
  check('resposta: quem, o que disse, de quanto para quanto', /Recontou/.test(t) && /Ger: Contei errado — "<img src=x>"\. Carne de sol: era 60, recontou 79,5 kg/.test(t) && !/Em teste/.test(t), t);
  check('viu e não respondeu × sem resposta', /Caxias\s+Viu, não respondeu/.test(t) && /Pedreira\s+Sem resposta/.test(t) && /10\s*sem resposta/.test(t), t);
  check('gerente não abre a tela do mestre', await p.evaluate(() => /Só o mestre/.test(gnCarneAlerta.html({ quem: () => ({ id: 2, cargo: 'gerente' }), redesenhar() {} }))));
  check('sem erro de JavaScript (Painel)', !p.erros.length, p.erros); await p.close();

  // ── o Check-list aberto em outro aparelho não devolve o número antigo
  p = await abrir('gn-checklist.html', '12:00', 'mestre');
  const mg = await p.evaluate(() => { const f = (loc, srv) => { stateWeek.carnes = { carne_sol: loc }; return _mesclarCarnesAntesDeSalvar({ carne_sol: srv }).carne_sol.qua; }; const s = { qua: 79.5, quaRecEm: 'T1', quaRecPor: 'Ger' };
    return [f({ qua: '60' }, s), f({ qua: '81', quaRecEm: 'T1' }, s), f({ qua: '60' }, { qua: '55' })]; });
  check('recontagem vale sobre o aparelho parado; edição feita depois dela vale; sem recontagem, como sempre', mg[0] === 79.5 && mg[1] === '81' && mg[2] === '60', mg);
  check('Check-list abre sem erro com o arquivo novo', !p.erros.length, p.erros);
  await b.close();
  console.log(`\n${ok} OK, ${falhou} FALHA(S)`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
