// 11/12/2026 — App Lojas: a puxada de 20 s (gn_lojas inteira, ≈14 MB de JSON) pula quando o
// app está em segundo plano e volta na hora quando ele volta pra frente.
// Sem navegador: tira do gn-lojas.html o bloco do polling e roda com relógio e documento falsos.
const fs = require('fs');
const vm = require('vm');
const CAMINHOS = require('../_env');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra))); c ? ok++ : falhou++; };

const src = fs.readFileSync(CAMINHOS.pub('gn-lojas.html'), 'utf8');
const ini = src.indexOf('const SB_POLL_MS');
const fim = src.indexOf("document.addEventListener('visibilitychange', _sbPollVoltouPraFrente);");
check('bloco do polling encontrado no gn-lojas.html', ini > 0 && fim > ini);
check('sbStartPolling continua sendo ligado na abertura do app', /\nsbStartPolling\(\);/.test(src));
if (ini > 0 && fim > ini) {
  const bloco = src.slice(ini, fim + "document.addEventListener('visibilitychange', _sbPollVoltouPraFrente);".length);
  let agora = 1000000, intervalo = null, puxadas = 0; const ouvintes = {};
  const ctx = {
    Date: { now: () => agora },
    document: { hidden: false, addEventListener: (t, f) => { (ouvintes[t] = ouvintes[t] || []).push(f); } },
    setInterval: (f, ms) => { intervalo = { f, ms }; return 1; },
    clearInterval: () => { intervalo = null; },
    sbPull: () => { puxadas++; },
    sbPollTimer: null,
  };
  vm.createContext(ctx);
  vm.runInContext('var sbPollTimer = null;\n' + bloco.replace(/\bconst SB_POLL_MS\b/, 'var SB_POLL_MS').replace(/\blet _sbUltimoPullPoll\b/, 'var _sbUltimoPullPoll') + '\nsbPollTimer = 1; sbStartPolling(); sbPollTimer = 1;', ctx);
  check('intervalo continua de 20 s', intervalo && intervalo.ms === 20000, intervalo && intervalo.ms);
  const vis = (ouvintes.visibilitychange || [])[0];
  check('ouve a troca de visibilidade', typeof vis === 'function');

  agora += 20000; intervalo.f();
  check('app na frente: puxa a cada 20 s, como antes', puxadas === 1, puxadas);

  ctx.document.hidden = true; agora += 20000; intervalo.f(); agora += 20000; intervalo.f();
  check('app em segundo plano: não puxa', puxadas === 1, puxadas);
  vis();
  check('esconder não puxa', puxadas === 1, puxadas);

  ctx.document.hidden = false; vis();
  check('voltou pra frente depois de 40 s: puxa na hora', puxadas === 2, puxadas);
  agora += 5000; ctx.document.hidden = true; vis(); ctx.document.hidden = false; vis();
  check('voltou depois de só 5 s: não repete a puxada', puxadas === 2, puxadas);
  agora += 20000; intervalo.f();
  check('e o ciclo normal segue', puxadas === 3, puxadas);
}
console.log(`\n${ok} OK, ${falhou} falhou`);
process.exit(falhou ? 1 : 0);
