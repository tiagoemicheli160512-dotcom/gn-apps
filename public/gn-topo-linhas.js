/* ── O alto do Pedido em linhas que abrem: Pedidos e Lojas, no celular (01/01/2027) ──────
   Pedido do Tiago ("Vamos fazer todos", lista de melhorias). No Pedidos, o primeiro produto vinha depois de quase duas telas e meia
   de cartões; no Lojas, depois de sete botões e um aviso fixo. Agora cada cartão é UMA linha com o que interessa (o feriado mais perto,
   o total da venda, quantas lojas finalizaram) e abre no lugar com um toque. A ordem é a de sempre: venda da semana anterior e
   feriados continuam no alto (decisão dele, 31/12/2026). Salvar e Confirmar ficam à vista; os outros botões abrem em "⋯ Mais".
   Não recolhe: urgência, trava, rodada aberta, "Semana passada ficou sem confirmar" e qualquer aviso que não esteja na lista abaixo.
   SÓ DESENHO: roda depois do render de sempre; os cartões e botões são os mesmos. Computador igual.
   Os avisos de "hortifruti sem confirmar" do Pedidos viram uma linha só (pedido dele, 01/01/2027, 20h10).
   gn_topo_linhas = 'antigo' (padrão das suítes) desliga. Teste: tests/e2e/e2e_topo_linhas.js. */
