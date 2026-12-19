// Vendas de 2026 pro comparativo de 2027 (12/12/2026): a loja lança o total dos meses e a venda
// das datas especiais de 2026 que o Check-list não cobre (antes do 1º dia dela). Até 20/12 só
// faixa de aviso; a partir de 21/12 fecha os apps pra gerente e sub, com o formulário na própria
// tela da trava. Mestre/supervisão/estoquista, Maglia e GERAL ficam fora; falha de rede não trava.
// E o Painel › Vendas › 📅 Comparativo 2027: 2026 × projeção × 2027, mês a mês e data a data.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const pub = f => CAMINHOS.pub(f);
const HOME = process.env.ARQ_HOME || pub('gn-home.html');
const CAIXA = process.env.ARQ_CAIXA || pub('gn-pedidos.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

const cenario = () => ({ ini: [{ loja: 'Caxias', primeiro: '2026-07-27' }, { loja: 'Bangu', primeiro: '2026-07-10' }],
  hist: [], salvos: [], sync: [], pctSalvo: [], falhar: false, mens: [], dias: [], pct: [] });
function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    const body = () => JSON.parse(req.postData() || '{}');
    if (/rpc\/gn_venda_inicio/.test(u)) return cen.falhar ? json({ message: 'erro' }, 500) : json(cen.ini);
    if (/\/gn_venda_historico\?/.test(u)) {
      const l = (u.match(/loja=eq\.([^&]+)/) || [])[1];
      return json(l ? cen.hist.filter(h => h.loja === l) : cen.hist);
    }
    if (/rpc\/gn_venda_hist_salvar/.test(u)) {
      const b = body(); cen.salvos.push(b);
      b.p_itens.forEach(i => {
        cen.hist = cen.hist.filter(h => !(h.loja === b.p_loja && h.tipo === i.tipo && h.ref === i.ref));
        cen.hist.push({ loja: b.p_loja, tipo: i.tipo, ref: i.ref, nome: i.nome, valor: i.fechada ? null : i.valor, fechada: !!i.fechada });
      });
      return json(cen.hist.filter(h => h.loja === b.p_loja));
    }
    if (/rpc\/gn_venda_mensal/.test(u)) return json(cen.mens);
    if (/rpc\/gn_venda_dias/.test(u)) { cen.diasPedidos = body().p_datas; return json(cen.dias); }
    if (/\/gn_comparativo_pct\?/.test(u)) return json(cen.pct);
    if (/rpc\/gn_comparativo_pct_salvar/.test(u)) { const b = body(); cen.pctSalvo.push(b); cen.pct = [{ loja: b.p_loja, ano: b.p_ano, pct: b.p_pct }]; return json(cen.pct); }
    if (/rpc\/gn_travas_sync/.test(u)) { cen.sync.push(body()); return json(1); }
    return json([]);
  });
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arquivo, cargo, quando, cen, loja, espera) => {
    cen = cen || cenario();
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, quando);
    await x.addInitScript(([cargo, loja]) => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Jandy', cargo, loja, permissoes: {}, ts: Date.now() })); } catch (e) {} }, [cargo, loja || 'CAXIAS']);
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await rotas(x, cen);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(arquivo + ': ' + String(e)));
    p.on('dialog', d => { cen.dialogos = (cen.dialogos || []).concat(d.message()); d.accept(); });
    await p.goto('file://' + arquivo);
    await p.waitForTimeout(espera || 2500);
    const t = await p.evaluate(() => ({
      ov: (document.getElementById('gn-vendahist-bloqueio') || {}).textContent || '',
      fx: (document.getElementById('gn-vendahist-faixa') || {}).textContent || '' }));
    return { t, p, x, cen };
  };

  let r = await abrir(CAIXA, 'gerente', '2026-12-15T10:00:00');
  if (!(await r.p.evaluate(() => !!(window.gnVendaHist && window.gnVendaHist.verificar)))) {
    console.log('FALHOU: gn-venda-hist.js não está carregado (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  // ── Regras puras ──
  const g = await r.p.evaluate(() => {
    const V = window.gnVendaHist, d27 = V.datasAno(2027, null), d26 = V.datasAno(2026, null);
    const ach = (l, n) => (l.find(x => x.nome === n) || {}).data;
    const ex = V.exigidos('CAXIAS', '2026-07-27', '2026-12-15');
    const exSem = V.exigidos('ITAQUERA', null, '2026-12-15');
    return {
      pascoa: [V.pascoa(2025), V.pascoa(2026), V.pascoa(2027)],
      maes: [ach(d26, 'Dia das Mães'), ach(d27, 'Dia das Mães')], pais: [ach(d26, 'Dia dos Pais'), ach(d27, 'Dia dos Pais')],
      carnaval27: ach(d27, 'Carnaval (Terça)'), santa27: ach(d27, 'Sexta-Feira Santa'), corpus27: ach(d27, 'Corpus Christi'),
      locaisCaxias: V.datasAno(2026, 'CAXIAS').length - d26.length,
      meses: ex.filter(e => e.tipo === 'mes').map(e => e.ref), datas: ex.filter(e => e.tipo === 'data').map(e => e.ref),
      semMeses: exSem.filter(e => e.tipo === 'mes').length, semUltData: exSem.filter(e => e.tipo === 'data').map(e => e.ref).pop(),
      pend: V.pendentes([{ tipo: 'mes', ref: '2026-01' }, { tipo: 'mes', ref: '2026-02' }, { tipo: 'mes', ref: '2026-03' }],
        [{ tipo: 'mes', ref: '2026-01', valor: 1 }, { tipo: 'mes', ref: '2026-02', fechada: true, valor: null }]).map(e => e.ref),
      parse: ['35.000,50', '35000,50', '35000.50', 'R$ 35.000', '1.234.567', '', 'abc'].map(V.parseValor),
    };
  });
  check('Páscoa 2025/2026/2027 = 20/04, 05/04, 28/03', g.pascoa.join() === '2025-04-20,2026-04-05,2027-03-28', g.pascoa);
  check('Dia das Mães 10/05/2026 e 09/05/2027; Pais 09/08/2026 e 08/08/2027', g.maes.join() === '2026-05-10,2027-05-09' && g.pais.join() === '2026-08-09,2027-08-08', g);
  check('2027: Carnaval 09/02, Sexta Santa 26/03, Corpus 27/05 (calculados pela Páscoa)', g.carnaval27 === '2027-02-09' && g.santa27 === '2027-03-26' && g.corpus27 === '2027-05-27', g);
  check('Caxias tem feriado local a mais', g.locaisCaxias > 0, g.locaisCaxias);
  check('Caxias (Check-list desde 27/07): pede Jan–Jul e só as datas antes de 27/07',
    g.meses.join() === '2026-01,2026-02,2026-03,2026-04,2026-05,2026-06,2026-07' && g.datas.length > 5 && g.datas.every(d => d < '2026-07-27'), g);
  check('loja sem Check-list: só os meses e datas que já passaram', g.semMeses === 11 && g.semUltData < '2026-12-15', g);
  check('pendentes: valor ou "não abriu" contam como respondido', g.pend.join() === '2026-03', g.pend);
  check('parseValor entende formato brasileiro e recusa lixo', JSON.stringify(g.parse) === JSON.stringify([35000.5, 35000.5, 35000.5, 35000, 1234567, null, null]) || (g.parse[6] !== g.parse[6] && g.parse.slice(0, 6).join() === '35000.5,35000.5,35000.5,35000,1234567,'), g.parse);

  // ── Antes do prazo: só a faixa ──
  check('15/12: gerente vê só a faixa de aviso (sem trava)', !r.t.ov && /Faltam \d+ vendas de 2026/.test(r.t.fx) && /prazo 20\/12/.test(r.t.fx), r.t);
  check('…e antes da trava não entra no ranking de bloqueios', !r.cen.sync.some(s => s.p_app === 'venda_hist'), r.cen.sync);
  await r.p.evaluate(() => document.querySelector('#gn-vendahist-faixa .gnvh-ir').click());
  const av = await r.p.evaluate(() => { const o = document.getElementById('gn-vendahist-bloqueio'); return o ? { t: o.textContent, x: !!o.querySelector('.gnvh-x'), linhas: o.querySelectorAll('.gnvh-l').length } : null; });
  check('"Lançar agora" abre o formulário com × pra fechar', av && av.x && av.linhas > 10 && /Prazo: até 20\/12/.test(av.t), av);
  await r.x.close();

  // ── A partir de 21/12: trava ──
  const cen = cenario();
  r = await abrir(CAIXA, 'gerente', '2026-12-21T10:00:00', cen);
  check('21/12: gerente da Caxias é travado, com o formulário na própria tela', /Vendas de 2026 sem lançar/.test(r.t.ov) && /O prazo era até 20\/12/.test(r.t.ov) && !/×/.test(r.t.ov.slice(0, 400)), r.t.ov.slice(0, 300));
  check('…tem "Sair da conta"', await r.p.evaluate(() => !!document.querySelector('#gn-vendahist-bloqueio [data-gn-sair]')));
  check('…e entra no ranking de bloqueios (venda_hist)', cen.sync.some(s => s.p_app === 'venda_hist' && s.p_tipos.join() === 'venda_hist' && s.p_ativas.length === 1), cen.sync);
  // Preenche metade: segue travado e só manda o que mudou.
  const n = await r.p.evaluate(() => {
    const ls = [...document.querySelectorAll('#gn-vendahist-bloqueio .gnvh-l')];
    ls.slice(0, 3).forEach(l => { l.querySelector('.gnvh-v').value = l.dataset.k.startsWith('mes') ? '350.000,00' : '12.500'; });
    document.querySelector('#gn-vendahist-bloqueio .gnvh-salvar').click();
    return ls.length;
  });
  await r.p.waitForTimeout(800);
  check('salvar parcial grava 3 itens com o nome de quem lançou', cen.salvos.length === 1 && cen.salvos[0].p_loja === 'Caxias' && cen.salvos[0].p_usuario === 'Jandy' && cen.salvos[0].p_itens.length === 3 && cen.salvos[0].p_itens[0].valor === 350000, cen.salvos);
  check('…e a trava continua (faltam os outros)', await r.p.evaluate(() => !!document.getElementById('gn-vendahist-bloqueio')));
  // Valor inválido não salva.
  const inval = await r.p.evaluate(() => {
    const l = [...document.querySelectorAll('#gn-vendahist-bloqueio .gnvh-l')].find(l => !l.querySelector('.gnvh-v').value);
    l.querySelector('.gnvh-v').value = 'muito';
    document.querySelector('#gn-vendahist-bloqueio .gnvh-salvar').click();
    return document.querySelector('#gn-vendahist-bloqueio .gnvh-msg').textContent;
  });
  check('valor que não é número não salva e explica', /Valor que não entendi/.test(inval) && cen.salvos.length === 1, inval);
  // Completa: um "não abriu", um valor baixo (pede confirmação), o resto normal.
  await r.p.evaluate(() => {
    const ls = [...document.querySelectorAll('#gn-vendahist-bloqueio .gnvh-l')].filter(l => !/✅/.test(l.textContent));
    ls.forEach((l, i) => {
      if (i === 0) { const cb = l.querySelector('.gnvh-f'); cb.checked = true; cb.onchange(); return; }
      l.querySelector('.gnvh-v').value = i === 1 ? '500' : (l.dataset.k.startsWith('mes') ? '320000' : '9.800,00');
    });
    document.querySelector('#gn-vendahist-bloqueio .gnvh-salvar').click();
  });
  await r.p.waitForTimeout(1200);
  check('valor baixo pede confirmação', (cen.dialogos || []).some(d => /parecem baixos/.test(d)), cen.dialogos);
  check('lançou tudo: a trava some e avisa "Pronto"', await r.p.evaluate(() => !document.getElementById('gn-vendahist-bloqueio')) && (cen.dialogos || []).some(d => /Pronto!/.test(d)), cen.dialogos);
  check('…"não abriu" vai como fechada, sem valor', cen.salvos[1] && cen.salvos[1].p_itens.some(i => i.fechada === true && i.valor === undefined), cen.salvos[1]);
  check('…todos os exigidos respondidos', cen.hist.length === n, { hist: cen.hist.length, n });
  check('…e o ranking recebe que saiu', cen.sync.some(s => s.p_app === 'venda_hist' && s.p_ativas.length === 0), cen.sync.slice(-2));
  await r.x.close();

  // Já lançado de antes: não trava nem mostra faixa.
  r = await abrir(CAIXA, 'gerente', '2026-12-22T10:00:00', cen);
  check('loja que já lançou tudo abre normal', !r.t.ov && !r.t.fx, r.t);
  await r.x.close();

  r = await abrir(CAIXA, 'sub_gerente', '2026-12-21T10:00:00');
  check('sub também é travado', /Vendas de 2026 sem lançar/.test(r.t.ov), r.t.ov.slice(0, 80));
  // Porta de outra trava: este app é onde outra trava se resolve → vira faixa, não fecha.
  const porta = await r.p.evaluate(async () => {
    window.gnVendaHist.fechar();
    window.gnPortaDeOutraTrava = () => Promise.resolve(true);
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise(r => setTimeout(r, 1200));
    return { ov: !!document.getElementById('gn-vendahist-bloqueio'), fx: (document.getElementById('gn-vendahist-faixa') || {}).textContent || '' };
  });
  check('app que é porta de outra trava: só faixa ("prazo vencido"), não fecha', !porta.ov && /prazo vencido/.test(porta.fx), porta);
  await r.x.close();

  for (const cargo of ['mestre', 'supervisao', 'estoquista', 'caixa']) {
    r = await abrir(CAIXA, cargo, '2026-12-21T10:00:00', null, null, 1800);
    check(cargo + ' não é travado', !r.t.ov && !r.t.fx, r.t);
    await r.x.close();
  }
  for (const loja of ['MAGLIA', 'GERAL']) {
    r = await abrir(CAIXA, 'gerente', '2026-12-21T10:00:00', null, loja, 1800);
    check(loja + ' não é travada', !r.t.ov && !r.t.fx, r.t);
    await r.x.close();
  }
  const cf = cenario(); cf.falhar = true;
  r = await abrir(CAIXA, 'gerente', '2026-12-21T10:00:00', cf, null, 1800);
  check('falha de rede não trava', !r.t.ov && !r.t.fx, r.t);
  await r.x.close();

  // ── Painel › 📅 Comparativo 2027 ──
  const cp = cenario();
  cp.mens = [
    { loja: 'Caxias', mes: '2026-07', total: 50000, dias: 5 }, { loja: 'Caxias', mes: '2026-08', total: 400000, dias: 31 },
    { loja: 'Caxias', mes: '2027-01', total: 300000, dias: 31 }, { loja: 'Caxias', mes: '2027-06', total: 100000, dias: 14 },
    { loja: 'Bangu', mes: '2026-08', total: 500000, dias: 31 }, { loja: 'Bangu', mes: '2027-01', total: 330000, dias: 31 },
    { loja: 'Maglia', mes: '2026-08', total: 999999, dias: 31 }];
  cp.hist = [
    { loja: 'Caxias', tipo: 'mes', ref: '2026-01', valor: 280000, fechada: false },
    { loja: 'Caxias', tipo: 'mes', ref: '2026-02', valor: null, fechada: true },
    { loja: 'Caxias', tipo: 'mes', ref: '2026-07', valor: 380000, fechada: false },
    { loja: 'Caxias', tipo: 'data', ref: '2026-05-10', valor: 30000, fechada: false },
    { loja: 'Bangu', tipo: 'data', ref: '2026-05-10', valor: 40000, fechada: false }];
  cp.pct = [{ loja: 'Caxias', ano: 2027, pct: 10 }];
  cp.dias = [{ loja: 'Caxias', data: '2027-05-09', total: 36000 }, { loja: 'Bangu', data: '2027-05-09', total: 44000 }];
  r = await abrir(HOME, 'mestre', '2027-06-15T10:00:00', cp, 'GERAL', 1500);
  await r.p.waitForFunction(() => { try { return typeof _setDashTab === 'function' && typeof renderDashboard === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  const P = await r.p.evaluate(async () => {
    if (typeof _buildComparativo27Panel !== 'function') return null;
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    LOJAS_LISTA = ['CAXIAS', 'BANGU', 'MAGLIA'];
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    _setDashTab('comp27');
    for (let i = 0; i < 60 && !document.querySelector('.c27-painel'); i++) await new Promise(r => setTimeout(r, 100));
    const sec = document.getElementById('dash-section');
    const mes = m => [...document.querySelectorAll(`.c27-mes[data-mes="${m}"] td`)].map(td => td.textContent.replace(/\s+/g, ' ').trim()).join(' | ');
    const dat = c => (document.querySelector(`.c27-data[data-chave="${c}"]`) || {}).textContent.replace(/\s+/g, ' ').trim();
    const out = { aba: [...sec.querySelectorAll('.dash-tab')].some(b => /Comparativo 2027/.test(b.textContent)), periodo: !!sec.querySelector('.period-row'),
      rJan: mes(1), rAgo: mes(8), rMaes: dat('Dia das Mães'), prox: (document.querySelector('.c27-prox') || {}).textContent.replace(/\s+/g, ' '),
      maglia: document.querySelector('.c27-painel').textContent.includes('Maglia'),
      st: [...document.querySelectorAll('.c27-st-loja')].map(e => e.dataset.loja + ': ' + e.textContent.replace(/\s+/g, ' ').trim()) };
    _c27SetLoja('CAXIAS'); await new Promise(r => setTimeout(r, 200));
    Object.assign(out, { cJan: mes(1), cFev: mes(2), cJul: mes(7), cAgo: mes(8), cJun: mes(6), cMaes: dat('Dia das Mães'),
      estouro: [...document.querySelectorAll('.c27-painel *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length });
    document.querySelector('.c27-pct-in[data-chk="Caxias"]').value = '12,5';
    await _c27SalvarPct('Caxias');
    for (let i = 0; i < 40 && !/12,5%/.test((document.querySelector('.c27-painel') || {}).textContent || ''); i++) await new Promise(r => setTimeout(r, 100));
    out.cJanDepois = mes(1);
    // % alto pede confirmação; número visível no tema escuro (letra escura no fundo branco).
    const inpB = document.querySelector('.c27-pct-in[data-chk="Caxias"]');
    out.corInput = getComputedStyle(inpB).color + ' / ' + getComputedStyle(inpB).backgroundColor;
    let perguntou = '';
    const oConf = window.confirm; window.confirm = m => { perguntou = m; return false; };
    inpB.value = '100'; await _c27SalvarPct('Caxias');
    window.confirm = oConf; out.perguntou = perguntou;
    // Relatório (WhatsApp / PDF) — recorte da tela: Caxias, depois Rede.
    out.botoes = ['gerarWppC27', 'gerarPDFC27', 'enviarPDFC27Wpp'].map(f => !!document.querySelector(`.c27-painel button[onclick^="${f}("]`));
    const abertos = [], pdfs = [];
    const oOpen = window.open, oPdf = window.gnRelatorioPDF;
    window.open = (u) => { abertos.push(decodeURIComponent(String(u).split('text=')[1] || '')); return null; };
    window.gnRelatorioPDF = (o) => { pdfs.push(o); };
    if (typeof gerarWppC27 === 'function') try {
      gerarWppC27(); gerarPDFC27();
      _c27SetLoja('REDE'); await new Promise(r => setTimeout(r, 100));
      gerarWppC27(); gerarPDFC27();
    } finally { window.open = oOpen; window.gnRelatorioPDF = oPdf; }
    out.wpp = abertos; out.pdf = pdfs.map(o => ({ titulo: o.titulo, sub: o.subtitulo, kpis: o.kpis, html: o.html,
      texto: (() => { const d = document.createElement('div'); d.innerHTML = o.html; d.querySelectorAll('td,th,.bq-h b,.bq-n,.bq-s').forEach(e => e.append(' ')); return d.textContent.replace(/\s+/g, ' '); })(),
      doc: window.gnRelatorioHtml(o, false) }));
    return out;
  });
  if (!P) check('Painel tem a aba 📅 Comparativo 2027', false, 'função não existe');
  else {
    check('Painel tem a aba 📅 Comparativo 2027, sem o seletor de período', P.aba && !P.periodo, P);
    check('Rede Jan: só Caxias tem 2026 → marca 1 loja faltando; 2027 junta as duas', /^Jan \| R\$ 280 mil ⚠1 \| R\$ 308 mil \| R\$ 630 mil/.test(P.rJan), P.rJan);
    check('Rede Ago = Caxias + Bangu (Maglia fora)', /^Ago \| R\$ 900 mil \|/.test(P.rAgo) && !P.maglia, P);
    check('Rede Dia das Mães: 2026 R$ 70 mil, 2027 R$ 80 mil (+14,3%)', /2026: R\$ 70 mil/.test(P.rMaes) && /2027: R\$ 80 mil \+14,3%/.test(P.rMaes) && /em 2026: Dom 10\/05/.test(P.rMaes), P.rMaes);
    check('próxima data em destaque com os dias que faltam', /Dia dos Pais/.test(P.prox) && /faltam 54 dias/.test(P.prox), P.prox);
    check('status por loja: Caxias falta Mar–Jun', P.st.some(s => /^CAXIAS: Caxias · Check-list desde 27\/07 · \d+\/\d+ lançados ?falta: Mar, Abr, Mai, Jun/.test(s)), P.st);
    check('Caxias Jan: lançado 280 mil × 1,10 = 308 mil; 2027 300 mil (+7,1% e −2,6%)', /^Jan \| R\$ 280 mil ✍️ \| R\$ 308 mil \| R\$ 300 mil \| \+7,1% \| -2,6%$/.test(P.cJan), P.cJan);
    check('Caxias Fev "não abriu" = 0 🚫', /^Fev \| R\$ 0 🚫/.test(P.cFev), P.cFev);
    check('Caxias Jul: o total lançado vale mais que o Check-list parcial (380 mil, não 50 mil)', /^Jul \| R\$ 380 mil ✍️/.test(P.cJul), P.cJul);
    check('Caxias Ago vem do Check-list; Jun/2027 em andamento sem %', /^Ago \| R\$ 400 mil \| R\$ 440 mil/.test(P.cAgo) && /^Jun \| — \| — \| R\$ 100 mil …/.test(P.cJun), { a: P.cAgo, j: P.cJun });
    check('Caxias Dia das Mães: 30 mil → proj. 33 mil → 36 mil (+20%)', /2026: R\$ 30 mil/.test(P.cMaes) && /proj\.: R\$ 33 mil/.test(P.cMaes) && /2027: R\$ 36 mil \+20%/.test(P.cMaes), P.cMaes);
    check('mestre muda o % (grava e a projeção refaz)', cp.pctSalvo.length === 1 && cp.pctSalvo[0].p_pct === 12.5 && cp.pctSalvo[0].p_ano === 2027 && cp.pctSalvo[0].p_usuario === 'Tiago' && /R\$ 315 mil/.test(P.cJanDepois), { s: cp.pctSalvo, j: P.cJanDepois });
    check('nada estoura a largura do celular', P.estouro === 0, P.estouro);
    check('% alto (100) pede confirmação e, cancelado, não grava', /Confirmar 100% .*2× o 2026/.test(P.perguntou) && cp.pctSalvo.length === 1, { p: P.perguntou, n: cp.pctSalvo.length });
    check('número do % aparece (letra escura no fundo branco, inclusive no tema escuro)', P.corInput === 'rgb(15, 23, 42) / rgb(255, 255, 255)', P.corInput);
    // ── Relatório ──
    check('3 botões de relatório no painel (WhatsApp, PDF, PDF no Whats)', P.botoes && P.botoes.every(Boolean), P.botoes);
    const [wC, wR] = P.wpp || [], [pC, pR] = P.pdf || [];
    check('WhatsApp Caxias: título, % da loja e mês a mês com 2027 fechado', !!wC && /\*COMPARATIVO 2027 × 2026 — CAXIAS\*/.test(wC) && /1 \+ 12,5%/.test(wC)
      && /\nJan: R\$ 280 mil → R\$ 315 mil · 2027: R\$ 300 mil \(\+7,1%\)\n/.test(wC) && /\nJun: — ⚠ → — · 2027: R\$ 100 mil \(em andamento\)\n/.test(wC), wC);
    check('WhatsApp Caxias: datas especiais com a projeção e o real de 2027', /\n★ Dia das Mães \(Dom 09\/05\): R\$ 30 mil → R\$ 34 mil · 2027: R\$ 36 mil \(\+20%\)\n/.test(wC) && /Próxima data:\* Dia dos Pais/.test(wC), wC);
    check('WhatsApp Caxias: avisa o que falta lançar', /Falta lançar \d+ número\(s\) de 2026/.test(wC), wC);
    check('WhatsApp Rede: ⚠ quando loja sem 2026, % por loja e lojas pendentes; sem Maglia', !!wR && /— REDE\*/.test(wR) && /\nJan: R\$ 280 mil ⚠ → /.test(wR)
      && /\*% por loja\*: Caxias 12,5% · Bangu 0%/.test(wR) && /Falta lançar o 2026\* \(prazo 20\/12\): Caxias \(\d+\), Bangu \(\d+\)/.test(wR) && !/Maglia/.test(wR) && /sobre a projeção — ⚠ 2026 incompleto, % inflado\)/.test(wR) && !/inflado/.test(wC), wR);
    check('PDF Caxias: título, KPIs (ano 2026, projeção, 2027 fechado) e tabelas', !!pC && pC.titulo === 'Comparativo 2027 — Caxias'
      && pC.kpis.length === 3 && /2027 \(meses fechados\)/.test(pC.kpis[2].label) && /\+7,1% sobre 2026/.test(pC.kpis[2].sub)
      && /Janeiro R\$ 280 mil R\$ 315 mil R\$ 300 mil \+7,1% -4,8%/.test(pC.texto) && /★ Dia das Mães Dom 09\/05 Dom 10\/05 R\$ 30 mil R\$ 34 mil R\$ 36 mil \+20%/.test(pC.texto)
      && !/Por loja/.test(pC.texto), pC && { k: pC.kpis, t: pC.texto.slice(0, 900) });
    check('PDF Rede: KPI de 2027 avisa que o 2026 está incompleto (Jan sem Bangu)', !!pR && /⚠ 2026 incompleto/.test(pR.kpis[2].sub) && !/incompleto/.test(pC.kpis[2].sub), pR && pR.kpis);
    check('PDF Rede: cartões por loja com o % e o que falta lançar (sem Maglia)', !!pR && /Por loja/.test(pR.texto) && /Caxias\s*\+12,5%/.test(pR.texto)
      && /Bangu\s*\+0%\s*% não definido/.test(pR.texto) && /⏳ falta lançar/.test(pR.texto) && !/Maglia/.test(pR.texto), pR && pR.texto.slice(-900));
    // O PDF como o celular abre: viewport 620, nada estourando.
    if (pR) {
      const xc = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
      const pg = await xc.newPage();
      await pg.setContent(pR.doc); await pg.waitForTimeout(300);
      const larg = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth }));
      check('PDF da Rede cabe na largura do celular (620)', larg.sw <= larg.vw + 2 && larg.vw === 620, larg);
      await pg.screenshot({ path: require('path').join(require('os').tmpdir(), 'c27_pdf_rede.png'), fullPage: true });
      await xc.close();
    }
  }
  await r.x.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
