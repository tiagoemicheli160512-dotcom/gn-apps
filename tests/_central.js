/* Medidas comuns das suítes da central do computador (gn-central.js). Rodam dentro da página: page.evaluate(...). */
// Letra com pouco contraste (menos de 4,4:1) ou menor que 12 px, em tudo que está à vista.
const CONTRASTE = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = x => { c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lu = x => x.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), out = new Set();
  document.querySelectorAll('#app *,#cen-lado *,#cen-col *,#cen-busca *').forEach(e => {
    const R = e.getBoundingClientRect(); if (!R.width || !R.height || e.closest('option,:disabled')) return;
    const campo = /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !/file|date/.test(e.type);
    if (!campo && ![...e.childNodes].some(n => n.nodeType === 3 && /[\wÀ-ú]/.test(n.textContent))) return;
    const st = getComputedStyle(e); if (st.visibility === 'hidden') return;
    const pilha = []; let k = e, op = 1; while (k) { const s = getComputedStyle(k), g = s.backgroundImage.includes('gradient') && s.backgroundImage.match(/rgba?\([^)]+\)/g), q = g && rgb(g[g.length - 1]); op *= +s.opacity; pilha.push(q && q[3] > .98 ? q : rgb(s.backgroundColor)); if (pilha[pilha.length - 1][3] > .98) break; k = k.parentElement; }
    let bg = [255, 255, 255, 1]; pilha.reverse().forEach(x => { bg = over(x, bg); });
    const cor = rgb(st.color); cor[3] *= op;
    const fg = over(cor, bg), a = lu(fg), d = lu(bg), z = (Math.max(a, d) + .05) / (Math.min(a, d) + .05);
    // Branco no laranja da marca (3,6:1) é o botão de todos os apps; letra grossa de 13,5 px ou mais.
    const marca = bg.slice(0, 3).join() === '232,88,10' && +st.fontWeight >= 700 && parseFloat(st.fontSize) >= 13.5;
    const tx = (campo ? e.id || e.className : e.textContent.trim().slice(0, 26));
    if (z < (marca ? 3.5 : 4.4)) out.add(tx + ' ' + z.toFixed(1));
    if (parseFloat(st.fontSize) < 12) out.add(tx + ' letra ' + st.fontSize);
  });
  return [...out].slice(0, 10);
};
// O que passa da coluna do meio ou da direita, é cortado por dentro ou fica em cima do outro. `pecas` = seletores que não podem se cruzar.
const MAL = pecas => { const L = document.getElementById('cen-lado'), lim = innerWidth - L.offsetWidth, out = [];
  document.querySelectorAll('#app *,#cen-lado *').forEach(e => { const q = e.getBoundingClientRect(); if (q.width && q.right > (e.closest('#cen-lado') ? innerWidth : lim) + 1 && getComputedStyle(e).position !== 'fixed') out.push('vaza ' + (e.className || e.tagName)); });
  const l = [...document.querySelectorAll(pecas + ',#cen-lado button > *,#cen-col button')].filter(e => e.getBoundingClientRect().width > 0), c = l.map(e => e.getBoundingClientRect());
  l.forEach((a, i) => { if (!/INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.clientWidth && a.scrollWidth > a.clientWidth + 2) out.push('corta ' + (a.className || a.tagName) + ' ' + a.textContent.trim().slice(0, 24));
    l.forEach((b, j) => { if (j <= i || a.contains(b) || b.contains(a)) return; const p = c[i], q = c[j]; if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2 && getComputedStyle(a).position !== 'sticky') out.push((a.className || a.tagName) + ' x ' + (b.className || b.tagName) + ' ' + b.textContent.slice(0, 20)); }); });
  return [...new Set(out)].slice(0, 6); };
module.exports = { CONTRASTE, MAL };
