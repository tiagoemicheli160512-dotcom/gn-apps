/* ── AGENDA DE BANDAS do fim de semana: Painel › Visão geral — 28/12/2026 ──────────────────────
   Pedido do Tiago ("Pode criar o aviso da agenda de bandas"). O cover só é cobrado no Caixa em dia
   com banda na agenda (gn-caixa-cover.js); a agenda é importada uma vez por mês no Pedidos ›
   Trios / Bandas, e esquecer de importar apagava a cobrança sem ninguém perceber.

   De quinta a domingo, uma linha em "Precisa de você hoje" com as lojas sem banda cadastrada nos
   dias que faltam da semana (calcular, pura). Só cobra o dia da semana em que a loja costuma ter:
   COSTUME ou mais das últimas SEMANAS. Loja fechada no dia, Maglia e inativa fora; supervisor vê a rota dele.
   "Não vai ter banda" tira neste aparelho, só nesta semana. SÓ LÊ (gn_trios_agenda, 1x a cada 10 min).
   Teste: tests/e2e/e2e_painel_bandas.js. */
(function () {
  'use strict';
  var SEMANAS = 8, COSTUME = 4, VALE_MS = 10 * 60000, TENTA_MS = 2 * 60000, CHAVE = 'gn_painel_bandas_visto';
  var DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var css = '#_vgb-tela{position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:flex-end;justify-content:center}' +
    '#_vgb-tela .cx{background:var(--s2);border-radius:16px 16px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));width:100%;max-width:520px;max-height:86vh;overflow-y:auto;box-sizing:border-box}' +
    '#_vgb-tela h3{font-size:17px;font-weight:800;color:var(--t1);margin:0 0 3px}#_vgb-tela .ex{font-size:12.5px;color:var(--t3);line-height:1.45;margin-bottom:8px}' +
    '#_vgb-tela .lj{display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--b1)}#_vgb-tela .q{flex:1;min-width:0;font-size:14px;font-weight:800;color:var(--t1);line-height:1.3;overflow-wrap:anywhere}' +
    '#_vgb-tela .q small{display:block;font-size:12.5px;font-weight:600;color:#b45309;margin-top:2px}' +
    '#_vgb-tela button,#_vgb-tela a{display:block;box-sizing:border-box;width:100%;border-radius:22px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);padding:12px;font-family:inherit;font-weight:800;font-size:13px;text-align:center;text-decoration:none;cursor:pointer;margin-top:9px}' +
    '#_vgb-tela .lj button{width:auto;flex:none;margin:0;padding:10px 13px;font-size:12.5px}#_vgb-tela a{background:#1d4ed8;border-color:#1d4ed8;color:#fff;margin-top:14px}#_vgb-tela .z{background:#15803d;border-color:#15803d;color:#fff}';
  function esc(s) { return window.escapeHtml(String(s == null ? '' : s)); }
  function nomeLoja(k) { return (typeof LOJA_DISPLAY !== 'undefined' && LOJA_DISPLAY[k]) || k; }
  function isoDe(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function mais(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDe(d); }
  function dow(iso) { return new Date(iso + 'T12:00:00').getDay(); }
  function domingo(iso) { return mais(iso, (7 - dow(iso)) % 7); }
  function rot(iso) { return DIA[dow(iso)] + ' ' + iso.slice(8) + '/' + iso.slice(5, 7); }

  // rows [{loja: chave do Painel, data}]. Devolve [{k, dias:[iso]}]; segunda a quarta, nada.
  function calcular(rows, hoje, lojas, fechada) {
    var w = dow(hoje); if (w >= 1 && w <= 3) return [];
    var tem = {}; (rows || []).forEach(function (r) { if (r && r.loja) tem[r.loja + '|' + String(r.data).slice(0, 10)] = 1; });
    var fim = domingo(hoje);
    return lojas.filter(function (k) { return k !== 'MAGLIA'; }).map(function (k) {
      var dias = [];
      for (var d = hoje; d <= fim; d = mais(d, 1)) {
        if (tem[k + '|' + d] || fechada(d, k)) continue;
        var n = 0; for (var s = 1; s <= SEMANAS; s++) if (tem[k + '|' + mais(d, -7 * s)]) n++;
        if (n >= COSTUME) dias.push(d);
      }
      return { k: k, dias: dias };
    }).filter(function (l) { return l.dias.length; });
  }

  var cache = { rows: null, quando: 0, falhou: 0, dia: null, carregando: false };
  function carregar(hoje) {
    if (cache.carregando || typeof SB_URL === 'undefined') return;
    if (cache.rows && cache.dia === hoje && Date.now() - cache.quando < VALE_MS) return;
    if (cache.falhou && Date.now() - cache.falhou < TENTA_MS) return;
    cache.carregando = true;
    // ~20 linhas por semana: longe do corte de 1.000 do banco.
    var url = SB_URL + '/rest/v1/gn_trios_agenda?data=gte.' + mais(hoje, -7 * SEMANAS) + '&data=lte.' + domingo(hoje) + '&select=loja,data&order=data.asc,id.asc';
    Promise.resolve(window.gnFetchJson(url, { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, 'dash:agendaBandas', null)).then(function (rows) {
      cache.carregando = false;
      if (!Array.isArray(rows)) { cache.falhou = Date.now(); return; }
      cache = { rows: rows.map(function (r) { return { loja: _triosChaveDaLinha(r), data: r.data }; }), quando: Date.now(), falhou: 0, dia: hoje, carregando: false };
      var ds = document.getElementById('dash-section');
      if (ds && ds.style.display !== 'none' && ds.querySelector('.vg')) try { renderDashboard(); } catch (e) {}
    }).catch(function (e) { cache.carregando = false; cache.falhou = Date.now(); window.gnLogError && window.gnLogError('dash:agendaBandas', e); });
  }
  function visto(fim) { try { var v = JSON.parse(localStorage.getItem(CHAVE)) || {}; return v.fim === fim ? v : { fim: fim, lojas: {} }; } catch (e) { return { fim: fim, lojas: {} }; } }
  function lojasAgora() {
    var h = isoDe(new Date()), w = dow(h); if (w >= 1 && w <= 3) return [];
    carregar(h); if (!cache.rows) return [];
    var v = visto(domingo(h)).lojas || {};
    return calcular(cache.rows, h, LOJAS_LISTA, function (i, k) { return !!(window.gnLojaFechada && window.gnLojaFechada(i, k)); }).filter(function (l) { return !v[l.k]; });
  }
  function diasDe(ls) { var d = {}; ls.forEach(function (l) { l.dias.forEach(function (x) { d[x] = 1; }); }); return Object.keys(d).sort(); }
  function aviso() {
    var ls = lojasAgora(); if (!ls.length) return null;
    var dias = diasDe(ls).map(rot).join(' e ');
    return { g: 1, i: '🎵', ir: { bandas: true },
      t: ls.length === 1 ? nomeLoja(ls[0].k) + ': sem banda cadastrada' : ls.length + ' lojas sem banda cadastrada',
      d: dias + (ls.length > 1 ? ' · ' + ls.slice(0, 3).map(function (l) { return nomeLoja(l.k); }).join(', ') + (ls.length > 3 ? ' e mais ' + (ls.length - 3) : '') : '') + '. Sem banda na agenda, o Caixa não pede o cover.' };
  }
  function texto(ls) {
    return '*Agenda de bandas*\n\nEstas lojas ainda estão sem banda cadastrada:\n' + ls.map(function (l) { return '- ' + nomeLoja(l.k) + ': ' + l.dias.map(rot).join(' e '); }).join('\n') +
      '\n\nPor favor, cadastrar no app Pedidos, em Trios / Bandas. Se não vai ter banda, me avisa.';
  }
  function abrir() {
    var ls = lojasAgora(); if (!ls.length) return;
    if (!document.getElementById('gn-painel-bandas-css')) { var st = document.createElement('style'); st.id = 'gn-painel-bandas-css'; st.textContent = css; document.head.appendChild(st); }
    var tela = document.createElement('div'); tela.id = '_vgb-tela';
    tela.innerHTML = '<div class="cx"><h3>🎵 Sem banda cadastrada</h3><div class="ex">Dias em que a loja costuma ter banda e a agenda está vazia. Sem banda na agenda, o Caixa não pede o cover. Cadastre no app Pedidos, em Trios / Bandas.</div>' +
      ls.map(function (l) { return '<div class="lj" data-loja="' + esc(l.k) + '"><div class="q">' + esc(nomeLoja(l.k)) + '<small>' + l.dias.map(rot).join(' e ') + '</small></div><button type="button" data-ok="' + esc(l.k) + '">Não vai ter</button></div>'; }).join('') +
      '<a href="gn-pedidos.html">Abrir o app Pedidos</a><button type="button" class="z" data-zap>Cobrar pelo WhatsApp</button>' +
      (ls.length > 1 ? '<button type="button" data-todas>Nenhuma vai ter banda</button>' : '') + '<button type="button" data-fechar>Fechar</button></div>';
    function tirar(ks) {
      var v = visto(domingo(isoDe(new Date()))); ks.forEach(function (k) { v.lojas[k] = 1; });
      try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) {}
      ls = ls.filter(function (l) { return ks.indexOf(l.k) < 0; });
      [].slice.call(tela.querySelectorAll('.lj')).forEach(function (e) { if (ks.indexOf(e.getAttribute('data-loja')) >= 0) e.remove(); });
      try { renderDashboard(); } catch (e) {}
      if (!ls.length) fecharTelaSobreposta();
    }
    tela.addEventListener('click', function (e) {
      var o = e.target.closest('[data-ok]');
      if (o) { tirar([o.getAttribute('data-ok')]); return; }
      if (e.target.closest('[data-todas]')) { if (confirm('Nenhuma das ' + ls.length + ' lojas da lista vai ter banda até domingo?\n\nO aviso some neste aparelho só nesta semana.')) tirar(ls.map(function (l) { return l.k; })); return; }
      if (e.target.closest('[data-zap]')) { window.open('https://wa.me/?text=' + encodeURIComponent(texto(ls)), '_blank'); return; }
      if (e.target === tela || e.target.closest('[data-fechar]')) fecharTelaSobreposta();
    });
    document.body.appendChild(tela); _registrarTelaSobreposta(tela);
  }
  window.gnPainelBandas = { calcular: calcular, aviso: aviso, abrir: abrir, texto: texto };
})();
