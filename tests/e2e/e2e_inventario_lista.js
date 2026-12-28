// Inventário no celular: Patrimônio em lista com busca (gn-inventario-lista.js, opção A da prévia de
// 26/12/2026). Abre no Patrimônio, uma linha por item; tocar abre o item por cima; o voltar fecha.
// Quem grava, transfere e exclui são as funções de sempre.
const CAMINHOS = require('../_env');
const fs = require('fs'), http = require('http'), path = require('path');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_INV || CAMINHOS.pub('gn-inventario.html');
const FOTOS = process.env.FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); c ? ok++ : falhou++; };
const espera = async (f, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 50)); } return false; };
const item = (id, nome, setor, q) => ({ id, catalogo_id: 'c-' + id, nome, setor, quantidade: q });
const novoBanco = () => ({ BANGU: { rev: 1, dados: { patrimonio: [item('a', 'Cadeira de madeira', 'Salão', 96), item('b', 'Mesa', 'Salão', 22), item('c', 'Fogão industrial', 'Cozinha', 2), item('d', 'Palete', 'Estoque', 0),
  ...Array.from({ length: 9 }, (_, i) => item('x' + i, 'Impressora de comanda da recepção número ' + i, 'Computadores', i + 1))],
  patrimonioTransferencias: [{ id: 't1', tipo: 'patrimonio', origem: 'CAXIAS', destino: 'BANGU', catalogo_id: 'c-b', item_nome: 'Mesa', setor: 'Salão', quantidade: 3, motivo: 'sobrando', confirmado: false }] } },
  CAXIAS: { rev: 1, dados: { patrimonio: [item('z', 'Coifa', 'Cozinha', 7)] } } });

