// "Chegou sem nota" em fornecedor que manda nota quase sempre (12/12/2026).
// Itaquera: Coca e Casa Nordestina sem número na semana 07/12; na rede a Coca veio com nota em
// 81 de 82 entregas em 60 dias. Só AVISO: mostra o histórico ao marcar, pede confirmação ao
// salvar e, confirmado, marca o recebimento pra Compras conferir. Fonte: rpc gn_entrega_forn_nota.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const LOJAS = process.env.ARQ_LOJAS || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const HIST = [
  { fornecedor: 'COCA COLA', entregas: 82, com_nota: 81 },
  { fornecedor: 'D. SHEILA', entregas: 60, com_nota: 42 },
  { fornecedor: 'NOVO FORN', entregas: 5, com_nota: 5 },
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + LOJAS);
    try { await page.waitForFunction(() => { try { return typeof abrirModalNotaEntrega === 'function' && typeof _epProcessarFila === 'function'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) throw new Error('o app Lojas não carregou'); }
  }

  // cfg: { forn, loja, motivo (índice), aceita, falhaRede }
  const rodar = (cfg) => page.evaluate(async ({ cfg, HIST }) => {
    loja = cfg.loja || 'ITAQUERA'; usuarioAtual = { nome: 'Jonas', cargo: 'estoquista' };
    provisoesEntrega = [{ id: 'p1', fornecedor: cfg.forn, catalogo_id: 'c1', qtd_prevista: 10, valor_previsto: 500, status: 'AGUARDANDO', gn_catalogo: { produto: 'Item', und: 'un' } }];
    _epNotaPorForn = {}; _epFilaPendente = {}; _epConfirmadosSessao = {};
    window.__grav = []; window.__conf = [];
    sbRequest = async (rota, opt) => {
      if (rota === 'rpc/gn_entrega_forn_nota') { if (cfg.falhaRede) throw new Error('offline'); return HIST; }
      window.__grav.push({ rota, corpo: opt && opt.body ? JSON.parse(opt.body) : null });
      return rota === 'rpc/gn_entrega_confirmar' ? 'ok' : [];
    };
    _epFilaSalvar = () => {}; render = () => {}; showToast = () => {}; _lancarCarneEntregaNoChecklist = () => {};
    confirm = (t) => { window.__conf.push(String(t)); return /últimos 60 dias/.test(t) ? !!cfg.aceita : true; };
    ['ep_qtd_p1', 'ep_val_p1'].forEach((id, i) => { let el = document.getElementById(id); if (!el) { el = document.createElement('input'); el.id = id; document.body.appendChild(el); } el.value = i ? '500' : '10'; });
    _epFornNota = null; _epFornNotaTs = 0;
    await _epCarregarFornNota();
    abrirModalNotaEntrega('p1');
    document.getElementById('notaEntregaSemNota').checked = true; _epNotaToggleSemNota();
    const box = document.getElementById('notaEntregaHabito');
    const aviso = box && box.offsetParent !== null ? box.innerText.replace(/\s+/g, ' ') : '';
    document.getElementById('notaEntregaMotivo').value = EP_SEM_NOTA_MOTIVOS[cfg.motivo || 0];
    _salvarNotaEntrega();
    await new Promise(r => setTimeout(r, 50));
    const aberto = !!document.getElementById('modalNotaEntrega');
    if (!aberto) await _epProcessarFila();
    const c = (window.__grav.find(g => g.rota === 'rpc/gn_entrega_confirmar') || {}).corpo;
    return { aviso, aberto, conf: window.__conf, obs: c ? c.p_obs : undefined, gravou: !!c };
  }, { cfg, HIST });

  const coca = await rodar({ forn: 'COCA COLA', aceita: true });
  check('Coca (81 de 82 com nota): ao marcar "sem nota" o histórico aparece no modal',
    /COCA COLA mandou nota em 81 de 82 entregas/.test(coca.aviso) && /digite o número/.test(coca.aviso), coca);
  check('ao salvar pede confirmação com o histórico', coca.conf.some(t => /81 de 82 entregas nos últimos 60 dias/.test(t)), coca.conf);
  check('confirmado: grava e marca o recebimento pra Compras',
    coca.gravou && coca.obs === 'SEM NOTA: Nota vem depois (fornecedor vai mandar) · FORNECEDOR COSTUMA MANDAR NOTA — SEM NOTA CONFIRMADO', coca);

  const volta = await rodar({ forn: 'COCA COLA', aceita: false });
  check('Cancelar: volta pro modal (pra digitar o número) e não grava nada', volta.aberto && !volta.gravou, volta);

  const sheila = await rodar({ forn: 'D. SHEILA' });
  check('D. Sheila (42 de 60, vem sem nota de verdade): sem aviso e sem marca',
    !sheila.aviso && !sheila.conf.some(t => /últimos 60 dias/.test(t)) && sheila.obs === 'SEM NOTA: Nota vem depois (fornecedor vai mandar)', sheila);

  const novo = await rodar({ forn: 'NOVO FORN' });
  check('fornecedor com poucas entregas (5): sem aviso', !novo.aviso && !novo.conf.some(t => /últimos 60 dias/.test(t)), novo);

  const transf = await rodar({ forn: 'COCA COLA', motivo: 1 });
  check('Transferência de outra loja: não tem nota do fornecedor, não pergunta nem marca',
    !transf.conf.some(t => /últimos 60 dias/.test(t)) && transf.obs === 'SEM NOTA: Transferência de outra loja', transf);

  const maglia = await rodar({ forn: 'COCA COLA', loja: 'MAGLIA' });
  check('Maglia fora (não citada)', !maglia.aviso && !maglia.conf.some(t => /últimos 60 dias/.test(t)), maglia);

  const rede = await rodar({ forn: 'COCA COLA', falhaRede: true });
  check('sem rede: sem aviso, grava como antes', !rede.aviso && rede.gravou && rede.obs === 'SEM NOTA: Nota vem depois (fornecedor vai mandar)', rede);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
