// Acompanhamento — relatório simples (03/12/2026): "teria como ter uma opção de gerar um que
// só tivesse inicial + entrada − saída = teórico, o real e a diferença. Quero algo que só de
// olhar a gerência entenda sem ter dúvidas."
// Seletor "Relatório: Completo | Simples" acima dos botões; vale pro WhatsApp, PDF e PDF no
// Whats. Uma linha por item com a conta escrita; a diferença é a MESMA da grade.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const BANCO_JS = `
  const CAT_CS = 'cat-cs-rj', CAT_LATA = 'cat-lata';
  const carnesPed = { carne_sol: { inicial: 50, ter: 40, qua: 42, ent_ter: 10 }, picanha: { inicial: 20, ter: 17, qua: 15.2 }, carne_seca: { inicial: 10, ter: 10 }, camarao: { inicial: 8, ter: 4, qua: 4 } };
  const tot = (cs, pc, cam) => ({ carne_sol: cs, picanha: pc, carne_seca: 0, camarao: cam, coca_un: 10, chopp_l_claro: 0, chopp_l_vinho: 0 });
  window.__BANCO = {
    'acomp:carnes': [{ loja: 'Pedreira', semana_inicio: '2026-11-23', carnes: carnesPed, updated_at: '2026-11-25T14:00:00Z' }],
    'acomp:vendidos': [
      { loja: 'PEDREIRA', data: '2026-11-23', totais: tot(10, 3, 4), itens: { coca_lata: { q: 10 } } },
      { loja: 'PEDREIRA', data: '2026-11-24', totais: tot(6, 1.8, 0), itens: { coca_lata: { q: 10 } } },
      { loja: 'PEDREIRA', data: '2026-11-25', totais: tot(5, 1, 0), itens: { coca_lata: { q: 10 } } },
    ],
    'acomp:rodizio': [],
    'acomp:cadastro': [{ id: 'coca_lata', grupo: 'coca', nome: 'Coca-Cola lata 350 ml', item_estoque: 37, ativo: true }],
    'acomp:choppCont': [], 'acomp:choppEnt': [],
    'acomp:carnesCat': [{ id: CAT_CS, item_id: 207, origem_item_id: null, regiao: 'RJ' }],
    'acomp:carnesRec': [],
    'acomp:estoqueCat': [{ id: CAT_LATA, item_id: 37, origem_item_id: null, und_por_caixa: 12 }],
    'acomp:estoqueCont': [{ loja_slug: 'pedreira', catalogo_id: CAT_LATA, atual: 100, data_contagem: '2026-11-23', criado_em: '2026-11-23T13:00:00Z' }],
    'acomp:estoqueRec': [], 'acomp:estoquePend': [],
    // (picanha e camarão com preço também: na Pedreira batem, então a falta segue R$ 70;
    //  o custo fica em cache no módulo, por isso já entra aqui pro teste do destaque.)
    'acomp:custos': [{ item_id: 207, custo: 50, und_por_caixa: 1, atualizado_em: '2026-11-20' }, { item_id: 392, custo: 80, und_por_caixa: 1, atualizado_em: '2026-11-20' }, { item_id: 237, custo: 60, und_por_caixa: 1, atualizado_em: '2026-11-20' }],
  };
  window.gnFetchJson = async (url, h, nome, fb) => nome in window.__BANCO ? JSON.parse(JSON.stringify(window.__BANCO[nome])) : (fb === undefined ? [] : fb);
