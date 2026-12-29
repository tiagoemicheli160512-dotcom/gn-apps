// Nota por nota (07/12/2026): número digitado na Entrega × NF lançada nas Entradas.
// "Norte Shopping tá travado porque as NF estão menores que as entradas confirmadas. Vou
// precisar liberar e ver uma forma diferente." A regra por valor deixa passar quem lança uma
// nota com valor errado e esquece as outras. Esta é SÓ AVISO (não trava):
//   • Lojas › Entradas: lista das notas recebidas e não lançadas (rpc gn_nf_notas_faltando),
//     sumindo na hora o que já foi lançado neste aparelho;
//   • Entrega: "000001"/"1" não passam como número de nota (é pra marcar "Chegou sem nota");
//   • Painel › Atenção: uma linha por loja com as notas atrasadas (2 dias ou mais).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

const LINHAS = [
  { loja: 'NORTE SHOPPING', loja_slug: 'norte_shopping', fornecedor: 'NOGMIX - JBS', numero: '1240966', nota_digitada: '1240966', nota_valor: 6589.65, recebido: 6159.2, itens: 1, recebido_em: '2026-11-24' },
  { loja: 'NORTE SHOPPING', loja_slug: 'norte_shopping', fornecedor: 'NOGMIX - JBS', numero: '3686711', nota_digitada: '0003686711', nota_valor: 7402.46, recebido: 7402.46, itens: 1, recebido_em: '2026-11-24' },
  { loja: 'NORTE SHOPPING', loja_slug: 'norte_shopping', fornecedor: 'VITOR', numero: '25120', nota_digitada: '0025120', nota_valor: 508, recebido: 508, itens: 2, recebido_em: '2026-12-06' },
];

