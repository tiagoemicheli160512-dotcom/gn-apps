/* Caixa › Fechar › QUAL PRATO foi cancelado, e PRATO QUE VOLTOU OU FOI REFEITO (pedido do dono, 29/12/2026).
   "Quais foram os pratos cancelados, o que isso implica diretamente no nosso controle de carne."
   O cancelamento guardava só valor, motivo e foto. Agora diz também o prato, a quantidade e se chegou a ficar pronto:
   só o que ficou pronto gastou carne. Os quilos quem calcula é gn-carne-cancelada.js, pelas fichas.

   - Cancelamento: gn_caixa_cancelamento.itens [{id, nome, q}] e ficou_pronto. [] = não era comida; nulo = não respondido.
   - Prato que voltou ou foi refeito SEM cancelar no sistema: gn_caixa_refeito. Não tem valor, não mexe no caixa e não
     impede fechar.
   - Sem o cardápio (internet ruim), o cancelamento é lançado como sempre: a pergunta não prende a loja.
   Teste: tests/e2e/e2e_caixa_prato.js. */
(function () {
  'use strict';
  if (window.gnCaixaPrato) return;
  var MOTIVOS = ['Cliente devolveu', 'Saiu errado', 'Caiu ou queimou', 'Demorou e refez', 'Outro'];
  var CARNE = { carne_sol: 'carne de sol', picanha: 'picanha', carne_seca: 'carne seca', camarao: 'camarão' };
  var cad = null, lendo = null, lidoEm = 0;
  // c = cancelamento; r = refeito. nada = "não era comida".
  function novo() { return { itens: [], nada: false, pronto: null, busca: '', motivo: '', obs: '', msg: '', aberto: false, ocupado: false }; }
  var E = { fech: null, c: novo(), r: novo() };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim(); }
  function liberado() { return !!(S.fech && window.gnCancelamentoLiberado && gnCancelamentoLiberado(S.loja)); }
  function editavel() { return liberado() && !S.modoConsulta; }

  // Só comida que está no cardápio no dia do caixa (prato novo que esta loja já tem também).
  function doDia(rows, dia, loja) {
    var l = (rows || []).filter(function (c) { return c.grupo === 'prato' || c.grupo === 'cardapio'; });
    if (window.gnVendidos && gnVendidos.itensDoDia) return gnVendidos.itensDoDia(l, dia, loja);
    return l.filter(function (c) { return c.ativo !== false; });
  }
  function carregar() {
    if (cad && Date.now() - lidoEm < 30 * 60000) return Promise.resolve(cad);
    if (lendo) return lendo;
    lendo = sb('gn_vendidos_itens?select=id,grupo,nome,categoria,ativo,desde,ate,por_loja,gramas,ordem&order=nome').then(function (r) {
      if (Array.isArray(r) && r.length) { cad = r; lidoEm = Date.now(); }
      return cad;
    }).catch(function () { return cad; }).then(function (r) { lendo = null; return r; });
    return lendo;
  }
  function pratos() { return cad && S.fech ? doDia(cad, S.fech.data, S.loja) : []; }
  // Toda palavra digitada tem que estar no nome; nome que começa com o texto vem primeiro.
  function achar(lista, texto) {
    var t = norm(texto); if (t.length < 2) return [];
    var ps = t.split(' ');
    return lista.filter(function (c) { var n = norm(c.nome); return ps.every(function (p) { return n.indexOf(p) >= 0; }); })
      .sort(function (a, b) { return (norm(b.nome).indexOf(t) === 0) - (norm(a.nome).indexOf(t) === 0) || a.nome.localeCompare(b.nome); }).slice(0, 8);
  }
  // Só diz qual carne. Os quilos saem da ficha, no controle de carnes: a gramatura do cadastro difere dela em alguns pratos.
  function carnes(itens) {
    var t = {}; (itens || []).forEach(function (i) { var c = (cad || []).find(function (x) { return x.id === i.id; }), g = (c && c.gramas) || {}; Object.keys(CARNE).forEach(function (k) { if (+g[k]) t[k] = 1; }); });
    return Object.keys(t).map(function (k) { return CARNE[k]; }).join(' e ');
  }

  var bt = 'min-height:44px;padding:8px 12px;border-radius:10px;font:inherit;font-size:14px;cursor:pointer;border:1px solid var(--linha);background:var(--graf3);color:var(--txt)';
  var on = 'min-height:44px;padding:8px 12px;border-radius:10px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;border:2px solid var(--laranja);background:var(--graf3);color:var(--txt)';
  var rot = 'display:block;font-size:13px;font-weight:700;color:var(--txt);margin:10px 0 6px';
  function sugestoes(q) {
    var l = achar(pratos(), E[q].busca);
    return l.map(function (c) { return '<button type="button" data-cxp="por" data-q="' + q + '" data-id="' + esc(c.id) + '" style="' + bt + ';display:block;width:100%;text-align:left;margin-top:5px">' + esc(c.nome) + '</button>'; }).join('') ||
      (norm(E[q].busca).length >= 2 ? '<div style="font-size:13px;color:var(--mut);padding:6px 0">Nenhum prato com esse nome no cardápio.</div>' : '');
  }
  function escolha(q) {
    var e = E[q];
    return e.itens.map(function (i, n) {
      return '<div style="display:flex;align-items:center;gap:6px;margin-top:6px;color:var(--txt);font-size:14px"><span style="flex:1;min-width:0">' + esc(i.nome) + '</span>' +
        '<button type="button" aria-label="Menos um" data-cxp="menos" data-q="' + q + '" data-n="' + n + '" style="' + bt + ';width:44px;padding:0">−</button><b style="min-width:22px;text-align:center">' + i.q + '</b>' +
        '<button type="button" aria-label="Mais um" data-cxp="mais" data-q="' + q + '" data-n="' + n + '" style="' + bt + ';width:44px;padding:0">+</button></div>'; }).join('') +
      (e.nada ? '' : '<input id="cxp-busca-' + q + '" type="text" autocomplete="off" placeholder="' + (e.itens.length ? 'Outro prato junto (se teve)' : 'Digite o nome do prato') + '" value="' + esc(e.busca) + '" style="width:100%;min-height:44px;margin-top:6px;font-size:16px;padding:8px 10px;border-radius:8px;border:1px solid var(--linha);background:var(--graf3);color:var(--txt);box-sizing:border-box"><div id="cxp-sug-' + q + '">' + sugestoes(q) + '</div>');
  }
  function desenharC() {
    var b = $('cancelPrato'); if (!b) return;
    if (!editavel() || !pratos().length) { b.innerHTML = ''; return; }
    var e = E.c, carne = e.pronto ? carnes(e.itens) : '';
    b.innerHTML = '<span style="' + rot + '">Qual prato foi cancelado?</span>' + escolha('c') +
      (e.itens.length ? '' : '<button type="button" data-cxp="nada" style="' + (e.nada ? on : bt) + ';margin-top:6px;width:100%">' + (e.nada ? '✓ ' : '') + 'Não era comida (bebida, couvert…)</button>') +
      (e.itens.length ? '<span style="' + rot + '">O prato chegou a ficar pronto?</span><div style="display:flex;gap:6px;flex-wrap:wrap">' +
        '<button type="button" data-cxp="pronto" data-v="1" aria-pressed="' + (e.pronto === true) + '" style="' + (e.pronto === true ? on : bt) + ';flex:1 1 130px">Sim, ficou pronto</button>' +
        '<button type="button" data-cxp="pronto" data-v="0" aria-pressed="' + (e.pronto === false) + '" style="' + (e.pronto === false ? on : bt) + ';flex:1 1 130px">Não foi feito</button></div>' +
        (carne ? '<div style="font-size:13px;color:var(--txt);margin-top:6px">Entra no controle de carnes como perda de ' + esc(carne) + '.</div>' : '') : '');
  }
  function linhaRefeito(x) {
    return '<div class="linha-item"><div class="desc">' + esc((x.itens || []).map(function (i) { return i.q + ' × ' + i.nome; }).join(', ')) + '<small>' + esc(x.motivo) + (x.registrado_por ? ' · ' + esc(x.registrado_por) : '') + '</small></div>' +
      (S.modoConsulta ? '' : '<button class="del" type="button" aria-label="Excluir" data-cxp="apagar" data-id="' + esc(x.id) + '">✕</button>') + '</div>';
  }
  function desenharR() {
    var s = $('secRefeito'); if (!s) return;
    var l = S.refeito || [];
    s.style.display = liberado() && (l.length || (editavel() && pratos().length)) ? '' : 'none';
    $('listaRefeito').innerHTML = l.map(linhaRefeito).join('');
    var b = $('refeitoForm'), e = E.r;
    if (!editavel()) { b.innerHTML = ''; return; }
    if (!e.aberto) { b.innerHTML = '<button type="button" data-cxp="abrir" style="' + bt + ';width:100%;font-weight:700">🍽️ Prato voltou ou foi refeito</button>'; return; }
    b.innerHTML = '<span style="' + rot + '">Qual prato?</span>' + escolha('r') +
      '<span style="' + rot + '">O que aconteceu?</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + MOTIVOS.map(function (m) { return '<button type="button" data-cxp="motivo" data-m="' + m + '" aria-pressed="' + (e.motivo === m) + '" style="' + (e.motivo === m ? on : bt) + '">' + m + '</button>'; }).join('') + '</div>' +
      '<input id="cxp-obs" type="text" placeholder="' + (e.motivo === 'Outro' ? 'Conte o que aconteceu' : 'Detalhe (se quiser)') + '" maxlength="200" value="' + esc(e.obs) + '" style="width:100%;min-height:44px;margin-top:8px;font-size:16px;padding:8px 10px;border-radius:8px;border:1px solid var(--linha);background:var(--graf3);color:var(--txt);box-sizing:border-box">' +
      '<div class="err-txt" id="cxp-msg" role="status">' + esc(e.msg) + '</div><div style="display:flex;gap:6px;margin-top:6px"><button type="button" data-cxp="fechar" style="' + bt + '">Voltar</button>' +
      '<button type="button" data-cxp="gravar"' + (e.ocupado ? ' disabled' : '') + ' style="' + bt + ';flex:1;background:var(--laranja);color:#fff;border:0;font-weight:700">' + (e.ocupado ? 'Salvando…' : 'Registrar') + '</button></div>';
  }
  // Chamado a cada renderTudo (30 s): só refaz o formulário se ele ainda não está na tela, pra não tirar o digitado.
  function render() {
    var id = S.fech ? S.fech.id : null, trocou = E.fech !== id;
    if (trocou) E = { fech: id, c: novo(), r: novo() };
    if (!id) return;
    if (editavel() && !cad) carregar().then(function (r) { if (r && S.fech) { desenharC(); desenharR(); } });
    var c = $('cancelPrato'); if (c && (trocou || !c.innerHTML || !editavel())) desenharC();
    var f = document.activeElement; if (!(f && f.closest && f.closest('#refeitoForm'))) desenharR(); else $('listaRefeito').innerHTML = (S.refeito || []).map(linhaRefeito).join('');
  }

  function falta() {
    if (!editavel() || !pratos().length) return '';
    var e = E.c;
    if (!e.itens.length && !e.nada) return 'Falta dizer qual prato foi cancelado (ou que não era comida).';
    if (e.itens.length && e.pronto === null) return 'Falta dizer se o prato chegou a ficar pronto.';
    return '';
  }
  function limpo(itens) { return itens.map(function (i) { return { id: i.id, nome: i.nome, q: i.q }; }); }
  function dados() {
    var e = E.c; if (!editavel() || !pratos().length || (!e.itens.length && !e.nada)) return {};
    return { itens: limpo(e.itens), ficou_pronto: e.itens.length ? e.pronto : null };
  }
  function limpar() { E.c = novo(); desenharC(); }
  function rotulo(x) {
    if (!x || !Array.isArray(x.itens) || !x.itens.length) return '';
    return x.itens.map(function (i) { return i.q + ' × ' + i.nome; }).join(', ') + (x.ficou_pronto === true ? ' (ficou pronto)' : x.ficou_pronto === false ? ' (não foi feito)' : '');
  }
  function texto() {
    var l = S.refeito || []; if (!l.length) return '';
    return '\n\nPRATOS QUE VOLTARAM OU FORAM REFEITOS (' + l.length + ')\n' + l.map(function (x) { return '  ' + rotulo(x) + ' — ' + x.motivo; }).join('\n');
  }

  async function gravar() {
    var e = E.r; if (e.ocupado) return;
    var obs = e.obs.trim();
    e.msg = !e.itens.length ? 'Falta dizer qual prato.' : !e.motivo ? 'Falta dizer o que aconteceu.' : e.motivo === 'Outro' && obs.length < 5 ? 'Conte em poucas palavras o que aconteceu.' : '';
    if (e.msg) { desenharR(); return; }
    var body = { fechamento_id: S.fech.id, itens: limpo(e.itens), motivo: e.motivo === 'Outro' ? obs : e.motivo + (obs ? ': ' + obs : ''), registrado_por: (S.user && S.user.nome) || null };
    e.ocupado = true; desenharR();
    try {
      var row = await _cxInserir('gn_caixa_refeito', _cxMesmaTentativa(body));
      if (!S.fech || S.fech.id !== body.fechamento_id) return;
      _cxPor('refeito', row); E.r = novo(); desenharR(); toast('Prato registrado');
    } catch (err) {
      if (window.gnLogError) gnLogError('caixa:prato-refeito', err);
      e.ocupado = false; e.msg = 'Não consegui gravar. Está tudo aqui: tente de novo.'; desenharR();
    }
  }
  async function apagar(id) {
    if (!confirm('Excluir este registro?')) return;
    try { await sb('gn_caixa_refeito?id=eq.' + id, { method: 'DELETE', prefer: 'return=minimal' }); S.refeito = (S.refeito || []).filter(function (x) { return String(x.id) !== String(id); }); desenharR(); toast('Excluído'); }
    catch (err) { toast('Não consegui excluir. Tente de novo.'); }
  }

  document.addEventListener('input', function (ev) {
    var m = /^cxp-busca-(c|r)$/.exec(ev.target.id || '');
    if (m) { E[m[1]].busca = ev.target.value; $('cxp-sug-' + m[1]).innerHTML = sugestoes(m[1]); }
    else if (ev.target.id === 'cxp-obs') E.r.obs = ev.target.value;
  });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-cxp]'); if (!b) return;
    var a = b.dataset.cxp, q = b.dataset.q, e = q && E[q], n = +b.dataset.n;
    if (a === 'por') { var c = pratos().find(function (x) { return x.id === b.dataset.id; }), ja = c && e.itens.find(function (x) { return x.id === c.id; });
      if (ja) ja.q++; else if (c) e.itens.push({ id: c.id, nome: c.nome, q: 1 }); e.busca = ''; e.msg = ''; }
    else if (a === 'mais') e.itens[n].q = Math.min(99, e.itens[n].q + 1);
    else if (a === 'menos') { if (--e.itens[n].q < 1) e.itens.splice(n, 1); if (!e.itens.length) e.pronto = null; }
    else if (a === 'nada') { q = 'c'; E.c.nada = !E.c.nada; E.c.busca = ''; }
    else if (a === 'pronto') { q = 'c'; E.c.pronto = b.dataset.v === '1'; }
    else if (a === 'abrir') { q = 'r'; E.r.aberto = true; }
    else if (a === 'fechar') { q = 'r'; E.r = novo(); }
    else if (a === 'motivo') { q = 'r'; E.r.motivo = b.dataset.m; E.r.msg = ''; }
    else if (a === 'gravar') return void gravar();
    else if (a === 'apagar') return void apagar(b.dataset.id);
    if (q === 'r') desenharR(); else { desenharC(); var ms = $('cancelMsg'); if (ms && /prato/.test(ms.textContent)) ms.textContent = ''; }
  });

  window.gnCaixaPrato = { render: render, falta: falta, dados: dados, limpar: limpar, rotulo: rotulo, texto: texto, carregar: carregar, achar: achar, doDia: doDia };
})();
