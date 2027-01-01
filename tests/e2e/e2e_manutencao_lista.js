// Manutenção › Chamados no celular: uma linha por chamado (gn-manutencao-lista.js, 01/01/2027).
// Pedido do Tiago, prévia aprovada com "Montar as quatro em ordem". Cobra:
//  - filtros numa linha, um número só, urgentes e fora do prazo certos; nada passa da borda em 320, 360 e 412 px;
//  - TODOS os chamados pendentes estão na lista, urgente primeiro e depois o mais antigo, com os dias certos;
//  - a ficha abre por cima com foto, contato e três botões; um toque grava pelo salvarStatus de sempre, só naquele item;
//  - Resolvido pede dois toques; sem internet nada se perde e dá para tocar de novo; louça resolvida segue perguntando a reposição;
//  - com todas as lojas, cada loja abre e fecha; buscar, tipo e Resolvidos continuam; 'antigo' e computador como antes.
// Contraprova: contra a versão anterior (ARQ_MANUT=...) falha: não existe _mnLista. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html'), FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 700)); };
const PIX = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==', L = 'Utensílio / Louça';
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, o) {
    o = o || {}; let id = 1000; const M = (dia, descricao, tipo, x) => [dia, { id: id++, descricao, setor: 'Salão', tipo: tipo || 'Estrutura', status: 'Pendente', prioridade: 'Normal', ...(x || {}) }];
    const dados = { Bangu: [M('08', 'Piso solto na entrada do salão principal', '', { prioridade: 'Urgente', contato: 'Renata', fotoBase64: PIX }), M('21', 'Prato fundo', L, { qtd: 12 }), M('15', 'Câmara fria', 'Ar Condicionado', { status: 'Em andamento' }), M('29', 'Coifa barulhenta', 'Exaustor'), M('30', 'Lixeira quebrada', 'Outro'), M('28', 'Torneira pingando', '', { status: 'Resolvido', resolved_at: '2026-12-29T12:00:00Z' })],
      Caxias: [M('20', 'Mesa bamba'), M('27', 'Elevador parado', 'Elevador', { prioridade: 'Urgente' })] };
    const LIN = Object.entries(dados).flatMap(([loja, l]) => l.map(([d, m]) => ({ loja, data_operacao: '2026-12-' + d, manutencao: [m] })).filter(x => x.data_operacao < '2026-12-30').concat([{ loja, data_operacao: '2026-12-30', manutencao: l.map(x => ({ ...x[1] })) }])), gravou = [], erros = [], perguntas = []; let semRede = false;
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: FOTOS ? 2 : 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: w < 768 });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
    await ctx.addInitScript(l => { try { const s = (k, v) => localStorage.setItem(k, v); s('gn_mn_menu', 'novo'); s('gn_mn_folha', 'novo'); if (!localStorage.getItem('__t')) { s('__t', '1'); s('gn_mn_lista', l); } s('gn_aviso_guia_v1', '1'); } catch (e) {} 
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso{display:none!important}*{transition:none!important;animation:none!important}'; document.head.appendChild(s); }); }, o.modo || 'novo');
    await ctx.route(u => !/^file:/.test(u.href), r => r.abort());
    await ctx.route('**/rest/v1/**', r => { const q = r.request(), u = decodeURIComponent(q.url()), j = l => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(l) });
      const loja = (u.match(/loja=eq\.([^&]*)/) || [])[1], dia = (u.match(/data_operacao=eq\.([^&]*)/) || [])[1];
      if (/checklist_diario/.test(u) && dia) { if (semRede) return r.abort(); const l = LIN.find(x => x.loja === loja && x.data_operacao === dia); if (!l) return j([]); if (q.method() === 'PATCH') { const d = JSON.parse(q.postData()); gravou.push([loja, dia, d]); Object.assign(l, d); } return j([{ ...l, rev: 1 }]); }
      return j([]); });
    const page = await ctx.newPage(); page.setDefaultTimeout(7000); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => { perguntas.push(d.message()); d.dismiss(); });
    await page.goto('file://' + ARQ); await page.waitForFunction(() => { try { return typeof _manutItensAtuais === 'function' && window.gnManutFolha && window._mnMenuIr; } catch (e) { return false; } }, null, { timeout: 25000 });
    await page.evaluate(([rows, loja]) => { carregarDados = async () => {}; window.gnRpcCracha = async () => ({ ok: true, data: [] }); S.usuario = { nome: 'Teste', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; S.filtro = 'Todos'; S.lojaFiltro = loja; S.periodo = '30d';
      S.itens = _manutItensAtuais(rows, []); document.getElementById('login').style.display = 'none'; document.getElementById('app').classList.remove('hidden'); verificarNovos(S.itens); renderFiltros(); renderBotNav(); renderPendBadge(); renderLista(); }, [LIN, o.loja || 'Bangu']);
    await page.waitForTimeout(150); return { ctx, page, gravou, erros, perguntas, rede: v => { semRede = !v; } };
  }
  const linhas = p => p.evaluate(() => [...document.querySelectorAll('#lista .mnc-c:not(.rf-lugar)')].map(c => ({ n: c.querySelector('.m b').textContent, s: c.querySelector('.m small').textContent, d: c.querySelector('.d').textContent, h: c.getBoundingClientRect().height })));
  const naFolha = p => p.evaluate(() => { const f = document.querySelector('#mn-folha.on'); return f ? { t: f.querySelector('.tit b').textContent, on: [...f.querySelectorAll('.mnc-b button')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent).join(), sel: [...f.querySelectorAll('select,.btn-save')].some(e => e.offsetParent), foto: !!f.querySelector('.foto-thumb'), txt: f.textContent } : null; });
  const A = await abrir(390, { modo: 'antigo' });
  if (!(await A.page.evaluate(() => !!window._mnLista))) { check('a lista nova existe neste arquivo', false); console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(1); }
  check("'antigo' fica como antes", await A.page.evaluate(() => !document.body.classList.contains('mnc-on') && !document.querySelector('.mnc-c,.mnc-f') && document.querySelectorAll('#lista .icard').length === 5 && document.getElementById('loja-row').offsetHeight > 0));
  await A.page.tap('#mnm-menu [data-mnm=mais]'); await A.page.tap('#mnm-veu [data-mnm-lista=novo]'); await A.page.waitForTimeout(150); check('"Usar a lista nova" liga', await A.page.evaluate(() => document.querySelectorAll('#lista .mnc-c').length === 5)); await A.ctx.close();

  const { ctx, page: p, gravou, erros, perguntas, rede } = await abrir(390);
  if (FOTOS) await p.screenshot({ path: FOTOS + '/mn-lista.png' });
  const l = await linhas(p);
  check('todos os pendentes, urgente primeiro e depois o mais antigo', l.map(x => x.n.split(' ')[0]).join() === 'Piso,Câmara,Prato,Coifa,Lixeira', l);
  check('dias e atraso certos', l.map(x => x.d).join() === '22datrasado,15datrasado,9datrasado,1daberto,hojeaberto', l.map(x => x.d)); check('uma linha por chamado, com 44 px ou mais', l.every(x => x.h >= 44 && x.h < 100), l);
  check('um número só, com urgentes e fora do prazo', await p.evaluate(() => { const t = document.querySelector('.mnm-hero').textContent; return /^5/.test(t) && /1 urgente/.test(t) && /3 fora do prazo/.test(t) && !document.getElementById('pendBadge').offsetHeight && !document.getElementById('alertBanner').offsetHeight; }), await p.textContent('.mnm-hero'));
  check('loja, período e busca na mesma linha', await p.evaluate(() => { const r = [...document.querySelectorAll('.mnc-f select,#busca-input')].map(e => e.getBoundingClientRect()); return r.length === 3 && r.every(x => Math.abs(x.top - r[0].top) < 4 && x.height >= 44 && x.right <= innerWidth); }));
  check('a lista começa na primeira metade da tela', await p.evaluate(() => document.querySelector('.mnc-l').getBoundingClientRect().top < 440), await p.evaluate(() => document.querySelector('.mnc-l').getBoundingClientRect().top));
  await p.locator('#lista .mnc-c .rf-cab').nth(0).tap(); await p.waitForTimeout(150); if (FOTOS) await p.screenshot({ path: FOTOS + '/mn-ficha.png' });
  let f = await naFolha(p); check('a ficha abre por cima com foto, contato e os três botões', !!f && /^Piso/.test(f.t) && f.on === '⏳ Pendente' && !f.sel && f.foto && /Renata/.test(f.txt), f);
  await p.tap('#mn-folha [data-mnc-st="Em andamento"]'); await p.waitForTimeout(250); f = await naFolha(p);
  check('um toque em "Em andamento" grava só naquele chamado', gravou.length === 1 && gravou[0][0] === 'Bangu' && gravou[0][1] === '2026-12-30' && gravou[0][2].manutencao.map(m => m.status[0]).join('') === 'EPEPPR' && f && f.on === '🔄 Em andamento', [gravou, f]);
  await p.tap('#mn-folha [data-rhf="1"]'); await p.waitForTimeout(150); f = await naFolha(p); check('o › passa para o próximo da lista', f && /^Câmara/.test(f.t), f);
  await p.tap('#mn-folha [data-mnc-st=Resolvido]'); await p.waitForTimeout(150); check('Resolvido não grava no primeiro toque', gravou.length === 1 && /confirmar/.test(await p.textContent('#mn-folha [data-mnc-st=Resolvido]')));
  rede(false); await p.tap('#mn-folha [data-mnc-st=Resolvido]'); await p.waitForFunction(() => !document.querySelector('#mn-folha.on [data-mnc-st=Resolvido]').disabled, null, { timeout: 7000 }).catch(() => {}); f = await naFolha(p);
  check('sem internet: nada muda, a ficha fica e dá para tocar de novo', gravou.length === 1 && f && f.on === '🔄 Em andamento' && await p.evaluate(() => S.itens.find(m => /^Câmara/.test(m.descricao)).status === 'Em andamento' && !document.querySelector('#mn-folha.on [data-mnc-st=Resolvido]').disabled), f);
  rede(true); await p.tap('#mn-folha [data-mnc-st=Resolvido]'); await p.waitForTimeout(80); await p.tap('#mn-folha [data-mnc-st=Resolvido]'); await p.waitForTimeout(350);
  check('com internet: dois toques resolvem, a ficha fecha e o chamado sai da lista', gravou.length === 2 && gravou[1][2].manutencao.map(m => m.status[0]).join('') === 'EPRPPR' && !(await naFolha(p)) && (await linhas(p)).length === 4, [gravou.length, await linhas(p)]);
  await p.locator('#lista .mnc-c .rf-cab', { hasText: 'Prato fundo' }).tap(); await p.waitForTimeout(120); await p.tap('#mn-folha [data-mnc-st=Resolvido]'); await p.tap('#mn-folha [data-mnc-st=Resolvido]'); await p.waitForTimeout(350);
  check('louça resolvida segue perguntando quantas foram entregues', perguntas.length === 1 && /Quantas foram entregues/.test(perguntas[0]), perguntas);
  await p.locator('#lista .mnc-c .rf-cab').nth(1).tap(); await p.waitForTimeout(120); await p.goBack(); await p.waitForTimeout(200); check('o voltar do celular fecha a ficha e fica no app', !(await naFolha(p)) && await p.evaluate(() => !!window._mnLista && S.filtro === 'Todos'));
  await p.fill('#busca-input', 'coifa'); await p.waitForTimeout(80); check('buscar continua', (await linhas(p)).length === 1 && await p.evaluate(() => document.activeElement.id === 'busca-input')); await p.fill('#busca-input', '');
  await p.tap('.mnm-tipos [data-mnm-tipo=Outro]'); await p.waitForTimeout(80); check('os tipos continuam filtrando', (await linhas(p)).map(x => x.n).join() === 'Lixeira quebrada'); await p.tap('.mnm-tipos [data-mnm-tipo=Todos]');
  await p.locator('#lista [data-rf=res] .rf-cab').tap(); await p.waitForTimeout(150); check('Resolvidos abre como antes, com o status e o Salvar', await p.evaluate(() => { const g = document.querySelector('#mn-folha.on'); return !!g && g.querySelectorAll('.icard').length === 3 && !!g.querySelector('.btn-save').offsetParent; })); await p.goBack(); await p.waitForTimeout(150);
  await p.selectOption('.mnc-f [name=loja]', 'Todas'); await p.waitForTimeout(150); if (FOTOS) await p.screenshot({ path: FOTOS + '/mn-todas.png' });
  check('todas as lojas: uma linha por loja, com o número de cada uma', await p.evaluate(() => [...document.querySelectorAll('.mnc-g>button')].map(b => b.querySelector('b').firstChild.textContent + b.querySelector('strong').textContent).sort().join()) === 'Bangu3,Caxias2');
  await p.tap('[data-mnc-loja=Caxias]'); await p.waitForTimeout(80); check('tocar na loja abre os chamados dela', (await linhas(p)).map(x => x.n).join() === 'Elevador parado,Mesa bamba');
  await p.locator('#lista .mnc-c .rf-cab').nth(0).tap(); await p.waitForTimeout(150); f = await naFolha(p); check('e o chamado abre por cima', f && f.t === 'Elevador parado'); await p.goBack(); await p.waitForTimeout(120);
  check('nenhum erro', !erros.length, erros); await ctx.close();
  await Promise.all([320, 360, 412].map(async w => { const r = await abrir(w), fora = []; for (const [f, loja] of [['Todos', 'Bangu'], ['Todos', 'Todas'], ['Visitas', 'Bangu'], ['Gastos', 'Norte Shopping'], ['Relatórios', 'Bangu'], ['Auditoria', 'Bangu'], ['ficha', 'Bangu']]) { await r.page.evaluate(async ([f, loja]) => { await setLojaFiltro(loja); await setFiltro(f === 'ficha' ? 'Todos' : f); if (f === 'ficha') document.querySelector('#lista .mnc-c .rf-cab').click(); }, [f, loja]); await r.page.waitForTimeout(120);
      fora.push(...await r.page.evaluate(f => [...document.querySelectorAll('#filtros-wrap *,.mnm-topo *,.mnc-l *,.mnc-g *,#mn-folha.on *')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.height && q.right > innerWidth + 1; }).map(e => f + ' ' + e.tagName + '.' + e.className).slice(0, 3).concat(document.documentElement.scrollWidth > innerWidth ? [f + ' tela'] : []), f)); }
    check(w + ' px: nada passa da borda', !fora.length, fora); check(w + ' px: sem erro', !r.erros.length, r.erros); await r.ctx.close(); }));
  const C = await abrir(1000); check('no computador nada muda', await C.page.evaluate(() => !document.body.classList.contains('mnc-on') && !document.querySelector('.mnc-c') && document.querySelector('#loja-row').offsetHeight > 0)); await C.ctx.close();
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
