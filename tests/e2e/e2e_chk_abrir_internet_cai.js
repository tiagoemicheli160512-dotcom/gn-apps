// Norte Shopping, 31/12/2026, 15h55: o Check-list trocou a venda do dia (R$ 5.711,64) por zero e
// desmarcou os 5 itens de validade, com "Salvo ✓" na tela. O celular abriu o app com a internet
// travada: a leitura do dia desistiu em 30 s, a tela ficou em branco e, quando a rede voltou, o
// salvamento automático gravou o branco por cima do banco. Na abertura sem o dia lido, o que está
// vazio aqui é "não li ainda", não "a loja apagou".
// Aqui: servidor de mentira na rede (com `rev`, como o banco), relógio adiantado e a rede presa.
//   1. o caso da Norte;  2. o que a loja lança durante a queda sobe, sem apagar o resto;
//   3. Bangu 31/12: tela parada com venda velha não zera o resumo das Carnes;
//   4. venda corrigida para zero de verdade continua podendo virar zero;  5. trocar de dia sem rede.
// Contraprova: na versão de antes, 1, 2, 3 e 5 falham.
const http = require('http'), fs = require('fs'), path = require('path');
const C = require('../_env');
const { chromium } = require('playwright');
const LIB = fs.readFileSync(C.fix('supabase.min.js'), 'utf8');
const CHK = path.basename(process.env.ARQ_CHK || 'gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 500)); };
const DIA = '2026-12-31', ONTEM = '2026-12-30', SEM = '2026-12-28';
const VAL = [['salao', 8], ['cozinha', 3], ['copa', 6], ['estoque', 7], ['estoque', 10]];
const copia = o => JSON.parse(JSON.stringify(o));

(async () => {
  const srv = http.createServer((q, s) => fs.readFile(path.join(C.PUBLICO, decodeURIComponent(q.url.split('?')[0])), (e, b) => {
    s.writeHead(e ? 404 : 200, { 'Content-Type': /\.html/.test(q.url) ? 'text/html; charset=utf-8' : 'application/javascript; charset=utf-8' }); s.end(e ? '' : b); }));
  await new Promise(r => srv.listen(0, r)); const raiz = 'http://localhost:' + srv.address().port + '/';
  const browser = await chromium.launch({ executablePath: C.CHROMIUM });
  const erros = [];
  let grupos = null;

  async function cenario() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    const s = { dias: {}, car: null, mortos: new Set(), preso: null, gravou: 0 };
    s.travar = () => { s.preso = new Promise(r => { s.solta = r; }); }; s.soltar = () => { const f = s.solta; s.preso = null; f(); };
    await ctx.route(u => !u.href.startsWith(raiz), async r => {
      const q = r.request(), u = new URL(q.url()), m = q.method(), sp = u.searchParams;
      if (/supabase-js/.test(u.href)) return r.fulfill({ contentType: 'application/javascript', body: LIB });
      if (!/\/rest\/v1\//.test(u.href)) return r.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
      if (s.travarLeitura && !s.preso && sp.get('select') === '*' && sp.get('data_operacao') === 'eq.' + s.travarLeitura) s.travar();
      if (s.preso) await s.preso;
      if (s.mortos.has(q)) return;                         // desistiu na rede: nunca chegou ao banco
      const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      const manda = (body, status) => r.fulfill({ status: status || 200, headers: H, contentType: 'application/json', body: JSON.stringify(body) }).catch(() => {});
      if (m === 'OPTIONS') return manda([]);
      const t = u.pathname.split('/rest/v1/')[1], um = /pgrst\.object/.test(q.headers().accept || ''), eq = k => (sp.get(k) || '').replace(/^eq\./, '');
      const tab = t === 'checklist_diario' ? 'd' : t === 'checklist_carnes' ? 'c' : '';
      if (tab && m === 'GET') {
        const l = tab === 'd' ? s.dias[eq('data_operacao')] : eq('semana_inicio') === SEM ? s.car : null;
        if (!l && tab === 'd' && /^gte/.test(sp.get('data_operacao') || '')) return manda(Object.values(s.dias));
        return um ? (l ? manda(l) : manda({ code: 'PGRST116' }, 406)) : manda(l ? [l] : []);
      }
      if (tab) {
        const p = q.postDataJSON(), l = tab === 'd' ? s.dias[eq('data_operacao') || p.data_operacao] : (eq('semana_inicio') || p.semana_inicio) === SEM ? s.car : null;
        if (!l) return manda([]);
        if (sp.get('rev') && eq('rev') !== String(l.rev)) return manda([]);
        Object.assign(l, p); l.rev++; s.gravou++; return manda([{ rev: l.rev }]);
      }
      return um ? manda({ code: 'PGRST116' }, 406) : manda([]);
    });
    await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999');
      localStorage.setItem('gn_last_loja', JSON.stringify({ loja: 'NORTE', ts: Date.now() }));
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 75, nome: 'Teste', loja: 'NORTE', cargo: 'gerente', permissoes: { checklist: true }, ts: Date.now() })); } catch (e) {} });
    s.abrir = async hora => { const p = await ctx.newPage(); await p.clock.install({ time: new Date(DIA + 'T' + hora + '-03:00') });
      p.on('requestfailed', q => s.mortos.add(q)); p.on('pageerror', e => erros.push(String(e))); await p.goto(raiz + CHK); await p.waitForTimeout(300); await p.clock.runFor(300); s.p = p; return p; };
    s.passa = async seg => { for (let i = 0; i < seg; i++) { await s.p.clock.runFor(1000); await s.p.waitForTimeout(12); } };
    s.fim = () => ctx.close();
    return s;
  }
  // O dia como estava no banco: tudo marcado, foto e conferência nas validades, venda do Caixa.
  const dia = (data, extra) => Object.assign({ id: 1, data_operacao: data, loja: 'Norte Shopping', rev: 59, venda_salao: 5304.61, venda_delivery: 407.03, repique: 505.5,
    dinheiro_caixa: 0, checklist_pct: 100, faltas: [], manutencao: [], despesas: [{ id: 'd1', categoria: 'gelo', nome: 'Gelo', valor: 50 }], retiradas: [], entradas_manuais: [],
    faltas_funcionarios: [], supervisao: {}, supervisao_cozinha: {}, auditorias_padrao: {}, banda: {}, vendas: {}, iniciado_em: {}, concluido_em: {},
    dia_fechado_em: null, dia_fechado_por: null, semana_inicio: SEM, semana_fim: '2027-01-03' }, copia(grupos), extra);
  const semana = () => ({ id: 9, loja: 'Norte Shopping', semana_inicio: SEM, semana_fim: '2027-01-03', rev: 644,
    carnes: { carne_sol: { inicial: '50', ent_ter: '20' }, picanha: { inicial: '30' }, camarao: { inicial: '20' }, carne_seca: { inicial: '25' } },
    fat: { seg: 0, ter: 0, qua: 11342.78, qui: 5711.64, sex: 0, sab: 0, dom: 0, salao: { qua: 9505.69, qui: 5304.61 }, delivery: { qua: 1837.09, qui: 407.03 } } });
  const perto = (a, b) => Math.abs((parseFloat(a) || 0) - b) < 0.01;
  const marcados = l => VAL.filter(([sec, i]) => l.checklist[sec][i].checked === true).length;

  { // os itens de cada setor saem do próprio app
    const s = await cenario(); await s.abrir('15:00:00');
    grupos = await s.p.evaluate(({ VAL, DIA }) => {
      const cheio = m => Object.fromEntries(Object.keys(m).map(k => [k, Object.fromEntries(m[k].items.map((_, i) => [i, { checked: true, naoConforme: false, problema: '', fotoBase64: '', fotoName: '' }]))]));
      const g = { checklist: cheio(SETORES_CHECKLIST), abertura: cheio(SETORES_ABERTURA), fechamento: cheio(SETORES_FECHAMENTO) };
      VAL.forEach(([k, i]) => Object.assign(g.checklist[k][i], { valFoto: 'https://x/f.jpg', valFotoEm: DIA, valConfEm: DIA + 'T11:52:21', valConfPor: 'Teste' }));
      return g; }, { VAL, DIA });
    check('(controle) os 5 itens de validade são estes', await s.p.evaluate(V => VALIDADE_AREAS.every(a => V.some(([k, i]) => k === a.setor && i === a.idx)) && VALIDADE_AREAS.length === V.length, VAL));
    await s.fim();
  }

  await Promise.all([
    (async () => { // ══ 1. Norte Shopping 31/12: abre com a rede presa, volta 57 s depois ══
    const s = await cenario(); s.dias[DIA] = dia(DIA, { dia_fechado_em: DIA + 'T18:50:00+00:00', dia_fechado_por: 'Rayanne' }); s.car = semana();
    s.travar(); await s.abrir('15:54:09'); await s.passa(56);
    check('(controle) a leitura do dia desistiu e a tela está em branco', await s.p.evaluate(() => !_chkBase && !(state.vendaSalao > 0)) && s.gravou === 0);
    s.soltar(); await s.passa(35); const l = s.dias[DIA];
    check('(controle) o salvamento automático gravou depois que a rede voltou', s.gravou >= 2, s.gravou);
    check('a venda do salão continua no banco', perto(l.venda_salao, 5304.61), l.venda_salao);
    check('a venda do delivery continua no banco', perto(l.venda_delivery, 407.03), l.venda_delivery);
    check('o repique continua no banco', perto(l.repique, 505.5), l.repique);
    check('os 5 itens de validade continuam marcados, com a foto', marcados(l) === 5 && VAL.every(([k, i]) => l.checklist[k][i].valFoto), marcados(l));
    check('o Check-list continua em 100%', l.checklist_pct === 100, l.checklist_pct);
    check('o dia fechado continua fechado', !!l.dia_fechado_em && l.dia_fechado_por === 'Rayanne', l.dia_fechado_em);
    check('a despesa continua lá', l.despesas.length === 1 && l.despesas[0].valor === 50, l.despesas);
    check('o resumo das Carnes continua com a venda de quinta', perto(s.car.fat.qui, 5711.64) && perto(s.car.fat.salao.qui, 5304.61) && perto(s.car.fat.delivery.qui, 407.03), s.car.fat);
    check('e com a de quarta', perto(s.car.fat.qua, 11342.78) && perto(s.car.fat.salao.qua, 9505.69), s.car.fat);
    check('a contagem das carnes não muda', s.car.carnes.carne_sol.inicial === '50' && String(s.car.carnes.carne_sol.ent_ter) === '20' && s.car.carnes.picanha.inicial === '30', s.car.carnes);
    check('a tela passa a mostrar a venda', perto(await s.p.evaluate(() => document.getElementById('venda-salao').value), 5304.61));
    await s.fim();
    })(),

    (async () => { // ══ 2. O que a loja lança com a rede caída sobe, e o resto do banco fica ══
    const s = await cenario(); s.dias[DIA] = dia(DIA); s.car = semana(); const b = s.dias[DIA];
    b.checklist.salao[0].checked = false; b.checklist.salao[1] = { checked: false, naoConforme: true, problema: 'Mesa quebrada', fotoBase64: '', fotoName: '' };
    Object.assign(b.checklist.cozinha[3], { checked: false, naoConforme: true, problema: 'Etiqueta sem data' });
    s.travar(); await s.abrir('15:54:09'); await s.passa(35);
    await s.p.evaluate(() => { toggleCheck('checklist', 'salao', 0, { checked: true }); state.despesas.push({ id: 'nova', categoria: 'gas', nome: 'Gás', valor: 120 }); autoSave(); });
    const marcou = await s.p.evaluate(() => state.checklist.salao[0].checked);
    await s.passa(20); s.soltar(); await s.passa(35); const l = s.dias[DIA];
    check('(controle) o item foi marcado com a rede caída', marcou === true);
    check('o item marcado com a rede caída sobe', l.checklist.salao[0].checked === true, l.checklist.salao[0]);
    check('a despesa lançada sobe e a que estava no banco fica', l.despesas.map(d => d.id).sort().join() === 'd1,nova', l.despesas);
    check('o "não conforme" do banco fica, com o texto', l.checklist.salao[1].naoConforme === true && l.checklist.salao[1].problema === 'Mesa quebrada', l.checklist.salao[1]);
    check('também no item de validade', l.checklist.cozinha[3].naoConforme === true && l.checklist.cozinha[3].problema === 'Etiqueta sem data' && !l.checklist.cozinha[3].checked, l.checklist.cozinha[3]);
    check('a venda continua no banco', perto(l.venda_salao, 5304.61), l.venda_salao);
    // Depois de lido o dia, desmarcar continua desmarcando.
    await s.p.evaluate(() => toggleCheck('checklist', 'salao', 2, { checked: false })); await s.passa(35);
    check('com o dia lido, desmarcar um item continua valendo', s.dias[DIA].checklist.salao[2].checked === false, s.dias[DIA].checklist.salao[2]);
    await s.fim();
    })(),

    (async () => { // ══ 3. Bangu 31/12: tela aberta desde antes do fechamento, com alguém num campo ══
    const s = await cenario(); s.dias[DIA] = dia(DIA, { venda_salao: 0, venda_delivery: 0 }); s.car = semana(); s.car.fat.qui = 0; s.car.fat.salao.qui = 0; s.car.fat.delivery.qui = 0; s.car.fat.qua = 0; s.car.fat.salao.qua = 0; s.car.fat.delivery.qua = 0;
    await s.abrir('14:00:00'); await s.passa(3); check('(controle) o dia carregou com venda zero', await s.p.evaluate(() => !!_chkBase && !(state.vendaSalao > 0)));
    Object.assign(s.dias[DIA], { venda_salao: 5304.61, venda_delivery: 407.03, rev: 80 }); s.car.fat = semana().fat; s.car.rev = 700;   // Caixa fecha e outro aparelho salva
    await s.p.evaluate(() => document.getElementById('obs-abertura').focus());
    const antes = s.gravou; await s.passa(32);
    check('(controle) a tela parada gravou', s.gravou > antes, [antes, s.gravou]);
    check('a venda do Caixa fica no dia', perto(s.dias[DIA].venda_salao, 5304.61), s.dias[DIA].venda_salao);
    check('e no resumo das Carnes, no dia aberto', perto(s.car.fat.qui, 5711.64), s.car.fat);
    check('e nos outros dias da semana', perto(s.car.fat.qua, 11342.78) && perto(s.car.fat.delivery.qua, 1837.09), s.car.fat);
    // ══ 4. Correção de verdade para zero ══
    Object.assign(s.dias[DIA], { venda_salao: 0, venda_delivery: 0, rev: 90 }); await s.passa(35);
    check('venda corrigida para zero no Caixa vira zero também no resumo', !(s.dias[DIA].venda_salao > 0) && !(s.car.fat.qui > 0), [s.dias[DIA].venda_salao, s.car.fat.qui]);
    await s.fim();
    })(),

    (async () => { // ══ 5. Abre bem hoje, vai para ontem e a rede cai no meio ══
    const s = await cenario(); s.dias[DIA] = dia(DIA); s.dias[ONTEM] = dia(ONTEM, { venda_salao: 9505.69, venda_delivery: 1837.09, repique: 829.66 }); s.car = semana();
    await s.abrir('15:00:00'); await s.passa(3);
    await s.p.evaluate(d => { onDataChange(d); }, ONTEM);   // salva hoje primeiro; a rede cai antes de ler ontem
    s.travarLeitura = ONTEM; await s.passa(34); s.travarLeitura = ''; check('(controle) a leitura de ontem não chegou', await s.p.evaluate(d => state.data === d && !(state.vendaSalao > 0), ONTEM)); s.soltar(); await s.passa(65);
    const l = s.dias[ONTEM];
    check('(controle) a tela está em ontem', await s.p.evaluate(() => state.data) === ONTEM);
    check('a venda de ontem continua no banco', perto(l.venda_salao, 9505.69) && perto(l.venda_delivery, 1837.09), [l.venda_salao, l.venda_delivery]);
    check('as validades de ontem continuam marcadas', marcados(l) === 5, marcados(l));
    check('e hoje não foi tocado', perto(s.dias[DIA].venda_salao, 5304.61) && marcados(s.dias[DIA]) === 5);
    await s.fim();
    })(),
  ]);

  check('nenhum erro de página', erros.length === 0, erros);
  await browser.close(); srv.close();
  console.log(`\n${ok} ok, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); console.log(`\n${ok} ok, ${falhou + 1} falhou`); process.exit(1); });
