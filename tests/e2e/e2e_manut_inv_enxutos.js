// Manutenção sem a aba Gastos e Inventário sem as abas vazias (02/01/2027, pente fino aprovado pelo
// dono). Medido no banco: gn_manut_gastos com 0 registros desde sempre; aba Inventário sem item em
// nenhuma loja; Marketing com quantidade só em duas. Cobra: some do menu de baixo, da fila, da barra
// lateral, da central e do guia; loja que TEM dado continua vendo; "Mostrar" abre as vazias; recebimento
// pendente nunca fica escondido; 'antigo' devolve. Celular e computador. Dados inventados.
const C = require('../_env'), http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const DIR = path.dirname(process.env.ARQ_INV || C.pub('gn-inventario.html'));
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const pat = (id, nome, q) => ({ id, catalogo_id: 'c-' + id, nome, setor: 'Salão', quantidade: q });
const M0 = { 'Cardápio': 0, 'Pano Grande': 0 };
const BANCO = { BANGU: { rev: 1, dados: { mkt: M0, patrimonio: [pat('a', 'Cadeira', 96), pat('b', 'Mesa', 22)] } },
  CAXIAS: { rev: 1, dados: { mkt: { 'Cardápio': 25 }, patrimonio: [pat('z', 'Coifa', 7)] } },
  BOULEVARD: { rev: 1, dados: { mkt: M0, items: [{ id: 'i1', nome: 'Sacola', setor: 'Salão', quantidade: 5, minimo: 0 }], patrimonio: [pat('y', 'Freezer', 2)] } },
  PEDREIRA: { rev: 1, dados: { mkt: M0, patrimonio: [], patrimonioTransferencias: [{ id: 't', tipo: 'mkt', origem: 'BANGU', destino: 'PEDREIRA', catalogo_id: 'Cardápio', item_nome: 'Cardápio', setor: 'Marketing', quantidade: 3, confirmado: false }] } } };
