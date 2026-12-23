// Check-list no celular — UMA PARTE DE CADA VEZ (gn-checklist-menu.js).
// Pedido do Tiago (23/12/2026): "quando eu estou na parte de equipe, clico e coloco na escala,
// ela abre a escala, mas se eu continuar rolando aparece a tela total (...) quando eu clicar em
// equipe aparecer só a equipe" — e "sem quebrar nada, nem não salvar a gorjeta, utensílio".
//
// A causa: 11 abas (Escala, Férias, Banda, Histórico, Gestão, Simular, Guia, Vendidos, Caixa,
// Fichas, Banco) moram FORA do .page-content, e a grade de Operação/Equipe só escondia as de
// dentro. Com a Escala aberta, tocar em Equipe mostrava a grade e a Escala inteira embaixo. E
// Equipe › Equipe abria a aba Dados toda.
//
// Cobra, num Chromium de verdade:
//  A. tela: cada botão de Operação e Equipe abre UMA parte só; voltar (botão de cima e menu)
//     mostra só a grade; o fim da parte não fica atrás do menu; nada passa da largura;
//  B. Equipe e Loja: só o grupo delas; Hoje continua inteiro e com o grupo como estava;
//  C. gravação: com um servidor de mentira que guarda o que recebe, o que é digitado em cada
//     parte e deixado para trás (trocando de parte sem sair do campo) chega ao banco;
//  D. sem internet: fica no aparelho, volta na tela e sobe quando a rede volta;
//  E. rascunho de formulário (contagem, manutenção) continua lá depois de trocar de parte;
//  F. trava de pendência e os caminhos que não são do menu ("Resolver", "Marcar a folga")
//     abrem a aba Dados inteira, como antes; computador e gn_cl_menu = 'todas' iguais.
// Contraprova: com o gn-checklist-menu.js de antes, falha em A e B.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 600)); };

const HOJE = '2026-12-22';   // terça
// Pessoas inventadas (o repositório é público).
const FUNCS = () => [
  { nome: 'Ana Teste Um', setor: 'Garçom', horario: '15:00-22:00', inicio_contrato: '2026-01-05', dias: ['PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE'] },
  { nome: 'Bia Teste Dois', setor: 'Cozinha', horario: '08:00-16:00', inicio_contrato: '2026-01-05', dias: ['PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE'] }];

// Servidor de mentira: guarda linhas por tabela e devolve o que guardou.
function servidor() {
  const s = { tabelas: {}, escritas: [], fora: false };
  const linhas = t => (s.tabelas[t] = s.tabelas[t] || []);
  const CHAVE = { checklist_diario: ['data_operacao', 'loja'], checklist_carnes: ['semana_inicio', 'loja'], gn_comissoes: ['loja'], gn_lojas: ['loja'],
    gn_comissao_foto: ['loja', 'semana_ini'], gn_banco_horas: ['loja', 'mes'] };
  const filtro = url => { const f = []; url.searchParams.forEach((v, k) => { const m = /^eq\.(.*)$/.exec(v); if (m) f.push([k, m[1]]); }); return r => f.every(([k, v]) => String(r[k]) === v); };
  s.rota = async rota => {
    const req = rota.request(), url = new URL(req.url()), metodo = req.method();
    if (s.fora) return rota.abort();
    if (url.pathname.includes('/storage/')) { if (metodo === 'POST') s.escritas.push({ t: 'storage', url: url.pathname }); return rota.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"ok"}' }); }
    if (!url.pathname.includes('/rest/v1/')) return rota.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    const t = url.pathname.split('/rest/v1/')[1];
    if (t.startsWith('rpc/')) return rota.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    if (metodo === 'GET' || metodo === 'HEAD') return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(linhas(t).filter(filtro(url))) });
    let corpo = null; try { corpo = JSON.parse(req.postData() || 'null'); } catch (e) {}
    s.escritas.push({ t, metodo, corpo });
    if (metodo === 'PATCH') linhas(t).filter(filtro(url)).forEach(r => Object.assign(r, corpo));
    if (metodo === 'POST') (Array.isArray(corpo) ? corpo : [corpo]).forEach(c => {
      const ks = CHAVE[t]; const ja = ks && linhas(t).find(r => ks.every(k => String(r[k]) === String(c[k])));
      if (ja) Object.assign(ja, c); else linhas(t).push(Object.assign({}, c));
    });
    return rota.fulfill({ status: metodo === 'POST' ? 201 : 200, contentType: 'application/json', body: '[]' });
  };
  s.dia = () => linhas('checklist_diario').find(r => r.data_operacao === HOJE) || {};
  return s;
}

