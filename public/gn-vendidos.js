// ─── VENDIDOS DO DIA: CARNES (PELOS PRATOS), COCA-COLA E CHOPP ──────────────
// Pedido do dono (19/11/2026): "completar o controle das carnes e controlar Coca-Cola e
// chopp em vendas — a quantidade vendida por dia. Uma aba obrigatória pro lançamento do
// gerente ou do sub, até 11h do dia seguinte; depois trava. Nas carnes e no camarão, os
// pratos e a gramatura, pra fazer a multiplicação ao colocar a quantidade." Decidido com ele:
//   · a aba fica no Check-list, junto de Carnes (e este script cobra em qualquer app que a
//     gerência estiver usando, como o do desperdício);
//   · pratos e gramaturas num cadastro do Painel de Gestão (master), com sugestão das fichas;
//   · Coca e chopp por item vendido (lata, KS, chopp 350 ml…); o chopp vira litros;
//   · passou das 11h do dia seguinte sem lançar, trava; a supervisão libera.
//   · 11 lojas; Maglia fora (regra do projeto — e ela nem usa a aba Carnes).
//
// Regra do prazo: a venda do dia D se lança até 11h de D+1. A cobrança começa na virada
// (02h de D+1 — até lá o dia D ainda está operando); entre 02h e 11h dá pra adiar; às 11h
// o dia vira "em atraso" e os apps da gerência ficam fechados até a supervisão liberar.
// Depois do prazo o lançamento não muda mais — só um lançamento atrasado, com liberação.
// Loja fechada em D+1 (Natal, Ano Novo — gnLojaFechada): o prazo é 11h do próximo dia ABERTO.
// A venda de 24/12 se lança até 11h de 26/12, e não até 11h do Natal, com a loja fechada.
//
// Falha aberto como as outras travas: sem rede ou erro, não bloqueia ninguém.
(function () {
  'use strict';

  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';

  var INICIO = '2026-11-23';          // primeiro dia de venda cobrado (dias antes nunca ficam em atraso)
  var JANELA_DIAS = 7;
  var PRAZO_H = 11;                   // até 11h do dia seguinte
  var VIRADA_H = 2;                   // antes das 02h o dia ainda está operando
  var CARGOS_COBRADOS = ['gerente', 'sub_gerente'];
  var CARGOS_LIBERAM = ['supervisor', 'mestre'];
  var LOJAS_FORA = ['MAGLIA'];
  var ADIA_MIN = 30;
  var LIMITE_MS = 25000;              // sem resposta nesse tempo = sem internet (só no formulário)

  var CARNES = [
    { key: 'carne_sol',  label: 'Carne de Sol', icon: '🥩' },
    { key: 'picanha',    label: 'Picanha',      icon: '🥩' },
    { key: 'carne_seca', label: 'Carne Seca',   icon: '🥩' },
    { key: 'camarao',    label: 'Camarão',      icon: '🦐' },
  ];
  var GRUPOS = [
    { key: 'prato', label: '🍽️ Pratos com carne ou camarão' },
    { key: 'coca',  label: '🥤 Coca-Cola' },
    { key: 'chopp', label: '🍺 Chopp' },
  ];
  // ── Cardápio completo (30/11/2026) ─────────────────────────────────────────
  // "Pode incluir todos os pratos a partir de segunda pra ser lançado pela gerência, inclusive
  //  bebidas. O módulo das carnes continua igual, sem acrescentar outros itens."
  // Dois grupos a mais, só no LANÇAMENTO: o resto do cardápio e as demais bebidas. Eles não
  // entram em calcTotais (carnes, Coca, chopp), nem no cadastro de carnes do Painel, nem no
  // estoque da Coca — servem ao CMV teórico (ficha/catálogo de cada item × quantidade).
  // Cada item novo tem `desde`: só aparece no lançamento de dias a partir dele.
  var GRUPOS_EXTRA = [
    { key: 'cardapio', label: '🍽️ Demais pratos do cardápio' },
    { key: 'bebida',   label: '🥤 Outras bebidas e drinks' },
  ];
  // Ordem no formulário: os pratos com carne primeiro (como sempre), o resto do cardápio, e
  // as bebidas juntas no fim.
  var ORDEM_FORM = ['prato', 'cardapio', 'coca', 'chopp', 'bebida'];
  function _grupoDef(k) { return GRUPOS.concat(GRUPOS_EXTRA).filter(function (g) { return g.key === k; })[0]; }
  // `ate` (cardápio novo, 17/12/2026): o item que saiu do cardápio segue nos dias de antes.
  // `loja` (23/12/2026): o cardápio novo vira loja por loja (por_loja, gn_cardapio_ativar). Na loja
  // que virou, o prato novo aparece e o que sai some a partir do `inicio` DELA; nas outras nada
  // muda. Prato novo nasce ativo=false e só abre pra todas quando a última loja vira.
  function itemNoDia(c, dataISO, loja) {
    var e = loja && c.por_loja ? c.por_loja[loja] : null;
    if (e && e.acao === 'sai' && dataISO >= e.inicio) return false;
    if (e && e.acao === 'novo') return dataISO >= e.inicio && (!e.fim || c.ativo !== false || !!c.ate) && (!c.ate || dataISO <= String(c.ate).slice(0, 10));
    if (c.ativo === false && !c.ate) return false;
    return (!c.desde || String(c.desde).slice(0, 10) <= dataISO) && (!c.ate || dataISO <= String(c.ate).slice(0, 10));
  }
  function itensDoDia(cad, dataISO, loja) { return (cad || []).filter(function (c) { return itemNoDia(c, dataISO, loja); }); }

  function _log(t, e) { try { window.gnLogError && window.gnLogError(t, e); } catch (_) {} }
  function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function _iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function _dataDe(iso) { return new Date(iso + 'T12:00:00'); }
  function _addDias(iso, n) { var d = _dataDe(iso); d.setDate(d.getDate() + n); return _iso(d); }
  function _br(iso) { var p = String(iso).split('-'); return p[2] + '/' + p[1]; }
  var DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function _brDia(iso) { return DIAS[_dataDe(iso).getDay()] + ' ' + _br(iso); }
  function _num(v, casas) { return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas || 0, maximumFractionDigits: casas || 0 }); }
  function _kg(v) { return _num(v, 1) + ' kg'; }

  // Prazo do dia D: 11h de D+1 (hora local) — ou do próximo dia em que a loja abre.
  function prazoDia(dataISO, lojaKey) { return lojaKey && window.gnProximoDiaAberto ? window.gnProximoDiaAberto(dataISO, lojaKey) : _addDias(dataISO, 1); }
  function prazoDe(dataISO, lojaKey) { var d = _dataDe(prazoDia(dataISO, lojaKey)); d.setHours(PRAZO_H, 0, 0, 0); return d; }
  function dentroDoPrazo(dataISO, agora, lojaKey) { return (agora || new Date()) < prazoDe(dataISO, lojaKey); }
  // "hoje" ou "sábado 26/12": o prazo só não é hoje quando a loja está fechada no meio.
  function _prazoTxt(dataISO, lojaKey, agora) { var p = prazoDia(dataISO, lojaKey); return p === _iso(agora || new Date()) ? 'hoje' : _brDia(p); }

  // Dias que a loja deve lançar e ainda não lançou: [{data, atrasado}].
  // lancados: linhas de gn_vendidos_diario (só `data` importa).
  function calcularPendencias(lojaKey, agora, lancados) {
    if (!lojaKey || LOJAS_FORA.indexOf(lojaKey) >= 0) return [];
    agora = agora || new Date();
    var feito = {};
    (lancados || []).forEach(function (r) { feito[String(r.data).slice(0, 10)] = true; });
    var hoje = _iso(agora), out = [];
    for (var k = JANELA_DIAS; k >= 1; k--) {
      var d = _addDias(hoje, -k);
      if (d < INICIO || feito[d]) continue;
      // Loja fechada no dia (Natal, Ano Novo — marcado pelo mestre): não houve venda a lançar.
      if (window.gnLojaFechada && window.gnLojaFechada(d, lojaKey)) continue;
      // O dia de ontem só passa a ser cobrado depois da virada (02h de hoje).
      if (k === 1 && agora.getHours() < VIRADA_H) continue;
      out.push({ data: d, atrasado: agora >= prazoDe(d, lojaKey) });
    }
    return out;
  }

  // ── Delivery (iFood + 99), 23/11/2026 ─────────────────────────────────────
  // "Faltou a opção de colocar os itens pra viagem: no Check-list, onde vai o total de cada
  //  prato, um campo iFood e 99 — vale a mesma gramatura, então só a multiplicação a mais.
  //  Sem criar itens só pra viagem. Unir iFood e 99 num campo só (sai junto). Colocar a Coca."
  // O relatório de vendas do sistema traz salão e delivery SEPARADOS, então não há dobra.
  // Cada item guarda `q` = TOTAL (salão + delivery) — é o que todo o resto já lê (carnes pela
  // gramatura, Coca × estoque, Painel, ranking) — e `qd` = a parte do delivery. Lançamento
  // antigo, sem `qd`, é todo salão. Chopp não tem delivery.
  var GRUPOS_DELIVERY = ['prato', 'coca', 'cardapio', 'bebida'];

  // A conta: quantidades × cadastro (foto gravada no lançamento).
  function calcTotais(itens) {
    var t = { carne_sol: 0, picanha: 0, carne_seca: 0, camarao: 0, coca_un: 0, chopp_l_claro: 0, chopp_l_vinho: 0 };
    var dlv = { carne_sol: 0, picanha: 0, carne_seca: 0, camarao: 0, coca_un: 0 };
    Object.keys(itens || {}).forEach(function (id) {
      var it = itens[id] || {}, q = Number(it.q) || 0, qd = Math.min(q, Number(it.qd) || 0);
      if (!q) return;
      if (it.grupo === 'prato') {
        CARNES.forEach(function (c) { var g = (Number((it.gramas || {})[c.key]) || 0) / 1000; t[c.key] += q * g; dlv[c.key] += qd * g; });
      } else if (it.grupo === 'coca') {
        t.coca_un += q; dlv.coca_un += qd;
      } else if (it.grupo === 'chopp') {
        var l = q * (Number(it.ml) || 0) / 1000;
        if (it.chopp_tipo === 'VINHO') t.chopp_l_vinho += l; else t.chopp_l_claro += l;
      }
    });
    Object.keys(t).forEach(function (k) { t[k] = Math.round(t[k] * 1000) / 1000; });
    Object.keys(dlv).forEach(function (k) { dlv[k] = Math.round(dlv[k] * 1000) / 1000; });
    t.delivery = dlv;              // a parte do delivery, já DENTRO dos totais acima
    return t;
  }
  // Foto do cadastro com as quantidades digitadas.
  // qtds = salão; qtdsD = delivery (só pratos e Coca). Grava q = salão + delivery e qd.
  function montarItens(cadastro, qtds, qtdsD) {
    var out = {};
    (cadastro || []).forEach(function (c) {
      var qs = Number((qtds || {})[c.id]) || 0;
      var qd = GRUPOS_DELIVERY.indexOf(c.grupo) >= 0 ? (Number((qtdsD || {})[c.id]) || 0) : 0;
      out[c.id] = { q: qs + qd, nome: c.nome, grupo: c.grupo, gramas: c.gramas || {}, ml: c.ml == null ? null : Number(c.ml), chopp_tipo: c.chopp_tipo || null };
      if (qd) out[c.id].qd = qd;
    });
    return out;
  }

  // As fichas moram em outros módulos (gn-fichas.js, gn-estoque.js, gn-carnes-diario.js), que
  // só a Home carrega. O formulário abre em vários apps: traz os três sob demanda, uma vez.
  var _scriptsP = {};
  function _script(src, pronto) {
    if (pronto()) return Promise.resolve(true);
    if (_scriptsP[src]) return _scriptsP[src];
    return _scriptsP[src] = new Promise(function (ok) {
      if (typeof document === 'undefined') return ok(false);
      var s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = function () { ok(pronto()); }; s.onerror = function () { delete _scriptsP[src]; ok(false); };
      document.head.appendChild(s);
    });
  }
  function _baseFichas() {
    return _script('gn-fichas.js', function () { return !!window.gnFichas; })
      .then(function () { return _script('gn-estoque.js', function () { return !!(window.gnEstoque && window.gnEstoque.consumoVenda); }); })
      .then(function () { return _script('gn-carnes-diario.js', function () { return !!(window.gnCarnesDiario && window.gnCarnesDiario.baseFichas); }); })
      .then(function (ok) { return ok ? window.gnCarnesDiario.baseFichas() : null; })
      .catch(function () { return null; });
  }

  function _fetch(url, opt) {
    opt = opt || {};
    var h = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };
    Object.keys(opt.headers || {}).forEach(function (k) { h[k] = opt.headers[k]; });
    if (!opt.ms || typeof AbortController === 'undefined') return fetch(url, { method: opt.method || 'GET', headers: h, body: opt.body });
    // Internet oscilando deixa o pedido pendurado sem erro: corta e devolve a tela pra tentar de novo.
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, opt.ms), fim = function () { clearTimeout(t); };
    return fetch(url, { method: opt.method || 'GET', headers: h, body: opt.body, signal: ac.signal })
      .then(function (r) { fim(); return r; }, function (e) { fim(); throw e; });
  }
  function _json(r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }

  function buscarCadastro(todos, ms) {
    return _fetch(SB_URL + '/rest/v1/gn_vendidos_itens?select=*' + (todos ? '' : '&or=(ativo.eq.true,ate.not.is.null,por_loja.neq.%7B%7D)') + '&order=grupo.asc,ordem.asc,nome.asc', { ms: ms }).then(_json);
  }
  function buscarLancamentos(lojaKey, desde, ate, ms) {
    return _fetch(SB_URL + '/rest/v1/gn_vendidos_diario?select=*&data=gte.' + desde + '&data=lte.' + ate +
      (lojaKey ? '&loja=eq.' + encodeURIComponent(lojaKey) : '') + '&order=data.desc', { ms: ms }).then(_json);
  }
  // ── Quantidade fora do normal (25/12/2026) ─────────────────────────────────────────────
  // Bangu 16/12: 685 Baiões com Legumes num dia (o maior outro dia: 1), e o estoque baixou os
  // ingredientes todos. Pergunta antes de assinar; nunca impede. Compara com os 28 dias anteriores da
  // PRÓPRIA loja (rpc gn_vendidos_normal): 4× o maior dia, a partir de 20; item que não vendeu nenhum,
  // a partir de 50 (cardápio novo). Menos de 14 dias lançados: não compara. Falhou: segue como antes.
  var NORMAL = { X: 4, MIN: 20, MIN_NOVO: 50, DIAS: 14 };
  function buscarNormal(lojaKey, dataISO) {
    return _fetch(SB_URL + '/rest/v1/rpc/gn_vendidos_normal', { method: 'POST', ms: LIMITE_MS, body: JSON.stringify({ p_loja: lojaKey, p_dia: dataISO }) }).then(_json)
      .then(function (r) { return r && r.itens && r.dias >= NORMAL.DIAS ? r : null; }).catch(function () { return null; });
  }
  function foraDoNormal(itens, normal) {
    if (!normal || !normal.itens || !(normal.dias >= NORMAL.DIAS)) return [];
    return Object.keys(itens || {}).map(function (id) {
      var it = itens[id] || {}, q = Number(it.q) || 0, m = normal.itens[id] || [0, 0], a = Number(m[0]) || 0, b = Number(m[1]) || 0;
      // Um erro antigo não vira o normal: maior dia muito longe do segundo não serve de régua.
      var ref = a >= NORMAL.MIN && a >= NORMAL.X * Math.max(b, 1) ? b : a;
      if (/^EMBALAGEM/i.test(it.nome || '') || q < (ref > 0 ? NORMAL.MIN : NORMAL.MIN_NOVO) || q < NORMAL.X * ref) return null;
      return { id: id, nome: it.nome, q: q, qd: Number(it.qd) || 0, ref: ref };
    }).filter(Boolean).sort(function (x, y) { return y.q / Math.max(y.ref, 1) - x.q / Math.max(x.ref, 1); });
  }

  function salvar(lojaKey, dataISO, itens, u, extra) {
    extra = extra || {};
    var corpo = { loja: lojaKey, data: dataISO, itens: itens, totais: calcTotais(itens),
                  lancado_por: u.nome, lancado_cargo: u.cargo || null, aparelho: extra.aparelho || null,
                  atrasado: !!extra.atrasado, liberado_por: extra.liberado_por || null,
                  atualizado_em: new Date().toISOString() };
    return _fetch(SB_URL + '/rest/v1/gn_vendidos_diario?on_conflict=loja,data', { method: 'POST', ms: LIMITE_MS,
      headers: { Prefer: 'return=minimal,resolution=merge-duplicates' }, body: JSON.stringify(corpo) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return corpo; });
  }

  // Liberação da supervisão (26/11/2026). Ficava só no aparelho de quem digitou a senha
  // (localStorage, presa ao usuário logado): liberava num celular e o resto da loja
  // continuava travado — foi o caso da São Gonçalo. Agora fica no banco, por loja e dia, e
  // vale em qualquer aparelho da loja. Vale no dia em que foi dada.
  //   LANCAMENTO (data_venda): qualquer gerente/sub da loja lança aquele dia atrasado.
  //   ACESSO: libera o acesso da loja hoje sem lançar (o dia continua pendente).
  function buscarLiberacoes(lojaKey, hoje) {
    return _fetch(SB_URL + '/rest/v1/gn_vendidos_liberacao?select=tipo,data_venda,liberado_por,liberado_em&loja=eq.' +
      encodeURIComponent(lojaKey) + '&dia=eq.' + hoje + '&order=liberado_em.desc').then(_json);
  }
  function registrarLiberacao(lojaKey, tipo, dataVenda, por) {
    return _fetch(SB_URL + '/rest/v1/gn_vendidos_liberacao', { method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ loja: lojaKey, tipo: tipo, data_venda: dataVenda || null, dia: _iso(new Date()), liberado_por: por }) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return true; });
  }
  // Marca nas pendências quem liberou o lançamento de cada dia; diz se o acesso foi liberado.
  function aplicarLiberacoes(pend, libs) {
    var acesso = null, porDia = {};
    (libs || []).forEach(function (l) {
      if (l.tipo === 'ACESSO') { if (!acesso) acesso = l.liberado_por; }
      else if (l.tipo === 'LANCAMENTO' && l.data_venda && !porDia[String(l.data_venda).slice(0, 10)]) porDia[String(l.data_venda).slice(0, 10)] = l.liberado_por;
    });
    (pend || []).forEach(function (p) { if (p.atrasado && porDia[p.data]) p.liberado_por = porDia[p.data]; });
    return { acesso: acesso, porDia: porDia };
  }

  // ── Sessão (mesma normalização do gn-escala-acesso / gn-desperdicio-acesso) ─
  var SESS_KEY = (document.currentScript && document.currentScript.getAttribute('data-sessao')) || 'gn_session_v1', TTL = 43200000;
  function _lerSessao() {
    try {
      var s = JSON.parse(localStorage.getItem(SESS_KEY) || 'null');
      if (!s || !s.ts || Date.now() - s.ts > TTL) return null;
      if (!s.id && s.user && s.user.id) s = { id: s.user.id, nome: s.user.nome, loja: s.user.loja, cargo: s.user.cargo, permissoes: s.user.permissoes || {}, ts: s.ts };
      return s.id ? s : null;
    } catch (_) { return null; }
  }
  function _cobrado(sess) {
    return !!sess && !!sess.loja && sess.loja !== 'GERAL' && LOJAS_FORA.indexOf(sess.loja) < 0 &&
           CARGOS_COBRADOS.indexOf(String(sess.cargo || '').toLowerCase()) >= 0;
  }

  var ADIA_KEY = 'gn_vend_adiado';
  function _adiado() { try { return Number(localStorage.getItem(ADIA_KEY) || 0) > Date.now(); } catch (_) { return false; } }

  // ── Rascunho no aparelho (24/12/2026) ─────────────────────────────────────
  // "Segurança de dados, pra que não se perca com a falta de internet ou internet oscilando."
  // São uns 80 itens por dia e, até assinar, tudo ficava só na tela: internet caída, app fechado
  // ou recarregado e a gerência digitava de novo. Agora cada tecla grava neste aparelho, por loja
  // e dia; abrir o dia de novo traz de volta; assinar (ou descartar) apaga.
  //   · `base` = o lançamento que estava no banco quando se digitou. Se outra pessoa lançou nesse
  //     meio-tempo, vale o dela na tela e o rascunho só entra se a pessoa pedir.
  //   · Nunca guarda senha. A trava das 11h não muda: rascunho não é lançamento.
  //   · A limpeza por versão do Lojas (gn-lojas.html) pula `gn_vend_rasc_`.
  var RASC_PREF = 'gn_vend_rasc_';
  function _rascChave(loja, data) { return RASC_PREF + loja + '_' + data; }
  function _rascLer(loja, data) {
    try {
      var r = JSON.parse(localStorage.getItem(_rascChave(loja, data)) || 'null');
      return r && r.q && r.qd && typeof r.q === 'object' && typeof r.qd === 'object' ? r : null;
    } catch (_) { return null; }
  }
  function _rascGravar(loja, data, r) {
    var k = _rascChave(loja, data), v = JSON.stringify(r);
    try {
      if (window.gnGuardarSimples) return !!window.gnGuardarSimples(k, v);
      localStorage.setItem(k, v); return true;
    } catch (_) { return false; }
  }
  function _rascApagar(loja, data) { try { localStorage.removeItem(_rascChave(loja, data)); } catch (_) {} }
  // Dia que já saiu da janela da aba não abre mais: o rascunho dele também sai.
  function _rascLimpar() {
    try {
      var limite = _addDias(_iso(new Date()), -JANELA_DIAS);
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf(RASC_PREF) === 0 && k.slice(-10) < limite) localStorage.removeItem(k); });
    } catch (_) {}
  }
  function _hora(ts) {
    var d = new Date(ts); if (isNaN(d)) return '';
    var h = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return (_iso(d) === _iso(new Date()) ? 'às ' : 'em ' + _br(_iso(d)) + ' às ') + h;
  }
  function _rascTag(loja, data) {
    var r = _rascLer(loja, data);
    return r ? '<div class="gn-vend-rasc" style="font-size:11px;margin-top:3px;font-weight:700">📝 rascunho guardado neste aparelho ' + _esc(_hora(r.ts)) + '</div>' : '';
  }
  // {q, qd} (salão e delivery) de um lançamento do banco.
  function _qtdsDe(lanc) {
    var o = { q: {}, qd: {} };
    Object.keys((lanc && lanc.itens) || {}).forEach(function (id) {
      var it = lanc.itens[id] || {}, qd = Number(it.qd) || 0;
      o.q[id] = (Number(it.q) || 0) - qd; if (qd) o.qd[id] = qd;
    });
    return o;
  }
  function _baseDe(lanc) { return lanc ? String(lanc.atualizado_em || 'lancado') : null; }
  // Quantos itens têm quantidade diferente (em branco = zero).
  function _difs(a, b) {
    var ids = {}, val = function (o, id) { var t = String((o || {})[id] == null ? '' : o[id]).replace(/\s/g, ''); return t.replace(/^0+(?=\d)/, '') || '0'; };
    [a.q, a.qd, b.q, b.qd].forEach(function (o) { Object.keys(o || {}).forEach(function (id) { ids[id] = 1; }); });
    return Object.keys(ids).filter(function (id) { return val(a.q, id) !== val(b.q, id) || val(a.qd, id) !== val(b.qd, id); }).length;
  }

  // Gerente/sub da própria loja, ou supervisor/mestre.
  function _verificar(nome, senha, lojaKey, cargosOk) {
    return _fetch(SB_URL + '/rest/v1/rpc/verificar_login', { method: 'POST', ms: LIMITE_MS,
      body: JSON.stringify({ p_nome: nome, p_senha: senha, p_app: 'vendidos-dia' }) })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        rows = rows || [];
        if (!rows.length) return { erro: 'Nome ou senha incorretos.' };
        var u = rows.find(function (x) {
          var c = String(x.cargo || '').toLowerCase();
          return (cargosOk.indexOf(c) >= 0 && x.loja === lojaKey) || (CARGOS_LIBERAM.indexOf(c) >= 0);
        });
        if (!u) return { erro: 'Quem lança é gerente ou sub-gerente da loja (ou supervisão). ' + _esc(rows[0].nome) + ' está como ' + _esc(rows[0].cargo || 'sem cargo') + '.' };
        return { u: u };
      });
  }

  // ── Tela ───────────────────────────────────────────────────────────────────
  var _overlay = null, _estado = null;
  var CSS_BTN = 'width:100%;border:none;border-radius:11px;padding:12px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit';
  var CSS_IN = 'width:100%;box-sizing:border-box;background:#0f1115;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:10px;color:#e8eaed;font-size:13px;font-family:inherit';
  var CSS_BTN2 = CSS_BTN + ';background:rgba(255,255,255,.07);color:#e8eaed';

  function fechar() { if (_overlay) { _overlay.remove(); _overlay = null; document.body.style.overflow = ''; } }
  function _montar(html) {
    if (_estado) _estado.tela = null;
    if (!_overlay) {
      _overlay = document.createElement('div');
      _overlay.id = 'gn-vend-overlay';
      _overlay.setAttribute('role', 'dialog');
      // Um degrau abaixo do desperdício: se os dois aparecem juntos, o do desperdício (prazo
      // das 02h) fica por cima.
      _overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483400;background:#0f1115;display:flex;align-items:flex-start;justify-content:center;padding:18px;overflow:auto;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
      document.body.appendChild(_overlay);
      document.body.style.overflow = 'hidden';
    }
    _overlay.innerHTML = '<div style="max-width:460px;width:100%;margin:auto;background:#171a21;border:1px solid rgba(255,255,255,.09);border-radius:20px;padding:22px 18px;color:#e8eaed">' + html + '</div>';
    _overlay.scrollTop = 0;
  }

  // Tela 1 (guardião): o que está pendente.
  function _telaLista() {
    var st = _estado, atrasado = st.pend.some(function (p) { return p.atrasado; });
    var semLib = st.pend.some(function (p) { return p.atrasado && !p.liberado_por; });
    var linhas = st.pend.map(function (p, i) {
      return '<div style="border:1px solid ' + (p.atrasado ? 'rgba(248,113,113,.45)' : 'rgba(255,255,255,.12)') + ';border-radius:12px;padding:11px;margin-bottom:9px">' +
        '<div style="font-size:13px;font-weight:800">🧾 Vendidos de ' + _esc(_brDia(p.data)) + '</div>' +
        '<div style="font-size:11.5px;margin-top:2px;color:' + (p.atrasado ? '#f87171' : 'rgba(232,234,237,.6)') + '">' +
          (p.atrasado ? 'em atraso — o prazo era ' + _br(prazoDia(p.data, st.loja)) + ' às ' + PRAZO_H + 'h' : 'prazo: ' + _prazoTxt(p.data, st.loja) + ' até ' + PRAZO_H + 'h') + '</div>' +
        (p.atrasado && p.liberado_por ? '<div class="gn-vend-liberado" style="font-size:11.5px;margin-top:3px;color:#facc15">🔓 liberado por <b>' + _esc(p.liberado_por) + '</b> — pode lançar</div>' : '') +
        _rascTag(st.loja, p.data) +
        (p.atrasado && !p.liberado_por ? '' : '<button class="gn-vend-lancar" data-i="' + i + '" style="' + CSS_BTN + ';background:#facc15;color:#1a1d23;padding:10px;margin-top:9px">Lançar agora</button>') +
      '</div>';
    }).join('');
    _montar(
      '<div style="font-size:38px;line-height:1;margin-bottom:10px">🧾</div>' +
      '<div style="font-size:18px;font-weight:800;margin-bottom:4px">' + (atrasado ? 'Vendidos não lançados' : 'Lance os vendidos de ' + (st.pend.every(function (p) { return p.data === _addDias(_iso(new Date()), -1); }) ? 'ontem' : _brDia(st.pend[0].data))) + '</div>' +
      '<div style="font-size:12px;color:rgba(232,234,237,.55);margin-bottom:12px">' + _esc(st.sess.nome || '') + ' · ' + _esc(st.sess.loja || '') + '</div>' +
      '<div style="font-size:12.5px;line-height:1.55;color:rgba(232,234,237,.82);margin-bottom:14px">' +
        (atrasado
          ? (semLib ? 'Passou das ' + PRAZO_H + 'h sem o lançamento dos vendidos (pratos com carne, Coca-Cola e chopp). O acesso aos apps fica fechado até a <b>supervisão</b> liberar.'
                    : 'A supervisão liberou o lançamento atrasado. Lance agora — vale em qualquer aparelho da loja, por qualquer gerente ou sub.')
          : 'Todo dia a gerência lança quanto vendeu no dia anterior de cada prato com carne ou camarão, de Coca-Cola e de chopp. Prazo: <b>até ' + PRAZO_H + 'h</b> — depois trava.') +
      '</div>' + linhas + (window.gnTravaVideoHtml ? window.gnTravaVideoHtml('vendidos', 'margin:0 0 8px') : '') +
      (semLib
        ? '<button id="gn-vend-sup" style="' + CSS_BTN2 + ';border:1px solid rgba(255,255,255,.12);margin-top:4px">🔑 Supervisão</button>'
        : atrasado ? '' : '<button id="gn-vend-depois" style="' + CSS_BTN + ';background:none;color:rgba(232,234,237,.55);margin-top:2px">Lembrar daqui a ' + ADIA_MIN + ' min</button>'));
    _overlay.querySelectorAll('.gn-vend-lancar').forEach(function (b) {
      b.onclick = function () { var p = st.pend[+b.dataset.i]; _abrirForm(p.data, p.atrasado ? { atrasado: true, liberado_por: p.liberado_por } : {}); };
    });
    st.tela = 'lista';
    var dep = _overlay.querySelector('#gn-vend-depois');
    if (dep) dep.onclick = function () { try { localStorage.setItem(ADIA_KEY, String(Date.now() + ADIA_MIN * 60000)); } catch (_) {} fechar(); };
    var sup = _overlay.querySelector('#gn-vend-sup');
    if (sup) sup.onclick = function () { _telaSupervisao(st.pend.filter(function (p) { return p.atrasado; })); };
  }

  // Supervisão: libera o lançamento atrasado (fica marcado) ou só o acesso de hoje.
  function _telaSupervisao(atrasados, voltar) {
    _montar(
      '<div style="font-size:17px;font-weight:800;margin-bottom:4px">🔑 Supervisão</div>' +
      '<div style="font-size:12px;color:rgba(232,234,237,.55);margin-bottom:12px">' + atrasados.map(function (p) { return _esc(_brDia(p.data)); }).join(' · ') + '</div>' +
      '<input id="gv-nome" autocomplete="off" placeholder="Nome (supervisor ou mestre)" style="' + CSS_IN + ';margin-bottom:8px">' +
      '<input id="gv-senha" type="password" autocomplete="off" placeholder="Senha" style="' + CSS_IN + '">' +
      '<div id="gv-err" style="font-size:11.5px;color:#f87171;min-height:14px;margin:8px 0 6px"></div>' +
      '<button id="gv-lancar" style="' + CSS_BTN + ';background:#facc15;color:#1a1d23;margin-bottom:8px">Liberar o lançamento atrasado</button>' +
      (voltar ? '' : '<button id="gv-acesso" style="' + CSS_BTN2 + ';margin-bottom:8px">Só liberar o acesso hoje</button>') +
      '<div style="font-size:10.5px;color:rgba(232,234,237,.4);margin-bottom:10px">O lançamento atrasado fica marcado no Painel com o nome de quem liberou. "Só o acesso" deixa o dia pendente.</div>' +
      '<button id="gv-voltar" style="' + CSS_BTN2 + '">Voltar</button>');
    _overlay.querySelector('#gv-voltar').onclick = voltar || _telaLista;
    var err = _overlay.querySelector('#gv-err');
    var checar = function () {
      var nome = _overlay.querySelector('#gv-nome').value.trim(), senha = _overlay.querySelector('#gv-senha').value;
      if (!nome || !senha) { err.textContent = 'Preencha nome e senha.'; return Promise.resolve(null); }
      return _verificar(nome, senha, '__nenhuma__', []).then(function (v) {
        if (v.erro) { err.textContent = 'Só supervisor ou mestre pode liberar.'; return null; }
        return v.u;
      }).catch(function () { err.textContent = 'Erro de conexão.'; return null; });
    };
    // As duas liberações vão pro banco: valem pra loja toda, em qualquer aparelho.
    _overlay.querySelector('#gv-lancar').onclick = function () {
      checar().then(function (u) {
        if (!u) return;
        return Promise.all(atrasados.map(function (p) { return registrarLiberacao(_estado.loja, 'LANCAMENTO', p.data, u.nome); }))
          .catch(function (e) { _log('vendidos:liberar', e); })
          .then(function () {
            atrasados.forEach(function (p) { p.liberado_por = u.nome; });
            (_estado.pend || []).forEach(function (p) { if (p.atrasado) p.liberado_por = p.liberado_por || u.nome; });
            if (typeof _estado.aoSalvar === 'function' && _estado.origem === 'manual') { try { _estado.aoSalvar(); } catch (_) {} }
            _abrirForm(atrasados[0].data, { atrasado: true, liberado_por: u.nome });
          });
      });
    };
    var ac = _overlay.querySelector('#gv-acesso');
    if (ac) ac.onclick = function () {
      checar().then(function (u) {
        if (!u) return;
        return registrarLiberacao(_estado.loja, 'ACESSO', null, u.nome).then(fechar)
          .catch(function (e) { _log('vendidos:liberar', e); err.textContent = 'Erro de conexão — a liberação não foi gravada. Tente de novo.'; });
      });
    };
  }

  // Formulário: carrega cadastro e o que já foi lançado no dia.
  function _abrirForm(dataISO, libera) {
    _montar('<div style="padding:30px;text-align:center;color:rgba(232,234,237,.6);font-size:13px">Carregando…</div>');
    var est = _estado; est.normal = null;   // chega em segundo plano; a tela não espera
    buscarNormal(est.loja, dataISO).then(function (n) { est.normal = n ? { dia: dataISO, v: n } : null; });
    return Promise.all([buscarCadastro(false, LIMITE_MS), buscarLancamentos(_estado.loja, dataISO, dataISO, LIMITE_MS)]).then(function (r) {
      var cad = r[0] || [], lanc = (r[1] || [])[0] || null, ini = _qtdsDe(lanc), mostra = ini;
      _rascLimpar();
      var rasc = { ini: ini, base: _baseDe(lanc) }, guardado = _rascLer(_estado.loja, dataISO);
      if (guardado && !_difs(guardado, ini)) { _rascApagar(_estado.loja, dataISO); guardado = null; }
      if (guardado && (!lanc || guardado.base === rasc.base)) { rasc.recuperado = guardado; mostra = guardado; }
      else if (guardado) rasc.outro = guardado;
      _telaForm(dataISO, cad, mostra.q, libera || {}, lanc, mostra.qd, rasc);
    }).catch(function (e) {
      _log('vendidos:form', e);
      _montar('<div style="font-size:14px;font-weight:800;margin-bottom:8px">Sem conexão</div><div style="font-size:12.5px;color:rgba(232,234,237,.7);margin-bottom:12px">Não deu pra carregar o cadastro dos itens. Tente de novo.' + (_rascLer(_estado.loja, dataISO) ? ' O que já foi digitado continua guardado neste aparelho.' : '') + '</div><button id="gv-voltar" style="' + CSS_BTN2 + '">Voltar</button>');
      _overlay.querySelector('#gv-voltar').onclick = function () { _voltarOrigem(); };
    });
  }
  function _voltarOrigem() { if (_estado && _estado.origem === 'guardiao' && _estado.pend.length) _telaLista(); else fechar(); }

  // rasc: { ini, base, recuperado, outro } — ver "Rascunho no aparelho".
  function _telaForm(dataISO, cad, qtds, libera, lanc, qtdsD, rasc) {
    qtdsD = qtdsD || {};
    var cadTodo = cad;
    // O que já foi lançado no dia fica na tela mesmo que o cardápio da loja tenha virado depois:
    // sumir com a linha apagaria a venda ao salvar de novo.
    var doDia = {}; itensDoDia(cad, dataISO, _estado.loja).forEach(function (c) { doDia[c.id] = 1; });
    cad = (cad || []).filter(function (c) { return doDia[c.id] || qtds[c.id] > 0 || qtdsD[c.id] > 0; });
    var porGrupo = {};
    cad.forEach(function (c) { (porGrupo[c.grupo] = porGrupo[c.grupo] || []).push(c); });
    var desc = function (c) {
      if (c.grupo === 'prato') {
        var g = CARNES.filter(function (k) { return Number((c.gramas || {})[k.key]) > 0; })
          .map(function (k) { return _num(c.gramas[k.key]) + ' g ' + k.label.toLowerCase(); });
        return g.join(' + ') || 'sem gramatura cadastrada';
      }
      if (c.grupo === 'chopp') return (c.ml ? _num(c.ml) + ' ml' : '') + (c.chopp_tipo ? ' · barril ' + c.chopp_tipo.toLowerCase() : '');
      if (c.grupo === 'cardapio' || c.grupo === 'bebida') return String(c.categoria || (c.grupo === 'bebida' ? 'bebida' : 'prato')).toLowerCase();
      return 'unidade';
    };
    var cabDlv = '<div style="display:flex;justify-content:flex-end;gap:6px;font-size:9.5px;font-weight:800;color:rgba(232,234,237,.5);margin-bottom:2px"><span style="width:64px;text-align:center">SALÃO</span><span style="width:64px;text-align:center;white-space:nowrap">🛵 iFOOD+99</span></div>';
    var linha = function (c) {
      var v = qtds[c.id], vd = qtdsD[c.id], comDlv = GRUPOS_DELIVERY.indexOf(c.grupo) >= 0;
      return '<div class="gv-linha" data-grupo="' + _esc(c.grupo) + '" data-nome="' + _esc(String(c.nome || '').toUpperCase()) + '" style="display:flex;align-items:center;gap:6px;padding:7px 0;border-top:1px solid rgba(255,255,255,.06)">' +
        '<div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:700">' + _esc(c.nome) + '</div>' +
        '<div style="font-size:10.5px;color:rgba(232,234,237,.5)">' + _esc(desc(c)) + '</div></div>' +
        '<input class="gv-q" data-id="' + _esc(c.id) + '" inputmode="numeric" placeholder="0" aria-label="Salão" value="' + (v ? _esc(v) : '') + '" style="' + CSS_IN + ';width:64px;text-align:center;font-weight:800;padding:9px 4px">' +
        (comDlv ? '<input class="gv-qd" data-id="' + _esc(c.id) + '" inputmode="numeric" placeholder="0" aria-label="Delivery (iFood + 99)" value="' + (vd ? _esc(vd) : '') + '" style="' + CSS_IN + ';width:64px;text-align:center;font-weight:800;padding:9px 4px;border-color:rgba(250,204,21,.35)">'
                : '<span style="width:64px;flex:0 0 64px;text-align:center;font-size:9.5px;color:rgba(232,234,237,.35)">—</span>') +
      '</div>';
    };
    // Cardápio completo (a partir de 30/11): UMA lista em ordem alfabética, carnes, pratos e
    // bebidas misturados — "o relatório sai assim, facilita pra digitar" (30/11/2026). Dia de
    // antes continua no formato antigo, por grupo.
    var completo = cad.some(function (c) { return c.grupo === 'cardapio' || c.grupo === 'bebida'; });
    var secoes = completo
      ? '<div class="gv-sec" data-grupo="todos"><div class="gv-sec-tit" style="font-size:11px;font-weight:800;color:rgba(232,234,237,.6);letter-spacing:.4px;margin:14px 0 6px">🔤 Todos os itens, de A a Z (como no relatório)</div>' + cabDlv +
          cad.slice().sort(function (a, z) { return String(a.nome || '').localeCompare(String(z.nome || ''), 'pt-BR', { sensitivity: 'base', numeric: true }); }).map(linha).join('') + '</div>'
      : ORDEM_FORM.map(_grupoDef).map(function (g) {
          var arr = porGrupo[g.key] || [];
          if (!arr.length) return '';
          return '<div class="gv-sec" data-grupo="' + g.key + '"><div class="gv-sec-tit" style="font-size:11px;font-weight:800;color:rgba(232,234,237,.6);letter-spacing:.4px;margin:14px 0 6px">' + g.label + '</div>' +
            (GRUPOS_DELIVERY.indexOf(g.key) >= 0 ? cabDlv : '') + arr.map(linha).join('') + '</div>';
        }).join('');
    var aviso = libera.atrasado
      ? '<div style="background:rgba(248,113,113,.12);border:1px solid rgba(248,113,113,.35);border-radius:10px;padding:9px 11px;font-size:11.5px;margin-bottom:10px">Lançamento atrasado, liberado por <b>' + _esc(libera.liberado_por) + '</b>. Fica marcado no Painel.</div>'
      : (lanc ? '<div style="background:rgba(250,204,21,.10);border:1px solid rgba(250,204,21,.3);border-radius:10px;padding:9px 11px;font-size:11.5px;margin-bottom:10px">Já lançado por <b>' + _esc(lanc.lancado_por) + '</b>. Dá pra corrigir até ' + _br(_addDias(dataISO, 1)) + ' às ' + PRAZO_H + 'h.</div>' : '');
    var cxRasc = function (html, botoes) {
      return '<div id="gv-rasc-aviso" style="background:rgba(96,165,250,.12);border:1px solid rgba(96,165,250,.4);border-radius:10px;padding:9px 11px;font-size:11.5px;line-height:1.5;margin-bottom:10px">' + html +
        '<div style="display:flex;gap:8px;margin-top:7px">' + botoes + '</div></div>';
    };
    var btRasc = function (id, txt) { return '<button id="' + id + '" style="border:1px solid rgba(255,255,255,.2);background:none;color:#e8eaed;border-radius:8px;padding:7px 10px;font-size:11.5px;font-weight:700;cursor:pointer;font-family:inherit">' + txt + '</button>'; };
    if (rasc.recuperado) aviso += cxRasc('📝 Recuperado o que ' + (rasc.recuperado.por ? '<b>' + _esc(rasc.recuperado.por) + '</b>' : 'foi') + (rasc.recuperado.por ? ' digitou ' : ' digitado ') + _esc(_hora(rasc.recuperado.ts)) + ' neste aparelho. <b>Ainda não foi lançado</b>: confira e assine.', btRasc('gv-rasc-descartar', 'Descartar rascunho'));
    else if (rasc.outro) { var nd = _difs(rasc.outro, rasc.ini);
      aviso += cxRasc('📝 Neste aparelho ficou um rascunho de ' + _esc(_hora(rasc.outro.ts).replace(/^às |^em /, '')) + ', com ' + nd + (nd === 1 ? ' item diferente' : ' itens diferentes') + ' do que foi lançado. A tela mostra o que está lançado.', btRasc('gv-rasc-usar', 'Usar o rascunho') + btRasc('gv-rasc-descartar', 'Descartar rascunho')); }
    _montar(
      '<div style="font-size:17px;font-weight:800;margin-bottom:2px">🧾 Vendidos — ' + _esc(_brDia(dataISO)) + '</div>' +
      '<div style="font-size:12px;color:rgba(232,234,237,.55);margin-bottom:10px">' + _esc(_estado.loja) + ' · quantidade vendida no dia (do relatório do caixa): no salão e no delivery (iFood + 99, juntos). Em branco conta como zero.</div>' +
      aviso +
      (cad.some(function (c) { return c.grupo === 'cardapio' || c.grupo === 'bebida'; })
        ? '<input id="gv-busca" type="search" autocomplete="off" placeholder="🔎 Procurar item (ex.: pastel, arroz, guaraná)" style="' + CSS_IN + ';margin-bottom:4px">' : '') +
      (cad.length ? secoes : '<div style="font-size:12.5px;color:#fbbf24;margin:10px 0">Nenhum item cadastrado ainda — o cadastro fica no Painel de Gestão › Vendidos.</div>') +
      '<div id="gv-tot" style="background:rgba(255,255,255,.05);border-radius:10px;padding:9px 11px;font-size:11.5px;line-height:1.6;margin:14px 0 10px"></div>' +
      '<div id="gv-rasc-st" style="font-size:11px;color:rgba(232,234,237,.6);min-height:14px;margin-bottom:4px"></div>' +
      '<div id="gv-err" style="font-size:11.5px;color:#f87171;min-height:14px;margin-bottom:6px"></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px">' +
        '<button id="gv-voltar" style="' + CSS_BTN2 + '">Voltar</button>' +
        '<button id="gv-seguir" style="' + CSS_BTN + ';background:#facc15;color:#1a1d23">Assinar</button></div>');
    var ler = function () {
      var out = {}, outD = {}, ruim = null;
      [['.gv-q', out], ['.gv-qd', outD]].forEach(function (par) {
        _overlay.querySelectorAll(par[0]).forEach(function (i) {
          var t = String(i.value || '').replace(/\s/g, '');
          if (t === '') return;
          if (!/^\d+$/.test(t)) { ruim = ruim || i; return; }
          par[1][i.dataset.id] = parseInt(t, 10);
        });
      });
      return { qtds: out, qtdsD: outD, ruim: ruim };
    };
    var resumoTot = function (t) {
      var carnes = CARNES.filter(function (c) { return t[c.key] > 0; }).map(function (c) { return c.icon + ' ' + c.label + ': <b>' + _kg(t[c.key]) + '</b>'; });
      var outros = [];
      if (t.coca_un) outros.push('🥤 Coca-Cola: <b>' + _num(t.coca_un) + ' un</b>');
      if (t.chopp_l_claro) outros.push('🍺 Chopp claro: <b>' + _num(t.chopp_l_claro, 1) + ' L</b>');
      if (t.chopp_l_vinho) outros.push('🍷 Chopp de vinho: <b>' + _num(t.chopp_l_vinho, 1) + ' L</b>');
      var tudo = carnes.concat(outros);
      var d = t.delivery || {}, dl = CARNES.filter(function (c) { return d[c.key] > 0; }).map(function (c) { return c.label + ' ' + _kg(d[c.key]); });
      if (d.coca_un) dl.push('Coca ' + _num(d.coca_un) + ' un');
      return (tudo.length ? tudo.join('<br>') : 'Nada vendido (tudo zero).') +
        (dl.length ? '<div class="gv-tot-dlv" style="margin-top:4px;color:rgba(250,204,21,.9);font-size:11px">🛵 dos quais no delivery: ' + dl.join(' · ') + '</div>' : '');
    };
    // Resumo pelas FICHAS técnicas — o mesmo número que o Painel › Carnes e o Acompanhamento
    // mostram (gnCarnesDiario.totaisPelasFichas, 04/12/2026: "pra gerência ver igual").
    // Enquanto as fichas carregam, ou se falharem, mostra pela gramatura e diz que é ela.
    var baseF = null;
    var cxTot = _overlay.querySelector('#gv-tot');
    var atualizar = function () {
      if (!cxTot.isConnected) return;   // as fichas podem chegar com esta tela já fechada
      var l = ler(), itens = montarItens(cad, l.qtds, l.qtdsD), t = calcTotais(itens), titulo = 'PELA GRAMATURA (salão + delivery)', nota = '';
      if (baseF && window.gnCarnesDiario && window.gnCarnesDiario.totaisPelasFichas) {
        var tf = window.gnCarnesDiario.totaisPelasFichas(t, itens, baseF.cad, baseF.fd);
        if (tf && tf.fonte === 'fichas') {
          t = tf; titulo = 'PELAS FICHAS TÉCNICAS (salão + delivery)';
          if (tf.semFicha && tf.semFicha.length) nota = '<div class="gv-tot-semficha" style="margin-top:4px;color:rgba(232,234,237,.55);font-size:10.5px">Sem ficha (vai pela gramatura): ' + tf.semFicha.map(_esc).join(', ') + '</div>';
        }
      }
      cxTot.innerHTML = '<div class="gv-tot-tit" style="font-size:10.5px;font-weight:800;color:rgba(232,234,237,.55);margin-bottom:2px">' + titulo + '</div>' + resumoTot(t) + nota;
    };
    _baseFichas().then(function (b) { if (b) { baseF = b; atualizar(); } });
    // Grava a cada tecla, do jeito que está no campo. Igual ao que já está lançado = sem rascunho.
    var guardar = function () {
      var r = { q: {}, qd: {}, base: rasc.base, ts: Date.now(), por: (_estado.sess && _estado.sess.nome) || '' };
      [['.gv-q', r.q], ['.gv-qd', r.qd]].forEach(function (par) {
        _overlay.querySelectorAll(par[0]).forEach(function (i) { if (i.value !== '') par[1][i.dataset.id] = i.value; });
      });
      var el = _overlay.querySelector('#gv-rasc-st');
      if (!_difs(r, rasc.ini)) { _rascApagar(_estado.loja, dataISO); el.textContent = ''; return; }
      var ok = _rascGravar(_estado.loja, dataISO, r);
      el.textContent = ok ? '📝 Guardado neste aparelho ' + _hora(r.ts) + '. Só vale depois de assinar.' : '⚠️ Este aparelho não conseguiu guardar o rascunho: assine antes de fechar.';
    };
    _overlay.querySelectorAll('.gv-q, .gv-qd').forEach(function (i) { i.oninput = function () { guardar(); atualizar(); }; });
    var bUsar = _overlay.querySelector('#gv-rasc-usar'), bDesc = _overlay.querySelector('#gv-rasc-descartar');
    if (bUsar) bUsar.onclick = function () {
      var g = rasc.outro; g.base = rasc.base; _rascGravar(_estado.loja, dataISO, g);
      _telaForm(dataISO, cadTodo, g.q, libera, lanc, g.qd, { ini: rasc.ini, base: rasc.base, recuperado: g });
    };
    if (bDesc) bDesc.onclick = function () {
      if (!confirm('Descartar o rascunho deste dia? O que foi digitado e não foi assinado será apagado deste aparelho.')) return;
      _rascApagar(_estado.loja, dataISO);
      if (rasc.outro) { rasc.outro = null; _overlay.querySelector('#gv-rasc-aviso').remove(); guardar(); return; }
      _telaForm(dataISO, cadTodo, rasc.ini.q, libera, lanc, rasc.ini.qd, { ini: rasc.ini, base: rasc.base });
    };
    // Busca: só esconde as linhas — o que já foi digitado continua no campo (e conta).
    var busca = _overlay.querySelector('#gv-busca');
    if (busca) busca.oninput = function () {
      var b = String(busca.value || '').trim().toUpperCase();
      _overlay.querySelectorAll('.gv-sec').forEach(function (sec) {
        var vis = 0;
        sec.querySelectorAll('.gv-linha').forEach(function (l) { var ok = !b || l.dataset.nome.indexOf(b) >= 0; l.style.display = ok ? 'flex' : 'none'; if (ok) vis++; });
        sec.style.display = vis ? '' : 'none';
      });
    };
    atualizar();
    _overlay.querySelector('#gv-voltar').onclick = function () { _voltarOrigem(); };
    _overlay.querySelector('#gv-seguir').onclick = function () {
      var l = ler();
      if (l.ruim) { _overlay.querySelector('#gv-err').textContent = 'Só números inteiros (quantidade vendida).'; l.ruim.focus(); return; }
      if (!libera.atrasado && !dentroDoPrazo(dataISO, null, _estado.loja)) { _overlay.querySelector('#gv-err').textContent = 'O prazo deste dia já passou (' + PRAZO_H + 'h). Precisa da liberação da supervisão.'; return; }
      var seguir = function () { _telaAssinar(dataISO, cadTodo, cad, l.qtds, libera, lanc, l.qtdsD, rasc); };
      var n = _estado.normal, vistos = _estado.foraVistos = _estado.foraVistos || {};
      var fora = n && n.dia === dataISO ? foraDoNormal(montarItens(cad, l.qtds, l.qtdsD), n.v).filter(function (f) { return vistos[dataISO + f.id] !== f.q; }) : [];
      if (!fora.length) { seguir(); return; }
      _telaConfira(fora, function () { fora.forEach(function (f) { vistos[dataISO + f.id] = f.q; }); seguir(); }, function () {
        _telaForm(dataISO, cadTodo, l.qtds, libera, lanc, l.qtdsD, rasc);
        fora.forEach(function (f, i) {
          _overlay.querySelectorAll('.gv-q, .gv-qd').forEach(function (el) {
            if (el.dataset.id !== f.id || (el.className === 'gv-qd' && !f.qd)) return;
            el.style.borderColor = '#f87171';
            if (!i && el.className === 'gv-q') { el.scrollIntoView({ block: 'center' }); el.focus(); }
          });
        });
      });
    };
  }

  // Só aparece quando há número fora do normal. Os dois botões seguem: um corrige, o outro assina.
  function _telaConfira(fora, certo, corrigir) {
    var s = fora.length > 1;
    _montar('<div id="gv-confira" style="font-size:17px;font-weight:800;margin-bottom:2px">🔎 Confira ' + (s ? 'estes números' : 'este número') + '</div>' +
      '<div style="font-size:12.5px;color:rgba(232,234,237,.7);line-height:1.5;margin-bottom:10px">Muito acima do que a loja costuma vender. Confira no relatório do caixa antes de assinar.</div>' +
      fora.map(function (f) {
        return '<div class="gv-fora" data-id="' + _esc(f.id) + '" style="background:rgba(250,204,21,.10);border:1px solid rgba(250,204,21,.35);border-radius:10px;padding:10px 12px;margin-bottom:8px">' +
          '<div style="font-size:13px;font-weight:700">' + _esc(f.nome) + '</div><div style="font-size:22px;font-weight:800;color:#facc15">' + _num(f.q) + '</div>' +
          '<div style="font-size:12px;color:rgba(232,234,237,.7)">' + (f.qd ? 'salão ' + _num(f.q - f.qd) + ' + delivery ' + _num(f.qd) + '<br>' : '') +
          (f.ref ? 'maior dia nas últimas 4 semanas: <b>' + _num(f.ref) + '</b>' : 'quase não vendeu nas últimas 4 semanas') + '</div></div>';
      }).join('') +
      '<div style="display:grid;grid-template-columns:1fr 1.2fr;gap:8px;margin-top:12px"><button id="gv-certo" style="' + CSS_BTN2 + '">Está certo, assinar</button>' +
      '<button id="gv-corrigir" style="' + CSS_BTN + ';background:#facc15;color:#1a1d23">Corrigir</button></div>');
    _overlay.querySelector('#gv-certo').onclick = certo;
    _overlay.querySelector('#gv-corrigir').onclick = corrigir;
  }

  function _telaAssinar(dataISO, cadTodo, cad, qtds, libera, lanc, qtdsD, rasc) {
    var itens = montarItens(cad, qtds, qtdsD), t = calcTotais(itens);
    var nItens = Object.keys(itens).filter(function (k) { return itens[k].q > 0; }).length;
    _montar(
      '<div style="font-size:17px;font-weight:800;margin-bottom:2px">✍️ Assinar</div>' +
      '<div style="font-size:12px;color:rgba(232,234,237,.55);margin-bottom:10px">Vendidos de ' + _esc(_brDia(dataISO)) + ' · ' + nItens + ' ite' + (nItens === 1 ? 'm' : 'ns') + ' com venda</div>' +
      '<div style="background:rgba(255,255,255,.05);border-radius:10px;padding:9px 11px;font-size:12px;line-height:1.6;margin-bottom:12px">' +
        (CARNES.filter(function (c) { return t[c.key] > 0; }).map(function (c) { return c.label + ' ' + _kg(t[c.key]); }).concat(
          t.coca_un ? ['Coca ' + _num(t.coca_un) + ' un'] : [], t.chopp_l_claro ? ['Chopp claro ' + _num(t.chopp_l_claro, 1) + ' L'] : [], t.chopp_l_vinho ? ['Chopp vinho ' + _num(t.chopp_l_vinho, 1) + ' L'] : []
        ).join(' · ') || 'Nada vendido (tudo zero)') +
        (function () { var d = t.delivery || {}, dl = CARNES.filter(function (c) { return d[c.key] > 0; }).map(function (c) { return c.label + ' ' + _kg(d[c.key]); });
          if (d.coca_un) dl.push('Coca ' + _num(d.coca_un) + ' un');
          return dl.length ? '<div style="margin-top:3px;color:rgba(250,204,21,.9);font-size:11px">🛵 dos quais no delivery (iFood + 99): ' + dl.join(' · ') + '</div>' : ''; })() + '</div>' +
      '<div style="font-size:11px;font-weight:800;color:rgba(232,234,237,.6);margin-bottom:7px">GERENTE OU SUB-GERENTE</div>' +
      '<input id="gv-nome" autocomplete="off" placeholder="Nome" style="' + CSS_IN + ';margin-bottom:8px">' +
      '<input id="gv-senha" type="password" autocomplete="off" placeholder="Senha" style="' + CSS_IN + '">' +
      '<div id="gv-err" style="font-size:11.5px;color:#f87171;min-height:14px;margin:8px 0 6px"></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px">' +
        '<button id="gv-voltar" style="' + CSS_BTN2 + '">Voltar</button>' +
        '<button id="gv-ok" style="' + CSS_BTN + ';background:#facc15;color:#1a1d23">Confirmar</button></div>');
    _overlay.querySelector('#gv-voltar').onclick = function () { _telaForm(dataISO, cadTodo, qtds, libera, lanc, qtdsD, rasc); };
    var ok = _overlay.querySelector('#gv-ok'), err = _overlay.querySelector('#gv-err');
    _overlay.querySelector('#gv-senha').onkeydown = function (e) { if (e.key === 'Enter') ok.click(); };
    ok.onclick = function () {
      var nome = _overlay.querySelector('#gv-nome').value.trim(), senha = _overlay.querySelector('#gv-senha').value;
      if (!nome || !senha) { err.textContent = 'Preencha nome e senha.'; return; }
      if (!libera.atrasado && !dentroDoPrazo(dataISO, null, _estado.loja)) { err.textContent = 'O prazo deste dia passou enquanto você preenchia. Precisa da liberação da supervisão.'; return; }
      ok.disabled = true; ok.textContent = 'Salvando...'; err.textContent = '';
      _verificar(nome, senha, _estado.loja, CARGOS_COBRADOS).then(function (v) {
        if (v.erro) { err.innerHTML = v.erro; ok.disabled = false; ok.textContent = 'Confirmar'; return null; }
        var concluir = function () {
          _rascApagar(_estado.loja, dataISO);
          _estado.pend = (_estado.pend || []).filter(function (x) { return x.data !== dataISO; });
          if (typeof _estado.aoSalvar === 'function') { try { _estado.aoSalvar(); } catch (_) {} }
          if (_estado.origem === 'guardiao' && _estado.pend.length) _telaLista(); else fechar();
        };
        // O rascunho pode ter horas: confere de novo o que está no banco antes de gravar por cima.
        return buscarLancamentos(_estado.loja, dataISO, dataISO, LIMITE_MS).then(function (rows) {
          var atual = (rows || [])[0] || null, meu = { q: qtds, qd: qtdsD };
          if (atual && _baseDe(atual) !== rasc.base) {
            var dele = _qtdsDe(atual);
            // Mesmas quantidades: a gravação de antes chegou e só a resposta se perdeu.
            if (!_difs(meu, dele)) { concluir(); return; }
            _telaForm(dataISO, cadTodo, dele.q, libera, atual, dele.qd, { ini: dele, base: _baseDe(atual), outro: { q: meu.q, qd: meu.qd, ts: Date.now(), por: v.u.nome } });
            _overlay.querySelector('#gv-err').textContent = 'Nada foi gravado: ' + (atual.lancado_por || 'outra pessoa') + ' lançou este dia enquanto você digitava. O seu está no aviso azul, lá em cima.';
            return;
          }
          // Um lançamento atrasado continua atrasado mesmo se corrigido depois.
          var atrasado = !!libera.atrasado || !!(atual && atual.atrasado);
          return salvar(_estado.loja, dataISO, itens, v.u, { atrasado: atrasado, liberado_por: libera.liberado_por || (atual && atual.liberado_por) || null,
            aparelho: (_estado.sess && _estado.sess.nome) || null }).then(concluir);
        });
      }).catch(function (e) { _log('vendidos:salvar', e); err.textContent = 'Erro de conexão — tente de novo.' + (_rascLer(_estado.loja, dataISO) ? ' O que você digitou está guardado neste aparelho.' : ''); ok.disabled = false; ok.textContent = 'Confirmar'; });
    };
  }

  // Abre o formulário à mão (aba Vendidos do Check-list). libera: {atrasado, liberado_por}.
  function abrirLancamento(lojaKey, dataISO, sess, aoSalvar, libera) {
    _estado = { sess: sess || { nome: '', loja: lojaKey }, loja: lojaKey, origem: 'manual', aoSalvar: aoSalvar, pend: [] };
    if (!dentroDoPrazo(dataISO, null, lojaKey) && libera && libera.liberado_por) return _abrirForm(dataISO, { atrasado: true, liberado_por: libera.liberado_por });
    if (!dentroDoPrazo(dataISO, null, lojaKey)) {
      _telaSupervisao([{ data: dataISO, atrasado: true }], fechar);
      return;
    }
    return _abrirForm(dataISO, {});
  }

  // ── Aba do Check-list: os últimos dias, com status de cada um ──────────────
  function renderAba(el, lojaKey, sess) {
    if (!el) return Promise.resolve();
    if (!lojaKey || LOJAS_FORA.indexOf(lojaKey) >= 0) { el.innerHTML = '<div style="padding:20px;font-size:12px;color:var(--t2)">Esta loja não lança vendidos.</div>'; return Promise.resolve(); }
    var agora = new Date(), hoje = _iso(agora);
    var desde = _addDias(hoje, -JANELA_DIAS);
    el.innerHTML = '<div style="padding:20px;text-align:center;font-size:12px;color:var(--t2)">Carregando…</div>';
    return Promise.all([buscarLancamentos(lojaKey, desde, hoje), buscarLiberacoes(lojaKey, hoje).catch(function () { return []; }),
      (window.gnLojasFechadasPronto ? window.gnLojasFechadasPronto() : Promise.resolve()).catch(function () {})]).then(function (rr) {
      var rows = rr[0];
      var por = {}; (rows || []).forEach(function (r) { por[String(r.data).slice(0, 10)] = r; });
      var pend = calcularPendencias(lojaKey, agora, rows);
      var lib = aplicarLiberacoes(pend, rr[1]);
      var dias = [];
      for (var k = 0; k <= JANELA_DIAS; k++) { var d = _addDias(hoje, -k); if (d >= INICIO || por[d]) dias.push(d); }
      var linha = function (d) {
        var r = por[d], dentro = dentroDoPrazo(d, agora, lojaKey), t = (r && r.totais) || {};
        var status, cor, btn = '';
        if (r) {
          status = '✅ ' + _esc(r.lancado_por) + (r.atrasado ? ' · <span style="color:var(--txt-red,#dc2626)">atrasado</span>' : '');
          cor = 'rgba(22,163,74,.25)';
          if (dentro) btn = '<button class="gv-aba-btn" data-d="' + d + '" style="border:1px solid rgba(0,0,0,.15);background:none;border-radius:8px;padding:6px 10px;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit;color:var(--t1)">Corrigir</button>';
        } else if (window.gnLojaFechada && window.gnLojaFechada(d, lojaKey)) {
          var lf = window.gnLojaFechada(d, lojaKey);
          status = '🚫 loja fechada' + (lf.motivo ? ' — ' + _esc(lf.motivo) : '') + ' · nada a lançar'; cor = 'rgba(0,0,0,.08)';
        } else if (d === hoje) {
          status = 'dia em andamento — lance ' + (prazoDia(d, lojaKey) === _addDias(d, 1) ? 'amanhã' : _brDia(prazoDia(d, lojaKey))) + ' até ' + PRAZO_H + 'h'; cor = 'rgba(0,0,0,.08)';
          btn = '<button class="gv-aba-btn" data-d="' + d + '" style="border:1px solid rgba(0,0,0,.15);background:none;border-radius:8px;padding:6px 10px;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit;color:var(--t1)">Lançar</button>';
        } else if (dentro) {
          status = '<span style="color:var(--txt-amber,#b45309);font-weight:700">⏳ pendente — prazo ' + _prazoTxt(d, lojaKey, agora) + ' às ' + PRAZO_H + 'h</span>'; cor = 'rgba(245,158,11,.35)';
          btn = '<button class="gv-aba-btn" data-d="' + d + '" style="border:none;background:var(--gn,#e8580a);color:#fff;border-radius:8px;padding:7px 12px;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit">Lançar</button>';
        } else if (lib.porDia[d]) {
          status = '<span style="color:var(--txt-amber,#b45309);font-weight:700">🔓 liberado por ' + _esc(lib.porDia[d]) + ' — pode lançar (fica marcado como atrasado)</span>'; cor = 'rgba(245,158,11,.35)';
          btn = '<button class="gv-aba-btn" data-d="' + d + '" data-lib="' + _esc(lib.porDia[d]) + '" style="border:none;background:var(--gn,#e8580a);color:#fff;border-radius:8px;padding:7px 12px;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit">Lançar</button>';
        } else {
          status = '<span style="color:var(--txt-red,#dc2626);font-weight:700">🔒 não lançado — prazo encerrou</span>'; cor = 'rgba(239,68,68,.3)';
          btn = '<button class="gv-aba-btn" data-d="' + d + '" style="border:1px solid rgba(239,68,68,.4);background:none;border-radius:8px;padding:6px 10px;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit;color:var(--txt-red,#dc2626)">🔑 Supervisão</button>';
        }
        var resumo = r ? CARNES.filter(function (c) { return t[c.key] > 0; }).map(function (c) { return c.label + ' ' + _kg(t[c.key]); })
          .concat(t.coca_un ? ['Coca ' + _num(t.coca_un) + ' un'] : [], (t.chopp_l_claro || t.chopp_l_vinho) ? ['Chopp ' + _num((t.chopp_l_claro || 0) + (t.chopp_l_vinho || 0), 1) + ' L'] : []).join(' · ') : '';
        return '<div style="display:flex;align-items:center;gap:10px;border:1px solid ' + cor + ';border-radius:12px;padding:10px 12px;margin-bottom:8px;background:var(--s2,#fff)">' +
          '<div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:800;color:var(--t1)">' + _esc(_brDia(d)) + '</div>' +
          '<div style="font-size:11px;color:var(--t2)">' + status + '</div>' +
          (resumo ? '<div style="font-size:10.5px;color:var(--t3);margin-top:2px">' + _esc(resumo) + '</div>' : '') + (btn ? _rascTag(lojaKey, d) : '') + '</div>' + btn + '</div>';
      };
      el.innerHTML =
        '<div style="font-size:14px;font-weight:800;color:var(--t1);margin-bottom:2px">🧾 Vendidos do dia</div>' +
        '<div style="font-size:11px;color:var(--t2);line-height:1.5;margin-bottom:12px">Quantidade vendida de cada prato com carne ou camarão, de Coca-Cola e de chopp — do relatório do caixa. ' +
          'Gerente ou sub lança <b>até ' + PRAZO_H + 'h do dia seguinte</b>; depois trava e só a supervisão libera. A gramatura de cada prato vem do cadastro do Painel de Gestão.</div>' +
        (pend.length ? '<div style="font-size:11.5px;font-weight:800;color:var(--txt-amber,#b45309);margin-bottom:8px">' + pend.length + ' dia' + (pend.length > 1 ? 's' : '') + ' sem lançamento</div>' : '') +
        (dias.length ? dias.map(linha).join('') : '<div class="gv-aba-inicio" style="background:rgba(245,158,11,.10);border:1px solid rgba(245,158,11,.3);border-radius:12px;padding:10px 12px;font-size:12px;color:var(--t1);line-height:1.5;margin-bottom:10px">⏳ Começa com as vendas de <b>' + _brDia(INICIO) + '</b> — o primeiro lançamento é até <b>' + _br(_addDias(INICIO, 1)) + ' às ' + PRAZO_H + 'h</b>. Abaixo, o que vai ser pedido.</div><div class="gv-aba-itens" style="font-size:12px;color:var(--t2)">Carregando os itens…</div>');
      el.querySelectorAll('.gv-aba-btn').forEach(function (b) {
        b.onclick = function () { abrirLancamento(lojaKey, b.dataset.d, sess, function () { renderAba(el, lojaKey, sess); }, b.dataset.lib ? { liberado_por: b.dataset.lib } : null); };
      });
      // Antes do início, a aba ficava só com o texto e parecia quebrada (print do dono,
      // 19/11). Mostra o que a gerência vai lançar, pra ela já conhecer o formulário.
      var boxItens = el.querySelector('.gv-aba-itens');
      if (boxItens) buscarCadastro(false).then(function (cad) {
        cad = itensDoDia(cad, _iso(new Date()), lojaKey);
        var porG = {}; (cad || []).forEach(function (c) { (porG[c.grupo] = porG[c.grupo] || []).push(c); });
        boxItens.innerHTML = GRUPOS.map(function (g) {
          var arr = porG[g.key] || []; if (!arr.length) return '';
          return '<div style="background:var(--s2,#fff);border:1px solid rgba(0,0,0,.08);border-radius:12px;padding:9px 12px;margin-bottom:8px">' +
            '<div style="font-size:11.5px;font-weight:800;color:var(--t1);margin-bottom:4px">' + g.label + ' (' + arr.length + ')</div>' +
            '<div style="font-size:11px;color:var(--t2);line-height:1.6">' + arr.map(function (c) { return _esc(c.nome); }).join(' · ') + '</div></div>';
        }).join('') || 'Nenhum item cadastrado ainda.';
      }).catch(function () { boxItens.textContent = 'Não deu pra carregar os itens agora.'; });
    }).catch(function (e) {
      _log('vendidos:aba', e);
      el.innerHTML = '<div style="padding:20px;font-size:12px;color:var(--t2)">Não deu pra carregar os lançamentos agora. Troque de aba e volte.</div>';
    });
  }

  // ── O guardião ─────────────────────────────────────────────────────────────
  var _rodando = false;
  function verificarAgora(opts) {
    opts = opts || {};
    var sess = _lerSessao();
    if (_overlay && _estado && _estado.origem === 'manual') return Promise.resolve([]);
    if (!_cobrado(sess)) { if (_estado && _estado.origem === 'guardiao') fechar(); return Promise.resolve([]); }
    var agora = opts.agora ? new Date(opts.agora) : new Date();
    var hoje = _iso(agora);
    if (_addDias(hoje, -1) < INICIO) return Promise.resolve([]);
    if (_rodando) return Promise.resolve([]);
    _rodando = true;
    return Promise.all([buscarLancamentos(sess.loja, _addDias(hoje, -JANELA_DIAS), hoje), (window.gnLojasFechadasPronto ? window.gnLojasFechadasPronto() : Promise.resolve()).catch(function () {})]).then(function (rr) {
      var rows = rr[0];
      var pend = calcularPendencias(sess.loja, agora, rows);
      var atrasado = pend.some(function (p) { return p.atrasado; });
      if (!pend.length) {
        if (window.gnTravasRegistro) window.gnTravasRegistro('vendidos', sess.loja, ['vendidos'], []);
        if (_estado && _estado.origem === 'guardiao') fechar(); return pend;
      }
      // Liberação da supervisão vem do banco (vale pra loja toda, em qualquer aparelho).
      // Sem conseguir ler, não trava — falha aberto, como o resto.
      var libsP = atrasado ? buscarLiberacoes(sess.loja, hoje).catch(function (e) { _log('vendidos:liberacoes', e); return null; }) : Promise.resolve([]);
      return libsP.then(function (libs) {
        if (libs === null) return pend;
        var lib = aplicarLiberacoes(pend, libs);
        // Registro dos bloqueios (ranking do Painel, 26/11/2026): trava = dia em atraso sem a
        // liberação de acesso (a liberação do lançamento não destrava: a loja ainda tem que lançar).
        if (window.gnTravasRegistro) window.gnTravasRegistro('vendidos', sess.loja, ['vendidos'],
          atrasado && !lib.acesso ? [{ tipo: 'vendidos', detalhe: pend.filter(function (p) { return p.atrasado; }).map(function (p) { return p.data; }).join(', ') }] : []);
        if (atrasado && lib.acesso) { if (_estado && _estado.origem === 'guardiao') fechar(); return pend; }
        if (!atrasado && _adiado()) return pend;
        if (_overlay) {
          // Já aberto: não atropela quem está preenchendo. Mas se a supervisão liberou em
          // outro aparelho enquanto a lista estava na tela, redesenha com o botão de lançar.
          if (_estado && _estado.origem === 'guardiao' && _estado.tela === 'lista') {
            var mudou = pend.length !== _estado.pend.length || pend.some(function (p) {
              var q = _estado.pend.find(function (x) { return x.data === p.data; });
              return !q || (q.liberado_por || null) !== (p.liberado_por || null);
            });
            if (mudou) { _estado.pend = pend; _telaLista(); }
          }
          return pend;
        }
        _estado = { sess: sess, loja: sess.loja, pend: pend, origem: 'guardiao' };
        _telaLista();
        return pend;
      });
    }).catch(function (e) { _log('vendidos:verificar', e); return []; })
      .then(function (r) { _rodando = false; return r; });
  }

  function _iniciar() {
    setTimeout(verificarAgora, 1800);
    setInterval(verificarAgora, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) verificarAgora(); });
  }
  if (!window.__GN_VENDIDOS_SEM_GUARDIAO) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniciar);
    else _iniciar();
  }

  window.gnVendidos = {
    INICIO: INICIO, PRAZO_H: PRAZO_H, CARNES: CARNES, GRUPOS: GRUPOS, GRUPOS_EXTRA: GRUPOS_EXTRA, itensDoDia: itensDoDia,
    prazoDe: prazoDe, dentroDoPrazo: dentroDoPrazo, calcularPendencias: calcularPendencias,
    calcTotais: calcTotais, montarItens: montarItens, foraDoNormal: foraDoNormal,
    buscarCadastro: buscarCadastro, buscarLancamentos: buscarLancamentos, salvar: salvar,
    buscarLiberacoes: buscarLiberacoes, registrarLiberacao: registrarLiberacao, aplicarLiberacoes: aplicarLiberacoes,
    abrirLancamento: abrirLancamento, renderAba: renderAba, verificarAgora: verificarAgora, fechar: fechar,
  };
})();
