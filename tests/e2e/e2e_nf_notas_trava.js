// NF nota por nota — 2ª etapa (07/12/2026, "Pode fazer assim"):
//   • TRAVA a partir de 21/12 (gnNfSemana.NOTAS_COMECA): nota digitada na Entrega e sem lançar
//     há mais de 7 dias fecha os outros apps pra gerente/sub e, no Lojas, deixa só Entradas.
//     Antes de 21/12 é só aviso (a lista mostra a data em que vira trava).
//   • 17/12/2026 (Tiago: "Só notas novas"): só trava nota RECEBIDA a partir de 21/12. As de
//     antes ficam só no aviso — eram 270 em 10 lojas, várias impossíveis de a loja resolver.
//   • Aviso de nota lançada com VALOR muito diferente do que a Entrega registrou.
//   • Mestre libera nota a nota (Painel › Atenção › Ver notas / liberar, e no Lojas), com
//     motivo, nome e senha (rpc gn_nf_nota_liberar).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const pub = f => CAMINHOS.pub(f);
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

// Caxias: duas notas faltando (recebidas 21/12 — nova — e 18/12 — de antes da regra) e uma
// lançada com valor 3× o da Entrega.
const LINHAS = [
  { loja: 'CAXIAS', loja_slug: 'caxias', fornecedor: 'NOGMIX - JBS', numero: '3686000', nota_digitada: '3686000', nota_valor: 7402.46, recebido: 7402.46, itens: 1, recebido_em: '2026-12-21', situacao: 'falta', lancado: null },
  { loja: 'CAXIAS', loja_slug: 'caxias', fornecedor: 'VITOR', numero: '25500', nota_digitada: '0025500', nota_valor: 508, recebido: 508, itens: 2, recebido_em: '2026-12-18', situacao: 'falta', lancado: null },
  { loja: 'CAXIAS', loja_slug: 'caxias', fornecedor: 'NOGMIX - JBS', numero: '3692727', nota_digitada: '3692727', nota_valor: 3375.22, recebido: 3375.22, itens: 3, recebido_em: '2026-12-02', situacao: 'valor', lancado: 10126.67 },
];

