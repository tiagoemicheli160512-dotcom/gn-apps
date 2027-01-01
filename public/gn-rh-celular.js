/* ── RH no CELULAR: menu de 5 e uma linha por pessoa (01/01/2027) ────────────────────────
   Pedido do Tiago: levar para os outros apps o jeito de Equipe, Escala e Banco. Prévia aprovada ("Montar as quatro em ordem").
     • Embaixo, no lugar da fila de 14 botões que corria para o lado: Operações, Financeiro, Despesas, Equipe e Mais.
       As abas de cada parte ficam em botões no alto; a parte abre na última aba usada.
     • Equipe: Pessoas (o Dossiê, quem tem mais falta primeiro), Banco (maior saldo primeiro) e Escala (os 7 dias na largura).
     • A loja vira um botão só, no lugar da fila de 13. Nenhuma tabela passa da borda.
   É SÓ O DESENHO: quem desenha é o render de sempre; aqui se lê o que ele escreveu e se arruma. Contas, permissões, busca,
   janela de horário, WhatsApp, PDF e CSV iguais. Quem vê cada aba é o botão dela na fila antiga, que fica escondida.
   Vale abaixo de 768 px. gn_rh_menu = 'antigo' (padrão das suítes) fica como antes; "Mais" tem o botão que troca.
   Carrega ANTES do gn-rh-folha.js: a folha ‹ › segue a ordem da lista. Teste: tests/e2e/e2e_rh_celular.js. */
