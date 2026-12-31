/* ── A INFORMAÇÃO ABRE POR CIMA, com voltar: a peça comum ────────────────────────────────
   Pedido do Tiago (25/12/2026): os botões que abrem informação "igual fizemos no da home das
   lojas em números que abre a informação e tem a opção de voltar (…) em todos do app". Aqui mora
   a folha em si; cada app diz no arquivo dele o que abre nela (ex.: gn-manutencao-folha.js).
   O Painel, a Home e o RH vieram antes e têm a própria (gn-painel-folha, gn-home-folha, gn-rh-folha).

   A folha sobe do pé, título em cima, ‹ › passam para o vizinho e ✕, toque fora, Esc e o voltar do
   celular fecham. O cartão é o próprio, vivo: o estado é o do app, quem desenha é o render do app,
   e a folha pega o cartão depois de cada desenho. No lugar dele fica um retrato fechado, só para a
   página não pular atrás.

   No HTML do app: o cartão leva data-rf (tipo) e data-k (chave, única no tipo); o título, .rf-cab
   ou <summary>; a parte que abre, .rf-det.

   gnFolha.ligar({ id, chave, raiz, vista, desenhos, toques, tipos, z, css, rolagem, classe })
     chave    localStorage[chave] = 'antigo' desliga (padrão das suítes, tests/_env.js)
     raiz     seletor de onde ficam os cartões          vista()  a tela atual; mudou, a folha fecha
     desenhos nomes das funções globais que redesenham  toques   [[função, tipo ou função(chave) → tipo, chave fixa?]]
     rolagem  seletor de quem rola, quando não é a página   classe  classe extra da parte de dentro (estilo do app)
     tipos    { t: { por(k, abrir, cartão), refaz(), tit(cartão, k) → [título, linha de baixo], vale?(k, cartão) } }
              sem por = <details>: abre e fecha o próprio elemento. sem refaz = a parte que abre já
              está no HTML, escondida: não precisa redesenhar para abrir.
   Desenho que busca no banco antes (async) mantém o cartão na folha até a tela nova chegar.
     lado()   opcional, para o computador: verdadeiro = a folha fica PRESA à direita (largura var(--lado)), sem
              cobrir a lista: tocar noutro cartão troca de cartão; não mexe na rolagem nem no voltar.
     pode()   opcional, com lado(): falso = não deixa trocar de cartão agora (tem algo digitado ao lado)
   Sem lado(), vale só no celular (< 768 px): no computador abre no lugar, como antes. */
