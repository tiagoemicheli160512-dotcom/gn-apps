// Check-list › Equipe no celular: uma linha por pessoa e a ficha por cima (gn-chk-equipe.js, 31/12/2026).
// Pedido do Tiago: os horários passavam da borda e a tela estava confusa; "sem quebrar nada". Cobra:
//  - a lista mostra como a pessoa está hoje e os 7 dias; busca e filtro por função;
//  - nada passa da borda em 320 e 360 px, em nenhuma das três partes da ficha;
//  - a ficha tem TODOS os campos do cartão do computador, cada um numa parte só;
//  - as mesmas edições gravam exatamente o mesmo que na tela antiga;
//  - o que se digita não se perde ao trocar de parte, fechar ou passar para o vizinho;
//  - + Adicionar e Completar abrem no Cadastro; trava que abre o cartão no lugar continua igual;
//  - ✕, toque fora e voltar do celular; computador e gn_ck_equipe = 'antigo' como antes.
// Contraprova: ARQ_CHK=<gn-checklist.html antigo, dentro de public/> falha.
const C = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || C.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const P = 'PRESENTE', F = 'FOLGA', HOJE = '2026-12-30', SEM = 51;
const h = (e, s) => ({ entrada: e, saida: s }), V = h('', ''), A = h('08:00', '17:00'), B = h('14:40', '23:00');
const pes = (id, nome, setor, hh, dias, x) => ({ id, nome, setor, tipo: 'CLT / MENSALISTA', turno: '', horario: '', sexo: 'F', dias, horario_dias: dias.map(d => d === F ? V : hh), inicio_contrato: '2025-01-10', ...x });
const equipe = () => JSON.parse(JSON.stringify([
  pes(0, 'Carla Modelo Dias', 'Salão', B, [P, 'FALTA', F, P, P, P, F]),
  pes(1, 'Ana Teste Souza', 'Cozinha', A, [P, F, P, P, 'MEIO TURNO', P, F]),
  pes(2, 'Bruno Exemplo Lima', 'Salão', A, [F, F, P, P, P, P, P]),
  pes(3, 'Dora', '', A, [F, P, P, P, P, P, F]),
  { id: 4, nome: '', tipo: 'CLT / MENSALISTA', setor: '', dias: Array(7).fill(P) },
]));

