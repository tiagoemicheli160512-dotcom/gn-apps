/* ── 📒 Fichas oficiais no Pedidos e no Lojas, só para ler (02/01/2027) ─────────────────────
   Pente fino aprovado pelo dono ("funcional e direto. Sem repetição"). Os dois apps editavam uma
   cópia antiga das fichas (fichasCustom) que nenhuma conta usa mais: quem corrigisse ali achava
   que tinha mudado o custo e nada mudava. Agora a aba mostra a MESMA ficha do Painel › DRE ›
   📒 Fichas (gn_fichas_tecnicas, tela de gn-fichas.js), e é no Painel que se corrige.
   Nada foi apagado do banco: fichasCustom/fichasRemoved continuam onde estavam.
   Custo e CMV só para mestre, compras e financeiro; os outros veem ingrediente e quantidade.
   gn_fichas_oficial='antigo' volta a tela de antes. */
(function () {
  'use strict';
  var no = null, feito = 0, baixando = null, VALE = 10 * 60 * 1000;

  function ligado() { try { return localStorage.getItem('gn_fichas_oficial') !== 'antigo'; } catch (e) { return true; } }
  function cargo() { try { return String((JSON.parse(localStorage.getItem('gn_session_v1') || '{}') || {}).cargo || '').toLowerCase(); } catch (e) { return ''; } }
  function verCusto(c) { return ['mestre', 'compras', 'financeiro'].indexOf(String(c || cargo()).toLowerCase()) >= 0; }

  // gn-fichas.js só desce quando alguém abre a aba (a abertura do app não fica mais pesada).
  function tela() {
    if (window.gnFichas) return Promise.resolve(window.gnFichas);
    return baixando || (baixando = new Promise(function (ok, erro) {
      var s = document.createElement('script'); s.src = 'gn-fichas.js';
      s.onload = function () { ok(window.gnFichas); };
      s.onerror = function () { baixando = null; s.remove(); erro(new Error('sem rede')); };
      document.head.appendChild(s);
    }));
  }

  var CSS = '<style id="gn-fichas-ver-css">' +
    '.fx-oficial{max-width:1400px;margin:0 auto}.fx-oficial button{cursor:pointer}' +
    // O Pedidos tem outros nomes de cor; aqui a ficha segue o tema dele, claro, escuro e metal.
    '.fx-oficial[data-app="pedidos"]{--t1:var(--text);--t2:var(--text);--t3:var(--muted);--s2:var(--card);--b1:var(--border)}' +
    '@media(min-width:1000px){.fx-oficial .fx-corpo:not(.fichas-det){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:26px}' +
      '.fx-oficial .fx-corpo:not(.fichas-det)>:not(.fichas-item){grid-column:1/-1}.fx-oficial .fx-corpo.fichas-det{max-width:900px}' +
      '.fx-oficial .fx-top input{max-width:520px}.fx-oficial .fx-t td{font-size:13.5px}.fx-oficial .fx-t th{font-size:11.5px}.fx-oficial .fe-sub{font-size:13.5px}}</style>';

  function erro(el) {
    el.innerHTML = '<div class="fx-of-erro" style="padding:18px 14px;font-size:13px;line-height:1.5;color:var(--t2,#334155)">Não deu para abrir as fichas agora. <button type="button" style="min-height:44px;border:1px solid var(--b1,rgba(0,0,0,.2));background:none;border-radius:9px;padding:6px 14px;font-size:13px;font-weight:700;color:inherit">Tentar de novo</button></div>';
    el.querySelector('button').onclick = function () { feito = 0; desenhar(); };
  }
  function desenhar() {
    var alvo = no.lastChild, custo = verCusto(no._cargo);
    feito = Date.now();
    if (!window.gnFichas) alvo.innerHTML = '<div style="padding:16px;text-align:center;font-size:12px;color:var(--t3,#64748b)">Carregando as fichas…</div>';
    return tela().then(function (f) { return f.render(alvo, { semCusto: !custo, onde: 'Painel › DRE › 📒 Fichas' }); })
      .then(function (d) { if (!d || d.erro) { feito = 0; erro(alvo); } }, function () { feito = 0; erro(alvo); });
  }

  // O mesmo nó volta a cada render do app: a ficha aberta e a busca não se perdem quando o app
  // redesenha por baixo. Depois de 10 minutos (ou se falhou, ou trocou a pessoa) lê de novo.
  function mostrar(el, op) {
    op = op || {};
    var c = op.cargo || cargo();
    if (!no || no._cargo !== c) {
      no = document.createElement('div'); no.className = 'fx-oficial'; no.dataset.app = op.app || ''; no._cargo = c;
      no.innerHTML = CSS + '<div class="fx-of-lista"></div>'; feito = 0;
    }
    el.innerHTML = ''; el.appendChild(no);
    if (!feito || (Date.now() - feito > VALE && !no.querySelector('.fichas-det'))) desenhar();
  }

  window.gnFichasVer = { ligado: ligado, verCusto: verCusto, mostrar: mostrar };
})();
