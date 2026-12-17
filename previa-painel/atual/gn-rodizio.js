/* ── Rodízio: trava do desconto de carne de sol ─────────────────────────────────────────
   "Estamos pra encerrar o rodízio, tem como colocar uma opção pra travar o desconto do
    rodízio. Pois assim que acabar tenho como travar." (04/12/2026)

   Cada rodízio lançado no fechamento de caixa desconta 250 g de carne de sol (Carnes,
   Acompanhamento e Estoque). Quando o rodízio acaba, o mestre trava: a partir da data
   escolhida, nenhum rodízio desconta carne de sol — mesmo que alguém ainda lance rodízio
   no caixa. Dia ANTES da data continua descontando (o histórico não muda).

   Fonte: gn_rodizio_config (linha única; sem linha ou encerrado_desde null = rodízio ativo).
   Grava só pela RPC gn_rodizio_encerrar (nome + senha de mestre, conferidos no banco).
   Se a leitura falhar, nada é travado e `erro: true` avisa a tela. */
(function () {
  var cache = null, cacheEm = 0, TTL = 60000;
  function H() { return { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY }; }

  function carregar(forcar) {
    if (!forcar && cache && Date.now() - cacheEm < TTL) return Promise.resolve(cache);
    if (!window.GN_SB_URL || typeof fetch !== 'function') return Promise.resolve({ encerrado_desde: null, erro: true });
    return fetch(window.GN_SB_URL + '/rest/v1/gn_rodizio_config?id=eq.1&select=encerrado_desde,alterado_por,alterado_em', { headers: H() })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        if (!Array.isArray(rows)) return { encerrado_desde: null, erro: true };
        var x = rows[0] || {};
        cache = { encerrado_desde: x.encerrado_desde ? String(x.encerrado_desde).slice(0, 10) : null, alterado_por: x.alterado_por || null, alterado_em: x.alterado_em || null };
        cacheEm = Date.now();
        return cache;
      })
      .catch(function () { return { encerrado_desde: null, erro: true }; });
  }

  // O rodízio daquele dia desconta carne de sol?
  function conta(dataISO, cfg) {
    var d = cfg && cfg.encerrado_desde;
    return !d || String(dataISO).slice(0, 10) < d;
  }
  // Linhas do gn_caixa_fechamento sem o rodízio dos dias travados (o resto da linha fica).
  function filtrar(rows, cfg) {
    if (!Array.isArray(rows) || !cfg || !cfg.encerrado_desde) return rows;
    return rows.map(function (r) {
      if (conta(r.data, cfg)) return r;
      var c = {}; Object.keys(r).forEach(function (k) { c[k] = r[k]; });
      c.rodizio_inteira = null; c.rodizio_meia = null;
      return c;
    });
  }

  function encerrar(nome, senha, desde) {
    var h = H(); h['Content-Type'] = 'application/json';
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_rodizio_encerrar', {
      method: 'POST', headers: h, body: JSON.stringify({ p_nome: nome, p_senha: senha, p_desde: desde || null })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) {
        if (!r.ok) throw new Error((b && (b.message || b.hint)) || ('HTTP ' + r.status));
        cache = null;
        return b;
      });
    });
  }

  window.gnRodizio = { carregar: carregar, conta: conta, filtrar: filtrar, encerrar: encerrar, _limpar: function () { cache = null; } };
})();
