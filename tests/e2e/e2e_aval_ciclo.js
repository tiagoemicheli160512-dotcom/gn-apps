// Avaliações de funcionários a cada 90 dias (17/12/2026, gn-aval-acesso.js): passou de 90 dias
// da última (ou de 90 dias de casa, sem nenhuma), a Home pede nova avaliação com prazo de 1 mês
// (nunca antes de 16/01/2027). Passou do prazo com menos de 50% da equipe em dia → fecha os apps
// pra gerente e sub; libera com 50%. Porta = app Avaliações. Supervisão, Maglia e falha de rede
// não travam.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const pub = f => CAMINHOS.pub(f);
const HOME = process.env.ARQ_HOME || pub('gn-home.html');
const CAIXA = process.env.ARQ_CAIXA || pub('gn-pedidos.html');
const AVAL = pub('gn-avaliacoes.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

const P = (nome, extra) => Object.assign({ nome, setor: 'Salão', inicio_contrato: '2024-01-10', dias: ['PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA'] }, extra || {});
// 4 pessoas na conta: Ana, Beto, Caio, Duda. Eva é novata (fora), Fábio afastado, Gil desligado.
const EQUIPE = [P('Ana Souza - garçonete', { _nomesAnteriores: ['Ana - garçonete'] }), P('Beto Lima'), P('Caio Ramos'), P('Duda Alves'),
  P('Eva Nova', { inicio_contrato: '2026-12-01' }), P('Fábio Fora', { dias: Array(7).fill('AFASTAMENTO') }),
  P('Gil Saiu', { encerramento_data: '2026-12-10' }), P('')];
const AV = (colaborador, data, fin) => ({ colaborador, data, finalizada: fin !== false });
const cenario = (avs, extra) => Object.assign({ funcs: EQUIPE, avs: avs || [], sync: [], falhar: false }, extra || {});

function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/\/gn_comissoes\?.*select=w0:/.test(u)) return cen.falhar ? json({ message: 'erro' }, 500) : json([{ w0: cen.funcs, w1: null, w2: null }]);
    if (/\/gn_avaliacoes_colab\?loja=eq\./.test(u)) return json([{ all_data: cen.avs }]);
    if (/rpc\/gn_venda_inicio/.test(u)) return json([{ loja: 'Caxias', primeiro: '2026-01-01' }, { loja: 'Maglia', primeiro: '2026-01-01' }]);
    if (/rpc\/gn_travas_sync/.test(u)) { try { cen.sync.push(JSON.parse(req.postData() || '{}')); } catch (_) {} return json(1); }
    return json([]);
  });
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arquivo, cargo, quando, cen, loja, espera) => {
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, quando);
    await x.addInitScript(([cargo, loja]) => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Renata', cargo, loja, permissoes: { avaliacoes: true }, ts: Date.now() })); } catch (e) {} }, [cargo, loja || 'CAXIAS']);
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await rotas(x, cen);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(arquivo + ': ' + String(e)));
    p.on('dialog', d => d.accept());
    await p.goto('file://' + arquivo);
    await p.waitForTimeout(espera || 3000);
    const t = await p.evaluate(() => ({
      ov: (document.getElementById('gn-aval-bloqueio') || {}).textContent || '',
      card: (document.getElementById('gn-aval-ciclo') || {}).textContent || '' }));
    return { t, p, x };
  };

  let r = await abrir(CAIXA, 'gerente', '2026-12-17T10:00:00', cenario());
  if (!(await r.p.evaluate(() => !!(window.gnAvalAcesso && window.gnAvalAcesso.calcular)))) {
    console.log('FALHOU: gn-aval-acesso.js não está carregado (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }

  // ── Regras puras ──
  const g = await r.p.evaluate(([equipe]) => {
    const A = window.gnAvalAcesso;
    const c = (avs, hoje) => { const x = A.calcular(equipe, avs, hoje); return { total: x.total, emDia: x.emDia, pct: x.pct, trava: x.trava, atrasado: x.atrasado,
      prazo: x.prazo, novatos: x.novatos, falta: x.faltaPraLiberar, venc: x.vencidos.map(p => p.nome + '|' + (p.ultima || '-') + '|' + p.prazo) }; };
    return {
      idx: [A.semanaIdx('2026-01-05'), A.semanaIdx('2026-12-14'), A.semanaIdx('2026-12-20'), A.semanaIdx('2026-12-21')],
      nada: c([], '2026-12-17'),
      // Ana pelo nome ANTIGO, Beto pelo começo do nome ("Beto"), Caio em rascunho (não conta), Duda há 91 dias
      misto: c([{ colaborador: 'Ana - garçonete', data: '2026-11-20', finalizada: true }, { colaborador: 'beto', data: '2026-12-01', finalizada: true },
        { colaborador: 'Caio Ramos', data: '2026-12-01', finalizada: false }, { colaborador: 'Duda Alves', data: '2026-09-17', finalizada: true }], '2026-12-17'),
      depois: c([{ colaborador: 'Ana - garçonete', data: '2026-11-20', finalizada: true }], '2027-01-17'),
      meio: c([{ colaborador: 'Ana Souza - garçonete', data: '2027-01-17', finalizada: true }, { colaborador: 'Beto Lima', data: '2027-01-17', finalizada: true }], '2027-01-17'),
      // Prazo depois do mínimo: última em 10/12 vence 10/03, prazo 09/04
      tarde: c([{ colaborador: 'Ana Souza - garçonete', data: '2026-12-10', finalizada: true }, { colaborador: 'Beto Lima', data: '2026-12-10', finalizada: true },
        { colaborador: 'Caio Ramos', data: '2026-12-10', finalizada: true }, { colaborador: 'Duda Alves', data: '2026-12-10', finalizada: true }], '2027-03-12'),
      // Começo de nome ambíguo não casa com ninguém
      ambiguo: A.calcular([{ nome: 'Ana Souza', dias: [] }, { nome: 'Ana Lima', dias: [] }], [{ colaborador: 'Ana', data: '2026-12-01', finalizada: true }], '2026-12-17').emDia,
      norm: A.norm('  João   GARÇOM- copa '),
    };
  }, [EQUIPE]);
  check('Índice da semana = o do gn_comissoes (05/01/2026 = 0, 14/12 = 49, 21/12 = 50)', g.idx.join() === '0,49,49,50', g.idx);
  check('Equipe na conta: 4 (novata fora, afastado fora, desligado fora, linha vazia fora)', g.nada.total === 4 && g.nada.novatos === 1, g.nada);
  check('Ninguém avaliado: 0% e prazo 16/01/2027 (17/12 + 1 mês), ainda sem trava', g.nada.emDia === 0 && g.nada.prazo === '2027-01-16' && !g.nada.trava && !g.nada.atrasado, g.nada);
  check('Nome antigo (_nomesAnteriores) e começo de nome único contam; rascunho não; 91 dias vence', g.misto.emDia === 2 && g.misto.venc.length === 2 &&
    g.misto.venc.some(v => v.startsWith('Duda Alves|2026-09-17|2027-01-16')) && g.misto.venc.some(v => v.startsWith('Caio Ramos|-|2027-01-16')), g.misto);
  check('Depois do prazo com 25% em dia → trava, faltam 1 pra 50%', g.depois.trava && g.depois.pct === 25 && g.depois.falta === 1, g.depois);
  check('Com 50% em dia → libera (mesmo com gente atrasada)', !g.meio.trava && g.meio.pct === 50 && g.meio.atrasado, g.meio);
  check('Vencida depois do mínimo: prazo = vencimento + 30 (10/12 → 10/03 → 09/04), sem trava antes', g.tarde.venc.filter(v => v.endsWith('|2026-12-10|2027-04-09')).length === 4 && !g.tarde.trava, g.tarde);
  check('Novata sem avaliação vence 90 dias depois da entrada (01/12 → 01/03, prazo 31/03) e entra na conta', g.tarde.total === 5 && g.tarde.prazo === '2027-03-31' && g.tarde.venc[0].startsWith('Eva Nova|-|'), g.tarde);
  check('Começo de nome que serve pra duas pessoas não casa', g.ambiguo === 0, g.ambiguo);
  check('Nome normalizado sem acento/traço', g.norm === 'joao garcom copa', g.norm);
  check('Antes de 16/01 nenhum app trava (gerente, 0% em dia)', !r.t.ov, r.t);
  await r.x.close();

  // ── Home: lembrete ──
  r = await abrir(HOME, 'gerente', '2026-12-17T10:00:00', cenario(), 'CAXIAS', 5000);
  check('Home mostra o lembrete com prazo 16/01/2027 e 0/4 em dia', /Hora de avaliar/.test(r.t.card) && /16\/01\/2027/.test(r.t.card) && /0\/4 em dia/.test(r.t.card), r.t.card);
  check('Lembrete lista quem falta e conta a novata à parte', /Duda Alves/.test(r.t.card) && /nunca avaliado/.test(r.t.card) && /1 com menos de 90 dias/.test(r.t.card), r.t.card);
  check('Lembrete tem o botão pro app Avaliações', await r.p.evaluate(() => !!document.querySelector('#gn-aval-ciclo a[href="gn-avaliacoes.html"]')));
  await r.x.close();
  const todosEmDia = ['Ana Souza - garçonete', 'Beto Lima', 'Caio Ramos', 'Duda Alves'].map(n => AV(n, '2026-12-01'));
  r = await abrir(HOME, 'gerente', '2026-12-17T10:00:00', cenario(todosEmDia), 'CAXIAS', 5000);
  check('Equipe toda em dia: nada na Home', !r.t.card && !r.t.ov, r.t);
  await r.x.close();

  // ── Trava ──
  let cen = cenario([AV('Ana Souza - garçonete', '2026-11-20')]);
  r = await abrir(CAIXA, 'gerente', '2027-01-17T10:00:00', cen);
  check('Passou do prazo com 25%: Caixa fecha pro gerente, com quem falta', /Avaliações da equipe atrasadas/.test(r.t.ov) && /1 de 4/.test(r.t.ov) && /faltam 1 avaliação/.test(r.t.ov) && /Caio Ramos/.test(r.t.ov), r.t.ov);
  check('Registra no ranking de bloqueios (aval_acesso / avaliacoes)', cen.sync.some(s => JSON.stringify(s).includes('aval_acesso') && JSON.stringify(s).includes('avaliacoes')), cen.sync);
  check('Tela da trava tem "Sair da conta"', await r.p.evaluate(() => !!document.querySelector('#gn-aval-bloqueio [data-gn-sair]')));
  // Avalia mais um e verifica de novo → libera
  cen.avs.push(AV('Beto Lima', '2027-01-17'));
  await r.p.evaluate(() => document.getElementById('gn-aval-rever').click()); await r.p.waitForTimeout(1500);
  check('"Já avaliei — verificar de novo" com 50% libera na hora', await r.p.evaluate(() => !document.getElementById('gn-aval-bloqueio')));
  await r.x.close();

  r = await abrir(CAIXA, 'sub_gerente', '2027-01-17T10:00:00', cenario([AV('Ana Souza - garçonete', '2026-11-20')]));
  check('Fecha também pro sub', /Avaliações da equipe atrasadas/.test(r.t.ov), r.t.ov);
  await r.x.close();
  // Na Home outras travas (2027, rotas vazias) fazem dela a porta delas — o card é o que importa aqui.
  r = await abrir(HOME, 'sub_gerente', '2027-01-17T10:00:00', cenario([AV('Ana Souza - garçonete', '2026-11-20')]), 'CAXIAS', 5000);
  check('Card da Home diz "loja travada" e quanto falta', /loja travada/.test(r.t.card) && /faltam 1 avalia/.test(r.t.card), r.t.card);
  // Prazo passou mas com 50% em dia: liberado — o card não pode dizer "se não fizer, trava" de um prazo vencido.
  const cardMeio = await r.p.evaluate(([equipe]) => { const A = window.gnAvalAcesso; const d = '2027-01-17';
    const x = A.calcular(equipe, [{ colaborador: 'Ana Souza - garçonete', data: d, finalizada: true }, { colaborador: 'Beto Lima', data: d, finalizada: true }], d);
    const t = document.createElement('div'); t.innerHTML = A.cardHtml(x, d); return { trava: x.trava, txt: t.textContent }; }, [EQUIPE]);
  check('Prazo vencido com 50%: card diz que o prazo passou e que está liberado, sem "se não fizer"',
    !cardMeio.trava && /já passou/.test(cardMeio.txt) && /liberados/.test(cardMeio.txt) && /50%/.test(cardMeio.txt) && !/Se não fizer/.test(cardMeio.txt) && !/loja travada/.test(cardMeio.txt), cardMeio);
  await r.x.close();

  r = await abrir(AVAL, 'gerente', '2027-01-17T10:00:00', cenario());
  check('Porta: o app Avaliações não fecha', !r.t.ov, r.t.ov);
  check('Porta registrada (gnTravasPortas.avaliacoes diz que é a porta)', await r.p.evaluate(() =>
    window.gnTravasPortas.avaliacoes('/x/gn-avaliacoes.html', JSON.parse(localStorage.getItem('gn_session_v1')))));
  await r.x.close();

  for (const [nome, cargo, loja, extra] of [['supervisão', 'supervisor', 'CAXIAS'], ['estoquista', 'estoquista', 'CAXIAS'], ['Maglia', 'gerente', 'MAGLIA'],
    ['falha de rede', 'gerente', 'CAXIAS', { falhar: true }], ['sem Escala', 'gerente', 'CAXIAS', { funcs: [] }]]) {
    r = await abrir(CAIXA, cargo, '2027-01-17T10:00:00', cenario([], extra), loja);
    check('Não trava: ' + nome, !r.t.ov, r.t.ov);
    await r.x.close();
  }

  check('Sem erro de página', !erros.length, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
