// Dia fechado no meio: a cobrança de "ontem" é a do último dia em que a loja ABRIU (24/12/2026).
// "Se faltou alguma informação [do dia 24], tem que cobrar normalmente. O que não pode ser
//  cobrado é o do dia 25 realmente e do dia 1º que a gente está fechando." (dono)
// Antes, com 25/12 marcado como loja fechada, no sábado 26/12:
//  · caixa na Home, carne, banda, escala, "Pra hoje" e cancelamentos do dia 24 ficavam sem cobrança;
//  · os Vendidos do dia 24 venciam às 11h do Natal e o sábado já abria com os apps travados;
//  · o Painel acusaria a rede toda pela carne e pelos vendidos do próprio dia 25.
// Cobre 24, 25, 26, 27/12, 31/12, 01 e 02/01: tudo lançado, falta de cada item, sem rede,
// Maglia, loja fechada sozinha, segunda fechada e a semana comum como controle.
// Contraprova: rodar esta suíte com os arquivos do origin/main → falha.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const COM = process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const FECH = [{ data: '2026-12-25', loja_slug: '*', motivo: 'Natal' }, { data: '2027-01-01', loja_slug: '*', motivo: 'Ano Novo' }];
const FUSO = '-03:00';

// Banco de mentira que RESPEITA o filtro de data: é o que prova qual dia o app foi buscar.
const filtroDatas = (u, campo) => {
  const eq = new RegExp('[?&]' + campo + '=eq\\.([\\d-]+)').exec(u), em = new RegExp('[?&]' + campo + '=in\\.\\(([^)]*)\\)').exec(u);
  const de = new RegExp('[?&]' + campo + '=gte\\.([\\d-]+)').exec(u), ate = new RegExp('[?&]' + campo + '=lte\\.([\\d-]+)').exec(u);
  const l = em && em[1].split(',');
  return d => (!eq || d === eq[1]) && (!l || l.includes(d)) && (!de || d >= de[1]) && (!ate || d <= ate[1]);
};
async function rotas(ctx, B) {
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), u = decodeURIComponent(q.url());
    if (B.semRede) return r.abort();
    const obj = /pgrst\.object/.test(String(q.headers()['accept'] || ''));
    const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(obj ? (b[0] || null) : b) });
    if (q.method() !== 'GET') return json([]);
    B.urls.push(u);
    if (/gn_lojas_fechadas\?/.test(u)) return json(B.fechadas);
    if (/gn_caixa_fechamento\?/.test(u)) { const f = filtroDatas(u, 'data'), lj = (/[?&]loja=eq\.([^&]+)/.exec(u) || [])[1], st = /status=eq\.FECHADO/.test(u);
      return json((B.caixa || []).filter(x => f(x.data) && (!lj || x.loja === lj) && (!st || x.status === 'FECHADO'))); }
    if (/gn_caixa_cancelamento\?/.test(u)) return json((B.cancel || []).filter(c => u.includes(c.fechamento_id)));
    if (/checklist_carnes\?/.test(u)) { const s = (/semana_inicio=eq\.([\d-]+)/.exec(u) || [])[1]; return json((B.carnes || []).filter(x => !s || x.semana_inicio === s)); }
    if (/checklist_diario\?/.test(u)) { const f = filtroDatas(u, 'data_operacao'); return json((B.chk || []).filter(x => f(x.data_operacao))); }
    if (/gn_trios_agenda\?/.test(u)) { const f = filtroDatas(u, 'data'); return json((B.trios || []).filter(x => f(x.data))); }
    if (/gn_vendidos_diario\?/.test(u)) { const f = filtroDatas(u, 'data'); return json((B.vend || []).filter(x => f(x.data))); }
    if (/gn_comissoes\?/.test(u)) {
      if (B._esc !== B.escala) { B._esc = B.escala; B._rev = (B._rev || 0) + 1; }   // como no banco: mudou a escala, sobe o rev
      return json([{ loja: 'BANGU', rev: B._rev || 1, all_data: B.escala || {} }]);
    }
    return json([]);
  });
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arq, B, pronto) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
    await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); } catch (e) {} });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-26T09:00:00' + FUSO);
    await rotas(ctx, B);
    const page = await ctx.newPage();
    page.on('pageerror', e => erros.push(arq.split('/').pop() + ': ' + String(e.message || e)));
    page.on('dialog', d => d.accept());
    await page.goto('file://' + arq);
    await page.waitForFunction(pronto, null, { timeout: 30000 });
    return { ctx, page };
  };
  // Muda o relógio e a lista de dias fechados do aparelho (a mesma que o banco devolve).
  const em = async (o, B, iso, fechadas) => { await o.ctx.clock.setFixedTime(new Date(iso + ':00' + FUSO)); B.fechadas = fechadas === undefined ? FECH : fechadas;
    await o.page.evaluate(r => { window.GN_LOJAS_FECHADAS_BANCO = r; localStorage.setItem('gn_lojas_fechadas_v1', JSON.stringify(r)); window.gnLojasFechadasPronto = async () => { window.GN_LOJAS_FECHADAS_BANCO = r; return true; }; }, B.fechadas); };

  // ══ 1. A REGRA ═══════════════════════════════════════════════════════════════
  const B = { urls: [], fechadas: FECH };
  const H = await abrir(HOME, B, () => { try { return !!window.gnVendidos && !!window.gnDesperdicio && typeof _verificarBloqueioCaixaOntem === 'function' && Array.isArray(LOJAS_LISTA) && Array.isArray(CARNES_DEF_HOME); } catch (e) { return false; } });
  if (!(await H.page.evaluate(() => typeof window.gnUltimoDiaAberto === 'function'))) {
    console.log('FALHOU: a regra do último dia aberto não existe neste arquivo (contraprova esperada — é nova)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  await em(H, B, '2026-12-26T09:00');
  const regra = await H.page.evaluate(() => {
    const u = gnUltimoDiaAberto, p = gnProximoDiaAberto, bk = window.GN_LOJAS_FECHADAS_BANCO;
    const r = { u26: u('2026-12-26', 'BANGU'), u27: u('2026-12-27', 'BANGU'), u25: u('2026-12-25', 'BANGU'), u0201: u('2027-01-02', 'BANGU'), chk: u('2026-12-26', 'Bangu'),
      p24: p('2026-12-24', 'BANGU'), p31: p('2026-12-31', 'BANGU'), p25: p('2026-12-25', 'BANGU'), p23: p('2026-12-23', 'BANGU'), mU: u('2026-12-26', 'MAGLIA'), mP: p('2026-12-24', 'MAGLIA') };
    window.GN_LOJAS_FECHADAS_BANCO = [{ data: '2026-12-24', loja_slug: 'bangu' }, { data: '2026-12-25', loja_slug: 'bangu' }];
    r.dois = u('2026-12-26', 'BANGU') + ' ' + p('2026-12-23', 'BANGU'); r.outra = u('2026-12-26', 'CAXIAS');
    window.GN_LOJAS_FECHADAS_BANCO = Array.from({ length: 31 }, (_, i) => ({ data: '2026-12-' + String(i + 1).padStart(2, '0'), loja_slug: '*' }));
    r.tudo = u('2026-12-26', 'BANGU');
    window.GN_LOJAS_FECHADAS_BANCO = [];
    // Sem nada marcado: sempre ontem e amanhã, o ano todo (inclusive virada de mês e de ano).
    r.comum = true;
    for (let i = 0; i < 400; i++) { const d = new Date(2026, 5, 1 + i, 12), f = x => _carnesISO(x);
      if (u(f(d), 'BANGU') !== f(new Date(2026, 5, i, 12)) || p(f(d), 'BANGU') !== f(new Date(2026, 5, 2 + i, 12))) r.comum = false; }
    window.GN_LOJAS_FECHADAS_BANCO = bk; return r;
  });
  check('26/12 olha o dia 24; 02/01 olha o dia 31; 27/12 olha o 26; 25/12 olha o 24', regra.u26 === '2026-12-24' && regra.chk === '2026-12-24' && regra.u0201 === '2026-12-31' && regra.u27 === '2026-12-26' && regra.u25 === '2026-12-24', regra);
  check('próximo dia aberto: 24→26, 31→02/01, 25→26 e 23→24', regra.p24 === '2026-12-26' && regra.p31 === '2027-01-02' && regra.p25 === '2026-12-26' && regra.p23 === '2026-12-24', regra);
  check('Maglia não entra no "todas fechadas": segue ontem e amanhã', regra.mU === '2026-12-25' && regra.mP === '2026-12-25', regra);
  check('dois dias fechados seguidos pulam os dois, só na loja marcada; tudo fechado devolve ontem', regra.dois === '2026-12-23 2026-12-26' && regra.outra === '2026-12-25' && regra.tudo === '2026-12-25', regra);
  check('sem dia fechado: ontem e amanhã em 400 dias seguidos (dia comum não muda)', regra.comum, regra);

  // ══ 2. VENDIDOS — a conta ═════════════════════════════════════════════════════
  const vend = (iso, lancados, loja) => H.page.evaluate(([iso, l, loja]) => gnVendidos.calcularPendencias(loja || 'BANGU', new Date(iso + ':00-03:00'), l.map(data => ({ data }))).map(p => p.data.slice(5) + (p.atrasado ? ':ATRASO' : '')).join(), [iso, lancados, loja]);
  const dias = (a, b) => { const o = []; for (let d = new Date(a + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= b; d.setUTCDate(d.getUTCDate() + 1)) o.push(d.toISOString().slice(0, 10)); return o; };
  const ate23 = dias('2026-12-10', '2026-12-23'), com24 = ate23.concat('2026-12-24');
  const v = {};
  for (const t of ['2026-12-24T23:00', '2026-12-25T01:00', '2026-12-25T03:00', '2026-12-25T12:00', '2026-12-26T01:00', '2026-12-26T08:00', '2026-12-26T10:59', '2026-12-26T11:00']) v[t.slice(5)] = await vend(t, ate23);
  check('vendidos de 24/12: cobrados desde 02h do dia 25 e no prazo até sábado 26/12, 10h59', v['12-24T23:00'] === '' && v['12-25T01:00'] === '' && ['12-25T03:00', '12-25T12:00', '12-26T01:00', '12-26T08:00', '12-26T10:59'].every(k => v[k] === '12-24'), v);
  check('…e às 11h de sábado, sem lançar, ficam em atraso (trava como em qualquer dia)', v['12-26T11:00'] === '12-24:ATRASO', v);
  check('com o dia 24 lançado, sábado e domingo não cobram nada (nem o dia 25)', await vend('2026-12-26T12:00', com24) === '' && await vend('2026-12-27T12:00', com24.concat('2026-12-26')) === '');
  check('27/12 9h sem os dias 24 e 26: o 24 em atraso, o 26 no prazo, o 25 nunca', await vend('2026-12-27T09:00', ate23) === '12-24:ATRASO,12-26');
  const ate30 = dias('2026-12-10', '2026-12-30').filter(d => d !== '2026-12-25');
  check('Ano Novo: 31/12 no prazo em 01/01 e até 11h de 02/01; dia 1º nunca é cobrado',
    await vend('2027-01-01T15:00', ate30) === '12-31' && await vend('2027-01-02T10:00', ate30) === '12-31' && await vend('2027-01-02T11:00', ate30) === '12-31:ATRASO' && await vend('2027-01-03T12:00', ate30.concat('2026-12-31', '2027-01-02')) === '');
  check('Maglia nunca é cobrada', await vend('2026-12-26T12:00', [], 'MAGLIA') === '');
  const comum = await H.page.evaluate(() => {   // controle: a regra antiga, escrita de novo aqui
    const f = d => _carnesISO(d); let n = 0; const ruim = [];
    for (let dia = 0; dia < 24; dia++) for (const h of [0, 1, 2, 9, 10, 11, 15, 23]) {
      const ag = new Date(2026, 11, 1 + dia, h, 30), esp = [];
      for (let k = 7; k >= 1; k--) { const d = new Date(2026, 11, 1 + dia - k, 12); if (f(d) < gnVendidos.INICIO || (k === 1 && h < 2)) continue; esp.push(f(d) + (ag >= new Date(2026, 11, 2 + dia - k, 11) ? 'A' : '')); }
      const got = gnVendidos.calcularPendencias('BANGU', ag, []).map(p => p.data + (p.atrasado ? 'A' : '')); n++; if (got.join() !== esp.join()) ruim.push([String(ag), got, esp]);
    } return { n, ruim: ruim.slice(0, 2) }; });
  check('controle: de 01 a 24/12, ' + comum.n + ' horários dão o mesmo que a regra de sempre', comum.n === 192 && !comum.ruim.length, comum.ruim);

  // ══ 3. VENDIDOS — a tela que a gerência vê ═══════════════════════════════════════
  const guardiao = async (iso, lancados) => { await em(H, B, iso); B.vend = lancados.map(data => ({ loja: 'BANGU', data, itens: {}, totais: {}, lancado_por: 'Ana' }));
    return H.page.evaluate(async () => {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 9, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: {}, ts: Date.now() })); localStorage.removeItem('gn_vend_adiado');
      document.getElementById('gn-vend-overlay')?.remove(); gnVendidos.fechar && gnVendidos.fechar();
      await gnVendidos.verificarAgora();
      const o = document.getElementById('gn-vend-overlay'); const t = o ? o.innerText.replace(/\s+/g, ' ') : null; const b = o ? [...o.querySelectorAll('button')].map(x => x.innerText.trim()) : [];
      gnVendidos.fechar && gnVendidos.fechar(); o && o.remove(); return { t, b };
    }); };
  let g = await guardiao('2026-12-26T09:00', ate23);
  check('sábado 9h: "Lance os vendidos de quinta 24/12", prazo hoje até 11h, com Lançar e Lembrar depois (sem supervisão)',
    g.t && /Lance os vendidos de quinta 24\/12/.test(g.t) && /prazo: hoje até 11h/.test(g.t) && !/25\/12/.test(g.t) && g.b.some(x => /Lançar agora/.test(x)) && g.b.some(x => /Lembrar/.test(x)) && !g.b.some(x => /Supervisão/.test(x)), g);

  g = await guardiao('2026-12-26T11:05', ate23);
  check('sábado 11h05: trava, e o prazo mostrado é 26/12 às 11h', g.t && /Vendidos não lançados/.test(g.t) && /o prazo era 26\/12 às 11h/.test(g.t) && g.b.some(x => /Supervisão/.test(x)), g);
  g = await guardiao('2026-12-26T11:05', com24);
  check('sábado com o dia 24 lançado: nenhuma tela', g.t === null, g);
  B.semRede = true; g = await guardiao('2026-12-26T11:05', ate23); B.semRede = false;
  check('sem rede: nenhuma tela (falha aberto)', g.t === null, g);
  g = await guardiao('2026-12-23T09:00', dias('2026-12-10', '2026-12-21'));
  check('dia comum: "Lance os vendidos de ontem", prazo hoje até 11h', g.t && /Lance os vendidos de ontem/.test(g.t) && /prazo: hoje até 11h/.test(g.t), g);
  const aba = async (iso, lanc) => { await em(H, B, iso); B.vend = lanc.map(data => ({ loja: 'BANGU', data, itens: {}, totais: {}, lancado_por: 'Ana' }));
    return H.page.evaluate(async () => { const d = document.createElement('div'); await gnVendidos.renderAba(d, 'BANGU', { nome: 'Ana', loja: 'BANGU' }); return d.innerText || d.textContent; }); };
  const a24 = await aba('2026-12-24T18:00', ate23), a25 = await aba('2026-12-25T12:00', ate23), a26 = await aba('2026-12-26T09:00', com24), a23 = await aba('2026-12-23T18:00', ate23.slice(0, -1));
  check('aba Vendidos em 24/12: "lance sábado 26/12 até 11h"', /quinta 24\/12dia em andamento — lance sábado 26\/12 até 11h/.test(a24.replace(/\n/g, '')), a24.slice(0, 600));
  check('aba em 25/12: o 25 está fechado e o 24 tem prazo sábado 26/12', /loja fechada/.test(a25) && /pendente — prazo sábado 26\/12 às 11h/.test(a25), a25.slice(0, 600));
  check('aba em 26/12 9h com o 24 lançado: ainda dá pra corrigir', /quinta 24\/12✅ Ana.*?Corrigir/.test(a26.replace(/\n/g, '')), a26.slice(0, 600));
  check('aba em dia comum: "lance amanhã até 11h"', /lance amanhã até 11h/.test(a23), a23.slice(0, 400));

  // ══ 4. HOME DA LOJA — caixa, Pra hoje, cancelamentos ═══════════════════════════════
  const cx = (data, status, turno, loja) => ({ id: 'f' + data + (turno || 'DIA'), loja: loja || 'BANGU', data, turno: turno || 'DIA', status: status || 'FECHADO', operador: 'x' });
  const travaCx = async (iso, caixa, loja, fechadas) => { await em(H, B, iso, fechadas); B.caixa = caixa;
    return H.page.evaluate(async loja => { await _verificarBloqueioCaixaOntem({ id: 9, nome: 'Ana', cargo: 'gerente', loja: loja || 'BANGU', permissoes: { caixa: true } }, false);
      const o = document.getElementById('caixa-bloqueio-overlay'); const t = o ? o.innerText.replace(/\s+/g, ' ') : null; o && o.remove(); return t; }, loja); };
  let t = await travaCx('2026-12-26T09:00', [cx('2026-12-23')]);
  check('Home 26/12 sem o caixa de 24/12: trava e diz "Caixa de 24/12 não fechado"', t && /Caixa de 24\/12 não fechado/.test(t) && /Nenhum caixa foi aberto em 24\/12/.test(t) && !/ontem/.test(t), t);
  t = await travaCx('2026-12-26T09:00', [cx('2026-12-24', 'FECHADO', 'DIA'), cx('2026-12-24', 'ABERTO', 'NOITE')]);
  check('…com um turno do dia 24 aberto: trava dizendo qual', t && /O turno NOITE de 24\/12 ainda está aberto/.test(t), t);
  check('…com o dia 24 fechado: não trava', await travaCx('2026-12-26T09:00', [cx('2026-12-24')]) === null);
  t = await travaCx('2026-12-26T09:00', [cx('2026-12-24'), cx('2026-12-25', 'ABERTO')]);
  check('…caixa ABERTO no próprio dia 25 continua cobrado (ele existe)', t && /Caixa de ontem \(25\/12\)/.test(t), t);
  t = await travaCx('2026-12-26T09:00', [cx('2026-12-25', 'FECHADO')]);
  check('…caixa fechado no dia 25 não esconde o dia 24', t && /Caixa de 24\/12/.test(t), t);
  t = await travaCx('2027-01-02T09:00', [cx('2026-12-30')]);
  check('Home 02/01 sem o caixa de 31/12: trava; com ele, não', t && /Caixa de 31\/12/.test(t) && await travaCx('2027-01-02T09:00', [cx('2026-12-31')]) === null, t);
  check('27/12 com o caixa de 26/12 fechado: não trava', await travaCx('2026-12-27T09:00', [cx('2026-12-26')]) === null);
  t = await travaCx('2026-12-23T09:00', []);
  check('dia comum: "Caixa de ontem (22/12) não fechado", como sempre', t && /Caixa de ontem \(22\/12\) não fechado/.test(t) && /Nenhum caixa foi aberto ontem/.test(t) && /fechamento do dia anterior/.test(t), t);
  B.semRede = true; t = await travaCx('2026-12-26T09:00', []); B.semRede = false;
  check('sem rede: não trava', t === null, t);

  const cartao = async (iso, id, fn) => { await em(H, B, iso); return H.page.evaluate(async ([id, fn]) => {
    session = { id: 9, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true }, ts: Date.now() }; masterLoja = null;
    await eval(fn)(true, session, false); return document.getElementById(id).innerText.replace(/\s+/g, ' '); }, [id, fn]); };
  const PRA = ['pra-hoje-card', '_renderPraHojeHome'], CAN = ['cancel-ontem-home-card', '_renderCancelamentosOntemHome'];
  const chk = (d, f) => ({ loja: 'Bangu', data_operacao: d, checklist_pct: 80, dia_fechado_em: f ? d + 'T23:00:00Z' : null, dia_fechado_por: 'Ana', manutencao: [] });
  B.caixa = []; B.chk = [chk('2026-12-24', false), chk('2026-12-26', false)];
  t = await cartao('2026-12-26T13:00', ...PRA);
  check('Pra hoje, 26/12: "Fechar o Check-list de 24/12"', /Fechar o Check-list de 24\/12/.test(t), t);
  B.chk = [chk('2026-12-24', true), chk('2026-12-26', false)];
  t = await cartao('2026-12-26T13:00', ...PRA); check('…com o do dia 24 fechado, não cobra', !/Fechar o Check-list/.test(t) && /em andamento/.test(t), t);
  B.chk = [chk('2026-12-24', true)];
  t = await cartao('2026-12-25T13:00', ...PRA); check('no dia fechado (25/12, 13h) não pede o Check-list de hoje', !/Começar o Check-list/.test(t), t);
  t = await cartao('2026-12-26T13:00', ...PRA); check('…e no sábado às 13h, sem começar, pede', /Começar o Check-list de hoje/.test(t), t);
  B.caixa = [Object.assign(cx('2026-12-24'), { id: 'fa' })]; B.cancel = [{ fechamento_id: 'fa', valor: 80, motivo: 'Comanda duplicada', autorizado_por: 'Ana' }];
  t = await cartao('2026-12-26T10:00', ...CAN); check('cancelamentos: em 26/12 mostra os de 24/12, com a data', /1 nota cancelada em 24\/12/.test(t) && !/ontem/i.test(t), t);
  B.caixa = [Object.assign(cx('2026-12-22'), { id: 'fa' })];
  t = await cartao('2026-12-23T10:00', ...CAN); check('…em dia comum segue "ontem"', /1 nota cancelada ontem/.test(t) && /Ontem 22\/12/.test(t), t);
  B.cancel = [];

  // ══ 5. PAINEL — chips, pendências e vendidos ═════════════════════════════════════
  const lojas = await H.page.evaluate(() => LOJAS_LISTA.filter(k => k !== 'MAGLIA'));
  const chipsEm = async (iso, fechadas) => { await em(H, B, iso, fechadas); B.urls.length = 0;
    return H.page.evaluate(async () => { session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null; document.getElementById('home-screen').style.display = 'block';
      _fetchFat = async () => ({}); _manutRedeCache = null; await _renderHealthChips(); clearTimeout(_healthChipsTimer);
      return { t: [...document.querySelectorAll('#health-chips > span')].map(e => e.textContent.trim()).join(' | '), sem: _chipsSemCx, det: _chipDetail.ok.lines.map(l => l.nome + ' ' + l.extra) }; }); };
  const chkRede = d => lojas.map(k => Object.assign(chk(d, true), { loja: k }));
  B.chk = chkRede('2026-12-24').concat(chkRede('2026-12-26')); B.caixa = lojas.filter(k => k !== 'BANGU').map(k => cx('2026-12-24', 'FECHADO', 'DIA', k));
  let c = await chipsEm('2026-12-26T13:00');
  check('chips em 26/12: cobram o caixa de 24/12 só de quem falta', /💵 1 sem caixa de 24\/12/.test(c.t) && c.sem.lojas.join() === 'BANGU' && c.sem.diaDe.BANGU === '2026-12-24' && c.det.length === 1 && /caixa de 24\/12 não fechado/.test(c.det[0]), c);
  B.caixa = lojas.map(k => cx('2026-12-24', 'FECHADO', 'DIA', k));
  c = await chipsEm('2026-12-26T13:00'); check('…todas fechadas: tudo verde, sem chip de caixa', new RegExp('✅ ' + lojas.length + '/' + lojas.length).test(c.t) && !/💵/.test(c.t), c);
  // Só a Bangu fechou no dia 25: ela responde pelo 24, as outras pelo 25.
  B.chk = chkRede('2026-12-24').concat(chkRede('2026-12-25'), chkRede('2026-12-26')); B.caixa = lojas.filter(k => k !== 'CAXIAS').map(k => cx('2026-12-25', 'FECHADO', 'DIA', k)).concat(cx('2026-12-24', 'FECHADO', 'DIA', 'CAXIAS'));
  c = await chipsEm('2026-12-26T13:00', [{ data: '2026-12-25', loja_slug: 'bangu' }]);
  check('uma loja fechada e as outras não: cada uma responde pelo dia dela', c.sem.lojas.slice().sort().join() === 'BANGU,CAXIAS' && c.sem.diaDe.BANGU === '2026-12-24' && c.sem.diaDe.CAXIAS === '2026-12-25', c);
  c = await chipsEm('2026-12-23T13:00');
  check('dia comum: a consulta do caixa é a de sempre (um dia só)', B.urls.some(u => /gn_caixa_fechamento\?data=eq\.2026-12-22&select=loja,status$/.test(u)), B.urls.filter(u => /caixa_fech/.test(u)));

  const D = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
  const pend = async (iso, ctxP, fechadas) => { await em(H, B, iso, fechadas); return H.page.evaluate(([iso, x]) => { const o = new Date(iso + ':00-03:00'); o.setDate(o.getDate() - 1);
      const r = _computePendenciasEssenciais(Object.assign({ provisoesRows: [], lojasOfRows: [], carnesRows: [], trioAgendaOntemRows: [], comissoesAllRows: [], bhPorLoja: {}, bhMesesRows: [], hoje: iso.slice(0, 10), ontemISO: _carnesISO(o) }, x));
      return (r.BANGU || []).filter(p => /^(carnes|banda|escala)$/.test(p.chave)).map(p => p.label); }, [iso, ctxP]); };
  const chavesCarne = await H.page.evaluate(() => CARNES_DEF_HOME.map(x => x.key));
  const cr = (sem, ds) => [{ loja: 'Bangu', semana_inicio: sem, carnes: Object.fromEntries(chavesCarne.map(k => [k, Object.fromEntries(ds.map(d => [d, 5]))])) }];
  const show = (d, okk) => ({ loja: 'bangu', data: d, presenca_confirmada: okk, banda_nao_veio: false, couver_valor: okk ? 100 : null, horario_inicio: '20:00' });
  let p = await pend('2026-12-26T10:00', { carnesRows: cr('2026-12-21', D.slice(0, 4)), trioAgendaOntemRows: [show('2026-12-24', true)] });
  check('Painel em 26/12, dia 24 em dia: nenhuma pendência (o 25 não acusa ninguém)', p.length === 0, p);
  p = await pend('2026-12-26T10:00', { carnesRows: cr('2026-12-21', D.slice(0, 3)), trioAgendaOntemRows: [show('2026-12-24', false)] });
  check('…sem carne e banda do dia 24: aponta as duas, com a data', p.length === 2 && /Contagem de carne de 24\/12 incompleta/.test(p.join()) && /Banda de 24\/12 sem confirmação/.test(p.join()), p);
  p = await pend('2026-12-24T10:00', { carnesRows: cr('2026-12-21', ['seg', 'ter']), trioAgendaOntemRows: [show('2026-12-23', false)] });
  check('…em dia comum continua "de ontem"', p.join('|') === 'Contagem de carne de ontem incompleta|Banda de ontem sem confirmação', p);

  const painelVend = async (iso, faltaDe, loja) => { await em(H, B, iso); return H.page.evaluate(([faltaDe, loja]) => {
      const seg = new Date(); seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7)); const ds = Array.from({ length: 7 }, (_, i) => { const d = new Date(seg); d.setDate(d.getDate() + i); return _carnesISO(d); });
      const hoje = _carnesISO(new Date()), porLoja = {};
      LOJAS_LISTA.filter(k => k !== 'MAGLIA').forEach(k => { porLoja[k] = { dias: ds.map(d => d >= hoje || gnLojaFechada(d, k) || (k === loja && faltaDe.includes(d)) ? null : { totais: { coca_un: 1 }, itens: {} }), barris: { CLARO: 0, VINHO: 0 }, barrisL: { CLARO: 0, VINHO: 0 }, estoque: {} }; });
      _vendGerLoaded = true; _vendGerOff = 1; _vendGerData = { porLoja, iniISO: ds[0], fimISO: ds[6], diasISO: ds, cadastro: [] };
      const e = document.createElement('div'); e.innerHTML = _buildVendidosPanel(); const b = e.querySelector(`.vend-loja[data-loja="${loja}"]`);
      return { aviso: (e.querySelector('.vend-aviso') || {}).textContent.replace(/\s+/g, ' ').trim(), bangu: b.textContent.replace(/\s+/g, ' '), rel: _vendRelatorioTexto(false).msg }; }, [faltaDe, loja || 'BANGU']); };
  let pv = await painelVend('2026-12-26T12:00', []);
  check('Painel › Vendidos em 26/12, dia 24 lançado: "lançaram os vendidos de 24/12", 4/4 dias, sem ✕ no Natal', new RegExp('✅ As ' + lojas.length + ' lojas lançaram os vendidos de 24/12').test(pv.aviso) && /4\/4 dias lançados/.test(pv.bangu) && !/✕/.test(pv.bangu) && !/Com dia sem lançar/.test(pv.rel), pv);
  pv = await painelVend('2026-12-26T09:00', ['2026-12-24']);
  check('…9h sem o dia 24: "1 de N… de 24/12 — prazo hoje às 11h", ainda sem ✕', new RegExp('⏳ 1 de ' + lojas.length + ' lojas sem os vendidos de 24/12 — prazo hoje às 11h').test(pv.aviso) && !/✕/.test(pv.bangu), pv);
  pv = await painelVend('2026-12-26T12:00', ['2026-12-24']);
  check('…12h sem o dia 24: em atraso, 3/4 e ✕', /🔒 1 de .* sem os vendidos de 24\/12 — em atraso/.test(pv.aviso) && /3\/4 dias lançados/.test(pv.bangu) && /✕/.test(pv.bangu) && /Com dia sem lançar: Bangu/.test(pv.rel), pv);
  pv = await painelVend('2026-12-25T12:00', ['2026-12-24']);
  check('…no próprio Natal, 12h: prazo 26/12 às 11h (não "em atraso")', /⏳ 1 de .* prazo 26\/12 às 11h/.test(pv.aviso) && !/✕/.test(pv.bangu), pv);
  pv = await painelVend('2026-12-23T12:00', ['2026-12-22']);
  check('…em dia comum continua "de ontem (22/12) — em atraso"', /🔒 1 de .* sem os vendidos de ontem \(22\/12\) — em atraso, apps da gerência travados/.test(pv.aviso), pv);
  await H.ctx.close();

  // ══ 6. CHECK-LIST — carne, banda e escala ════════════════════════════════════════
  const B6 = { urls: [], fechadas: FECH };
  const K = await abrir(CHK, B6, () => { try { return typeof _escalaGapNoDia === 'function' && Array.isArray(CARNES_DEF) && typeof comissoesSemIdx === 'function' && !!state; } catch (e) { return false; } });
  await K.page.evaluate(() => { hideLogin(); LOJA = 'Bangu'; usuarioLogado = { id: 9, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: {} }; });
  const defs = await K.page.evaluate(() => ({ carnes: CARNES_DEF.map(x => x.key), dias: DIAS_SEMANA.slice(), i21: comissoesSemIdx('2026-12-21'), i28: comissoesSemIdx('2026-12-28') }));
  const carnesK = (sem, n, falta) => ({ loja: 'Bangu', semana_inicio: sem, carnes: Object.fromEntries(defs.carnes.map(k => [k, Object.fromEntries([['inicial', '5']].concat(defs.dias.slice(0, n).filter((_, i) => !(falta || []).includes(i)).map(d => [d, '5'])))])) });
  const hd = { entrada: '14:00', saida: '23:00' };
  // semH: índices de dia (0=seg) sem horário na semana.
  const escala = (s21, s28) => { const f = sem => ({ funcs: [{ nome: 'ZECA TESTE', setor: 'Salão', dias: Array(7).fill('PRESENTE'), horario_dias: Array.from({ length: 7 }, (_, i) => sem.includes(i) ? { entrada: '', saida: '' } : hd), inicio_contrato: '2025-01-10' }], brutos: [0, 0, 0, 0, 0, 0, 0] }); return { [defs.i21]: f(s21), [defs.i28]: f(s28 || []) }; };
  const banda = (d, okk) => ({ id: d, loja: 'bangu', data: d, horario_inicio: '20:00', presenca_confirmada: okk, banda_nao_veio: false, couver_lancado_em: okk ? d + 'T22:00:00Z' : null });
  const ck = async (iso, b, fechadas) => { await em(K, B6, iso, fechadas); Object.assign(B6, { carnes: [], trios: [], escala: {} }, b);
    return K.page.evaluate(async () => { const r = x => x && { t: x.titulo, m: x.mensagem, hard: !!x.hard, dia: x.dataAlvo };
      const o = { carne: r(await _checarCarnePendenteOntem()), banda: r(await _checarBandaPendenteOntem()), escala: r(await _checarEscalaPendenteOntem()) };
      return o; }); };
  const S21 = '2026-12-21', S28 = '2026-12-28';
  const emDia = { carnes: [carnesK(S21, 7), carnesK(S28, 7)], trios: [banda('2026-12-24', true), banda('2026-12-31', true)], escala: escala([], []) };
  const nada = o => !o.carne && !o.banda && !o.escala;
  let k = await ck('2026-12-26T10:00', { carnes: [carnesK(S21, 4)], trios: [banda('2026-12-24', true), banda('2026-12-25', false)], escala: escala([4]) });
  check('Check-list 26/12, dia 24 em dia e 25 vazio: nada cobrado', nada(k), k);
  k = await ck('2026-12-26T10:00', { carnes: [carnesK(S21, 3)], trios: [banda('2026-12-24', false)], escala: escala([3]) });
  check('carne do dia 24 sem contar: cobra com a data', k.carne && k.carne.dia === '2026-12-24' && /A contagem de 24\/12 \(/.test(k.carne.m) && k.carne.hard, k.carne);
  check('banda do dia 24 sem confirmar: cobra com a data, sem bloqueio total no primeiro dia', k.banda && k.banda.dia === '2026-12-24' && /Banda de 24\/12 sem confirmação/.test(k.banda.t) && !k.banda.hard, k.banda);
  check('escala do dia 24 sem horário: idem', k.escala && k.escala.dia === '2026-12-24' && /Escala de 24\/12 sem horário/.test(k.escala.t) && /cadastrado em 24\/12 pra: ZECA/.test(k.escala.m) && !k.escala.hard, k.escala);
  k = await ck('2026-12-26T10:00', { ...emDia, trios: [banda('2026-12-23', false), banda('2026-12-24', false)], escala: escala([2, 3]) });
  check('23 e 24 em aberto (dois dias de trabalho seguidos): bloqueio total, como num dia comum', k.banda.hard && k.escala.hard, k);
  k = await ck('2026-12-26T10:00', { ...emDia, trios: [banda('2026-12-23', false), banda('2026-12-24', true)], escala: escala([2]) });
  check('só o 23 em aberto: em 26/12 não volta a cobrar (dia comum também não volta)', nada(k), k);
  k = await ck('2026-12-27T10:00', { ...emDia, carnes: [carnesK(S21, 6, [4])] });
  check('27/12 com 24 e 26 em dia e o 25 vazio: nada', nada(k), k);
  k = await ck('2026-12-27T10:00', { ...emDia, escala: escala([5]), trios: [banda('2026-12-26', false)] });
  check('27/12 só com o 26 em aberto: cobra o 26 como "ontem", sem bloqueio total', /de ontem/.test(k.banda.t) && /de ontem/.test(k.escala.t) && !k.banda.hard && !k.escala.hard, k);
  k = await ck('2027-01-02T10:00', { ...emDia, carnes: [carnesK(S28, 3)], trios: [banda('2026-12-31', false)], escala: escala([], [3]) });
  check('02/01: cobra carne, banda e escala de 31/12', ['carne', 'banda', 'escala'].every(x => k[x] && k[x].dia === '2026-12-31'), k);
  check('02/01 com 31/12 em dia: nada', nada(await ck('2027-01-02T10:00', { ...emDia, carnes: [carnesK(S28, 4)] })));
  k = await ck('2026-12-25T12:00', { ...emDia, carnes: [carnesK(S21, 4)] });
  check('no próprio dia 25: a carne de hoje não é cobrada', nada(k), k);
  k = await ck('2026-12-24T10:00', { ...emDia, carnes: [carnesK(S21, 2)], trios: [banda('2026-12-23', false)], escala: escala([2]) });
  check('dia comum (24/12): segue "ontem" nas três', /A contagem de ontem \(/.test(k.carne.m) && /Banda de ontem/.test(k.banda.t) && /Escala de ontem sem horário/.test(k.escala.t) && /cadastrado ontem pra/.test(k.escala.m), k);
  B6.semRede = true; k = await ck('2026-12-26T10:00', {}); B6.semRede = false;
  check('sem rede: nada trava', nada(k), k);
  k = await ck('2026-12-26T10:00', { ...emDia, carnes: [] });
  check('com rede e a semana sem nenhuma contagem: a carne continua cobrada', k.carne && k.carne.hard && k.carne.dia === '2026-12-24', k);
  // A loja fecha no domingo: segunda cobra o sábado, da semana que acabou.
  k = await ck('2026-12-28T10:00', { ...emDia, carnes: [carnesK(S21, 5)] }, [{ data: '2026-12-27', loja_slug: 'bangu' }]);
  check('fechada no domingo: na segunda a cobrança é a do sábado, na semana certa', k.carne && k.carne.dia === '2026-12-26', k);
  k = await K.page.evaluate(async () => { LOJA = 'Maglia'; const r = [await _checarCarnePendenteOntem(), await _checarBandaPendenteOntem(), await _checarEscalaPendenteOntem()]; LOJA = 'Bangu'; return r; });
  check('Maglia continua fora', k.every(x => x === null), k);
  // A tela de bloqueio: título com a data, e com "ontem" em dia comum.
  const tela = async (iso, b) => { await em(K, B6, iso); Object.assign(B6, { carnes: [], trios: [], escala: {} }, b); return K.page.evaluate(async () => {
      const n = async () => null, bk = [_checarAberturaCarnePendente, _checarBancoHorasPendente, _checarSalarioIncompleto, _checarCadastroFuncIncompleto, _checarUtensiliosMinimo, _checarChecklistPrazo];
      _checarAberturaCarnePendente = _checarBancoHorasPendente = _checarSalarioIncompleto = _checarCadastroFuncIncompleto = _checarUtensiliosMinimo = _checarChecklistPrazo = n; _activeTab = 'guia';
      document.getElementById('pendencias-essenciais-lock')?.remove(); await _atualizarPendenciasEssenciais(); const e = document.getElementById('pendencias-essenciais-lock'); const t = e ? e.innerText.replace(/\s+/g, ' ') : null; e && e.remove();
      [_checarAberturaCarnePendente, _checarBancoHorasPendente, _checarSalarioIncompleto, _checarCadastroFuncIncompleto, _checarUtensiliosMinimo, _checarChecklistPrazo] = bk; return t; }); };
  let tl = await tela('2026-12-26T10:00', { ...emDia, trios: [banda('2026-12-24', false)] });
  check('tela de bloqueio em 26/12: "Pendências de 24/12"', tl && /Pendências de 24\/12/.test(tl) && /Banda de 24\/12/.test(tl), tl);
  tl = await tela('2026-12-24T10:00', { ...emDia, trios: [banda('2026-12-23', false)] });
  check('tela de bloqueio em dia comum: "Pendências de ontem"', tl && /Pendências de ontem/.test(tl), tl);
  await K.ctx.close();

  // ══ 7. GORJETAS — "dia passado sem bruto" ════════════════════════════════════════
  const B7 = { urls: [], fechadas: FECH };
  const G = async (iso, brutos, idx) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, iso + ':00' + FUSO); B7.escala = { [idx]: { funcs: [{ id: 0, nome: 'ANA', tipo: 'CLT / MENSALISTA', setor: 'Salão', dias: Array(7).fill('PRESENTE'), turnos: Array(7).fill(null) }], brutos, dist: 'NÃO', saidas: [], _lastEdit: 1 } };
    await rotas(ctx, B7); const page = await ctx.newPage(); page.on('pageerror', e => erros.push('gorjetas: ' + String(e.message || e)));
    await page.addInitScript(([d, f]) => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Renata', cargo: 'gerente', loja: 'BANGU', permissoes: { master: true, comissoes: true }, ts: Date.now() }));
      localStorage.setItem('gn_BANGU_usuario', '"Renata"'); localStorage.setItem('gn_BANGU_allData', JSON.stringify(d)); localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_lojas_fechadas_v1', JSON.stringify(f)); localStorage.removeItem('gn_gj_menu'); } catch (e) {} }, [B7.escala, FECH]);
    await page.goto('file://' + COM);
    await page.waitForFunction(i => { try { return LOJA === 'BANGU' && state.semIdx === i && !!document.getElementById('gjm-hero'); } catch (e) { return false; } }, idx, { timeout: 25000 });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => document.getElementById('gjm-hero').innerText.replace(/\s+/g, ' ')); await ctx.close(); return r; };
  let gj = await G('2026-12-26T10:00', [100, 100, 100, 100, 0, 0, 0], defs.i21);
  check('Gorjetas 26/12: o Natal não conta como dia sem bruto', /4 de 7 dias lançados/.test(gj) && !/sem bruto/.test(gj), gj);
  gj = await G('2026-12-26T10:00', [100, 100, 100, 0, 0, 0, 0], defs.i21); check('…e o dia 24 sem bruto conta 1', /1 dia passado sem bruto/.test(gj), gj);
  gj = await G('2026-12-29T10:00', [100, 0, 0, 0, 0, 0, 0], defs.i28); check('semana do réveillon: em 29/12 os dias de janeiro não contam como passados', !/sem bruto/.test(gj), gj);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e.stack || e)); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
