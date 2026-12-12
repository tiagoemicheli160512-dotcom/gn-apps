// "Montar o resumo" (12/12/2026): Painel › 🍴 Utensílios ganha "🔎 Quebras por motivo" —
// peças por motivo na rede, com as lojas que mais pesam em cada um. O motivo só existe desde
// a opção A do Check-list (12/12/2026); quebra antiga aparece à parte como "sem motivo".
//
// O risco é o número: a quebra que fica em aberto é COPIADA pro dia seguinte. A conta usa a
// mesma identidade de gn-utensilios-quebras.js, então a cópia não soma de novo, e o motivo
// dado num dia vale pra quebra inteira.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const T = 'Utensílio / Louça';
const it = (id, descricao, qtd, extra) => Object.assign({ id, tipo: T, situacao: 'Quebrou', qtd: String(qtd), descricao, status: 'Pendente', confirmado_loja: false }, extra || {});
const iso = n => { const d = new Date(Date.now() - n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const SALDOS = [{ loja: 'BANGU', us: { 'copo de chopp': { nome: 'Copo de chopp', qtd: 60 } } }, { loja: 'NORTE', us: null }, { loja: 'CAXIAS', us: null }];
  let QROWS = [];
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url());
    if (/gn_lojas/.test(u) && /utensilios_saldo/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SALDOS) });
    if (/checklist_diario/.test(u) && /manutencao/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(QROWS) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const home = await ctx.newPage();
  const erros = []; home.on('pageerror', e => erros.push(String(e.message || e)));
  for (let i = 1; ; i++) {
    await home.goto('file://' + HOME);
    try { await home.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _buildUtensEntradasPanel === 'function'; } catch (e) { return false; } }, { timeout: 20000 }); break; }
    catch (e) { if (i >= 3) { console.log('FALHOU: a Home não carregou'); process.exit(1); } }
  }
  const painel = (dias) => home.evaluate(async (dias) => {
    LOJAS_LISTA = ['BANGU', 'NORTE SHOPPING', 'CAXIAS', 'MAGLIA'];
    _utensEntPainel = null; _utensEntDias = dias; _utensEstAberta = new Set(); _utensRelLojasFiltro = [];
    await _loadUtensEntradasPainel();
    const h = document.createElement('div'); h.innerHTML = _buildUtensEntradasPanel(); document.body.appendChild(h);
    const b = h.querySelector('.utens-motivos');
    const out = {
      tem: !!b, titulo: b ? b.querySelector('div').textContent : '',
      linhas: [...h.querySelectorAll('.utens-motivo')].map(x => x.dataset.motivo + '=' + x.querySelector('.utens-motivo-qtd').innerText + '|' + x.innerText.replace(/\s+/g, ' ')),
      sem: (h.querySelector('.utens-motivo-sem') || {}).innerText || '',
      kpi: (h.querySelector('.utens-kpi-quebras') || {}).innerText || '',
      ordem: b ? [...h.querySelectorAll('.utens-quebras, .utens-motivos, .utensest')].map(x => x.className) : [],
    };
    h.remove(); return out;
  }, dias);

  // Bangu: copo 2 (caiu no salão) e prato 1 (de antes do motivo) há 3 dias, COPIADOS no dia
  // seguinte (orig_id), mais uma travessa 3 (lavagem) nova. Caxias: copo 1 (caiu no salão).
  // Norte: "Faltando" com motivo não é quebra. Bangu há 50 dias: fora dos 30.
  QROWS = [
    { loja: 'Bangu', data_operacao: iso(3), manutencao: [it(1, 'Copo de chopp', 2, { motivo: 'Caiu no salão' }), it(2, 'Prato fundo', 1)] },
    { loja: 'Bangu', data_operacao: iso(2), manutencao: [it(3, 'Copo de chopp', 2, { motivo: 'Caiu no salão', orig_id: 1 }), it(4, 'Prato fundo', 1, { orig_id: 2 }), it(5, 'Travessa', 3, { motivo: 'Quebrou na lavagem' })] },
    { loja: 'Bangu', data_operacao: iso(50), manutencao: [it(6, 'Copo de chopp', 7, { motivo: 'Cliente quebrou', status: 'Resolvido', confirmado_loja: true })] },
    { loja: 'Caxias', data_operacao: iso(1), manutencao: [it(7, 'Copo', 1, { motivo: 'Caiu no salão' })] },
    { loja: 'Norte Shopping', data_operacao: iso(1), manutencao: [it(8, 'Garfo', 4, { situacao: 'Faltando', motivo: 'Sumiu' })] },
  ];
  let p = await painel(30);
  check('a aba Utensílios tem o bloco "🔎 Quebras por motivo" com a janela da aba', p.tem && /Quebras por motivo — últimos 30 dias/.test(p.titulo), p);
  check('caiu no salão: 3 peças (Bangu 2 + Caxias 1), a cópia do dia seguinte não soma',
    p.linhas.some(l => /^Caiu no salão=3\|/.test(l) && /Bangu 2 · Caxias 1/.test(l)), p.linhas);
  check('quebrou na lavagem: 3 peças, só Bangu', p.linhas.some(l => /^Quebrou na lavagem=3\|/.test(l) && /Bangu 3/.test(l)), p.linhas);
  check('a % conta só as quebras com motivo (3 de 6 = 50%)', p.linhas.every(l => /50%/.test(l)), p.linhas);
  check('"Faltando" com motivo não entra, e o de 50 dias atrás fica fora dos 30',
    !p.linhas.some(l => /^Sumiu=|^Cliente quebrou=/.test(l)) && p.linhas.length === 2, p.linhas);
  check('a quebra de antes do motivo aparece à parte, dizendo por quê',
    /Sem motivo: 1 peça em 1 lançamento/.test(p.sem.replace(/\s+/g, ' ')) && /antes de 12\/12\/2026/.test(p.sem), p.sem);
  check('o total bate com o KPI de peças quebradas (3 + 3 + 1 = 7)', /Peças quebradas\s*7/i.test(p.kpi), p.kpi);   // /i: o rótulo do KPI aparece em maiúsculas no navegador (text-transform)
  check('o bloco fica entre "Quebras por loja" e o estoque', p.ordem.join('>') === 'utens-quebras>utens-motivos>utensest', p.ordem);

  p = await painel(90);
  check('em 90 dias entra o "Cliente quebrou" de 50 dias atrás (7 peças)', p.linhas.some(l => /^Cliente quebrou=7\|/.test(l)) && /últimos 90 dias/.test(p.titulo), p.linhas);
  check('a ordem é do motivo que mais quebrou pro que menos', /^Cliente quebrou=/.test(p.linhas[0] || ''), p.linhas);

  QROWS = [{ loja: 'Bangu', data_operacao: iso(2), manutencao: [it(9, 'Prato', 2)] }];
  p = await painel(30);
  check('só quebras antigas: o bloco aparece e diz que ainda não há quebra com motivo',
    p.tem && p.linhas.length === 0 && /Sem motivo: 2 peças/.test(p.sem.replace(/\s+/g, ' ')), p);
  QROWS = [];
  p = await painel(30);
  check('sem quebra nenhuma no período, o bloco não aparece', !p.tem, p);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
