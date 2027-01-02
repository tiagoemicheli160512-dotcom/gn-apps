/* ── GORJETAS MESTRA no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ─────────────────────
   Pedido do Tiago (01/01/2027, "Vamos fazer todos. Quero esse ano o app com todas as melhorias"): a Mestra era o
   único app no layout antigo no computador. Só layout: calcSemana, carga, WhatsApp e Auditoria são os de sempre.

   O que muda numa tela de 1100 px ou mais, com alguém logado:
     - o menu lateral vira a coluna dos outros apps: Home, Rede, Lojas, Equipe, Dinheiro, Alertas, WhatsApp,
       Auditoria, Buscar. Lojas (Ranking e Detalhe) e Dinheiro (CMV e Mês) têm as abas em botões no topo;
     - a troca de semana fica no cabeçalho; a fila de lojas só aparece onde escolhe a loja;
     - a tela deixa de ter 700 px: Rede em três colunas ou mais, Ranking de lojas e de pessoas lado a lado, e na
       loja os sete dias de cada pessoa na linha dela, sem abrir uma por uma;
     - os números da semana e "Precisa de você" ficam presos à direita. Buscar (/ ou Ctrl+K) acha aba, loja e pessoa.

   Nenhuma função do app é trocada: aqui só se escuta (MutationObserver) e se chama setTab(), setLoja(),
   setSemIdx() e toggleExpand(). No #content só entra a linha com os nomes dos dias (#msc-dias).
   Classe e ids são os MESMOS da central do Gorjetas (gjc-*), de propósito: a folha dos tons de metal
   (GORJETAS, em gn-metal.js) vale nas duas.

   Onde NÃO vale: abaixo de 1100 px, no login e com gn_ms_pc = 'antigo' (o botão "Antigo" grava isso; no menu antigo
   aparece "Layout 2027" para voltar). 'antigo' também é o padrão das suítes (tests/_env.js).
   Teste: tests/e2e/e2e_mestra_central.js. */
