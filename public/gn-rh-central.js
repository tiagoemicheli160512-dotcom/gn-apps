/* ── RH no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ──────────────────────────────────
   Pedido do Tiago (31/12/2026): depois do Painel, da Home, do Check-list, do Lojas e do Pedidos, o RH no
   mesmo layout. Só layout: contas, permissões, janela de horário, gravação, WhatsApp e PDF iguais.

   O que muda numa tela de 1100 px ou mais, com alguém logado:
     - o menu lateral (#sidebar-nav) vira uma coluna: Home, Operações, Financeiro, Equipe, Mestra, Buscar,
       Guia. As abas de cada parte ficam em botões no topo, e a parte abre na última aba usada nela;
     - "Precisa de você" fica preso à direita: avaria para confirmar e admissão (o app já busca as duas ao
       abrir), e boleto de hoje, caixa sem conferência, foto de gorjeta e divergência depois que a aba
       deles foi aberta. O toque leva à aba;
     - Buscar (/ ou Ctrl+K) acha qualquer aba; abre no escuro enquanto o aparelho não escolheu tema.

   Nada é copiado. Os botões chamam o setTab() de sempre, e quem vê cada aba é o botão dela na .nav-bottom
   (as permissões escondem lá). O conteúdo de cada aba é o de sempre; a aparência muda por CSS em
   body.rhc-on[data-rhc=<aba>].

   Onde NÃO vale: abaixo de 1100 px, tela de login (inclusive quando a janela de horário do RH fecha) e
   gn_rh_pc = 'antigo' (o botão "Antigo" grava isso; no menu antigo aparece "Layout 2027" para voltar).
   'antigo' também é o padrão das suítes (tests/_env.js). Teste: tests/e2e/e2e_rh_central.js. */
