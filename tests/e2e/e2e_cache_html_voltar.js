// 11/12/2026 — HTML com "no-cache" (revalida) em vez de "no-store" (baixa tudo de novo).
// Sem navegador. Garante as três coisas que deixam a troca segura:
//   1. os .html revalidam a cada abertura (deploy novo chega na hora) e não são mais no-store;
//   2. o service worker continua sem interceptar fetch (não existe cópia velha servida por ele);
//   3. voltar pelo botão do celular com a página restaurada da memória (bfcache) RECARREGA —
//      igual ao comportamento de antes, quando o no-store impedia o bfcache — e só nesse caso.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const CAMINHOS = require('../_env');
const PUB = path.dirname(CAMINHOS.pub('gn-home.html'));
const RAIZ = path.resolve(PUB, '..');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra))); c ? ok++ : falhou++; };

const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8'));
const regraHtml = (cfg.headers || []).find(h => h.source === '/:path*.html');
const cc = regraHtml && (regraHtml.headers.find(x => x.key.toLowerCase() === 'cache-control') || {}).value || '';
check('regra dos .html existe', !!regraHtml);
check('.html revalida a cada abertura (no-cache)', /\bno-cache\b/.test(cc), cc);
check('.html não é mais no-store', !/\bno-store\b/.test(cc), cc);
const regraSw = (cfg.headers || []).find(h => h.source === '/sw.js');
const ccSw = regraSw && (regraSw.headers.find(x => x.key.toLowerCase() === 'cache-control') || {}).value || '';
check('sw.js continua no-store (atualização do service worker imediata)', /\bno-store\b/.test(ccSw), ccSw);

const sw = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8');
check("service worker não intercepta 'fetch' (nenhuma cópia velha servida por ele)", !/addEventListener\(\s*['"]fetch['"]/.test(sw));

// Todo app que vai pra loja carrega gn-lojas-config.js — é ele que segura o "voltar".
const apps = fs.readdirSync(PUB).filter(f => /^gn-.*\.html$/.test(f) && !/^_base_/.test(f));
const semCfg = apps.filter(f => !/<script[^>]+src=["'][^"']*gn-lojas-config\.js/.test(fs.readFileSync(path.join(PUB, f), 'utf8')));
check(`todos os apps carregam gn-lojas-config.js (${apps.length} apps)`, semCfg.length === 0 && apps.length >= 10, semCfg);

// Roda o gn-lojas-config.js num window de mentira e dispara o pageshow.
let recargas = 0; const ouvintes = {};
const win = {
  addEventListener: (t, f) => { (ouvintes[t] = ouvintes[t] || []).push(f); },
  removeEventListener: () => {}, dispatchEvent: () => true,
  location: { reload: () => { recargas++; }, href: 'https://x/gn-lojas.html', search: '' },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  navigator: { userAgent: 'node' },
  fetch: () => new Promise(() => {}),
  setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
  console,
};
win.window = win; win.self = win;
win.document = { addEventListener: () => {}, readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {} }), body: { appendChild: () => {} }, head: { appendChild: () => {} } };
let carregou = true, erro = null;
try { vm.runInNewContext(fs.readFileSync(path.join(PUB, 'gn-lojas-config.js'), 'utf8'), win); } catch (e) { carregou = false; erro = String(e); }
check('gn-lojas-config.js carrega fora do navegador (para o teste)', carregou, erro);
const ps = ouvintes.pageshow || [];
check('há um ouvinte de pageshow', ps.length >= 1);
ps.forEach(f => f({ persisted: false }));
check('abertura normal (persisted=false) NÃO recarrega — sem laço', recargas === 0, recargas);
ps.forEach(f => f({ persisted: true }));
check('voltou da memória (persisted=true) recarrega uma vez', recargas === 1, recargas);

console.log(`\n${ok} OK, ${falhou} falhou`);
process.exit(falhou ? 1 : 0);
