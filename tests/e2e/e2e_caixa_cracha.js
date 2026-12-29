// Caixa gravando com crachá (22/12/2026, pedido do Tiago: "Preparar o caixa"): as 7 tabelas do
// caixa passam a gravar pela função gn_caixa_gravar, que confere quem está logado, para o banco
// poder recusar gravação de quem só tem a chave pública. As telas não podem mudar.
//
// O teste sobe um banco de mentira que se comporta como o de verdade (função com crachá, id
// repetido não duplica, gravação direta aberta ou FECHADA) e faz o dia a dia pelas telas do app:
// entrar, abrir, lançar, corrigir, foto, assinar, fechar, reabrir, apagar, excluir; internet que
// cai no meio; sem crachá; senha cancelada; crachá vencido; supervisão; e a conferência do RH.
//
// Contraprova: ARQ_CAIXA=public/_base_caixa.html (origin/main) falha — grava direto e, com o
// banco fechado, não salva nada.
const CAMINHOS = require('../_env');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const CAIXA = process.env.ARQ_CAIXA ? path.resolve(process.env.ARQ_CAIXA) : CAMINHOS.pub('gn-caixa.html');
const RH = process.env.ARQ_RH ? path.resolve(process.env.ARQ_RH) : CAMINHOS.pub('gn-rh.html');
const T7 = ['fechamento', 'comprovante', 'despesa', 'suprimento', 'gorjeta', 'cancelamento', 'transferencia'].map(x => 'gn_caixa_' + x);
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