(function () {
  'use strict';
  if (window._rhCentral) return;
  var CHAVE = 'gn_rh_pc';                 // 'antigo' desliga
  var MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  // [chave, ícone, nome, abas]. Aba nova: botão na .nav-bottom do app E uma linha em ABAS e em PARTES.
  var PARTES = [['resumo', '📊', 'Operações', ['operacoes', 'auditoria']], ['caixa', '💰', 'Financeiro', ['financeiro', 'comparativo', 'despesas', 'vencimentos', 'avarias']],
    ['equipe', '👥', 'Equipe', ['rh', 'admissoes', 'ferias', 'dossie', 'documentos']]];
  var ABAS = { operacoes: ['📊', 'Operações', 'faltas e caixa das lojas'], auditoria: ['📜', 'Auditoria', 'quem fez o quê'], financeiro: ['💰', 'Fechamentos', 'financeiro, caixas da semana'],
    comparativo: ['🔍', 'Comparativo', 'foto da gorjeta e sistema'], despesas: ['💸', 'Despesas', 'o que saiu do caixa'], vencimentos: ['📅', 'Boletos', 'vencimentos das notas'],
    avarias: ['⚠️', 'Avarias', 'pagamentos para confirmar'], rh: ['👥', 'RH e banco de horas', 'escala, setores e saldo'], admissoes: ['🆕', 'Admissões', 'funcionário novo'],
    ferias: ['🏖', 'Férias', 'quem está e quem vai sair'], dossie: ['📋', 'Dossiê', 'histórico de cada pessoa'], documentos: ['📎', 'Documentos', 'atestado, advertência e outros'], guia: ['📖', 'Guia', 'passo a passo do app'] };
  var TITULO = { financeiro: 'Financeiro', comparativo: 'Foto e sistema', despesas: 'Despesas do caixa', avarias: 'Avarias e desperdício', dossie: 'Dossiê dos funcionários', guia: 'Guia do app' };
  var ultima = {}, imprimindo = false, sel = 0, relogio = 0;

  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function escp(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && larga(); }
  function logado() { var a = id('app'); return !!a && !a.classList.contains('hidden'); }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  function aba() { try { return S.tab; } catch (e) { return 'operacoes'; } }
  function visivel(k) { var b = document.querySelector('.nav-bottom .nav-btn[data-tab="' + k + '"]'); return !!b && b.style.display !== 'none'; }

  // Letras miúdas sobem no computador.
  var LETRAS = { 8: 12, 8.5: 12, 9: 12, 9.5: 12, 10: 12.5, 10.5: 13, 11: 13, 11.5: 13.5, 12: 14, 12.5: 14, 13: 14.5, 13.5: 15 };
  var letras = Object.keys(LETRAS).map(function (t) {
    return 'body.rhc-on :is(#content,#rhc-lado,#modal-box,#rel-per-modal) :is([style*="font-size:' + t + 'px"],[style*="font-size: ' + t + 'px"]):not(svg *){font-size:' + LETRAS[t] + 'px!important}';
  }).join('\n');

  // Cor de letra escrita à mão no app segue o tema. Fica de fora quem tem fundo cheio próprio.
  var TINTAS = [['--rhc-azul', '#0969DA #2563EB #1D4ED8 #60A5FA #3B82F6'], ['--rhc-amar', '#B45309 #92400E #F59E0B #EAB308 #D97706 #FBBF24 #D4A017 #9A6700'], ['--rhc-verm', '#DC2626 #B91C1C #EF4444 #F87171 #C0392B #E74C3C #FF6B6B #CF222E'],
    ['--rhc-verd', '#059669 #16A34A #22C55E #4ADE80 #1A7F37 #25D366 #10B981 #51CF66'], ['--rhc-roxo', '#7C3AED #8B5CF6 #A78BFA'], ['--rhc-rosa', '#EC4899'], ['--rhc-lar', '#F97316'], ['--muted', '#94A3B8 #64748B']];
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(', '); }
  var FUNDO = ':not([style*="background:#"],[style*="background: rgb("],[style*="background:linear"],[style*="background:#"] *,[style*="background:linear"] *)';
  var tintas = TINTAS.map(function (t) {
    var a = [];
    t[1].split(' ').forEach(function (h) {
      [';color:' + h, '; color:' + h, '  color:' + h, '; color: rgb(' + rgb(h) + ')'].forEach(function (x) { a.push('[style*="' + x + '" i]'); });
      ['color:' + h, 'color: rgb(' + rgb(h) + ')'].forEach(function (x) { a.push('[style^="' + x + '" i]'); });
    });
    ({ '--rhc-azul': ['--accent', '--teal'], '--rhc-verd': ['--green'], '--rhc-verm': ['--red'], '--rhc-amar': ['--amber'], '--muted': ['--cinza'] }[t[0]] || []).forEach(function (v) { a.push('[style*=";color:var(' + v + ')"]', '[style*="  color:var(' + v + ')"]', '[style^="color:var(' + v + ')"]'); });
    return 'body.rhc-on :is(#content,#rhc-lado,#modal-box,#rel-per-modal) :is(' + a.join(',') + ')' + FUNDO + '{color:var(' + t[0] + ')!important}';
  }).join('\n');

  var css = `
  #rhc-col,#rhc-abas,#rhc-tit,#rhc-lado,.rhc-voltar,.rhc-busca{display:none}
  @media ${TELA}{
    .rhc-voltar{display:flex;align-items:center;gap:9px;margin:10px 14px 0;padding:8px 12px;border-radius:999px;border:1px solid var(--border);background:var(--surf);color:var(--text);font-weight:700;font-size:13px;font-family:inherit;cursor:pointer}
    /* cores: só variáveis. A paleta clara e a escura são as do app; aqui entram as que viram letra */
    body.rhc-on{--b3:rgba(0,0,0,.24);--mut2:#505C70;--muted:#4A5567;--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--esq:light;--rhc-azul:#0757B5;--rhc-amar:#7A4A00;--rhc-verm:#A8161F;--rhc-verd:#126029;--rhc-roxo:#5B21B6;--rhc-rosa:#A3175F;--rhc-lar:#9A3F06}
    :root[data-tema="escuro"] body.rhc-on{--border:#333A47;--b3:rgba(255,255,255,.24);--mut2:#9AA4B5;--muted:#BAC2CF;--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25);--esq:dark;--rhc-azul:#8DBBFF;--rhc-amar:#FBBF24;--rhc-verm:#FCA5A5;--rhc-verd:#6EE7A8;--rhc-roxo:#C9A6FF;--rhc-rosa:#F9A8D4;--rhc-lar:#FDBA74}

    body.rhc-on{--lado:320px;--larg:1240px;--lat:max(22px,calc((100% - var(--larg)) / 2));padding:0 var(--lado) 0 96px}
    body.rhc-on #sidebar-nav{display:none}
    body.rhc-on button:focus-visible,body.rhc-on [tabindex]:focus-visible,body.rhc-on summary:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}
    body.rhc-on :is(#content,#modal-box,#rel-per-modal) :is(input,select,textarea){color-scheme:var(--esq);font-family:inherit}
    body.rhc-on .num,body.rhc-on .comp-div-table td:not(:first-child),body.rhc-on [style*="monospace"]{font-family:inherit!important;font-variant-numeric:tabular-nums}

    /* coluna */
    body.rhc-on #rhc-col{display:flex;flex-direction:column;gap:5px;position:fixed;top:0;bottom:0;left:0;width:96px;z-index:110;background:var(--surf);border-right:1px solid var(--border);padding:10px 6px;overflow-y:auto;scrollbar-width:none}
    #rhc-col button{position:relative;flex:none;min-height:62px;border:1px solid transparent;background:none;border-radius:16px;font-family:inherit;font-weight:700;font-size:13px;line-height:1.15;color:var(--muted);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px;cursor:pointer}
    #rhc-col button b{font-size:22px;line-height:1;font-weight:400}
    #rhc-col button:hover{background:var(--surf2);color:var(--text)}
    #rhc-col button.on{background:color-mix(in srgb,var(--accent) 24%,var(--surf));border-color:color-mix(in srgb,var(--accent) 60%,transparent);color:var(--text)}
    #rhc-col button:active{transform:translateY(2px)}
    #rhc-col hr{border:0;border-top:1px solid var(--border);margin:1px 8px;flex:none}
    #rhc-col .pe{margin-top:auto}
    #rhc-col .mini{min-height:34px;font-size:12.5px;border-color:var(--border);background:var(--surf);box-shadow:var(--sobe)}
    .rhc-n{font-style:normal;min-width:19px;height:19px;border-radius:10px;background:#DC2626;color:#fff;font-size:12px;font-weight:800;line-height:19px;text-align:center;padding:0 5px}
    #rhc-col .rhc-n{position:absolute;top:4px;right:16px;box-shadow:0 0 0 2px var(--surf)}

    /* topo: o cabeçalho de sempre, com o nome da aba e as abas da parte */
    body.rhc-on header{height:auto;flex-flow:row wrap;gap:8px 10px;padding:10px var(--lat);background:var(--bg)}
    body.rhc-on .hdr-title{display:none}
    body.rhc-on #rhc-tit{display:block;font-size:23px;font-weight:850;letter-spacing:-.5px;line-height:1.2;white-space:nowrap}
    body.rhc-on .hdr-right{gap:12px;margin-left:auto}
    body.rhc-on :is(.hdr-date,.hdr-user){font-size:13.5px;max-width:180px}
    body.rhc-on .hdr-right button{width:auto;min-width:40px;height:40px;border-radius:14px!important;border:1px solid var(--border)!important;background:var(--surf)!important;color:var(--text)!important;font-size:15px!important;box-shadow:var(--sobe);display:flex;align-items:center;justify-content:center}
    body.rhc-on .hdr-right button[title="Voltar ao início"]{display:none}
    body.rhc-on #rhc-abas:not(:empty){display:flex;flex-wrap:wrap;gap:7px;order:9;flex:1 0 100%}
    #rhc-abas button{min-height:38px;border:1px solid var(--border);background:var(--surf);color:var(--muted);border-radius:999px;padding:0 15px;font-family:inherit;font-weight:700;font-size:14px;box-shadow:var(--sobe);display:flex;align-items:center;gap:7px;cursor:pointer}
    #rhc-abas button:hover{border-color:var(--b3);color:var(--text)}
    #rhc-abas button:active{transform:translateY(2px)}
    #rhc-abas button.on{background:var(--accent);border-color:var(--accent);color:#fff}

    /* centro */
    body.rhc-on #aviso-guia-bar{margin:12px var(--lat) 0!important;font-size:14px!important}
    body.rhc-on #content{padding:16px var(--lat) 40px!important}
    body.rhc-on #toast{bottom:26px!important;font-size:14.5px}
    body.rhc-on .sec-title{font-size:17px}
    body.rhc-on .sec-sub{font-size:13px}
    body.rhc-on .filter-row{flex-wrap:wrap;overflow:visible;gap:7px!important}
    body.rhc-on .ftab{font-size:13.5px;padding:7px 14px;background:var(--surf)}
    body.rhc-on .ftab.ativo{background:var(--accent)}
    body.rhc-on .week-nav{border-radius:14px;padding:7px 12px}
    body.rhc-on .week-nav button{width:36px;height:36px;border-radius:11px;color:var(--text);font-size:16px}
    body.rhc-on .week-num,body.rhc-on .week-label{font-size:16px!important;font-weight:800!important}
    body.rhc-on .week-period{font-size:13px;font-weight:500}
    body.rhc-on :is(.card,.loja-card,.comp-card,.doss-card){border-radius:16px;box-shadow:var(--sobe)}
    body.rhc-on .card-header{padding:12px 16px}
    body.rhc-on .card-title{font-size:15px!important}
    body.rhc-on .card-body{padding:12px 16px}
    body.rhc-on .stat{border-radius:14px;padding:12px 14px;background:var(--surf);box-shadow:var(--sobe)}
    body.rhc-on .stat-val,body.rhc-on .stat-val[style*="font-size"]{font-size:25px!important;font-weight:850;letter-spacing:-.4px}
    body.rhc-on .stat-lbl{font-size:12.5px;letter-spacing:0;text-transform:none;font-weight:600;margin-top:5px}
    body.rhc-on .stat.g .stat-val{color:var(--rhc-verd)}
    body.rhc-on .stat.r .stat-val{color:var(--rhc-verm)}
    body.rhc-on .stat.a .stat-val{color:var(--rhc-amar)}
    body.rhc-on .stat.b .stat-val,body.rhc-on .fin-total{color:var(--rhc-azul)}
    body.rhc-on .badge{font-size:12.5px;padding:3px 10px;letter-spacing:0}
    body.rhc-on .badge-ok{color:var(--rhc-verd)}
    body.rhc-on .badge-err{color:var(--rhc-verm)}
    body.rhc-on .badge-warn{color:var(--rhc-amar)}
    body.rhc-on .badge-info{color:var(--rhc-azul)}
    body.rhc-on .badge-muted{color:var(--muted)}
    body.rhc-on :is(.btn,.btn-sm){font-size:13.5px!important;border-radius:12px;min-height:36px;padding:0 14px!important}
    body.rhc-on .btn-danger{color:var(--rhc-verm)}
    body.rhc-on :is(.fin-table,.rh-table) th{font-size:12.5px;letter-spacing:0;text-transform:none;padding:8px 14px}
    body.rhc-on :is(.fin-table,.rh-table) td{font-size:14px;padding:9px 14px}
    body.rhc-on .rh-table .nome-col{min-width:150px}
    body.rhc-on .day-pill{font-size:12px;padding:3px 7px;min-width:30px;border-radius:6px}
    body.rhc-on .day-P{color:var(--rhc-verd)}
    body.rhc-on .day-F{color:var(--rhc-verm)}
    body.rhc-on .day-AT{color:var(--rhc-amar)}
    body.rhc-on .day-S{color:var(--rhc-lar)}
    body.rhc-on .day-FG{color:var(--rhc-azul)}
    body.rhc-on .day-BH{color:var(--rhc-roxo)}
    body.rhc-on .empty-text{font-size:15px}
    body.rhc-on .form-label{font-size:13px;letter-spacing:0;text-transform:none}

    /* operações: relatórios numa linha, lojas lado a lado */
    body.rhc-on[data-rhc=operacoes] #content > div:has(> button[style*="#25d366"]){display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
    body.rhc-on[data-rhc=operacoes] #content > div:has(> button[style*="#25d366"]) > button{margin:0!important;border-radius:14px!important;min-height:44px;background:var(--surf)!important;border:1px solid var(--border)!important;color:var(--text)!important;box-shadow:var(--sobe);font-size:14px!important}
    body.rhc-on[data-rhc=operacoes] #content > div:has(> button[style*="#25d366"]) > button:hover{border-color:var(--b3)!important}
    body.rhc-on .loja-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr));gap:10px;align-items:start}
    body.rhc-on .loja-card-header{padding:11px 16px}
    body.rhc-on .loja-name{font-size:15px}
    body.rhc-on .loja-metric-val{font-size:19px}
    body.rhc-on .loja-metric-lbl{font-size:12px;letter-spacing:0;text-transform:none}
    body.rhc-on .loja-atestados-rank-title{font-size:12.5px;letter-spacing:0;text-transform:none}

    /* listas de cartões lado a lado; título, filtro e resumo usam a linha toda */
    body.rhc-on:is([data-rhc=despesas],[data-rhc=comparativo],[data-rhc=documentos],[data-rhc=auditoria],[data-rhc=avarias]) #content:not(:has(> .empty:only-child)){display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr));gap:10px;align-items:start;align-content:start;grid-auto-rows:max-content}
    body.rhc-on:is([data-rhc=despesas],[data-rhc=comparativo],[data-rhc=documentos],[data-rhc=auditoria],[data-rhc=avarias]) #content > *{grid-column:1/-1;margin:0!important;min-width:0}
    body.rhc-on[data-rhc=despesas] #content > .card[data-rf=desp],body.rhc-on[data-rhc=comparativo] #content > .comp-card,body.rhc-on[data-rhc=documentos] #content > .card:not(:first-child),body.rhc-on[data-rhc=auditoria] #content > .card,body.rhc-on[data-rhc=avarias] #content > .card[style*="border-left"]{grid-column:auto}
    body.rhc-on[data-rhc=comparativo] #content > .comp-card:has(.comp-div-body){grid-column:1/-1}
    body.rhc-on[data-rhc=despesas] #content > .card{padding:13px 16px!important}
    body.rhc-on .comp-loja{font-size:15px}
    body.rhc-on .comp-div-table{font-size:14px}
    body.rhc-on[data-rhc=avarias] #content > .card{opacity:1!important}

    /* equipe */
    body.rhc-on[data-rhc=dossie] #content > div:has(> .doss-card){display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr));gap:10px;align-items:start}
    body.rhc-on .doss-card{margin:0}
    body.rhc-on .doss-card:has(.doss-exp){grid-column:1/-1}
    body.rhc-on[data-rhc=dossie] #content > div:first-child:not(.sec-header){top:-16px!important;margin:-16px calc(var(--lat) * -1) 12px!important;padding:9px var(--lat)!important;border-left:0!important}
    body.rhc-on .doss-nome{font-size:15px}
    body.rhc-on .doss-meta{font-size:13px}
    body.rhc-on .doss-stat-val{font-size:19px}
    body.rhc-on .doss-stat-lbl{font-size:12px;letter-spacing:0;text-transform:none}
    body.rhc-on .guia-intro,body.rhc-on .guia-purpose{font-size:15px}
    body.rhc-on .guia-acc summary{font-size:15px}
    body.rhc-on :is(.guia-steps li,.guia-plain li,.guia-callout,.guia-legenda){font-size:14.5px}
    body.rhc-on .guia-steps li::before{font-size:12px;width:20px;height:20px}
    body.rhc-on .guia-ui{color:var(--rhc-azul)}
    body.rhc-on :is(.guia-badge,.guia-sub,.guia-field b,.guia-field span,.guia-acc summary .guia-num){font-size:13px}

    /* fundo cheio com letra branca: tom que se lê */
    body.rhc-on :is(#content,#modal-box,#rel-per-modal) button[style*="background:#25d366" i]{background:#15803D!important}
    body.rhc-on :is(#content,#modal-box) button[style*="background:#3b82f6" i]{background:#2563EB!important}
    body.rhc-on #content span[style*="color:#fff;background:var(--red)"]{background:#B91C1C!important}
    /* situação da admissão: letra e fundo do mesmo tom (o fundo é a cor + 1f) */
    body.rhc-on #content span[style*="1f;border-radius:6px"]{color:var(--text)!important}
    body.rhc-on #content span[style*="#10b9811f"]{color:var(--rhc-verd)!important}

    /* janela do app */
    body.rhc-on #modal-bg{align-items:center;padding:20px}
    body.rhc-on #modal-box{border-radius:22px;padding:20px 22px 24px}
    body.rhc-on .modal-handle{display:none}
    body.rhc-on .modal-title{font-size:19px}

    body.rhc-on #rel-per-modal{align-items:center!important}
    body.rhc-on #rel-per-box{border-radius:22px!important;padding:20px 22px!important}

    /* direita */
    body.rhc-on #rhc-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;background:var(--surf);border-left:1px solid var(--border);padding:18px 16px 24px;z-index:105;scrollbar-width:thin}
    #rhc-lado h3{font-size:19px;font-weight:850;margin:0 0 6px;letter-spacing:-.3px}
    #rhc-lista button{display:grid;grid-template-columns:12px 1fr auto;gap:2px 10px;align-items:center;width:calc(100% + 16px);margin:0 -8px;text-align:left;border:0;background:none;color:var(--text);font-family:inherit;border-radius:12px;padding:10px 8px;cursor:pointer}
    #rhc-lista button:hover{background:var(--surf2)}
    #rhc-lista i{width:11px;height:11px;border-radius:50%}
    #rhc-lista b{font-size:15px;line-height:1.3;font-weight:750}
    #rhc-lista small{grid-column:2/3;font-size:13.5px;color:var(--muted);line-height:1.35}
    #rhc-lista span{grid-row:1/3;grid-column:3;color:var(--mut2);font-size:18px}
    #rhc-lista p{font-size:14px;color:var(--muted);line-height:1.45;padding:8px 0;border-top:1px solid var(--border);margin-top:8px}

    /* busca */
    .rhc-busca.open{display:flex;position:fixed;inset:0;z-index:290;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .rhc-busca > div{width:min(560px,100%);max-height:78vh;background:var(--surf);color:var(--text);border:1px solid var(--border);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4);box-sizing:border-box}
    .rhc-busca input{min-height:48px;border:2px solid var(--b3);border-radius:14px;font-family:inherit;font-size:17px;font-weight:700;padding:0 14px;background:var(--bg);color:var(--text);outline:none}
    #rhc-res{overflow-y:auto;display:grid;gap:2px}
    #rhc-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--text);font-family:inherit;font-weight:700;font-size:15px;text-align:left;cursor:pointer}
    #rhc-res button span{flex:1}
    #rhc-res button small{font-size:13px;font-weight:600;color:var(--muted)}
    #rhc-res button.on,#rhc-res button:hover{background:color-mix(in srgb,var(--accent) 28%,var(--surf))}
    #rhc-res p{padding:12px;font-size:14px;color:var(--muted)}
    body.rhc-on #gn-vendahist-faixa{left:104px!important;right:calc(var(--lado) + 8px)!important}
    ${letras}
    ${tintas}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){ body.rhc-on{--lado:280px;--lat:16px} body.rhc-on .hdr-date{display:none} }
  @media screen and (min-width:1700px){ body.rhc-on{--lado:390px} }
  `;
  (function () {
    if (id('gn-rh-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-rh-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  // ── Tema: o do aparelho; sem escolha, escuro na central e claro fora dela ───────────────
  function tema(liga) {
    if (!window.gnTema || ler('gn_tema') || ler('gn_chk_tema')) return;
    var quer = liga ? 'escuro' : 'claro';
    if (window.gnTema.atual() !== quer) window.gnTema.aplicar(quer);
  }
  tema(ligado());

  // ── Coluna, abas da parte e título ──────────────────────────────────────────────────────
  function abasDe(p) { return p[3].filter(visivel); }
  function acha(k) { return PARTES.filter(function (p) { return p[0] === k; })[0]; }
  function parteDe(a) { for (var i = 0; i < PARTES.length; i++) if (PARTES[i][3].indexOf(a) >= 0) return PARTES[i][0]; return a; }
  function ir(a) { try { setTab(a); id('content').scrollTop = 0; } catch (e) {} seguro(); }
  function irParte(k) {
    var l = abasDe(acha(k)); if (!l.length) return;
    ir(parteDe(aba()) !== k && l.indexOf(ultima[k]) >= 0 ? ultima[k] : l[0]);
  }
  function selo(a) { var b = id(a + '-badge'); return b && b.style.display !== 'none' ? +b.textContent.trim() || 0 : 0; }
  function numero(abas) { var q = ['avarias', 'admissoes'].reduce(function (s, a) { return s + (abas.indexOf(a) >= 0 ? selo(a) : 0); }, 0); return q ? '<i class="rhc-n">' + q + '</i>' : ''; }
  function coluna(vez) {
    var c = id('rhc-col');
    if (!c) {
      c = document.createElement('nav'); c.id = 'rhc-col'; c.setAttribute('aria-label', 'Partes do app RH'); document.body.appendChild(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var o = b.getAttribute('data-rhc-ir');
        if (o === 'home') window.location.href = '/gn-home.html';
        else if (o === 'mestra') window.location.href = '/gn-comissoes-mestra.html';
        else if (o === 'buscar') abrirBusca();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else if (o === 'guia') ir('guia');
        else irParte(o);
      });
    }
    var parte = parteDe(vez);
    function bt(o, ic, nome, cls, extra, num) { return '<button type="button" data-rhc-ir="' + o + '" class="' + (cls || '') + (parte === o ? ' on' : '') + '"' + (parte === o ? ' aria-current="page"' : '') + (extra || '') + '>' + (ic ? '<b>' + ic + '</b>' : '') + nome + (num || '') + '</button>'; }
    por(c, bt('home', '🏠', 'Home') + '<hr>' + PARTES.map(function (p) { var l = abasDe(p); return l.length ? bt(p[0], p[1], p[2], '', '', numero(l)) : ''; }).join('') +
      bt('mestra', '👑', 'Mestra', '', ' title="Abre a planilha Mestra"') + bt('buscar', '🔍', 'Buscar', 'pe', ' title="Buscar uma aba (tecla /)"') + bt('guia', '', '📖 Guia', 'mini') +
      bt('antigo', '', 'Antigo', 'mini', ' title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo"'));
  }
  function topo(vez) {
    var cab = document.querySelector('#app > header'), el = id('rhc-abas'), t = id('rhc-tit');
    if (!el) {
      t = document.createElement('div'); t.id = 'rhc-tit'; cab.insertBefore(t, cab.firstChild);
      el = document.createElement('div'); el.id = 'rhc-abas'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Abas desta parte'); cab.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) ir(b.getAttribute('data-aba')); });
    }
    var k = parteDe(vez), p = acha(k), l = p ? abasDe(p) : [];
    por(el, l.length < 2 ? '' : l.map(function (a) {
      return '<button type="button" data-aba="' + a + '" title="' + escp(ABAS[a][2]) + '" class="' + (a === vez ? 'on' : '') + '"' + (a === vez ? ' aria-current="page"' : '') + '>' + ABAS[a][0] + ' ' + escp(ABAS[a][1]) + numero([a]) + '</button>';
    }).join(''));
    var nome = TITULO[vez] || (ABAS[vez] || ['', 'RH'])[1];
    if (t.textContent !== nome) t.textContent = nome;
    if (l.indexOf(vez) >= 0) ultima[k] = vez;
  }

  // ── Direita ─────────────────────────────────────────────────────────────────────────────
  function n(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  function nomes(l) { var u = l.filter(function (x, i) { return x && l.indexOf(x) === i; }); return u.slice(0, 3).join(', ') + (u.length > 3 ? ' e mais ' + (u.length - 3) : ''); }
  function loja(k) { var l = LOJAS.filter(function (x) { return x.comKey === k || x.userKey === k || x.chkKey === k; })[0]; return l ? l.display : k; }
  // Cada aviso: [ordem, cor, texto, detalhe, aba]. Só lê o que o app já carregou: nenhuma busca nova.
  function avisos(vez) {
    var R = '#DC2626', A = '#D97706', out = [];
    function por1(cor, tx, det, a) { if (a !== vez && visivel(a)) out.push([cor === R ? 0 : 1, cor, tx, det, a]); }
    var av = []; (S.avariasData || []).forEach(function (d) { d.avarias.forEach(function (x) { if (x.status === 'loja_confirmou') av.push(loja(d.lojaKey)); }); });
    if (av.length) por1(R, n(av.length, 'avaria para confirmar', 'avarias para confirmar'), nomes(av), 'avarias');
    var ad = S.admissoes || [], nova = ad.filter(function (a) { return !a.visto_rh_em; }), doc = ad.filter(function (a) { return a.visto_rh_em && !a.registro_em; });
    if (nova.length) por1(R, n(nova.length, 'admissão nova', 'admissões novas'), nomes(nova.map(function (a) { return loja(a.loja); })), 'admissoes');
    if (doc.length) por1(A, n(doc.length, 'admissão sem registro', 'admissões sem registro'), nomes(doc.map(function (a) { return loja(a.loja); })), 'admissoes');
    var bo = (S.vencimentosData || []).filter(function (b) { return b.diff === 0; });
    if (bo.length) por1(R, n(bo.length, 'boleto vence hoje', 'boletos vencem hoje'), money(bo.reduce(function (s, b) { return s + b.total; }, 0)), 'vencimentos');
    var cx = (S.caixaSemana || []).filter(function (c) { return !S.caixaConferencias[c.id]; });
    if (cx.length) por1(A, n(cx.length, 'caixa sem conferência', 'caixas sem conferência'), 'semana de ' + formatSemana(S.finSemana).periodo.replace(' – ', ' a '), 'financeiro');
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }
  function lado(vez) {
    var el = id('rhc-lado');
    if (!el) {
      el = document.createElement('aside'); el.id = 'rhc-lado'; el.setAttribute('aria-label', 'Precisa de você');
      el.innerHTML = '<h3>Precisa de você</h3><div id="rhc-lista"></div>';
      document.body.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aviso]'); if (b) ir(b.getAttribute('data-aviso')); });
    }
    // Boleto e caixa só são lidos quando a aba deles abre: dizer isso, em vez de parecer que está tudo em dia.
    var falta = [!(S.vencimentosData || []).length && visivel('vencimentos') && vez !== 'vencimentos' ? 'Boletos' : '', !(S.caixaSemana || []).length && visivel('financeiro') && vez !== 'financeiro' ? 'Fechamentos' : ''].filter(Boolean);
    por(id('rhc-lista'), avisos(vez).map(function (a) {
      return '<button type="button" data-aviso="' + a[4] + '"><i style="background:' + a[1] + '"></i><b>' + escp(a[2]) + '</b><small>' + escp(a[3]) + '</small><span>›</span></button>';
    }).join('') + '<p>' + (falta.length ? escp(falta.join(' e ')) + (falta.length > 1 ? ' avisam' : ' avisa') + ' aqui depois que você abrir a aba.' : 'O que precisar de você aparece aqui.') + '</p>');
  }

  // ── Busca ───────────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function achados() {
    var q = limpa((id('rhc-q') || {}).value || '').trim(), out = [];
    PARTES.forEach(function (p) { abasDe(p).forEach(function (a) { out.push({ e: ABAS[a][0], n: TITULO[a] || ABAS[a][1], t: ABAS[a][2], f: function () { ir(a); } }); }); });
    out.push({ e: '📖', n: 'Guia do app', t: 'passo a passo', f: function () { ir('guia'); } });
    out.push({ e: '🏠', n: 'Home da loja', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } });
    return out.filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; });
  }
  function listar() {
    var a = achados(), r = id('rhc-res'); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + x.e + ' <span>' + escp(x.n) + '</span><small>' + escp(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = id('rhc-busca');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'rhc-busca'; ov.className = 'rhc-busca'; document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov) return fecharBusca(); var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i')); });
      ov.addEventListener('input', function () { sel = 0; listar(); });
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="rhc-q" type="text" autocomplete="off" placeholder="O que você procura?" aria-label="Buscar uma aba"><div id="rhc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar(); id('rhc-q').focus();
  }
  function buscaAberta() { var ov = id('rhc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = id('rhc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }
  // Janela, trava, senha ou login por cima: o teclado não passa por baixo deles.
  function livre() {
    return [[.5, .5], [.3, .4], [.6, .8]].every(function (p) { var e = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !e || e === document.body || e === document.documentElement || !!e.closest('#app,#rhc-col,#rhc-lado'); });
  }
  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'rhc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('rhc-on')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) { if (livre()) { e.preventDefault(); abrirBusca(); } }
  }

  // ── A cada desenho do app ───────────────────────────────────────────────────────────────
  function voltar(mostrar) {
    var nav = id('sidebar-nav'), b = nav && nav.querySelector('.rhc-voltar'); if (!nav) return;
    if (!mostrar) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'rhc-voltar'; b.textContent = '✨ Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); redesenhar(); });
    nav.appendChild(b);
  }
  function redesenhar() { fecharBusca(); seguro(); }
  function aplicar() {
    if (!document.body || imprimindo) return;
    var liga = ligado(), dentro = logado(), on = liga && dentro, vez = aba();
    tema(liga);
    classe('rhc-on', on);
    voltar(larga() && !liga && dentro);
    if (!on) { fecharBusca(); return; }
    var b = document.body;
    if (b.getAttribute('data-rhc') !== vez) b.setAttribute('data-rhc', vez);
    coluna(vez); topo(vez); lado(vez);
  }
  function seguro() {
    try { aplicar(); }
    catch (e) { window.gnLogError && window.gnLogError('rh:central', e); try { classe('rhc-on', false); tema(false); } catch (e2) {} }
  }
  function depois() { if (relogio) return; relogio = setTimeout(function () { relogio = 0; seguro(); }, 60); }
  window._rhCentral = { ligado: ligado, aplicar: seguro };

  function iniciar() {
    document.addEventListener('keydown', tecla);
    if (window.MutationObserver) {
      new MutationObserver(function () { if (document.body.classList.contains('rhc-on')) seguro(); }).observe(id('content'), { childList: true });
      new MutationObserver(depois).observe(document.querySelector('.nav-bottom'), { attributes: true, subtree: true, childList: true, characterData: true, attributeFilter: ['class', 'style'] });
      new MutationObserver(depois).observe(id('app'), { attributes: true, attributeFilter: ['class'] });
    }
    try { window.matchMedia(MEDIA).addEventListener('change', seguro); } catch (e) {}
    // Imprimir sai no claro, sem a coluna e a direita (o CSS só vale na tela).
    window.addEventListener('beforeprint', function () { if (!document.body.classList.contains('rhc-on')) return; imprimindo = true; tema(false); });
    window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; seguro(); });
    seguro();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
