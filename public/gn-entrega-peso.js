/* ── Entrega: peso × valor, nota repetida e Entrega × Nota (24/12/2026) ──────────────────
   Pedido do dono: "Número, eles precisam ser cada vez mais precisos". Medido nas semanas de
   30/11 a 14/12 (8 lojas do Rio): quase metade da falta do estoque era peso ou quantidade
   digitados errado na Entrega, não perda. Casos: Norte Shopping, carne de sol, 320 kg +
   220,4 kg na mesma nota de 96,9 kg; Bangu, 199,3 kg confirmados duas vezes em 13 segundos.

   A regra mora aqui e serve aos dois lados, pra não divergir:
     · Lojas › Entrega (gn-lojas.html): SÓ AVISO na hora de confirmar. OK confirma assim mesmo. Na
       nota repetida (27/12/2026) a loja escolhe: é a mesma mercadoria (não soma) ou chegou mais.
     · Painel › Estoque › 🧾 Entrega × Nota: lista do que ficou diferente. Só leitura.

   1. PESO × VALOR (as 5 compradas em KG): valor ÷ peso a mais de 15% do preço da rede E do
      pedido. Desde 01/11: 11 de 290 recebimentos, todos com peso ou valor trocado.
   2. NOTA REPETIDA: mesma loja, item e número de nota já confirmado há até 14 dias. Uma nota com
      dois pedidos do mesmo item é normal, então só avisa quando a quantidade não é a do pedido;
      nas carnes, também quando a outra confirmação foi noutro dia (menos o restante de parcial).
      Nos outros itens a quantidade tem que ser a MESMA (número de nota inventado se repete).
   3. UNIDADES NO LUGAR DE CAIXAS (25/12/2026): item em caixa conferido em número redondo de caixas
      (24, 48…) e 3× ou mais do que foi pedido. Stella Pure Gold: pedido 1 CX, conferido 24, e o
      estoque ganhava 576 garrafas. Desde 01/09: 2 recebimentos, os dois errados.
   Se este arquivo não carregar, a Entrega confirma como antes. Maglia fora. */