const GENTE = {
  ana: { id: 1, nome: 'Ana', cargo: 'caixa', loja: 'BANGU', permissoes: { caixa: true }, senha: 'ana123' },
  bia: { id: 2, nome: 'Bia', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true }, senha: 'bia123' },
  sup: { id: 4, nome: 'Sup', cargo: 'supervisor', loja: 'GERAL', permissoes: { caixa: true, rh: true }, senha: 'sup123' },
};
// Banco de mentira. `fechado` = a parte 2 já foi aplicada (chave pública só lê).
function banco(fechado) {
  const b = { fechado, t: Object.fromEntries(T7.map(k => [k, []])), crachas: {}, rpc: [], direto: [], fotosApagadas: [], rede: 'ok', recusa: null, n: 0 };
  b.uuid = () => '00000000-0000-4000-8000-' + String(++b.n).padStart(12, '0');
  b.cracha = u => { const k = b.uuid(); b.crachas[k] = u; return k; };
  const erro = (st, code, message) => ({ st, corpo: { code, message } });
  // Igual ao banco de verdade: a coluna tipo do suprimento é obrigatória.
  const semTipo = (tab, acao, d) => tab === 'gn_caixa_suprimento' && acao === 'POST' && !(d || {}).tipo && erro(400, '23502', 'null value in column "tipo" of relation "gn_caixa_suprimento" violates not-null constraint');
  b.semTipo = semTipo;
  b.gravar = (tab, acao, id, dados) => {
    const l = b.t[tab];
    if (acao === 'POST') {
      if (dados.id && l.some(x => x.id === dados.id)) return null;
      if (tab === 'gn_caixa_fechamento' && l.some(x => x.loja === dados.loja && x.data === dados.data && x.turno === dados.turno)) return null;
      const nova = Object.assign({ id: b.uuid(), criado_em: new Date().toISOString() }, tab === 'gn_caixa_fechamento' ? { suprimento_inicial: 700, repique: 0 } : {}, dados);
      l.push(nova); return [nova];
    }
    const i = l.findIndex(x => x.id === id);
    if (i < 0) return [];
    if (acao === 'DELETE') return l.splice(i, 1);
    Object.assign(l[i], dados); return [l[i]];
  };
  b.rpcGravar = p => {
    b.rpc.push(p);
    const u = b.crachas[p.p_token];
    if (!u) return erro(403, '28000', 'Sessão expirada — entre de novo no app.');
    if (b.recusa) return erro(b.recusa.st, b.recusa.code, b.recusa.message);
    if (p.p_acao === 'DELETE' && p.p_tabela === 'gn_caixa_fechamento' && (b.t[p.p_tabela].find(x => x.id === p.p_id) || {}).status === 'FECHADO') return erro(400, 'P0001', 'Este caixa já está fechado. Reabra antes de excluir.');
    const st = semTipo(p.p_tabela, p.p_acao, p.p_dados); if (st) return st;
    let r = b.gravar(p.p_tabela, p.p_acao, p.p_id, p.p_dados);
    if (r === null) { r = b.t[p.p_tabela].filter(x => x.id === p.p_dados.id); if (!r.length) return erro(409, '23505', 'Este caixa já foi aberto em outro aparelho. Toque em abrir de novo.'); }
    return { st: 200, corpo: r };
  };
  b.ligar = async ctx => {
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    await ctx.route('**/storage/v1/object/**', r => { if (r.request().method() === 'DELETE') b.fotosApagadas.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"x"}' }); });
    await ctx.route('**/rest/v1/**', async r => {
      const req = r.request(), m = req.method(), u = new URL(req.url()), alvo = u.pathname.split('/rest/v1/')[1];
      const corpo = () => { try { return JSON.parse(req.postData() || 'null'); } catch (e) { return null; } };
      if (b.rede === 'caida' && m !== 'OPTIONS') return r.abort();
      let resp = { st: 200, corpo: [] };
      if (alvo === 'rpc/verificar_login' || alvo === 'rpc/gn_sessao_abrir') {
        const p = corpo(), g = Object.values(GENTE).find(x => x.nome.toLowerCase() === String(p.p_nome).toLowerCase() && x.senha === p.p_senha);
        if (g) { const { senha, ...pub } = g; resp.corpo = [alvo.endsWith('abrir') ? { ...pub, token: b.cracha(g) } : pub]; }
        if (alvo.endsWith('abrir')) b.aberturas = (b.aberturas || 0) + 1;
      } else if (alvo === 'rpc/gn_caixa_gravar') resp = b.rpcGravar(corpo());
      else if (alvo === 'rpc/gn_sync_repique_comissoes') resp.corpo = {};
      else if (T7.includes(alvo)) {
        const q = u.searchParams, eq = k => (q.get(k) || '').startsWith('eq.') ? q.get(k).slice(3) : null;
        if (m === 'GET') {
          resp.corpo = b.t[alvo].filter(x => ['id', 'fechamento_id', 'loja', 'data', 'turno', 'status'].every(k => eq(k) === null || String(x[k]) === eq(k))
            && (!(q.get('fechamento_id') || '').startsWith('in.') || q.get('fechamento_id').includes(x.fechamento_id)));
        } else {
          b.direto.push(m + ' ' + alvo);
          if (b.fechado) resp = erro(401, '42501', 'permission denied for table ' + alvo);
          else if (b.semTipo(alvo, m, corpo())) resp = b.semTipo(alvo, m, corpo());
          else { const x = b.gravar(alvo, m, eq('id'), corpo()); resp = x === null ? erro(409, '23505', 'duplicate key') : { st: 200, corpo: x }; }
        }
      }
      // A internet cai DEPOIS de o banco gravar: a resposta não chega ao aparelho.
      if (b.rede === 'sem-resposta' && m !== 'GET' && (T7.includes(alvo) || alvo === 'rpc/gn_caixa_gravar')) return r.abort();
      return r.fulfill({ status: resp.st, contentType: 'application/json', body: JSON.stringify(resp.corpo) });
    });
  };
  return b;
}

async function abrirApp(browser, b, sessao, comCracha) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2027-01-12T21:00:00-03:00');   // terça, sem feijoada
  await b.ligar(ctx);
  if (sessao) {
    const { senha, ...pub } = sessao, token = comCracha ? b.cracha(sessao) : null;
    await ctx.addInitScript(({ pub, token }) => {
      if (localStorage.getItem('_pronto')) return; localStorage.setItem('_pronto', '1');
      localStorage.setItem('gn_session_v1', JSON.stringify({ ...pub, ts: Date.now() }));
      if (token) localStorage.setItem('gn_cracha_v1', JSON.stringify({ token, usuario_id: pub.id, ts: Date.now() }));
    }, { pub, token });
  }
  const page = await ctx.newPage();
  page.demora = async ms => { await ctx.route('**/rpc/gn_sessao_abrir', async r => { await new Promise(z => setTimeout(z, ms)); await r.fallback(); }); };
  page.erros = []; page.on('pageerror', e => page.erros.push(String(e.message || e)));
  page.on('dialog', d => d.accept());
  await page.goto('file://' + CAIXA);
  await page.waitForFunction(() => typeof abrirCaixa === 'function' && typeof forcarSalvarTudo === 'function' && typeof gnCrachaDe === 'function', null, { timeout: 30000 });
  await page.evaluate(() => {
    window.gnUploadFotoStorage = async (a, c, pasta) => 'https://x.supabase.co/storage/v1/object/public/gn-fotos/' + pasta + '/' + (window._nf = (window._nf || 0) + 1) + '.jpg';
    window._comprimirImagem = async () => 'data:image/jpeg;base64,AA';
    window._toasts = []; const t = toast; toast = m => { window._toasts.push(m); t(m); };
  });
  return { ctx, page };
}
// Responde o quadro da senha (ou cancela). Devolve quantos quadros havia na tela ao mesmo tempo.
async function senha(page, valor) {
  await page.waitForSelector('#gn-cracha-senha', { timeout: 8000 });
  const n = await page.locator('#gn-cracha-senha').count();
  if (valor == null) await page.click('#gn-cracha-cancelar');
  else { await page.fill('#gn-cracha-input', valor); await page.click('#gn-cracha-ok'); }
  return n;
}
const temQuadro = page => page.locator('#gn-cracha-senha').count();
const abrirTurno = page => page.evaluate(async () => { S.loja = S.loja || 'BANGU'; $('turnoData').value = '2027-01-12'; S.turnoSel = 'NOITE'; await abrirCaixa(); return { fech: S.fech && S.fech.id, erro: $('turnoErro').textContent }; });
const lancar = (page, band, v) => page.evaluate(async ([band, v]) => { S.bandAtiva = band; $('modalVal').value = v; await confirmarBand(); return S.comprovantes.map(c => ({ v: Number(c.valor), p: !!c._pendente })); }, [band, v]);

