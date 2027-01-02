/* ── Gorjetas: o que foi feito com o dinheiro que ficou guardado? ─────────────────────────
   Pedido do Tiago (02/01/2027). Nova América segurou R$ 1.541,96 para uma restituição (Distribuir = NÃO) e
   não lançou a saída: na semana seguinte o app somou o valor na comissão da equipe sem ninguém escolher,
   porque toda semana nova nasce em SIM. Agora a semana que recebe saldo pergunta.
     • Vai para a equipe = só registra a resposta (saldoResp na semana). A conta é a de sempre.
     • Continua guardado = abre o Pool, onde a pessoa marca NÃO ou digita o valor (São Gonçalo faz toda semana).
     • Foi usado = lança a saída na semana ANTERIOR, onde o dinheiro ficou guardado, igual ao Saldo Pool.
   Não muda a calcSemana, não trava nada: sem resposta, o saldo continua indo para a equipe e a faixa fica.
   Pergunta só na semana atual e na última fechada, para quem tem a aba Pool, com Distribuir SIM sem valor
   (NÃO ou valor digitado já é uma escolha). Maglia fora.
   Desliga: gn_gj_pergunta = 'antigo' (padrão das suítes). Teste: tests/e2e/e2e_gorjeta_pergunta_saldo.js. */
