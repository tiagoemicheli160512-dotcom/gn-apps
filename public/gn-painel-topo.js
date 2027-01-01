/* ── Painel › 🗂 Abas no celular: o ALTO em duas linhas (01/01/2027) ─────────────────────
   Pedido do Tiago (o jeito de Equipe, Escala e Banco nos outros apps); prévia aprovada com "Montar as quatro em ordem".
   Antes o primeiro número começava lá pela metade da tela. Agora, só na parte "🗂 Abas":
     • loja, "Trocar loja" e os chips numa linha (data, saudação e desenho continuam no 🏠 Hoje);
     • o Acompanhamento vira o botão 📋 N ao lado da aba; "Recentes" vai para dentro do "Trocar ▾" (gn-painel-abas.js);
     • WhatsApp, PDF e as lojas do relatório num botão "📄 Relatório"; a folha TOCA nos botões e caixas de sempre;
     • explicação comprida em cinza mostra duas linhas e abre com um toque;
     • tabela da semana sem largura mínima: a última coluna não fica mais cortada.
   SÓ DESENHO: nada é apagado, tudo segue no HTML. Hoje, Rede, Lojas, loja específica e computador iguais.
   gn_painel_alto = 'antigo' (padrão das suítes) desliga. Quem chama é o fim do aplicar() do gn-painel-abas.js.
   Teste: tests/e2e/e2e_painel_alto.js. */
