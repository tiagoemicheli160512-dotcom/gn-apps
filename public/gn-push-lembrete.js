/* ── Inscreve o celular do gerente no lembrete das 22h30 do Check-list — 23/12/2026 ──────────
   Pedido do Tiago: "avisa no celular o gerente que ainda está com o Check-list aberto". Quem
   decide é o banco (migração 20261223210000: só quem está no turno) e quem manda é a Edge Function
   gn-push-lote; aqui a Home só registra ESTE aparelho para quem está logado.

   - Só gerente e sub-gerente de loja. O mestre também registra o celular, para teste, mas não recebe
     o lembrete. Supervisão, caixa e Maglia não entram.
   - A chave de envio vem do banco (gn_push_chave_publica): nada de chave escrita aqui.
   - Não pede permissão sozinho: usa a que já existe, ou a do botão "Ativar" da faixa 🔔 da Home.
   - Só com o crachá de sessão que o aparelho já tem (nunca abre o quadro de senha por isso).
   - No máximo 1 vez por dia por pessoa; falhou, tenta na próxima abertura. Nunca trava a Home.
   - Entrou outra pessoa neste aparelho: ele deixa de avisar o gerente anterior.
   Não mexe em gn_push_subscriptions: os avisos gerais (9h e 19h) seguem para quem já recebia.
   Teste: tests/e2e/e2e_lembrete_chk_inscricao.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_push_lembrete_v2';   // v2: inscrição com a chave nova de envio
  var emCurso = false;

  function ehGerencia(s) {
    return !!s && ['gerente', 'sub_gerente'].indexOf(String(s.cargo || '').toLowerCase()) >= 0 &&
      ['', 'GERAL', 'MAGLIA'].indexOf(String(s.loja || '').toUpperCase()) < 0;
  }
  function hoje() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE) || 'null') || {}; } catch (e) { return {}; } }
  function gravar(o) { try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch (e) {} }
  function podeInscrever(s) { return ehGerencia(s) || (!!s && String(s.cargo || '').toLowerCase() === 'mestre'); }
  async function rpc(fn, corpo) {
    var r = await fetch(window.GN_SB_URL + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });
    if (!r.ok) throw new Error(fn + ': HTTP ' + r.status);
    return r.json();
  }
  function chaveBytes(publica) {
    var b = publica.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
    var r = atob(b), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a;
  }
  // Inscrição antiga feita com outra chave não recebe nada: refaz com a de hoje.
  function mesmaChave(sub, publica) {
    try {
      var k = sub.options && sub.options.applicationServerKey; if (!k) return true;
      var a = new Uint8Array(k), b = chaveBytes(publica); if (a.length !== b.length) return false;
      for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
      return true;
    } catch (e) { return true; }
  }

  // Devolve 'inscrito', 'saiu' ou o motivo de não ter feito nada. Nunca lança.
  async function lembrete(sess) {
    try {
      if (!sess || !sess.id) return 'sem sessão';
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') return 'aparelho não aceita';
      if (Notification.permission !== 'granted') return 'sem permissão';
      var ger = podeInscrever(sess), g = ler();
      if (!ger && !g.u) return 'não é gerência';
      if (ger && String(g.u) === String(sess.id) && g.dia === hoje()) return 'já feito hoje';
      var token = window.gnCrachaDe && window.gnCrachaDe(sess.id);
      if (!token) return 'sem crachá';
      if (emCurso) return 'em curso';
      emCurso = true;
      var reg = await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      var publica = ger ? await rpc('gn_push_chave_publica', {}) : null;
      if (ger && !publica) return 'sem chave';
      if (sub && ger && !mesmaChave(sub, publica)) { await sub.unsubscribe(); sub = null; }
      if (!sub) {
        if (!ger) { gravar({}); return 'saiu'; }
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(publica) });
      }
      var ok = await rpc('gn_push_lembrete_inscrever', { p_token: token, p_subscription: sub.toJSON(), p_chave: publica });
      gravar(ok === true ? { u: sess.id, dia: hoje() } : {});
      return ok === true ? 'inscrito' : 'saiu';
    } catch (e) {
      if (window.gnLogError) window.gnLogError('push:lembrete', e);
      return 'falhou';
    } finally { emCurso = false; }
  }
  window.gnPushLembrete = lembrete;
  window.gnPushLembreteEhGerencia = ehGerencia;
})();
