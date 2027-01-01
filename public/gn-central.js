/* ── CENTRAL COM AVISOS no computador: a parte comum (layout 2027) ───────────────────────
   Pedido do Tiago (01/01/2027, "pode fazer os que faltam também"). Os nove primeiros apps têm cada um a sua central;
   os dois últimos (Manutenção e Inventário) dividem esta. Aqui mora o que é igual nos dois:
     - a coluna da esquerda (#cen-col), a lateral "Precisa de você" (#cen-lado) e a busca (/ ou Ctrl+K);
     - ligar e desligar: só de 1100 px para cima, com o app aberto; o botão "Antigo" volta neste computador e, no menu
       antigo, aparece "✨ Layout 2027";
     - escuro enquanto o aparelho não escolheu cor (não grava nada); impressão sempre no claro;
     - erro no desenho = volta sozinho ao layout antigo e registra.
   O que cada app mostra vem do arquivo dele (gn-manutencao-central.js, gn-inventario-central.js). As cores são as da folha
   que os dois já tinham (--card, --card2, --mut, --txt, --bg, --laranja); os metais, as do gn-metal.js.

     var c = gnCentral.ligar({ nome, chave, voltar, aberto(), vez(), partes(), minis(), ir(k), lado(), clique(b), busca(), desenho(), css });
     c.atualizar()   depois de cada desenho do app.

   Chave 'antigo' é o padrão das suítes (tests/_env.js). Teste: e2e_manutencao_central.js e e2e_inventario_central.js. */
