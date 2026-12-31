/* ── Painel de Gestão: VISÃO GERAL (olhar macro) + ABA A ABA — 12/12/2026 ──────────────
   Pedido do Tiago depois de ver a demonstração painel-rede-demo: "algo assim no painel de
   gestão. Com esse olhar macro rápido e intuitivo, e o detalhado para o uso de quem olha
   aba a aba." Validado por ele na prévia gn-painel-previa em 12/12/2026.

   O Painel (Todas as lojas, mestre/supervisão) ganha uma chave no topo:
     📊 Visão geral | 🗂 Aba a aba
   - Visão geral (desde 17/12/2026, "está com muitas informações" → cada assunto UMA vez):
     "Precisa de você hoje" primeiro (só o que é de hoje, no máximo 3; o resto abre no
     lugar), 4 números grandes (venda, meta, 10% não cobrado com a loja que mais perdeu,
     carnes com quem ficou fora), as lojas contra a meta e a venda dia a dia recolhida.
     SÓ LEITURA. Tudo sai do que o Painel já carregou (_dashFat, metas, _dashChk, pendências,
     alertas, manutenção, _dashSem10Per), menos as carnes: a aba Carnes só carrega quando é
     aberta, então a visão geral busca a semana passada uma vez por dia com a mesma
     _carnesBuscarSemana da aba (só GET) e redesenha quando chega. Cada toque leva pra
     aba/cartão onde o assunto se resolve.
   - Aba a aba: o Painel exatamente como era (o mesmo HTML; a visão geral só esconde ele
     com a classe .vg-geral no .dash-wrap).
   A escolha fica no aparelho (localStorage gn_painel_modo); o padrão é a visão geral.

   Ligação com o gn-home.html: renderDashboard() chama _painelGeralBloco() uma vez e põe
   .chave/.corpo logo depois do título. Se a visão geral estourar, ela vira um aviso e o
   Painel aparece aba a aba, como antes — nunca derruba o Painel.
   Maglia: aparece na lista de lojas (individual, "sem meta" se não tiver), mas NÃO soma
   na venda da rede nem na % da meta (usa _lojasFatConsolidado, mesma regra do consolidado).
   Teste: tests/e2e/e2e_painel_visao_geral.js. */
