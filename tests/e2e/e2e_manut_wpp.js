// WhatsApp da Manutenção com todas as lojas (28/12/2026): nada falta, manutenção e utensílios em mensagens separadas,
// cada uma curta o bastante para chegar inteira; uma loja só continua indo direto numa mensagem. O PDF não muda.
// Contraprova: ARQ_MANUT=<versão antiga> falha.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const MANUT = process.env.ARQ_MANUT ? require('path').resolve(process.env.ARQ_MANUT) : CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const HOJE = '2026-12-24', L = 'Utensílio / Louça', TETO = 3600, TETO_URL = 8000;
let seq = 1;
const C = (d, x) => ({ id: seq++, descricao: d, setor: 'Cozinha', tipo: 'Estrutura', status: 'Pendente', prioridade: 'Normal', ...x });
const U = (d, q, x) => ({ id: seq++, descricao: d, qtd: q, situacao: 'Quebrou', setor: 'Salão', tipo: L, status: 'Pendente', prioridade: 'Normal', ...x });
const LOJAS = ['Bangu', 'Boulevard', 'Guarulhos', 'Itaquera', 'Norte Shopping', 'Nova América', 'Pedreira', 'Rancho', 'São Gonçalo'];
const ROWS = LOJAS.map((loja, i) => {
  const m = [];
  for (let k = 0; k < 4; k++) m.push(C(`Conserto ${i}-${k}: infiltração na parede da câmara fria, água pingando perto do quadro de luz 🚨`, k === 2 ? { prioridade: 'Urgente' } : k === 3 ? { status: 'Em andamento', observacao: `Peça pedida ${i}` } : {}));
  for (let k = 0; k < 14; k++) m.push(U(`Peça número ${k} da loja ${i}`, k + 1));
  return { loja, data_operacao: HOJE, manutencao: m };
});
ROWS[0].manutencao.push(U('Copo refrigerante', 2), U('copo  Refrigerante', 3, { setor: 'Copa/Bar', motivo: 'Quebrou na lavagem' }), U('Copo refrigerante', 1, { situacao: 'Faltando' }), U('', 0), U('Travessa', 0),
  C('', {}), C('Porta\nde vidro\nsolta'), U('Prato já resposto', 4, { status: 'Resolvido', resolved_at: HOJE + 'T12:00:00' }));
// Uma loja que sozinha passa de uma mensagem
for (let k = 0; k < 60; k++) ROWS[5].manutencao.push(U(`Louça avulsa bem comprida número ${k} do salão`, 1));
ROWS.push({ loja: 'Campo Grande', data_operacao: '2026-11-30', manutencao: [C('Inativa não entra')] });

async function abrir(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w, height: 780 }, timezoneId: 'America/Sao_Paulo', isMobile: o.w < 768, hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T15:00:00');
  const perm = o.cargo === 'mestre' ? { master: true, manutencao: true } : { manutencao: true };
  await ctx.addInitScript(([loja, cargo, perm, semShare]) => {
    localStorage.setItem('gn_manut_v1', JSON.stringify({ id: 7, nome: 'Teste', cargo, loja, permissoes: perm, ts: Date.now() }));
    localStorage.setItem('gn_aviso_guia_v1', '1');
    localStorage.setItem('gn_mn_menu', 'novo'); localStorage.setItem('gn_mn_folha', 'nova');
    window.__env = []; window.__wa = []; window.__cola = []; window.__cancela = false;
    window.open = u => { window.__wa.push(decodeURIComponent(String(u).split('text=')[1] || '')); return null; };
    const def = (k, v) => Object.defineProperty(navigator, k, { value: v, configurable: true });
    def('canShare', semShare ? undefined : () => true);
    def('share', semShare ? undefined : d => { if (window.__cancela) return Promise.reject(new DOMException('x', 'AbortError')); window.__env.push(d.text); return Promise.resolve(); });
    def('clipboard', { writeText: t => { window.__cola.push(t); return Promise.resolve(); } });
  }, [o.loja, o.cargo, perm, !!o.semShare]);
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), dar = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_usuarios_publico/.test(u)) return dar([{ nome: 'Teste', cargo: o.cargo, loja: o.loja, permissoes: perm }]);
    if (/rpc\/gn_manut_chamados/.test(u)) { const l = JSON.parse(r.request().postData() || '{}').p_loja; return dar({ rows: ROWS.filter(x => !l || x.loja === l), inicios: [], resolvidos: [] }); }
    if (/gn_lojas_status/.test(u)) return dar([{ loja_slug: 'campo_grande', ativa: false }]);
    return dar([]);
  });
  const page = await ctx.newPage(); page.on('dialog', d => d.dismiss());
  page.erros = []; page.on('pageerror', e => page.erros.push(String(e.message || e)));
  await page.goto('file://' + MANUT);
  await page.waitForFunction(() => { try { return S.usuario && /pendente/.test(document.getElementById('hdr-sub').textContent); } catch (e) { return false; } }, null, { timeout: 20000 });
  await page.evaluate(async () => { GN_LOJAS.find(l => l.chkKey === 'Campo Grande').inativa = true; await setFiltro('Relatórios'); });
  return { ctx, page };
}
const botao = '.wpp-btn[onclick="gerarRelatorioWpp()"]';

