// ─── ENTREGA SEM CONFIRMAR — TRAVA EM TODOS OS APPS (gerente e sub) ──────────────────────
// 10/12/2026 — "Tem que cobrar Itaquera sim, pois se não tá fazendo tem que fazer."
//
// A trava de Entrega (prazo até a sexta da semana seguinte, 26/11/2026) existia só DENTRO do
// app Lojas. Na Itaquera quase ninguém abre o Lojas: em 21 dias o estoquista abriu uma vez
// (30/11, quando a trava pegou) e marcou 105 itens como "não chegou" em 16 minutos; gerente e
// subs só usam Home, Caixa e Desperdício. Mesmo buraco que a trava de nota fiscal tinha na
// Caxias — e a mesma saída (gn-nf-acesso.js): a regra do Lojas fecha também os OUTROS apps
// pra gerente e sub, que têm a aba Entrega e podem confirmar.
//
// Regra (a MESMA de _entregaPrazoVencido no gn-lojas.html): provisão AGUARDANDO, sem pedido de
// exclusão, com data prevista (ou fim do período) desde DESDE, cuja sexta da semana SEGUINTE
// já passou. Resolve dizendo no Lojas › Entrega se chegou, chegou em parte ou não chegou.
// Começa a fechar em COMECA (segunda) — antes disso nada fecha.
//
// Falha aberto: sem sessão, sem rede, qualquer dúvida → passa. Maglia fora (não citada).
// Loja inativa fora (não cobra quem não opera).
(function () {
  'use strict';

  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';

  var DESDE = '2026-11-16';               // ENTREGA_PRAZO_DESDE do Lojas
  var COMECA = '2026-12-14';              // primeiro dia em que fecha os outros apps
  var CARGOS = ['gerente', 'sub_gerente', 'subgerente'];
  var LOJAS_FORA = ['MAGLIA', 'GERAL'];
  var CACHE_KEY = 'gn_entregaacesso_cache';
  var CACHE_MS = 5 * 60 * 1000;           // só o LIBERADO é cacheado

  function _log(ctx, e) { try { if (window.gnLogError) window.gnLogError(ctx, e); else console.error('[GN:' + ctx + ']', e); } catch (_) {} }
  function _iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function _addDias(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return _iso(d); }
  function _dm(i) { return String(i).slice(8, 10) + '/' + String(i).slice(5, 7); }

  // Sexta da semana seguinte à data prevista (a do fim do período, quando há período).
  // Loja fechada nessa sexta (Natal, Ano Novo): o prazo passa pro próximo dia aberto — o último dia
  // pra confirmar não pode cair num dia sem ninguém na loja. Sem a loja, vale a sexta.
  function prazoSexta(p, loja) {
    var ref = p && (p.data_entrega_fim || p.data_entrega);
    if (!ref) return null;
    var d = new Date(String(ref).slice(0, 10) + 'T12:00:00');
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 11);
    var s = _iso(d);
    try { if (loja && window.gnLojaFechada && window.gnLojaFechada(s, loja)) s = window.gnProximoDiaAberto(s, loja) || s; } catch (_) {}
    return s;
  }
  function vencida(p, hojeISO, loja) {
    var ref = p && (p.data_entrega_fim || p.data_entrega);
    if (!ref || String(ref).slice(0, 10) < DESDE || p.exclusao_solicitada_em) return false;
    var s = prazoSexta(p, loja);
    return !!s && hojeISO > s;
  }
  function _lojaInfo(loja) {
    try { return window.gnLojaPorChave ? window.gnLojaPorChave(loja) : null; } catch (_) { return null; }
  }

  // Itens vencidos da loja. [] = nada; null = não deu pra ler (não trava).
  function calcular(lojaKey, opts) {
    opts = opts || {};
    try {
      var info = _lojaInfo(lojaKey);
      if (info && info.inativa) return Promise.resolve([]);
      var uk = String(info && info.userKey ? info.userKey : lojaKey).toUpperCase();
      if (LOJAS_FORA.indexOf(uk) >= 0) return Promise.resolve([]);
      var slug = info && info.lojaSlug ? info.lojaSlug : uk.toLowerCase().replace(/ /g, '_');
      var hoje = _iso(new Date(opts.hoje || new Date()));
      var url = SB_URL + '/rest/v1/gn_provisoes?loja_slug=eq.' + encodeURIComponent(slug) +
        '&status=eq.AGUARDANDO&exclusao_solicitada_em=is.null&data_entrega=gte.' + _addDias(DESDE, -31) +
        '&select=id,fornecedor,data_entrega,data_entrega_fim,valor_previsto,exclusao_solicitada_em';
      return fetch(url, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (rows) {
          if (!Array.isArray(rows)) return null;
          var chave = info && info.userKey ? info.userKey : lojaKey;
          var filtra = function () { return rows.filter(function (p) { return vencida(p, hoje, chave); }); };
          // Só quem travaria espera a leitura dos dias fechados.
          if (!filtra().length || !window.gnLojasFechadasPronto) return filtra();
          return window.gnLojasFechadasPronto().then(filtra, filtra);
        }).catch(function (e) { _log('entregaAcesso:calcular', e); return null; });
    } catch (e) { _log('entregaAcesso:calcular', e); return Promise.resolve(null); }
  }
  // Agrupa por fornecedor + data prevista (um pedido), mais antigo primeiro.
  function agrupar(itens, loja) {
    var g = {};
    (itens || []).forEach(function (p) {
      var data = String(p.data_entrega_fim || p.data_entrega).slice(0, 10);
      var forn = String(p.fornecedor || 'Sem fornecedor').trim();
      var k = data + '|' + forn;
      if (!g[k]) g[k] = { data: data, fornecedor: forn, itens: 0, valor: 0, prazo: prazoSexta(p, loja) };
      g[k].itens++; g[k].valor += Number(p.valor_previsto) || 0;
    });
    return Object.keys(g).map(function (k) { return g[k]; })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : a.fornecedor < b.fornecedor ? -1 : 1; });
  }
  function valendo(hoje) { return _iso(new Date(hoje || new Date())) >= COMECA; }

  window.gnEntregaAcesso = { DESDE: DESDE, COMECA: COMECA, CARGOS: CARGOS, prazoSexta: prazoSexta, vencida: vencida,
    calcular: calcular, agrupar: agrupar, valendo: valendo };

  // ── A trava dos apps (menos o Lojas, que tem a dele) ─────────────────────────────────
  var _ss = document.currentScript && document.currentScript.getAttribute('data-sessao');
  var SESS_KEY = _ss || 'gn_session_v1', TTL = 43200000;
  function _lerSessao() {
    try {
      var s = JSON.parse(localStorage.getItem(SESS_KEY) || 'null');
      if (!s || !s.ts || Date.now() - s.ts > TTL) return null;
      if (s.id) return s;
      if (s.user && s.user.id) return { id: s.user.id, nome: s.user.nome, loja: s.user.loja, cargo: s.user.cargo, ts: s.ts };
      return null;
    } catch (_) { return null; }
  }
  function _app() { return String(location.pathname || ''); }
  function _ehLojas(app) { return app.indexOf('gn-lojas.html') >= 0 || /gn-lojas$/.test(app); }
  function _cacheOk(chave) {
    try { var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return !!(c && c.chave === chave && Date.now() - c.ts < CACHE_MS); } catch (_) { return false; }
  }
  function _cacheGravar(chave) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ chave: chave, ts: Date.now() })); } catch (_) {} }
  function _cacheLimpar() { try { localStorage.removeItem(CACHE_KEY); } catch (_) {} }

  function verificar(sess, opts) {
    opts = opts || {};
    var livre = { bloqueado: false };
    try {
      if (!sess || !sess.loja) return Promise.resolve(livre);
      var app = opts.app != null ? opts.app : _app();
      if (_ehLojas(app)) return Promise.resolve(livre);
      if (CARGOS.indexOf(String(sess.cargo || '').toLowerCase()) < 0) return Promise.resolve(livre);
      var loja = String(sess.loja).toUpperCase();
      if (LOJAS_FORA.indexOf(loja) >= 0) return Promise.resolve(livre);
      var hoje = opts.hoje || new Date();
      if (!valendo(hoje)) return Promise.resolve(livre);
      var chave = [sess.id, loja, _iso(new Date(hoje))].join('|');
      if (!opts.semCache && _cacheOk(chave)) return Promise.resolve(livre);
      return calcular(sess.loja, { hoje: hoje }).then(function (itens) {
        if (itens === null) return livre;   // não deu pra ler: não trava
        if (window.gnTravasRegistro) window.gnTravasRegistro('entrega_acesso', sess.loja, ['entrega'],
          itens.length ? [{ tipo: 'entrega', detalhe: itens.length + ' item(ns) sem confirmar' }] : []);
        if (!itens.length) { _cacheGravar(chave); return livre; }
        _cacheLimpar();
        return { bloqueado: true, itens: itens, grupos: agrupar(itens, sess.loja) };
      }).catch(function (e) { _log('entregaAcesso:verificar', e); return livre; });
    } catch (e) { _log('entregaAcesso:verificar', e); return Promise.resolve(livre); }
  }

  var _overlay = null;
  function _rs(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function _esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mostrar(sess, r) {
    if (window.gnCaixaLivreDeTravas && window.gnCaixaLivreDeTravas(sess)) { fechar(); return; }   // Caixa não trava gerente/sub (gn-travas-registro.js)
    fechar();
    var el = document.createElement('div');
    el.id = 'gn-entrega-bloqueio';
    el.setAttribute('style', 'position:fixed;inset:0;z-index:2147483641;background:#7c2d12;color:#fff;' +
      'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-y:auto;padding:22px 18px;box-sizing:border-box');
    var grupos = r.grupos || [], n = (r.itens || []).length;
    var linhas = grupos.slice(0, 12).map(function (g) {
      return '<div class="gn-entrega-grupo" style="font-size:12px;opacity:.95;margin-top:5px">' + _esc(g.fornecedor) + ' · prevista ' + _dm(g.data) +
        ' · ' + g.itens + ' ite' + (g.itens > 1 ? 'ns' : 'm') + (g.valor ? ' · ' + _rs(g.valor) : '') + ' · prazo era ' + _dm(g.prazo) + '</div>';
    }).join('') + (grupos.length > 12 ? '<div style="font-size:12px;opacity:.8;margin-top:5px">+ ' + (grupos.length - 12) + ' pedido(s) — lista completa no app Lojas › Entrega</div>' : '');
    el.innerHTML = '<div style="max-width:520px;margin:0 auto">' +
      '<div style="font-size:40px;line-height:1">🚚</div>' +
      '<div style="font-size:19px;font-weight:800;margin-top:8px">Entregas sem confirmar</div>' +
      '<div style="font-size:13px;line-height:1.5;margin-top:8px;opacity:.95"><b>' + n + ' ite' + (n > 1 ? 'ns' : 'm') + '</b> de pedido passaram do prazo ' +
        '(a sexta da semana seguinte à entrega) sem ninguém dizer no app se chegou. Até confirmar, os apps ficam fechados pra gerente e sub. ' +
        'Abra o app <b>Lojas › Entrega</b> e marque cada item: <b>chegou</b>, <b>chegou em parte</b> ou <b>não chegou</b>.</div>' +
      '<div style="background:rgba(0,0,0,.22);border-radius:12px;padding:11px 13px;margin-top:12px">' + linhas + '</div>' +
      '<div style="font-size:12px;line-height:1.5;margin-top:10px;opacity:.9">⚠️ Marcar "não chegou" no que chegou não resolve: a mercadoria fica fora do estoque, a nota cobra depois e o Painel mostra a loja que marca "não chegou" fora do normal.</div>' +
      '<button id="gn-entrega-abrir" style="width:100%;margin-top:14px;background:#fff;color:#7c2d12;border:none;border-radius:12px;padding:13px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit">🚚 Confirmar no app Lojas</button>' +
      (window.gnTravaVideoHtml ? window.gnTravaVideoHtml('entrega') : '') +
      '<button id="gn-entrega-rever" style="width:100%;margin-top:8px;background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5);border-radius:12px;padding:11px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">Já confirmei — verificar de novo</button>' +
      window.gnTravaSairHtml() +
      '<div style="font-size:11px;opacity:.75;margin-top:12px;line-height:1.5">Supervisão e Master não são bloqueados.</div>' +
    '</div>';
    el.querySelector('#gn-entrega-abrir').onclick = function () { location.href = 'gn-lojas.html?tab=entrega'; };
    var rev = el.querySelector('#gn-entrega-rever');
    rev.onclick = function () {
      rev.disabled = true; rev.textContent = 'Verificando…';
      _cacheLimpar();
      verificar(sess, { semCache: true }).then(function (x) { if (!x.bloqueado) fechar(); else mostrar(sess, x); });
    };
    document.body.appendChild(el);
    _overlay = el;
  }
  function fechar() { if (_overlay) { _overlay.remove(); _overlay = null; } }
  window.gnEntregaAcesso.verificar = verificar;
  window.gnEntregaAcesso.mostrar = mostrar;
  window.gnEntregaAcesso.fechar = fechar;

  // ── PORTAS DE SAÍDA ENTRE TRAVAS (11/12/2026) ──────────────────────────────
  // Cada trava deixa aberto o app onde ela se resolve (a "porta"): validade e utensílios →
  // Check-list; nota fiscal e entrega → Lojas; validação da semana → Página Inicial. Com DUAS
  // travas ativas uma cobria a porta da outra e a loja ficava presa num laço (Itaquera,
  // 11/12: validade vencida mandava pro Check-list, a NF fechava o Check-list e mandava pro
  // Lojas, a validade fechava o Lojas e mandava de volta). Regra: uma trava NÃO cobre o app
  // que é a porta de outra trava ATIVA agora. Os outros apps continuam fechados. Cada trava
  // se registra em window.gnTravasPortas[nome](app, sess) → Promise<bool> ("este app é a
  // minha porta e eu estou travando"); gnPortaDeOutraTrava pergunta a todas menos a própria.
  // Falha aberto: erro de uma porta conta como "não é porta" (a trava cobre, como antes).
  window.gnTravasPortas = window.gnTravasPortas || {};
  if (!window.gnPortaDeOutraTrava) window.gnPortaDeOutraTrava = function (nome, sess, app) {
    var P = window.gnTravasPortas || {};
    var ks = Object.keys(P).filter(function (k) { return k !== nome; });
    return Promise.all(ks.map(function (k) {
      try { return Promise.resolve(P[k](String(app || ''), sess)).then(function (v) { return !!v; }, function () { return false; }); }
      catch (_) { return false; }
    })).then(function (a) { return a.some(Boolean); });
  };
  // "Sair da conta" em toda tela de trava (11/12/2026): o mestre entrou com o login do gerente
  // da Itaquera pra ver a trava e ficou preso — só a tela da escala tinha o botão. Qualquer
  // botão com data-gn-sair apaga a sessão e recarrega (o app volta pra tela de entrar).
  if (!window.gnTravaSairHtml) {
    window.gnTravaSairHtml = function (cor) {
      return '<button data-gn-sair="1" onclick="window.gnTravaSair&&window.gnTravaSair()" style="width:100%;margin-top:8px;background:none;border:none;padding:8px;' +
        'font-size:12px;font-weight:700;color:' + (cor || 'rgba(255,255,255,.7)') + ';cursor:pointer;font-family:inherit;text-decoration:underline">' +
        'Sair da conta (entrar com outro usuário)</button>';
    };
    // Ligado no próprio botão (onclick): a tela da trava pode ser redesenhada no meio do toque e um
    // botão já fora da página não leva o clique até o document.
    window.gnTravaSair = function () {
      try { ['gn_session_v1', 'gn_comandas_session_v1'].forEach(function (k) { localStorage.removeItem(k); }); } catch (_) {}
      location.reload();
    };
  }
  // Porta da entrega: o Lojas, enquanto houver entrega vencida sem resposta.
  window.gnTravasPortas.entrega = function (app, sess) {
    if (!_ehLojas(app)) return Promise.resolve(false);
    return verificar(sess, { app: '' }).then(function (r) { return !!(r && r.bloqueado); });
  };

  function _rodada(forcar) {
    var sess = _lerSessao();
    if (!sess) { fechar(); return; }
    verificar(sess, forcar ? { semCache: true } : {}).then(function (r) {
      if (!r.bloqueado) { fechar(); return; }
      window.gnPortaDeOutraTrava('entrega', sess, _app()).then(function (porta) { if (porta) fechar(); else mostrar(sess, r); });
    });
  }
  function _iniciar() {
    if (_ehLojas(_app())) return;   // o Lojas tem a trava dele (_atualizarTravaEntregas)
    _rodada();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) _rodada(true); });
    setInterval(function () { _rodada(!!_overlay); }, 5 * 60 * 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniciar);
  else _iniciar();
})();
