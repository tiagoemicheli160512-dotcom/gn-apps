// Check-list › Escala no celular: dia, semana e mês sem cortar nada (gn-chk-escala.js, 31/12/2026).
// Pedido do Tiago: sábado e domingo ficavam para fora da tela. Só mostra, nada grava. Cobra:
//  - dia por função, com quantas pessoas em cada dia, quem não trabalha e a loja fechada;
//  - 320 e 360 px: nada passa da borda nem corta, nos três modos;
//  - semana e mês com a MESMA situação da tabela antiga, pessoa por pessoa;
//  - ‹ › olha outra semana sem mudar a semana aberta e sem gravar; sem internet avisa em vez de vazio;
//  - Relatório e Salários por setor continuam; computador e gn_ck_escala = 'antigo' como antes.
// Contraprova: ARQ_CHK=<gn-checklist.html antigo, dentro de public/> falha.
const C = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || C.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const P = 'PRESENTE', F = 'FOLGA', HOJE = '2026-12-30', SEM = 51;
const h = (e, s) => ({ entrada: e, saida: s }), V = h('', ''), A = h('08:00', '17:00'), B = h('15:00', '00:00');
const pes = (id, nome, setor, hh, dias, x) => ({ id, nome, setor, tipo: 'CLT / MENSALISTA', turno: '', horario: '', sexo: 'F', dias, horario_dias: dias.map(d => d === F ? V : hh), inicio_contrato: '2025-01-10', ...x });
const equipe = () => JSON.parse(JSON.stringify([
  pes(0, 'Carla Modelo Dias', 'Salão', B, [P, 'FALTA', F, P, P, P, F]),
  pes(1, 'Ana Teste Souza', 'Cozinha', A, [P, F, P, P, 'MEIO TURNO', P, F]),
  pes(2, 'Bruno Exemplo Lima', 'Salão', A, [F, F, P, P, P, P, P]),
  { ...pes(3, 'Dora', '', V, [F, F, P, P, P, P, F]), horario: '10:00-18:00' },
  { id: 4, nome: '', tipo: 'CLT / MENSALISTA', setor: '', dias: Array(7).fill(P) },
]));
const passada = () => [...equipe().slice(0, 4), pes(7, 'Saiu Antes Teste', 'ASG', A, [P, P, F, P, P, P, F])];

