/* ── Manutenção › Chamados no celular: uma linha por chamado (01/01/2027) ────────────────
   Pedido do Tiago (o jeito de Equipe, Escala e Banco nos outros apps); prévia aprovada com "Montar as quatro em ordem".
     • Loja, Período e Buscar numa linha só; um número só (o do menu de baixo), com urgentes e fora do prazo;
     • uma linha por chamado: o que é, onde, e há quantos dias. Urgente primeiro, depois o mais antigo;
     • tocar abre a ficha por cima (gn-manutencao-folha.js) com Pendente, Em andamento e Resolvido: um toque grava.
       Resolvido pede um segundo toque, porque apaga a foto.
   SÓ DESENHO: a ficha é o cartão de sempre (_itemCardHtml) e quem grava é o salvarStatus de sempre, lendo o mesmo <select>.
   Com todas as lojas, cada loja abre e fecha na própria lista. Resolvidos, Visitas, Gastos, Relatórios e computador iguais.
   Precisa do menu de baixo e da folha. gn_mn_lista = 'antigo' (padrão das suítes) desliga; "Mais" tem o botão que troca.
   Teste: tests/e2e/e2e_manutencao_lista.js. */
(function () {
  'use strict';
  if (window._mnLista || typeof _pendGroupsHtml !== 'function') return;
  var aberto = null, armado = null;
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function ligado() { return ler('gn_mn_lista') !== 'antigo' && ler('gn_mn_folha') !== 'antigo' && ler('gn_mn_menu') !== 'antigo' && celular() && !document.getElementById('app').classList.contains('hidden'); }
  function esc2(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function chave(m) { return m.id + '|' + (m._loja || ''); }
  function dias(m) { return m._data ? Math.max(0, Math.round((new Date(_isoHoje() + 'T12:00:00') - new Date(m._data + 'T12:00:00')) / 864e5)) : 0; }
  function passou(m) { var c = SLA_CONFIG[m.tipo || 'Estrutura']; return !!c && dias(m) > c.normal; }
  function urgente(m) { return m.prioridade === 'Urgente'; }

  var st = document.createElement('style'); st.id = 'gn-manut-lista-css';
  st.textContent = '.mnc-f{display:none}@media (max-width:767px){' + `
  body.mnc-on .filtros-wrap{display:flex;align-items:center;gap:8px;padding:10px 14px}
  body.mnc-on .filtros-wrap.hidden,body.mnc-on #loja-row-wrap,body.mnc-on .filtro-label,body.mnc-on #periodo-row{display:none}
  body.mnc-on .mnc-f{display:flex;gap:8px;flex:0 1 auto;min-width:0}
  .mnc-f label{position:relative;min-width:0}
  .mnc-f label::after{content:"▾";position:absolute;right:13px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--mut)}
  .mnc-f select{appearance:none;-webkit-appearance:none;min-height:46px;max-width:32vw;field-sizing:content;border-radius:999px;border:1px solid var(--card2);background:var(--card);color:var(--txt);font-family:inherit;font-size:16px;font-weight:800;
    padding:0 28px 0 14px;text-overflow:ellipsis;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.06)}
  body.mnc-on #busca-row{flex:1 1 84px;min-width:84px;padding:0!important}
  body.mnc-on #busca-input{min-height:46px;border-radius:999px!important;font-size:16px!important;padding:0 14px!important}
  body.mnc-on.mnc-ch #pendBadge{display:none}
  body.mnc-on #mnm-topo+div:not(.empty-state),body.mnc-on #mnm-topo+div:not(.empty-state)+div:not(.empty-state):not([data-rf]):not(.mnc-l):not(.mnc-g){display:none!important}
  body.mnc-on .mnm-hero{display:grid;grid-template-columns:auto 1fr;gap:2px 14px;align-items:center;text-align:left;padding:14px 16px}
  body.mnc-on .mnm-hero .n{grid-row:1/3;font-size:40px;letter-spacing:-1.5px}
  body.mnc-on .mnm-hero .l{margin:0;align-self:end}
  body.mnc-on .mnm-hero .s{margin:0;align-self:start;font-size:13px}
  body.mnc-on .mnm-tipos button{min-height:42px;font-size:13px}
  .mnc-l{background:var(--card);border:1px solid var(--card2);border-radius:18px;overflow:hidden;margin-top:12px}
  .mnc-l .rf-cab{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;min-height:64px;padding:10px 14px;border:0;background:none;color:var(--txt);font-family:inherit;text-align:left;cursor:pointer}
  .mnc-l>*+*{border-top:1px solid var(--card2)}
  .mnc-l i{font-style:normal;flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-size:19px;background:color-mix(in srgb,var(--laranja) 13%,transparent)}
  .mnc-l .m{flex:1;min-width:0}
  .mnc-l .m b{display:block;font-size:15px;line-height:1.25;overflow-wrap:anywhere}
  .mnc-l .m small{font-size:12.5px;color:var(--mut);line-height:1.35}
  .mnc-l .m small em{font-style:normal;font-weight:800;color:var(--erro);white-space:nowrap}.mnc-l .m small u{text-decoration:none;font-weight:800;color:var(--warn);white-space:nowrap}
  .mnc-l .d{flex:none;text-align:right;font-size:18px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums}.mnc-l .d small{display:block;font-size:11.5px;font-weight:600;color:var(--mut)}.mnc-l .d.x{color:var(--erro)}
  .mnc-l .s{flex:none;color:var(--mut);font-size:20px}
  .mnc-g{margin-top:12px;border:1px solid var(--card2);border-radius:18px;overflow:hidden;background:var(--card)}
  .mnc-g>button{display:flex;align-items:center;gap:10px;width:100%;min-height:60px;padding:10px 16px;border:0;background:none;color:var(--txt);font-family:inherit;text-align:left;cursor:pointer}
  .mnc-g>button b{flex:1;min-width:0;font-size:16px}.mnc-g>button b small{display:block;font-size:12.5px;font-weight:600;color:var(--mut)}.mnc-g>button b em{font-style:normal;color:var(--erro);font-weight:800}
  .mnc-g>button strong{font-size:20px}
  .mnc-g .mnc-l{margin:0;border-width:1px 0 0;border-radius:0}
  #mn-folha .gav>.mnc-c .icard{border:0;border-radius:0;background:none;box-shadow:none}
  #mn-folha .gav>.mnc-c :is(.iloja,.idesc,.iactions .status-sel,.iactions .btn-save){display:none}
  #mn-folha .gav>.mnc-c :is(.ihead,.ibody,.iactions){padding-left:2px;padding-right:2px}
  #mn-folha .gav>.mnc-c :is(.isetor,.icontato,.ibody div,.imeta){font-size:14px}
  #mn-folha .gav>.mnc-c :is(.bstatus,.btipo){font-size:12px!important;padding:4px 10px}
  #mn-folha .gav>.mnc-c .foto-thumb{width:100%;height:auto;max-height:240px;object-fit:cover;border-radius:16px;margin-top:10px}
  #mn-folha .gav>.mnc-c .iactions{border:0;padding-top:0}
  .mnc-b{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  .mnc-b button{min-height:52px;border-radius:999px;border:1px solid var(--card2);background:var(--card);color:var(--txt);font-family:inherit;font-size:14.5px;font-weight:800;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.08)}
  .mnc-b button[aria-pressed=true]{background:color-mix(in srgb,var(--laranja) 20%,var(--card));border-color:var(--laranja)}
  .mnc-b .r{grid-column:1/-1;background:#15803D;border-color:#15803D;color:#fff;font-size:16px}
  .mnc-b .r.sim{background:#B91C1C;border-color:#B91C1C}
  .mnc-b button:disabled{opacity:.55}
  }`;
  document.head.appendChild(st);

  // ── A linha e a ficha
  function linha(m, lojaNome) {
    var k = chave(m), t = tipoInfo(m.tipo || 'Estrutura'), n = dias(m), x = passou(m), ab = aberto === k;
    var nome = m.descricao || m.tipo || 'Chamado', sub = [esc2(m.setor || 'sem setor')];
    if (lojaNome) sub.unshift(esc2(m._loja)); if (urgente(m)) sub.push('<em>urgente</em>'); if (m.status === 'Em andamento') sub.push('<u>em andamento</u>');
    if (m._source === 'oficial') sub.push('oficial'); if (m.fotoBase64) sub.push('📷');
    return '<div class="mnc-c" data-rf="ch" data-k="' + esc2(k) + '"><button type="button" class="rf-cab" data-mnc="' + esc2(k) + '"><i aria-hidden="true">' + t.icon + '</i><span class="m"><b>' + esc2(nome) + '</b><small>' + sub.join(' · ') + '</small></span>' +
      '<span class="d' + (x ? ' x' : '') + '">' + (n ? n + 'd' : 'hoje') + '<small>' + (x ? 'atrasado' : 'aberto') + '</small></span><span class="s" aria-hidden="true">›</span></button>' + (ab ? '<div class="rf-det">' + _itemCardHtml(m) + botoes(m, k) + '</div>' : '') + '</div>';
  }
  function botoes(m, k) {
    function b(v, r, c) { return '<button type="button" data-mnc-st="' + v + '" aria-pressed="' + (m.status === v || (v === 'Pendente' && !m.status)) + '"' + (c ? ' class="' + c + '"' : '') + '>' + r + '</button>'; }
    return '<div class="mnc-b">' + b('Pendente', '⏳ Pendente') + b('Em andamento', '🔄 Em andamento') + (armado === k ? b('Resolvido', 'Toque de novo para confirmar', 'r sim') : b('Resolvido', '✅ Resolvido', 'r')) + '</div>';
  }
  function item(k) { return S.itens.filter(function (m) { return chave(m) === k; })[0]; }
  var velho = window._pendGroupsHtml;
  window._pendGroupsHtml = function (pend) {
    if (!ligado() || !pend.length) return velho.apply(this, arguments);
    var ord = pend.slice().sort(function (a, b) { return urgente(b) - urgente(a) || dias(b) - dias(a); }), lojas = [], por = {};
    ord.forEach(function (m) { var l = m._loja || '—'; if (!por[l]) { por[l] = []; lojas.push(l); } por[l].push(m); });
    if (lojas.length === 1) return '<div class="mnc-l">' + ord.map(function (m) { return linha(m); }).join('') + '</div>';
    var u = function (l) { return por[l].filter(urgente).length; };
    return lojas.sort(function (a, b) { return u(b) - u(a) || por[b].length - por[a].length; }).map(function (l) {
      var ab = S.lojasPendAbertas.has(l), n = u(l), p = por[l].filter(passou).length;
      return '<div class="mnc-g"><button type="button" data-mnc-loja="' + esc2(l) + '" aria-expanded="' + ab + '"><b>' + esc2(l) + '<small>' + (n ? '<em>' + n + (n === 1 ? ' urgente' : ' urgentes') + '</em> · ' : '') + (p ? p + ' fora do prazo' : 'no prazo') + '</small></b><strong>' + por[l].length + '</strong><span aria-hidden="true">' + (ab ? '▴' : '▾') + '</span></button>' +
        (ab ? '<div class="mnc-l">' + por[l].map(function (m) { return linha(m); }).join('') + '</div>' : '') + '</div>';
    }).join('');
  };
  // O toque na linha: a folha (gn-folha.js) embrulha esta função e leva o cartão para cima.
  window._mnListaAbrir = function (k) { aberto = aberto === k ? null : k; renderLista(); };
  window._mnLista = {
    ligado: ligado,
    por: function (k, v) { aberto = v ? k : null; armado = null; },
    titulo: function (k) { var m = item(k); return m ? [m.descricao || m.tipo || 'Chamado', (m._loja || '') + ' · ' + (m.setor || 'sem setor')] : ['Chamado', '']; },
    atraso: function (base) { return ligado() ? base.filter(passou).length : 0; }
  };
  function gravar(bt) {
    var cx = bt.closest('.mnc-c'), k = cx.getAttribute('data-k'), m = item(k), v = bt.getAttribute('data-mnc-st'), sel = m && document.getElementById('sel-' + m.id); if (!sel || v === m.status) return;
    if (v === 'Resolvido' && armado !== k) { armado = k; bt.className = 'r sim'; bt.textContent = 'Toque de novo para confirmar'; return; }
    armado = null; var bs = [].slice.call(cx.querySelectorAll('.mnc-b button')); bs.forEach(function (b) { b.disabled = true; }); sel.value = v;
    Promise.resolve(salvarStatus(m._loja, m._dataUltima || m._data, String(m.id))).then(function () {
      // Não gravou (sem internet, item que sumiu): a ficha volta a mostrar o que vale, e dá para tocar de novo.
      if (bt.isConnected && m.status !== v) { sel.value = sel.dataset.st; bs.forEach(function (b) { b.disabled = false; if (b.classList.contains('r')) { b.className = 'r'; b.textContent = '✅ Resolvido'; } }); }
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-mnc],[data-mnc-loja],[data-mnc-st]'); if (!a) return;
    if (a.hasAttribute('data-mnc-st')) gravar(a); else if (a.hasAttribute('data-mnc-loja')) toggleLojaPend(a.getAttribute('data-mnc-loja')); else window._mnListaAbrir(a.getAttribute('data-mnc'));
  });

  // ── Filtros numa linha
  function filtros() {
    var on = ligado(), b = document.body, ch = ['Visitas', 'Gastos', 'Relatórios', 'Auditoria', 'Guia', 'Registrar', 'Utensílios'].indexOf(S.filtro) < 0;
    b.classList.toggle('mnc-on', on); b.classList.toggle('mnc-ch', on && ch); if (!on) return;
    var w = document.getElementById('filtros-wrap'), f = w.querySelector('.mnc-f');
    if (!f) { f = document.createElement('div'); f.className = 'mnc-f'; w.insertBefore(f, w.firstChild);
      f.addEventListener('change', function (e) { var s = e.target; if (s.name === 'loja') setLojaFiltro(s.value); else setPeriodo(s.value); }); }
    function sel(nome, rot, ops, v) { return '<label><select name="' + nome + '" aria-label="' + rot + '">' + ops.map(function (o) { return '<option value="' + esc2(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc2(o[1]) + '</option>'; }).join('') + '</select></label>'; }
    var h = (isMaster() ? sel('loja', 'Loja', [['Todas', 'Todas']].concat(LOJAS_LISTA.map(function (l) { return [l, l]; })), S.lojaFiltro) : '') + sel('periodo', 'Período', PERIODOS.map(function (p) { return [p.key, p.label]; }), S.periodo);
    if (f.__h !== h) { f.__h = h; f.innerHTML = h; }
    var bi = document.getElementById('busca-input'); if (bi) bi.placeholder = '🔍 Buscar';
  }
  function embrulhar(nome, depois) { var o = window[nome]; if (typeof o !== 'function') return; window[nome] = function () { var r = o.apply(this, arguments); try { depois(); } catch (e) { window.gnLogError && window.gnLogError('manutencao:lista', e); } return r; }; for (var k in o) window[nome][k] = o[k]; }
  embrulhar('renderFiltros', filtros); embrulhar('renderBotNav', filtros);
  // O aviso "N itens pendentes" ao abrir repetia o número logo abaixo. O de chamado NOVO continua.
  embrulhar('verificarNovos', function () { var b = document.getElementById('alertBanner'); if (ligado() && b && /^🔧/.test(b.textContent.trim())) fecharAlerta(); });
  window._mnListaTrocar = function (v) { try { localStorage.setItem('gn_mn_lista', v); } catch (e) {} aberto = null; renderFiltros(); renderLista(); };
})();
