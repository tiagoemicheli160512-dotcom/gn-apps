/* 🥩 Alerta diário das carnes (28/12/2026). Pedido do dono: conferir contagem × vendidos dia a dia e "aparecer um alerta, igual o que eu
   envio", porque aba a loja não abre. Prévia aprovada por ele. Dois lados:
   • Loja (gerente e sub; Página Inicial e Check-list): das 11h30 em diante, no máximo um por dia, em tela cheia, com resposta obrigatória.
     NÃO diz quantos quilos deveria ter (a loja copiaria). Falha de rede, de leitura ou de gravação nunca prende a loja.
   • Mestre: Painel › Operação › 🥩 Carnes do dia, com o número, as respostas e a mensagem pronta.
   A conta é a do acompanhamento (gnAcomp.carregar → gnCarnesDiario.dias); aqui só se decide quem passou do limite.
   REGRA.lojasDesde vazio = teste: só o Painel mostra. Ligar nas lojas = pôr a data (com ok do dono).
   Testes: tests/e2e/e2e_carne_alerta.js e tests/sql/alerta_diario_teste.sql. */
(function () {
  'use strict';
  if (window.gnCarneAlerta) return;
  var REGRA = { lojasDesde: null, hora: 11.5, limite: { carne_sol: 5, picanha: 3, carne_seca: 3, camarao: 3 }, cada: 600000, tique: 20000, adiar: 1800000 };
  var CORTES = [['carne_sol', 'Carne de sol'], ['picanha', 'Picanha'], ['carne_seca', 'Carne seca'], ['camarao', 'Camarão']];
  var DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var PEND = 'gn_carne_alerta_pend';
  function agora() { return new Date(); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function mais(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function dm(s) { return s.slice(8, 10) + '/' + s.slice(5, 7); }
  function kg(v) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
  function nomes(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; }
  function nomeDe(k) { return (CORTES.find(function (c) { return c[0] === k; }) || [])[1] || k; }
  function maiuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function hoje() { return iso(agora()); }
  function passouHora() { var d = agora(); return d.getHours() + d.getMinutes() / 60 >= REGRA.hora; }
  // A contagem de segunda fecha a semana ANTERIOR (posição 7); terça a domingo são 1 a 6.
  function posDe(dia) { var p = (new Date(dia + 'T12:00:00').getDay() + 6) % 7; return p || 7; }
  function offDe(dia) {
    var seg = function (s) { return mais(s, -((new Date(s + 'T12:00:00').getDay() + 6) % 7)); };
    return Math.round((new Date(seg(dia) + 'T12:00:00') - new Date(seg(hoje()) + 'T12:00:00')) / 6048e5) - (posDe(dia) === 7 ? 1 : 0);
  }

  /* ── Conta de uma loja num dia (pura). p = gnAcomp.carregar().porLoja[k]; pos 1..7. ──
     tipo de cada corte: ok | falta | chegou | sobra | sem_contagem | sem_dado. */
  function avaliar(p, pos) {
    var itens = CORTES.map(function (c) {
      var k = c[0], g = p && p.carnes && p.carnes[k], lim = REGRA.limite[k], r = { k: k, nome: c[1], tipo: 'ok', dif: null, contado: null, esperado: null, dias: 0, saldo: 0 };
      var x = g && g.dias[pos - 1];
      if (!x || x.contado === null) { r.tipo = 'sem_contagem'; return r; }
      r.contado = x.contado; r.esperado = x.esperado;
      if (x.dif === null) { r.tipo = 'sem_dado'; r.motivo = x.motivo || ''; return r; }
      r.dif = x.dif;
      r.saldo = Math.round(g.dias.slice(0, pos).reduce(function (s, d) { return s + (d.dif || 0); }, 0) * 10) / 10;
      var ant = g.dias[pos - 2], junto = ant && ant.dif !== null ? x.dif + ant.dif : null;
      if (Math.abs(x.dif) <= lim) return r;
      // Ontem saiu do limite e hoje voltou para o lugar: a contagem de ontem é que estava errada.
      if (junto !== null && Math.abs(ant.dif) > lim && ant.dif * x.dif < 0 && Math.abs(junto) <= lim) { r.ajustou = true; return r; }
      // Carne que chegou entre as duas contagens, ou hoje depois de contar: antes de falar em falta, conferir a entrada.
      r.chegou = x.entBruta > 0 || (pos < 7 && (g.entradas || [])[pos] > 0);
      r.tipo = r.chegou ? 'chegou' : x.dif < 0 ? 'falta' : 'sobra';
      if (x.dif < 0) for (var i = pos - 1; i >= 0 && g.dias[i].dif !== null && g.dias[i].dif < -lim; i--) r.dias++;
      return r;
    });
    var de = function (t) { return itens.filter(function (i) { return i.tipo === t; }); };
    var sem = de('sem_contagem'), caso = de('falta').length ? 'falta' : de('chegou').length ? 'chegou' : de('sobra').length ? 'sobra' : null;
    // A contagem de segunda vem do Pedido e tem o seu prazo: segunda não cobra quem ainda não contou.
    if (!caso && sem.length && pos !== 7) caso = 'nao_contou';
    var pouco = itens.filter(function (i) { return i.dif !== null && i.tipo === 'ok' && !i.ajustou && i.saldo < -REGRA.limite[i.k]; });
    return { itens: itens, caso: caso, fora: itens.filter(function (i) { return i.tipo === 'falta' || i.tipo === 'chegou' || i.tipo === 'sobra'; }), sem: pos === 7 ? [] : sem,
      semDado: de('sem_dado'), aosPoucos: pouco, // Topo da lista: a mesma carne faltando 2 dias seguidos, ou faltando hoje com mais de 2 limites somados na semana.
      grave: itens.some(function (i) { return i.dias >= 2 || (i.tipo === 'falta' && i.dif < 0 && pos > 1 && i.saldo < -2 * REGRA.limite[i.k]); }) };
  }
  // Os textos do alerta, sem número nenhum.
  function textos(av) {
    var f = function (t) { return av.itens.filter(function (i) { return i.tipo === t; }).map(function (i) { return i.nome.toLowerCase(); }); };
    var todas = av.fora.map(function (i) { return i.nome.toLowerCase(); }), extra = av.sem.length && av.caso !== 'nao_contou' ? ' Falta contar ' + nomes(av.sem.map(function (i) { return i.nome.toLowerCase(); })) + '.' : '';
    if (av.caso === 'falta') return { t: 'A contagem de ' + nomes(todas) + ' não bateu', m: (f('chegou').length ? 'Confira também se a carne que chegou entrou na contagem.' : 'Não chegou carne entre ontem e hoje.') + ' Conte de novo e responda.' + extra, o: ['Contei errado, aqui está o certo', 'Contei de novo e deu o mesmo número'] };
    if (av.caso === 'chegou') return { t: 'Confira a carne que chegou', m: 'A contagem de ' + nomes(todas) + ' não bateu e houve entrega. Veja se a carne da salga entrou na contagem.' + extra, o: ['Faltou contar carne, aqui está o certo', 'A entrega foi confirmada com o peso errado', 'Contei tudo de novo e está certo'] };
    if (av.caso === 'sobra') return { t: 'A contagem de ' + nomes(todas) + ' deu mais do que era possível', m: 'Pode ser a contagem de ontem, a de hoje ou os vendidos.' + extra, o: ['Contei errado hoje, aqui está o certo', 'A contagem de ontem estava errada', 'Os vendidos de ontem estão errados'] };
    return { t: 'Falta a contagem de carnes de hoje', m: 'O prazo era 11h. Falta contar ' + nomes(av.sem.map(function (i) { return i.nome.toLowerCase(); })) + '.', o: ['Contar agora', 'Não consigo contar agora'] };
  }
  function fechada(dia, k) { return !!(window.gnLojaFechada && window.gnLojaFechada(dia, k)); }
  // Tira da tela da loja o "deveria ter" de hoje: até ela contar e, com o alerta ligado, enquanto passar do limite.
  function esconder(res) {
    var pos = res.vigente ? res.hojeIdx : res.off === -1 && (agora().getDay() === 1) ? 7 : 0; if (!pos) return res;
    Object.keys(res.porLoja).forEach(function (k) {
      CORTES.forEach(function (c) {
        var g = (res.porLoja[k].carnes || {})[c[0]], x = g && g.dias[pos - 1]; if (!x) return;
        var fora = ligado(hoje()) && x.dif !== null && Math.abs(x.dif) > REGRA.limite[c[0]];
        if (x.contado !== null && !fora) return;
        x.motivo = x.contado === null ? 'aparece depois da contagem' : 'aparece amanhã';
        x.status = 'sem_dado'; x.dif = x.esperado = x.baseValor = x.base = null; x.entBruta = x.entLiq = x.vend = 0;
        if (window.gnCarnesDiario) g.resumo = window.gnCarnesDiario.resumo(g.dias);
      });
    });
    return res;
  }
  function ligado(dia) { return !!REGRA.lojasDesde && dia >= REGRA.lojasDesde; }
  function itensMandar(av) { return av.fora.concat(av.sem).map(function (i) { return { k: i.k, tipo: i.tipo, dif: i.dif, contado: i.contado }; }); }

  // ═════════ Loja ═════════
  var L = { chave: '', av: null, opcao: -1, erro: '', enviando: false, feito: '', lidoEm: 0, buscando: false, adiado: 0, visto: '' };
  function quem() {
    var u = null; try { u = JSON.parse(localStorage.getItem('gn_session_v1') || 'null'); } catch (e) {}
    if (!u || Date.now() - (u.ts || 0) > 43200000 || !u.id || !u.nome || !/^(gerente|sub_gerente)$/.test(String(u.cargo).toLowerCase())) return null;
    var l = (window.GN_LOJAS || []).find(function (x) { return x.userKey === u.loja; });
    return l && !l.inativa && l.userKey !== 'MAGLIA' ? { id: u.id, nome: u.nome, k: l.userKey } : null;
  }
  function pend() { try { return JSON.parse(localStorage.getItem(PEND) || 'null'); } catch (e) { return null; } }
  function guardar(x) { try { if (x) localStorage.setItem(PEND, JSON.stringify(x)); else localStorage.removeItem(PEND); } catch (e) {} }
  function mandar(u, a) { return window.gnRpcCracha('gn_alerta_carnes_responder', a, { usuarioId: u.id, nome: u.nome, app: 'carnes:alerta' }); }
  function semRede(r) { return !r || /^(Sem conexão|HTTP|Failed)/.test(String(r.erro || '')); }
  async function subir(u) {
    var x = pend(); if (!x || x.u !== u.id) return;
    if (x.a.p_data < mais(hoje(), -2)) return guardar(null);
    if (!window.gnCrachaDe || !window.gnCrachaDe(u.id)) return;
    var r = null; try { r = await mandar(u, x.a); } catch (e) {}
    if (r && !r.cancelado && !semRede(r)) guardar(null);
  }
  async function respondido(dia, k) {
    var r = await fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_alerta_diario_respondido', { method: 'POST', headers: { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_assunto: 'carnes', p_data: dia, p_loja: k }) });
    if (!r.ok) throw new Error('HTTP ' + r.status); var j = await r.json(); if (typeof j !== 'boolean') throw new Error('resposta'); return j;
  }
  async function preparar() {   // o Check-list não carrega estes arquivos
    var falta = [['gnRodizio', 'gn-rodizio.js'], ['gnCarnesDiario', 'gn-carnes-diario.js'], ['gnChoppControle', 'gn-chopp-controle.js'], ['gnAcomp', 'gn-acompanhamento.js']];
    for (var i = 0; i < falta.length; i++) if (!window[falta[i][0]]) await new Promise(function (ok, erro) { var s = document.createElement('script'); s.src = falta[i][1]; s.onload = ok; s.onerror = erro; document.head.appendChild(s); });
  }
  async function checar() {
    var u = quem(), dia = hoje(), ch = u ? u.id + '|' + u.k + '|' + dia : '';
    if (ch !== L.chave) { L = { chave: ch, av: null, opcao: -1, erro: '', enviando: false, feito: '', lidoEm: 0, buscando: false, adiado: 0, visto: '' }; tirar(); }
    if (!u || L.buscando || L.enviando || document.hidden) return;
    var est = L;
    if (pend()) { est.buscando = true; await subir(u); est.buscando = false; if (est !== L) return; }
    if (!ligado(dia) || !passouHora() || est.feito === dia || Date.now() < est.adiado) return;
    if ((pend() || {}).u === u.id && pend().a.p_data === dia) return;
    if (est.av && document.getElementById('gn-carne-alerta')) return;          // aberta: não troca embaixo do dedo
    if (Date.now() - est.lidoEm < REGRA.cada) { if (est.av) mostrar(u, dia); return; }   // a tela estava ocupada: tenta de novo
    est.buscando = true;
    try {
      if (window.gnLojasFechadasPronto) await window.gnLojasFechadasPronto();
      if (fechada(dia, u.k)) { est.lidoEm = Date.now(); return; }
      if (await respondido(dia, u.k)) { est.feito = dia; return; }
      await preparar();
      var res = await window.gnAcomp.carregar({ off: offDe(dia), lojas: [u.k] }), p = res.porLoja[u.k];
      if (est !== L) return;
      est.lidoEm = Date.now();
      // Leitura que falhou não vira cobrança.
      if (!p || (res.erros || []).some(function (e) { return e === 'carnes' || e === 'vendidos'; })) return;
      var av = avaliar(p, posDe(dia));
      est.av = av.caso ? av : null;
      if (est.av) mostrar(u, dia); else tirar();
    } catch (e) { est.lidoEm = Date.now() - REGRA.cada + 60000; } finally { est.buscando = false; }
  }
  function tirar() { var e = document.getElementById('gn-carne-alerta'); if (e) e.remove(); }
  function ocupada() {
    var a = document.activeElement; if (a && a.matches && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select')) return true;
    // Outra tela por cima (trava, alerta da gestão, janela do app): espera a vez.
    for (var e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); e && e !== document.body && e.nodeType === 1; e = e.parentElement) if (getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().height > innerHeight * 0.6 && !/^(home-screen|app)$/.test(e.id)) return true;
    return false;
  }
  function mostrar(u, dia) {
    if (ocupada()) return;
    css();
    var el = document.createElement('div'); el.id = 'gn-carne-alerta'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Conferência das carnes'); document.body.appendChild(el);
    L.opcao = -1; L.erro = ''; desenhar();
    if (L.visto !== dia && window.gnCrachaDe && window.gnCrachaDe(u.id)) { L.visto = dia; window.gnRpcCracha('gn_alerta_diario_visto', { p_assunto: 'carnes', p_data: dia, p_itens: itensMandar(L.av) }, { usuarioId: u.id, nome: u.nome, app: 'carnes:alerta' }).catch(function () {}); }
  }
  function desenhar() {
    var el = document.getElementById('gn-carne-alerta'), dia = hoje(); if (!el || !L.av) return;
    var x = textos(L.av), nums = L.opcao === 0, alvo = L.av.fora.concat(L.av.sem);
    el.innerHTML = '<div class="cx"><small>Conferência das carnes, ' + DIA[new Date(dia + 'T12:00:00').getDay()] + ' ' + dm(dia) + '</small><b class="t">' + esc(x.t) + '</b><p>' + esc(x.m) + '</p><div class="br"><strong>' + (L.av.caso === 'nao_contou' ? 'O que você vai fazer?' : 'O que aconteceu?') + '</strong>' +
      x.o.map(function (o, i) { return '<button type="button" data-ca="op" data-v="' + i + '" aria-pressed="' + (i === L.opcao) + '">' + esc(o) + '</button>'; }).join('') +
      (nums ? alvo.map(function (i) { return '<label>' + esc(i.nome) + ', em kg<input data-can="' + i.k + '" inputmode="decimal" autocomplete="off"></label>'; }).join('') : L.opcao > 0 ? '<label>Explique em poucas palavras<input data-cat maxlength="300" autocomplete="off"></label>' : '') +
      '<div class="er" role="alert">' + esc(L.erro) + '</div><button type="button" class="ir" data-ca="ir" disabled>Enviar resposta</button>' + (L.falhou ? '<button type="button" class="dp" data-ca="depois">Responder depois</button>' : '') + '</div></div>';
    libera();
  }
  // "27", "27,5" ou "27.5". Dois separadores ("1.234,5") não dá para adivinhar.
  function numero(t) { t = String(t).trim().replace(',', '.'); return /^\d{1,4}(\.\d{1,3})?$/.test(t) ? parseFloat(t) : null; }
  function campos() { return [].slice.call(document.querySelectorAll('#gn-carne-alerta input')); }
  function libera() {
    var b = document.querySelector('#gn-carne-alerta .ir'); if (!b) return;
    b.disabled = L.enviando || L.opcao < 0 || campos().some(function (c) { return c.hasAttribute('data-can') ? numero(c.value) === null : c.value.trim().length < 5; });
    b.textContent = L.enviando ? 'Enviando…' : 'Enviar resposta';
  }
  async function enviar() {
    var u = quem(), dia = hoje(), est = L; if (!u || est.enviando || est.opcao < 0) return;
    var nums = null, txt = null;
    campos().forEach(function (c) { if (c.hasAttribute('data-can')) (nums = nums || {})[c.getAttribute('data-can')] = numero(c.value); else txt = c.value.trim(); });
    var a = { p_data: dia, p_itens: itensMandar(est.av), p_opcao: textos(est.av).o[est.opcao], p_texto: txt, p_numeros: nums };
    est.enviando = true; libera();
    var r = null; try { r = await mandar(u, a); } catch (e) {}
    est.enviando = false; if (est !== L) return;
    if (r && r.cancelado) { est.falhou = true; est.erro = 'Confirme a sua senha para enviar.'; return erroNaTela(); }
    if (r && r.ok) { fechar(dia); if (window.gnCarneAlerta.aoResponder) window.gnCarneAlerta.aoResponder(r.data); return; }
    if (semRede(r)) { guardar({ u: u.id, a: a }); return fechar(dia); }        // sobe quando a internet voltar
    est.falhou = true; est.erro = r.erro; erroNaTela();
  }
  // Sem redesenhar: o que foi digitado fica.
  function erroNaTela() {
    var e = document.querySelector('#gn-carne-alerta .er'), b = document.querySelector('#gn-carne-alerta .ir'); if (!e) return; e.textContent = L.erro;
    if (!document.querySelector('#gn-carne-alerta .dp')) b.insertAdjacentHTML('afterend', '<button type="button" class="dp" data-ca="depois">Responder depois</button>'); libera();
  }
  function fechar(dia) { L.feito = dia; L.av = null; tirar(); }
  document.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('#gn-carne-alerta')) libera(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#gn-carne-alerta [data-ca]'); if (!b) return; var a = b.dataset.ca;
    if (a === 'op' && !L.enviando) { if (+b.dataset.v !== L.opcao) { L.opcao = +b.dataset.v; L.erro = ''; desenhar(); } } else if (a === 'ir') enviar(); else if (a === 'depois') { L.adiado = Date.now() + REGRA.adiar; L.av = null; L.lidoEm = 0; tirar(); }
  });

  // ═════════ Painel (mestre) ═════════
  var ctx = null, P = novo();
  function novo() { return { off: null, pos: 0, res: {}, resp: [], carregando: false, erro: '', senha: false, copiado: '', manual: '', aberto: {}, em: 0 }; }
  function limitePos(off) { var d = hoje(), h = posDe(d); return off < (h === 7 ? -1 : 0) ? 7 : h; }
  async function carregarPainel(senha) {
    var est = P, off = P.off; est.carregando = true; est.erro = ''; ctx.redesenhar();
    try {
      await preparar();
      var res = await window.gnAcomp.carregar({ off: off }); if (est !== P) return;
      if ((res.erros || []).some(function (e) { return e === 'carnes' || e === 'vendidos'; })) throw new Error('leitura');
      est.res[off] = res; est.em = Date.now();
      if (REGRA.lojasDesde) {
        var q = ctx.quem() || {}, a = { p_assunto: 'carnes', p_de: res.iniISO, p_ate: mais(res.iniISO, 7) };
        var r = senha ? await window.gnRpcCracha('gn_alerta_diario_listar', a, { usuarioId: q.id, nome: q.nome, app: 'gn-home:carnes' }) : await ctx.rpcSilencioso('gn_alerta_diario_listar', a);
        if (est !== P) return;
        est.senha = !!(r && r.semCracha); if (r && r.ok && Array.isArray(r.data)) est.resp = r.data; else if (!est.senha) est.erro = 'As respostas das lojas não carregaram.';
      }
    } catch (e) { if (est !== P) return; est.erro = 'Não deu para carregar as carnes agora.'; }
    est.carregando = false; ctx.redesenhar();
  }
  function lojasDoDia(res, pos) {
    var dia = mais(res.iniISO, pos), prazo = dia === hoje() && !passouHora();
    var inativa = function (k) { return (window.GN_LOJAS || []).some(function (l) { return l.inativa && window.gnAcomp.norm(l.userKey) === k; }); };
    return Object.keys(res.porLoja).filter(function (k) { return !fechada(dia, k) && !inativa(k); }).map(function (k) {
      var av = avaliar(res.porLoja[k], pos), r = P.resp.find(function (x) { return x.loja === k && x.data === dia; });
      if (av.caso === 'nao_contou' && prazo) av.caso = null;
      // Ainda sem contagem e sem cobrança (antes das 11h30, ou segunda): não é "dentro do limite".
      if (!av.caso && av.itens.some(function (i) { return i.tipo === 'sem_contagem'; })) av.noPrazo = true;
      return { k: k, nome: res.porLoja[k].nome, av: av, r: r, dia: dia };
    });
  }
  function selo(l) {
    if (l.r && l.r.respondido_em) return l.r.numeros ? (l.av.caso ? ['Recontou, ainda não bate', 'a'] : ['Recontou', 'g']) : ['Respondeu', 'a'];
    if (!l.av.caso) return l.av.aosPoucos.length ? ['Perdendo aos poucos', 'a'] : l.av.semDado.length === 4 ? ['Sem os vendidos', 'n'] : ['Dentro do limite', 'g'];
    if (ligado(l.dia)) return l.r ? ['Viu, não respondeu', 'r'] : ['Sem resposta', 'r'];
    return l.av.caso === 'nao_contou' ? ['Não contou', 'r'] : l.av.caso === 'falta' ? ['Faltou', 'r'] : l.av.caso === 'chegou' ? ['Conferir entrega', 'a'] : ['Sobrou', 'a'];
  }
  function linhaItem(i) {
    var o = i.dif < 0 ? 'faltam ' : 'sobram ';
    return '<li><b>' + esc(i.nome) + ':</b> ' + o + kg(Math.abs(i.dif)) + ' kg <small>(contou ' + kg(i.contado) + ', deveria ter ' + kg(i.esperado) + (i.chegou ? '; chegou carne' : '') + ')</small>' +
      (i.dias >= 2 ? '<span class="q">Faltando pelo ' + i.dias + 'º dia seguido</span>' : '') + (i.saldo < -REGRA.limite[i.k] && i.dif < 0 ? '<small class="s">Na semana: −' + kg(-i.saldo) + ' kg</small>' : '') + '</li>';
  }
  function peso(l) { return (l.av.grave ? 1000 : 0) + (l.av.caso === 'falta' ? 500 : l.av.caso === 'nao_contou' ? 400 : l.av.caso ? 300 : l.av.aosPoucos.length ? 100 : 0) + Math.min(99, l.av.fora.reduce(function (s, i) { return s + Math.abs(i.dif); }, 0)) - (l.r && l.r.respondido_em ? 250 : 0); }
  function mensagem(l) {
    var x = textos(l.av); return '🥩 *Conferência das carnes — ' + l.nome + '*\n' + maiuscula(DIA[new Date(l.dia + 'T12:00:00').getDay()]) + ', ' + dm(l.dia) + '\n\n' + x.t + '.\n' + x.m + '\n\nMe respondam por aqui o que aconteceu, por favor.';
  }
  function html(c) {
    ctx = c; css();
    var q = ctx.quem() || {}; if (P.dono !== q.id) { P = novo(); P.dono = q.id; }
    if (String(q.cargo || '').toLowerCase() !== 'mestre') return '<div class="ca"><div class="ca-c">Só o mestre vê esta tela.</div></div>';
    if (P.off === null) { P.off = posDe(hoje()) === 7 ? -1 : 0; P.pos = posDe(hoje()); }
    var res = P.res[P.off]; if (!P.carregando && !P.erro && (!res || Date.now() - P.em > 300000)) { P.carregando = true; setTimeout(function () { carregarPainel(); }, 0); }
    var h = '<div class="ca">' + (REGRA.lojasDesde ? '' : '<div class="ca-c av"><b>Em teste: só você vê.</b><p>As lojas ainda não recebem o alerta. Confira se os avisos estão justos; depois a gente liga.</p></div>');
    if (P.erro) h += '<div class="ca-c r" role="alert"><b>' + esc(P.erro) + '</b><button type="button" class="ca-b" data-cp="denovo">Tentar de novo</button></div>';
    if (!res) return h + (P.erro ? '' : '<div class="ca-c">Carregando…</div>') + '</div>';
    var ate = limitePos(P.off), base = posDe(hoje()) === 7 ? -1 : 0, todas = [];
    h += '<div class="ca-sm"><button type="button" data-cp="sem" data-v="' + base + '" aria-pressed="' + (P.off === base) + '">Esta semana</button><button type="button" data-cp="sem" data-v="' + (base - 1) + '" aria-pressed="' + (P.off === base - 1) + '">Semana passada</button></div><div class="ca-ds">';
    for (var i = 1; i <= 7; i++) {
      var d = mais(res.iniISO, i), tem = i <= ate, ls = tem ? lojasDoDia(res, i) : [], nf = ls.filter(function (l) { return l.av.caso; }).length; todas[i] = ls;
      h += '<button type="button" data-cp="dia" data-v="' + i + '" aria-pressed="' + (i === P.pos) + '"' + (tem && ls.length ? '' : ' disabled') + '><small>' + DIA[i % 7 === 0 ? 1 : (i + 1) % 7].slice(0, 3) + '</small>' + d.slice(8) + '<i>' + (!tem ? '·' : !ls.length ? 'fechado' : nf ? nf + (nf === 1 ? ' loja' : ' lojas') : ls.some(function (l) { return l.av.noPrazo; }) ? '…' : '✓') + '</i></button>';
    }
    h += '</div>';
    var l = (todas[P.pos] || []).slice().sort(function (a, b) { return peso(b) - peso(a); }), fora = l.filter(function (x) { return x.av.caso; }), resto = l.filter(function (x) { return !x.av.caso && !x.av.noPrazo && !x.av.aosPoucos.length && !(x.r && x.r.respondido_em) && x.av.semDado.length < 4; });
    var dia = mais(res.iniISO, P.pos), semR = fora.filter(function (x) { return !(x.r && x.r.respondido_em); }).length;
    h += '<div class="ca-n"><div><b>' + l.length + '</b>lojas</div><div><b>' + fora.length + '</b>fora do limite</div>' + (ligado(dia) ? '<div><b>' + semR + '</b>sem resposta</div>' : '<div><b>' + l.filter(function (x) { return x.av.grave; }).length + '</b>repetindo</div>') + '</div>';
    if (dia === hoje() && !passouHora()) h += '<p class="ca-s">A conferência de hoje fecha às 11h30, depois do prazo da contagem e dos vendidos de ontem. Até lá é parcial.</p>';
    if (P.senha) h += '<button type="button" class="ca-b" data-cp="senha">Confirmar senha para ver as respostas</button>';
    var espera = l.filter(function (x) { return x.av.noPrazo && !(x.r && x.r.respondido_em); });
    l.filter(function (x) { return resto.indexOf(x) < 0 && espera.indexOf(x) < 0; }).forEach(function (x) {
      var s = selo(x), av = x.av, r = x.r;
      h += '<div class="ca-c ' + (av.grave ? 'r' : '') + '" data-loja="' + esc(x.k) + '"><div class="ca-h"><b>' + esc(x.nome) + '</b><span class="' + s[1] + '">' + s[0] + '</span></div>' +
        (av.fora.length ? '<ul>' + av.fora.map(linhaItem).join('') + '</ul>' : '') + (av.sem.length && !av.noPrazo ? '<p>Sem contagem: ' + nomes(av.sem.map(function (i) { return i.nome.toLowerCase(); })) + '.</p>' : '') +
        (!av.fora.length && av.aosPoucos.length ? '<ul>' + av.aosPoucos.map(function (i) { return '<li><b>' + esc(i.nome) + ':</b> hoje está no limite, mas faltam ' + kg(-i.saldo) + ' kg somando a semana</li>'; }).join('') + '</ul>' : '') +
        (av.semDado.length ? '<p>Sem conferir ' + nomes(av.semDado.map(function (i) { return i.nome.toLowerCase(); })) + ': ' + esc(av.semDado[0].motivo) + '.</p>' : '') +
        (r && r.respondido_em ? '<p class="rp"><b>' + esc(r.respondido_por) + ':</b> ' + esc(r.opcao) + (r.texto ? ' — "' + esc(r.texto) + '"' : '') + (r.numeros ? '. ' + Object.keys(r.numeros).map(function (k) { var a = (r.antes || {})[k]; return esc(nomeDe(k)) + ': ' + (a == null || a === '' || !r.aplicado ? '' : 'era ' + esc(kg(String(a).replace(',', '.'))) + ', ') + (r.aplicado ? 'recontou ' : 'informou ') + kg(r.numeros[k]) + ' kg'; }).join('; ') + (r.aplicado ? '' : '. A contagem de segunda só o mestre corrige') : '') + '.</p>' : '') +
        (av.caso ? '<button type="button" class="ca-b" data-cp="copia" data-v="' + esc(x.k) + '">' + (P.copiado === x.k + dia ? 'Mensagem copiada ✓' : 'Copiar mensagem') + '</button>' + (P.manual === x.k + dia ? '<textarea readonly rows="7" aria-label="Mensagem para copiar">' + esc(mensagem(x)) + '</textarea>' : '') : '') + '</div>';
    });
    var grupo = function (ls, cor, rot) { return ls.length ? '<div class="ca-c"><div class="ca-h"><b>' + (ls.length === 1 ? '1 loja' : ls.length + ' lojas') + '</b><span class="' + cor + '">' + rot + '</span></div><p>' + esc(nomes(ls.map(function (x) { return x.nome; }))) + '.</p></div>' : ''; };
    h += grupo(resto, 'g', 'Dentro do limite') + grupo(espera, 'n', 'Ainda sem contagem');
    return h + '<p class="ca-s">Contagem de ontem, mais o que chegou (sem a salga), menos os vendidos, contra a contagem do dia. Limite: 5 kg na carne de sol e 3 kg nas outras. Quando ontem saiu do limite e hoje voltou, não avisa de novo.</p></div>';
  }
  async function copiar(k) {
    var x = lojasDoDia(P.res[P.off], P.pos).find(function (l) { return l.k === k; }), ch = k + x.dia, foi = false;
    try { await navigator.clipboard.writeText(mensagem(x)); foi = true; } catch (e) {}
    P.copiado = foi ? ch : ''; P.manual = foi ? '' : ch; ctx.redesenhar();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ca [data-cp]'); if (!b || !ctx) return; var a = b.dataset.cp, v = b.dataset.v;
    if (a === 'dia') { P.pos = +v; P.copiado = P.manual = ''; ctx.redesenhar(); } else if (a === 'copia') copiar(v); else if (a === 'denovo') carregarPainel(); else if (a === 'senha') carregarPainel(true);
    else if (a === 'sem' && +v !== P.off) { P.off = +v; P.pos = limitePos(P.off); P.erro = ''; P.copiado = P.manual = ''; if (P.res[P.off] && !REGRA.lojasDesde) ctx.redesenhar(); else carregarPainel(); }
  });

  function css() {
    if (document.getElementById('gn-carne-alerta-css')) return;
    var st = document.createElement('style'); st.id = 'gn-carne-alerta-css';
    st.textContent = '\
#gn-carne-alerta{position:fixed;inset:0;z-index:99990;background:rgba(69,10,10,.95);border:8px solid #ef4444;box-sizing:border-box;padding:16px 10px;overflow-y:auto;overscroll-behavior:contain;display:flex;font-size:16px;line-height:1.45}#gn-carne-alerta *{box-sizing:border-box}\
#gn-carne-alerta .cx{margin:auto;width:100%;max-width:440px;background:#b91c1c;color:#fff;border-radius:16px;padding:16px}#gn-carne-alerta small{font-size:13px}#gn-carne-alerta .t{display:block;font-size:19px;line-height:1.2;margin:3px 0 6px}#gn-carne-alerta p{margin:0 0 12px}\
#gn-carne-alerta .br{background:#fff;color:#1c1917;border-radius:12px;padding:12px}#gn-carne-alerta button{display:block;width:100%;min-height:48px;margin-top:8px;border:1px solid #a8a29e;border-radius:12px;background:#fff;color:#1c1917;font:700 15px inherit;font-family:inherit;text-align:left;padding:8px 12px;cursor:pointer}\
#gn-carne-alerta [aria-pressed=true]{background:#fee2e2;border-color:#b91c1c}#gn-carne-alerta label{display:block;font-weight:700;font-size:14px;margin-top:10px}#gn-carne-alerta input{display:block;width:100%;min-height:46px;font-size:16px;font-family:inherit;border:1px solid #78716c;border-radius:10px;padding:8px 10px;background:#fff;color:#1c1917;margin-top:4px}\
#gn-carne-alerta .er{color:#b91c1c;font-weight:700;font-size:14px;margin-top:8px}#gn-carne-alerta .er:empty{display:none}#gn-carne-alerta .ir{background:#1c1917;color:#fff;border:0;text-align:center;font-weight:800;font-size:16px;margin-top:12px}#gn-carne-alerta .ir:disabled{opacity:.45;cursor:not-allowed}#gn-carne-alerta .dp{text-align:center;border:0;text-decoration:underline}\
.ca{color:var(--t1);font-size:14px;line-height:1.4}.ca *{box-sizing:border-box}.ca p{margin:8px 0 0}.ca .ca-s{color:var(--t2);margin:10px 2px}.ca small{font-size:13px;color:var(--t2)}\
.ca-c{background:var(--s2);border:1px solid var(--b2);border-radius:16px;padding:14px;margin-top:10px}.ca-c.r{border-left:5px solid #dc2626}.ca-c.av{background:color-mix(in srgb,#f59e0b 16%,var(--s2))}.ca ul{list-style:none;margin:8px 0 0;padding:0}.ca li+li{margin-top:8px}.ca .q,.ca .s{display:block}.ca .q{color:var(--txt-red);font-weight:800}\
.ca-h{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:16px}.ca-h span{flex:none;border-radius:999px;padding:3px 11px;font-size:13px;font-weight:800;background:var(--fill-sutil)}.ca-h .r{background:color-mix(in srgb,#ef4444 20%,var(--s2))}.ca-h .a{background:color-mix(in srgb,#f59e0b 24%,var(--s2))}.ca-h .g{background:color-mix(in srgb,#16a34a 20%,var(--s2))}\
.ca .rp{background:var(--fill-sutil);border-radius:10px;padding:8px 10px;overflow-wrap:anywhere}.ca-n{display:flex;gap:22px;margin:14px 2px 4px}.ca-n div{color:var(--t2);font-size:13px}.ca-n b{display:block;font-size:28px;line-height:1.1;color:var(--t1)}\
.ca button{min-height:44px;border:1px solid var(--b2);border-radius:12px;background:var(--s1);color:var(--t1);font-weight:800;font-size:14px;font-family:inherit;cursor:pointer}.ca .ca-b{display:block;width:100%;margin-top:10px;border-radius:999px}.ca button[aria-pressed=true]{background:var(--t1);color:var(--s2);border-color:var(--t1)}.ca button:disabled{opacity:.5;cursor:default}\
.ca-sm{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.ca-ds{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:8px}.ca-ds button{padding:6px 0;font-size:16px;line-height:1.25;min-width:0}.ca-ds small,.ca-ds i{display:block;font-style:normal;font-size:11.5px;font-weight:600;color:inherit}.ca-ds i{white-space:nowrap;overflow:hidden}\
.ca textarea{width:100%;margin-top:8px;border-radius:12px;border:1.5px solid var(--b2);background:var(--s1);color:var(--t1);padding:8px 12px;font-size:16px;font-family:inherit;line-height:1.4}.ca button:focus-visible,#gn-carne-alerta :focus-visible{outline:3px solid #2563eb;outline-offset:2px}';
    document.head.appendChild(st);
  }
  window.gnCarneAlerta = { REGRA: REGRA, avaliar: avaliar, textos: textos, esconder: esconder, posDe: posDe, offDe: offDe, checar: checar, html: html, mensagem: mensagem, _zerar: function () { P = novo(); L.chave = '?'; } };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checar(); });
  window.addEventListener('online', function () { checar(); });
  setInterval(function () { checar(); }, REGRA.tique);
})();
