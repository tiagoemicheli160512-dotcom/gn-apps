// Fichas de Pedidos e Lojas mostrando a ficha OFICIAL, só para ler (02/01/2027, pente fino aprovado
// pelo dono): "funcional e direto. Sem repetição". Cobra: a mesma ficha do Painel nos dois apps;
// nada de criar/editar/excluir; custo só para mestre/compras/financeiro; ficha aberta e busca não se
// perdem quando o app redesenha; falha de rede avisa e tenta de novo; cabe em 320/360/412 e usa a
// largura no computador; 'antigo' devolve a tela de antes. Dados inventados.
const C = require('../_env');
const { chromium } = require('playwright');
const LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
const MEDIDOR = require('../fixtures/medidor_contraste').MEDIDOR;
const ARQ = { pedidos: process.env.ARQ_PEDIDOS || C.pub('gn-pedidos.html'), lojas: process.env.ARQ_LOJAS || C.pub('gn-lojas.html') };
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const I = (insumo, qtd, und, cc) => ({ insumo, qtd, und, custo_caderno: cc == null ? null : cc });
const FICHAS = [
  { num: 1, nome: 'CUSCUZ', tipo: 'prato', status: 'confirmar', motivos: ['conferir'], historico: [], cardapio: [{ item: 'CUSCUZ DO TESTE', preco: 100, cat: 'CUSCUZ' }], ingredientes: [I('CARNE', 0.3, 'Kg', 12), I('RECHEIO', 0.2, 'KG', 4), I('OVO', 2, null, 1)] },
  { num: 2, nome: 'LINGUIÇA', tipo: 'prato', status: 'confirmada', motivos: [], historico: [], cardapio: [{ item: 'LINGUIÇA CROC COM NOME BEM COMPRIDO PARA A TELA PEQUENA', preco: 50, cat: 'NOVIDADES' }], ingredientes: [I('CARNE', 0.4, 'KG', 9)] },
  { num: 50, nome: 'RECHEIO DE CAMARÃO', tipo: 'producao', status: 'confirmada', motivos: [], historico: [], rendimento: 2, rendimento_und: 'KG', cardapio: [], ingredientes: [I('CAMARAO', 1, 'KG', 40)] }];
const VINC = [{ insumo: 'CARNE', tipo: 'catalogo', item_id: 1, fator: 1, status: 'auto' }, { insumo: 'OVO', tipo: 'catalogo', item_id: 3, fator: 1, status: 'auto' }, { insumo: 'CAMARAO', tipo: 'catalogo', item_id: 4, fator: 1, status: 'auto' }, { insumo: 'RECHEIO', tipo: 'subficha', ficha: 50, fator: 1, status: 'auto' }];
const CAT = [{ item_id: 1, produto: 'Carne', und: 'KG', custo: 50 }, { item_id: 3, produto: 'Ovo', und: 'UND', custo: 0.5 }, { item_id: 4, produto: 'Camarão', und: 'KG', custo: 60 }];

