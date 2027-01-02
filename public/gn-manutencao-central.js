/* ── Manutenção no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ──────────────────────────
   Pedido do Tiago (01/01/2027). Só layout: lista, prazos, status, gravação, reposição de louça, WhatsApp e PDF são os de sempre.
   A coluna, a lateral e a busca são as comuns (gn-central.js). Aqui:
     - Chamados abre com todos os tipos juntos (o filtro 'Todos', que já existia no celular) e os tipos viram botões no alto,
       com quantos estão abertos; a fila de lojas quebra de linha em vez de sumir à direita;
     - quatro números: abertos, urgentes, passou do prazo (a mesma SLA_CONFIG do selo do cartão) e em andamento;
     - cada chamado é uma linha: o que é, os selos, e o status com o Salvar. O HTML é o do _itemCardHtml, só arrumado por CSS;
     - à direita, "Precisa de você": urgentes e os mais atrasados, louça para repor e as lojas com mais chamados.
   Nenhuma função do app é trocada: renderLista e renderBotNav são embrulhadas só para saber quando redesenhar.
   Desliga: abaixo de 1100 px, login, gn_mn_pc = 'antigo' (padrão em tests/_env.js). Teste: tests/e2e/e2e_manutencao_central.js. */
(function () {
  'use strict';
  if (!window.gnCentral || window._mnCentral) return;
  var esc = gnCentral.esc, por = gnCentral.por;
  var FORA = ['Visitas', 'Gastos', 'Relatórios', 'Auditoria', 'Guia', 'Registrar', 'Utensílios'];
  var LOUCA = 'Utensílio / Louça', alvo = null;
  function id(i) { return document.getElementById(i); }
  function n(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  function emChamados() { return FORA.indexOf(S.filtro) < 0; }
  function curto(k) { return k === LOUCA ? 'Louça' : k === 'Ar Condicionado' ? 'Ar' : k === 'Fogão/Fritadeira' ? 'Fogão' : k; }
  // A mesma conta do selo do cartão (_itemCardHtml): dias desde a abertura contra o prazo do tipo.
  function dias(m) { return m._data ? Math.round((new Date(_isoHoje() + 'T12:00:00') - new Date(m._data + 'T12:00:00')) / 864e5) : 0; }
  function prazo(m) { var c = SLA_CONFIG[m.tipo || 'Estrutura'], d = dias(m); return !c || !m._data ? 0 : d > c.critico ? 2 : d > c.normal ? 1 : 0; }
  function idade(m) { var d = dias(m); return d <= 0 ? 'aberto hoje' : 'há ' + n(d, 'dia', 'dias'); }
  function abertos() { return getItensChamados().filter(function (m) { return m.status !== 'Resolvido'; }); }

  // ── No alto de Chamados: quatro números e os tipos ──
  function topo() {
    var el = id('mnc-topo'), h1 = id('mnc-tit');
    if (!el) {
      el = document.createElement('div'); el.id = 'mnc-topo'; id('lista').parentNode.insertBefore(el, id('lista'));
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-mnc-tipo]'); if (b) setFiltro(b.getAttribute('data-mnc-tipo')); });
      h1 = document.createElement('h1'); h1.id = 'mnc-tit'; var cab = document.querySelector('#app .hdr > div'); cab.insertBefore(h1, cab.firstChild);
    }
    var t = emChamados() ? 'Chamados' : S.filtro;
    if (h1.textContent !== t) h1.textContent = t;
    var av = id('alertBanner'); av.classList.toggle('mnc-info', /^🔧/.test(av.textContent));
    if (!emChamados() || (window._mnNaoLeu && window._mnNaoLeu())) { por(el, ''); return; }   // não leu: número nenhum, nem zero
    var b = abertos(), q = {}, urg = 0, atr = 0, and = 0;
    b.forEach(function (m) { var k = m.tipo || 'Estrutura'; q[k] = (q[k] || 0) + 1; if (m.prioridade === 'Urgente') urg++; if (prazo(m)) atr++; if (m.status === 'Em andamento') and++; });
    function num(v, l, s, cor) { return '<div><b' + (cor && v ? ' style="color:var(' + cor + ')"' : '') + '>' + v + '</b><span>' + l + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>'; }
    function chip(k, ic, nome, v) { return '<button type="button" data-mnc-tipo="' + esc(k) + '" aria-pressed="' + (S.filtro === k) + '" class="' + (S.filtro === k ? 'on' : '') + (v ? '' : ' zero') + '">' + ic + ' ' + esc(nome) + ' <b>' + v + '</b></button>'; }
    por(el, '<div class="mnc-nums">' + num(b.length, 'abertos', _separadoTxt(b)) + num(urg, 'urgentes', '', '--erro') + num(atr, 'passaram do prazo', '', '--warn') + num(and, 'em andamento', '') + '</div>' +
      '<div class="mnc-tipos" role="group" aria-label="Tipo de chamado">' + chip('Todos', '🛠️', 'Todos', b.length) + TIPOS.map(function (x) { return chip(x.key, x.icon, curto(x.key), q[x.key] || 0); }).join('') + '</div>');
  }

  // ── À direita ──
  function linha(cor, tit, sub, dado, num, on) { return '<button type="button" ' + dado + ' class="' + (sub ? '' : 'uma') + (on ? ' on' : '') + '"><i class="' + cor + '"></i><b>' + esc(tit) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '<span>' + (num == null ? '›' : num) + '</span></button>'; }
  function lado() {
    var b = abertos(), cons = b.filter(function (m) { return !_ehLouca(m); }), louca = b.length - cons.length, rede = isMaster() && S.lojaFiltro === 'Todas', h = '<h2>Precisa de você</h2>';
    var l = cons.filter(function (m) { return m.prioridade === 'Urgente' || prazo(m) === 2; }).sort(function (x, y) { return (y.prioridade === 'Urgente') - (x.prioridade === 'Urgente') || dias(y) - dias(x); });
    alvo = l;
    if (!b.length) return h + '<p class="al v">Nenhum chamado aberto' + (rede ? ' nas lojas' : '') + '.</p>';
    if (!l.length) h += '<p class="al v">Nada urgente nem com prazo estourado.</p>';
    else h += l.slice(0, 7).map(function (m, i) { var u = m.prioridade === 'Urgente'; return linha(u ? 'r' : 'a', m.descricao || m.tipo || 'Chamado', [rede ? m._loja : m.setor, (u ? 'urgente, ' : '') + idade(m)].filter(Boolean).join(' · '), 'data-mnc-item="' + i + '"'); }).join('') +
      (l.length > 7 ? '<p>E mais ' + (l.length - 7) + ' na lista, do mais grave para o mais leve.</p>' : '');
    if (louca) h += '<h3>Louça para repor</h3>' + linha('z', n(louca, 'louça na lista', 'louças na lista'), 'marcar Resolvido devolve ao saldo da loja', 'data-mnc-ir="' + LOUCA + '"');
    var conf = S.itens.filter(function (m) { return m._source === 'oficial' && m.status === 'Resolvido' && !m.confirmado_loja && (S.lojaFiltro === 'Todas' || m._loja === S.lojaFiltro); });
    if (conf.length) h += '<h3>Resolvido, falta a loja confirmar (' + conf.length + ')</h3>' + conf.slice(0, 4).map(function (m) { return linha('a', m.descricao || m.tipo, m._loja, isMaster() ? 'data-mnc-ir="Registrar"' : 'data-mnc-conf="' + esc(m.tipo || 'Estrutura') + '"'); }).join('');
    if (isMaster()) {
      var q = {}, u = {}; _pendentesRede().forEach(function (m) { q[m._loja] = (q[m._loja] || 0) + 1; if (m.prioridade === 'Urgente') u[m._loja] = (u[m._loja] || 0) + 1; });
      var k = Object.keys(q).sort(function (x, y) { return q[y] - q[x] || x.localeCompare(y); });
      if (k.length) h += '<h3>Abertos por loja</h3>' + k.map(function (x) { return linha(u[x] ? 'r' : '', x, '', 'data-mnc-loja="' + esc(x) + '"', q[x], S.lojaFiltro === x); }).join('') + (rede ? '' : linha('', 'Ver todas as lojas', '', 'data-mnc-loja="Todas"'));
    }
    return h;
  }
  function _pendentesRede() { return S.itens.filter(function (m) { return m.status !== 'Resolvido' && !_lojaInativa(m._loja); }); }

  // Leva até o chamado: abre a loja dele na lista, rola e destaca.
  async function mostrar(m) {
    if (!m) return;
    if (!emChamados() || (S.filtro !== 'Todos' && S.filtro !== (m.tipo || 'Estrutura'))) await setFiltro('Todos');
    if (S.busca) { S.busca = ''; var bi = id('busca-input'); if (bi) bi.value = ''; }
    S.lojasPendAbertas.add(m._loja); renderLista();
    // o mesmo id pode existir em duas lojas: vale o do grupo certo
    var s = [].filter.call(document.querySelectorAll('#lista select'), function (e) { return e.id === 'sel-' + m.id && e.closest('.loja-group').getAttribute('data-k') === m._loja; })[0], c = s && s.closest('.icard'); if (!c) return;
    c.scrollIntoView({ block: 'center' });
    c.classList.add('mnc-aqui'); setTimeout(function () { c.classList.remove('mnc-aqui'); }, 2200);
  }
  async function clique(b) {
    var a = function (k) { return b.getAttribute('data-mnc-' + k); };
    if (a('item') !== null) return mostrar((alvo || [])[+a('item')]);
    if (a('ir')) { await setFiltro(a('ir')); window.scrollTo(0, 0); }
    if (a('conf')) { S.mostrarResolvidos = true; await setFiltro(a('conf')); }
    if (a('loja')) { await setLojaFiltro(a('loja')); window.scrollTo(0, 0); }
  }

  var css = `
  #mnc-topo,#mnc-tit{display:none}
  @media @PC{
    body.cen-on #app{min-height:100vh;padding-bottom:40px}
    body.cen-on .hdr{background:var(--bg);border-bottom:1px solid var(--lin);padding:10px var(--lat);min-height:66px}
    body.cen-on .hdr :is(.hdr-title,.hdr-right > div){display:none!important}
    body.cen-on #mnc-tit{display:block;font-size:23px;font-weight:850;letter-spacing:-.5px;line-height:1.2;margin:0}
    body.cen-on .hdr-sub{font-size:13.5px;margin:0}
    body.cen-on .btn-ref{width:42px;height:42px;border-radius:14px;font-size:17px;padding:0;background:var(--card);border-color:var(--lin);box-shadow:var(--sobe)}
    body.cen-on #pendBadge{display:none!important}
    body.cen-on #alertBanner{position:fixed;z-index:70;bottom:24px;left:calc(50% + (96px - var(--lado)) / 2);transform:translateX(-50%);margin:0;font-size:14.5px;border-radius:16px;padding:12px 18px;box-shadow:0 10px 30px rgba(0,0,0,.35);max-width:560px}
    body.cen-on #alertBanner.mnc-info{display:none}   /* "N itens pendentes" ao abrir: já é o primeiro número da tela */
    body.cen-on #alertBanner button{padding:4px 8px;color:#1A1D23}
    body.cen-on :is(#aviso-guia-bar,#offline-banner){margin:12px var(--lat) 0!important}

    /* filtros */
    body.cen-on .filtros-wrap{border:0;padding:12px var(--lat) 0;display:grid;grid-template-columns:auto minmax(0,1fr) minmax(200px,290px);gap:9px 12px;align-items:center}
    body.cen-on #loja-row-wrap{grid-column:1/-1;display:flex;gap:12px;align-items:flex-start}
    body.cen-on .filtro-label{font-size:13.5px;letter-spacing:0;text-transform:none;padding:0;min-width:52px;font-weight:700}
    body.cen-on #loja-row-wrap .filtro-label{padding-top:8px}
    body.cen-on .filtro-row{flex-wrap:wrap;overflow:visible;padding:0;gap:7px}
    body.cen-on .chip{font-size:13.5px;padding:0 13px;min-height:36px;border-color:var(--lin);background:var(--card);box-shadow:var(--sobe)}
    body.cen-on .chip:hover{border-color:var(--b3);color:var(--txt)}
    body.cen-on .chip.sel,body.cen-on .chip.loja-chip.sel{background:color-mix(in srgb,var(--laranja) 20%,var(--card));border-color:color-mix(in srgb,var(--laranja) 60%,transparent);color:var(--txt)}
    body.cen-on #busca-row{padding:0!important}
    body.cen-on #busca-input{min-height:42px;border-radius:21px!important;padding:0 17px!important;font-size:14.5px!important;border-color:var(--lin)!important;background:var(--card)!important}

    /* números e tipos */
    body.cen-on #mnc-topo:not(:empty){display:block;padding:14px var(--lat) 0}
    .mnc-nums{display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:10px}
    .mnc-nums > div{background:var(--card);border:1px solid var(--lin);border-radius:18px;box-shadow:var(--sobe);padding:12px 16px}
    .mnc-nums b{display:block;font-size:31px;font-weight:850;line-height:1.1;letter-spacing:-.6px;font-variant-numeric:tabular-nums}
    .mnc-nums span{font-size:14px;color:var(--mut)}
    .mnc-nums small{font-size:13px;color:var(--mut)}.mnc-nums small::before{content:" · "}
    .mnc-tipos{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
    .mnc-tipos button{min-height:38px;border:1px solid var(--lin);background:var(--card);color:var(--txt);border-radius:999px;padding:0 13px;font-family:inherit;font-weight:700;font-size:13.5px;box-shadow:var(--sobe);cursor:pointer}
    .mnc-tipos button:hover{border-color:var(--b3)}
    .mnc-tipos button:active{transform:translateY(2px)}
    .mnc-tipos button.zero{color:var(--mut)}.mnc-tipos button.zero b{font-weight:600}
    .mnc-tipos button.on{background:var(--forte);border-color:var(--forte);color:#fff}
    :root[data-acabamento="metal"] .mnc-tipos button.on{background:var(--laranja);border-color:var(--laranja);color:var(--dq-sobre,#fff)}

    /* lista: lojas em duas colunas; a aberta usa a largura toda, com uma linha por chamado */
    body.cen-on #lista{padding:16px var(--lat) 20px;gap:12px}
    body.cen-on[data-cen=Chamados] #lista{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:dense;align-items:start}
    body.cen-on[data-cen=Chamados] #lista > :not(.loja-group),body.cen-on[data-cen=Chamados] #lista > .loja-group:has(.loja-group-itens){grid-column:1/-1}
    body.cen-on[data-cen=Chamados] #lista > :first-child{display:none!important}
    body.cen-on[data-cen=Chamados] #lista > div[style*="uppercase"]{font-size:15px!important;text-transform:none!important;letter-spacing:0!important;color:var(--txt)!important;margin:0!important}
    body.cen-on .loja-group{margin:0;border-radius:18px;border-color:var(--lin);box-shadow:var(--sobe)}
    body.cen-on .loja-group-hdr{padding:13px 16px;min-height:52px}
    body.cen-on .loja-group-hdr:hover{background:color-mix(in srgb,var(--laranja) 6%,var(--card))}
    body.cen-on .loja-group-nome{font-size:16px}
    body.cen-on .loja-group-count{font-size:14px;min-width:34px;text-align:center}
    body.cen-on .loja-group-itens{padding:0;gap:0}
    body.cen-on :is(.bstatus,.btipo){font-size:12.5px!important;padding:3px 10px}
    body.cen-on .ibadges > span[style*="font-size:9px"]{font-size:12.5px!important}
    body.cen-on .icard{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(200px,1.1fr) 240px;gap:0 14px;align-items:center;padding:11px 16px;border-radius:16px;border-color:var(--lin);border-left-width:4px}
    body.cen-on .icard.pendente{border-left-color:#DC2626}body.cen-on .icard.andamento{border-left-color:#D97706}body.cen-on .icard.resolvido{border-left-color:#16A34A;opacity:1}
    body.cen-on .loja-group .icard{border-radius:0;border-width:1px 0 0 4px;box-shadow:none}
    body.cen-on .loja-group .iloja{display:none}
    body.cen-on .icard:hover{background:color-mix(in srgb,var(--laranja) 4%,var(--card))}
    body.cen-on .icard .ibody{grid-area:1/1;padding:0;display:flex;flex-flow:row wrap;gap:1px 10px;align-items:baseline}
    body.cen-on .icard .ibody > *{flex:0 1 auto}
    body.cen-on .icard .idesc{order:-1;flex:1 0 100%;font-size:15px;font-weight:700;overflow-wrap:anywhere}
    body.cen-on .icard .iloja{font-size:14px}
    body.cen-on .icard :is(.isetor,.icontato){font-size:13.5px}
    body.cen-on .icard .foto-thumb{order:-2;width:54px;height:54px}
    body.cen-on .icard .ihead{grid-area:1/2;padding:0;flex-direction:column;gap:4px}
    body.cen-on .icard .imeta{font-size:13px}
    body.cen-on .icard .iactions{grid-area:1/3;padding:0;border:0;flex-wrap:wrap;justify-content:flex-end}
    body.cen-on .status-sel{font-size:14px;min-height:40px;border-radius:12px;padding:0 10px;border-color:var(--lin);min-width:0}
    body.cen-on .btn-save{font-size:14px!important;min-height:40px;border-radius:12px;background:var(--forte)}
    :root[data-acabamento="metal"] body.cen-on .btn-save{background:var(--laranja)}
    body.cen-on .btn-save[style*="#7f1d1d"]{background:#7f1d1d!important;color:#fff!important}
    body.cen-on .btn-save[style*="--ok"]{background:#15803D!important;color:#fff!important}
    body.cen-on .icard.mnc-aqui{outline:3px solid var(--laranja);outline-offset:-3px}
    body.cen-on .isetor[style*="#B45309"]{color:var(--warn)!important}
    body.cen-on .isetor[style*="#991B1B"]{color:var(--erro)!important}
    body.cen-on .icontato{color:var(--azul)}

    :root[data-tema="escuro"] body.cen-on .btipo{color:var(--txt)!important}
    body.cen-on #app [style*="solid #E1E4E9"]{border-color:var(--lin)!important}

    /* relatórios */
    body.cen-on #lista > :is(.relat-wrap,.visitas-wrap,.gastos-wrap){padding:0;width:100%}
    body.cen-on .relat-wrap{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
    body.cen-on .relat-wrap > :is(:first-child,.relat-summary-grid){grid-column:1/-1;margin:0}
    body.cen-on .relat-wrap > :first-child{text-align:left!important;padding:0!important}
    body.cen-on .relat-card{margin:0;border-radius:18px;border-color:var(--lin);box-shadow:var(--sobe);padding:16px}
    body.cen-on .relat-card ~ .relat-card ~ .relat-card{grid-column:1/-1}
    body.cen-on .relat-card-title{font-size:16px;color:var(--txt)}
    body.cen-on .relat-summary-cell{border-color:var(--lin);border-radius:16px;background:var(--card);padding:13px}
    body.cen-on .relat-summary-val{font-size:30px}body.cen-on .relat-summary-val[style*="18px"]{font-size:24px!important}
    body.cen-on .relat-summary-lab{font-size:13px;text-transform:none;letter-spacing:0}
    body.cen-on :is(.relat-tipo-label,.relat-loja-name){font-size:14.5px}
    body.cen-on .rbadge{font-size:13px}
    body.cen-on :is(.relat-tipo-row,.relat-loja-row){border-color:var(--lin)}
    body.cen-on .wpp-btn{order:-1;min-height:48px;background:#15803D;border-radius:24px;box-shadow:0 3px 0 rgba(0,0,0,.25);margin:0}
    body.cen-on .relat-wrap > :is(:first-child,.relat-summary-grid){order:-2}

    /* visitas e gastos: o que se preenche à esquerda, a lista em duas colunas */
    body.cen-on :is(.visitas-wrap,.gastos-wrap){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
    body.cen-on :is(.visitas-wrap,.gastos-wrap) > *{margin:0}
    body.cen-on :is(.visitas-stats,.gastos-total-bar,.gasto-add-btn,.visita-quick,.gasto-form,.visitas-wrap > .empty-state,.gastos-wrap > .empty-state){grid-column:1/-1}
    body.cen-on :is(.visitas-stats,.gastos-total-bar,.visita-quick,.gasto-form,.visita-card,.gasto-card,.gastos-loja-resumo){background:var(--card);border-color:var(--lin);border-radius:18px;box-shadow:var(--sobe)}
    body.cen-on .visita-card{border-left-width:4px;opacity:1}body.cen-on .visita-card.aberta{border-left-color:#D97706}body.cen-on .visita-card.fechada{border-left-color:#16A34A}
    body.cen-on .gastos-loja-resumo{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
    body.cen-on .glr-row{border-bottom:0}
    body.cen-on .gastos-total-val{font-size:28px}
    body.cen-on :is(.gastos-total-label,.visita-quick-title,.visita-form-label,.gasto-label,.visita-hora-lbl,.visitas-stats [style*="uppercase"],.gastos-total-bar [style*="uppercase"]){font-size:13.5px!important;text-transform:none!important;letter-spacing:0!important}
    body.cen-on .gasto-add-btn{min-height:50px;font-size:15px;border-radius:16px;border-color:var(--b3);color:var(--tinta)}
    body.cen-on :is(.gasto-form,.visita-quick){padding:18px}
    body.cen-on .gasto-form{max-width:760px}
    body.cen-on .gasto-form-title{font-size:17px;color:var(--txt)}
    body.cen-on :is(.gasto-input,.visita-form-input){font-size:15px!important;min-height:44px;border-radius:12px;border-color:var(--lin)}
    body.cen-on .gasto-btn{min-height:46px;font-size:15px;border-radius:14px}body.cen-on .gasto-btn.pri{background:var(--forte)}
    :root[data-acabamento="metal"] body.cen-on .gasto-btn.pri{background:var(--laranja)}
    body.cen-on :is(.visita-btn-said,.visita-btn-cheg){font-size:14.5px!important;min-height:42px}
    body.cen-on .visita-quick > .visita-btn-said{max-width:360px}
    body.cen-on :is(.visita-card-loja,.gasto-card-loja){font-size:15.5px}
    body.cen-on :is(.visita-card-oficial,.visita-card-date,.gasto-card-cat,.gasto-card-desc,.gasto-card-obs,.gasto-card-meta){font-size:13.5px}
    body.cen-on .gasto-card-val{font-size:18px}
    body.cen-on :is(.visita-hora-box,.visita-hora-aguard){border-color:var(--lin);font-size:14px}
    body.cen-on .visita-hora-val{font-size:17px}

    /* auditoria e registrar */
    body.cen-on[data-cen=Auditoria] #lista > div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    body.cen-on[data-cen=Auditoria] #lista > div > *{margin:0!important}
    body.cen-on[data-cen=Auditoria] #lista > div > :first-child,body.cen-on[data-cen=Auditoria] #lista .empty-state{grid-column:1/-1}
    body.cen-on[data-cen=Auditoria] #lista > div > [style*="card2"]{background:var(--card)!important;border-color:var(--lin)!important;border-radius:16px!important;box-shadow:var(--sobe)}
    /* selos de fundo claro fixo: letra mais escura */
    body.cen-on #app .bstatus[style*="color:#DC2626"]{color:#A8161F!important}
    body.cen-on #app .bstatus[style*="color:#D97706"]{color:#7A3E00!important}
    body.cen-on #app .bstatus[style*="color:#C2410C"]{color:#9A3208!important}
    body.cen-on #app .bstatus[style*="color:#16A34A"]{color:#126029!important}
    body.cen-on #app button[style*="#25D366"]{background:#15803D!important;min-height:38px;border-radius:12px!important;padding:0 14px!important}
    body.cen-on #lista [style*="color:var(--ouro)"]{color:var(--txt)!important}
    body.cen-on #lista [style*="color:#DC2626"]:not([style*="background"]){color:var(--erro)!important}
    body.cen-on #lista [style*="color:#D97706"]:not([style*="background"]){color:var(--warn)!important}
    body.cen-on #lista [style*="color:#16A34A"]:not([style*="background"]){color:var(--ok)!important}
    body.cen-on[data-cen=Registrar] #lista > div{display:grid;gap:10px}
    body.cen-on[data-cen=Registrar] #lista > div > *{margin:0!important}
    body.cen-on[data-cen=Registrar] .icard{grid-template-columns:minmax(0,1.3fr) minmax(170px,1fr) 300px;box-shadow:var(--sobe)}

    /* guia */
    body.cen-on :is(.guia-intro,.guia-acc){font-size:14.5px;border-color:var(--lin);border-radius:16px}
    body.cen-on .guia-acc{background:var(--card)}
    body.cen-on .guia-acc summary{font-size:16px;min-height:54px}
    body.cen-on :is(.guia-steps li,.guia-plain li){font-size:15px}
    body.cen-on .guia-field{border-color:var(--lin)}body.cen-on .guia-field :is(b,span){font-size:14px}
    body.cen-on :is(.guia-badge,.guia-sub,.guia-num){font-size:13px!important;letter-spacing:0;text-transform:none}
    body.cen-on .guia-ui{color:var(--tinta)}
    body.cen-on #lista > .guia-acc{margin:0}
    body.cen-on .empty-state{font-size:16px}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){
    body.cen-on .icard,body.cen-on[data-cen=Registrar] .icard{grid-template-columns:minmax(0,1fr) 262px;gap:5px 12px}
    body.cen-on .icard .ihead{grid-area:2/1;flex-direction:row;align-items:center}
    body.cen-on .icard .iactions{grid-area:1/2/3/3}
    body.cen-on .filtros-wrap{grid-template-columns:auto minmax(0,1fr)}
    body.cen-on #busca-row{grid-column:1/-1}
  }
  @media screen and (min-width:1700px){ body.cen-on .chip{padding:0 11px} }
  `;

  var C = window._mnCentral = gnCentral.ligar({
    nome: 'manutencao', chave: 'gn_mn_pc', css: css, dica: 'Tela, loja ou tipo de chamado',
    aberto: function () { var a = id('app'); return !!a && !a.classList.contains('hidden') && !!S.usuario; },
    vez: function () { return emChamados() ? 'Chamados' : S.filtro; },
    partes: function () {
      var u = abertos().filter(function (m) { return m.prioridade === 'Urgente'; }).length;
      return [['Chamados', '🛠️', 'Chamados', u], ['Visitas', '📍', 'Visitas'], ['Gastos', '💰', 'Gastos'], ['Relatórios', '📊', 'Relatórios']].filter(function (p) { return p[0] !== 'Gastos' || !_mnEnxuto(); }).concat(isMaster() ? [['Registrar', '📋', 'Registrar']] : []);
    },
    minis: function () { return [['Auditoria', '📜 Auditoria'], ['Guia', '📖 Guia']]; },
    ir: function (k) { if (k === 'sair') doLogout(); else setFiltro(k === 'Chamados' ? 'Todos' : k); },
    lado: lado, clique: clique, desenho: topo,
    busca: function () {
      var l = TIPOS.map(function (t) { return { e: t.icon, n: t.key, t: 'tipo de chamado', f: function () { setFiltro(t.key); } }; });
      if (isMaster()) l = l.concat(['Todas'].concat(LOJAS_LISTA).map(function (x) { return { e: '🏪', n: x === 'Todas' ? 'Todas as lojas' : x, t: 'loja', f: function () { setLojaFiltro(x); } }; }));
      return l;
    },
    // Ligou: abre com todos os tipos. Desligou: o menu antigo não tem "Todos" e volta ao primeiro tipo (renderBotNav).
    aoMudar: function (on) {
      if (!C.aberto) return;
      if (on && emChamados()) S.filtro = 'Todos';
      if (!on && S.filtro === 'Todos' && !(window.gnManutMenuQuerTodos && gnManutMenuQuerTodos())) S.filtro = TIPOS[0].key;
      if (S.usuario) setFiltro(S.filtro);
    }
  });
  C.aberto = true;
  var antes = window.gnManutMenuQuerTodos;
  window.gnManutMenuQuerTodos = function () { return C.quer() || !!(antes && antes()); };

  ['renderBotNav', 'renderLista'].forEach(function (nome) {
    var orig = window[nome];
    window[nome] = function () { var r = orig.apply(this, arguments); C.atualizar(); return r; };
  });
  function iniciar() {
    if (C.quer() && S.filtro === 'Estrutura' && !(S.itens || []).length) S.filtro = 'Todos';
    new MutationObserver(C.atualizar).observe(id('app'), { attributes: true, attributeFilter: ['class', 'style'] });
    C.atualizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
