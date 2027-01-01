/* ── Pedidos no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ─────────────────────────────
   Pedido do Tiago (31/12/2026): depois do Painel, da Home, do Check-list e do Lojas, o Pedidos no
   mesmo layout. Só layout: permissões, contas, gravação, confirmação, WhatsApp e PDF iguais.

   O que muda numa tela de 1100 px ou mais, com alguém logado:
     - o menu lateral de 20 linhas (#sidebar-nav) vira uma coluna: Home, Pedido, Entrega, Estoque,
       Catálogo, Controle, Buscar, Guia. As abas de cada parte ficam em botões no topo, e a parte abre
       na última aba usada nela;
     - "Precisa de você" fica preso à direita: aviso das lojas (o sino), entrega atrasada, falta do dia,
       fornecedor sem confirmar e fornecedor sem dia de entrega. O toque leva ao lugar;
     - nas abas de pedido, os cartões que ficavam antes da lista (envio das lojas, sem confirmar, datas,
       venda, contagem de carne…) vão para a direita, e a lista sobe. A busca fica presa no topo;
     - Buscar (/ ou Ctrl+K) acha qualquer aba; abre no escuro enquanto o aparelho não escolheu tema.

   Nada é copiado. Os botões chamam o setTab() de sempre, e quem vê cada aba é o botão dela na .nav
   (as permissões escondem lá). Os cartões da direita são os mesmos do app, mudados de lugar.

   TEMA: este app não tinha tema escuro. Ele existe só aqui, em variáveis (--bg, --card, --text…); no
   celular e no "Antigo" o atributo data-tema sai e a tela continua a clara de sempre.

   Onde NÃO vale: abaixo de 1100 px, tela de login e gn_pd_pc = 'antigo' (o botão "Antigo" grava isso; no
   menu antigo aparece "Layout 2027" para voltar). 'antigo' também é o padrão das suítes (tests/_env.js).
   Teste: tests/e2e/e2e_pedidos_central.js. */
