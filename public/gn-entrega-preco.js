/* ── Entrega: preço da nota (29/12/2026) ─────────────────────────────────────────────────
   Pedido do dono: o estoquista põe o preço do quilo que veio na nota e a conta sai em cima dele. Antes só
   havia o total da linha, já preenchido com o preço do pedido: a tilápia da Nova América entrou a R$ 38,90 com
   a nota a R$ 37,90, e em 97 recebimentos desde novembro a quantidade mudou e o total ficou parado.

   Lojas › Entrega: três campos ligados (quantidade, preço da nota, total). Vale o que a pessoa digitou:
     · mudou a quantidade ou o preço → o total acompanha;
     · digitou o total da nota → o preço é que se ajusta, e mudar a quantidade depois não apaga o total.
   O que se grava é o de sempre: o pedido em gn_provisoes.valor_previsto e o que chegou em
   gn_recebimentos.valor_recebido. O CATÁLOGO NUNCA MUDA SOZINHO. Só avisa; as travas de preço e de
   quantidade absurdos continuam no Confirmar (gn-lojas.html).

   Painel › Estoque › 💵 Preço da nota: item que chegou com preço diferente do Catálogo de hoje. Só leitura;
   acertou o Catálogo, sai da lista sozinho. Sem este arquivo, a Entrega é a de antes. Maglia fora. */
