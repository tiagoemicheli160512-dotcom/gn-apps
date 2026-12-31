/* Cardápio novo (17/12/2026) — Painel › 📒 Fichas.

   O cardápio novo fica guardado como RASCUNHO em gn_cardapio_versoes (itens: preco / novo /
   sai). Nada muda nas lojas até o mestre apertar "✅ Começar cardápio novo" no dia em que ele
   começa: o rpc gn_cardapio_ativar troca o preço no Vendidos (o antigo vai pro preco_hist
   com a data em que valeu até), cria os pratos novos e tira os que saíram (ativo=false e
   `ate` = véspera — os dias de antes continuam com eles). "↩ Desfazer" volta tudo.

   LOJA POR LOJA (23/12/2026, pedido do dono: "não vão virar todas as lojas ao mesmo tempo"): o
   mestre escolhe a loja e só ela vira, com a data dela (versoes.lojas e vendidos_itens.por_loja).
   Quando a última loja que opera vira, o cardápio novo passa a ser a base da rede. ↩ é por loja.

   O custo é sempre o de HOJE (catálogo do Pedido, semana a semana, via gnFichas) — o custo
   do PDF só vale pro ingrediente que ainda não tem vínculo no catálogo. */
(function () {
  'use strict';
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
  var C = { ok: 'var(--txt-green,#15803d)', warn: 'var(--txt-amber,#b45309)', bad: 'var(--txt-red,#b91c1c)', mut: 'var(--t3,#64748b)', t1: 'var(--t1,#111)', t2: 'var(--t2,#334155)', s2: 'var(--s2,#fff)', b1: 'var(--b1,rgba(0,0,0,.1))', fill: 'var(--fill-sutil,rgba(0,0,0,.04))' };
  var ALTO = 30;

  function get(url, ctx) { return window.gnFetchJson(SB_URL + '/rest/v1/' + url, H, 'cardapio:' + ctx, null); }
  function rpc(nome, corpo) {
    return fetch(SB_URL + '/rest/v1/rpc/' + nome, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify(corpo) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.message) || ('HTTP ' + r.status)); return j; }); });
  }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return v == null ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pct(v) { return v == null ? '—' : v.toFixed(1).replace('.', ',') + '%'; }
  function br(iso) { return iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) : ''; }
  function hojeBR() { var d = new Date(Date.now() - 3 * 3600e3); return d.toISOString().slice(0, 10); }
  function somaDias(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

  // Custo de 1 unidade: o mesmo do CMV teórico (ficha × fator ou item do catálogo).
  function custoDe(c, d) {
    if (window.gnCmvTeorico && window.gnCmvTeorico.custoItem) return window.gnCmvTeorico.custoItem(c, d);
    if (c && c.ficha_num && d.fichas[c.ficha_num]) { var r = window.gnFichas.custoFicha(d, c.ficha_num); return r.total > 0 ? { unit: r.total * (num(c.custo_fator) || 1), linhas: r.linhas, abril: r.antigo > 0 } : null; }
    return null;
  }

  // A conta inteira, sem tela (o teste chama direto).
  // v = versão (gn_cardapio_versoes), cad = gn_vendidos_itens, d = gnFichas.carregar()
  function conferir(v, cad, d) {
    var porId = {}; (cad || []).forEach(function (c) { porId[c.id] = c; });
    var R = { sobem: [], descem: [], novos: [], saem: [], semCusto: 0, foraCatalogo: 0 };
    if (d) d._memo = {};
    (v.itens || []).forEach(function (it) {
      var c = porId[it.id] || null;
      var base = it.acao === 'novo' ? { ficha_num: it.ficha_num, custo_fator: 1 } : (c || { ficha_num: it.ficha_num, custo_fator: 1 });
      var u = d ? custoDe(base, d) : null;
      var x = { id: it.id, nome: it.nome, acao: it.acao, de: num(it.de), para: num(it.para), atual: c ? num(c.preco) : null, unit: u ? u.unit : null, ficha: it.ficha_num || (c && c.ficha_num) || null };
      if (u && it.acao !== 'sai') {
        x.foraCat = (u.linhas || []).filter(function (l) { return l.fonte === 'abril' || l.fonte === 'sem'; }).map(function (l) { return l.insumo; });
        if (x.foraCat.length) R.foraCatalogo++;
      }
      if (!u && it.acao !== 'sai') R.semCusto++;
      var f = d && x.ficha ? d.fichas[x.ficha] : null;
      x.motivos = f && f.status !== 'confirmada' ? (f.motivos || []).length : 0;
      if (it.acao === 'sai') { R.saem.push(x); return; }
      if (x.unit != null && x.para) x.cmvDepois = x.unit / x.para * 100;
      if (it.acao === 'novo') { R.novos.push(x); return; }
      var antes = x.de != null ? x.de : x.atual;
      if (x.unit != null && antes) x.cmvAntes = x.unit / antes * 100;
      x.var = antes ? (x.para - antes) / antes * 100 : null;
      (x.para >= (antes || 0) ? R.sobem : R.descem).push(x);
    });
    var cmvOrd = function (a, z) { return (z.cmvDepois || 0) - (a.cmvDepois || 0); };
    R.sobem.sort(cmvOrd); R.descem.sort(cmvOrd); R.novos.sort(cmvOrd);
    var precos = R.sobem.concat(R.descem).filter(function (x) { return x.cmvAntes != null && x.cmvDepois != null; });
    R.cmvAntes = precos.length ? precos.reduce(function (s, x) { return s + x.cmvAntes; }, 0) / precos.length : null;
    R.cmvDepois = precos.length ? precos.reduce(function (s, x) { return s + x.cmvDepois; }, 0) / precos.length : null;
    R.altosDepois = R.sobem.concat(R.descem, R.novos).filter(function (x) { return x.cmvDepois > ALTO; }).length;
    R.mudou = (v.itens || []).filter(function (it) { var c = porId[it.id]; return it.acao === 'preco' && c && v.status !== 'ativa' && num(c.preco) !== num(it.de); }).map(function (it) { return it.nome; });
    return R;
  }

  // Lojas que entram: as 11 que operam (Maglia só quando for pedida pelo nome).
  function lojas() { return (window.GN_LOJAS || []).filter(function (l) { return l.userKey !== 'MAGLIA' && !l.inativa; }); }
  function nomeLoja(k) { var l = (window.GN_LOJAS || []).filter(function (x) { return x.userKey === k; })[0]; return (l && l.display) || k; }
  // { viraram: [{k, nome, inicio, por}], faltam: [{k, nome}] } na ordem de GN_LOJAS.
  function situacao(v) {
    var m = (v && v.lojas) || {}, ks = lojas().map(function (l) { return l.userKey; });
    var ord = (window.GN_LOJAS || []).map(function (l) { return l.userKey; });
    return { viraram: Object.keys(m).sort(function (a, z) { return ord.indexOf(a) - ord.indexOf(z); }).map(function (k) { return { k: k, nome: nomeLoja(k), inicio: m[k].inicio, por: m[k].por }; }),
             faltam: ks.filter(function (k) { return !m[k]; }).map(function (k) { return { k: k, nome: nomeLoja(k) }; }) };
  }

  var _est = new WeakMap();
  function render(el, opts) {
    var st = _est.get(el) || { aberto: false, modal: null };
    st.opts = opts || st.opts || {}; _est.set(el, st);
    return Promise.all([
      get('gn_cardapio_versoes?select=id,nome,status,inicio,lojas,itens,obs,criado_em,ativado_por,ativado_em,desfeito_por,desfeito_em&order=id.desc&limit=1', 'versao'),
      get('gn_vendidos_itens?select=id,nome,grupo,preco,preco_hist,ficha_num,custo_fator,custo_item_id,ativo,ate', 'cadastro'),
      st.opts.dados ? Promise.resolve(st.opts.dados()) : window.gnFichas.carregar(),
    ]).then(function (r) {
      st.v = (r[0] || [])[0] || null; st.cad = r[1] || []; st.d = r[2] && !r[2].erro ? r[2] : null;
      desenhar(el);
    }).catch(function () { el.innerHTML = ''; });
  }

  function linhaItem(x) {
    var cor = function (v) { return v > ALTO ? C.bad : C.t1; };
    var det = x.acao === 'sai' ? '<span style="color:' + C.mut + '">sai do cardápio' + (x.ficha ? ' · ficha ' + String(x.ficha).padStart(3, '0') + ' fica no histórico' : '') + '</span>'
      : (x.acao === 'novo' ? brl(x.para) : brl(x.de) + ' → <b>' + brl(x.para) + '</b>' + (x.var != null ? ' <span style="color:' + (x.var >= 0 ? C.ok : C.warn) + '">(' + (x.var >= 0 ? '+' : '') + x.var.toFixed(1).replace('.', ',') + '%)</span>' : '')) +
        ' · custo ' + brl(x.unit) + ' · CMV ' + (x.acao === 'novo' ? '' : '<span style="color:' + cor(x.cmvAntes) + '">' + pct(x.cmvAntes) + '</span> → ') + '<b style="color:' + cor(x.cmvDepois) + '">' + pct(x.cmvDepois) + '</b>';
    var av = [];
    if (x.motivos) av.push('⚠️ ficha com ' + x.motivos + ' ponto' + (x.motivos > 1 ? 's' : '') + ' a ver');
    if (x.foraCat && x.foraCat.length) av.push('fora do catálogo: ' + x.foraCat.slice(0, 3).map(esc).join(', ') + (x.foraCat.length > 3 ? '…' : ''));
    if (x.acao !== 'sai' && x.unit == null) av.push('sem custo');
    return '<div class="cn-item" style="padding:6px 0;border-top:1px solid ' + C.b1 + '"><div style="font-size:11.5px;font-weight:800;color:' + C.t1 + '">' + esc(x.nome) + '</div>' +
      '<div style="font-size:10.5px;color:' + C.t2 + ';font-variant-numeric:tabular-nums">' + det + '</div>' +
      (av.length ? '<div style="font-size:10px;color:' + C.warn + '">' + av.join(' · ') + '</div>' : '') + '</div>';
  }

  function desenhar(el) {
    var st = _est.get(el), v = st.v;
    if (!v) { el.innerHTML = ''; return; }
    var R = conferir(v, st.cad, st.d), mestre = !!(st.opts.podeEditar && st.opts.podeEditar());
    var S = situacao(v), nV = S.viraram.length, total = nV + S.faltam.length, ativa = nV > 0 && !S.faltam.length;
    var chip = function (n, lbl, cor) { return '<div style="background:' + C.fill + ';border-radius:10px;padding:7px 9px;min-width:0"><div style="font-size:16px;font-weight:900;color:' + (cor || C.t1) + ';font-variant-numeric:tabular-nums">' + n + '</div><div style="font-size:9px;color:' + C.mut + ';text-transform:uppercase;letter-spacing:.3px">' + lbl + '</div></div>'; };
    var estado = ativa ? '<span style="color:' + C.ok + ';font-weight:800">✅ em vigor em todas as ' + total + ' lojas</span>'
      : nV ? '<span style="color:' + C.warn + ';font-weight:800">🔄 ' + nV + ' de ' + total + ' lojas já no cardápio novo</span>'
      : '<span style="color:' + C.warn + ';font-weight:800">⏳ nenhuma loja começou ainda</span>';
    var texto = ativa
      ? 'Cada loja usa os preços novos a partir do dia dela no Check-list › Vendidos e no CMV; os dias de antes seguem com o preço antigo. Os pratos que saíram continuam nos dias em que foram vendidos.'
      : 'Vira <b>uma loja por vez</b>. No dia em que a loja começar, o mestre escolhe a loja e aperta <b>✅ Começar</b>: só nela mudam os preços, entram os pratos novos e saem os que saíram. As outras continuam no cardápio antigo.';
    var podeMexer = mestre && !st.modal;
    var quadro = '<div class="cn-lojas" style="margin-bottom:8px">' + S.viraram.map(function (l) {
        return '<div class="cn-loja" data-k="' + esc(l.k) + '" style="display:flex;align-items:center;gap:6px;padding:5px 0;border-top:1px solid ' + C.b1 + ';font-size:11.5px"><b style="flex:1;min-width:0;color:' + C.t1 + '">✅ ' + esc(l.nome) + '</b><span style="color:' + C.t2 + '">desde ' + br(l.inicio) + '</span>' +
          (podeMexer ? '<button class="cn-desfazer" data-k="' + esc(l.k) + '" aria-label="Desfazer em ' + esc(l.nome) + '" style="' + bt() + '">↩ Desfazer</button>' : '') + '</div>';
      }).join('') +
      (S.faltam.length ? '<div class="cn-faltam" style="border-top:1px solid ' + C.b1 + ';padding:6px 0 0;font-size:11px;color:' + C.t2 + ';line-height:1.5"><b>Ainda no cardápio antigo (' + S.faltam.length + '):</b> ' + S.faltam.map(function (l) { return esc(l.nome); }).join(', ') + '</div>' : '') + '</div>';
    var sec = function (titulo, arr) { return arr.length ? '<div style="font-size:10.5px;font-weight:800;color:' + C.mut + ';text-transform:uppercase;letter-spacing:.3px;margin:10px 0 2px">' + titulo + ' (' + arr.length + ')</div>' + arr.map(linhaItem).join('') : ''; };
    var lista = st.aberto ? '<div class="cn-lista">' + sec('🆕 Pratos novos', R.novos) + sec('⬆️ Sobem', R.sobem) + sec('⬇️ Descem', R.descem) + sec('🚫 Saem', R.saem) +
      (v.obs ? '<div style="font-size:10px;color:' + C.mut + ';margin-top:8px;line-height:1.45">' + esc(v.obs) + '</div>' : '') + '</div>' : '';
    var hoje = hojeBR();
    var opcoes = '<option value="">Escolha a loja…</option>' + S.faltam.map(function (l) { return '<option value="' + esc(l.k) + '"' + (st.loja === l.k ? ' selected' : '') + '>' + esc(l.nome) + '</option>'; }).join('');
    var nomeSel = st.loja ? nomeLoja(st.loja) : '';
    var modal = st.modal ? '<div class="cn-modal" style="margin-top:10px;background:' + C.fill + ';border-radius:10px;padding:10px">' +
      '<div style="font-size:12px;font-weight:800;color:' + C.t1 + ';margin-bottom:6px">' + (st.modal === 'ativar' ? '✅ Começar o cardápio novo numa loja' : '↩ Desfazer em ' + esc(nomeSel)) + '</div>' +
      (st.modal === 'ativar' ? '<select id="cn-loja" aria-label="Loja" style="width:100%;box-sizing:border-box;font-size:16px;font-weight:700;padding:9px;border:1px solid ' + C.b1 + ';border-radius:8px;margin-bottom:6px;font-family:inherit;background:' + C.s2 + ';color:' + C.t1 + '">' + opcoes + '</select>' +
        '<label style="font-size:11px;color:' + C.t2 + '">Começou em <input id="cn-inicio" type="date" value="' + (st.ini || hoje) + '" min="' + somaDias(hoje, -7) + '" max="' + hoje + '" style="font-size:12px;margin:0 0 6px 4px"></label>' +
        '<div style="font-size:10.5px;color:' + C.t2 + ';margin-bottom:6px">Só na loja escolhida: troca ' + (R.sobem.length + R.descem.length) + ' preços, entram ' + R.novos.length + ' pratos e saem ' + R.saem.length + ' do Check-list › Vendidos a partir desse dia.</div>'
        : '<div style="font-size:10.5px;color:' + C.t2 + ';margin-bottom:6px">Só ' + esc(nomeSel) + ' volta pro cardápio antigo, desde o começo. As outras lojas não mudam e o que já foi lançado fica.</div>') +
      '<input id="cn-nome" placeholder="Nome (mestre)" autocomplete="username" value="' + esc(st.nomeDig || '') + '" style="width:100%;box-sizing:border-box;font-size:12px;padding:7px;border:1px solid ' + C.b1 + ';border-radius:8px;margin-bottom:5px;font-family:inherit;background:transparent;color:' + C.t1 + '">' +
      '<input id="cn-senha" type="password" placeholder="Senha" autocomplete="current-password" style="width:100%;box-sizing:border-box;font-size:12px;padding:7px;border:1px solid ' + C.b1 + ';border-radius:8px;margin-bottom:6px;font-family:inherit;background:transparent;color:' + C.t1 + '">' +
      (st.erro ? '<div class="cn-erro" style="font-size:11px;color:' + C.bad + ';margin-bottom:6px">' + esc(st.erro) + '</div>' : '') +
      '<div style="display:flex;gap:6px"><button class="cn-ok" style="' + bt(st.modal === 'ativar' ? '#15803d' : '#b91c1c') + '"' + (st.salvando ? ' disabled' : '') + '>' + (st.salvando ? 'Salvando…' : st.modal === 'ativar' ? 'Começar' + (nomeSel ? ' em ' + esc(nomeSel) : '') : 'Desfazer em ' + esc(nomeSel)) + '</button><button class="cn-cancelar" style="' + bt() + '">Cancelar</button></div></div>' : '';
    el.innerHTML = '<div class="cardapio-novo" style="background:' + C.s2 + ';border:1px solid ' + C.b1 + ';border-radius:14px;padding:12px 14px;margin-bottom:10px">' +
      '<div style="font-size:14px;font-weight:800;color:' + C.t1 + '">📖 Cardápio novo <span style="font-size:11px;font-weight:600;color:' + C.mut + '">' + esc(v.nome) + '</span></div>' +
      '<div class="cn-estado" style="font-size:11px;margin:2px 0 4px">' + estado + '</div>' +
      '<div style="font-size:10.5px;color:' + C.t2 + ';line-height:1.5;margin-bottom:8px">' + texto + ' Custo de hoje pelo catálogo do Pedido.</div>' +
      (st.ok ? '<div class="cn-ok-msg" style="font-size:11px;color:' + C.ok + ';font-weight:700;margin-bottom:6px">' + esc(st.ok) + '</div>' : '') +
      (R.mudou.length ? '<div style="font-size:10.5px;color:' + C.warn + ';margin-bottom:6px">⚠️ Preço mudou no Vendidos desde o rascunho: ' + R.mudou.map(esc).join(', ') + ' (vale o preço novo do cardápio).</div>' : '') +
      '<div class="cn-resumo" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin-bottom:8px">' +
        chip(R.sobem.length, 'sobem', C.ok) + chip(R.descem.length, 'descem', R.descem.length ? C.warn : C.t1) + chip(R.novos.length, 'novos') + chip(R.saem.length, 'saem') +
        chip(R.cmvDepois == null ? '—' : pct(R.cmvDepois), 'CMV médio' + (R.cmvAntes != null ? ' (era ' + pct(R.cmvAntes) + ')' : ''), R.cmvDepois > ALTO ? C.bad : C.ok) + '</div>' +
      (R.altosDepois || R.foraCatalogo ? '<div style="font-size:10.5px;color:' + C.t2 + ';margin-bottom:6px">' + (R.altosDepois ? '<b style="color:' + C.bad + '">' + R.altosDepois + '</b> com CMV acima de ' + ALTO + '% no preço novo. ' : '') + (R.foraCatalogo ? R.foraCatalogo + ' com ingrediente fora do catálogo (usa o custo do PDF/caderno).' : '') + '</div>' : '') +
      quadro +
      '<div style="display:flex;flex-wrap:wrap;gap:6px"><button class="cn-ver" style="' + bt() + '">' + (st.aberto ? 'Esconder itens' : 'Ver item a item') + '</button>' +
      (podeMexer && !ativa ? '<button class="cn-ativar" style="' + bt('#15803d') + '">✅ Começar numa loja</button>' : '') +
      (!mestre && !ativa ? '<span style="font-size:10.5px;color:' + C.mut + ';align-self:center">Só o mestre começa o cardápio.</span>' : '') + '</div>' +
      modal + lista + '</div>';
    ligar(el);
  }
  function bt(cor) { return 'border:' + (cor ? 'none' : '1px solid ' + C.b1) + ';background:' + (cor || 'transparent') + ';color:' + (cor ? '#fff' : C.t2) + ';border-radius:8px;padding:7px 12px;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit'; }

  function ligar(el) {
    var st = _est.get(el);
    var q = function (s, fn) { var b = el.querySelector(s); if (b) b.onclick = fn; };
    q('.cn-ver', function () { st.aberto = !st.aberto; desenhar(el); });
    var abrir = function (modo, loja) { st.modal = modo; st.loja = loja; st.ini = ''; st.erro = ''; st.ok = ''; desenhar(el); };
    q('.cn-ativar', function () { abrir('ativar', ''); });
    [].forEach.call(el.querySelectorAll('.cn-desfazer'), function (b) { b.onclick = function () { abrir('desfazer', b.getAttribute('data-k')); }; });
    q('.cn-cancelar', function () { st.modal = null; st.erro = ''; desenhar(el); });
    var sel = el.querySelector('#cn-loja'), okB = el.querySelector('.cn-ok');
    if (sel) sel.onchange = function () { st.loja = sel.value; okB.textContent = 'Começar' + (st.loja ? ' em ' + nomeLoja(st.loja) : ''); };
    q('.cn-ok', function () {
      if (st.salvando) return;
      var nome = (el.querySelector('#cn-nome') || {}).value || '', senha = (el.querySelector('#cn-senha') || {}).value || '';
      var modo = st.modal, loja = st.loja, ini = modo === 'ativar' ? ((el.querySelector('#cn-inicio') || {}).value || '') : null;
      st.nomeDig = nome; st.ini = ini || '';
      if (!loja) { st.erro = 'Escolha a loja que começou o cardápio novo.'; desenhar(el); return; }
      if (!nome.trim() || !senha) { st.erro = 'Preencha nome e senha do mestre.'; desenhar(el); return; }
      if (modo === 'ativar' && !ini) { st.erro = 'Escolha o dia em que o cardápio começou.'; desenhar(el); return; }
      st.salvando = true; st.erro = ''; desenhar(el);
      var p = modo === 'ativar' ? rpc('gn_cardapio_ativar', { p_id: st.v.id, p_nome: nome.trim(), p_senha: senha, p_inicio: ini, p_loja: loja })
        : rpc('gn_cardapio_desfazer', { p_id: st.v.id, p_nome: nome.trim(), p_senha: senha, p_loja: loja });
      p.then(function (r) {
        st.salvando = false; st.modal = null;
        st.ok = modo === 'ativar' ? nomeLoja(loja) + ' no cardápio novo desde ' + br(r.inicio) + ': ' + r.precos + ' preços, ' + r.novos + ' pratos novos, ' + r.saem + ' saíram.' + (r.todas ? ' Era a última: agora vale pra rede toda.' : '')
          : nomeLoja(loja) + ' voltou pro cardápio antigo.';
        if (st.opts.depois) try { st.opts.depois(modo, r); } catch (_) {}
        return render(el, st.opts);
      }).catch(function (e) { st.salvando = false; st.erro = 'Não deu: ' + e.message; desenhar(el); });
    });
  }

  window.gnCardapioNovo = { conferir: conferir, situacao: situacao, render: render };
})();