(function () {
  'use strict';
  var CHAVE_MODO = 'gn_painel_modo';      // 'geral' | 'abas'

  var css = `
  /* chave Visão geral | Aba a aba */
  .vg-chave{display:flex;background:var(--fill-sutil);border:1px solid var(--b1);border-radius:12px;padding:3px;margin:0 0 14px}
  .vg-chave button{flex:1;border:none;background:transparent;border-radius:9px;padding:9px 4px;font:800 12px inherit;font-family:inherit;color:var(--t3);cursor:pointer}
  .vg-chave button.on{background:var(--s2);color:var(--t1);box-shadow:0 1px 4px rgba(0,0,0,.12)}
  .dash-wrap.vg-geral > :not(.dash-titulo):not(.vg-chave):not(.vg){display:none!important}

  .vg-sec{font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--t2);margin:18px 2px 8px}
  .vg > .vg-p:first-child > .vg-sec:first-child{margin-top:0}
  .vg-per{display:flex;gap:6px;align-items:center;justify-content:space-between;margin-bottom:10px}
  .vg-per .vg-per-t{display:flex;background:var(--fill-sutil);border:1px solid var(--b1);border-radius:10px;overflow:hidden}
  .vg-per .vg-per-t button{border:none;background:none;padding:6px 12px;font:700 11px inherit;font-family:inherit;color:var(--t3);cursor:pointer}
  .vg-per .vg-per-t button.on{background:var(--cor);color:#1A1D23}
  .vg-per .vg-per-l{font-size:11px;color:var(--t3);font-weight:700;text-align:right}
  .vg-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .vg-kpi{background:var(--s2);border:1px solid var(--b1);border-radius:16px;padding:12px 13px;box-shadow:0 1px 3px rgba(0,0,0,.06);min-width:0}
  .vg-kpi.toca{cursor:pointer}
  .vg-kpi .l{font-size:11.5px;color:var(--t3);font-weight:600}
  .vg-kpi .v{font-size:25px;font-weight:800;color:var(--t1);letter-spacing:-.5px;line-height:1.15;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .vg-kpi .s{font-size:11px;color:var(--t3);margin-top:2px;line-height:1.3}
  .vg-kpi .v.ruim{color:var(--txt-red)} .vg-kpi .v.bom{color:var(--txt-green)}
  .vg-kpi .s .sobe{color:var(--txt-green);font-weight:800} .vg-kpi .s .desce{color:var(--txt-red);font-weight:800}
  .vg-av{display:flex;gap:10px;align-items:flex-start;background:rgba(239,68,68,.07);border:1px solid rgba(239,68,68,.22);border-radius:14px;padding:11px 12px;margin-bottom:7px;cursor:pointer}
  .vg-av.medio{background:rgba(245,158,11,.08);border-color:rgba(245,158,11,.28)}
  .vg-av .i{font-size:18px;line-height:1.2;flex-shrink:0}
  .vg-av .t{font-size:13px;font-weight:800;color:var(--t1);line-height:1.3}
  .vg-av .d{font-size:11.5px;color:var(--t2);margin-top:2px;line-height:1.35}
  .vg-av .seta{margin-left:auto;color:var(--t3);font-size:16px;align-self:center}
  .vg-ok{background:rgba(34,197,94,.08);border:1px solid rgba(34,197,94,.25);border-radius:14px;padding:12px;font-size:12.5px;font-weight:700;color:var(--t1)}
  .vg-mais{font-size:11.5px;color:var(--t3);margin:2px 2px 0;cursor:pointer;text-decoration:underline}
  .vg-card{background:var(--s2);border:1px solid var(--b1);border-radius:16px;padding:12px 12px 10px;box-shadow:0 1px 3px rgba(0,0,0,.06)}
  .vg-barras{display:flex;align-items:flex-end;gap:6px;height:150px}
  .vg-barra{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0}
  .vg-barra .b{width:100%;border-radius:6px 6px 2px 2px;background:var(--cor);min-height:2px;flex:none}
  .vg-barra.fds .b{background:#E8580A}
  .vg-barra.vazio .b{background:var(--fill-sutil2)}
  .vg-barra .n{font-size:9px;font-weight:700;color:var(--t2);margin-bottom:3px;white-space:nowrap}
  .vg-barra .x{font-size:9.5px;color:var(--t3);margin-top:4px;line-height:1.25;text-align:center;white-space:nowrap}
  .vg-nota{font-size:10.5px;color:var(--t4);margin-top:8px}
  .vg-loja{display:grid;grid-template-columns:112px minmax(0,1fr) auto;gap:8px;align-items:center;padding:7px 0;border-top:1px solid var(--b1);cursor:pointer}
  .vg-loja:first-child{border-top:none}
  .vg-loja .nm{font-size:11.5px;letter-spacing:-.1px;font-weight:700;color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:5px}
  .vg-loja .nm i{width:8px;height:8px;border-radius:50%;flex-shrink:0;display:inline-block}
  .vg-loja .tr{position:relative;height:12px;background:var(--fill-sutil2);border-radius:6px}
  .vg-loja .tr .f{position:absolute;left:0;top:0;bottom:0;border-radius:6px}
  .vg-loja .tr .m{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--t1);border-radius:1px}
  .vg-loja .pc{font-size:12px;font-weight:800;color:var(--t1);text-align:right;white-space:nowrap}
  .vg-loja .pc small{display:block;font-size:10px;font-weight:600;color:var(--t3)}
  .vg-rec{display:flex;align-items:center;gap:8px;background:var(--s2);border:1px solid var(--b1);border-radius:14px;padding:11px 12px;font-size:12.5px;font-weight:800;color:var(--t1);cursor:pointer;margin-top:18px}
  .vg-rec .seta{margin-left:auto;color:var(--t3);transition:transform .15s}
  .vg-rec.aberto .seta{transform:rotate(90deg)}
  .vg-rec + .vg-card{margin-top:8px}
  .vg-kpi .s b{color:var(--t1)}
  .vg-vendas-em{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px;font-size:11.5px;color:var(--t3);font-weight:700}
  .vg-vendas-em span{flex:1 1 100%}
  .vg-vendas-em button{flex:1;border:1px solid var(--b2);background:var(--s2);color:var(--t1);border-radius:999px;padding:9px 6px;font:800 12px inherit;font-family:inherit;cursor:pointer}
  .vg-ir{display:block;width:100%;margin:16px 0 4px;padding:12px;border-radius:12px;border:1px solid var(--b2);background:var(--s2);font:800 12.5px inherit;font-family:inherit;color:var(--t1);cursor:pointer}
  `;
  function injetarCss() {
    if (document.getElementById('gn-painel-geral-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-geral-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }
  injetarCss();

  function ler(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function modo() { var m = ler(CHAVE_MODO, 'geral'); return m === 'abas' ? 'abas' : 'geral'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return typeof _fmtBRLs === 'function' ? _fmtBRLs(v) : 'R$ ' + Math.round(v); }
  function brlCheio(v) { return typeof _fmtBRL === 'function' ? _fmtBRL(v) : 'R$ ' + Math.round(v); }
  function nomeLoja(k) { return (typeof LOJA_DISPLAY !== 'undefined' && LOJA_DISPLAY[k]) || k; }
  function corLoja(k) { return (typeof COR_LOJA !== 'undefined' && COR_LOJA[k]) || '#999'; }
  function rolarAte(alvo) {
    if (!alvo) return;
    var hdr = document.querySelector('.app-hdr');
    var off = (hdr && hdr.offsetHeight ? hdr.offsetHeight : 0) + 12;
    try { window.scrollTo({ top: alvo.getBoundingClientRect().top + window.scrollY - off, behavior: 'smooth' }); } catch (e) {}
  }

  // ── Os números da visão geral: só leitura do que o Painel já carregou ───────────────
  function numeros() {
    var fat = _dashFat || {}, lojas = _lojasFatConsolidado();
    var total = 0, totalComp = 0, totalPrev = 0, metaTot = 0, vendaComMeta = 0;
    lojas.forEach(function (k) {
      total += fat[k] || 0;
      totalComp += _dashFatCompDe(k);
      if (_dashFatPrev) totalPrev += _dashFatPrev[k] || 0;
      var m = _dashMetaDe(k) || 0;
      if (m > 0) { metaTot += m; vendaComMeta += fat[k] || 0; }
    });
    var delta = totalPrev > 0 ? Math.round((totalComp - totalPrev) / totalPrev * 100) : null;
    var pctMeta = metaTot > 0 ? Math.round(vendaComMeta / metaTot * 100) : null;
    // Checklist: a Maglia não usa o Check-list no app (17/12/2026, Tiago: tirar ela do aviso
    // "sem checklist", como já saiu dos chips do topo — CHIPS_FORA em gn-home.html).
    // Loja marcada fechada hoje pelo mestre (gnLojaFechada, 20/12/2026) também sai.
    var _hj = new Date(), _hjIso = _hj.getFullYear() + '-' + String(_hj.getMonth() + 1).padStart(2, '0') + '-' + String(_hj.getDate()).padStart(2, '0');
    var chkCobradas = LOJAS_LISTA.filter(function (l) { return (typeof CHIPS_FORA === 'undefined' ? ['MAGLIA'] : CHIPS_FORA).indexOf(l) < 0
      && !(window.gnLojaFechada && window.gnLojaFechada(_hjIso, l)); });
    var chkFalta = _dashChk ? chkCobradas.filter(function (l) { return !_dashChk.has(l); }) : null;
    var pend = _dashPendenciasEssenciais || {};
    var travadas = Object.keys(pend).filter(function (k) { return pend[k] && pend[k].length; });
    return { lojas: lojas, total: total, delta: delta, totalPrev: totalPrev, pctMeta: pctMeta, faltaMeta: Math.max(0, metaTot - vendaComMeta),
             metaTot: metaTot, chkFalta: chkFalta, travadas: travadas, pend: pend };
  }

  // ── Até 5 avisos, do mais grave pro mais leve. Cada um diz o que fazer e leva pra onde resolve.
  function avisos(N) {
    var out = [];
    var alertas = _alertasRecados().filter(function (g) { return g.aberto; });   // um por recado, não um por loja
    // Recado sem confirmar há mais de 2 dias (23/12/2026, gn-painel-recados.js): é o mesmo assunto
    // dos alertas em aberto, então entra no lugar desta linha, dizendo a loja e quem falta.
    var rec = null;
    try { rec = window.gnPainelRecados && window.gnPainelRecados.aviso(); } catch (e) { window.gnLogError && window.gnLogError('dash:recados', e); }
    if (rec) out.push(rec);
    else if (alertas.length) out.push({ g: 1, i: '🚨', t: alertas.length + ' alerta' + (alertas.length > 1 ? 's' : '') + ' urgente' + (alertas.length > 1 ? 's' : '') + ' em aberto',
      d: alertas.slice(0, 2).map(function (g) { return (g.lojas.length > 1 ? g.lojas.length + ' lojas' : nomeLoja(g.alertas[0].loja)) + ': ' + (g.alertas[0].motivo || (g.alertas[0].video ? 'com vídeo' : 'sem texto')); }).join(' · '), ir: { topo: '🚨' } });
    if (N.travadas.length) {
      var porTipo = {};
      N.travadas.forEach(function (k) { N.pend[k].forEach(function (it) { porTipo[it.label] = (porTipo[it.label] || 0) + 1; }); });
      var tipos = Object.keys(porTipo).sort(function (a, b) { return porTipo[b] - porTipo[a]; });
      out.push({ g: 1, i: '🔒', t: N.travadas.length + ' loja' + (N.travadas.length > 1 ? 's' : '') + ' com trava agora',
        d: tipos.slice(0, 3).map(function (t) { return t + ' (' + porTipo[t] + ')'; }).join(' · ') + '. Toque para ver o ranking.', ir: { topo: '🔒' } });
    }
    // Cancelamento alto (23/12/2026, gn-painel-cancel.js): acima de R$ 1.000, ou a semana da loja
    // no dobro da média. Uma linha só, com a foto do cupom. Erro nele não derruba os outros.
    try { var canc = window.gnPainelCancel && window.gnPainelCancel.aviso(); if (canc) out.push(canc); }
    catch (e) { window.gnLogError && window.gnLogError('dash:cancelAlto', e); }
    // Sobra ou falta de dinheiro no caixa (gn-painel-gaveta.js).
    try { var gv = window.gnPainelGaveta && window.gnPainelGaveta.aviso(); if (gv) out.push(gv); }
    catch (e) { window.gnLogError && window.gnLogError('dash:gaveta', e); }
    // Caixa reaberto com vários lançamentos apagados (gn-painel-reaberto.js).
    try { var rb = window.gnPainelReaberto && window.gnPainelReaberto.aviso(); if (rb) out.push(rb); }
    catch (e) { window.gnLogError && window.gnLogError('dash:reaberto', e); }
    // 3 faltas seguidas em andamento (gn-painel-faltas.js).
    try { var fs = window.gnPainelFaltas && window.gnPainelFaltas.aviso(); if (fs) out.push(fs); }
    catch (e) { window.gnLogError && window.gnLogError('dash:faltasSeguidas', e); }
    // Fim de semana sem banda na agenda (gn-painel-bandas.js).
    try { var bd = window.gnPainelBandas && window.gnPainelBandas.aviso(); if (bd) out.push(bd); }
    catch (e) { window.gnLogError && window.gnLogError('dash:agendaBandas', e); }
    var vf = typeof _vendaFaltaDados !== 'undefined' ? _vendaFaltaDados : null;
    if (vf && vf.casos && vf.casos.length) out.push({ g: 1, i: '⚠️', t: 'Venda faltando no Check-list em ' + vf.casos.length + ' dia' + (vf.casos.length > 1 ? 's' : ''),
      d: 'O caixa fechou e a venda do Check-list ficou zerada ou baixa. O faturamento da rede fica menor do que foi.', ir: { topo: '⚠️' } });
    // 17/12/2026 (Tiago: "está com muitas informações"): meta, 10% e carnes saíram daqui.
    // Já estão nos números de cima (com a loja que puxa pra baixo) e na lista de lojas × meta;
    // aqui fica só o que é pra resolver HOJE, cada assunto uma vez.
    if (_dashManutCrit > 0) out.push({ g: 2, i: '🔧', t: _dashManutCrit + ' manutenç' + (_dashManutCrit > 1 ? 'ões paradas' : 'ão parada') + ' há mais de 5 dias',
      d: 'No total, ' + (Object.values(_dashManut || {}).reduce(function (s, n) { return s + n; }, 0)) + ' pendentes na rede.', ir: { aba: 'att' } });
    if (N.chkFalta && N.chkFalta.length) {
      var falta = N.chkFalta;
      // Lista própria no toque: a do KPI "CHK Hoje" (dashChk) ainda conta a Maglia.
      window._chipDetail = window._chipDetail || {};
      window._chipDetail.vgChk = { title: '📋 Lojas sem checklist hoje', lines: falta.map(function (l) { return { nome: nomeLoja(l) }; }) };
      out.push({ g: 3, i: '✅', t: falta.length + ' loja' + (falta.length > 1 ? 's' : '') + ' sem checklist hoje',
        d: falta.map(nomeLoja).join(', '), ir: { chip: 'vgChk' } });
    }
    return out.sort(function (a, b) { return a.g - b.g; });
  }
  // Quanto da meta do período já "deveria" ter saído: a fatia que os mesmos dias deram no
  // período anterior (_dashRitmoRede, gn-home.html — 17/12/2026). Dividir pelos dias
  // corridos deixava a rede vermelha até domingo: segunda a quarta é ~20% da semana.
  function ritmoPeriodo() {
    if (typeof _dashRitmoRede === 'function') return _dashRitmoRede();
    try {
      var r = _dashRangeOf(_dashOff()); if (!r || !r.dates || !r.dates.length) return 1;
      if (!r.isCurrent) return 1;
      var hoje = new Date(); var iso = hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');
      var feitos = r.dates.filter(function (d) { return d < iso; }).length;
      return Math.max(0.05, feitos / r.dates.length);
    } catch (e) { return 1; }
  }

  // ── 10% e carnes (12/12/2026, pedido do Tiago: "Colocar 10% e carnes") ──────────────
  // Os MESMOS números das abas, pelas mesmas funções: 10% = _sem10MacroDados() (aba 💸 Sem
  // 10%, no período do Painel); carnes = _carnesRanking() da semana passada (aba 🥩 Carnes,
  // que também abre na semana passada — a semana corrente ainda está sendo contada).
  function sem10Resumo() {
    if (typeof _dashSem10Per === 'undefined' || !_dashSem10Per || typeof _sem10MacroDados !== 'function') return null;
    return _sem10MacroDados();
  }
  // A aba Carnes só carrega quando é aberta. A visão geral busca a semana passada uma vez
  // por dia (só leitura, a mesma _carnesBuscarSemana da aba) e redesenha quando chega. Se a
  // aba já tem essa semana carregada, usa a dela.
  var carnesCache = { dados: null, dia: null, carregando: false };
  function carnesDados() {
    try {
      if (typeof _carnesGerLoaded !== 'undefined' && _carnesGerLoaded && _carnesGerData && !_carnesGerData.erro && _carnesGerOff === 0) return _carnesGerData;
    } catch (e) {}
    var dia = new Date().toDateString();
    if (carnesCache.dados && carnesCache.dia === dia) return carnesCache.dados;
    if (!carnesCache.carregando && typeof _carnesBuscarSemana === 'function') {
      carnesCache.carregando = true;
      Promise.resolve().then(function () { return _carnesBuscarSemana(0); })
        .then(function (d) { carnesCache.dados = d || { erro: true }; }, function () { carnesCache.dados = { erro: true }; })
        .then(function () {
          carnesCache.dia = dia; carnesCache.carregando = false;
          var ds = document.getElementById('dash-section');
          if (modo() === 'geral' && ds && ds.style.display !== 'none') { try { renderDashboard(); } catch (e) {} }
        });
    }
    return null;
  }
  function carnesResumo() {
    var d = carnesDados();
    if (!d) return { carregando: true };
    if (d.erro || !d.porLoja || typeof _carnesRanking !== 'function') return { erro: true };
    var rk = _carnesRanking(d.porLoja);
    var dm = function (iso) { return String(iso || '').slice(8, 10) + '/' + String(iso || '').slice(5, 7); };
    return { rk: rk, semana: dm(d.iniISO) + ' a ' + dm(d.fimISO) };
  }

  function kpi10() {
    var d = sem10Resumo();
    var v = d ? brl(d.dez) : '—';
    var cls = d ? (d.dez > 0 ? 'ruim' : 'bom') : '';
    // A loja que mais deixou de cobrar vai no próprio número (antes era um aviso à parte).
    var top = d && d.lojas && d.lojas.length && d.lojas[0].dez > 0 ? d.lojas[0] : null;
    var sub = !d ? 'carregando…' : !d.qtd ? 'nenhuma nota sem 10% no período'
      : top ? 'mais em <b>' + esc(top.nome) + '</b> (' + brl(top.dez) + ') · ' + d.lojas.length + ' loja' + (d.lojas.length === 1 ? '' : 's')
      : d.qtd + ' nota' + (d.qtd === 1 ? '' : 's') + ' · ' + d.lojas.length + ' loja' + (d.lojas.length === 1 ? '' : 's');
    return '<div class="vg-kpi toca" onclick="_vgIr({aba:\'sem10\'})"><div class="l">10% não cobrado</div><div class="v ' + cls + '" title="' + (d ? esc(brlCheio(d.dez)) : '') + '">' + v + '</div><div class="s">' + sub + '</div></div>';
  }
  function kpiCarnes() {
    var c = carnesResumo(), l = 'Carnes', v = '—', cls = '', sub = '';
    if (c.carregando) { v = '…'; sub = 'carregando a semana passada'; }
    else if (c.erro) { sub = 'não deu pra carregar agora'; }
    else {
      var rk = c.rk, fora = rk.fora.length;
      if (rk.rede === null) { sub = 'semana ' + c.semana + ' · nenhuma loja com a contagem completa'; }
      else if (rk.modo === 'vendidos') {
        l = 'Carnes fora do previsto'; v = Math.round(rk.rede) + '%';
        cls = rk.rede <= (typeof CARNES_RANK_FAIXA !== 'undefined' ? CARNES_RANK_FAIXA : 5) ? 'bom' : 'ruim';
        sub = 'semana ' + c.semana;
      } else {
        l = 'Carne por R$ mil vendido'; v = rk.rede.toFixed(2).replace('.', ',') + ' kg';
        sub = 'semana ' + c.semana;
      }
      // Quem ficou fora do ranking vai no próprio número (antes era um aviso à parte).
      if (fora) sub += ' · fora: <b>' + rk.fora.slice(0, 2).map(function (x) { return esc(x.nome); }).join(', ') + '</b>' + (fora > 2 ? ' e mais ' + (fora - 2) : '');
    }
    return '<div class="vg-kpi toca" onclick="_vgIr({aba:\'carnes\'})"><div class="l">' + l + '</div><div class="v ' + cls + '">' + v + '</div><div class="s">' + sub + '</div></div>';
  }

  // Abre/fecha na própria visão geral (não muda de tela): "ver os outros avisos" e o dia a dia.
  var abertos = { avisos: false, dias: false };
  window._vgAbrir = function (q) { abertos[q] = !abertos[q]; try { renderDashboard(); } catch (e) {} };

  function htmlGeral() {
    if (!_dashFat) return '<div class="vg"><div class="vg-card" style="text-align:center;color:var(--t3);font-size:12px;padding:24px">⟳ Carregando…</div></div>';
    var N = numeros();
    var r = _dashRangeOf(_dashOff()) || {};
    var perNome = { dia: 'Dia', sem: 'Semana', mes: 'Mês', tri3: 'Trimestre', livre: 'Período' }[_dashPer] || 'Período';
    var lbl = (r.label || '').replace(/<[^>]*>/g, '');
    var per = '<div class="vg-per"><div class="vg-per-t">' + [['dia', 'Dia'], ['sem', 'Semana'], ['mes', 'Mês']].map(function (p) {
      return '<button type="button" class="' + (_dashPer === p[0] ? 'on' : '') + '" onclick="_setPer(\'' + p[0] + '\')">' + p[1] + '</button>'; }).join('') +
      '</div><div class="vg-per-l">' + esc(lbl) + (r.isCurrent ? ' · em andamento' : '') + '</div></div>';

    // 17/12/2026 (Tiago: "está com muitas informações"): 4 números, como na demonstração que
    // ele aprovou. Checklist e trava saíram dos números: são coisas de HOJE, e já aparecem em
    // "Precisa de você hoje" quando há problema (antes apareciam nos dois lugares).
    var dTxt = N.delta === null ? 'sem comparação ainda' : '<span class="' + (N.delta >= 0 ? 'sobe' : 'desce') + '">' + (N.delta >= 0 ? '▲' : '▼') + ' ' + Math.abs(N.delta) + '%</span> vs período anterior';
    var ritmo = ritmoPeriodo();
    var metaCls = N.pctMeta === null ? '' : (N.pctMeta >= Math.round(ritmo * 100) ? 'bom' : 'ruim');
    var kpis = '<div class="vg-kpis">' +
      '<div class="vg-kpi toca" onclick="_vgIr({aba:\'fat\'})"><div class="l">Venda da rede</div><div class="v" title="' + esc(brlCheio(N.total)) + '">' + brl(N.total) + '</div><div class="s">' + dTxt + '</div></div>' +
      '<div class="vg-kpi toca" onclick="_vgIr({aba:\'metas\'})"><div class="l">Da meta</div><div class="v ' + metaCls + '">' + (N.pctMeta === null ? '—' : N.pctMeta + '%') + '</div><div class="s">' +
        (N.pctMeta === null ? 'nenhuma meta cadastrada' : (N.faltaMeta > 0 ? 'faltam ' + brl(N.faltaMeta) : 'meta batida') + (r.isCurrent ? ' · esperado até aqui: ' + Math.round(ritmo * 100) + '%' : '')) + '</div></div>' +
      kpi10() + kpiCarnes() +
      '</div>';

    // Precisa de você hoje: vem PRIMEIRO, no máximo 3; o resto abre aqui mesmo.
    var av = avisos(N), MAX = 3, mostra = abertos.avisos ? av : av.slice(0, MAX), resto = av.length - MAX;
    window._vgAvisos = mostra;
    var avHtml = mostra.length ? mostra.map(function (a, i) {
      return '<div class="vg-av' + (a.g > 1 ? ' medio' : '') + '" onclick="_vgIr(window._vgAvisos[' + i + '].ir)"><span class="i">' + a.i + '</span><div><div class="t">' + esc(a.t) + '</div><div class="d">' + esc(a.d) + '</div></div>' + (a.foto ? '<img class="vgc-mini" src="' + esc(a.foto) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '<span class="seta">›</span></div>';
    }).join('') + (resto > 0 ? '<div class="vg-mais" onclick="_vgAbrir(\'avisos\')">' + (abertos.avisos ? 'Mostrar só os 3 principais' : 'Ver mais ' + resto + ' aviso' + (resto > 1 ? 's' : '')) + '</div>' : '')
      : '<div class="vg-ok">✅ Nada pedindo você agora.</div>';
    // Sem conseguir ler os cancelamentos, diz isso: silêncio não é "está tudo certo".
    if (window.gnPainelCancel && window.gnPainelCancel.falhou()) avHtml += '<div class="vg-nota">🧾 Não deu para conferir os cancelamentos agora. Tento de novo sozinho.</div>';
    if (window.gnPainelGaveta && window.gnPainelGaveta.falhou()) avHtml += '<div class="vg-nota">💵 Não deu para conferir as diferenças de caixa agora. Tento de novo sozinho.</div>';
    try { if (window.gnPainelReaberto) avHtml += window.gnPainelReaberto.nota(); } catch (e) { window.gnLogError && window.gnLogError('dash:reaberto', e); }

    // Lojas contra a meta
    var fat = _dashFat || {};
    var linhas = LOJAS_LISTA.map(function (k) { var m = _dashMetaDe(k) || 0, v = fat[k] || 0; return { k: k, v: v, m: m, p: m > 0 ? v / m : null }; })
      .sort(function (a, b) { if (a.p === null) return 1; if (b.p === null) return -1; return b.p - a.p; });
    var escala = Math.max.apply(null, linhas.map(function (x) { return x.p || 0; }).concat([1]));
    var lojasHtml = '<div class="vg-card">' + linhas.map(function (x) {
      var w = x.p !== null ? Math.min(100, x.p / escala * 100) : 0;
      // Cada loja contra o PRÓPRIO ritmo (a fatia que ela fez nos mesmos dias do período
      // anterior): a Rancho vende mais no fim de semana que a média, e no ritmo da rede ficava
      // vermelha estando em dia.
      var rk = typeof _dashRitmoDe === 'function' ? _dashRitmoDe(x.k) : ritmo;
      var cor = x.p === null ? 'var(--t4)' : x.p >= rk ? '#16a34a' : x.p >= rk * 0.9 ? '#f59e0b' : '#dc2626';
      return '<div class="vg-loja" onclick="_vgIr({loja:\'' + x.k + '\'})"><div class="nm"><i style="background:' + corLoja(x.k) + '"></i>' + esc(nomeLoja(x.k)) + '</div>' +
        '<div class="tr">' + (x.p !== null ? '<div class="f" style="width:' + w + '%;background:' + cor + '"></div><div class="m" style="left:calc(' + Math.min(100, rk / escala * 100) + '% - 1px)"></div>' : '') + '</div>' +
        '<div class="pc">' + (x.p !== null ? Math.round(x.p * 100) + '%' : 'sem meta') + '<small>' + brl(x.v) + '</small></div></div>';
    }).join('') + '<div class="vg-nota">O traço na barra é onde a loja deveria estar hoje: a parte da meta que os mesmos dias venderam no período anterior (na rede, ' + Math.round(ritmo * 100) + '%). Vermelho = abaixo do ritmo. Toque numa loja para abrir só ela.</div></div>';

    // Venda dia a dia: recolhida numa linha no fim (abre aqui mesmo).
    // No computador (gn-painel-central.js) ela fica sempre aberta, no meio da tela.
    var diasAbertos = abertos.dias || !!(window._pcLigado && window._pcLigado());
    var diasHtml = '<div class="vg-rec' + (diasAbertos ? ' aberto' : '') + '" onclick="_vgAbrir(\'dias\')">📊 Venda dia a dia da semana<span class="seta">›</span></div>';
    if (diasAbertos) {
      var dias = (_dashPer === 'sem' ? r.dates : (_weekRange(_dashSemanaOff()) || {}).dates) || [];
      var byDay = _dashFatDia || {};
      var hojeIso = (function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })(new Date());
      var max = Math.max.apply(null, dias.map(function (d) { return byDay[d] || 0; }).concat([1]));
      var nomesDia = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      diasHtml += '<div class="vg-card"><div class="vg-barras">' + dias.map(function (d) {
        var v = byDay[d] || 0, dow = new Date(d + 'T12:00:00').getDay(), fds = dow === 0 || dow === 6 || dow === 5;
        var h = v ? Math.max(4, Math.round(v / max * 100)) : 2;
        return '<div class="vg-barra' + (fds ? ' fds' : '') + (v ? '' : ' vazio') + '"><div class="n">' + (v >= 100000 ? Math.round(v / 1000) + 'k' : v ? brl(v).replace('R$ ', '').replace('R$', '') : (d >= hojeIso ? '' : '—')) + '</div><div class="b" style="height:calc((100% - 52px) * ' + (h / 100) + ')"></div><div class="x">' + nomesDia[dow] + '<br>' + d.slice(8, 10) + '</div></div>';
      }).join('') + '</div><div class="vg-nota">Soma das ' + N.lojas.length + ' lojas do consolidado. Sexta a domingo em laranja; o dia de hoje entra no fechamento.</div></div>';
    }

    // Partes com classe própria (2027): o menu de baixo do Painel (gn-painel-menu.js) mostra
    // uma de cada vez — Hoje (avisos), Rede (período, números, dia a dia), Lojas. Sem o menu,
    // aparecem todas, na mesma ordem de antes.
    window._vgNumAvisos = av.length;
    var vendasEm = '<div class="vg-vendas-em"><span>Vendas por loja em</span>' + [['cards', '📋 Cards'], ['table', '⊞ Tabela'], ['chart', '📊 Gráfico']].map(function (m) {
      return '<button type="button" onclick="_vgVendasEm(\'' + m[0] + '\')">' + m[1] + '</button>'; }).join('') + '</div>';
    return '<div class="vg">' +
      '<div class="vg-p vg-p-hoje"><div class="vg-sec">Precisa de você hoje</div>' + avHtml + '</div>' +
      '<div class="vg-p vg-p-rede"><div class="vg-sec">A rede · ' + perNome.toLowerCase() + '</div>' + per + kpis + '</div>' +
      '<div class="vg-p vg-p-lojas"><div class="vg-sec">Lojas · venda contra a meta</div>' + lojasHtml + vendasEm + '</div>' +
      '<div class="vg-p vg-p-rede">' + diasHtml + '</div>' +
      '<button type="button" class="vg-ir" onclick="_vgModo(\'abas\')">🗂 Ver o detalhado, aba a aba ›</button></div>';
  }

  // ── Ligação com renderDashboard ─────────────────────────────────────────────────────
  // Devolve { geral, chave, corpo }. geral=false ⇒ o Painel aparece aba a aba (como antes).
  window._painelGeralBloco = function () {
    var m = modo();
    var chave = '<div class="vg-chave"><button type="button" class="' + (m === 'geral' ? 'on' : '') + '" onclick="_vgModo(\'geral\')">📊 Visão geral</button>' +
      '<button type="button" class="' + (m === 'abas' ? 'on' : '') + '" onclick="_vgModo(\'abas\')">🗂 Aba a aba</button></div>';
    if (m !== 'geral') return { geral: false, chave: chave, corpo: '' };
    try { return { geral: true, chave: chave, corpo: htmlGeral() }; }
    catch (e) {
      window.gnLogError && window.gnLogError('dash:visaoGeral', e);
      return { geral: false, chave: chave, corpo: '<div class="vg-card" style="font-size:12px;color:var(--txt-amber);margin-bottom:14px">⚠️ A visão geral não pôde ser montada agora. O detalhado aba a aba está normal logo abaixo — avise o suporte.</div>' };
    }
  };

  // ── Para onde cada toque leva ───────────────────────────────────────────────────────
  window._vgModo = function (m) {
    gravar(CHAVE_MODO, m === 'abas' ? 'abas' : 'geral');
    try { renderDashboard(); } catch (e) {}
    rolarAte(document.getElementById('dash-section'));
  };
  // "Vendas por loja em Cards / Tabela / Gráfico" (pedido do Tiago, 18/12/2026): é a mesma
  // escolha que já existe em Vendas › Faturamento; o botão só abre a aba já na vista certa.
  window._vgVendasEm = function (m) {
    try { _dashViewMode = m; } catch (e) {}
    window._vgIr({ aba: 'fat' });
  };
  window._vgIr = function (ir) {
    if (!ir) return;
    if (ir.loja) { try { selecionarLojaMestre(ir.loja); } catch (e) {} return; }
    if (ir.recados) { try { window.gnPainelRecados.abrir(); } catch (e) { window.gnLogError && window.gnLogError('dash:recados', e); } return; }
    if (ir.faltas) { try { window.gnPainelFaltas.abrir(); } catch (e) { window.gnLogError && window.gnLogError('dash:faltasSeguidas', e); } return; }
    if (ir.bandas) { try { window.gnPainelBandas.abrir(); } catch (e) { window.gnLogError && window.gnLogError('dash:agendaBandas', e); } return; }
    if (ir.reaberto) { try { window.gnPainelReaberto.abrir(); } catch (e) { window.gnLogError && window.gnLogError('dash:reaberto', e); } return; }
    if (ir.gaveta) { try { window.gnPainelGaveta.abrir(); } catch (e) { window.gnLogError && window.gnLogError('dash:gaveta', e); } return; }
    if (ir.cancel) { try { window.gnPainelCancel.abrir(); } catch (e) { window.gnLogError && window.gnLogError('dash:cancelAlto', e); } return; }
    if (ir.chip) { try { _openChipDetail(ir.chip); } catch (e) {} return; }
    gravar(CHAVE_MODO, 'abas');
    if (ir.aba) { try { _setDashTab(ir.aba); } catch (e) { try { renderDashboard(); } catch (e2) {} } }
    else { try { renderDashboard(); } catch (e) {} }
    setTimeout(function () {
      var alvo = null;
      if (ir.topo) {
        var row = [].slice.call(document.querySelectorAll('#painel-topo .pt-row')).filter(function (r) { return (r.getAttribute('data-pt') || '').indexOf(ir.topo) === 0; })[0];
        if (row) {
          var chave = row.getAttribute('data-pt');
          if (typeof _painelTopoAbertos !== 'undefined' && !_painelTopoAbertos.has(chave)) _painelTopoToggle(chave);
          alvo = [].slice.call(document.querySelectorAll('#painel-topo .pt-row')).filter(function (r) { return r.getAttribute('data-pt') === chave; })[0] || null;
        }
      }
      if (!alvo) alvo = document.querySelector('#dash-section .dash-grupos') || document.getElementById('dash-section');
      rolarAte(alvo);
    }, 60);
  };
})();
