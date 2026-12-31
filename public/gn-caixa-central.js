/* ── CAIXA no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ───────────────────────────────
   Pedido do Tiago (31/12/2026, "Pode fazer já o caixa"): depois do Painel, da Home, do Check-list, do Lojas,
   do Pedidos e do RH, o Caixa no mesmo layout. Só layout: contas, travas, senhas, gravação, fechamento,
   WhatsApp, PDF e impressão iguais.

   O que muda numa tela de 1100 px ou mais:
     - com um caixa aberto, o menu lateral (#sidebar-nav) vira uma coluna: Home, Recebido, Saídas, Sem 10%,
       Suprimento, Fechar (com o número do que falta), Histórico, Buscar, Guia;
     - o total do turno e "Falta para fechar" ficam presos à direita. A lista é LIDA do Pré-fechamento de
       sempre (#preFecharCheck, por window._cxFalta do gn-caixa-menu.js) e o toque leva ao campo. Quem decide se
       fecha continua sendo o fecharCaixa();
     - Recebido, Saídas, Sem 10% e Suprimento põem o que se digita ao lado do que já foi lançado. O Fechar usa
       duas colunas: as seções são as MESMAS, só mudam de lugar (arrumar) e voltam à ordem quando a central sai;
     - Buscar (/ ou Ctrl+K) acha aba, parte do Fechar e forma de recebimento (abre a janela de lançar);
     - as telas de caixas, turno e bloqueio usam a largura; abre no escuro enquanto o aparelho não escolheu tema.

   Onde NÃO vale: abaixo de 1100 px e gn_cx_pc = 'antigo' (o botão "Antigo" grava isso; no menu antigo aparece
   "Layout 2027" para voltar). 'antigo' também é o padrão das suítes (tests/_env.js).
   Teste: tests/e2e/e2e_caixa_central.js. */
