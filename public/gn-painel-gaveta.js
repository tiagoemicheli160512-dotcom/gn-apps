/* ── Painel › "Precisa de você hoje": sobra ou falta de dinheiro no caixa ─────────────────
   Pedido do Tiago (29/12/2026). Caixa fechado dos últimos 7 dias com diferença de R$ 20 ou mais: loja, valor,
   motivo que a loja escreveu e quem fechou. O valor e o motivo são gravados no fechamento (gn-caixa-gaveta.js);
   caixa fechado antes disso não tem o número e não aparece. SÓ LEITURA, uma linha só. "Já conferi" vale neste
   aparelho; fechou de novo com outro valor, volta a avisar. Maglia e loja inativa fora (LOJAS_LISTA).
   Teste: tests/e2e/e2e_painel_gaveta.js. */
(function () {
  'use strict';
  var LIMITE = 20, DIAS = 7, VALE_MS = 10 * 60000, TENTA_MS = 2 * 60000, CHAVE = 'gn_painel_gaveta_visto';
  function p2(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function maisDias(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function dm(s) { return String(s || '').slice(8, 10) + '/' + String(s || '').slice(5, 7); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function nome(k) { return (typeof LOJA_DISPLAY !== 'undefined' && LOJA_DISPLAY[k]) || k; }
  function chave(x) { return x.id + '|' + x.v; }
  function calcular(rows, lojas, visto) {
    visto = visto || {};
    return (rows || []).map(function (f) { return { id: f.id, k: f.loja, data: f.data, turno: f.turno === 'DIA' ? 'dia' : 'noite', v: Math.round((parseFloat(f.dif_caixa) || 0) * 100) / 100, motivo: f.dif_motivo || '', por: f.fechado_por || f.operador || '' }; })
      .filter(function (x) { return Math.abs(x.v) >= LIMITE && x.k !== 'MAGLIA' && lojas.indexOf(x.k) >= 0 && !visto[chave(x)]; })
      .sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
  }
  var c = novo();
  function novo() { return { rows: null, quando: 0, falhou: 0, dia: '', no: false }; }
  function ler() { try { var o = JSON.parse(localStorage.getItem(CHAVE) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function marcar(x, hoje) {
    var o = ler(), n = {}; Object.keys(o).forEach(function (k) { if (o[k] >= maisDias(hoje, -DIAS - 3)) n[k] = o[k]; });
    n[chave(x)] = hoje; try { localStorage.setItem(CHAVE, JSON.stringify(n)); } catch (e) {}
  }
  function redesenhar() {
    var ds = document.getElementById('dash-section');
    if (!ds || ds.style.display === 'none' || !ds.querySelector('.vg')) return;
    try { renderDashboard(); } catch (e) {}
  }
  function carregar(hoje) {
    if (c.no || typeof window.gnFetchJson !== 'function' || typeof SB_URL === 'undefined') return;
    if (c.rows && c.dia === hoje && Date.now() - c.quando < VALE_MS) return;
    if (c.falhou && Date.now() - c.falhou < TENTA_MS) return;
    c.no = true;
    Promise.resolve(window.gnFetchJson(SB_URL + '/rest/v1/gn_caixa_fechamento?data=gte.' + maisDias(hoje, -DIAS) + '&status=eq.FECHADO&or=(dif_caixa.gte.' + LIMITE + ',dif_caixa.lte.-' + LIMITE + ')&select=id,loja,data,turno,dif_caixa,dif_motivo,fechado_por,operador&order=data.desc',
      { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, 'dash:gaveta', null)).then(function (rows) {
      c.no = false;
      if (!Array.isArray(rows)) { c.falhou = Date.now(); redesenhar(); return; }
      c.rows = rows.map(function (f) { return Object.assign({}, f, { loja: _normLoja(f.loja) }); });
      c.quando = Date.now(); c.dia = hoje; c.falhou = 0; redesenhar();
    }).catch(function (e) { c.no = false; c.falhou = Date.now(); window.gnLogError && window.gnLogError('dash:gaveta', e); });
  }
  function agora() { var h = iso(new Date()); carregar(h); return c.rows ? calcular(c.rows, LOJAS_LISTA, ler()) : []; }
  function frase(x) { return (x.v > 0 ? 'sobrou ' : 'faltou ') + brl(x.v); }
  function aviso() {
    var l = agora(); if (!l.length) return null;
    var x = l[0];
    return { g: 1, i: '💵', ir: { gaveta: true },
      t: l.length === 1 ? nome(x.k) + ': ' + frase(x) + ' no caixa de ' + dm(x.data) : 'Dinheiro não bateu em ' + l.length + ' caixas',
      d: l.length === 1 ? (x.motivo ? '“' + x.motivo + '” · ' : '') + 'fechado por ' + (x.por || '—')
        : l.slice(0, 3).map(function (y) { return nome(y.k) + ' ' + frase(y) + ' em ' + dm(y.data); }).join(' · ') + (l.length > 3 ? ' e mais ' + (l.length - 3) : '') };
  }
  function abrir() {
    var l = agora(); if (!l.length) return;
    var v = document.getElementById('_vgg-tela'); if (v) v.remove();
    var t = document.createElement('div'); t.id = '_vgg-tela';
    t.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
    var bt = 'display:block;width:100%;min-height:46px;border-radius:12px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);padding:11px;font:inherit;font-size:14px;font-weight:800;cursor:pointer;margin-top:10px';
    t.innerHTML = '<div style="background:var(--s2);color:var(--t1);border-radius:16px 16px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));width:100%;max-width:520px;max-height:86vh;overflow-y:auto;box-sizing:border-box">' +
      '<div style="font-size:18px;font-weight:800">💵 Dinheiro que não bateu</div><div style="font-size:13px;color:var(--t3);line-height:1.45;margin:3px 0 12px">Caixas fechados nos últimos ' + DIAS + ' dias com R$ ' + LIMITE + ' ou mais de diferença entre o dinheiro contado e o que devia ter.</div>' +
      l.map(function (x, i) {
        return '<div class="vgg-lj" style="border:1px solid var(--b1);border-radius:14px;padding:12px 13px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:10px;font-size:15.5px;font-weight:800"><span>' + esc(nome(x.k)) + '</span><span style="white-space:nowrap;color:' + (x.v > 0 ? 'var(--t1)' : 'var(--txt-red)') + '">' + frase(x) + '</span></div>' +
          '<div style="font-size:13px;color:var(--t3);margin-top:2px">' + dm(x.data) + ', caixa ' + (x.turno === 'dia' ? 'do dia' : 'da noite') + ' · fechado por ' + (esc(x.por) || '—') + '</div>' +
          '<div style="font-size:14px;line-height:1.45;margin-top:7px;overflow-wrap:anywhere">' + (x.motivo ? '“' + esc(x.motivo) + '”' : 'Sem motivo escrito.') + '</div>' +
          '<button type="button" data-ok="' + i + '" style="' + bt + '">Já conferi</button></div>'; }).join('') +
      '<button type="button" data-fechar style="' + bt + '">Fechar</button></div>';
    t.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ok]');
      if (b) { marcar(l[+b.getAttribute('data-ok')], iso(new Date())); b.closest('.vgg-lj').remove(); try { renderDashboard(); } catch (x) {} if (!t.querySelector('.vgg-lj')) fecharTelaSobreposta(); return; }
      if (e.target === t || e.target.closest('[data-fechar]')) fecharTelaSobreposta();
    });
    document.body.appendChild(t);
    _registrarTelaSobreposta(t);
  }
  window.gnPainelGaveta = { calcular: calcular, aviso: aviso, abrir: abrir, falhou: function () { return !c.rows && !!c.falhou; }, _zerar: function () { c = novo(); } };
})();