`;

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-11-26T14:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnAcomp; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
  }
  if (!(await page.evaluate(() => typeof gnAcomp.relSimplesTexto === 'function'))) {
    console.log('FALHOU: o relatório simples não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  await page.evaluate(BANCO_JS);
  const r = await page.evaluate(async () => {
    const out = {}; const abertos = [], pdfs = [], compart = [];
    try { localStorage.removeItem('gn_acomp_rel_fmt'); } catch (e) {}
    window.open = (u) => { abertos.push(decodeURIComponent(String(u).split('text=')[1] || '')); return null; };
    window.gnRelatorioPDF = (o) => pdfs.push(o);
    window.gnRelatorioPDFCompartilhar = async (o) => { compart.push(o); };
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    _setDashTab('acomp');
    for (let i = 0; i < 40 && !document.querySelector('#acomp-painel .acomp-cel'); i++) await new Promise(r => setTimeout(r, 100));
    const el = document.getElementById('acomp-painel');
    const fmtAtivo = () => [...el.querySelectorAll('.acomp-fmt-b')].filter(b => /rgb\(17, 17, 17\)|var\(--t1/.test(b.getAttribute('style').split('background:')[1] || '')).map(b => b.dataset.fmt);
    out.fmts = [...el.querySelectorAll('.acomp-fmt-b')].map(b => b.dataset.fmt);
    out.padrao = fmtAtivo();
    el.querySelector('.acomp-rel-wpp').click(); out.wppCompleto = abertos.pop();
    el.querySelector('.acomp-fmt-b[data-fmt=simples]').click();
    out.depois = fmtAtivo();
    el.querySelector('.acomp-rel-wpp').click(); out.wppRede = abertos.pop();
    const cb = el.querySelector('.acomp-rel-loja[value="PEDREIRA"]'); cb.checked = true; cb.onchange();
    el.querySelector('.acomp-rel-wpp').click(); out.wppPed = abertos.pop();
    el.querySelector('.acomp-rel-pdf').click(); out.pdf = pdfs.pop();
    el.querySelector('.acomp-rel-pdfwpp').click(); await new Promise(r => setTimeout(r, 50)); out.compart = compart.pop();
    out.pdfHtml = gnRelatorioHtml(out.pdf);
    // A diferença do simples é o número da grade, item a item (carnes).
    const st = gnAcomp; const res = await st.carregar({ off: 0 });
    const p = res.porLoja.PEDREIRA, linhas = st.simplesItens(res, p);
    out.igualGrade = st.CARNES.map((c, i) => { const cel = st.celula(res, p, st.ITENS[i]); return { c: c.key, grade: cel.saldo, simples: linhas[i].r.dif, sem: linhas[i].r.sem }; });
    // Lembra a escolha: redesenhar a aba volta em Simples.
    _setDashTab('acomp');
    for (let i = 0; i < 40 && !document.querySelector('#acomp-painel .acomp-cel'); i++) await new Promise(r => setTimeout(r, 100));
    out.lembra = localStorage.getItem('gn_acomp_rel_fmt');
    // Volta pro Completo: o relatório de antes continua igual.
    const el2 = document.getElementById('acomp-painel');
    el2.querySelector('.acomp-fmt-b[data-fmt=completo]').click();
    el2.querySelector('.acomp-rel-wpp').click(); out.wppVolta = abertos.pop();
    // Corrente quebrada: dia sem vendidos no meio — a conta começa depois da quebra e avisa.
    const G = window.gnCarnesDiario;
    const dias = G.dias('picanha', { inicial: 20, ter: 18, qua: 15, qui: 12 }, [2, null, 3, 0, 0, 0, 0]);
    const pFake = { carnes: { picanha: { dias } }, chopp: null, coca: {} };
    out.quebra = st.simplesItens({ vigente: true, cocaNomes: {} }, pFake).find(l => l.label === 'Picanha').r;
    // Home da loja (gerente): o mesmo seletor, relatório só da loja.
    session = { id: 7, nome: 'Ana', cargo: 'gerente', loja: 'PEDREIRA', permissoes: {}, ts: Date.now() }; masterLoja = '';
    try { showHome(session); } catch (e) {}
    for (let i = 0; i < 40 && !document.querySelector('#acomp-home-loja .acomp-cel'); i++) await new Promise(r => setTimeout(r, 100));
    const h = document.getElementById('acomp-home-loja');
    out.homeFmt = !!h.querySelector('.acomp-fmt-b[data-fmt=simples]');
    h.querySelector('.acomp-fmt-b[data-fmt=simples]').click();
    h.querySelector('.acomp-rel-wpp').click(); out.wppHome = abertos.pop();
    out.scroll = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return out;
  });
  const ped = (r.wppRede || '').split('🏪').slice(1).find(x => /Pedreira/.test(x)) || '';
  check('seletor "Relatório: Completo | Simples", começa no Completo', r.fmts.join('|') === 'completo|simples' && r.padrao.join() === 'completo', r);
  check('no Completo o WhatsApp continua o de antes', /\*ACOMPANHAMENTO — CARNES E BEBIDAS — REDE\*/.test(r.wppCompleto), (r.wppCompleto || '').slice(0, 120));
  check('ao tocar em Simples ele fica marcado', r.depois.join() === 'simples', r.depois);
  check('WhatsApp simples da rede: título, período, a conta explicada e um bloco por loja',
    /\*ESTOQUE DA SEMANA — REDE\*/.test(r.wppRede) && /Semana atual · 23\/11 a hoje/.test(r.wppRede) && /Inicial \+ Entrada − Saída \(vendido\) = Teórico\. Diferença = Real − Teórico \(negativo = faltou\)/.test(r.wppRede) && (r.wppRede.match(/🏪/g) || []).length === 11, (r.wppRede || '').slice(0, 300));
  check('Pedreira carne de sol: 50,0 + 9,4 − 16,0 = 43,4 · real 42,0 · −1,4 (entrada já sem os 6% da salga)', /🔴 Carne de sol \(kg\): 50,0 \+ 9,4 − 16,0 = 43,4 · real 42,0 · dif\. −1,4/.test(ped), ped);
  check('Pedreira picanha bate: 20,0 + 0,0 − 4,8 = 15,2 · real 15,2 · ✓', /✅ Picanha \(kg\): 20,0 \+ 0,0 − 4,8 = 15,2 · real 15,2 · dif\. ✓ 0,0/.test(ped), ped);
  check('Coca na semana em curso: a conta até hoje, real "—" e o aviso de que fecha na segunda', /⏳ Coca lata 350 ml \(un\): 100 \+ 0 − 30 = 70 · real — · dif\. — \(o real sai na segunda/.test(ped), ped);
  check('item sem dado diz o porquê (chopp sem contagem)', /⚪ Chopp claro: sem dado \(sem a contagem de barris/.test(ped), ped);
  check('falta em R$ no topo e na loja: carne de sol 1,4 kg × R$ 50 = R$ 70 (lojas sem falta dizem "sem falta")',
    /Falta total ≈ \*R\$ 70\* \(custo do catálogo\)/.test(r.wppRede) && /\*Pedreira\* — falta ≈ R\$ 70/.test(r.wppRede) && /\*Bangu\* — sem falta/.test(r.wppRede), (r.wppRede || '').slice(0, 400));
  check('PDF simples: falta ≈ R$ 70 no topo e no nome da loja', /acomp-falta-total[^>]*>Falta ≈ <span style="color:#b91c1c">R\$ 70/.test(r.pdf.html) && /Pedreira<\/span><span[^>]*#b91c1c">falta ≈ R\$ 70/.test(r.pdf.html), (r.pdf.html || '').slice(0, 900));
  check('loja marcada → só ela', /— PEDREIRA\*/.test(r.wppPed) && (r.wppPed.match(/🏪/g) || []).length === 1, (r.wppPed || '').slice(0, 160));
  check('PDF simples: título, tabela Inicial | Entrada | Saída | Teórico | Real | Diferença, falta em vermelho',
    r.pdf && r.pdf.titulo === 'Estoque da semana — Pedreira' && /Inicial<\/th><th[^>]*>Entrada<\/th><th[^>]*>Saída<\/th><th[^>]*>Teórico<\/th><th[^>]*>Real<\/th><th[^>]*>Diferença/.test(r.pdf.html) &&
    /= 43,4/.test(r.pdf.html) && /#fee2e2;color:#b91c1c">−1,4/.test(r.pdf.html), r.pdf && { t: r.pdf.titulo, h: (r.pdf.html || '').slice(0, 300) });
  check('PDF simples: a legenda da conta em cima (negativo = faltou, positivo = sobrou, ✓ = bate)', /Inicial \+ Entrada − Saída = Teórico/.test(r.pdfHtml) && /negativo = faltou/.test(r.pdfHtml) && /positivo = sobrou/.test(r.pdfHtml));
  check('PDF no Whats: o mesmo PDF simples', r.compart && r.compart.titulo === 'Estoque da semana — Pedreira' && r.compart.html === r.pdf.html);
  check('a diferença do simples é a mesma da grade em todas as carnes', r.igualGrade.every(x => x.sem ? x.grade === undefined : Math.abs(x.grade - x.simples) < 1e-9), r.igualGrade);
  check('a escolha fica lembrada ao reabrir a aba', r.lembra === 'simples', r.lembra);
  check('de volta ao Completo, o relatório de antes', /\*ACOMPANHAMENTO — CARNES E BEBIDAS/.test(r.wppVolta), (r.wppVolta || '').slice(0, 100));
  check('dia sem vendidos no meio: a conta começa depois da quebra e a linha avisa',
    r.quebra && r.quebra.ini === 15 && r.quebra.real === 12 && Math.abs(r.quebra.dif - (12 - (15 - 3))) < 1e-9 && /a partir de Qua/.test(r.quebra.nota || ''), r.quebra);
  check('Home da loja: o mesmo seletor e o relatório simples só da loja', r.homeFmt && /ESTOQUE DA SEMANA — PEDREIRA\*/.test(r.wppHome) && (r.wppHome.match(/🏪/g) || []).length === 1, (r.wppHome || '').slice(0, 160));
  check('sem rolagem de lado em 390 px', r.scroll <= 0, r.scroll);
  // Destaque "Onde mais faltou" (03/12/2026): os 3 itens que mais custaram em falta na
  // rede, do maior pro menor — só item e valor, sem citar loja.
  const t = await page.evaluate(async () => {
    const B = window.__BANCO;
    B['acomp:carnes'] = B['acomp:carnes'].concat([{ loja: 'Caxias', semana_inicio: '2026-11-23', updated_at: '2026-11-25T14:00:00Z',
      carnes: { carne_sol: { inicial: 30, ter: 25 }, picanha: { inicial: 20, ter: 10 }, carne_seca: { inicial: 5, ter: 5 }, camarao: { inicial: 10, ter: 7 } } }]);
    B['acomp:vendidos'] = B['acomp:vendidos'].concat([{ loja: 'CAXIAS', data: '2026-11-23', totais: { carne_sol: 3, picanha: 3, carne_seca: 0, camarao: 1, coca_un: 0, chopp_l_claro: 0, chopp_l_vinho: 0 }, itens: {} }]);
    B['acomp:carnesCat'] = B['acomp:carnesCat'].concat([{ id: 'cat-pc', item_id: 392, origem_item_id: null, regiao: 'RJ' }, { id: 'cat-cam', item_id: 237, origem_item_id: null, regiao: 'RJ' }]);
    const res = await gnAcomp.carregar({ off: 0 });
    const tot = gnAcomp.faltaRs(res, Object.keys(res.porLoja));
    const ped = gnAcomp.faltaRs(res, ['PEDREIRA']);
    return { top: tot.top.map(e => ({ l: e.label, t: Math.round(e.total), lojas: e.lojas.map(x => x.nome + ':' + Math.round(x.v)) })), total: Math.round(tot.total),
      wpp: gnAcomp.relSimplesTexto(res, [], true).msg, wppPed: gnAcomp.relSimplesTexto(res, ['PEDREIRA'], true).msg,
      pdf: gnAcomp.opcoesPdfSimples(res, []).html, pedTop: ped.top.length };
  });
  check('Onde mais faltou: os itens do maior pro menor R$', t.top.length >= 2 && t.top.every((e, i) => i === 0 || t.top[i - 1].t >= e.t), t.top);
  check('conta exata: Picanha R$ 560 (Caxias 7 kg × R$ 80) · Carne de sol R$ 170 (Caxias 100 + Pedreira 70) · Camarão R$ 120',
    JSON.stringify(t.top) === JSON.stringify([{ l: 'Picanha', t: 560, lojas: ['Caxias:560'] }, { l: 'Carne de sol', t: 170, lojas: ['Caxias:100', 'Pedreira:70'] }, { l: 'Camarão', t: 120, lojas: ['Caxias:120'] }]) && t.total === 850, [t.top, t.total]);
  check('no máximo 3 itens', t.top.length <= 3, t.top);
  check('a soma do destaque não passa da falta total', t.top.reduce((a, e) => a + e.t, 0) <= t.total + 1, [t.top, t.total]);
  check('WhatsApp da rede: bloco "Onde mais faltou" logo abaixo da falta total, só item e valor (sem loja)',
    /Falta total ≈ \*R\$ 850\* \(custo do catálogo\)\n🎯 \*Onde mais faltou:\*\n  1\. Picanha ≈ \*R\$ 560\*\n  2\. Carne de sol ≈ \*R\$ 170\*\n  3\. Camarão ≈ \*R\$ 120\*\nConta:/.test(t.wpp), t.wpp.slice(0, 500));
  check('PDF da rede: o quadro não cita loja', !/Caxias|Pedreira/.test((t.pdf.match(/acomp-top-falta[\s\S]*?<\/div><\/div>/) || [''])[0]), (t.pdf.match(/acomp-top-falta[\s\S]{0,800}/) || [''])[0]);
  check('PDF da rede: quadro "Onde mais faltou" com os itens', /acomp-top-falta/.test(t.pdf) && t.pdf.indexOf(t.top[0].l) > 0 && /por onde começar a cobrar/.test(t.pdf), (t.pdf.match(/acomp-top-falta[\s\S]{0,600}/) || [''])[0]);
  check('relatório de uma loja só: destaque sem repetir o nome da loja', /Onde mais faltou:\*\n  1\. Carne de sol ≈ \*R\$ 70\*\n/.test(t.wppPed) && t.pedTop === 1, t.wppPed.slice(0, 400));
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
