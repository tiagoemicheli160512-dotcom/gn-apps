// Check-list › Banco de horas no celular: uma pessoa por linha (gn-chk-banco.js, 31/12/2026).
// Pedido do Tiago, prévia aprovada; "sem quebrar nada". Cobra:
//  - quantas pessoas passam de 8 horas, quando fecha, lista do maior saldo para o menor;
//  - cada mês, saldo, valor e o resumo em dinheiro IGUAIS aos da tabela antiga;
//  - Lançar horas é a janela de sempre: grava só o mês lançado, sem perder os outros; o voltar fecha uma camada por vez;
//  - ciclo encerrado, loja sem ciclo e falha de leitura (número velho nunca fica na tela);
//  - computador e gn_ck_banco = 'antigo' como antes.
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
  { ...pes(3, 'Dora', '', V, [F, F, P, P, P, P, F]), horario: '10:00-18:00' },
  { id: 4, nome: '', tipo: 'CLT / MENSALISTA', setor: '', dias: Array(7).fill(P) },
]));
const passada = () => [...equipe().slice(0, 4), pes(7, 'Saiu Antes Teste', 'ASG', A, [P, P, F, P, P, P, F])];

const BANCO = [
  { mes: 'CONFIG', registros: { periodo_inicio: '2026-03-26', periodo_fim: '2026-09-25', salariosSetor: { 'Salão': 2200, 'Cozinha': 1760 } } },
  { mes: '2026-08', registros: [{ nome: 'Carla Modelo Dias', horas: 9, obs: '' }] },
  { mes: '2026-10', registros: [{ nome: 'Carla Modelo Dias', horas: -8.5, obs: 'saiu mais cedo' }, { nome: 'Ana Teste Souza', horas: 3, obs: '' }] },
  { mes: '2026-11', registros: [{ nome: 'Carla Modelo Dias', horas: -2, obs: '' }, { nome: 'Ana Teste Souza', horas: 6.5, obs: '' }, { nome: 'Bruno Exemplo Lima', horas: 0, obs: '', semBanco: 'FERIAS' }] },
  { mes: '2026-12', registros: [{ nome: 'Bruno Exemplo Lima', horas: 1.5, obs: '' }] },
];

