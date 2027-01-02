/* ── Gorjetas Mestra: MENU DE BAIXO (layout 2027) ────────────────────────────────────────
   Prévia aprovada pelo Tiago em 26/12/2026, igual aos outros apps. Só no celular (< 768 px):
     • a fila de 9 abas some e entra um menu no pé com 5 botões: 🏠 Rede (Consolidado) · 🏪 Lojas
       (Ranking) · 👥 Equipe (Frequência) · 💰 Dinheiro (Financeiro e Resumo Mensal, com uma chave
       em cima) · ☰ Mais (Alertas, WhatsApp e Auditoria);
     • a fila de lojas sai do topo: tocar numa loja abre o detalhe, com ‹ para voltar à lista no
       mesmo ponto (o voltar do celular também). Loja inativa, Maglia e a de teste, que só existiam
       naquela fila, ficam no fim de Lojas. No WhatsApp › Loja Detalhe a fila volta, para escolher;
     • a troca de semana fica presa em cima (Financeiro tem a própria);
     • a Auditoria mostra 20 por vez.
   Nada é copiado nem recalculado: os botões chamam setTab(), setLoja() e setSemIdx(), e as telas são
   as de sempre. Computador, login e gn_ms_menu = 'antigo' (padrão das suítes, tests/_env.js) ficam
   como antes. Teste: tests/e2e/e2e_mestra_menu.js. */