(function () {
  'use strict';
  if (window._cxCentral) return;
  var CHAVE = 'gn_cx_pc';                 // 'antigo' desliga
  var MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  // [aba, ícone, nome na coluna, título, explicação na busca]. Aba nova no app: uma linha aqui.
  var ABAS = [['receb', '💵', 'Recebido', 'Recebido', 'lançar o que entrou'], ['saidas', '📤', 'Saídas', 'Saídas', 'o que saiu do caixa'], ['dez', '⚠️', 'Sem 10%', 'Notas sem 10%', 'mesa que não pagou os 10%'],
    ['supr', '📦', 'Suprim.', 'Suprimento', 'fundo de caixa e notas'], ['fechar', '🔒', 'Fechar', 'Fechar o caixa', 'conferência e fechamento'], ['hist', '📅', 'Histórico', 'Histórico', 'últimos 30 turnos']];
  // Partes do Fechar que a busca acha: [nome, explicação, onde].
  var PARTES = [['Repique', 'gorjeta em dinheiro', '#repiqueInput'], ['Feijoada e rodízio', 'quantidade vendida', '#secBuffet'], ['Cover da banda', 'quantidade de covers', '#secCover'], ['Valor encontrado em caixa', 'conferência de caixa', '#valorEncontrado'],
    ['Conferência por bandeira', 'valor do sistema', '#secConfBandeiras'], ['Total do sistema', 'conferência com o sistema', '#totalSistema'], ['Foto do caixa do sistema', 'comprovante', '#fotoSistemaBox'], ['Cancelamentos do dia', 'lançar ou assinar que não houve', '#secCancel'],
    ['Prato que voltou ou foi refeito', 'gasto de carne', '#secRefeito'], ['Transferências de mesa', 'lançar ou assinar que não houve', '#secTransf'], ['Observação', 'recado para o RH', '#obsGerenteInput'], ['WhatsApp, PDF e impressão', 'relatórios do turno', '#btnWhats'], ['Marcar como fechado', 'fim do caixa', '#btnFechar']];
  var imprimindo = false, sel = 0, relogio = 0, ordem = null, preparado = null, desenhando = false;

  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function escp(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && larga(); }
  function aVista(i) { var a = id(i); return !!a && !a.classList.contains('hidden'); }
  function logado() { return aVista('app') && !!S.fech; }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  function aba() { var t = document.querySelector('#app > .tabs .tab.on'); return t ? t.getAttribute('data-p') : 'receb'; }
  function mostra(e) { return !!e && getComputedStyle(e).display !== 'none'; }

  // Letras miúdas sobem no computador.
  var LETRAS = { 9: 12, 10: 12.5, 10.5: 13, 11: 13, 11.5: 13.5, 12: 14, 12.5: 14, 13: 14.5 };
  var DENTRO = ':is(#app,#telaHome,#telaTurno,#telaBloqueioCaixa,.modal-overlay)';
  var letras = Object.keys(LETRAS).map(function (t) {
    return 'body.cxc ' + DENTRO + ' :is([style*="font-size:' + t + 'px"],[style*="font-size: ' + t + 'px"]):not(svg *){font-size:' + LETRAS[t] + 'px!important}';
  }).join('\n');

  // Cor de letra escrita à mão no app segue o tema. Fica de fora quem tem fundo cheio próprio.
  var TINTAS = [['--cxc-verm', '#DC2626 #B91C1C'], ['--cxc-amar', '#D97706 #92400E'], ['--cxc-verd', '#16A34A #15803D'], ['--cxc-roxo', '#7C3AED']];
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(', '); }
  var FUNDO = ':not([style*="background:#"],[style*="background: rgb("],[style*="background:#"] *,[style*="background: rgb("] *)';
  var tintas = TINTAS.map(function (t) {
    var a = [];
    t[1].split(' ').forEach(function (h) {
      [';color:' + h, '; color:' + h, '; color: rgb(' + rgb(h) + ')'].forEach(function (x) { a.push('[style*="' + x + '" i]'); });
      ['color:' + h, 'color: rgb(' + rgb(h) + ')'].forEach(function (x) { a.push('[style^="' + x + '" i]'); });
    });
    return 'body.cxc ' + DENTRO + ' :is(' + a.join(',') + ')' + FUNDO + '{color:var(' + t[0] + ')!important}';
  }).join('\n');

  var css = `
  #cxc-col,#cxc-tit,#cxc-lado,.cxc-voltar,.cxc-busca{display:none}
  .cxc-gr{display:contents}
  @media ${TELA}{
    .cxc-voltar{display:flex;align-items:center;gap:9px;margin:10px 14px 0;padding:8px 12px;border-radius:999px;border:1px solid var(--linha);background:var(--graf2);color:var(--txt);font-weight:700;font-size:13px;font-family:inherit;cursor:pointer}
    /* cores: só variáveis. A paleta clara e a escura são as do app; aqui entram as que viram letra */
    body.cxc{--b3:rgba(0,0,0,.24);--mut:#4A5567;--ouro:#7A4A00;--ok:#126029;--erro:#A8161F;--err:#A8161F;--laranja:#C2410C;--lar:#9A3F06;--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--esq:light;--cxc-verm:#A8161F;--cxc-amar:#7A4A00;--cxc-verd:#126029;--cxc-roxo:#5B21B6}
    :root[data-tema="escuro"] body.cxc{--b3:rgba(255,255,255,.24);--mut:#BAC2CF;--linha:#333A47;--ouro:#F2C45A;--ok:#6EE7A8;--erro:#FCA5A5;--err:#FCA5A5;--lar:#FDBA74;--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25);--esq:dark;--cxc-verm:#FCA5A5;--cxc-amar:#FBBF24;--cxc-verd:#6EE7A8;--cxc-roxo:#C9A6FF}
    body.cxc{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;padding-left:0;font-size:15px}
    body.cxc #sidebar-nav{display:none}
    body.cxc button:focus-visible,body.cxc [tabindex]:focus-visible,body.cxc summary:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}
    body.cxc :is(#app,.modal-overlay,#telaTurno,#telaHome) :is(input,select,textarea){color-scheme:var(--esq);font-family:inherit}
    body.cxc :is(.val,.tot,.v,.sv,.dval,.n,.cb-app,.cb-dif,.cb-in){font-variant-numeric:tabular-nums}

    /* ── telas antes do caixa ── */
    body.cxc .logo{letter-spacing:0;font-weight:850;color:var(--txt)}
    body.cxc .logo-sub{letter-spacing:0;text-transform:none;font-size:15px;margin-bottom:26px}
    body.cxc :is(.card,.turno-card){border-radius:22px;box-shadow:var(--sobe);max-width:420px!important;padding:26px 24px}
    body.cxc :is(.card label,.form-group label,.turno-hint){font-size:13px;letter-spacing:0;text-transform:none;font-weight:600}
    body.cxc :is(.btn-pri,.btn-sec){border-radius:14px;letter-spacing:0;min-height:46px;box-shadow:var(--sobe);background:var(--graf2);color:var(--txt)}
    body.cxc .btn-pri{background:var(--laranja);color:#fff}
    body.cxc :is(.btn-pri,.btn-sec):hover{border-color:var(--b3);filter:brightness(1.06)}
    body.cxc .btn-pri[style*="6px 14px"]{min-height:38px;border-radius:12px}
    body.cxc .hist-item > .btn-pri{width:auto}
    body.cxc .turno-op{border-radius:14px;color:var(--txt)}
    body.cxc .turno-op.sel{border-color:var(--laranja);color:var(--txt);background:color-mix(in srgb,var(--laranja) 22%,var(--graf2))}
    body.cxc #telaHome > div:last-child{max-width:1000px!important;display:grid;grid-template-columns:1fr 1fr;gap:10px}
    body.cxc #telaHome > div:last-child > *{margin:0!important}
    body.cxc #telaHome > div:last-child > :is(#homeLoja,#homeConteudo){grid-column:1/-1}
    body.cxc :is(#homeConteudo,#homeOutraDataRes,#histMesConteudo){display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr));gap:10px;align-items:start;align-content:start}
    body.cxc :is(#homeConteudo,#homeOutraDataRes,#histMesConteudo) > *{grid-column:1/-1;margin:0!important;min-width:0}
    body.cxc :is(#homeConteudo,#homeOutraDataRes,#histMesConteudo) > .hist-item{grid-column:auto}
    body.cxc #homeConteudo > div[style*="uppercase"]{letter-spacing:0!important;text-transform:none!important;margin-top:8px!important;font-weight:700}
    body.cxc #homeConteudo > div:has(> #homeOutraDataInput){max-width:420px}
    body.cxc .hist-item{border-radius:16px;box-shadow:var(--sobe);padding:13px 16px;margin:0}
    body.cxc .hi-meta{font-size:13px}
    body.cxc :is(.chip,.hist-sts){font-size:12px;letter-spacing:0;padding:3px 10px;font-weight:800}
    body.cxc .hist-bt{font-size:13.5px;border-radius:12px;padding:0 14px}

    /* ── caixa aberto ── */
    body.cxc-on{--lado:320px;--larg:1240px;--lat:max(22px,calc((100% - var(--larg)) / 2));padding:0 var(--lado) 0 96px}

    /* coluna */
    body.cxc-on #cxc-col{display:flex;flex-direction:column;gap:5px;position:fixed;top:0;bottom:0;left:0;width:96px;box-sizing:border-box;z-index:110;background:var(--graf2);border-right:1px solid var(--linha);padding:10px 6px;overflow-y:auto;scrollbar-width:none}
    #cxc-col button{position:relative;flex:none;min-height:62px;border:1px solid transparent;background:none;border-radius:16px;font-family:inherit;font-weight:700;font-size:13px;line-height:1.15;color:var(--mut);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px;cursor:pointer}
    #cxc-col button b{font-size:22px;line-height:1;font-weight:400}
    #cxc-col button:hover{background:var(--graf3);color:var(--txt)}
    #cxc-col button.on{background:color-mix(in srgb,var(--laranja) 24%,var(--graf2));border-color:color-mix(in srgb,var(--laranja) 60%,transparent);color:var(--txt)}
    #cxc-col button:active{transform:translateY(2px)}
    #cxc-col hr{border:0;border-top:1px solid var(--linha);margin:1px 8px;flex:none;width:auto}
    #cxc-col .pe{margin-top:auto}
    #cxc-col .mini{min-height:34px;font-size:12.5px;border-color:var(--linha);background:var(--graf2);box-shadow:var(--sobe)}
    #cxc-col i{position:absolute;top:4px;right:16px;font-style:normal;min-width:19px;height:19px;border-radius:10px;background:#B45309;color:#fff;font-size:12px;font-weight:800;line-height:19px;text-align:center;padding:0 5px;box-sizing:border-box;box-shadow:0 0 0 2px var(--graf2)}

    /* topo */
    body.cxc-on .app-header{background:var(--graf);padding:12px var(--lat);gap:8px 12px;flex-wrap:wrap}
    body.cxc-on #cxc-tit{display:block;font-size:23px;font-weight:850;letter-spacing:-.5px;line-height:1.2;white-space:nowrap}
    body.cxc-on .hdr-loja{font-size:15px;color:var(--txt)}
    body.cxc-on .hdr-data{font-size:14px;margin:0}
    body.cxc-on #hdrTotal{display:none!important}
    body.cxc-on #consultaChip{letter-spacing:0!important;align-self:center}
    body.cxc-on .hdr-btns > button{min-height:40px;border-radius:14px!important;border:1px solid var(--linha)!important;background:var(--graf2)!important;font-size:14px!important;font-weight:700;padding:0 14px!important;box-shadow:var(--sobe)}
    body.cxc-on .hdr-btns > button:hover{border-color:var(--b3)!important}
    body.cxc-on .hdr-btns > button[title="Voltar ao início"]{display:none}
    body.cxc-on .hdr-btns > #btnSalvarTudo{background:var(--laranja)!important;border-color:var(--laranja)!important;color:#fff!important}
    body.cxc-on :is(#aviso-guia-bar,#offline-banner){margin:12px var(--lat) 0!important}
    body.cxc-on #aviso-guia-bar{background:var(--laranja)!important}

    /* centro */
    body.cxc-on .pane{padding:16px var(--lat) 40px}
    body.cxc-on .section-title{font-size:16px;letter-spacing:0;text-transform:none;color:var(--txt);font-weight:800;margin:0 0 8px}
    body.cxc-on .form-group :is(input,select,textarea){font-size:16px;border-radius:12px;min-height:46px;background:var(--graf2);width:100%}
    body.cxc-on .btn-add,body.cxc-on .btn-check{width:52px;height:46px;border-radius:12px}
    body.cxc-on .btn-add[style*="--ouro"]{background:#8A5A00!important}
    body.cxc-on .linha-item{padding:9px 0}
    body.cxc-on .linha-item .desc{font-size:15px;font-weight:600}
    body.cxc-on .linha-item .desc small{font-size:13px;font-weight:400}
    body.cxc-on .linha-item .val{font-size:16px}
    body.cxc-on .linha-item > button{min-width:36px;min-height:36px;border-radius:10px;font-size:16px!important}
    body.cxc-on .linha-item > button:hover{background:var(--graf3)!important}
    body.cxc-on .vazio{font-size:14.5px}
    body.cxc-on .err-txt{font-size:14px}
    body.cxc-on .pane :is([style*="uppercase"],.dif .dlbl,.guia-sub){letter-spacing:0!important;text-transform:none!important}
    body.cxc-on #consultaBanner{background:var(--graf3)!important;border:1px solid var(--linha)!important;color:var(--cxc-amar)!important;border-radius:14px;margin:12px var(--lat) 0;font-size:14px!important}

    /* Recebido, Saídas, Sem 10%, Suprimento: digita de um lado, o que já entrou do outro */
    body.cxc-on :is(#pane-receb,#pane-saidas,#pane-dez,#pane-supr):not(.hidden){display:grid;align-items:start;column-gap:24px;align-content:start}
    body.cxc-on #pane-receb{grid-template-columns:minmax(0,1fr) minmax(250px,320px);grid-template-rows:auto auto 1fr}
    body.cxc-on #divBannerDiverg{grid-column:1/-1}
    body.cxc-on #divBannerDiverg > div{margin:0 0 12px!important;border-radius:14px!important;padding:10px 16px!important}
    body.cxc-on #bandGrid{grid-row:2/-1;grid-template-columns:repeat(auto-fill,minmax(126px,1fr));gap:9px;margin:0}   /* as 17 formas cabem sem rolar num notebook */
    body.cxc-on #pane-receb > .section-title{grid-column:2;grid-row:2}
    body.cxc-on #listaReceb{grid-column:2;grid-row:3}
    body.cxc-on .band{border-radius:16px;padding:10px 12px;box-shadow:var(--sobe);gap:2px;min-height:86px}
    body.cxc-on .band:hover{border-color:var(--laranja)}
    body.cxc-on .band .cod{font-size:12px;text-transform:none}
    body.cxc-on .band .nm{font-size:14px;line-height:1.15}
    body.cxc-on .band .tot{font-size:16px;font-weight:800;margin-top:auto}
    body.cxc-on .band:is([style*="38, 38"],[style*="119, 6"],[style*="163, 74"]) .nm{color:inherit}

    body.cxc-on :is(#pane-saidas,#pane-dez){grid-template-columns:minmax(300px,400px) minmax(0,1fr);grid-template-rows:repeat(7,auto) 1fr}
    body.cxc-on :is(#pane-saidas,#pane-dez) > *{grid-column:1}
    body.cxc-on :is(#pane-saidas,#pane-dez) > .section-title{grid-column:2;grid-row:1}
    body.cxc-on :is(#listaSaidas,#listaDez){grid-column:2!important;grid-row:1/-1;padding-top:30px}
    body.cxc-on #pane-supr{grid-template-columns:minmax(300px,400px) minmax(0,1fr);grid-template-rows:auto auto auto auto 1fr}
    body.cxc-on #pane-supr > .supr-box{grid-column:1;grid-row:1/span 3}
    body.cxc-on #pane-supr > .form-row{grid-column:1;grid-row:4}
    body.cxc-on #pane-supr > .section-title{grid-column:2;grid-row:1}
    body.cxc-on #pane-supr > .section-title + .form-row{grid-column:2;grid-row:2}
    body.cxc-on #listaSupr{grid-column:2;grid-row:3/-1}
    body.cxc-on :is(.supr-box,.dez-box){border-radius:16px;box-shadow:var(--sobe);padding:14px 16px}
    body.cxc-on .supr-row{font-size:15px}
    body.cxc-on .supr-row.tot{font-size:16px}
    body.cxc-on .dez-box .dlabel{font-size:13px}

    /* Fechar */
    body.cxc-on #pane-fechar:not(.hidden){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start}
    body.cxc-on #pane-fechar > *{grid-column:1/-1;margin:0!important;min-width:0}
    body.cxc-on #pane-fechar > :is(#cxc-g-esq,#cxc-g-dir){grid-column:auto;display:grid;gap:12px;align-content:start}
    body.cxc-on #divBannerConf:empty{display:none}
    body.cxc-on #cxc-g-res{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start}
    body.cxc-on #cxc-g-pe{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start}
    body.cxc-on #cxc-g-pe:has(> #preFecharCheck:empty){grid-template-columns:1fr}
    body.cxc-on #preFecharCheck:empty{display:none}
    body.cxc-on #preFecharCheck > div{border-radius:16px!important;padding:14px 16px!important;margin:0!important;background:var(--graf2)!important;box-shadow:var(--sobe)}
    body.cxc-on #cxc-g-rel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
    body.cxc-on #cxc-g-rel > button{margin:0!important;border-radius:14px;min-height:46px;background:var(--graf2)!important;border:1px solid var(--linha)!important;color:var(--txt);box-shadow:var(--sobe);font-size:14px;letter-spacing:0;padding:6px 10px}
    body.cxc-on #cxc-g-rel > button:hover{border-color:var(--b3)!important}
    body.cxc-on #btnFechar{min-height:54px;border-radius:16px;font-size:17px;background:var(--laranja);border-color:var(--laranja);color:#fff;box-shadow:var(--sobe)}
    body.cxc-on #btnSalvarObs{color:var(--txt);border-radius:14px;min-height:44px;letter-spacing:0}
    body.cxc-on .secao{background:var(--graf2);border:1px solid var(--linha);border-radius:18px;padding:14px 16px;margin:0;box-shadow:var(--sobe);min-width:0}
    body.cxc-on .secao > h3{font-size:16px;letter-spacing:0;text-transform:none;color:var(--txt);font-weight:800;margin-bottom:10px}
    body.cxc-on .secao .form-group :is(input,select,textarea){background:var(--graf)}
    body.cxc-on .secao .dez-box{box-shadow:none;background:var(--graf);margin-bottom:8px}
    body.cxc-on .rl{font-size:14.5px;padding:7px 10px;gap:12px}
    body.cxc-on .rl .v{white-space:nowrap}
    body.cxc-on .conf-formula{font-size:14px;line-height:1.7;border-radius:12px}
    body.cxc-on .conf-formula small{font-size:12.5px}
    body.cxc-on .dif{border-radius:14px;padding:12px;margin:10px 0 0}
    body.cxc-on .dif .dlbl{font-size:13px;font-weight:600;margin-bottom:2px}
    body.cxc-on .dif.ok{background:color-mix(in srgb,var(--ok) 16%,var(--graf2))}
    body.cxc-on .dif.falta{background:color-mix(in srgb,var(--erro) 16%,var(--graf2))}
    body.cxc-on :is(.cb-ajuda,.cb-nota,.cb-usar,.cb-todas,.cb-vazio){font-size:13.5px}
    body.cxc-on :is(.cb-cab,.cb-linha){grid-template-columns:minmax(0,1fr) 92px 92px 98px;gap:8px;padding:6px 2px}
    body.cxc-on .cb-cab,body.cxc-on .cb-cab > *{font-size:12.5px!important;text-transform:none;letter-spacing:0}
    body.cxc-on .cb-linha > :is(.cb-nm,.cb-app,.cb-dif,.cb-in-cab){font-size:14px}
    body.cxc-on .cb-nm{white-space:normal;line-height:1.2}
    body.cxc-on .cb-in{font-size:14.5px;padding:7px 8px;border-radius:10px;background:var(--graf)}
    body.cxc-on .cb-in.falta{border-color:var(--cxc-amar)!important}
    body.cxc-on .cxc-pisca{animation:cxcPisca 1.4s ease-out 1}

    body.cxc-on #listaHist{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:10px;align-items:start}
    body.cxc-on #listaHist > *{grid-column:1/-1;margin:0!important}
    body.cxc-on #listaHist > .hist-item{grid-column:auto}
    body.cxc-on :is(.guia-intro,.guia-purpose){font-size:15px}
    body.cxc-on .guia-acc summary{font-size:15px}
    body.cxc-on :is(.guia-steps li,.guia-plain li,.guia-callout,.guia-legenda){font-size:14.5px}
    body.cxc-on .guia-steps li::before{font-size:12px;width:20px;height:20px;background:var(--laranja)}
    body.cxc-on .guia-ui{color:var(--lar);font-size:13px}
    body.cxc-on .guia-callout{color:var(--txt);background:var(--graf3)}
    body.cxc-on :is(.guia-badge,.guia-sub,.guia-field b,.guia-field span,.guia-acc summary .guia-num){font-size:13px}

    body.cxc :is(#app,#telaHome,.modal-overlay) [style*=";color:var(--laranja)"]{color:var(--lar)!important}
    body.cxc button[style*="background:var(--ouro)"]{background:#8A5A00!important}
    body.cxc .band [style*="opacity"]{opacity:1!important}
    body.cxc .conf-linha.on .cv{opacity:1;color:var(--mut)}
    body.cxc .secao > h3 small{font-size:13px}

    /* janelas: no meio da tela */
    body.cxc .modal-overlay{align-items:center;justify-content:center;padding:20px}
    body.cxc .modal-sheet{width:min(480px,100%);border:1px solid var(--linha);border-radius:22px;padding:22px 22px 24px;max-height:90vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.4)}
    body.cxc #modalHistoricoMes .modal-sheet{width:min(980px,100%)}
    body.cxc .modal-nm{color:var(--txt)}
    body.cxc .modal-cod{font-size:14px}
    body.cxc :is(.btn-cancel,.btn-ok,.btn-conferir){border-radius:14px;min-height:46px}
    body.cxc .btn-cancel{color:var(--txt)}
    body.cxc .conf-linha .ch{font-size:13px}
    body.cxc #cxGaveta{align-items:center!important;padding:20px}
    body.cxc #cxGaveta > div{border-radius:22px!important;padding:22px!important}
    body.cxc #toast{font-size:14.5px;z-index:320;bottom:26px}

    /* direita */
    body.cxc-on #cxc-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;background:var(--graf2);border-left:1px solid var(--linha);padding:18px 16px 24px;z-index:105;scrollbar-width:thin}
    #cxc-lado .g{font-size:34px;font-weight:850;letter-spacing:-1px;line-height:1.1;font-variant-numeric:tabular-nums}
    #cxc-lado .gl{font-size:14px;color:var(--mut);margin:2px 0 10px}
    #cxc-lado .li{display:flex;justify-content:space-between;gap:10px;width:calc(100% + 16px);margin:0 -8px;padding:7px 8px;border:0;border-radius:10px;background:none;color:var(--txt);font-family:inherit;font-size:14.5px;text-align:left;cursor:pointer}
    #cxc-lado .li:hover,#cxc-lado .fa:hover{background:var(--graf3)}
    #cxc-lado .li b{font-variant-numeric:tabular-nums;white-space:nowrap}
    #cxc-lado .li span{color:var(--mut)}
    #cxc-lado h3{font-size:19px;font-weight:850;margin:16px 0 4px;padding-top:16px;border-top:1px solid var(--linha);letter-spacing:-.3px}
    #cxc-lado h3 em{font-style:normal;color:var(--cxc-amar)}
    #cxc-lado p{font-size:14px;color:var(--mut);line-height:1.45;padding:4px 0}
    #cxc-lado p.ok{color:var(--ok);font-weight:750;font-size:15px}
    #cxc-lado .fa{display:grid;grid-template-columns:12px 1fr auto;gap:10px;align-items:center;width:calc(100% + 16px);margin:0 -8px;text-align:left;border:0;background:none;color:var(--txt);font-family:inherit;border-radius:12px;padding:9px 8px;cursor:pointer;font-size:14.5px;font-weight:700;line-height:1.3}
    #cxc-lado .fa i{width:11px;height:11px;border-radius:50%;background:#D97706}
    #cxc-lado .fa.r i{background:#DC2626}
    #cxc-lado .fa.r{margin-top:8px}
    #cxc-lado .fa small{display:block;font-size:13px;font-weight:500;color:var(--mut)}
    #cxc-lado .fa span{color:var(--mut);font-size:18px}

    /* busca */
    .cxc-busca.open{display:flex;position:fixed;inset:0;z-index:190;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px}
    .cxc-busca > div{width:min(560px,100%);max-height:78vh;background:var(--graf2);color:var(--txt);border:1px solid var(--linha);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4);box-sizing:border-box}
    .cxc-busca input{min-height:48px;border:2px solid var(--b3);border-radius:14px;font-family:inherit;font-size:17px;font-weight:700;padding:0 14px;background:var(--graf);color:var(--txt);outline:none}
    #cxc-res{overflow-y:auto;display:grid;gap:2px}
    #cxc-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--txt);font-family:inherit;font-weight:700;font-size:15px;text-align:left;cursor:pointer}
    #cxc-res button span{flex:1}
    #cxc-res button small{font-size:13px;font-weight:600;color:var(--mut)}
    #cxc-res button.on,#cxc-res button:hover{background:color-mix(in srgb,var(--laranja) 28%,var(--graf2))}
    #cxc-res p{padding:12px;font-size:14px;color:var(--mut)}
    body.cxc-on #gn-vendahist-faixa{left:104px!important;right:calc(var(--lado) + 8px)!important}
    @keyframes cxcPisca{0%{box-shadow:0 0 0 4px #F97316}100%{box-shadow:0 0 0 0 transparent}}

    ${letras}
    ${tintas}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){ body.cxc-on{--lado:280px;--lat:16px}
    body.cxc-on #pane-receb{grid-template-columns:minmax(0,1fr) 236px;column-gap:16px}
    body.cxc-on #pane-fechar:not(.hidden){grid-template-columns:minmax(0,1fr) minmax(0,1.25fr)}
    body.cxc-on #pane-fechar .form-row:has([type=password]){flex-wrap:wrap}
    body.cxc-on #pane-fechar .form-row:has([type=password]) > .form-group{flex:1 1 100px}
    body.cxc-on #cxc-g-res{grid-template-columns:repeat(2,minmax(0,1fr))}
    body.cxc-on #cxc-g-res > :last-child{grid-column:1/-1}
    body.cxc-on :is(.cb-cab,.cb-linha){grid-template-columns:minmax(0,1fr) 84px 78px 88px;gap:6px}
    body.cxc-on .cb-linha > :is(.cb-nm,.cb-app,.cb-dif,.cb-in-cab,.cb-in){font-size:13px} }
  @media screen and (min-width:1700px){ body.cxc-on{--lado:390px} }
  `;
  (function () {
    if (id('gn-caixa-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-caixa-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  // ── Tema: o do aparelho; sem escolha, escuro na central e claro fora dela ───────────────
  function tema(liga) {
    if (!window.gnTema || ler('gn_tema') || ler('gn_chk_tema')) return;
    var quer = liga ? 'escuro' : 'claro';
    if (window.gnTema.atual() !== quer) window.gnTema.aplicar(quer);
  }
  tema(ligado());

  // ── Ir para uma aba ou para um campo do Fechar ─────────────────────────────────────────
  function ir(a) { try { irPara(a); } catch (e) {} seguro(); }
  function irCampo(s) {
    if (aba() !== 'fechar') ir('fechar');
    var e = document.querySelector(s); if (!e) return;
    try { e.scrollIntoView({ block: 'center' }); } catch (x) {}
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) { try { e.focus({ preventScroll: true }); } catch (x) {} }
    e.classList.remove('cxc-pisca'); void e.offsetWidth; e.classList.add('cxc-pisca');
  }
  function levar(o) { if (o.charAt(0) === '#') irCampo(o); else ir(o); }

  // ── Fechar em duas colunas: as mesmas seções, noutro lugar ─────────────────────────────
  // Ordem de quem fecha: contar o dinheiro (esquerda), conferir as bandeiras e responder o dia (direita),
  // os três resumos, a observação com o Pré-fechamento e os botões. Seção nova fica embaixo, na largura toda.
  function arrumar(on) {
    var pane = id('pane-fechar'); if (!pane || !!ordem === !!on) return;
    var foco = pane.contains(document.activeElement) ? document.activeElement : null;
    if (on) {
      var sec = function (i) { var e = id(i); return e && e.closest('.secao'); };
      var GRUPOS = [['cxc-g-esq', [sec('repiqueInput'), id('secCover'), id('secBuffet'), sec('valorEncontrado'), sec('totalSistema'), id('secTransf')]], ['cxc-g-dir', [id('secConfBandeiras'), id('secCancel'), id('secRefeito')]],
        ['cxc-g-res', [sec('resEntradas'), sec('resSaidas'), sec('resResumo')]], ['cxc-g-pe', [sec('obsGerenteInput'), id('preFecharCheck')]], ['cxc-g-rel', [id('btnLancaChecklist'), id('btnWhats'), id('btnPDF'), id('btnImprimir')]]];
      ordem = Array.prototype.slice.call(pane.children);
      var fim = id('btnFechar');
      GRUPOS.forEach(function (g) {
        var d = document.createElement('div'); d.id = g[0]; d.className = 'cxc-gr'; pane.insertBefore(d, fim);
        g[1].forEach(function (e) { if (e) d.appendChild(e); });
      });
    } else {
      ordem.forEach(function (e) { pane.appendChild(e); });
      pane.querySelectorAll('.cxc-gr').forEach(function (d) { d.remove(); });
      ordem = null;
    }
    if (foco) try { foco.focus({ preventScroll: true }); } catch (e) {}
  }

  // O Pré-fechamento só é montado quando a aba Fechar abre. Para a direita valer desde a abertura, monta uma vez
  // por caixa com a aba escondida (o mesmo que o menu do celular faz) e redesenha a lista a cada lançamento.
  function atualizarLista() {
    if (desenhando || !S.fech || S.modoConsulta) return;
    desenhando = true;
    try {
      if (preparado !== S.fech.id) { preparado = S.fech.id; if (aba() !== 'fechar') renderFechar(); }
      else renderPreFechamento();
    } catch (e) {} finally { desenhando = false; }
  }

  // ── Coluna, título e direita ───────────────────────────────────────────────────────────
  function falta() { return window._cxFalta && !S.modoConsulta ? window._cxFalta.pendencias() : []; }
  function fechado() { return S.modoConsulta || !!(window._cxFalta && window._cxFalta.fechado()); }
  function coluna(vez) {
    var c = id('cxc-col');
    if (!c) {
      c = document.createElement('nav'); c.id = 'cxc-col'; c.setAttribute('aria-label', 'Partes do caixa'); document.body.appendChild(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var o = b.getAttribute('data-cxc-ir');
        if (o === 'home') window.location.href = '/gn-home.html';
        else if (o === 'buscar') abrirBusca();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else ir(o);
      });
    }
    var n = fechado() ? 0 : falta().length;
    function bt(o, ic, nome, cls, extra) { var on = vez === o; return '<button type="button" data-cxc-ir="' + o + '" class="' + (cls || '') + (on ? ' on' : '') + '"' + (on ? ' aria-current="page"' : '') + (extra || '') + '>' + (ic ? '<b>' + ic + '</b>' : '') + nome + (o === 'fechar' && n ? '<i>' + n + '</i>' : '') + '</button>'; }
    por(c, bt('home', '🏠', 'Home') + '<hr>' + ABAS.map(function (a) { return bt(a[0], a[1], a[2]); }).join('') +
      bt('buscar', '🔍', 'Buscar', 'pe', ' title="Buscar no caixa (tecla /)"') + bt('guia', '', '📖 Guia', 'mini') +
      bt('antigo', '', 'Antigo', 'mini', ' title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo"'));
  }
  function topo(vez) {
    var t = id('cxc-tit');
    if (!t) { var cab = document.querySelector('#app > .app-header'); t = document.createElement('div'); t.id = 'cxc-tit'; cab.insertBefore(t, cab.firstChild); }
    var a = ABAS.filter(function (x) { return x[0] === vez; })[0], nome = a ? a[3] : 'Guia do app';
    if (t.textContent !== nome) t.textContent = nome;
  }
  function lado() {
    var el = id('cxc-lado');
    if (!el) {
      el = document.createElement('aside'); el.id = 'cxc-lado'; el.setAttribute('aria-label', 'Total do turno e o que falta para fechar');
      document.body.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-vai]'); if (b) levar(b.getAttribute('data-vai')); });
    }
    // Os números são os das contas do app, os mesmos das abas de sempre.
    var h = '<div class="g">' + escp(money(totEntradas())) + '</div><div class="gl">Recebido no turno</div>' +
      [['saidas', 'Saídas', totSaidas()], ['dez', '10% não cobrado', repique()], ['supr', 'Fundo de caixa', fundo()]].map(function (x) {
        return '<button type="button" class="li" data-vai="' + x[0] + '"><span>' + x[1] + '</span><b>' + escp(money(x[2])) + '</b></button>'; }).join('');
    // Bandeira marcada na aba Recebido (conferência da loja ou do RH): conta as marcas que o app já pôs na tela.
    var ruim = Array.prototype.filter.call(document.querySelectorAll('#bandGrid [id^="bc-"]'), function (e) { return !/✅/.test(e.textContent); }).length;
    // Diferença de bandeira não trava o fechamento (fecharCaixa só exige o valor preenchido): fica fora da lista e da conta do que falta.
    if (ruim) h += '<button type="button" class="fa r" data-vai="receb"><i></i><b>' + (ruim === 1 ? '1 bandeira não bate' : ruim + ' bandeiras não batem') + '<small>vale conferir, não impede fechar</small></b><span>›</span></button>';
    var l = falta();
    if (S.modoConsulta) h += '<h3>Caixa fechado</h3><p>Você está só consultando. Nada pode ser alterado aqui.</p>';
    else if (fechado()) h += '<h3>Caixa fechado</h3><p>Para mexer, use Reabrir na aba Fechar. Pede usuário e senha de gerente.</p>';
    else if (!l.length) h += '<h3>Falta para fechar</h3><p class="ok">✓ Tudo respondido</p><button type="button" class="fa" data-vai="#btnFechar"><i style="background:#16A34A"></i>Ir para o botão de fechar<span>›</span></button>';
    else h += '<h3>Falta para fechar <em>' + l.length + '</em></h3>' + l.map(function (x) {
      return '<button type="button" class="fa" data-vai="' + escp(window._cxFalta.destino(x.txt)) + '"><i></i>' + escp(x.txt) + '<span>›</span></button>'; }).join('');
    por(el, h);
  }

  // ── Busca ───────────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function achados() {
    var q = limpa((id('cxc-q') || {}).value || '').trim(), out = [];
    ABAS.forEach(function (a) { out.push({ e: a[1], n: a[3], t: a[4], f: function () { ir(a[0]); } }); });
    // Forma de recebimento: aperta o botão dela, que abre a janela de lançar de sempre.
    if (q) document.querySelectorAll('#bandGrid .band').forEach(function (b) { var n = b.querySelector('.nm').textContent; out.push({ e: '💳', n: n, t: 'lançar ou conferir', f: function () { if (aba() !== 'receb') ir('receb'); b.click(); } }); });
    PARTES.forEach(function (p) { var e = document.querySelector(p[2]), s = e && (e.closest('.secao') || e); if (e && s.style.display !== 'none' && e.style.display !== 'none') out.push({ e: '🔒', n: p[0], t: p[1], f: function () { irCampo(p[2]); } }); });
    out.push({ e: '📖', n: 'Guia do app', t: 'passo a passo', f: function () { ir('guia'); } });
    out.push({ e: '🏠', n: 'Home da loja', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } });
    return out.filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; });
  }
  function listar() {
    var a = achados(), r = id('cxc-res'); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + x.e + ' <span>' + escp(x.n) + '</span><small>' + escp(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = id('cxc-busca');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'cxc-busca'; ov.className = 'cxc-busca'; document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov) return fecharBusca(); var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i')); });
      ov.addEventListener('input', function () { sel = 0; listar(); });
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="cxc-q" type="text" autocomplete="off" placeholder="O que você procura?" aria-label="Buscar no caixa"><div id="cxc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar(); id('cxc-q').focus();
  }
  function buscaAberta() { var ov = id('cxc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = id('cxc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) x.f(); }
  // Janela, trava, senha ou login por cima: o teclado não passa por baixo deles.
  function livre() {
    return [[.5, .5], [.3, .4], [.6, .8]].every(function (p) { var e = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !e || e === document.body || e === document.documentElement || !!e.closest('#app,#cxc-col,#cxc-lado'); });
  }
  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'cxc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('cxc-on')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) { if (livre()) { e.preventDefault(); abrirBusca(); } }
  }

  // ── A cada desenho do app ───────────────────────────────────────────────────────────────
  function voltar(mostrar) {
    var nav = id('sidebar-nav'), b = nav && nav.querySelector('.cxc-voltar'); if (!nav) return;
    if (!mostrar) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'cxc-voltar'; b.textContent = '✨ Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); redesenhar(); });
    nav.appendChild(b);
  }
  function redesenhar() { fecharBusca(); seguro(); }
  function aplicar() {
    if (!document.body || imprimindo) return;
    var liga = ligado(), dentro = logado(), on = liga && dentro;
    tema(liga);
    classe('cxc', liga);
    classe('cxc-on', on);
    voltar(larga() && !liga && (dentro || aVista('telaHome')));
    arrumar(on);
    if (!on) { fecharBusca(); preparado = null; return; }
    if (preparado !== S.fech.id) atualizarLista();
    var vez = aba();
    coluna(vez); topo(vez); lado();
  }
  // Erro aqui nunca pode parar o caixa: registra e volta sozinho ao layout de antes.
  function seguro() {
    try { aplicar(); }
    catch (e) {
      window.gnLogError && window.gnLogError('caixa:central', e);
      try { classe('cxc', false); classe('cxc-on', false); arrumar(false); tema(false); } catch (e2) {}
    }
  }
  function depois() { if (relogio) return; relogio = setTimeout(function () { relogio = 0; seguro(); }, 40); }
  window._cxCentral = { ligado: ligado, aplicar: seguro };

  function iniciar() {
    document.addEventListener('keydown', tecla);
    // Só escuta: nenhuma função do app é trocada. renderTudo escreve o total no cabeçalho e as listas; irPara
    // troca a classe das abas; o Pré-fechamento se redesenha sozinho no Fechar.
    var ver = function (e, o, f) { if (e) new MutationObserver(f).observe(e, o); };
    var ligadaAqui = function () { return document.body.classList.contains('cxc-on'); };
    if (window.MutationObserver) {
      ver(document.querySelector('#app > .tabs'), { attributes: true, subtree: true, attributeFilter: ['class'] }, function () { if (ligadaAqui()) seguro(); });
      ver(id('app'), { attributes: true, attributeFilter: ['class'] }, seguro);
      ver(id('telaHome'), { attributes: true, attributeFilter: ['class'] }, depois);
      ver(id('preFecharCheck'), { childList: true, subtree: true, characterData: true }, function () { if (ligadaAqui()) depois(); });
      ['listaReceb', 'listaSaidas', 'listaSupr', 'listaDez', 'listaCancel', 'listaTransf', 'semCancelBox', 'semTransfBox', 'semNota10Box', 'semDeliveryBox'].forEach(function (i) {
        ver(id(i), { childList: true }, function () { if (ligadaAqui()) mudou(); }); });
    }
    var f = id('pane-fechar');
    ['input', 'change'].forEach(function (ev) { f.addEventListener(ev, function (e) { if (ligadaAqui() && /^(valorEncontrado|repiqueInput|totalSistema)$/.test(e.target.id)) mudou(); }); });
    try { window.matchMedia(MEDIA).addEventListener('change', seguro); } catch (e) {}
    // Imprimir sai no claro, sem a coluna e a direita (o CSS só vale na tela).
    window.addEventListener('beforeprint', function () { if (!document.body.classList.contains('cxc')) return; imprimindo = true; tema(false); });
    window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; seguro(); });
    seguro();
  }
  var relista = 0;
  function mudou() { if (relista) return; relista = setTimeout(function () { relista = 0; atualizarLista(); seguro(); }, 40); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
