// "Uma cor só" nos metais (gn_destaque = laranja | loja). Usado pelas suítes e2e_metal_home e e2e_metal_lojas.
//  - medir: texto que ficou fraco por causa da cor única, contra o mesmo metal sem ela;
//  - conferir: escolha, memória, desligar, claro/escuro intactos, cores de aviso, leitura com a cor das 12 lojas.
const { MEDIDOR } = require('./medidor_contraste');
// Luz em volta do botão (LUZ no gn-metal.js): inteira, na cor do botão, e nunca em botão de apagar ou bloquear.
const LUZ = () => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), px = c => { x.clearRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
  const mat = ([r, g, b]) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m || 1; return 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4); };
  let n = 0; const ruim = []; for (const b of document.querySelectorAll('button,a')) { const r = b.getBoundingClientRect(); if (!r.width) continue; const c = getComputedStyle(b), s = c.boxShadow; if (!/0px 2px 14px/.test(s)) continue; n++; const quem = (b.id || b.className || b.textContent).trim().slice(0, 30);
    if (/exclu|remov|apag|delet|bloque/i.test((b.getAttribute('onclick') || '').replace(/\w*(wpp|whats|DoBloqueio)\w*/gi, ''))) ruim.push(quem + ': botão de apagar com luz');
    const luz = px((s.match(/((?:rgba?|color|oklch)\([^()]*\)) 0px 2px 14px/) || [])[1]), g = /gradient/.test(c.backgroundImage) && c.backgroundImage.match(/rgba?\([^()]*\)/), f = px(g ? g[0] : c.backgroundColor), dif = Math.abs(mat(luz) - mat(f)); if (Math.min(dif, 360 - dif) > 45) ruim.push(quem + ': luz ' + luz + ' em botão ' + f);
    for (let a = b.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) { const k = getComputedStyle(a), q = a.getBoundingClientRect(), y = k.overflowY !== 'visible', h = k.overflowX !== 'visible';
      if (y && (r.top - q.top < 7 && r.top >= q.top - 1 || q.bottom - r.bottom < 9 && r.bottom <= q.bottom + 1) || h && (r.left - q.left < 7 && r.left >= q.left - 1 || q.right - r.right < 7 && r.right <= q.right + 1)) { ruim.push(quem + ': luz cortada por ' + (a.id || a.className)); break; } if (y || h) break; } }
  return { n, ruim }; };
