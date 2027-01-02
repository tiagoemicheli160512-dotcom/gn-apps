// Painel sem abas repetidas (01/01/2027, pente fino do dono: "sem repetição").
//   · DRE: 🍽️ CMV junta "Esperado × real", "Por prato" (era 🏷️ Custo e CMV) e "Compras por loja" (veio da
//     Gorjetas Mestra); Operação: 🔒 Bloqueios junta "Quem travou" e "O que melhorou" (era 📈 Efeito);
//   · os ids antigos continuam abrindo a mesma tela, com a aba mãe e o grupo certos acesos;
//   · compras ÷ venda: a conta da Mestra, só notas da própria loja, pela data da nota; leitura que falha
//     não vira zero; Vendidos manda Coca e chopp × estoque para o Acompanhamento (e guarda a semana em andamento);
//   · gn_painel_enxuto = 'antigo' devolve as abas; celular e computador, sem rolar de lado nem erro.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const nota = (data, v) => ({ qtd: 2, custoUnit: v / 2, dataNF: data });
// Semana 21 a 27/12/2026. A linha de São Gonçalo guarda cópia velha das notas da Caxias: não conta.
const NOTAS = [
  { loja: 'BANGU', entradasAll: { 'BANGU|2026-12-21': [nota('2026-12-22', 3000), nota('2026-12-28', 9999)] } },
  { loja: 'CAXIAS', entradasAll: { 'CAXIAS|2026-12-21': [nota('2026-12-27', 4000)], 'BANGU|2026-12-21': [nota('2026-12-22', 777)] } },
  { loja: 'SÃO GONÇALO', entradasAll: { 'CAXIAS|2026-12-21': [nota('2026-12-23', 5000)], 'SÃO GONÇALO|2026-12-21': [nota('2026-12-23', 1000)] } },
];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const abrir = async (largura, chaves) => {
    let quebra = false;
    const ctx = await browser.newContext({ viewport: { width: largura, height: 900 }, isMobile: largura < 768, hasTouch: largura < 768, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-30T10:00:00');
    await ctx.addInitScript(c => { try { Object.entries(c).forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) {} }, Object.assign({ gn_painel_enxuto: 'novo' }, chaves));
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()), j = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (r.request().method() !== 'GET') return j([]);
      if (/gn_lojas\?select=loja,entradasAll/.test(u)) return quebra ? r.fulfill({ status: 500, body: '{}' }) : j(NOTAS);
      if (/checklist_diario/.test(u) && /select=loja,venda_salao,venda_delivery&/.test(u)) {
        const de = (u.match(/data_operacao=gte\.([\d-]+)/) || [])[1];
        return j(de === '2026-12-21' ? [{ loja: 'Bangu', venda_salao: 8000, venda_delivery: 2000 }, { loja: 'Caxias', venda_salao: '10000', venda_delivery: null }, { loja: 'Maglia', venda_salao: 99999, venda_delivery: 0 }] : []);
      }
      return j([]);
    });
    const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
    await page.goto('file://' + HOME);
    await page.waitForFunction(() => { try { return typeof renderDashboard === 'function' && !!window.gnFichas && DASH_GRUPOS.length > 0; } catch (e) { return false; } }, null, { timeout: 25000 });
    await page.evaluate(() => {
      session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
      document.getElementById('home-screen').style.display = 'block'; document.getElementById('dash-section').style.display = 'block';
      _dashPer = 'sem'; _dashWoff = -1; renderDashboard();
    });
    return { ctx, page, erros, quebrar: v => { quebra = v; } };
  };
  const ir = async (p, t) => { await p.evaluate(x => _setDashTab(x), t); await p.waitForTimeout(150); };
  const ver = p => p.evaluate(() => ({ irmas: [...document.querySelectorAll('.dash-irmas button')].map(b => b.innerText.trim() + (b.getAttribute('aria-current') ? '*' : '')), on: [...document.querySelectorAll('.dash-wrap > :not(.pi-barra) .dash-tab.on')].map(b => b.innerText.trim()), grupo: (document.querySelector('.dash-grupo.on') || { dataset: {} }).dataset.grupo, larg: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 }));
  const tx = (p, s) => p.evaluate(x => ((document.querySelector(x) || {}).innerText || '').replace(/\s+/g, ' '), s);

  for (const [W, ch] of [[390, {}], [1366, { gn_painel_pc: 'novo' }]]) {
    const a = await abrir(W, ch), p = a.page, n = W + ' px: ';
    if (!(await p.evaluate(() => typeof _painelEnxuto === 'function'))) { console.log('FALHOU: as abas ainda são separadas (contraprova esperada — é novo)'); console.log('\n0 OK, 1 falhou'); await browser.close(); process.exit(1); }
    const abas = await p.evaluate(() => Object.fromEntries(DASH_GRUPOS.map(g => [g.g, g.abas.map(x => x[0])])));
    check(n + 'DRE tem 4 abas (DRE, Fichas, CMV, Estoque) e Operação perdeu o Efeito', abas.dre.join() === 'dre,fichas,cmvteo,estoque' && !abas.operacao.includes('efeito') && abas.operacao.includes('bloqueios'), abas);
    check(n + 'nenhum id repetido, e as seções da Operação têm exatamente as abas dela', await p.evaluate(() => { const g = DASH_GRUPOS.find(x => x.g === 'operacao'), s = g.secoes.flatMap(x => x[1]).sort().join(), t = DASH_GRUPOS.flatMap(x => x.abas.map(y => y[0])); return s === g.abas.map(x => x[0]).sort().join() && new Set(t).size === t.length; }));
    await ir(p, 'custo'); let v = await ver(p);
    check(n + "o id antigo 'custo' abre Por prato dentro de CMV, grupo DRE aceso", v.irmas.join('|') === 'Esperado × real|Por prato*|Compras por loja' && v.on.includes('🍽️ CMV') && v.grupo === 'dre' && !!(await p.$('#custo-painel, #custo-ph')), v);
    await p.click('[data-irma="cmvteo"]'); await p.waitForTimeout(100); v = await ver(p);
    check(n + 'um toque vai para Esperado × real', v.irmas[0].endsWith('*') && !!(await p.$('#cmvteo-painel')), v);
    await p.click('[data-irma="cmvcompras"]');
    await p.waitForFunction(() => /Lojas, da maior/.test((document.getElementById('cmvcompras-painel') || {}).innerText || ''), null, { timeout: 10000 });
    const rede = await tx(p, '.cc-rede'), lj = await tx(p, '.cc-lojas');
    // Bangu 3.000 ÷ 10.000 = 30%; Caxias 4.000 ÷ 10.000 = 40%; São Gonçalo 1.000 sem venda. Rede 8.000 ÷ 20.000.
    check(n + 'rede 40,0%: R$ 8.000 em notas ÷ R$ 20.000 (nota de 28/12, cópia de outra loja e Maglia fora)', /40,0%/.test(rede) && /R\$ 8\.000 em notas ÷ R\$ 20\.000/.test(rede), rede);
    check(n + 'por loja: Caxias 40,0%, Bangu 30,0%, São Gonçalo sem venda, nesta ordem', /^ ?Caxias comprou R\$ 4\.000 · vendeu R\$ 10\.000 40,0% Bangu .*30,0% São Gonçalo .*sem venda/.test(lj), lj);
    v = await ver(p); check(n + 'cabe na tela, com o seletor de período', v.larg && await p.evaluate(() => /Trimestre/.test(document.querySelector('.dash-wrap').innerText)), v);
    await ir(p, 'efeito'); v = await ver(p);
    check(n + "o id antigo 'efeito' abre O que melhorou dentro de Bloqueios", v.irmas.join('|') === 'Quem travou|O que melhorou*' && v.on.includes('🔒 Bloqueios') && v.grupo === 'operacao', v);
    await p.click('[data-irma="bloqueios"]'); await p.waitForTimeout(100); v = await ver(p);
    check(n + 'e volta para Quem travou', v.irmas[0] === 'Quem travou*', v);
    await ir(p, 'dre'); check(n + 'aba sem irmã não tem a barra', (await ver(p)).irmas.length === 0);
    check(n + 'voltar ao grupo Operação lembra a última parte usada', await p.evaluate(() => { _dashGrupoIr('operacao'); return _dashTab === 'bloqueios'; }));
    // Vendidos
    const vend = async off => p.evaluate(o => {
      _vendGerOff = o; _vendGerLoaded = true;
      const d = { vend: {}, barris: {}, estoque: { 37: { ini: 100, entAgora: 12, vendido: 20, rec: 12, fim: 80, saida: 32, dif: 12 } } };
      _vendGerData = { porLoja: {}, iniISO: '2026-12-21', fimISO: '2026-12-27', diasISO: [], cadastro: [], barrisFalhou: true, estoqueFalhou: true };
      window.__e = []; const f = _vendEstoqueHtml; _vendEstoqueHtml = (x, fe) => { window.__e.push(fe); return '<i class="tem-coca"></i>'; };
      _setDashTab('vendidos'); _vendEstoqueHtml = f; return { h: document.querySelector('.dash-wrap').innerText.replace(/\s+/g, ' ') };
    }, off);
    const ve = await vend(0);
    check(n + 'Vendidos, semana fechada: Coca e chopp × estoque viram um toque para o Acompanhamento', /Coca e chopp contra o estoque: ver no Acompanhamento/.test(ve.h) && !/Chopp × barris/.test(ve.h) && !/comparação do chopp fica de fora/.test(ve.h), ve.h.slice(0, 900));
    await p.click('#vend-ir-acomp'); check(n + 'e o toque abre o Acompanhamento', await p.evaluate(() => _dashTab === 'acomp'));
    if (W < 768) {
      a.quebrar(true); await p.evaluate(() => { window.gnCmvCompras._limpar(); _setDashTab('cmvcompras'); });
      await p.waitForFunction(() => /Não deu para carregar/.test((document.getElementById('cmvcompras-painel') || {}).innerText || ''), null, { timeout: 15000 });
      check(n + 'leitura que falha diz que falhou, não mostra zero', !/R\$ 0/.test(await tx(p, '#cmvcompras-painel')));
      await p.evaluate(() => { localStorage.setItem('gn_painel_enxuto', 'antigo'); _setDashTab('custo'); });
      const o = await p.evaluate(() => DASH_GRUPOS.find(g => g.g === 'dre').abas.map(x => x[1]).join());
      check("gn_painel_enxuto = 'antigo': as abas separadas de antes", o === '💰 DRE,📒 Fichas,🍽️ CMV teórico,🏷️ Custo e CMV,📦 Estoque' && !(await p.$('.dash-irmas')) && await p.evaluate(() => DASH_GRUPOS.some(g => g.abas.some(x => x[0] === 'efeito'))), o);
    }
    check(n + 'nenhum erro de JavaScript', a.erros.filter(e => !/createClient/.test(e)).length === 0, a.erros);
    await a.ctx.close();
  }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
