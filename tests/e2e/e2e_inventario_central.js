// Inventário no COMPUTADOR — central com avisos (layout 2027, gn-central.js + gn-inventario-central.js).
// Pedido do Tiago (01/01/2027, "pode fazer os que faltam também"): o mesmo layout dos outros apps.
// Cobra:
//  - cada linha da lista é o cartão do layout antigo, letra por letra; Marketing, Relatório, Auditoria e os formulários também;
//  - quantidade (+, −, digitada, apagada), transferir, cancelar, confirmar, manutenção, item novo, saída, entrada, editar e excluir
//    gravam IGUAL nos dois, na mesma ordem, com as mesmas perguntas; o texto do WhatsApp e o do PDF também;
//  - busca sem acento, chave de setor, item novo aparece; números acompanham o + sem redesenhar; voltar do formulário não perde o lugar;
//  - trocar de loja não muda de tela; mudança de outro aparelho não tira o que se digita; sem internet avisa;
//  - gerente só vê a loja dele; login, Sair, Antigo e volta, < 1100 px e celular como antes; erro volta sozinho;
//  - nada ilegível, vazando ou em cima do outro em 1100, 1366 e 1920 px, no claro, no escuro e nos metais.
// Contraprova: com o arquivo do origin/main (ARQ_INV) falha na espera da central. Dados inventados.
const CAMINHOS = require('../_env');
const { CONTRASTE, MAL } = require('../_central');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_INV || CAMINHOS.pub('gn-inventario.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1200)); };
const HOJE = '2027-01-01T10:00:00-03:00';
const it = (id, nome, setor, q, x) => Object.assign({ id, catalogo_id: 'c-' + id, nome, setor, quantidade: q }, x);
const tr = (id, tipo, origem, destino, nome, q, x) => Object.assign({ id, tipo, origem, destino, item_nome: nome, setor: 'Salão', quantidade: q, motivo: 'sobrando', confirmado: false }, x);
const novoBanco = () => ({
  BANGU: { rev: 1, atualizado_em: '2026-09-16T15:00:00Z', dados: {
    patrimonio: [it('a', 'Mesa de 4 lugares', 'Salão', 22), it('b', 'Cadeira de madeira', 'Salão', 1096), it('c', 'Fogão industrial', 'Cozinha', 2), it('d', 'Palete "azul" <b>', 'Estoque', 0),
      it('e', 'Fritadeira a óleo com dois cestos e termostato, a da entrada da cozinha', 'Cozinha', 3), it('f', 'Item de setor antigo', 'Varanda', 5), ...Array.from({ length: 12 }, (_, i) => it('x' + i, 'Impressora de comanda ' + (i + 1), 'Computadores', i + 1))],
    items: [it('p', 'Prato fundo', 'Salão', 120, { minimo: 150 }), it('q', 'Taça de vinho', 'Salão', 44, { minimo: 20 }), it('r', 'Frigideira', 'Cozinha', 6)],
    saidas: [{ id: 's1', item_id: 'p', item_nome: 'Prato fundo', setor: 'Salão', quantidade: 3, obs: 'quebrou no almoço', data: '2026-12-28T15:00:00Z', usuario: 'Teste' }],
    mkt: { 'Cardápio': 50, 'Display de Mesa': 22, k1: 3 }, mktCustomItems: [{ id: 'k1', nome: 'Porta guardanapo', icon: '📣' }], mktSaidas: [],
    patrimonioTransferencias: [tr('t1', 'patrimonio', 'CAXIAS', 'BANGU', 'Mesa de 4 lugares', 3, { catalogo_id: 'c-a' }), tr('t2', 'patrimonio', 'BANGU', 'PEDREIRA', 'Freezer', 1), tr('t3', 'mkt', 'CAXIAS', 'BANGU', 'Cardápio', 10, { item_ref: 'Cardápio', isDefault: true })],
    patrimonioManutencoes: [{ id: 'm1', item_id: 'e', catalogo_id: 'c-e', item_nome: 'Fritadeira', setor: 'Cozinha', quantidade: 1, local: 'Assistência do bairro', responsavel_nome: 'Oficina Exemplo', responsavel_contato: '(21) 90000-0000', devolvido: false }] } },
  CAXIAS: { rev: 1, atualizado_em: '2026-09-10T15:00:00Z', dados: { patrimonio: [it('z', 'Coifa', 'Cozinha', 7), it('b', 'Cadeira de madeira', 'Salão', 60)], patrimonioTransferencias: [tr('t1', 'patrimonio', 'CAXIAS', 'BANGU', 'Mesa de 4 lugares', 3, { catalogo_id: 'c-a' })] } } });
const AUD = [['ADICIONAR_PATRIMONIO', { item: 'Coifa', quantidade: 1, setor: 'Cozinha' }], ['EXCLUIR_PATRIMONIO', { item: 'Banco' }], ['TRANSFERIR_PATRIMONIO', { item: 'Freezer', quantidade: 1, destino: 'Pedreira' }], ['EDITAR_ITEM', { item: 'Prato', qty_antigo: 3, qty_novo: 9 }], ['ENVIAR_MANUTENCAO', { item: 'Fritadeira', quantidade: 1, local: 'Assistência', responsavel: 'Oficina' }]].map((a, i) => ({ id: i, acao: a[0], detalhes: a[1], usuario: 'Teste', criado_em: '2026-12-2' + (9 - i) + 'T12:00:00Z' }));

let browser;
async function abrir(o) {
  o = Object.assign({ w: 1366, h: 720, central: true, sessao: true }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', isMobile: o.w < 768, hasTouch: o.w < 768, serviceWorkers: 'block' });
  await CAMINHOS.fixarRelogio(ctx, HOJE);
  const x = { banco: o.banco || novoBanco(), gravou: [], erros: [], perguntas: [], leu: [], rede: true };
  await ctx.route(/^https:\/\/(?!ncx)/, r => r.abort());
  await ctx.route('**/rest/v1/**', r => { if (!x.rede) return r.abort(); const q = r.request(), t = decodeURIComponent(q.url().split('/rest/v1/')[1]), m = q.method(), B = x.banco, j = (d, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(d) });
    if (/^gn_usuarios_publico/.test(t)) return j([{ nome: 'Teste', cargo: o.loja ? 'gerente' : 'mestre', loja: o.loja || 'GERAL', permissoes: { inventario: true } }]);
    if (/^gn_inventario_cloud/.test(t)) { const l = (/loja=eq\.([^&]+)/.exec(t) || [])[1];
      if (m === 'GET') { x.leu.push(t); const ks = l ? [l] : /loja=in\.\((.*?)\)&/.test(t) ? RegExp.$1.replace(/%22|"/g, '').split(',') : Object.keys(B); return j(ks.filter(k => B[k]).map(k => /select=loja,atualizado_em/.test(t) ? { loja: k, atualizado_em: B[k].atualizado_em } : { loja: k, ...JSON.parse(JSON.stringify(B[k])) })); }
      const c = q.postDataJSON(); if (m === 'POST') { const k = c.loja; if (B[k]) return j({ code: '23505' }, 409); x.gravou.push('POST ' + k + ' ' + JSON.stringify(c.dados)); B[k] = { rev: 1, atualizado_em: HOJE, dados: c.dados }; return j([{ rev: 1 }], 201); }
      const rev = (/rev=eq\.(\d+)/.exec(t) || [])[1]; if (!B[l] || (rev && +rev !== B[l].rev)) return j([]);
      x.gravou.push('PATCH ' + l + ' ' + JSON.stringify(c.dados)); B[l] = { rev: B[l].rev + 1, atualizado_em: HOJE, dados: c.dados }; return j([{ rev: B[l].rev }]); }
    if (/^gn_patrimonio_catalogo/.test(t)) { if (m === 'GET') return j([{ id: 'c-a', nome: 'Mesa de 4 lugares' }, { id: 'c-b', nome: 'Cadeira de madeira' }, { id: 'c-c', nome: 'Fogão industrial' }]); x.gravou.push('CATALOGO ' + q.postData()); return j([{ id: 'n1', nome: q.postDataJSON().nome }], 201); }
    if (/^gn_inv_auditoria/.test(t)) { if (m === 'GET') return j(AUD); const c = q.postDataJSON(); x.gravou.push('AUDITORIA ' + c.acao + ' ' + JSON.stringify(c.detalhes)); return j([], 201); }
    return j([]); });
  await ctx.addInitScript(o => { try {
    if (o.sessao) localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Teste', cargo: o.loja ? 'gerente' : 'mestre', loja: o.loja || 'GERAL', permissoes: { inventario: true }, ts: Date.now() }));
    if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); localStorage.setItem('gn_inv_loja_ativa', o.ativa || 'BANGU');
      // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
      if (o.central) localStorage.removeItem('gn_iv_pc'); if (o.celular) localStorage.removeItem('gn_inv_lista'); }
    if (o.tema) { localStorage.setItem('gn_tema', o.tema.replace('metal-', '')); if (/metal/.test(o.tema)) localStorage.setItem('gn_acabamento', 'metal'); }
  } catch (e) {}
    let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;   // mesmos ids nos dois layouts
    window.__abriu = []; window.open = u => { window.__abriu.push(String(u)); return { document: { write() {}, close() {} }, focus() {}, print() {} }; };
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-cracha-aviso,#gn-cracha-senha{display:none!important}'; document.head.appendChild(s); });
  }, { ...o, banco: null });
  const page = await ctx.newPage(); page.on('pageerror', e => x.erros.push(String(e.message || e))); page.on('dialog', d => { x.perguntas.push(d.message()); return d.accept(); });
  for (let t = 1; ; t++) {
    await page.goto('file://' + ARQ);
    try { await page.waitForFunction(o => !!window._ivCentral && (!o.sessao || (!document.getElementById('app').classList.contains('hidden') && S.fonte !== 'carregando')), { sessao: o.sessao }, { timeout: 15000 }); break; }
    catch (e) { if (t >= 2) { console.log('FALHOU: o Inventário não carregou (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.waitForTimeout(350);
  return Object.assign(x, { ctx, page });
}
const calma = (page, ms) => page.waitForTimeout(ms || 130);
const toca = async (page, sel) => { await page.click(sel, { timeout: 5000 }); await calma(page); };
const aba = async (page, t) => { await page.evaluate(t => setTab(t), t); await calma(page, 160); };
const ler = page => page.evaluate(() => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, l = q => [...document.querySelectorAll(q)], $ = i => document.getElementById(i), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
  return { on: document.body.classList.contains('cen-on'), menu: vis($('sidebar-nav')), pe: vis(document.querySelector('.bot-nav')), col: vis($('cen-col')), lado: vis($('cen-lado')), tab: S.tab, loja: S.lojaAtiva, tit: t($('ivc-tit')), novo: vis($('ivc-novo')), fab: vis($('fab')), sel: vis($('selLoja')),
    partes: l('#cen-col button').map(b => b.dataset.cenIr).join(), ativa: (document.querySelector('#cen-col button.on') || { dataset: {} }).dataset.cenIr, selos: l('#cen-col button').filter(b => b.querySelector('i')).map(b => b.dataset.cenIr + b.querySelector('i').textContent).join(),
    nums: l('.ivc-nums > div').map(t).join('|'), set: l('.ivc-set button').map(t).join('|'), grupos: l('#ivc-lista section').filter(vis).map(s => t(s.querySelector('h2'))).join('|'), nomes: l('#ivc-lista .icard').filter(vis).map(c => t(c.querySelector('.icard-nome'))),
    ladoTxt: t($('cen-lado')), lojas: l('#cen-lado [data-ivc-loja]').map(b => t(b).replace(/ ›$/, '')), vazio: vis($('ivc-vazio')) ? t($('ivc-vazio')) : '', tema: document.documentElement.getAttribute('data-tema') || 'claro', salvo: localStorage.getItem('gn_tema'), rol: document.documentElement.scrollWidth - innerWidth };
});
const grav = n => n.gravou.filter(x => !/log_erro/.test(x));
const q = (n, id, l) => ((n.banco[l || 'BANGU'].dados.patrimonio || []).find(i => i.id === id) || {}).quantidade;
const PECAS = '.hdr-right > *,#ivc-tit,.ivc-nums > *,#ivc-busca,.ivc-set button,#ivc-lista h2,#ivc-lista .icard-info,#ivc-lista .icard-qty,.icard-actions > *,.mkt-controls > *,.qty-btn,.mkt-info,.mkt-qty,.form-card > button,.relat-row > *,.wpp-btn,.chip,.form-field,.form-btn,.hist-item > *,.back-hdr > *';

(async () => {
  browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const partes = [
    async () => {   // ── a tela inicial
      const n = await abrir(), p = n.page, a = await ler(p);
      check('mestre: coluna com as partes, lateral e sem o menu antigo nem o + redondo', a.on && a.col && a.lado && !a.menu && !a.pe && !a.fab && a.novo && a.sel && a.partes === 'home,patrimonio,inventario,marketing,relatorio,buscar,auditoria,tema,antigo,sair', a);
      check('abre no Patrimônio, com todos os setores', a.tab === 'patrimonio' && a.ativa === 'patrimonio' && a.tit === 'Patrimônio' && a.nomes.length === 18, a);
      check('números do alto', a.nums === '18 tipos de item|1.206 peças|1 para receber|1 na manutenção', a.nums);
      check('setores na ordem do app, com o que ele não lista no fim', a.set === 'Todos 18|💻 Computadores 12|🍳 Cozinha 2|🍽️ Salão 2|📦 Estoque 1|📦 Varanda 1' && /^💻 Computadores 12 tipos, 78 peças\|🍳 Cozinha 2 tipos, 5 peças\|🍽️ Salão 2 tipos, 1\.118 peças/.test(a.grupos), a);
      check('em ordem alfabética dentro do setor', a.nomes.slice(12, 16).join('|') === 'Fogão industrial|Fritadeira a óleo com dois cestos e termostato, a da entrada da cozinha|Cadeira de madeira|Mesa de 4 lugares', a.nomes);
      check('selos da coluna', a.selos === 'patrimonio1,inventario1,marketing1', a.selos);
      check('direita: o que confirmar primeiro, depois o que espera, manutenção, mínimo e zerado', /Precisa de você Confirmar que chegou: Mesa de 4 lugares, 3 de Caxias › Confirmar que chegou: Cardápio, 10 de Caxias › Freezer, 1 esperando Pedreira confirmar › Fritadeira, 1 na manutenção, Assistência do bairro › Prato fundo tem 120, o mínimo é 150 › Com zero peças \(1\) Palete "azul" <b> Estoque/.test(a.ladoTxt), a.ladoTxt);
      check('direita: lojas com a data da última mudança', a.lojas[0] === 'Bangu mexido em 16/09/2026' && a.lojas[1] === 'Caxias mexido em 10/09/2026' && a.lojas[2] === 'São Gonçalo nada lançado ainda', a.lojas);
      check('a data das lojas vem sem baixar o inventário delas', n.leu.filter(t => /select=loja,atualizado_em$/.test(t)).length === 1 && n.leu.length === 2, n.leu);
      check('escuro na central, sem gravar escolha de cor', a.tema === 'escuro' && a.salvo === null, a);
      check('abrir a tela não grava nada', !grav(n).length, grav(n)); check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── busca, setor, quantidade, item novo, lugar na lista
      const n = await abrir(), p = n.page;
      await p.fill('#ivc-busca', 'fogao'); let a = await ler(p); check('busca sem acento em todos os setores', a.nomes.join() === 'Fogão industrial' && a.grupos.split('|').length === 1, a);
      await p.fill('#ivc-busca', 'madeira cadeira'); a = await ler(p); check('palavras em qualquer ordem', a.nomes.join() === 'Cadeira de madeira', a.nomes);
      await p.fill('#ivc-busca', 'zzz'); a = await ler(p); check('sem resultado diz', a.vazio === 'Nenhum item com esse nome aqui.', a); await p.fill('#ivc-busca', '');
      await p.click('#pat-q-a >> xpath=following-sibling::button'); await p.click('#pat-q-a >> xpath=following-sibling::button'); await p.click('#pat-q-c >> xpath=preceding-sibling::button'); await calma(p, 300); a = await ler(p);
      check('+ + − grava e os números acompanham sem redesenhar', q(n, 'a') === 24 && q(n, 'c') === 1 && /1\.207 peças/.test(a.nums) && /Salão 2 tipos, 1\.120 peças/.test(a.grupos), [q(n, 'a'), a]);
      await p.fill('#pat-q-c', '0'); await p.keyboard.press('Tab'); await calma(p, 200); check('zero fica vermelho e vai para a direita', await p.evaluate(() => document.getElementById('pat-q-c').classList.contains('ivc-zero') && /zero peças \(2\)/.test(document.getElementById('cen-lado').textContent)));
      await p.fill('#pat-q-c', ''); await p.keyboard.press('Tab'); await calma(p); check('campo apagado não vira zero nem muda nada', q(n, 'c') === 0 && await p.inputValue('#pat-q-c') === '0');
      check('depois de gravar, a loja aparece mexida hoje', /Bangu mexido em 01\/01\/2027/.test((await ler(p)).lojas[0]), (await ler(p)).lojas);
      await toca(p, '[data-ivc-setor="Cozinha"]'); a = await ler(p); check('chave de setor', a.nomes.length === 2 && a.nums.startsWith('18 tipos'), a);
      await toca(p, '#ivc-novo'); a = await ler(p); check('Novo item abre o formulário de sempre, no setor escolhido, sem números nem botão', await p.inputValue('#fp-setor') === 'Cozinha' && !a.novo && a.nums === '', a);
      await p.fill('#fp-nome-novo', 'Balcão refrigerado'); await p.selectOption('#fp-setor', 'Salão'); await p.click('text=✅ Salvar'); await calma(p, 300); a = await ler(p);
      check('item novo noutro setor: a chave acompanha e ele aparece', a.nomes.join() === 'Balcão refrigerado,Cadeira de madeira,Mesa de 4 lugares' && /19 tipos/.test(a.nums), a);
      await toca(p, '[data-ivc-setor="Todos"]'); await p.fill('#ivc-busca', 'cadeira'); await p.evaluate(() => document.activeElement.blur()); await toca(p, '#ivc-lista .icard:visible >> text=Transferir'); await toca(p, '.back-btn'); a = await ler(p);
      check('voltar da transferência mantém a busca', a.nomes.join() === 'Cadeira de madeira' && await p.inputValue('#ivc-busca') === 'cadeira', a); await p.fill('#ivc-busca', '');
      await p.evaluate(() => scrollTo(0, 500)); const y0 = await p.evaluate(() => scrollY); await p.evaluate(() => openTransferPatrimonio('b')); await calma(p); const y1 = await p.evaluate(() => scrollY); await toca(p, '.back-btn'); const y2 = await p.evaluate(() => scrollY);
      check('voltar do formulário devolve a lista onde estava', y0 > 200 && y1 === 0 && Math.abs(y2 - y0) < 3, [y0, y1, y2]); check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── toques: direita, lojas, busca da coluna
      const n = await abrir(), p = n.page; let a;
      await p.fill('#ivc-busca', 'impressora'); await p.evaluate(() => scrollTo(0, 9999)); await toca(p, '#cen-lado [data-ivc-pend="t1"]');
      a = await p.evaluate(() => { const c = document.querySelector('.ivc-aqui'), r = c && c.getBoundingClientRect(); return { t: c && c.textContent, vis: r && r.top > 40 && r.bottom < innerHeight }; }); check('toque no aviso leva ao cartão de confirmar', /Recebendo de Caxias/.test(a.t) && a.vis, a);
      await toca(p, '#cen-lado [data-ivc-pend="t3"]'); a = await p.evaluate(() => ({ t: (document.querySelector('.ivc-aqui') || {}).textContent, tab: S.tab })); check('aviso de marketing abre o Marketing', a.tab === 'marketing' && /Cardápio — 10/.test(a.t), a);
      await toca(p, '#cen-lado [data-ivc-item="p"]'); a = await p.evaluate(() => ({ t: (document.querySelector('.ivc-aqui .icard-nome') || {}).textContent, tab: S.tab })); check('abaixo do mínimo abre o Inventário no item', a.tab === 'inventario' && a.t === 'Prato fundo', a);
      await toca(p, '#cen-lado [data-ivc-item="d"]'); a = await p.evaluate(() => ({ t: (document.querySelector('.ivc-aqui .icard-nome') || {}).textContent, tab: S.tab })); check('zerado abre o Patrimônio no item', a.tab === 'patrimonio' && a.t === 'Palete "azul" <b>', a);
      await toca(p, '#cen-lado [data-ivc-loja="CAXIAS"]'); await calma(p, 300); a = await ler(p); check('toque na loja troca de loja sem sair da tela', a.loja === 'CAXIAS' && a.tab === 'patrimonio' && a.nomes.join() === 'Coifa,Cadeira de madeira' && /Mesa de 4 lugares, 3 esperando Bangu confirmar/.test(a.ladoTxt), a);
      await aba(p, 'marketing'); await p.selectOption('#selLoja', 'PEDREIRA'); await calma(p, 300); a = await ler(p); check('pelo seletor também, e continua no Marketing', a.loja === 'PEDREIRA' && a.tab === 'marketing', a);
      await aba(p, 'patrimonio'); a = await ler(p); check('loja sem nada diz como começar', /Nenhum item lançado nesta loja/.test(a.vazio) && /Nada esperando confirmação/.test(a.ladoTxt) && a.set === '', a);
      await p.keyboard.press('/'); await p.keyboard.type('bangu'); await p.keyboard.press('Enter'); await calma(p, 300); a = await ler(p); check('Buscar (/) acha a loja', a.loja === 'BANGU' && a.tab === 'patrimonio', a);
      await p.keyboard.press('Control+k'); await p.keyboard.type('coment'); await p.keyboard.press('Escape'); await p.keyboard.press('Control+k'); await p.keyboard.type('taca'); await p.keyboard.press('Enter'); await calma(p); a = await p.evaluate(() => ({ t: (document.querySelector('.ivc-aqui .icard-nome') || {}).textContent, tab: S.tab })); check('Buscar (Ctrl+K) acha o item', a.tab === 'inventario' && a.t === 'Taça de vinho', a);
      check('nada disso grava', !grav(n).length, grav(n)); check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── o conteúdo é o do layout antigo
      const nova = await abrir(), velha = await abrir({ central: false }), lista = {}, limpo = "c => { const x = c.cloneNode(true); x.removeAttribute('hidden'); x.querySelectorAll('.ivc-zero').forEach(e => e.classList.remove('ivc-zero')); return x.outerHTML.replace(/\\s+/g, ' '); }";
      for (const t of ['patrimonio', 'inventario']) { await aba(nova.page, t); await aba(velha.page, t);
        const v = await velha.page.evaluate(f => { const g = eval(f), r = []; SETORES.forEach((s, i) => { setSetor(i); document.querySelectorAll('#app-content .icard').forEach(c => r.push(g(c))); }); return r.sort(); }, limpo), c = await nova.page.evaluate(f => [...document.querySelectorAll('#ivc-lista .icard')].map(eval(f)).filter(h => !/Varanda/.test(h)).sort(), limpo);
        lista[t] = [v.length, c.length, JSON.stringify(v) === JSON.stringify(c)]; }
      check('cada linha é o cartão do layout antigo, letra por letra', lista.patrimonio.join() === '17,17,true' && lista.inventario.join() === '3,3,true', lista);
      const TELAS = { marketing: "setTab('marketing')", relatorio: "setTab('relatorio')", auditoria: "setTab('auditoria')", novo: "setTab('patrimonio');onFabClick()", novoInv: "setTab('inventario');onFabClick()", novoMkt: "setTab('marketing');onFabClick()", editar: "setTab('inventario');openEdit('p')", historico: "openHist('inv','p')", saida: "openSaida('mkt','Cardápio')", entrada: "openEntrada('inv','q')", transferir: "openTransferPatrimonio('b')", manutencao: "openManutencaoPatrimonio('b')", comparativo: "setTab('relatorio');relTodasLojas()" }, dif = [];
      for (const k in TELAS) { const r = []; for (const z of [velha, nova]) { await z.page.evaluate(c => { cancelView(); eval(c); }, TELAS[k]); await calma(z.page, 300); r.push(await z.page.evaluate(() => document.getElementById('app-content').innerHTML)); } if (r[0] !== r[1] || r[0].length < 400) dif.push([k, r[0].length, r[1].length]); }
      check('Marketing, Relatório, comparativo, Auditoria e os 9 formulários são iguais, letra por letra', !dif.length, dif);
      const rel = []; for (const z of [velha, nova]) rel.push(await z.page.evaluate(() => { relSoLojaAtual(); const um = _buildTextoInventario(); let pdf; window.gerarPDF = (t, i) => { pdf = i + t; }; compartilharWpp(); gerarPDFInventario(); relTodasLojas(); compartilharWpp(); return JSON.stringify([um, pdf, window.__abriu.map(decodeURIComponent), _buildTextoInventario()]).replace(/Gerado em [\d/, :]+/g, ''); }));
      check('WhatsApp e PDF iguais, de uma loja e de todas', rel[0] === rel[1] && rel[0].length > 800 && /wa\.me/.test(rel[0]), rel.map(r => r.slice(0, 300)));
      const ant = await ler(velha.page); check("'antigo': menu de sempre e nada da central", !ant.on && ant.menu && !ant.col && !ant.lado && ant.tit === '' && !velha.leu.some(t => /atualizado_em/.test(t)), ant);
      check('sem erro', !nova.erros.length && !velha.erros.length, nova.erros.concat(velha.erros)); await nova.ctx.close(); await velha.ctx.close();
    },
    async () => {   // ── gravação igual
      const roda = async central => { const n = await abrir({ central }), p = n.page, vai = async f => { await p.evaluate(f); await calma(p, 260); }, setor = async s => { if (!central) await p.evaluate(s => setSetor(SETORES.findIndex(x => x.key === s)), s); };
        const poe = async (sel, v) => { await calma(p, 110); await p.fill(sel, v); };   // o app põe o foco no 1º campo 60 ms depois de abrir
        const na = (t, b) => p.locator('#app-content .icard, #app-content .mkt-card').filter({ hasText: t }).locator(b).first();
        await aba(p, 'patrimonio'); await setor('Salão'); await na('Mesa de 4', '.qty-btn >> nth=1').click(); await na('Mesa de 4', '.qty-btn >> nth=0').click(); await na('Cadeira de madeira', '.qty-input').fill('1100'); await p.keyboard.press('Tab'); await calma(p, 2300);
        await na('Cadeira de madeira', 'button:has-text("Transferir")').click(); await p.selectOption('#ft-destino', 'CAXIAS'); await poe('#ft-qty', '10'); await poe('#ft-motivo', 'reforma'); await p.click('text=✅ Enviar'); await calma(p, 400);
        await p.locator('#app-content .form-card').filter({ hasText: 'Recebendo de' }).locator('button').click(); await calma(p, 400); await p.locator('#app-content .form-card').filter({ hasText: 'Aguardando Caxias' }).locator('button').click(); await calma(p, 500); await p.locator('#app-content .form-card').filter({ hasText: 'Em manutenção' }).locator('button').click(); await calma(p, 400);
        await setor('Cozinha'); await na('Fogão', 'button:has-text("Manutenção")').click(); await poe('#fmn-local', 'Oficina'); await poe('#fmn-resp-nome', 'Exemplo'); await poe('#fmn-resp-contato', '90000-0000'); await p.click('text=✅ Enviar'); await calma(p, 400);
        await p.click(central ? '#ivc-novo' : '#fab'); await p.selectOption('#fp-catalogo', 'c-a'); await p.selectOption('#fp-setor', 'Salão'); await poe('#fp-qty', '4'); await p.click('text=✅ Salvar'); await calma(p, 300);
        await setor('Estoque'); await na('Palete', '.btn-sm.dan').click(); await calma(p, 300);
        await aba(p, 'inventario'); await setor('Salão'); await na('Taça', 'button:has-text("Saída")').click(); await poe('#s-qty', '2'); await poe('#s-obs', 'quebrou'); await p.click('text=✅ Confirmar Saída'); await calma(p, 300); await na('Prato', 'button:has-text("Entrada")').click(); await poe('#e-qty', '40'); await p.click('text=✅ Confirmar Entrada'); await calma(p, 300);
        await na('Prato', 'button:has-text("Editar")').click(); await poe('#ed-nome', 'Prato fundo branco'); await p.click('text=💾 Salvar'); await calma(p, 300); await na('Prato', 'button:has-text("Histórico")').click(); await p.click('.hist-del'); await calma(p, 300); await vai(() => cancelView());
        await p.click(central ? '#ivc-novo' : '#fab'); await poe('#f-nome', 'Jarra'); await poe('#f-qty', '9'); await p.click('text=✅ Salvar'); await calma(p, 300);
        await aba(p, 'marketing'); await na('Display', '.qty-btn >> nth=1').click(); await calma(p, 2300); await p.locator('#app-content .form-card button').first().click(); await calma(p, 400); await na('Porta guardanapo', '.btn-sm.dan').click(); await calma(p, 400);
        const a = await ler(p), b = JSON.stringify(n.banco); await n.ctx.close(); return { g: grav(n), q: n.perguntas, e: n.erros, a, b }; };
      const [v, c] = await Promise.all([roda(false), roda(true)]), sem = s => s.replace(/"(criado_em|enviado_em|devolvido_em|confirmado_em|data|id|n)":"[^"]*"/g, '"$1":""');
      const i = v.g.findIndex((x, k) => sem(x) !== sem(c.g[k] || ''));
      check('quantidade, transferência, manutenção, item novo, saída, entrada, editar e excluir gravam o mesmo, na mesma ordem', i < 0 && v.g.length === c.g.length && v.g.length >= 30, [v.g.length, c.g.length, i, (v.g[i] || '').slice(0, 300), (c.g[i] || '').slice(0, 300)]);
      check('o banco termina igual', sem(v.b) === sem(c.b)); check('as perguntas de confirmação são as mesmas', JSON.stringify(v.q) === JSON.stringify(c.q) && v.q.length === 4, [v.q, c.q]);
      check('o número da direita e o selo descem depois de confirmar', c.a.selos === '' && !/Confirmar que chegou/.test(c.a.ladoTxt), c.a); check('sem erro', !v.e.length && !c.e.length, v.e.concat(c.e));
    },
    async () => {   // ── outro aparelho, sem internet
      const n = await abrir({ h: 620 }), p = n.page; await p.focus('#ivc-busca'); await p.keyboard.type('mesa');
      n.banco.BANGU.dados.patrimonio[0].quantidade = 30; n.banco.BANGU.rev++; await p.evaluate(() => loadDataCloud(true)); await calma(p, 250);
      check('mudança de outro aparelho não tira o que se está digitando', await p.inputValue('#ivc-busca') === 'mesa' && await p.evaluate(() => document.activeElement.id === 'ivc-busca'));
      await p.evaluate(() => { document.activeElement.blur(); document.getElementById('cen-lado').scrollTop = 90; window.__b = document.querySelector('#cen-lado button'); }); n.banco.BANGU.dados.patrimonio[0].quantidade = 31; n.banco.BANGU.rev++; await p.evaluate(() => loadDataCloud(true)); await calma(p, 250);
      const a = await p.evaluate(() => ({ v: document.getElementById('pat-q-a').value, b: document.getElementById('ivc-busca').value, r: document.getElementById('cen-lado').scrollTop, mesmo: document.querySelector('#cen-lado button') === window.__b })); check('chega na tela com a busca e a direita no lugar', a.v === '31' && a.b === 'mesa' && a.r === 90 && a.mesmo, a);
      n.rede = false; await p.click('#pat-q-a >> xpath=following-sibling::button'); await calma(p, 300); check('sem internet: o selo de sempre avisa, à vista', await p.evaluate(() => { const e = document.getElementById('cloud-badge'); return /Falta enviar/.test(e.textContent) && e.getBoundingClientRect().width > 50; }));
      await p.evaluate(() => changeLojaAtiva('CAXIAS')); await calma(p, 400); let b = await ler(p); check('loja que não carregou: nada pode ser lançado, e a tela diz', /nada pode ser lançado/.test(b.ladoTxt) && !b.novo && b.nums === '' && await p.evaluate(() => /Tentar de novo/.test(document.getElementById('app-content').textContent)), b);
      n.rede = true; await p.click('text=Tentar de novo'); await calma(p, 400); b = await ler(p); check('Tentar de novo carrega', b.nomes.length === 2 && b.tab === 'patrimonio', b); await p.evaluate(() => _invTentar()); await calma(p, 400); check('o que ficou guardado sobe sozinho', q(n, 'a') === 32, q(n, 'a')); check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── gerente
      const n = await abrir({ loja: 'BANGU', ativa: 'CAXIAS' }), p = n.page, a = await ler(p);
      check('gerente: só a loja dele, sem escolha de loja', a.on && a.loja === 'BANGU' && !a.sel && !a.lojas.length && /Esta loja Última mudança: 16\/09\/2026/.test(a.ladoTxt) && a.nomes.length === 18, a);
      check('gerente: lê só a data da loja dele', n.leu.filter(t => /atualizado_em/.test(t)).every(t => /loja=eq\.BANGU/.test(t)), n.leu);
      await p.keyboard.press('/'); await p.keyboard.type('caxias'); check('gerente: a busca não mostra outras lojas', await p.evaluate(() => /Nada com esse nome/.test(document.getElementById('cen-res').textContent))); await p.keyboard.press('Escape');
      await aba(p, 'relatorio'); check('gerente: relatório sem escolha de lojas', await p.evaluate(() => !document.querySelector('#app-content .chip'))); check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── login, sair, antigo, larguras
      const s = await abrir({ sessao: false }); let a = await ler(s.page); check('no login não há coluna nem direita', !a.on && !a.col && !a.lado, a); await s.ctx.close();
      const n = await abrir(), p = n.page; await toca(p, '#cen-col [data-cen-ir="antigo"]'); a = await ler(p);
      check('Antigo: volta o menu de sempre, com o + e no claro', !a.on && a.menu && a.fab && !a.novo && a.tema === 'claro' && !a.col && await p.evaluate(() => localStorage.getItem('gn_iv_pc') === 'antigo' && !document.getElementById('ivc-lista') && document.querySelectorAll('#app-content .icard').length > 0), a);
      await p.reload(); await p.waitForFunction(() => S.lido); await calma(p, 200); a = await ler(p); check('Antigo fica depois de recarregar, abrindo no Inventário como sempre', !a.on && a.menu && a.tab === 'inventario', a);
      await toca(p, '.cen-voltar'); a = await ler(p); check('"Layout 2027" traz a central de volta', a.on && a.tema === 'escuro' && a.nomes.length === 3 && (await p.evaluate(() => localStorage.getItem('gn_iv_pc'))) === null, a);
      await p.evaluate(() => { setTab('patrimonio'); openTransferPatrimonio('a'); }); await p.fill('#ft-motivo', 'teste'); await p.setViewportSize({ width: 1090, height: 720 }); await calma(p, 200); a = await ler(p); check('abaixo de 1100 px: o menu lateral de sempre, sem perder o formulário', !a.on && a.menu && a.rol <= 0 && await p.inputValue('#ft-motivo') === 'teste', a);
      await p.setViewportSize({ width: 1366, height: 720 }); await calma(p, 200); await toca(p, '.back-btn'); a = await ler(p); check('voltou a 1366: central', a.on && a.nomes.length === 18, a);
      await p.emulateMedia({ media: 'print' }); check('impressão sem coluna nem direita', await p.evaluate(() => getComputedStyle(document.getElementById('cen-col')).display === 'none' && getComputedStyle(document.getElementById('cen-lado')).display === 'none')); await p.emulateMedia({ media: 'screen' });
      await toca(p, '#cen-col [data-cen-ir="sair"]'); a = await p.evaluate(() => ({ on: document.body.classList.contains('cen-on'), l: !document.getElementById('login').classList.contains('hidden') })); check('Sair leva ao login', !a.on && a.l, a);
      check('sem erro', !n.erros.length, n.erros); await n.ctx.close();
      const c = await abrir({ w: 390, h: 800, celular: true }); a = await ler(c.page); check('celular: a lista com busca de sempre, sem central', !a.on && a.pe && !a.col && await c.page.evaluate(() => !!document.getElementById('inl')) && a.tema === 'claro', a); await c.ctx.close();
      const k = await abrir({ tema: 'claro' }); a = await ler(k.page); check('quem escolheu claro fica no claro', a.on && a.tema === 'claro', a); await k.ctx.close();
    },
    async () => {   // ── erro no desenho
      const n = await abrir(), p = n.page, a = await p.evaluate(() => { window.__log = []; window.gnLogError = (o, e) => window.__log.push(o); window._manutPendentes = () => { throw new Error('teste'); }; window._manutPendHtml = () => ''; setTab('patrimonio'); render(); return { on: document.body.classList.contains('cen-on'), menu: getComputedStyle(document.getElementById('sidebar-nav')).display, log: window.__log.join(), cartoes: document.querySelectorAll('#app-content .icard').length }; });
      check('erro na central: volta sozinho ao layout antigo, registra e a lista continua', !a.on && a.menu !== 'none' && /inventario:central/.test(a.log) && a.cartoes > 0, a); await n.ctx.close();
    },
  ].concat([[1100, ''], [1366, 'claro'], [1366, 'metal-escuro'], [1366, 'metal-claro'], [1920, '']].map(([w, tema]) => async () => {   // ── leitura
    const n = await abrir({ w, h: w > 1500 ? 1000 : 720, tema }), p = n.page, ruim = [], nome = `${w} px, ${tema || 'escuro'}`;
    const ver = async k => { await calma(p, 200); const c = await p.evaluate(CONTRASTE), m = await p.evaluate(MAL, PECAS), r = await ler(p); if (c.length || m.length || r.rol > 0) ruim.push([k, c, m, r.rol]); };
    const V = { patrimonio: "setTab('patrimonio')", inventario: "setTab('inventario')", marketing: "setTab('marketing')", relatorio: "setTab('relatorio')", auditoria: "setTab('auditoria')", novo: "setTab('patrimonio');onFabClick()", jaTem: "document.getElementById('fp-catalogo').value='c-a';document.getElementById('fp-setor').value='Salão';_atualizarFpJaExiste()", novoInv: "setTab('inventario');onFabClick()", editar: "cancelView();openEdit('p')", historico: "openHist('inv','p')", saida: "cancelView();openSaida('inv','p')", entrada: "cancelView();openEntrada('inv','p')", transferir: "cancelView();openTransferPatrimonio('b')", manutencao: "cancelView();openManutencaoPatrimonio('b')" };
    for (const k in V) { await p.evaluate(c => { eval(c); }, V[k]); await ver(k); }
    await p.evaluate(() => { cancelView(); setTab('relatorio'); relTodasLojas(); }); await calma(p, 300); const c = await p.evaluate(CONTRASTE), t = await p.evaluate(() => { const L = innerWidth - document.getElementById('cen-lado').offsetWidth; return [...document.querySelectorAll('.relat-card table')].filter(t => { const a = t.querySelector('tr td:first-child').getBoundingClientRect(), b = t.querySelector('tr td:last-child').getBoundingClientRect(); return a.left < 96 || a.width < 100 || b.right > L || b.width < 30; }).length; });
    if (c.length || t) ruim.push(['comparativo', c, t]); await p.evaluate(() => setTab('patrimonio')); await p.keyboard.press('/'); await ver('busca');
    check(nome + ': nada ilegível, vazando ou em cima do outro nas 16 telas', !ruim.length, ruim); check(nome + ': sem erro', !n.erros.length, n.erros); await n.ctx.close();
  }));
  await Promise.all([0, 1, 2].map(async i => { for (let k = i; k < partes.length; k += 3) { try { await partes[k](); } catch (e) { check('parte ' + k + ' chegou ao fim', false, String(e.stack || e).slice(0, 700)); } } }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
