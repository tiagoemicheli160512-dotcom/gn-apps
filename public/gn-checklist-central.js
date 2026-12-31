/* ── Check-list no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ──────────────────────────
   Pedido do Tiago (31/12/2026): depois do Painel e da Home da loja (gn-painel-central.js), "Montar
   o Check-list" no mesmo layout. Só layout: itens, travas, permissões, senhas, WhatsApp e PDF iguais.

   O que muda numa tela de 1100 px ou mais:
     - a lista de 19 abas à esquerda vira uma coluna com Home, Hoje, Rotina, Operação, Equipe e Buscar.
       As abas da parte aberta ficam em botões no topo, e a parte abre na última aba usada nela;
     - Abertura, Check-list e Fechamento ganham o ITEM DA VEZ, grande, com Feito (ou Enter), Problema,
       Não conforme e Pular. A lista inteira continua embaixo, uma linha por item, e marca como sempre;
     - "O que falta hoje" (#falta-hoje-card) fica preso à direita; na rotina, também quanto falta de
       cada setor (o toque leva até ele). Aba de tabela larga usa a tela toda, sem a direita;
     - Buscar (/ ou Ctrl+K) acha qualquer aba; abre no escuro enquanto o aparelho não escolheu tema.

   Nada é copiado. O item da vez clica nos MESMOS botões da linha dele (chk-, nc-, probbtn-), então a
   trava da validade, a hora de começo e a gravação são as de sempre. Quem diz qual parte está aberta, que
   aba a pessoa pode ver e o que trava é o menu do celular (gn-checklist-menu.js), que aqui fica ligado
   sem aparecer. O único elemento que muda de lugar é #falta-hoje-card, e volta ao imprimir ou desligar.

   Onde NÃO vale: abaixo de 1100 px e gn_cl_pc = 'antigo' (o botão "Antigo" grava isso; na barra antiga
   aparece "Layout 2027" para voltar). 'antigo' também é o padrão das suítes (tests/_env.js).
   Carregado no <head>: quem abre já vê o layout e o tema certos. Teste: tests/e2e/e2e_checklist_central.js. */