async function todas(browser, w) {
  const { ctx, page } = await abrir(browser, { loja: 'GERAL', cargo: 'mestre', w });
  await page.click(botao); await page.waitForSelector('#mnw-veu.on', { timeout: 5000 });
  const n = await page.locator('#mnw-veu .mnw-msg').count();
  check(w + ' px: todas as lojas abre a folha com as mensagens, sem mandar sozinho', n > 2 && (await page.evaluate(() => __env.length + __wa.length)) === 0, n);
  for (let i = 0; i < n; i++) await page.locator('#mnw-veu .mnw-env').nth(i).click();
  await page.waitForFunction(q => document.querySelectorAll('#mnw-veu .mnw-msg.foi').length === q, n, { timeout: 5000 });
  const t = await page.evaluate(() => __env);
  check(w + ' px: um toque manda uma mensagem, e cada uma fica marcada', t.length === n, t.length);
  if (w === 360) {
    const man = t.filter(x => x.startsWith('🔧 *MANUTENÇÃO*')), lou = t.filter(x => x.startsWith('🍽️ *UTENSÍLIOS E LOUÇA*'));
    const M = man.join('\n'), U_ = lou.join('\n'), itens = ROWS.filter(r => r.loja !== 'Campo Grande').flatMap(r => r.manutencao).filter(m => m.status !== 'Resolvido');
    check('toda mensagem é de um assunto só', man.length > 0 && lou.length > 0 && man.length + lou.length === n);
    check('manutenção vem antes de utensílios', t.slice(0, man.length).every(x => x.startsWith('🔧')));
    check('nenhuma passa do tamanho seguro', t.every(x => x.length <= TETO && encodeURIComponent(x).length <= TETO_URL), t.map(x => [x.length, encodeURIComponent(x).length]));
    const limpo = s => s.replace(/\s+/g, ' ').trim();
    const faltaC = itens.filter(m => m.tipo !== L && m.descricao && !M.includes(limpo(m.descricao))), faltaU = itens.filter(m => m.tipo === L && m.descricao && !U_.toLowerCase().includes(limpo(m.descricao).toLowerCase()));
    check('nenhum conserto fica de fora', faltaC.length === 0 && (M.match(/^• /gm) || []).length === itens.filter(m => m.tipo !== L).length, faltaC.map(m => m.descricao));
    check('nenhum utensílio fica de fora', faltaU.length === 0, faltaU.map(m => m.descricao));
    const pecas = itens.filter(m => m.tipo === L).reduce((s, m) => s + (m.qtd || 0), 0), soma = [...U_.matchAll(/^• (?:\S+ )?(\d+) × /gm)].reduce((s, m) => s + +m[1], 0);
    check('a soma das peças bate com os lançamentos', soma === pecas && U_.includes(`(${pecas} peças)`), [soma, pecas]);
    check('não mistura', !/Peça número|Copo refrigerante/.test(M) && !/Conserto \d/.test(U_));
    check('todas as lojas aparecem nos dois assuntos', LOJAS.every(l => M.includes(`🏪 *${l.toUpperCase()}*`) && U_.includes(`🏪 *${l.toUpperCase()}*`)));
    check('loja sem nada aberto é dita pelo nome; inativa e Maglia não', /✅ Nada aberto: Caxias/.test(M) && !/Campo Grande|Inativa não entra|Maglia/.test(M + U_), M.slice(-200));
    check('peça igual soma, com setor e motivo', U_.includes('• 5 × Copo refrigerante, quebrou (Copa/Bar 3, Salão 2 · na lavagem 3)'), U_.match(/.*opo refri.*/gi));
    check('faltando não soma com quebrou', U_.includes('• 1 × Copo refrigerante, faltando (Salão)'));
    check('lançamento incompleto diz o que falta', /a loja não informou a peça nem a quantidade/.test(U_) && /Travessa \(Salão\): a loja não informou a quantidade/.test(U_) && /a loja não descreveu o problema/.test(M));
    check('descrição de várias linhas não quebra o bloco', M.includes('Porta de vidro solta'));
    check('observação e andamento vão junto', /🔄 \*Estrutura\*/.test(M) && M.includes('📝 Peça pedida 3'));
    check('urgente em primeiro na loja', /\*BANGU\* · 6 chamados\n• 🚨 \*Estrutura\* · Cozinha\nConserto 0-2/.test(M), M.slice(0, 500));
    check('resolvido só na conta', /✅ Resolvidos \(30 dias\): \*1\*/.test(U_) && !/resposto/.test(U_), U_.slice(0, 300));
    check('partes numeradas e o fim à vista', lou.every((x, i) => x.includes(`Parte ${i + 1} de ${lou.length}`)) && lou.slice(0, -1).every(x => /continua na próxima_$/.test(x)) && lou[lou.length - 1].endsWith('_Gerado via GN Manutenção_'));
    check('loja grande demais continua na seguinte com o nome', /NOVA AMÉRICA\* · 74 lançamentos \(continuação\)/.test(U_));
    await page.locator('#mnw-veu .mnw-cop').first().click();
    check('Copiar leva a mesma mensagem', await page.evaluate(x => __cola[0] === x, t[0]));
    await page.evaluate(() => { __cancela = true; }); await page.locator('#mnw-veu .mnw-env').first().click(); await page.waitForTimeout(100);
    check('fechar o compartilhar sem mandar não abre o WhatsApp', await page.evaluate(() => __wa.length === 0 && __env.length) === n);
    await page.goBack().catch(() => {}); await page.waitForTimeout(200);
    check('o voltar do celular fecha a folha, não o app', await page.evaluate(() => !document.querySelector('#mnw-veu.on') && S.filtro === 'Relatórios'));
    const pdf = await page.evaluate(() => _buildTextoManutencao());
    check('o PDF segue com todos os abertos', (pdf.match(/^(⏳ Pendente|🔄 Em andamento)/gm) || []).length === itens.length);
  }
  await page.evaluate(() => { if (!document.querySelector('#mnw-veu.on')) gerarRelatorioWpp(); });
  const lay = await page.evaluate(() => ({ corre: document.documentElement.scrollWidth > innerWidth || document.querySelector('.mnw-folha').scrollWidth > document.querySelector('.mnw-folha').clientWidth,
    baixo: [...document.querySelectorAll('#mnw-veu button')].filter(b => b.offsetHeight < 44).length }));
  check(w + ' px: cabe na largura, com botões de 44 px', !lay.corre && !lay.baixo, lay);
  await page.locator('.mnw-x').click(); check(w + ' px: ✕ fecha', await page.evaluate(() => !document.querySelector('#mnw-veu.on')));
  check(w + ' px: sem erro de JavaScript', page.erros.length === 0, page.erros);
  await ctx.close();
}
async function umaLoja(browser) {
  const { ctx, page } = await abrir(browser, { loja: 'GERAL', cargo: 'mestre', w: 360 });
  await page.evaluate(() => setLojaFiltro('Bangu')); await page.click(botao); await page.waitForTimeout(100);
  const r = await page.evaluate(() => ({ env: __env, folha: !!document.querySelector('#mnw-veu.on') }));
  const t = r.env[0] || '';
  check('uma loja: vai direto, numa mensagem', r.env.length === 1 && !r.folha, r);
  check('uma loja: os dois assuntos separados, só ela', t.indexOf('🔧 *MANUTENÇÃO*') === 0 && t.indexOf('━━━') > 0 && t.indexOf('🍽️ *UTENSÍLIOS') > t.indexOf('━━━') && (t.match(/🏪/g) || []).length === 2 && /· Bangu/.test(t) && !/Nada aberto:/.test(t), t);
  const vazia = await page.evaluate(async () => { __env.length = 0; await setLojaFiltro('Caxias'); gerarRelatorioWpp(); return __env[0]; });
  check('loja sem chamado: diz que não há nada aberto', (vazia.match(/✅ Nada aberto/g) || []).length === 2, vazia);
  await ctx.close();
}
async function gerente(browser) {
  const { ctx, page } = await abrir(browser, { loja: 'BANGU', cargo: 'gerente', w: 360 });
  await page.click(botao); await page.waitForTimeout(100);
  const e = await page.evaluate(() => __env);
  check('gerente manda só a loja dele, direto', e.length === 1 && /🏪 \*BANGU\*/.test(e[0]) && !/BOULEVARD/.test(e[0]), e);
  await ctx.close();
}
async function computador(browser) {
  const { ctx, page } = await abrir(browser, { loja: 'GERAL', cargo: 'mestre', w: 1280, semShare: true });
  await page.click(botao); await page.locator('#mnw-veu .mnw-env').first().click();
  const wa = await page.evaluate(() => __wa);
  check('computador: abre o WhatsApp Web com a mensagem inteira', wa.length === 1 && wa[0].startsWith('🔧 *MANUTENÇÃO*') && /(continua na próxima|Gerado via GN Manutenção)_$/.test(wa[0]), wa);
  await page.keyboard.press('Escape'); check('computador: Esc fecha', await page.evaluate(() => !document.querySelector('#mnw-veu.on')));
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  for (const [nome, f] of [['todas 360', b => todas(b, 360)], ['todas 320', b => todas(b, 320)], ['uma loja', umaLoja], ['gerente', gerente], ['computador', computador]]) {
    try { await f(browser); } catch (e) { check(nome + ' rodou até o fim', false, String(e.message).slice(0, 300)); }
  }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
