/* ── A folha "como resolver" por cima da trava (02/01/2027, pedido do dono) ──────────────────
   Quem chama: window.gnTravaVideo(tipo), em gn-travas-registro.js. Os assuntos, passos e vídeos são os da Ajuda
   (gn-ajuda-conteudo.js): um lugar só para corrigir. Este arquivo só baixa no toque.
   Só mostra: não libera, não grava, não mexe na trava. Fica numa camada própria (shadow DOM), para o estilo do app
   não entrar nela nem o dela sair; a trava pode ser redesenhada por baixo que o vídeo continua. Teste: e2e_travas_video.js */
(function () {
  'use strict';
  if (window.gnTravaVideoAbrir) return;
  var CSS = ':host{all:initial}*{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent}' +
    '.f{position:fixed;inset:0;z-index:2147483647;background:#17130F;color:#F7F3EE;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:16px;line-height:1.45;display:flex;flex-direction:column}' +
    'button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}:focus-visible{outline:3px solid #60A5FA;outline-offset:2px}' +
    'header{flex:none;display:flex;align-items:center;gap:10px;padding:10px 12px 10px 18px;border-bottom:1px solid rgba(255,255,255,.12)}header h1{flex:1;min-width:0;font-size:19px;line-height:1.2;font-weight:800;outline:none}' +
    '.x{flex:none;width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.12);font-size:22px;line-height:1}' +
    'main{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 16px 20px}.c{max-width:900px;margin:0 auto}' +
    '.v{position:relative;width:min(100%,300px,34vh);min-width:210px;margin:0 auto 16px}video{display:block;width:100%;aspect-ratio:1/2;background:#000;border-radius:18px;object-fit:contain}' +
    '.v button{position:absolute;left:50%;top:78%;width:72px;height:72px;margin:-36px;border-radius:50%;background:#fff;color:#C2410C;font-size:27px;padding-left:6px;box-shadow:0 4px 18px rgba(0,0,0,.5)}' +
    '.s{font-size:14px;color:#F5D98A;text-align:center;margin:-6px 0 14px}h2{font-size:16px;font-weight:800;margin:0 0 4px}' +
    'ol{list-style:none;padding:0;counter-reset:p}li{counter-increment:p;display:flex;gap:12px;padding:10px 0;border-top:1px solid rgba(255,255,255,.12)}li:first-child{border-top:0}li div{min-width:0;overflow-wrap:anywhere}' +
    'li::before{content:counter(p);flex:none;width:28px;height:28px;border-radius:50%;background:#E8580A;color:#fff;font-weight:800;font-size:14.5px;display:grid;place-items:center}' +
    '.d{background:rgba(245,217,138,.13);color:#F8E3A8;border-radius:14px;padding:11px 14px;margin-top:12px}' +
    '.o{margin-top:18px}.o button{display:block;width:100%;min-height:50px;text-align:left;background:rgba(255,255,255,.08);border-radius:14px;padding:10px 14px;margin-top:8px;font-weight:700}' +
    'footer{flex:none;padding:10px 16px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid rgba(255,255,255,.12)}footer button{display:block;width:100%;max-width:520px;margin:0 auto;min-height:52px;border-radius:999px;background:#E8580A;color:#fff;font-weight:800;font-size:17px}' +
    '@media (min-width:800px){.t{display:grid;grid-template-columns:300px minmax(0,1fr);gap:32px;align-items:start}.v{width:min(300px,36vh);margin:0 auto 16px}}';
  var _host = null, _antes = null;
  function _esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function _tempo(s) { return s < 90 ? s + ' segundos' : Math.round(s / 60) + ' minutos'; }
  function fechar() {
    if (!_host) return;
    document.removeEventListener('keydown', _tecla, true);
    _host.remove(); _host = null;                       // some com o vídeo junto: o som para
    try { if (_antes && _antes.isConnected) _antes.focus({ preventScroll: true }); } catch (e) {}
  }
  function _tecla(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); fechar(); } }
  function _pintar(raiz, lista, x) {
    var outros = lista.filter(function (y) { return y !== x; }), m = raiz.querySelector('main');
    raiz.querySelector('h1').textContent = x.titulo;
    m.innerHTML = '<div class="c"><div class="' + (x.video ? 't' : '') + '">' +
      (x.video ? '<div><div class="v"><video playsinline controls preload="none" poster="ajuda/' + x.video.replace('.mp4', '.jpg') + '" src="ajuda/' + x.video + '"></video></div><p class="s">Vídeo de ' + _tempo(x.dur) + ', com voz</p></div>' : '') +
      '<div><h2>Passo a passo</h2><ol>' + x.passos.map(function (p) { return '<li><div>' + p + '</div></li>'; }).join('') + '</ol>' + (x.dica ? '<div class="d">💡 ' + x.dica + '</div>' : '') +
      (outros.length ? '<div class="o"><h2>Não é bem isso?</h2>' + outros.map(function (y) { return '<button data-v="' + _esc(y.id) + '">' + (y.video ? '▶ ' : '📖 ') + _esc(y.titulo) + '</button>'; }).join('') + '</div>' : '') + '</div></div></div>';
    m.scrollTop = 0;
    [].forEach.call(m.querySelectorAll('[data-v]'), function (b) { b.onclick = function () { _pintar(raiz, lista, lista.filter(function (y) { return y.id === b.getAttribute('data-v'); })[0]); }; });
    // Pediu o vídeo: já começa. Se o aparelho não deixar começar sozinho, fica o botão grande.
    var v = m.querySelector('video'); if (!v) return;
    var bt = document.createElement('button'); bt.textContent = '▶'; bt.setAttribute('aria-label', 'Assistir ao vídeo');
    bt.onclick = function () { bt.remove(); _tocar(v, bt); };
    _tocar(v, bt);
    v.onerror = function () { bt.remove(); var s = m.querySelector('.s'); if (s) s.textContent = 'O vídeo não abriu agora. Siga o passo a passo.'; };
  }
  function _tocar(v, bt) { try { var r = v.play(); if (r && r.catch) r.catch(function () { if (v.isConnected && !v.error) v.parentNode.appendChild(bt); }); } catch (e) { v.parentNode.appendChild(bt); } }
  window.gnTravaVideoAbrir = function (ids) {
    var lista = ids.map(function (i) { return window.gnAjuda.assuntos.filter(function (a) { return a.id === i; })[0]; }).filter(Boolean);
    if (!lista.length) return false;
    fechar();
    _antes = document.activeElement;
    _host = document.createElement('div'); _host.id = 'gn-trava-video';
    var raiz = _host.attachShadow({ mode: 'open' });
    raiz.innerHTML = '<style>' + CSS + '</style><div class="f" role="dialog" aria-modal="true" aria-label="Como resolver"><header><h1 tabindex="-1"></h1><button class="x" aria-label="Fechar">✕</button></header><main></main><footer><button class="ok">Entendi, voltar e resolver</button></footer></div>';
    document.body.appendChild(_host);
    raiz.querySelector('.x').onclick = raiz.querySelector('.ok').onclick = fechar;
    document.addEventListener('keydown', _tecla, true);
    _pintar(raiz, lista, lista[0]);
    try { raiz.querySelector('h1').focus({ preventScroll: true }); } catch (e) {}
    return true;
  };
  window.gnTravaVideoFechar = fechar;
})();
