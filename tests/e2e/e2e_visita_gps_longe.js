// Chegada com GPS longe da loja escolhida (18/12/2026). Anderson abriu a visita em BANGU estando
// na Nova América (GPS em Del Castilho, 20 km de Bangu) e a foto da chegada ficou na loja errada.
// Agora, antes de gravar (e antes da foto, que leva o nome da loja), o app confere a distância
// até o ponto da loja (gnVisitaLocalConferir, gn-lojas-config.js — mediana das chegadas já
// registradas) e pergunta. Home: oferece a loja onde o GPS está; Check-list: deixa desistir.
// Contraprova: ARQ_HOME / ARQ_CHK = origin/main — grava em Bangu sem perguntar.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const path = require('path');
const HOME = process.env.ARQ_HOME ? path.resolve(process.env.ARQ_HOME) : CAMINHOS.pub('gn-home.html');
const CHK = process.env.ARQ_CHK ? path.resolve(process.env.ARQ_CHK) : CAMINHOS.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

const HOJE = '2026-12-18';
const NOVA_AMERICA = [-22.879256, -43.271514];   // o GPS real do Anderson às 13:40
const BANGU = [-22.87760, -43.46870];
const PEDREIRA = [-22.764271, -43.465503];        // mesmo endereço da Maglia

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, HOJE + 'T13:40:00');
  await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); } catch (e) {} });
  await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
  const posts = [];
  await ctx.route('**/rest/v1/**', route => {
    const req = route.request(), url = req.url();
    if (/gn_chk_visitas/.test(url) && req.method() === 'POST') {
      const b = JSON.parse(req.postData() || '[]'); const arr = Array.isArray(b) ? b : [b]; posts.push(arr);
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(arr.map((x, i) => ({ ...x, id: 'v' + posts.length + i }))) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  // ── Home ──────────────────────────────────────────────────────────────────────────────
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  let respostas = [], perguntas = [];
  page.on('dialog', d => { perguntas.push(d.message()); const r = respostas.shift(); r ? d.accept() : d.dismiss(); });
  await page.goto('file://' + HOME);
  await page.waitForFunction(() => { try { return typeof _visCalDetalheHtml === 'function' && typeof _visRegistrarChegada === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  const temRegra = await page.evaluate(() => typeof window.gnVisitaLocalConferir === 'function');
  check('a regra gnVisitaLocalConferir existe (gn-lojas-config.js)', temRegra);

  const montar = (destino, gps, precisao) => page.evaluate(({ destino, gps, precisao, dia }) => {
    session = { id: 1, nome: 'Anderson', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } };
    _visSupList = [{ id: 1, nome: 'Anderson', cargo: 'mestre' }]; _visSupSelecionado = 'Anderson'; _visCalData.length = 0;
    navigator.geolocation.getCurrentPosition = (res) => res({ coords: { latitude: gps[0], longitude: gps[1], accuracy: precisao } });
    _reverseGeocodeVP = async () => 'Endereço de teste';
    let box = document.getElementById('_teste'); if (!box) { box = document.createElement('div'); box.id = '_teste'; document.body.appendChild(box); }
    box.innerHTML = _visCalDetalheHtml(dia);
    if (!document.getElementById('visitas-sup-content')) { const a = document.createElement('div'); a.id = 'visitas-sup-content'; document.body.appendChild(a); }
    const sel = document.getElementById('visreg-destino-' + dia); if (sel) sel.value = destino;
    return sel ? sel.value : null;
  }, { destino, gps, precisao: precisao == null ? 15 : precisao, dia: HOJE });
  const registrar = async (resp) => {
    respostas = resp.slice(); perguntas = []; const antes = posts.length;
    await page.evaluate(d => _visRegistrarChegada(d), HOJE);
    await page.waitForTimeout(400);
    const novo = posts.slice(antes).flat();
    return { perguntas: perguntas.slice(), lojas: novo.map(b => b.loja), obs: novo.map(b => b.obs),
      status: await page.evaluate(d => (document.getElementById('visreg-status-' + d) || {}).textContent || '', HOJE) };
  };
  const semFoto = p => /SEM foto/.test(p);

  // 1. O caso de hoje: Bangu escolhido, GPS na Nova América → OK troca pra Nova América.
  check('o formulário abre com Bangu escolhido', (await montar('Bangu', NOVA_AMERICA)) === 'Bangu');
  const r1 = await registrar([true, true]);           // [sem foto?] [trocar pra Nova América?]
  const q1 = r1.perguntas.filter(p => !semFoto(p));
  check('Bangu com GPS na Nova América: pergunta dizendo a distância e onde o GPS está',
    q1.length === 1 && /Confira a loja da visita/.test(q1[0]) && /BANGU/.test(q1[0]) && /20,2 km/.test(q1[0]) && /perto de Nova América/.test(q1[0]) && /em NOVA AMÉRICA\?/.test(q1[0]), r1.perguntas);
  check('…OK grava a visita na Nova América (não em Bangu), sem aviso na observação',
    r1.lojas.length === 1 && r1.lojas[0] === 'Nova América' && !/chegada a/.test(r1.obs[0] || ''), r1);

  // 2. Recusa a troca e mantém: grava em Bangu com o aviso na observação.
  await montar('Bangu', NOVA_AMERICA);
  const r2 = await registrar([true, false, true]);
  check('recusar a troca e confirmar mantém Bangu, com "chegada a 20,2 km da loja (confirmado)" na obs',
    r2.lojas[0] === 'Bangu' && /chegada a 20,2 km da loja \(confirmado\)/.test(r2.obs[0] || '') && /manter Bangu/.test(r2.perguntas[r2.perguntas.length - 1]), r2);

  // 3. Recusa as duas: não grava.
  await montar('Bangu', NOVA_AMERICA);
  const r3 = await registrar([true, false, false]);
  check('recusar as duas: nada é gravado e a tela diz pra escolher a loja', r3.lojas.length === 0 && /escolha a loja onde você está/.test(r3.status), r3);

  // 4. Na loja certa: nenhuma pergunta de local.
  await montar('Bangu', BANGU);
  const r4 = await registrar([true]);
  check('GPS em Bangu escolhendo Bangu: não pergunta nada de local e grava', r4.perguntas.every(semFoto) && r4.lojas[0] === 'Bangu', r4);

  // 5. Endereço com duas lojas (Pedreira e Maglia): não chuta qual — só "manter ou não".
  await montar('Bangu', PEDREIRA);
  const r5 = await registrar([true, false]);
  const q5 = r5.perguntas.filter(p => !semFoto(p));
  check('GPS no endereço de Pedreira/Maglia: cita as duas e não oferece trocar sozinho (Cancelar = não grava)',
    q5.length === 1 && /perto de Pedreira \/ Maglia/.test(q5[0]) && /manter Bangu/.test(q5[0]) && r5.lojas.length === 0, r5.perguntas);

  // 6. GPS impreciso (1,5 km): não dá pra afirmar nada → não pergunta.
  await montar('Bangu', NOVA_AMERICA, 1500);
  const r6 = await registrar([true]);
  check('GPS com precisão pior que 1 km não pergunta', r6.perguntas.every(semFoto) && r6.lojas[0] === 'Bangu', r6);

  // 7. Viagem SP: não tem ponto de loja.
  await montar('VIAGEM_SP', NOVA_AMERICA);
  const r7 = await registrar([true]);
  check('Viagem SP não confere local', r7.perguntas.every(semFoto) && r7.lojas[0] === 'VIAGEM_SP', r7);

  // 8. Norte Shopping × Nova América (1,5 km uma da outra): também pega.
  await montar('Norte Shopping', NOVA_AMERICA);
  const r8 = await registrar([true, true]);
  check('Norte Shopping com GPS na Nova América (1,5 km): pergunta e troca', r8.lojas[0] === 'Nova América', r8);
  check('Home: nenhum erro de JavaScript', erros.length === 0, erros);

  // ── Check-list (a loja é a do app: avisa e deixa desistir) ─────────────────────────────
  const chk = await ctx.newPage();
  const errosChk = []; chk.on('pageerror', e => errosChk.push(String(e.message || e)));
  let respChk = [], pergChk = [];
  chk.on('dialog', d => { pergChk.push(d.message()); const r = respChk.shift(); r ? d.accept() : d.dismiss(); });
  await chk.goto('file://' + CHK);
  await chk.waitForFunction(() => { try { return typeof iniciarVisitaChk === 'function' && typeof initAllStates === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 });
  const chkRegistrar = async (gps, resp) => {
    respChk = resp.slice(); pergChk = []; const antes = posts.length;
    await chk.evaluate((gps) => {
      hideLogin(); LOJA = 'Bangu'; state.data = '2026-12-18';
      usuarioLogado = { id: 7, nome: 'Anderson', cargo: 'supervisor', loja: 'GERAL' };
      showToast = () => {}; _abrirChecklistDaVisita = () => {}; _reverseGeocode = async () => 'Endereço de teste';
      navigator.geolocation.getCurrentPosition = (res) => res({ coords: { latitude: gps[0], longitude: gps[1], accuracy: 12 } });
    }, gps);
    await chk.evaluate(() => iniciarVisitaChk(null));
    await chk.waitForTimeout(400);
    const novo = posts.slice(antes).flat();
    return { perguntas: pergChk.slice(), lojas: novo.map(b => b.loja), obs: novo.map(b => b.obs) };
  };
  const c1 = await chkRegistrar(NOVA_AMERICA, [false]);
  check('Check-list em Bangu com GPS na Nova América: avisa (distância e loja perto) e Cancelar não grava',
    c1.perguntas.length === 1 && /O app está em BANGU/.test(c1.perguntas[0]) && /20,2 km/.test(c1.perguntas[0]) && /perto de Nova América/.test(c1.perguntas[0]) && c1.lojas.length === 0, c1);
  const c2 = await chkRegistrar(NOVA_AMERICA, [true]);
  check('…OK grava em Bangu com o aviso na observação', c2.lojas[0] === 'Bangu' && /Chegada a 20,2 km da loja \(confirmado\)/.test(c2.obs[0] || ''), c2);
  const c3 = await chkRegistrar(BANGU, []);
  check('Check-list na loja certa: não pergunta e grava sem observação', c3.perguntas.length === 0 && c3.lojas[0] === 'Bangu' && !c3.obs[0], c3);
  check('Check-list: nenhum erro de JavaScript', errosChk.length === 0, errosChk);

  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
