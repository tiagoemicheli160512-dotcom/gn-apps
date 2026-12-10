// Painel › Operação › 📈 Efeito das travas (10/12/2026): cada loja contra ela mesma, 4 semanas
// antes da trava × semanas fechadas depois. NF (recebido × lançado, lançado conta até o
// recebido), Entrega com o contrapeso "não chegou" (suspeito = 10+ respondidos e 25%+), horas
// travada dos últimos 28 dias. Semana aberta não conta; Maglia fora. Só leitura.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const T = (d, h) => new Date(d + 'T' + h + ':00-03:00').toISOString();
const NF = (sem, slug, uk, rec, nf) => [{ tipo: 'rec', chave: slug, semana: sem, n: 10, valor: rec }, { tipo: 'nf', chave: uk, semana: sem, n: 5, valor: nf }];
const ENT = (sem, slug, n1, n2, n3, n4) => ({ tipo: 'ent', chave: slug, semana: sem, n1, n2, n3, n4, valor: null });
const ANTES = [].concat(
  NF('2026-10-19', 'caxias', 'CAXIAS', 1000, 0),           // 5 semanas antes: fora da conta
  ...['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16'].map(s => NF(s, 'caxias', 'CAXIAS', 1000, 200)),
  ...['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16'].map(s => NF(s, 'sao_goncalo', 'SÃO GONÇALO', 1000, 600)),
  ...['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16'].map(s => NF(s, 'bangu', 'BANGU', 1000, 2000)),
  NF('2026-11-16', 'maglia', 'MAGLIA', 1000, 0),
  [ENT('2026-11-09', 'itaquera', 50, 0, 0, 0), ENT('2026-11-09', 'caxias', 100, 84, 83, 0),
   ENT('2026-11-16', 'itaquera', 49, 49, 0, 49)]);   // repetida no "depois": conta 1 vez só
const DEPOIS = [].concat(
  NF('2026-11-23', 'caxias', 'CAXIAS', 1000, 900), NF('2026-11-30', 'caxias', 'CAXIAS', 1000, 1000),
  NF('2026-12-07', 'caxias', 'CAXIAS', 1000, 0),           // semana aberta: fora
  NF('2026-11-23', 'sao_goncalo', 'SÃO GONÇALO', 1000, 580), NF('2026-11-30', 'sao_goncalo', 'SÃO GONÇALO', 1000, 580),
  NF('2026-11-23', 'bangu', 'BANGU', 1000, 1000), NF('2026-11-30', 'bangu', 'BANGU', 1000, 1000),
  [ENT('2026-11-16', 'itaquera', 49, 49, 0, 49), ENT('2026-11-23', 'itaquera', 56, 56, 56, 56),
   ENT('2026-11-30', 'itaquera', 71, 2, 2, 2),              // prazo ainda não passou (sexta 11/12): fora
   ENT('2026-11-16', 'caxias', 50, 50, 44, 4), ENT('2026-11-23', 'caxias', 50, 50, 50, 4),
   ENT('2026-11-23', 'maglia', 50, 50, 50, 50)]);
