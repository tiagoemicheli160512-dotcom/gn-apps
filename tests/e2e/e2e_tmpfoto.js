// Check-list › Escala — o nome do setor tem que dar pra ler (23/12/2026).
// O cabeçalho "🏷 COZINHA — N FUNC." (Semanal e Diária) e o selo do setor (Mensal) usavam
// var(--ouro,#F5D98A): --ouro não existe, então valia o amarelo claro do tema escuro, sobre
// branco (~1,3:1). Agora é a cor do texto (--t1), a mesma do cabeçalho "Sem Setor".
// Mede o contraste do que está na tela nos três modos, nos temas claro e escuro: mínimo 4,5:1.
// Contraprova: com o arquivo de antes, os três modos do tema claro falham.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

const medir = page => page.evaluate(() => {
  const num = c => (String(c || '').match(/[\d.]+/g) || []).map(Number);
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  // Fundo somado de baixo pra cima: a faixa do setor é um amarelo quase transparente.
  const fundo = el => { const pilha = []; for (let n = el; n; n = n.parentElement) pilha.push(num(getComputedStyle(n).backgroundColor));
    return pilha.reverse().reduce((b, c) => { if (c.length < 3) return b; const a = c.length > 3 ? c[3] : 1; return [0, 1, 2].map(i => c[i] * a + b[i] * (1 - a)); }, [255, 255, 255]); };
  const tela = document.getElementById('escala-container');
  return [...tela.querySelectorAll('div, span')].filter(e => !e.children.length && /^(🏷 )?(Cozinha|Garçom)/i.test(e.textContent.trim()) && e.getClientRects().length).map(e => {
    const a = lum(num(getComputedStyle(e).color)), b = lum(fundo(e));
    return { txt: e.textContent.trim().slice(0, 30), r: +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2) };
  });
});

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-22T15:00:00-03:00');
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  let linhas = [];
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/gn_comissoes\?/.test(r.request().url()) && r.request().method() === 'GET' ? linhas : []) }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + CHK);
    try { await CAMINHOS.esperarApp(page, ['state', '_pendenciasEssenciaisAtivas', 'comissoesWD', 'escalaModo'], ['switchTab', 'initAllStates', 'loadComissoesData', 'setEscalaModo']); break; }
    catch (e) { if (t >= 4) throw e; }
  }
  const idx = await page.evaluate(() => { try { hideLogin(); } catch (e) {} LOJA = 'Pedreira'; state.data = '2026-12-22'; state.semanaInicio = '2026-12-21'; _pendenciasEssenciaisAtivas = []; initAllStates(); return comissoesSemIdx('2026-12-21'); });
  const dias = ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'FOLGA'];
  // Pessoas inventadas (o repositório é público).
  linhas = [{ all_data: { [String(idx)]: { funcs: [{ nome: 'Ana Teste Um', setor: 'Garçom', turno: 'NOITE', horario: '15:00-22:00', dias }, { nome: 'Bia Teste Dois', setor: 'Cozinha', turno: 'MANHÃ', horario: '08:00-16:00', dias }], brutos: [0, 0, 0, 0, 0, 0, 0] } } }];
  await page.evaluate(async () => { await loadComissoesData(); switchTab('escala', null); });
  await page.evaluate(() => { document.querySelectorAll('body > div').forEach(d => { const cs = getComputedStyle(d); if (cs.position === 'fixed' && parseInt(cs.zIndex) >= 900) d.style.setProperty('display', 'none', 'important'); }); setEscalaModo('semanal'); });
  await page.waitForTimeout(300);
  const x = (await page.screenshot({ type: 'jpeg', quality: 45 })).toString('base64');
  for (let i = 0, k = 0; i < x.length; i += 340, k++) console.log('FT setor ' + k + ' ' + x.slice(i, i + 340));
  process.exit(1);
  for (const tema of ['claro', 'escuro']) {
    await page.evaluate(t => { t === 'escuro' ? document.documentElement.setAttribute('data-tema', 'escuro') : document.documentElement.removeAttribute('data-tema'); }, tema);
    for (const modo of ['semanal', 'diaria', 'mensal']) {
      await page.evaluate(m => setEscalaModo(m), modo);
      let m = []; for (let i = 0; i < 30 && m.length < 2; i++) { await page.waitForTimeout(100); m = await medir(page); }
      check(`tema ${tema}, ${modo}: os dois setores aparecem e dão pra ler (4,5:1 ou mais)`, m.length >= 2 && m.every(x => x.r >= 4.5), JSON.stringify(m));
    }
  }
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})().catch(err => { console.log('FALHOU: ' + (err && err.stack || err)); process.exit(1); });