module.exports.medir = async (page, onde, base, ruins, fora) => {
  for (const t of ['metal-claro', 'metal-escuro']) { const tem = new Set(base[t].map(x => x.txt)); await page.evaluate(t => gnTema.escolher(t), t);
    for (const d of ['laranja', 'loja']) { await page.evaluate(d => gnTema.destaque(d), d);
      (await page.evaluate(MEDIDOR)).filter(x => !tem.has(x.txt) && !(fora && fora(x))).forEach(x => ruins.push([onde, t, d, x.txt, x.cor, x.fundo, x.r]));
      const l = await page.evaluate(LUZ); page.__luz = page.__luz || { n: 0, ruim: [] }; page.__luz.n += l.n; l.ruim.forEach(x => page.__luz.ruim.push(onde + ' ' + t + ' ' + d + ' ' + x)); }
    await page.evaluate(() => gnTema.destaque('')); const l = await page.evaluate(LUZ); page.__luz.n += l.n; l.ruim.forEach(x => page.__luz.ruim.push(onde + ' ' + t + ' ' + x)); }
  await page.evaluate(() => gnTema.destaque(''));
};
module.exports.conferir = async (page, check, n) => {
  const L = page.__luz || { n: 0, ruim: ['não mediu'] }; check(n + 'a luz em volta dos botões aparece inteira e na cor do botão (' + L.n + ' medidos)', (L.n > 0 || /^Painel/.test(n)) && !L.ruim.length, [...new Set(L.ruim)].slice(0, 12));
  const tela = async () => { for (let i = 0, a = null; i < 6; i++) { const b = await page.screenshot({ caret: 'hide' }); if (a && !Buffer.compare(a, b)) return b; a = b; await page.waitForTimeout(80); } return page.screenshot({ caret: 'hide' }); };
  for (const t of ['claro', 'escuro']) { await page.evaluate(t => { gnTema.escolher(t); gnTema.destaque(''); }, t);
    // O Check-list atualiza a tela sozinho: diferença de verdade aparece em TODAS as tentativas.
    let igual = false; for (let v = 0; v < 5 && !igual; v++) { await page.evaluate(() => gnTema.destaque('')); const sem = await tela(); await page.evaluate(() => gnTema.destaque('laranja')); igual = Buffer.compare(sem, await tela()) === 0; }
    check(n + 'cor única não mexe no ' + t, igual); }
  await page.evaluate(() => { gnTema.escolher('metal-escuro'); gnTema.destaque(''); }); let antes = await tela();
  await page.evaluate(() => { const b = [...document.querySelectorAll('[data-botao-tema]')].find(x => x.getClientRects().length); b.click(); });
  const janela = () => page.evaluate(() => { const j = document.querySelector('#gn-tons > div').getBoundingClientRect(), b = [...document.querySelectorAll('#gn-tons [data-destaque-cor]')];
    return { ops: b.filter(x => x.getClientRects().length).map(x => x.textContent), marc: b.filter(x => x.getAttribute('aria-checked') === 'true').map(x => x.textContent), cabe: j.top >= 0 && j.bottom <= innerHeight + 1 && b.every(x => x.scrollWidth <= x.clientWidth + 1), g: localStorage.getItem('gn_destaque') }; });
  let j = await janela();
  check(n + 'a escolha mostra três cores, começa em "Como é hoje" e cabe na tela', j.ops.join() === 'Como é hoje,Cor da loja,Laranja' && j.marc.join() === 'Como é hoje' && j.cabe && j.g === null, j);
  await page.click('#gn-tons [data-destaque-cor="laranja"]'); j = await janela();
  check(n + 'Laranja vale na hora e fica guardado', j.marc.join() === 'Laranja' && j.g === 'laranja' && await page.evaluate(() => document.documentElement.getAttribute('data-destaque') === 'laranja'), j);
  await page.click('#gn-tons [data-tom="claro"]'); j = await janela();
  check(n + 'no claro e no escuro a escolha da cor some', j.ops.length === 0, j);
  await page.click('#gn-tons [data-tom="metal-escuro"]'); await page.click('#gn-tons [data-destaque-cor=""]'); await page.click('#gn-tons .fecha');
  let volta = false; for (let v = 0; v < 5 && !volta; v++) { if (v) { await page.evaluate(() => document.documentElement.removeAttribute('data-destaque')); antes = await tela(); await page.evaluate(() => { gnTema.destaque('loja'); gnTema.destaque(''); }); } volta = Buffer.compare(antes, await tela()) === 0; }
  check(n + '"Como é hoje" devolve a tela ponto a ponto', volta && await page.evaluate(() => localStorage.getItem('gn_destaque') === null));
  const c = await page.evaluate(() => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), px = c => { x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = p => { const f = p.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, raz = (a, b) => { const l = [lum(px(a)), lum(px(b))].sort((p, q) => q - p); return (l[0] + .05) / (l[1] + .05); };
    const R = document.documentElement, b = document.createElement('b'); document.body.appendChild(b); const cor = v => { b.style.color = v; return getComputedStyle(b).color; }, ruim = [], era = ['--cor', '--cor-loja'].map(k => [k, R.style.getPropertyValue(k)]);
    const cores = GN_LOJAS.map(l => l.cor).concat(['#facc15', '#d4a800']);
    for (const t of ['metal-claro', 'metal-escuro']) { gnTema.escolher(t); for (const d of ['laranja', 'loja']) { gnTema.destaque(d); for (const k of cores) { R.style.setProperty('--cor', k); R.style.setProperty('--cor-loja', k);
      const txt = raz(cor('var(--dq-txt)'), cor('var(--s2)')), veu = raz(cor('var(--dq-txt)'), cor('color-mix(in srgb,var(--dq) 20%,var(--s2))')), cheio = raz(cor('var(--dq-sobre)'), cor('var(--dq-cheio)'));
      if (txt < 4.5 || veu < 4.5 || cheio < 4.5) ruim.push([t, d, k, +txt.toFixed(2), +veu.toFixed(2), +cheio.toFixed(2)]); } } }
    era.forEach(([k, v]) => v ? R.style.setProperty(k, v) : R.style.removeProperty(k)); b.remove(); gnTema.destaque(''); return { n: cores.length, ruim }; });
  check(n + 'número e botão legíveis (4,5:1) com o laranja e com a cor das ' + c.n + ' lojas, nos dois metais', c.n >= 13 && !c.ruim.length, c.ruim);
};
