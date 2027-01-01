/* ── TONS DE METAL (2027) ─────────────────────────────────────────────────────────────
   Pedido do Tiago (31/12/2026), com duas imagens: "quero colocar como opção de cor para 2027.
   Já temos escuro e claro." Viu a prévia ("ficou perfeito") e escolheu manter a COR DA LOJA nos
   botões e gráficos, em vez do laranja das imagens.

   São duas opções por cima do que já existe, não dois temas novos:
     metal escuro = data-tema="escuro" + data-acabamento="metal"  (herda todo acerto do escuro)
     metal claro  = sem data-tema      + data-acabamento="metal"
   A escolha claro/escuro continua em gn_tema (gn-tema.js, que não muda). O metal mora em
   gn_acabamento. App que ainda não carrega este arquivo mostra o claro ou o escuro de sempre.
   Sem gn_acabamento nenhuma regra daqui vale: quem não escolher não vê diferença na tela.

   O brilho é só degradê de CSS (nenhuma imagem) e fica nos cartões de NÚMERO GRANDE. Lista,
   tabela, aviso e campo usam cor lisa: é onde se lê muito, e no sol o brilho atrapalha.
   Relatório (WhatsApp, PDF, impressão) não leva metal.

   Incluir no <head>, logo depois do gn-tema.js e antes do <style> do app.
   Teste: tests/e2e/e2e_metal_home.js                                                        */