(function () {
  'use strict';
  if (window.__gnMestraMenu) return;
  window.__gnMestraMenu = true;

  var CHAVE = 'gn_ms_menu';
  var ENXUTO = typeof MS_ENXUTO !== 'undefined' && MS_ENXUTO;   // sem a aba CMV, "Dinheiro" vira "Mês"
  var MENU = [['consolidado', '🏠', 'Rede'], ['ranking', '🏪', 'Lojas'], ['frequencia', '👥', 'Equipe'], ENXUTO ? ['resumo', '📅', 'Mês'] : ['financeiro', '💰', 'Dinheiro'], ['mais', '☰', 'Mais']];
  var MAIS = [['alertas', '🚨', 'Alertas', 'faltas e atestados por mês'], ['whatsapp', '📲', 'WhatsApp', 'texto pronto para mandar'], ['auditoria', '📜', 'Auditoria', 'quem mudou o quê']];
  var PAI = { loja: 'ranking', resumo: ENXUTO ? 'resumo' : 'financeiro', alertas: 'mais', whatsapp: 'mais', auditoria: 'mais' };
  var SEMANA_EM = ['consolidado', 'ranking', 'loja', 'frequencia', 'whatsapp'];
  var AUD_VEZ = 20;

  var css = `
  #mnm-menu,#mnm-volta,#mnm-din,#mnm-semana,#mnm-lista{display:none}
  @media (max-width:767px){
    body.mnm-on #tab-bar,body.mnm-on:not(.mnm-fila) #loja-bar{display:none!important}
    html.mnm-on,body.mnm-on{overflow-x:hidden;max-width:100%}
    body.mnm-on #app{position:fixed;top:0;right:0;bottom:0;left:0;height:auto}
    body.mnm-on #mnm-menu{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));flex-shrink:0;width:100%;box-sizing:border-box;
      background:var(--bg2);border-top:1px solid var(--bd);box-shadow:0 -4px 16px rgba(0,0,0,.06);padding:7px 4px calc(8px + env(safe-area-inset-bottom,0px))}
    #mnm-menu button{border:none;background:none;font-family:inherit;color:var(--gy2);display:flex;flex-direction:column;align-items:center;gap:3px;
      font-size:11px;font-weight:800;min-height:54px;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;padding:0;min-width:0}
    #mnm-menu button b{width:52px;max-width:100%;height:32px;border-radius:16px;display:grid;place-items:center;font-size:18px;line-height:1;transition:background .15s,transform .08s}
    #mnm-menu button.on{color:var(--txt)}
    #mnm-menu button.on b{background:color-mix(in srgb,var(--or,#E8580A) 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--or,#E8580A) 50%,transparent)}
    #mnm-menu button:active b{transform:scale(.93)}
    #mnm-menu button i{position:absolute;top:-2px;right:calc(50% - 32px);background:#dc2626;color:#fff;font-style:normal;font-size:10px;font-weight:800;border-radius:999px;padding:1px 5px;min-width:16px;text-align:center}

    body.mnm-on #mnm-volta.on{display:flex;align-items:center;gap:10px;flex-shrink:0;padding:8px 14px;background:var(--bg2);border-bottom:1px solid var(--bd)}
    #mnm-volta button{width:44px;height:44px;flex:none;border-radius:50%;border:1px solid var(--bd2);background:var(--bg3);color:var(--txt);font-size:22px;line-height:1;font-family:inherit;cursor:pointer}
    #mnm-volta b{font-size:17px;line-height:1.2;color:var(--txt);min-width:0;overflow-wrap:anywhere}
    body.mnm-on #mnm-semana.on{display:flex;margin:0;padding:10px 14px;flex-shrink:0;background:var(--bg);border-bottom:1px solid var(--bd)}
    #mnm-semana select{min-width:0;min-height:44px;font-family:inherit;font-size:14px;text-align:center;text-align-last:center;text-overflow:ellipsis}
    #mnm-semana button{min-width:48px;min-height:44px;font-family:inherit;cursor:pointer}
    #mnm-semana button:disabled{opacity:.35}
    body.mnm-on.mnm-sem #content .wnav{display:none}
    body.mnm-on #mnm-din.on{display:flex;gap:4px;flex-shrink:0;margin:10px 14px 0;padding:4px;border-radius:14px;background:var(--bg4)}
    #mnm-din button{flex:1;min-height:44px;border:0;border-radius:11px;background:none;color:var(--gy2);font-family:inherit;font-size:14px;font-weight:800;cursor:pointer}
    #mnm-din button.on{background:var(--bg2);color:var(--txt);box-shadow:0 1px 3px rgba(0,0,0,.15)}

    body.mnm-on #content .fin-toggle{width:100%}body.mnm-on #content .fin-toggle button{flex:1;min-height:40px}
    body.mnm-on.mnm-mais #content{display:none}
    body.mnm-on.mnm-mais #mnm-lista{display:block;flex:1;min-height:0;overflow-y:auto;padding:14px}
    #mnm-lista h3,.mnm-outras h3{margin:0 2px 10px;font-size:16px;color:var(--txt)}
    #mnm-lista button,.mnm-outras button{display:flex;align-items:center;gap:12px;width:100%;border:1px solid var(--bd);background:var(--bg2);color:var(--txt);
      border-radius:16px;padding:12px 14px;margin-bottom:8px;font-family:inherit;text-align:left;cursor:pointer;min-height:56px;box-shadow:0 2px 0 rgba(0,0,0,.06)}
    #mnm-lista .e{font-size:20px}#mnm-lista .t{flex:1;min-width:0}#mnm-lista .t b{display:block;font-size:14.5px}#mnm-lista .t span{display:block;font-size:12px;color:var(--gy)}
    #mnm-lista i{font-style:normal;background:#dc2626;color:#fff;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:800}
    .mnm-outras{margin-top:20px}.mnm-outras button{font-size:14px;font-weight:700}
    .mnm-aud-mais{width:100%;min-height:48px;border-radius:24px;border:1px solid var(--bd2);background:var(--bg2);color:var(--txt);font-family:inherit;font-size:14px;font-weight:800;margin-top:10px;cursor:pointer}

    body.mnm-on #toast{bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    body.mnm-on #gn-vendahist-faixa{bottom:calc(80px + env(safe-area-inset-bottom,0px))!important}
    body.mnm-on #gn-deploy-update-banner{bottom:calc(86px + env(safe-area-inset-bottom,0px))!important}
  }
  @media (prefers-reduced-motion:reduce){ #mnm-menu button b{transition:none} }`;
  var st = document.createElement('style'); st.id = 'gn-mestra-menu-css'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function el(id) { return document.getElementById(id); }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function ligado() {
    var a = el('app'), v = null; try { v = localStorage.getItem(CHAVE); } catch (e) {}
    return v !== 'antigo' && celular() && !!a && a.style.display !== 'none';
  }
  function classe(e, nome, sim) { if (e && e.classList.contains(nome) !== !!sim) e.classList.toggle(nome, !!sim); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function html(e, h) { if (e.__h !== h) { e.__h = h; e.innerHTML = h; } }

  var lista = false;      // a tela "Mais" está à vista
  var origem = null;      // de onde a loja foi aberta: { tab, rolagem }
  var ultRol = 0, audAte = AUD_VEZ;

  function montar() {
    if (el('mnm-menu')) return;
    var app = el('app'), ct = el('content'), novo = function (tag, id, cls) { var e = document.createElement(tag); e.id = id; if (cls) e.className = cls; return e; };
    var volta = novo('div', 'mnm-volta'), din = novo('div', 'mnm-din'), sem = novo('div', 'mnm-semana', 'wnav'), lst = novo('div', 'mnm-lista'), menu = novo('nav', 'mnm-menu');
    menu.setAttribute('aria-label', 'Partes do app');
    volta.innerHTML = '<button type="button" aria-label="Voltar">‹</button><b></b>';
    din.innerHTML = '<button type="button" data-ir="financeiro">CMV</button><button type="button" data-ir="resumo">Mês</button>';
    sem.innerHTML = '<button type="button" data-sem="-1" aria-label="Semana anterior">‹</button><select aria-label="Semana"></select><button type="button" data-sem="1" aria-label="Próxima semana">›</button>';
    [volta, din, sem].forEach(function (e) { app.insertBefore(e, el('loja-bar')); });
    app.insertBefore(lst, ct.nextSibling); app.appendChild(menu);
    volta.querySelector('button').onclick = voltar;
    sem.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setSemIdx(state.semIdx + Number(b.getAttribute('data-sem'))); });
    sem.querySelector('select').onchange = function () { setSemIdx(Number(this.value)); };
    [din, lst, menu].forEach(function (e) { e.addEventListener('click', function (ev) { var b = ev.target.closest('button[data-ir]'); if (b) ir(b.getAttribute('data-ir')); }); });
    ct.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mnm]'); if (!b) return;
      if (b.getAttribute('data-mnm') === 'aud') { audAte += AUD_VEZ; cortarAuditoria(); } else { setLoja(b.getAttribute('data-mnm')); setTab('loja'); }
    });
    if (window.gnFolha && gnFolha.janela) gnFolha.janela('mnm-volta', volta, function () { return volta.classList.contains('on'); }, voltar, ligado);
  }

  function topo() { var c = el('content'); if (c) c.scrollTop = 0; }
  function ir(aba) {
    if (aba === 'mais') { lista = true; origem = null; atualizar(); return; }
    lista = false; setTab(aba); topo();
  }
  // Da loja volta para onde ela foi aberta, no mesmo ponto; das telas do Mais, para a lista dele.
  function voltar() {
    if (state.tab !== 'loja') { ir('mais'); return; }
    var o = origem || { tab: 'ranking', rolagem: 0 }; origem = null;
    setTab(o.tab); el('content').scrollTop = o.rolagem;
  }

  function cortarAuditoria() {
    if (!ligado() || state.tab !== 'auditoria') return;
    var ct = el('content'), l = ct.querySelectorAll('.alert'), b = ct.querySelector('.mnm-aud-mais');
    [].forEach.call(l, function (e, i) { e.style.display = i < audAte ? '' : 'none'; });
    if (l.length <= audAte) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'mnm-aud-mais'; b.setAttribute('data-mnm', 'aud'); l[l.length - 1].insertAdjacentElement('afterend', b); }
    b.textContent = 'Ver mais ' + Math.min(AUD_VEZ, l.length - audAte) + ' (de ' + l.length + ')';
  }
  // Inativas, Maglia e a loja de teste não entram no ranking; antes só se chegava nelas pela fila do topo.
  function outrasLojas() {
    var ct = el('content'), pad = ct && ct.querySelector('.pad');
    if (!pad || state.tab !== 'ranking' || ct.querySelector('.mnm-outras')) return;
    var no = {}; LOJAS_LIST.forEach(function (l) { no[l[0]] = 1; });
    var o = LOJAS_LIST_COM_TESTE.filter(function (l) { return !no[l[0]]; }); if (!o.length) return;
    var d = document.createElement('div'); d.className = 'mnm-outras';
    d.innerHTML = '<h3>Outras lojas · só consulta</h3>' + o.map(function (l) { return '<button type="button" data-mnm="' + esc(l[0]) + '">' + esc(l[1]) + '</button>'; }).join('');
    pad.appendChild(d);
  }

  function atualizar() {
    var on = ligado(), B = document.body;
    classe(document.documentElement, 'mnm-on', on); classe(B, 'mnm-on', on);
    if (!on) {
      ['mnm-mais', 'mnm-sem', 'mnm-fila'].forEach(function (c) { classe(B, c, false); });
      ['mnm-volta', 'mnm-din', 'mnm-semana'].forEach(function (i) { classe(el(i), 'on', false); });
      var x = document.querySelector('.mnm-outras'); if (x) x.remove();
      [].forEach.call(document.querySelectorAll('#content .alert'), function (e) { e.style.display = ''; }); x = document.querySelector('.mnm-aud-mais'); if (x) x.remove();
      return;
    }
    montar();
    var t = state.tab, naMais = PAI[t] === 'mais', aceso = lista ? 'mais' : (PAI[t] || t);
    if (t !== 'auditoria') audAte = AUD_VEZ;
    var sel = el('tab-bar').querySelector('.tab span'), al = sel ? sel.textContent.trim() : '';   // o mesmo número da aba Alertas
    html(el('mnm-menu'), MENU.map(function (m) {
      var o = m[0] === aceso;
      return '<button type="button" data-ir="' + m[0] + '" class="' + (o ? 'on' : '') + '"' + (o ? ' aria-current="page"' : '') + '><b>' + m[1] + '</b>' + m[2] + (m[0] === 'mais' && al ? '<i>' + esc(al) + '</i>' : '') + '</button>';
    }).join(''));
    html(el('mnm-lista'), '<h3>Mais</h3>' + MAIS.map(function (m) {
      return '<button type="button" data-ir="' + m[0] + '"><span class="e">' + m[1] + '</span><span class="t"><b>' + m[2] + '</b><span>' + m[3] + '</span></span>' + (m[0] === 'alertas' && al ? '<i>' + esc(al) + '</i>' : '') + '</button>';
    }).join(''));
    classe(B, 'mnm-mais', lista);
    var comVolta = !lista && (t === 'loja' || naMais), comSem = !lista && SEMANA_EM.indexOf(t) >= 0 && !(t === 'whatsapp' && state.whaTipo === 'alertas');
    var nome = ''; if (t === 'loja') LOJAS_LIST_COM_TESTE.forEach(function (l) { if (l[0] === state.lojaAtiva) nome = l[1]; }); else MAIS.forEach(function (m) { if (m[0] === t) nome = m[2]; });
    el('mnm-volta').querySelector('b').textContent = nome;
    classe(el('mnm-volta'), 'on', comVolta);
    classe(el('mnm-din'), 'on', !ENXUTO && !lista && (t === 'financeiro' || t === 'resumo'));
    [].forEach.call(el('mnm-din').children, function (b) { var o = b.getAttribute('data-ir') === t; classe(b, 'on', o); b.setAttribute('aria-pressed', o); });
    classe(el('mnm-semana'), 'on', comSem); classe(B, 'mnm-sem', comSem);
    classe(B, 'mnm-fila', !lista && t === 'whatsapp' && state.whaTipo === 'loja');
    var s = el('mnm-semana').querySelector('select');
    if (!s.options.length) {
      s.innerHTML = _optsSemanas();   // sem o nome do mês, que cortava a data em tela estreita
      [].forEach.call(s.options, function (o) { var p = o.text.split(' · '); if (p.length === 3) o.text = p[0] + ' · ' + p[2].replace(/\s*—\s*/, ' a '); });
    }
    if (s.value !== String(state.semIdx)) s.value = String(state.semIdx);
    el('mnm-semana').querySelector('[data-sem="-1"]').disabled = state.semIdx <= 0;
    el('mnm-semana').querySelector('[data-sem="1"]').disabled = state.semIdx >= CAL.length - 1;
    outrasLojas(); cortarAuditoria();
  }

  function embrulhar(nome, antes, depois) {
    var o = window[nome]; if (typeof o !== 'function' || o.__mnm) return;
    var n = function () { if (antes) antes.apply(this, arguments); var r = o.apply(this, arguments); if (depois) try { depois.apply(this, arguments); } catch (e) { if (window.gnLogError) window.gnLogError('mestraMenu', e); } return r; };
    for (var k in o) n[k] = o[k]; n.__mnm = true; window[nome] = n;
  }
  function rolagem() { var c = el('content'); return c ? c.scrollTop : 0; }
  function iniciar() {
    // A lista chama setLoja() e depois setTab('loja'): o ponto dela é guardado no primeiro.
    embrulhar('setLoja', function () { ultRol = rolagem(); });
    embrulhar('setTab', function (t) {
      if (t === 'loja' && state.tab !== 'loja') origem = { tab: state.tab, rolagem: ultRol };
      else if (t !== 'loja') origem = null;
      lista = false;
    }, function (t) { if (t === 'loja' && ligado()) topo(); });
    embrulhar('render', null, atualizar);
    embrulhar('setWhaTipo', null, atualizar);
    embrulhar('_renderAuditoriaMestraList', null, atualizar);
    if (window.MutationObserver) new MutationObserver(atualizar).observe(el('app'), { attributes: true, attributeFilter: ['style'] });
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', atualizar); } catch (e) { window.addEventListener('resize', atualizar); }
    atualizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
