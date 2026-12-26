// Nota repetida no app Lojas › Entradas (06/12/2026).
// "Tem como colocar um aviso caso seja colocada a mesma nota duas vezes? Teve loja com
//  dúvida, pois tinha notas com valores iguais." Medido na rede: 383 lançamentos eram cópia
// IDÊNTICA de nota já lançada (R$ 645 mil), todos pela importação do XML — que não checava
// nada. Casos reais usados: Bangu NF 3818042 (J.ARAUJO, 9 itens, lançada 3×) e Boulevard
// NF 1818 (1 item, lançada 3× em 20 minutos).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const ITENS = ['FARINHA DE TRIGO', 'FARINHA DE MANDIOCA', 'KETCHUP SACHE', 'KNORR ALHO 900 GR', 'CALDO DE GALINHA KNORR', 'KNORR FRUTOS DO MAR', 'SAL FINO', 'LEITE INTEGRAL', 'VINAGRE ALCOOL']
  .map((x, i) => ({ xProd: x, qCom: 10 + i, uCom: 'UN', vUnCom: 5 + i }));
// 24/11 13:58:25 (horário de Brasília) — o primeiro lançamento real da NF 3818042.
const TS_1 = Date.parse('2026-11-24T13:58:25-03:00');

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-02T10:00:00-03:00');   // semana aberta: 30/11 a 06/12
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  // Senha: só o "Chefe" é mestre; a "Supervisora" passa nas outras ações da senha, nesta não.
  await ctx.route('**/rest/v1/rpc/verificar_login', r => {
    const b = JSON.parse(r.request().postData() || '{}');
    const u = b.p_senha !== '1234' ? null : b.p_nome === 'Chefe' ? { nome: 'Chefe', cargo: 'mestre', loja: 'GERAL' } : b.p_nome === 'Supervisora' ? { nome: 'Supervisora', cargo: 'supervisor', loja: 'GERAL' } : { nome: b.p_nome, cargo: 'gerente', loja: 'BANGU' };
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(u ? [u] : []) });
  });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof abrirModalMatchNF === 'function' && typeof _lancamentosDaNota === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }
  await page.evaluate(() => {
    loja = 'BANGU'; usuarioAtual = { nome: 'Neto', cargo: 'gerente', loja }; abasPermitidas = null;
    semana = getMonday(new Date());
    _entregasVencidasAtivas = []; _notaFiscalPendenciasAtivas = []; _barrisSemPendente = false;
    autoSave = () => {}; _atualizarTravaNotaFiscal = async () => {}; _sugerirEntregaCarne = () => {}; _syncUlPedidoAposNota = () => {};
    window.__audit = []; sbRequest = async (p, o) => { if (/gn_chk_auditoria/.test(p) && o && o.body) window.__audit.push(JSON.parse(o.body)); return []; }; sbPushMasterConfig = () => {};
    confirm = (m) => { window.__confirms.push(String(m)); return window.__resp.length ? window.__resp.shift() : true; };
    const t0 = showToast; showToast = (m, ty, ms) => { window.__toasts.push(String(m)); try { t0(m, ty, ms); } catch (e) {} };
  });

  // Semeia lançamentos: [{ k, ts, itens:[{insumo,nfDesc,qtd,custo}], nf, forn, dataNF }]
  const preparar = (lancs) => page.evaluate((lancs) => {
    entradasAll = {}; estIniAll = {};
    window.__confirms = []; window.__resp = []; window.__toasts = [];
    lancs.forEach(l => { (entradasAll[l.k] = entradasAll[l.k] || []).push(...l.itens.map((it, i) => Object.assign(
      { id: l.ts + '_' + i + '_ab', insumo: it.insumo, dataNF: l.dataNF, nf: l.nf, fornecedor: l.forn, qtd: it.qtd, custoUnit: it.custo }, it.nfDesc ? { nfDesc: it.nfDesc } : {}))); });
    document.querySelectorAll('#modalMatchNF').forEach(m => m.remove());
  }, lancs);
  const lancXml = (k, ts, itens, extra) => Object.assign({ k, ts, nf: '3818042', forn: 'J.ARAUJO DISTR.IMPOR.E EXPORTACAO S.A.', dataNF: '2026-12-01',
    itens: itens.map(x => ({ insumo: x.xProd, nfDesc: x.xProd, qtd: x.qCom, custo: x.vUnCom })) }, extra || {});
  const abrir = (forn, nf) => page.evaluate(([itens, forn, nf]) => {
    abrirModalMatchNF(itens, nf || '3818042', forn || 'J.ARAUJO DISTR.IMPOR.E EXPORTACAO S.A.', '2026-12-01', ['2026-12-20']);
    const m = document.getElementById('modalMatchNF');
    const av = document.getElementById('nfJaLancadaAviso');
    return { aviso: av ? av.innerText.replace(/\s+/g, ' ') : '', marcados: [...m.querySelectorAll('input[id^=nfChk_]')].filter(c => c.checked).length,
             tags: m.querySelectorAll('.nf-ja-tag').length };
  }, [ITENS, forn, nf]);
  const confirmar = (resp, marcarIdx) => page.evaluate(([resp, marcarIdx]) => {
    window.__confirms = []; window.__resp = resp || []; window.__toasts = [];
    (marcarIdx || []).forEach(i => { document.getElementById('nfChk_' + i).checked = true; });
    confirmarMatchNF();
    const n = Object.values(entradasAll).reduce((s, a) => s + a.length, 0);
    return { total: n, aberto: !!document.getElementById('modalMatchNF'), confirms: window.__confirms, toasts: window.__toasts };
  }, [resp, marcarIdx]);

  // ── XML: a nota inteira já foi lançada ──
  await preparar([lancXml('BANGU|2026-11-30', TS_1, ITENS)]);
  let r = await abrir();
  check('XML de nota já lançada: aviso no topo com data, hora, itens e valor',
    /Esta nota já foi lançada/.test(r.aviso) && /em 24\/11 às 13:58 — 9 item\(ns\), R\$ /.test(r.aviso) && /Todos os itens desta nota já estão lançados/.test(r.aviso), r);
  check('…os 9 itens vêm DESMARCADOS e etiquetados "já lançado"', r.marcados === 0 && r.tags === 9, r);
  let c = await confirmar();
  check('confirmar sem marcar nada: não importa nada e diz que já estava lançado',
    c.total === 9 && c.confirms.length === 0 && c.toasts.some(t => /Nada importado — os itens desta nota já estavam lançados/.test(t)), c);

  await preparar([lancXml('BANGU|2026-11-30', TS_1, ITENS)]);
  await abrir();
  c = await confirmar([false], [0]);
  check('marcou de novo um item já lançado e cancelou na pergunta: nada gravado e a tela continua aberta',
    c.total === 9 && c.aberto && c.confirms.length === 1 && /1 item\(ns\) já foram lançados nesta nota/.test(c.confirms[0]) && /DUPLICA o estoque/.test(c.confirms[0]), c);
  // Senha do mestre (22/12/2026): o "OK" da pergunta não grava mais sozinho.
  const senha = async (nome, sen) => {
    // A janela põe o cursor no nome 150 ms depois de abrir; o robô digitava antes e a senha caía no campo errado.
    await page.waitForTimeout(200);
    await page.fill('#masterLockNome', nome); await page.fill('#masterLockSenha', sen);
    await page.click('#masterLockModal button:has-text("Confirmar")');   // clique real: falha se a janela ficar atrás do XML
    await page.waitForFunction(() => document.getElementById('masterLockErro').textContent !== 'Verificando...' || document.getElementById('masterLockModal').style.display === 'none');
    return page.evaluate(() => ({ total: Object.values(entradasAll).reduce((s, a) => s + a.length, 0), erro: document.getElementById('masterLockErro').textContent,
      aberta: document.getElementById('masterLockModal').style.display !== 'none', xml: !!document.getElementById('modalMatchNF'),
      por: Object.values(entradasAll).flat().filter(e => e.repetidaPor).map(e => e.repetidaPor), audit: window.__audit.slice(), texto: document.getElementById('masterLockTexto').textContent }));
  };
  c = await confirmar([true], [0]);
  check('…OK na pergunta: ainda não grava, pede a senha do mestre', c.total === 9 && c.aberto && /senha do MESTRE/.test(c.confirms[0]), c);
  let s = await senha('Neto', '1234');
  check('senha do gerente: recusa e não grava', s.total === 9 && s.aberta && /Só o mestre/.test(s.erro), s);
  s = await senha('Supervisora', '1234');
  check('senha da supervisão: também recusa (só mestre)', s.total === 9 && s.aberta && /Só o mestre/.test(s.erro), s);
  s = await senha('Chefe', 'errada');
  check('senha errada: não grava', s.total === 9 && s.aberta && /incorretos/.test(s.erro), s);
  s = await senha('Chefe', '1234');
  check('senha do mestre: grava só o item marcado, com quem liberou e na auditoria',
    s.total === 10 && !s.aberta && !s.xml && s.por.join() === 'Chefe' && s.audit.length === 1 && s.audit[0].acao === 'NOTA_REPETIDA_LIBERADA' && s.audit[0].usuario === 'Chefe' && s.audit[0].detalhes.nf === '3818042' && s.audit[0].detalhes.logado === 'Neto', s);
  c = await page.evaluate(() => { let u = null; pedirSenhaMestre(x => { u = x; }); window.__u = () => u; return document.getElementById('masterLockTexto').textContent; });
  s = await senha('Supervisora', '1234');
  check('as outras ações da senha continuam aceitando a supervisão', !s.aberta && /corrigir ou remover/.test(c) && await page.evaluate(() => (window.__u() || {}).nome === 'Supervisora'), { c, s });

  // Nota aberta em dois aparelhos: o outro lançou enquanto este modal estava aberto.
  await preparar([]);
  await abrir();
  await page.evaluate(([its, ts]) => { entradasAll['BANGU|2026-11-30'] = its.map((x, i) => ({ id: ts + '_' + i + '_z', insumo: x.xProd, nfDesc: x.xProd, qtd: x.qCom, custoUnit: x.vUnCom, nf: '3818042', dataNF: '2026-12-01', fornecedor: 'J.ARAUJO DISTR.IMPOR.E EXPORTACAO S.A.' })); }, [ITENS, TS_1]);
  c = await confirmar([false]);
  check('outro aparelho lançou com esta tela aberta: pega na hora de confirmar', c.total === 9 && c.aberto && c.confirms.length === 1 && /9 item/.test(c.confirms[0]), c);

  // ── XML: nota importada em duas partes ──
  await preparar([lancXml('BANGU|2026-11-30', TS_1, ITENS.slice(0, 4))]);
  r = await abrir();
  check('nota em duas partes: os 4 já lançados vêm desmarcados, os 5 que faltam marcados',
    r.marcados === 5 && r.tags === 4 && /Os 4 item\(ns\) já lançados vieram desmarcados/.test(r.aviso), r);
  c = await confirmar();
  check('…confirmar importa só os 5 que faltavam, sem perguntar nada', c.total === 9 && c.confirms.length === 0, c);

  // ── XML: outros casos ──
  await preparar([lancXml('BANGU|2026-11-30', TS_1, ITENS)]);
  r = await abrir('OUTRO FORNECEDOR QUALQUER LTDA');
  check('mesmo número, OUTRO fornecedor: não é a mesma nota, sem aviso', r.aviso === '' && r.marcados === 9 && r.tags === 0, r);
  await preparar([lancXml('BANGU|2026-11-30', TS_1, ITENS)]);
  r = await abrir(null, '3818999');
  check('nota nova: sem aviso, tudo marcado como antes', r.aviso === '' && r.marcados === 9, r);
  await preparar([lancXml('BANGU|2026-11-23', TS_1, ITENS, { dataNF: '2026-11-24' })]);
  r = await abrir();
  check('a cópia anterior está em OUTRA semana (23/11): também avisa', /Esta nota já foi lançada/.test(r.aviso) && r.marcados === 0, r);
  await preparar([lancXml('BANGU|2026-11-30', TS_1, ITENS), lancXml('BANGU|2026-11-30', TS_1 + 60000, ITENS)]);
  r = await abrir();
  check('já lançada 2×: o aviso diz quantas vezes e lista as duas', /lançada 2 vezes/.test(r.aviso) && /13:58/.test(r.aviso) && /13:59/.test(r.aviso), r);
  await preparar([{ k: 'BANGU|2026-11-30', ts: TS_1, nf: '3818042', forn: 'J ARAUJO', dataNF: '2026-12-01', itens: [{ insumo: 'SAL FINO', qtd: 5, custo: 2 }] }]);
  r = await abrir();
  check('anterior lançada À MÃO (sem nome da nota, fornecedor curto): avisa no topo, mas não desmarca por item',
    /Esta nota já foi lançada/.test(r.aviso) && /Confira antes de importar/.test(r.aviso) && r.marcados === 9, r);

  // ── Manual ──
  const manual = (dataNF, nf, forn, resp) => page.evaluate(([dataNF, nf, forn, resp]) => {
    window.__confirms = []; window.__resp = resp || []; window.__toasts = [];
    const INS = _insumosCadastrados()[0];
    tab = 'entradas'; render();
    _continuarSalvarNota(dataNF, nf, forn, ['2026-12-20'], [{ insumo: INS, unidade: 'UN', qtd: 5, fatorLin: 1, custo: 10, codForn: '' }]);
    return { total: Object.values(entradasAll).reduce((s, a) => s + a.length, 0), confirms: window.__confirms };
  }, [dataNF, nf, forn, resp]);
  await preparar([lancXml('BANGU|2026-11-23', TS_1, ITENS, { dataNF: '2026-11-24' })]);
  let m = await manual('2026-12-01', '3818042', 'J ARAUJO', [false]);
  check('manual: NF lançada em outra semana (23/11) e fornecedor escrito diferente — avisa com data e semana, e cancelar não grava',
    m.total === 9 && m.confirms.length === 1 && /Já existe uma entrada com a NF "3818042"/.test(m.confirms[0]) && /Lançada em 24\/11 às 13:58 — 9 item\(ns\)/.test(m.confirms[0]) && /semana de 23\/11/.test(m.confirms[0]), m);
  m = await manual('2026-12-01', '03818042', 'J ARAUJO', [false]);
  check('…com zero na frente do número (03818042) também acha', m.confirms.length === 1 && /3818042/.test(m.confirms[0]), m);
  m = await manual('2026-12-01', '3818042', 'J ARAUJO', [true]);
  check('…"salvar mesmo assim" grava', m.total === 10, m);
  // Manual com o MESMO item e a mesma quantidade = a mesma nota: senha do mestre.
  const INS0 = await page.evaluate(() => _insumosCadastrados()[0]);
  await preparar([{ k: 'BANGU|2026-11-30', ts: TS_1, nf: '3818042', forn: 'J ARAUJO', dataNF: '2026-12-01', itens: [{ insumo: INS0, qtd: 5, custo: 10 }] }]);
  m = await manual('2026-12-01', '3818042', 'J ARAUJO', [true]);
  check('manual com item e quantidade iguais: OK não basta, pede a senha', m.total === 1 && /senha do MESTRE/.test(m.confirms[0]), m);
  s = await senha('Chefe', '1234');
  check('…com a senha do mestre grava uma vez, marcado', s.total === 2 && s.por.join() === 'Chefe', s);
  await preparar([lancXml('BANGU|2026-11-30', TS_1, ITENS)]);
  m = await manual('2026-12-01', 'S/N', 'FEIRA');
  check('nota S/N: nunca pergunta', m.confirms.length === 0 && m.total === 10, m);

  // ── Histórico da semana: a cópia aparece marcada ──
  const hist = (lancs) => page.evaluate(async (lancs) => {
    tab = 'entradas'; render();
    const avs = [...document.querySelectorAll('.nf-repetida-aviso')].map(x => x.innerText.replace(/\s+/g, ' '));
    return { avs, copias: document.querySelectorAll('.nf-copia-tag').length };
  }, lancs);
  const B1 = { k: 'BANGU|2026-11-30', nf: '1818', forn: 'MARCELO N ARAUJO', dataNF: '2026-11-30', itens: [{ insumo: 'ETIQUETA', qtd: 30, custo: 17.9 }] };
  await preparar([Object.assign({ ts: TS_1 + 6 * 864e5 }, B1), Object.assign({ ts: TS_1 + 6 * 864e5 + 814000 }, B1), Object.assign({ ts: TS_1 + 6 * 864e5 + 1104000 }, B1)]);
  let h = await hist();
  check('Histórico: nota lançada 3× igual (Boulevard NF 1818) avisa "Lançada 3×" e marca as 2 cópias com 🔁',
    h.avs.length === 1 && /Lançada 3× com os mesmos itens/.test(h.avs[0]) && h.copias === 2, h);
  await preparar([lancXml('BANGU|2026-11-30', TS_1, ITENS.slice(0, 4)), lancXml('BANGU|2026-11-30', TS_1 + 60000, ITENS.slice(4))]);
  h = await hist();
  check('Histórico: nota lançada em duas partes (itens diferentes) não é marcada como repetida', h.avs.length === 0 && h.copias === 0, h);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