async function abrir(browser, arq, pronto) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-07T10:00:00');
  const rpc = [];
  await ctx.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (/rpc\/gn_nf_notas_faltando/.test(u)) {
      rpc.push(JSON.parse(r.request().postData() || '{}'));
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
        ...LINHAS,
        { loja: 'RANCHO', loja_slug: 'nova_iguacu', fornecedor: 'COCA COLA', numero: '1322927', nota_digitada: '001322927', nota_valor: 2188.52, recebido: 2188.52, itens: 3, recebido_em: '2026-12-01' },
        { loja: 'RANCHO', loja_slug: 'nova_iguacu', fornecedor: 'PAMA', numero: '6754', nota_digitada: '6754', nota_valor: 2431.15, recebido: 2431.15, itens: 4, recebido_em: '2026-12-02' },
        { loja: 'RANCHO', loja_slug: 'nova_iguacu', fornecedor: 'NOGMIX - JBS', numero: '3687953', nota_digitada: '3687953-1241005', nota_valor: 8637.6, recebido: 8637.6, itens: 5, recebido_em: '2026-11-25' },
        { loja: 'RANCHO', loja_slug: 'nova_iguacu', fornecedor: 'NOGMIX - JBS', numero: '1241005', nota_digitada: '3687953-1241005', nota_valor: 8637.6, recebido: 8637.6, itens: 5, recebido_em: '2026-11-25' },
        { loja: 'BANGU', loja_slug: 'bangu', fornecedor: 'IEV', numero: '35525', nota_digitada: '000.035.525', nota_valor: 855.36, recebido: 855.36, itens: 1, recebido_em: '2026-12-07' },
      ]) });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage();
  page.__erros = []; page.on('pageerror', e => page.__erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + arq);
    try { await page.waitForFunction(pronto, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app não carregou: ' + arq); }
  }
  return { ctx, page, rpc };
}

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];

  // ── Lojas › Entradas ───────────────────────────────────────────────────────────────
  let { ctx, page } = await abrir(browser, LOJAS, () => { try { return typeof render === 'function' && typeof goTab === 'function'; } catch (e) { return false; } });
  if (!(await page.evaluate(() => typeof _nfFaltandoHtml === 'function'))) {
    console.log('FALHOU: o aviso nota por nota não existe neste arquivo (contraprova esperada — é novo)');
    console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1);
  }
  const entradas = (cfg) => page.evaluate(async (cfg) => {
    loja = cfg.loja; usuarioAtual = { nome: 'Ana', cargo: 'gerente', loja }; abasPermitidas = null;
    Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
    Object.entries(cfg.entradas || {}).forEach(([k, arr]) => { entradasAll[loja + '|' + k] = arr; });
    _nfFaltando = { loja: null, ts: 0, rows: null, carregando: false };
    window.__rpc = [];
    sbRequest = async (rota, opt) => {
      if (/rpc\/gn_nf_notas_faltando/.test(rota)) {
        window.__rpc.push(JSON.parse(opt.body));
        if (cfg.falha) throw new Error('offline');
        return cfg.rows;
      }
      if (/rpc\//.test(rota)) return [];
      return [];
    };
    tab = 'entradas'; render();
    await new Promise(r => setTimeout(r, 300));
    const el = document.getElementById('nfFaltando');
    return { rpc: window.__rpc, existe: !!el, texto: el ? (el.querySelectorAll('.nf-sec[aria-expanded="false"]').forEach(b => b.click()), el.innerText).replace(/\s+/g, ' ') : '',
      numeros: el ? [...el.querySelectorAll('.nf-faltando-linha')].map(x => x.dataset.numero) : [] };
  }, cfg);

  const ns = await entradas({ loja: 'NORTE SHOPPING', rows: LINHAS });
  check('pede ao banco só a loja aberta, com o slug dela', ns.rpc.length === 1 && JSON.stringify(ns.rpc[0]) === JSON.stringify({ p_lojas: { 'NORTE SHOPPING': 'norte_shopping' }, p_incluir_valor: true }), ns.rpc);
  check('lista as 3 notas recebidas e não lançadas, a mais nova em cima', ns.existe && ns.numeros.join(',') === '25120,1240966,3686711', ns);
  // Desde 29/12/2026 a lista vem separada pelo prazo; antes de 21/12 toda nota é "antiga" (ver e2e_nf_faltando_prazo.js).
  check('recebidas antes de 21/12: parte das antigas, com a soma do valor da nota',
    /Antigas \(3\) R\$ 14\.500,11/.test(ns.texto), ns.texto);
  check('mostra o número como foi digitado quando difere ("0003686711")', /NF 3686711 \(digitada "0003686711"\)/.test(ns.texto), ns.texto);
  check('nota de ontem diz quando chegou', /NF 25120.*recebida 06\/12 \(ontem\)/.test(ns.texto), ns.texto);
  check('diz que as antigas não travam', /Não travam a loja/.test(ns.texto), ns.texto);

  const lancada = await entradas({ loja: 'NORTE SHOPPING', rows: LINHAS,
    entradas: { '2026-12-07': [{ id: 'x', insumo: 'PICANHA', qtd: 10, custoUnit: 60, nf: '1.240.966', dataNF: '2026-11-24', fornecedor: 'JBS S/A' }] } });
  check('nota já lançada neste aparelho (mesmo com pontos) sai da lista na hora', lancada.numeros.join(',') === '25120,3686711', lancada.numeros);

  const tudo = await entradas({ loja: 'NORTE SHOPPING', rows: LINHAS, entradas: { '2026-11-23': [
    { id: 'a', nf: '1240966' }, { id: 'b', nf: '3686711' }, { id: 'c', nf: '25120' }] } });
  check('tudo lançado → bloco não aparece', !tudo.existe, tudo);
  const vazio = await entradas({ loja: 'NORTE SHOPPING', rows: [] });
  check('banco sem nota faltando → bloco não aparece', !vazio.existe, vazio);
  const falha = await entradas({ loja: 'NORTE SHOPPING', rows: LINHAS, falha: true });
  check('sem rede → sem aviso e sem erro', !falha.existe && falha.rpc.length === 1, falha);
  const maglia = await entradas({ loja: 'MAGLIA', rows: LINHAS });
  check('Maglia não consulta nem mostra (não foi citada)', !maglia.existe && maglia.rpc.length === 0, maglia);

  const tok = await page.evaluate(() => ['2.956.666', '000,012,803', '3687953-1241005', '788958 / 788959', '000001', '12 34'].map(t => _nfNumTokens(t).join('+')));
  check('formatos reais: ponto/vírgula/espaço são do número, traço/barra separam notas, placeholder some',
    tok.join('|') === '2956666|12803|3687953+1241005|788958+788959||1234', tok);

  // ── Entrega: número que não é nota ──────────────────────────────────────────────────
  const entrega = await page.evaluate(async () => {
    loja = 'NORTE SHOPPING'; showToast = () => {};
    const tentar = async (num) => {
      abrirModalNotaEntrega('', 'HUMBERTO');
      document.getElementById('notaEntregaNumero').value = num;
      document.getElementById('notaEntregaValor').value = '264';
      _salvarNotaEntrega();
      // O número é conferido antes de gravar (nota já usada, gn-nota-foto.js).
      for (let i = 0; i < 40 && (document.getElementById('modalNotaEntrega') || {dataset:{}}).dataset.esperando; i++) await new Promise(r => setTimeout(r, 50));
      const modal = document.getElementById('modalNotaEntrega');
      const r = { aberto: !!modal, erro: modal ? document.getElementById('notaEntregaErro').textContent : '', salvo: _epNotaGet('HUMBERTO') };
      if (modal) modal.remove();
      return r;
    };
    delete (_epNotaPorForn[loja] || {}).HUMBERTO;
    const placeholder = await tentar('000001');
    const curto = await tentar('12');
    const certo = await tentar('0025120');
    return { placeholder, curto, certo };
  });
  check('"000001" é recusado e manda marcar "Chegou sem nota"', entrega.placeholder.aberto && !entrega.placeholder.salvo && /não é número de nota/.test(entrega.placeholder.erro) && /Chegou sem nota/.test(entrega.placeholder.erro), entrega.placeholder);
  check('"12" (menos de 3 dígitos) também é recusado', entrega.curto.aberto && !entrega.curto.salvo, entrega.curto);
  check('número de verdade ("0025120") passa e é gravado como digitado', !entrega.certo.aberto && entrega.certo.salvo && entrega.certo.salvo.numero === '0025120', entrega.certo);
  erros.push(...page.__erros); await ctx.close();

  // ── Painel › Atenção ───────────────────────────────────────────────────────────────
  let rpcHome;
  ({ ctx, page, rpc: rpcHome } = await abrir(browser, HOME, () => { try { return typeof _computeAlertas === 'function'; } catch (e) { return false; } }));
  const h = await page.evaluate(async () => {
    _dashNfFaltando = await _loadNfFaltando();
    _dashFat = {}; _dashFatPrev = {}; _dashNfSemana = null;
    const nf = _computeAlertas().filter(a => a.tipo === 'nf');
    const por = k => nf.filter(a => a.loja === k).map(a => ({ sev: a.sev, msg: a.msg, sub: a.sub }));
    return { ns: por('NORTE SHOPPING'), rancho: por('RANCHO'), bangu: por('BANGU'), maglia: por('MAGLIA') };
  });
  const mapa = (rpcHome[0] || {}).p_lojas || {};
  check('Painel pede todas as lojas que operam, com o slug, sem a Maglia',
    mapa.RANCHO === 'nova_iguacu' && mapa['NORTE SHOPPING'] === 'norte_shopping' && mapa.BANGU === 'bangu' && !('MAGLIA' in mapa), mapa);
  check('Norte Shopping: uma linha com as 2 notas atrasadas, o valor e as maiores primeiro',
    h.ns.length === 1 && h.ns[0].sev === 2 && /Norte Shopping com 2 notas recebidas e não lançadas · R\$ 14,0k/.test(h.ns[0].msg)
      && /^NOGMIX - JBS NF 3686711 · NOGMIX - JBS NF 1240966/.test(h.ns[0].sub) && /a mais antiga há 13 dias/.test(h.ns[0].sub) && /aba Entradas do app Lojas/.test(h.ns[0].sub), h.ns);
  check('Nova Iguaçu (RANCHO): 4 notas, e o campo com duas notas soma o valor UMA vez (2.188,52 + 2.431,15 + 8.637,60 = 13,3k)', h.rancho.length === 1 && /Nova Iguaçu com 4 notas recebidas e não lançadas · R\$ 13,3k/.test(h.rancho[0].msg), h.rancho);
  check('nota recebida hoje ainda está no prazo → Bangu sem alerta', h.bangu.length === 0, h.bangu);
  check('Maglia fora', h.maglia.length === 0, h.maglia);
  erros.push(...page.__erros); await ctx.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
