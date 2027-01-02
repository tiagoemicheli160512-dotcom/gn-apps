// Desenha uma nota INVENTADA (folha A4 com o código de barras de verdade) fotografada pelo celular, dentro do navegador.
// Uso: const jpg = await danfe(page, { numero: 2481630, ... }) → Buffer JPEG. `chave(...)` monta a chave com o dígito certo.
function chave(o) {
  const c = '33' + (o.aamm || '2701') + (o.cnpj || '11222333000181') + (o.modelo || '55') + '001' + String(o.numero).padStart(9, '0') + '1' + '12345678';
  let s = 0; for (let i = 0; i < 43; i++) s += Number(c[42 - i]) * (2 + i % 8);
  const r = s % 11; return c + (r < 2 ? 0 : 11 - r);
}
const PADROES = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
function barras(t) {
  const v = [105]; for (let i = 0; i < t.length; i += 2) v.push(Number(t.slice(i, i + 2)));
  v.push(v.reduce((s, x, i) => s + x * (i || 1), 0) % 103, 106); return v.map(x => PADROES[x]).join('');
}
// largura/altura = pontos da foto; giro em graus; folha = parte da foto que a folha ocupa; borra = desfoque em pontos
function danfe(page, o) {
  const k = o.chave || chave(o);
  return page.evaluate(async o => {
    const A = 1240, B = 1754, f = document.createElement('canvas'); f.width = A * 2; f.height = B * 2; const x = f.getContext('2d'); x.scale(2, 2);
    x.fillStyle = '#fff'; x.fillRect(0, 0, A, B); x.fillStyle = '#111'; x.font = 'bold 30px sans-serif'; x.fillText('FORNECEDOR MODELO LTDA', 70, 130); x.fillText('DANFE', 560, 110); x.font = '20px sans-serif'; x.fillText('Nº ' + o.num, 560, 190);
    let u = 690, m = 470 / [...o.b].reduce((s, c) => s + Number(c), 0); if (!o.semCodigo) [...o.b].forEach((c, i) => { const w = Number(c) * m; if (i % 2 === 0) x.fillRect(u, 80, w, 75); u += w; });
    x.font = '16px sans-serif'; x.fillText(o.k.replace(/(.{4})/g, '$1 '), 690, 185); x.lineWidth = 2;
    for (let y = 230; y < B - 80; y += 62) { x.strokeRect(60, y, A - 120, 62); x.fillText('ITEM DE EXEMPLO ' + y + '     10,000 KG     R$ 100,00', 80, y + 38); }
    const c = document.createElement('canvas'); c.width = o.largura; c.height = o.altura; const g = c.getContext('2d'); g.fillStyle = '#4a3b2e'; g.fillRect(0, 0, c.width, c.height);
    const e = o.folha * Math.min(c.width / (A * 2), c.height / (B * 2)); g.translate(c.width / 2, c.height / 2); g.rotate(o.giro * Math.PI / 180); g.scale(e, e * 0.96); if (o.perto) g.translate(-(925 * 2 - A), B - 130 * 2); g.filter = o.borra ? 'blur(' + o.borra + 'px)' : 'none'; g.drawImage(f, -A, -B);
    g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none'; const l = g.createLinearGradient(0, 0, c.width, c.height); l.addColorStop(0, 'rgba(0,0,0,.05)'); l.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = l; g.fillRect(0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', o.jpg)); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s);
  }, Object.assign({ largura: 3000, altura: 4000, giro: 2, folha: 0.9, borra: 0, jpg: 0.85, num: String(o.numero) }, o, { k, b: barras(k) })).then(t => Buffer.from(t, 'base64'));
}
module.exports = { chave, danfe };
