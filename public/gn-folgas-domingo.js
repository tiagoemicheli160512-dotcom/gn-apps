// ─── FOLGAS DA PRÓXIMA SEMANA — CONFERÊNCIA OBRIGATÓRIA DE DOMINGO (23/12/2026) ───────────
// Pedido do dono: "quando chegar domingo de manhã, ele já vai abrir esse card para poder fazer a
// confirmação dessas folgas na próxima semana. E ele fica como obrigatório, como se fosse uma
// trava." E, ao aprovar a prévia: "a gente precisa ser bem explícito, mostrando para eles o qual
// eles vão precisar trocar [...] precisa obrigatoriamente passar a folga da semana para o domingo".
//
// Por que existe: sem efetivar o 5x2, a semana nova copia as folgas da anterior e o domingo de
// cada um sai errado; com troca não lançada, a gerência fica travada na abertura pela folga velha.
//
// ── COMO FUNCIONA ──
//  · Domingo a partir das 5h (antes disso ainda é o fechamento do sábado), gerente/sub de loja que
//    opera têm que confirmar as folgas da semana seguinte. Vale até alguém confirmar (segunda
//    inclusive). UMA confirmação libera a gerência inteira da loja.
//  · A tela abre dentro do Check-list, que é a porta (gnTravasPortas.folgas); os outros apps ficam
//    cobertos com um botão que leva pra lá. O Caixa não trava gerente/sub (gnCaixaLivreDeTravas).
//  · Quem precisa trocar aparece um a um: "TIRAR a folga de qua 30/12 → PASSAR para dom 03/01", com
//    o motivo. Só confirma quando todas as trocas obrigatórias estão feitas.
//  · Confirma quem abrir a loja, gerente ou sub, com a própria senha (decisão do dono).
//  · Estreia: a semana de 28/12/2026 só avisa ("Deixar para depois"); trava da de 04/01/2027 em
//    diante, ou seja, a partir do domingo 03/01/2027.
//
// ── ONDE FICA GRAVADO ──
// As folgas, na semana da Escala (gn_comissoes.all_data[idx]). A confirmação, na chave de topo
// all_data.folgas_conf[idx] = {em, por, cargo, trocas}. NÃO pode morar dentro da semana: o mergeWD
// do Gorjetas remonta a semana só com os campos dele e apagaria. Chave de topo não numérica ele
// devolve como veio do servidor (o mesmo motivo do ferias_geral).
//
// ── AS REGRAS DO DOMINGO (as mesmas do Simulador 5x2) ──
//  · mulher: não trabalha dois domingos seguidos; homem: um domingo a cada 4 semanas;
//  · loja que nunca revezou começa em DUAS TURMAS (decisão do dono): no máximo metade das mulheres
//    e 1/4 dos homens no mesmo domingo, e nunca mais de metade de um setor. Quem ficou pra próxima
//    turma aparece na lista com a data, e vem primeiro no domingo seguinte;
//  · 2 folgas; no máximo 6 dias seguidos (o limite da lei), contando os que vêm da semana atual.
//    A proposta procura até 5 (recomendação da Abrasel; dono, 24/12/2026): com exatamente 6 a tela
//    só SUGERE a troca, e dá pra confirmar sem mexer; nunca um dia sem
//    ninguém da gerência (gerente + sub são um grupo só).
//  · Quem já está certo não é mexido. Domingo marcado pelo revezamento efetivado (rev5x2) vale.
//  · Fora da conta: os mesmos de _equipeSemDuasFolgas (horista, jovem aprendiz, férias, afastamento, NT…).
//
// ── TROCA DE DOMINGO AUTORIZADA (27/12/2026) ──
// Pedido do dono: uma funcionária precisou trocar o domingo com outra por problema pessoal e a tela
// barrava ("cai no problema de ela passar dos 15 dias"). "Outra pessoa do setor folga neste domingo"
// só aceita quem também está na fila; quem folgou no domingo passado não está. Agora supervisor ou
// mestre autoriza com senha e motivo (plano.exc). Fica em folgas_conf[idx].excecoes e na auditoria
// TROCA_DOMINGO_AUTORIZADA. Só o domingo é liberado: 2 folgas, 6 dias seguidos e gerência continuam.
// Quem trabalhou com autorização folga no domingo seguinte sem falta, e não dá pra autorizar de novo.
// "Daqui para frente" troca a turma do revezamento (rev5x2.ini - 1) nesta semana e nas já criadas.
//
// ── TIROU O DOMINGO SEM SENHA: PEDE O MOTIVO, NÃO TRAVA (27/12/2026) ──
// Ok do dono. Tirar a folga do domingo pela Equipe ou por "Mudar os dias" passava sem deixar rastro. Quando a
// pessoa fica acima do limite (mulher 2 domingos seguidos, homem 4), o app avisa e pergunta o motivo. Nunca
// impede: sem resposta fica "Não informado". Auditoria DOMINGO_SEM_FOLGA (Histórico › Auditoria).
//
// Falha aberto: sem sessão, sem rede, qualquer dúvida → passa.
(function () {
  'use strict';

  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';

  var AVISO_SEMANA = '2026-12-28';   // só avisa (domingo 27/12 e segunda 28/12)
  var TRAVA_DESDE = '2027-01-04';    // primeira semana que trava (domingo 03/01/2027)
  var HORA_INICIO = 5;               // o dia da loja vira às 5h
  var CARGOS = ['gerente', 'sub_gerente', 'subgerente'];
  var CARGOS_LIBERAM = ['supervisor', 'mestre'];
  var LOJAS_FORA = ['MAGLIA'];
  var DOM = 6, FOLGAS = 2, MAX_SEGUIDOS = 6, IDEAL_SEGUIDOS = 5;
  var DIA_CURTO = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  var FRACOS = [1, 0, 2, 3, 4, 5];   // terça primeiro: a ordem do dia mais fraco pro mais forte
  var PRESENCA = ['PRESENTE', 'HORISTA', 'JOVEM APRENDIZ', 'MEIO TURNO'];
  var DESCANSO = ['FOLGA', 'FÉRIAS', 'AFASTAMENTO', 'ATESTADO', 'NÃO TRABALHADO', 'BANCO DE HORAS', 'SUSPENSÃO'];
  var OK_KEY = 'gn_folgas_ok', DEPOIS_KEY = 'gn_folgas_depois', LIB_KEY = 'gn_folgas_liberacao', RASC_KEY = 'gn_folgas_rascunho';

  function _log(ctx, e) { try { if (window.gnLogError) window.gnLogError(ctx, e); else console.error('[GN:' + ctx + ']', e); } catch (_) {} }
  function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function _norm(s) { return String(s || '').trim().replace(/\s+/g, ' ').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function _iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function _mais(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return _iso(d); }
  function _dm(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }
  function _igual(a, b) { return a.length === b.length && a.every(function (x, i) { return x === b[i]; }); }
  function _ord(a) { return a.slice().sort(function (x, y) { return x - y; }); }
  function _ls(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } }
  function _lsPor(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }

  // ═══ A REGRA (pura, testável) ═════════════════════════════════════════════════════════

  // Qual semana está sendo cobrada agora: {seg, idx, modo:'aviso'|'trava', passados, hoje}.
  // `passados` = quantos dias da semana cobrada já passaram (só quando ela já começou).
  function alvo(agora) {
    var d = new Date((agora || new Date()).getTime() - HORA_INICIO * 3600000);
    var dia = (d.getDay() + 6) % 7, hoje = _iso(d);
    var seg = _mais(hoje, dia === DOM ? 1 : -dia);
    var modo = seg >= TRAVA_DESDE ? 'trava' : (seg === AVISO_SEMANA && (dia === DOM || dia === 0)) ? 'aviso' : null;
    if (!modo) return null;
    var idx = window.gnEscalaAcesso && window.gnEscalaAcesso._semIdx ? window.gnEscalaAcesso._semIdx(new Date(seg + 'T12:00:00')) : null;
    if (idx === null || idx === undefined) return null;
    return { seg: seg, idx: idx, modo: modo, passados: dia === DOM ? 0 : dia, hoje: hoje };
  }

  function _mesmaPessoa(a, b) {
    if (!a || !b || !a.nome || !b.nome) return false;
    var x = _norm(a.nome), y = _norm(b.nome);
    return x === y || (a._nomesAnteriores || []).some(function (n) { return _norm(n) === y; }) ||
      (b._nomesAnteriores || []).some(function (n) { return _norm(n) === x; });
  }
  function _folgasDe(dias) { var o = []; for (var d = 0; d < 7; d++) if (dias[d] === 'FOLGA') o.push(d); return o; }
  // Dias de trabalho seguidos com que a pessoa chega na segunda.
  function _chega(ant) {
    var n = 0;
    for (var s = 0; s < ant.length; s++) {
      if (!ant[s]) return n;
      for (var d = 6; d >= 0; d--) { if (DESCANSO.indexOf(ant[s][d]) >= 0) return n; n++; }
    }
    return n;
  }
  function maiorSequencia(p, folgas) {
    var c = p.chega, m = 0;
    for (var d = 0; d < 7; d++) { if (folgas.indexOf(d) >= 0 || p.descansa.indexOf(d) >= 0) c = 0; else { c++; if (c > m) m = c; } }
    return m;
  }

  // Lê a semana cobrada e as anteriores e devolve as pessoas, com o que a regra precisa saber.
  // `getWD(allData, idx)` é o getComissoesWD do Check-list (herança, revezamento, cadastro).
  function montar(allData, al, getWD) {
    var wd = getWD(allData, al.idx);
    var antes = [1, 2, 3, 4].map(function (q) {
      var s = allData[String(al.idx - q)];
      if (!(s && Array.isArray(s.funcs) && s.funcs.some(function (f) { return f && f.nome; }))) s = q === 1 && al.idx > 0 ? getWD(allData, al.idx - 1) : null;
      return s ? s.funcs : null;
    });
    var pessoas = [], excAnt = (((allData.folgas_conf || {})[String(al.idx - 1)] || {}).excecoes) || [];
    (wd.funcs || []).forEach(function (f, k) {
      if (!f || !f.nome || !String(f.nome).trim() || f.arquivado || f.encerramento_solicitado || f.encerramento_data) return;
      var dias = (f.dias || []).slice(); while (dias.length < 7) dias.push('PRESENTE');
      dias = dias.map(function (x) { return x || 'PRESENTE'; });
      var ant = antes.map(function (fs) {
        var a = (fs || []).filter(function (g) { return g && g.nome && !g.arquivado && _mesmaPessoa(g, f); });
        return a.length === 1 && Array.isArray(a[0].dias) && a[0].dias.length === 7 ? a[0].dias.map(function (x) { return x || 'PRESENTE'; }) : null;
      });
      // Domingos trabalhados em seguida, do mais recente pra trás; para no descanso ou no que não se sabe.
      var trab = 0; while (trab < ant.length && ant[trab] && DESCANSO.indexOf(ant[trab][DOM]) < 0) trab++;
      var limpa = Object.assign({}, f, { dias: dias.map(function (x) { return x === 'FOLGA' ? 'PRESENTE' : x; }) });
      var naConta = window.gnEscalaAcesso._equipeSemDuasFolgas({ funcs: [limpa] }, al.seg).length > 0;
      var setor = String(f.setor || '').trim();
      pessoas.push({
        k: k, nome: String(f.nome).trim().replace(/\s+/g, ' '), setor: setor, sexo: /^[FM]$/i.test(f.sexo || '') ? String(f.sexo).toUpperCase() : '',
        gerencia: /gerente/i.test(setor), estoque: /estoque|estoquista/i.test(setor), rev: !!(f.rev5x2 && Array.isArray(f.rev5x2.seq) && f.rev5x2.seq.length),
        fora: !naConta, dias: dias, base: _folgasDe(dias),
        livres: [0, 1, 2, 3, 4, 5, 6].filter(function (d) { return d >= al.passados && (dias[d] === 'FOLGA' || PRESENCA.indexOf(dias[d]) >= 0); }),
        descansa: [0, 1, 2, 3, 4, 5, 6].filter(function (d) { return dias[d] !== 'FOLGA' && DESCANSO.indexOf(dias[d]) >= 0; }),
        ant: ant, chega: _chega(ant), domSeguidos: trab,
        folgouUltimo: !!(ant[0] && ant[0][DOM] === 'FOLGA'),
        // Trabalhou o último domingo com autorização: neste folga sem falta. `alterna` = domingo sim, domingo não.
        excAnt: trab > 0 && excAnt.some(function (x) { return _mesmaPessoa({ nome: x.nome }, f); }), alterna: _alterna(f)
      });
    });
    return pessoas;
  }

  function _alterna(f) {
    var s = f && f.rev5x2 && f.rev5x2.seq; if (!Array.isArray(s) || s.length < 2) return false;
    return s.every(function (x, i) { return i === 0 || ((x || []).indexOf(DOM) >= 0) !== ((s[i - 1] || []).indexOf(DOM) >= 0); });
  }
  function _grupo(p) { return p.gerencia ? 'Gerência' : (p.setor || '#' + p.k); }
  // Todas as escolhas possíveis de folgas da pessoa (o dia que já passou fica como foi).
  function _candidatas(p, exigeDom, semDom, evita) {
    var fixas = p.base.filter(function (d) { return p.livres.indexOf(d) < 0; }), out = [];
    var livres = p.livres.filter(function (d) { return !(semDom && d === DOM) && !(evita && evita.indexOf(d) >= 0); });
    var falta = Math.min(p.livres.length, Math.max(0, FOLGAS - fixas.length));
    (function rec(i, esc) {
      if (esc.length === falta) { var f = _ord(fixas.concat(esc)); if (!exigeDom || f.indexOf(DOM) >= 0) out.push(f); return; }
      for (var j = i; j < livres.length; j++) rec(j + 1, esc.concat(livres[j]));
    })(0, []);
    return out;
  }

  // O plano: quem precisa trocar, por quê, e a troca proposta.
  function propor(pessoas) {
    var conta = pessoas.filter(function (p) { return !p.fora && !p.estoque; }), todos = pessoas.filter(function (p) { return !p.fora; });
    var grupos = {}; todos.forEach(function (p) { (grupos[_grupo(p)] = grupos[_grupo(p)] || []).push(p); });
    var domG = {};
    var poeDom = function (p) { var g = _grupo(p); domG[g] = (domG[g] || 0) + 1; };
    var cabeNoSetor = function (p) { var g = _grupo(p); return (domG[g] || 0) < Math.max(1, Math.floor(grupos[g].length / 2)); };
    var temDom = function (p) { return p.base.indexOf(DOM) >= 0; }, domLivre = function (p) { return p.livres.indexOf(DOM) >= 0; };
    // Herança pura (sem revezamento) repete o domingo de quem ACABOU de folgar: volta a trabalhar.
    var volta = conta.filter(function (p) { return temDom(p) && !p.rev && p.folgouUltimo && domLivre(p) && p.sexo && _candidatas(p, false, true).length > 0; });
    var fica = conta.filter(function (p) { return temDom(p) && volta.indexOf(p) < 0; });
    fica.forEach(poeDom); todos.filter(function (p) { return p.estoque && temDom(p); }).forEach(poeDom);
    var obrig = [], adiadas = [];
    // Compensação da troca autorizada na semana passada: não espera vaga nem segunda turma.
    var comp = conta.filter(function (p) { return p.excAnt && !temDom(p) && _candidatas(p, true).length > 0; });
    comp.forEach(function (p) { obrig.push(p.k); poeDom(p); });
    [['F', 1, 2], ['M', 3, 4]].forEach(function (r) {
      var doSexo = conta.filter(function (p) { return p.sexo === r[0]; });
      var devem = doSexo.filter(function (p) { return p.domSeguidos >= r[1] && comp.indexOf(p) < 0 && !temDom(p) && _candidatas(p, true).length > 0; });
      // Mulher: metade de cada vez, contando só quem deve. Homem: um quarto da equipe por domingo.
      var vagas = Math.ceil(doSexo.length / r[2]) - fica.filter(function (p) { return p.sexo === r[0] && (r[0] === 'M' || p.domSeguidos >= 1); }).length - comp.filter(function (p) { return p.sexo === r[0]; }).length;
      while (devem.length) {
        devem.sort(function (a, b) {
          return b.domSeguidos - a.domSeguidos || (domG[_grupo(a)] || 0) / grupos[_grupo(a)].length - (domG[_grupo(b)] || 0) / grupos[_grupo(b)].length || (a.nome < b.nome ? -1 : 1);
        });
        var p = devem.shift();
        if (vagas > 0 && cabeNoSetor(p)) { obrig.push(p.k); poeDom(p); vagas--; } else adiadas.push(p.k);
      }
    });
    var plano = { obrig: obrig, adiadas: adiadas, volta: volta.map(function (p) { return p.k; }), exc: {}, itens: {} };
    _resolver(pessoas, plano);
    return plano;
  }

  // ── A troca autorizada (pura) ──
  // Quem pode trabalhar este domingo com autorização: quem deve folgar nele, ou já está com ele marcado.
  function podeAutorizar(p, plano) {
    return !p.fora && !p.estoque && !!p.sexo && !p.excAnt && p.domSeguidos > 0 && !plano.exc[p.k] && p.livres.indexOf(DOM) >= 0 && !_ehLugar(plano, p.k) &&
      (plano.obrig.indexOf(p.k) >= 0 || p.base.indexOf(DOM) >= 0) && _candidatas(p, false, true).length > 0;
  }
  function _ehLugar(plano, k) { return Object.keys(plano.exc).some(function (q) { return plano.exc[q].lugar === k; }); }
  // Quem pode folgar no lugar: mesmo setor, sem o domingo marcado neste plano.
  function podemCobrir(pessoas, plano, k) {
    var p = pessoas.filter(function (x) { return x.k === k; })[0]; if (!p) return [];
    return pessoas.filter(function (x) {
      return x !== p && !x.fora && !x.estoque && _grupo(x) === _grupo(p) && plano.obrig.indexOf(x.k) < 0 && !plano.exc[x.k] &&
        (x.base.indexOf(DOM) < 0 || plano.volta.indexOf(x.k) >= 0) && _candidatas(x, true).length > 0;
    });
  }
  // exc = {motivo, detalhe, por, cargo, em, lugar (k ou null), sempre}
  function autorizar(pessoas, plano, k, exc) {
    var tira = function (l, x) { return l.filter(function (y) { return y !== x; }); }, e = Object.assign({}, exc);
    e.era = plano.obrig.indexOf(k) >= 0; plano.obrig = tira(plano.obrig, k);
    if (e.lugar !== null && e.lugar !== undefined) {
      e.lugarEra = plano.adiadas.indexOf(e.lugar) >= 0 ? 'adiadas' : plano.volta.indexOf(e.lugar) >= 0 ? 'volta' : '';
      plano.adiadas = tira(plano.adiadas, e.lugar); plano.volta = tira(plano.volta, e.lugar); plano.obrig = plano.obrig.concat(e.lugar);
    } else e.lugar = null;
    plano.exc[k] = e;
    return _resolver(pessoas, plano);
  }
  function desautorizar(pessoas, plano, k) {
    var e = plano.exc[k]; if (!e) return plano;
    delete plano.exc[k];
    if (e.lugar !== null) { plano.obrig = plano.obrig.filter(function (y) { return y !== e.lugar; }); if (e.lugarEra) plano[e.lugarEra] = plano[e.lugarEra].concat(e.lugar); }
    if (e.era) plano.obrig = plano.obrig.concat(k);
    return _resolver(pessoas, plano);
  }
  // "Daqui para frente": acerta o revezamento da pessoa nas semanas de `idx` em diante, pra que o domingo da
  // semana seguinte seja `folga` (quem trabalhou agora) ou trabalho (quem folgou no lugar). Já é assim (a troca
  // foi feita à mão antes): não anda. A folga de semana futura só muda se ainda é a do revezamento; a mexida à
  // mão fica. Altera `ad`; devolve quantas semanas mudou.
  function trocarTurma(ad, idx, nome, folga) {
    var n = 0;
    Object.keys(ad).filter(function (c) { return /^\d+$/.test(c) && Number(c) >= idx && ad[c] && Array.isArray(ad[c].funcs); }).forEach(function (c) {
      var i = Number(c), fs = ad[c].funcs, achou = fs.filter(function (f) { return f && f.nome && !f.arquivado && _mesmaPessoa({ nome: nome }, f); });
      if (achou.length !== 1 || !_alterna(achou[0]) || i < achou[0].rev5x2.ini) return;
      var f = achou[0], rv = f.rev5x2, prox = rv.seq[window.gnSim5x2CicloSemana(rv.seq, idx + 1 - rv.ini)] || [];
      if ((prox.indexOf(DOM) >= 0) === folga) return;
      var novo = Object.assign({}, f, { rev5x2: Object.assign({}, f.rev5x2, { ini: f.rev5x2.ini - 1 }) });
      if (i > idx && _igual(_folgasDe(f.dias || []), _folgasDe(window.gnSim5x2HerdarRevezamento(f, i).dias))) novo = window.gnSim5x2HerdarRevezamento(novo, i);
      ad[c] = Object.assign({}, ad[c], { funcs: fs.map(function (x) { return x === f ? novo : x; }) }); n++;
    });
    return n;
  }

  // ── Domingo tirado sem autorização (puras) ──
  function acimaDoLimite(sexo, seguidos) { return sexo === 'F' ? seguidos >= 2 : sexo === 'M' ? seguidos >= 4 : false; }
  // Quantos domingos seguidos a pessoa trabalha se trabalhar o da semana `idx` (este incluído).
  function domingosSeguidos(allData, idx, f) {
    for (var n = 1; n <= 4; n++) {
      var a = (((allData || {})[String(idx - n)] || {}).funcs || []).filter(function (g) { return g && g.nome && !g.arquivado && _mesmaPessoa(g, f); });
      if (a.length !== 1 || !Array.isArray(a[0].dias) || a[0].dias.length !== 7 || DESCANSO.indexOf(a[0].dias[DOM]) >= 0) return n;
    }
    return n;
  }
  // A pessoa estava com a folga no domingo, a gerência tirou na tela e ela passa do limite.
  function tirouDomingo(p, f, plano) {
    return !p.fora && !p.estoque && !plano.exc[p.k] && p.base.indexOf(DOM) >= 0 && f.indexOf(DOM) < 0 && acimaDoLimite(p.sexo, p.domSeguidos + 1);
  }

  // Escolhe as folgas de cada um a partir de quem deve o domingo. Quem já está certo não muda.
  function _resolver(pessoas, plano) {
    var todos = pessoas.filter(function (p) { return !p.fora; });
    var ger = todos.filter(function (p) { return p.gerencia; });
    var tam = {}; todos.forEach(function (p) { tam[_grupo(p)] = (tam[_grupo(p)] || 0) + 1; });
    var ocup = {}, conta = function (p, f, n) { f.forEach(function (d) { var c = _grupo(p) + '|' + d; ocup[c] = (ocup[c] || 0) + n; }); };
    var prop = {}, porque = {};
    var melhor = function (p, cands) {
      var g = _grupo(p), nota = function (f) {
        return f.reduce(function (s, d) {
          if (d === DOM) return s;
          var n = ocup[g + '|' + d] || 0;
          return s + (tam[g] > 1 && n >= tam[g] - 1 ? (p.gerencia ? 60 : 30) : 0) + FRACOS.indexOf(d) * 0.5 + n * 0.3;
        }, 0) + (maiorSequencia(p, f) > MAX_SEGUIDOS ? 100 : maiorSequencia(p, f) > IDEAL_SEGUIDOS ? 25 : 0) + (f.filter(function (d) { return p.base.indexOf(d) < 0; }).length + p.base.filter(function (d) { return f.indexOf(d) < 0; }).length) * 10;
      };
      return cands.slice().sort(function (a, b) { return nota(a) - nota(b) || (a.join() < b.join() ? -1 : 1); })[0] || null;
    };
    var pend = [];
    todos.forEach(function (p) {
      var m = [], deve = plano.obrig.indexOf(p.k) >= 0, vol = plano.volta.indexOf(p.k) >= 0, sai = !!plano.exc[p.k];
      if (deve && p.base.indexOf(DOM) < 0) m.push(_ehLugar(plano, p.k) ? 'lugar' : 'domingo');
      if (sai && p.base.indexOf(DOM) >= 0) m.push('autorizada');
      if (p.base.length < FOLGAS && p.livres.length) m.push('duas');
      if (p.base.length > FOLGAS) m.push('mais');
      if (vol) m.push('volta');
      if (maiorSequencia(p, p.base) > MAX_SEGUIDOS) m.push('seguidos');
      if (!m.length) { prop[p.k] = p.base; conta(p, p.base, 1); } else pend.push([p, m, deve, vol || sai]);
    });
    pend.forEach(function (x) {
      var p = x[0], f = melhor(p, _candidatas(p, x[2], x[3]));
      if (!f || _igual(f, p.base)) { prop[p.k] = p.base; conta(p, p.base, 1); return; }
      // Mais de 6 dias seguidos que nenhuma troca resolve (semana já andando): não é cobrado.
      if (x[1].length === 1 && x[1][0] === 'seguidos' && maiorSequencia(p, f) >= maiorSequencia(p, p.base)) { prop[p.k] = p.base; conta(p, p.base, 1); return; }
      prop[p.k] = f; porque[p.k] = x[1]; conta(p, f, 1);
    });
    // Nenhum dia sem gerência: quem está de folga ali e pode mudar, muda.
    if (ger.length > 1) for (var d = 0; d < 7; d++) {
      if (!ger.every(function (p) { return prop[p.k].indexOf(d) >= 0 || p.descansa.indexOf(d) >= 0; })) continue;
      var opc = ger.filter(function (p) { return prop[p.k].indexOf(d) >= 0 && p.livres.indexOf(d) >= 0 && !(d === DOM && plano.obrig.indexOf(p.k) >= 0); });
      for (var i = 0; i < opc.length; i++) {
        var q = opc[i]; conta(q, prop[q.k], -1);
        var tem = prop[q.k].indexOf(DOM) >= 0 && d !== DOM;
        var nova = melhor(q, _candidatas(q, tem, !tem || !!plano.exc[q.k], [d]).filter(function (f) {
          return maiorSequencia(q, f) <= MAX_SEGUIDOS && f.every(function (e) { return !ger.every(function (g) { return g === q || prop[g.k].indexOf(e) >= 0; }); });
        }));
        if (nova) { prop[q.k] = nova; porque[q.k] = (porque[q.k] || []).concat('gerencia'); conta(q, nova, 1); break; }
        conta(q, prop[q.k], 1);
      }
    }
    // Exatamente 6 dias seguidos e nada mais errado: sugere uma opção com até 5, por último e só se ela
    // não tirar a última pessoa do setor nem da gerência de nenhum dia. Não existe? Fica como está.
    todos.forEach(function (p) {
      if (porque[p.k] || maiorSequencia(p, p.base) !== MAX_SEGUIDOS || prop[p.k].length !== FOLGAS) return;
      var g = _grupo(p), dom = p.base.indexOf(DOM) >= 0; conta(p, p.base, -1);
      var f = melhor(p, _candidatas(p, dom, !dom).filter(function (c) {
        return maiorSequencia(p, c) <= IDEAL_SEGUIDOS && c.every(function (d) { return p.base.indexOf(d) >= 0 || tam[g] < 2 || (ocup[g + '|' + d] || 0) < tam[g] - 1; });
      }));
      if (f) { prop[p.k] = f; porque[p.k] = ['seis']; }
      conta(p, f || p.base, 1);
    });
    plano.itens = {};
    todos.forEach(function (p) {
      if (!porque[p.k] || _igual(prop[p.k], p.base)) return;
      var ms = porque[p.k];
      plano.itens[p.k] = { motivos: ms, folgas: prop[p.k], obrigatoria: ms.some(function (m) { return m !== 'volta' && m !== 'mais' && m !== 'seis'; }), sugestao: ms[0] === 'seis' };
    });
    return plano;
  }

  // O que ainda está errado em cada pessoa com as folgas `f` escolhidas. '' = certo.
  function erro(p, f, plano, decidiu) {
    if (p.fora) return '';
    var fixas = p.base.filter(function (d) { return p.livres.indexOf(d) < 0; }).length;
    if (f.length < Math.min(FOLGAS, fixas + p.livres.length)) return f.length ? 'Falta marcar 1 folga' : 'Falta marcar as 2 folgas';
    var it = plano.itens[p.k];
    if (plano.obrig.indexOf(p.k) >= 0 && f.indexOf(DOM) < 0) return 'Falta passar uma folga para o domingo';
    if (plano.exc[p.k] && f.indexOf(DOM) >= 0) return 'A troca foi autorizada: tire a folga do domingo ou cancele a troca';
    if (f.length > FOLGAS && !(_igual(f, p.base) && (decidiu || !it))) return 'Tem mais de 2 folgas';
    var seq = maiorSequencia(p, f);
    if (seq > MAX_SEGUIDOS && !(_igual(f, p.base) && !(it && it.motivos.indexOf('seguidos') >= 0))) return 'Ficaria ' + seq + ' dias seguidos sem folga';
    if (it && !it.obrigatoria && !it.sugestao && !decidiu && _igual(f, p.base)) return 'Escolha: trocar ou manter';
    return '';
  }
  function diasSemGerencia(pessoas, folgas, passados) {
    var g = pessoas.filter(function (p) { return p.gerencia && !p.fora; }), out = [];
    if (g.length < 2) return out;
    for (var d = passados || 0; d < 7; d++) if (g.every(function (p) { return folgas[p.k].indexOf(d) >= 0 || p.descansa.indexOf(d) >= 0; })) out.push(d);
    return out;
  }
  // Passa a vez do domingo pra outra pessoa do mesmo setor que também está na fila.
  function podemAssumir(pessoas, plano, k) {
    var p = pessoas.filter(function (x) { return x.k === k; })[0]; if (!p || p.excAnt || _ehLugar(plano, k) || plano.obrig.indexOf(k) < 0) return [];
    return pessoas.filter(function (x) { return plano.adiadas.indexOf(x.k) >= 0 && _grupo(x) === _grupo(p) && x.sexo === p.sexo; });
  }
  function passarVez(pessoas, plano, de, para) {
    plano.obrig = plano.obrig.filter(function (k) { return k !== de; }).concat(para);
    plano.adiadas = plano.adiadas.filter(function (k) { return k !== para; }).concat(de);
    return _resolver(pessoas, plano);
  }

  // Aplica as escolhas na semana (devolve cópia). Lança 'mudou' se a escala não é mais a que a
  // pessoa viu na tela: outra gravação no meio não pode ser atropelada nem confirmada às cegas.
  function aplicar(wd, pessoas, folgas) {
    var vivos = (wd.funcs || []).filter(function (f) { return f && f.nome && String(f.nome).trim() && !f.arquivado && !f.encerramento_solicitado && !f.encerramento_data; });
    var novo = Object.assign({}, wd, { funcs: (wd.funcs || []).slice() });
    var mudou = function () { var e = new Error('mudou'); e.mudou = true; throw e; };
    if (vivos.length !== pessoas.length) mudou();
    pessoas.forEach(function (p) {
      var f = novo.funcs[p.k];
      if (!f || _norm(f.nome) !== _norm(p.nome)) mudou();
      var dias = (f.dias || []).slice(); while (dias.length < 7) dias.push('PRESENTE');
      if (!dias.every(function (x, d) { return (x || 'PRESENTE') === p.dias[d]; })) mudou();
      var esc = folgas[p.k], extra = p.sexo && !f.sexo ? { sexo: p.sexo } : null;
      if (_igual(esc, p.base)) { if (extra) novo.funcs[p.k] = Object.assign({}, f, extra); return; }
      var pres = p.dias.filter(function (s) { return PRESENCA.indexOf(s) >= 0 && s !== 'MEIO TURNO'; })[0] || 'PRESENTE';
      var hd = Array.isArray(f.horario_dias) ? f.horario_dias.slice() : null, turnos = Array.isArray(f.turnos) ? f.turnos.slice() : null;
      var vale = function (h) { return !!(h && h.entrada && h.saida && !(h.entrada === h.saida)); };
      var comum = hd && hd.filter(vale)[0];
      for (var d = 0; d < 7; d++) {
        var era = p.base.indexOf(d) >= 0, e = esc.indexOf(d) >= 0;
        if (era === e || p.livres.indexOf(d) < 0) continue;
        dias[d] = e ? 'FOLGA' : pres;
        if (turnos) turnos[d] = null;
        if (hd) {
          var rh = f.rev5x2 && Array.isArray(f.rev5x2.hd) ? f.rev5x2.hd[d] : null;
          hd[d] = e ? { entrada: '', saida: '' } : vale(hd[d]) ? hd[d] : vale(rh) ? { entrada: rh.entrada, saida: rh.saida } : comum ? { entrada: comum.entrada, saida: comum.saida } : { entrada: '', saida: '' };
        }
      }
      novo.funcs[p.k] = Object.assign({}, f, { dias: dias }, hd ? { horario_dias: hd } : {}, turnos ? { turnos: turnos } : {}, extra || {});
    });
    return novo;
  }

  // ═══ A TRAVA ══════════════════════════════════════════════════════════════════════════
  var SESS_KEY = (document.currentScript && document.currentScript.getAttribute('data-sessao')) || 'gn_session_v1', TTL = 43200000;
  function _lerSessao() {
    try {
      var s = JSON.parse(localStorage.getItem(SESS_KEY) || 'null');
      if (!s || !s.ts || Date.now() - s.ts > TTL) return null;
      if (s.id) return s;
      if (s.user && s.user.id) return { id: s.user.id, nome: s.user.nome, loja: s.user.loja, cargo: s.user.cargo, permissoes: s.user.permissoes || {}, ts: s.ts };
    } catch (_) {}
    return null;
  }
  function _app() { return String(location.pathname || ''); }
  function _noChecklist() { return _app().indexOf('gn-checklist') >= 0; }
  function _loja(sess) {
    var l = null; try { l = window.gnLojaPorChave && window.gnLojaPorChave(sess.loja); } catch (_) {}
    return l && l.comKey && !l.inativa && LOJAS_FORA.indexOf(l.userKey) < 0 && LOJAS_FORA.indexOf(l.comKey) < 0 ? l : null;
  }
  function _cobra(sess) { return !!sess && CARGOS.indexOf(String(sess.cargo || '').toLowerCase()) >= 0 && !!_loja(sess); }

  // {bloqueado, alvo, loja}. bloqueado só com resposta clara do banco: a linha veio e não tem confirmação.
  function verificar(sess, opts) {
    opts = opts || {};
    var livre = { bloqueado: false };
    try {
      if (!_cobra(sess)) return Promise.resolve(livre);
      var al = alvo(opts.agora), l = _loja(sess);
      if (!al) return Promise.resolve(livre);
      var chave = l.comKey + '|' + al.idx;
      if (_ls(OK_KEY) === chave) return Promise.resolve(livre);
      var lib = _ls(LIB_KEY);
      if (lib && lib.dia === al.hoje && lib.loja === l.comKey) return Promise.resolve(livre);
      return fetch(SB_URL + '/rest/v1/gn_comissoes?loja=eq.' + encodeURIComponent(l.comKey) + '&select=' + encodeURIComponent('all_data->folgas_conf'),
        { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (rows) {
          if (!Array.isArray(rows) || !rows.length || !rows[0] || !('folgas_conf' in rows[0])) return livre;
          var c = (rows[0].folgas_conf || {})[String(al.idx)];
          var falta = !(c && c.em);
          if (al.modo === 'trava' && window.gnTravasRegistro) window.gnTravasRegistro('folgas', sess.loja, ['folgas'], falta ? [{ tipo: 'folgas', detalhe: 'Semana de ' + _dm(al.seg) }] : []);
          if (!falta) { _lsPor(OK_KEY, chave); return livre; }
          return { bloqueado: true, alvo: al, loja: l };
        }).catch(function () { return livre; });
    } catch (e) { _log('folgas:verificar', e); return Promise.resolve(livre); }
  }

  // Porta: o Check-list, onde se confirma. Só a trava de verdade abre porta; o aviso, não.
  window.gnTravasPortas = window.gnTravasPortas || {};
  window.gnTravasPortas.folgas = function (app, sess) {
    if (app.indexOf('gn-checklist') < 0) return Promise.resolve(false);
    return verificar(sess).then(function (r) { return r.bloqueado && r.alvo.modo === 'trava'; });
  };

  function _login(nome, senha, app) {
    return fetch(SB_URL + '/rest/v1/rpc/verificar_login', { method: 'POST',
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_nome: nome, p_senha: senha, p_app: app }) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function _auditar(l, usuario, acao, detalhes) {
    fetch(SB_URL + '/rest/v1/gn_chk_auditoria', { method: 'POST',
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify([{ loja: l.chkKey, usuario: usuario, acao: acao, detalhes: detalhes }]) }).catch(function (e) { _log('folgas:auditoria', e); });
  }

  // ═══ AS TELAS ═════════════════════════════════════════════════════════════════════════
  var CSS = '#gn-folgas-bloqueio{position:fixed;inset:0;z-index:2147483590;background:#FFF7F1;color:#1D1A18;overflow-y:auto;-webkit-overflow-scrolling:touch;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left}' +
    '#gn-folgas-bloqueio *{box-sizing:border-box;letter-spacing:normal;text-transform:none}#gn-folgas-bloqueio button,#gn-folgas-bloqueio input{font-family:inherit;color:inherit;margin:0}#gn-folgas-bloqueio button{cursor:pointer}' +
    '#gn-folgas-bloqueio button:focus-visible,#gn-folgas-bloqueio input:focus-visible{outline:3px solid #1D4ED8;outline-offset:2px}' +
    '.gnfd{max-width:520px;margin:0 auto;padding-bottom:170px}.gnfd-c{background:#D94E06;color:#fff;padding:20px 16px 16px;text-align:center}.gnfd-c .t{font-size:16px;font-weight:700}.gnfd-c .n{font-size:58px;font-weight:800;line-height:1;margin-top:6px}.gnfd-c .l{font-size:18px;font-weight:800;line-height:1.25;margin-top:4px}.gnfd-c .s{font-size:14px;margin-top:6px}' +
    '.gnfd h3{font-size:17px;font-weight:800;margin:20px 14px 4px;color:#1D1A18}.gnfd .d{font-size:14px;color:#5E5751;margin:0 14px 8px}' +
    '.gnfd-p{background:#fff;border:1px solid #EAD9CC;border-radius:16px;margin:0 12px 10px;padding:12px 14px}.gnfd-p.ob{border:2px solid #C2261D}.gnfd-p.ok{border:2px solid #15803D;background:#F1FBF4}' +
    '.gnfd-p .q{font-size:16.5px;font-weight:800;line-height:1.25;overflow-wrap:anywhere}.gnfd-p .q small{display:block;font-size:13.5px;font-weight:500;color:#5E5751}' +
    '.gnfd-tr{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 10px;align-items:center;margin:10px 0 8px;font-size:15px}.gnfd-tr b{border-radius:10px;padding:7px 11px;font-size:16px;font-weight:800}.gnfd-tr .de{background:#FDE8E6;color:#A61B14}.gnfd-tr .pa{background:#15803D;color:#fff}' +
    '.gnfd-m{font-size:14px;color:#5E5751}.gnfd-e{font-size:14px;font-weight:700;color:#B1201C;margin-top:6px}.gnfd-f{font-size:15px;font-weight:700;color:#15703A;margin-top:6px}' +
    '.gnfd-bt{display:block;width:100%;min-height:48px;border-radius:13px;border:0;background:#D94E06;color:#fff!important;font-size:16px;font-weight:800;margin-top:10px!important;padding:8px 12px}.gnfd-b2{display:block;width:100%;min-height:44px;border-radius:12px;border:1px solid #D9C5B6;background:#fff;font-size:14.5px;font-weight:700;margin-top:8px!important;padding:6px 10px}' +
    '.gnfd-bt:disabled{background:#E4DAD2;color:#6B625B!important;cursor:not-allowed}.gnfd-ds{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:10px}.gnfd-ds button{border:1px solid #E0CFC2;background:#FFF7F1;border-radius:10px;min-height:52px;padding:2px 0;font-size:13px;font-weight:700;line-height:1.2}.gnfd-ds button.on{background:#D94E06;color:#fff;border-color:#D94E06}.gnfd-ds button:disabled{opacity:.45}.gnfd-ds small{display:block;font-size:11.5px;font-weight:500}' +
    '.gnfd-sx{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.gnfd-sx button{min-height:46px;border-radius:12px;border:1.5px solid #D94E06;background:#fff;font-size:15px;font-weight:700}.gnfd-sx button.on{background:#D94E06;color:#fff}' +
    '.gnfd-pe{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #EAD9CC;padding:8px 14px calc(10px + env(safe-area-inset-bottom,0px))}.gnfd-pe>div{max-width:492px;margin:0 auto}.gnfd-pe .lk{display:flex;flex-wrap:wrap;justify-content:center;gap:0 14px}.gnfd-lk{border:0;background:none;font-size:14px;text-decoration:underline;min-height:40px;color:#5E5751!important;padding:4px}' +
    '.gnfd-av{background:#FDE8E6;color:#A61B14;border-radius:14px;margin:12px 12px 0;padding:11px 13px;font-size:14.5px;font-weight:700}.gnfd-av.am{background:#FFF0D6;color:#7A4300}.gnfd input{width:100%;min-height:48px;border:1px solid #CDB9AA;border-radius:12px;background:#fff;padding:10px 12px;font-size:16px;margin-top:8px!important}.gnfd-au{border-top:1px solid #EAD9CC;margin-top:12px;padding-top:10px}.gnfd-au h4{font-size:15px;font-weight:800;margin:14px 0 0}.gnfd-au .gnfd-b2[aria-pressed="true"]{background:#FFF0E6;border:2px solid #D94E06}.gnfd-au label{display:block;font-size:14px;font-weight:700;margin-top:12px}.gnfd-lei{background:#FFF0D6;color:#7A4300;border-radius:12px;padding:10px 12px;font-size:14px;margin-top:10px}.gnfd ul{margin:4px 0 0 18px;padding:0;font-size:15px}.gnfd li{margin:3px 0}';
  var _el = null, _tela = null, _t = null;   // _t: estado da tela completa (Check-list)

  function _abrirEl(tipo) {
    if (_el && _tela === tipo) return _el;
    fechar();
    _el = document.createElement('div'); _el.id = 'gn-folgas-bloqueio'; _el.setAttribute('role', 'dialog'); _el.setAttribute('aria-modal', 'true'); _el.setAttribute('aria-label', 'Folgas da próxima semana');
    _tela = tipo; document.body.appendChild(_el);
    _el.addEventListener('click', _clique);
    return _el;
  }
  function fechar() { if (_el) { _el.remove(); _el = null; _tela = null; _t = null; } }
  function _semana(al) { return _dm(al.seg) + ' a ' + _dm(_mais(al.seg, 6)); }
  function _dia(al, d) { return DIA_CURTO[d] + ' ' + _dm(_mais(al.seg, d)); }
  function _lista(al, ds) { return ds.length ? ds.map(function (d) { return _dia(al, d); }).join(' e ') : 'nenhum dia'; }
  function _linksPe(al) {
    return '<div class="lk">' + (al.modo === 'aviso' ? '<button class="gnfd-lk" data-a="depois">Deixar para depois</button>' : '<button class="gnfd-lk" data-a="sup">Liberar hoje com senha da supervisão</button>') +
      (_tela === 'conf' && window.gnTravaVideo ? '<button class="gnfd-lk gn-trava-video-bt" data-tipo="folgas" onclick="window.gnTravaVideo(\'folgas\',this)">▶ Ver o vídeo</button>' : '') +
      '<button class="gnfd-lk" data-gn-sair="1" onclick="window.gnTravaSair&&window.gnTravaSair()">Sair da conta</button></div>';
  }

  // Nos outros apps: só o caminho até o Check-list.
  function _mostrarPorta(sess, r) {
    var novo = _tela !== 'porta', el = _abrirEl('porta');
    if (!novo) return;
    el._r = r; el._sess = sess;
    el.innerHTML = '<style>' + CSS + '</style><div class="gnfd"><div class="gnfd-c"><div class="t">' + _esc(r.loja.display || sess.loja) + '</div><div class="l" style="font-size:24px">Confirme as folgas de ' + _semana(r.alvo) + '</div>' +
      '<div class="s">' + (r.alvo.modo === 'aviso' ? 'A partir do domingo 03/01 esta conferência vai travar o app.' : 'O app abre depois que a gerência confirmar.') + '</div></div>' +
      '<p class="d" style="margin-top:16px;font-size:16px">O Check-list mostra, nome por nome, quem precisa trocar a folga e para qual dia. O gerente ou o subgerente que abriu a loja confere e confirma com a senha.</p>' +
      '<div style="padding:0 14px"><button class="gnfd-bt" data-a="ir">Conferir as folgas agora</button>' + (window.gnTravaVideoHtml ? window.gnTravaVideoHtml('folgas') : '') + '<button class="gnfd-b2" data-a="rever">Já confirmaram, verificar de novo</button><div data-sup></div></div></div>' +
      '<div class="gnfd-pe"><div>' + _linksPe(r.alvo) + '</div></div>';
  }

  // No Check-list: a conferência.
  var _tentar = 0;
  function _mostrarConferencia(sess, r) {
    if (_tela === 'conf' && _t && _t.al.idx === r.alvo.idx && _t.al.hoje === r.alvo.hoje) return Promise.resolve();
    if (Date.now() < _tentar) return Promise.resolve();
    return _carregar(r).then(function (pessoas) {
      if (!pessoas) { _tentar = Date.now() + 10000; return; }
      // Loja sem ninguém na Escala: não há o que confirmar, e os outros apps não podem ficar presos.
      if (!pessoas.length) { _lsPor(LIB_KEY, { dia: r.alvo.hoje, loja: r.loja.comKey, por: 'sem escala' }); _ult = { bloqueado: false }; fechar(); return; }
      _abrirEl('conf');
      _t = { sess: sess, r: r, al: r.alvo, pessoas: pessoas, folgas: {}, decid: {}, plano: null, aberta: null, todos: false, passo: 'lista', msg: '', vez: null, aut: null };
      _reiniciar(); _rascunhoLer(); _desenhar();
    });
  }
  function _carregar(r) {
    if (typeof fetchComissoesAllData !== 'function' || typeof getComissoesWD !== 'function' || typeof patchComissoesAllData !== 'function') return Promise.resolve(null);
    return Promise.resolve(fetchComissoesAllData(r.loja.comKey)).then(function (ad) {
      return ad ? montar(ad, r.alvo, getComissoesWD) : null;
    }).catch(function (e) { _log('folgas:carregar', e); return null; });
  }
  function _reiniciar() {
    _t.folgas = {}; _t.decid = {}; _t.aut = null; _t.motivos = {}; _t.pessoas.forEach(function (p) { _t.folgas[p.k] = p.base.slice(); p.sexoFalta = !p.sexo && !p.fora && !p.estoque; });
    _t.plano = null; _planejar();
  }
  function _faltaSexo() { return _t.pessoas.filter(function (p) { return p.sexoFalta && !p.sexo; }); }
  function _planejar() { _t.plano = _faltaSexo().length ? null : propor(_t.pessoas); }
  // Rascunho: a tela pode ser recarregada no meio (chamada no celular, app atualizando).
  function _assina() { return _t.r.loja.comKey + '|' + _t.al.idx + '|' + _t.al.passados + '|' + _t.pessoas.map(function (p) { return p.nome + ':' + p.dias.map(function (x) { return x[0] + x[1]; }).join(''); }).join(';'); }
  function _rascunhoGravar() {
    var sx = {}; _t.pessoas.forEach(function (p) { if (p.sexoFalta && p.sexo) sx[p.k] = p.sexo; });
    _lsPor(RASC_KEY, { a: _assina(), sx: sx, f: _t.folgas, d: _t.decid, m: _t.motivos, o: _t.plano && _t.plano.obrig, ad: _t.plano && _t.plano.adiadas, vo: _t.plano && _t.plano.volta, ex: _t.plano && _t.plano.exc });
  }
  function _rascunhoLer() {
    var g = _ls(RASC_KEY); if (!g || g.a !== _assina()) return;
    try {
      _t.pessoas.forEach(function (p) { if (g.sx[p.k]) p.sexo = g.sx[p.k]; });
      _planejar();
      if (_t.plano && g.o && g.ad) { _t.plano.obrig = g.o; _t.plano.adiadas = g.ad; if (g.vo) _t.plano.volta = g.vo; _t.plano.exc = g.ex || {}; _resolver(_t.pessoas, _t.plano); }
      _t.pessoas.forEach(function (p) { if (Array.isArray(g.f[p.k])) _t.folgas[p.k] = g.f[p.k]; }); _t.decid = g.d || {}; _t.motivos = g.m || {};
    } catch (e) { _reiniciar(); }
  }

  var MOTIVO = {
    lugar: function (p) {
      var k = Object.keys(_t.plano.exc).filter(function (q) { return _t.plano.exc[q].lugar === p.k; })[0];
      return 'Folga no domingo no lugar de ' + _pessoa(Number(k)).nome + ' (troca autorizada).';
    },
    autorizada: function (p) { return 'Troca autorizada por ' + _t.plano.exc[p.k].por + ': trabalha neste domingo.'; },
    domingo: function (p) {
      if (p.excAnt) return 'Trabalhou no domingo ' + _dm(_mais(_t.al.seg, -1)) + ' por troca autorizada. Neste domingo folga sem falta.';
      var ult = _dm(_mais(_t.al.seg, -1));
      return p.sexo === 'F' ? 'Trabalha no domingo ' + ult + ' e não pode trabalhar dois domingos seguidos.' : 'Está há ' + p.domSeguidos + ' domingos sem folgar. É a vez de folgar no domingo.';
    },
    duas: function (p) { return p.base.length ? 'Só tem 1 folga marcada na semana. São 2.' : 'Está sem nenhuma folga marcada. São 2 por semana.'; },
    mais: function (p) { return 'Tem ' + p.base.length + ' folgas marcadas. São 2 por semana.'; },
    volta: function () { return 'Folga no domingo ' + _dm(_mais(_t.al.seg, -1)) + '. No próximo é dia de trabalhar.'; },
    seguidos: function (p) { return 'Do jeito que está, fica ' + maiorSequencia(p, p.base) + ' dias seguidos sem folga. O máximo é 6.'; },
    seis: function () { return 'Fica 6 dias seguidos sem folga. É permitido, mas o recomendado é até 5.'; },
    gerencia: function () { return 'Sem esta troca, um dia ficaria sem ninguém da gerência.'; }
  };
  function _pessoa(k) { return _t.pessoas.filter(function (x) { return x.k === k; })[0]; }
  var MOTIVOS_TROCA = ['Problema pessoal', 'Compromisso de família', 'As duas pessoas não podem folgar juntas', 'Cobrir falta ou férias de colega', 'Outro motivo'];
  // Domingos seguidos que a pessoa fica trabalhando se a troca for autorizada (a escala só guarda 4 pra trás).
  function _domFicam(p) { return p.domSeguidos + 1; }
  function _htmlAutorizar(p) {
    var a = _t.aut, al = _t.al, op = function (campo, v, txt) { return '<button class="gnfd-b2" data-op="' + campo + '" data-v="' + _esc(v) + '" aria-pressed="' + (String(a[campo]) === String(v)) + '">' + _esc(txt) + '</button>'; };
    var cob = podemCobrir(_t.pessoas, _t.plano, p.k), dom = _dm(_mais(al.seg, DOM));
    return '<div class="gnfd-au"><div class="q">Trocar o domingo ' + dom + ' com autorização</div>' +
      '<div class="gnfd-lei"><b>' + _esc(p.nome) + ' vai ficar ' + _domFicam(p) + ' domingos seguidos trabalhando.</b> ' + (p.sexo === 'F' ? 'A lei prevê folga no domingo a cada 15 dias para mulher (CLT, art. 386). A senha libera o app, não a lei: esse domingo pode ter que ser pago em dobro. Fale com o RH.' : 'A regra da casa é um domingo de folga a cada 4.') + ' No domingo ' + _dm(_mais(al.seg, 13)) + ' a folga é obrigatória.</div>' +
      '<h4>Quem folga no domingo no lugar?</h4>' + cob.map(function (x) { return op('lugar', x.k, x.nome); }).join('') + op('lugar', 'n', 'Ninguém, só trabalha neste domingo') +
      '<h4>Qual o motivo?</h4>' + MOTIVOS_TROCA.map(function (m) { return op('motivo', m, m); }).join('') +
      '<label for="gnfd-atxt">Explique em poucas palavras' + (a.motivo === 'Outro motivo' ? '' : ' (opcional)') + '</label><input id="gnfd-atxt" maxlength="140" autocomplete="off">' +
      (p.alterna && p.sexo === 'F' ? '<h4>Vale até quando?</h4>' + op('sempre', '0', 'Só neste domingo, depois volta como era') + op('sempre', '1', 'Daqui para frente, troca de turma') : '') +
      '<h4>Quem autoriza</h4><label for="gnfd-anome">Supervisor ou mestre</label><input id="gnfd-anome" autocomplete="off"><label for="gnfd-asenha">Senha</label><input id="gnfd-asenha" type="password" autocomplete="off">' +
      '<div id="gnfd-aerro" class="gnfd-e" role="alert"></div><button class="gnfd-bt" data-a="autok" data-k="' + p.k + '">Autorizar a troca</button><button class="gnfd-b2" data-a="autsai">Voltar sem trocar</button></div>';
  }
  function _autorizar(b, k) {
    var t = _t, a = t.aut, p = _pessoa(k), v = function (id) { var i = document.getElementById(id); return i ? i.value.trim() : ''; };
    var falha = function (m) { var e = document.getElementById('gnfd-aerro'); if (e) e.textContent = m; b.disabled = false; b.textContent = 'Autorizar a troca'; };
    var txt = v('gnfd-atxt'), nome = v('gnfd-anome'), senha = (document.getElementById('gnfd-asenha') || {}).value;
    if (a.lugar === null) return falha('Escolha quem folga no lugar.');
    if (!a.motivo) return falha('Escolha o motivo.');
    if (a.motivo === 'Outro motivo' && txt.length < 5) return falha('Explique o motivo.');
    if (p.alterna && p.sexo === 'F' && a.sempre === null) return falha('Escolha se vale só neste domingo ou daqui para frente.');
    if (!nome || !senha) return falha('Quem autoriza preenche nome e senha.');
    document.getElementById('gnfd-aerro').textContent = ''; b.disabled = true; b.textContent = 'Conferindo…';
    _login(nome, senha, 'folgas:trocar-domingo').then(function (rows) {
      if (_t !== t || t.aut !== a) return;
      var u = (rows || []).filter(function (x) { return CARGOS_LIBERAM.indexOf(String(x.cargo || '').toLowerCase()) >= 0; })[0];
      if (!u) { var ps = document.getElementById('gnfd-asenha'); if (ps) ps.value = ''; return falha('Nome ou senha não conferem, ou não é supervisor nem mestre.'); }
      var lugar = a.lugar === 'n' ? null : Number(a.lugar);
      autorizar(t.pessoas, t.plano, k, { motivo: a.motivo, detalhe: txt, por: u.nome, cargo: String(u.cargo).toLowerCase(), em: new Date().toISOString(), lugar: lugar, sempre: a.sempre === '1' });
      [k, lugar].forEach(function (x) { if (x === null) return; var q = _pessoa(x), it = t.plano.itens[x]; t.folgas[x] = (it ? it.folgas : q.base).slice(); t.decid[x] = false; });
      t.aut = null; t.aberta = null; _rascunhoGravar(); _desenhar();
    }).catch(function (e) { _log('folgas:autorizar', e); if (_t === t) falha('Não consegui autorizar agora. Nada mudou. Tente de novo.'); });
  }
  function _tirados(t) { return t.pessoas.filter(function (p) { return tirouDomingo(p, t.folgas[p.k], t.plano); }); }
  function _htmlMotivo(p) {
    return '<div class="gnfd-au"><div class="gnfd-lei"><b>' + _esc(p.nome) + ' vai ficar ' + (p.domSeguidos + 1) + ' domingos seguidos trabalhando.</b> ' + _avisoLei(p.sexo) + '</div><h4>Por que saiu a folga do domingo?</h4>' +
      MOTIVOS_TROCA.map(function (m) { return '<button class="gnfd-b2" data-mot="' + _esc(m) + '" data-k="' + p.k + '" aria-pressed="' + (_t.motivos[p.k] === m) + '">' + _esc(m) + '</button>'; }).join('') + '</div>';
  }
  function _avisoLei(sexo) {
    return sexo === 'F' ? 'A lei prevê folga no domingo a cada 15 dias para mulher (CLT, art. 386). Esse domingo pode ter que ser pago em dobro.' : 'A regra da casa é um domingo de folga a cada 4.';
  }
  // Pela Equipe (Check-list › Dados): a folga já saiu; aqui só se pergunta o motivo. resposta(motivo | null = voltar a folga).
  function perguntarMotivo(o, resposta) {
    var velho = document.getElementById('gn-domingo-motivo'); if (velho) velho._fim('Não informado');
    var el = document.createElement('div'), feito = false; el.id = 'gn-domingo-motivo';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Motivo do domingo sem folga');
    el.innerHTML = '<style>' + CSS.replace(/#gn-folgas-bloqueio/g, '#gn-domingo-motivo') + '#gn-domingo-motivo{background:rgba(20,16,14,.6);padding:16px 10px}#gn-domingo-motivo .cx{max-width:480px;margin:0 auto;background:#fff;border-radius:18px;padding:16px}#gn-domingo-motivo .cx h3{font-size:18px;font-weight:800;margin:0 0 4px;overflow-wrap:anywhere}#gn-domingo-motivo .cx h4{font-size:15px;font-weight:800;margin:14px 0 0}</style>' +
      '<div class="cx"><h3>' + _esc(o.nome) + ' sem folga no domingo ' + _esc(o.dia) + '</h3><div class="gnfd-lei"><b>Vai ficar ' + o.seguidos + ' domingos seguidos trabalhando.</b> ' + _avisoLei(o.sexo) + '</div><h4>Qual o motivo?</h4>' +
      MOTIVOS_TROCA.map(function (m) { return '<button class="gnfd-b2" data-mot="' + _esc(m) + '">' + _esc(m) + '</button>'; }).join('') +
      '<button class="gnfd-bt" data-volta="1">Voltar a folga para o domingo</button><button class="gnfd-lk" style="display:block;margin:6px auto 0!important" data-mot="Não informado">Agora não</button></div>';
    el._fim = function (m) { if (feito) return; feito = true; el.remove(); resposta(m); };
    el.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('button'); if (b) el._fim(b.hasAttribute('data-volta') ? null : b.getAttribute('data-mot')); });
    document.body.appendChild(el);
  }
  // O que vai gravado: só a troca que de fato ficou (a pessoa trabalha o domingo).
  function _excecoes(t) {
    return Object.keys(t.plano.exc).filter(function (k) { return t.folgas[k].indexOf(DOM) < 0; }).map(function (k) {
      var e = t.plano.exc[k], p = t.pessoas.filter(function (x) { return x.k === Number(k); })[0], l = t.pessoas.filter(function (x) { return x.k === e.lugar; })[0];
      return { nome: p.nome, domingo: _mais(t.al.seg, DOM), seguidos: p.domSeguidos + 1, motivo: e.motivo, detalhe: e.detalhe || '', por: e.por, cargo: e.cargo, em: e.em, lugar: l ? l.nome : '', sempre: !!e.sempre };
    });
  }
  function _htmlTroca(p, f, al) {
    var tira = p.base.filter(function (d) { return f.indexOf(d) < 0; }), poe = f.filter(function (d) { return p.base.indexOf(d) < 0; });
    return '<div class="gnfd-tr">' + (tira.length ? '<span>Tirar a folga de</span><b class="de">' + _lista(al, tira) + '</b>' : '') +
      (poe.length ? '<span>' + (tira.length ? 'Passar para' : 'Marcar folga em') + '</span><b class="pa">' + _lista(al, poe) + '</b>' : '') + '</div>';
  }
  function _htmlDias(p) {
    var f = _t.folgas[p.k];
    return '<div class="gnfd-ds" role="group" aria-label="Folgas de ' + _esc(p.nome) + '">' + DIA_CURTO.map(function (n, d) {
      return '<button data-dia="' + p.k + ',' + d + '" class="' + (f.indexOf(d) >= 0 ? 'on' : '') + '" aria-pressed="' + (f.indexOf(d) >= 0) + '"' + (p.livres.indexOf(d) < 0 ? ' disabled' : '') + '>' + n + '<small>' + _dm(_mais(_t.al.seg, d)) + '</small></button>';
    }).join('') + '</div>';
  }
  function _erro(p) { return erro(p, _t.folgas[p.k], _t.plano, _t.decid[p.k]); }
  function _cartao(p) {
    var al = _t.al, it = _t.plano.itens[p.k], f = _t.folgas[p.k], e = _erro(p), aberta = _t.aberta === p.k, mexeu = !_igual(f, p.base), propoe = it && !mexeu && (e || it.sugestao);
    var h = '<div class="gnfd-p ' + (e ? (it && !it.obrigatoria ? '' : 'ob') : (mexeu || (it && !it.sugestao)) ? 'ok' : '') + '" data-pessoa="' + p.k + '"><div class="q">' + _esc(p.nome) + '<small>' + _esc(p.setor || 'Sem setor') + '</small></div>';
    if (propoe) {
      h += _htmlTroca(p, it.folgas, al) + '<div class="gnfd-m">' + it.motivos.map(function (m) { return MOTIVO[m](p); }).join(' ') + ' Fica com folga em <b>' + _lista(al, it.folgas) + '</b>.</div>';
      if (!aberta) {
        h += '<button class="gnfd-bt" data-a="trocar" data-k="' + p.k + '">Fazer esta troca</button>';
        if (!it.obrigatoria && !it.sugestao) h += '<button class="gnfd-b2" data-a="manter" data-k="' + p.k + '">Manter como está (' + _lista(al, p.base) + ')</button>';
        if (_t.vez === p.k) h += '<div class="gnfd-m" style="margin-top:10px">Quem folga no domingo no lugar? A vez de ' + _esc(p.nome) + ' fica para ' + (p.sexo === 'F' ? 'o domingo ' + _dm(_mais(al.seg, 13)) : 'um dos próximos domingos') + '.</div>' +
          podemAssumir(_t.pessoas, _t.plano, p.k).map(function (x) { return '<button class="gnfd-b2" data-a="assume" data-k="' + p.k + '" data-p="' + x.k + '">' + _esc(x.nome) + '</button>'; }).join('');
        else { h += '<button class="gnfd-b2" data-a="abrir" data-k="' + p.k + '">Escolher outro dia</button>';
          if (podemAssumir(_t.pessoas, _t.plano, p.k).length) h += '<button class="gnfd-b2" data-a="vez" data-k="' + p.k + '">Outra pessoa do setor folga neste domingo</button>'; }
      }
    } else h += '<div class="gnfd-f"' + (it || mexeu ? '' : ' style="color:inherit"') + '>' + (mexeu ? 'Trocado. ' : '') + 'Folga em ' + _lista(al, f) + '</div>';
    if (aberta) h += _htmlDias(p);
    if (e && (mexeu || !it)) h += '<div class="gnfd-e">' + _esc(e) + '</div>';
    else if (mexeu && maiorSequencia(p, f) === MAX_SEGUIDOS) h += '<div class="gnfd-m">Fica 6 dias seguidos sem folga. É permitido, mas o recomendado é até 5.</div>';
    if (aberta) h += '<button class="gnfd-b2" data-a="abrir" data-k="' + p.k + '">Fechar os dias</button>';
    else if (!propoe) h += '<button class="gnfd-b2" data-a="abrir" data-k="' + p.k + '">Mudar os dias</button>' + (mexeu || _t.decid[p.k] ? '<button class="gnfd-b2" data-a="desfazer" data-k="' + p.k + '">Desfazer</button>' : '');
    var x = _t.plano.exc[p.k];
    if (x) h += '<div class="gnfd-lei"><b>Troca de domingo autorizada por ' + _esc(x.por) + '.</b> Motivo: ' + _esc(x.motivo + (x.detalhe ? ' (' + x.detalhe + ')' : '')) + '. ' + (x.lugar === null ? 'Ninguém folga no lugar.' : _esc(_pessoa(x.lugar).nome) + ' folga no lugar.') + (x.sempre ? ' Vale daqui para frente.' : '') + '</div><button class="gnfd-b2" data-a="autcancela" data-k="' + p.k + '">Cancelar a troca autorizada</button>';
    else if (tirouDomingo(p, f, _t.plano) && !(_t.aut && _t.aut.k === p.k)) h += _htmlMotivo(p);
    else if (_t.aut && _t.aut.k === p.k) h += _htmlAutorizar(p);
    else if (podeAutorizar(p, _t.plano)) h += '<button class="gnfd-b2" data-a="aut" data-k="' + p.k + '">Precisa trabalhar neste domingo? Trocar com autorização</button>';
    return h + '</div>';
  }

  function _htmlSemMotivo(t) {
    var l = _tirados(t).filter(function (p) { return !t.motivos[p.k]; });
    return l.length ? '<div class="gnfd-av am">Sem motivo do domingo: ' + l.map(function (p) { return _esc(p.nome); }).join(', ') + '. Dá para confirmar assim, mas fica registrado como não informado.</div>' : '';
  }
  function _desenhar() {
    var t = _t, al = t.al, topo = _el.scrollTop, foco = document.activeElement && _el.contains(document.activeElement) ? document.activeElement.id : '';
    var guarda = {}; ['gnfd-nome', 'gnfd-senha', 'gnfd-atxt', 'gnfd-anome', 'gnfd-asenha'].forEach(function (id) { var i = document.getElementById(id); if (i) guarda[id] = i.value; });
    var cab = function (n, l, s) { return '<div class="gnfd-c"><div class="t">' + _esc(t.r.loja.display || t.sess.loja) + ' · folgas de ' + _semana(al) + '</div>' + (n === null ? '' : '<div class="n">' + n + '</div>') + '<div class="l">' + l + '</div><div class="s">' + s + '</div></div>'; };
    var h = '<style>' + CSS + '</style><div class="gnfd">', pe = '';
    var msg = t.msg ? '<div class="gnfd-av">' + _esc(t.msg) + '</div>' : '';
    var falta = _faltaSexo();
    if (t.passo === 'fim') {
      h += '<div class="gnfd-c" style="background:#15703A"><div class="l" style="font-size:25px">Folgas confirmadas</div><div class="s" style="font-size:16px">' + _esc(t.por) + ' confirmou as folgas de ' + _semana(al) + '. O app está liberado.</div></div>' +
        (t.excs && t.excs.length ? '<h3>Trocas de domingo autorizadas</h3><div class="gnfd-p"><ul>' + t.excs.map(function (x) { return '<li><b>' + _esc(x.nome) + '</b> trabalha no domingo ' + _dm(x.domingo) + (x.lugar ? ' e <b>' + _esc(x.lugar) + '</b> folga no lugar' : '') + '. Autorizou: ' + _esc(x.por) + '.</li>'; }).join('') + '</ul></div>' : '') +
        (t.trocas.length ? '<h3>Avise a equipe</h3><div class="gnfd-p"><ul>' + t.trocas.map(function (x) { return '<li><b>' + _esc(x.nome) + '</b>: folga em ' + _lista(al, x.folgas) + '</li>'; }).join('') + '</ul></div>' : '');
      pe = '<button class="gnfd-bt" data-a="fechar">Entrar no app</button>';
    } else if (falta.length || !t.plano) {
      var tot = t.pessoas.filter(function (p) { return p.sexoFalta; });
      h += cab(falta.length, falta.length === 1 ? 'pessoa sem marcar homem ou mulher' : 'pessoas sem marcar homem ou mulher', 'Sem isso o app não sabe de quem é a vez no domingo. É só desta vez.') + msg +
        '<div style="height:12px"></div>' + tot.map(function (p) { return '<div class="gnfd-p"><div class="q">' + _esc(p.nome) + '<small>' + _esc(p.setor || 'Sem setor') + '</small></div><div class="gnfd-sx">' +
          ['F', 'M'].map(function (x) { return '<button data-sx="' + p.k + ',' + x + '" class="' + (p.sexo === x ? 'on' : '') + '" aria-pressed="' + (p.sexo === x) + '">' + (x === 'F' ? 'Mulher' : 'Homem') + '</button>'; }).join('') + '</div></div>'; }).join('');
      pe = '<button class="gnfd-bt" disabled>Falta marcar ' + falta.length + '</button>' + _linksPe(al);
    } else if (t.passo === 'senha') {
      h += cab(null, 'Confirmar as folgas de ' + _semana(al) + '?', 'Conferi as trocas e a folga da gerência. Fica gravado no meu nome.') + msg + _htmlSemMotivo(t) + '<div style="padding:14px"><label for="gnfd-nome">Gerente ou subgerente</label><input id="gnfd-nome" autocomplete="off" value="' + _esc(t.sess.nome || '') + '"><div style="height:10px"></div><label for="gnfd-senha">Senha</label><input id="gnfd-senha" type="password" autocomplete="off"><div id="gnfd-erro" class="gnfd-e" role="alert"></div></div>';
      pe = '<button class="gnfd-bt" id="gnfd-ok" data-a="gravar">Confirmar folgas</button><div class="lk"><button class="gnfd-lk" data-a="voltar">Voltar e ajustar</button></div>';
    } else {
      var naConta = t.pessoas.filter(function (p) { return !p.fora; });
      var ehObr = function (p) { var i = t.plano.itens[p.k]; return !!i && i.obrigatoria; }, ehOpc = function (p) { var i = t.plano.itens[p.k]; return !!i && !i.obrigatoria && !i.sugestao; }, ehSug = function (p) { var i = t.plano.itens[p.k]; return !!i && i.sugestao; };
      var obr = naConta.filter(ehObr), opc = naConta.filter(ehOpc), pend = naConta.filter(_erro), prev = {};
      // Troca ainda por fazer conta como feita: o aviso é só do que a proposta não resolve.
      t.pessoas.forEach(function (p) { var i = t.plano.itens[p.k]; prev[p.k] = i && !i.sugestao && _igual(t.folgas[p.k], p.base) && !t.decid[p.k] ? i.folgas : t.folgas[p.k]; });
      var semG = diasSemGerencia(t.pessoas, prev, al.passados);
      var faltam = obr.filter(_erro).length;
      h += cab(faltam, faltam === 1 ? 'troca obrigatória falta fazer' : faltam ? 'trocas obrigatórias faltam fazer' : 'troca obrigatória pendente', faltam ? al.modo === 'trava' ? 'Faça uma por uma. O app só libera depois da última.' : 'Faça uma por uma e confirme no fim.' : 'Confira a folga da gerência e confirme.') + msg;
      if (al.modo === 'aviso') h += '<div class="gnfd-av am">Hoje dá para deixar para depois. A partir do domingo 03/01 o app só abre com as folgas confirmadas.</div>';
      if (al.passados) h += '<div class="gnfd-av">Ninguém confirmou no domingo e a semana já começou. Os dias que passaram não mudam mais.</div>';
      semG.forEach(function (d) { h += '<div class="gnfd-av">' + _dia(al, d) + ' está sem ninguém da gerência. Mude a folga de uma pessoa da gerência.</div>'; });
      var ordem = function (a, b) { return (_grupo(a) === 'Gerência' ? 0 : 1) - (_grupo(b) === 'Gerência' ? 0 : 1) || (_grupo(a) < _grupo(b) ? -1 : _grupo(a) > _grupo(b) ? 1 : a.nome < b.nome ? -1 : 1); };
      if (obr.length) h += '<h3>Troca obrigatória</h3><p class="d">A folga destas pessoas está no dia errado.</p>' + obr.sort(ordem).map(_cartao).join('');
      var auts = naConta.filter(function (p) { return t.plano.exc[p.k] && !t.plano.itens[p.k]; });
      if (auts.length) h += '<h3>Troca de domingo autorizada</h3>' + auts.sort(ordem).map(_cartao).join('');
      if (opc.length) h += '<h3>Você decide</h3><p class="d">Pode trocar ou manter.</p>' + opc.sort(ordem).map(_cartao).join('');
      var sug = naConta.filter(ehSug);
      if (sug.length) h += '<h3>Melhor com até 5 dias seguidos</h3><p class="d">É sugestão: dá para confirmar sem mexer.</p>' + sug.sort(ordem).map(_cartao).join('');
      var resto = naConta.filter(function (p) { return !t.plano.itens[p.k] && !t.plano.exc[p.k]; }), ger = resto.filter(function (p) { return p.gerencia; });
      if (ger.length) h += '<h3>Folga da gerência</h3><p class="d">No dia da folga o app trava. Confira se é este o dia certo.</p>' + ger.map(_cartao).join('');
      var ad = t.pessoas.filter(function (p) { return t.plano.adiadas.indexOf(p.k) >= 0; });
      var espera = function (sx, tit, txt) {
        var l = ad.filter(function (p) { return p.sexo === sx; }); if (!l.length) return '';
        return '<h3>' + tit + '</h3><div class="gnfd-p"><ul>' + l.map(function (p) { return '<li>' + _esc(p.nome) + ' (' + _esc(p.setor || 'sem setor') + ')</li>'; }).join('') + '</ul><div class="gnfd-m" style="margin-top:6px">' + txt + '</div></div>';
      };
      h += espera('F', 'Folgam no domingo seguinte, ' + _dm(_mais(al.seg, 13)), 'Ficam na segunda turma, para a loja não esvaziar no mesmo domingo.');
      h += espera('M', 'Homens esperando a vez no domingo', 'Homem folga um domingo a cada 4. Eles entram aos poucos nos próximos domingos.');
      var outros = resto.filter(function (p) { return !p.gerencia; }), aten = outros.filter(_erro);
      if (outros.length) h += '<h3>Já estão certos</h3><p class="d">Combinou troca com alguém daqui? Abra e mude os dias.</p><div style="padding:0 12px"><button class="gnfd-b2" data-a="todos">' + (t.todos ? 'Esconder' : 'Ver') + (outros.length === 1 ? ' 1 pessoa' : ' as ' + outros.length + ' pessoas') + '</button></div><div style="height:10px"></div>' + (t.todos ? outros.sort(ordem) : aten).map(_cartao).join('');
      var n = pend.length + semG.length;
      pe = '<button class="gnfd-bt" data-a="senha"' + (n ? ' disabled' : '') + '>' + (n ? 'Falta resolver ' + n : 'Confirmar folgas') + '</button>' + _linksPe(al);
    }
    _el.innerHTML = h + '<div data-sup style="padding:0 14px"></div></div><div class="gnfd-pe"><div>' + pe + '</div></div>';
    Object.keys(guarda).forEach(function (id) { var i = document.getElementById(id); if (i) i.value = guarda[id]; });
    if (foco) { var a = document.getElementById(foco); if (a) a.focus(); }
    _el.scrollTop = topo;
  }

  function _clique(ev) {
    var b = ev.target.closest && ev.target.closest('button'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-a'), k = Number(b.getAttribute('data-k')), r = (_t && _t.r) || _el._r, sess = (_t && _t.sess) || _el._sess;
    if (a === 'ir') { location.href = 'gn-checklist.html'; return; }
    if (a === 'depois') { _lsPor(DEPOIS_KEY, r.loja.comKey + '|' + r.alvo.hoje); fechar(); return; }
    if (a === 'rever') { b.disabled = true; b.textContent = 'Verificando…'; verificar(sess).then(function (x) { if (!x.bloqueado) { _ult = x; fechar(); } else { b.disabled = false; b.textContent = 'Ainda não confirmaram. Verificar de novo'; } }); return; }
    if (a === 'sup') { _formSupervisao(sess, r); return; }
    if (a === 'supok') { _liberar(sess, r); return; }
    if (!_t) return;
    var p = _t.pessoas.filter(function (x) { return x.k === k; })[0];
    if (b.hasAttribute('data-sx')) { var s = b.getAttribute('data-sx').split(','); _t.pessoas.forEach(function (x) { if (x.k === Number(s[0])) x.sexo = s[1]; }); _planejar(); if (!_faltaSexo().length) _el.scrollTop = 0; }
    else if (b.hasAttribute('data-dia')) {
      var q = b.getAttribute('data-dia').split(',').map(Number), f = _t.folgas[q[0]];
      _t.folgas[q[0]] = f.indexOf(q[1]) >= 0 ? f.filter(function (d) { return d !== q[1]; }) : _ord(f.concat(q[1])); _t.decid[q[0]] = false;
    }
    else if (a === 'trocar') { _t.folgas[k] = _t.plano.itens[k].folgas.slice(); _t.aberta = null; }
    else if (a === 'manter') _t.decid[k] = true;
    else if (a === 'desfazer') { _t.folgas[k] = p.base.slice(); _t.decid[k] = false; }
    else if (a === 'abrir') _t.aberta = _t.aberta === k ? null : k;
    else if (a === 'vez') _t.vez = k;
    else if (a === 'assume') { var para = Number(b.getAttribute('data-p')); passarVez(_t.pessoas, _t.plano, k, para); [k, para].forEach(function (x) { _t.folgas[x] = _t.pessoas.filter(function (y) { return y.k === x; })[0].base.slice(); }); _t.vez = null; }
    else if (b.hasAttribute('data-mot')) _t.motivos[k] = b.getAttribute('data-mot');
    else if (b.hasAttribute('data-op')) { if (_t.aut) _t.aut[b.getAttribute('data-op')] = b.getAttribute('data-v'); }
    else if (a === 'aut') { _t.aut = { k: k, lugar: null, motivo: '', sempre: null }; _t.aberta = null; }
    else if (a === 'autsai') _t.aut = null;
    else if (a === 'autok') { _autorizar(b, k); return; }
    else if (a === 'autcancela') { var lg = _t.plano.exc[k].lugar; desautorizar(_t.pessoas, _t.plano, k); [k, lg].forEach(function (x) { if (x !== null) { _t.folgas[x] = _pessoa(x).base.slice(); _t.decid[x] = false; } }); }
    else if (a === 'todos') _t.todos = !_t.todos;
    else if (a === 'senha') { _t.passo = 'senha'; _t.msg = ''; _el.scrollTop = 0; }
    else if (a === 'voltar') _t.passo = 'lista';
    else if (a === 'gravar') { _gravar(b); return; }
    else if (a === 'fechar') { fechar(); return; }
    else return;
    _rascunhoGravar(); _desenhar();
  }

  function _formSupervisao(sess, r) {
    var c = _el.querySelector('[data-sup]'); if (!c) return;
    c.innerHTML = '<h3 style="margin:18px 0 0">Liberar só hoje</h3><input id="gnfd-snome" placeholder="Supervisor ou mestre" aria-label="Supervisor ou mestre" autocomplete="off"><input id="gnfd-ssenha" type="password" placeholder="Senha" aria-label="Senha" autocomplete="off"><div id="gnfd-serro" class="gnfd-e" role="alert"></div><button class="gnfd-bt" data-a="supok">Liberar hoje</button>';
    c.scrollIntoView({ block: 'center' }); document.getElementById('gnfd-snome').focus();
  }
  function _liberar(sess, r) {
    var n = document.getElementById('gnfd-snome').value.trim(), s = document.getElementById('gnfd-ssenha').value, er = document.getElementById('gnfd-serro');
    if (!n || !s) { er.textContent = 'Preencha nome e senha.'; return; }
    er.textContent = 'Conferindo…';
    _login(n, s, 'folgas:liberar').then(function (rows) {
      var u = (rows || []).filter(function (x) { return CARGOS_LIBERAM.indexOf(String(x.cargo || '').toLowerCase()) >= 0; })[0];
      if (!u) { er.textContent = 'Nome ou senha não conferem, ou não é supervisor nem mestre.'; return; }
      _lsPor(LIB_KEY, { dia: r.alvo.hoje, loja: r.loja.comKey, por: u.nome });
      _auditar(r.loja, u.nome, 'LIBERAR_FOLGAS_HOJE', { semana: r.alvo.seg, dia: r.alvo.hoje, quem: sess.nome });
      _ult = { bloqueado: false }; fechar();
    }).catch(function () { er.textContent = 'Sem conexão agora. Tente de novo.'; });
  }

  function _gravar(b) {
    var t = _t, nome = document.getElementById('gnfd-nome').value.trim(), senha = document.getElementById('gnfd-senha').value;
    var falha = function (m) { var e = document.getElementById('gnfd-erro'); if (e) e.textContent = m; b.disabled = false; b.textContent = 'Confirmar folgas'; };
    if (!nome || !senha) return falha('Preencha nome e senha.');
    b.disabled = true; b.textContent = 'Conferindo…';
    _login(nome, senha, 'folgas:confirmar').then(function (rows) {
      var u = (rows || []).filter(function (x) {
        var c = String(x.cargo || '').toLowerCase(), l = window.gnLojaPorChave(x.loja);
        return CARGOS_LIBERAM.indexOf(c) >= 0 || (CARGOS.indexOf(c) >= 0 && l && l.comKey === t.r.loja.comKey);
      })[0];
      if (!u) return falha('Nome ou senha não conferem, ou não é da gerência desta loja.');
      b.textContent = 'Gravando na Escala…';
      return _salvar(t, u).then(function (jaTinha) {
        _lsPor(OK_KEY, t.r.loja.comKey + '|' + t.al.idx); try { localStorage.removeItem(RASC_KEY); } catch (_) {}
        t.trocas = t.pessoas.filter(function (p) { return !_igual(p.base, t.folgas[p.k]); }).map(function (p) { return { nome: p.nome, de: p.base, folgas: t.folgas[p.k] }; });
        t.por = u.nome; t.passo = 'fim'; t.excs = _excecoes(t); _ult = { bloqueado: false };
        if (jaTinha) { t.por = jaTinha.por; t.trocas = []; t.excs = []; }
        else {
          t.excs.forEach(function (x) { _auditar(t.r.loja, x.por, 'TROCA_DOMINGO_AUTORIZADA', Object.assign({ semana: t.al.seg, confirmado_por: u.nome }, x)); });
          _tirados(t).forEach(function (p) { _auditar(t.r.loja, u.nome, 'DOMINGO_SEM_FOLGA', { nome: p.nome, domingo: _mais(t.al.seg, DOM), seguidos: p.domSeguidos + 1, motivo: t.motivos[p.k] || 'Não informado', onde: 'conferência' }); });
          _auditar(t.r.loja, u.nome, 'CONFIRMAR_FOLGAS', { semana: t.al.seg, idx: t.al.idx, cargo: u.cargo, registrado_por: t.sess.nome, trocas: t.trocas });
          if (t.al.modo === 'trava' && window.gnTravasRegistro) window.gnTravasRegistro('folgas', t.sess.loja, ['folgas'], []);
        }
        if (_t === t) { _el.scrollTop = 0; _desenhar(); }
      });
    }).catch(function (e) {
      if (e && e.mudou) {
        return _carregar(t.r).then(function (ps) {
          if (!ps || !ps.length) return falha('A escala mudou em outro aparelho. Feche e abra de novo.');
          t.pessoas = ps; t.passo = 'lista'; t.aberta = null; _reiniciar();
          t.msg = 'A escala mudou em outro aparelho enquanto você conferia. Nada foi gravado: confira de novo.'; _el.scrollTop = 0; _desenhar();
        });
      }
      _log('folgas:gravar', e); falha('Não consegui gravar agora. Nada foi alterado. Tente de novo.');
    });
  }
  // Grava folgas e confirmação de uma vez, na mesma linha (com o rev lido). Outro aparelho gravou no
  // meio: relê e refaz; se a escala da semana mudou, aplicar() barra e a gerência confere de novo.
  async function _salvar(t, u) {
    if (typeof comissoesOpsQueue !== 'undefined' && comissoesOpsQueue.length) await flushComissoesOps(true);
    for (var i = 0; ; i++) {
      var ad = await fetchComissoesAllData(t.r.loja.comKey), ch = String(t.al.idx);
      var ja = (ad.folgas_conf || {})[ch];
      if (ja && ja.em) return ja;
      var wd = aplicar(getComissoesWD(ad, t.al.idx), t.pessoas, t.folgas);
      wd._lastEdit = Date.now();
      ad[ch] = wd;
      var excs = _excecoes(t);
      excs.forEach(function (x) { if (x.sempre) { trocarTurma(ad, t.al.idx, x.nome, true); if (x.lugar) trocarTurma(ad, t.al.idx, x.lugar, false); } });
      wd = ad[ch];
      var conf = Object.assign({}, ad.folgas_conf);
      conf[ch] = { em: new Date().toISOString(), por: u.nome, cargo: String(u.cargo || '').toLowerCase(), trocas: t.pessoas.filter(function (p) { return !_igual(p.base, t.folgas[p.k]); }).length };
      if (excs.length) conf[ch].excecoes = excs;
      ad.folgas_conf = conf;
      if (await patchComissoesAllData(t.r.loja.comKey, ad, true) !== false) {
        try {
          escalaAllData = null;
          if (comissoesWeekIdx === t.al.idx && comissoesLojaKey() === t.r.loja.comKey) { comissoesWD = wd; if (typeof renderComissoesFuncs === 'function') renderComissoesFuncs(); }
        } catch (e) { _log('folgas:tela', e); }
        return null;
      }
      if (i >= 7) throw new Error('outro aparelho gravando ao mesmo tempo');
      await new Promise(function (z) { setTimeout(z, 60 + Math.random() * 240 * (i + 1)); });
    }
  }

  // ═══ O GUARDIÃO ═══════════════════════════════════════════════════════════════════════
  var _chave = '', _em = 0, _ult = null, _rodando = false;
  function mostrar(sess, r) {
    if (window.gnCaixaLivreDeTravas && window.gnCaixaLivreDeTravas(sess)) { fechar(); return Promise.resolve(); }
    var dep = _ls(DEPOIS_KEY);
    if (r.alvo.modo === 'aviso' && dep === r.loja.comKey + '|' + r.alvo.hoje) { fechar(); return Promise.resolve(); }
    if (_noChecklist()) {
      // A folga desta semana (tela da escala) vem primeiro, e o caminho "Marcar a folga" não é coberto.
      var E = window.gnEscalaAcesso;
      if (E && E.marcandoFolga && E.marcandoFolga()) { if (_t && _t.passo !== 'fim') fechar(); return Promise.resolve(); }
      return _mostrarConferencia(sess, r);   // a trava da folga (z-index maior) fica por cima, se houver
    }
    // Não cobre o app que é a saída de outra trava ativa (senão vira laço).
    return window.gnPortaDeOutraTrava('folgas', sess, _app()).then(function (porta) { if (porta) fechar(); else _mostrarPorta(sess, r); });
  }
  function _rodada(forcar) {
    if (_rodando) return;
    var sess = _lerSessao(), al = null;
    if (!_cobra(sess) || !(al = alvo())) { _chave = ''; _ult = null; if (_el && !(_t && _t.passo === 'fim')) fechar(); return; }
    if (_t && _t.passo === 'fim') return;
    var chave = [sess.id, sess.loja, al.idx, al.hoje].join('|'), venceu = Date.now() - _em > (_ult && _ult.bloqueado ? 60000 : 300000);
    var ler = forcar || chave !== _chave || venceu;
    if (!ler && !(_ult && _ult.bloqueado && _noChecklist())) return;
    _rodando = true;
    (ler ? verificar(sess) : Promise.resolve(_ult)).then(function (r) {
      if (ler) { _chave = chave; _em = Date.now(); _ult = r; }
      if (_t && _t.passo === 'fim') return;
      if (!r.bloqueado || !_cobra(sess)) { fechar(); return; }   // a loja pode ter saído inativa no meio da leitura
      return mostrar(sess, r);
    }).catch(function (e) { _log('folgas:rodada', e); }).then(function () { _rodando = false; });
  }
  function _iniciar() {
    _rodada();
    setInterval(_rodada, 4000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) _rodada(true); });
    window.addEventListener('gn-lojas-status', function () { _rodada(); });   // loja inativada: sai na hora
  }

  window.gnFolgas = { AVISO_SEMANA: AVISO_SEMANA, IDEAL_SEGUIDOS: IDEAL_SEGUIDOS, TRAVA_DESDE: TRAVA_DESDE, HORA_INICIO: HORA_INICIO, alvo: alvo, montar: montar, propor: propor, erro: erro,
    aplicar: aplicar, maiorSequencia: maiorSequencia, diasSemGerencia: diasSemGerencia, podemAssumir: podemAssumir, passarVez: passarVez, podeAutorizar: podeAutorizar, podemCobrir: podemCobrir, autorizar: autorizar, desautorizar: desautorizar, trocarTurma: trocarTurma, acimaDoLimite: acimaDoLimite, domingosSeguidos: domingosSeguidos, tirouDomingo: tirouDomingo, perguntarMotivo: perguntarMotivo, LOJAS_FORA: LOJAS_FORA, mesmaPessoa: _mesmaPessoa, verificar: verificar, mostrar: mostrar, fechar: fechar };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniciar);
  else _iniciar();
})();
