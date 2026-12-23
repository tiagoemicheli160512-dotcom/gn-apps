// TEMPORÁRIA: contraprova no app de antes + fotos. Falha de propósito (o CI só guarda fotos de corrida vermelha).
const CAMINHOS = require('../_env'); const path = require('path'); const fs = require('fs');
const { spawnSync } = require('child_process'); const { chromium } = require('playwright');
const src = fs.readFileSync(path.join(__dirname, 'e2e_gorjeta_semana_pool.js'), 'utf8');
const r = spawnSync(process.execPath, [path.join(__dirname, 'e2e_gorjeta_semana_pool.js')], { env: { ...process.env, ARQ_COM: CAMINHOS.pub('_tmp_antes.html'), GN_TMP: path.join(CAMINHOS.TMP, 'antes') }, encoding: 'utf8' });
console.log('--- suíte nova no app de antes:\n' + r.stdout.slice(0, 6000));
(async () => {
  const mod = src.split('(async () => {')[0].replace("require('../_env')", 'CAMINHOS').replace('const CAMINHOS = CAMINHOS;', '').replace(/const \{ chromium \}.*\n/, '')
    .replace("process.env.ARQ_COM || CAMINHOS.pub('gn-comissoes.html')", "CAMINHOS.pub('_tmp_antes.html')");
  const { abrir, est, foto, A, B } = new Function('CAMINHOS', 'chromium', 'require', 'process', mod + '\nreturn { abrir, est, foto, A, B };')(CAMINHOS, chromium, require, process);
  const b = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const { page } = await abrir(b, 360, true);
  await page.evaluate(() => setTab('pool')); await page.waitForTimeout(300);
  await foto(page, 'antes-pool-360');
  await page.tap('#pool-vdist'); await page.fill('#pool-vdist', '200');
  await page.evaluate(x => setSemIdx(x, true), B); await page.waitForTimeout(300);
  console.log('ANTES, campo em edição e troca de semana:', JSON.stringify(await est(page)));
  await b.close();
  console.log('\n0 OK, 1 falhou'); process.exit(1);
})().catch(e => { console.log(String(e.stack)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
