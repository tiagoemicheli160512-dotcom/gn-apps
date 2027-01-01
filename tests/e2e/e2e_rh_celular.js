// RH no celular: menu de 5 e uma linha por pessoa (gn-rh-celular.js, 01/01/2027).
// Pedido do Tiago: o jeito de Equipe, Escala e Banco nos outros apps; prévia aprovada com "Montar as quatro em ordem". Cobra:
//  - o menu leva a todas as abas de antes, com os mesmos selos, e respeita a permissão de cada um;
//  - Pessoas, Banco e Escala mostram os MESMOS números da tela antiga, só arrumados; a ficha da pessoa abre por cima como sempre;
//  - trocar de loja e buscar continuam; trocar entre Banco, Escala e Setores não busca de novo no servidor;
//  - nada passa da borda em 320, 360 e 412 px; "Voltar ao jeito antigo" volta; computador igual; nada é gravado.
// (a lista de admissões que o app já grava ao abrir, igual antes, não conta).
// Contraprova: contra o RH anterior (ARQ_RH=...) falha: não existe _rhCelular. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const { busca } = require('../fixtures/rh_dados');
const RH = process.env.ARQ_RH || CAMINHOS.pub('gn-rh.html'), FOTOS = process.env.GN_FOTOS;
const SB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, d) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && d !== undefined) console.log('      ' + JSON.stringify(d).slice(0, 700)); };
const ABAS = ['operacoes', 'auditoria', 'financeiro', 'comparativo', 'vencimentos', 'avarias', 'despesas', 'dossie', 'rh', 'ferias', 'admissoes', 'documentos', 'guia'];
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abrir(w, abas, modo) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: FOTOS ? 2 : 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: w < 768 });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
    const escritas = [], erros = [], leituras = [];
    await ctx.route(u => !/^file:/.test(u.href), r => r.abort());
    await ctx.route('**/rest/v1/**', r => { const q = r.request(); if (!/GET|HEAD/.test(q.method())) { if (!/gn_admissoes\?on_conflict/.test(q.url())) escritas.push(q.method() + ' ' + q.url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); }
      leituras.push(q.url()); const d = busca(q.url()), um = /pgrst\.object/.test(q.headers().accept || '');
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${d.length}/${d.length}` }, body: JSON.stringify(um ? d[0] || null : d) }); });
    await ctx.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }));
    await ctx.addInitScript(([a, m]) => { try { if (!localStorage.getItem('__t')) { localStorage.setItem('__t', '1'); localStorage.setItem('gn_rh_menu', m || 'novo'); localStorage.setItem('gn_rh_folha', 'novo'); } localStorage.setItem('gn_aviso_guia_v1', '1');
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', cargo: 'mestre', ts: Date.now(), permissoes: a ? { rh: true, rh_abas: a } : { rh: true } })); } catch (e) {}
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso{display:none!important}*{transition:none!important;animation:none!important}'; document.head.appendChild(s); }); }, [abas, modo]);
    const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + RH);
    await page.waitForFunction(() => { try { return !document.getElementById('app').classList.contains('hidden') && document.getElementById('content').children.length > 0 && !document.querySelector('#content .spin'); } catch (e) { return false; } }, null, { timeout: 15000 });
    await page.waitForTimeout(250); return { ctx, page, erros, escritas, leituras };
  }
  const pronta = async page => { await page.waitForFunction(() => !document.querySelector('#content .spin')); await page.waitForTimeout(80); };
  const foto = async (page, n) => { if (FOTOS) await page.screenshot({ path: FOTOS + '/' + n + '.png' }); };

  const velho = await abrir(390, null, 'antigo');
  if (!(await velho.page.evaluate(() => !!window._rhCelular))) { check('o RH do celular novo existe neste arquivo', false); console.log(`\n${ok} OK, ${falhou} falhou`); await browser.close(); process.exit(1); }
  const ler = async (page, t) => { await page.evaluate(t => setTab(t), t); await pronta(page); return page.evaluate(() => [...document.querySelectorAll('#content table.rh-table')].map(x => [...x.rows].map(r => [...r.cells].map(c => c.textContent.replace(/\s+/g, ' ').trim())))); };
  const antRh = await ler(velho.page, 'rh');
  check('jeito antigo: a fila de botões continua, sem o menu novo', await velho.page.evaluate(() => getComputedStyle(document.querySelector('.nav-bottom')).display !== 'none' && getComputedStyle(document.getElementById('rhm-nav')).display === 'none' && !document.querySelector('.rhm-lista')));
  await velho.page.tap('#rhm-volta'); await pronta(velho.page);
  check('"Jeito novo" liga o menu de 5', await velho.page.evaluate(() => document.body.classList.contains('rhm-on')) ); await velho.ctx.close();

  const { ctx, page, erros, escritas, leituras } = await abrir(390);
  check('cinco botões embaixo, todos à vista', await page.evaluate(() => { const b = [...document.querySelectorAll('#rhm-nav button')]; return b.length === 5 && b.every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height >= 44 && r.bottom <= innerHeight; }); }));
  await foto(page, 'rh-op');
  const viu = new Set(); for (const p of ['op', 'fin', 'desp', 'eq']) { await page.tap(`#rhm-nav [data-p=${p}]`); await pronta(page); viu.add(await page.evaluate(() => S.tab)); const n = await page.locator('#rhm-abas button').count(); for (let i = 0; i < n; i++) { await page.locator('#rhm-abas button').nth(i).tap(); await pronta(page); viu.add(await page.evaluate(() => S.tab)); } }
  await page.tap('#rhm-nav [data-p=mais]'); await foto(page, 'rh-mais'); await page.tap('#rhm-mais [data-m=guia]'); await pronta(page); viu.add(await page.evaluate(() => S.tab));
  check('todas as abas de antes são alcançadas', ABAS.every(a => viu.has(a)), ABAS.filter(a => !viu.has(a)));
  check('os selos de avaria e admissão passam para o menu', await page.evaluate(() => { const v = k => { const b = document.getElementById(k + '-badge'); return b.style.display === 'none' ? 0 : +b.textContent; }, s = p => +(document.querySelector(`#rhm-nav [data-p=${p}] i`) || { textContent: 0 }).textContent; return v('avarias') > 0 && v('admissoes') > 0 && s('fin') === v('avarias') && s('eq') === v('admissoes'); }));

  // Pessoas
  await page.evaluate(() => _rhCelular.ir('dossie')); await pronta(page); await foto(page, 'rh-pessoas');
  const d = await page.evaluate(() => [...document.querySelectorAll('#content .doss-card[data-rf=doss]')].map(c => ({ n: c.getAttribute('data-k'), t: c.querySelector('.rhm-oc').textContent, f: +c.querySelector('.doss-stat-val').textContent, alto: c.getBoundingClientRect().height })));
  check('Pessoas: uma linha por pessoa, quem tem mais falta primeiro', d.length === 8 && d.every((x, i) => x.alto < 90 && (!i || d[i - 1].f >= x.f)), d);
  check('o que aparece na linha é o que está na ficha', d.every(x => x.f ? x.t.includes(x.f + (x.f === 1 ? ' falta' : ' faltas')) : !/falta/.test(x.t)), d);
  await page.locator('#content .doss-hdr').nth(0).tap(); await page.waitForTimeout(150);
  check('tocar abre a ficha por cima, com os quadros de sempre', await page.evaluate(() => { const f = document.querySelector('#rh-folha.on .doss-stats'); return !!f && getComputedStyle(f).display !== 'none'; }) && (await page.textContent('#rh-folha .tit b')).trim() === d[0].n);
  await foto(page, 'rh-ficha'); await page.tap('#rh-folha [data-rhf="1"]'); await page.waitForTimeout(150);
  check('o › segue a ordem da lista', (await page.textContent('#rh-folha .tit b')).trim() === d[1].n); await page.tap('#rh-folha [data-rhf=x]'); await page.waitForTimeout(150);
  await page.selectOption('.rhm-loja select', { label: 'Caxias' }); await pronta(page);
  check('trocar a loja no botão troca a loja do app', await page.evaluate(() => S.dossLoja?.display === 'Caxias' || /Caxias/.test(document.querySelector('#content .sec-sub').textContent)) && await page.evaluate(() => { const s = document.querySelector('.rhm-loja select'); return s.options[s.selectedIndex].text; }) === 'Caxias');

  // Banco e Escala: mesmos números da tabela antiga
  await page.evaluate(() => _rhCelular.ir('rh', 'banco')); await pronta(page); await foto(page, 'rh-banco');
  const br = s => String(s).replace('−', '-').replace(',', '.').replace(/[^\d.+-]/g, ''), bh = antRh[0], iT = bh[0].indexOf('Total');
  const nv = await page.evaluate(() => [...document.querySelectorAll('[data-rhm-c=banco] .rhm-p')].map(p => [p.querySelector('b').textContent, p.querySelector('strong').childNodes[0].textContent, p.querySelector('div small').textContent]));
  const ant = bh.slice(1, -1).map(r => [r[0].replace(/⚠️/g, '').trim(), parseFloat(r[iT])]);
  check('Banco: mesmas pessoas e mesmos saldos', nv.length === ant.length && ant.every(a => { const x = nv.find(n => n[0] === a[0]); return x && Number(br(x[1]) || 0) === a[1]; }), [nv, ant]);
  check('Banco: do maior saldo para o menor, mês a mês embaixo', nv.every((x, i) => !i || Number(br(nv[i - 1][1]) || 0) >= Number(br(x[1]) || 0)) && nv.every(x => x[2].split(' · ').length === iT - 1));
  check('Banco: total da loja igual ao da tabela', Number(br(await page.textContent('[data-rhm-c=banco] .rhm-h strong'))) === parseFloat(bh[bh.length - 1][iT]));
  const lidas = leituras.length; await page.locator('#rhm-abas button', { hasText: 'Escala' }).tap(); await page.waitForTimeout(200); await foto(page, 'rh-escala');
  check('de Banco para Escala não busca de novo', leituras.length === lidas, leituras.slice(lidas));
  const es = antRh.find(t => t[0].includes('Seg')), ne = await page.evaluate(() => [...document.querySelectorAll('.rhm-e')].map(e => ({ n: e.querySelector('div').firstElementChild.firstElementChild.textContent.trim(), d: [...e.querySelectorAll('.day-pill')].map(x => x.textContent.trim()), h: e.querySelector('strong').childNodes[0].textContent })));
  check('Escala: 7 dias por pessoa, com a mesma situação da tabela', ne.length === es.length - 2 && ne.every((x, i) => x.d.length === 7 && es[i + 1][0].startsWith(x.n) && x.d.every((s, j) => es[i + 1][j + 1].startsWith(s))), [ne[0], es[1]]);
  check('só a parte escolhida aparece', await page.evaluate(() => [...document.querySelectorAll('[data-rhm-c]')].filter(e => e.offsetParent).every(e => e.getAttribute('data-rhm-c') === 'escala')));
  await page.locator('#rhm-abas button', { hasText: 'Setores' }).tap(); await page.waitForTimeout(80); check('Setores continua, com os relatórios', await page.locator('[data-rhm-c=setor]').isVisible());
  await page.locator('#rhm-abas button', { hasText: 'Banco' }).tap(); await page.fill('#rh-busca', 'ana'); await page.waitForTimeout(120);
  check('buscar continua filtrando', await page.locator('[data-rhm-c=banco] .rhm-p').count() === 1 && await page.evaluate(() => document.activeElement.id === 'rh-busca')); await page.fill('#rh-busca', '');
  await page.tap('#rhm-nav [data-p=op]'); await pronta(page); await page.tap('#rhm-nav [data-p=eq]'); await pronta(page); check('Equipe volta na última parte usada', await page.evaluate(() => S.tab === 'rh' && document.body.getAttribute('data-rhmv') === 'banco'));
  // voltar do celular fecha o Mais
  await page.tap('#rhm-nav [data-p=mais]'); await page.goBack().catch(() => {}); await page.waitForTimeout(150); check('o voltar do celular fecha o Mais e fica no RH', await page.evaluate(() => !document.getElementById('rhm-mais').classList.contains('on') && !!window._rhCelular));
  await page.evaluate(() => _rhCelular.ir('comparativo')); await pronta(page); check('Comparativo sem "R$ R$"', !/R\$\s*R\$/.test(await page.textContent('#content')));
  await page.evaluate(() => _rhCelular.ir('financeiro')); await pronta(page); await page.evaluate(() => { const t = document.querySelector('.rhm-f'); document.getElementById('content').scrollTop = t.closest('.card').offsetTop - 130; }); await foto(page, 'rh-fechamentos');
  check('Fechamentos: cada valor com nome', await page.evaluate(() => { const r = document.querySelector('.rhm-f tbody tr'); return ['Repique', 'iFood', 'Online'].every(n => [...r.cells].some(c => c.getAttribute('data-l') === n && c.offsetParent)); }));
  await page.evaluate(() => _rhCelular.ir('despesas')); await pronta(page); await foto(page, 'rh-despesas');
  check('Despesas: texto com margem dentro do cartão', await page.evaluate(() => [...document.querySelectorAll('#content>.card')].every(c => c.firstElementChild.getBoundingClientRect().left - c.getBoundingClientRect().left >= 10)));
  check('nada é gravado e nenhum erro', !escritas.length && !erros.length, [escritas, erros]);
  await page.tap('#rhm-nav [data-p=mais]'); await page.tap('#rhm-mais [data-m=antigo]'); await pronta(page);
  check('"Voltar ao jeito antigo" volta mesmo', await page.evaluate(() => !document.body.classList.contains('rhm-on') && localStorage.getItem('gn_rh_menu') === 'antigo' && !document.querySelector('.rhm-lista'))); await ctx.close();

  { const r = await abrir(390, ['financeiro', 'rh']); const t = await r.page.evaluate(() => [[...document.querySelectorAll('#rhm-nav button')].map(b => b.getAttribute('data-p')), S.tab]);
    check('quem só tem Financeiro e RH vê só isso', t[0].join() === 'fin,eq,mais', t); await r.page.tap('#rhm-nav [data-p=eq]'); await pronta(r.page);
    check('e em Equipe, só as abas liberadas', (await r.page.locator('#rhm-abas button').allTextContents()).map(x => x.replace(/\d/g, '')).join() === 'Banco,Escala,Setores,Admissões,Documentos', await r.page.locator('#rhm-abas button').allTextContents()); await r.ctx.close(); }

  await Promise.all([320, 360, 412].map(async w => { const r = await abrir(w), fora = [];
    for (const [t, v] of ABAS.flatMap(a => a === 'rh' ? [['rh', 'banco'], ['rh', 'escala'], ['rh', 'setor']] : [[a]])) { await r.page.evaluate(([t, v]) => t === 'guia' ? setTab('guia') : _rhCelular.ir(t, v), [t, v]); await pronta(r.page);
      fora.push(...await r.page.evaluate(k => { const c = document.getElementById('content'), F = []; if (c.scrollWidth > c.clientWidth + 1) F.push([k, 'tela', c.scrollWidth]);
        c.querySelectorAll('*').forEach(e => { const q = e.getBoundingClientRect(); if (!q.width || !q.height || q.right <= innerWidth + 1) return; if (!e.closest('.guia-field,svg')) F.push([k, e.tagName + '.' + e.className, Math.round(q.right)]); }); return F.slice(0, 3); }, t + (v || ''))); }
    check(w + ' px: nada passa da borda em nenhuma aba', !fora.length, fora.slice(0, 8)); check(w + ' px: sem erro', !r.erros.length, r.erros); await r.ctx.close(); }));
  { const r = await abrir(1000); check('no computador nada muda', await r.page.evaluate(() => !document.body.classList.contains('rhm-on') && !document.querySelector('.rhm-loja,.rhm-lista') && getComputedStyle(document.getElementById('rhm-nav')).display === 'none')); await r.ctx.close(); }
  await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