(async () => {
  const srv = http.createServer((q, a) => { const n = path.basename(q.url.split('?')[0]), f = n === 'gn-inventario.html' ? ARQ : path.join(path.dirname(ARQ), n);
    fs.readFile(f, (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': n.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); a.end(d); }); });
  await new Promise(z => srv.listen(0, z));
  const URL_APP = `http://localhost:${srv.address().port}/gn-inventario.html`;
  const b = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const abrir = async ({ largura = 360, modo = 'novo', cel = true } = {}) => {
    const x = await b.newContext({ viewport: { width: largura, height: 740 }, isMobile: cel, hasTouch: cel, serviceWorkers: 'block' });
    const inv = novoBanco();
    await x.route('**/*', r => r.request().url().startsWith('http://localhost') ? r.continue() : r.abort());
    await x.route('**/rest/v1/**', async r => { const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), j = (c, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(c) });
      if (u.includes('gn_usuarios_publico')) return j([{ nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: {} }]);
      if (u.includes('gn_inventario_cloud')) { const l = (/loja=eq\.([^&]+)/.exec(u) || [])[1];
        if (m === 'GET') return j((l ? [l] : Object.keys(inv)).filter(k => inv[k]).map(k => ({ loja: k, ...JSON.parse(JSON.stringify(inv[k])) })));
        const c = q.postDataJSON(), rev = (/rev=eq\.(\d+)/.exec(u) || [])[1]; if (rev && +rev !== inv[l].rev) return j([]);
        inv[l] = { rev: inv[l].rev + 1, dados: c.dados }; return j([{ rev: inv[l].rev }]); }
      if (u.includes('gn_patrimonio_catalogo')) return m === 'GET' ? j([{ id: 'c-a', nome: 'Cadeira de madeira' }]) : j([{ id: 'n1', nome: q.postDataJSON().nome }], 201);
      return j([]); });
    await x.addInitScript(modo => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: {}, ts: Date.now() }));
      localStorage.setItem('gn_inv_lista', modo); if (!localStorage.getItem('gn_inv_loja_ativa')) localStorage.setItem('gn_inv_loja_ativa', 'BANGU'); }, modo);
    const p = await x.newPage(); p.erros = []; p.aceita = true; p.inv = inv;
    p.on('pageerror', e => p.erros.push(e.message)); p.on('dialog', d => p.aceita ? d.accept() : d.dismiss());
    await p.goto(URL_APP); await p.waitForSelector('#app:not(.hidden)'); await p.waitForTimeout(300);
    return p;
  };
  const nomes = p => p.evaluate(() => [...document.querySelectorAll('[data-inl]')].map(e => e.dataset.inl));
  const q = (p, id, l) => ((p.inv[l || 'BANGU'].dados.patrimonio || []).find(i => i.id === id) || {}).quantidade;
  const folha = p => p.locator('#inl-folha').count();
  const foto = async (p, n) => { if (FOTOS) await p.screenshot({ path: `${FOTOS}/inv_${n}.png` }); };
  const toca = async (p, s) => { try { await p.tap(s, { timeout: 4000 }); } catch (e) { check('toque em ' + s, false, String(e.message).slice(0, 300)); } await p.waitForTimeout(/^\[data-inl=/.test(s) ? 380 : 80); };

  const p = await abrir();
  check('abre no Patrimônio, com todos os setores juntos em ordem', (await nomes(p)).length === 13 && (await nomes(p))[0] === 'a' && /13 tipos de item, 165 peças/.test(await p.innerText('#inl-tot')), [await nomes(p), await p.innerText('#app-content')]);
  check('Patrimônio é o primeiro do menu, e o + antigo não aparece', await p.evaluate(() => document.getElementById('tab-pat').getBoundingClientRect().left < 5) && !(await p.locator('#fab').isVisible()));
  check('transferência para receber continua no topo', /Recebendo de/.test(await p.innerText('#app-content')));
  await foto(p, '1_lista');
  await p.tap('#inl-busca'); await p.keyboard.type('fogao'); await p.waitForTimeout(100);
  check('busca sem acento, em todos os setores', JSON.stringify(await nomes(p)) === '["c"]' && await p.evaluate(() => document.activeElement.id === 'inl-busca'), await nomes(p));
  await p.fill('#inl-busca', 'zzz'); check('busca sem resultado diz', /Nenhum item com esse nome/.test(await p.innerText('#inl-lista')));
  await p.fill('#inl-busca', '');
  await toca(p, '[data-inl-setor="Salão"]');
  check('chave de setor', JSON.stringify(await nomes(p)) === '["a","b"]');
  check('só aparecem setores com item', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('[data-inl-setor]')].map(e => e.dataset.inlSetor))) === '["Todos","Computadores","Cozinha","Salão","Estoque"]');

  await toca(p, '[data-inl="b"]');
  check('tocar abre o item por cima, sem mexer em nada', await folha(p) === 1 && /Mesa/.test(await p.innerText('#inl-folha')) && await p.inputValue('#pat-q-b') === '22' && p.inv.BANGU.rev === 1);
  await foto(p, '2_item');
  await toca(p, '[data-f="mais"]'); await toca(p, '[data-f="mais"]'); await toca(p, '[data-f="menos"]');
  check('+ + − grava 23 e a folha continua aberta', await espera(() => q(p, 'b') === 23) && await folha(p) === 1 && await p.inputValue('#pat-q-b') === '23', q(p, 'b'));
  p.inv.BANGU.dados.patrimonio[0].quantidade = 90; p.inv.BANGU.rev++;
  await toca(p, '[data-f="mais"]'); await espera(() => q(p, 'b') === 24); await p.waitForTimeout(200);
  check('outro celular mudou outro item: os dois ficam, folha aberta', q(p, 'a') === 90 && q(p, 'b') === 24 && await folha(p) === 1);
  await p.fill('#pat-q-b', '30'); await toca(p, '[data-f="pronto"]');
  check('número digitado e Pronto', await espera(() => q(p, 'b') === 30) && await folha(p) === 0 && /30/.test(await p.innerText('[data-inl="b"]')) && /90/.test(await p.innerText('[data-inl="a"]')), q(p, 'b'));
  await toca(p, '[data-inl="b"]'); await p.fill('#pat-q-b', ''); await toca(p, '[data-f="pronto"]');
  check('campo apagado não vira zero', q(p, 'b') === 30 && /30/.test(await p.innerText('[data-inl="b"]')));
  await toca(p, '[data-inl="b"]'); await p.goBack().catch(() => {}); await p.waitForTimeout(150);
  check('voltar do celular fecha o item e fica no app', await folha(p) === 0 && p.url() === URL_APP && (await nomes(p)).length === 2);
  await toca(p, '[data-inl="b"]'); await p.touchscreen.tap(180, 40); await p.waitForTimeout(100);
  check('toque fora fecha', await folha(p) === 0);

  await p.tap('[data-inl="b"]'); await p.evaluate(() => document.querySelector('[data-f="excluir"]').click()); await p.waitForTimeout(380);
  check('toque duplo na linha não aperta botão do item', await folha(p) === 1 && q(p, 'b') === 30); await toca(p, '[data-f="pronto"]');
  await toca(p, '[data-inl="b"]'); await toca(p, '[data-f="transferir"]');
  check('Transferir abre o formulário de sempre', await folha(p) === 0 && /Transferir item/.test(await p.innerText('#app-content')) && await p.locator('#ft-destino').count() === 1);
  await p.goBack().catch(() => {}); await p.waitForTimeout(150);
  check('voltar sai do formulário para a lista', (await nomes(p)).length === 2 && await folha(p) === 0);
  await toca(p, '[data-inl="b"]'); await toca(p, '[data-f="transferir"]');
  await p.selectOption('#ft-destino', 'CAXIAS'); await p.fill('#ft-qty', '5'); await p.getByText('✅ Enviar').tap();
  check('transferiu: debita aqui e avisa a outra loja', await espera(() => q(p, 'b') === 25 && (p.inv.CAXIAS.dados.patrimonioTransferencias || []).length === 1), p.inv.CAXIAS.dados);
  await p.waitForTimeout(150); await toca(p, '[data-inl="b"]'); await toca(p, '[data-f="manutencao"]');
  await p.fill('#fmn-local', 'Oficina'); await p.fill('#fmn-resp-nome', 'Zé'); await p.fill('#fmn-resp-contato', '99'); await p.getByText('✅ Enviar').tap();
  check('Manutenção: debita e aparece no topo', await espera(() => q(p, 'b') === 24) && /Em manutenção/.test(await p.innerText('#app-content')));
  await p.waitForTimeout(150); await toca(p, '[data-inl="b"]'); p.aceita = false; await toca(p, '[data-f="excluir"]');
  check('Excluir com "não" fica', await folha(p) === 1 && q(p, 'b') === 24);
  p.aceita = true; await toca(p, '[data-f="excluir"]');
  check('Excluir com "sim" tira e fecha', await espera(() => q(p, 'b') === undefined) && await folha(p) === 0 && JSON.stringify(await nomes(p)) === '["a"]');

  await toca(p, '#inl-novo');
  check('Novo item abre o formulário de sempre', await p.locator('#fp-setor').count() === 1);
  await p.selectOption('#fp-catalogo', '__novo__'); await p.fill('#fp-nome-novo', 'Balança'); await p.selectOption('#fp-setor', 'Cozinha'); await p.fill('#fp-qty', '2');
  await p.evaluate(() => addPatrimonioItem()); await p.waitForTimeout(400);
  check('o item novo aparece na lista (a chave vai para o setor dele)', /Balança/.test(await p.innerText('#inl-lista')) && p.inv.BANGU.dados.patrimonio.some(i => i.nome === 'Balança' && i.quantidade === 2), await p.innerText('#app-content'));
  await p.evaluate(() => changeLojaAtiva('CAXIAS')); await p.waitForTimeout(400);
  check('trocar de loja continua no Patrimônio, agora da outra', JSON.stringify(await nomes(p)) === '["z"]', await nomes(p));
  await toca(p, '#tab-inv');
  check('Inventário continua como era, com o +', await p.locator('#fab').isVisible() && await p.locator('.chips-wrap').count() === 1 && await p.locator('#inl').count() === 0);
  check('sem erro de script', !p.erros.length, p.erros);

  await Promise.all([320, 412].map(async largura => { const z = await abrir({ largura }); const larg = () => z.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    let pior = await larg(); await toca(z, '[data-inl="x8"]'); pior = Math.max(pior, await larg());
    const cabe = await z.evaluate(() => [...document.querySelectorAll('#inl-folha button,#inl-folha input')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 44; }));
    await foto(z, 'item_' + largura); await toca(z, '[data-f="pronto"]');
    await z.evaluate(() => scrollTo(0, 9e9)); await z.waitForTimeout(100);
    const livre = await z.evaluate(() => { const u = [...document.querySelectorAll('[data-inl]')].pop().getBoundingClientRect(), n = document.getElementById('inl-novo').getBoundingClientRect(), v = document.querySelector('.bot-nav').getBoundingClientRect(); return u.bottom <= n.top && n.bottom <= v.top; });
    const faixa = await z.evaluate(async () => { const f = document.createElement('div'); f.id = 'gn-vendahist-faixa'; f.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;height:96px;z-index:2147483000'; document.body.appendChild(f);
      scrollTo(0, 9e9); await new Promise(r => setTimeout(r, 80)); const t = f.getBoundingClientRect(); return t.bottom <= document.getElementById('inl-novo').getBoundingClientRect().top && [...document.querySelectorAll('[data-inl]')].pop().getBoundingClientRect().bottom <= t.top; });
    check(largura + ' px: a faixa das vendas não cobre o Novo item nem o último da lista', faixa);
    check(largura + ' px: cabe, botões grandes, e o último item não fica embaixo do botão', pior <= 0 && cabe && livre, [pior, cabe, livre]); }));
  await Promise.all([['antigo', { modo: 'antigo' }], ['computador', { largura: 1200, cel: false }]].map(async ([n, o]) => { const z = await abrir(o);
    const antes = await z.evaluate(() => S.tab); await z.evaluate(() => setTab('patrimonio'));
    check(n + ': abre e desenha como antes', antes === 'inventario' && await z.locator('#inl').count() === 0 && await z.locator('.icard').count() > 0 && await z.locator('#fab').isVisible(), antes); }));
  await b.close(); srv.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: suíte → ' + (e.stack || e)); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
