// Check-list › Equipe e Escala nos tons de metal: o quadrinho de cada dia em cor viva (gn-metal.js, 01/01/2027).
// Pedido do Tiago: "colocar a cor do dia da escala. Mais vivo no estilo do laranja, cor viva". Cobra, no celular e no computador:
//  - no claro e no escuro de sempre, nada muda; nos metais o quadrinho é cheio, sem transparência, e a letra se lê (4,5:1);
//  - cada situação tem uma cor só, a mesma na Equipe, na Escala e na ficha; trabalha, folga, férias, falta e atestado bem diferentes; hoje continua marcado;
//  - o "+ Adicionar" tem luz em volta; trocar de tom não grava nada; nenhum erro.
const C = require('../_env');
const { chromium } = require('playwright');
const SB_LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const FOTOS = process.env.GN_FOTOS;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const P = 'PRESENTE', F = 'FOLGA', SEM = 51, h = (e, s) => ({ entrada: e, saida: s }), V = h('', ''), A = h('08:00', '17:00'), B = h('14:40', '23:00');
const pes = (id, nome, setor, hh, dias, x) => ({ id, nome, setor, tipo: 'CLT / MENSALISTA', turno: '', horario: '', sexo: 'F', dias, horario_dias: dias.map(d => d === F ? V : hh), inicio_contrato: '2025-01-10', ...x });
const equipe = () => JSON.parse(JSON.stringify([
  pes(0, 'Carla Modelo Dias', 'Salão', B, [P, 'FALTA', F, P, P, P, F]),
  pes(1, 'Ana Teste Souza', 'Cozinha', A, [P, F, P, P, 'MEIO TURNO', P, F]),
  pes(2, 'Bruno Exemplo Lima', 'Salão', A, [F, F, P, P, P, P, P]),
  pes(3, 'Dora', '', h('15:00', '00:00'), ['FÉRIAS', 'ATESTADO', 'BANCO DE HORAS', 'JUSTIFICATIVA', 'SUSPENSÃO', 'HORISTA', 'JOVEM APRENDIZ']),
  { id: 4, nome: '', tipo: 'CLT / MENSALISTA', setor: '', dias: Array(7).fill(P) },
]));
const HORAS = { '2026-10': [2, -8.5, 3], '2026-11': [-1, -3, 0], '2026-12': [4, 0, -2] };

