// Nota de conferência / nota manual na Entrega (17/12/2026).
// Dono: "tem nota que é de conferência e não fiscal, e outras que vem manual. Só pra não travar".
// Esse documento nunca casa com as Entradas: digitado como número de nota, entraria na cobrança
// nota a nota e, a partir de 21/12, travaria a loja depois de 7 dias. Agora vai como "Chegou sem
// nota fiscal" com o motivo próprio: nota_numero vazio e o número do documento só na observação.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof abrirModalNotaEntrega === 'function' && typeof _epProcessarFila === 'function' && typeof EP_DOC_NAO_FISCAL !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }

  // cfg: { motivo (texto), doc }
  const rodar = (cfg) => page.evaluate(async (cfg) => {
    loja = 'ITAQUERA'; usuarioAtual = { nome: 'Jonas', cargo: 'estoquista' };
    provisoesEntrega = [{ id: 'p1', fornecedor: 'D. SHEILA', catalogo_id: 'c1', qtd_prevista: 10, valor_previsto: 500, status: 'AGUARDANDO', gn_catalogo: { produto: 'Item', und: 'un' } }];
    _epNotaPorForn = {}; _epFilaPendente = {}; _epConfirmadosSessao = {};
    window.__grav = []; window.__conf = [];
    sbRequest = async (rota, opt) => {
      if (rota === 'rpc/gn_entrega_forn_nota') return [];
      window.__grav.push({ rota, corpo: opt && opt.body ? JSON.parse(opt.body) : null });
      return rota === 'rpc/gn_entrega_confirmar' ? 'ok' : [];
    };
    _epFilaSalvar = () => {}; render = () => {}; showToast = () => {}; _lancarCarneEntregaNoChecklist = () => {};
    confirm = (t) => { window.__conf.push(String(t)); return true; };
    ['ep_qtd_p1', 'ep_val_p1'].forEach((id, i) => { let el = document.getElementById(id); if (!el) { el = document.createElement('input'); el.id = id; document.body.appendChild(el); } el.value = i ? '500' : '10'; });
    abrirModalNotaEntrega('p1');
    const modalTxt = document.getElementById('modalNotaEntrega').innerText.replace(/\s+/g, ' ');
    document.getElementById('notaEntregaSemNota').checked = true; _epNotaToggleSemNota();
    const sel = document.getElementById('notaEntregaMotivo');
    const opcoes = [...sel.options].map(o => o.value);
    sel.value = cfg.motivo; sel.dispatchEvent(new Event('change'));
    const box = document.getElementById('notaEntregaDocBox');
    const docVisivel = !!box && getComputedStyle(box).display !== 'none';
    if (cfg.doc !== undefined) document.getElementById('notaEntregaDoc').value = cfg.doc;
    _salvarNotaEntrega();
    await new Promise(r => setTimeout(r, 50));
    const aberto = !!document.getElementById('modalNotaEntrega');
    if (!aberto) await _epProcessarFila();
    const c = (window.__grav.find(g => g.rota === 'rpc/gn_entrega_confirmar') || {}).corpo;
    return { modalTxt, opcoes, docVisivel, aberto, conf: window.__conf, gravou: !!c,
      numero: c ? c.p_nota_numero : undefined, obs: c ? c.p_obs : undefined };
  }, cfg);

  const conf = await rodar({ motivo: 'Nota de conferência (não é nota fiscal)', doc: ' 4521 ' });
  check('o modal explica onde marcar nota de conferência ou manual', /nota de conferência ou nota manual/i.test(conf.modalTxt) && /Chegou sem nota fiscal/.test(conf.modalTxt), conf.modalTxt);
  check('os dois motivos novos estão na lista', conf.opcoes.includes('Nota de conferência (não é nota fiscal)') && conf.opcoes.includes('Nota manual (escrita à mão)'), conf.opcoes);
  check('nota de conferência: mostra o campo do número do documento', conf.docVisivel, conf);
  check('nota de conferência: grava sem número de nota fiscal (não entra na cobrança nota a nota)', conf.gravou && conf.numero === null, conf);
  check('nota de conferência: o número do documento fica só na observação', conf.obs === 'SEM NOTA: Nota de conferência (não é nota fiscal) · DOC: 4521', conf);
  check('a confirmação mostra o documento', conf.conf.some(t => /SEM NOTA — Nota de conferência \(não é nota fiscal\) \(doc 4521\)/.test(t)), conf.conf);

  const manual = await rodar({ motivo: 'Nota manual (escrita à mão)', doc: '' });
  check('nota manual sem número: grava sem número e sem DOC', manual.gravou && manual.numero === null && manual.obs === 'SEM NOTA: Nota manual (escrita à mão)', manual);

  const depois = await rodar({ motivo: 'Nota vem depois (fornecedor vai mandar)', doc: '999' });
  check('outro motivo: o campo do documento some e nada dele é gravado', !depois.docVisivel && depois.gravou && depois.obs === 'SEM NOTA: Nota vem depois (fornecedor vai mandar)', depois);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
