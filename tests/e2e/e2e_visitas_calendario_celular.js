// "Corrigir o calendário" (28/12/2026): no celular, os quadrados do calendário das Visitas cortavam a loja
// ("Cax…"), a hora ("09:0"), a folga ("F…") e as planejadas (só "📅 …").
//
// Mede, texto por texto, se algo passa da borda do quadrado, de 320 a 430 px, em todos os casos: uma loja, duas,
// três ou mais (+N), presencial, remota, planejada, perdida, folga, férias, viagem, rede fechada e uma loja fechada.
// Confere também que o toque no dia segue abrindo, que a tela não rola de lado e que o computador não mudou.
// Contraprova: ARQ_HOME=public/_base_home.html (origin/main de antes) → falha.
const CAMINHOS = require('../_env');
const path = require('path');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME ? path.resolve(process.env.ARQ_HOME) : CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (!c && extra !== undefined ? ' >> ' + String(JSON.stringify(extra)).slice(0, 500) : '')); c ? ok++ : falhou++; };

let n = 0;
const reg = (dia, loja, chegada, saida, tipo) => ({ id: 'v' + (++n), data: '2026-12-' + dia, loja, visitante: 'Rafael', cargo: 'supervisor', hora_chegada: chegada, hora_saida: saida, tipo_visita: tipo || null });
const visita = (dia, loja, hora, tipo) => reg(dia, loja, hora, '19:00', tipo);
const plano = (dia, loja) => reg(dia, loja, 'PLAN', 'PLAN');
const ausente = (dia, tipo) => reg(dia, tipo, '00:00', '00:00');
const LOJAS = ['Bangu', 'Boulevard', 'Campo Grande', 'Caxias', 'Guarulhos', 'Itaquera', 'Maglia', 'Norte Shopping', 'Nova América', 'Pedreira', 'Rancho', 'São Gonçalo'];
const VISITAS = [
  { ...visita('01', 'Boulevard', '09:05'), data: '2026-11-30' },                                    // cauda do mês anterior
  ...LOJAS.map((l, i) => visita(String(i + 1).padStart(2, '0'), l, '1' + (i % 10) + ':58')),        // toda loja, uma por dia
  visita('02', 'Guarulhos', '16:45', 'REMOTO'),                                                      // duas no dia, uma remota
  visita('08', 'Nova América', '14:10'), visita('08', 'Rancho', '17:00'), visita('08', 'Bangu', '18:00'), // quatro: +2
  ausente('13', 'FOLGA'), ausente('14', 'FÉRIAS'), ausente('15', 'VIAGEM_SP'), visita('15', 'Guarulhos', '13:15'),
  plano('16', 'Guarulhos'), plano('17', 'Norte Shopping'), plano('17', 'Boulevard'),                  // perdidas
  plano('18', 'Itaquera'), plano('18', 'São Gonçalo'), plano('18', 'Caxias'),                         // +1
  plano('25', 'Itaquera'), plano('25', 'Guarulhos'),                                                 // rede fechada
  plano('29', 'Boulevard'), plano('30', 'Nova América'), plano('30', 'Pedreira'),                     // por vir
];
const FECHADAS = [{ data: '2026-12-25', loja_slug: '*', motivo: 'Natal' }, ...['bangu', 'boulevard', 'guarulhos'].map(l => ({ data: '2026-12-28', loja_slug: l, motivo: 'Obra' }))];

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  for (const cel of [true, false]) {
    const ctx = await browser.newContext({ viewport: cel ? { width: 360, height: 800 } : { width: 1280, height: 860 }, timezoneId: 'America/Sao_Paulo', isMobile: cel, hasTouch: cel });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-28T15:00:00-03:00');
    const gravou = [];
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url());
      const json = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/gn_lojas_fechadas/.test(u)) return json(FECHADAS);
      if (/gn_chk_visitas/.test(u)) { if (r.request().method() !== 'GET') gravou.push(u); return json(VISITAS); }
      return json([]);
    });
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', e => erros.push(String(e.message)));
    await page.goto('file://' + HOME);
    await CAMINHOS.esperarApp(page, ['VIS_AUSENCIA_TIPOS', '_visCalMes', 'session'], ['_renderVisCalendarioTab', '_carregarVisCalendario']);
    await page.evaluate(async () => {
      session = { nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
      _visSupList = [{ nome: 'Rafael', cargo: 'supervisor' }]; _visSupSelecionado = 'Rafael';
      _visSupView = 'calendario'; _visCalDiaSel = null; _visCalMes = '2026-12';
      await abrirVisitasSupervisor(); await _carregarVisCalendario();
      _visCalData.forEach(v => { if (v.tipo_visita === 'REMOTO') v.tipo_visita = TIPO_VISITA_REMOTO; });
      _renderVisitasSupContent();
      const s = document.querySelector('#visitas-sup-overlay .picker-sheet');
      try { await Promise.all(s.getAnimations().map(a => a.finished)); } catch (e) {}
    });
    // Cada pedaço de texto dos quadrados contra a borda de quem o corta (overflow) e do próprio quadrado.
    const medir = () => page.evaluate(() => {
      const dias = [...document.querySelectorAll('#visitas-sup-content [style*="min-height:92px"]')], cortados = [], dia = {};
      dias.forEach(c => {
        const num = c.firstElementChild.innerText.trim();
        if (c.getAttribute('onclick')) dia[num] = c.innerText.replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim();
        const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
        for (let t; (t = tw.nextNode());) {
          if (!t.data.trim()) continue;
          let esq = -1e9, dir = 1e9, pe = 1e9;
          for (let x = t.parentElement; x !== c.parentElement; x = x.parentElement) {
            if (x !== c && getComputedStyle(x).overflow === 'visible') continue;
            const b = x.getBoundingClientRect(); esq = Math.max(esq, b.left); dir = Math.min(dir, b.right); pe = Math.min(pe, b.bottom);
          }
          const g = document.createRange(); g.selectNodeContents(t);
          if ([...g.getClientRects()].some(q => q.left < esq - .6 || q.right > dir + .6 || q.bottom > pe + 1.5)) cortados.push(num + ': ' + t.data.trim());
        }
      });
      const rol = document.getElementById('visitas-sup-scroll');
      const cab = document.querySelector('#visitas-sup-content [style*="gap:2px;margin-bottom:4px"]');
      const colunas = [...cab.children].map((h, i) => { const a = h.getBoundingClientRect(), b = dias[i].getBoundingClientRect(); return Math.abs((a.left + a.right) - (b.left + b.right)) / 2; });
      return { n: dias.length, cortados, dia, lado: rol.scrollWidth - rol.clientWidth, foraDaTela: dias.some(d => { const b = d.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth; }),
        letra: Math.min(...dias.flatMap(d => [...d.querySelectorAll('[title], [title] div')]).map(e => parseFloat(getComputedStyle(e).fontSize))), colunas: Math.max(...colunas) };
    });

    if (cel) {
      for (const w of [320, 360, 375, 390, 412, 430]) {
        await page.setViewportSize({ width: w, height: 800 });
        const m = await medir(), T = w + ' px: ';
        check(T + 'nada cortado em nenhum quadrado', m.n === 33 && m.cortados.length === 0, m.cortados);
        check(T + 'a letra não fica menor que 8,5', m.letra >= 8.5, m.letra);
        check(T + 'não rola de lado, e todos os dias cabem na tela', m.lado <= 0 && !m.foraDaTela, m.lado);
        check(T + 'D S T Q Q S S alinhados com os dias', m.colunas < 1.5, m.colunas);
      }
      // Quem desligou as letras maiores vê a mesma coisa.
      await page.setViewportSize({ width: 360, height: 800 });
      await page.evaluate(() => { const s = document.getElementById('gn-letras-css'); if (s) s.disabled = true; });
      check('sem as letras maiores (gn_letras antigo) também não corta', (await medir()).cortados.length === 0);
      await page.evaluate(() => { const s = document.getElementById('gn-letras-css'); if (s) s.disabled = false; });
    } else {
      const m = await medir();
      check('computador: nada cortado', m.cortados.length === 0, m.cortados);
      const est = await page.evaluate(() => {
        const d = document.querySelector(`#visitas-sup-content [onclick="_mostrarDiaVisCal('2026-12-08')"]`), p = d.querySelector('[title]'), g = d.parentElement;
        const c = getComputedStyle;
        return [c(g).columnGap, c(g).marginLeft, c(d).padding, c(p).padding, c(p.children[0]).fontSize, c(p.children[1]).fontSize, c(p.children[0]).whiteSpace, c(p).textAlign].join('|');
      });
      check('computador: espaços, letra e alinhamento como antes', est === '3px|0px|4px 3px|1px 3px|7.5px|7px|nowrap|start', est);
      const i = await page.evaluate(() => { const d = document.querySelector(`#visitas-sup-content [onclick="_mostrarDiaVisCal('2026-12-16')"] [title]`); return d.getBoundingClientRect().height; });
      check('computador: planejada segue numa linha só', i < 18, i);
    }

    // O que está escrito é o mesmo de sempre, nos dois.
    const T = cel ? 'celular: ' : 'computador: ', { dia } = await medir();
    check(T + 'cada loja aparece com o nome inteiro e a hora', LOJAS.every((l, i) => dia[i + 1].includes(l) && dia[i + 1].includes('1' + (i % 10) + ':58')), dia);
    check(T + 'remota 💻 e presencial 📍', /Boulevard 📍 11:58 Guarulhos 💻 16:45/.test(dia[2]), dia[2]);
    check(T + 'quatro lojas: duas e "+2"', /Norte Shopping 📍 17:58 Nova América 📍 14:10 \+2$/.test(dia[8]), dia[8]);
    check(T + 'folga, férias e viagem por extenso', /Folga/.test(dia[13]) && /Férias/.test(dia[14]) && /Viagem SP/.test(dia[15]) && /Guarulhos 📍 13:15/.test(dia[15]), [dia[13], dia[14], dia[15]]);
    check(T + 'planejadas com o nome, e "+1" na terceira', /📅 Guarulhos/.test(dia[16]) && /📅 Norte Shopping 📅 Boulevard/.test(dia[17]) && /📅 Itaquera 📅 São Gonçalo \+1$/.test(dia[18]), [dia[16], dia[17], dia[18]]);
    check(T + 'loja fechada: a rede e uma loja', /Loja fechada Itaquera Guarulhos$/.test(dia[25]) && /Bangu fechada Boulevard fechada \+1$/.test(dia[28]), [dia[25], dia[28]]);
    check(T + 'o hífen invisível não vai para o título', await page.evaluate(() => [...document.querySelectorAll('#visitas-sup-content [title]')].every(e => !/\u00AD/.test(e.title))));
    const d8 = page.locator(`#visitas-sup-content [onclick="_mostrarDiaVisCal('2026-12-08')"]`);
    await (cel ? d8.tap() : d8.click());
    check(T + 'tocar no dia abre o dia', /Norte Shopping[\s\S]*Bangu/.test(await page.locator('#vs-dia').innerText()));
    check(T + 'nada gravado e nenhum erro na tela', gravou.length === 0 && erros.length === 0, [gravou, erros]);
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.message); console.log(`\n${ok} OK, ${falhou + 1} falhou`); process.exit(1); });
