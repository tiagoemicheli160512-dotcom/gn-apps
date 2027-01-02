/* ── Página Inicial e Painel: o botão ↻ atualiza tudo de verdade ──────────────────────────
   Pedido do Tiago (02/01/2027): "era para puxar todas as informações sempre, 100%. Só que às vezes não acontece."
   Antes ele refazia só o miolo do Painel e os números dos botões: para o gerente, nenhum cartão da loja. E voltava ao
   normal na hora, com os dados ainda chegando, sem dizer se a internet falhou.
   Agora recarrega a página (dados e versão do app) e volta na mesma loja, aba, período e altura:
     1. tem coisa digitada, gravação no ar ou notas do Google por salvar = pergunta antes;
     2. confere a internet ANTES: sem ela, não recarrega e a tela fica como estava;
     3. "Atualizando…" até a última consulta voltar, e então "Atualizado às 09:58", ou quantas partes falharam.
   Não escreve no botão: era isso que trazia a palavra "Atualizar" de volta no celular e cortava o nome da pessoa.
   Teste: tests/e2e/e2e_home_atualizar.js. */
(function () {
  'use strict';
  var K = 'gn_home_atualizando', VALE = 60000, QUIETO = 1200, TETO = 30000, TESTE_REDE = 8000;
  // Respostas guardadas por alguns minutos (trava "liberada", cartões): saem junto, senão o ↻ não traria tudo.
  var GUARDADOS = ['gn_avalacesso_cache', 'gn_cartoes_v1', 'gn_entregaacesso_cache', 'gn_escala_cache', 'gn_nfacesso_cache', 'gn_semlanc_cache', 'gn_utens_min_cache', 'gn_validade_cache', 'gn_vendahist_cache'];
  var rodando = false, noAr = 0, falhas = 0, ultimo = 0, volta = null;
  function id(x) { return document.getElementById(x); }
  function http() { return /^https?:$/.test(location.protocol); }
  function botoes(liga) {
    [].forEach.call(document.querySelectorAll('#btn-atualizar,#sbn-btn-atualizar,[data-pc="atualizar"]'), function (b) { b.disabled = liga; b.style.opacity = liga ? '.5' : ''; if (liga) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); });
  }
  var some = null;
  function aviso(txt, tipo) {
    var e = id('gn-atualizar-aviso');
    if (!e) {
      e = document.createElement('div'); e.id = 'gn-atualizar-aviso'; e.setAttribute('role', 'status');
      e.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(64px + env(safe-area-inset-top,0px));z-index:99998;max-width:92vw;width:max-content;box-sizing:border-box;' +
        'padding:10px 16px;border-radius:14px;font:700 14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35);cursor:pointer;text-align:center';
      e.onclick = function () { e.remove(); };
      document.body.appendChild(e);
    }
    e.style.background = tipo === 'ok' ? '#166534' : tipo === 'ruim' ? '#9A3412' : '#1A1D23';
    if (e.textContent !== txt) e.textContent = txt;
    clearTimeout(some); if (tipo) some = setTimeout(function () { e.remove(); }, tipo === 'ok' ? 4000 : 12000);
  }
  // O que se perderia ao recarregar ('' = nada).
  function perde() {
    try { var g = window.gnGooglePainel && gnGooglePainel._estado(); if (g && (g.conf || (g.texto || '').trim())) return 'As notas do Google ainda não foram salvas.'; } catch (e) {}
    var v = window.gnVersaoNova && gnVersaoNova.porSalvar ? gnVersaoNova.porSalvar() : '';
    return v === 'digitado' ? 'Tem coisa digitada nesta tela que talvez não foi salva.' : v ? 'O app ainda está salvando.' : '';
  }
  function temRede() {
    if (!http()) return Promise.resolve(true);
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, TESTE_REDE);
    return fetch('/gn-versao.json?t=' + Date.now(), { cache: 'no-store', signal: c.signal }).then(function (r) { clearTimeout(t); return r.status < 500; }, function () { clearTimeout(t); return false; });
  }
  function lugar() {
    var o = { em: Date.now(), y: window.scrollY || 0 };
    try { o.painel = [_dashTab, _dashPer, _dashWoff, _dashMoff, _dashDoff, _dashToff, _dashLivreDe, _dashLivreAte, _dashLoff]; o.loja = masterLoja; } catch (e) {}
    return o;
  }
  async function atualizar() {
    if (rodando) return;
    var p = perde();
    if (p && !window.confirm(p + '\n\nSe atualizar agora, pode se perder. Atualizar mesmo assim?')) return;
    rodando = true; botoes(true); aviso('Atualizando…');
    if (!await temRede()) { rodando = false; botoes(false); aviso('Sem internet agora. Nada mudou na tela: tente de novo daqui a pouco.', 'ruim'); return; }
    try { sessionStorage.setItem(K, JSON.stringify(lugar())); } catch (e) {}
    if (typeof window.gnDeployFlush === 'function') { try { await Promise.race([window.gnDeployFlush(), new Promise(function (r) { setTimeout(r, 6000); })]); } catch (e) {} }
    try { GUARDADOS.forEach(function (c) { localStorage.removeItem(c); }); } catch (e) {}
    window.gnHomeAtualizar._recarregar();
    setTimeout(function () { rodando = false; botoes(false); }, 15000);   // o navegador não recarregou: o botão não pode ficar morto
  }

  // ── Depois de recarregar ─────────────────────────────────────────────────
  try { volta = JSON.parse(sessionStorage.getItem(K) || 'null'); sessionStorage.removeItem(K); } catch (e) {}
  if (volta && !(Date.now() - volta.em < VALE)) volta = null;
  if (volta && typeof window.fetch === 'function') {
    var orig = window.fetch; ultimo = Date.now();
    window.fetch = function (u, o) {
      var p = orig.apply(this, arguments), m = ((o && o.method) || 'GET').toUpperCase();
      if (!volta || (m !== 'GET' && !/\/rpc\//.test(String(u && u.url || u)))) return p;
      noAr++;
      p.then(function (r) { if (r.status >= 500 || r.status === 429) falhas++; }, function (e) { if (!e || e.name !== 'AbortError') falhas++; }).then(function () { noAr--; ultimo = Date.now(); });
      return p;
    };
  }
  // Chamado pela Home antes do primeiro desenho: o período certo já na primeira busca.
  function antes() {
    if (!volta || !volta.painel) return;
    try { var p = volta.painel; _dashPer = p[1]; _dashWoff = p[2]; _dashMoff = p[3]; _dashDoff = p[4]; _dashToff = p[5]; _dashLivreDe = p[6]; _dashLivreAte = p[7]; _dashLoff = p[8]; } catch (e) {}
  }
  function depois() {
    if (!volta) return;
    var v = volta, ini = Date.now(), mexeu = false;
    ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(function (n) { window.addEventListener(n, function () { mexeu = true; }, { passive: true, once: true, capture: true }); });
    try { if (v.painel && !masterLoja && !v.loja && v.painel[0] !== _dashTab && _podeVerPainelGestao(session) && DASH_GRUPOS.some(function (g) { return g.abas.some(function (a) { return a[0] === _abaMae(v.painel[0]); }); })) _setDashTab(v.painel[0]); } catch (e) { console.warn('atualizar: aba', e); }
    botoes(true); aviso('Atualizando…');
    var t = setInterval(function () {
      if (!mexeu && v.y && Math.abs(window.scrollY - v.y) > 4 && document.documentElement.scrollHeight >= v.y + innerHeight) window.scrollTo(0, v.y);
      var fim = noAr <= 0 && Date.now() - ultimo > QUIETO, estourou = Date.now() - ini > TETO;
      if (!fim && !estourou) return;
      clearInterval(t); volta = null; botoes(false);
      var h = new Date(), hora = String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0');
      if (!fim || falhas) aviso('A internet falhou e ' + (fim ? (falhas === 1 ? 'uma parte não veio' : falhas + ' partes não vieram') : 'parte dos dados ainda não chegou') + '. Toque em ↻ de novo.', 'ruim');
      else { aviso('✓ Atualizado às ' + hora, 'ok'); var b = id('btn-atualizar'); if (b) b.title = 'Atualizar tudo (última vez às ' + hora + ')'; }
    }, 300);
  }
  if (volta) window.addEventListener('load', depois);
  window.forcarAtualizacao = atualizar;
  window.gnHomeAtualizar = { antes: antes, perde: perde, _recarregar: function () { location.reload(); } };
})();
