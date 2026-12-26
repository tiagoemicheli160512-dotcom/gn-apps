/* ── Gorjetas: SALDO POOL COMO "CONTA DA SEMANA" ────────────────────────────────────────
   Pedido do Tiago (23/12/2026): "entender o que tem para ratear, o que não tem... achei que
   ficou um pouco confuso". Entre 3 prévias (conta da semana, barra do dinheiro, extrato),
   escolheu a "Conta da semana".

   O que muda, só no celular (< 768 px) e só no desenho da aba Saldo Pool:
     • no topo, quanto está guardado hoje e de onde vem;
     • cada semana é uma conta: veio de antes + entrou = tinha para ratear; menos o que foi
       para a equipe e as saídas = sobrou, dizendo para onde a sobra foi;
     • da semana atual para trás (as futuras só aparecem se forem escolhidas ou tiverem saída),
       e o selo "atual" fica na semana vigente, não na escolhida;
     • o formulário da saída só abre no toque, e só na semana que ainda tem saldo para tirar.

   Nenhuma conta mora aqui. Os números vêm de calcSemana, _saldoPoolPorSemana e _saidaMaxima;
   gravar e excluir saída continuam sendo confirmarSaida() e removeSaida(), com os mesmos ids
   de campo (sv-, sm-, sob-, sav-).

   Ficam com a tela de antes: computador, gn_gj_menu = 'antigo' e gn_gj_saldo = 'antigo' (padrão
   das suítes, tests/_env.js). Teste: tests/e2e/e2e_gorjeta_saldo_conta.js. */
