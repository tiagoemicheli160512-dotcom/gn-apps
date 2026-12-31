// 31/12/2026: a Escala gravava o all_data inteiro da loja a cada toque (Bangu: 2,9 MB) e, em 3 dos 4 reinícios
// do banco, foi essa gravação a primeira a travar. Agora vão só as semanas mudadas. Cobra, nos três caminhos
// (Check-list, Gorjetas e gnAllDataMudar): o que vai, que o resto não é tocado, que o mudado DURANTE o envio
// vai no próximo, conflito, erro de rede, e a linha inteira quando a função não existe.
const C = require('../_env');
const { chromium } = require('playwright');
const LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const cl = x => JSON.parse(JSON.stringify(x)), dorme = ms => new Promise(z => setTimeout(z, ms));
const mk = (n, i) => ({ id: i, nome: n, tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'NOITE', horario: '16:00-00:00', dias: Array(7).fill('PRESENTE'), turnos: Array(7).fill(null) });
const semana = () => ({ funcs: [mk('ANA', 0), mk('EDU', 1)], brutos: [100, 200, 0, 0, 0, 0, 0], dist: 'SIM', saidas: [], _lastEdit: Date.parse('2026-11-10T12:00:00Z') });
const cheio = () => { const o = { ferias_geral: [{ id: 'a' }], folgas_conf: { 45: { por: 'x' } } }; for (let k = 30; k <= 103; k++) o[k] = semana(); return o; };

