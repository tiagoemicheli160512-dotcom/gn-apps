// Manutenção no COMPUTADOR — central com avisos (layout 2027, gn-central.js + gn-manutencao-central.js).
// Pedido do Tiago (01/01/2027, "pode fazer os que faltam também"): o mesmo layout dos outros apps.
// Cobra:
//  - o conteúdo das 13 telas é o do layout antigo, letra por letra, e mudar status (conserto, louça com reposição, oficial),
//    registrar, lançar gasto e excluir gravam IGUAL nos dois; o texto do WhatsApp e os dados do PDF também;
//  - os números do alto batem com a lista (o "passou do prazo" é o mesmo selo do cartão); os tipos são o setFiltro de sempre;
//  - direita: urgente primeiro, leva até o chamado certo; louça, falta confirmar, lojas; recarga de 2 min não perde o status
//    escolhido e não salvo nem a rolagem;
//  - gerente só vê a loja dele, sem Registrar; login, Sair, Antigo e volta, < 1100 px e celular como antes, foto por cima, erro;
//  - nada ilegível, vazando ou em cima do outro em 1100, 1366 e 1920 px, no claro, no escuro e nos metais.
// Contraprova: com o arquivo do origin/main (ARQ_MANUT) falha na espera da central. Dados inventados.
const CAMINHOS = require('../_env');
const { CONTRASTE, MAL } = require('../_central');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1200)); };
const HOJE = '2027-01-01T10:00:00-03:00', dia = n => new Date(Date.parse(HOJE) - n * 864e5).toISOString(), d10 = n => dia(n).slice(0, 10);
const it = (id, tipo, descricao, setor, ha, e) => Object.assign({ id, tipo, descricao, setor, status: 'Pendente', prioridade: 'Normal', criado_em: dia(ha), situacao: '', qtd: '', fotoBase64: '' }, e || {});
const LISTA = {
  Pedreira: [it(1, 'Exaustor', 'Exaustor da cozinha parado, fumaça no salão', 'Cozinha', 8, { prioridade: 'Urgente' }), it(2, 'Informática', 'Computador do caixa não liga', 'Caixa', 1, { contato: '(21) 90000-0000' }),
    it(3, 'Utensílio / Louça', 'Copo de suco', 'Salão', 4, { situacao: 'Quebrou', qtd: '12', motivo: 'Caiu' }), it(4, 'Estrutura', 'Porta do banheiro não fecha <b>', 'Banheiro', 20), it(5, 'Ar Condicionado', 'Ar pingando na mesa 12', 'Salão', 0, { status: 'Em andamento', fotoBase64: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' })],
  Bangu: [it(1, 'Fogão/Fritadeira', 'Fritadeira 2 não esquenta direito, demora para dourar o pastel e o queijo coalho da entrada', 'Cozinha', 6), it(12, 'Utensílio / Louça', 'Prato raso', 'Salão', 2, { situacao: 'Faltando', qtd: '30' })],
  Caxias: [it(21, 'Elevador', 'Elevador de carga fazendo barulho', 'Estoque', 3, { prioridade: 'Urgente' }), it(22, 'Outro', 'Fechadura do armário quebrada', 'Vestiário', 7)],
};
const RES = [{ loja: 'Bangu', tipo: 'Estrutura', setor: 'Salão', descricao: 'Azulejo solto', prioridade: 'Normal', ini: d10(12), res: d10(3), n: 1 }, { loja: 'Pedreira', tipo: 'Informática', setor: 'Caixa', descricao: 'Mouse quebrado', prioridade: 'Normal', ini: d10(9), res: d10(5), n: 2 }];
const OFICIAL = [{ id: 'of_1', tipo: 'Estrutura', setor: 'Fachada', descricao: 'Letreiro da fachada apagado', status: 'Resolvido', prioridade: 'Normal', created_at: dia(6), resolved_at: dia(1), criado_por: 'Oficial', confirmado_loja: false }, { id: 'of_2', tipo: 'Informática', setor: 'Caixa', descricao: 'Trocar o cabo da impressora', status: 'Pendente', prioridade: 'Urgente', created_at: dia(2), criado_por: 'Oficial', confirmado_loja: false }];
const VIS = [{ id: 1, loja: 'Pedreira', data: '2027-01-01', hora_chegada: '09:10', hora_saida: null, oficial: 'Oficial Exemplo', obs: 'Revisão do ar', endereco: 'Rua de Exemplo, 100' }, { id: 2, loja: 'Bangu', data: d10(2), hora_chegada: '14:00', hora_saida: '16:20', oficial: 'Oficial Exemplo', obs: 'Troca da resistência', endereco: 'Rua de Exemplo, 200', lat: -22.8, lon: -43.4, saida_lat: -22.9, saida_lon: -43.5, saida_endereco: 'Rua de Exemplo, 300' }];
const GAS = [{ id: 1, loja: 'Bangu', data: d10(2), categoria: 'Peça de reposição', descricao: 'Resistência da fritadeira', valor: 189.9, obs: 'Loja do bairro' }, { id: 2, loja: 'Pedreira', data: d10(8), categoria: 'Outro', descricao: 'Fechadura', valor: 62.5 }];
const AUD = [['ALTERAR_STATUS', { loja: 'Bangu', setor: 'Cozinha', status: 'Resolvido' }], ['REPOR_UTENSILIO', { loja: 'Caxias', peca: 'Copo', qtd: 12, saldo: 80 }], ['EXCLUIR_GASTO', { loja: 'Pedreira', descricao: 'Em dobro', valor: 62.5 }]].map((a, i) => ({ id: i, acao: a[0], detalhes: a[1], usuario: 'Oficial Exemplo', criado_em: dia(i) }));
const TELAS = ['Estrutura', 'Ar Condicionado', 'Fogão/Fritadeira', 'Elevador', 'Exaustor', 'Informática', 'Utensílio / Louça', 'Outro', 'Visitas', 'Gastos', 'Relatórios', 'Auditoria', 'Registrar', 'Guia'];

let browser;
async function abrir(o) {
  o = Object.assign({ w: 1366, h: 720, central: true, sessao: true }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', isMobile: o.w < 768, hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, HOJE);
  const gravou = [], erros = [], perguntas = [], x = { resp: {}, lista: JSON.parse(JSON.stringify(o.lista || LISTA)), of: JSON.parse(JSON.stringify(OFICIAL)) };
  await ctx.route(/^https:\/\/(?!ncx)/, r => r.abort());
  await ctx.route('**/rest/v1/**', r => { const q = r.request(), t = decodeURIComponent(q.url().split('/rest/v1/')[1]), m = q.method(), j = (d, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(d) });
    const so = l => o.loja ? l.filter(v => v.loja === o.loja) : l;
    if (/^rpc\/gn_manut_chamados/.test(t)) return j({ rows: so(Object.keys(x.lista).map(l => ({ loja: l, data_operacao: d10(0), manutencao: x.lista[l] }))), inicios: [], resolvidos: so(RES) });
    if (/^rpc\/gn_manut_gastos_listar/.test(t)) return j(so(GAS));
    if (m !== 'GET') { gravou.push(m + ' ' + t + ' ' + (q.postData() || '')); if (m === 'PATCH' && /^checklist_diario/.test(t)) { x.lista[/loja=eq\.([^&]+)/.exec(t)[1]] = q.postDataJSON().manutencao; } if (m === 'PATCH' && /^gn_lojas/.test(t) && q.postDataJSON().all_data.manut_oficial_items) x.of = q.postDataJSON().all_data.manut_oficial_items; return j(/^rpc/.test(t) ? { ok: true } : [{ rev: 2, id: 99, ...(m === 'POST' ? q.postDataJSON() : {}) }]); }
    if (/^gn_usuarios_publico/.test(t)) return j([{ nome: 'Teste', cargo: o.loja ? 'gerente' : 'mestre', loja: o.loja || 'GERAL', permissoes: { manutencao: true, master: !o.loja } }]);
    if (/^checklist_diario\?data_operacao=eq/.test(t)) return j([{ manutencao: x.lista[/loja=eq\.([^&]+)/.exec(t)[1]], rev: 1 }]);
    if (/^gn_lojas\?select=loja/.test(t)) return j(o.loja ? [] : [{ loja: 'NORTE', manut_oficial_items: x.of }]);
    if (/^gn_lojas\?loja=eq/.test(t)) return j([{ all_data: { manut_oficial_items: x.of, utensilios_saldo: { 'copo de suco': { nome: 'Copo de suco', qtd: 40 } } }, rev: 1 }]);
    if (/^gn_manut_visitas/.test(t)) return j(so(VIS)); if (/^gn_manut_auditoria/.test(t)) return j(AUD);
    return j([]); });
  await ctx.addInitScript(o => { try {
    if (o.sessao) localStorage.setItem('gn_manut_v1', JSON.stringify({ id: 7, nome: 'Teste', cargo: o.loja ? 'gerente' : 'mestre', loja: o.loja || 'GERAL', permissoes: { manutencao: true, master: !o.loja }, ts: Date.now() }));
    localStorage.setItem('gn_aviso_guia_v1', '1');
    // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
    if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); if (o.central) localStorage.removeItem('gn_mn_pc'); if (o.celular) localStorage.removeItem('gn_mn_menu'); }
    if (o.tema) { localStorage.setItem('gn_tema', o.tema.replace('metal-', '')); if (/metal/.test(o.tema)) localStorage.setItem('gn_acabamento', 'metal'); }
  } catch (e) {}
    Math.random = () => .42;
    Object.defineProperty(window, 'gnCrachaDe', { get: () => () => 'cracha-de-teste', set() {}, configurable: true });
    window.__abriu = []; window.open = u => { window.__abriu.push(String(u)); return {}; };
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-cracha-aviso,#gn-cracha-senha{display:none!important}'; document.head.appendChild(s); });
  }, { ...o, lista: null });
  const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => { perguntas.push(d.message()); return d.accept(d.type() === 'prompt' ? '12' : undefined); });
  for (let t = 1; ; t++) {
    await page.goto('file://' + ARQ);
    try { await page.waitForFunction(o => !!window._mnCentral && (!o.sessao || /\d+ pendentes?/.test(document.getElementById('hdr-sub').textContent)), { sessao: o.sessao }, { timeout: 15000 }); break; }
    catch (e) { if (t >= 2) { console.log('FALHOU: a Manutenção não carregou (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.waitForTimeout(350);
  return Object.assign(x, { ctx, page, gravou, erros, perguntas });
}
const calma = (page, ms) => page.waitForTimeout(ms || 130);
const toca = async (page, sel) => { await page.click(sel, { timeout: 5000 }); await calma(page); };
const filtro = async (page, f) => { await page.evaluate(f => setFiltro(f), f); await calma(page, 160); };
const ler = page => page.evaluate(() => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, l = q => [...document.querySelectorAll(q)], $ = i => document.getElementById(i), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
  return { on: document.body.classList.contains('cen-on'), menu: vis($('sidebar-nav')), pe: vis($('botNav')), cel: vis($('mnm-menu')), col: vis($('cen-col')), lado: vis($('cen-lado')), f: S.filtro, loja: S.lojaFiltro, tit: t($('mnc-tit')),
    partes: l('#cen-col button').map(b => b.dataset.cenIr).join(), ativa: (document.querySelector('#cen-col button.on') || { dataset: {} }).dataset.cenIr, selo: t(document.querySelector('#cen-col i')),
    nums: l('.mnc-nums b').map(t).join(), tipos: l('.mnc-tipos button').map(t).join('|'), cartoes: l('#lista .icard').length, lojas: l('#lista .loja-group-nome').map(t).join(),
    itens: l('#cen-lado [data-mnc-item]').map(b => t(b).replace(/ ›$/, '')), ladoTxt: t($('cen-lado')), porLoja: l('#cen-lado [data-mnc-loja]').map(t).join('|'), chipsLoja: vis($('loja-row-wrap')),
    tema: document.documentElement.getAttribute('data-tema') || 'claro', salvo: localStorage.getItem('gn_tema'), rol: document.documentElement.scrollWidth - innerWidth };
});
const PECAS = '.hdr > *,.filtros-wrap .chip,#busca-row,.mnc-nums > *,.mnc-tipos button,#lista .loja-group-hdr > *,#lista .icard > *,.visita-card > *,.gasto-card-head > *,.relat-card,.relat-summary-cell > *,.wpp-btn,.gasto-field,.relat-tipo-row > *,.visitas-stats > *,.glr-row > *';

(async () => {
  browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const partes = [
    async () => {   // ── a tela inicial
      const n = await abrir(), p = n.page, a = await ler(p);
      check('mestre: coluna com as partes, lateral e sem o menu antigo', a.on && a.col && a.lado && !a.menu && !a.pe && a.partes === 'home,Chamados,Visitas,Gastos,Relatórios,Registrar,buscar,Auditoria,Guia,tema,antigo,sair', a);
      check('abre em Chamados com todos os tipos', a.f === 'Todos' && a.ativa === 'Chamados' && a.tit === 'Chamados', a);
      const c = await p.evaluate(() => { S.itens.forEach(m => S.lojasPendAbertas.add(m._loja)); renderLista(); const g = [...document.querySelectorAll('#lista .icard')]; const r = { n: g.length, u: g.filter(x => /🔴 Urgente/.test(x.textContent)).length, pz: g.filter(x => /CRÍTICO|prazo excedido/.test(x.textContent)).length, an: g.filter(x => x.classList.contains('andamento')).length, app: _pendentes().length }; S.lojasPendAbertas.clear(); renderLista(); return r; });
      check('abertos, urgentes, prazo e andamento batem com os selos dos cartões', a.nums === [c.n, c.u, c.pz, c.an].join() && c.n === c.app && c.n === 10 && c.u === 3 && c.pz >= 4, { n: a.nums, c });
      check('selo do Chamados = urgentes', a.selo === '3', a.selo);
      check('tipos com a quantidade aberta de cada um', a.tipos === '🛠️ Todos 10|🏗️ Estrutura 1|❄️ Ar 1|🔥 Fogão 1|🛗 Elevador 1|💨 Exaustor 1|💻 Informática 2|🍽️ Louça 2|🔧 Outro 1', a.tipos);
      check('direita: urgentes primeiro, do mais velho; depois o que passou do prazo crítico', a.itens.length === 5 && /^Exaustor.*Pedreira · urgente, há 8 dias/.test(a.itens[0]) && /^Elevador.*Caxias · urgente, há 3 dias/.test(a.itens[1]) && /^Trocar o cabo/.test(a.itens[2]) && /^Porta do banheiro não fecha <b>.*há 20 dias/.test(a.itens[3]) && /^Fritadeira 2/.test(a.itens[4]), a.itens);
      check('direita: louça, falta confirmar e lojas', /2 louças na lista/.test(a.ladoTxt) && /falta a loja confirmar \(1\) Letreiro/.test(a.ladoTxt) && a.porLoja === 'Pedreira 5|Bangu 2|Caxias 2|Norte Shopping 1', a);
      check('escuro na central, sem gravar escolha de cor', a.tema === 'escuro' && a.salvo === null, a);
      check('abrir a tela não grava nada', !n.gravou.length, n.gravou); check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── toques: tipos, direita, lojas, busca
      const n = await abrir(), p = n.page;
      await toca(p, '[data-mnc-tipo="Informática"]'); let a = await ler(p);
      check('tipo Informática: a lista de sempre, só desse tipo', a.f === 'Informática' && a.ativa === 'Chamados' && a.lojas === 'Norte Shopping,Pedreira', a);
      await toca(p, '#cen-lado [data-mnc-item="0"]'); await calma(p, 250);
      a = await p.evaluate(() => { const c = document.querySelector('.icard.mnc-aqui'), r = c && c.getBoundingClientRect(); return { f: S.filtro, t: c && c.textContent, g: c && c.closest('.loja-group').dataset.k, vis: r && r.top > 60 && r.bottom < innerHeight }; });
      check('toque no aviso leva ao chamado, com a loja aberta e à vista', a.f === 'Todos' && /Exaustor da cozinha/.test(a.t) && a.g === 'Pedreira' && a.vis, a);
      await p.evaluate(() => { S.lojasPendAbertas.add('Bangu'); renderLista(); });
      const mesmo = await p.evaluate(() => [...document.querySelectorAll('#sel-1')].map(s => s.closest('.loja-group').dataset.k).sort().join());
      check('mesmo número de chamado em duas lojas: não troca a loja', mesmo === 'Bangu,Pedreira' && a.g === 'Pedreira', mesmo);
      await toca(p, '#cen-lado [data-mnc-ir]'); a = await ler(p); check('Louça para repor abre o tipo Louça', a.f === 'Utensílio / Louça' && a.lojas.split(',').length === 2, a);
      await toca(p, '#cen-lado [data-mnc-loja="Caxias"]'); a = await ler(p); check('toque na loja filtra a loja', a.loja === 'Caxias' && a.nums.split(',')[0] === '2', a);
      await toca(p, '#cen-lado [data-mnc-loja="Todas"]'); await toca(p, '[data-mnc-tipo="Todos"]'); a = await ler(p); check('Ver todas as lojas volta', a.loja === 'Todas' && a.nums.split(',')[0] === '10', a);
      await p.fill('#busca-input', 'caixa'); await calma(p); a = await p.evaluate(() => [...document.querySelectorAll('#lista .loja-group-nome')].map(e => e.textContent).sort().join()); check('a pesquisa de sempre filtra a lista', a === 'Norte Shopping,Pedreira', a);
      await p.fill('#busca-input', ''); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('/'); await p.keyboard.type('bangu'); await p.keyboard.press('Enter'); await calma(p); a = await ler(p);
      check('Buscar (/) acha a loja', a.loja === 'Bangu', a);
      await p.keyboard.press('Control+k'); await p.keyboard.type('elev'); await p.keyboard.press('Enter'); await calma(p); a = await ler(p); check('Buscar (Ctrl+K) acha o tipo', a.f === 'Elevador', a.f);
      await p.evaluate(() => setLojaFiltro('Todas')); await p.evaluate(() => setFiltro('Todos')); await p.evaluate(() => { S.lojasPendAbertas.add('Pedreira'); renderLista(); });
      await toca(p, '#lista .foto-thumb'); await p.keyboard.press('/'); a = await p.evaluate(() => ({ foto: fotoModal.style.display, b: !!document.querySelector('#cen-busca.open') })); check('com a foto por cima, a busca não abre atrás', a.foto === 'flex' && !a.b, a);
      check('nada disso grava', !n.gravou.length, n.gravou); check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── o conteúdo das telas é o do layout antigo
      const nova = await abrir(), velha = await abrir({ central: false }), dif = [];
      for (const t of TELAS) { const r = []; for (const q of [velha, nova]) { await filtro(q.page, t); await q.page.evaluate(() => { S.mostrarResolvidos = true; Object.values(S.itens).forEach(m => S.lojasPendAbertas.add(m._loja)); renderLista(); }); await calma(q.page, 60); r.push(await q.page.evaluate(() => document.getElementById('lista').innerHTML.replace(/<input type="file"[^>]*>/g, ''))); } if (r[0] !== r[1] || r[0].length < 300) dif.push([t, r[0].length, r[1].length]); }
      check('as 14 telas têm o mesmo conteúdo do layout antigo, letra por letra', !dif.length, dif);
      const rel = []; for (const q of [velha, nova]) rel.push(await q.page.evaluate(() => { let pdf; window.gnRelatorioPDF = o => { pdf = JSON.stringify(o); }; gerarRelatorioWpp(); gerarPDFManutencao(); const f = document.querySelector('[id*="wpp" i]'); return JSON.stringify([window.__abriu, pdf, f && f.textContent]); }));
      check('WhatsApp e PDF iguais', rel[0] === rel[1] && rel[0].length > 400, rel.map(r => r.slice(0, 300)));
      const ant = await ler(velha.page); check("'antigo': menu de sempre e nada da central", !ant.on && ant.menu && !ant.col && !ant.lado && ant.tit === '', ant);
      check('sem erro', !nova.erros.length && !velha.erros.length, nova.erros.concat(velha.erros)); await nova.ctx.close(); await velha.ctx.close();
    },
    async () => {   // ── gravação igual
      const roda = async central => { const n = await abrir({ central }), p = n.page; const abre = async (f, l) => { await filtro(p, f); await p.evaluate(l => { if (!S.lojasPendAbertas.has(l)) toggleLojaPend(l); }, l); await calma(p, 60); };
        const salva = async (sel, st) => { await p.locator(sel + ' select').selectOption(st); await p.locator(sel + ' .btn-save').first().click(); await calma(p, 300); };
        await abre(central ? 'Todos' : 'Exaustor', 'Pedreira'); await salva('[data-k="Pedreira"] .icard:has-text("Exaustor da cozinha")', 'Em andamento');
        await abre(central ? 'Todos' : 'Utensílio / Louça', 'Pedreira'); await salva('[data-k="Pedreira"] .icard:has-text("Copo de suco")', 'Resolvido');
        await abre(central ? 'Todos' : 'Informática', 'Norte Shopping'); await salva('[data-k="Norte Shopping"] .icard:has-text("Trocar o cabo")', 'Resolvido');
        await filtro(p, 'Registrar'); await p.click('.gasto-add-btn'); await p.selectOption('#of-loja', 'Bangu'); await p.selectOption('#of-tipo', 'Elevador'); await p.fill('#of-setor', 'Estoque'); await p.fill('#of-desc', 'Porta do elevador não fecha'); await p.click('#of-save-btn'); await calma(p, 300);
        await filtro(p, 'Gastos'); await p.click('.gasto-add-btn'); await p.selectOption('#gasto-loja', 'Bangu'); await p.fill('#gasto-valor', '120.5'); await p.fill('#gasto-desc', 'Correia'); await p.click('#gasto-save-btn'); await calma(p, 300); await p.locator('.gasto-card [title="Excluir"]').first().click(); await calma(p, 300);
        await filtro(p, 'Visitas'); await p.fill('#visita-obs-ativa', 'Trocado o filtro'); await p.click('text=💾 Salvar'); await calma(p, 200); await p.locator('.visita-quick .visita-btn-said').click(); await calma(p, 400);
        const a = await ler(p); await n.ctx.close(); return { g: n.gravou.filter(x => !/log_erro|gn_erros/.test(x)), q: n.perguntas, e: n.erros, a }; };
      const [v, c] = [await roda(false), await roda(true)];
      check('status, reposição de louça, oficial, registrar, gasto e visita gravam as mesmas coisas, na mesma ordem', JSON.stringify(v.g) === JSON.stringify(c.g) && v.g.length >= 11, { v: v.g.map(x => x.slice(0, 90)), c: c.g.map(x => x.slice(0, 90)) });
      check('as perguntas de confirmação são as mesmas', JSON.stringify(v.q) === JSON.stringify(c.q) && /Quantas foram entregues/.test(c.q[0] || ''), [v.q, c.q]);
      check('depois de resolver, os números de cima descem', c.a.f === 'Visitas' && c.a.selo === '2', c.a); check('sem erro', !v.e.length && !c.e.length, v.e.concat(c.e));
    },
    async () => {   // ── recarga de 2 minutos
      const n = await abrir({ h: 620 }), p = n.page; await p.evaluate(() => toggleLojaPend('Pedreira'));
      await p.selectOption('#sel-2', 'Em andamento'); const r0 = await p.evaluate(() => { document.activeElement.blur(); const l = document.getElementById('cen-lado'); l.scrollTop = 120; window.__b = l.querySelector('button'); return l.scrollTop; });
      await p.evaluate(() => carregarDados()); await calma(p, 300);
      const a = await p.evaluate(() => { const l = document.getElementById('cen-lado'); return { v: document.getElementById('sel-2').value, r: l.scrollTop, mesmo: l.querySelector('button') === window.__b, aberta: !!document.querySelector('[data-k="Pedreira"] .icard') }; });
      check('a recarga não perde o status escolhido e não salvo, nem fecha a loja', a.v === 'Em andamento' && a.aberta, a); check('a direita não volta ao topo', r0 > 50 && a.r === r0 && a.mesmo, [r0, a]);
      n.lista.Caxias.push(it(23, 'Informática', 'Impressora sem papel', 'Caixa', 0, { prioridade: 'Urgente' })); await p.evaluate(() => carregarDados()); await calma(p, 300);
      const b = await p.evaluate(() => { const e = document.getElementById('alertBanner'), r = e.getBoundingClientRect(); return { t: e.textContent, vis: r.width > 0 && r.bottom <= innerHeight, lim: r.right <= innerWidth - document.getElementById('cen-lado').offsetWidth }; });
      check('chamado novo: a faixa de aviso de sempre aparece, sem cobrir a direita', /1 nova manutenção pendente/.test(b.t) && b.vis && b.lim, b); check('e o número de urgentes sobe', (await ler(p)).selo === '4'); check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── gerente
      const n = await abrir({ loja: 'Pedreira' }), p = n.page, a = await ler(p);
      check('gerente: só a loja dele, sem Registrar nem escolha de loja', a.on && !/Registrar/.test(a.partes) && !a.chipsLoja && a.porLoja === '' && a.lojas === 'Pedreira' && a.nums.split(',')[0] === '5' && a.cartoes === 5, a);
      check('gerente: o aviso diz o setor, não a loja', /Cozinha · urgente, há 8 dias/.test(a.itens[0]), a.itens);
      await p.keyboard.press('/'); await p.keyboard.type('bangu'); check('gerente: a busca não mostra outras lojas', await p.evaluate(() => /Nada com esse nome/.test(document.getElementById('cen-res').textContent))); await p.keyboard.press('Escape');
      check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
      const z = await abrir({ loja: 'Pedreira', lista: { Pedreira: [it(1, 'Estrutura', 'Porta', 'Salão', 1)] } }), zp = z.page; let b = await ler(zp); check('sem urgente: a direita diz que está tudo bem', /Nada urgente nem com prazo estourado/.test(b.ladoTxt) && b.selo === '', b.ladoTxt); await z.ctx.close();
    },
    async () => {   // ── login, sair, antigo, larguras
      const s = await abrir({ sessao: false }); let a = await ler(s.page); check('no login não há coluna nem direita', !a.on && !a.col && !a.lado, a); await s.ctx.close();
      const n = await abrir(), p = n.page; await filtro(p, 'Gastos'); await toca(p, '#cen-col [data-cen-ir="Chamados"]'); a = await ler(p); check('Chamados volta em Todos', a.f === 'Todos', a.f);
      await toca(p, '#cen-col [data-cen-ir="antigo"]'); a = await ler(p); const g = await p.evaluate(() => localStorage.getItem('gn_mn_pc'));
      check('Antigo: volta o menu de sempre, no primeiro tipo e no claro', !a.on && a.menu && a.f === 'Estrutura' && a.tema === 'claro' && g === 'antigo' && !a.col, a);
      await p.reload(); await p.waitForFunction(() => /pendentes/.test(document.getElementById('hdr-sub').textContent)); await calma(p, 200); a = await ler(p); check('Antigo fica depois de recarregar', !a.on && a.menu && a.f === 'Estrutura', a);
      await toca(p, '.cen-voltar'); a = await ler(p); check('"Layout 2027" traz a central de volta', a.on && a.f === 'Todos' && a.tema === 'escuro' && (await p.evaluate(() => localStorage.getItem('gn_mn_pc'))) === null, a);
      await p.setViewportSize({ width: 1090, height: 720 }); await calma(p, 200); a = await ler(p); check('abaixo de 1100 px: o menu lateral de sempre', !a.on && a.menu && a.f === 'Estrutura' && a.rol <= 0, a);
      await p.setViewportSize({ width: 1366, height: 720 }); await calma(p, 200); a = await ler(p); check('voltou a 1366: central', a.on && a.f === 'Todos', a);
      await p.emulateMedia({ media: 'print' }); check('impressão sem coluna nem direita', await p.evaluate(() => getComputedStyle(document.getElementById('cen-col')).display === 'none' && getComputedStyle(document.getElementById('cen-lado')).display === 'none')); await p.emulateMedia({ media: 'screen' });
      await toca(p, '#cen-col [data-cen-ir="sair"]'); a = await p.evaluate(() => ({ on: document.body.classList.contains('cen-on'), l: !document.getElementById('login').classList.contains('hidden') })); check('Sair leva ao login', !a.on && a.l, a);
      check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
      const c = await abrir({ w: 390, h: 800, celular: true }); a = await ler(c.page); check('celular: o menu de baixo de sempre, sem central', !a.on && a.cel && !a.col && a.f === 'Todos' && a.tema === 'claro', a); await c.ctx.close();
      const k = await abrir({ tema: 'claro' }); a = await ler(k.page); check('quem escolheu claro fica no claro', a.on && a.tema === 'claro', a); await k.ctx.close();
    },
    async () => {   // ── erro no desenho
      const n = await abrir(), p = n.page; const a = await p.evaluate(() => { window.__log = []; window.gnLogError = (o, e) => window.__log.push(o); window._separadoTxt = () => { throw new Error('teste'); }; renderLista(); return { on: document.body.classList.contains('cen-on'), menu: getComputedStyle(document.getElementById('sidebar-nav')).display, log: window.__log.join(), f: S.filtro, lista: document.getElementById('lista').textContent.length }; });
      check('erro na central: volta sozinho ao layout antigo, registra e a lista continua', !a.on && a.menu !== 'none' && /manutencao:central/.test(a.log) && a.f === 'Estrutura' && a.lista > 50, a); await n.ctx.close();
    },
  ].concat([[1100, ''], [1366, 'claro'], [1366, 'metal-escuro'], [1366, 'metal-claro'], [1920, '']].map(([w, tema]) => async () => {   // ── leitura
    const n = await abrir({ w, h: w > 1500 ? 1000 : 720, tema }), p = n.page, ruim = [], nome = `${w} px, ${tema || 'escuro'}`;
    const ver = async k => { await calma(p, 200); const c = await p.evaluate(CONTRASTE), m = await p.evaluate(MAL, PECAS), r = await ler(p); if (c.length || m.length || r.rol > 0) ruim.push([k, c, m, r.rol]); };
    await ver('chamados'); await p.evaluate(() => { S.mostrarResolvidos = true; ['Pedreira', 'Bangu', 'Norte Shopping'].forEach(l => S.lojasPendAbertas.add(l)); renderLista(); }); await ver('abertos');
    for (const t of ['Visitas', 'Gastos', 'Relatórios', 'Auditoria', 'Registrar', 'Guia']) { await filtro(p, t); await ver(t); }
    await filtro(p, 'Gastos'); await p.click('.gasto-add-btn'); await ver('novo gasto'); await filtro(p, 'Registrar'); await p.click('.gasto-add-btn'); await ver('registrar'); await filtro(p, 'Todos'); await p.keyboard.press('/'); await ver('busca');
    check(nome + ': nada ilegível, vazando ou em cima do outro nas 11 telas', !ruim.length, ruim); check(nome + ': sem erro', !n.erros.length, n.erros); await n.ctx.close();
  }));
  await Promise.all([0, 1, 2].map(async i => { for (let k = i; k < partes.length; k += 3) { try { await partes[k](); } catch (e) { check('parte ' + k + ' chegou ao fim', false, String(e.stack || e).slice(0, 700)); } } }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
