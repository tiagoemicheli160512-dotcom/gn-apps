/* ── GORJETAS no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ────────────────────────────
   Pedido do Tiago (31/12/2026, "Vamos continuar"): depois do Painel, da Home, do Check-list, do Lojas, do
   Pedidos, do RH e do Caixa, o Gorjetas no mesmo layout. Só layout: contas (calcSemana), permissões, gravação,
   sincronização, WhatsApp e PDF iguais.

   O que muda numa tela de 1100 px ou mais, com a loja aberta:
     - o menu lateral (#sidebar-nav) vira uma coluna: Home, Caixa, Equipe, Pool, Mês, WhatsApp, Dados, Buscar,
       Guia. Pool, Mês e Dados têm as abas deles em botões no topo;
     - a troca de semana fica no cabeçalho, também em Equipe, Pool, Saldo Pool e WhatsApp (antes só existia no
       Caixa da Semana). É o setSemIdx() de sempre, com a mesma pergunta ao sair da semana atual;
     - Equipe mostra os sete dias de cada pessoa na linha dela, sem abrir uma por uma. Os campos são os mesmos,
       que o app já desenhava escondidos; a seta abre tipo, cota, rateio, ADM e excluir;
     - os números da semana e "Precisa de você" ficam presos à direita: dia sem bruto, semana passada incompleta,
       pool que não será distribuído, falta, semana sem equipe e erro ao salvar;
     - Buscar (/ ou Ctrl+K) acha aba e pessoa; abre no escuro enquanto o aparelho não escolheu tema.

   Nenhuma função do app é trocada: aqui só se escuta (MutationObserver) e se chama setTab() e setSemIdx(). O
   conteúdo de cada aba é o de sempre, letra por letra; a aparência muda por CSS em body.gjc-on[data-gjc=<aba>].

   Onde NÃO vale: abaixo de 1100 px, na escolha de loja e no login, e com gn_gj_pc = 'antigo' (o botão "Antigo"
   grava isso; no menu antigo aparece "Layout 2027" para voltar). 'antigo' também é o padrão das suítes
   (tests/_env.js). Teste: tests/e2e/e2e_gorjeta_central.js. */
