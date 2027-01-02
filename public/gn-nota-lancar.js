/* ── Lançar a nota direto da lista de faltando (Lojas › Notas, pedido do dono em 02/01/2027) ─────
   "Na hora do pessoal importar, na hora de colocar as informações, já ia ajudar." Antes a loja relia o número no papel e
   digitava de novo; um algarismo trocado deixava a nota na lista e travava a loja.
   - "Lançar" na linha enche a "Nova Nota Fiscal": número, fornecedor e os itens confirmados na Entrega com este número.
     Só preenche a tela. Quem grava é o Salvar de sempre (salvarNota), com as mesmas travas.
   - Data e vencimento ficam em branco: a Entrega não sabe, e data errada põe a nota na semana errada.
   - A foto tirada na Entrega aparece em cima, para conferir. A loja vê só as dela (gn_notas_fotos_loja).
   - XML de outra nota pergunta antes de abrir: pelo número e, se a foto teve o código lido, pela chave.
   - Os avisos só perguntam, nunca travam. Maglia fora. O que foi digitado volta se a tela se redesenhar no meio.
   Testes: tests/e2e/e2e_nota_lancar.js e tests/sql/nota_foto_loja_teste.sql. */
(function () {
  'use strict';
  if (window.gnNotaLancar) return;
  var A = null;                          // o lançamento em andamento: { loja, numero, r, itens, estado, campos, url }
  var F = { loja: null, rows: null };    // fotos da loja já lidas
  var TESTE = window.name === 'gn-teste';
  function el(i) { return document.getElementById(i); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function rs(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function cab(x) { return Object.assign({ apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY }, x); }
  function slug() { return LOJA_SLUG[loja] || loja.toLowerCase().replace(/ /g, '_'); }
  function pode() { return !!loja && loja !== 'MAGLIA' && loja !== 'GERAL'; }
  function codigo(k) { return k && window.gnNotaCodigo ? window.gnNotaCodigo.chave(k) : null; }
  // Valor da nota inteira: só serve para comparar quando o campo da Entrega tinha uma nota só.
  function valorDe(r) { return r && _nfNumTokens(r.nota_digitada || r.numero).length === 1 ? num(r.nota_valor) : 0; }

  // ── Itens confirmados na Entrega com este número ──────────────────────────────────────
  // Linhas do banco → linhas do formulário (pura, fora o cadastro). Preço = total ÷ quantidade, na unidade da compra.
  function itensDe(rows, numero, porCid, dia) {
    var out = [], fora = 0, duas = false;
    (rows || []).forEach(function (p) {
      (Array.isArray(p.gn_recebimentos) ? p.gn_recebimentos : [p.gn_recebimentos]).forEach(function (r) {
        var t = r ? _nfNumTokens(r.nota_numero) : [], q = num(r && r.qtd_recebida);
        if (t.indexOf(String(numero)) < 0 || q <= 0) return;
        // número repetido em outra entrega ("1234" toda semana): só vale o que chegou perto do dia desta
        if (dia && r.validado_em && Math.abs(Date.parse(r.validado_em) - Date.parse(dia + 'T12:00:00')) > 7 * 864e5) return;
        if (t.length > 1) duas = true;
        var c = p.gn_catalogo || {}, nome = porCid[p.catalogo_id], f = num(c.und_por_caixa), v = num(r.valor_recebido);
        if (!nome) { fora++; return; }
        var ja = out.filter(function (i) { return i.nome === nome; })[0];      // o mesmo item em dois pedidos
        if (ja) { ja.qtd = Math.round((ja.qtd + q) * 1000) / 1000; ja.valor += v; return; }
        out.push({ nome: nome, un: c.und === 'KG' ? 'KG' : c.und === 'CX' && f > 1 ? 'CX' : c.und === 'UND' || c.und === 'UN' ? 'UN' : '', fator: f, qtd: q, valor: v });
      });
    });
    return { itens: out, fora: fora, duas: duas };
  }
  function buscarItens(numero, dia) {
    var porCid = {}; _itensCatalogoLoja().forEach(function (i) { if (i.cid) porCid[i.cid] = i.nome; });
    return _sbRequestTudo('gn_provisoes?loja_slug=eq.' + encodeURIComponent(slug()) + '&data_entrega=gte.' + wkKey(addDays(new Date(), -75))
      + '&select=catalogo_id,gn_catalogo(und,und_por_caixa),gn_recebimentos!inner(nota_numero,qtd_recebida,valor_recebido,validado_em)&order=id')
      .then(function (rows) { return itensDe(rows, numero, porCid, dia); });
  }

  // ── Foto ──────────────────────────────────────────────────────────────────────────────
  var negado = false;                    // o banco recusou o crachá (venceu, senha trocada)
  function token() { return !TESTE && usuarioAtual && window.gnCrachaDe ? window.gnCrachaDe(usuarioAtual.id) : null; }
  function lerFotos() {
    var t = token(), l = loja; if (!t) return Promise.resolve(null);
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_notas_fotos_loja', { method: 'POST', headers: cab({ 'Content-Type': 'application/json' }), body: JSON.stringify({ p_token: t, p_slug: slug() }) })
      .then(function (r) { negado = r.status === 401 || r.status === 403; return r.ok ? r.json() : null; }).then(function (rows) { if (Array.isArray(rows) && l === loja) F = { loja: l, rows: rows }; return F.rows; })
      .catch(function () { return null; });
  }
  function fotoDe(numero) {
    if (F.loja !== loja || !F.rows) return null;
    var c = F.rows.filter(function (f) { return _nfNumTokens(f.nota_numero).indexOf(String(numero)) >= 0; });
    // com duas notas na entrega, a foto certa é a do código com este número
    return c.filter(function (f) { var k = codigo(f.chave); return k && k.numero === String(numero); })[0] || c.filter(function (f) { return f.arquivo; })[0] || null;
  }
  function verFoto() {
    var eu = A, f = fotoDe(A.numero), t = token(); if (!f || !f.arquivo || !t) return;
    if (A.url) return window.gnNotaFoto.ampliar(A.url);
    var b = el('nl-foto'); if (b) b.textContent = 'Abrindo a foto…';
    window.gnNotaFoto.baixar(f.arquivo, t).then(function (x) { if (A !== eu) return; eu.url = URL.createObjectURL(x); desenhar(); window.gnNotaFoto.ampliar(eu.url); })
      .catch(function () { if (A === eu) { desenhar(); showToast('⚠️ A foto não abriu agora. Tente de novo.'); } });
  }

  // ── Tela ──────────────────────────────────────────────────────────────────────────────
  var BT = 'min-height:44px;border-radius:11px;padding:0 14px;font-size:13px;font-weight:800;font-family:inherit;cursor:pointer;';
  function linhasForm() { return [].slice.call(document.querySelectorAll('#entItens > div')); }
  function soma() {
    return linhasForm().reduce(function (s, l) { return s + num((l.querySelector('.ent-qtd') || {}).value) * num((l.querySelector('.ent-custo') || {}).value); }, 0);
  }
  function somaHtml() { return somaTexto().replace(/R\$ /g, 'R$\u00A0'); }
  function somaTexto() {
    var v = valorDe(A.r), s = Math.round(soma() * 100) / 100, d = Math.round((v - s) * 100) / 100;
    if (!v) return s ? 'Itens: <b>' + rs(s) + '</b>' : '';
    return Math.abs(d) < 0.05 ? '<span style="color:var(--txt-green);font-weight:800">✓ Os itens somam o valor da nota: ' + rs(v) + '</span>'
      : 'Itens: <b>' + rs(s) + '</b> de ' + rs(v) + '. <b style="color:var(--txt-amber)">' + (d > 0 ? 'Faltam ' : 'Passou ') + rs(Math.abs(d)) + '</b>';
  }
  function texto() {
    if (A.estado === 'lendo') return 'Buscando os itens que chegaram com esta nota…';
    if (A.estado === 'falhou') return '⚠️ Não deu para buscar os itens agora. Preencha pela nota.';
    var x = A.itens, t = !x.itens.length ? 'Não achei os itens desta entrega. Preencha pela nota.' : 'Os itens vieram da Entrega. Confira com a nota.';
    if (x.duas && x.itens.length) t += ' <b>Esta entrega veio com duas notas: tire os itens que não são desta.</b>';
    if (x.fora) t += ' <b>' + (x.fora === 1 ? '1 item não foi reconhecido' : x.fora + ' itens não foram reconhecidos') + ': inclua à mão.</b>';
    return t + ' Falta pôr a <b>data</b> e o <b>vencimento</b>.';
  }
  function desenhar() {
    var p = el('nl-painel'), alvo = el('entDataNF'); if (!A || !alvo) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('div'); p.id = 'nl-painel'; var cartao = alvo.closest('.card'); cartao.insertBefore(p, cartao.children[1] || null); }
    var f = fotoDe(A.numero), semCracha = (!token() || negado) && !TESTE;
    p.style.cssText = 'border:1.5px solid var(--txt-green);border-radius:13px;padding:12px;margin-bottom:12px;background:rgba(16,185,129,.08)';
    p.innerHTML = '<div style="font-size:13px;font-weight:800;color:var(--txt-green)">Lançando a nota</div><div style="font-size:24px;font-weight:900;line-height:1.15;color:var(--t1);overflow-wrap:anywhere">' + esc(A.numero) + '</div>'
      + '<div style="font-size:13px;color:var(--t2);margin:3px 0 8px">' + esc(A.r.fornecedor || '') + ', recebida em ' + _ddmm(A.r.recebido_em) + '</div>'
      + '<div id="nl-texto" style="font-size:13px;color:var(--t1);line-height:1.45">' + texto() + '</div><div id="nl-soma" style="font-size:13px;color:var(--t1);margin-top:6px">' + somaHtml() + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">'
      + (f && f.arquivo && !semCracha ? '<button type="button" id="nl-foto" style="' + BT + 'border:1px solid var(--txt-blue);background:var(--s1);color:var(--txt-blue)">📷 Ver a foto da nota</button>'
        : semCracha ? '<button type="button" id="nl-senha" style="' + BT + 'border:1px solid var(--txt-blue);background:var(--s1);color:var(--txt-blue)">📷 Confirmar senha para ver a foto</button>' : '')
      + '<button type="button" id="nl-xml" style="' + BT + 'border:1px solid var(--txt-green);background:var(--s1);color:var(--txt-green)">📄 Tenho o XML desta nota</button>'
      + '<button type="button" id="nl-sair" style="' + BT + 'border:1px solid var(--t4);background:var(--s1);color:var(--t2)">Cancelar</button></div>';
    p.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'nl-foto') verFoto();
      else if (b.id === 'nl-xml') abrirImportXMLNF();
      else if (b.id === 'nl-sair') { if (confirm('Cancelar o lançamento desta nota? O que está preenchido será apagado.')) cancelar(); }
      else if (b.id === 'nl-senha') { if (negado) window.gnCrachaLimpar(); window.gnCrachaGarantir({ usuarioId: usuarioAtual.id, nome: usuarioAtual.nome, app: 'gn-lojas' }).then(function (t) { if (t) lerFotos().then(function () { if (A) desenhar(); }); }); }
    };
  }
  function atualizarSoma() { var s = A && el('nl-soma'); if (s) s.innerHTML = somaHtml(); }

  // ── Preencher, guardar e devolver o formulário ────────────────────────────────────────
  function porLinha(i) {
    addLinhaEntrada(); var l = linhasForm().pop(); if (!l) return;
    var q = function (c) { return l.querySelector(c); };
    q('.ent-insumo').value = i.nome; atualizarHintEntrada(q('.ent-insumo'));
    // comprado em quilo, caixa ou unidade: manda a compra. Saco, fardo, pote: fica o que a loja já usa para o item.
    if (i.un && q('.ent-unidade').value !== i.un) setUnidadeEntrada(l.querySelector('.ent-un-btn[data-un="' + i.un + '"]'), i.un);
    if (i.un === 'CX') q('.ent-fator').value = i.fator;
    q('.ent-qtd').value = i.qtd; if (i.valor > 0) q('.ent-custo').value = Math.round(i.valor / i.qtd * 1e4) / 1e4;
    atualizarPreviewQtd(q('.ent-qtd'));
  }
  function guardar() {
    var v = function (i) { return (el(i) || {}).value || ''; };
    return { data: v('entDataNF'), nf: v('entNF'), forn: v('entFornecedor'), venc: [].map.call(document.querySelectorAll('.ent-venc-input'), function (i) { return i.value; }),
      itens: linhasForm().map(function (l) { var q = function (c) { return (l.querySelector(c) || {}).value || ''; }; return { nome: q('.ent-insumo'), un: q('.ent-unidade'), fator: q('.ent-fator'), qtd: q('.ent-qtd'), custo: q('.ent-custo'), cod: q('.ent-cod-forn') }; }) };
  }
  function devolver(c) {
    if (!c || !el('entDataNF')) return;
    el('entDataNF').value = c.data; el('entNF').value = c.nf; el('entFornecedor').value = c.forn;
    c.venc.slice(1).forEach(function () { addVencimentoForm(); });
    [].forEach.call(document.querySelectorAll('.ent-venc-input'), function (i, n) { i.value = c.venc[n] || ''; });
    el('entItens').innerHTML = '';
    c.itens.forEach(function (i) {
      addLinhaEntrada(); var l = linhasForm().pop(), q = function (k) { return l.querySelector(k); };
      q('.ent-insumo').value = i.nome; if (i.un && i.un !== q('.ent-unidade').value) setUnidadeEntrada(l.querySelector('.ent-un-btn[data-un="' + i.un + '"]'), i.un);
      q('.ent-fator').value = i.fator; q('.ent-qtd').value = i.qtd; q('.ent-custo').value = i.custo; q('.ent-cod-forn').value = i.cod; atualizarPreviewQtd(q('.ent-qtd'));
    });
    if (!linhasForm().length) addLinhaEntrada();
  }
  function temAlgo() { var c = guardar(); return !!(c.nf || c.forn || c.itens.some(function (i) { return i.nome || i.qtd || i.custo; })); }
  function encerrar() { if (A && A.url) URL.revokeObjectURL(A.url); A = null; var p = el('nl-painel'); if (p) p.remove(); }
  function limpar() { devolver({ data: wkKey(new Date()), nf: '', forn: '', venc: [''], itens: [] }); }
  function cancelar() { encerrar(); limpar(); }

  function abrir(numero) {
    if (!pode()) return;
    var r = (_nfFaltandoLista() || []).filter(function (x) { return String(x.numero) === String(numero); })[0]; if (!r || !el('entDataNF')) return;
    if (temAlgo() && !confirm(A ? 'Você está lançando a nota ' + A.numero + '. Trocar pela ' + numero + '? O que está preenchido será apagado.' : 'O formulário da nota já tem coisa preenchida. Apagar e lançar a nota ' + numero + '?')) return;
    encerrar(); limpar();
    var eu = A = { loja: loja, numero: String(numero), r: r, itens: null, estado: 'lendo', url: null };
    el('entDataNF').value = ''; el('entNF').value = eu.numero; el('entFornecedor').value = r.fornecedor || '';
    desenhar(); el('nl-painel').scrollIntoView({ block: 'start', behavior: 'smooth' });
    lerFotos().then(function () { if (A === eu) desenhar(); });
    return buscarItens(eu.numero, String(r.recebido_em || '').slice(0, 10)).then(function (x) {
      if (A !== eu || loja !== eu.loja) return;
      eu.itens = x; eu.estado = 'ok';
      // a pessoa pode ter começado a digitar enquanto buscava: o dela fica
      if (x.itens.length && el('entItens') && !guardar().itens.some(function (i) { return i.nome || i.qtd; })) { el('entItens').innerHTML = ''; x.itens.forEach(porLinha); }
      desenhar();
    }, function () { if (A === eu) { eu.estado = 'falhou'; desenhar(); } });
  }

  // ── Conferências ──────────────────────────────────────────────────────────────────────
  // XML escolhido: true = pode abrir. Sem foto e sem nota escolhida na lista, nada muda.
  function xmlConfere(chave, nfNum) {
    if (!pode()) return true;
    var n = (_nfNumTokens(nfNum)[0]) || String(nfNum || ''), c = codigo(chave);
    if (A && n && n !== A.numero) return confirm('⚠️ Este XML é da nota ' + n + ', e você está lançando a ' + A.numero + '.\n\nImportar a nota ' + n + ' mesmo assim?');
    var f = fotoDe(n), k = f && codigo(f.chave);
    if (c && k && k.numero === n && k.chave !== c.chave) return confirm('⚠️ O número é o mesmo, mas este XML não é da nota que foi fotografada na Entrega' + (k.cnpj !== c.cnpj ? ' (é de outra empresa)' : '') + '.\n\nImportar mesmo assim?');
    if (c && k && k.chave === c.chave) showToast('✓ O XML é da mesma nota da foto.');
    return true;
  }
  function confere() {
    var c = guardar(), v = valorDe(A.r), s = soma(), f = fotoDe(A.numero), k = f && codigo(f.chave);
    if (_nfNumTokens(c.nf).indexOf(A.numero) < 0) {
      if (!confirm('⚠️ O número digitado (' + (c.nf || 'vazio') + ') não é o da nota que você escolheu (' + A.numero + '). Ela vai continuar na lista.\n\nSalvar assim mesmo?')) return false;
      encerrar(); return true;
    }
    if (!c.data) { showToast('⚠️ Ponha a data que está na nota.', 'err', 4000); el('entDataNF').focus(); el('entDataNF').scrollIntoView({ block: 'center' }); return false; }
    if (k && k.numero === A.numero && c.data.slice(0, 7) !== k.ano + '-' + ('0' + k.mes).slice(-2)
      && !confirm('⚠️ O código da nota diz que ela é de ' + ('0' + k.mes).slice(-2) + '/' + k.ano + ', e a data digitada é ' + c.data.split('-').reverse().join('/') + '.\n\nSalvar com esta data mesmo assim?')) return false;
    if (v && s && Math.abs(v - s) > Math.max(5, v * 0.02)
      && !confirm('⚠️ Os itens somam ' + rs(s) + ', e a nota é de ' + rs(v) + '.\n\nFaltou item, ou a quantidade ou o preço está diferente. Salvar mesmo assim?')) return false;
    return true;
  }

  // ── Ligações com o Lojas ──────────────────────────────────────────────────────────────
  function ligar() {
    var desenho = window.render, salvar = window.salvarNota;
    window.render = function () {
      if (A && (loja !== A.loja || _nfNumLancadosLocal().has(A.numero))) encerrar();     // lançou, ou trocou de loja
      if (A && el('entDataNF')) A.campos = guardar();
      var r = desenho.apply(this, arguments);
      if (A && el('entDataNF') && !el('nl-painel')) { devolver(A.campos); desenhar(); }
      return r;
    };
    // XML sem passar pela lista: as fotos chegam enquanto a pessoa escolhe o arquivo.
    var xml = window.abrirImportXMLNF;
    window.abrirImportXMLNF = function () { if (pode() && F.loja !== loja) lerFotos(); return xml.apply(this, arguments); };
    window.salvarNota = function () { if (A && el('entDataNF') && !confere()) return; return salvar.apply(this, arguments); };
    document.addEventListener('input', function (e) { if (A && e.target.closest && e.target.closest('#entItens')) atualizarSoma(); });
    document.addEventListener('click', function (e) { if (A && e.target.closest && e.target.closest('#entItens')) setTimeout(atualizarSoma); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
  window.gnNotaLancar = { abrir: abrir, pode: pode, xmlConfere: xmlConfere, itensDe: itensDe, _estado: function () { return A; } };
})();
