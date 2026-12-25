// Caixa › "Notas no suprimento" nunca salvou: a coluna `tipo` de gn_caixa_suprimento é obrigatória
// e o app não mandava (0 linhas em 1.690 caixas, 25/12/2026). A nota recusada virava "offline" e
// segurava a fila daquele caixa: o que fosse lançado sem internet depois dela não subia.
// O suprimento é SÓ REGISTRO ("ele não soma em nada no caixa", Tiago, 25/12/2026): aqui se confere
// que gravar a nota não muda conta, fechamento, Check-list nem a conferência do RH.
// Banco de mentira com a mesma exigência do banco de verdade.
const C = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 500)); };
const js = (r, b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
const dorme = ms => new Promise(z => setTimeout(z, ms));
const cl = x => JSON.parse(JSON.stringify(x));
const idDe = u => (u.match(/[?&]id=eq\.([^&]+)/) || [])[1];

(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
  let T, rede = 'ok', demora = 0, gravou = [];
  const novo = () => {
    T = { gn_caixa_fechamento: [{ id: 'f1', loja: 'BANGU', data: '2026-12-14', turno: 'NOITE', status: 'ABERTO', operador: 'T', suprimento_inicial: 700, repique: 40, conferencia_loja: {} }],
      gn_caixa_comprovante: [{ id: 'c1', fechamento_id: 'f1', bandeira: 'Pix', valor: 1000 }, { id: 'c2', fechamento_id: 'f1', bandeira: 'Dinheiro', valor: 300 }],
      gn_caixa_despesa: [{ id: 'd1', fechamento_id: 'f1', categoria: 'gas', valor: 50, foto: 'x' }],
      gn_caixa_suprimento: [], gn_caixa_gorjeta: [], gn_caixa_cancelamento: [], gn_caixa_transferencia: [] };
    gravou = []; rede = 'ok'; demora = 0;
  };
  novo();
  await ctx.route('**/rest/v1/**', async r => {
    const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), t = (u.match(/v1\/([a-z_0-9]+)/) || [])[1];
    if (m !== 'GET' && m !== 'OPTIONS') gravou.push(m + ' ' + t);
    if (rede === 'fora') return r.abort();
    if (!T[t]) return js(r, []);
    if (m === 'GET') return js(r, cl(T[t]));
    const body = q.postData() ? JSON.parse(q.postData()) : {};
    if (m === 'POST') {
      if (demora) await dorme(demora);
      if (t === 'gn_caixa_suprimento' && (body.tipo == null || body.valor == null))
        return js(r, { code: '23502', message: 'null value in column "tipo" of relation "gn_caixa_suprimento" violates not-null constraint' }, 400);
      if (T[t].some(x => x.id === body.id)) return js(r, { code: '23505', message: 'duplicate key value violates unique constraint' }, 409);
      T[t].push(body);
      return rede === 'cai-depois' ? r.abort() : js(r, [body], 201);
    }
    if (m === 'PATCH') { T[t].forEach(x => { if (x.id === idDe(u)) Object.assign(x, body); }); return js(r, T[t].filter(x => x.id === idDe(u))); }
    if (m === 'DELETE') { T[t] = T[t].filter(x => x.id !== idDe(u)); return r.fulfill({ status: 204, body: '' }); }
  });
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(String(e.message || e)));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + (process.env.ARQ_CAIXA || C.pub('gn-caixa.html')));
  await p.waitForFunction(() => { try { return typeof renderTudo === 'function' && typeof addSuprNota === 'function' && S; } catch (e) { return false; } }, null, { timeout: 20000 });

  const abrir = () => p.evaluate(async f => {
    S.user = { nome: 'T', cargo: 'gerente' }; S.loja = 'BANGU'; S.turnoSel = 'NOITE'; S.modoConsulta = false; S.fech = f;
    document.getElementById('app').classList.remove('hidden');
    await carregarFilhos(); await flushPending(); renderTudo(); irPara('supr');
  }, cl(T.gn_caixa_fechamento[0]));
  const montar = async fila => { novo(); await p.evaluate(q => q ? localStorage.setItem('gn_cx_pend_f1', JSON.stringify(q)) : localStorage.removeItem('gn_cx_pend_f1'), fila || null); await abrir(); gravou = []; };
  const nota = (d, v) => p.evaluate(([d, v]) => { document.getElementById('suprDesc').value = d; document.getElementById('suprVal').value = v; return addSuprNota(); }, [d, v]);
  const pix = v => p.evaluate(v => { S.bandAtiva = 'Pix'; document.getElementById('modalVal').value = v; return confirmarBand(); }, v);
  const tela = () => p.evaluate(() => ({ supr: S.supr.map(x => [x.descricao, x.valor, !!x._pendente]), fila: _pfLoad().length,
    lista: document.getElementById('listaSupr').innerText, notas: document.getElementById('suprNotas').textContent, dinh: document.getElementById('suprDinh').textContent,
    fundo: document.getElementById('suprFundoTotal').textContent, faixa: document.getElementById('offline-banner') ? document.getElementById('offline-banner').style.display !== 'none' : false }));
  const contas = () => p.evaluate(() => ({ ent: totEntradas(), sai: totSaidas(), geral: totalGeral(), liq: totLiquido(), salao: vendaSalao(), deliv: deliveryVal(), rep: repiqueVal(), dez: repique(), fundo: fundo() }));

  // ── com internet
  await montar(); const antes = await contas();
  await nota('nota R$ 50', '50,00');
  let t = await tela();
  check('com internet: a nota grava no banco', T.gn_caixa_suprimento.length === 1 && T.gn_caixa_suprimento[0].valor === 50 && T.gn_caixa_suprimento[0].descricao === 'nota R$ 50' && !!T.gn_caixa_suprimento[0].tipo, T.gn_caixa_suprimento);
  check('…aparece gravada, sem virar "offline"', t.supr.length === 1 && t.supr[0][2] === false && t.fila === 0 && !t.faixa, t);
  check('…e o quadro do fundo separa notas e dinheiro, com o fundo igual', /50,00/.test(t.notas) && /650,00/.test(t.dinh) && /700,00/.test(t.fundo), t);
  check('é só registro: nenhuma conta do caixa muda', JSON.stringify(await contas()) === JSON.stringify(antes), { antes, depois: await contas() });
  check('…e nada além da própria nota é gravado (fechamento, Check-list, Gorjetas)', gravou.join() === 'POST gn_caixa_suprimento', gravou);
  const res = await p.evaluate(() => { const real = parseMoney(document.getElementById('valorEncontrado').value); return typeof _buildTextoCaixa === 'function' ? _buildTextoCaixa(true) : ''; });
  await p.evaluate(() => { S.supr = []; });
  const semNota = await p.evaluate(() => _buildTextoCaixa(true));
  const dif = res.split('\n').filter((l, i) => l !== semNota.split('\n')[i]);
  check('relatório do caixa: só muda a linha do Fundo (notas / dinheiro)', dif.length === 1 && /^Fundo: R\$ 700,00 \(notas R\$ 50,00 \/ dinh R\$ 650,00\)/.test(dif[0]), dif);
  await abrir(); t = await tela();
  check('reabrir o caixa: a nota continua lá, uma vez', t.supr.length === 1 && t.supr[0][2] === false, t);
  await p.evaluate(() => excluir('gn_caixa_suprimento', S.supr[0].id, 'supr'));
  check('excluir a nota tira do banco e da tela', T.gn_caixa_suprimento.length === 0 && (await tela()).supr.length === 0, T.gn_caixa_suprimento);

  await montar();
  await p.evaluate(() => { document.getElementById('suprDesc').value = 'dois toques'; document.getElementById('suprVal').value = '20,00'; return Promise.all([addSuprNota(), addSuprNota()]); });
  check('dois toques seguidos no + lançam uma nota só', T.gn_caixa_suprimento.length === 1, T.gn_caixa_suprimento);
  await montar(); await nota('', '30,00');
  check('sem descrição também grava', T.gn_caixa_suprimento.length === 1 && T.gn_caixa_suprimento[0].descricao === null, T.gn_caixa_suprimento);
  await montar(); await nota('<img src=x onerror="window.__xss=1">', '10,00'); await dorme(150);
  check('descrição com < e > sai como texto', (await p.evaluate(() => !window.__xss && !document.querySelector('#listaSupr img'))) && /<img/.test((await tela()).lista), (await tela()).lista);

  // ── sem internet
  await montar(); rede = 'fora'; await nota('sem rede', '100,00'); await pix('80,00'); t = await tela();
  check('sem internet: a nota fica no aparelho, como pendente', t.fila === 2 && t.supr.length === 1 && t.supr[0][2] === true && T.gn_caixa_suprimento.length === 0, t);
  rede = 'ok'; await p.evaluate(() => flushPending()); t = await tela();
  check('a internet volta: a nota e o comprovante de depois dela sobem', T.gn_caixa_suprimento.length === 1 && T.gn_caixa_comprovante.length === 3 && t.fila === 0 && t.supr[0][2] === false, { t, s: T.gn_caixa_suprimento, c: T.gn_caixa_comprovante.length });
  await montar(); rede = 'cai-depois'; await nota('resposta perdida', '60,00'); rede = 'ok'; await p.evaluate(() => flushPending()); t = await tela();
  check('internet cai depois de o banco gravar: não duplica', T.gn_caixa_suprimento.length === 1 && t.supr.length === 1 && t.fila === 0, { t, s: T.gn_caixa_suprimento });
  await montar(); rede = 'fora'; await nota('dois reenvios', '70,00'); rede = 'ok'; demora = 400; await p.evaluate(() => Promise.all([flushPending(), flushPending()]));
  check('dois reenvios ao mesmo tempo: uma nota só', T.gn_caixa_suprimento.length === 1, T.gn_caixa_suprimento);
  await montar(); rede = 'fora'; await nota('desistiu', '15,00'); rede = 'ok'; await p.evaluate(() => excluir('gn_caixa_suprimento', S.supr[0].id, 'supr')); await p.evaluate(() => flushPending());
  check('excluir a nota pendente: não sobe depois', T.gn_caixa_suprimento.length === 0 && (await tela()).fila === 0, T.gn_caixa_suprimento);

  // ── fila que já está presa num aparelho (nota da versão antiga, sem tipo)
  const presa = [
    { tempId: 'n-velha', tabela: 'gn_caixa_suprimento', method: 'POST', body: { id: 'n-velha', fechamento_id: 'f1', descricao: 'presa', valor: 50 } },
    { tempId: 'c-atras', tabela: 'gn_caixa_comprovante', method: 'POST', body: { id: 'c-atras', fechamento_id: 'f1', bandeira: 'Pix', valor: 120 } },
    { tempId: 'n-antiga2', tabela: 'gn_caixa_suprimento', method: 'POST', body: { fechamento_id: 'f1', descricao: 'sem id', valor: 25 } }];
  await montar(presa); t = await tela();
  check('fila presa: ao abrir o caixa a nota antiga sobe', T.gn_caixa_suprimento.some(x => x.id === 'n-velha' && x.valor === 50), T.gn_caixa_suprimento);
  check('…e solta o comprovante que estava atrás dela', T.gn_caixa_comprovante.filter(x => x.id === 'c-atras').length === 1, T.gn_caixa_comprovante);
  check('…inclusive nota guardada antes de o id nascer no aparelho', T.gn_caixa_suprimento.length === 2 && T.gn_caixa_suprimento.some(x => x.id === 'n-antiga2'), T.gn_caixa_suprimento);
  check('…sem sobrar nada na fila nem aviso de "offline"', t.fila === 0 && !t.faixa && t.supr.every(x => !x[2]), t);
  await p.evaluate(() => flushPending()); await abrir();
  check('…e abrir de novo não manda outra vez', T.gn_caixa_suprimento.length === 2 && T.gn_caixa_comprovante.length === 3);

  check('Caixa sem erro de JavaScript', erros.length === 0, erros);

  // ── RH › Conferência do caixa: a nota aparece só para leitura
  const rh = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage(); const errosRh = []; rh.on('pageerror', e => errosRh.push(String(e.message || e)));
  let salvo = null;
  await rh.route('**/rest/v1/**', async r => {
    const q = r.request(), u = decodeURIComponent(q.url());
    if (q.method() !== 'GET') { if (/gn_lojas/.test(u) && q.postData()) salvo = JSON.parse(q.postData()); return js(r, [{ loja: 'x' }]); }
    if (/\/gn_lojas\?/.test(u)) return js(r, [{ loja: 'BANGU', rev: 1, all_data: {} }]);
    return js(r, []);
  });
  await rh.route('**/npm/@supabase/**', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8') }));
  await rh.goto('file://' + (process.env.ARQ_RH || C.pub('gn-rh.html')));
  await rh.waitForFunction(() => { try { return typeof verConferencia === 'function' && typeof salvarConferencia === 'function' && typeof db !== 'undefined' && LOJAS.length; } catch (e) { return false; } }, null, { timeout: 25000 });
  const conferir = supr => rh.evaluate(async supr => {
    const l = LOJAS.find(x => /BANGU/i.test(x.userKey));
    S.caixaConferencias = {}; S.usuario = { nome: 'RH' };
    S.caixaSemana = [{ id: 'f1', loja: l.userKey, data: '2026-12-14', turno: 'NOITE', status: 'FECHADO', total_real: 300, repique: 40, venda_ifood: 0, venda_online: 0 }];
    S.caixaComprovantes = { f1: { Pix: 1000, Dinheiro: 300 } }; S.caixaDespesas = { f1: [{ id: 'd1', categoria: 'gas', valor: 50 }] };
    S.caixaSuprimentos = supr ? { f1: supr } : {}; S.caixaGorjetas = {};
    window.renderFinanceiro = () => {};
    await verConferencia(l.userKey, '2026-12-14', 'f1');
    const campos = [...document.querySelectorAll('.conf-input')].map(i => i.dataset.key);
    const html = [...document.querySelectorAll('.conf-input')][0].closest('table').innerText;
    document.querySelectorAll('.conf-input').forEach(i => { if (!/^supr_/.test(i.dataset.key)) i.value = i.dataset.sist; });
    const pdf = window._confPdfAtual.texto, imgs = document.querySelectorAll('.conf-input').length && document.querySelectorAll('table img[src="x"]').length;
    await salvarConferencia('f1', l.userKey);
    const c = S.caixaConferencias.f1;
    return { campos, html, pdf, imgs, conf: c && { div: c.tem_divergencia, itens: c.itens } };
  }, supr);
  const sem = await conferir(null), com = await conferir([{ descricao: 'nota <img src=x>', valor: 50 }]);
  check('RH: a nota aparece na conferência, só para leitura', /só registro/i.test(com.html) && /50,00/.test(com.html) && !com.imgs, com.html);
  check('RH: a nota não vira campo obrigatório', sem.campos.length > 0 && JSON.stringify(com.campos) === JSON.stringify(sem.campos), com.campos);
  check('RH: finalizar a conferência grava igual com ou sem nota, sem divergência', !!sem.conf && sem.conf.div === false && JSON.stringify(com.conf) === JSON.stringify(sem.conf), { sem: sem.conf, com: com.conf });
  const tira = x => x.replace(/SUPRIMENTO[^\n]*\n(  [^\n]*\n)+\n?/, '').trim();
  check('RH: no PDF entra só a parte do Suprimento, sem total, e o resto fica igual', /SUPRIMENTO \(só registro/.test(com.pdf) && !/Total Suprimento/.test(com.pdf) && tira(com.pdf) === sem.pdf.trim(), { com: com.pdf, sem: sem.pdf });
  check('RH sem erro de JavaScript', errosRh.length === 0, errosRh);

  console.log(`\n${ok} OK, ${falhou} falhou`); await b.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('ERRO', e); console.log('\n0 ok, 1 falhou'); process.exit(1); });
