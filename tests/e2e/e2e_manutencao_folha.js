// Manutenção — a informação abre POR CIMA, com voltar (public/gn-folha.js + gn-manutencao-folha.js).
// Pedido do Tiago (26/12/2026), igual à Home, ao Painel e ao RH. Cobra, no celular:
//  - loja em Chamados, Resolvidos e Guia abrem por cima, com título certo e o conteúdo do computador;
//  - ‹ › vão para o vizinho; ✕, toque fora, Esc e o voltar do celular fecham, e a lista está igual e
//    no mesmo ponto; depois de fechar, mais um voltar sai do app (nenhuma sobra no histórico);
//  - a recarga de 2 em 2 minutos com a folha aberta não fecha, não duplica, não perde a rolagem nem
//    o status escolhido e ainda não salvo; Salvar grava e, no último chamado da loja, a folha fecha;
//  - foto e "Mais": o voltar fecha a janela, não o app;
//  - loja só: chamados direto na tela; computador e gn_mn_folha = 'antigo': no lugar, como antes.
// Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_MANUT || C.pub('gn-manutencao.html');
const FOTOS = process.env.GN_FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const ESCONDE = `#login,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-vend-overlay,#gn-desp-overlay,#gn-vendahist-faixa,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gn-cracha-senha{display:none!important}`;
const IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const abrir = async o => {
    const ctx = await b.newContext({ viewport: { width: o.w, height: o.h || 740 }, isMobile: !!o.toque, hasTouch: !!o.toque, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, '2026-12-23T15:00:00-03:00');
    await ctx.addInitScript(a => { try { localStorage.setItem('gn_mn_folha', a ? 'antigo' : 'sim'); localStorage.setItem('gn_mn_menu', 'sim'); } catch (e) {} }, !!o.antigo);
    await ctx.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, ESCONDE);
    const it = (id, tipo, desc, prio, status, foto) => ({ id, tipo, descricao: desc, setor: 'Salão', status, prioridade: prio, criado_em: '2026-12-20T12:00:00Z', situacao: '', qtd: '', fotoBase64: foto || '' });
    const LINHAS = [
      { loja: 'BANGU', data_operacao: '2026-12-23', manutencao: [...Array.from({ length: 12 }, (_, i) => it(100 + i, 'Estrutura', 'Bangu item ' + (i + 1), i ? 'Normal' : 'Urgente', 'Pendente', i ? '' : IMG)), it(190, 'Exaustor', 'Bangu pronto', 'Normal', 'Resolvido')] },
      { loja: 'CAXIAS', data_operacao: '2026-12-23', manutencao: [it(201, 'Informática', 'Caxias impressora', 'Normal', 'Pendente'), it(202, 'Estrutura', 'Caxias pronto', 'Normal', 'Resolvido')] },
      { loja: 'PEDREIRA', data_operacao: '2026-12-23', manutencao: [it(301, 'Estrutura', 'Pedreira porta', 'Normal', 'Pendente'), it(302, 'Estrutura', 'Pedreira piso', 'Normal', 'Pendente')] }].slice(0, o.uma ? 1 : 3);
    const gravou = [];
    await ctx.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url());
      const j = l => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(l) });
      const loja = (u.match(/loja=eq\.([^&]*)/) || [])[1];
      if (/checklist_diario/.test(u) && loja) { const l = LINHAS.find(x => x.loja === loja); if (!l) return j([]); if (q.method() === 'PATCH') { const d = JSON.parse(q.postData()); gravou.push([loja, d]); Object.assign(l, d); } return j([{ ...l, rev: 1 }]); }
      return j([]);
    });
    const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    await p.goto('about:blank'); await p.goto('file://' + ARQ);
    await p.waitForFunction(() => { try { return typeof _manutItensAtuais === 'function' && window.gnManutFolha && window._mnMenuIr; } catch (e) { return false; } }, null, { timeout: 25000 });
    await p.evaluate(([rows, mestre]) => {
      carregarDados = async () => {};
      S.usuario = { nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
      S.itens = _manutItensAtuais(rows, []); S.periodo = 'mes';
      document.getElementById('app').classList.remove('hidden'); renderFiltros(); renderBotNav(); renderLista();
    }, [LINHAS]);
    const est = () => p.evaluate(() => {
      const f = document.getElementById('mn-folha'), on = !!f && f.classList.contains('on'), g = on && f.querySelector('.gav'), fl = on && f.querySelector('.fl').getBoundingClientRect(), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
      const topo = on && document.elementFromPoint(innerWidth / 2, fl.top + 30);
      return { on, tit: on ? t(f.querySelector('.tit b')) : '', sub: on ? t(f.querySelector('.tit small')) : '', corpo: on ? t(g) : '', filhos: on ? g.children.length : 0, top: on ? g.scrollTop : 0, lugares: document.querySelectorAll('.rf-lugar').length,
        cabe: !on || (fl.left >= -1 && fl.right <= innerWidth + 1 && fl.top >= 0 && fl.bottom <= innerHeight + 1 && g.scrollWidth <= g.clientWidth + 1), frente: !!(topo && f.contains(topo)),
        setas: on ? [...f.querySelectorAll('.cab button')].map(x => getComputedStyle(x).visibility === 'hidden' || getComputedStyle(x).display === 'none' ? 'x' : x.disabled ? 'off' : 'on').join() : '',
        lista: [...document.querySelectorAll('#lista [data-rf]')].map(x => x.dataset.rf + x.dataset.k).join(), abertos: document.querySelectorAll('#lista .rf-det').length, y: Math.round(scrollY),
        dobrado: (ids => ids.length - new Set(ids).size)([...document.querySelectorAll('[id]')].map(x => x.id)) };
    });
    const fechou = () => p.waitForFunction(() => { const f = document.getElementById('mn-folha'); return !f || !f.classList.contains('on'); }, null, { timeout: 3000 }).then(() => true, () => false);
    return { ctx, p, erros, gravou, est, fechou };
  };
  const voltar = p => p.goBack().catch(() => {});
  const LOJA = k => `#lista [data-rf="loja"][data-k="${k}"] > .rf-cab`, RES = '#lista [data-rf="res"] > .rf-cab', GUIA = '#lista [data-rf="guia"]:not(.rf-lugar) > summary';

  // ── O conteúdo é o mesmo do computador ──
  const ref = {}; let a = await abrir({ w: 1200, h: 900 });
  await a.p.locator(LOJA('BANGU')).click(); check('computador: loja abre no lugar', !(await a.est()).on && (await a.est()).abertos === 1);
  ref.loja = await a.p.locator('#lista [data-k="BANGU"] > .rf-det').innerText();
  await a.p.evaluate(() => { S.filtro = 'Todos'; renderLista(); });   // o celular abre em Todos
  await a.p.locator(RES).click(); ref.res = await a.p.locator('#lista [data-rf="res"] > .rf-det').innerText();
  check('computador: sem erro', !a.erros.length, a.erros); await a.ctx.close();

  for (const w of [320, 360, 412]) {
    a = await abrir({ w, toque: true }); const { p, est, fechou } = a, L = w + ' px: ';
    const lim = s => s.replace(/\s+/g, ' ').trim(), antes = await est();
    await p.evaluate(() => scrollTo(0, 60)); const y0 = (await est()).y;
    await p.tap(LOJA('BANGU')); let e = await est();
    check(L + 'loja abre por cima, cabe e fica na frente', e.on && e.cabe && e.frente && e.filhos === 1 && !e.dobrado, e);
    check(L + 'título, conteúdo e setas', e.tit === 'BANGU' && e.sub === '12 chamados pendentes' && e.corpo === lim(ref.loja) && e.setas === 'off,on,on', [e.tit, e.sub, e.setas]);
    check(L + 'atrás, a lista igual e fechada', e.lista === antes.lista && e.abertos === 0 && e.lugares === 1, e);
    if (FOTOS) await p.screenshot({ path: FOTOS + '/mn_loja_' + w + '.png' });

    // Recarga com a folha aberta e um status escolhido sem salvar.
    await p.selectOption('#sel-105', 'Em andamento');
    await p.evaluate(() => { document.querySelector('#mn-folha .gav').scrollTop = 500; }); const s0 = (await est()).top;
    await p.evaluate(() => { renderFiltros(); renderBotNav(); renderLista(); }); e = await est();
    check(L + 'recarga não fecha, não duplica e não perde a rolagem', e.on && e.filhos === 1 && e.lugares === 1 && !e.dobrado && s0 > 100 && e.top === s0 && await p.inputValue('#sel-105') === 'Em andamento', [s0, e.top]);

    await p.tap('#mn-folha [data-rhf="1"]'); e = await est();
    check(L + '› vai para a loja vizinha', e.tit === 'CAXIAS' && /Caxias impressora/.test(e.corpo) && !/Bangu/.test(e.corpo) && e.setas === 'on,on,on' && e.abertos === 0 && e.top === 0, e);
    await voltar(p); check(L + 'o voltar do celular fecha', await fechou()); e = await est();
    check(L + 'lista de antes, no mesmo ponto', e.lista === antes.lista && e.abertos === 0 && !e.lugares && e.y === y0 && /gn-manutencao/.test(p.url()), [e.y, y0]);

    for (const [n, f] of [['✕', () => p.tap('#mn-folha [data-rhf="x"]')], ['toque fora', () => p.touchscreen.tap(w / 2, 20)], ['Esc', () => p.keyboard.press('Escape')]]) {
      await p.tap(LOJA('PEDREIRA')); check(L + n + ' fecha', (await est()).tit === 'PEDREIRA' && (await f(), await fechou())); await p.waitForTimeout(60);
    }

    await p.tap(RES); e = await est();
    check(L + 'Resolvidos por cima', e.on && e.cabe && e.tit === 'Resolvidos' && e.sub === '2 chamados' && e.corpo === lim(ref.res) && e.setas === 'x,x,on', e);
    if (FOTOS) await p.screenshot({ path: FOTOS + '/mn_res_' + w + '.png' });
    await voltar(p); await fechou();

    // Foto por cima da folha: um voltar fecha a foto, o outro a folha.
    await p.tap(LOJA('BANGU')); await p.evaluate(() => document.querySelector('#mn-folha .foto-thumb').click()); await p.waitForTimeout(60);
    const foto = () => p.evaluate(() => { const m = document.getElementById('fotoModal'), r = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return [getComputedStyle(m).display !== 'none', m.contains(r)].join(); });
    check(L + 'foto na frente da folha', await foto() === 'true,true'); await voltar(p); await p.waitForTimeout(80);
    check(L + 'voltar fecha só a foto', await foto() === 'false,false' && (await est()).on); await voltar(p); check(L + 'e depois a folha', await fechou());

    // Salvar o último pendente da loja: grava e a folha fecha.
    await p.tap(LOJA('CAXIAS')); await p.selectOption('#sel-201', 'Resolvido'); await p.tap('#mn-folha .btn-save'); check(L + 'Salvar grava; loja sem pendente fecha a folha', await fechou() && a.gravou.length === 1 && a.gravou[0][1].manutencao[0].status === 'Resolvido', a.gravou);
    await p.waitForTimeout(80); e = await est(); check(L + 'e a loja sai da lista', !/lojaCAXIAS/.test(e.lista) && !e.lugares, e.lista);

    // Mais e Guia
    await p.tap('#mnm-menu [data-mnm="mais"]'); await p.waitForTimeout(60); await voltar(p); await p.waitForTimeout(80);
    check(L + 'voltar fecha o Mais, não o app', await p.evaluate(() => !document.getElementById('mnm-veu').classList.contains('on')) && /gn-manutencao/.test(p.url()));
    await p.tap('#mnm-menu [data-mnm="mais"]'); await p.tap('[data-mnm-mais="Guia"]'); await p.waitForTimeout(80);
    await p.locator(GUIA).nth(1).tap(); e = await est(); check(L + 'Guia por cima', e.on && e.cabe && e.sub === 'Guia do app' && e.tit.length > 3 && !/^\d/.test(e.tit) && e.corpo.length > 80 && e.setas === 'on,on,on', e);
    if (FOTOS) await p.screenshot({ path: FOTOS + '/mn_guia_' + w + '.png' });
    const t1 = e.tit; await p.tap('#mn-folha [data-rhf="1"]'); e = await est(); check(L + 'Guia: ›', e.tit !== t1 && e.corpo.length > 80 && e.filhos === 1);
    await p.tap('#mn-folha [data-rhf="x"]'); await fechou(); check(L + 'Guia: fechado no lugar', await p.locator('#lista details[open]').count() === 0 && (await est()).lugares === 0);
    await p.waitForTimeout(900); await voltar(p); check(L + 'nada sobra no histórico: mais um voltar sai', p.url() === 'about:blank', p.url());
    check(L + 'sem erro', !a.erros.length, a.erros); await a.ctx.close();
  }

  a = await abrir({ w: 360, toque: true, uma: true }); let e = await a.est();
  check('uma loja só: chamados direto na tela', e.abertos === 1); await a.p.tap(LOJA('BANGU')); check('e o toque não abre folha', !(await a.est()).on && (await a.est()).abertos === 1); await a.ctx.close();
  a = await abrir({ w: 360, toque: true, antigo: true }); await a.p.tap(LOJA('BANGU')); e = await a.est(); check("'antigo': abre no lugar", !e.on && e.abertos === 1); await a.p.tap(LOJA('BANGU')); check("'antigo': e fecha no lugar", (await a.est()).abertos === 0); await a.ctx.close();
  await b.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
