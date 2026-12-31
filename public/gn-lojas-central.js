/* ── Lojas no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ───────────────────────────────
   Pedido do Tiago (31/12/2026): depois do Painel, da Home da loja e do Check-list, o próximo app no
   mesmo layout. Só layout: travas, permissões, contas, gravação, WhatsApp e PDF iguais.

   O que muda numa tela de 1100 px ou mais, com alguém logado:
     - a fila de botões do pé (#nav) vira uma coluna à esquerda: Home, Início, Pedido, Entrega, Estoque,
       Barris (Gestão para mestre e compras), Guia e Buscar. As outras abas de cada parte ficam em botões
       no topo, e a parte abre na última aba usada nela;
     - "Precisa de você" fica preso à direita: barril vencido, entrega atrasada ou de hoje, nota pendente,
       empréstimo, item abaixo do mínimo. O toque leva à aba. No Início, os cartões de aviso que já
       existiam (Entregas Atrasadas, Estoque Crítico…) vão para a direita em vez de se repetir no meio;
     - a lista do Pedido e a do Estoque ficam em linhas e colunas, com a busca presa no topo;
     - Buscar (/ ou Ctrl+K) acha qualquer aba; abre no escuro enquanto o aparelho não escolheu tema.

   Nada é copiado. Os botões chamam o goTab() de sempre, e é ele quem decide as travas. Quem vê cada aba
   e a cor de cada aviso vêm do menu do celular (gn-lojas-menu.js, window._ljMenu), que lê os botões do
   #nav. Os números da direita saem das mesmas funções do Início (getEntregasAtrasadas, getAlertasEstoque…).

   Onde NÃO vale: abaixo de 1100 px, tela de login e gn_lj_pc = 'antigo' (o botão "Antigo" grava isso; na
   barra antiga aparece "Layout 2027" para voltar). 'antigo' também é o padrão das suítes (tests/_env.js).
   Teste: tests/e2e/e2e_lojas_central.js. */
