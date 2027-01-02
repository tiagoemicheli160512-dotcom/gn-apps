/* ── Registro dos bloqueios (26/11/2026) ──────────────────────────────────────────────
   "Quero uma aba no Painel com o ranking das lojas com mais caso de bloqueio — dia,
    semana, mensal e trimestral — isso mostra o quanto a loja faz e os que só fazem por
    obrigação, sem respeitar os prazos."

   Até aqui nenhuma trava deixava rastro. Cada app, ao decidir quais travas estão ativas
   pra uma loja, chama gnTravasRegistro(app, loja, tiposQueEsteAppAvalia, ativas):
     · ativas: [{ tipo, hard, detalhe }] — o que está travando agora;
     · tipos: TODOS os tipos que esse app sabe avaliar (o que não estiver em `ativas` é dado
       como resolvido — por isso cada app só mexe nos tipos dele).
   No banco (rpc gn_travas_sync): 1 linha por loja × tipo × dia, com a hora em que um app viu
   a trava pela 1ª vez e a hora em que viu que ela saiu. Decisões do dono: registrar daqui
   pra frente; 1 caso = 1 tipo de trava num dia, mais o tempo travada.

   Nunca atrapalha o app: só envia quando o conjunto muda (ou a cada 10 min, pra registrar
   que continua), e qualquer erro é engolido. Maglia e GERAL fora (o banco também barra). */
