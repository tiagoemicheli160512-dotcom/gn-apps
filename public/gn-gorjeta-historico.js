/* ── 🕘 Gorjetas: um histórico só (02/01/2027) ──────────────────────────────────────────────
   Pente fino aprovado pelo dono ("funcional e direto. Sem repetição"). Log e Auditoria contavam a
   mesma história em duas abas: o Log com "Atualização" repetida dezenas de vezes e sem dizer o quê,
   a Auditoria com o que pesa (quem removeu pessoa, mexeu no pool, registrou ou apagou saída).
   Agora é uma aba, com a chave Tudo / Importantes:
     · Importantes = gn_comissoes_auditoria da loja (os mesmos 150 últimos de antes);
     · Tudo = isso mais as edições deste aparelho, juntas por pessoa, semana e dia ("12 edições").
       A remoção de pessoa saía nas duas; aqui aparece uma vez.
   Nada muda no que é GRAVADO (setWD, _logAuditoriaCom) nem em quem vê: quem só tinha o Log no
   cadastro vê só as edições; quem só tinha a Auditoria, só as importantes.
   gn_gj_historico='antigo' volta as duas abas. */
(function () {
  'use strict';
  var pode = { log: true, aud: true }, filtro = 'tudo', falhou = false, pedido = 0;

  function ligado() { try { return localStorage.getItem('gn_gj_historico') !== 'antigo'; } catch (e) { return true; } }
  // A permissão do cadastro tem 'log' e 'auditoria'; a tela é uma só. Qualquer das duas abre.
  function ajustar() {
    pode = { log: true, aud: true };
    if (!ligado() || !abasPermitidas) return;
    pode = { log: abasPermitidas.indexOf('log') >= 0, aud: abasPermitidas.indexOf('auditoria') >= 0 };
    if (!pode.log && !pode.aud) return;
    abasPermitidas = abasPermitidas.filter(function (a) { return a !== 'auditoria' && a !== 'log'; }).concat('log');
  }
  // "02/01/2027, 14:10:05" (toLocaleString pt-BR) → Date
  function quando(ts) { var m = /(\d{2})\/(\d{2})\/(\d{4})\D+(\d{2}):(\d{2})(?::(\d{2}))?/.exec(ts || ''); return m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)) : null; }
  function hora(d) { return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function diaDe(d) { return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''); }

  function linhas() {
    var out = [], nomes = {};
    if (pode.aud) auditoriaComItems.forEach(function (r) {
      var m = AUD_ACOES_COM[r.acao] || { icon: '•', label: r.acao, cor: 'var(--gy)' }, d = new Date(r.criado_em);
      if (r.acao === 'EXCLUIR_FUNCIONARIO' && r.detalhes) nomes[r.detalhes.nome + '|' + r.detalhes.semana] = 1;
      out.push({ d: d, quem: r.usuario, t: m.icon + ' ' + m.label, det: _fmtDetalhesAuditoriaCom(r.acao, r.detalhes), cor: m.cor, peso: true });
    });
    if (pode.log && (filtro === 'tudo' || !pode.aud)) {
      var junto = {};
      logEntries.forEach(function (e) {
        var d = quando(e.ts); if (!d) return;
        var rem = /^Funcionário removido \((.*?) — /.exec(e.desc || '');
        if (rem && nomes[rem[1] + '|' + e.semana]) return;                       // já está nas importantes
        if ((e.desc || 'Atualização') !== 'Atualização') { out.push({ d: d, quem: e.usuario, t: e.desc === 'TURNO_MEIO_EXPEDIENTE' ? 'Marcou meio expediente' : e.desc, det: e.semana }); return; }
        var k = [e.usuario, e.semana, d.toDateString()].join('|'), j = junto[k];
        if (!j) out.push(j = junto[k] = { d: d, quem: e.usuario, n: 0, sem: e.semana, de: d });
        j.n++; if (d > j.d) j.d = d; if (d < j.de) j.de = d;
      });
      out.forEach(function (j) { if (!j.n) return; j.t = j.n === 1 ? '1 edição na ' + j.sem : j.n + ' edições na ' + j.sem; j.det = j.n === 1 ? '' : 'das ' + hora(j.de) + ' às ' + hora(j.d); });
    }
    return out.sort(function (a, b) { return b.d - a.d; });
  }

  function desenhar(ct) {
    var l = linhas(), dia = '', dois = pode.log && pode.aud;
    var html = l.map(function (x) {
      var dd = diaDe(x.d), cab = dd === dia ? '' : '<div class="gjh-dia">' + dd + '</div>'; dia = dd;
      return cab + '<div class="log-item gjh-l"><div style="font-weight:700;' + (x.peso ? 'color:' + x.cor : 'color:var(--txt)') + '">' + escapeHtml(x.t) + '</div>' +
        (x.det ? '<div class="gjh-d">' + escapeHtml(x.det) + '</div>' : '') + '<div class="gjh-q">👤 ' + escapeHtml(x.quem || '—') + ' · ' + hora(x.d) + '</div></div>';
    }).join('');
    var erro = window._lastSyncErr ? '<div class="gjh-erro">⚠️ Não salvou na nuvem: ' + escapeHtml(window._lastSyncErr) + '</div>' : '';
    if (falhou && pode.aud) erro += '<div class="gjh-erro">⚠️ Não deu para ler as ações importantes agora. Toque em Atualizar.</div>';
    ct.innerHTML = CSS + '<div class="pad gjh">' +
      '<div class="row-sb" style="margin-bottom:10px"><div class="sec-title" style="margin:0">◄ Histórico</div><button type="button" class="gjh-at">↓ Atualizar</button></div>' + erro +
      (dois ? '<div class="gjh-chave" role="group" aria-label="O que mostrar">' + [['tudo', 'Tudo'], ['importantes', 'Importantes']].map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (filtro === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' : '') +
      (html || '<div class="empty"><div class="ei">📭</div>Nenhum registro ainda</div>') +
      '<div class="row-sb gjh-pe"><span>Usuário: ' + escapeHtml(usuarioAtual || '') + '</span><button type="button" onclick="trocarUsuario()">Trocar usuário</button></div></div>';
    ct.querySelector('.gjh-at').onclick = function () { ler(ct); carregarDaNuvem(false, true); };
    Array.prototype.forEach.call(ct.querySelectorAll('[data-f]'), function (b) { b.onclick = function () { filtro = b.dataset.f; desenhar(ct); }; });
  }
  function ler(ct) {
    if (!pode.aud) { desenhar(ct); return Promise.resolve(); }
    var meu = ++pedido;
    return fetch(SB_URL + '/rest/v1/gn_comissoes_auditoria?loja=eq.' + LOJA + '&order=criado_em.desc&limit=150', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON } })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { auditoriaComItems = Array.isArray(d) ? d : []; falhou = false; }, function () { falhou = true; })
      .then(function () { if (meu === pedido && state.tab === 'log') desenhar(ct); });
  }
  function render(ct) {
    if (!abasPermitidas) pode = { log: true, aud: true };
    if (!pode.aud || auditoriaComItems.length) desenhar(ct);
    else ct.innerHTML = '<div class="pad"><div class="empty"><div class="ei">⏳</div>Carregando o histórico...</div></div>';
    ler(ct);
  }

  var CSS = '<style>.gjh .gjh-at{white-space:nowrap;background:var(--bl);color:#fff;border:none;padding:6px 14px;min-height:40px;border-radius:9px;font-size:12px;font-weight:700;cursor:pointer}' +
    '.gjh-chave{display:flex;gap:6px;margin-bottom:12px}.gjh-chave button{flex:1;max-width:190px;min-height:44px;border:1px solid var(--bd);background:var(--bg2);color:var(--txt);border-radius:12px;font-size:13px;font-weight:700;font-family:inherit;cursor:pointer}' +
    '.gjh-chave button[aria-pressed=true]{border-color:var(--or,#E8580A);box-shadow:inset 0 0 0 1px var(--or,#E8580A)}' +
    '.gjh-dia{font-size:12px;font-weight:800;color:var(--gy);text-transform:capitalize;padding:14px 0 4px;border-bottom:1px solid var(--bd)}' +
    '.gjh .gjh-l{font-size:13px;padding:10px 0;overflow-wrap:anywhere}.gjh-d{font-size:12px;color:var(--gy);margin-top:2px}.gjh-q{font-size:11.5px;color:var(--gy2);margin-top:3px}' +
    '.gjh-erro{background:var(--rdk);border:1px solid var(--rd-bd);color:var(--rd);padding:10px 12px;border-radius:9px;margin-bottom:12px;font-size:12px;overflow-wrap:anywhere}' +
    '.gjh-pe{margin-top:14px;font-size:12px;color:var(--gy)}.gjh-pe button{background:none;border:1px solid var(--bd);color:var(--gy);padding:6px 12px;min-height:40px;border-radius:9px;font-size:12px;cursor:pointer}' +
    '@media(min-width:1000px){.gjh{max-width:900px}.gjh .gjh-l{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1.3fr) 190px;gap:16px;align-items:baseline;font-size:14px}.gjh .gjh-l>*{margin:0}.gjh .gjh-l>.gjh-q{grid-column:3;text-align:right}.gjh-d{font-size:13.5px}}</style>';

  window.gnGorjHist = { ligado: ligado, ajustar: ajustar, render: render, pode: function () { return pode; } };
})();
