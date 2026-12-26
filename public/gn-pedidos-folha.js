/* ── Pedidos: a informação abre por cima, com voltar ─────────────────────────────────────
   Pedido do Tiago (26/12/2026), depois da Home, do Painel, do RH e da Manutenção. A folha é a
   comum (gn-folha.js); aqui só o que abre nela, no celular:
     • Provisões: o fornecedor ou a loja (os fornecedores da loja abrem dentro da folha, no lugar);
     • Entrega: a loja, em "a confirmar", "divergência" e "confirmados";
     • Barris: a loja;  • cada parte do Guia.
   A janela de validar, a de contatos e todas as outras, e a folha "Mais", fecham com o voltar.
   Ficam no lugar os grupos das abas de pedido (Geral, Edu, Oseas…): lá se digita quantidade.
   Com um grupo só na tela, ele já vem aberto e segue no lugar.
   Desliga: gn_pd_folha = 'antigo' (padrão das suítes). Teste: tests/e2e/e2e_pedidos_folha.js. */
(function () {
  'use strict';
  if (!window.gnFolha) return;
  // O grupo já aberto na lista (é o único da tela) continua abrindo e fechando no lugar.
  function fechado(k, c) { return !c.classList.contains('aberto'); }
  function grupo(estado, um, muitos) {
    return {
      vale: fechado,
      por: function (k, v, c) { if (v) S[estado].add(k); else S[estado].delete(k); if (c) c.classList.toggle('aberto', v); },
      tit: function (c) {
        var n = c.querySelectorAll('.rf-det .prov-item').length, valor = gnFolha.txt(c.querySelector('.rf-cab .num'));
        return [gnFolha.txt(c.querySelector('.grupo-nome')).replace(/^🏪\s*/, ''), n + ' ' + (n === 1 ? um : muitos) + (valor ? ' · ' + valor : '')];
      }
    };
  }
  function iniciar() {
    if (window.gnPedidosFolha) return;
    var F = window.gnPedidosFolha = gnFolha.ligar({
      id: 'pd-folha', chave: 'gn_pd_folha', raiz: '#content', z: 150,
      cores: { txt: 'var(--text)', mut: 'var(--muted)', borda: 'var(--border)' },
      vista: function () { return S.tab; },
      desenhos: ['renderProvisoes', 'renderEntrega', 'renderBarris', 'renderGuia', 'renderContent'],
      toques: [['toggleEpGrupoProvisao', 'prov'], ['toggleBarrisGrupo', 'barril']],
      tipos: {
        prov: grupo('provGruposAbertos', 'item', 'itens'),
        barril: grupo('barrisGruposAbertos', 'barril', 'barris'),
        guia: { tit: function (c) { return [gnFolha.txt(c.querySelector('summary')).replace(/^\d+\s*/, ''), 'Guia do app']; } }
      },
      css: '#pd-folha .gav > .grupo-bloco,#pd-folha .gav > .guia-acc{background:none;border:0!important;border-radius:0;overflow:visible}' +
        '#pd-folha .gav > [data-rf] > .rf-det{background:none;padding:0!important}'
    });
    // "Ir para o fornecedor / a loja": abria o grupo e rolava até ele; no celular, abre por cima.
    ['pularParaFornecedorProvisao', 'pularParaLojaProvisao'].forEach(function (n) {
      var o = window[n]; if (typeof o !== 'function') return;
      window[n] = function () {
        if (!F.ligado() || F.aberta()) return o.apply(this, arguments);
        var antes = new Set(S.provGruposAbertos), r = o.apply(this, arguments);
        S.provGruposAbertos.forEach(function (k) {
          if (antes.has(k)) return;
          var c = document.getElementById(k); if (!c || !c.hasAttribute('data-rf')) return;
          S.provGruposAbertos.delete(k); c.classList.remove('aberto'); F.abrir('prov', k);
        });
        return r;
      };
    });
    var on = function (id, classe, nome) { var e = document.getElementById(id); if (e) gnFolha.janela(nome, e, function () { return e.classList.contains(classe); }, function () { e.classList.remove(classe); }, F.ligado); return !!e; };
    on('modal-bg', 'ativo', 'modal');
    // O menu de baixo cria a folha "Mais" no primeiro desenho.
    if (!on('pdm-veu', 'on', 'mais')) { var ob = new MutationObserver(function () { if (on('pdm-veu', 'on', 'mais')) ob.disconnect(); }); ob.observe(document.body, { childList: true }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
