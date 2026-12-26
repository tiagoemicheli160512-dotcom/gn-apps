// Avaliações › "Equipe primeiro" no celular (layout 2027, escolhido em 20/12/2026, gn-aval-equipe.js).
// A tela inicial abre em "X de N em dia" + barra até os 50% + prazo, e uma chave Falta avaliar /
// Em dia / Fichas. Cada pessoa que falta tem Avaliar (formulário de sempre já com o nome) ou
// Continuar (rascunho dela). A conta é a do gn-aval-acesso.js (calcular).
//  - computador (≥ 768 px), gn_av_equipe = 'antigo', Maglia e falha da Escala ficam como antes.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const AVAL = CAMINHOS.pub('gn-avaliacoes.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };

const P = (nome, extra) => Object.assign({ nome, setor: 'Salão', inicio_contrato: '2024-01-10', dias: ['PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA'] }, extra || {});
// Conta: Ana, Beto, Caio, Duda (Eva novata, Fábio afastado, Gil desligado ficam fora).
const EQUIPE = [P('Ana Souza - garçonete'), P('Beto Lima', { setor: 'Cozinha' }), P('Caio Ramos'), P('Duda Alves'),
  P('Eva Nova', { inicio_contrato: '2026-12-01' }), P('Fábio Fora', { dias: Array(7).fill('AFASTAMENTO') }),
  P('Gil Saiu', { encerramento_data: '2026-12-10' })];
const AV = (id, colaborador, data, fin, extra) => Object.assign({ id, colaborador, data, criadaEm: data + 'T12:00:00.000Z', finalizada: fin, loja: 'CAXIAS', respostas: {}, criteriosSetor: [] }, extra || {});
const AVS = [AV('a1', 'Ana Souza - garçonete', '2026-12-01', true), AV('a2', 'Duda Alves', '2026-08-26', true), AV('a3', 'Beto Lima', '2026-12-19', false)];

