// Pedido do Tiago (25/12/2026): o mesmo recado mandado para 10 lojas aparecia 10 vezes no cartão "🚨 Alertas
// urgentes" do Painel (46 linhas, 14 mil pontos de altura). Agora é um cartão por recado, com só quem falta.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' >> ' + JSON.stringify(x))); c ? ok++ : falhou++; };
const LOJAS = ['BANGU', 'CAXIAS', 'SÃO GONÇALO', 'NORTE SHOPPING', 'BOULEVARD', 'RANCHO', 'PEDREIRA', 'NOVA AMERICA', 'ITAQUERA', 'GUARULHOS'];
const USU = [].concat(...LOJAS.map((l, i) => [{ nome: 'Ger' + i, loja: l, cargo: 'gerente' }, { nome: 'Sub' + i, loja: l, cargo: 'sub_gerente' }, { nome: 'Est' + i, loja: l, cargo: 'estoquista' }]));
const G = ['gerente', 'sub_gerente'], GE = [...G, 'estoquista'];
const LONGO = 'Pessoal, novidade no app.\n' + 'Leiam com atenção até o fim. '.repeat(30) + 'FIM DO TEXTO';
let id = 0;
const envio = (motivo, em, extra) => LOJAS.map(loja => ({ id: ++id, loja, cargos: G, resolvido: false, criado_por: 'Dono', criado_em: em, motivo, video: null, ...(extra || {}) }));