(function () {
  'use strict';
  if (window._ljCentral) return;
  var CHAVE = 'gn_lj_pc';                 // 'antigo' desliga
  var MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  // Fichas só aparece quando está aberta (hoje ela abre pelos botões do Início e do Estoque, não pelo menu).
  var PARTES = [['inicio', '☀️', 'Início', ['home']], ['pedido', '📋', 'Pedido', ['pedido', 'hortifruti']],
    ['entrega', '✅', 'Entrega', ['entrega', 'notas', 'entradas', 'vinculos']],
    ['estoque', '🛒', 'Estoque', ['estoque', 'avarias', 'transf', 'fichas']], ['barris', '🍺', 'Barris', ['barris']],
    ['gestao', '⚙️', 'Gestão', ['gestao', 'vendas', 'contagem', 'relatorio']]];
  var SEM_LADO = ['gestao', 'fichas', 'relatorio', 'usuarios'];   // tabela larga: usa a tela toda
  var ultima = {}, temaMeu = false, imprimindo = false, sel = 0, relogio = 0;

  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && larga(); }
  function semTema() { return !ler('gn_tema'); }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  function menu() { return window._ljMenu || null; }
  function aba() { try { return tab; } catch (e) { return 'home'; } }

  // Letras miúdas sobem no computador (a tabela do celular é a de gn-letras.js).
  var LETRAS = { 9: 12, 9.5: 12, 10: 12.5, 10.5: 12.5, 11: 13, 11.5: 13.5, 12: 14, 12.5: 14, 13: 14.5, 13.5: 15 };
  var letras = Object.keys(LETRAS).map(function (t) {
    return 'body.ljc-on :is(#content,#ljc-lado) :is([style*="font-size:' + t + 'px"],[style*="font-size: ' + t + 'px"]):not(table *,svg *){font-size:' + LETRAS[t] + 'px!important}';
  }).concat([[9, 11.5], [10, 12], [11, 13], [12, 13.5]].map(function (t) { return 'body.ljc-on #content table :is([style*="font-size:' + t[0] + 'px"]){font-size:' + t[1] + 'px!important}'; })).join('\n');

  // Cor de letra escrita à mão no app (a mesma no claro e no escuro) segue o tema. Fica de fora quem tem fundo próprio.
  var TINTAS = [['--txt-amber', '#B45309 #D97706 #92400E #78350F #F59E0B #C2410C #C04A08'], ['--txt-red', '#DC2626 #B91C1C #991B1B #EF4444 #7F1D1D'],
    ['--txt-green', '#059669 #16A34A #047857 #065F46 #15803D #10B981'], ['--txt-blue', '#2563EB #1D4ED8 #0E7490 #3B82F6 #155E75 #3730A3'], ['--txt-purple', '#6D28D9 #7C3AED #8B5CF6'],
    ['--tinta', '#E8580A'], ['--t1', '#1A1D23 #1A1A2E #0F172A'], ['--t2', '#475569 #64748B #334155 #1E293B']];
  // Vale também nas janelas e travas do próprio app, que já seguem o tema. As dos módulos (gn-*.js) têm cor própria.
  var ONDE = ':is(#content,#ljc-lado,[id^="modal"],#confSyncModal,#_relValorModal,#_relEstVigModal,#avisoZeradosHortiModal,#_pedidoPreviaModal,#avarAssinaModal,#avisoBarrisOverlay,[id*="trava" i])';
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(', '); }
  var tintas = TINTAS.map(function (t) {
    return 'body.ljc-on ' + ONDE + ' :is(' + t[1].split(' ').map(function (h) {
      return [';color:' + h, '; color:' + h, ' color:' + h, '; color: rgb(' + rgb(h) + ')'].map(function (x) { return '[style*="' + x + '" i]'; }).concat('[style^="color:' + h + '" i]', '[style^="color: rgb(' + rgb(h) + ')"]').join(',');
    }).join(',') + '):not([style*="background:#"],[style*="background: rgb("],[style*="background:#"] *){color:var(' + t[0] + ')!important}';
  }).join('\n');

  var css = `
  #ljc-col,#ljc-abas,#ljc-tit,#ljc-lado,.ljc-voltar,.ljc-busca{display:none}
  @media ${TELA}{
    .ljc-voltar{display:flex;align-items:center;gap:6px;flex:none;margin:8px 14px;padding:0 16px;border-radius:999px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);font-weight:700;font-size:13px}
    body.ljc-on{--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--lado:310px;--larg:1240px;--forte:#C24704;--cab:66px;padding:0 0 0 96px;height:auto;min-height:100%}   /* altura livre: com 100% o cabeçalho preso ia embora depois de uma tela */
    :root:not([data-tema="escuro"]) body.ljc-on{--t2:#3B4658;--t3:#505C70;--txt-amber:#8A3F06;--txt-red:#9B1515;--txt-green:#0D5A2C;--txt-blue:#1E40AF;--txt-purple:#5420AF;--tinta:#A63B02}
    :root[data-tema="escuro"] body.ljc-on{--t3:#9AA4B5;--tinta:#FF8A4C;--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25)}
    body.ljc-on.ljc-lado{padding-right:var(--lado)}
    body.ljc-on:is([data-ljc=pedido],[data-ljc=estoque],[data-ljc=contagem],[data-ljc=vendas]){--larg:1500px}
    body.ljc-on button:focus-visible,body.ljc-on [tabindex]:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}
    body.ljc-on #nav{display:none!important}

    /* coluna */
    body.ljc-on #ljc-col{display:flex;flex-direction:column;gap:5px;position:fixed;top:0;bottom:0;left:0;width:96px;z-index:31;background:var(--s2);border-right:1px solid var(--b2);padding:10px 6px;overflow-y:auto;scrollbar-width:none}
    #ljc-col button{position:relative;flex:none;min-height:62px;border:1px solid transparent;background:none;border-radius:16px;font-weight:700;font-size:13px;line-height:1.15;color:var(--t2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px}
    #ljc-col button b{font-size:22px;line-height:1;font-weight:400}
    #ljc-col button:hover{background:var(--s4);color:var(--t1)}
    #ljc-col button.on{background:color-mix(in srgb,var(--gn) 24%,var(--s2));border-color:color-mix(in srgb,var(--gn) 55%,transparent);color:var(--t1)}
    #ljc-col button:active{transform:translateY(2px)}
    #ljc-col i{position:absolute;top:8px;right:22px;width:11px;height:11px;border-radius:50%;box-shadow:0 0 0 2px var(--s2)}
    #ljc-col hr{border:0;border-top:1px solid var(--b2);margin:1px 8px;flex:none;width:auto}
    #ljc-col .pe{margin-top:auto}
    #ljc-col .mini{min-height:34px;font-size:12.5px;border-color:var(--b2);background:var(--s2);box-shadow:var(--sobe)}

    /* topo: o cabeçalho de sempre, em linha, com o nome da aba */
    body.ljc-on #header{flex-wrap:wrap;gap:8px;padding:10px max(22px,calc((100% - var(--larg)) / 2));border-bottom:1px solid var(--b2);background:var(--s1);backdrop-filter:none}
    body.ljc-on #header > [title="Voltar ao início"]{display:none}
    body.ljc-on #ljc-tit{display:block;order:-1;margin-right:auto;font-size:23px;font-weight:850;letter-spacing:-.5px;color:var(--t1);line-height:1.2;white-space:nowrap}
    body.ljc-on #weekBox{flex:0 1 auto;min-width:210px;padding:4px 16px}
    body.ljc-on #weekBox .loja-name{font-size:14.5px;letter-spacing:0;font-weight:800}
    body.ljc-on #weekBox .week-range{font-size:13px;opacity:1;color:var(--t2)}
    body.ljc-on :is(#btnPrev,#btnNext){width:40px;height:40px;border-radius:14px;box-shadow:var(--sobe)}
    body.ljc-on #selLoja{max-width:180px;min-height:40px;font-size:14px;border-radius:14px;padding:0 10px}
    body.ljc-on #header > :is([title="Salvar"],[title="Sincronizar"],[title^="Sair"],[data-botao-tema]){width:40px!important;height:40px!important;border-radius:14px!important;font-size:17px!important;box-shadow:var(--sobe);display:grid!important;place-items:center;padding:0!important}
    body.ljc-on #header > :is([title^="Sair"],[data-botao-tema]){order:2;background:var(--s2)!important;border:1px solid var(--b2)!important}
    body.ljc-on #ljc-abas:not(:empty){display:flex;flex-wrap:wrap;gap:7px;order:9;flex:1 0 100%}
    #ljc-abas button{position:relative;min-height:38px;border:1px solid var(--b2);background:var(--s2);color:var(--t2);border-radius:999px;padding:0 15px;font-weight:700;font-size:14px;box-shadow:var(--sobe);display:flex;align-items:center;gap:7px}
    #ljc-abas button:hover{border-color:var(--b3);color:var(--t1)}
    #ljc-abas button:active{transform:translateY(2px)}
    #ljc-abas button.on{background:var(--forte);border-color:var(--forte);color:#fff}
    #ljc-abas i{width:10px;height:10px;border-radius:50%}
    #ljc-abas .on i{display:none}

    /* nota fiscal desde ontem: o app vira só a aba Entradas, sem cabeçalho nem fila; aqui também */
    body.ljc-on.ljc-cheia{padding-left:0;padding-right:0}
    body.ljc-cheia :is(#ljc-col,#ljc-lado){display:none!important}

    /* centro */
    body.ljc-on > div[id^="aviso-"]{margin:12px max(22px,calc((100% - var(--larg)) / 2)) 0!important;border-radius:16px!important;font-size:14px!important}
    body.ljc-on.ljc-lado > #aviso-barris-bar{display:none!important}
    body.ljc-on #content{max-width:calc(var(--larg) + 44px);margin:0 auto;padding:16px 22px 40px}
    body.ljc-on #content .section{gap:14px}
    body.ljc-on #content .card{background:var(--s2);border-color:var(--b2);border-radius:18px;box-shadow:var(--sobe)}
    body.ljc-on #content .card-header{font-size:13px;letter-spacing:.2px;color:var(--t2);border-bottom-color:var(--b1)}
    body.ljc-on #content .sec-label{font-size:15px!important;letter-spacing:0;text-transform:none;color:var(--t1)}
    body.ljc-on #content .item-name{font-size:14.5px!important}
    body.ljc-on #content .row-item{border-bottom-color:var(--b1)}
    body.ljc-on #content .inp-full,body.ljc-on #content .inp-num{border-color:var(--b2)}
    body.ljc-on #content :is(.inp-full,.search-inp)::placeholder{color:var(--t3)}
    body.ljc-on #content .search-wrap{background:var(--s2);border-color:var(--b2)}
    body.ljc-on #content .search-count{font-size:13px;position:absolute;right:50px;top:0;bottom:0;display:flex;align-items:center;padding:0;pointer-events:none}
    body.ljc-on #content .count-badge{font-size:15px;color:var(--tinta)}
    /* a busca fica presa logo abaixo do cabeçalho; o que já era preso, abaixo dela */
    body.ljc-on #content .search-bar{position:sticky;top:var(--cab);z-index:28;padding:8px 0 6px;margin:-8px 0 0}
    body.ljc-on #content [style*="position:sticky"]{top:var(--cab)!important;background:var(--s1)!important}
    body.ljc-on[data-ljc=pedido] #content [style*="position:sticky"]{top:calc(var(--cab) + 58px)!important;display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:0!important}
    body.ljc-on[data-ljc=pedido] #content [style*="position:sticky"] > button{width:auto!important;padding:0 24px!important;min-height:42px;border-radius:999px!important}
    body.ljc-on[data-ljc=pedido] #content [style*="position:sticky"] > div[style*="overflow-x"]{flex-wrap:wrap;overflow:visible!important;padding-top:0!important}

    body.ljc-on #content input{color-scheme:var(--esquema-cor)}
    body.ljc-on #content :is(input[readonly],.inp-num)::-webkit-inner-spin-button{display:none}
    body.ljc-on #content :is(input,select).inp-full{min-height:38px}
    body.ljc-on #content div:has(> .ep-grupo){display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:12px;align-items:start}
    body.ljc-on #content div:has(> .ep-grupo) > :is(:not(.ep-grupo),.ep-grupo.aberto){grid-column:1/-1}
    body.ljc-on #content .ep-grupo{margin:0}

    /* início: três números, o fluxo da semana e o cancelamento lado a lado */
    body.ljc-on[data-ljc=home] #content > .section{display:grid;grid-template-columns:1fr 1fr;align-items:start}
    body.ljc-on[data-ljc=home] #content > .section > *{grid-column:1/-1}
    body.ljc-on[data-ljc=home] #content > .section > .ljc-fluxo{grid-column:1;grid-row:2}
    body.ljc-on[data-ljc=home] #content > .section > #cancelRedeCard:not(:empty){grid-column:2;grid-row:2;padding-top:24px}
    body.ljc-on[data-ljc=home] #content > .section > #cancelRedeCard:empty ~ .ljc-fluxo{grid-column:1/-1}
    body.ljc-on[data-ljc=home] #content > .section > .hc-aviso:empty{display:none}
    body.ljc-on[data-ljc=home] #content > .section > div:not([class]):is([style*="--fill-sutil"]),body.ljc-on #cancelRedeCard > div{background:var(--s2)!important;border-color:var(--b2)!important;border-radius:18px!important;box-shadow:var(--sobe)}
    body.ljc-on #content .hero{background:none!important;padding:0;border-radius:0}
    body.ljc-on #content .hero > :not(.stats-grid){display:none}
    body.ljc-on #content .stats-grid{margin:0;gap:14px}
    body.ljc-on #content .stat-box{background:var(--s2);border-color:var(--b2);border-radius:18px;padding:16px 18px;text-align:left;box-shadow:var(--sobe)}
    body.ljc-on #content .stat-num{font-size:31px!important;font-weight:850;letter-spacing:-.8px;color:var(--t1)!important}
    body.ljc-on #content .stat-lbl{font-size:14.5px;color:var(--t2);margin:0}
    body.ljc-on #content .flow-btn{box-shadow:var(--sobe);border-color:var(--b2)}
    body.ljc-on #content .flow-title{font-size:15px}
    body.ljc-on #content .flow-sub{font-size:13.5px;color:var(--t2)}
    body.ljc-on #content .lojas-grid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}
    body.ljc-on #content .loja-btn{background:var(--s2);border-color:var(--b2)}
    body.ljc-on #content .loja-btn-name{font-size:14px}
    body.ljc-on #content .loja-btn-sub{font-size:12.5px}

    /* pedido: uma linha por item */
    body.ljc-on[data-ljc=pedido] #content .card > .row-item[data-search]{display:grid;grid-template-columns:minmax(0,1fr) auto 330px;gap:2px 14px!important;align-items:center!important;padding:9px 14px}
    body.ljc-on[data-ljc=pedido] #content .row-item[data-search] > :nth-child(1){grid-area:1/1/2/3}
    body.ljc-on[data-ljc=pedido] #content .row-item[data-search] > :nth-child(2){grid-area:2/1}
    body.ljc-on[data-ljc=pedido] #content .row-item[data-search] > :nth-child(3){grid-area:2/2;padding-left:0!important;margin:0!important;flex-wrap:nowrap!important}
    body.ljc-on[data-ljc=pedido] #content .row-item[data-search] > :nth-child(4){grid-area:1/3/3/4;padding-left:0!important}
    body.ljc-on[data-ljc=pedido] #content .row-item[data-search] > :nth-child(4) > div > div:has(> label){display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 6px;align-items:center}
    body.ljc-on[data-ljc=pedido] #content .row-item[data-search] > :nth-child(4) label{grid-column:1/-1;text-transform:none!important}
    body.ljc-on #content input[style*="8px 5px 36px"]{padding-left:48px!important;height:36px;font-size:15px!important}

    /* estoque: colunas */
    body.ljc-on:is([data-ljc=estoque],[data-ljc=contagem],[data-ljc=vendas]) #content .card{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:1px}
    body.ljc-on:is([data-ljc=estoque],[data-ljc=contagem],[data-ljc=vendas]) #content .card > .row-item{border:0;box-shadow:0 0 0 1px var(--b1)}

    /* entrega: fornecedores lado a lado; o que está aberto usa a linha toda */
    body.ljc-on #content .ep-grupo{border-color:var(--b2);background:var(--s2);border-radius:16px;box-shadow:var(--sobe)}
    body.ljc-on #content :is(.ep-grupo-header,.ep-grupo-body){background:none}
    body.ljc-on #content .ep-lote-btn{background:var(--s2)!important;color:var(--txt-green)!important}
    body.ljc-on #content .ep-grupo-nome{font-size:15px;letter-spacing:0}

    /* empréstimos no claro: a caixa cinza-escura vira branca */
    :root:not([data-tema="escuro"]) body.ljc-on[data-ljc=transf] #content :is([style*="background:rgba(0,0,0,.2"],[style*="background:rgba(0,0,0,.3"]){background:var(--s2)!important}

    /* a faixa da venda do ano passado não cobre a coluna nem a direita */
    body.ljc-on #gn-vendahist-faixa{left:104px!important}
    body.ljc-on.ljc-lado #gn-vendahist-faixa{right:calc(var(--lado) + 8px)!important}

    /* filtros do Valor do estoque: letra apagada sobre cinza no escuro */
    body.ljc-on #_relValorModal button[style*="background:var(--t4)"]{background:var(--s4)!important;border-color:var(--b3)!important}

    /* direita */
    body.ljc-on.ljc-lado #ljc-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);overflow-y:auto;overscroll-behavior:contain;background:var(--s2);border-left:1px solid var(--b2);padding:18px 16px 24px;z-index:29;scrollbar-width:thin}
    #ljc-lado h3{font-size:19px;font-weight:850;color:var(--t1);margin:0 0 6px;letter-spacing:-.3px}
    #ljc-lista button{display:grid;grid-template-columns:12px 1fr auto;gap:2px 10px;align-items:center;width:calc(100% + 16px);margin:0 -8px;text-align:left;background:none;color:var(--t1);border-radius:12px;padding:10px 8px}
    #ljc-lista button:hover{background:var(--s4)}
    #ljc-lista i{width:11px;height:11px;border-radius:50%}
    #ljc-lista b{font-size:15px;line-height:1.3;font-weight:750}
    #ljc-lista small{grid-column:2/3;font-size:13.5px;color:var(--t2);line-height:1.35}
    #ljc-lista span{grid-row:1/3;grid-column:3;color:var(--t3);font-size:18px}
    #ljc-lista p{font-size:14.5px;color:var(--t2);line-height:1.45;padding:4px 0}
    #ljc-avisos > *{margin-top:12px}

    /* busca */
    .ljc-busca.open{display:flex;position:fixed;inset:0;z-index:290;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .ljc-busca > div{width:min(560px,100%);max-height:78vh;background:var(--s2);color:var(--t1);border:1px solid var(--b2);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
    .ljc-busca input{min-height:48px;border:2px solid var(--b3);border-radius:14px;font-size:17px;font-weight:700;padding:0 14px;background:var(--s1);color:var(--t1)}
    #ljc-res{overflow-y:auto;display:grid;gap:2px}
    #ljc-res button{display:flex;align-items:center;gap:11px;min-height:42px;background:none;border-radius:12px;padding:0 12px;color:var(--t1);font-weight:700;font-size:15px;text-align:left}
    #ljc-res button span{flex:1}
    #ljc-res button small{font-size:13px;font-weight:600;color:var(--t3)}
    #ljc-res button.on,#ljc-res button:hover{background:color-mix(in srgb,var(--gn) 28%,var(--s2))}
    #ljc-res p{padding:12px;font-size:14px;color:var(--t3)}
    ${letras}
    ${tintas}
    body.ljc-on :is(#content,#ljc-lado) :is([style*=";color:var(--gn)"],[style^="color:var(--gn)"]){color:var(--tinta)!important}
    body.ljc-on #content .item-code{font-size:12px;width:50px}
    body.ljc-on #content .guia-ui{color:var(--tinta);font-size:13px}
    body.ljc-on #content :is(.guia-acc summary .guia-num,.guia-badge,.guia-sub){font-size:12.5px;color:var(--t2)}
    body.ljc-on #content [style*="background:#E8580A" i]{background:var(--forte)!important}
    body.ljc-on #content :is([style*="background:#16a34a" i],[style*="background:#059669" i])[style*="color:#fff" i]{background:#15803D!important}
    body.ljc-on :is(#content,[id^="modal"],#_relValorModal,#_relEstVigModal,#syncModal) button:is([style*="gradient(135deg,#16a34a" i],[style*="gradient(135deg,#059669" i],[style*="gradient(135deg,#10b981" i]){background:#15803D!important}
    body.ljc-on #content button[style*="gradient(135deg,#E8580A" i]{background:var(--forte)!important}
    body.ljc-on .ep-badges > span[style*="color:#D97706"]{color:var(--txt-amber)!important}
    body.ljc-on .ep-badges > span[style*="color:#16A34A"]{color:var(--txt-green)!important}
    body.ljc-on .ep-badges > span[style*="color:#7C3AED"]{color:var(--txt-purple)!important}
    body.ljc-on #content [style*="opacity:.75"]{opacity:1!important}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){ body.ljc-on{--lado:270px} body.ljc-on #content{padding:14px 16px 32px} body.ljc-on #header{padding-left:16px;padding-right:16px} }
  @media screen and (min-width:1700px){ body.ljc-on{--lado:380px} }
  `;
  (function () {
    if (id('gn-lojas-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-lojas-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  // ── Tema: escuro só enquanto o aparelho não tem escolha, como nos outros. Não grava nada. ──
  function tema(liga) {
    if (!window.gnTema) return;
    if (liga && semTema()) { if (window.gnTema.atual() !== 'escuro') window.gnTema.aplicar('escuro'); temaMeu = true; }
    else if (temaMeu) { temaMeu = false; if (semTema()) window.gnTema.aplicar('claro'); }
  }
  if (ligado() && semTema()) { document.documentElement.setAttribute('data-tema', 'escuro'); temaMeu = true; }

  // ── Coluna, abas da parte e título ──────────────────────────────────────────────────────
  function info(m, a) { var x = null; m.menu.concat(m.mais).forEach(function (l) { if (l[0] === a) x = l; }); return x || [a, '📄', a, '']; }
  function abasDe(m, p) { return p[3].filter(function (a) { return a === 'fichas' ? aba() === 'fichas' : m.visivel(a); }); }
  function parteDe(a) { for (var i = 0; i < PARTES.length; i++) if (PARTES[i][3].indexOf(a) >= 0) return PARTES[i][0]; return a; }
  function ir(a) { goTab(a); try { window.scrollTo(0, 0); } catch (e) {} seguro(); }
  function irParte(k) {
    var m = menu(), l = abasDe(m, PARTES.filter(function (p) { return p[0] === k; })[0]); if (!l.length) return;
    ir(parteDe(aba()) !== k && l.indexOf(ultima[k]) >= 0 ? ultima[k] : l[0]);
  }
  function bolinha(m, abas) {
    var c = abas.filter(m.temAviso).map(m.corAviso).sort(function (a, b) { return m.peso(a) - m.peso(b); });
    return c.length ? '<i style="background:' + esc(c[0]) + '"></i>' : '';
  }
  function coluna(m, vez) {
    var c = id('ljc-col');
    if (!c) {
      c = document.createElement('nav'); c.id = 'ljc-col'; c.setAttribute('aria-label', 'Partes do app Lojas'); document.body.appendChild(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var o = b.getAttribute('data-ljc-ir');
        if (o === 'home') window.location.href = '/gn-home.html';
        else if (o === 'buscar') abrirBusca();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else if (o === 'guia') ir('guia');
        else irParte(o);
      });
    }
    var parte = parteDe(vez);
    function bt(o, ic, nome, cls, extra, dot) { return '<button type="button" data-ljc-ir="' + o + '" class="' + (cls || '') + (parte === o ? ' on' : '') + '"' + (parte === o ? ' aria-current="page"' : '') + (extra || '') + '>' + (ic ? '<b>' + ic + '</b>' : '') + nome + (dot || '') + '</button>'; }
    por(c, bt('home', '🏠', 'Home') + '<hr>' + PARTES.map(function (p) { var l = abasDe(m, p); return l.length ? bt(p[0], p[1], p[2], '', '', bolinha(m, l)) : ''; }).join('') +
      bt('buscar', '🔍', 'Buscar', 'pe', ' title="Buscar uma aba (tecla /)"') + bt('guia', '', '📖 Guia', 'mini') +
      bt('antigo', '', 'Antigo', 'mini', ' title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo"'));
  }
  function topo(m, vez) {
    var cab = id('header'), el = id('ljc-abas'), t = id('ljc-tit');
    if (!el) {
      t = document.createElement('div'); t.id = 'ljc-tit'; cab.insertBefore(t, cab.firstChild);
      el = document.createElement('div'); el.id = 'ljc-abas'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Abas desta parte'); cab.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) ir(b.getAttribute('data-aba')); });
    }
    var k = parteDe(vez), p = PARTES.filter(function (x) { return x[0] === k; })[0], l = p ? abasDe(m, p) : [];
    por(el, l.length < 2 ? '' : l.map(function (a) {
      var i = info(m, a);
      return '<button type="button" data-aba="' + a + '" title="' + esc(i[3] || '') + '" class="' + (a === vez ? 'on' : '') + '"' + (a === vez ? ' aria-current="page"' : '') + '>' + i[1] + ' ' + esc(i[2]) + bolinha(m, [a]) + '</button>';
    }).join(''));
    var nome = vez === 'usuarios' ? 'Usuários' : info(m, vez)[2];
    if (t.textContent !== nome) t.textContent = nome;
    if (l.indexOf(vez) >= 0) ultima[k] = vez;
    document.body.style.setProperty('--cab', cab.offsetHeight + 'px');   // 0 com o cabeçalho escondido
  }

  // ── Direita ─────────────────────────────────────────────────────────────────────────────
  function n(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  function nomes(l) { var u = l.filter(function (x, i) { return x && l.indexOf(x) === i; }); return u.slice(0, 3).join(', ') + (u.length > 3 ? ' e mais ' + (u.length - 3) : ''); }
  // Cada aviso: [ordem, cor, texto, detalhe, aba]. No Início ficam fora os que já têm cartão próprio.
  function avisos(m, vez) {
    var R = '#DC2626', A = '#D97706', V = '#8b5cf6', out = [], casa = vez === 'home';
    function por1(cor, tx, det, a) { if (m.visivel(a)) out.push([cor === R ? 0 : cor === A ? 1 : 2, cor, tx, det, a]); }
    var hoje = wkKey(new Date());
    var bar = barrisAtivos.map(function (b) { return { b: b, c: _barrilCriticidade(b) }; }).filter(function (x) { return x.c.nivel !== 'ok'; }).sort(function (x, y) { return x.c.dias - y.c.dias; });
    var venc = bar.filter(function (x) { return x.c.nivel === 'vencido'; });
    if (bar.length) por1(venc.length ? R : A, venc.length ? n(venc.length, 'barril vencido', 'barris vencidos') : n(bar.length, 'barril perto de vencer', 'barris perto de vencer'),
      bar[0].b.produto + (bar[0].c.dias < 0 ? ': venceu há ' + n(-bar[0].c.dias, 'dia', 'dias') : ': vence ' + (bar[0].c.dias ? 'em ' + n(bar[0].c.dias, 'dia', 'dias') : 'hoje')), 'barris');
    if (_urgPendente && _urgAplicavel()) { var f = _urgFaltamContar(); por1(R, 'Contagem da urgência', f ? 'falta contar ' + n(f, 'item', 'itens') : 'tudo contado, falta enviar', 'pedido'); }
    var atr = getEntregasAtrasadas();
    if (atr.length && !casa) por1(R, n(atr.length, 'entrega atrasada', 'entregas atrasadas'), nomes(atr.map(function (p) { return p.fornecedor; })), 'entrega');
    var dia = provisoesEntrega.filter(function (p) { return p.data_entrega && p.data_entrega <= hoje && (p.data_entrega_fim || p.data_entrega) >= hoje; });
    if (dia.length) por1(A, n(dia.length, 'item chega hoje', 'itens chegam hoje'), nomes(dia.map(function (p) { return p.fornecedor; })), 'entrega');
    if (!casa) {
      var nf = getAvisosNotaFiscal();
      if (nf.length) por1(V, n(nf.length, 'fornecedor com nota pendente', 'fornecedores com nota pendente'), nomes(nf.map(function (x) { return x.fornecedor; })), m.visivel('entradas') ? 'entradas' : 'entrega');
      var emp = getEmprestimosAbertos(), dev = emp.recebidos.filter(function (t) { return !t.quitado; }), rec = emp.enviados.filter(function (t) { return !t.quitado; });
      if (dev.length + rec.length) por1(A, n(dev.length + rec.length, 'empréstimo pendente', 'empréstimos pendentes'), [dev.length ? dev.length + ' a devolver' : '', rec.length ? rec.length + ' a receber de volta' : ''].filter(Boolean).join(' · '), 'transf');
      var al = getAlertasEstoque(), ru = getAlertasRuptura();
      if (al.length) por1(A, n(al.length, 'item abaixo do mínimo', 'itens abaixo do mínimo'), nomes(al.map(function (x) { return x.nome; })), 'estoque');
      if (ru.length) por1(A, n(ru.length, 'item acaba em até 3 dias', 'itens acabam em até 3 dias'), nomes(ru.map(function (x) { return x.nome; })), 'estoque');
    }
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }
  function lado(m, vez) {
    var el = id('ljc-lado');
    if (!el) {
      el = document.createElement('aside'); el.id = 'ljc-lado'; el.setAttribute('aria-label', 'Precisa de você');
      el.innerHTML = '<h3>Precisa de você</h3><div id="ljc-lista"></div><div id="ljc-avisos"></div>';
      document.body.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aviso]'); if (b) ir(b.getAttribute('data-aviso')); });
    }
    var l = avisos(m, vez);
    por(id('ljc-lista'), l.map(function (a) {
      return '<button type="button" data-aviso="' + a[4] + '"><i style="background:' + a[1] + '"></i><b>' + esc(a[2]) + '</b><small>' + esc(a[3]) + '</small><span>›</span></button>';
    }).join('') || '<p>O que precisar de você aparece aqui.</p>');
  }
  // Início: os cartões de aviso do próprio app vão para a direita; um comentário guarda o lugar de cada um.
  // O desenho seguinte do app faz cartões novos: os de antes saem.
  var ORDEM = ['⏰ Entregas Atrasadas', '🧾 Nota Fiscal Pendente', '⏳', '🚨 Estoque Crítico', '📉 Ruptura'];
  function cartoes(vez) {
    var cx = id('ljc-avisos'), sec = document.querySelector('#content > .section');
    if (vez === 'home' && sec && sec.__ljc) return;
    cx.textContent = '';
    if (vez !== 'home' || !sec) return;
    sec.__ljc = true;
    var fl = sec.querySelector('.flow-btn'); while (fl && fl.parentNode !== sec) fl = fl.parentNode;
    if (fl) fl.classList.add('ljc-fluxo');
    [].slice.call(sec.children).map(function (e) {
      return [e.id === 'alertaEmprestimos' ? 2 : e.id || e.className ? -1 : ORDEM.map(function (o, i) { return i !== 2 && e.textContent.trim().indexOf(o) === 0; }).indexOf(true), e];
    }).filter(function (x) { return x[0] >= 0; }).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (x) {
      x[1].__lugar = document.createComment('ljc'); sec.insertBefore(x[1].__lugar, x[1]); cx.appendChild(x[1]);
    });
  }
  function devolver() {
    var cx = id('ljc-avisos'); if (!cx) return;
    [].slice.call(cx.children).forEach(function (e) {
      var l = e.__lugar, sec = l && l.parentNode; if (sec) { sec.replaceChild(e, l); sec.__ljc = false; } else e.remove();
    });
  }

  // ── Busca ───────────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function achados() {
    var m = menu(), q = limpa((id('ljc-q') || {}).value || '').trim(), out = [];
    PARTES.forEach(function (p) { abasDe(m, p).forEach(function (a) { var i = info(m, a); out.push({ e: a === 'home' ? '☀️' : i[1], n: i[2], t: i[3] || p[2], f: function () { ir(a); } }); }); });
    out.push({ e: '📖', n: 'Guia', t: 'passo a passo do app', f: function () { ir('guia'); } });
    out.push({ e: '🏠', n: 'Home da loja', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } });
    return out.filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; });
  }
  function listar() {
    var a = achados(), r = id('ljc-res'); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + x.e + ' <span>' + esc(x.n) + '</span><small>' + esc(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = id('ljc-busca');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'ljc-busca'; ov.className = 'ljc-busca'; document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov) return fecharBusca(); var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i')); });
      ov.addEventListener('input', function () { sel = 0; listar(); });
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="ljc-q" type="text" autocomplete="off" placeholder="O que você procura?" aria-label="Buscar uma aba"><div id="ljc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar(); id('ljc-q').focus();
  }
  function buscaAberta() { var ov = id('ljc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = id('ljc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }
  // A busca do app está presa no topo: ao filtrar com a página rolada, a lista encolhe e o primeiro achado
  // ficaria atrás do topo. Leva a página até ele.
  function achado(e) {
    if (!e.target || e.target.id !== 'searchInp' || !document.body.classList.contains('ljc-on')) return;
    var l = [].filter.call(document.querySelectorAll('#content [data-search]'), function (x) { return x.offsetHeight; })[0]; if (!l) return;
    var pe = Math.max.apply(null, [].map.call(document.querySelectorAll('#header,#content .search-bar,#content [style*="position:sticky"]'), function (x) { return x.getBoundingClientRect().bottom; }));
    var y = l.getBoundingClientRect().top - pe - 10; if (window.scrollY > 0 && y < 0) window.scrollBy(0, y);
  }
  // Trava, senha, relatório ou login por cima: o teclado não passa por baixo deles.
  function livre() {
    return [[.5, .5], [.3, .4], [.6, .8]].every(function (p) { var e = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !e || e === document.body || e === document.documentElement || !!e.closest('#content,#ljc-col,#ljc-lado,#header'); });
  }
  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'ljc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('ljc-on') || document.body.classList.contains('ljc-cheia')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) { if (livre()) { e.preventDefault(); abrirBusca(); } }
  }

  // ── A cada desenho do app ───────────────────────────────────────────────────────────────
  function voltar(mostrar) {
    var nav = id('nav'), b = nav && nav.querySelector('.ljc-voltar'); if (!nav) return;
    if (!mostrar) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'ljc-voltar'; b.textContent = '✨ Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); redesenhar(); });
    nav.appendChild(b);
  }
  function redesenhar() { fecharBusca(); seguro(); try { window.scrollTo(0, 0); } catch (e) {} }
  function aplicar() {
    var m = menu(); if (!m || !document.body || imprimindo) return;
    var liga = ligado(), on = liga && m.logado(), vez = aba();
    tema(liga);
    classe('ljc-on', on);
    voltar(larga() && !liga && m.logado());
    if (!on) { classe('ljc-lado', false); fecharBusca(); devolver(); return; }
    if (document.body.getAttribute('data-ljc') !== vez) document.body.setAttribute('data-ljc', vez);
    var comLado = SEM_LADO.indexOf(vez) < 0;
    classe('ljc-lado', comLado);
    classe('ljc-cheia', id('header').style.display === 'none');   // _aplicarModoTelaCheiaNotaFiscal
    coluna(m, vez); topo(m, vez);
    if (comLado) { lado(m, vez); cartoes(vez); }
  }
  function seguro() {
    try { aplicar(); }
    catch (e) { window.gnLogError && window.gnLogError('lojas:central', e); try { classe('ljc-on', false); classe('ljc-lado', false); devolver(); } catch (e2) {} }
  }
  function depois() { if (relogio) return; relogio = setTimeout(function () { relogio = 0; seguro(); }, 60); }
  window._ljCentral = { ligado: ligado, aplicar: seguro };

  function embrulhar() {
    var orig = window.render;
    if (typeof orig !== 'function' || orig.__ljc) return;
    var novo = function () { var r = orig.apply(this, arguments); seguro(); return r; };
    novo.__ljc = true; novo.__ljm = orig.__ljm;
    window.render = novo;
  }
  function iniciar() {
    embrulhar();
    document.addEventListener('keydown', tecla);
    document.addEventListener('input', achado);
    var nav = id('nav');
    if (nav && window.MutationObserver) new MutationObserver(depois).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
    try { window.matchMedia(MEDIA).addEventListener('change', seguro); } catch (e) {}
    // Imprimir sai como antes, no tema claro.
    var escuro = false;
    window.addEventListener('beforeprint', function () { if (!document.body.classList.contains('ljc-on')) return; imprimindo = true; devolver(); escuro = window.gnTema.atual() === 'escuro'; if (escuro) window.gnTema.aplicar('claro'); });
    window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; if (escuro) window.gnTema.aplicar('escuro'); seguro(); });
    seguro();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.addEventListener('load', function () { embrulhar(); seguro(); });
})();
