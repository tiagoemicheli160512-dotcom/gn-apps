// RH — a informação abre POR CIMA, com voltar (public/gn-rh-folha.js).
// Pedido do Tiago (25/12/2026): os botões que abrem informação "igual fizemos no da home das lojas
// em números (…) em todos do app". Cobra, no celular:
//  - loja em Operações, setor em RH/BH, despesas da loja, pessoa e Arquivo do Dossiê, boletos
//    vencidos e Guia: abrem por cima, com título certo e o conteúdo inteiro (o mesmo do computador);
//  - ‹ › vão para o vizinho; ✕, toque fora, Esc e o voltar do celular fecham, e a lista está igual,
//    fechada, no mesmo ponto;
//  - tela redesenhada com a folha aberta não fecha, não duplica e não perde a rolagem;
//  - data digitada no Dossiê é gravada antes de a folha fechar;
//  - conferência, foto e período do relatório: o voltar do celular fecha a janela, não o RH;
//  - computador e gn_rh_folha = 'antigo': tudo no lugar, como antes.
// Lojas reais, pessoas e valores inventados.
const C = require('../_env');
const path = require('path');
const { chromium } = require('playwright');
const RH = process.env.ARQ_RH || C.pub('gn-rh.html');
const FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const P = 'PRESENTE', IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const NOMES = Array.from({ length: 30 }, (_, i) => 'Pessoa ' + String(i + 1).padStart(2, '0'));
const func = (n, i) => ({ nome: n, setor: i < 14 ? 'Salão' : i < 24 ? 'Cozinha' : "Copa d'água", tipo: 'CLT', horario: '15:00-22:00', dias: [i === 0 ? 'ATESTADO' : P, P, P, P, P, 'FOLGA', 'FOLGA'], inicio_contrato: '2025-01-10' });
const ESCALA = { BANGU: { 50: { brutos: [1, 0, 0, 0, 0, 0, 0], funcs: NOMES.map(func) } }, CAXIAS: { 50: { brutos: [1, 0, 0, 0, 0, 0, 0], funcs: [func('Carla', 0)] } } };
const NOTAS = Array.from({ length: 60 }, (_, i) => ({ fornecedor: 'Fornecedor ' + (i + 1), nf: String(1000 + i), dataNF: '2026-10-01', vencimentos: ['2026-11-' + String(1 + i % 28).padStart(2, '0')], qtd: 1, custoUnit: 10 }));
const LOJAS_BD = { BANGU: { entradasAll: { 'BANGU|2026-10-05': [...NOTAS, { fornecedor: 'A vencer', nf: '7', dataNF: '2026-12-20', vencimentos: ['2026-12-30'], qtd: 1, custoUnit: 5 }] } } };
const FECH = ['BANGU', 'CAXIAS', 'GUARULHOS'].map((loja, k) => ({ id: 'f' + k, loja, data: '2026-12-22', turno: 'NOITE', gn_caixa_despesa: Array.from({ length: 18 }, (_, i) => ({ categoria: 'transporte', nome: loja + ' saída ' + (i + 1), valor: 100 - i - k, foto: IMG, justificativa: '', paga_dinheiro: true })) }));