(async () => {
  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = [];
  async function abrir({ largura = 360, modo = 'novo' } = {}) {
    const cel = largura < 768;
    const ctx = await browser.newContext({ viewport: { width: largura, height: 740 }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await C.fixarRelogio(ctx, HOJE + 'T10:00:00-03:00');
    await ctx.addInitScript(m => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_ck_folha', 'novo'); localStorage.setItem('gn_ck_equipe', m); localStorage.setItem('gn_cl_menu', 'novo'); } catch (e) {} }, modo);
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    const b = { ctx, linha: { rev: 1, all_data: { [SEM - 1]: { funcs: equipe(), brutos: Array(7).fill(0) }, [SEM]: { funcs: equipe(), brutos: Array(7).fill(0) } } } };
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = q.url(), json = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/rpc\/gn_comissoes_gravar/.test(u)) { const c = q.postDataJSON(); if (c.p_rev !== b.linha.rev) return json({ ok: false, rev: null }); Object.assign(b.linha.all_data, c.p_mudou); b.linha.rev++; return json({ ok: true, rev: b.linha.rev }); }
      if (/\/gn_comissoes\?/.test(u)) return json([b.linha]);
      if (/pgrst\.object/.test(String(q.headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
      return json([]);
    });
    const pg = b.pg = await ctx.newPage(); pg.setDefaultTimeout(4000);
    pg.on('pageerror', e => erros.push(String(e))); pg.on('dialog', d => d.dismiss().catch(() => {}));
    await pg.goto('about:blank'); await pg.goto('file://' + CHK);
    await C.esperarApp(pg, ['state'], ['initAppWithLoja', 'renderComissoesFuncs', '_chkMenuIr']);
    await pg.addStyleTag({ content: 'body>div[style*="position:fixed"]:not(#bh-modal):not(#gn-hor),body>div[id^="gate"]{display:none!important}' });
    await pg.evaluate(async () => {
      try { hideLogin(); } catch (e) {}
      LOJA = 'Bangu'; usuarioLogado = { id: 1, nome: 'Gerente Teste', cargo: 'gerente', loja: 'BANGU', permissoes: {} };
      _atualizarPendenciasEssenciais = async () => {}; confirm = () => false;
      state.data = '2026-12-30'; state.semanaInicio = '';
      try { aplicarPermissaoAbas(); } catch (e) {}
      await loadComissoesData(); document.getElementById('dados-grupo-equipe').open = true;
    });
    if (cel) { await pg.evaluate(() => _chkMenuIr('equipe')); await pg.locator('[data-clm-aba=equipe]').tap(); }
    b.espera = ms => pg.waitForTimeout(ms || 200);
    b.toque = async s => { await pg.locator(s).first().tap().catch(e => console.log('  (toque ' + s + ': ' + String(e).split('\n')[0] + ')')); await b.espera(); };
    b.pessoa = i => b.toque(`#cf-${i} .ce-linha`);
    b.folha = () => pg.evaluate(() => { const f = document.getElementById('ce-folha'); return f && f.classList.contains('on') ? { tit: f.querySelector('.tit b').textContent, parte: f.getAttribute('data-parte') } : null; });
    b.mudar = (sel, v) => pg.locator(sel).first().evaluate((e, v) => { e.focus(); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); if (e.isConnected) e.blur(); }, v).catch(e => console.log('  (mudar ' + sel + ': ' + String(e).split('\n')[0] + ')'));
    b.ate = async fn => { for (let i = 0; i < 50; i++) { if (await fn()) return true; await b.espera(100); } return false; };
    b.f = i => b.linha.all_data[SEM].funcs[i];
    return b;
  }
  // Tudo o que dá para tocar ou preencher num cartão, pelo que ele chama.
  const campos = (pg, sel) => pg.evaluate(sel => [...document.querySelectorAll(`${sel} :is(input,select,button)`)].filter(e => !e.closest('.ce-linha')).map(e => (e.getAttribute('onchange') || e.getAttribute('onblur') || e.getAttribute('onclick') || '')).filter(Boolean).sort(), sel);

  // ── lista
  let b = await abrir(), pg = b.pg;
  const l = await pg.locator('#func-lista .ce-linha').allInnerTexts();
  check('uma linha por pessoa, em ordem alfabética', l.length === 4 && /^Ana/.test(l[0]) && /^Dora/.test(l[3]), l);
  check('diz como cada um está hoje', /Hoje 08:00–17:00/.test(l[0]) && /Folga hoje/.test(l[2]), l);
  check('avisa o cadastro incompleto na linha', /Falta/.test(l[3]), l[3]);
  const st = await pg.locator('#cf-0 .ce-st i').allInnerTexts();
  check('a semana inteira em 7 quadradinhos, com falta e folga', st.length === 7 && /✕/.test(st[1]) && /FG/.test(st[2]) && /✓/.test(st[0]), st);
  check('resumo de hoje', /3 trabalham, 1 de folga/.test(await pg.locator('#ce-res').innerText()), await pg.locator('#ce-res').innerText());
  await pg.locator('#ce-busca').fill('BRÚNO'); await b.espera();
  check('busca pelo nome, sem ligar para acento', (await pg.locator('#func-lista .ce-linha:visible').count()) === 1);
  await pg.locator('#ce-busca').fill('');
  await b.toque('.func-filtro-chip[data-setor="Salão"]');
  check('filtro por função continua', (await pg.locator('#func-lista .ce-linha:visible').count()) === 2);
  await b.toque('.func-filtro-chip[data-setor=""]');

  // ── ficha: completa e dentro da borda
  await b.pessoa(0);
  check('tocar abre a ficha por cima, na Semana', JSON.stringify(await b.folha()) === '{"tit":"Carla Modelo Dias","parte":"S"}', await b.folha());
  const novos = await campos(pg, '#ce-folha .gav');
  const pc = await abrir({ largura: 1200 });
  await pc.pg.evaluate(() => toggleComissoesFunc(0));
  const antigos = await campos(pc.pg, '#cf-0');
  check('a ficha tem os mesmos campos e botões do computador', antigos.length > 30 && JSON.stringify(novos) === JSON.stringify(antigos), { n: novos.length, a: antigos.length });
  check('computador: abre no lugar, sem folha e sem busca', !(await pc.folha()) && !(await pc.pg.locator('#ce-busca').isVisible().catch(() => false)) && await pc.pg.locator('#cf-0 .cf-nome').isVisible());
  await pc.ctx.close();
  const visiveis = {};
  for (const largura of [360, 320]) {
    if (largura === 320) { await pg.setViewportSize({ width: 320, height: 640 }); }
    for (const parte of ['S', 'C', 'P']) {
      await b.toque(`#ce-folha [data-ce="${parte}"]`);
      const m = await pg.evaluate(() => { const g = document.querySelector('#ce-folha .gav'), v = [...g.querySelectorAll('input,select,button')].filter(e => e.offsetParent && !e.closest('.ce-linha')); return { rola: g.scrollWidth - g.clientWidth, pag: document.documentElement.scrollWidth - innerWidth, fora: v.filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + .5; }).length, v: v.map(e => e.getAttribute('onchange') || e.getAttribute('onblur') || e.getAttribute('onclick') || '') }; });
      check(`${largura} px, parte ${parte}: nada passa da borda`, m.rola <= 1 && m.pag <= 0 && m.fora === 0 && m.v.length > 0, { ...m, v: m.v.length });
      if (largura === 360) visiveis[parte] = m.v;
    }
  }
  await pg.setViewportSize({ width: 360, height: 740 });
  const junto = [...visiveis.S, ...visiveis.C, ...visiveis.P].filter(Boolean);
  const semHorario = antigos.filter(a => !junto.includes(a));
  check('cada campo aparece numa parte só', new Set(junto).size === junto.length, junto.filter((x, i) => junto.indexOf(x) !== i));
  check('só fica escondido o horário de dia de folga', semHorario.length === 4 && semHorario.every(a => /HorarioDia\(0,(2|6),/.test(a)), semHorario);
  await b.toque('#ce-folha [data-ce="S"]');
  const dia = await pg.evaluate(() => [0, 1, 2, 3, 4, 5, 6].map(d => { const q = s => document.querySelector('#ce-folha ' + s); const a = q(`[onchange="updComissoesDia(0,${d},this)"]`).getBoundingClientRect(), e = q(`.cf-hd-d:nth-child(${d + 1})`).getBoundingClientRect(); return Math.abs(a.top + a.height / 2 - e.top - e.height / 2) < 8 && e.left >= a.right - 1 && a.height >= 44; }));
  check('cada dia numa linha: situação ao lado do horário do mesmo dia', dia.every(Boolean), dia);
  check('a situação vem por extenso', /Presente/.test(await pg.locator('#ce-folha .dia-sel').first().locator('option:checked').innerText()));

  // ── gravação
  await b.mudar('#ce-folha [onchange="updComissoesDia(0,1,this)"]', 'ATESTADO'); await b.espera();
  check('mudar a situação redesenha sem fechar a ficha', (await b.folha() || {}).tit === 'Carla Modelo Dias');
  await b.mudar(`#ce-folha [onchange*="updComissoesHorarioDia(0,3,'saida'"]`, '22:00'); await b.espera();
  check('mudou o horário: a pergunta "até quando" aparece na Semana', await pg.locator('#ce-folha [data-hor-faixa]').isVisible().catch(() => false));
  await b.mudar('#ce-folha [onchange="updComissoesDia(0,2,this)"]', 'PRESENTE'); await b.espera();
  check('deixou de ser folga: os campos de horário aparecem', await pg.locator(`#ce-folha [onchange*="updComissoesHorarioDia(0,2,'entrada'"]`).isVisible());
  await b.toque('#ce-folha [data-ce="C"]');
  await b.mudar('#ce-folha [onchange="updComissoesTurno(0,this.value)"]', 'NOITE');
  await pg.locator('#ce-folha [onblur="updComissoesHorario(0,this.value)"]').fill('14:40-23:00');
  await b.toque('#ce-folha [data-ce="S"]');   // sem sair do campo antes
  check('o digitado fica ao trocar de parte', await pg.evaluate(() => comissoesWD.funcs[0].horario === '14:40-23:00'));
  await b.toque('#ce-folha [data-ce="C"]');
  await pg.locator('#ce-folha .cf-nome').fill('Carla Modelo Dias Reis');
  await b.toque('#ce-folha [data-rhf="x"]');
  check('o nome digitado fica ao fechar, e a ficha fecha', !(await b.folha()) && await pg.evaluate(() => comissoesWD.funcs[0].nome === 'Carla Modelo Dias Reis'));
  check('a linha da lista já mostra o novo', /Carla Modelo Dias Reis/.test(await pg.locator('#cf-0 .ce-linha').innerText()) && /AT/.test(await pg.locator('#cf-0 .ce-st i').nth(1).innerText()));
  check('grava no banco', await b.ate(() => b.f(0).nome === 'Carla Modelo Dias Reis' && b.f(0).horario === '14:40-23:00'), b.f(0));
  // a mesma sequência na tela antiga
  const v = await abrir({ modo: 'antigo' });
  check("gn_ck_equipe = 'antigo': tela de antes", !(await v.pg.locator('.ce-linha:visible').count()) && await v.pg.locator('#cf-0 .cf-nome').isVisible());
  await v.pg.evaluate(() => toggleComissoesFunc(0));
  await v.mudar('#cf-0 [onchange="updComissoesDia(0,1,this)"]', 'ATESTADO'); await v.mudar(`#cf-0 [onchange*="updComissoesHorarioDia(0,3,'saida'"]`, '22:00'); await v.mudar('#cf-0 [onchange="updComissoesDia(0,2,this)"]', 'PRESENTE');
  await v.mudar('#cf-0 [onchange="updComissoesTurno(0,this.value)"]', 'NOITE'); await v.mudar('#cf-0 [onblur="updComissoesHorario(0,this.value)"]', '14:40-23:00'); await v.mudar('#cf-0 .cf-nome', 'Carla Modelo Dias Reis');
  await v.ate(() => v.f(0).nome === 'Carla Modelo Dias Reis' && v.f(0).horario === '14:40-23:00');
  const limpo = x => JSON.stringify(x.linha.all_data[SEM].funcs);
  check('as duas telas gravaram exatamente o mesmo', limpo(b) === limpo(v), { novo: b.f(0), antigo: v.f(0) });
  await v.ctx.close();

  // ── vizinho, voltar, adicionar, completar, excluir
  await b.pessoa(1); await b.toque('#ce-folha [data-rhf="1"]');
  check('› passa para o próximo sem fechar', (await b.folha() || {}).tit === 'Bruno Exemplo Lima', await b.folha());
  await b.toque('#ce-folha [data-ce="C"]'); await b.toque('#ce-folha .cf-nome');
  check('tocar no nome, na ficha, não fecha nada', !!(await b.folha()));
  await pg.goBack().catch(() => {}); await b.espera(400);
  check('o voltar do celular fecha a ficha e fica no app', !(await b.folha()) && await pg.locator('#func-lista').isVisible());
  await b.pessoa(3); await pg.touchscreen.tap(180, 12); await b.espera();
  check('toque fora fecha', !(await b.folha()));
  await b.toque('#cadastro-incompleto-card button');
  check('"Completar" abre direto no Cadastro da pessoa', JSON.stringify(await b.folha()) === '{"tit":"Dora","parte":"C"}', await b.folha());
  await b.toque('#ce-folha [data-rhf="x"]');
  await b.toque('#dados-grupo-equipe .btn-primary');
  check('"+ Adicionar" abre a ficha nova no Cadastro, com o nome para digitar', JSON.stringify(await b.folha()) === '{"tit":"Pessoa nova","parte":"C"}' && await pg.locator('#ce-folha .cf-nome').isVisible(), await b.folha());
  await pg.locator('#ce-folha .cf-nome').fill('Edu Novo Teste'); await b.toque('#ce-folha [data-rhf="x"]');
  check('a pessoa nova entra na lista e no banco', /Edu Novo Teste/.test((await pg.locator('#func-lista .ce-linha').allInnerTexts()).join()) && await b.ate(() => b.linha.all_data[SEM].funcs.some(f => f.nome === 'Edu Novo Teste')));
  await pg.evaluate(() => { comissoesExpanded[2] = true; renderComissoesFuncs(); }); await b.espera();
  check('cartão aberto por trava: no lugar, com tudo à vista e sem folha', !(await b.folha()) && await pg.locator('#cf-2 .cf-nome').isVisible() && await pg.locator('#cf-2 .dia-sel').first().isVisible() && await pg.locator('#cf-2 [onclick*="_abrirFotoFunc"]').first().isVisible());
  check('…e também não passa da borda', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await pg.locator('#cf-2 .cf-seta').tap(); await b.espera();
  check('…e recolhe com um toque', await pg.locator('#cf-2 .ce-linha').isVisible());
  await b.pessoa(2); await b.toque('#ce-folha [data-ce="C"]'); await pg.evaluate(() => _removeComissoesFuncConfirmado(2, 'Bruno Exemplo Lima', 'ERRO_CADASTRO')); await b.espera(500);
  check('excluído: a ficha fecha e a pessoa sai da lista', !(await b.folha()) && !/Bruno/.test((await pg.locator('#func-lista .ce-linha').allInnerTexts()).join()));
  await b.ctx.close();

  check('nenhum erro na página', erros.length === 0, erros);
  await browser.close();
  console.log(`${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
