// Varredura da Página Inicial e do Painel (25/12/2026, "Pode corrigir tudo do Painel"):
// bolinhas só da loja aberta, meta de hoje pelo dia da semana, Dia a Dia legível a 360 px, CMV sem cobrar dia
// que não chegou, Atenção contando loja de verdade, próxima data em que a loja abre, Maglia fora do que ela não usa
// e leituras menores.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + String(JSON.stringify(x)).slice(0, 600)); };
const parte = async (nome, f) => { try { await f(); } catch (e) { check(nome + ' (rodou até o fim)', false, String(e.message).slice(0, 300)); } };

(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await b.newContext({ viewport: { width: 360, height: 800 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-24T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e.message || e)));
  await p.goto('file://' + HOME);
  try { await CAMINHOS.esperarApp(p, ['LOJAS_LISTA', 'masterLoja'], ['_renderVendaMesHome', 'loadManutBadge', 'renderDashboard']); }
  catch (e) { console.log('FALHOU: a Home não carregou\n\n0 OK, 1 falhou'); process.exit(1); }
  await p.evaluate(() => { document.getElementById('home-screen').style.display = 'block'; });

  // ── 1 e 2. Bolinhas dos apps ─────────────────────────────────────────────
  await parte('bolinhas', async () => {
    const r = await p.evaluate(async () => {
      const hoje = '2026-12-24', it = n => Array.from({ length: n }, (_, i) => ({ id: 'm' + n + i, descricao: 'conserto numero ' + n + '-' + i, setor: 'SALAO', status: 'Pendente' }));
      const chk = [{ loja: 'Nova América', data_operacao: hoje, manutencao: it(4), faltas: [1, 2, 3] }, { loja: 'Bangu', data_operacao: hoje, manutencao: it(9), faltas: [1, 2, 3, 4, 5] }];
      const urls = [], orig = window.gnFetchJson, of = window.fetch;
      const resp = u => { u = decodeURIComponent(u); urls.push(u); if (!/checklist_diario/.test(u)) return []; const m = u.match(/[?&]loja=eq\.([^&]+)/); return chk.filter(x => !m || x.loja === m[1]); };
      window.gnFetchJson = async u => resp(u);
      window.fetch = async u => { const j = resp(String(u)); return { ok: true, status: 200, json: async () => j, text: async () => JSON.stringify(j) }; };
      localStorage.setItem('gn_faltas_hoje', JSON.stringify({ count: 8, date: hoje }));
      ['manutencao', 'pedidos', 'utensilios'].forEach(k => { if (!document.getElementById('badge-' + k)) { const s = document.createElement('span'); s.id = 'badge-' + k; document.body.appendChild(s); } });
      const txt = k => { const e = document.getElementById('badge-' + k); return { t: e.textContent, n: e.dataset.n || '' }; };
      const o = {};
      try {
        _manutRedeCache = null; await loadManutBadge('NOVA AMERICA'); o.manutLoja = txt('manutencao');
        o.urlsManut = urls.filter(u => /manutencao/.test(u));
        _manutRedeCache = null; await loadManutBadge(null); o.manutRede = txt('manutencao');
        _manutRedeCache = null; await loadManutBadge('NOVA AMERICA'); o.manutDeNovo = txt('manutencao');
        await loadFaltasBadge('NOVA AMERICA'); o.faltasLoja = txt('pedidos'); await loadFaltasBadge(null); o.faltasRede = txt('pedidos');
      } finally { window.gnFetchJson = orig; window.fetch = of; localStorage.removeItem('gn_faltas_hoje'); }
      return o;
    });
    check('Manutenção: a loja vê só as dela (4), não as da rede', r.manutLoja.n === '4', r.manutLoja);
    check('…e só busca o Check-list dela', r.urlsManut.length > 0 && r.urlsManut.every(u => /loja=eq\.Nova América/.test(u)), r.urlsManut);
    check('…em Todas as lojas continua a rede (13)', r.manutRede.n === '13', r.manutRede);
    check('…e voltar pra loja não reaproveita o número da rede', r.manutDeNovo.n === '4', r.manutDeNovo);
    check('Pedidos: 3 faltas da loja, mesmo com o total da rede guardado no aparelho', r.faltasLoja.n === '3', r.faltasLoja);
    check('…e em Todas as lojas, 8', r.faltasRede.n === '8', r.faltasRede);
    const u = await p.evaluate(async () => {
      const orig = window.gnFetchJson, of = window.fetch, t = []; let saldo;
      const fn = String(loadUtensiliosBadge);
      const rodar = async s => { saldo = s;
        window.gnFetchJson = async () => [{ all_data: { utensilios_saldo: saldo }, utensilios_saldo: saldo, saldo, s: saldo }];
        window.fetch = async () => ({ ok: true, status: 200, json: async () => [{ all_data: { utensilios_saldo: saldo }, utensilios_saldo: saldo, saldo, s: saldo }] });
        await loadUtensiliosBadge('BANGU'); const e = document.getElementById('badge-utensilios'); t.push({ t: e.textContent, n: e.dataset.n || '' }); };
      try { await rodar({ copo: { nome: 'Copo', qtd: 10 }, prato: { nome: 'Prato', qtd: 0 }, garfo: { nome: 'Garfo', qtd: 5 } }); await rodar({ copo: { nome: 'Copo', qtd: 10 }, garfo: { nome: 'Garfo', qtd: 5 } }); }
      finally { window.gnFetchJson = orig; window.fetch = of; }
      return { t, fn: fn.slice(0, 700) };
    });
    check('Utensílios: a bolinha mostra a peça zerada (1), não o total de peças', u.t[0].n === '1' && /1 zerada de 3 peças/.test(u.t[0].t), u);
    check('…sem zerada, não tem número de pendência', u.t[1].n === '' && /2 peças/.test(u.t[1].t), u);
  });

  // ── 3. Dia a Dia ─────────────────────────────────────────────────────────
  await parte('dia a dia', async () => {
    const r = await p.evaluate(() => {
      session = { id: 1, nome: 'T', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      document.getElementById('dash-section').style.display = 'block';
      const fat = {}; _lojasFatConsolidado().forEach(k => { fat[k] = 46000; }); _dashFat = fat; _dashFatPrev = fat; _dashTab = 'fat'; _dashPer = 'sem';
      _dashFatDia = { '2026-12-21': 203700, '2026-12-22': 210200, '2026-12-23': 198000, '2026-12-24': 240500 }; _dashComDia = [10100, 9100, 8100, 11200, 0, 0, 0];
      _dashMetas = {}; _dashMetasCarregadas = true; _dashMetasSyncEm = Date.now(); renderDashboard();
      const tab = [...document.querySelectorAll('#dash-section table')].find(t => /203,7k/.test(t.textContent)); if (!tab) return null;
      const larg = el => { const g = document.createRange(); g.selectNodeContents(el); const a = g.getBoundingClientRect(); return [a.left, a.right]; };
      let cobre = 0; [...tab.rows].forEach(tr => { const c = [...tr.cells].map(larg); for (let i = 1; i < c.length; i++) if (c[i][1] > c[i][0] && c[i][0] < c[i - 1][1] - 0.5) cobre++; });
      return { cobre, txt: tab.textContent.replace(/\s+/g, ' '), titulo: tab.closest('div').parentElement.textContent.includes('em R$') };
    });
    check('Dia a Dia a 360 px: nenhum valor cobre o do lado', r && r.cobre === 0, r);
    check('…e o título diz que é em R$', r && r.titulo, r);
  });

  // ── 4. CMV teórico ───────────────────────────────────────────────────────
  await parte('cmv', async () => {
    const r = await p.evaluate(() => {
      window.GN_LOJAS_FECHADAS_BANCO = [{ data: '2026-12-22', loja_slug: 'caxias' }];
      const c = window.gnCmvTeorico.calcular({ cad: [], d: { cat: {}, fichas: [] }, lojas: ['BANGU', 'CAXIAS'], ini: '2026-12-21', fim: '2026-12-27', hoje: '2026-12-24', fatDia: {},
        rows: [{ loja: 'BANGU', data: '2026-12-21', itens: {} }, { loja: 'BANGU', data: '2026-12-22', itens: {} }, { loja: 'BANGU', data: '2026-12-23', itens: {} }, { loja: 'BANGU', data: '2026-12-24', itens: {} }, { loja: 'CAXIAS', data: '2026-12-21', itens: {} }] });
      window.GN_LOJAS_FECHADAS_BANCO = [];
      return { b: [c.porLoja.BANGU.nDias, c.porLoja.BANGU.diasEsp], c: [c.porLoja.CAXIAS.nDias, c.porLoja.CAXIAS.diasEsp], rede: [c.rede.dias, c.rede.diasEsp] };
    });
    check('CMV: hoje e os dias que não chegaram não são "sem lançamento" (Bangu 4 de 4)', JSON.stringify(r.b) === '[4,4]', r);
    check('…dia de loja fechada também não (Caxias 1 de 2)', JSON.stringify(r.c) === '[1,2]', r);
    check('…e a rede soma as lojas (5 de 6)', JSON.stringify(r.rede) === '[5,6]', r);
  });

  // ── 6. Comparativo 2027 ──────────────────────────────────────────────────
  await parte('comparativo', async () => {
    const r = await p.evaluate(() => {
      const d = (data, nome, passou) => ({ data, nome, passou: !!passou, chave: nome });
      const ds = [d('2027-01-20', 'São Sebastião'), d('2027-01-01', 'Ano Novo'), d('2026-12-25', 'Natal', true)];
      window.GN_LOJAS_FECHADAS_BANCO = [{ data: '2027-01-01', loja_slug: '*' }]; const a = _c27Prox(ds, null), l = _c27Prox(ds, { k: 'BANGU' });
      window.GN_LOJAS_FECHADAS_BANCO = [{ data: '2027-01-01', loja_slug: 'caxias' }]; const b = _c27Prox(ds, null);
      window.GN_LOJAS_FECHADAS_BANCO = [];
      return { a: a.prox.nome, f: _c27FechadasTxt(a.fechadas, null), l: l.prox.nome, b: b.prox.nome, bf: b.fechadas.length };
    });
    check('Comparativo: com tudo fechado em 01/01, a próxima data é a seguinte', r.a === 'São Sebastião' && r.l === 'São Sebastião', r);
    check('…e a tela diz que no Ano Novo as lojas estão fechadas', /Ano Novo \(01\/01\): lojas fechadas/.test(r.f), r);
    check('…uma loja só fechada não tira a data da rede', r.b === 'Ano Novo' && r.bf === 0, r);
  });

  // ── 7 e 8. Maglia ────────────────────────────────────────────────────────
  await parte('maglia', async () => {
    const r = await p.evaluate(() => {
      _dashChk = new Set(LOJAS_LISTA.filter(k => k !== 'MAGLIA')); renderDashboard();
      const chk = [...document.querySelectorAll('#dash-section .kpi-tile')].map(e => e.innerText.replace(/\s+/g, ' ')).find(t => /CHK/i.test(t));
      const n = LOJAS_LISTA.filter(k => k !== 'MAGLIA').length;
      const kpi = () => [...document.querySelectorAll('#dash-section .kpi-tile')].map(e => e.innerText.replace(/\s+/g, ' ')).find(t => /CHK/i.test(t));
      window.GN_LOJAS_FECHADAS_BANCO = [{ data: '2026-12-24', loja_slug: '*' }]; renderDashboard(); const fech = kpi(); window.GN_LOJAS_FECHADAS_BANCO = [];
      const iss = _checarCoberturaGerencia({}).map(i => i.loja + ':' + i.tipo);
      return { chk, fech, n, maglia: iss.filter(x => /^MAGLIA/.test(x)), bangu: iss.filter(x => /^BANGU/.test(x)) };
    });
    check('CHK Hoje: todas as que usam o Check-list em dia, sem contar a Maglia', new RegExp(r.n + '/' + r.n).test(r.chk) && /todas em dia/.test(r.chk), r);
    check('…e com as lojas fechadas no dia diz isso, sem cobrar', /lojas fechadas hoje/.test(r.fech), r.fech);
    check('Xadrez: a Maglia não é cobrada por gerente e sub', r.maglia.length === 0, r.maglia);
    check('…as outras continuam', r.bangu.length === 2, r.bangu);
  });

  // ── 9. Leitura do repique ────────────────────────────────────────────────
  await parte('repique', async () => {
    const r = await p.evaluate(async () => {
      const of = window.fetch; let url = '';
      window.fetch = async u => { url = decodeURIComponent(String(u)); const idx = (url.match(/all_data->"(\d+)"/) || [])[1] || '50'; const br = [100, '20.5', 0, 0, 0, 0, 0];
        const j = /brutos:all_data/.test(url) ? [{ loja: LOJA_COM_KEY.BANGU || 'BANGU', brutos: br }, { loja: 'X', brutos: null }] : [{ loja: LOJA_COM_KEY.BANGU || 'BANGU', all_data: { [idx]: { brutos: br } } }]; return { ok: true, json: async () => j }; };
      try { const x = await _fetchComDia('2026-12-21'); return { url, t: x.totals, b: x.byLoja.BANGU }; } finally { window.fetch = of; }
    });
    check('Repique por dia: pede só os 7 números da semana, não o Gorjetas inteiro', /brutos:all_data->"50"->brutos/.test(r.url), r.url);
    check('…com o mesmo resultado', r.t[0] === 100 && r.t[1] === 20.5 && r.b[1] === 20.5, r);
    const u = await p.evaluate(async () => { const orig = window.gnFetchJson, l = []; window.gnFetchJson = async (x, h, c, fb) => { l.push(decodeURIComponent(x)); return []; };
      try { await window.gnAcomp.carregar({ lojas: ['SÃO GONÇALO'] }); const a = l.filter(x => /gn_vendidos_diario/.test(x) && /totais/.test(x)); l.length = 0; await window.gnAcomp.carregar({}); return { a, b: l.filter(x => /gn_vendidos_diario/.test(x) && /totais/.test(x)) }; } finally { window.gnFetchJson = orig; } });
    check('Acompanhamento da loja: vendidos só dela', u.a.length === 1 && /loja=eq\.SÃO GONÇALO/.test(u.a[0]), u);
    check('…e no Painel, de todas', u.b.length === 1 && !/loja=eq/.test(u.b[0]), u);
  });

  // ── 10. Meta de hoje ─────────────────────────────────────────────────────
  await parte('meta de hoje', async () => {
    const r = await p.evaluate(() => {
      // Vende 1.000 de segunda a quinta, 2.000 na sexta, 4.000 no sábado, 3.000 no domingo.
      const PESO = [3000, 1000, 1000, 1000, 1000, 2000, 4000], iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const serie = (ate, f) => { const o = {}; for (let d = new Date(2026, 10, 1, 12); iso(d) <= ate; d.setDate(d.getDate() + 1)) o[iso(d)] = PESO[d.getDay()] * (f || 1); return o; };
      const h = new Date(2026, 11, 24, 14), fech = d => d === '2026-12-25';
      const soma = [...Array(31)].map((_, i) => new Date(2026, 11, i + 1, 12)).filter(d => iso(d) !== '2026-12-25').reduce((s, d) => s + PESO[d.getDay()], 0);
      const quinta = _metaHojeLoja(serie('2026-12-23'), h, 100000, fech);
      const comFeriado = serie('2026-12-23'); comFeriado['2026-11-05'] = 90000;
      let total = 0; for (let i = 1; i <= 31; i++) { const x = _metaHojeLoja(Object.assign(serie('2026-11-30'), {}), new Date(2026, 11, i, 12), 100000, fech); if (x && !x.fechada) total += x.valor; }
      return { esperado: 100000 * 1000 / soma, quinta, sabado: _metaHojeLoja(serie('2026-12-25'), new Date(2026, 11, 26, 12), 100000, fech).valor / quinta.valor, feriado: _metaHojeLoja(comFeriado, h, 100000, fech).valor,
        total, fechada: _metaHojeLoja(serie('2026-12-24'), new Date(2026, 11, 25, 12), 100000, fech), batida: _metaHojeLoja(serie('2026-12-23', 5), h, 100000, fech), sem: _metaHojeLoja(serie('2026-12-23'), h, 0, fech), novo: _metaHojeLoja({ '2026-12-17': 500 }, h, 100000, fech) };
    });
    check('Meta de hoje: a parte da meta do mês que cabe a uma quinta', r.quinta.modo === 'meta' && Math.abs(r.quinta.valor - r.esperado) < 0.01, r);
    check('…sábado (vende 4×) tem meta 4× maior', Math.abs(r.sabado - 4) < 1e-9, r.sabado);
    check('…somando os dias abertos dá a meta do mês', Math.abs(r.total - 100000) < 0.5, r.total);
    check('…um feriado fora da curva não vira régua', Math.abs(r.feriado - r.quinta.valor) < 0.01, r.feriado);
    check('…loja fechada hoje: sem meta', r.fechada && r.fechada.fechada === true, r.fechada);
    check('…meta do mês batida ou sem meta: o que o dia costuma vender', r.batida.modo === 'batida' && r.batida.valor === 5000 && r.sem.modo === 'costuma' && r.sem.valor === 1000, [r.batida, r.sem]);
    check('…loja com pouca venda: não inventa', r.novo === null, r.novo);
    const t = await p.evaluate(async () => {
      const orig = window.gnFetchJson, v = []; for (let d = new Date(2026, 10, 1, 12); d <= new Date(2026, 11, 23, 13); d.setDate(d.getDate() + 1)) v.push({ data_operacao: d.toISOString().slice(0, 10), venda_salao: d.getDay() === 0 ? 3000 : 1000, venda_delivery: 0 });
      const ler = async f => { window.GN_LOJAS_FECHADAS_BANCO = f; window.gnFetchJson = async u => /gn_metas_lojas/.test(u) ? [{ meta_mensal: 100000 }] : /checklist_diario/.test(u) ? v : [];
        await _renderVendaMesHome(true, { loja: 'SÃO GONÇALO', cargo: 'gerente' }, false); return document.getElementById('venda-mes-home-card').innerText.replace(/\s+/g, ' '); };
      try { masterLoja = null; return { a: await ler([]), f: await ler([{ data: '2026-12-24', loja_slug: '*' }]) }; } finally { window.gnFetchJson = orig; window.GN_LOJAS_FECHADAS_BANCO = []; }
    });
    check('…a tela explica de onde vem o número', /Meta de hoje \(24\/12\): parte da meta do mês que cabe a uma quinta/.test(t.a) && /Costuma vender R\$ 1\.000,00/.test(t.a), t.a);
    check('…e diz quando a loja está fechada', /Loja fechada hoje: sem meta para o dia/.test(t.f), t.f);
  });

  check('nenhum erro de JavaScript', !erros.length, erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
