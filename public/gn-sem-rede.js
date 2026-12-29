/* ── Abrir sem internet: a parte da página (29/12/2026) ───────────────────────────────────────
   A cópia do app mora no sw.js. Aqui ficam só duas coisas, na Home e no Lojas:
   1. Com internet, um tempo depois de abrir, pede para guardar a cópia desta versão. Com a tela
      quieta e sem atrapalhar a abertura; se já está guardada, só confere (uma pergunta pequena).
   2. Aberto da cópia (window.GN_SEM_REDE, marca posta pelo sw.js), mostra que está sem internet e
      de quando é a cópia. Quando a rede volta, a página recarrega do servidor (números, travas e versão do dia), com as
      regras do gn-versao-nova.js: nunca com campo digitado, gravação ou fila pendente. */
(function () {
  'use strict';
  if (window.gnSemRede || window.name === 'gn-teste' || !/^https?:$/.test(location.protocol)) return;
  var app = location.pathname.split('/').pop(), marca = window.GN_SEM_REDE || null, ESPERA = 12000, DE_NOVO = 6 * 3600000, ultimo = 0;

  function guardar() {
    if (!('serviceWorker' in navigator) || document.hidden || navigator.onLine === false) return;
    if (Date.now() - ultimo < DE_NOVO) return; ultimo = Date.now();
    navigator.serviceWorker.ready.then(function (r) { if (r.active) r.active.postMessage({ type: 'GN_GUARDAR_APP', app: app }); }).catch(function () {});
  }
  // A internet voltou de verdade? O aparelho pode estar no wi-fi sem internet, então pergunta ao servidor.
  function temRede() {
    return fetch('/gn-versao.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return !!(j && j.apps); }).catch(function () { return false; });
  }
  function quando(ms) {
    var d = new Date(ms), h = new Date(), hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === h.toDateString() ? 'hoje, ' + hora : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + hora;
  }
  var TXT = {
    'gn-lojas.html': 'O que você contar ou lançar fica guardado neste aparelho e sobe quando a internet voltar. Não limpe os dados do navegador.',
    'gn-home.html': 'Os números e avisos podem não aparecer.'
  };
  function faixa() {
    if (document.getElementById('gnSemRede') || !document.body) return;
    var f = document.createElement('div'); f.id = 'gnSemRede'; f.setAttribute('role', 'status');
    f.style.cssText = 'position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top,0px));z-index:99990;max-width:480px;margin:0 auto;background:#1A1D23;color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 6px 20px rgba(0,0,0,.35);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.35;display:flex;gap:10px;align-items:center';
    f.innerHTML = '<div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:800">📴 Sem internet</div><div data-t style="font-size:12.5px;margin-top:2px"></div></div><button type="button" style="flex:none;min-height:40px;min-width:52px;border:none;border-radius:10px;background:#E8580A;color:#fff;font-size:14px;font-weight:800;font-family:inherit">OK</button>';
    f.querySelector('[data-t]').textContent = (TXT[app] || '') + ' App guardado ' + quando(marca.conferido) + '.';
    f.querySelector('button').onclick = function () { f.remove(); selo(); };
    document.body.appendChild(f);
    // Só promete o Lojas se a cópia dele estiver neste aparelho (quem nunca abriu o Lojas aqui não tem).
    if (app === 'gn-home.html' && window.caches) caches.open('gn-off|meta').then(function (c) { return c.match('/gn-lojas.html'); }).then(function (r) {
      var t = f.querySelector('[data-t]'); if (r) t.textContent = t.textContent.replace('aparecer.', 'aparecer. O Lojas também abre sem internet.');
    }).catch(function () {});
  }
  function selo() {   // fechada a faixa, fica um selo pequeno; tocar abre de novo
    if (!marca || document.getElementById('gnSemRedeSelo')) return;
    var b = document.createElement('button'); b.id = 'gnSemRedeSelo'; b.type = 'button'; b.textContent = '📴 Sem internet';
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(2px + env(safe-area-inset-top,0px));z-index:99990;min-height:28px;border:none;border-radius:0 0 10px 10px;background:#1A1D23;color:#fff;font:800 12px system-ui,sans-serif;padding:4px 12px';
    b.onclick = function () { b.remove(); faixa(); };
    document.body.appendChild(b);
  }
  function tirar() { ['gnSemRede', 'gnSemRedeSelo'].forEach(function (i) { var e = document.getElementById(i); if (e) e.remove(); }); }
  var olhando = false;
  function conferir() {
    if (!marca || olhando || document.hidden) return Promise.resolve(false);
    olhando = true;
    return temRede().then(function (ok) {
      olhando = false; if (!ok || !marca) return false;
      marca = null; clearInterval(relogio); tirar();
      if (window.gnVersaoNova) window.gnVersaoNova.voltouRede();   // recarrega quando ninguém estiver mexendo; antes disso, faixa
      return true;
    });
  }
  var relogio = null;
  if (marca) {
    if (document.body) faixa(); else document.addEventListener('DOMContentLoaded', faixa);
    relogio = setInterval(conferir, 15000);
    window.addEventListener('online', function () { setTimeout(conferir, 800); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) conferir(); });
  } else {
    window.addEventListener('load', function () { setTimeout(guardar, ESPERA); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(guardar, ESPERA); });
  }
  window.gnSemRede = { conferir: conferir, sem: function () { return !!marca; }, _guardar: function () { ultimo = 0; guardar(); } };
})();