(async () => {
  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = [];
  async function abrir({ largura = 360, modo = 'novo', banco } = {}) {
    const cel = largura < 768;
    const ctx = await browser.newContext({ viewport: { width: largura, height: 740 }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await C.fixarRelogio(ctx, HOJE + 'T10:00:00-03:00');
    await ctx.addInitScript(m => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_ck_folha', 'novo'); localStorage.setItem('gn_ck_banco', m); localStorage.setItem('gn_cl_menu', 'novo'); } catch (e) {} }, modo);
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    const b = { ctx, grav: 0, bh: JSON.parse(JSON.stringify(banco || BANCO)), linha: { rev: 1, all_data: { [SEM - 1]: { funcs: passada(), brutos: Array(7).fill(0) }, [SEM]: { funcs: equipe(), brutos: Array(7).fill(0) } } } };
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = q.url(), json = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/rpc\/gn_comissoes_gravar/.test(u)) { b.grav++; const c = q.postDataJSON(); if (c.p_rev !== b.linha.rev) return json({ ok: false, rev: null }); Object.assign(b.linha.all_data, c.p_mudou); b.linha.rev++; return json({ ok: true, rev: b.linha.rev }); }
      if (q.method() !== 'GET' && /gn_comissoes/.test(u)) b.grav++;
      if (b.cai && /\/gn_comissoes\?/.test(u)) return r.abort();
      if (/\/gn_lojas_fechadas/.test(u)) return json([{ data: '2027-01-01', loja_slug: '*' }]);
      if (/rpc\/gn_banco_lancar/.test(u)) {
        const c = q.postDataJSON(); let l = b.bh.find(x => x.mes === c.p_mes); if (!l) b.bh.push(l = { mes: c.p_mes, registros: [] });
        const k = l.registros.findIndex(x => x.nome === c.p_reg.nome); if (k >= 0) l.registros[k] = c.p_reg; else l.registros.push(c.p_reg);
        b.gravou = (b.gravou || 0) + 1; return json({ ok: true, aplicou: true, registros: l.registros });
      }
      if (/\/gn_banco_horas/.test(u)) {
        if (b.cai) return r.abort();
        return json(b.bh);
      }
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
      await loadComissoesData(); window.confirm = () => false; 
    });
    if (cel) { await pg.evaluate(() => _chkMenuIr('operacao')); await pg.locator('[data-clm-aba=banco]').tap(); } else await pg.evaluate(() => switchTab('banco'));
    await pg.waitForTimeout(300);
    b.ate = async fn => { for (let i = 0; i < 50; i++) { if (await fn()) return true; await b.espera(100); } return false; };
    b.espera = ms => pg.waitForTimeout(ms || 200);
    b.toque = async s => { await pg.locator(s).first().tap().catch(e => console.log('  (toque ' + s + ': ' + String(e).split('\n')[0] + ')')); await b.espera(); };
    b.lista = () => pg.evaluate(() => [...document.querySelectorAll('.bk')].filter(c => c.offsetParent).map(c => [c.dataset.k, c.querySelector('.bk-l strong').textContent]));
    b.folha = () => pg.evaluate(() => { const f = document.getElementById('bk-folha'); return f && f.classList.contains('on') ? f.innerText : null; });
    b.modal = () => pg.locator('#bh-modal').isVisible();
    b.sobra = () => pg.evaluate(() => ({ pag: document.documentElement.scrollWidth - innerWidth, fora: [...document.querySelectorAll('#tab-banco *,#bk-folha *')].filter(e => { const r = e.getBoundingClientRect(); return e.offsetParent && r.width && (r.left < -.5 || r.right > innerWidth + .5); }).length }));
    return b;
  }


  let b = await abrir(), pg = b.pg;
  await b.ate(async () => (await b.lista()).length > 0);
  const l = await b.lista(), topo = await pg.locator('#bk-topo').innerText();
  check('uma pessoa por linha, do maior saldo para o menor', JSON.stringify(l.slice(0, 3)) === JSON.stringify([['Carla Modelo Dias', '-10.5h ⚠️'], ['Ana Teste Souza', '+9.5h ⚠️'], ['Bruno Exemplo Lima', '+1.5h']]), l);
  check('quantas pessoas passam de 8 horas e quando fecha', /^2\s*pessoas passam de 8 horas/.test(topo) && /25\/03\/2027/.test(topo), topo);
  check('diz quem deve e quem tem a receber, com o valor', /deve horas · R\$ 105,00/.test(await pg.locator('.bk').first().innerText()) && /tem horas a receber · R\$ 114,00 \(com os 50%\)/.test(await pg.locator('.bk').nth(1).innerText()), await pg.locator('#bk-lista').innerText());
  check('a tabela larga não aparece', !(await pg.locator('#bh-tabela').isVisible()));
  await pg.locator('#bk-busca').fill('BRÚNO'); await b.espera();
  check('busca sem ligar para acento', (await b.lista()).length === 1); await pg.locator('#bk-busca').fill(''); await b.espera();

  // ── os mesmos números da tabela antiga
  const v = await abrir({ modo: 'antigo' }); await v.ate(() => v.pg.locator('#bh-tabela table').isVisible());
  const tab = await v.pg.evaluate(() => [...document.querySelectorAll('#bh-tabela tbody tr')].map(r => [r.cells[0].childNodes[0].textContent.trim(), [...r.cells].slice(1).map(c => c.textContent.trim())]));
  check("gn_ck_banco = 'antigo': tabela de antes", tab.length === l.length && !(await v.pg.locator('#bk-topo').isVisible()));
  const difs = [];
  for (const [nome, cols] of tab) {
    await b.toque(`.bk[data-k="${nome}"] .bk-l`); await b.espera(150);
    const n = await pg.evaluate(() => ({ s: document.querySelector('#bk-folha .bk-g strong').textContent, m: [...document.querySelectorAll('#bk-folha .bk-ms > div > b')].map(e => e.textContent), v: document.querySelector('#bk-folha .bk-g span').innerText }));
    const meses = cols.slice(0, 6), saldo = cols[6].replace(' ⚠️', '');
    if (JSON.stringify(n.m) !== JSON.stringify(meses) || n.s !== saldo) difs.push([nome, n, cols]);
    const rs = (cols[7].match(/[\d.]+,\d\d/) || [])[0]; if (rs && !n.v.includes(rs)) difs.push([nome, 'valor', n.v, cols[7]]);
    await b.toque('#bk-folha [data-rhf="x"]');
  }
  check('cada mês, saldo e valor iguais aos da tabela antiga', difs.length === 0, difs);
  const res = x => x.pg.locator('#bh-resumo-monetario').evaluate(e => e.textContent.replace(/\s+/g, ' '));
  check('o resumo em dinheiro é o mesmo', await res(b) === await res(v));
  await v.ctx.close();

  // ── a pessoa mês a mês, e o lançamento
  await b.toque('.bk[data-k="Carla Modelo Dias"] .bk-l');
  let f = await b.folha();
  check('tocar abre a pessoa por cima, mês a mês, com a observação', /Carla Modelo Dias/.test(f) && /Salão/.test(f) && /-8\.5h/.test(f) && /saiu mais cedo/.test(f), f);
  for (const largura of [360, 320]) { await pg.setViewportSize({ width: largura, height: 700 }); await b.espera(); const s = await b.sobra(); check(`${largura} px: nada passa da borda`, s.pag <= 0 && !s.fora, s); }
  await pg.setViewportSize({ width: 360, height: 740 });
  await b.toque('[data-lancar]');
  check('Lançar horas abre a janela de sempre, já com a pessoa', await b.modal() && await pg.locator('#bh-modal-func').innerText() === 'Carla Modelo Dias');
  await pg.goBack().catch(() => {}); await b.espera(400);
  check('voltar do celular: fecha só a janela', !(await b.modal()) && !!(await b.folha()));
  await b.toque('[data-lancar]');
  await pg.locator('#bh-modal-mes').fill('2026-12'); await pg.evaluate(() => _bhSetSinal(-1)); await pg.locator('#bh-modal-horas').fill('4'); await pg.locator('#bh-modal-obs').fill('folga a mais');
  await b.toque('#bh-modal-btn-salvar');
  check('grava no banco, só o mês lançado e sem perder os outros', await b.ate(() => b.gravou) && b.gravou === 1 && JSON.stringify(b.bh.find(x => x.mes === '2026-12').registros) === JSON.stringify([{ nome: 'Bruno Exemplo Lima', horas: 1.5, obs: '' }, { nome: 'Carla Modelo Dias', horas: -4, obs: 'folga a mais' }]), b.bh);
  await b.espera(300); f = await b.folha();
  check('a ficha continua aberta, com o saldo novo', !!f && /-14\.5h/.test(f) && /folga a mais/.test(f), f);
  await b.toque('#bk-folha [data-rhf="1"]');
  check('› passa para a próxima pessoa', /Ana Teste Souza/.test(await b.folha() || ''));
  await pg.goBack().catch(() => {}); await b.espera(400);
  check('o voltar fecha a ficha e fica no app', !(await b.folha()) && (await b.lista()).length > 0);

  // ── dinheiro, ciclo e ciclo encerrado
  check('resumo em dinheiro recolhido num botão', !(await pg.locator('#bh-resumo-monetario').isVisible()));
  await b.toque('#bk-din'); check('…e abre com um toque', await pg.locator('#bh-resumo-monetario').isVisible());
  await b.toque('[data-regra]'); check('"Como funciona o ciclo" mostra a explicação de sempre', await pg.locator('#bh-ciclo-info').isVisible());
  check('Relatório, Atualizar e Relatório por funcionário à vista', await pg.locator('#tab-banco [onclick="openRelModal(\'banco\')"]').isVisible() && await pg.locator('#tab-banco [onclick="carregarBancoHoras(true)"]').isVisible() && await pg.locator('#tab-banco [onclick="abrirRelatorioBancoHoras()"]').isVisible());
  await pg.locator('#bh-ciclo-sel button').nth(1).tap(); await b.espera(300);
  const enc = await b.lista();
  check('ciclo anterior: a lista passa a ser a dele', enc.length > 0 && enc.some(x => x[0] === 'Carla Modelo Dias' && /\+9\.0h/.test(x[1])) && /26\/03\/2026/.test(await pg.locator('#bk-topo').innerText()), enc);
  await b.toque('.bk[data-k="Carla Modelo Dias"] .bk-l');
  const podeLancar = await pg.evaluate(() => !_bhContexto().somenteLeitura);
  check('ciclo encerrado é só consulta: sem o botão de lançar', (await pg.locator('#bk-folha [data-lancar]').count() > 0) === podeLancar && (podeLancar || /só consulta/.test(await b.folha())), { podeLancar });
  await b.toque('#bk-folha [data-rhf="x"]');

  // ── falha não fica escondida atrás de número velho
  b.cai = true; await pg.evaluate(() => carregarBancoHoras(true)); await b.espera(500);
  check('não leu o banco: aparece a falha, e a lista velha some', await pg.locator('#bh-tabela').isVisible() && /Falha ao carregar/.test(await pg.locator('#bh-tabela').innerText()) && (await b.lista()).length === 0);
  b.cai = false; await pg.evaluate(() => carregarBancoHoras(true)); await b.espera(300);
  check('voltou: a lista volta', (await b.lista()).length > 0);
  await pg.setViewportSize({ width: 1200, height: 800 }); await b.espera(400);
  check('tela grande: volta a tabela de sempre', await pg.locator('#bh-tabela table').isVisible() && !(await pg.locator('#bk-topo').isVisible()));
  await b.ctx.close();

  const s = await abrir({ banco: [] }); await s.espera(400);
  check('loja sem ciclo: o cadastro do início continua à vista', await s.pg.locator('#bh-ciclo-setup').isVisible() && !(await s.pg.locator('#bk-topo').isVisible()));
  await s.ctx.close();

  check('nenhum erro na página', erros.length === 0, erros);
  await browser.close();
  console.log(`${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
