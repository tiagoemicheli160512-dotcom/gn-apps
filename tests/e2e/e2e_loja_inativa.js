// Inativar loja (03/12/2026). Duas unidades encerraram a operação. Regras do pedido:
//   1. inativar/reativar só com a senha mestra;
//   2/5. nada é apagado — o histórico continua consultável;
//   3. a loja inativa não aparece como pendente / com falta / em atraso;
//   4. continua cadastrada, marcada como INATIVA;
//   6. reativar devolve as cobranças e libera os lançamentos.
// O banco é simulado: gn_lojas_status começa com Pedreira inativa, e a RPC
// gn_loja_status_definir confere "Tiago"/"certa" como o mestre (o banco real confere de verdade).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const STATUS = { pedreira: { loja_slug: 'pedreira', ativa: false, desde: '2026-12-01', motivo: 'Encerrou a operação em 30/11', alterado_por: 'Tiago', alterado_em: '2026-12-01T12:00:00Z' } };
const RPCS = [];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-03T10:00:00');
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), u = decodeURIComponent(q.url());
    const j = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/gn_loja_status_definir/.test(u)) {
      const b = JSON.parse(q.postData() || '{}'); RPCS.push(b);
      if (!(b.p_nome === 'Tiago' && b.p_senha === 'certa')) return j({ message: 'Nome ou senha inválidos, ou sem permissão (só mestre).' }, 400);
      const atual = STATUS[b.p_loja];
      if ((atual ? atual.ativa : true) === b.p_ativa) return j({ message: 'Sem mudança.' }, 400);
      STATUS[b.p_loja] = { loja_slug: b.p_loja, ativa: b.p_ativa, desde: '2026-12-03', motivo: b.p_motivo, alterado_por: 'Tiago', alterado_em: '2026-12-03T13:00:00Z' };
      return j(STATUS[b.p_loja]);
    }
    if (/gn_lojas_status/.test(u)) return j(Object.values(STATUS));
    if (q.method() !== 'GET') return j({}, 403);
    return j([]);
  });
  const erros = [];
  const nova = async () => { const p = await ctx.newPage(); p.on('pageerror', e => erros.push(String(e.message))); p.on('dialog', d => d.accept()); return p; };

  // ── Painel, como mestre ──
  const page = await nova();
  await page.goto('file://' + HOME);
  await CAMINHOS.esperarApp(page, ['LOJAS_TODAS', 'LOJAS_LISTA'], ['showHome', 'renderLojaPickerGrid']);
  await page.waitForFunction(() => window.gnLojaInativa && window.gnLojaInativa('PEDREIRA'), null, { timeout: 10000 });
  const base = await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago Silva', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    masterLoja = null; showHome(session);
    return {
      inativa: window.gnLojaInativa('PEDREIRA'), porSlug: window.gnLojaInativa('pedreira'), outra: window.gnLojaInativa('BANGU'),
      texto: window.gnLojaInativaTexto('PEDREIRA'), operando: window.gnLojasOperando().length, cadastro: GN_LOJAS.length,
      todas: LOJAS_TODAS.slice(), lista: LOJAS_LISTA.slice(), ranking: _vckLojasRanking(),
      consolidado: _lojasFatConsolidado(LOJAS_TODAS), rede: _dreRedeLojas(),
      cache: JSON.parse(localStorage.getItem('gn_lojas_status_v1') || '[]').length,
    };
  });
  check('Pedreira lida do banco como inativa (por chave e por slug)', base.inativa && base.porSlug && !base.outra, base);
  check('a etiqueta diz INATIVA e desde quando', base.texto === 'INATIVA desde 01/12/2026', base.texto);
  check('continua cadastrada (GN_LOJAS com as 12), mas fora das que operam', base.cadastro === 12 && base.operando === 11, base);
  check('sai das listas do Painel (LOJAS_TODAS / LOJAS_LISTA)', !base.todas.includes('PEDREIRA') && !base.lista.includes('PEDREIRA') && base.todas.includes('BANGU'), base.todas);
  check('sai do ranking, do consolidado e da rede da DRE', !base.ranking.includes('Pedreira') && !base.consolidado.includes('PEDREIRA') && !base.rede.includes('PEDREIRA'), base);
  check('o status fica guardado no aparelho (abre certo mesmo sem rede)', base.cache === 1);

  const cobr = await page.evaluate(() => {
    // Caixa fechado sem venda no Check-list, nas duas lojas: só a Bangu (ativa) é cobrada.
    const venda = _vendaFaltaCalcular([{ loja: 'PEDREIRA', data: '2026-12-02', total_sistema: 9000 }, { loja: 'BANGU', data: '2026-12-02', total_sistema: 9000 }], []);
    const txt = JSON.stringify(venda);
    return { vendaPedreira: /PEDREIRA|Pedreira/.test(txt), vendaBangu: /BANGU|Bangu/.test(txt),
      acomp: window.gnAcomp && window.gnAcomp.lojasRede().map(l => l.slug), estoque: window.gnEstoque && window.gnEstoque.lojas().map(l => l.lojaSlug) };
  });
  check('"venda faltando" não cobra a Pedreira (e segue cobrando as outras)', !cobr.vendaPedreira && cobr.vendaBangu, cobr);
  check('Acompanhamento não acompanha a Pedreira', Array.isArray(cobr.acomp) && cobr.acomp.length === 10 && !cobr.acomp.includes('pedreira') && cobr.acomp.includes('bangu'), cobr.acomp);
  check('Estoque não cobra contagem/fechamento da Pedreira', Array.isArray(cobr.estoque) && cobr.estoque.length === 10 && !cobr.estoque.includes('pedreira'), cobr.estoque);

  // Seletor de loja: inativas à parte, com o selo; e o botão de gestão (só mestre).
  const pick = await page.evaluate(() => {
    openLojaPicker();
    const g = document.getElementById('picker-grid');
    const normais = [...g.querySelectorAll('.pick-btn:not(.pick-inativa):not(.pick-status-btn)')].map(b => b.innerText.trim());
    const inat = [...g.querySelectorAll('.pick-inativa')].map(b => b.innerText.replace(/\s+/g, ' ').trim());
    return { normais, inat, tit: (g.querySelector('.pick-inativas-tit') || {}).innerText || '', gestao: !!g.querySelector('.pick-status-btn') };
  });
  check('no seletor, Pedreira fica no grupo "Inativas · só histórico" com o selo', /Inativas/i.test(pick.tit) && pick.inat.length === 1 && /Pedreira INATIVA/.test(pick.inat[0]), pick);
  check('e não está entre as lojas normais', !pick.normais.some(t => /Pedreira/.test(t)), pick.normais);
  check('mestre vê "Ativar / inativar loja"', pick.gestao);
  const pickSup = await page.evaluate(() => { const s = session; session = { ...s, cargo: 'supervisor', permissoes: {} }; renderLojaPickerGrid(); const r = !!document.querySelector('#picker-grid .pick-status-btn'); session = s; renderLojaPickerGrid(); return r; });
  check('supervisor não vê o botão de inativar', !pickSup);

  // Abrir a loja inativa: histórico, sem cobrança.
  await page.click('#picker-grid .pick-inativa');
  await page.waitForTimeout(300);
  const aberta = await page.evaluate(() => ({
    ml: masterLoja, aviso: (document.getElementById('loja-inativa-card').innerText || '').replace(/\s+/g, ' '),
    chip: document.getElementById('hero-loja-chip').innerText, sub: document.getElementById('hero-sub').innerText,
    praHoje: document.getElementById('pra-hoje-card').innerHTML.trim(), modulos: document.querySelectorAll('#mod-list > *').length,
  }));
  check('dá pra abrir a Pedreira (consulta do histórico)', aberta.ml === 'PEDREIRA', aberta.ml);
  check('aviso: INATIVA desde 01/12/2026, sem cobranças, histórico preservado, motivo', /Pedreira — INATIVA desde 01\/12\/2026/.test(aberta.aviso) && /Sem cobranças/.test(aberta.aviso) && /histórico está preservado/.test(aberta.aviso) && /Encerrou a operação/.test(aberta.aviso), aberta.aviso);
  check('o selo do topo diz LOJA INATIVA (não "LOJA ATIVA")', /LOJA INATIVA/.test(aberta.chip) && !/LOJA ATIVA/.test(aberta.chip), aberta.chip);
  check('nenhum card de cobrança ("pra hoje") na loja inativa', aberta.praHoje === '', aberta.praHoje.slice(0, 100));
  check('os módulos continuam lá pra consultar', aberta.modulos > 0, aberta.modulos);
  const voltaAtiva = await page.evaluate(() => { selecionarLojaMestre('BANGU'); return { aviso: document.getElementById('loja-inativa-card').innerHTML.trim(), chip: document.getElementById('hero-loja-chip').innerText }; });
  check('numa loja ativa o aviso some e o selo volta a LOJA ATIVA', voltaAtiva.aviso === '' && /LOJA ATIVA/.test(voltaAtiva.chip), voltaAtiva);
  await page.evaluate(() => selecionarLojaMestre(null));

  // ── Tela de gestão: inativar com senha ──
  await page.evaluate(() => abrirStatusLojas());
  await page.waitForSelector('#status-lojas-overlay.open .st-loja');
  const lista = await page.evaluate(() => [...document.querySelectorAll('.st-loja')].map(e => e.innerText.replace(/\s+/g, ' ')));
  check('a tela lista as 11 lojas (Maglia fora — regra do projeto)', lista.length === 11 && !lista.some(t => /Maglia/.test(t)), lista.length);
  check('Pedreira aparece INATIVA com motivo e quem fez; Bangu ATIVA', lista.some(t => /Pedreira INATIVA desde 01\/12\/2026.*Motivo: Encerrou.*por Tiago/.test(t)) && lista.some(t => /^Bangu ATIVA/.test(t)), lista.slice(0, 7));

  await page.click('[data-st-abrir="bangu"]');
  await page.click('[data-st-confirmar="bangu"]');
  let err = await page.evaluate(() => document.querySelector('[data-st-form="bangu"] .st-erro').innerText);
  check('inativar sem motivo não envia', /motivo/i.test(err) && RPCS.length === 0, { err, n: RPCS.length });
  await page.fill('[data-st-form="bangu"] .st-motivo', 'Encerrou a operação');
  await page.click('[data-st-confirmar="bangu"]');
  err = await page.evaluate(() => document.querySelector('[data-st-form="bangu"] .st-erro').innerText);
  check('sem nome/senha não envia', /senha/i.test(err) && RPCS.length === 0, { err, n: RPCS.length });
  await page.fill('[data-st-form="bangu"] .st-nome', 'Tiago');
  await page.fill('[data-st-form="bangu"] .st-senha', 'errada');
  await page.click('[data-st-confirmar="bangu"]');
  await page.waitForFunction(() => /Não mudou/.test(document.querySelector('[data-st-form="bangu"] .st-erro').innerText));
  err = await page.evaluate(() => document.querySelector('[data-st-form="bangu"] .st-erro').innerText);
  const aindaAtiva = await page.evaluate(() => !window.gnLojaInativa('BANGU') && LOJAS_TODAS.includes('BANGU'));
  check('senha errada: o banco recusa, a tela diz o motivo e nada muda', /senha inválidos/.test(err) && aindaAtiva && RPCS.length === 1, err);
  await page.fill('[data-st-form="bangu"] .st-senha', 'certa');
  await page.click('[data-st-confirmar="bangu"]');
  await page.waitForFunction(() => window.gnLojaInativa('BANGU'), null, { timeout: 8000 });
  await page.waitForTimeout(200);
  const pos = await page.evaluate(() => ({
    rpc: null, todas: LOJAS_TODAS.includes('BANGU'), lista: LOJAS_LISTA.includes('BANGU'),
    linha: document.querySelector('[data-st-loja="bangu"]').innerText.replace(/\s+/g, ' '),
  }));
  const ult = RPCS[RPCS.length - 1];
  check('com a senha certa vai pro banco: bangu, ativa=false, motivo', ult.p_loja === 'bangu' && ult.p_ativa === false && ult.p_motivo === 'Encerrou a operação' && ult.p_nome === 'Tiago', ult);
  check('Bangu passa a INATIVA na tela, sem recarregar', /Bangu INATIVA desde 03\/12\/2026/.test(pos.linha), pos.linha);
  check('e sai das listas de cobrança do Painel na hora', !pos.todas && !pos.lista, pos);

  // ── Reativar (também com senha) ──
  await page.click('[data-st-abrir="pedreira"]');
  const semMotivo = await page.evaluate(() => !document.querySelector('[data-st-form="pedreira"] .st-motivo'));
  check('reativar não pede motivo', semMotivo);
  await page.fill('[data-st-form="pedreira"] .st-nome', 'Tiago');
  await page.fill('[data-st-form="pedreira"] .st-senha', 'certa');
  await page.click('[data-st-confirmar="pedreira"]');
  await page.waitForFunction(() => !window.gnLojaInativa('PEDREIRA'), null, { timeout: 8000 });
  await page.waitForTimeout(200);
  const reat = await page.evaluate(() => ({ todas: LOJAS_TODAS.includes('PEDREIRA'), ranking: _vckLojasRanking().includes('Pedreira'), linha: document.querySelector('[data-st-loja="pedreira"]').innerText.replace(/\s+/g, ' ') }));
  const ult2 = RPCS[RPCS.length - 1];
  check('reativar manda ativa=true pra pedreira', ult2.p_loja === 'pedreira' && ult2.p_ativa === true, ult2);
  check('Pedreira volta: ATIVA na tela, nas listas e no ranking', /Pedreira ATIVA/.test(reat.linha) && reat.todas && reat.ranking, reat);

  // Celular estreito: a tela de gestão não vaza pro lado.
  for (const w of [360, 320]) {
    await page.setViewportSize({ width: w, height: 760 });
    await page.click('[data-st-abrir="caxias"]').catch(() => {});
    await page.waitForTimeout(100);
    const larg = await page.evaluate(() => document.documentElement.scrollWidth);
    check(`a ${w}px a tela de inativar não passa da largura`, larg <= w, larg);
    await page.evaluate(() => _stLojasAbrir(null));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => fecharStatusLojas());

  // ── Quem é da loja inativa não lança (Bangu agora está inativa) ──
  const sessLoja = { id: 9, nome: 'Gerente Bangu', cargo: 'gerente', loja: 'BANGU', permissoes: { checklist: true }, ts: Date.now() };
  await page.evaluate(s => { localStorage.setItem('gn_session_v1', JSON.stringify(s)); }, sessLoja);
  const chk = await nova();
  await CAMINHOS.levarArmazenamento(page, chk, /gn-checklist\.html/);   // sessão gravada no Painel (file:// pode abrir vazio)
  await chk.goto('file://' + CHK);
  await chk.waitForSelector('#gn-loja-inativa-bloqueio', { timeout: 15000 }).catch(() => {});
  const bloq = await chk.evaluate(() => { const d = document.getElementById('gn-loja-inativa-bloqueio'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; });
  check('usuário da loja inativa abre o Check-list e vê o bloqueio (lançamentos suspensos)', /Bangu/.test(bloq) && /INATIVA desde 03\/12\/2026/.test(bloq) && /suspensos/.test(bloq) && /histórico foi mantido/.test(bloq), bloq);
  const cobre = await chk.evaluate(() => { const d = document.getElementById('gn-loja-inativa-bloqueio'); const r = d.getBoundingClientRect(); return r.width >= innerWidth - 1 && r.height >= innerHeight - 1 && getComputedStyle(d).position === 'fixed'; });
  check('o bloqueio cobre a tela inteira', cobre);
  // Lido na própria página, logo depois do clique: o Painel que abre em seguida pode ver uma
  // partição de armazenamento velha (file://; ver gravarAoSair no tests/_env).
  await CAMINHOS.gravarAoSair(chk, ['gn_session_v1']);
  await chk.click('#gn-loja-inativa-sair');
  await chk.waitForTimeout(400);
  const aoSair = await CAMINHOS.lerGravadoAoSair(chk);
  const saiu = aoSair ? aoSair.gn_session_v1 : 'sem retrato';
  check('"Sair" encerra a sessão', saiu === null, saiu);
  await chk.close();

  // Loja ativa: nada de bloqueio.
  await page.evaluate(s => { localStorage.setItem('gn_session_v1', JSON.stringify({ ...s, loja: 'CAXIAS', nome: 'Gerente Caxias' })); }, sessLoja);
  const chk2 = await nova();
  await CAMINHOS.levarArmazenamento(page, chk2, /gn-checklist\.html/);   // sessão gravada no Painel (file:// pode abrir vazio)
  await chk2.goto('file://' + CHK);
  await chk2.waitForTimeout(1500);
  check('usuário de loja ativa entra normal (sem bloqueio)', !(await chk2.$('#gn-loja-inativa-bloqueio')));
  await chk2.close();

  // Mestre com loja GERAL nunca é bloqueado, nem com loja inativa aberta.
  await page.evaluate(() => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Tiago Silva', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true }, ts: Date.now() })); window.gnBloqueioLojaInativa(); });
  check('mestre não é bloqueado', !(await page.$('#gn-loja-inativa-bloqueio')));

  // Reativar a loja do usuário tira o bloqueio (outro aparelho reativou → evento).
  STATUS.bangu.ativa = true;
  await page.evaluate(s => { localStorage.setItem('gn_session_v1', JSON.stringify(s)); }, sessLoja);
  const chk3 = await nova();
  await CAMINHOS.levarArmazenamento(page, chk3, /gn-checklist\.html/);   // sessão gravada no Painel (file:// pode abrir vazio)
  await chk3.goto('file://' + CHK);
  await chk3.waitForTimeout(1500);
  check('reativada no banco: o usuário da loja volta a lançar', !(await chk3.$('#gn-loja-inativa-bloqueio')));
  await chk3.close();

  check('nenhum erro de JS', erros.length === 0, erros.slice(0, 3));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
