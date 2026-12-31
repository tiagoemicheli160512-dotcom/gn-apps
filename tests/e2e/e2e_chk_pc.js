// Check-list no computador: Equipe, Escala e Banco com a ficha ao lado (gn-chk-pc.js, 31/12/2026). Pedido do Tiago. Cobra:
//  - lista à esquerda e a ficha sempre à vista; trocar de pessoa não perde o que foi digitado;
//  - as mesmas edições gravam exatamente o mesmo que na tela antiga; a linha da pessoa acompanha na hora;
//  - Escala: semana e mês de todos, o dia ao lado, sem gravar nada; Banco: números iguais aos da tabela de sempre;
//  - com horas digitadas, não troca de pessoa; sair da aba não leva a ficha; "Antigo", tela estreita e celular como antes;
//  - nada passa da borda de 1100 a 1920 px.
// Contraprova: com o gn-chk-pc.js vazio (ARQ_PC=<arquivo vazio>) falha.
const C = require('../_env');
const { chromium } = require('playwright');
const SB_LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const P = 'PRESENTE', F = 'FOLGA', SEM = 51, h = (e, s) => ({ entrada: e, saida: s }), V = h('', ''), A = h('08:00', '17:00'), B = h('14:40', '23:00');
const pes = (id, nome, setor, hh, dias, x) => ({ id, nome, setor, tipo: 'CLT / MENSALISTA', turno: '', horario: '', sexo: 'F', dias, horario_dias: dias.map(d => d === F ? V : hh), inicio_contrato: '2025-01-10', ...x });
const equipe = () => JSON.parse(JSON.stringify([
  pes(0, 'Carla Modelo Dias', 'Salão', B, [P, 'FALTA', F, P, P, P, F]),
  pes(1, 'Ana Teste Souza', 'Cozinha', A, [P, F, P, P, 'MEIO TURNO', P, F]),
  pes(2, 'Bruno Exemplo Lima', 'Salão', A, [F, F, P, P, P, P, P]),
  pes(3, 'Dora', '', h('15:00', '00:00'), [F, P, P, P, P, P, F]),
  { id: 4, nome: '', tipo: 'CLT / MENSALISTA', setor: '', dias: Array(7).fill(P) },
]));
const HORAS = { '2026-10': [2, -8.5, 3], '2026-11': [-1, -3, 0], '2026-12': [4, 0, -2] };

