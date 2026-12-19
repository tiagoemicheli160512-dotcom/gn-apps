// ─── VENDAS DE 2026 PRO COMPARATIVO DE 2027 — LANÇAMENTO, AVISO E TRAVA ─────────────────
// 12/12/2026 — "Preciso criar o comparativo anual para 2027 (…) com as datas como dia das
// mães em destaque (…). Atualmente não temos a venda de todos os meses nem o valor de vendas
// dessas datas e feriados, vamos precisar criar uma tabela pra que as lojas coloquem as
// vendas dessas datas, com prazo de uma semana. Após isso trava e só liberar quando tiver
// lançado."
//
// A venda dia a dia só existe no Check-list (checklist_diario) a partir de jul/ago de 2026
// — cada loja começou num dia. O que vem ANTES do 1º dia lançado a loja preenche aqui:
//   · total de cada mês de 2026 que o Check-list não cobre inteiro ('mes', ref YYYY-MM);
//   · venda do dia de cada data especial de 2026 antes desse 1º dia ('data', ref YYYY-MM-DD).
// "Não abria" (loja ainda não existia / fechou no dia) conta como respondido, sem valor.
// Grava em gn_venda_historico pelo rpc gn_venda_hist_salvar (auditoria VENDA_HISTORICO_2026).
//
// Prazo: até PRAZO aparece só um aviso; a partir de TRAVA fecha todos os apps pra gerente e
// sub (mesma regra da trava de NF) e o próprio formulário fica na tela da trava — resolve
// ali mesmo, então esta trava não tem "porta". Respeita a porta das outras travas.
// Falha aberto: sem sessão, sem rede, qualquer dúvida → passa. Maglia fora (não citada),
// GERAL fora, loja inativa fora.
(function () {
  'use strict';

  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';

  var ANO = 2026;                     // ano que a loja lança (o "ano menos um" de 2027)
  var PRAZO = '2026-12-20';           // último dia pra lançar sem trava
  var TRAVA = '2026-12-21';           // a partir daqui fecha os apps (gerente e sub)
  var CARGOS = ['gerente', 'sub_gerente', 'subgerente'];
  var LOJAS_FORA = ['MAGLIA', 'GERAL'];
  var CACHE_KEY = 'gn_vendahist_cache';
  var CACHE_MS = 10 * 60 * 1000;      // só o "tudo lançado" é cacheado
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  function _log(ctx, e) { try { if (window.gnLogError) window.gnLogError(ctx, e); else console.error('[GN:' + ctx + ']', e); } catch (_) {} }
  function _p2(n) { return ('0' + n).slice(-2); }
  function _iso(d) { return d.getFullYear() + '-' + _p2(d.getMonth() + 1) + '-' + _p2(d.getDate()); }
  function _isoUTC(d) { return d.getUTCFullYear() + '-' + _p2(d.getUTCMonth() + 1) + '-' + _p2(d.getUTCDate()); }
  function _dm(i) { return String(i).slice(8, 10) + '/' + String(i).slice(5, 7); }
  function _dsem(i) { return DSEM[new Date(i + 'T12:00:00').getDay()]; }
  function _esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function _rs(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  // ── Datas especiais calculadas (não dependem de lista digitada ano a ano) ──────────────
  // A lista fixa DATAS_ESPECIAIS_BASE dos apps tinha Carnaval e Sexta-Feira Santa de 2027
  // errados (02/03 e 16/04; o certo é 09/02 e 26/03). Aqui tudo que depende da Páscoa sai da
  // conta (algoritmo de Meeus/Butcher), e Mães/Pais do 2º domingo de maio/agosto.
  function pascoa(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
      f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return _isoUTC(new Date(Date.UTC(y, mes - 1, dia)));
  }
  function _somaDias(iso, n) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return _isoUTC(d); }
  function _nDomingo(y, mes, n) {
    var d = new Date(Date.UTC(y, mes - 1, 1)), c = 0;
    while (true) { if (d.getUTCDay() === 0 && ++c === n) return _isoUTC(d); d.setUTCDate(d.getUTCDate() + 1); }
  }
  // [{ data, nome, chave, tipo }] — `chave` é o que casa a mesma data em anos diferentes
  // (Dia das Mães 10/05/2026 ↔ 09/05/2027). Um dia com duas datas vira uma linha só (a venda
  // é do dia): Réveillon + aniversário de Duque de Caxias, por exemplo.
  function datasAno(ano, lojaChave) {
    var P = pascoa(ano), y = String(ano);
    var l = [
      { data: y + '-01-01', nome: 'Ano Novo', tipo: 'nacional' },
      { data: _somaDias(P, -47), nome: 'Carnaval (Terça)', tipo: 'nacional' },
      { data: _somaDias(P, -2), nome: 'Sexta-Feira Santa', tipo: 'nacional' },
      { data: P, nome: 'Páscoa', tipo: 'comercial' },
      { data: y + '-04-21', nome: 'Tiradentes', tipo: 'nacional' },
      { data: y + '-05-01', nome: 'Dia do Trabalho', tipo: 'nacional' },
      { data: _nDomingo(ano, 5, 2), nome: 'Dia das Mães', tipo: 'comercial' },
      { data: _somaDias(P, 60), nome: 'Corpus Christi', tipo: 'nacional' },
      { data: y + '-06-12', nome: 'Dia dos Namorados', tipo: 'comercial' },
      { data: _nDomingo(ano, 8, 2), nome: 'Dia dos Pais', tipo: 'comercial' },
      { data: y + '-09-07', nome: 'Independência', tipo: 'nacional' },
      { data: y + '-10-12', nome: 'N.Sra. Aparecida', tipo: 'nacional' },
      { data: y + '-11-02', nome: 'Finados', tipo: 'nacional' },
      { data: y + '-11-15', nome: 'Proclamação da República', tipo: 'nacional' },
      { data: y + '-11-20', nome: 'Consciência Negra', tipo: 'nacional' },
      { data: y + '-12-24', nome: 'Véspera de Natal', tipo: 'comercial' },
      { data: y + '-12-25', nome: 'Natal', tipo: 'nacional' },
      { data: y + '-12-31', nome: 'Réveillon', tipo: 'comercial' },
    ];
    try {
      if (lojaChave && window.gnFeriadosLocais) window.gnFeriadosLocais(lojaChave, ano).forEach(function (f) {
        l.push({ data: f.data, nome: f.nome, tipo: f.tipo || 'local' });
      });
    } catch (e) { _log('vendaHist:locais', e); }
    var porData = {};
    l.forEach(function (f) {
      f.chave = f.nome;
      if (!porData[f.data]) porData[f.data] = f;
      else if (porData[f.data].nome.indexOf(f.nome) < 0) porData[f.data] = { data: f.data, nome: porData[f.data].nome + ' / ' + f.nome, chave: porData[f.data].chave, tipo: porData[f.data].tipo };
    });
    return Object.keys(porData).sort().map(function (k) { return porData[k]; });
  }

  // ── O que a loja precisa lançar ────────────────────────────────────────────────────────
  // primeiro = 1º dia com venda no Check-list (null = nunca lançou). Mês entra se o Check-list
  // não cobre ele inteiro (começa depois do dia 1); data entra se é antes do 1º dia. Sem
  // nenhum lançamento: só o que já passou.
  function exigidos(lojaChave, primeiro, hojeISO) {
    var corte = primeiro || hojeISO, out = [];
    for (var m = 1; m <= 12; m++) {
      var ini = ANO + '-' + _p2(m) + '-01', ref = ANO + '-' + _p2(m);
      var fim = _isoUTC(new Date(Date.UTC(ANO, m, 0)));
      if (primeiro ? ini < primeiro : fim < hojeISO)
        out.push({ tipo: 'mes', ref: ref, nome: MESES[m - 1] + '/' + ANO });
    }
    datasAno(ANO, lojaChave).forEach(function (f) {
      if (f.data < corte) out.push({ tipo: 'data', ref: f.data, nome: f.nome });
    });
    return out;
  }
  function pendentes(exig, lancados) {
    var ok = {};
    (lancados || []).forEach(function (r) { if (r && (r.fechada || r.valor != null)) ok[r.tipo + '|' + r.ref] = true; });
    return (exig || []).filter(function (e) { return !ok[e.tipo + '|' + e.ref]; });
  }
  // "35.000,50", "35000,50", "35000.50", "R$ 35.000" → número; vazio → null; lixo → NaN.
  function parseValor(t) {
    var s = String(t == null ? '' : t).replace(/R\$|\s/gi, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
    return Number(s);
  }

  function _lojaInfo(loja) { try { return window.gnLojaPorChave ? window.gnLojaPorChave(loja) : null; } catch (_) { return null; } }
  function _H() { return { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' }; }
  // Estado da loja: { chk, primeiro, lancados, exig, pend }. null = não deu pra ler.
  function carregar(lojaChave, opts) {
    opts = opts || {};
    try {
      var info = _lojaInfo(lojaChave);
      var chk = info && info.chkKey ? info.chkKey : String(lojaChave);
      var hoje = _iso(new Date(opts.hoje || new Date()));
      return Promise.all([
        fetch(SB_URL + '/rest/v1/rpc/gn_venda_inicio', { method: 'POST', headers: _H(), body: '{}' }).then(function (r) { return r.ok ? r.json() : null; }),
        fetch(SB_URL + '/rest/v1/gn_venda_historico?loja=eq.' + encodeURIComponent(chk) + '&select=*', { headers: _H() }).then(function (r) { return r.ok ? r.json() : null; }),
      ]).then(function (a) {
        if (!Array.isArray(a[0]) || !Array.isArray(a[1])) return null;
        var ini = a[0].filter(function (r) { return r.loja === chk; })[0];
        var primeiro = ini ? String(ini.primeiro).slice(0, 10) : null;
        var exig = exigidos(lojaChave, primeiro, hoje);
        return { chk: chk, primeiro: primeiro, lancados: a[1], exig: exig, pend: pendentes(exig, a[1]) };
      }).catch(function (e) { _log('vendaHist:carregar', e); return null; });
    } catch (e) { _log('vendaHist:carregar', e); return Promise.resolve(null); }
  }
  function salvar(chk, usuario, itens) {
    return fetch(SB_URL + '/rest/v1/rpc/gn_venda_hist_salvar', {
      method: 'POST', headers: _H(), body: JSON.stringify({ p_loja: chk, p_usuario: usuario, p_itens: itens }),
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) throw new Error((j && (j.message || j.hint)) || ('Erro ' + r.status));
        return j;
      });
    });
  }
  function valendo(hoje) { return _iso(new Date(hoje || new Date())) >= TRAVA; }

  window.gnVendaHist = { ANO: ANO, PRAZO: PRAZO, TRAVA: TRAVA, CARGOS: CARGOS, MESES: MESES,
    pascoa: pascoa, datasAno: datasAno, exigidos: exigidos, pendentes: pendentes, parseValor: parseValor,
    carregar: carregar, salvar: salvar, valendo: valendo };

  // ── Formulário (usado na trava, no aviso e pelo mestre no Painel) ─────────────────────
  // dest: elemento onde desenhar. opts: { usuario, aoTerminar(estado), titulo, mestre }
  function formulario(dest, est, opts) {
    opts = opts || {};
    var porRef = {};
    (est.lancados || []).forEach(function (r) { porRef[r.tipo + '|' + r.ref] = r; });
    var pendSet = {};
    est.pend.forEach(function (p) { pendSet[p.tipo + '|' + p.ref] = true; });
    // O mestre vê tudo (pra corrigir); a loja vê o que falta + o que já lançou (pode corrigir).
    var linha = function (e) {
      var k = e.tipo + '|' + e.ref, r = porRef[k] || {}, falta = !!pendSet[k];
      var rot = e.tipo === 'mes' ? _esc(e.nome) : _dsem(e.ref) + ' ' + _dm(e.ref) + ' · ' + _esc(e.nome);
      var val = r.valor != null ? Number(r.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
      return '<div class="gnvh-l" data-k="' + _esc(k) + '" style="display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid rgba(0,0,0,.08)">' +
        '<div style="flex:1;min-width:0;font-size:13px;font-weight:' + (falta ? '700' : '500') + '">' + (falta ? '⏳ ' : '✅ ') + rot + '</div>' +
        '<input class="gnvh-v" inputmode="decimal" placeholder="R$ 0,00" value="' + _esc(val) + '"' + (r.fechada ? ' disabled' : '') +
          ' style="width:118px;padding:7px 8px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;text-align:right;font-family:inherit">' +
        '<label style="font-size:11px;color:#475569;display:flex;align-items:center;gap:3px;white-space:nowrap"><input type="checkbox" class="gnvh-f"' + (r.fechada ? ' checked' : '') + '> não abriu</label>' +
      '</div>';
    };
    var meses = est.exig.filter(function (e) { return e.tipo === 'mes'; });
    var datas = est.exig.filter(function (e) { return e.tipo === 'data'; });
    var desde = est.primeiro ? _dm(est.primeiro) + '/' + est.primeiro.slice(0, 4) : null;
    dest.innerHTML =
      '<div style="font-size:12.5px;line-height:1.5;color:#334155">' +
        (desde ? 'O sistema só tem a venda dia a dia desta loja a partir de <b>' + desde + '</b>. ' : 'Esta loja ainda não tem venda lançada no Check-list. ') +
        'Para o <b>comparativo de 2027</b> (cada mês e cada data contra o mesmo período de ' + ANO + '), lance o que falta, ' +
        'tirando do <b>relatório do caixa/PDV</b>: o <b>total do mês</b> (salão + delivery) e a <b>venda do dia</b> de cada data. ' +
        'Se a loja não abria (ainda não existia ou fechou no dia), marque <b>não abriu</b>.</div>' +
      (meses.length ? '<div style="font-size:11px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-top:12px">Total do mês (' + ANO + ')</div>' + meses.map(linha).join('') : '') +
      (datas.length ? '<div style="font-size:11px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-top:12px">Venda do dia — datas especiais (' + ANO + ')</div>' + datas.map(linha).join('') : '') +
      '<div class="gnvh-msg" style="font-size:12px;margin-top:10px;min-height:16px"></div>' +
      '<button class="gnvh-salvar" style="width:100%;margin-top:6px;background:#1d4ed8;color:#fff;border:none;border-radius:12px;padding:13px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit">💾 Salvar</button>';
    dest.querySelectorAll('.gnvh-f').forEach(function (cb) {
      cb.onchange = function () { var i = cb.closest('.gnvh-l').querySelector('.gnvh-v'); i.disabled = cb.checked; if (cb.checked) i.value = ''; };
    });
    var msg = dest.querySelector('.gnvh-msg'), btn = dest.querySelector('.gnvh-salvar');
    btn.onclick = function () {
      var itens = [], erros = [], baixos = [];
      dest.querySelectorAll('.gnvh-l').forEach(function (l) {
        var k = l.getAttribute('data-k'), p = k.split('|'), e = est.exig.filter(function (x) { return x.tipo === p[0] && x.ref === p[1]; })[0];
        var fech = l.querySelector('.gnvh-f').checked, v = parseValor(l.querySelector('.gnvh-v').value), ant = porRef[k];
        if (fech) { if (!ant || !ant.fechada) itens.push({ tipo: p[0], ref: p[1], nome: e.nome, fechada: true }); return; }
        if (v === null) return;
        if (isNaN(v)) { erros.push(e.nome); return; }
        if (ant && !ant.fechada && Number(ant.valor) === v) return;
        if ((p[0] === 'mes' && v < 20000) || (p[0] === 'data' && v < 1000)) baixos.push(e.nome + ': ' + _rs(v));
        itens.push({ tipo: p[0], ref: p[1], nome: e.nome, valor: v });
      });
      if (erros.length) { msg.style.color = '#b91c1c'; msg.textContent = 'Valor que não entendi: ' + erros.join(', ') + '. Use só número, ex.: 35.000,00'; return; }
      if (!itens.length) { msg.style.color = '#b45309'; msg.textContent = 'Nada novo pra salvar. Preencha os valores (ou marque "não abriu").'; return; }
      if (baixos.length && !window.confirm('Estes valores parecem baixos pro período:\n\n' + baixos.join('\n') + '\n\nO mês é o TOTAL do mês e a data é a venda do DIA inteiro (salão + delivery). Salvar mesmo assim?')) return;
      btn.disabled = true; btn.textContent = 'Salvando…'; msg.textContent = '';
      salvar(est.chk, opts.usuario || 'loja', itens).then(function (rows) {
        est.lancados = Array.isArray(rows) ? rows : est.lancados;
        est.pend = pendentes(est.exig, est.lancados);
        try { localStorage.removeItem(CACHE_KEY); } catch (_) {}
        if (opts.aoTerminar) opts.aoTerminar(est);
        else formulario(dest, est, opts);
      }).catch(function (e) {
        btn.disabled = false; btn.textContent = '💾 Salvar';
        msg.style.color = '#b91c1c'; msg.textContent = 'Não salvou: ' + (e && e.message ? e.message : e) + '. Nada foi perdido na tela — tente de novo.';
      });
    };
  }
  window.gnVendaHist.formulario = formulario;

  // ── Sessão e trava ─────────────────────────────────────────────────────────────────────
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
  function _cacheOk(ch) { try { var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return !!(c && c.chave === ch && Date.now() - c.ts < CACHE_MS); } catch (_) { return false; } }
  function _cacheGravar(ch) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ chave: ch, ts: Date.now() })); } catch (_) {} }

  // { nada } | { aviso, est } (antes da trava) | { bloqueado, est }
  function verificar(sess, opts) {
    opts = opts || {};
    var livre = { bloqueado: false };
    try {
      if (!sess || !sess.loja) return Promise.resolve(livre);
      if (CARGOS.indexOf(String(sess.cargo || '').toLowerCase()) < 0) return Promise.resolve(livre);
      var info = _lojaInfo(sess.loja);
      var uk = String(info && info.userKey ? info.userKey : sess.loja).toUpperCase();
      if (LOJAS_FORA.indexOf(uk) >= 0 || (info && info.inativa)) return Promise.resolve(livre);
      var hoje = opts.hoje || new Date();
      var chave = [sess.id, uk, _iso(new Date(hoje))].join('|');
      if (!opts.semCache && _cacheOk(chave)) return Promise.resolve(livre);
      return carregar(sess.loja, { hoje: hoje }).then(function (est) {
        if (!est) return livre;
        var trava = valendo(hoje);
        if (window.gnTravasRegistro && trava) window.gnTravasRegistro('venda_hist', sess.loja, ['venda_hist'],
          est.pend.length ? [{ tipo: 'venda_hist', hard: true, detalhe: est.pend.length + ' venda(s) de ' + ANO + ' sem lançar' }] : []);
        if (!est.pend.length) { _cacheGravar(chave); return livre; }
        return trava ? { bloqueado: true, est: est } : { bloqueado: false, aviso: true, est: est };
      }).catch(function (e) { _log('vendaHist:verificar', e); return livre; });
    } catch (e) { _log('vendaHist:verificar', e); return Promise.resolve(livre); }
  }

  var _overlay = null, _faixa = null;
  function fechar() { if (_overlay) { _overlay.remove(); _overlay = null; } }
  function fecharFaixa() { if (_faixa) { _faixa.remove(); _faixa = null; } }
  // Tela cheia: trava (com o formulário dentro) ou o formulário aberto pelo aviso.
  function mostrar(sess, r, modo) {
    if (window.gnCaixaLivreDeTravas && window.gnCaixaLivreDeTravas(sess)) { fechar(); return; }   // Caixa não trava gerente/sub (gn-travas-registro.js)
    fechar();
    var trava = modo !== 'aviso';
    var el = document.createElement('div');
    el.id = 'gn-vendahist-bloqueio';
    el.setAttribute('style', 'position:fixed;inset:0;z-index:2147483640;background:' + (trava ? '#1e3a8a' : 'rgba(15,23,42,.55)') + ';' +
      'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-y:auto;padding:18px 14px;box-sizing:border-box');
    var n = r.est.pend.length;
    el.innerHTML = '<div style="max-width:560px;margin:0 auto">' +
      (trava ? '<div style="color:#fff"><div style="font-size:38px;line-height:1">📅</div>' +
        '<div style="font-size:19px;font-weight:800;margin-top:6px">Vendas de ' + ANO + ' sem lançar</div>' +
        '<div style="font-size:13px;line-height:1.5;margin-top:6px;opacity:.95">O prazo era até <b>' + _dm(PRAZO) + '</b>. Faltam <b>' + n + '</b> lançamento' + (n > 1 ? 's' : '') +
        ' pro comparativo de 2027. Até lançar tudo, os apps ficam fechados pra gerente e sub — lance aqui mesmo, nesta tela.</div></div>' : '') +
      '<div style="background:#fff;color:#0f172a;border-radius:14px;padding:14px 14px 12px;margin-top:' + (trava ? '12' : '20') + 'px">' +
        '<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;font-size:15px;font-weight:800">📅 Vendas de ' + ANO + ' · comparativo 2027</div>' +
        (trava ? '' : '<button class="gnvh-x" style="background:none;border:none;font-size:22px;cursor:pointer;color:#64748b">×</button>') + '</div>' +
        (trava ? '' : '<div style="font-size:12px;color:#b45309;margin-top:4px">Prazo: até <b>' + _dm(PRAZO) + '</b>. Depois disso os apps travam pra gerente e sub até lançar.</div>') +
        '<div class="gnvh-form" style="margin-top:8px"></div>' +
      '</div>' +
      (trava ? (window.gnTravaSairHtml ? window.gnTravaSairHtml() : '') + '<div style="font-size:11px;color:#fff;opacity:.75;margin-top:10px;line-height:1.5">Supervisão e Master não são bloqueados.</div>' : '') +
    '</div>';
    var x = el.querySelector('.gnvh-x'); if (x) x.onclick = fechar;
    document.body.appendChild(el);
    _overlay = el;
    formulario(el.querySelector('.gnvh-form'), r.est, {
      usuario: sess.nome || sess.id,
      aoTerminar: function (est) {
        if (!est.pend.length) {
          fechar(); fecharFaixa();
          if (window.gnTravasRegistro) window.gnTravasRegistro('venda_hist', sess.loja, ['venda_hist'], []);
          try { alert('✅ Pronto! Todas as vendas de ' + ANO + ' foram lançadas. Obrigado.'); } catch (_) {}
        } else mostrar(sess, { est: est }, modo);
      },
    });
  }
  // Antes do prazo: faixa fina embaixo (fecha por sessão), com "Lançar agora".
  function faixa(sess, r) {
    fecharFaixa();
    try { if (sessionStorage.getItem('gn_vendahist_faixa_off') === _iso(new Date())) return; } catch (_) {}
    var n = r.est.pend.length;
    var el = document.createElement('div');
    el.id = 'gn-vendahist-faixa';
    el.setAttribute('style', 'position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483000;background:#1e3a8a;color:#fff;border-radius:12px;' +
      'padding:9px 10px 9px 12px;display:flex;align-items:center;gap:8px;font:600 12.5px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)');
    el.innerHTML = '<div style="flex:1">📅 Falta' + (n > 1 ? 'm' : '') + ' <b>' + n + '</b> venda' + (n > 1 ? 's' : '') + ' de ' + ANO + ' pro comparativo de 2027 · ' + (valendo() ? '<b>prazo vencido</b> (' + _dm(PRAZO) + ') — lance agora' : 'prazo <b>' + _dm(PRAZO) + '</b> (depois trava)') + '</div>' +
      '<button class="gnvh-ir" style="background:#fff;color:#1e3a8a;border:none;border-radius:9px;padding:7px 11px;font-weight:800;font-size:12.5px;cursor:pointer;font-family:inherit;white-space:nowrap">Lançar agora</button>' +
      '<button class="gnvh-fx" title="Esconder até amanhã" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer;opacity:.8">×</button>';
    el.querySelector('.gnvh-ir').onclick = function () { mostrar(sess, r, 'aviso'); };
    el.querySelector('.gnvh-fx').onclick = function () { try { sessionStorage.setItem('gn_vendahist_faixa_off', _iso(new Date())); } catch (_) {} fecharFaixa(); };
    document.body.appendChild(el);
    _faixa = el;
  }
  window.gnVendaHist.verificar = verificar;
  window.gnVendaHist.mostrar = mostrar;
  window.gnVendaHist.fechar = fechar;

  function _rodada(forcar) {
    var sess = _lerSessao();
    if (!sess) { fechar(); fecharFaixa(); return; }
    verificar(sess, forcar ? { semCache: true } : {}).then(function (r) {
      if (r.aviso) { if (!_overlay) faixa(sess, r); return; }
      fecharFaixa();
      if (!r.bloqueado) { fechar(); return; }
      if (_overlay) return;   // já aberta: não apaga o que a pessoa está digitando
      var porta = window.gnPortaDeOutraTrava ? window.gnPortaDeOutraTrava('venda_hist', sess, _app()) : Promise.resolve(false);
      porta.then(function (p) { if (p) faixa(sess, { est: r.est }); else mostrar(sess, r); });
    });
  }
  function _iniciar() {
    _rodada();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) _rodada(true); });
    setInterval(function () { _rodada(false); }, 10 * 60 * 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniciar);
  else _iniciar();
})();
