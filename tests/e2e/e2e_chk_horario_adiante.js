// Check-list › Equipe — horário "só esta semana" ou "desta semana em diante" (gn-chk-horario.js, 31/12/2026).
// Com o 5x2 efetivado, a loja mudava o horário e na segunda-feira voltava o do plano. Cobra:
//  - depois de mudar, o cartão pergunta até quando vale; sem resposta continua valendo a semana (como antes);
//  - "em diante" manda ao banco só os dias que mudam, com o nome de hoje e o anterior, e nunca manda folga;
//  - dia de folga aparece com o horário da semana (o domingo de folga vira trabalho em outra semana);
//  - a semana aberta sobe antes; sem internet, erro do banco ou nome não achado = avisa e nada se perde;
//  - semana passada e Maglia não perguntam; cabe em 320 px. A regra das semanas está em tests/sql/escala_horario_adiante_teste.sql.
// Contraprova: ARQ_CHK=<gn-checklist.html antigo, dentro de public/> falha.
const C = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || C.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
const H = require(C.pub('gn-chk-horario.js'));
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const P = 'PRESENTE', F = 'FOLGA', HOJE = '2026-12-30', SEM = 51;
const h = (e, s) => ({ entrada: e, saida: s }), V = h('', ''), A = h('08:00', '16:00');
const pessoa = (id, nome, x) => ({ id, nome, tipo: 'CLT / MENSALISTA', setor: 'Salão', turno: 'MANHÃ', horario: '08:00-16:00', dias: [P, F, P, P, P, P, F], horario_dias: [A, V, A, A, A, A, V], inicio_contrato: '2025-01-10', rev5x2: { ini: 49, seq: [[1, 6], [1, 3]], hd: Array(7).fill(A) }, ...x });
const nuvem = () => JSON.parse(JSON.stringify(Object.fromEntries([SEM - 1, SEM, SEM + 1].map(k => [k, { funcs: [pessoa(0, 'Ana Teste Souza', { _nomesAnteriores: ['Ana'] }), pessoa(1, 'Caio Exemplo Dias')], brutos: [0, 0, 0, 0, 0, 0, 0] }]))));