(function () {
  'use strict';
  if (window._gjCentral) return;
  var CHAVE = 'gn_gj_pc';                 // 'antigo' desliga
  var MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  // [chave, ícone, nome, abas]. Aba nova: uma linha em TABS (app), em ABAS e em PARTES.
  var PARTES = [['semana', '💵', 'Caixa', ['semana']], ['funcs', '👥', 'Equipe', ['funcs']], ['pool', '🎯', 'Pool', ['pool', 'saldo']],
    ['mes', '📊', 'Mês', ['resumo', 'relatorio']], ['whatsapp', '📲', 'WhatsApp', ['whatsapp']], ['dados', '💾', 'Dados', ['backup', 'log', 'auditoria']]];
  // [ícone, nome, título, explicação na busca]
  var ABAS = { semana: ['💵', 'Caixa da semana', 'Caixa da semana', 'bruto de cada dia'], funcs: ['👥', 'Equipe', 'Equipe', 'presença e líquido de cada pessoa'], pool: ['🎯', 'Rateio', 'Pool e rateio', 'distribuir o pool'],
    saldo: ['🏦', 'Saldo Pool', 'Saldo do pool', 'retido e saídas'], resumo: ['📅', 'Resumo Mensal', 'Resumo do mês', 'semanas do mês somadas'], relatorio: ['📋', 'Relatório', 'Relatório', 'alertas e ranking'],
    whatsapp: ['📲', 'WhatsApp', 'WhatsApp e PDF', 'texto pronto para mandar'], backup: ['💾', 'Dados', 'Dados', 'cópia e restauração'], log: ['📋', 'Log', 'Log', 'o que foi mexido neste aparelho'],
    auditoria: ['📜', 'Auditoria', 'Auditoria', 'quem fez o quê'], guia: ['📖', 'Guia', 'Guia do app', 'passo a passo'] };
  if (window.gnGorjHist && gnGorjHist.ligado()) ABAS.log = ['🕘', 'Histórico', 'Histórico', 'quem fez o quê'];   // Log e Auditoria numa aba só
  var SEMANA_EM = ['semana', 'funcs', 'pool', 'saldo', 'whatsapp'];   // abas em que a semana escolhida vale
  var ultima = {}, imprimindo = false, sel = 0, relogio = 0;

  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function escp(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && larga(); }
  function dentro() { var a = id('app'); return !!a && a.style.display !== 'none' && !!LOJA; }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  function aba() { return state.tab; }
  function visivel(k) { if (k === 'auditoria' && window.gnGorjHist && gnGorjHist.ligado()) return false; return k === 'guia' || !abasPermitidas || abasPermitidas.indexOf(k) >= 0; }
  function dois(n) { return String(n).padStart(2, '0'); }
  function rotulo(i) { var w = CAL[i]; return w ? 'S' + dois(w.num) : ''; }
  function periodo(i) { var w = CAL[i]; return w ? w.header.replace(/\s*[—–-]\s*/, ' a ') : ''; }

  // Letras miúdas sobem no computador.
  var LETRAS = { 8: 12, 8.5: 12, 9: 12, 10: 12.5, 11: 13, 11.5: 13.5, 12: 14, 12.5: 14, 13: 14.5 };
  var DENTRO = ':is(#content,#avisoSemanaFora,#avisoTrocaSemana)';
  var letras = Object.keys(LETRAS).map(function (t) {
    return 'body.gjc-on ' + DENTRO + ' :is([style*="font-size:' + t + 'px"],[style*="font-size: ' + t + 'px"]){font-size:' + LETRAS[t] + 'px!important}';
  }).join('\n');

  var css = `
  #gjc-col,#gjc-abas,#gjc-tit,#gjc-sem,#gjc-dias,#gjc-lado,.gjc-voltar,.gjc-busca{display:none}
  @media ${TELA}{
    .gjc-voltar{display:flex;align-items:center;gap:9px;margin:10px 14px 0;padding:8px 12px;border-radius:999px;border:1px solid var(--bd2);background:var(--bg2);color:var(--txt);font-weight:700;font-size:13px;font-family:inherit;cursor:pointer}
    /* cores: só variáveis. A paleta clara e a escura são as do app; aqui entram as que viram letra */
    body.gjc-on{--b3:rgba(0,0,0,.24);--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--esq:light;--gy:#4A5567;--gy2:#3F4A5A;--txt3:#4A5567;--gd:#7A4A00;--gd2:#7A4A00;--gr2:#126029;--rd:#A8161F;--rd2:#A8161F;--bl2:#0757B5;--wh2:#0B5F45;--cy:#155E75;--t-warn:#7A4A00;--t-ambar:#7A4A00;--t-ambar2:#7A4A00;--t-laranja:#9A3F06;--lar:#9A3F06}
    :root[data-tema="escuro"] body.gjc-on{--b3:rgba(255,255,255,.24);--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25);--esq:dark;--gy:#BAC2CF;--gy2:#C3CAD6;--txt3:#BAC2CF;--gd:#F2C45A;--gd2:#F2C45A;--gr2:#6EE7A8;--rd:#FCA5A5;--rd2:#FCA5A5;--bl2:#93C5FD;--wh2:#6EE7B7;--cy:#67E8F9;--t-warn:#FBBF24;--t-ambar:#FBBF24;--t-ambar2:#FCD34D;--t-laranja:#FDBA74;--lar:#FDBA74}

    body.gjc-on{--lado:320px;--larg:1240px;--lat:max(22px,calc((100% - var(--larg)) / 2));padding:0 var(--lado) 0 96px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
    body.gjc-on #sidebar-nav{display:none}
    body.gjc-on button:focus-visible,body.gjc-on [tabindex]:focus-visible,body.gjc-on summary:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}
    body.gjc-on :is(#content,.header) :is(input,select,textarea){color-scheme:var(--esq);font-family:inherit}
    body.gjc-on :is(.vv,.fc-liq,.dia-val,.rv,.pv,input.pi,input.bruto,input.sin,.rtbl td,.kv,.sv,.saida-item-val,.saldo-kpi-val),body.gjc-on #content [style*="Consolas"]{font-family:inherit!important;font-variant-numeric:tabular-nums}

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
    body.gjc-on :is(.h-logo,.h-brand,.h-sem){display:none}
    body.gjc-on #gjc-tit{display:block;font-size:23px;font-weight:850;letter-spacing:-.5px;line-height:1.2;white-space:nowrap}
    body.gjc-on .h-info{flex:1 1 60px;min-width:0}   /* a letra muda de um computador para outro: quem encolhe é o nome da loja, o topo não quebra */
    body.gjc-on .h-loja{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    body.gjc-on .h-loja{font-size:15px;color:var(--gy);letter-spacing:0;padding-top:4px}
    body.gjc-on .h-right{margin-left:auto;display:flex;align-items:center;gap:10px;flex-direction:row-reverse}
    body.gjc-on .h-right > div{gap:8px!important}
    body.gjc-on .h-user{font-size:13.5px;letter-spacing:0;color:var(--gy);font-weight:600}
    body.gjc-on .sync-txt{font-size:12.5px;margin:0;white-space:nowrap;color:var(--gy)}
    body.gjc-on .sync-txt.sync-err{color:var(--rd);font-weight:700}
    body.gjc-on .btn-pull{min-width:40px;height:40px;margin:0;border-radius:14px;border:1px solid var(--bd);background:var(--bg2);color:var(--txt)!important;font-size:15px!important;box-shadow:var(--sobe)}
    body.gjc-on .btn-pull:hover{border-color:var(--b3)}
    body.gjc-on .btn-pull[title="Voltar ao início"]{display:none}
    body.gjc-on #gjc-sem{display:flex;gap:6px;align-items:center;order:2}
    body.gjc-on #gjc-sem[hidden]{display:none}
    #gjc-sem button{width:40px;height:40px;border-radius:14px;border:1px solid var(--bd);background:var(--bg2);color:var(--txt);font-size:20px;line-height:1;box-shadow:var(--sobe)}
    #gjc-sem button:hover{border-color:var(--b3)}
    #gjc-sem button:disabled{opacity:.4;cursor:default}
    #gjc-sem select{height:40px;border-radius:14px;border:1px solid var(--bd2);background:var(--bg2);color:var(--txt);font-weight:750;font-size:14.5px;padding:0 10px;cursor:pointer;max-width:250px}
    body.gjc-on .header > .h-right{order:3}
    body.gjc-on #gjc-abas:not(:empty){display:flex;flex-wrap:wrap;gap:7px;order:9;flex:1 0 100%}
    #gjc-abas button{min-height:38px;border:1px solid var(--bd);background:var(--bg2);color:var(--gy);border-radius:999px;padding:0 15px;font-family:inherit;font-weight:700;font-size:14px;box-shadow:var(--sobe);cursor:pointer}
    #gjc-abas button:hover{border-color:var(--b3);color:var(--txt)}
    #gjc-abas button:active{transform:translateY(2px)}
    #gjc-abas button.on{background:#C2410C;border-color:#C2410C;color:#fff}

    /* centro */
    body.gjc-on #aviso-guia-bar{margin:12px var(--lat) 0!important;font-size:14px!important;background:#C2410C!important}
    body.gjc-on .sem-fora{margin:12px var(--lat) 0;border-radius:14px;padding:9px 14px}
    body.gjc-on .sem-fora-txt{font-size:14px}
    body.gjc-on .sem-fora-txt br{display:none}
    body.gjc-on .sem-fora-btn{background:#B91C1C;font-size:14px;border-radius:12px;min-height:38px}
    body.gjc-on #content{padding:0 var(--lat)}
    body.gjc-on #content > .pad{max-width:none;margin:0;padding:16px 0 40px}
    body.gjc-on #content .wnav{display:none}
    body.gjc-on .sec-title{font-size:16px;letter-spacing:0;text-transform:none;color:var(--txt)!important;font-weight:800;margin:14px 0 8px}
    body.gjc-on #content > .pad > .sec-title:first-child{margin-top:0}
    body.gjc-on:is([data-gjc=semana],[data-gjc=saldo],[data-gjc=whatsapp],[data-gjc=backup]) #content > .pad > .sec-title{display:none}   /* repete o título do topo */
    body.gjc-on .sec-title::after{display:none}
    body.gjc-on :is(.vl,.rl,.si label,.saida-form label,.saldo-kpi-label){font-size:12.5px;letter-spacing:0;text-transform:none;font-weight:600}
    body.gjc-on :is(.chip,.badge){font-size:12.5px;letter-spacing:0;text-transform:none}
    body.gjc-on .empty{font-size:15px;padding:30px 20px}
    body.gjc-on .toast{font-size:14.5px;bottom:26px}
    body.gjc-on hr.div{display:none}
    body.gjc-on :is(.caixa-row,.kpi-sum,.fc,.pool-card,.pool-func-item,.saldo-row,.kpi,.bk-card,.wha-card,.alert){box-shadow:var(--sobe);background:var(--bg2);border-color:var(--bd)}

    /* Caixa: os sete dias à esquerda, o resumo da semana ao lado */
    body.gjc-on[data-gjc=semana] #content > .pad{display:grid;grid-template-columns:minmax(0,1fr) 270px;column-gap:20px;align-items:start;grid-template-rows:repeat(9,auto) 1fr}
    body.gjc-on[data-gjc=semana] #content > .pad > *{grid-column:1}
    body.gjc-on[data-gjc=semana] #content > .pad > .kpi-sum{grid-column:2;grid-row:1/5;padding:10px 16px}
    body.gjc-on[data-gjc=semana] #content > .pad > .kpi-sum ~ div{grid-column:2;grid-row:5/-1;margin:0!important;border-radius:14px!important}
    body.gjc-on .kpi-sum .row-sb{margin:0!important;padding:9px 0;border-bottom:1px solid var(--bd)}
    body.gjc-on .kpi-sum .row-sb:last-child{border:0}
    body.gjc-on #content [style*="color:var(--or)"]{color:var(--lar)!important}
    body.gjc-on .kpi-sum .row-sb span:last-child{font-size:16px;font-weight:750}
    body.gjc-on .caixa-row{grid-template-columns:86px minmax(130px,1.3fr) minmax(104px,1fr) minmax(96px,1fr);gap:16px;padding:6px 16px;margin-bottom:6px;border-radius:14px;min-height:56px}
    body.gjc-on .caixa-row.tot{background:var(--fill-tot),var(--bg2);border-color:color-mix(in srgb,var(--or) 45%,transparent);margin:0}
    body.gjc-on .caixa-row > div{min-width:0}
    body.gjc-on .caixa-row .dl{font-size:16px}
    body.gjc-on .caixa-row .dd{font-size:13px;margin:0}
    body.gjc-on .caixa-row .vl{margin:0 0 1px}
    body.gjc-on .caixa-row .vv{font-size:16px;white-space:nowrap}
    body.gjc-on .caixa-row > div:nth-child(2):has(input){display:flex;align-items:center;gap:10px}
    body.gjc-on input.bruto{height:42px;font-size:17px;border-radius:12px;color:var(--txt);padding:0 12px;min-width:0}

    /* Equipe: uma linha por pessoa, com os sete dias à vista */
    body.gjc-on{--eq:30px minmax(96px,1fr) repeat(7,clamp(46px,5.8%,68px)) 100px 18px}
    body.gjc-on[data-gjc=funcs] #gjc-dias{display:grid;grid-template-columns:var(--eq);gap:0 7px;padding:8px calc(var(--lat) + 13px);border-bottom:1px solid var(--bd);font-size:12.5px;letter-spacing:-.2px;white-space:nowrap;font-weight:700;color:var(--gy);text-align:center;flex-shrink:0;background:var(--bg)}
    body.gjc-on[data-gjc=funcs] #gjc-dias > :first-child{grid-column:1/3;text-align:left}
    body.gjc-on[data-gjc=funcs] #gjc-dias > :nth-child(9){text-align:right}
    #gjc-dias .hoje{color:var(--lar);font-weight:850}
    body.gjc-on[data-gjc=funcs] #content > .pad{padding-top:12px}
    body.gjc-on[data-gjc=funcs] .pad > .row-sb:first-child{margin-bottom:4px!important}
    body.gjc-on[data-gjc=funcs] .pad > .row-sb:first-child + div{margin-bottom:6px!important}
    body.gjc-on .gj-conta{font-size:12.5px;gap:0 14px;padding:4px 12px;margin-bottom:7px}
    body.gjc-on .fc{display:grid;grid-template-columns:var(--eq);gap:0 7px;align-items:center;padding:5px 12px;margin-bottom:5px;border-radius:13px;overflow:visible}
    body.gjc-on .fc.falt{border-color:color-mix(in srgb,var(--rd) 55%,transparent);background:color-mix(in srgb,var(--rd) 7%,var(--bg2))}
    body.gjc-on :is(.fc-hdr,.fc-body,.fc-body.open,.fc .dias-g){display:contents}
    body.gjc-on .fc > .fc-hdr > *{grid-row:1;cursor:pointer}
    body.gjc-on .fc-num{width:28px;height:28px;font-size:12.5px;grid-column:1;background:var(--bg4);border-color:var(--bd)}
    body.gjc-on .fc-nome{grid-column:2;width:100%;height:36px;font-size:14.5px;font-weight:650;border:1px solid transparent;border-radius:9px;padding:0 4px;cursor:text!important;text-overflow:ellipsis}
    body.gjc-on .fc-nome:hover{border-color:var(--bd2)}
    body.gjc-on .fc-nome:focus{border-color:var(--or);background:var(--bg)}
    body.gjc-on .fc-nome::placeholder{color:var(--gy)}
    body.gjc-on .fc-liq{grid-column:10;text-align:right;font-size:15.5px;text-shadow:none}
    body.gjc-on .fc-arr{grid-column:11;text-align:center;margin:0;font-size:12px}
    body.gjc-on .fc .dia-c{grid-row:1;gap:1px;align-self:center;min-width:0}
    ${[1, 2, 3, 4, 5, 6, 7].map(function (n) { return 'body.gjc-on .fc .dia-c:nth-child(' + n + '){grid-column:' + (n + 2) + '}'; }).join('')}
    body.gjc-on .fc .dia-h{display:none}
    body.gjc-on .dia-sel{height:28px;font-size:13px;font-weight:750;border-radius:8px;padding:0 2px;text-align-last:center}
    body.gjc-on .dia-sel:hover{border-color:var(--b3)}
    body.gjc-on .dia-sel:focus,body.gjc-on .turno-sel:focus{outline:2px solid #3B82F6;outline-offset:1px}
    body.gjc-on .turno-sel{font-size:12px;height:22px;width:calc(100% + 12px);max-width:none;margin:1px -6px 0;padding:0;text-align-last:center;letter-spacing:-.55px}
    body.gjc-on .dia-val{font-size:12px;font-weight:600;color:var(--gy);opacity:1;margin:0;min-height:15px;line-height:15px}
    body.gjc-on .fc-body > :is(.fc-tipo,.fc-res,.btn-del-func,div[style]){display:none}
    body.gjc-on .fc-body.open > .fc-tipo{display:flex;grid-column:1/6;grid-row:2;background:none;padding:10px 0;margin-top:6px;border-top:1px solid var(--bd)}
    body.gjc-on .fc-body.open > .fc-res{display:grid;grid-column:6/-1;grid-row:2;background:none;padding:10px 0;margin-top:6px;border-top:1px solid var(--bd)}
    body.gjc-on .fc-body.open > div[style]{display:block;grid-column:1/7;grid-row:3;padding:0 0 10px!important}
    body.gjc-on .fc-body.open > .btn-del-func{display:block;grid-column:7/-1;grid-row:3;margin:0 0 6px;width:100%;align-self:end;font-size:14px;min-height:38px;border-radius:12px}
    body.gjc-on .tipo-sel{font-size:14px;height:36px;border-radius:10px;color:var(--txt)}
    body.gjc-on .rv{font-size:15px}
    body.gjc-on .btn-add-func{font-size:15px;color:var(--lar);border-radius:14px;min-height:46px;padding:0}

    /* Pool: a conta à esquerda, cada pessoa numa linha à direita */
    body.gjc-on[data-gjc=pool] #content > .pad{display:grid;grid-template-columns:clamp(296px,30%,380px) minmax(0,1fr);column-gap:18px;align-items:start;grid-template-rows:repeat(90,auto) 1fr}
    body.gjc-on[data-gjc=pool] #content > .pad > *{grid-column:2}
    body.gjc-on[data-gjc=pool] #content > .pad > .sec-title:first-child{grid-column:1;grid-row:1}
    body.gjc-on[data-gjc=pool] #content > .pad > .pool-card{grid-column:1;grid-row:2/-1;margin:0;position:sticky;top:16px}
    body.gjc-on[data-gjc=pool] #content > .pad > .pool-card + .sec-title{grid-row:1;margin-top:0}
    body.gjc-on .pl{font-size:14.5px}
    body.gjc-on .pv{font-size:16.5px}
    body.gjc-on .pool-row{padding:7px 0}
    body.gjc-on .pool-row.hi{background:var(--bg4);padding:7px 16px}
    body.gjc-on .sn button{font-size:14px;min-height:38px;border-radius:12px;color:var(--txt)}
    body.gjc-on .sn button.sim{color:var(--gr2)}
    body.gjc-on .sn button.nao{color:var(--rd2)}
    body.gjc-on input.pi{font-size:16px;height:42px;width:190px;border-radius:12px;color:var(--txt)}
    body.gjc-on .pool-func-item{display:grid;grid-template-columns:minmax(0,1fr) minmax(284px,1fr);gap:14px;align-items:center;padding:7px 14px;margin-bottom:5px;border-radius:13px}
    body.gjc-on .pool-func-item > .row-sb{margin:0!important;min-width:0;gap:8px}
    body.gjc-on .pool-func-item > .row-sb > span:first-child{font-size:15px!important;min-width:0;overflow-wrap:anywhere;line-height:1.25}
    body.gjc-on .pool-func-item > .row-sb > .chip{flex:none}
    body.gjc-on .pool-func-item .vv{font-size:15px;white-space:nowrap}

    /* Saldo Pool: uma semana por linha; as que ainda não chegaram não tomam a tela */
    body.gjc-on .saldo-kpi-item{border-radius:16px;background:var(--bg2);border-color:var(--bd);box-shadow:var(--sobe);padding:12px 16px}
    body.gjc-on .saldo-kpi-val{font-size:24px}
    body.gjc-on .saldo-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(330px,1.1fr);gap:0 18px;align-items:center;padding:9px 16px;margin-bottom:6px;border-radius:14px}
    body.gjc-on .saldo-row.saldo-atual{background:color-mix(in srgb,var(--or) 9%,var(--bg2));border-color:color-mix(in srgb,var(--or) 55%,transparent)}
    body.gjc-on .saldo-sem{font-size:15px;margin:0;color:var(--txt)!important}
    body.gjc-on .saldo-sem span{background:#C2410C!important}
    body.gjc-on .saldo-g{margin:0}
    body.gjc-on .saldo-g label{margin:0}
    body.gjc-on .sv{font-size:15.5px}
    body.gjc-on .saldo-row > :is(.saida-lista,.saida-form){margin-top:9px}
    body.gjc-on .saldo-row > .saida-lista{grid-column:1/-1}
    body.gjc-on .saldo-row > .saida-form{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) auto;gap:4px 12px;align-items:end;border-radius:12px;padding:10px 12px}
    body.gjc-on .saida-form > :first-child{grid-column:1/-1;margin:0!important}
    body.gjc-on .saida-form > div{margin:0!important}
    body.gjc-on .saida-form input{font-size:15px!important;height:40px;border-radius:10px!important}
    body.gjc-on .btn-add-saida{font-size:14px;height:40px;padding:0 16px;width:auto;border-radius:12px}
    body.gjc-on .saida-item-mot,body.gjc-on .saida-item-data{font-size:13px!important}
    body.gjc-on .saida-item-val{font-size:15px}
    body.gjc-on .btn-rem-saida{font-size:14px;min-width:36px;min-height:34px;border-radius:10px}

    /* Mês */
    body.gjc-on :is(.mes-tabs,.anos-rel){flex-wrap:wrap;gap:7px;overflow:visible}
    body.gjc-on :is(.mt,.wha-tipo){font-size:14px;padding:0 15px;min-height:36px;color:var(--gy);box-shadow:var(--sobe);background:var(--bg2);letter-spacing:0}
    body.gjc-on :is(.mt.on,.wha-tipo.on){background:#C2410C;border-color:#C2410C;color:#fff}
    body.gjc-on .rtbl{font-size:14px;background:var(--bg2);border-radius:14px;overflow:hidden}
    body.gjc-on .rtbl th{font-size:13.5px;letter-spacing:0;text-transform:none;padding:9px 14px}
    body.gjc-on .rtbl td{font-size:14.5px;padding:7px 14px}
    body.gjc-on .rtbl td:first-child{max-width:280px;color:var(--txt)}
    body.gjc-on .rtbl tr.tot td{background:#B93C0A;color:#fff}
    body.gjc-on .rtbl tr.tot td.resumo-cur{background:#9A3206!important}
    body.gjc-on[data-gjc=resumo] #content > .pad > .row-sb{padding:10px 16px!important;border-radius:12px!important;max-width:620px}
    body.gjc-on[data-gjc=relatorio] #content > .pad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 20px;grid-auto-flow:row dense}
    body.gjc-on[data-gjc=relatorio] #content > .pad > *{grid-column:1/-1}
    body.gjc-on[data-gjc=relatorio] #content > .pad > .kpi-g{grid-column:1/-1;grid-template-columns:1fr 1fr;padding-right:calc(50% + 10px);margin:0 0 4px;gap:12px}
    body.gjc-on[data-gjc=relatorio] #content > .pad > .kpi-g + .kpi{margin:-88px 0 4px calc(50% + 10px)!important}
    body.gjc-on[data-gjc=relatorio] #content .kpi{padding:12px 16px;height:84px}
    body.gjc-on[data-gjc=relatorio] #content > .pad > .kpi ~ .sec-title{grid-column:1;margin:14px 0 8px!important}
    body.gjc-on[data-gjc=relatorio] #content > .pad > .kpi ~ :is(.alert,.empty){grid-column:1}
    body.gjc-on[data-gjc=relatorio] #content > .pad > .kpi ~ :is(.alert,.empty) ~ .sec-title{grid-column:2}
    body.gjc-on[data-gjc=relatorio] #content > .pad > .kpi ~ .row-sb,body.gjc-on[data-gjc=relatorio] #content > .pad > .sec-title ~ .alert ~ .sec-title ~ .empty,body.gjc-on[data-gjc=relatorio] #content > .pad > .empty ~ .sec-title ~ .empty{grid-column:2}
    body.gjc-on .kv{font-size:25px!important;font-weight:850}
    body.gjc-on .kl{font-size:13.5px;margin-top:2px}
    body.gjc-on .alert{border-radius:12px;border-left:4px solid var(--rd);min-height:52px;padding:7px 14px;margin-bottom:6px}
    body.gjc-on .alert .an{font-size:14.5px;margin:0}
    body.gjc-on .alert .ad{font-size:13.5px}
    body.gjc-on[data-gjc=relatorio] #content > .pad > .row-sb{min-height:52px;border-radius:12px!important;margin-bottom:6px!important;background:var(--bg2)!important}
    body.gjc-on[data-gjc=relatorio] #content button.chip{min-height:34px;padding:0 13px;font-size:13.5px}

    /* WhatsApp: a prévia grande, os botões ao lado */
    body.gjc-on .wha-card{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:0 20px;align-content:start;grid-template-rows:auto auto auto auto 1fr}
    body.gjc-on .wha-title{font-size:15px;grid-column:1;margin:0;align-self:center}
    body.gjc-on .wha-preview{grid-column:1;grid-row:2/-1;max-height:none;font-family:inherit;font-size:14.5px;background:var(--bg4);color:var(--txt);margin:0;border-radius:14px}
    body.gjc-on .wha-card > button{grid-column:2;min-height:46px;border-radius:14px;font-size:14.5px;margin:0 0 9px}
    body.gjc-on .btn-wha{background:#15803D;box-shadow:var(--sobe)}
    body.gjc-on .btn-copy{color:var(--txt)}

    /* Dados, Log, Auditoria e Guia */
    body.gjc-on[data-gjc=backup] #content > .pad{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr));gap:12px;align-items:start}
    body.gjc-on .bk-card{margin:0}
    body.gjc-on .bk-title{font-size:16px}
    body.gjc-on .bk-info{font-size:14px;line-height:1.5}
    body.gjc-on .btn-bk{font-size:14.5px;min-height:46px;padding:0 16px;border-radius:14px}
    body.gjc-on textarea.bk-ta{font-size:13px}
    body.gjc-on .bk-status{font-size:14px}
    body.gjc-on .log-item{font-size:14px;padding:9px 0}
    body.gjc-on .log-item [style*="#DC2626"]{color:var(--rd)!important}
    body.gjc-on .log-item [style*="#D97706"]{color:var(--t-warn)!important}
    body.gjc-on #content button[style*="background:var(--bl)"]{min-height:38px;border-radius:12px!important;padding:0 16px!important}
    body.gjc-on #content button[style*="background:var(--gd)"]{background:#C2410C!important;color:#fff!important}
    body.gjc-on #content span[style*="245,217,138"]{background:var(--bg4)!important}
    body.gjc-on[data-gjc=guia] #content{padding-top:16px;padding-bottom:40px}
    body.gjc-on[data-gjc=guia] #content > div:first-child{display:none}
    body.gjc-on :is(.guia-intro,.guia-purpose,.guia-acc summary){font-size:15px}
    body.gjc-on :is(.guia-steps li,.guia-plain li,.guia-callout,.guia-legenda){font-size:14.5px}
    body.gjc-on .guia-steps li::before{font-size:12px;width:20px;height:20px;background:#C2410C}
    body.gjc-on .guia-ui{font-family:inherit;font-size:.95em}
    body.gjc-on :is(.guia-badge,.guia-sub,.guia-field b,.guia-field span,.guia-acc summary .guia-num){font-size:13px;font-family:inherit}

    /* pergunta de troca de semana: no meio da tela */
    body.gjc-on .sem-overlay{align-items:center;padding:20px}
    body.gjc-on .sem-sheet{border-radius:22px;border:1px solid var(--bd);box-shadow:0 20px 60px rgba(0,0,0,.4)}
    body.gjc-on .sem-tit{font-size:20px}
    body.gjc-on .sem-txt{font-size:15.5px}
    body.gjc-on .sem-aviso{font-size:14.5px}
    body.gjc-on .sem-btns button{font-size:15px;border-radius:14px;min-height:46px}
    body.gjc-on .sem-cancel{background:#15803D}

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
  @media screen and (min-width:1100px) and (max-width:1279px){ body.gjc-on{--lado:270px;--lat:16px;--eq:28px minmax(96px,1fr) repeat(7,42px) 92px 14px} body.gjc-on .fc-liq{font-size:14.5px} body.gjc-on .fc-nome{font-size:14px;padding:0 3px} body.gjc-on[data-gjc=funcs] #gjc-dias{font-size:12px} body.gjc-on .fc-body.open > .fc-tipo{grid-column:1/-1} body.gjc-on .fc-body.open > .fc-res{grid-column:1/-1;grid-row:3;margin:0} body.gjc-on .fc-body.open > :is(div[style],.btn-del-func){grid-row:4} body.gjc-on .sync-ok{display:none} body.gjc-on #gjc-tit{font-size:18.5px} body.gjc-on .header{gap:8px} body.gjc-on #gjc-sem{gap:4px} #gjc-sem select{max-width:214px;padding:0 4px;font-size:13.5px} body.gjc-on .kpi-sum .row-sb{gap:8px} body.gjc-on .kpi-sum .row-sb span:first-child{font-size:12.5px!important} body.gjc-on .kpi-sum .row-sb span:last-child{font-size:14.5px} #gjc-sem button,body.gjc-on .btn-pull{width:36px;min-width:36px;padding:0}
    body.gjc-on[data-gjc=semana] #content > .pad{grid-template-columns:minmax(0,1fr) 210px;column-gap:14px}
    body.gjc-on .caixa-row{grid-template-columns:62px minmax(110px,1.2fr) minmax(88px,1fr) minmax(76px,1fr);gap:10px;padding:6px 12px}
    body.gjc-on[data-gjc=pool] #content > .pad{grid-template-columns:290px minmax(0,1fr);column-gap:16px}
    body.gjc-on .pool-func-item{grid-template-columns:1fr;gap:2px}
    body.gjc-on .wha-card{grid-template-columns:minmax(0,1fr) 200px} }
  @media screen and (min-width:1100px) and (max-width:1499px){ body.gjc-on .h-user{display:none} }
  @media screen and (min-width:1700px){ body.gjc-on{--lado:390px} }
  `;
  (function () {
    if (id('gn-gorjeta-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-gorjeta-central-css'; st.textContent = css;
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
  function abasDe(p) { return p[3].filter(visivel); }
  function acha(k) { return PARTES.filter(function (p) { return p[0] === k; })[0]; }
  function parteDe(a) { for (var i = 0; i < PARTES.length; i++) if (PARTES[i][3].indexOf(a) >= 0) return PARTES[i][0]; return a; }
  function ir(a) { setTab(a); if (a !== 'saldo') id('content').scrollTop = 0; seguro(); }   // o Saldo Pool rola sozinho até a semana
  function irParte(k) {
    var l = abasDe(acha(k)); if (!l.length) return;
    ir(parteDe(aba()) !== k && l.indexOf(ultima[k]) >= 0 ? ultima[k] : l[0]);
  }
  function mostrar(e, foco) {
    if (!e) return;
    try { e.scrollIntoView({ block: 'center' }); if (foco) foco.focus({ preventScroll: true }); } catch (x) {}
    e.classList.remove('gjc-pisca'); void e.offsetWidth; e.classList.add('gjc-pisca');
  }

  // ── Números da semana: os do app, só leitura (getWD não grava; calcSemana é conta pura) ──
  function semBruto(i, wd) {   // dias que já passaram, com a loja aberta, sem bruto
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    return CAL[i].days.reduce(function (l, d, n) {
      var dt = new Date(d.y, d.m - 1, d.d), iso = d.y + '-' + dois(d.m) + '-' + dois(d.d);
      if (dt < hoje && !(parseFloat((wd.brutos || [])[n]) > 0) && !(window.gnLojaFechada && window.gnLojaFechada(iso, LOJA))) l.push([n, d.nome + ' ' + dois(d.d) + '/' + dois(d.m)]);
      return l;
    }, []);
  }
  function numeros() {
    var i = state.semIdx, wd = getWD(i), c = calcSemana(wd, getSaldoAntes(i)), gente = c.funcCalc;
    return { i: i, wd: wd, c: c, bruto: (wd.brutos || []).reduce(function (s, v) { return s + (parseFloat(v) || 0); }, 0),
      liq: gente.reduce(function (s, f) { return s + f.liquido; }, 0), falta: gente.filter(function (f) { return f.nFS > 0; }), dias: semBruto(i, wd) };
  }

  // ── Coluna, título, semana e abas ───────────────────────────────────────────────────────
  function coluna(vez, n) {
    var c = id('gjc-col');
    if (!c) {
      c = document.createElement('nav'); c.id = 'gjc-col'; c.setAttribute('aria-label', 'Partes do app Gorjetas'); document.body.appendChild(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var o = b.getAttribute('data-gjc-ir');
        if (o === 'home') window.location.href = '/gn-home.html';
        else if (o === 'buscar') abrirBusca();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); redesenhar(); }
        else if (o === 'guia') ir('guia');
        else irParte(o);
      });
    }
    var parte = parteDe(vez);
    function bt(o, ic, nome, cls, extra, num) { return '<button type="button" data-gjc-ir="' + o + '" class="' + (cls || '') + (parte === o ? ' on' : '') + '"' + (parte === o ? ' aria-current="page"' : '') + (extra || '') + '>' + (ic ? '<b>' + ic + '</b>' : '') + nome + (num ? '<i>' + num + '</i>' : '') + '</button>'; }
    por(c, bt('home', '🏠', 'Home') + '<hr>' + PARTES.map(function (p) { return abasDe(p).length ? bt(p[0], p[1], p[2], '', '', p[0] === 'semana' ? n.dias.length : 0) : ''; }).join('') +
      bt('buscar', '🔍', 'Buscar', 'pe', ' title="Buscar aba ou pessoa (tecla /)"') + bt('guia', '', '📖 Guia', 'mini') +
      bt('antigo', '', 'Antigo', 'mini', ' title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo"'));
  }
  function topo(vez) {
    var cab = document.querySelector('#app > .header'), t = id('gjc-tit'), s = id('gjc-sem'), el = id('gjc-abas'), dias = id('gjc-dias');
    if (!t) {
      t = document.createElement('div'); t.id = 'gjc-tit'; cab.insertBefore(t, cab.firstChild);
      s = document.createElement('div'); s.id = 'gjc-sem';
      s.innerHTML = '<button type="button" data-passo="-1" aria-label="Semana anterior" title="Semana anterior">‹</button><select aria-label="Semana"></select><button type="button" data-passo="1" aria-label="Próxima semana" title="Próxima semana">›</button>';
      cab.appendChild(s);
      // Fora do #content: sair do campo em edição grava (e às vezes redesenha a aba) antes do clique chegar aqui.
      s.addEventListener('click', function (e) { var b = e.target.closest('[data-passo]'); if (b) setSemIdx(state.semIdx + Number(b.getAttribute('data-passo'))); });
      s.querySelector('select').addEventListener('change', function () { setSemIdx(Number(this.value)); });
      el = document.createElement('div'); el.id = 'gjc-abas'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Abas desta parte'); cab.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) ir(b.getAttribute('data-aba')); });
      dias = document.createElement('div'); dias.id = 'gjc-dias'; dias.setAttribute('aria-hidden', 'true');
      id('content').parentNode.insertBefore(dias, id('content'));
    }
    if (dias.nextElementSibling !== id('content')) id('content').parentNode.insertBefore(dias, id('content'));   // a faixa da semana errada entra logo antes do #content
    var k = parteDe(vez), p = acha(k), l = p ? abasDe(p) : [], nome = (ABAS[vez] || ['', '', 'Gorjetas'])[2];
    if (t.textContent !== nome) t.textContent = nome;
    por(el, l.length < 2 ? '' : l.map(function (a) {
      return '<button type="button" data-aba="' + a + '" title="' + escp(ABAS[a][3]) + '" class="' + (a === vez ? 'on' : '') + '"' + (a === vez ? ' aria-current="page"' : '') + '>' + ABAS[a][0] + ' ' + escp(ABAS[a][1]) + '</button>';
    }).join(''));
    if (l.indexOf(vez) >= 0) ultima[k] = vez;

    s.hidden = SEMANA_EM.indexOf(vez) < 0;
    var atual = calcSemIdxAtual(), sel2 = s.querySelector('select'), anos = {};
    if (s.getAttribute('data-atual') !== String(atual)) {
      CAL.forEach(function (w, i) { anos[w.year] = (anos[w.year] || '') + '<option value="' + i + '">' + rotulo(i) + ' · ' + escp(periodo(i)) + (i === atual ? ' · atual' : '') + '</option>'; });
      sel2.innerHTML = Object.keys(anos).map(function (a) { return '<optgroup label="' + a + '">' + anos[a] + '</optgroup>'; }).join('');
      s.setAttribute('data-atual', atual);
    }
    // Cancelar a pergunta deixa o seletor na semana recusada: aqui ele volta para a da tela.
    if (sel2.value !== String(state.semIdx)) sel2.value = String(state.semIdx);
    s.querySelector('[data-passo="-1"]').disabled = state.semIdx <= 0;
    s.querySelector('[data-passo="1"]').disabled = state.semIdx >= CAL.length - 1;

    var h = new Date();
    por(dias, '<span>Funcionário</span>' + CAL[state.semIdx].days.map(function (d) {
      return '<span' + (d.d === h.getDate() && d.m === h.getMonth() + 1 && d.y === h.getFullYear() ? ' class="hoje"' : '') + '>' + d.nome + ' ' + dois(d.d) + '</span>'; }).join('') + '<span>Líquido</span><span></span>');
  }

  // ── Direita ─────────────────────────────────────────────────────────────────────────────
  function qt(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  // Cada aviso: [cor, texto, detalhe, destino]. Destino: aba, 'dia:<n>', 'pessoa:<vaga>' ou 'sem:<índice>'.
  function avisos(n) {
    var R = '#DC2626', A = '#D97706', B = '#2563EB', out = [], atual = calcSemIdxAtual(), de, ant, l;
    if (syncStatus === 'err') out.push([R, 'Não salvou na nuvem', 'o app tenta de novo sozinho; confira a internet', 'log']);
    if (!n.c.nAtivos && (de = semanaAnteriorComNomes(n.i)) >= 0) out.push([R, 'Semana sem nenhum funcionário', 'a ' + rotulo(de) + ' tem a equipe', 'funcs']);
    if (n.dias.length) out.push([A, qt(n.dias.length, 'dia sem bruto', 'dias sem bruto'), n.dias.map(function (d) { return d[1]; }).join(', '), 'dia:' + n.dias[0][0]]);
    if (n.i === atual && state.allData[String(atual - 1)]) {
      ant = getWD(atual - 1); l = semBruto(atual - 1, ant);
      if (l.length) out.push([A, 'Semana passada incompleta', 'sem bruto: ' + l.map(function (d) { return d[1]; }).join(', '), 'sem:' + (atual - 1)]);
    }
    if (n.wd.dist === 'NÃO') out.push([A, 'O pool não será distribuído', 'fica retido: ' + fmtBRL(n.c.retido), 'pool']);
    if (n.falta.length) out.push([B, qt(n.falta.length, 'pessoa com falta', 'pessoas com falta'), n.falta.slice(0, 3).map(function (f) { return f.nome.trim(); }).join(', ') + (n.falta.length > 3 ? ' e mais ' + (n.falta.length - 3) : ''), 'pessoa:' + n.wd.funcs.findIndex(function (f) { return f.nome.trim() === n.falta[0].nome.trim(); })]);
    var PARA = { dia: 'semana', sem: 'semana', pessoa: 'funcs' };
    return out.filter(function (a) { return visivel(PARA[a[3].split(':')[0]] || a[3]); });
  }
  function levar(o) {
    var p = o.split(':');
    if (p[0] === 'dia') { if (aba() !== 'semana') ir('semana'); var c = id('bruto-' + p[1]); if (c) mostrar(c.closest('.caixa-row'), c); }
    else if (p[0] === 'pessoa') { if (aba() !== 'funcs') ir('funcs'); mostrar(id('fc-' + p[1])); }
    else if (p[0] === 'sem') { if (aba() !== 'semana') ir('semana'); setSemIdx(Number(p[1])); }
    else ir(o);
  }
  function lado(n) {
    var el = id('gjc-lado');
    if (!el) {
      el = document.createElement('aside'); el.id = 'gjc-lado'; el.setAttribute('aria-label', 'Números da semana e o que precisa de você');
      document.body.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-vai]'); if (b) levar(b.getAttribute('data-vai')); });
    }
    var linhas = [['semana', 'Base (90%)', n.c.baseTotal], ['pool', 'Pool de rateio', n.c.poolRateio], ['funcs', 'Líquido da equipe', n.liq], ['saldo', 'Fica retido', n.c.retido]].filter(function (x) { return visivel(x[0]); });
    var l = avisos(n);
    por(el, '<div class="g">' + escp(fmtBRL(n.bruto)) + '</div><div class="gl">Bruto da ' + rotulo(n.i) + ' · ' + escp(periodo(n.i)) + '</div>' +
      linhas.map(function (x) { return '<button type="button" class="li" data-vai="' + x[0] + '"><span>' + x[1] + '</span><b>' + escp(fmtBRL(x[2])) + '</b></button>'; }).join('') +
      '<h3>Precisa de você</h3>' + (l.map(function (a) {
        return '<button type="button" class="fa" data-vai="' + a[3] + '"><i style="background:' + a[0] + '"></i><b>' + escp(a[1]) + '<small>' + escp(a[2]) + '</small></b><span>›</span></button>'; }).join('') || '<p>Nada pendente nesta semana.</p>'));
  }

  // ── Busca ───────────────────────────────────────────────────────────────────────────────
  function limpa(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function achados() {
    var q = limpa((id('gjc-q') || {}).value || '').trim(), out = [];
    PARTES.forEach(function (p) { abasDe(p).forEach(function (a) { out.push({ e: ABAS[a][0], n: ABAS[a][2], t: ABAS[a][3], f: function () { ir(a); } }); }); });
    if (q && visivel('funcs')) getWD(state.semIdx).funcs.forEach(function (f, i) { if (f.nome.trim()) out.push({ e: '👤', n: f.nome.trim(), t: 'na ' + rotulo(state.semIdx), f: function () { levar('pessoa:' + i); } }); });
    out.push({ e: '📖', n: 'Guia do app', t: 'passo a passo', f: function () { ir('guia'); } });
    out.push({ e: '🏠', n: 'Home da loja', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } });
    return out.filter(function (x) { return !q || limpa(x.n + ' ' + x.t).indexOf(q) >= 0; });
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
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="gjc-q" type="text" autocomplete="off" placeholder="Aba ou pessoa" aria-label="Buscar aba ou pessoa"><div id="gjc-res"></div></div>';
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
  // Saldo Pool lista todas as semanas do calendário (até 2028): as futuras sem nada somem da vista, não do app.
  function futuras(vez) {
    var st = id('gjc-futuras'), n = calcSemIdxAtual() + 4;   // título, quadro e a 1ª semana são os três primeiros
    if (!st) { st = document.createElement('style'); st.id = 'gjc-futuras'; document.head.appendChild(st); }
    var t = vez !== 'saldo' ? '' : '@media ' + TELA + '{body.gjc-on[data-gjc=saldo] .saldo-row:nth-child(n + ' + n + '):not(.cs,.saldo-atual,:has(.saida-form)){display:none}}';
    if (st.textContent !== t) st.textContent = t;
  }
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
    var liga = ligado(), d = dentro(), on = liga && d, vez = aba();
    tema(liga);
    classe('gjc-on', on);
    voltar(larga() && !liga && d);
    if (!on) { fecharBusca(); return; }
    if (document.body.getAttribute('data-gjc') !== vez) document.body.setAttribute('data-gjc', vez);
    var n = numeros();
    futuras(vez); coluna(vez, n); topo(vez); lado(n);
  }
  // Erro aqui nunca pode parar o app: registra e volta sozinho ao layout de antes.
  function seguro() {
    try { aplicar(); }
    catch (e) { window.gnLogError && window.gnLogError('gorjeta:central', e); try { classe('gjc-on', false); tema(false); } catch (e2) {} }
  }
  function depois() { if (relogio) return; relogio = setTimeout(function () { relogio = 0; seguro(); }, 40); }
  window._gjCentral = { ligado: ligado, aplicar: seguro };

  function iniciar() {
    document.addEventListener('keydown', tecla);
    var ligada = function () { return document.body.classList.contains('gjc-on'); }, ct = id('content');
    if (window.MutationObserver) {
      new MutationObserver(function () { if (ligada()) seguro(); }).observe(ct, { childList: true });
      new MutationObserver(depois).observe(id('app'), { attributes: true, attributeFilter: ['style'] });
      new MutationObserver(function () { if (ligada()) depois(); }).observe(id('sync-txt'), { childList: true, characterData: true, subtree: true });
    }
    // Bruto e presença mudam os números no lugar, sem redesenhar a aba.
    ['change', 'focusout'].forEach(function (ev) { ct.addEventListener(ev, function () { if (ligada()) depois(); }); });
    // Nome comprido cortado na linha: o mouse em cima mostra inteiro.
    ct.addEventListener('mouseover', function (e) { if (ligada() && e.target.matches && e.target.matches('.fc-nome')) e.target.title = e.target.value; });
    try { window.matchMedia(MEDIA).addEventListener('change', seguro); } catch (e) {}
    // Imprimir sai no claro, sem a coluna e a direita (o CSS só vale na tela).
    window.addEventListener('beforeprint', function () { if (!ligada()) return; imprimindo = true; tema(false); });
    window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; seguro(); });
    seguro();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
