// 12/12/2026 — App Lojas: "🗑️ Resetar dados deste celular" dizia que a nuvem não era afetada,
// mas gravava all_data: {} na linha da loja. Em Itaquera isso apagou a contagem de 20
// utensílios e outros dados que só outros apps gravam naquela linha.
// Sem navegador: tira do gn-lojas.html a função do reset e roda com rede, armazenamento e
// confirmação falsos. Cobra: limpa o aparelho, recarrega, e NÃO faz nenhuma chamada ao banco.
const fs = require('fs');
const vm = require('vm');
const CAMINHOS = require('../_env');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra))); c ? ok++ : falhou++; };

const src = fs.readFileSync(CAMINHOS.pub('gn-lojas.html'), 'utf8');
const ini = src.indexOf('async function resetarDadosLocais() {');
const fim = src.indexOf('\n}\n', ini);
check('função do reset encontrada no gn-lojas.html', ini > 0 && fim > ini);
check('nenhum lugar do app grava all_data vazio numa loja', !/all_data\s*:\s*\{\s*\}\s*,/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
check('o botão continua prometendo que a nuvem não é afetada', /a nuvem não é afetada/.test(src) && /onclick="resetarDadosLocais\(\)"/.test(src));

async function rodar(confirma) {
  const bloco = src.slice(ini, fim + 2);
  const chamadas = [], avisos = [], perguntas = [];
  let recarregou = false;
  // As chaves guardadas são as propriedades do próprio objeto, como no navegador
  // (Object.keys(localStorage) devolve as chaves; removeItem não é enumerável).
  const ls = { gn_session_v1: '{}', gn_lojas_cache: '[1]', outra: 'x' };
  Object.defineProperty(ls, 'removeItem', { value: k => { delete ls[k]; }, enumerable: false });
  const ctx = {
    localStorage: ls,
    sessionStorage: { clear: () => { ctx._sessaoLimpa = true; } },
    Object,
    confirm: (m) => { perguntas.push(m); return confirma; },
    showToast: (m) => avisos.push(m),
    sbRequest: async (...a) => { chamadas.push(a); return []; },
    fetch: async (...a) => { chamadas.push(a); return { ok: true, json: async () => [] }; },
    setTimeout: (f) => f(),
    window: { location: { reload: () => { recarregou = true; } } },
    loja: 'Itaquera',
  };
  vm.createContext(ctx);
  vm.runInContext(bloco + '\nthis.__reset = resetarDadosLocais;', ctx);
  await ctx.__reset();
  return { chamadas, avisos, perguntas, recarregou, sobrou: Object.keys(ls), sessao: !!ctx._sessaoLimpa };
}

(async () => {
  if (ini > 0 && fim > ini) {
    const r = await rodar(true);
    check('confirmando: NÃO chama o banco (nada de zerar a loja na nuvem)', r.chamadas.length === 0, r.chamadas);
    check('apaga os dados deste celular', r.sobrou.length === 0 && r.sessao, r.sobrou);
    check('e recarrega o app (que baixa tudo da nuvem de novo)', r.recarregou);
    check('a pergunta diz que a nuvem não é apagada', /NÃO são apagados/.test(r.perguntas[0] || ''), r.perguntas);
    const n = await rodar(false);
    check('cancelando: não apaga nada nem recarrega', n.sobrou.length === 3 && !n.recarregou && n.chamadas.length === 0, n);
  }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