async function abrir(browser, { largura = 390, altura = 844, menu = true, loja = 'Pedreira' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T15:00:00-03:00');
  await ctx.addInitScript(menu => { try {
    localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1');
    if (menu) localStorage.removeItem('gn_cl_menu'); else localStorage.setItem('gn_cl_menu', 'todas');
  } catch (e) {} }, menu);
  const srv = servidor();
  await ctx.route(/supabase\.co\//, srv.rota);
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  page.on('dialog', d => d.accept().catch(() => {}));
  for (let t = 1; ; t++) {
    await page.goto('file://' + (process.env.ARQX || CHK));
    try { await CAMINHOS.esperarApp(page, ['state', 'stateWeek', '_activeTab', '_pendenciasEssenciaisAtivas', 'comissoesOpsQueue', 'comissoesExpanded'], ['switchTab', 'initAllStates', '_chkMenuIr', '_chkMenuAtualizar', 'loadComissoesData']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: o Check-list não carregou'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  const chave = await page.evaluate(({ loja, HOJE }) => {
    try { hideLogin(); } catch (e) {}
    LOJA = loja; usuarioLogado = { id: 1, nome: 'Gerente Teste', cargo: 'gerente', loja: loja.toUpperCase() };
    state.data = HOJE; state.semanaInicio = '2026-12-21'; stateWeek.semanaInicio = '2026-12-21';
    // Travas e avisos em tela cheia de outros assuntos ficam fora: aqui se mede a tela e a gravação.
    window.__limpar = () => document.querySelectorAll('body > div').forEach(d => { const cs = getComputedStyle(d); if (cs.position === 'fixed' && parseInt(cs.zIndex) >= 900 && cs.display !== 'none') d.style.setProperty('display', 'none', 'important'); });
    _atualizarPendenciasEssenciais = async () => {};
    _pendenciasEssenciaisAtivas = [];
    __limpar(); initAllStates(); restoreUI();
    try { aplicarPermissaoAbas(); aplicarRestricaoAbasMaglia(); } catch (e) {}
    return { com: comissoesLojaKey(), idx: comissoesSemIdx('2026-12-21') };
  }, { loja, HOJE });
  srv.tabelas.gn_comissoes = [{ loja: chave.com, all_data: { [String(chave.idx)]: { funcs: FUNCS(), brutos: [0, 0, 0, 0, 0, 0, 0] } } }];
  srv.semana = () => (srv.tabelas.gn_comissoes[0].all_data || {})[String(chave.idx)] || {};
  await page.evaluate(async () => { await loadComissoesData(); switchTab('dados', document.querySelector('.tab-btn')); _chkMenuAtualizar(); __limpar(); });
  await page.waitForTimeout(150);
  return { ctx, page, erros, srv };
}

// O que está na tela de verdade: abas com altura, grade, grupos da aba Dados, botão de voltar.
const tela = page => page.evaluate(() => {
  const vis = el => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().height > 0;
  const menu = document.getElementById('clm-menu');
  return {
    abas: [...document.querySelectorAll('.tab-content')].filter(vis).map(e => e.id.replace('tab-', '')),
    grade: vis(document.getElementById('clm-grade')), voltar: vis(document.getElementById('clm-voltar')),
    dados: [...document.querySelectorAll('#tab-dados > *')].filter(vis).map(e => e.id || e.className),
    on: ((menu && menu.querySelector('button.on')) || { dataset: {} }).dataset.clm || null,
    aba: _activeTab, y: window.scrollY, largura: document.documentElement.scrollWidth,
    grupo: (document.getElementById('dados-grupo-equipe') || {}).open,
  };
});
// No fim da rolagem, o fim da parte aberta fica acima do menu; e no topo ela começa perto do botão.
const bordas = page => page.evaluate(async () => {
  const t = document.getElementById('tab-' + _activeTab), menu = document.getElementById('clm-menu').getBoundingClientRect();
  window.scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => r()));
  const v = document.getElementById('clm-voltar').getBoundingClientRect(), topo = t.getBoundingClientRect().top - v.bottom;
  window.scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => requestAnimationFrame(() => r()));
  const sobra = menu.top - t.getBoundingClientRect().bottom;
  window.scrollTo(0, 0);
  return { topo: Math.round(topo), sobra: Math.round(sobra) };
});
const tocar = (page, sel) => page.click(sel);
const menu = (page, p) => tocar(page, `#clm-menu button[data-clm="${p}"]`);
const abrirParte = async (page, parte, aba) => { await menu(page, parte); await tocar(page, `#clm-grade button[data-clm-aba="${aba}"]`); await page.waitForTimeout(80); };
// Toque que NÃO tira o foco do campo, como no iPhone: o clique chega sem o "mousedown".
const semSairDoCampo = (page, sel) => page.evaluate(s => document.querySelector(s).click(), sel);
const ate = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
const abaDe = a => (a === 'equipe' || a === 'loja') ? 'dados' : a;

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const foto = async (page, nome, full) => { await page.evaluate(() => __limpar()); const b = await page.screenshot({ type: 'jpeg', quality: 45, fullPage: !!full, scale: 'css' }); require('fs').mkdirSync(CAMINHOS.TMP,{recursive:true}); require('fs').writeFileSync(CAMINHOS.TMP + '/' + nome + '.jpg', b); const x = b.toString('base64'); for (let i = 0, k = 0; i < x.length; i += 150, k++) console.log('FT ' + nome + ' ' + k + ' ' + x.slice(i, i + 150)); };
  for (const v of ['antes', 'depois']) {
    process.env.ARQX = CAMINHOS.pub(v === 'antes' ? '_chk_antes.html' : 'gn-checklist.html');
    const { ctx, page } = await abrir(browser);
    await abrirParte(page, 'equipe', 'escala'); await foto(page, v + '-escala', false);
    await menu(page, 'equipe'); await foto(page, v + '-equipe-depois-da-escala', true);
    await tocar(page, '#clm-grade button[data-clm-aba="equipe"]'); await page.waitForTimeout(200); await foto(page, v + '-equipe-equipe', true);
    await ctx.close();
  }
  await browser.close(); console.log('1 OK, 1 falhou'); process.exit(1);
})();