(function () {
  'use strict';
  if (window._chkCentral) return;
  var CHAVE = 'gn_cl_pc';                 // 'antigo' desliga
  var MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  var FASES = { abertura: 'Abertura', checklist: 'Check-list', fechamento: 'Fechamento' };
  var PARTES = [['hoje', '☀️', 'Hoje'], ['rotina', '✅', 'Rotina'], ['operacao', '🧰', 'Operação'], ['equipe', '👥', 'Equipe']];
  // Abas em que a direita fica: as de tabela larga (Escala, Férias, Gestão…) usam a tela toda.
  var COM_LADO = ['dados', 'abertura', 'checklist', 'fechamento', 'carnes', 'vendas', 'faltas', 'utensilios', 'manutencao', 'banda'];
  var ultima = {}, pulados = {}, temaMeu = false, imprimindo = false, diaAberto = false, sel = 0, ultimoEnter = 0;

  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && larga(); }
  function semTema() { return !ler('gn_tema') && !ler('gn_chk_tema'); }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }

  // Letras miúdas sobem no computador (a tabela do celular é a de gn-letras.js). Dentro de tabela, sobem menos.
  var LETRAS = { 9: 12, 9.5: 12, 10: 12.5, 10.5: 12.5, 11: 13, 11.5: 13.5, 12: 14, 12.5: 14, 13: 14.5, 13.5: 15, 14: 15.5 };
  var letras = Object.keys(LETRAS).map(function (t) {
    return 'body.cpc-on :is(.tab-content,#cpc-lado) :is([style*="font-size:' + t + 'px"],[style*="font-size: ' + t + 'px"]):not(table *,svg *){font-size:' + LETRAS[t] + 'px!important}';
  }).concat([[9, 10.5], [9.5, 11], [10, 11.5], [10.5, 12], [11, 12.5], [11.5, 12.5], [12, 13]].map(function (t) {
    return 'body.cpc-on .tab-content table :is([style*="font-size:' + t[0] + 'px"],[style*="font-size: ' + t[0] + 'px"]){font-size:' + t[1] + 'px!important}';
  })).join('\n');

  // No escuro, as cores fixas que só se liam no claro (fundo pastel com letra clara, letra escura no carvão).
  // Nas abas, na trava que se resolve ali mesmo e no banco de horas. Relatório e PDF têm a própria cor.
  var FUNDOS = [['#ef4444', '#FEE2E2 #F6EAEA #F5EBEB'], ['#f59e0b', '#F7F2E9 #F7F1E9 #F7F0E9 #F7EFE9 #FBF0EA #F6F6E9 #FEF3C7'], ['#22c55e', '#EBF5EB #E9F7EF #ECFDF5 #ECF3EC'], ['#3b82f6', '#EAF3FB #DBEAFE'], ['#94a3b8', '#3A3A3A #EBEBF5 #EBEEF2 #F3F4F6 #F9FAFB #EEF0F3']];
  var TINTAS = [['--txt-amber', '#B45309 #92400E #8A6D1F #78350F'], ['--txt-red', '#DC2626 #B91C1C #991B1B #7F1D1D #D05050 #E04040'], ['--txt-green', '#047857 #15803D #14532D #166534 #065F46 #0F766E'],
    ['--txt-blue', '#0E7490 #4338CA #2563EB #7C3AED #6366F1 #8B5CF6 #3F6FA8'], ['--t2', '#2D3748 #3A3A3A #475569 #4A4A4A #374151 #3F4652 #555 #666 #777 #888']];
  function rgb(h) { if (h.length < 7) h = h.replace(/[^#]/g, '$&$&'); return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(', '); }
  // O navegador reescreve em rgb() o estilo mexido por script: vale para as duas formas.
  function estilo(prop, h) { return ['', ' '].map(function (e) { return '[style*="' + prop + e + h + '" i]'; }).concat('[style*="' + prop + ' rgb(' + rgb(h) + ')"]'); }
  var ESCURO = ':root[data-tema="escuro"] body.cpc-on :is(.tab-content,#pendencias-essenciais-lock,#bh-modal) ';
  var escuro = FUNDOS.map(function (f) {
    return ESCURO + ':is(' + f[1].split(' ').map(function (h) { return estilo('background:', h).concat(estilo('background-color:', h)).join(','); }).join(',') + '){background:color-mix(in srgb,' + f[0] + ' 15%,var(--s3))!important;color:var(--t1)!important}';
  }).concat(TINTAS.map(function (t) {
    return ESCURO + ':is(' + t[1].split(' ').map(function (h) { return [';', '"', ' '].map(function (a) { return a === '"' ? '[style^="color:' + h + '" i]' : '[style*="' + a + 'color:' + h + '" i]'; }).concat('[style*="; color: rgb(' + rgb(h) + ')"]', '[style^="color: rgb(' + rgb(h) + ')"]').join(','); }).join(',') + '){color:var(' + t[0] + ')!important}';
  })).concat(ESCURO + 'span[style*="monospace"][style*="color:#1A1D23"]{color:var(--t1)!important}', ESCURO + ':is([style*=";color:rgba(0,0,0"],[style^="color:rgba(0,0,0"]){color:var(--t2)!important}').join('\n');

  var css = `
  #cpc-col,#cpc-abas,#cpc-tit,#cpc-lado,.cpc-vez,.cpc-voltar,.cpc-busca{display:none}
  @media ${TELA}{
    .cpc-voltar{display:block}
    body.cpc-on{--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--lado:310px;--larg:1240px;--forte:#C24704;padding-left:96px}
    :root[data-tema="escuro"] body.cpc-on{--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25)}
    body.cpc-on:not(.cpc-lado){--larg:1500px}
    body.cpc-on.cpc-lado{padding-right:var(--lado)}
    body.cpc-on button:focus-visible,body.cpc-on [tabindex]:focus-visible,body.cpc-on input[type=checkbox]:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}

    /* coluna */
    body.cpc-on #sidebar-nav{width:96px;overflow:visible;border-right-color:var(--b2)}
    body.cpc-on #sidebar-nav > :not(#cpc-col){display:none!important}
    body.cpc-on #cpc-col{display:flex;flex-direction:column;gap:6px;height:100%;padding:12px 6px 10px;overflow-y:auto;scrollbar-width:none}
    #cpc-col button{position:relative;flex:none;min-height:66px;border:1px solid transparent;background:none;border-radius:16px;font-weight:700;font-size:13px;line-height:1.15;font-family:inherit;color:var(--t2);cursor:pointer;
      display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px}
    #cpc-col button b{font-size:22px;line-height:1;font-weight:400}
    #cpc-col button:hover{background:var(--s4);color:var(--t1)}
    #cpc-col button.on{background:color-mix(in srgb,var(--gn) 24%,var(--s2));border-color:color-mix(in srgb,var(--gn) 55%,transparent);color:var(--t1)}
    #cpc-col button:active{transform:translateY(2px)}
    #cpc-col i{position:absolute;top:5px;right:12px;background:#dc2626;color:#fff;font-weight:800;font-size:11.5px;line-height:1.55;font-family:inherit;font-style:normal;border-radius:999px;padding:0 6px}
    #cpc-col hr{border:0;border-top:1px solid var(--b2);margin:2px 8px;flex:none}
    #cpc-col .pe{margin-top:auto}
    #cpc-col .mini{min-height:36px;font-size:12.5px;border-color:var(--b2);background:var(--s2);box-shadow:var(--sobe)}

    /* topo: o cabeçalho de sempre, em linha, com o nome da aba */
    body.cpc-on .chk-hdr-linha{max-width:calc(var(--larg) + 44px)!important;padding:10px 22px!important}
    body.cpc-on .chk-hdr-esq{gap:0!important}
    body.cpc-on .chk-hdr-esq > :not(.chk-hdr-id){display:none!important}
    body.cpc-on #chk-header{border-bottom-color:var(--b2)!important}
    body.cpc-on .chk-hdr-id{display:flex;align-items:baseline;gap:4px 14px;flex-wrap:wrap}
    body.cpc-on #cpc-tit{display:block;font-size:23px;font-weight:850;letter-spacing:-.5px;color:var(--t1);line-height:1.2}
    body.cpc-on .chk-hdr-id > div:not(#cpc-tit){font-size:13px!important}
    body.cpc-on .chk-hdr-id #header-loja-nome{font-size:14px!important;font-weight:700!important;letter-spacing:0!important}
    body.cpc-on .chk-hdr-ver{color:var(--t3)!important;font-weight:500!important}
    body.cpc-on #last-save-indicator{font-size:13px!important}
    :root[data-tema="escuro"] body.cpc-on #last-save-indicator{color:var(--txt-green)!important}
    body.cpc-on .chk-hdr-botoes{gap:8px!important;flex:none}
    body.cpc-on .chk-hdr-botoes button{min-height:40px;font-size:14px!important;border-radius:999px;padding:0 16px!important;box-shadow:var(--sobe)}
    body.cpc-on .chk-hdr-botoes .btn-primary{background:var(--forte);color:#fff}
    body.cpc-on #tabs-recentes,body.cpc-on #tabsCollapsedBar{display:none!important}
    body.cpc-on #cpc-abas:not(:empty){display:flex;flex-wrap:wrap;gap:7px;padding:0 22px 11px;max-width:calc(var(--larg) + 44px);margin:0 auto}
    #cpc-abas.muitas{gap:5px!important}
    #cpc-abas.muitas button{padding:0 11px;font-size:13.5px}
    #cpc-abas button{min-height:38px;border:1px solid var(--b2);background:var(--s2);color:var(--t2);border-radius:999px;padding:0 15px;font-weight:700;font-size:14px;font-family:inherit;cursor:pointer;box-shadow:var(--sobe)}
    #cpc-abas button:hover{border-color:var(--b3);color:var(--t1)}
    #cpc-abas button:active{transform:translateY(2px)}
    #cpc-abas button.on{background:var(--forte);border-color:var(--forte);color:#fff}
    #cpc-abas small{font-size:13px;font-weight:800;margin-left:5px;font-variant-numeric:tabular-nums}
    #cpc-abas .alerta:not(.on) small{color:var(--txt-red)}
    #cpc-abas .ok:not(.on) small{color:var(--txt-green)}

    /* centro */
    body.cpc-on .page-content{max-width:calc(var(--larg) + 44px)!important;padding:16px 22px 0!important}
    body.cpc-on .page-content ~ .tab-content,body.cpc-on #app ~ .tab-content{max-width:calc(var(--larg) + 44px)!important;padding:16px 22px 40px!important}
    body.cpc-on:not(.cpc-lado) .tab-content > [style*="max-width:640px"],body.cpc-on:not(.cpc-lado) .tab-content > * > [style*="max-width:640px"]{max-width:none!important}
    body.cpc-on .card{border-color:var(--b2)}
    body.cpc-on .btn-primary,body.cpc-on .btn-secondary,body.cpc-on .btn-danger{font-size:13.5px!important}
    body.cpc-on .field-label,body.cpc-on label.field-label{font-size:12.5px;letter-spacing:.2px;color:var(--t2)}
    body.cpc-on .tab-content :is(input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea):not(table *){font-size:14.5px}
    body.cpc-on.clm-fora .page-content{padding:0!important}
    body.cpc-on .tab-content input[type=file]::file-selector-button{background:var(--s5);color:var(--t1);border:1px solid var(--b2);border-radius:999px;padding:6px 14px;margin-right:12px;font-weight:700;font-family:inherit;cursor:pointer}

    /* rotina: o item da vez */
    body.cpc-on .cpc-vez{display:block;background:var(--s2);border:1px solid var(--b2);border-radius:22px;box-shadow:var(--sobe);padding:20px 22px 22px;text-align:center;margin:0 0 16px}
    .cpc-vez .de{font-size:14px;color:var(--t2);font-weight:600}
    .cpc-vez h2{font-size:clamp(23px,2.1vw,32px);line-height:1.2;font-weight:850;letter-spacing:-.6px;color:var(--t1);margin:6px auto 16px;max-width:26em;text-wrap:balance}
    .cpc-vez .bts{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
    .cpc-vez button{min-height:52px;border:1px solid var(--b2);background:var(--s4);color:var(--t1);border-radius:999px;padding:0 20px;font-weight:750;font-size:15px;font-family:inherit;cursor:pointer;box-shadow:var(--sobe)}
    .cpc-vez button:hover{border-color:var(--b3)}
    .cpc-vez button:active{transform:translateY(2px)}
    .cpc-vez .feito{background:var(--forte);border-color:var(--forte);color:#fff;font-size:18px;padding:0 28px}
    .cpc-vez .feito:hover{background:#A83C02}
    .cpc-vez kbd{font-weight:700;font-size:13px;font-family:inherit;border:1px solid rgba(255,255,255,.45);border-radius:7px;padding:2px 8px;margin-left:8px}
    .cpc-vez .nota{font-size:13.5px;color:var(--t2);margin:12px 0 0}
    .cpc-vez.pronta h2{margin-bottom:4px}
    /* o relatório da fase vai para o canto do cartão; o título e a conta já estão no topo */
    body.cpc-on :is(#tab-abertura,#tab-checklist,#tab-fechamento){position:relative}
    body.cpc-on :is(#tab-abertura,#tab-checklist,#tab-fechamento) > div:first-child{position:absolute;top:12px;right:12px;margin:0!important;z-index:1}
    body.cpc-on :is(#tab-abertura,#tab-checklist,#tab-fechamento) > div:first-child > div{display:none}
    body.cpc-on :is(#tab-abertura,#tab-checklist,#tab-fechamento) > div:first-child button{border-radius:999px;min-height:36px}
    /* a lista: uma linha por item, os botões na mesma linha */
    body.cpc-on .setor-header{padding:12px 16px;font-size:15px}
    body.cpc-on .setor-header span:nth-child(2){font-size:15px!important}
    body.cpc-on .setor-badge{font-size:13px;padding:2px 10px}
    body.cpc-on .check-row{border-radius:14px!important;padding:0 14px!important;border:1px solid var(--b1)!important;background:var(--s2);scroll-margin:170px 0 40px}
    body.cpc-on .check-row:hover{background:var(--s4)}
    body.cpc-on .check-row.naoconf{border-left:4px solid #ef4444!important}
    body.cpc-on .check-row.cpc-da-vez{border-color:var(--gn)!important}
    body.cpc-on .check-row > div{align-items:flex-start!important;flex:1;min-width:0}
    body.cpc-on .check-row input[type=checkbox]{width:22px!important;height:22px!important;margin:14px 0 0!important;accent-color:var(--forte);flex:none;color-scheme:var(--esquema-cor)}
    body.cpc-on .check-row > div > div{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px}
    body.cpc-on .check-label{flex:1 1 240px;font-size:15px;line-height:1.35;padding:14px 4px;margin:0;letter-spacing:0;color:var(--t1);font-weight:600}
    body.cpc-on .check-row.done{opacity:1;background:none}
    body.cpc-on .check-row.done .check-label{color:var(--t3);font-weight:500}
    body.cpc-on .check-row.done :is(.btn-problema,.btn-naoconf):not(.tem-prob):not(.btn-marcado){color:var(--t3);border-color:var(--b1)}
    body.cpc-on .check-row .btn-problema,body.cpc-on .check-row .btn-naoconf{margin:7px 0;min-height:36px;border-radius:999px;padding:0 13px;font-size:13px}
    body.cpc-on .check-row .btn-problema:not(.tem-prob):not(.btn-marcado),body.cpc-on .check-row .btn-naoconf:not(.ativo){background:none;border-color:var(--b2);color:var(--t2)}
    body.cpc-on .check-row :is(.btn-problema,.btn-naoconf):hover{border-color:var(--b3);color:var(--t1)}
    body.cpc-on .check-row :is(.problem-panel,.val-painel){flex:1 1 100%;margin:0 0 12px!important}
    body.cpc-on .setor-items > div{gap:6px!important}

    /* hoje */
    body.cpc-on.clm-hoje #dados-grupo-equipe,body.cpc-on.clm-hoje #dados-grupo-loja,
    body.cpc-on.clm-so-equipe #tab-dados > *:not(#dados-grupo-equipe),body.cpc-on.clm-so-loja #tab-dados > *:not(#dados-grupo-loja){display:none!important}
    body.cpc-on.clm-so-equipe #dados-grupo-equipe > summary,body.cpc-on.clm-so-loja #dados-grupo-loja > summary{pointer-events:none}
    body.cpc-on:is(.clm-so-equipe,.clm-so-loja) .dados-grupo-seta{display:none}
    body.cpc-on .dados-data-linha{max-width:520px;gap:8px}
    body.cpc-on :is(.dados-data-btn,.dados-data-hoje){height:44px;min-width:44px;border-radius:14px;box-shadow:var(--sobe);font-size:15px}
    body.cpc-on .dados-data-linha input{height:44px;border-radius:14px;font-size:15px!important}
    body.cpc-on .dados-semana{background:none;padding:4px 2px;max-width:520px}
    body.cpc-on .dados-semana summary,body.cpc-on .dados-semana summary b,body.cpc-on .dados-semana-mudar{font-size:13.5px}
    body.cpc-on .dados-prog{background:none;border:0;padding:0}
    body.cpc-on .dados-prog > :not(#checklist-summary){display:none!important}
    body.cpc-on #checklist-summary{gap:12px}
    body.cpc-on #checklist-summary > div{background:var(--s2);border:1px solid var(--b2);border-radius:18px;padding:14px 16px;box-shadow:var(--sobe);cursor:pointer}
    body.cpc-on #checklist-summary > div:hover{border-color:var(--b3);background:var(--s4)}
    body.cpc-on #checklist-summary > div:active{transform:translateY(2px)}
    body.cpc-on #checklist-summary > div > div:first-child{gap:4px!important}
    body.cpc-on #checklist-summary > div > div:first-child > span:first-child{font-size:14.5px!important;font-weight:700;color:var(--t2)}
    body.cpc-on #checklist-summary > div > div:first-child > span:last-child{flex-direction:row-reverse;align-items:baseline!important}
    body.cpc-on #checklist-summary > div > div:first-child > span:last-child > span:last-child{margin-right:auto}
    body.cpc-on #checklist-summary > div > div:first-child > span:last-child > span:last-child{font-size:29px!important;font-weight:850;letter-spacing:-.8px;font-family:inherit!important;color:var(--t1)!important}
    body.cpc-on #checklist-summary > div > div:first-child > span:last-child > span[title]{font-size:13px!important}
    :root[data-tema="escuro"] body.cpc-on #checklist-summary span[title^="Concluído"]{color:var(--txt-green)!important}
    body.cpc-on #checklist-summary .progress-track{height:8px;margin-top:6px}
    body.cpc-on .dados-hoje{border-radius:18px;padding:16px 18px;box-shadow:var(--sobe)}
    body.cpc-on .dados-hoje #display-total{font-size:28px!important;font-family:inherit!important;font-weight:850!important;letter-spacing:-.8px}
    body.cpc-on .dados-hoje-item{border-radius:14px;padding:10px 14px}
    body.cpc-on .dados-hoje-item .field-label{font-size:13px;text-transform:none;letter-spacing:0}
    body.cpc-on .dados-hoje-item input{font-size:21px!important;font-family:inherit}
    body.cpc-on .dados-grupo{border-color:var(--b2);border-radius:18px;box-shadow:var(--sobe)}
    body.cpc-on .dados-grupo-tit{font-size:16px}
    body.cpc-on .dados-grupo-res{font-size:13.5px}
    body.cpc-on .dados-grupo-corpo{padding:14px 14px 4px}

    /* direita */
    body.cpc-on.cpc-lado #cpc-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);overflow-y:auto;overscroll-behavior:contain;background:var(--s2);border-left:1px solid var(--b2);padding:18px 16px 24px;z-index:40;scrollbar-width:thin}
    #cpc-lado h3{font-size:19px;font-weight:850;color:var(--t1);margin:0 0 10px;letter-spacing:-.3px}
    #cpc-setores:not(:empty){margin-bottom:22px}
    #cpc-setores button{display:block;width:100%;border:0;background:none;color:var(--t1);text-align:left;font-weight:700;font-size:14.5px;font-family:inherit;padding:7px 8px;margin:0 -8px;width:calc(100% + 16px);border-radius:12px;cursor:pointer}
    #cpc-setores button:hover{background:var(--s4)}
    #cpc-setores .l{display:flex;justify-content:space-between;gap:8px;font-variant-numeric:tabular-nums}
    #cpc-setores .b{display:block;height:9px;border-radius:9px;background:var(--s5);margin-top:6px;overflow:hidden}
    #cpc-setores .b i{display:block;height:100%;border-radius:9px;background:#16a34a}
    body.cpc-on.cpc-so-fase #cpc-lado #falta-hoje-card{display:none}
    #cpc-lado .vazio{font-size:14px;color:var(--t2);line-height:1.45}
    body.cpc-on #falta-hoje-card > div{background:none!important;border:0!important;padding:0!important;margin:0!important}
    body.cpc-on #falta-hoje-card > div > div:first-child{font-size:19px!important;font-weight:850!important;letter-spacing:-.3px}
    body.cpc-on #falta-hoje-card > div > div:nth-child(n+3){padding:12px 0!important;border-top-color:var(--b2)!important}
    body.cpc-on #falta-hoje-card button{min-height:38px;border-radius:999px!important;padding:0 16px!important;background:var(--forte)!important;box-shadow:var(--sobe)}
    :root[data-tema="escuro"] body.cpc-on #falta-hoje-card [style*="#14532d"],:root[data-tema="escuro"] body.cpc-on #falta-hoje-card [style*="#166534"]{color:var(--txt-green)!important}

    /* busca */
    .cpc-busca.open{display:flex;position:fixed;inset:0;z-index:190;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .cpc-busca > div{width:min(560px,100%);max-height:78vh;background:var(--s2);color:var(--t1);border:1px solid var(--b2);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
    .cpc-busca input{min-height:48px;border:2px solid var(--b3);border-radius:14px;font-size:17px;font-weight:700}
    #cpc-res{overflow-y:auto;display:grid;gap:2px}
    #cpc-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--t1);font-weight:700;font-size:15px;font-family:inherit;text-align:left;cursor:pointer}
    #cpc-res button span{flex:1}
    #cpc-res button small{font-size:13px;font-weight:600;color:var(--t3)}
    #cpc-res button.on,#cpc-res button:hover{background:color-mix(in srgb,var(--gn) 28%,var(--s2))}
    #cpc-res p{margin:0;padding:12px;font-size:14px;color:var(--t3)}
    ${letras}
    ${escuro}
    :root[data-tema="escuro"] body.cpc-on .tab-content [style*="#505050"]{border-color:var(--b2)!important}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){
    body.cpc-on{--lado:270px}
    body.cpc-on .chk-hdr-linha{padding:10px 16px!important}
    body.cpc-on #cpc-abas:not(:empty){padding:0 16px 10px}
    body.cpc-on .page-content{padding:14px 16px 0!important}
  }
  @media screen and (min-width:1700px){ body.cpc-on{--lado:380px} }
  `;
  (function () {
    if (id('gn-checklist-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-checklist-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  // ── Tema: escuro só enquanto o aparelho não tem escolha, como no Painel e na Home. Não grava nada. ──
  function tema(liga) {
    if (!window.gnTema) return;
    if (liga && semTema()) { if (window.gnTema.atual() !== 'escuro') window.gnTema.aplicar('escuro'); temaMeu = true; }
    else if (temaMeu) { temaMeu = false; if (semTema()) window.gnTema.aplicar('claro'); }
  }
  if (ligado() && semTema()) { document.documentElement.setAttribute('data-tema', 'escuro'); temaMeu = true; }

  // ── Leitura do estado (tudo do app) ─────────────────────────────────────────────────────
  function aba() { try { return _activeTab; } catch (e) { return 'dados'; } }
  function menu() { return window._chkMenu || null; }
  function abaDaVez() { var c = document.body.classList; return aba() !== 'dados' ? aba() : c.contains('clm-so-equipe') ? 'equipe' : c.contains('clm-so-loja') ? 'loja' : 'dados'; }
  function conta(f) { var d = 0, t = 0; Object.keys(getMap(f)).forEach(function (s) { var c = _chkContagem(f, s); d += c.done; t += c.total; }); return { d: d, t: t }; }
  function respondido(f, s, i) { var x = ((state[f] || {})[s] || {})[i]; return !!(x && (x.checked || x.naoConforme)); }
  // Todos os itens sem resposta da fase, na ordem da tela. "Não tem reservas hoje" responde o setor inteiro.
  function abertos(f) {
    var out = [], n = 0, m = getMap(f);
    Object.keys(m).forEach(function (s) {
      var livre = _chkContagem(f, s).liberado;
      m[s].items.forEach(function (tx, i) { n++; if (!livre && !respondido(f, s, i)) out.push({ s: s, i: i, tx: tx, n: n, k: s + '-' + i, setor: m[s] }); });
    });
    return out;
  }
  function daVez(f) {
    var ab = abertos(f), k = f + '|' + state.data + '|' + LOJA, p = pulados[k] || (pulados[k] = {});
    var livres = ab.filter(function (x) { return !p[x.k]; });
    if (!livres.length && ab.length) { pulados[k] = {}; livres = ab; }   // pulou todos: volta ao primeiro
    return livres[0] || null;
  }

  // ── Coluna, abas da parte e título ──────────────────────────────────────────────────────
  function coluna(m, parte) {
    var nav = id('sidebar-nav'); if (!nav) return;
    var c = id('cpc-col');
    if (!c) {
      c = document.createElement('div'); c.id = 'cpc-col'; nav.appendChild(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var o = b.getAttribute('data-cpc');
        if (o === 'home') window.location.href = '/gn-home.html';
        else if (o === 'buscar') abrirBusca();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else irParte(o);
      });
    }
    var n = m.numeros();
    por(c, '<button type="button" data-cpc="home"><b>🏠</b>Home</button><hr>' + PARTES.filter(function (p) { return abasDe(m, p[0]).length; }).map(function (p) {
      return '<button type="button" data-cpc="' + p[0] + '" class="' + (parte === p[0] ? 'on' : '') + '"' + (parte === p[0] ? ' aria-current="page"' : '') + '><b>' + p[1] + '</b>' + p[2] + (n[p[0]] > 0 ? '<i>' + n[p[0]] + '</i>' : '') + '</button>';
    }).join('') + '<button type="button" class="pe" data-cpc="buscar" title="Buscar uma aba (tecla /)"><b>🔍</b>Buscar</button>' +
      '<button type="button" class="mini" data-cpc="antigo" title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo">Antigo</button>');
  }
  function abasDe(m, parte) { return parte === 'hoje' ? (m.visivel('dados') ? [['dados', '☀️', 'Hoje']] : []) : m.abas[parte].filter(function (a) { return m.visivel(a[0]); }); }
  // A parte abre na última aba usada nela. Rotina: na fase que falta, como no celular.
  function irParte(p) {
    var m = menu(), l = abasDe(m, p); if (!l.length) return;
    if (p === 'hoje' || p === 'rotina') return window._chkMenuIr(p);
    m.ir(l.some(function (a) { return a[0] === ultima[p]; }) ? ultima[p] : l[0][0]);
  }
  function abas(m, parte, vez) {
    var cab = id('chk-header'), el = id('cpc-abas');
    if (!el) {
      el = document.createElement('div'); el.id = 'cpc-abas'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Abas desta parte'); cab.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) menu().ir(b.getAttribute('data-aba')); });
    }
    var l = parte === 'hoje' ? [] : abasDe(m, parte), av = m.avisos();
    por(el, l.length < 2 ? '' : l.map(function (a) {
      var n = '', cls = '';
      if (FASES[a[0]]) { var c = conta(a[0]); n = c.d + '/' + c.t; cls = c.t && c.d >= c.t ? 'ok' : ''; }
      else if (av[a[0]]) { n = av[a[0]]; cls = 'alerta'; }
      if (a[0] === vez) cls += ' on';
      return '<button type="button" data-aba="' + a[0] + '" class="' + cls.trim() + '"' + (a[0] === vez ? ' aria-current="page"' : '') + '>' + a[1] + ' ' + esc(a[2]) + (n ? '<small>' + n + '</small>' : '') + '</button>';
    }).join(''));
    el.classList.toggle('muitas', l.length > 6);
    var t = id('cpc-tit'), pai = cab.querySelector('.chk-hdr-id');
    if (!t) { t = document.createElement('div'); t.id = 'cpc-tit'; pai.insertBefore(t, pai.firstChild); }
    var nome = 'Hoje'; Object.keys(m.abas).forEach(function (p) { m.abas[p].forEach(function (a) { if (a[0] === vez) nome = a[2]; }); });
    if (t.textContent !== nome) t.textContent = nome;
    if (parte !== 'hoje' && l.some(function (a) { return a[0] === vez; })) ultima[parte] = vez;
  }

  // ── Rotina: o item da vez ───────────────────────────────────────────────────────────────
  function cartao(f) {
    var tela = id('tab-' + f), cx = tela && tela.querySelector('.cpc-vez');
    if (!tela) return;
    if (!cx) {
      cx = document.createElement('div'); cx.className = 'cpc-vez'; cx.setAttribute('aria-live', 'polite');
      tela.insertBefore(cx, id(f + '-container'));
      cx.addEventListener('click', function (e) { var b = e.target.closest('[data-vez]'); if (b) usarVez(f, b.getAttribute('data-vez')); });
    }
    var x = daVez(f), c = conta(f), marcada = tela.querySelector('.check-row.cpc-da-vez'), linha = x && id('row-' + f + '_' + x.s + '-' + x.i);
    if (marcada && marcada !== linha) marcada.classList.remove('cpc-da-vez');
    if (linha && linha !== marcada) linha.classList.add('cpc-da-vez');
    cx.classList.toggle('pronta', !x);
    if (!x) {
      var selo = ''; try { selo = _selo(f); } catch (e) {}
      por(cx, '<div class="de">' + c.d + ' de ' + c.t + '</div><h2>✅ ' + FASES[f] + (f === 'abertura' ? ' completa' : ' completo') + '</h2><div class="nota">' + selo + '</div>');
      return;
    }
    var val = null; try { val = _valDef(f, x.s, x.i); } catch (e) {}
    por(cx, '<div class="de">' + x.setor.icon + ' ' + esc(x.setor.label) + ' · item ' + x.n + ' de ' + c.t + '</div><h2>' + esc(x.tx) + '</h2><div class="bts">' +
      '<button type="button" class="feito" data-vez="feito">✓ Feito <kbd>Enter</kbd></button>' +
      '<button type="button" data-vez="problema">⚠️ Problema</button><button type="button" data-vez="nc">✖ Não conforme</button>' +
      (x.setor.semReservas ? '<button type="button" data-vez="semreserva">Não tem reservas hoje</button>' : '') +
      '<button type="button" data-vez="pular" title="Deixar para depois e ver o próximo">Pular ›</button></div>' +
      (val ? '<div class="nota">Este item pede foto do dia, lista de produtos e conferência. <a href="#" data-vez="abrir" style="color:inherit;font-weight:800;text-decoration:underline">Abrir na lista</a></div>' : ''));
  }
  function mostrarLinha(f, x, campo) {
    var it = id('items-' + f + '_' + x.s); if (it && it.classList.contains('collapsed')) toggleSetor(f + '_' + x.s);
    var row = id('row-' + f + '_' + x.s + '-' + x.i); if (!row) return;
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (campo) { var t = id('probtxt-' + f + '_' + x.s + '-' + x.i); if (t) t.focus({ preventScroll: true }); }
  }
  // Clica no controle da própria linha: a regra (validade, hora de começo, gravação) é a do toque na lista.
  function usarVez(f, o) {
    var x = daVez(f); if (!x) return;
    var suf = f + '_' + x.s + '-' + x.i;
    if (o === 'feito') { var cb = id('chk-' + suf); if (cb && !cb.checked) cb.click(); }
    else if (o === 'nc') { var nc = id('nc-' + suf); if (nc) nc.click(); mostrarLinha(f, x, true); }
    else if (o === 'problema') { var pn = id('prob-' + suf); if (pn && !pn.classList.contains('open')) toggleProblem(f, x.s, x.i); mostrarLinha(f, x, true); }
    else if (o === 'semreserva') { var sr = id('chk-sem-reservas'); if (sr && !sr.checked) sr.click(); }
    else if (o === 'pular') pulados[f + '|' + state.data + '|' + LOJA][x.k] = 1;
    else if (o === 'abrir') mostrarLinha(f, x);
    seguro();
  }

  // ── Direita ─────────────────────────────────────────────────────────────────────────────
  function lado(vez) {
    var el = id('cpc-lado');
    if (!el) {
      el = document.createElement('aside'); el.id = 'cpc-lado'; el.setAttribute('aria-label', 'O que falta hoje');
      el.innerHTML = '<div id="cpc-setores"></div><div class="vazio"></div>';
      document.body.appendChild(el);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-setor]'), f = aba(); if (!b || !FASES[f]) return;
        var s = b.getAttribute('data-setor'), it = id('items-' + f + '_' + s);
        if (it && it.classList.contains('collapsed')) toggleSetor(f + '_' + s);
        if (it) { var y = it.parentNode.getBoundingClientRect().top + window.scrollY - id('chk-header').offsetHeight - 10; window.scrollTo({ top: y, behavior: 'smooth' }); }
      });
    }
    var card = id('falta-hoje-card');
    if (card && card.parentNode !== el) {
      if (!document.querySelector('[data-cpc-lugar]')) { var mk = document.createElement('span'); mk.hidden = true; mk.setAttribute('data-cpc-lugar', ''); card.parentNode.insertBefore(mk, card); }
      el.appendChild(card);
    }
    var h = '';
    if (FASES[vez]) {
      var c = conta(vez), m = getMap(vez), falta = c.t - c.d;
      h = '<h3>' + (falta ? (falta === 1 ? 'Falta 1' : 'Faltam ' + falta) : 'Tudo feito') + '</h3>' + Object.keys(m).map(function (s) {
        var k = _chkContagem(vez, s);
        return '<button type="button" data-setor="' + s + '"><span class="l"><span>' + m[s].icon + ' ' + esc(m[s].label) + '</span><span>' + k.done + '/' + k.total + '</span></span><span class="b"><i style="width:' + (k.total ? Math.min(100, Math.round(k.done * 100 / k.total)) : 0) + '%"></i></span></button>';
      }).join('');
    }
    por(id('cpc-setores'), h);
    // Na rotina, "O que falta hoje" só entra se tiver mais que as três listas (carnes, banda): elas já estão no topo.
    classe('cpc-so-fase', !!FASES[vez] && !(card && card.querySelector('[onclick*="\'carnes\'"],[onclick*="\'banda\'"]')));
    por(el.querySelector('.vazio'), card && !card.innerHTML.trim() && !h ? 'Você está vendo outro dia. O que falta aparece aqui no dia de hoje.' : '');
  }
  function devolver() {
    var card = id('falta-hoje-card'), m = document.querySelector('[data-cpc-lugar]');
    if (card && m && m.nextSibling !== card) m.parentNode.insertBefore(card, m.nextSibling);
  }

  // ── Busca ───────────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function achados() {
    var m = menu(), q = limpa((id('cpc-q') || {}).value || '').trim(), out = [];
    PARTES.forEach(function (p) { abasDe(m, p[0]).forEach(function (a) { out.push({ e: a[1], n: a[2], t: (a[3] ? a[3] + ' · ' : '') + p[2], f: function () { if (a[0] === 'dados') window._chkMenuIr('hoje'); else m.ir(a[0]); } }); }); });
    out.push({ e: '🏠', n: 'Home da loja', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } });
    return out.filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; });
  }
  function listar() {
    var a = achados(), r = id('cpc-res'); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + x.e + ' <span>' + esc(x.n) + '</span><small>' + esc(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = id('cpc-busca');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'cpc-busca'; ov.className = 'cpc-busca'; document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov) return fecharBusca(); var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i')); });
      ov.addEventListener('input', function () { sel = 0; listar(); });
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="cpc-q" type="text" autocomplete="off" placeholder="O que você procura?" aria-label="Buscar uma aba"><div id="cpc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar(); id('cpc-q').focus();
  }
  function buscaAberta() { var ov = id('cpc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = id('cpc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }

  // Trava, senha, relatório ou login por cima: o teclado não passa por baixo deles.
  function livre() {
    return [[.5, .5], [.3, .4], [.6, .8]].every(function (p) { var e = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !e || e === document.body || e === document.documentElement || !!e.closest('#app,.tab-content,#sidebar-nav,#cpc-lado'); });
  }
  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'cpc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('cpc-on')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) { if (livre()) { e.preventDefault(); abrirBusca(); } return; }
    // Enter marca o item da vez: só com ele à vista e o teclado solto. Tecla presa não marca vários.
    var f = aba();
    if (e.key !== 'Enter' || !FASES[f] || !(t === document.body || t === document.documentElement)) return;
    if (e.repeat || Date.now() - ultimoEnter < 350 || !livre()) return;
    var cx = document.querySelector('#tab-' + f + ' .cpc-vez'), r = cx && cx.getBoundingClientRect();
    if (!r || r.top < 0 || r.bottom > innerHeight) return;
    ultimoEnter = Date.now(); e.preventDefault(); usarVez(f, 'feito');
  }

  // ── A cada desenho do menu ──────────────────────────────────────────────────────────────
  function voltar(mostrar) {
    var nav = id('sidebar-nav'), b = nav && nav.querySelector('.cpc-voltar'); if (!nav) return;
    if (!mostrar) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'sidebar-link cpc-voltar'; b.innerHTML = '<span class="sl-icon">✨</span> Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); redesenhar(); });
    nav.appendChild(b);
  }
  function redesenhar() { fecharBusca(); window._chkMenuAtualizar(); try { window.scrollTo({ top: 0 }); } catch (e) {} }
  function aplicar() {
    var m = menu(); if (!m || !document.body || imprimindo) return;
    var liga = ligado(), vez = abaDaVez();
    classe('cpc-on', liga);
    tema(liga);
    voltar(larga() && !liga);
    if (!liga) { classe('cpc-lado', false); classe('cpc-so-fase', false); fecharBusca(); devolver(); if (window._chkPc) window._chkPc.aplicar(''); return; }
    var parte = window._chkMenuParte();
    coluna(m, parte); abas(m, parte, vez);
    Object.keys(FASES).forEach(function (f) { if (f === vez) cartao(f); });
    var pc = window._chkPc;               // Equipe, Escala e Banco têm o próprio lado (gn-chk-pc.js)
    classe('cpc-lado', COM_LADO.indexOf(aba()) >= 0 || !!(pc && pc.tem(vez)));
    lado(vez);
    if (pc) pc.aplicar(vez);
    // O dia (foto da gorjeta e banda) já aberto, uma vez: aqui cabe.
    var dia = id('dados-grupo-dia'); if (dia && !diaAberto) { diaAberto = true; dia.open = true; }
  }
  function seguro() {
    try { aplicar(); }
    catch (e) { window.gnLogError && window.gnLogError('checklist:central', e); try { classe('cpc-on', false); classe('cpc-lado', false); devolver(); } catch (e2) {} }
  }
  window._chkCentral = { ligado: ligado, aplicar: seguro };

  function iniciar() {
    document.addEventListener('keydown', tecla);
    // Marcação que não passa pelo resumo do dia ("Não tem reservas hoje", foto): redesenha depois.
    document.addEventListener('change', function (e) { if (e.target.closest && e.target.closest('.tab-content')) setTimeout(seguro, 0); });
    document.addEventListener('click', function (e) {
      if (!document.body.classList.contains('cpc-on')) return;
      var b = e.target.closest && e.target.closest('#checklist-summary > div'); if (!b) return;
      var f = Object.keys(FASES)[[].indexOf.call(b.parentNode.children, b)], m = menu(); if (f && m.visivel(f)) m.ir(f);
    });
    try { window.matchMedia(MEDIA).addEventListener('change', function () { window._chkMenuAtualizar(); }); } catch (e) {}
    // Imprimir sai como antes: "O que falta hoje" no lugar dele e no tema claro.
    var escuro = false;
    window.addEventListener('beforeprint', function () { if (!document.body.classList.contains('cpc-on')) return; imprimindo = true; devolver(); escuro = window.gnTema.atual() === 'escuro'; if (escuro) window.gnTema.aplicar('claro'); });
    window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; if (escuro) window.gnTema.aplicar('escuro'); seguro(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