(function () {
  'use strict';
  if (window._pdCentral) return;
  var CHAVE = 'gn_pd_pc';                 // 'antigo' desliga
  var MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  var PEDIDO = ['pedido', 'edu', 'oseas', 'matheus', 'hortifruti', 'urgente'];
  // [chave, ícone, nome, abas]. Aba nova: botão na .nav do app E uma linha em ABAS e em PARTES.
  var PARTES = [['pedidos', '📋', 'Pedido', PEDIDO], ['entregas', '🚚', 'Entrega', ['provisoes', 'entrega', 'faltas-dia']],
    ['estoque', '🍺', 'Estoque', ['barris', 'producao', 'terceiros', 'avarias']],
    ['cadastro', '📦', 'Catálogo', ['catalogo', 'fornecedores', 'fichas']], ['controle', '📊', 'Controle', ['carnes', 'trios', 'historico']]];
  var ABAS = { pedido: ['📋', 'Geral', 'pedido da semana'], edu: ['👤', 'Edu', 'pedido do Edu'], oseas: ['👤', 'Oseas', 'pedido do Oseas'], matheus: ['👤', 'Matheus', 'pedido do Matheus'],
    hortifruti: ['🥬', 'Hortifruti', 'pedido por dia'], urgente: ['🚨', 'Urgente', 'fora do pedido da semana'], provisoes: ['🧾', 'Provisões', 'o que está para chegar'],
    entrega: ['🚚', 'Entregas', 'o que chegou nas lojas'], 'faltas-dia': ['⚠️', 'Faltas', 'itens em falta nas lojas'], barris: ['🍺', 'Barris', 'validade e vazios'],
    producao: ['🏭', 'Produção', 'o que a produção manda'], terceiros: ['🤝', 'Terceiros', 'saídas e empréstimos'], avarias: ['🗑️', 'Avarias', 'perdas das lojas'],
    catalogo: ['📦', 'Catálogo', 'produtos e preços'], fornecedores: ['🏭', 'Fornecedores', 'dias de entrega e contato'], fichas: ['📚', 'Fichas', 'fichas técnicas'],
    carnes: ['🥩', 'Carnes', 'controle das 4 carnes'], trios: ['🎵', 'Trios', 'bandas e trios'], historico: ['📜', 'Histórico', 'quem fez o quê'], guia: ['📖', 'Guia', 'passo a passo do app'] };
  var TITULO = { pedido: 'Pedido da semana', edu: 'Pedido do Edu', oseas: 'Pedido do Oseas', matheus: 'Pedido do Matheus', urgente: 'Pedido urgente', 'faltas-dia': 'Faltas do dia', carnes: 'Controle de carnes', trios: 'Trios e bandas', guia: 'Guia do app' };
  var ultima = {}, imprimindo = false, sel = 0, relogio = 0;

  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function escp(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && larga(); }
  function logado() { var a = id('app'); return !!a && a.classList.contains('ativo'); }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  function aba() { try { return S.tab; } catch (e) { return 'pedido'; } }
  function visivel(k) { var b = document.querySelector('#app .nav .nav-btn[data-tab="' + k + '"]'); return !!b && b.style.display !== 'none'; }

  // Letras miúdas sobem no computador.
  var LETRAS = { 8: 12, 9: 12, 9.5: 12, 10: 12.5, 10.5: 13, 11: 13, 11.5: 13.5, 12: 14, 12.5: 14, 13: 14.5, 13.5: 15 };
  var letras = Object.keys(LETRAS).map(function (t) {
    return 'body.pdc-on :is(#content,#pdc-topo,#pdc-lado,#modal-box) :is([style*="font-size:' + t + 'px"],[style*="font-size: ' + t + 'px"]):not(svg *){font-size:' + LETRAS[t] + 'px!important}';
  }).join('\n');

  // Cor de letra escrita à mão no app segue o tema. Fica de fora quem tem fundo cheio próprio.
  var TINTAS = [['--text', '#1A1D23 #3d3d52'], ['--txt-amber', '#B45309 #92400E #F59E0B #FBBF24 #D97706'], ['--txt-red', '#DC2626 #B91C1C #991B1B #EF4444 #F87171 #BE123C'],
    ['--txt-green', '#059669 #16A34A #22C55E #4ADE80 #34D399 #6BCB77'], ['--txt-blue', '#2563EB #1D4ED8 #0EA5E9 #0E7490 #60A5FA #4EA8DE'], ['--txt-purple', '#7C3AED #8B5CF6'], ['--muted', '#94A3B8 #64748B']];
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(', '); }
  var FUNDO = ':not([style*="background:#"],[style*="background: rgb("],[style*="background:linear"],[style*="background:#"] *,[style*="background:linear"] *)';
  var tintas = TINTAS.map(function (t) {
    var a = [];
    t[1].split(' ').forEach(function (h) {
      [';color:' + h, '; color:' + h, '  color:' + h, '; color: rgb(' + rgb(h) + ')'].forEach(function (x) { a.push('[style*="' + x + '" i]'); });
      ['color:' + h, 'color: rgb(' + rgb(h) + ')'].forEach(function (x) { a.push('[style^="' + x + '" i]'); });
    });
    ({ '--txt-green': ['--ok'], '--txt-red': ['--err'], '--txt-amber': ['--warn'] }[t[0]] || []).forEach(function (v) { a.push('[style*=";color:var(' + v + ')"]', '[style*="  color:var(' + v + ')"]', '[style^="color:var(' + v + ')"]'); });
    return 'body.pdc-on :is(#content,#pdc-topo,#pdc-lado,#modal-box) :is(' + a.join(',') + ')' + FUNDO + '{color:var(' + t[0] + ')!important}';
  }).join('\n');

  var css = `
  #pdc-col,#pdc-abas,#pdc-tit,#pdc-lado,#pdc-topo,#pdc-horti,.pdc-voltar,.pdc-busca,#pdc-tema{display:none}
  @media ${TELA}{
    .pdc-voltar{display:flex;align-items:center;gap:9px;margin:10px 14px 0;padding:8px 12px;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--text);font-weight:700;font-size:13px;font-family:inherit;cursor:pointer}
    /* cores: só variáveis. Um tom novo é mais um bloco como este */
    body.pdc-on{--fg:var(--text);--surface2:var(--card2);--mut2:#505C70;--b3:rgba(0,0,0,.24);--forte:#C24704;--tinta:#A63B02;--txt-amber:#8A3F06;--txt-red:#9B1515;--txt-green:#0D5A2C;--txt-blue:#1E40AF;--txt-purple:#5420AF;--muted:#4A5567;--campo:var(--card);--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--esq:light}
    :root[data-tema="escuro"] body.pdc-on{--bg:#14171C;--card:#1B1F26;--card2:#272D38;--border:rgba(255,255,255,.13);--text:#F2F4F7;--muted:#BAC2CF;--mut2:#9AA4B5;--b3:rgba(255,255,255,.24);--tinta:#FF8A4C;--txt-amber:#FBBF24;--txt-red:#FCA5A5;--txt-green:#6EE7A8;--txt-blue:#93B4FF;--txt-purple:#C9A6FF;--campo:#14171C;--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25);--esq:dark}

    body.pdc-on{--lado:320px;--larg:1240px;--cab:66px;padding:0 0 0 96px;background:var(--bg);color:var(--text);overflow-x:visible}
    body.pdc-on.pdc-lado{padding-right:var(--lado)}
    body.pdc-on[data-pdp=pedidos]{--larg:1500px}
    body.pdc-on #sidebar-nav{display:none}
    body.pdc-on button:focus-visible,body.pdc-on [tabindex]:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}
    body.pdc-on :is(#content,#pdc-topo,#pdc-lado,#modal-box) :is(input,select,textarea){color-scheme:var(--esq);font-family:inherit}
    body.pdc-on .num{font-family:inherit;font-variant-numeric:tabular-nums}

    /* coluna */
    body.pdc-on #pdc-col{display:flex;flex-direction:column;gap:5px;position:fixed;top:0;bottom:0;left:0;width:96px;z-index:110;background:var(--card);border-right:1px solid var(--border);padding:10px 6px;overflow-y:auto;scrollbar-width:none}
    #pdc-col button{position:relative;flex:none;min-height:62px;border:1px solid transparent;background:none;border-radius:16px;font-family:inherit;font-weight:700;font-size:13px;line-height:1.15;color:var(--muted);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px;cursor:pointer}
    #pdc-col button b{font-size:22px;line-height:1;font-weight:400}
    #pdc-col button:hover{background:var(--card2);color:var(--text)}
    #pdc-col button.on{background:color-mix(in srgb,var(--primary) 24%,var(--card));border-color:color-mix(in srgb,var(--primary) 55%,transparent);color:var(--text)}
    #pdc-col button:active{transform:translateY(2px)}
    #pdc-col hr{border:0;border-top:1px solid var(--border);margin:1px 8px;flex:none}
    #pdc-col .pe{margin-top:auto}
    #pdc-col .mini{min-height:34px;font-size:12.5px;border-color:var(--border);background:var(--card);box-shadow:var(--sobe)}
    .pdc-n{font-style:normal;min-width:19px;height:19px;border-radius:10px;background:#DC2626;color:#fff;font-size:12px;font-weight:800;line-height:19px;text-align:center;padding:0 5px}
    #pdc-col .pdc-n{position:absolute;top:4px;right:16px;box-shadow:0 0 0 2px var(--card)}

    /* topo: o cabeçalho de sempre, em linha, com o nome da aba */
    body.pdc-on .header{flex-flow:row wrap;align-items:center;gap:8px 10px;padding:10px max(22px,calc((100% - var(--larg)) / 2));background:var(--bg);border-bottom:1px solid var(--border)}
    body.pdc-on #pdc-tit{display:block;font-size:23px;font-weight:850;letter-spacing:-.5px;color:var(--text);line-height:1.2;white-space:nowrap}
    body.pdc-on .header-row{margin-left:auto;order:2}
    body.pdc-on .header-row > div:first-child{display:none}
    body.pdc-on .header-row > div{flex-direction:row!important;align-items:center!important;gap:12px!important}
    body.pdc-on .header-data{font-size:13.5px;color:var(--muted)}
    body.pdc-on .header-row button{min-width:40px;height:40px;border-radius:14px!important;border:1px solid var(--border)!important;background:var(--card)!important;color:var(--text)!important;font-size:15px!important;box-shadow:var(--sobe);padding:0 11px!important;font-family:inherit}
    body.pdc-on .header-row .btn-logout[title]{display:none}
    body.pdc-on .header-row .btn-logout:not([title]){font-size:14px!important;font-weight:700}
    body.pdc-on #pdc-tema{display:block}
    body.pdc-on #badge-alertas-compras{font-size:12px!important}
    body.pdc-on .header-loja-ativa{order:1;border-radius:999px;padding:7px 15px;font-size:14px;background:var(--forte);gap:12px}
    body.pdc-on .header-loja-ativa .n{font-size:13.5px;opacity:1}
    body.pdc-on #pdc-abas:not(:empty){display:flex;flex-wrap:wrap;gap:7px;order:9;flex:1 0 100%}
    #pdc-abas button{min-height:38px;border:1px solid var(--border);background:var(--card);color:var(--muted);border-radius:999px;padding:0 15px;font-family:inherit;font-weight:700;font-size:14px;box-shadow:var(--sobe);display:flex;align-items:center;gap:7px;cursor:pointer}
    #pdc-abas button:hover{border-color:var(--b3);color:var(--text)}
    #pdc-abas button:active{transform:translateY(2px)}
    #pdc-abas button.on{background:var(--forte);border-color:var(--forte);color:#fff}

    /* centro */
    body.pdc-on :is(#aviso-guia-bar,#offline-banner){margin:12px max(22px,calc((100% - var(--larg)) / 2)) 0!important;font-size:14px!important}
    body.pdc-on{--beira:max(22px,calc((100% - var(--larg)) / 2))}
    body.pdc-on #hc-faixas{padding:0 var(--beira)}
    body.pdc-on #hc-faixas .hc-faixa{margin:10px 0 0!important;--text:#1A1D23;--card:#fff}
    body.pdc-on #hc-faixas .hc-faixa > span{color:#5B2A0A;font-size:15px;font-weight:650}   /* na foto da tela da loja a letra fina sumia no creme */
    /* hortifruti: dois avisos ou mais viram uma linha só, que abre */
    body.pdc-on.pdc-hvar #pdc-horti{display:flex;align-items:center;gap:4px 12px;flex-wrap:wrap;width:calc(100% - 2 * var(--beira));margin:12px var(--beira) 0;min-height:48px;padding:8px 16px;border-radius:14px;border:1px solid #D97706;background:color-mix(in srgb,#F59E0B 16%,var(--card));color:var(--text);font-family:inherit;text-align:left;cursor:pointer}
    body.pdc-on #pdc-horti b{font-size:15.5px;font-weight:800}
    body.pdc-on #pdc-horti small{font-size:14px;color:var(--muted);flex:1}
    body.pdc-on #pdc-horti span{font-size:14px;font-weight:800;color:var(--tinta)}
    body.pdc-on.pdc-hvar:not(.pdc-hab) #hc-faixas{display:none}
    /* venda da semana anterior e datas: no alto da parte principal, antes da lista */
    body.pdc-on #pdc-topo:has(> *){display:grid;grid-template-columns:minmax(0,1.75fr) minmax(0,1fr);gap:12px;padding:12px var(--beira) 0;align-items:stretch}
    #pdc-topo > *{margin:0!important;border-radius:14px!important;padding:12px 16px!important}
    #pdc-topo > :only-child{grid-column:1/-1}
    #pdc-topo .pdc-venda{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 14px;align-content:start}
    #pdc-topo .pdc-venda > *{grid-column:1/-1;margin:0!important}
    #pdc-topo .pdc-venda > :first-child,#pdc-topo .pdc-datas > :first-child{font-size:15.5px!important;font-weight:800!important}
    #pdc-topo .pdc-venda > table{margin-top:6px!important}
    #pdc-topo .pdc-venda col:first-child{width:92px!important}
    #pdc-topo .pdc-venda :is(th,td){font-size:13px!important;padding:3px 0!important}
    #pdc-topo .pdc-venda td[data-v]{font-size:15px!important}
    #pdc-topo .pdc-venda > table + div{grid-column:2;grid-row:4;margin-top:8px!important;font-size:16px!important;color:var(--text)!important}
    #pdc-topo .pdc-venda > table + div + div{grid-column:1;grid-row:4;margin-top:10px!important;text-align:left!important}
    #pdc-topo .pdc-datas > :nth-child(2){display:none}
    #pdc-topo .pdc-datas > :nth-child(n+3){padding:6px 10px!important;margin:6px 0 0!important}
    #pdc-topo .pdc-datas > :nth-child(n+3) > :last-child{white-space:nowrap;padding-left:8px}
    body.pdc-on .content{overflow:visible;width:100%;max-width:calc(var(--larg) + 44px);margin:0 auto;padding:16px 22px 40px;box-sizing:border-box}
    body.pdc-on #toast{bottom:26px;background:var(--card2);color:var(--text);font-size:14.5px}
    body.pdc-on #toast.ok{color:var(--txt-green)}
    body.pdc-on #toast.err{color:var(--txt-red)}
    body.pdc-on .sec-titulo{font-size:17px!important}
    body.pdc-on :is(.sec-header,.sec-header > div){flex-wrap:wrap}
    body.pdc-on .btn-sm{white-space:nowrap}
    body.pdc-on .badge{font-size:12.5px;padding:3px 9px;letter-spacing:0;background:var(--card2)}
    body.pdc-on :is(.btn-sm,.trio-confirmar-btn,.btn-salvar-forn){font-size:13.5px!important;border-radius:12px;min-height:38px;padding:0 14px!important;letter-spacing:0}
    body.pdc-on .btn-outline{background:var(--card);border-color:var(--border)}
    body.pdc-on :is(.btn-orange,.btn-primary,.btn-salvar-forn){background:var(--forte)}
    body.pdc-on .btn-success{background:#15803D;border-color:#15803D;color:#fff}
    body.pdc-on .btn-success:hover{background:#166534;color:#fff}
    body.pdc-on .btn-danger{background:rgba(239,68,68,.14);color:var(--text)}
    body.pdc-on .btn-danger:hover{background:#B91C1C;color:#fff}
    body.pdc-on .store-tabs{flex-wrap:wrap;overflow:visible;gap:7px}
    body.pdc-on .store-tabs-arrow{display:none}
    body.pdc-on .store-tab{font-size:13.5px;padding:7px 14px}
    body.pdc-on .store-tab .contagem{font-size:12.5px;opacity:1}
    body.pdc-on :is(.store-tab,.toggle-modo-btn).ativo{background:var(--forte);border-color:var(--forte);color:#fff}
    body.pdc-on .toggle-modo{border-radius:999px;margin:0}
    body.pdc-on .toggle-modo-btn{font-size:13px;letter-spacing:0;min-height:36px;background:var(--card)}
    body.pdc-on :is(.filtro-input,.filtro-select){font-size:14.5px;border-radius:12px;min-height:44px;background:var(--card);border-color:var(--border)}
    body.pdc-on :is(.filtro-input,.form-input,.forn-contato,textarea,#content input)::placeholder{color:var(--mut2);opacity:1}
    body.pdc-on .filtros{position:sticky;top:var(--cab);z-index:28;background:var(--bg);padding:8px 0;margin:-4px 0 6px}
    body.pdc-on .semana-nav{background:var(--card);padding:6px 10px;border-radius:14px}
    body.pdc-on .semana-label{font-size:12.5px;letter-spacing:.2px}
    body.pdc-on .semana-periodo{font-family:inherit;font-size:17px;font-weight:850;margin:0}
    body.pdc-on .semana-atual-badge{font-size:12px;letter-spacing:0;margin:0}

    body.pdc-on .grupo-bloco{border-radius:16px;box-shadow:var(--sobe)}
    body.pdc-on .grupo-header{padding:11px 16px}
    body.pdc-on .grupo-nome{font-size:15px;letter-spacing:0}
    body.pdc-on .grupo-qtd{font-size:13.5px}
    body.pdc-on .forn-header{background:var(--card2);font-size:13px;letter-spacing:.2px;padding:7px 16px;color:var(--text)}
    body.pdc-on .prod-row{padding:8px 16px}
    body.pdc-on .prod-nome{font-size:15px;font-weight:650}
    body.pdc-on .prod-meta{gap:4px 14px}
    body.pdc-on :is(.prod-custo,.prod-est,.prod-prov,.prod-vig){font-size:13.5px}
    body.pdc-on .prod-und{font-size:12.5px;padding:2px 7px}
    body.pdc-on :is(.prod-est,.prod-prov,.prod-vig) .val,body.pdc-on :is(.todos-loja-est,.todos-loja-prov,.todos-loja-vig) .v{font-family:inherit;font-variant-numeric:tabular-nums;font-size:14px;color:var(--text)!important}
    body.pdc-on :is(.qty-btn,.qty-btn-sm){height:36px;width:32px;color:var(--text)}
    body.pdc-on :is(.qty-btn,.qty-btn-sm):hover{background:var(--forte);border-color:var(--forte)}
    body.pdc-on :is(.qty-input,.qty-input-sm){height:36px;width:60px;font-family:inherit;font-size:16px;background:var(--campo);color:var(--text)}
    body.pdc-on :is(.qty-input,.qty-input-sm)::placeholder{color:var(--mut2);opacity:1}
    body.pdc-on :is(.qty-input,.qty-input-sm):focus{background:var(--campo);box-shadow:inset 0 0 0 2px #3B82F6}
    body.pdc-on :is(.diverg-btn,.urg-btn,.semana-btn){width:32px!important;height:32px!important;font-size:14px!important;margin-left:6px;border-radius:9px}
    body.pdc-on :is(.diverg-btn){color:var(--txt-red);border-color:color-mix(in srgb,var(--txt-red) 50%,transparent)}
    body.pdc-on .urg-btn{color:var(--txt-amber);border-color:color-mix(in srgb,var(--txt-amber) 50%,transparent)}
    body.pdc-on .semana-btn{color:var(--txt-blue);border-color:color-mix(in srgb,var(--txt-blue) 50%,transparent)}
    body.pdc-on .diverg-btn.ativo{background:#B91C1C;border-color:#B91C1C;color:#fff}
    body.pdc-on .urg-btn.ativo{background:#B45309;border-color:#B45309;color:#fff}
    body.pdc-on .urg-btn.ativo.finalizada{background:#15803D;border-color:#15803D;color:#fff}
    body.pdc-on .semana-btn.ativo{background:#1D4ED8;border-color:#1D4ED8;color:#fff}

    body.pdc-on #badge-alertas-compras{background:#DC2626!important}
    body.pdc-on #content [style*="background:#e8850a1a"]{color:var(--txt-amber)!important}
    body.pdc-on #content [style*="background:#1f9d551a"]{color:var(--txt-green)!important}
    body.pdc-on #content{align-content:start}
    body.pdc-on #content *{scroll-margin-top:calc(var(--cab) + 70px)}
    body.pdc-on :is(#content,#pdc-topo,#pdc-lado) :is([style*="font-family:monospace"],[style*="font-family:Consolas"]){font-family:inherit!important;font-variant-numeric:tabular-nums}
    body.pdc-on .guia-intro{margin-top:12px}

    /* pedido: região e semana numa linha, lojas noutra, e a lista logo abaixo */
    body.pdc-on[data-pdp=pedidos] #content{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}
    body.pdc-on[data-pdp=pedidos] #content > *{flex:1 1 100%;min-width:0;margin-top:0!important;margin-bottom:0!important}
    body.pdc-on[data-pdp=pedidos] #content > :empty{display:none}
    body.pdc-on[data-pdp=pedidos] #content > div:has(+ .semana-nav){flex:0 0 auto}
    body.pdc-on[data-pdp=pedidos] #content > .semana-nav{flex:1 1 300px}
    body.pdc-on[data-pdp=pedidos] #content > .toggle-modo{flex:0 0 auto}
    body.pdc-on[data-pdp=pedidos] #content > .store-tabs-wrap{flex:1 1 500px}
    body.pdc-on[data-pdp=pedidos] #content > .store-tabs-wrap .store-tabs{padding:0}
    body.pdc-on[data-pdp=pedidos] #content > .filtros + div,body.pdc-on[data-pdp=pedidos] #content > .filtros + div + div{flex:1 1 300px}
    body.pdc-on .pedido-bar{border-radius:16px;box-shadow:var(--sobe);padding:12px 16px}
    body.pdc-on .pedido-label{font-size:13px;letter-spacing:0;color:var(--muted)}
    body.pdc-on #hdr-total{font-size:19px;font-weight:850;color:var(--text)}
    body.pdc-on .chip{font-size:12.5px;letter-spacing:0;padding:3px 10px;background:var(--card2)}
    body.pdc-on .chip-rascunho{background:rgba(245,158,11,.2)}
    body.pdc-on .chip-confirmado{background:rgba(16,185,129,.22)}
    body.pdc-on .chip-enviado{background:rgba(139,92,246,.22)}
    body.pdc-on #grupos-lista{display:grid;gap:10px}
    body.pdc-on #grupos-lista .grupo-bloco{margin:0;min-width:0}
    body.pdc-on .loja-total{border-radius:16px;background:var(--card)}
    body.pdc-on .loja-total-val{font-size:24px;font-weight:850}

    /* pedido, todas as lojas: uma linha por loja, tudo alinhado em colunas */
    body.pdc-on .todos-prod-card{padding:10px 16px 12px}
    body.pdc-on .todos-prod-nome{font-size:16px;font-weight:750}
    body.pdc-on .todos-prod-custo{font-size:14px}
    body.pdc-on .todos-lojas-grid{gap:0}
    body.pdc-on .todos-loja-row{gap:4px 8px;padding:4px 6px;border-bottom-color:var(--border);border-radius:6px}
    body.pdc-on .todos-loja-row:hover{background:var(--card2)}
    body.pdc-on .todos-loja-nome{font-size:14px;min-width:108px;color:var(--text)}
    body.pdc-on :is(.todos-loja-est,.todos-loja-prov,.todos-loja-vig){font-size:13px}
    body.pdc-on .todos-loja-est{min-width:132px}
    body.pdc-on .todos-loja-prov{min-width:80px}
    body.pdc-on .todos-loja-vig{min-width:104px}
    body.pdc-on .todos-loja-row > div{margin-left:auto}
    body.pdc-on .todos-loja-row > div:last-child{margin-right:88px}
    body.pdc-on .qty-btn-sm{width:28px;height:32px}
    body.pdc-on .qty-input-sm{width:50px;height:32px;font-size:15px}
    body.pdc-on .todos-loja-row :is(.diverg-btn,.urg-btn,.semana-btn){width:28px!important;height:28px!important;font-size:13px!important;margin-left:4px}
    body.pdc-on .todos-loja-total{font-size:14px;width:80px;margin-left:0;text-align:right}
    body.pdc-on .todos-loja-total .v{font-family:inherit;font-variant-numeric:tabular-nums}
    body.pdc-on .todos-prod-total{font-size:14px;padding:8px 6px 0}
    body.pdc-on .todos-prod-total .num{font-size:15px!important}

    /* listas lado a lado; o que está aberto usa a linha toda */
    body.pdc-on #cat-lista,body.pdc-on #content:has(> .forn-item),body.pdc-on #content:has(> .trio-dia-bloco),body.pdc-on[data-pdc=historico] #content,body.pdc-on[data-pdc=producao] #content,body.pdc-on[data-pdc=carnes] #content{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr));gap:10px;align-items:start}
    body.pdc-on #content:has(> .forn-item) > :not(.forn-item),body.pdc-on #content:has(> .trio-dia-bloco) > :not(.trio-dia-bloco),body.pdc-on[data-pdc=historico] #content > :not(.prov-item),body.pdc-on[data-pdc=producao] #content > :not(.prov-item){grid-column:1/-1;margin-top:0!important;margin-bottom:0!important}
    body.pdc-on[data-pdc=carnes] #content{grid-template-columns:repeat(2,minmax(0,1fr))}
    body.pdc-on[data-pdc=carnes] #content > :is(.sec-header,.store-tabs,.semana-nav,button,.empty){grid-column:1/-1;margin:0!important}
    body.pdc-on :is(#cat-lista,#content:has(> .forn-item),#content:has(> .trio-dia-bloco)) > :is(.cat-item,.forn-item,.trio-dia-bloco){margin:0}
    body.pdc-on:is([data-pdc=historico],[data-pdc=producao]) #content > .prov-item{margin:0;align-self:stretch}
    body.pdc-on:is([data-pdc=provisoes],[data-pdc=entrega],[data-pdc=barris],[data-pdc=faltas-dia]) :is(#content,#content > div:has(> .grupo-bloco)):has(> .grupo-bloco){display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr));gap:10px;align-items:start}
    body.pdc-on:is([data-pdc=provisoes],[data-pdc=entrega],[data-pdc=barris],[data-pdc=faltas-dia]) :is(#content,#content > div:has(> .grupo-bloco)):has(> .grupo-bloco) > :is(:not(.grupo-bloco),.grupo-bloco.aberto){grid-column:1/-1;margin-top:0!important;margin-bottom:0!important}
    body.pdc-on:is([data-pdc=provisoes],[data-pdc=entrega],[data-pdc=barris]) #content .grupo-bloco:not(.aberto){margin:0!important}
    body.pdc-on[data-pdc=faltas-dia] #content > .grupo-bloco.aberto{grid-column:auto;margin:0!important}

    body.pdc-on .cat-item{border-radius:14px}
    body.pdc-on .cat-item-nome{font-size:15px;font-weight:650}
    body.pdc-on .cat-item-meta{font-size:13px}
    body.pdc-on .cat-item-custo{font-size:15px}
    body.pdc-on .icon-btn{width:36px;height:36px;border-radius:11px}
    body.pdc-on .toggle-ativo.off{background:var(--mut2)}
    body.pdc-on .toggle-ativo.on{background:#15803D}
    body.pdc-on .inativo{opacity:.7}
    body.pdc-on .forn-item{border-radius:16px}
    body.pdc-on .forn-item-nome{font-size:16px;font-weight:750}
    body.pdc-on .dia-btn{width:auto;flex:1;height:34px;font-size:12.5px}
    body.pdc-on .dia-btn.on{background:#1D4ED8;border-color:#1D4ED8;color:#fff}
    body.pdc-on :is(.forn-contato,.form-input,.form-select){font-size:14.5px;background:var(--campo)}
    body.pdc-on .form-label{font-size:13px;letter-spacing:0}
    body.pdc-on .prov-item{border-radius:14px}
    body.pdc-on .prov-forn{font-size:14px;letter-spacing:0}
    body.pdc-on :is(.prov-data,.prov-det){font-size:13px}
    body.pdc-on .prov-det .val{font-family:inherit}
    body.pdc-on .prov-produto{font-size:15px}
    body.pdc-on .status-badge{font-size:12.5px;letter-spacing:0;background:var(--card2);color:var(--text)}
    body.pdc-on .s-ok{background:rgba(16,185,129,.22)}
    body.pdc-on .s-div{background:rgba(245,158,11,.22)}
    body.pdc-on .s-cancel{background:rgba(239,68,68,.2)}
    body.pdc-on .s-aguardando{background:rgba(59,130,246,.2)}
    body.pdc-on .s-devolvido{background:rgba(139,92,246,.22)}
    body.pdc-on .confirm-table{font-size:14px}
    body.pdc-on .confirm-table th{font-size:13px;letter-spacing:0}
    body.pdc-on .confirm-table td.num{font-family:inherit}
    body.pdc-on .trio-mes-nav{background:var(--card)}
    body.pdc-on .trio-mes-label{font-size:12.5px;letter-spacing:.2px}
    body.pdc-on .trio-mes-val{font-family:inherit;font-size:17px}
    body.pdc-on .trio-dia-bloco{border-radius:14px}
    body.pdc-on .trio-dia-label{font-size:14.5px;letter-spacing:0}
    body.pdc-on :is(.trio-dia-hora,.trio-loja-chip,.trio-cache-chip){font-size:12.5px;font-family:inherit}
    body.pdc-on .trio-artista{font-size:15px}
    body.pdc-on .trio-resumo-label{font-size:12.5px;letter-spacing:0}
    body.pdc-on .trio-resumo-val{font-size:21px;font-weight:850;font-family:inherit}
    body.pdc-on .trio-confirmar-btn.sim{color:var(--txt-green)}
    body.pdc-on .trio-confirmar-btn.err{color:var(--txt-red)}
    body.pdc-on .guia-intro,body.pdc-on .guia-purpose{font-size:15px}
    body.pdc-on .guia-steps li,body.pdc-on .guia-plain li,body.pdc-on .guia-callout{font-size:14.5px}
    body.pdc-on .guia-steps li::before{background:var(--forte);font-size:12px;width:20px;height:20px}
    body.pdc-on .guia-ui{color:var(--tinta)}
    body.pdc-on :is(.guia-badge,.guia-sub,.guia-field b,.guia-field span,.guia-acc summary .guia-num){font-size:13px}
    body.pdc-on .empty-texto{font-size:15px}

    /* cor escrita no próprio botão ou letra */
    body.pdc-on :is(#content,#pdc-topo,#pdc-lado,#modal-box) :is([style*=";color:var(--primary)"],[style^="color:var(--primary)"],[style*=";color:var(--primary-d)"]){color:var(--tinta)!important}
    body.pdc-on :is(#content,#pdc-topo,#pdc-lado,#modal-box) [style*="background:var(--primary)"]{background:var(--forte)!important}
    body.pdc-on :is(#content,#pdc-topo,#pdc-lado,#modal-box) button[style*="background:#ef4444" i]{background:#B91C1C!important}
    body.pdc-on :is(#content,#pdc-topo,#pdc-lado,#modal-box) button:is([style*="background:#059669" i],[style*="(135deg,#059669" i]){background:#15803D!important}

    /* janela do app */
    body.pdc-on .modal-box{border-radius:22px;max-width:560px}
    body.pdc-on .modal-titulo{font-size:19px;font-weight:800}

    body.pdc-on #modal-box [style*="background:#FEF3C7" i]{--text:#1A1D23;--muted:#4A5567;--campo:#fff;--border:rgba(0,0,0,.18);--mut2:#505C70;--esq:light}   /* aviso claro nos dois temas */
    body.pdc-on #modal-box :is(.btn-sm,button):disabled{opacity:.6}

    /* direita */
    body.pdc-on.pdc-lado #pdc-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;background:var(--card);border-left:1px solid var(--border);padding:18px 16px 24px;z-index:105;scrollbar-width:thin}
    #pdc-lado h3{font-size:19px;font-weight:850;color:var(--text);margin:0 0 6px;letter-spacing:-.3px}
    #pdc-lista button{display:grid;grid-template-columns:12px 1fr auto;gap:2px 10px;align-items:center;width:calc(100% + 16px);margin:0 -8px;text-align:left;border:0;background:none;color:var(--text);font-family:inherit;border-radius:12px;padding:10px 8px;cursor:pointer}
    #pdc-lista button:hover{background:var(--card2)}
    #pdc-lista i{width:11px;height:11px;border-radius:50%}
    #pdc-lista b{font-size:15px;line-height:1.3;font-weight:750}
    #pdc-lista small{grid-column:2/3;font-size:13.5px;color:var(--muted);line-height:1.35}
    #pdc-lista span{grid-row:1/3;grid-column:3;color:var(--mut2);font-size:18px}
    #pdc-lista p{font-size:14.5px;color:var(--muted);line-height:1.45;padding:4px 0}
    #pdc-avisos > *{margin:12px 0 0!important;border-radius:14px!important}
    #pdc-avisos [style*="max-height:"]{max-height:38vh!important}
    #pdc-avisos div:has(> input + input),#pdc-avisos div:has(> input + button){flex-wrap:wrap}

    /* busca */
    .pdc-busca.open{display:flex;position:fixed;inset:0;z-index:290;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .pdc-busca > div{width:min(560px,100%);max-height:78vh;background:var(--card);color:var(--text);border:1px solid var(--border);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4);box-sizing:border-box}
    .pdc-busca input{min-height:48px;border:2px solid var(--b3);border-radius:14px;font-family:inherit;font-size:17px;font-weight:700;padding:0 14px;background:var(--bg);color:var(--text);outline:none}
    #pdc-res{overflow-y:auto;display:grid;gap:2px}
    #pdc-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--text);font-family:inherit;font-weight:700;font-size:15px;text-align:left;cursor:pointer}
    #pdc-res button span{flex:1}
    #pdc-res button small{font-size:13px;font-weight:600;color:var(--muted)}
    #pdc-res button.on,#pdc-res button:hover{background:color-mix(in srgb,var(--primary) 28%,var(--card))}
    #pdc-res p{padding:12px;font-size:14px;color:var(--muted)}

    /* a faixa da venda do ano passado não cobre a coluna nem a direita */
    body.pdc-on #gn-vendahist-faixa{left:104px!important}
    body.pdc-on.pdc-lado #gn-vendahist-faixa{right:calc(var(--lado) + 8px)!important}
    ${letras}
    ${tintas}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){ body.pdc-on{--lado:280px} body.pdc-on .content{padding:14px 16px 32px} body.pdc-on .header{padding-left:16px;padding-right:16px} body.pdc-on .header-data{display:none} body.pdc-on{--beira:16px} body.pdc-on #pdc-topo:has(> *){grid-template-columns:minmax(0,2.3fr) minmax(0,1fr)} #pdc-topo > *{padding:12px!important} #pdc-topo .pdc-venda col:first-child{width:80px!important} #pdc-topo .pdc-venda td[data-v]{font-size:13.5px!important} }
  @media screen and (min-width:1700px){ body.pdc-on{--lado:390px} }
  `;
  (function () {
    if (id('gn-pedidos-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-pedidos-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  // ── Tema: o do aparelho; sem escolha, escuro. Fora da central o app só tem o claro. ──
  function tema(liga) {
    if (!window.gnTema) return;
    var quer = liga ? (ler('gn_tema') || 'escuro') : 'claro';
    if (window.gnTema.atual() !== quer) window.gnTema.aplicar(quer);
  }
  tema(ligado());

  // ── Coluna, abas da parte e título ──────────────────────────────────────────────────────
  function abasDe(p) { return p[3].filter(visivel); }
  function acha(k) { return PARTES.filter(function (p) { return p[0] === k; })[0]; }
  function parteDe(a) { for (var i = 0; i < PARTES.length; i++) if (PARTES[i][3].indexOf(a) >= 0) return PARTES[i][0]; return a; }
  function ir(a) { try { setTab(a); } catch (e) {} try { window.scrollTo(0, 0); } catch (e) {} seguro(); }
  function irParte(k) {
    var l = abasDe(acha(k)); if (!l.length) return;
    ir(parteDe(aba()) !== k && l.indexOf(ultima[k]) >= 0 ? ultima[k] : l[0]);
  }
  function faltas() { var b = id('nav-faltas-badge'); return b && b.style.display !== 'none' ? b.textContent.trim() : ''; }
  function numero(abas) { var f = abas.indexOf('faltas-dia') >= 0 ? faltas() : ''; return f ? '<i class="pdc-n">' + escp(f) + '</i>' : ''; }
  function coluna(vez) {
    var c = id('pdc-col');
    if (!c) {
      c = document.createElement('nav'); c.id = 'pdc-col'; c.setAttribute('aria-label', 'Partes do app Pedidos'); document.body.appendChild(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var o = b.getAttribute('data-pdc-ir');
        if (o === 'home') window.location.href = '/gn-home.html';
        else if (o === 'buscar') abrirBusca();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else if (o === 'guia') ir('guia');
        else irParte(o);
      });
    }
    var parte = parteDe(vez);
    function bt(o, ic, nome, cls, extra, num) { return '<button type="button" data-pdc-ir="' + o + '" class="' + (cls || '') + (parte === o ? ' on' : '') + '"' + (parte === o ? ' aria-current="page"' : '') + (extra || '') + '>' + (ic ? '<b>' + ic + '</b>' : '') + nome + (num || '') + '</button>'; }
    por(c, bt('home', '🏠', 'Home') + '<hr>' + PARTES.map(function (p) { var l = abasDe(p); return l.length ? bt(p[0], p[1], p[2], '', '', numero(l)) : ''; }).join('') +
      bt('buscar', '🔍', 'Buscar', 'pe', ' title="Buscar uma aba (tecla /)"') + bt('guia', '', '📖 Guia', 'mini') +
      bt('antigo', '', 'Antigo', 'mini', ' title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo"'));
  }
  function topo(vez) {
    var cab = document.querySelector('#app > .header'), el = id('pdc-abas'), t = id('pdc-tit');
    if (!el) {
      t = document.createElement('div'); t.id = 'pdc-tit'; cab.insertBefore(t, cab.firstChild);
      el = document.createElement('div'); el.id = 'pdc-abas'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Abas desta parte'); cab.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) ir(b.getAttribute('data-aba')); });
      var tm = document.createElement('button'); tm.type = 'button'; tm.id = 'pdc-tema'; tm.setAttribute('data-botao-tema', ''); tm.setAttribute('aria-label', 'Trocar entre claro e escuro');
      tm.addEventListener('click', function () { window.gnTema.trocar(); });
      var sino = id('btn-alertas-compras'); sino.parentNode.insertBefore(tm, sino);
      window.gnTema.aplicar(window.gnTema.atual());   // desenha o sol ou a lua no botão novo
    }
    var k = parteDe(vez), p = acha(k), l = p ? abasDe(p) : [];
    por(el, l.length < 2 ? '' : l.map(function (a) {
      return '<button type="button" data-aba="' + a + '" title="' + escp(ABAS[a][2]) + '" class="' + (a === vez ? 'on' : '') + '"' + (a === vez ? ' aria-current="page"' : '') + '>' + ABAS[a][0] + ' ' + escp(ABAS[a][1]) + numero([a]) + '</button>';
    }).join(''));
    var nome = TITULO[vez] || (ABAS[vez] || ['', 'Pedidos'])[1];
    if (t.textContent !== nome) t.textContent = nome;
    if (l.indexOf(vez) >= 0) ultima[k] = vez;
    document.body.style.setProperty('--cab', cab.offsetHeight + 'px');
  }

  // ── Direita ─────────────────────────────────────────────────────────────────────────────
  function n(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  function nomes(l) { var u = l.filter(function (x, i) { return x && l.indexOf(x) === i; }); return u.slice(0, 3).join(', ') + (u.length > 3 ? ' e mais ' + (u.length - 3) : ''); }
  function loja(slug) { var l = _todasLojas().filter(function (x) { return x.slug_pedido === slug; })[0]; return l ? l.nome_display : slug; }
  // Cada aviso: [ordem, cor, texto, detalhe, aba ou '_sino']. Só lê o que o app já carregou: nenhuma busca nova.
  function avisos(vez) {
    var R = '#DC2626', A = '#D97706', out = [];
    function por1(cor, tx, det, a) { if (a === '_sino' || visivel(a)) out.push([cor === R ? 0 : 1, cor, tx, det, a]); }
    var sino = _alertasComprasCache || [];
    if (sino.length) por1(R, n(sino.length, 'aviso das lojas', 'avisos das lojas'), nomes(sino.map(function (x) { return _lojaDisplayPorUserKey(x.loja); })), '_sino');
    var atr = S.provisoesAtrasadas || [];
    if (atr.length && vez !== 'provisoes') por1(R, n(atr.length, 'entrega atrasada', 'entregas atrasadas'), nomes(atr.map(function (p) { return loja(p.loja_slug); })), 'provisoes');
    var f = faltas();
    if (f && vez !== 'faltas-dia') por1(A, f + (f === '1' ? ' falta hoje' : ' faltas hoje'), 'avisadas pelas lojas no Check-list', 'faltas-dia');
    // O mesmo aviso do app (mesma regra e mesmo dia da semana); nas abas de pedido ele já está logo abaixo, inteiro.
    if (PEDIDO.indexOf(vez) < 0 && !S._pedidoAtualSemanal) {
      var d = document.createElement('div'); d.innerHTML = _avisoFornSemConfirmarHtml();
      var b = d.querySelector('.aviso-pend-forn > b'), q = b && (b.textContent.match(/\d+/) || [])[0];
      if (q) por1(A, n(+q, 'fornecedor sem confirmar', 'fornecedores sem confirmar'), 'as lojas ainda não veem a entrega', 'pedido');
    }
    var sd = _fornecedoresSemDiaEntrega();
    if (sd.length && vez !== 'fornecedores') por1(A, n(sd.length, 'fornecedor sem dia de entrega', 'fornecedores sem dia de entrega'), nomes(sd.map(function (x) { return x.nome; })), 'fornecedores');
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }
  function lado(vez) {
    var el = id('pdc-lado');
    if (!el) {
      el = document.createElement('aside'); el.id = 'pdc-lado'; el.setAttribute('aria-label', 'Precisa de você');
      el.innerHTML = '<h3>Precisa de você</h3><div id="pdc-lista"></div><div id="pdc-avisos"></div>';
      document.body.appendChild(el);   // depois do #app: num id repetido por um instante, o do #content vem primeiro
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aviso]'); if (!b) return; var a = b.getAttribute('data-aviso'); if (a === '_sino') _abrirPainelAlertasCompras(); else ir(a); });
    }
    por(id('pdc-lista'), avisos(vez).map(function (a) {
      return '<button type="button" data-aviso="' + a[4] + '"><i style="background:' + a[1] + '"></i><b>' + escp(a[2]) + '</b><small>' + escp(a[3]) + '</small><span>›</span></button>';
    }).join('') || '<p>O que precisar de você aparece aqui.</p>');
  }
  // Abas de pedido: os cartões que o app põe antes da lista vão para a direita, nesta ordem; um comentário guarda o
  // lugar de cada um. O desenho seguinte do app faz cartões novos: os de antes saem.
  var ORDEM = ['⚠ Semana passada', '📦 Total', '📦 Pedido da semana de', '📋 ', '📅 Datas Especiais', '📊 Venda da Semana Anterior', '🥩 Obrigar', '🔓 Liberar envio', '🔒', '🚫'], DATAS = 4, VENDA = 5;
  function qual(e) {
    if (e.matches('.aviso-pend-forn-ant')) return 0;
    if (e.matches('.aviso-pend-forn')) return 3;
    if (e.id || e.className) return -1;
    var t = e.textContent.trim();
    for (var i = 0; i < ORDEM.length; i++) if (i !== 3 && t.indexOf(ORDEM[i]) === 0) return i;
    return -1;
  }
  // Venda da semana anterior e Datas Especiais ficam no alto da parte principal (o dono, 31/12/2026: "fica mais fácil
  // para quem vai fazer o pedido verificar quanto que vendeu"). Na direita só cabia "16,5k"; aqui entra o valor inteiro.
  function alto() {
    var t = id('pdc-topo');
    if (!t) { t = document.createElement('div'); t.id = 'pdc-topo'; id('content').parentNode.insertBefore(t, id('content')); }
    return t;
  }
  function inteiro(e, sim) { [].forEach.call(e.querySelectorAll('td[data-v]'), function (c) { if (sim) { c.__k = c.textContent; c.textContent = c.getAttribute('data-v'); } else if (c.__k) c.textContent = c.__k; }); }
  // Dois avisos do hortifruti ou mais: uma linha com quantos são, que abre. Um só continua direto na tela.
  function horti() {
    var f = id('hc-faixas'), b = id('pdc-horti'), l = f ? f.querySelectorAll('.hc-faixa') : [];
    if (!b) {
      if (!f) return;
      b = document.createElement('button'); b.type = 'button'; b.id = 'pdc-horti'; b.setAttribute('aria-controls', 'hc-faixas'); f.parentNode.insertBefore(b, f);
      b.addEventListener('click', function () { classe('pdc-hab', !document.body.classList.contains('pdc-hab')); horti(); });
    }
    classe('pdc-hvar', l.length > 1); if (l.length < 2) return;
    var ab = document.body.classList.contains('pdc-hab'), dias = [].map.call(f.querySelectorAll('[data-dia]'), function (x) { var d = x.getAttribute('data-dia').split('-'); return d[2] + '/' + d[1]; });
    var sem = [].every.call(l, function (x) { return /sem confirmar/.test(x.textContent); });
    b.setAttribute('aria-expanded', String(ab));
    por(b, '<b>🥬 ' + l.length + (sem ? ' pedidos do hortifruti sem confirmar' : ' avisos do hortifruti') + '</b><small>' + escp(dias.slice(0, -1).join(', ') + ' e ' + dias[dias.length - 1]) + '</small><span>' + (ab ? 'Recolher ⌃' : 'Ver os ' + l.length + ' ⌄') + '</span>');
  }
  function cartoes(vez) {
    var cx = id('pdc-avisos'), c = id('content'), um = c.firstElementChild;
    if (um && um.__pdc) return;
    if (um && cx.__vez === vez && c.children.length === 1 && um.querySelector('.spin')) return;   // carregando: os de antes ficam até chegar o desenho
    cx.__vez = vez;
    cx.textContent = ''; alto().textContent = '';
    if (um) um.__pdc = true;
    if (!um || PEDIDO.indexOf(vez) < 0) return;
    [].slice.call(c.children).map(function (e) { return [qual(e), e]; }).filter(function (x) { return x[0] >= 0; }).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (x) {
      x[1].__lugar = document.createComment('pdc'); c.insertBefore(x[1].__lugar, x[1]);
      if (x[0] !== DATAS && x[0] !== VENDA) return cx.appendChild(x[1]);
      x[1].classList.add(x[0] === VENDA ? 'pdc-venda' : 'pdc-datas'); inteiro(x[1], true);
      if (x[0] === VENDA) alto().insertBefore(x[1], alto().firstChild); else alto().appendChild(x[1]);
    });
  }
  function devolver() {
    var cx = id('pdc-avisos'), c = id('content'); if (!cx) return;
    [].slice.call(alto().children).concat([].slice.call(cx.children)).forEach(function (e) {
      if (e.parentNode !== cx) { inteiro(e, false); e.removeAttribute('class'); }
      var l = e.__lugar; if (l && l.parentNode) l.parentNode.replaceChild(e, l); else e.remove(); });
    [].forEach.call(c.children, function (e) { e.__pdc = false; });
  }

  // ── Busca ───────────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function achados() {
    var q = limpa((id('pdc-q') || {}).value || '').trim(), out = [];
    PARTES.forEach(function (p) { abasDe(p).forEach(function (a) { out.push({ e: ABAS[a][0], n: TITULO[a] || ABAS[a][1], t: ABAS[a][2], f: function () { ir(a); } }); }); });
    out.push({ e: '📖', n: 'Guia do app', t: 'passo a passo', f: function () { ir('guia'); } });
    out.push({ e: '🏠', n: 'Home da loja', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } });
    return out.filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; });
  }
  function listar() {
    var a = achados(), r = id('pdc-res'); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + x.e + ' <span>' + escp(x.n) + '</span><small>' + escp(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = id('pdc-busca');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'pdc-busca'; ov.className = 'pdc-busca'; document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov) return fecharBusca(); var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i')); });
      ov.addEventListener('input', function () { sel = 0; listar(); });
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="pdc-q" type="text" autocomplete="off" placeholder="O que você procura?" aria-label="Buscar uma aba"><div id="pdc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar(); id('pdc-q').focus();
  }
  function buscaAberta() { var ov = id('pdc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = id('pdc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }
  // Janela, trava, senha ou login por cima: o teclado não passa por baixo deles.
  function livre() {
    return [[.5, .5], [.3, .4], [.6, .8]].every(function (p) { var e = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !e || e === document.body || e === document.documentElement || !!e.closest('#app,#pdc-col,#pdc-lado'); });
  }
  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'pdc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('pdc-on')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) { if (livre()) { e.preventDefault(); abrirBusca(); } }
  }

  // ── A cada desenho do app ───────────────────────────────────────────────────────────────
  function voltar(mostrar) {
    var nav = id('sidebar-nav'), b = nav && nav.querySelector('.pdc-voltar'); if (!nav) return;
    if (!mostrar) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'pdc-voltar'; b.textContent = '✨ Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); redesenhar(); });
    nav.appendChild(b);
  }
  function redesenhar() { fecharBusca(); seguro(); try { window.scrollTo(0, 0); } catch (e) {} }
  function aplicar() {
    if (!document.body || imprimindo) return;
    var liga = ligado(), dentro = logado(), on = liga && dentro, vez = aba();
    tema(on || (liga && !dentro));
    classe('pdc-on', on);
    voltar(larga() && !liga && dentro);
    if (!on) { classe('pdc-lado', false); fecharBusca(); devolver(); return; }
    var b = document.body;
    if (b.getAttribute('data-pdc') !== vez) { b.setAttribute('data-pdc', vez); b.setAttribute('data-pdp', parteDe(vez)); }
    classe('pdc-lado', true);
    coluna(vez); topo(vez); lado(vez); cartoes(vez); horti();
  }
  function seguro() {
    try { aplicar(); }
    catch (e) { window.gnLogError && window.gnLogError('pedidos:central', e); try { classe('pdc-on', false); classe('pdc-lado', false); tema(false); devolver(); } catch (e2) {} }
  }
  function depois() { if (relogio) return; relogio = setTimeout(function () { relogio = 0; seguro(); }, 60); }
  window._pdCentral = { ligado: ligado, aplicar: seguro };

  function iniciar() {
    document.addEventListener('keydown', tecla);
    if (window.MutationObserver) {
      // Todo desenho do app troca os filhos do #content: os cartões mudam de lugar antes de a tela pintar.
      new MutationObserver(function () { if (document.body.classList.contains('pdc-on')) seguro(); }).observe(id('content'), { childList: true });
      if (id('hc-faixas')) new MutationObserver(function () { if (document.body.classList.contains('pdc-on')) seguro(); }).observe(id('hc-faixas'), { childList: true });
      var olha = { attributes: true, subtree: true, childList: true, characterData: true, attributeFilter: ['class', 'style'] };
      new MutationObserver(depois).observe(document.querySelector('#app .nav'), olha);
      new MutationObserver(depois).observe(id('btn-alertas-compras'), olha);
      new MutationObserver(depois).observe(id('app'), { attributes: true, attributeFilter: ['class'] });
    }
    setInterval(function () { if (!document.hidden && document.body.classList.contains('pdc-on')) seguro(); }, 5000);   // entrega atrasada chega sozinha e não mexe na .nav
    try { window.matchMedia(MEDIA).addEventListener('change', seguro); } catch (e) {}
    // Imprimir sai como antes, no tema claro.
    window.addEventListener('beforeprint', function () { if (!document.body.classList.contains('pdc-on')) return; imprimindo = true; devolver(); tema(false); });
    window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; seguro(); });
    seguro();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
