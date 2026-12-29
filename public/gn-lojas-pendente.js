/* ── Lojas: o que foi digitado sem internet não se perde ao fechar o app (29/12/2026) ─────────
   Pedido do dono: "a segurança de dados, para que não se perca com a falta de internet".

   O defeito: contagem, entrada, avaria, empréstimo e estoque eram reenviados sozinhos enquanto o
   app ficava ABERTO. Fechando antes de a internet voltar, a próxima abertura baixava a cópia da
   nuvem por cima do que estava no aparelho e o digitado sumia, sem aviso.

   Aqui fica no aparelho, por loja, só a DIFERENÇA que a nuvem ainda não confirmou:
     gn_lj_pend_<LOJA> = { v, em, por, d: { caminho: [como a nuvem estava, como ficou aqui] } }
   Na abertura a nuvem é aplicada primeiro e a diferença entra por cima, item a item. O resto da
   cópia do aparelho, que pode ser de dias atrás, nunca cobre a nuvem.

   Se outro aparelho mexeu no MESMO campo nesse meio-tempo, fica o número de lá e a loja é avisada
   com os dois, para conferir. Nunca um cobre o outro calado.

   Usa os mapas e as mesclas do gn-lojas.html (variáveis globais dele). */
(function () {
  'use strict';
  var PRE = 'gn_lj_pend_', VALE_DIAS = 8, SEP = '¦';
  var MAPAS = ['pedidoAll', 'contAll', 'vendasAll'];             // {loja|semana: {item: valor ou {campos}}}
  var LISTAS_SEMANA = ['entradasAll', 'transferAll'];            // {loja|semana: [registros com id]}
  var LISTAS_LOJA = ['avariasAll', 'devolucoesAll'];             // {loja: [registros com id]}
  var _base = {}, _puxou = {}, _leuTudo = false, _timer = null, _daAbertura = {};

  function clone(x) { return x === undefined ? null : JSON.parse(JSON.stringify(x)); }
  function igual(a, b) { return _sbIgual(a === undefined ? null : a, b === undefined ? null : b); }
  function eObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function mapas() {
    return { pedidoAll: pedidoAll, contAll: contAll, vendasAll: vendasAll, estIniAll: estIniAll, minAll: minAll,
      entradasAll: entradasAll, transferAll: transferAll, avariasAll: avariasAll, devolucoesAll: devolucoesAll };
  }
  // Semana passada em diante: é o que a loja mexe. Semana fechada não entra.
  function corte() { return wkKey(addDays(getMonday(new Date()), -7)); }

  // Retrato { caminho: valor } do que é desta loja.
  function foto(l, m) {
    var r = {}, ini = l + '|', c = corte();
    var semanas = function (mapa) { return Object.keys(mapa || {}).filter(function (k) { return k.indexOf(ini) === 0 && k.slice(ini.length) >= c; }); };
    MAPAS.concat('estIniAll').forEach(function (n) {
      semanas(m[n]).forEach(function (k) { var o = m[n][k] || {}; Object.keys(o).forEach(function (i) { r[[n, k, i].join(SEP)] = o[i]; }); });
    });
    var min = (m.minAll || {})[l] || {}; Object.keys(min).forEach(function (i) { r[['minAll', l, i].join(SEP)] = min[i]; });
    LISTAS_SEMANA.forEach(function (n) { semanas(m[n]).forEach(function (k) { (m[n][k] || []).forEach(function (x) { if (x && x.id != null) r[[n, k, x.id].join(SEP)] = x; }); }); });
    LISTAS_LOJA.forEach(function (n) { ((m[n] || {})[l] || []).forEach(function (x) { if (x && x.id != null) r[[n, l, x.id].join(SEP)] = x; }); });
    return r;
  }
  // O que mudou aqui desde a última vez que a nuvem e o aparelho estavam iguais. Item que não está
  // mais no mapa não é "apagado" (a mescla do envio também não apaga); registro removido vai em tirados().
  function diferenca(l) {
    var b = _base[l], d = {}; if (!b) return d;
    var f = foto(l, mapas());
    Object.keys(f).forEach(function (p) { if (!igual(f[p], b[p])) d[p] = [clone(b[p]), clone(f[p])]; });
    return d;
  }
  function tirados(l) {
    var r = {}, b = _base[l] || {};
    Object.keys(_pendingDelIds).forEach(function (n) {
      Object.keys(b).forEach(function (p) { var x = p.split(SEP); if (x[0] === n && b[p] && _pendingDelIds[n].has(b[p].id)) (r[n] = r[n] || []).push(b[p].id); });
    });
    return r;
  }

  function ler(l) {
    try {
      var j = JSON.parse(localStorage.getItem(PRE + l) || 'null');
      if (!j || j.v !== 1 || !j.d) return null;
      if (Date.now() - (j.em || 0) > VALE_DIAS * 86400000) { localStorage.removeItem(PRE + l); return null; }
      return j;
    } catch (e) { return null; }
  }
  function anotar(l) {
    l = l || loja;
    try {
      if (!_base[l]) return;
      var d = diferenca(l), t = tirados(l);
      if (!Object.keys(d).length && !Object.keys(t).length) { localStorage.removeItem(PRE + l); return; }
      localStorage.setItem(PRE + l, JSON.stringify({ v: 1, em: Date.now(), por: usuarioAtual ? usuarioAtual.nome : '', d: d, t: t }));
    } catch (e) { /* memória cheia: o envio normal continua e o autoSave já avisa */ }
  }
  function agendar() { var l = loja; if (_timer) clearTimeout(_timer); _timer = setTimeout(function () { _timer = null; anotar(l); }, 120); }
  function agora() { if (_timer) { clearTimeout(_timer); _timer = null; } anotar(loja); }

  function por(p, v) {   // grava um valor no lugar dele
    var x = p.split(SEP), n = x[0], k = x[1], i = x.slice(2).join(SEP), m = mapas()[n]; if (!m) return;
    if (LISTAS_SEMANA.indexOf(n) >= 0 || LISTAS_LOJA.indexOf(n) >= 0) {
      if (!Array.isArray(m[k])) m[k] = [];
      var at = m[k].findIndex(function (r) { return r && String(r.id) === i; });
      if (at >= 0) m[k][at] = v; else m[k].push(v);
    } else { if (!m[k]) m[k] = {}; m[k][i] = v; }
  }

  // Abertura: a cópia do aparelho + a diferença anotada; o "como a nuvem estava" sai da anotação.
  function abrir(l) {
    if (_base[l]) return;
    var j = ler(l); _base[l] = clone(foto(l, mapas()));
    if (!j) return;
    Object.keys(j.t || {}).forEach(function (n) { (j.t[n] || []).forEach(function (id) { if (_pendingDelIds[n]) _pendingDelIds[n].add(id); }); });
    Object.keys(j.d).forEach(function (p) { por(p, clone(j.d[p][1])); if (j.d[p][0] === null) delete _base[l][p]; else _base[l][p] = j.d[p][0]; });
    _daAbertura[l] = { n: Object.keys(j.d).length + Object.keys(j.t || {}).reduce(function (s, n) { return s + j.t[n].length; }, 0), em: j.em };
  }

  // Três versões de um valor: como estava, como ficou aqui, como está na nuvem agora.
  function juntar(antes, meu, nuvem) {
    if (nuvem == null || igual(meu, nuvem) || igual(antes, nuvem)) return { v: meu };
    if (eObj(meu) && eObj(nuvem)) {
      var r = Object.assign({}, nuvem), choque = false; antes = eObj(antes) ? antes : {};
      Object.keys(Object.assign({}, antes, meu)).forEach(function (c) {
        if (igual(meu[c], antes[c]) || igual(meu[c], nuvem[c])) return;
        if (igual(antes[c], nuvem[c]) || (nuvem[c] == null)) { if (meu[c] === undefined) delete r[c]; else r[c] = meu[c]; } else choque = true;
      });
      return { v: r, choque: choque };
    }
    return { v: nuvem, choque: true };
  }

  // Puxada da nuvem. antes(l) devolve a diferença na PRIMEIRA puxada da loja nesta abertura (null nas
  // outras); depois(l) roda com a nuvem já aplicada nos mapas. linha = all_data que veio da nuvem;
  // null = a loja ainda não tem linha lá.
  function antes(l) { abrir(l); return _puxou[l] ? null : diferenca(l); }
  function depois(l, d, linha) {
    if (linha) _base[l] = clone(foto(l, linha));
    var primeira = !_puxou[l]; _puxou[l] = true;
    if (!primeira || !d) return 0;
    var n = 0, choques = [], listas = {};
    Object.keys(d).forEach(function (p) {
      var x = p.split(SEP), nome = x[0], k = x[1], i = x.slice(2).join(SEP), a = d[p][0], meu = d[p][1], nv = _base[l][p];
      if (nv === undefined) nv = null;
      if (nome === 'estIniAll') {   // estoque soma e desconta: vale a diferença, uma vez só
        if (igual(nv, meu)) return;
        por(p, Math.max(0, (Number(nv) || 0) + (Number(meu) || 0) - (Number(a) || 0))); n++; return;
      }
      if (LISTAS_SEMANA.indexOf(nome) >= 0 || LISTAS_LOJA.indexOf(nome) >= 0) {
        if (!igual(nv, meu)) { var g = listas[nome] = listas[nome] || {}; (g[k] = g[k] || []).push(meu); n++; }
        return;
      }
      if (igual(nv, meu)) return;
      var r = juntar(a, meu, nv);
      if (r.choque) choques.push({ mapa: nome, item: i, meu: meu, nuvem: nv });
      if (!igual(r.v, nv)) { por(p, clone(r.v)); n++; }
    });
    // Registros: as mesmas mesclas do envio (confirmação só avança, nota corrigida mais nova vale).
    Object.keys(listas).forEach(function (nome) {
      var m = mapas()[nome], del = _pendingDelIds[nome];
      Object.keys(listas[nome]).forEach(function (k) {
        var meus = {}, nuvem = {}; meus[k] = listas[nome][k]; nuvem[k] = m[k] || [];
        m[k] = nome === 'transferAll' ? _mergeTransferAllPorId(meus, nuvem, del)[k]
          : nome === 'entradasAll' ? _mergeEntradasPorId(meus, nuvem, del)[k]
          : nome === 'avariasAll' ? _mergeAvariasPorId(meus[k], nuvem[k], del) : _mergeArrPorId(meus[k], nuvem[k], del);
      });
    });
    Object.keys(_pendingDelIds).forEach(function (nome) {   // removido sem internet continua removido
      var m = mapas()[nome], del = _pendingDelIds[nome]; if (!m || !del.size) return;
      Object.keys(m).forEach(function (k) {
        if ((k !== l && k.indexOf(l + '|') !== 0) || !Array.isArray(m[k])) return;
        var fica = m[k].filter(function (x) { return !(x && del.has(x.id)); });
        if (fica.length !== m[k].length) { m[k] = fica; n++; }
      });
    });
    if (l === loja || ler(l)) anotar(l);
    avisar(l, n, choques);
    return n;
  }

  // Envio confirmado: o que foi mandado passa a ser "como a nuvem está". A foto é tirada antes do
  // envio sair, porque os mapas continuam sendo digitados enquanto ele está no ar.
  function retrato(l, payload) { try { return clone(foto(l, payload)); } catch (e) { return null; } }
  function enviado(l, f) { if (!f) return; _base[l] = f; anotar(l); }

  function nomeItem(mapa, i) {
    if (mapa !== 'pedidoAll') return i;
    var p = (PRODUTOS_PEDIDO || []).find(function (x) { return String(x.item) === String(i); }); return p ? p.produto : i;
  }
  function numero(v) {
    if (!eObj(v)) return v == null || v === '' ? 'vazio' : String(v);
    var t = []; if (v.cx) t.push(v.cx + ' cx'); if (v.und) t.push(v.und + ' und');
    if (v.pedidoCx || v.pedidoUnd) t.push('pedido ' + [v.pedidoCx && v.pedidoCx + ' cx', v.pedidoUnd && v.pedidoUnd + ' und'].filter(Boolean).join(' '));
    return t.join(' ') || '0';
  }
  function avisar(l, n, choques) {
    var a = _daAbertura[l]; delete _daAbertura[l];
    if (a && n && l === loja) showToast('✅ Recuperado o digitado sem internet', '', 6000);
    if (!choques.length || !document.body) return;
    var velho = document.getElementById('gnPendChoque'); if (velho) velho.remove();
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var f = document.createElement('div'); f.id = 'gnPendChoque';
    f.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center';
    f.innerHTML = '<div role="dialog" aria-modal="true" style="background:var(--s2,#fff);color:var(--t1,#111);width:100%;max-width:480px;max-height:80vh;overflow:auto;border-radius:16px 16px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px))">'
      + '<div style="font-size:16px;font-weight:800;line-height:1.3">Confira ' + (choques.length === 1 ? 'este item' : 'estes ' + choques.length + ' itens') + '</div>'
      + '<div style="font-size:13px;color:var(--t2,#444);line-height:1.45;margin:4px 0 10px">Enquanto este aparelho estava sem internet, outro aparelho mudou o mesmo número' + (l !== loja ? ' em ' + esc(lojaDisp(l)) : '') + '. Ficou o do outro.</div>'
      + choques.map(function (c) { return '<div style="border-top:1px solid var(--b1,#ddd);padding:9px 0"><div style="font-size:14px;font-weight:700;overflow-wrap:anywhere">' + esc(nomeItem(c.mapa, c.item)) + '</div><div style="font-size:13px;color:var(--t2,#444)">Ficou: <b>' + esc(numero(c.nuvem)) + '</b> · Você digitou: <b>' + esc(numero(c.meu)) + '</b></div></div>'; }).join('')
      + '<button type="button" style="width:100%;min-height:46px;margin-top:10px;border:none;border-radius:12px;background:#E8580A;color:#fff;font-size:15px;font-weight:800;font-family:inherit">Entendi, vou conferir</button></div>';
    f.querySelector('button').onclick = function () { f.remove(); };
    document.body.appendChild(f);
  }

  window.gnPend = { abrir: abrir, antes: antes, depois: depois, agendar: agendar, agora: agora, retrato: retrato, enviado: enviado,
    puxou: function (l) { return _leuTudo || !!_puxou[l]; }, leuTudo: function () { _leuTudo = true; }, tem: function (l) { return !!ler(l || loja); }, juntar: juntar };
  document.addEventListener('visibilitychange', function () { if (document.hidden) agora(); });
  window.addEventListener('pagehide', agora);
})();
