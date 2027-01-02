// Botão Atualizar do RH, da Manutenção e do Caixa: não leu não é "nenhum" nem R$ 0,00 (02/01/2027).
// Pedido do dono: "Pode corrigir os três". Com a internet cortada (toda ou no meio da leitura) cobra:
//  - RH: as 12 abas mantêm os números, com aviso, hora e Tentar de novo; o aviso não some ao redesenhar; semana nova que não
//    abre não mostra zero e tem "Voltar ao que eu via"; resposta atrasada não entra por cima de outra aba;
//  - RH › conferência: caixa já conferido nunca abre como se não tivesse sido, e a de outra pessoa não é coberta;
//  - Manutenção: registro oficial não some da conta; 🔄 relê Visitas e Auditoria; sem ler, não oferece registrar visita;
//  - Caixa: lançamento não some; cancelamento não lido não vira "não respondido"; reabrir conferido sem ler não passa.
// Contraprova: GN_PUB=<pasta public antiga> falha. Dados inventados.
const C = require('../_env'), path = require('path');
const { chromium } = require('playwright');
const PUB = process.env.GN_PUB || C.PUBLIC || path.dirname(C.pub('gn-rh.html')), F = process.env.GN_FOTOS;
const SB = require('fs').readFileSync(path.join(C.FIXTURES || __dirname + '/../fixtures', 'supabase.min.js'), 'utf8');
const rh = require('../fixtures/rh_dados'), cx = require('../fixtures/caixa_dados');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 700)); };
const AV = /Não deu para atualizar/, foto = async (p, n) => { if (F) await p.screenshot({ path: path.join(F, n + '.png') }); };
let browser;
// corta: RegExp do que cai; segura: RegExp do que demora `ms`.
async function pagina(arq, hora, w, ls, resp) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
  await C.fixarRelogio(ctx, hora);
  const x = { ctx, corta: null, segura: null, gravou: [], pediu: [], erros: [], dialogos: [] };
  await ctx.route(/^https:/, r => r.abort());
  await ctx.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }));
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), u = decodeURIComponent(q.url().split('/rest/v1/')[1]), m = q.method();
    if (x.corta && x.corta.test(u)) return r.abort('internetdisconnected');
    x.pediu.push(u); if (!/GET|HEAD/.test(m)) x.gravou.push(m + ' ' + u + ' ' + (q.postData() || ''));
    let d = resp(u, m, q, x); if (d === undefined) d = [];
    if (x.segura && x.segura.test(u)) await new Promise(z => setTimeout(z, 700));
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/pgrst\.object/.test(q.headers().accept || '') ? d[0] || null : d) }).catch(() => {});
  });
  await ctx.addInitScript(ls => { Object.entries(ls).forEach(([k, v]) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v.replace('"TS"', Date.now()))); localStorage.setItem('gn_aviso_guia_v1', '1');
    const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms >= 600 && ms <= 5000 ? ms / 12 : ms, ...a);   // as novas tentativas do supabase-js somam 7 s
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso,#gn-vend-overlay,#gn-desp-overlay,[id^="gn-"][id$="-bloqueio"]{display:none!important}'; document.head.appendChild(s); }); }, ls);
  const p = x.p = await ctx.newPage(); p.setDefaultTimeout(4000); p.on('pageerror', e => x.erros.push(String(e))); p.on('dialog', d => { x.dialogos.push(d.message()); d.accept(); });
  await p.goto('file://' + path.join(PUB, arq)); return x;
}
const txt = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, s);
const dif = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return [i, a.slice(Math.max(0, i - 30), i + 90), b.slice(Math.max(0, i - 30), i + 90)]; };
const semAviso = t => t.replace(/⚠️ Não deu para atualizar\..*?Tentar de novo ?/, '').trim();

