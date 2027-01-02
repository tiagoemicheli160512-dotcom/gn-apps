/* ── Painel de Gestão no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ────────────────────
   Pedido do Tiago (31/12/2026): "você me sugere também para o módulo do computador versões
   novas". Ele viu 3 prévias (menu ao lado, tudo em cima, central com avisos) e escolheu a
   CENTRAL COM AVISOS. Só layout: contas, permissões, relatórios (WhatsApp, PDF) e travas iguais.

   O que muda, com o Painel aberto ("Todas as lojas") numa tela de 1100 px ou mais:
     - a barra lateral de 224 px vira uma coluna de botões grandes (ícone + nome), com Buscar,
       notificações, tema e senha, que no computador não tinham botão nenhum;
     - o topo encolhe para uma linha; os 4 números ficam lado a lado; a venda dia a dia fica
       sempre aberta e as lojas viram cartões, 5 por linha;
     - "Precisa de você hoje" e as linhas do acompanhamento (#painel-topo) ficam presos à
       direita, sempre à vista. No "Aba a aba" a direita sai: a tabela precisa da largura;
     - Buscar (/ ou Ctrl+K): loja, app ou aba. Usa os botões e funções de sempre, então só
       aparece o que a pessoa já podia abrir;
     - abre no tema escuro enquanto o aparelho não tiver escolha própria (gn_tema). Trocar no
       botão grava a escolha de sempre, que vale para todos os apps.
   É CSS em cima do HTML de sempre + UM agrupamento: a cada desenho, .vg-p-hoje e #painel-topo
   mudam para o <aside class="vg pc-lado"> dentro do MESMO .dash-wrap. Ids e funções iguais.

   HOME DA LOJA (mesmo layout, mesma chave): gerência, ou mestre/supervisão olhando uma loja. A coluna
   e a busca são as mesmas; no meio, os quadradinhos de "Como a loja está" em linha, a venda dos últimos
   14 dias (os números que _renderVendaMesHome já buscou, sem consulta nova) e os cartões de sempre; à
   direita, "Precisa de você hoje" e "Em dia" (#home-sec-acao e #home-sec-ok mudam para o
   <aside id="pc-lado-loja">, os mesmos elementos). Teste: tests/e2e/e2e_home_central.js.

   Onde NÃO vale: abaixo de 1100 px, cargo que não é gerência na Home da loja, e gn_painel_pc = 'antigo' (o botão "Antigo"
   da coluna grava isso; na barra antiga aparece "Layout 2027" para voltar). 'antigo'
   também é o padrão das suítes (tests/_env.js). Teste: tests/e2e/e2e_painel_central.js. */
