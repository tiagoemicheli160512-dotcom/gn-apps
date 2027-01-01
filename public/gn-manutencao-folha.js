/* ── Manutenção: a informação abre por cima, com voltar ──────────────────────────────────
   Pedido do Tiago (26/12/2026), depois da Home, do Painel e do RH. A folha é a comum
   (gn-folha.js); aqui só o que abre nela, no celular:
     • em Chamados com mais de uma loja na lista, a loja (com o status e o Salvar de sempre);
     • os Resolvidos;
     • cada chamado, com a lista em uma linha (gn-manutencao-lista.js);
     • cada parte do Guia.
   Com uma loja só os chamados seguem direto na tela: não há o que abrir. Visitas, Gastos e
   Registrar são de preencher e ficam no lugar. A foto e a folha "Mais" fecham com o voltar.
   Desliga: gn_mn_folha = 'antigo' (padrão das suítes). Teste: tests/e2e/e2e_manutencao_folha.js. */
(function () {
  'use strict';
  if (!window.gnFolha) return;
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
  function filhos(c) { return c.querySelector('.rf-det').children.length; }
  function iniciar() {
    if (window.gnManutFolha) return;
    var F = window.gnManutFolha = gnFolha.ligar({
      id: 'mn-folha', chave: 'gn_mn_folha', raiz: '#lista', z: 310,
      vista: function () { return S.filtro; },
      desenhos: ['renderLista'],
      toques: [['toggleLojaPend', 'loja'], ['toggleResolvidosManut', 'res', 'res'], ['_mnListaAbrir', 'ch']],
      tipos: {
        loja: {
          vale: function () { return document.querySelectorAll('#lista [data-rf="loja"]').length > 1; },
          por: function (k, v) { if (v) S.lojasPendAbertas.add(k); else S.lojasPendAbertas.delete(k); }, refaz: function () { renderLista(); },
          tit: function (c, k) { return [k, plural(filhos(c), 'chamado pendente', 'chamados pendentes') + (S.filtro === 'Todos' ? '' : ' · ' + S.filtro)]; }
        },
        res: {
          por: function (k, v) { S.mostrarResolvidos = v; }, refaz: function () { renderLista(); },
          tit: function (c) { return ['Resolvidos', plural(filhos(c), 'chamado', 'chamados') + (S.filtro === 'Todos' ? '' : ' · ' + S.filtro)]; }
        },
        // Chamado em uma linha (gn-manutencao-lista.js): a ficha com os três botões de status.
        ch: { por: function (k, v) { _mnLista.por(k, v); }, refaz: function () { renderLista(); }, tit: function (c, k) { return _mnLista.titulo(k); } },
        guia: { tit: function (c) { return [gnFolha.txt(c.querySelector('summary')).replace(/^\d+\s*/, ''), 'Guia do app']; } }
      },
      css: '#mn-folha .gav > .loja-group,#mn-folha .gav > .guia-acc{background:none;border:0;border-radius:0;overflow:visible}' +
        '#mn-folha .gav > [data-rf="res"]{border:0!important}#mn-folha .gav > [data-rf="res"] > .rf-det{margin-top:0!important}' +
        '#mn-folha .gav > .loja-group > .loja-group-itens,#mn-folha .gav > .guia-acc > .guia-acc-body{padding:0}'
    });
    var foto = document.getElementById('fotoModal');
    gnFolha.janela('foto', foto, function () { return foto.style.display === 'flex'; }, function () { fecharFoto(); }, F.ligado);
    var mais = function () { var v = document.getElementById('mnm-veu'); gnFolha.janela('mais', v, function () { return v.classList.contains('on'); }, function () { v.classList.remove('on'); }, F.ligado); };
    mais();
    // O menu de baixo cria a folha "Mais" no primeiro desenho.
    if (!document.getElementById('mnm-veu')) { var ob = new MutationObserver(function () { if (document.getElementById('mnm-veu')) { ob.disconnect(); mais(); } }); ob.observe(document.body, { childList: true }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
