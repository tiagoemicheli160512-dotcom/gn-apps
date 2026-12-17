/* Só na prévia: deixa os exemplos parecidos com um dia normal (2 lojas com trava, não 11).
   Sem banco, a prévia achava que nenhuma loja lançou salário/carne e travava todas. */
(function () {
  var orig = window._computePendenciasEssenciais;
  if (typeof orig !== 'function') return;
  window._computePendenciasEssenciais = function () {
    var r = {};
    try { orig.apply(this, arguments); } catch (e) {}
    var ks = (typeof LOJAS_LISTA !== 'undefined' ? LOJAS_LISTA : []);
    var pe = ks.filter(function (k) { return /PEDREIRA/i.test(k); })[0], cx = ks.filter(function (k) { return /CAXIAS/i.test(k); })[0];
    if (pe) r[pe] = [{ chave: 'nf', emoji: '🧾', label: 'Nota Fiscal' }];
    if (cx) r[cx] = [{ chave: 'carnes', emoji: '🥩', label: 'Contagem de carne de ontem incompleta' }];
    return r;
  };
})();
