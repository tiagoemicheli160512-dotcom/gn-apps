/* ═══════════════════════════════════════════════════════════════════════════
   VERSÃO NOVA CHEGA SOZINHA NOS APPS ABERTOS — SEM PERDER O QUE ESTÁ DIGITADO
   ───────────────────────────────────────────────────────────────────────────
   Os apps ficam abertos o dia inteiro nas lojas. O HTML é no-store, mas isso só vale
   ao ABRIR: com a tela aberta desde cedo, a versão publicada à tarde só chegava quando
   alguém fechava e abria o app. (O gn-deploy-update.js cobre só a troca do sw.js, que
   quase nunca muda — um deploy normal não avisava ninguém.)

   Como funciona:
   1. Ao abrir, lê /gn-versao.json (gerado no build por scripts/gn-versao.js) e guarda a
      impressão digital DESTE app (html + .js que ele carrega).
   2. Confere de novo a cada 5 min com a tela visível, ao voltar do fundo e ao voltar a
      internet. Em segundo plano não busca nada.
   3. Se mudou, atualiza sozinho SÓ quando é seguro:
        • ao voltar do fundo, ou
        • depois de 3 min sem ninguém mexer,
      e em ambos só se não houver campo digitado na tela, campo em foco, gravação em
      andamento (POST/PATCH/DELETE/RPC no ar) ou fila do app pendente.
   4. Fora disso, mostra a faixa "Versão nova — toque para atualizar". Com algo digitado,
      o toque pergunta antes.

   Sem o gn-versao.json (abrindo por file:// nas suítes, ou se o build não gerou), fica
   parado e o app se comporta exatamente como antes.

   Ganchos opcionais do app (todos já usados pelo gn-deploy-update):
     window.gnDeployFlush        → manda o que está na fila antes do reload (teto 6 s)
     window.gnDeployOcupadoExtra → true quando o app tem um "editando" próprio
     window.gnVersaoOcupadoExtra → true quando há fila do app ainda não enviada
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.gnVersaoNova) return; // carregado duas vezes: fica o primeiro

  var CFG = {
    url: '/gn-versao.json',
    intervaloMs: 5 * 60 * 1000,      // conferência com a tela visível
    ociosoMs: 3 * 60 * 1000,         // "sem ninguém mexer" pra atualizar sozinho
    ociosoRedeMs: 15 * 1000,         // idem, quando a internet voltou depois de abrir sem ela
    reavaliarMs: 20 * 1000,          // com versão nova pendente, de quanto em quanto reavalia
    tetoModalMs: 15 * 60 * 1000,     // modal/trava aberto sem nada digitado: libera depois disso ocioso
    escondidoValeMs: 20 * 60 * 1000, // campo digitado que saiu da vista (tela de login, aba escondida) deixa de segurar depois disso
    tetoFlushMs: 6000,
    intervaloMinimoRecargaMs: 10 * 60 * 1000, // trava contra recarregar em laço
    minEntreChecagensMs: 30 * 1000   // relógio/internet voltando não viram rajada
  };

  var ativo = /^https?:$/.test(location.protocol);
  var app = (location.pathname.split('/').pop() || 'index.html');
  if (!/\.html$/.test(app)) app = app ? app + '.html' : 'index.html';

  // Impressão digital desta página: a lida ao abrir ou, se ela veio da cópia guardada (sem internet), a da cópia.
  // Sem isso, na volta da rede a versão nova viraria a base e a cópia velha ficaria aberta sem se atualizar.
  var base = window.GN_SEM_REDE && window.GN_SEM_REDE.id || null;
  var motivoRede = false;   // aberto sem internet e ela voltou: recarrega com as mesmas regras (gn-sem-rede.js)
  var pendente = false;     // saiu versão nova e ainda não recarregou
  var ultimaChecagem = 0;
  var checando = false;
  var ultimaInteracao = Date.now();
  var escritasNoAr = 0;
  var timerPendente = null;
  var digitados = [];       // {el, em}: campos em que a pessoa digitou (some ao sair do DOM ou esvaziar)

  // ── Gravações no ar: conta fetch que não é leitura ──────────────────────────────
  if (ativo && typeof window.fetch === 'function') {
    var fetchOriginal = window.fetch;
    window.fetch = function (entrada, opcoes) {
      var metodo = ((opcoes && opcoes.method) || (entrada && typeof entrada === 'object' && entrada.method) || 'GET').toUpperCase();
      var escrita = metodo !== 'GET' && metodo !== 'HEAD';
      var p = fetchOriginal.apply(this, arguments);
      if (!escrita) return p;
      escritasNoAr++;
      var fim = function () { escritasNoAr = Math.max(0, escritasNoAr - 1); };
      p.then(fim, fim);
      return p;
    };
  }

  // ── Uso da tela ───────────────────────────────────────────────────────────────
  // Senha não entra: não é trabalho a perder, e o campo fica no app escondido depois do login.
  var TIPOS_TEXTO = /^(text|search|number|tel|email|url|date|time|datetime-local|month|week)$/i;
  function ehCampoDeTexto(el) {
    if (!el || !el.tagName) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') return TIPOS_TEXTO.test(el.type || 'text');
    return false;
  }
  function marcarUso() { ultimaInteracao = Date.now(); }
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
    window.addEventListener(ev, marcarUso, { capture: true, passive: true });
  });
  document.addEventListener('input', function (e) {
    marcarUso();
    var el = e.target;
    if (!ehCampoDeTexto(el)) return;
    for (var i = 0; i < digitados.length; i++) if (digitados[i].el === el) { digitados[i].em = Date.now(); return; }
    digitados.push({ el: el, em: Date.now() });
  }, true);

  function valorDe(el) {
    try { return el.isContentEditable ? (el.textContent || '') : String(el.value || ''); } catch (e) { return ''; }
  }
  function naTela(el) {
    try { return el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden'; } catch (e) { return true; }
  }
  /* Campo digitado que ainda está no app e não está vazio. Se saiu da vista (o nome de
     usuário na tela de login que ficou escondida, por exemplo), só segura por 20 min. */
  function temDigitado() {
    var agora = Date.now();
    digitados = digitados.filter(function (d) { return d.el.isConnected && valorDe(d.el).trim() !== ''; });
    return digitados.some(function (d) { return naTela(d.el) || agora - d.em < CFG.escondidoValeMs; });
  }
  function campoEmFoco() {
    var el = document.activeElement;
    if (!el || el === document.body) return false;
    if (el.isContentEditable) return true;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
  }
  function visivel(el) {
    var cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function modalAberto() {
    var els = document.querySelectorAll('[id*="modal" i],[class*="modal" i],[id*="overlay" i],[class*="overlay" i]');
    for (var i = 0; i < els.length; i++) if (visivel(els[i])) return true;
    return false;
  }
  function chama(nome) {
    try { return typeof window[nome] === 'function' && !!window[nome](); } catch (e) { return true; }
  }

  /* Por que não dá pra atualizar sozinho agora ('' = pode). Também usado nos testes. */
  function motivoParaEsperar(ociosoHaMs) {
    if (campoEmFoco()) return 'campo em foco';
    if (temDigitado()) return 'campo digitado';
    if (escritasNoAr > 0) return 'salvando';
    if (chama('gnVersaoOcupadoExtra')) return 'fila do app';
    if (chama('gnDeployOcupadoExtra')) return 'editando';
    if (modalAberto() && ociosoHaMs < CFG.tetoModalMs) return 'janela aberta';
    return '';
  }

  // ── Versão ────────────────────────────────────────────────────────────────────
  function lerVersao() {
    return fetch(CFG.url + '?t=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var v = j && j.apps && j.apps[app];
        return typeof v === 'string' && v ? v : null;
      })
      .catch(function () { return null; });
  }

  function checar(origem) {
    if (!ativo || checando || pendente) return Promise.resolve(pendente);
    if (document.visibilityState === 'hidden') return Promise.resolve(false);
    // 'voltou' sempre confere: é a hora em que dá pra atualizar sem atrapalhar ninguém.
    if (origem !== 'abrir' && origem !== 'voltou' && Date.now() - ultimaChecagem < CFG.minEntreChecagensMs) return Promise.resolve(false);
    checando = true;
    ultimaChecagem = Date.now();
    return lerVersao().then(function (v) {
      checando = false;
      if (!v) return false;
      if (base === null) { base = v; return false; }
      if (v !== base) { pendente = true; tentar(origem); return true; }
      return false;
    });
  }

  // ── Aplicar ───────────────────────────────────────────────────────────────────
  function recarregouHaPouco() {
    try {
      var t = parseInt(sessionStorage.getItem('gnVersaoRecarregouEm') || '0', 10);
      return t && Date.now() - t < CFG.intervaloMinimoRecargaMs;
    } catch (e) { return false; }
  }

  function aplicar() {
    if (timerPendente) { clearInterval(timerPendente); timerPendente = null; }
    try { sessionStorage.setItem('gnVersaoRecarregouEm', String(Date.now())); } catch (e) {}
    var espera = Promise.resolve();
    if (typeof window.gnDeployFlush === 'function') {
      try {
        espera = Promise.race([
          Promise.resolve(window.gnDeployFlush()),
          new Promise(function (r) { setTimeout(r, CFG.tetoFlushMs); })
        ]);
      } catch (e) { espera = Promise.resolve(); }
    }
    espera.catch(function () {}).then(function () { gnVersaoNova._recarregar(); });
  }

  function tentar(origem) {
    if (!pendente) return;
    if (document.visibilityState === 'hidden') return; // decide quando voltar
    var ocioso = Date.now() - ultimaInteracao;
    var motivo = motivoParaEsperar(ocioso);
    var podeSozinho = !motivo && !recarregouHaPouco() && (origem === 'voltou' || ocioso >= (motivoRede ? CFG.ociosoRedeMs : CFG.ociosoMs));
    if (podeSozinho) { aplicar(); return; }
    mostrarFaixa();
    if (!timerPendente) timerPendente = setInterval(function () { tentar('relogio'); }, CFG.reavaliarMs);
  }

  function mostrarFaixa() {
    if (document.getElementById('gn-versao-nova-faixa') || !document.body) return;
    var div = document.createElement('div');
    div.id = 'gn-versao-nova-faixa';
    div.setAttribute('role', 'status');
    div.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);' +
      'bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:99999;' +
      'background:#1A1D23;color:#fff;border-radius:14px;padding:10px 12px 10px 14px;font-size:13px;font-weight:700;' +
      'display:flex;align-items:center;gap:10px;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:92vw;width:max-content;' +
      'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.3';
    var txt = document.createElement('span');
    txt.textContent = motivoRede ? '📶 A internet voltou' : '🔄 Versão nova do app';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'gn-versao-nova-btn';
    btn.textContent = 'Toque para atualizar';
    btn.style.cssText = 'background:#E8580A;border:none;border-radius:10px;color:#fff;padding:9px 12px;' +
      'font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;white-space:nowrap;min-height:38px';
    btn.onclick = function () {
      if (temDigitado() || escritasNoAr > 0) {
        var ok = window.confirm('Tem coisa digitada nesta tela que talvez ainda não foi salva.\n\nSe atualizar agora, ela pode se perder. Atualizar mesmo assim?');
        if (!ok) return;
      }
      aplicar();
    };
    div.appendChild(txt);
    div.appendChild(btn);
    document.body.appendChild(div);
  }

  // ── Gatilhos ──────────────────────────────────────────────────────────────────
  if (ativo) {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      if (pendente) tentar('voltou'); else checar('voltou');
    });
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      if (pendente) tentar('voltou'); else checar('voltou');
    });
    window.addEventListener('online', function () { checar('online'); });
    setInterval(function () { checar('relogio'); }, CFG.intervaloMs);
    checar('abrir');
  }

  var gnVersaoNova = {
    cfg: CFG,
    checar: checar,
    tentar: tentar,
    voltouRede: function () { motivoRede = true; pendente = true; tentar('rede'); },
    motivoParaEsperar: function () { return motivoParaEsperar(Date.now() - ultimaInteracao); },
    // O que se perderia numa recarga pedida pela pessoa: 'digitado', 'salvando' ou ''. (gn-home-atualizar.js)
    porSalvar: function () { return temDigitado() ? 'digitado' : (escritasNoAr > 0 || chama('gnVersaoOcupadoExtra') || chama('gnDeployOcupadoExtra')) ? 'salvando' : ''; },
    estado: function () {
      return { ativo: ativo, app: app, base: base, pendente: pendente, escritasNoAr: escritasNoAr,
               ociosoMs: Date.now() - ultimaInteracao, faixa: !!document.getElementById('gn-versao-nova-faixa') };
    },
    _recarregar: function () { window.location.reload(); }, // trocado nos testes
    _fingirOcioso: function (ms) { ultimaInteracao = Date.now() - ms; }
  };
  window.gnVersaoNova = gnVersaoNova;
})();
