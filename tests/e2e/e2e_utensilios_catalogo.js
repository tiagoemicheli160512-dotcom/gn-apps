// "Consegue levantar todos os itens já criados. E criar uma lista só do que já tem,
//  unificando?" … "Pode fazer os utensílios e mergear" (05/12/2026)
//
// As 11 lojas tinham 382 linhas no controle de utensílios pra 124 peças de verdade — o mesmo
// prato com 11 nomes. Os nomes foram unificados no banco; este teste cobra a trava que
// impede de espalhar de novo (gn-utensilios-catalogo.js + _utensPecaDe no Check-list):
//   • a sugestão traz o catálogo da rede junto com o que a loja já tem;
//   • nome antigo ("xote", "copo refri") vira a peça do catálogo — e desconta da linha certa;
//   • peça que a loja já tem segue funcionando, mesmo fora do catálogo;
//   • peça fora da lista e que a loja não tem: a loja NÃO cria (Contar, Entrada, Registrar,
//     Lançar no controle); a supervisão cria;
//   • o catálogo não tem peça repetida nem apelido que aponte pra duas peças.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const fs = require('fs');
const vm = require('vm');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const CAT = CAMINHOS.pub('gn-utensilios-catalogo.js');
const SB_LIB = fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (extra !== undefined && !c ? '  → ' + String(extra).slice(0, 300) : '')); c ? ok++ : falhou++; };

async function abrir(browser, saldoInicial, cargo, largura) {
  const ctx = await browser.newContext({ viewport: { width: largura || 390, height: 900 } });
  const escritas = [], rpcs = [];
  let saldo = JSON.parse(JSON.stringify(saldoInicial || {}));
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => {
    const req = r.request(), url = req.url(), m = req.method();
    const aceita = String((req.headers() || {})['accept'] || '');
    if (/rpc\//.test(url)) {
      rpcs.push(url.split('rpc/')[1]);
      if (/verificar_login/.test(url)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ nome: 'Carla', loja: 'BANGU', cargo: 'gerente' }]) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    if (m !== 'GET') {
      let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch (e) {}
      escritas.push({ m, tabela: url.split('/rest/v1/')[1].split('?')[0], body });
      if (/gn_lojas/.test(url) && body && body.all_data && body.all_data.utensilios_saldo) saldo = body.all_data.utensilios_saldo;
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    if (/gn_lojas/.test(url)) {
      const linha = { all_data: { utensilios_saldo: saldo } };
      return r.fulfill({ status: 200, contentType: aceita.includes('pgrst.object') ? 'application/vnd.pgrst.object+json' : 'application/json',
        body: JSON.stringify(aceita.includes('pgrst.object') ? linha : [linha]) });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  page.on('dialog', d => d.accept('10'));   // "quantas a loja tem" da primeira vez de uma peça
  await page.addInitScript(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Taynara', cargo: 'subgerente', loja: 'BANGU', permissoes: { checklist: true }, ts: Date.now() }));
    localStorage.setItem('gn_nav_loja', JSON.stringify({ loja: 'BANGU', ts: Date.now() }));
  });
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => { try { return typeof renderUtensilios === 'function' && !!window.gnUtensCatalogo; } catch (e) { return false; } }, { timeout: 30000 });
  await page.evaluate(async (args) => {
    LOJA = 'Bangu';
    usuarioLogado = { nome: 'Taynara', cargo: args.cargo };
    state.utensiliosSaldo = args.saldo;
    switchTab('utensilios', document.getElementById('tab-btn-utensilios'));
    renderUtensilios();
  }, { cargo: cargo || 'subgerente', saldo: saldoInicial || {} });
  const gravouSaldo = () => escritas.some(e => e.tabela === 'gn_lojas');
  return { ctx, page, escritas, rpcs, erros, saldoAgora: () => saldo, gravouSaldo };
}

const SALDO = {
  'copo refrigerante': { nome: 'Copo refrigerante', qtd: 100, inicial: 100, contado: true },
  'prato salao': { nome: 'Prato salão', qtd: 300, inicial: 300, contado: true },
  'camisinha': { nome: 'Camisinha', qtd: 11, inicial: 11, contado: true }   // ficou fora do catálogo
};

