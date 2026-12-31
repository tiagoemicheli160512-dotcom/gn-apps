/* ── Check-list › Equipe no celular: uma linha por pessoa, a ficha abre por cima (31/12/2026) ──
   Pedido do Tiago: a aba dos funcionários estava confusa e os horários passavam da borda. Prévia aprovada.
     • Lista: nome, função, como está hoje e a semana inteira numa linha; busca pelo nome.
     • Ficha (gn-folha.js), em três partes: Semana (um dia por linha: situação e horário), Cadastro e Papéis.
   É SÓ O DESENHO: o cartão é o de sempre (renderComissoesFuncs), com os mesmos campos e as mesmas gravações;
   aqui se arruma por CSS e por data-p em cada pedaço. Quem abre o cartão no lugar (trava, "Resolver") continua
   abrindo no lugar, com tudo à vista. gn_ck_equipe = 'antigo' (padrão das suítes) fica como antes.
   No computador com a central 2027 a mesma ficha fica presa à direita (gn-chk-pc.js); fora disso, como antes.
   Teste: tests/e2e/e2e_chk_equipe_ficha.js. */
(function () {
  'use strict';
  if (!window.gnFolha) return;
  var L = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'], PARTES = [['S', 'Semana'], ['C', 'Cadastro'], ['P', 'Papéis']];
  var NOMES = { 'NÃO TRABALHADO': 'Não trabalhado', 'BANCO DE HORAS': 'Banco de horas', 'MEIO TURNO': 'Meio turno', 'JOVEM APRENDIZ': 'Jovem aprendiz' };
  var parte = 'S', busca = '', F = null;
  function id(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function sem(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); }
  function nomeSt(s) { return NOMES[s] || String(s).charAt(0) + String(s).slice(1).toLowerCase(); }
  function hora(h) { return String(h || ''); }   // inteira: "00:00" encurtado virava "0" e parecia cortado (Tiago, 31/12/2026)
  function trabalha(s) { return ESCALA_PRESENTE_SET.has(s); }
  function hoje() { try { return comissoesWeekIdx === comissoesSemIdx(hojeLocal()) ? comissoesDiaIdx(hojeLocal()) : null; } catch (e) { return null; } }
  function pessoa(k) { return (comissoesWD && comissoesWD.funcs[k]) || {}; }

  function pc() { return !!(F && F.lado()); }

  function linha(card, f, d0) {
    var st = L.map(function (x, d) { return (f.dias || [])[d] || 'PRESENTE'; }), agora = '';
    if (d0 != null) {
      var h = (f.horario_dias || [])[d0] || {};
      agora = !trabalha(st[d0]) ? nomeSt(st[d0]) + ' hoje' : h.entrada && h.saida ? 'Hoje ' + hora(h.entrada) + '–' + hora(h.saida) : 'Hoje sem horário';
    }
    // Os avisos do cartão (experiência, falta sobrenome, encerrando) são os mesmos, lidos dele; falta e atestado já estão na semana.
    var avisos = [].slice.call(card.querySelectorAll('.cf-linha > span:not(.cf-setor)')).map(function (e) { return e.textContent.trim(); })
      .filter(function (t) { return t && !/^(🚫|📄|⛔ Suspens)/.test(t); });
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ce-linha';
    if (pc()) { b.className = 'ce-linha p3-r'; b.innerHTML = '<span class="p3-n"><b>' + esc(String(f.nome || '').trim() || 'Sem nome: clique para preencher') + '</b><span>' + esc(agora || f.setor || '') + avisos.map(function (t) { return ' · <em>' + esc(t) + '</em>'; }).join('') + '</span></span>' + window._chkPc.semana(f, d0) + '<span class="p3-h">' + esc(_calcHorasSemanais(f) || '') + '</span>'; }
    else b.innerHTML = '<span class="ce-1"><b>' + esc(String(f.nome || '').trim() || 'Sem nome: toque para preencher') + '</b><span>' + esc(agora) + '</span></span>' +
      '<span class="ce-2">' + esc(f.setor || 'Sem função') + avisos.map(function (t) { return ' · <em>' + esc(t) + '</em>'; }).join('') + '</span>' +
      '<span class="ce-st">' + st.map(function (s, d) {
        var ruim = /^(FALTA|ATESTADO|SUSPENSÃO)$/.test(s), t = trabalha(s);
        return '<i class="' + (t ? 'p' : ruim ? 'x' : 'f') + (d === d0 ? ' hj' : '') + '" title="' + esc(nomeSt(s)) + '">' + L[d] + '<br>' + (s === 'PRESENTE' ? '✓' : s === 'FALTA' ? '✕' : COMISSOES_STATUS_ABREV[s] || s.slice(0, 2)) + '</i>';
      }).join('') + '</span>';
    b.addEventListener('click', function () { parte = 'S'; toggleComissoesFunc(Number(card.getAttribute('data-k'))); });
    card.insertBefore(b, card.firstChild);
  }
  // Cada pedaço do cartão aberto diz de que parte é.
  function repartir(card) {
    var det = card.querySelector('.rf-det'); if (!det) return;
    [].forEach.call(det.children, function (e) {
      e.setAttribute('data-p', e.matches('.cf-sem') || e.querySelector('[onclick^="aplicarHorarioGeralNoGrid"]') ? 'S' : e.querySelector('[onclick*="_abrirFotoFunc"]') ? 'P' : 'C');
    });
    var l = card.querySelector('.cf-linha'); if (l) l.setAttribute('data-p', 'C');
    [].forEach.call(det.querySelectorAll('.dia-sel option'), function (o) { o.textContent = nomeSt(o.value); });
  }
  function topo(d0) {
    var filtro = id('func-filtro'); if (!filtro) return;
    var t = id('ce-topo');
    if (!t) {
      t = document.createElement('div'); t.id = 'ce-topo';
      t.innerHTML = '<div id="ce-res"></div><input type="search" id="ce-busca" placeholder="Buscar pelo nome" aria-label="Buscar pelo nome" autocomplete="off">';
      filtro.parentNode.insertBefore(t, filtro);
      id('ce-busca').addEventListener('input', function () { busca = this.value; filtrar(); });
    }
    var g = comissoesWD && d0 != null ? comissoesWD.funcs.filter(function (f) { return f && String(f.nome || '').trim() && !f.arquivado; }) : [];
    var n = function (q) { return g.filter(function (f) { return q((f.dias || [])[d0] || 'PRESENTE'); }).length; };
    var folga = n(function (s) { return s === 'FOLGA'; }), falta = n(function (s) { return s === 'FALTA'; });
    id('ce-res').textContent = g.length ? 'Hoje: ' + n(trabalha) + ' trabalham, ' + folga + ' de folga' + (falta ? ', ' + falta + (falta > 1 ? ' faltas' : ' falta') : '') : '';
  }
  function filtrar() {
    var q = sem(busca).trim();
    var vista = {};
    [].forEach.call(document.querySelectorAll('#func-lista > .cf-card'), function (c) {
      c.classList.toggle('ce-fora', !!q && c.getAttribute('data-vaga') !== '1' && (c.getAttribute('data-aberto') !== '1' || c.classList.contains('rf-lugar')) && sem(pessoa(c.getAttribute('data-k')).nome).indexOf(q) < 0);
      if (!c.classList.contains('ce-fora') && !c.hidden && c.style.display !== 'none') vista[funcao(c)] = (vista[funcao(c)] || 0) + 1;
    });
    [].forEach.call(document.querySelectorAll('#func-lista > .p3-g'), function (g) { var n = vista[g.dataset.g] || 0; g.hidden = !n; g.lastChild.textContent = n; });
  }
  function funcao(c) { return String(pessoa(c.getAttribute('data-k')).setor || '').trim() || 'Sem função'; }
  // No computador a lista vem por função (em cada uma, a ordem alfabética de sempre), com os dias em cima.
  function agrupar(d0) {
    var l = id('func-lista'), cab = id('ce-cab'), on = pc();
    if (!cab) { cab = document.createElement('div'); cab.id = 'ce-cab'; l.parentNode.insertBefore(cab, l); }
    cab.hidden = !on || !comissoesWD; if (!on) return;
    if (comissoesWD) cab.innerHTML = window._chkPc.dias(COMISSOES_CAL[comissoesWeekIdx].days, d0);
    var g = {}; [].forEach.call(l.querySelectorAll(':scope > .cf-card'), function (c) { var s = funcao(c); (g[s] = g[s] || []).push(c); });
    window._chkPc.ordem(Object.keys(g)).forEach(function (s) {
      var t = document.createElement('div'); t.className = 'p3-g'; t.dataset.g = s; t.innerHTML = '<span>' + esc(s) + '</span><span></span>'; l.appendChild(t);
      g[s].forEach(function (c) { l.appendChild(c); });
    });
  }
  // A ficha nunca fica vazia ao lado: abre na última pessoa vista, ou na primeira da lista.
  var tAuto = 0, ultima = null;
  function auto() {
    if (tAuto || !pc() || !document.body.classList.contains('pc3-equipe')) return;
    tAuto = setTimeout(function () {
      tAuto = 0; if (!pc() || !document.body.classList.contains('pc3-equipe')) return;
      if (!F.aberta()) {
        var cs = [].slice.call(document.querySelectorAll('#func-lista > .cf-card[data-aberto="0"]:not(.ce-fora)')).filter(function (c) { return c.offsetParent; });
        var c = cs.filter(function (x) { return x.getAttribute('data-k') === ultima; })[0] || cs[0];
        if (c && F.abrir('pessoa', c.getAttribute('data-k'))) partes();
      }
      filtrar();
    }, 0);
  }
  // O que muda na ficha aparece na hora na linha da pessoa: ali fica um retrato, e a troca não redesenha a lista.
  function refazerRetrato() {
    var l = pc() && F.aberta() && document.querySelector('#func-lista > .rf-lugar'); if (!l) return;
    var v = l.querySelector('.ce-linha'), d0 = hoje(); if (v) v.remove();
    linha(l, pessoa(l.getAttribute('data-k')), d0); topo(d0);
  }
  // Depois de cada desenho da lista.
  function pronto() {
    try {
      var on = !!F && F.ligado(); document.body.classList.toggle('ce-on', on); if (!on) return;
      var d0 = hoje(); topo(d0);
      document.body.classList.toggle('ce-pc', pc());
      [].forEach.call(document.querySelectorAll('#func-lista > .cf-card'), function (c) {
        if (!c.classList.contains('rf-lugar') && !c.querySelector('.ce-linha')) { linha(c, pessoa(c.getAttribute('data-k')), d0); repartir(c); }
      });
      agrupar(d0); filtrar(); auto();
    } catch (e) { if (window.gnLogError) window.gnLogError('chk-equipe', e); }
  }
  function partes() {
    var f = id('ce-folha'); if (!f) return;
    var p = f.querySelector('.ce-partes');
    if (!p) {
      p = document.createElement('div'); p.className = 'ce-partes'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Partes da ficha');
      f.querySelector('.fl').insertBefore(p, f.querySelector('.gav'));
      p.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ce]'); if (!b) return;
        var a = document.activeElement; if (a && f.contains(a) && a !== b && a.blur) a.blur();   // grava o que estava sendo digitado
        parte = b.getAttribute('data-ce'); partes(); f.querySelector('.gav').scrollTop = 0;
      });
    }
    p.innerHTML = PARTES.map(function (x) { return '<button type="button" data-ce="' + x[0] + '" aria-pressed="' + (x[0] === parte) + '">' + x[1] + '</button>'; }).join('');
    f.setAttribute('data-parte', parte);
  }

  var css = `
  #ce-topo,#ce-cab,.ce-linha{display:none}
  @media screen and (max-width:767px),screen and (min-width:1100px){
    .ce-on #ce-topo{display:block}
    #ce-res{font-size:14px;color:var(--t2);margin:0 0 8px}
    #ce-busca{width:100%;box-sizing:border-box;height:46px;border:1px solid var(--b2);border-radius:12px;background:var(--s1);color:var(--t1);padding:0 14px;font-size:16px;margin:0 0 8px}
    .ce-on #dados-grupo-equipe .btn-primary{white-space:nowrap;flex:none;min-height:44px}
    .ce-on .func-filtro-chip{min-height:40px;font-size:13px}
    .ce-on.clm-so-equipe #dados-grupo-equipe,.ce-on.clm-so-equipe #dados-grupo-equipe .dados-grupo-corpo,.ce-on.clm-so-equipe #dados-grupo-equipe .dados-grupo-corpo > .card{border:0;background:none;box-shadow:none;padding-left:0;padding-right:0}
    .ce-on.clm-so-equipe #dados-grupo-equipe > summary{display:none}
    .ce-on.clm-so-equipe #cadastro-incompleto-card > .card{padding:12px;background:rgba(239,68,68,.05)}
    .ce-on #func-lista > .cf-card{padding:0!important;border-radius:14px}
    .ce-on #func-lista > .cf-card[data-aberto="1"]{padding:9px!important}
    .ce-on .cf-card[data-aberto="0"] > .cf-linha,.ce-on .cf-card[data-aberto="1"] > .ce-linha,.ce-on .cf-card.ce-fora{display:none!important}
    .ce-linha{display:block;width:100%;box-sizing:border-box;text-align:left;border:0;background:none;color:var(--t1);font-family:inherit;padding:12px;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .ce-1{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
    .ce-1 b{font-size:15.5px;line-height:1.25;min-width:0;overflow-wrap:anywhere}
    .ce-1 span{font-size:13.5px;font-weight:700;white-space:nowrap}
    .ce-2{display:block;font-size:13px;color:var(--t2);margin-top:1px}
    .ce-2 em{font-style:normal;font-weight:700;color:var(--txt-red,#b91c1c)}
    .ce-st{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:8px}
    .ce-st i{font-style:normal;text-align:center;font-size:12.5px;font-weight:700;line-height:1.25;border-radius:7px;padding:4px 0;color:var(--t1);background:rgba(16,185,129,.16)}
    .ce-st i.f{background:rgba(6,182,212,.16)}
    .ce-st i.x{background:rgba(239,68,68,.2)}
    .ce-st i.hj{box-shadow:inset 0 0 0 2px var(--t1)}

    /* Um dia por linha: a situação e o horário são os mesmos campos, só mudam de lugar */
    .ce-on .cf-sem{display:grid;grid-template-columns:minmax(0,1.16fr) minmax(0,1fr);row-gap:6px;margin-top:4px}
    .ce-on .cf-hd,.ce-on .cf-ps,.ce-on .cf-hd-dias,.ce-on .cf-ps-dias{display:contents!important}
    .ce-on .cf-sem-tit{grid-column:1/-1;grid-row:1;margin:4px 2px 2px!important;text-transform:none!important;letter-spacing:0!important;font-size:13px!important}
    .ce-on .cf-ps-tit{display:none}
    .ce-on .cf-hd > :nth-child(n+3){grid-column:1/-1;grid-row:9}
    .ce-on .cf-ps-d,.ce-on .cf-hd-d{background:var(--s2);border:1px solid var(--b2);min-height:62px;box-sizing:border-box}
    .ce-on .cf-ps-d{grid-column:1;display:grid;grid-template-columns:38px minmax(0,1fr);gap:0 6px;align-content:center;align-items:center;text-align:left!important;border-right:0;border-radius:12px 0 0 12px;padding:7px 4px 7px 9px}
    .ce-on .cf-ps-n{font-size:14px!important;font-weight:700;color:var(--t1)!important;margin:0!important;line-height:1.25}
    .ce-on .cf-ps-d .turno-sel{grid-column:2;min-height:36px;font-size:13px;margin-top:4px}
    .ce-on .cf-ps-d .dia-sel{min-height:46px;font-size:14px;font-weight:700;border-radius:10px;padding:0 4px;text-overflow:ellipsis}
    .ce-on .cf-hd-d{grid-column:2;flex-direction:row!important;gap:4px!important;border-left:0;border-radius:0 12px 12px 0;padding:7px 9px 7px 2px}
    .ce-on .cf-hd-n{display:none}
    .ce-on .cf-hd-d input{height:46px;font-size:14px!important;padding:0!important;border-radius:10px;flex:1 1 0;width:0!important}
    .ce-on .cf-hd-d input::-webkit-calendar-picker-indicator{display:none}
    .ce-on .cf-hd-d.cf-vazio input{display:none}
    .ce-on .cf-hd-d.cf-vazio::after{content:'sem horário';flex:1;text-align:center;font-size:13px;color:var(--t3)}
    ${[1, 2, 3, 4, 5, 6, 7].map(function (n) { return '.ce-on .cf-ps-d:nth-child(' + n + '),.ce-on .cf-hd-d:nth-child(' + n + '){grid-row:' + (n + 1) + '}'; }).join('')}

    #ce-folha .ce-partes{flex:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:0 14px 10px}
    #ce-folha .ce-partes button{min-height:44px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);border-radius:12px;font-family:inherit;font-size:14.5px;font-weight:700;cursor:pointer}
    #ce-folha .ce-partes [aria-pressed="true"]{background:var(--gn);border-color:var(--gn);color:#fff}
    #ce-folha .gav > .cf-card{border:0;background:none;box-shadow:none;padding:0!important;display:block!important}
    #ce-folha .ce-linha{display:none}
    #ce-folha[data-parte="S"] [data-p]:not([data-p="S"]),#ce-folha[data-parte="C"] [data-p]:not([data-p="C"]),#ce-folha[data-parte="P"] [data-p]:not([data-p="P"]){display:none!important}
    #ce-folha .cf-linha{cursor:default}
    #ce-folha .cf-num,#ce-folha .cf-seta,#ce-folha .cf-linha .cf-setor{display:none}
    #ce-folha .cf-linha > .cf-nome{flex-basis:100%;min-height:46px;font-size:16px;padding:0 12px;background:var(--s4);border:1px solid var(--b2);border-radius:10px;overflow:visible}
    #ce-folha .cf-linha > button{min-height:40px;padding:0 14px!important;font-size:14px!important}
    #ce-folha [data-p="C"] input,#ce-folha [data-p="C"] select,#ce-folha select[data-p="C"]{min-height:46px;font-size:16px!important;box-sizing:border-box;width:100%;min-width:0;padding-left:10px;padding-right:6px}
    #ce-folha [data-p="C"] > div{min-width:0}
    #ce-folha .rf-det .field-label{font-size:13px;letter-spacing:0;text-transform:none}
    #ce-folha [data-p="P"] button{min-height:44px;font-size:14px!important;padding:0 14px!important}
  }
  @media screen and (min-width:1100px){
    .ce-pc #ce-cab:not([hidden]){display:block}
    .ce-pc #func-lista{display:block}
    .ce-pc #func-lista > .cf-card{border:0;border-top:1px solid var(--b2);border-radius:0;margin:0;background:none;box-shadow:none}
    .ce-pc #func-lista .ce-linha.p3-r{display:grid;padding:7px 12px}
    .ce-pc #func-lista .ce-linha:hover{background:var(--s4)}
    .ce-pc #func-lista > .rf-lugar:not(.ce-fora){display:block!important;padding:0!important;background:color-mix(in srgb,var(--gn) 20%,var(--s2))}
    .ce-pc #func-lista > .rf-lugar > .ce-linha{display:grid!important}
    .ce-pc #func-lista > .rf-lugar > .cf-linha{display:none!important}
    .ce-pc .func-filtro{flex-wrap:wrap}
    .ce-pc .func-filtro-chip{min-height:36px;font-size:13.5px}
    .ce-pc #ce-busca{font-size:15px}
    #ce-folha.lado .cf-linha > .cf-nome{cursor:text}
  }`;

  function iniciar() {
    if (window.gnChkEquipe) return;
    var st = document.createElement('style'); st.id = 'gn-chk-equipe-css'; st.textContent = css; document.head.appendChild(st);
    // A arrumação do cartão tem que estar pronta ANTES de a folha pegar ele: entra primeiro, e a folha embrulha por fora.
    var desenha = window.renderComissoesFuncs;
    window.renderComissoesFuncs = function () { var r = desenha.apply(this, arguments); pronto(); return r; };
    F = window.gnChkEquipe = gnFolha.ligar({
      id: 'ce-folha', chave: 'gn_ck_equipe', raiz: '#func-lista', z: 150,
      cores: { bg: 'var(--s1)', card: 'var(--s2)', borda: 'var(--b2)', txt: 'var(--t1)', mut: 'var(--t2)' },
      vista: function () { return _activeTab + '|' + LOJA + '|' + comissoesWeekIdx; },
      lado: function () { return window._chkPc && window._chkPc.on(); },
      desenhos: ['renderComissoesFuncs'], toques: [['toggleComissoesFunc', 'pessoa']],
      tipos: { pessoa: {
        vale: function (k) { return !comissoesExpanded[k]; },
        por: function (k, v) { if (v) comissoesExpanded[k] = true; else delete comissoesExpanded[k]; },
        refaz: function () { window.renderComissoesFuncs(); },
        tit: function (c, k) {
          var f = pessoa(k), s = COMISSOES_CAL[comissoesWeekIdx];
          return [String(f.nome || '').trim() || 'Pessoa nova', (f.setor || 'Sem função') + (s && s.header ? ' · ' + s.header.replace(/\s*[—–]\s*/, ' a ') : '')];
        }
      } }
    });
    var alterna = window.toggleComissoesFunc;
    window.toggleComissoesFunc = function (i) {
      if (F.aberta() && !pc()) return;   // o nome, dentro da ficha, não recolhe nada
      var r = alterna.apply(this, arguments); if (F.aberta()) { ultima = F.aberta().split(':')[1]; partes(); } return r;
    };
    var abrirEm = function (i, p) { if (!F.ligado() || i == null) return false; if (F.aberta() !== 'pessoa:' + i) delete comissoesExpanded[i]; parte = p; if (!F.abrir('pessoa', String(i))) { comissoesExpanded[i] = true; return false; } partes(); return true; };
    var soma = window.addComissoesFunc;
    window.addComissoesFunc = function () {
      var antes = Object.keys(comissoesExpanded).filter(function (k) { return comissoesExpanded[k]; });
      var r = soma.apply(this, arguments);
      abrirEm(Object.keys(comissoesExpanded).filter(function (k) { return comissoesExpanded[k] && antes.indexOf(k) < 0; })[0], 'C');
      return r;
    };
    var completa = window._irCompletarCadastro;
    if (completa) window._irCompletarCadastro = function (i) { if (!abrirEm(i, 'C')) return completa.apply(this, arguments); };
    // Trocar a situação não redesenha o cartão: o horário do dia aparece ou some junto.
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t.matches || !t.matches('.cf-ps-d .dia-sel')) return;
      var d = t.closest('.cf-ps-d'), n = [].indexOf.call(d.parentNode.children, d), h = d.closest('.cf-sem').querySelectorAll('.cf-hd-d')[n];
      if (h) h.classList.toggle('cf-vazio', !trabalha(t.value) && ![].some.call(h.querySelectorAll('input'), function (i) { return i.value; }));
    });
    F.auto = auto;
    document.addEventListener('change', function (e) { if (e.target.closest && e.target.closest('#ce-folha')) setTimeout(refazerRetrato, 0); });
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', function () { window.renderComissoesFuncs(); }); } catch (e) {}
    pronto();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
