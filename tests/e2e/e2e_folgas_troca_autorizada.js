// Troca de domingo com motivo e autorização (gn-folgas-domingo.js, 27/12/2026).
// "uma funcionária trocou o domingo por problema pessoal [...] a gente vai trocar com a outra e cai no problema
//  de passar dos 15 dias [...] identificar o motivo e fazer a autorização para que possa fazer a liberação".
const fs = require('fs');
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };
if (!/TROCA_DOMINGO_AUTORIZADA/.test(fs.readFileSync(CAMINHOS.pub('gn-folgas-domingo.js'), 'utf8'))) { console.log('FALHOU: a troca autorizada não existe (contraprova esperada)\n0 OK, 1 falhou'); process.exit(1); }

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

  // ── 1) O caso do pedido: a troca já feita na Equipe trava na conferência ────
  let a = await abrir('gn-checklist.html', { espera: 5000, dados: base(true) }), p = a.page, c = await cartao(p, 'Ana SAL');
  check('Ana aparece como troca obrigatória e a outra não está na fila (era aqui que prendia)', c && /não pode trabalhar dois domingos seguidos/.test(c.t) && !/Outra pessoa do setor/.test(c.t), c);
  check('…e agora tem a saída com autorização', /Trocar com autorização/.test(c.t), c.t);
  await bt(p, 'aut', c.k); let t = await tela(p);
  check('o pedido mostra os domingos seguidos, a lei e a volta obrigatória', /2 domingos seguidos trabalhando/.test(t) && /art\. 386/.test(t) && /17\/01 a folga é obrigatória/.test(t), t);
  for (const larg of [320, 360, 412]) { await p.setViewportSize({ width: larg, height: 700 }); const s = await p.evaluate(() => { const e = document.getElementById('gn-folgas-bloqueio'); return [e.scrollWidth, e.clientWidth, [...e.querySelectorAll('.gnfd-p button')].filter(b => b.scrollWidth > b.clientWidth + 1).length]; }); check('cabe em ' + larg + ' px', s[0] <= s[1] && s[2] === 0, s); }
  await p.setViewportSize({ width: 390, height: 844 });
  const err = () => p.evaluate(() => document.getElementById('gnfd-aerro').textContent);
  await bt(p, 'autok'); check('sem dizer quem folga no lugar não passa', /quem folga no lugar/.test(await err()));
  check('a Bia está na lista de quem pode folgar', await opcao(p, 'lugar', 'Bia SAL')); await bt(p, 'autok'); check('sem motivo não passa', /motivo/.test(await err()));
  await opcao(p, 'motivo', 'Outro motivo'); await bt(p, 'autok'); check('"Outro motivo" exige explicação', /Explique/.test(await err()));
  await p.fill('#gnfd-atxt', 'combinado <b>x</b>'); await opcao(p, 'motivo', 'Problema pessoal');
  check('o que foi digitado fica ao escolher outra opção', await p.inputValue('#gnfd-atxt') === 'combinado <b>x</b>');
  await bt(p, 'autok'); check('tem que dizer se vale só neste domingo', /só neste domingo/.test(await err())); await opcao(p, 'sempre', 'Só neste');
  await autoriza(p, 'Sonia', 'certa'); check('senha de sub não autoriza', /não é supervisor/.test(await err()));
  await autoriza(p, 'Sup', 'errada'); check('senha errada não autoriza', /não conferem/.test(await err()));
  if (process.env.GN_FOTOS) await p.screenshot({ path: process.env.GN_FOTOS + '/pedido.png' });
  await autoriza(p, 'Sup', 'certa'); c = await cartao(p, 'Ana SAL'); let b = await cartao(p, 'Bia SAL');
  check('autorizado: Ana trabalha o domingo, com quem autorizou e o motivo', /autorizada por Sup/.test(c.t) && /Problema pessoal/.test(c.t) && !/dom 10\/01/.test(c.t), c.t);
  check('Bia folga no domingo no lugar dela', /dom 10\/01/.test(b.t), b.t);
  check('nada foi gravado antes de a gerência confirmar', !a.banco.patches.length && !a.banco.audit.some(x => /TROCA_DOMINGO/.test(x.acao)));
  if (process.env.GN_FOTOS) await p.evaluate(() => document.getElementById('gn-folgas-bloqueio').scrollTo(0, 230)), await p.screenshot({ path: process.env.GN_FOTOS + '/autorizada.png' });
  await p.reload(); await p.waitForTimeout(4500); check('recarregou no meio: a autorização continua', /autorizada por Sup/.test((await cartao(p, 'Ana SAL')).t) && !/certa/.test(await p.evaluate(() => JSON.stringify(localStorage))));
  await bt(p, 'autcancela', c.k); c = await cartao(p, 'Ana SAL');
  check('cancelar a troca: volta a ser obrigatória', /não pode trabalhar dois domingos seguidos/.test(c.t), c.t);
  await bt(p, 'aut', c.k); await opcao(p, 'lugar', 'Bia'); await opcao(p, 'motivo', 'Problema pessoal'); await opcao(p, 'sempre', 'Só neste'); await autoriza(p, 'Sup', 'certa'); await confirma(p);
  t = await tela(p); let g = a.banco.ad, x = ((g.folgas_conf || {})['52'] || {}).excecoes;
  check('confirmou, e a tela final mostra a troca', /Folgas confirmadas/.test(t) && /Ana SAL trabalha no domingo 10\/01 e Bia SAL folga no lugar/.test(t), t);
  check('gravou motivo, autorização e substituta', x && x.length === 1 && x[0].nome === 'Ana SAL' && x[0].lugar === 'Bia SAL' && x[0].por === 'Sup' && x[0].motivo === 'Problema pessoal' && x[0].seguidos === 2 && x[0].domingo === '2027-01-10', x);
  check('a escala: Ana trabalha, Bia folga, todos com 2 folgas', !dom(g, 52, 'Ana SAL') && dom(g, 52, 'Bia SAL') && g[52].funcs.filter(f => f.nome).every(f => f.dias.filter(d => d === 'FOLGA').length === 2), g[52].funcs.map(f => f.nome + f.dias));
  check('só neste domingo: as semanas seguintes não mudam', [53, 54, 55, 56].every(k => JSON.stringify(g[k]) === JSON.stringify(base(true)[k])));
  check('auditoria no nome de quem autorizou', a.banco.audit.filter(y => y.acao === 'TROCA_DOMINGO_AUTORIZADA' && y.usuario === 'Sup' && y.detalhes.confirmado_por === 'Sonia').length === 1, a.banco.audit);
  await a.ctx.close();

  // ── 2) Domingo seguinte: folga sem falta, e não dá pra autorizar de novo ────
  const d2 = JSON.parse(JSON.stringify(g)); d2[53].funcs[2].dias = [...SEM].map(y => D[y]);
  a = await abrir('gn-checklist.html', { espera: 5000, dados: d2, quando: '2027-01-10T09:30:00-03:00' }); c = await cartao(a.page, 'Ana SAL');
  check('no domingo seguinte Ana é obrigatória, sem nova autorização', c && /por troca autorizada\. Neste domingo folga sem falta/.test(c.t) && !/Trocar com autorização/.test(c.t), c); await a.ctx.close();

  // ── 3) Daqui para frente: troca de turma ────────────────────────────────────
  for (const manual of [false, true]) {
    a = await abrir('gn-checklist.html', { espera: 5000, dados: base(manual) }); p = a.page; await abreTodos(p); c = await cartao(p, 'Ana SAL');
    await bt(p, 'aut', c.k); await opcao(p, 'lugar', 'Bia'); await opcao(p, 'motivo', 'As duas'); await opcao(p, 'sempre', 'Daqui'); await autoriza(p, 'Sup', 'certa'); await confirma(p); g = a.banco.ad;
    const linha = n => [51, 52, 53, 54, 55, 56].map(k => dom(g, k, n) ? 'F' : '.').join('');
    check((manual ? 'troca já feita à mão' : 'domingo ainda marcado') + ': as turmas trocam e nunca folgam juntas', linha('Ana SAL') === '..F.F.' && linha('Bia SAL') === 'FF.F.F', [linha('Ana SAL'), linha('Bia SAL'), await tela(p)]);
    check('…quem não é da troca fica igual', [53, 54, 55, 56].every(k => JSON.stringify(g[k].funcs.filter(f => !/Ana|Bia/.test(f.nome))) === JSON.stringify(base(manual)[k].funcs.filter(f => !/Ana|Bia/.test(f.nome)))));
    await a.ctx.close();
  }
  // Troca à mão que já caiu na turma nova não anda duas vezes; folga futura mexida à mão fica.
  a = await abrir('gn-pedidos.html', {}); const r = await a.page.evaluate(ad => { const m = JSON.parse(JSON.stringify(ad)); m[54].funcs[2].dias = ['FOLGA', 'FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'];
    const um = gnFolgas.trocarTurma(m, 52, 'Ana SAL', true), dois = gnFolgas.trocarTurma(m, 52, 'Ana SAL', true); return [um, dois, m[54].funcs[2].dias.slice(0, 2).join()]; }, base(false));
  check('repetir não anda de novo, e folga futura mexida à mão fica', r[0] === 5 && r[1] === 0 && r[2] === 'FOLGA,FOLGA', r); await a.ctx.close();

  check('nenhum erro de página', erros.length === 0, erros.slice(0, 5));
  await browser.close(); srv.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: suíte morreu → ' + e.stack); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); });