(async () => {
  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = [];
  async function abrir({ largura = 1366, pc = 'novo', modo = 'novo' } = {}) {
    const cel = largura < 768;
    const ctx = await browser.newContext({ viewport: { width: largura, height: 800 }, isMobile: cel, hasTouch: cel, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await C.fixarRelogio(ctx, '2026-12-30T10:00:00-03:00');
    await ctx.addInitScript(([pc, m]) => { try { if (sessionStorage.getItem('ja')) return; sessionStorage.setItem('ja', '1'); const s = (k, v) => localStorage.setItem(k, v); s('gn_chk_page_ver', '9999'); s('gn_aviso_guia_v1', '1'); s('gn_cl_menu', 'novo'); s('gn_cl_pc', pc); ['equipe', 'escala', 'banco'].forEach(k => s('gn_ck_' + k, m)); } catch (e) {} }, [pc, modo]);
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    const b = { ctx, grava: [], banco: [], linha: { rev: 1, all_data: { [SEM - 1]: { funcs: equipe(), brutos: Array(7).fill(0) }, [SEM]: { funcs: equipe(), brutos: Array(7).fill(0) } } } };
    const bh = Object.keys(HORAS).map(mes => ({ loja: 'Bangu', mes, registros: ['Ana Teste Souza', 'Bruno Exemplo Lima', 'Carla Modelo Dias'].map((nome, i) => ({ nome, horas: HORAS[mes][i], obs: '' })) })).concat({ mes: 'CONFIG', registros: { periodo_inicio: '2026-10-01', periodo_fim: '2027-03-31' } });
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = q.url(), json = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/rpc\/gn_comissoes_gravar/.test(u)) { const c = q.postDataJSON(); b.grava.push(c); if (c.p_rev !== b.linha.rev) return json({ ok: false, rev: null }); Object.assign(b.linha.all_data, c.p_mudou); b.linha.rev++; return json({ ok: true, rev: b.linha.rev }); }
      if (/rpc\/gn_banco_lancar/.test(u)) {
        const c = q.postDataJSON(); b.banco.push(c); let l = bh.find(x => x.mes === c.p_mes); if (!l) bh.push(l = { loja: 'Bangu', mes: c.p_mes, registros: [] });
        l.registros = l.registros.filter(x => x.nome !== c.p_reg.nome).concat(c.p_reg); return json({ ok: true, registros: l.registros });
      }
      if (/\/gn_comissoes\?/.test(u)) return json([b.linha]);
      if (/gn_banco_horas/.test(u)) return json(bh);
      if (/pgrst\.object/.test(String(q.headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
      return json([]);
    });
    const pg = b.pg = await ctx.newPage(); pg.setDefaultTimeout(4000);
    pg.on('pageerror', e => erros.push(String(e))); pg.on('dialog', d => d.dismiss().catch(() => {}));
    await pg.goto('about:blank'); await pg.goto('file://' + C.pub('gn-checklist.html'));
    await C.esperarApp(pg, ['state'], ['initAppWithLoja', 'renderComissoesFuncs', '_chkMenuIr']);
    await pg.addStyleTag({ content: 'body>div[style*="position:fixed"]:not(#bh-modal):not(#gn-hor),body>div[id^="gate"]{display:none!important}' });
    await pg.evaluate(async () => {
      try { hideLogin(); } catch (e) {}
      LOJA = 'Bangu'; usuarioLogado = { id: 1, nome: 'Gerente Teste', cargo: 'gerente', loja: 'BANGU', permissoes: {} };
      _atualizarPendenciasEssenciais = async () => {}; confirm = () => false; state.data = '2026-12-30'; state.semanaInicio = '';
      try { aplicarPermissaoAbas(); } catch (e) {}
      await loadComissoesData(); _chkMenuAtualizar();
    });
    b.ir = async a => { await pg.evaluate(([a, cel]) => { if (!cel) return _chkMenu.ir(a); _chkMenuIr('equipe'); }, [a, cel]); if (cel) await pg.locator('[data-clm-aba=' + a + ']').first().tap(); await pg.waitForTimeout(400); };
    return b;
  }
  const QUAD = ':is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)';
  const ver = (pg, q) => pg.evaluate(q => { const n = c => c.match(/[\d.]+/g).map(Number), lum = p => { const f = p.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
    return [...document.querySelectorAll(q)].filter(e => e.getClientRects().length).map(e => { const c = getComputedStyle(e), f = n(c.backgroundColor), t = n(c.color), l = [lum(f.slice(0, 3)), lum(t.slice(0, 3))].sort((a, b) => b - a);
      return { k: e.dataset.s || e.title.replace(/.*: /, '').toUpperCase(), cor: c.backgroundColor, cheio: f.length < 4 || f[3] === 1, viva: Math.max(...f.slice(0, 3)) - Math.min(...f.slice(0, 3)), r: +((l[0] + .05) / (l[1] + .05)).toFixed(2), hj: e.classList.contains('hj') ? c.boxShadow : '' }; }); }, q);
  await Promise.all([390, 1366].map(async w => {
    const b = await abrir({ largura: w }), pg = b.pg, n = w + ' px: ', tom = t => pg.evaluate(t => gnTema.escolher(t), t);
    const cores = {};
    for (const [aba, modo] of [['equipe', ''], ['escala', 'semanal'], ['escala', 'mensal']]) {
      await b.ir(aba); if (modo) { await pg.locator('#escala-modo-' + modo).first().click().catch(() => {}); await pg.waitForTimeout(400); }
      const onde = n + aba + (modo ? ' ' + modo : '') + ', ';
      for (const t of ['claro', 'escuro']) { await tom(t); const com = await ver(pg, QUAD); await pg.evaluate(() => { document.getElementById('gn-metal-css').disabled = true; }); const sem = await ver(pg, QUAD); await pg.evaluate(() => { document.getElementById('gn-metal-css').disabled = false; });
        if (modo !== 'mensal' || com.length) check(onde + t + ': igual a antes', com.length > 0 && JSON.stringify(com) === JSON.stringify(sem), [com.length, com[0], sem[0]]); }
      for (const t of ['metal-claro', 'metal-escuro']) { await tom(t); const v = await ver(pg, QUAD); if (!v.length && modo === 'mensal') continue;
        v.forEach(x => { (cores[t + x.k] = cores[t + x.k] || new Set()).add(x.cor); });
        check(onde + t + ': cor cheia, viva e legível em ' + v.length + ' quadrinhos', v.length > 6 && v.every(x => x.cheio && (x.viva > 90 || x.k === 'NÃO TRABALHADO') && x.r >= 4.5), v.filter(x => !(x.cheio && (x.viva > 90 || x.k === 'NÃO TRABALHADO') && x.r >= 4.5)).slice(0, 3));
        if (aba === 'equipe') check(onde + t + ': hoje continua marcado', v.some(x => /inset/.test(x.hj)));
        if (FOTOS) await pg.waitForTimeout(400); if (FOTOS) await pg.screenshot({ path: `${FOTOS}/escala-${aba}-${modo || 'lista'}-${t}-${w}.png` }); }
    }
    await b.ir('equipe'); await tom('metal-escuro');
    check(n + 'o "+ Adicionar" tem luz em volta, também com uma cor só', await pg.evaluate(() => { const e = [...document.querySelectorAll('#dados-grupo-equipe .btn-primary')].find(x => x.getClientRects().length); if (!e) return false; const r = ['', 'laranja', 'loja'].map(d => { gnTema.destaque(d); return getComputedStyle(e).boxShadow; }); gnTema.destaque(''); return r.every(s => /0px 2px 14px/.test(s)); }));
    for (const t of ['metal-claro', 'metal-escuro']) { await tom(t); await pg.waitForTimeout(300); const r = await pg.evaluate(() => ['', 'laranja', 'loja'].map(d => { gnTema.destaque(d); const v = [...document.querySelectorAll('#app .btn-primary,#app [onclick^="_irCompletarCadastro"]')].filter(x => x.getClientRects().length).map(x => getComputedStyle(x).color); gnTema.destaque(''); return [v.length, new Set(v).size]; }));
      check(n + t + ': "+ Adicionar" e "Completar" com a letra da mesma cor', r.every(x => x[0] > 1 && x[1] === 1), r); }
    await pg.locator('#func-lista .ce-linha:has-text("Dora")').first().click(); await pg.waitForTimeout(400);
    for (const t of ['metal-claro', 'metal-escuro']) { await tom(t); const v = await ver(pg, '#ce-folha .dia-sel');
      check(n + 'ficha da pessoa, ' + t + ': os 7 dias cheios e legíveis', v.length === 7 && v.every(x => x.cheio && x.r >= 4.5), v); v.forEach(x => (cores[t + x.k] = cores[t + x.k] || new Set()).add(x.cor)); if (FOTOS) await pg.waitForTimeout(400); if (FOTOS) await pg.screenshot({ path: `${FOTOS}/escala-ficha-${t}-${w}.png` }); }
    const dif = (a, b) => { const q = c => c.match(/\d+/g).map(Number), x = q(a), y = q(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
    for (const t of ['metal-claro', 'metal-escuro']) { const c = Object.keys(cores).filter(k => k.startsWith(t)).map(k => [k.slice(t.length), [...cores[k]]]), de = k => (c.find(x => x[0] === k) || [0, ['0,0,0']])[1][0];
      check(n + t + ': ' + c.length + ' situações, cada uma com a mesma cor na Equipe, na Escala e na ficha', c.length >= 10 && c.every(x => x[1].length === 1), c.filter(x => x[1].length !== 1));
      const P5 = ['PRESENTE', 'FOLGA', 'FÉRIAS', 'FALTA', 'ATESTADO', 'BANCO DE HORAS', 'SUSPENSÃO'], perto = []; P5.forEach((a, i) => P5.slice(i + 1).forEach(z => { if (dif(de(a), de(z)) < 48) perto.push(a + ' × ' + z + ' ' + Math.round(dif(de(a), de(z)))); }));
      check(n + t + ': trabalha, folga, férias, falta, atestado, banco e suspensão se distinguem pela cor', !perto.length, perto); }
    check(n + 'trocar de tom e andar pelas telas não grava nada', !b.grava.length && !b.banco.length, b.grava);
    await b.ctx.close();
  }));
  check('nenhum erro na página', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