(function () {
  'use strict';
  var ABAS = { semana: 1, funcs: 1, pool: 1, saldo: 1, relatorio: 1, whatsapp: 1 };
  var MINIMO = 50;   // sobra pequena de arredondar o valor distribuído (Boulevard: R$ 8 a R$ 30) não pergunta
  var leu = {}, usando = false, ultimoFoco = null;
  function id(x) { return document.getElementById(x); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(v) { return parseFloat(v) || 0; }
  function rot(i) { return 'S' + String(CAL[i].num).padStart(2, '0'); }
  function ligado() {
    try { if (localStorage.getItem('gn_gj_pergunta') === 'antigo') return false; } catch (e) {}
    return !!LOJA && LOJA !== 'MAGLIA' && (!abasPermitidas || abasPermitidas.indexOf('pool') >= 0);
  }
  // Com uma saída a mais na semana i, alguma semana ficaria negativa? (o saldo guardado não pode sair duas vezes)
  function cabe(i, valor) {
    var s = getSaldoAntes(i), fim = Math.max(calcSemIdxAtual(), i + 1);
    for (var j = i; j <= fim && CAL[j]; j++) {
      var wd = getWD(j);
      s = calcSemana(wd, s).retido - num(wd.saldoSaida) - (j === i ? valor : 0);
      if (s < -0.005) return false;
    }
    return true;
  }
  // { i, valor, resp, pede } da semana aberta, ou null quando não há o que perguntar.
  function ler(i) {
    if (!ligado() || i < 1 || !CAL[i]) return null;
    var atual = calcSemIdxAtual();
    if (i !== atual && i !== atual - 1) return null;
    var wd = getWD(i), valor = Math.round(getSaldoAntes(i) * 100) / 100, r = wd.saldoResp;
    if (valor < MINIMO || wd.dist !== 'SIM' || num(wd.vDist) > 0) return null;
    // Corrigiram a semana anterior e o saldo cresceu: pergunta de novo. Centavos de arredondamento, não.
    return { i: i, valor: valor, resp: r || null, pede: !r || valor > num(r.valor) + 1 };
  }
  function liquido(i, saldo) { return calcSemana(getWD(i), saldo).funcCalc.reduce(function (s, f) { return s + f.liquido; }, 0); }

  function faixa() {
    var ct = id('content'), el = id('gj-perg'), p = leu[LOJA] && ABAS[state.tab] ? ler(state.semIdx) : null;
    if (p && !p.pede && state.tab !== 'pool') p = null;
    if (!p || !ct) { if (el) el.remove(); return null; }
    if (!el) { el = document.createElement('div'); el.id = 'gj-perg'; ct.parentNode.insertBefore(el, ct); }
    else if (el.nextSibling !== ct) ct.parentNode.insertBefore(el, ct);
    el.className = p.pede ? 'pede' : '';
    var h = p.pede
      ? '<span><b>' + fmtBRL(p.valor) + ' guardados da ' + rot(p.i - 1) + '.</b> Vai para a equipe ou já foi usado?</span><button type="button" data-gjp="abrir">Responder</button>'
      : '<span>' + fmtBRL(p.valor) + ' da ' + rot(p.i - 1) + ': vai para a equipe' + (p.resp.por ? ' <small>(' + esc(p.resp.por) + ')</small>' : '') + '</span><button type="button" data-gjp="abrir">Mudar</button>';
    if (el.innerHTML !== h) el.innerHTML = h;
    return p;
  }

  function aberta() { var j = id('gj-perg-j'); return !!j && j.classList.contains('on'); }
  function fechar() { var j = id('gj-perg-j'); if (j) j.classList.remove('on'); usando = false; if (ultimoFoco && ultimoFoco.isConnected) ultimoFoco.focus(); ultimoFoco = null; }
  function desenhar() {
    var j = id('gj-perg-j'), i = +j.dataset.i, p = ler(i);
    if (!p || j.dataset.loja !== LOJA) return fechar();
    var h = '<div class="cx" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="gj-perg-t"><h2 id="gj-perg-t">Ficaram ' + fmtBRL(p.valor) + ' guardados</h2>' +
      '<p>Esse dinheiro do pool não foi distribuído na ' + rot(i - 1) + ' (' + esc(CAL[i - 1].header) + '). O que aconteceu com ele?</p>';
    var ate = i === calcSemIdxAtual() ? ' até agora: ' : ': ';
    if (!usando) {
      h += '<button type="button" class="op" data-gjp="equipe"><b>Vai para a equipe</b><span>Soma no rateio da ' + rot(i) + '. Líquido da equipe' + ate + fmtBRL(liquido(i, p.valor)) + '</span></button>' +
        '<button type="button" class="op" data-gjp="usar"><b>Já foi usado</b><span>Restituição ou outra saída. Não entra na comissão. Líquido da equipe' + ate + fmtBRL(liquido(i, 0)) + '</span></button>' +
        '<button type="button" class="op" data-gjp="guardar"><b>Continua guardado</b><span>Abre o Pool: marque NÃO ou digite quanto distribuir nesta semana.</span></button>' +
        '<button type="button" class="nao" data-gjp="fechar">Agora não</button>';
    } else {
      h += '<label>Quanto foi usado?<input id="gj-perg-v" type="text" inputmode="decimal" autocomplete="off" value="' + _valCampo(p.valor) + '"></label>' +
        '<label>Em quê?<input id="gj-perg-m" type="text" autocomplete="off" maxlength="120" placeholder="Ex.: restituição"></label>' +
        '<p class="dica" id="gj-perg-d" role="alert"></p>' +
        '<button type="button" class="ok" data-gjp="gravar">Registrar a saída</button><button type="button" class="nao" data-gjp="voltar">Voltar</button>';
    }
    j.innerHTML = h + '</div>'; dica();
  }
  function dica(erro) {
    var d = id('gj-perg-d'), j = id('gj-perg-j'); if (!d) return;
    var p = ler(+j.dataset.i), v = parseBRL(id('gj-perg-v').value), sobra = p ? p.valor - v : 0;
    d.classList.toggle('er', !!erro);
    d.textContent = erro || (v > 0 && sobra > 0.005 ? 'Os outros ' + fmtBRL(sobra) + ' vão para a equipe.' : '');
  }
  var caixa = document.createElement('div'); caixa.id = 'gj-perg-j'; document.body.appendChild(caixa);
  function abrir(i) {
    var j = caixa;
    ultimoFoco = document.activeElement; usando = false; j.dataset.i = i; j.dataset.loja = LOJA; j.classList.add('on'); desenhar();
    // O foco vai na janela, não numa resposta: destacar uma delas pareceria recomendação.
    var b = j.querySelector('.cx'); if (b) b.focus({ preventScroll: true });
  }
  function resposta(r, valor) { return { r: r, valor: Math.round(valor * 100) / 100, por: usuarioAtual || '', em: new Date().toISOString() }; }
  function gravar(tipo) {
    var j = id('gj-perg-j'), i = +j.dataset.i, p = ler(i);
    if (!p || j.dataset.loja !== LOJA) { fechar(); showToast('O saldo mudou. Confira de novo.'); return; }
    if (tipo === 'equipe') {
      setWD(i, Object.assign({}, getWD(i), { saldoResp: resposta('equipe', p.valor) }), 'Saldo da ' + rot(i - 1) + ' vai para a equipe');
      _logAuditoriaCom('SALDO_PARA_EQUIPE', { semana: rot(i), valor: p.valor });
      fechar(); render(); showToast('✓ ' + fmtBRL(p.valor) + ' vão para a equipe'); return;
    }
    var v = Math.round(parseBRL(id('gj-perg-v').value) * 100) / 100, m = id('gj-perg-m').value.trim();
    if (!(v > 0)) return dica('Digite quanto foi usado.');
    if (v > p.valor + 0.005 || !cabe(i - 1, v)) return dica('O máximo é ' + fmtBRL(p.valor) + ', que é o que ficou guardado.');
    if (m.length < 3) return dica('Escreva em que o dinheiro foi usado.');
    var ant = getWD(i - 1), saidas = getSaidasWD(ant).slice();
    saidas.push({ valor: v, motivo: m, obs: '', data: new Date().toLocaleDateString('pt-BR') });
    setWD(i - 1, Object.assign({}, ant, { saidas: saidas, saldoSaida: saidas.reduce(function (s, x) { return s + num(x.valor); }, 0),
      motivo: saidas.map(function (x) { return x.motivo; }).filter(Boolean).join('; ') }), 'Saída do pool: ' + fmtBRL(v));
    _logAuditoriaCom('CONFIRMAR_SAIDA', { semana: rot(i - 1), valor: v, motivo: m });
    var resta = Math.round((p.valor - v) * 100) / 100;
    if (resta >= MINIMO) setWD(i, Object.assign({}, getWD(i), { saldoResp: resposta('usado', resta) }), 'Resto do saldo da ' + rot(i - 1) + ' vai para a equipe');
    fechar(); render(); showToast('✓ Saída de ' + fmtBRL(v) + ' registrada na ' + rot(i - 1));
  }
  function conferir() {
    var p; try { p = faixa(); } catch (e) { console.warn('pergunta do saldo:', e); return; }
    if (aberta()) { if (!ler(+id('gj-perg-j').dataset.i) || id('gj-perg-j').dataset.loja !== LOJA) fechar(); return; }
    if (!p || !p.pede) return;
    // Abre sozinha uma vez por semana em cada abertura do app, nunca com alguém digitando.
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    var k = 'gn_gj_perg_' + LOJA + '_' + p.i;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e) { return; }
    abrir(p.i);
  }

  var css = document.createElement('style');
  css.textContent =
    '#gj-perg{display:flex;align-items:center;gap:10px;padding:8px 14px;font-size:13px;line-height:1.35;color:var(--txt);background:var(--bg2);border-bottom:1px solid var(--bd);flex-shrink:0}' +
    '#gj-perg>span{flex:1;min-width:0}#gj-perg small{font-size:12px;color:var(--gy)}' +
    '#gj-perg.pede{background:#FEF3C7;color:#713F12;border-bottom-color:#F59E0B}' +
    '#gj-perg button{flex-shrink:0;min-height:40px;padding:0 14px;border-radius:10px;font-size:13px;font-weight:700;font-family:inherit;cursor:pointer;background:none;color:inherit;border:1px solid var(--bd2)}' +
    '#gj-perg.pede button{background:#B45309;border-color:#B45309;color:#fff}' +
    '#gj-perg-j{display:none}#gj-perg-j.on{display:flex;position:fixed;inset:0;z-index:400;background:rgba(0,0,0,.55);align-items:center;justify-content:center;padding:14px}' +
    '#gj-perg-j .cx{background:var(--bg2);color:var(--txt);border:1px solid var(--bd2);border-radius:18px;padding:18px;width:100%;max-width:430px;max-height:100%;overflow-y:auto;box-sizing:border-box;display:grid;gap:10px}' +
    '#gj-perg-j h2{font-size:19px;line-height:1.25;margin:0;font-weight:800}#gj-perg-j p{font-size:14px;line-height:1.45;margin:0}' +
    '#gj-perg-j button{font-family:inherit;cursor:pointer;min-height:46px;border-radius:12px;font-size:15px;font-weight:700}' +
    '#gj-perg-j .op{display:grid;gap:3px;text-align:left;padding:12px 14px;background:var(--bg3);color:var(--txt);border:1px solid var(--bd2)}#gj-perg-j .op b{font-size:15.5px}#gj-perg-j .op span{font-size:13px;font-weight:500;line-height:1.4}' +
    '#gj-perg-j .ok{background:#B45309;color:#fff;border:0}#gj-perg-j .nao{background:none;border:0;color:var(--txt);text-decoration:underline;text-underline-offset:3px}' +
    '#gj-perg-j label{display:grid;gap:5px;font-size:13px;font-weight:700}#gj-perg-j input{font-size:17px;font-weight:600;font-family:inherit;padding:11px 12px;border-radius:10px;border:1px solid var(--bd2);background:var(--bg3);color:var(--txt);width:100%;box-sizing:border-box}' +
    '#gj-perg-j .dica:empty{display:none}#gj-perg-j .dica.er{background:#FEE2E2;color:#7F1D1D;border-radius:10px;padding:9px 12px;font-weight:600}' +
    '#gj-perg-j .cx:focus{outline:none}#gj-perg-j :is(button,input):focus-visible{outline:3px solid #F59E0B;outline-offset:2px}@media print{#gj-perg,#gj-perg-j{display:none!important}}';
  document.head.appendChild(css);

  document.addEventListener('click', function (e) {
    if (e.target.id === 'gj-perg-j') return fechar();
    var b = e.target.closest && e.target.closest('[data-gjp]'); if (!b) return;
    var a = b.dataset.gjp;
    if (a === 'abrir') { var p = ler(state.semIdx); if (p) abrir(p.i); }
    else if (a === 'fechar') fechar();
    else if (a === 'guardar') { fechar(); setTab('pool'); }
    else if (a === 'usar' || a === 'voltar') { usando = a === 'usar'; desenhar(); if (usando && id('gj-perg-m')) id('gj-perg-m').focus(); }
    else gravar(a);
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'gj-perg-v') dica(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && aberta()) fechar(); });

  var desenho = window.render;
  window.render = function () { var r = desenho.apply(this, arguments); if (_revVisto && _revVisto.loja === LOJA) leu[LOJA] = 1; conferir(); return r; };
  window.addEventListener('load', function () { if (window.gnFolha && gnFolha.janela) gnFolha.janela('gj-perg', caixa, aberta, fechar, ligado); });
  window.gnGorjetaPergunta = { ler: ler, cabe: cabe, conferir: conferir };
})();
