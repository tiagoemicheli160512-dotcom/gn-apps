// Tons de metal no RH (gn-metal.js, data-app="rh", 2027).
// Pedido do Tiago (31/12/2026), depois do Painel, da Home, do Lojas e do Check-list: "Tem como expandir pra todos ?". Cobra:
//  - quem não escolher o metal não vê diferença: no claro e no escuro a tela é igual ponto a ponto com e sem as regras;
//  - o botão 🌙 abre a escolha dos 4 tons; quem já escolheu em outro app abre no mesmo tom, antes da primeira pintura;
//  - nas 13 abas, no celular e no computador, nenhum texto fica ilegível por causa do metal nem da cor única;
//  - brilho só nos números; imprimir sai sem metal; escolher cor não grava nada; nenhum erro de JavaScript.
// Contraprova: contra o RH anterior (ARQ_RH=public/_base_gn-rh.html) falha: não existe gnTema.escolher. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { MEDIDOR } = require('../fixtures/medidor_contraste');
const COR = require('../fixtures/metal_cor');
const { busca } = require('../fixtures/rh_dados');
const RH = process.env.ARQ_RH || CAMINHOS.pub('gn-rh.html');
const SB = require('fs').readFileSync(require('path').join(CAMINHOS.FIXTURES || __dirname + '/../fixtures', 'supabase.min.js'), 'utf8');
const FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 900)); };
const TONS = ['claro', 'escuro', 'metal-claro', 'metal-escuro'];
const ABAS = ['operacoes', 'auditoria', 'financeiro', 'comparativo', 'despesas', 'vencimentos', 'avarias', 'rh', 'admissoes', 'ferias', 'dossie', 'documentos', 'guia'];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, h, guarda) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: w < 768 });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
    const escritas = [], erros = [];
    await ctx.route('**/rest/v1/**', r => { const q = r.request();
      if (!/GET|HEAD/.test(q.method())) { escritas.push(q.method() + ' ' + q.url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); }
      const d = busca(q.url()), um = /pgrst\.object/.test(q.headers().accept || '');
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${d.length}/${d.length}` }, body: JSON.stringify(um ? d[0] || null : d) }); });
    await ctx.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }));
    await ctx.addInitScript(g => { try { localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.removeItem('gn_rh_pc'); localStorage.removeItem('gn_rh_menu');
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', cargo: 'mestre', ts: Date.now(), permissoes: { rh: true } }));
      Object.keys(g).forEach(k => localStorage.setItem(k, g[k])); } catch (e) {}
      new MutationObserver((_, o) => { if (document.body) { window.__aoNascer = document.documentElement.getAttribute('data-acabamento'); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso{display:none!important}*{transition:none!important;animation:none!important}'; document.head.appendChild(s); }); }, guarda || {});
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + RH);
    await page.waitForFunction(() => { try { return !!window._rhCentral && !!gnTema.escolher && !document.getElementById('app').classList.contains('hidden') && document.getElementById('content').children.length > 0 && !document.querySelector('#content .spin'); } catch (e) { return false; } }, null, { timeout: 15000 });
    await page.waitForTimeout(400);
    return { ctx, page, erros, escritas };
  }
  const ir = async (page, a) => { await page.evaluate(a => { setTab(a); document.getElementById('content').scrollTop = 0; }, a); await page.waitForFunction(() => !document.querySelector('#content .spin'), null, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(80); };

  await Promise.all([[390, 844], [1366, 768]].map(async ([w, h]) => {
    const n = w + ' px: ';
    { // 1. sem escolher, nada muda
      const { ctx, page, erros } = await abrir(w, h);
      for (const t of ['claro', 'escuro']) { await page.evaluate(t => gnTema.aplicar(t), t);
        for (const a of ['operacoes', 'rh', 'vencimentos']) { await ir(page, a);
          let igual = false; for (let v = 0; v < 5 && !igual; v++) { if (v) await page.waitForTimeout(300);
            const com = await page.screenshot({ caret: 'hide' }); await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = true; }); const sem = await page.screenshot({ caret: 'hide' });
            await page.evaluate(() => { document.getElementById('gn-metal-css').disabled = false; }); igual = Buffer.compare(com, sem) === 0; }
          check(n + t + ', ' + a + ': igual ponto a ponto para quem não escolheu', igual); } }
      check(n + 'abrir o app não grava escolha', await page.evaluate(() => localStorage.getItem('gn_acabamento') === null));
      await page.click('[data-botao-tema]:visible');
      const ops = await page.$$eval('#gn-tons [data-tom]', l => l.map(b => b.textContent.trim()));
      check(n + 'o botão de sempre abre os 4 tons', ops.join() === 'Claro,Escuro,Metal claro,Metal escuro', ops);
      await page.click('#gn-tons [data-tom="metal-escuro"]'); await page.click('#gn-tons .fecha');
      check(n + 'metal escuro vale na hora e fica guardado', await page.evaluate(() => gnTema.tom() === 'metal-escuro' && localStorage.getItem('gn_acabamento') === 'metal' && localStorage.getItem('gn_tema') === 'escuro'));
      check(n + 'nenhum erro na troca', !erros.length, erros); await ctx.close();
    }
    { // 2. metal escolhido (em outro app ou aqui)
      const { ctx, page, erros, escritas } = await abrir(w, h, { gn_tema: 'escuro', gn_acabamento: 'metal' });
      check(n + 'quem já escolheu em outro app abre no metal, antes da primeira pintura', await page.evaluate(() => window.__aoNascer) === 'metal');
      const piorou = [], fracoCor = [];
      for (const a of ABAS) { await ir(page, a); const r = {};
        for (const t of TONS) { await page.evaluate(t => gnTema.escolher(t), t); r[t] = await page.evaluate(MEDIDOR);
          if (FOTOS && /metal/.test(t)) await page.screenshot({ path: FOTOS + '/rh-' + a + '-' + t + '-' + w + '.png' }); }
        if (FOTOS) for (const [t, d] of [['metal-escuro', 'laranja'], ['metal-claro', 'laranja']]) { await page.evaluate(([t, d]) => { gnTema.escolher(t); gnTema.destaque(d); }, [t, d]); await page.screenshot({ path: FOTOS + '/rh-' + a + '-' + t + '-' + d + '-' + w + '.png' }); await page.evaluate(() => gnTema.destaque('')); }
        for (const t of ['claro', 'escuro']) { const tem = new Set(r[t].map(x => x.txt)); r['metal-' + t].filter(x => !tem.has(x.txt)).forEach(x => piorou.push([a, t, x.txt, x.cor, x.fundo, x.r])); }
        await COR.medir(page, a, r, fracoCor); }
      check(n + 'nenhum texto ficou ilegível por causa do metal, em 13 abas', !piorou.length, piorou.slice(0, 8));
      check(n + 'nem com botões e números numa cor só', !fracoCor.length, fracoCor.slice(0, 8));
      await ir(page, 'operacoes'); await COR.conferir(page, check, n); await page.evaluate(() => gnTema.escolher('metal-claro'));
      const v = await page.evaluate(() => { const g = q => { const e = document.querySelector(q); return e ? getComputedStyle(e).backgroundImage : ''; }; return { num: g('.stat'), lista: g('.loja-card') + g('.card'), sobra: document.documentElement.scrollWidth - innerWidth }; });
      check(n + 'brilho nos números; cartão de loja liso; nada passa da largura', /conic/.test(v.num) && !/conic/.test(v.lista) && v.sobra <= 0, v);
      await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); const imp = await page.evaluate(() => document.documentElement.getAttribute('data-acabamento')); await page.evaluate(() => dispatchEvent(new Event('afterprint')));
      check(n + 'imprimir sai sem metal e volta depois', imp === null && await page.evaluate(() => document.documentElement.getAttribute('data-acabamento')) === 'metal');
      const antes = escritas.length; for (const t of TONS) await page.evaluate(t => gnTema.escolher(t), t); await page.waitForTimeout(800);
      check(n + 'escolher a cor não grava nada no banco, nenhum erro', escritas.length === antes && !erros.length, [escritas, erros]);
      await ctx.close();
    }
  }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
