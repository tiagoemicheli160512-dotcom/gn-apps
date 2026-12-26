/* ── Home da loja: a INFORMAÇÃO abre por cima, com voltar ───────────────────────────────
   Pedido do Tiago (25/12/2026): "Os botões que ao clicar abre a informação, pode fazer igual
   fizemos no da home das lojas em números que abre a informação e tem a opção de voltar (…)
   Queria fazer em todos do app". Depois do Painel (gn-painel-folha.js), a Home das lojas.

   É a mesma folha dos Números (#home-num, gn-home.html): sobe do pé da tela, título em cima,
   ‹ › passam para o vizinho e ✕, toque fora, Esc e o voltar do celular fecham pelo MESMO
   caminho (_registrarTelaSobreposta). O que abre nela:
     acao  — cada linha de "⚡ Precisa de você hoje" (HOME_ORG_IDS);
     ok    — a linha "✅ Em dia";
     grupo — Resultado do mês, Escala de hoje, Ocorrências da semana passada e Datas especiais.
   Ficam no lugar de sempre: Fechamento da semana e Advertência/Suspensão/Demissão (são de
   preencher) e o ranking das visitas (uma linha dentro do card).

   O card não é cópia: é o próprio, vivo, com os botões e as travas dele. Enquanto a folha está
   aberta ele mora nela; _homeOrganizar pergunta aqui (tem/lugar) antes de mexer no card, para
   não tirar o foco de quem digita uma senha. No lugar do card de grupo fica um retrato fechado,
   só para a página não pular atrás da folha.

   Onde NÃO vale: computador (≥768 px) e gn_home_folha = 'antigo' — o padrão das suítes
   (tests/_env.js): lá abre no lugar, como antes. Teste: tests/e2e/e2e_home_folha.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_home_folha';            // 'antigo' desliga
  var aberta = null;                       // { t: 'acao'|'ok'|'grupo', id }
  var lugar = null;                        // retrato do card de grupo, no lugar dele
  var sumiu = null, ESPERA_SUMIU = 4000;

  // Medidas e cores iguais às do #home-num.
  var css = `
  #home-folha{position:fixed;inset:0;z-index:600;background:rgba(0,0,0,.55);display:none;align-items:flex-end;justify-content:center;animation:fadeIn .15s}
  #home-screen > #home-folha.on{display:flex}
  #home-folha .fl{background:var(--s1,var(--s2));width:100%;max-width:560px;box-sizing:border-box;border-radius:22px 22px 0 0;max-height:88vh;display:flex;flex-direction:column;overflow:hidden}
  #home-folha .pega{flex:none;width:44px;height:5px;border-radius:3px;background:var(--b3);margin:12px auto 0}
  #home-folha .hf-cab{flex:none;display:flex;align-items:center;gap:7px;padding:10px 16px 12px}
  #home-folha .hf-cab .tit{flex:1;min-width:0;text-align:center}
  #home-folha .hf-cab b{display:block;font-size:17px;line-height:1.2;color:var(--t1)}
  #home-folha .hf-cab small{display:block;font-size:12px;color:var(--t3);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #home-folha .hf-cab button{flex:none;width:44px;height:44px;border-radius:50%;border:1px solid var(--b2);background:var(--s2);color:var(--t1);font-size:19px;line-height:1;font-family:inherit;cursor:pointer;box-shadow:0 2px 0 var(--b1)}
  #home-folha .hf-cab button:disabled{opacity:.3;cursor:default}
  #home-folha.so .hf-cab [data-hf="-1"],#home-folha.so .hf-cab [data-hf="1"]{visibility:hidden}
  #home-folha.so .hf-cab [data-hf="1"]{display:none}
  #home-folha .gav{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 0 calc(18px + env(safe-area-inset-bottom,0px))}
  #home-folha .hf-some{display:none!important}
  #home-folha .gav > #escala-dia-home-card summary{display:none!important}
  #home-folha .gav > #ocorrencias-semana-home-card > div,#home-folha .gav > #mes-anterior-home-card > details > summary{cursor:default!important}
  #home-folha .nada{padding:26px 10px;text-align:center;font-size:14px;color:var(--t3)}
  .hf-lugar{pointer-events:none}
  @media (prefers-reduced-motion:reduce){ #home-folha{animation:none} }
  `;
  (function () {
    if (document.getElementById('gn-home-folha-css')) return;
    var st = document.createElement('style'); st.id = 'gn-home-folha-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function $(id) { return document.getElementById(id); }
  function txt(e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function naTela() { var h = $('home-screen'); return !!h && h.style.display !== 'none'; }
  function ligado() {
    var v = null; try { v = localStorage.getItem(CHAVE); } catch (e) {}
    return v !== 'antigo' && celular() && naTela() && typeof _registrarTelaSobreposta === 'function';
  }
  function gaveta() { var f = $('home-folha'); return f ? f.querySelector('.gav') : null; }
  function info(id) { var e = $(id); try { return JSON.parse((e && e.dataset.homeInfo) || '{}'); } catch (x) { return {}; } }

  // Os cards de grupo que abrem: como saber que abre, abrir/fechar pelo caminho de sempre, e o título.
  function detalhes(id) { var c = $(id), d = c && c.firstElementChild && (c.firstElementChild.tagName === 'DETAILS' ? c.firstElementChild : c.firstElementChild.querySelector(':scope > details')); return d || null; }
  var GRUPO = {
    'mes-anterior-home-card': {
      tem: function (id) { return !!detalhes(id); }, por: function (v, id) { var d = detalhes(id); if (d && d.open !== v) d.open = v; },
      tit: function (id) { var t = $(id).querySelector('.mes-ant-tit'); return [t ? t.getAttribute('data-tit') : 'Resultado do mês', '']; }
    },
    'escala-dia-home-card': {
      tem: function (id) { return !!detalhes(id); }, por: function (v, id) { var d = detalhes(id); if (d && d.open !== v) d.open = v; },
      tit: function (id) {
        var s = $(id).querySelector('summary'); if (!s) return ['Escala de hoje', ''];
        return ['Escala de hoje', [txt(s.firstElementChild.lastElementChild)].concat([].map.call(s.lastElementChild.children, txt)).join(' · ')];
      }
    },
    'ocorrencias-semana-home-card': {
      tem: function (id) { return !!$(id).querySelector('.ocs-sub'); }, por: function (v) { if (_ocorrenciasHomeAberto !== v) orig._toggleOcorrenciasHome(); },
      tit: function (id) { return ['Ocorrências da semana passada', txt($(id).querySelector('.ocs-sub'))]; }
    },
    'datas-especiais-home-card': {
      tem: function (id) { return !!$(id).querySelector('.datas-esp-mais'); }, por: function (v) { if (_datasEspHomeAberto !== v) orig._datasEspHomeToggle(); },
      tit: function (id) { var n = $(id).querySelectorAll('.data-esp-linha').length; return ['Próximas datas especiais', n + (n === 1 ? ' data' : ' datas')]; }
    }
  };
  var orig = {};

  function criar() {
    var f = $('home-folha'); if (f) return f;
    var hs = $('home-screen'); if (!hs) return null;
    f = document.createElement('div'); f.id = 'home-folha';
    f.innerHTML = '<div class="fl" role="dialog" aria-modal="true" aria-label="Detalhe"><div class="pega"></div>' +
      '<div class="hf-cab"><button type="button" data-hf="-1" aria-label="Anterior">‹</button><button type="button" data-hf="1" aria-label="Próximo">›</button>' +
      '<div class="tit"></div><button type="button" data-hf="x" aria-label="Fechar">✕</button></div><div class="gav"></div></div>';
    f.addEventListener('click', function (e) {
      if (e.target === f) return fechar();
      var b = e.target.closest('[data-hf]'); if (!b) return;
      if (b.getAttribute('data-hf') === 'x') fechar(); else mover(Number(b.getAttribute('data-hf')));
    });
    // Botão do card que leva a outro ponto da Home ("Ir para o Foco"): fecha a folha e aí rola.
    f.addEventListener('click', function (e) {
      var b = e.target.closest('.gav [onclick*="scrollIntoView"]'); if (!b || !b.onclick) return;
      e.preventDefault(); e.stopPropagation();
      var ir = b.onclick; fechar(); setTimeout(function () { ir.call(b, e); }, 260);
    }, true);
    hs.appendChild(f);
    return f;
  }

  function chaves() {
    if (!aberta) return [];
    if (aberta.t === 'acao') return [].map.call(document.querySelectorAll('#home-sec-acao [data-home-item]'), function (i) { return i.getAttribute('data-home-item'); });
    if (aberta.t === 'ok') return ['ok'];
    var g = HOME_GRUPOS.filter(function (x) { return x.ids.indexOf(aberta.id) >= 0; })[0];
    return g ? g.ids.filter(function (id) { return id === aberta.id || (GRUPO[id] && $(id) && GRUPO[id].tem(id)); }) : [];
  }
  function vizinha(d) { var ks = chaves(), i = ks.indexOf(aberta.id); return i < 0 ? null : (ks[i + d] || null); }
  function titulo() {
    var t = ['', ''], f = $('home-folha');
    if (aberta.t === 'ok') t = ['Em dia', txt(document.querySelector('.home-ok-linha')).replace(/^✅?\s*Em dia:\s*/, '').replace(/\s*[▲▼]$/, '')];
    else if (aberta.t === 'acao') { var i = info(aberta.id); t = [i.titulo || '', i.resumo || '']; }
    else if (GRUPO[aberta.id].tem(aberta.id)) t = GRUPO[aberta.id].tit(aberta.id);
    else return;
    var tit = f.querySelector('.tit');
    if (!t[0]) return;
    tit.innerHTML = '<b></b><small></small>'; tit.firstChild.textContent = t[0]; tit.lastChild.textContent = t[1];
    f.classList.toggle('so', chaves().length < 2);
    f.querySelector('[data-hf="-1"]').disabled = !vizinha(-1); f.querySelector('[data-hf="1"]').disabled = !vizinha(1);
  }

  function peca() { return aberta.t === 'ok' ? document.querySelector('.home-ok-gaveta') : $(aberta.id); }
  // Traz o card para a folha e abre.
  function pegar(t, id) {
    var g = gaveta(); aberta = { t: t, id: id };
    var c = peca(); if (!c) { aberta = null; return false; }
    if (t === 'grupo') {
      lugar = c.cloneNode(true); lugar.className = 'hf-lugar'; lugar.setAttribute('aria-hidden', 'true'); lugar.inert = true;
      [lugar].concat([].slice.call(lugar.querySelectorAll('[id]'))).forEach(function (e) { e.removeAttribute('id'); });
      c.parentNode.insertBefore(lugar, c);
    }
    g.innerHTML = ''; g.appendChild(c); c.style.display = t === 'ok' ? 'block' : '';
    if (t === 'grupo') GRUPO[id].por(true, id);
    titulo();
    return true;
  }
  // Devolve o card ao lugar dele, fechado. Se outro já o levou (a trava da ciência do mês), não mexe.
  function soltar() {
    if (sumiu) { clearTimeout(sumiu); sumiu = null; }
    if (!aberta) return;
    var c = peca(), g = gaveta(), t = aberta.t, id = aberta.id, minha = c && c.parentNode === g;
    if (minha && t === 'grupo') GRUPO[id].por(false, id);
    if (minha && t === 'grupo' && lugar && lugar.isConnected) lugar.parentNode.insertBefore(c, lugar);
    if (lugar) { lugar.remove(); lugar = null; }
    aberta = null;
    if (minha && t === 'ok') { c.style.display = 'none'; $('home-sec-ok').appendChild(c); }
    if (minha && t === 'acao') {
      var item = document.querySelector('#home-sec-acao [data-home-item="' + id + '"] .home-acao-gaveta'), l = document.querySelector('[data-home-lugar="' + id + '"]');
      if (item) item.appendChild(c); else if (l) l.parentNode.insertBefore(c, l.nextSibling);
    }
    if (g) g.innerHTML = '';
  }

  function abrir(t, id) {
    var f = criar(); if (!f || !pegar(t, id)) return false;
    f.classList.add('on'); gaveta().scrollTop = 0;
    if (!$('home-folha-marca')) {
      var m = document.createElement('i'); m.id = 'home-folha-marca'; m.hidden = true; f.appendChild(m);
      _registrarTelaSobreposta(m, fechou);
    }
    return true;
  }
  function mover(d) {
    var k = aberta && vizinha(d); if (!k) return;
    var t = aberta.t; soltar(); pegar(t, k); gaveta().scrollTop = 0;
  }
  function noTopo() { var t = _telasSobrepostas[_telasSobrepostas.length - 1]; return !!(t && t.el && t.el.id === 'home-folha-marca' && t.el.isConnected); }
  function fechar() { if (noTopo()) fecharTelaSobreposta(); else fechou(); }
  function fechou() {
    soltar();
    var f = $('home-folha'), m = $('home-folha-marca');
    if (m) m.remove();
    if (f) f.classList.remove('on');
    if (typeof _homeOrganizar === 'function') _homeOrganizar();
  }

  // Depois de cada arranjo da Home: o card foi redesenhado, resolvido ou levado?
  function atualizar() {
    if (!aberta) return;
    if (!naTela()) return fechar();
    var g = gaveta(), c = peca(), aqui = c && c.parentNode === g;
    if (aberta.t === 'acao' && !aqui && document.querySelector('#home-sec-acao [data-home-item="' + aberta.id + '"]')) { g.innerHTML = ''; g.appendChild(c); aqui = true; }
    if (aqui && c.innerHTML.trim() !== '') {
      if (sumiu) { clearTimeout(sumiu); sumiu = null; }
      if (aberta.t === 'grupo') GRUPO[aberta.id].por(true, aberta.id);
      titulo(); return;
    }
    if (!sumiu && !g.querySelector('.nada')) sumiu = setTimeout(function () {
      sumiu = null; if (!aberta) return;
      var x = peca(); if (x && x.parentNode === g && x.innerHTML.trim() !== '') return;
      if (!x || x.parentNode !== g) g.innerHTML = '';
      var n = document.createElement('div'); n.className = 'nada'; n.textContent = '✓ Não há mais nada aqui agora.'; g.appendChild(n);
    }, ESPERA_SUMIU);
  }

  window.gnHomeFolha = {
    tem: function (c) { var g = gaveta(); return !!(aberta && g && c && c.parentNode === g); },
    lugar: function () { return lugar; }, atualizar: function () { try { atualizar(); } catch (e) { falhou(e); } },
    aberta: function () { return aberta && aberta.id; }, fechar: fechar
  };
  function falhou(e) { window.gnLogError && window.gnLogError('home:folha', e); try { fechou(); } catch (e2) {} }

  function iniciar() {
    if (window._homeOrgToggle === undefined || (window._homeOrgToggle && window._homeOrgToggle.__hf)) return;
    var troca = function (nome, faz) {
      var o = window[nome]; if (typeof o !== 'function') return; orig[nome] = o;
      window[nome] = function () { try { if (faz.apply(null, arguments)) return; } catch (e) { falhou(e); } return o.apply(this, arguments); };
      window[nome].__hf = true;
    };
    troca('_homeOrgToggle', function (id) { return ligado() && !_homeOrgAbertos.has(id) && abrir('acao', id); });
    troca('_homeOrgOkToggle', function () { return ligado() && !_homeOrgOkAberto && abrir('ok', 'ok'); });
    // Dentro da folha o toque no card não o recolhe (só ✕, fora e voltar fecham).
    var doGrupo = function (id, estaAberto) { return function () {
      if (window.gnHomeFolha.tem($(id))) return true;
      return ligado() && !estaAberto() && abrir('grupo', id);
    }; };
    troca('_toggleOcorrenciasHome', doGrupo('ocorrencias-semana-home-card', function () { return _ocorrenciasHomeAberto; }));
    troca('_datasEspHomeToggle', doGrupo('datas-especiais-home-card', function () { return _datasEspHomeAberto; }));
    troca('_fechaIrProMes', function () { return ligado() && !!detalhes('mes-anterior-home-card') && abrir('grupo', 'mes-anterior-home-card'); });
    document.addEventListener('click', function (e) {
      var s = e.target.closest && e.target.closest('summary'), c = s && s.closest('#escala-dia-home-card,#mes-anterior-home-card');
      if (!c || s.parentNode !== detalhes(c.id)) return;
      try {
        if (window.gnHomeFolha.tem(c)) { e.preventDefault(); return; }
        if (!ligado() || c.closest('#gate-ciente-mes') || s.parentNode.open) return;
        if (abrir('grupo', c.id)) { e.preventDefault(); e.stopPropagation(); }
      } catch (x) { falhou(x); }
    }, true);
    // A trava da ciência do mês leva o card emprestado: antes disso ele volta para o lugar.
    troca('_cienteTravar', function () { if (aberta && aberta.id === 'mes-anterior-home-card') fechar(), soltar(); return false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && aberta && noTopo()) fechar(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
