// Varredura do app Manutenção (25/12/2026): salvar tira da lista na hora, gerente vê a loja dele, louça abre no
// computador, conserto separado de louça, idade certa, relatório com todos os abertos e os resolvidos do período,
// alerta só do que é novo, auditoria pela loja do chamado, gasto com a data de hoje, download leve.
// Contraprova: ARQ_MANUT=<versão antiga> falha.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const MANUT = process.env.ARQ_MANUT ? require('path').resolve(process.env.ARQ_MANUT) : CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };
const HOJE = '2026-12-24';
let seq = 1000;
const M = (descricao, tipo, extra) => ({ id: seq++, descricao, setor: 'Salão', tipo: tipo || 'Estrutura', status: 'Pendente', ...(extra || {}) });
const L = 'Utensílio / Louça';
const ROWS = () => [
  { loja: 'Bangu', data_operacao: HOJE, manutencao: [M('Piso solto na entrada'), M('Prato fundo', L, { criado_em: '2026-12-13T11:14:12.749Z' }), M('Copo de suco', L)] },
  { loja: 'Campo Grande', data_operacao: '2026-11-30', manutencao: [M('Porta emperrada')] },
  { loja: 'Caxias', data_operacao: HOJE, manutencao: [M('Mesa bamba'), M('Mesa bamba')] },
];
const INICIOS = [
  { loja: 'Bangu', setor: 'Salão', tipo: 'Estrutura', desc: 'piso solto na entrada', ini: '2026-08-02', res: null },
  { loja: 'Bangu', setor: 'Salão', tipo: L, desc: 'prato fundo', ini: '2026-08-10', res: null },
  { loja: 'Caxias', setor: 'Salão', tipo: 'Estrutura', desc: 'mesa bamba', ini: '2026-12-20', res: null },
];
const RESOLVIDOS = [
  { loja: 'Bangu', setor: 'Copa', tipo: 'Outro', descricao: 'Liquidificador parado', n: 1, ini: '2026-11-17', res: '2026-12-18' },
  { loja: 'Bangu', setor: 'Copa', tipo: L, descricao: 'Copo refrigerante', n: 2, ini: '2026-10-10', res: '2026-10-20' },
];

async function abrir(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(ctx, o.hora || HOJE + 'T15:00:00');
  const perm = o.cargo === 'mestre' ? { master: true, manutencao: true } : { manutencao: true };
  await ctx.addInitScript(([loja, cargo, perm]) => {
    localStorage.setItem('gn_manut_v1', JSON.stringify({ id: 7, nome: 'Teste', cargo, loja, permissoes: perm, ts: Date.now() }));
    localStorage.setItem('gn_aviso_guia_v1', '1');
  }, [o.loja, o.cargo, perm]);
  const nuvem = { rows: ROWS(), pedidos: [], grav: [], corpo: [] };
  await ctx.route('**/rest/v1/**', r => {
    const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(); nuvem.pedidos.push(u);
    const dar = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (/gn_usuarios_publico/.test(u)) return dar([{ nome: 'Teste', cargo: o.cargo, loja: o.loja, permissoes: perm }]);
    if (/rpc\/gn_manut_chamados/.test(u)) {
      if (o.semRpc) return r.fulfill({ status: 404, body: '{}' });
      const l = JSON.parse(q.postData() || '{}').p_loja, f = a => a.filter(x => !l || x.loja === l);
      nuvem.corpo.push(l);
      return dar({ rows: f(nuvem.rows), inicios: f(INICIOS), resolvidos: f(RESOLVIDOS) });
    }
    if (/checklist_diario/.test(u)) {
      const loja = (u.match(/loja=eq\.([^&]+)/) || [])[1];
      if (m === 'PATCH') { nuvem.grav.push(JSON.parse(q.postData())); return dar([{ rev: 2 }]); }
      const rs = nuvem.rows.filter(x => !loja || x.loja === loja);
      return dar(/data_operacao=eq/.test(u) ? rs.map(x => ({ manutencao: x.manutencao, rev: 1 })) : rs);
    }
    if (/gn_manut_auditoria/.test(u) && m === 'POST') { nuvem.grav.push(JSON.parse(q.postData())); return r.fulfill({ status: 201, body: '' }); }
    if (/gn_lojas_status/.test(u)) return dar([{ loja_slug: 'campo_grande', ativa: false }]);
    return dar([]);
  });
  const page = await ctx.newPage(); page.on('dialog', d => d.dismiss());
  nuvem.erros = []; page.on('pageerror', e => nuvem.erros.push(String(e.message || e)));
  await page.goto('file://' + MANUT);
  await page.waitForFunction(() => { try { return S.usuario && /pendente/.test(document.getElementById('hdr-sub').textContent); } catch (e) { return false; } }, null, { timeout: 20000 });
  // a situação da loja vem do banco; aqui a Campo Grande está inativa
  await page.evaluate(() => { GN_LOJAS.find(l => l.chkKey === 'Campo Grande').inativa = true; });
  return { ctx, page, nuvem };
}
const rel = () => { const e = document.querySelectorAll('#lista .relat-summary-grid .relat-summary-val'); return [...e].slice(0, 4).map(x => x.textContent.trim()); };

