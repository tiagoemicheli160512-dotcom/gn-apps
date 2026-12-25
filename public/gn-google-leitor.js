/* ⭐ Notas do Google: lê o resumo diário colado pelo mestre (22/12/2026). Função pura, sem tela
   nem banco: texto do WhatsApp → { data, lojas, estranhos, fechadas, repetidas, geral, fora }.
   Acertado com o resumo real de 22/12/2026 e com o formato pedido para a rede toda. Quem escreve
   o texto é uma IA e ele varia: o que não for reconhecido volta em `fora` ou `estranhos`, nunca
   some calado, e nada é salvo sem a conferência do mestre (gn-google-painel.js).
   Só guarda o que foi dito; nome de cliente ("Fulano: ...") sai aqui.
   Teste: tests/e2e/e2e_google_notas_leitor.js. */
(function () {
  'use strict';
  // Do mais específico para o mais geral: "Maglia Nova Iguaçu" é Maglia, "Nova Iguaçu" sozinho é a Rancho.
  var NOMES = [
    ['MAGLIA', ['maglia']], ['PEDREIRA', ['pedreira']],
    ['RANCHO', ['rancho novo', 'rancho', 'nova iguacu']],
    ['NOVA AMERICA', ['nova america']], ['NORTE SHOPPING', ['norte shopping', 'norteshopping', 'shopping norte', 'norte']],
    ['BOULEVARD', ['boulevard', 'vila isabel']], ['SÃO GONÇALO', ['sao goncalo']],
    ['CAXIAS', ['duque de caxias', 'caxias']], ['BANGU', ['bangu']],
    ['ITAQUERA', ['itaquera']], ['GUARULHOS', ['guarulhos']], ['CAMPO GRANDE', ['campo grande']]
  ];
  var ROTULO = /^(nota|media|total|rede|geral|resumo|notas|avaliac|pontos? de atencao|atencao|critica|reclamac|elogio|destaque|obs|novas?(?! (?:iguacu|america))\b|sem nov|nenhuma|data|dia|bom dia|boa|o ponto)/;
  var SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  var ESTRELA = '(?:★|⭐|🌟|estrelas?|\\/\\s*5)';
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function limpa(s) { return String(s || '').replace(/[*_~`#\ufe0f]+/g, '').replace(/^[^\p{L}\p{N}"“(★]+/u, '').trim(); }
  function maiuscula(s) { return s.replace(/^./u, function (c) { return c.toUpperCase(); }); }
  function achaLoja(t) {
    var n = norm(t);
    for (var i = 0; i < NOMES.length; i++) for (var j = 0; j < NOMES[i][1].length; j++) {
      var m = new RegExp('(^|[^a-z])' + NOMES[i][1][j] + '(?![a-z])').exec(n);
      if (m) { var p = m.index + m[1].length; return { loja: NOMES[i][0], pos: p, fim: p + NOMES[i][1][j].length }; }
    }
    return null;
  }
  var RE_NOTA = /(?:^|[^\d.,/])([1-5][.,]\d)(?![\d%/])/;
  function nota(t) { var m = String(t).match(RE_NOTA); return m ? parseFloat(m[1].replace(',', '.')) : null; }
  function num(s) { return parseInt(s.replace(/\./g, ''), 10); }
  function total(t) {
    var n = norm(t), m = n.match(/(\d{1,3}(?:\.\d{3})+|\d+)\s*(?:avaliac|reviews|opinio|comentario)/);
    if (m && !/avaliac\w*\s+nov/.test(n.slice(m.index, m.index + 30))) return num(m[1]);
    // "4,3 · 362": o número logo depois da nota.
    m = String(t).match(/[1-5][.,]\d\s*(?:★|⭐)?\ufe0f?\s*[·•|\-–—(]\s*(\d{1,3}(?:\.\d{3})+|\d+)(?![\d.,]*\s*(?:nov|★|⭐|estrela|\/))/);
    return m ? num(m[1]) : null;
  }
  function novas(t) {
    var n = norm(t), m;
    if ((m = n.match(/\(\s*\+\s*(\d+)/))) return +m[1];
    if (/(sem|nenhuma|nao (teve|houve))( avaliac\w*)? ?(nov)/.test(n)) return 0;
    if ((m = n.match(/(\d+)\s*(?:avaliac\w*\s*)?nov[ao]s?\b/))) return +m[1];
    if ((m = n.match(/novas?( avaliac\w*)?\s*:\s*(\d+)/))) return +m[2];
    return null;
  }
  var RE_EST = new RegExp('([1-5])\\s*' + ESTRELA, 'i');
  function estrelas(t) {
    var m = String(t).match(RE_EST); if (m) return +m[1];
    var c = (String(t).match(/★|⭐|🌟/g) || []).length; return c >= 1 && c <= 5 ? c : null;
  }
  function soma(d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function data(t, ano) {
    var m = String(t).match(/(?:^|[^\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d/])/); if (!m) return null;
    var a = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : ano, d = +m[1], me = +m[2];
    if (me < 1 || me > 12 || d < 1 || d > 31) return null;
    return a + '-' + String(me).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  // "ontem", "sábado" → a data mais recente antes do dia do resumo.
  function dataFalada(t, ref) {
    var n = norm(t); if (/anteontem/.test(n)) return soma(ref, -2); if (/ontem/.test(n)) return soma(ref, -1);
    for (var i = 0; i < 7; i++) if (new RegExp('\\b' + SEMANA[i]).test(n)) {
      var hoje = new Date(ref + 'T12:00:00Z').getUTCDay(), volta = (hoje - i + 7) % 7 || 7; return soma(ref, -volta);
    }
    return null;
  }
  // Só o que foi dito. Nome de cliente ("Fulano: ...") sai aqui.
  function fala(t) {
    var s = String(t).replace(/[*_~`\ufe0f]/g, '').replace(/^[^\p{L}\p{N}"“★⭐🌟(]+/u, '').replace(/^\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*/, '');
    var m = s.match(RE_EST) || s.match(/[★⭐🌟☆]+/u), a = m ? s.slice(m.index + m[0].length).replace(/^[★⭐🌟☆]+/u, '') : s;
    if (!/\p{L}/u.test(a) && m) a = s.slice(0, m.index);
    a = a.replace(/^[^\p{L}\p{N}"“~(]+/u, '').replace(/^\p{Lu}[\p{L}.]*(?:\s\p{Lu}[\p{L}.]*){0,2}\s*:\s*/u, '').replace(/[\s(·\-–—]+$/, '').trim();
    var q = a.match(/^["“”](.+)["“”]$/); return maiuscula(q ? q[1] : a);
  }
  // Padrão do "Só mestre": crítica (até 3 estrelas) que fala da gerência ou cita alguém pelo nome.
  function delicado(e, t) {
    if (e != null && e > 3) return false;
    return /gerent|gerencia|chefe|supervis|humilh|maltrat|grosse|agress|assedi|racis/.test(norm(t)) || /\b(?:o|a|do|da|ao|à|pelo|pela|com)\s\p{Lu}\p{Ll}+/u.test(t);
  }
  function ponto(e, d, t, ref) { return { e: e, data: d, texto: t, so: delicado(e, t), ref: !!ref }; }
  // O que vem entre parênteses depois do total: "(sem novidade hoje; ontem 2★ criticando a comida)".
  function observacao(o, R, dia) {
    var sobra = [];
    o.split(/;|,(?!\d)|\s+e\s+(?=\d\s*(?:★|⭐|estrela))/i).forEach(function (p) {
      p = p.trim(); if (!p || /^\+\s*\d+(\s*nov\w*)?$/i.test(p) || /^(sem|nenhuma)\b.*\bnovid|^(sem|nenhuma)( avaliac\S*)? nov/i.test(norm(p))) return;
      if (/nao consegui|sem acesso|nao (deu|foi possivel)/.test(norm(p))) { R.naoViu = true; return; }
      var e = estrelas(p);
      if (e == null) { sobra.push(p); return; }
      var t = fala(p); R.pontos.push(ponto(e, data(p, +dia.slice(0, 4)) || dataFalada(p, dia), SEMANA.indexOf(norm(t)) >= 0 || /^(ontem|anteontem)$/.test(norm(t)) ? '' : t, true));
    });
    return sobra;
  }
  function ler(texto, hoje) {
    var R = { data: null, lojas: [], estranhos: [], fechadas: [], repetidas: [], geral: '', fora: [] }, atual = null, atencao = false, vazia = false;
    var ls = String(texto || '').split(/\r?\n/).map(function (b) {
      var l = limpa(b), n = norm(l), nt = nota(l), ach = achaLoja(l), rot = ROTULO.test(n), aspas = l.search(/["“]/), marc = /^\s*[-•]/.test(b);
      var cab = !rot && ach && (aspas < 0 || ach.pos < aspas) && ach.pos <= 24 && !(marc && estrelas(b) != null && nt == null) && (nt != null || l.length <= ach.fim - ach.pos + 34);
      var est = !rot && !ach && nt != null && aspas < 0 && /^[^:–—\-(·]{2,40}\s*[:–—\-(·]/.test(l);
      return { b: b, l: l, n: n, nt: nt, ach: ach, cab: !!cab, est: !!est, marc: marc };
    });
    var ult = -1; ls.forEach(function (x, i) { if (x.cab || x.est) ult = i; });
    // A data é a da linha que fala das avaliações; sem ela, a primeira data antes das lojas.
    var ano = +hoje.slice(0, 4), topo = ls.slice(0, Math.max(0, ls.findIndex(function (x) { return x.cab || x.est; }))), reTit = /avaliac|google|notas? d/;
    var comData = topo.filter(function (x) { return data(x.l, ano); }), dt = comData.filter(function (x) { return reTit.test(x.n); })[0] || comData[0];
    R.data = dt ? data(dt.l, ano) : null;
    var dia = R.data && R.data <= hoje ? R.data : hoje;
    ls.forEach(function (x, i) {
      if (!x.l) { vazia = true; atencao = false; return; }
      var antesVazia = vazia; vazia = false;
      if (x.cab || x.est) {
        atencao = false;
        atual = { loja: x.cab ? x.ach.loja : null, nome: x.l.split(/[:–—(·]|\s-\s|\s[1-5][.,]\d/)[0].trim(), nota: null, total: null, novas: null, pontos: [], naoViu: false, bruto: x.b.trim() };
        if (!x.cab) R.estranhos.push(atual);
        else if (atual.loja === 'CAMPO GRANDE') R.fechadas.push(atual);
        else {
          var ja = R.lojas.findIndex(function (y) { return y.loja === atual.loja; });
          if (ja >= 0) { R.repetidas.push(atual.loja); R.lojas.splice(ja, 1); }
          R.lojas.push(atual);
        }
        var ob = x.l.match(/\(([^()]*)\)\s*$/);
        if (ob && total(x.l.slice(ob.index)) == null) observacao(ob[1], atual, dia).forEach(function (s) { R.fora.push(s); });
        else if (/nao consegui|sem acesso/.test(x.n)) atual.naoViu = true;
      } else if (!atual) { if (!reTit.test(x.n) && x !== dt) R.fora.push(x.l); return; }
      var usou = x.cab || x.est;
      if (x.nt != null && atual.nota == null) { atual.nota = x.nt; usou = true; }
      var tt = total(x.l); if (tt != null && atual.total == null) { atual.total = tt; usou = true; }
      var nv = novas(x.l); if (nv != null && atual.novas == null) { atual.novas = nv; usou = true; }
      if (x.cab || x.est) return;
      var rotAt = /^(pontos? de atencao|atencao|critica|reclamac)/.test(x.n);
      var outra = x.ach && x.ach.loja !== atual.loja || /\brede\b|\blojas\b/.test(x.n);
      if (i > ult && !x.marc && (antesVazia && !(usou && !rotAt) || rotAt && outra || R.geral)) { R.geral += (R.geral ? ' ' : '') + x.l; return; }
      var e = x.nt == null ? estrelas(x.b) : null;
      if (e != null) { atencao = false; atual.pontos.push(ponto(e, data(x.l, ano), fala(x.b))); return; }
      if (rotAt) { atencao = true; var y = x.l.replace(/^[^:]*:?\s*/, ''); if (y) atual.pontos.push(ponto(null, null, maiuscula(y))); return; }
      if (atencao || x.marc && !usou) { atual.pontos.push(ponto(null, null, maiuscula(x.l))); return; }
      if (!usou) R.fora.push(x.l);
    });
    return R;
  }
  // O que merece um olhar antes de salvar. ant = último registro da loja.
  function conferir(x, ant) {
    var a = [];
    if (x.nota == null) { if (!x.naoViu) a.push('Não achei a nota'); }
    else if (ant && Math.abs(x.nota - ant.nota) >= 0.299) a.push((x.nota < ant.nota ? 'Caiu ' : 'Subiu ') + Math.abs(x.nota - ant.nota).toFixed(1).replace('.', ',') + ' de uma vez');
    if (ant && x.total != null && ant.total != null && x.total < ant.total - 5) a.push('Menos avaliações do que antes');
    return a;
  }
  var api = { ler: ler, conferir: conferir, delicado: delicado };
  if (typeof window !== 'undefined') window.gnGoogleLeitor = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
