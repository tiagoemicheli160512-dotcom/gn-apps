// Tirar a folga do domingo sem senha: avisa e pede o motivo, sem travar (27/12/2026, ok do dono).
const fs = require('fs');
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
if (!/DOMINGO_SEM_FOLGA/.test(fs.readFileSync(CAMINHOS.pub('gn-folgas-domingo.js'), 'utf8'))) { console.log('FALHOU: o pedido de motivo não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }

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


  // Ana trabalhou o domingo 03/01 e deve folgar 10/01; Bia folgou 03/01. As duas alternam (rev5x2, ini 50).
  const rev = (a, b) => ({ rev5x2: { ini: 50, seq: [[...a], [...b]].map(s => s.map((x, d) => x === 'F' ? d : -1).filter(d => d >= 0)), hd: Array(7).fill({ entrada: '10:00', saida: '18:20' }) } });
  const COM = '.F....F', SEM = '..F.F..';
  const base = manual => { const o = {}; for (let k = 50; k <= 56; k++) { const par = k % 2 === 0, A = par ? COM : SEM, B = par ? SEM : COM;
    o[k] = { brutos: Array(7).fill(0), dist: 'SIM', vDist: 0, saldoSaida: 0, motivo: '', funcs: [pes('Gerson GER', 'Gerente', 'M', k === 52 ? 'F..F...' : COM), pes('Sonia SUB', 'Sub Gerente', 'F', par ? COM : SEM),
      pes('Ana SAL', 'Salão', 'F', manual && k === 52 ? SEM : A, rev(COM, SEM)), pes('Bia SAL', 'Salão', 'F', B, rev(SEM, COM)), pes('Caio SAL', 'Salão', 'M', k === 51 ? COM : 'F..F...'), pes('Davi SAL', 'Salão', 'M', k === 51 ? COM : 'F..F...')] }; } return o; };
  const dom = (ad, k, n) => ad[k].funcs.find(f => f.nome === n).dias[6] === 'FOLGA';
  const abreTodos = p => p.evaluate(() => { const b = document.querySelector('[data-a="todos"]'); if (b && /Ver/.test(b.textContent)) b.click(); });
  const opcao = (p, c, txt) => p.evaluate(([c, txt]) => { const b = [...document.querySelectorAll('[data-op="' + c + '"]')].find(x => x.textContent.indexOf(txt) === 0); if (b) b.click(); return !!b; }, [c, txt]);
  const autoriza = async (p, nome, senha) => { await p.fill('#gnfd-anome', nome); await p.fill('#gnfd-asenha', senha); await bt(p, 'autok'); await p.waitForFunction(() => { const b = document.querySelector('[data-a="autok"]'); return !b || !b.disabled; }, null, { timeout: 15000 }); };
  const confirma = async p => { while (await p.evaluate(() => { const b = document.querySelector('[data-a="trocar"]'); if (b) b.click(); return !!b; })); await bt(p, 'senha'); await p.fill('#gnfd-nome', 'Sonia'); await p.fill('#gnfd-senha', 'certa'); await bt(p, 'gravar'); await p.waitForTimeout(1500); };


  const motivos = b => b.audit.filter(x => x.acao === 'DOMINGO_SEM_FOLGA');
  // ── 1) Na conferência, "Mudar os dias" ──────────────────────────────────────
  let a = await abrir('gn-checklist.html', { espera: 5000, dados: base(false) }), p = a.page; await abreTodos(p);
  let c = await cartao(p, 'Ana SAL'); check('com a folga no domingo, nada é perguntado', !/Por que saiu/.test(c.t), c.t);
  await bt(p, 'abrir', c.k); const dia = d => p.evaluate(([k, d]) => document.querySelector('[data-dia="' + k + ',' + d + '"]').click(), [c.k, d]);
  await dia(6); await dia(3); c = await cartao(p, 'Ana SAL');
  check('tirou o domingo: avisa 2 seguidos e pede o motivo', /2 domingos seguidos trabalhando/.test(c.t) && /Por que saiu a folga do domingo/.test(c.t), c.t);
  while (await p.evaluate(() => { const b = document.querySelector('[data-a="trocar"]'); if (b) b.click(); return !!b; }));
  check('sem motivo não trava a confirmação', await p.evaluate(() => !document.querySelector('.gnfd-pe .gnfd-bt').disabled), await tela(p));
  await bt(p, 'senha'); check('a confirmação diz de quem falta o motivo', /Sem motivo do domingo: Ana SAL\. Dá para confirmar/.test(await tela(p))); await bt(p, 'voltar');
  await p.evaluate(k => [...document.querySelectorAll('[data-mot][data-k="' + k + '"]')].find(b => /Problema pessoal/.test(b.textContent)).click(), c.k);
  await p.reload(); await p.waitForTimeout(4500); check('o motivo sobrevive ao recarregar', (await p.evaluate(() => JSON.parse(localStorage.gn_folgas_rascunho).m))[c.k] === 'Problema pessoal');
  await bt(p, 'senha'); check('com motivo, o aviso some', !/Sem motivo do domingo/.test(await tela(p)));
  await p.fill('#gnfd-nome', 'Sonia'); await p.fill('#gnfd-senha', 'certa'); await bt(p, 'gravar'); await p.waitForTimeout(1500);
  check('gravou a folga e o motivo na auditoria', !dom(a.banco.ad, 52, 'Ana SAL') && motivos(a.banco).length === 1 && motivos(a.banco)[0].usuario === 'Sonia' && motivos(a.banco)[0].detalhes.motivo === 'Problema pessoal' && motivos(a.banco)[0].detalhes.domingo === '2027-01-10', a.banco.audit);
  await a.ctx.close();

  // ── 2) Na Equipe ────────────────────────────────────────────────────────────
  const conf = () => { const o = base(false); o[52].funcs[0].dias = [...COM].map(x => D[x]); o.folgas_conf = { 52: { em: 'x', por: 'Sonia' } }; return o; };
  const equipe = async (o) => { const x = await abrir('gn-checklist.html', Object.assign({ espera: 5000, quando: '2027-01-05T10:00:00-03:00' }, o)); x.idx = await x.page.evaluate(async () => { for (let n = 0; n < 40 && !(comissoesWD && comissoesWD.funcs.some(f => f.nome === 'Ana SAL')); n++) { if (typeof loadComissoesData === 'function' && n === 5) loadComissoesData(); await new Promise(r => setTimeout(r, 250)); } return [comissoesWeekIdx, comissoesWD ? comissoesWD.funcs.findIndex(f => f.nome === 'Ana SAL') : -1]; }); return x; };
  const muda = (x, nome, v) => x.page.evaluate(([n, v]) => { const i = comissoesWD.funcs.findIndex(f => f.nome === n); updComissoesDia(i, 6, { value: v, setAttribute() {} }); }, [nome, v]);
  const jan = x => x.page.evaluate(() => { const e = document.getElementById('gn-domingo-motivo'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  const toca = (x, t) => x.page.evaluate(t => [...document.querySelectorAll('#gn-domingo-motivo button')].find(b => b.textContent.indexOf(t) === 0).click(), t);
  const diaDe = (x, n) => x.page.evaluate(n => comissoesWD.funcs.find(f => f.nome === n).dias[6], n);
  a = await equipe({ dados: conf() }); check('Equipe carregada na semana certa', a.idx[0] === 52 && a.idx[1] >= 0, a.idx);
  await muda(a, 'Ana SAL', 'PRESENTE'); await a.page.waitForTimeout(1200); let j = await jan(a);
  check('Equipe: avisa e pergunta o motivo, com a data', /Ana SAL sem folga no domingo 10\/01/.test(j) && /2 domingos seguidos/.test(j) && /art\. 386/.test(j), j);
  check('…e a mudança já valeu, sem esperar resposta', await diaDe(a, 'Ana SAL') === 'PRESENTE');
  for (const larg of [320, 360, 412]) { await a.page.setViewportSize({ width: larg, height: 640 }); const s = await a.page.evaluate(() => { const e = document.getElementById('gn-domingo-motivo'); return [e.scrollWidth, e.clientWidth, [...e.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth + 1).length]; }); check('cabe em ' + larg + ' px', s[0] <= s[1] && !s[2], s); }
  if (process.env.GN_FOTOS) { await a.page.setViewportSize({ width: 390, height: 844 }); await a.page.screenshot({ path: process.env.GN_FOTOS + '/equipe.png' }); }
  await toca(a, 'Compromisso'); await a.page.waitForTimeout(500);
  check('respondeu: fecha e registra quem, quando e por quê', !(await jan(a)) && motivos(a.banco).length === 1 && motivos(a.banco)[0].detalhes.motivo === 'Compromisso de família' && motivos(a.banco)[0].detalhes.onde === 'Equipe' && motivos(a.banco)[0].usuario === 'Gerson', motivos(a.banco));
  await muda(a, 'Ana SAL', 'FOLGA'); await a.page.waitForTimeout(800); check('pôr a folga não pergunta', !(await jan(a)));
  await muda(a, 'Ana SAL', 'PRESENTE'); await a.page.waitForTimeout(1200); await toca(a, 'Voltar a folga'); await a.page.waitForTimeout(500);
  check('"Voltar a folga" devolve o domingo e não registra', await diaDe(a, 'Ana SAL') === 'FOLGA' && motivos(a.banco).length === 1);
  await muda(a, 'Ana SAL', 'PRESENTE'); await a.page.waitForTimeout(1200); await toca(a, 'Agora não'); await a.page.waitForTimeout(500);
  check('"Agora não" segue, registrado como não informado', await diaDe(a, 'Ana SAL') === 'PRESENTE' && motivos(a.banco)[1].detalhes.motivo === 'Não informado', motivos(a.banco));
  await muda(a, 'Gerson GER', 'PRESENTE'); await a.page.waitForTimeout(1200); check('homem dentro do limite: não pergunta', !(await jan(a)), await jan(a));
  await a.page.evaluate(() => _renderAuditoria([{ acao: 'DOMINGO_SEM_FOLGA', criado_em: '2027-01-05T12:00:00Z', usuario: 'Gerson', detalhes: { nome: 'Ana SAL', domingo: '2027-01-10', seguidos: 2, motivo: 'Problema pessoal' } }]));
  check('Histórico › Auditoria mostra nome, domingo e motivo', /Tirou a folga do domingo.*Ana SAL — domingo 10\/01\/2027, 2 seguidos — Problema pessoal/s.test(await a.page.evaluate(() => document.getElementById('hist-view-auditoria').textContent.split('Todas as ações').pop().replace(/\s+/g, ' ').replace(/^.*?(Tirou a folga do domingo\s+Ana)/, '$1'))));
  await a.ctx.close();
  const aut = conf(); aut.folgas_conf[52].excecoes = [{ nome: 'Ana SAL' }];
  a = await equipe({ dados: aut }); await muda(a, 'Ana SAL', 'PRESENTE'); await a.page.waitForTimeout(1200); check('troca já autorizada com senha: não pergunta de novo', !(await jan(a))); await a.ctx.close();

  check('nenhum erro de página', erros.length === 0, erros.slice(0, 5));
  await browser.close(); srv.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: suíte morreu → ' + e.stack); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); });
