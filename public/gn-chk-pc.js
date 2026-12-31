/* ── Check-list no COMPUTADOR: o miolo de Equipe, Escala e Banco de horas (31/12/2026) ─────────
   Pedido do Tiago: "levar o visual novo pro computador", dentro da central 2027 (gn-checklist-central.js).
   Prévia aprovada: a lista à esquerda e, sempre à vista à direita, a ficha da pessoa ou o dia.
     • Equipe: a semana de todos numa tabela por função; a ficha é a MESMA do celular (gn-chk-equipe.js), presa ao lado.
     • Escala: semana ou mês de todo mundo; o dia tocado mostra quem trabalha (gn-chk-escala.js). Só mostra.
     • Banco: três números, os meses em colunas, a pessoa ao lado e o Lançar horas ali embaixo (gn-chk-banco.js).
   Aqui mora só o que as três dividem: quando vale, a linha da semana e o cabeçalho dos dias. Nenhum campo novo e
   nenhuma gravação. Vale com a central ligada (1100 px ou mais); "Antigo" ou gn_ck_equipe / gn_ck_escala /
   gn_ck_banco = 'antigo' voltam ao de antes. Teste: tests/e2e/e2e_chk_pc.js. */
(function () {
  'use strict';
  if (window._chkPc) return;
  var ABAS = { equipe: 'gn_ck_equipe', escala: 'gn_ck_escala', banco: 'gn_ck_banco' }, antes = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function on() { return !!document.body && document.body.classList.contains('cpc-on'); }
  function tem(vez) { try { return !!ABAS[vez] && localStorage.getItem(ABAS[vez]) !== 'antigo'; } catch (e) { return false; } }
  function hora(h) { return String(h || ''); }   // inteira: "00:00" encurtado virava "0" e parecia cortado (Tiago, 31/12/2026)
  function nomeSt(s) { return s === 'NÃO TRABALHADO' ? 'Não trabalhado' : s.charAt(0) + s.slice(1).toLowerCase(); }

  // Os 7 dias de uma pessoa: horário do dia, ou a sigla de quem não trabalha.
  function semana(f, d0) {
    return [0, 1, 2, 3, 4, 5, 6].map(function (d) {
      var s = (f.dias || [])[d] || 'PRESENTE', t = ESCALA_PRESENTE_SET.has(s), h = (f.horario_dias || [])[d] || {};
      return '<i class="' + (t ? 'p' : /^(FALTA|ATESTADO|SUSPENSÃO)$/.test(s) ? 'x' : 'f') + (d === d0 ? ' hj' : '') + '" title="' + esc(nomeSt(s)) + '">' +
        (t ? (h.entrada && h.saida ? esc(hora(h.entrada)) + '<br>' + esc(hora(h.saida)) : s === 'PRESENTE' ? '✓' : COMISSOES_STATUS_ABREV[s] || '✓') : s === 'FALTA' ? '✕' : COMISSOES_STATUS_ABREV[s] || esc(s.slice(0, 2))) + '</i>';
    }).join('');
  }
  // dado(dia, i) → { sel, n, k }: vira botão com quantas pessoas trabalham.
  function dias(days, d0, dado) {
    return '<div class="p3-r p3-cab"><span class="p3-n">Pessoa</span>' + days.map(function (x, i) {
      var t = esc(String(x.nome).slice(0, 3)) + ' ' + x.d, c = i === d0 ? ' class="hj"' : '', o = dado && dado(x, i);
      return o ? '<button type="button" data-dk="' + o.k + '" data-dd="' + i + '" aria-pressed="' + !!o.sel + '"' + c + '>' + t + '<b>' + o.n + '</b></button>' : '<span' + c + '>' + t + '</span>';
    }).join('') + '<span>Semana</span></div>';
  }
  function ordem(l) { var o = COMISSOES_SETORES.filter(function (s) { return l.indexOf(s) >= 0; }); return o.concat(l.filter(function (s) { return o.indexOf(s) < 0; })); }
  // Da Escala para a ficha da pessoa.
  function ficha(k) { window._chkMenu.ir('equipe'); setTimeout(function () { window.toggleComissoesFunc(Number(k)); }, 30); }

  function largar(F) { if (F && F.aberta && F.aberta()) F.fechar(); }
  // A central chama a cada desenho, com a aba da vez ('' = desligada).
  function aplicar(vez) {
    var c = document.body.classList, liga = on(), t = liga && tem(vez) ? vez : '', E = window.gnChkEquipe, B = window.gnChkBanco;
    c.toggle('pc3', !!t); Object.keys(ABAS).forEach(function (a) { c.toggle('pc3-' + a, a === t); });
    // Dados inteira (trava, "Resolver") também mostra a Equipe: ali a ficha aberta fica.
    if (!liga && antes || liga && t !== 'equipe' && !(vez === 'dados' && !c.contains('clm-hoje'))) if (E && (antes || E.lado())) largar(E);
    if (!liga && antes || liga && t !== 'banco') if (B && (antes || B.lado())) largar(B);
    if (antes !== null && antes !== liga || antes === null && liga) {   // ligou ou desligou: cada tela se desenha do jeito novo
      antes = liga;
      try { if (comissoesWD) window.renderComissoesFuncs(); } catch (e) {}
      try { if (_activeTab === 'escala') window.renderEscala(); } catch (e) {}
      try { if (_bhLoaded) window.renderBancoHoras(); } catch (e) {}
    }
    if (t === 'equipe' && E && E.auto) E.auto();
    if (t === 'banco' && B && B.auto) B.auto();
  }

  var css = `
  @media screen and (min-width:1100px){
    body.cpc-on.pc3{--lado:360px}
    /* com a ficha fixa, fechar não tem sentido: troca-se de pessoa na lista */
    .pc3-equipe #ce-folha.lado .cab [data-rhf="x"],.pc3-banco #bk-folha.lado .cab [data-rhf="x"]{display:none}
    .pc3-equipe .page-content{padding-top:2px!important}
    .pc3-equipe #dados-grupo-equipe .dados-grupo-corpo,.pc3-equipe #dados-grupo-equipe .dados-grupo-corpo > .card{padding-top:4px}
    .p3-t,.ce-pc #func-lista{background:var(--s2);border:1px solid var(--b2);border-radius:0 0 18px 18px;overflow:hidden;box-shadow:var(--sobe)}
    .p3-t{border-radius:18px}
    .ce-pc #ce-cab{background:var(--s2);border:1px solid var(--b2);border-bottom:0;border-radius:18px 18px 0 0}
    .p3-r{display:grid;grid-template-columns:minmax(0,1fr) repeat(7,clamp(46px,4.7vw,96px)) 72px;gap:5px;align-items:center;width:100%;box-sizing:border-box;padding:7px 12px;border:0;border-top:1px solid var(--b2);background:none;color:var(--t1);font-family:inherit;text-align:left}
    .p3-cab{border-top:0;font-size:13px;font-weight:700;color:var(--t2);text-align:center}
    .p3-cab > .p3-n{text-align:left}
    .p3-cab .hj{color:var(--t1);text-decoration:underline;text-underline-offset:4px}
    .p3-cab button{border:1px solid transparent;background:none;color:inherit;font:inherit;border-radius:12px;padding:5px 0;cursor:pointer;line-height:1.25;min-width:0}
    .p3-cab button b{display:block;font-size:17px;color:var(--t1)}
    .p3-cab button:hover{border-color:var(--b3)}
    .p3-cab [aria-pressed="true"],.p3-cab [aria-pressed="true"] b{background:var(--forte);color:#fff;text-decoration:none}
    .p3-n{min-width:0}
    .p3-n b{display:block;font-size:14.5px;line-height:1.25;overflow-wrap:anywhere;color:var(--t1)}
    .p3-n span{display:block;font-size:13px;color:var(--t2);line-height:1.3}
    .p3-n em{font-style:normal;font-weight:700;color:var(--txt-red,#b91c1c)}
    .p3-h{font-size:13px;color:var(--t2);text-align:center;white-space:nowrap}
    .p3-r i{font-style:normal;display:grid;place-content:center;min-height:38px;border-radius:9px;text-align:center;font-size:13px;font-weight:700;line-height:1.2;color:var(--t1);background:rgba(148,163,184,.12)}
    .p3-r i.p{background:rgba(16,185,129,.2)}.p3-r i.f{background:rgba(6,182,212,.2)}.p3-r i.x{background:rgba(239,68,68,.26)}
    .p3-r i.hj{box-shadow:inset 0 0 0 2px var(--t1)}
    button.p3-r{cursor:pointer}button.p3-r:hover{background:var(--s4)}
    .p3-g{display:flex;justify-content:space-between;padding:8px 14px;background:var(--s4);border-top:1px solid var(--b2);font-size:14px;font-weight:800;color:var(--t1)}
    .p3-g[hidden]{display:none}
    .p3-g span + span{font-size:13px;font-weight:600;color:var(--t2)}
    .p3-mes .p3-r{grid-template-columns:clamp(104px,11vw,190px) repeat(var(--n),minmax(0,1fr));gap:2px;padding:4px 8px}
    .p3-mes i{min-height:26px;font-size:11.5px;border-radius:5px;letter-spacing:-.4px}
    .p3-mes .p3-n b{font-size:13px}
    .p3-mes .p3-cab button{font-size:12px;border-radius:7px;padding:3px 0}.p3-mes .p3-cab button b{font-size:12.5px}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){ body.cpc-on.pc3{--lado:330px} }`;
  var st = document.createElement('style'); st.id = 'gn-chk-pc-css'; st.textContent = css; document.head.appendChild(st);

  window._chkPc = { on: on, tem: tem, aplicar: aplicar, semana: semana, dias: dias, ordem: ordem, ficha: ficha };
})();
