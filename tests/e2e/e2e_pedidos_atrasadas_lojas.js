// 25/12/2026 — Pedidos: Maglia e loja inativa fora do AVISO de entregas atrasadas (faixa, número da
// aba e WhatsApp). A lista de Provisões não muda e nada é gravado. Loja reativada volta sozinha.
// Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const PEDIDOS = process.env.ARQ_PEDIDOS || CAMINHOS.pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

const prov = (id, loja) => ({ id, loja_slug: loja, catalogo_id: 'c1', fornecedor: 'FORN ' + loja.toUpperCase(), status: 'AGUARDANDO', data_entrega: '2026-12-10', data_entrega_fim: null, qtd_prevista: 2, valor_previsto: 10, semana_inicio: '2026-12-07', gn_catalogo: { produto: 'ITEM', und: 'CX' } });
const PROVS = [prov(1, 'bangu'), prov(2, 'maglia'), prov(3, 'campo_grande'), prov(4, 'caxias'), prov(5, 'maglia')];
const INATIVA = [{ loja_slug: 'campo_grande', ativa: false, desde: '2026-12-10', motivo: 'x' }];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  async function abrir({ provs = PROVS, status = INATIVA, copia = INATIVA, demora = 0 } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-22T15:00:00');
    const gravou = [];
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = decodeURIComponent(q.url());
      if (q.method() !== 'GET' && !u.includes('/rpc/')) gravou.push(q.method() + ' ' + u);
      let b = [];
      if (u.includes('/gn_provisoes')) b = provs;
      if (u.includes('/gn_lojas_status')) { b = status; if (demora) await new Promise(z => setTimeout(z, demora)); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
    });
    await ctx.addInitScript(c => {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', ts: Date.now(), cargo: 'mestre', permissoes: { master: true, pedidos: true } }));
      if (c) localStorage.setItem('gn_lojas_status_v1', JSON.stringify(c));
      window.open = () => null;
    }, copia);
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + PEDIDOS);
    await page.waitForFunction(() => { try { return typeof setTab === 'function' && getComputedStyle(document.getElementById('app')).display !== 'none' && !!S.tab; } catch (e) { return false; } }, null, { timeout: 20000 });
    await page.waitForTimeout(700); // a abertura termina de desenhar a aba Pedido
    await page.evaluate(() => { setTab('provisoes'); });
    await page.waitForFunction(() => !!document.querySelector('#content') && !document.querySelector('#content .spin'), null, { timeout: 15000 });
    await page.waitForTimeout(200);
    return { ctx, page, erros, gravou };
  }
  const ver = page => page.evaluate(() => {
    const t = document.getElementById('content').innerText, m = t.match(/🚨 (\d+) entregas? atrasada/);
    const b = document.querySelector('[data-tab="provisoes"] .badge-atrasadas');
    return { faixa: m ? +m[1] : 0, num: b ? +b.textContent : 0, slugs: S.provisoesAtrasadas.map(p => p.loja_slug).sort().join(), msg: gerarMsgAlertaEntregaPedidos(), lista: S.provisoes.length, texto: t };
  });

  let a = await abrir(); let v = await ver(a.page);
  check('a faixa conta só Bangu e Caxias (2, e não 5)', v.faixa === 2 && v.slugs === 'bangu,caxias', v.slugs);
  check('o número na aba é o mesmo', v.num === 2, v.num);
  check('a mensagem do WhatsApp fala das duas e não da Maglia nem de Campo Grande', /BANGU/.test(v.msg) && /CAXIAS/.test(v.msg) && !/MAGLIA|CAMPO/i.test(v.msg) && /\*2 entregas atrasadas/.test(v.msg), v.msg);
  check('a lista de Provisões continua com as 5', v.lista === 5, v.lista);
  check('nada foi gravado', !a.gravou.filter(g => g.includes('gn_provisoes')).length, a.gravou);
  check('sem erro na página', !a.erros.length, a.erros);
  await a.ctx.close();

  a = await abrir({ status: [], copia: null }); v = await ver(a.page);
  check('Campo Grande reativada volta ao aviso; a Maglia não', v.slugs === 'bangu,campo_grande,caxias' && v.faixa === 3 && v.num === 3, v);
  await a.ctx.close();

  a = await abrir({ copia: null, demora: 4000 }); v = await ver(a.page);
  check('aparelho novo, status ainda não chegou: só a Maglia sai', v.faixa === 3, v.slugs);
  await a.page.waitForFunction(() => gnLojaInativa('campo_grande'), null, { timeout: 15000 });
  v = await ver(a.page);
  check('quando o status chega, faixa e número se corrigem sozinhos', v.faixa === 2 && v.num === 2 && v.slugs === 'bangu,caxias', v);
  await a.ctx.close();

  a = await abrir({ provs: [prov(2, 'maglia'), prov(3, 'campo_grande')] }); v = await ver(a.page);
  check('só as duas atrasadas: sem faixa, sem número, sem mensagem', v.faixa === 0 && v.num === 0 && v.msg === '' && v.lista === 2, v);
  check('sem erro na página', !a.erros.length, a.erros);
  await a.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
