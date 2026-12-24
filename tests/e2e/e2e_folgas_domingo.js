// Conferência obrigatória das folgas no domingo de manhã (gn-folgas-domingo.js, 23/12/2026).
// "ele fica como obrigatório, como se fosse uma trava" + "mostrando para eles o qual eles vão
//  precisar trocar [...] precisa obrigatoriamente passar a folga da semana para o domingo".
const fs = require('fs');
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
if (!fs.existsSync(CAMINHOS.pub('gn-folgas-domingo.js'))) { console.log('FALHOU: a conferência não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }

const D = { '.': 'PRESENTE', F: 'FOLGA', n: 'NÃO TRABALHADO', v: 'FÉRIAS' };
const pes = (nome, setor, sexo, dias, extra) => Object.assign({ nome, setor, sexo, tipo: 'CLT / MENSALISTA', ferias_ini: '', ferias_fim: '', admissao: '2024-01-01', dias: [...dias].map(x => D[x]),
  horario_dias: [...dias].map(x => x === '.' ? { entrada: '10:00', saida: '18:20' } : { entrada: '', saida: '' }), turnos: Array(7).fill(null) }, extra || {});
// Semana 51 = 28/12 a 03/01. Domingo 03/01 → cobra a 52 (04/01 a 10/01). Índice 0 = 05/01/2026.
const EQ = () => [
  pes('Gerson GER', 'Gerente', 'M', '.F.F...'), pes('Sonia SUB', 'Sub Gerente', 'F', '..F.F..'),
  pes('Joana SALAO', 'Salão', 'F', '..FF...'), pes('Paula SALAO', 'Salão', 'F', '.F.F...'), pes('Rita SALAO', 'Salão', 'F', 'F..F...'), pes('Vera SALAO', 'Salão', 'F', 'FF.....'),
  pes('Caio COZ', 'Cozinha', 'M', '.FF....'), pes('Davi COZ', 'Cozinha', 'M', 'F.F....'), pes('Hora HORISTA', 'Salão', 'M', '.......', { tipo: 'HORISTA' }),
];
const dadosBase = () => { const o = { ferias_geral: { a: 1 } }; [48, 49, 50, 51].forEach(k => { o[k] = { brutos: Array(7).fill(0), funcs: EQ(), dist: 'SIM', vDist: 0, saldoSaida: 0, motivo: '' }; }); return o; };

// Servido por http: sob file:// o Chromium perde localStorage no reload (ver _env.js).
const SB_LIB = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css' };
const srv = require('http').createServer((q, r) => {
  const f = CAMINHOS.pub(decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '').replace(/\.\./g, ''));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPO[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); });
});
(async () => {
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); const RAIZ = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  async function abrir(arquivo, o) {
    o = o || {};
    const banco = o.banco || { ad: o.dados || dadosBase(), rev: 5, patches: [], audit: [], travas: [], logins: [], leituras: 0 };
    const ctx = await browser.newContext({ viewport: { width: o.larg || 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, o.quando || '2027-01-03T09:30:00-03:00');
    const cargo = o.cargo || 'gerente', loja = o.loja || 'ITAQUERA';
    await ctx.addInitScript(([s, k]) => { try { if (!localStorage.getItem('_ini')) { localStorage.setItem('_ini', '1'); localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem(k, JSON.stringify(Object.assign(s, { ts: Date.now() }))); } } catch (e) {} },
      [{ id: 77, nome: 'Gerson', cargo, loja, permissoes: o.perm || {} }, 'gn_session_v1']);
    await ctx.route('**/cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }) : r.abort());
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = decodeURIComponent(q.url()), m = q.method();
      const json = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (o.semRede) return r.abort();
      if (/gn_comissoes\?loja=eq\./.test(u)) {
        if (m === 'PATCH') {
          if (o.conflito) { const f = o.conflito; o.conflito = null; f(banco); }
          const rev = (u.match(/rev=eq\.(\d+)/) || [])[1];
          if (rev !== undefined && Number(rev) !== banco.rev) return json([]);
          const b = JSON.parse(q.postData()); banco.ad = b.all_data; banco.rev++; banco.patches.push(b.all_data); return json([{ rev: banco.rev }]);
        }
        if (/select=all_data->folgas_conf/.test(u)) { banco.leituras++; return json([{ folgas_conf: banco.ad.folgas_conf || null }]); }
        if (/all_data->/.test(u)) { const out = {}; (u.match(/all_data->"?(\d+)"?/g) || []).forEach(x => { const k = x.match(/\d+/)[0]; out[k] = banco.ad[k] || null; }); return json([out]); }
        return json([{ all_data: banco.ad, rev: banco.rev }]);
      }
      if (/rpc\/verificar_login/.test(u)) {
        const b = JSON.parse(q.postData()); banco.logins.push(b.p_nome);
        const L = { 'Sonia|certa': { id: 78, nome: 'Sonia', cargo: 'sub_gerente', loja: 'ITAQUERA' }, 'Outro|certa': { id: 79, nome: 'Outro', cargo: 'gerente', loja: 'BANGU' }, 'Caixa|certa': { id: 80, nome: 'Caixa', cargo: 'caixa', loja: 'ITAQUERA' }, 'Sup|certa': { id: 81, nome: 'Sup', cargo: 'supervisor', loja: 'GERAL' } }[b.p_nome + '|' + b.p_senha];
        return json(L ? [L] : []);
      }
      if (/gn_lojas_status/.test(u)) return json([{ loja_slug: 'campo_grande', ativa: false, desde: '2026-12-10' }]);
      if (/rpc\/gn_travas_sync/.test(u)) { banco.travas.push(JSON.parse(q.postData())); return json(1); }
      if (/gn_chk_auditoria/.test(u) && m === 'POST') { banco.audit.push(...[].concat(JSON.parse(q.postData()))); return json([], 201); }
      if (o.rota) { const x = o.rota(u, q); if (x !== undefined) return json(x); }
      if (/pgrst\.object/.test(String(q.headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
      return json([]);
    });
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(arquivo + ': ' + String(e.message || e)));
    await page.goto(RAIZ + arquivo);
    await page.waitForFunction(() => !!window.gnFolgas, null, { timeout: 30000 });
    await page.waitForTimeout(o.espera || 3500);
    return { ctx, page, banco };
  }
  const tela = p => p.evaluate(() => { const e = document.getElementById('gn-folgas-bloqueio'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  const bt = (p, a, k) => p.evaluate(([a, k]) => { const b = document.querySelector('#gn-folgas-bloqueio [data-a="' + a + '"]' + (k === null ? '' : '[data-k="' + k + '"]')); if (!b || b.disabled) return false; b.click(); return true; }, [a, k === undefined ? null : k]);
  const cartao = (p, nome) => p.evaluate(n => { const c = [...document.querySelectorAll('#gn-folgas-bloqueio [data-pessoa]')].find(x => x.querySelector('.q').textContent.indexOf(n) === 0); return c ? { k: c.dataset.pessoa, t: c.innerText.replace(/\s+/g, ' ') } : null; }, nome);

  // ── 1) Quando cobra ─────────────────────────────────────────────────────────
  let a = await abrir('gn-pedidos.html', {});
  const al = await a.page.evaluate(() => ['2026-12-26T12:00', '2026-12-27T04:59', '2026-12-27T05:00', '2026-12-28T10:00', '2026-12-29T10:00', '2027-01-03T04:30', '2027-01-03T05:00', '2027-01-04T04:00', '2027-01-06T10:00', '2027-01-10T08:00'].map(x => { const r = gnFolgas.alvo(new Date(x + ':00-03:00')); return r ? r.seg + r.modo[0] + r.idx + ':' + r.passados : '-'; }));
  check('sábado e madrugada de domingo não cobram; 27 e 28/12 só avisam; de 03/01 5h em diante trava', al.join(' ') === '- - 2026-12-28a51:0 2026-12-28a51:0 - - 2027-01-04t52:0 2027-01-04t52:0 2027-01-04t52:2 2027-01-11t53:0', al);

  // ── 2) A porta nos outros apps ──────────────────────────────────────────────
  let t = await tela(a.page);
  check('Pedidos no domingo 03/01: coberto, com o caminho pro Check-list', /Confirme as folgas de 04\/01 a 10\/01/.test(t) && /Conferir as folgas agora/.test(t), t);
  check('…na trava não existe "Deixar para depois"', !/Deixar para depois/.test(t) && /Liberar hoje com senha/.test(t) && /Sair da conta/.test(t), t);
  check('…e a trava fica registrada pro Painel', a.banco.travas.some(x => JSON.stringify(x).indexOf('folgas') >= 0), a.banco.travas);
  await bt(a.page, 'sup'); await a.page.fill('#gnfd-snome', 'Sonia'); await a.page.fill('#gnfd-ssenha', 'certa'); await bt(a.page, 'supok'); await a.page.waitForTimeout(400);
  check('liberar: senha de sub não serve', /não é supervisor/.test(await tela(a.page)));
  await a.page.fill('#gnfd-snome', 'Sup'); await bt(a.page, 'supok'); await a.page.waitForTimeout(600);
  check('liberar: supervisor libera o dia, com registro', !(await tela(a.page)) && a.banco.audit.some(x => x.acao === 'LIBERAR_FOLGAS_HOJE' && x.usuario === 'Sup'), a.banco.audit);
  await a.page.reload(); await a.page.waitForTimeout(2500);
  check('…e continua liberado depois de recarregar', !(await tela(a.page)));
  await a.ctx.close();

  // ── 3) Quem não trava ───────────────────────────────────────────────────────
  for (const [n, arq, o] of [['Caixa (app)', 'gn-caixa.html', {}], ['caixa', 'gn-pedidos.html', { cargo: 'caixa' }], ['estoquista', 'gn-pedidos.html', { cargo: 'estoquista' }], ['supervisor', 'gn-pedidos.html', { cargo: 'supervisor', loja: 'GERAL' }], ['mestre', 'gn-pedidos.html', { cargo: 'mestre', loja: 'GERAL' }],
    ['Maglia', 'gn-pedidos.html', { loja: 'MAGLIA' }], ['Campo Grande (inativa)', 'gn-pedidos.html', { loja: 'CAMPO GRANDE' }], ['sem internet', 'gn-pedidos.html', { semRede: true }], ['sábado', 'gn-pedidos.html', { quando: '2027-01-02T22:00:00-03:00' }],
    ['domingo antes das 5h', 'gn-pedidos.html', { quando: '2027-01-03T02:00:00-03:00' }]]) {
    const x = await abrir(arq, Object.assign({ espera: 2500 }, o)); check('não trava: ' + n, !(await tela(x.page)), await tela(x.page)); await x.ctx.close();
  }
  a = await abrir('gn-pedidos.html', { cargo: 'sub_gerente' }); check('sub-gerente também é cobrado', /Conferir as folgas agora/.test(await tela(a.page))); await a.ctx.close();
  const conf = dadosBase(); conf.folgas_conf = { 52: { em: 'x', por: 'Sonia' } };
  a = await abrir('gn-pedidos.html', { dados: conf }); check('já confirmado por outra pessoa em outro aparelho: abre', !(await tela(a.page)));
  const antes = a.banco.leituras; await a.page.reload(); await a.page.waitForTimeout(2000); check('…e não consulta mais o banco nessa semana', a.banco.leituras === antes, [antes, a.banco.leituras]); await a.ctx.close();
  for (const f of ['gn-avaliacoes', 'gn-caixa', 'gn-checklist', 'gn-comandas', 'gn-comissoes-mestra', 'gn-comissoes', 'gn-home', 'gn-inventario', 'gn-lojas', 'gn-manutencao', 'gn-pedidos', 'gn-rh', 'gn-usuarios'])
    if (!/<script src="gn-folgas-domingo\.js"/.test(fs.readFileSync(CAMINHOS.pub(f + '.html'), 'utf8'))) check(f + ' carrega a conferência', false);

  // ── 4) O aviso de 27/12 ─────────────────────────────────────────────────────
  a = await abrir('gn-pedidos.html', { quando: '2026-12-27T09:00:00-03:00' });
  t = await tela(a.page); check('27/12: mostra a semana de 28/12, com "Deixar para depois"', /28\/12 a 03\/01/.test(t) && /Deixar para depois/.test(t), t);
  check('…e não registra trava', !a.banco.travas.some(x => JSON.stringify(x).indexOf('folgas') >= 0));
  await bt(a.page, 'depois'); await a.page.waitForTimeout(6000); check('…deixou para depois: não volta no mesmo dia', !(await tela(a.page))); await a.page.reload(); await a.page.waitForTimeout(2500); check('…nem recarregando', !(await tela(a.page))); await a.ctx.close();

  // ── 5) A conferência no Check-list ──────────────────────────────────────────
  a = await abrir('gn-checklist.html', { espera: 5000 }); let p = a.page;
  t = await tela(p); check('Check-list abre a conferência sozinho, com o número de trocas', /trocas? obrigatórias? falta/.test(t) && /folgas de 04\/01 a 10\/01/.test(t), t);
  const joana = await p.evaluate(() => [...document.querySelectorAll('#gn-folgas-bloqueio .gnfd-p.ob')].map(c => c.innerText.replace(/\s+/g, ' ')));
  check('cada troca diz o dia que sai e o domingo que entra', joana.length >= 3 && joana.every(x => /Tirar a folga de (seg|ter|qua|qui|sex|sáb) \d\d\/\d\d Passar para .*dom 10\/01/.test(x)), joana);
  check('…com o motivo (dois domingos seguidos)', joana.some(x => /Trabalha no domingo 03\/01 e não pode trabalhar dois domingos seguidos/.test(x)), joana);
  check('horista fica de fora', !/Hora HORISTA/.test(t));
  check('confirmar bloqueado, dizendo quantas faltam', await p.evaluate(() => { const b = document.querySelector('.gnfd-pe .gnfd-bt'); return b.disabled && /Falta resolver \d/.test(b.textContent); }));
  check('segunda turma listada com a data', /Folgam no domingo seguinte, 17\/01/.test(t), t);
  check('nenhuma gravação só de abrir', a.banco.patches.length === 0);
  for (const larg of [320, 360, 412]) { await p.setViewportSize({ width: larg, height: 700 }); const s = await p.evaluate(() => { const e = document.getElementById('gn-folgas-bloqueio'); return [e.scrollWidth, e.clientWidth, [...e.querySelectorAll('.gnfd-p button')].filter(b => b.scrollWidth > b.clientWidth + 1).length]; }); check('cabe em ' + larg + ' px', s[0] <= s[1] && s[2] === 0, s); }
  await p.setViewportSize({ width: 390, height: 844 });
  // Rascunho
  const k1 = await p.evaluate(() => { const b = document.querySelector('[data-a="trocar"]'); b.click(); return b.dataset.k; });
  t = await tela(p); check('fez uma troca: o cartão fica "Trocado"', /Trocado\. Folga em/.test(t));
  await p.reload(); await p.waitForTimeout(4500); check('recarregou no meio: a troca feita continua', /Trocado\. Folga em/.test(await tela(p)));
  // Tirar o domingo de quem deve não passa
  await bt(p, 'abrir', k1); await p.evaluate(k => document.querySelector('[data-dia="' + k + ',6"]').click(), k1);
  check('tirou o domingo de quem precisa: cobra de novo', /Falta (passar uma folga para o domingo|marcar)/.test(await tela(p)), await tela(p)); await p.evaluate(k => document.querySelector('[data-dia="' + k + ',6"]').click(), k1); await bt(p, 'abrir', k1);
  // Passar a vez
  const vez = await p.evaluate(() => { const b = document.querySelector('[data-a="vez"]'); if (b) b.click(); const o = document.querySelector('[data-a="assume"]'); if (!o) return null; const r = [o.dataset.k, o.dataset.p]; o.click(); return r; });
  t = await tela(p); check('passar a vez: a outra pessoa do setor entra como troca obrigatória', !!vez && await p.evaluate(v => !!document.querySelector('.gnfd-p.ob[data-pessoa="' + v[1] + '"]') && !document.querySelector('.gnfd-p.ob[data-pessoa="' + v[0] + '"]'), vez), vez);
  while (await p.evaluate(() => { const b = document.querySelector('[data-a="trocar"]'); if (b) b.click(); return !!b; }));
  check('todas feitas: o botão libera', await p.evaluate(() => !document.querySelector('.gnfd-pe .gnfd-bt').disabled), await tela(p));
  const shots = process.env.GN_FOTOS; if (shots) await p.screenshot({ path: shots + '/feita.png' });
  await bt(p, 'senha'); await p.fill('#gnfd-nome', 'Outro'); await p.fill('#gnfd-senha', 'certa'); await bt(p, 'gravar'); await p.waitForTimeout(600);
  check('gerente de outra loja não confirma', /não é da gerência desta loja/.test(await tela(p)) && !a.banco.patches.length);
  await p.fill('#gnfd-nome', 'Caixa'); await bt(p, 'gravar'); await p.waitForTimeout(600); check('caixa não confirma', !a.banco.patches.length);
  await p.fill('#gnfd-nome', 'Sonia'); await bt(p, 'gravar'); await p.waitForTimeout(1500);
  t = await tela(p); check('sub confirma com a própria senha', /Folgas confirmadas/.test(t) && /Sonia confirmou/.test(t), t);
  const g = a.banco.ad, sem = g['52'] || { funcs: [] }, porNome = n => sem.funcs.find(f => f.nome === n);
  check('gravou de uma vez a semana e a confirmação', a.banco.patches.length === 1 && g.folgas_conf['52'].por === 'Sonia' && !!g.folgas_conf['52'].em && g.folgas_conf['52'].trocas > 0, g.folgas_conf);
  check('as outras semanas e chaves não mudaram', JSON.stringify(g['51']) === JSON.stringify(dadosBase()['51']) && g.ferias_geral.a === 1);
  const vivos = sem.funcs.filter(f => f.nome && f.tipo !== 'HORISTA');
  check('todos com 2 folgas; horário vazio na folga e preenchido no trabalho', vivos.length === 8 && vivos.every(f => f.dias.filter(d => d === 'FOLGA').length === 2 && f.dias.every((d, i) => (d === 'FOLGA') === !f.horario_dias[i].entrada)), vivos.map(f => [f.nome, f.dias.join().replace(/PRESENTE/g, '.').replace(/FOLGA/g, 'F'), f.horario_dias.map(h => h.entrada)]));
  check('auditoria com quem trocou de que dia pra que dia', a.banco.audit.some(x => x.acao === 'CONFIRMAR_FOLGAS' && x.usuario === 'Sonia' && x.detalhes.trocas.length === g.folgas_conf['52'].trocas), a.banco.audit);
  check('a tela final lista o que avisar pra equipe', /Avise a equipe/.test(t));
  await bt(p, 'fechar'); await p.waitForTimeout(5000); check('entrou no app e não volta', !(await tela(p)));
  const b2 = await abrir('gn-pedidos.html', { banco: a.banco, cargo: 'sub_gerente' }); check('outro aparelho da gerência: já liberado', !(await tela(b2.page))); await b2.ctx.close();
  await a.ctx.close();

  // ── 6) Outro aparelho grava no meio ─────────────────────────────────────────
  const tudo = async pg => { while (await pg.evaluate(() => { const b = document.querySelector('[data-a="trocar"]'); if (b) b.click(); return !!b; })); await bt(pg, 'senha'); await pg.fill('#gnfd-nome', 'Sonia'); await pg.fill('#gnfd-senha', 'certa'); await bt(pg, 'gravar'); await pg.waitForTimeout(2500); };
  a = await abrir('gn-checklist.html', { espera: 5000, conflito: b => { b.ad = JSON.parse(JSON.stringify(b.ad)); b.ad['51'].brutos[6] = 999; b.rev++; } });
  await tudo(a.page); check('gravação de outra coisa no meio: relê, mantém a do outro e confirma', a.banco.ad['51'].brutos[6] === 999 && !!(a.banco.ad.folgas_conf || {})['52'], a.banco.ad.folgas_conf); await a.ctx.close();
  a = await abrir('gn-checklist.html', { espera: 5000, conflito: b => { b.ad = JSON.parse(JSON.stringify(b.ad)); b.ad['51'].funcs[6].dias = [...'F....F.'].map(x => D[x]); b.rev++; } });
  await tudo(a.page); t = await tela(a.page); check('a escala mudou no meio: não grava, avisa e mostra de novo', !(a.banco.ad.folgas_conf || {})['52'] && /mudou em outro aparelho/.test(t), t); await a.ctx.close();

  // ── 7) Falta homem/mulher ───────────────────────────────────────────────────
  const ss = dadosBase(); [48, 49, 50, 51].forEach(k => { ss[k].funcs[2].sexo = ''; ss[k].funcs[6].sexo = ''; });
  a = await abrir('gn-checklist.html', { espera: 5000, dados: ss });
  t = await tela(a.page); check('sem sexo: primeiro só pergunta homem ou mulher', /^.*2 pessoas sem marcar/.test(t) && !/Tirar a folga/.test(t), t);
  await a.page.evaluate(() => { document.querySelector('[data-sx="2,F"]').click(); document.querySelector('[data-sx="6,M"]').click(); });
  check('…marcou: aparecem as trocas', /Tirar a folga de/.test(await tela(a.page))); await tudo(a.page);
  check('…e o cadastro sai preenchido', a.banco.ad['52'] && a.banco.ad['52'].funcs[2].sexo === 'F' && a.banco.ad['52'].funcs[6].sexo === 'M'); await a.ctx.close();

  // ── 8) Segunda/quarta sem confirmar; loja sem escala ────────────────────────
  a = await abrir('gn-checklist.html', { espera: 5000, quando: '2027-01-06T10:00:00-03:00' });
  t = await tela(a.page); check('quarta sem confirmar: continua travado, e o dia que passou não muda', /a semana já começou/.test(t) && await a.page.evaluate(() => { const b = document.querySelector('[data-a="abrir"]'); b.click(); const d = [...document.querySelectorAll('[data-dia]')]; return d.length === 7 && d[0].disabled && d[1].disabled && !d[2].disabled; }), t);
  await tudo(a.page); check('…e dá pra confirmar', !!(a.banco.ad.folgas_conf || {})['52'], await tela(a.page)); await a.ctx.close();
  a = await abrir('gn-checklist.html', { espera: 5000, dados: { ferias_geral: {} } }); check('loja sem ninguém na Escala não fica presa', !(await tela(a.page)), await tela(a.page)); await a.ctx.close();

  // ── 9) Não briga com a trava da folga nem com as outras portas ──────────────
  a = await abrir('gn-checklist.html', { espera: 5000 });
  let z = await a.page.evaluate(async () => { const o = window.gnEscalaAcesso.marcandoFolga; window.gnEscalaAcesso.marcandoFolga = () => true; await new Promise(r => setTimeout(r, 5000)); const f = !document.getElementById('gn-folgas-bloqueio'); window.gnEscalaAcesso.marcandoFolga = o; await new Promise(r => setTimeout(r, 6000)); return [f, !!document.getElementById('gn-folgas-bloqueio')]; });
  check('marcando a folga da semana: sai da frente, e volta depois', z[0] && z[1], z);
  z = await a.page.evaluate(async () => { const s = JSON.parse(localStorage.gn_session_v1); return [await gnTravasPortas.folgas('/gn-checklist.html', s), await gnTravasPortas.folgas('/gn-lojas.html', s)]; });
  check('porta: o Check-list, só ele', z[0] === true && z[1] === false, z); await a.ctx.close();
  a = await abrir('gn-lojas.html', { espera: 6000, rota: (u) => /rpc\/gn_nf_semana/.test(u) ? [{ tipo: 'nf', chave: 'ITAQUERA', n: 0, valor: 0 }, { tipo: 'rec', chave: 'itaquera', n: 14, valor: 3417.2 }] : undefined });
  check('NF pendente: o Lojas (onde se lança a nota) não é coberto', !(await tela(a.page)), await tela(a.page)); await a.ctx.close();

  // ── 10) O Gorjetas não perde a confirmação ──────────────────────────────────
  const gj = fs.readFileSync(CAMINHOS.pub('gn-comissoes.html'), 'utf8');
  a = await abrir('gn-comissoes.html', { dados: conf, cargo: 'mestre', loja: 'GERAL' });
  z = await a.page.evaluate(c => typeof mergeAllData === 'function' ? mergeAllData(JSON.parse(JSON.stringify(c)), (() => { const l = JSON.parse(JSON.stringify(c)); delete l.folgas_conf; return l; })()) : null, conf);
  const z2 = await a.page.evaluate(c => typeof mergeAllData === 'function' ? mergeAllData((() => { const l = JSON.parse(JSON.stringify(c)); delete l.folgas_conf; return l; })(), JSON.parse(JSON.stringify(c))) : null, conf);
  check('Gorjetas junta as duas cópias e a confirmação fica', [z, z2].some(x => x && x.folgas_conf && x.folgas_conf['52']), [z && Object.keys(z), z2 && Object.keys(z2), /function mergeAllData/.test(gj)]);
  await a.ctx.close();

  // ── 11) Até 5 dias seguidos; homem 3 domingos e folga no 4º (24/12/2026) ─────
  a = await abrir('gn-pedidos.html', {});
  const regra = await a.page.evaluate(() => {
    const X = { '.': 'PRESENTE', F: 'FOLGA' }, dd = s => [...s].map(x => X[x]);
    // hist: da semana mais antiga pra atual; a última é a cobrada
    const roda = (gente) => {
      const ad = {}; const n = gente[0].h.length;
      for (let q = 0; q < n; q++) ad[52 - (n - 1 - q)] = { funcs: gente.map(g => ({ nome: g.n, setor: g.s, sexo: g.x, tipo: 'CLT / MENSALISTA', ferias_ini: '', ferias_fim: '', dias: dd(g.h[q]) })) };
      const al = gnFolgas.alvo(new Date('2027-01-03T09:00:00-03:00')), ps = gnFolgas.montar(ad, al, (d, i) => d[i]), pl = gnFolgas.propor(ps), o = {};
      ps.forEach(p => { const it = pl.itens[p.k], f = it ? it.folgas : p.base; o[p.nome] = { dom: f.includes(6), seq: gnFolgas.maiorSequencia(p, f), antes: gnFolgas.maiorSequencia(p, p.base), mot: it ? it.motivos.join() : '', obr: !!(it && it.obrigatoria), sug: !!(it && it.sugestao), err: gnFolgas.erro(p, p.base, pl, false), folgas: f }; });
      return o;
    };
    const T = '.F.F...', Dm = '.F....F', S = (n, h, x, s) => ({ n, s: s || 'Salão', x: x || 'M', h });
    const outros = ['A', 'B', 'C'].map(n => S('Extra ' + n, [Dm, T, T, Dm, T]));
    return {
      h2: roda([S('Dois', [Dm, Dm, T, T, T])].concat(outros)).Dois, h3: roda([S('Tres', [Dm, T, T, T, T])].concat(outros)).Tres,
      sete: roda([S('Sete', [Dm, Dm, Dm, '.FF....', '...F..F'])].concat(outros)).Sete
    };
  });
  check('homem que trabalhou 2 domingos: ainda não é a vez', !regra.h2.dom, regra.h2);
  check('homem que trabalhou 3 domingos: folga no 4º', regra.h3.dom && /domingo/.test(regra.h3.mot) && regra.h3.obr, regra.h3);
  check('a troca obrigatória já sai com até 5 dias seguidos', regra.h3.seq <= 5, regra.h3);
  check('7 dias seguidos: troca obrigatória, e a opção fica em até 5', regra.sete.antes > 6 && regra.sete.obr && regra.sete.seq <= 5, regra.sete);
  await a.ctx.close();
  // Na tela: 6 dias seguidos é sugestão e não segura a confirmação.
  const certos = [pes('Gerson GER', 'Gerente', 'M', '.F....F'), pes('Sonia SUB', 'Sub Gerente', 'F', '..F...F'), pes('Beto SEIS', 'Salão', 'M', '.F.F...'), pes('Caio SAL', 'Salão', 'M', '.F.F...'), pes('Davi SAL', 'Salão', 'M', 'F..F...'), pes('Enzo SAL', 'Salão', 'M', '..F.F..')];
  const d6 = {}; [49, 50, 51, 52].forEach(k => { d6[k] = { brutos: Array(7).fill(0), funcs: JSON.parse(JSON.stringify(certos)), dist: 'SIM', vDist: 0, saldoSaida: 0, motivo: '' }; });
  d6[50].funcs.forEach(f => { f.dias[6] = 'FOLGA'; }); [51, 52].forEach(k => { [0, 1].forEach(i => { d6[k].funcs[i].dias = [...(k === 51 ? (i ? '.F.F...' : '..F.F..') : (i ? '..F...F' : '.F.F...'))].map(x => D[x]); }); });
  d6[51].funcs[2].dias = [...'F.F....'].map(x => D[x]); d6[52].funcs[2].dias = [...'..F..F.'].map(x => D[x]);   // qui a ter: 6 dias
  a = await abrir('gn-checklist.html', { espera: 5000, dados: d6 });
  t = await tela(a.page); const beto = await a.page.evaluate(() => { const c = [...document.querySelectorAll('[data-pessoa]')].find(x => /Beto SEIS/.test(x.textContent)); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
  check('6 dias seguidos aparece como sugestão, com a troca escrita', /Melhor com até 5 dias seguidos/.test(t) && /Fica 6 dias seguidos sem folga. É permitido, mas o recomendado é até 5/.test(beto) && /Tirar a folga de .* Passar para/.test(beto), beto || t);
  check('…e não segura a confirmação', await a.page.evaluate(() => { const b = document.querySelector('.gnfd-pe .gnfd-bt'); return !b.disabled && b.textContent === 'Confirmar folgas'; }), t);
  await a.page.evaluate(() => { const c = [...document.querySelectorAll('[data-pessoa]')].find(x => /Beto SEIS/.test(x.textContent)); c.querySelector('[data-a="trocar"]').click(); });
  await bt(a.page, 'senha'); await a.page.fill('#gnfd-nome', 'Sonia'); await a.page.fill('#gnfd-senha', 'certa'); await bt(a.page, 'gravar'); await a.page.waitForTimeout(1500);
  check('…aceitou a sugestão: grava a troca', !!a.banco.ad.folgas_conf && a.banco.ad.folgas_conf['52'].trocas === 1 && a.banco.ad['52'].funcs[2].dias.filter(x => x === 'FOLGA').length === 2, a.banco.ad.folgas_conf); await a.ctx.close();

  check('nenhum erro de página', erros.length === 0, erros.slice(0, 5));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: suíte morreu → ' + e.stack); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); });
