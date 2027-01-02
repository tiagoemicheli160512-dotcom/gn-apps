/* ── Painel de Gestão: ÍNDICE DE ABAS no "🗂 Abas" do celular (layout 2027) ──────────────
   Pedido do Tiago (20/12/2026): "na aba das abas, tem como sugerir um layout mais funcional,
   mantendo tudo que tem lá, só ficando mais funcional". Ele viu 3 prévias (índice de abas,
   grupos fixos, busca e atalhos) e escolheu o ÍNDICE DE ABAS, com uma condição: "só nos cards
   das lojas de faturamento manter a opção de ver detalhado, como é atualmente" — e mantém,
   porque este módulo não mexe em NENHUM conteúdo de aba.

   O que muda (só no celular, com o menu de baixo do Painel em "🗂 Abas"):
     - os 5 grupos e a fila de abas de sempre (.dash-grupos / .dash-secoes / .dash-tabs-wrap)
       ficam escondidos e, no lugar deles, entra UMA barra presa no topo (abaixo do cabeçalho)
       com a aba atual ("🛠 Operação · 🍺 Barris") e o botão "Trocar ▾";
     - "Trocar" abre uma folha com as 35 abas de DASH_GRUPOS em botões grandes, separadas pelos
       5 grupos (Operação com as duas partes de sempre). Tocar chama o _setDashTab() de sempre —
       então carregamentos, permissões e o que cada aba mostra continuam iguais;
     - embaixo da barra, as últimas abas usadas neste aparelho (até 4), a um toque
       (localStorage gn_painel_recentes);
     - as linhas do acompanhamento (#painel-topo, as mesmas do "🏠 Hoje") viram UMA linha
       "📋 Acompanhamento · N" que abre no lugar (cada linha abre por cima: gn-painel-folha.js).
   Nada é apagado nem copiado: o HTML do Painel é o mesmo; isto é CSS + uma barra por cima.

   Onde NÃO vale: computador (≥768 px), loja específica, menu de baixo desligado
   (gn_painel_aba = 'todas') e gn_painel_idx = 'antigo' — o padrão das suítes (tests/_env.js),
   pra medirem o Painel de sempre. Teste: tests/e2e/e2e_painel_indice_abas.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_painel_idx';            // 'antigo' desliga
  var CHAVE_REC = 'gn_painel_recentes';   // últimas abas usadas (ids de _dashTab)
  var MAX_REC = 4;
  var acompAberto = false;

  var css = `
  .pi-barra,.pi-acomp,.pi-ov{display:none}
  @media (max-width:767px){
    body.pi-on .dash-wrap > .dash-grupos,body.pi-on .dash-wrap > .dash-secoes,body.pi-on .dash-wrap > .dash-tabs-wrap{display:none!important}
    body.pi-on .pi-barra{display:block;position:sticky;top:var(--pi-top,0px);z-index:60;background:var(--s1);margin:0 -14px 8px;padding:8px 14px 8px}
    body.pi-on .pi-barra.pi-sombra{box-shadow:0 8px 12px -10px rgba(0,0,0,.35)}
    .pi-qual{width:100%;display:flex;align-items:center;gap:10px;border:0;border-radius:18px;padding:9px 11px;background:var(--s2);color:var(--t1);
      box-shadow:var(--pa-sobe,0 3px 0 rgba(0,0,0,.10)),inset 0 0 0 1px var(--b2);text-align:left;font-family:inherit;cursor:pointer;min-height:56px}
    .pi-qual:active{transform:translateY(2px)}
    .pi-qual .pi-ic{width:40px;height:40px;border-radius:13px;background:color-mix(in srgb,var(--cor) 40%,transparent);display:grid;place-items:center;font-size:19px;flex:none}
    .pi-qual .pi-tx{flex:1;min-width:0}
    .pi-qual small{display:block;font-size:11px;color:var(--t3);font-weight:700}
    .pi-qual b{display:block;font-size:16px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pi-qual .pi-tr{font-size:12px;font-weight:800;border-radius:999px;padding:8px 12px;background:var(--cor);color:#1A1D23;flex:none}
    .pi-rec{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin-top:8px;padding-bottom:3px}
    .pi-rec::-webkit-scrollbar{display:none}
    .pi-rec em{font-style:normal;font-size:10.5px;font-weight:800;color:var(--t3);align-self:center;flex:none}
    .pi-rec button{flex:none;white-space:nowrap}
    body.pi-on .pi-acomp{width:100%;display:flex;align-items:center;gap:10px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);border-radius:18px;
      padding:11px 13px;margin:0 0 12px;text-align:left;font-family:inherit;cursor:pointer;box-shadow:var(--pa-sobe,none);min-height:46px}
    .pi-acomp b{flex:1;font-size:13px}
    .pi-acomp b small{font-weight:600;color:var(--t3);font-size:12px}
    .pi-acomp i{font-style:normal;color:var(--t3)}
    body.pi-on:not(.pi-acomp-aberto) .dash-wrap > #painel-topo{display:none!important}
    .pi-ov.open{display:flex;position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.55);align-items:flex-end}
    .pi-folha{background:var(--s1);width:100%;max-width:560px;margin:0 auto;border-radius:24px 24px 0 0;display:flex;flex-direction:column;height:92vh;
      animation:pi-sobe .2s cubic-bezier(.22,1,.36,1)}
    @keyframes pi-sobe{from{transform:translateY(100%)}to{transform:none}}
    .pi-cab{display:flex;align-items:center;gap:10px;padding:14px 16px 8px}
    .pi-cab h3{margin:0;font-size:17px;font-weight:900;color:var(--t1)}
    .pi-cab small{display:block;font-size:12px;color:var(--t3);font-weight:600}
    .pi-x{border:0;background:var(--s2);color:var(--t1);box-shadow:var(--pa-sobe,none),inset 0 0 0 1px var(--b2);border-radius:999px;width:40px;height:40px;font-size:17px;flex:none;cursor:pointer;margin-left:auto}
    .pi-rola{overflow-y:auto;padding:0 14px 14px;flex:1;overscroll-behavior:contain}
    .pi-g{font-size:12px;font-weight:900;margin:14px 2px 7px;color:var(--t1)}
    .pi-g small{font-weight:600;color:var(--t3);font-size:11px}
    .pi-sub{font-size:11px;font-weight:800;color:var(--t3);margin:6px 2px 6px}
    .pi-grade{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
    .pi-gb{border:0;background:var(--s2);color:var(--t1);border-radius:16px;min-height:48px;padding:8px 11px;text-align:left;font-size:13px;font-weight:800;font-family:inherit;cursor:pointer;
      box-shadow:var(--pa-sobe,none),inset 0 0 0 1px var(--b2);display:flex;align-items:center;gap:7px}
    .pi-gb span{flex:none}
    .pi-gb.on{background:var(--cor);color:#1A1D23}
    .pi-gb:active{transform:translateY(2px)}
    .pi-pe{padding:10px 14px calc(14px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--b2)}
    .pi-fechar{border:0;border-radius:999px;min-height:48px;width:100%;font-weight:800;font-size:14.5px;font-family:inherit;cursor:pointer;background:var(--s2);color:var(--t1);
      box-shadow:var(--pa-sobe,none),inset 0 0 0 1px var(--b2)}
  }
  @media (prefers-reduced-motion:reduce){ .pi-folha{animation:none} }
  `;
  function injetarCss() {
    if (document.getElementById('gn-painel-abas-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-abas-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }
  injetarCss();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function grupos() { try { return typeof DASH_GRUPOS !== 'undefined' ? DASH_GRUPOS : null; } catch (e) { return null; } }
  function abaAtual() { try { return typeof _dashTab !== 'undefined' ? (typeof _abaMae === 'function' ? _abaMae(_dashTab) : _dashTab) : null; } catch (e) { return null; } }
  // "🍺 Barris" → ['🍺', 'Barris']; "📈 Vendas" → ['📈', 'Vendas'].
  function partes(rot) { var s = String(rot || ''); var i = s.indexOf(' '); return i > 0 ? [s.slice(0, i), s.slice(i + 1)] : ['', s]; }
  function info(id) {
    var gs = grupos() || [];
    for (var i = 0; i < gs.length; i++) {
      for (var j = 0; j < gs[i].abas.length; j++) if (gs[i].abas[j][0] === id) return { id: id, aba: partes(gs[i].abas[j][1]), grupo: partes(gs[i].rot), g: gs[i] };
    }
    return null;
  }

  // Ativo = celular + menu de baixo em "🗂 Abas" (#home-screen[data-pa="abas"]) + não desligado.
  function ativo() {
    if (ler(CHAVE) === 'antigo' || !celular()) return false;
    var hs = document.getElementById('home-screen');
    return !!(hs && hs.getAttribute('data-pa') === 'abas' && document.querySelector('#dash-section .dash-wrap') && grupos());
  }

  function recentes() {
    var r = []; try { r = JSON.parse(ler(CHAVE_REC) || '[]'); } catch (e) {}
    return Array.isArray(r) ? r.filter(function (id) { return !!info(id); }) : [];
  }
  function lembrar(id) {
    if (!id || !info(id)) return;
    var r = recentes();
    if (r[0] === id) return;
    r = [id].concat(r.filter(function (x) { return x !== id; })).slice(0, MAX_REC + 1);
    gravar(CHAVE_REC, JSON.stringify(r));
  }

  function topoAltura() {
    var h = document.querySelector('#home-screen > .app-hdr') || document.querySelector('.app-hdr');
    var px = 0;
    if (h) { var cs = getComputedStyle(h); if (cs.position === 'sticky' || cs.position === 'fixed') px = Math.round(h.getBoundingClientRect().height); }
    document.documentElement.style.setProperty('--pi-top', px + 'px');
  }

  function barraHtml() {
    var a = info(abaAtual()) || info(grupos()[0].abas[0][0]);
    var rec = recentes().filter(function (id) { return id !== a.id; }).slice(0, MAX_REC);
    return '<button type="button" class="pi-qual" data-pi="trocar" aria-haspopup="dialog">' +
      '<span class="pi-ic" aria-hidden="true">' + esc(a.aba[0]) + '</span>' +
      '<span class="pi-tx"><small>' + esc(a.grupo[0] + ' ' + a.grupo[1]) + '</small><b>' + esc(a.aba[1]) + '</b></span>' +
      '<span class="pi-tr">Trocar ▾</span></button>' +
      (rec.length ? '<div class="pi-rec"><em>Recentes</em>' + rec.map(function (id) {
        var x = info(id); return '<button type="button" class="dash-tab" data-pi-aba="' + esc(id) + '">' + esc(x.aba[0] + ' ' + x.aba[1]) + '</button>';
      }).join('') + '</div>' : '');
  }

  function folhaHtml() {
    var gs = grupos(), atual = abaAtual(), total = 0;
    gs.forEach(function (g) { total += g.abas.length; });
    var bt = function (id, rot) { var p = partes(rot); return '<button type="button" class="pi-gb' + (id === atual ? ' on' : '') + '" data-pi-aba="' + esc(id) + '"' + (id === atual ? ' aria-current="page"' : '') + '><span>' + esc(p[0]) + '</span>' + esc(p[1]) + '</button>'; };
    // Com o alto em duas linhas, as recentes moram aqui (gn-painel-topo.js).
    var rec = window._painelAlto && window._painelAlto.ligado() ? recentes().filter(function (id) { return id !== atual; }).slice(0, MAX_REC) : [];
    return '<div class="pi-folha" role="dialog" aria-modal="true" aria-label="Escolher aba">' +
      '<div class="pi-cab"><div><h3>Escolher aba</h3><small>' + total + ' abas em ' + gs.length + ' grupos</small></div><button type="button" class="pi-x" data-pi="fechar" aria-label="Fechar">✕</button></div>' +
      '<div class="pi-rola">' + (rec.length ? '<div class="pi-g">🕘 Recentes</div><div class="pi-grade pi-grade-rec">' + rec.map(function (id) { var x = info(id); return bt(id, x.aba[0] + ' ' + x.aba[1]); }).join('') + '</div>' : '') + gs.map(function (g) {
        var rot = Object.fromEntries ? Object.fromEntries(g.abas) : g.abas.reduce(function (o, a) { o[a[0]] = a[1]; return o; }, {});
        var corpo = g.secoes
          ? g.secoes.map(function (s) { return '<div class="pi-sub">' + esc(s[0]) + '</div><div class="pi-grade">' + s[1].map(function (id) { return bt(id, rot[id]); }).join('') + '</div>'; }).join('')
          : '<div class="pi-grade">' + g.abas.map(function (a) { return bt(a[0], a[1]); }).join('') + '</div>';
        return '<div class="pi-g" data-pi-grupo="' + esc(g.g) + '">' + esc(g.rot) + ' <small>· ' + g.abas.length + '</small></div>' + corpo;
      }).join('') + '</div>' +
      '<div class="pi-pe"><button type="button" class="pi-fechar" data-pi="fechar">Fechar</button></div></div>';
  }

  function ovEl() {
    var ov = document.getElementById('pi-ov');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'pi-ov'; ov.className = 'pi-ov';
      ov.addEventListener('click', function (e) {
        if (e.target === ov) return fecharFolha();
        clique(e);
      });
      document.body.appendChild(ov);
    }
    return ov;
  }
  function abrirFolha() {
    var ov = ovEl();
    ov.innerHTML = folhaHtml();
    ov.classList.add('open');
    var on = ov.querySelector('.pi-gb.on');
    if (on && on.scrollIntoView) try { on.scrollIntoView({ block: 'center' }); } catch (e) {}
  }
  function fecharFolha() { var ov = document.getElementById('pi-ov'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  window._painelAbasAbrir = abrirFolha;
  window._painelAbasFechar = fecharFolha;

  function irAba(id) {
    fecharFolha();
    if (!info(id) || typeof window._setDashTab !== 'function') return;
    window._setDashTab(id);
    // A aba nova começa do topo do conteúdo (logo abaixo da barra), como quando se toca uma aba hoje.
    var b = document.querySelector('#dash-section .pi-barra');
    if (b) try { window.scrollTo({ top: Math.max(0, b.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pi-top')) || 0) - 2) }); } catch (e) {}
  }

  function clique(e) {
    var t = e.target.closest && e.target.closest('[data-pi],[data-pi-aba]');
    if (!t) return;
    if (t.hasAttribute('data-pi-aba')) return irAba(t.getAttribute('data-pi-aba'));
    var o = t.getAttribute('data-pi');
    if (o === 'trocar') abrirFolha();
    else if (o === 'fechar') fecharFolha();
    else if (o === 'acomp') { acompAberto = !acompAberto; aplicar(); }
  }

  function sombra() {
    var b = document.querySelector('#dash-section .pi-barra');
    if (!b) return;
    var topo = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pi-top')) || 0;
    b.classList.toggle('pi-sombra', b.getBoundingClientRect().top <= topo + 1 && window.scrollY > 40);
  }

  function limpar() {
    document.body.classList.remove('pi-on', 'pi-acomp-aberto');
    document.querySelectorAll('#dash-section .pi-barra, #dash-section .pi-acomp').forEach(function (x) { x.remove(); });
    fecharFolha();
    if (window._painelAlto) window._painelAlto.aplicar();
  }

  function aplicar() {
    if (!ativo()) { limpar(); return; }
    var wrap = document.querySelector('#dash-section .dash-wrap');
    lembrar(abaAtual());
    topoAltura();
    document.body.classList.add('pi-on');
    // Acompanhamento numa linha (as mesmas linhas do "🏠 Hoje"). Sem linha nenhuma, sem botão.
    var topo = wrap.querySelector(':scope > #painel-topo');
    var ac = wrap.querySelector(':scope > .pi-acomp');
    var n = topo ? [].filter.call(topo.querySelectorAll('.pt-lista > .pt-row'), function (r) { return r.style.display !== 'none'; }).length : 0;
    if (topo && n) {
      if (!ac) { ac = document.createElement('button'); ac.type = 'button'; ac.className = 'pi-acomp'; ac.setAttribute('data-pi', 'acomp'); wrap.insertBefore(ac, topo); }
      var htmlAc = '<span aria-hidden="true">📋</span><b>Acompanhamento <small>· ' + n + (n === 1 ? ' linha' : ' linhas') + '</small></b><i>' + (acompAberto ? '▴' : '▾') + '</i>';
      if (ac.innerHTML !== htmlAc) ac.innerHTML = htmlAc;
      ac.setAttribute('aria-expanded', acompAberto ? 'true' : 'false');
      document.body.classList.toggle('pi-acomp-aberto', acompAberto);
    } else {
      if (ac) ac.remove();
      document.body.classList.add('pi-acomp-aberto');   // sem o botão, nada fica escondido
    }
    // Barra presa no topo, no lugar dos grupos e da fila de abas (que continuam no HTML).
    var barra = wrap.querySelector(':scope > .pi-barra');
    if (!barra) {
      barra = document.createElement('div'); barra.className = 'pi-barra';
      var ref = wrap.querySelector(':scope > .dash-grupos') || wrap.querySelector(':scope > .dash-tabs-wrap');
      wrap.insertBefore(barra, ref || null);
    }
    var h = barraHtml();
    if (barra.innerHTML !== h) barra.innerHTML = h;
    sombra();
    if (window._painelAlto) window._painelAlto.aplicar();   // alto em duas linhas (gn-painel-topo.js)
  }
  window._painelAbasAplicar = aplicar;

  function iniciar() {
    // Liga no fim de cada desenho do Painel: renderDashboard termina chamando o menu de baixo.
    var orig = window._painelMenuAtualizar;
    if (typeof orig === 'function' && !orig.__pi) {
      var novo = function () { var r = orig.apply(this, arguments); try { aplicar(); } catch (e) { window.gnLogError && window.gnLogError('painel:abas', e); limpar(); } return r; };
      novo.__pi = true;
      window._painelMenuAtualizar = novo;
    }
    // #dash-section ainda não existe quando este arquivo carrega (está no <head>): escuta no documento.
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#dash-section')) clique(e); });
    window.addEventListener('scroll', sombra, { passive: true });
    window.addEventListener('resize', function () { try { aplicar(); } catch (e) {} });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharFolha(); });
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', function () { try { aplicar(); } catch (e) {} }); } catch (e) {}
  }
  window.__gnPainelAbas = true;
  if (typeof window._painelMenuAtualizar === 'function') iniciar();
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
