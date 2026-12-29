/* 🍽️ Carne nos pratos cancelados ou refeitos (pedido do dono, 29/12/2026).
   "Só de cancelamento de carne de sol foram tantos itens, e que dá um total de tantos quilos."
   Fonte: o que o Caixa registra (gn-caixa-prato.js): gn_caixa_cancelamento.itens + ficou_pronto, e gn_caixa_refeito.
   Os quilos saem das FICHAS, pela mesma conta do vendido (gnCarnesDiario.kgPorUnidade), já no peso depois da salga.

   ⚠ A diferença do controle de carnes NÃO muda: é a mesma do Painel › Carnes, do ranking e dos relatórios. Aqui só se
   diz quanto dela esses pratos explicam. Conta como perda só o que ficou pronto; sem resposta aparece à parte.
   Desenhado dentro do acompanhamento (gn-acompanhamento.js). Só leitura. Teste: tests/e2e/e2e_carne_cancelada.js. */
(function () {
  'use strict';
  if (window.gnCarneCancelada) return;
  var DESDE = '2026-12-29';   // antes disso o Caixa não perguntava o prato
  var CARNES = [['carne_sol', 'Carne de sol'], ['picanha', 'Picanha'], ['carne_seca', 'Carne seca'], ['camarao', 'Camarão']];
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function arr(x) { return Array.isArray(x) ? x : x ? [x] : []; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n2(v) { return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function br(d) { return d.slice(8, 10) + '/' + d.slice(5, 7); }

  function buscar(de, ate, userKey) {
    return window.gnFetchJson(window.GN_SB_URL + '/rest/v1/gn_caixa_fechamento?data=gte.' + de + '&data=lte.' + ate + (userKey ? '&loja=eq.' + encodeURIComponent(userKey) : '') +
      '&select=loja,data,gn_caixa_cancelamento(itens,ficou_pronto,motivo,motivo_categoria),gn_caixa_refeito(itens,motivo)&order=data,id',
      { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY }, 'carneCancelada', null);
  }
  /* Pura. kgDe(id) → {carne_sol: kg, …} de UMA unidade, ou null (prato que saiu do cadastro).
     Devolve {loja: {dia: {carne: [7]}, duv: {carne: kg}, pratos: [...], semResposta: n}}. */
  function calcular(rows, diasISO, kgDe, norm) {
    var out = {};
    arr(rows).forEach(function (f) {
      var k = norm(f.loja), d = String(f.data).slice(0, 10), i = diasISO.indexOf(d); if (i < 0) return;
      var o = out[k] = out[k] || vazio();
      var por = function (itens, pronto, motivo, refeito) {
        arr(itens).forEach(function (it) {
          var q = Number(it && it.q) || 0, u = q > 0 && kgDe(it.id); if (!u) return;
          var kg = {}, tem = false;
          CARNES.forEach(function (c) { if (u[c[0]] > 0) { tem = true; kg[c[0]] = r3(u[c[0]] * q); } });
          if (!tem) return;   // prato sem as 4 carnes não interessa a este controle
          o.pratos.push({ data: d, nome: it.nome || it.id, q: q, kg: kg, pronto: pronto, motivo: motivo || '', refeito: refeito });
          Object.keys(kg).forEach(function (c) { if (pronto) o.dia[c][i] = r3(o.dia[c][i] + kg[c]); else if (pronto === null) o.duv[c] = r3(o.duv[c] + kg[c]); });
        });
      };
      arr(f.gn_caixa_cancelamento).forEach(function (c) {
        if (!Array.isArray(c.itens)) { if (d >= DESDE) o.semResposta++; return; }
        por(c.itens, typeof c.ficou_pronto === 'boolean' ? c.ficou_pronto : null, c.motivo || c.motivo_categoria, false);
      });
      arr(f.gn_caixa_refeito).forEach(function (c) { por(c.itens, true, c.motivo, true); });
    });
    return out;
  }
  function vazio() { var o = { dia: {}, duv: {}, pratos: [], semResposta: 0 }; CARNES.forEach(function (c) { o.dia[c[0]] = [0, 0, 0, 0, 0, 0, 0]; o.duv[c[0]] = 0; }); return o; }
  function soma(o, c) { return r3(((o && o.dia[c]) || []).reduce(function (a, b) { return a + b; }, 0)); }
  // O mesmo intervalo do vendido daquela linha: do dia da contagem anterior até a véspera da comparada.
  function daLinha(o, c, x) { var t = 0; if (o && x.base != null) for (var v = x.base; v < x.i; v++) t += o.dia[c][v] || 0; return r3(t); }

  // Uma frase embaixo do saldo da carne. saldo negativo = faltou.
  function frase(o, c, saldo) {
    if (!o) return '';
    var p = soma(o, c), t = '';
    if (p) t = 'Pratos prontos cancelados ou refeitos: <b>' + n2(p) + ' kg</b>.' + (saldo < 0 ? ' Falta ainda sem explicação: <b>' + n2(Math.max(0, -saldo - p)) + ' kg</b>.' : '');
    if (o.duv[c]) t += (t ? ' ' : '') + 'Mais ' + n2(o.duv[c]) + ' kg em pratos sem dizer se ficaram prontos.';
    return t ? '<div class="acomp-canc" style="font-size:11.5px;color:var(--t2,#334155);margin:0 0 6px;line-height:1.45">' + t + '</div>' : '';
  }
  function kgTxt(kg) { return CARNES.filter(function (c) { return kg[c[0]]; }).map(function (c) { return n2(kg[c[0]]) + ' kg de ' + c[1].toLowerCase(); }).join(' + '); }
  function situacao(x) { return x.refeito ? 'voltou ou foi refeito' : x.pronto === true ? 'ficou pronto' : x.pronto === false ? 'não foi feito' : 'não disse se ficou pronto'; }
  function avisos(res, ks) {
    if (res.canceladaErro) return 'Não deu para ler os cancelamentos agora.';
    var n = ks.reduce(function (s, k) { return s + ((res.porLoja[k].cancelada || {}).semResposta || 0); }, 0), t = [];
    if (n) t.push(n + (n === 1 ? ' cancelamento foi lançado' : ' cancelamentos foram lançados') + ' sem dizer o prato.');
    if (res.fimISO < DESDE) t.push('O Caixa só pergunta o prato desde ' + br(DESDE) + '.');
    else if (res.iniISO < DESDE) t.push('Conta a partir de ' + br(DESDE) + ', quando o Caixa começou a perguntar o prato.');
    return t.join(' ');
  }
  function html(res, ks) {
    var so1 = ks.length === 1, td = 'padding:6px 4px;border-top:1px solid rgba(0,0,0,.07);font-size:12px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums', th = 'padding:4px;font-size:10.5px;font-weight:800;color:var(--t3,#64748b);text-align:right';
    var nome = function (k) { return res.porLoja[k].nome; }, c0 = function (k) { return res.porLoja[k].cancelada; };
    var com = ks.filter(function (k) { return c0(k) && c0(k).pratos.length; }), av = avisos(res, ks);
    var tab = !com.length ? '' : '<div style="overflow-x:auto"><table class="cancel-tab" style="border-collapse:collapse;width:100%"><tr><th style="' + th + ';text-align:left">' + (so1 ? 'Carne' : 'Loja') + '</th>' +
      (so1 ? '<th style="' + th + '">Pratos prontos</th><th style="' + th + '">Perda (kg)</th></tr>' + CARNES.map(function (c) {
        var o = c0(com[0]), n = o.pratos.reduce(function (s, x) { return s + (x.pronto && x.kg[c[0]] ? x.q : 0); }, 0);
        return '<tr><td style="' + td + ';text-align:left;font-weight:700">' + c[1] + '</td><td style="' + td + '">' + (n || '—') + '</td><td style="' + td + ';font-weight:800">' + (soma(o, c[0]) ? n2(soma(o, c[0])) : '—') + '</td></tr>'; }).join('')
      : CARNES.map(function (c) { return '<th style="' + th + '">' + c[1].replace('Carne de', 'C.').replace('Carne', 'C.') + '</th>'; }).join('') + '</tr>' + com.map(function (k) {
        return '<tr><td style="' + td + ';text-align:left;font-weight:700">' + esc(nome(k)) + '</td>' + CARNES.map(function (c) { var v = soma(c0(k), c[0]); return '<td style="' + td + '">' + (v ? n2(v) : '—') + '</td>'; }).join('') + '</tr>'; }).join('')) + '</table></div>';
    var lista = com.map(function (k) { return (so1 ? '' : '<div style="font-size:12px;font-weight:800;margin-top:8px;color:var(--t1,#111)">' + esc(nome(k)) + '</div>') + c0(k).pratos.map(function (x) {
      return '<div class="cancel-li" style="font-size:12px;padding:6px 0;border-top:1px solid rgba(0,0,0,.07);color:var(--t2,#334155);line-height:1.4"><b>' + br(x.data) + ' · ' + x.q + ' × ' + esc(x.nome) + '</b><br>' + esc(kgTxt(x.kg)) + ' · ' + situacao(x) + (x.motivo ? ' · ' + esc(x.motivo) : '') + '</div>'; }).join(''); }).join('');
    var bt = 'border:1px solid rgba(0,0,0,.14);background:transparent;border-radius:8px;min-height:40px;padding:6px 12px;font:inherit;font-size:12px;font-weight:700;color:var(--t1,#111);cursor:pointer';
    return '<div class="acomp-cancelados" style="margin-top:14px;padding-top:12px;border-top:2px solid rgba(0,0,0,.08)"><div style="font-size:13px;font-weight:800;color:var(--t1,#111);margin-bottom:4px">🍽️ Carne em pratos cancelados ou refeitos</div>' +
      (com.length ? tab + (so1 ? lista : '<details style="margin-top:8px"><summary style="cursor:pointer;font-size:12px;font-weight:700;min-height:36px">Ver prato a prato</summary>' + lista + '</details>') +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="cancel-wpp" style="' + bt + '">📲 WhatsApp</button><button class="cancel-pdf" style="' + bt + '">📄 PDF</button></div>'
      : '<div style="font-size:12px;color:var(--t2,#334155)">' + (res.canceladaErro ? '' : 'Nenhum prato com essas carnes registrado nesta semana.') + '</div>') +
      '<div style="font-size:11px;color:var(--t3,#64748b);margin-top:6px;line-height:1.45">' + (av ? esc(av) + ' ' : '') + 'Perda é só o prato que ficou pronto. Não muda a diferença acima: mostra quanto dela esses pratos explicam.</div></div>';
  }
  function relatorio(res, ks, wpp) {
    var b = function (t) { return wpp ? '*' + t + '*' : t; }, com = ks.filter(function (k) { return (res.porLoja[k].cancelada || {}).pratos && res.porLoja[k].cancelada.pratos.length; });
    var tot = CARNES.map(function (c) { return [c[1], r3(com.reduce(function (s, k) { return s + soma(res.porLoja[k].cancelada, c[0]); }, 0))]; }).filter(function (x) { return x[1]; });
    var t = br(res.iniISO) + ' a ' + br(res.fimISO) + '\n' + (tot.length ? 'Perda: ' + tot.map(function (x) { return x[0] + ' ' + b(n2(x[1]) + ' kg'); }).join(' · ') : 'Nenhum prato pronto perdido.') + '\n';
    com.forEach(function (k) { var o = res.porLoja[k].cancelada; t += '\n' + (wpp ? '🏪 ' : '') + b(res.porLoja[k].nome) + '\n' + o.pratos.map(function (x) { return '  ' + br(x.data) + ' · ' + x.q + ' × ' + x.nome + ': ' + kgTxt(x.kg) + ' (' + situacao(x) + ')' + (x.motivo ? ' — ' + x.motivo : ''); }).join('\n') + '\n'; });
    var av = avisos(res, ks); return t + (av ? '\n' + av + '\n' : '') + '\nPerda é só o prato que ficou pronto.';
  }
  function ligar(el, res, ks) {
    var w = el.querySelector('.cancel-wpp'), p = el.querySelector('.cancel-pdf'), tit = 'Carne em pratos cancelados ou refeitos' + (ks.length === 1 ? ' — ' + res.porLoja[ks[0]].nome : '');
    if (w) w.onclick = function () { window.open('https://wa.me/?text=' + encodeURIComponent('🍽️ *' + tit.toUpperCase() + '*\n' + relatorio(res, ks, true)), '_blank'); };
    if (p) p.onclick = function () { if (window.gnRelatorioPDF) window.gnRelatorioPDF({ titulo: tit, tituloDoc: tit + ' — ' + br(res.iniISO), texto: relatorio(res, ks, false) }); };
  }
  window.gnCarneCancelada = { DESDE: DESDE, buscar: buscar, calcular: calcular, vazio: vazio, soma: soma, daLinha: daLinha, frase: frase, html: html, relatorio: relatorio, ligar: ligar };
})();