async function testaRH() {
  const conf = {}; rh.busca('https://x/rest/v1/gn_caixa_fechamento?select=*').forEach(f => conf[f.id] = { conferido_por: 'RH Um', conferido_em: '2026-12-30T10:00:00Z', tem_divergencia: false, itens: {} });
  const nova = () => pagina('gn-rh.html', '2026-12-30T11:20:00-03:00', 1000, { gn_session_v1: '{"id":1,"nome":"Teste","loja":"GERAL","cargo":"mestre","ts":"TS","permissoes":{"rh":true}}' }, (u, m, q, x) => {
    if (m !== 'GET' && m !== 'HEAD') return [{ rev: 2 }];
    if (/^gn_lojas.*select=all_data,rev/.test(u)) return [{ all_data: { caixa_conferencias: x.conf || conf }, rev: 1 }];
    if (/select=[^&]*caixa_conferencias/.test(u)) return [{ loja: 'BANGU', caixa_conferencias: x.conf || conf }];
    return rh.busca(q.url()); });
  const pronto = x => x.p.waitForFunction(() => !document.getElementById('app').classList.contains('hidden') && !document.querySelector('#content .spin'), null, { timeout: 15000 });
  const ir = async (x, f) => { await x.p.evaluate(f); await x.p.waitForTimeout(40); await pronto(x); }, T = x => txt(x.p, '#content');
  await Promise.all([['operacoes', 'financeiro', 'auditoria', 'ferias'], ['rh', 'dossie', 'vencimentos', 'documentos'], ['despesas', 'comparativo', 'avarias', 'admissoes']].map(async g => {
    const x = await nova(); await pronto(x); await x.p.evaluate(() => { S.opMode = 'sem'; });
    for (const t of g) {
      await ir(x, `setTab('${t}')`); const bom = await T(x); x.corta = /./; await ir(x, 'recarregar()'); const c = await T(x);
      check(`RH ${t}: sem internet, tudo continua na tela, com aviso, hora e Tentar de novo`, AV.test(c) && /é das \d\d:\d\d/.test(c) && /Tentar de novo/.test(c) && semAviso(c) === bom, dif(bom, semAviso(c)));
      if (t === 'financeiro') await foto(x.p, 'rh');
      x.corta = null; await x.p.click('.gn-leitura-aviso button').catch(() => {}); await x.p.waitForTimeout(40); await pronto(x); check(`RH ${t}: Tentar de novo resolve`, await T(x) === bom && /Atualizado às/.test(await txt(x.p, 'body')));
    }
    check('RH: sem erro de JavaScript (' + g[0] + ')', !x.erros.length, x.erros); await x.ctx.close();
  }));
  await Promise.all([async () => {   // parte da leitura
    const x = await nova(); await pronto(x); await ir(x, "setTab('financeiro')"); const bom = await T(x);
    for (const [n, re] of [['caixas', /^gn_caixa_fechamento/], ['comprovantes', /^gn_caixa_comprovante/], ['conferências', /caixa_conferencias/], ['fotos de gorjeta', /^gn_comissao_foto/], ['bandas', /^gn_trios/]]) {
      x.corta = re; await ir(x, 'recarregar()'); const c = await T(x), n2 = await x.p.evaluate(() => Object.keys(S.caixaConferencias).length);
      check('RH financeiro, só ' + n + ' caiu: nada vira zero nem "pendente"', AV.test(c) && semAviso(c) === bom && n2 === 36, [dif(bom, semAviso(c)), n2]); }
    x.corta = /./; await x.p.evaluate(() => renderFinanceiro()); await x.p.waitForTimeout(50); check('RH: o aviso não some quando a aba se redesenha', AV.test(await T(x)));
    await ir(x, 'navegarFinSemana(-1)'); let c = await T(x);
    check('RH: semana que não abriu não mostra R$ 0,00', AV.test(c) && /Ainda não sei/.test(c) && !/R\$/.test(c), c.slice(0, 200));
    await x.p.click('text=Voltar ao que eu via').catch(() => {}); await x.p.waitForTimeout(60); c = await T(x);
    check('RH: "Voltar ao que eu via" traz a semana de antes, ainda com aviso', semAviso(c) === bom && AV.test(c), dif(bom, semAviso(c)));
    x.corta = null; await ir(x, 'recarregar()'); check('RH: voltou a internet, volta ao normal', await T(x) === bom);
    // abriu já sem ler
    x.corta = /^gn_banco_horas/; await ir(x, "setTab('rh')"); c = await T(x); check('RH banco de horas sem ler: não diz "sem dados"', AV.test(c) && !/Sem dados/.test(c), c.slice(0, 200)); x.corta = null;
    // resposta atrasada
    x.segura = /^gn_caixa_fechamento/; await x.p.evaluate(() => { setTab('despesas'); setTimeout(() => setTab('ferias'), 100); }); await x.p.waitForTimeout(1300); x.segura = null;
    check('RH: resposta atrasada não entra por cima de outra aba', /^Férias/.test(await T(x)), (await T(x)).slice(0, 80));
    check('RH: nada gravado nas leituras', !x.gravou.filter(g => !/gn_admissoes/.test(g)).length, x.gravou); await x.ctx.close();
  }, async () => {   // conferência
    const x = await nova(); x.conf = {}; await pronto(x); await ir(x, "setTab('financeiro')");
    const salvar = async () => { x.gravou.length = 0; await x.p.evaluate(async () => { const r = S.caixaSemana[0]; await verConferencia(r.loja, r.data, r.id); document.querySelectorAll('.conf-input').forEach(i => { i.value = '1'; }); await salvarConferencia(r.id, r.loja); }); await x.p.waitForTimeout(100); return x.gravou.filter(g => /caixa_conferencias/.test(g)); };
    x.conf = conf; let g = await salvar();
    check('conferência: outra pessoa conferiu no meio, não grava por cima e diz quem', !g.length && /já foi conferido por RH Um/.test(await txt(x.p, 'body')), g);
    x.conf = {}; g = await salvar(); check('conferência: caixa sem conferência grava como sempre', g.length === 1, x.gravou);
    await x.ctx.close();
  }].map(f => f()));
}

