// ✕ de manutenção pede motivo (18/12/2026, pedido do dono). O ✕ só aparece no item resolvido —
// que sai sozinho da lista no dia seguinte —, e excluir apagava o registro de que foi resolvido
// (São Gonçalo: 35 exclusões em 30 dias). Agora: janela com motivo obrigatório, aviso de que o
// item resolvido sai sozinho, "Manter na lista" desiste, e o motivo vai na auditoria.
// Contraprova: ARQ_CHK=public/_base_chk.html (origin/main) — confirm() e exclusão sem motivo.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK ? require('path').resolve(process.env.ARQ_CHK) : CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-18T15:00:00');
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  const dialogos = []; page.on('dialog', d => { dialogos.push(d.message()); d.accept(); });
  await page.goto('file://' + CHK);
  await page.waitForFunction(() => { try { return typeof renderManutencao === 'function' && typeof initAllStates === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });

  const item = (id, extra) => Object.assign({ id, setor: 'Estoque', tipo: 'Estrutura', descricao: 'Mofo nas paredes do estoque', contato: '',
    fotoBase64: '', fotoName: '', status: 'Resolvido', prioridade: 'Normal', confirmado_loja: true, resolvido_loja_direto: true }, extra || {});
  await page.evaluate((itens) => {
    hideLogin(); LOJA = 'São Gonçalo'; state.data = '2026-12-18';
    usuarioLogado = { id: 1, nome: 'Mateus', cargo: 'gerente', loja: 'SÃO GONÇALO' };
    showToast = () => {}; autoSave = () => {};
    window.__aud = []; _logAuditoriaChk = async (acao, d) => { window.__aud.push({ acao, d }); };
    state.manutencao = itens; renderManutencao();
  }, [item(1), item(2, { descricao: 'Luz do banheiro', setor: 'Banheiro', confirmado_loja: false, resolvido_loja_direto: false })]);

  const ids = () => page.evaluate(() => state.manutencao.map(m => m.id));
  const clicaX = id => page.evaluate(id => { const b = [...document.querySelectorAll('#manut-lista button.btn-danger')].find(b => (b.getAttribute('onclick') || '').includes('(' + id + ')')); b.click(); }, id);
  const janela = () => page.evaluate(() => { const o = document.getElementById('manut-excluir-ov'); return o ? o.innerText.replace(/\s+/g, ' ') : ''; });

  await clicaX(1);
  await page.waitForTimeout(150);
  const t1 = await janela();
  check('o ✕ abre a janela "Excluir manutenção" (não o confirm do navegador)', /Excluir manutenção/.test(t1) && dialogos.length === 0, { t1, dialogos });
  check('ela avisa que o item resolvido sai sozinho amanhã e que excluir apaga o registro', /sai sozinho da lista amanhã/.test(t1) && /apaga o registro/.test(t1), t1);
  check('mostra os motivos: lançado por engano, duplicado, outro', /Lançado por engano/.test(t1) && /Item duplicado/.test(t1) && /Outro motivo/.test(t1), t1);

  await page.click('#mxm-ok'); await page.waitForTimeout(80);
  check('Excluir sem motivo não exclui e pede o motivo', (await ids()).includes(1) && /Escolha o motivo/.test(await janela()), await janela());
  await page.check('input[name=mxm][value="__outro"]'); await page.click('#mxm-ok'); await page.waitForTimeout(80);
  check('"Outro motivo" em branco também não exclui', (await ids()).includes(1) && !!(await janela()), await ids());
  await page.click('#mxm-cancelar'); await page.waitForTimeout(80);
  check('"Manter na lista" fecha e o item fica, sem auditoria', (await ids()).includes(1) && !(await janela()) && (await page.evaluate(() => window.__aud.length)) === 0);

  await clicaX(1); await page.waitForTimeout(120);
  await page.check('input[name=mxm][value="Item duplicado"]'); await page.click('#mxm-ok'); await page.waitForTimeout(120);
  const aud = await page.evaluate(() => window.__aud);
  check('com motivo, exclui o item', !(await ids()).includes(1) && (await ids()).includes(2), await ids());
  check('e a auditoria EXCLUIR_MANUTENCAO leva o motivo e o status', aud.length === 1 && aud[0].acao === 'EXCLUIR_MANUTENCAO' && aud[0].d.motivo === 'Item duplicado' && aud[0].d.status === 'Resolvido', aud);

  await clicaX(2); await page.waitForTimeout(120);
  await page.check('input[name=mxm][value="__outro"]'); await page.fill('#mxm-outro', 'Lançado na loja errada'); await page.click('#mxm-ok'); await page.waitForTimeout(120);
  const aud2 = await page.evaluate(() => window.__aud);
  check('"Outro motivo" escrito exclui e grava o texto', !(await ids()).includes(2) && aud2[1] && aud2[1].d.motivo === 'Lançado na loja errada', aud2);
  const hist = await page.evaluate(() => _formatarDetalhesAuditoriaChk('EXCLUIR_MANUTENCAO', { setor: 'Estoque', descricao: 'Mofo', motivo: 'Item duplicado' }));
  check('o histórico do Check-list mostra o motivo', /motivo: Item duplicado/.test(hist), hist);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
