/* ── Painel de Gestão: a linha do ACOMPANHAMENTO abre por cima, com voltar ──────────────
   Pedido do Tiago (25/12/2026), com a foto do Painel aberto em Alertas urgentes: "Os botões
   que ao clicar abre a informação, pode fazer igual fizemos no da home das lojas em números
   que abre a informação e tem a opção de voltar". Antes o cartão abria embaixo da LISTA
   INTEIRA, longe da linha tocada.

   É a mesma folha do número da Home (#home-num, gn-home.html): sobe do pé da tela, título em
   cima, ‹ › passam para a linha vizinha e ✕, toque fora, Esc e o voltar do celular fecham pelo
   MESMO caminho (_registrarTelaSobreposta). Ao fechar, a página está onde estava.

   O cartão não é cópia: é o próprio cartão do #painel-topo, vivo, com os botões dele. Enquanto
   a folha está aberta ele mora nela e um marcador guarda o lugar. O Painel se redesenha
   sozinho (carga, visitas a cada 60 s, alerta novo): _painelTopoOrganizar é embrulhada para
   devolver o cartão, deixar a conta de sempre rodar e trazê-lo de volta, sem fechar a folha nem
   perder a rolagem. A folha fica FORA do #dash-section (que é apagado a cada desenho) e DENTRO
   do #home-screen (se a Home sai da tela, ela sai junto).

   Onde NÃO vale: computador (≥768 px), menu de baixo desligado (gn_painel_aba = 'todas') e
   gn_painel_folha = 'antigo' — o padrão das suítes (tests/_env.js): lá abre no lugar, como
   antes. Teste: tests/e2e/e2e_painel_folha.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_painel_folha';          // 'antigo' desliga
  var aberta = null;                      // data-pt da linha aberta na folha
  var sumiu = null;                       // espera antes de dizer que a linha não tem mais nada
  var ESPERA_SUMIU = 4000;

  // Medidas e cores iguais às do #home-num.
  var css = `
  #pt-folha{position:fixed;inset:0;z-index:600;background:rgba(0,0,0,.55);display:none;align-items:flex-end;justify-content:center;animation:fadeIn .15s}
  #home-screen > #pt-folha.on{display:flex}
  #pt-folha .fl{background:var(--s1,var(--s2));width:100%;max-width:560px;box-sizing:border-box;border-radius:22px 22px 0 0;max-height:88vh;display:flex;flex-direction:column;overflow:hidden}
  #pt-folha .pega{flex:none;width:44px;height:5px;border-radius:3px;background:var(--b3);margin:12px auto 0}
  #pt-folha .cab{flex:none;display:flex;align-items:center;gap:7px;padding:10px 16px 12px}
  #pt-folha .cab .tit{flex:1;min-width:0;text-align:center}
  #pt-folha .cab b{display:block;font-size:17px;line-height:1.2;color:var(--t1)}
  #pt-folha .cab small{display:block;font-size:12px;color:var(--t3);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #pt-folha .cab button{flex:none;width:44px;height:44px;border-radius:50%;border:1px solid var(--b2);background:var(--s2);color:var(--t1);font-size:19px;line-height:1;font-family:inherit;cursor:pointer;box-shadow:0 2px 0 var(--b1)}
  #pt-folha .cab button:disabled{opacity:.3;cursor:default}
  #pt-folha .gav{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 14px calc(18px + env(safe-area-inset-bottom,0px))}
  #pt-folha .gav > div > :last-child{margin-bottom:0!important}
  #pt-folha .nada{padding:26px 10px;text-align:center;font-size:14px;color:var(--t3)}
  @media (prefers-reduced-motion:reduce){ #pt-folha{animation:none} }
  `;
  (function () {
    if (document.getElementById('gn-painel-folha-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-folha-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function parte() { var hs = document.getElementById('home-screen'); return hs ? hs.getAttribute('data-pa') : null; }
  function painelNaTela() { var ds = document.getElementById('dash-section'); return !!(ds && ds.style.display !== 'none' && parte()); }
  function ligado() {
    if (ler(CHAVE) === 'antigo' || !celular() || !painelNaTela()) return false;
    return (parte() === 'hoje' || parte() === 'abas') && typeof _registrarTelaSobreposta === 'function';
  }
  function topo() { return document.getElementById('painel-topo'); }
  function linhas() { return [].slice.call(document.querySelectorAll('#painel-topo > .pt-lista > .pt-row')); }
  function linha(chave) { return linhas().filter(function (r) { return r.getAttribute('data-pt') === chave; })[0] || null; }
  function folha() { return document.getElementById('pt-folha'); }
  function gaveta() { var f = folha(); return f ? f.querySelector('.gav') : null; }

  function criar() {
    var f = folha();
    if (f) return f;
    var hs = document.getElementById('home-screen');
    if (!hs) return null;
    f = document.createElement('div'); f.id = 'pt-folha';
    f.innerHTML = '<div class="fl" role="dialog" aria-modal="true" aria-label="Detalhe do acompanhamento"><div class="pega"></div>' +
      '<div class="cab"><button type="button" data-ptf="-1" aria-label="Linha anterior">‹</button><button type="button" data-ptf="1" aria-label="Próxima linha">›</button>' +
      '<div class="tit"></div><button type="button" data-ptf="x" aria-label="Fechar">✕</button></div><div class="gav"></div></div>';
    f.addEventListener('click', function (e) {
      if (e.target === f) return fechar();
      var b = e.target.closest('[data-ptf]'); if (!b) return;
      if (b.getAttribute('data-ptf') === 'x') fechar(); else mover(Number(b.getAttribute('data-ptf')));
    });
    hs.appendChild(f);
    return f;
  }

  // O cartão volta para o lugar dele. Se o Painel foi redesenhado, o lugar não existe mais: o
  // cartão velho fica na folha até o novo chegar (encaixar), para ela não piscar vazia.
  function devolver() {
    var g = gaveta(); if (!g) return;
    [].slice.call(g.children).forEach(function (c) {
      if (c.__ptLugar && c.__ptLugar.isConnected) { c.style.display = 'none'; c.__ptLugar.parentNode.replaceChild(c, c.__ptLugar); c.__ptLugar = null; }
    });
  }
  function encaixar() {
    if (!aberta) return;
    if (!painelNaTela()) return fechar();
    var g = gaveta(), t = topo(); if (!g || !t) return;
    var card = [].slice.call(t.children).filter(function (c) { return c.getAttribute('data-pt-card') === aberta; })[0];
    if (!card) {
      var nada = function () { g.innerHTML = '<div class="nada">✓ Não há mais nada aqui agora.</div>'; setas(); };
      if (!g.firstElementChild) nada();
      else if (!sumiu) sumiu = setTimeout(function () { sumiu = null; if (aberta && !linha(aberta)) nada(); }, ESPERA_SUMIU);
      return;
    }
    if (sumiu) { clearTimeout(sumiu); sumiu = null; }
    var lugar = document.createElement('span'); lugar.hidden = true; lugar.className = 'pt-lugar';
    t.insertBefore(lugar, card);
    card.__ptLugar = lugar;
    g.innerHTML = ''; g.appendChild(card); card.style.display = '';
    titulo(); setas();
  }
  function titulo() {
    var r = linha(aberta), tit = folha() && folha().querySelector('.tit');
    if (!r || !tit) return;
    var b = r.querySelector('b'), s = b && b.nextElementSibling;
    tit.innerHTML = '<b></b><small></small>';
    tit.firstChild.textContent = b ? b.textContent : '';
    tit.lastChild.textContent = s ? s.textContent : '';
  }
  function vizinha(d) {
    var ks = linhas().map(function (r) { return r.getAttribute('data-pt'); }), i = ks.indexOf(aberta);
    return i < 0 ? null : (ks[i + d] || null);
  }
  function setas() {
    var f = folha(); if (!f) return;
    f.querySelector('[data-ptf="-1"]').disabled = !vizinha(-1);
    f.querySelector('[data-ptf="1"]').disabled = !vizinha(1);
  }
  // Cartão que ainda abre por dentro (Alertas urgentes) já chega aberto: o toque na linha foi
  // para ver a informação. Ao sair, volta ao recolhido de antes.
  function detalhes(abrir) {
    var g = gaveta(); if (!g) return;
    [].forEach.call(g.querySelectorAll('details'), function (d) { if (d.open !== abrir) d.open = abrir; });
  }

  function abrir(chave) {
    var f = criar(); if (!f || !linha(chave)) return false;
    aberta = chave;
    window._painelTopoOrganizar();
    if (!gaveta().firstChild) { aberta = null; return false; }
    detalhes(true);
    f.classList.add('on');
    gaveta().scrollTop = 0;
    if (!document.getElementById('pt-folha-marca')) {
      var m = document.createElement('i'); m.id = 'pt-folha-marca'; m.hidden = true; f.appendChild(m);
      _registrarTelaSobreposta(m, fechou);
    }
    return true;
  }
  function mover(d) {
    var k = vizinha(d); if (!k) return;
    detalhes(false);
    aberta = k;
    window._painelTopoOrganizar();
    detalhes(true);
    gaveta().scrollTop = 0;
  }
  function noTopo() { var t = _telasSobrepostas[_telasSobrepostas.length - 1]; return !!(t && t.el && t.el.id === 'pt-folha-marca' && t.el.isConnected); }
  function fechar() { if (noTopo()) fecharTelaSobreposta(); else fechou(); }
  function fechou() {
    detalhes(false);
    aberta = null;
    if (sumiu) { clearTimeout(sumiu); sumiu = null; }
    devolver();
    var f = folha(), m = document.getElementById('pt-folha-marca');
    if (m) m.remove();
    if (f) { f.classList.remove('on'); gaveta().innerHTML = ''; }
  }
  window.gnPainelFolha = { aberta: function () { return aberta; }, fechar: fechar };

  function falhou(e) { window.gnLogError && window.gnLogError('painel:folha', e); try { fechou(); } catch (e2) {} }

  function iniciar() {
    var org = window._painelTopoOrganizar, tog = window._painelTopoToggle, menu = window._painelMenuAtualizar, plan = window._abrirPlanejarVisitaHoje;
    if (typeof org !== 'function' || typeof tog !== 'function' || org.__ptf) return;
    window._painelTopoOrganizar = function () {
      var g = gaveta(), y = g ? g.scrollTop : 0;
      try { devolver(); if (ligado()) _painelTopoAbertos.clear(); } catch (e) { falhou(e); }
      var r = org.apply(this, arguments);
      try { encaixar(); if (aberta && g) g.scrollTop = y; } catch (e) { falhou(e); }
      return r;
    };
    window._painelTopoOrganizar.__ptf = true;
    window._painelTopoToggle = function (chave) {
      try { if (ligado() && abrir(chave)) return; } catch (e) { falhou(e); }
      return tog.apply(this, arguments);
    };
    // Saiu de "Todas as lojas" com a folha aberta (escolheu uma loja): fecha.
    if (typeof menu === 'function') window._painelMenuAtualizar = function () {
      var r = menu.apply(this, arguments);
      try { if (aberta && !painelNaTela()) fechar(); } catch (e) { falhou(e); }
      return r;
    };
    // "Planejar visita" abre a tela Visitas por cima da folha. O voltar do celular fecha a que
    // está na frente (Visitas), não a folha que ficou embaixo.
    if (typeof plan === 'function') window._abrirPlanejarVisitaHoje = function () {
      var r = plan.apply(this, arguments);
      try {
        var ov = document.getElementById('visitas-sup-overlay');
        if (aberta && ov && ov.classList.contains('open')) _registrarTelaSobreposta({ get isConnected() { return ov.classList.contains('open'); } }, function () { fecharVisitasSupervisor(); });
      } catch (e) { falhou(e); }
      return r;
    };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && aberta && noTopo()) fechar(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