async function testaManut() {
  const dia = '2027-01-01', it = (id, descricao, e) => Object.assign({ id, tipo: 'Estrutura', descricao, setor: 'Salão', status: 'Pendente', prioridade: 'Normal', criado_em: dia + 'T10:00:00Z' }, e);
  const nova = (corta, w) => pagina('gn-manutencao.html', dia + 'T10:00:00-03:00', w || 390, { gn_manut_v1: '{"id":7,"nome":"Teste","cargo":"mestre","loja":"GERAL","permissoes":{"manutencao":true,"master":true},"ts":"TS"}', gn_mn_menu: null, gn_mn_pc: null }, u => {
    if (/^gn_usuarios/.test(u)) return [{ nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { manutencao: true, master: true } }];
    if (/gn_manut_chamados/.test(u)) return { rows: [{ loja: 'Bangu', data_operacao: dia, manutencao: [it(1, 'Porta solta'), it(2, 'Telha quebrada')] }], inicios: [], resolvidos: [] };
    if (/^gn_lojas/.test(u)) return [{ loja: 'NORTE', manut_oficial_items: [it('of1', 'Letreiro apagado', { prioridade: 'Urgente', created_at: dia })] }];
    if (/^gn_manut_visitas/.test(u)) return [{ id: 1, loja: 'Bangu', data: dia, hora_chegada: '09:10', hora_saida: null, oficial: 'Oficial Exemplo' }];
    if (/^gn_manut_auditoria/.test(u)) return [{ acao: 'ALTERAR_STATUS', detalhes: { loja: 'Bangu', setor: 'Salão', status: 'Resolvido' }, usuario: 'Exemplo', criado_em: dia + 'T10:00:00Z' }]; });
  const x = await nova(), p = x.p; await p.waitForFunction(() => /pendente/.test(document.getElementById('hdr-sub').textContent));
  const tudo = async () => (await txt(p, '#mn-aviso')) + ' | ' + (await txt(p, '#lista')), toca = async () => { await p.click('#btnRef'); await p.waitForTimeout(150); };
  const bom = await txt(p, '#lista'), sub = await txt(p, '#hdr-sub');
  for (const [n, re] of [['tudo', /./], ['só os registros oficiais', /^gn_lojas/], ['só as exclusões', /^gn_chk_auditoria/]]) { x.corta = re; await toca();
    check('Manutenção, caiu ' + n + ': lista, conta e hora iguais, com aviso que fica', await txt(p, '#lista') === bom && await txt(p, '#hdr-sub') === sub && AV.test(await tudo()), (await tudo()).slice(0, 200)); }
  await foto(p, 'manut');
  x.corta = null; await p.click('#mn-aviso button').catch(() => {}); await p.waitForTimeout(150); check('Manutenção: Tentar de novo tira o aviso e diz a hora', !AV.test(await tudo()) && /Atualizado às/.test(await txt(p, '#toast')));
  for (const f of ['Visitas', 'Auditoria']) { await p.evaluate(f => setFiltro(f), f); await p.waitForTimeout(150); const b = await txt(p, '#lista'), t = f === 'Visitas' ? /^gn_manut_visitas/ : /^gn_manut_auditoria/;
    x.pediu.length = 0; await toca(); check('Manutenção ' + f + ': o 🔄 relê a aba', x.pediu.some(u => t.test(u)), x.pediu);
    x.corta = t; await toca(); check('Manutenção ' + f + ': caiu, a lista fica com aviso', await txt(p, '#lista') === b && AV.test(await tudo()), (await tudo()).slice(0, 200)); x.corta = null; await toca(); }
  await p.evaluate(() => setFiltro('Visitas')); await p.waitForTimeout(100); x.corta = /./; await p.evaluate(() => setPeriodo('90d')); await p.waitForTimeout(150); let t = await tudo();
  check('Manutenção Visitas, período não lido: não diz "nenhuma" nem oferece registrar', AV.test(t) && !/Nenhuma|Registrar Nova/.test(t), t.slice(0, 200));
  x.corta = null; await p.click('#mn-aviso button').catch(() => {}); await p.waitForTimeout(150); check('Manutenção Visitas: lida, mostra a visita em andamento', /VISITA EM ANDAMENTO/i.test(await tudo()));
  check('Manutenção: sem erro de JavaScript', !x.erros.length, x.erros); await x.ctx.close();
  for (const w of [390, 1366]) { const y = await pagina('gn-manutencao.html', dia + 'T10:00:00-03:00', w, { gn_manut_v1: '{"id":7,"nome":"Teste","cargo":"mestre","loja":"GERAL","permissoes":{"master":true},"ts":"TS"}', gn_mn_menu: null, gn_mn_pc: null }, () => []); y.corta = /./; await y.p.reload(); await y.p.waitForTimeout(700);
    const b = await txt(y.p, 'body'); check('Manutenção aberta sem internet (' + w + '): aviso, e nenhum "0 pendentes"', AV.test(b) && !/\b0 (chamados|pendentes|abertos)|nada esperando/i.test(b), b.slice(0, 500)); await y.ctx.close(); }
}

