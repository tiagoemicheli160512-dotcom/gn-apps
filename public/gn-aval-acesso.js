// ─── AVALIAÇÕES DE FUNCIONÁRIOS — LEMBRETE NA HOME E TRAVA (gerente e sub) ───────────────
// 17/12/2026 — pedido do dono: "quando a última passar de 90 dias, solicitar nova avaliação,
// com prazo a partir de hoje de 1 mês. Caso não seja feita, travar a loja e só liberar com
// pelo menos 50% feito."
//
// A conta é por FUNCIONÁRIO da equipe atual (Escala da semana corrente em gn_comissoes):
//  • em dia      = tem avaliação FINALIZADA (app Avaliações, gn_avaliacoes_colab) há até 90 dias;
//  • vencido     = a última passou de 90 dias; quem nunca foi avaliado vence 90 dias depois do
//                  início do contrato (sem início cadastrado: já vencido);
//  • prazo       = vencimento + 30 dias, nunca antes de PRAZO_MIN (17/12 + 1 mês = 16/01/2027);
//  • novato      = nunca avaliado e ainda dentro dos 90 dias de casa: fica FORA da conta.
// Lembrete (Home) = existe alguém vencido. Trava = alguém já passou do prazo E menos de 50% da
// equipe (sem os novatos) está em dia. Libera sozinha quando 50% fica em dia.
//
// Fica fora da equipe quem está afastado/de férias a semana toda e quem tem desligamento.
// O nome da avaliação casa com o nome atual OU um nome anterior da Escala (_nomesAnteriores);
// sem isso, casa pelo começo do nome quando só uma pessoa da equipe começa assim.
//
// A trava fecha os apps pra gerente e sub (mesma lista das outras travas). A porta é o app
// Avaliações: lá este script só se registra (gnTravasPortas.avaliacoes). Falha aberto: sem
// sessão, sem rede, sem Escala → passa. Maglia (não citada), GERAL e loja inativa fora.
(function () {
  'use strict';

  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';

  var DIAS_VALIDADE = 90;            // avaliação vale 90 dias
  var DIAS_PRAZO = 30;               // depois de vencer, 1 mês pra refazer
  var PRAZO_MIN = '2027-01-16';      // pedido em 17/12/2026: "prazo a partir de hoje de 1 mês"
  var PCT_LIBERA = 50;               // trava sai com 50% da equipe em dia
  var CAL_ANCORA = '2026-01-05';     // índice de semana do gn_comissoes (ver CLAUDE.md)
  var CARGOS = ['gerente', 'sub_gerente', 'subgerente'];
  var LOJAS_FORA = ['MAGLIA', 'GERAL'];
  var CACHE_KEY = 'gn_avalacesso_cache';
  var CACHE_MS = 5 * 60 * 1000;      // só o LIBERADO é cacheado

  function _log(ctx, e) { try { if (window.gnLogError) window.gnLogError(ctx, e); else console.error('[GN:' + ctx + ']', e); } catch (_) {} }
  function _iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function _hojeIso(h) { return typeof h === 'string' ? h.slice(0, 10) : _iso(new Date(h || new Date())); }
  function _addDias(iso, n) { var d = new Date(String(iso).slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + n); return _iso(d); }
  function _dm(i) { return i ? String(i).slice(8, 10) + '/' + String(i).slice(5, 7) : ''; }
  function _dmA(i) { return i ? _dm(i) + '/' + String(i).slice(0, 4) : ''; }
  function _difDias(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
  function semanaIdx(hoje) { return Math.floor(_difDias(CAL_ANCORA, _hojeIso(hoje)) / 7); }

  function norm(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }
  var AUSENTE = /AFAST|FERIA|ATESTADO|LICEN/i;
  function _fora(f) {
    if (!f || !norm(f.nome)) return true;
    if (f.encerramento_solicitado || f.encerramento_data) return true;
    var d = Array.isArray(f.dias) ? f.dias : [];
    return d.length > 0 && d.every(function (x) { return AUSENTE.test(String(x || '')); });
  }

  // Conta pura. funcs = Escala da semana; avs = all_data de gn_avaliacoes_colab da loja.
  function calcular(funcs, avs, hoje) {
    var h = _hojeIso(hoje);
    var equipe = [], vistos = {};
    (funcs || []).forEach(function (f) {
      if (_fora(f)) return;
      var k = norm(f.nome);
      if (vistos[k]) return;
      vistos[k] = 1;
      var nomes = [k].concat((Array.isArray(f._nomesAnteriores) ? f._nomesAnteriores : []).map(norm).filter(Boolean));
      equipe.push({ nome: String(f.nome).trim(), nomes: nomes, setor: f.setor || '', inicio: String(f.inicio_contrato || '').slice(0, 10), ultima: '' });
    });
    // Última avaliação finalizada de cada pessoa: nome igual (atual ou anterior) primeiro;
    // se não casou com ninguém, pelo começo do nome quando só uma pessoa começa assim.
    (avs || []).forEach(function (a) {
      if (!a || !a.finalizada || !a.data) return;
      var n = norm(a.colaborador); if (!n) return;
      var d = String(a.data).slice(0, 10);
      var alvo = equipe.filter(function (p) { return p.nomes.indexOf(n) >= 0; });
      if (!alvo.length) alvo = equipe.filter(function (p) { return p.nomes.some(function (x) { return (x + ' ').indexOf(n + ' ') === 0; }); });
      if (alvo.length !== 1) return;
      if (d > alvo[0].ultima) alvo[0].ultima = d;
    });
    var emDia = 0, conta = 0, vencidos = [], atrasado = false;
    equipe.forEach(function (p) {
      delete p.nomes;
      var base = p.ultima || p.inicio;
      p.vence = base ? _addDias(base, DIAS_VALIDADE) : '';
      if (!p.ultima && p.inicio && p.vence > h) { p.situacao = 'novato'; return; }
      conta++;
      if (p.ultima && p.vence > h) { p.situacao = 'em_dia'; emDia++; return; }
      p.situacao = 'vencido';
      p.prazo = p.vence && _addDias(p.vence, DIAS_PRAZO) > PRAZO_MIN ? _addDias(p.vence, DIAS_PRAZO) : PRAZO_MIN;
      if (p.prazo < h) atrasado = true;
      vencidos.push(p);
    });
    vencidos.sort(function (a, b) { return a.prazo < b.prazo ? -1 : a.prazo > b.prazo ? 1 : a.nome.localeCompare(b.nome); });
    var pct = conta ? Math.round(emDia / conta * 100) : 100;
    var falta = Math.max(0, Math.ceil(conta * PCT_LIBERA / 100) - emDia);
    return {
      equipe: equipe, total: conta, emDia: emDia, pct: pct, vencidos: vencidos,
      novatos: equipe.filter(function (p) { return p.situacao === 'novato'; }).length,
      prazo: vencidos.length ? vencidos[0].prazo : null,
      atrasado: atrasado, faltaPraLiberar: falta,
      trava: atrasado && conta > 0 && emDia * 100 < conta * PCT_LIBERA
    };
  }

  function _lojaInfo(loja) { try { return window.gnLojaPorChave ? window.gnLojaPorChave(loja) : null; } catch (_) { return null; } }
  function _H() { return { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }; }

  // Estado da loja (calcular) ou null quando não deu pra ler / loja fora da regra.
  function carregar(lojaKey, opts) {
    opts = opts || {};
    try {
      var info = _lojaInfo(lojaKey);
      if (!info || info.inativa) return Promise.resolve(null);
      var uk = String(info.userKey || lojaKey).toUpperCase();
      if (LOJAS_FORA.indexOf(uk) >= 0 || !info.comKey) return Promise.resolve(null);
      var idx = semanaIdx(opts.hoje);
      var sel = [0, 1, 2].map(function (i) { return 'w' + i + ':all_data->"' + (idx - i) + '"->funcs'; }).join(',');
      return Promise.all([
        fetch(SB_URL + '/rest/v1/gn_comissoes?loja=eq.' + encodeURIComponent(info.comKey) + '&select=' + sel, { headers: _H() }).then(function (r) { return r.ok ? r.json() : null; }),
        fetch(SB_URL + '/rest/v1/gn_avaliacoes_colab?loja=eq.' + encodeURIComponent(info.userKey) + '&select=all_data', { headers: _H() }).then(function (r) { return r.ok ? r.json() : null; })
      ]).then(function (a) {
        if (!Array.isArray(a[0]) || !Array.isArray(a[1]) || !a[0][0]) return null;
        var w = a[0][0], funcs = null;
        ['w0', 'w1', 'w2'].some(function (k) {
          var l = Array.isArray(w[k]) ? w[k].filter(function (f) { return f && norm(f.nome); }) : [];
          if (l.length) { funcs = w[k]; return true; }
          return false;
        });
        if (!funcs) return null;   // sem Escala: não dá pra saber a equipe — não cobra
        var avs = a[1][0] && Array.isArray(a[1][0].all_data) ? a[1][0].all_data : [];
        var r = calcular(funcs, avs, opts.hoje);
        r.loja = info.userKey;
        return r;
      }).catch(function (e) { _log('avalAcesso:carregar', e); return null; });
    } catch (e) { _log('avalAcesso:carregar', e); return Promise.resolve(null); }
  }

  // ── Card da Home (lembrete) ─────────────────────────────────────────────────────────
  function _esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function _lista(vencidos, max) {
    var l = vencidos.slice(0, max).map(function (p) {
      return '<div class="gn-aval-pessoa" style="display:flex;justify-content:space-between;gap:8px;font-size:11px;padding:3px 0;border-bottom:1px solid rgba(139,92,246,.12)">' +
        '<span>' + _esc(p.nome) + (p.setor ? ' <span style="opacity:.6">· ' + _esc(p.setor) + '</span>' : '') + '</span>' +
        '<span style="white-space:nowrap;opacity:.8">' + (p.ultima ? 'última ' + _dm(p.ultima) : 'nunca avaliado') + '</span></div>';
    }).join('');
    if (vencidos.length > max) l += '<div style="font-size:10.5px;opacity:.7;margin-top:4px">+ ' + (vencidos.length - max) + ' pessoa(s)</div>';
    return l;
  }
  function cardHtml(r, hoje) {
    if (!r || !r.vencidos.length) return '';
    var h = _hojeIso(hoje);
    var cor = r.trava ? '#DC2626' : r.atrasado ? '#B45309' : '#8b5cf6';
    var dias = r.prazo ? _difDias(h, r.prazo) : null;
    var titulo = r.trava ? '🔒 Avaliações atrasadas — loja travada' : '⭐ Hora de avaliar a equipe de novo';
    var texto = r.trava
      ? 'O prazo passou e só <b>' + r.pct + '%</b> da equipe está com avaliação em dia. Os apps estão fechados pra gerente e sub até chegar a <b>' + PCT_LIBERA + '%</b> — faltam <b>' + r.faltaPraLiberar + '</b> avaliação(ões).'
      : r.atrasado
      // Prazo vencido, mas com 50%+ em dia: liberado. Não dizer "se não fizer, trava" de um prazo que já passou.
      ? 'O prazo de <b>' + r.vencidos.filter(function (p) { return p.prazo < h; }).length + '</b> avaliação(ões) já passou. Os apps estão liberados porque <b>' + r.pct + '%</b> da equipe está em dia — ' +
        'se cair abaixo de <b>' + PCT_LIBERA + '%</b>, travam pra gerente e sub. Avalie quem falta.'
      : 'A avaliação de <b>' + r.vencidos.length + '</b> funcionário(s) passou de 90 dias. Prazo pra refazer: <b>' + _dmA(r.prazo) + '</b>' +
        (dias != null ? (dias > 0 ? ' (faltam ' + dias + ' dia' + (dias > 1 ? 's' : '') + ')' : dias === 0 ? ' (é hoje)' : '') : '') +
        '. Se não fizer, os apps travam pra gerente e sub até pelo menos <b>' + PCT_LIBERA + '%</b> da equipe estar em dia.';
    return '<div id="gn-aval-ciclo" style="background:rgba(139,92,246,.08);border:1px solid rgba(139,92,246,.22);border-left:3px solid ' + cor + ';border-radius:18px;padding:14px 16px;margin:0 14px 14px;box-shadow:0 1px 10px rgba(0,0,0,.05)">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:6px">' +
        '<div style="font-size:12px;font-weight:800;color:var(--t1,#111)">' + titulo + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:' + cor + ';white-space:nowrap">' + r.emDia + '/' + r.total + ' em dia</div></div>' +
      '<div style="height:6px;background:rgba(139,92,246,.15);border-radius:999px;overflow:hidden;margin:4px 0 8px;position:relative">' +
        '<div style="height:100%;width:' + Math.min(100, r.pct) + '%;background:' + cor + ';border-radius:999px"></div>' +
        '<div title="' + PCT_LIBERA + '%" style="position:absolute;top:0;bottom:0;left:' + PCT_LIBERA + '%;width:2px;background:rgba(0,0,0,.35)"></div></div>' +
      '<div style="font-size:10.5px;color:var(--t2,#333);line-height:1.5;margin-bottom:8px">' + texto + '</div>' +
      '<details><summary style="font-size:10.5px;font-weight:700;color:' + cor + ';cursor:pointer">Quem falta avaliar (' + r.vencidos.length + ')</summary>' +
        '<div style="margin-top:6px;color:var(--t2,#333)">' + _lista(r.vencidos, 60) + '</div></details>' +
      (r.novatos ? '<div style="font-size:10px;color:var(--t3,#666);margin-top:6px">' + r.novatos + ' com menos de 90 dias de casa ainda não entram na conta.</div>' : '') +
      '<a href="gn-avaliacoes.html" style="display:block;text-align:center;margin-top:10px;background:' + cor + ';color:#fff;border-radius:10px;padding:9px;font-size:12px;font-weight:800;text-decoration:none">⭐ Abrir as Avaliações</a>' +
    '</div>';
  }

  window.gnAvalAcesso = {
    DIAS_VALIDADE: DIAS_VALIDADE, DIAS_PRAZO: DIAS_PRAZO, PRAZO_MIN: PRAZO_MIN, PCT_LIBERA: PCT_LIBERA, CARGOS: CARGOS,
    norm: norm, semanaIdx: semanaIdx, calcular: calcular, carregar: carregar, cardHtml: cardHtml
  };

  // ── A trava dos apps ────────────────────────────────────────────────────────────────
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
  function _ehPorta(app) { return /gn-avaliacoes(\.html)?$/.test(String(app || '').split('?')[0]); }
  function _cacheOk(chave) {
    try { var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return !!(c && c.chave === chave && Date.now() - c.ts < CACHE_MS); } catch (_) { return false; }
  }
  function _cacheGravar(chave) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ chave: chave, ts: Date.now() })); } catch (_) {} }
  function _cacheLimpar() { try { localStorage.removeItem(CACHE_KEY); } catch (_) {} }

  // { bloqueado, estado } — a porta (app Avaliações) passa, a não ser que opts.app = ''.
  function verificar(sess, opts) {
    opts = opts || {};
    var livre = { bloqueado: false };
    try {
      if (!sess || !sess.loja) return Promise.resolve(livre);
      var app = opts.app != null ? opts.app : _app();
      if (_ehPorta(app)) return Promise.resolve(livre);
      if (CARGOS.indexOf(String(sess.cargo || '').toLowerCase()) < 0) return Promise.resolve(livre);
      var info = _lojaInfo(sess.loja);
      var uk = String(info && info.userKey ? info.userKey : sess.loja).toUpperCase();
      if (LOJAS_FORA.indexOf(uk) >= 0) return Promise.resolve(livre);
      var hoje = opts.hoje || new Date();
      if (_hojeIso(hoje) <= PRAZO_MIN) return Promise.resolve(livre);   // ninguém trava antes do prazo
      var chave = [sess.id, uk, _hojeIso(hoje)].join('|');
      if (!opts.semCache && _cacheOk(chave)) return Promise.resolve(livre);
      return carregar(sess.loja, { hoje: hoje }).then(function (r) {
        if (!r) return livre;
        if (window.gnTravasRegistro) window.gnTravasRegistro('aval_acesso', sess.loja, ['avaliacoes'],
          r.trava ? [{ tipo: 'avaliacoes', detalhe: r.emDia + ' de ' + r.total + ' em dia (' + r.pct + '%)' }] : []);
        if (!r.trava) { _cacheGravar(chave); return livre; }
        _cacheLimpar();
        return { bloqueado: true, estado: r };
      }).catch(function (e) { _log('avalAcesso:verificar', e); return livre; });
    } catch (e) { _log('avalAcesso:verificar', e); return Promise.resolve(livre); }
  }

  var _overlay = null;
  function mostrar(sess, x) {
    if (window.gnCaixaLivreDeTravas && window.gnCaixaLivreDeTravas(sess)) { fechar(); return; }   // Caixa não trava gerente/sub (gn-travas-registro.js)
    fechar();
    var r = x.estado;
    var el = document.createElement('div');
    el.id = 'gn-aval-bloqueio';
    el.setAttribute('style', 'position:fixed;inset:0;z-index:2147483640;background:#4c1d95;color:#fff;' +
      'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-y:auto;padding:22px 18px;box-sizing:border-box');
    el.innerHTML = '<div style="max-width:520px;margin:0 auto">' +
      '<div style="font-size:40px;line-height:1">⭐</div>' +
      '<div style="font-size:19px;font-weight:800;margin-top:8px">Avaliações da equipe atrasadas</div>' +
      '<div style="font-size:13px;line-height:1.5;margin-top:8px;opacity:.95">A avaliação dos funcionários vale 90 dias e o prazo pra refazer passou. ' +
        'Hoje <b>' + r.emDia + ' de ' + r.total + '</b> (' + r.pct + '%) estão em dia. Os apps ficam fechados pra gerente e sub até chegar a <b>' + PCT_LIBERA + '%</b>: ' +
        'faltam <b>' + r.faltaPraLiberar + ' avaliação(ões) finalizada(s)</b>. Abra o app <b>Avaliações</b>, avalie e marque como finalizada.</div>' +
      '<div style="background:rgba(0,0,0,.22);border-radius:12px;padding:11px 13px;margin-top:12px">' +
        '<div style="font-size:12px;font-weight:800;margin-bottom:4px">Quem falta (' + r.vencidos.length + ')</div>' +
        r.vencidos.slice(0, 15).map(function (p) {
          return '<div class="gn-aval-pessoa" style="font-size:12px;opacity:.95;margin-top:4px">' + _esc(p.nome) + (p.setor ? ' · ' + _esc(p.setor) : '') +
            ' · ' + (p.ultima ? 'última em ' + _dm(p.ultima) : 'nunca avaliado') + '</div>';
        }).join('') + (r.vencidos.length > 15 ? '<div style="font-size:12px;opacity:.8;margin-top:5px">+ ' + (r.vencidos.length - 15) + ' — lista completa no card da Página Inicial</div>' : '') +
      '</div>' +
      '<button id="gn-aval-abrir" style="width:100%;margin-top:14px;background:#fff;color:#4c1d95;border:none;border-radius:12px;padding:13px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit">⭐ Abrir as Avaliações</button>' +
      (window.gnTravaVideoHtml ? window.gnTravaVideoHtml('avaliacoes') : '') +
      '<button id="gn-aval-rever" style="width:100%;margin-top:8px;background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5);border-radius:12px;padding:11px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">Já avaliei — verificar de novo</button>' +
      (window.gnTravaSairHtml ? window.gnTravaSairHtml() : '') +
      '<div style="font-size:11px;opacity:.75;margin-top:12px;line-height:1.5">Sem acesso ao app Avaliações? Peça à supervisão. Supervisão e Master não são bloqueados.</div>' +
    '</div>';
    el.querySelector('#gn-aval-abrir').onclick = function () { location.href = 'gn-avaliacoes.html'; };
    var rev = el.querySelector('#gn-aval-rever');
    rev.onclick = function () {
      rev.disabled = true; rev.textContent = 'Verificando…';
      _cacheLimpar();
      verificar(sess, { semCache: true }).then(function (y) { if (!y.bloqueado) fechar(); else mostrar(sess, y); });
    };
    document.body.appendChild(el);
    _overlay = el;
  }
  function fechar() { if (_overlay) { _overlay.remove(); _overlay = null; } }
  window.gnAvalAcesso.verificar = verificar;
  window.gnAvalAcesso.mostrar = mostrar;
  window.gnAvalAcesso.fechar = fechar;

  // Porta: o app Avaliações, enquanto esta trava estiver valendo.
  window.gnTravasPortas = window.gnTravasPortas || {};
  window.gnTravasPortas.avaliacoes = function (app, sess) {
    if (!_ehPorta(app)) return Promise.resolve(false);
    return verificar(sess, { app: '' }).then(function (r) { return !!(r && r.bloqueado); });
  };

  function _rodada(forcar) {
    var sess = _lerSessao();
    if (!sess) { fechar(); return; }
    verificar(sess, forcar ? { semCache: true } : {}).then(function (r) {
      if (!r.bloqueado) { fechar(); return; }
      var porta = window.gnPortaDeOutraTrava ? window.gnPortaDeOutraTrava('avaliacoes', sess, _app()) : Promise.resolve(false);
      porta.then(function (p) { if (p) fechar(); else mostrar(sess, r); });
    });
  }
  function _iniciar() {
    if (_ehPorta(_app())) return;   // na porta só se registra
    _rodada();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) _rodada(true); });
    setInterval(function () { _rodada(!!_overlay); }, 5 * 60 * 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniciar);
  else _iniciar();
})();