(function () {
  'use strict';
  if (window.gnCentral) return;
  var MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  // Só mexe na tela quando o texto muda: a rolagem e o foco ficam onde estavam.
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  function limpa(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  // Letra miúda escrita no próprio elemento sobe no computador.
  var LETRAS = [[9, 12.5], [10, 13], [11, 13.5], [12, 14], [12.5, 14], [13, 14.5]].map(function (t) {
    return 'body.cen-on #app :is([style*="font-size:' + t[0] + 'px"],[style*="font-size: ' + t[0] + 'px"]){font-size:' + t[1] + 'px!important}';
  }).join('\n');

  var CSS = `
  #cen-col,#cen-lado,.cen-voltar,.cen-busca{display:none}
  @media ${TELA}{
    .cen-voltar{display:flex;align-items:center;gap:9px;margin:12px 14px 0;padding:8px 12px;border-radius:999px;border:1px solid currentColor;background:none;color:var(--txt);font-weight:700;font-size:13px;font-family:inherit;cursor:pointer}
    body.cen-on{--lado:330px;--larg:1180px;--lat:max(22px,calc((100vw - 96px - var(--lado) - var(--larg)) / 2));--lin:#D5DAE1;--b3:rgba(0,0,0,.24);--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--forte:#C24704;--tinta:#A63B02;--esq:light;
      padding:0 var(--lado) 0 96px!important;font-family:"Segoe UI",system-ui,-apple-system,sans-serif;font-size:14.5px;--mut:#4A5567;--ouro:#7A5600;--warn:#8A4B00;--erro:#A8161F;--ok:#126029}
    :root[data-tema="escuro"] body.cen-on{--lin:rgba(255,255,255,.12);--b3:rgba(255,255,255,.26);--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25);--tinta:#FF9F66;--esq:dark;--mut:#BAC2CF;--ouro:#F2C45A;--warn:#FBBF24;--erro:#FCA5A5;--ok:#6EE7A8}
    :root[data-acabamento="metal"] body.cen-on{--lin:var(--bd);--tinta:var(--dq-txt,var(--laranja))}
    :root[data-acabamento="metal"]:not([data-tema="escuro"]) body.cen-on{--mut:#3A414B}
    body.cen-on #sidebar-nav{display:none!important}
    body.cen-on :is(button,select,input,textarea,[tabindex]):focus-visible{outline:3px solid #3B82F6;outline-offset:2px}
    body.cen-on #app :is(input,select,textarea){color-scheme:var(--esq)}
    body.cen-on #toast{bottom:28px;left:calc(50% + (96px - var(--lado)) / 2);font-size:15px;padding:11px 22px}

    /* coluna */
    body.cen-on #cen-col{display:flex;flex-direction:column;gap:5px;position:fixed;top:0;bottom:0;left:0;width:96px;box-sizing:border-box;z-index:60;background:var(--card);border-right:1px solid var(--lin);padding:10px 6px;overflow-y:auto;scrollbar-width:none}
    #cen-col button{position:relative;flex:none;min-height:60px;border:1px solid transparent;background:none;border-radius:16px;font-family:inherit;font-weight:700;font-size:13px;line-height:1.15;color:var(--mut);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px;cursor:pointer}
    #cen-col button b{font-size:22px;line-height:1;font-weight:400}
    #cen-col button:hover{background:var(--card2);color:var(--txt)}
    #cen-col button.on{background:color-mix(in srgb,var(--laranja) 20%,var(--card));border-color:color-mix(in srgb,var(--laranja) 60%,transparent);color:var(--txt)}
    #cen-col button:active{transform:translateY(2px)}
    #cen-col hr{border:0;border-top:1px solid var(--lin);margin:1px 8px;flex:none;width:auto}
    #cen-col .pe{margin-top:auto}
    #cen-col .mini{min-height:32px;font-size:12.5px;border-color:var(--lin);background:var(--card);box-shadow:var(--sobe)}
    #cen-col .mini.on{background:color-mix(in srgb,var(--laranja) 20%,var(--card))}
    #cen-col i{font-style:normal;position:absolute;top:3px;right:14px;min-width:19px;height:19px;border-radius:10px;background:#DC2626;color:#fff;font-size:12px;font-weight:800;line-height:19px;text-align:center;padding:0 5px;box-shadow:0 0 0 2px var(--card);box-sizing:border-box}

    /* lateral */
    body.cen-on #cen-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;background:var(--card);color:var(--txt);border-left:1px solid var(--lin);padding:18px 16px 24px;z-index:55;scrollbar-width:thin;line-height:1.4}
    #cen-lado h2{font-size:19px;font-weight:850;margin:0 0 8px;letter-spacing:-.3px}
    #cen-lado h3{font-size:14.5px;font-weight:800;margin:18px 0 4px}
    #cen-lado p{font-size:14px;color:var(--mut);line-height:1.45;margin:8px 0 0}
    #cen-lado .al{border-radius:14px;padding:11px 13px;background:var(--card2);color:var(--txt);margin:0}
    #cen-lado .al.r{background:color-mix(in srgb,#DC2626 13%,var(--card))}
    #cen-lado .al.v{background:color-mix(in srgb,#16A34A 13%,var(--card))}
    #cen-lado button{display:grid;grid-template-columns:12px minmax(0,1fr) auto;gap:1px 10px;align-items:center;width:calc(100% + 16px);margin:0 -8px;text-align:left;background:none;border:0;color:var(--txt);border-radius:12px;padding:9px 8px;font-family:inherit;cursor:pointer}
    #cen-lado button:hover{background:var(--card2)}
    #cen-lado button i{width:11px;height:11px;border-radius:50%;background:var(--b3)}
    #cen-lado button i.r{background:#DC2626}#cen-lado button i.a{background:#D97706}#cen-lado button i.v{background:#16A34A}#cen-lado button i.z{background:#3B82F6}
    #cen-lado button b{font-size:14.5px;line-height:1.3;font-weight:750;overflow-wrap:anywhere}
    #cen-lado button small{grid-column:2/3;font-size:13px;color:var(--mut);line-height:1.35}
    #cen-lado button span{grid-row:1/3;grid-column:3;color:var(--mut);font-size:14px;font-weight:800;font-variant-numeric:tabular-nums}
    #cen-lado button.uma span{grid-row:1}
    #cen-lado button.on{background:color-mix(in srgb,var(--laranja) 18%,var(--card))}

    /* busca */
    .cen-busca.open{display:flex;position:fixed;inset:0;z-index:290;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .cen-busca > div{width:min(560px,100%);max-height:78vh;background:var(--card);color:var(--txt);border:1px solid var(--lin);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4);box-sizing:border-box}
    .cen-busca input{min-height:48px;border:2px solid var(--b3);border-radius:14px;font-family:inherit;font-size:17px;font-weight:700;padding:0 14px;background:var(--bg);color:var(--txt);outline:none}
    #cen-res{overflow-y:auto;display:grid;gap:2px}
    #cen-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--txt);font-family:inherit;font-weight:700;font-size:15px;text-align:left;cursor:pointer}
    #cen-res span{flex:1}#cen-res small{font-size:13px;font-weight:600;color:var(--mut)}
    #cen-res button.on,#cen-res button:hover{background:color-mix(in srgb,var(--laranja) 24%,var(--card))}
    #cen-res p{padding:12px;font-size:14px;color:var(--mut);margin:0}
    body.cen-on #gn-vendahist-faixa{left:104px!important;right:calc(var(--lado) + 8px)!important}
    ${LETRAS}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){ body.cen-on{--lado:290px;--lat:16px} }
  @media screen and (min-width:1700px){ body.cen-on{--lado:390px;--larg:1360px} }
  `;

  function ligar(o) {
    var quebrou = false, temaMeu = false, imprimindo = false, sel = 0;
    var st = document.createElement('style'); st.id = 'gn-central-css'; st.textContent = CSS + '\n' + (o.css || '').replace(/@PC/g, TELA);
    (document.head || document.documentElement).appendChild(st);

    function quer() { return !quebrou && ler(o.chave) !== 'antigo' && larga(); }
    function aberto() { try { return !!o.aberto(); } catch (e) { return false; } }
    function ligado() { return quer() && aberto(); }
    // Escuro só enquanto o aparelho não tem escolha, e nunca é gravado.
    function tema(liga) {
      if (!window.gnTema) return;
      var sem = !ler('gn_tema') && !ler('gn_chk_tema');
      if (liga && sem) { temaMeu = true; if (window.gnTema.atual() !== 'escuro') window.gnTema.aplicar('escuro'); }
      else if (temaMeu) { temaMeu = false; if (sem) window.gnTema.aplicar('claro'); }
    }
    if (quer() && !ler('gn_tema') && !ler('gn_chk_tema')) { document.documentElement.setAttribute('data-tema', 'escuro'); temaMeu = true; }

    function falhou(e) { quebrou = true; try { window.gnLogError && window.gnLogError(o.nome + ':central', e); } catch (x) {} mudou(); }
    function ir(k) { o.ir(k); window.scrollTo(0, 0); }

    function coluna() {
      var c = id('cen-col');
      if (!c) {
        c = document.createElement('nav'); c.id = 'cen-col'; c.setAttribute('aria-label', 'Partes do app'); document.body.appendChild(c);
        c.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          var k = b.getAttribute('data-cen-ir');
          if (k === 'home') window.location.href = '/gn-home.html';
          else if (k === 'buscar') abrirBusca();
          else if (k === 'antigo') { gravar(o.chave, 'antigo'); mudou(); }
          else if (k === 'tema') window.gnTrocarTema && window.gnTrocarTema();   // com o gn-metal.js, o toque abre a escolha de cor antes de chegar aqui
          else ir(k);
        });
      }
      var vez = o.vez();
      function bt(k, ic, nome, cls, extra, num) { return '<button type="button" data-cen-ir="' + k + '" class="' + (cls || '') + (vez === k ? ' on' : '') + '"' + (vez === k ? ' aria-current="page"' : '') + (extra || '') + '>' + (ic ? '<b>' + ic + '</b>' : '') + nome + (num ? '<i>' + num + '</i>' : '') + '</button>'; }
      var h = bt('home', '🏠', 'Home') + '<hr>' + o.partes().map(function (p) { return bt(p[0], p[1], esc(p[2]), '', '', p[3]); }).join('') +
        bt('buscar', '🔍', 'Buscar', 'pe', ' title="Buscar (tecla /)"') + (o.minis ? o.minis().map(function (p) { return bt(p[0], '', esc(p[1]), 'mini'); }).join('') : '') +
        bt('tema', '', '', 'mini', ' data-botao-tema aria-label="Escolher a cor do app" title="Escolher a cor do app"') +
        bt('antigo', '', 'Antigo', 'mini', ' title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo"') + bt('sair', '', 'Sair', 'mini');
      if (c.__h !== h) { por(c, h); c.querySelector('[data-botao-tema]').textContent = window.gnTema && window.gnTema.atual() === 'escuro' ? '☀️' : '🌙'; }
    }
    function lado() {
      var el = id('cen-lado');
      if (!el) {
        el = document.createElement('aside'); el.id = 'cen-lado'; el.setAttribute('aria-label', 'Precisa de você'); document.body.appendChild(el);
        el.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) o.clique(b); });
      }
      por(el, o.lado());
    }

    // ── Busca: abas, lojas e o que o app puser ──
    function achados() {
      var q = limpa((id('cen-q') || {}).value).trim();
      var l = o.partes().concat((o.minis ? o.minis() : []).map(function (m) { return [m[0], '📄', m[1].replace(/^[^\wÀ-ú]+/, '')]; })).map(function (p) { return { e: p[1], n: p[2], t: 'tela', f: function () { ir(p[0]); } }; });
      l = l.concat(o.busca ? o.busca(q) : [], [{ e: '🏠', n: 'Home', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } }]);
      return l.filter(function (x) { return !q || limpa(x.n + ' ' + (x.q || '')).indexOf(q) >= 0; }).slice(0, 60);
    }
    function listar() {
      var a = achados(), r = id('cen-res'); sel = Math.max(0, Math.min(a.length - 1, sel));
      r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + x.e + ' <span>' + esc(x.n) + '</span><small>' + esc(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
      var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    }
    function abrirBusca() {
      var ov = id('cen-busca');
      if (!ov) {
        ov = document.createElement('div'); ov.id = 'cen-busca'; ov.className = 'cen-busca'; document.body.appendChild(ov);
        ov.addEventListener('click', function (e) { if (e.target === ov) return fecharBusca(); var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i')); });
        ov.addEventListener('input', function () { sel = 0; listar(); });
      }
      ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="cen-q" type="text" autocomplete="off" placeholder="' + esc(o.dica || 'Nome da tela') + '" aria-label="Buscar"><div id="cen-res"></div></div>';
      ov.classList.add('open'); sel = 0; listar(); id('cen-q').focus();
    }
    function buscaAberta() { var ov = id('cen-busca'); return !!(ov && ov.classList.contains('open')); }
    function fecharBusca() { var ov = id('cen-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
    function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }
    // Trava, senha ou foto por cima: o teclado não passa por baixo deles.
    function livre() {
      return [[.5, .5], [.3, .4], [.6, .8]].every(function (p) { var e = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !e || e === document.body || e === document.documentElement || !!e.closest('#app,#cen-col,#cen-lado'); });
    }
    document.addEventListener('keydown', function (e) {
      if (buscaAberta()) {
        if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
        else if (e.key === 'Enter' && e.target.id === 'cen-q') { e.preventDefault(); usar(sel); }
        return;
      }
      if (!document.body.classList.contains('cen-on')) return;
      var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) { if (livre()) { e.preventDefault(); abrirBusca(); } }
    });

    function voltar() {
      var nav = document.querySelector(o.voltar || '#sidebar-nav'), b = document.querySelector('.cen-voltar'), sim = !quebrou && larga() && aberto() && ler(o.chave) === 'antigo';
      if (!sim || !nav) { if (b) b.remove(); return; }
      if (b) return;
      b = document.createElement('button'); b.type = 'button'; b.className = 'cen-voltar'; b.textContent = '✨ Layout 2027';
      b.addEventListener('click', function () { gravar(o.chave, null); mudou(); });
      nav.appendChild(b);
    }
    function atualizar() {
      if (!document.body || imprimindo) return;
      try {
        var on = ligado();
        tema(quer()); classe('cen-on', on); voltar();
        if (!on) { fecharBusca(); return; }
        document.body.setAttribute('data-cen', o.vez());
        if (o.desenho) o.desenho();
        coluna(); lado();
        if (buscaAberta()) listar();
      } catch (e) { if (!quebrou) falhou(e); }
    }
    function mudou() { fecharBusca(); if (o.aoMudar) { try { o.aoMudar(ligado()); } catch (e) {} } atualizar(); }
    try { window.matchMedia(MEDIA).addEventListener('change', mudou); } catch (e) {}
    window.addEventListener('beforeprint', function () { if (!document.body.classList.contains('cen-on')) return; imprimindo = true; if (temaMeu) window.gnTema.aplicar('claro'); });
    window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; atualizar(); });
    return { atualizar: atualizar, ligado: ligado, quer: quer, ir: ir };
  }
  window.gnCentral = { ligar: ligar, esc: esc, por: por };
})();