(function () {
  'use strict';
  if (window.__gnGorjetaSaldo) return;
  window.__gnGorjetaSaldo = true;

  var ULTIMAS = 8;   // quantas semanas aparecem antes do "ver semanas anteriores"
  var css = `
  /* Folga no fim: a faixa azul das vendas de 2026 fica presa ali e cobria o último botão. */
  .pad.gjs{padding-bottom:130px}
  #saldo-kpi .n.rd{color:var(--rd2)}
  .gjs .card{background:var(--bg2);border:1px solid var(--bd);border-radius:18px;padding:10px 14px;margin-bottom:10px}
  .gjs .tit{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:46px;background:none;border:none;padding:0;text-align:left;font-family:inherit;color:var(--txt);cursor:pointer;-webkit-tap-highlight-color:transparent}
  .gjs .tit span{min-width:0}
  .gjs .tit b{display:block;font-size:15px}
  .gjs .tit small{display:block;font-size:12.5px;color:var(--gy2);line-height:1.4}
  .gjs .selo{flex-shrink:0;background:var(--or2);color:#fff;font-size:12px;font-weight:700;border-radius:99px;padding:2px 9px}
  .gjs .seta{flex-shrink:0;color:var(--gy2)}
  .gjs .lin{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:8px 0;border-top:1px solid var(--bd);font-size:14px;color:var(--txt)}
  .gjs .lin>span{min-width:0;overflow-wrap:anywhere}
  .gjs .lin small{display:block;font-size:12.5px;color:var(--gy2)}
  .gjs .lin b{white-space:nowrap;font-variant-numeric:tabular-nums}
  .gjs .lin.tot{border-top:2px solid var(--txt);font-weight:800}
  .gjs .lin.fim{background:var(--bg4);border:none;border-radius:12px;margin-top:6px;padding:10px 12px;font-weight:800}
  .gjs .lin.fim small{font-weight:400}
  .gjs .or{color:var(--t-laranja)} .gjs .gr{color:var(--gr2)} .gjs .rd{color:var(--rd2)} .gjs .cz{color:var(--gy2)}
  .gjs .fora-x{width:44px;min-height:44px;flex-shrink:0;border:1px solid var(--bd2);background:var(--bg4);color:var(--rd2);border-radius:12px;font-weight:800;cursor:pointer}
  .gjs .bt{width:100%;min-height:46px;border-radius:12px;border:1px solid var(--bd2);background:var(--bg4);color:var(--txt);font-family:inherit;font-size:14px;font-weight:700;margin-top:10px;cursor:pointer}
  .gjs .bt.p{background:var(--or2);border-color:var(--or2);color:#fff}
  .gjs .nota{font-size:12.5px;line-height:1.45;color:var(--gy2);margin:10px 0 2px}
  .gjs .saida-form{background:none;border:none;padding:0;margin-top:10px}
  .gjs .saida-form label{display:block;font-size:13px;font-weight:600;letter-spacing:0;text-transform:none;color:var(--gy2);margin-top:8px}
  .gjs .saida-form input{width:100%;box-sizing:border-box;min-height:46px;margin-top:4px;background:var(--bg4);border:1px solid var(--bd2);color:var(--txt);border-radius:12px;padding:0 12px;font-size:16px;font-family:inherit}
  `;
  (function () { var st = document.createElement('style'); st.id = 'gn-gorjeta-saldo-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st); })();

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function ligado() { return ler('gn_gj_menu') !== 'antigo' && ler('gn_gj_saldo') !== 'antigo' && celular(); }
  function esc(s) { return window.escapeHtml(s); }
  function tem(v) { return Math.abs(v) >= 0.005; }
  function brl(v) { return fmtBRL(tem(v) ? v : 0); }
  function rot(i) { var w = CAL[i]; return w ? 'S' + String(w.num).padStart(2, '0') : ''; }

  // O que a pessoa abriu na tela. Vale para uma loja e recomeça ao trocar de loja.
  var tela = { loja: null, sem: null, abertas: {}, form: null, todas: false };

  function linha(rotulo, valor, cor, classe, sub) {
    return '<div class="lin ' + (classe || '') + '"><span>' + rotulo + (sub ? '<small>' + sub + '</small>' : '') + '</span><b class="' + (cor || '') + '">' + valor + '</b></div>';
  }
  function contaDaSemana(i, linhas) {
    var wd = getWD(i), ant = i > 0 ? linhas[i - 1].sApos : 0, c = calcSemana(wd, ant);
    return { wd: wd, ant: ant, entrou: c.poolRateio, tinha: c.saldoTotal, equipe: c.efetivo, saidas: getSaidasWD(wd), totalSaidas: linhas[i].totalSaidas,
      sobrou: linhas[i].sApos, retido: linhas[i].retido, semElegivel: tem(c.efetivo) && !c.funcCalc.some(function (f) { return f.elegivel; }) };
  }
  function paraOnde(i, atual, s) {
    if (s.sobrou <= -0.005) return 'faltou, e é descontado da ' + rot(i + 1);
    if (!tem(s.sobrou)) return 'nada ficou guardado';
    if (i === atual) return 'guardado agora, ainda dá para ratear';
    return i < atual ? 'passou para a ' + rot(i + 1) : 'fica para a ' + rot(i + 1);
  }
  function saidaHtml(i, s, linhas) {
    if (!(s.retido > 0 || s.saidas.length)) return '';
    var max = _saidaMaxima(i, linhas);
    if (max <= 0) return s.sobrou > 0.005 ? '<p class="nota">Não dá para tirar saída daqui: esse saldo já foi distribuído numa semana seguinte.</p>' : '';
    if (tela.form !== i) return '<button type="button" class="bt" data-gjs-form="' + i + '">Tirar uma saída (até ' + brl(max) + ')</button>';
    return '<div class="saida-form"><div id="sav-' + i + '" class="nota">Disponível para saída: <b>' + brl(max) + '</b></div>' +
      '<label>Valor (R$)<input type="text" inputmode="decimal" placeholder="0,00" id="sv-' + i + '"></label>' +
      '<label>Motivo<input type="text" placeholder="Ex.: pagamento" id="sm-' + i + '"></label>' +
      '<label>Obs. ou comprovante (opcional)<input type="text" id="sob-' + i + '"></label>' +
      '<button type="button" class="bt p" data-gjs-registrar="' + i + '">+ Registrar saída</button><button type="button" class="bt" data-gjs-form="">Cancelar</button></div>';
  }
  function cartao(i, atual, linhas) {
    var s = contaDaSemana(i, linhas), aberta = !!tela.abertas[i], w = CAL[i];
    var vazia = !tem(s.tinha) && !tem(s.totalSaidas);
    var resumo = aberta ? '' : '<small>' + (vazia ? 'sem saldo nesta semana' : 'tinha ' + brl(s.tinha) + ' · equipe ' + brl(s.equipe) + (tem(s.totalSaidas) ? ' · saída ' + brl(s.totalSaidas) : '') + ' · sobrou ' + brl(s.sobrou)) + '</small>';
    var h = '<div class="card' + (aberta ? ' aberto' : '') + '" id="saldo-row-' + i + '" data-rf="sem" data-k="' + i + '"><button type="button" class="tit rf-cab" data-gjs-abrir="' + i + '" aria-expanded="' + aberta + '"><span><b>' + rot(i) + ' · ' + esc(w.header) + '</b>' + resumo + '</span>' +
      (i === atual ? '<span class="selo">atual</span>' : '<span class="seta">' + (aberta ? '▴' : '▾') + '</span>') + '</button>';
    if (!aberta) return h + '</div>';
    var como = s.wd.dist === 'SIM' ? (parseFloat(s.wd.vDist) > 0 ? 'valor escolhido no Pool' : 'Distribuir: SIM, tudo') : s.wd.dist === 'NÃO' ? 'Distribuir: NÃO' : 'Distribuir ainda sem marcar';
    h += '<div class="rf-det">' + linha('Veio da semana anterior', brl(s.ant), s.ant < -0.005 ? 'rd' : '') +
      linha(i === atual ? 'Entrou até agora' : 'Entrou nesta semana', '+ ' + brl(s.entrou)) +
      linha('Tinha para ratear', brl(s.tinha), 'or', 'tot') +
      linha(i < atual ? 'Foi para a equipe' : 'Vai para a equipe', '− ' + brl(s.equipe), tem(s.equipe) ? 'gr' : 'cz', '', como + (s.semElegivel ? '. Ninguém elegível nesta semana, confira a Equipe' : ''));
    s.saidas.forEach(function (x, n) {
      var sub = [x.motivo, x.obs, x.data].filter(Boolean).map(esc).join(' · ');
      h += '<div class="lin" style="align-items:center"><span>Saída' + (sub ? '<small>' + sub + '</small>' : '') + '</span><b class="rd" style="margin-left:auto">− ' + brl(parseFloat(x.valor) || 0) + '</b>' +
        '<button type="button" class="fora-x" data-gjs-excluir="' + i + ':' + n + '" aria-label="Excluir esta saída">✕</button></div>';
    });
    return h + linha('Sobrou', brl(s.sobrou), s.sobrou < -0.005 ? 'rd' : i === atual && tem(s.sobrou) ? 'gr' : '', 'fim', paraOnde(i, atual, s)) + saidaHtml(i, s, linhas) + '</div></div>';
  }

  function formComTexto() {
    return tela.form !== null && ['sv-', 'sm-', 'sob-'].some(function (p) { var e = document.getElementById(p + tela.form); return !!e && !!e.value; });
  }
  function desenhar(ct) {
    var linhas = _saldoPoolPorSemana(), atual = Math.min(calcSemIdxAtual(), linhas.length - 1), sel = state.semIdx;
    if (tela.loja !== LOJA) tela = { loja: LOJA, sem: null, abertas: {}, form: null, todas: false };
    var trocou = tela.sem !== sel, primeira = tela.sem === null;
    if (trocou) {
      tela.sem = sel; tela.abertas = {}; tela.abertas[sel] = true;
      // Saída começada em outra semana continua aberta lá (o gn-gorjeta-menu.js devolve o digitado).
      if (!formComTexto()) tela.form = null; else tela.abertas[tela.form] = true;
    }
    if (sel < atual - ULTIMAS + 1) tela.todas = true;
    var s = contaDaSemana(atual, linhas), retirado = linhas.reduce(function (t, l) { return t + l.totalSaidas; }, 0);
    var usos = [];
    if (tem(s.equipe)) usos.push(brl(s.equipe) + ' vai para a equipe');
    if (tem(s.totalSaidas)) usos.push(brl(s.totalSaidas) + ' de saída');
    var h = '<div class="gjm-hero" id="saldo-kpi"><div class="n ' + (s.sobrou < -0.005 ? 'rd' : 'or') + '" id="saldo-kpi-atual">' + brl(s.sobrou) + '</div><div class="l">guardado hoje no pool</div><div class="s">' +
      brl(s.ant) + ' de antes + ' + brl(s.entrou) + ' que entrou na ' + rot(atual) + (usos.length ? '<br>menos ' + usos.join(' e ') : '') + '<br>Total já retirado em saídas: ' + brl(retirado) + '</div></div>';
    var semanas = [];
    for (var i = linhas.length - 1; i >= 0; i--) if (i <= atual || i === sel || tem(linhas[i].totalSaidas)) semanas.push(i);
    var corte = atual - ULTIMAS + 1, escondidas = tela.todas ? 0 : semanas.filter(function (k) { return k < corte; }).length;
    h += '<div class="pad gjs">' + semanas.filter(function (k) { return !escondidas || k >= corte; }).map(function (k) { return cartao(k, atual, linhas); }).join('') +
      (escondidas ? '<button type="button" class="bt" data-gjs-todas="1">Ver semanas anteriores (' + escondidas + ')</button>' : '') + '</div>';
    ct.innerHTML = h;
    // Só rola quando a pessoa muda de semana: a sincronização redesenha a tela sem tirar ninguém do lugar.
    if (trocou && !(primeira && sel === atual)) setTimeout(function () { var el = document.getElementById('saldo-row-' + sel); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
  }

  function clique(e) {
    var b = e.target.closest && e.target.closest('.gjs button'); if (!b) return;
    var d = b.dataset, i;
    if (d.gjsAbrir) { i = +d.gjsAbrir; if (window.gnGorjetaFolha && gnGorjetaFolha.ligado() && gnGorjetaFolha.abrir('sem', String(i))) return; tela.abertas[i] = !tela.abertas[i]; if (tela.form === i) tela.form = null; }
    else if (d.gjsTodas) tela.todas = true;
    else if ('gjsForm' in d) {
      tela.form = d.gjsForm === '' ? null : +d.gjsForm; render();
      var v = tela.form !== null && document.getElementById('sv-' + tela.form); if (v) v.focus();
      return;
    }
    else if (d.gjsRegistrar) {
      // confirmarSaida confere o limite, grava e registra na Auditoria. Recusou = formulário fica como está.
      i = +d.gjsRegistrar; var antes = getSaidasWD(getWD(i)).length;
      confirmarSaida(i);
      if (getSaidasWD(getWD(i)).length <= antes) return;
      tela.form = null; window.renderSaldo(document.getElementById('content')); return;
    }
    else if (d.gjsExcluir) { var p = d.gjsExcluir.split(':'); removeSaida(+p[0], +p[1]); return; }
    else return;
    render();
  }

  var antiga = window.renderSaldo;
  if (typeof antiga !== 'function') return;
  window.renderSaldo = function (ct) { if (!ligado()) return antiga.apply(this, arguments); return desenhar(ct); };
  document.addEventListener('click', clique);
  // Para a folha que abre por cima (gn-gorjeta-folha.js).
  window._gjSaldoAbrir = function (i, sim) { if (sim) tela.abertas[i] = true; else { delete tela.abertas[i]; if (tela.form === +i) tela.form = null; } };
})();
