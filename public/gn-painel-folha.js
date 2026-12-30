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

   Nas abas do Painel com uma linha por loja que abria no lugar (LISTAS: Bloqueios, Nota,
   Divergências, Ocorrências, Utensílios, Sem 10%, Cancelamentos, Transferências e Avarias) é a
   mesma folha: tocar na loja traz o detalhe dela por cima e ‹ › vão para a loja de cima ou de
   baixo na lista. O conteúdo, os relatórios e "Abrir todas" são os de sempre.

   Onde NÃO vale: computador (≥768 px), menu de baixo desligado (gn_painel_aba = 'todas') e
   gn_painel_folha = 'antigo' — o padrão das suítes (tests/_env.js): lá abre no lugar, como
   antes. Teste: tests/e2e/e2e_painel_folha.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_painel_folha';          // 'antigo' desliga
  var aberta = null;                      // linha aberta na folha: data-pt, ou a loja de uma LISTA
  var lista = null;                       // a LISTA de que ela é; null = Acompanhamento
  var antes = false;                      // a loja já estava aberta no lugar ("Abrir todas")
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
  #pt-folha .gav > .pt-det{display:block!important;margin:0!important;padding:6px 14px 10px!important;background:var(--s2);border:1px solid var(--b1)!important;border-radius:14px}
  #pt-folha .ocor-cab{display:flex!important}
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

  // As abas com uma linha por loja. `aberta`/`por` leem e mudam o MESMO estado que o Painel usa.
  function umaSo(ler, gravar) { return { aberta: function (k) { return ler() === k; }, por: function (k, v) { gravar(v ? k : null); }, refaz: function () { renderDashboard(); } }; }
  function varias(set) { return { aberta: function (k) { return set().has(k); }, por: function (k, v) { if (v) set().add(k); else set().delete(k); }, refaz: function () { renderDashboard(); } }; }
  // Sem 10%, Cancelamentos, Transferências e Avarias: o detalhe já está no HTML, só escondido.
  function pl(p) {
    var o = varias(function () { return _plAbertas[p]; });
    o.refaz = function (k) { _plAplicar(p, k); _plBotaoTodas(p); };
    o.row = '.pl-loja[data-painel="' + p + '"]'; o.det = '.pl-notas';
    o.sub = function (r) { return [].map.call(r.querySelectorAll('.pl-cab > div'), function (d, i) { return i ? txt(d).split(' · ')[0] : txt(d.lastElementChild); }).filter(Boolean).join(' · '); };
    return o;
  }
  function junta(o, row, det, sub) { o.row = row; o.det = det; o.sub = sub; return o; }
  function txt(e) { return e ? e.textContent.replace(/[▲▼▾▸]/g, '').replace(/\s+/g, ' ').trim() : ''; }
  function de(sel, pre) { return function (r) { return (pre || '') + txt(r.querySelector(sel)); }; }
  var LISTAS = {
    bloq: junta(umaSo(function () { return _bloqAberta; }, function (k) { _bloqAberta = k; }), '.bloq-loja', '.bloq-tipos', de('.bloq-casos')),
    div: junta(umaSo(function () { return _divAberta; }, function (k) { _divAberta = k; }), '.div-loja', '.div-casos', de('.div-pend')),
    nota: junta(umaSo(function () { return _notaAberta; }, function (k) { _notaAberta = k; }), '.nota-loja', '.nota-itens', de('.nota-val', 'nota ')),
    ocor: junta(varias(function () { return _ocorAbertas; }), '.ocor-loja', '.ocor-det', function (r) { return txt(r.querySelector('.ocor-sub')).split(' · ').slice(0, 2).join(' · '); }),
    dom: junta(umaSo(function () { return gnDomingos.estado.aberta; }, function (k) { gnDomingos.estado.aberta = k; }), '.dom-loja', '.dom-det', de('.dom-sub')),
    fx: junta(umaSo(function () { return gn5x2.estado.aberta; }, function (k) { gn5x2.estado.aberta = k; }), '.fx-loja', '.fx-det', function (r) { return r.getAttribute('data-sub') || ''; }),
    utens: junta(varias(function () { return _utensEstAberta; }), '.utensest-loja', '.utensest-pecas', function (r) { return txt(r.firstElementChild.lastElementChild.firstElementChild) + ' unidades'; }),
    sem10: pl('sem10'), cancel: pl('cancel'), transf: pl('transf'), avarias: pl('avarias')
  };
  function rowsDe(L) { return [].slice.call(document.querySelectorAll('#dash-section ' + L.row)); }
  function chaves() {
    return lista ? rowsDe(lista).map(function (r) { return r.getAttribute('data-loja'); }) : linhas().map(function (r) { return r.getAttribute('data-pt'); });
  }
  function achar(k) { return lista ? (rowsDe(lista).filter(function (r) { return r.getAttribute('data-loja') === k; })[0] || null) : linha(k); }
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
      if (c.__ptLugar && c.__ptLugar.isConnected) { if (!c.classList.contains('pt-det')) c.style.display = 'none'; c.classList.remove('pt-det'); c.__ptLugar.parentNode.replaceChild(c, c.__ptLugar); c.__ptLugar = null; }
    });
  }
  function encaixar() {
    if (!aberta) return;
    if (!painelNaTela()) return fechar();
    var g = gaveta(), t = topo(); if (!g || (!lista && !t)) return;
    if (lista && [].some.call(g.children, function (c) { return c.__ptLugar && c.__ptLugar.isConnected; })) { titulo(); setas(); return; }   // nada foi redesenhado
    var row = lista && achar(aberta);
    var card = lista ? row && row.querySelector(lista.det) : [].slice.call(t.children).filter(function (c) { return c.getAttribute('data-pt-card') === aberta; })[0];
    if (!card) {
      var nada = function () { g.innerHTML = '<div class="nada">✓ Não há mais nada aqui agora.</div>'; setas(); };
      if (!g.firstElementChild) nada();
      else if (!sumiu) sumiu = setTimeout(function () { sumiu = null; if (aberta && !achar(aberta)) nada(); }, ESPERA_SUMIU);
      return;
    }
    if (sumiu) { clearTimeout(sumiu); sumiu = null; }
    var lugar = document.createElement('span'); lugar.hidden = true; lugar.className = 'pt-lugar';
    card.parentNode.insertBefore(lugar, card);
    card.__ptLugar = lugar;
    g.innerHTML = ''; g.appendChild(card);
    if (lista) card.classList.add('pt-det'); else card.style.display = '';
    titulo(); setas();
  }
  function titulo() {
    var r = achar(aberta), tit = folha() && folha().querySelector('.tit');
    if (!r || !tit) return;
    var b = !lista && r.querySelector('b'), s = b && b.nextElementSibling;
    tit.innerHTML = '<b></b><small></small>';
    tit.firstChild.textContent = lista ? (LOJA_DISPLAY[aberta] || aberta) : (b ? b.textContent : '');
    tit.lastChild.textContent = lista ? lista.sub(r) : (s ? s.textContent : '');
  }
  function vizinha(d) {
    var ks = chaves(), i = ks.indexOf(aberta);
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

  // Põe a linha `k` na folha: abre no estado do Painel e deixa o desenho de sempre montar o detalhe.
  function por(k) {
    if (!lista) { aberta = k; window._painelTopoOrganizar(); return; }
    antes = lista.aberta(k); aberta = k;
    lista.por(k, true); lista.refaz(k);
    if (!gaveta().querySelector('.pt-det')) encaixar();
  }
  // Tira da folha a loja que estava nela, sem mexer na que já estava aberta no lugar.
  function tirar() {
    if (!lista || !aberta) return;
    var k = aberta; aberta = null; devolver(); gaveta().innerHTML = '';
    if (!antes) lista.por(k, false);
    antes = false; return k;
  }
  function abrir(chave, L) {
    var f = criar(); lista = L || null;
    if (!f || !achar(chave)) { lista = null; return false; }
    por(chave);
    if (!gaveta().firstChild) { tirar(); aberta = null; lista = null; return false; }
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
    var saiu = tirar(); if (saiu && lista.det === '.pl-notas') lista.refaz(saiu);
    por(k);
    detalhes(true);
    gaveta().scrollTop = 0;
  }
  function noTopo() { var t = _telasSobrepostas[_telasSobrepostas.length - 1]; return !!(t && t.el && t.el.id === 'pt-folha-marca' && t.el.isConnected); }
  function fechar() { if (noTopo()) fecharTelaSobreposta(); else fechou(); }
  function fechou() {
    detalhes(false);
    var L = lista, saiu = tirar();
    aberta = null; lista = null;
    if (sumiu) { clearTimeout(sumiu); sumiu = null; }
    devolver();
    var f = folha(), m = document.getElementById('pt-folha-marca');
    if (m) m.remove();
    if (f) { f.classList.remove('on'); gaveta().innerHTML = ''; }
    if (L && saiu) L.refaz(saiu);          // a linha volta a aparecer fechada
  }
  window.gnPainelFolha = { aberta: function () { return aberta; }, fechar: fechar };

  function falhou(e) { window.gnLogError && window.gnLogError('painel:folha', e); try { fechou(); } catch (e2) {} }

  function iniciar() {
    var org = window._painelTopoOrganizar, tog = window._painelTopoToggle, menu = window._painelMenuAtualizar, plan = window._abrirPlanejarVisitaHoje;
    if (typeof org !== 'function' || typeof tog !== 'function' || org.__ptf) return;
    window._painelTopoOrganizar = function () {
      var g = gaveta(), y = g ? g.scrollTop : 0;
      try { if (!lista) devolver(); if (ligado()) _painelTopoAbertos.clear(); } catch (e) { falhou(e); }
      var r = org.apply(this, arguments);
      try { if (!lista) { encaixar(); if (aberta && g) g.scrollTop = y; } } catch (e) { falhou(e); }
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
      try {
        if (aberta && !painelNaTela()) fechar();
        else if (aberta && lista) { var g = gaveta(), y = g.scrollTop; encaixar(); g.scrollTop = y; }   // fim de um renderDashboard
      } catch (e) { falhou(e); }
      return r;
    };
    // Tocar numa loja das LISTAS. Se ela já está aberta no lugar ("Abrir todas"), o toque fecha, como antes.
    var toque = function (nome, daVez) {
      var orig = window[nome]; if (typeof orig !== 'function') return;
      window[nome] = function (a, b) {
        try { var v = daVez(a, b); if (ligado() && parte() === 'abas' && v.L && !(v.fecha && v.L.aberta(v.k)) && abrir(v.k, v.L)) return; } catch (e) { falhou(e); }
        return orig.apply(this, arguments);
      };
    };
    [['_bloqToggle', 'bloq'], ['_divToggle', 'div'], ['_notaToggle', 'nota'], ['_ocorToggle', 'ocor'], ['_domToggle', 'dom'], ['_fxToggle', 'fx'], ['_utensEstToggle', 'utens']].forEach(function (t) {
      toque(t[0], function (k) { return { L: LISTAS[t[1]], k: k, fecha: true }; });
    });
    toque('_plToggle', function (p, k) { return { L: LISTAS[p], k: k, fecha: true }; });
    toque('_plIrLoja', function (p, k) { return { L: LISTAS[p], k: k }; });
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