async function mestre(browser) {
  const { ctx, page, nuvem } = await abrir(browser, { loja: 'GERAL', cargo: 'mestre' });
  const a = await page.evaluate(async () => {
    await carregarDados();
    const acha = t => S.itens.find(m => m.descricao === t) || {};
    return { sub: document.getElementById('hdr-sub').textContent, badge: document.getElementById('pendTxt').textContent,
      piso: acha('Piso solto na entrada')._data, prato: acha('Prato fundo')._data, copo: acha('Copo de suco')._data };
  });
  check('conserto e louça separados, sem a loja inativa', /5 pendentes \(3 consertos · 2 louças\)/.test(a.sub) && !/Campo Grande/.test(a.badge), a);
  check('idade certa: aberto desde agosto, não desde 30 dias atrás', a.piso === '2026-08-02', a);
  check('com a hora do lançamento gravada, vale ela (o texto antigo é outro prato)', a.prato === '2026-12-13', a);
  check('não baixa mais 30 dias de Check-list de todas as lojas', !nuvem.pedidos.some(u => /checklist_diario\?select=data_operacao,loja,manutencao/.test(u)), nuvem.pedidos.filter(u => /checklist_diario/.test(u)));
  const louca = await page.evaluate(async t => {
    const b = [...document.querySelectorAll('.sidebar-link')].find(x => x.dataset.sidebarTab === t); if (!b) return { b: false };
    b.click(); await new Promise(z => setTimeout(z, 100));
    return { b: true, vis: b.offsetHeight > 0, txt: document.getElementById('lista').innerText };
  }, L);
  check('computador: Utensílio / Louça abre pelo menu lateral', louca.b && louca.vis && /PENDENTES · 2/i.test(louca.txt), louca);
  const r = await page.evaluate(async rel => {
    const f = eval('(' + rel + ')'), o = {}; await setFiltro('Relatórios');
    for (const p of ['mes', '90d']) { await setPeriodo(p); o[p] = f(); o['t' + p] = gnManutPdf.opcoes(getItensChamados(), _relatorioOnde()).kpis.map(k => k.valor); }
    return o;
  }, rel.toString());
  check('relatório "Este mês": todos os 5 abertos e o resolvido do mês', r.mes[0] === '5' && r.mes[2] === '1', r.mes);
  check('PDF com o mesmo número: 3 de manutenção, 2 de utensílios, 1 resolvido', r.tmes.join() === '3,2,1', r.tmes);
  check('"3 meses": resolvidos que já saíram da lista (1 + 2 copos) e tempo médio', r['90d'][2] === '3' && r['90d'][3] === '17.0d', r['90d']);
  const novo = await page.evaluate(async () => {
    const b = document.getElementById('alertBanner'); fecharAlerta(); await setPeriodo('90d'); await carregarDados();
    return b.classList.contains('hidden');
  });
  check('trocar o período não dispara alarme', novo);
  // dia seguinte: a herança troca o id de todos e entra um item de verdade
  nuvem.rows.forEach(x => x.manutencao.forEach(m => { m.id += 5000; }));
  nuvem.rows[0].manutencao.push(M('Luz queimada'));
  const n1 = await page.evaluate(async () => { await carregarDados(); return document.getElementById('alertBanner').innerText; });
  check('id trocado não é novidade; um item novo = "1 nova manutenção pendente"', /1 nova manutenção pendente/.test(n1), n1);
  const s = await page.evaluate(async () => {
    await setPeriodo('30d'); await setFiltro('Estrutura');
    const m = S.itens.find(x => x.descricao === 'Piso solto na entrada'); S.lojasPendAbertas.add('Bangu'); renderLista();
    document.getElementById('sel-' + m.id).value = 'Resolvido'; await salvarStatus('Bangu', m._dataUltima, m.id);
    S.mostrarResolvidos = true; renderLista();
    return { st: m.status, sub: document.getElementById('hdr-sub').textContent, txt: document.getElementById('lista').innerText };
  });
  check('salvar Resolvido: sai dos pendentes na hora', s.st === 'Resolvido' && /^5 pendentes/.test(s.sub) && /Resolvidos · 1/i.test(s.txt), s);
  const aud = nuvem.grav.find(g => g.acao === 'ALTERAR_STATUS');
  check('auditoria guarda a loja e o setor do chamado', !!aud && aud.loja === 'Bangu' && aud.detalhes.setor === 'Salão', aud);
  check('gravou o status no Check-list', nuvem.grav.some(g => g.manutencao && g.manutencao.some(m => m.descricao === 'Piso solto na entrada' && m.status === 'Resolvido')));
  const sel = await page.evaluate(async () => {   // outro aparelho mudou: a tela mostra o novo, não o antigo
    const m = S.itens.find(x => x.descricao === 'Mesa bamba'); S.lojasPendAbertas.add('Caxias'); renderLista();
    m.status = 'Em andamento'; renderLista(); const a = document.getElementById('sel-' + m.id).value;
    document.getElementById('sel-' + m.id).value = 'Resolvido'; renderLista(); return [a, document.getElementById('sel-' + m.id).value];
  });
  check('status mudado em outro aparelho aparece; escolha ainda não salva fica', sel[0] === 'Em andamento' && sel[1] === 'Resolvido', sel);
  const hist = await page.evaluate(async () => { await setPeriodo('90d'); await setFiltro('Outro'); S.mostrarResolvidos = true; renderLista(); const c = document.querySelector('#lista .icard'); return { t: c && c.innerText, sel: c && c.querySelectorAll('select').length }; });
  check('resolvido do histórico é só leitura, com o dia', !!hist.t && /18\/12\/2026/.test(hist.t) && hist.sel === 0, hist);
  await page.evaluate(async () => { await setLojaFiltro('Bangu'); await setFiltro('Auditoria'); });
  check('auditoria filtrada acha também os registros antigos pelo detalhe', nuvem.pedidos.some(u => /gn_manut_auditoria.*or=\(loja\.eq\."Bangu",detalhes->>loja\.eq\."Bangu"\)/.test(u)));
  const ina = await page.evaluate(async () => { await setFiltro('Estrutura'); await setLojaFiltro('Campo Grande'); return document.getElementById('lista').innerText; });
  check('escolhendo a loja inativa, os chamados dela aparecem', /Porta emperrada/.test(ina), ina);
  check('mestre: sem erro de JavaScript', nuvem.erros.length === 0, nuvem.erros);
  await ctx.close();
}
async function gerente(browser) {
  const { ctx, page, nuvem } = await abrir(browser, { loja: 'BANGU', cargo: 'gerente', w: 360, hora: '2026-12-25T01:30:00' });
  const g = await page.evaluate(async () => {
    localStorage.removeItem('gn_mn_menu'); S.filtro = 'Todos'; renderBotNav(); renderLista();   // as suítes começam sem o menu
    const o = { sub: document.getElementById('hdr-sub').textContent, hero: (document.getElementById('mnm-topo') || {}).innerText, lojas: [...new Set(S.itens.map(m => m._loja))] };
    await setFiltro('Visitas'); S.gastosSuportado = true; S._gastoFormOpen = true; S.filtro = 'Gastos'; renderGastosPanel(); o.data = document.getElementById('gasto-data').value; return o;
  });
  check('gerente com login "BANGU" vê os chamados da Bangu, e só dela', /^3 pendentes/.test(g.sub) && g.lojas.join() === 'Bangu' && nuvem.corpo[0] === 'Bangu', g);
  check('celular: número grande diz conserto e louça', /1 conserto · 2 louças/.test(g.hero || ''), g.hero);
  check('visitas procuram a loja nas duas grafias', nuvem.pedidos.some(u => /gn_manut_visitas.*loja=in\.\("Bangu","BANGU"\)/.test(u)));
  check('gasto às 22h30 vem com a data de hoje', g.data === HOJE, g.data);
  check('gerente: sem erro de JavaScript', nuvem.erros.length === 0, nuvem.erros);
  await ctx.close();
}
async function semFuncao(browser) {
  const { ctx, page, nuvem } = await abrir(browser, { loja: 'GERAL', cargo: 'mestre', semRpc: true });
  const s = await page.evaluate(async () => { await carregarDados(); return document.getElementById('hdr-sub').textContent; });
  check('função do banco fora do ar: lê o Check-list como antes', /^5 pendentes/.test(s) && nuvem.pedidos.some(u => /checklist_diario/.test(u)), s);
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  for (const f of [mestre, gerente, semFuncao]) { try { await f(browser); } catch (e) { check(f.name + ' rodou até o fim', false, String(e.message).slice(0, 300)); } }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