(function () {
  'use strict';
  var CHAVE = 'gn_painel_pc';            // 'antigo' desliga
  var CHAVE_VIU = 'gn_painel_pc_viu';    // a última tela foi a central: abre já no escuro, sem piscar
  var MEDIA = '(min-width: 1100px)';
  var temaMeu = false, rolagemLado = 0, sel = 0;

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function semTema() { return !ler('gn_tema') && !ler('gn_chk_tema'); }

  var css = `
  .pc-acoes,.pc-voltar,.pc-busca{display:none}
  @media ${MEDIA}{
    .pc-voltar{display:block}
    body.pc-on{--pc-sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--pc-lado:310px}
    :root[data-tema="escuro"] body.pc-on{--pc-sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25)}
    body.pc-on.home-active{padding-left:96px}
    body.pc-on.pc-com-lado.home-active{padding-right:var(--pc-lado)}

    /* coluna de botões */
    body.pc-on.home-active #sidebar-nav{width:96px;align-items:stretch;border-right-color:var(--b2);overflow:hidden}
    body.pc-on .sbn-brand{padding:12px 0 8px;text-align:center;border:0}
    body.pc-on .sbn-gestao,body.pc-on .sbn-info,body.pc-on .sbn-section,body.pc-on .sbn-footer{display:none}
    body.pc-on #sb-modules{padding:0 6px 8px;scrollbar-width:thin}
    body.pc-on .sbn-mod{flex-direction:column;justify-content:center;text-align:center;gap:2px;min-height:52px;padding:4px 2px;border-radius:14px;font-size:12.5px;line-height:1.12;font-weight:700;color:var(--t2)}
    body.pc-on .sbn-mod-icon{font-size:19px;width:auto;line-height:1.2}
    body.pc-on .sbn-mod:hover{background:color-mix(in srgb,var(--cor) 24%,var(--s2));color:var(--t1)}
    body.pc-on .pc-acoes{display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:8px 6px 10px;border-top:1px solid var(--b2);flex:none}
    .pc-acoes button{position:relative;min-height:36px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);border-radius:12px;font:700 15px inherit;font-family:inherit;cursor:pointer;padding:0;box-shadow:var(--pc-sobe)}
    .pc-acoes .larga{grid-column:1/-1;font-size:12.5px}
    .pc-acoes .texto{font-size:12px}
    .pc-acoes button:active{transform:translateY(2px)}
    .pc-acoes i{position:absolute;top:1px;right:1px;background:#dc2626;color:#fff;font:800 11px/1.5 inherit;font-family:inherit;font-style:normal;border-radius:999px;padding:0 5px}
    body.pc-on button:focus-visible,body.pc-on [tabindex]:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}

    /* topo numa linha */
    body.pc-on .hero{margin:14px 18px 12px;padding:12px 18px;border-radius:20px}
    body.pc-on .hero-saudacao,body.pc-on .hero-blob,body.pc-on #hero-loja-chip{display:none!important}
    body.pc-on .hero-inner{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px}
    body.pc-on .hero-row{margin:0;flex:none}
    body.pc-on .hero-loja-name{font-size:24px}
    body.pc-on .hero-date{margin:0;font-size:14px;color:var(--t2);flex:1}
    body.pc-on #hero-apps-btn{margin-left:0!important}
    body.pc-on .hero-sel-btn{font-size:13px;padding:8px 14px;box-shadow:var(--pc-sobe)}
    body.pc-on #health-chips{margin:0!important}
    body.pc-on #acessos-hoje{margin:0!important;flex:1 1 100%}
    /* o Painel vem antes do Foco nas lojas; a grade de apps e o suporte seguem no fim */
    body.pc-on #dash-section{order:1}
    body.pc-on #foco-dia-home-card{order:2}
    body.pc-on #foco-dia-home-card > *{margin-left:18px!important;margin-right:18px!important}
    body.pc-on #mod-list,body.pc-on #suporte-tecnico{order:3}
    body.pc-on .mod-list{max-width:none;padding:8px 18px 20px}

    /* centro */
    body.pc-on .dash-wrap{padding:0 18px 18px}
    /* título à direita da chave Visão geral / Aba a aba: uma linha em vez de duas */
    body.pc-on .dash-titulo{float:right;max-width:55%;min-height:42px;padding:0!important;margin:0!important;border:0!important;text-align:right}
    body.pc-on .dash-wrap > .vg,body.pc-on .dash-wrap > .vg-chave ~ *{clear:both}
    body.pc-on .dash-titulo-ico{display:none!important}
    body.pc-on .dash-titulo div div{font-size:13px!important;letter-spacing:0!important;text-transform:none!important;color:var(--t2)!important}
    body.pc-on .vg-chave{display:inline-flex;border-radius:999px;margin:0 0 14px}
    body.pc-on .vg-chave button{flex:none;border-radius:999px;font-size:14px;padding:8px 18px}
    body.pc-on .vg-chave button.on{box-shadow:var(--pc-sobe)}
    body.pc-on .vg:not(.pc-lado){display:flex;flex-direction:column;gap:14px}
    body.pc-on .vg .vg-sec{font-size:15px;letter-spacing:0;text-transform:none;color:var(--t1);margin:0 0 8px}
    body.pc-on .vg-p-lojas{order:2}
    body.pc-on .vg > .vg-ir{display:none}
    body.pc-on .vg-per .vg-per-t{border-radius:999px;padding:3px}
    body.pc-on .vg-per .vg-per-t button{border-radius:999px;font-size:14px;padding:7px 16px}
    body.pc-on .vg-per .vg-per-l{font-size:14px}
    body.pc-on .vg-kpis{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
    body.pc-on .vg-kpi{border-radius:18px;padding:13px 15px;box-shadow:var(--pc-sobe)}
    body.pc-on .vg-kpi .l{font-size:14px;color:var(--t2)}
    body.pc-on .vg-kpi .v{font-size:29px;letter-spacing:-.8px}
    body.pc-on .vg-kpi .s{font-size:13px}
    body.pc-on .vg-rec{margin:0;border:0;background:none;box-shadow:none;padding:0 0 8px;font-size:15px;pointer-events:none}
    body.pc-on .vg-rec .seta{display:none}
    body.pc-on .vg-rec + .vg-card{margin-top:0}
    body.pc-on .vg-card{border-radius:18px;padding:14px;box-shadow:var(--pc-sobe)}
    body.pc-on .vg-barras{height:clamp(150px,24vh,250px);gap:10px}
    body.pc-on .vg-barra .n,body.pc-on .vg-barra .x{font-size:13px}
    body.pc-on .vg-nota,body.pc-on .vg-mais{font-size:13px;color:var(--t3)}
    /* lojas em cartões: 5 por linha, a cor da loja em cima, a barra da meta embaixo */
    body.pc-on .vg-p-lojas > .vg-card{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;background:none;border:0;box-shadow:none;padding:0}
    body.pc-on .vg-p-lojas .vg-nota{grid-column:1/-1;margin:0}
    body.pc-on .vg-loja,body.pc-on .vg-loja:first-child{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:3px;background:var(--s2);border:1px solid var(--b2);border-radius:16px;padding:13px 13px 12px;box-shadow:var(--pc-sobe);overflow:hidden}
    body.pc-on .vg-loja:hover,body.pc-on .vg-kpi.toca:hover{border-color:var(--b3);background:var(--s4)}
    body.pc-on .vg-loja:active,body.pc-on .vg-kpi.toca:active{transform:translateY(2px)}
    body.pc-on .vg-loja .nm{font-size:14px}
    body.pc-on .vg-loja .nm i{position:absolute;left:0;right:0;top:0;width:auto;height:5px;border-radius:0}
    body.pc-on .vg-loja .pc{order:1;text-align:left;font-size:24px;letter-spacing:-.6px;line-height:1.15}
    body.pc-on .vg-loja .pc small{font-size:13.5px;letter-spacing:0;color:var(--t2)}
    body.pc-on .vg-loja .tr{order:2;height:8px;margin-top:5px}
    body.pc-on .vg-vendas-em{font-size:14px;margin-top:12px}
    body.pc-on .vg-vendas-em span{flex:none}
    body.pc-on .vg-vendas-em button{flex:none;font-size:14px;padding:8px 18px;box-shadow:var(--pc-sobe)}

    /* avisos, sempre à direita */
    body.pc-on .pc-lado{position:fixed;top:0;right:0;bottom:0;width:var(--pc-lado);overflow-y:auto;overscroll-behavior:contain;background:var(--s2);border-left:1px solid var(--b2);padding:18px 16px 24px;z-index:40;scrollbar-width:thin}
    body.pc-on .pc-lado .vg-sec,body.pc-on .pc-lado #painel-topo::before{font-size:19px;font-weight:850;color:var(--t1);margin:0 0 10px}
    body.pc-on .pc-lado #painel-topo::before{content:"Acompanhamento";display:block;margin-top:22px}
    body.pc-on .pc-lado #painel-topo:not(:has(.pt-lista > .pt-row))::before{display:none}
    body.pc-on .pc-lado .vg-av{border-radius:16px}
    body.pc-on .pc-lado .vg-av .t{font-size:14.5px}
    body.pc-on .pc-lado .vg-av .d{font-size:13px}
    body.pc-on .pc-lado .vg-ok{font-size:14px}
    body.pc-on .pc-lado .pt-lista{margin-bottom:0!important}
    body.pc-on .pc-lado .pt-row b{white-space:normal!important;font-size:13.5px!important}
    body.pc-on .pc-lado .pt-row b + span{white-space:normal!important;font-size:12.5px!important}

    /* aba a aba: mesmos botões, com cara de botão e letra que se lê */
    body.pc-on .dash-grupos{gap:8px!important}
    body.pc-on .dash-grupo{font-size:14px!important;letter-spacing:0!important;border-radius:16px!important;min-height:42px}
    body.pc-on .dash-tab{font-size:13.5px!important;border-radius:999px!important;padding:8px 15px!important}
    body.pc-on .dash-tab:not(.on),body.pc-on .dash-grupo:not(.on){box-shadow:var(--pc-sobe)}
    body.pc-on .dash-tab:active,body.pc-on .dash-grupo:active{transform:translateY(2px)}

    /* Home da loja */
    body.pc-on.pc-loja{--pc-lado:340px}
    body.pc-on.pc-loja.pc-tem-lado.home-active{padding-right:var(--pc-lado)}
    #home-screen > .pc-lado{display:none}
    body.pc-on.pc-tem-lado #home-screen > .pc-lado{display:block;padding:18px 16px 24px}
    /* linha que quebra em vez de coluna: Fechamentos e Equipe ficam lado a lado */
    body.pc-on.pc-loja #home-screen{flex-direction:row;flex-wrap:wrap;align-content:flex-start}
    body.pc-on.pc-loja #home-screen > *{flex:1 1 100%;min-width:0}
    body.pc-on.pc-loja #home-screen > #home-sec-fech,body.pc-on.pc-loja #home-screen > #home-sec-equipe{flex:1 1 calc(50% - 20px)}
    body.pc-on.pc-loja #hero-plantao{order:3;flex:1 1 100%;margin:0}
    body.pc-on.pc-loja #acessos-hoje{order:4}
    body.pc-on.pc-loja .hero{margin:14px 14px 12px}
    :root[data-tema="escuro"] body.pc-on.pc-loja .sbn-brand *{color:color-mix(in srgb,var(--cor) 60%,#fff)!important}
    body.pc-on.pc-loja #home-sec-resultado{order:-2}
    body.pc-on.pc-loja #pc-vendas{order:-1}
    body.pc-on.pc-loja #hero,body.pc-on.pc-loja #aviso-guia-bar,body.pc-on.pc-loja #loja-inativa-card{order:-3}
    body.pc-on.pc-loja .home-sec-rotulo{font-size:15px;letter-spacing:0;text-transform:none;color:var(--t1)}
    body.pc-on.pc-loja .home-tiles{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:10px!important;margin:0 14px 14px!important}
    body.pc-on.pc-loja .home-tile{border-radius:18px!important;padding:12px 14px!important;box-shadow:var(--pc-sobe)!important}
    body.pc-on.pc-loja .home-tile:hover{border-color:var(--b3)!important;background:var(--s4)!important}
    body.pc-on.pc-loja .home-tile:active{transform:translateY(2px)}
    body.pc-on.pc-loja .home-tile > div:nth-child(1){font-size:13px!important;letter-spacing:0!important;text-transform:none!important;color:var(--t2)!important}
    body.pc-on.pc-loja .home-tile > div:nth-child(2){font-size:23px!important;letter-spacing:-.6px}
    body.pc-on.pc-loja .home-tile .ht-det{font-size:12.5px!important;white-space:normal!important}
    body.pc-on.pc-loja .home-tile > span{font-size:12px!important}
    body.pc-on.pc-loja #health-chips > span[style*="var(--t4)"]{background:var(--s2)!important;border:1px solid var(--b2)}
    #pc-vendas{display:none}
    body.pc-on.pc-loja #pc-vendas.on{display:block;margin:0 14px 14px;background:var(--s2);border:1px solid var(--b2);border-radius:18px;padding:14px;box-shadow:var(--pc-sobe)}
    #pc-vendas b{display:block;font-size:15px;color:var(--t1);margin-bottom:8px}
    #pc-vendas .bs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;height:clamp(150px,26vh,260px)}
    #pc-vendas .bs > div{display:flex;flex-direction:column;justify-content:flex-end;min-width:0;text-align:center;font-size:13px;color:var(--t2);font-variant-numeric:tabular-nums}
    #pc-vendas .bs i{display:block;border-radius:6px 6px 2px 2px;background:var(--cor);min-height:3px;margin:3px 0 5px}
    :root[data-tema="escuro"] #pc-vendas .bs i{background:color-mix(in srgb,var(--cor) 78%,#fff)}
    #pc-vendas .bs .sem i{background:var(--b3)!important}
    #pc-vendas .bs small{font-size:12px;line-height:1.25;color:var(--t3)}
    #pc-vendas p{margin:8px 0 0;font-size:13px;color:var(--t3)}
    .pc-lado .home-sec-tit{margin:0 0 10px!important}
    .pc-lado .home-sec-rotulo{font-size:19px!important;font-weight:850}
    .pc-lado .home-sec-rotulo::after{display:none}
    .pc-lado .home-acao-total{font-size:14px!important}
    .pc-lado .home-acao-lista,.pc-lado .home-ok-linha{margin-left:0!important;margin-right:0!important}
    .pc-lado .home-acao-row b{font-size:14.5px!important;line-height:1.25}
    .pc-lado .home-acao-sub{font-size:13px!important;white-space:normal!important}
    .pc-lado .home-ok-linha{font-size:13px!important;line-height:1.45}
    .pc-lado .home-acao-gaveta > *,.pc-lado .home-ok-gaveta > *{max-width:100%}
    /* cores fixas que não se liam no escuro (medidor de contraste): links roxos e o número âmbar */
    :root[data-tema="escuro"] body.pc-on.pc-loja #home-screen :is(a,button,span,b)[style*="color:#4F46E5" i]{color:#A5B4FC!important}
    .pc-lado .home-acao-row span[style*="#f59e0b"],.pc-lado .home-acao-row span[style*="245, 158, 11)"]{color:#1A1D23!important}
    .pc-nada{font-size:14px;color:var(--t2);padding:4px 0 14px}

    /* busca */
    .pc-busca.open{display:flex;position:fixed;inset:0;z-index:500;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .pc-busca > div{width:min(620px,100%);max-height:78vh;background:var(--s2);color:var(--t1);border:1px solid var(--b2);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
    .pc-busca input{width:100%;min-height:48px;border:2px solid var(--b3);border-radius:14px;background:var(--s1);color:var(--t1);font:700 17px inherit;font-family:inherit;padding:0 14px}
    .pc-res{overflow-y:auto;display:grid;gap:2px}
    .pc-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--t1);font:700 15px inherit;font-family:inherit;text-align:left;cursor:pointer}
    .pc-res button em{font-style:normal;width:24px;text-align:center;flex:none}
    .pc-res button em i{display:inline-block;width:12px;height:12px;border-radius:50%}
    .pc-res button span{flex:1}
    .pc-res button small{font-size:13px;font-weight:600;color:var(--t3)}
    .pc-res button.on,.pc-res button:hover{background:color-mix(in srgb,var(--cor) 28%,var(--s2))}
    .pc-res p{margin:0;padding:12px;font-size:14px;color:var(--t3)}
  }
  /* notebook pequeno: direita mais estreita, 4 lojas por linha e números menores */
  @media (min-width:1100px) and (max-width:1279px){
    body.pc-on{--pc-lado:270px}
    body.pc-on .vg-kpi{padding:12px}
    body.pc-on .vg-kpi .v{font-size:23px}
    body.pc-on .vg-p-lojas > .vg-card{grid-template-columns:repeat(4,minmax(0,1fr))}
    body.pc-on.pc-loja .home-tiles{grid-template-columns:repeat(4,minmax(0,1fr))!important}
    body.pc-on.pc-loja .home-tile > div:nth-child(2){font-size:20px!important}
    #pc-vendas .bs{gap:5px}
  }
  @media (min-width:1700px){
    body.pc-on,body.pc-on.pc-loja{--pc-lado:380px}
    body.pc-on.pc-loja .home-tile > div:nth-child(2){font-size:28px!important}
    body.pc-on .vg-kpi .v{font-size:36px}
    body.pc-on .vg-loja .pc{font-size:29px}
  }
  @media print{ body.pc-on.home-active{padding:0!important} body.pc-on .pc-lado{position:static;width:auto} }
  `;
  function injetarCss() {
    if (document.getElementById('gn-painel-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }
  injetarCss();

  function painelVisivel() {
    var ds = document.getElementById('dash-section'), hs = document.getElementById('home-screen');
    return !!(ds && hs && ds.style.display !== 'none' && hs.style.display !== 'none' && ds.querySelector('.dash-wrap'));
  }
  // Home de UMA loja, de quem cuida dela: a mesma regra do menu do celular (gn-home-menu.js).
  function homeDeLoja() {
    var hs = document.getElementById('home-screen'), ds = document.getElementById('dash-section');
    if (!hs || hs.style.display === 'none' || (ds && ds.style.display !== 'none')) return false;
    var s = null, ml = null; try { s = session; ml = masterLoja; } catch (e) {}
    if (!s) return false;
    if (s.loja === 'GERAL' || (s.permissoes || {}).master) return !!ml;
    return ['gerente', 'sub_gerente'].indexOf(String(s.cargo || '').toLowerCase()) >= 0;
  }
  // A visão geral pergunta isto ANTES de o HTML novo existir (gn-painel-geral.js: dia a dia aberto).
  function escolhido() { return ler(CHAVE) !== 'antigo' && larga(); }
  window._pcLigado = escolhido;

  // ── Tema: escuro só enquanto o aparelho não tem escolha. Não grava nada. ─────────────
  function tema(ligado) {
    if (!window.gnTema) return;
    if (ligado && semTema()) { if (window.gnTema.atual() !== 'escuro') { window.gnTema.aplicar('escuro'); } temaMeu = true; }
    else if (temaMeu) { temaMeu = false; if (semTema()) window.gnTema.aplicar('claro'); }
  }
  // Quem estava na central da última vez já abre escuro, sem a tela clara piscar antes.
  if (escolhido() && ler(CHAVE_VIU) === '1' && semTema()) { document.documentElement.setAttribute('data-tema', 'escuro'); temaMeu = true; }

  // ── Coluna de botões ────────────────────────────────────────────────────────────────
  function coluna() {
    var nav = document.getElementById('sidebar-nav'); if (!nav) return;
    var ac = nav.querySelector('.pc-acoes');
    if (!ac) {
      ac = document.createElement('div'); ac.className = 'pc-acoes';
      ac.innerHTML = '<button type="button" class="larga" data-pc="buscar" title="Buscar loja, app ou aba (tecla /)">🔍 Buscar</button>' +
        '<button type="button" data-pc="sino" title="Notificações" aria-label="Notificações">🔔</button>' +
        '<button type="button" data-botao-tema data-pc="tema" aria-label="Trocar o tema claro ou escuro">🌙</button>' +
        '<button type="button" data-pc="senha" title="Trocar login e senha" aria-label="Trocar login e senha">🔑</button>' +
        '<button type="button" data-pc="atualizar" title="Atualizar o app" aria-label="Atualizar o app">↻</button>' +
        '<button type="button" class="texto" data-pc="antigo" title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo">Antigo</button>' +
        '<button type="button" class="texto" data-pc="sair">Sair</button>';
      nav.appendChild(ac);
      ac.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pc]'); if (!b) return;
        var o = b.getAttribute('data-pc');
        if (o === 'buscar') abrirBusca();
        else if (o === 'sino') window._abrirNotificacoes();
        else if (o === 'tema') window.gnTrocarTema();
        else if (o === 'senha') window.abrirTrocarSenha();
        else if (o === 'atualizar') window.forcarAtualizacao();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else if (o === 'sair') window.doLogout();
      });
      if (window.gnTema) window.gnTema.aplicar(window.gnTema.atual());   // ☀️ ou 🌙 no botão novo
    }
    // O mesmo número do sino do cabeçalho, que no computador fica escondido.
    var bd = document.getElementById('hdr-bell-badge'), sino = ac.querySelector('[data-pc="sino"]');
    var n = bd && bd.style.display !== 'none' ? bd.textContent.trim() : '';
    var h = '🔔' + (n ? '<i>' + esc(n) + '</i>' : '');
    if (sino.innerHTML !== h) sino.innerHTML = h;
  }
  // Na barra antiga, o caminho de volta. Só para quem escolheu o antigo e está no Painel.
  function voltar(mostrar) {
    var pe = document.querySelector('#sidebar-nav .sbn-footer'); if (!pe) return;
    var b = pe.querySelector('.pc-voltar');
    if (!mostrar) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'sbn-sair pc-voltar'; b.style.marginBottom = '6px'; b.textContent = '✨ Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); redesenhar(); });
    pe.insertBefore(b, pe.firstChild);
  }
  function redesenhar() { fecharBusca(); if (!painelVisivel()) seguro(); else try { window.renderDashboard(); } catch (e) { aplicar(); } try { window.scrollTo({ top: 0 }); } catch (e) {} }

  // ── Busca ───────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function partes(r) { var i = String(r).indexOf(' '); return i > 0 ? [r.slice(0, i), r.slice(i + 1)] : ['', r]; }
  function itens() {
    var out = [], noPainel = painelVisivel(), mestre = false;
    try { mestre = session.loja === 'GERAL' || !!(session.permissoes || {}).master; } catch (e) {}
    // Numa loja, só quem troca de loja (mestre/supervisão) acha loja aqui; abas são do Painel.
    if (!noPainel && mestre) out.push({ e: '📊', n: 'Todas as lojas', t: 'painel', f: function () { selecionarLojaMestre(null); } });
    if (noPainel || mestre) try {
      LOJAS_LISTA.forEach(function (k) { out.push({ e: '<i style="background:' + esc((typeof COR_LOJA !== 'undefined' && COR_LOJA[k]) || '#999') + '"></i>', n: LOJA_DISPLAY[k] || k, t: 'loja', f: function () { window._vgIr({ loja: k }); } }); });
    } catch (e) {}
    [].forEach.call(document.querySelectorAll('#sb-modules .sbn-mod'), function (b) {
      var ic = b.querySelector('.sbn-mod-icon'), e = ic ? ic.textContent : '';
      out.push({ e: esc(e), n: b.textContent.slice(e.length).trim(), t: 'app', f: function () { b.click(); } });
    });
    if (noPainel) try {
      DASH_GRUPOS.forEach(function (g) { g.abas.forEach(function (a) { var p = partes(a[1]); out.push({ e: esc(p[0]), n: p[1], t: 'aba de ' + partes(g.rot)[1], f: function () { window._vgIr({ aba: a[0] }); } }); }); });
      // As partes de uma aba que junta assuntos (🍽️ CMV, 🔒 Bloqueios) também se acham pelo nome.
      if (typeof DASH_IRMAS !== 'undefined' && _painelEnxuto()) Object.keys(DASH_IRMAS).forEach(function (m) { DASH_IRMAS[m].slice(1).forEach(function (x) { out.push({ e: m === 'cmvteo' ? '🍽️' : '🔒', n: (m === 'cmvteo' ? 'CMV: ' : 'Travas: ') + x[1], t: 'parte de uma aba', f: function () { window._vgIr({ aba: x[0] }); } }); }); });
    } catch (e) {}
    return out;
  }
  function achados() { var q = limpa((document.getElementById('pc-q') || {}).value || '').trim(); return itens().filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; }); }
  function listar() {
    var r = document.getElementById('pc-res'); if (!r) return;
    var a = achados(); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '"><em>' + x.e + '</em><span>' + esc(x.n) + '</span><small>' + esc(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = document.getElementById('pc-busca');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'pc-busca'; ov.className = 'pc-busca';
      ov.addEventListener('click', function (e) {
        if (e.target === ov) return fecharBusca();
        var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i'));
      });
      ov.addEventListener('input', function () { sel = 0; listar(); });
      document.body.appendChild(ov);
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="pc-q" type="search" autocomplete="off" placeholder="O que você procura?" aria-label="Buscar loja, app ou aba"><div class="pc-res" id="pc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar();
    document.getElementById('pc-q').focus();
  }
  function buscaAberta() { var ov = document.getElementById('pc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = document.getElementById('pc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }
  // Trava, alerta urgente, login ou folha por cima do Painel: o teclado não passa por baixo deles.
  function painelNaFrente() {
    var pts = [[.5, .5], [.3, .35], [.6, .75]];
    return pts.every(function (p) { var el = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !el || el === document.body || el === document.documentElement || (!!el.closest('#home-screen') && !el.closest('#home-num,#home-folha')); });
  }

  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'pc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('pc-on')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) {
      if (!painelNaFrente()) return;
      e.preventDefault(); abrirBusca();
    } else if ((e.key === 'Enter' || e.key === ' ') && t && t.hasAttribute && t.hasAttribute('data-pc-tecla')) { e.preventDefault(); t.click(); }
  }

  // ── Home da loja ────────────────────────────────────────────────────────────────────
  var LADO_LOJA = ['home-sec-acao', 'home-sec-ok'], praHojeAberto = false;
  function ladoLoja() {
    var hs = document.getElementById('home-screen'), lado = document.getElementById('pc-lado-loja');
    if (!lado) {
      lado = document.createElement('aside'); lado.id = 'pc-lado-loja'; lado.className = 'pc-lado'; lado.setAttribute('aria-label', 'Precisa de você hoje');
      hs.appendChild(lado);
    }
    var nada = lado.querySelector('.pc-nada');
    if (!nada) { nada = document.createElement('div'); nada.className = 'pc-nada'; nada.textContent = 'O que precisar de você aparece aqui.'; lado.appendChild(nada); }
    LADO_LOJA.forEach(function (id) {
      var el = document.getElementById(id); if (!el || el.parentNode === lado) return;
      // Marca o lugar uma vez, para devolver quando a tela estreitar ou a pessoa escolher o Antigo.
      if (!document.querySelector('[data-pc-lugar="' + id + '"]')) { var m = document.createElement('span'); m.hidden = true; m.setAttribute('data-pc-lugar', id); el.parentNode.insertBefore(m, el); }
      lado.insertBefore(el, id === 'home-sec-acao' ? lado.firstChild : null);
    });
    var acao = document.getElementById('home-sec-acao'), ok = document.getElementById('home-sec-ok');
    var temAcao = !!acao && acao.style.display !== 'none', temOk = !!ok && ok.style.display !== 'none';
    nada.style.display = temAcao ? 'none' : '';
    var inativa = document.getElementById('loja-inativa-card');
    return temAcao || temOk || !(inativa && inativa.innerHTML.trim());   // loja inativa não tem cobrança: sem a direita
  }
  function devolverLoja() {
    LADO_LOJA.forEach(function (id) {
      var el = document.getElementById(id), m = document.querySelector('[data-pc-lugar="' + id + '"]');
      if (el && m && el.previousSibling !== m) m.parentNode.insertBefore(el, m.nextSibling);
    });
    var lado = document.getElementById('pc-lado-loja'); if (lado) lado.remove();
  }
  // Venda por dia: os mesmos números do cartão "Venda do mês" (window._homeVendaDias). Sem cartão, sem gráfico.
  function vendas() {
    var cx = document.getElementById('pc-vendas'), sec = document.getElementById('home-sec-resultado'), v = window._homeVendaDias, loja = null;
    try { loja = masterLoja || session.loja; } catch (e) {}
    if (!cx) { cx = document.createElement('div'); cx.id = 'pc-vendas'; sec.parentNode.insertBefore(cx, sec.nextSibling); }
    var card = document.getElementById('venda-mes-home-card');
    var tem = !!(v && v.loja === loja && card && card.innerHTML.trim());
    var dias = [], max = 0;
    if (tem) for (var i = 13; i >= 0; i--) {
      var d = new Date(v.hoje.getFullYear(), v.hoje.getMonth(), v.hoje.getDate() - i);
      var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), x = v.porDia[k] || 0;
      if (!i && !x) continue;      // hoje só entra depois de lançado
      dias.push([d, x]); max = Math.max(max, x);
    }
    cx.classList.toggle('on', max > 0);
    if (!max) { cx.innerHTML = ''; return; }
    var fora = dias.filter(function (d) { return !d[1]; }).length;
    var h = '<b>Venda por dia, em R$ mil</b><div class="bs">' + dias.map(function (d) {
      return '<div class="' + (d[1] ? '' : 'sem') + '">' + (d[1] ? (d[1] / 1000).toFixed(1).replace('.', ',') : '–') + '<i style="height:' + (d[1] / max * 68).toFixed(1) + '%"></i><small>' +
        ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d[0].getDay()] + '<br>' + d[0].getDate() + '</small></div>';
    }).join('') + '</div>' + (fora ? '<p>O traço é dia sem venda lançada no Check-list.</p>' : '');
    if (cx.innerHTML !== h) cx.innerHTML = h;
  }

  // ── A cada desenho do Painel ou da Home da loja ─────────────────────────────────────
  function aplicar() {
    var pn = painelVisivel(), lj = !pn && homeDeLoja(), vis = pn || lj, liga = vis && escolhido();
    var wrap = document.querySelector('#dash-section .dash-wrap');
    var geral = !!(liga && pn && wrap && wrap.classList.contains('vg-geral') && wrap.querySelector('.vg-p-hoje'));
    var cl = document.body.classList;
    cl.toggle('pc-on', liga);
    cl.toggle('pc-com-lado', geral);
    cl.toggle('pc-loja', liga && lj);
    if (vis || !document.getElementById('login-screen') || document.getElementById('login-screen').style.display === 'none') gravar(CHAVE_VIU, liga ? '1' : null);
    tema(liga);
    voltar(vis && larga() && !liga);
    if (!(liga && lj)) { cl.remove('pc-tem-lado'); devolverLoja(); }
    if (!liga) {
      fecharBusca();
      // Estreitou ou desligou sem redesenho: o que estava à direita volta para o lugar de sempre.
      var velho = wrap && wrap.querySelector(':scope > .pc-lado');
      if (velho) { var vg = wrap.querySelector(':scope > .vg:not(.pc-lado)'), hoje = velho.querySelector('.vg-p-hoje'), tp = velho.querySelector('#painel-topo');
        if (vg && hoje) vg.insertBefore(hoje, vg.firstChild); if (tp) wrap.insertBefore(tp, velho); velho.remove(); }
      return;
    }
    coluna();
    if (lj) {
      cl.toggle('pc-tem-lado', ladoLoja());
      vendas();
      teclas(document.querySelectorAll('.home-tile,#pc-lado-loja .home-acao-row > div,#pc-lado-loja .home-ok-linha'));
      // "Pra fazer hoje" já aberto, uma vez por entrada: a lista é o que a pessoa veio ver.
      var ph = document.getElementById('pra-hoje-card');
      if (!praHojeAberto && ph && ph.dataset.homeEstado === 'acao' && ph.innerHTML.trim()) { praHojeAberto = true; if (!_homeOrgAbertos.has('pra-hoje-card')) _homeOrgToggle('pra-hoje-card'); }
      return;
    }
    if (!geral) return;
    var lado = wrap.querySelector(':scope > .pc-lado');
    if (!lado) {
      lado = document.createElement('aside'); lado.className = 'vg pc-lado'; lado.setAttribute('aria-label', 'Precisa de você e acompanhamento');
      wrap.insertBefore(lado, document.getElementById('painel-topo'));
      lado.appendChild(wrap.querySelector('.vg-p-hoje'));
      lado.appendChild(document.getElementById('painel-topo'));
      // No lugar de sempre ele fica escondido na visão geral, e o resumo das linhas (innerText) saía colado.
      if (typeof _painelTopoOrganizar === 'function') _painelTopoOrganizar();
      lado.scrollTop = rolagemLado;
      lado.addEventListener('scroll', function () { rolagemLado = lado.scrollTop; }, { passive: true });
    }
    teclas(wrap.querySelectorAll('.vg-loja,.vg-kpi.toca,.vg-av,.vg-mais'));
  }
  function teclas(els) {
    [].forEach.call(els, function (el) {
      if (el.hasAttribute('data-pc-tecla')) return;
      el.setAttribute('data-pc-tecla', ''); el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
    });
  }
  window._painelCentralAplicar = aplicar;
  function seguro() {
    try { aplicar(); }
    catch (e) { window.gnLogError && window.gnLogError('painel:central', e); document.body.classList.remove('pc-on', 'pc-com-lado', 'pc-loja', 'pc-tem-lado'); try { devolverLoja(); } catch (e2) {} }
  }

  function iniciar() {
    // Liga no fim de cada desenho: renderDashboard e showHome terminam chamando o menu de baixo.
    var orig = window._painelMenuAtualizar;
    if (typeof orig === 'function' && !orig.__pc) {
      var novo = function () { var r = orig.apply(this, arguments); seguro(); return r; };
      novo.__pc = true; novo.__pi = orig.__pi;
      window._painelMenuAtualizar = novo;
    }
    document.addEventListener('keydown', tecla);
    try { window.matchMedia(MEDIA).addEventListener('change', function () { if (painelVisivel()) { try { window.renderDashboard(); } catch (e) { seguro(); } } else seguro(); }); } catch (e) {}
  }
  // A Home da loja termina cada arranjo (_homeOrganizar) chamando o menu de baixo dela.
  // Sair: a tela de entrada não passa pelo desenho do Painel. Sem isto ela ficava com a folga da direita e no
  // escuro. Espera a página: as duas funções nascem depois deste arquivo.
  function ligarEntrada() {
    var origH = window._homeMenuAtualizar;
    if (typeof origH === 'function' && !origH.__pc) {
      var novoH = function () { var r = origH.apply(this, arguments); seguro(); return r; };
      novoH.__pc = true; window._homeMenuAtualizar = novoH;
    }
    var entrada = window.showLoginScreen;
    if (typeof entrada !== 'function' || entrada.__pc) return;
    var nova = function () { var r = entrada.apply(this, arguments); seguro(); return r; };
    nova.__pc = true; window.showLoginScreen = nova;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligarEntrada); else ligarEntrada();
  if (typeof window._painelMenuAtualizar === 'function') iniciar();
  else window.addEventListener('DOMContentLoaded', iniciar);
})();
