/* ── Avaliações: EQUIPE PRIMEIRO (layout 2027) ───────────────────────────────────────────
   Pedido do Tiago (20/12/2026): entre 3 prévias da tela inicial do app Avaliações (equipe
   primeiro, painel de números, lista com filtros), escolheu a "Equipe primeiro". Prévia:
   https://claude.ai/artifact/LejVwcvSqjau6qQP78PAYL

   No celular (< 768 px), a tela inicial abre no que a loja precisa fazer: "X de N em dia",
   uma barra até os 50% que liberam os apps, o prazo, e uma chave Falta avaliar / Em dia /
   Fichas. Cada pessoa que falta tem "Avaliar" (abre o formulário de sempre já com o nome) ou
   "Continuar" (quando já existe um rascunho dela). Desde 26/12/2026 a terceira parte é "Fichas"
   (gn-aval-tela.js), no lugar de "Feitas".

   A conta é a MESMA da trava e do card da Home (gn-aval-acesso.js → calcular): equipe da
   Escala da semana corrente (ou até 2 anteriores) contra as avaliações FINALIZADAS. A única
   diferença é que aqui as avaliações vêm da tela (o que acabou de ser fechado já conta), e a
   equipe vem de uma leitura leve do gn_comissoes (só os funcs das 3 semanas).

   Este arquivo só lê e conta; quem desenha é o App do gn-avaliacoes.html (_avEquipeTela).
   Sem Escala, sem rede, Maglia, GERAL, loja inativa ou "Todas as lojas": a tela de sempre.
   Desliga: computador (≥ 768 px) e gn_av_equipe = 'antigo' (padrão das suítes,
   tests/_env.js). Teste: tests/e2e/e2e_aval_equipe.js. */
(function () {
  'use strict';
  if (window.gnAvalEquipe) return;

  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  var CHAVE = 'gn_av_equipe';     // 'antigo' desliga
  var FORA = ['MAGLIA', 'GERAL'];
  var cache = {};                 // lojaKey → Promise<funcs|false>

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return window.innerWidth < 768; } }
  function ligado() { return ler(CHAVE) !== 'antigo' && celular(); }
  function A() { return window.gnAvalAcesso || null; }
  function norm(s) { var a = A(); return a ? a.norm(s) : String(s || '').trim().toUpperCase(); }

  // Equipe da Escala: semana corrente e até 2 anteriores (a mesma escolha do gnAvalAcesso.carregar).
  // false = não dá pra montar (loja fora, sem Escala, erro) → a tela de sempre.
  function carregarFuncs(lojaKey) {
    if (cache[lojaKey]) return cache[lojaKey];
    var p;
    try {
      var info = window.gnLojaPorChave ? window.gnLojaPorChave(lojaKey) : null;
      var uk = info ? String(info.userKey || '').toUpperCase() : '';
      if (!info || info.inativa || !info.comKey || FORA.indexOf(uk) >= 0 || !A()) return Promise.resolve(false);
      var idx = A().semanaIdx();
      var sel = [0, 1, 2].map(function (i) { return 'w' + i + ':all_data->"' + (idx - i) + '"->funcs'; }).join(',');
      p = fetch(SB_URL + '/rest/v1/gn_comissoes?loja=eq.' + encodeURIComponent(info.comKey) + '&select=' + sel, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (rows) {
          if (!Array.isArray(rows) || !rows[0]) return false;
          var funcs = false;
          ['w0', 'w1', 'w2'].some(function (k) {
            var l = Array.isArray(rows[0][k]) ? rows[0][k].filter(function (f) { return f && norm(f.nome); }) : [];
            if (l.length) { funcs = rows[0][k]; return true; }
            return false;
          });
          return funcs;
        })
        .catch(function (e) { try { window.gnLogError && window.gnLogError('avalEquipe', e); } catch (_) {} return false; });
    } catch (e) { p = Promise.resolve(false); }
    // Falhou: não guarda, pra tentar de novo na próxima abertura da tela.
    cache[lojaKey] = p.then(function (v) { if (!v) delete cache[lojaKey]; return v; });
    return cache[lojaKey];
  }

  // A avaliação casa com a pessoa como no calcular: nome igual (atual ou anterior); se não,
  // pelo começo do nome quando só uma pessoa da equipe começa assim.
  function nomesDe(p) { return [norm(p.nome)].concat((p._nomesAnteriores || []).map(norm)).filter(Boolean); }
  function daPessoa(p, equipe) {
    var meus = nomesDe(p);
    return function (a) {
      var n = norm(a && a.colaborador); if (!n) return false;
      if (meus.indexOf(n) >= 0) return true;
      if (equipe.some(function (q) { return nomesDe(q).indexOf(n) >= 0; })) return false;
      var comeca = equipe.filter(function (q) { return nomesDe(q).some(function (x) { return (x + ' ').indexOf(n + ' ') === 0; }); });
      return comeca.length === 1 && comeca[0] === p;
    };
  }

  // { r: resultado do calcular, pessoas: [{nome, setor, situacao, vence, prazo, ultima(av), rascunho(av)}] }
  function montar(funcs, avs, hoje) {
    var a = A(); if (!a || !funcs) return null;
    var r = a.calcular(funcs, avs, hoje);
    var vistos = {}, equipe = [];
    (funcs || []).forEach(function (f) { var k = norm(f && f.nome); if (k && !vistos[k]) { vistos[k] = 1; equipe.push(f); } });
    var pessoas = r.equipe.map(function (p) {
      var f = equipe.filter(function (x) { return norm(x.nome) === norm(p.nome); })[0] || { nome: p.nome };
      var casa = daPessoa(f, equipe);
      var minhas = (avs || []).filter(casa);
      var fech = minhas.filter(function (x) { return x.finalizada && x.data; }).sort(function (x, y) { return String(y.data).localeCompare(String(x.data)); });
      var rasc = minhas.filter(function (x) { return !x.finalizada; }).sort(function (x, y) { return String(y.criadaEm || '').localeCompare(String(x.criadaEm || '')); });
      return { nome: p.nome, setor: p.setor, situacao: p.situacao, vence: p.vence, prazo: p.prazo || '', inicio: p.inicio, ultima: fech[0] || null, fechadas: fech, rascunho: rasc[0] || null };
    });
    return { r: r, pessoas: pessoas };
  }

  window.gnAvalEquipe = { CHAVE: CHAVE, celular: celular, ligado: ligado, carregarFuncs: carregarFuncs, montar: montar };
})();