(function () {
  'use strict';
  if (window._painelAlto) return;
  var REL = /^(📲 WhatsApp|📄 PDF|📄📲 PDF no Whats)$/;
  function ligado() { try { return localStorage.getItem('gn_painel_alto') !== 'antigo'; } catch (e) { return true; } }
  function wrap() { return document.querySelector('#dash-section .dash-wrap'); }
  function on() { return document.body.classList.contains('pz-on'); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function txt(e) { return e.textContent.replace(/\s+/g, ' ').trim(); }
  function por(e, h) { if (e.innerHTML !== h) e.innerHTML = h; }

  var A = '#home-screen[data-pa="abas"]', st = document.createElement('style'); st.id = 'gn-painel-topo-css';
  st.textContent = '.pz-ac,.pz-rel,.pz-como,#pz-folha{display:none}@media (max-width:767px){' + `
  body.pz-on ${A} .hero{padding:8px 12px;margin-top:8px;min-height:0;border-radius:16px}
  body.pz-on ${A} .hero .hero-blob,body.pz-on ${A} .hero .hero-date,body.pz-on ${A} .hero .hero-saudacao,body.pz-on ${A} #acessos-hoje,body.pz-on ${A} #hero-plantao:empty{display:none!important}
  body.pz-on ${A} .hero-inner{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0;min-height:0}
  body.pz-on ${A} .hero-row{flex:0 1 auto;margin:0;flex-wrap:nowrap;gap:6px;min-width:0}
  body.pz-on ${A} .hero-loja-name{font-size:15px;letter-spacing:-.3px;white-space:nowrap}
  body.pz-on ${A} .hero-sel-btn{min-height:40px;padding:0 9px;font-size:12px;white-space:nowrap}
  body.pz-on ${A} #hero-plantao{flex-basis:100%;order:9}
  body.pz-on ${A} #health-chips{margin:0!important;padding:0!important;flex:0 1 auto;max-width:100%}
  body.pz-on ${A} #health-chips>span{padding:8px 9px!important;font-size:11.5px!important;border-radius:999px!important}
  body.pz-on .dash-wrap>.dash-titulo,body.pz-on .dash-wrap>.pi-acomp,body.pz-on .pi-rec{display:none!important}
  body.pz-on .dash-wrap{padding-top:0}
  body.pz-on .pi-barra{display:flex;gap:8px;align-items:stretch;padding-top:4px}
  body.pz-on .pi-barra .pi-qual{flex:1;min-width:0}
  body.pz-on .pz-ac{display:flex;flex:none;align-items:center;justify-content:center;gap:4px;min-width:58px;border:0;border-radius:18px;background:var(--s2);color:var(--t1);font-family:inherit;font-size:14px;font-weight:900;cursor:pointer;
    box-shadow:var(--pa-sobe,0 3px 0 rgba(0,0,0,.10)),inset 0 0 0 1px var(--b2)}
  .pz-ac[aria-expanded=true]{background:color-mix(in srgb,var(--cor) 40%,transparent)}
  body.pz-on .pz-some{display:none!important}
  body.pz-on .pz-rel{display:flex;width:100%;align-items:center;justify-content:center;gap:8px;min-height:44px;border:0;border-radius:999px;background:var(--s2);color:var(--t1);font-family:inherit;font-size:14px;font-weight:800;cursor:pointer;margin:0 0 4px;
    box-shadow:var(--pa-sobe,0 3px 0 rgba(0,0,0,.10)),inset 0 0 0 1px var(--b2)}
  body.pz-on .pz-ler{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;cursor:pointer;position:relative;padding-bottom:20px!important}
  body.pz-on .pz-ler::after{content:'ver mais ▾';position:absolute;left:0;right:0;bottom:0;height:20px;line-height:20px;font-weight:800;color:var(--t2);background:var(--pz-f,var(--s1))}
  body.pz-on .pz-como{display:block;border:0;background:none;color:var(--t3);font-family:inherit;font-size:13px;font-weight:800;min-height:44px;padding:0 2px;margin:-4px 0 2px;cursor:pointer;text-align:left}
  body.pz-on .dash-wrap div[style*="overflow-x:auto"]>table[style*="min-width:"]{min-width:0!important}
  body.pz-on .dash-wrap span[style^="flex:1;display:flex;gap:2px"],body.pz-on .dash-wrap span[style^="flex:1;display:flex;gap:2px"]>span{min-width:0}
  #pz-folha.open{display:flex;position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.55);align-items:flex-end}
  #pz-folha>div{width:100%;max-height:88vh;overflow-y:auto;background:var(--s1);color:var(--t1);border-radius:24px 24px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px));box-sizing:border-box}
  #pz-folha h3{margin:0 0 4px;font-size:17px;font-weight:900}
  #pz-folha p{margin:0 0 10px;font-size:13px;color:var(--t3)}
  #pz-folha .l{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:14px}
  #pz-folha button{min-height:46px;border:0;border-radius:16px;background:var(--s2);color:var(--t1);font-family:inherit;font-size:14px;font-weight:800;cursor:pointer;box-shadow:var(--pa-sobe,none),inset 0 0 0 1px var(--b2);padding:0 12px}
  #pz-folha .l [aria-pressed=true]{background:var(--cor);color:#1A1D23}
  #pz-folha .a{display:grid;gap:9px}#pz-folha .a button{min-height:52px;border-radius:999px;font-size:15px}
  #pz-folha .x{width:100%;background:none;box-shadow:none;color:var(--t3);margin-top:6px}
  }`;
  (document.head || document.documentElement).appendChild(st);

  // ── Acompanhamento ao lado da aba (o botão de sempre fica no HTML, escondido, e é ele que se toca)
  function acomp(w) {
    var velho = w.querySelector(':scope > .pi-acomp'), b = w.querySelector(':scope > .pi-barra'), x = b && b.querySelector('.pz-ac'); if (!b) return;
    if (!velho) { if (x) x.remove(); return; }
    if (!x) { x = document.createElement('button'); x.type = 'button'; x.className = 'pz-ac'; b.appendChild(x);
      x.addEventListener('click', function () { var v = wrap().querySelector(':scope > .pi-acomp'); if (v) v.click(); if (document.body.classList.contains('pi-acomp-aberto')) window.scrollTo(0, 0); }); }
    var n = (txt(velho).match(/· (\d+)/) || [])[1] || '';
    por(x, '<span aria-hidden="true">📋</span>' + n); x.setAttribute('aria-label', 'Acompanhamento, ' + n + (n === '1' ? ' linha' : ' linhas')); x.setAttribute('aria-expanded', velho.getAttribute('aria-expanded') || 'false');
  }

  // ── Um botão para o relatório
  // A escolha de lojas não tem classe em todas as abas: quem a acha é o título dela.
  function escolha(w) { var l = [].filter.call(w.querySelectorAll('label,div'), function (e) { return !e.children.length && /^Relatório de \(marque/.test(txt(e)); })[0], b = l && l.parentNode; return b && b !== w && b.querySelector('input[type=checkbox]') ? b : null; }
  function caixas(w) { var b = escolha(w); return b ? [].slice.call(b.querySelectorAll('input[type=checkbox]')) : []; }
  function relatorio(w) {
    var cx = caixas(w), bloco = escolha(w); if (bloco) bloco.classList.add('pz-some');
    var pais = [];
    [].forEach.call(w.querySelectorAll('button'), function (b) { if (REL.test(txt(b)) && !b.closest('#painel-topo') && pais.indexOf(b.parentNode) < 0) pais.push(b.parentNode); });
    pais.forEach(function (p, i) {
      var bs = [].filter.call(p.children, function (b) { return b.tagName === 'BUTTON' && REL.test(txt(b)); }); if (bs.length < 2) return;
      bs.forEach(function (b) { b.classList.add('pz-some'); });
      var r = p.querySelector(':scope > .pz-rel');
      if (!r) { r = document.createElement('button'); r.type = 'button'; r.className = 'pz-rel'; p.insertBefore(r, bs[0]); r.addEventListener('click', function () { folha(p, !i); }); }
      var m = i ? 0 : cx.filter(function (c) { return c.checked; }).length;
      por(r, '📄 Relatório' + (i || !cx.length ? '' : m ? ': ' + m + (m === 1 ? ' loja' : ' lojas') : ' de todas as lojas') + ' ▾');
    });
  }
  function folha(p, comLojas) {
    var w = wrap(), f = document.getElementById('pz-folha'), cx = comLojas ? caixas(w) : [];
    if (!f) { f = document.createElement('div'); f.id = 'pz-folha'; document.body.appendChild(f); }
    var bs = [].filter.call(p.children, function (b) { return b.tagName === 'BUTTON' && REL.test(txt(b)); });
    f.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Relatório"><h3>Relatório</h3>' +
      (cx.length ? '<p>Toque nas lojas que quer. Sem nenhuma marcada, sai de todas.</p><div class="l">' + cx.map(function (c, i) { return '<button type="button" data-l="' + i + '" aria-pressed="' + c.checked + '">' + esc(txt(c.closest('label'))) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="a">' + bs.map(function (b, i) { return '<button type="button" data-b="' + i + '">' + esc(txt(b)) + '</button>'; }).join('') + '</div><button type="button" class="x" data-x="1">Fechar</button></div>';
    f.classList.add('open');
    function fim() { f.classList.remove('open'); f.innerHTML = ''; }
    // O voltar do celular fecha a folha: a mesma pilha de telas da Home.
    _registrarTelaSobreposta(f, fim);
    f.onclick = function (e) {
      var b = e.target.closest('button'); if (e.target === f || (b && b.hasAttribute('data-x'))) return fecharTelaSobreposta(); if (!b) return;
      if (b.hasAttribute('data-l')) { var c = cx[+b.getAttribute('data-l')]; c.click(); b.setAttribute('aria-pressed', c.checked); aplicar(); return; }
      // O relatório só começa depois que a folha saiu do histórico: o que ele abrir por cima não se fecha junto.
      window.addEventListener('popstate', function () { bs[+b.getAttribute('data-b')].click(); }, { once: true }); fecharTelaSobreposta();
    };
  }

  // ── Explicação comprida em cinza: duas linhas, abre com um toque. Aviso (⚠, 🔒, ⛔) fica inteiro.
  function longos(w) {
    [].forEach.call(w.querySelectorAll('div[style*="var(--t3)"],p[style*="var(--t3)"],div[style*="var(--t4)"],p[style*="var(--t4)"],.carnes-prev-nota'), function (d) {
      if (d.__pz || d.closest('#painel-topo,.loja-btn') || d.querySelector('button,input,select,a,div,table,svg,[onclick]')) return;
      var t = txt(d); if (t.length < 170 || /^[⚠🔒⛔❌📵]|Não (deu|carregou)|Falh/u.test(t)) return;
      if (d.getBoundingClientRect().height < 58) return;
      d.__pz = 1;
      // No cinza mais claro (--t4) só mora explicação de como a conta é feita: vira uma linha que abre.
      if (/var\(--t4\)/.test(d.getAttribute('style') || '') && !/^\d/.test(t)) {
        var l = document.createElement('button'); l.type = 'button'; l.className = 'pz-como'; l.textContent = 'ⓘ Como ler estes números ▾'; d.classList.add('pz-some');
        l.addEventListener('click', function () { l.remove(); d.classList.remove('pz-some'); }); d.parentNode.insertBefore(l, d); return;
      }
      var f = d.parentNode, c = ''; while (f && f !== document && !c) { var g = getComputedStyle(f).backgroundColor; if (!/^rgba\(.*, ?0?(\.\d+)?\)$/.test(g) && g !== 'transparent') c = g; f = f.parentNode; }
      if (c) d.style.setProperty('--pz-f', c);
      d.classList.add('pz-ler'); d.setAttribute('role', 'button'); d.tabIndex = 0;
      function abre(e) { if (!d.classList.contains('pz-ler')) return; e.stopPropagation(); d.classList.remove('pz-ler'); d.removeAttribute('role'); d.removeAttribute('tabindex'); }
      d.addEventListener('click', abre); d.addEventListener('keydown', function (e) { if (e.key === 'Enter') abre(e); });
    });
  }

  function aplicar() {
    var w = wrap(), sim = !!w && ligado() && document.body.classList.contains('pi-on');
    if (on() !== sim) document.body.classList.toggle('pz-on', sim);
    if (!sim) return;
    acomp(w); relatorio(w); longos(w); vigiar(w);
  }
  // Algumas abas trocam só um pedaço da tela: o que nascer de novo também entra no jeito novo.
  var mo = null, alvo = null, z = 0;
  function vigiar(w) {
    if (alvo === w) return; if (mo) mo.disconnect(); alvo = w;
    mo = new MutationObserver(function () { if (z || !on()) return; z = requestAnimationFrame(function () { z = 0; try { aplicar(); } catch (e) { erro(e); } }); });
    mo.observe(w, { childList: true, subtree: true });
  }
  function erro(e) { document.body.classList.remove('pz-on'); window.gnLogError && window.gnLogError('painel:alto', e); }
  window._painelAlto = { aplicar: function () { try { aplicar(); } catch (e) { erro(e); } }, ligado: function () { return ligado() && on(); } };
})();