(async () => {
  // ── a conta
  const f = pessoa(0, 'X');
  let p = H.padrao({ ...f, horario_dias: [h('08:00', '17:00'), V, A, A, A, A, V] }, [0]);
  check('mudou só a segunda: os outros dias ficam com o que já está nas próximas semanas', p[0].h.saida === '17:00' && [1, 2, 3, 4, 5, 6].every(d => p[d].h.saida === '16:00'), p);
  check('…e só a segunda vai', JSON.stringify(H.mudancas(p, [0])) === '{"0":{"entrada":"08:00","saida":"17:00"}}', H.mudancas(p, [0]));
  const N = h('08:00', '17:00');
  p = H.padrao({ ...f, horario_dias: [N, V, N, N, N, N, V] }, [0, 2, 3, 4, 5]);
  check('semana toda igual: o dia de folga (domingo) recebe o mesmo horário', p.every(x => x.h.saida === '17:00') && p[6].folga && Object.keys(H.mudancas(p, [0])).length === 7, p);
  p = H.padrao({ ...f, rev5x2: undefined, horario_dias: [N, V, A, A, A, A, V] }, [0]);
  check('sem plano 5x2 e horários diferentes: o dia de folga fica em branco e não vai', p[6].h === null && !('6' in H.mudancas(p, [0])), p);
  check('nada diferente do plano: nada vai', Object.keys(H.mudancas(H.padrao(f, []), [])).length === 0);

  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = [];
  async function abrir({ loja = 'Bangu', largura = 360, dia = HOJE } = {}) {
    const ctx = await browser.newContext({ viewport: { width: largura, height: 700 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await C.fixarRelogio(ctx, HOJE + 'T10:00:00-03:00');
    await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_ck_folha', 'novo'); } catch (e) {} });
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    const b = { ctx, linha: { rev: 1, all_data: nuvem() }, rpc: [], audit: [], cai: false, resp: { ok: true, semanas: 1, aqui: true }, status: 200, ordem: [] };
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = q.url(), json = (x, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/gn_escala_horario_adiante/.test(u)) { if (b.cai) return r.abort(); b.rpc.push(q.postDataJSON()); b.ordem.push('rpc'); return json(b.resp, b.status); }
      if (/rpc\/gn_comissoes_gravar/.test(u)) {
        if (b.cai) return r.abort();
        const c = q.postDataJSON(); if (c.p_rev !== b.linha.rev) return json({ ok: false, rev: null });
        Object.assign(b.linha.all_data, c.p_mudou); b.linha.rev++; b.ordem.push('semana'); return json({ ok: true, rev: b.linha.rev });
      }
      if (/\/gn_comissoes\?/.test(u)) return b.cai ? r.abort() : json([b.linha]);
      if (/\/gn_chk_auditoria/.test(u) && q.method() === 'POST') b.audit.push(...[].concat(q.postDataJSON()));
      if (/pgrst\.object/.test(String(q.headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
      return json([]);
    });
    const pg = b.pg = await ctx.newPage(); pg.setDefaultTimeout(4000);
    pg.on('pageerror', e => erros.push(String(e)));
    await pg.goto('file://' + CHK);
    await C.esperarApp(pg, ['state'], ['initAppWithLoja', 'updComissoesHorarioDia']);
    await pg.evaluate(async ([loja, dia]) => {
      try { hideLogin(); } catch (e) {}
      LOJA = loja; usuarioLogado = { id: 1, nome: 'Gerente Teste', cargo: 'gerente', loja: loja.toUpperCase(), permissoes: {} };
      _atualizarPendenciasEssenciais = async () => {};
      state.data = dia; state.semanaInicio = '';
      await loadComissoesData(); comissoesExpanded = { 0: true }; renderComissoesFuncs();
      document.querySelectorAll('.tab-content').forEach(e => e.classList.remove('active'));
      let e = document.querySelector('[onchange*="updComissoesHorarioDia(0,0,"]');
      for (; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).display === 'none') e.style.display = 'block';
    }, [loja, dia]);
    b.mudar = (d, c, v) => pg.locator(`[onchange*="updComissoesHorarioDia(0,${d},'${c}'"]`).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('change')); }, v);
    b.tem = s => pg.locator(s).count();
    b.toque = s => pg.locator(s).first().evaluate(e => e.click());
    b.ate = async fn => { for (let i = 0; i < 60; i++) { if (await fn()) return true; await pg.waitForTimeout(100); } return false; };
    b.f0 = k => b.linha.all_data[k].funcs[0];
    return b;
  }

  // ── em diante
  let b = await abrir();
  check('sem mudar nada, só o botão discreto', await b.tem('[data-hor-abrir]') >= 1 && !(await b.tem('[data-hor-faixa]')));
  await b.mudar(0, 'saida', '17:00');
  const fx = await b.pg.locator('[data-hor-faixa]').allTextContents();
  check('mudou o horário: pergunta no próprio cartão', fx.length === 1 && /segunda volta/.test(fx[0]), fx);
  for (const d of [2, 3, 4, 5]) await b.mudar(d, 'saida', '17:00');
  await b.toque('[data-hor-adiante]').catch(() => {});
  check('a janela diz que a folga não muda de dia', /folgas não mudam de dia/.test(await b.pg.locator('#gn-hor').innerText({ timeout: 3000 }).catch(() => '')));
  const cx = await b.pg.evaluate(() => [...document.querySelectorAll('#gn-hor input,#gn-hor button')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
  check('a janela cabe em 360 px', cx);
  if (process.env.FOTO) await b.pg.screenshot({ path: process.env.FOTO });
  await b.pg.locator('#gn-hor [data-d="6"][data-c="saida"]').fill('18:00').catch(() => {});
  await b.toque('[data-hor-ok]').catch(() => {});
  check('grava e fecha', await b.ate(async () => !(await b.tem('#gn-hor')) && b.rpc.length === 1), b.rpc);
  const c = b.rpc[0] || { p_hd: {} };
  check('vai a loja, a semana e a pessoa (nome de hoje e o anterior)', c.p_loja === 'BANGU' && c.p_idx === SEM && JSON.stringify(c.p_nomes) === '["Ana Teste Souza","Ana"]' && c.p_por === 'Gerente Teste', c);
  check('vai cada dia com o seu horário, inclusive o domingo corrigido na janela', Object.keys(c.p_hd).length === 7 && c.p_hd[0].saida === '17:00' && c.p_hd[1].saida === '17:00' && c.p_hd[6].saida === '18:00', c.p_hd);
  check('não vai nada de folga ou presença', !/FOLGA|dias/.test(JSON.stringify(c)), c);
  check('o horário desta semana subiu antes', b.ordem.lastIndexOf('semana') >= 0 && b.ordem.lastIndexOf('semana') < b.ordem.indexOf('rpc') && b.f0(SEM).horario_dias[5].saida === '17:00', b.ordem);
  check('as folgas desta semana não mudaram', JSON.stringify(b.f0(SEM).dias) === JSON.stringify([P, F, P, P, P, P, F]), b.f0(SEM).dias);
  check('fica no histórico', await b.ate(() => b.audit.some(a => a.acao === 'HORARIO_EM_DIANTE' && a.detalhes.semanas === 1)), b.audit);
  check('respondido: a pergunta some', !(await b.tem('[data-hor-faixa]')) && await b.tem('[data-hor-abrir]') >= 1);
  await b.ctx.close();

  // ── só esta semana, erros
  b = await abrir({ largura: 320 });
  await b.mudar(0, 'saida', '17:00');
  await b.toque('[data-hor-so]').catch(() => {});
  check('"Só esta semana": some e nada vai para as outras', !(await b.tem('[data-hor-faixa]')) && b.rpc.length === 0);
  check('…e a semana é gravada como sempre', await b.ate(() => b.f0(SEM).horario_dias[0].saida === '17:00') && b.f0(SEM + 1).horario_dias[0].saida === '16:00');
  await b.mudar(2, 'saida', '17:30');
  await b.toque('[data-hor-adiante]').catch(() => {});
  check('a janela cabe em 320 px', await b.pg.evaluate(() => { const l = [...document.querySelectorAll('#gn-hor input,#gn-hor button')]; return l.length > 10 && l.every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width > 30; }); }));
  const erro = () => b.pg.locator('[data-hor-erro]').innerText().catch(() => '');
  await b.pg.locator('#gn-hor [data-d="3"][data-c="saida"]').fill('').catch(() => {});
  await b.toque('[data-hor-ok]').catch(() => {});
  check('horário pela metade: aponta o dia e não grava', /Quinta/.test(await erro()) && b.rpc.length === 0, await erro());
  await b.pg.locator('#gn-hor [data-d="3"][data-c="saida"]').fill('16:00').catch(() => {});
  b.resp = { ok: true, semanas: 0, aqui: false };
  await b.toque('[data-hor-ok]').catch(() => {});
  check('nome não achado: avisa e não fecha', await b.ate(async () => /Não achei/.test(await erro())), await erro());
  b.status = 500; await b.toque('[data-hor-ok]').catch(() => {});
  check('erro do banco: avisa e não fecha', await b.ate(async () => /Não gravou/.test(await erro())), await erro());
  await b.toque('[data-hor-cancelar]').catch(() => {});
  check('voltar: a pergunta continua no cartão', await b.tem('[data-hor-faixa]') === 1);
  b.cai = true; const antes = b.rpc.length;
  await b.mudar(4, 'saida', '17:30'); await b.toque('[data-hor-adiante]').catch(() => {}); await b.toque('[data-hor-ok]').catch(() => {});
  check('sem internet: avisa, nada vai adiante e o digitado continua', await b.ate(async () => /Sem internet/.test(await erro())) && b.rpc.length === antes && await b.pg.evaluate(() => comissoesWD.funcs[0].horario_dias[4].saida === '17:30' && comissoesOpsQueue.length > 0), await erro());
  await b.ctx.close();

  // ── onde não pergunta
  b = await abrir({ dia: '2026-12-23' });
  await b.mudar(0, 'saida', '17:00');
  check('semana passada: não pergunta', !(await b.tem('[data-hor-faixa],[data-hor-abrir]')));
  await b.ctx.close();
  b = await abrir({ loja: 'Maglia' });
  await b.mudar(0, 'saida', '17:00').catch(() => {});
  check('Maglia: não pergunta', !(await b.tem('[data-hor-faixa],[data-hor-abrir]')));
  await b.ctx.close();

  check('nenhum erro na página', erros.length === 0, erros);
  await browser.close();
  console.log(`${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
