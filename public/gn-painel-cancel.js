/* ── Painel › Visão geral: CANCELAMENTO ALTO em "Precisa de você hoje" — 23/12/2026 ─────────
   Pedido do Tiago (23/12/2026), depois de Bangu cancelar R$ 2.120 de uma vez em 20/12 e a
   semana dela quase triplicar: "cancelamento acima de R$ 1.000, ou semana no dobro da média,
   aparece em 'Precisa de você primeiro' com a foto".

   Regra (calcular, pura):
     - alto  = um cancelamento de MAIS de R$ 1.000, de hoje ou dos 7 dias antes de hoje;
     - semana = os 7 últimos dias já encerrados (até ontem) somam o DOBRO ou mais da média da
       própria loja, que é a soma dos 28 dias anteriores ÷ 4. Loja sem caixa em pelo menos 21
       desses 28 dias não tem média confiável e não entra nesta parte (a do R$ 1.000 vale igual).
   Uma linha só no Painel, qualquer que seja o número de lojas (regra da casa: cada assunto
   uma vez, no máximo 3 avisos à vista). O toque abre a lista com foto, motivo e quem autorizou.

   "Já conferi" tira a loja do aviso NESTE aparelho (localStorage gn_painel_canc_visto, some
   sozinho depois de 10 dias). Não grava nada no banco e não muda a aba Cancelamentos. Um
   cancelamento alto NOVO da mesma loja volta a avisar.

   SÓ LEITURA: uma consulta própria (35 dias de gn_caixa_fechamento com os cancelamentos), no
   máximo 1 vez a cada 10 min com o Painel aberto; o _dashCancelPer não serve porque segue o
   período navegado. Maglia fora (gnCancelamentoLiberado) e loja inativa também (LOJAS_LISTA).
   Teste: tests/e2e/e2e_painel_cancel_alto.js. */
