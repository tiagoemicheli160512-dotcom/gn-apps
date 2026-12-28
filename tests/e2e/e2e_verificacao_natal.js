// Três correções da verificação de 25/12/2026 (pedido do dono: "Pode fazer as três"):
//  1. pessoa cujo nome mudou de uma semana pra outra saía DUAS vezes na Página Inicial (Bangu, a subgerente);
//     valores em Lojas › Notas sem ponto de milhar ("R$ 153221,35");
//  2. a abertura baixava a mesma linha 6 a 8 vezes (gnFetchJunto);
//  3. horário da Escala semanal com letra de 7px e botões de 20px no Caixa, "Reabrir" colado no "Reimprimir".
const C = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 500)); };
const LIB = fs.readFileSync(C.fix('supabase.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const abre = async (arq, fn, w) => {
    const ctx = await b.newContext({ viewport: { width: w || 360, height: 800 }, isMobile: true, hasTouch: true });
    await C.fixarRelogio(ctx, '2026-12-22T14:00:00');
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }));
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const p = await ctx.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(String(e)));
    await p.goto('file://' + arq); await p.waitForFunction(f => { try { return eval('typeof ' + f) === 'function'; } catch (e) { return false; } }, fn, { timeout: 25000 });
    return p;
  };
  // ── 1. nome repetido
  const h = await abre(process.env.ARQ_HOME || C.pub('gn-home.html'), '_escalaHomeFuncsAtual');
  const nomes = await h.evaluate(() => {
    const P = (nome, ant) => ({ id: 1, nome, setor: 'Salão', dias: Array(7).fill('PRESENTE'), ...(ant ? { _nomesAnteriores: ant } : {}) });
    const all = { 49: { funcs: [P('ACAROLINA TESTE ', ['A.CAROLINA TESTE']), P('KELVEN X', ['Kelven X- garçom']), P('NOVO CADASTRADO LÁ'), P('MARIA NOVA', ['MARIA VELHA'])] },
      50: { funcs: [P('A.CAROLINA TESTE '), P('Kelven X- garçom'), P('JOANA')] } };
    return { home: _escalaHomeFuncsAtual(all, 50).map(f => f.nome.trim()), pres: typeof _gnEscFuncsAtual === 'function' ? _gnEscFuncsAtual(all, 50).map(f => f.nome.trim()) : null };
  });
  for (const k of ['home', 'pres']) {
    const n = nomes[k] || [];
    check(k + ': quem voltou ao nome antigo aparece uma vez só', n.filter(x => /CAROLINA/.test(x)).length === 1 && n.filter(x => /kelven/i.test(x)).length === 1, n);
    check(k + ': quem falta de verdade continua sendo trazido', n.includes('NOVO CADASTRADO LÁ') && n.includes('MARIA NOVA') && n.includes('JOANA') && n.length === 5, n);
  }
  // ── 2. leitura junta
  const j = await h.evaluate(async () => {
    const out = {}, real = window.fetch; let n = 0, st = 200, demora = 120;
    window.fetch = async () => { const eu = ++n, s = st; await new Promise(z => setTimeout(z, demora)); if (s === 'cai') throw new TypeError('sem rede'); return new Response(JSON.stringify([{ v: eu }]), { status: s, headers: { 'content-type': 'application/json' } }); };
    const J = (u, H) => gnFetchJson(u, H || { apikey: 'a' }, 't', 'FALHOU', { gnJunto: true });
    let r = await Promise.all([J('x'), J('x'), J('x'), J('y'), J('x', { apikey: 'b' })]); out.iguais = n; out.valores = r.map(x => x[0].v);
    r[0][0].v = 99; out.isolado = r[1][0].v;
    n = 0; r = await J('x'); await J('x'); out.depois = n;
    n = 0; await Promise.all([gnFetchJson('x', {}, 't', null), gnFetchJson('x', {}, 't', null)]); out.semPedir = n;
    n = 0; st = 500; out.erro = await Promise.all([J('x'), J('x')]); st = 'cai'; out.caiu = await Promise.all([J('z'), J('z')]); st = 200; out.volta = (await J('z'))[0].v > 0;
    n = 0; demora = 300; const t = Date.now; const a = J('w'); Date.now = () => t() + 6000; const c = J('w'); await Promise.all([a, c]); Date.now = t; out.velho = n;
    window.fetch = real; return out;
  });
  check('pedidos iguais no mesmo instante: um download; endereço ou chave diferente, separado', j.iguais === 3 && j.valores[0] === j.valores[2] && j.valores[3] !== j.valores[0], j);
  check('cada cartão recebe a própria cópia', j.isolado !== 99, j);
  check('terminou, o próximo lê o banco de novo (não é cache)', j.depois === 2, j);
  check('leitura comum, sem pedir, continua uma por uma', j.semPedir === 2, j);
  check('erro do banco e internet caída: todos caem no plano B, e a próxima tentativa vai', j.erro.every(x => x === 'FALHOU') && j.caiu.every(x => x === 'FALHOU') && j.volta, j);
  check('leitura presa há mais de 5 s não segura a nova', j.velho === 2, j);
  check('Página Inicial sem erro de JavaScript', h.erros.length === 0, h.erros);
  // ── 1b. valores
  const l = fs.readFileSync(process.env.ARQ_LOJAS || C.pub('gn-lojas.html'), 'utf8');
  check('Lojas: nenhum valor em R$ sem o ponto de milhar', !/R\$ [^\n]*toFixed\(2\)\.replace\('\.', ?','\)/.test(l) && /toLocaleString\('pt-BR', _RS2\)/.test(l));
  check('…e o formato sai certo', await h.evaluate(() => (153221.35).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) === '153.221,35');
  // ── 3a. escala
  const k = await abre(process.env.ARQ_CHK || C.pub('gn-checklist.html'), 'renderEscala');
  const letras = fs.readFileSync(process.env.ARQ_CHK || C.pub('gn-checklist.html'), 'utf8').match(/font-size:7px/g) || [];
  check('Check-list: nenhuma letra de 7px (Escala semanal, mensal e Gestão)', letras.length === 0, letras);
  await k.evaluate(() => { const d = document.createElement('div'); d.id = 'prova'; d.style.cssText = 'width:36px;text-align:center'; d.innerHTML = '<div class="esc-hora" style="font-size:11px;white-space:nowrap;display:inline-block">23:00<br>08:00</div>'; document.body.appendChild(d); });
  const larg = await k.evaluate(() => document.querySelector('#prova .esc-hora').getBoundingClientRect().width);
  check('horário maior ainda cabe na coluna do dia (36px)', larg <= 36, larg);
  // ── 3b. caixa
  for (const w of [320, 360, 412]) {
    const c = await abre(process.env.ARQ_CAIXA || C.pub('gn-caixa.html'), 'mostrarHome', w);
    const m = await c.evaluate(async () => {
      const css = { reabrir: 0 }; const html = String(_homeOutraData) + String(mostrarHome) + String(_carregarHistoricoMes);
      css.classe = (html.match(/hist-bt hist-bt-reabrir/g) || []).length;
      const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;padding:24px';
      d.innerHTML = '<div class="hist-item" style="display:flex"><div style="flex:1">24/12</div><span class="hist-sts hs-ok">FECHADO</span><div class="hist-bts"><button class="hist-bt">↑ Relançar</button><button class="hist-bt">🖨️ Reimprimir</button><button class="hist-bt hist-bt-reabrir">↩ Reabrir</button></div></div>';
      document.body.appendChild(d); const r = [...d.querySelectorAll('button')].map(b => b.getBoundingClientRect());
      const [, i, a] = r; css.alt = Math.min(...r.map(x => x.height)); css.linha = a.top === i.top; css.dist = a.top >= i.bottom ? a.top - i.bottom : a.left - i.right; css.fora = Math.max(...r.map(x => x.right)) > innerWidth; return css;
    });
    check(w + ' px: botões do Caixa com 40px ou mais, Reabrir separado na mesma linha e tudo dentro da tela', m.alt >= 40 && m.dist >= 8 && !m.fora && m.classe === 3 && m.linha, m);
    await c.context().close();
  }
  await b.close(); console.log(`\n${ok} ok, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte rodou até o fim', e); console.log(`\n${ok} ok, ${falhou + 1} falhou`); process.exit(1); });