(async () => {
  // ── 0. O catálogo em si ──────────────────────────────────────────────────────────────
  {
    const sb = { window: {} }; vm.runInNewContext(fs.readFileSync(CAT, 'utf8'), sb);
    const c = sb.window.gnUtensCatalogo;
    const ks = c.pecas.map(p => c.chave(p.n));
    check('catálogo carrega e tem as peças (116)', c.pecas.length === 116, c.pecas.length);
    check('nenhuma peça repetida no catálogo', new Set(ks).size === ks.length);
    const apelidos = c.pecas.flatMap(p => p.a || []);
    check('nenhum apelido aponta pra duas peças, nem é nome de outra peça',
      new Set(apelidos).size === apelidos.length && !apelidos.some(a => ks.includes(a)));
    check('apelido resolve: "XOTE" → Copo de shot; "copo refri" → Copo refrigerante; "Pratos de mesa" → Prato salão',
      c.resolver('XOTE').nome === 'Copo de shot' && c.resolver('copo refri').nome === 'Copo refrigerante' && c.resolver('Pratos de mesa').nome === 'Prato salão');
    check('nome fora da lista não resolve', c.resolver('Copo de vidro') === null);
    check('acento e maiúscula não importam ("PANELA PERGAMINHO MEDIA")', c.resolver('PANELA PERGAMINHO MEDIA').nome === 'Panela pergaminho média');
  }

  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });

  // ── 1. Sugestões: catálogo + o que a loja tem ──────────────────────────────────────────
  {
    const a = await abrir(browser, SALDO, 'subgerente');
    // Desde 12/12/2026 o Contar da LOJA só sugere peças que ainda não estão no controle (as
    // contadas não se recontam por ali). A lista completa, com as da loja, é a da quebra.
    const r = await a.page.evaluate(() => {
      abrirContagemUtensilio();
      const opts = [...document.querySelectorAll('#utens-nomes-contar option')].map(o => o.value);
      _utensContarCancelar(); addUtensilio();
      const todas = [...document.querySelectorAll('#utens-nomes option')].map(o => o.value);
      return { n: opts.length, temCat: opts.includes('Copo de shot') && opts.includes('Panela pergaminho grande'),
               contadasFora: !opts.includes('Camisinha') && !opts.includes('Copo refrigerante'),
               temLoja: todas.includes('Camisinha'), repetido: todas.filter(o => o === 'Copo refrigerante').length };
    });
    check('a lista do Contar traz o catálogo da rede', r.temCat, JSON.stringify(r));
    check('… sem as peças que a loja já contou', r.contadasFora, JSON.stringify(r));
    check('a lista da quebra traz a peça que só a loja tem (fora do catálogo)', r.temLoja, JSON.stringify(r));
    check('… sem repetir a peça que está nos dois', r.repetido === 1, JSON.stringify(r));
    check('sem erro de script', a.erros.length === 0, a.erros.join(' | '));
    await a.ctx.close();
  }

  // ── 2. Contar com nome antigo vira a peça do catálogo ─────────────────────────────────
  {
    const a = await abrir(browser, SALDO, 'subgerente');
    const r = await a.page.evaluate(async () => {
      abrirContagemUtensilio();
      _utensContarSet('nome', 'xote');
      _utensContarSet('qtd', '26');
      const dica = document.getElementById('utens-contar-cat').textContent;
      await _utensContarSalvar();
      await new Promise(res => setTimeout(res, 300));
      return { dica };
    });
    const s = a.saldoAgora();
    check('a tela avisa: "vai ser lançado como Copo de shot"', /Copo de shot/.test(r.dica), r.dica);
    check('grava em "copo de shot" com o nome do catálogo, e não em "xote"', s['copo de shot'] && s['copo de shot'].nome === 'Copo de shot' && s['copo de shot'].qtd === 26 && !s['xote'], JSON.stringify(Object.keys(s)));
    await a.ctx.close();
  }

  // ── 3. Loja não cria peça fora da lista; supervisão cria ──────────────────────────────
  {
    const a = await abrir(browser, SALDO, 'subgerente');
    const r = await a.page.evaluate(async () => {
      abrirContagemUtensilio();
      _utensContarSet('nome', 'Copo de vidro');
      _utensContarSet('qtd', '5');
      const dica = document.getElementById('utens-contar-cat').textContent;
      await _utensContarSalvar();
      await new Promise(res => setTimeout(res, 300));
      return { dica, aberto: !!_utensContar };
    });
    check('Contar: a dica diz que não está na lista', /não está na lista/.test(r.dica), r.dica);
    check('Contar: a loja não cria "Copo de vidro" — nada gravado e o formulário fica aberto', !a.gravouSaldo() && r.aberto, JSON.stringify(a.escritas.map(e => e.tabela)));

    const r2 = await a.page.evaluate(async () => {
      _utensContar = null;
      abrirEntradaUtensilio();
      [['nome', 'Copo de vidro'], ['qtd', '6'], ['assNome', 'Carla'], ['assSenha', 'x']].forEach(([k, v]) => _utensEntradaSet(k, v));
      const aviso = document.getElementById('utens-entrada-nova').style.display;
      await _utensEntradaSalvar();
      await new Promise(res => setTimeout(res, 300));
      return { aviso };
    });
    check('Entrada: bloqueia antes da assinatura (nem chama verificar_login) e não grava', !a.rpcs.includes('verificar_login') && !a.gravouSaldo(), JSON.stringify(a.rpcs));
    check('Entrada: não mostra o aviso de "peça nova" pra o que vai ser bloqueado', r2.aviso === 'none', r2.aviso);

    const r3 = await a.page.evaluate(async () => {
      _utensEntrada = null;
      const antes = state.manutencao.length;
      addUtensilio();
      _utensNovoSet('nome', 'Copo de vidro'); _utensNovoSet('qtd', '1'); _utensNovoSet('motivo', 'Caiu no salão');   // motivo: desde 12/12/2026
      await _utensNovoRegistrar();
      return { criou: state.manutencao.length - antes };
    });
    check('Registrar: a quebra de peça fora da lista não vira lançamento', r3.criou === 0, JSON.stringify(r3));

    const r4 = await a.page.evaluate(async () => {
      state.manutencao.unshift({ id: 'velho1', setor: 'Salão', tipo: MANUT_TIPO_UTENSILIO, situacao: 'Quebrou', qtd: '1', descricao: 'Copo de vidro', status: 'Pendente', confirmado_loja: false });
      await lancarUtensilioNoControle('velho1');
      const m = state.manutencao.find(x => x.id === 'velho1');
      return { aplicado: !!m.saldo_aplicado };
    });
    check('Lançar no controle: lançamento antigo com nome fora da lista não abre peça nova', !r4.aplicado && !a.gravouSaldo(), JSON.stringify(r4));
    await a.ctx.close();

    const b = await abrir(browser, SALDO, 'supervisor');
    await b.page.evaluate(async () => {
      abrirContagemUtensilio();
      _utensContarSet('nome', 'Copo de vidro'); _utensContarSet('qtd', '5');
      await _utensContarSalvar();
      await new Promise(res => setTimeout(res, 300));
    });
    check('Contar: a supervisão cria a peça fora da lista', b.saldoAgora()['copo de vidro'] && b.saldoAgora()['copo de vidro'].qtd === 5, JSON.stringify(Object.keys(b.saldoAgora())));
    await b.ctx.close();
  }

  // ── 4. Quebra com nome antigo desconta da linha certa; peça da loja fora do catálogo segue ─
  {
    const a = await abrir(browser, SALDO, 'subgerente');
    const r = await a.page.evaluate(async () => {
      addUtensilio();
      _utensNovoSet('nome', 'copo refri'); _utensNovoSet('qtd', '2'); _utensNovoSet('situacao', 'Quebrou'); _utensNovoSet('motivo', 'Cliente quebrou');
      await _utensNovoRegistrar();
      await new Promise(res => setTimeout(res, 300));
      const m1 = state.manutencao[0];
      addUtensilio();
      _utensNovoSet('nome', 'camisinha'); _utensNovoSet('qtd', '1'); _utensNovoSet('situacao', 'Quebrou'); _utensNovoSet('motivo', 'Sumiu');
      await _utensNovoRegistrar();
      await new Promise(res => setTimeout(res, 300));
      const m2 = state.manutencao[0];
      return { d1: m1.descricao, c1: m1.saldo_chave, d2: m2.descricao, c2: m2.saldo_chave };
    });
    const s = a.saldoAgora();
    check('"copo refri" é lançado como "Copo refrigerante" e desconta de lá (100 → 98)', r.d1 === 'Copo refrigerante' && r.c1 === 'copo refrigerante' && s['copo refrigerante'].qtd === 98 && !s['copo refri'], JSON.stringify(r));
    check('peça que a loja já tem, fora do catálogo ("Camisinha"), continua funcionando (11 → 10)', r.c2 === 'camisinha' && s['camisinha'].qtd === 10, JSON.stringify(r));
    await a.ctx.close();
  }

  // ── 5. Lançamento antigo com o nome velho desconta da peça renomeada ──────────────────
  {
    const a = await abrir(browser, SALDO, 'subgerente');
    const r = await a.page.evaluate(async () => {
      state.manutencao.unshift({ id: 'velho2', setor: 'Salão', tipo: MANUT_TIPO_UTENSILIO, situacao: 'Quebrou', qtd: '3', descricao: 'Pratos de mesa', status: 'Pendente', confirmado_loja: false });
      await lancarUtensilioNoControle('velho2');
      await new Promise(res => setTimeout(res, 300));
      const m = state.manutencao.find(x => x.id === 'velho2');
      return { d: m.descricao, c: m.saldo_chave, ap: !!m.saldo_aplicado };
    });
    const s = a.saldoAgora();
    check('"Pratos de mesa" (nome antigo de Bangu) desconta de "Prato salão" (300 → 297) e o cartão passa a dizer Prato salão',
      r.ap && r.d === 'Prato salão' && r.c === 'prato salao' && s['prato salao'].qtd === 297 && !s['pratos de mesa'], JSON.stringify(r));
    await a.ctx.close();
  }

  // ── 6. 390px: a dica não alarga a tela ─────────────────────────────────────────────────
  {
    const a = await abrir(browser, SALDO, 'subgerente', 390);
    const w = await a.page.evaluate(() => {
      abrirContagemUtensilio();
      _utensContarSet('nome', 'Uma peça com um nome bem comprido que não está na lista da rede');
      return document.documentElement.scrollWidth;
    });
    check('390px: sem rolagem lateral com a dica aberta', w <= 390, w);
    check('sem erro de script', a.erros.length === 0, a.erros.join(' | '));
    await a.ctx.close();
  }

  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