(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  async function abrir(app, { w = 360, h = 780, cargo = 'mestre', modo = 'novo', cai = false, tema = {} } = {}) {
    const cel = w < 1000;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: cel, hasTouch: cel, timezoneId: 'America/Sao_Paulo' });
    const est = { cai, grav: [], lidas: 0 };
    await ctx.route(/^https?:/, r => /supabase-js/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: LIB }) : r.abort());
    await ctx.route('**/rest/v1/**', r => { const q = r.request(), u = q.url(), j = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (q.method() !== 'GET') est.grav.push(q.method() + ' ' + u);
      if (/gn_fichas_tecnicas/.test(u)) { est.lidas++; if (est.cai) return r.abort(); return j(FICHAS); }
      return j(/gn_fichas_vinculos/.test(u) ? VINC : /gn_catalogo\?/.test(u) && /und_por_caixa/.test(u) ? CAT : []); });
    await ctx.addInitScript(([m, c, tm]) => { localStorage.setItem('gn_aviso_guia_v1', '1'); sessionStorage.setItem('gn_pedidos_dias_entrega_adiado', '1'); Object.keys(tm).forEach(k => localStorage.setItem(k, tm[k])); localStorage.setItem('gn_fichas_oficial', m); ['gn_pd_menu', 'gn_pd_pc', 'gn_lj_menu', 'gn_lj_pc'].forEach(k => localStorage.setItem(k, 'novo'));
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', cargo: c, loja: 'GERAL', ts: Date.now(), permissoes: { master: true, pedidos: true } })); }, [modo, cargo, tema]);
    const p = await ctx.newPage(); p.setDefaultTimeout(9000); const erros = []; p.on('pageerror', e => erros.push(String(e.message)));
    await p.goto('file://' + ARQ[app]);
    if (app === 'pedidos') {
      await p.waitForFunction(() => { try { return typeof setTab === 'function' && !!S.tab; } catch (e) { return false; } }, null, { timeout: 25000 });
      await p.addStyleTag({ content: '#splash,#login,#login-screen{display:none!important}' });
      await p.waitForFunction(() => document.getElementById('app').classList.contains('ativo') && !!document.querySelector('#content .pedido-bar, #content .filtro-input') && !document.querySelector('#content .spin'), null, { timeout: 20000 });
      await p.waitForTimeout(900); await p.evaluate(() => { const m = document.getElementById('modal-bg'); if (m) m.classList.remove('ativo'); return setTab('fichas'); });
    } else {
      await p.waitForFunction(() => { try { return typeof goTab === 'function' && typeof render === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
      await p.evaluate(c => { _notaFiscalPendenciasAtivas = []; _entregasVencidasAtivas = []; _barrisSemPendente = false; loja = 'PEDREIRA'; usuarioAtual = { nome: 'Teste', cargo: c, loja: 'GERAL' }; abasPermitidas = null; tab = 'fichas'; render(); }, cargo);
    }
    return { ctx, p, erros, est };
  }
  const txt = p => p.evaluate(() => (document.querySelector('.fx-oficial') || { innerText: '' }).innerText);
  const sobra = p => p.evaluate(() => { const r = document.querySelector('.fx-oficial').getBoundingClientRect(); return [Math.round(r.right) <= innerWidth, [...document.querySelectorAll('.fx-oficial *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length]; });

  await Promise.all(['pedidos', 'lojas'].map(async app => {
    const a = await abrir(app);
    await a.p.waitForSelector('.fx-oficial .fichas-item', { timeout: 10000 }).catch(() => {});
    if (!(await a.p.$('.fx-oficial'))) { check(app + ': a ficha oficial aparece (contraprova esperada no arquivo antigo)', false); await a.ctx.close(); return; }
    let t = await txt(a.p);
    check(app + ': mostra o cardápio oficial por categoria', /CUSCUZ DO TESTE/.test(t) && /NOVIDADES/.test(t), t);
    check(app + ': diz onde se corrige', /Painel › DRE › 📒 Fichas/.test(t), t.slice(0, 200));
    check(app + ': não tem mais criar, editar nem excluir', await a.p.evaluate(() => { const c = document.getElementById('content'); return !c.querySelector('#fCod,#btnSalvarFicha,#newInsNome,.fe-editar,.fe-confirmar,.fe-salvar') && !/Salvar Ficha|Nova Ficha|✏️|🗑/.test(c.innerText); }));
    await a.p.fill('.fx-oficial #fichas-busca', 'cuscuz'); await a.p.waitForTimeout(500);
    t = await txt(a.p); check(app + ': a busca filtra', /CUSCUZ DO TESTE/.test(t) && !/LINGUIÇA/.test(t), t.slice(0, 300));
    await a.p.click('.fx-oficial .fichas-cab[data-num="1"]'); await a.p.waitForSelector('.fx-oficial .fx-t');
    t = await txt(a.p);
    check(app + ': a ficha traz quantidade em gramas, custo e CMV para o mestre', /300 g/.test(t) && /Custo do prato/.test(t) && /CMV/.test(t), t);
    check(app + ': nem o mestre edita por aqui', !(await a.p.$('.fx-oficial .fe-editar')) && !(await a.p.$('.fx-oficial .fe-confirmar')));
    await a.p.evaluate(x => x === 'pedidos' ? renderFichas() : render(), app); await a.p.waitForTimeout(200);
    check(app + ': o app redesenha e a ficha continua aberta', /Custo do prato/.test(await txt(a.p)) && a.est.lidas === 1, a.est.lidas);
    await a.p.click('.fx-oficial .fx-t .fe-sub'); await a.p.waitForTimeout(150);
    t = await txt(a.p); check(app + ': o ingrediente em vermelho abre a receita', /RECHEIO DE CAMARÃO/.test(t) && /Rendimento/i.test(t), t.slice(0, 200));
    await a.p.click('.fx-oficial .fx-volta'); await a.p.click('.fx-oficial .fx-volta'); await a.p.waitForTimeout(150);
    check(app + ': voltar devolve ao cardápio', /CUSCUZ DO TESTE/.test(await txt(a.p)) && !!(await a.p.$('.fx-oficial #fichas-busca')));
    check(app + ': nada é gravado em ficha nenhuma', !a.est.grav.some(u => /ficha/i.test(u)), a.est.grav);
    check(app + ': sem erro na página', !a.erros.filter(e => !/createClient|supabase/i.test(e)).length, a.erros);
    await a.ctx.close();

    for (const w of [320, 360, 412]) { const z = await abrir(app, { w }); await z.p.waitForSelector('.fx-oficial .fichas-item'); const s1 = await sobra(z.p); await z.p.click('.fx-oficial .fichas-cab[data-num="1"]'); await z.p.waitForTimeout(120); const s2 = await sobra(z.p);
      check(app + ': cabe em ' + w + ' px (lista e ficha)', s1[0] && !s1[1] && s2[0] && !s2[1], [s1, s2]); await z.ctx.close(); }

    const g = await abrir(app, { cargo: 'gerente' }); await g.p.waitForSelector('.fx-oficial .fichas-item');
    t = await txt(g.p); check(app + ': quem não é mestre/compras não vê preço nem CMV na lista', !/R\$|CMV|%/.test(t) && /3 itens/.test(t), t.slice(0, 400));
    await g.p.click('.fx-oficial .fichas-cab[data-num="1"]'); await g.p.waitForSelector('.fx-oficial .fx-t');
    t = await txt(g.p); check(app + ': …e na ficha vê só ingrediente e quantidade', /300 g/.test(t) && /2 un/.test(t) && !/R\$|CMV|custo|%/i.test(t), t);
    await g.p.click('.fx-oficial .fx-t .fe-sub'); await g.p.waitForTimeout(150); t = await txt(g.p);
    check(app + ': …na receita de produção vê quanto rende, sem custo', /Rende 2 kg/.test(t) && !/R\$|custo/i.test(t), t); await g.ctx.close();
    const cp = await abrir(app, { cargo: 'compras' }); await cp.p.waitForSelector('.fx-oficial .fichas-item'); check(app + ': compras vê o custo', /R\$/.test(await txt(cp.p))); await cp.ctx.close();

    const pc = await abrir(app, { w: 1366, h: 768 }); await pc.p.waitForSelector('.fx-oficial .fichas-item');
    const m = await pc.p.evaluate(() => { const r = document.querySelector('.fx-oficial').getBoundingClientRect(), i = document.querySelector('.fx-oficial .fichas-item').getBoundingClientRect(); return { larg: Math.round(r.width), item: Math.round(i.width), cabe: document.documentElement.scrollWidth <= innerWidth + 1 }; });
    check(app + ': no computador usa a largura, em três colunas', m.larg > 850 && m.item < m.larg / 2.6 && m.cabe, m); await pc.ctx.close();

    for (const tema of [{}, { gn_tema: 'escuro' }, { gn_tema: 'claro', gn_acabamento: 'metal' }, { gn_tema: 'escuro', gn_acabamento: 'metal' }]) {
      const z = await abrir(app, { tema }); await z.p.waitForSelector('.fx-oficial .fichas-item'); await z.p.click('.fx-oficial .fichas-cab[data-num="1"]'); await z.p.waitForTimeout(300);
      const ruim = (await z.p.evaluate(MEDIDOR)).filter(x => /[\p{L}\p{N}]/u.test(x.txt)), t2 = await txt(z.p);
      check(app + ': tudo se lê em ' + JSON.stringify(tema), /300 g/.test(t2) && !ruim.some(x => t2.includes(x.txt)), ruim.slice(0, 5)); await z.ctx.close(); }

    const q = await abrir(app, { cai: true }); await q.p.waitForSelector('.fx-of-erro', { timeout: 15000 }).catch(() => {});
    const avisou = !!(await q.p.$('.fx-of-erro')); q.est.cai = false; if (avisou) await q.p.click('.fx-of-erro button');
    await q.p.waitForSelector('.fx-oficial .fichas-item', { timeout: 8000 }).catch(() => {});
    check(app + ': sem rede avisa, e "Tentar de novo" abre', avisou && /CUSCUZ DO TESTE/.test(await txt(q.p)), { avisou }); await q.ctx.close();

    const v = await abrir(app, { modo: 'antigo' }); await v.p.waitForTimeout(300);
    check(app + ": 'antigo' devolve a tela de antes", await v.p.evaluate(() => !document.querySelector('.fx-oficial') && !!document.querySelector('#content #fCod'))); await v.ctx.close();
  }));
  const g = await abrir('lojas', { w: 1366, h: 768 });
  const ges = await g.p.evaluate(() => { goTab('gestao'); return document.getElementById('content').innerText; });
  check('lojas: Gestão fica só com os insumos, sem auditoria nem de-para da cópia antiga', /Insumos Customizados/i.test(ges) && !/Auditoria de Fichas|De-Para/i.test(ges), ges.slice(0, 300));
  await g.ctx.close();
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
