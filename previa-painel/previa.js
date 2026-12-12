/* ── PRÉVIA DO PAINEL DE GESTÃO — sem banco, dados de exemplo ─────────────────────────
   Este arquivo só existe na prévia (pasta previa-painel/, projeto separado no Vercel).
   Ele roda ANTES de tudo no <head> da cópia do gn-home.html e:
     1. cria uma sessão falsa de mestre (só neste endereço; não é a do app de verdade);
     2. corta TODA chamada de rede que não seja arquivo da própria prévia ou o jsPDF —
        nada sai daqui pro Supabase (o endereço do banco já foi trocado por um que não
        existe na cópia; isto é a segunda tranca);
     3. responde com dados de exemplo o faturamento por loja e dia, as metas e o
        checklist de hoje. O resto volta vazio.                                          */
(function () {
  'use strict';
  var HOST_FALSO = 'previa-sem-banco.invalid';

  try {
    localStorage.setItem('gn_session_v1', JSON.stringify({
      id: 0, nome: 'Tiago (prévia)', loja: 'GERAL', cargo: 'mestre',
      permissoes: { master: true }, ts: Date.now()
    }));
    localStorage.removeItem('gn_home_loja');
    // Guia de novidades e avisos de primeira vez não atrapalham a comparação.
    localStorage.setItem('gn_guia_aviso_visto', '1');
  } catch (e) {}

  // ── Dados de exemplo ────────────────────────────────────────────────────────────
  // Venda média por dia (R$) de cada loja — números inventados, só pra encher a tela.
  var BASE = {
    'Bangu': 21500, 'Caxias': 17800, 'São Gonçalo': 15200, 'Norte Shopping': 24800,
    'Boulevard': 19600, 'Rancho': 12900, 'Pedreira': 11400, 'Nova América': 22300,
    'Campo Grande': 13700, 'Itaquera': 18900, 'Guarulhos': 16100, 'Maglia': 8200
  };
  var META_MES = {
    'BANGU': 680000, 'CAXIAS': 560000, 'SÃO GONÇALO': 470000, 'NORTE SHOPPING': 720000,
    'BOULEVARD': 600000, 'RANCHO': 400000, 'PEDREIRA': 360000, 'NOVA AMERICA': 650000,
    'CAMPO GRANDE': 430000, 'ITAQUERA': 580000, 'GUARULHOS': 520000
  };
  var PESO_DIA = [1.55, 0.72, 0.78, 0.82, 0.9, 1.15, 1.6]; // dom..sáb
  function ruido(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return 0.85 + ((Math.abs(h) % 1000) / 1000) * 0.3; }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hojeIso() { return iso(new Date()); }
  function datas(de, ate) {
    var out = [], d = new Date(de + 'T12:00:00'), fim = new Date(ate + 'T12:00:00');
    while (d <= fim && out.length < 400) { out.push(iso(d)); d.setDate(d.getDate() + 1); }
    return out;
  }
  function vendas(qs) {
    var de = null, ate = null, eq = null;
    qs.getAll('data_operacao').forEach(function (v) {
      if (v.indexOf('gte.') === 0) de = v.slice(4);
      else if (v.indexOf('lte.') === 0) ate = v.slice(4);
      else if (v.indexOf('eq.') === 0) eq = v.slice(3);
    });
    if (eq) { de = eq; ate = eq; }
    if (!de || !ate) return [];
    var hoje = hojeIso(), rows = [];
    datas(de, ate).forEach(function (dt) {
      if (dt >= hoje) return;                // venda do dia só chega no fechamento
      var dow = new Date(dt + 'T12:00:00').getDay();
      Object.keys(BASE).forEach(function (loja) {
        var v = BASE[loja] * PESO_DIA[dow] * ruido(loja + dt);
        rows.push({ loja: loja, data_operacao: dt, venda_salao: Math.round(v * 0.82), venda_delivery: Math.round(v * 0.18) });
      });
    });
    return rows;
  }
  function responder(url, init) {
    var u; try { u = new URL(url); } catch (e) { return json([]); }
    var tabela = u.pathname.replace(/^\/rest\/v1\//, '');
    var sel = u.searchParams.get('select') || '';
    var metodo = ((init && init.method) || 'GET').toUpperCase();
    if (metodo !== 'GET' && metodo !== 'HEAD') return json([], 201);   // gravação: finge que gravou, nada sai
    if (tabela === 'checklist_diario' && sel.indexOf('venda_salao') >= 0) return json(vendas(u.searchParams));
    if (tabela === 'checklist_diario' && sel === 'loja') {
      return json(['Bangu', 'Caxias', 'Norte Shopping', 'Boulevard', 'Pedreira', 'Nova América', 'Itaquera', 'Guarulhos'].map(function (l) { return { loja: l }; }));
    }
    if (tabela === 'gn_metas_lojas') return json(Object.keys(META_MES).map(function (k) { return { loja: k, meta_mensal: META_MES[k], atualizado_por: 'Tiago', atualizado_em: '2026-12-01T12:00:00Z' }; }));
    return json([]);
  }
  function json(obj, status) {
    return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/0' } });
  }

  // ── Tranca de rede ───────────────────────────────────────────────────────────────
  var fetchReal = window.fetch.bind(window);
  function liberado(url) {
    try {
      var u = new URL(url, location.href);
      if (u.origin === location.origin) return !/\/api\//.test(u.pathname);
      return u.hostname === 'cdn.jsdelivr.net' || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
    } catch (e) { return false; }
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || String(input);
    if (url.indexOf(HOST_FALSO) >= 0) return Promise.resolve(responder(url, init));
    if (!liberado(url)) return Promise.resolve(json([]));
    return fetchReal(input, init);
  };
  var XHR = window.XMLHttpRequest;
  if (XHR) {
    var abrir = XHR.prototype.open, enviar = XHR.prototype.send;
    XHR.prototype.open = function (m, url) { this.__previaBloq = !liberado(url); return abrir.apply(this, arguments); };
    XHR.prototype.send = function () { if (this.__previaBloq) return; return enviar.apply(this, arguments); };
  }
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return true; };
  window.WebSocket = function () { throw new Error('prévia sem rede'); };
  window.EventSource = function () { throw new Error('prévia sem rede'); };
  try {
    if (navigator.serviceWorker) {
      Object.defineProperty(navigator, 'serviceWorker', { value: {
        register: function () { return new Promise(function () {}); },
        ready: new Promise(function () {}),
        getRegistrations: function () { return Promise.resolve([]); },
        addEventListener: function () {}, controller: null
      }, configurable: true });
    }
  } catch (e) {}
  // Notificação do navegador: a prévia não pede.
  try { if (window.Notification) window.Notification.requestPermission = function () { return Promise.resolve('denied'); }; } catch (e) {}
})();