(function () {
  'use strict';
  var ALTO = 1000, VEZES = 2, MIN_DIAS_BASE = 21, VALE_MS = 10 * 60000, TENTA_MS = 2 * 60000;
  var CHAVE = 'gn_painel_canc_visto', GUARDA_DIAS = 10, MOSTRA = 5;

  var css = `
  .vg-av .vgc-mini{width:46px;height:46px;border-radius:9px;object-fit:cover;flex-shrink:0;align-self:center;margin-left:auto;background:var(--fill-sutil)}
  .vg-av .vgc-mini + .seta{margin-left:0}
  #_vgc-tela{position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:flex-end;justify-content:center}
  #_vgc-tela .cx{background:var(--s2);border-radius:16px 16px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));width:100%;max-width:520px;max-height:86vh;overflow-y:auto;box-sizing:border-box}
  #_vgc-tela h3{font-size:16px;font-weight:800;color:var(--t1);margin:0 0 2px}
  #_vgc-tela .ex{font-size:11.5px;color:var(--t3);line-height:1.4;margin-bottom:12px}
  #_vgc-tela .lj{border:1px solid var(--b1);border-radius:14px;padding:12px;margin-bottom:10px}
  #_vgc-tela .nm{font-size:14px;font-weight:800;color:var(--t1)}
  #_vgc-tela .rs{font-size:12px;color:var(--t2);line-height:1.4;margin-top:2px}
  #_vgc-tela .it{display:flex;gap:10px;padding:9px 0;border-top:1px solid var(--b1);margin-top:8px}
  #_vgc-tela .it + .it{margin-top:0}
  #_vgc-tela .it img,#_vgc-tela .it .sf{width:58px;height:58px;border-radius:9px;object-fit:cover;flex-shrink:0;background:var(--fill-sutil)}
  #_vgc-tela .it img{cursor:pointer}
  #_vgc-tela .it .sf{display:flex;align-items:center;justify-content:center;text-align:center;font-size:9.5px;font-weight:700;color:var(--t3);border:1px dashed var(--b2);box-sizing:border-box}
  #_vgc-tela .it .m{flex:1;min-width:0;font-size:12.5px;font-weight:700;color:var(--t1);overflow-wrap:anywhere;line-height:1.35}
  #_vgc-tela .it .m small{display:block;font-size:11px;font-weight:500;color:var(--t3)}
  #_vgc-tela .it .v{font-size:13px;font-weight:800;color:var(--t1);white-space:nowrap}
  #_vgc-tela .it.alto .v{color:var(--txt-red)}
  #_vgc-tela .mais{font-size:11.5px;color:var(--t3);padding:2px 0 8px}
  #_vgc-tela button{display:block;width:100%;border-radius:11px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);padding:12px;font:800 13px inherit;font-family:inherit;cursor:pointer;margin-top:6px}
  #_vgc-tela button.ok{background:rgba(34,197,94,.12);border-color:rgba(34,197,94,.4)}
  `;
  function injetarCss() {
    if (document.getElementById('gn-painel-cancel-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-cancel-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function p2(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function maisDias(diaIso, n) { var d = new Date(diaIso + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function dm(s) { return String(s || '').slice(8, 10) + '/' + String(s || '').slice(5, 7); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return 'R$ ' + Math.round(v || 0).toLocaleString('pt-BR'); }
  function cheio(v) { return typeof _fmtBRL === 'function' ? _fmtBRL(v) : brl(v); }
  function vezesTxt(x) { return x.toFixed(1).replace('.', ',') + ' vezes a média'; }
  function nomeLoja(k) { return (typeof LOJA_DISPLAY !== 'undefined' && LOJA_DISPLAY[k]) || k; }
  // Só endereço https vira <img>: o campo é texto do banco.
  function fotoOk(u) { return typeof u === 'string' && /^https:\/\//.test(u) ? u : null; }

  // rows: [{loja (chave do Painel), data, itens:[{id,valor,motivo,categoria,autor,foto}]}], uma
  // por caixa. visto: { chave: iso do dia em que foi conferido }. Devolve as lojas que pedem o
  // dono, a mais pesada primeiro.
  function calcular(rows, hojeIso, visto) {
    visto = visto || {};
    var de7 = maisDias(hojeIso, -7), ate7 = maisDias(hojeIso, -1);
    var deB = maisDias(hojeIso, -35), ateB = maisDias(hojeIso, -8);
    var L = {};
    (rows || []).forEach(function (r) {
      if (!r || !r.loja || !r.data) return;
      var l = L[r.loja] = L[r.loja] || { k: r.loja, semana: 0, base: 0, dias: {}, itens: [] };
      if (r.data >= deB && r.data <= ateB) l.dias[r.data] = 1;
      (r.itens || []).forEach(function (c) {
        var v = parseFloat(c && c.valor) || 0;
        if (v <= 0) return;
        if (r.data >= deB && r.data <= ateB) l.base += v;
        if (r.data >= de7 && r.data <= ate7) l.semana += v;
        if (r.data >= de7 && r.data <= hojeIso) l.itens.push({ id: c.id, data: r.data, valor: v, motivo: c.motivo || '', categoria: c.categoria || '', autor: c.autor || '', foto: fotoOk(c.foto) });
      });
    });
    return Object.keys(L).map(function (k) {
      var l = L[k];
      l.itens.sort(function (a, b) { return b.valor - a.valor || String(b.data).localeCompare(String(a.data)); });
      l.media = l.base / 4;
      l.dobro = Object.keys(l.dias).length >= MIN_DIAS_BASE && l.media > 0 && l.semana >= VEZES * l.media;
      l.vezes = l.media > 0 ? l.semana / l.media : 0;
      l.altos = l.itens.filter(function (c) { return c.valor > ALTO; });
      l.chaves = l.altos.map(chaveAlto);
      if (l.dobro) l.chaves.push('s|' + k);
      l.altosNovos = l.altos.filter(function (c) { return !visto[chaveAlto(c)]; });
      // Semana conferida fica quieta por 7 dias: é o tempo de os mesmos dias saírem da conta.
      var vs = visto['s|' + k];
      l.dobroNovo = l.dobro && !(vs && vs > maisDias(hojeIso, -7));
      return l;
    }).filter(function (l) { return l.altosNovos.length || l.dobroNovo; })
      .sort(function (a, b) {
        var va = a.altosNovos.length ? a.altosNovos[0].valor : 0, vb = b.altosNovos.length ? b.altosNovos[0].valor : 0;
        return vb - va || b.semana - a.semana;
      });
  }
  function chaveAlto(c) { return 'c|' + c.id; }

  // ── leitura ─────────────────────────────────────────────────────────────────────────
  var cache = { rows: null, quando: 0, falhou: 0, dia: null, carregando: false };
  function carregar(hojeIso) {
    if (cache.carregando || typeof window.gnFetchJson !== 'function' || typeof SB_URL === 'undefined') return;
    var agora = Date.now();
    if (cache.rows && cache.dia === hojeIso && agora - cache.quando < VALE_MS) return;
    if (cache.falhou && agora - cache.falhou < TENTA_MS) return;
    cache.carregando = true;
    var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
    var url = SB_URL + '/rest/v1/gn_caixa_fechamento?data=gte.' + maisDias(hojeIso, -35) + '&data=lte.' + hojeIso +
      '&select=loja,data,gn_caixa_cancelamento(id,valor,motivo,motivo_categoria,autorizado_por,foto)&order=data.desc';
    Promise.resolve(window.gnFetchJson(url, H, 'dash:cancelAlto', null)).then(function (rows) {
      cache.carregando = false;
      if (!Array.isArray(rows)) { cache.falhou = Date.now(); redesenhar(); return; }
      cache.rows = rows.map(function (f) {
        var k = _normLoja(f.loja), cs = f.gn_caixa_cancelamento;
        return { loja: k, data: f.data, itens: (Array.isArray(cs) ? cs : cs ? [cs] : []).map(function (c) {
          return { id: c.id, valor: c.valor, motivo: c.motivo, categoria: c.motivo_categoria, autor: c.autorizado_por, foto: c.foto }; }) };
      }).filter(function (r) { return LOJAS_LISTA.indexOf(r.loja) >= 0 && (!window.gnCancelamentoLiberado || window.gnCancelamentoLiberado(r.loja)); });
      cache.quando = Date.now(); cache.dia = hojeIso; cache.falhou = 0;
      redesenhar();
    }).catch(function (e) {
      cache.carregando = false; cache.falhou = Date.now();
      window.gnLogError && window.gnLogError('dash:cancelAlto', e);
    });
  }
  function redesenhar() {
    var ds = document.getElementById('dash-section');
    if (!ds || ds.style.display === 'none' || !ds.querySelector('.vg')) return;
    try { renderDashboard(); } catch (e) {}
  }

  function lerVisto() {
    try { var o = JSON.parse(localStorage.getItem(CHAVE) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
  }
  function marcarVisto(chaves, hojeIso) {
    var o = lerVisto(), corte = maisDias(hojeIso, -GUARDA_DIAS), n = {};
    Object.keys(o).forEach(function (k) { if (o[k] >= corte) n[k] = o[k]; });
    chaves.forEach(function (k) { n[k] = hojeIso; });
    try { localStorage.setItem(CHAVE, JSON.stringify(n)); } catch (e) {}
  }

  function lojasAgora() {
    var h = iso(new Date());
    carregar(h);
    return cache.rows ? calcular(cache.rows, h, lerVisto()) : [];
  }

  // ── a linha do Painel (gn-painel-geral.js › avisos) ───────────────────────────────────
  function aviso() {
    injetarCss();
    var ls = lojasAgora();
    if (!ls.length) return null;
    var l = ls[0], top = l.altosNovos[0] || null, t, d;
    if (ls.length === 1) {
      if (top) {
        t = nomeLoja(l.k) + ': cancelamento de ' + brl(top.valor) + ' em ' + dm(top.data);
        d = (top.motivo ? '“' + top.motivo + '” · ' : '') + 'autorizado por ' + (top.autor || '—') + (l.dobroNovo ? ' · a semana deu ' + vezesTxt(l.vezes) : '');
      } else {
        t = nomeLoja(l.k) + ': cancelamentos em ' + vezesTxt(l.vezes);
        d = brl(l.semana) + ' em 7 dias, contra ' + brl(l.media) + ' por semana.';
      }
    } else {
      t = 'Cancelamento alto em ' + ls.length + ' lojas';
      d = ls.slice(0, 3).map(function (x) {
        return nomeLoja(x.k) + ' ' + (x.altosNovos.length ? brl(x.altosNovos[0].valor) + ' em ' + dm(x.altosNovos[0].data) : brl(x.semana) + ' em 7 dias'); }).join(' · ') +
        (ls.length > 3 ? ' e mais ' + (ls.length - 3) : '');
    }
    var foto = (top && top.foto) || (!top && l.itens[0] && l.itens[0].foto) || null;
    return { g: 1, i: '🧾', t: t, d: d, foto: foto, ir: { cancel: true } };
  }

  // ── a lista que abre no toque ─────────────────────────────────────────────────────────
  function htmlItem(c) {
    return '<div class="it' + (c.valor > ALTO ? ' alto' : '') + '">' +
      (c.foto ? '<img src="' + esc(c.foto) + '" alt="Foto do cupom cancelado" loading="lazy" data-foto="' + esc(c.foto) + '">' : '<div class="sf">sem<br>foto</div>') +
      '<div class="m">' + (esc(c.motivo) || 'sem motivo') + '<small>' + (c.categoria ? esc(c.categoria) + ' · ' : '') + dm(c.data) + ' · autorizado por ' + (esc(c.autor) || '—') + '</small></div>' +
      '<div class="v">' + esc(cheio(c.valor)) + '</div></div>';
  }
  function htmlLoja(l) {
    // Só o alto: mostra o(s) alto(s). Semana no dobro: os maiores da semana.
    var lista = l.dobroNovo ? l.itens.slice(0, Math.max(MOSTRA, l.altos.length)) : l.altosNovos;
    var resto = l.dobroNovo ? l.itens.slice(lista.length) : [];
    var soma = resto.reduce(function (s, c) { return s + c.valor; }, 0);
    return '<div class="lj" data-loja="' + esc(l.k) + '"><div class="nm">' + esc(nomeLoja(l.k)) + '</div>' +
      '<div class="rs">' + esc(cheio(l.semana)) + ' nos 7 dias até ontem' + (l.media > 0 ? ' · média por semana: ' + esc(cheio(l.media)) : '') + (l.dobro ? ' · <b>' + vezesTxt(l.vezes) + '</b>' : '') + '</div>' +
      lista.map(htmlItem).join('') +
      (resto.length ? '<div class="mais">e mais ' + resto.length + ' menor' + (resto.length > 1 ? 'es' : '') + ', somando ' + esc(cheio(soma)) + '</div>' : '') +
      '<button type="button" class="ok" data-visto="' + esc(l.k) + '">✅ Já conferi ' + esc(nomeLoja(l.k)) + '</button></div>';
  }
  function abrir() {
    injetarCss();
    var ls = lojasAgora();
    if (!ls.length) return;
    var velha = document.getElementById('_vgc-tela'); if (velha) velha.remove();
    var tela = document.createElement('div'); tela.id = '_vgc-tela';
    tela.innerHTML = '<div class="cx"><h3>🧾 Cancelamento alto</h3>' +
      '<div class="ex">Um cancelamento acima de ' + brl(ALTO) + ' nos últimos 7 dias, ou a semana da loja no dobro da média das 4 semanas anteriores. "Já conferi" tira a loja daqui neste aparelho.</div>' +
      ls.map(htmlLoja).join('') + '<button type="button" data-aba>Abrir a aba Cancelamentos</button><button type="button" data-fechar>Fechar</button></div>';
    tela.addEventListener('error', function (e) {   // foto que não abre não fica como quadro quebrado
      var im = e.target; if (!im || im.tagName !== 'IMG') return;
      var sf = document.createElement('div'); sf.className = 'sf'; sf.innerHTML = 'foto não<br>abriu'; im.replaceWith(sf);
    }, true);
    tela.addEventListener('click', function (e) {
      var f = e.target.closest('[data-foto]'), v = e.target.closest('[data-visto]');
      if (f) { _cancelMacroAbrirFoto(f.getAttribute('data-foto')); return; }
      if (v) {
        var k = v.getAttribute('data-visto'), l = ls.filter(function (x) { return x.k === k; })[0];
        if (l) marcarVisto(l.chaves, iso(new Date()));
        var bloco = v.closest('.lj'); if (bloco) bloco.remove();
        try { renderDashboard(); } catch (err) {}
        if (!tela.querySelector('.lj')) fecharTelaSobreposta();
        return;
      }
      if (e.target.closest('[data-aba]')) { fecharTelaSobreposta(); setTimeout(function () { window._vgIr({ aba: 'cancel' }); }, 80); return; }
      if (e.target === tela || e.target.closest('[data-fechar]')) fecharTelaSobreposta();
    });
    document.body.appendChild(tela);
    _registrarTelaSobreposta(tela);
  }

  window.gnPainelCancel = { calcular: calcular, aviso: aviso, abrir: abrir, falhou: function () { return !cache.rows && !!cache.falhou; },
    _zerar: function () { cache = { rows: null, quando: 0, falhou: 0, dia: null, carregando: false }; } };
})();
