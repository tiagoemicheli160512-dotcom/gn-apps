/* ── Pedidos: CORES FORA DA CENTRAL (celular e telas até 1099 px), desde 01/01/2027 ───────────
   Pedido do Tiago (01/01/2027, "Montar cores no Pedidos"): o Pedidos era o único app sem tema escuro no
   celular. Aqui estão as cores do escuro e o que o escuro e os dois metais (gn-metal.js) têm em comum.

   Só vale para quem ESCOLHEU escuro ou metal no aparelho (botão 🌙 do topo; a escolha é a mesma de todos os
   apps). Sem escolha, nenhuma regra daqui pega: a tela é a clara de sempre. Só cor: tamanho, lugar, conta,
   gravação, WhatsApp e PDF não mudam, e a impressão sai clara.
   A central do computador tem as dela em gn-pedidos-central.js e usa daqui só a gnPedidosTintas().

   Incluir no <head>, depois do gn-metal.js. Teste: tests/e2e/e2e_pedidos_escuro.js e e2e_metal_pedidos.js */
(function () {
  'use strict';
  if (window.gnPedidosTintas) return;

  // Cor de letra escrita à mão no app segue o tema. Fica de fora quem tem fundo cheio próprio.
  var TINTAS = [['--text', '#1A1D23 #3d3d52'], ['--txt-amber', '#B45309 #92400E #F59E0B #FBBF24 #D97706'], ['--txt-red', '#DC2626 #B91C1C #991B1B #EF4444 #F87171 #BE123C'],
    ['--txt-green', '#059669 #16A34A #22C55E #4ADE80 #34D399 #6BCB77'], ['--txt-blue', '#2563EB #1D4ED8 #0EA5E9 #0E7490 #60A5FA #4EA8DE'], ['--txt-purple', '#7C3AED #8B5CF6'], ['--muted', '#94A3B8 #64748B']];
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(', '); }
  var FUNDO = ':not([style*="background:#"],[style*="background: rgb("],[style*="background:linear"],[style*="background:#"] *,[style*="background:linear"] *)';
  window.gnPedidosTintas = function (escopo) { return TINTAS.map(function (t) {
    var a = [];
    t[1].split(' ').forEach(function (h) {
      [';color:' + h, '; color:' + h, '  color:' + h, '; color: rgb(' + rgb(h) + ')'].forEach(function (x) { a.push('[style*="' + x + '" i]'); });
      ['color:' + h, 'color: rgb(' + rgb(h) + ')'].forEach(function (x) { a.push('[style^="' + x + '" i]'); });
    });
    ({ '--txt-green': ['--ok'], '--txt-red': ['--err'], '--txt-amber': ['--warn'] }[t[0]] || []).forEach(function (v) { a.push('[style*=";color:var(' + v + ')"]', '[style*="  color:var(' + v + ')"]', '[style^="color:var(' + v + ')"]'); });
    return escopo + ' :is(' + a.join(',') + ')' + FUNDO + '{color:var(' + t[0] + ')!important}';
  }).join('\n'); };

  var E = ':root[data-tema="escuro"] body:not(.pdc-on)';                                       // escuro e metal escuro
  var Q = ':root:is([data-tema="escuro"],[data-acabamento="metal"]) body:not(.pdc-on)';       // os três: o claro de sempre fica fora
  var DENTRO = ' :is(#content,#modal-box,#pd-folha) ';
  var css = `
  #pdc-tema{background:transparent;border:1px solid rgba(0,0,0,.15);border-radius:6px;padding:4px 8px;font-size:13px;cursor:pointer}
  @media screen and (min-width:1100px){ body:not(.pdc-on) #pdc-tema{display:none} }
  @media screen and (max-width:767px){   /* o botão novo cabe sem o cabeçalho ganhar altura; com o 💾 Salvar à vista, ele dá o lugar */
    .header-row .header-logo{white-space:nowrap}
    .header-row > div:first-child{min-width:0}
    #btn-salvar-pedidos:not([style*="display:none"]):not([style*="display: none"]) ~ #pdc-tema{display:none}
  }
  @media screen and (max-width:389px){
    .header-row div:has(> #pdc-tema){gap:3px!important}
    #pdc-tema{padding:4px 5px}
  }
  @media screen and (max-width:1099.98px){
  ${E}{--bg:#14171C;--card:#1B1F26;--card2:#272D38;--border:rgba(255,255,255,.15);--text:#F2F4F7;--muted:#BAC2CF;--fg:#F2F4F7;--surface2:#272D38;
    --tinta:#FF8A4C;--txt-amber:#FBBF24;--txt-red:#FCA5A5;--txt-green:#6EE7A8;--txt-blue:#93B4FF;--txt-purple:#C9A6FF;--campo:#14171C;--barra:#1B1F26;--esq:dark}
  ${Q}{--forte:#C24704;background:var(--bg);color:var(--text)}
  ${Q} :is(input,select,textarea){color-scheme:var(--esq)}

  /* topo */
  ${Q} .header-row button:not(#btn-salvar-pedidos){color:var(--text)!important;border-color:var(--border)!important}
  ${Q} #btn-salvar-pedidos{color:var(--text)!important}
  ${Q} .header-loja-ativa{background:var(--forte)}
  ${Q} .header-loja-ativa .n{opacity:1}
  ${Q} #offline-banner{background:color-mix(in srgb,#EF4444 18%,var(--card))!important;color:var(--text)!important}
  ${Q} #hc-faixas .hc-faixa{--text:#1A1D23;--card:#fff;--muted:#4A5567;--border:rgba(0,0,0,.18)}   /* a faixa do hortifruti é creme em todos os tons */
  ${Q} #hc-faixas .hc-faixa > span{color:#5B2A0A}

  /* menu de baixo, fila antiga, chave dos pedidos e folha Mais */
  ${Q} :is(#pdm-menu,.nav){background:var(--barra);border-top-color:var(--border)}
  ${Q} :is(#pdm-menu button,.nav-btn){color:var(--muted)}
  ${Q} :is(#pdm-menu button.on,.nav-btn.ativo){color:var(--text)}
  ${Q} .pdm-n{box-shadow:0 0 0 2px var(--barra)}
  ${Q} .nav-btn:is(.grp-log,.grp-ges){border-left-color:var(--border)}
  ${Q} :is(#pdm-grupo button,#pdm-veu button){background:var(--card);border-color:var(--border);color:var(--text)}
  ${Q} #pdm-grupo button.on{background:var(--forte);border-color:var(--forte);color:#fff}
  ${Q} #pdm-veu .pdm-folha{background:var(--bg)}
  ${Q} #pdm-veu .pdm-pega{background:var(--border)}
  ${Q} #pdm-veu :is(h3,.t span){color:var(--muted)}
  ${Q} #pdm-veu button.on{border-color:var(--tinta);box-shadow:inset 0 0 0 1px var(--tinta)}
  ${Q} .sidebar-link.active{color:var(--tinta);border-left-color:currentColor}

  /* cor clara escrita na folha do app */
  ${Q} :is(.forn-header,#toast){background:var(--card2);color:var(--text)}
  ${Q} #toast.ok{color:var(--txt-green)}
  ${Q} #toast.err{color:var(--txt-red)}
  ${Q} :is(.badge,.chip,.status-badge){background:var(--card2);color:var(--text)}
  ${Q} :is(.badge-r,.chip-rascunho,.s-div){background:color-mix(in srgb,#F59E0B 22%,var(--card))}
  ${Q} :is(.badge-c,.chip-confirmado,.s-ok){background:color-mix(in srgb,#10B981 22%,var(--card))}
  ${Q} :is(.badge-e,.chip-enviado,.s-devolvido){background:color-mix(in srgb,#8B5CF6 24%,var(--card))}
  ${Q} .s-aguardando{background:color-mix(in srgb,#3B82F6 22%,var(--card))}
  ${Q} .s-cancel{background:color-mix(in srgb,#EF4444 20%,var(--card))}
  ${Q} :is(.prod-est,.prod-prov,.prod-vig) .val,${Q} :is(.todos-loja-est,.todos-loja-prov,.todos-loja-vig) .v{color:var(--text)!important}
  ${Q} :is(.qty-input,.qty-input-sm,.form-input,.form-select,.forn-contato,.filtro-input,.filtro-select){background:var(--campo)}
  ${Q} :is(.qty-input,.qty-input-sm):focus{background:var(--campo);box-shadow:inset 0 0 0 2px #3B82F6}
  ${Q} :is(input,textarea)::placeholder{color:var(--muted);opacity:1}
  ${Q} :is(.store-tab,.toggle-modo-btn).ativo{background:var(--forte);border-color:var(--forte);color:#fff}
  ${Q} .store-tab .contagem{opacity:1}
  ${Q} :is(.btn-orange,.btn-primary,.btn-salvar-forn){background:var(--forte)}
  ${Q} .btn-success{background:#15803D;border-color:#15803D;color:#fff}
  ${Q} .btn-danger{background:color-mix(in srgb,#EF4444 18%,var(--card));color:var(--text)}
  ${Q} .dia-btn.on{background:#1D4ED8;border-color:#1D4ED8;color:#fff}
  ${Q} .toggle-ativo.off{background:var(--muted)}
  ${Q} .inativo{opacity:.7}
  ${Q} .diverg-btn{color:var(--txt-red);border-color:color-mix(in srgb,var(--txt-red) 50%,transparent)}
  ${Q} .urg-btn{color:var(--txt-amber);border-color:color-mix(in srgb,var(--txt-amber) 50%,transparent)}
  ${Q} .semana-btn{color:var(--txt-blue);border-color:color-mix(in srgb,var(--txt-blue) 50%,transparent)}
  ${Q} .diverg-btn.ativo{background:#B91C1C;border-color:#B91C1C;color:#fff}
  ${Q} .urg-btn.ativo{background:#B45309;border-color:#B45309;color:#fff}
  ${Q} .urg-btn.ativo.finalizada{background:#15803D;border-color:#15803D;color:#fff}
  ${Q} .semana-btn.ativo{background:#1D4ED8;border-color:#1D4ED8;color:#fff}
  ${Q} .trio-confirmar-btn.sim{color:var(--txt-green)}
  ${Q} .trio-confirmar-btn.err{color:var(--txt-red)}
  ${Q} .guia-steps li::before{background:var(--forte)}
  ${Q} .guia-ui{color:var(--tinta)}
  ${Q} .todos-loja-row{border-bottom-color:var(--border)}
  ${Q}${DENTRO}[style*="background:#e8850a1a"]{color:var(--txt-amber)!important}
  ${Q}${DENTRO}[style*="background:#1f9d551a"]{color:var(--txt-green)!important}
  ${Q}${DENTRO}:is([style*=";color:var(--primary)"],[style^="color:var(--primary)"],[style*=";color:var(--primary-d)"]){color:var(--tinta)!important}
  ${Q}${DENTRO}[style*="background:var(--primary)"]{background:var(--forte)!important}
  ${Q}${DENTRO}button[style*="background:#ef4444" i]{background:#B91C1C!important}
  ${Q}${DENTRO}button:is([style*="background:#059669" i],[style*="(135deg,#059669" i]){background:#15803D!important}
  ${Q} #modal-box [style*="background:#FEF3C7" i]{--text:#1A1D23;--muted:#4A5567;--campo:#fff;--border:rgba(0,0,0,.18);--esq:light}   /* aviso claro em todos os tons */
  ${window.gnPedidosTintas(Q + ' :is(#content,#modal-box,#pd-folha)')}
  }`;
  var st = document.createElement('style'); st.id = 'gn-pedidos-cores-css'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();