// O dia inteiro pelas telas, com o banco aberto (transição) e fechado (depois da parte 2).
async function diaInteiro(browser, fechado) {
  const nome = fechado ? 'banco fechado' : 'banco ainda aberto', b = banco(fechado);
  const { ctx, page } = await abrirApp(browser, b, null);
  await page.demora(700);   // internet lenta: a entrada não espera o crachá, a 1ª gravação espera
  await page.evaluate(async () => { $('loginNome').value = 'Ana'; $('loginSenha').value = 'ana123'; await fazerLogin(); });
  const semEspera = await page.evaluate(() => !!S.user && !gnCrachaDe(1));
  const ab = await abrirTurno(page);
  check(`[${nome}] entrar no Caixa pega o crachá sem segurar a entrada, e a 1ª gravação espera por ele`, semEspera && b.aberturas === 1 && await page.evaluate(() => !!gnCrachaDe(1)) && await temQuadro(page) === 0, { semEspera, a: b.aberturas });
  const F = () => b.t.gn_caixa_fechamento[0] || {};
  check(`[${nome}] abre o caixa`, !!ab.fech && F().operador === 'Ana' && F().status === 'ABERTO' && !ab.erro, ab);

  await lancar(page, 'Pix', '110,50'); await lancar(page, 'IFOOD', '90,00');
  const c = b.t.gn_caixa_comprovante;
  check(`[${nome}] lança comprovantes`, c.length === 2 && c[0].valor === 110.5 && c[0].fechamento_id === ab.fech, c);
  await page.evaluate(async () => { await toggleConferido(S.comprovantes[0].id); });
  check(`[${nome}] marca lançamento conferido`, c[0] && c[0].conferido_por === 'Ana', c[0]);
  await page.evaluate(async () => { $('saidaCat').value = 'material_limpeza'; _syncSaidaForm(); $('saidaNome').value = 'gelo'; $('saidaVal').value = '30,00'; await addSaida(); });
  const d = b.t.gn_caixa_despesa;
  check(`[${nome}] lança saída`, d.length === 1 && d[0].valor === 30 && d[0].nome === 'gelo', d);
  await page.evaluate(async () => { _fotoSaidaId = S.saidas[0].id; await onFotoSaidaChange({ files: [new Blob(['x'])] }); });
  check(`[${nome}] foto da saída fica gravada`, /caixa-despesa/.test((d[0] || {}).foto), d[0]);
  await page.evaluate(async () => { S.garcons = null; _garcomEscolhido = () => 'JOÃO'; $('dezMesa').value = '12'; $('dezVal').value = '80,00'; await addNota10(); });
  check(`[${nome}] lança nota sem 10%`, b.t.gn_caixa_gorjeta.length === 1 && b.t.gn_caixa_gorjeta[0].garcom === 'JOÃO', b.t.gn_caixa_gorjeta);
  await page.evaluate(async () => {
    _cancelFalta = () => ''; _transfFalta = () => '';
    $('cancelVal').value = '20,00'; $('cancelMotivo').value = 'cliente desistiu do prato'; $('cancelCategoria').selectedIndex = 1; $('cancelAutorNome').value = 'Bia'; $('cancelAutorSenha').value = 'bia123'; await addCancelamento();
    $('transfOrigem').value = '1'; $('transfDestino').value = '2'; $('transfMotivo').value = 'clientes juntaram as mesas'; $('transfAutorNome').value = 'Bia'; $('transfAutorSenha').value = 'bia123'; await addTransferencia();
    _fotoCancelId = S.cancel[0] && S.cancel[0].id; await onFotoCancelChange({ files: [new Blob(['x'])] });
    _fotoTransfId = S.transf[0] && S.transf[0].id; await onFotoTransfChange({ files: [new Blob(['x'])] });
  });
  const ca = b.t.gn_caixa_cancelamento[0] || {}, tr = b.t.gn_caixa_transferencia[0] || {};
  check(`[${nome}] cancelamento e transferência com assinatura e foto`, ca.autorizado_por === 'Bia' && !!ca.foto && tr.autorizado_por === 'Bia' && !!tr.foto, { ca, tr });
  await page.evaluate(async () => {
    $('fundoInput').value = '650,00'; await salvarFundo();
    await salvarEsperadoLoja('110,50', 'Pix'); await salvarEsperadoLoja('90,00', 'IFOOD');   // obrigatório desde 26/12/2026
    await onFotoSistemaChange({ files: [new Blob(['x'])] });
    $('obsGerenteInput').value = 'tudo certo'; await salvarObsGerente();
    $('repiqueInput').value = '0'; await salvarRepique($('repiqueInput'));
    $('valorEncontrado').value = '500,00'; $('totalSistema').value = '200,50'; await salvarFechamentoParcial();
  });
  check(`[${nome}] fundo, conferência, foto do sistema, observação e valores`, F().suprimento_inicial === 650 && (F().conferencia_loja || {}).Pix === 110.5 && F().conferencia_loja.IFOOD === 90 && !!F().foto_sistema && F().obs_gerente === 'tudo certo' && F().total_real === 500 && F().total_sistema === 200.5, F());
  const contas = () => page.evaluate(() => [totEntradas(), totSaidas(), totalGeral(), totLiquido(), vendaSalao(), fundo()].join());
  const semNota = await contas();
  await page.evaluate(async () => { $('suprDesc').value = 'nota de R$ 50'; $('suprVal').value = '50,00'; await addSuprNota(); });
  const su = b.t.gn_caixa_suprimento;
  check(`[${nome}] nota do suprimento salva com crachá, sem ampulheta`, su.length === 1 && su[0].valor === 50 && !!su[0].tipo && await page.evaluate(() => S.supr.length === 1 && !S.supr[0]._pendente && _pfLoad().length === 0), su);
  check(`[${nome}] a nota é só registro: nenhuma conta do caixa muda`, await contas() === semNota, [semNota, await contas()]);
  const fe = await page.evaluate(async () => {
    buffetFaltando = () => []; trioPendenteNoFechamento = async () => []; _confirmarTotalSistema = async () => true;
    $('valorEncontrado').value = '500,00'; $('totalSistema').value = '200,50'; $('repiqueInput').value = '0';
    const _f = fecharCaixa(); for (let i = 0; i < 40 && !document.getElementById('cxGaveta'); i++) await new Promise(r => setTimeout(r, 25));   // sobra de dinheiro: o app pergunta (29/12/2026)
    document.getElementById('cxg-m').value = 'fundo contado junto'; document.querySelector('#cxGaveta [data-g=fechar]').click(); await _f; return { st: S.fech && S.fech.status, erro: $('fecharErro').textContent };
  });
  check(`[${nome}] fecha o caixa`, fe.st === 'FECHADO' && F().fechado_por === 'Ana' && !!F().fechado_em && F().status === 'FECHADO' && F().venda_ifood === 90 && F().dif_caixa > 20 && F().dif_motivo === 'fundo contado junto', [fe, F()]);
  const re = await page.evaluate(async () => { abrirModalReabrir(); $('reabrirNome').value = 'Bia'; $('reabrirSenha').value = 'bia123'; await confirmarReabrir(); return { st: S.fech && S.fech.status, erro: $('reabrirErro').textContent }; });
  check(`[${nome}] gerente reabre o caixa`, re.st === 'ABERTO' && F().status === 'ABERTO' && F().gerente === 'Bia', re);
  await page.evaluate(async () => { await excluir('gn_caixa_comprovante', S.comprovantes[0].id, 'comprovantes'); await _excluirFotoSaida(S.saidas[0].id); });
  check(`[${nome}] apaga lançamento e foto`, c.length === 1 && d[0] && d[0].foto === null, { c, d });
  await page.evaluate(async () => { excluirDoHome(S.fech.id); $('excluirNome').value = 'Bia'; $('excluirSenha').value = 'bia123'; await confirmarExcluir(); });
  check(`[${nome}] exclui o caixa aberto sem querer`, b.t.gn_caixa_fechamento.length === 0, b.t.gn_caixa_fechamento);
  check(`[${nome}] nada gravou direto na tabela`, b.direto.length === 0, b.direto);
  check(`[${nome}] a senha nunca foi pedida de novo`, await temQuadro(page) === 0 && b.aberturas === 1, b.aberturas);
  check(`[${nome}] sem erro na página`, page.erros.length === 0, page.erros);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  await diaInteiro(browser, false);
  await diaInteiro(browser, true);

  // ── Dia sem cancelamento / transferência / nota / delivery: assina e desfaz ─────────────
  let b = banco(true), a = await abrirApp(browser, b, GENTE.ana, true), p = a.page;
  await abrirTurno(p);
  const decl = await p.evaluate(async () => {
    const out = {};
    for (const [campo, fn, des, pre] of [['sem_cancelamento_por', declararSemCancelamento, desfazerSemCancelamento, 'semCancel'], ['sem_transferencia_por', declararSemTransferencia, desfazerSemTransferencia, 'semTransf'],
      ['sem_nota10_por', declararSemNota10, desfazerSemNota10, 'semNota10'], ['sem_delivery_por', declararSemDelivery, desfazerSemDelivery, 'semDelivery']]) {
      renderTudo(); if (typeof renderFechar === 'function') renderFechar();
      if (!$(pre + 'Resp')) { out[campo] = 'sem campo'; continue; }
      $(pre + 'Resp').value = 'Bia'; $(pre + 'Senha').value = 'bia123'; await fn();
      out[campo] = S.fech[campo]; out[campo + '_msg'] = $(pre + 'Msg') ? $(pre + 'Msg').textContent : '';
    }
    return out;
  });
  const fd = () => b.t.gn_caixa_fechamento[0] || {};
  check('as 4 declarações de "dia sem" ficam gravadas com o nome de quem assinou', ['cancelamento', 'transferencia', 'nota10', 'delivery'].every(k => fd()['sem_' + k + '_por'] === 'Bia'), decl);
  await p.evaluate(async () => { await desfazerSemCancelamento(); await desfazerSemDelivery(); });
  check('desfazer a declaração limpa no banco', fd().sem_cancelamento_por === null && fd().sem_delivery_por === null, fd());
  await a.ctx.close();

  // ── Internet cai no meio ───────────────────────────────────────────────────────────────
  for (const [rotulo, modo] of [['antes de chegar ao banco', 'caida'], ['depois de gravar, antes da resposta', 'sem-resposta']]) {
    b = banco(true); a = await abrirApp(browser, b, GENTE.ana, true); p = a.page;
    await abrirTurno(p);
    b.rede = modo;
    let tela = await lancar(p, 'Pix', '55,00');
    check(`internet cai ${rotulo}: o lançamento fica na tela como pendente`, tela.length === 1 && tela[0].p, tela);
    b.rede = 'ok';
    await p.evaluate(() => refreshCaixaVivo());
    await p.evaluate(() => flushPending());
    tela = await p.evaluate(() => S.comprovantes.map(c => ({ v: Number(c.valor), p: !!c._pendente })));
    check(`internet cai ${rotulo}: ao voltar grava UMA vez, no banco e na tela`, b.t.gn_caixa_comprovante.length === 1 && tela.length === 1 && !tela[0].p, { banco: b.t.gn_caixa_comprovante, tela });
    check(`internet cai ${rotulo}: a fila esvazia`, await p.evaluate(() => _pfLoad().length) === 0);
    await a.ctx.close();
  }
  // sem internet e sem crachá: não pede senha (não teria como conferir), guarda na fila
  b = banco(true); a = await abrirApp(browser, b, GENTE.ana, true); p = a.page;
  await abrirTurno(p);
  await p.evaluate(() => { gnCrachaLimpar(); Object.defineProperty(navigator, 'onLine', { get: () => window._on !== false, configurable: true }); window._on = false; });
  b.rede = 'caida';
  await lancar(p, 'Pix', '10,00');
  check('sem internet e sem crachá: guarda na fila sem pedir senha', await temQuadro(p) === 0 && await p.evaluate(() => _pfLoad().length) === 1);
  b.rede = 'ok'; await p.evaluate(() => { window._on = true; });
  let env = p.evaluate(() => flushPending()); await senha(p, 'ana123'); await env;
  check('quando a internet volta: pede a senha uma vez e sobe a fila', b.t.gn_caixa_comprovante.length === 1 && await p.evaluate(() => _pfLoad().length) === 0, b.t.gn_caixa_comprovante);
  await a.ctx.close();

  // ── Sem crachá no aparelho (entrou pelo Check-list, por exemplo) ───────────────────────
  b = banco(true); a = await abrirApp(browser, b, GENTE.ana, false); p = a.page;
  let ab = abrirTurno(p), quadros = await senha(p, 'ana123'); ab = await ab;
  check('sem crachá: pede a senha uma vez e abre o caixa', quadros === 1 && !!ab.fech && b.t.gn_caixa_fechamento.length === 1, ab);
  await p.evaluate(() => gnCrachaLimpar());
  const duas = p.evaluate(async () => { $('obsGerenteInput').value = 'x'; $('fundoInput').value = '600'; await Promise.all([salvarObsGerente(), salvarFundo()]); });
  await p.waitForTimeout(400);
  quadros = await senha(p, 'ana123'); await duas;
  check('duas gravações juntas: um quadro de senha só, e as duas salvam', quadros === 1 && b.t.gn_caixa_fechamento[0].obs_gerente === 'x' && b.t.gn_caixa_fechamento[0].suprimento_inicial === 600, b.t.gn_caixa_fechamento[0]);
  // crachá vencido no meio do turno
  Object.keys(b.crachas).forEach(k => delete b.crachas[k]);
  let l1 = lancar(p, 'Pix', '33,00'); await senha(p, 'ana123'); l1 = await l1;
  check('crachá vencido: pede a senha e o lançamento salva', b.t.gn_caixa_comprovante.length === 1 && l1.length === 1 && !l1[0].p, l1);
  // senha cancelada com o banco fechado: não perde, não mente
  await p.evaluate(() => gnCrachaLimpar());
  l1 = lancar(p, 'Pix', '44,00'); await senha(p, null); l1 = await l1;
  check('senha cancelada, banco fechado: fica pendente na tela, não some', l1.length === 2 && l1[1].p && b.t.gn_caixa_comprovante.length === 1, l1);
  env = p.evaluate(() => forcarSalvarTudo()); await senha(p, 'ana123'); await env;
  check('botão Salvar: pede a senha e sobe o que faltava', b.t.gn_caixa_comprovante.length === 2 && await p.evaluate(() => _pfLoad().length) === 0, b.t.gn_caixa_comprovante);
  check('sem erro na página (sem crachá)', p.erros.length === 0, p.erros);
  await a.ctx.close();

  // ── Transição: app novo no ar, banco ainda aberto ──────────────────────────────────────
  b = banco(false); a = await abrirApp(browser, b, GENTE.ana, false); p = a.page;
  ab = abrirTurno(p); await senha(p, null); ab = await ab;
  check('transição, senha cancelada: o caixa abre do jeito antigo e a loja não para', !!ab.fech && b.direto.length === 1, { ab, d: b.direto });
  await lancar(p, 'Pix', '12,00');
  check('transição, senha cancelada: não fica pedindo senha a cada lançamento', await temQuadro(p) === 0 && b.t.gn_caixa_comprovante.length === 1, b.direto);
  // a parte 2 entra com este aparelho aberto
  b.fechado = true;
  l1 = lancar(p, 'Pix', '13,00'); l1 = await l1;
  check('banco fecha com o app aberto: o lançamento fica guardado', l1.length === 2 && l1[1].p, l1);
  env = p.evaluate(() => forcarSalvarTudo()); await senha(p, 'ana123'); await env;
  check('banco fecha com o app aberto: na próxima gravação pede a senha e sobe', b.t.gn_caixa_comprovante.length === 2, b.t.gn_caixa_comprovante);
  await a.ctx.close();
  // recusa inesperada da função não para a loja enquanto o banco está aberto; recusa de propósito vale
  b = banco(false); a = await abrirApp(browser, b, GENTE.ana, true); p = a.page;
  await abrirTurno(p);
  b.recusa = { st: 401, code: '42501', message: 'Este caixa é de outra loja (BANGU).' };
  await lancar(p, 'Pix', '7,00');
  check('transição: recusa inesperada da função cai no jeito antigo e salva', b.t.gn_caixa_comprovante.length === 1 && b.direto.length === 1, b.direto);
  b.recusa = null; b.t.gn_caixa_fechamento[0].status = 'FECHADO'; const antes = b.direto.length;
  const ex = await p.evaluate(async () => { excluirDoHome(S.fech.id); $('excluirNome').value = 'Bia'; $('excluirSenha').value = 'bia123'; await confirmarExcluir(); return $('excluirErro').textContent; });
  check('caixa fechado em outro aparelho não é excluído, e a tela diz por quê', b.t.gn_caixa_fechamento.length === 1 && b.direto.length === antes && /Reabra antes/.test(ex), ex);
  await a.ctx.close();
  // caixa já aberto por outro aparelho
  b = banco(true); a = await abrirApp(browser, b, GENTE.ana, true); p = a.page;
  const dup = await p.evaluate(async () => { try { await sb('gn_caixa_fechamento', { method: 'POST', body: { loja: 'BANGU', data: '2027-01-12', turno: 'NOITE' } }); await sb('gn_caixa_fechamento', { method: 'POST', body: { loja: 'BANGU', data: '2027-01-12', turno: 'NOITE' } }); return 'passou'; } catch (e) { return e.message; } });
  check('mesmo turno aberto em dois aparelhos: mensagem clara', /já foi aberto em outro aparelho/.test(dup), dup);
  await a.ctx.close();

  // Fila deixada pelo app antigo (lançou, o banco recusou) sobe quando o aparelho abre o app novo
  b = banco(true); a = await abrirApp(browser, b, GENTE.ana, true); p = a.page;
  await abrirTurno(p);
  await p.evaluate(() => localStorage.setItem('gn_cx_pend_' + S.fech.id, JSON.stringify([{ tempId: 'antigo-1', tabela: 'gn_caixa_comprovante', method: 'POST', body: { fechamento_id: S.fech.id, bandeira: 'Pix', valor: 77 } }])));
  await p.evaluate(() => forcarSalvarTudo());
  check('lançamento que ficou na fila do app antigo sobe pelo app novo', b.t.gn_caixa_comprovante.length === 1 && b.t.gn_caixa_comprovante[0].valor === 77 && await p.evaluate(() => _pfLoad().length) === 0, b.t.gn_caixa_comprovante);
  await a.ctx.close();

  // A internet voltando e o botão Salvar chamam o envio juntos; e a resposta se perde no meio
  const filaAntiga = () => p.evaluate(() => localStorage.setItem('gn_cx_pend_' + S.fech.id, JSON.stringify([{ tempId: 'antigo-2', tabela: 'gn_caixa_comprovante', method: 'POST', body: { fechamento_id: S.fech.id, bandeira: 'Pix', valor: 88 } }])));
  b = banco(true); a = await abrirApp(browser, b, GENTE.ana, true); p = a.page;
  await abrirTurno(p); await filaAntiga();
  await p.evaluate(() => Promise.all([flushPending(), forcarSalvarTudo(), flushPending()]));
  check('dois envios da fila ao mesmo tempo: lança uma vez só', b.t.gn_caixa_comprovante.length === 1, b.t.gn_caixa_comprovante);
  b.t.gn_caixa_comprovante.length = 0; await filaAntiga();
  await p.evaluate(async () => { const env = flushPending(); _pfEnqueue({ tempId: 'novo-1', tabela: 'gn_caixa_comprovante', method: 'POST', body: { fechamento_id: S.fech.id, bandeira: 'Pix', valor: 5 } }); await env; });
  check('lançamento guardado durante o envio não se perde: sobe junto', b.t.gn_caixa_comprovante.map(x => x.valor).join() === '88,5' && await p.evaluate(() => _pfLoad().length) === 0, b.t.gn_caixa_comprovante);
  b.t.gn_caixa_comprovante.length = 0; await filaAntiga();
  b.rede = 'sem-resposta'; await p.evaluate(() => flushPending());
  b.rede = 'ok'; await p.evaluate(() => flushPending());
  check('fila do app antigo com a resposta perdida: lança uma vez só', b.t.gn_caixa_comprovante.length === 1 && await p.evaluate(() => _pfLoad().length) === 0, b.t.gn_caixa_comprovante);
  await a.ctx.close();

  // ── Nota do suprimento sem internet, e a que já estava presa na fila (sem tipo) ─────────
  b = banco(true); a = await abrirApp(browser, b, GENTE.ana, true); p = a.page;
  await abrirTurno(p);
  await p.evaluate(() => localStorage.setItem('gn_cx_pend_' + S.fech.id, JSON.stringify([
    { tempId: 'presa-1', tabela: 'gn_caixa_suprimento', method: 'POST', body: { fechamento_id: S.fech.id, descricao: 'presa', valor: 20 } },
    { tempId: 'atras-1', tabela: 'gn_caixa_comprovante', method: 'POST', body: { fechamento_id: S.fech.id, bandeira: 'Pix', valor: 66 } }])));
  await p.evaluate(() => refreshCaixaVivo());
  check('nota do suprimento presa na fila sobe com crachá, e o que estava atrás dela também', b.t.gn_caixa_suprimento.length === 1 && b.t.gn_caixa_comprovante.length === 1 && await p.evaluate(() => _pfLoad().length) === 0, b.t);
  for (const modo of ['caida', 'sem-resposta']) {
    b.t.gn_caixa_suprimento.length = 0; b.rede = modo;
    await p.evaluate(async () => { S.supr = []; $('suprDesc').value = 'troco'; $('suprVal').value = '30,00'; await addSuprNota(); });
    const pend = await p.evaluate(() => S.supr.map(x => !!x._pendente).join());
    b.rede = 'ok'; await p.evaluate(() => refreshCaixaVivo());
    check(`nota do suprimento com a internet caindo (${modo}): fica pendente e sobe uma vez só`, pend === 'true' && b.t.gn_caixa_suprimento.length === 1 && await p.evaluate(() => S.supr.length === 1 && !S.supr[0]._pendente && _pfLoad().length === 0), { pend, s: b.t.gn_caixa_suprimento });
  }
  check('suprimento: nada gravou direto na tabela', b.direto.length === 0, b.direto);
  // ── A fila reenviada sozinha a cada 30 s não fica abrindo o quadro da senha ──────────────
  await p.evaluate(() => gnCrachaLimpar());
  l1 = lancar(p, 'Pix', '21,00'); await senha(p, null); await l1;
  await p.evaluate(() => refreshCaixaVivo()); await p.evaluate(() => refreshCaixaVivo());
  check('senha cancelada: a atualização de 30 s não pede de novo, e o lançamento segue guardado', await temQuadro(p) === 0 && await p.evaluate(() => _pfLoad().length) === 1);
  env = p.evaluate(() => forcarSalvarTudo()); await senha(p, 'ana123'); await env;
  check('…e o botão Salvar pede a senha e sobe', await p.evaluate(() => _pfLoad().length) === 0 && b.t.gn_caixa_comprovante.some(x => x.valor === 21), b.t.gn_caixa_comprovante);
  // ── "Testar travas": nada é gravado e ninguém tem crachá; não pode pedir senha ───────────
  await p.evaluate(() => { gnCrachaLimpar(); window.__gnTesteLigado = true; }); b.fechado = false; b.rpc.length = 0; b.direto.length = 0;
  await lancar(p, 'Pix', '1,00');
  check('dentro do Testar travas: segue o caminho que o teste segura, sem pedir senha', await temQuadro(p) === 0 && b.rpc.length === 0 && b.direto.length === 1, { rpc: b.rpc, d: b.direto });
  check('sem erro na página (suprimento)', p.erros.length === 0, p.erros);
  await a.ctx.close();

  // ── Supervisão escolhe a loja ──────────────────────────────────────────────────────────
  b = banco(true); a = await abrirApp(browser, b, GENTE.sup, true); p = a.page;
  await p.evaluate(() => escolherLojaCaixa('CAXIAS')); ab = await abrirTurno(p); await lancar(p, 'Pix', '9,00');
  check('supervisão abre e lança na loja que escolheu', (b.t.gn_caixa_fechamento[0] || {}).loja === 'CAXIAS' && b.t.gn_caixa_comprovante.length === 1 && b.direto.length === 0, b.t.gn_caixa_fechamento);
  await a.ctx.close();

  // ── RH: confirmar a conferência tira os links das fotos pela função ─────────────────────
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.route(/^https?:/, r => r.fulfill({ status: 200, contentType: /\.js/.test(r.request().url()) ? 'application/javascript' : 'application/json', body: /\.js/.test(r.request().url()) ? 'window.supabase=window.supabase||{createClient:()=>({from:()=>({select:()=>({eq:()=>({eq:()=>({limit:async()=>({data:[]})})})})}),rpc:async()=>({data:[]})})};' : '[]' }));
  const rh = await ctx.newPage(); rh.on('dialog', d => d.accept());
  await rh.goto('file://' + RH);
  await rh.waitForFunction(() => typeof _limparFotosCaixaConferido === 'function' && typeof gnRpcCracha === 'function', null, { timeout: 30000 });
  const r = await rh.evaluate(async () => {
    const out = { rpc: [], apagadas: [] };
    window.gnDeleteFotoStorage = (u, k, f) => { out.apagadas.push(f); };
    S.usuario = { id: 6, nome: 'Rita', cargo: 'rh' };
    window.gnRpcCracha = async (fn, args, quem) => { out.rpc.push({ fn, args, quem }); return { ok: true, data: { foto_sistema: 'sis.jpg', despesas: ['a.jpg', 'b.jpg'] } }; };
    await _limparFotosCaixaConferido('fech-9', null, null, 'sis.jpg');
    out.primeira = out.apagadas.slice(); out.apagadas.length = 0;
    window.gnRpcCracha = async () => ({ ok: false, cancelado: true, erro: 'x' });
    await _limparFotosCaixaConferido('fech-9', null, null, 'sis.jpg');
    out.cancelada = out.apagadas.slice();
    let pediu = 0; window.gnRpcCracha = async () => { pediu++; return { ok: true, data: { foto_sistema: 'sis.jpg' } }; };
    window.__gnTesteLigado = true; await _limparFotosCaixaConferido('fech-9', null, null, 'sis.jpg'); window.__gnTesteLigado = undefined;
    out.teste = [pediu, out.apagadas.length].join();
    return out;
  });
  check('RH: tira os links pela função, com quem está logado', r.rpc.length === 1 && r.rpc[0].fn === 'gn_rh_caixa_fotos_limpar' && r.rpc[0].args.p_fechamento_id === 'fech-9' && r.rpc[0].quem.usuarioId === 6, r.rpc);
  check('RH: apaga só os arquivos cujo link saiu', JSON.stringify(r.primeira) === '["sis.jpg","a.jpg","b.jpg"]', r.primeira);
  check('RH dentro do Testar travas: não pede senha nem apaga foto', r.teste === '0,0', r.teste);
  check('RH: senha cancelada ou erro não apaga foto nenhuma', r.cancelada.length === 0, r.cancelada);
  await ctx.close();
  await browser.close();

  // ── Vigia: nenhuma gravação nova pode nascer fora da função ─────────────────────────────
  const src = fs.readFileSync(CAIXA, 'utf8');
  const re = new Function('return ' + ((/const _CX_GRAVA = (\/.*\/);/.exec(src) || [])[1] || '/$^/'))();
  const grava = [...src.matchAll(/sb\((`[^`]*`|'[^']*')\s*,\s*\{\s*method:\s*'(POST|PATCH|DELETE)'/g)].map(m => m[1].slice(1, -1)).filter(x => /^gn_caixa_/.test(x));
  const fora = grava.filter(x => !re.test(x.replace(/\$\{[^}]*\}/g, 'x')));
  check('toda gravação do Caixa nas 7 tabelas tem a forma que a função atende', grava.length >= 25 && fora.length === 0, { total: grava.length, fora });
  const pub = path.dirname(CAMINHOS.pub('gn-caixa.html')), ruins = [];
  fs.readdirSync(pub).filter(f => /\.(html|js)$/.test(f) && !/^_base_/.test(f)).forEach(f => {
    const s = fs.readFileSync(path.join(pub, f), 'utf8');
    if (/from\(\s*['"`]gn_caixa_(fechamento|comprovante|despesa|suprimento|gorjeta|cancelamento|transferencia)['"`]\s*\)\s*\.(insert|update|upsert|delete)\(/.test(s)) ruins.push(f);
    if (/fetch\([^;]{0,200}\/rest\/v1\/gn_caixa_(fechamento|comprovante|despesa|suprimento|gorjeta|cancelamento|transferencia)[^;]{0,300}method:\s*['"](POST|PATCH|DELETE)/.test(s)) ruins.push(f + ' (fetch)');
  });
  check('nenhum outro app grava direto nas tabelas do caixa', ruins.length === 0, ruins);

  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