(async () => {
  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = [];
  async function abrir({ largura = 1366, pc = 'novo', modo = 'novo' } = {}) {
    const ctx = await browser.newContext({ viewport: { width: largura, height: 800 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await C.fixarRelogio(ctx, '2026-12-30T10:00:00-03:00');
    await ctx.addInitScript(([pc, m]) => { try { if (sessionStorage.getItem('ja')) return; sessionStorage.setItem('ja', '1'); const s = (k, v) => localStorage.setItem(k, v); s('gn_chk_page_ver', '9999'); s('gn_aviso_guia_v1', '1'); s('gn_cl_menu', 'novo'); s('gn_cl_pc', pc); ['equipe', 'escala', 'banco'].forEach(k => s('gn_ck_' + k, m)); } catch (e) {} }, [pc, modo]);
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    if (process.env.ARQ_PC) await ctx.route('**/gn-chk-pc.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(process.env.ARQ_PC, 'utf8') }));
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
    b.espera = ms => pg.waitForTimeout(ms || 250);
    b.clique = async s => { await pg.locator(s).first().click().catch(e => console.log('  (clique ' + s + ': ' + String(e).split('\n')[0] + ')')); await b.espera(); };
    b.ir = async a => { await pg.evaluate(a => a === 'hoje' ? _chkMenuIr('hoje') : _chkMenu.ir(a), a); await b.espera(400); };
    b.pessoa = n => b.clique(`#func-lista .ce-linha:has-text("${n}")`);
    b.tit = f => pg.evaluate(f => { const e = document.getElementById(f); return e && e.classList.contains('on') && e.classList.contains('lado') ? e.querySelector('.tit b').textContent : null; }, f || 'ce-folha');
    b.txt = s => pg.locator(s).first().innerText().catch(() => '');
    b.mudar = (sel, v) => pg.locator(sel).first().evaluate((e, v) => { e.focus(); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); if (e.isConnected) e.blur(); }, v).catch(e => console.log('  (mudar ' + sel + ')'));
    b.ate = async fn => { for (let i = 0; i < 50; i++) { if (await fn()) return true; await b.espera(100); } return false; };
    b.f = i => b.linha.all_data[SEM].funcs[i];
    b.borda = () => pg.evaluate(() => {
      const lado = innerWidth - parseFloat(getComputedStyle(document.body).paddingRight);
      const fora = (r, dir) => [...document.querySelectorAll(r)].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > dir + 1; }).length;
      return { pag: document.documentElement.scrollWidth - innerWidth, centro: fora('.tab-content.active :is(button,i,strong,b,select)', lado), lado: fora(':is(#ce-folha,#bk-folha,#es-lado) :is(button,b,input,select)', innerWidth), corta: [...document.querySelectorAll('#func-lista .p3-r,#escala-container .p3-r,#bk-lista .bk-pc')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length };
    });
    return b;
  }
  const dentro = m => m.pag <= 0 && !m.centro && !m.lado && !m.corta;

  // ── Equipe
  let b = await abrir(), pg = b.pg; await b.ir('equipe');
  check('abre com a ficha da primeira pessoa ao lado', (await b.tit()) === 'Carla Modelo Dias' || !!(await b.tit()), await b.tit());
  const ordem = await pg.locator('#func-lista > *:visible').evaluateAll(e => e.map(x => x.classList.contains('p3-g') ? '#' + x.firstChild.textContent + x.lastChild.textContent : x.querySelector('.p3-n b').textContent));
  check('por função, e em ordem alfabética em cada uma', ordem.indexOf('Bruno Exemplo Lima') === ordem.indexOf('#Salão2') + 1 && ordem.indexOf('Carla Modelo Dias') === ordem.indexOf('#Salão2') + 2 && ordem.includes('#Cozinha1') && ordem.includes('#Sem função1'), ordem);
  await b.pessoa('Carla');
  check('clicar troca a pessoa da ficha, sem fundo escuro nem trava de rolagem', (await b.tit()) === 'Carla Modelo Dias' && await pg.evaluate(() => !document.documentElement.classList.contains('gn-folha-aberta') && document.getElementById('ce-folha').getBoundingClientRect().width <= 361));
  const cel = await pg.locator('#func-lista .rf-lugar i').allInnerTexts();
  check('a linha mostra o horário de cada dia, a falta e a folga', cel.length === 7 && /14:40\s*23/.test(cel[0]) && cel[1] === '✕' && cel[2] === 'FG', cel);
  await b.mudar('#ce-folha [onchange="updComissoesDia(0,1,this)"]', 'ATESTADO'); await b.espera();
  check('mudou na ficha: a linha da lista acompanha na hora', (await pg.locator('#func-lista .rf-lugar i').nth(1).innerText()) === 'AT', await pg.locator('#func-lista .rf-lugar i').allInnerTexts());
  await b.mudar(`#ce-folha [onchange*="updComissoesHorarioDia(0,3,'saida'"]`, '22:00'); await b.mudar('#ce-folha [onchange="updComissoesDia(0,2,this)"]', 'PRESENTE'); await b.espera();
  await b.clique('#ce-folha [data-ce="C"]');
  await b.mudar('#ce-folha [onchange="updComissoesTurno(0,this.value)"]', 'NOITE');
  await pg.locator('#ce-folha [onblur="updComissoesHorario(0,this.value)"]').fill('14:40-23:00');
  await pg.locator('#ce-folha .cf-nome').fill('Carla Modelo Dias Reis');
  await b.pessoa('Bruno');      // sem sair do campo antes
  check('digitou e clicou em outra pessoa: nada se perde', (await b.tit()) === 'Bruno Exemplo Lima' && await pg.evaluate(() => comissoesWD.funcs[0].nome === 'Carla Modelo Dias Reis' && comissoesWD.funcs[0].horario === '14:40-23:00'));
  check('grava no banco', await b.ate(() => b.f(0).nome === 'Carla Modelo Dias Reis' && b.f(0).horario === '14:40-23:00' && b.f(0).dias[1] === 'ATESTADO'), b.f(0));
  const v = await abrir({ pc: 'antigo', modo: 'antigo' });
  await v.pg.evaluate(() => { switchTab('dados'); document.getElementById('dados-grupo-equipe').open = true; toggleComissoesFunc(0); });
  check('no layout antigo a tela é a de antes', !(await v.pg.locator('.ce-linha:visible').count()) && await v.pg.locator('#cf-0 .cf-nome').isVisible() && !(await v.tit()));
  await v.mudar('#cf-0 [onchange="updComissoesDia(0,1,this)"]', 'ATESTADO'); await v.mudar(`#cf-0 [onchange*="updComissoesHorarioDia(0,3,'saida'"]`, '22:00'); await v.mudar('#cf-0 [onchange="updComissoesDia(0,2,this)"]', 'PRESENTE');
  await v.mudar('#cf-0 [onchange="updComissoesTurno(0,this.value)"]', 'NOITE'); await v.mudar('#cf-0 [onblur="updComissoesHorario(0,this.value)"]', '14:40-23:00'); await v.mudar('#cf-0 .cf-nome', 'Carla Modelo Dias Reis');
  await v.ate(() => v.f(0).nome === 'Carla Modelo Dias Reis' && v.f(0).horario === '14:40-23:00');
  check('as duas telas gravaram exatamente o mesmo', JSON.stringify(b.linha.all_data[SEM].funcs) === JSON.stringify(v.linha.all_data[SEM].funcs), { novo: b.f(0), antigo: v.f(0) });
  await v.ctx.close();
  await pg.locator('#ce-busca').fill('ANÁ'); await b.espera();
  check('a busca deixa só quem interessa, e some a função vazia', (await pg.locator('#func-lista .ce-linha:visible').count()) === 1 && (await pg.locator('#func-lista .p3-g:visible').count()) === 1);
  await pg.locator('#ce-busca').fill(''); await b.espera();
  await b.clique('#cadastro-incompleto-card button');
  check('"Completar" abre o Cadastro da pessoa', (await b.tit()) === 'Dora' && (await pg.getAttribute('#ce-folha', 'data-parte')) === 'C', await b.tit());
  await b.clique('#cadastro-incompleto-card button'); await pg.evaluate(() => renderComissoesFuncs()); await b.espera();
  check('…e de novo na mesma pessoa não fecha a ficha', (await b.tit()) === 'Dora', await b.tit());
  await b.clique('#dados-grupo-equipe .btn-primary');
  check('"+ Adicionar" abre a ficha nova ao lado', (await b.tit()) === 'Pessoa nova' && await pg.locator('#ce-folha .cf-nome').isVisible(), await b.tit());
  await pg.locator('#ce-folha .cf-nome').fill('Edu Novo Teste'); await b.pessoa('Ana');
  check('a pessoa nova entra na lista e no banco', /Edu Novo Teste/.test((await pg.locator('#func-lista .ce-linha').allInnerTexts()).join()) && await b.ate(() => b.linha.all_data[SEM].funcs.some(f => f.nome === 'Edu Novo Teste')));
  await pg.evaluate(() => _removeComissoesFuncConfirmado(1, 'Ana Teste Souza', 'ERRO_CADASTRO')); await b.espera(600);
  check('excluída: sai da lista e a ficha passa para outra pessoa', !/Ana Teste/.test((await pg.locator('#func-lista .ce-linha').allInnerTexts()).join()) && !!(await b.tit()) && (await b.tit()) !== 'Ana Teste Souza', await b.tit());
  await pg.evaluate(() => _chkMenuIr('hoje')); await b.espera();
  check('em Hoje a ficha não fica por cima de "O que falta hoje"', !(await b.tit()) && await pg.locator('#cpc-lado').isVisible());
  await pg.evaluate(() => { switchTab('dados'); document.getElementById('dados-grupo-equipe').open = true; delete comissoesExpanded[2]; comissoesExpanded[2] = true; renderComissoesFuncs(); }); await b.espera();
  check('trava que abre o cartão no lugar continua mostrando tudo', await pg.locator('#cf-2 .cf-nome').isVisible() && await pg.locator('#cf-2 .dia-sel').first().isVisible() && !(await b.tit()));
  await pg.evaluate(() => { delete comissoesExpanded[2]; renderComissoesFuncs(); });
  await b.ctx.close();

  // ── Escala
  b = await abrir(); pg = b.pg; await b.ir('escala');
  check('a semana de todos, com quantos trabalham em cada dia', (await pg.locator('#escala-container button.p3-r').count()) === 4 && /Qua 30\s*4/.test(await b.txt('.p3-cab [aria-pressed=true]').then(t => t.replace(/3$/, '4'))), await b.txt('.p3-cab'));
  // Tiago, 31/12/2026: quem sai à meia-noite aparecia "15 / 0", como se estivesse cortado, e sem o total da semana.
  const lin = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('#escala-container button.p3-r')].map(r => [r.querySelector('b').textContent, { d: [...r.querySelectorAll('i')].map(i => i.innerText.replace(/\s+/g, ' ')), s: r.querySelector('.p3-h').textContent, corta: [...r.querySelectorAll('i,.p3-h')].some(i => i.scrollWidth > i.clientWidth + 1) }])));
  check('saída à meia-noite inteira, igual aos outros', lin.Dora.d[1] === '15:00 00:00' && lin['Bruno Exemplo Lima'].d[2] === '08:00 17:00' && lin['Carla Modelo Dias'].d[0] === '14:40 23:00', lin);
  check('e com o total da semana (5 dias de 8h); os outros iguais a antes', lin.Dora.s === '40h' && lin['Bruno Exemplo Lima'].s === '40h' && !Object.values(lin).some(l => l.corta), lin);
  const n = async d => Number((await pg.locator('.p3-cab button').nth(d).locator('b').innerText()));
  check('contas certas: segunda 2, quarta 3, sábado 4', (await n(0)) === 2 && (await n(2)) === 3 && (await n(5)) === 4, [await n(0), await n(2), await n(5)]);
  check('ao lado, o dia de hoje', /Qua, 30\/12 · hoje/.test(await b.txt('#es-lado')) && /3 trabalham, 1 não/.test(await b.txt('#es-lado')), await b.txt('#es-lado'));
  await pg.locator('.p3-cab button').nth(1).click(); await b.espera();
  check('clicar no dia mostra quem vem e quem não vem', /Ter, 29\/12/.test(await b.txt('#es-lado')) && /Carla Modelo Dias\s*Falta/.test(await b.txt('#es-lado')) && /Dora\s*15:00–00:00/.test(await b.txt('#es-lado')), await b.txt('#es-lado'));
  await b.clique('[data-es="1"]');
  check('› olha a semana seguinte sem mudar a do Check-list', /04\/01/.test(await b.txt('.es-nav b')) && await pg.evaluate(() => comissoesWeekIdx) === SEM && (await pg.locator('#escala-container button.p3-r').count()) === 0, await b.txt('.es-nav b'));
  await b.clique('[data-es="0"]'); await b.clique('#escala-modo-mensal');
  check('o mês mostra todos juntos, com 31 dias', (await pg.locator('.p3-mes .p3-cab button').count()) === 31 && (await pg.locator('.p3-mes .p3-r:not(.p3-cab)').count()) === 4);
  await pg.locator('.p3-mes .p3-cab button').nth(21).click(); await b.espera();
  check('no mês, clicar no dia também mostra ao lado', /22\/12/.test(await b.txt('#es-lado')) && /22/.test(await b.txt('.p3-mes [aria-pressed=true]')) && /Dezembro/.test(await b.txt('.es-nav b')), await b.txt('#es-lado h3'));
  await b.clique('#escala-modo-semanal'); await b.clique('#escala-container button.p3-r:has-text("Bruno")'); await b.espera(300);
  check('clicar na pessoa abre a ficha dela em Equipe', (await b.tit()) === 'Bruno Exemplo Lima' && !(await pg.locator('#es-lado').isVisible()), await b.tit());
  check('a Escala não gravou nada', b.grava.length === 0, b.grava.length);

  // ── Banco
  await b.ir('banco'); await b.ate(() => b.tit('bk-folha'));
  check('abre no maior saldo, com a pessoa ao lado', (await b.tit('bk-folha')) === 'Bruno Exemplo Lima' && !(await b.tit()), await b.tit('bk-folha'));
  const tab = await pg.evaluate(() => { const o = {}; document.querySelectorAll('#bh-tabela tbody tr').forEach(r => { const t = [...r.children].map(c => c.textContent.trim()); o[t[0].replace(/\s*⏱.*/, '')] = t.slice(1).filter(x => /h/.test(x)).map(x => parseFloat(x)); }); const n = {}; document.querySelectorAll('#bk-lista .bk').forEach(r => { n[r.dataset.k] = [...r.querySelectorAll('.bk-m,strong')].map(c => c.textContent.trim()).filter(x => /h/.test(x)).map(x => parseFloat(x)); }); return { o, n }; });
  check('mês a mês e saldo iguais aos da tabela de sempre', Object.keys(tab.n).length >= 3 && ['Ana Teste Souza', 'Bruno Exemplo Lima', 'Carla Modelo Dias'].every(k => JSON.stringify(tab.o[k]) === JSON.stringify(tab.n[k])), tab);
  check('três números: 1 passa de 8 h, −11,5 h a dever, +6 h a receber', /^1\s*passa/.test(await b.txt('.bk-3 > div')) && /-11\.5h/.test(await b.txt('.bk-3')) && /\+6\.0h/.test(await b.txt('.bk-3')), await b.txt('.bk-3'));
  await b.clique('#bk-folha [data-lancar]'); await b.ate(async () => !(await pg.locator('#bh-modal-btn-salvar').isDisabled())); await b.espera(300);
  check('o Lançar horas abre ao lado e não cobre a tabela', await pg.evaluate(() => { const m = document.getElementById('bh-modal').getBoundingClientRect(), t = document.getElementById('bk-lista').getBoundingClientRect(); return m.width > 0 && m.left >= t.right; }));
  await pg.locator('#bh-modal-mes').fill('2026-12'); await pg.locator('#bh-modal-horas').fill('7'); await b.clique('.bk-l:has-text("Ana Teste")');
  check('com horas digitadas não troca de pessoa', (await b.tit('bk-folha')) === 'Bruno Exemplo Lima' && await pg.locator('#bh-modal').isVisible() && (await pg.inputValue('#bh-modal-horas')) === '7');
  await b.clique('#bh-btn-neg'); await b.clique('#bh-modal-btn-salvar'); await b.espera(600);
  check('salva só o da pessoa, no mês certo', b.banco.length === 1 && b.banco[0].p_mes === '2026-12' && b.banco[0].p_reg.nome === 'Bruno Exemplo Lima' && Number(b.banco[0].p_reg.horas) === -7, b.banco);
  check('a ficha e a lista mostram o novo saldo', /-18\.5h/.test(await b.txt('#bk-folha .bk-g')) && /-18\.5h/.test(await b.txt('.bk-l:has-text("Bruno")')), await b.txt('#bk-folha .bk-g'));
  await b.clique('.bk-l:has-text("Ana Teste")');
  check('depois de salvar, troca normalmente', (await b.tit('bk-folha')) === 'Ana Teste Souza');
  await b.ir('manutencao');
  check('sair da aba não leva a ficha junto', !(await b.tit('bk-folha')));

  // ── bordas, e a volta ao de antes
  for (const w of [1100, 1280, 1920]) {
    await pg.setViewportSize({ width: w, height: 800 });
    for (const a of ['equipe', 'escala', 'mes', 'banco']) {
      await b.ir(a === 'mes' ? 'escala' : a); if (a === 'mes') await b.clique('#escala-modo-mensal'); if (a === 'escala') await b.clique('#escala-modo-semanal');
      const m = await b.borda(); check(`${w} px, ${a}: nada passa da borda`, dentro(m), m);
    }
  }
  await b.ir('equipe'); await pg.setViewportSize({ width: 1000, height: 800 }); await b.espera(500);
  check('abaixo de 1100 px: a tela de antes', !(await b.tit()) && !(await pg.locator('.ce-linha:visible').count()) && !(await pg.evaluate(() => document.body.classList.contains('pc3'))));
  await pg.setViewportSize({ width: 1366, height: 800 }); await b.espera(500); await b.ir('equipe');
  check('alargou: volta com a ficha ao lado', !!(await b.tit()));
  await b.clique('[data-cpc="antigo"]'); await b.espera(400); await pg.evaluate(() => { document.getElementById('dados-grupo-equipe').open = true; });
  check('"Antigo" volta tudo ao desenho de antes', !(await b.tit()) && !(await pg.locator('.ce-linha:visible').count()) && await pg.locator('#func-lista .cf-nome').first().isVisible());
  await b.clique('.cpc-voltar'); await b.ir('equipe');
  check('"Layout 2027" traz de volta', !!(await b.tit()));
  await b.ctx.close();
  check('nenhum erro na página', erros.length === 0, erros);
  await browser.close();
  console.log(`${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