(function (raiz, doc) {
  'use strict';
  var CHAVE = 'gn_acabamento', R = doc.documentElement;
  // Qual app carregou (<script src="gn-metal.js" data-app="lojas">). Sem o atributo: Painel e Home.
  var APP = (doc.currentScript && doc.currentScript.getAttribute('data-app')) || 'home';

  var ESC = ':root[data-tema="escuro"][data-acabamento="metal"]';
  var CLA = ':root:not([data-tema="escuro"])[data-acabamento="metal"]';
  var M = ':root[data-acabamento="metal"]';
  var CONE_ESC = 'conic-gradient(from 20deg at 50% 46%,#434A53 0deg,#2B2F36 28deg,#2E333A 62deg,#4A515B 88deg,#2F343B 118deg,#2A2E34 150deg,#474E58 182deg,#2D3138 214deg,#2B2F36 248deg,#4C545E 280deg,#2D3239 318deg,#434A53 360deg)';
  var CONE_CLA = 'conic-gradient(from 20deg at 50% 46%,#F2F3F5 0deg,#CDD1D6 28deg,#D3D6DB 62deg,#F6F7F8 88deg,#D2D5DA 118deg,#CACED4 150deg,#F3F4F6 182deg,#D0D4D9 214deg,#CDD1D6 248deg,#F7F8F9 280deg,#D1D5DA 318deg,#F2F3F5 360deg)';

  /* Cor escrita à mão no app, como TEXTO, vai para o tom que se lê em cada metal. Fica de fora
     quem tem fundo próprio, ou está dentro de quem tem: ali a cor já foi escolhida pro fundo. */
  var TINTAS = [
    ['--mt-cor-txt', ['var(--cor)']],
    ['--txt-orange', ['var(--gn)']],
    ['--txt-orange', ['#E8580A', '#EA580C', '#F97316', '#C2410C']],
    ['--txt-green', ['#15803d', '#16a34a', '#22c55e', '#059669', '#10b981', '#0f766e', '#047857', '#166534']],
    ['--txt-red', ['#dc2626', '#ef4444', '#f87171', '#b91c1c', '#991b1b', '#c0392b', '#cf222e', '#e85d5d']],
    ['--txt-amber', ['#b45309', '#d97706', '#f59e0b', '#92400e', '#ca8a04']],
    ['--txt-blue', ['#2563eb', '#1d4ed8', '#4f46e5', '#4338ca', '#3b82f6', '#0369a1', '#0e7490', '#0891b2', '#0284c7', '#7c83fd']],
    ['--txt-purple', ['#7c3aed', '#6d28d9', '#8b5cf6', '#a855f7']],
    ['--t3', ['#888', '#888888', '#777', '#6b7280', '#64748b', '#949dac', '#a8afbb', '#9aa0a6', '#666', '#999', '#94a3b8', '#9ca3af']]
  ];
  function rgb(h) {
    if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    return 'rgb(' + [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(', ') + ')';
  }
  function tintas() {
    /* porteiro: só quem tem cor escrita à mão passa pela lista comprida (celular simples agradece) */
    var mao = ':is([style*="olor:#"],[style*="olor: #"],[style*="olor: rgb("])';
    var fundo = '[style*="background:#" i],[style*="background: rgb("],[style*="gradient(" i]';
    return TINTAS.map(function (t) {
      var alvos = [], veus = [];
      function cor(c) { return ['[style^="color:' + c, '[style*=";color:' + c, '[style*=" color:' + c, '[style*=" color: ' + c, '[style^="color: ' + c].map(function (x) { return x + '" i]'; }); }
      t[1].forEach(function (c) {
        alvos = alvos.concat(cor(c));
        if (c[0] !== '#') return;
        /* cor posta pelo JS (el.style.color='#15803d') vira rgb() no atributo */
        alvos.push('[style^="color: ' + rgb(c) + '"]', '[style*="; color: ' + rgb(c) + '"]');
        /* fundo da MESMA cor da letra só pode ser véu transparente ("#dc262614"): a letra troca junto */
        if (c.length === 7) veus.push(':is(' + cor(c).join(',') + ')[style*="background:' + c + '" i]');
      });
      var troca = '{color:var(' + t[0] + ')!important}';
      return M + ' ' + (t[1][0][0] === '#' ? mao : '') + ':is(' + alvos.join(',') + '):not(' + fundo + ',:is(' + fundo + ') *,.hero-ilustra *)' + troca +
        (veus.length ? '\n' + M + ' ' + mao + ':is(' + veus.join(',') + '):not(:is(' + fundo + ') *)' + troca : '');
    }).join('\n');
  }

  var CSS = `
  ${M}{--mt-sulco:repeating-radial-gradient(circle at 50% 46%,rgba(255,255,255,.022) 0 1px,rgba(0,0,0,.02) 1px 2px,transparent 2px 5px);
    --mt-cor-barra:color-mix(in srgb,var(--cor) 45%,#fff)}
  ${ESC}{
    --s0:#15181C;--s1:#1D2025;--s2:#2A2E35;--s3:#30353D;--s4:#363C45;--s5:#434A55;
    --b1:rgba(222,230,240,.13);--b2:rgba(222,230,240,.20);--b3:rgba(222,230,240,.32);
    --t1:#F6F7F9;--t2:#DDE2E9;--t3:#C3CAD4;--t4:#A9B2BF;
    --fill-sutil:rgba(255,255,255,.06);--fill-sutil2:rgba(255,255,255,.11);
    --txt-amber:#FFCB57;--txt-orange:#FFA25C;--txt-red:#FFB9B9;--txt-blue:#B3CAFF;--txt-green:#7FEDB3;--txt-purple:#D8C0FF;
    --chrome-bg:#1D2025;--chrome-bg2:#1D2025;--chrome-btn:#343A43;--hero-mix:#2A2E35;--hero-mix2:#30353D;
    --mt-fundo:linear-gradient(165deg,#30353C 0%,#1E2126 45%,#17191D 100%);
    --mt-cone:${CONE_ESC};--mt-borda:#6A727D;--mt-cor-txt:var(--mt-cor-barra);
    --mt-sobe:inset 0 1px 0 rgba(255,255,255,.34),inset 0 -1px 0 rgba(0,0,0,.35),0 3px 8px rgba(0,0,0,.42);
    --mt-liso:inset 0 1px 0 rgba(255,255,255,.13),0 2px 5px rgba(0,0,0,.32)}
  ${CLA}{
    --s0:#BFC4CB;--s1:#CBCFD5;--s2:#E9EBEE;--s3:#F1F2F4;--s4:#DBDEE3;--s5:#C4C9D0;
    --b1:rgba(28,34,44,.16);--b2:rgba(28,34,44,.24);--b3:rgba(28,34,44,.38);
    --t1:#14171C;--t2:#2B313A;--t3:#3E454F;--t4:#444B56;
    --fill-sutil:rgba(20,26,36,.06);--fill-sutil2:rgba(20,26,36,.13);
    --txt-amber:#713600;--txt-orange:#8A3300;--txt-red:#8C1212;--txt-blue:#17358F;--txt-green:#0A5226;--txt-purple:#4A1D9A;
    --chrome-bg:#D5D8DD;--chrome-bg2:#D5D8DD;--chrome-btn:#F1F2F4;--hero-mix:#E9EBEE;--hero-mix2:#F1F2F4;
    --mt-fundo:linear-gradient(165deg,#D9DCE1 0%,#C6CAD0 50%,#B6BBC3 100%);
    --mt-cone:${CONE_CLA};--mt-borda:#A3A9B2;--mt-cor-txt:color-mix(in srgb,var(--cor) 45%,#000);
    --mt-sobe:inset 0 0 0 1px rgba(255,255,255,.75),0 2px 6px rgba(30,38,50,.28);
    --mt-liso:inset 0 1px 0 #FFF,0 1px 4px rgba(30,38,50,.2)}
  ${M} body{background:var(--s1) var(--mt-fundo) no-repeat;background-size:100% 100vh}

  /* brilho: só onde há número grande */
  ${M} :is(.home-tile,.vg-kpi),${M} body.pc-on :is(.vg-loja,.vg-loja:first-child){
    background:var(--mt-sulco),var(--mt-cone)!important;border:1px solid var(--mt-borda)!important;box-shadow:var(--mt-sobe)!important}
  ${M} .kpi-tile{background:var(--mt-sulco),var(--mt-cone);border-top-color:var(--mt-borda);border-right-color:var(--mt-borda);border-bottom-color:var(--mt-borda);box-shadow:var(--mt-sobe)}
  ${M} .kpi-tile :is(.kpi-tile-lbl,.kpi-tile-sub){color:var(--t3)}
  ${M} .hero{border:1px solid var(--mt-borda);box-shadow:var(--mt-sobe)}
  ${M} .hero:not(.hero-maglia) .hero-bg{background:linear-gradient(105deg,color-mix(in srgb,var(--cor) 34%,transparent),transparent 34%),var(--mt-sulco),var(--mt-cone)}
  ${M} .hero-blob{display:none}
  ${M} :is(.hero-date,.hero-sub){color:var(--t2)}

  /* liso: cartão de lista, tabela e gráfico */
  ${M} :is(.vg-card,#pc-vendas,#pc-vendas.on){border-color:var(--mt-borda)!important;box-shadow:var(--mt-liso)!important}
  ${M} body.pc-on .vg-p-lojas > .vg-card{box-shadow:none!important}
  ${M} ::placeholder{color:var(--t3);opacity:1}

  /* menu de baixo e coluna do computador: escuros nos dois metais, como na imagem */
  ${M} :is(#hb-menu,#pa-menu,#sidebar-nav){
    --s1:#1D2025;--s2:#2A2E35;--s4:#363C45;--b1:rgba(222,230,240,.13);--b2:rgba(222,230,240,.2);--b3:rgba(222,230,240,.32);
    --t1:#F6F7F9;--t2:#DDE2E9;--t3:#C3CAD4;--t4:#A9B2BF;--fill-sutil:rgba(255,255,255,.06);
    background:linear-gradient(180deg,#32373F,#22262C)!important;color:var(--t2)}
  ${M} #sidebar-nav{background:linear-gradient(90deg,#22262C,#2B3037)!important;border-right:1px solid #565E69!important}
  @media (max-width:767px){
    ${M} :is(#hb-menu,#pa-menu){left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom,0px));padding-bottom:8px;border:1px solid #6A727D;border-radius:28px;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45);backdrop-filter:none;-webkit-backdrop-filter:none}
  }
  ${M} :is(#hb-menu,#pa-menu) button.on{color:var(--mt-cor-barra)}
  ${M} :is(#hb-menu,#pa-menu) button.on b{background:color-mix(in srgb,var(--cor) 34%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--cor) 70%,#fff)}
  ${M} :is(#hb-menu,#pa-menu,.pc-acoes) i{background:#C81E1E}
  ${M} #sidebar-nav .sbn-gn{color:var(--mt-cor-barra)}
  ${ESC} .hdr-gn{color:var(--mt-cor-txt)}
  ${CLA} .hdr-gn{color:color-mix(in srgb,var(--cor) 62%,#000)}
  ${ESC} #hb-anel circle + circle{stroke:color-mix(in srgb,var(--cor) 70%,#fff)}
  ${M} .ts-lbl{color:var(--t3)}
  /* o t4 dos metais é cor de letra; como fundo (dia do calendário, chip) o texto sumia em cima */
  ${M} [style*="background:var(--t4)"]{background-color:var(--s5)!important}
  ${tintas()}

  /* escolha do tom (não depende do metal estar ligado) */
  #gn-tons{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}
  #gn-tons > div{width:100%;max-width:520px;max-height:92vh;overflow-y:auto;background:var(--s2);color:var(--t1);border:1px solid var(--b2);border-radius:24px 24px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom,0px));box-sizing:border-box}
  #gn-tons h2{margin:0 0 4px;font-size:19px;font-weight:800;line-height:1.2}
  #gn-tons p{margin:0 0 14px;font-size:14px;line-height:1.35;color:var(--t2)}
  #gn-tons .op{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  #gn-tons button{font-family:inherit;cursor:pointer;color:var(--t1);background:var(--s1);border:2px solid var(--b2);border-radius:18px;min-height:46px}
  #gn-tons .op button{padding:8px 8px 11px;font-size:15px;font-weight:700;line-height:1.2}
  #gn-tons .op button[aria-checked="true"]{border-color:var(--t1)}
  #gn-tons .op button[aria-checked="true"] b::before{content:'✓ '}
  #gn-tons .op i{display:block;height:56px;border-radius:11px;margin-bottom:9px;border:1px solid rgba(127,127,127,.5)}
  #gn-tons .op b{font-weight:700}
  #gn-tons .fecha{width:100%;margin-top:12px;font-size:15px;font-weight:700;background:none}
  #gn-tons button:focus-visible{outline:3px solid var(--t1);outline-offset:2px}
  @media (min-width:768px){#gn-tons{align-items:center}#gn-tons > div{border-radius:24px}}
  `;
  /* UMA COR SÓ (Tiago, 31/12/2026: "todos os botões na mesma cor, exemplo laranja, ou a cor da loja. Digo os números também").
     data-destaque = laranja | loja, guardado em gn_destaque; só vale no metal, e sem ele nada muda.
     --txt-orange não muda: letra laranja também é aviso ("no meio"); o que é marca usa --mt-marca.
     Número ou aviso em vermelho/verde/âmbar fica como está: é ele que diz ruim, bom ou pendente. Botão de apagar também. */
  var D = M + '[data-destaque]', DL = M + '[data-destaque="laranja"]', DJ = M + '[data-destaque="loja"]';
  var TELA = ' :is(#home-screen,#header,#content,#ljc-lado,#sidebar-nav,#ljc-abas) ';
  var FORA = ':not(:where(.flow-btn,.loja-btn,.pi-acomp,.pi-qual,.sc-det-btn,.sc-det-todos,.vg-rec,#hb-menu button,#pa-menu button,#ljm-menu button,[onclick*="exclu" i],[onclick*="remov" i],[onclick*="apag" i],[onclick*="delet" i],[onclick^="trocarRegiaoPedido"],[onclick^="marcarCarneObrigatoria"],[onclick^="alternarBloqueioHortifruti"],[style*="background:rgba(255,255,255,."],:is([style*="background:#"],[style*="gradient("]):not(button,.section) button))';
  /* LUZ em volta do botão cheio. Pedido do Tiago (01/01/2027), com a foto do "+ Adicionar" do Check-list: "parece ter um tom
     florescente nas bordas, é possível fazer esse efeito onde tem?". Só nos metais, na cor do próprio botão; com uma cor só, na cor dela.
     Ganha luz: ação principal e escolha marcada. Não ganha: apagar, bloquear, aviso, o + e o − de lista (são dezenas na tela) e
     botão em fila que corre para o lado (a borda da fila cortaria a luz; a suíte mede). Botão em relevo guarda o degrau de baixo. */
  var HALO = '0 2px 14px color-mix(in srgb,var(--luz) var(--mt-luz),transparent)';
  var BT = M + ' :is(button,a):where(:not(:disabled):not(.sidebar-link))';
  var LUZ = `
  ${ESC} body{--mt-luz:62%}
  ${CLA} body{--mt-luz:55%}
  ${BT}{--luz:var(--dq,${APP === 'rh' ? 'var(--accent,#1F6FEB)' : '#E8580A'})}
  ${BT}:is(.btn-primary,${APP === 'caixa' ? '.btn-pri,.btn-ok:not([onclick*="xcluir"]),.turno-op.sel,' : ''}.btn-add,.btn-orange,.btn-salvar-forn,.btn-sm.pri,.form-btn.pri,.fab,.btn-save,.chip.sel:not(.filtro-row > *,.chips-wrap > *),.loja-btn.on,
    [style*="background:var(--gn)"],[style*="background:#E8580A" i],[style*="background: rgb(232, 88, 10)"],[style*="background:#C2470A" i],${APP === 'rh' ? '[style*="background:var(--accent,"],' : ''}[style*="background:var(--bl)"][onclick*="auditoria" i]),
  ${M} :is(#cpc-abas,#ljc-abas,#gjc-abas,#pdc-abas,#rhc-abas,#mnm-topo,#pdm-grupo) button.on,
  ${M} .ce-partes button[aria-pressed="true"]{box-shadow:${HALO}!important}
  ${BT}:is([style*="background: var(--laranja)"],#av-det-novo,#inl-novo){box-shadow:0 3px 0 color-mix(in srgb,var(--luz) 70%,#000),${HALO}!important}
  /* cor própria: a luz é a dela; com uma cor só, o botão que mudou de cor leva a luz junto */
  ${M} :is(button,a):is(.btn-wha,.wpp-btn,.btn-success,[style*="#25D366" i],[style*="background:#059669" i],[style*="135deg,#059669" i],[style*="background:#15803D" i],[style*="background:#128c7e" i],[style*="background:var(--zap"]){--luz:#16A34A}
  ${M} :is(button,a):is(.btn-bk:not([style*="#15803D"]),[style*="background:#3b82f6" i],[style*="135deg,#1d4ed8" i],[style*="background:var(--bl)"]){--luz:#2563EB}
  ${M} :is(button,a)[style*="#7c3aed" i]{--luz:#7C3AED}
  ${M} :is(button,a):is([style*="background:#c0392b" i],[style*="background:var(--pdf"]){--luz:#C0392B}
  ${D} :is(.btn-wha,.btn-save),${D} #app button[style*="background:#059669" i],${D}${TELA}button${FORA}:is([style*="background:#"],[style*="gradient("]){--luz:var(--dq)!important}
  ${M} body:not(.rhc-on) :is(button,a):where(:not(:disabled)):is(.btn-wha,.wpp-btn,.btn-success,[style*="background:#25D366" i],[style*="background:#059669" i],[style*="135deg,#059669" i],[style*="background:#15803D" i],[style*="background:#128c7e" i],[style*="background:#3b82f6" i],[style*="background:#c0392b" i],[style*="135deg,#1d4ed8" i],[style*="135deg,#7c3aed" i],[style*="background:#7c3aed" i],[style*="135deg,#b45309" i]){box-shadow:${HALO}!important}
  `;
  /* DETALHES IGUAIS EM TODOS OS APPS (Tiago, 01/01/2027: "fazer uma revisão neles e ver onde mais pode se aplicar"). Só cor, só nos metais.
     1 etiqueta: o que pede ação fica em cor viva e cheia (vermelho: urgente, vencido, falta; amarelo: pendente; azul: em andamento).
       O que já está resolvido fica suave, para o olho ir só no que falta.   2 situação da escala: a mesma cor do Check-list no RH e nas Gorjetas.
     3 escolhido: mesma marca em toda fila e menu.   4 aviso claro no metal escuro: fundo escuro com a borda viva.   5 WhatsApp: verde cheio. */
  function cheia(c, t) { return '{background:' + c + '!important;border-color:' + c + '!important;color:' + (t || '#FFF') + '!important}'; }
  var VM = cheia('#D21F1F'), AM = cheia('#F2B705', '#14171C'), AZ = cheia('#0B6FB8'), RX = cheia('#6D45D9'), VE = cheia('#15803D'), LA = cheia('#B4450A'), VI = cheia('#8E1540'), RS = cheia('#B8246F'), OL = cheia('#5F7300'), MR = cheia('#7C4A21');
  var WPP = `
  ${M} body button[style*="rgba(37,211,102"]:not([style*="width:2"],[style*="width:3"],[style*="background:none"],[style*="background:transparent"],#_):not(#_),${M} body button[onclick*="Wpp"][style*="background:var(--green-bg)"]:not(#_):not(#_){--luz:var(--dq,#16A34A);
    background:var(--dq-cheio,#15803D)!important;border-color:transparent!important;color:var(--dq-sobre,#FFF)!important;box-shadow:${HALO}!important}`;
  var AVISO_ESC = function (c) { return '{background:color-mix(in srgb,' + c + ' 20%,#22262C)!important;border:1px solid color-mix(in srgb,' + c + ' 70%,transparent)!important;border-left:5px solid ' + c + '!important;color:#F6F7F9!important}'; };
  var DETALHES = {
    manutencao: `
  ${M} body .bstatus.pendente:not(#_)${AM}
  ${M} body .bstatus.andamento:not(#_)${AZ}
  ${M} body .bstatus[style*="#DC2626"]:not(#_)${VM}
  ${M} body .bstatus[style*="#C2410C"]:not(#_)${LA}
  ${M} body .bstatus[style*="#D97706"]:not(#_)${AM}
  ${M} body .loja-group-count:not(#_)${AM}
  ${ESC} .bstatus.resolvido{background:color-mix(in srgb,#22C55E 20%,var(--card))!important;color:#7FEDB3!important}
  ${M} .chip.loja-chip.sel{background:var(--laranja);border-color:var(--laranja);color:var(--dq-sobre,#FFF)!important}
  ${ESC} :is(.alert-banner,.pend-badge)${AVISO_ESC('#EF4444')}
  ${ESC} .pend-badge :is(.pn,.pt),${ESC} .alert-banner :is(span,div,button){color:#F6F7F9!important}`,
    rh: `
  ${M} body .badge-err${VM}
  ${M} body .badge-warn${AM}
  ${M} body :is(.day-pill.day-P,.day-pill[title^="HORISTA"],.day-pill[title^="JOVEM"])${VE}
  ${M} body .day-pill[title^="MEIO TURNO"]${OL}
  ${M} body .day-pill[title^="FOLGA"]${AZ}
  ${M} body :is(.day-pill[title^="FÉRIAS"],.badge-info[style*="font-size:8px"])${AM}
  ${M} body .day-pill[title^="BANCO"]${RX}
  ${M} body .day-pill[title^="FALTA"]${VM}
  ${M} body :is(.day-pill[title^="ATESTADO"],.badge-warn[style*="font-size:8px"]:not(:where(.badge-info)))${LA}
  ${M} body .day-pill[title^="SUSPENS"]${VI}
  ${M} body .day-pill[title^="JUSTIF"]${RS}
  ${M} body .day-pill[title^="AFAST"]${MR}
  ${M} #content [style*="color:#eab308"]{color:var(--txt-orange)!important}
  ${M} body:has(.nav-btn[data-tab="ferias"].ativo) #content [style*="color:var(--teal)"]{color:var(--txt-amber)!important}
  ${M} .nav-btn.ativo::before{display:none}
  ${M} .nav-btn .nav-icon{padding:3px 13px;margin:-3px 0;border-radius:999px}
  ${M} .nav-btn.ativo .nav-icon{background:color-mix(in srgb,var(--dq,#1F6FEB) 36%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dq,#1F6FEB) 70%,#FFF)}`,
    pedidos: `
  ${M} body :is(.badge-r,.chip-rascunho,.s-aguardando,.s-div)${AM}
  ${M} body .s-cancel${VM}
  ${M} body :is(.badge-e,.chip-enviado,.s-devolvido)${RX}
  ${ESC} body:not(.pdc-on) #hc-faixas .hc-faixa${AVISO_ESC('#F2B705')}
  ${ESC} body:not(.pdc-on) #hc-faixas .hc-faixa > span{color:#F6F7F9!important}
  ${ESC} body:not(.pdc-on) #hc-faixas .hc-faixa button{background:#22262C!important;border-color:#F2B705!important;color:#F6F7F9!important}
  ${M} body :is(#content,#modal-box) span[style*="background:rgba(239,68,68,.15);color:#1A1D23"]:not(#_)${VM}
  ${M} body :is(#content,#modal-box) span[style*="background:rgba(251,191,36,.15);color:#1A1D23"]:not(#_)${AM}`,
    lojas: `
  ${M} #content span[style*="color:#D97706;background:#D9770622"]${AM}
  ${M} #content span[style*="color:#7C3AED;background:#7C3AED22"]${RX}`,
    usuarios: `
  ${M} .badge-off${VM}`,
    caixa: `
  ${M} .hs-warn${AM} ${M} #consultaChip:not(#_)${AM} ${M} body #cxm-falta button em${AM}
  ${M} .chip.dia${VE} ${M} .chip.noite${AZ}
  ${ESC} :is(.hs-ok,.btn-checklist){background:color-mix(in srgb,#22C55E 20%,var(--graf2));color:#7FEDB3} ${ESC} .btn-checklist{border-color:color-mix(in srgb,#22C55E 55%,transparent)}
  ${ESC} #hdrTotal{background:color-mix(in srgb,#22C55E 20%,var(--graf2))!important;border-color:color-mix(in srgb,#22C55E 55%,transparent)!important;color:#7FEDB3!important}
  ${ESC} :is(#consultaBanner,#app [style*="background:#FEF3C7"]:not(span))${AVISO_ESC('#F2B705')}
  ${ESC} :is(#offline-banner,#app [style*="background:#FEE2E2"],.guia-callout.danger)${AVISO_ESC('#EF4444')}
  ${ESC} :is(#app [style*="background:#DCFCE7"]:not(span),.guia-callout.tip)${AVISO_ESC('#22C55E')} ${ESC} .guia-callout.warn${AVISO_ESC('#F2B705')}
  ${ESC} #app :is([style*="background:#FEF3C7"],[style*="background:#FEE2E2"],[style*="background:#DCFCE7"]) :not(button){color:#F6F7F9!important}
  ${ESC} #app [style*="background:#FEE2E2"] button{color:#FFB9B9!important;border-color:#EF4444!important}
  /* enviar o resumo é verde em todo app; no computador os outros três relatórios seguem neutros */
  ${M} #btnWhats:not(#_):not(#_){--luz:var(--dq,#16A34A);background:var(--dq-cheio,#15803D)!important;border-color:transparent!important;color:var(--dq-sobre,#FFF)!important;box-shadow:${HALO}!important}
  ${M} body.cxc-on #cxc-g-rel > #btnPDF{box-shadow:var(--sobe)!important}
  ${M} body.cxc-on :is(.hdr-btns > #btnSalvarTudo,#btnFechar:not(:disabled)){--luz:var(--dq,#E8580A);box-shadow:${HALO}!important}
  ${M} .btn-add[style*="--ouro"]{--luz:var(--dq,#C98A00)}
  ${D} .btn-add[style*="--ouro"]{background:var(--dq-cheio)!important}`,
    gorjetas: `
  ${M} #content span[style*="background:var(--rd-bg);color:var(--rd2);border-radius:20px"]${VM}`,
    avaliacoes: `
  ${M} .av-nav button{border-top-color:transparent!important}
  ${M} .av-nav button > span{padding:4px 17px;margin:-4px 0;border-radius:999px}
  ${M} .av-nav button[style*="font-weight: 700"] > span{background:color-mix(in srgb,var(--dq,#E8580A) 34%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dq,#E8580A) 70%,#FFF)}`,
    inventario: `
  ${M} .bot-tab.sel::before{display:none}
  ${M} .bot-tab .ti{padding:3px 13px;margin:-3px 0;border-radius:999px}
  ${M} .bot-tab.sel .ti{background:color-mix(in srgb,var(--dq,#E8580A) 34%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dq,#E8580A) 70%,#FFF)}`
  };
  /* card de loja do Painel (Faturamento): a mesma luz, na cor da loja. Loja sem dados e loja fora da seleção do relatório ficam sem luz;
     a selecionada guarda o contorno amarelo dela. Cor escura de loja clareia um pouco no metal escuro, senão a luz não aparece. */
  LUZ += `
  ${M} .store-card.has-data{--luz:var(--gi-cor)}
  ${ESC} .store-card.has-data{--luz:color-mix(in srgb,var(--gi-cor) 78%,#FFF)}
  @supports (color:oklch(from red l c h)){ ${ESC} .store-card.has-data{--luz:oklch(from var(--gi-cor) max(l,.63) max(c,.15) h)} }
  ${M} .store-card.has-data:not([style*="opacity:"],[style*="box-shadow"]){border-color:var(--luz)!important;
    box-shadow:0 0 4px color-mix(in srgb,var(--luz) 60%,transparent),0 0 15px color-mix(in srgb,var(--luz) var(--mt-luz),transparent)}`;
  var UMA_COR = `
  ${DL} body{--cor:#E8580A;--dq:#E8580A;--dq-cheio:#C24704;--dq-sobre:#FFF}
  ${ESC}[data-destaque="laranja"] body{--dq-txt:#FF9F66}
  ${CLA}[data-destaque="laranja"] body{--dq-txt:#983502}
  ${DJ} body{--dq:var(--cor-loja,var(--cor));--dq-cheio:color-mix(in srgb,var(--dq) 62%,#000);--dq-sobre:#FFF}
  ${ESC}[data-destaque="loja"] body{--dq-txt:color-mix(in srgb,var(--dq) 45%,#FFF)}
  ${CLA}[data-destaque="loja"] body{--dq-txt:color-mix(in srgb,var(--dq) 45%,#000)}
  @supports (color:oklch(from red l c h)){
    ${DJ} body{--dq-cheio:oklch(from var(--dq) min(l,.54 + clamp(0,(l - .62) * 1000,1)) c h);--dq-sobre:oklch(from var(--dq) clamp(0,(.62 - l) * 1000,1) 0 0)}
    ${ESC}[data-destaque="loja"] body{--dq-txt:oklch(from var(--dq) max(l,.8) min(c,.14) h)}
    ${CLA}[data-destaque="loja"] body{--dq-txt:oklch(from var(--dq) min(l,.4) c h)}
  }
  ${D} body{--mt-cor-barra:var(--dq-txt);--mt-cor-txt:var(--dq-txt);--mt-marca:var(--dq-txt)}
  /* menu de baixo e coluna do computador são escuros nos dois metais: ali a cor é a clara */
  ${DL} :is(#hb-menu,#pa-menu,#ljm-menu,#ljc-col,#sidebar-nav){--dq-txt:#FF9F66;--mt-cor-barra:#FF9F66;--mt-marca:#FF9F66}
  ${DJ} :is(#hb-menu,#pa-menu,#ljm-menu,#ljc-col,#sidebar-nav){--dq-txt:color-mix(in srgb,var(--dq) 40%,#FFF);--mt-cor-barra:var(--dq-txt);--mt-marca:var(--dq-txt)}
  ${D} :is(#hb-menu,#pa-menu,#ljm-menu) button.on{color:var(--mt-cor-barra)}

  /* botão com cor própria: a mesma cor, em véu */
  ${D}${TELA}button${FORA}:is([style*="background:rgba("],[style*="background: rgba("],[class~="btn-inc"]){
    background:color-mix(in srgb,var(--dq) 20%,var(--s2))!important;border-color:color-mix(in srgb,var(--dq) 60%,transparent)!important;color:var(--dq-txt)!important}
  /* botão neutro: cinza do metal com o contorno da cor */
  ${D}${TELA}button${FORA}:is(.hdr-chave,.hdr-sair,.hero-sel-btn,.period-arrow,.let-fixa,[style*="background:var(--fill-sutil"],[style*="background:var(--s2)"],[data-pc],[title^="Sair"],[data-botao-tema]){
    box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dq) 55%,transparent);color:var(--dq-txt)!important}
  ${D} #header button[style*="background:none"]{border-radius:10px!important}
  /* botão cheio: escolhido agora, ou a ação principal */
  ${D}${TELA}button${FORA}:is(.on,.active,.btn-plus-amber,.btn-plus-blue,.btn-plus-green,[style*="background:#"],[style*="background: rgb("],[style*="gradient("]):not([style*="background:rgba("]){
    background:var(--dq-cheio)!important;border-color:var(--dq-cheio)!important;color:var(--dq-sobre)!important;box-shadow:none}

  /* números: só os que não estão em cor de aviso */
  ${D} :is(.vg-kpi .v:not(.ruim):not(.bom),.home-tile > div[style*="color:var(--t1)"],.kpi-tile-val:not([style*="--txt-"]):not([style*="color:#"]),.stat-num:not([style*="#B91C1C"]),.count-badge){color:var(--dq-txt)!important}
  ${D} .kpi-tile:not([style*="border-left-color"]){border-left-color:var(--dq)}
  ${D} .hero > div:nth-child(2) ~ .stats-grid .stat-num[style*="#fff"]{color:var(--dq-txt)!important}
  ${D} body.ljc-on #content .stat-num:not([style*="#B91C1C"]){color:var(--dq-txt)!important}
  ${D} #ljc-col button.on{background:color-mix(in srgb,var(--dq) 30%,var(--s2));border-color:color-mix(in srgb,var(--dq) 65%,transparent)}

  /* Lojas: setas da semana, passo do fluxo, risco do topo e item do menu trazem o laranja escrito na folha */
  ${D} :is(#btnPrev,#btnNext,.flow-num:not(.done):not([style])){background:color-mix(in srgb,var(--dq) 20%,var(--s2));border-color:color-mix(in srgb,var(--dq) 55%,transparent);color:var(--dq-txt)}
  ${D} #header{border-bottom-color:var(--dq)}
  ${D} #ljm-menu button.on b{background:color-mix(in srgb,var(--dq) 34%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dq) 70%,#FFF)}

  #gn-tons .cor{display:none}
  ${M} #gn-tons .cor{display:block;margin-top:14px}
  #gn-tons .cor h3{margin:0 0 8px;font-size:15px;font-weight:800;line-height:1.2}
  #gn-tons .cor .op{grid-template-columns:repeat(3,minmax(0,1fr))}
  #gn-tons .cor .op i{height:26px;border-radius:999px}
  #gn-tons .cor .op button{padding:8px 6px 10px;font-size:14px}
  `;

  // Regras que só um app usa: entram só nele.
  var SO_DO_APP = { lojas: `
  /* Lojas não tem --cor: o destaque dele é o laranja de --gn; a cor da loja já vem escrita no topo e na semana */
  ${M}{--cor:var(--gn)}
  ${ESC}{--mt-fundo:none}
  ${CLA}{--mt-fundo:none}
  ${M} :is(#calcTotalVal,#btnPrev,#btnNext,.week-range,#selLoja,.nav-btn.active,.flow-num:not(.done),.count-badge){color:var(--mt-marca,var(--txt-orange))}
  ${M} #weekBox .week-range{color:var(--mt-marca,var(--txt-orange));opacity:1}
  ${M} .guia-ui{color:var(--mt-marca,var(--txt-orange))}
  ${M} :is(.inp-full,.search-inp)::placeholder{color:var(--t3)}

  /* topo da loja: metal com a cor dela entrando pela esquerda */
  ${M} .hero{position:relative;isolation:isolate;overflow:hidden}
  ${M} .hero::before{content:'';position:absolute;inset:0;z-index:-1;background:var(--mt-sulco),var(--mt-cone);
    -webkit-mask:linear-gradient(105deg,rgba(0,0,0,.7),#000 42%);mask:linear-gradient(105deg,rgba(0,0,0,.7),#000 42%)}
  ${M} .hero > div:not(.stats-grid){color:var(--t1)!important;-webkit-text-fill-color:var(--t1);text-shadow:none!important}
  ${M} .stat-num{color:var(--t1)!important}
  ${M} .stat-num[style*="#B91C1C"]{color:var(--txt-red)!important}
  ${M} .stat-lbl{color:var(--t2)}
  ${M} .stat-box{background:var(--fill-sutil);border-color:var(--mt-borda)}
  ${M} body.ljc-on #content .hero{border:0;box-shadow:none;overflow:visible}
  ${M} body.ljc-on #content .hero::before{display:none}
  ${M} body.ljc-on #content .stat-box{background:var(--mt-sulco),var(--mt-cone);border-color:var(--mt-borda);box-shadow:var(--mt-sobe)}

  /* liso: cartões de lista */
  ${M} :is(.card,.flow-btn:not(.done),.loja-btn,.ep-grupo,.guia-acc,.guia-intro),${M} #cancelRedeCard > div{background:var(--s2)!important;border-color:var(--mt-borda)!important;box-shadow:var(--mt-liso)}
  ${M} :is(.inp-num,.inp-full,.search-wrap){border-color:var(--b2)}

  /* menu de baixo e coluna: escuros nos dois metais, como no Painel e na Home */
  ${M} :is(#ljm-menu,#ljc-col){--s1:#1D2025;--s2:#2A2E35;--s4:#363C45;--b1:rgba(222,230,240,.13);--b2:rgba(222,230,240,.2);--b3:rgba(222,230,240,.32);
    --t1:#F6F7F9;--t2:#DDE2E9;--t3:#C3CAD4;background:linear-gradient(180deg,#32373F,#22262C)!important}
  ${M} body.ljc-on #ljc-col{background:linear-gradient(90deg,#22262C,#2B3037)!important;border-right-color:#565E69}
  @media (max-width:767px){
    ${M} body.ljm-on #ljm-menu{left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));padding-bottom:8px;border:1px solid #6A727D;border-radius:28px;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45)}
    ${M} body.ljm-on #content{padding-bottom:calc(108px + env(safe-area-inset-bottom,0px))}
    ${M} body.ljm-on #gn-vendahist-faixa{bottom:calc(92px + env(safe-area-inset-bottom,0px))!important}
    ${M} body.ljm-on #gn-deploy-update-banner{bottom:calc(98px + env(safe-area-inset-bottom,0px))!important}
  }
  `, checklist: `
  /* Check-list: o destaque é o laranja de --gn, como no Lojas */
  ${M}{--cor:var(--gn)}
  ${ESC}{--mt-fundo:none;--sombra:rgba(0,0,0,.45)}
  ${CLA}{--mt-fundo:none;--green:#0F6B34;--yellow:#7A4B00;--red:#A51717;--blue:#1F45A8;--purple:#5B21B6}
  ${ESC} .app-header,${CLA} .app-header{background:var(--chrome-bg)}
  ${M} :is(.t-gn,.semana-tag,.tab-btn.active:not(.grp-op):not(.grp-ges),.tabs-collapsed-bar,.guia-ui,.badge-gn,.btn-secondary:hover){color:var(--mt-marca,var(--txt-orange))}

  /* botão claro escrito à mão (abas de Carnes, + Add): ficava branco no metal escuro */
  ${M} #app button:is([style*="background: rgb(235, 238, 242)"],[style*="background:#F7F1E9"]){background:var(--s2)!important;color:var(--t1)!important;border-color:var(--b3)!important}

  ${M} #app .btn-primary{color:#FFF}   /* letra igual à dos outros botões laranja; com uma cor só, vale a regra dela */
  /* liso: cartões e itens da rotina (cartão dentro de grupo fica como é: o grupo já é o cartão) */
  ${M} :is(.card:not(:where(.dados-grupo .card)),.dados-grupo,.cpc-vez),${M} #clm-grade button{background:var(--s2);border-color:var(--mt-borda);box-shadow:var(--mt-liso)}
  ${M} body.cpc-on .check-row:not(.naoconf):not(.cpc-da-vez):not(.done){background:var(--s2);border-color:var(--b2)!important}

  /* brilho: os números do dia */
  ${M} body :is(.dados-hoje,.dados-prog),${M} body.cpc-on :is(.dados-hoje,#checklist-summary > div){background:var(--mt-sulco),var(--mt-cone);border-color:var(--mt-borda);box-shadow:var(--mt-sobe)}
  ${M} body.cpc-on .dados-prog{background:none;box-shadow:none}
  ${M} .dados-hoje-item{background:color-mix(in srgb,var(--s2) 62%,transparent);border-color:var(--b2)}

  /* quadrinho do dia da escala: cor viva e cheia, como a do laranja (Tiago, 01/01/2027). Uma cor por situação, a mesma na Equipe, na Escala e na
     ficha: verde trabalha (meio turno, verde-oliva), azul folga, dourado férias, vermelho falta, laranja atestado, vinho suspensão. */
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x){color:#FFF}
  ${M} body :is(.ce-st i:not(.f,.x),.es-7 i.p,.p3-r i.p){color:#FFF;background:#15803D}
  ${M} body :is(.ce-st,.es-7,.p3-r) i.f{background:#0B6FB8}
  ${M} body :is(.ce-st,.es-7,.p3-r) i.x{background:#D21F1F}
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)[title$="Meio turno"]{background:#5F7300}
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)[title$="Férias"]{background:#F2B705;color:#14171C}
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)[title$="Banco de horas"]{background:#6D45D9}
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)[title$="Justificativa"]{background:#B8246F}
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)[title$="Afastamento"]{background:#7C4A21}
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)[title$="Não trabalhado"]{background:#5A6472}
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)[title$="Atestado"]{background:#B4450A}
  ${M} body :is(.ce-st,.es-7,.p3-r) i:is(.p,.f,.x)[title$="Suspensão"]{background:#8E1540}
  ${M} body .dia-sel:is([data-s="PRESENTE"],[data-s="HORISTA"],[data-s="JOVEM APRENDIZ"]){background:#15803D;border-color:#15803D;color:#FFF}
  ${M} body .dia-sel:is([data-s="MEIO TURNO"]){background:#5F7300;border-color:#5F7300;color:#FFF}
  ${M} body .dia-sel:is([data-s="FOLGA"]){background:#0B6FB8;border-color:#0B6FB8;color:#FFF}
  ${M} body .dia-sel:is([data-s="FÉRIAS"]){background:#F2B705;border-color:#F2B705;color:#14171C}
  ${M} body .dia-sel:is([data-s="BANCO DE HORAS"]){background:#6D45D9;border-color:#6D45D9;color:#FFF}
  ${M} body .dia-sel:is([data-s="JUSTIFICATIVA"]){background:#B8246F;border-color:#B8246F;color:#FFF}
  ${M} body .dia-sel:is([data-s="AFASTAMENTO"]){background:#7C4A21;border-color:#7C4A21;color:#FFF}
  ${M} body .dia-sel:is([data-s="NÃO TRABALHADO"]){background:#5A6472;border-color:#5A6472;color:#FFF}
  ${M} body .dia-sel:is([data-s="FALTA"]){background:#D21F1F;border-color:#D21F1F;color:#FFF}
  ${M} body .dia-sel:is([data-s="ATESTADO"]){background:#B4450A;border-color:#B4450A;color:#FFF}
  ${M} body .dia-sel:is([data-s="SUSPENSÃO"]){background:#8E1540;border-color:#8E1540;color:#FFF}
  ${M} body :is(.ce-st,.es-7,.p3-r) i.hj{box-shadow:inset 0 0 0 2px #FFF,0 0 0 1.5px var(--t1)}
  /* menu de baixo e coluna: escuros nos dois metais */
  ${M} :is(#clm-menu,#sidebar-nav){--blue:#9DBBFF;--purple:#D3B1FF;--green:#7FEDB3;--red:#FFB9B9;--yellow:#FFCB57;--gn:#FF7A33;--s1:#1D2025;--s2:#2A2E35;--s4:#363C45;--b1:rgba(222,230,240,.13);--b2:rgba(222,230,240,.2);--b3:rgba(222,230,240,.32);
    --t1:#F6F7F9;--t2:#DDE2E9;--t3:#C3CAD4;--t4:#A9B2BF}
  @media (max-width:767px){
    ${M} body.clm-on .clm-menu{left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));padding-bottom:8px;border:1px solid #6A727D;border-radius:28px;background:linear-gradient(180deg,#32373F,#22262C);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45)}
    ${M} .clm-menu button i{background:#C81E1E}
    ${M} body.clm-on #clm-espaco{margin-bottom:12px}
  }

  /* uma cor só: aqui quase todo botão cheio já usa --gn. Problema, Não conforme, grade da Escala e tipo de ausência ficam com a cor deles */
  ${D} body{--gn:var(--dq-cheio);--gn-color:var(--dq-cheio)}
  ${D} body.cpc-on{--forte:var(--dq-cheio)}
  ${D} #app button:is([style*="background: rgb(232, 88, 10)"],[style*="background:#"]:not([style*="background:#F7F1E9"],[style*="#dc2626" i],[style*="#7f1d1d" i],[style*="#450a0a" i],[style*="#ef4444" i],[style*="#163d24" i],[style*="background:#3a3a3a"],[style*="background:#1c1c3a"]),[style*="background:linear-gradient("]){background:var(--dq-cheio)!important;color:var(--dq-sobre)!important}
  ${D} .dados-data-linha input[type=date]{border-color:var(--dq)}
  ${D} :is(#clm-menu,#sidebar-nav){--gn:var(--dq);--dq-txt:color-mix(in srgb,var(--dq) 40%,#FFF);--mt-marca:var(--dq-txt)}
  ${D} #app button:not(:where(.btn-problema,.btn-naoconf,[onclick*="exclu" i],[onclick*="remov" i],[onclick*="apag" i],[onclick*="delet" i],#tab-escala td button,#escala-container td button)):is(.btn-secondary,.dados-data-btn,[style*="background:var(--fill-sutil"],[style*="background:var(--s4)"],[style*="background:var(--s5)"],[style*="background:var(--s2)"]){
    box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dq) 55%,transparent);color:var(--dq-txt)}
  ${D} #app :is(.btn-primary,[style*="background:var(--gn)"]:is(button)){color:var(--dq-sobre)!important}
  ${D} #clm-seg button.on{background:var(--dq-cheio);color:var(--dq-sobre)}
  ${D} #clm-seg button.on *{color:inherit}
  ${D} :is(#display-total,.dados-hoje-item input,.kpi-value:not([style*="color:"])){color:var(--dq-txt)!important}
  `, rh: `
  /* RH: nomes próprios de cor (--bg, --surf, --muted...). O destaque é o azul dele; é um app da rede, sem cor de loja */
  ${M}{--cor:#1F6FEB}
  ${ESC}{--mt-fundo:none;--bg:#1D2025;--surf:#2A2E35;--surf2:#363C45;--border:rgba(222,230,240,.2);--muted:#C3CAD4;--text:#F6F7F9;--cinza:#C3CAD4;
    --green:#7FEDB3;--red:#FFB9B9;--amber:#FFCB57;--teal:#B3CAFF}
  ${CLA}{--mt-fundo:none;--bg:#CBCFD5;--surf:#E9EBEE;--surf2:#DBDEE3;--border:rgba(28,34,44,.24);--muted:#3E454F;--text:#14171C;--cinza:#3E454F;
    --accent:#0B57D0;--green:#0A5226;--red:#8C1212;--amber:#713600;--teal:#17358F}
  ${M} body.rhc-on{--border:var(--b2);--b3:var(--b2);--muted:var(--t3);--mut2:var(--t3);--sobe:var(--mt-liso);--rhc-azul:var(--txt-blue);--rhc-amar:var(--txt-amber);--rhc-verm:var(--txt-red);--rhc-verd:var(--txt-green);--rhc-roxo:var(--txt-purple);--rhc-lar:var(--txt-orange)}
  ${M} :is(.nav-btn.ativo,.sidebar-link.active,.fin-total,.stat.b .stat-val,.guia-ui,[style^="color:var(--accent)"],[style*=";color:var(--accent)"],[style*="; color:var(--accent)"]){color:var(--mt-marca,var(--txt-blue))!important}
  ${ESC} [style*="color:#ec4899"]{color:#FFB3DA!important} ${CLA} [style*="color:#ec4899"]{color:#8A1458!important}
  ${M} .day-BH{color:var(--txt-purple)} ${M} .day-S{color:var(--txt-orange)}
  ${M} #toast.ok{background:#1A7F37} ${M} #toast.err{background:#B42318}

  ${M} .stat,${M} body.rhc-on .stat{background:var(--mt-sulco),var(--mt-cone);border-color:var(--mt-borda);box-shadow:var(--mt-sobe)}
  ${M} .stat[style*="background:rgba"]{background:var(--mt-sulco),var(--mt-cone)!important}
  ${M} #content [style*="color:#e74c3c"]:not([style*="background:#"]){color:var(--txt-red)!important}
  ${M} :is(.card,.loja-card,.comp-card,.doss-card,.week-nav){border-color:var(--mt-borda);box-shadow:var(--mt-liso)}

  /* menu de baixo e colunas: escuros nos dois metais */
  ${M} :is(.nav-bottom,#sidebar-nav,#rhc-col){--surf:#2A2E35;--surf2:#363C45;--border:rgba(222,230,240,.2);--muted:#C3CAD4;--text:#F6F7F9;--txt-blue:#B3CAFF;--accent:#5B9BFF;color:var(--text)}
  ${M} .nav-bottom{background:linear-gradient(180deg,#32373F,#22262C);border-top-color:#565E69}
  ${M} body.rhc-on #rhc-col{background:linear-gradient(90deg,#22262C,#2B3037);border-right-color:#565E69}

  /* uma cor só */
  ${D} body{--accent:var(--dq-cheio)}
  ${DL} :is(.nav-bottom,#sidebar-nav,#rhc-col){--accent:#FF9F66;--mt-marca:#FF9F66}
  ${DJ} :is(.nav-bottom,#sidebar-nav,#rhc-col){--accent:color-mix(in srgb,var(--dq) 60%,#FFF);--mt-marca:color-mix(in srgb,var(--dq) 40%,#FFF)}
  ${D} :is(.btn-pri,.login-btn,.ftab.ativo,#rhc-abas button.on){color:var(--dq-sobre)!important}
  ${D} #content button:not(:where(.btn-danger,.ftab,[onclick*="exclu" i],[onclick*="remov" i],[onclick*="apag" i],[onclick*="delet" i],[onclick*="recus" i])):is([style*="background:#"],[style*="background:linear"]){background:var(--dq-cheio)!important;color:var(--dq-sobre)!important}
  ${D} #content button:not(:where(.btn-danger,.ftab,[onclick*="exclu" i],[onclick*="remov" i],[onclick*="apag" i],[onclick*="delet" i],[onclick*="recus" i]))[style*="background:rgba("]{background:color-mix(in srgb,var(--dq) 20%,var(--s2))!important;border-color:color-mix(in srgb,var(--dq) 60%,transparent)!important;color:var(--dq-txt)!important}
  ${D} :is(.ftab:not(.ativo),.week-nav button,.hdr-refresh,.btn-sec,#rhc-abas button:not(.on)){color:var(--dq-txt);border-color:color-mix(in srgb,var(--dq) 45%,var(--b2))}
  ${D} :is(.stat:not(.g):not(.r):not(.a) .stat-val:not([style*="color:"]),.loja-metric-val:not([style*="color:"]),.doss-stat-val:not([style*="color:"])){color:var(--dq-txt)}
  ` };
  /* Manutenção e Inventário nasceram da mesma folha: mesmas classes e mesmos nomes de cor (--card, --card2, --mut, --ouro...). */
  var IRMAOS = `
  ${M}{--cor:#E8580A}
  ${ESC}{--mt-fundo:none;--bg:#1D2025;--card:#2A2E35;--card2:#363C45;--mut:#C3CAD4;--txt:#F6F7F9;--bd:rgba(222,230,240,.2);--ouro:#FFCB57;--ok:#7FEDB3;--erro:#FFB9B9;--warn:#FFCB57;--azul:#B3CAFF}
  ${CLA}{--mt-fundo:none;--bg:#CBCFD5;--card:#E9EBEE;--card2:#DBDEE3;--mut:#3E454F;--txt:#14171C;--bd:rgba(28,34,44,.24);--ouro:#713600;--ok:#0A5226;--erro:#8C1212;--warn:#713600;--azul:#17358F}
  ${M} .hdr{background:var(--chrome-bg);border-bottom-color:var(--b2)}
  ${M} :is(.btn-logout,.hist-del){opacity:1}

  /* liso: cartão de lista e formulário */
  ${M} :is(.icard,.form-card,.mkt-card,.relat-card,.loja-group,.visita-card,.visita-quick,.gasto-card,.gasto-form,.gastos-loja-resumo,.guia-acc,.guia-intro,.cat-form,.cat-item,.ucard){border-top-color:var(--mt-borda);border-right-color:var(--mt-borda);border-bottom-color:var(--mt-borda);box-shadow:var(--mt-liso)}
  ${M} :is(.icard,.visita-card):not(.pendente,.andamento,.resolvido,.aberta,.fechada),${M} :is(.form-card,.mkt-card,.relat-card,.loja-group,.visita-quick,.gasto-card,.gasto-form,.gastos-loja-resumo,.guia-acc,.guia-intro,.cat-form,.cat-item){border-left-color:var(--mt-borda)}
  /* cartão dentro de cartão não leva a mesma sombra duas vezes */
  ${M} .loja-group .icard{box-shadow:none;border-top-color:var(--b2);border-right-color:var(--b2);border-bottom-color:var(--b2)}
  /* borda clara escrita na folha (#E1E4E9) riscava o metal */
  ${M} :is(.btn-ref,.chip:not(.sel),.status-sel,.form-input,.inv-busca,.qty-input,.qty-btn,.btn-sm.sec,.back-btn,.visita-form-input,.gasto-input,.cat-input,.ufield-input,.utens-subtab:not(.sel),.cat-item-btn:not(.del),.visita-hora-box,.visitas-stats,.gastos-total-bar,.relat-summary-cell,#busca-input,.gasto-add-btn,[style*="solid #E1E4E9"]){border-color:var(--b2)!important}

  /* menu de baixo e coluna: escuros nos dois metais */
  ${M} :is(#mnm-menu,.bot-nav,#sidebar-nav,#cen-col){--card:#2A2E35;--card2:rgba(222,230,240,.16);--mut:#C3CAD4;--txt:#F6F7F9;--ouro:#FFCB57;background:linear-gradient(180deg,#32373F,#22262C)!important;border-color:#565E69}
  ${M} :is(#sidebar-nav,#cen-col){background:linear-gradient(90deg,#22262C,#2B3037)!important}

  /* uma cor só */
  ${D} body{--laranja:var(--dq-cheio);--ouro:var(--dq-txt)}
  ${DL} :is(#mnm-menu,.bot-nav,#sidebar-nav,#cen-col){--dq-txt:#FF9F66;--ouro:#FF9F66;--laranja:#E8580A}
  ${DJ} :is(#mnm-menu,.bot-nav,#sidebar-nav,#cen-col){--dq-txt:color-mix(in srgb,var(--dq) 40%,#FFF);--ouro:var(--dq-txt);--laranja:var(--dq)}
  ${D} :is(.chip.sel,.btn-save,.btn-sm.pri,.form-btn.pri,.gasto-btn.pri,.cat-btn.pri,.ufield-save,.utens-subtab.sel,.mnm-tipos button.on,.fab){color:var(--dq-sobre)}
  ${D} .chip.loja-chip.sel{color:var(--dq-txt)}
  ${D} :is(.btn-ref,.chip:not(.sel):not([style*="--lc"]),.btn-sm:is(.sec,.edit,.ok),.back-btn,.qty-btn,.form-btn.sec,.gasto-btn.sec,.mnm-tipos button:not(.on)){color:var(--dq-txt);border-color:color-mix(in srgb,var(--dq) 45%,var(--b2))!important}
  ${D} :is(.btn-sm.ok,.btn-sm.edit){background:color-mix(in srgb,var(--dq) 16%,var(--s2))}
  `;
  SO_DO_APP.manutencao = IRMAOS + `
  ${M} :is(.mnm-hero,.mnc-nums > div,.relat-summary-cell,.gastos-total-bar,.visitas-stats){background:var(--mt-sulco),var(--mt-cone);border-color:var(--mt-borda)!important;box-shadow:var(--mt-sobe)}
  ${M} :is(.mnm-hero .s,.mnm-hero .l,.relat-summary-lab,.gastos-total-label){color:var(--t2)}
  ${M} :is(.mnm-hero .n:not(.ok),.gasto-add-btn,.guia-ui){color:var(--mt-marca,var(--txt-orange))}
  ${M} .chip.loja-chip.sel{background:color-mix(in srgb,var(--ouro) 16%,var(--card))}
  /* aviso cor-de-rosa tem fundo claro nos dois metais: vermelho e cinza escuros */
  ${M} :is(.pend-badge,.alert-banner){--erro:#B91C1C;--mut:#3E454F} ${M} .pend-badge .pt{color:#991B1B}
  /* concluído continua mais apagado, mas dá para ler */
  ${M} .icard.resolvido{opacity:.9} ${M} .visita-card.fechada{opacity:1}
  @media (max-width:767px){
    ${M} body.mnm-on #mnm-menu{left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom,0px));padding-bottom:8px;border:1px solid #6A727D;border-radius:28px;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45)}
    ${M} body.mnm-on .items{padding-bottom:calc(108px + env(safe-area-inset-bottom,0px))}
    ${M} body.mnm-on #gn-vendahist-faixa{bottom:calc(92px + env(safe-area-inset-bottom,0px))!important}
    ${M} body.mnm-on #gn-deploy-update-banner{bottom:calc(98px + env(safe-area-inset-bottom,0px))!important}
    ${M} body.mnm-on #toast{bottom:calc(104px + env(safe-area-inset-bottom,0px))}
  }
  `;
  SO_DO_APP.inventario = IRMAOS + `
  ${M} .tab-badge{background:#C81E1E}
  ${ESC}{--toast:#F6F7F9;--zap2:#17683F;--pdf:#9E2F23}
  ${M} :is(.inl-card,.inl-bus){border-color:var(--mt-borda);box-shadow:var(--mt-liso)}
  ${M} :is(.mkt-card,.ivc-nums > div){background:var(--mt-sulco),var(--mt-cone);border-color:var(--mt-borda);box-shadow:var(--mt-sobe)}
  ${M} .mkt-sub{color:var(--t2)}
  ${M} .inl-bt.cz{box-shadow:0 3px 0 var(--b3)}
  @media (max-width:767px){
    ${M} .bot-nav{left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));padding-bottom:2px;border:1px solid #6A727D;border-radius:28px;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45)}
    ${M} .inl-pe{margin-bottom:8px} ${M} .content{padding-bottom:108px} ${M} #toast{bottom:96px}
  }
  ${D} :is(.inl-bt:not(.cz),.inl-chips .on){color:var(--dq-sobre)!important}
  ${D} .inl-chips button:not(.on){color:var(--dq-txt);border-color:color-mix(in srgb,var(--dq) 45%,var(--b2))}
  ${D} .inl-lin:not(.zero) strong{color:var(--dq-txt)}
  ${M} #selLoja{color:var(--txt)!important}
  ${CLA} .chip[style*="--lc"]{color:color-mix(in srgb,var(--lc) 45%,#000)!important}
  `;
  /* Avaliações: quase tudo é style inline com var(). --ok, --erro... são cor de letra; onde viram fundo, a cor é outra. */
  SO_DO_APP.avaliacoes = `
  ${M}{--cor:#E8580A}
  ${ESC}{--mt-fundo:none;--bg:#1D2025;--surface:#363C45;--card:#2A2E35;--bd:rgba(222,230,240,.2);--ouro:#FFCB57;--txt:#F6F7F9;--mut:#C3CAD4;--ok:#7FEDB3;--warn:#FFCB57;--erro:#FFB9B9;--azul:#B3CAFF;--trilho:rgba(255,255,255,.13);--chrome-bd:rgba(222,230,240,.2)}
  ${CLA}{--mt-fundo:none;--bg:#CBCFD5;--surface:#DBDEE3;--card:#E9EBEE;--bd:rgba(28,34,44,.24);--ouro:#713600;--txt:#14171C;--mut:#3E454F;--ok:#0A5226;--warn:#713600;--erro:#8C1212;--azul:#17358F;--trilho:rgba(20,26,36,.15);--chrome-bd:rgba(28,34,44,.24)}
  ${M} :is([style*=" background: var(--ok)"],[style^="background: var(--ok)"]){background:#15803D!important}
  ${M} #root :is([style^="color: var(--laranja)"],[style*="; color: var(--laranja)"]){color:var(--mt-marca,var(--txt-orange))!important}
  ${M} .avt-ok{color:var(--ok)}
  ${M} #av-equipe > div[style*="background: var(--card)"],${M} #root div[style*="background: var(--card)"][style*="border-radius"],${M} .avt-card{border-color:var(--mt-borda)!important;box-shadow:var(--mt-liso)}

  /* brilho: o placar da equipe e a nota da ficha */
  ${M} :is(div:has(> #av-eq-hero),.avt-card:has(> .avt-gr)){background:var(--mt-sulco),var(--mt-cone)!important;box-shadow:var(--mt-sobe)!important}
  ${M} #av-eq-hero span{color:var(--t2)!important}

  /* menu de baixo e coluna do computador: escuros nos dois metais */
  ${M} .av-nav{--mut:#C3CAD4;--txt:#F6F7F9;--laranja:#FF9F66;--mt-marca:#FF9F66;background:linear-gradient(180deg,#32373F,#22262C)!important;border-top-color:#565E69!important}
  @media (max-width:767px){
    ${M} .av-nav{left:8px!important;right:8px!important;bottom:calc(8px + env(safe-area-inset-bottom,0px))!important;padding-bottom:0!important;border:1px solid #6A727D!important;border-radius:28px;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45)}
    ${M} #av-eq-nova{margin-bottom:8px}
  }
  ${M} #sidebar-nav{--chrome-bg:#2A2E35;--chrome-bd:rgba(222,230,240,.2);--mut:#C3CAD4;--txt:#F6F7F9;--ouro:#FFCB57;--realce:rgba(255,255,255,.08)}
  ${M} #sidebar-nav :is(.sbn-loja,.sbn-user,.sbn-section,.sidebar-link){color:#C3CAD4}
  ${M} #sidebar-nav .sidebar-link.active{color:var(--mt-marca,#FF9F66);border-left-color:currentColor}

  /* uma cor só */
  ${D} body{--laranja:var(--dq-cheio);--ouro:var(--dq-txt)}
  ${DL} #sidebar-nav{--dq-txt:#FF9F66;--ouro:#FF9F66;--mt-marca:#FF9F66}
  ${DJ} :is(#sidebar-nav,.av-nav){--dq-txt:color-mix(in srgb,var(--dq) 40%,#FFF);--ouro:var(--dq-txt);--mt-marca:var(--dq-txt)}
  ${DJ} .av-nav{--laranja:var(--dq-txt)}
  ${D} #root button[style*="background: var(--laranja)"],${D} :is(.avt-bt:not(.cz):not(.vd):not([disabled]),.avt-nota.on em,.avt-chips .on){color:var(--dq-sobre)!important}
  ${D} #root button[style*="background: var(--ok)"],${D} .avt-bt.vd{background:var(--dq-cheio)!important;color:var(--dq-sobre)!important}
  ${D} .avt-chips button:not(.on){color:var(--dq-txt);border-color:color-mix(in srgb,var(--dq) 45%,var(--b2))}
  ${D} #av-eq-hero > div:first-child{color:var(--dq-txt)}
  `;
  /* Usuários: app da rede, só do mestre. O destaque é o laranja dele, e não há "cor da loja". */
  SO_DO_APP.usuarios = `
  ${M}{--cor:#E8580A}
  ${ESC}{--mt-fundo:none;--bg:#1D2025;--card:#2A2E35;--bd:rgba(222,230,240,.2);--txt:#F6F7F9;--mut:#C3CAD4;--mut2:#C3CAD4;--mut3:#C3CAD4;--mut4:#C3CAD4;--ouro:#FFCB57;--ok:#7FEDB3;--ok2:#7FEDB3;--erro:#FFB9B9;--ambar:#FFCB57}
  ${CLA}{--mt-fundo:none;--bg:#CBCFD5;--card:#E9EBEE;--bd:rgba(28,34,44,.24);--txt:#14171C;--mut:#3E454F;--mut2:#3E454F;--mut3:#3E454F;--mut4:#3E454F;--ouro:#713600;--ok:#0A5226;--ok2:#0A5226;--erro:#8C1212;--ambar:#713600}
  ${M} header{background:var(--chrome-bg)}
  ${M} :is(.hd-tag,.section-hd h2,.logo-tag){color:var(--mt-marca,var(--txt-orange))!important}
  ${M} .stat-card{background:var(--mt-sulco),var(--mt-cone);border-color:var(--mt-borda);box-shadow:var(--mt-sobe)}
  ${M} .stat-lbl{color:var(--t2)}
  ${M} :is(.user-card,.card,.modal){border-color:var(--mt-borda);box-shadow:var(--mt-liso)}
  ${M} .user-card.inactive{opacity:.72}
  /* bolinha com a inicial: a cor diz o cargo e a letra é branca, então não clareia nem segue a cor única */
  ${M} .user-avatar{--ouro:#8A6508;--laranja:#C24704;--ok:#15803D;--erro:#B91C1C;--mut:#5B6472}
  ${M} #sidebar-nav{--card:#2A2E35;--bd:rgba(222,230,240,.2);--txt:#F6F7F9;--mut:#C3CAD4;--mut2:#C3CAD4;--mut3:#C3CAD4;--mut4:#C3CAD4;--ouro:#FFCB57;--laranja:#FF9F66}
  ${DL} #sidebar-nav{--ouro:#FF9F66;--laranja:#FF9F66} ${DJ} #sidebar-nav{--ouro:var(--dq-txt);--laranja:var(--dq-txt)}

  /* uma cor só: Bloquear e Ativar ficam com a cor deles */
  ${D} body{--laranja:var(--dq-cheio);--ouro:var(--dq-txt);--ouro-bg:color-mix(in srgb,var(--dq) 18%,transparent);--ouro-bd:color-mix(in srgb,var(--dq) 55%,transparent)}
  ${D} :is(.btn-add,.btn-save,.btn-primary){color:var(--dq-sobre)}
  ${D} :is(.btn-sair,.btn-cancel){color:var(--dq-txt);border-color:color-mix(in srgb,var(--dq) 45%,var(--b2))}
  `;
  /* Gorjetas e Gorjetas Mestra: a mesma folha e os mesmos nomes de cor (--bg2 a --bg5, --gd, --gr, --t-...). */
  var GORJETAS = `
  ${M}{--cor:#E8580A}
  ${ESC},${ESC} body.gjc-on{--mt-fundo:none;--bg:#1D2025;--bg2:#2A2E35;--bg3:#2A2E35;--bg4:#363C45;--bg5:#434A55;--bd:rgba(222,230,240,.16);--bd2:rgba(222,230,240,.22);--bd3:rgba(222,230,240,.34);
    --txt:#F6F7F9;--txt2:#DDE2E9;--txt3:#C3CAD4;--gy:#C3CAD4;--gy2:#C3CAD4;--gd:#FFCB57;--gd2:#FFCB57;--gr:#15803D;--gr2:#7FEDB3;--green:#7FEDB3;--rd2:#FFB9B9;--bl2:#B3CAFF;--cy:#8FE9F7;--cy2:#8FE9F7;--pu2:#D8C0FF;--wh:#7FEDB3;--wh2:#7FEDB3;
    --t-ambar:#FFCB57;--t-ambar2:#FFCB57;--t-laranja:#FFA25C;--t-ciano:#8FE9F7;--t-violeta:#D8C0FF;--t-azul:#9FDCFF;--t-teal:#8AF0DD;--t-rosa:#FFB3DA;--t-magenta:#F5B8FF;--t-warn:#FFCB57;--lar:#FFA25C;--wh2:#7FEDB3;--chrome-bg:#1D2025}
  ${CLA},${CLA} body.gjc-on{--mt-fundo:none;--bg:#CBCFD5;--bg2:#E9EBEE;--bg3:#E9EBEE;--bg4:#DBDEE3;--bg5:#CDD2D9;--bd:rgba(28,34,44,.2);--bd2:rgba(28,34,44,.26);--bd3:rgba(28,34,44,.4);
    --txt:#14171C;--txt2:#2B313A;--txt3:#3E454F;--gy:#3E454F;--gy2:#3E454F;--gd:#713600;--gd2:#713600;--gr:#15803D;--gr2:#0A5226;--green:#0A5226;--rd2:#8C1212;--bl2:#17358F;--cy:#0B4A5A;--cy2:#0B4A5A;--pu2:#4A1D9A;--wh:#0A5226;--wh2:#0A5226;
    --t-ambar:#713600;--t-ambar2:#713600;--t-laranja:#8A3300;--t-ciano:#0B4A5A;--t-violeta:#4A1D9A;--t-azul:#0B4470;--t-teal:#0A4A45;--t-rosa:#8A1458;--t-magenta:#6E1680;--t-warn:#713600;--lar:#8A3300;--chrome-bg:#D5D8DD}
  ${M} body{background:var(--bg)}
  ${M} .header{border-bottom-color:var(--b2);box-shadow:none}
  ${M} :is(.h-brand,.sec-title,[style^="color:var(--or)"],[style*=";color:var(--or)"],[style^="color:var(--or2)"],[style*=";color:var(--or2)"],.rtbl th,.btn-add-func){color:var(--mt-marca,var(--t-laranja))!important;opacity:1}
  ${M} :is([style^="color:var(--gr)"],[style*=";color:var(--gr)"]){color:var(--gr2)!important}
  ${M} :is([style^="color:var(--rd)"],[style*=";color:var(--rd)"],.sync-err){color:var(--rd2)!important}
  ${M} .btn-wha{background:#0B7A4B} ${M} .toast{background:#0B6B45}
  ${M} :is(.fc-liq,.rank-val){text-shadow:none}

  /* brilho: os números da semana. Liso: cartão de pessoa, de dia e de lista */
  ${M} :is(.kpi,.cons-card,.gjm-hero),${M} body.gjc-on .kpi-sum{background:var(--mt-sulco),var(--mt-cone);border-color:var(--mt-borda);box-shadow:var(--mt-sobe)}
  ${M} :is(.cons-card,.kpi) :is(.cc-bruto,.cc-sync,.kl){color:var(--t2)}
  ${M} .gjm-hero .s{color:var(--t2)}
  ${M} .gjm-hero .n.gr{color:var(--gr2)} ${M} .gjm-hero .s b.rd{color:var(--rd2)}
  ${M} .cons-card.sel{border:2px solid var(--mt-marca,var(--t-laranja))}
  ${M} :is(.rank-row,.fc,.caixa-row,.pool-card,.saldo-row,.bk-card,.guia-acc,.saldo-kpi-item,.gjs .card){border-color:var(--mt-borda);box-shadow:var(--mt-liso)}
  ${M} .fc.eleg{border-color:color-mix(in srgb,var(--gr2) 55%,transparent)} ${M} .fc.falt{border-color:color-mix(in srgb,var(--rd2) 55%,transparent)}
  ${M} :is(.fc-tipo,.fc-res,.pool-row.hi){background:var(--fill-sutil)}

  /* menu de baixo e coluna: escuros nos dois metais */
  ${M} :is(#gjm-menu,#mnm-menu,#sidebar-nav,#gjc-col){--bg2:#2A2E35;--bg3:rgba(255,255,255,.08);--bg4:#363C45;--bd:rgba(222,230,240,.16);--txt:#F6F7F9;--txt3:#C3CAD4;--gy:#C3CAD4;--gy2:#C3CAD4;--gd:#FFCB57;color:var(--txt);background:linear-gradient(180deg,#32373F,#22262C)!important;border-color:#565E69!important}
  ${M} :is(#sidebar-nav,#gjc-col){background:linear-gradient(90deg,#22262C,#2B3037)!important}
  ${M} #sidebar-nav .sidebar-link.active{color:var(--mt-marca,#FF9F66);border-left-color:currentColor}
  @media (max-width:767px){
    ${M} body:is(.gjm-on,.mnm-on) :is(#gjm-menu,#mnm-menu){width:auto;margin:6px 8px calc(8px + env(safe-area-inset-bottom,0px));padding-bottom:8px;border:1px solid #6A727D!important;border-radius:28px;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45)}
  }

  /* uma cor só: presença, falta, elegível, saída e alerta ficam com a cor deles */
  ${D} body{--or:var(--dq-cheio);--or2:var(--dq-cheio);--gd:var(--dq-txt);--gd2:var(--dq-txt);--t-laranja:var(--dq-txt)}
  ${DL} :is(#gjm-menu,#mnm-menu,#sidebar-nav,#gjc-col){--or:#E8580A;--gd:#FF9F66;--dq-txt:#FF9F66;--mt-marca:#FF9F66}
  ${DJ} :is(#gjm-menu,#mnm-menu,#sidebar-nav,#gjc-col){--or:var(--dq);--dq-txt:color-mix(in srgb,var(--dq) 40%,#FFF);--gd:var(--dq-txt);--mt-marca:var(--dq-txt)}
  ${D} :is(.mt.on,.loja-btn.on,.fin-toggle button.on,.btn-login,.rtbl tr.tot td,#gjc-abas button.on,.gjs .selo){background:var(--dq-cheio)!important;border-color:var(--dq-cheio);color:var(--dq-sobre)!important}
  ${D} :is(.btn-save,.btn-wha){background:var(--dq-cheio);color:var(--dq-sobre);box-shadow:none}
  ${D} :is(.mt:not(.on),.loja-btn:not(.on),.wnav button,.btn-copy,.wha-tipo:not(.on),#gjc-abas button:not(.on)){color:var(--dq-txt);border-color:color-mix(in srgb,var(--dq) 45%,var(--b2))}
  ${D} .gjm-hero .n:not(.gr){color:var(--dq-txt)}
  ${D} .dia-sel[data-s="SUSPENSÃO"],${D} .dia-badge[data-s="SUSPENSÃO"]{color:var(--txt-orange)}
  `;
  SO_DO_APP.mestra = SO_DO_APP.gorjetas = GORJETAS;
  /* Pedidos: nomes próprios de cor (--card, --card2, --muted, --tinta, --forte...). No celular, as regras que o metal divide com
     o escuro estão em gn-pedidos-cores.js; na central do computador, em gn-pedidos-central.js. Aqui ficam os valores e o metal. */
  SO_DO_APP.pedidos = `
  ${M}{--cor:#E8580A}
  ${ESC},${ESC} body:is(.pdc-on,:not(.pdc-on)){--mt-fundo:none;--bg:#1D2025;--card:#2A2E35;--card2:#363C45;--border:rgba(222,230,240,.2);--b3:rgba(222,230,240,.34);--text:#F6F7F9;--fg:#F6F7F9;--surface2:#363C45;--muted:#C3CAD4;--mut2:#C3CAD4;
    --tinta:#FFA25C;--forte:#C24704;--campo:#1D2025;--barra:#2A2E35;--esq:dark;--sobe:var(--mt-liso);--ok:#7FEDB3;--warn:#FFCB57;--err:#FFB9B9;--primary-d:#FFA25C;
    --txt-amber:#FFCB57;--txt-red:#FFB9B9;--txt-green:#7FEDB3;--txt-blue:#B3CAFF;--txt-purple:#D8C0FF}
  ${CLA},${CLA} body:is(.pdc-on,:not(.pdc-on)){--mt-fundo:none;--bg:#CBCFD5;--card:#E9EBEE;--card2:#DBDEE3;--border:rgba(28,34,44,.24);--b3:rgba(28,34,44,.4);--text:#14171C;--fg:#14171C;--surface2:#DBDEE3;--muted:#3E454F;--mut2:#3E454F;
    --tinta:#8A3300;--forte:#C24704;--campo:#F6F7F8;--barra:#D5D8DD;--esq:light;--sobe:var(--mt-liso);--ok:#0A5226;--warn:#713600;--err:#8C1212;--primary-d:#8A3300;
    --txt-amber:#713600;--txt-red:#8C1212;--txt-green:#0A5226;--txt-blue:#17358F;--txt-purple:#4A1D9A}
  ${M} body{background:var(--bg)}
  ${M} .header{background:var(--chrome-bg)!important;border-bottom-color:var(--b2)}
  ${M} #hc-faixas .hc-faixa{--text:#1A1D23;--card:#fff}

  /* brilho: os totais. Liso: cartão de lista */
  ${M} :is(.pedido-bar,.loja-total,.trio-resumo){background:var(--mt-sulco),var(--mt-cone)!important;border-color:var(--mt-borda);box-shadow:var(--mt-sobe)!important}
  ${M} :is(.pedido-bar .pedido-label,.loja-total-label,.trio-resumo-label){color:var(--t2)}
  ${M} :is(.grupo-bloco,.cat-item,.forn-item,.prov-item,.trio-dia-bloco,.guia-acc,.guia-intro,.semana-nav,.trio-mes-nav,#pdc-topo > *,#pdm-grupo button,#pdm-veu button){border-color:var(--mt-borda);box-shadow:var(--mt-liso)}
  ${M} .trio-resumo .trio-resumo-val[style*="--muted"]{color:var(--text)!important}   /* cinza sobre o brilho some */
  ${M} .grupo-bloco .prov-item{box-shadow:none;border-color:var(--b2)}

  /* menu de baixo e colunas: escuros nos dois metais */
  ${M} :is(#pdm-menu,.nav,#sidebar-nav,#pdc-col){--card:#2A2E35;--card2:rgba(222,230,240,.16);--border:rgba(222,230,240,.18);--text:#F6F7F9;--muted:#C3CAD4;--tinta:#FF9F66;--barra:#2A2E35;--sobe:none;color:var(--text);background:linear-gradient(180deg,#32373F,#22262C)!important;border-color:#565E69!important}
  ${M} :is(#sidebar-nav,#pdc-col){background:linear-gradient(90deg,#22262C,#2B3037)!important}
  @media (max-width:767px){
    ${M} body.pdm-on #pdm-menu{left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));padding-bottom:8px;border:1px solid #6A727D!important;border-radius:28px;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45)}
    ${M} body.pdm-on .content{padding-bottom:calc(108px + env(safe-area-inset-bottom,0px))}
    ${M} body.pdm-on #gn-vendahist-faixa{bottom:calc(92px + env(safe-area-inset-bottom,0px))!important}
    ${M} body.pdm-on #gn-deploy-update-banner{bottom:calc(98px + env(safe-area-inset-bottom,0px))!important}
    ${M} body.pdm-on #toast{bottom:calc(108px + env(safe-area-inset-bottom,0px))}
  }

  /* uma cor só: divergência, urgência, entrega na semana, situação e confirmar/apagar ficam com a cor deles */
  ${D} body:is(.pdc-on,:not(.pdc-on)){--primary:var(--dq-cheio);--forte:var(--dq-cheio);--tinta:var(--dq-txt);--primary-d:var(--dq-txt)}
  ${DL} :is(#pdm-menu,.nav,#sidebar-nav,#pdc-col){--tinta:#FF9F66;--primary:#E8580A}
  ${DJ} :is(#pdm-menu,.nav,#sidebar-nav,#pdc-col){--tinta:color-mix(in srgb,var(--dq) 40%,#FFF);--primary:var(--dq)}
  ${DJ}:not([style*="--cor-loja"]) body{--dq-cheio:#C24704;--dq-sobre:#FFF}   /* todas as lojas: laranja, com letra branca como nas outras telas */
  ${D} #pdm-menu button.on b{background:color-mix(in srgb,var(--primary) 34%,transparent);box-shadow:inset 0 0 0 1px var(--primary)}
  ${D} :is(.store-tab.ativo,.toggle-modo-btn.ativo,.btn-orange,.btn-primary,.btn-salvar-forn,#pdm-grupo button.on,#pdc-abas button.on,.header-loja-ativa,.guia-steps li::before){background:var(--dq-cheio)!important;border-color:var(--dq-cheio)!important;color:var(--dq-sobre)!important}
  ${D} :is(.store-tab:not(.ativo),.toggle-modo-btn:not(.ativo),.btn-outline,.semana-nav-arrow,#pdm-grupo button:not(.on),#pdc-abas button:not(.on),.qty-btn,.qty-btn-sm,.icon-btn:not(.del)){color:var(--dq-txt)!important;border-color:color-mix(in srgb,var(--dq) 45%,var(--b2))}
  ${D} :is(#hdr-total,.loja-total-val,.trio-resumo-val,.semana-periodo,.trio-mes-val){color:var(--dq-txt)!important}
  `;
  /* Caixa: nomes próprios de cor (--graf, --graf2, --graf3, --linha...). A central do computador põe as cores dela em body.cxc,
     que entra depois; por isso os valores vão nos dois lugares. */
  SO_DO_APP.caixa = `
  ${M}{--cor:#E8580A}
  ${ESC},${ESC} body.cxc{--mt-fundo:none;--graf:#1D2025;--graf2:#2A2E35;--graf3:#363C45;--linha:rgba(222,230,240,.2);--b3:rgba(222,230,240,.34);--txt:#F6F7F9;--mut:#C3CAD4;--ouro:#FFCB57;--ok:#7FEDB3;--erro:#FFB9B9;--err:#FFB9B9;--lar:#FFA25C;
    --sobe:var(--mt-liso);--esq:dark;--cxc-verm:#FFB9B9;--cxc-amar:#FFCB57;--cxc-verd:#7FEDB3;--cxc-roxo:#D8C0FF}
  ${CLA},${CLA} body.cxc{--mt-fundo:none;--graf:#CBCFD5;--graf2:#E9EBEE;--graf3:#DBDEE3;--linha:rgba(28,34,44,.24);--b3:rgba(28,34,44,.4);--txt:#14171C;--mut:#3E454F;--ouro:#713600;--ok:#0A5226;--erro:#8C1212;--err:#8C1212;--lar:#8A3300;
    --sobe:var(--mt-liso);--esq:light;--cxc-verm:#8C1212;--cxc-amar:#713600;--cxc-verd:#0A5226;--cxc-roxo:#4A1D9A}
  ${M} body{background:var(--graf)}
  ${M} .app-header{background:var(--chrome-bg);border-bottom-color:var(--b2)}
  ${M} :is(.logo,.tab.on,.tab.on .tc,.guia-ui,#sidebar-nav .sidebar-link.active,[style^="color:var(--laranja)"],[style*=";color:var(--laranja)"]){color:var(--mt-marca,var(--txt-orange))!important}
  ${M} .turno-op.sel{border-color:var(--laranja);color:var(--txt);background:color-mix(in srgb,var(--laranja) 26%,var(--graf2))}
  ${M} .btn-add[style*="--ouro"]{background:#8A5A00!important}
  ${M} .dif.ok{background:color-mix(in srgb,var(--ok) 16%,var(--graf2))} ${M} .dif.falta{background:color-mix(in srgb,var(--erro) 16%,var(--graf2))}
  ${M} .conf-linha.on .cv{opacity:1;color:var(--mut)}
  ${CLA} body.cxc-on .secao :is(.form-group :is(input,select,textarea),.cb-in){background:#F6F7F8}   /* campo cinza sobre o cartão claro parecia desligado */
  ${CLA} #app [style*="background:#FEF3C7"] [style*="color:#D97706"]{color:#713600!important}

  /* brilho: o total do turno. Liso: bandeira, cartão e lista */
  ${M} #cxm-hero,${M} #pane-dez .dez-box,${M} .secao:not(.cxc-gr .secao) .dez-box{background:var(--mt-sulco),var(--mt-cone)!important;border-color:var(--mt-borda)!important;box-shadow:var(--mt-sobe)}
  ${M} :is(#cxm-hero .s,.dez-box .dlabel){color:var(--t2)}
  ${M} :is(.band:not(.dinheiro,[style*="border"]),.card,.turno-card,.supr-box,.hist-item,.guia-acc,.guia-intro){border-color:var(--mt-borda)}
  ${M} :is(.band,.card,.turno-card,.supr-box,.hist-item,.guia-acc,.guia-intro),${M} body.cxm-on :is(#cxm-falta,#pane-fechar > .secao){box-shadow:var(--mt-liso)}
  ${M} body:is(.cxm-on,.cxc-on) :is(#cxm-falta,.secao){border-color:var(--mt-borda)!important}

  /* menu de baixo e colunas: escuros nos dois metais */
  ${M} :is(#cxm-menu,#sidebar-nav,#cxc-col){--graf2:#2A2E35;--graf3:rgba(222,230,240,.14);--linha:rgba(222,230,240,.18);--txt:#F6F7F9;--mut:#C3CAD4;--ouro:#FFCB57;--sobe:none;color:var(--txt);background:linear-gradient(180deg,#32373F,#22262C)!important;border-color:#565E69!important}
  ${M} :is(#sidebar-nav,#cxc-col){background:linear-gradient(90deg,#22262C,#2B3037)!important}
  ${M} #sidebar-nav .sidebar-link.active{color:var(--mt-marca,#FF9F66)!important;border-left-color:currentColor}
  ${M} #cxm-menu button i{background:#C81E1E}
  @media (max-width:767px){
    ${M} body.cxm-on #cxm-menu{left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));padding-bottom:8px;border:1px solid #6A727D!important;border-radius:28px;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 6px 18px rgba(0,0,0,.45)}
    ${M} body.cxm-on #cxm-espaco{height:calc(100px + env(safe-area-inset-bottom,0px))}
    ${M} body.cxm-on #gn-vendahist-faixa{bottom:calc(92px + env(safe-area-inset-bottom,0px))!important}
    ${M} body.cxm-on #gn-deploy-update-banner{bottom:calc(98px + env(safe-area-inset-bottom,0px))!important}
    ${M} body.cxm-on #toast{bottom:calc(108px + env(safe-area-inset-bottom,0px))}
  }

  /* uma cor só: diferença de caixa, falta, excluir e reabrir ficam com a cor deles */
  ${D} body,${D} body.cxc{--laranja:var(--dq-cheio);--ouro:var(--dq-txt);--lar:var(--dq-txt)}
  ${DL} :is(#cxm-menu,#sidebar-nav,#cxc-col){--laranja:#E8580A;--ouro:#FF9F66;--mt-marca:#FF9F66}
  ${DJ} :is(#cxm-menu,#sidebar-nav,#cxc-col){--laranja:var(--dq);--ouro:color-mix(in srgb,var(--dq) 40%,#FFF);--mt-marca:color-mix(in srgb,var(--dq) 40%,#FFF)}
  ${D} :is(.btn-pri,.btn-add,.btn-ok:not([style*="#DC2626"]),.guia-steps li::before),${D} body.cxc-on :is(#btnFechar,.hdr-btns > #btnSalvarTudo){background:var(--dq-cheio)!important;border-color:var(--dq-cheio)!important;color:var(--dq-sobre)!important}
  ${D} :is(.btn-sec,.hdr-btn,.btn-conferir:not(.alerta),.cb-usar,.cb-todas,.btn-check){color:var(--dq-txt);border-color:color-mix(in srgb,var(--dq) 45%,var(--b2))!important}
  ${D} :is(#cxm-hero .n,#cxc-lado .g){color:var(--dq-txt)}
  `;
  (function () {
    if (doc.getElementById('gn-metal-css')) return;
    var st = doc.createElement('style'); st.id = 'gn-metal-css'; st.textContent = CSS + (SO_DO_APP[APP] || '') + UMA_COR + LUZ + WPP + (DETALHES[APP] || '');
    (doc.head || R).appendChild(st);
  })();

  function ler() { try { return raiz.localStorage.getItem(CHAVE) === 'metal'; } catch (e) { return false; } }
  function marcar(liga) { if (liga) R.setAttribute('data-acabamento', 'metal'); else R.removeAttribute('data-acabamento'); }
  var DESTAQUE = 'gn_destaque';
  function destaque() { try { var v = raiz.localStorage.getItem(DESTAQUE); return v === 'laranja' || v === 'loja' ? v : ''; } catch (e) { return ''; } }
  function pintar(v) { if (v) R.setAttribute('data-destaque', v); else R.removeAttribute('data-destaque'); }
  // Antes da primeira pintura, como o gn-tema.js.
  if (ler()) marcar(true);
  pintar(destaque());

  var T = raiz.gnTema;
  if (!T) return;                       // sem o gn-tema.js não há claro/escuro pra acompanhar
  var aplicarTema = T.aplicar;

  function tom() { return (R.getAttribute('data-acabamento') === 'metal' ? 'metal-' : '') + T.atual(); }
  // Barra do sistema no celular na cor do metal, e o botão dizendo o que ele abre.
  function acertar() {
    if (R.getAttribute('data-acabamento') === 'metal') {
      var m = doc.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute('content', T.atual() === 'escuro' ? '#1D2025' : '#D5D8DD');
    }
    var bs = doc.querySelectorAll('[data-botao-tema]');
    for (var i = 0; i < bs.length; i++) { bs[i].title = 'Escolher a cor do app'; bs[i].setAttribute('aria-label', 'Escolher a cor do app'); }
  }
  T.aplicar = function (t) { aplicarTema(t); acertar(); };
  var trocarTema = T.trocar;
  T.trocar = raiz.gnTrocarTema = function () { var n = trocarTema(); acertar(); return n; };
  T.tom = tom;
  T.escolher = function (t) {
    var metal = /^metal-/.test(t), base = /escuro$/.test(t) ? 'escuro' : 'claro';
    marcar(metal);
    try {
      raiz.localStorage.setItem('gn_tema', base);
      if (metal) raiz.localStorage.setItem(CHAVE, 'metal'); else raiz.localStorage.removeItem(CHAVE);
    } catch (e) {}                      // aparelho sem espaço: vale até fechar
    T.aplicar(base);
  };

  T.destaque = function (v) {
    if (v === undefined) return R.getAttribute('data-destaque') || '';
    v = v === 'laranja' || v === 'loja' ? v : ''; pintar(v);
    try { if (v) raiz.localStorage.setItem(DESTAQUE, v); else raiz.localStorage.removeItem(DESTAQUE); } catch (e) {}
    return v;
  };
  // Cor da loja aberta, por qualquer um dos nomes dela em gn-lojas-config.js. "Todas as lojas": sem cor própria, vale a do app.
  T.loja = function (nome) {
    var l = (raiz.GN_LOJAS || []).filter(function (x) { return x.userKey === nome || x.chkKey === nome || x.comKey === nome || x.display === nome || x.lojaSlug === nome; })[0];
    if (l) R.style.setProperty('--cor-loja', l.cor); else R.style.removeProperty('--cor-loja');
  };
  var CORES = [['', 'Como é hoje', 'linear-gradient(90deg,#16A34A,#2563EB,#E8580A)'], ['loja', 'Cor da loja', 'var(--cor-loja,var(--cor))'], ['laranja', 'Laranja', '#E8580A']];
  var TONS = [['claro', 'Claro', '#F5F6F8'], ['escuro', 'Escuro', '#14171C'], ['metal-claro', 'Metal claro', CONE_CLA], ['metal-escuro', 'Metal escuro', CONE_ESC]];
  // App novo no metal entra aqui: é o que a janela diz.
  var ONDE = ['no Painel', 'na Home', 'no Lojas', 'no Check-list', 'no RH', 'na Manutenção', 'no Inventário', 'nas Avaliações', 'no Usuários', 'na Gorjetas Mestra', 'no Gorjetas', 'no Pedidos', 'no Caixa'];
  var volta = null;
  function fechar() {
    var j = doc.getElementById('gn-tons'); if (!j) return;
    j.remove(); doc.removeEventListener('keydown', tecla, true);
    if (volta && volta.isConnected) try { volta.focus({ preventScroll: true }); } catch (e) {}
    volta = null;
  }
  function tecla(e) {
    var j = doc.getElementById('gn-tons'); if (!j) return;
    e.stopPropagation();                // atalhos da tela de trás (/, Ctrl+K) não abrem por baixo
    if (e.key === 'Escape') { e.preventDefault(); fechar(); return; }
    var l = [].slice.call(j.querySelectorAll('button')).filter(function (b) { return b.offsetParent; }), i = l.indexOf(doc.activeElement);
    var passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key] || (e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0);
    if (passo) { e.preventDefault(); l[(i + passo + l.length) % l.length].focus(); }
  }
  function abrir(quem) {
    fechar(); volta = quem || null;
    var j = doc.createElement('div'); j.id = 'gn-tons';
    j.innerHTML = '<div role="dialog" aria-modal="true" aria-labelledby="gn-tons-t"><h2 id="gn-tons-t">Cor do app</h2><p>Vale para este aparelho. O metal está ' + ONDE.slice(0, -1).join(', ') + ' e ' + ONDE.slice(-1) + '; nos outros apps fica o claro ou o escuro.</p>' +
      '<div class="op" role="radiogroup" aria-labelledby="gn-tons-t">' + TONS.map(function (t) {
        return '<button type="button" role="radio" aria-checked="false" data-tom="' + t[0] + '"><i style="background:' + t[2] + '"></i><b>' + t[1] + '</b></button>'; }).join('') +
      '</div><div class="cor"><h3 id="gn-tons-c">Botões e números</h3><div class="op" role="radiogroup" aria-labelledby="gn-tons-c">' + CORES.map(function (c) {
        return '<button type="button" role="radio" aria-checked="false" data-destaque-cor="' + c[0] + '"><i style="background:' + c[2] + '"></i><b>' + c[1] + '</b></button>'; }).join('') +
      '</div></div><button type="button" class="fecha">Pronto</button></div>';
    function pinta() { var a = tom(); [].forEach.call(j.querySelectorAll('[data-tom]'), function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-tom') === a)); });
      var d = T.destaque(); [].forEach.call(j.querySelectorAll('[data-destaque-cor]'), function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-destaque-cor') === d)); }); }
    j.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (e.target === j || (b && b.className === 'fecha')) { fechar(); return; }
      if (b && b.hasAttribute('data-destaque-cor')) { T.destaque(b.getAttribute('data-destaque-cor')); pinta(); }
      if (b && b.getAttribute('data-tom')) { T.escolher(b.getAttribute('data-tom')); pinta(); }
    });
    pinta(); doc.body.appendChild(j); doc.addEventListener('keydown', tecla, true);
    var on = j.querySelector('[aria-checked="true"]'); if (on) on.focus({ preventScroll: true });
  }
  T.abrir = abrir;
  // O botão 🌙/☀️ de sempre passa a abrir a escolha. Na captura, porque cada app escreve o onclick à mão.
  doc.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-botao-tema]');
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); abrir(b);
  }, true);

  // Papel é branco: imprimir sai sem metal e volta depois.
  var imprimindo = false;
  raiz.addEventListener('beforeprint', function () { if (R.getAttribute('data-acabamento') === 'metal') { imprimindo = true; marcar(false); } });
  raiz.addEventListener('afterprint', function () { if (imprimindo) { imprimindo = false; marcar(true); } });

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', acertar); else acertar();
})(window, document);
