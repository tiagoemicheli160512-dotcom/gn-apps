/* ── Vídeo no alerta urgente (Home, pedido do dono em 25/12/2026) ───────────────────────────
   Quem manda (🚨 Alertar lojas) pode anexar UM vídeo MP4 de até 30 MB. Quem recebe assiste dentro do
   aviso, e o "Li e entendi" só libera com 90% assistido (pular pro fim não conta).
   NUNCA prende por causa do vídeo: não abriu, ou parou 20 s sem andar, libera assim mesmo.

   O arquivo vai pro armazenamento gn-videos com o nome que o banco dá (gn_alerta_video_novo, crachá de
   mestre/supervisor); o alerta guarda só esse nome (gn_alertas_urgentes.video). Sem vídeo, tudo é
   igual a antes. Teste: tests/e2e/e2e_alerta_video.js. */
(function () {
  'use strict';
  if (window.gnAlertaVideo) return;
  var MAX = 30 * 1048576, PARTE = 0.9;
  var REGRA = { parado: 20000, solto: false };  // ms sem andar até liberar (o teste encurta); solto = não prende (app Caixa)
  var NOME = /^alertas\/[0-9a-f-]{36}\.mp4$/;   // só o que o banco dá; outra coisa não vira endereço
  var _livre = {};      // id do alerta → 'visto' | 'falhou'
  var _envio = null;    // { arq, url } escolhido no modal
  var _relogio = null;

  function base(p) { return window.GN_SB_URL + '/storage/v1/object/' + p; }
  function tem(row) { return !!(row && NOME.test(row.video || '')); }
  function endereco(row) { return base('public/gn-videos/' + row.video); }
  function mb(n) { return (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }

  // ── Quem recebe ───────────────────────────────────────────────────────────────────────
  function preso(row) { return !REGRA.solto && tem(row) && !_livre[row.id]; }
  function bloco(row) {
    if (!tem(row)) return '';
    var id = String(row.id).replace(/\D/g, ''), falhou = _livre[row.id] === 'falhou';
    return '<div class="av-lugar" data-av-lugar="' + id + '"><video data-av="' + id + '" src="' + endereco(row) + '" controls playsinline preload="metadata" controlslist="nodownload" ' +
      'style="display:block;width:100%;max-height:52vh;background:#000;border-radius:10px"></video></div>' +
      '<div data-av-txt="' + id + '" style="color:#fff;font-size:13px;font-weight:700;line-height:1.4;margin:7px 0 9px">' +
      (falhou ? '⚠️ O vídeo não carregou. Pode confirmar assim mesmo. <span data-av-de-novo="' + id + '" style="text-decoration:underline;cursor:pointer">Tentar de novo</span>'
        : _livre[row.id] ? '✅ Vídeo assistido' : REGRA.solto ? '🎬 Assista ao vídeo quando puder' : '🎬 Assista ao vídeo para liberar o botão') + '</div>';
  }
  function botaoPreso() { return '<span class="btn-item" aria-disabled="true" style="opacity:.6;cursor:not-allowed">🔒 Li e entendi</span>'; }

  // O aviso é redesenhado quando chega outro alerta ou quando o botão libera. O vídeo que está na tela
  // vai junto, no ponto em que estava; sem isto ele recomeçaria.
  function guardar(el) {
    return Array.prototype.map.call(el ? el.querySelectorAll('video[data-av]') : [], function (v) { return { v: v, id: v.dataset.av, tocando: !v.paused && !v.ended }; });
  }
  function devolver(el, guardados) {
    guardados.forEach(function (g) {
      var novo = el.querySelector('video[data-av="' + g.id + '"]'); if (!novo) return;
      novo.replaceWith(g.v);
      if (g.tocando) { var p = g.v.play(); if (p && p.catch) p.catch(function () {}); }
    });
  }
  // Em tela cheia não redesenha: tiraria a pessoa do vídeo. Ao sair, redesenha.
  function emTelaCheia() { var f = document.fullscreenElement || document.webkitFullscreenElement; return !!(f && f.matches && f.matches('video[data-av]')); }
  function redesenhar() { if (!emTelaCheia() && document.getElementById('alerta-urgente-overlay') && typeof window._mostrarAlertaUrgenteOverlay === 'function') window._mostrarAlertaUrgenteOverlay(); }
  function liberar(id, como) { if (_livre[id] === 'visto' || _livre[id] === como) return; _livre[id] = como; redesenhar(); }

  function visto(v) {
    var s = 0; for (var i = 0; i < v.played.length; i++) s += v.played.end(i) - v.played.start(i);
    return v.duration > 0 && isFinite(v.duration) ? s / v.duration : 0;
  }
  function parar() { clearTimeout(_relogio); _relogio = null; }
  function vigiar(v) { parar(); _relogio = setTimeout(function () { if (v.isConnected && !v.paused) liberar(v.dataset.av, 'falhou'); }, REGRA.parado); }
  function ouvir(ev, fn) { document.addEventListener(ev, function (e) { var v = e.target; if (v && v.matches && v.matches('video[data-av]')) fn(v); }, true); }
  ouvir('play', vigiar); ouvir('waiting', vigiar); ouvir('pause', parar);
  function andou(v) {
    if (v.paused || v.ended) parar(); else vigiar(v);
    var p = visto(v), id = v.dataset.av;
    if (p >= PARTE) return liberar(id, 'visto');
    if (_livre[id]) return;
    var t = document.querySelector('[data-av-txt="' + id + '"]');
    if (t) t.textContent = v.ended ? '🎬 Faltou assistir uma parte: você viu ' + Math.floor(p * 100) + '%' : '🎬 Assistido: ' + Math.floor(p * 100) + '%';
  }
  ouvir('timeupdate', andou); ouvir('ended', andou);
  ouvir('error', function (v) { parar(); liberar(v.dataset.av, 'falhou'); });
  document.addEventListener('fullscreenchange', redesenhar);
  document.addEventListener('webkitfullscreenchange', redesenhar);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-av-de-novo]'); if (!b) return;
    var v = document.querySelector('video[data-av="' + b.dataset.avDeNovo + '"]');
    if (v) { v.load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  });

  // ── Quem manda ────────────────────────────────────────────────────────────────────────
  // Lê o começo do arquivo e o índice (moov): tem que ser MP4 com imagem H.264, que abre em qualquer
  // celular. Vídeo da câmera de alguns aparelhos vem em H.265, que não abre em todos.
  async function conferir(arq) {
    if (!arq || !arq.size) return 'Não consegui ler esse arquivo.';
    var zap = ' Mande o vídeo para você mesmo no WhatsApp, salve e escolha o que voltou.';
    if (arq.size > MAX) return 'O vídeo tem ' + mb(arq.size) + ' e o limite é 30 MB.' + zap;
    var pos = 0, primeiro = true;
    while (pos + 8 <= arq.size) {
      var d = new DataView(await arq.slice(pos, pos + 16).arrayBuffer()), tam = d.getUint32(0), tipo = '';
      for (var i = 4; i < 8; i++) tipo += String.fromCharCode(d.getUint8(i));
      if (primeiro && tipo !== 'ftyp') return 'Esse arquivo não é um vídeo MP4.' + zap;
      primeiro = false;
      if (tam === 1 && d.byteLength >= 16) tam = d.getUint32(8) * 4294967296 + d.getUint32(12);
      if (tam === 0) tam = arq.size - pos;
      if (tam < 8) break;
      if (tipo === 'moov') {
        var txt = new TextDecoder('latin1').decode(await arq.slice(pos, pos + tam).arrayBuffer());
        return /avc[13]/.test(txt) ? '' : 'Esse formato de vídeo não abre em todo celular.' + zap;
      }
      pos += tam;
    }
    return 'O vídeo parece incompleto.' + zap;
  }

  function limpar() { if (_envio) URL.revokeObjectURL(_envio.url); _envio = null; }
  function montar(caixa) {
    limpar(); if (!caixa) return;
    caixa.innerHTML = '<input type="file" accept="video/*" id="_alerta-video-arq" style="display:none"><div id="_alerta-video-corpo"></div>';
    var arq = caixa.querySelector('input');
    arq.addEventListener('change', async function () {
      var f = arq.files && arq.files[0]; arq.value = ''; if (!f) return;
      corpo('<div style="font-size:13px;color:var(--t2);padding:10px 0">Conferindo o vídeo…</div>');
      var erro; try { erro = await conferir(f); } catch (e) { erro = 'Não consegui ler esse arquivo.'; }
      if (!caixa.isConnected) return;
      limpar(); if (erro) return vazio(erro);
      _envio = { arq: f, url: URL.createObjectURL(f) };
      corpo('<video src="' + _envio.url + '" controls playsinline style="display:block;width:100%;max-height:34vh;background:#000;border-radius:10px"></video>' +
        '<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><span id="_alerta-video-txt" style="flex:1;font-size:13px;color:var(--t2)">🎬 ' + mb(f.size) + '. "Li e entendi" só libera depois de assistir.</span>' +
        '<button type="button" id="_alerta-video-tirar" style="min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--t4);background:none;color:var(--t1);font-family:inherit;font-weight:700;font-size:13px">Tirar</button></div>');
      caixa.querySelector('#_alerta-video-tirar').onclick = function () { limpar(); vazio(); };
    });
    function corpo(h) { caixa.querySelector('#_alerta-video-corpo').innerHTML = h; }
    function vazio(erro) {
      corpo('<button type="button" id="_alerta-video-btn" style="width:100%;min-height:46px;border-radius:10px;border:1.5px dashed var(--t4);background:none;color:var(--t1);font-family:inherit;font-weight:700;font-size:14px;cursor:pointer">🎬 Anexar vídeo (opcional)</button>' +
        (erro ? '<div role="alert" style="font-size:13px;line-height:1.4;color:var(--txt-red,#b91c1c);margin-top:6px">⚠️ ' + erro + '</div>' : ''));
      caixa.querySelector('#_alerta-video-btn').onclick = function () { arq.click(); };
    }
    vazio();
  }

  // Sobe o vídeo escolhido. { ok, arquivo } | { ok:false, erro, cancelado }. modal fechado no meio = desistiu.
  async function subir(quem, modal, aviso) {
    var r = await window.gnRpcCracha('gn_alerta_video_novo', {}, quem);
    if (!r || !r.ok) return { ok: false, cancelado: !!(r && r.cancelado), erro: (r && r.erro) || '' };
    if (!NOME.test(r.data || '') || !_envio) return { ok: false, erro: 'Não consegui preparar o envio.' };
    var arquivo = r.data, arq = _envio.arq;
    return new Promise(function (fim) {
      var x = new XMLHttpRequest(), ronda = setInterval(function () { if (!modal.isConnected) x.abort(); }, 300);
      var acabar = function (o) { clearInterval(ronda); fim(o); };
      x.open('POST', base('gn-videos/' + arquivo));
      x.setRequestHeader('apikey', window.GN_SB_KEY); x.setRequestHeader('Authorization', 'Bearer ' + window.GN_SB_KEY);
      x.setRequestHeader('Content-Type', 'video/mp4'); x.setRequestHeader('Cache-Control', 'max-age=31536000');
      x.upload.onprogress = function (e) { if (e.lengthComputable) aviso(Math.floor(100 * e.loaded / e.total)); };
      x.onload = function () { acabar(x.status >= 200 && x.status < 300 ? { ok: true, arquivo: arquivo } : { ok: false, erro: 'O vídeo não subiu (erro ' + x.status + ').' }); };
      x.onerror = function () { acabar({ ok: false, erro: 'A internet caiu durante o envio do vídeo.' }); };
      x.onabort = function () { acabar({ ok: false, cancelado: true, fechou: true }); };
      x.send(arq);
    });
  }

  window.gnAlertaVideo = { bloco: bloco, preso: preso, botaoPreso: botaoPreso, guardar: guardar, devolver: devolver, emTelaCheia: emTelaCheia, tem: tem, endereco: endereco,
    montar: montar, limpar: limpar, escolhido: function () { return !!_envio; }, subir: subir, conferir: conferir, REGRA: REGRA };
})();
