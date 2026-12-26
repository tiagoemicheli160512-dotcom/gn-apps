/* ── Check-list › Utensílios: TRÊS PARTES (layout 2027) ──────────────────────────────────
   Pedido do Tiago (20/12/2026): entre 3 prévias da tela de Utensílios (três partes no
   topo, painel de números, lista por peça), escolheu a "Três partes no topo". Prévia:
   https://claude.ai/artifact/VUJdSz8sgkhfdjiRcr7qW6

   O que muda, só no celular (< 768 px), dentro da aba Utensílios do Check-list:
   • os três botões de hoje (💥 Quebrou ou sumiu / 📦 Chegou peça / 📋 Contar) viram três
     círculos; o tocado fica marcado enquanto o formulário dele está aberto;
   • o parágrafo de explicação sai;
   • uma chave separa três partes: Esperando (as quebras que esperam reposição), Saldo (as
     peças do controle, com busca) e Quebras (as quebradas nos últimos 30 dias, por peça);
   • cada quebra vira uma linha curta ("3 × Copo · Caiu no salão · Salão · 12/12 17:31");
     tocar abre, logo abaixo, o MESMO cartão de hoje (foto, descontar, resolver, confirmar).
     Lançamento antigo incompleto (sem peça ou quantidade) já vem aberto;
   • um só aviso: quando há peça lançada que ainda não foi descontada do saldo.

   O que NÃO muda: os três formulários (quebra, entrada com assinatura, contagem), quem grava
   e como grava, a correção de saldo só pra supervisão, a Maglia sem "Chegou peça", a trava
   do mínimo de utensílios, o badge da aba, o app de Manutenção e o Painel. O módulo só
   redesenha por cima, depois do renderUtensilios() de sempre (que ele embrulha), e todos os
   botões chamam as funções de sempre: addUtensilio, abrirEntradaUtensilio,
   abrirContagemUtensilio, corrigirSaldoUtensilio e os botões do próprio cartão.

   Onde NÃO vale: computador (≥ 768 px) e quando o aparelho tem gn_ut_partes = 'antigo' — é
   o padrão das suítes (tests/_env.js), que foram escritas com a tela de antes. Teste:
   tests/e2e/e2e_utens_partes.js. */
