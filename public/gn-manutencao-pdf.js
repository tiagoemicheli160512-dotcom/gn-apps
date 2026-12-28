/* ── Manutenção › Relatórios › Gerar PDF ─────────────────────────────────────────────────
   Pedido do Tiago (28/12/2026): "Separar o PDF também", como no WhatsApp. Antes os abertos de todas
   as lojas saíam numa lista só, conserto e louça misturados. Agora é um PDF com:
     • em cima, os números e quantos há de cada assunto por loja;
     • Parte 1, Manutenção; Parte 2, Utensílios e louça, que começa em página nova com todas as lojas
       (dá para imprimir ou mandar só as folhas de uma);
     • cada loja numa tabela: a linha não quebra entre páginas, e o nome da loja repete no topo da
       página seguinte.
   As regras (urgente primeiro, peça igual da loja somada) são as do WhatsApp: gnManutWpp.regras.
   opcoes() é pura: devolve o que o gnRelatorioPDF (gn-lojas-config.js) desenha. Só leitura.
   Teste: tests/e2e/e2e_manut_pdf.js. */
(function () {
  'use strict';
  var R = window.gnManutWpp.regras, limpo = R.limpo, num = R.num, n = R.n;
  function e(s) { return window.gnPdfEsc(limpo(s)); }
  function pecas(itens) { return itens.reduce(function (s, m) { return s + (parseFloat(m.qtd) || 0); }, 0); }
  function txtPecas(q) { return num(q) + (q === 1 ? ' peça' : ' peças'); }
  function louca(m) { return m.tipo === R.LOUCA; }
  function urgente(m) { return m.prioridade === 'Urgente'; }
  function qts(itens, f) { return itens.filter(f).length; }
  function selos(m) { return (urgente(m) ? '<b class="mp-u">URGENTE</b> ' : '') + (R.andando(m) ? '<b class="mp-a">EM ANDAMENTO</b> ' : ''); }
  function obs(m) { return limpo(m.observacao) ? '<div class="mp-o">Obs.: ' + e(m.observacao) + '</div>' : ''; }
  // "20 pendentes · 2 em andamento · 3 urgentes"
  function situacao(ab) {
    var and = qts(ab, R.andando), urg = qts(ab, urgente);
    return [n(ab.length - and, 'pendente', 'pendentes'), and ? and + ' em andamento' : '', urg ? n(urg, 'urgente', 'urgentes') : ''].filter(Boolean).join(' · ');
  }

  function linhasConserto(itens) {
    return R.urgentePrimeiro(itens).map(function (m) {
      return '<tr data-n="1"><td class="mp-t"><b>' + e(m.tipo || 'Estrutura') + '</b>' + (limpo(m.setor) ? '<div>' + e(m.setor) + '</div>' : '') + '</td>' +
        '<td>' + selos(m) + (limpo(m.descricao) ? e(m.descricao) : '<i>A loja não descreveu o problema</i>') + obs(m) + '</td></tr>';
    });
  }
  function linhasLouca(itens) {
    var j = R.juntarLouca(itens);
    function linha(q, lanc, m, oque, det) {
      return '<tr data-n="' + lanc + '"><td class="mp-q">' + (q > 0 ? num(q) : '?') + '</td><td>' + selos(m) + oque + obs(m) + '</td>' +
        '<td class="mp-d">' + det.concat(lanc > 1 ? lanc + ' lançamentos' : '').filter(Boolean).map(e).join(' · ') + '</td></tr>';
    }
    return j.juntos.map(function (x) {
      return linha(x.q, x.n, x.m, '<b>' + e(x.d) + '</b>' + (limpo(x.m.situacao) ? ', ' + e(x.m.situacao).toLowerCase() : ''), [x.setor, x.motivo]);
    }).concat(j.soltos.map(function (m) {
      var q = parseFloat(m.qtd) || 0, d = limpo(m.descricao);
      return linha(q, 1, m, (d ? '<b>' + e(d) + '</b>' + (limpo(m.situacao) ? ', ' + e(m.situacao).toLowerCase() : '') + '. ' : '') +
        '<i>A loja não informou ' + [d ? '' : 'a peça', q > 0 ? '' : 'a quantidade'].filter(Boolean).join(' nem ') + '</i>',
        [m.setor, d ? '' : m.situacao, _motivoUtensilio(m)]);
    }));
  }

  function parte(qual, ab, o, paginaNova) {
    var lo = qual === 'louca', gs = R.porLoja(ab), com = {}, tipos = {};
    gs.forEach(function (g) { com[g.loja] = 1; });
    ab.forEach(function (m) { var t = limpo(m.tipo) || 'Estrutura'; tipos[t] = (tipos[t] || 0) + 1; });
    var sem = (o.lojas || []).filter(function (l) { return !com[l]; }), linhas = [];
    if (ab.length) {
      linhas.push(situacao(ab) + (lo ? ' · ' + txtPecas(pecas(ab)) : ''));
      if (!lo) linhas.push(Object.keys(tipos).sort(function (a, b) { return tipos[b] - tipos[a]; }).map(function (t) { return t + ' ' + tipos[t]; }).join(' · '));
    } else linhas.push('Nada aberto');
    return '<section class="mp-parte' + (paginaNova ? ' mp-nova' : '') + '" data-parte="' + qual + '"><h2>' + (lo ? 'Parte 2 · Utensílios e louça' : 'Parte 1 · Manutenção') + '</h2>' +
      linhas.map(function (l) { return '<div class="mp-r">' + e(l) + '</div>'; }).join('') +
      gs.map(function (g) {
        var quanto = lo ? n(g.itens.length, 'lançamento', 'lançamentos') + ' · ' + txtPecas(pecas(g.itens)) : n(g.itens.length, 'chamado', 'chamados');
        var ls = lo ? linhasLouca(g.itens) : linhasConserto(g.itens);
        // Nome da loja no thead: repete sozinho na página seguinte.
        return '<table class="mp' + (ls.length <= 6 ? ' mp-junta' : '') + '" data-loja="' + e(g.loja) + '"><colgroup>' + (lo ? '<col style="width:7%"><col><col style="width:43%">' : '<col style="width:25%"><col>') + '</colgroup><thead><tr><th colspan="' + (lo ? 3 : 2) + '"><div><b>' + e(g.loja) + '</b><span>' + quanto + '</span></div></th></tr></thead><tbody>' +
          ls.join('') + '</tbody></table>';
      }).join('') +
      (ab.length && sem.length ? '<div class="mp-r">Nada aberto: ' + e(sem.join(', ')) + '</div>' : '') + '</section>';
  }

  // Quantos de cada assunto por loja (só com todas as lojas).
  function resumoLojas(ab, o) {
    var por = {}; (o.lojas || []).forEach(function (l) { por[l] = []; });
    R.porLoja(ab).forEach(function (g) { por[g.loja] = g.itens; });
    var linha = function (nome, its) {
      var lou = its.filter(louca), cel = [qts(its, function (m) { return !louca(m); }), lou.length, num(pecas(lou))];
      return '<tr><td>' + e(nome) + '</td>' + cel.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>';
    };
    return '<table class="mp-res"><thead><tr><th>Em aberto por loja</th><th>Manutenção</th><th>Utensílios</th><th>Peças</th></tr></thead><tbody>' +
      Object.keys(por).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).map(function (l) { return linha(l, por[l]); }).join('') +
      '</tbody><tfoot>' + linha('Total', ab) + '</tfoot></table>';
  }

  var CSS = '<style>' +
    '.mp-parte{margin-top:18px}.mp-parte h2{font-size:14pt;font-weight:800;margin-bottom:3px;break-after:avoid;page-break-after:avoid}' +
    '.mp-r{font-size:9.5pt;line-height:1.45;color:#555}.mp-r+table{margin-top:10px}' +
    'table.mp{table-layout:fixed;margin-bottom:14px}table.mp thead th{text-align:left;text-transform:none;letter-spacing:0;padding:6px 0 5px}' +
    'table.mp thead th div{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:9.5pt;font-weight:600;color:#555}table.mp thead th b{font-size:12pt;font-weight:800;color:#1A1D23}' +
    'table.mp td{font-size:10pt;line-height:1.4;padding:5px 8px 5px 0;vertical-align:top;border-bottom:1px solid #e5e7eb;overflow-wrap:anywhere}table.mp td:last-child{padding-right:0}' +
    'table.mp tr{break-inside:avoid;page-break-inside:avoid}table.mp-junta{break-inside:avoid;page-break-inside:avoid}' +
    'table.mp .mp-t div,table.mp .mp-d,.mp-o{color:#555;font-size:9pt}table.mp .mp-q{text-align:right;font-weight:800;white-space:nowrap}' +
    '.mp i{color:#92400E}.mp-u,.mp-a{font-size:7.5pt;border:1px solid;border-radius:4px;padding:0 4px;white-space:nowrap}.mp-u{color:#B91C1C}.mp-a{color:#1D4ED8}' +
    'table.mp-res{break-inside:avoid;page-break-inside:avoid}.mp-res td{font-size:10pt;padding:4px 8px;border-bottom:1px solid #e5e7eb}.mp-res td:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}.mp-res tfoot td{border-bottom:0}' +
    '@media print{.mp-nova{break-before:page;page-break-before:always;margin-top:0}}</style>';

  // o = { loja, periodo, data, lojas } (o mesmo do WhatsApp) → opções do gnRelatorioPDF.
  function opcoes(base, o) {
    var ab = base.filter(R.aberto), res = base.filter(function (m) { return !R.aberto(m); });
    var con = ab.filter(function (m) { return !louca(m); }), lou = ab.filter(louca), todas = !!(o.lojas || []).length;
    return {
      titulo: 'GN Manutenção — Relatório', subtitulo: o.periodo + ' · ' + o.loja + ' · gerado em ' + o.data, rodape: 'Gerado via GN Manutenção',
      kpis: [
        { label: 'Manutenção', valor: con.length, sub: con.length ? situacao(con) : 'nada aberto' },
        { label: 'Utensílios e louça', valor: lou.length, sub: lou.length ? situacao(lou) + ' · ' + txtPecas(pecas(lou)) : 'nada aberto' },
        { label: 'Resolvidos (' + o.periodo + ')', valor: res.length, sub: qts(res, function (m) { return !louca(m); }) + ' de manutenção · ' + qts(res, louca) + ' de utensílios' }],
      html: CSS + (todas ? resumoLojas(ab, o) : '') + parte('conserto', con, o) + parte('louca', lou, o, todas)
    };
  }
  window.gnManutPdf = { opcoes: opcoes };
})();