(function () {
  'use strict';
  if (window._topoLinhas) return;
  var aberto = {}, mais = false;
  function ligado() { try { return localStorage.getItem('gn_topo_linhas') !== 'antigo' && window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function txt(e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function acha(e, re) { return (txt(e).match(re) || [])[1] || ''; }

  // Pedidos: [como o cartão começa, nome na linha, o que mostrar à direita]
  var CARTOES = [
    ['📅 Datas Especiais', function (e) { return '📅 ' + txt(e.children[2] && e.children[2].querySelector('div div')).replace(/^\S+\s/, ''); }, function (e) { var n = e.children.length - 3; return txt(e.children[2] && e.children[2].lastElementChild) + (n > 0 ? ' · +' + n : ''); }],
    ['📊 Venda da Semana Anterior', function () { return '📊 Venda da semana anterior'; }, function (e) { return acha(e, /Total: (R\$ ?[\d.,]+)/) || (/Carregando/.test(txt(e)) ? 'carregando' : 'sem venda'); }],
    ['🥩 Obrigar', function () { return '🥩 Obrigar a contagem da carne'; }, function (e) { var n = e.querySelectorAll('div[style*="space-between"]').length; return n ? n + (n === 1 ? ' dia marcado' : ' dias marcados') : ''; }],
    ['🔓 Liberar envio', null, function (e) { var n = e.querySelectorAll('div[style*="space-between"]').length; return n ? n + (n === 1 ? ' dia' : ' dias') : ''; }],
    ['🔒 Pedido', null, null], ['🔓 Pedido', null, null],
    ['📦 Total', null, null],
    ['📦 Pedido da semana', function (e) { return '📦 ' + (acha(e, /📦 (Pedido da semana de \d\d\/\d\d)/) || 'Pedido da semana'); }, function (e) { return acha(e, /(\d+ de \d+ finaliz\S*)/); }],
    ['📋 Refer', function () { return '📋 De onde vem o "Sem.ant" da linha'; }, null],
    ['📋 ', function (e) { return '📋 ' + txt(e.querySelector('b')).replace(/^📋 /, '').replace(' com itens e ainda sem confirmar nesta semana:', ' sem confirmar'); }, null, '.aviso-pend-forn']
  ];

  var st = document.createElement('style'); st.id = 'gn-topo-linhas-css';
  st.textContent = '.tl-b,.tl-mais{display:none}@media (max-width:767px){' + `
  .tl-on .tl-b{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;min-height:48px;padding:8px 14px;margin:0 0 7px;border:1px solid var(--border,var(--b2,rgba(0,0,0,.12)));border-radius:14px;background:var(--card,var(--s1,#fff));color:inherit;font-family:inherit;text-align:left;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.05)}
  .tl-b b{flex:1;min-width:0;font-size:14px;line-height:1.25}.tl-b span{flex:none;max-width:48%;font-size:13px;font-weight:700;opacity:.75;text-align:right}.tl-b i{flex:none;font-style:normal;opacity:.6}
  .tl-on .tl-b[aria-expanded=true]{margin-bottom:0;border-radius:14px 14px 0 0}
  .tl-on .tl-b[aria-expanded=true]+.tl-c{border-radius:0 0 14px 14px!important;border-top:0!important}
  .tl-on .tl-b[aria-expanded=false]+.tl-c{display:none!important}
  .tl-on #tl-horti{width:calc(100% - 24px);margin:10px 12px 0;border-color:#D97706;background:color-mix(in srgb,#F59E0B 18%,var(--card));color:var(--text)}.tl-on #tl-horti span{opacity:1}
  .tl-on #hc-faixas.tl-c{margin:0 12px;border:1px solid #D97706;overflow:hidden}
  .tl-on #hc-faixas.tl-c .hc-faixa{flex-wrap:nowrap!important;margin:0!important;border:0!important;border-radius:0!important}.tl-on #hc-faixas.tl-c .hc-faixa+.hc-faixa{border-top:1px solid #D97706!important}
  .tl-on #hc-faixas.tl-c .hc-faixa>span{min-width:0!important}
  .tl-on .tl-mais{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--border,var(--b2,rgba(0,0,0,.14)));background:var(--card,var(--s1,#fff));color:inherit;font-family:inherit;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.06)}
  .tl-on .tl-ac:not(.tl-ab)>.tl-x{display:none!important}
  .tl-on .tl-ac button{min-height:44px}
  .tl-on .tl-ac button[onclick^="gerarWppPedido"]::after{content:" WhatsApp"}.tl-on .tl-ac button[onclick^="gerarPDFPedido"]::after{content:" PDF"}.tl-on .tl-ac button[onclick^="enviarPDFPedidoWpp"]::after{content:" PDF no Whats"}
  }`;
  document.head.appendChild(st);

  function linha(card, chave, nome, lado) {
    card.classList.add('tl-c'); var b = document.createElement('button'); b.type = 'button'; b.className = 'tl-b';
    function pinta() { var ab = !!aberto[chave]; b.setAttribute('aria-expanded', ab); b.innerHTML = '<b>' + esc(nome) + '</b>' + (lado ? '<span>' + esc(lado) + '</span>' : '') + '<i aria-hidden="true">' + (ab ? '▴' : '▾') + '</i>'; }
    b.addEventListener('click', function () { aberto[chave] = !aberto[chave]; pinta(); });
    pinta(); card.parentNode.insertBefore(b, card);
  }
  // Os botões que não são do dia a dia esperam em "⋯ Mais". fica(b) = os que continuam à vista.
  function acoes(cx, fica) {
    if (!cx || cx.querySelector('.tl-mais')) return; var fora = 0;
    [].forEach.call(cx.children, function (e) { if (!fica(e)) { e.classList.add('tl-x'); fora++; } }); if (!fora) return;
    cx.classList.add('tl-ac'); cx.classList.toggle('tl-ab', mais);
    var m = document.createElement('button'); m.type = 'button'; m.className = 'tl-mais';
    function pinta() { m.textContent = mais ? 'Menos ▴' : '⋯ Mais'; m.setAttribute('aria-expanded', mais); }
    m.addEventListener('click', function () { mais = !mais; cx.classList.toggle('tl-ab', mais); pinta(); }); pinta(); cx.appendChild(m);
  }

  function pedidos() {
    var c = document.getElementById('content'); if (!c || !c.querySelector(':scope > .pedido-bar')) return;
    [].slice.call(c.children).some(function (e) {
      if (e.classList.contains('filtros')) return true;
      if (e.tagName !== 'DIV' || e.id || e.classList.contains('tl-c')) return false;
      var t = txt(e), q = CARTOES.filter(function (x) { return t.indexOf(x[0]) === 0 && (x[3] ? e.matches(x[3]) : !e.className); })[0]; if (!q) return false;
      linha(e, q[0], q[1] ? q[1](e) : txt(e.querySelector('div[style*="font-weight:700"]') || e).slice(0, 60), q[2] ? q[2](e) : ''); return false;
    });
    acoes(c.querySelector('.pedido-acoes'), function (e) { return e.id === 'ped-btn-confirmar' || /^flushPendingItems/.test(e.getAttribute('onclick') || '') || /^verProvisoes/.test(e.getAttribute('onclick') || ''); });
  }
  // Os avisos do hortifruti moram fora do #content e aparecem em todas as abas: uma linha só, que abre. Quais são e o que o
  // botão faz continuam no gn-horti-conferir.js. Fica em âmbar: recolhido, ainda é aviso.
  function horti() {
    var f = document.getElementById('hc-faixas'), b = document.getElementById('tl-horti'); if (!f) return;
    var on = ligado(), l = f.querySelectorAll('.hc-faixa'); document.body.classList.toggle('tl-on', on);
    if (!on || !l.length) { if (b) b.remove(); f.classList.remove('tl-c'); return; }
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'tl-horti'; b.className = 'tl-b'; b.setAttribute('aria-controls', 'hc-faixas'); f.parentNode.insertBefore(b, f); b.addEventListener('click', function () { aberto.horti = !aberto.horti; horti(); }); }
    f.classList.add('tl-c');
    var ab = !!aberto.horti, d = [].map.call(f.querySelectorAll('[data-dia]'), function (x) { return x.getAttribute('data-dia').split('-'); }).sort(), n = l.length, mes = d.every(function (x) { return x[1] === d[0][1]; });
    var t = d.map(function (x, i) { return x[2] + (mes && i < n - 1 ? '' : '/' + x[1]); }), dias = n > 4 ? '' : (n > 1 ? t.slice(0, -1).join(', ') + ' e ' : '') + t[n - 1];
    var sem = [].every.call(l, function (x) { return /sem confirmar/.test(x.textContent); });
    b.setAttribute('aria-expanded', ab);
    b.innerHTML = '<b>🥬 Hortifruti' + (sem ? ' sem confirmar' : ': ' + n + (n === 1 ? ' aviso' : ' avisos')) + '</b><span>' + esc(dias || n + ' dias') + '</span><i aria-hidden="true">' + (ab ? '▴' : '▾') + '</i>';
  }
  function lojas() {
    var c = document.getElementById('content') || document.body, s = [].filter.call(c.querySelectorAll('.sec-label'), function (e) { return /Pedido de Reposição/.test(e.textContent); })[0]; if (!s) return;
    var cab = s.parentNode.parentNode;
    acoes(cab.lastElementChild, function (e) { return e.classList.contains('count-badge') || e.tagName !== 'BUTTON' || /'urgencia'/.test(e.getAttribute('onclick') || ''); });
    // Filtro ligado num botão escondido deixaria a lista curta sem dizer por quê.
    if (window._pedidoFiltro === 'vazios' || window._pedidoFiltro === 'preenchidos') [].forEach.call(cab.lastElementChild.querySelectorAll('.tl-x'), function (b) { if ((b.getAttribute('onclick') || '').indexOf("'" + window._pedidoFiltro + "'") > 0) b.classList.remove('tl-x'); });
    var av = cab.nextElementSibling; if (av && !av.classList.contains('tl-c') && /^ℹ️ Contagem já usada/.test(txt(av))) linha(av, 'aviso', 'ℹ️ Contagem já usada e precisa corrigir?', '');
  }
  function aplicar(f) { var on = ligado(); document.body.classList.toggle('tl-on', on); if (on) try { f(); } catch (e) { window.gnLogError && window.gnLogError('topo:linhas', e); } }
  function ligar(nome, f) { var o = window[nome]; if (typeof o !== 'function') return; window[nome] = function () { var r = o.apply(this, arguments); aplicar(f); return r; }; for (var k in o) window[nome][k] = o[k]; }
  window._topoLinhas = { ligado: ligado };
  // No Pedidos este arquivo vem depois do app; no Lojas, antes.
  if (typeof window.renderPedido === 'function') {
    ligar('renderPedido', pedidos);
    var fx = document.getElementById('hc-faixas'), hz = function () { try { horti(); } catch (e) { fx.classList.remove('tl-c'); window.gnLogError && window.gnLogError('topo:horti', e); } };
    if (fx) { new MutationObserver(hz).observe(fx, { childList: true }); try { window.matchMedia('(max-width: 767px)').addEventListener('change', hz); } catch (e) {} hz(); }
  }
  else document.addEventListener('DOMContentLoaded', function () { ligar('render', lojas); });
})();