(function () {
  'use strict';
  if (window.gnFolha) return;
  function el(id) { return document.getElementById(id); }
  function txt(e) { return e ? e.textContent.replace(/[▲▼▾▸▶]/g, '').replace(/\s+/g, ' ').trim() : ''; }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function falhou(e) { if (window.gnLogError) window.gnLogError('folha', e); }
  function embrulhar(nome, f) { var o = window[nome]; if (typeof o === 'function') { var n = f(o); for (var k in o) n[k] = o[k]; window[nome] = n; } }

  // ── O voltar do celular. Cada janela aberta por cima é uma entrada no histórico, com o número
  // dela. Ao voltar, fecha o que estiver acima do número em que se caiu. Quando quem voltou foi o
  // próprio app (✕, Salvar), nada mais se fecha: o history.back() demora, e uma janela aberta nesse
  // intervalo perdia a entrada dela e o voltar seguinte saía do app.
  var camadas = [], voltando = 0, tVolta = null;
  function camadaAbrir(nome, fechar) {
    if (camadas.some(function (c) { return c.nome === nome; })) return;
    camadas.push({ nome: nome, fechar: fechar });
    try { history.pushState({ gnFolha: camadas.length }, ''); } catch (e) {}
  }
  function camadaFechar(nome) {
    var i = camadas.map(function (c) { return c.nome; }).indexOf(nome); if (i < 0) return;
    camadas.splice(i, 1);
    voltando++; clearTimeout(tVolta); tVolta = setTimeout(function () { voltando = 0; }, 800);
    try { history.back(); } catch (e) {}
  }
  window.addEventListener('popstate', function (e) {
    var n = (e.state && e.state.gnFolha) || 0;
    if (voltando) { voltando--; for (; n < camadas.length; n++) history.pushState({ gnFolha: n + 1 }, ''); return; }
    while (camadas.length > n) { var c = camadas.pop(); try { c.fechar(); } catch (x) { falhou(x); } }
  });
  try { if (history.state && history.state.gnFolha) history.replaceState(null, ''); } catch (e) {}

  // Medidas iguais às do #home-num; as cores saem dos tokens do app.
  function estilo(o) {
    var f = '#' + o.id, c = o.cores || {}, card = c.card || 'var(--card)', borda = c.borda || 'var(--card2)', letra = c.txt || 'var(--txt)';
    var st = document.createElement('style'); st.id = o.id + '-css';
    st.textContent = `
  ${f}{position:fixed;inset:0;z-index:${o.z || 150};background:rgba(0,0,0,.5);display:none;align-items:flex-end;justify-content:center}
  ${f}.on{display:flex}
  ${f} .fl{background:${c.bg || 'var(--bg)'};width:100%;max-width:560px;box-sizing:border-box;border-radius:22px 22px 0 0;max-height:88vh;max-height:88dvh;display:flex;flex-direction:column;overflow:hidden}
  ${f} .pega{flex:none;width:44px;height:5px;border-radius:3px;background:${borda};margin:12px auto 0}
  ${f} .cab{flex:none;display:flex;align-items:center;gap:7px;padding:10px 16px 12px}
  ${f} .cab .tit{flex:1;min-width:0;text-align:center}
  ${f} .cab b{display:block;font-size:17px;line-height:1.2;color:${letra};overflow-wrap:anywhere}
  ${f} .cab small{display:block;font-size:12px;color:${c.mut || 'var(--mut)'};margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  ${f} .cab button{flex:none;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid ${borda};background:${card};color:${letra};font-size:19px;line-height:1;font-family:inherit;cursor:pointer;box-shadow:0 2px 0 ${borda}}
  ${f} .cab button:disabled{opacity:.3;cursor:default}
  ${f}.so .cab [data-rhf="-1"]{visibility:hidden}
  ${f}.so .cab [data-rhf="1"]{display:none}
  ${f} .gav{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 14px calc(18px + env(safe-area-inset-bottom,0px))}
  ${f} .gav > [data-rf]{margin:0!important}
  ${f} .gav > [data-rf] > summary,${f} .gav > [data-rf] > .rf-cab{display:none!important}
  ${f} .gav > [data-rf] > .rf-det{border-top:0!important;display:block}
  ${f}.lado{inset:0 0 0 auto;width:var(--lado,340px);background:none;z-index:45}
  ${f}.lado .fl{max-width:none;max-height:none;height:100%;border-radius:0;border-left:1px solid ${borda}}
  ${f}.lado .pega,${f}.lado .cab [data-rhf="-1"],${f}.lado .cab [data-rhf="1"]{display:none}
  ${f}.lado .cab{padding:18px 16px 12px}
  ${f}.lado .cab .tit{text-align:left}
  ${f}.lado .cab b{font-size:20px;letter-spacing:-.3px}
  ${f}.lado .cab small{font-size:13.5px}
  @media print{${f}{display:none!important}}
  .rf-lugar{pointer-events:none}
  html.gn-folha-aberta{overflow:hidden}
  ${o.css || ''}`;
    (document.head || document.documentElement).appendChild(st);
  }

  function ligar(o) {
    if (el(o.id + '-css')) return;
    estilo(o);
    var aberta = null;                       // { t: tipo, k: chave, vista }
    var lugar = null;                        // retrato fechado no lugar do cartão
    var yPag = 0, preso = false;             // preso: aberta ao lado, no computador
    var TIPOS = o.tipos, nome = o.id;

    function vista() { try { return o.vista(); } catch (e) { return ''; } }
    function ligado() { var v = null; try { v = localStorage.getItem(o.chave); } catch (e) {} return v !== 'antigo' && (celular() || lado()); }
    function lado() { try { return !!(o.lado && !celular() && o.lado()); } catch (e) { return false; } }
    function gaveta() { var f = el(o.id); return f ? f.querySelector('.gav') : null; }
    function naLista(t) { return [].slice.call(document.querySelectorAll(o.raiz + ' [data-rf="' + t + '"]')); }
    function cartaoDaLista(k) { return naLista(aberta.t).filter(function (x) { return x.getAttribute('data-k') === k && !x.classList.contains('rf-lugar'); })[0] || null; }
    // As chaves na ordem da tela: o retrato conta no lugar do cartão que está na folha.
    function chaves() { return aberta ? naLista(aberta.t).map(function (c) { return c.getAttribute('data-k'); }) : []; }
    function vizinha(d) { var ks = chaves(), i = ks.indexOf(aberta.k); return i < 0 ? null : (ks[i + d] || null); }
    function por(T, k, v) {
      var g = gaveta(), c = g && g.firstElementChild; if (!c && aberta) c = cartaoDaLista(k);
      if (T.por) T.por(k, v, c); else if (c) c.open = v;
    }

    function criar() {
      var f = el(o.id); if (f) return f;
      f = document.createElement('div'); f.id = o.id;
      f.innerHTML = '<div class="fl" role="dialog" aria-modal="true" aria-label="Detalhe"><div class="pega"></div>' +
        '<div class="cab"><button type="button" data-rhf="-1" aria-label="Anterior">‹</button><button type="button" data-rhf="1" aria-label="Próximo">›</button>' +
        '<div class="tit"></div><button type="button" data-rhf="x" aria-label="Fechar">✕</button></div><div class="gav' + (o.classe ? ' ' + o.classe : '') + '"></div></div>';
      f.addEventListener('click', function (e) {
        if (e.target === f) return fechar();
        var b = e.target.closest('[data-rhf]'); if (!b) return;
        if (b.getAttribute('data-rhf') === 'x') fechar(); else mover(Number(b.getAttribute('data-rhf')));
      });
      document.body.appendChild(f);
      return f;
    }
    // Leva para a folha o cartão que o desenho acabou de fazer.
    function encaixar() {
      var c = cartaoDaLista(aberta.k); if (!c || !c.querySelector('.rf-det')) return false;
      lugar = c.cloneNode(true); lugar.classList.add('rf-lugar'); lugar.setAttribute('aria-hidden', 'true'); lugar.inert = true;
      if (lugar.open) lugar.open = false; lugar.classList.remove('aberto');
      [].forEach.call(lugar.querySelectorAll('.rf-det'), function (d) { d.remove(); });
      [lugar].concat([].slice.call(lugar.querySelectorAll('[id]'))).forEach(function (x) { x.removeAttribute('id'); });
      c.parentNode.insertBefore(lugar, c);
      var g = gaveta(); g.innerHTML = ''; g.appendChild(c);
      var t = TIPOS[aberta.t].tit(c, aberta.k), f = el(o.id), tit = f.querySelector('.tit');
      tit.innerHTML = '<b></b><small></small>'; tit.firstChild.textContent = t[0]; tit.lastChild.textContent = t[1] || '';
      f.classList.toggle('so', chaves().length < 2);
      f.querySelector('[data-rhf="-1"]').disabled = !vizinha(-1); f.querySelector('[data-rhf="1"]').disabled = !vizinha(1);
      return true;
    }
    // Tira o cartão da folha, fechado, e devolve ao lugar dele (se a tela não foi refeita).
    function devolver() {
      var g = gaveta(), c = g.firstElementChild, T = TIPOS[aberta.t];
      por(T, aberta.k, false);
      if (c && lugar && lugar.isConnected) {
        if (T.refaz) [].forEach.call(c.querySelectorAll(':scope > .rf-det'), function (d) { d.remove(); });
        lugar.parentNode.replaceChild(c, lugar);
      }
      g.innerHTML = ''; lugar = null;
    }
    function mostrar(k) {
      var T = TIPOS[aberta.t]; aberta.k = k;
      por(T, k, true);
      if (T.refaz) T.refaz(); else encaixar();
      return !!gaveta().firstElementChild;
    }
    function rolo() { return o.rolagem ? document.querySelector(o.rolagem) : null; }
    function altura() { var r = rolo(); return r ? r.scrollTop : window.scrollY; }
    function pagina() { if (preso) return; var r = rolo(); if (r) r.scrollTop = yPag; else window.scrollTo(0, yPag); }
    function abrir(t, k) {
      if (!TIPOS[t]) return false;
      if (aberta) return preso && trocar(t, k);
      if (o.pode && lado() && !o.pode()) return true;
      // No iPhone o toque não tira o foco: o campo da lista grava antes de a folha abrir.
      var a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.closest(o.raiz)) a.blur();
      var na = naLista(t).filter(function (x) { return x.getAttribute('data-k') === k; })[0];
      if (!na || (TIPOS[t].vale && !TIPOS[t].vale(k, na))) return false;
      var cx = criar(); yPag = altura(); preso = lado();
      cx.classList.toggle('lado', preso); cx.firstChild.setAttribute('role', preso ? 'region' : 'dialog'); if (preso) cx.firstChild.removeAttribute('aria-modal'); else cx.firstChild.setAttribute('aria-modal', 'true');
      aberta = { t: t, k: k, vista: vista() };
      if (!mostrar(k)) { por(TIPOS[t], k, false); aberta = null; return false; }
      el(o.id).classList.add('on'); gaveta().scrollTop = 0; pagina();
      if (preso) return true;
      document.documentElement.classList.add('gn-folha-aberta');
      camadaAbrir(nome, fechou);
      return true;
    }
    // Ao lado, tocar noutro cartão troca o que está na folha. O campo em uso grava antes.
    function trocar(t, k) {
      if (t === aberta.t && k === aberta.k) return true;
      if (o.pode && !o.pode()) return true;
      soltarFoco();
      var na = aberta && naLista(t).filter(function (x) { return x.getAttribute('data-k') === k; })[0];
      if (!na || (TIPOS[t].vale && !TIPOS[t].vale(k, na))) return false;
      devolver(); aberta.t = t;
      if (!mostrar(k)) { fechar(); return false; }
      gaveta().scrollTop = 0;
      return true;
    }
    function mover(d) {
      var k = vizinha(d); if (!k) return;
      soltarFoco(); devolver(); mostrar(k);
      gaveta().scrollTop = 0; pagina();
    }
    // Campo que grava ao sair dele: sai antes de o campo ir embora.
    function soltarFoco() { var a = document.activeElement, g = gaveta(); if (a && g && g.contains(a)) a.blur(); }
    function fechar() { if (!aberta) return; fechou(); camadaFechar(nome); }
    function fechou() {
      if (!aberta) return;
      soltarFoco(); if (!aberta) return;
      var T = TIPOS[aberta.t], mesma = vista() === aberta.vista;
      devolver(); aberta = null;
      el(o.id).classList.remove('on'); document.documentElement.classList.remove('gn-folha-aberta');
      if (T.refaz && mesma) T.refaz();
      if (mesma) pagina();
    }

    // Cada desenho da tela com a folha aberta: pega de novo o cartão, sem perder a rolagem. Se ele
    // não existe mais (mudou a tela, a loja ou o filtro), a folha fecha.
    var noAr = 0;   // desenhos que ainda estão buscando
    function conferir() {
      try {
        if (!aberta) return;
        var mesma = vista() === aberta.vista, c = mesma && cartaoDaLista(aberta.k), y = gaveta().scrollTop;
        if (c && !TIPOS[aberta.t].por) c.open = true;
        if (c && encaixar()) { if (el(o.id).classList.contains('on')) { gaveta().scrollTop = y; pagina(); } }
        else if (mesma && noAr) return;
        else if (el(o.id).classList.contains('on') && !(mesma && lugar && lugar.isConnected)) { if (!lugar || !lugar.isConnected) gaveta().innerHTML = ''; fechar(); }   // o lugar ainda existe: o cartão volta (no Caixa ele é fixo da tela)
      } catch (e) { falhou(e); }
    }
    o.desenhos.forEach(function (n) {
      embrulhar(n, function (orig) {
        return function () {
          var r = orig.apply(this, arguments);
          if (r && typeof r.then === 'function') { noAr++; var fim = function () { noAr--; conferir(); }; r.then(fim, fim); }
          else conferir();
          return r;
        };
      });
    });
    // O toque de sempre, agora por cima.
    (o.toques || []).forEach(function (p) {
      embrulhar(p[0], function (orig) {
        return function (a) {
          try { if (ligado() && (!aberta || preso) && abrir(typeof p[1] === 'function' ? p[1](String(a)) : p[1], p[2] || String(a))) return; } catch (e) { falhou(e); }
          return orig.apply(this, arguments);
        };
      });
    });
    document.addEventListener('click', function (e) {
      var s = e.target.closest && e.target.closest(o.raiz + ' details[data-rf] > summary'); if (!s) return;
      try { var c = s.parentNode; if (ligado() && !aberta && abrir(c.getAttribute('data-rf'), c.getAttribute('data-k'))) e.preventDefault(); } catch (x) { falhou(x); }
    });
    // O app não redesenha a tela com alguém digitando nela: vale também para o campo que está na folha.
    embrulhar('gnAdiarSeDigitando', function (orig) {
      return function (onde, refazer) {
        return orig.apply(this, arguments) || !!(aberta && onde && onde.matches && onde.matches(o.raiz) && orig(gaveta(), refazer));
      };
    });
    document.addEventListener('keydown', function (e) { var t = camadas[camadas.length - 1]; if (e.key === 'Escape' && aberta && t && t.nome === nome) fechar(); });
    // Virou para a tela larga com a folha aberta: fecha.
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', function (m) { if (!m.matches) fechar(); }); } catch (e) {}
    return { aberta: function () { return aberta && aberta.t + ':' + aberta.k; }, abrir: abrir, fechar: fechar, ligado: ligado, lado: lado };
  }
  // Janela do app que já abria por cima: o voltar do celular fecha a janela, não o app. aberto() olha a tela.
  function janela(nome, elemento, aberto, fechar, ligado) {
    if (!elemento || elemento.__gnJanela) return; elemento.__gnJanela = true;
    var ver = function () { if (aberto()) { if (ligado()) camadaAbrir(nome, fechar); } else camadaFechar(nome); };
    ver();
    new MutationObserver(ver).observe(elemento, { attributes: true, attributeFilter: ['class', 'style'] });
  }
  // Janela que o app cria e tira do <body> a cada vez: mesmo cuidado, pelo id dela.
  // Se quem está na janela desistiu de sair (fechar perguntou), ela continua valendo um voltar.
  function avulsa(id, fechar, ligado) {
    var sair = function () { fechar(); if (el(id)) setTimeout(ver, 0); };
    var ver = function () { if (!el(id)) camadaFechar(id); else if (ligado()) camadaAbrir(id, sair); };
    new MutationObserver(ver)
      .observe(document.body, { childList: true });
  }
  window.gnFolha = { ligar: ligar, janela: janela, avulsa: avulsa, txt: txt };
})();
