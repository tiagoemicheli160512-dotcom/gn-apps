// Painel › Equipe › 🎯 Pontos (29/12/2026): simulador de comissão por pontos. Só mestre, só lê. Nomes e valores inventados.
const C = require('../_env'), fs = require('fs'), { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && x !== undefined ? ' >> ' + String(JSON.stringify(x)).slice(0, 900) : '')); c ? ok++ : falhou++; };
if (!fs.existsSync(C.pub('gn-comissao-pontos.js'))) { console.log('FALHOU: o simulador não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }
const P = 'PRESENTE', pes = (nome, setor, faltas, extra) => Object.assign({ nome, setor, tipo: 'CLT / MENSALISTA', dias: Array.from({ length: 7 }, (_, d) => d < (faltas || 0) ? 'FALTA' : P) }, extra || {});
const sem = (bruto, funcs, extra) => Object.assign({ brutos: Array(7).fill(bruto / 7), dist: 'SIM', vDist: 0, funcs }, extra || {});
const eq = () => [pes('Gil', 'Gerente'), pes('Sara', 'Salão'), pes('Caio', 'Cozinha'), pes('Ada <b>x</b>', 'ASG')];
// Hoje = terça 29/12/2026, semana 51: as fechadas são 47 a 50. A 51 (aberta) não pode entrar.
const horista = pes('Rui Horista', 'Salão', 0, { tipo: 'HORISTA', dias: Array(5).fill('NÃO TRABALHADO').concat(P, P) }), parada = pes('Lia Parada', 'Salão', 0, { dias: Array(7).fill('NÃO TRABALHADO') });
const renomeada = eq(); renomeada[1] = pes('Sara Lima', 'Salão', 0, { _nomesAnteriores: ['Sara'] });
const BANGU = { 47: sem(4500, eq().concat(horista, parada)), 48: sem(4500, eq()), 49: sem(4500, [pes('Gil', 'Gerente'), pes('Sara', 'Salão', 1), pes('Caio', 'Cozinha', 2), pes('Ada <b>x</b>', 'ASG')]), 50: sem(4500, renomeada), 51: sem(90000, eq()) };
const CAXIAS = { 47: sem(9000, eq(), { dist: 'NÃO' }), 48: sem(9000, eq().concat(pes('Beto', 'Setor Novo'))), 49: sem(9000, eq()), 50: sem(9000, eq()) };
CAXIAS[47].funcs[1] = pes('Sara', 'Salão', 1);
const DADOS = [['BANGU', BANGU], ['CAXIAS', CAXIAS], ['MAGLIA', { 50: sem(5000, eq()) }], ['ITAQUERA', {}]].map(([loja, all_data]) => ({ loja, all_data }));
// Servido por http: sob file:// o Chromium às vezes perde o localStorage no reload (ver _env.js).
const path = require('path'), DIR = path.dirname(C.pub('gn-home.html'));
const srv = require('http').createServer((q, r) => {
  const f = path.join(DIR, path.basename(decodeURIComponent(q.url.split('?')[0])));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); const RAIZ = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const abrir = async (cargo, larg, tema) => {
    const x = await b.newContext({ viewport: { width: larg, height: 800 }, isMobile: larg < 768, hasTouch: true, timezoneId: 'America/Sao_Paulo', deviceScaleFactor: process.env.GN_FOTOS ? 2 : 1 });
    await C.fixarRelogio(x, '2026-12-29T20:00:00-03:00');
    await x.addInitScript(() => { try { Object.entries({ gn_painel_modo: 'abas', gn_painel_aba: 'abas', gn_painel_idx: 'novo' }).forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) {} });
    const rede = [];
    await x.route('**/rest/v1/**', r => { rede.push(r.request().method() + ' ' + r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    const p = await x.newPage(), erros = []; p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(e.message));
    await p.goto(RAIZ + 'gn-home.html'); await C.esperarApp(p, ['LOJAS_LISTA', '_dashTab', 'DASH_GRUPOS'], ['renderDashboard', '_setDashTab']);
    const montar = () => p.evaluate(([dados, cargo]) => {
      session = { id: 1, nome: 'Dono', cargo, loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      ['login-screen', 'login'].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = 'none'; });
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _dashFat = {}; _dashFatPrev = {}; _dashPer = 'sem'; _dashManut = {}; _dashManutParada = {}; LOJAS_LISTA = ['BANGU', 'CAXIAS', 'ITAQUERA', 'MAGLIA'];
      try { renderModules(session, true); } catch (e) {}
      _dashComissoesAll = dados; _setDashTab('pontos');
    }, [DADOS, cargo]);
    await montar(); await p.waitForTimeout(600); rede.length = 0;
    return { x, p, erros, rede, montar };
  };
  const txt = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, s || '#dash-section');

  let a = await abrir('mestre', 360), p = a.p;
  const base = await p.evaluate(() => gnPontos.estado.base.L.map(l => ({ k: l.k, d: l.d })));
  const bg = base.find(l => l.k === 'BANGU'), cx = base.find(l => l.k === 'CAXIAS');
  check('entram só as 4 semanas fechadas, sem a aberta', bg.d.map(w => w.i).join() === '47,48,49,50', bg.d.map(w => w.i));
  check('Maglia fora; loja sem gorjeta é dita', !base.some(l => l.k === 'MAGLIA' || l.k === 'ITAQUERA') && /Sem semana fechada para simular: Itaquera/.test(await txt(p, '#pts')) && !/Maglia/.test(await txt(p, '#pts')));
  const rui = bg.d[0].p.find(x => /Rui/.test(x.n));
  check('horista entra só com os dias que trabalhou; quem não trabalhou fica fora', rui && rui.f > 0 && rui.f < .3 && bg.d[0].p.length === 5, bg.d[0].p);
  // Líquido = 90% de 4.500 menos os 50 da administração; a falta de um vai para o rateio dos outros.
  check('líquido da semana igual ao do Gorjetas', Math.abs(bg.d[0].liq - 4000) < .02 && Math.abs(bg.d[2].liq - 4000) < .02, bg.d.map(w => w.liq));
  const deles = await p.evaluate(all => { const L = gnExtraPool.poolDaLoja(all, 50); return [47, 48, 49, 50].map(i => +L[i].calc.funcCalc.reduce((t, f) => t + f.liquido, 0).toFixed(2)); }, CAXIAS);
  check('saldo guardado entra na semana em que é pago', JSON.stringify(cx.d.map(w => w.liq)) === JSON.stringify(deles) && cx.d[0].retido > 0 && cx.d[1].liq > cx.d[2].liq, [cx.d.map(w => [w.liq, w.retido]), deles]);

  const conta = await p.evaluate(() => { const { dividir, quadro, pessoas, limitar } = gnPontos.puro, d = gnPontos.estado.base.L.find(l => l.k === 'BANGU').d, I = { Gerente: 10, 'Salão': 10, Cozinha: 5, ASG: 2 };
    const w = dividir(d[1], I, d[1].liq), z = dividir(d[2], I, d[2].liq), nomes = d[1].p.map(x => x.n), g = (r, n, i) => r.r[d[i].p.findIndex(x => x.n === n)];
    const lim = limitar(gnPontos.estado.base.L, I, 15, Object.keys(I)), pior = Math.min(...gnPontos.estado.base.L.flatMap(l => { const q = quadro(l.d, lim); return Object.keys(q.set).map(s => q.som * (lim[s] == null ? 5 : lim[s]) / q.hj - 1); }));
    return { vp: w.vp, r: nomes.map((n, i) => w.r[i]), soma: [w, z].map((q, i) => q.r.reduce((a, b) => a + Math.round(b * 100), 0) === Math.round(d[i + 1].liq * 100)), sara: g(z, 'Sara Lima', 2) / g(z, 'Gil', 2), hojeSara: d[2].p.find(x => x.n === 'Sara Lima').f, caio: g(z, 'Caio', 2), lim, pior, n: pessoas(d, I, null).map(x => x.n) }; });
  check('1 ponto = líquido ÷ 27 pontos; cada um leva os seus', Math.abs(conta.vp - 4000 / 27) < .01 && Math.abs(conta.r[0] - 1481.48) < .02 && Math.abs(conta.r[3] - 296.30) < .02, conta);
  check('a soma paga bate no centavo', conta.soma.every(Boolean), conta.soma);
  check('falta pesa como hoje: 1 falta na proporção de hoje, 2 faltas zero', Math.abs(conta.sara - conta.hojeSara) < .001 && conta.sara < .6 && conta.caio === 0, conta);
  check('quem mudou de nome na escala conta uma vez', conta.n.filter(n => /Sara/.test(n)).join() === 'Sara Lima', conta.n);
  check('balizador: ninguém cai mais de 15% e a ordem dos setores fica', conta.pior >= -.1500001 && conta.lim.Gerente >= conta.lim.Cozinha && conta.lim.Cozinha >= conta.lim.ASG, conta);

  // Tela
  await p.selectOption('#pts-loja', 'BANGU');
  let t = await txt(p, '#pts');
  check('avisa que é só simulação', /Só simulação\. Nada aqui muda as lojas/.test(t));
  check('ponto das 4 semanas na tela', /1 ponto vale R\$ [\d.,]+ R\$ 16\.000,0\d ÷/.test(await txt(p, '#pts-ponto')), await txt(p, '#pts-ponto'));
  check('nome com sinal de HTML vira texto', await p.evaluate(() => { document.querySelectorAll('#pts details').forEach(d => d.open = true); return /Ada <b>x<\/b>/.test(document.getElementById('pts-pessoas').innerText); }));
  await p.waitForTimeout(100);
  const antes = await txt(p, '#pts-ponto'); await p.tap('.st[data-s="ASG"] button:last-child'); await p.tap('.st[data-s="ASG"] button:last-child');
  check('+ sobe o ponto e a conta muda na hora', (await p.inputValue('.st[data-s="ASG"] input')) === '4' && antes !== await txt(p, '#pts-ponto'));
  check('e quem estava aberto continua aberto', await p.evaluate(() => document.querySelector('#pts-pessoas details').open));
  await p.fill('.st[data-s="Cozinha"] input', '7,5'); await p.evaluate(() => renderDashboard()); await p.waitForTimeout(100);
  check('digitando, o Painel não apaga o que está no campo', (await p.inputValue('.st[data-s="Cozinha"] input')) === '7,5' && await p.evaluate(() => gnPontos.estado.P.Cozinha === 7.5 && document.activeElement.tagName === 'INPUT'));
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(100);
  await p.tap('text=Só nesta loja'); await p.tap('text=Até 10%'); t = await txt(p, '#pts-limite');
  check('limite marcado e o resultado dentro dele', await p.evaluate(() => document.querySelector('#pts-limite .lim [aria-pressed=true]').textContent === 'Até 10%') && Math.abs(+/mais cai: [^,]+, − (\d+)%/.exec(t)[1]) <= 10, t);
  await p.tap('text=Voltar aos pontos iniciais'); check('volta aos iniciais', (await p.inputValue('.st[data-s="ASG"] input')) === '2' && (await p.inputValue('.st[data-s="Cozinha"] input')) === '5');
  await p.tap('text=Todos iguais'); check('todos iguais: quem não faltou recebe igual a hoje', /Todos os setores recebem igual/.test(await txt(p, '#pts-limite')), await txt(p, '#pts-limite'));
  await p.tap('text=Voltar aos pontos iniciais');
  await p.selectOption('#pts-sem', '48'); await p.fill('#pts-val', '2.700'); 
  check('valor próprio da semana: 2.700 ÷ 27 = 100 por ponto', /R\$ 100,00/.test(await txt(p, '#pts-ponto')), await txt(p, '#pts-ponto'));
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(150);
  await p.tap('.lj[data-loja="CAXIAS"]'); await p.waitForTimeout(150);
  check('tocar na loja abre ela; setor fora da lista entra com pontos sugeridos', (await p.inputValue('#pts-loja')) === 'CAXIAS' && /Setor Novo 1 pessoa · pontos sugeridos/.test(await txt(p, '#pts-setores')), await txt(p, '#pts-setores'));
  check('lado a lado com outra loja, nunca com ela mesma', /Caxias/.test(await txt(p, '#pts-lado')) && await p.evaluate(() => ![...document.querySelectorAll('#pts-com option')].some(o => o.value === 'CAXIAS')) && /deixou R\$ [\d.,]+ guardados na semana de 30\/11/.test(await txt(p, '#pts')));
  check('nada passa da tela de 360 px; botões de 44 px', await p.evaluate(() => [...document.querySelectorAll('#pts *')].every(e => e.getBoundingClientRect().right <= 361) && [...document.querySelectorAll('#pts button')].every(e => e.offsetHeight >= 44)));
  if (process.env.GN_FOTOS) await p.screenshot({ path: process.env.GN_FOTOS + '/pontos.png' });
  // WhatsApp e PDF
  const rl = await p.evaluate(() => { let o = null, u = ''; const a = window.gnRelatorioPDF, w = window.open; window.gnRelatorioPDF = x => { o = x; }; window.open = x => { u = x; }; gerarPDFPontos(); gerarWppPontos(); window.gnRelatorioPDF = a; window.open = w; return { o, w: decodeURIComponent(u.split('text=')[1] || ''), html: a && gnRelatorioHtml ? gnRelatorioHtml(o) : '' }; });
  check('WhatsApp: simulação, loja, semanas, setores e todas as lojas', /SIMULAÇÃO/.test(rl.w) && /É só simulação/.test(rl.w) && /Caxias · 4 semanas, 30\/11 a 27\/12|Caxias · semana de/.test(rl.w) && /Cozinha \(5 pontos, 1 pessoa\): \*R\$ [\d.,]+\* · −\d+%/.test(rl.w) && /Bangu: hoje/.test(rl.w), rl.w);
  check('PDF com os mesmos valores do WhatsApp', /Caxias/.test(rl.o.titulo) && rl.o.kpis.length === 3 && rl.w.includes(rl.o.kpis[0].valor) && /Todas as lojas/.test(rl.o.html) && /Setor Novo/.test(rl.o.html), rl.o);
  check('nenhum nome de pessoa sai no WhatsApp nem no PDF', !/Gil|Sara|Caio|Beto|Rui|Ada/.test(rl.w + rl.o.html + rl.o.titulo));
  check('botões de WhatsApp e PDF na tela', await p.evaluate(() => ['gerarWppPontos', 'gerarPDFPontos', 'enviarPDFPontosWpp'].every(f => !!document.querySelector('#dash-section [onclick*="' + f + '"]'))));
  if (process.env.GN_FOTOS) fs.writeFileSync(process.env.GN_FOTOS + '/rel.html', rl.html);
  // Propostas guardadas (30/12/2026)
  const dlg = []; let aceita = true; p.on('dialog', d => { dlg.push(d.message()); return aceita ? d.accept() : d.dismiss(); });
  const props = () => p.evaluate(() => JSON.parse(localStorage.getItem('gn_pontos_prop') || '[]')), asg = () => p.inputValue('.st[data-s="ASG"] input');
  check('sem proposta: explica e não mostra comparação', /Nenhuma guardada ainda/.test(await txt(p, '#pts-prop')) && !(await p.$('.cmp')));
  await p.tap('#pts-guardar'); check('sem nome: guarda como Proposta A e diz que é a da tela', (await props()).map(x => x.n).join() === 'Proposta A' && /Proposta A · na tela agora/.test(await txt(p, '#pts-prop')), await props());
  for (let i = 0; i < 3; i++) await p.tap('.st[data-s="ASG"] button:last-child');
  await p.fill('#pts-nome', 'Com <b>ASG</b> 5'); await p.evaluate(() => { document.activeElement.blur(); renderDashboard(); }); await p.waitForTimeout(150);
  check('redesenho não apaga o nome digitado', (await p.inputValue('#pts-nome')) === 'Com <b>ASG</b> 5'); await p.tap('#pts-guardar');
  let cmp = await txt(p, '.cmp');
  check('duas guardadas: comparadas sozinhas, com os pontos de cada uma', (await props()).length === 2 && /Caxias Proposta A Com <b>ASG<\/b> 5/.test(cmp) && /ASG R\$ [\d.]+ 2 pontos − \d+% R\$ [\d.]+ 5 pontos − \d+%/.test(cmp), cmp);
  const esp = await p.evaluate(() => { const l = JSON.parse(localStorage.gn_pontos_prop), d = gnPontos.estado.base.L.find(x => x.k === 'CAXIAS').d, w = gnPontos.estado.sem === 'soma' ? d : d.filter(x => x.i === gnPontos.estado.sem); return l.map(x => { const q = gnPontos.puro.quadro(w, x.P); return 'R$ ' + Math.round(q.som * x.P.ASG).toLocaleString('pt-BR'); }); });
  check('valores iguais aos da conta da tela', new RegExp('ASG ' + esp[0].replace(/[$.]/g, '\\$&') + ' .*' + esp[1].replace(/[$.]/g, '\\$&')).test(cmp), [esp, cmp]);
  await p.tap('#pts-prop .st:first-child button:first-child'); check('usar uma proposta põe os pontos dela na tela, sem mexer nas guardadas', (await asg()) === '2' && (await props()).map(x => x.P.ASG).join() === '2,5', [await asg(), await props()]);
  await p.tap('.st[data-s="ASG"] button:last-child'); check('mudar a tela não muda a proposta', (await props())[0].P.ASG === 2 && !/na tela agora/.test((await txt(p, '#pts-prop .lista'))));
  await p.selectOption('#pts-cA', 'tela'); cmp = await txt(p, '.cmp'); check('compara o que está na tela com a guardada', /Na tela agora Com <b>/.test(cmp) && /ASG R\$ [\d.]+ 3 pontos/.test(cmp), cmp);
  await p.selectOption('#pts-cB', 'tela'); check('nunca compara com ela mesma: troca de lado', (await p.inputValue('#pts-cA')) !== 'tela' && (await p.inputValue('#pts-cB')) === 'tela');
  aceita = false; await p.fill('#pts-nome', 'proposta a'); await p.tap('#pts-guardar'); check('nome repetido pergunta; Cancelar não troca', /Já existe "Proposta A"/.test(dlg.pop()) && (await props())[0].P.ASG === 2);
  aceita = true; await p.tap('#pts-guardar'); check('OK troca os pontos, sem criar outra', (await props()).length === 2 && (await props())[0].P.ASG === 3);
  // Digitou os pontos e tocou direto em Guardar: vale o número novo, e o toque não se perde.
  await p.fill('.st[data-s="ASG"] input', '4,5'); await p.tap('#pts-guardar'); await p.waitForTimeout(350); check('digitou e guardou direto', (await props()).length === 3 && (await props())[2].P.ASG === 4.5 && (await props())[2].n === 'Proposta B', await props());
  await p.fill('.st[data-s="ASG"] input', '6'); await p.tap('#pts-prop .st:first-child button:first-child'); await p.waitForTimeout(350); check('digitou e tocou em Usar: o toque não se perde', (await asg()) === '3', await asg());
  const rc = await p.evaluate(() => { let o = null, u = ''; const g = window.gnRelatorioPDF, w = window.open; window.gnRelatorioPDF = x => { o = x; }; window.open = x => { u = x; }; gnPontos.pdfComparacao(); gnPontos.wppComparacao(); window.gnRelatorioPDF = g; window.open = w; return { o, w: decodeURIComponent(u.split('text=')[1] || ''), html: gnRelatorioHtml(o) }; });
  check('comparação no WhatsApp e no PDF, sem nome de pessoa e com o HTML do nome escapado', /DUAS PROPOSTAS/.test(rc.w) && (rc.w.match(/Maior queda/g) || []).length === 2 && (rc.o.html.match(/Maior queda/g) || []).length === 2 && ['Proposta B (4,5)', '\u2212'].every(s => rc.o.html.includes(s)) && !/Gil|Sara|Caio|Beto|Rui|Ada/.test(rc.w + rc.o.html) && !/Com <b>/.test(rc.o.html) && /Com &lt;b&gt;/.test(rc.o.html), rc);
  if (process.env.GN_FOTOS) { fs.writeFileSync(process.env.GN_FOTOS + '/cmp.html', rc.html); await p.evaluate(() => document.getElementById('pts-nome').scrollIntoView()); await p.screenshot({ path: process.env.GN_FOTOS + '/prop1.png' }); await p.evaluate(() => document.querySelector('.par').scrollIntoView({ block: 'start' })); await p.evaluate(() => scrollBy(0, -140)); await p.screenshot({ path: process.env.GN_FOTOS + '/prop2.png' }); }
  check('propostas cabem em 360 px', await p.evaluate(() => [...document.querySelectorAll('#pts *')].every(e => e.getBoundingClientRect().right <= 361) && [...document.querySelectorAll('#pts button')].every(e => e.offsetHeight >= 44)));
  aceita = false; await p.tap('#pts-prop .st:last-child button:last-child'); check('apagar pergunta; Cancelar mantém', /Apagar "Proposta B"/.test(dlg.pop()) && (await props()).length === 3);
  aceita = true; await p.tap('#pts-prop .st:last-child button:last-child'); check('OK apaga só ela', (await props()).map(x => x.n).join() === 'Proposta A,Com <b>ASG</b> 5');
  dlg.length = 0; await p.evaluate(() => { for (let i = 0; i < 9; i++) gnPontos.guardarProp(); }); check('no máximo 10, com aviso', (await props()).length === 10 && /no máximo 10/.test(dlg.pop()), dlg);
  dlg.length = 0; await p.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === 'gn_pontos_prop') throw new Error('cheia'); return s.apply(this, arguments); }; gnPontos.nome('Proposta A'); gnPontos.guardarProp(); Storage.prototype.setItem = s; gnPontos.nome(''); });
  check('memória cheia: avisa, as de antes ficam', /Não deu para guardar/.test(dlg.pop()) && (await props()).length === 10);
  await p.tap('text=Voltar aos pontos iniciais');
  // A nota de disciplina é gravada pelo Painel ao abrir, em qualquer aba.
  const gravou = a.rede.filter(u => !/^GET|gn_nota_gravar/.test(u));
  check('nada foi gravado, e o simulador nem fala com o banco', !gravou.length && !/fetch|rpc|SB_URL/.test(fs.readFileSync(C.pub('gn-comissao-pontos.js'), 'utf8')), gravou);
  await p.tap('.st[data-s="ASG"] button:last-child'); await p.reload(); await C.esperarApp(p, ['LOJAS_LISTA', '_dashTab', 'DASH_GRUPOS'], ['renderDashboard', '_setDashTab']); await a.montar(); await p.waitForTimeout(500);
  check('reabriu o app: loja e pontos como ficaram', (await p.inputValue('#pts-loja')) === 'CAXIAS' && (await p.inputValue('.st[data-s="ASG"] input')) === '3', await p.evaluate(() => [localStorage.getItem('gn_pontos_sim'), document.getElementById('pts-loja').value, gnPontos.estado.P.ASG]));
  check('e as propostas continuam guardadas', (await props()).length === 10 && /Com <b>ASG<\/b> 5/.test(await txt(p, '#pts-prop')));
  await p.evaluate(() => { _dashComissoesAll = null; renderDashboard(); }); check('sem os dados ainda: carregando, sem erro', !(await p.$('#pts')));
  await p.evaluate(() => { _dashComissoesAll = []; renderDashboard(); }); check('sem leitura: diz que não deu', /Não deu para ler as gorjetas/.test(await txt(p)));
  check('sem erro de JavaScript', !a.erros.length, a.erros); await a.x.close();

  a = await abrir('supervisor', 1200); p = a.p;
  check('supervisor não vê a aba nem os valores', await p.evaluate(() => !DASH_GRUPOS.some(g => g.abas.some(x => x[0] === 'pontos'))) && !(await p.$('#pts')) && !/🎯 Pontos/.test(await txt(p)), (await txt(p)).slice(0, 300));
  await a.x.close(); a = await abrir('mestre', 1200);
  check('mestre no computador: aba na fila e simulador aberto', /🎯 Pontos/.test(await txt(a.p)) && !!(await a.p.$('#pts')) && !a.erros.length, a.erros);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('FALHOU:', e); process.exit(1); });
