// "No Nova América, no app Caixa, estão tentando fechar o caixa, mas falta o couvert. Eu entrei
//  pelo cel e coloquei, porém mesmo após atualizar a página não tá indo." (29/11/2026)
// Causa: o caixa travado era o de SÁBADO (28/11), fechado na manhã de domingo; o botão
// "Abrir Check-list › Banda" abria a Banda de HOJE e o couvert ia pro dia errado (ou travava
// porque o show de hoje ainda não tinha começado). O link agora leva ?data= e o Check-list
// abre a Banda naquele dia. Sem a data, continua abrindo em hoje.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const fs = require('fs');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (extra !== undefined && !c ? '  → ' + JSON.stringify(extra).slice(0, 300) : '')); c ? ok++ : falhou++; };
const TRIOS = [
  { id: 't1', data: '2026-11-28', loja: 'nova_america', artista: 'Trio Silvas do Forró', horario_inicio: '13:00', horario_fim: '17:00', presenca_confirmada: true, banda_nao_veio: false, couver_qtd: 0, couver_valor: 0, couver_lancado_em: null },
  { id: 't2', data: '2026-11-28', loja: 'nova_america', artista: 'Trio Amigos do Forro', horario_inicio: '19:00', horario_fim: '23:00', presenca_confirmada: false, banda_nao_veio: false, couver_qtd: 0, couver_valor: 0, couver_lancado_em: null },
  { id: 't3', data: '2026-11-29', loja: 'nova_america', artista: 'Trio Luiz e os Sorrisos', horario_inicio: '13:00', horario_fim: '17:00', presenca_confirmada: false, banda_nao_veio: false, couver_qtd: 0, couver_valor: 0, couver_lancado_em: null },
];

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  async function abrirChk(query) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-11-29T09:28:00');
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      if (/gn_trios_agenda/.test(u) && r.request().method() === 'GET') {
        const d = (u.match(/data=eq\.([\d-]+)/) || [])[1];
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(TRIOS.filter(t => !d || t.data === d)) });
      }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    const page = await ctx.newPage();
    const erros = []; page.on('pageerror', e => erros.push(String(e)));
    await page.addInitScript(() => {
      localStorage.clear(); sessionStorage.clear();
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 9, nome: 'Gerente NA', cargo: 'gerente', loja: 'NOVA AMERICA', permissoes: { checklist: true }, ts: Date.now() }));
      localStorage.setItem('gn_nav_loja', JSON.stringify({ loja: 'NOVA AMERICA', ts: Date.now() }));
    });
    await page.goto('file://' + CHK + query);
    await page.waitForFunction(() => { try { return typeof switchTab === 'function' && typeof _carregarBandaHoje === 'function'; } catch (e) { return false; } }, { timeout: 30000 });
    await page.waitForTimeout(2500);
    return { ctx, page, erros };
  }
  const ler = p => p.evaluate(() => ({ data: state.data, aba: _activeTab, input: (document.getElementById('data-dia-atual') || {}).value,
    trios: (_triosHojeRecords || []).map(r => r.artista), card: ((document.getElementById('banda-hoje-card') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 300) }));

  const a = await abrirChk('?tab=banda&data=2026-11-28');
  const r0 = await ler(a.page);
  check('link do Caixa de 28/11 (aberto domingo 9h28): o Check-list vai pra 28/11', r0.data === '2026-11-28' && r0.input === '2026-11-28', r0);
  // Aqui os mocks vazios deixam o app com pendências essenciais que travam a troca de aba
  // (isso é de propósito no app). Sem elas, o mesmo link cai na Banda:
  await a.page.evaluate(async () => { _pendenciasEssenciaisAtivas.length = 0; await _abrirAbaPorLink(); await new Promise(r => setTimeout(r, 800)); });
  const r = await ler(a.page);
  check('e abre a aba Banda com os trios de SÁBADO (não o de hoje)', r.aba === 'banda' && r.trios.join('|') === 'Trio Silvas do Forró|Trio Amigos do Forro', r);
  check('sem erro de JS', a.erros.length === 0, a.erros);
  await a.ctx.close();

  const b = await abrirChk('?tab=banda');
  await b.page.evaluate(async () => { _pendenciasEssenciaisAtivas.length = 0; await _abrirAbaPorLink(); await new Promise(r => setTimeout(r, 800)); });
  const r2 = await ler(b.page);
  check('sem data no link: continua em hoje (29/11), com o trio de hoje', r2.data === '2026-11-29' && r2.aba === 'banda' && r2.trios.join() === 'Trio Luiz e os Sorrisos', r2);
  await b.ctx.close();

  const c = await abrirChk('?tab=banda&data=2026-12-05');
  const r3 = await ler(c.page);
  check('data do futuro no link é ignorada (fica em hoje)', r3.data === '2026-11-29', r3);
  await c.ctx.close();

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
