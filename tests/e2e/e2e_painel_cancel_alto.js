// Painel › Visão geral — CANCELAMENTO ALTO em "Precisa de você hoje" (23/12/2026,
// gn-painel-cancel.js). Pedido do Tiago: "cancelamento acima de R$ 1.000, ou semana no dobro da
// média, aparece (...) com a foto". Cobra:
//  - a conta pura: > R$ 1.000 (R$ 1.000 exato não), 7 dias até ontem contra a soma dos 28 dias
//    anteriores ÷ 4, dobro inclusive, loja com pouca história não entra pela média;
//  - os números reais de 23/12/2026: Bangu R$ 3.968,75 (média 1.405) e Norte Shopping
//    R$ 3.256,65 (média 1.271) avisam; as outras não;
//  - uma linha só, com a foto, dentro dos 3 avisos à vista, e uma consulta só (sem repetir a cada
//    redesenho);
//  - o toque abre a lista com foto, motivo e quem autorizou; a foto amplia; "Já conferi" tira só
//    aquela loja, neste aparelho, e um cancelamento alto novo volta a avisar;
//  - Maglia e loja inativa de fora; falha de leitura não vira "tudo certo" nem derruba o Painel;
//  - texto da loja não vira HTML; nada passa da largura em 320 e 390 px; nenhuma gravação.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500)); };
const HOJE = '2026-12-23';
const dia = n => { const d = new Date(HOJE + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const FOTO = 'https://ncxttwvpafajnilpjbol.supabase.co/storage/v1/object/public/gn-fotos/caixa-cancelamento/a.jpeg';

// Uma loja: 28 dias de base somando 4×media, e a semana com os cancelamentos dados.
let seq = 0;
const canc = (valor, o) => Object.assign({ id: 'id' + (++seq), valor, motivo: 'Lançou errado', motivo_categoria: 'Erro de lançamento', autorizado_por: 'Taynara', foto: FOTO }, o || {});
function loja(nome, media, semana, diasBase) {
  const out = [];
  for (let i = 35; i >= 8; i--) if (35 - i < (diasBase || 28)) out.push({ loja: nome, data: dia(-i), gn_caixa_cancelamento: [canc(Math.round(media * 4 / (diasBase || 28) * 100) / 100)] });
  for (let i = 7; i >= 0; i--) out.push({ loja: nome, data: dia(-i), gn_caixa_cancelamento: semana.filter(s => s[0] === -i).map(s => canc(s[1], s[2])) });
  return out;
}
const REAL = () => [].concat(
  loja('BANGU', 1405, [[-3, 2120], [-5, 800], [-6, 500, { motivo: 'cliente <b>desistiu</b> da mesa' }], [-2, 300], [-1, 100], [-7, 80], [-4, 68.75]]),
  loja('NORTE SHOPPING', 1271, [[-7, 1333.22, { motivo: 'garçom errou', autorizado_por: 'Rayanne' }], [-4, 1000], [-1, 923.43]]),
  loja('CAXIAS', 700, [[-2, 900]]),
  loja('MAGLIA', 100, [[-2, 5000]]));

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T10:00:00');
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_painel_modo'); } catch (e) {} });
  let buscas = [], gravou = [], resposta = () => ({ status: 200, body: '[]' });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await ctx.route('**/storage/v1/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: png }));
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (r.request().method() !== 'GET' && !/gn_erros|gn_log/.test(u)) gravou.push(r.request().method() + ' ' + u.slice(0, 120));
    if (/gn_caixa_cancelamento\(id/.test(decodeURIComponent(u))) { buscas.push(decodeURIComponent(u)); const x = resposta(); return r.fulfill({ status: x.status, contentType: 'application/json', body: x.body }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', '_dashChk'], ['renderDashboard', '_painelGeralBloco', '_vgIr']);
      await page.waitForFunction(() => !!window.gnPainelCancel, null, { timeout: 4000 }); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou (ou falta o aviso de cancelamento)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const espera = ms => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 120);

  // 1) a conta, pura
  const puro = await page.evaluate(h => {
    const C = window.gnPainelCancel.calcular;
    const soma = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const base = (n, v) => Array.from({ length: n }, (_, i) => ({ loja: 'X', data: soma(h, -8 - i), itens: [{ id: 'b' + i, valor: v }] }));
    const um = (off, v, b, visto) => C((b || []).concat([{ loja: 'X', data: soma(h, off), itens: [{ id: 'z', valor: v }] }]), h, visto || {});
    return {
      mil: um(-1, 1000).length, milEUm: um(-1, 1000.01).length, hoje: um(0, 1500).length, sete: um(-7, 1500).length, oito: um(-8, 1500).length,
      dobro: um(-1, 800, base(28, 100 * 4 / 7 )).length,          // média 400 → 800 = dobro exato
      quase: um(-1, 799, base(28, 100 * 4 / 7)).length,
      hojeNaoSoma: um(0, 900, base(28, 100 * 4 / 7)).length,      // a semana vai até ontem
      poucaHistoria: um(-1, 900, base(20, 20)).length,            // 20 dias de caixa: sem média
      semBase: um(-1, 900).length,
      vistoAlto: um(-1, 1500, [], { 'c|z': h }).length,
      vistoOutro: um(-1, 1500, [], { 'c|outro': h }).length,
      vistoSemana: um(-1, 800, base(28, 100 * 4 / 7), { 's|X': soma(h, -6) }).length,
      vistoSemanaVelho: um(-1, 800, base(28, 100 * 4 / 7), { 's|X': soma(h, -7) }).length,
      vazio: C(null, h, null).length,
      fotoRuim: C([{ loja: 'X', data: h, itens: [{ id: 'q', valor: 2000, foto: 'javascript:alert(1)' }] }], h, {})[0].altos[0].foto,
    };
  }, HOJE);
  check('R$ 1.000 exato não avisa; acima avisa', puro.mil === 0 && puro.milEUm === 1, puro);
  check('vale o de hoje e o de até 7 dias atrás; o de 8 dias não', puro.hoje === 1 && puro.sete === 1 && puro.oito === 0, puro);
  check('semana no dobro exato avisa; um real abaixo, não', puro.dobro === 1 && puro.quase === 0, puro);
  check('a semana vai até ontem: o dia de hoje, ainda aberto, não entra na soma', puro.hojeNaoSoma === 0, puro);
  check('loja sem história suficiente não é comparada com a média', puro.poucaHistoria === 0 && puro.semBase === 0, puro);
  check('"já conferi" cala só aquele cancelamento, e a semana por 7 dias', puro.vistoAlto === 0 && puro.vistoOutro === 1 && puro.vistoSemana === 0 && puro.vistoSemanaVelho === 1, puro);
  check('sem dados: nenhuma loja, sem erro; endereço de foto que não é https não vira imagem', puro.vazio === 0 && puro.fotoRuim === null, puro);

  // 2) no Painel, com o retrato real de 23/12/2026
  const montar = () => page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
    const fat = {}; LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i * 1000; });
    _dashFat = fat; _dashFatPrev = fat; _dashTab = 'fat'; _dashPer = 'sem'; _dashMetaDe = () => 75000;
    _dashChk = new Set(LOJAS_LISTA); _dashAlertasUrgentes = []; _dashManut = {}; _dashManutCrit = 0; _dashPendenciasEssenciais = {}; _dashSem10Per = {}; _dashCancelPer = _dashCancelPer || {};
    _carnesBuscarSemana = () => Promise.resolve({ erro: true });
    _buildVendaFaltaCard = () => ''; window.gnPainelReaberto.nota = () => '';   // a oferta de senha dos caixas reabertos é da suíte dela
    window.gnPainelCancel._zerar(); renderDashboard();
  });
  const estado = () => page.evaluate(() => ({
    av: [...document.querySelectorAll('.vg .vg-av')].map(a => ({ t: a.querySelector('.t').innerText, d: a.querySelector('.d').innerText, foto: (a.querySelector('img') || {}).src || null })),
    ok: !!document.querySelector('.vg .vg-ok'), nota: [...document.querySelectorAll('.vg .vg-p-hoje .vg-nota')].map(x => x.innerText).join('|'), vg: !!document.querySelector('.vg'),
    sobra: document.documentElement.scrollWidth - innerWidth }));

  resposta = () => ({ status: 200, body: '[]' });
  await montar(); await espera(250);
  let e = await estado();
  check('sem cancelamento alto: nenhum aviso, "Nada pedindo você"', e.av.length === 0 && e.ok && !e.nota, e);

  const dadosReais = JSON.stringify(REAL());
  resposta = () => ({ status: 200, body: dadosReais });
  buscas = [];
  await montar(); await espera(300);
  e = await estado();
  check('uma linha só para as duas lojas, a mais pesada primeiro, com a foto', e.av.length === 1 && /Cancelamento alto em 2 lojas/.test(e.av[0].t) && /^Bangu R\$ 2\.120 em 20\/12 · Norte Shopping R\$ 1\.333 em 16\/12$/.test(e.av[0].d.trim()) && e.av[0].foto, e.av);
  check('a Maglia (R$ 5.000) e a Caxias (abaixo do dobro) não entram', !/Maglia|Caxias/i.test(JSON.stringify(e.av)), e.av);
  check('a consulta cobre 35 dias, de 18/11 a 23/12', buscas.length === 1 && /data=gte\.2026-11-18&data=lte\.2026-12-23/.test(buscas[0]), buscas);
  await page.evaluate(() => { for (let i = 0; i < 5; i++) renderDashboard(); }); await espera(150);
  check('redesenhar o Painel não repete a consulta', buscas.length === 1, buscas.length);
  await page.evaluate(() => { _dashAlertasUrgentes = [{ loja: 'BANGU', motivo: 'x', resolvido: false }]; _dashPendenciasEssenciais = { CAXIAS: [{ label: 'Nota Fiscal' }] }; _dashChk = new Set(); renderDashboard(); });
  e = await estado();
  check('com outros avisos no ar continua entre os 3 à vista', e.av.length === 3 && e.av.some(a => /Cancelamento alto/.test(a.t)), e.av.map(a => a.t));
  await page.evaluate(() => { _dashAlertasUrgentes = []; _dashPendenciasEssenciais = {}; _dashChk = new Set(LOJAS_LISTA); renderDashboard(); });

  // 3) a lista
  await page.click('.vg .vg-av'); await espera(150);
  const tela = () => page.evaluate(() => { const t = document.getElementById('_vgc-tela'); return t ? { txt: t.innerText, lojas: [...t.querySelectorAll('.lj')].map(l => ({ k: l.dataset.loja, itens: l.querySelectorAll('.it').length, fotos: l.querySelectorAll('.it img').length, txt: l.innerText })), b: !!t.querySelector('.m b'), sobra: t.querySelector('.cx').scrollWidth - t.querySelector('.cx').clientWidth } : null; });
  let t = await tela();
  check('o toque abre a lista com as duas lojas', t && t.lojas.map(l => l.k).join() === 'BANGU,NORTE SHOPPING', t && t.lojas);
  check('Bangu: total, média e quantas vezes, iguais aos do banco', t && /3\.968,75/.test(t.lojas[0].txt) && /média por semana: R\$\s?1\.40[45],/.test(t.lojas[0].txt) && /2,8 vezes a média/.test(t.lojas[0].txt), t && t.lojas[0].txt);
  check('Norte Shopping: R$ 3.256,65, 2,6 vezes a média', t && /3\.256,65/.test(t.lojas[1].txt) && /2,6 vezes a média/.test(t.lojas[1].txt), t && t.lojas[1].txt);
  check('cada cancelamento tem foto, motivo e quem autorizou', t && t.lojas[0].fotos === 5 && /Lançou errado/.test(t.lojas[0].txt) && /autorizado por Taynara/.test(t.lojas[0].txt), t && t.lojas[0]);
  check('os menores entram somados: "e mais 2 menores, somando R$ 148,75"', t && /e mais 2 menores, somando R\$\s?148,75/.test(t.lojas[0].txt), t && t.lojas[0].txt);
  check('texto da loja não vira HTML', t && !t.b && /<b>desistiu<\/b>/.test(t.txt));
  await page.click('#_vgc-tela .it img'); await espera(120);
  check('tocar na foto amplia', await page.evaluate(() => !!document.querySelector('#_cancel-foto img')));
  await page.click('#_cancel-foto'); await espera(250);
  check('fechar a foto volta para a lista', await page.evaluate(() => !document.getElementById('_cancel-foto') && !!document.getElementById('_vgc-tela')));
  for (const w of [320, 390]) {
    await page.setViewportSize({ width: w, height: 800 }); await espera(80);
    t = await tela(); e = await estado();
    check('nada passa da largura em ' + w + ' px', t && t.sobra <= 0 && e.sobra <= 0, { lista: t && t.sobra, painel: e.sobra });
  }
  if (process.env.GN_FOTO) { await page.screenshot({ path: process.env.GN_FOTO + '-lista.png' }); }

  // 4) já conferi
  await page.click('#_vgc-tela [data-visto="BANGU"]'); await espera(150);
  t = await tela(); e = await estado();
  check('"Já conferi Bangu" tira só a Bangu da lista e do aviso', t && t.lojas.length === 1 && e.av.length === 1 && /^Norte Shopping: cancelamento de R\$ 1\.333 em 16\/12$/.test(e.av[0].t.trim()), e.av);
  check('com uma loja só, o aviso traz o motivo, quem autorizou e a semana', /“garçom errou” · autorizado por Rayanne · a semana deu 2,6 vezes a média/.test(e.av[0].d), e.av[0]);
  if (process.env.GN_FOTO) { await page.evaluate(() => fecharTelaSobreposta()); await espera(250); await page.screenshot({ path: process.env.GN_FOTO + '-uma.png' }); await page.click('.vg .vg-av'); await espera(150); }
  await page.click('#_vgc-tela [data-visto="NORTE SHOPPING"]'); await espera(350);
  e = await estado();
  check('conferidas as duas, a lista fecha e o aviso some', !(await tela()) && e.av.length === 0 && e.ok, e);
  // chega um alto novo na Bangu
  const novo = JSON.parse(dadosReais).concat([{ loja: 'BANGU', data: HOJE, gn_caixa_cancelamento: [canc(1800, { id: 'novo', motivo: '' })] }]);
  resposta = () => ({ status: 200, body: JSON.stringify(novo) });
  await montar(); await espera(300);
  e = await estado();
  check('cancelamento alto novo na loja já conferida volta a avisar, só ele', e.av.length === 1 && /^Bangu: cancelamento de R\$ 1\.800 em 23\/12$/.test(e.av[0].t.trim()), e.av);

  // 5) falha de leitura
  await page.evaluate(() => localStorage.removeItem('gn_painel_canc_visto'));
  resposta = () => ({ status: 500, body: '{}' });
  await montar(); await espera(300);
  e = await estado();
  check('banco fora: o Painel continua e diz que não deu para conferir os cancelamentos', e.vg && e.av.length === 0 && /Não deu para conferir os cancelamentos/.test(e.nota), e);
  const antes = buscas.length; await page.evaluate(() => { for (let i = 0; i < 5; i++) renderDashboard(); }); await espera(100);
  check('e não fica martelando o banco', buscas.length === antes, { antes, depois: buscas.length });
  await page.evaluate(() => { const a = window.gnPainelCancel.aviso; window.gnPainelCancel.aviso = () => { throw new Error('teste'); }; _dashPendenciasEssenciais = { CAXIAS: [{ label: 'Nota Fiscal' }] }; renderDashboard(); window.gnPainelCancel.aviso = a; });
  e = await estado();
  check('erro neste aviso não derruba os outros nem a visão geral', e.vg && e.av.length === 1 && /com trava/.test(e.av[0].t), e);

  check('nenhuma gravação no banco', gravou.length === 0, gravou);
  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
