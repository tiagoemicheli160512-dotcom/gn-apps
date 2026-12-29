// Lojas › Entradas: corrigir o NÚMERO de uma nota já lançada (28/12/2026, gn-lojas-nf-numero.js).
//
// Caso real: Caxias lançou o aipim da NF 480 (recebida 23/12, R$ 1.782) como "SEM NOTA", em dois
// lançamentos (100 kg de 21/12 e 170 kg de 23/12). Sem o 480 nas Entradas, a loja trava em 31/12 —
// e o app só deixava trocar o número apagando e lançando tudo de novo.
//
// Roda o app de verdade contra uma nuvem de mentira com `rev` (a mesma regra do banco), e cobra:
//   - só o número muda: quantidade, custo, datas, vencimento, semana e estoque ficam iguais;
//   - vale pra nota lançada nesta semana com data de outra e pra semana antiga;
//   - o aviso e a trava da nota 480 somem na hora;
//   - vazio, "SEM NOTA", chave de acesso e número igual não salvam; número já lançado pergunta, e
//     item repetido exige o mestre;
//   - a senha é a da gestão; cancelar não muda nada; fica registrado quem, de qual e pra qual;
//   - chega na nuvem e um segundo aparelho desatualizado não devolve o número velho;
//   - Maglia não ganha o botão; no celular de 320/360 px o botão e a janela cabem.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const J = x => JSON.stringify(x);
const clone = x => JSON.parse(J(x));

