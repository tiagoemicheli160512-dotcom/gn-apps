/* Prévia — troca de modelo (v0: só o atual). */
(function () {
  var bar = document.createElement('div');
  bar.id = 'previa-faixa';
  bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#111;color:#fff;font:600 12px system-ui;padding:8px;text-align:center';
  bar.textContent = 'PRÉVIA — dados de exemplo, nada é gravado';
  document.body.appendChild(bar);
})();