const CASOS = [
  { nome: 'Operações', carregar: 'carregarOperacoes', render: 'renderOperacoes', tab: 'operacoes', alvo: '[data-rf="op"][data-k="BANGU"] > summary', tit: 'Bangu', sub: /^Na semana$/, corpo: /30\s*Func\. Ativos.*Ranking de atestados.*Pessoa 01/i, setas: 'off,on,on', no: '[data-rf="op"][open]' },
  { nome: 'Setor', carregar: 'carregarRH', render: 'renderRH', tab: 'rh', alvo: '[data-rf="setor"][data-k="BANGU|Cozinha"] > .rf-cab', tit: 'Cozinha', sub: /^Bangu · 10 pessoas$/, corpo: /^Pessoa 15.*Pessoa 24$/, prox: "Copa d'água", setas: 'on,on,on', no: '[data-rf="setor"] > .rf-det' },
  { nome: 'Despesas', carregar: 'carregarDespesas', render: 'renderDespesas', tab: 'despesas', alvo: '[data-rf="desp"][data-k="CAXIAS"] > .rf-botao', tit: 'Caxias', sub: /^R\$ 1\.629,00$/, corpo: /18 lançamentos.*CAXIAS saída 1 .*CAXIAS saída 18/, prox: 'Guarulhos', setas: 'on,on,on', no: '[data-rf="desp"] > .rf-det' },
  { nome: 'Dossiê', carregar: 'carregarDossie', render: 'renderDossie', tab: 'dossie', alvo: '[data-rf="doss"][data-k="Pessoa 20"] > .doss-hdr', tit: 'Pessoa 20', sub: /Cozinha/, corpo: /Faltas.*Início contrato.*Banco de Horas.*Avaliações/i, prox: 'Pessoa 21', setas: 'on,on,on', no: '[data-rf="doss"] > .rf-det' },
  { nome: 'Arquivo', carregar: 'carregarDossie', render: 'renderDossie', tab: 'dossie', antes: "S.dossArquivados=[{nome:'Saiu Um',setor:'Salão',arquivado_em:'2026-10-02'},{nome:'Saiu Dois',setor:'Bar',arquivado_em:'2026-11-02'}]", alvo: '[data-rf="arq"] > .rf-cab', tit: 'Funcionários encerrados', sub: /^2 pessoas$/, corpo: /^Saiu Dois.*Saiu Um/, setas: 'x,x,on', no: '[data-rf="arq"] > .rf-det' },
  { nome: 'Boletos vencidos', carregar: 'carregarVencimentos', render: 'renderVencimentos', tab: 'vencimentos', alvo: '#venc-passados button', tit: 'Já venceram', sub: /mais novo/, corpo: /JÁ VENCERAM · 50 de 60.*Fornecedor.*Ver mais 50$/i, setas: 'x,x,on', no: '[data-rf="venc"] > .rf-det' },
  { nome: 'Guia', carregar: null, render: 'renderGuia', tab: 'guia', alvo: '[data-rf="guia"]:nth-of-type(2) > summary', tit: null, sub: /^Guia do app$/, corpo: /.{80}/, setas: 'on,on,on', no: '[data-rf="guia"][open]' },
];

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const abrir = async o => {
    const ctx = await b.newContext({ viewport: { width: o.w, height: o.h }, isMobile: !!o.toque, hasTouch: !!o.toque, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-12-23T15:00:00-03:00');
    await ctx.addInitScript(a => { try { localStorage.setItem('gn_rh_folha', a ? 'antigo' : 'sim'); } catch (e) {} }, !!o.antigo);
    const gravou = [];
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), t = (u.match(/v1\/(\w+)/) || [])[1], um = /pgrst\.object/.test(q.headers().accept || '');
      const j = l => r.fulfill({ status: 200, contentType: um ? 'application/vnd.pgrst.object+json' : 'application/json', body: JSON.stringify(um ? l[0] || null : l) });
      if (q.method() !== 'GET') { gravou.push([q.method(), t, q.postData() || '']); return j([{ loja: 'BANGU', rev: 2 }]); }
      if (t === 'gn_caixa_fechamento') return j(/gn_caixa_despesa/.test(u) ? FECH : []);
      const base = t === 'gn_comissoes' ? ESCALA : t === 'gn_lojas' ? LOJAS_BD : null; if (!base) return j([]);
      const sel = (u.match(/[?&]select=([^&]*)/) || [])[1] || '*', eq = (u.match(/loja=eq\.([^&]*)/) || [])[1];
      return j(Object.entries(base).filter(([k]) => !eq || k === eq).map(([loja, all]) => { const x = { loja, rev: 1 }; if (sel === '*') x.all_data = all;
        sel.split(',').forEach(c => { if (c === 'all_data') x.all_data = all; const m = c.match(/^(\w+):all_data->(.+)$/); if (m) x[m[1]] = m[2].split('->').reduce((v, k) => v == null || /^\d+$/.test(k) ? null : v[k.replace(/"/g, '')], all) ?? null; }); return x; }));
    });
    const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    // Uma página antes: se o voltar sair do RH, o teste cai nela e percebe.
    await p.goto('about:blank'); await p.goto('file://' + RH);
    await p.waitForFunction(() => { try { return typeof carregarFinanceiro === 'function' && S && LOJAS.length > 5; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.evaluate(() => { document.getElementById('login').style.display = 'none'; document.getElementById('app').classList.remove('hidden'); S.opMode = 'sem'; S.dossPeriodo = 'historico'; S.rhLoja = S.dossLoja = LOJAS.find(l => l.comKey === 'BANGU'); });
    const tela = async c => { await p.evaluate(async c => { S.tab = c.tab; if (c.carregar) await (0, eval)(c.carregar)(); if (c.antes) (0, eval)(c.antes); (0, eval)(c.render)(); }, { ...c, sub: 0, corpo: 0 }); };
    const est = () => p.evaluate(() => {
      const f = document.getElementById('rh-folha'), on = !!f && f.classList.contains('on'), g = on && f.querySelector('.gav'), fl = on && f.querySelector('.fl').getBoundingClientRect(), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
      const topo = on && document.elementFromPoint(innerWidth / 2, fl.top + 30);
      return { on, tit: on ? t(f.querySelector('.tit b')) : '', sub: on ? t(f.querySelector('.tit small')) : '', corpo: on ? t(g) : '', filhos: on ? g.children.length : 0, top: on ? g.scrollTop : 0, lugares: document.querySelectorAll('.rf-lugar').length,
        cabe: !on || (fl.left >= -1 && fl.right <= innerWidth + 1 && fl.top >= 0 && fl.bottom <= innerHeight + 1 && g.scrollWidth <= g.clientWidth + 1), frente: !!(topo && f.contains(topo)),
        setas: on ? [...f.querySelectorAll('.cab button')].map(x => getComputedStyle(x).visibility === 'hidden' || getComputedStyle(x).display === 'none' ? 'x' : x.disabled ? 'off' : 'on').join() : '',
        lista: [...document.querySelectorAll('#content [data-rf]')].map(x => x.dataset.rf + x.dataset.k).join(), y: document.getElementById('content').scrollTop };
    });
    const fechou = () => p.waitForFunction(() => { const f = document.getElementById('rh-folha'); return !f || !f.classList.contains('on'); }, null, { timeout: 3000 }).then(() => true, () => false);
    const noLugar = c => p.locator('#content ' + c.no).count();
    const mostra = c => p.locator('#content ' + c.alvo).evaluate(x => x.scrollIntoView({ block: 'center' }));
    return { ctx, p, erros, gravou, tela, est, fechou, noLugar, mostra };
  };
  const voltar = p => p.goBack().catch(() => {});

  for (const t of [{ n: '390', w: 390, h: 844, toque: true }, { n: '320', w: 320, h: 600, toque: true }]) {
    const { ctx, p, erros, gravou, tela, est, fechou, noLugar, mostra } = await abrir(t);
    for (const c of CASOS) {
      const T = t.n + ' ' + c.nome + ': ';
      await tela(c); await mostra(c);
      const titGuia = c.tit || await p.locator('#content ' + c.alvo).evaluate(x => x.textContent.trim().replace(/^\S+\s/, ''));
      const e0 = await est();
      await p.locator('#content ' + c.alvo).tap(); await p.waitForTimeout(80);
      let e = await est();
      check(T + 'abre por cima, na tela e na frente, e no lugar fica fechado', e.on && e.cabe && e.frente && e.filhos === 1 && e.lugares === 1 && !await noLugar(c), e);
      check(T + 'título, linha de baixo e conteúdo certos', e.tit === titGuia && c.sub.test(e.sub) && c.corpo.test(e.corpo), [e.tit, e.sub, e.corpo.slice(0, 300)]);
      check(T + 'setas', e.setas === c.setas, e.setas);
      if (FOTOS) await p.screenshot({ path: path.join(FOTOS, 'RH-' + t.n + '-' + c.nome.replace(/\W/g, '') + '.png') });
      const y = await p.evaluate(r => { const g = document.querySelector('#rh-folha .gav'); g.scrollTop = 30; const a = g.scrollTop; (0, eval)(r)(); (0, eval)(r)(); return [a, document.querySelector('#rh-folha .gav').scrollTop]; }, c.render);
      e = await est();
      check(T + 'tela redesenhada: a folha fica igual', e.on && e.filhos === 1 && e.lugares === 1 && y[0] === y[1] && c.corpo.test(e.corpo), [y, e]);
      if (c.prox) { await p.locator('#rh-folha [aria-label="Próximo"]').tap(); e = await est(); check(T + '› vai para ' + c.prox, e.tit === c.prox && e.filhos === 1 && e.lugares === 1 && e.top === 0, e);
        await p.locator('#rh-folha [aria-label="Anterior"]').tap(); check(T + '‹ volta', (await est()).tit === titGuia); }
      await voltar(p); const f = await fechou(); await p.waitForTimeout(120); e = await est();
      check(T + 'voltar do celular fecha: lista igual, fechada, no mesmo ponto', f && /gn-rh/.test(p.url()) && !e.lugares && !await noLugar(c) && e.lista === e0.lista && Math.abs(e.y - e0.y) <= 2, [e0.y, e.y, e.lugares, await noLugar(c)]);
    }
    // Outros jeitos de fechar
    const D = CASOS[3]; await tela(D); await mostra(D); const alvo = p.locator('#content ' + D.alvo);
    for (const [n, faz] of [['✕', () => p.locator('#rh-folha [aria-label="Fechar"]').tap()], ['toque fora', () => p.touchscreen.tap(30, 15)], ['Esc', () => p.keyboard.press('Escape')]]) {
      await alvo.tap(); await faz(); check(t.n + ' ' + n + ' fecha', await fechou()); await p.waitForTimeout(150);
    }
    // Data digitada e folha fechada na hora: grava
    await alvo.tap(); gravou.length = 0;
    await p.evaluate(() => { const i = document.querySelector('#rh-folha input[type=date]'); i.focus(); window.__blur = 0; i.addEventListener('blur', () => { window.__blur++; }); });
    await voltar(p); await fechou(); check(t.n + ' data em edição no Dossiê: o campo é encerrado antes de sair', await p.evaluate(() => window.__blur) === 1);
    await alvo.tap(); await p.evaluate(() => { const i = document.querySelectorAll('#rh-folha input[type=date]')[1]; i.value = '2027-02-01'; i.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(500); let e = await est();
    check(t.n + ' data trocada na folha grava e ela continua aberta', gravou.some(g => g[1] === 'gn_comissoes' && /2027-02-01/.test(g[2])) && e.on && e.filhos === 1, [gravou.map(g => g.slice(0, 2)), e.on]);
    await voltar(p); await fechou(); await p.waitForTimeout(120);
    // Busca que some com a pessoa: fecha em vez de mostrar dado velho
    await alvo.tap(); await p.evaluate(() => { S.dossBusca = 'zzz'; renderDossie(); }); check(t.n + ' pessoa fora da lista: a folha fecha', await fechou()); await p.waitForTimeout(150);
    await p.evaluate(() => { S.dossBusca = ''; renderDossie(); }); check(t.n + ' …e depois não reabre sozinha', !(await est()).on);
    // Ver mais dentro da folha
    const V = CASOS[5]; await tela(V); await p.locator('#content ' + V.alvo).tap(); await p.locator('#rh-folha .btn', { hasText: 'Ver mais' }).tap(); e = await est();
    check(t.n + ' "Ver mais 50" aumenta a lista na própria folha', e.on && /60 de 60/i.test(e.corpo) && !/Ver mais/.test(e.corpo), e.corpo.slice(0, 80)); await voltar(p); await fechou();
    // Todas as lojas: título diz a loja
    await tela(CASOS[1]); await p.evaluate(() => toggleRhSetorTodas()); await p.waitForTimeout(150);
    await p.locator('#content [data-rf="setor"][data-k="CAXIAS|Salão"] > .rf-cab').tap(); e = await est(); check(t.n + ' setor em "Todas as lojas" diz a loja', e.sub === 'Caxias · 1 pessoa' && /Carla/.test(e.corpo), e); await voltar(p); await fechou(); await p.waitForTimeout(120);

    // Janelas de antes: o voltar fecha a janela, não o app
    const modal = () => p.evaluate(() => [document.getElementById('modal-bg').classList.contains('ativo'), !!document.getElementById('_desp-foto'), !!document.getElementById('rel-per-modal'), !!document.getElementById('rh-folha')?.classList.contains('on')].map(Number).join(''));
    await p.evaluate(() => abrirModal('<b>janela</b>')); let m = [await modal()]; await voltar(p); await p.waitForTimeout(120); m.push(await modal());
    await p.evaluate(() => abrirRelPeriodo('bh')); m.push(await modal()); await voltar(p); await p.waitForTimeout(120); m.push(await modal());
    check(t.n + ' conferência e período do relatório: voltar fecha só a janela', m.join() === '1000,0000,0010,0000' && /gn-rh/.test(p.url()), [m, p.url()]);
    await tela(CASOS[2]); await p.locator('#content ' + CASOS[2].alvo).tap(); await p.locator('#rh-folha img').first().tap(); m = [await modal()]; await voltar(p); await p.waitForTimeout(120); m.push(await modal()); await voltar(p); await p.waitForTimeout(120); m.push(await modal());
    check(t.n + ' foto sobre a folha: um voltar fecha a foto, o outro a folha', m.join() === '0101,0001,0000', m);
    await p.locator('#content ' + CASOS[2].alvo).tap(); await p.locator('#rh-folha img').first().tap(); await p.locator('#_desp-foto').tap(); await p.waitForTimeout(150); m = [await modal()]; await voltar(p); await p.waitForTimeout(120); m.push(await modal());
    check(t.n + ' foto fechada no toque não gasta um voltar', m.join() === '0001,0000', m);
    await p.evaluate(() => { abrirModal('<b>um</b>'); fecharModal(); abrirModal('<b>dois</b>'); }); await p.waitForTimeout(200); m = [await modal()]; await voltar(p); await p.waitForTimeout(150); m.push(await modal());
    check(t.n + ' fechar uma janela e abrir outra em seguida: a nova fica, e o voltar fecha', m.join() === '1000,0000' && /gn-rh/.test(p.url()), m);
    check(t.n + ' nenhum erro de JavaScript', !erros.length, erros);
    await ctx.close();
  }
  for (const o of [{ n: 'computador', w: 1280, h: 900 }, { n: "'antigo'", w: 390, h: 844, toque: true, antigo: true }]) {
    const { ctx, p, erros, tela, est, noLugar } = await abrir(o), ruim = [];
    for (const c of CASOS) {
      await tela(c); await p.locator('#content ' + c.alvo).click(); await p.waitForTimeout(40);
      const a = await est(), n = await noLugar(c), txt = await p.evaluate(s => { const e = document.querySelector('#content ' + s); return (e.closest('[data-rf]') || e).innerText.replace(/\s+/g, ' ').trim(); }, c.no);
      await p.locator('#content ' + c.alvo).click(); await p.waitForTimeout(40);
      if (a.on || n !== 1 || !txt || await noLugar(c)) ruim.push([c.nome, a.on, n, await noLugar(c)]);
    }
    check(o.n + ': os 7 abrem e fecham no lugar, como antes', !ruim.length && !erros.length, [ruim, erros]);
    await ctx.close();
  }
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