(function () {
  'use strict';
  var ITENS = {
    207: { nome: 'Carne de sol', re: /^COXAO MOLE|^CARNE DE SOL/ },
    209: { nome: 'Carne seca', re: /^COXAO DURO|^CARNE SECA/ },
    392: { nome: 'Picanha', re: /^PICANHA/ },
    237: { nome: 'Camarão', re: /^CAMARAO (LIMPO|SEM CABECA)/ },
    202: { nome: 'Queijo coalho', re: /^(Q\.?|QUEIJO)\s*COALHO/ },
  };
  var TOL_PRECO = 1.15, DIAS_REPETIDA = 14, HORAS_MESMA_ENTREGA = 20, TOL_QTD = 0.02;
  var DIF_PCT = 0.05, DIF_KG = 2;   // Entrega × Nota: menos que isso é balança
  var DIAS_NOTA = 5;

  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
  function chave(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase(); }
  function itemDoCatalogo(c) { var id = c && Number(c.origem_item_id || c.item_id); return ITENS[id] ? id : null; }
  function itemDaNota(nome) { var n = chave(nome); return Number(Object.keys(ITENS).find(function (k) { return ITENS[k].re.test(n); })) || null; }
  // Mesma regra de _nfNumTokens (Lojas), gnNfSemana.tokens e gn_nf_tokens (banco).
  function tokens(txt) {
    var out = [];
    String(txt || '').split(/[^0-9.,\s]+/).forEach(function (seg) {
      var p = seg.split(/[.,\s]+/).filter(Boolean);
      (p.length > 1 && p.every(function (x) { return x.length >= 4; }) ? p : [p.join('')]).forEach(function (n) { var t = n.replace(/^0+/, ''); if (t.length >= 3) out.push(t); });
    });
    return out;
  }

  // refs = preços por kg conhecidos (rede, pedido). null = bate com algum, ou sem como conferir.
  function pesoValor(qtd, valor, refs) {
    refs = (refs || []).map(num).filter(function (x) { return x > 0; });
    if (!(qtd > 0) || !(valor > 0) || !refs.length) return null;
    var pu = valor / qtd, longe = function (r) { return Math.max(pu / r, r / pu); };
    var ref = refs.slice().sort(function (a, b) { return longe(a) - longe(b); })[0];
    if (longe(ref) <= TOL_PRECO) return null;
    return { pu: pu, ref: ref, pesoPeloValor: valor / ref, valorPeloPeso: qtd * ref };
  }

  // Pediu em caixa e digitou as unidades. null = normal, ou sem como conferir.
  function unidadePorCaixa(qtd, prev, porCaixa) {
    qtd = num(qtd); prev = num(prev); porCaixa = num(porCaixa);
    if (!(porCaixa >= 4) || !(prev > 0) || !(qtd >= 3 * prev)) return null;
    var cx = qtd / porCaixa;
    return cx >= 1 && Math.abs(cx - Math.round(cx)) < 0.001 ? { caixas: Math.round(cx), porCaixa: porCaixa, unidades: qtd * porCaixa } : null;
  }

  // novo e anteriores: { id, loja, cat, nf, qtd, prev, ts (ms), resto, carne }. null = não é repetida.
  // Devolve também prev: o que tinha sido pedido nas confirmações de antes (0 se alguma não diz).
  function repetida(novo, anteriores) {
    var tk = tokens(novo.nf); if (!tk.length || !(novo.qtd > 0)) return null;
    var fora = novo.prev > 0 && Math.abs(novo.qtd - novo.prev) / novo.prev > TOL_QTD;
    var ach = (anteriores || []).filter(function (a) {
      if (!a || a.id === novo.id || a.loja !== novo.loja || a.cat !== novo.cat || !(a.qtd > 0)) return false;
      var h = (novo.ts - a.ts) / 36e5; if (!(h >= 0 && h <= DIAS_REPETIDA * 24)) return false;
      if (!tokens(a.nf).some(function (t) { return tk.indexOf(t) >= 0; })) return false;
      if (!novo.carne) return fora && Math.abs(a.qtd - novo.qtd) < 0.01;
      return fora || (h > HORAS_MESMA_ENTREGA && !novo.resto);
    }).sort(function (a, b) { return b.ts - a.ts; });
    return ach.length ? { qtd: ach.reduce(function (s, a) { return s + a.qtd; }, 0), n: ach.length, ts: ach[0].ts,
      prev: ach.every(function (a) { return a.prev > 0; }) ? ach.reduce(function (s, a) { return s + a.prev; }, 0) : 0 } : null;
  }

  // Junta por loja × item os recebimentos e as linhas de nota que dividem algum número.
  // rec: { loja, item, qtd, nf, ts, … }  notas: { loja, item, qtd, nf, data }
  function comparar(rec, notas) {
    var grupos = [];
    function por(tipo, x) {
      var tk = tokens(x.nf);
      if (!tk.length) { var s = { loja: x.loja, item: x.item, tk: [], rec: [], notas: [] }; s[tipo].push(x); grupos.push(s); return; }
      var casa = grupos.filter(function (g) { return g.loja === x.loja && g.item === x.item && g.tk.some(function (t) { return tk.indexOf(t) >= 0; }); });
      var g = casa[0]; if (!g) { g = { loja: x.loja, item: x.item, tk: [], rec: [], notas: [] }; grupos.push(g); }
      casa.slice(1).forEach(function (o) { g.tk = g.tk.concat(o.tk); g.rec = g.rec.concat(o.rec); g.notas = g.notas.concat(o.notas); grupos.splice(grupos.indexOf(o), 1); });
      tk.forEach(function (t) { if (g.tk.indexOf(t) < 0) g.tk.push(t); }); g[tipo].push(x);
    }
    rec.forEach(function (x) { por('rec', x); }); notas.forEach(function (x) { por('notas', x); });
    var soma = function (a) { return a.reduce(function (s, x) { return s + num(x.qtd); }, 0); };
    var bate = function (ent, nota) { var d = Math.abs(ent - nota); return d < DIF_KG || d <= DIF_PCT * nota; };
    var situar = function (g) {
      g.entrega = soma(g.rec); g.nota = soma(g.notas); g.dif = g.entrega - g.nota;
      g.situacao = !g.rec.length ? 'so_nota' : !g.notas.length ? 'so_entrega' : bate(g.entrega, g.nota) ? 'ok' : 'diferente';
      return g;
    };
    grupos.forEach(situar);
    // Número trocado ou duas notas numa entrega só (Caxias 09/12: 221,5 kg em duas notas, digitou
    // uma): a nota que sobrou, da mesma loja e item, a até 5 dias, fecha a conta PELO PESO?
    var pares = [];
    grupos.forEach(function (g) {
      if (g.situacao !== 'so_entrega' && !(g.situacao === 'diferente' && g.dif > 0)) return;
      grupos.forEach(function (n) {
        if (n.situacao !== 'so_nota' || n.loja !== g.loja || n.item !== g.item || !bate(g.entrega, g.nota + n.nota)) return;
        var perto = g.rec.some(function (r) { return n.notas.some(function (x) { return Math.abs(Date.parse(x.data + 'T15:00:00Z') - r.ts) <= DIAS_NOTA * 864e5; }); });
        if (perto) pares.push([Math.abs(g.entrega - g.nota - n.nota), g, n]);
      });
    });
    pares.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (p) {
      var g = p[1], n = p[2]; if (n.usada || g.outraNota) return;
      n.usada = g.outraNota = true; g.tk = g.tk.concat(n.tk); g.notas = g.notas.concat(n.notas); situar(g);
    });
    return grupos.filter(function (g) { return !g.usada; });
  }

  // ── Painel ──────────────────────────────────────────────────────────────────────────
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function kg(v) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' kg'; }
  function rs(v) { return 'R$ ' + Math.round(v).toLocaleString('pt-BR'); }
  function diaBR(ts) { return new Date(ts - 3 * 36e5).toISOString().slice(0, 10); }
  function dm(s) { return s.slice(8, 10) + '/' + s.slice(5, 7); }

  // Pura: tudo que a tela mostra, já classificado. e = { rec, notas, ref: {cat: preço}, desde, hoje }
  function montar(e) {
    var ordem = e.rec.slice().sort(function (a, b) { return a.ts - b.ts; });
    ordem.forEach(function (r) {
      var refs = [e.ref[r.cat]]; if (r.prev > 0 && r.valorPrev > 0) refs.push(r.valorPrev / r.prev);
      r.pv = pesoValor(r.qtd, r.valor, refs);
      r.rep = repetida({ id: r.id, loja: r.loja, cat: r.cat, nf: r.nf, qtd: r.qtd, prev: r.prev, ts: r.ts, resto: r.resto, carne: true }, ordem);
    });
    var out = { diferente: [], estranho: [], soNota: [], soEntrega: [], ok: 0 };
    comparar(ordem, e.notas).forEach(function (g) {
      // Fora da janela só entra pra casar com o que está dentro.
      var dias = g.rec.map(function (r) { return diaBR(r.ts); }).concat(g.notas.map(function (n) { return n.data; })).sort();
      if (dias[dias.length - 1] < e.desde) return;
      var ref = g.rec.reduce(function (s, r) { return s || e.ref[r.cat] || 0; }, 0);
      g.valor = Math.abs(g.situacao === 'so_nota' ? g.nota : g.dif) * ref; g.dias = dias;
      if (g.situacao === 'diferente') out.diferente.push(g);
      else if (g.situacao === 'so_entrega') {
        if (g.rec.some(function (r) { return r.pv || r.rep; })) out.estranho.push(g); else out.soEntrega.push(g);
      } else if (g.situacao === 'so_nota') out.soNota.push(g); else out.ok++;
    });
    out.diferente.sort(function (a, b) { return b.valor - a.valor || Math.abs(b.dif) - Math.abs(a.dif); });
    out.estranho.sort(function (a, b) { return b.entrega - a.entrega; });
    return out;
  }

  function carregar(dias, K) {
    var H = { apikey: K, Authorization: 'Bearer ' + K };
    var json = function (url, corpo) {
      return fetch(SB_URL + '/rest/v1/' + url, corpo ? { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify(corpo) } : { headers: H })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    };
    var hoje = diaBR(Date.now()), desde = diaBR(Date.now() - dias * 864e5), antes = diaBR(Date.now() - (dias + DIAS_REPETIDA) * 864e5);
    var ls = (window.GN_LOJAS || []).filter(function (l) { return l.lojaSlug && l.userKey !== 'MAGLIA' && !l.inativa; });
    var ids = Object.keys(ITENS).join(',');
    return json('gn_catalogo?select=id,item_id,origem_item_id&or=(item_id.in.(' + ids + '),origem_item_id.in.(' + ids + '))').then(function (cat) {
      var item = {}; cat.forEach(function (c) { var b = itemDoCatalogo(c); if (b) item[c.id] = b; });
      var cats = Object.keys(item);
      var recs = function (de, acc) {
        return json('gn_recebimentos?select=id,qtd_recebida,valor_recebido,validado_em,nota_numero,gn_provisoes!inner(loja_slug,catalogo_id,qtd_prevista,valor_previsto,parcial_origem)&gn_provisoes.catalogo_id=in.(' + cats.join(',') + ')&qtd_recebida=gt.0&validado_em=gte.' + antes + 'T03:00:00Z&order=id.asc&limit=1000&offset=' + de)
          .then(function (r) { acc = acc.concat(r); return r.length === 1000 ? recs(de + 1000, acc) : acc; });
      };
      return Promise.all([recs(0, []), json('rpc/gn_entrega_preco_ref', { p_catalogo_ids: cats }).catch(function () { return {}; }),
        Promise.all(ls.map(function (l) {
          return json('rpc/gn_estoque_entradas_lojas', { p_loja: l.userKey, p_de: antes, p_ate: hoje }).then(function (r) { return { l: l, r: r }; }, function () { return { l: l, falhou: true }; });
        }))]).then(function (x) {
        var ref = {}; Object.keys(x[1] || {}).forEach(function (k) { if (Number(x[1][k][1]) >= 3) ref[k] = num(x[1][k][0]); });
        var ok = {}; x[2].forEach(function (n) { if (!n.falhou) ok[n.l.lojaSlug] = 1; });
        var rec = x[0].filter(function (r) { return r.gn_provisoes && ok[r.gn_provisoes.loja_slug]; }).map(function (r) {
          var p = r.gn_provisoes;
          return { id: r.id, loja: p.loja_slug, item: item[p.catalogo_id], cat: p.catalogo_id, qtd: num(r.qtd_recebida), valor: num(r.valor_recebido), prev: num(p.qtd_prevista), valorPrev: num(p.valor_previsto), resto: !!p.parcial_origem, nf: r.nota_numero || '', ts: Date.parse(r.validado_em) };
        });
        var notas = []; x[2].forEach(function (n) { (n.r || []).forEach(function (e) { var it = itemDaNota(e.insumo), q = num(e.qtd); if (it && q > 0) notas.push({ loja: n.l.lojaSlug, item: it, qtd: q, nf: e.nf || '', data: String(e.data_nf).slice(0, 10) }); }); });
        var R = montar({ rec: rec, notas: notas, ref: ref, desde: desde, hoje: hoje });
        R.falhou = x[2].filter(function (n) { return n.falhou; }).map(function (n) { return n.l.display; });
        R.nome = {}; ls.forEach(function (l) { R.nome[l.lojaSlug] = l.display; });
        return R;
      });
    });
  }

  function motivos(r) {
    var m = [];
    if (r.pv) m.push('pelo valor (' + rs(r.valor) + ') seriam ' + kg(r.pv.pesoPeloValor));
    if (r.rep) m.push('esta nota já tinha ' + kg(r.rep.qtd) + ' confirmados');
    return m.join('; ');
  }
  function cartao(R, g, C) {
    var nome = '<b>' + esc(R.nome[g.loja] || g.loja) + '</b> · ' + esc(ITENS[g.item].nome) + (g.tk.length ? ' · nota ' + esc(g.tk.slice(0, 3).join(', ')) : ' · sem número');
    var quando = dm(g.dias[0]) + (g.dias[g.dias.length - 1] !== g.dias[0] ? ' a ' + dm(g.dias[g.dias.length - 1]) : '');
    var linha, cor = C.warn, obs = '';
    if (g.situacao === 'diferente') {
      cor = g.dif > 0 ? C.bad : C.warn;
      linha = '<b style="color:' + cor + '">' + kg(Math.abs(g.dif)) + ' a ' + (g.dif > 0 ? 'mais' : 'menos') + ' na Entrega</b>' + (g.valor ? ' (cerca de ' + rs(g.valor) + ')' : '')
        + '<br>Entrega ' + g.rec.map(function (r) { return kg(r.qtd); }).join(' + ') + ' × Nota ' + g.notas.map(function (n) { return kg(n.qtd); }).join(' + ');
    } else {
      linha = '<b style="color:' + cor + '">Conferir a nota de papel</b><br>Entrega ' + g.rec.map(function (r) { return kg(r.qtd); }).join(' + ');
      obs = g.rec.map(motivos).filter(Boolean).filter(function (m, i, a) { return a.indexOf(m) === i; }).join('<br>');
    }
    return '<div class="enp-item" data-loja="' + esc(g.loja) + '" data-sit="' + g.situacao + '" data-tk="' + esc(g.tk.join(',')) + '" style="border:1px solid ' + C.b1 + ';border-left:3px solid ' + cor + ';border-radius:8px;padding:8px 10px;margin-bottom:6px;font-size:12px;line-height:1.5;color:' + C.t2 + '">'
      + '<div style="display:flex;justify-content:space-between;gap:8px"><span>' + nome + '</span><span style="color:' + C.mut + ';white-space:nowrap">' + quando + '</span></div>' + linha
      + (obs ? '<div style="font-size:11px;color:' + C.mut + '">' + obs + '</div>' : '') + '</div>';
  }
  function desenhar(el, R, dias, C) {
    var chips = [14, 30].map(function (d) { return '<button type="button" data-enp-dias="' + d + '" style="border:1px solid ' + (d === dias ? 'var(--accent,#2563eb)' : C.b1) + ';background:' + (d === dias ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (d === dias ? '#fff' : C.t2) + ';border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer">' + d + ' dias</button>'; }).join(' ');
    var cab = '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:8px;line-height:1.45">Carne de sol, carne seca, picanha, camarão e queijo coalho: o peso confirmado na Entrega contra o peso da mesma nota no Lojas › Entradas. Peso errado aqui vira falta ou sobra falsa no estoque. Só mostra, não muda nada.</div><div style="margin-bottom:10px">' + chips + '</div>';
    if (!R) { el.innerHTML = cab + '<div style="font-size:12px;color:' + C.mut + '">Carregando…</div>'; return; }
    if (R.erro) { el.innerHTML = cab + '<div style="font-size:12px;color:' + C.bad + '">Não deu pra carregar agora. Toque no período pra tentar de novo.</div>'; return; }
    var tit = function (t, n, cor) { return '<div style="font-size:12.5px;font-weight:800;color:' + cor + ';margin:10px 0 6px">' + t + ' (' + n + ')</div>'; };
    var porLoja = function (l) { var o = {}; l.forEach(function (g) { o[g.loja] = (o[g.loja] || 0) + 1; }); return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (k) { return esc(R.nome[k] || k) + ' ' + o[k]; }).join(' · '); };
    var h = cab;
    if (R.falhou.length) h += '<div style="font-size:11.5px;color:' + C.bad + ';margin-bottom:6px">Não deu pra ler as notas de: ' + esc(R.falhou.join(', ')) + '. Essas lojas ficaram fora da lista.</div>';
    if (R.diferente.length) h += tit('Diferente da nota', R.diferente.length, C.bad) + R.diferente.map(function (g) { return cartao(R, g, C); }).join('');
    if (R.estranho.length) h += tit('Peso estranho, nota ainda não lançada', R.estranho.length, C.warn) + R.estranho.map(function (g) { return cartao(R, g, C); }).join('');
    if (!R.diferente.length && !R.estranho.length) h += '<div style="font-size:12px;color:' + C.ok + ';font-weight:700">✓ Nenhum peso diferente da nota neste período.</div>';
    h += '<div class="enp-resto" style="font-size:11px;color:' + C.mut + ';margin-top:10px;line-height:1.6">✓ ' + R.ok + ' batendo com a nota.'
      + (R.soEntrega.length ? '<br>Entrega sem a nota lançada com o mesmo número (' + R.soEntrega.length + '): ' + porLoja(R.soEntrega) + '.' : '')
      + (R.soNota.length ? '<br>Nota lançada sem entrega confirmada com o mesmo número (' + R.soNota.length + '): ' + porLoja(R.soNota) + '.' : '') + '</div>';
    el.innerHTML = h;
  }
  function painel(el, opts) {
    var C = opts.cores, st = el._enp = { dias: opts.dias || 14 };
    var ir = function () {
      var d = st.dias; desenhar(el, null, d, C);
      return carregar(d, opts.chave).catch(function (e) { window.gnLogError && window.gnLogError('estoque:entregaNota', e); return { erro: true }; })
        .then(function (R) { if (st.dias !== d || el._enp !== st) return; desenhar(el, R, d, C); ligar(); if (!R.erro && window.gnNotaFoto) window.gnNotaFoto.painel(el, { dias: d, cores: C, nomes: R.nome }); });
    };
    var ligar = function () { el.querySelectorAll('[data-enp-dias]').forEach(function (b) { b.onclick = function () { st.dias = +b.getAttribute('data-enp-dias'); ir(); }; }); };
    return ir();
  }

  window.gnEntregaPeso = { ITENS: ITENS, itemDoCatalogo: itemDoCatalogo, itemDaNota: itemDaNota, tokens: tokens, pesoValor: pesoValor, unidadePorCaixa: unidadePorCaixa, repetida: repetida, comparar: comparar, montar: montar, painel: painel, DIAS_REPETIDA: DIAS_REPETIDA };
})();