(function () {
  'use strict';
  if (window._msCentral) return;
  var CHAVE = 'gn_ms_pc', MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  // [chave, ícone, nome, abas]. Aba nova: uma linha em TABS_MESTRA (app), em ABAS e em PARTES.
  var ENXUTO = typeof MS_ENXUTO !== 'undefined' && MS_ENXUTO;   // só gorjeta: sem caixa, manutenção, CMV e datas
  var PARTES = [['rede', '🏠', 'Rede', ['consolidado']], ['lojas', '🏪', 'Lojas', ['ranking', 'loja']], ['equipe', '👥', 'Equipe', ['frequencia']],
    ENXUTO ? ['mes', '📅', 'Mês', ['resumo']] : ['dinheiro', '💰', 'Dinheiro', ['financeiro', 'resumo']], ['alertas', '🚨', 'Alertas', ['alertas']], ['whatsapp', '📲', 'WhatsApp', ['whatsapp']], ['auditoria', '📜', 'Auditoria', ['auditoria']]];
  // [ícone, nome, título, explicação na busca]
  var ABAS = { consolidado: ['🏠', 'Rede', 'Rede', 'todas as lojas na semana'], ranking: ['🏆', 'Ranking', 'Ranking das lojas', 'lojas e pessoas que mais receberam'], loja: ['📋', 'Uma loja', 'Loja', 'dia a dia e cada pessoa'],
    frequencia: ['👥', 'Equipe', 'Equipe na semana', 'quem trabalhou, folga e falta'], financeiro: ['💰', 'CMV', 'CMV e feriados', 'custo sobre a venda'], resumo: ['📅', 'Mês', 'Resumo do mês', 'semanas do mês por loja'],
    alertas: ['🚨', 'Alertas', 'Alertas', 'faltas e atestados por mês'], whatsapp: ['📲', 'WhatsApp', 'WhatsApp', 'texto pronto para mandar'], auditoria: ['📜', 'Auditoria', 'Auditoria', 'quem mudou o quê'] };
  if (ENXUTO) delete ABAS.financeiro;
  var SEMANA_EM = ['consolidado', 'ranking', 'loja', 'frequencia', 'whatsapp'];
  var ultima = {}, imprimindo = false, sel = 0, relogio = 0;

  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function escp(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && larga(); }
  function dentro() { var a = id('app'); return !!a && a.style.display !== 'none'; }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  function dois(n) { return String(n).padStart(2, '0'); }
  function rotulo(i) { return 'S' + dois(CAL[i].num); }
  function periodo(i) { return CAL[i].header.replace(/\s*[—–-]\s*/, ' a '); }
  function nomeLoja(k) { var l = LOJAS_LIST_COM_TESTE.filter(function (x) { return x[0] === k; })[0]; return l ? l[1] : k; }

  // Letras miúdas sobem no computador.
  var LETRAS = { 7: 12, 7.5: 12, 8: 12, 9: 12.5, 10: 13, 11: 13.5, 12: 14, 13: 14.5 };
  var letras = Object.keys(LETRAS).map(function (t) { return 'body.gjc-on #content :is([style*="font-size:' + t + 'px"]){font-size:' + LETRAS[t] + 'px!important}'; }).join('\n');

  var css = `
  #gjc-col,#gjc-abas,#gjc-tit,#gjc-sem,#gjc-lado,#msc-dias,.gjc-voltar,.gjc-busca{display:none}
  @media ${TELA}{
    .gjc-voltar{display:flex;align-items:center;gap:9px;margin:10px 14px 0;padding:8px 12px;border-radius:999px;border:1px solid var(--bd2);background:var(--bg2);color:var(--txt);font-weight:700;font-size:13px;font-family:inherit;cursor:pointer}
    /* cores: só variáveis. A paleta clara e a escura são as do app; aqui entram as que viram letra */
    body.gjc-on{--b3:rgba(0,0,0,.24);--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--esq:light;--gy:#4A5567;--gy2:#3F4A5A;--txt3:#4A5567;--gd:#7A4A00;--gd2:#7A4A00;--gr2:#126029;--rd:#A8161F;--rd2:#A8161F;--bl2:#0757B5;--wh2:#0B5F45;--cy:#155E75;--t-warn:#7A4A00;--t-ambar:#7A4A00;--t-ambar2:#7A4A00;--t-laranja:#9A3F06;--lar:#9A3F06}
    :root[data-tema="escuro"] body.gjc-on{--b3:rgba(255,255,255,.24);--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25);--esq:dark;--gy:#BAC2CF;--gy2:#C3CAD6;--txt3:#BAC2CF;--gd:#F2C45A;--gd2:#F2C45A;--gr2:#6EE7A8;--rd:#FCA5A5;--rd2:#FCA5A5;--bl2:#93C5FD;--wh2:#6EE7B7;--cy:#67E8F9;--t-warn:#FBBF24;--t-ambar:#FBBF24;--t-ambar2:#FCD34D;--t-laranja:#FDBA74;--lar:#FDBA74}
    body.gjc-on{--lado:320px;--larg:1240px;--lat:max(22px,calc((100% - var(--larg)) / 2));padding:0 var(--lado) 0 96px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
    body.gjc-on :is(#sidebar-nav,.tab-bar,#content .wnav){display:none!important}
    body.gjc-on button:focus-visible,body.gjc-on [tabindex]:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}
    body.gjc-on #content select{color-scheme:var(--esq)}
    body.gjc-on :is(.vv,.fc-liq,.dia-val,.rv,.kv,.cc-val,.rank-val,.feriado-col-val,.rtbl td),body.gjc-on #content [style*="Consolas"]{font-family:inherit!important;font-variant-numeric:tabular-nums}

    /* coluna */
    body.gjc-on #gjc-col{display:flex;flex-direction:column;gap:5px;position:fixed;top:0;bottom:0;left:0;width:96px;z-index:110;background:var(--bg2);border-right:1px solid var(--bd);padding:10px 6px;overflow-y:auto;scrollbar-width:none}
    #gjc-col button{position:relative;flex:none;min-height:62px;border:1px solid transparent;background:none;border-radius:16px;font-family:inherit;font-weight:700;font-size:13px;line-height:1.15;color:var(--gy);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px;cursor:pointer}
    #gjc-col button b{font-size:22px;line-height:1;font-weight:400}
    #gjc-col button:hover{background:var(--bg4);color:var(--txt)}
    #gjc-col button.on{background:color-mix(in srgb,var(--or) 24%,var(--bg2));border-color:color-mix(in srgb,var(--or) 60%,transparent);color:var(--txt)}
    #gjc-col button:active{transform:translateY(2px)}
    #gjc-col hr{border:0;border-top:1px solid var(--bd);margin:1px 8px;flex:none}
    #gjc-col .pe{margin-top:auto}
    #gjc-col .mini{min-height:34px;font-size:12.5px;border-color:var(--bd);background:var(--bg2);box-shadow:var(--sobe)}
    #gjc-col i{position:absolute;top:4px;right:16px;font-style:normal;min-width:19px;height:19px;border-radius:10px;background:#B45309;color:#fff;font-size:12px;font-weight:800;line-height:19px;text-align:center;padding:0 5px;box-shadow:0 0 0 2px var(--bg2)}


    /* topo: o cabeçalho de sempre, com o nome da aba, a semana e as abas da parte */
    body.gjc-on .header{flex-flow:row wrap;gap:8px 12px;padding:11px var(--lat);background:var(--bg);border-bottom:1px solid var(--bd);box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}
    body.gjc-on :is(.h-logo,.h-info,.h-sem){display:none}
    body.gjc-on #gjc-tit{display:block;font-size:23px;font-weight:850;letter-spacing:-.5px;line-height:1.2;white-space:nowrap;color:var(--txt)}
    body.gjc-on .h-right{margin-left:auto;display:flex;align-items:center;gap:10px;flex-direction:row-reverse;order:3}
    body.gjc-on .h-right > div{gap:8px!important}
    body.gjc-on .h-user{font-size:13.5px;letter-spacing:0;color:var(--gy);font-weight:600}
    body.gjc-on .sync-txt{font-size:12.5px;margin:0;white-space:nowrap;color:var(--gy);max-width:230px;overflow:hidden;text-overflow:ellipsis}
    body.gjc-on .sync-txt.sync-err{color:var(--rd);font-weight:700}
    body.gjc-on .btn-pull{min-width:40px;height:40px;margin:0;padding:0 12px;border-radius:14px;border:1px solid var(--bd);background:var(--bg2);color:var(--txt);font-size:14px!important;font-weight:700;box-shadow:var(--sobe)}
    body.gjc-on .btn-pull:hover{border-color:var(--b3)}
    body.gjc-on .btn-pull[title="Voltar ao início"]{display:none}
    body.gjc-on #gjc-sem{display:flex;gap:6px;align-items:center;order:2}
    body.gjc-on #gjc-sem[hidden]{display:none}
    #gjc-sem button{width:40px;height:40px;border-radius:14px;border:1px solid var(--bd);background:var(--bg2);color:var(--txt);font-size:20px;line-height:1;box-shadow:var(--sobe)}
    #gjc-sem button:hover{border-color:var(--b3)}
    #gjc-sem button:disabled{opacity:.4;cursor:default}
    #gjc-sem select{height:40px;border-radius:14px;border:1px solid var(--bd2);background:var(--bg2);color:var(--txt);font-weight:750;font-size:14.5px;padding:0 10px;cursor:pointer;max-width:250px}
    body.gjc-on #gjc-abas:not(:empty){display:flex;flex-wrap:wrap;gap:7px;order:9;flex:1 0 100%}
    #gjc-abas button{min-height:38px;border:1px solid var(--bd);background:var(--bg2);color:var(--gy);border-radius:999px;padding:0 15px;font-family:inherit;font-weight:700;font-size:14px;box-shadow:var(--sobe);cursor:pointer}
    #gjc-abas button:hover{border-color:var(--b3);color:var(--txt)}
    #gjc-abas button:active{transform:translateY(2px)}
    #gjc-abas button.on{background:#C2410C;border-color:#C2410C;color:#fff}

    /* centro */
    body.gjc-on:not(.msc-fila) #loja-bar{display:none}
    body.gjc-on #loja-bar{flex-wrap:wrap;gap:7px;padding:10px var(--lat);background:var(--bg)}
    body.gjc-on :is(.loja-btn,.mt,.wha-tipo){font-size:14px;padding:0 14px;min-height:36px;color:var(--gy);background:var(--bg2);letter-spacing:0;box-shadow:var(--sobe)}
    body.gjc-on :is(.loja-btn.on,.mt.on,.wha-tipo.on){background:#C2410C;border-color:#C2410C;color:#fff}
    body.gjc-on .mes-tabs{flex-wrap:wrap;gap:7px;overflow:visible}
    body.gjc-on #content{padding:0 var(--lat)}
    body.gjc-on #content > .pad{max-width:none;margin:0;padding:16px 0 40px}
    body.gjc-on .sec-title{font-size:16px;letter-spacing:0;text-transform:none;color:var(--txt);font-weight:800;margin:14px 0 8px}
    body.gjc-on .sec-title::after{display:none}
    body.gjc-on .empty{font-size:15px;padding:30px 20px}
    body.gjc-on .toast{font-size:14.5px;bottom:26px}
    body.gjc-on hr.div{display:none}
    body.gjc-on :is(.cons-card,.rank-row,.fc,.cmv-card,.feriado-card,.wha-card,.alert){box-shadow:var(--sobe);background:var(--bg2);border-color:var(--bd)}
    body.gjc-on #content [style*="letter-spacing:1.5px"]{letter-spacing:0!important;text-transform:none!important;font-size:14.5px!important}
    body.gjc-on #content [style*="color:var(--or)"],body.gjc-on #content [style*="color:var(--or2)"]{color:var(--lar)!important}

    /* Rede: os números ficam à direita; no meio, hoje, faltas, manutenção e um cartão por loja */
    body.gjc-on[data-gjc=consolidado] #content > .pad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px;align-items:start}
    body.gjc-on[data-gjc=consolidado] #content > .pad > *{grid-column:1/-1}
    body.gjc-on[data-gjc=consolidado] #content > .pad > .kpi-g{display:none}
    :root:not(.ms-enxuto) body.gjc-on[data-gjc=consolidado] #content > .pad > .kpi-g + div + div{grid-column:1}
    :root:not(.ms-enxuto) body.gjc-on[data-gjc=consolidado] #content > .pad > .kpi-g + div + div + div{grid-column:2}
    body.gjc-on[data-gjc=consolidado] #content > .pad > .kpi-g ~ div[style]{background:var(--bg2)!important;border-color:var(--bd)!important;box-shadow:var(--sobe);border-radius:16px!important}
    :root:not(.ms-enxuto) body.gjc-on[data-gjc=consolidado] .kpi-g + div > div:last-child{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));overflow:visible!important}
    body.gjc-on .cons-grid{grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
    body.gjc-on .cons-card{border-radius:16px}
    body.gjc-on .cons-card:hover,body.gjc-on .rank-row[onclick]:hover{border-color:var(--b3)}
    body.gjc-on .cons-card.sem-dados{opacity:1;filter:none}
    body.gjc-on .cons-card.sel{box-shadow:var(--sobe)}
    body.gjc-on .cc-nome{font-size:16px;color:var(--txt);margin-bottom:6px}
    body.gjc-on .cc-bruto{font-size:13px;text-transform:none;letter-spacing:0;font-weight:600}
    body.gjc-on .cc-val{font-size:22px}
    body.gjc-on .cc-pool{font-size:13.5px}
    body.gjc-on .cc-sync{font-size:13px}

    /* Ranking: lojas à esquerda, pessoas à direita */
    body.gjc-on[data-gjc=ranking] #content > .pad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px;grid-auto-flow:row dense;align-content:start}
    body.gjc-on[data-gjc=ranking] #content > .pad > *{grid-column:1;margin-top:0!important}
    body.gjc-on[data-gjc=ranking] #content > .pad > .sec-title ~ .sec-title,body.gjc-on[data-gjc=ranking] #content > .pad > .sec-title ~ .sec-title ~ *{grid-column:2}
    body.gjc-on .rank-row{min-height:58px;padding:7px 14px;margin-bottom:6px;border-radius:14px}
    body.gjc-on .rank-row[onclick]{cursor:pointer}
    body.gjc-on .rank-pos{font-size:13px}
    body.gjc-on .rank-nome{font-size:15px}
    body.gjc-on .rank-loja{font-size:13px}
    body.gjc-on .rank-val{font-size:16px;text-align:right;text-shadow:none}

    /* Loja: o resumo em cima e uma linha por pessoa, com os sete dias à vista */
    body.gjc-on{--eq:30px minmax(110px,1fr) repeat(7,clamp(44px,5.6%,66px)) 62px 74px 100px 18px}
    body.gjc-on[data-gjc=loja] #content > .pad > div[style]:not(.sec-title){background:var(--bg2)!important;border-color:var(--bd)!important;border-radius:16px!important;padding:14px 18px!important;box-shadow:var(--sobe)}
    body.gjc-on[data-gjc=loja] #content [style*="grid-template-columns:1fr 1fr"]{grid-template-columns:repeat(4,minmax(0,1fr))!important}
    body.gjc-on[data-gjc=loja] #content .vv{font-size:20px;font-weight:800}
    body.gjc-on[data-gjc=loja] #content > .pad > div .dia-val{font-size:13.5px;opacity:1}
    body.gjc-on .dia-h{font-size:13px}
    body.gjc-on #msc-dias{display:grid;grid-template-columns:var(--eq);gap:0 7px;padding:0 13px 7px;font-size:12.5px;font-weight:700;color:var(--gy);text-align:center;white-space:nowrap;letter-spacing:-.2px}
    #msc-dias > :first-child{grid-column:1/3;text-align:left}
    #msc-dias > :nth-child(9){grid-column:12;text-align:right}
    #msc-dias .hoje{color:var(--lar);font-weight:850}
    body.gjc-on .fc{display:grid;grid-template-columns:var(--eq);gap:0 7px;align-items:center;padding:6px 12px;margin-bottom:5px;border-radius:13px}
    body.gjc-on .fc.falt{border-color:color-mix(in srgb,var(--rd) 55%,transparent);background:color-mix(in srgb,var(--rd) 7%,var(--bg2))}
    body.gjc-on :is(.fc-hdr,.fc-body,.fc-body.open,.fc .dias-g){display:contents}
    body.gjc-on .fc-hdr > *{grid-row:1;cursor:pointer}
    body.gjc-on .fc-num{width:28px;height:28px;font-size:12.5px;background:var(--bg4);border-color:var(--bd)}
    body.gjc-on .fc-nome-text{grid-column:2;font-size:14.5px;font-weight:650}
    body.gjc-on .fc-hdr > div[style*="font-size:9px"]{grid-column:10;font-size:12px!important;margin:0!important;text-align:center;overflow:hidden;text-overflow:ellipsis}
    body.gjc-on .fc-hdr > .badge{grid-column:11;font-size:12px;letter-spacing:-.2px;text-transform:none;padding:3px 0;text-align:center}
    body.gjc-on .fc-liq{grid-column:12;text-align:right;font-size:15.5px;text-shadow:none;margin:0!important}
    body.gjc-on .fc-arr{grid-column:13;text-align:center;margin:0;font-size:12px}
    body.gjc-on .fc .dia-c{grid-row:1;gap:1px;min-width:0}
    ${[1, 2, 3, 4, 5, 6, 7].map(function (n) { return 'body.gjc-on .fc .dia-c:nth-child(' + n + '){grid-column:' + (n + 2) + '}'; }).join('')}
    body.gjc-on .fc .dia-h{display:none}
    body.gjc-on .dia-badge{font-size:13px;padding:4px 1px;border-radius:8px}
    body.gjc-on .fc .dia-val{font-size:12px;font-weight:600;color:var(--gy);opacity:1;line-height:15px}
    body.gjc-on .fc-body > .fc-res{display:none}
    body.gjc-on .fc-body.open > .fc-res{display:grid;grid-column:1/-1;grid-row:2;margin-top:6px;padding:10px 0 4px;border-top:1px solid var(--bd)}
    body.gjc-on .rl{font-size:13px;text-transform:none;letter-spacing:0}
    body.gjc-on .rv{font-size:16px}

    /* Equipe: o quadro da rede em cima, as lojas em duas colunas */
    body.gjc-on[data-gjc=frequencia] #content > .pad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px;align-items:start}
    body.gjc-on[data-gjc=frequencia] #content > .pad > :not(.fq){grid-column:1/-1}
    body.gjc-on[data-gjc=frequencia] #content > .pad > .fq.aberto{grid-column:1/-1}
    body.gjc-on[data-gjc=frequencia] #content > .pad > div[style]{background:var(--bg2)!important;border-color:var(--bd)!important;border-radius:16px!important;box-shadow:var(--sobe)}

    /* Dinheiro: o CMV à esquerda, os feriados à direita; no Mês, a tabela inteira */
    body.gjc-on[data-gjc=financeiro] #content > .pad{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:0 18px;align-items:start;grid-template-rows:repeat(60,auto) 1fr}
    body.gjc-on[data-gjc=financeiro] #content > .pad > *{grid-column:2}
    body.gjc-on[data-gjc=financeiro] #content > .pad > div:first-child{grid-column:1/-1;grid-row:1}
    body.gjc-on[data-gjc=financeiro] #content > .pad > div:first-child:has(+ .anos-rel){grid-column:1}
    body.gjc-on[data-gjc=financeiro] #content > .pad > .anos-rel{grid-row:1;justify-content:flex-end;margin:0;padding:0}
    body.gjc-on[data-gjc=financeiro] #content > .pad > .sec-title{grid-column:1;grid-row:2;margin-top:0!important}
    body.gjc-on[data-gjc=financeiro] #content > .pad > #cmv-main{grid-column:1;grid-row:3/-1}
    body.gjc-on[data-gjc=financeiro] #content > .pad > #cmv-main + .sec-title{grid-column:2}
    body.gjc-on .fin-toggle button{min-height:40px;font-size:14px}
    body.gjc-on .cmv-card{border-radius:16px}
    body.gjc-on .feriado-card{border-radius:14px;margin-bottom:8px}
    body.gjc-on .feriado-nome{font-size:15px}
    body.gjc-on :is(.feriado-date,.feriado-col-label){font-size:13px;text-transform:none;letter-spacing:0}
    body.gjc-on .feriado-col-val{font-size:16px}
    body.gjc-on .rtbl{font-size:14px;background:var(--bg2);border-radius:14px;overflow:hidden}
    body.gjc-on .rtbl th{font-size:13.5px;letter-spacing:0;text-transform:none;padding:9px 14px;color:var(--gy)}
    body.gjc-on .rtbl td{font-size:14.5px;padding:6px 14px}
    body.gjc-on .rtbl td:first-child{max-width:none}
    body.gjc-on .rtbl tr.tot td{background:#B93C0A;color:#fff}
    body.gjc-on[data-gjc=resumo] #content > .pad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}
    body.gjc-on[data-gjc=resumo] #content > .pad > :not(.row-sb){grid-column:1/-1}
    body.gjc-on[data-gjc=resumo] #content > .pad > .row-sb{box-shadow:var(--sobe);border-radius:14px!important}
    body.gjc-on[data-gjc=resumo] #content .vv{font-size:18px}

    /* Alertas, WhatsApp e Auditoria */
    body.gjc-on .alert{border-radius:12px;border-left:4px solid var(--rd);padding:8px 14px;margin-bottom:6px}
    body.gjc-on .alert .an{font-size:14.5px;margin:0}
    body.gjc-on .alert .ad{font-size:13.5px}
    body.gjc-on[data-gjc=alertas] .rf-det{columns:330px;column-gap:16px}
    body.gjc-on[data-gjc=alertas] .rf-det > div{break-inside:avoid}
    body.gjc-on[data-gjc=alertas] #content > .pad > .sec-title:first-child,body.gjc-on[data-gjc=whatsapp] #content > .pad > .sec-title{display:none}
    body.gjc-on .wha-card{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:0 20px;align-content:start;grid-template-rows:auto auto auto 1fr}
    body.gjc-on .wha-title{font-size:15px;grid-column:1;margin:0 0 8px}
    body.gjc-on .wha-preview{grid-column:1;grid-row:2/-1;max-height:none;font-family:inherit;font-size:14.5px;background:var(--bg4);color:var(--txt);margin:0;border-radius:14px}
    body.gjc-on .wha-card > button{grid-column:2;min-height:46px;border-radius:14px;font-size:14.5px;margin:0 0 9px}
    body.gjc-on .btn-wha{background:#15803D;box-shadow:var(--sobe)}
    body.gjc-on .btn-copy{color:var(--txt)}
    body.gjc-on[data-gjc=auditoria] #content .alert{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1.4fr) auto;gap:0 16px;align-items:center}
    body.gjc-on[data-gjc=auditoria] #content .alert .ad:last-child{grid-column:3;white-space:nowrap}
    body.gjc-on[data-gjc=auditoria] #content button[style]{min-height:38px;border-radius:12px!important;padding:0 16px!important}

    /* direita */
    body.gjc-on #gjc-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;background:var(--bg2);border-left:1px solid var(--bd);padding:18px 16px 24px;z-index:105;scrollbar-width:thin}
    #gjc-lado .g{font-size:34px;font-weight:850;letter-spacing:-1px;line-height:1.1;font-variant-numeric:tabular-nums}
    #gjc-lado .gl{font-size:14px;color:var(--gy);margin:2px 0 10px}
    #gjc-lado .li{display:flex;justify-content:space-between;gap:10px;width:calc(100% + 16px);margin:0 -8px;padding:7px 8px;border:0;border-radius:10px;background:none;color:var(--txt);font-family:inherit;font-size:14.5px;text-align:left;cursor:pointer}
    #gjc-lado .li:hover,#gjc-lado .fa:hover{background:var(--bg4)}
    #gjc-lado .li b{font-variant-numeric:tabular-nums;white-space:nowrap}
    #gjc-lado .li span{color:var(--gy)}
    #gjc-lado h3{font-size:19px;font-weight:850;margin:14px 0 4px;padding-top:16px;border-top:1px solid var(--bd);letter-spacing:-.3px}
    #gjc-lado p{font-size:14px;color:var(--gy);line-height:1.45;padding:6px 0}
    #gjc-lado .fa{display:grid;grid-template-columns:12px 1fr auto;gap:10px;align-items:center;width:calc(100% + 16px);margin:0 -8px;text-align:left;border:0;background:none;color:var(--txt);font-family:inherit;border-radius:12px;padding:9px 8px;cursor:pointer;font-size:15px;font-weight:700;line-height:1.3}
    #gjc-lado .fa i{width:11px;height:11px;border-radius:50%}
    #gjc-lado .fa small{display:block;font-size:13.5px;font-weight:500;color:var(--gy)}
    #gjc-lado .fa span{color:var(--gy);font-size:18px}


    /* busca */
    .gjc-busca.open{display:flex;position:fixed;inset:0;z-index:290;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .gjc-busca > div{width:min(560px,100%);max-height:78vh;background:var(--bg2);color:var(--txt);border:1px solid var(--bd);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4);box-sizing:border-box}
    .gjc-busca input{min-height:48px;border:2px solid var(--b3);border-radius:14px;font-family:inherit;font-size:17px;font-weight:700;padding:0 14px;background:var(--bg);color:var(--txt);outline:none}
    #gjc-res{overflow-y:auto;display:grid;gap:2px}
    #gjc-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--txt);font-family:inherit;font-weight:700;font-size:15px;text-align:left;cursor:pointer}
    #gjc-res button span{flex:1}
    #gjc-res button small{font-size:13px;font-weight:600;color:var(--gy)}
    #gjc-res button.on,#gjc-res button:hover{background:color-mix(in srgb,var(--or) 28%,var(--bg2))}
    #gjc-res p{padding:12px;font-size:14px;color:var(--gy)}
    body.gjc-on .gjc-pisca{animation:gjcPisca 1.6s ease-out 1}
    @keyframes gjcPisca{0%{box-shadow:0 0 0 4px #F97316}100%{box-shadow:0 0 0 0 transparent}}
    body.gjc-on #gn-vendahist-faixa{left:104px!important;right:calc(var(--lado) + 8px)!important}
    ${letras}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){ body.gjc-on{--lado:270px;--lat:16px;--eq:28px minmax(84px,1fr) repeat(7,43px) 0 60px 86px 12px} body.gjc-on #msc-dias{font-size:12px;letter-spacing:-.4px} body.gjc-on .fc-hdr > div[style*="font-size:9px"]{display:none} body.gjc-on .wha-card{grid-template-columns:minmax(0,1fr) 200px} body.gjc-on[data-gjc=auditoria] #content .alert{grid-template-columns:1fr 1fr} body.gjc-on[data-gjc=auditoria] #content .alert .ad:last-child{grid-column:1/-1} }
  @media screen and (min-width:1100px) and (max-width:1499px){ body.gjc-on .h-user{display:none} }
  @media screen and (min-width:1700px){ body.gjc-on{--lado:390px} }
  `;
  (function () {
    var st = document.createElement('style'); st.id = 'gn-mestra-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  // ── Tema: o do aparelho; sem escolha, escuro na central e claro fora dela ───────────────
  function tema(liga) {
    if (!window.gnTema || ler('gn_tema') || ler('gn_chk_tema')) return;
    var quer = liga ? 'escuro' : 'claro';
    if (window.gnTema.atual() !== quer) window.gnTema.aplicar(quer);
  }
  tema(ligado());

  // ── Navegação ───────────────────────────────────────────────────────────────────────────
  function acha(k) { return PARTES.filter(function (p) { return p[0] === k; })[0]; }
  function parteDe(a) { for (var i = 0; i < PARTES.length; i++) if (PARTES[i][3].indexOf(a) >= 0) return PARTES[i][0]; return a; }
  function ir(a) { setTab(a); id('content').scrollTop = 0; seguro(); }
  function irParte(k) { var l = acha(k)[3]; ir(parteDe(state.tab) !== k && ultima[k] ? ultima[k] : l[0]); }
  function abrirLoja(k) { setLoja(k); ir('loja'); }
  function mostrar(e, foco) {
    if (!e) return;
    try { e.scrollIntoView({ block: 'center' }); if (foco) foco.focus({ preventScroll: true }); } catch (x) {}
    e.classList.remove('gjc-pisca'); void e.offsetWidth; e.classList.add('gjc-pisca');
  }

  // ── Números da semana: os do app, só leitura (calcSemana é conta pura) ───────────────────
  function semBruto(k, i, wd) {   // dias que já passaram, com a loja aberta, sem bruto
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    return CAL[i].days.reduce(function (l, d, n) {
      var iso = d.y + '-' + dois(d.m) + '-' + dois(d.d);
      if (new Date(d.y, d.m - 1, d.d) < hoje && !(parseFloat((wd.brutos || [])[n]) > 0) && !(window.gnLojaFechada && window.gnLojaFechada(iso, k))) l.push(d.nome + ' ' + dois(d.d) + '/' + dois(d.m));
      return l;
    }, []);
  }
  function numeros() {
    var i = state.semIdx, n = { i: i, bruto: 0, base: 0, liq: 0, pool: 0, dias: [] };
    LOJAS_LIST.forEach(function (l) {
      var wd = getWDLoja(l[0], i), c = calcSemana(wd, getSaldoAntesLoja(l[0], i)), d;
      n.bruto += wd.brutos.reduce(function (s, v) { return s + (parseFloat(v) || 0); }, 0);
      n.base += c.baseTotal; n.pool += c.poolRateio; n.liq += c.funcCalc.reduce(function (s, f) { return s + f.liquido; }, 0);
      if (syncStatusPorLoja[l[0]] !== 'err' && allDataPorLoja[l[0]] && (d = semBruto(l[0], i, wd)).length) n.dias.push([l[0], l[1], d]);
    });
    n.dias.sort(function (a, b) { return b[2].length - a[2].length; });
    return n;
  }

  // ── Coluna, título, semana e abas ───────────────────────────────────────────────────────
  function selo() { var s = document.querySelector('#tab-bar .tab span'); return s ? s.textContent.trim() : ''; }   // o mesmo número da aba Alertas
  function coluna() {
    var c = id('gjc-col'), parte = parteDe(state.tab);
    if (!c) {
      c = document.createElement('nav'); c.id = 'gjc-col'; c.setAttribute('aria-label', 'Partes do app Gorjetas Mestra'); document.body.appendChild(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var o = b.getAttribute('data-gjc-ir');
        if (o === 'home') window.location.href = '/gn-home.html';
        else if (o === 'buscar') abrirBusca();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else irParte(o);
      });
    }
    function bt(o, ic, nome, cls, extra, num) { return '<button type="button" data-gjc-ir="' + o + '" class="' + (cls || '') + (parte === o ? ' on' : '') + '"' + (parte === o ? ' aria-current="page"' : '') + (extra || '') + '>' + (ic ? '<b>' + ic + '</b>' : '') + nome + (num ? '<i>' + escp(num) + '</i>' : '') + '</button>'; }
    por(c, bt('home', '⬅️', 'Home') + '<hr>' + PARTES.map(function (p) { return bt(p[0], p[1], p[2], '', '', p[0] === 'alertas' ? selo() : ''); }).join('') +
      bt('buscar', '🔍', 'Buscar', 'pe', ' title="Buscar aba, loja ou pessoa (tecla /)"') +
      bt('antigo', '', 'Antigo', 'mini', ' title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo"'));
  }
  function topo() {
    var vez = state.tab, cab = document.querySelector('#app > .header'), t = id('gjc-tit'), s = id('gjc-sem'), el = id('gjc-abas');
    if (!t) {
      t = document.createElement('div'); t.id = 'gjc-tit'; cab.insertBefore(t, cab.firstChild);
      s = document.createElement('div'); s.id = 'gjc-sem';
      s.innerHTML = '<button type="button" data-passo="-1" aria-label="Semana anterior" title="Semana anterior">‹</button><select aria-label="Semana"></select><button type="button" data-passo="1" aria-label="Próxima semana" title="Próxima semana">›</button>';
      cab.appendChild(s);
      s.addEventListener('click', function (e) { var b = e.target.closest('[data-passo]'); if (b) setSemIdx(state.semIdx + Number(b.getAttribute('data-passo'))); });
      s.querySelector('select').addEventListener('change', function () { setSemIdx(Number(this.value)); });
      el = document.createElement('div'); el.id = 'gjc-abas'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Abas desta parte'); cab.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) ir(b.getAttribute('data-aba')); });
    }
    var k = parteDe(vez), p = acha(k), l = p ? p[3] : [], nome = vez === 'loja' ? nomeLoja(state.lojaAtiva) : (ABAS[vez] || ['', '', 'Gorjetas Mestra'])[2];
    if (t.textContent !== nome) t.textContent = nome;
    por(el, l.length < 2 ? '' : l.map(function (a) {
      return '<button type="button" data-aba="' + a + '" title="' + escp(ABAS[a][3]) + '" class="' + (a === vez ? 'on' : '') + '"' + (a === vez ? ' aria-current="page"' : '') + '>' + ABAS[a][0] + ' ' + escp(ABAS[a][1]) + '</button>';
    }).join(''));
    if (l.indexOf(vez) >= 0) ultima[k] = vez;
    classe('msc-fila', vez === 'loja' || (vez === 'whatsapp' && state.whaTipo === 'loja'));

    s.hidden = SEMANA_EM.indexOf(vez) < 0 || (vez === 'whatsapp' && state.whaTipo === 'alertas');
    var atual = semIdxAtual(), sel2 = s.querySelector('select'), anos = {};
    if (s.getAttribute('data-atual') !== String(atual)) {
      CAL.forEach(function (w, i) { anos[w.year] = (anos[w.year] || '') + '<option value="' + i + '">' + rotulo(i) + ' · ' + escp(periodo(i)) + (i === atual ? ' · atual' : '') + '</option>'; });
      sel2.innerHTML = Object.keys(anos).map(function (a) { return '<optgroup label="' + a + '">' + anos[a] + '</optgroup>'; }).join('');
      s.setAttribute('data-atual', atual);
    }
    if (sel2.value !== String(state.semIdx)) sel2.value = String(state.semIdx);
    s.querySelector('[data-passo="-1"]').disabled = state.semIdx <= 0;
    s.querySelector('[data-passo="1"]').disabled = state.semIdx >= CAL.length - 1;
  }
  // Os nomes dos dias, uma vez só, em cima das pessoas.
  function dias() {
    var f = state.tab === 'loja' && document.querySelector('#content .fc'); if (!f || id('msc-dias')) return;
    var h = new Date(), d = document.createElement('div'); d.id = 'msc-dias'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<span>Pessoa</span>' + CAL[state.semIdx].days.map(function (x) { return '<span' + (x.d === h.getDate() && x.m === h.getMonth() + 1 && x.y === h.getFullYear() ? ' class="hoje"' : '') + '>' + x.nome + ' ' + dois(x.d) + '</span>'; }).join('') + '<span>Líquido</span>';
    f.parentNode.insertBefore(d, f);
  }

  // ── Direita ─────────────────────────────────────────────────────────────────────────────
  function qt(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  // Cada aviso: [cor, texto, detalhe, destino]. Destino: aba ou 'loja:<chave>'.
  function avisos(n) {
    var R = '#DC2626', A = '#D97706', out = [], al = Number(selo()) || 0;
    var erro = LOJAS_LIST.filter(function (l) { return syncStatusPorLoja[l[0]] === 'err'; });
    if (erro.length) out.push([R, qt(erro.length, 'loja não carregou', 'lojas não carregaram'), erro.map(function (l) { return l[1]; }).join(', ') + ' · toque em ↓ Todas', 'consolidado']);
    n.dias.slice(0, 3).forEach(function (x) { out.push([A, x[1] + ': ' + qt(x[2].length, 'dia sem bruto', 'dias sem bruto'), x[2].join(', '), 'loja:' + x[0]]); });
    if (n.dias.length > 3) out.push([A, 'Mais ' + qt(n.dias.length - 3, 'loja com dia sem bruto', 'lojas com dia sem bruto'), n.dias.slice(3).map(function (x) { return x[1]; }).join(', '), 'ranking']);
    if (Object.keys(_statusHoje).length) {
      var cx = LOJAS_LIST.filter(function (l) { var s = _statusHoje[l[0]]; return !(s && s.fechados > 0 && !s.abertos); });
      if (cx.length) out.push([A, qt(cx.length, 'caixa sem fechar', 'caixas sem fechar'), cx.slice(0, 4).map(function (l) { return l[1]; }).join(', ') + (cx.length > 4 ? ' e mais ' + (cx.length - 4) : ''), 'consolidado']);
    }
    if (al) out.push(['#2563EB', qt(al, 'pessoa com falta ou atestado repetido', 'pessoas com falta ou atestado repetido'), 'no mês', 'alertas']);
    return out;
  }
  function levar(o) { var p = o.split(':'); if (p[0] === 'loja') abrirLoja(p[1]); else ir(o); }
  function lado(n) {
    var el = id('gjc-lado');
    if (!el) {
      el = document.createElement('aside'); el.id = 'gjc-lado'; el.setAttribute('aria-label', 'Números da rede na semana e o que precisa de você');
      document.body.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-vai]'); if (b) levar(b.getAttribute('data-vai')); });
    }
    por(el, '<div class="g">' + escp(fmtBRL(n.bruto)) + '</div><div class="gl">Bruto das ' + LOJAS_LIST.length + ' lojas na ' + rotulo(n.i) + ' · ' + escp(periodo(n.i)) + '</div>' +
      [['ranking', 'Base (90%)', n.base], ['ranking', 'Gorjetas da equipe', n.liq], ['ranking', 'Pool de rateio', n.pool]].map(function (x) { return '<button type="button" class="li" data-vai="' + x[0] + '"><span>' + x[1] + '</span><b>' + escp(fmtBRL(x[2])) + '</b></button>'; }).join('') +
      '<h3>Precisa de você</h3>' + (avisos(n).map(function (a) {
        return '<button type="button" class="fa" data-vai="' + escp(a[3]) + '"><i style="background:' + a[0] + '"></i><b>' + escp(a[1]) + '<small>' + escp(a[2]) + '</small></b><span>›</span></button>'; }).join('') || '<p>Nada pendente nesta semana.</p>'));
  }

  // ── Busca ───────────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function achados() {
    var q = limpa((id('gjc-q') || {}).value || '').trim(), out = [];
    PARTES.forEach(function (p) { p[3].forEach(function (a) { if (a !== 'loja') out.push({ e: ABAS[a][0], n: ABAS[a][2], t: ABAS[a][3], f: function () { ir(a); } }); }); });
    LOJAS_LIST_COM_TESTE.forEach(function (l) { out.push({ e: '🏪', n: l[1], t: 'loja', f: function () { abrirLoja(l[0]); } }); });
    if (q.length > 1) LOJAS_LIST.forEach(function (l) { calcSemana(getWDLoja(l[0], state.semIdx), getSaldoAntesLoja(l[0], state.semIdx)).funcCalc.forEach(function (f, i) {
      if (f.nome) out.push({ e: '👤', n: f.nome, t: l[1], f: function () { abrirLoja(l[0]); mostrar(document.querySelector('#content [data-k="' + l[0] + '_' + i + '"]')); } }); }); });
    out.push({ e: '⬅️', n: 'Home', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } });
    return out.filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; }).slice(0, 60);
  }
  function listar() {
    var a = achados(), r = id('gjc-res'); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + x.e + ' <span>' + escp(x.n) + '</span><small>' + escp(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = id('gjc-busca');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'gjc-busca'; ov.className = 'gjc-busca'; document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov) return fecharBusca(); var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i')); });
      ov.addEventListener('input', function () { sel = 0; listar(); });
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="gjc-q" type="text" autocomplete="off" placeholder="Aba, loja ou pessoa" aria-label="Buscar aba, loja ou pessoa"><div id="gjc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar(); id('gjc-q').focus();
  }
  function buscaAberta() { var ov = id('gjc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = id('gjc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }
  // Janela, trava, pergunta ou login por cima: o teclado não passa por baixo deles.
  function livre() {
    return [[.5, .5], [.3, .4], [.6, .8]].every(function (p) { var e = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !e || e === document.body || e === document.documentElement || !!e.closest('#app,#gjc-col,#gjc-lado'); });
  }
  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'gjc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('gjc-on')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) { if (livre()) { e.preventDefault(); abrirBusca(); } }
  }

  // ── A cada desenho do app ───────────────────────────────────────────────────────────────
  function voltar(mostra) {
    var nav = id('sidebar-nav'), b = nav && nav.querySelector('.gjc-voltar'); if (!nav) return;
    if (!mostra) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'gjc-voltar'; b.textContent = '✨ Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); redesenhar(); });
    nav.appendChild(b);
  }
  function redesenhar() { fecharBusca(); seguro(); }
  function aplicar() {
    if (!document.body || imprimindo) return;
    var liga = ligado(), d = dentro(), on = liga && d;
    tema(liga);
    classe('gjc-on', on);
    voltar(larga() && !liga && d);
    if (!on) { classe('msc-fila', false); var x = id('msc-dias'); if (x) x.remove(); fecharBusca(); return; }
    if (document.body.getAttribute('data-gjc') !== state.tab) document.body.setAttribute('data-gjc', state.tab);
    coluna(); topo(); dias(); lado(numeros());
  }
  // Erro aqui nunca pode parar o app: registra e volta sozinho ao layout de antes.
  function seguro() {
    try { aplicar(); }
    catch (e) { window.gnLogError && window.gnLogError('mestra:central', e); try { classe('gjc-on', false); tema(false); } catch (e2) {} }
  }
  function depois() { if (relogio) return; relogio = setTimeout(function () { relogio = 0; seguro(); }, 40); }
  window._msCentral = { ligado: ligado, aplicar: seguro };

  function iniciar() {
    document.addEventListener('keydown', tecla);
    var ligada = function () { return document.body.classList.contains('gjc-on'); }, ct = id('content');
    if (window.MutationObserver) {
      new MutationObserver(function () { if (ligada()) seguro(); }).observe(ct, { childList: true });
      new MutationObserver(depois).observe(id('app'), { attributes: true, attributeFilter: ['style'] });
    }
    try { window.matchMedia(MEDIA).addEventListener('change', seguro); } catch (e) {}
    // Imprimir sai no claro, sem a coluna e a direita (o CSS só vale na tela).
    window.addEventListener('beforeprint', function () { if (!ligada()) return; imprimindo = true; tema(false); });
    window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; seguro(); });
    seguro();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
