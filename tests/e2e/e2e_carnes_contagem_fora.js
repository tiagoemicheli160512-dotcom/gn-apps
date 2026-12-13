// Pedido do dono (13/12/2026): "Fazer as travas" — contagem de carne absurda no Check-list.
//
// Casos reais: Rancho 14/09 com 39.050 kg de camarão num domingo; Guarulhos 16/11 com 402 kg
// de picanha (o normal é ~45); Itaquera 26/10 com 1.065 kg de carne de sol. A trava confere
// quando o número sai do campo (onchange). Normal = o maior entre a mediana das maiores
// contagens das últimas 8 semanas da loja e o que a semana permite (maior contagem já lançada
// + entradas). Mais de 3× pede confirmação (cancelar apaga); mais de 10× a loja não salva,
// só supervisão/mestre. Sem referência nenhuma, não confere.
//
// Rodado contra o histórico (5.762 contagens): 4 barradas (todas erro) e 6 perguntas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(extra).slice(0, 300) : '')); c ? ok++ : falhou++; };

const SEM = '2026-12-07';

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  // A biblioteca do Supabase vem do CDN; sem ela o `sb` não existe e o Check-list não sobe.
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + CHK);
    try {
      await page.waitForFunction(() => { try {
        return typeof LOJA === 'string' && typeof _carneConferirContagem === 'function'
            && typeof stateWeek === 'object' && typeof sb === 'object';
      } catch (e) { return false; } }, { timeout: 20000 });
      break;
    } catch (e) { if (t >= 4) { console.log('FALHOU: o Check-list não carregou (ou falta o código novo)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  // Histórico: 8 semanas de picanha com maior contagem 40–50 (mediana 45) e uma semana com
  // erro antigo de 3.000 kg — a mediana não deixa o erro virar o normal.
  const HIST = [40, 42, 44, 45, 46, 48, 50, 3000].map((m, i) => ({ semana_inicio: 'x' + i,
    carnes: { picanha: { inicial: 20, ter: m, contagem_final: 10 }, camarao: { ter: 30 }, carne_sol: { ter: 150 }, carne_seca: { ter: 40 } } }));

  const preparar = (opts) => page.evaluate(async (o) => {
    LOJA = o.loja || 'Guarulhos';
    usuarioLogado = { id: 1, nome: 'Ana', cargo: o.cargo || 'gerente', loja: LOJA.toUpperCase() };
    stateWeek.semanaInicio = o.semana;
    stateWeek.carnes = JSON.parse(JSON.stringify(o.carnes || {}));
    _carneHistRef = null; _carneHistRefChave = ''; _carneHistRefPend = null;
    window.__consultas = [];
    window.__alert = null; window.__confirms = [];
    window.__aud = [];
    sb.from = (tabela) => {
      const q = { _t: tabela, _f: [] };
      q.select = () => q;
      q.eq = (c, v) => { q._f.push(['eq', c, v]); return q; };
      q.gte = (c, v) => { q._f.push(['gte', c, v]); return q; };
      q.lt = (c, v) => { q._f.push(['lt', c, v]); return q; };
      q.insert = async (r) => { window.__aud.push(r[0]); return { error: null }; };
      q.then = (res, rej) => {
        window.__consultas.push({ t: tabela, f: q._f });
        if (o.histFalha) return Promise.resolve({ data: null, error: { message: 'rede caiu' } }).then(res, rej);
        return Promise.resolve({ data: o.hist || [], error: null }).then(res, rej);
      };
      return q;
    };
    autoSave = () => {}; _debouncedSaveAll = () => {}; renderCarnes = () => {};
    _atualizarFaltaHoje = () => {};
    alert = (t) => { window.__alert = t; };
    confirm = (t) => { window.__confirms.push(t); return o.confirmar !== false; };
    return true;
  }, opts);

  // Digita no campo (oninput → estado) e sai dele (onchange → trava).
  const digitar = (carne, campo, valor) => page.evaluate(async ({ carne, campo, valor }) => {
    let el = document.getElementById('__t_' + campo);
    if (!el) { el = document.createElement('input'); el.id = '__t_' + campo; document.body.appendChild(el); }
    el.value = String(valor);
    if (_CARNE_DIAS_CONT.indexOf(campo) >= 0) updateCarneDia(carne, campo, el.value);
    else updateCarneCampo(carne, campo, el.value);
    await _carneConferirContagem(carne, campo, el);
    const cd = (stateWeek.carnes || {})[carne] || {};
    return { alert: window.__alert, confirms: window.__confirms, valor: cd[campo], campo: el.value, aud: window.__aud, consultas: window.__consultas };
  }, { carne, campo, valor });

  const SEMANA = { picanha: { inicial: 8.9, ter: 83, ent_ter: 20 } };

  // 1. Contagem normal: nada.
  await preparar({ semana: SEM, carnes: SEMANA, hist: HIST });
  let s = await digitar('picanha', 'dom', 40.2);
  check('40,2 kg de picanha: salva sem pergunta', !s.alert && s.confirms.length === 0 && s.valor === '40.2', JSON.stringify(s));
  check('busca as 8 semanas anteriores da loja (gte 8 semanas, lt a semana aberta)',
    s.consultas.length === 1 && JSON.stringify(s.consultas[0].f) === JSON.stringify([['eq', 'loja', 'Guarulhos'], ['gte', 'semana_inicio', '2026-10-12'], ['lt', 'semana_inicio', SEM]]),
    JSON.stringify(s.consultas));

  // 2. Caso Guarulhos: 402 em vez de 40,2. Normal = max(45, 83 + 20) = 103 → 3,9× → pergunta.
  await preparar({ semana: SEM, carnes: SEMANA, hist: HIST });
  s = await digitar('picanha', 'dom', 402);
  check('402 kg (3,9× o normal da semana): pergunta', !s.alert && s.confirms.length === 1 && /402 kg/.test(s.confirms[0]) && /3,9× mais/.test(s.confirms[0]), JSON.stringify(s.confirms));
  check('a pergunta fala da vírgula e diz o normal', /vírgula/.test(s.confirms[0] || '') && /até 103 kg/.test(s.confirms[0] || ''), s.confirms[0]);
  check('402 confirmado: fica salvo e vai pra auditoria', s.valor === '402' && s.aud.length === 1 && s.aud[0].acao === 'CARNE_CONTAGEM_FORA_DO_NORMAL', JSON.stringify(s));

  await preparar({ semana: SEM, carnes: SEMANA, hist: HIST, confirmar: false });
  s = await digitar('picanha', 'dom', 402);
  check('402 e a loja cancela: o número é apagado', s.valor === '' && s.campo === '' && s.aud.length === 0, JSON.stringify(s));

  // 3. Caso Rancho: 39.050 kg de camarão. Loja barrada, número apagado.
  await preparar({ semana: SEM, carnes: { camarao: { inicial: 23.05, ter: 23.9 } }, hist: HIST, loja: 'Rancho' });
  s = await digitar('camarao', 'dom', 39050);
  check('39.050 kg de camarão: loja barrada (sem pergunta) e número apagado', !!s.alert && s.confirms.length === 0 && s.valor === '' && s.campo === '', JSON.stringify(s));
  check('a mensagem manda chamar a supervisão', /supervisão/.test(s.alert || '') && /39\.050 kg/.test(s.alert || ''), s.alert);

  // 4. Supervisão passa do 10× com confirmação.
  await preparar({ semana: SEM, carnes: { camarao: { inicial: 23.05, ter: 23.9 } }, hist: HIST, loja: 'Rancho', cargo: 'mestre' });
  s = await digitar('camarao', 'dom', 39050);
  check('mestre: pergunta em vez de barrar, e salva', !s.alert && s.confirms.length === 1 && s.valor === '39050', JSON.stringify(s));

  // 5. Carne que chegou na semana não é erro: entrada grande eleva o normal.
  await preparar({ semana: SEM, carnes: { picanha: { inicial: 10, ent_qua: 160 } }, hist: HIST });
  s = await digitar('picanha', 'qui', 150);
  check('150 kg depois de entrada de 160: sem pergunta', !s.alert && s.confirms.length === 0, JSON.stringify(s));

  // 6. A mediana ignora o erro antigo de 3.000 kg: 500 kg ainda pergunta/barra.
  await preparar({ semana: SEM, carnes: { picanha: {} }, hist: HIST });
  s = await digitar('picanha', 'inicial', 500);
  check('semana vazia, 500 kg (normal 45): barrado — o erro antigo de 3.000 não vira o normal', !!s.alert && s.valor === '', JSON.stringify(s));

  // 7. Contagem de 2ª (campo da aba) também confere.
  await preparar({ semana: SEM, carnes: { picanha: { inicial: 4.6, ter: 0, ent_ter: 20.59 } }, hist: HIST, loja: 'Campo Grande' });
  s = await digitar('picanha', 'contagem_final', 150);
  check('contagem de 2ª 150 kg (normal 45,5): pergunta', !s.alert && s.confirms.length === 1, JSON.stringify(s));

  // 8. Sem histórico (rede caiu) e semana vazia: não confere, não trava.
  await preparar({ semana: SEM, carnes: { picanha: {} }, histFalha: true });
  s = await digitar('picanha', 'ter', 9999);
  check('sem referência nenhuma: não confere', !s.alert && s.confirms.length === 0 && s.valor === '9999', JSON.stringify(s));

  // 9. Sem histórico, mas com a semana: confere pela semana.
  await preparar({ semana: SEM, carnes: { picanha: { inicial: 50 } }, histFalha: true });
  s = await digitar('picanha', 'ter', 800);
  check('rede caiu: ainda barra pelo que a semana permite (800 contra 50)', !!s.alert && s.valor === '', JSON.stringify(s));

  // 10. Apagar ou zerar não pergunta nada.
  await preparar({ semana: SEM, carnes: SEMANA, hist: HIST });
  s = await digitar('picanha', 'dom', '');
  check('campo apagado: sem pergunta', !s.alert && s.confirms.length === 0, JSON.stringify(s));

  // 11. A referência é buscada uma vez por loja e semana (o caso 10 não chegou a buscar).
  const n = await page.evaluate(async () => {
    window.__consultas = [];
    await _carneCarregarHistRef(stateWeek.semanaInicio);
    await _carneCarregarHistRef(stateWeek.semanaInicio);
    return window.__consultas.length;
  });
  check('referência em cache: duas chamadas, uma ida ao banco', n === 1, n);

  // 12. O campo do dia tem a trava no onchange.
  const html = await page.evaluate(() => {
    carneTabAtiva = 'diario'; diaAtivoIdx = 2;
    const c = document.getElementById('carnes-content') || document.querySelector('[id*="carne"]');
    return typeof renderInputTab === 'function' ? renderInputTab('x', '', '#fff', 'contagem_final') + '|' + renderInputTab('x', '', '#fff', 'ent_ter') : '';
  });
  check('aba de contagem de 2ª tem onchange da trava; aba de entrada não', /_carneConferirContagem\('picanha','contagem_final'/.test(html.split('|')[0]) && !/_carneConferirContagem/.test(html.split('|')[1]), html.slice(0, 200));

  check('sem erro de JavaScript na página', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou');
  process.exit(falhou ? 1 : 0);
})();