(async () => {
  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = [];
  async function abrir({ largura = 360, modo = 'novo' } = {}) {
    const cel = largura < 768;
    const ctx = await browser.newContext({ viewport: { width: largura, height: 740 }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await C.fixarRelogio(ctx, HOJE + 'T10:00:00-03:00');
    await ctx.addInitScript(m => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_ck_folha', 'novo'); localStorage.setItem('gn_ck_escala', m); localStorage.setItem('gn_cl_menu', 'novo'); } catch (e) {} }, modo);
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    const b = { ctx, grav: 0, linha: { rev: 1, all_data: { [SEM - 1]: { funcs: passada(), brutos: Array(7).fill(0) }, [SEM]: { funcs: equipe(), brutos: Array(7).fill(0) } } } };
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = q.url(), json = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/rpc\/gn_comissoes_gravar/.test(u)) { b.grav++; const c = q.postDataJSON(); if (c.p_rev !== b.linha.rev) return json({ ok: false, rev: null }); Object.assign(b.linha.all_data, c.p_mudou); b.linha.rev++; return json({ ok: true, rev: b.linha.rev }); }
      if (q.method() !== 'GET' && /gn_comissoes/.test(u)) b.grav++;
      if (b.cai && /\/gn_comissoes\?/.test(u)) return r.abort();
      if (/\/gn_lojas_fechadas/.test(u)) return json([{ data: '2027-01-01', loja_slug: '*' }]);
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
      await loadComissoesData(); 
    });
    if (cel) { await pg.evaluate(() => _chkMenuIr('equipe')); await pg.locator('[data-clm-aba=escala]').tap(); } else await pg.evaluate(() => switchTab('escala'));
    await pg.waitForTimeout(300);
    b.espera = ms => pg.waitForTimeout(ms || 200);
    b.toque = async s => { await pg.locator(s).first().tap().catch(e => console.log('  (toque ' + s + ': ' + String(e).split('\n')[0] + ')')); await b.espera(); };
    b.txt = () => pg.locator('#escala-container').innerText();
    b.sobra = () => pg.evaluate(() => { const c = document.getElementById('escala-container'); return { pag: document.documentElement.scrollWidth - innerWidth, fora: [...c.querySelectorAll('i,button,b,span,select')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth + .5); }).length, corta: [...c.querySelectorAll('i,.es-dias button')].filter(e => e.scrollWidth > e.clientWidth + 1).length }; });
    return b;
  }

  // ── dia
  let b = await abrir(), pg = b.pg, t = await b.txt();
  check('abre no dia de hoje, por função', await pg.locator('.es-dias [aria-pressed="true"]').innerText().then(x => /Qua/.test(x) && /30/.test(x)) && /Salão[\s\S]*1 de 2[\s\S]*Cozinha[\s\S]*1 de 1/.test(t), t);
  const pessoasDia = await pg.locator('.es-dias button').allInnerTexts();
  check('cada dia diz quantas pessoas trabalham', [3, 1, 3, 5].every((n, d) => new RegExp('\\b' + n + ' 👤').test(pessoasDia[d])), pessoasDia);
  check('loja fechada aparece no dia', /🚫/.test(pessoasDia[4]) && !/🚫/.test(pessoasDia[3]), pessoasDia[4]);
  check('horário do dia; sem ele, diz que é o do contrato', /Bruno Exemplo Lima\s*08:00–17:00/.test(t) && /Dora\s*contrato 10:00-18:00/.test(t), t);
  check('quem não trabalha vem no fim, com o motivo', /Não trabalham neste dia[\s\S]*Carla Modelo Dias\s*Folga/.test(t), t);
  await b.toque('[data-dia="1"]'); t = await b.txt();
  check('troca o dia com um toque: falta e folga', /Carla Modelo Dias\s*Falta/.test(t) && /Ana Teste Souza\s*Folga/.test(t) && /Ninguém neste dia/.test(t), t);

  // ── cabe na tela, nos três modos
  for (const largura of [360, 320]) {
    await pg.setViewportSize({ width: largura, height: 700 });
    for (const m of ['diaria', 'semanal', 'mensal']) { await b.toque('#escala-modo-' + m); await b.espera(200); const s = await b.sobra(); check(`${largura} px, ${m}: nada passa da borda nem corta`, s.pag <= 0 && !s.fora && !s.corta, s); }
  }
  await pg.setViewportSize({ width: 360, height: 740 });

  // ── os mesmos números da tela antiga
  const v = await abrir({ modo: 'antigo' });
  check("gn_ck_escala = 'antigo': tela de antes, na semana", !(await v.pg.locator('.es-nav').count()) && await v.pg.locator('#escala-container table').first().isVisible() && await v.pg.locator('#escala-filtro-btn').isVisible());
  const tab = x => x.pg.evaluate(() => [...document.querySelectorAll('#escala-container tbody tr')].map(r => [r.cells[0].querySelector('div').textContent.trim(), [...r.cells].slice(1, 8).map(c => c.querySelector('span').textContent).join(' ')]).filter(l => l[0]).sort());
  const semA = await tab(v);
  await b.toque('#escala-modo-semanal');
  const semN = await pg.evaluate(() => [...document.querySelectorAll('.es-p')].map(p => [p.querySelector('b').textContent, [...p.querySelectorAll('i')].map(i => i.className === 'p' ? 'P' : i.textContent).join(' ')]).sort());
  const norm = l => JSON.stringify(l.map(([n, d]) => [n, d.split(' ').map(x => /^(P|MT|✓|½)$/.test(x) ? 'P' : /^(F|FT|FA|✕)$/.test(x) ? '✕' : x).join(' ')]));
  check('semana: a mesma situação dos 7 dias de cada pessoa', semA.length === 5 && norm(semA) === norm(semN), { antigo: norm(semA), novo: norm(semN) });
  const carla = await pg.locator('.es-p', { hasText: 'Carla' }).innerText();
  check('semana: o horário inteiro no quadradinho, também de quem sai à meia-noite, e o total (31/12/2026)', /15:00\s*00:00/.test(carla) && /40h/.test(carla), carla);
  await v.pg.evaluate(() => setEscalaModo('mensal')); await v.espera(500);
  const mesA = await v.pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('#escala-container tbody tr')].filter(r => r.cells.length > 30 && r.cells[0].querySelector('div')).map(r => [r.cells[0].querySelector('div').textContent.trim(), [...r.cells].slice(1, 32).map(c => c.textContent.trim()).join('|')])));
  await b.toque('#escala-modo-mensal'); await b.espera(300);
  const nomes = await pg.locator('#es-quem option').allInnerTexts();
  check('mês: todas as pessoas na lista, em ordem', JSON.stringify(nomes) === JSON.stringify(['Ana Teste Souza', 'Bruno Exemplo Lima', 'Carla Modelo Dias', 'Dora', 'Saiu Antes Teste']), nomes);
  const difs = [];
  for (const n of nomes) {
    await pg.selectOption('#es-quem', n); await b.espera(150);
    const novo = await pg.evaluate(() => [...document.querySelectorAll('.es-7.sem i')].map(i => i.innerText.split('\n').pop().trim()));
    const ant = (mesA[n] || '').split('|');
    novo.forEach((x, d) => { const a = ant[d]; if (!(x === a || (x === '✓' && a === 'P') || (x === '✕' && /^(F|FT|FA|✕)$/.test(a)))) difs.push([n, d + 1, x, a]); });
    if (novo.length !== 31) difs.push([n, novo.length]);
  }
  check('mês: os 31 dias de cada pessoa iguais aos da tabela antiga', difs.length === 0, difs);
  await pg.selectOption('#es-quem', 'Carla Modelo Dias'); await b.espera(); t = await b.txt();
  check('mês: soma dias, folgas e faltas', /6 dias de trabalho/.test(t) && /3 folgas/.test(t) && /2 faltas/.test(t), t.slice(-160));
  check('mês: o dia 1 cai no dia certo da semana (terça)', await pg.evaluate(() => { const c = [...document.querySelector('.es-7.sem').children]; return (c.findIndex(e => e.tagName === 'I') - 7) === 1; }));
  // Bangu, 31/12: escrita "ACAROLINA" em duas semanas, a mesma pessoa aparecia em duas linhas, cada uma com metade do mês.
  const mudou = await pg.evaluate(async () => {
    const guarda = escalaAllData, c = JSON.parse(JSON.stringify(guarda)), w = c['50'].funcs;
    w[0].nome = 'Carlinha'; w[0]._nomesAnteriores = ['Carla Modelo Dias'];
    w[1].nome = 'Ana T.'; w[1]._nomesAnteriores = ['Bruno Exemplo Lima'];   // nome antigo que hoje é de outra pessoa
    escalaAllData = c; setEscalaModo('mensal'); await new Promise(r => setTimeout(r, 300));
    const nomes = [...document.querySelectorAll('#es-quem option')].map(o => o.textContent), dias = document.querySelector('#escala-container').innerText;
    escalaAllData = guarda; return { nomes, dias };
  });
  check('mês: quem mudou de nome é uma pessoa só, com o mês inteiro', !mudou.nomes.includes('Carlinha') && mudou.nomes.filter(n => n === 'Carla Modelo Dias').length === 1 && /6 dias de trabalho · 2 faltas · 3 folgas/.test(mudou.dias), mudou);
  check('mês: nome antigo que é de outra pessoa não junta', mudou.nomes.includes('Ana T.') && mudou.nomes.filter(n => n === 'Bruno Exemplo Lima').length === 1, mudou.nomes);
  await b.toque('#escala-modo-mensal');
  await b.toque('[data-es="1"]');
  check('mês: › vai para janeiro de 2027', /Janeiro de 2027/i.test(await b.txt()));
  await v.ctx.close();

  // ── outra semana só para olhar
  await b.toque('#escala-modo-diaria'); await b.toque('[data-es="0"]');
  await b.toque('[data-es="-1"]'); t = await b.txt();
  check('‹ mostra a semana passada, com quem estava nela', /21\/12 a 27\/12 · a passada/.test(t) && /Saiu Antes Teste/.test(t), t.slice(0, 300));
  await b.toque('[data-es="0"]'); await b.toque('[data-es="1"]'); t = await b.txt();
  check('› mostra a próxima e diz que é previsão', /04\/01 a 10\/01 · a próxima/.test(t) && /previsão/.test(t) && /Ana Teste Souza/.test(t), t.slice(0, 300));
  check('olhar outra semana NÃO muda a semana aberta nem grava nada', await pg.evaluate(() => comissoesWeekIdx === 51 && state.data === '2026-12-30' && comissoesWD.funcs[0].nome === 'Carla Modelo Dias') && b.grav === 0, b.grav);
  await b.toque('[data-es="0"]');
  check('"Voltar para" devolve à semana aberta', /esta semana/.test(await b.txt()));
  await b.toque('[data-es="1"]'); b.cai = true; await pg.evaluate(() => { escalaAllData = null; }); await b.toque('[data-es="1"]'); await b.espera(1500);
  check('sem internet: diz que não leu, não mostra vazio', /Não deu para ler/.test(await b.txt()), await b.txt());
  b.cai = false; await b.toque('[data-es="-1"]'); await b.espera(400);
  check('voltou a internet: lê de novo', /Ana Teste Souza/.test(await b.txt()));

  // ── o resto da aba continua
  check('Relatório à vista', await pg.locator('#tab-escala [onclick="openRelModal(\'escala\')"]').isVisible());
  check('Salários por setor recolhidos num botão', await pg.locator('#es-sal').isVisible() && !(await pg.locator('#card-salarios-setor').isVisible()));
  await b.toque('#es-sal');
  check('…e abrem com um toque', await pg.locator('#card-salarios-setor').isVisible());
  await pg.setViewportSize({ width: 1200, height: 800 }); await b.espera(400);
  check('tela grande: volta a tabela de sempre', await pg.locator('#escala-container .es-nav').count() === 0 && await pg.locator('#escala-dia-pills').isVisible());
  await b.ctx.close();
  const pc = await abrir({ largura: 1200 });
  check('computador: tabela de sempre, na semana', await pc.pg.locator('#escala-container table').first().isVisible() && !(await pc.pg.locator('#es-sal').isVisible().catch(() => false)));
  await pc.ctx.close();

  check('nenhum erro na página', erros.length === 0, erros);
  await browser.close();
  console.log(`${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
