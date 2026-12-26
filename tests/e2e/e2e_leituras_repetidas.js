// 26/12/2026. A mesma linha grande (Escala, Lojas) era baixada várias vezes: agora a releitura pergunta só o `rev`
// (gnLinhasLer; fetchComissoesAllData no Check-list) e baixa o que mudou. Nunca pode mostrar dado velho.
// Junto: "Mais e menos vendidos" lê os Vendidos, e o status da Mestra cobra o caixa do último dia aberto.
const C = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const arq = (env, f) => process.env[env] || C.pub(f);
const LIB = fs.readFileSync(C.fix('supabase.min.js'), 'utf8');
const func = (nome, x) => ({ id: 1, nome, setor: 'SALÃO', tipo: 'CLT / MENSALISTA', dias: Array(7).fill('PRESENTE'), ...x });

(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const abre = async (f, quando, sess, rota) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, timezoneId: 'America/Sao_Paulo' }); await C.fixarRelogio(ctx, quando);
    await ctx.addInitScript(s => { try { if (s) localStorage.setItem('gn_session_v1', JSON.stringify({ ...s, ts: Date.now() })); } catch (e) {} }, sess);
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }));
    await ctx.route('**/rest/v1/**', r => { const x = rota ? rota(decodeURIComponent(r.request().url()), r.request()) : []; r.fulfill({ status: x && x._st || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x && x._st ? {} : x) }); });
    const p = await ctx.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(String(e))); p.on('dialog', d => d.dismiss().catch(() => {}));
    await p.goto('file://' + f); return p;
  };

  // ── 1) A peça comum
  const cx = await abre(arq('ARQ_CAIXA', 'gn-caixa.html'), '2026-12-22T14:00:00');
  await cx.waitForFunction(() => typeof gnFetchJson === 'function');
  const r = await cx.evaluate(async () => {
    if (typeof gnLinhasLer !== 'function') return { sem: true };
    const o = {}, real = window.fetch; let pedidos = [], cai = false, semRev = false;
    const banco = { A: { rev: 1, ad: { x: 1 } }, B: { rev: 7, ad: { x: 2 } }, C: { rev: 3, ad: { x: 3 } } };
    window.fetch = async u => { u = decodeURIComponent(u); pedidos.push(u); await new Promise(z => setTimeout(z, 15)); if (cai) return new Response('{}', { status: 500 });
      const fil = [...u.matchAll(/loja=(?:eq\.([^&]+)|in\.\(([^)]*)\))/g)].map(m => (m[1] || m[2]).split(',').map(s => s.replace(/"/g, '')));
      const sel = /select=([^&]*)/.exec(u)[1].split(',');
      return new Response(JSON.stringify(Object.keys(banco).filter(k => fil.every(f => f.includes(k))).map(k => { const l = {}; if (sel.includes('loja')) l.loja = k; if (sel.includes('rev') && !semRev) l.rev = banco[k].rev; if (sel.includes('all_data')) l.all_data = banco[k].ad; return l; })), { status: 200 }); };
    const U = 'https://x/rest/v1/gn_comissoes?loja=eq.A&select=all_data', R = 'https://x/rest/v1/gn_comissoes?loja=in.(A,B,C)&select=loja,all_data', op = { gnRev: true };
    const le = (u, x) => gnFetchJson(u, {}, 't', 'FALHA', x || op), n = () => { const v = pedidos.map(u => /all_data/.test(u) ? 'CHEIA' : 'rev'); pedidos = []; return v.join(); };
    const a1 = await le(U); o.p1 = n(); a1[0].all_data.x = 99;                       // quem recebeu mexeu no objeto dele
    const a2 = await le(U); o.p2 = n(); o.copia = a2[0].all_data.x; o.semRevNaLinha = !('rev' in a2[0]);
    banco.A = { rev: 2, ad: { x: 10 } }; o.novo = (await le(U))[0].all_data.x; o.p3 = n();
    await le(R); n(); banco.B = { rev: 8, ad: { x: 20 } }; const g = await le(R); o.rede = g.map(l => l.loja + l.all_data.x).join(); o.pRede = pedidos.slice(); n();
    banco.D = { rev: 1, ad: { x: 4 } }; delete banco.C; const s = await le(R); o.saiu = s.map(l => l.loja).join(); n(); banco.C = { rev: 3, ad: { x: 3 } }; o.voltou = (await le(R)).map(l => l.loja).join(); n();
    cai = true; o.falha = await le(U); cai = false; n(); o.depois = (await le(U))[0].all_data.x; n();
    semRev = true; const V = U.replace('eq.A', 'eq.B'); await le(V); n(); banco.B.ad = { x: 21 }; o.velhoBanco = (await le(V))[0].all_data.x; o.pVelho = n(); semRev = false;
    const W = U.replace('eq.A', 'eq.C'), j = { gnRev: true, gnJunto: true }; const t = await Promise.all([le(W, j), le(W, j), le(W, j)]); o.pJunto = n(); t[0][0].all_data.x = 0; o.cadaUm = t[1][0].all_data.x;
    window.fetch = real; return o;
  });
  check('a 1ª leitura baixa; a 2ª pergunta só o número da versão', r.p1 === 'CHEIA' && r.p2 === 'rev', r);
  check('cada um recebe a própria cópia, sem campo a mais', r.copia === 1 && r.semRevNaLinha, r);
  check('mudou no banco: baixa de novo e mostra o novo', r.novo === 10 && r.p3 === 'rev,CHEIA', r);
  check('na rede, baixa só a loja que mudou', r.rede === 'A10,B20,C3' && r.pRede.length === 2 && /loja=in\.\("B"\)/.test(r.pRede[1]), r);
  check('loja que saiu da consulta some, e volta quando volta', r.saiu === 'A,B' && r.voltou === 'A,B,C', r);
  check('sem rede: devolve a falha de sempre, nunca o dado guardado', r.falha === 'FALHA' && r.depois === 10, r);
  check('banco sem a coluna da versão: lê inteiro toda vez', r.velhoBanco === 21 && r.pVelho === 'CHEIA', r);
  check('pedidos ao mesmo tempo: um download, cada um com a sua cópia', r.pJunto === 'CHEIA' && r.cadaUm === 3, r);

  // ── 2) Check-list: Escala por `rev`, e gravar continua protegido
  const esc = { rev: 5, ad: { 50: { funcs: [func('ANA')], brutos: Array(7).fill(0) } } }; let pede = [];
  const vend = { q: null };
  const ck = await abre(arq('ARQ_CHK', 'gn-checklist.html'), '2026-12-22T14:00:00', { id: 1, nome: 'G', cargo: 'gerente', loja: 'NORTE SHOPPING', lojaDisplay: 'Norte Shopping', permissoes: { checklist: true } }, (u, req) => {
    if (/gn_vendidos_diario/.test(u)) { vend.q = u; return /select=data,itens/.test(u) ? vend.rows : []; }
    if (!/gn_comissoes\?/.test(u)) return [];
    if (req.method() === 'PATCH') { const m = /rev=eq\.(\d+)/.exec(u); if (m && +m[1] !== esc.rev) return []; esc.ad = JSON.parse(req.postData()).all_data; esc.rev++; return [{ rev: esc.rev }]; }
    pede.push(/select=rev$/.test(u) ? 'rev' : 'CHEIA'); return [{ all_data: esc.ad, rev: esc.rev, loja: 'NORTE' }];
  });
  await ck.waitForFunction(() => { try { return typeof fetchComissoesAllData === 'function' && !!LOJA; } catch (e) { return false; } }); await ck.waitForTimeout(1500);
  const le = () => ck.evaluate(async () => (await fetchComissoesAllData('NORTE'))['50'].funcs.map(f => f.nome).join());
  await le(); pede = []; const n1 = await le();
  check('Check-list: Escala que não mudou não é baixada de novo', n1 === 'ANA' && pede.join() === 'rev', { n1, pede });
  esc.ad = { 50: { funcs: [func('ANA'), func('BIA', { id: 2 })], brutos: Array(7).fill(0) } }; esc.rev++; pede = []; const n2 = await le();
  check('Check-list: outro aparelho mudou a Escala, aparece', n2 === 'ANA,BIA' && pede.join() === 'rev,CHEIA', { n2, pede });
  const g = await ck.evaluate(async () => { const x = await fetchComissoesAllData('NORTE'); x['50'].funcs[0].dias[1] = 'FOLGA'; await patchComissoesAllData('NORTE', x); const y = await fetchComissoesAllData('NORTE'); return y['50'].funcs[0].dias[1]; });
  check('Check-list: grava e relê o que gravou', g === 'FOLGA' && esc.ad['50'].funcs[0].dias[1] === 'FOLGA', g);
  await ck.exposeFunction('_outro', () => { esc.ad = JSON.parse(JSON.stringify(esc.ad)); esc.ad['50'].brutos[2] = 777; esc.rev++; });
  const c = await ck.evaluate(async () => { const x = await fetchComissoesAllData('NORTE'); x['50'].funcs[1].dias[3] = 'FALTA'; await _outro(); await patchComissoesAllData('NORTE', x); return x['50'].brutos[2]; });
  check('Check-list: repique que o Caixa gravou no meio não se perde', c === 777 && esc.ad['50'].brutos[2] === 777 && esc.ad['50'].funcs[1].dias[3] === 'FALTA', esc.ad);

  // ── 3) Mais e menos vendidos
  const it = (nome, q) => ({ nome, q, grupo: 'prato' });
  vend.rows = [{ data: '2026-12-20', itens: { a: it('BAIÃO <b>', 10), b: it('PICANHA', 9), c: it('PASTEL', 8), d: it('COCADA', 7), e: it('PUDIM', 6), f: it('CALDO', 2), z: it('ZERADO', 0), m: it('EMBALAGEM P', 500) } }, { data: '2026-12-21', itens: { a: it('BAIÃO <b>', 5), h: it('RABADA', 1) } }];
  const hist = () => ck.evaluate(async () => { await loadHistoricoComercial(); const e = document.getElementById('historico-comercial-container'); return { t: e.textContent.replace(/\s+/g, ' '), tag: !!e.querySelector('b') }; });
  const h = await hist(), [mais, menos] = h.t.split('Menos Vendidos');
  check('vendidos: soma os dias, do maior pro menor', /BAIÃO <b> ?15.*PICANHA ?9.*PASTEL ?8/.test(mais) && !h.tag, h);
  check('vendidos: os menos vendidos não repetem os mais, sem zerado nem embalagem', /RABADA ?1.*CALDO ?2/.test(menos || '') && !/PUDIM/.test(menos) && !/EMBALAGEM|ZERADO/.test(h.t), h);
  check('vendidos: diz quantos dias entraram e lê a loja certa', /2 dias dos últimos 7/.test(h.t) && /loja=eq\.NORTE[ +]SHOPPING/.test(vend.q || ''), { h, q: vend.q });
  vend.rows = []; const hv = await hist();
  check('vendidos: sem lançamento, diz onde lançar', /Nenhum dia com os Vendidos lançados/.test(hv.t), hv);

  // ── 4) Presença lê só as semanas que usa; sem gente nelas, lê tudo
  const pr = await cx.evaluate(async src => {
    (0, eval)(src); if (typeof _presEscala !== 'function') return null;
    const real = window.fetch, o = {}; let urls = [], sem = { s50: { funcs: [{ nome: 'ANA' }] }, s49: { funcs: [{ nome: 'BIA' }] } };
    window.fetch = async u => { u = decodeURIComponent(u); urls.push(u); return new Response(JSON.stringify([/select=all_data/.test(u) ? { all_data: { 40: { funcs: [{ nome: 'ANTIGA' }] } } } : sem]), { status: 200 }); };
    o.a = Object.keys((await _presEscala('NORTE', 50, {}))[0].all_data).join(); o.na = urls.length; urls = [];
    sem = { s50: { funcs: [{ nome: 'ANA' }] } }; o.b = Object.keys((await _presEscala('NORTE', 50, {}))[0].all_data).join(); o.nb = urls.length;
    window.fetch = real; return o;
  }, fs.readFileSync(process.env.ARQ_PRES || C.pub('gn-presenca.js'), 'utf8') + '\ntry{window._presEscala=_presEscala}catch(e){}');
  check('presença: lê só as semanas que usa', pr && pr.a === '49,50' && pr.na === 1, pr);
  check('presença: sem gente nas semanas anteriores, lê a linha inteira', pr && pr.b === '40' && pr.nb === 2, pr);

  // ── 5) Mestra
  const caixas = [{ loja: 'BANGU', data: '2026-12-21', status: 'FECHADO' }, { loja: 'CAXIAS', data: '2026-12-21', status: 'FECHADO' }, { loja: 'CAXIAS', data: '2026-12-21', status: 'ABERTO' }, { loja: 'PEDREIRA', data: '2026-12-22', status: 'FECHADO' }];
  const mt = await abre(arq('ARQ_MESTRA', 'gn-comissoes-mestra.html'), '2026-12-22T14:00:00', { id: 1, nome: 'T', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }, u =>
    /gn_usuarios_publico/.test(u) ? [{ id: 1, nome: 'T', cargo: 'mestre', loja: 'GERAL', ativo: true, permissoes: { master: true } }]
    : /gn_caixa_fechamento/.test(u) ? caixas.filter(x => u.includes(x.data))
    : /select=loja,data_operacao,manutencao/.test(u) ? [{ loja: 'Bangu', data_operacao: '2026-12-22', manutencao: [{ setor: 'Cozinha', tipo: 'Elétrica', descricao: 'tomada queimada', status: 'Pendente' }, { setor: 'Salão', tipo: 'Utensílio / Louça', descricao: 'prato', status: 'Pendente' }, { setor: 'Salão', tipo: 'Utensílio / Louça', descricao: 'copo', status: 'Pendente' }] }]
    : /gn_comissoes\?/.test(u) ? [] : []);
  await mt.waitForFunction(() => /conserto|Nenhuma pendência/.test(document.getElementById('content').textContent), null, { timeout: 15000 }).catch(() => {}); await mt.waitForTimeout(800);
  const m = await mt.evaluate(() => document.getElementById('content').textContent.replace(/\s+/g, ' '));
  check('Mestra: cobra o caixa de ontem, não o de hoje, e turno aberto não conta como fechado', /Caixa de 21\/12/.test(m) && /1\/\d+ cx/.test(m), m.slice(0, 900));
  check('Mestra: conserto e louça separados', /1 conserto · 2 de louça/.test(m), (m.match(/Manutenções.{0,120}/) || [])[0]);
  const fonte = fs.readFileSync(arq('ARQ_MESTRA', 'gn-comissoes-mestra.html'), 'utf8');
  check('Mestra: ranking sem "R$ R$"', !/R\$ \$\{fmtBRLShort/.test(fonte));
  const d = await mt.evaluate(async () => { const real = Date.now, i = (h, dia) => new Date(2026, 11, dia, h).getTime(); const o = {}; try { Date.now = () => i(2, 22); o.madrugada = _cxDiaM('BANGU'); Date.now = () => i(14, 26); window.GN_LOJAS_FECHADAS_BANCO = [{ data: '2026-12-25', loja_slug: '*' }]; o.natal = _cxDiaM('BANGU'); } finally { Date.now = real; } return o; }).catch(e => String(e));
  check('Mestra: de madrugada ainda é o dia anterior; loja fechada no Natal cobra 24/12', d.madrugada === '2026-12-20' && d.natal === '2026-12-24', d);
  const er = [cx, ck, mt].flatMap(p => p.erros); check('sem erro de JavaScript', !er.length, er);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte rodou até o fim', e); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
