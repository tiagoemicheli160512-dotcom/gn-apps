/* Letras maiores no celular — todos os apps (Página Inicial, Painel, Check-list e Lojas em 25/12/2026; os outros em 26/12).
   Prévia antes/depois aprovada pelo Tiago. No celular (< 768 px) as letras miúdas sobem cerca de 2 pontos,
   mantendo a ordem de tamanhos (TABELA). De 13 px pra cima, cores, botões e contas ficam iguais; computador e
   impressão não mudam. Só CSS: nenhuma tela é redesenhada.
   Como: tamanho escrito no próprio elemento (style="font-size:10px") é trocado por seletor de atributo; o que
   vem de <style> ganha, logo depois da própria regra, a mesma regra com o tamanho novo (a ordem entre as regras
   não muda). <style> que um módulo põe depois entra pelo observador.
   Relatórios e PDFs são montados em página própria e não passam por aqui.
   gn_letras = 'antigo' no aparelho desliga. */
(function () {
  try { if (localStorage.getItem('gn_letras') === 'antigo') return; } catch (e) {}
  var TELA = 'screen and (max-width:767px)';
  var TABELA = { 6: 9, 7: 10, 7.5: 10, 8: 10.5, 8.5: 11, 9: 11.5, 9.5: 11.5, 10: 12, 10.5: 12, 11: 12.5, 11.5: 12.5, 12: 13, 12.5: 13 };
  // Fica como está: gráfico (escala própria), o cartão especial (arte de tela cheia) e o que for ou estiver dentro de
  // class="let-fixa", pra tabela ou linha apertada em que a letra maior faria um texto cobrir ou cortar o outro.
  var FORA = ':not(svg *):not(#gn-cartao *):not(.let-fixa):not(.let-fixa *):not(.let-cab):not(.let-cab *)';
  // class="let-cab" = cabeçalho do app (e fileira de números que não cabe maior): nome da pessoa, botões e data já disputam a mesma linha. Vale também para o que vem de <style>.
  var CAB = ':where(:not(.let-cab):not(.let-cab *))';
  function semCab(sel) { return /[(]/.test(sel) ? sel : sel.split(',').map(function (p) { return /::/.test(p) ? p : p.trim() + CAB; }).join(','); }

  // Nome cortado com "…" (11 px ou mais) também fica: crescer só cortaria antes.
  var css = '@media ' + TELA + '{' + Object.keys(TABELA).map(function (t) {
    // :where = força zero: ganha do tamanho escrito no elemento, mas nunca de um !important que a página já tinha
    // (os ícones do topo do Check-list encolhiam de 16 pra 12,5).
    return ':where(' + ['font-size:', 'font-size: '].map(function (p) { return '[style*="' + p + t + 'px"]' + (t >= 11 ? ':not([style*="text-overflow"])' : '') + FORA; }).join(',') +
      '){font-size:' + TABELA[t] + 'px!important}';
  }).join('') +
    // Onde a letra maior apertava:
    '.vg-per .vg-per-t{flex:none}.vg-per .vg-per-t button{padding-left:10px;padding-right:10px}' +
    '#hb-anel div small{font-size:10px!important}' +
    // Quadradinhos de "Como a loja está" e linha cinza de "Precisa de você hoje": quebram em vez de cortar.
    '.home-tile>.ht-det{white-space:normal!important}' +
    '.home-acao-sub{white-space:normal!important;display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:2}' +
    // Ranking dos trios: couvert e cachê passam pra linha de baixo em vez de sumir no corte.
    '.trios-rank-linha>span:first-child{white-space:normal!important}' +
    // Nome da loja no cartão do Faturamento: 12 cortaria "Nova Iguaçu". Idem os gráficos por loja do Estoque.
    '.store-card .sc-nome{font-size:10.5px}.store-card .rank-badge{font-size:9px}' +
    '.est-g .pn-nome{font-size:11px}' +
    // Check-list: nomes das três partes do dia, resumo dos grupos e chave da Rotina ("Fechamento" quebrava).
    '#checklist-summary#checklist-summary > div > div:first-child > span:first-child{font-size:11px!important}' +
    '#sync-label#sync-label#sync-label{font-size:11px!important}.dados-hoje-item .field-label{font-size:9.5px}.dados-grupo-res{font-size:11px}' +
    // Grade antiga de abas (só aparece com o menu de baixo desligado): mais alta, não reabria ao voltar ao topo.
    '.tabs-wrap .tab-btn{font-size:10px}.tabs-wrap .tabs-section-label{font-size:11px}' +
    'body #clm-seg button{font-size:12.5px}body #clm-seg button small{font-size:10.5px}' +
    // Lojas: a semana no topo ("21/12/2026 → 27/12/2026") mora numa caixinha estreita.
    '#weekBox .week-range{font-size:11px}' +
    // Nome de produto, prato ou pessoa: quebra em duas linhas em vez de cortar.
    '.let-quebra,.prod-row .prod-nome,.user-info .user-name{white-space:normal!important}' +
    // Caixa: a grade da Conferência por Bandeira tem colunas de largura fixa.
    'body .cb-linha .cb-app,body .cb-linha .cb-dif,body .cb-linha.soma .cb-in-cab{font-size:10.5px}body .cb-linha .cb-nm{font-size:11px;white-space:normal}' +
    // Caixa, lista do dia: Reimprimir, Relatório e Reabrir dividem uma linha (com 13, o Reabrir caía para a de baixo).
    'body .hist-bt{font-size:12px}' +
    // Gorjetas: três valores lado a lado em cada dia.
    'body .caixa-row .vl{font-size:9.5px}body .caixa-row .vv{font-size:12px}' +
    // Mestra: a primeira coluna do Resumo Mensal (90 px).
    'body .rtbl td:first-child{font-size:11px;white-space:normal}body .rtbl td:first-child[style*="padding-left"]{font-size:10px!important;white-space:nowrap}' +
    // Inventário: cinco abas embaixo, sem espaço para "Patrimônio" maior.
    'body .bot-nav .bot-tab{font-size:10px}' +
    // Contagem na bolinha do ícone: a bolinha tem 16 px de altura.
    '.mod-row .mod-badge::after{font-size:9.5px}' +
    // Nome do app embaixo do ícone: maior que isso, "Manutenção" quebra no meio em tela de até 400 px.
    '}@media screen and (max-width:400px){.mod-row .mod-name{font-size:10.5px}' +
    // Tela de 320 px: cada linha do progresso do dia quebrava em duas.
    // Usuários (nome ao lado dos botões), as cinco abas do Inventário e os três totais da Manutenção.
    '}@media screen and (max-width:340px){.card.dados-prog [style*="font-size"]{font-size:10.5px!important}' +
    'body .user-info .user-name{font-size:13px;overflow-wrap:anywhere}body .user-info .user-cargo,body .user-info [style*="font-size"]{font-size:11px!important;overflow-wrap:anywhere}' +
    'body .hist-bt{font-size:11px}body .bot-nav .bot-tab{font-size:9px}body .relat-summary-lab{font-size:9px}body .relat-summary-val{font-size:20px}' +
    '}';

  function regras(dono) {
    var rs; try { rs = dono.cssRules; } catch (e) { return; }
    for (var i = rs.length - 1; i >= 0; i--) {
      var r = rs[i];
      if (r.selectorText) {
        var f = r.style.fontSize, n = /^[\d.]+px$/.test(f) ? TABELA[parseFloat(f)] : 0;
        if (!n || /(^|[\s,])(svg|text|tspan)\b|#gn-cartao/.test(r.selectorText)) continue;
        try { dono.insertRule('@media ' + TELA + '{' + semCab(r.selectorText) + '{font-size:' + n + 'px' + (r.style.getPropertyPriority('font-size') ? '!important' : '') + '}}', i + 1); } catch (e) {}
      } else if (r.cssRules && !/print/.test((r.media && r.media.mediaText) || '') && !/keyframes/i.test(r.cssText.slice(0, 20))) regras(r);
    }
  }
  function folha(s) {
    if (!s.sheet || s._gnLetras === s.sheet) return;
    s._gnLetras = s.sheet; regras(s.sheet);
  }
  function todas() { document.querySelectorAll('style:not(#gn-letras-css)').forEach(folha); }

  var st = document.createElement('style'); st.id = 'gn-letras-css'; st.textContent = css;
  document.head.appendChild(st);
  todas();
  document.addEventListener('DOMContentLoaded', todas);
  var ob = new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) {
      var n = ms[i].addedNodes[j];
      if (n.nodeName === 'STYLE') { if (n !== st) folha(n); }
      else if (n.nodeType === 1 && n.querySelectorAll) n.querySelectorAll('style').forEach(folha);
    }
  });
  ob.observe(document.head, { childList: true });
  (function corpo() { if (document.body) ob.observe(document.body, { childList: true }); else setTimeout(corpo, 30); })();
  window.gnLetras = { TABELA: TABELA, todas: todas };
})();
