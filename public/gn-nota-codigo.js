/* ── Lê o código de barras da nota fiscal numa foto (Entrega, pedido do dono em 02/01/2027) ────
   A chave tem 44 algarismos: UF 2, ano e mês 4, CNPJ 14, modelo 2, série 3, NÚMERO 9, tipo 1, código 8 e o dígito
   que confere os outros 43. Chave que não fecha a conta não existe: nunca vira número.
   Não traz valor nem dia da emissão. Nota manual e papel de pedido não têm chave.
   Este mesmo arquivo roda nos dois lados: na página (window.gnNotaCodigo) e no trabalhador, que faz a leitura
   sem travar a tela. O leitor é o zxing-wasm 3.1.10 (MIT), em public/zxing-3.1.10: só baixa quando a tela da nota abre.
   Qualquer falha = "não leu", e a pessoa digita. Teste: tests/e2e/e2e_nota_codigo.js. */
(function () {
  'use strict';
  var PASTA = 'zxing-3.1.10/';
  // texto lido → { chave, numero, serie, cnpj, ano, mes } ou null
  function chave(t) {
    t = String(t == null ? '' : t).replace(/\s/g, '');
    if (!/^\d{44}$/.test(t)) return null;
    var s = 0, i; for (i = 0; i < 43; i++) s += Number(t[42 - i]) * (2 + i % 8);
    var r = s % 11, dv = r < 2 ? 0 : 11 - r, mes = Number(t.slice(4, 6)), modelo = t.slice(20, 22);
    if (dv !== Number(t[43]) || mes < 1 || mes > 12 || (modelo !== '55' && modelo !== '65')) return null;   // 57 é frete (CT-e)
    return { chave: t, numero: String(Number(t.slice(25, 34))), serie: String(Number(t.slice(22, 25))), cnpj: t.slice(6, 20), ano: 2000 + Number(t.slice(2, 4)), mes: mes };
  }

  if (typeof window === 'undefined') {
    /* global self, importScripts, ZXingWASM */
    var pronto = null;
    var preparar = function () {
      if (!pronto) {
        importScripts(PASTA + 'reader.js');
        pronto = ZXingWASM.prepareZXingModule({ overrides: { locateFile: function (f) { return new URL(PASTA + f, self.location.href).href; } }, fireImmediately: true });
      }
      return pronto;
    };
    self.onmessage = function (e) {
      Promise.resolve().then(preparar).then(function () {
        if (!e.data) return null;                       // só aquecer
        return ZXingWASM.readBarcodes(e.data, { formats: ['Code128'], tryHarder: true, tryRotate: true, tryInvert: false, tryDownscale: true, maxNumberOfSymbols: 12 });
      }).then(function (l) { self.postMessage({ ok: true, textos: (l || []).map(function (x) { return x.text; }), aquecer: !e.data }); })
        .catch(function (x) { pronto = null; self.postMessage({ erro: String(x && x.message || x) }); });
    };
    return;
  }
  if (window.gnNotaCodigo) return;

  var LIMITE = 15000, TOTAL = 12000, AREA = 16e6, obreiro = null, fila = Promise.resolve();
  function parar() { if (obreiro) { obreiro.terminate(); obreiro = null; } }
  function abrir() { if (!obreiro) obreiro = new Worker('gn-nota-codigo.js'); return obreiro; }
  function pedir(msg, levar, prazo) {
    return new Promise(function (ok, nao) {
      var w = abrir(), t = setTimeout(function () { parar(); nao(new Error('demorou')); }, prazo);
      w.onmessage = function (e) { clearTimeout(t); if (e.data.erro) { parar(); nao(new Error(e.data.erro)); } else ok(e.data.textos); };
      w.onerror = function (e) { clearTimeout(t); parar(); nao(new Error(e.message || 'leitor')); };
      w.postMessage(msg, levar || []);
    });
  }
  function emFila(f) { var p = fila.then(f, f); fila = p.catch(function () {}); return p; }
  // Deixa o leitor baixado antes de a pessoa tirar a foto.
  function aquecer() { if (!window.Worker || !window.WebAssembly) return; emFila(function () { return pedir(null, null, 40000); }).catch(function () {}); }

  // passo = { k: tamanho, g: giro em graus, n: nitidez }
  function pontos(img, o) {
    var W = img.naturalWidth * o.k, H = img.naturalHeight * o.k, r = (o.g || 0) * Math.PI / 180, s = Math.abs(Math.sin(r)), q = Math.abs(Math.cos(r));
    var c = document.createElement('canvas'); c.width = Math.round(W * q + H * s); c.height = Math.round(W * s + H * q);
    var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#777'; x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2); x.rotate(r); x.drawImage(img, -W / 2, -H / 2, W, H);
    var d = x.getImageData(0, 0, c.width, c.height); c.width = c.height = 0;
    return o.n ? avivar(d, o.n) : d;
  }
  // Foto tremida ou fora de foco: aumenta a diferença de cada ponto para os vizinhos do lado, em cinza.
  function avivar(d, n) {
    var p = d.data, w = d.width, h = d.height, f = new Uint8Array(w * h), i, x, y;
    for (i = 0; i < f.length; i++) f[i] = (p[i * 4] * 3 + p[i * 4 + 1] * 6 + p[i * 4 + 2]) / 10;
    for (y = 0; y < h; y++) for (x = n; x < w - n; x++) {
      i = y * w + x; var v = f[i] * 4 - (f[i - n] + f[i + n]) * 1.5;
      p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    return d;
  }
  function achar(textos) { for (var i = 0; i < (textos || []).length; i++) { var c = chave(textos[i]); if (c) return c; } return null; }
  function nativo(img) {     // Android: o do próprio celular, sem baixar nada
    if (!('BarcodeDetector' in window)) return Promise.resolve(null);
    return Promise.resolve().then(function () { return new window.BarcodeDetector({ formats: ['code_128'] }).detect(img); })
      .then(function (l) { return achar(l.map(function (b) { return b.rawValue; })); }).catch(function () { return null; });
  }
  // arquivo da câmera (o ORIGINAL, antes de encolher) → promessa de chave ou null. Nunca rejeita.
  function ler(arq) {
    var url = URL.createObjectURL(arq), img = new Image(), ini = Date.now();
    return new Promise(function (ok, nao) { img.onload = ok; img.onerror = function () { nao(new Error('imagem')); }; img.src = url; })
      .then(function () { return nativo(img); })
      .then(function (c) {
        if (c || !window.Worker || !window.WebAssembly) return c;
        var area = img.naturalWidth * img.naturalHeight, cheio = Math.min(1, Math.sqrt(AREA / area));
        var passos = [{ k: cheio }, { k: cheio * 0.6 }, { k: cheio, n: 3 }, { k: cheio * 0.8, g: 17 }, { k: cheio * 0.8, g: -17 }, { k: cheio * 0.8, g: 34 }, { k: cheio * 0.8, g: -34 }];
        if (area < 2.5e6) passos.splice(1, 0, { k: 2 }, { k: 2, n: 3 });    // foto pequena: aumentar ajuda
        return passos.reduce(function (p, k) {
          return p.then(function (r) { if (r || Date.now() - ini > TOTAL) return r; return emFila(function () { var d = pontos(img, k); return pedir(d, [d.data.buffer], LIMITE); }).then(achar); });
        }, Promise.resolve(null));
      })
      .catch(function (e) { if (window.gnLogError) window.gnLogError('notaCodigo:ler', e); return null; })
      .then(function (r) { URL.revokeObjectURL(url); return r; });
  }
  window.gnNotaCodigo = { chave: chave, ler: ler, aquecer: aquecer, parar: parar };
})();