(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  let srv, n = 1, modo = 'ok', atraso = 0, rpc = [], patch = [], noMeio = null;
  const zera = () => { srv = cheio(); n++; rpc = []; patch = []; modo = 'ok'; atraso = 0; noMeio = null; };
  zera();
  const novo = async (arq, sess) => {
    const x = await b.newContext({ viewport: { width: 390, height: 844 } }); await C.fixarRelogio(x, '2026-11-11T15:00:00');
    await x.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }));
    await x.route('**/rest/v1/**', async r => {
      const u = decodeURIComponent(r.request().url()), m = r.request().method(), js = (o, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(o) }).catch(() => {});
      if (/rpc\/gn_comissoes_gravar/.test(u)) {
        const c = cl(r.request().postDataJSON()); rpc.push(c);
        if (atraso) await dorme(atraso); if (noMeio) { noMeio(); noMeio = null; }
        if (modo === '404') return js({ code: 'PGRST202' }, 404); if (modo === '520') { modo = 'ok'; return js({}, 520); }
        if (c.p_rev !== n) return js({ ok: false, rev: null });
        (c.p_tirar || []).forEach(k => delete srv[k]); Object.assign(srv, c.p_mudou); return js({ ok: true, rev: ++n });
      }
      if (/gn_comissoes\?/.test(u) && m === 'GET') return js(/select=rev/.test(u) ? [{ rev: n }] : [{ loja: 'RANCHO', all_data: srv, rev: n }]);
      if (/gn_comissoes\?/.test(u) && m === 'PATCH') { const c = r.request().postDataJSON(); patch.push(c); srv = cl(c.all_data); return js([{ rev: ++n }]); }
      return js([]);
    });
    const p = await x.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(String(e.message)));
    if (sess) await p.addInitScript(() => { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Thalyta', cargo: 'sub_gerente', loja: 'RANCHO', permissoes: { master: true, comissoes: true }, ts: Date.now() })); localStorage.setItem('gn_RANCHO_usuario', '"Thalyta"'); localStorage.setItem('gn_aviso_guia_v1', '1'); });
    await p.goto('file://' + arq); return p;
  };
  const chaves = () => rpc.map(c => Object.keys(c.p_mudou).join() + '|' + c.p_tirar.join());
  const kb = () => Math.round(Math.max(...rpc.map(c => JSON.stringify(c).length)) / 1024 * 10) / 10;
  const outras = k => { const a = cheio(), z = cl(srv); [].concat(k).forEach(i => { delete a[i]; delete z[i]; }); const f = o => JSON.stringify(Object.keys(o).sort().map(i => [i, o[i]])); return f(a) === f(z); };

  // ── Check-list ──
  let p = await novo(process.env.ARQ_CHK || C.pub('gn-checklist.html'));
  await p.waitForFunction(() => { try { return typeof patchComissoesAllData === 'function' && typeof saveAll === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.evaluate(() => { usuarioLogado = { id: 1, nome: 'Thalyta', cargo: 'sub_gerente', loja: 'RANCHO' }; });
  if (!await p.evaluate(() => typeof window.gnComissoesGravar === 'function')) { check('existe a gravação só do que mudou', false); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(1); }
  const puro = await p.evaluate(() => { const f = window.gnMudouDeCima; return [f('{"1":{"a":1,"b":[1,2]},"2":{"x":1},"c":5}', { 1: { b: [1, 2], a: 1 }, 2: { x: 2 }, 3: { n: undefined, m: 1 } }), f(null, {}), f({ 1: [] }, { 1: {} }), f({ 1: { a: null } }, { 1: {} })]; });
  check('o que mudou: ordem dos campos não conta, some = tirar, lista não é objeto', JSON.stringify(puro) === '[{"mudou":{"2":{"x":2},"3":{"m":1}},"tirar":["c"]},{"mudou":{},"tirar":[]},{"mudou":{"1":{}},"tirar":[]},{"mudou":{"1":{}},"tirar":[]}]', puro);
  zera();
  const grava = corpo => p.evaluate(new Function('return (async () => { const ad = await fetchComissoesAllData("RANCHO"); window.__ad = ad; ' + corpo + ' })()'));
  await grava('ad["44"].funcs[0].dias[2]="FOLGA"; await patchComissoesAllData("RANCHO", ad);');
  check('Check-list: vai só a semana 44, com quem salvou, e nada da linha inteira', chaves().join() === '44|' && rpc[0].p_por === 'Thalyta' && rpc[0].p_loja === 'RANCHO' && !patch.length && kb() < 2, [chaves(), kb(), patch.length]);
  check('Check-list: gravou a folga e as outras 73 semanas ficaram iguais', srv[44].funcs[0].dias[2] === 'FOLGA' && outras('44'));
  zera(); await grava('delete ad.folgas_conf; ad["45"].x=1; await patchComissoesAllData("RANCHO", ad);');
  check('Check-list: chave tirada sai do banco', chaves().join() === '45|folgas_conf' && !('folgas_conf' in srv) && outras(['45', 'folgas_conf']), chaves());
  zera(); await grava('await patchComissoesAllData("RANCHO", ad);'); check('Check-list: nada mudou, nada é enviado', !rpc.length && !patch.length);
  zera(); atraso = 500;
  await grava('ad["44"].funcs[0].dias[2]="FOLGA"; const e = patchComissoesAllData("RANCHO", ad); setTimeout(() => { ad["46"].funcs[1].dias[3]="FALTA"; }, 150); await e; await patchComissoesAllData("RANCHO", ad);');
  check('Check-list: o que foi mudado DURANTE o envio vai no próximo', chaves().join() === '44|,46|' && srv[46].funcs[1].dias[3] === 'FALTA', chaves());
  zera(); noMeio = () => { srv[44].brutos[2] = 5000; srv[50].funcs[0].dias[0] = 'ATESTADO'; n++; };
  await grava('ad["44"].funcs[0].dias[2]="FOLGA"; await patchComissoesAllData("RANCHO", ad);');
  check('Check-list: repique do Caixa no meio fica, e a folga também', srv[44].brutos[2] === 5000 && srv[50].funcs[0].dias[0] === 'ATESTADO' && srv[44].funcs[0].dias[2] === 'FOLGA' && rpc.length === 2 && !patch.length, chaves());
  zera(); modo = '520';
  check('Check-list: banco caiu no envio = erro, e tentar de novo grava', await grava('ad["44"].funcs[0].dias[2]="FOLGA"; let e = 0; try { await patchComissoesAllData("RANCHO", ad); } catch (x) { e = 1; } await patchComissoesAllData("RANCHO", ad); return e;') === 1 && srv[44].funcs[0].dias[2] === 'FOLGA' && rpc.length === 2 && !patch.length, chaves());
  zera(); modo = '404'; await grava('ad["44"].funcs[0].dias[2]="FOLGA"; await patchComissoesAllData("RANCHO", ad); ad["47"].x=1; await patchComissoesAllData("RANCHO", ad);');
  check('Check-list: sem a função no banco, grava a linha inteira como sempre', patch.length === 2 && patch[0].updated_by === 'Thalyta' && !!patch[0].updated_at && srv[44].funcs[0].dias[2] === 'FOLGA' && srv[47].x === 1 && outras(['44', '47']), [patch.length, chaves()]);

  // ── gnAllDataMudar (RH e presença) ──
  const mudar = corpo => p.evaluate(new Function('return gnAllDataMudar({ url: SB_URL, key: SB_KEY, tabela: "gn_comissoes", loja: "RANCHO", mudar: ad => { ' + corpo + ' return ad; }, extra: { updated_by: "RH" } })'));
  zera(); await mudar('ad["48"].funcs[1].setor = "Bar";');
  check('RH e presença: mexe no próprio objeto lido e mesmo assim vai só a semana', chaves().join() === '48|' && rpc[0].p_por === 'RH' && srv[48].funcs[1].setor === 'Bar' && !patch.length && outras('48'), chaves());
  zera(); noMeio = () => { srv[48].brutos[0] = 777; n++; }; await mudar('ad["48"].funcs[1].setor = "Bar";');
  check('RH e presença: conflito relê e refaz em cima do novo', srv[48].brutos[0] === 777 && srv[48].funcs[1].setor === 'Bar' && rpc.length === 2, chaves());
  zera(); modo = '404'; await mudar('ad["48"].x = 1;'); check('RH e presença: sem a função, a linha inteira', patch.length === 1 && srv[48].x === 1);
  zera(); await p.evaluate(() => gnAllDataMudar({ url: SB_URL, key: SB_KEY, loja: 'RANCHO', mudar: ad => ad }).catch(() => {})); check('gn_lojas não usa este caminho', !rpc.length);
  check('Check-list sem erro de JavaScript', !p.erros.length, p.erros); await p.close();

  // ── Gorjetas ──
  zera(); p = await novo(process.env.ARQ_COM || C.pub('gn-comissoes.html'), true);
  await p.waitForFunction(() => { try { return LOJA === 'RANCHO' && state.semIdx === 44 && ((state.allData['44'] || {}).funcs || []).length > 0; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.evaluate(async () => { clearTimeout(syncTimer); await carregarDaNuvem(true); await _syncNow(); });
  const folga = (i, s) => p.evaluate(async ([i, s]) => { const w = { ...getWD(s) }; w.funcs = w.funcs.map((f, k) => k === i ? { ...f, dias: ['FOLGA', ...f.dias.slice(1)] } : f); setWD(s, w); clearTimeout(syncTimer); await _syncNow(); return syncStatus; }, [i, s]);
  rpc = []; patch = []; let st = await folga(0, 44);
  check('Gorjetas: vai só a semana mexida', st === 'ok' && chaves().join() === '44|' && !patch.length && kb() < 15 && srv[44].funcs[0].dias[0] === 'FOLGA', [st, chaves(), patch.length, kb(), srv[44].funcs[0].dias]);
  check('Gorjetas: férias, confirmação de folgas e as outras semanas continuam', srv.ferias_geral.length === 1 && !!srv.folgas_conf[45] && srv[80].funcs.length === 2 && Object.keys(srv).length === 76);
  rpc = []; await p.evaluate(() => _syncNow()); check('Gorjetas: sem mudança, nenhum envio', !rpc.length && !patch.length, chaves());
  rpc = []; noMeio = () => { srv[44].brutos[3] = 900; n++; }; st = await folga(1, 44);
  check('Gorjetas: gravação do Caixa no meio não se perde', st === 'ok' && srv[44].brutos[3] === 900 && srv[44].funcs[1].dias[0] === 'FOLGA' && rpc.length === 2, chaves());
  rpc = []; modo = '520'; st = await folga(0, 45); const st2 = await p.evaluate(async () => { await _syncNow(); return syncStatus; });
  check('Gorjetas: banco caiu = avisa erro e o próximo envio grava', st === 'err' && st2 === 'ok' && srv[45].funcs[0].dias[0] === 'FOLGA', [st, st2]);
  rpc = []; patch = []; modo = '404'; st = await folga(1, 45); check('Gorjetas: sem a função, a linha inteira', st === 'ok' && patch.length === 1 && srv[45].funcs[1].dias[0] === 'FOLGA' && srv.ferias_geral.length === 1, [st, patch.length]);
  check('Gorjetas sem erro de JavaScript', !p.erros.length, p.erros);
  await b.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
