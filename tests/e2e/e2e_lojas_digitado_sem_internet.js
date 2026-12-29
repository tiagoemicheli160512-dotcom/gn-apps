// "A segurança de dados, para que não se perca com a falta de internet" (dono, 24/12/2026).
//
// Reproduzido em 29/12/2026: contar sem internet, fechar o Lojas e abrir de novo com internet apagava
// o que foi digitado. O reenvio só existia com o app aberto; na abertura a nuvem vinha por cima.
//
// O que este teste protege, nesta ordem:
//   1. O digitado sem internet volta na abertura, sobe uma vez só e o aparelho não fica devendo nada.
//   2. Cópia velha do aparelho nunca cobre número novo da nuvem: só sobe o que a pessoa digitou.
//   3. Mesmo campo mudado em dois aparelhos: fica o da nuvem e a loja vê os dois números.
//   4. Estoque soma a diferença uma vez, mesmo com a resposta do envio perdida no caminho.
const C = require('../_env'), fs = require('fs'), { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 700)); };
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8' };
const srv = require('http').createServer((q, r) => fs.readFile(C.pub(decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '').replace(/\.\./g, '')), (e, b) => {
  if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPO[q.url.split('?')[0].split('.').pop()] || 'application/octet-stream' }); r.end(b); }));
const K = 'BANGU|2026-12-28', cl = x => JSON.parse(JSON.stringify(x));

