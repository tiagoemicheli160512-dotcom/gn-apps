// 👥 RH da loja › "Atenção primeiro" no celular (layout 2027, escolhido em 22/12/2026, gn-rh-loja.js).
// No celular a folha abre em "N pessoas pedem atenção" + quantas sem nada registrado pela
// gerência, e numa chave Atenção / Equipe / Números. Cada pessoa que pede atenção tem o botão
// Registrar à vista (sem crachá, pede a senha uma vez e abre o formulário de sempre).
// Roda o módulo numa página em branco (sem a Home, sem as travas) num Chromium de verdade, com
// toques de verdade e larguras de celular estreito (320 e 360 px).
//  - computador (≥ 768 px) e gn_rh_atencao = 'antigo' ficam como antes.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 700))); c ? ok++ : falhou++; };
const HOJE = '2026-12-10';

(async () => { try {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async ({ largura, antigo, cracha }) => {
    const x = await browser.newContext({ viewport: { width: largura || 390, height: 800 }, timezoneId: 'America/Sao_Paulo' });
    await x.addInitScript(a => { try { if (a) localStorage.setItem('gn_rh_atencao', 'antigo'); else localStorage.removeItem('gn_rh_atencao'); } catch (e) {} }, !!antigo);
    const p = await x.newPage(); p.on('pageerror', e => erros.push(String(e)));
    // Uma página http de mentira (localStorage precisa de origem; about:blank não tem).
    await x.route('http://gn.teste/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>' }));
    await p.goto('http://gn.teste/rh.html');
    for (const f of ['gn-comissoes-calendario.js', 'gn-avaliacoes-pesos.js', 'gn-rh-loja.js']) await p.addScriptTag({ path: CAMINHOS.pub(f) });
    await p.evaluate(async ({ hoje, cracha }) => {
      const jan = gnRhLoja.janela(window.COMISSOES_CAL, hoje);
      const D = { P: 'PRESENTE', F: 'FALTA', S: 'SUSPENSÃO', L: 'FOLGA' };
      const f = (nome, s) => ({ nome, setor: 'Salão', tipo: 'CLT / MENSALISTA', dias: s.split('').map(c => D[c]) });
      const row = {};
      jan.idxs.forEach((i, k) => {
        row['s' + i] = { funcs: [
          f('Ana Faltosa da Silva Pereira Nogueira', k >= 2 && k <= 5 ? 'FPPPPLL' : 'PPPPPLL'),
          f('Bia Suspensa', k === 3 ? 'PPSSPLL' : 'PPPPPLL'),
          f('Caio Tranquilo', 'PPPPPLL'), f('Duda Tranquila', 'PPPPPLL'), f('Edu Tranquilo', 'PPPPPLL')] };
      });
      window.__rpc = []; window.__ocorr = []; window.__cracha = !!cracha;
      const rpc = async (fn, args) => {
        window.__rpc.push(fn);
        if (fn === 'gn_rh_ocorrencias_listar') { window.__cracha = true; return { ok: true, data: window.__ocorr.slice() }; }
        if (fn === 'gn_rh_ocorrencia_salvar') { window.__ocorr.push({ id: 1 + window.__ocorr.length, funcionario: args.p_funcionario, data: args.p_data, tipo: args.p_tipo, minutos: args.p_minutos, texto: args.p_texto, criado_por_nome: 'Renata', pode_apagar: true }); return { ok: true, data: 1 }; }
        return { ok: true, data: true };
      };
      await gnRhLoja.abrir({ sess: { id: 7, nome: 'Renata', cargo: 'gerente', loja: 'CAXIAS' }, loja: 'CAXIAS', comKey: 'CAXIAS', nomeLoja: 'Caxias', sbUrl: 'x', headers: {}, hojeISO: hoje,
        fetchJson: async u => /gn_comissoes/.test(u) ? [row] : [{ all_data: [] }], rpc, temCracha: () => window.__cracha });
    }, { hoje: HOJE, cracha });
    return { p, x };
  };
  const txt = p => p.evaluate(() => (document.getElementById('gn-rh-loja') || document.body).innerText.replace(/\s+/g, ' '));
  // Tudo dentro da largura: a página não rola pro lado e nenhum botão sai da tela.
  const cabe = p => p.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const fora = [...document.querySelectorAll('#gn-rh-loja button, #gn-rh-loja input')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1); }).map(b => b.textContent.trim().slice(0, 30));
    const caixa = document.querySelector('#gn-rh-loja .rhl-caixa');
    return { w, sw: document.documentElement.scrollWidth, caixaSw: caixa ? caixa.scrollWidth : 0, caixaW: caixa ? caixa.clientWidth : 0, fora };
  });

  // ── Celular 360, sem crachá ──
  let { p, x } = await abrir({ largura: 360 });
  const hero = await p.evaluate(() => (document.getElementById('rhl-hero') || {}).innerText || '');
  check('abre em "2 pessoas pedem atenção"', /^2\s*pessoas pedem atenção/.test(hero.trim()), hero);
  check('sem crachá: oferece confirmar a senha, sem pedir sozinha', /Confirmar senha/.test(hero) && (await p.evaluate(() => window.__rpc.length)) === 0, hero);
  const linhas = await p.evaluate(() => [...document.querySelectorAll('.rhl-at')].map(e => e.innerText.replace(/\s+/g, ' ')));
  check('as 2 pessoas com motivo e Registrar', linhas.length === 2 && /Ana Faltosa/.test(linhas[0]) && /faltas/.test(linhas[0]) && /Bia Suspensa/.test(linhas[1]) && linhas.every(l => /Registrar/.test(l)), linhas);
  let m = await cabe(p);
  check('cabe em 360 px', m.sw <= m.w && m.caixaSw <= m.caixaW && !m.fora.length, m);
  // Registrar com toque de verdade: pede a senha (uma leitura com crachá) e abre o formulário
  await p.click('.rhl-at >> nth=0 >> .rhl-reg', { timeout: 5000 });
  await p.waitForSelector('.rhl-form[data-i] .rhl-f-tipo', { timeout: 5000 });
  check('Registrar abre o formulário de sempre na ficha', await p.evaluate(() => { const b = document.querySelector('.rhl-form[data-i]'); return b && b.style.display === 'block'; }));
  check('pediu a senha uma vez (uma leitura)', (await p.evaluate(() => window.__rpc.join())) === 'gn_rh_ocorrencias_listar', await p.evaluate(() => window.__rpc));
  await p.selectOption('.rhl-form[data-i] .rhl-f-tipo', 'conversa');
  await p.fill('.rhl-form[data-i] .rhl-f-txt', 'Conversamos sobre as faltas');
  await p.click('.rhl-form[data-i] .rhl-salvar', { timeout: 5000 });
  await p.waitForTimeout(300);
  const h2 = await p.evaluate(() => (document.getElementById('rhl-hero') || {}).innerText || '');
  check('salvou: a ficha mostra e o topo diz 1 sem registro', /Conversamos sobre as faltas/.test(await txt(p)) && /1 sem nada registrado/.test(h2), h2);
  // Equipe e busca
  await p.click('[data-rh-parte="equipe"]', { timeout: 5000 });
  check('Equipe: as 5 pessoas', (await p.evaluate(() => document.querySelectorAll('.rhl-lista .rhl-pessoa').length)) === 5);
  await p.fill('.rhl-busca', 'duda');
  check('busca filtra sem perder o campo', (await p.evaluate(() => document.querySelectorAll('.rhl-lista .rhl-pessoa').length)) === 1 && (await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('rhl-busca'))));
  await p.click('.rhl-lista .rhl-cab', { timeout: 5000 });
  check('ficha abre na Equipe', await p.evaluate(() => document.querySelector('.rhl-lista .rhl-ficha').style.display === ''));
  await p.click('[data-rh-parte="numeros"]', { timeout: 5000 });
  check('Números: 4 blocos', (await p.evaluate(() => document.querySelectorAll('.rhl-numeros2 > div').length)) === 4 && /4\s*faltas/.test(await txt(p)), await txt(p));
  await p.click('[data-rh-parte="atencao"]', { timeout: 5000 });
  check('volta para Atenção com o relatório dos casos críticos', (await p.evaluate(() => document.querySelectorAll('.rhl-at').length)) === 2 && /Relatório dos casos críticos/.test(await txt(p)));
  await x.close();

  // ── Celular 320, com crachá ──
  ({ p, x } = await abrir({ largura: 320, cracha: true }));
  const h3 = await p.evaluate(() => (document.getElementById('rhl-hero') || {}).innerText || '');
  check('com crachá: "Nenhuma tem nada registrado"', /Nenhuma tem nada registrado/.test(h3), h3);
  m = await cabe(p);
  check('cabe em 320 px (Atenção)', m.sw <= m.w && m.caixaSw <= m.caixaW && !m.fora.length, m);
  await p.click('.rhl-at >> nth=0 >> .rhl-cab', { timeout: 5000 });
  m = await cabe(p);
  check('cabe em 320 px com a ficha aberta', m.sw <= m.w && m.caixaSw <= m.caixaW && !m.fora.length, m);
  await p.click('[data-rh-parte="equipe"]', { timeout: 5000 });
  m = await cabe(p);
  check('cabe em 320 px (Equipe)', m.sw <= m.w && m.caixaSw <= m.caixaW && !m.fora.length, m);
  await x.close();

  // ── Como antes ──
  for (const [nome, o] of [['gn_rh_atencao = antigo', { antigo: true }], ['computador', { largura: 1024 }]]) {
    ({ p, x } = await abrir(o));
    const t = await txt(p);
    check(nome + ': tela de sempre', !(await p.evaluate(() => !!document.getElementById('rhl-hero'))) && /Pede atenção \(2\)/.test(t) && /Toda a equipe \(3\)/.test(t), t.slice(0, 300));
    await x.close();
  }

  check('sem erro de script', !erros.length, erros);
  await browser.close();
  } catch (e) { check('suíte rodou até o fim', false, String(e && e.stack || e).slice(0, 700)); }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
