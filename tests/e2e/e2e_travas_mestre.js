// Mestre vê em que a loja está travada ao entrar nela (10/12/2026). As travas nunca pegam o
// mestre, então ele não enxergava nada. gn-travas-registro.js (carregado em 13 apps) mostra,
// só pro cargo mestre, as travas ABERTAS HOJE da loja aberta (gn_last_loja) a partir do
// gn_travas_registro. Só leitura: nenhuma escrita, nada é travado.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_PAGINA || CAMINHOS.pub('gn-usuarios.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };
const HOJE = '2026-12-10';
const ROWS = {
  BANGU: [
    { tipo: 'nota_fiscal', app: 'lojas', hard: true, detalhe: 'NF da semana 30/11 sem lançar', primeiro_em: '2026-12-10T12:04:00Z', ultimo_visto_em: '2026-12-10T15:30:00Z' },
    { tipo: 'carnes', app: 'checklist', hard: false, detalhe: '🥩 Contagem de carne de hoje — prazo 17h', primeiro_em: '2026-12-10T14:04:00Z', ultimo_visto_em: '2026-12-10T15:28:00Z' },
  ],
  CAXIAS: [],
};

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const pedidos = [], escritas = [];
  const novoCtx = async (cargo, loja) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-10T12:40:00-03:00');
    await ctx.addInitScript(({ cargo, loja }) => {
      try {
        if (!sessionStorage.getItem('__init')) {
          sessionStorage.setItem('__init', '1');
          localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Tiago', cargo, loja: cargo === 'mestre' ? 'GERAL' : 'BANGU', permissoes: { master: cargo === 'mestre' }, ts: Date.now() }));
          if (loja) localStorage.setItem('gn_last_loja', JSON.stringify({ loja, ts: Date.now() })); else localStorage.removeItem('gn_last_loja');
        }
      } catch (e) {}
    }, { cargo, loja });
    await ctx.route('**/rest/v1/**', r => {
      const req = r.request(), url = req.url();
      if (req.method() !== 'GET' && cargo === 'mestre') escritas.push(req.method() + ' ' + url.split('/rest/v1/')[1].split('?')[0]);
      if (/gn_travas_registro/.test(url)) {
        pedidos.push(decodeURIComponent(url.split('?')[1]));
        const k = (decodeURIComponent(url).match(/loja=eq\.([^&]+)/) || [])[1];
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ROWS[k] || []) });
      }
      r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    return ctx;
  };
  const erros = [];
  const abrir = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', e => erros.push(String(e.message))); await p.goto('file://' + ARQ); await p.waitForFunction(() => !!window.gnTravasRegistro, null, { timeout: 20000 }); return p; };
  const quadro = (p) => p.evaluate(() => { const e = document.getElementById('gn-travas-mestre'); return e ? { txt: e.textContent.replace(/\s+/g, ' ').trim(), vazio: e.getAttribute('data-vazio') === '1' } : null; });

  // ── 1. Mestre entrando na Bangu ──
  const ctx = await novoCtx('mestre', 'BANGU');
  const p = await abrir(ctx);
  const temFn = await p.evaluate(() => !!window.gnTravasMestre);
  if (!temFn) { console.log('FALHOU: não existe gnTravasMestre (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
  await p.waitForSelector('#gn-travas-mestre', { timeout: 8000 }).catch(() => {});
  let q = await quadro(p);
  check('mestre abre a Bangu: aparece o quadro "travada agora em 2 pontos"', q && /Bangu — travada agora em 2 pontos/.test(q.txt), q);
  check('…com o nome de cada trava, o detalhe e se fecha o app', q && /🧾 Nota fiscal · fecha o app/.test(q.txt) && /🥩 Contagem de carnes · trava\/aviso/.test(q.txt) && /NF da semana 30\/11/.test(q.txt), q && q.txt);
  check('…desde quando e a última vez vista travando (hora de Brasília)', q && /desde 09:04 · visto travando às 12:30/.test(q.txt), q && q.txt);
  check('…e diz que só o mestre vê e que não trava nada', q && /Só o mestre vê este quadro, e ele não trava nada/.test(q.txt));
  check('busca só as travas abertas de hoje daquela loja', pedidos.some(x => /loja=eq\.BANGU/.test(x) && x.includes('dia=eq.' + HOJE) && /resolvido_em=is\.null/.test(x)), pedidos);
  await p.click('#gn-tm-ok');
  check('OK fecha o quadro e deixa a pílula 🔒 2', !(await quadro(p)) && (await p.textContent('#gn-travas-mestre-pilula')) === '🔒 2');
  await p.click('#gn-travas-mestre-pilula');
  await p.waitForSelector('#gn-travas-mestre');
  check('a pílula reabre o quadro', /travada agora em 2 pontos/.test((await quadro(p)).txt));
  await p.click('#gn-tm-ok');

  // ── 2. Troca de loja na mesma tela ──
  await p.evaluate(() => localStorage.setItem('gn_last_loja', JSON.stringify({ loja: 'CAXIAS', ts: Date.now() })));
  await p.waitForFunction(() => { const e = document.getElementById('gn-travas-mestre'); return e && e.getAttribute('data-vazio') === '1'; }, null, { timeout: 6000 }).catch(() => {});
  q = await quadro(p);
  check('trocou pra Caxias (sem trava): aviso verde "nenhuma trava registrada hoje" e a pílula some', q && q.vazio && /Caxias: nenhuma trava registrada hoje/.test(q.txt) && !(await p.$('#gn-travas-mestre-pilula')), q);
  const nAntes = pedidos.length;
  await p.evaluate(() => localStorage.setItem('gn_last_loja', JSON.stringify({ loja: 'MAGLIA', ts: Date.now() })));
  await p.waitForTimeout(2600);
  check('Maglia: não busca nem mostra nada', pedidos.length === nAntes && !(await p.$('#gn-travas-mestre:not([data-vazio])')));
  await p.evaluate(() => localStorage.setItem('gn_last_loja', JSON.stringify({ loja: 'BANGU', ts: Date.now() })));
  await p.waitForFunction(() => { const e = document.getElementById('gn-travas-mestre'); return e && !e.getAttribute('data-vazio'); }, null, { timeout: 6000 }).catch(() => {});
  check('voltou pra Bangu na mesma tela: mostra de novo', /travada agora em 2 pontos/.test(((await quadro(p)) || {}).txt || ''));

  // ── 3. Outro app da mesma loja logo depois: não repete ──
  // (file:// perde armazenamento na recarga — ver recarregarPreservando em _env.js; aqui o
  // sessionStorage também precisa voltar, é nele que mora o "já mostrei esta loja")
  const ss = await p.evaluate(() => sessionStorage.getItem('gn_travas_mestre_v1'));
  await p.addInitScript(v => { try { if (v) sessionStorage.setItem('gn_travas_mestre_v1', v); } catch (e) {} }, ss);
  await CAMINHOS.recarregarPreservando(p); await p.waitForFunction(() => !!window.gnTravasMestre); await p.waitForTimeout(1500);
  check('abrir outro app da mesma loja em menos de 20 min não repete o quadro', !(await quadro(p)));

  // ── 4. Gerente: nada ──
  const ctxG = await novoCtx('gerente', 'BANGU');
  const nG = pedidos.length;
  const pg = await abrir(ctxG); await pg.waitForTimeout(2500);
  check('gerente não vê o quadro nem busca o registro', !(await quadro(pg)) && pedidos.length === nG);

  check('o quadro não grava nada (nenhum POST/PATCH)', escritas.length === 0, escritas);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
