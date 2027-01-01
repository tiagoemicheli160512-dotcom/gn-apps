/* ── Avaliações no COMPUTADOR: CENTRAL COM AVISOS (layout 2027) ──────────────────────────
   Pedido do Tiago (31/12/2026, "Montar o próximo"): depois do Painel, da Home, do Check-list, do Lojas, do
   Pedidos, do RH, do Caixa e do Gorjetas, as Avaliações no mesmo layout. Só layout: nota, pesos, faixa, trava,
   gravação, permissões e textos do WhatsApp são os de sempre.

   O que muda numa tela de 1100 px ou mais, com alguém logado:
     - o menu lateral vira uma coluna (Home, Equipe, Relatórios, Ranking, Buscar) e o menu do pé sai da frente;
     - no alto, quantos da equipe estão em dia, a barra até os 50% e os quatro números de sempre;
     - à direita, fixo, quem falta avaliar, com Avaliar ou Continuar, e quem vence nos próximos 30 dias;
     - avaliar é uma pergunta por vez, com as 12 perguntas à direita; a pessoa abre na ficha. São as telas que
       ele aprovou no celular em 26/12/2026 (gn-aval-tela.js), não uma cópia.

   Aqui só se DESENHA. Quem conta, grava e decide é o gn-avaliacoes.html, que entrega tudo pronto no `x`. O React
   de lá refaz o #root inteiro a cada toque: por isso a coluna e a direita moram fora dele (senão a rolagem voltava
   ao topo a cada resposta) e o centro é devolvido para o app desenhar.

   Onde NÃO vale: abaixo de 1100 px, tela de login e gn_av_pc = 'antigo' (o botão "Antigo" grava isso; no menu
   antigo aparece "Layout 2027" para voltar). 'antigo' também é o padrão das suítes (tests/_env.js). Erro no desenho
   volta às telas de sempre. Teste: tests/e2e/e2e_avaliacoes_central.js. */
