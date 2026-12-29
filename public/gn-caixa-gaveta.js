/* ── Caixa: sobra ou falta de dinheiro na gaveta ─────────────────────────────────────────
   Pedido do Tiago (29/12/2026): "quando tiver alguma sobra muito grande ou uma falta aparecer alertando
   sobre isso para conferir se é isso mesmo". Ao fechar, diferença a partir de REGRA.limite pergunta, mostra
   onde pode estar o erro e pede o motivo. NÃO TRAVA: com o motivo escrito, o caixa fecha.
   Conta (a mesma da tela "Diferença de Caixa"): valor encontrado − (dinheiro lançado − saídas).
   Positivo = sobra. Grava dif_caixa e dif_motivo em gn_caixa_fechamento; quem lê é o gn-painel-gaveta.js.
   O limite saiu dos 604 caixas de 01/11 a 28/12/2026: 586 até R$ 5, 10 acima de R$ 20.
   Maglia fora (não citada). Teste: tests/e2e/e2e_caixa_gaveta.js. */
(function () {
  'use strict';
  var REGRA = { limite: 20, fora: ['MAGLIA'], minimo: 5 };
  function r2(v) { return Math.round((Number(v) || 0) * 100) / 100; }
  function brl(v) { return 'R$ ' + Math.abs(r2(v)).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dif(d) { return r2(r2(d.encontrado) - (r2(d.dinheiro) - r2(d.saidas))); }
  function vale(loja, v) { return REGRA.fora.indexOf(loja) < 0 && Math.abs(v) >= REGRA.limite; }

  /* Onde pode estar o erro (pura). d = { app: {bandeira: lançado}, sis: {bandeira: do sistema}, lista: [{nome, valor}] das saídas,
     dinheiros: [valor] }. Nova América, 28/12/2026: sobravam R$ 168,56; o Dinheiro tinha R$ 163,88 a menos que o
     sistema e o Visa Débito R$ 163,82 a mais. O total batia, porque um erro cobria o outro. */
  function pistas(v, d) {
    var out = [], app = d.app || {}, sis = d.sis || {}, perto = function (a, b, tol) { return Math.abs(a - b) <= tol; };
    if (sis.Dinheiro != null) {
      var falta = r2(sis.Dinheiro - (app.Dinheiro || 0));      // positivo = o app tem menos dinheiro que o sistema
      if (Math.abs(falta) >= 1 && Math.abs(v - falta) <= Math.abs(v) / 2) {
        var par = Object.keys(sis).filter(function (k) { return k !== 'Dinheiro' && sis[k] != null; })
          .map(function (k) { return { k: k, v: r2((app[k] || 0) - sis[k]) }; })
          .filter(function (x) { return perto(x.v, falta, Math.max(1, Math.abs(falta) * 0.03)); })
          .sort(function (a, b) { return Math.abs(a.v - falta) - Math.abs(b.v - falta); })[0];
        out.push('No sistema o Dinheiro é ' + brl(sis.Dinheiro) + ' e aqui foi lançado ' + brl(app.Dinheiro || 0) + ': ' + brl(falta) + (falta > 0 ? ' a menos.' : ' a mais.') +
          (par ? ' Em ' + par.k + ' tem ' + brl(par.v) + (par.v > 0 ? ' a mais. Veja se uma venda em dinheiro foi lançada como ' + par.k + '.' : ' a menos. Veja se uma venda em ' + par.k + ' foi lançada como Dinheiro.') : ''));
      }
    }
    if (!out.length) {
      if (v > 0) (d.lista || []).filter(function (s) { return perto(r2(s.valor), v, 1); }).slice(0, 1).forEach(function (s) {
        out.push('A saída "' + (s.nome || 'sem nome') + '", de ' + brl(s.valor) + ', é desse valor. O dinheiro dela saiu mesmo da gaveta?'); });
      else (d.dinheiros || []).filter(function (x) { return perto(r2(x), -v, 1); }).slice(0, 1).forEach(function (x) {
        out.push('Tem um lançamento em Dinheiro de ' + brl(x) + ', que é esse valor. Foi mesmo em dinheiro, e uma vez só?'); });
    }
    if (!out.length) out.push(v > 0 ? 'Confira: vale ou despesa lançada sem o dinheiro ter saído, venda em dinheiro que não foi lançada, e se o fundo entrou na contagem.'
      : 'Confira: vale, despesa ou sangria que não foi lançada, troco errado, e venda em outra bandeira lançada como Dinheiro.');
    return out;
  }

  // Devolve { valor, motivo } para gravar, ou null = a pessoa quer voltar e conferir.
  function perguntar(loja, d) {
    var v = dif(d);
    if (!vale(loja, v)) return Promise.resolve({ valor: v, motivo: null });
    return new Promise(function (ok) {
      var velho = document.getElementById('cxGaveta'); if (velho) velho.remove();
      var o = document.createElement('div'); o.id = 'cxGaveta'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'cxg-t');
      o.style.cssText = 'position:fixed;inset:0;z-index:215;background:rgba(0,0,0,.7);display:flex;align-items:flex-end;justify-content:center';
      var bt = 'display:block;width:100%;min-height:48px;border-radius:24px;padding:10px 14px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;margin-top:10px;';
      var ln = function (a, b, f) { return '<div style="display:flex;justify-content:space-between;gap:12px;padding:5px 0;' + (f ? 'font-weight:800;border-top:1px solid var(--linha);margin-top:3px;padding-top:8px' : '') + '"><span>' + a + '</span><span style="white-space:nowrap">' + b + '</span></div>'; };
      o.innerHTML = '<div style="background:var(--graf);color:var(--txt);width:100%;max-width:520px;max-height:92vh;overflow-y:auto;box-sizing:border-box;border-radius:18px 18px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom));font-size:14.5px;line-height:1.45">' +
        '<div id="cxg-t" style="font-size:19px;font-weight:800;line-height:1.3">Está ' + (v > 0 ? 'sobrando' : 'faltando') + ' <span style="white-space:nowrap">' + brl(v) + '</span> em dinheiro. É isso mesmo?</div>' +
        '<div style="background:var(--graf2);border:1px solid var(--linha);border-radius:12px;padding:8px 13px;margin:12px 0">' +
          ln('Dinheiro lançado', brl(d.dinheiro)) + ln('Saídas', '− ' + brl(d.saidas)) + ln('Devia ter', (r2(d.dinheiro) - r2(d.saidas) < 0 ? '− ' : '') + brl(r2(d.dinheiro) - r2(d.saidas))) + ln('Foi contado', brl(d.encontrado), true) + '</div>' +
        pistas(v, d).map(function (t) { return '<div class="cxg-pista" style="border:1px solid var(--laranja);border-radius:12px;padding:10px 13px;margin-bottom:10px;overflow-wrap:anywhere">' + esc(t).replace(/R\$ /g, 'R$$&nbsp;') + '</div>'; }).join('') +
        '<button type="button" data-g="voltar" style="' + bt + 'background:var(--laranja);border:0;color:#fff">Voltar e conferir</button>' +
        '<label for="cxg-m" style="display:block;font-weight:700;margin:18px 0 6px">Já conferiu? Escreva o motivo para fechar assim</label>' +
        '<textarea id="cxg-m" rows="2" maxlength="200" style="width:100%;box-sizing:border-box;border-radius:12px;border:1px solid var(--linha);background:var(--graf2);color:var(--txt);padding:11px;font:inherit;font-size:16px"></textarea>' +
        '<div id="cxg-e" role="alert" style="color:var(--erro);font-weight:700;min-height:20px;margin-top:4px"></div>' +
        '<button type="button" data-g="fechar" style="' + bt + 'margin-top:2px;background:transparent;border:1px solid var(--linha);color:var(--txt)">Fechar o caixa com essa diferença</button></div>';
      var fim = function (r) { document.removeEventListener('keydown', esq); o.remove(); ok(r); };
      var esq = function (e) { if (e.key === 'Escape') fim(null); };
      o.addEventListener('click', function (e) {
        var b = e.target.closest('[data-g]'); if (!b) return;
        if (b.getAttribute('data-g') === 'voltar') return fim(null);
        var m = document.getElementById('cxg-m'), t = m.value.trim().replace(/\s+/g, ' ');
        if (t.replace(/[^A-Za-zÀ-ÿ]/g, '').length < REGRA.minimo) { document.getElementById('cxg-e').textContent = 'Escreva o motivo da diferença.'; m.focus(); return; }
        fim({ valor: v, motivo: t });
      });
      document.addEventListener('keydown', esq);
      document.body.appendChild(o);
    });
  }
  window.gnCaixaGaveta = { REGRA: REGRA, dif: dif, vale: vale, pistas: pistas, perguntar: perguntar };
})();
