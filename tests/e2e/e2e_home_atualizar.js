/* ↻ Atualizar da Página Inicial e do Painel (02/01/2027): atualiza tudo, volta no mesmo lugar e diz o que aconteceu.
   Antes: refazia uma parte, voltava ao normal na hora e não avisava quando a internet falhava. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const CAMINHOS = require('../_env');
const PUB = path.join(CAMINHOS.RAIZ, 'public');
let ok = 0, falhou = 0;
const check = (n, c, x) => { if (c) { ok++; console.log('  ok  ' + n); } else { falhou++; console.log('  FALHOU  ' + n + (x === undefined ? '' : '  → ' + JSON.stringify(x))); } };
const MESTRE = { id: 1, nome: 'Tiago Silveira', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } };
const GERENTE = { id: 2, nome: 'Ana', loja: 'BANGU', cargo: 'gerente', permissoes: { checklist: true, lojas: true } };

(async () => {
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]), f = path.join(PUB, p);
    if (p === '/gn-versao.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"apps":{}}'); }
    if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', 'cache-control': 'no-store' }); r.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const URL0 = 'http://127.0.0.1:' + srv.address().port + '/gn-home.html';
  const b = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });

  async function abrir(sess, larg, extra) {
    const cx = await b.newContext({ viewport: { width: larg || 390, height: 844 }, serviceWorkers: 'block' });
    const st = { lidas: [], falhar: null, demora: 0, rede: true, abriu: 0 };
    await cx.addInitScript(([s, e]) => { try { localStorage.setItem('gn_session_v1', JSON.stringify(Object.assign(s, { ts: Date.now() }))); if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); Object.entries(e).forEach(x => localStorage.setItem(x[0], x[1])); } } catch (_) {} }, [sess, Object.assign({ gn_painel_aba: 'todas', gn_painel_modo: 'abas', gn_home_aba: 'todas', gn_painel_pc: 'antigo', gn_painel_idx: 'antigo', gn_painel_alto: 'antigo' }, extra || {})]);
    await cx.route(u => !/127\.0\.0\.1/.test(u.host), async r => {
      const u = r.request().url(); if (!/\/rest\/v1\//.test(u)) return r.abort();
      st.lidas.push(u);
      if (st.demora) await new Promise(k => setTimeout(k, st.demora));
      if (st.falhar && st.falhar.test(u)) return r.abort('internetdisconnected').catch(() => {});
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }).catch(() => {});
    });
    await cx.route('**/gn-versao.json*', r => st.rede ? r.continue() : r.abort());
    const pg = await cx.newPage(); st.erros = []; st.perguntas = []; st.resposta = true;
    pg.on('pageerror', e => st.erros.push(String(e)));
    pg.on('load', () => st.abriu++);
    pg.on('dialog', d => { st.perguntas.push(d.message()); return st.resposta ? d.accept() : d.dismiss(); });
    await pg.goto(URL0, { waitUntil: 'load' }); await pg.waitForTimeout(2500);
    return { cx, pg, st };
  }
  const aviso = pg => pg.evaluate(() => (document.getElementById('gn-atualizar-aviso') || {}).textContent || '');
  const tocar = pg => pg.evaluate(() => { document.getElementById('btn-atualizar').click(); });
  const fim = (pg, re) => pg.waitForFunction(s => new RegExp(s).test((document.getElementById('gn-atualizar-aviso') || {}).textContent || ''), re.source, { timeout: 45000, polling: 100 }).then(() => true, () => false);

  // ── 1. Mestre no Painel: volta na mesma aba, período e altura ─────────────
  {
    const { cx, pg, st } = await abrir(MESTRE);
    check('abrir normal não mostra aviso nenhum', await aviso(pg) === '');
    const topo = await pg.evaluate(() => { const x = document.getElementById('btn-atualizar'); return { t: x.innerText.trim(), w: x.getBoundingClientRect().width, r: x.getBoundingClientRect().right }; });
    check('no celular o botão é só o ícone', topo.t === '↻' && topo.w < 60 && topo.r <= 390, topo);
    await pg.evaluate(() => { _setPer('mes'); _dashMoff = -1; _setDashTab('cancel'); });
    await pg.waitForTimeout(1200);
    await pg.evaluate(() => window.scrollTo(0, 260)); const y = await pg.evaluate(() => scrollY);
    st.lidas.length = 0; st.demora = 500; const antes = st.abriu;
    await tocar(pg);
    check('enquanto busca, diz "Atualizando…"', await fim(pg, /^Atualizando/));
    await pg.waitForFunction(() => performance.now() < 3000 && document.getElementById('gn-atualizar-aviso'), null, { timeout: 15000 });
    check('o botão fica parado até terminar', await pg.evaluate(() => document.getElementById('btn-atualizar').disabled));
    check('no fim diz "Atualizado" com a hora', await fim(pg, /Atualizado às \d\d:\d\d/), await aviso(pg));
    check('a página recarregou de verdade, uma vez só', st.abriu === antes + 1, st.abriu - antes);
    const d = await pg.evaluate(() => ({ t: _dashTab, p: _dashPer, o: _dashMoff, y: scrollY, b: document.getElementById('btn-atualizar').innerText.trim(), dis: document.getElementById('btn-atualizar').disabled }));
    check('voltou na mesma aba e no mesmo período', d.t === 'cancel' && d.p === 'mes' && d.o === -1, d);
    check('voltou na mesma altura da tela', Math.abs(d.y - y) < 40, [y, d.y]);
    check('o botão continua só o ícone depois de usar (era o que cortava o nome)', d.b === '↻' && !d.dis, d);
    check('buscou os dados do banco de novo', st.lidas.length > 15, st.lidas.length);
    // Recarregar por conta própria não herda nada do ↻.
    st.demora = 0; await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(1500);
    check('recarregar sem o botão abre como sempre', await pg.evaluate(() => _dashTab === 'fat' && _dashPer === 'sem') && await aviso(pg) === '');
    check('sem erro na página', st.erros.length === 0, st.erros);
    await cx.close();
  }

  // ── 2. Falhas: diz a verdade ────────────────────────────────────────
  {
    const { cx, pg, st } = await abrir(MESTRE);
    st.rede = false; const n = st.abriu; await tocar(pg);
    check('sem internet: avisa e não mexe na tela', await fim(pg, /Sem internet agora/) && st.abriu === n, await aviso(pg));
    check('e o botão volta a funcionar', await pg.evaluate(() => !document.getElementById('btn-atualizar').disabled));
    st.rede = true; st.falhar = /gn_caixa_fechamento/; await tocar(pg);
    check('uma leitura falhou: não diz que atualizou', await fim(pg, /A internet falhou e .*(não veio|não vieram)/), await aviso(pg));
    st.falhar = null; await tocar(pg);
    check('tocar de novo com a internet boa: atualizado', await fim(pg, /Atualizado às/), await aviso(pg));
    check('sem erro na página', st.erros.length === 0, st.erros);
    await cx.close();
  }

  // ── 3. Não perde o que não foi salvo ────────────────────────────────────
  {
    const { cx, pg, st } = await abrir(MESTRE);
    await pg.evaluate(() => { gnGooglePainel._estado().conf = { lojas: [] }; });
    st.resposta = false; let n = st.abriu; await tocar(pg); await pg.waitForTimeout(700);
    check('notas do Google lidas e não salvas: pergunta, e o Não mantém a tela', st.perguntas.length === 1 && /Google/.test(st.perguntas[0]) && st.abriu === n, st.perguntas);
    await pg.evaluate(() => { gnGooglePainel._estado().conf = null; const i = document.createElement('textarea'); i.id = 'tt'; document.body.appendChild(i); });
    await pg.locator('#tt').fill('texto pela metade'); await tocar(pg); await pg.waitForTimeout(700);
    check('texto digitado: pergunta também', st.perguntas.length === 2 && /digitada/.test(st.perguntas[1]) && st.abriu === n, st.perguntas);
    st.resposta = true; await tocar(pg);
    check('e, com o Sim, atualiza', await fim(pg, /Atualizado às/) && st.abriu === n + 1);
    await cx.close();
  }

  // ── 4. Gerente: os cartões da loja também vêm ──────────────────────────────
  {
    const { cx, pg, st } = await abrir(GERENTE);
    const tab = () => new Set(st.lidas.map(u => u.replace(/^.*\/rest\/v1\//, '').split('?')[0]));
    const abriu = tab(); st.lidas.length = 0; await tocar(pg);
    check('gerente: atualiza', await fim(pg, /Atualizado às/), await aviso(pg));
    const veio = tab(), faltou = [...abriu].filter(x => !veio.has(x));
    check('gerente: tudo que a abertura lê foi lido de novo', veio.size > 8 && faltou.length === 0, faltou);
    check('gerente: continua na própria loja', await pg.evaluate(() => session.loja) === 'BANGU');
    check('sem erro na página', st.erros.length === 0, st.erros);
    await cx.close();
  }

  // ── 5. Mestre olhando uma loja; e o computador ─────────────────────────────
  {
    const { cx, pg, st } = await abrir(MESTRE, 390, { gn_home_loja: JSON.stringify({ loja: 'CAXIAS', ts: Date.now() }) });
    await tocar(pg); await fim(pg, /Atualizado às/);
    check('mestre com uma loja aberta: volta nela', await pg.evaluate(() => masterLoja) === 'CAXIAS');
    await cx.close();
    const c = await abrir(MESTRE, 1400, { gn_painel_pc: '' }); const n = c.st.abriu;
    await c.pg.locator('[data-pc="atualizar"]').click();
    check('no computador, o ↻ da coluna faz o mesmo', await fim(c.pg, /Atualizado às/) && c.st.abriu === n + 1, await aviso(c.pg));
    check('sem erro na página', c.st.erros.length === 0, c.st.erros);
    await c.cx.close();
  }
  await b.close(); srv.close();
  console.log(`\n${ok} OK, ${falhou} falharam`); process.exit(falhou ? 1 : 0);
})();