(function () {
  'use strict';
  if (window.gnAvalCentral) return;
  var CHAVE = 'gn_av_pc';                 // 'antigo' desliga
  var MEDIA = '(min-width: 1100px)', TELA = 'screen and ' + MEDIA;
  var FX = { ouro: 'Ouro', padrao: 'Padrão', amarelo: 'Amarelo', vermelho: 'Alerta' };
  var PARTES = { lista: ['📋', 'Equipe'], relatorio: ['📤', 'Relatórios'], mestre: ['🏆', 'Ranking'] };
  var PERTO = 30;                         // dias: quem está em dia e vence logo
  var D = null, quebrou = false, imprimindo = false, sel = 0, avisar = null, fila = false;

  function id(i) { return document.getElementById(i); }
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function escp(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function larga() { try { return window.matchMedia(MEDIA).matches; } catch (e) { return false; } }
  function ligado() { return !quebrou && !!window.gnAvalTela && !!window.gnAvalEquipe && ler(CHAVE) !== 'antigo' && larga(); }
  function classe(nome, sim) { var c = document.body.classList; if (c.contains(nome) !== !!sim) c.toggle(nome, !!sim); }
  function por(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  function n(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  function dm(iso) { return iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) : ''; }
  function mais(iso, dias) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + dias); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function limpa(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  var css = `
  #avc-col,#avc-lado,.avc-voltar,.avc-busca{display:none}
  @media ${TELA}{
    .avc-voltar{display:flex;align-items:center;gap:9px;margin:12px 14px 0;padding:8px 12px;border-radius:999px;border:1px solid var(--bd);background:var(--card);color:var(--txt);font-weight:700;font-size:13px;font-family:system-ui,sans-serif;cursor:pointer}
    body.avc-on{--lado:330px;--larg:1180px;--lat:max(22px,calc((100vw - 96px - var(--lado) - var(--larg)) / 2));--b3:rgba(0,0,0,.24);--sobe:0 2px 0 rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.05);--lar:#A83E05;--sim:#126029;--esq:light;padding:0 var(--lado) 0 96px!important;--mut:#4A5567;--ouro:#7A5600;--warn:#8A4B00;--erro:#A8161F;--ok:#126029}
    :root[data-tema="escuro"] body.avc-on{--b3:rgba(255,255,255,.24);--sobe:0 2px 0 rgba(0,0,0,.5),0 4px 10px rgba(0,0,0,.25);--lar:#FDBA74;--sim:#6EE7A8;--esq:dark;--mut:#BAC2CF;--ouro:#F2C45A;--warn:#FBBF24;--erro:#FCA5A5;--ok:#6EE7A8}
    :root[data-acabamento="metal"]:not([data-tema="escuro"]) body.avc-on{--mut:#3A414B}
    body.avc-on #sidebar-nav{display:none!important}
    body.avc-on :is(button,[tabindex]):focus-visible{outline:3px solid #3B82F6;outline-offset:2px}
    body.avc-on :is(input,select,textarea){color-scheme:var(--esq)}

    /* coluna */
    body.avc-on #avc-col{display:flex;flex-direction:column;gap:5px;position:fixed;top:0;bottom:0;left:0;width:96px;box-sizing:border-box;z-index:110;background:var(--card);border-right:1px solid var(--bd);padding:10px 6px;overflow-y:auto;scrollbar-width:none;font-family:"Segoe UI",system-ui,sans-serif}
    #avc-col button{position:relative;flex:none;min-height:62px;border:1px solid transparent;background:none;border-radius:16px;font-family:inherit;font-weight:700;font-size:13px;line-height:1.15;color:var(--mut);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px;cursor:pointer}
    #avc-col button b{font-size:22px;line-height:1;font-weight:400}
    #avc-col button:hover{background:var(--surface);color:var(--txt)}
    #avc-col button.on{background:color-mix(in srgb,var(--laranja) 20%,var(--card));border-color:color-mix(in srgb,var(--laranja) 60%,transparent);color:var(--txt)}
    #avc-col button:active{transform:translateY(2px)}
    #avc-col hr{border:0;border-top:1px solid var(--bd);margin:1px 8px;flex:none;width:auto}
    #avc-col .pe{margin-top:auto}
    #avc-col .mini{min-height:34px;font-size:12.5px;border-color:var(--bd);background:var(--card);box-shadow:var(--sobe)}
    #avc-col i{font-style:normal;position:absolute;top:4px;right:16px;min-width:19px;height:19px;border-radius:10px;background:#DC2626;color:#fff;font-size:12px;font-weight:800;line-height:19px;text-align:center;padding:0 5px;box-shadow:0 0 0 2px var(--card);box-sizing:border-box}

    /* centro */
    .avc{min-height:100vh;box-sizing:border-box;padding:14px var(--lat) 48px;color:var(--txt);font-family:"Segoe UI",system-ui,sans-serif;font-size:14.5px;line-height:1.4}
    .avc :is(button,input,select,textarea){font-family:inherit;color:inherit}
    .avc-cab{display:flex;align-items:center;gap:12px;min-height:46px;margin-bottom:12px}
    .avc-cab>div{flex:1;min-width:0}
    .avc h1{font-size:23px;font-weight:850;letter-spacing:-.5px;line-height:1.2;margin:0}
    .avc-sub{font-size:13.5px;color:var(--mut)}
    .avc-bt{min-height:44px;border:0;border-radius:22px;background:var(--laranja);color:#fff!important;font-weight:800;font-size:14.5px;padding:0 20px;cursor:pointer;box-shadow:0 3px 0 color-mix(in srgb,var(--laranja) 70%,#000);flex:none}
    .avc-bt:active{transform:translateY(3px);box-shadow:none}
    .avc-bt.vd{background:#15803d;box-shadow:0 3px 0 #0d5a2a}
    .avc-bt.larga{width:100%}
    .avc-nums{display:grid;grid-template-columns:minmax(0,1.9fr) repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
    .avc-nums.so4{grid-template-columns:repeat(4,minmax(0,1fr))}
    .avc-n,.avc-placar{background:var(--card);border:1px solid var(--bd);border-radius:18px;box-shadow:var(--sobe);padding:13px 16px}
    .avc-n b{display:block;font-size:30px;font-weight:850;line-height:1.1;letter-spacing:-.5px;font-variant-numeric:tabular-nums}
    .avc-n span{font-size:13.5px;color:var(--mut)}
    .avc-placar .lin{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
    .avc-placar .lin b{font-size:30px;font-weight:850;line-height:1.1;letter-spacing:-.5px;font-variant-numeric:tabular-nums}
    .avc-placar .lin span{font-size:14px;color:var(--mut)}
    .avc-barra{position:relative;height:11px;border-radius:6px;background:var(--trilho);overflow:hidden;margin:8px 0 5px}
    .avc-barra u{display:block;height:100%;background:#16A34A;border-radius:6px;text-decoration:none}
    .avc-barra s{position:absolute;top:0;bottom:0;width:2px;background:var(--txt);opacity:.65}
    .avc-placar small{font-size:13px;color:var(--mut)}
    .avc-filtros{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}
    .avc-filtros input{flex:1 1 200px;min-width:0;min-height:42px;border:1px solid var(--bd);border-radius:21px;background:var(--card);padding:0 17px;font-size:14.5px;outline-color:var(--laranja);box-sizing:border-box}
    .avc-chip{min-height:38px;border:1px solid var(--bd);background:var(--card);color:var(--mut)!important;border-radius:999px;padding:0 14px;font-weight:700;font-size:13.5px;box-shadow:var(--sobe);cursor:pointer;flex:none}
    .avc-chip:hover{border-color:var(--b3);color:var(--txt)!important}
    .avc-chip.on{background:color-mix(in srgb,var(--laranja) 20%,var(--card));border-color:color-mix(in srgb,var(--laranja) 60%,transparent);color:var(--txt)!important}
    .avc-ord{display:flex;align-items:center;gap:7px;font-size:13.5px;color:var(--mut);margin-left:auto}
    .avc-lista{background:var(--card);border:1px solid var(--bd);border-radius:18px;box-shadow:var(--sobe);overflow:hidden}
    .avc-l{display:grid;grid-template-columns:70px minmax(150px,1.6fr) minmax(104px,1fr) minmax(84px,.7fr) 142px;gap:4px 14px;align-items:center;padding:9px 16px;border-top:1px solid var(--bd);cursor:pointer}
    .avc-l:first-child{border-top:0}
    .avc-l.cab{cursor:default;padding:7px 16px;font-size:13px;color:var(--mut);background:var(--surface)}
    .avc-l:not(.cab):hover{background:color-mix(in srgb,var(--laranja) 6%,var(--card))}
    .avc-l strong{font-size:20px;font-weight:850;font-variant-numeric:tabular-nums}
    .avc-l b{display:block;font-size:15px;font-weight:750;overflow-wrap:anywhere;line-height:1.3}
    .avc-l small{display:block;font-size:13px;color:var(--mut);line-height:1.35}
    .avc-l .fx{display:none;font-weight:600}
    .avc-l .acoes{display:flex;gap:7px;justify-content:flex-end}
    .avc-pq{min-height:34px;border:1px solid var(--bd);background:var(--card);border-radius:12px;padding:0 13px;font-weight:700;font-size:13.5px;cursor:pointer}
    .avc-pq:hover{border-color:var(--b3)}
    .avc-pq.x{color:var(--erro);padding:0 11px}
    .avc-vazio{text-align:center;padding:44px 20px;color:var(--mut);font-size:15px}

    /* relatórios: escolha à esquerda, texto à direita */
    .avc-rel{display:grid;grid-template-columns:minmax(230px,.62fr) minmax(0,1fr);gap:14px;align-items:start}
    .avc-cx{background:var(--card);border:1px solid var(--bd);border-radius:18px;box-shadow:var(--sobe);padding:16px}
    .avc-cx label{display:block;font-weight:700;font-size:14px;margin:14px 0 6px}
    .avc-cx select{width:100%;min-height:46px;border:1px solid var(--bd);border-radius:14px;background:var(--bg);padding:0 12px;font-size:14.5px}
    .avc-tipos{display:grid;gap:7px}.avc-tipos .avc-chip{min-height:44px;text-align:left;font-size:14.5px}
    .avc-cx textarea{width:100%;height:calc(100vh - 210px);min-height:320px;box-sizing:border-box;border:1px solid var(--bd);border-radius:14px;background:var(--bg);padding:14px;font-size:14px;line-height:1.65;resize:none;margin-bottom:12px;white-space:pre-wrap}
    .avc-evo{display:flex;align-items:flex-end;gap:8px;margin-top:16px;min-height:120px}
    .avc-evo div{flex:1;max-width:64px;text-align:center;font-size:13px;font-weight:700}
    .avc-evo u{display:block;border-radius:8px 8px 0 0;margin:3px 0 5px;text-decoration:none}
    .avc-evo small{font-size:13px;font-weight:500;color:var(--mut)}

    /* ranking */
    .avc-rank{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:10px}
    .avc-r{display:flex;align-items:center;gap:14px;text-align:left;background:var(--card);border:1px solid var(--bd);border-radius:18px;box-shadow:var(--sobe);padding:13px 16px;min-width:0}
    button.avc-r{cursor:pointer}button.avc-r:hover{border-color:var(--b3)}
    .avc-r strong{display:block;font-size:26px;font-weight:850;line-height:1.1;font-variant-numeric:tabular-nums}
    .avc-r>div:first-child{width:74px;flex:none;text-align:center;font-size:13px;font-weight:700}
    .avc-r b{display:block;font-size:15.5px}.avc-r small{display:block;font-size:13px;color:var(--mut);line-height:1.35}

    /* avaliar e ficha: as telas de sempre (gn-aval-tela.js) com espaço de computador */
    body.avc-on .avt{background:none}
    body.avc-on .avt-cab{padding:12px var(--lat);background:var(--bg);border-bottom-color:transparent}
    body.avc-on .avt-cab b{font-size:21px;font-weight:850;letter-spacing:-.4px}
    body.avc-on .avt-vol{width:40px;height:40px;background:var(--card);box-shadow:var(--sobe)}
    body.avc-on #avt-form .avt-corpo{max-width:820px;margin:0 auto;padding:6px 22px 110px}
    body.avc-on .avt-nota{min-height:58px;font-size:15px}
    body.avc-on .avt-nota:hover{border-color:var(--b3)}
    body.avc-on .avt-nota.on{border-color:var(--laranja)}
    body.avc-on .avt-pe{left:96px;right:var(--lado);justify-content:center;padding:12px 22px 14px}
    body.avc-on .avt-pe .avt-bt{max-width:400px}
    body.avc-on #avt-ficha .avt-corpo{padding:6px var(--lat) 110px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
    body.avc-on #avt-ficha .avt-corpo>*{margin:0}
    body.avc-on #avt-ficha .avt-corpo>:nth-child(n+3){grid-column:1/-1}
    body.avc-on #avt-ficha .avt-corpo>:nth-child(3):has([data-avt-resp]){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:28px}
    body.avc-on #avt-ver-resp{grid-column:1/-1}
    body.avc-on .avt-lin:is(button):hover b{text-decoration:underline;text-underline-offset:3px}
    body.avc-on .avt-ok{color:var(--sim)}

    /* direita */
    body.avc-on #avc-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;background:var(--card);color:var(--txt);border-left:1px solid var(--bd);padding:18px 16px 24px;z-index:105;scrollbar-width:thin;font-family:"Segoe UI",system-ui,sans-serif;font-size:14.5px;line-height:1.4}
    #avc-lado h2{font-size:19px;font-weight:850;margin:0 0 8px;letter-spacing:-.3px}
    #avc-lado h3{font-size:14.5px;font-weight:800;margin:18px 0 4px}
    #avc-lado p{font-size:14px;color:var(--mut);line-height:1.45;margin:8px 0 0}
    #avc-lado .al{border-radius:14px;padding:11px 13px;font-size:14px;background:var(--surface);color:var(--txt);margin:0}
    #avc-lado .al.r{background:color-mix(in srgb,#DC2626 13%,var(--card))}
    #avc-lado .al.v{background:color-mix(in srgb,#16A34A 13%,var(--card))}
    .avc-p{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--bd)}
    .avc-p div{flex:1;min-width:0}.avc-p b{display:block;font-size:14.5px;font-weight:750;line-height:1.3;overflow-wrap:anywhere}
    .avc-p small{display:block;font-size:13px;color:var(--mut);line-height:1.35}
    #avc-lado button{font-family:inherit;cursor:pointer}
    .avc-p button{flex:none;min-height:36px;border:0;border-radius:18px;padding:0 14px;font-weight:800;font-size:13.5px;background:var(--laranja);color:#fff;box-shadow:0 2px 0 color-mix(in srgb,var(--laranja) 70%,#000)}
    .avc-p button.cz{background:var(--surface);color:var(--txt);box-shadow:0 2px 0 var(--bd)}
    .avc-q{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;text-align:left;border:0;background:none;color:var(--txt);border-radius:12px;padding:7px 8px;min-height:42px;font-size:14px;line-height:1.3}
    .avc-q:hover:not([disabled]){background:var(--surface)}
    .avc-q.on{background:color-mix(in srgb,var(--laranja) 20%,var(--card))}
    .avc-q[disabled]{color:var(--mut);cursor:default!important}
    .avc-q i{font-style:normal;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--surface);font-size:13px;font-weight:800}
    .avc-q.sim i{background:#15803D;color:#fff}
    .avc-q strong{font-size:15px;font-variant-numeric:tabular-nums}

    /* busca */
    .avc-busca.open{display:flex;position:fixed;inset:0;z-index:290;background:rgba(0,0,0,.55);justify-content:center;align-items:flex-start;padding:9vh 16px 16px;font-family:"Segoe UI",system-ui,sans-serif}
    .avc-busca > div{width:min(560px,100%);max-height:78vh;background:var(--card);color:var(--txt);border:1px solid var(--bd);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4);box-sizing:border-box}
    .avc-busca input{min-height:48px;border:2px solid var(--b3);border-radius:14px;font-family:inherit;font-size:17px;font-weight:700;padding:0 14px;background:var(--bg);color:var(--txt);outline:none}
    #avc-res{overflow-y:auto;display:grid;gap:2px}
    #avc-res button{display:flex;align-items:center;gap:11px;min-height:42px;border:0;background:none;border-radius:12px;padding:0 12px;color:var(--txt);font-family:inherit;font-weight:700;font-size:15px;text-align:left;cursor:pointer}
    #avc-res span{flex:1}#avc-res small{font-size:13px;font-weight:600;color:var(--mut)}
    #avc-res button.on,#avc-res button:hover{background:color-mix(in srgb,var(--laranja) 24%,var(--card))}
    #avc-res p{padding:12px;font-size:14px;color:var(--mut);margin:0}
    body.avc-on #gn-vendahist-faixa{left:104px!important;right:calc(var(--lado) + 8px)!important}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){
    body.avc-on{--lado:290px;--lat:16px}
    .avc-nums{grid-template-columns:repeat(4,minmax(0,1fr))}.avc-placar{grid-column:1/-1}
    .avc-l{grid-template-columns:76px minmax(120px,1.5fr) minmax(96px,1fr) 142px}.avc-l>.st{display:none}.avc-l .fx{display:block}
  }
  @media screen and (min-width:1700px){ body.avc-on{--lado:400px} }
  `;
  (function () {
    if (id('gn-aval-central-css')) return;
    var st = document.createElement('style'); st.id = 'gn-aval-central-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  // ── Tema: o do aparelho; sem escolha, escuro na central e claro fora dela ───────────────
  function tema(liga) {
    if (!window.gnTema || ler('gn_tema') || ler('gn_chk_tema')) return;
    var quer = liga ? 'escuro' : 'claro';
    if (window.gnTema.atual() !== quer) window.gnTema.aplicar(quer);
  }

  // ── Centro: devolve o desenho para o React do app ───────────────────────────────────────
  // x.h é o createElement do app. Número puro em style não vira px nele: aqui o tamanho mora no CSS.
  function cabeca(h, titulo, sub, extra) { return h('div', { className: 'avc-cab' }, h('div', null, h('h1', null, titulo), h('div', { className: 'avc-sub' }, sub)), extra || null); }
  function chip(h, on, txt, f, dado) { return h('button', { key: txt, className: 'avc-chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'data-avc-chip': dado, onClick: f }, txt); }
  function prazo(r) {
    if (!r.vencidos.length) return 'Toda a equipe está em dia';
    var falta = r.faltaPraLiberar > 0 ? (r.faltaPraLiberar === 1 ? 'falta' : 'faltam') + ' ' + r.faltaPraLiberar + ' para liberar os apps' : '';
    if (r.trava) return 'Apps fechados para gerente e sub, ' + falta;
    return (falta ? falta.charAt(0).toUpperCase() + falta.slice(1) : n(r.vencidos.length, 'pessoa', 'pessoas') + ' ainda para avaliar') + ', prazo ' + dm(r.prazo);
  }
  function lista(x) {
    var h = x.h, r = x.montada && x.montada.r, fe = x.avs.filter(function (a) { return a.finalizada; });
    function num(v, l, cor) { return h('div', { key: l, className: 'avc-n' }, h('b', cor ? { style: { color: cor } } : null, String(v)), h('span', null, l)); }
    function faixa(k) { return fe.filter(function (a) { return x.faixa(a) === k; }).length; }
    return h('div', { className: 'avc', id: 'avc-equipe' },
      cabeca(h, 'Avaliações', [x.loja, x.usuario].filter(Boolean).join(' · '), h('button', { className: 'avc-bt', id: 'avc-nova', onClick: function () { x.nova('', ''); } }, '+ Nova avaliação')),
      h('div', { className: 'avc-nums' + (x.eqFuncs === false ? ' so4' : '') },
        x.eqFuncs === false ? null : h('div', { className: 'avc-placar' }, h('div', { id: 'av-eq-hero' },
          r ? [h('div', { key: 'a', className: 'lin' }, h('b', null, r.emDia + ' de ' + r.total), h('span', null, 'em dia com a avaliação')),
            h('div', { key: 'b', className: 'avc-barra' }, h('u', { style: { width: r.pct + '%' } }), h('s', { style: { left: x.LIBERA + '%' } })),
            h('small', { key: 'c' }, r.pct + '% em dia, ' + x.LIBERA + '% libera')]
            : h('div', { className: 'lin' }, h('b', null, '…'), h('span', null, 'carregando a equipe')))),
        num(x.avs.length, 'Total'), num(fe.length, 'Fechadas'), num(faixa('ouro'), 'Ouro', 'var(--ouro)'), num(faixa('vermelho'), 'Alerta', 'var(--erro)')),
      h('div', { className: 'avc-filtros' },
        h('input', { type: 'text', id: 'avc-filtro', value: x.busca, placeholder: 'Buscar pelo nome', 'aria-label': 'Buscar pelo nome', onChange: function (e) { x.setBusca(e.target.value); } }),
        [['todos', 'Todos'], ['ouro', 'Ouro'], ['padrao', 'Padrão'], ['amarelo', 'Amarelo'], ['alerta', 'Alerta']].map(function (f) { return chip(h, x.filtro === f[0], f[1], function () { x.setFiltro(f[0]); }, f[0]); }),
        h('div', { className: 'avc-ord' }, 'Ordenar', [['data', 'Data'], ['nota', 'Nota'], ['nome', 'Nome']].map(function (o) { return chip(h, x.ordem === o[0], o[1], function () { x.setOrdem(o[0]); }, o[0]); }))),
      h('div', { className: 'avc-lista', id: 'avc-lista' },
        x.vis.length ? h('div', { className: 'avc-l cab' }, h('span', null, 'Nota'), h('span', null, 'Pessoa'), h('span', null, 'Avaliada em'), h('span', { className: 'st' }, 'Situação'), h('span', null, '')) : null,
        x.vis.length ? x.vis.map(function (a) {
          var nota = x.calcNota(a), d = x.delta(a), cor = nota > 0 && a.finalizada ? x.resultado(a).cor : 'var(--mut)';
          var fx = nota > 0 && a.finalizada ? FX[x.faixa(a)] : '';
          return h('div', { key: a.id, className: 'avc-l', 'data-avc-av': a.id, onClick: function () { x.abrir(a); } },
            h('strong', { style: { color: cor } }, nota > 0 ? Math.round(x.pct(a)) + '%' : '—', h('small', { className: 'fx' }, a.finalizada ? fx : 'Rascunho')),
            h('div', null, h('b', null, a.colaborador || 'Sem nome'), h('small', null, a.cargo || 'sem cargo')),
            h('div', null, h('span', null, x.dataTxt(a.data)), h('small', null, a.avaliador || '')),
            h('div', { className: 'st' }, h('span', null, a.finalizada ? fx || 'Fechada' : 'Rascunho'), d ? h('small', { style: { color: d > 0 ? 'var(--ok)' : 'var(--erro)' } }, (d > 0 ? 'subiu ' : 'caiu ') + Math.abs(d)) : null),
            h('div', { className: 'acoes' },
              h('button', { className: 'avc-pq', onClick: function (e) { e.stopPropagation(); x.editar(a); } }, a.finalizada ? 'Corrigir' : 'Continuar'),
              h('button', { className: 'avc-pq x', 'aria-label': 'Excluir a avaliação de ' + (a.colaborador || 'sem nome'), title: 'Excluir', onClick: function (e) { e.stopPropagation(); x.excluir(a.id); } }, '✕')));
        }) : h('div', { className: 'avc-vazio' }, x.avs.length ? 'Ninguém com esse nome ou nessa faixa.' : 'Nenhuma avaliação ainda. Comece por quem está à direita.')));
  }
  function relatorio(x) {
    var h = x.h, tipos = [['individual', '👤 Individual'], ['loja', '🏠 Por loja'], ['historico', '📈 Evolução']];
    return h('div', { className: 'avc', id: 'avc-relatorio' }, cabeca(h, 'Relatórios', x.loja),
      h('div', { className: 'avc-rel' },
        h('div', { className: 'avc-cx' },
          h('div', { className: 'avc-tipos' }, tipos.map(function (t) { return chip(h, x.tipo === t[0], t[1], function () { x.setTipo(t[0]); x.setColab(''); }, t[0]); })),
          x.tipo === 'loja' ? null : h('label', null, 'Pessoa'),
          x.tipo === 'loja' ? null : h('select', { id: 'avc-rel-quem', value: x.colab, 'aria-label': 'Pessoa', onChange: function (e) { x.setColab(e.target.value); } },
            h('option', { value: '' }, 'Selecionar…'), x.colabs.map(function (c) { return h('option', { key: c, value: c }, c); })),
          x.colab && x.historico.length ? h('div', { className: 'avc-sub', style: { marginTop: '8px' } }, n(x.historico.length, 'avaliação fechada', 'avaliações fechadas') + ', a última em ' + x.dataTxt(x.ultima.data)) : null,
          x.tipo === 'historico' && x.historico.length >= 2 ? h('div', { className: 'avc-evo' }, x.historico.slice(-6).map(function (a) { var v = Math.round(x.pct(a));
            return h('div', { key: a.id }, v + '%', h('u', { style: { height: Math.max(4, v) + 'px', background: x.resultado(a).cor } }), h('small', null, dm(a.data))); })) : null),
        h('div', { className: 'avc-cx' },
          x.pode ? [h('textarea', { key: 't', readonly: true, id: 'avc-texto', value: x.texto, 'aria-label': 'Texto do relatório', onClick: function (e) { e.target.select(); } }),
            h('button', { key: 'b', className: 'avc-bt larga' + (x.copiado ? ' vd' : ''), id: 'avc-copiar', onClick: function () { x.copiar(x.texto); } }, x.copiado ? '✓ Copiado! Cole no WhatsApp' : 'Copiar para o WhatsApp'),
            x.falhou ? h('div', { key: 'f', className: 'avc-sub', style: { marginTop: '10px' } }, 'Não consegui copiar sozinho. Clique no texto acima, selecione tudo e copie.') : null]
            : h('div', { className: 'avc-vazio' }, x.vazio))));
  }
  function ranking(x) {
    var h = x.h;
    function nota(m, r) { return h('div', { style: { color: r ? r.cor : 'var(--mut)' } }, h('strong', null, m === null ? '—' : m + '%'), r ? FX[r.k] || '' : 'sem nota'); }
    if (D) D.ranking = x.lojas;
    return h('div', { className: 'avc', id: 'avc-ranking' },
      cabeca(h, x.aba === 'cargo' ? 'Ranking por cargo' : 'Ranking das lojas', 'Regra atual da nota, desde 10/10. Vale a última avaliação de cada pessoa.',
        [chip(h, x.aba !== 'cargo', '🏪 Lojas', function () { x.setAba('lojas'); }, 'lojas'), chip(h, x.aba === 'cargo', '👤 Por cargo', function () { x.setAba('cargo'); }, 'cargo')]),
      x.aba === 'cargo'
        ? x.cargos.length ? h('div', { className: 'avc-rank' }, x.cargos.map(function (d) { return h('div', { key: d.cargo, className: 'avc-r' }, nota(d.media, x.res(d.media)), h('div', null, h('b', null, d.cargo), h('small', null, n(d.count, 'avaliação', 'avaliações')))); }))
          : h('div', { className: 'avc-vazio' }, 'Nenhuma avaliação fechada.')
        : h('div', { className: 'avc-rank' }, x.lojas.map(function (d) {
          return h('button', { key: d.loja, className: 'avc-r', 'data-av-loja': d.loja, onClick: function () { x.abrirLoja(d.loja); } }, nota(d.media, d.media === null ? null : x.res(d.media)),
            h('div', null, h('b', null, d.loja), h('small', null, n(d.novas, 'pessoa na regra atual', 'pessoas na regra atual') + (d.antigas ? ', ' + d.antigas + ' só na antiga' : '')), d.ultimaData ? h('small', null, 'Última em ' + x.dataTxt(d.ultimaData)) : null));
        })));
  }
  // Erro no desenho: marca, volta às telas de sempre e registra.
  function falhou(e) { quebrou = true; window.gnLogError && window.gnLogError('avaliacoes:central', e); classe('avc-on', false); tema(false); mudou(); }
  function com(f) { return function (x) { try { return f(x); } catch (e) { falhou(e); return null; } }; }

  // ── Coluna ──────────────────────────────────────────────────────────────────────────────
  function coluna() {
    var c = id('avc-col');
    if (!c) {
      c = document.createElement('nav'); c.id = 'avc-col'; c.setAttribute('aria-label', 'Partes do app Avaliações'); document.body.appendChild(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || !D) return;
        var o = b.getAttribute('data-avc-ir');
        if (o === 'home') window.location.href = '/gn-home.html';
        else if (o === 'buscar') abrirBusca();
        else if (o === 'antigo') { gravar(CHAVE, 'antigo'); mudou(); }
        else if (o === 'sair') D.sair();
        else if (o === 'tema') window.gnTrocarTema && window.gnTrocarTema();   // com o gn-metal.js, o clique abre a escolha de cor antes de chegar aqui
        else ir(o);
      });
    }
    var vez = D.tela === 'form' || D.tela === 'detalhe' ? 'lista' : D.tela, falta = D.montada ? D.montada.r.vencidos.length : 0;
    function bt(o, ic, nome, cls, extra, num) { return '<button type="button" data-avc-ir="' + o + '" class="' + (cls || '') + (vez === o ? ' on' : '') + '"' + (vez === o ? ' aria-current="page"' : '') + (extra || '') + '>' + (ic ? '<b>' + ic + '</b>' : '') + nome + (num ? '<i>' + num + '</i>' : '') + '</button>'; }
    var h = bt('home', '🏠', 'Home') + '<hr>' + D.partes.map(function (p) { return bt(p, PARTES[p][0], PARTES[p][1], '', '', p === 'lista' ? falta : 0); }).join('') +
      bt('buscar', '🔍', 'Buscar', 'pe', ' title="Buscar pessoa ou tela (tecla /)"') + bt('tema', '', '', 'mini', ' data-botao-tema aria-label="Escolher a cor do app" title="Escolher a cor do app"') +
      bt('antigo', '', 'Antigo', 'mini', ' title="Voltar ao layout antigo neste computador" aria-label="Voltar ao layout antigo"') + bt('sair', '', 'Sair', 'mini');
    if (c.__h !== h) { por(c, h); c.querySelector('[data-botao-tema]').textContent = window.gnTema && window.gnTema.atual() === 'escuro' ? '☀️' : '🌙'; }
  }
  function ir(tela) { if (!D) return; D.T.parar(); D.irPara(tela); window.scrollTo(0, 0); }

  // ── Direita ─────────────────────────────────────────────────────────────────────────────
  function pessoa(p, i, grupo, sub, botao, cz) { return '<div class="avc-p" data-avc-pessoa="' + escp(p.nome) + '"><div><b>' + escp(p.nome) + '</b><small>' + escp(sub) + '</small></div><button type="button" data-avc-' + grupo + '="' + i + '"' + (cz ? ' class="cz"' : '') + ' aria-label="' + botao + ' ' + escp(p.nome) + '">' + botao + '</button></div>'; }
  function ordena(m) {
    var falta = m.pessoas.filter(function (p) { return p.situacao === 'vencido'; }).sort(function (a, b) { return (a.ultima ? 1 : 0) - (b.ultima ? 1 : 0) || String(a.ultima ? a.ultima.data : '').localeCompare(String(b.ultima ? b.ultima.data : '')) || a.nome.localeCompare(b.nome); });
    var ate = mais(D.hoje, PERTO), perto = m.pessoas.filter(function (p) { return p.situacao === 'em_dia' && p.vence && p.vence <= ate; }).sort(function (a, b) { return String(a.vence).localeCompare(String(b.vence)) || a.nome.localeCompare(b.nome); });
    return { falta: falta, perto: perto, novatos: m.pessoas.filter(function (p) { return p.situacao === 'novato'; }) };
  }
  function ladoEquipe() {
    var m = D.montada;
    if (!m) {
      if (D.eqFuncs === null) return '<h2>Precisa de você</h2><p>Carregando a equipe…</p>';
      var at = D.atrasados || [];
      return '<h2>Precisa de você</h2>' + (at.length ? '<p class="al r">' + n(at.length, 'pessoa avaliada', 'pessoas avaliadas') + ' há mais de 90 dias: ' + escp(at.map(function (a) { return a[0]; }).join(', ')) + '.</p>' : '') +
        '<p>Sem a equipe da Escala não dá para listar quem falta. Use “Nova avaliação”.</p>';
    }
    var r = m.r, g = ordena(m);
    D.grupos = g;
    return '<h2>Precisa de você</h2><p class="al ' + (r.trava ? 'r' : r.vencidos.length ? '' : 'v') + '" id="avc-prazo">' + escp(prazo(r)) + '.</p>' +
      (g.falta.length ? '<h3>Falta avaliar (' + g.falta.length + ')</h3>' + g.falta.map(function (p, i) {
        var a = p.ultima; return pessoa(p, i, 'falta', p.rascunho ? 'já começada' : a ? 'última em ' + dm(a.data) : 'nunca avaliado', p.rascunho ? 'Continuar' : 'Avaliar'); }).join('') : '') +
      (g.perto.length ? '<h3>Vence em até ' + PERTO + ' dias (' + g.perto.length + ')</h3>' + g.perto.map(function (p, i) { return pessoa(p, i, 'perto', 'em dia até ' + dm(p.vence), 'Ver', true); }).join('') : '') +
      (g.novatos.length ? '<p>' + n(g.novatos.length, 'novato', 'novatos') + ' com menos de 90 dias de casa, fora da conta: ' + escp(g.novatos.map(function (p) { return p.nome; }).join(', ')) + '.</p>' : '');
  }
  function ladoPerguntas() {
    var f = D.form, T = D.T, vez = T.qDe(f.secao, f.sub), av = f.av, livre = !!av.finalizada || T.dadosOk(av, D.hoje), feitas = 0, l = '';
    function q(i, nome, val, sim) { return '<button type="button" class="avc-q' + (vez === i ? ' on' : '') + (sim ? ' sim' : '') + '" data-avc-q="' + i + '"' + (vez === i ? ' aria-current="step"' : '') + (livre || i === 0 ? '' : ' disabled') + '><i>' + (sim ? '✓' : i === 0 || i > 12 ? '•' : i) + '</i><span>' + escp(nome) + '</span><strong>' + escp(val || '') + '</strong></button>'; }
    for (var i = 1; i <= 12; i++) { var v = T.resposta(av, i); if (v) feitas++; l += q(i, i <= 2 ? T.P1[i - 1] : (f.crits[i - 3] || {}).t || 'Pergunta ' + (i - 2) + ' do cargo', v, !!v); }
    return '<h2>' + feitas + ' de 12 respondidas</h2>' + q(0, 'Nome, cargo e data', '', livre) + l + q(13, 'Autoavaliação', av.autoavaliacao, !!av.autoavaliacao) + q(14, 'Resumo e combinado', '', false) +
      '<p>O que for respondido fica guardado, mesmo se sair no meio.</p>';
  }
  function ladoRanking() {
    var l = D.ranking || [], lim = mais(D.hoje, -90), out = [];
    function b(d, t) { out.push('<div class="avc-p"><div><b>' + escp(d.loja) + '</b><small>' + escp(t) + '</small></div><button type="button" class="cz" data-avc-loja="' + escp(d.loja) + '" aria-label="Abrir ' + escp(d.loja) + '">Abrir</button></div>'); }
    l.filter(function (d) { return !d.ultimaData; }).forEach(function (d) { b(d, 'nenhuma avaliação fechada'); });
    l.filter(function (d) { return d.ultimaData && d.ultimaData < lim; }).forEach(function (d) { b(d, 'última em ' + D.dataTxt(d.ultimaData)); });
    if (D.lendoLojas) return '<h2>Precisa de você</h2><p>As lojas aparecem aqui quando a leitura terminar.</p>';
    return '<h2>Precisa de você</h2>' + (out.length ? '<h3>Lojas sem avaliar há mais de 90 dias (' + out.length + ')</h3>' + out.join('') : '<p>Todas as lojas avaliaram alguém nos últimos 90 dias.</p>');
  }
  function lado() {
    var el = id('avc-lado');
    if (!el) {
      el = document.createElement('aside'); el.id = 'avc-lado'; el.setAttribute('aria-label', 'Precisa de você'); document.body.appendChild(el);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || b.disabled || !D) return;
        var k = function (a) { var v = b.getAttribute('data-avc-' + a); return v === null ? -1 : +v; }, g = D.grupos || {};
        if (k('q') >= 0) { D.T.parar(); D.form.ir(k('q')); window.scrollTo(0, 0); return; }
        if (b.hasAttribute('data-avc-loja')) { D.abrirLoja(b.getAttribute('data-avc-loja')); window.scrollTo(0, 0); return; }
        var p = (g.falta || [])[k('falta')]; if (p) { if (p.rascunho) D.editar(p.rascunho); else D.nova(p.nome, p.ultima && p.ultima.cargo); return; }
        p = (g.perto || [])[k('perto')]; if (p && p.ultima) D.abrir(p.ultima);
      });
    }
    var modo = D.form ? 'form' : D.tela === 'mestre' ? 'mestre' : 'equipe';
    if (el.getAttribute('data-modo') !== modo) { el.setAttribute('data-modo', modo); el.scrollTop = 0; }
    por(el, modo === 'form' ? ladoPerguntas() : modo === 'mestre' ? ladoRanking() : ladoEquipe());
  }

  // ── Busca ───────────────────────────────────────────────────────────────────────────────
  function achados() {
    var q = limpa((id('avc-q') || {}).value || '').trim(), out = [];
    D.partes.forEach(function (p) { out.push({ e: PARTES[p][0], n: PARTES[p][1], t: 'tela', f: function () { ir(p); } }); });
    if (D.partes.indexOf('lista') >= 0) {
      if (D.montada) D.montada.pessoas.forEach(function (p) { out.push({ e: '👤', n: p.nome, t: p.rascunho ? 'continuar' : p.situacao === 'em_dia' ? 'em dia até ' + dm(p.vence) : p.ultima ? 'avaliar de novo' : 'avaliar',
        f: function () { if (p.rascunho) D.editar(p.rascunho); else if (p.situacao === 'em_dia' && p.ultima) D.abrir(p.ultima); else D.nova(p.nome, p.ultima && p.ultima.cargo); } }); });
      out.push({ e: '➕', n: 'Nova avaliação', t: '', f: function () { D.nova('', ''); } });
    }
    out.push({ e: '🏠', n: 'Home da loja', t: 'todos os apps', f: function () { window.location.href = '/gn-home.html'; } });
    return out.filter(function (x) { return !q || limpa(x.n).indexOf(q) >= 0; });
  }
  function listar() {
    var a = achados(), r = id('avc-res'); sel = Math.max(0, Math.min(a.length - 1, sel));
    r.innerHTML = a.map(function (x, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + x.e + ' <span>' + escp(x.n) + '</span><small>' + escp(x.t) + '</small></button>'; }).join('') || '<p>Nada com esse nome.</p>';
    var on = r.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function abrirBusca() {
    var ov = id('avc-busca'); if (!D) return;
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'avc-busca'; ov.className = 'avc-busca'; document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov) return fecharBusca(); var b = e.target.closest('[data-i]'); if (b) usar(+b.getAttribute('data-i')); });
      ov.addEventListener('input', function () { sel = 0; listar(); });
    }
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Buscar"><input id="avc-q" type="text" autocomplete="off" placeholder="Nome da pessoa ou da tela" aria-label="Buscar pessoa ou tela"><div id="avc-res"></div></div>';
    ov.classList.add('open'); sel = 0; listar(); id('avc-q').focus();
  }
  function buscaAberta() { var ov = id('avc-busca'); return !!(ov && ov.classList.contains('open')); }
  function fecharBusca() { var ov = id('avc-busca'); if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; } }
  function usar(i) { var x = achados()[i]; fecharBusca(); if (x) { D.T.parar(); x.f(); } }
  // Trava, senha ou login por cima: o teclado não passa por baixo deles.
  function livre() {
    return [[.5, .5], [.3, .4], [.6, .8]].every(function (p) { var e = document.elementFromPoint(innerWidth * p[0], innerHeight * p[1]); return !e || e === document.body || e === document.documentElement || !!e.closest('#root,#avc-col,#avc-lado'); });
  }
  function tecla(e) {
    if (buscaAberta()) {
      if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; listar(); }
      else if (e.key === 'Enter' && e.target.id === 'avc-q') { e.preventDefault(); usar(sel); }
      return;
    }
    if (!document.body.classList.contains('avc-on')) return;
    var t = e.target, digitando = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k')) { if (livre()) { e.preventDefault(); abrirBusca(); } }
  }

  // ── A cada desenho do app ───────────────────────────────────────────────────────────────
  // O app chama moldura(x) em todo desenho: x = dados da tela, ou null no login e no layout antigo.
  function moldura(x) {
    D = x;
    if (fila) return; fila = true;
    Promise.resolve().then(function () { fila = false; try { aplicar(); } catch (e) { falhou(e); } });
  }
  function voltar(mostrar) {
    var nav = id('sidebar-nav'), b = nav && nav.querySelector('.avc-voltar'); if (!nav) return;
    if (!mostrar) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'avc-voltar'; b.textContent = '✨ Layout 2027';
    b.addEventListener('click', function () { gravar(CHAVE, null); mudou(); });
    nav.appendChild(b);
  }
  function aplicar() {
    if (!document.body || imprimindo) return;
    var on = !!D && ligado();
    tema(ligado());
    classe('avc-on', on);
    voltar(!quebrou && larga() && ler(CHAVE) === 'antigo');
    if (!on) { fecharBusca(); return; }
    coluna(); lado();
    if (buscaAberta()) listar();
  }
  function mudou() { fecharBusca(); tema(ligado()); if (avisar) avisar(ligado()); aplicar(); }

  window.gnAvalCentral = { ligado: ligado, moldura: moldura, lista: com(lista), relatorio: com(relatorio), ranking: com(ranking), aoMudar: function (f) { avisar = f; } };
  tema(ligado());
  document.addEventListener('keydown', tecla);
  try { window.matchMedia(MEDIA).addEventListener('change', mudou); } catch (e) {}
  // Imprimir sai no claro, sem a coluna e a direita (o CSS só vale na tela).
  window.addEventListener('beforeprint', function () { if (!document.body.classList.contains('avc-on')) return; imprimindo = true; tema(false); });
  window.addEventListener('afterprint', function () { if (!imprimindo) return; imprimindo = false; aplicar(); });
})();