(async () => {
  const b = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true });
  const novo = envio(LONGO, '2026-12-25T13:00:00Z'), velho = envio('Recado do dia 10', '2026-12-10T13:00:00Z', { cargos: GE });
  const repetido = envio(LONGO, '2026-12-20T13:00:00Z').slice(0, 2);            // mesmo texto noutro dia = outro recado
  const inativa = [{ ...novo[0], id: ++id, loja: 'CAMPO GRANDE' }];
  const enchimento = [].concat(...[1, 2, 3, 4].map(d => envio('Meio ' + d, `2026-12-1${d}T10:00:00Z`)));
  const antigo = [{ id: ++id, loja: 'CAXIAS', cargos: G, resolvido: false, criado_por: 'Dono', criado_em: '2026-11-05T10:00:00Z', motivo: 'Antigo de novembro', video: null }];
  let alertas = [...novo, ...velho, ...repetido, ...inativa, ...enchimento, ...antigo];
  let leituras = [];
  const le = (a, ...n) => n.forEach(u => leituras.push({ alerta_id: a.id, usuario: u }));
  novo.slice(0, 3).forEach((a, i) => le(a, 'Ger' + i, 'Sub' + i));             // 3 lojas completas
  le(novo[3], 'Ger3');                                                        // Norte: falta só a sub
  velho.forEach((a, i) => le(a, 'Ger' + i, 'Sub' + i));                       // só falta estoquista
  enchimento.forEach(a => { const i = LOJAS.indexOf(a.loja); le(a, 'Ger' + i, 'Sub' + i); });
  let falhaLeitura = false; const pedidos = [];
  await ctx.route('**/rest/v1/**', r => {
    const u = decodeURIComponent(r.request().url()), j = (x, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (/gn_alertas_urgentes/.test(u)) {
      pedidos.push(u);
      let l = [...alertas].sort((x, y) => y.criado_em.localeCompare(x.criado_em));
      const res = (u.match(/resolvido=eq\.(\w+)/) || [])[1], lim = +((u.match(/limit=(\d+)/) || [])[1] || 1000);
      if (res) l = l.filter(a => String(a.resolvido) === res);
      return j(l.slice(0, lim));
    }
    if (/gn_alertas_leitura/.test(u)) { if (falhaLeitura) return j({}, 500); const ids = u.match(/in\.\(([^)]*)\)/)[1].split(','); return j(leituras.filter(l => ids.includes(String(l.alerta_id)))); }
    if (/gn_usuarios_publico/.test(u)) return j(USU);
    if (/gn_lojas_status/.test(u)) return j([{ loja_slug: 'campo_grande', ativa: false, desde: '2026-12-10' }]);
    return j([]);
  });
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e)));
  for (let t = 0; t < 3; t++) { await p.goto('file://' + HOME); try { await p.waitForFunction(() => { try { return typeof _buildAlertasUrgentesCard === 'function' && gnLojaInativa('CAMPO GRANDE'); } catch (e) { return false; } }, null, { timeout: 20000 }); break; } catch (e) {} }
  if (!await p.evaluate(() => typeof _alertasRecados === 'function')) { console.log('FALHOU: os recados não são juntados neste arquivo\n0 OK, 20 falhou'); await b.close(); process.exit(1); }

  const montar = async () => { await p.evaluate(async () => {
    session = { id: 1, nome: 'Dono', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } };
    _dashUsuariosAtivos = [];
    _dashAlertasUrgentes = await _buscarAlertasUrgentes({ apikey: 'x' }); await _carregarLeiturasAlertas();
    let d = document.getElementById('_t'); if (!d) { document.body.innerHTML = ''; d = document.createElement('div'); d.id = '_t'; d.style.padding = '14px'; document.body.appendChild(d); }
    _alertasCardAberto = true; d.innerHTML = _buildAlertasUrgentesCard(); });
    return p.evaluate(() => ({ txt: document.getElementById('_t').innerText, larg: document.documentElement.scrollWidth - innerWidth, alt: document.getElementById('_t').offsetHeight,
      cards: [...document.querySelectorAll('.al-recado')].map(c => ({ id: c.dataset.recado, txt: c.innerText, falta: [...c.querySelectorAll('.al-falta > div')].map(x => x.innerText.replace(/\s+/g, ' ')) })) })); };

  let v = await montar(), c = v.cards[0];
  check('63 linhas no banco viram 3 recados abertos', v.cards.length === 3 && /3 recados abertos/.test(v.txt), v.cards.map(x => x.txt.slice(0, 60)));
  check('o mais novo primeiro, dizendo para quantas lojas foi', /^🔴 10 lojas/.test(c.txt), c.txt.slice(0, 80));
  check('conta as lojas em que todos leram', /Leitura completa em 3 de 10 lojas/.test(c.txt), c.txt);
  check('lista só as 7 lojas que faltam', c.falta.length === 7 && !c.falta.some(x => /Bangu|Caxias|São Gonçalo/.test(x)), c.falta);
  check('com o nome só de quem não leu', c.falta[0] === 'Norte Shopping falta: Sub3' && /falta: Ger4, Sub4$/.test(c.falta[1]), c.falta);
  check('loja inativa não entra na conta', !/Campo Grande/.test(v.txt));
  check('o mesmo texto noutro dia é outro recado', /^🔴 2 lojas/.test(v.cards[1].txt), v.cards[1].txt.slice(0, 60));
  check('alerta antigo que ficava fora dos 50 últimos aparece', /Antigo de novembro/.test(v.cards[2].txt) && /^🔴 Caxias/.test(v.cards[2].txt));
  check('recado antigo já lido vira uma linha só, e explica por que não encerrou', /Mais 5 recados já lidos.*estoquista ou caixa, que não receberam no app/.test(v.txt.replace(/\n/g, ' ')), v.txt.slice(-300));
  check('estoquista não aparece como quem falta', !c.falta.concat(v.cards[1].falta).some(x => /Est\d/.test(x)));
  check('nada sai da tela a 360 px', v.larg <= 0, v.larg);
  check('o cartão cabe em poucas telas', v.alt < 1300, v.alt);

  // Estoquista: de 25/12/2026 em diante lê no app Lojas, então entra na conta.
  const est = await p.evaluate(() => { const g = _dashAlertasUrgentes, L = _dashAlertasLeituras; const m = (em, le) => { _dashAlertasUrgentes = [{ id: 9001, loja: 'BANGU', cargos: ['gerente', 'sub_gerente', 'estoquista'], resolvido: false, criado_por: 'Dono', criado_em: em, motivo: 'x' }]; _dashAlertasLeituras = { 9001: le }; const r = _alertasRecados()[0]; return [r.aberto, r.lojas[0].falta.map(u => u.nome).join(), r.lojas[0].semHome.map(u => u.nome).join()]; };
    const o = { novo: m('2026-12-26T12:00:00Z', ['Ger0', 'Sub0']), todos: m('2026-12-26T12:00:00Z', ['Ger0', 'Sub0', 'Est0']), antigo: m('2026-12-24T12:00:00Z', ['Ger0', 'Sub0']) }; _dashAlertasUrgentes = g; _dashAlertasLeituras = L; return o; });
  check('estoquista: recado novo espera por ele; o de antes de 25/12, não', JSON.stringify(est) === JSON.stringify({ novo: [true, 'Est0', ''], todos: [false, '', ''], antigo: [false, '', 'Est0'] }), est);

  // ── ver tudo
  const alt = () => p.evaluate(() => { const c = document.querySelector('.al-recado'); return { fim: (t => t.scrollHeight - t.clientHeight)(c.querySelector('.al-texto')), txt: c.innerText }; });
  let a = await alt(); check('fechado, o texto comprido fica em 2 linhas', a.fim > 50, a.fim);
  await p.locator('.al-recado .al-ver').first().tap(); a = await alt();
  check('"Ver tudo" mostra o texto inteiro e quem já leu', a.fim <= 1 && /já viu: Ger0, Sub0/.test(a.txt), [a.fim, a.txt.slice(-200)]);
  await montar(); a = await alt(); check('o Painel se redesenha e continua aberto', a.fim <= 1 && /Mostrar menos/.test(a.txt));
  await p.locator('.al-recado .al-ver').first().tap(); a = await alt(); check('e fecha de novo', a.fim > 50 && !/já viu/.test(a.txt));

  // ── corrigir o texto vale para o envio inteiro
  const ed = await p.evaluate(async () => { const ids = []; let perg = '', avisos = []; window.prompt = m => { perg = m; return 'Texto certo'; }; window.alert = m => avisos.push(m);
    const rec = _recarregarAlertasUrgentes; _recarregarAlertasUrgentes = () => {}; window.gnRpcCracha = async (f, x) => { ids.push(x.p_id); return { ok: true }; };
    document.querySelector('.al-recado [title^="Corrigir"]').click(); await new Promise(r => setTimeout(r, 200));
    const n = ids.length; ids.length = 0; window.gnRpcCracha = async (f, x) => { ids.push(x.p_id); return { ok: ids.length < 4 }; };
    document.querySelector('.al-recado [title^="Corrigir"]').click(); await new Promise(r => setTimeout(r, 200)); _recarregarAlertasUrgentes = rec; return { n, perg, avisos }; });
  check('✏️ corrige as 10 lojas de uma vez, e avisa antes', ed.n === 10 && /10 lojas/.test(ed.perg), ed);
  check('parou no meio: diz quantas foram', ed.avisos.length === 1 && /Só 3 de 10/.test(ed.avisos[0]), ed.avisos);

  // ── loja sem gerente cadastrado, e leitura que falhou
  const pe = USU.filter(u => u.loja === 'PEDREIRA'); pe.forEach(u => USU.splice(USU.indexOf(u), 1));
  v = await montar(); check('loja sem ninguém para receber: dita à parte, não conta como lida', /Leitura completa em 3 de 9 lojas/.test(v.cards[0].txt) && /Sem ninguém cadastrado para receber: Pedreira/.test(v.cards[0].txt), v.cards[0].txt);
  const antes = v.cards[0].falta.length; falhaLeitura = true;
  await p.evaluate(async () => { await _carregarLeiturasAlertas(); document.getElementById('_t').innerHTML = _buildAlertasUrgentesCard(); });
  check('sem conseguir ler as confirmações, fica com o que já sabia (não acusa todo mundo)', await p.evaluate(() => document.querySelectorAll('.al-recado')[0].querySelectorAll('.al-falta > div').length) === antes);
  check('nenhum erro na página', !erros.length, erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