(async () => {
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); const RAIZ = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch({ executablePath: C.CHROMIUM }), erros = [];

  async function aparelho(all, op) {
    op = op || {};
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, op.agora || '2026-12-28T10:00:00-03:00');
    const t = { ctx, rede: true, engole: false, patches: [], linhas: { BANGU: { loja: 'BANGU', rev: 5, updated_at: '2026-12-28T09:00:00Z', all_data: Object.assign({ pedidoAll: { [K]: {} } }, cl(all || {})) }, CAXIAS: { loja: 'CAXIAS', rev: 2, updated_at: '2026-12-28T09:00:00Z', all_data: { pedidoAll: { 'CAXIAS|2026-12-28': {} } } } } };
    t.nuvem = l => t.linhas[l || 'BANGU'].all_data;
    t.outro = (f, l) => { f(t.nuvem(l)); t.linhas[l || 'BANGU'].rev++; };   // outro aparelho gravou
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), j = (x, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(x) }).catch(() => {});
      if (!t.rede) return r.abort().catch(() => {});
      if (/rpc\/gn_lojas_leve/.test(u)) return j(Object.values(t.linhas));
      if (/\/gn_lojas\?/.test(u)) {
        const l = (/loja=eq\.([^&]+)/.exec(u) || [])[1], linha = t.linhas[l];
        if (m === 'PATCH') {
          if (!linha) return j([]);
          const rv = (/rev=eq\.(\d+)/.exec(u) || [])[1]; if (rv && +rv !== linha.rev) return j([]);
          linha.all_data = JSON.parse(q.postData()).all_data; linha.rev++; t.patches.push(l);
          if (t.engole) { t.rede = false; return r.abort().catch(() => {}); }   // gravou, mas a resposta se perdeu
          return j([{ rev: linha.rev }]);
        }
        if (m !== 'GET') return j([]);
        if (l) return j(linha ? [linha] : []);
        const em = /loja=in\.\(([^)]*)\)/.exec(u); return j(Object.values(t.linhas).filter(x => !em || em[1].includes('"' + x.loja + '"')));
      }
      return j([]);
    });
    const s = Object.assign({ id: 'u', nome: 'Teste', loja: 'BANGU', cargo: 'gerente', permissoes: { lojas: true } }, op.sessao || {});
    await ctx.addInitScript(x => { if (!localStorage.getItem('gn_session_v1')) localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign(x, { ts: Date.now() }))); }, s);
    t.abrir = async () => {
      const p = t.p = await ctx.newPage(); p.on('pageerror', e => erros.push(String(e.message)));
      await p.goto(RAIZ + 'gn-lojas.html');
      await p.waitForFunction(() => { try { return typeof setPedidoVal === 'function' && usuarioAtual && window.gnPend && (sbStatus === 'online' || sbStatus === 'erro'); } catch (e) { return false; } }, null, { timeout: 30000 });
      await p.waitForTimeout(t.rede ? 2600 : 500);   // 1,5 s do envio agendado + folga
    };
    t.fechar = async () => { await t.p.close(); };
    t.ev = (f, a) => t.p.evaluate(f, a);
    t.digita = (i, campo, v) => t.ev(([i, c, v]) => setPedidoVal(i, c, v), [i, campo, v]);
    t.tela = i => t.ev(([k, i]) => (pedidoAll[k] || {})[i] || null, [K, i]);
    t.deve = () => t.ev(() => localStorage.getItem('gn_lj_pend_BANGU'));
    t.cai = async () => { t.rede = false; }; t.volta = () => { t.rede = true; };
    return t;
  }

  await Promise.all([
    (async () => {   // 1 e 2
      const t = await aparelho({ pedidoAll: { [K]: { 14: { cx: 1 }, 15: { cx: 3 } } } }); await t.abrir();
      check('com internet, nada fica anotado', await t.deve() === null, await t.deve());
      await t.digita('16', 'cx', 4); await t.p.waitForTimeout(2300);
      check('com internet, o digitado sobe e a anotação some', t.nuvem().pedidoAll[K]['16'].cx === 4 && await t.deve() === null, await t.deve());
      await t.cai(); await t.digita('14', 'cx', 7); await t.p.waitForTimeout(400);
      const d = JSON.parse(await t.deve() || '{}');
      check('sem internet, a anotação guarda só o item mexido', Object.keys(d.d || {}).length === 1 && /14$/.test(Object.keys(d.d)[0]) && d.por === 'Teste', d);
      await t.fechar(); await t.abrir();
      check('reaberto ainda sem internet: o número continua na tela', (await t.tela('14') || {}).cx === 7, await t.tela('14'));
      await t.digita('17', 'und', 2); await t.p.waitForTimeout(300); await t.fechar();
      // Enquanto isso, outro aparelho contou o 15 e o 18. A cópia deste aparelho está velha.
      t.outro(n => { n.pedidoAll[K]['15'] = { cx: 30 }; n.pedidoAll[K]['18'] = { cx: 8 }; });
      const antes = t.patches.length; t.volta(); await t.abrir();
      const n = t.nuvem().pedidoAll[K];
      check('aberto com internet: o digitado sem internet chegou na nuvem', n['14'].cx === 7 && n['17'].und === 2, n);
      check('a cópia velha do aparelho não cobriu o que o outro contou', n['15'].cx === 30 && n['18'].cx === 8 && (await t.tela('15')).cx === 30, n);
      check('subiu num envio só e nada ficou devendo', t.patches.length - antes === 1 && await t.deve() === null, { p: t.patches.length - antes, d: await t.deve() });
      await t.ctx.close();
    })(),
    (async () => {   // cópia velha + digitado antes da 1ª leitura
      const t = await aparelho({ pedidoAll: { [K]: { 14: { cx: 1 }, 15: { cx: 3 } } }, contAll: { [K]: { ARROZ: 2 } } }); await t.abrir(); await t.fechar();
      t.outro(n => { n.pedidoAll[K]['15'] = { cx: 30 }; n.contAll[K].ARROZ = 9; });
      await t.cai(); await t.abrir(); await t.digita('14', 'cx', 5); await t.p.waitForTimeout(2000);
      const antes = t.patches.length; t.volta(); await t.ev(() => sbPull(true)); await t.p.waitForTimeout(2300);
      const n = t.nuvem();
      check('aberto sem internet e a rede volta com o app aberto: só o digitado sobe', n.pedidoAll[K]['14'].cx === 5 && n.pedidoAll[K]['15'].cx === 30 && n.contAll[K].ARROZ === 9, n);
      check('e sobe sozinho', t.patches.length > antes && await t.deve() === null, await t.deve());
      await t.ctx.close();
    })(),
    (async () => {   // 3
      const t = await aparelho({ pedidoAll: { [K]: { 14: { cx: 1, und: 0, pedidoCx: 0 }, 15: { cx: 1, pedidoCx: 0 } } } }); await t.abrir();
      await t.cai(); await t.digita('14', 'cx', 7); await t.digita('15', 'cx', 6); await t.p.waitForTimeout(300); await t.fechar();
      t.outro(n => { n.pedidoAll[K]['14'].cx = 9; n.pedidoAll[K]['15'].pedidoCx = 2; });
      t.volta(); await t.abrir(); const n = t.nuvem().pedidoAll[K];
      check('mesmo campo em dois aparelhos: fica o da nuvem', n['14'].cx === 9 && (await t.tela('14')).cx === 9, n);
      check('campos diferentes do mesmo item: ficam os dois', n['15'].cx === 6 && n['15'].pedidoCx === 2, n);
      // Banco vazio do teste: as travas da loja aparecem por cima e não são o assunto daqui.
      await t.ev(() => { const s = document.createElement('style'); s.textContent = 'body>[id*="overlay"],body>[id^="gn-vendahist"]{display:none!important}'; document.head.appendChild(s); });
      const a = await t.ev(() => { const e = document.getElementById('gnPendChoque'); if (!e) return null; const b = e.querySelector('button').getBoundingClientRect(); return { t: e.innerText, nome: PRODUTOS_PEDIDO.find(x => String(x.item) === '14').produto, larg: document.documentElement.scrollWidth, alto: b.height, cabe: b.bottom <= innerHeight && b.right <= innerWidth }; });
      check('a loja vê o item com os dois números', a && a.t.includes(a.nome) && /9 cx/.test(a.t) && /7 cx/.test(a.t) && /este item/.test(a.t), a);
      check('o aviso cabe em 360 px', a && a.larg <= 360 && a.alto >= 44 && a.cabe, a);
      if (process.env.FOTO) await t.p.screenshot({ path: process.env.FOTO });
      await t.p.click('#gnPendChoque button'); check('e fecha no botão', await t.p.locator('#gnPendChoque').count() === 0);
      await t.fechar(); await t.abrir(); check('não repete na próxima abertura', await t.p.locator('#gnPendChoque').count() === 0 && await t.deve() === null);
      await t.ctx.close();
    })(),
    (async () => {   // 4
      const t = await aparelho({ estIniAll: { [K]: { ARROZ: 10, FEIJAO: 5 } }, entradasAll: { [K]: [] }, transferAll: { [K]: [{ id: 't1', insumo: 'X', qtd: 1, origem: 'BANGU', destino: 'CAXIAS' }, { id: 't2', insumo: 'Y', qtd: 1, origem: 'BANGU', destino: 'CAXIAS' }] }, avariasAll: { BANGU: [{ id: 'a1', status: 'pendente' }] } }); await t.abrir();
      await t.cai();
      await t.ev(k => { estIniAll[k].ARROZ += 5; estIniAll[k].FEIJAO -= 2; entradasAll[k].push({ id: 'e1', insumo: 'ARROZ', qtd: 5, nf: '12' }); avariasAll.BANGU.push({ id: 'a2', status: 'pendente' });
        transferAll[k] = transferAll[k].filter(x => x.id !== 't2'); _pendingDelIds.transferAll.add('t2'); autoSave(); }, K);
      await t.p.waitForTimeout(300); await t.fechar();
      t.outro(n => { n.estIniAll[K].ARROZ = 13; n.entradasAll[K].push({ id: 'e9', insumo: 'ARROZ', qtd: 3 }); n.avariasAll.BANGU[0].status = 'loja_confirmou'; });
      t.volta(); t.engole = true; await t.abrir();   // grava, mas a resposta não chega
      let n = t.nuvem();
      check('estoque: soma a diferença daqui com a do outro aparelho', n.estIniAll[K].ARROZ === 18 && n.estIniAll[K].FEIJAO === 3, n.estIniAll);
      check('sem a confirmação do envio, a anotação continua', !!(await t.deve()), await t.deve());
      await t.fechar(); t.engole = false; t.volta(); await t.abrir(); n = t.nuvem();
      check('resposta perdida não soma o estoque duas vezes', n.estIniAll[K].ARROZ === 18 && n.estIniAll[K].FEIJAO === 3, n.estIniAll);
      check('entrada e avaria feitas sem internet sobem uma vez, com as do outro', n.entradasAll[K].map(x => x.id).sort().join() === 'e1,e9' && n.avariasAll.BANGU.map(x => x.id).sort().join() === 'a1,a2', n);
      check('avaria confirmada em outro app não volta para pendente', n.avariasAll.BANGU.find(x => x.id === 'a1').status === 'loja_confirmou', n.avariasAll);
      check('empréstimo cancelado sem internet não ressuscita', n.transferAll[K].map(x => x.id).join() === 't1', n.transferAll);
      check('no fim não fica nada devendo', await t.deve() === null, await t.deve());
      await t.ctx.close();
    })(),
    (async () => {   // semana sem nada na nuvem, anotação vencida e quem troca de loja
      const t = await aparelho({ pedidoAll: {} }, { sessao: { cargo: 'mestre', loja: 'GERAL', permissoes: { lojas: true, master: true } } }); await t.abrir();
      await t.ev(() => changeLoja('BANGU')); await t.cai(); await t.digita('14', 'cx', 7); await t.p.waitForTimeout(300);
      await t.ev(() => { changeLoja('CAXIAS'); setPedidoVal('15', 'cx', 2); }); await t.p.waitForTimeout(300); await t.fechar();
      t.volta(); await t.abrir(); await t.ev(() => changeLoja('CAXIAS')); await t.p.waitForTimeout(2300); await t.ev(() => changeLoja('BANGU')); await t.p.waitForTimeout(2300);
      check('mestre em duas lojas: cada número sobe na loja certa', t.nuvem().pedidoAll[K]['14'].cx === 7 && !t.nuvem().pedidoAll[K]['15'] && t.nuvem('CAXIAS').pedidoAll['CAXIAS|2026-12-28']['15'].cx === 2 && !t.nuvem('CAXIAS').pedidoAll['CAXIAS|2026-12-28']['14'], { b: t.nuvem().pedidoAll, c: t.nuvem('CAXIAS').pedidoAll });
      await t.ev(() => localStorage.setItem('gn_lj_pend_BANGU', JSON.stringify({ v: 1, em: Date.now() - 9 * 86400000, d: { ['pedidoAll¦BANGU|2026-12-28¦14']: [null, { cx: 99 }] } })));
      await t.fechar(); await t.abrir();
      check('anotação de mais de 8 dias não entra', t.nuvem().pedidoAll[K]['14'].cx === 7 && await t.deve() === null, t.nuvem().pedidoAll);
      await t.ctx.close();
    })(),
  ]);
  check('nenhum erro de JavaScript', !erros.length, erros);
  console.log(`\n${ok} ok, ${falhou} falhou`);
  await browser.close(); srv.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