(async () => { try {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async ({ largura, loja, com, falhar, avs }) => {
    const x = await browser.newContext({ viewport: { width: largura || 390, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-20T10:00:00');
    await x.addInitScript(([loja, com]) => { try {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Renata', cargo: 'gerente', loja, permissoes: { avaliacoes: true }, ts: Date.now() }));
      if (com) localStorage.removeItem('gn_av_equipe'); else localStorage.setItem('gn_av_equipe', 'antigo');
    } catch (e) {} }, [loja || 'CAXIAS', com !== false]);
    // As travas das OUTRAS regras (utensílios, sem lançamento, desperdício, vendidos, NF, validade, senha...) olham dados que
    // este cenário não monta e cobririam a tela. Elas têm suítes próprias; aqui saem da frente
    // para o toque de verdade chegar aos botões. A trava das Avaliações (gn-aval-bloqueio) fica.
    await x.addInitScript(() => { try {
      const por = () => { if (document.getElementById('t-sem-travas') || !(document.head || document.documentElement)) return;
        const st = document.createElement('style'); st.id = 't-sem-travas';
        st.textContent = '[id^="gn-"][id$="-bloqueio"]:not(#gn-aval-bloqueio),#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso{display:none!important;pointer-events:none!important}';
        (document.head || document.documentElement).appendChild(st); };
      por(); document.addEventListener('DOMContentLoaded', por);
    } catch (e) {} });
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    const pedidos = [];
    await x.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()); pedidos.push(u);
      const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/\/gn_comissoes\?.*select=w0:/.test(u)) return falhar ? json({ message: 'erro' }, 500) : json([{ w0: EQUIPE, w1: null, w2: null }]);
      if (/\/gn_avaliacoes_colab\?loja=eq\./.test(u)) return json([{ all_data: avs || AVS }]);
      // Loja com 25 utensílios cadastrados: a trava do mínimo de 20 (gn-utensilios-acesso.js) não cobre a tela.
      if (/\/gn_lojas\?.*select=all_data/.test(u)) return json([{ all_data: { utensilios_saldo: Object.fromEntries(Array.from({ length: 25 }, (_, i) => ['u' + i, 1])) } }]);
      return json([]);
    });
    const p = await x.newPage(); p.on('pageerror', e => erros.push(String(e)));
    p.on('dialog', d => d.accept());
    await p.goto('file://' + AVAL);
    await p.waitForTimeout(2500);
    return { p, x, pedidos };
  };
  const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  // Toque: tenta o clique de verdade; se o Playwright não conseguir, registra por quê e clica pelo DOM.
  const toca = async (p, sel) => {
    try { await p.click(sel, { timeout: 4000 }); }
    catch (e) {
      const diag = await p.evaluate(async s => { const el = document.querySelector(s); if (!el) return 'sem elemento';
        const r1 = el.getBoundingClientRect(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const r2 = el.getBoundingClientRect();
        const cs = getComputedStyle(el); const x = r2.left + r2.width / 2, y = r2.top + r2.height / 2; const topo = document.elementFromPoint(x, y);
        return { r1: [r1.x, r1.y, r1.width, r1.height].map(Math.round), r2: [r2.x, r2.y, r2.width, r2.height].map(Math.round), vis: cs.visibility, disp: cs.display, op: cs.opacity,
          anim: cs.animationName + '/' + cs.transition, conectado: el.isConnected, travas: [...document.querySelectorAll('[id$="-bloqueio"]')].map(b => b.id + ':' + getComputedStyle(b).display), estilo: !!document.getElementById('t-sem-travas'), topo: topo ? topo.tagName + '#' + topo.id + '.' + topo.className + ' ' + (topo.textContent || '').slice(0, 40) : null, dentro: !!(topo && (topo === el || el.contains(topo))) }; }, sel);
      check('toque de verdade em ' + sel, false, String(e.message || e).split('\n').slice(-4).join(' | ') + ' || ' + JSON.stringify(diag));
      await p.evaluate(s => { const el = document.querySelector(s); if (el) el.click(); }, sel); }
    await p.waitForTimeout(250);
  };

  // ── Celular, Caxias ──
  let { p, x } = await abrir({});
  check('abre na Equipe primeiro', await p.evaluate(() => !!document.getElementById('av-equipe')), (await txt(p)).slice(0, 300));
  const hero = await p.evaluate(() => (document.getElementById('av-eq-hero') || {}).innerText || '');
  const tam = await p.evaluate(() => { const n = document.querySelector('#av-eq-hero > div'); return n ? getComputedStyle(n).fontSize : null; });
  check('número grande do topo com tamanho certo (44px)', tam === '44px', tam);
  check('hero: 1 de 4 em dia, falta 1, prazo 16/01', /^1\s*de 4/.test(hero.trim()) && /Falta 1 para liberar os apps/.test(hero) && /16\/01/.test(hero), hero);
  const linhas = await p.evaluate(() => [...document.querySelectorAll('[data-av-pessoa]')].map(e => e.innerText.replace(/\s+/g, ' ')));
  check('3 pessoas faltam (novata, afastado e desligado fora)', linhas.length === 3 && !linhas.some(l => /Eva|Fábio|Gil/.test(l)), linhas);
  check('nunca avaliado primeiro, Duda com última nota', /nunca avaliado/.test(linhas[0]) && linhas.some(l => /Duda Alves/.test(l) && /última em 26\/08/.test(l)), linhas);
  check('Beto com rascunho: Continuar', linhas.some(l => /Beto Lima/.test(l) && /Continuar/.test(l)), linhas);
  check('novata avisada fora da conta', /1 novat/.test(await txt(p)));
  // largura
  const larg = await p.evaluate(() => document.documentElement.scrollWidth);
  check('cabe no celular', larg <= 391, larg);
  // Avaliar abre o formulário com o nome
  await p.evaluate(() => { const l = [...document.querySelectorAll('[data-av-pessoa]')].find(e => /Caio Ramos/.test(e.innerText)); [...l.querySelectorAll('button')].find(b => /Avaliar/.test(b.innerText)).click(); });
  await p.waitForTimeout(300);
  const form = await txt(p);
  check('Avaliar abre o formulário com o nome', !(await p.evaluate(() => !!document.getElementById('av-equipe'))) && /Caio Ramos/.test(form) && (await p.evaluate(() => (document.querySelector('#avt-form') || { dataset: {} }).dataset.q)) === '0', form.slice(0, 300));
  // Continuar abre o rascunho do Beto
  await p.evaluate(() => window._avIrPara && window._avIrPara('lista')); await p.waitForTimeout(300);
  await p.evaluate(() => { const l = [...document.querySelectorAll('[data-av-pessoa]')].find(e => /Beto Lima/.test(e.innerText)); [...l.querySelectorAll('button')].find(b => /Continuar/.test(b.innerText)).click(); });
  await p.waitForTimeout(300);
  const t2 = await txt(p);
  check('Continuar abre o rascunho do Beto', /Beto Lima/.test(t2) && !!(await p.evaluate(() => document.querySelector('#avt-form'))) && !(await p.evaluate(() => !!document.getElementById('av-equipe'))), t2.slice(0, 300));
  await p.evaluate(() => window._avIrPara && window._avIrPara('lista')); await p.waitForTimeout(300);
  // Em dia
  await toca(p, '[data-av-parte="dia"]');
  const dia = await txt(p);
  check('Em dia: Ana com Ver', /Ana Souza/.test(dia) && /Ver/.test(dia) && !/Caio Ramos/.test(dia), dia.slice(0, 400));
  // Fichas (26/12/2026): uma linha por pessoa no lugar de Feitas e Relatórios (e2e_aval_uma_pergunta.js)
  await toca(p, '[data-av-parte="feitas"]');
  const feitas = await txt(p);
  check('Fichas: busca, uma linha por pessoa e o rascunho à parte', await p.evaluate(() => !!document.getElementById('av-eq-feitas') && !!document.getElementById('avt-busca') && document.querySelectorAll('[data-avt-pessoa]').length === 2) && /Beto Lima.*Continuar/.test(feitas), feitas.slice(0, 400));
  check('+ Nova avaliação, e o relatório da loja dentro das fichas', await p.evaluate(() => !!document.getElementById('av-eq-nova') && !!document.getElementById('avt-rel-loja')) && !/Relatórios/.test(feitas));
  await toca(p, '#av-eq-nova');
  check('+ Nova avaliação abre formulário vazio', /Nova avaliação/.test(await txt(p)) && await p.evaluate(() => document.querySelector('#avt-form').dataset.q === '0' && document.getElementById('avt-comecar').disabled));
  await x.close();

  // ── Toda a equipe em dia ──
  ({ p, x } = await abrir({ avs: ['Ana Souza - garçonete', 'Beto Lima', 'Caio Ramos', 'Duda Alves'].map((n, i) => AV('t' + i, n, '2026-12-10', true)) }));
  const h2 = await p.evaluate(() => (document.getElementById('av-eq-hero') || {}).innerText || '');
  check('toda a equipe em dia', /^4\s*de 4/.test(h2.trim()) && /Toda a equipe está em dia/.test(h2), h2);
  await x.close();

  // ── Como antes ──
  for (const [nome, o] of [['gn_av_equipe = antigo', { com: false }], ['computador', { largura: 1280 }], ['Maglia', { loja: 'MAGLIA' }], ['Escala com erro', { falhar: true }]]) {
    ({ p, x } = await abrir(o));
    const t = await txt(p);
    check(nome + ': lista de sempre', await p.evaluate(() => !document.getElementById('av-equipe') && !!document.querySelector('input[placeholder*="Buscar colaborador"]')) && /Fechadas/.test(t), t.slice(0, 300));
    await x.close();
  }

  check('sem erro de script', !erros.length, erros);
  await browser.close();
  } catch (e) { check('suíte rodou até o fim', false, String(e && e.stack || e).slice(0, 700)); }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
