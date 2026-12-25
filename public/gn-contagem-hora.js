/* ── Contagem: a que horas contaram (24/12/2026) ─────────────────────────────────────────
   Pedido do dono: "Número, eles precisam ser cada vez mais precisos". A loja conta de manhã e manda
   entre 9h e 17h. A conta do estoque (gn-estoque.js) só sabia a hora do ENVIO, então a entrega
   conferida depois da contagem e antes do envio era tratada como "já contada" e virava falta.

   Na prévia de Urgência/Finalizar (Lojas › Pedido), de segunda a quarta e com 100 ou mais itens
   contados (a contagem da semana, mesma régua do Estoque), a loja responde uma vez no dia:
   "Ontem, ao fechar" ou "Hoje, às __". Vale pra todas as lojas, menos a Maglia.

   SÓ PERGUNTA: não trava, não muda o envio nem a prévia. A resposta fica no aparelho e sobe
   sozinha (na hora, ao voltar a internet e na próxima abertura). Guarda em gn_contagem_hora pela
   função gn_contagem_hora_salvar: uma linha por loja e dia, vale a última resposta. */
(function () {
  'use strict';
  var MIN_ITENS = 100, PRE = 'gn_cont_hora_', DIAS_GUARDA = 3;

  function p2(n) { return String(n).padStart(2, '0'); }
  // Relógio de Brasília, seja qual for o fuso do aparelho.
  function agoraBR(ms) { return new Date((ms == null ? Date.now() : ms) - 3 * 3600000); }
  function diaDe(d) { return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  function addDias(s, n) { var d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return diaDe(d); }
  function chave(o) { return PRE + o.loja_slug + '|' + o.dia; }
  function ler(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  // Pergunta hoje? Contagem da semana = segunda a quarta com 100+ itens (igual ao gn-estoque.js).
  function devePerguntar(o, ms) {
    var w = agoraBR(ms).getUTCDay();
    return !!(o && o.loja_slug) && String(o.loja || '').trim().toUpperCase() !== 'MAGLIA' && w >= 1 && w <= 3 && (o.contados || 0) >= MIN_ITENS;
  }
  // 'ontem' | 'HH:MM' → { em: ISO, ontem } ou { erro }
  function resolver(resp, ms) {
    var br = agoraBR(ms), hoje = diaDe(br);
    if (resp === 'ontem') return { em: addDias(hoje, -1) + 'T23:30:00-03:00', ontem: true };
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(resp || ''))) return { erro: 'Escolha a hora.' };
    var em = hoje + 'T' + resp + ':00-03:00';
    if (Date.parse(em) > (ms == null ? Date.now() : ms) + 60000) return { erro: 'Essa hora ainda não chegou.' };
    return { em: em, ontem: false };
  }
  function texto(v) { return v.ontem ? 'ontem, ao fechar' : 'hoje, às ' + String(v.em).slice(11, 16); }

  // ── Envio ──
  var _indo = {};
  function enviar(k) {
    var v = ler(k); if (!v || v.ok || _indo[k]) return Promise.resolve(false);
    if (typeof window.sbRequest !== 'function') return Promise.resolve(false);
    _indo[k] = 1;
    return Promise.resolve().then(function () {   // sbRequest (Lojas): 30 s de limite e erro se o banco recusar
      return window.sbRequest('rpc/gn_contagem_hora_salvar', { method: 'POST', body: JSON.stringify({ p_loja_slug: v.loja_slug, p_data: v.dia, p_contado_em: v.em, p_ontem: !!v.ontem, p_por: v.quem || '' }) });
    }).then(function () {
      // Trocou a resposta enquanto esta subia: a nova ainda precisa ir.
      var a = ler(k); if (a && a.em === v.em) { a.ok = 1; gravar(k, a); return true; }
      return false;
    }).catch(function () { return false; }).then(function (deu) {
      delete _indo[k];
      var a = ler(k); if (!deu && a && !a.ok && a.em !== v.em) return enviar(k);
      return deu;
    });
  }
  function pendentes() {
    var ks = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(PRE) === 0) ks.push(k); } } catch (e) {}
    var corte = addDias(diaDe(agoraBR()), -DIAS_GUARDA);
    ks.forEach(function (k) {
      if ((k.split('|')[1] || '') < corte) { try { localStorage.removeItem(k); } catch (e) {} } else enviar(k);
    });
  }

  // ── Tela ──
  function botao(attr, txt) {   // sem azul: o único botão cheio da prévia é o de confirmar
    return '<button type="button" ' + attr + ' style="flex:1 1 auto;min-height:40px;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:800;font-family:inherit;border:1px solid var(--b2,#94a3b8);background:var(--s2);color:var(--t1)">' + txt + '</button>';
  }
  function desenhar(alvo, o, mudar) {
    var v = ler(chave(o)), caixa = function (h) { return '<div id="gnHoraContagem" style="margin:12px 16px 0;border:1px solid var(--b2,rgba(0,0,0,.15));border-radius:12px;padding:10px 12px;background:var(--fill-sutil2)">' + h + '</div>'; };
    if (v && !mudar) {
      alvo.innerHTML = caixa('<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;font-size:12px;color:var(--t1)">🕘 Contagem feita <b>' + texto(v) + '</b></div>' + '<button type="button" data-h-mudar style="background:none;border:none;color:var(--t2);font-size:12px;font-weight:800;text-decoration:underline;padding:8px;min-height:38px;font-family:inherit">Mudar</button></div>');
      alvo.querySelector('[data-h-mudar]').onclick = function () { desenhar(alvo, o, true); };
      return;
    }
    alvo.innerHTML = caixa('<div style="font-size:12px;font-weight:800;color:var(--t1)">🕘 A que horas contaram o estoque?</div>'
      + '<div style="font-size:11px;color:var(--t2);line-height:1.4;margin:2px 0 8px">A hora em que contaram, não a do envio.</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' + botao('data-h-ontem', 'Ontem, ao fechar')
      + '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--t1)">Hoje, às <input type="time" data-h-hora style="min-height:40px;width:104px;border:1px solid var(--b2,#94a3b8);border-radius:10px;padding:6px 8px;font-size:16px;font-family:inherit;background:var(--s2);color:var(--t1)"></label>'
      + botao('data-h-ok', 'Gravar a hora') + '</div><div data-h-erro style="font-size:11px;color:var(--txt-red,#b91c1c);font-weight:700;margin-top:6px;display:none"></div>');
    var responder = function (resp) {
      var x = resolver(resp), er = alvo.querySelector('[data-h-erro]');
      if (x.erro) { er.textContent = x.erro; er.style.display = 'block'; return; }
      gravar(chave(o), { loja_slug: o.loja_slug, dia: o.dia, em: x.em, ontem: x.ontem, quem: o.quem || '' });
      desenhar(alvo, o); enviar(chave(o));
    };
    alvo.querySelector('[data-h-ontem]').onclick = function () { responder('ontem'); };
    alvo.querySelector('[data-h-ok]').onclick = function () { responder(alvo.querySelector('[data-h-hora]').value); };
  }
  // A pergunta deixa a prévia mais alta que um celular pequeno: a caixa rola e os botões ficam presos
  // embaixo (igual ao aviso do gn-contagem-teto.js).
  function caber(alvo) {
    var cx = alvo.parentElement, pe = cx && cx.lastElementChild; if (!pe || pe === alvo) return;
    cx.style.maxHeight = '96vh'; cx.style.overflowY = 'auto';
    Array.prototype.forEach.call(cx.children, function (f) { f.style.flexShrink = '0'; });
    pe.style.position = 'sticky'; pe.style.bottom = '0'; pe.style.background = 'var(--s2)'; pe.style.zIndex = '1';
  }
  function montar(alvo, o) {
    try {
      if (!alvo || !devePerguntar(o)) return false;
      o.dia = diaDe(agoraBR()); desenhar(alvo, o); caber(alvo); return true;
    } catch (e) { try { alvo.innerHTML = ''; } catch (x) {} return false; }
  }

  window.gnContagemHora = { montar: montar, resolver: resolver, devePerguntar: devePerguntar, texto: texto, enviar: enviar, pendentes: pendentes, MIN_ITENS: MIN_ITENS };
  window.addEventListener('online', function () { setTimeout(pendentes, 1500); });
  window.addEventListener('load', function () { setTimeout(pendentes, 4000); });
})();