const K21 = 'CAXIAS|2026-12-21', K28 = 'CAXIAS|2026-12-28', K14 = 'CAXIAS|2026-12-14';
const id = (iso, s) => String(Date.parse(iso)) + s;
const A170 = id('2026-12-28T13:09:57-03:00', '0xb82'), A100 = id('2026-12-28T13:19:08-03:00', 'kd1yp');
const OUTRO = id('2026-12-28T14:00:00-03:00', 'outro'), VELHA = id('2026-12-16T10:00:00-03:00', 'velha'), DEHOJE = id('2026-12-28T09:00:00-03:00', 'dhoje');
const ent = (id, insumo, nf, forn, qtd, custoUnit, dataNF, venc) => ({ id, insumo, nf, fornecedor: forn, qtd, custoUnit, dataNF, vencimento: venc, vencimentos: [venc], confirmedBy: 'Renata', confirmedAt: '28/12/2026, 13:09:57' });
const DADOS = () => ({
  entradasAll: {
    [K21]: [ent(A170, 'AIPIM NATURA', 'SEM NOTA', 'RAIZES DA TERRA', 170, 6.6, '2026-12-23', '2026-12-30'),
            ent(A100, 'AIPIM NATURA', 'SEM NOTA', 'RAIZES DA TERRA', 100, 6.6, '2026-12-21', '2026-12-28'),
            ent(OUTRO, 'COENTRO', 'SEM NOTA', 'RAIZES DA TERRA', 5, 3, '2026-12-22', '2026-12-29')],
    [K28]: [ent(DEHOJE, 'ARROZ', '9901', 'ATACADAO', 10, 20, '2026-12-28', '2027-01-10')],
    [K14]: [ent(VELHA, 'FEIJAO', '778', 'ARMAZEM', 30, 8, '2026-12-16', '2026-12-30')],
  },
  estIniAll: { [K21]: { 'AIPIM NATURA': 270, COENTRO: 5 }, [K28]: { ARROZ: 10 }, [K14]: { FEIJAO: 30 } },
});
const FALTA480 = { loja: 'CAXIAS', loja_slug: 'caxias', fornecedor: 'HUMBERTO', numero: '480', nota_digitada: '480', nota_valor: 1782, recebido: 1782, itens: 1, recebido_em: '2026-12-23', situacao: 'falta', lancado: null };
const PESSOAS = { Renata: { nome: 'Renata', cargo: 'gerente', loja: 'CAXIAS', permissoes: {} }, Jandy: { nome: 'Jandy', cargo: 'estoquista', loja: 'CAXIAS', permissoes: {} }, Chefe: { nome: 'Chefe', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } } };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM, args: (process.env.GN_CHROMIUM_ARGS || '').split(' ').filter(Boolean) } : {});
  const erros = [];
  // Nuvem de mentira: uma linha por loja, com `rev`; PATCH condicionado ao rev como o do app.
  const novaNuvem = () => ({ linhas: { CAXIAS: { all_data: DADOS(), rev: 1 } }, audit: [], falta: [FALTA480], foraDoAr: false });
  const abrir = async (nuvem, quando, opts) => {
    opts = opts || {};
    const x = await browser.newContext({ viewport: { width: opts.larg || 390, height: 800 }, timezoneId: 'America/Sao_Paulo', isMobile: !!opts.larg, hasTouch: !!opts.larg });
    await CAMINHOS.fixarRelogio(x, quando);
    await x.route('**/*', r => /^file:|^data:|^blob:/.test(r.request().url()) ? r.continue() : r.abort());
    await x.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: J(b) });
      if (/rpc\/verificar_login/.test(u)) { const b = JSON.parse(q.postData()); return json(b.p_senha === 'certa' && PESSOAS[b.p_nome] ? [PESSOAS[b.p_nome]] : []); }
      if (/rpc\/gn_nf_notas_faltando/.test(u)) {
        const nums = new Set(); Object.values(nuvem.linhas.CAXIAS.all_data.entradasAll).flat().forEach(e => nums.add(String(e.nf).replace(/\D/g, '')));
        return json(nuvem.falta.filter(f => !nums.has(f.numero)));
      }
      if (/rpc\/gn_lojas_leve/.test(u)) return json(Object.keys(nuvem.linhas).map(l => Object.assign({ loja: l }, nuvem.linhas[l])));
      if (/\/gn_chk_auditoria/.test(u) && q.method() === 'POST') { nuvem.audit.push(JSON.parse(q.postData())); return json([], 201); }
      const m = /\/gn_lojas\?/.test(u);
      if (m && nuvem.foraDoAr) return r.abort();
      if (m && q.method() === 'GET') {
        const l = (/loja=eq\.([^&]+)/.exec(u) || [])[1];
        return json(Object.keys(nuvem.linhas).filter(k => !l || k === l).map(k => Object.assign({ loja: k }, clone(nuvem.linhas[k]))));
      }
      if (m && q.method() === 'PATCH') {
        const l = /loja=eq\.([^&]+)/.exec(u)[1], rev = (/rev=eq\.(\d+)/.exec(u) || [])[1], lin = nuvem.linhas[l];
        if (!lin || (rev && Number(rev) !== lin.rev)) return json([]);
        lin.all_data = JSON.parse(q.postData()).all_data; lin.rev++;
        return json([{ rev: lin.rev }]);
      }
      return json([]);
    });
    await x.addInitScript(([cargo, nome, loja, menu]) => { try {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome, cargo, loja, permissoes: { lojas: true }, ts: Date.now() }));
      if (menu) { localStorage.setItem('gn_lj_menu', 'novo'); localStorage.setItem('gn_lj_folha', 'novo'); }
    } catch (e) {} }, [opts.cargo || 'gerente', opts.nome || 'Renata', opts.loja || 'CAXIAS', !!opts.menu]);
    const p = await x.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e.message)));
    p.__dlg = []; p.__resp = [];
    p.on('dialog', d => { p.__dlg.push(d.message()); const s = p.__resp.length ? p.__resp.shift() : true; s ? d.accept() : d.dismiss(); });
    await p.goto('file://' + CAMINHOS.pub('gn-lojas.html'));
    await CAMINHOS.esperarApp(p, ['entradasAll', '_nfFaltando', 'sbPushedVersion'], ['goTab', 'sbPull']);
    await p.evaluate(async ([l]) => {
      // A abertura agenda um envio próprio; enquanto ele não confirma, a puxada pula a loja (de propósito).
      for (let t = 0; t < 60 && (sbTemPendente() || !Object.keys(entradasAll).some(k => k.startsWith(l + '|'))); t++) { if (!sbTemPendente()) await sbPull(false); await new Promise(ok => setTimeout(ok, 150)); }
      loja = l; semana = getMonday(new Date());
      _entregasVencidasAtivas = []; _barrisSemPendente = false; _emprestVencidosAtivos = [];
      _atualizarTravaEntregas = async () => {};
      document.querySelectorAll('body > div').forEach(d => { if (/trava|bloqueio|overlay/i.test(d.id || '')) d.remove(); });
      // A cobrança dos Vendidos abre sozinha alguns segundos depois e não é o assunto daqui.
      const st = document.createElement('style'); st.textContent = '#gn-vend-overlay{display:none!important}'; document.head.appendChild(st);
      await _carregarNfFaltando(true); await _atualizarTravaNotaFiscal();
      goTab('entradas');
    }, [opts.loja || 'CAXIAS']);
    return p;
  };
  // Rola até o meio da tela: a faixa fixa do pé (histórico de venda) pode cobrir o que fica embaixo.
  const tocar = async (p, sel) => { await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.click(sel); };
  const estado = p => p.evaluate(() => JSON.parse(JSON.stringify({ e: entradasAll, est: estIniAll })));
  const senha = async (p, nome, s) => { await p.fill('#masterLockNome', nome); await p.fill('#masterLockSenha', s); await p.click('#masterLockModal button:has-text("Confirmar")'); };
  const visivel = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }, sel);
  const semNumero = est => { const c = clone(est); Object.values(c.e).flat().forEach(e => { delete e.nf; delete e.nfHist; }); return J(c); };
  const pega = (est, i) => Object.entries(est.e).flatMap(([k, l]) => l.map(e => ({ k, e }))).find(x => x.e.id === i);
  const naNuvem = (n, i) => Object.values(n.linhas.CAXIAS.all_data.entradasAll).flat().find(e => e.id === i);

  // ── 1) O caso de Caxias, com a trava já valendo (31/12) ──
  let nuvem = novaNuvem();
  let p = await abrir(nuvem, '2026-12-31T10:00:00-03:00');
  let antes = await estado(p);
  let t = await p.evaluate(() => ({ trava: _notaFiscalPendenciasAtivas.map(x => x.numero), aviso: !!document.querySelector('.nf-faltando-linha[data-numero="480"]'),
    btns: [...document.querySelectorAll('#entForaSemana .nf-num-btn')].map(b => b.textContent.trim()) }));
  check('antes: a NF 480 trava e aparece no aviso', J(t.trava) === '["480"]' && t.aviso, t);
  check('nota "SEM NOTA" lançada nesta semana com data de outra ganha "Colocar o número da nota"', J(t.btns) === '["✏️ Colocar o número da nota"]', t.btns);
  await tocar(p, '#entForaSemana .nf-num-btn');
  t = await p.evaluate(() => ({ itens: document.querySelectorAll('#modalNfNumero .nfn-item').length, marcados: document.querySelectorAll('#modalNfNumero .nfn-item:checked').length, n: document.getElementById('nfnNumero').value }));
  check('três lançamentos no grupo: a janela lista os três e nenhum vem marcado; campo vazio', t.itens === 3 && t.marcados === 0 && t.n === '', t);
  const erro = () => p.evaluate(() => document.getElementById('nfnErro').textContent);
  await p.fill('#nfnNumero', '480'); await p.click('#nfnSalvar');
  check('sem marcar item não salva', /Marque pelo menos um item/.test(await erro()), await erro());
  await p.check(`.nfn-item[value="${A170}"]`); await p.check(`.nfn-item[value="${A100}"]`);
  const total = await p.evaluate(() => document.getElementById('nfnTotal').textContent.replace(/\u00a0/g, ' '));
  check('soma do que foi marcado: R$ 1.782,00', /2 itens · R\$ 1\.782,00/.test(total), total);
  for (const [v, re, n] of [['', /Digite o número/, 'número vazio'], ['SEM NOTA', /impresso na nota/, '"SEM NOTA"'], ['33261212345678000199550010000004801000004805', /comprido demais/, 'chave de acesso (44 números)']]) {
    await p.fill('#nfnNumero', v); await p.click('#nfnSalvar');
    check(n + ' não salva e não pede senha', re.test(await erro()) && !(await visivel(p, '#masterLockModal')), await erro());
  }
  await p.fill('#nfnNumero', '480'); await p.click('#nfnSalvar');
  check('número válido pede nome e senha, e diz que vale a de gerente ou sub', await visivel(p, '#masterLockModal') && /Número novo: 480\. .*gerente ou sub-gerente/.test(await p.evaluate(() => document.getElementById('masterLockTexto').textContent)));
  check('até aqui nada mudou', J(await estado(p)) === J(antes));
  await senha(p, 'Renata', 'errada'); await p.waitForTimeout(200);
  check('senha errada não muda nada', J(await estado(p)) === J(antes) && await visivel(p, '#masterLockModal'));
  await senha(p, 'Jandy', 'certa'); await p.waitForTimeout(200);
  check('estoquista não autoriza', J(await estado(p)) === J(antes) && /sem permissão/.test(await p.evaluate(() => document.getElementById('masterLockErro').textContent)));
  await senha(p, 'Renata', 'certa');
  await p.waitForFunction(() => !document.getElementById('modalNfNumero'));
  t = await p.evaluate(() => ({ trava: _notaFiscalPendenciasAtivas.length, aviso: !!document.querySelector('.nf-faltando-linha[data-numero="480"]') }));
  await p.waitForFunction(() => _notaFiscalPendenciasAtivas.length === 0, null, { timeout: 5000 }).catch(() => {});
  t.trava = await p.evaluate(() => _notaFiscalPendenciasAtivas.length);
  check('com a senha da gerente: o aviso e a trava da 480 somem', t.trava === 0 && !t.aviso, t);
  let dep = await estado(p);
  check('os dois lançamentos marcados viraram 480', pega(dep, A170).e.nf === '480' && pega(dep, A100).e.nf === '480');
  check('o que não foi marcado continua SEM NOTA', pega(dep, OUTRO).e.nf === 'SEM NOTA');
  check('fora o número, tudo igual (quantidade, custo, datas, vencimento, semana, estoque)', semNumero(dep) === semNumero(antes));
  const h = pega(dep, A170).e.nfHist;
  check('fica no lançamento quem mudou, de qual e pra qual', h.length === 1 && h[0].de === 'SEM NOTA' && h[0].para === '480' && h[0].por === 'Renata' && /^2026-12-31/.test(h[0].em), h);
  check('a tela mostra a correção', /Número corrigido: SEM NOTA → 480 · Renata, 31\/12/.test(await p.evaluate(() => document.getElementById('entForaSemana').textContent)));
  await p.waitForFunction(() => sbEditVersion === sbPushedVersion, null, { timeout: 8000 });
  check('a correção chegou na nuvem, e só o número', naNuvem(nuvem, A170).nf === '480' && naNuvem(nuvem, A100).nf === '480' && naNuvem(nuvem, OUTRO).nf === 'SEM NOTA' &&
    semNumero({ e: nuvem.linhas.CAXIAS.all_data.entradasAll }) === semNumero({ e: DADOS().entradasAll }) && J(nuvem.linhas.CAXIAS.all_data.estIniAll) === J(DADOS().estIniAll), nuvem.linhas.CAXIAS.all_data);
  const au = nuvem.audit.filter(a => a.acao === 'CORRIGIR_NUMERO_NF');
  check('auditoria: quem, de qual, pra qual e quais itens', au.length === 1 && au[0].usuario === 'Renata' && au[0].loja === 'CAXIAS' && au[0].detalhes.para === '480' && au[0].detalhes.valor === 1782 &&
    J(au[0].detalhes.itens.map(i => i.de + ':' + i.qtd + ':' + i.semana)) === J(['SEM NOTA:170:2026-12-21', 'SEM NOTA:100:2026-12-21']), au);

  // ── 2) Número que já existe ──
  p.__dlg = [];
  await p.evaluate(i => gnNfNumero.abrir(i), OUTRO);
  check('um lançamento só: já vem marcado', await p.evaluate(() => document.querySelectorAll('.nfn-item:checked').length) === 1);
  p.__resp = [false]; await p.fill('#nfnNumero', '0480'); await p.click('#nfnSalvar'); await p.waitForTimeout(100);
  check('número já lançado (mesmo com zero na frente): pergunta e mostra onde está; cancelar volta sem senha', p.__dlg.length === 1 && /já está lançada nesta loja/.test(p.__dlg[0]) && /1\.122,00[\s\S]*660,00/.test(p.__dlg[0]) &&
    !(await visivel(p, '#masterLockModal')) && await visivel(p, '#modalNfNumero'), p.__dlg);
  p.__resp = [true]; await p.fill('#nfnNumero', '480'); await p.click('#nfnSalvar'); await senha(p, 'Renata', 'certa');
  await p.waitForFunction(() => !document.getElementById('modalNfNumero'));
  check('confirmou que é da mesma nota: aceita com a senha da gestão', pega(await estado(p), OUTRO).e.nf === '480');
  // Mesmo item, mesma quantidade já na nota: é repetida, só o mestre.
  const REP = id('2026-12-30T10:00:00-03:00', 'repet');
  await p.evaluate(([k, e]) => { entradasAll[k].push(e); render(); }, [K21, ent(REP, 'AIPIM NATURA', 'S/N', 'RAIZES DA TERRA', 170, 6.6, '2026-12-23', '2026-12-30')]);
  p.__dlg = []; await p.evaluate(i => gnNfNumero.abrir(i), REP);
  await p.fill('#nfnNumero', '480'); await p.click('#nfnSalvar'); await senha(p, 'Renata', 'certa'); await p.waitForTimeout(200);
  check('item repetido na nota: avisa que entrou duas vezes e a senha da gerente não basta', /entrou duas vezes/.test(p.__dlg[0] || '') && pega(await estado(p), REP).e.nf === 'S/N', p.__dlg);
  await senha(p, 'Chefe', 'certa'); await p.waitForFunction(() => !document.getElementById('modalNfNumero'));
  check('…com a senha do mestre, aceita', pega(await estado(p), REP).e.nf === '480');

  // ── 3) Nota normal: da semana aberta e de semana antiga ──
  await p.evaluate(() => render());
  t = await p.evaluate(() => { const g = [...document.querySelectorAll('.nf-num-btn')].find(b => b.closest('div').textContent.includes('NF 9901')); return g && g.textContent.trim(); });
  check('nota da semana aberta com número: botão "Corrigir número"', t === '✏️ Corrigir número', t);
  await p.evaluate(i => gnNfNumero.abrir(i), DEHOJE);
  await p.click('#nfnSalvar');
  check('mesmo número: não salva', /já está com esse número/.test(await erro()), await erro());
  await p.click('#nfnCancelar');
  check('Cancelar fecha sem mudar', !(await visivel(p, '#modalNfNumero')) && pega(await estado(p), DEHOJE).e.nf === '9901');
  await p.evaluate(() => { semana = addDays(getMonday(new Date()), -14); render(); });
  check('voltando a semana, a nota antiga também tem o botão', await p.evaluate(() => /NF 778/.test(document.getElementById('content').textContent) && document.querySelectorAll('.nf-num-btn').length === 1));
  await tocar(p, '.nf-num-btn'); await p.fill('#nfnNumero', '779'); await p.click('#nfnSalvar'); await senha(p, 'Renata', 'certa');
  await p.waitForFunction(() => !document.getElementById('modalNfNumero'));
  dep = await estado(p);
  check('nota de semana antiga corrigida na semana dela', pega(dep, VELHA).e.nf === '779' && pega(dep, VELHA).k === K14);
  await p.context().close();

  // ── 4) Dois aparelhos ──
  nuvem = novaNuvem();
  const a = await abrir(nuvem, '2026-12-28T17:00:00-03:00'), b = await abrir(nuvem, '2026-12-28T17:00:00-03:00');
  await a.evaluate(i => gnNfNumero.abrir(i), A170 + ',' + A100);
  await a.check(`.nfn-item[value="${A170}"]`); await a.check(`.nfn-item[value="${A100}"]`);
  await a.fill('#nfnNumero', '480'); await a.click('#nfnSalvar'); await senha(a, 'Renata', 'certa');
  await a.waitForFunction(() => !document.getElementById('modalNfNumero')); await a.waitForFunction(() => sbEditVersion === sbPushedVersion, null, { timeout: 8000 });
  check('aparelho A corrigiu e a nuvem tem 480', naNuvem(nuvem, A170).nf === '480');
  // B ainda tem SEM NOTA na memória e lança outra coisa antes de puxar.
  const velhoB = pega(await estado(b), A170).e.nf;
  await b.evaluate(async () => { addEntrada('SAL', '2026-12-28', '5050', 'ATACADAO', 3, 2, '', '', ['2027-01-05'], 1); if (sbSyncTimer) { clearTimeout(sbSyncTimer); sbSyncTimer = null; } await sbPush(); });
  check('aparelho B, desatualizado, envia a nota dele e NÃO devolve o "SEM NOTA"', velhoB === 'SEM NOTA' && naNuvem(nuvem, A170).nf === '480' && naNuvem(nuvem, A100).nf === '480' && naNuvem(nuvem, A170).nfHist.length === 1 &&
    Object.values(nuvem.linhas.CAXIAS.all_data.entradasAll).flat().some(e => e.nf === '5050'), { velhoB, n: naNuvem(nuvem, A170) });
  await b.evaluate(() => sbPull(false));
  check('…e na puxada seguinte B passa a mostrar 480', pega(await estado(b), A170).e.nf === '480');
  // A mais nova vence nos dois sentidos.
  const m = await b.evaluate(() => { const e = (nf, em) => ({ id: 'x', nf, qtd: 1, nfHist: em ? [{ de: '?', para: nf, por: 'z', em }] : undefined });
    const f = (l, c) => _mergeEntradasPorId({ k: [l] }, { k: [c] }, new Set()).k[0].nf;
    return [f(e('NOVA', '2026-12-29T10:00:00Z'), e('VELHA', '2026-12-28T10:00:00Z')), f(e('VELHA', '2026-12-28T10:00:00Z'), e('NOVA', '2026-12-29T10:00:00Z')), f(e('LOCAL'), e('NUVEM')), _mergeEntradasPorId({ k: [] }, { k: [e('N', '2026-12-29T10:00:00Z')] }, new Set(['x'])).k.length]; });
  check('junção: a correção mais nova vence; sem correção vale o aparelho, como antes; apagada não volta', J(m) === J(['NOVA', 'NOVA', 'LOCAL', 0]), m);
  // Mudou em outro aparelho enquanto a senha era digitada.
  await b.evaluate(i => gnNfNumero.abrir(i), A170); await b.fill('#nfnNumero', '481'); await b.click('#nfnSalvar');
  await b.evaluate(([k, i]) => { entradasAll[k].find(e => e.id === i).nf = '777'; }, [K21, A170]);
  await senha(b, 'Renata', 'certa'); await b.waitForFunction(() => !document.getElementById('modalNfNumero'));
  check('mudou em outro aparelho no meio: não grava por cima', pega(await estado(b), A170).e.nf === '777' && /mudou em outro aparelho/.test(await b.evaluate(() => document.getElementById('toast').textContent)));
  await b.context().close();

  // ── 5) Sem internet: guarda e sobe depois ──
  nuvem.foraDoAr = true;
  await a.evaluate(i => gnNfNumero.abrir(i), OUTRO); await a.fill('#nfnNumero', '612'); await a.click('#nfnSalvar'); await senha(a, 'Renata', 'certa');
  await a.waitForFunction(() => !document.getElementById('modalNfNumero')); await a.waitForTimeout(500);
  check('sem internet: fica no aparelho e a nuvem não muda', pega(await estado(a), OUTRO).e.nf === '612' && naNuvem(nuvem, OUTRO).nf === 'SEM NOTA' && /612/.test(await a.evaluate(() => localStorage.getItem(SAVE_KEY))));
  nuvem.foraDoAr = false; await a.evaluate(() => sbPush());
  check('voltou a internet: sobe', naNuvem(nuvem, OUTRO).nf === '612');
  await a.context().close();

  // ── 6) Maglia sem botão; celular estreito com o menu de baixo ──
  nuvem = novaNuvem(); nuvem.linhas.MAGLIA = { all_data: { entradasAll: { 'MAGLIA|2026-12-28': [ent(id('2026-12-28T09:00:00-03:00', 'mg'), 'ARROZ', 'SEM NOTA', 'X', 1, 1, '2026-12-28', '2026-12-30')] }, estIniAll: {} }, rev: 1 };
  p = await abrir(nuvem, '2026-12-28T17:00:00-03:00', { loja: 'MAGLIA' });
  t = await p.evaluate(() => ({ nota: /NF SEM NOTA/.test(document.getElementById('content').textContent), b: document.querySelectorAll('.nf-num-btn').length }));
  check('Maglia: a nota aparece, sem o botão', t.nota && t.b === 0, t);
  await p.context().close();
  for (const larg of [320, 360]) {
    p = await abrir(novaNuvem(), '2026-12-28T17:00:00-03:00', { larg, menu: true });
    await tocar(p, '#entForaSemana .nf-num-btn');
    t = await p.evaluate(() => { const c = document.querySelector('#modalNfNumero > div').getBoundingClientRect(), s = document.getElementById('nfnSalvar').getBoundingClientRect(), b = document.querySelector('#entForaSemana .nf-num-btn').getBoundingClientRect();
      return { menu: document.body.classList.contains('ljm-on'), esq: c.left, dir: c.right, w: innerWidth, topo: c.top, baixo: c.bottom, h: innerHeight, alt: s.height, bt: b.height, rola: document.documentElement.scrollWidth }; });
    check(larg + ' px: botão tocável, janela inteira na tela, sem rolagem para o lado', t.menu && t.esq >= 0 && t.dir <= larg && t.topo >= 0 && t.baixo <= t.h && t.alt >= 40 && t.bt >= 36 && t.rola <= larg, t);
    if (larg === 360) { await p.goBack().catch(() => {}); await p.waitForTimeout(400); check('o voltar do celular fecha a janela sem mudar nada', !(await visivel(p, '#modalNfNumero')) && pega(await estado(p), A170).e.nf === 'SEM NOTA'); }
    await p.context().close();
  }
  check('nenhum erro de página', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); console.log(`\n${ok} ok, ${falhou + 1} falhou`); process.exit(1); });
