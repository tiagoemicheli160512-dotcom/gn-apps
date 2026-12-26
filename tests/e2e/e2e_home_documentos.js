// Página Inicial › Documentos: até 26/12/2026 procurava "DOCS_BANGU" e o Check-list grava "DOCS_Bangu" —
// o cartão nunca mostrou um documento, em loja nenhuma. Aqui a chave é a que o próprio Check-list usa.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : '\n      ' + JSON.stringify(x))); c ? ok++ : falhou++; };

(async () => {
  const chk = fs.readFileSync(CAMINHOS.pub('gn-checklist.html'), 'utf8');
  check('o Check-list continua gravando em DOCS_ + nome da loja no Check-list', /\{loja:'DOCS_'\+LOJA, all_data:\{docs:_docs\}\}/.test(chk) && /LOJA ?= ?ANY_TO_CHK/.test(chk));
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const erros = []; page.on('pageerror', e => erros.push(e.message));
  await page.route(/^https?:/, r => r.abort());
  await page.goto('file://' + HOME);
  await page.waitForFunction(() => { try { return typeof _renderCarnesDocsHome === 'function' && GN_LOJAS.length > 0; } catch (e) { return false; } }, null, { timeout: 25000 });

  const abrir = (loja, docs, falha) => page.evaluate(async ({ loja, docs, falha }) => {
    const l = GN_LOJAS.find(x => x.userKey === loja), real = window.fetch, h = new Date();
    const dia = n => { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const J = (c, s) => new Response(JSON.stringify(c), { status: s || 200, headers: { 'content-type': 'application/json' } });
    window.fetch = async (u, o) => {
      u = decodeURIComponent(String((u && u.url) || u));
      if (!/loja=eq\.DOCS_/.test(u)) return J([]);
      if (falha) return J({ message: 'fora do ar' }, 500);
      return J(u.includes('loja=eq.DOCS_' + l.chkKey + '&') && docs ? [{ all_data: { docs: docs.map(([nome, n]) => ({ nome, venc: n === null ? '' : dia(n) })) } }] : []);
    };
    try {
      _carnesDocsHomeExpanded = true; const el = document.getElementById('carnes-docs-home-card'); el.innerHTML = '';
      await _renderCarnesDocsHome(true, { loja, cargo: 'gerente', nome: 'Teste' }, false);
      return { txt: el.textContent.replace(/\s+/g, ' '), acao: _carnesDocsHomeData && _carnesDocsHomeData.docsAlerta.length };
    } finally { window.fetch = real; }
  }, { loja, docs, falha });

  const docs = [['Coifa teste', -19], ['Vence hoje teste', 0], ['Ar teste', 1], ['Dez teste', 10], ['Onze teste', 11], ['Sem data teste', null], ['Ontem teste', -1]];
  const lojas = await page.evaluate(() => GN_LOJAS.filter(l => l.userKey !== 'MAGLIA').map(l => l.userKey));
  const ruins = [];
  for (const l of lojas) { const r = await abrir(l, docs); if (r.acao !== 5 || !/Coifa teste/.test(r.txt)) ruins.push(l); }
  check(`as ${lojas.length} lojas encontram os próprios documentos`, lojas.length >= 11 && !ruins.length, ruins);

  let r = await abrir('SÃO GONÇALO', docs);
  check('vencidos e a vencer contados separados', /2 documentos vencidos · 3 documentos vencendo/.test(r.txt), r.txt.slice(0, 300));
  check('ontem = vencido há 1 dia, hoje = vence hoje, amanhã = 1 dia', /Ontem teste.?🔴 VENCIDO há 1d/.test(r.txt) && /Vence hoje teste.?🔴 VENCE HOJE/.test(r.txt) && /Ar teste.?🟡 Vence em 1d/.test(r.txt), r.txt.slice(0, 400));
  check('10 dias entra; 11 dias e sem data ficam fora', /Dez teste/.test(r.txt) && !/Onze teste|Sem data teste/.test(r.txt));
  check('do mais vencido para o que falta mais', r.txt.indexOf('Coifa') < r.txt.indexOf('Ontem') && r.txt.indexOf('Ontem') < r.txt.indexOf('Vence hoje teste') && r.txt.indexOf('Ar teste') < r.txt.indexOf('Dez'));
  r = await abrir('BANGU', [['Coifa teste', -3]]); check('um só vencido: "1 documento vencido"', /1 documento vencido(?!s)/.test(r.txt) && !/vencendo/.test(r.txt), r.txt.slice(0, 200));
  r = await abrir('BANGU', [['Alvará', 200]]); check('tudo longe: nenhum vencendo', r.acao === 0 && /Nenhum documento vencendo/.test(r.txt));
  r = await abrir('ITAQUERA', null); check('loja sem documento com data: diz que falta preencher', r.acao === 0 && /Nenhum documento com data de vencimento/.test(r.txt), r.txt.slice(0, 300));
  r = await abrir('BANGU', docs, true); check('falha de leitura não vira "nenhum vencendo"', /Não consegui ler os documentos/.test(r.txt) && !/Nenhum documento/.test(r.txt), r.txt.slice(0, 300));
  r = await page.evaluate(async () => { await _renderCarnesDocsHome(true, { loja: 'MAGLIA' }, false); return document.getElementById('carnes-docs-home-card').innerHTML; });
  check('Maglia continua sem o cartão', r === '');
  const meus = erros.filter(e => /doc|carnes/i.test(e)); check('nenhum erro de JavaScript no cartão', !meus.length, meus);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.message); process.exit(1); });
