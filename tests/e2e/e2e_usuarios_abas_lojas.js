// Usuários › abas do GN Lojas (10/12/2026). A tela conhecia 10 das 16 abas que o Lojas
// confere: Hortifruti, Vínculos, Notas, Barris, Avarias e Gestão não tinham caixinha, e
// desmarcar qualquer aba de alguém travava essas seis sem aviso. Hortifruti/Notas vêm sozinhas
// com Pedido/Entrega no Lojas (_abasComDerivadas) — aparecem marcadas e travadas e não são
// gravadas à parte, pra salvar um estoquista ([pedido, entrega]) sem mexer não mudar nada.
// O bloco "Estoque" (estoque_abas) não controlava nada e saiu.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_USUARIOS || CAMINHOS.pub('gn-usuarios.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };
const ord = a => (a || []).slice().sort().join(',');

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext();
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  await page.goto('file://' + ARQ);
  await CAMINHOS.esperarApp(page, ['ABAS_CONFIG', 'APP_KEYS'], ['renderizarPermissoes', 'coletarPermissoes']);

  // Lista que o próprio gn-lojas.html confere ao esconder/mostrar abas.
  const fs = require('fs');
  const lojasSrc = fs.readFileSync(CAMINHOS.pub('gn-lojas.html'), 'utf8');
  const m = lojasSrc.match(/if \(abasPermitidas\) \{\s*\[([^\]]+)\]\.forEach/);
  const reais = m ? m[1].split(',').map(x => x.trim().replace(/'/g, '')) : [];
  const tela = await page.evaluate(() => (ABAS_CONFIG.find(a => a.key === 'lojas') || { abas: [] }).abas.map(a => a.id));
  check('Usuários conhece todas as abas que o Lojas confere (' + reais.length + ')', reais.length >= 16 && ord(tela) === ord(reais), { tela, reais });

  const est = await page.evaluate(() => {
    renderizarPermissoes({ lojas: true, lojas_abas: ['pedido', 'entrega'] });
    const h = document.getElementById('aba-lojas-hortifruti'), n = document.getElementById('aba-lojas-notas');
    return { h: [h.checked, h.disabled], n: [n.checked, n.disabled], out: coletarPermissoes().lojas_abas ?? null };
  });
  check('estoquista [pedido, entrega]: Hortifruti e Notas aparecem marcadas e travadas (vêm junto)', est.h.join() === 'true,true' && est.n.join() === 'true,true', est);
  check('estoquista: salvar sem mexer grava exatamente [pedido, entrega]', ord(est.out) === 'entrega,pedido', est.out);

  const des = await page.evaluate(() => {
    renderizarPermissoes({ lojas: true, lojas_abas: ['pedido', 'entrega'] });
    const p = document.getElementById('aba-lojas-pedido'); p.checked = false; p.dispatchEvent(new Event('change'));
    const h = document.getElementById('aba-lojas-hortifruti');
    return { h: [h.checked, h.disabled], out: coletarPermissoes().lojas_abas ?? null };
  });
  check('desmarcar Pedido solta a Hortifruti (desmarcada, livre) e grava só [entrega]', des.h.join() === 'false,false' && ord(des.out) === 'entrega', des);

  const todas = await page.evaluate(() => { renderizarPermissoes({ lojas: true }); return coletarPermissoes().lojas_abas ?? null; });
  check('quem tem todas as abas (lista nula): salvar continua nulo', todas === null, todas);

  const umaMenos = await page.evaluate(() => { renderizarPermissoes({ lojas: true }); document.getElementById('aba-lojas-relatorio').checked = false; return coletarPermissoes().lojas_abas ?? null; });
  check('tirar só Relatório: Vínculos, Barris, Avarias, Notas e Hortifruti continuam liberadas', Array.isArray(umaMenos) && ['vinculos', 'barris', 'avarias', 'entrega', 'pedido'].every(a => umaMenos.includes(a)) && !umaMenos.includes('relatorio'), umaMenos);

  const est2 = await page.evaluate(() => ({ bloco: !!document.getElementById('abas-bloco-estoque'), linha: !!document.getElementById('perm-estoque'), fica: _permissoesForaDaTela({ estoque: 'admin', lojas: true }).estoque }));
  check('"Estoque" (sem leitor em app nenhum) saiu da tela, e o valor gravado continua no cadastro', !est2.bloco && !est2.linha && est2.fica === 'admin', est2);

  // Lojas › Usuários (modal próprio do app Lojas) usa a mesma lista.
  const mc = lojasSrc.match(/const LOJAS_TABS_CONFIG = \[([\s\S]*?)\];/);
  const cfg = mc ? [...mc[1].matchAll(/id:"([^"]+)"/g)].map(x => x[1]) : [];
  check('Lojas › Usuários também conhece as 16 abas', ord(cfg) === ord(reais), cfg);

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
