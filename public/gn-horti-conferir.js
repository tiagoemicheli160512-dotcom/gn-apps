/* ── Conferir o hortifruti (29/12/2026, pedido do dono) ─────────────────────────────────────
   A loja pede o hortifruti ela mesma, mas o pedido só aparecia no dia do envio e, depois, só na Entrega e se o Compras
   confirmasse (8 de 17 pedidos de nov/dez nunca foram). Agora o pedido fica à mão até a loja conferir.
   - Lojas › Hortifruti: item por item, "Veio certo", "Diferente" (quanto e o motivo) ou "Não veio". Só registra, não trava nada.
   - Rascunho e fila no aparelho (gn_hc_rasc_, gn_hc_pend_); o último pedido lido também (gn_hc_ped_), para abrir sem internet.
   - Lojas › Entrega: pedido já confirmado abre com a quantidade conferida (naEntrega). A nota continua sendo digitada lá.
   - Pedidos › Hortifruti: o que veio errado, por loja, com o texto para o fornecedor; e a faixa, em todas as abas, do pedido que
     passou para o dia seguinte sem confirmar ou da loja que mandou depois de confirmado.
   Grava só por gn_horti_conferir. Maglia fora. Teste: tests/e2e/e2e_horti_conferir.js e tests/sql/horti_conferencia_teste.sql. */
