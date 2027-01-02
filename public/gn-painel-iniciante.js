/* ── Painel de Gestão: MODO INICIANTE ───────────────────────────────────────────────────
   Pedido do Tiago (28/12/2026): "se eu for treinar uma outra pessoa para utilizar o painel, eu
   fico na dúvida se a pessoa vai conseguir, por conta das múltiplas telas, abas, números". Ele
   viu a prévia e disse: "Gostei, pode construir."

   NASCE DESLIGADO. Quem não liga vê o Painel exatamente como antes. Liga e desliga no ❔ Guia
   (só quem abre o Painel, no celular) e fica no aparelho: gn_painel_iniciante = '1'.

   Ligado, no celular, em "Todas as lojas":
     🏠 Hoje  — o Roteiro do dia (5 passos, com ✓) e "Precisa de você hoje";
     🗂 Abas  — 6 abas de todo dia, 4 de toda semana e o resto atrás de "Ver tudo". Cada aba abre
               com UMA frase, quem olhar primeiro e o que fazer se estiver ruim; embaixo vem o
               conteúdo de sempre, com os mesmos botões, relatórios e permissões;
     ▦ Apps  — como é hoje. Rede e Lojas saem do menu: repetem a venda do Faturamento.
   O passo 5, "Por onde começar", é a única tela nova: junta as lojas que apareceram em "Olhe
   primeiro" nos passos anteriores.

   É SÓ LEITURA e não tem consulta própria: tudo sai do que o Painel já carregou, pelas funções
   das abas (_cancelMacroDados, _sem10MacroDados, _presencaMacroDados, _bloqDados). Dado que não
   chegou aparece escrito, nunca vira "está tudo certo". Maglia fora, como na venda da rede.
   Trocar de aba usa o _setDashTab de sempre. Aba nova em DASH_GRUPOS entra sozinha no "Ver tudo".
   Teste: tests/e2e/e2e_painel_iniciante.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_painel_iniciante';      // '1' liga
  var CHAVE_DIA = 'gn_painel_ini_dia';    // { dia, ok:[passos feitos], olhar:{aba:[{k,txt}]} } — vale um dia

  // per: o período em que a aba abre. 'hoje' = a semana atual (tem o dia de hoje); 'ontem' = o último dia aberto.
  var DIA = {
    bloqueios: { i: '🔒', n: 'Bloqueios', c: 'Quem está com o app travado', per: 'hoje',
      f: 'Mostra quais lojas perderam um prazo e ficaram com o app travado.',
      r: 'Toque na loja, veja o que falta e cobre só aquilo. A trava sai sozinha quando a loja resolve.' },
    presenca: { i: '👤', n: 'Presença', c: 'Quem da gerência está na loja', per: 'hoje',
      f: 'Mostra quem da gerência já confirmou que está na loja hoje.',
      r: 'Loja sem ninguém: veja em Folgas se a gerência entra mais tarde. Se já era para estar lá, ligue.' },
    fat: { i: '📈', n: 'Faturamento', c: 'A venda de cada loja', per: 'ontem',
      f: 'Mostra quanto cada loja vendeu, contra o mesmo dia da semana passada.',
      r: 'Se todas caíram juntas, foi o calendário. Procure a loja que caiu bem mais que as outras e pergunte ao gerente o que houve. Confira também se a venda foi lançada inteira.' },
    cancel: { i: '🧾', n: 'Cancelamentos', c: 'O que foi cancelado no caixa', per: 'ontem',
      f: 'Mostra as notas canceladas, com o motivo e a foto do cupom.',
      r: 'Abra as maiores e olhe a foto e o motivo. Nota acima de R$ 1.000, ou semana com o dobro do normal da loja, pede conversa com quem autorizou.' },
    sem10: { i: '💸', n: 'Sem 10%', c: 'Mesas que não pagaram os 10%', per: 'ontem',
      f: 'Mostra quanto deixamos de receber porque a mesa não pagou os 10%.',
      r: 'Se a mesma loja aparece vários dias, converse com a equipe sobre o atendimento. Se uma nota for grande demais, confira antes se foi lançada certa.' },
    att: { i: '⚠️', n: 'Atenção', c: 'Todos os avisos, loja por loja', per: 'ontem',
      f: 'Junta os avisos de cada loja, do mais grave para o mais leve.',
      r: 'Escolha uma loja só e resolva os avisos vermelhos dela. A lista inteira não se resolve num dia.' }
  };
  var SEMANA = {
    carnes: { i: '🥩', n: 'Carnes', c: 'Segunda, depois da contagem', f: 'Compara a carne que saiu com o que foi vendido na semana.' },
    semlanc: { i: '✅', n: 'Validações', c: 'Segunda: quem não respondeu', f: 'Mostra quem não lançou avarias e utensílios na semana, nem confirmou que não houve.' },
    diverg: { i: '🚨', n: 'Divergências', c: 'Uma vez por semana', f: 'Mostra caixas em que o Financeiro achou diferença e a loja ainda não explicou.' },
    folgas: { i: '📅', n: 'Folgas', c: 'Antes do fim de semana', f: 'Mostra as folgas do gerente e do sub de cada loja, dia a dia.' }
  };
  // Uma frase para cada uma das outras. Aba nova sem frase aparece só com o nome.
  var FRASES = {
    bi: 'O resumo do mês: venda, DRE, cancelamentos e ocorrências.', comp27: 'A venda de 2027 contra a de 2026.', metas: 'A meta do mês de cada loja.',
    pontos: 'Simulador: quanto cada setor ganharia por pontos. Não muda nada nas lojas.', domingos: 'Quem ficou sem a folga de domingo, e o motivo.', ocorr: 'Faltas, atestados e advertências.', efeito5x2: 'Se a escala 5x2 mudou as faltas e os atestados.', ferias: 'Férias da gerência e da equipe.',
    xadrez: 'Simula a troca de gerentes entre lojas.', banco: 'O banco de horas do mês.', extra: 'Os extras que as lojas pagaram.',
    nota: 'A nota de disciplina de cada loja.', google: 'As avaliações do Google.', historico: 'O que mudou ou foi apagado nas lojas.', cadeias: 'Caixa, notas e carnes que não batem.', carnesdia: 'Contagem de carne contra os vendidos, dia a dia.', efeito: 'O que melhorou depois das travas.', trios: 'Cachê, couvert e saldo das bandas.',
    acomp: 'Carnes e bebidas do dia nas lojas.', barris: 'Os barris de chopp e a validade.', vendidos: 'Os itens vendidos por loja.', avarias: 'O que quebrou ou estragou.',
    utensent: 'Contagem e quebra de utensílios.', emprest: 'Mercadoria que foi de uma loja para outra.', vinculos: 'Liga o item da nota ao item do estoque.',
    dre: 'O resultado de cada loja.', fichas: 'A ficha técnica dos pratos.', cmvteo: 'O custo esperado pelo que foi vendido.', custo: 'O custo de hoje de cada prato.', estoque: 'O estoque das lojas.'
  };
  var PASSOS = [
    { t: 'Veja quem está travado', d: 'Loja travada vem primeiro.', a: ['bloqueios'] },
    { t: 'Veja quem está na loja', d: 'Para saber com quem falar.', a: ['presenca'] },
    { t: 'Confira a venda de ontem', d: 'Quem caiu mais que as outras?', a: ['fat'] },
    { t: 'Olhe o caixa de ontem', d: 'Cancelamentos e mesas sem 10%.', a: ['cancel', 'sem10'] },
    { t: 'Escolha por qual loja começar', d: 'Uma loja só, e o que falar com ela.', a: ['escolha'] }
  ];
  var ORDEM = ['bloqueios', 'presenca', 'fat', 'cancel', 'sem10'];   // de onde saem os motivos do passo 5
  // "Olhe primeiro": no máximo 2 lojas por aba, e só quem se destaca. Dia calmo não aponta ninguém.
  var MAX_LOJAS = 2, QUEDA_A_MAIS = 5 /* pontos além da queda da rede */, CANC_MIN = 100, DEZ_MIN = 50 /* R$ */;

  // vista: o que o 🗂 Abas mostra. 'lista' | 'aba' | 'escolha' | 'topo' (linhas do acompanhamento)
  var S = { vista: 'lista', passo: null, sub: 0, tudo: false, ruim: false };
  var interno = false;                    // _setDashTab chamado por este arquivo

  var css = `
  .ini,.ini-pe{display:none}
  @media (max-width:767px){
    body.ini-on #dash-section .dash-wrap > .ini{display:block!important}   /* a visão geral esconde o que não é dela */
    body.ini-on .pa-menu{grid-template-columns:repeat(3,minmax(0,1fr))}
    body.ini-on .pa-menu button[data-pa="rede"],body.ini-on .pa-menu button[data-pa="lojas"]{display:none}
    body.ini-on #home-screen[data-pa="hoje"] #foco-dia-home-card,body.ini-on #home-screen[data-pa="hoje"] .dash-titulo,
    body.ini-on #home-screen[data-pa="hoje"] .dash-wrap.vg-geral > #painel-topo{display:none!important}
    /* 🗂 Abas: some o que o índice já trocava, o topo e a barra; o conteúdo da aba só aparece com ela aberta. */
    body.ini-abas #hero,body.ini-abas .dash-titulo,body.ini-abas .pi-barra,body.ini-abas .pi-acomp,
    body.ini-abas .dash-wrap > .dash-grupos,body.ini-abas .dash-wrap > .dash-secoes,body.ini-abas .dash-wrap > .dash-tabs-wrap{display:none!important}
    body.ini-abas .dash-wrap{padding-top:12px}
    body.ini-abas.ini-so .dash-wrap > :not(.ini):not(.ini-pe){display:none!important}
    body.ini-abas.ini-topo .dash-wrap > #painel-topo{display:block!important}
    body.ini-abas:not(.ini-topo) .dash-wrap > #painel-topo{display:none!important}
    .ini{color:var(--t1);font-family:inherit;line-height:1.4}
    .ini button,.ini-pe button{font-family:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .ini h2,.ini p{margin:0}
    .ini-bl{background:var(--s2);border:1px solid var(--b2);border-radius:20px;box-shadow:var(--pa-sobe,none);margin:0 0 14px;overflow:hidden}
    .ini-c{display:flex;align-items:center;gap:13px;padding:14px 15px 12px}
    .ini-n{flex:none;white-space:nowrap;font-size:42px;font-weight:900;letter-spacing:-2px;line-height:1}
    .ini-n small{font-size:19px;letter-spacing:0;color:var(--t3);font-weight:800}
    .ini-c h2{font-size:18px;font-weight:900;line-height:1.2}
    .ini-c p{font-size:14px;color:var(--t2);margin-top:2px}
    .ini-barra{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;padding:0 15px 12px}
    .ini-barra i{height:7px;border-radius:4px;background:var(--s1);box-shadow:inset 0 0 0 1px var(--b2)}
    .ini-barra i.f{background:var(--cor);box-shadow:none}
    .ini-l{width:100%;border:0;border-top:1px solid var(--b2);background:none;display:flex;align-items:center;gap:12px;text-align:left;padding:11px 15px;min-height:62px}
    .ini-l:first-child{border-top:0}
    .ini-l .n{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:16px;background:var(--s1);box-shadow:inset 0 0 0 1px var(--b2)}
    .ini-l.vez .n{background:var(--cor);color:#1A1D23;box-shadow:none}
    .ini-l.ok .n{background:#15803D;color:#fff;box-shadow:none}
    .ini-l .i{flex:none;width:26px;text-align:center;font-size:18px}
    .ini-l .x,.ini-a .x{flex:1;min-width:0}
    .ini-l b,.ini-a b{display:block;font-size:16px;line-height:1.25}
    .ini-l small,.ini-a small{display:block;font-size:13.5px;color:var(--t3);line-height:1.35;margin-top:1px}
    .ini-l .s,.ini-a .s{flex:none;color:var(--t3);font-size:20px}
    .ini-bt{display:block;width:100%;border:0;border-radius:999px;min-height:52px;font-size:16px;font-weight:800;padding:8px 16px;line-height:1.2;background:var(--s2);
      box-shadow:var(--pa-sobe,none),inset 0 0 0 1px var(--b2)}
    .ini .ini-bt.cheio,.ini-pe .ini-bt.cheio{background:var(--cor);color:#1A1D23;box-shadow:0 3px 0 color-mix(in srgb,var(--cor) 60%,#000),0 5px 12px rgba(0,0,0,.14)}
    .ini-bt:active,.ini-a:active{transform:translateY(2px)}
    .ini-d{padding:12px 15px 16px;border-top:1px solid var(--b2)}
    .ini-t{font-size:22px;font-weight:900;letter-spacing:-.4px;line-height:1.15;margin:0 0 10px}
    .ini-a{width:100%;border:0;background:var(--s2);border-radius:18px;box-shadow:var(--pa-sobe,none),inset 0 0 0 1px var(--b2);display:flex;align-items:center;gap:12px;text-align:left;
      padding:12px 13px;min-height:66px;margin:0 0 10px}
    .ini-a .i{flex:none;width:42px;height:42px;border-radius:14px;background:color-mix(in srgb,var(--cor) 38%,transparent);display:grid;place-items:center;font-size:20px}
    .ini-g{font-size:15px;font-weight:900;margin:18px 2px 8px}
    .ini-v{display:flex;align-items:center;gap:10px;margin:0 0 12px}
    .ini-v button{flex:none;border:0;background:var(--s2);border-radius:999px;min-height:44px;padding:0 16px;font-weight:800;font-size:15px;box-shadow:var(--pa-sobe,none),inset 0 0 0 1px var(--b2)}
    .ini-v span{font-size:14px;color:var(--t2);font-weight:700}
    .ini-f{background:color-mix(in srgb,var(--cor) 20%,var(--s2));border:1px solid color-mix(in srgb,var(--cor) 65%,transparent);border-radius:18px;padding:12px 14px;margin:0 0 12px!important;font-size:16px}
    .ini-o{border:1px solid rgba(239,68,68,.32);background:color-mix(in srgb,#ef4444 9%,var(--s2));border-radius:18px;margin:0 0 12px;overflow:hidden}
    .ini-o.calmo{border-color:rgba(34,197,94,.35);background:color-mix(in srgb,#22c55e 9%,var(--s2))}
    .ini-o.espera{border-color:var(--b2);background:var(--s2)}
    .ini-o > b{display:block;font-size:14px;padding:10px 14px 0;color:var(--txt-red)}
    .ini-o ul{margin:0;padding:4px 14px 10px;list-style:none}
    .ini-o li{padding:5px 0;font-size:14.5px;color:var(--t2)}
    .ini-o li strong{color:var(--t1);font-size:15.5px}
    .ini-o p{padding:11px 14px;font-size:14.5px}
    .ini-o button{width:100%;border:0;border-top:1px solid rgba(239,68,68,.22);background:none;text-align:left;padding:10px 14px;min-height:46px;font-size:15px;font-weight:800;display:flex;justify-content:space-between;align-items:center}
    .ini-o.calmo button,.ini-o.espera button{border-top-color:var(--b2)}
    .ini-o .r{padding:0 14px 13px;font-size:15px}
    .ini-1{padding:14px 15px;background:color-mix(in srgb,var(--cor) 20%,var(--s2))}
    .ini-1 small{font-size:14.5px;font-weight:700;color:var(--t2)}
    .ini-1 b{display:block;font-size:31px;font-weight:900;letter-spacing:-.8px;line-height:1.12}
    .ini-1 ul{margin:8px 0 0;padding-left:19px;font-size:15px}
    .ini-1 li{margin-top:3px}
    .ini-m{padding:10px 15px;border-top:1px solid var(--b2)}
    .ini-m b{font-size:15.5px}.ini-m small{display:block;font-size:13.5px;color:var(--t3)}
    .ini-x{font-size:13.5px;color:var(--t3);margin:0 2px 14px!important}
    body.ini-passo .ini-pe{display:block;position:fixed;left:0;right:0;bottom:var(--ini-menu,66px);z-index:84;padding:10px 14px;background:var(--chrome-bg2,var(--s2));border-top:1px solid var(--b2)}
    body.ini-passo.pa-on{padding-bottom:calc(158px + env(safe-area-inset-bottom,0px))}
  }
  @media (prefers-reduced-motion:reduce){ .ini-bt:active,.ini-a:active{transform:none} }
  `;
  (function () {
    if (document.getElementById('gn-painel-iniciante-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-iniciante-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function erro(onde, e) { try { window.gnLogError && window.gnLogError('painel:iniciante:' + onde, e); } catch (e2) {} }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function nome(k) { return (typeof LOJA_DISPLAY !== 'undefined' && LOJA_DISPLAY[k]) || k; }
  function brl(v) { return 'R$ ' + Math.round(v).toLocaleString('pt-BR'); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parte() { var hs = document.getElementById('home-screen'); return hs ? hs.getAttribute('data-pa') : null; }
  function escolhido() { return ler(CHAVE) === '1'; }
  // Vale com o menu de baixo do Painel na tela (data-pa só existe no celular, em "Todas as lojas").
  function ligado() { return escolhido() && celular() && !!parte() && !!document.querySelector('#dash-section .dash-wrap'); }

  // ── O dia: passos feitos e quem apareceu em "Olhe primeiro". Vira sozinho no dia seguinte. ──
  function doDia() {
    var hoje = iso(new Date()), d = null;
    try { d = JSON.parse(ler(CHAVE_DIA) || 'null'); } catch (e) {}
    if (!d || d.dia !== hoje || !Array.isArray(d.ok) || !d.olhar) d = { dia: hoje, ok: [], olhar: {} };
    return d;
  }
  function guardaDia(d) { gravar(CHAVE_DIA, JSON.stringify(d)); }

  // ── Período: a venda do dia só entra no fechamento, então os passos do caixa olham o último dia aberto. ──
  function ontemOff() {
    try {
      var h = new Date(), hoje = iso(h), ult = '';
      LOJAS_LISTA.forEach(function (k) { var u = window.gnUltimoDiaAberto(hoje, k); if (u > ult) ult = u; });
      if (ult && ult < hoje) return -Math.round((new Date(hoje + 'T12:00:00') - new Date(ult + 'T12:00:00')) / 864e5);
    } catch (e) { erro('ontem', e); }
    return -1;
  }
  function porPeriodo(per) {
    if (per === 'hoje') { if (_dashPer !== 'sem' || _dashWoff !== 0) { _dashWoff = 0; _setPer('sem'); } return; }
    if (per !== 'ontem') return;
    var off = ontemOff();
    if (_dashPer !== 'dia' || _dashDoff !== off) { _dashPer = 'dia'; _dashDoff = off; _setPer('dia'); }
  }
  function noDia() { return _dashPer === 'dia' && _dashDoff === ontemOff(); }
  function diaTxt() {                      // "ontem", ou "em 24/12" quando ontem a rede não abriu
    var off = ontemOff(); if (off === -1) return 'ontem';
    var d = new Date(); d.setDate(d.getDate() + off); var s = iso(d); return 'em ' + s.slice(8, 10) + '/' + s.slice(5, 7);
  }

  // ── "Olhe primeiro" ──────────────────────────────────────────────────────────────────────
  // { lista:[{k,txt}] } quando deu para conferir (vazia = ninguém se destacou); { espera:texto } quando não.
  function semMaglia(k) { return k !== LOJA_FORA_CONSOLIDADO && LOJAS_LISTA.indexOf(k) >= 0; }
  function maiores(lojas, valor, minimo, total, txt) {
    var media = lojas.reduce(function (s, l) { return s + valor(l); }, 0) / Math.max(1, total);
    return { lista: lojas.filter(function (l) { return semMaglia(l.k) && valor(l) >= minimo && valor(l) > media; })
      .sort(function (a, b) { return valor(b) - valor(a); }).slice(0, MAX_LOJAS).map(function (l) { return { k: l.k, txt: txt(l) }; }) };
  }
  var OLHAR = {
    bloqueios: function () {
      if (typeof _bloqDados === 'undefined' || !_bloqDados || _bloqDados.chave !== _bloqPeriodos().chave) return { espera: 'Carregando as travas…' };
      if (_bloqDados.rows === null) return { espera: 'Não deu para conferir as travas agora.' };
      var hoje = iso(new Date()), por = {};
      _bloqDados.rows.forEach(function (r) {
        var k = _normLoja(r.loja); if (r.dia !== hoje || r.resolvido_em || !semMaglia(k)) return;
        (por[k] = por[k] || []).push(String(_bloqRotulo(r.tipo)).replace(/^[^\p{L}\d]+/u, ''));
      });
      return { lista: Object.keys(por).map(function (k) { return { k: k, txt: 'Está travada agora: ' + por[k].join(', ') }; }) };
    },
    presenca: function () {
      if (!_dashPresencaHoje) return { espera: 'Carregando a presença…' };
      if (_dashLoadHadError) return { espera: 'Não deu para conferir a presença agora.' };
      var d = _presencaMacroDados(), sem = d.semGente.filter(function (l) { return semMaglia(l.k); });
      if (sem.length > d.nLojas / 2) return { espera: 'Ainda é cedo: ' + sem.length + ' de ' + d.nLojas + ' lojas sem confirmação. Olhe de novo mais tarde.' };
      return { lista: sem.map(function (l) { return { k: l.k, txt: 'Ninguém da gerência confirmou hoje' }; }) };
    },
    fat: function () {
      if (!_dashFat || !_dashFatPrev) return { espera: 'Carregando a venda…' };
      if (_dashLoadHadError) return { espera: 'Não deu para conferir a venda agora.' };
      var dia = (_dashRangeOf(_dashOff()).dates || [])[0];
      var ks = _lojasFatConsolidado().filter(function (k) { return !(window.gnLojaFechada && window.gnLojaFechada(dia, k)); });
      var com = ks.filter(function (k) { return _dashFatCompDe(k) > 0; });
      if (!com.length) return { espera: 'Nenhuma loja lançou a venda desse dia ainda.' };
      var faltou = ks.filter(function (k) { return !(_dashFatCompDe(k) > 0); }).map(function (k) { return { k: k, txt: 'A venda não foi lançada ' + diaTxt() }; });
      var base = com.filter(function (k) { return _dashFatPrev[k] > 0; });
      var soma = function (f) { return base.reduce(function (s, k) { return s + f(k); }, 0); };
      var q = function (a, b) { return Math.round((a - b) / b * 100); };
      var rede = base.length ? q(soma(_dashFatCompDe), soma(function (k) { return _dashFatPrev[k]; })) : 0;
      var caiu = base.map(function (k) { return { k: k, q: q(_dashFatCompDe(k), _dashFatPrev[k]) }; })
        .filter(function (x) { return x.q < 0 && x.q <= rede - QUEDA_A_MAIS; }).sort(function (a, b) { return a.q - b.q; }).slice(0, MAX_LOJAS)
        .map(function (x) { return { k: x.k, txt: 'A venda caiu ' + (-x.q) + '%' + (base.length > 1 ? '. A rede ' + (rede < 0 ? 'caiu ' + (-rede) + '%' : rede > 0 ? 'subiu ' + rede + '%' : 'ficou igual') : '') }; });
      return { lista: faltou.concat(caiu) };
    },
    cancel: function () {
      if (!_dashCancelPer) return { espera: 'Carregando os cancelamentos…' };
      if (_dashLoadHadError) return { espera: 'Não deu para conferir os cancelamentos agora.' };
      var d = _cancelMacroDados();
      return maiores(d.lojas, function (l) { return l.valor; }, CANC_MIN, d.nLojas || LOJAS_LISTA.length, function (l) { return 'Cancelou ' + brl(l.valor) + ' ' + diaTxt(); });
    },
    sem10: function () {
      if (!_dashSem10Per) return { espera: 'Carregando as notas sem 10%…' };
      if (_dashLoadHadError) return { espera: 'Não deu para conferir as notas sem 10% agora.' };
      var d = _sem10MacroDados();
      return maiores(d.lojas, function (l) { return l.dez; }, DEZ_MIN, d.nLojas || LOJAS_LISTA.length, function (l) { return 'Deixou de receber ' + brl(l.dez) + ' dos 10% ' + diaTxt(); });
    }
  };
  function olhar(id) {
    if (!OLHAR[id]) return null;
    // A frase fala de um dia só: se a pessoa mudou o período, "Olhe primeiro" não vale para ele.
    if (DIA[id].per === 'ontem' ? !noDia() : id === 'bloqueios' && !(_dashPer === 'sem' && _dashWoff === 0)) return null;
    var r; try { r = OLHAR[id](); } catch (e) { erro('olhar:' + id, e); return { espera: 'Não deu para conferir agora.' }; }
    if (r.lista) { var d = doDia(), novo = JSON.stringify(r.lista); if (JSON.stringify(d.olhar[id]) !== novo) { d.olhar[id] = r.lista; guardaDia(d); } }
    return r;
  }

  // ── Telas ────────────────────────────────────────────────────────────────────────────────
  function partesRot(rot) { var s = String(rot || ''), i = s.indexOf(' '); return i > 0 ? [s.slice(0, i), s.slice(i + 1)] : ['', s]; }
  function info(id) {
    if (typeof _abaMae === 'function' && !DIA[id] && !SEMANA[id]) id = _abaMae(id);   // abas do mesmo assunto são uma só
    if (DIA[id]) return DIA[id]; if (SEMANA[id]) return SEMANA[id];
    for (var g = 0; g < DASH_GRUPOS.length; g++) for (var j = 0; j < DASH_GRUPOS[g].abas.length; j++)
      if (DASH_GRUPOS[g].abas[j][0] === id) { var p = partesRot(DASH_GRUPOS[g].abas[j][1]); return { i: p[0], n: p[1], f: FRASES[id] || '' }; }
    return { i: '', n: id, f: '' };
  }
  function existe(id) { return DASH_GRUPOS.some(function (g) { return g.abas.some(function (a) { return a[0] === id; }); }); }

  function htmlHoje() {
    var d = doDia(), n = d.ok.length, vez = -1;
    PASSOS.forEach(function (p, i) { if (vez < 0 && d.ok.indexOf(i) < 0) vez = i; });
    return '<div class="ini-bl"><div class="ini-c"><div class="ini-n">' + n + '<small> de 5</small></div><div><h2>Roteiro do dia</h2><p>' +
      (n === 5 ? 'Pronto por hoje. Agora fale com a loja que você escolheu.' : n ? 'Continue de onde parou.' : 'Siga na ordem. Um passo leva ao outro.') + '</p></div></div>' +
      '<div class="ini-barra" aria-hidden="true">' + PASSOS.map(function (p, i) { return '<i class="' + (d.ok.indexOf(i) >= 0 ? 'f' : '') + '"></i>'; }).join('') + '</div>' +
      PASSOS.map(function (p, i) {
        var ok = d.ok.indexOf(i) >= 0;
        return '<button type="button" class="ini-l' + (ok ? ' ok' : i === vez ? ' vez' : '') + '" style="border-top:1px solid var(--b2)" data-ini-passo="' + i + '"><span class="n">' + (ok ? '✓' : i + 1) + '</span><span class="x"><b>' + p.t + '</b><small>' + p.d + '</small></span><span class="s">›</span></button>';
      }).join('') +
      '<div class="ini-d">' + (vez < 0 ? '<button type="button" class="ini-bt" data-ini="zerar">Recomeçar o roteiro</button>'
        : '<button type="button" class="ini-bt cheio" data-ini-passo="' + vez + '">' + (n ? 'Continuar no passo ' + (vez + 1) : 'Começar o roteiro') + '</button>') + '</div></div>';
  }
  function htmlLista() {
    var item = function (id) { var a = info(id); return '<button type="button" class="ini-a" data-ini-aba="' + id + '"><span class="i">' + a.i + '</span><span class="x"><b>' + esc(a.n) + '</b><small>' + esc(a.c) + '</small></span><span class="s">›</span></button>'; };
    var dia = Object.keys(DIA).filter(existe), sem = Object.keys(SEMANA).filter(existe), fora = dia.concat(sem), n = 0;
    var resto = DASH_GRUPOS.map(function (g) {
      var abas = g.abas.filter(function (a) { return fora.indexOf(a[0]) < 0; }); n += abas.length;
      return abas.length ? '<div class="ini-g">' + esc(g.rot) + '</div><div class="ini-bl">' + abas.map(function (a) {
        var x = info(a[0]); return '<button type="button" class="ini-l" data-ini-aba="' + esc(a[0]) + '"><span class="i">' + esc(x.i) + '</span><span class="x"><b>' + esc(x.n) + '</b><small>' + esc(x.f) + '</small></span></button>';
      }).join('') + '</div>' : '';
    }).join('');
    return '<div class="ini-t">Todo dia</div>' + dia.map(item).join('') + '<div class="ini-t" style="margin-top:20px">Toda semana</div>' + sem.map(item).join('') +
      '<button type="button" class="ini-bt" data-ini="tudo" aria-expanded="' + S.tudo + '" style="margin:14px 0">' + (S.tudo ? 'Esconder as outras ' + n + ' abas' : 'Ver tudo: mais ' + n + ' abas') + '</button>' +
      (S.tudo ? '<div class="ini-bl"><button type="button" class="ini-l" data-ini="topo"><span class="i">📋</span><span class="x"><b>Acompanhamento</b><small>Alertas, fechamento da semana, férias e visitas do dia.</small></span></button></div>' + resto +
        '<p class="ini-x">Já pegou o jeito? Desligue e veja o Painel completo. Para ligar de novo, abra a 🛟 Ajuda, em Painel.</p><button type="button" class="ini-bt" data-ini="desligar">Desligar o modo iniciante</button>' : '');
  }
  function cabecalho() {
    return '<div class="ini-v"><button type="button" data-ini="voltar">‹ ' + (S.passo == null ? 'Abas' : 'Roteiro') + '</button>' +
      (S.passo == null ? '' : '<span>Passo ' + (S.passo + 1) + ' de 5' + (PASSOS[S.passo].a.length > 1 ? ', tela ' + (S.sub + 1) + ' de ' + PASSOS[S.passo].a.length : '') + '</span>') + '</div>';
  }
  function htmlAba(id) {
    var a = info(id), o = olhar(id), h = cabecalho() + '<div class="ini-t">' + esc(a.i + ' ' + a.n) + '</div>' + (a.f ? '<p class="ini-f">' + esc(a.f) + '</p>' : '');
    if (!a.r) return h;
    var cls = !o || o.espera ? ' espera' : o.lista.length ? '' : ' calmo';
    return h + '<div class="ini-o' + cls + '">' + (!o ? '' : o.espera ? '<p>' + esc(o.espera) + '</p>' : o.lista.length
        ? '<b>Olhe primeiro</b><ul>' + o.lista.map(function (x) { return '<li><strong>' + esc(nome(x.k)) + '</strong><br>' + esc(x.txt) + '</li>'; }).join('') + '</ul>'
        : '<p>✅ Nenhuma loja se destacou aqui.</p>') +
      '<button type="button" data-ini="ruim" aria-expanded="' + S.ruim + '"><span>Está ruim? Veja o que fazer</span><span>' + (S.ruim ? '▴' : '▾') + '</span></button>' + (S.ruim ? '<div class="r">' + esc(a.r) + '</div>' : '') + '</div>';
  }
  function htmlEscolha() {
    var d = doDia(), por = {}, faltou = [];
    ORDEM.forEach(function (id) {
      if (!d.olhar[id]) return faltou.push(DIA[id].n);
      d.olhar[id].forEach(function (x) { if (semMaglia(x.k)) (por[x.k] = por[x.k] || []).push(x.txt); });
    });
    var lojas = Object.keys(por).sort(function (a, b) { return por[b].length - por[a].length || nome(a).localeCompare(nome(b)); }), p = lojas[0];
    return cabecalho() + '<div class="ini-t">🎯 Por onde começar</div><p class="ini-f">Junta as lojas que apareceram em "Olhe primeiro" nas telas que você viu hoje.</p>' +
      (faltou.length ? '<div class="ini-o espera"><p>Ainda não conferi: ' + esc(faltou.join(', ')) + '. Passe por ' + (faltou.length > 1 ? 'essas telas' : 'essa tela') + ' para a escolha ficar completa.</p></div>' : '') +
      (p ? '<div class="ini-bl"><div class="ini-1"><small>Comece por</small><b>' + esc(nome(p)) + '</b><ul>' + por[p].map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' +
          lojas.slice(1).map(function (k) { return '<div class="ini-m"><b>' + esc(nome(k)) + '</b><small>' + esc(por[k].join('. ')) + '.</small></div>'; }).join('') + '</div>' +
          '<div class="ini-o espera"><p><strong>O que fazer agora</strong><br>Ligue para a loja e fale só destes pontos. Pergunte o que houve antes de cobrar. Se precisar ir até lá, planeje em Visitas, no ▦ Apps.</p></div>' +
          '<button type="button" class="ini-bt" data-ini-loja="' + esc(p) + '" style="margin-bottom:14px">Abrir ' + esc(nome(p)) + '</button>'
        : faltou.length ? '' : '<div class="ini-o calmo"><p>✅ Nenhuma loja se destacou hoje. Bom dia para falar com a loja que está há mais tempo sem visita.</p></div>');
  }
  function htmlPe() {
    var P = PASSOS[S.passo], mais = S.sub < P.a.length - 1;
    return '<button type="button" class="ini-bt cheio" data-ini="proximo">' + (mais ? 'Já olhei. Agora, ' + esc(info(P.a[S.sub + 1]).n) : S.passo === PASSOS.length - 1 ? 'Escolhi. Terminar o roteiro' : 'Já olhei. Ir para o passo ' + (S.passo + 2)) + '</button>';
  }

  // ── Fim de cada desenho do Painel ───────────────────────────────────────────────────────
  var CLASSES = ['ini-on', 'ini-abas', 'ini-so', 'ini-topo', 'ini-passo'];
  function limpar() {
    CLASSES.forEach(function (c) { document.body.classList.remove(c); });
    [].forEach.call(document.querySelectorAll('.ini,.ini-pe'), function (x) { x.remove(); });
  }
  function por(wrap, cls, html, antes) {
    var el = wrap.querySelector(':scope > .' + cls);
    if (!el) { el = document.createElement('div'); el.className = cls; wrap.insertBefore(el, antes || null); }
    if (el.__h !== html) { el.innerHTML = html; el.__h = html; }
  }
  function aplicar() {
    if (!ligado()) return limpar();
    var pa = parte(), wrap = document.querySelector('#dash-section .dash-wrap'), b = document.body.classList, abas = pa === 'abas';
    if (!abas) S.passo = null;
    b.add('ini-on');
    b.toggle('ini-abas', abas);
    b.toggle('ini-so', abas && S.vista !== 'aba');
    b.toggle('ini-topo', abas && S.vista === 'topo');
    b.toggle('ini-passo', abas && S.passo != null);
    var html = pa === 'hoje' ? htmlHoje() : !abas ? '' : S.vista === 'aba' ? htmlAba(_dashTab) : S.vista === 'escolha' ? htmlEscolha()
      : S.vista === 'topo' ? cabecalho() + '<div class="ini-t">📋 Acompanhamento</div><p class="ini-f">Alertas, fechamento da semana, férias e visitas do dia. Toque numa linha para abrir.</p>' : htmlLista();
    por(wrap, 'ini', html, wrap.firstChild);
    var pe = wrap.querySelector(':scope > .ini-pe');
    if (abas && S.passo != null) por(wrap, 'ini-pe', htmlPe()); else if (pe) pe.remove();
    var menu = document.getElementById('pa-menu');
    if (menu) {
      document.documentElement.style.setProperty('--ini-menu', menu.offsetHeight + 'px');
      // Dentro do roteiro a pessoa continua no "Hoje": é de lá que ela veio e é para lá que volta.
      if (abas && S.passo != null) [].forEach.call(menu.querySelectorAll('button'), function (x) {
        var on = x.getAttribute('data-pa') === 'hoje'; x.classList.toggle('on', on);
        if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current');
      });
    }
  }
  function desenhar(topo) { try { renderDashboard(); } catch (e) { erro('desenhar', e); } if (topo) try { window.scrollTo({ top: 0 }); } catch (e) {} }

  // ── Andar ───────────────────────────────────────────────────────────────────────────────
  // O voltar do celular faz o mesmo que o "‹": usa a marca de tela sobreposta que a Home já tem.
  function marca() { return document.getElementById('ini-marca'); }
  function marcar() {
    if (marca() || typeof _registrarTelaSobreposta !== 'function') return;
    var m = document.createElement('i'); m.id = 'ini-marca'; m.hidden = true; document.body.appendChild(m);
    _registrarTelaSobreposta(m, sair);
  }
  function desmarcar() { var m = marca(); if (m) m.remove(); }
  function sair() {                        // volta para o Roteiro ou para a lista de abas
    desmarcar();
    var roteiro = S.passo != null;
    S.passo = null; S.sub = 0; S.vista = 'lista';
    if (roteiro) return window._painelMenuIr('hoje');
    desenhar(true);
  }
  function voltar() {
    var t = typeof _telasSobrepostas !== 'undefined' && _telasSobrepostas[_telasSobrepostas.length - 1];
    if (t && t.el && t.el === marca()) fecharTelaSobreposta(); else sair();
  }
  function irAba(id) {
    S.vista = id === 'escolha' || id === 'topo' ? id : 'aba'; S.ruim = false;
    gravar('gn_painel_aba', 'abas'); gravar('gn_painel_modo', 'abas');
    if (S.vista === 'aba') {
      interno = true;
      try { if (DIA[id]) porPeriodo(DIA[id].per); window._setDashTab(id); } finally { interno = false; }
      try { window.scrollTo({ top: 0 }); } catch (e) {}
    } else desenhar(true);
    marcar();
  }
  function irPasso(i) { S.passo = i; S.sub = 0; irAba(PASSOS[i].a[0]); }
  function proximo() {
    var P = PASSOS[S.passo]; if (!P) return;
    if (S.sub < P.a.length - 1) { S.sub++; return irAba(P.a[S.sub]); }
    var d = doDia(); if (d.ok.indexOf(S.passo) < 0) { d.ok.push(S.passo); guardaDia(d); }
    if (S.passo < PASSOS.length - 1) irPasso(S.passo + 1); else voltar();
  }
  function clique(e) {
    var t = e.target.closest && e.target.closest('[data-ini],[data-ini-aba],[data-ini-passo],[data-ini-loja]');
    if (!t || !t.closest('.ini,.ini-pe')) return;
    if (t.hasAttribute('data-ini-passo')) return irPasso(Number(t.getAttribute('data-ini-passo')));
    if (t.hasAttribute('data-ini-aba')) { S.passo = null; return irAba(t.getAttribute('data-ini-aba')); }
    if (t.hasAttribute('data-ini-loja')) { var k = t.getAttribute('data-ini-loja'); desmarcar(); S.passo = null; S.vista = 'lista'; return selecionarLojaMestre(k); }
    var o = t.getAttribute('data-ini');
    if (o === 'proximo') proximo();
    else if (o === 'voltar') voltar();
    else if (o === 'topo') irAba('topo');
    else if (o === 'tudo') { S.tudo = !S.tudo; aplicar(); }
    else if (o === 'ruim') { S.ruim = !S.ruim; aplicar(); }
    else if (o === 'zerar') { gravar(CHAVE_DIA, null); aplicar(); }
    else if (o === 'desligar') ligar(false);
  }

  function ligar(sim) {
    gravar(CHAVE, sim ? '1' : null);
    desmarcar(); S.vista = 'lista'; S.passo = null; S.tudo = false;
    if (sim && ler('gn_painel_aba') === 'todas') gravar('gn_painel_aba', 'hoje');   // com o menu de baixo desligado não haveria onde mostrar
    if (parte()) window._painelMenuIr('hoje'); else desenhar();
  }
  window.gnPainelIniciante = { ligado: escolhido, ligar: ligar, estado: S };

  // ❔ Guia: o único lugar onde quem não usa o modo vê alguma coisa dele.
  function cartaoGuia() {
    var g = document.getElementById('guia-content');
    if (!g || !celular() || typeof _podeVerPainelGestao !== 'function' || !_podeVerPainelGestao(session)) return;
    var velho = document.getElementById('ini-guia'); if (velho) velho.remove();
    var c = document.createElement('div'); c.id = 'ini-guia';
    c.style.cssText = 'background:var(--s2);border:1px solid var(--b2);border-radius:18px;padding:14px 16px;margin-bottom:14px;color:var(--t1)';
    c.innerHTML = '<b style="font-size:16px">🎯 Está começando no Painel?</b><p style="margin:4px 0 12px;font-size:14px;line-height:1.45;color:var(--t2)">' +
      (escolhido() ? 'O modo iniciante está ligado neste celular.' : 'O modo iniciante mostra poucas abas, explica cada número e traz um roteiro do dia. Vale só neste celular.') + '</p>' +
      '<button type="button" id="ini-guia-bt" style="width:100%;min-height:48px;border:0;border-radius:999px;font-weight:800;font-size:15px;font-family:inherit;cursor:pointer;color:#1A1D23;background:#FACC15;box-shadow:0 3px 0 #a88a06">' +
      (escolhido() ? 'Desligar o modo iniciante' : 'Ligar o modo iniciante') + '</button>';
    g.insertBefore(c, g.firstChild);
    document.getElementById('ini-guia-bt').onclick = function () { ligar(!escolhido()); fecharGuia(); try { window.scrollTo({ top: 0 }); } catch (e) {} };
  }

  function iniciar() {
    var menu = window._painelMenuAtualizar, ir = window._painelMenuIr, tab = window._setDashTab, vg = window._vgIr, guia = window.abrirGuia;
    if (typeof menu !== 'function' || typeof ir !== 'function' || typeof tab !== 'function' || menu.__ini) return;
    window._painelMenuAtualizar = function () {
      var r = menu.apply(this, arguments);
      try {
        // Rede e Lojas não existem neste modo: quem estava nelas ao ligar vai para o Hoje.
        if (escolhido() && celular() && (parte() === 'rede' || parte() === 'lojas')) { gravar('gn_painel_aba', 'hoje'); r = menu.apply(this, arguments); }
        aplicar();
      } catch (e) { erro('aplicar', e); limpar(); }
      return r;
    };
    window._painelMenuAtualizar.__ini = true;
    window._painelMenuIr = function () { if (escolhido()) { desmarcar(); S.passo = null; S.vista = 'lista'; S.tudo = false; } return ir.apply(this, arguments); };
    // Um aviso do "Precisa de você hoje" leva direto para a aba dele, já com a explicação.
    window._setDashTab = function () { if (!interno) { S.passo = null; S.vista = 'aba'; S.ruim = false; } var r = tab.apply(this, arguments); if (!interno && ligado()) marcar(); return r; };
    if (typeof vg === 'function') window._vgIr = function (alvo) { if (alvo && alvo.topo && ligado()) { S.passo = null; S.vista = 'topo'; marcar(); } return vg.apply(this, arguments); };
    if (typeof guia === 'function') window.abrirGuia = function () { var r = guia.apply(this, arguments); try { cartaoGuia(); } catch (e) { erro('guia', e); } return r; };
    document.addEventListener('click', function (e) { try { clique(e); } catch (x) { erro('clique', x); } });
    window.addEventListener('resize', function () { try { aplicar(); } catch (e) { erro('resize', e); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
