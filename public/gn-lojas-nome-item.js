/* ── Nome do item na nota lançada à mão (pedido do dono em 29/12/2026) ─────────────────────────
   Lojas › Notas › lançar à mão: a Pedreira escreveu "KIWI" e "BATATA INGLESA" e o app só dizia
   "Item não cadastrado", porque o nome do cadastro é "KIWI KG" e "BATATA INGLESA SACO 25 KG".
   Aqui aparecem os nomes parecidos, como botões, embaixo do campo. SÓ SUGERE: nada é trocado sem
   o toque, e quem pode salvar com nome solto continua podendo.
   No toque, item comprado em KG já fica em KG (senão "SACO 25 KG" confunde quilo com saco).
   Sem este arquivo a tela é a de antes. Teste: tests/e2e/e2e_nome_item_e_pedido_vitor.js. */
(function () {
  'use strict';
  if (window.gnNomeItem) return;
  var MAX = 4, SOLTAS = ['DE', 'DA', 'DO', 'DAS', 'DOS', 'COM', 'SEM', 'E', 'KG', 'UN', 'UND', 'UNDS', 'CX', 'PCT', 'SACO', 'CAIXA'];
  // Nome da nota que não tem palavra em comum com o do cadastro.
  var APELIDOS = { 'COUVE MANTEIGA': 'COUVE' };

  // Comprados em KG no Catálogo, mas a lista fixa do app (PRODUTOS_PEDIDO) ainda diz SC ou CX.
  var EM_KG = [89, 90, 95, 99, 100, 103, 104];

  function limpo(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim(); }
  function palavras(s) { return limpo(s).split(' ').filter(function (p) { return p.length > 1 && !/^\d/.test(p) && SOLTAS.indexOf(p) < 0; }); }
  function um(p) { return p.length > 4 ? p.replace(/S$/, '') : p; }
  // Uma letra a mais, a menos ou trocada (só em palavra de 5 letras ou mais).
  function quase(a, b) {
    if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }

  // Pura. lista = nomes do cadastro. Só entra o item que tem TODAS as palavras digitadas.
  function sugerir(digitado, lista) {
    var d = limpo(digitado); if (d.length < 3) return [];
    var q = palavras(APELIDOS[d] || d).map(um); if (!q.length) return [];
    var out = [];
    (lista || []).forEach(function (nome, i) {
      if (limpo(nome) === d) { out.push({ nome: nome, p: -1, i: i }); return; }
      if (/ PROD$/.test(limpo(nome))) return;            // receita feita na loja não vem em nota
      var w = palavras(nome).map(um), erro = 0;
      var tem = q.every(function (t) {
        if (w.some(function (x) { return x === t; })) return true;
        if (t.length >= 3 && w.some(function (x) { return x.indexOf(t) === 0; })) { erro += 0.5; return true; }
        if (w.some(function (x) { return quase(t, x); })) { erro += 2; return true; }
        return false;
      });
      if (tem) out.push({ nome: nome, p: erro + (w.length - q.length) + (w[0] !== q[0] && w[0].indexOf(q[0]) !== 0 ? 1.5 : 0), i: i });
    });
    return out.sort(function (a, b) { return a.p - b.p || a.i - b.i; }).slice(0, MAX).map(function (x) { return x.nome; });
  }

  function desenhar(linha, digitado, lista) {
    var hint = linha && linha.querySelector('.ent-fator-hint'); if (!hint) return;
    var cx = linha.querySelector('.ent-sug');
    var s = digitado && lista.indexOf(digitado) < 0 ? sugerir(digitado, lista) : [];
    if (!s.length) { if (cx) cx.remove(); return; }
    var chave = s.join('|'); if (cx && cx.getAttribute('data-k') === chave) return;
    if (!cx) { cx = document.createElement('div'); cx.className = 'ent-sug'; cx.style.cssText = 'margin:0 0 8px'; hint.after(cx); }
    cx.setAttribute('data-k', chave); cx.textContent = '';
    var t = document.createElement('div'); t.textContent = 'No app o nome é um destes? Toque para usar:'; t.style.cssText = 'font-size:12.5px;font-weight:700;color:var(--t1);margin-bottom:6px'; cx.appendChild(t);
    s.forEach(function (nome) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = nome;
      b.style.cssText = 'display:block;width:100%;text-align:left;min-height:44px;margin-bottom:6px;padding:8px 12px;border-radius:11px;border:1.5px solid #15803D;background:rgba(21,128,61,.08);color:var(--t1);font-size:13px;font-weight:800;font-family:inherit;cursor:pointer;overflow-wrap:anywhere';
      b.onclick = function () { usar(linha, nome); };
      cx.appendChild(b);
    });
  }
  function emQuilo(nome) {
    try { return getProdutosPedidoOrdenados().some(function (p) { return (p.und === 'KG' || EM_KG.indexOf(Number(p.item)) >= 0) && _nomeInsumoDoProduto(p) === nome; }); } catch (e) { return false; }
  }
  function usar(linha, nome) {
    var inp = linha.querySelector('.ent-insumo'); if (!inp) return;
    inp.value = nome; window.atualizarHintEntrada(inp);
    var kg = linha.querySelector('.ent-un-btn[data-un="KG"]');
    if (kg && emQuilo(nome)) window.setUnidadeEntrada(kg, 'KG');
  }
  // Nome do FORNECEDOR escrito no campo do nome do produto na nota (31/12/2026: "VITOR" virou vínculo da couve e
  // trocava qualquer item por ela, em todas as lojas). Pura. daNota = fornecedor digitado nesta nota (basta estar
  // contido nele); conhecidos = outros fornecedores (só nome igual). "COCA COLA 350ML" é produto: tem palavra a mais.
  function pal(s) { return limpo(s).split(' ').filter(function (p) { return p && !/^(E|DE|DA|DO|DAS|DOS)$/.test(p); }); }
  function ehFornecedor(texto, daNota, conhecidos) {
    var t = pal(texto); if (!t.length) return false;
    if (/ (LTDA|EIRELI)( |$)/.test(' ' + limpo(texto))) return true;
    var f = pal(daNota); if (f.length && t.every(function (p) { return f.indexOf(p) >= 0; })) return true;
    var ch = t.slice().sort().join(' ');
    return (conhecidos || []).some(function (c) { return pal(c).sort().join(' ') === ch; });
  }
  // Fornecedores que o aparelho já conhece: os do Catálogo e os das notas lançadas.
  function conhecidos() {
    var s = {};
    try { getProdutosPedidoOrdenados().forEach(function (p) { if (p.fornecedor) s[p.fornecedor] = 1; }); } catch (e) { /* segue sem */ }
    try { Object.keys(entradasAll).forEach(function (k) { (entradasAll[k] || []).forEach(function (e) { if (e && e.fornecedor) s[e.fornecedor] = 1; }); }); } catch (e) { /* segue sem */ }
    return Object.keys(s);
  }
  function codigoEhFornecedor(texto) { return ehFornecedor(texto, (document.getElementById('entFornecedor') || {}).value || '', conhecidos()); }

  window.gnNomeItem = { ehFornecedor: ehFornecedor, codigoEhFornecedor: codigoEhFornecedor, sugerir: sugerir, desenhar: desenhar };
})();