(function () {
  'use strict';
  var FORA = 3;            // mesma faixa de _epPrecoAbsurdo
  var TOL = 0.005;         // meio por cento: abaixo disso é arredondamento
  var FAIXA = [0.5, 2];    // Painel: fora disso é unidade × caixa, não preço
  var DIAS = [14, 30];
  var MIN_PCT = 2, MIN_VALOR = 50, TOPO = 10;   // Painel: menos que isso vai recolhido, em "diferença pequena"
  var UND = { KG: ['kg', 'kg'], CX: ['caixa', 'caixas'], UND: ['unidade', 'unidades'], PCT: ['pacote', 'pacotes'], SC: ['saco', 'sacos'], PT: ['pote', 'potes'], BB: ['balde', 'baldes'], FD: ['fardo', 'fardos'], RL: ['rolo', 'rolos'] };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  // "37,90" · "37.90" · "1.516,00" · "R$ 38,9". Vazio ou texto = 0.
  function ler(t) {
    t = String(t == null ? '' : t).replace(/R\$|\s/g, '');
    if (/^\d{1,3}(\.\d{3})+,\d*$/.test(t)) t = t.replace(/\./g, '');
    t = t.replace(',', '.');
    return /^(\d+\.?\d*|\.\d+)$/.test(t) ? parseFloat(t) : 0;
  }
  function r2(v) { return Math.round(v * 100 + 1e-6) / 100; }
  function br(v) { return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 4 : 2 }); }
  function campo(v) { return v > 0 ? br(v).replace(/\./g, '') : ''; }
  function und(u) { return (UND[String(u || '').toUpperCase()] || [String(u || 'unidade').toLowerCase()])[0]; }
  function por(u, cx) { return 'por ' + und(u) + (cx > 1 && String(u).toUpperCase() === 'CX' ? ' com ' + cx.toLocaleString('pt-BR') : ''); }

  // Pura: o que dizer do preço. null = igual ao pedido, ou sem preço no pedido pra comparar.
  function avaliar(o) {
    var p = o.preco, ped = o.pedido;
    if (!(p > 0)) return { tipo: 'falta', txt: 'Digite o preço que está na nota, como 37,90.' };
    if (!(ped > 0) || Math.abs(p / ped - 1) < TOL) return null;
    if (o.cx > 1 && p < ped / FORA && Math.abs(p * o.cx / ped - 1) < 0.7) {
      var cheio = r2(p * o.cx);
      return { tipo: 'unidade', usar: cheio, txt: 'R$ ' + br(p) + ' parece o preço de uma unidade. Aqui vai o preço da caixa com ' + o.cx + '.' };
    }
    if (p > ped * FORA || p < ped / FORA) return { tipo: 'longe', txt: 'O pedido é R$ ' + br(ped) + ' ' + por(o.und, o.cx) + '. Confira a vírgula, e se este é o preço ' + por(o.und, o.cx) + '.' };
    var d = p - ped;
    return { tipo: d > 0 ? 'caro' : 'barato', txt: 'R$ ' + br(Math.abs(d)) + ' mais ' + (d > 0 ? 'caro' : 'barato') + ' ' + por(o.und, o.cx) + ' que no pedido (R$ ' + br(ped) + ').' + (o.qtd > 0 ? ' No total: R$ ' + br(r2(Math.abs(d) * o.qtd)) + '.' : '') };
  }
  // Pura: o item sozinho deu mais que a nota inteira. É a conferência do peso, porque o total agora acompanha.
  function passaDaNota(total, nota) { return nota > 0 && total > nota * 1.15 + 5; }

  // ── Lojas › Entrega ────────────────────────────────────────────────────────────────────
  var S = {};   // id → { m: 'p' (vale o preço) | 't' (vale o total), pre: a pessoa mexeu no preço }
  function $(id) { return document.getElementById(id); }
  function info(id) {
    var e = $('ep_pre_' + id); if (!e) return null;
    return { el: e, pedido: +e.dataset.p || 0, und: e.dataset.u, cx: +e.dataset.cx || 0 };
  }
  // Preço que vale na conta: o do pedido entra inteiro (1.000 ÷ 3), não arredondado como aparece.
  function preco(id, i) { return S[id] && S[id].pre ? ler(i.el.value) : i.pedido; }

  function campoHtml(prov) {
    var c = prov.gn_catalogo || {}, q = parseFloat(prov.qtd_prevista) || 0, v = parseFloat(prov.valor_previsto) || 0;
    if (prov.loja_slug === 'maglia' || !(q > 0) || !(v > 0)) return '';
    var p = v / q, cx = Number(c.und_por_caixa) || 0, id = esc(prov.id);
    return '<div><label for="ep_pre_' + id + '" style="font-size:9px;color:var(--t3);font-weight:700;text-transform:uppercase;display:block;margin-bottom:3px">Preço da nota (R$ ' + esc(por(c.und, cx)) + ')</label>'
      + '<input id="ep_pre_' + id + '" type="text" inputmode="decimal" autocomplete="off" value="' + campo(p) + '" data-p="' + p + '" data-u="' + esc(c.und || '') + '" data-cx="' + cx + '" placeholder="0,00" '
      + 'style="width:100%;background:var(--s2);border:1.5px solid #059669;border-radius:8px;color:var(--t2);padding:7px 8px;font-size:13px;box-sizing:border-box"/></div>';
  }
  function avisoHtml(prov) {
    var f = String(prov.fornecedor_entregue || prov.fornecedor || '');
    return '<div id="ep_prav_' + esc(prov.id) + '" class="ep-preco-aviso" aria-live="polite"></div>'
      + (/COCA|AMBEV/i.test(f) ? '<div class="ep-preco-imposto" style="font-size:10.5px;color:var(--t3);margin:-4px 0 10px;line-height:1.4">Nota com imposto separado: digite o total do item já com o imposto.</div>' : '');
  }
  function pintar(id) {
    var i = info(id), a = $('ep_prav_' + id), q = $('ep_qtd_' + id); if (!i || !a) return;
    var st = S[id], r = st && avaliar({ preco: st.m === 't' && ler(q && q.value) > 0 ? ler(($('ep_val_' + id) || {}).value) / ler(q.value) : preco(id, i), pedido: i.pedido, qtd: ler(q && q.value), und: i.und, cx: i.cx });
    if (!r) { a.innerHTML = ''; a.removeAttribute('data-tipo'); return; }
    var bom = r.tipo === 'barato';
    a.setAttribute('data-tipo', r.tipo);
    a.innerHTML = '<div style="font-size:12px;line-height:1.45;font-weight:600;border-radius:10px;padding:8px 10px;margin-bottom:10px;color:' + (bom ? 'var(--txt-green)' : 'var(--txt-amber)') + ';background:' + (bom ? 'rgba(22,163,74,.09)' : 'rgba(217,119,6,.09)') + '">' + esc(r.txt)
      + (r.usar ? '<button type="button" data-ep-usar="' + esc(id) + '" data-v="' + r.usar + '" style="display:block;width:100%;margin-top:8px;background:#B45309;border:none;border-radius:10px;padding:10px;color:#fff;font-weight:800;font-size:13px">Usar R$ ' + br(r.usar) + ' na caixa</button>' : '') + '</div>';
  }
  function mexeu(id, qual) {
    var i = info(id); if (!i) return;
    var st = S[id] = S[id] || { m: 'p', pre: false }, q = $('ep_qtd_' + id), t = $('ep_val_' + id); if (!q || !t) return;
    if (qual === 'pre') { st.m = 'p'; st.pre = true; } else if (qual === 'val') { st.m = 't'; st.pre = true; }
    var qt = ler(q.value);
    if (st.m === 't') { if (qt > 0) i.el.value = campo(ler(t.value) / qt); }
    else { var p = preco(id, i); t.value = p > 0 && q.value !== '' ? String(r2(qt * p)) : ''; }
    pintar(id);
  }
  // A lista foi redesenhada e os campos digitados já voltaram: refaz só os avisos.
  function ajustar() { Object.keys(S).forEach(pintar); }
  // Linha do "tem certeza". '' = preço igual ao do pedido.
  function linhaConfirmar(prov, qtd, valor) {
    var qp = parseFloat(prov.qtd_prevista) || 0, vp = parseFloat(prov.valor_previsto) || 0, c = prov.gn_catalogo || {};
    if (!(qtd > 0) || !(qp > 0) || !(vp > 0) || prov.loja_slug === 'maglia') return '';
    if (!(valor > 0)) return '\n⚠️ Sem preço: vai ficar registrado com valor zero.';
    if ( Math.abs(valor / qtd / (vp / qp) - 1) < TOL) return '';
    return '\nPreço: R$ ' + br(valor / qtd) + ' ' + por(c.und, Number(c.und_por_caixa) || 0) + ' (pedido R$ ' + br(vp / qp) + ')';
  }
  document.addEventListener('input', function (ev) {
    var m = /^ep_(qtd|pre|val)_(.+)$/.exec((ev.target && ev.target.id) || ''); if (m) mexeu(m[2], m[1]);
  });
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('[data-ep-usar]'); if (!b) return;
    var id = b.getAttribute('data-ep-usar'), i = info(id); if (!i) return;
    i.el.value = campo(+b.getAttribute('data-v')); mexeu(id, 'pre');
  });

  // ── Painel › Estoque › 💵 Preço da nota ─────────────────────────────────────────────────
  function mediana(a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; }
  // Pura. recs: { loja, cat, produto, und, cx, forn, custo, qtd, valor, prev, valorPrev, ts }
  // Só entra na conta quem chegou diferente do pedido: confirmar sem mexer não diz que o preço está certo.
  function montar(recs) {
    var itens = {}, lojas = {}, fora = 0;
    recs.forEach(function (r) {
      if (!(r.qtd > 0) || !(r.valor > 0) || !(r.prev > 0) || !(r.valorPrev > 0)) return;
      var p = r.valor / r.qtd, ped = r.valorPrev / r.prev, l = lojas[r.loja] = lojas[r.loja] || { n: 0, mudou: 0 };
      l.n++; if (Math.abs(p / ped - 1) < TOL) return; l.mudou++;
      if (!(r.custo > 0)) return;
      if (p / r.custo < FAIXA[0] || p / r.custo > FAIXA[1]) { fora++; return; }
      var it = itens[r.cat] = itens[r.cat] || { cat: r.cat, produto: r.produto, und: r.und, cx: r.cx, forn: r.forn, custo: r.custo, ult: {}, qtd: 0 };
      it.qtd += r.qtd;
      if (!it.ult[r.loja] || it.ult[r.loja].ts < r.ts) it.ult[r.loja] = { ts: r.ts, p: p };
    });
    var lista = Object.keys(itens).map(function (k) {
      var it = itens[k], ls = Object.keys(it.ult), ps = ls.map(function (l) { return it.ult[l].p; });
      it.lojas = ls.sort(); it.preco = mediana(ps); it.min = Math.min.apply(null, ps); it.max = Math.max.apply(null, ps);
      it.pct = (it.preco / it.custo - 1) * 100; it.valor = Math.abs(it.preco - it.custo) * it.qtd; return it;
    }).filter(function (it) { return Math.abs(it.pct) >= TOL * 100; }).sort(function (a, b) { return b.valor - a.valor; });
    var vale = function (i) { return Math.abs(i.pct) >= MIN_PCT || i.valor >= MIN_VALOR; };
    return { varias: lista.filter(function (i) { return i.lojas.length > 1 && vale(i); }), pouco: lista.filter(function (i) { return i.lojas.length > 1 && !vale(i); }), uma: lista.filter(function (i) { return i.lojas.length === 1; }), lojas: lojas, fora: fora };
  }
  function texto(R, dias) {
    return 'Oi! Estes itens chegaram com preço diferente do Catálogo nos últimos ' + dias + ' dias:\n\n'
      + R.varias.slice(0, 40).map(function (i) { return '• ' + String(i.produto).trim() + ' (' + i.forn + '): Catálogo R$ ' + br(i.custo) + ', nota R$ ' + br(i.preco); }).join('\n')
      + '\n\nPodem conferir com o fornecedor e acertar no Catálogo o que for preço novo?';
  }
  function carregar(dias, K) {
    var H = { apikey: K, Authorization: 'Bearer ' + K }, desde = new Date(Date.now() - dias * 864e5).toISOString();
    var ls = (window.GN_LOJAS || []).filter(function (l) { return l.lojaSlug && l.userKey !== 'MAGLIA' && !l.inativa; }), nome = {};
    ls.forEach(function (l) { nome[l.lojaSlug] = l.display; });
    var pag = function (de, acc) {
      return fetch('https://ncxttwvpafajnilpjbol.supabase.co/rest/v1/gn_recebimentos?select=id,qtd_recebida,valor_recebido,validado_em,gn_provisoes!inner(loja_slug,catalogo_id,fornecedor,qtd_prevista,valor_previsto,gn_catalogo(produto,und,und_por_caixa,custo))&qtd_recebida=gt.0&validado_em=gte.' + desde + '&order=id.asc&limit=1000&offset=' + de, { headers: H })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (r) { acc = acc.concat(r); return r.length === 1000 ? pag(de + 1000, acc) : acc; });
    };
    return pag(0, []).then(function (rows) {
      var R = montar(rows.filter(function (r) { return r.gn_provisoes && r.gn_provisoes.gn_catalogo && nome[r.gn_provisoes.loja_slug]; }).map(function (r) {
        var p = r.gn_provisoes, c = p.gn_catalogo;
        return { loja: p.loja_slug, cat: p.catalogo_id, produto: c.produto, und: c.und, cx: Number(c.und_por_caixa) || 0, forn: p.fornecedor || '', custo: +c.custo || 0, qtd: +r.qtd_recebida || 0, valor: +r.valor_recebido || 0, prev: +p.qtd_prevista || 0, valorPrev: +p.valor_previsto || 0, ts: Date.parse(r.validado_em) };
      }));
      R.nome = nome; return R;
    });
  }
  function cartao(i, R, C) {
    var cor = i.pct > 0 ? C.warn : C.ok, pc = Math.abs(i.pct).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    var var_ = i.max / i.min - 1 > 0.02 ? ' Variou de R$ ' + br(i.min) + ' a R$ ' + br(i.max) + ' entre as lojas.' : '';
    return '<div class="epp-item" data-cat="' + esc(i.cat) + '" style="border:1px solid ' + C.b1 + ';border-radius:10px;padding:9px 11px;margin-bottom:7px;font-size:12px;line-height:1.5;color:' + C.t2 + '">'
      + '<div style="font-weight:800;color:' + C.t1 + '">' + esc(i.produto) + '</div><div style="font-size:11px;color:' + C.mut + '">' + esc(i.forn) + ' · ' + esc(por(i.und, i.cx)) + '</div>'
      + '<div style="font-size:15px;font-weight:800;color:' + C.t1 + ';margin:2px 0">R$ ' + br(i.custo) + ' → <span style="color:' + cor + '">R$ ' + br(i.preco) + '</span></div>'
      + (i.pct > 0 ? 'Subiu ' : 'Baixou ') + pc + '%. ' + esc(i.lojas.map(function (l) { return R.nome[l] || l; }).join(', ')) + '.' + var_ + '</div>';
  }
  function desenhar(el, R, dias, C) {
    var h = '<div style="font-size:11.5px;color:' + C.mut + ';margin-bottom:8px;line-height:1.45">Preço que as lojas digitaram da nota contra o preço de hoje do Catálogo. Pode ser aumento do fornecedor ou Catálogo desatualizado. Os que mais pesam em dinheiro vêm primeiro. Acertou o Catálogo, o item sai daqui.</div><div style="margin-bottom:10px">'
      + DIAS.map(function (d) { return '<button type="button" data-epp-dias="' + d + '" style="border:1px solid ' + (d === dias ? 'var(--accent,#2563eb)' : C.b1) + ';background:' + (d === dias ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (d === dias ? '#fff' : C.t2) + ';border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer">' + d + ' dias</button>'; }).join(' ') + '</div>';
    if (!R) { el.innerHTML = h + '<div style="font-size:12px;color:' + C.mut + '">Carregando…</div>'; return; }
    if (R.erro) { el.innerHTML = h + '<div style="font-size:12px;color:' + C.bad + '">Não deu pra carregar agora. Toque no período pra tentar de novo.</div>'; return; }
    var cartoes = function (l) { return l.map(function (i) { return cartao(i, R, C); }).join(''); };
    var recolhe = function (cl, t, l) { return l.length ? '<details class="' + cl + '" style="margin-top:8px"><summary style="cursor:pointer;font-size:12.5px;font-weight:800;color:' + C.t1 + ';padding:8px 0">' + t + ' (' + l.length + ')</summary>' + cartoes(l) + '</details>' : ''; };
    var sec = function (t, l) { return l.length ? '<div style="font-size:13px;font-weight:800;color:' + C.t1 + ';margin:12px 0 6px">' + t + ' (' + l.length + ')</div>' + cartoes(l.slice(0, TOPO)) + recolhe('epp-mais', 'Ver os outros', l.slice(TOPO)) : ''; };
    var sobe = R.varias.filter(function (i) { return i.pct > 0; }), desce = R.varias.filter(function (i) { return i.pct < 0; });
    if (R.varias.length) h += '<button type="button" data-epp-wpp style="width:100%;border:none;background:#16A34A;color:#fff;border-radius:12px;padding:11px;font-size:13px;font-weight:800;cursor:pointer">Mandar a lista para o Compras no WhatsApp</button>' + sec('Chegou mais caro', sobe) + sec('Chegou mais barato', desce);
    else h += '<div style="font-size:12px;color:' + C.ok + ';font-weight:700">✓ Nenhum preço diferente em duas lojas ou mais.</div>';
    h += recolhe('epp-uma', 'Só uma loja digitou diferente', R.uma) + recolhe('epp-pouco', 'Diferença pequena', R.pouco);
    if (R.fora) h += '<div class="epp-fora" style="font-size:11px;color:' + C.mut + ';margin-top:8px">' + R.fora + ' recebimento' + (R.fora > 1 ? 's' : '') + ' com preço menor que a metade ou maior que o dobro do Catálogo ficaram fora: costuma ser caixa no lugar de unidade.</div>';
    var ks = Object.keys(R.nome).filter(function (l) { return R.lojas[l]; }).sort(function (a, b) { return R.lojas[a].mudou / R.lojas[a].n - R.lojas[b].mudou / R.lojas[b].n; });
    if (ks.length) h += '<div class="epp-lojas" style="margin-top:16px"><div style="font-size:13px;font-weight:800;color:' + C.t1 + '">Quem digita o preço da nota</div><div style="font-size:11px;color:' + C.mut + ';margin:2px 0 6px;line-height:1.45">Itens confirmados com preço diferente do pedido. Loja perto de zero, com muitas entregas, provavelmente só confirma o que já vem preenchido.</div>'
      + ks.map(function (k) { var o = R.lojas[k]; return '<div data-loja="' + esc(k) + '" style="display:flex;justify-content:space-between;gap:10px;font-size:12.5px;padding:6px 0;border-bottom:1px solid ' + C.b1 + ';color:' + C.t2 + '"><span>' + esc(R.nome[k]) + '</span><b>' + o.mudou + ' de ' + o.n + ' (' + Math.round(o.mudou / o.n * 100) + '%)</b></div>'; }).join('') + '</div>';
    el.innerHTML = h;
  }
  function painel(el, opts) {
    var C = opts.cores, st = el._epp = { dias: DIAS[0] };
    var ligar = function (R) {
      el.querySelectorAll('[data-epp-dias]').forEach(function (b) { b.onclick = function () { st.dias = +b.getAttribute('data-epp-dias'); ir(); }; });
      var w = el.querySelector('[data-epp-wpp]'); if (w) w.onclick = function () { window.open('https://wa.me/?text=' + encodeURIComponent(texto(R, st.dias)), '_blank'); };
    };
    var ir = function () {
      var d = st.dias; desenhar(el, null, d, C);
      return carregar(d, opts.chave).catch(function (e) { window.gnLogError && window.gnLogError('estoque:precoNota', e); return { erro: true }; })
        .then(function (R) { if (st.dias !== d || el._epp !== st) return; desenhar(el, R, d, C); ligar(R); });
    };
    return ir();
  }

  window.gnEntregaPreco = { ler: ler, avaliar: avaliar, passaDaNota: passaDaNota, campoHtml: campoHtml, avisoHtml: avisoHtml, linhaConfirmar: linhaConfirmar, ajustar: ajustar, montar: montar, texto: texto, painel: painel };
})();
