// Lojas (29/12/2026): 1) nota à mão: "KIWI" mostra "KIWI KG" para tocar (gn-lojas-nome-item.js);
// 2) Entrega do Vitor: número que parece de pedido avisa que a nota é a da Verde Mesa (gn-nota-foto.js). Só sugere e avisa.
const C = require('../_env'); const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, e) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || e === undefined ? '' : ' → ' + JSON.stringify(e).slice(0, 700))); c ? ok++ : falhou++; };
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = []; let hist = [];
  const abrir = async (larg, semArquivo) => {
    const x = await b.newContext({ viewport: { width: larg, height: 760 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(x, '2026-12-29T16:00:00-03:00');
    await x.route('**/*', r => { const u = r.request().url(); return /^data:|^blob:/.test(u) || (/^file:/.test(u) && !(semArquivo && /nome-item/.test(u))) ? r.continue() : r.abort(); });
    await x.route('**/rest/v1/**', r => { const u = decodeURIComponent(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/gn_recebimentos/.test(u) && /nota_numero\.ilike/.test(u) ? hist : []) }); });
    await x.addInitScript(() => localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Exemplo', cargo: 'gerente', loja: 'PEDREIRA', permissoes: { lojas: true }, ts: Date.now() })));
    const p = await x.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('file://' + C.pub('gn-lojas.html'));
    await C.esperarApp(p, ['entradasAll', 'sbPushedVersion', '_epNotaPorForn'], ['goTab', 'addLinhaEntrada']);
    await p.waitForTimeout(1500);
    await p.evaluate(() => {
      _entregasVencidasAtivas = []; _barrisSemPendente = false; _emprestVencidosAtivos = []; _notaFiscalPendenciasAtivas = [];
      _atualizarTravaEntregas = async () => {}; _atualizarTravaNotaFiscal = async () => {};
      document.querySelectorAll('body > div').forEach(d => { if (/trava|bloqueio|overlay/i.test(d.id || '')) d.remove(); });
      const s = document.createElement('style'); s.textContent = '#gn-vend-overlay,#gn-vendahist-faixa{display:none!important}'; document.head.appendChild(s);
      goTab('entradas');
      let e = document.getElementById('entItens').parentElement; while (e && e !== document.body) { if (getComputedStyle(e).display === 'none') e.style.display = 'block'; e = e.parentElement; }
      if (!document.getElementById('entItens').children.length) addLinhaEntrada();
    });
    return p;
  };
  const estado = p => p.evaluate(() => { const l = document.querySelector('#entItens [data-ent-row]'); return { v: l.querySelector('.ent-insumo').value, un: l.querySelector('.ent-unidade').value, hint: l.querySelector('.ent-fator-hint').textContent, sug: [...l.querySelectorAll('.ent-sug button')].map(x => x.textContent), rot: l.querySelector('.ent-qtd-label').textContent }; });
  let p = await abrir(360), r;
  const sug = (t) => p.evaluate(t => gnNomeItem.sugerir(t, _insumosCadastrados()), t);
  for (const [d, esp] of [['KIWI', 'KIWI KG'], ['kiwi', 'KIWI KG'], ['BATATA INGLESA', 'BATATA INGLESA SACO 25 KG'], ['Batata inglêsa', 'BATATA INGLESA SACO 25 KG'], ['BATATA INGLEZA', 'BATATA INGLESA SACO 25 KG'], ['COENTRO', 'COENTRO NATURAL'], ['COUVE MANTEIGA', null], ['TOMATES', 'TOMATE'], ['CASTANHA', 'CASTANHA DE CAJU']]) {
    r = await sug(d); check('sugere para "' + d + '": ' + r.join(' / '), esp ? r.includes(esp) : r.length > 0 && r.every(x => /COUVE/.test(x)), r);
  }
  r = [await sug('KI'), await sug('XPTO'), await sug('PARAFUSO'), await sug('')]; check('curto, desconhecido ou vazio: não inventa', r.every(x => !x.length), r);
  r = await sug('BATATA'); check('no máximo 4 e nunca receita da loja (… PROD)', r.length <= 4 && r.length > 1 && !r.some(x => / PROD$/.test(x)), r);

  await p.fill('#entItens .ent-insumo', 'BATATA INGLESA'); r = await estado(p);
  check('digitou: continua dizendo que não está no cadastro e mostra o nome certo', /não cadastrado/.test(r.hint) && r.sug[0] === 'BATATA INGLESA SACO 25 KG' && r.v === 'BATATA INGLESA', r);
  const med = await p.evaluate(() => { const l = document.querySelector('#entItens [data-ent-row]').getBoundingClientRect(); return [...document.querySelectorAll('.ent-sug button')].map(b => b.getBoundingClientRect()).every(q => q.height >= 44 && q.right <= l.right + 1); });
  check('botão de 44 px que cabe em 360 px', med);
  await p.evaluate(() => document.querySelector('.ent-sug').scrollIntoView({ block: 'center' }));
  if (process.env.FOTO_NI) await p.screenshot({ path: process.env.FOTO_NI + '1.png' });
  await p.tap('.ent-sug button'); r = await estado(p);
  check('tocou: nome certo, em KG, e a sugestão some', r.v === 'BATATA INGLESA SACO 25 KG' && r.un === 'KG' && /KG/.test(r.rot) && !r.sug.length && !/não cadastrado/.test(r.hint), r);
  await p.fill('#entItens .ent-insumo', 'KIWI'); await p.fill('#entItens .ent-insumo', ''); r = await estado(p);
  check('apagou o campo: sugestão e aviso somem', !r.sug.length && !r.hint, r);
  await p.fill('#entItens .ent-insumo', 'TOMATE'); r = await estado(p); check('nome que já existe: nada muda', !r.sug.length && !/não cadastrado/.test(r.hint), r);
  // Salvar de verdade pelo formulário
  await p.fill('#entItens .ent-insumo', 'KIWI'); await p.tap('.ent-sug button');
  await p.fill('#entDataNF', '2026-12-29'); await p.fill('#entNF', '9871'); await p.fill('#entFornecedor', 'FORN TESTE'); await p.fill('.ent-venc-input', '2027-01-10');
  await p.fill('#entItens .ent-qtd', '2'); await p.fill('#entItens .ent-custo', '28');
  r = await p.evaluate(() => { salvarNota(); return Object.values(entradasAll).flat().filter(e => e.nf === '9871').map(e => [e.insumo, e.qtd, e.custoUnit]); });
  check('salvou como KIWI KG, 2 a R$ 28', JSON.stringify(r) === '[["KIWI KG",2,28]]', r);

  // ── Nome do fornecedor no campo do nome do produto (31/12/2026) ──
  r = await p.evaluate(() => { const f = gnNomeItem.ehFornecedor, k = ['VITOR', 'VMP FRUTAS LEGUMES HORTALIÇAS', 'COCA COLA'];
    return { sim: [f('Vitor', '', k), f('VMP FRUTAS LEGUMES E HORTALICAS', '', k), f('VMP', 'VMP FRUTAS', []), f('JAMPAC ALIMENTOS LTDA', '', [])],
      nao: [f('COCA COLA 350ML', 'COCA COLA', k), f('COUVE MANTEIGA MC', 'VITOR', k), f('TOMATE', 'VMP FRUTAS', k), f('', 'VITOR', k)] }; });
  check('reconhece o nome do fornecedor e não confunde com produto', r.sim.every(x => x === true) && r.nao.every(x => x === false), r);
  await p.evaluate(() => { nfMapeamentos['VITOR'] = 'KIWI KG'; nfMapeamentos['COUVE MANTEIGA MC'] = 'COUVE A MINEIRA AMARRADO C/ 10 UND'; });
  await p.fill('#entFornecedor', 'Vitor'); await p.fill('#entItens .ent-insumo', 'Couve manteiga'); await p.fill('#entItens .ent-cod-forn', 'Vitor');
  const dep = () => p.evaluate(() => { const l = document.querySelector('#entItens [data-ent-row]'); return [l.querySelector('.ent-insumo').value, l.querySelector('.ent-depara-hint').textContent]; });
  r = await dep(); check('avisa e não troca o item', r[0] === 'Couve manteiga' && /nome do fornecedor/.test(r[1]), r);
  if (process.env.FOTO_NI) { await p.evaluate(() => document.querySelector('.ent-depara-hint').scrollIntoView({ block: 'center' })); await p.screenshot({ path: process.env.FOTO_NI + '3.png' }); }
  await p.fill('#entItens .ent-cod-forn', 'Couve manteiga MC'); r = await dep(); check('nome de produto continua trazendo o item', /^COUVE A MINEIRA/.test(r[0]) && /Mapeado/.test(r[1]), r);
  await p.evaluate(() => { delete nfMapeamentos['VITOR']; }); await p.fill('#entItens .ent-insumo', 'KIWI KG'); await p.fill('#entItens .ent-cod-forn', 'Vitor');
  await p.fill('#entDataNF', '2026-12-29'); await p.fill('#entNF', '9872'); await p.fill('.ent-venc-input', '2027-01-10'); await p.fill('#entItens .ent-qtd', '1'); await p.fill('#entItens .ent-custo', '28');
  r = await p.evaluate(() => { salvarNota(); return [Object.values(entradasAll).flat().filter(e => e.nf === '9872').length, nfMapeamentos['VITOR'] || null]; });
  check('a nota salva e o fornecedor não vira vínculo', r[0] === 1 && r[1] === null, r);

  // ── Vitor ──
  r = await p.evaluate(() => { const f = (s, v, n) => gnNotaFoto.pareceDePedido(s, v, n);
    return { sim: ['0002834', '0025849', '25853', '25589', '021018', '1256884', '002.253.2'].map(n => f('bangu', 'VITOR', n)), nao: ['1423', '1407', '0001423', '000.001.423', '1212'].map(n => f('bangu', 'VITOR', n)), fora: [f('bangu', 'ARCO', '25853'), f('maglia', 'VITOR', '25853'), f('itaquera', 'VITOR', '25853')] }; });
  check('regra do número: pedidos reais avisam; nota da Verde Mesa, outro fornecedor, Maglia e SP não', r.sim.every(Boolean) && !r.nao.some(Boolean) && !r.fora.some(Boolean), r);
  const nova = (forn) => p.evaluate(forn => { loja = 'BANGU'; _epNotaPorForn = {}; _epConfirmadosSessao = {}; provisoesHistorico = [];
    provisoesEntrega = [{ id: 'p0', loja_slug: 'bangu', fornecedor: forn, catalogo_id: 'c', qtd_prevista: 10, valor_previsto: 100, data_entrega: '2026-12-29', status: 'AGUARDANDO', gn_catalogo: { produto: 'Tomate', und: 'KG', item_id: 95 } }];
    window.__s = []; confirmarEntrega = i => window.__s.push(i); document.getElementById('modalNotaEntrega')?.remove(); iniciarConfirmacaoEntrega('p0'); }, forn);
  const ver = () => p.evaluate(() => ({ aberto: !!document.getElementById('modalNotaEntrega'), ped: (document.getElementById('nf-pedido') || {}).innerText || '', usada: (document.getElementById('nf-usada') || {}).innerText || '', erro: (document.getElementById('notaEntregaErro') || {}).textContent || '', n: ((_epNotaPorForn.BANGU || {}).VITOR || {}).numero, s: window.__s.length }));
  const por = async n => { await p.fill('#notaEntregaNumero', n); await p.fill('#notaEntregaValor', '587.30'); };
  const salvar = async () => { await p.evaluate(() => _salvarNotaEntrega()); await p.waitForTimeout(250); };
  await nova('VITOR'); await por('0025849'); await p.locator('#notaEntregaValor').blur(); await p.waitForTimeout(250); r = await ver();
  check('número do pedido: explica qual é a nota certa antes de salvar', /VERDE MESA/.test(r.ped) && /pode salvar/.test(r.ped), r);
  if (process.env.FOTO_NI) await p.screenshot({ path: process.env.FOTO_NI + '2.png' });
  await salvar(); r = await ver(); const parou = r.aberto && /Leia o aviso/.test(r.erro); await salvar(); r = await ver();
  check('só avisa: o segundo toque salva', parou && !r.aberto && r.n === '0025849' && r.s === 1, r);
  await nova('VITOR'); await por('0025849'); await salvar(); await por('1423'); await salvar(); r = await ver();
  check('trocou pelo da nota: o aviso some e salva direto', !r.aberto && r.n === '1423', r);
  await nova('ARCO'); await por('25853'); await salvar(); r = await ver(); check('outro fornecedor: um toque, como sempre', !r.aberto && !r.ped, r);
  hist = [{ nota_numero: '25853', qtd_recebida: 3, validado_em: '2026-12-10T15:00:00Z', gn_provisoes: { loja_slug: 'bangu', fornecedor: 'VITOR', gn_catalogo: { produto: 'Tomate', und: 'KG' } } }];
  await nova('VITOR'); await por('25853'); await salvar(); r = await ver(); check('pedido e número repetido: os dois avisos aparecem', /VERDE MESA/.test(r.ped) && /já foi usada em 10\/12/.test(r.usada), r);
  await salvar(); r = await ver(); check('e o segundo toque segue', !r.aberto && r.s === 1, r);
  await p.context().close();

  p = await abrir(390, true); await p.fill('#entItens .ent-insumo', 'KIWI'); r = await estado(p);
  check('sem o arquivo novo: a tela é a de antes', /não cadastrado/.test(r.hint) && !r.sug.length, r);
  const js = erros.filter(e => !/createClient|supabase is not/.test(e)); check('nenhum erro de JavaScript', !js.length, js);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('FALHOU:', e); process.exit(1); });
