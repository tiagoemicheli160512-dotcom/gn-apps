/* ── Painel › 🎉 Cartão: montar, ver e enviar um cartão especial — 24/12/2026 ─────────────────
   Botão ao lado do "🚨 Alertar lojas", só para o mestre. Escolhe a data (gn-cartao.js › TEMAS), muda
   o texto, vê como vai aparecer, escolhe quem recebe e de quando até quando. Enviar grava por
   gn_cartao_enviar (crachá de mestre conferido no banco). Embaixo, os cartões já enviados: quem viu,
   quem falta e "Tirar do ar".
   - Todas as lojas que operam e o escritório já vêm marcados. A Maglia aparece desmarcada (regra do
     projeto: só entra quando é escolhida pelo nome).
   - Datas: véspera e dia (decisão do Tiago: Natal 24 e 25, Ano Novo 31 e 1º), uma vez em cada dia.
     Dá para mudar as duas datas na tela.
   - "Imagem para o WhatsApp": o mesmo cartão em foto, para quem não tem usuário no app. */
(function () {
  'use strict';
  var E = null;   // rascunho aberto
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function mais(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function dm(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) : ''; }
  function nomeLoja(k) { if (k === 'GERAL') return 'Escritório e supervisão'; var l = window.gnLojaPorChave && window.gnLojaPorChave(k); return (l && l.display) || k; }

  function domingo(ano, mes, n) { var d = new Date(ano, mes, 1, 12); d.setDate(1 + (7 - d.getDay()) % 7 + 7 * (n - 1)); return iso(d); }
  function pascoa(a) {   // Meeus
    var g = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, h = Math.floor((c + 8) / 25), i = Math.floor((c - h + 1) / 3), j = (19 * g + c - e - i + 15) % 30, k = Math.floor(d / 4), l = d % 4, m = (32 + 2 * f + 2 * k - j - l) % 7, n = Math.floor((g + 11 * j + 22 * m) / 451), q = j + m - 7 * n + 114;
    return a + '-' + ('0' + Math.floor(q / 31)).slice(-2) + '-' + ('0' + (q % 31 + 1)).slice(-2);
  }
  function dataNo(k, a) {
    return { natal: a + '-12-25', anonovo: a + '-01-01', maes: domingo(a, 4, 2), pais: domingo(a, 7, 2), criancas: a + '-10-12', pascoa: pascoa(a), mulher: a + '-03-08', trabalhador: a + '-05-01' }[k] || null;
  }
  // Próxima vez da data e o período padrão do cartão (véspera e dia).
  function periodo(k, hoje) {
    var a = +hoje.slice(0, 4), d = dataNo(k, a);
    if (!d) return { data: null, de: hoje, ate: mais(hoje, 2) };
    if (d < hoje) d = dataNo(k, a + 1);
    var de = mais(d, -1); return { data: d, de: de < hoje ? hoje : de, ate: d };
  }
  function ordem(hoje) { return Object.keys(window.gnCartao.TEMAS).sort(function (x, y) { return (periodo(x, hoje).data || '9999').localeCompare(periodo(y, hoje).data || '9999'); }); }

  var css = '#gnc-painel{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.75);display:flex;align-items:flex-end;justify-content:center}' +
    '#gnc-painel .cx{background:var(--s2);color:var(--t1);width:100%;max-width:560px;max-height:94vh;overflow-y:auto;border-radius:18px 18px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom));box-sizing:border-box}' +
    '#gnc-painel *{box-sizing:border-box}#gnc-painel .tp{display:flex;align-items:center;gap:10px;margin-bottom:12px}#gnc-painel h3{flex:1;margin:0;font-size:18px;font-weight:800}' +
    '#gnc-painel .x{width:40px;height:40px;border-radius:50%;border:1px solid var(--b2);background:var(--s1);color:var(--t1);font-size:17px;cursor:pointer}' +
    '#gnc-painel .tm{display:flex;align-items:flex-start;gap:10px;overflow-x:auto;padding:2px 2px 10px;margin:0 -2px}' +
    '#gnc-painel .tm button{flex:0 0 92px;padding:0;border:3px solid transparent;border-radius:14px;background:none;cursor:pointer;color:var(--t1);font-family:inherit;font-weight:700;font-size:11.5px;line-height:1.2}' +
    '#gnc-painel .tm button.on{border-color:#e8580a}#gnc-painel .tm span{position:relative;display:block;height:112px;border-radius:11px;overflow:hidden;margin-bottom:5px}#gnc-painel .tm svg{position:absolute;inset:0;width:100%;height:100%}' +
    '#gnc-painel label.c{display:block;font-size:12.5px;font-weight:700;color:var(--t2);margin-top:12px}#gnc-painel .in{width:100%;margin-top:5px;border:1px solid var(--b3);border-radius:10px;padding:11px;font-size:16px;font-family:inherit;background:var(--s1);color:var(--t1);min-width:0}' +
    '#gnc-painel textarea.in{min-height:150px;resize:vertical;line-height:1.4}#gnc-painel .du{display:grid;grid-template-columns:1fr 1fr;gap:10px}#gnc-painel .nt{font-size:12px;color:var(--t3);line-height:1.4;margin-top:6px}' +
    '#gnc-painel .lj{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:2px 10px;margin-top:4px}#gnc-painel .lj label{display:flex;align-items:center;gap:8px;min-height:38px;font-size:13.5px}#gnc-painel .lj input{width:18px;height:18px;accent-color:#e8580a;flex-shrink:0}' +
    '#gnc-painel .bt{display:block;width:100%;min-height:50px;border-radius:12px;border:1px solid var(--b3);background:var(--s1);color:var(--t1);font-family:inherit;font-weight:800;font-size:14.5px;cursor:pointer;margin-top:10px}#gnc-painel .bt.env{background:#c2410c;border-color:#c2410c;color:#fff}#gnc-painel .bt:disabled{opacity:.6}' +
    '#gnc-painel .er{color:#b91c1c;font-size:13px;font-weight:700;line-height:1.4;margin-top:10px}#gnc-painel .er:empty{display:none}#gnc-painel .hs{border-top:1px solid var(--b2);margin-top:20px;padding-top:14px}#gnc-painel .hs h4{margin:0 0 6px;font-size:14.5px}' +
    '#gnc-painel .it{border:1px solid var(--b2);border-radius:12px;padding:11px 12px;margin-top:8px;font-size:13px;line-height:1.45}#gnc-painel .it summary{cursor:pointer;color:var(--t2);padding:6px 0}#gnc-painel .it button{border:1px solid var(--b3);background:none;color:var(--t1);border-radius:9px;min-height:38px;padding:0 12px;font-family:inherit;font-weight:700;font-size:12.5px;cursor:pointer;margin-top:4px}';

  function mestre() { try { return !!session && String(session.cargo || '').toLowerCase() === 'mestre'; } catch (e) { return false; } }
  function quem() { return { usuarioId: session && session.id, nome: session && session.nome, app: 'gn-home:cartao' }; }
  function botao() { return mestre() ? '<button onclick="event.preventDefault();event.stopPropagation();gnCartaoPainel.abrir()" style="background:#c2410c;border:none;border-radius:7px;color:#fff;font-size:11px;font-weight:700;cursor:pointer;padding:5px 10px;white-space:nowrap;flex-shrink:0">🎉 Cartão</button>' : ''; }

  function escolher(k) {
    var t = window.gnCartao.tema(k), p = periodo(k, iso(new Date()));
    E.tema = k; E.titulo = t.titulo; E.msg = t.msg; E.de = p.de; E.ate = p.ate; E.data = p.data; E.mexeu = false;
  }
  function abrir() {
    if (!mestre()) return;
    if (!document.getElementById('gnc-painel-css')) { var st = document.createElement('style'); st.id = 'gnc-painel-css'; st.textContent = css; document.head.appendChild(st); }
    var velho = document.getElementById('gnc-painel'); if (velho) return;
    E = { ass: window.gnCartao.ASSINATURA, lista: null };
    escolher(ordem(iso(new Date()))[0]);
    var el = document.createElement('div'); el.id = 'gnc-painel'; el.innerHTML = '<div class="cx"></div>';
    document.body.appendChild(el);
    if (typeof _registrarTelaSobreposta === 'function') _registrarTelaSobreposta(el);
    desenhar(); carregar();
  }
  function fechar() { if (typeof fecharTelaSobreposta === 'function') fecharTelaSobreposta(); else { var e = document.getElementById('gnc-painel'); if (e) e.remove(); } }
  function desenhar() {
    var cx = document.querySelector('#gnc-painel .cx'); if (!cx) return;
    var hoje = iso(new Date()), G = window.gnCartao, lojas = (window.gnLojasOperando ? window.gnLojasOperando() : window.GN_LOJAS || []);
    var lbl = function (k, m) { return '<label><input type="checkbox" class="gnc-lj" value="' + esc(k) + '"' + (m ? ' checked' : '') + '>' + esc(nomeLoja(k)) + '</label>'; };
    cx.innerHTML = '<div class="tp"><h3>🎉 Enviar cartão</h3><button type="button" class="x" aria-label="Fechar">✕</button></div>' +
      '<div class="tm">' + ordem(hoje).map(function (k) { var d = periodo(k, hoje).data; return '<button type="button" data-k="' + k + '"' + (k === E.tema ? ' class="on"' : '') + '><span>' + G.svg(k, (d || hoje).slice(0, 4)).replace(/gncCeu/g, 'gncCeu_' + k).replace(/gncChao/g, 'gncChao_' + k) + '</span>' + esc(G.TEMAS[k].nome) + (d ? '<br>' + dm(d) : '') + '</button>'; }).join('') + '</div>' +
      '<label class="c">Título<input class="in" id="gnc-tit" maxlength="40"></label><label class="c">Mensagem<textarea class="in" id="gnc-msg" maxlength="420"></textarea></label><label class="c">Assinatura<input class="in" id="gnc-ass" maxlength="60"></label>' +
      '<div class="du"><label class="c">Aparece a partir de<input type="date" class="in" id="gnc-de" min="' + hoje + '"></label><label class="c">Até o dia<input type="date" class="in" id="gnc-ate" min="' + hoje + '"></label></div>' +
      '<div class="nt">Cada pessoa vê uma vez por dia, ao abrir qualquer app nesse período. Não trava nada: um toque fecha.</div>' +
      '<label class="c" style="margin-bottom:0">Quem recebe</label><div class="lj">' + lojas.filter(function (l) { return l.userKey !== 'MAGLIA'; }).map(function (l) { return lbl(l.userKey, true); }).join('') + lbl('GERAL', true) + (lojas.some(function (l) { return l.userKey === 'MAGLIA'; }) ? lbl('MAGLIA', false) : '') + '</div>' +
      '<div class="er" role="alert"></div><button type="button" class="bt" id="gnc-ver">👁 Ver como vai aparecer</button><button type="button" class="bt env" id="gnc-env">🎉 Enviar cartão</button><button type="button" class="bt" id="gnc-img">📲 Imagem para o WhatsApp</button>' +
      '<div class="nt">A imagem serve para o grupo de quem não tem usuário no app, como cozinha e salão.</div><div class="hs"><h4>Cartões enviados</h4><div id="gnc-lista"></div></div>';
    campos(); listar();
    cx.querySelector('.x').onclick = fechar;
    cx.querySelectorAll('.tm button').forEach(function (b) { b.onclick = function () {
      ler(); if (b.dataset.k === E.tema) return;
      if (E.mexeu && !confirm('Trocar para "' + G.TEMAS[b.dataset.k].nome + '"?\n\nO texto que você escreveu será trocado pelo dessa data.')) return;
      escolher(b.dataset.k); campos(); erro('');
      cx.querySelectorAll('.tm button').forEach(function (x) { x.classList.toggle('on', x === b); });
    }; });
    cx.querySelector('#gnc-ver').onclick = function () { ler(); if (validar(true)) G.mostrar(cartao(), null, 'Fechar a prévia'); };
    cx.querySelector('#gnc-env').onclick = enviar;
    cx.querySelector('#gnc-img').onclick = function () { ler(); if (validar(true)) imagem(cartao()); };
  }
  function g(id) { return document.getElementById(id); }
  function campos() { g('gnc-tit').value = E.titulo; g('gnc-msg').value = E.msg; g('gnc-ass').value = E.ass; g('gnc-de').value = E.de; g('gnc-ate').value = E.ate; }
  function ler() {
    var t = window.gnCartao.tema(E.tema);
    E.titulo = g('gnc-tit').value.trim(); E.msg = g('gnc-msg').value.trim(); E.ass = g('gnc-ass').value.trim(); E.de = g('gnc-de').value; E.ate = g('gnc-ate').value;
    E.mexeu = E.titulo !== t.titulo || E.msg !== t.msg;
    E.lojas = Array.prototype.map.call(document.querySelectorAll('#gnc-painel .gnc-lj:checked'), function (c) { return c.value; });
  }
  function cartao() { return { tema: E.tema, titulo: E.titulo, mensagem: E.msg, assinatura: E.ass, ate: E.ate }; }
  function erro(t, ok) { var e = document.querySelector('#gnc-painel .er'); if (e) { e.textContent = t; e.style.color = ok ? '#15803d' : ''; } }
  function validar(soTexto) {
    var m = !E.titulo || !E.msg ? 'Escreva o título e a mensagem.' : soTexto ? '' : !E.lojas.length ? 'Escolha quem recebe o cartão.' : !E.de || !E.ate ? 'Preencha as duas datas.' : E.ate < E.de ? 'A data final está antes da inicial.' : E.ate < iso(new Date()) ? 'Esse período já passou.' : mais(E.de, 31) < E.ate ? 'O cartão pode ficar no máximo 31 dias.' : '';
    erro(m); return !m;
  }
  async function enviar() {
    ler(); if (!validar()) return;
    var bt = g('gnc-env'), hoje = iso(new Date()), igual = (E.lista || []).filter(function (c) { return estado(c, hoje) !== 'fim' && c.tema === E.tema; });
    if (igual.length && !confirm('Já existe um cartão "' + igual[0].titulo + '" ' + (estado(igual[0], hoje) === 'ar' ? 'no ar' : 'programado') + '.\n\nEnviar outro mesmo assim? As pessoas vão ver os dois.')) return;
    var lojas = E.lojas.filter(function (k) { return k !== 'GERAL'; }).length;
    if (!confirm('Enviar "' + E.titulo + '"?\n\nQuem recebe: ' + lojas + ' loja' + (lojas === 1 ? '' : 's') + (E.lojas.indexOf('GERAL') >= 0 ? ' e o escritório' : '') + '\nAparece: de ' + dm(E.de) + ' até ' + dm(E.ate))) return;
    bt.disabled = true; bt.textContent = 'Enviando…';
    var r = await window.gnRpcCracha('gn_cartao_enviar', { p_tema: E.tema, p_titulo: E.titulo, p_mensagem: E.msg, p_assinatura: E.ass, p_lojas: E.lojas, p_de: E.de, p_ate: E.ate }, quem());
    if (!g('gnc-env')) return;
    bt.disabled = false; bt.textContent = '🎉 Enviar cartão';
    if (!r || !r.ok) { erro('O cartão não foi enviado. ' + ((r && r.erro) || 'Tente de novo.')); return; }
    window.gnCartao.limparCopia();
    erro(E.de > hoje ? '✅ Programado: começa a aparecer em ' + dm(E.de) + '.' : '✅ Enviado! Aparece para cada pessoa ao abrir o app.', true);
    carregar();
  }
  function estado(c, hoje) { return c.encerrado_em || c.ate < hoje ? 'fim' : c.de > hoje ? 'prog' : 'ar'; }
  async function carregar() {
    // Sem crachá guardado não pede senha só para abrir a tela: a lista aparece depois do envio.
    if (!window.gnCrachaDe || !window.gnCrachaDe(session && session.id)) { if (E) E.lista = null; listar('Aparecem aqui depois que você confirmar sua senha no primeiro envio.'); return; }
    var r = await window.gnRpcCracha('gn_cartoes_listar', {}, quem());
    if (!E) return;
    if (r && r.ok) { E.lista = r.data || []; listar(); } else listar('Não consegui ler os cartões enviados agora.');
  }
  function porLoja(l) { var o = {}; l.forEach(function (p) { (o[p.loja] = o[p.loja] || []).push(p.nome); }); return Object.keys(o).map(function (k) { return '<b>' + esc(nomeLoja(k)) + ':</b> ' + esc(o[k].join(', ')); }).join('<br>'); }
  function listar(aviso) {
    var el = g('gnc-lista'), hoje = iso(new Date()); if (!el) return;
    if (aviso || !E.lista) { el.innerHTML = '<div class="nt">' + esc(aviso || 'Carregando…') + '</div>'; return; }
    el.innerHTML = E.lista.map(function (c) {
      var s = estado(c, hoje), v = c.viram.length, tot = v + c.faltam.length;
      return '<div class="it"><b>' + esc(window.gnCartao.tema(c.tema).ico + ' ' + c.titulo) + '</b><br>' + (s === 'ar' ? '🟢 No ar até ' + dm(c.ate) : s === 'prog' ? '📅 Programado: ' + dm(c.de) + ' a ' + dm(c.ate) : 'Encerrado') + ' · ' + v + ' de ' + tot + ' viram' +
        (tot && s !== 'prog' ? '<details><summary>Ver quem viu e quem falta</summary>' + (v ? '<div>✅ Viram<br>' + porLoja(c.viram) + '</div>' : '') + (c.faltam.length ? '<div style="margin-top:8px">⏳ Ainda não<br>' + porLoja(c.faltam) + '</div>' : '') + '</details>' : '') +
        (s !== 'fim' ? '<button type="button" data-id="' + c.id + '">Tirar do ar</button>' : '') + '</div>';
    }).join('') || '<div class="nt">Nenhum cartão enviado ainda.</div>';
    el.querySelectorAll('button[data-id]').forEach(function (b) { b.onclick = async function () {
      if (!confirm('Tirar este cartão do ar?\n\nQuem ainda não viu não verá mais.')) return;
      b.disabled = true;
      var r = await window.gnRpcCracha('gn_cartao_encerrar', { p_id: Number(b.dataset.id) }, quem());
      if (!r || !r.ok) { b.disabled = false; alert('Não consegui tirar do ar. ' + ((r && r.erro) || 'Tente de novo.')); return; }
      window.gnCartao.limparCopia(); carregar();
    }; });
  }

  // O mesmo cartão em imagem 1080 × 1920. Devolve o canvas.
  function pintar(c) {
    return new Promise(function (ok, ruim) {
      var G = window.gnCartao, t = G.tema(c.tema), im = new Image();
      im.onerror = function () { ruim(new Error('imagem')); };
      im.onload = function () {
        var cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; var x = cv.getContext('2d');
        x.drawImage(im, 0, 0, 1080, 1920); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
        var F = 'Georgia,"Times New Roman",serif';
        var linhas = function (txt, larg) { var out = []; String(txt).split('\n').forEach(function (p) { if (!p.trim()) { out.push(''); return; } var l = ''; p.split(/\s+/).forEach(function (w) { var n = l ? l + ' ' + w : w; if (l && x.measureText(n).width > larg) { out.push(l); l = w; } else l = n; }); out.push(l); }); return out; };
        // Texto longo diminui até caber em cima do desenho.
        for (var f = 1; ; f -= .05) {
          x.font = 'bold ' + Math.round(112 * f) + 'px ' + F; var tl = linhas(c.titulo, 940);
          x.font = Math.round(46 * f) + 'px ' + F; var ml = linhas(c.mensagem, 900);
          var alt = 150 + tl.length * 122 * f + ml.reduce(function (s, l) { return s + (l ? 64 : 34) * f; }, 0) + 90 * f;
          if (alt < 960 || f < .6) break;
        }
        var y = 60 + 122 * f; x.fillStyle = t.tit; x.font = 'bold ' + Math.round(112 * f) + 'px ' + F;
        tl.forEach(function (l) { x.fillText(l, 540, y); y += 122 * f; });
        x.fillStyle = t.txt; x.font = Math.round(46 * f) + 'px ' + F; y -= 20 * f;
        ml.forEach(function (l) { if (l) x.fillText(l, 540, y); y += (l ? 64 : 34) * f; });
        if (c.assinatura) { x.fillStyle = t.tit; x.font = 'italic bold ' + Math.round(42 * f) + 'px ' + F; x.fillText(c.assinatura, 540, y + 20 * f); }
        ok(cv);
      };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(G.svg(c.tema, G.anoDe(c)));
    });
  }
  async function imagem(c) {
    try {
      var cv = await pintar(c), blob = await new Promise(function (r) { cv.toBlob(r, 'image/png'); });
      var nome = 'cartao-' + c.tema + '.png', arq = new File([blob], nome, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [arq] })) { try { await navigator.share({ files: [arq] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 20000);
      erro('✅ Imagem salva neste aparelho.', true);
    } catch (e) { erro('Não consegui montar a imagem neste aparelho.'); }
  }
  window.gnCartaoPainel = { abrir: abrir, botao: botao, periodo: periodo, dataNo: dataNo, pintar: pintar };
})();
