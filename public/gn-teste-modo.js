// ─── TESTAR TRAVAS — o motor (24/12/2026) ─────────────────────────────────────────────────
// "Como faço pra eu poder ter esse acesso e testar. Pois pra mim também não aparece. Seria
//  interessante ter algo que eu pudesse testar, quando fosse algo de travas, pois eu não consigo ver."
//
// As travas liberam o mestre, então ele nunca vê a tela que a loja vê. A gn-testar-travas.html abre o
// app DE VERDADE num quadro (iframe), como se fosse o gerente da loja escolhida, no dia e hora
// escolhidos, com os dados reais — e NADA é gravado.
//
// Cada app tem, na 1ª linha do <head>, um trecho que só age dentro desse quadro: chama
// parent.__gnTeste.iniciar(window) ANTES de qualquer outro script. Fora do teste não faz nada (nem
// baixa este arquivo). `iniciar` troca, só dentro do quadro:
//  · localStorage/sessionStorage por uma cópia em memória (guardada na página de fora, pra durar de um
//    app pro outro): o aparelho do mestre não ganha "já confirmado", "liberado hoje" nem sessão;
//  · fetch: leitura passa; QUALQUER gravação (POST/PATCH/PUT/DELETE, função do banco que não seja só
//    leitura, /api/) não sai do aparelho e recebe uma resposta de mentira;
//  · o relógio, pro dia escolhido; WebSocket e janela nova, desligados.
// Se algo aqui falhar, a página do quadro fica em branco: nunca roda sem a proteção.
(function (raiz) {
  'use strict';
  // Só as funções marcadas STABLE/IMMUTABLE no banco: o Postgres não deixa essas gravarem.
  var SO_LEITURA = ['gn_nf_tokens', 'gn_historico_listar', 'gn_caixa_reabertos', 'gn_conferencia_listar', 'gn_alerta_diario_listar', 'gn_alerta_diario_respondido', 'gn_caixa_bandeiras_dif', 'gn_cartoes_ativos', 'gn_custo_merc', 'gn_efeito_notas', 'gn_efeito_travas',
    'gn_compras_fora_listar', 'gn_entrega_devolvidas', 'gn_entrega_falta_regra', 'gn_entrega_forn_nota', 'gn_entrega_nao_chegou', 'gn_entrega_preco_ref',
    'gn_estoque_entradas_lojas', 'gn_estoque_minimo_dados', 'gn_lojas_leve', 'gn_manut_chamados', 'gn_nf_notas_faltando', 'gn_nf_semana', 'gn_nf_semana_notas',
    'gn_nf_semana_notas_situacao', 'gn_nota_cnpj_fornecedores', 'gn_notas_fotos_loja', 'gn_venda_dias', 'gn_venda_inicio', 'gn_venda_mensal', 'gn_vendidos_normal'];
  // Quem libera como supervisão no teste entra em todos os apps da lista.
  var SUP = { checklist: true, lojas: true, pedidos: true, caixa: true, comissoes: true, avaliacoes: true, manutencao: true };
  // Gravações que os apps fazem sozinhos ao abrir: seguradas igual, mas não contam pro aviso.
  var CALADAS = /rpc\/(gn_travas_sync|gn_sessao_abrir|gn_minha_senha_curta|gn_cartao_visto|verificar_login)|gn_erros|gn_push/;

  function memoria(mapa) {
    var m = {
      getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(mapa, k) ? mapa[k] : null; },
      setItem: function (k, v) { mapa[String(k)] = String(v); },
      removeItem: function (k) { delete mapa[String(k)]; },
      clear: function () { Object.keys(mapa).forEach(function (k) { delete mapa[k]; }); },
      key: function (i) { var k = Object.keys(mapa)[i]; return k === undefined ? null : k; }
    };
    return new Proxy(m, {
      get: function (t, k) { return k === 'length' ? Object.keys(mapa).length : Object.prototype.hasOwnProperty.call(t, k) ? t[k] : typeof k === 'string' && Object.prototype.hasOwnProperty.call(mapa, k) ? mapa[k] : undefined; },
      set: function (t, k, v) { mapa[String(k)] = String(v); return true; },
      deleteProperty: function (t, k) { delete mapa[String(k)]; return true; },
      has: function (t, k) { return k in t || Object.prototype.hasOwnProperty.call(mapa, k); },
      ownKeys: function (t) { return Object.keys(mapa).concat(Object.keys(t).filter(function (k) { return !(k in mapa); })); },
      getOwnPropertyDescriptor: function (t, k) {
        if (Object.prototype.hasOwnProperty.call(mapa, k)) return { value: mapa[k], writable: true, enumerable: true, configurable: true };
        return Object.prototype.hasOwnProperty.call(t, k) ? { value: t[k], writable: true, enumerable: false, configurable: true } : undefined;
      }
    });
  }

  // O que fazer com um pedido: 'passa', 'login' (senha de mentira) ou 'segura'.
  function decidir(metodo, url) {
    var u = String(url || ''), m = String(metodo || 'GET').toUpperCase(), rpc = (u.match(/\/rpc\/([A-Za-z0-9_]+)/) || [])[1];
    if (rpc === 'verificar_login') return 'login';
    if (rpc) return SO_LEITURA.indexOf(rpc) >= 0 ? 'passa' : 'segura';
    if (/^(https?:\/\/[^/]+)?\/api\//.test(u)) return 'segura';
    return m === 'GET' || m === 'HEAD' ? 'passa' : 'segura';
  }

  // est = { sess, desvio (ms), local:{}, sessao:{}, aoSegurar(url, metodo) }
  function criar(est) {
    var local = memoria(est.local), sessao = memoria(est.sessao), eu = est.sess;
    function resposta(w, tipo, url, metodo, init) {
      var h = {}; try { new w.Headers(init.headers || {}).forEach(function (v, k) { h[k.toLowerCase()] = v; }); } catch (_) {}
      var corpo = null; try { corpo = JSON.parse(init.body); } catch (_) {}
      var json = function (o, s) { return new w.Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json' } }); };
      if (tipo === 'login') {
        var nome = String((corpo && corpo.p_nome) || est.sess.nome), sup = /superv|mestre/i.test(nome);
        eu = { id: est.sess.id, nome: nome, cargo: sup ? 'supervisor' : est.sess.cargo, loja: sup ? 'GERAL' : est.sess.loja, permissoes: Object.assign({}, est.sess.permissoes, sup ? SUP : {}) };
        return json([eu]);
      }
      if (tipo === 'eu') return json([Object.assign({ ativo: true }, eu)]);
      if (/\/rpc\//.test(url)) return json(null);
      if (/representation/.test(h.prefer || '')) {
        var linhas = (Array.isArray(corpo) ? corpo : [corpo || {}]).map(function (l) { return Object.assign({ id: 'teste-' + Math.random().toString(36).slice(2), rev: 1 }, l); });
        return json(/pgrst\.object/.test(h.accept || '') ? linhas[0] : linhas, metodo === 'POST' ? 201 : 200);
      }
      return metodo === 'POST' ? new w.Response('', { status: 201 }) : new w.Response(null, { status: 204 });
    }
    function iniciar(w) {
      var troca = function (o, nome, v) { Object.defineProperty(o, nome, { value: v, configurable: true, writable: true }); };
      troca(w, 'localStorage', local); troca(w, 'sessionStorage', sessao);
      var D = w.Date, agora = function () { return D.now() + est.desvio; };
      var Relogio = new w.Proxy(D, {
        construct: function (T, a, N) { return w.Reflect.construct(T, a.length ? a : [agora()], N); },
        apply: function () { return new D(agora()).toString(); },
        get: function (T, k) { return k === 'now' ? agora : T[k]; }
      });
      troca(w, 'Date', Relogio);
      var real = w.fetch.bind(w);
      troca(w, 'fetch', function (alvo, init) {
        var pedido = alvo && typeof alvo === 'object' && 'url' in alvo, url = pedido ? alvo.url : String(alvo);
        var metodo = String((init && init.method) || (pedido && alvo.method) || 'GET').toUpperCase(), d = decidir(metodo, url);
        // O app relê o cadastro de quem está logado; a pessoa do teste não existe no banco e o Manutenção
        // voltava pro login.
        if (d === 'passa' && /\/gn_usuarios_publico\?/.test(url) && new RegExp('[?&]id=eq\\.' + est.sess.id + '(&|$)').test(url)) d = 'eu';
        if (d === 'passa') return real(alvo, init);
        if (d === 'segura' && !CALADAS.test(url)) try { est.aoSegurar(url, metodo); } catch (_) {}
        return w.Promise.resolve(resposta(w, d, url, metodo, init || {}));
      });
      troca(w, 'XMLHttpRequest', function () { throw new Error('desligado no teste'); });
      try { troca(w.navigator, 'sendBeacon', function () { return true; }); } catch (_) {}
      var Mudo = function () { this.readyState = 3; };
      Mudo.prototype = { send: function () {}, close: function () {}, addEventListener: function () {}, removeEventListener: function () {} };
      troca(w, 'WebSocket', Mudo);
      var abre = w.open.bind(w);
      troca(w, 'open', function (u, n, f) { if (u && u !== 'about:blank') { w.alert('No teste, este botão não abre outra janela.'); return null; } return abre('', n && n !== 'gn-teste' ? n : '_blank', f); });
      w.document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a || a.hasAttribute('download')) return;
        if (a.target && a.target !== '_self' || a.origin !== w.location.origin) if (!/^(javascript|blob|data):/.test(a.href) && !/^#/.test(a.getAttribute('href'))) { e.preventDefault(); w.alert('No teste, este botão não abre outra janela.'); }
      }, true);
      // Confere que a troca pegou; se não pegou, quem chamou deixa a página em branco.
      if (w.localStorage !== local || w.Date !== Relogio || Math.abs(new w.Date().getTime() - agora()) > 5000) throw new Error('proteção do teste não ligou');
      w.__gnTesteLigado = true;
    }
    return { iniciar: iniciar };
  }

  raiz.gnTesteModo = { criar: criar, decidir: decidir, memoria: memoria, SO_LEITURA: SO_LEITURA };
})(typeof window !== 'undefined' ? window : module.exports);