const TRAV = [
  { loja: 'ITAQUERA', tipo: 'carnes', dia: '2026-12-08', hard: true, primeiro_em: T('2026-12-08', '10:00'), resolvido_em: T('2026-12-08', '20:00') },
  { loja: 'CAXIAS', tipo: 'entrega', dia: '2026-12-09', hard: false, primeiro_em: T('2026-12-09', '10:00'), resolvido_em: T('2026-12-09', '12:00') },
  { loja: 'BANGU', tipo: 'caixa', dia: '2026-11-01', hard: false, primeiro_em: T('2026-11-01', '10:00'), resolvido_em: T('2026-11-01', '22:00') }, // fora dos 28 dias
  { loja: 'MAGLIA', tipo: 'caixa', dia: '2026-12-09', hard: false, primeiro_em: T('2026-12-09', '08:00'), resolvido_em: null },
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-10T14:00:00-03:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && typeof _setDashTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  if (!(await page.evaluate(() => typeof _buildEfeitoTravasPanel === 'function'))) {
    console.log('FALHOU: a aba 📈 Efeito das travas não existe neste arquivo (contraprova esperada — é nova)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  const r = await page.evaluate(async ([ANTES, DEPOIS, TRAV]) => {
    const out = { chamadas: [] }; const abertos = [], pdfs = [];
    window.gnFetchJson = async (url, h, nome, fb, opts) => {
      out.chamadas.push({ nome, url, metodo: (opts && opts.method) || 'GET', body: opts && opts.body });
      if (nome === 'efeito:antes') return JSON.parse(JSON.stringify(ANTES));
      if (nome === 'efeito:depois') return JSON.parse(JSON.stringify(DEPOIS));
      if (nome === 'efeito:travas') return JSON.parse(JSON.stringify(TRAV));
      return fb === undefined ? [] : fb;
    };
    window.open = (u) => { abertos.push(decodeURIComponent(String(u).split('text=')[1] || '')); return null; };
    window.gnRelatorioPDF = (o) => pdfs.push(o);
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    _setDashTab('efeito');
    for (let i = 0; i < 50 && !document.querySelector('.eft-nf'); i++) await new Promise(r => setTimeout(r, 100));
    const sec = document.getElementById('dash-section');
    out.botao = [...sec.querySelectorAll('.dash-tab')].map(b => b.textContent.trim());
    out.seletor = !!sec.querySelector('.period-row');
    out.kpis = (document.querySelector('.eft-kpis') || {}).textContent.replace(/\s+/g, ' ');
    out.nf = [...document.querySelectorAll('.eft-nf')].map(e => e.dataset.loja + ': ' + e.querySelector('.eft-nf-num').textContent.replace(/\s+/g, ' ').trim());
    out.parado = (document.querySelector('.eft-parado') || {}).textContent || '';
    out.maglia = sec.textContent.includes('Maglia');
    document.querySelector('.eft-nf[data-loja="CAXIAS"] [onclick]').click();
    out.serie = (document.querySelector('.eft-nf[data-loja="CAXIAS"] .eft-serie') || {}).textContent || '';
    out.ent = [...document.querySelectorAll('.eft-ent')].map(e => e.dataset.loja + (e.classList.contains('eft-susp') ? '*' : '') + ': ' + [...e.querySelectorAll('td')].slice(1).map(td => td.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
    out.hrs = [...document.querySelectorAll('.eft-hrs')].map(e => e.dataset.loja + ': ' + e.textContent.replace(/\s+/g, ' ').trim());
    out.estouro = [...sec.querySelectorAll('.eft-nf,.eft-hrs,.eft-kpis')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).length;
    out.pagLarg = document.documentElement.scrollWidth;
    gerarWppEfeito(); out.wpp = abertos.pop() || '';
    gerarPDFEfeito(); out.pdf = pdfs.pop();
    return out;
  }, [ANTES, DEPOIS, TRAV]);
  const rpcs = r.chamadas.filter(c => /efeito:/.test(c.nome));
  check('a aba aparece em Operação › Cobrança e rotina', r.botao.includes('📈 Efeito das travas'), r.botao);
  check('sem seletor de período (a aba tem a janela dela, não o Dia/Semana/Mês)', r.seletor === false, r.seletor);
  check('rede NF: 60% → 84% (lançado acima do recebido conta só até o recebido)', /60% → 84%/.test(r.kpis), r.kpis);
  check('rede Entrega respondida 56% → 100% e "não chegou" 0% → 55% (8% sem as suspeitas)', /56% → 100%/.test(r.kpis) && /0% → 55%/.test(r.kpis) && /sem as suspeitas: 8%/.test(r.kpis), r.kpis);
  check('NF ordenada pelo ganho: Caxias 20% → 95% (+75) primeiro', r.nf[0] === 'CAXIAS: 20% → 95%+75', r.nf);
  check('semana 5 antes (19/10) e semana aberta (07/12) ficam fora', r.nf[0].startsWith('CAXIAS: 20% → 95%'), r.nf);
  check('Bangu: NF acima do recebido = 100% → 100%', r.nf.includes('BANGU: 100% → 100%0'), r.nf);
  check('São Gonçalo parada abaixo de 80% vira aviso (60% → 58%)', /São Gonçalo \(60% → 58%\)/.test(r.parado), r.parado);
  check('toque na loja mostra semana a semana', /26\/10 20%/.test(r.serie) && /23\/11 90%/.test(r.serie) && /30\/11 100%/.test(r.serie) && !/07\/12/.test(r.serie), r.serie);
  check('Entrega: Itaquera suspeita no topo, 0% → 100% respondido e "não chegou" — → 100%', r.ent[0] === 'ITAQUERA*: 0% → 100%+100 | 0% → 53%+53 | — → 100%', r.ent);
  check('semana de entrega com prazo aberto (30/11) não conta', !r.ent.some(e => /61%/.test(e)), r.ent);
  check('Caxias: 84% → 100% respondido, 0% → 8% não chegou (piorar o "não chegou" fica vermelho)', r.ent.includes('CAXIAS: 84% → 100%+16 | 83% → 94%+11 | 0% → 8%+8'), r.ent);
  check('linha repetida entre as duas buscas conta uma vez só', r.ent[0].includes('0% → 100%'), r.ent);
  check('horas: últimos 28 dias, Itaquera (10h) antes de Caxias (2h, com o ganho da NF)', r.hrs.length === 2 && /^ITAQUERA: .*10h/.test(r.hrs[0]) && /^CAXIAS: .*2h.*NF \+75/.test(r.hrs[1]), r.hrs);
  check('Maglia fora de tudo', !r.maglia && !/Maglia/.test(r.wpp));
  check('busca: antes 19/10–22/11 e depois desde 16/11 até hoje (+ notas; base do registro ainda não)', rpcs.length === 4 && JSON.parse(rpcs[0].body).p_de === '2026-10-19' && JSON.parse(rpcs[0].body).p_ate === '2026-11-22' && JSON.parse(rpcs[1].body).p_de === '2026-11-16' && JSON.parse(rpcs[1].body).p_ate === '2026-12-10' && /dia=gte\.2026-11-13/.test(rpcs[2].url) && rpcs[3].nome === 'efeito:notas', rpcs);
  check('só leitura: nada além das consultas rpc e 1 GET', rpcs.filter(c => c.metodo === 'POST').every(c => /rpc\/gn_efeito_(travas|notas)$/.test(c.url)) && rpcs[2].metodo === 'GET', rpcs.map(c => c.metodo + ' ' + c.url));
  check('nada estoura a tela do celular', r.estouro === 0 && r.pagLarg <= 390, [r.estouro, r.pagLarg]);
  check('WhatsApp: rede, NF por loja e Itaquera suspeita', /EFEITO DAS TRAVAS/.test(r.wpp) && /Caxias: 20% → 95%/.test(r.wpp) && /Itaquera: .*suspeito/.test(r.wpp), r.wpp);
  check('PDF: KPIs da rede', r.pdf && r.pdf.kpis[0].valor === '60% → 84%', r.pdf && r.pdf.kpis);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
