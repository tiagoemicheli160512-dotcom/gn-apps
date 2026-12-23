// Check-list — A PENDÊNCIA DA VÉSPERA SEMPRE VEM PRO DIA NOVO, e conserto não é louça.
// Nova América, 01/11/2026: à 00h13 lançaram louça quebrada no dia novo; a herança só rodava
// com a lista de hoje vazia, e 10 consertos em aberto sumiram sem baixa nem exclusão. Em
// 23/12/2026 o aviso do topo dizia "34 itens pendentes de manutenção" com a aba Manutenção
// vazia: os 34 eram utensílios. Cobra (abrindo o app de verdade, initAppWithLoja):
//  - hoje já começado e sem herança → vem o que estava aberto, somado ao que já foi lançado;
//  - abrir de novo não duplica; dia que já herdou não muda; resolvido e confirmado não vem;
//  - o que a loja excluiu/recebeu hoje não volta (um excluído tira UM item igual);
//  - sem conseguir ler as exclusões, não arrisca devolver nada por cima de um dia começado;
//  - véspera gravada vazia: vale o último dia com itens;
//  - contagens separadas e aviso do topo legível.
// Contraprova: ARQ_CHK=public/_base_chk.html (origin/main) falha.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-11-01T09:00:00-03:00');
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); } catch (e) {} });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + CHK);
  await CAMINHOS.esperarApp(page, ['state'], ['saveAll', 'initAppWithLoja', 'onDataChange', 'refreshManutStatus', '_chkMenuAtualizar']);
  await page.evaluate(() => {
    try { hideLogin(); } catch (e) {}
    LOJA = 'Nova América';
    usuarioLogado = { id: 1, nome: 'Walter', cargo: 'gerente', loja: 'NOVA_AMERICA' };
    window.confirm = () => true;
    const orig = sb.from.bind(sb);
    sb.from = t => {
      if (t !== 'checklist_diario' && t !== 'gn_chk_auditoria') return orig(t);
      const f = {}; let lim = 999;
      const ler = () => {
        if (t === 'gn_chk_auditoria') return window.__audErro ? { data: null, error: { message: 'fora' } }
          : { data: window.__aud.filter(a => (!f.acao || a.acao === f.acao) && (!f.desde || new Date(a.criado_em) >= new Date(f.desde))), error: null };
        let r = Object.values(window.__dias).sort((a, b) => a.data_operacao < b.data_operacao ? 1 : -1);
        if (f.data_operacao) r = r.filter(x => x.data_operacao === f.data_operacao);
        if (f.antes) r = r.filter(x => x.data_operacao < f.antes);
        return { data: JSON.parse(JSON.stringify(r.slice(0, lim))), error: null };
      };
      const um = async () => { const r = ler(); return r.data && r.data.length ? { data: r.data[0], error: null } : { data: null, error: { message: 'sem linha' } }; };
      const q = { select() { return q; }, eq(c, v) { f[c] = v; return q; }, lt(c, v) { f.antes = v; return q; }, gte(c, v) { if (c === 'criado_em') f.desde = v; return q; },
        lte() { return q; }, in() { return q; }, order() { return q; }, limit(n) { lim = n; return q; }, single: um, maybeSingle: um,
        then(res, rej) { return Promise.resolve(ler()).then(res, rej); } };
      const grava = p => { const d = p.data_operacao || f.data_operacao; window.__dias[d] = Object.assign(window.__dias[d] || {}, JSON.parse(JSON.stringify(p)), { data_operacao: d }); };
      return { select: () => q, insert: async l => { l.forEach(a => window.__aud.push(Object.assign({ criado_em: new Date().toISOString() }, a))); return { error: null }; },
        upsert: async p => { grava(p); return { error: null }; },
        update: p => { const u = { eq(c, v) { f[c] = v; return u; }, then(res) { grava(p); res({ error: null }); } }; return u; } };
    };
  });

  const eq = (id, descricao, x) => Object.assign({ id, tipo: 'Estrutura', setor: 'Salão', descricao, status: 'Pendente', confirmado_loja: false }, x || {});
  const louca = (id, descricao, x) => eq(id, descricao, Object.assign({ tipo: 'Utensílio / Louça', qtd: '1' }, x || {}));
  // Abre o app como a loja abre: memória e aparelho limpos, tudo vem do servidor.
  const abrirApp = (dias, aud, audErro) => page.evaluate(async ({ dias, aud, audErro }) => {
    if (dias) { window.__dias = {}; Object.keys(dias).forEach(d => { window.__dias[d] = Object.assign({ loja: 'Nova América', faltas: [], manutencao: [], abertura: {}, checklist: {}, fechamento: {} }, dias[d], { data_operacao: d }); }); window.__aud = aud || []; }
    window.__audErro = !!audErro;
    Object.keys(localStorage).filter(k => k.startsWith('gn_checklist') || k.includes('Nova')).forEach(k => localStorage.removeItem(k));
    try { localStorage.removeItem(getLocalKey()); } catch (e) {}
    state.manutencao = []; state.faltas = []; state.manutOficial = [];
    _pendingDelOrigChk.manutencao.clear(); _pendingDelOrigChk.faltas.clear(); _pendingDelChk.manutencao.clear(); _pendingDelChk.faltas.clear();
    await initAppWithLoja();
    return { m: state.manutencao.map(x => x.descricao), o: state.manutencao.map(x => String(x.orig_id || '')), ids: state.manutencao.map(x => String(x.id)), f: state.faltas.map(x => x.nome) };
  }, { dias, aud, audErro });
  const salvar = () => page.evaluate(async () => { await saveAll({ silencioso: true }); });

  // ══ 1. O caso de 01/11 ══════════════════════════════════════════════════════════════
  const vespera = { manutencao: [eq(1, 'Gesso do teto'), eq(2, 'Puxador da porta'), eq(3, 'Pronto', { status: 'Resolvido', confirmado_loja: true }),
    eq(4, 'Falta confirmar', { status: 'Resolvido' }), louca(5, 'Prato sobremesa')], faltas: [{ id: 6, nome: 'Guardanapo' }] };
  const hoje = { manutencao: [louca(101, 'Prato sobremesa'), louca(102, 'Caneca de chopp')], faltas: [{ id: 103, nome: 'Limão' }] };
  let r = await abrirApp({ '2026-10-31': vespera, '2026-11-01': hoje });
  check('louça lançada à 00h13 não apaga os consertos da véspera', r.m.includes('Gesso do teto') && r.m.includes('Puxador da porta'), r);
  check('o que já foi lançado hoje fica, e a louça igual da véspera é outra', r.m.filter(x => x === 'Prato sobremesa').length === 2 && r.m.includes('Caneca de chopp'), r);
  check('resolvido e confirmado não vem; resolvido sem confirmar vem', !r.m.includes('Pronto') && r.m.includes('Falta confirmar') && r.m.length === 6, r);
  check('herdado leva a origem e id próprio', r.o.includes('1') && r.o.includes('2') && new Set(r.ids).size === r.ids.length, r);
  check('insumos em falta da véspera também vêm', r.f.join() === 'Limão,Guardanapo', r.f);
  await salvar();
  r = await abrirApp();
  check('abrir de novo não duplica', r.m.length === 6 && r.f.length === 2, r);

  // ══ 2. O que a loja tirou hoje não volta ════════════════════════════════════════════
  await page.evaluate(async () => { await removeManutencao(state.manutencao.find(m => m.descricao === 'Gesso do teto').id, 'Item duplicado'); });
  await salvar(); r = await abrirApp();
  check('conserto excluído hoje não volta ao reabrir', !r.m.includes('Gesso do teto') && r.m.length === 5, r);
  const excl = d => ({ loja: 'Nova América', acao: 'EXCLUIR_MANUTENCAO', detalhes: { setor: 'Salão', descricao: d }, criado_em: '2026-11-01T11:00:00Z' });
  r = await abrirApp({ '2026-10-31': { manutencao: [eq(1, 'Cacto'), eq(2, 'Cacto'), eq(3, 'LED')] }, '2026-11-01': { manutencao: [louca(9, 'Copo')] } }, [excl('Cacto'), excl('LED')]);
  check('herdados tirados em outro aparelho: um excluído tira UM igual', r.m.join() === 'Copo,Cacto', r);
  r = await abrirApp({ '2026-10-31': { manutencao: [eq(1, 'Cacto')] }, '2026-11-01': {} }, [excl('Cacto')]);
  check('excluir tudo e reabrir: a lista continua vazia', r.m.length === 0, r);
  r = await abrirApp({ '2026-10-31': { manutencao: [eq(1, 'Cacto')] }, '2026-11-01': { manutencao: [louca(9, 'Copo')] } },
    [Object.assign(excl('Cacto'), { criado_em: '2026-10-31T15:00:00Z' })]);
  check('exclusão feita ainda na véspera não segura o item que ficou nela', r.m.join() === 'Copo,Cacto', r);
  r = await abrirApp({ '2026-10-31': { faltas: [{ id: 1, nome: 'Guardanapo' }] }, '2026-11-01': { faltas: [{ id: 9, nome: 'Limão' }] } },
    [{ loja: 'Nova América', acao: 'RECEBER_INSUMO', detalhes: { nome: 'Guardanapo' }, criado_em: '2026-11-01T11:00:00Z' }]);
  check('insumo já recebido hoje não volta', r.f.join() === 'Limão', r.f);

  // ══ 3. Dia que já herdou, falha de leitura e véspera vazia ══════════════════════════
  r = await abrirApp({ '2026-10-31': { manutencao: [eq(1, 'LED'), eq(2, 'Cacto')] }, '2026-11-01': { manutencao: [eq(50, 'LED', { orig_id: 1 })] } });
  check('dia que já herdou não recebe nada de novo', r.m.join() === 'LED', r);
  const dias4 = { '2026-10-31': { manutencao: [eq(1, 'LED')] }, '2026-11-01': { manutencao: [louca(9, 'Copo')] } };
  r = await abrirApp(dias4, [], true);
  check('sem ler as exclusões, não mexe no dia começado', r.m.join() === 'Copo', r);
  r = await abrirApp();
  check('e traz na próxima abertura, com a leitura de volta', r.m.join() === 'Copo,LED', r);
  r = await abrirApp({ '2026-10-29': { manutencao: [eq(1, 'LED')] }, '2026-10-30': {}, '2026-10-31': {}, '2026-11-01': { manutencao: [louca(9, 'Copo')] } });
  check('véspera gravada vazia: vale o último dia com itens', r.m.join() === 'Copo,LED', r);

  // ══ 4. Virada do dia com o app aberto ═══════════════════════════════════════════════
  r = await page.evaluate(async (v) => {
    window.__aud = []; window.__dias = { '2026-10-31': { data_operacao: '2026-10-31', loja: LOJA, faltas: [], manutencao: v }, '2026-11-01': { data_operacao: '2026-11-01', loja: LOJA, faltas: [], manutencao: [{ id: 9, tipo: 'Utensílio / Louça', setor: 'Salão', descricao: 'Copo', status: 'Pendente' }] } };
    state.data = '2026-10-31'; state.manutencao = JSON.parse(JSON.stringify(v)); state.faltas = [];
    await onDataChange('2026-11-01');
    return state.manutencao.map(m => m.descricao);
  }, [eq(1, 'LED')]);
  check('virar o dia com o app aberto também soma', r.slice().sort().join() === 'Copo,LED', r);

  // ══ 5. Conserto × louça ═════════════════════════════════════════════════════════════
  r = await page.evaluate(async () => {
    localStorage.removeItem('gn_cl_menu');
    window.__dias = {};
    state.manutencao = []; for (let i = 0; i < 34; i++) state.manutencao.push({ id: 1000 + i, tipo: 'Utensílio / Louça', setor: 'Salão', descricao: 'Copo ' + i, status: 'Pendente' });
    state.manutOficial = [{ id: 'of1', tipo: 'Estrutura', status: 'Resolvido', confirmado_loja: false }];
    _chkManutFirstRefresh = true; await refreshManutStatus();
    const t = document.getElementById('toast'), txt = t.textContent, cor = getComputedStyle(t).color;
    _pendenciasEssenciaisAtivas = []; _chkMenuAtualizar();
    const selo = () => { const i = document.querySelector('#clm-menu [data-clm="operacao"] i'); return i ? i.textContent : ''; };
    const op = selo(); _chkMenuIr('operacao');
    const q = a => document.querySelector('#clm-grade [data-clm-aba="' + a + '"] .q').textContent;
    const so = { op, manut: q('manutencao'), ut: q('utensilios') };
    state.manutencao.push({ id: 5, tipo: 'Estrutura', setor: 'Salão', descricao: 'LED', status: 'Pendente' }); _chkMenuAtualizar();
    const com = { op: selo(), manut: q('manutencao'), ut: q('utensilios') };
    _chkManutFirstRefresh = true; await refreshManutStatus();
    return { txt, cor, so, com, txt2: t.textContent };
  });
  check('34 utensílios: o aviso fala em utensílios, não em manutenção', /34 utensílios esperando reposição/.test(r.txt) && !/manuten|conserto/i.test(r.txt), r.txt);
  check('aviso do topo com letra branca no fundo escuro', r.cor === 'rgb(255, 255, 255)', r.cor);
  check('Operação sem número; Manutenção "1 para confirmar"; Utensílios "34 esperando"', r.so.op === '' && r.so.manut === '1 para confirmar' && r.so.ut === '34 esperando', r.so);
  check('com 1 conserto: Operação 1, Manutenção "1 pendente", Utensílios 34', r.com.op === '1' && r.com.manut === '1 pendente' && r.com.ut === '34 esperando', r.com);
  check('e o aviso traz os dois números', /1 conserto pendente · 🍽️ 34 utensílios/.test(r.txt2), r.txt2);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte estourou: ' + (e && e.message || e)); process.exit(1); });
