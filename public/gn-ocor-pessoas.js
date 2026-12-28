/* ── Painel › Ocorrências: QUEM são as pessoas de cada número ───────────────────────────
   Pedido do Tiago (27/12/2026): "poderia colocar a quantidade de pessoas (…) e quem são as pessoas
   também por loja (…) quando clicar, aparecer separadamente (…) assim também atestado, advertência
   e tudo mais", e dentro do relatório.

   O quadradinho do tipo mostra dias + pessoas e abre uma folha só daquele tipo, separada por loja:
   nome, quantos dias e as datas. Nenhuma conta mora aqui: os números são os de _ocorDaLoja
   (gn-home.html), que já traz de cada pessoa os dias marcados na escala.

   - A mesma pessoa que mudou de nome na Escala conta UMA vez (juntar, pela trilha _nomesAnteriores).
   - Atestado é informação de saúde: o relatório sai SEM NOME; o com nomes é um botão à parte.
   - "N faltas seguidas" (sem nenhum dia trabalhado no meio) pede para conferir: pode ser quem saiu e
     continuou na escala.
   Teste: tests/e2e/e2e_ocor_pessoas.js. */
(function () {
  'use strict';
  if (window.gnOcorPessoas) return;
  var SEGUIDAS = 7;                                   // faltas seguidas que pedem conferência
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var UM = { FALTA: 'falta', ADVERTENCIA: 'advertência', 'SUSPENSÃO': 'suspensão', ATESTADO: 'atestado' };
  var est = null;                                     // { t, loja } com a folha aberta
  var esc = function (s) { return window.escapeHtml(String(s == null ? '' : s)); };
  var norm = function (n) { return String(n || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s\-.]+/g, ''); };
  var pl = function (n, um, varios) { return n + ' ' + (n === 1 ? um : varios); };
  var medida = function (t, n) { return t === 'ADVERTENCIA' ? pl(n, 'documento', 'documentos') : pl(n, 'dia', 'dias'); };
  var gente = function (n) { return pl(n, 'pessoa', 'pessoas'); };

  // Nome antigo → nome de agora, só quando não há dúvida: uma pessoa só reivindica o nome antigo e os
  // dois nunca estiveram na mesma semana da escala (aí seriam duas pessoas).
  function juntar(pessoas, allData, tipos) {
    var dono = {}, semanas = {};
    Object.keys(allData || {}).forEach(function (k) {
      if (!/^\d+$/.test(k)) return;
      ((allData[k] || {}).funcs || []).forEach(function (f) {
        var a = norm(f && f.nome); if (!a) return;
        (semanas[a] = semanas[a] || {})[k] = 1;
        (f._nomesAnteriores || []).forEach(function (v) { v = norm(v); if (v && v !== a) (dono[v] = dono[v] || {})[a] = 1; });
      });
    });
    var atual = function (n) {
      for (var i = 0, visto = {}; i < 6; i++) {
        visto[n] = 1; var d = Object.keys(dono[n] || {});
        if (d.length !== 1 || visto[d[0]]) return n;
        var s1 = semanas[n] || {}, s2 = semanas[d[0]] || {};
        if (Object.keys(s1).some(function (k) { return s2[k]; })) return n;
        n = d[0];
      }
      return n;
    };
    var por = {}, ordem = [];
    pessoas.forEach(function (p) {
      var k = atual(norm(p.nome)), j = por[k];
      if (!j) { por[k] = p; ordem.push(k); return; }
      var novo = norm(p.nome) === k ? p : j;          // fica o nome de agora
      var x = Object.assign({}, novo, { dias: {}, seguidas: Math.max(p.seguidas || 0, j.seguidas || 0) });
      tipos.forEach(function (t) { x[t] = (p[t] || 0) + (j[t] || 0); x.dias[t] = ((p.dias || {})[t] || []).concat((j.dias || {})[t] || []).sort(); });
      por[k] = x;
    });
    return ordem.map(function (k) { return por[k]; });
  }

  // O recorte de um tipo: lojas com gente, da que tem mais para a que tem menos.
  function dados(t, d) {
    d = d || _ocorDados();
    var lojas = d.lojas.map(function (l) {
      return { k: l.k, nome: l.nome, n: l.n[t] || 0, pessoas: l.pessoas.filter(function (p) { return p[t]; })
        .sort(function (a, b) { return b[t] - a[t] || a.nome.localeCompare(b.nome, 'pt-BR'); }) };
    }).filter(function (l) { return l.n; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'); });
    var todos = lojas.reduce(function (a, l) { return a.concat(l.pessoas); }, []);
    var muitos = todos.filter(function (p) { return p[t] >= 5; });
    var tipo = OCOR_TIPOS.filter(function (x) { return x[0] === t; })[0];
    return { t: t, rot: tipo[1], cor: tipo[2], periodo: d.range.label, n: d.tot[t], pessoas: todos.length, lojas: lojas,
      muitos: muitos.length, muitosDias: muitos.reduce(function (a, p) { return a + p[t]; }, 0) };
  }
  function pessoasDe(t, d) { return d.lojas.reduce(function (a, l) { return a + l.pessoas.filter(function (p) { return p[t]; }).length; }, 0); }

  // "3, 5 e 9/set · 2/out". Advertência é documento da semana: a data é a semana em que foi anexada.
  function datas(t, isos) {
    var m = {}, ordem = [];
    (isos || []).forEach(function (i) { var k = i.slice(0, 7); if (!m[k]) { m[k] = []; ordem.push(k); } m[k].push(Number(i.slice(8))); });
    if (t === 'ADVERTENCIA') return (isos || []).map(function (i) { return 'semana de ' + i.slice(8) + '/' + i.slice(5, 7); }).join(' · ');
    return ordem.map(function (k) {
      var ds = m[k], partes = [], i = 0;
      while (i < ds.length) { var f = i; while (ds[f + 1] === ds[f] + 1) f++; partes.push(f - i > 1 ? ds[i] + ' a ' + ds[f] : ds.slice(i, f + 1).join(', ')); i = f + 1; }
      return partes.join(', ') + '/' + MES[Number(k.slice(5)) - 1];
    }).join(' · ');
  }
  function aviso(t, p) { return t === 'FALTA' && (p.seguidas || 0) >= SEGUIDAS ? p.seguidas + ' faltas seguidas: confira se ainda está na loja' : ''; }

  // ── A folha ──────────────────────────────────────────────────────────────────────────
  var css = '#op-folha{position:fixed;inset:0;z-index:600;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}' +
    '#op-folha .fl{background:var(--s1,var(--s2));width:100%;max-width:620px;box-sizing:border-box;border-radius:22px 22px 0 0;height:90vh;height:90dvh;display:flex;flex-direction:column;overflow:hidden}' +
    '#op-folha .pega{flex:none;width:44px;height:5px;border-radius:3px;background:var(--b3);margin:12px auto 0}' +
    '#op-folha .cab{flex:none;display:flex;align-items:center;gap:7px;padding:10px 16px 10px}#op-folha .tit{flex:1;min-width:0;text-align:center}' +
    '#op-folha .tit b{display:block;font-size:18px;line-height:1.2;color:var(--t1)}#op-folha .tit small{display:block;font-size:13px;color:var(--t3);margin-top:2px}' +
    '#op-folha button{font-family:inherit;cursor:pointer;color:var(--t1);background:var(--s2);border:1px solid var(--b2);box-shadow:0 2px 0 var(--b1)}' +
    '#op-folha .cab button{flex:none;width:44px;height:44px;border-radius:50%;font-size:19px;line-height:1}#op-folha .cab button:disabled{opacity:.3}' +
    '#op-folha .lojas{flex:none;display:flex;gap:7px;overflow-x:auto;padding:0 14px 10px;scrollbar-width:none}#op-folha .lojas button{flex:none;min-height:44px;border-radius:22px;padding:0 14px;font-size:14px;font-weight:700}' +
    '#op-folha .lojas button[aria-pressed=true]{background:#facc15;border-color:#eab308;color:#111}' +
    '#op-folha .gav{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 14px 16px}' +
    '#op-folha .res{font-size:13.5px;line-height:1.45;color:var(--t2);margin:0 2px 10px}' +
    '#op-folha .lj{background:var(--s2);border:1px solid var(--b1);border-radius:14px;padding:12px 14px 4px;margin-bottom:10px}' +
    '#op-folha .lj h3{margin:0 0 4px;display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-size:16px;color:var(--t1)}#op-folha .lj h3 span{font-size:13px;font-weight:600;color:var(--t3);white-space:nowrap}' +
    '#op-folha .ps{display:flex;gap:10px;padding:9px 0;border-top:1px solid var(--b1)}#op-folha .ps>div{flex:1;min-width:0}#op-folha .ps b{display:block;font-size:14.5px;color:var(--t1);overflow-wrap:anywhere}' +
    '#op-folha .ps small{display:block;font-size:12.5px;line-height:1.4;color:var(--t3)}#op-folha .ps em{font-style:normal;font-size:12.5px;font-weight:700;color:var(--txt-amber)}#op-folha .ps strong{font-size:19px;font-variant-numeric:tabular-nums}' +
    '#op-folha .pe{flex:none;border-top:1px solid var(--b1);padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px))}#op-folha .pe .bts{display:flex;gap:8px}#op-folha .pe button{flex:1;min-height:46px;border-radius:14px;font-size:13.5px;font-weight:700;padding:0 6px}' +
    '#op-folha .pe small{display:block;font-size:12.5px;line-height:1.35;color:var(--t3);margin-bottom:8px}#op-folha .pe .so{width:100%;margin-top:8px}' +
    '@media(min-width:768px){#op-folha{align-items:center}#op-folha .fl{border-radius:22px;height:86vh}}';
  function folha() { return document.getElementById('op-folha'); }
  function corpo() {
    var x = dados(est.t), tudo = x.lojas; if (est.loja && !tudo.some(function (l) { return l.k === est.loja; })) est.loja = null;
    var vis = tudo.filter(function (l) { return !est.loja || l.k === est.loja; }), i = OCOR_TIPOS.findIndex(function (o) { return o[0] === est.t; });
    var bt = function (a, t, extra) { return '<button type="button" data-op="' + a + '"' + (extra || '') + '>' + t + '</button>'; };
    return '<div class="pega"></div><div class="cab">' + bt('ant', '‹', ' aria-label="Tipo anterior"' + (i ? '' : ' disabled')) + bt('prox', '›', ' aria-label="Próximo tipo"' + (i < OCOR_TIPOS.length - 1 ? '' : ' disabled')) +
      '<div class="tit"><b style="color:' + x.cor + '">' + esc(x.rot) + '</b><small>' + medida(x.t, x.n) + ' · ' + gente(x.pessoas) + ' · ' + esc(x.periodo) + '</small></div>' + bt('x', '✕', ' aria-label="Fechar"') + '</div>' +
      (tudo.length > 1 ? '<div class="lojas">' + bt('loja', 'Todas', ' data-k="" aria-pressed="' + !est.loja + '"') + tudo.map(function (l) { return bt('loja', esc(l.nome) + ' ' + l.n, ' data-k="' + esc(l.k) + '" aria-pressed="' + (est.loja === l.k) + '"'); }).join('') + '</div>' : '') +
      '<div class="gav">' + (!est.loja && x.muitos > 1 && x.t !== 'ADVERTENCIA' ? '<p class="res"><b>' + x.muitos + ' pessoas</b> com 5 dias ou mais somam <b>' + x.muitosDias + ' dos ' + x.n + ' dias</b>.</p>' : '') +
      (vis.length ? vis.map(function (l) {
        return '<section class="lj" data-loja="' + esc(l.k) + '"><h3>' + esc(l.nome) + '<span>' + medida(x.t, l.n) + ' · ' + gente(l.pessoas.length) + '</span></h3>' + l.pessoas.map(function (p) {
          var av = aviso(x.t, p);
          return '<div class="ps"><div><b>' + esc(p.nome) + '</b><small>' + esc(p.setor) + '</small><small>' + esc(datas(x.t, (p.dias || {})[x.t])) + '</small>' + (av ? '<em>⚠ ' + esc(av) + '</em>' : '') + '</div><strong style="color:' + x.cor + '">' + p[x.t] + '</strong></div>';
        }).join('') + '</section>';
      }).join('') : '<p class="res" style="text-align:center;padding:30px 0">Ninguém com ' + UM[x.t] + ' no período.</p>') + '</div>' +
      (vis.length ? '<div class="pe">' + (x.t === 'ATESTADO' ? '<small>🔒 Atestado é informação de saúde: o relatório sai <b>sem os nomes</b>.</small>' : '') +
        '<div class="bts">' + bt('wpp', '📲 WhatsApp') + bt('pdf', '📄 PDF') + bt('pdfwpp', '📄📲 PDF no Whats') + '</div>' +
        (x.t === 'ATESTADO' ? bt('pdfnomes', '📄 PDF com os nomes (só você e o RH)', ' class="so"') : '') + '</div>' : '');
  }
  function desenhar(topo) {
    var f = folha(); if (!f) return;
    var rol = f.querySelector('.lojas'), x = rol ? rol.scrollLeft : 0;
    f.firstElementChild.innerHTML = corpo();
    if (!topo && f.querySelector('.lojas')) f.querySelector('.lojas').scrollLeft = x;
  }
  function abrir(t) {
    if (folha() || typeof _registrarTelaSobreposta !== 'function') return;
    if (!document.getElementById('op-css')) { var s = document.createElement('style'); s.id = 'op-css'; s.textContent = css; document.head.appendChild(s); }
    est = { t: t, loja: null };
    var f = document.createElement('div'); f.id = 'op-folha';
    f.innerHTML = '<div class="fl" role="dialog" aria-modal="true" aria-label="Pessoas por ocorrência"></div>';
    f.addEventListener('click', toque);
    document.body.appendChild(f);                       // fora do #home-screen: o menu de baixo esconde os filhos dele
    desenhar(true);
    _registrarTelaSobreposta(f, function () { f.remove(); est = null; });
  }
  function toque(e) {
    if (e.target === folha()) return fecharTelaSobreposta();
    var b = e.target.closest('[data-op]'); if (!b) return;
    var a = b.getAttribute('data-op');
    if (a === 'x') return fecharTelaSobreposta();
    if (a === 'loja') { est.loja = b.getAttribute('data-k') || null; return desenhar(); }
    if (a === 'ant' || a === 'prox') { var i = OCOR_TIPOS.findIndex(function (o) { return o[0] === est.t; }); est.t = OCOR_TIPOS[i + (a === 'prox' ? 1 : -1)][0]; return desenhar(true); }
    if (a === 'wpp') return window.open('https://wa.me/?text=' + encodeURIComponent(texto(est.t, est.loja)), '_blank');
    if (a === 'pdfwpp') return _pdfWppComo(function () { window.gnRelatorioPDF(pdf(est.t, est.loja, false)); });
    window.gnRelatorioPDF(pdf(est.t, est.loja, a === 'pdfnomes'));
  }
  document.addEventListener('keydown', function (e) { var t = window._telasSobrepostas || (typeof _telasSobrepostas !== 'undefined' ? _telasSobrepostas : []); if (e.key === 'Escape' && folha() && t.length && t[t.length - 1].el === folha()) fecharTelaSobreposta(); });

  // ── Relatórios ───────────────────────────────────────────────────────────────────────
  function recorte(t, loja) {
    var x = dados(t); if (!loja) return x;
    x.lojas = x.lojas.filter(function (l) { return l.k === loja; });
    x.n = x.lojas.reduce(function (a, l) { return a + l.n; }, 0); x.pessoas = x.lojas.reduce(function (a, l) { return a + l.pessoas.length; }, 0);
    return x;
  }
  function comNome(t, nomes) { return t !== 'ATESTADO' || nomes === true; }
  function texto(t, loja) {
    var x = recorte(t, loja), limpo = function (s) { return String(s).replace(/[*_~`]/g, ''); };
    return '*' + x.rot + (loja && x.lojas[0] ? ' · ' + x.lojas[0].nome : ' por loja') + '*\n' + x.periodo + '\n' + medida(t, x.n) + ' · ' + gente(x.pessoas) + '\n' +
      x.lojas.map(function (l) {
        return '\n*' + l.nome + '*: ' + medida(t, l.n) + ' · ' + gente(l.pessoas.length) + (comNome(t) ? '\n' + l.pessoas.map(function (p) { return '• ' + limpo(p.nome) + ': ' + p[t]; }).join('\n') + '\n' : '');
      }).join('');
  }
  function pdf(t, loja, nomes) {
    var x = recorte(t, loja), e = window.gnPdfEsc, ver = comNome(t, nomes);
    var html = window.gnPdfCartoes(x.lojas.map(function (l) {
      return { titulo: e(l.nome), valor: l.n, cor: t === 'ATESTADO' ? '' : 'verm', sub: medida(t, l.n) + ' · ' + gente(l.pessoas.length),
        linhas: ver ? l.pessoas.map(function (p) { return [e(p.nome), '<b>' + p[t] + '</b>']; }) : [] };
    }), { leg: 'Da escala de cada loja' + (t === 'ADVERTENCIA' ? ' · conta o documento anexado' : ' · conta os dias marcados') + (ver ? '' : ' · nomes não aparecem: atestado é informação de saúde') });
    if (ver) html += '<h2 class="sec" style="margin-top:14px">Datas</h2>' + x.lojas.map(function (l) {
      return '<table style="width:100%;margin-bottom:10px"><thead><tr><th style="text-align:left">' + e(l.nome) + '</th><th style="text-align:left">' + (t === 'ADVERTENCIA' ? 'Quando' : 'Dias') + '</th><th>Total</th></tr></thead><tbody>' + l.pessoas.map(function (p) {
        var av = aviso(t, p);
        return '<tr><td style="width:38%"><b>' + e(p.nome) + '</b><br><span style="color:#777;font-size:8.5pt">' + e(p.setor) + '</span></td><td>' + e(datas(t, (p.dias || {})[t])) + (av ? '<br><span style="color:#b45309;font-weight:700">⚠ ' + e(av) + '</span>' : '') + '</td><td style="text-align:center;font-weight:800">' + p[t] + '</td></tr>';
      }).join('') + '</tbody></table>';
    }).join('');
    return { titulo: x.rot + (loja && x.lojas[0] ? ' — ' + x.lojas[0].nome : ' por loja'), subtitulo: x.periodo + ' · gerado em ' + window.gnPdfAgora(),
      kpis: [{ label: x.rot, valor: medida(t, x.n) }, { label: 'Quem', valor: gente(x.pessoas) }, !loja && x.lojas[0] ? { label: 'Mais ' + x.rot.toLowerCase(), valor: x.lojas[0].nome, sub: medida(t, x.lojas[0].n) } : null], html: html };
  }
  window.gnOcorPessoas = { abrir: abrir, juntar: juntar, dados: dados, pessoasDe: pessoasDe, texto: texto, pdf: pdf, datas: datas };
})();