function rotas(ctx, cen) {
  return ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = decodeURIComponent(req.url());
    const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/rpc\/gn_nf_notas_faltando/.test(u)) {
      const corpo = JSON.parse(req.postData() || '{}'); cen.pedidos.push(corpo);
      return json(cen.linhas.filter(l => corpo.p_incluir_valor || l.situacao === 'falta').filter(l => !cen.liberadas.includes(l.numero)));
    }
    if (/rpc\/gn_nf_nota_liberar/.test(u)) {
      const corpo = JSON.parse(req.postData() || '{}'); cen.liberar.push(corpo);
      if (corpo.p_senha !== 'certa') return json({ message: 'Nome ou senha inválidos, ou sem permissão (só mestre).' }, 400);
      cen.liberadas.push(corpo.p_numero);
      return json({ loja_slug: corpo.p_loja_slug, numero: corpo.p_numero });
    }
    if (/rpc\/gn_nf_semana/.test(u)) return json([]);
    if (/rpc\/gn_travas_sync/.test(u)) { cen.sync.push(JSON.parse(req.postData() || '{}')); return json(1); }
    return json([]);
  });
}
const cenario = () => ({ linhas: JSON.parse(JSON.stringify(LINHAS)), pedidos: [], liberar: [], liberadas: [], sync: [] });

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async (arquivo, cargo, quando, cen, espera) => {
    cen = cen || cenario();
    const x = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, quando);
    await x.addInitScript(([cargo]) => { try { localStorage.setItem('gn_session_v1', JSON.stringify({ id: 9, nome: 'Renata', cargo, loja: 'CAXIAS', permissoes: {}, ts: Date.now() })); } catch (e) {} }, [cargo]);
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await rotas(x, cen);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(arquivo + ': ' + String(e)));
    await p.goto('file://' + pub(arquivo));
    await p.waitForTimeout(espera || 2500);
    const t = await p.evaluate(() => { const ov = document.getElementById('gn-nf-bloqueio'); return ov ? ov.textContent.replace(/\s+/g, ' ') : ''; });
    return { t, p, x, cen };
  };

  // ── Outros apps (gn-nf-acesso.js) ─────────────────────────────────────────────────
  let r = await abrir('gn-pedidos.html', 'gerente', '2026-12-20T10:00:00');
  if (!(await r.p.evaluate(() => !!(window.gnNfSemana && window.gnNfSemana.notasAtrasadas)))) {
    console.log('FALHOU: a trava nota por nota não existe neste arquivo (contraprova esperada — é nova)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  check('sábado 20/12 (antes de 21/12): nota atrasada ainda NÃO trava o Caixa', r.t === '' && !r.cen.pedidos.length, { t: r.t, pedidos: r.cen.pedidos.length });
  await r.x.close();

  r = await abrir('gn-pedidos.html', 'gerente', '2026-12-21T10:00:00');
  check('segunda 21/12: nota recebida ANTES de 21/12 não trava (só notas novas)', r.t === '', r.t.slice(0, 300));
  await r.x.close();

  r = await abrir('gn-pedidos.html', 'gerente', '2026-12-29T10:00:00');
  check('terça 29/12: gerente da Caxias é travado pela nota NOVA de 21/12 (há 8 dias)',
    /Notas fiscais recebidas e não lançadas/.test(r.t) && /1 nota recebida há mais de 7 dias e não lançada/.test(r.t) && /NOGMIX - JBS · NF 3686000 · R\$ 7\.402,46 · recebida 21\/12/.test(r.t), r.t.slice(0, 500));
  check('…a nota de 18/12 (11 dias, mas de antes da regra) não trava', !/25500/.test(r.t), r.t);
  check('…a de valor diferente não trava (é só aviso)', !/3692727/.test(r.t), r.t);
  check('…a tela explica que cada nota libera quando o número aparecer nas Entradas', /quando o número dela aparecer nas Entradas/.test(r.t), r.t);
  check('…e entra no ranking de bloqueios', r.cen.sync.some(s => s.p_app === 'nf_acesso' && s.p_ativas.length === 1 && /1 nota\(s\) sem lançar há mais de 7 dias/.test(s.p_ativas[0].detalhe)), r.cen.sync);
  // A nota foi liberada pelo mestre → "verificar de novo" libera.
  r.cen.liberadas.push('3686000');
  await r.p.evaluate(() => document.getElementById('gn-nf-rever').click());
  await r.p.waitForFunction(() => !document.getElementById('gn-nf-bloqueio'), null, { timeout: 8000 }).catch(() => {});
  check('liberada (ou lançada) e "Já lancei": a tela some', await r.p.evaluate(() => !document.getElementById('gn-nf-bloqueio')));
  await r.x.close();

  r = await abrir('gn-pedidos.html', 'mestre', '2026-12-29T10:00:00');
  check('mestre não é travado', r.t === '', r.t.slice(0, 80));
  await r.x.close();

  // ── Lojas: trava leve, aviso de valor, liberar ─────────────────────────────────────
  r = await abrir('gn-lojas.html', 'gerente', '2026-12-29T10:00:00', null, 1500);
  await r.p.waitForFunction(() => { try { return typeof _calcularNotasFiscaisPendentes === 'function' && typeof goTab === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  const lj = await r.p.evaluate(async () => {
    loja = 'CAXIAS'; usuarioAtual = { nome: 'Renata', cargo: 'gerente', loja }; abasPermitidas = null;
    Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
    _nfFaltando = { loja: null, ts: 0, rows: null, carregando: false };
    _entregasVencidasAtivas = []; _barrisSemPendente = false;
    autoSave = () => {}; showToast = () => {};
    tab = 'home'; try { render(); } catch (e) {}
    await _atualizarTravaNotaFiscal();
    const pend = JSON.parse(JSON.stringify(_notaFiscalPendenciasAtivas));
    goTab('pedido'); const foiPedido = tab === 'pedido';
    const ov = document.getElementById('nota-fiscal-trava-overlay');
    const texto = ov ? ov.innerText.replace(/\s+/g, ' ') : '';
    goTab('entradas'); await new Promise(r => setTimeout(r, 300));
    const valorEl = document.getElementById('nfValor'), faltaEl = document.getElementById('nfFaltando');
    const out = { pend, foiPedido, texto, valor: valorEl ? valorEl.innerText.replace(/\s+/g, ' ') : '', falta: faltaEl ? faltaEl.innerText.replace(/\s+/g, ' ') : '',
      botoesLiberar: document.querySelectorAll('.nf-liberar').length };
    // Lança a nota atrasada neste aparelho: a trava cai na hora.
    addEntrada('PICANHA', '2026-12-21', '3.686.000', 'JBS S/A', 10, 60);
    await new Promise(r => setTimeout(r, 300));
    out.depois = _notaFiscalPendenciasAtivas.length;
    goTab('pedido'); out.foiPedidoDepois = tab === 'pedido';
    return out;
  });
  check('Lojas 29/12: só a nota NOVA atrasada vira item da trava (leve); a de 18/12 não', lj.pend.length === 1 && lj.pend[0].nota && lj.pend[0].numero === '3686000' && lj.pend[0].dias === 8, lj.pend);
  check('…barra o Pedido e mostra a nota com valor e data', !lj.foiPedido && /NOGMIX - JBS · NF 3686000/.test(lj.texto) && /R\$ 7\.402,46 · recebida 21\/12 \(há 8 dias\) e não lançada/.test(lj.texto) && /quando o número de cada nota aparecer nas Entradas/.test(lj.texto), lj.texto);
  check('Entradas avisa que já é trava, só para nota recebida a partir de 21/12', /Travando agora \(1\).*NF 3686000.*Antigas \(1\).*Nota sem lançar há mais de 7 dias trava os apps da gerência/.test(lj.falta), lj.falta);
  check('aviso de valor: Entrega R$ 3.375,22 × lançado R$ 10.126,67', /1 nota lançada com valor diferente da Entrega/.test(lj.valor) && /NF 3692727/.test(lj.valor) && /Entrega: R\$ 3\.375,22 · lançado aqui: R\$ 10\.126,67/.test(lj.valor), lj.valor);
  check('gerente NÃO vê botão de liberar', lj.botoesLiberar === 0, lj.botoesLiberar);
  check('lançou a nota (mesmo com pontos no número) → trava cai e o Pedido abre', lj.depois === 0 && lj.foiPedidoDepois, lj);

  const corrigiu = await r.p.evaluate(async () => {
    Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
    entradasAll['CAXIAS|2026-12-01'] = [{ id: 'z', insumo: 'PICANHA', nf: '3692727', qtd: 1, custoUnit: 3375.22, dataNF: '2026-12-02' }];
    tab = 'entradas'; render(); await new Promise(r => setTimeout(r, 200));
    return !document.getElementById('nfValor');
  });
  check('corrigiu o valor da nota neste aparelho → o aviso de valor some na hora', corrigiu);
  await r.x.close();

  r = await abrir('gn-lojas.html', 'mestre', '2026-12-21T10:00:00', null, 1500);
  await r.p.waitForFunction(() => { try { return typeof _nfLiberarNota === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  await r.p.evaluate(async () => {
    loja = 'CAXIAS'; usuarioAtual = { nome: 'Tiago', cargo: 'mestre', loja: 'GERAL' }; abasPermitidas = null;
    Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
    _nfFaltando = { loja: null, ts: 0, rows: null, carregando: false }; showToast = () => {};
    tab = 'entradas'; render(); await new Promise(r => setTimeout(r, 500));
  });
  const nBotoes = await r.p.evaluate(() => document.querySelectorAll('.nf-liberar').length);
  check('mestre vê 🔓 em cada nota (2 faltando + 1 de valor)', nBotoes === 3, nBotoes);
  await r.p.evaluate(() => document.querySelector('#nfFaltando .nf-liberar').click());
  await r.p.waitForSelector('#gn-nf-liberar');
  await r.p.fill('#gn-nf-lib-motivo', 'abc');
  await r.p.click('#gn-nf-lib-ok');
  const errMotivo = await r.p.textContent('#gn-nf-lib-erro'); const nAposMotivo = r.cen.liberar.length;
  await r.p.fill('#gn-nf-lib-motivo', 'Nota devolvida ao fornecedor');
  await r.p.fill('#gn-nf-lib-nome', 'Tiago'); await r.p.fill('#gn-nf-lib-senha', 'errada');
  await r.p.click('#gn-nf-lib-ok');
  await r.p.waitForFunction(() => /mestre/.test(document.getElementById('gn-nf-lib-erro').textContent), null, { timeout: 5000 }).catch(() => {});
  const errSenha = await r.p.textContent('#gn-nf-lib-erro');
  await r.p.fill('#gn-nf-lib-senha', 'certa');
  await r.p.click('#gn-nf-lib-ok');
  await r.p.waitForFunction(() => !document.getElementById('gn-nf-liberar'), null, { timeout: 5000 }).catch(() => {});
  const depoisLib = await r.p.evaluate(() => [...document.querySelectorAll('#nfFaltando .nf-faltando-linha')].map(x => x.dataset.numero));
  check('motivo curto é recusado antes de ir ao banco', /motivo/.test(errMotivo) && nAposMotivo === 0, { errMotivo, nAposMotivo });
  check('senha errada: mostra o erro do banco e o modal fica', /só mestre/.test(errSenha), errSenha);
  const ultimo = r.cen.liberar[r.cen.liberar.length - 1] || {};
  check('senha certa: manda loja, número, motivo e o nome da loja', ultimo.p_loja_slug === 'caxias' && ultimo.p_numero === '3686000' && ultimo.p_motivo === 'Nota devolvida ao fornecedor' && ultimo.p_loja_nome === 'Caxias' && ultimo.p_nome === 'Tiago', ultimo);
  check('…e a nota sai da lista na hora', depoisLib.join(',') === '25500', depoisLib);
  await r.x.close();

  // ── Painel › Atenção ───────────────────────────────────────────────────────────────
  // 29/12: o aviso do Painel só mostra nota recebida há 2 dias ou mais, e a nota nova é de 21/12.
  r = await abrir('gn-home.html', 'mestre', '2026-12-29T10:00:00', null, 1500);
  await r.p.waitForFunction(() => { try { return typeof _computeAlertas === 'function' && typeof _nfNotasAbrir === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  const h = await r.p.evaluate(async () => {
    LOJAS_LISTA = ['CAXIAS', 'BANGU'];
    _dashNfFaltando = await _loadNfFaltando();
    _dashFat = {}; _dashFatPrev = {}; _dashNfSemana = null;
    const nf = _computeAlertas().filter(a => a.loja === 'CAXIAS' && a.tipo === 'nf');
    const el = document.createElement('div'); el.innerHTML = _buildAlertsFeed(); document.body.appendChild(el);
    const botoes = el.querySelectorAll('.alrt-acao').length;
    _nfNotasAbrir('CAXIAS');
    const modal = document.getElementById('nf-notas-modal');
    return { nf: nf.map(a => ({ ico: a.ico, msg: a.msg, sub: a.sub, acao: a.acao })), botoes, modal: modal ? modal.innerText.replace(/\s+/g, ' ') : '', linhas: modal ? [...modal.querySelectorAll('.nf-nota-linha')].map(x => x.dataset.numero) : [] };
  });
  const corpo = r.cen.pedidos[r.cen.pedidos.length - 1] || {};
  check('Painel pede com p_incluir_valor', corpo.p_incluir_valor === true, corpo);
  check('Painel: linha de notas faltando e linha de valor diferente, as duas com "Ver notas / liberar"',
    h.nf.length === 2 && h.nf.some(a => a.ico === '🧾' && /2 notas recebidas e não lançadas/.test(a.msg)) && h.nf.some(a => a.ico === '⚖️' && /1 nota lançada com valor diferente da Entrega/.test(a.msg) && /Entrega R\$ 3,4k × lançado R\$ 10,1k/.test(a.sub)) && h.botoes >= 2, h);
  check('modal lista as 3 notas da loja (faltando, mais antiga primeiro, depois valor)', h.linhas.join(',') === '25500,3686000,3692727' && /Valor diferente da Entrega \(1\)/i.test(h.modal), { linhas: h.linhas, modal: h.modal.slice(150) });
  await r.p.evaluate(() => document.querySelector('#nf-notas-modal .nf-nota-linha[data-numero="3692727"] .nf-liberar').click());
  await r.p.waitForSelector('#gn-nf-liberar');
  await r.p.fill('#gn-nf-lib-motivo', 'Valor conferido com a nota física');
  await r.p.fill('#gn-nf-lib-nome', 'Tiago'); await r.p.fill('#gn-nf-lib-senha', 'certa');
  await r.p.click('#gn-nf-lib-ok');
  await r.p.waitForFunction(() => !document.getElementById('gn-nf-liberar'), null, { timeout: 5000 }).catch(() => {});
  const hDepois = await r.p.evaluate(() => ({ linhas: [...document.querySelectorAll('#nf-notas-modal .nf-nota-linha')].map(x => x.dataset.numero),
    valor: _computeAlertas().filter(a => a.loja === 'CAXIAS' && a.ico === '⚖️').length }));
  check('liberou pelo Painel: some do modal e o alerta de valor sai', hDepois.linhas.join(',') === '25500,3686000' && hDepois.valor === 0 && (r.cen.liberar[0] || {}).p_numero === '3692727', hDepois);
  await r.x.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