(async () => {
  const srv = http.createServer((q, a) => fs.readFile(path.join(DIR, path.basename(q.url.split('?')[0])), (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': /\.js/.test(q.url) ? 'text/javascript' : 'text/html; charset=utf-8' }); a.end(d); }));
  await new Promise(z => srv.listen(0, z));
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  async function abrir(app, { w = 360, modo = 'novo', loja = 'BANGU', mestre = true } = {}) {
    const cel = w < 1000, x = await b.newContext({ viewport: { width: w, height: 760 }, isMobile: cel, hasTouch: cel, serviceWorkers: 'block' });
    await x.route('**/*', r => r.request().url().startsWith('http://localhost') ? r.continue() : r.abort());
    await x.route('**/rest/v1/**', r => { const u = decodeURIComponent(r.request().url()), m = r.request().method(), j = c => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(c) });
      if (u.includes('gn_usuarios_publico')) return j([{ nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: {} }]);
      if (u.includes('gn_inventario_cloud') && m === 'GET') { const l = (/loja=eq\.([^&]+)/.exec(u) || [])[1]; return j((l ? [l] : Object.keys(BANCO)).filter(k => BANCO[k]).map(k => ({ loja: k, ...BANCO[k] }))); }
      return j([]); });
    await x.addInitScript(([modo, loja]) => { const g = (k, v) => localStorage.setItem(k, v); g('gn_session_v1', JSON.stringify({ id: 1, nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true }, ts: Date.now() }));
      ['gn_mn_enxuto', 'gn_iv_enxuto'].forEach(k => g(k, modo)); ['gn_mn_menu', 'gn_mn_pc', 'gn_iv_pc', 'gn_inv_lista', 'gn_mn_lista', 'gn_mn_folha'].forEach(k => g(k, 'novo')); g('gn_inv_loja_ativa', loja);
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#login,#gate-presenca,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gn-cracha-senha{display:none!important}'; document.head.appendChild(s); }); }, [modo, loja]);
    const p = await x.newPage(); p.erros = []; p.setDefaultTimeout(12000); p.on('pageerror', e => p.erros.push(e.message)); p.fim = () => x.close();
    await p.goto(`http://localhost:${srv.address().port}/gn-${app}.html`);
    if (app === 'inventario') { await p.waitForSelector('#app:not(.hidden)'); await p.waitForFunction(() => S.lido); await p.waitForTimeout(250); }
    else { await p.waitForFunction(() => { try { return typeof renderLista === 'function' && typeof setFiltro === 'function'; } catch (e) { return false; } });
      await p.evaluate(m => { S.itens = _manutItensAtuais([{ loja: 'PEDREIRA', data_operacao: new Date().toISOString().slice(0, 10), manutencao: [{ id: 1, tipo: 'Estrutura', descricao: 'Porta', setor: 'Salão', status: 'Pendente', prioridade: 'Normal', situacao: '', qtd: '', fotoBase64: '' }] }], []);
        S.usuario = m ? { nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } } : { nome: 'Ana', cargo: 'gerente', loja: 'PEDREIRA', permissoes: {} }; document.getElementById('app').classList.remove('hidden'); renderFiltros(); renderBotNav(); renderLista(); }, mestre); await p.waitForTimeout(250); }
    return p;
  }
  const visiveis = p => p.evaluate(() => [...document.querySelectorAll('button')].filter(e => e.offsetParent !== null).map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  const larg = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  const mede = async (w, onde) => {
    // ── Manutenção ──
    for (const mestre of [true, false]) { const p = await abrir('manutencao', { w, mestre }), v = await visiveis(p), quem = onde + ', ' + (mestre ? 'mestre' : 'loja');
      if (!(await p.evaluate(() => typeof _mnEnxuto === 'function'))) { check(quem + ': Manutenção enxuta (contraprova esperada no arquivo antigo)', false); await p.fim(); return; }
      check(quem + ': Gastos sai da Manutenção e Chamados, Visitas e Relatórios ficam', !v.some(x => /Gastos/.test(x)) && ['Chamados', 'Visitas', 'Relatórios'].every(k => v.some(x => x.includes(k))), v);
      const r = await p.evaluate(async () => { await setFiltro('Gastos'); const f = S.filtro; await setFiltro('Guia'); const g = document.getElementById('lista').innerText; return [f !== 'Gastos', !/04\s*Gastos|Registrar Novo Gasto/.test(g), /Visitas/.test(g)]; });
      check(quem + ': atalho antigo cai nos chamados e o guia não cita Gastos', r.every(Boolean), r);
      if (w < 768) check(quem + ': os botões do pé dividem a largura por igual', await p.evaluate(() => { const l = [...document.querySelectorAll('#mnm-menu button')].map(e => Math.round(e.getBoundingClientRect().width)); return l.length === 4 && Math.max(...l) - Math.min(...l) <= 1 && l[0] > 80; }));
      check(quem + ': Manutenção cabe e não dá erro', await larg(p) && !p.erros.filter(e => !/createClient|supabase/i.test(e)).length, p.erros); await p.fim(); }
    const ma = await abrir('manutencao', { w, modo: 'antigo' }); check(onde + ": 'antigo' devolve Gastos", (await visiveis(ma)).some(x => /Gastos/.test(x))); await ma.fim();
    // ── Inventário ──
    const abas = async p => (await visiveis(p)).filter(x => /^(📦|📣|📊|📜|🏛️)?\s*\d*\s*(Inventário|Marketing|Relatório|Auditoria|Patrimônio)\s*\d*$/.test(x)).map(x => x.replace(/[^A-Za-zÀ-ú]/g, '')).filter((x, i, l) => l.indexOf(x) === i).sort().join();
    const a = await abrir('inventario', { w }); let t = await abas(a);
    check(onde + ': Bangu (só patrimônio) fica com Patrimônio, Relatório e Auditoria', t === 'Auditoria,Patrimônio,Relatório', t);
    check(onde + ': o pé do Patrimônio diz o que está vazio', /Inventário e 📣 Marketing: nada lançado nesta loja/.test(await a.innerText('#app-content')));
    await a.evaluate(() => setTab('inventario')); check(onde + ': aba vazia por atalho cai no Patrimônio', await a.evaluate(() => S.tab === 'patrimonio' && /Cadeira/.test(document.getElementById('app-content').innerText)));
    await a.click('#iv-vazias button'); t = await abas(a); check(onde + ': "Mostrar" abre as duas para começar a usar', t === 'Auditoria,Inventário,Marketing,Patrimônio,Relatório' && !(await a.$('#iv-vazias')), t);
    await a.evaluate(() => setTab('marketing')); check(onde + ': e a tela abre', await a.evaluate(() => S.tab === 'marketing' && /Cardápio/.test(document.getElementById('app-content').innerText)));
    await a.evaluate(() => changeLojaAtiva('CAXIAS')); await a.waitForFunction(() => S.lido && S.lojaAtiva === 'CAXIAS'); await a.waitForTimeout(300); t = await abas(a);
    check(onde + ': Caxias tem Marketing lançado e continua vendo', t === 'Auditoria,Marketing,Patrimônio,Relatório', t);
    check(onde + ': Inventário cabe e não dá erro', await larg(a) && !a.erros.filter(e => !/createClient|supabase/i.test(e)).length, a.erros); await a.fim();
    const c2 = await abrir('inventario', { w, loja: 'BOULEVARD' }); t = await abas(c2); check(onde + ': loja com item no Inventário continua com a aba', /Inventário/.test(t) && !/Marketing/.test(t), t); await c2.fim();
    const c3 = await abrir('inventario', { w, loja: 'PEDREIRA' }); t = await abas(c3); check(onde + ': recebimento de marketing para confirmar não fica escondido', /Marketing/.test(t), t); await c3.fim();
    const c4 = await abrir('inventario', { w, modo: 'antigo' }); t = await abas(c4); check(onde + ": 'antigo' devolve as cinco", t === 'Auditoria,Inventário,Marketing,Patrimônio,Relatório' && !(await c4.$('#iv-vazias')), t); await c4.fim();
  };
  await Promise.all([mede(360, 'celular'), mede(1366, 'computador')]);
  await b.close(); srv.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
