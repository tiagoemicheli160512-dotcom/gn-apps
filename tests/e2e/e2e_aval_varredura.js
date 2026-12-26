// Avaliações: varredura de 25/12/2026. Fechar só com tudo respondido; avaliação fechada não volta a
// rascunho nem é reaproveitada ("Avaliar de novo" cria outra); ranking só na regra atual da nota, com a
// última de cada pessoa; relatório da loja sem rascunho/repetido/quem saiu; nomes da semana atual;
// "Todas as lojas" abre no ranking; faltas achadas pelo nome antigo; leituras pequenas.
// Contraprova: ARQ_AVAL=<html antigo> tem que falhar.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const fs = require('fs');
const AVAL = process.env.ARQ_AVAL || CAMINHOS.pub('gn-avaliacoes.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const dias = (o) => ['PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA'].map((d, i) => (o || {})[i] || d);
const F = (nome, extra) => Object.assign({ nome, setor: 'Salão', inicio_contrato: '2024-01-10', dias: dias() }, extra || {});
// Semana 50 = 21/12/2026. A 52 (futura) tem outra lista: não pode mandar nos nomes.
const ESCALA = {
  50: { funcs: [F('Ana Souza'), F('Beto Lima NOVO', { _nomesAnteriores: ['Beto Lima'] }), F('Caio Ramos'), F('Entrou Agora')] },
  47: { funcs: [F('Ana Souza'), F('Beto Lima', { dias: dias({ 1: 'FALTA' }) }), F('Caio Ramos')] },
  52: { funcs: [F('Ana Souza'), F('Só No Futuro')] } };
const C = (n) => Array(10).fill(n);
const AV = (id, colaborador, data, extra) => Object.assign({ id, loja: 'Caxias', colaborador, cargo: 'Caixa', avaliador: 'Rê', data, criadaEm: data, pontualidade: 5, uniforme: 5, criteriosSetor: C(5), autoavaliacao: '', planoAcao: '', finalizada: true }, extra || {});
const CAXIAS = [AV(1, 'Ana Souza', '2026-08-20'), AV(2, 'Ana Souza', '2026-12-10', { pontualidade: 4, uniforme: 4, criteriosSetor: C(4), faltasPeriodo: 0 }),
  AV(3, 'Caio Ramos', '2026-08-26'), AV(4, 'Saiu Faz Tempo', '2026-08-26'), AV(5, 'Caio Ramos', '2026-12-20', { finalizada: false, uniforme: 0 })];
const LINHAS = [{ loja: 'CAXIAS', all_data: CAXIAS }, { loja: 'BANGU', all_data: [AV(9, 'Zé', '2026-08-20')] },
  { loja: 'SÃO GONÇALO', all_data: [AV(7, 'Lu', '2026-12-14', { criteriosSetor: C(5), faltasPeriodo: 0 }), AV(6, 'Lu', '2026-12-01', { pontualidade: 1, uniforme: 1, criteriosSetor: C(1), faltasPeriodo: 0 })] }];

(async () => { try {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async ({ loja = 'CAXIAS', cargo = 'gerente', largura = 1280, semSessao } = {}) => {
    const x = await browser.newContext({ viewport: { width: largura, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-24T10:00:00');
    await x.addInitScript(([loja, cargo, sem]) => { try {
      if (!sem && !localStorage.getItem('gn_session_v1')) localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Renata', cargo, loja, permissoes: { avaliacoes: true, master: cargo === 'mestre' }, ts: Date.now() }));
      localStorage.setItem('gn_av_equipe', 'antigo');
      const por = () => { if (document.getElementById('t-sem') || !document.documentElement) return; const st = document.createElement('style'); st.id = 't-sem';
        st.textContent = '[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso,#gn-travas-mestre{display:none!important}'; document.documentElement.appendChild(st); };
      por(); document.addEventListener('DOMContentLoaded', por);
    } catch (e) {} }, [loja, cargo, !!semSessao]);
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    const banco = { linha: JSON.parse(JSON.stringify(CAXIAS)), v: 1 }, inteiras = [];
    await x.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url()), json = (b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/rpc\/verificar_login/.test(u)) return json([{ id: 7, nome: 'Renata', loja: 'CAXIAS', cargo: 'gerente', permissoes: { avaliacoes: true } }]);
      if (/\/gn_comissoes\?/.test(u)) {
        const sel = (u.match(/select=([^&]*)/) || [])[1] || '';
        if (sel === 'all_data') { inteiras.push(q.headers().referer + ' ' + u.slice(-60)); return json([{ all_data: ESCALA }]); }
        const o = {}; sel.split(',').forEach((c) => { const m = c.match(/^(\w+):all_data->"(\d+)"->funcs$/); if (m) o[m[1]] = (ESCALA[m[2]] || {}).funcs || null; });
        return json([o]);
      }
      if (/\/gn_avaliacoes_colab\?select=loja,all_data/.test(u)) return json(LINHAS);
      if (/\/gn_avaliacoes_colab/.test(u)) {
        if (q.method() === 'PATCH') { banco.linha = JSON.parse(q.postData()).all_data; banco.v++; return json([{ updated_at: 't' + banco.v }]); }
        return json([{ all_data: banco.linha, updated_at: 't' + banco.v }]);
      }
      return json([]);
    });
    const p = await x.newPage(); p.on('pageerror', e => erros.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto('file://' + AVAL); await p.waitForTimeout(1500);
    const t = { p, x, banco, inteiras,
      txt: () => p.evaluate(() => document.querySelector('#root').innerText.replace(/\s+/g, ' ')),
      botao: async (nome, i) => { const b = p.locator('#root button').filter({ hasText: nome }).nth(i || 0); if (!(await b.count())) return false; await b.evaluate(e => e.click()); await p.waitForTimeout(150); return true; },
      passo: async (n) => { for (let i = 0; i < n; i++) await t.botao('Próximo'); },
      cartao: async (nome, b) => { await p.evaluate(([nome, b]) => { const e = [...document.querySelectorAll('#root div')].filter(d => d.innerText.includes(nome) && [...d.querySelectorAll('button')].some(x => x.innerText === b)).pop(); const bt = e && [...e.querySelectorAll('button')].find(x => x.innerText === b); if (bt) bt.click(); }, [nome, b]); await p.waitForTimeout(200); } };
    return t;
  };

  // ── 1. Não fecha em branco ──
  let t = await abrir();
  const nomes = async () => t.p.evaluate(() => [...(document.querySelector('#root select') || { options: [] }).options].map(o => o.value).filter(Boolean));
  let s = await t.txt();
  check('aviso conta só a equipe atual', /1 de 4 da equipe em dia\. Falta avaliar 3/.test(s) && !/Saiu Faz Tempo.*Buscar/.test(s) && /Entrou Agora/.test(s), s.slice(0, 400));
  await t.botao('+ Nova');
  const ln = await nomes();
  check('nomes da semana atual, não da futura', ln.includes('Entrou Agora') && !ln.includes('Só No Futuro'), ln);
  await t.passo(13); s = await t.txt();
  check('passo final diz o que falta', /Faltam 4 coisas para finalizar/.test(s) && /nome do funcionário/.test(s), s.slice(0, 400));
  await t.botao('Finalizar'); await t.p.waitForTimeout(1800);
  check('em branco não fecha', !t.banco.linha.some(a => a.finalizada && !a.colaborador) && /Passo 1\/14/.test(await t.txt()), t.banco.linha.length);

  // ── Fecha com tudo; falta do nome antigo conta ──
  await t.p.locator('#root select').first().selectOption('Beto Lima NOVO', { timeout: 1500 }).catch(() => {});
  await t.p.locator('#root select').nth(1).selectOption('Caixa', { timeout: 1500 }).catch(() => {});
  await t.passo(1);
  await t.p.evaluate(() => { const b = [...document.querySelectorAll('#root button')].filter(x => /^5/.test(x.innerText)); b.forEach(x => x.click()); });
  for (let i = 0; i < 9; i++) { await t.passo(1); await t.p.evaluate(() => { const b = [...document.querySelectorAll('#root button')].find(x => /^5/.test(x.innerText)); if (b) b.click(); }); }
  await t.passo(3); s = await t.txt();
  check('falta só a pergunta 10', /Falta 1 coisa para finalizar/.test(s) && /pergunta 10 do setor/.test(s), s.slice(0, 300));
  await t.botao('Finalizar'); s = await t.txt();
  check('Finalizar leva à pergunta que falta', /Passo 12\/14/.test(s), s.slice(0, 200));
  await t.p.evaluate(() => { const b = [...document.querySelectorAll('#root button')].find(x => /^5/.test(x.innerText)); if (b) b.click(); });
  await t.passo(2); await t.botao('Finalizar'); await t.p.waitForTimeout(2000);
  const beto = t.banco.linha.find(a => a.colaborador === 'Beto Lima NOVO');
  check('completa fecha', !!beto && beto.finalizada === true, beto);
  check('falta dada com o nome antigo conta', !!beto && beto.faltasPeriodo === 1, beto && beto.faltasPeriodo);

  // ── 2 e 3. Fechada continua fechada; de novo = outra ──
  await t.cartao('10/12/2026', 'Editar'); s = await t.txt();
  check('fechada: aviso no lugar de nome e data', /já foi fechada/.test(s) && !(await t.p.$('#root input[type=date]')), s.slice(0, 300));
  await t.passo(13); s = await t.txt();
  check('fechada não tem Rascunho', !/Rascunho/.test(s) && /Salvar correção/.test(s), s.slice(-200));
  await t.botao(/Rascunho|Salvar correção/); await t.p.waitForTimeout(1800);
  check('fechada segue fechada, com as faltas de antes', (a => a.finalizada && a.faltasPeriodo === 0 && a.data === '2026-12-10')(t.banco.linha.find(a => a.id === 2)), t.banco.linha.find(a => a.id === 2));
  await t.cartao('10/12/2026', 'Editar'); await t.x.clock.setFixedTime(new Date('2026-12-24T10:05:00-03:00')); await t.botao('Avaliar de novo'); await t.p.waitForTimeout(200);
  await t.passo(1); await t.p.evaluate(() => { const b = [...document.querySelectorAll('#root button')].find(x => /^3/.test(x.innerText)); if (b) b.click(); }); await t.p.waitForTimeout(1800);
  const anas = t.banco.linha.filter(a => a.colaborador === 'Ana Souza');
  check('Avaliar de novo cria outra e guarda a anterior', anas.length === 3 && anas.some(a => a.id === 2 && a.finalizada && a.pontualidade === 4) && anas.some(a => !a.finalizada && a.data === '2026-12-24' && a.cargo === 'Caixa'), anas.map(a => [a.id, a.data, a.finalizada, a.pontualidade]));
  check('o app não baixa a Escala inteira (sobra só a da presença, igual em todos os apps)', t.inteiras.length <= 1, t.inteiras);
  await t.x.close();

  // ── 5, 6 e 7. Relatórios ──
  t = await abrir();
  await t.p.evaluate(() => window._avIrPara('relatorio')); await t.botao('Por Loja'); await t.p.waitForTimeout(200);
  const ta = () => t.p.evaluate(() => (document.querySelector('#root textarea') || {}).value || '');
  let r = await ta();
  check('loja: uma linha por pessoa, sem quem saiu', (r.match(/Ana Souza/g) || []).length === 1 && !/Saiu Faz Tempo/.test(r), r.slice(0, 700));
  check('loja: regra antiga à parte', /RANKING/.test(r) && /REGRA ANTIGA/.test(r) && r.indexOf('Caio Ramos') > r.indexOf('REGRA ANTIGA') && r.indexOf('Ana Souza') < r.indexOf('REGRA ANTIGA'), r.slice(0, 700));
  await t.botao('Evolução'); await t.p.locator('#root select').first().selectOption('Ana Souza'); await t.p.waitForTimeout(200); r = await ta();
  check('evolução não compara regras diferentes', /regra da nota mudou/.test(r) && !/pp/.test(r), r);
  await t.botao('Individual'); await t.p.locator('#root select').first().selectOption('Ana Souza'); await t.p.waitForTimeout(200); r = await ta();
  check('individual não inventa queda', !/Evolução/.test(r) && /regra antiga da nota/.test(r), r.slice(0, 500));
  await t.x.close();

  // ── 4 e 10. Todas as lojas ──
  t = await abrir({ loja: 'GERAL', cargo: 'mestre' }); await t.p.waitForTimeout(700); s = await t.txt();
  check('Todas as lojas abre no ranking, sem "+ Nova"', /Ranking das lojas/i.test(s) && !/\+ Nova/.test(s) && !/master/i.test(s), s.slice(0, 300));
  if (!/Ranking das lojas/i.test(s)) { await t.p.evaluate(() => window._avIrPara('mestre')); await t.p.waitForTimeout(700); s = await t.txt(); }
  check('ranking: Maglia fora', !/maglia/i.test(s), s.slice(0, 200));
  const cart = (n) => t.p.evaluate((n) => ((document.querySelector(`[data-av-loja="${n}"]`) || {}).innerText || '').replace(/\s+/g, ' '), n);
  const cx = await cart('Caxias'), sg = await cart('São Gonçalo'), bg = await cart('Bangu');
  check('ranking só com a regra atual', /60%/.test(cx) && /1 pessoa avaliada/.test(cx) && /1 só na antiga/.test(cx) === false && /2 só na antiga/.test(cx), cx);
  check('vale a última de cada pessoa', /100%/.test(sg) && /OURO/.test(sg), sg);
  check('só regra antiga = sem nota', /—/.test(bg) && !/%/.test(bg), bg);
  check('São Gonçalo na frente', s.indexOf('São Gonçalo') > 0 && s.indexOf('São Gonçalo') < s.indexOf('Caxias'), s.slice(0, 300));
  await t.botao('Por Cargo'); s = await t.txt();
  check('por cargo: texto certo', /2 avaliações/.test(s) && !/avaliaçãoões/.test(s), s.slice(0, 300));
  await t.botao('Ranking Lojas'); await t.p.evaluate(() => { const e = document.querySelector('[data-av-loja="Caxias"]'); if (e) e.click(); }); await t.p.waitForTimeout(700); s = await t.txt();
  check('tocar abre a loja', /Avaliações — Caxias/.test(s) && /\+ Nova/.test(s), s.slice(0, 200));
  await t.x.close();

  // ── Entrar com senha dentro do app: a loja é traduzida ──
  t = await abrir({ semSessao: true });
  await t.p.locator('#root input').nth(0).fill('Renata'); await t.p.locator('#root input').nth(1).fill('x'); await t.botao('Entrar'); await t.p.waitForTimeout(900);
  await t.botao('+ Nova'); await t.p.waitForTimeout(500);
  check('login com senha: lista de nomes aparece', (await nomes()).includes('Ana Souza'), await t.txt());
  await t.x.close();

  check('sem erro de script', !erros.length, erros);
  await browser.close();
  } catch (e) { check('suíte rodou até o fim', false, String(e && e.stack || e).slice(0, 700)); }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