(function () {
  'use strict';
  if (window._rhCelular) return;
  var CHAVE = 'gn_rh_menu';
  // [chave, ícone, nome, abas]; aba = [chave do app, nome, parte da tela]. Aba nova: botão na .nav-bottom E aqui.
  var PARTES = [['op', '📊', 'Operações', [['operacoes', 'Operações'], ['auditoria', 'Auditoria']]],
    ['fin', '💰', 'Financeiro', [['financeiro', 'Fechamentos'], ['comparativo', 'Comparativo'], ['vencimentos', 'Boletos'], ['avarias', 'Avarias']]],
    ['desp', '💸', 'Despesas', [['despesas', 'Despesas']]],
    ['eq', '👥', 'Equipe', [['dossie', 'Pessoas'], ['rh', 'Banco', 'banco'], ['rh', 'Escala', 'escala'], ['rh', 'Setores', 'setor'], ['ferias', 'Férias'], ['admissoes', 'Admissões'], ['documentos', 'Documentos']]]];
  var vista = 'banco', ultima = {};
  function id(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function cel() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function ligado() { try { return cel() && localStorage.getItem(CHAVE) !== 'antigo'; } catch (e) { return false; } }
  function aba() { try { return S.tab; } catch (e) { return ''; } }
  function visivel(k) { var b = document.querySelector('.nav-btn[data-tab="' + k + '"]'); return !!b && b.style.display !== 'none'; }
  function selo(k) { var b = id(k + '-badge'); return b && b.style.display !== 'none' ? +b.textContent.trim() || 0 : 0; }
  function num(t) { return parseFloat(String(t).replace(/[^\d.\-+]/g, '')) || 0; }
  function horas(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + String(Math.abs(Math.round(v * 10) / 10)).replace('.', ',') + 'h'; }
  function iniciais(n) { var p = String(n).trim().split(/\s+/); return ((p[0] || '')[0] || '') + ((p.length > 1 ? p[p.length - 1] : '')[0] || ''); }

  var css = '#rhm-nav,#rhm-abas,#rhm-mais,.rhm-loja,.rhm-lista,.rhm-oc{display:none}@media (max-width:767px){' + `
  .rhm-on .loja-metrics{grid-template-columns:repeat(3,minmax(0,1fr))}.rhm-on .loja-metric:nth-child(3){border-right:0}.rhm-on .loja-metric:nth-child(n+4){border-top:1px solid var(--border)}.rhm-on .loja-metric-lbl{font-size:10px}
  body.rhm-on .nav-bottom:not(#rhm-nav){display:none}
  body.rhm-on #rhm-nav{display:grid;grid-template-columns:repeat(var(--n,5),minmax(0,1fr));height:auto;overflow:visible;padding:7px 6px calc(8px + env(safe-area-inset-bottom,0px))}
  #rhm-nav button{border:0;background:none;font-family:inherit;color:var(--muted);display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11.5px;font-weight:800;min-height:54px;padding:0;position:relative;cursor:pointer}
  #rhm-nav b{width:58px;height:32px;border-radius:16px;display:grid;place-items:center;font-size:19px;line-height:1}
  #rhm-nav .on{color:var(--text)}
  #rhm-nav .on b{background:color-mix(in srgb,var(--accent) 20%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 48%,transparent)}
  #rhm-nav i,#rhm-abas i{font-style:normal;font-size:10.5px;font-weight:800;background:#C81E1E;color:#fff;border-radius:999px;padding:1px 5px;min-width:17px;text-align:center}
  #rhm-nav i{position:absolute;top:-2px;right:calc(50% - 33px)}
  body.rhm-on #rhm-abas:not(:empty){display:flex;flex-wrap:wrap;gap:7px;padding:10px 14px 2px;flex-shrink:0}
  #rhm-abas .ftab{flex:1 1 auto;min-height:40px;padding:0 12px;font-size:13px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:6px}
  #rhm-abas.q .ftab{padding:0 8px;font-size:12.5px;gap:4px}
  body.rhm-on #content{padding-bottom:20px}
  body.rhm-on[data-rhm=rh] #content>.sec-header,body.rhm-on[data-rhm=dossie] #content>.sec-header .sec-title{display:none}
  body.rhm-on[data-rhm=rh][data-rhmv=banco] [data-rhm-c]:not([data-rhm-c=banco]),body.rhm-on[data-rhm=rh][data-rhmv=escala] [data-rhm-c]:not([data-rhm-c=escala]),body.rhm-on[data-rhm=rh][data-rhmv=setor] [data-rhm-c]:not([data-rhm-c=setor]){display:none}
  body.rhm-on .filter-row{flex-wrap:wrap;overflow:visible}
  body.rhm-on .filter-row .ftab{min-height:40px}
  body.rhm-on .filter-row.rhm-virou{display:none}
  body.rhm-on .rhm-loja{display:block;position:relative;margin-bottom:12px}
  .rhm-loja select{appearance:none;-webkit-appearance:none;width:100%;min-height:46px;border-radius:999px;border:1px solid var(--border);background:var(--surf);color:var(--text);font-family:inherit;font-size:16px;font-weight:800;padding:0 40px 0 18px;cursor:pointer}
  .rhm-loja::after{content:"▾";position:absolute;right:18px;top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none}
  body.rhm-on #content input[type=search]{min-height:44px;font-size:16px!important;border-radius:999px!important;padding:0 16px!important}
  body.rhm-on .stat{min-width:0;padding:10px 8px 9px}
  body.rhm-on .stat-row:not([style*="repeat(2"]){grid-template-columns:repeat(3,minmax(0,1fr))!important}
  body.rhm-on .stat-row[style*="repeat(2"]{grid-template-columns:repeat(2,minmax(0,1fr))!important}
  body.rhm-on .stat-val{font-family:inherit;font-size:clamp(15px,4.6vw,22px);letter-spacing:-.4px;line-height:1.15;overflow-wrap:anywhere}
  body.rhm-on .stat-lbl{font-size:12px;letter-spacing:0;text-transform:none;font-weight:600;line-height:1.25}
  body.rhm-on[data-rhm=despesas] #content>.card{padding:13px 14px}
  body.rhm-on[data-rhm=despesas] #content>.card .rf-botao{min-height:40px}
  /* Dossiê: sem a faixa que cobria o título; uma linha por pessoa */
  body.rhm-on[data-rhm=dossie] #content>div:first-child:not(.rhm-loja)[style*="sticky"]{display:none!important}
  body.rhm-on[data-rhm=dossie] #content .doss-card{margin:0;border-radius:0;border-top-width:0}
  body.rhm-on[data-rhm=dossie] #content .doss-card.rhm-1{border-top-width:1px;border-radius:16px 16px 0 0}
  body.rhm-on[data-rhm=dossie] #content .doss-card.rhm-u{border-radius:0 0 16px 16px;margin-bottom:14px}
  body.rhm-on[data-rhm=dossie] #content .doss-card.rhm-1.rhm-u{border-radius:16px}
  body.rhm-on #content .doss-card .doss-stats{display:none}
  body.rhm-on #content .doss-hdr{min-height:62px;padding:9px 14px;gap:12px}
  body.rhm-on #content .doss-hdr::before{content:attr(data-ini);flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--text)}
  body.rhm-on #content .doss-nome{font-size:15px;white-space:normal}
  body.rhm-on #content .doss-meta{font-size:12.5px;line-height:1.35}
  body.rhm-on #content .doss-meta.rhm-tem{display:none}
  body.rhm-on #content .rhm-oc{display:block;font-size:12.5px;color:var(--muted);line-height:1.35;margin-top:2px}
  .rhm-oc b{font-weight:800;color:var(--red)}.rhm-oc b.at{color:var(--amber)}
  body.rhm-on #content .doss-hdr .rhm-bh{font-size:18px!important;letter-spacing:-.4px}
  /* Banco e Escala: lista no lugar da tabela, que continua no HTML */
  body.rhm-on .rhm-tem>.rh-table-wrap{display:none}
  body.rhm-on .rhm-lista{display:block}
  .rhm-p{display:flex;align-items:center;gap:12px;padding:10px 14px;min-height:62px;border-top:1px solid var(--border)}
  .rhm-p:first-child{border-top:0}
  .rhm-p>i{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:13px;font-weight:800;background:color-mix(in srgb,var(--accent) 14%,transparent)}
  .rhm-p>div{flex:1;min-width:0}.rhm-p>div>b{display:block;font-size:15px;line-height:1.25;overflow-wrap:anywhere}.rhm-p small{font-size:12.5px;color:var(--muted);line-height:1.35}
  .rhm-p>strong{flex:none;font-size:19px;font-weight:800;letter-spacing:-.4px;font-variant-numeric:tabular-nums;text-align:right}.rhm-p>strong small{display:block;font-weight:600;letter-spacing:0}
  .rhm-g{color:var(--green)}.rhm-r{color:var(--red)}
  .rhm-h{padding:14px 16px;display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--border)}.rhm-h strong{font-size:32px;line-height:1;letter-spacing:-1px;font-variant-numeric:tabular-nums}.rhm-h span{font-size:13px;color:var(--muted);line-height:1.35}
  .rhm-e{padding:11px 12px 12px;border-top:1px solid var(--border)}.rhm-e:first-child{border-top:0}
  .rhm-e>div{display:flex;align-items:flex-start;gap:8px}.rhm-e>div>div{flex:1;min-width:0}.rhm-e>div>div>div:first-child{font-size:15px!important}.rhm-e>div>div [style*="font-size:9px"]{font-size:12px!important}
  .rhm-e>div>strong{font-size:16px;text-align:right}.rhm-e>div>strong small{display:block;font-size:11.5px;font-weight:600;color:var(--muted)}
  .rhm-d{display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px!important;margin-top:8px}
  .rhm-d>span{text-align:center;font-size:11px;color:var(--muted);line-height:1.25}.rhm-d .day-pill{display:flex;align-items:center;justify-content:center;width:100%;min-width:0;height:28px;margin:2px 0;font-size:11.5px;box-sizing:border-box}
  /* Fechamentos: cada caixa em duas linhas, com nome em cada valor */
  body.rhm-on .fin-table.rhm-f,body.rhm-on .fin-table.rhm-f tbody{display:block}
  body.rhm-on .fin-table.rhm-f thead{display:none}
  body.rhm-on .fin-table.rhm-f tr{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px 6px;padding:10px 12px;border-bottom:1px solid var(--border);align-items:center}
  body.rhm-on .fin-table.rhm-f td{display:block;padding:0!important;border:0!important;text-align:left!important;min-width:0;overflow-wrap:anywhere}
  .rhm-f tr>td:nth-child(1){grid-column:1/7;grid-row:1;font-size:14px;font-weight:700}.rhm-f tr>td:nth-child(2){grid-column:1/7;grid-row:2;font-size:12px}
  body.rhm-on .rhm-f tr>td:nth-child(4){grid-column:7/11;grid-row:1/3;font-size:15px;text-align:right!important;white-space:nowrap}
  body.rhm-on .rhm-f tr>td:nth-child(8){grid-column:11/13;grid-row:1/3;text-align:right!important}
  .rhm-f tr>td:nth-child(3){grid-column:1/4}.rhm-f tr>td:nth-child(5){grid-column:4/7}.rhm-f tr>td:nth-child(6){grid-column:7/10}.rhm-f tr>td:nth-child(7){grid-column:10/13}
  body.rhm-on .rhm-f tr>td:is(:nth-child(5),:nth-child(6),:nth-child(7)){font-size:12px!important;white-space:nowrap}
  .rhm-f td[data-l]::before{content:attr(data-l);display:block;font-family:inherit;font-size:11px;color:var(--muted)}
  body.rhm-on .fin-table.rhm-f tr.rhm-t{display:flex;justify-content:space-between;gap:10px}
  body.rhm-on .rhm-f tr.rhm-t td{font-size:12.5px!important;white-space:nowrap}.rhm-f tr.rhm-t td:empty{display:none!important}
  body.rhm-on .rhm-f .num,body.rhm-on .fin-total{font-family:inherit;font-variant-numeric:tabular-nums}
  body.rhm-on .rhm-f button{min-width:36px;min-height:36px}
  #rhm-mais.on{display:flex;position:fixed;inset:0;z-index:160;background:var(--veu,rgba(0,0,0,.45));align-items:flex-end}
  #rhm-mais>div{width:100%;box-sizing:border-box;background:var(--bg);border-radius:22px 22px 0 0;padding:14px 16px calc(20px + env(safe-area-inset-bottom,0px));display:grid;gap:9px}
  #rhm-mais h3{margin:0 0 2px;font-size:17px;text-align:center}
  #rhm-mais button{min-height:52px;border-radius:16px;border:1px solid var(--border);background:var(--surf);color:var(--text);font-family:inherit;font-size:15px;font-weight:700;text-align:left;padding:0 16px;cursor:pointer;box-shadow:0 2px 0 var(--border)}
  #rhm-mais .x{background:none;border:0;box-shadow:none;text-align:center;color:var(--muted)}
  #rhm-volta{display:none}body:not(.rhm-on) #rhm-volta{display:block;flex:0 0 92px;border:0;background:none;color:var(--muted);font-family:inherit;font-size:11px;font-weight:700;cursor:pointer}
  }`;
  var st = document.createElement('style'); st.id = 'gn-rh-celular-css'; st.textContent = css; document.head.appendChild(st);

  // ── O menu e as abas da parte
  function abasDe(p) { return p[3].filter(function (a) { return visivel(a[0]); }); }
  function parteDe(t) { return PARTES.filter(function (p) { return p[3].some(function (a) { return a[0] === t; }); })[0] || null; }
  function soma(p) { var n = 0; ['admissoes', 'avarias'].forEach(function (k) { if (visivel(k) && p[3].some(function (a) { return a[0] === k; })) n += selo(k); }); return n; }
  function por(e, h) { if (e && e.__h !== h) { e.__h = h; e.innerHTML = h; } }
  function menu() {
    var app = id('app'), cont = id('content'); if (!app || !cont) return;
    var on = ligado(); if (document.body.classList.contains('rhm-on') !== on) document.body.classList.toggle('rhm-on', on);
    var velha = app.querySelector('.nav-bottom:not(#rhm-nav)'), nav = id('rhm-nav'), ab = id('rhm-abas');
    if (!nav) {
      nav = document.createElement('nav'); nav.id = 'rhm-nav'; nav.className = 'nav-bottom'; nav.setAttribute('aria-label', 'Partes do RH'); app.appendChild(nav);
      nav.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var k = b.getAttribute('data-p'); if (k === 'mais') return mais(true); parte(k); });
      ab = document.createElement('div'); ab.id = 'rhm-abas'; app.insertBefore(ab, cont);
      ab.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) ir(b.getAttribute('data-a'), b.getAttribute('data-v')); });
      if (velha) { var v = document.createElement('button'); v.type = 'button'; v.id = 'rhm-volta'; v.textContent = '✨ Jeito novo'; v.addEventListener('click', function () { trocar('novo'); }); velha.insertBefore(v, velha.firstChild); }
    }
    if (!on) { mais(false); return; }
    var t = aba(), p = parteDe(t), ps = PARTES.filter(function (x) { return abasDe(x).length; });
    document.body.setAttribute('data-rhm', t); document.body.setAttribute('data-rhmv', vista);
    nav.style.setProperty('--n', ps.length + 1);
    por(nav, ps.map(function (x) { var n = soma(x), s = x === p; return '<button type="button" data-p="' + x[0] + '"' + (s ? ' class="on" aria-current="page"' : '') + '><b>' + x[1] + '</b>' + x[2] + (n ? '<i>' + n + '</i>' : '') + '</button>'; }).join('') +
      '<button type="button" data-p="mais"' + (p ? '' : ' class="on" aria-current="page"') + '><b>☰</b>Mais</button>');
    var as = p ? abasDe(p) : [];
    ab.classList.toggle('q', as.length <= 4);
    por(ab, as.length < 2 ? '' : as.map(function (a) { var s = a[0] === t && (!a[2] || a[2] === vista), n = selo(a[0]); return '<button type="button" class="ftab' + (s ? ' ativo' : '') + '" data-a="' + a[0] + '" data-v="' + (a[2] || '') + '"' + (s ? ' aria-current="page"' : '') + '>' + a[1] + (n ? '<i>' + n + '</i>' : '') + '</button>'; }).join(''));
  }
  function ir(t, v) {
    var p = parteDe(t); if (v) vista = v; if (p) ultima[p[0]] = [t, v];
    if (v && t === aba() && !document.querySelector('#content .spin')) { menu(); id('content').scrollTop = 0; return; }   // mesma tela, outra parte: não busca de novo
    setTab(t); id('content').scrollTop = 0;
  }
  function parte(k) {
    var p = PARTES.filter(function (x) { return x[0] === k; })[0], as = abasDe(p), u = ultima[k];
    var a = (u && as.filter(function (x) { return x[0] === u[0] && (x[2] || '') === (u[1] || ''); })[0]) || as[0]; if (a) ir(a[0], a[2]);
  }
  function trocar(v) { try { localStorage.setItem(CHAVE, v); } catch (e) {} mais(false); menu(); renderContent(); }
  function mais(abre, fica) {
    var m = id('rhm-mais');
    if (!m) { if (!abre) return; m = document.createElement('div'); m.id = 'rhm-mais'; document.body.appendChild(m);
      m.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Mais"><h3>Mais</h3><button type="button" data-m="mestra">👑 Gorjetas Mestra</button><button type="button" data-m="guia">📖 Guia do app</button><button type="button" data-m="antigo">↩️ Voltar ao jeito antigo neste celular</button><button type="button" class="x" data-m="">Fechar</button></div>';
      m.addEventListener('click', function (e) { var b = e.target.closest('button'), k = b && b.getAttribute('data-m'); if (e.target !== m && !b) return; mais(false, k === 'mestra'); if (k === 'mestra') location.href = '/gn-comissoes-mestra.html'; else if (k === 'guia') setTab('guia'); else if (k === 'antigo') trocar('antigo'); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') mais(false); });
      window.addEventListener('popstate', function () { m.classList.remove('on'); }); }
    var era = m.classList.contains('on'); if (!!abre === era) return;
    m.classList.toggle('on', !!abre);
    // O voltar do celular fecha o Mais em vez de sair do RH.
    try { if (abre) history.pushState({ gnRhMais: 1 }, ''); else if (!fica && history.state && history.state.gnRhMais) history.back(); } catch (e) {}
  }

  // ── O que cada tela escreveu, arrumado
  function lojas(c) {
    [].forEach.call(c.querySelectorAll('.filter-row'), function (r) {
      var bs = [].slice.call(r.querySelectorAll('.ftab')); if (bs.length < 7 || r.classList.contains('rhm-virou')) return;
      var l = document.createElement('label'); l.className = 'rhm-loja';
      l.innerHTML = '<select aria-label="Loja">' + bs.map(function (b, i) { return '<option value="' + i + '"' + (b.classList.contains('ativo') ? ' selected' : '') + '>' + esc(b.textContent.trim() === 'Todas' ? 'Todas as lojas' : b.textContent.trim()) + '</option>'; }).join('') + '</select>';
      l.firstChild.addEventListener('change', function () { bs[this.value].click(); });
      r.classList.add('rhm-virou'); r.parentNode.insertBefore(l, r);
    });
  }
  function dossie(c) {
    var cs = [].slice.call(c.querySelectorAll('.doss-card[data-rf="doss"]')); if (!cs.length) return;
    cs.forEach(function (d) {
      var h = d.querySelector('.doss-hdr'), m = d.querySelector('.doss-meta'), q = {}, t = [];
      [].forEach.call(d.querySelectorAll('.doss-stat'), function (s) { q[s.children[1].textContent.trim()] = +s.children[0].textContent || 0; });
      d.__f = q['Faltas'] || 0;
      [['Faltas', 'falta', 'faltas'], ['Suspensão', 'suspensão', 'suspensões'], ['Advertência', 'advertência', 'advertências'], ['Atestados', 'atestado', 'atestados', 1], ['Justif.', 'justificativa', 'justificativas', 1]].forEach(function (x) { var n = q[x[0]]; if (n) t.push('<b' + (x[3] ? ' class="at"' : '') + '>' + n + ' ' + (n === 1 ? x[1] : x[2]) + '</b>'); });
      if (h) h.setAttribute('data-ini', iniciais(d.querySelector('.doss-nome').textContent));
      if (m && !d.querySelector('.rhm-oc')) { var o = document.createElement('div'); o.className = 'rhm-oc'; o.innerHTML = esc(m.textContent.trim().split(' · ')[0]) + ' · ' + (t.join(' · ') || 'sem ocorrência'); m.classList.add('rhm-tem'); m.parentNode.insertBefore(o, m.nextSibling); }
      var b = h && [].filter.call(h.querySelectorAll('span'), function (x) { return / BH$/.test(x.textContent.trim()); })[0];
      var s = h && h.lastElementChild && h.lastElementChild.lastElementChild; if (s && /^[▼▲]$/.test(s.textContent.trim())) { s.textContent = '›'; s.style.fontSize = '20px'; }
      if (b) { b.classList.add('rhm-bh'); b.textContent = horas(num(b.textContent)); b.title = 'Banco de horas'; }
    });
    var pai = cs[0].parentNode, fim = cs[cs.length - 1].nextSibling;
    if (cs.every(function (d) { return d.parentNode === pai; })) cs.map(function (d, i) { return [d, i]; }).sort(function (a, b) { return b[0].__f - a[0].__f || a[1] - b[1]; }).forEach(function (x) { pai.insertBefore(x[0], fim); });
    cs = [].slice.call(c.querySelectorAll('.doss-card[data-rf="doss"]'));
    cs.forEach(function (d, i) { d.classList.toggle('rhm-1', i === 0); d.classList.toggle('rhm-u', i === cs.length - 1); });
  }
  function colocar(wrap, html) { var d = document.createElement('div'); d.className = 'rhm-lista'; d.innerHTML = html; wrap.parentNode.classList.add('rhm-tem'); wrap.parentNode.insertBefore(d, wrap); }
  function rh(c) {
    [].forEach.call(c.querySelectorAll('#content > .card'), function (k) {
      var t = (k.querySelector('.card-title') || k).textContent, q = /Funcionários por Setor/.test(t) ? 'setor' : /Escala & Frequência/.test(t) ? 'escala' : 'banco'; k.setAttribute('data-rhm-c', q);
      var w = k.querySelector('.rh-table-wrap'), tb = w && w.querySelector('table'); if (!tb || q === 'setor' || k.querySelector('.rhm-lista')) return;
      var H = [].map.call(tb.tHead.rows[0].cells, function (x) { return x.textContent.trim(); }), R = [].slice.call(tb.tBodies[0].rows);
      if (q === 'banco') {
        var iT = H.indexOf('Total'); if (iT < 1) return;
        var P = R.slice(0, -1).map(function (r) { var x = [].map.call(r.cells, function (y) { return y.textContent.trim(); }); return { n: x[0].replace(/⚠️/g, '').trim(), m: H.slice(1, iT).map(function (m, i) { return m.split(' ')[0].toLowerCase() + ' ' + (x[i + 1] === '—' ? '—' : horas(num(x[i + 1]))); }), t: num(x[iT]), v: H.length > iT + 1 ? x[iT + 1] : '' }; }).sort(function (a, b) { return b.t - a.t || a.n.localeCompare(b.n); });
        var g = num(R[R.length - 1].cells[iT].textContent), dev = P.filter(function (p) { return p.t < 0; }).length;
        colocar(w, '<div class="rhm-h"><strong class="' + (g < 0 ? 'rhm-r' : 'rhm-g') + '">' + horas(g) + '</strong><span>saldo de ' + P.length + (P.length === 1 ? ' pessoa' : ' pessoas') + (dev ? '<br>' + dev + (dev === 1 ? ' está devendo' : ' estão devendo') : '') + '</span></div>' +
          P.map(function (p) { return '<div class="rhm-p"><i>' + esc(iniciais(p.n)) + '</i><div><b>' + esc(p.n) + '</b><small>' + esc(p.m.join(' · ')) + '</small></div><strong class="' + (p.t < 0 ? 'rhm-r' : p.t > 0 ? 'rhm-g' : '') + '">' + horas(p.t) + (p.v && p.v !== '—' ? '<small>' + esc(p.v) + '</small>' : '') + '</strong></div>'; }).join(''));
      } else {
        var F = R[R.length - 1], falta = H.slice(1, 8).map(function (d, i) { var n = F.cells[i + 1] && F.cells[i + 1].textContent.trim(); return n ? d + ' ' + n : ''; }).filter(Boolean);
        colocar(w, (falta.length ? '<div class="rhm-h"><span>Faltas da semana: <b class="rhm-r">' + esc(falta.join(' · ')) + '</b></span></div>' : '') + R.slice(0, -1).map(function (r) {
          var x = r.cells, u = x[8]; return '<div class="rhm-e"><div><div>' + x[0].innerHTML + '</div><strong>' + esc(u.children[0].textContent.trim().replace('.', ',')) + '<small>' + esc(parseInt(u.children[1].textContent, 10) || 0) + ' dias</small></strong></div><div class="rhm-d">' +
            H.slice(1, 8).map(function (d, i) { var p = x[i + 1].querySelector('.day-pill'), h = x[i + 1].querySelector('div'); return '<span>' + d + (p ? p.outerHTML : '') + (h ? esc(h.textContent.trim()).replace('–', '<br>') : '') + '</span>'; }).join('') + '</div></div>'; }).join(''));
      }
    });
  }
  function fechamentos(c) {
    [].forEach.call(c.querySelectorAll('table.fin-table'), function (t) {
      var H = t.tHead && [].map.call(t.tHead.rows[0].cells, function (x) { return x.textContent.trim(); }); if (!H || H.length !== 8 || t.classList.contains('rhm-f')) return;
      t.classList.add('rhm-f');
      [].forEach.call(t.tBodies[0].rows, function (r) { if (r.cells.length === 8 && !r.cells[0].hasAttribute('colspan')) [4, 5, 6].forEach(function (i) { r.cells[i].setAttribute('data-l', H[i]); }); else r.classList.add('rhm-t'); });
    });
  }
  function arrumar() {
    menu(); if (!ligado()) return; var c = id('content'); if (!c) return;
    lojas(c); var t = aba(); if (t === 'dossie') dossie(c); else if (t === 'rh') rh(c); else if (t === 'financeiro') fechamentos(c);
  }
  function seguro() { try { arrumar(); } catch (e) { try { window.gnLogError && window.gnLogError('rh:celular', e); } catch (x) {} } }

  ['renderOperacoes', 'renderFinanceiro', 'renderComparativo', 'renderDespesas', 'renderRH', 'renderAdmissoes', 'renderAvarias', 'renderDocumentos', 'renderVencimentos', 'renderDossie', 'renderFerias', 'renderAuditoria', 'renderGuia', 'renderContent'].forEach(function (n) {
    var o = window[n]; if (typeof o !== 'function') return;
    window[n] = function () { var r = o.apply(this, arguments); seguro(); return r; };
  });
  // Selo de avaria ou admissão e permissão mudam na fila antiga: o menu acompanha.
  function vigiar() {
    seguro(); var v = document.querySelector('.nav-bottom:not(#rhm-nav)'), app = id('app'), z = 0;
    function logo() { if (!z) z = setTimeout(function () { z = 0; try { menu(); } catch (e) {} }, 60); }
    if (v) new MutationObserver(logo).observe(v, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style'] });
    if (app) new MutationObserver(logo).observe(app, { attributes: true, attributeFilter: ['class'] });
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', function () { var on = document.body.classList.contains('rhm-on'); menu(); if (ligado() && !on && S.usuario) renderContent(); }); } catch (e) {}
  }
  window._rhCelular = { ligado: ligado, ir: ir };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigiar); else vigiar();
})();