(function () {
  'use strict';
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  var REENVIO_MS = 10 * 60 * 1000;
  var _ult = {};   // app|loja → { sig, em }

  // Nomes que aparecem no ranking. Um tipo por regra de trava (nunca o mesmo tipo em dois
  // apps com regras diferentes — um fecharia o caso do outro).
  var ROTULOS = {
    // Fora de propósito: a escala-acesso (trava a PESSOA de folga/férias/fora do horário) e a
    // presença (confirmação diária que aparece pra toda loja todo dia) — não são prazo perdido.
    vendidos: '🧾 Vendidos do dia', desperdicio: '🗑 Desperdício', utensilios: '🍴 Utensílios (mínimo cadastrado)',
    validade: '⏳ Validade vencida', semlanc: '✅ Avarias/utensílios da semana', caixa: '💵 Caixa de ontem não fechado',
    nota_fiscal: '🧾 Nota fiscal', entrega: '📦 Confirmação de entrega', barris_contagem: '🍺 Contagem de barris',
    carnes: '🥩 Contagem de carnes', abertura: '☀️ Check-list de abertura', operacional: '⚙️ Check-list operacional',
    banda: '🎵 Banda', escala_chk: '📅 Escala (Check-list)', folgas: '📅 Folgas da semana sem confirmar', banco_horas: '⏱ Banco de horas', salario: '💰 Salário',
    cadastro: '🪪 Cadastro de funcionário',
    emprestimo: '⇄ Empréstimo sem confirmar (3 dias)',
    venda_hist: '📅 Vendas de 2026 (comparativo 2027)',
  };

  function userKey(loja) {
    if (!loja) return null;
    var i = window.gnLojaPorChave ? window.gnLojaPorChave(loja) : null;
    var k = i ? i.userKey : String(loja).toUpperCase();
    if (k === 'SAO_GONCALO') k = 'SÃO GONÇALO';
    return String(k).toUpperCase().replace('AMÉRICA', 'AMERICA');
  }

  function registrar(app, loja, tipos, ativas) {
    try {
      var k = userKey(loja);
      if (!k || k === 'GERAL' || k === 'MAGLIA' || !tipos || !tipos.length) return Promise.resolve(false);
      var lista = (ativas || []).filter(function (a) { return a && a.tipo && tipos.indexOf(a.tipo) >= 0; })
        .map(function (a) { return { tipo: a.tipo, hard: !!a.hard, detalhe: a.detalhe ? String(a.detalhe).slice(0, 300) : null }; });
      var chave = app + '|' + k;
      var sig = JSON.stringify([tipos.slice().sort(), lista.map(function (a) { return a.tipo + (a.hard ? '!' : ''); }).sort()]);
      var u = _ult[chave], agora = Date.now();
      if (u && u.sig === sig && agora - u.em < REENVIO_MS) return Promise.resolve(false);
      _ult[chave] = { sig: sig, em: agora };
      return fetch(SB_URL + '/rest/v1/rpc/gn_travas_sync', {
        method: 'POST',
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_loja: k, p_app: app, p_tipos: tipos, p_ativas: lista }),
      }).then(function (r) { if (!r.ok) { delete _ult[chave]; } return r.ok; })
        .catch(function () { delete _ult[chave]; return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  window.gnTravasRegistro = registrar;

  /* ── O Caixa não trava pra gerente e sub (19/12/2026, decisão do dono) ──────────────
     Bangu e Nova Iguaçu não fecharam o caixa de 18/12: a trava de Entrega liga à meia-noite
     de sexta (prazo) — bem na hora do fechamento da noite — e fechou o Caixa no meio. Caixa
     sem fechar trava a Home no dia seguinte (bloqueio do caixa de ontem) e o financeiro.
     Regra: no app Caixa, nenhuma trava de outro assunto (NF, Entrega, validade, utensílios,
     avarias, escala/folga, vendas 2026, avaliações, desperdício) abre a tela pra gerente e
     sub; os outros apps continuam fechados. O registro dos bloqueios continua igual (cada
     trava é avaliada e registrada; só não cobre o Caixa). Cada gn-*-acesso.js pergunta isto
     antes de mostrar a tela. */
  var CAIXA_LIVRE_CARGOS = ['gerente', 'sub_gerente', 'subgerente'];
  window.gnCaixaLivreDeTravas = function (sess, path) {
    var app = String(path != null ? path : (location.pathname || ''));
    if (!/gn-caixa(\.html)?$/.test(app)) return false;
    var c = String((sess && (sess.cargo || (sess.user && sess.user.cargo))) || '').toLowerCase().replace(/[\s-]+/g, '_');
    return CAIXA_LIVRE_CARGOS.indexOf(c) >= 0;
  };
  window.GN_TRAVAS_ROTULOS = ROTULOS;

  /* ── "Como resolver" dentro da trava (02/01/2027, pedido do dono) ─────────────────────
     "Quando aparecesse as abas das travas, mostrar o vídeo como a pessoa tem que fazer, o que ela
      precisa fazer para poder destravar."
     Tipo da trava → assuntos da Ajuda (gn-ajuda-conteudo.js), o principal primeiro; v: tem vídeo.
     Toda tela de trava põe gnTravaVideoHtml(tipo). A folha (gn-trava-video.js) e o vídeo só baixam no
     toque, e ela abre POR CIMA: fechar volta para a trava, que não muda em nada. Trava nova: uma linha aqui. */
  var RESOLVER = {
    nota_fiscal: { v: 1, a: ['lj-nota', 'lj-numero', 'lj-sem-nota'] }, entrega: { v: 1, a: ['lj-entrega', 'lj-sem-nota'] },
    barris_contagem: { v: 1, a: ['lj-barris'] }, emprestimo: { a: ['lj-emprestimo'] },
    validade: { v: 1, a: ['chk-vencido'] }, carnes: { v: 1, a: ['chk-carnes'] }, vendidos: { v: 1, a: ['chk-vendidos'] },
    abertura: { v: 1, a: ['chk-rotina'] }, operacional: { v: 1, a: ['chk-rotina'] },
    escala: { v: 1, a: ['chk-escala'] }, escala_chk: { a: ['chk-escala-ontem', 'chk-escala'] }, folgas: { v: 1, a: ['chk-folgas'] },
    banda: { a: ['chk-banda'] }, banco_horas: { a: ['chk-banco'] }, salario: { a: ['chk-salario'] }, cadastro: { a: ['chk-cadastro'] },
    utensilios: { a: ['chk-contar-pecas', 'chk-utensilios'] }, desperdicio: { a: ['chk-desperdicio'] },
    semlanc: { v: 1, a: ['in-semana', 'chk-utensilios'] }, caixa: { v: 1, a: ['caixa-fechar', 'caixa-lancar'] }, avaliacoes: { v: 1, a: ['av-equipe'] },
  };
  window.GN_TRAVAS_RESOLVER = RESOLVER;
  window.gnTravaVideoHtml = function (tipo, estilo) {
    var r = RESOLVER[tipo]; if (!r) return '';
    return '<button type="button" class="gn-trava-video-bt" data-tipo="' + tipo + '" onclick="event.stopPropagation();window.gnTravaVideo(\'' + tipo + '\',this)" style="display:block;width:100%;box-sizing:border-box;' +
      'margin-top:8px;background:#FFF0D6;color:#7A3E00;border:1px solid #F0C27A;border-radius:12px;padding:12px;min-height:46px;font-size:14px;font-weight:800;line-height:1.25;text-align:center;cursor:pointer;font-family:inherit;' + (estilo || '') + '">' +
      (r.v ? '▶ Ver o vídeo: como fazer' : '📖 Ver o passo a passo: como fazer') + '</button>';
  };
  var _pedidos = {};
  function _script(src, pronto) {       // falhou: some da lista, para o próximo toque tentar de novo
    return _pedidos[src] || (_pedidos[src] = new Promise(function (ok, erro) {
      if (pronto()) return ok();
      var s = document.createElement('script'); s.src = src;
      s.onload = function () { if (pronto()) ok(); else s.onerror(); };
      s.onerror = function () { delete _pedidos[src]; s.remove(); erro(new Error(src)); };
      document.head.appendChild(s);
    }));
  }
  window.gnTravaVideo = function (tipo, bt) {
    var r = RESOLVER[tipo], txt = bt && bt.innerHTML; if (!r) return Promise.resolve(false);
    if (bt) { bt.disabled = true; bt.textContent = 'Abrindo…'; }
    var volta = function () { if (bt) { bt.disabled = false; bt.innerHTML = txt; } };
    return Promise.all([_script('gn-ajuda-conteudo.js', function () { return !!window.gnAjuda; }), _script('gn-trava-video.js', function () { return !!window.gnTravaVideoAbrir; })])
      .then(function () { volta(); return window.gnTravaVideoAbrir(r.a); })
      .catch(function () { volta(); if (bt) bt.textContent = 'Sem internet agora. Toque para tentar de novo'; if (bt) setTimeout(volta, 4000); return false; });
  };

  /* ── Mestre: ver em que a loja está travada, sem travar nada (10/12/2026) ──────────────
     "No bloqueios dos app, eu como mestre não vejo ao entrar na loja. É possível aparecer só
      pra senha mestra ao entrar na loja, em que eles estão travadas naquele momento. Sem
      continuar travando nada."
     As travas nunca pegam o mestre (cada script libera o cargo), então ele não via nada.
     Ao abrir uma loja (gn_last_loja, gravado pelo Painel › Trocar loja e pelo seletor de cada
     app), o mestre vê um quadro com as travas ABERTAS HOJE daquela loja no registro acima —
     o que os apps viram travando quando alguém da loja abriu. Só leitura: nada é travado,
     gravado nem resolvido daqui. Mostra de novo ao trocar de loja ou depois de 20 min. */
  var MESTRE_CARGOS = ['mestre'];
  var MESTRE_REPETE_MS = 20 * 60 * 1000;
  var MESTRE_VISTO = 'gn_travas_mestre_v1';
  function _sessao() {
    try {
      var s = JSON.parse(localStorage.getItem('gn_session_v1') || 'null');
      if (!s || !s.ts || Date.now() - s.ts > 43200000) return null;
      return s;
    } catch (e) { return null; }
  }
  function _lojaAberta() {
    try {
      var l = JSON.parse(localStorage.getItem('gn_last_loja') || 'null');
      if (!l || !l.loja || Date.now() - (l.ts || 0) > 43200000) return null;
      return l.loja;
    } catch (e) { return null; }
  }
  function _hojeISO(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // Hora de Brasília (UTC−3) fixa: o registro é da rede toda, não do fuso de quem olha.
  function _hm(ts) { var d = new Date(new Date(ts).getTime() - 3 * 3600000); return isNaN(d) ? '' : ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function _esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function _nomeLoja(k) {
    var i = window.gnLojaPorChave ? window.gnLojaPorChave(k) : null;
    return (i && i.display) || k;
  }
  function _lojaForaDoQuadro(k) {
    if (!k || k === 'GERAL' || k === 'MAGLIA') return true;
    var i = window.gnLojaPorChave ? window.gnLojaPorChave(k) : null;
    return !!(i && i.inativa);          // loja inativa não é cobrada (CLAUDE.md)
  }
  function abertasHoje(lojaKey) {
    var k = userKey(lojaKey);
    var url = SB_URL + '/rest/v1/gn_travas_registro?loja=eq.' + encodeURIComponent(k) + '&dia=eq.' + _hojeISO() +
      '&resolvido_em=is.null&select=tipo,app,hard,detalhe,primeiro_em,ultimo_visto_em&order=hard.desc,primeiro_em.asc';
    return fetch(url, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  var _quadro = null, _pilula = null, _ultimoVisto;   // undefined = ainda não olhou nesta tela
  function _fechar() { if (_quadro) { _quadro.remove(); _quadro = null; } }
  function _quadroHtml(nome, rows) {
    var itens = rows.map(function (r) {
      var rot = ROTULOS[r.tipo] || r.tipo;
      return '<div class="gn-tm-item" style="border-left:3px solid ' + (r.hard ? '#dc2626' : '#d97706') + ';padding:5px 8px;margin:5px 0;background:rgba(0,0,0,.03);border-radius:6px">' +
        '<div style="font-weight:800">' + _esc(rot) + ' <span style="font-size:10px;font-weight:700;color:' + (r.hard ? '#dc2626' : '#b45309') + '">' + (r.hard ? '· fecha o app' : '· trava/aviso') + '</span></div>' +
        (r.detalhe ? '<div style="color:#444">' + _esc(r.detalhe) + '</div>' : '') +
        '<div style="font-size:10px;color:#777">desde ' + _hm(r.primeiro_em) + ' · visto travando às ' + _hm(r.ultimo_visto_em) + (r.app ? ' (app ' + _esc(r.app) + ')' : '') + '</div></div>';
    }).join('');
    return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><div style="font-weight:900;font-size:13px;flex:1">🔒 ' + _esc(nome) + ' — travada agora em ' + rows.length + ' ' + (rows.length === 1 ? 'ponto' : 'pontos') + '</div>' +
      '<button type="button" id="gn-tm-ok" style="border:none;background:#111;color:#fff;border-radius:7px;padding:5px 12px;font-weight:800;cursor:pointer;font-family:inherit">OK</button></div>' +
      itens +
      '<a id="gn-tm-testar" href="gn-testar-travas.html?loja=' + encodeURIComponent(nome) + '" style="display:block;text-align:center;border:1px solid #bbb;border-radius:8px;padding:9px;margin-top:6px;font-weight:800;color:#111;text-decoration:none">🧪 Ver como o gerente (teste, não grava)</a>' +
      '<div style="font-size:10px;color:#777;margin-top:4px;line-height:1.4">Só o mestre vê este quadro, e ele não trava nada. Mostra o que os apps registraram travando hoje, quando alguém da loja abriu.</div>';
  }
  function _mostrar(lojaKey, rows) {
    _fechar();
    if (_pilula) { _pilula.remove(); _pilula = null; }
    var nome = _nomeLoja(lojaKey);
    if (!rows || !rows.length) {
      _quadro = document.createElement('div');
      _quadro.id = 'gn-travas-mestre';
      _quadro.setAttribute('data-vazio', '1');
      _quadro.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:99990;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;border-radius:10px;padding:8px 14px;font:600 12px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.15);max-width:calc(100vw - 32px)';
      _quadro.textContent = '✅ ' + nome + ': nenhuma trava registrada hoje.';
      document.body.appendChild(_quadro);
      var q = _quadro; setTimeout(function () { if (_quadro === q) _fechar(); }, 5000);
      return;
    }
    _quadro = document.createElement('div');
    _quadro.id = 'gn-travas-mestre';
    _quadro.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:99990;background:#fff;color:#111;border:1px solid rgba(0,0,0,.15);border-radius:12px;padding:10px 12px;font:12px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25);width:420px;max-width:calc(100vw - 32px);max-height:60vh;overflow:auto';
    _quadro.innerHTML = _quadroHtml(nome, rows);
    document.body.appendChild(_quadro);
    _quadro.querySelector('#gn-tm-ok').onclick = function () {
      _fechar();
      // Fica uma pílula pra reabrir sem esperar os 20 min.
      _pilula = document.createElement('button');
      _pilula.type = 'button'; _pilula.id = 'gn-travas-mestre-pilula';
      _pilula.textContent = '🔒 ' + rows.length;
      _pilula.title = 'Travas de ' + nome + ' hoje';
      _pilula.style.cssText = 'position:fixed;left:12px;bottom:84px;z-index:99989;border:none;border-radius:999px;background:#dc2626;color:#fff;font:800 12px system-ui,sans-serif;padding:6px 11px;box-shadow:0 4px 12px rgba(0,0,0,.25);cursor:pointer';
      _pilula.onclick = function () { verificarMestre(true); };
      document.body.appendChild(_pilula);
    };
  }
  function verificarMestre(forcar) {
    var s = _sessao();
    if (!s || MESTRE_CARGOS.indexOf(String(s.cargo || '').toLowerCase()) < 0) return Promise.resolve(null);
    var aberta = _lojaAberta();
    var k = aberta ? userKey(aberta) : null;
    var primeira = _ultimoVisto === undefined, trocou = !primeira && _ultimoVisto !== k;
    _ultimoVisto = k;
    if (!k || _lojaForaDoQuadro(k)) {
      if (_pilula) { _pilula.remove(); _pilula = null; }
      if (trocou) _fechar();
      return Promise.resolve(null);
    }
    // Trocou de loja nesta tela: mostra sempre. Ao abrir um app (1ª olhada), só se não
    // mostrou esta loja nos últimos 20 min — senão repetiria a cada app da mesma loja.
    var visto = null;
    try { visto = JSON.parse(sessionStorage.getItem(MESTRE_VISTO) || 'null'); } catch (e) {}
    var jaVisto = visto && visto.loja === k && Date.now() - visto.ts < MESTRE_REPETE_MS;
    if (!forcar && !trocou && !(primeira && !jaVisto)) return Promise.resolve(null);
    try { sessionStorage.setItem(MESTRE_VISTO, JSON.stringify({ loja: k, ts: Date.now() })); } catch (e) {}
    return abertasHoje(k).then(function (rows) {
      if (rows === null) return null;           // erro de rede: não mostra nada (nunca atrapalha)
      if (userKey(_lojaAberta() || '') !== k) return rows;   // trocou de loja no meio
      if (document.body) _mostrar(k, rows);
      return rows;
    });
  }
  function _iniciarMestre() {
    var s = _sessao();
    if (!s || MESTRE_CARGOS.indexOf(String(s.cargo || '').toLowerCase()) < 0) return;
    verificarMestre(false);
    // gn_last_loja muda na mesma aba sem evento: confere a cada 2 s (só leitura local).
    setInterval(function () { verificarMestre(false); }, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniciarMestre);
  else setTimeout(_iniciarMestre, 0);
  window.gnTravasMestre = { verificar: verificarMestre, abertasHoje: abertasHoje, REPETE_MS: MESTRE_REPETE_MS };
})();