(function () {
  'use strict';
  if (window.gnHortiConf) return;
  var DESDE = '2026-12-28', AVISO_DESDE = '2026-12-24', DIAS = 12;   // conferência; pedido sem confirmar; janela
  var MOT = ['Veio a menos', 'Veio a mais', 'Veio estragado', 'Veio outro tipo'];
  var SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], VAR = { VERDE: 'verde', MADURA: 'madura', DE_VEZ: 'de vez' };

  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function N(v) { return Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 }); }
  function pl(n, um, mais) { return n + ' ' + (n === 1 ? um : mais); }
  function diaBR(ts) { return new Date((ts == null ? Date.now() : ts) - 3 * 36e5).toISOString().slice(0, 10); }
  function menos(iso, n) { return new Date(Date.parse(iso + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10); }
  function dm(i) { return String(i).slice(8, 10) + '/' + String(i).slice(5, 7); }
  function semana(i) { return SEM[new Date(i + 'T12:00:00Z').getUTCDay()]; }
  function hora(ts) { return new Date(Date.parse(ts) - 3 * 36e5).toISOString().slice(11, 16).replace(':', 'h'); }
  function ler(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); return true; } catch (e) { return false; } }
  function nomeItem(i) { return ((i.gn_catalogo || {}).produto || 'Item') + (i.variante ? ' (' + (VAR[i.variante] || '') + ')' : ''); }
  // "15", "15,5", "15.5" → número. "1.500" pode ser mil e quinhentos ou um e meio: NaN.
  function num(t) { t = String(t == null ? '' : t).trim(); return /^\d+([.,]\d{1,2}|,\d{3})?$/.test(t) ? Number(t.replace(',', '.')) : NaN; }
  function req(path, corpo) {
    var H = { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' }, c = new AbortController(), t = setTimeout(function () { c.abort(); }, 25000);
    return fetch(window.GN_SB_URL + '/rest/v1/' + path, { method: corpo ? 'POST' : 'GET', headers: H, body: corpo ? JSON.stringify(corpo) : undefined, signal: c.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).finally(function () { clearTimeout(t); });
  }

  // ── Regras (puras) ──
  // O que falta responder num pedido: { c, texto } ou null.
  function falta(itens, R) {
    for (var k = 0; k < itens.length; k++) {
      var i = itens[k], r = R[i.c]; if (!r) return { c: i.c, texto: 'Falta conferir: ' + i.nome + '.' };
      if (r.v !== 'd') continue;
      var q = num(r.q);
      if (!(q >= 0)) return { c: i.c, texto: 'Escreva quanto veio de ' + i.nome + ', em ' + i.und + '. Exemplo: 15 ou 15,5.' };
      if (!r.m) return { c: i.c, texto: 'Diga o que aconteceu com ' + i.nome + '.' };
      if (r.m === MOT[0] && q >= i.p) return { c: i.c, texto: i.nome + ': o pedido era ' + N(i.p) + '. Se veio a menos, a quantidade tem que ser menor.' };
      if (r.m === MOT[1] && q <= i.p) return { c: i.c, texto: i.nome + ': o pedido era ' + N(i.p) + '. Se veio a mais, a quantidade tem que ser maior.' };
    }
    return null;
  }
  function montar(itens, R) {
    return itens.map(function (i) { var r = R[i.c], x = { c: i.c, p: i.p, v: r.v, q: r.v === 's' ? i.p : r.v === 'n' ? 0 : num(r.q) }; if (r.v === 'd') x.m = r.m; return x; });
  }
  function frase(x) {   // { p, q, v, m, und }
    if (x.v === 'n') return 'pediu ' + N(x.p) + ' ' + x.und + ', não veio';
    return 'pediu ' + N(x.p) + ' ' + x.und + ', ' + (x.m === MOT[2] ? 'só ' + N(x.q) + ' ' + x.und + ' para usar (veio estragado)' : 'veio ' + N(x.q) + ' ' + x.und + (x.m === MOT[3] ? ' (outro tipo)' : ''));
  }

  // ── Lojas ──
  var L = null, seq = 0;   // { slug, loja, quem, regiao, peds: [{ id, dia, itens, conf, st }], R, edita, erro }
  function vale(slug) { return !!slug && slug !== 'maglia'; }
  function guardaPend(s, f) { var k = 'gn_hc_pend_' + s, p = ler(k) || {}; f(p); return gravar(k, Object.keys(p).length ? p : null); }
  function preparar(d) {   // linhas do banco → pedidos da loja, do mais novo para o mais velho
    return d.peds.map(function (p) {
      var its = d.itens.filter(function (i) { return i.pedido_id === p.id; }), pv = d.provs.filter(function (v) { return v.pedido_id === p.id; });
      return { id: p.id, dia: p.data_pedido, env: its.reduce(function (m, i) { return i.criado_em > m ? i.criado_em : m; }, ''),
        itens: its.map(function (i) { return { c: i.catalogo_id, nome: nomeItem(i), und: (i.gn_catalogo || {}).und || i.unidade || '', p: Number(i.qtd_pedida) }; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); }),
        conf: d.confs.find(function (c) { return c.pedido_id === p.id; }) || null, entregue: pv.length > 0 && !pv.some(function (v) { return v.status === 'AGUARDANDO'; }) };
    }).filter(function (p) { return p.itens.length; });
  }
  function carregar(o) {
    if (!vale(o.slug)) { L = null; pintar(); return Promise.resolve(); }
    var meu = ++seq;
    if (!L || L.slug !== o.slug) L = { slug: o.slug, peds: preparar(ler('gn_hc_ped_' + o.slug) || { peds: [], itens: [], provs: [], confs: [] }), R: ler('gn_hc_rasc_' + o.slug) || {}, edita: {}, erro: {} };
    L.loja = o.loja; L.quem = o.quem || '';
    pintar();
    var de = menos(diaBR(), DIAS); if (de < DESDE) de = DESDE;
    return req('gn_pedidos?regiao=eq.' + o.regiao + '&data_pedido=gte.' + de + '&select=id,data_pedido,status&order=data_pedido.desc').then(function (peds) {
      if (!peds.length) return { peds: [], itens: [], provs: [], confs: [] };
      var f = '?pedido_id=in.(' + peds.map(function (p) { return p.id; }).join(',') + ')&loja_slug=eq.' + o.slug;
      return Promise.all([req('gn_pedido_itens' + f + '&qtd_pedida=gt.0&select=pedido_id,catalogo_id,qtd_pedida,unidade,variante,criado_em,gn_catalogo(produto,und)'),
        req('gn_provisoes' + f + '&select=pedido_id,catalogo_id,status'), req('gn_horti_conferencia' + f + '&select=pedido_id,itens,por,conferido_em')])
        .then(function (r) { return { peds: peds, itens: r[0], provs: r[1], confs: r[2] }; });
    }).then(function (d) {
      if (meu !== seq || !L || L.slug !== o.slug) return;
      gravar('gn_hc_ped_' + o.slug, d); L.peds = preparar(d); pintar(); enviarFila();
    }).catch(function () { if (meu === seq) enviarFila(); });
  }
  function confDe(p) { var f = (ler('gn_hc_pend_' + L.slug) || {})[p.id]; return f ? { itens: f.itens, por: f.por, conferido_em: f.em, fila: true } : p.conf; }
  function abertos() { return L ? L.peds.filter(function (p) { return !p.entregue && !confDe(p); }) : []; }
  function titulo(p) { var c = p.dia === diaBR(); return '🥬 Pedido de ' + (c ? 'hoje' : semana(p.dia)) + ', ' + dm(p.dia); }

  var CX = 'background:var(--s2);border:1px solid var(--b2);border-radius:14px;padding:12px;margin-bottom:9px;', BT = 'min-height:46px;border-radius:11px;border:1.5px solid var(--b3);background:var(--s2);color:var(--t1);font-weight:700;font-size:14px;font-family:inherit;padding:6px 4px;';
  var COR = { s: 'border-color:#15803D;background:rgba(22,163,74,.12);color:var(--txt-green);', d: 'border-color:#B45309;background:rgba(217,119,6,.12);color:var(--txt-amber);', n: 'border-color:#B91C1C;background:rgba(220,38,38,.1);color:var(--txt-red);' };
  function chipsHtml(p, i, r) {
    return MOT.map(function (m) { return '<button type="button" data-hc="mot" data-p="' + p.id + '" data-c="' + i.c + '" data-m="' + m + '" aria-pressed="' + (r.m === m) + '" style="' + BT + 'padding:6px 11px;' + (r.m === m ? COR.d : '') + '">' + m + '</button>'; }).join('');
  }
  function erroHtml(e) { return '<div class="hc-erro" role="alert" style="font-size:14px;font-weight:700;line-height:1.4;color:var(--txt-red);margin:9px 2px 4px">' + esc(e.t) + '</div>'; }
  function cartaoHtml(p) {
    var c = confDe(p), R = L.R[p.id] || {}, h = '<div class="hc-ped" data-ped="' + p.id + '" style="margin-bottom:18px"><div style="' + CX + 'border:2px solid #059669"><div style="font-size:16px;font-weight:800;color:var(--t1)">' + titulo(p) + '</div><div style="font-size:13px;color:var(--t2);margin-top:2px">'
      + pl(p.itens.length, 'item', 'itens') + (p.env ? ' · enviado às ' + hora(p.env) : '') + '</div></div>';
    if (c && !L.edita[p.id]) {
      var dif = c.itens.filter(function (x) { return x.v !== 's'; }).length;
      h += '<div role="status" style="border-radius:12px;padding:11px 12px;margin-bottom:9px;font-size:14px;line-height:1.45;' + (c.fila ? 'background:rgba(217,119,6,.12);color:var(--txt-amber)' : 'background:rgba(22,163,74,.12);color:var(--txt-green)') + '"><b>Conferido em ' + dm(diaBR(Date.parse(c.conferido_em))) + ', às ' + hora(c.conferido_em) + (c.por ? ', por ' + esc(c.por) : '') + '.</b> '
        + (c.fila ? 'Está guardado neste aparelho e sobe quando a internet voltar.' : dif ? pl(dif, 'item veio diferente', 'itens vieram diferentes') + '. O Compras já foi avisado.' : 'Veio tudo certo.') + '</div><div style="' + CX + '">'
        + p.itens.map(function (i) { var x = c.itens.find(function (y) { return y.c === i.c; }); return '<div style="display:flex;justify-content:space-between;gap:12px;padding:7px 0;font-size:14px;color:var(--t1)"><span>' + esc(i.nome) + '</span><b style="text-align:right">' + (!x ? 'sem resposta' : x.v === 's' ? '✓ ' + N(x.q) + ' ' + esc(i.und) : x.v === 'n' ? '✕ não veio' : '≠ ' + N(x.q) + ' de ' + N(x.p) + ' ' + esc(i.und)) + '</b></div>'; }).join('')
        + '</div>' + (p.entregue ? '' : '<button type="button" data-hc="corrigir" data-p="' + p.id + '" style="' + BT + 'width:100%">Corrigir a conferência</button>');
      return h + '</div>';
    }
    var n = 0, er = L.erro[p.id];
    p.itens.forEach(function (i) {
      var r = R[i.c] || {}; if (r.v) n++;
      h += '<div id="hc-i-' + i.c + '-' + p.id + '" style="' + CX + '"><div style="display:flex;justify-content:space-between;gap:10px;font-size:15px;font-weight:700;color:var(--t1)"><span style="min-width:0;overflow-wrap:anywhere">' + esc(i.nome) + '</span><span style="white-space:nowrap">' + N(i.p) + ' ' + esc(i.und) + '</span></div>'
        + '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:9px">' + [['s', '✓ Certo'], ['d', '≠ Diferente'], ['n', '✕ Não veio']].map(function (o) { return '<button type="button" data-hc="resp" data-p="' + p.id + '" data-c="' + i.c + '" data-v="' + o[0] + '" aria-pressed="' + (r.v === o[0]) + '" style="' + BT + 'font-size:13px;white-space:nowrap;' + (r.v === o[0] ? COR[o[0]] : '') + '">' + o[1] + '</button>'; }).join('') + '</div>';
      if (r.v === 'd') h += '<label class="hc-lb" style="display:block;font-size:14px;font-weight:700;color:var(--t1);margin-top:11px"><span>' + rotulo(r.m, i) + '</span><input data-hc-q="' + i.c + '" data-p="' + p.id + '" inputmode="decimal" autocomplete="off" value="' + esc(r.q || '') + '" style="display:block;width:100%;box-sizing:border-box;min-height:46px;margin-top:5px;border-radius:10px;border:1.5px solid var(--b3);background:var(--s2);color:var(--t1);font-size:16px;font-family:inherit;padding:8px 11px"></label>'
        + '<div class="hc-mot" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:9px">' + chipsHtml(p, i, r) + '</div>';
      h += (er && er.c === i.c ? erroHtml(er) : '') + '</div>';
    });
    var fa = p.itens.length - n;
    if (fa) h += '<button type="button" data-hc="resto" data-p="' + p.id + '" style="' + BT + 'width:100%;margin-bottom:9px">' + (n ? 'Marcar ' + (fa === 1 ? 'o outro como certo' : 'os outros ' + fa + ' como certos') : 'Veio tudo certo') + '</button>';
    return h + (er && !er.c ? erroHtml(er) : '') + '<button type="button" data-hc="fim" data-p="' + p.id + '" style="' + BT + 'width:100%;border-color:#047857;background:#047857;color:#fff;font-weight:800;font-size:15px">Terminar a conferência</button></div>';
  }
  function rotulo(m, i) { return (m === MOT[2] ? 'Quanto deu para usar, em ' : 'Quanto veio, em ') + esc(i.und); }
  // Pedidos à vista na aba: os que faltam conferir e o último já conferido (para corrigir).
  function lojaHtml(novo) {
    if (!L) return '';
    var ab = L.peds.filter(function (p) { return !p.entregue && (!confDe(p) || L.edita[p.id]); }), ok = L.peds.filter(function (p) { return confDe(p) && !L.edita[p.id]; }).slice(0, 1);
    ab = ab.concat(ok); return ab.map(cartaoHtml).join('') + (novo && ab.length ? '<div class="sec-label">Novo pedido</div>' : '');
  }
  // O cartão já mostra o pedido enviado hoje: a lista simples de antes não repete.
  function temHoje() { return !!L && L.peds.some(function (p) { return p.dia === diaBR() && !p.entregue; }); }
  function podeAba() { try { return !abasPermitidas || abasPermitidas.indexOf('hortifruti') >= 0; } catch (e) { return true; } }   // eslint-disable-line no-undef
  function avisoHtml() {
    var h = diaBR(), a = abertos().filter(function (p) { return p.dia < h; }); if (!a.length || !podeAba()) return '';
    return '<button type="button" data-hc="ir" style="' + BT + 'display:block;width:100%;margin:10px 0;border:2px solid #059669;text-align:left;padding:10px 13px">🥬 Hortifruti de ' + a.map(function (p) { return dm(p.dia); }).reverse().join(' e ') + ': conferir o que chegou ›</button>';
  }
  function pintar() {
    var a = $('hc-loja'), v = $('hc-velha'), d = $('dot-hortifruti'), h = diaBR();
    if (a) { var f = document.activeElement; if (!(f && a.contains(f) && f.tagName === 'INPUT')) a.innerHTML = lojaHtml(!v); }
    document.querySelectorAll('.hc-aviso').forEach(function (x) { x.innerHTML = avisoHtml(); });
    if (v) v.style.display = temHoje() ? 'none' : '';
    if (d) d.classList.toggle('hidden', !abertos().some(function (p) { return p.dia < h; }));
    naEntrega();
  }
  function rasc() { gravar('gn_hc_rasc_' + L.slug, Object.keys(L.R).length ? L.R : null); }
  function ped(id) { return L && L.peds.find(function (p) { return p.id === id; }); }
  // Pedido confirmado: a Entrega abre com o que foi conferido. O que a pessoa digitou lá vale mais.
  function naEntrega() {
    var l; try { l = provisoesEntrega; } catch (e) { return; }   // eslint-disable-line no-undef
    if (!L || !l) return;
    l.forEach(function (v) {
      var p = v.loja_slug === L.slug && ped(v.pedido_id), c = p && confDe(p), x = c && c.itens.find(function (y) { return y.c === v.catalogo_id; }), q = $('ep_qtd_' + v.id), t = $('ep_val_' + v.id);
      if (!x || !q || q.value !== q.defaultValue || Number(q.value) === x.q) return;
      var pv = Number(v.qtd_prevista) || 0, vp = Number(v.valor_previsto) || 0;
      q.defaultValue = q.value = String(x.q);
      if (t && t.value === t.defaultValue && pv > 0 && vp > 0) t.defaultValue = t.value = String(Math.round(vp * x.q / pv * 100) / 100);
      var n = document.createElement('div'); n.className = 'hc-veio'; n.style.cssText = 'font-size:12.5px;font-weight:600;color:var(--txt-green);margin-top:4px'; n.textContent = 'Da sua conferência';
      if (!q.parentNode.querySelector('.hc-veio')) q.parentNode.appendChild(n);
    });
  }

  var indo = false;
  function enviarFila() {
    if (!L || indo) return Promise.resolve();
    var s = L.slug, f = ler('gn_hc_pend_' + s) || {}, id = Object.keys(f)[0]; if (!id) return Promise.resolve();
    var o = f[id]; indo = true;
    return req('rpc/gn_horti_conferir', { p_pedido: id, p_slug: s, p_loja: o.loja, p_itens: o.itens, p_por: o.por, p_em: o.em }).then(function (r) {
      // Corrigiu enquanto esta subia: a nova continua na fila.
      guardaPend(s, function (p) { if (p[id] && p[id].em === o.em) delete p[id]; });
      if (!L || L.slug !== s) return true;
      var p = ped(id);
      if (r && r.erro) { L.erro[id] = { t: r.erro }; L.edita[id] = 1; if (!L.R[id]) { L.R[id] = deConf(o.itens); rasc(); } }
      else if (p) p.conf = { pedido_id: id, itens: o.itens, por: o.por, conferido_em: o.em };
      return true;
    }).catch(function () { return false; }).then(function (deu) { indo = false; pintar(); if (deu) return enviarFila(); });
  }
  function deConf(its) { var R = {}; its.forEach(function (x) { R[x.c] = { v: x.v, q: x.v === 'd' ? String(x.q).replace('.', ',') : undefined, m: x.m }; }); return R; }
  setInterval(function () { if (L && ler('gn_hc_pend_' + L.slug)) enviarFila(); }, 20000);
  window.addEventListener('online', function () { enviarFila(); });

  document.addEventListener('input', function (ev) {
    var t = ev.target, c = t && t.getAttribute && t.getAttribute('data-hc-q'); if (!c || !L) return;
    var p = ped(t.getAttribute('data-p')), i = p && p.itens.find(function (x) { return x.c === c; }), r = p && L.R[p.id] && L.R[p.id][c]; if (!r) return;
    r.q = t.value; var q = num(t.value);
    if ((!r.m || r.m === MOT[0] || r.m === MOT[1]) && q >= 0) r.m = q < i.p ? MOT[0] : q > i.p ? MOT[1] : undefined;
    t.closest('[id^="hc-i-"]').querySelector('.hc-mot').innerHTML = chipsHtml(p, i, r); rasc();
  });
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('[data-hc]'); if (!b) return;
    var a = b.getAttribute('data-hc'), c = b.getAttribute('data-c');
    if (a === 'ir') { if (typeof window.goTab === 'function') window.goTab('hortifruti'); return; }
    if (a.indexOf('k-') === 0) return compras(a.slice(2), b);
    var p = ped(b.getAttribute('data-p')); if (!p) return;
    var R = L.R[p.id] = L.R[p.id] || {}; L.erro[p.id] = null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (a === 'resp') { var v = b.getAttribute('data-v'); R[c] = v === 'd' ? Object.assign({ v: 'd' }, R[c] && R[c].v === 'd' ? R[c] : {}) : { v: v }; }
    if (a === 'mot') R[c].m = b.getAttribute('data-m');
    if (a === 'resto') p.itens.forEach(function (i) { if (!R[i.c]) R[i.c] = { v: 's' }; });
    if (a === 'corrigir') { L.R[p.id] = deConf(confDe(p).itens); L.edita[p.id] = 1; }
    if (a === 'fim') {
      var f = falta(p.itens, R);
      if (f) { L.erro[p.id] = { c: f.c, t: f.texto }; pintar(); var alvo = $('hc-i-' + f.c + '-' + p.id); if (alvo) alvo.scrollIntoView({ block: 'center' }); return; }
      var dados = { itens: montar(p.itens, R), por: L.quem, loja: L.loja, em: new Date().toISOString() };
      if (!guardaPend(L.slug, function (x) { x[p.id] = dados; })) { L.erro[p.id] = { t: 'O aparelho está sem espaço para guardar. Avise o suporte.' }; pintar(); return; }
      delete L.R[p.id]; delete L.edita[p.id]; rasc(); pintar(); var cc = document.querySelector('.hc-ped[data-ped="' + p.id + '"]'); if (cc) cc.scrollIntoView({ block: 'start' });
      enviarFila(); return;
    }
    rasc(); pintar();
  });

  // ── Pedidos (Compras) ──
  var K = { reg: '', em: 0, d: null, erro: false, ab: {} };
  // Pura. Um pedido → { sem (não confirmado), lojas: [{ slug, tipo, difs, fora }] }
  function resumo(p, d) {
    var its = d.itens.filter(function (i) { return i.pedido_id === p.id && i.loja_slug !== 'maglia'; }), pv = d.provs.filter(function (v) { return v.pedido_id === p.id; }), sl = its.map(function (i) { return i.loja_slug; }).filter(function (s, k, a) { return a.indexOf(s) === k; });
    return { id: p.id, dia: p.data_pedido, sem: !pv.length && sl.length > 0, n: its.length, lojas: sl.map(function (s) {
      var mi = its.filter(function (i) { return i.loja_slug === s; }), mp = pv.filter(function (v) { return v.loja_slug === s; }), c = d.confs.find(function (x) { return x.pedido_id === p.id && x.loja_slug === s; });
      var o = { slug: s, tipo: 'nada', difs: [], fora: pv.length > 0 && !mp.length }, inf = function (cat) { var i = mi.find(function (y) { return y.catalogo_id === cat; }); return i ? { nome: nomeItem(i), und: (i.gn_catalogo || {}).und || '' } : { nome: 'Item', und: '' }; };
      if (c) { o.tipo = 'conf'; o.por = c.por; o.em = c.conferido_em; o.difs = c.itens.filter(function (x) { return x.v !== 's'; }).map(function (x) { return Object.assign({}, x, inf(x.c)); }); }
      else if (mp.length && !mp.some(function (v) { return v.status === 'AGUARDANDO'; })) {
        o.tipo = 'entrega';
        mp.forEach(function (v) { var r = [].concat(v.gn_recebimentos || [])[0]; if (!r || Math.abs(r.qtd_recebida - v.qtd_prevista) < 0.01) return; o.difs.push(Object.assign({ c: v.catalogo_id, p: +v.qtd_prevista, q: +r.qtd_recebida, v: +r.qtd_recebida > 0 ? 'd' : 'n' }, inf(v.catalogo_id))); });
      }
      return o;
    }) };
  }
  function nomeLoja(s) { var l = (window.GN_LOJAS || []).find(function (x) { return x.lojaSlug === s; }); return l ? l.display : s; }
  function textoForn(r, slug) {
    return '*Hortifruti ' + dm(r.dia) + ': o que veio diferente*\n' + r.lojas.filter(function (l) { return l.difs.length && (!slug || l.slug === slug); }).map(function (l) { return '\n*' + nomeLoja(l.slug) + '*\n' + l.difs.map(function (x) { return '• ' + x.nome + ': ' + frase(x); }).join('\n'); }).join('\n');
  }
  function resumos() { return K.d ? K.d.peds.map(function (p) { return resumo(p, K.d); }).filter(function (r) { return r.lojas.length; }) : []; }
  function avisosK() {   // pedido de dia anterior sem confirmar, ou loja que mandou depois
    var h = diaBR();
    return resumos().filter(function (r) { return r.dia < h && r.dia >= AVISO_DESDE && (r.sem || r.lojas.some(function (l) { return l.fora; })); })
      .map(function (r) { return { dia: r.dia, texto: r.sem ? 'O hortifruti de ' + dm(r.dia) + ' está sem confirmar: ' + pl(r.lojas.length, 'loja', 'lojas') + ', ' + pl(r.n, 'item', 'itens') + '. Ele não aparece na Entrega das lojas.'
        : 'Hortifruti de ' + dm(r.dia) + ': ' + r.lojas.filter(function (l) { return l.fora; }).map(function (l) { return nomeLoja(l.slug); }).join(', ') + ' mandou depois de confirmado e ficou de fora.' }; });
  }
  var KB = 'min-height:44px;border-radius:10px;border:1.5px solid var(--border);background:var(--card);color:var(--text);font-weight:700;font-size:13.5px;font-family:inherit;padding:7px 13px;cursor:pointer;';
  function faixaHtml() {
    return avisosK().map(function (a) { return '<div class="hc-faixa" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;background:#FEF3C7;color:#78350F;border:1px solid #F59E0B;border-radius:12px;padding:10px 13px;margin:10px 12px 0;font-size:14px;line-height:1.4"><span style="flex:1;min-width:200px">🥬 ' + esc(a.texto) + '</span><button type="button" data-hc="k-abrir" data-dia="' + a.dia + '" style="' + KB + 'background:#fff;color:#78350F;border-color:#B45309">Abrir o pedido</button></div>'; }).join('');
  }
  function painelHtml() {
    if (K.erro && !K.d) return '<div style="font-size:14px;color:var(--muted);margin:10px 0">Não deu para ler as conferências do hortifruti. Elas voltam quando a internet voltar.</div>';
    var l = resumos().filter(function (r) { return r.dia >= DESDE; }); if (!l.length) return '';
    return '<div style="background:var(--card);border:1px solid var(--border);border-radius:14px;padding:12px 13px;margin:10px 0"><div style="font-size:15px;font-weight:800;color:var(--text)">🥬 O que veio</div>' + l.map(function (r, k) {
      var ab = K.ab[r.dia] == null ? k === 0 : K.ab[r.dia], feitas = r.lojas.filter(function (x) { return x.tipo !== 'nada'; }).length, dif = r.lojas.reduce(function (s, x) { return s + x.difs.length; }, 0);
      return '<div style="border-top:1px solid var(--border);margin-top:10px;padding-top:4px"><button type="button" data-hc="k-dia" data-dia="' + r.dia + '" aria-expanded="' + ab + '" style="display:flex;width:100%;min-height:46px;align-items:center;justify-content:space-between;gap:10px;border:0;background:none;color:var(--text);font:inherit;text-align:left;padding:4px 0;cursor:pointer"><span style="font-size:14px"><b>' + semana(r.dia) + ', ' + dm(r.dia) + '</b><br><span style="color:var(--muted);font-size:13px">' + feitas + ' de ' + pl(r.lojas.length, 'loja conferiu', 'lojas conferiram') + '</span></span><b style="font-size:14px;white-space:nowrap;color:' + (dif ? '#B45309' : '#15803D') + '">' + (dif ? pl(dif, 'diferente', 'diferentes') : feitas ? 'tudo certo' : '') + ' ' + (ab ? '▴' : '▾') + '</b></button>'
        + (!ab ? '' : r.lojas.slice().sort(function (a, b) { return b.difs.length - a.difs.length || (a.tipo === 'nada') - (b.tipo === 'nada') || nomeLoja(a.slug).localeCompare(nomeLoja(b.slug)); }).map(function (x) {
          return '<div class="hc-kl" data-slug="' + x.slug + '" style="border-top:1px solid var(--border);padding:9px 0;font-size:14px;color:var(--text)"><div style="display:flex;justify-content:space-between;gap:10px"><b>' + esc(nomeLoja(x.slug)) + '</b><span style="font-weight:700;text-align:right;color:' + (x.difs.length ? '#B45309' : x.tipo === 'nada' ? 'var(--muted)' : '#15803D') + '">' + (x.difs.length ? pl(x.difs.length, 'diferente', 'diferentes') : x.tipo === 'nada' ? 'ainda não conferiu' : '✓ tudo certo') + '</span></div>'
            + x.difs.map(function (y) { return '<div style="margin-top:6px"><b>' + esc(y.nome) + '</b><br><span style="color:var(--muted)">' + esc(frase(y)) + '</span></div>'; }).join('') + (x.difs.length ? '<button type="button" data-hc="k-wpp" data-dia="' + r.dia + '" data-slug="' + x.slug + '" style="' + KB + 'margin-top:9px">📲 Mandar para o fornecedor</button>' : '') + '</div>';
        }).join('') + (r.lojas.filter(function (x) { return x.difs.length; }).length > 1 ? '<button type="button" data-hc="k-wpp" data-dia="' + r.dia + '" style="' + KB + 'width:100%;margin-top:4px">📲 Mandar de todas as lojas</button>' : '')) + '</div>';
    }).join('') + '</div>';
  }
  function pintarK() {
    var a = $('hc-compras'), b = $('hc-faixas'); if (a) a.innerHTML = painelHtml(); if (b) b.innerHTML = K.pode ? faixaHtml() : '';
  }
  // Chamado a cada desenho do app: pinta o que tem e relê no máximo a cada 20 s.
  function noPedidos(o) {
    K.pode = o.pode; if (K.reg !== o.regiao) { K.reg = o.regiao; K.d = null; K.em = 0; }
    pintarK(); if (Date.now() - K.em < 20000) return Promise.resolve();
    K.em = Date.now(); var reg = o.regiao, de = menos(diaBR(), DIAS);
    return req('gn_pedidos?regiao=eq.' + reg + '&data_pedido=gte.' + de + '&select=id,data_pedido,status&order=data_pedido.desc').then(function (peds) {
      if (!peds.length) return { peds: [], itens: [], provs: [], confs: [] };
      var f = '?pedido_id=in.(' + peds.map(function (p) { return p.id; }).join(',') + ')', um = function (t) { return req(t + '&order=id&limit=1000').then(function (r) { return r.length < 1000 ? r : req(t + '&order=id&limit=1000&offset=1000').then(function (x) { return r.concat(x); }); }); };
      return Promise.all([um('gn_pedido_itens' + f + '&qtd_pedida=gt.0&select=pedido_id,loja_slug,catalogo_id,qtd_pedida,variante,gn_catalogo(produto,und)'), um('gn_provisoes' + f + '&select=pedido_id,loja_slug,catalogo_id,status,qtd_prevista,gn_recebimentos(qtd_recebida)'), um('gn_horti_conferencia' + f + '&select=pedido_id,loja_slug,itens,por,conferido_em')])
        .then(function (r) { return { peds: peds, itens: r[0], provs: r[1], confs: r[2] }; });
    }).then(function (d) { if (K.reg === reg) { K.d = d; K.erro = false; pintarK(); } }).catch(function () { if (K.reg === reg) { K.erro = true; pintarK(); } });
  }
  function compras(a, b) {
    var dia = b.getAttribute('data-dia'), r = resumos().find(function (x) { return x.dia === dia; });
    if (a === 'dia') { K.ab[dia] = b.getAttribute('aria-expanded') !== 'true'; pintarK(); }
    if (a === 'wpp' && r) window.open('https://wa.me/?text=' + encodeURIComponent(textoForn(r, b.getAttribute('data-slug'))));
    if (a === 'abrir') Promise.resolve(window.setTab('hortifruti')).then(function () { return window.selecionarDataHortifruti(dia); }).then(function () { window.scrollTo(0, 0); });
  }

  window.gnHortiConf = { vale: vale, carregar: carregar, lojaHtml: lojaHtml, temHoje: temHoje, avisoHtml: avisoHtml, naEntrega: naEntrega, noPedidos: noPedidos, falta: falta, montar: montar, frase: frase, resumo: resumo, num: num, textoForn: textoForn, DESDE: DESDE };
})();