async function testaCaixa() {
  const x = await pagina('gn-caixa.html', '2026-12-30T21:20:00-03:00', 390, { gn_session_v1: JSON.stringify({ ...cx.GENTE, ts: 'TS' }), gn_cracha_v1: JSON.stringify({ token: 'tk', usuario_id: cx.GENTE.id }), gn_cx_menu: null }, (u, m, q) =>
    /verificar_login/.test(u) ? [{ id: 2, nome: 'Bia', cargo: 'gerente', ativo: true }] : m === 'GET' ? cx.busca(q.url()) : []);
  const p = x.p, H = () => txt(p, '#homeConteudo'), espera = ms => p.waitForTimeout(ms); await p.waitForFunction(() => /RECENTES/i.test(document.getElementById('homeConteudo').innerText)); await espera(150);
  const bom = await H(); x.corta = /./; await p.evaluate(() => mostrarHome()); await espera(200); let c = await H();
  check('Caixa, lista sem internet: continua, com aviso e sem inglês', AV.test(c) && semAviso(c) === bom && !/Failed|Erro:/.test(c), c.slice(0, 300)); await foto(p, 'caixa_lista');
  x.corta = null; await p.click('.gn-leitura-aviso button').catch(() => {}); await p.waitForFunction(() => /RECENTES/i.test(document.getElementById('homeConteudo').innerText) && !document.querySelector('#homeConteudo .gn-leitura-aviso')).catch(() => {}); c = await H(); check('Caixa, lista: Tentar de novo resolve', c === bom, dif(bom, c));
  x.corta = /^gn_lojas/; await p.evaluate(() => mostrarHome()); await espera(200); check('Caixa: sem ler a conferência do RH, diz que o selo pode faltar', /selo "Conferido" pode estar faltando/.test(await H())); x.corta = null;
  const st = () => p.evaluate(() => [S.comprovantes, S.saidas, S.cancel, S.transf, S.refeito].map(l => l.length).join()), abre = async () => { await p.evaluate(id => acessarCaixaDireto(id), cx.AB); await espera(250); };
  await abre(); const cheio = await st(); check('Caixa aberto sem aviso', !(await txt(p, '#cx-aviso-leitura')) && cheio === '6,2,1,1,0', cheio);
  x.corta = /./; await p.evaluate(() => refreshCaixaVivo()); await espera(100); check('Caixa: a atualização de 30 s sem internet não tira lançamento', await st() === cheio);
  await p.evaluate(() => irPara('hist')); await espera(150); check('Caixa, histórico sem internet: aviso com Tentar de novo', AV.test(await txt(p, '#listaHist')));
  x.corta = /^gn_caixa_(cancel|transf)/; await abre(); c = await txt(p, '#cx-aviso-leitura');
  check('Caixa: cancelamentos não lidos, o caixa abre e diz o que falta ler', /Ainda não li os cancelamentos e as transferências/.test(c) && /^6,2/.test(await st()), c); await p.evaluate(() => irPara('fechar')); await foto(p, 'caixa');
  x.dialogos.length = 0; x.gravou.length = 0; await p.evaluate(() => declararSemCancelamento()); await p.evaluate(() => { window.__w = 0; window.open = () => { window.__w++; return null; }; enviarWhats(); });
  check('Caixa: sem ler, não assina "dia sem cancelamento" nem manda relatório', x.dialogos.length === 2 && x.dialogos.every(d => /Ainda não consegui ler/.test(d)) && !x.gravou.length && await p.evaluate(() => !window.__w), x.dialogos);
  await p.evaluate(() => fecharCaixa()); check('Caixa: sem ler, fechar avisa em vez de dizer que falta responder', /Ainda não consegui ler/.test(x.dialogos.slice(-1)[0]), x.dialogos.slice(-1));
  x.corta = null; await p.waitForFunction(() => !document.getElementById('cx-aviso-leitura'), null, { timeout: 5000 }).catch(() => {}); check('Caixa: a internet voltou, lê sozinho e o aviso sai', await st() === cheio && !(await txt(p, '#cx-aviso-leitura')));
  const reabre = async () => { x.gravou.length = 0; await p.evaluate(id => { voltarTurno(); reabrirDoHome(id); document.getElementById('reabrirNome').value = 'Bia'; document.getElementById('reabrirSenha').value = '123456'; }, cx.OK); await p.evaluate(() => confirmarReabrir()); await espera(150); return [await txt(p, '#reabrirErro'), x.gravou.filter(g => /ABERTO/.test(g)).length]; };
  x.corta = /^gn_lojas/; let r = await reabre(); check('Caixa conferido: sem conseguir ler a conferência, gerente não reabre', /não consegui ver se o RH já conferiu/.test(r[0]) && !r[1], r);
  x.corta = null; r = await reabre(); check('Caixa conferido: lida, continua só com senha mestra', /só senha mestra/.test(r[0]) && !r[1], r);
  check('Caixa: sem erro de JavaScript', !x.erros.length, x.erros); await x.ctx.close();
}
(async () => {
  browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  for (const f of [testaRH, testaManut, testaCaixa]) await f().catch(e => check(f.name + ' até o fim', false, String(e).slice(0, 400)));
  await browser.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
