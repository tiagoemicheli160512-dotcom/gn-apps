// Bangu, 28/12/2026: um envio da contagem com número grande demais foi recusado 420 vezes em 34 minutos
// (a cada 8 s), sem ninguém saber. Cobra: número impossível não sai; recusa do banco não segura o resto
// nem se repete; envio que esperou na fila vai com o dia dele e nunca cobre um mais novo.
const fs = require('fs'), path = require('path');
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ || CAMINHOS.pub('gn-lojas.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 700)); };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  await page.goto('file://' + ARQ);
  await page.waitForFunction(() => { try { return typeof _pedSyncFilaProcessar === 'function' && Array.isArray(PRODUTOS_PEDIDO); } catch (e) { return false; } }, null, { timeout: 30000 });

  await page.evaluate(() => {
    usuarioAtual = { nome: 'Teste', cargo: 'gerente', loja: 'BANGU' }; loja = 'BANGU'; tab = 'pedido';
    window.T = { posts: [], alertas: [], toasts: [], modo: 'ok', jaTem: [] };
    const cat = {}; PRODUTOS_PEDIDO.forEach(p => { cat[p.item] = 'cat-' + p.item; });
    _catalogoPorItemId = cat; window._carregarCatalogo = async () => {};
    window._buscarOuCriarPedidoAtivo = async () => ({ id: 'ped' });
    window.render = () => {}; window.avancarSemana = () => {}; window.gerarExcelPedido = () => {}; window.sbPush = async () => {};
    window._registrarUrgenciaEnviada = async () => {}; window._registrarPedidoFinalizado = async () => {};
    window.alert = m => T.alertas.push(m); window.confirm = () => true; window.showToast = m => T.toasts.push(m);
    window.sbRequest = async (url, o) => {
      if ((o || {}).method === 'POST' && /^gn_(contagens_pedido|pedido_itens)/.test(url)) {
        const l = JSON.parse(o.body); T.posts.push({ t: url.split('?')[0], l });
        if (T.modo === 'rede') throw new Error('Failed to fetch');
        if (l.some(x => x.catalogo_id === T.ruim)) throw new Error('HTTP 400 — {"code":"22003","details":"x","hint":null,"message":"numeric field overflow"}');
        T.banco = T.banco || {}; l.forEach(x => { if (x.data_contagem) T.banco[x.catalogo_id + '|' + x.data_contagem] = x.atual; });
        return null;
      }
      if (/data_contagem=gte\.2026-12-28/.test(url)) return T.jaTem.map(c => ({ catalogo_id: c }));
      return [];
    };
    window.zera = () => { Object.assign(T, { posts: [], alertas: [], toasts: [], modo: 'ok', ruim: null, jaTem: [], banco: {} }); _pedSyncFila = {}; clearTimeout(_pedSyncRetryTimer); _pedSyncRetryTimer = null; pedidoAll[lojaKey()] = {}; estIniAll[lojaKey()] = {}; _confirmandoPedido = false; _envioSemana = {}; };
    window.lote = (n, cx) => PRODUTOS_PEDIDO.slice(0, n).map(prod => ({ prod, cx, und: 0, pedidoCx: 0, pedidoUnd: 0, fator: 1, contado: true }));
    window.I = PRODUTOS_PEDIDO.slice(0, 12).map(p => String(p.item));
  });

  const digita = await page.evaluate(async () => {
    zera(); setPedidoVal(I[0], 'cx', 5); setPedidoVal(I[1], 'cx', 123456789);
    const r = { aviso: T.toasts.slice() };
    _abrirPreviaConfirmar('urgencia'); r.previa = !!document.getElementById('_pedidoPreviaModal'); r.alerta = T.alertas[0] || ''; r.nome = PRODUTOS_PEDIDO[1].produto;
    await confirmarPedido('urgencia'); r.posts = T.posts.length; r.ficou = pedidoAll[lojaKey()][I[0]].cx; r.livre = !_confirmandoPedido;
    setPedidoVal(I[1], 'cx', 12); T.alertas = [];
    _abrirPreviaConfirmar('urgencia'); r.depois = !!document.getElementById('_pedidoPreviaModal'); document.getElementById('_pedidoPreviaModal')?.remove();
    await confirmarPedido('urgencia'); r.enviou = (T.posts[0] || { l: [] }).l.length; r.alertas2 = T.alertas.length;
    return r;
  });
  check('avisa na hora em que o número grande demais é digitado', /grande demais/.test(digita.aviso.join()), digita);
  check('a prévia não abre e o aviso diz qual é o item', !digita.previa && digita.alerta.includes(digita.nome) && digita.alerta.includes('123.456.789'), digita);
  check('nada é enviado, o resto digitado continua e o botão volta a funcionar', digita.posts === 0 && digita.ficou === 5 && digita.livre, digita);
  check('corrigido o número, envia normalmente e sem aviso', digita.depois && digita.enviou === 2 && digita.alertas2 === 0, digita);

  const limite = await page.evaluate(() => [
    _pedNumImpossivel({ cx: 6 }, 3000), _pedNumImpossivel({ cx: 225 }, 80), _pedNumImpossivel({ und: 12610 }, 1), _pedNumImpossivel({}, 1), _pedNumImpossivel(undefined, 1),
    _pedNumImpossivel({ cx: 1000 }, 3000), _pedNumImpossivel({ und: 7891234567890 }, 1), _pedNumImpossivel({ pedidoCx: 200000 }, 1)]);
  check('as maiores contagens já gravadas passam; código de barras e 3 milhões não', JSON.stringify(limite) === '[false,false,false,false,false,true,true,true]', limite);

  const recusa = await page.evaluate(async () => {
    zera(); T.ruim = 'cat-' + I[7];
    _pedSyncFila.BANGU = [{ em: wkKey(new Date()), itens: lote(12, 3) }];
    await _pedSyncFilaProcessar();
    return { salvos: Object.keys(T.banco).length, tent: T.posts.length, fila: _pedSyncFila.BANGU.length, timer: !!_pedSyncRetryTimer, alerta: T.alertas, nome: PRODUTOS_PEDIDO[7].produto };
  });
  check('banco recusou um item: os outros 11 são gravados', recusa.salvos === 11, recusa);
  check('a fila esvazia e não fica repetindo', recusa.fila === 0 && !recusa.timer && recusa.tent <= 10, recusa);
  check('a loja é avisada uma vez, com o nome do item', recusa.alerta.length === 1 && recusa.alerta[0].includes(recusa.nome), recusa);

  const rede = await page.evaluate(async () => {
    zera(); T.modo = 'rede'; _pedSyncFilaAdicionar(lote(3, 4)); await new Promise(r => setTimeout(r, 60));
    const r = { fila: _pedSyncFila.BANGU.length, timer: !!_pedSyncRetryTimer, alertas: T.alertas.length, guardado: (JSON.parse(localStorage.getItem(PED_SYNC_FILA_KEY)).BANGU || []).length };
    T.modo = 'ok'; await _pedSyncFilaProcessar(); r.salvos = Object.keys(T.banco).length; r.fim = _pedSyncFila.BANGU.length; return r;
  });
  check('sem internet continua esperando e tentando, sem aviso falso', rede.fila === 1 && rede.timer && !rede.alertas && rede.guardado === 1, rede);
  check('voltou a internet: grava tudo e a fila esvazia', rede.salvos === 3 && rede.fim === 0, rede);

  const dia = await page.evaluate(async () => {
    zera(); const ontem = wkKey(addDays(new Date(), -1));
    _pedSyncFila.BANGU = [{ em: ontem, itens: lote(2, 9) }]; await _pedSyncFilaProcessar();
    return { ontem, dias: [...new Set(Object.keys(T.banco).map(k => k.split('|')[1]))] };
  });
  check('contagem que esperou até o dia seguinte é gravada com o dia dela', dia.dias.length === 1 && dia.dias[0] === dia.ontem, dia);

  const novo = await page.evaluate(async () => {
    zera(); T.modo = 'rede'; _pedSyncFilaAdicionar(lote(3, 4)); await new Promise(r => setTimeout(r, 60));
    T.modo = 'ok'; setPedidoVal(I[0], 'cx', 7); setPedidoVal(I[1], 'cx', 8); await confirmarPedido('urgencia');
    await _pedSyncFilaProcessar(); const h = '|' + wkKey(new Date());
    return I.slice(0, 3).map(i => T.banco['cat-' + i + h]);
  });
  check('envio novo vence o que estava na fila; o item que só estava na fila também chega', JSON.stringify(novo) === '[7,8,4]', novo);

  const velho = await page.evaluate(async () => {
    zera(); T.jaTem = I.slice(0, 11).map(i => 'cat-' + i); const l = lote(12, 3); l[4].cx = 98765432;
    _pedSyncFila.BANGU = [l]; await _pedSyncFilaProcessar();
    const r = { gravou: Object.keys(T.banco), fila: _pedSyncFila.BANGU.length, alertas: T.alertas.length };
    zera(); _pedSyncFila.BANGU = [lote(4, 3)]; await _pedSyncFilaProcessar(); r.normal = Object.keys(T.banco).length; return r;
  });
  check('o envio preso da Bangu sai da fila sem cobrir a contagem que já está gravada', velho.gravou.length === 1 && velho.fila === 0 && !velho.alertas, velho);
  check('envio antigo sem número errado é gravado como sempre', velho.normal === 4, velho);

  // Quem confere o crachá grava ultimo_uso: função STABLE roda só leitura na API e dá erro 405.
  const dir = path.join(__dirname, '../../supabase/migrations'), vol = {}, corpo = {};
  fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort().forEach(f => {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    const re = /create or replace function\s+(?:public\.)?(\w+)\s*\(|alter function\s+(?:public\.)?(\w+)\s*\([^;]*?\)\s*(volatile|stable)/gi; let m;
    while ((m = re.exec(s))) {
      if (m[2]) { vol[m[2]] = m[3].toLowerCase(); continue; }
      const t = s.slice(m.index), q = t.match(/as\s+(\$\w*\$)/i); if (!q) continue;
      const cab = t.slice(0, q.index), ini = q.index + q[0].length, fim = t.indexOf(q[1], ini);
      vol[m[1]] = /\b(stable|immutable)\b/i.test(cab + t.slice(fim, t.indexOf(';', fim))) ? 'stable' : 'volatile'; corpo[m[1]] = t.slice(ini, fim);
    }
  });
  const usa = new Set(['_gn_sessao_usuario']); for (let n = -1; n !== usa.size;) { n = usa.size; Object.keys(corpo).forEach(k => { if ([...usa].some(u => new RegExp('\\b' + u + '\\s*\\(').test(corpo[k]))) usa.add(k); }); }
  const ruins = [...usa].filter(k => vol[k] === 'stable');
  check('nenhuma função que confere o crachá está marcada como só leitura (' + usa.size + ' conferidas)', usa.size > 20 && !ruins.length, ruins);

  check('nenhum erro de script', !erros.length, erros);
  await browser.close();
  console.log(`\n${ok} ok, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})();