(function () {
  'use strict';
  if (window.__gnUtensPartes) return;
  window.__gnUtensPartes = true;

  var CHAVE = 'gn_ut_partes';     // 'antigo' desliga
  var parte = 'esp';              // 'esp' | 'sal' | 'qb'
  var abertos = {};               // id da quebra → linha aberta
  var busca = '';

  var css = `
  #utp-portas,#utp-seg,#utp-corpo{display:none}
  @media (max-width:767px){
    #tab-utensilios.utp-on #utens-portas,#tab-utensilios.utp-on #utens-portas + div,
    #tab-utensilios.utp-on #utens-lista,#tab-utensilios.utp-on #utens-empty,#tab-utensilios.utp-on #utens-saldos{display:none!important}
    #tab-utensilios.utp-on #utp-portas{display:grid;grid-template-columns:repeat(var(--utp-n,3),minmax(0,1fr));gap:8px;margin:6px 0 14px}
    #tab-utensilios.utp-on #utp-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:var(--s2);border-radius:999px;
      padding:4px;margin:4px 0 12px;box-shadow:inset 0 0 0 1px var(--b2,rgba(0,0,0,.12))}
    #tab-utensilios.utp-on #utp-corpo{display:block}
    .utp-porta{border:none;background:none;display:flex;flex-direction:column;align-items:center;gap:6px;font-family:inherit;font-size:13px;font-weight:800;
      color:var(--t1);padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .utp-porta b{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;font-size:27px;line-height:1;
      background:var(--s2);box-shadow:0 4px 0 rgba(0,0,0,.14),inset 0 0 0 1px var(--b2,rgba(0,0,0,.12));transition:transform .08s}
    .utp-porta small{display:block;font-size:11px;font-weight:600;color:var(--t3);margin-top:-4px}
    .utp-porta.q b{background:#DC2626;color:#fff;box-shadow:0 4px 0 #991B1B}
    .utp-porta.e b{background:rgba(29,78,216,.12)}
    .utp-porta.c b{background:rgba(5,150,105,.13)}
    .utp-porta.ativa{color:var(--gn,#E8580A)}
    .utp-porta.ativa b{outline:3px solid var(--gn,#E8580A);outline-offset:3px}
    .utp-porta:active b{transform:translateY(3px);box-shadow:none}
    #utp-seg button{border:none;background:none;border-radius:999px;min-height:46px;font-family:inherit;font-weight:800;font-size:12.5px;color:var(--t3);
      line-height:1.1;cursor:pointer;padding:3px 2px}
    #utp-seg button i{display:block;font-style:normal;font-size:17px;font-weight:900;color:inherit}
    #utp-seg button.on{background:var(--s1,#fff);color:var(--t1);box-shadow:0 2px 0 rgba(0,0,0,.08),inset 0 0 0 1.5px var(--gn,#E8580A)}
    .utp-card{background:var(--s1,#fff);border:1px solid var(--b2,rgba(0,0,0,.12));border-radius:18px;overflow:hidden;margin-bottom:10px}
    .utp-hero{text-align:center;padding:16px 12px 10px}
    .utp-hero .n{font-size:44px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums;color:var(--t1)}
    .utp-hero .n.vm{color:var(--txt-red,#B91C1C)}
    .utp-hero .l{font-size:15px;font-weight:800;margin-top:6px;color:var(--t1)}
    .utp-hero .s{font-size:12.5px;color:var(--t3);margin-top:3px}
    .utp-lin{display:flex;align-items:center;gap:10px;padding:11px 13px;border:none;border-top:1px solid var(--b2,rgba(0,0,0,.1));width:100%;
      text-align:left;background:none;font-family:inherit;color:var(--t1);cursor:pointer}
    .utp-lin.primeira{border-top:none}
    .utp-lin[hidden]{display:none!important}
    .utp-lin .tx{flex:1;min-width:0;font-size:14px}
    .utp-lin .tx b{font-weight:800;display:block;overflow:hidden;text-overflow:ellipsis}
    .utp-lin .tx small{display:block;font-size:12px;color:var(--t3);line-height:1.35}
    .utp-lin .v{font-weight:900;font-size:18px;font-variant-numeric:tabular-nums;white-space:nowrap}
    .utp-lin .seta{color:var(--t3);font-size:13px}
    .utp-pill{display:inline-block;font-size:11px;font-weight:800;border-radius:999px;padding:3px 9px;white-space:nowrap}
    .utp-pill.am{background:rgba(245,158,11,.16);color:var(--txt-amber,#B45309)}
    .utp-pill.vd{background:rgba(22,163,74,.14);color:var(--txt-green,#15803D)}
    .utp-pill.vm{background:rgba(220,38,38,.12);color:var(--txt-red,#B91C1C)}
    .utp-x{padding:2px 10px 10px}
    .utp-x > .card{margin:0!important}
    .utp-aviso{display:flex;align-items:center;gap:9px;padding:11px 13px;border-radius:16px;margin-bottom:10px;
      background:rgba(245,158,11,.14);color:var(--txt-amber,#B45309);font-size:13px;font-weight:700;line-height:1.35}
    .utp-nota{font-size:12px;color:var(--t3);line-height:1.45;margin:2px 4px 12px}
    .utp-bar{height:8px;border-radius:99px;background:var(--s2);overflow:hidden;margin-top:5px}
    .utp-bar i{display:block;height:100%;background:#DC2626;border-radius:99px}
    #utp-busca{width:100%;font-size:16px;border-radius:14px;margin-bottom:10px}
    .utp-vd{color:var(--txt-green,#15803D)}.utp-am{color:var(--txt-amber,#B45309)}.utp-vm{color:var(--txt-red,#B91C1C)}
  }
  @media (prefers-reduced-motion:reduce){ .utp-porta b{transition:none} }
  `;
  (function () {
    if (document.getElementById('gn-utens-partes-css')) return;
    var st = document.createElement('style'); st.id = 'gn-utens-partes-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && celular(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; }
  function chave(nome) {
    return String(nome == null ? '' : nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function classe(e, nome, sim) { if (e && e.classList.contains(nome) !== !!sim) e.classList.toggle(nome, !!sim); }

  // As variáveis do Check-list são `let` de topo: dá pra ler pelo nome, não por window.
  function formAberto() {
    try { if (_utensNovo) return 'q'; } catch (e) {}
    try { if (_utensEntrada) return 'e'; } catch (e) {}
    try { if (_utensContar) return 'c'; } catch (e) {}
    return '';
  }
  function itens() { try { return _manutItensUtensilio(); } catch (e) { return []; } }
  function saldos() { try { return _utensiliosSaldo() || {}; } catch (e) { return {}; } }
  function quebras() { try { return _utensQuebrasResumo(); } catch (e) { return null; } }
  function entradaLiberada() { try { return _utensEntradaLiberada(); } catch (e) { return true; } }
  function podeCorrigir() { try { return _utensilioPodeCorrigir(); } catch (e) { return false; } }
  function incompleto(m) { try { return !!_utensFalta(m.descricao, m.qtd); } catch (e) { return false; } }
  function quando(m) { try { return _utensQuando(m); } catch (e) { return ''; } }
  function cartao(m) { try { return _utensItemHtml(m); } catch (e) { return ''; } }
  function motivo(m) {
    if (m.situacao === 'Faltando') return 'Faltando';
    try { return (window.gnUtensTela && window.gnUtensTela.motivoTexto(m)) || 'Quebrou'; } catch (e) { return 'Quebrou'; }
  }
  function naoDescontada(m) { return m.situacao !== 'Faltando' && !m.saldo_aplicado && !incompleto(m); }
  function emAberto(m) { return !(m.status === 'Resolvido' && m.confirmado_loja); }

  function el(id, pai, antes) {
    var e = document.getElementById(id);
    if (!e && pai) { e = document.createElement('div'); e.id = id; pai.insertBefore(e, antes || null); }
    return e;
  }

  // ── Os três círculos ───────────────────────────────────────────────────────────────────
  function portasHtml() {
    var at = formAberto(), ent = entradaLiberada();
    var p = function (k, ic, nm, sub, id) {
      return '<button type="button" id="' + id + '" data-utp-porta="' + k + '" class="utp-porta ' + k + (at === k ? ' ativa' : '') + '" aria-pressed="' + (at === k) + '">' +
        '<b>' + ic + '</b>' + nm + '<small>' + sub + '</small></button>';
    };
    return p('q', '💥', 'Quebrou', 'ou sumiu', 'utp-q') + (ent ? p('e', '📦', 'Chegou', 'peça', 'utp-e') : '') + p('c', '📋', 'Contar', 'uma peça', 'utp-c');
  }

  // ── Esperando ──────────────────────────────────────────────────────────────────────────
  function linhaItem(m, primeira) {
    var inc = incompleto(m);
    var ab = inc || !!abertos[m.id];
    var q = num(m.qtd);
    var pills = '';
    if (inc) pills = '<span class="utp-pill am">completar</span>';
    else if (m.status === 'Resolvido') pills = '<span class="utp-pill vd">confirmar</span>';
    else if (naoDescontada(m)) pills = '<span class="utp-pill am">não descontada</span>';
    var sub = [motivo(m), m.setor || '', quando(m)].filter(Boolean).join(' · ');
    // Incompleto é de preencher: fica aberto na lista. Os outros abrem por cima (gn-checklist-folha.js).
    return (inc && !abertos[m.id] ? '<div>' : '<div data-rf="ut" data-k="' + esc(m.id) + '">') + '<button type="button" class="rf-cab utp-lin' + (primeira ? ' primeira' : '') + '" data-utp-item="' + esc(m.id) + '" aria-expanded="' + ab + '">' +
      '<span class="tx"><b>' + (q ? q + ' × ' : '') + esc(m.descricao || 'Peça sem nome') + '</b><small>' + esc(sub) + '</small></span>' + pills +
      '<span class="seta">' + (ab ? '▴' : '▾') + '</span></button>' +
      (ab ? '<div class="utp-x rf-det">' + cartao(m) + '</div>' : '') + '</div>';
  }
  function esperaHtml(lista) {
    var abertas = lista.filter(emAberto);
    // O que pede um toque da loja primeiro: confirmar o que a manutenção resolveu e
    // completar o lançamento antigo; depois, do mais novo pro mais antigo (ordem de hoje).
    var ordem = function (m) { return incompleto(m) ? 0 : m.status === 'Resolvido' ? 1 : 2; };
    abertas = abertas.map(function (m, i) { return { m: m, i: i }; })
      .sort(function (a, b) { return ordem(a.m) - ordem(b.m) || a.i - b.i; }).map(function (x) { return x.m; });
    var esperando = abertas.filter(function (m) { return m.status !== 'Resolvido'; });
    var pecas = esperando.reduce(function (t, m) { return t + num(m.qtd); }, 0);
    var nd = abertas.filter(naoDescontada).reduce(function (t, m) { return t + num(m.qtd); }, 0);
    var conf = abertas.length - esperando.length;
    var html = '';
    if (nd > 0) html += '<div class="utp-aviso" id="utp-aviso"><span>⚠️</span><span>' + nd + (nd === 1 ? ' peça ainda não descontada' : ' peças ainda não descontadas') + ' do saldo</span></div>';
    if (!abertas.length) {
      return html + '<div class="utp-card"><div class="utp-hero"><div class="n">0</div><div class="l">nada esperando reposição</div>' +
        '<div class="s">Quebrou ou sumiu alguma peça? Toque em 💥 Quebrou.</div></div></div>';
    }
    html += '<div class="utp-card"><div class="utp-hero" id="utp-hero-esp"><div class="n">' + pecas + '</div><div class="l">' + (pecas === 1 ? 'peça esperando' : 'peças esperando') + ' reposição</div>' +
      '<div class="s">' + esperando.length + (esperando.length === 1 ? ' lançamento' : ' lançamentos') +
      (conf ? ' · ' + conf + ' resolvida' + (conf > 1 ? 's' : '') + ' pra confirmar' : '') + '</div></div>' +
      abertas.map(function (m) { return linhaItem(m, false); }).join('') + '</div>' +
      '<div class="utp-nota">Toque numa linha para pôr foto, descontar do saldo ou resolver.</div>';
    return html;
  }

  // ── Saldo ──────────────────────────────────────────────────────────────────────────────
  function saldoHtml(qb) {
    var s = saldos();
    var lista = Object.keys(s).filter(function (k) { return s[k] && s[k].nome; })
      .map(function (k) { return { k: k, v: s[k] }; })
      .sort(function (a, b) { return num(a.v.qtd) - num(b.v.qtd) || (parseFloat(a.v.qtd) || 0) - (parseFloat(b.v.qtd) || 0); });
    if (!lista.length) {
      return '<div class="utp-card"><div class="utp-hero"><div class="n">0</div><div class="l">peças no controle</div>' +
        '<div class="s">Toque em 📋 Contar para dizer quantas a loja tem de cada peça. É isso que começa o controle.</div></div></div>';
    }
    var corr = podeCorrigir();
    var pq = (qb && qb.porPeca) || {};
    var dd = function (iso) { return iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) : ''; };
    var linhas = lista.map(function (x, i) {
      var v = x.v, q = parseFloat(v.qtd) || 0;
      var cor = q <= 0 ? 'utp-vm' : q <= 2 ? 'utp-am' : 'utp-vd';
      var sub = [];
      if (v.atualizado_em) sub.push('contada em ' + dd(v.atualizado_em) + (v.atualizado_por ? ' por ' + esc(v.atualizado_por) : '') + (v.corrigido ? ' · corrigido' : ''));
      var ue = Array.isArray(v.entradas) && v.entradas.length ? v.entradas[v.entradas.length - 1] : null;
      if (ue) sub.push('<span class="utp-vd">📥 +' + esc(ue.qtd) + ' em ' + dd(ue.em) + '</span>');
      var p = pq[x.k];
      if (p) sub.push('<span class="utp-vm">quebrou ' + p.qtd + ' no mês' + (p.naoDesc ? ' · ' + p.naoDesc + ' não descontada' + (p.naoDesc > 1 ? 's' : '') : '') + '</span>');
      return '<div class="utp-lin' + (i === 0 ? ' primeira' : '') + '" data-utp-peca="' + esc(x.k) + '" data-utp-nome="' + esc(chave(v.nome)) + '"' + (busca && chave(v.nome).indexOf(chave(busca)) < 0 ? ' hidden' : '') + '>' +
        '<span class="tx"><b>' + esc(v.nome) + '</b><small>' + sub.join(' · ') + '</small></span>' +
        '<span class="v ' + cor + '">' + q + '</span>' +
        (corr ? '<button type="button" class="btn-secondary" data-utp-corrigir="' + esc(x.k) + '" style="font-size:11px;padding:6px 10px;flex-shrink:0">corrigir</button>' : '') + '</div>';
    }).join('');
    var fora = Object.keys(pq).filter(function (k) { return !s[k]; }).map(function (k) { return pq[k]; });
    return '<input type="search" id="utp-busca" placeholder="Procurar peça" autocomplete="off" value="' + esc(busca) + '">' +
      '<div class="utp-card" id="utp-saldo-lista">' + linhas + '</div>' +
      (fora.length ? '<div class="utp-nota"><b>Quebraram e não estão no controle:</b> ' + fora.map(function (p) { return esc(p.nome) + ' (' + p.qtd + ')'; }).join(', ') + '.</div>' : '') +
      '<div class="utp-nota">' + (corr ? 'Corrigir abre a mesma correção de saldo de sempre.' : 'Quem corrige o saldo é a supervisão.') + ' Com 2 ou menos fica em laranja.</div>';
  }

  // ── Quebras do mês ─────────────────────────────────────────────────────────────────────
  function quebrasHtml(qb) {
    var dias = 30; try { dias = UTENS_QUEBRAS_DIAS; } catch (e) {}
    if (!qb) return '<div class="utp-card"><div class="utp-hero"><div class="l">Carregando as quebras…</div><div class="s">Se não aparecer, abra a aba de novo.</div></div></div>';
    var top = Object.keys(qb.porPeca).map(function (k) { return qb.porPeca[k]; }).sort(function (a, b) { return b.qtd - a.qtd; });
    var max = top.length ? top[0].qtd : 1;
    return '<div class="utp-card"><div class="utp-hero" id="utp-hero-qb"><div class="n vm">' + qb.total + '</div><div class="l">' + (qb.total === 1 ? 'peça quebrou' : 'peças quebraram') + ' em ' + dias + ' dias</div>' +
      '<div class="s">' + qb.lancs + (qb.lancs === 1 ? ' lançamento' : ' lançamentos') + (qb.naoDesc ? ' · ' + qb.naoDesc + ' ainda não descontada' + (qb.naoDesc > 1 ? 's' : '') : ' · todas descontadas') + '</div></div>' +
      top.map(function (p, i) {
        return '<div class="utp-lin' + (i === 0 ? ' primeira' : '') + '" style="cursor:default"><span class="tx"><b>' + esc(p.nome) + '</b><span class="utp-bar"><i style="width:' + Math.max(4, Math.round(p.qtd / max * 100)) + '%"></i></span></span>' +
          '<span class="v">' + p.qtd + '</span></div>';
      }).join('') + '</div>' +
      (qb.naoDesc ? '<div class="utp-nota">O saldo das peças não descontadas pode estar acima do real; peça uma recontagem à supervisão.</div>' : '') +
      '<div class="utp-nota">Cada quebra conta uma vez, no dia em que foi lançada.</div>';
  }

  // ── Desenho ────────────────────────────────────────────────────────────────────────────
  function depois() {
    var tab = document.getElementById('tab-utensilios');
    if (!tab) return;
    var on = ligado();
    classe(tab, 'utp-on', on);
    if (!on) return;
    var antesForm = document.getElementById('utens-entrada');
    var portas = el('utp-portas', tab, antesForm);
    var lista = document.getElementById('utens-lista');
    var seg = el('utp-seg', tab, lista);
    var corpo = el('utp-corpo', tab, lista);
    if (!portas || !seg || !corpo) return;
    if (!portas.dataset.pronto) {
      portas.dataset.pronto = '1'; portas.setAttribute('role', 'group'); portas.setAttribute('aria-label', 'Lançar utensílio');
      portas.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-utp-porta]'); if (!b) return;
        var k = b.getAttribute('data-utp-porta');
        if (k === 'q' && typeof window.addUtensilio === 'function') window.addUtensilio();
        else if (k === 'e' && typeof window.abrirEntradaUtensilio === 'function') window.abrirEntradaUtensilio();
        else if (k === 'c' && typeof window.abrirContagemUtensilio === 'function') window.abrirContagemUtensilio();
      });
    }
    if (!seg.dataset.pronto) {
      seg.dataset.pronto = '1'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Partes de Utensílios');
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-utp-parte]'); if (!b) return;
        parte = b.getAttribute('data-utp-parte'); desenhar();
      });
    }
    if (!corpo.dataset.pronto) {
      corpo.dataset.pronto = '1';
      corpo.addEventListener('click', function (e) {
        var c = e.target.closest('[data-utp-corrigir]');
        if (c) { if (typeof window.corrigirSaldoUtensilio === 'function') window.corrigirSaldoUtensilio(c.getAttribute('data-utp-corrigir')); return; }
        var b = e.target.closest('button[data-utp-item]');
        if (!b) return;
        var id = b.getAttribute('data-utp-item');
        var F = window.gnChecklistFolha;
        if (F && F.ligado() && b.parentNode.hasAttribute('data-rf') && !abertos[id]) {
          var a = document.activeElement; if (a && corpo.contains(a)) a.blur();   // grava o campo em que se estava
          if (F.abrir('ut', id)) return;
        }
        abertos[id] = !abertos[id];
        desenhar();
      });
      corpo.addEventListener('input', function (e) {
        if (e.target.id !== 'utp-busca') return;
        busca = e.target.value || '';
        var b = chave(busca);
        Array.prototype.forEach.call(corpo.querySelectorAll('[data-utp-nome]'), function (r) { r.hidden = !!b && r.getAttribute('data-utp-nome').indexOf(b) < 0; });
      });
    }
    desenhar();
  }

  function desenhar() {
    var portas = document.getElementById('utp-portas'), seg = document.getElementById('utp-seg'), corpo = document.getElementById('utp-corpo');
    if (!portas || !seg || !corpo) return;
    var ph = portasHtml();
    portas.style.setProperty('--utp-n', String((ph.match(/data-utp-porta=/g) || []).length));
    if (portas.innerHTML !== ph) portas.innerHTML = ph;
    var lista = itens(), qb = quebras(), s = saldos();
    var nAb = lista.filter(emAberto).length;
    var nSal = Object.keys(s).filter(function (k) { return s[k] && s[k].nome; }).length;
    var b = function (k, n, nm) { return '<button type="button" data-utp-parte="' + k + '" class="' + (parte === k ? 'on' : '') + '" aria-pressed="' + (parte === k) + '"><i>' + n + '</i>' + nm + '</button>'; };
    var sh = b('esp', nAb, 'Esperando') + b('sal', nSal, 'Saldo') + b('qb', qb ? qb.total : '…', 'Quebras');
    if (seg.innerHTML !== sh) seg.innerHTML = sh;
    // Alguém digitando num campo daqui (a busca, ou o cartão aberto de um lançamento antigo
    // sendo completado): redesenhar agora apagaria o que está sendo escrito. Mesma guarda da
    // lista de antes (carregarManutOficial → gnAdiarSeDigitando): refaz quando sair do campo.
    if (window.gnAdiarSeDigitando && window.gnAdiarSeDigitando(corpo, desenhar)) return;
    // O cartão pode estar na folha que abre por cima: vale a mesma guarda.
    if (window.gnAdiarSeDigitando && window.gnAdiarSeDigitando(document.querySelector('#ck-folha .gav'), desenhar)) return;
    corpo.innerHTML = parte === 'sal' ? saldoHtml(qb) : parte === 'qb' ? quebrasHtml(qb) : esperaHtml(lista);
    window._utensPartesPronto();
  }

  window._utensPartesPronto = function () {};     // a folha embrulha: pega o cartão a cada desenho
  window._utensPartesDesenhar = desenhar;
  window._utensPartesAbrir = function (id, sim) { if (sim) abertos[id] = true; else delete abertos[id]; };
  window._utensPartesAtualizar = depois;
  window._utensPartesParte = function (p) { if (p) { parte = p; depois(); } return document.querySelector('#tab-utensilios.utp-on') ? parte : 'antigo'; };

  // renderUtensilios redesenha a aba toda; _utensQuebrasCarregar só a parte do saldo quando
  // as quebras chegam do banco. Os dois passam por aqui.
  function embrulhar() {
    var feito = true;
    var r = window.renderUtensilios;
    if (typeof r === 'function' && !r.__utp) {
      var nr = function () { var x = r.apply(this, arguments); try { depois(); } catch (e) { window.gnLogError && window.gnLogError('utensPartes', e); } return x; };
      nr.__utp = true; window.renderUtensilios = nr;
    } else if (typeof r !== 'function') feito = false;
    var q = window._utensQuebrasCarregar;
    if (typeof q === 'function' && !q.__utp) {
      var nq = function () {
        var p = q.apply(this, arguments);
        var fim = function () { try { depois(); } catch (e) {} };
        if (p && typeof p.then === 'function') p.then(fim, fim); else fim();
        return p;
      };
      nq.__utp = true; window._utensQuebrasCarregar = nq;
    }
    return feito;
  }

  function iniciar() {
    embrulhar();
    depois();
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', depois); } catch (e) { window.addEventListener('resize', depois); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.addEventListener('load', function () { embrulhar(); depois(); });
})();
