// Relatórios em PDF no celular (11/12/2026). Dono: "a letra acaba ficando pequena, é possível
// aumentar pra ficar mais visível, mas que caiba na tela" + "pode valer pra todos os relatórios".
// Sem <meta viewport> o celular montava a página a 980px e encolhia tudo. Agora:
//  - todo relatório (gnRelatorioHtml) é montado a 620px no celular → letra ~1,6× maior;
//  - tabela larga não é cortada: a página alarga até o conteúdo caber;
//  - computador ignora (largura da janela), como antes;
//  - Bloqueios sai em cartões, 2 por linha, pra caber em ~1 tela (vira print pros grupos).
const CAMINHOS = require('../_env');
const { chromium, devices } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const CFG = process.env.ARQ_CFG || CAMINHOS.pub('gn-lojas-config.js');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const T = (d, h) => new Date(d + 'T' + h + ':00-03:00').toISOString();
const ROWS = [
  { loja: 'CAXIAS', tipo: 'vendidos', dia: '2026-12-07', hard: true, primeiro_em: T('2026-12-07', '11:00'), resolvido_em: T('2026-12-07', '13:30') },
  { loja: 'CAXIAS', tipo: 'carnes', dia: '2026-12-08', hard: false, primeiro_em: T('2026-12-08', '22:00'), resolvido_em: null },
  { loja: 'CAXIAS', tipo: 'vendidos', dia: '2026-12-11', hard: false, primeiro_em: T('2026-12-11', '08:00'), resolvido_em: null },
  { loja: 'BANGU', tipo: 'caixa', dia: '2026-12-09', hard: false, primeiro_em: T('2026-12-09', '09:00'), resolvido_em: T('2026-12-09', '09:05') },
  { loja: 'BANGU', tipo: 'abertura', dia: '2026-12-09', hard: false, primeiro_em: T('2026-12-09', '09:00'), resolvido_em: T('2026-12-09', '09:45') },
  { loja: 'PEDREIRA', tipo: 'abertura', dia: '2026-12-10', hard: false, primeiro_em: T('2026-12-10', '08:00'), resolvido_em: T('2026-12-10', '09:00') },
  // semana anterior (30/11): Caxias 1, Bangu 3 → setas
  { loja: 'CAXIAS', tipo: 'vendidos', dia: '2026-12-01', hard: false, primeiro_em: T('2026-12-01', '08:00'), resolvido_em: T('2026-12-01', '09:00') },
  { loja: 'BANGU', tipo: 'caixa', dia: '2026-12-01', hard: false, primeiro_em: T('2026-12-01', '08:00'), resolvido_em: T('2026-12-01', '09:00') },
  { loja: 'BANGU', tipo: 'carnes', dia: '2026-12-02', hard: false, primeiro_em: T('2026-12-02', '08:00'), resolvido_em: T('2026-12-02', '09:00') },
  { loja: 'BANGU', tipo: 'abertura', dia: '2026-12-03', hard: false, primeiro_em: T('2026-12-03', '08:00'), resolvido_em: T('2026-12-03', '09:00') },
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  // ── 1. Bloqueios: o PDF sai em cartões ──
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-11T14:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  const r = await page.evaluate(async (ROWS) => {
    const out = {}; const pdfs = [];
    window.gnFetchJson = async (url, h, nome, fb) => nome === 'bloqueios:registro' ? JSON.parse(JSON.stringify(ROWS)) : (fb === undefined ? [] : fb);
    window.gnRelatorioPDF = (o) => pdfs.push(o);
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    _dashPer = 'sem'; _dashWoff = 0;
    _setDashTab('bloqueios');
    for (let i = 0; i < 40 && !document.querySelector('.bloq-loja'); i++) await new Promise(r => setTimeout(r, 100));
    gerarPDFBloqueios(); out.pdf = pdfs.pop() || null;
    out.html = out.pdf ? gnRelatorioHtml(out.pdf, false) : '';
    return out;
  }, ROWS);
  const o = r.pdf || {};
  check('PDF dos Bloqueios vem em cartões (html próprio, não texto corrido)', typeof o.html === 'string' && /class="bq-row"/.test(o.html), o.texto && o.texto.slice(0, 200));
  const cards = (o.html || '').match(/class="bq-h"><b>[^<]*/g) || [];
  check('um cartão por loja com caso, do maior pro menor (Caxias 3 · Bangu 2 · Pedreira 1)', cards.map(c => c.replace(/.*<b>/, '')).join('|') === '1º Caxias|2º Bangu|3º Pedreira', cards);
  check('2 cartões por linha (.bq-row) — 3 lojas = 2 linhas', ((o.html || '').match(/class="bq-row"/g) || []).length === 2);
  check('tipos e tempos no cartão (Vendidos do dia 2 · Caixa 1)', /Vendidos do dia<\/span><b>2<\/b>/.test(o.html || '') && /<b>1<\/b><span class="bq-m">5 min/.test(o.html || ''), (o.html || '').slice(0, 1500));
  check('"travada agora" só no cartão da Caxias', ((o.html || '').match(/travada agora/g) || []).length === 1 && /Caxias[\s\S]*travada agora[\s\S]*Bangu/.test(o.html || ''));
  check('tendência no cartão: Caxias ▲ +2, Bangu ▼ -1 e a legenda diz com que semana compara', /▲ \+2/.test(o.html || '') && /▼ -1/.test(o.html || '') && /vs 30\/11/.test(o.html || ''));
  check('lojas sem bloqueio listadas no fim (Norte Shopping) e Maglia fora', /Sem bloqueio:[^<]*Norte/.test(o.html || '') && !/Maglia/.test(o.html || ''));
  check('KPIs continuam (6 casos na semana · mais travou Caxias)', o.kpis && o.kpis[0].valor === '6' && o.kpis[2].valor === 'Caxias', o.kpis);
  await ctx.close();

  // ── 2. No celular: página montada a 620px, nada cortado ──
  const cel = await browser.newContext({ ...devices['Pixel 7'] });
  const pc = await cel.newPage(); pc.on('pageerror', e => erros.push(String(e.message)));
  const medir = async (html) => { await pc.setContent(html); await pc.waitForTimeout(80);
    return pc.evaluate(() => ({ w: innerWidth, sw: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight })); };
  const mBloq = await medir(r.html);
  check('celular: Bloqueios montado a 620px (antes 980 → letra ~1,6× maior)', mBloq.w === 620, mBloq);
  check('celular: Bloqueios não estoura a largura', mBloq.sw <= mBloq.w, mBloq);
  const htmlDe = (opts) => pc.evaluate(async ([cfg, opts]) => {
    if (!window.gnRelatorioHtml) { const s = document.createElement('script'); s.textContent = cfg; document.head.appendChild(s); }
    return gnRelatorioHtml(opts, false);
  }, [require('fs').readFileSync(CFG, 'utf8'), opts]);
  await pc.setContent('<html><body></body></html>');
  const hTexto = await htmlDe({ titulo: 'Caixa — semana', texto: 'CAIXA\nBangu: R$ 1.000\n   Dinheiro: R$ 300\nCaxias: R$ 900', kpis: [{ label: 'Total', valor: 'R$ 1.900' }] });
  const mTexto = await medir(hTexto);
  check('celular: relatório de texto (todos) também montado a 620px', mTexto.w === 620 && mTexto.sw <= 620, mTexto);
  await pc.setContent('<html><body></body></html>');
  const linhas = '<tr>' + Array.from({ length: 7 }, (_, i) => `<td style="padding:4px 10px;white-space:nowrap">Coluna larga ${i + 1}</td>`).join('') + '</tr>';
  const hTab = await htmlDe({ titulo: 'Painel', html: `<table><tbody>${linhas}</tbody></table>` });
  await pc.setContent(hTab); await pc.waitForTimeout(300);
  const mTab = await pc.evaluate(() => ({ w: innerWidth, sw: document.documentElement.scrollWidth }));
  check('celular: tabela larga não é cortada — a página alarga até caber', mTab.w > 620 && mTab.sw <= mTab.w + 1, mTab);
  await cel.close();

  // ── 3. Computador: ignora (largura da janela) ──
  const pcx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const pd = await pcx.newPage();
  await pd.setContent(r.html); await pd.waitForTimeout(50);
  const mPc = await pd.evaluate(() => innerWidth);
  check('computador: a página usa a largura da janela, como antes', mPc === 1280, mPc);
  await pcx.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
