// Gorjetas: dinheiro do pool que ficou guardado, a semana seguinte pergunta se vai para a equipe ou foi usado
// (pedido do dono, 02/01/2027). Cobra: quando pergunta e quando não, as duas respostas (com o que vai para o banco),
// o valor parcial, os limites, a mesclagem entre aparelhos, o registro de SIM/NÃO e caber nas telas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900)); };
const P = 'PRESENTE', F = 'FALTA';
const mk = (nome, i, dias) => ({ id: i, nome, tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'NOITE', horario: '16:00-00:00', dias: dias || Array(7).fill(P), turnos: Array(7).fill(null) });
const falta1 = [P, F, P, P, P, P, P], eq = d => [mk('ANA', 0), mk('BRUNO', 1, d), mk('CARLA', 2)];
const sem = (v, dist, mais) => ({ funcs: eq(falta1), brutos: Array(7).fill(v), dist, vDist: 0, saidas: [], saldoSaida: 0, _lastEdit: 1793213249950, ...mais });
const base = mais => ({ 41: sem(300, 'NÃO'), 42: sem(500, 'SIM'), ...mais });   // 42 é a atual (relógio em 29/10/2026)

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  async function abrir(op) {
    op = op || {}; const w = op.w || 390;
    const ctx = await browser.newContext({ viewport: { width: w, height: op.h || 780 }, hasTouch: w < 768, isMobile: w < 768, locale: 'pt-BR' });
    await CAMINHOS.fixarRelogio(ctx, '2026-10-29T12:00:00');
    const banco = { all: JSON.parse(JSON.stringify(op.all || base())), rev: 1 }, aud = [];
    await ctx.route('**/rest/v1/**', r => { const q = r.request(), u = q.url(), json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (op.semRede) return r.abort();
      if (/gn_comissoes_auditoria/.test(u) && q.method() === 'POST') { const b = JSON.parse(q.postData()); aud.push(...[].concat(b)); return json([]); }
      if (/gn_comissoes\?/.test(u) && q.method() === 'GET') return json([{ all_data: banco.all, rev: banco.rev }]);
      if (/gn_comissoes_gravar/.test(u)) { const b = JSON.parse(q.postData()), m = Object.values(b).find(v => v && typeof v === 'object' && !Array.isArray(v)) || {}; Object.assign(banco.all, m); banco.rev++; return json({ ok: true, rev: banco.rev }); }
      if (/gn_comissoes/.test(u) && q.method() === 'PATCH') { banco.all = JSON.parse(q.postData()).all_data; banco.rev++; return json([{ rev: banco.rev }]); }
      return json(/rpc/.test(u) ? { ok: true, rev: 2 } : []); });
    const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.addInitScript(({ all, op, loja }) => {
      if (!localStorage.getItem('pronto')) {
        localStorage.setItem('pronto', '1');
        localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo: 'gerente', loja, permissoes: op.abas ? { comissoes: true, comissoes_abas: op.abas } : { master: true, comissoes: true }, ts: Date.now() }));
        localStorage.setItem('gn_' + loja + '_usuario', '"Teste"'); localStorage.setItem('gn_' + loja + '_allData', JSON.stringify(all)); localStorage.setItem('gn_aviso_guia_v1', '1');
        ['gn_gj_menu', 'gn_gj_pc', 'gn_gj_folha'].forEach(k => op.antigo ? localStorage.setItem(k, 'antigo') : localStorage.removeItem(k));
      }
      localStorage.setItem('gn_gj_pergunta', op.desligada ? 'antigo' : 'novo');
      if (op.tema) localStorage.setItem('gn_tema', op.tema);
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gate-presenca{display:none!important}'; document.head.appendChild(s); });
    }, { all: banco.all, op, loja: op.loja || 'RANCHO' });
    await page.goto('file://' + COM);
    await page.waitForFunction(l => { try { return LOJA === l && !!state.allData['42'] && document.getElementById('app').style.display !== 'none'; } catch (e) { return false; } }, op.loja || 'RANCHO', { timeout: 25000 });
    await page.waitForTimeout(op.semRede ? 1200 : 500);
    return { ctx, page, erros, banco, aud };
  }
  const ver = page => page.evaluate(() => { const j = document.getElementById('gj-perg-j'), f = document.getElementById('gj-perg'), c = i => { const k = calcSemana(getWD(i), getSaldoAntes(i)); return Math.round(k.funcCalc.reduce((s, x) => s + x.liquido, 0) * 100); };
    return { aberta: !!j && j.classList.contains('on'), txt: j ? j.innerText : '', faixa: f ? f.innerText.replace(/\s+/g, ' ') : '', liq: c(42), ant: Math.round(getSaldoAntes(42) * 100), saidas: getWD(41).saidas, resp: getWD(42).saldoResp || null }; });
  const clicar = (page, a) => page.click('[data-gjp="' + a + '"]:visible');
  const env = page => page.waitForFunction(() => !syncPendente && !_syncRodando, null, { timeout: 15000 });
  const casos = [
    async () => {   // vai para a equipe
      const { ctx, page, erros, banco, aud } = await abrir(), a = await ver(page);
      check('abre sozinha na semana que recebe o dinheiro, com o valor', a.aberta && a.ant > 0 && a.txt.includes('guardados') && a.txt.includes('S43') && a.txt.includes('S44'), a);
      check('nenhuma das respostas vem destacada', await page.evaluate(() => !document.activeElement.closest('button')));
      const nums = a.txt.match(/Líquido da equipe até agora: R\$\s*([\d.,]+)/g) || [];
      check('mostra o líquido com e sem o dinheiro', nums.length === 2 && nums[0].replace(/\D/g, '') === String(a.liq) && +nums[1].replace(/\D/g, '') === a.liq - a.ant, [nums, a.liq, a.ant]);
      await clicar(page, 'fechar'); let b = await ver(page);
      check('"Agora não" fecha, nada muda e a faixa fica', !b.aberta && b.faixa.includes('Responder') && b.liq === a.liq && !b.resp && !b.saidas.length, b);
      await page.evaluate(() => { setTab('funcs'); }); b = await ver(page);
      check('não abre de novo sozinha ao trocar de aba', !b.aberta && !!b.faixa, b);
      await clicar(page, 'abrir'); await clicar(page, 'guardar'); b = await ver(page);
      check('continua guardado: abre o Pool e não grava nada', await page.evaluate(() => state.tab === 'pool') && !b.aberta && !b.resp && b.liq === a.liq && /Responder/.test(b.faixa), b);
      await page.evaluate(() => setTab('funcs'));
      await clicar(page, 'abrir'); await clicar(page, 'equipe'); await env(page); b = await ver(page);
      check('vai para a equipe: a conta é a mesma e a faixa some', b.liq === a.liq && b.resp && b.resp.r === 'equipe' && b.resp.por === 'Teste' && !b.faixa, b);
      check('a resposta chegou ao banco e à auditoria', banco.all[42].saldoResp && banco.all[42].saldoResp.valor * 100 - a.ant < 1 && aud.some(x => x.acao === 'SALDO_PARA_EQUIPE'), [banco.all[42].saldoResp, aud]);
      check('no banco, a equipe e os valores da semana são os mesmos', banco.all[42].funcs.filter(f => f.nome).length === 3 && banco.all[42].brutos.join() === Array(7).fill(500).join());
      await page.evaluate(() => { setTab('pool'); }); b = await ver(page);
      check('no Pool fica a resposta, com Mudar', /vai para a equipe/.test(b.faixa) && /Mudar/.test(b.faixa), b.faixa);
      await page.reload(); await page.waitForTimeout(1500); b = await ver(page);
      check('ao abrir o app de novo, não pergunta mais', !b.aberta && !/Responder/.test(b.faixa) && !!b.resp, b);
      check('sem erro na página', !erros.length, erros); await ctx.close();
    },
    async () => {   // foi usado inteiro, com os limites
      const { ctx, page, erros, banco, aud } = await abrir(), a = await ver(page);
      await clicar(page, 'usar');
      check('o valor já vem preenchido', (await page.inputValue('#gj-perg-v')).replace(/\D/g, '') === String(a.ant));
      await clicar(page, 'gravar'); let t = (await ver(page)).txt;
      check('sem dizer em quê, não grava', /em que o dinheiro/i.test(t), t);
      await page.fill('#gj-perg-m', 'Restituição'); await page.fill('#gj-perg-v', '99999,00'); await clicar(page, 'gravar'); t = (await ver(page)).txt;
      check('mais do que ficou guardado, não grava', /máximo/.test(t) && (await ver(page)).aberta && !(await ver(page)).saidas.length, t);
      await page.fill('#gj-perg-v', ''); await clicar(page, 'gravar'); check('valor vazio não grava', /Digite quanto/.test((await ver(page)).txt));
      await page.fill('#gj-perg-v', (a.ant / 100).toFixed(2).replace('.', ',')); await clicar(page, 'gravar'); await env(page); const b = await ver(page);
      check('a saída entra na semana em que ficou guardado', b.saidas.length === 1 && b.saidas[0].motivo === 'Restituição' && Math.round(b.saidas[0].valor * 100) === a.ant, b.saidas);
      check('o dinheiro sai da comissão da semana', b.ant === 0 && Math.abs(b.liq - (a.liq - a.ant)) <= 1 && !b.faixa && !b.aberta, [a.liq, a.ant, b]);
      check('chegou ao banco e à auditoria', Math.round(banco.all[41].saldoSaida * 100) === a.ant && aud.some(x => x.acao === 'CONFIRMAR_SAIDA'), [banco.all[41].saldoSaida, aud]);
      const s = await page.evaluate(() => { setTab('saldo'); return document.getElementById('content').innerText; });
      check('aparece no Saldo Pool como as outras', s.includes('Restituição'), s);
      check('sem erro na página', !erros.length, erros); await ctx.close();
    },
    async () => {   // parcial
      const { ctx, page, banco } = await abrir(), a = await ver(page);
      await clicar(page, 'usar'); await page.fill('#gj-perg-v', '100,00'); await page.fill('#gj-perg-m', 'Troco errado');
      check('avisa que o resto vai para a equipe', /Os outros R\$.*vão para a equipe/.test((await ver(page)).txt));
      await clicar(page, 'gravar'); await env(page); const b = await ver(page);
      check('parte usada: só ela sai, e não pergunta de novo pelo resto', b.ant === a.ant - 10000 && Math.abs(b.liq - (a.liq - 10000)) <= 1 && !b.faixa && b.resp.r === 'usado', b);
      check('as duas semanas foram para o banco', banco.all[41].saldoSaida === 100 && !!banco.all[42].saldoResp);
      // A semana anterior foi corrigida e o saldo cresceu: pergunta outra vez.
      const c = await page.evaluate(() => { const w = getWD(41); setWD(41, { ...w, brutos: Array(7).fill(600) }); render(); return document.getElementById('gj-perg').innerText; });
      check('saldo cresceu depois da resposta: volta a perguntar', /Responder/.test(c), c); await ctx.close();
    },
    async () => {   // quando não pergunta
      for (const [n, op] of [['sem dinheiro guardado', { all: base({ 41: sem(300, 'SIM') }) }], ['Distribuir NÃO', { all: base({ 42: sem(500, 'NÃO') }) }], ['com valor a distribuir digitado', { all: base({ 42: sem(500, 'SIM', { vDist: 50 }) }) }],
        ['já lançou a saída', { all: base({ 41: sem(300, 'NÃO', { saldoSaida: 264.29, saidas: [{ valor: 264.29, motivo: 'x' }] }) }) , solto: 1 }], ['quem não tem a aba Pool', { abas: ['semana', 'funcs'] }], ['Maglia', { loja: 'MAGLIA' }], ['sobra pequena, menos de R$ 50', { all: base({ 41: sem(40, 'NÃO') }) }], ['desligada', { desligada: 1 }], ['sem internet', { semRede: 1 }]]) {
        if (op.solto) { const t = await abrir(); const v = (await ver(t.page)).ant / 100; await t.ctx.close(); op.all[41].saldoSaida = v; op.all[41].saidas[0].valor = v; }
        const { ctx, page, erros } = await abrir(op), b = await ver(page);
        check('não pergunta: ' + n, !b.aberta && !b.faixa && !erros.length, [b, erros]); await ctx.close();
      }
    },
    async () => {   // semana fechada, antiga e dinheiro que já saiu depois
      const { ctx, page } = await abrir({ all: { 39: sem(300, 'NÃO'), 40: sem(300, 'SIM'), 41: sem(300, 'SIM'), 42: sem(500, 'SIM') } });
      const r = await page.evaluate(() => { const o = {}; [40, 41, 42].forEach(i => { state.semIdx = i; render(); o[i] = !!document.getElementById('gj-perg'); }); return o; });
      check('semana já paga há mais tempo não pergunta', !r[40] && !r[41] && !r[42], r);
      const s = await page.evaluate(() => { state.allData[40] = { ...getWD(40), dist: 'NÃO' }; state.semIdx = 41; render(); const a = document.getElementById('gj-perg'); return { t: a && a.innerText, cabe: gnGorjetaPergunta.cabe(40, getSaldoAntes(41)), demais: gnGorjetaPergunta.cabe(40, getSaldoAntes(41) + 1) }; });
      check('a última fechada pergunta, e o limite é o que ficou guardado', /Responder/.test(s.t || '') && s.cabe && !s.demais, s); await ctx.close();
    },
    async () => {   // dois aparelhos e registro do SIM/NÃO
      const { ctx, page, aud, banco } = await abrir();
      const m = await page.evaluate(() => { const l = { ...getWD(42), _lastEdit: 2 }, r = { ...getWD(42), _lastEdit: 1, saldoResp: { r: 'equipe', valor: 9 } }; return [mergeWD(l, r, 42), mergeWD(r, l, 42)].map(x => (x.saldoResp || {}).valor); });
      check('a resposta dada num aparelho não some na mescla do outro', m[0] === 9 && m[1] === 9, m);
      await clicar(page, 'fechar'); await page.evaluate(() => { setTab('pool'); updDist('NÃO'); }); await env(page);
      const a = aud.filter(x => x.acao === 'ALTERAR_DISTRIBUIR');
      check('mudar para NÃO fica registrado, com quem mudou', a.length === 1 && a[0].usuario === 'Teste' && /NÃO/.test(JSON.stringify(a[0].detalhes)) && banco.all[42].dist === 'NÃO', a);
      check('com NÃO a faixa some na hora', !(await ver(page)).faixa);
      await page.evaluate(() => updDist('NÃO')); check('tocar no que já está marcado não registra de novo', aud.filter(x => x.acao === 'ALTERAR_DISTRIBUIR').length === 1);
      await page.evaluate(() => updDist('SIM')); check('voltou para SIM: a faixa volta', /Responder/.test((await ver(page)).faixa)); await ctx.close();
    },
    async () => {   // voltar do celular, digitando, telas
      let t = await abrir(); await t.page.waitForTimeout(300); await t.page.goBack().catch(() => {}); await t.page.waitForTimeout(400);
      let b = await ver(t.page).catch(() => null); check('o voltar do celular fecha a pergunta e o app continua', b && !b.aberta && !!b.faixa, b); await t.ctx.close();
      for (const [w, h, antigo, tema] of [[320, 568], [360, 740, 0, 'escuro'], [1024, 700, 1], [1366, 700], [1366, 700, 0, 'claro']]) {
        t = await abrir({ w, h, antigo, tema });
        const med = () => t.page.evaluate(() => { const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
          const fundo = e => { while (e) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)$|transparent/.test(c)) return c; e = e.parentElement; } return 'rgb(255,255,255)'; }, ruim = [];
          document.querySelectorAll('#gj-perg *,#gj-perg-j.on .cx *').forEach(e => { if (!e.textContent.trim() && e.tagName !== 'INPUT' || !e.offsetWidth) return; const a = lum(getComputedStyle(e).color), f = lum(fundo(e)), c = (Math.max(a, f) + .05) / (Math.min(a, f) + .05), R = e.getBoundingClientRect(); if (c < 4.5 || parseFloat(getComputedStyle(e).fontSize) < 12 || R.right > innerWidth + .5 || R.left < 0) ruim.push([e.textContent.slice(0, 30), c.toFixed(1), R.right]); });
          const cx = document.querySelector('#gj-perg-j.on .cx'); return { ruim, cabe: !cx || cx.getBoundingClientRect().bottom <= innerHeight, larg: document.documentElement.scrollWidth <= innerWidth }; });
        const a = await med(); if (process.env.GN_FOTOS) await t.page.screenshot({ path: process.env.GN_FOTOS + '/perg_' + w + (tema || '') + '.png' });
        await clicar(t.page, 'usar'); const u = await med(); if (process.env.GN_FOTOS) await t.page.screenshot({ path: process.env.GN_FOTOS + '/perg_' + w + (tema || '') + '_u.png' });
        await clicar(t.page, 'voltar'); await clicar(t.page, 'fechar'); const f = await med(); if (process.env.GN_FOTOS) await t.page.screenshot({ path: process.env.GN_FOTOS + '/perg_' + w + (tema || '') + '_f.png' });
        check(w + 'px' + (antigo ? ' antigo' : '') + (tema ? ' ' + tema : '') + ': legível e inteira nas três telas', [a, u, f].every(x => !x.ruim.length && x.cabe && x.larg) && !t.erros.length, [a, u, f, t.erros]); await t.ctx.close();
      }
    }];
  await Promise.all([0, 1].map(async n => { for (let i = n; i < casos.length; i += 2) { try { await casos[i](); } catch (e) { check('caso ' + i + ' rodou até o fim', false, String(e.message).slice(0, 500)); } } }));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
