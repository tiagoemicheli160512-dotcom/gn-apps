// ─── NOTA FISCAL DA SEMANA — TRAVA EM TODOS OS APPS (gerente e sub) ──────────────────────
// 05/12/2026 — "Vamos ter que criar a trava no app: na segunda, quem não tiver lançado as
// notas vai precisar lançar."
//
// A trava de NF existia só DENTRO do app Lojas, e só pra quem tem a aba Entradas. Na Caxias
// quem abre o Lojas todo dia é a estoquista (confirma as entregas, não tem Entradas) e a
// gerência quase não abre — a trava nunca pegou ninguém: R$ 30,6 mil recebidos na semana de
// 23/11, R$ 31,7 mil na de 30/11, nenhuma nota lançada desde 27/10.
//
// Regra (a MESMA do Lojas e do Painel › Atenção — rpc gn_nf_semana): semana fechada em que a
// NF lançada (pela data da nota) ficou abaixo da metade do que a loja confirmou ter recebido
// na aba Entrega. Da segunda em diante, gerente e sub ficam com TODOS os apps fechados até
// lançar — menos o Lojas, que é onde se lança (lá vale a trava dele, que libera só Entradas).
// Semana não resolvida continua cobrada nas segundas seguintes (desde DESDE, até 8 semanas).
//
// Falha aberto: sem sessão, sem rede, qualquer dúvida → passa. Maglia fora (não citada).
// Loja inativa fora (não cobra quem não opera).
(function () {
  'use strict';

  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';

  var DESDE = '2026-12-21';               // primeira semana cobrada, igual no Lojas (era 23/11; 26/12/2026, Tiago: "Pode mudar pra 21/12")
  // Primeiro dia em que a tela fecha os apps (06/12/2026: "a trava já entrou agora, o certo é
  // amanhã"). O pedido foi "na segunda, quem não tiver lançado as notas vai precisar lançar",
  // mas a 23/11 já estava fechada desde 30/11 e a trava passou a bloquear no sábado em que
  // subiu. Antes deste dia (horário do aparelho, Brasília) não fecha nada; a conta segue igual.
  var COMECA = '2026-12-07';
  var MINIMO = 0.5;                       // NF abaixo da metade do recebido trava
  var JANELA_SEMANAS = 8;
  var CARGOS = ['gerente', 'sub_gerente', 'subgerente'];
  var LOJAS_FORA = ['MAGLIA', 'GERAL'];
  var CACHE_KEY = 'gn_nfacesso_cache';
  var CACHE_MS = 5 * 60 * 1000;           // só o LIBERADO é cacheado

  function _log(ctx, e) { try { if (window.gnLogError) window.gnLogError(ctx, e); else console.error('[GN:' + ctx + ']', e); } catch (_) {} }
  function _iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function _addDias(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return _iso(d); }
  function _ultimaFechada(hoje) {
    var d = new Date(hoje || new Date()); d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7);
    return _iso(d);
  }
  function _semanas(hoje) {
    var ult = _ultimaFechada(hoje), out = [];
    for (var s = ult, n = 0; s >= DESDE && n < JANELA_SEMANAS; s = _addDias(s, -7), n++) out.unshift({ ini: s, fim: _addDias(s, 6) });
    return out;
  }
  function _lojaInfo(loja) {
    try { return window.gnLojaPorChave ? window.gnLojaPorChave(loja) : null; } catch (_) { return null; }
  }
  function _rpcSemana(ini) {
    return fetch(SB_URL + '/rest/v1/rpc/gn_nf_semana', {
      method: 'POST',
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_semana: ini }),
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  // Nota a nota da semana cobrada (14/12/2026 — Norte Shopping "já lançou tudo" e a trava só
  // mostrava recebido × lançado): rpc gn_nf_semana_notas_situacao dá cada nota digitada na
  // Entrega daquela semana como certa / outra (lançada com data de outra semana) / falta, e o
  // que chegou sem número. Mesma separação do Lojas (_nfSemanaDetalhe). Falha = sem detalhe.
  function _rpcNotasSemana(uk, slug, ini) {
    return fetch(SB_URL + '/rest/v1/rpc/gn_nf_semana_notas_situacao', {
      method: 'POST',
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_loja: uk, p_slug: slug, p_semana: ini }),
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (x) { return Array.isArray(x) ? x : null; }).catch(function () { return null; });
  }
  function detalheSemana(rows) {
    if (!Array.isArray(rows)) return null;
    var det = { outra: [], falta: [], certa: 0, semNumero: { valor: 0, forn: [] } };
    rows.forEach(function (r) {
      var v = Number(r.valor) || 0;
      if (r.situacao === 'sem_numero') {
        det.semNumero.valor += v;
        if (r.fornecedor && det.semNumero.forn.indexOf(r.fornecedor) < 0) det.semNumero.forn.push(r.fornecedor);
      } else if (r.situacao === 'outra') det.outra.push({ numero: r.numero, fornecedor: r.fornecedor || '', valor: v, recebidoEm: r.recebido_em, dataNF: r.data_nf || '' });
      else if (r.situacao === 'falta') det.falta.push({ numero: r.numero, fornecedor: r.fornecedor || '', valor: v });
      else det.certa++;
    });
    return det;
  }

  // Situação da loja nas semanas cobradas: [{ini, fim, recebido, itens, lancado, minimo, pendente}].
  // Semana cuja leitura falhou fica de fora (não cobra). null = nada pra cobrar / não deu pra ler.
  function calcular(lojaKey, opts) {
    opts = opts || {};
    try {
      var info = _lojaInfo(lojaKey);
      if (info && info.inativa) return Promise.resolve(null);
      var uk = String(info && info.userKey ? info.userKey : lojaKey).toUpperCase();
      if (LOJAS_FORA.indexOf(uk) >= 0) return Promise.resolve(null);
      var slug = info && info.lojaSlug ? info.lojaSlug : uk.toLowerCase().replace(/ /g, '_');
      var sems = _semanas(opts.hoje);
      if (!sems.length) return Promise.resolve(null);
      return Promise.all(sems.map(function (w) { return _rpcSemana(w.ini); })).then(function (todas) {
        var out = [];
        sems.forEach(function (w, i) {
          var rows = todas[i];
          if (!Array.isArray(rows)) return;
          var rec = rows.filter(function (x) { return x.tipo === 'rec' && x.chave === slug; })[0];
          var nf = rows.filter(function (x) { return x.tipo === 'nf' && String(x.chave || '').toUpperCase() === uk; })[0];
          var recebido = rec ? Number(rec.valor) || 0 : 0;
          var lancado = nf ? Number(nf.valor) || 0 : 0;
          out.push({ ini: w.ini, fim: w.fim, recebido: recebido, itens: rec ? rec.n || 0 : 0, lancado: lancado,
                     minimo: recebido * MINIMO, pendente: recebido > 0 && lancado < recebido * MINIMO });
        });
        if (!out.length) return null;
        if (!opts.comNotas) return { semanas: out };
        var pend = out.filter(function (s) { return s.pendente; });
        return Promise.all(pend.map(function (s) { return _rpcNotasSemana(uk, slug, s.ini); })).then(function (nn) {
          pend.forEach(function (s, i) { s.notas = nn[i]; });
          return { semanas: out };
        });
      }).catch(function (e) { _log('nfAcesso:calcular', e); return null; });
    } catch (e) { _log('nfAcesso:calcular', e); return Promise.resolve(null); }
  }
  function pendentes(res) { return res && res.semanas ? res.semanas.filter(function (s) { return s.pendente; }) : []; }


  // ── NOTA POR NOTA (07/12/2026) ─────────────────────────────────────────────────────
  // Cada número de nota digitado na Entrega tem que existir nas Entradas da loja (rpc
  // gn_nf_notas_faltando). Aviso desde 07/12; vira TRAVA em NOTAS_COMECA pra nota recebida
  // há mais de NOTAS_DIAS dias ("Pode fazer assim": aviso 2 semanas pra limpar a digitação,
  // depois trava). Mesma porta da trava por semana: gerente e sub, todos os apps menos o
  // Lojas (que tem a dele, leve). Nota liberada pelo mestre (gn_nf_liberacoes_nota) já vem
  // fora da RPC.
  var NOTAS_COMECA = '2026-12-21';
  var NOTAS_DIAS = 7;
  // Só nota NOVA trava (17/12/2026, Tiago: "Só notas novas"): a recebida a partir de
  // NOTAS_COMECA. As de antes (270 notas em 10 lojas, várias com número inventado ou
  // digitado errado que a loja não consegue resolver) continuam só no AVISO.
  var NOTAS_RECEBIDAS_DESDE = NOTAS_COMECA;
  function notaCobravel(r) { return !!r && String(r.recebido_em || '').slice(0, 10) >= NOTAS_RECEBIDAS_DESDE; }
  // Números de nota de um campo. Ponto/vírgula/espaço agrupando de 3 em 3 são do número;
  // entre números de 4+ dígitos (18/12/2026), separam notas. Traço, barra e letra separam.
  // Mesma regra do _nfNumTokens (gn-lojas.html) e do gn_nf_tokens (banco).
  function tokens(txt) {
    var out = [];
    String(txt || '').split(/[^0-9.,\s]+/).forEach(function (seg) {
      var partes = seg.split(/[.,\s]+/).filter(Boolean);
      var nums = partes.length > 1 && partes.every(function (x) { return x.length >= 4; }) ? partes : [partes.join('')];
      nums.forEach(function (n) { var t = n.replace(/^0+/, ''); if (t.length >= 3) out.push(t); });
    });
    return out;
  }
  function _diasEntre(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }
  // Notas que faltam há mais de NOTAS_DIAS dias. [] = nenhuma; null = não deu pra ler.
  function notasAtrasadas(lojaKey, opts) {
    opts = opts || {};
    try {
      var info = _lojaInfo(lojaKey);
      if (info && info.inativa) return Promise.resolve([]);
      var uk = String(info && info.userKey ? info.userKey : lojaKey).toUpperCase();
      if (LOJAS_FORA.indexOf(uk) >= 0) return Promise.resolve([]);
      var slug = info && info.lojaSlug ? info.lojaSlug : uk.toLowerCase().replace(/ /g, '_');
      var mapa = {}; mapa[uk] = slug;
      var hoje = _iso(new Date(opts.hoje || new Date()));
      return fetch(SB_URL + '/rest/v1/rpc/gn_nf_notas_faltando', {
        method: 'POST',
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_lojas: mapa }),
      }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
        if (!Array.isArray(rows)) return null;
        return rows.filter(function (r) { return (r.situacao || 'falta') === 'falta'; })
          .map(function (r) { var o = {}; for (var k in r) o[k] = r[k]; o.dias = _diasEntre(String(r.recebido_em), hoje); return o; })
          .filter(function (r) { return r.dias > NOTAS_DIAS && notaCobravel(r); });
      }).catch(function (e) { _log('nfAcesso:notas', e); return null; });
    } catch (e) { _log('nfAcesso:notas', e); return Promise.resolve(null); }
  }
  function notasValendo(hoje) { return _iso(new Date(hoje || new Date())) >= NOTAS_COMECA; }

  // Liberar UMA nota (só mestre; nome + senha conferidos no banco pela RPC). Abre o modal e
  // resolve true quando liberou, false quando cancelou.
  function liberarNota(o) {
    return new Promise(function (resolve) {
      var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
      var m = document.createElement('div');
      m.id = 'gn-nf-liberar';
      m.setAttribute('style', 'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif');
      var inp = 'width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:9px;padding:9px;font-size:14px;margin-top:3px;font-family:inherit;background:#fff;color:#111';
      m.innerHTML = '<div style="background:#fff;color:#111;border-radius:16px;padding:18px;width:100%;max-width:380px">' +
        '<div style="font-size:15px;font-weight:800">🔓 Liberar nota</div>' +
        '<div style="font-size:12px;color:#475569;margin-top:4px;line-height:1.45">' + esc(o.lojaNome || o.slug) + ' · ' + esc(o.fornecedor || '') + ' · NF <b>' + esc(o.numero) + '</b>' +
          (o.valor ? ' · ' + _rs(o.valor) : '') + '<br>A nota sai da cobrança (aviso e trava). Fica registrado quem liberou e por quê.</div>' +
        '<label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-top:12px">Motivo</label>' +
        '<input id="gn-nf-lib-motivo" style="' + inp + '" placeholder="Ex.: nota devolvida ao fornecedor">' +
        '<label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-top:10px">Nome (mestre)</label>' +
        '<input id="gn-nf-lib-nome" autocomplete="off" style="' + inp + '">' +
        '<label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-top:10px">Senha</label>' +
        '<input id="gn-nf-lib-senha" type="password" autocomplete="off" style="' + inp + '">' +
        '<div id="gn-nf-lib-erro" style="font-size:12px;color:#b91c1c;font-weight:700;min-height:16px;margin-top:8px"></div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px">' +
          '<button id="gn-nf-lib-cancelar" style="border:none;border-radius:11px;padding:11px;font-weight:700;background:#e2e8f0;color:#111;font-family:inherit;cursor:pointer">Cancelar</button>' +
          '<button id="gn-nf-lib-ok" style="border:none;border-radius:11px;padding:11px;font-weight:800;background:#047857;color:#fff;font-family:inherit;cursor:pointer">Liberar</button>' +
        '</div></div>';
      document.body.appendChild(m);
      var q = function (id) { return m.querySelector('#' + id); };
      var fim = function (v) { m.remove(); resolve(v); };
      q('gn-nf-lib-cancelar').onclick = function () { fim(false); };
      q('gn-nf-lib-ok').onclick = function () {
        var motivo = q('gn-nf-lib-motivo').value.trim(), nome = q('gn-nf-lib-nome').value.trim(), senha = q('gn-nf-lib-senha').value;
        var erro = q('gn-nf-lib-erro');
        if (motivo.length < 5) { erro.textContent = 'Escreva o motivo (pelo menos 5 letras).'; return; }
        if (!nome || !senha) { erro.textContent = 'Nome e senha de um usuário mestre.'; return; }
        var bt = q('gn-nf-lib-ok'); bt.disabled = true; bt.textContent = 'Liberando…'; erro.textContent = '';
        fetch(SB_URL + '/rest/v1/rpc/gn_nf_nota_liberar', {
          method: 'POST',
          headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_nome: nome, p_senha: senha, p_loja_slug: o.slug, p_numero: String(o.numero), p_motivo: motivo, p_loja_nome: o.lojaNome || null }),
        }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (r.ok) { _cacheLimpar(); fim(true); return; }
            bt.disabled = false; bt.textContent = 'Liberar';
            erro.textContent = (j && j.message) || 'Não deu pra liberar agora. Tente de novo.';
          });
        }).catch(function () { bt.disabled = false; bt.textContent = 'Liberar'; erro.textContent = 'Sem conexão. Tente de novo.'; });
      };
    });
  }

  window.gnNfSemana = { DESDE: DESDE, COMECA: COMECA, MINIMO: MINIMO, CARGOS: CARGOS, calcular: calcular, pendentes: pendentes, _semanas: _semanas,
    NOTAS_COMECA: NOTAS_COMECA, NOTAS_DIAS: NOTAS_DIAS, tokens: tokens, detalheSemana: detalheSemana, notasAtrasadas: notasAtrasadas, notasValendo: notasValendo, NOTAS_RECEBIDAS_DESDE: NOTAS_RECEBIDAS_DESDE, notaCobravel: notaCobravel, liberarNota: liberarNota };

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
  function _dm(i) { return String(i).slice(8, 10) + '/' + String(i).slice(5, 7); }
  function rotulo(s) { return 'Semana de ' + _dm(s.ini) + ' a ' + _dm(s.fim); }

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
      if (_iso(new Date(hoje)) < COMECA) return Promise.resolve(livre);
      var chave = [sess.id, loja, _iso(hoje)].join('|');
      if (!opts.semCache && _cacheOk(chave)) return Promise.resolve(livre);
      var pNotas = notasValendo(hoje) ? notasAtrasadas(sess.loja, { hoje: hoje }) : Promise.resolve([]);
      return Promise.all([calcular(sess.loja, { hoje: hoje, comNotas: true }), pNotas]).then(function (x) {
        var res = x[0], notas = x[1] || [];
        var pend = res ? pendentes(res) : [];
        if (window.gnTravasRegistro) window.gnTravasRegistro('nf_acesso', sess.loja, ['nota_fiscal'],
          pend.length ? [{ tipo: 'nota_fiscal', detalhe: rotulo(pend[0]) }]
            : notas.length ? [{ tipo: 'nota_fiscal', detalhe: notas.length + ' nota(s) sem lançar há mais de ' + NOTAS_DIAS + ' dias' }] : []);
        if (!pend.length && !notas.length) { _cacheGravar(chave); return livre; }
        _cacheLimpar();
        return { bloqueado: true, pend: pend, notas: notas };
      }).catch(function (e) { _log('nfAcesso:verificar', e); return livre; });
    } catch (e) { _log('nfAcesso:verificar', e); return Promise.resolve(livre); }
  }

  var _overlay = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function _detalheHtml(s) {
    var det = detalheSemana(s.notas);
    if (!det) return '';
    var lin = function (txt, extra) { return '<div style="font-size:12px;line-height:1.45;margin-top:6px;' + (extra || '') + '">' + txt + '</div>'; };
    var h = '';
    if (det.outra.length) {
      h += '<div class="gn-nf-outra" style="background:rgba(251,191,36,.18);border:1px solid rgba(251,191,36,.6);border-radius:9px;padding:8px 10px;margin-top:8px">' +
        '<div style="font-size:12.5px;font-weight:800;color:#fde68a">⚠️ ' + (det.outra.length === 1 ? 'Nota desta semana lançada com data de outra semana' : det.outra.length + ' notas desta semana lançadas com data de outra semana') + '</div>' +
        det.outra.slice(0, 5).map(function (n) {
          return lin('NF <b>' + esc(n.numero) + '</b> · ' + esc(n.fornecedor) + ' (chegou ' + _dm(n.recebidoEm) + ') — lançada com data <b>' + (n.dataNF ? _dm(n.dataNF) : 'em branco') + '</b>', 'margin-top:4px');
        }).join('') + (det.outra.length > 5 ? lin('+ ' + (det.outra.length - 5) + ' nota(s)', 'opacity:.8') : '') +
        lin('Se a data impressa na nota é desta semana, corrija a <b>Data NF</b> nas Entradas: a nota passa a contar aqui.', 'opacity:.9') +
      '</div>';
    }
    if (det.falta.length) {
      var tot = det.falta.reduce(function (a, n) { return a + n.valor; }, 0);
      h += '<div class="gn-nf-falta">' + lin('🧾 <b>Não lançadas (' + det.falta.length + ') — ' + _rs(tot) + ':</b>') +
        det.falta.slice(0, 10).map(function (n) {
          return '<div class="gn-nf-falta-item" style="font-size:12px;opacity:.92;margin-top:2px">• NF <b>' + esc(n.numero) + '</b> · ' + esc(n.fornecedor) + ' · ' + _rs(n.valor) + '</div>';
        }).join('') + (det.falta.length > 10 ? '<div style="font-size:12px;opacity:.8;margin-top:2px">+ ' + (det.falta.length - 10) + ' nota(s) — lista completa em Lojas › Entradas</div>' : '') +
      '</div>';
    }
    if (det.semNumero.valor > 0) {
      h += '<div class="gn-nf-semnum">' + lin('📄 <b>' + _rs(det.semNumero.valor) + '</b> chegou sem número de nota na Entrega (' + det.semNumero.forn.slice(0, 3).map(esc).join(', ') + (det.semNumero.forn.length > 3 ? '…' : '') + '): lance pela nota em papel, com a data dela.', 'opacity:.92') + '</div>';
    }
    return h;
  }
  function _rs(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function mostrar(sess, r) {
    if (window.gnCaixaLivreDeTravas && window.gnCaixaLivreDeTravas(sess)) { fechar(); return; }   // Caixa não trava gerente/sub (gn-travas-registro.js)
    fechar();
    var el = document.createElement('div');
    el.id = 'gn-nf-bloqueio';
    el.setAttribute('style', 'position:fixed;inset:0;z-index:2147483642;background:#7f1d1d;color:#fff;' +
      'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-y:auto;padding:22px 18px;box-sizing:border-box');
    var pend = r.pend || [], notas = r.notas || [];
    var linhas = pend.map(function (s) {
      return '<div class="gn-nf-semana" style="background:rgba(0,0,0,.22);border-radius:12px;padding:11px 13px;margin-top:10px">' +
        '<div style="font-size:13px;font-weight:800">' + rotulo(s) + '</div>' +
        '<div style="font-size:12px;opacity:.92;margin-top:3px">Recebido (confirmado na Entrega): <b>' + _rs(s.recebido) + '</b>' + (s.itens ? ' · ' + s.itens + ' itens' : '') + '</div>' +
        '<div style="font-size:12px;opacity:.92;margin-top:1px">NF lançada: <b>' + _rs(s.lancado) + '</b> — mínimo pra liberar: ' + _rs(s.minimo) + '</div>' +
        _detalheHtml(s) +
      '</div>';
    }).join('');
    var linhasNotas = notas.length ? '<div class="gn-nf-notas" style="background:rgba(0,0,0,.22);border-radius:12px;padding:11px 13px;margin-top:10px">' +
      '<div style="font-size:13px;font-weight:800">' + notas.length + ' nota' + (notas.length > 1 ? 's' : '') + ' recebida' + (notas.length > 1 ? 's' : '') + ' há mais de ' + NOTAS_DIAS + ' dias e não lançada' + (notas.length > 1 ? 's' : '') + '</div>' +
      notas.slice(0, 12).map(function (n) {
        return '<div class="gn-nf-nota" style="font-size:12px;opacity:.92;margin-top:4px">' + esc(n.fornecedor) + ' · NF <b>' + esc(n.numero) + '</b> · ' +
          _rs(Number(n.nota_valor) || Number(n.recebido) || 0) + ' · recebida ' + _dm(n.recebido_em) + '</div>';
      }).join('') + (notas.length > 12 ? '<div style="font-size:12px;opacity:.8;margin-top:4px">+ ' + (notas.length - 12) + ' nota(s) — lista completa em Lojas › Entradas</div>' : '') +
      '</div>' : '';
    var so = !pend.length;
    el.innerHTML = '<div style="max-width:520px;margin:0 auto">' +
      '<div style="font-size:40px;line-height:1">🧾</div>' +
      '<div style="font-size:19px;font-weight:800;margin-top:8px">' + (so ? 'Notas fiscais recebidas e não lançadas' : 'Notas fiscais da semana não lançadas') + '</div>' +
      '<div style="font-size:13px;line-height:1.5;margin-top:8px;opacity:.95">A loja confirmou o recebimento das mercadorias, mas as notas não foram lançadas. ' +
        'Até lançar, os apps ficam fechados pra gerente e sub. Lance no app <b>Lojas › Entradas</b>, <b>com a data da nota</b>' +
        (pend.length ? ' — a semana libera quando o lançado chegar à metade do recebido' : '') +
        (notas.length ? (pend.length ? '; ' : ' — ') + 'cada nota abaixo libera quando o número dela aparecer nas Entradas (o mesmo número digitado na Entrega)' : '') + '.</div>' +
      linhas + linhasNotas +
      '<button id="gn-nf-lancar" style="width:100%;margin-top:14px;background:#fff;color:#7f1d1d;border:none;border-radius:12px;padding:13px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit">🧾 Lançar as notas no app Lojas</button>' +
      (window.gnTravaVideoHtml ? window.gnTravaVideoHtml('nota_fiscal') : '') +
      '<button id="gn-nf-rever" style="width:100%;margin-top:8px;background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5);border-radius:12px;padding:11px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">Já lancei — verificar de novo</button>' +
      window.gnTravaSairHtml() +
      '<div style="font-size:11px;opacity:.75;margin-top:12px;line-height:1.5">Supervisão e Master não são bloqueados.</div>' +
    '</div>';
    el.querySelector('#gn-nf-lancar').onclick = function () { location.href = 'gn-lojas.html?tab=entradas'; };
    var rev = el.querySelector('#gn-nf-rever');
    rev.onclick = function () {
      rev.disabled = true; rev.textContent = 'Verificando…';
      _cacheLimpar();
      verificar(sess, { semCache: true }).then(function (x) { if (!x.bloqueado) fechar(); else mostrar(sess, x); });
    };
    document.body.appendChild(el);
    _overlay = el;
  }
  function fechar() { if (_overlay) { _overlay.remove(); _overlay = null; } }
  window.gnNfSemana.verificar = verificar;
  window.gnNfSemana.mostrar = mostrar;
  window.gnNfSemana.fechar = fechar;
  window.gnNfSemana.rotulo = rotulo;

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
  // Porta da nota fiscal: o Lojas, enquanto houver semana/nota cobrada.
  window.gnTravasPortas.nf = function (app, sess) {
    if (!_ehLojas(app)) return Promise.resolve(false);
    return verificar(sess, { app: '' }).then(function (r) { return !!(r && r.bloqueado); });
  };

  function _rodada(forcar) {
    var sess = _lerSessao();
    if (!sess) { fechar(); return; }
    verificar(sess, forcar ? { semCache: true } : {}).then(function (r) {
      if (!r.bloqueado) { fechar(); return; }
      window.gnPortaDeOutraTrava('nf', sess, _app()).then(function (porta) { if (porta) fechar(); else mostrar(sess, r); });
    });
  }
  function _iniciar() {
    if (_ehLojas(_app())) return;   // o Lojas usa só a regra (window.gnNfSemana) na trava dele
    _rodada();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) _rodada(true); });
    setInterval(function () { _rodada(!!_overlay); }, 5 * 60 * 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniciar);
  else _iniciar();
})();
